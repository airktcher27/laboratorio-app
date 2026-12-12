import { ensayo, fijacion, instrucciones, aviso, retro, elegir, ms, pct, num, media, dprima } from "./comun.js";

const LETRAS = "BCDFGHJKLMNPQRSTVWXZ".split("");

/** Secuencia con una proporción de objetivos (igual a la de n posiciones atrás) y sin repeticiones accidentales. */
export function secuenciaNback(n, largo, propObjetivos, rnd = Math.random) {
  const sec = [];
  const objetivos = new Set();
  const posibles = Array.from({ length: largo - n }, (_, i) => i + n);
  const cuantos = Math.round(posibles.length * propObjetivos);
  for (let k = 0; k < cuantos && posibles.length; k++) objetivos.add(posibles.splice(Math.floor(rnd() * posibles.length), 1)[0]);
  for (let i = 0; i < largo; i++) {
    if (objetivos.has(i)) sec.push({ letra: sec[i - n].letra, objetivo: true });
    else {
      const evitar = new Set([sec[i - n]?.letra, sec[i - 1]?.letra].filter(Boolean));
      const opciones = LETRAS.filter((l) => !evitar.has(l));
      sec.push({ letra: opciones[Math.floor(rnd() * opciones.length)], objetivo: false });
    }
  }
  return sec;
}

export default {
  id: "nback",
  nombre: "n-back",
  area: "Memoria de trabajo",
  minutos: 4,
  descripcion: "Indica cuándo la letra es igual a la que viste n posiciones antes. Con n = 2 o 3 pone a prueba la memoria de trabajo.",
  parametros: [
    { clave: "n", nombre: "n (posiciones atrás)", tipo: "opciones", def: "2", opciones: [["1", "1-back"], ["2", "2-back"], ["3", "3-back"]] },
    { clave: "ensayos", nombre: "Ensayos", tipo: "numero", def: 50, min: 10, max: 300 },
    { clave: "objetivos", nombre: "Proporción de objetivos (%)", tipo: "numero", def: 30, min: 5, max: 60 },
    { clave: "duracion", nombre: "Duración de la letra (ms)", tipo: "numero", def: 500, min: 100, max: 3000 },
    { clave: "limite", nombre: "Tiempo por ensayo (ms)", tipo: "numero", def: 2500, min: 500, max: 8000 },
    { clave: "practica", nombre: "Ensayos de práctica", tipo: "numero", def: 12, min: 0, max: 40 },
  ],

  construir(ctx) {
    const { p } = ctx;
    const n = Number(p.n) || 2;
    const opciones = [{ tecla: "j", etiqueta: "Igual", valor: "si" }];
    const bloque = (largo, fase) => secuenciaNback(n, largo, p.objetivos / 100).flatMap(({ letra, objetivo }, i) => {
      const t = ensayo({
        ctx, opciones, correcta: objetivo ? "si" : "no", sinRespuesta: "no",
        duracion: p.limite, duracionEstimulo: p.duracion, leyenda: true,
        estimulo: `<div class="lab-letra">${letra}</div>`,
        data: { fase, letra, objetivo, posicion: i + 1, n, contable: i >= n },
      });
      return fase === "practica" ? [fijacion(300, ""), t, retro(ctx, 400)] : [fijacion(300, ""), t];
    });
    const como = ctx.botones ? "toca <b>Igual</b>" : "pulsa <kbd>J</kbd>";
    return [
      instrucciones([`<h2>${n}-back</h2><p>Verás una letra tras otra.</p><p>Cuando la letra sea <b>igual a la de ${n} ${n === 1 ? "posición" : "posiciones"} antes</b>, ${como}. Si no, no hagas nada.</p><p>Ejemplo con ${n}-back: ${n === 1 ? "B, <b>B</b>" : n === 2 ? "K, R, <b>K</b>" : "L, M, Q, <b>L</b>"} → la última es igual.</p>`]),
      ...(p.practica > 0 ? [aviso("<p>Primero una práctica corta con aviso de acierto.</p>"), ...bloque(Math.max(p.practica, n + 4), "practica")] : []),
      aviso("<p>Empieza la prueba.</p>"),
      ...bloque(p.ensayos, "prueba"),
    ];
  },

  resumir(ensayos) {
    const ts = ensayos.filter((t) => t.fase === "prueba" && t.contable !== false);
    const obj = ts.filter((t) => t.objetivo);
    const ruido = ts.filter((t) => !t.objetivo);
    const hits = obj.filter((t) => t.resp === "si").length;
    const fa = ruido.filter((t) => t.resp === "si").length;
    const rtHits = obj.filter((t) => t.resp === "si" && typeof t.rt === "number").map((t) => t.rt);
    return [
      num("dprima", "d′ (sensibilidad)", dprima(hits, obj.length, fa, ruido.length), 2, { principal: true }),
      pct("aciertos", "Aciertos (objetivos detectados)", obj.length ? hits / obj.length : null),
      pct("falsas", "Falsas alarmas", ruido.length ? fa / ruido.length : null),
      pct("precision", "Precisión total", ts.length ? ts.filter((t) => t.correcto).length / ts.length : null),
      ms("tr_aciertos", "TR medio en aciertos", media(rtHits)),
    ];
  },
};
