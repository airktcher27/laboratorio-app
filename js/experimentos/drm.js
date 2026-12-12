import { ensayo, fijacion, instrucciones, aviso, barajar, pct, num, escapar } from "./comun.js";

const P = (n) => globalThis[n];

// Listas propias al estilo del paradigma DRM (Deese, 1959; Roediger y McDermott, 1995):
// diez asociados de una palabra crítica que NUNCA se presenta. No son listas normadas;
// para investigar en serio usa listas con normas en español.
export const LISTAS = [
  { critica: "sueño", palabras: ["cama", "descanso", "despertar", "cansado", "soñar", "almohada", "bostezo", "siesta", "noche", "roncar"] },
  { critica: "dulce", palabras: ["azúcar", "amargo", "caramelo", "miel", "chocolate", "sabor", "postre", "torta", "golosina", "rico"] },
  { critica: "silla", palabras: ["mesa", "sentarse", "patas", "asiento", "sofá", "escritorio", "cojín", "banco", "madera", "respaldo"] },
  { critica: "frío", palabras: ["caliente", "nieve", "invierno", "hielo", "temblar", "abrigo", "helado", "congelar", "calor", "bufanda"] },
  { critica: "montaña", palabras: ["colina", "valle", "cima", "escalar", "cumbre", "roca", "alta", "sendero", "pico", "cordillera"] },
  { critica: "aguja", palabras: ["hilo", "coser", "alfiler", "punta", "pinchar", "dedal", "pajar", "tela", "inyección", "agujero"] },
  { critica: "ladrón", palabras: ["robar", "policía", "atracador", "crimen", "cárcel", "bolso", "dinero", "arma", "delincuente", "huir"] },
  { critica: "médico", palabras: ["enfermera", "hospital", "enfermo", "paciente", "consultorio", "receta", "salud", "cirujano", "clínica", "medicina"] },
];

export default {
  id: "drm",
  nombre: "Falsas memorias (DRM)",
  area: "Memoria y testimonio",
  minutos: 5,
  descripcion: "Estudia listas de palabras y luego reconoce cuáles viste. Mide cuántas veces «recuerdas» una palabra muy asociada que nunca apareció, como pasa con los testigos.",
  parametros: [
    { clave: "listas", nombre: "Listas para estudiar (el resto sirve de control)", tipo: "numero", def: 4, min: 1, max: 6 },
    { clave: "duracion", nombre: "Tiempo por palabra (ms)", tipo: "numero", def: 1500, min: 300, max: 5000 },
    { clave: "distractor", nombre: "Tarea distractora entre estudio y prueba (s)", tipo: "numero", def: 30, min: 0, max: 180 },
    { clave: "confianza", nombre: "Preguntar la confianza después de cada respuesta", tipo: "casilla", def: true },
  ],

  construir(ctx) {
    const { p } = ctx;
    const orden = barajar(LISTAS);
    const nEst = Math.min(Math.max(1, p.listas), LISTAS.length - 1);
    const estudiadas = orden.slice(0, nEst);
    const control = orden.slice(nEst, nEst + Math.max(1, Math.min(nEst, LISTAS.length - nEst)));
    ctx.extras.estudiadas = estudiadas.map((l) => l.critica);
    ctx.extras.control = control.map((l) => l.critica);

    const tl = [
      instrucciones([`<h2>Memoria de palabras</h2><p>Verás varias listas de palabras, una palabra a la vez. Trata de recordarlas todas.</p><p>Después te mostraremos palabras y dirás si estaban o no en las listas.</p>`]),
      aviso("<p>Pon atención: empieza la primera lista.</p>"),
    ];
    estudiadas.forEach((l, i) => {
      if (i > 0) tl.push(fijacion(1500, "· · ·"));
      for (const w of l.palabras) {
        tl.push({ type: P("jsPsychHtmlKeyboardResponse"), stimulus: `<div class="lab-palabra-estudio">${escapar(w)}</div>`, choices: "NO_KEYS", trial_duration: p.duracion, data: { relleno: true } });
        tl.push(fijacion(250, ""));
      }
    });
    if (p.distractor > 0) {
      const fin = { t: 0, vueltas: 0 };
      const cuenta = {
        type: P("jsPsychHtmlButtonResponse"),
        stimulus: () => {
          const a = 10 + Math.floor(Math.random() * 40), b = 2 + Math.floor(Math.random() * 9);
          cuenta.data.op = `${a} × ${b}`;
          return `<p class="lab-pregunta">Mientras tanto, unas cuentas rápidas:</p><div class="lab-palabra-estudio">${a} × ${b}</div><p class="lab-pregunta">¿El resultado es par?</p>`;
        },
        choices: ["Sí", "No"],
        data: { relleno: true, op: "" },
      };
      tl.push({
        timeline: [cuenta],
        on_timeline_start: () => { if (!fin.t) fin.t = performance.now() + p.distractor * 1000; },
        // Tope de vueltas por si el reloj no avanza (y para que nunca se quede pegado).
        loop_function: () => ++fin.vueltas < Math.ceil(p.distractor) * 2 && performance.now() < fin.t,
      });
    }
    tl.push(aviso(`<p>Ahora la prueba. Verás palabras una por una. Responde si la palabra <b>estaba</b> en alguna de las listas que estudiaste.</p>`));

    const items = [];
    for (const l of estudiadas) {
      [0, 4, 8].forEach((k) => items.push({ palabra: l.palabras[k], tipo: "estudiada", lista: l.critica }));
      items.push({ palabra: l.critica, tipo: "critica", lista: l.critica });
    }
    for (const l of control) {
      [0, 4, 8].forEach((k) => items.push({ palabra: l.palabras[k], tipo: "control", lista: l.critica }));
      items.push({ palabra: l.critica, tipo: "critica_control", lista: l.critica });
    }
    const opciones = [{ tecla: "s", etiqueta: "Sí, estaba", valor: "si" }, { tecla: "n", etiqueta: "No estaba", valor: "no" }];
    for (const it of barajar(items)) {
      tl.push(ensayo({
        ctx, opciones, correcta: it.tipo === "estudiada" ? "si" : "no",
        estimulo: `<div class="lab-palabra-estudio">${escapar(it.palabra)}</div>`,
        data: { fase: "prueba", ...it },
      }));
      if (p.confianza) {
        tl.push({
          type: P("jsPsychHtmlButtonResponse"),
          stimulus: `<p class="lab-pregunta">¿Qué tan seguro estás?</p>`,
          choices: ["Adivino", "Algo seguro", "Muy seguro"],
          data: { relleno: true },
          on_finish: (d) => {
            const ult = ctx.jsPsych.data.get().filter({ guardar: true }).last(1).values()[0];
            if (ult) ult.confianza = d.response == null ? null : d.response + 1;
          },
        });
      }
    }
    return tl;
  },

  resumir(ensayos) {
    const ts = ensayos.filter((t) => t.fase === "prueba");
    const si = (tipo) => {
      const xs = ts.filter((t) => t.tipo === tipo);
      return xs.length ? xs.filter((t) => t.resp === "si").length / xs.length : null;
    };
    const conf = ts.filter((t) => t.tipo === "critica" && t.resp === "si" && t.confianza).map((t) => t.confianza);
    return [
      pct("falsa_critica", "Falso reconocimiento de la palabra crítica", si("critica"), { principal: true }),
      pct("aciertos", "Aciertos (palabras estudiadas)", si("estudiada")),
      pct("falsas_control", "Falsas alarmas en palabras de listas no estudiadas", si("control")),
      pct("critica_control", "Falsas alarmas en críticas no estudiadas", si("critica_control")),
      num("confianza_critica", "Confianza media al «recordar» la crítica (1–3)", conf.length ? conf.reduce((a, b) => a + b, 0) / conf.length : null, 1),
    ];
  },
};
