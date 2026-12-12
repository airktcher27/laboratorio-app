// Piezas comunes para armar los experimentos con jsPsych 8.
// Los plugins vienen como scripts globales (js/vendor/jspsych), así que se leen desde globalThis.

const P = (nombre) => globalThis[nombre];

export const barajar = (lista, rnd = Math.random) => {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];
export const entre = (min, max) => Math.round(min + Math.random() * (max - min));
export const escapar = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Nombre legible de una tecla para las leyendas. */
export const nombreTecla = (t) => (t === " " ? "Espacio" : t === "arrowleft" ? "←" : t === "arrowright" ? "→" : t.toUpperCase());

/**
 * Un ensayo con respuesta: teclas en el PC o botones en el celular.
 * opciones: [{ tecla: "f", etiqueta: "Izquierda", valor: "izq" }]
 * correcta: el valor que cuenta como acierto (o null si no hay respuesta correcta).
 * sinRespuesta: el valor que se guarda si no responde a tiempo (p. ej. "no" en go/no-go).
 */
export function ensayo({ ctx, estimulo, opciones, correcta = null, duracion = null, duracionEstimulo = null, sinRespuesta = null, data = {}, leyenda = true, alTerminar }) {
  const comunes = {
    stimulus: estimulo,
    trial_duration: duracion,
    stimulus_duration: duracionEstimulo,
    data: { ...data, guardar: true, correcta },
  };
  const cerrar = (d, valor) => {
    d.resp = valor ?? sinRespuesta;
    if (correcta !== null && correcta !== undefined) d.correcto = d.resp === correcta;
    alTerminar?.(d);
  };
  if (ctx.botones) {
    return {
      type: P("jsPsychHtmlButtonResponse"),
      ...comunes,
      choices: opciones.map((o) => o.etiqueta),
      button_html: (c) => `<button class="jspsych-btn lab-boton-resp">${escapar(c)}</button>`,
      on_finish: (d) => cerrar(d, d.response == null ? null : opciones[d.response]?.valor),
    };
  }
  return {
    type: P("jsPsychHtmlKeyboardResponse"),
    ...comunes,
    choices: opciones.map((o) => o.tecla),
    prompt: leyenda ? `<div class="lab-leyenda">${opciones.map((o) => `<span><kbd>${escapar(nombreTecla(o.tecla))}</kbd> ${escapar(o.etiqueta)}</span>`).join("")}</div>` : null,
    on_finish: (d) => {
      const o = d.response == null ? null : opciones.find((x) => ctx.jsPsych.pluginAPI.compareKeys(d.response, x.tecla));
      cerrar(d, o ? o.valor : null);
    },
  };
}

/** Cruz de fijación (o pantalla en blanco) por un tiempo fijo o variable. */
export function fijacion(ms, texto = "+") {
  return {
    type: P("jsPsychHtmlKeyboardResponse"),
    stimulus: `<div class="lab-cruz">${texto}</div>`,
    choices: "NO_KEYS",
    trial_duration: ms,
    data: { relleno: true },
  };
}

export function pausa(ms) {
  return fijacion(ms, "");
}

/** Páginas de instrucciones con botones Anterior / Siguiente. */
export function instrucciones(paginas, { siguiente = "Siguiente" } = {}) {
  return {
    type: P("jsPsychInstructions"),
    pages: paginas.map((p) => `<div class="lab-instrucciones">${p}</div>`),
    show_clickable_nav: true,
    button_label_next: siguiente,
    button_label_previous: "Anterior",
    allow_keys: false,
    data: { relleno: true },
  };
}

/** Pantalla de "¿Listo?" con un botón. */
export function aviso(html, boton = "Empezar") {
  return {
    type: P("jsPsychHtmlButtonResponse"),
    stimulus: `<div class="lab-instrucciones">${html}</div>`,
    choices: [boton],
    data: { relleno: true },
  };
}

/** Retroalimentación breve según el último ensayo (para la práctica). */
export function retro(ctx, ms = 600) {
  return {
    type: P("jsPsychHtmlKeyboardResponse"),
    stimulus: () => {
      const u = ctx.jsPsych.data.get().filter({ guardar: true }).last(1).values()[0];
      if (!u) return "";
      if (u.resp == null && u.correcta !== null && !u.correcto) return `<div class="lab-retro mal">Muy lento</div>`;
      return u.correcto ? `<div class="lab-retro bien">Bien</div>` : `<div class="lab-retro mal">Error</div>`;
    },
    choices: "NO_KEYS",
    trial_duration: ms,
    data: { relleno: true },
  };
}

// ---------- estadística básica para los resúmenes ----------
export const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const mediana = (xs) => {
  if (!xs.length) return null;
  const a = xs.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
export const de = (xs) => {
  if (xs.length < 2) return null;
  const m = media(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
export const proporcion = (xs, f) => (xs.length ? xs.filter(f).length / xs.length : null);

/** Inversa de la normal estándar (Acklam), para d′. */
export function z(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p <= 0 || p >= 1) return NaN;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** d′ con la corrección log-lineal (Hautus, 1995): suma 0,5 a cada celda. */
export function dprima(aciertos, nSenal, falsas, nRuido) {
  if (!nSenal || !nRuido) return null;
  const h = (aciertos + 0.5) / (nSenal + 1);
  const f = (falsas + 0.5) / (nRuido + 1);
  return z(h) - z(f);
}

/** Atajos para los resúmenes: cada métrica es { clave, nombre, valor, unidad, principal? }. */
export const ms = (clave, nombre, valor, extra = {}) => ({ clave, nombre, valor: valor == null ? null : Math.round(valor), unidad: "ms", ...extra });
export const pct = (clave, nombre, valor, extra = {}) => ({ clave, nombre, valor: valor == null ? null : Math.round(valor * 1000) / 10, unidad: "%", ...extra });
export const num = (clave, nombre, valor, dec = 2, extra = {}) => ({ clave, nombre, valor: valor == null || Number.isNaN(valor) ? null : Math.round(valor * 10 ** dec) / 10 ** dec, unidad: "", ...extra });
export const cuenta = (clave, nombre, valor, extra = {}) => ({ clave, nombre, valor, unidad: "", ...extra });

/** Tiempos de reacción válidos: ensayos correctos con TR entre 150 ms y 3000 ms (corte fijo simple). */
export const trValidos = (ts, { min = 150, max = 3000 } = {}) => ts.filter((t) => t.correcto && typeof t.rt === "number" && t.rt >= min && t.rt <= max).map((t) => t.rt);
