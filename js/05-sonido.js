/* GLOBOS — js/05-sonido.js   (el orden de carga está en index.html)
   Pitidos de arcade. */
'use strict';

/* ---------------------------------------------------------------------------
   6. SONIDO
   Pitidos de arcade hechos con el navegador (no se carga ningún archivo).
   Nunca suena nada parecido a una alarma: la app no reprocha.
   --------------------------------------------------------------------------- */
const sonido = {
  contexto: null,
  tocar(notas, onda, volumen) {
    if (!estado.dispositivo.sonido) return;
    try {
      const Clase = window.AudioContext || window.webkitAudioContext;
      if (!Clase) return;
      if (!this.contexto) this.contexto = new Clase();
      const c = this.contexto;
      if (c.state === 'suspended') c.resume();
      let t = c.currentTime + 0.01;
      for (const nota of notas) {
        const frecuencia = nota[0], duracion = nota[1];
        if (frecuencia > 0) {
          const oscilador = c.createOscillator(), ganancia = c.createGain();
          oscilador.type = onda || 'square';
          oscilador.frequency.setValueAtTime(frecuencia, t);
          if (nota[2]) oscilador.frequency.linearRampToValueAtTime(nota[2], t + duracion);   // deslizamiento
          ganancia.gain.setValueAtTime(volumen || 0.045, t);
          ganancia.gain.setValueAtTime(volumen || 0.045, t + duracion * 0.75);
          ganancia.gain.linearRampToValueAtTime(0, t + duracion);
          oscilador.connect(ganancia); ganancia.connect(c.destination);
          oscilador.start(t); oscilador.stop(t + duracion + 0.03);
        }
        t += duracion;
      }
    } catch (error) { /* si el navegador no deja, la app sigue en silencio */ }
  },
  toque()     { this.tocar([[520, 0.04]]); },
  abrir()     { this.tocar([[392, 0.05], [587, 0.07]]); },
  cerrar()    { this.tocar([[587, 0.05], [392, 0.07]]); },
  moneda()    { this.tocar([[988, 0.07], [1319, 0.24]]); },
  inflar()    { this.tocar([[262, 0.09], [330, 0.09], [392, 0.09], [523, 0.09], [659, 0.2]]); },
  paloma()    { this.tocar([[1200, 0.07, 1700], [0, 0.04], [1300, 0.07, 1800], [0, 0.04], [1500, 0.12, 2000]], 'triangle', 0.09); },
  tramo()     { this.tocar([[880, 0.06], [660, 0.06], [988, 0.16]]); },
  fanfarria() { this.tocar([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.14], [784, 0.07], [1047, 0.32]]); },
  soltar()    { this.tocar([[784, 0.16], [659, 0.16], [523, 0.16], [392, 0.34]], 'triangle', 0.09); },
  telon()     { this.tocar([[196, 0.05], [262, 0.05], [330, 0.05], [392, 0.08]]); },
  animo()     { this.tocar([[660, 0.05], [0, 0.03], [660, 0.05]], 'triangle', 0.07); },
};
