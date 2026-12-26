-- GLOBOS — esquema inicial (fase 2 de docs/plan-backend.md)
--
-- Cómo leerlo:
--   1. Quién puede entrar (esquema "privado", que la API no publica).
--   2. Las tablas. Hechos: lo que decides tú. Cálculo: lo que sale de la mecánica,
--      guardado como caché y para poder analizarlo.
--   3. Permisos: cada fila solo la ve y la cambia su dueño.
--   4. Las dos funciones que usa la app: bajar_todo() y subir_cambios().
--
-- Nada se borra: se marca con "borrado_en" (lápida). Por eso la app no tiene
-- permiso de DELETE en ninguna tabla.

-- ---------------------------------------------------------------------------
-- 1. QUIÉN PUEDE ENTRAR
-- Cualquiera podría iniciar sesión con Google. Solo las cuentas de esta lista
-- pueden leer o escribir. La lista se llena a mano desde el panel de Supabase:
-- tu correo no va en el repositorio.
-- ---------------------------------------------------------------------------
create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

create table privado.cuentas_permitidas (
  correo text primary key check (correo = lower(correo))
);
alter table privado.cuentas_permitidas enable row level security;   -- sin políticas: nadie la lee por la API
revoke all on privado.cuentas_permitidas from public, anon, authenticated;

-- "security definer" porque tiene que leer auth.users y la lista, que nadie más ve.
-- Solo contesta sobre quien pregunta. El correo se toma de auth.users, no de los
-- datos que el usuario puede editar, y tiene que estar confirmado.
create function privado.cuenta_permitida() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join privado.cuentas_permitidas c on c.correo = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke all on function privado.cuenta_permitida() from public, anon;
grant execute on function privado.cuenta_permitida() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. TABLAS
-- Los identificadores los genera la app (g…, a…): por eso son texto, y la clave
-- incluye al dueño. Solo admiten letras, números, "_" y "-".
-- ---------------------------------------------------------------------------
create function privado.marcar_cambio() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.actualizado_en := now();   -- cuándo lo recibió el servidor
  return new;
end;
$$;

-- --- Hechos ---
create table public.globos (
  usuario_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id             text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  nombre         text not null check (char_length(nombre) between 1 and 40),
  color          text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  peso           smallint not null check (peso > 0),
  material       text not null check (material in ('caucho', 'vidrio')),
  periodicidad_n smallint not null check (periodicidad_n between 1 and 99),
  periodicidad_x smallint not null check (periodicidad_x between 1 and 365),
  padre_id       text,
  compensacion   smallint not null check (compensacion between 0 and 100),
  nota_proposito text not null default '' check (char_length(nota_proposito) <= 600),
  estado         text not null check (estado in ('activo', 'soltado')),
  creado_dia     date not null,
  soltado_dia    date,
  base           jsonb not null,                   -- de dónde arranca su historia (ver js/04-mecanica.js)
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz,
  dispositivo    text,
  primary key (usuario_id, id),
  foreign key (usuario_id, padre_id) references public.globos (usuario_id, id) deferrable initially deferred,
  check (padre_id <> id)
);
create index globos_padre_idx on public.globos (usuario_id, padre_id) where padre_id is not null;

-- La configuración de cada globo, con el día desde el que vale.
create table public.globos_versiones (
  usuario_id     uuid not null default auth.uid(),
  globo_id       text not null,
  desde          date not null,
  peso           smallint not null,
  material       text not null check (material in ('caucho', 'vidrio')),
  periodicidad_n smallint not null,
  periodicidad_x smallint not null,
  padre_id       text,
  compensacion   smallint not null,
  estado         text not null check (estado in ('activo', 'soltado')),
  gracia_desde   date not null,
  en_escena      boolean not null,
  participa      boolean not null,
  participo      boolean,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz,
  dispositivo    text,
  primary key (usuario_id, globo_id, desde),
  foreign key (usuario_id, globo_id) references public.globos (usuario_id, id) on delete cascade
);

-- Las tareas. globo_id vacío = en la bandeja, sin globo (PB-137; la app aún no la muestra).
create table public.acciones (
  usuario_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id             text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  globo_id       text,
  titulo         text not null check (char_length(titulo) between 1 and 140),
  nota           text not null default '',
  vence          date,
  estado         text not null check (estado in ('pendiente', 'completada')),
  completada_en  timestamptz,                      -- la hora que puso el dispositivo
  dia_local      date,                             -- el día en que cuenta
  creada_en      timestamptz,
  repite_cada    smallint check (repite_cada between 1 and 365),
  repite_unidad  text check (repite_unidad in ('dia', 'semana', 'mes')),
  serie          text,
  siguiente_id   text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz,
  dispositivo    text,
  primary key (usuario_id, id),
  foreign key (usuario_id, globo_id) references public.globos (usuario_id, id) on delete cascade,
  check ((repite_cada is null) = (repite_unidad is null))
);
create index acciones_globo_idx on public.acciones (usuario_id, globo_id);

-- Por qué se fue un globo: lo que respondiste.
create table public.motivos_rescate (
  usuario_id     uuid not null default auth.uid(),
  globo_id       text not null,
  iniciado_dia   date not null,
  motivo         text not null check (char_length(motivo) between 1 and 60),
  respondido_en  timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz,
  dispositivo    text,
  primary key (usuario_id, globo_id, iniciado_dia),
  foreign key (usuario_id, globo_id) references public.globos (usuario_id, id) on delete cascade
);

create table public.ajustes_usuario (
  usuario_id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  parametros           jsonb not null,
  historial_parametros jsonb not null,             -- qué valían y desde qué día
  zona_horaria         text not null,
  hora_de_corte        smallint not null check (hora_de_corte between 0 and 23),
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  borrado_en           timestamptz,
  dispositivo          text
);

-- --- Cálculo ---
create table public.calculo_globo (
  usuario_id       uuid not null default auth.uid(),
  globo_id         text not null,
  altura           double precision not null,
  altura_amanecer  double precision not null,
  rescate          jsonb,
  rescate_amanecer jsonb,
  ultimo_recalculo date not null,
  gracia_desde     date not null,
  participaba      boolean not null,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  borrado_en       timestamptz,
  dispositivo      text,
  primary key (usuario_id, globo_id),
  foreign key (usuario_id, globo_id) references public.globos (usuario_id, id) on delete cascade
);

-- El historial de rescates. Los de antes de "base" no se pueden rehacer: aquí quedan a salvo.
create table public.rescates (
  usuario_id      uuid not null default auth.uid(),
  globo_id        text not null,
  iniciado_dia    date not null,
  fecha           date not null,
  altura_inicial  double precision,                -- vacío si "sin_rescate"
  dias_requeridos smallint,
  motivo          text,
  terminado       boolean not null,
  sin_rescate     boolean,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  borrado_en      timestamptz,
  dispositivo     text,
  primary key (usuario_id, globo_id, iniciado_dia),
  foreign key (usuario_id, globo_id) references public.globos (usuario_id, id) on delete cascade
);

-- Cómo terminó cada día: una fila por globo y día.
create table public.bitacora (
  usuario_id     uuid not null default auth.uid(),
  globo_id       text not null,
  dia            date not null,
  altura         double precision not null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz,
  dispositivo    text,
  primary key (usuario_id, globo_id, dia),
  foreign key (usuario_id, globo_id) references public.globos (usuario_id, id) on delete cascade
);

-- Un globo con padre no puede tener hijos (dos niveles, PB-45). Se revisa al final
-- de cada subida, cuando ya llegaron todos, y sin contar los borrados.
create function privado.revisar_dos_niveles() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.globos hijo
    join public.globos padre on padre.usuario_id = hijo.usuario_id and padre.id = hijo.padre_id
    where hijo.usuario_id = new.usuario_id
      and (hijo.id = new.id or padre.id = new.id)
      and padre.padre_id is not null
      and hijo.borrado_en is null and padre.borrado_en is null
  ) then
    raise exception 'El globo % quedaría en un tercer nivel', new.id using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
create constraint trigger dos_niveles after insert or update on public.globos
  deferrable initially deferred for each row execute function privado.revisar_dos_niveles();

-- ---------------------------------------------------------------------------
-- 3. PERMISOS
-- La clave pública de la app no abre nada sin sesión (anon no tiene permisos), y
-- con sesión solo se ven las filas propias, si la cuenta está en la lista.
-- ---------------------------------------------------------------------------
do $$
declare tabla text;
begin
  foreach tabla in array array['globos', 'globos_versiones', 'acciones', 'motivos_rescate', 'ajustes_usuario', 'calculo_globo', 'rescates', 'bitacora'] loop
    execute format('create trigger marcar_cambio before insert or update on public.%I for each row execute function privado.marcar_cambio()', tabla);
    execute format('alter table public.%I enable row level security', tabla);
    execute format('revoke all on public.%I from public, anon, authenticated', tabla);
    execute format('grant select, insert, update on public.%I to authenticated', tabla);
    execute format($p$
      create policy solo_su_dueno on public.%I for all to authenticated
        using (usuario_id = (select auth.uid()) and (select privado.cuenta_permitida()))
        with check (usuario_id = (select auth.uid()) and (select privado.cuenta_permitida()))
    $p$, tabla);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. LAS DOS FUNCIONES DE LA APP
-- Corren con los permisos de quien las llama (security invoker): las políticas de
-- arriba siguen mandando. Cada llamada es todo o nada.
-- ---------------------------------------------------------------------------

-- Todo lo de la cuenta en un solo paquete, de un mismo instante. No se leen las
-- tablas por separado porque la API corta en 1000 filas y la bitácora las pasa.
create function public.bajar_todo() returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if not privado.cuenta_permitida() then
    raise exception 'cuenta_no_permitida' using errcode = 'insufficient_privilege';
  end if;
  return (
    with vivos as (select * from public.globos where usuario_id = yo and borrado_en is null)
    select jsonb_build_object(
      'globos',    coalesce((select jsonb_agg(to_jsonb(g) order by g.id) from vivos g), '[]'),
      'versiones', coalesce((select jsonb_agg(to_jsonb(v) order by v.globo_id, v.desde) from public.globos_versiones v join vivos g on g.id = v.globo_id where v.usuario_id = yo and v.borrado_en is null), '[]'),
      'acciones',  coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from public.acciones a where a.usuario_id = yo and a.borrado_en is null and (a.globo_id is null or a.globo_id in (select id from vivos))), '[]'),
      'motivos',   coalesce((select jsonb_agg(to_jsonb(m) order by m.iniciado_dia, m.globo_id) from public.motivos_rescate m join vivos g on g.id = m.globo_id where m.usuario_id = yo and m.borrado_en is null), '[]'),
      'calculos',  coalesce((select jsonb_agg(to_jsonb(c) order by c.globo_id) from public.calculo_globo c join vivos g on g.id = c.globo_id where c.usuario_id = yo and c.borrado_en is null), '[]'),
      'rescates',  coalesce((select jsonb_agg(to_jsonb(r) order by r.fecha, r.globo_id, r.iniciado_dia) from public.rescates r join vivos g on g.id = r.globo_id where r.usuario_id = yo and r.borrado_en is null), '[]'),
      'bitacora',  coalesce((select jsonb_agg(jsonb_build_array(b.globo_id, b.dia, b.altura) order by b.globo_id, b.dia) from public.bitacora b join vivos g on g.id = b.globo_id where b.usuario_id = yo and b.borrado_en is null), '[]'),
      'ajustes',   (select to_jsonb(s) from public.ajustes_usuario s where s.usuario_id = yo)
    )
  );
end;
$$;

-- Recibe filas completas y las inserta o las actualiza. Repetir la misma subida da lo mismo.
--   p_cambios:    { globos, versiones, acciones, motivos, calculos, rescates, bitacora: [filas], ajustes: fila,
--                   quitados: { acciones: [{id}], motivos: [{globo_id, iniciado_dia}], rescates: [ídem], bitacora: [{globo_id, dia}] } }
--   p_reemplazar: true = lo que hay en la nube se retira y queda solo lo que llega.
-- Borrar gana: un globo o una tarea con lápida no revive porque otro dispositivo,
-- que no se había enterado, la vuelva a subir. Solo revive al reemplazar todo.
create function public.subir_cambios(p_cambios jsonb, p_dispositivo text, p_reemplazar boolean default false) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  quitados jsonb := coalesce(p_cambios -> 'quitados', '{}');
begin
  if not privado.cuenta_permitida() then
    raise exception 'cuenta_no_permitida' using errcode = 'insufficient_privilege';
  end if;
  -- Dos subidas de la misma cuenta van una detrás de la otra, no a la vez.
  perform pg_advisory_xact_lock(hashtextextended(yo::text, 0));

  if p_reemplazar then
    update public.globos           set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.globos_versiones set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.acciones         set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.motivos_rescate  set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.calculo_globo    set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.rescates         set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
    update public.bitacora         set borrado_en = now(), dispositivo = p_dispositivo where usuario_id = yo and borrado_en is null;
  end if;

  insert into public.globos as t (usuario_id, id, nombre, color, peso, material, periodicidad_n, periodicidad_x, padre_id, compensacion, nota_proposito, estado, creado_dia, soltado_dia, base, dispositivo)
  select yo, f.id, f.nombre, f.color, f.peso, f.material, f.periodicidad_n, f.periodicidad_x, f.padre_id, f.compensacion, f.nota_proposito, f.estado, f.creado_dia, f.soltado_dia, f.base, p_dispositivo
  from jsonb_populate_recordset(null::public.globos, coalesce(p_cambios -> 'globos', '[]')) f
  on conflict (usuario_id, id) do update set
    nombre = excluded.nombre, color = excluded.color, peso = excluded.peso, material = excluded.material,
    periodicidad_n = excluded.periodicidad_n, periodicidad_x = excluded.periodicidad_x, padre_id = excluded.padre_id,
    compensacion = excluded.compensacion, nota_proposito = excluded.nota_proposito, estado = excluded.estado,
    creado_dia = excluded.creado_dia, soltado_dia = excluded.soltado_dia, base = excluded.base,
    borrado_en = case when p_reemplazar then null else t.borrado_en end, dispositivo = excluded.dispositivo;

  insert into public.globos_versiones (usuario_id, globo_id, desde, peso, material, periodicidad_n, periodicidad_x, padre_id, compensacion, estado, gracia_desde, en_escena, participa, participo, dispositivo)
  select yo, f.globo_id, f.desde, f.peso, f.material, f.periodicidad_n, f.periodicidad_x, f.padre_id, f.compensacion, f.estado, f.gracia_desde, f.en_escena, f.participa, f.participo, p_dispositivo
  from jsonb_populate_recordset(null::public.globos_versiones, coalesce(p_cambios -> 'versiones', '[]')) f
  on conflict (usuario_id, globo_id, desde) do update set
    peso = excluded.peso, material = excluded.material, periodicidad_n = excluded.periodicidad_n, periodicidad_x = excluded.periodicidad_x,
    padre_id = excluded.padre_id, compensacion = excluded.compensacion, estado = excluded.estado, gracia_desde = excluded.gracia_desde,
    en_escena = excluded.en_escena, participa = excluded.participa, participo = excluded.participo,
    borrado_en = null, dispositivo = excluded.dispositivo;

  insert into public.acciones as t (usuario_id, id, globo_id, titulo, nota, vence, estado, completada_en, dia_local, creada_en, repite_cada, repite_unidad, serie, siguiente_id, dispositivo)
  select yo, f.id, f.globo_id, f.titulo, f.nota, f.vence, f.estado, f.completada_en, f.dia_local, f.creada_en, f.repite_cada, f.repite_unidad, f.serie, f.siguiente_id, p_dispositivo
  from jsonb_populate_recordset(null::public.acciones, coalesce(p_cambios -> 'acciones', '[]')) f
  on conflict (usuario_id, id) do update set
    globo_id = excluded.globo_id, titulo = excluded.titulo, nota = excluded.nota, vence = excluded.vence, estado = excluded.estado,
    completada_en = excluded.completada_en, dia_local = excluded.dia_local, creada_en = excluded.creada_en,
    repite_cada = excluded.repite_cada, repite_unidad = excluded.repite_unidad, serie = excluded.serie, siguiente_id = excluded.siguiente_id,
    borrado_en = case when p_reemplazar then null else t.borrado_en end, dispositivo = excluded.dispositivo;

  insert into public.motivos_rescate (usuario_id, globo_id, iniciado_dia, motivo, respondido_en, dispositivo)
  select yo, f.globo_id, f.iniciado_dia, f.motivo, f.respondido_en, p_dispositivo
  from jsonb_populate_recordset(null::public.motivos_rescate, coalesce(p_cambios -> 'motivos', '[]')) f
  on conflict (usuario_id, globo_id, iniciado_dia) do update set
    motivo = excluded.motivo, respondido_en = excluded.respondido_en, borrado_en = null, dispositivo = excluded.dispositivo;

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

  if jsonb_typeof(p_cambios -> 'ajustes') = 'object' then
    insert into public.ajustes_usuario (usuario_id, parametros, historial_parametros, zona_horaria, hora_de_corte, dispositivo)
    select yo, f.parametros, f.historial_parametros, f.zona_horaria, f.hora_de_corte, p_dispositivo
    from jsonb_populate_record(null::public.ajustes_usuario, p_cambios -> 'ajustes') f
    on conflict (usuario_id) do update set
      parametros = excluded.parametros, historial_parametros = excluded.historial_parametros,
      zona_horaria = excluded.zona_horaria, hora_de_corte = excluded.hora_de_corte, dispositivo = excluded.dispositivo;
  end if;

  update public.acciones t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.acciones, coalesce(quitados -> 'acciones', '[]')) f
  where t.usuario_id = yo and t.id = f.id and t.borrado_en is null;

  update public.motivos_rescate t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.motivos_rescate, coalesce(quitados -> 'motivos', '[]')) f
  where t.usuario_id = yo and t.globo_id = f.globo_id and t.iniciado_dia = f.iniciado_dia and t.borrado_en is null;

  update public.rescates t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.rescates, coalesce(quitados -> 'rescates', '[]')) f
  where t.usuario_id = yo and t.globo_id = f.globo_id and t.iniciado_dia = f.iniciado_dia and t.borrado_en is null;

  update public.bitacora t set borrado_en = now(), dispositivo = p_dispositivo
  from jsonb_populate_recordset(null::public.bitacora, coalesce(quitados -> 'bitacora', '[]')) f
  where t.usuario_id = yo and t.globo_id = f.globo_id and t.dia = f.dia and t.borrado_en is null;

  set constraints all immediate;   -- padres y niveles se revisan aquí, ya con todo puesto
end;
$$;

revoke all on function public.bajar_todo() from public, anon;
revoke all on function public.subir_cambios(jsonb, text, boolean) from public, anon;
grant execute on function public.bajar_todo() to authenticated;
grant execute on function public.subir_cambios(jsonb, text, boolean) to authenticated;
