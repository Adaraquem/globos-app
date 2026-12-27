-- GLOBOS — sincronización completa (fase 3 de docs/plan-backend.md)
--
--   1. "revision": un número que crece con cada cambio. Cada dispositivo recuerda
--      hasta cuál bajó y la próxima vez pide solo lo que vino después.
--   2. "cambios_en": a qué hora cambió cada campo. Si dos dispositivos cambian la
--      misma fila, se mezcla campo por campo y en cada uno gana el último (PB-62).
--   3. sincronizar(): sube lo pendiente, mezcla y devuelve lo nuevo, en una sola
--      llamada. Reemplaza a subir_cambios().
--
-- Una app abierta desde antes no encuentra subir_cambios() y deja de subir hasta
-- que se recarga. No pierde nada: lo pendiente sigue en su dispositivo.

-- ---------------------------------------------------------------------------
-- 1. REVISIÓN
-- La hora no sirve para saber qué es nuevo: dos subidas a la vez pueden terminar
-- en otro orden. Aquí cada escritura de una cuenta espera a que termine la anterior,
-- así que un número mayor siempre se ve después de uno menor.
-- ---------------------------------------------------------------------------
create sequence privado.revision;
revoke all on sequence privado.revision from public, anon, authenticated;
grant usage on sequence privado.revision to authenticated;

do $$
declare tabla text;
begin
  foreach tabla in array array['globos', 'globos_versiones', 'acciones', 'motivos_rescate', 'ajustes_usuario', 'calculo_globo', 'rescates', 'bitacora'] loop
    execute format('alter table public.%I add column revision bigint not null default nextval(''privado.revision'')', tabla);   -- numera lo que ya hay
    execute format('alter table public.%I alter column revision drop default', tabla);                                          -- desde aquí la pone el disparador
    execute format('create index %I on public.%I (usuario_id, revision)', tabla || '_revision_idx', tabla);
  end loop;
  foreach tabla in array array['globos', 'globos_versiones', 'acciones', 'motivos_rescate', 'ajustes_usuario'] loop
    execute format('alter table public.%I add column cambios_en jsonb not null default ''{}''', tabla);
  end loop;
end;
$$;

-- El disparador ya existe en todas las tablas: también cuenta lo que cambies a mano en el panel.
create or replace function privado.marcar_cambio() returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.usuario_id::text, 0));
  new.actualizado_en := now();   -- cuándo lo recibió el servidor
  new.revision := nextval('privado.revision');
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. MEZCLAR CAMPO POR CAMPO
-- cambios_en = { "columna": milisegundos desde 1970 }. En una fila guardada dice
-- cuándo cambió cada campo; en una que llega, qué campos cambiaron y cuándo.
-- Una columna que no está ahí no se ha tocado: pierde contra cualquier cambio.
-- ---------------------------------------------------------------------------
-- En las versiones dice además qué campos se decidieron ese día. Los demás solo se
-- arrastran del día anterior. De las que ya había no se sabe: se dan todos por decididos.
update public.globos_versiones set cambios_en = '{"peso": 0, "material": 0, "periodicidad_n": 0, "periodicidad_x": 0, "padre_id": 0, "compensacion": 0, "estado": 0, "gracia_desde": 0, "en_escena": 0, "participa": 0, "participo": 0}';

-- La hora la pone cada dispositivo, ya corregida con el reloj del servidor. Por si acaso,
-- ningún cambio puede venir del futuro: le ganaría a todo lo que se haga hasta entonces.
create function privado.mezclar(vieja jsonb, llega jsonb, ahora bigint) returns jsonb
language sql immutable set search_path = ''
as $$
  select coalesce(vieja || gana.valores, llega) || jsonb_build_object('cambios_en', coalesce(vieja -> 'cambios_en', '{}') || gana.horas)
  from (
    select coalesce(jsonb_object_agg(c.campo, llega -> c.campo), '{}') as valores, coalesce(jsonb_object_agg(c.campo, c.hora), '{}') as horas
    from (select key as campo, least(ahora, value::bigint) as hora from jsonb_each_text(llega -> 'cambios_en')) c
    where c.hora >= coalesce((vieja -> 'cambios_en' ->> c.campo)::bigint, 0)
  ) gana;
$$;
revoke all on function privado.mezclar(jsonb, jsonb, bigint) from public, anon;
grant execute on function privado.mezclar(jsonb, jsonb, bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. SINCRONIZAR
-- Corre con los permisos de quien la llama, y es todo o nada. Repetir la misma
-- llamada da lo mismo: si la respuesta se pierde en el camino, basta con insistir.
--   p_cambios:    { globos, versiones, acciones, motivos: [filas con "cambios_en"], ajustes: fila con "cambios_en",
--                   calculos, rescates, bitacora: [filas],
--                   quitados: { acciones: [{id}], motivos: [{globo_id, iniciado_dia, hora}], rescates: [{globo_id, iniciado_dia}], bitacora: [{globo_id, dia}] } }
--                 Las filas llegan completas, pero solo cuentan los campos que nombra "cambios_en".
--   p_desde:      la "revision" que devolvió la última vez (0 = todo).
--   p_reemplazar: true = lo que hay en la nube se retira y queda solo lo que llega.
-- Devuelve las filas que cambiaron desde p_desde, también las borradas (con "borrado_en"), y
-- "ahora": la hora del servidor, para que el dispositivo corrija la suya.
-- ---------------------------------------------------------------------------
drop function public.subir_cambios(jsonb, text, boolean);

create function public.sincronizar(p_cambios jsonb, p_dispositivo text, p_desde bigint, p_reemplazar boolean default false) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  ahora bigint;
  quitados jsonb := coalesce(p_cambios -> 'quitados', '{}');
  siguientes text[];
  hasta bigint;
begin
  if not privado.cuenta_permitida() then
    raise exception 'cuenta_no_permitida' using errcode = 'insufficient_privilege';
  end if;
  -- Dos llamadas de la misma cuenta van una detrás de la otra, no a la vez.
  perform pg_advisory_xact_lock(hashtextextended(yo::text, 0));
  ahora := floor(extract(epoch from clock_timestamp()) * 1000);   -- después de esperar turno: así nunca retrocede

  if p_reemplazar then
    update public.globos           set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.globos_versiones set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.acciones         set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.motivos_rescate  set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.calculo_globo    set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.rescates         set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.bitacora         set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
  end if;

  -- --- Hechos: se mezclan con lo que hay (al reemplazar todo, no hay con qué) ---

  -- Borrar gana: un globo o una tarea con lápida no revive porque otro dispositivo la edite.
  insert into public.globos as t (usuario_id, id, nombre, color, peso, material, periodicidad_n, periodicidad_x, padre_id, compensacion, nota_proposito, estado, creado_dia, soltado_dia, base, cambios_en, dispositivo)
  select yo, f.id, f.nombre, f.color, f.peso, f.material, f.periodicidad_n, f.periodicidad_x, f.padre_id, f.compensacion, f.nota_proposito, f.estado, f.creado_dia, f.soltado_dia, f.base, f.cambios_en, p_dispositivo
  from jsonb_array_elements(coalesce(p_cambios -> 'globos', '[]')) x
  left join public.globos v on v.usuario_id = yo and v.id = x ->> 'id' and not p_reemplazar
  cross join lateral jsonb_populate_record(null::public.globos, privado.mezclar(to_jsonb(v), x, ahora)) f
  on conflict (usuario_id, id) do update set
    nombre = excluded.nombre, color = excluded.color, peso = excluded.peso, material = excluded.material,
    periodicidad_n = excluded.periodicidad_n, periodicidad_x = excluded.periodicidad_x, padre_id = excluded.padre_id,
    compensacion = excluded.compensacion, nota_proposito = excluded.nota_proposito, estado = excluded.estado,
    creado_dia = excluded.creado_dia, soltado_dia = excluded.soltado_dia, base = excluded.base, cambios_en = excluded.cambios_en,
    borrado_en = case when p_reemplazar then null else t.borrado_en end, dispositivo = excluded.dispositivo;

  -- Cada dispositivo pudo mover un globo distinto y juntos dar un tercer nivel, o dejar a
  -- uno dentro de un padre que ya no está. Ese globo sale del racimo: rechazar la subida
  -- la dejaría atascada para siempre.
  if not p_reemplazar then
    update public.globos hijo set padre_id = null, cambios_en = hijo.cambios_en || jsonb_build_object('padre_id', ahora)
    from public.globos padre
    where hijo.usuario_id = yo and hijo.borrado_en is null and padre.usuario_id = yo and padre.id = hijo.padre_id
      and (padre.padre_id is not null or padre.borrado_en is not null);
  end if;

  insert into public.globos_versiones (usuario_id, globo_id, desde, peso, material, periodicidad_n, periodicidad_x, padre_id, compensacion, estado, gracia_desde, en_escena, participa, participo, cambios_en, dispositivo)
  select yo, f.globo_id, f.desde, f.peso, f.material, f.periodicidad_n, f.periodicidad_x, f.padre_id, f.compensacion, f.estado, f.gracia_desde, f.en_escena, f.participa, f.participo, f.cambios_en, p_dispositivo
  from jsonb_array_elements(coalesce(p_cambios -> 'versiones', '[]')) x
  left join public.globos_versiones v on v.usuario_id = yo and v.globo_id = x ->> 'globo_id' and v.desde = (x ->> 'desde')::date and not p_reemplazar
  cross join lateral jsonb_populate_record(null::public.globos_versiones, privado.mezclar(to_jsonb(v), x, ahora)) f
  on conflict (usuario_id, globo_id, desde) do update set
    peso = excluded.peso, material = excluded.material, periodicidad_n = excluded.periodicidad_n, periodicidad_x = excluded.periodicidad_x,
    padre_id = excluded.padre_id, compensacion = excluded.compensacion, estado = excluded.estado, gracia_desde = excluded.gracia_desde,
    en_escena = excluded.en_escena, participa = excluded.participa, participo = excluded.participo, cambios_en = excluded.cambios_en,
    borrado_en = null, dispositivo = excluded.dispositivo;

  -- Si en un dispositivo cambió el material el lunes y en otro el ritmo el martes, la versión
  -- del martes no sabe del lunes. Lo que un día no decidió se toma del último que sí lo hizo.
  -- ("participo" es solo de su día: no se arrastra.)
  update public.globos_versiones v set
    peso = f.peso, material = f.material, periodicidad_n = f.periodicidad_n, periodicidad_x = f.periodicidad_x, padre_id = f.padre_id,
    compensacion = f.compensacion, estado = f.estado, gracia_desde = f.gracia_desde, en_escena = f.en_escena, participa = f.participa
  from (
    select s.globo_id, s.desde, jsonb_object_agg(s.campo, s.valor) as arrastra
    from (
      select distinct on (d.globo_id, d.desde, c.campo) d.globo_id, d.desde, c.campo, to_jsonb(a) -> c.campo as valor
      from public.globos_versiones d
      cross join unnest(array['peso', 'material', 'periodicidad_n', 'periodicidad_x', 'padre_id', 'compensacion', 'estado', 'gracia_desde', 'en_escena', 'participa']) c(campo)
      join public.globos_versiones a on a.usuario_id = yo and a.globo_id = d.globo_id and a.desde <= d.desde and a.borrado_en is null and a.cambios_en ? c.campo
      where d.usuario_id = yo and d.borrado_en is null
        and d.globo_id in (select x ->> 'globo_id' from jsonb_array_elements(coalesce(p_cambios -> 'versiones', '[]')) x)
      order by d.globo_id, d.desde, c.campo, a.desde desc
    ) s
    group by s.globo_id, s.desde
  ) h
  cross join lateral jsonb_populate_record(null::public.globos_versiones, h.arrastra) f
  where v.usuario_id = yo and v.globo_id = h.globo_id and v.desde = h.desde and not to_jsonb(v) @> h.arrastra;

  -- Las tareas que siguen a las que se repiten: las que había y las que llegan.
  select array_agg(s.id) into siguientes
  from jsonb_array_elements(coalesce(p_cambios -> 'acciones', '[]')) x
  left join public.acciones v on v.usuario_id = yo and v.id = x ->> 'id'
  cross join lateral (values (v.siguiente_id), (x ->> 'siguiente_id')) s(id)
  where s.id is not null;

  insert into public.acciones as t (usuario_id, id, globo_id, titulo, nota, vence, estado, completada_en, dia_local, creada_en, repite_cada, repite_unidad, serie, siguiente_id, cambios_en, dispositivo)
  select yo, f.id, f.globo_id, f.titulo, f.nota, f.vence, f.estado, f.completada_en, f.dia_local, f.creada_en, f.repite_cada, f.repite_unidad, f.serie, f.siguiente_id, f.cambios_en, p_dispositivo
  from jsonb_array_elements(coalesce(p_cambios -> 'acciones', '[]')) x
  left join public.acciones v on v.usuario_id = yo and v.id = x ->> 'id' and not p_reemplazar
  cross join lateral jsonb_populate_record(null::public.acciones, privado.mezclar(to_jsonb(v), x, ahora)) f
  on conflict (usuario_id, id) do update set
    globo_id = excluded.globo_id, titulo = excluded.titulo, nota = excluded.nota, vence = excluded.vence, estado = excluded.estado,
    completada_en = excluded.completada_en, dia_local = excluded.dia_local, creada_en = excluded.creada_en,
    repite_cada = excluded.repite_cada, repite_unidad = excluded.repite_unidad, serie = excluded.serie, siguiente_id = excluded.siguiente_id,
    cambios_en = excluded.cambios_en, borrado_en = case when p_reemplazar then null else t.borrado_en end, dispositivo = excluded.dispositivo;

  -- Si la misma tarea se completó en dos dispositivos, cada uno creó su siguiente. Queda
  -- la del que ganó; la otra se retira, para que no aparezca dos veces.
  if not p_reemplazar then
    update public.acciones s set borrado_en = now(), dispositivo = p_dispositivo
    where s.usuario_id = yo and s.id = any(siguientes) and s.estado = 'pendiente' and s.borrado_en is null
      and not exists (select 1 from public.acciones a where a.usuario_id = yo and a.siguiente_id = s.id and a.borrado_en is null);
  end if;

  -- El motivo de un rescate sí puede volver: gana lo último, haya sido responderlo o deshacerlo.
  insert into public.motivos_rescate as t (usuario_id, globo_id, iniciado_dia, motivo, respondido_en, cambios_en, dispositivo)
  select yo, f.globo_id, f.iniciado_dia, f.motivo, f.respondido_en, f.cambios_en, p_dispositivo
  from jsonb_array_elements(coalesce(p_cambios -> 'motivos', '[]')) x
  left join public.motivos_rescate v on v.usuario_id = yo and v.globo_id = x ->> 'globo_id' and v.iniciado_dia = (x ->> 'iniciado_dia')::date and not p_reemplazar
  cross join lateral jsonb_populate_record(null::public.motivos_rescate, privado.mezclar(to_jsonb(v), x, ahora)) f
  on conflict (usuario_id, globo_id, iniciado_dia) do update set
    motivo = excluded.motivo, respondido_en = excluded.respondido_en, cambios_en = excluded.cambios_en, dispositivo = excluded.dispositivo,
    borrado_en = case when coalesce((excluded.cambios_en ->> 'motivo')::bigint, 0) >= coalesce((excluded.cambios_en ->> 'borrado')::bigint, 0) then null else t.borrado_en end;

  if jsonb_typeof(p_cambios -> 'ajustes') = 'object' then
    insert into public.ajustes_usuario (usuario_id, parametros, historial_parametros, zona_horaria, hora_de_corte, cambios_en, dispositivo)
    select yo, f.parametros, f.historial_parametros, f.zona_horaria, f.hora_de_corte, f.cambios_en, p_dispositivo
    from (select 1) uno
    left join public.ajustes_usuario v on v.usuario_id = yo and not p_reemplazar
    cross join lateral jsonb_populate_record(null::public.ajustes_usuario, privado.mezclar(to_jsonb(v), p_cambios -> 'ajustes', ahora)) f
    on conflict (usuario_id) do update set
      parametros = excluded.parametros, historial_parametros = excluded.historial_parametros, zona_horaria = excluded.zona_horaria,
      hora_de_corte = excluded.hora_de_corte, cambios_en = excluded.cambios_en, dispositivo = excluded.dispositivo;
  end if;

  -- --- Cálculo: queda el último que llegó. Cada dispositivo lo rehace desde los hechos ---
  insert into public.calculo_globo (usuario_id, globo_id, altura, altura_amanecer, rescate, rescate_amanecer, ultimo_recalculo, gracia_desde, participaba, dispositivo)
  select yo, f.globo_id, f.altura, f.altura_amanecer, nullif(f.rescate, 'null'), nullif(f.rescate_amanecer, 'null'), f.ultimo_recalculo, f.gracia_desde, f.participaba, p_dispositivo
  from jsonb_populate_recordset(null::public.calculo_globo, coalesce(p_cambios -> 'calculos', '[]')) f
  on conflict (usuario_id, globo_id) do update set
    altura = excluded.altura, altura_amanecer = excluded.altura_amanecer, rescate = excluded.rescate, rescate_amanecer = excluded.rescate_amanecer,
    ultimo_recalculo = excluded.ultimo_recalculo, gracia_desde = excluded.gracia_desde, participaba = excluded.participaba,
    borrado_en = null, dispositivo = excluded.dispositivo;

  insert into public.rescates (usuario_id, globo_id, iniciado_dia, fecha, altura_inicial, dias_requeridos, motivo, terminado, sin_rescate, dispositivo)
  select yo, f.globo_id, f.iniciado_dia, f.fecha, f.altura_inicial, f.dias_requeridos, f.motivo, f.terminado, f.sin_rescate, p_dispositivo
  from jsonb_populate_recordset(null::public.rescates, coalesce(p_cambios -> 'rescates', '[]')) f
  on conflict (usuario_id, globo_id, iniciado_dia) do update set
    fecha = excluded.fecha, altura_inicial = excluded.altura_inicial, dias_requeridos = excluded.dias_requeridos, motivo = excluded.motivo,
    terminado = excluded.terminado, sin_rescate = excluded.sin_rescate, borrado_en = null, dispositivo = excluded.dispositivo;

  insert into public.bitacora (usuario_id, globo_id, dia, altura, dispositivo)
  select yo, f.globo_id, f.dia, f.altura, p_dispositivo
  from jsonb_populate_recordset(null::public.bitacora, coalesce(p_cambios -> 'bitacora', '[]')) f
  on conflict (usuario_id, globo_id, dia) do update set altura = excluded.altura, borrado_en = null, dispositivo = excluded.dispositivo;

  -- --- Lo que se quitó ---
  update public.acciones t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.acciones, coalesce(quitados -> 'acciones', '[]')) f
  where t.usuario_id = yo and t.id = f.id and t.borrado_en is null;

  update public.motivos_rescate t set borrado_en = now(), cambios_en = t.cambios_en || jsonb_build_object('borrado', f.hora), dispositivo = p_dispositivo
  from (
    select x ->> 'globo_id' as globo_id, (x ->> 'iniciado_dia')::date as iniciado_dia, least(ahora, (x ->> 'hora')::bigint) as hora
    from jsonb_array_elements(coalesce(quitados -> 'motivos', '[]')) x
  ) f
  where t.usuario_id = yo and t.globo_id = f.globo_id and t.iniciado_dia = f.iniciado_dia and t.borrado_en is null
    and f.hora >= coalesce((t.cambios_en ->> 'motivo')::bigint, 0);

  update public.rescates t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.rescates, coalesce(quitados -> 'rescates', '[]')) f
  where t.usuario_id = yo and t.globo_id = f.globo_id and t.iniciado_dia = f.iniciado_dia and t.borrado_en is null;

  update public.bitacora t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.bitacora, coalesce(quitados -> 'bitacora', '[]')) f
  where t.usuario_id = yo and t.globo_id = f.globo_id and t.dia = f.dia and t.borrado_en is null;

  set constraints all immediate;   -- padres y niveles se revisan aquí, ya con todo puesto

  -- --- Lo nuevo para este dispositivo ---
  -- Todo lo escrito hasta aquí tiene un número menor que este, y lo que venga, uno mayor.
  hasta := nextval('privado.revision');
  return jsonb_build_object(
    'revision',  hasta,
    'ahora',     ahora,
    'globos',    coalesce((select jsonb_agg(to_jsonb(g) order by g.id) from public.globos g where g.usuario_id = yo and g.revision > p_desde), '[]'),
    'versiones', coalesce((select jsonb_agg(to_jsonb(v) order by v.globo_id, v.desde) from public.globos_versiones v where v.usuario_id = yo and v.revision > p_desde), '[]'),
    'acciones',  coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from public.acciones a where a.usuario_id = yo and a.revision > p_desde), '[]'),
    'motivos',   coalesce((select jsonb_agg(to_jsonb(m) order by m.iniciado_dia, m.globo_id) from public.motivos_rescate m where m.usuario_id = yo and m.revision > p_desde), '[]'),
    'ajustes',   (select to_jsonb(s) from public.ajustes_usuario s where s.usuario_id = yo and s.revision > p_desde),
    -- El cálculo solo le sirve a quien todavía no tiene ese globo: lo borrado no hace falta.
    'calculos',  coalesce((select jsonb_agg(to_jsonb(c) order by c.globo_id) from public.calculo_globo c where c.usuario_id = yo and c.revision > p_desde and c.borrado_en is null), '[]'),
    'rescates',  coalesce((select jsonb_agg(to_jsonb(r) order by r.fecha, r.globo_id, r.iniciado_dia) from public.rescates r where r.usuario_id = yo and r.revision > p_desde and r.borrado_en is null), '[]'),
    'bitacora',  coalesce((select jsonb_agg(jsonb_build_array(b.globo_id, b.dia, b.altura) order by b.globo_id, b.dia) from public.bitacora b where b.usuario_id = yo and b.revision > p_desde and b.borrado_en is null), '[]')
  );
end;
$$;

revoke all on function public.sincronizar(jsonb, text, bigint, boolean) from public, anon;
grant execute on function public.sincronizar(jsonb, text, bigint, boolean) to authenticated;
