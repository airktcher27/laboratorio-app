import { instrucciones, aviso, barajar, escapar, num, cuenta, media } from "./comun.js";

const P = (n) => globalThis[n];

const COMIDAS = ["Mango", "Queso", "Camarones", "Maní", "Fresas", "Aguacate", "Arequipe", "Lentejas", "Pescado", "Guayaba", "Huevo", "Coco"];

/**
 * Diseños de la tarea de alergias (aprendizaje causal, como en Dickinson, Shanks y Evenden, 1984).
 * Las letras son comidas que se sortean en cada sesión.
 */
export const DISENOS_ALERGIAS = {
  bloqueo: {
    nombre: "Bloqueo",
    fases: [
      { nombre: "Fase 1", ensayos: [["A", true], ["E", false]] },
      { nombre: "Fase 2", ensayos: [["AB", true], ["CD", true], ["E", false]] },
    ],
    prueba: ["B", "D", "A", "C", "E"],
    explica: "A ya predice la alergia cuando aparece con B, así que B debería quedar bloqueado: juzgarás B más bajo que D, que aprendió con C (también nuevo).",
  },
  inhibicion: {
    nombre: "Inhibición",
    fases: [{ nombre: "Entrenamiento", ensayos: [["A", true], ["AX", false], ["E", false]] }],
    prueba: ["X", "A", "E", "AX"],
    explica: "A da alergia, pero con X no: X debería volverse una comida que «protege», con un juicio por debajo de E.",
  },
  sobreexpectativa: {
    nombre: "Sobreexpectativa",
    fases: [
      { nombre: "Por separado", ensayos: [["A", true], ["B", true], ["E", false]] },
      { nombre: "Juntos", ensayos: [["AB", true], ["C", true], ["E", false]] },
    ],
    prueba: ["A", "B", "C", "E"],
    explica: "Juntas, A y B predicen «más alergia» de la que hay; el modelo dice que A y B bajan un poco.",
  },
};

export default {
  id: "alergias",
  nombre: "Alergias (aprendizaje causal)",
  area: "Aprendizaje asociativo",
  minutos: 6,
  descripcion: "Eres el médico de una persona con alergias. En cada comida predices si le dará alergia y luego ves qué pasó. Tus juicios se pueden ajustar con Rescorla-Wagner en el simulador.",
  conRW: true,
  parametros: [
    { clave: "diseno", nombre: "Diseño", tipo: "opciones", def: "bloqueo", opciones: Object.entries(DISENOS_ALERGIAS).map(([k, v]) => [k, v.nombre]) },
    { clave: "repeticiones", nombre: "Veces que se repite cada comida por fase", tipo: "numero", def: 8, min: 2, max: 30 },
    { clave: "paciente", nombre: "Nombre del paciente", tipo: "texto", def: "el señor Gómez" },
  ],

  construir(ctx) {
    const { p } = ctx;
    const d = DISENOS_ALERGIAS[p.diseno] || DISENOS_ALERGIAS.bloqueo;
    const letras = [...new Set([...d.fases.flatMap((f) => f.ensayos.map(([c]) => c)), ...d.prueba].join("").split(""))].sort();
    const comidas = barajar(COMIDAS).slice(0, letras.length);
    const mapa = Object.fromEntries(letras.map((l, i) => [l, comidas[i]]));
    ctx.extras.mapa = mapa;
    ctx.extras.diseno = p.diseno;
    const nombres = (claves) => claves.split("").map((c) => mapa[c]);
    const plato = (claves) => `<div class="lab-plato">${nombres(claves).map((n) => `<span>${escapar(n)}</span>`).join("")}</div>`;
    const paciente = escapar(p.paciente || "el paciente");
    const juicio = (claves, fase, faseNombre, alergia) => ({
      type: P("jsPsychHtmlSliderResponse"),
      stimulus: `<p class="lab-pregunta">Hoy ${paciente} comió:</p>${plato(claves)}<p class="lab-pregunta">¿Qué tan probable es que le dé alergia?</p>`,
      labels: ["0<br>Seguro que no", "5", "10<br>Seguro que sí"],
      min: 0, max: 10, step: 1, slider_start: 5, require_movement: true,
      button_label: "Responder",
      data: { guardar: true, fase, faseNombre, claves, comidas: nombres(claves).join(" + "), alergia },
      on_finish: (x) => { x.valoracion = Number(x.response); },
    });
    const resultado = (alergia) => ({
      type: P("jsPsychHtmlButtonResponse"),
      stimulus: alergia
        ? `<div class="lab-resultado mal">Le dio <b>alergia</b>.</div>`
        : `<div class="lab-resultado bien"><b>No</b> le dio alergia.</div>`,
      choices: ["Siguiente"],
      data: { relleno: true },
    });
    const timeline = [
      instrucciones([
        `<h2>Las alergias de ${paciente}</h2><p>Eres su médico. Cada día verás lo que comió y tendrás que juzgar <b>qué tan probable es que le dé alergia</b>, de 0 a 10.</p><p>Después verás si le dio o no. Al principio tendrás que adivinar; con el tiempo aprenderás qué comidas le hacen daño.</p>`,
        `<p>Al final te preguntaremos por algunas comidas solas, <b>sin</b> decirte qué pasó.</p><p>No hay trampa: responde lo que de verdad crees en cada momento.</p>`,
      ]),
    ];
    d.fases.forEach((f, fi) => {
      if (fi > 0) timeline.push(aviso(`<p>Pasaron unos días. ${paciente[0].toUpperCase() + paciente.slice(1)} sigue comiendo y tú sigues anotando.</p>`, "Seguir"));
      const lista = barajar(f.ensayos.flatMap(([c, a]) => Array(p.repeticiones).fill([c, a])));
      for (const [c, a] of lista) timeline.push(juicio(c, "aprendizaje", f.nombre, a), resultado(a));
    });
    timeline.push(aviso("<p>Ahora la prueba: verás algunas comidas <b>solas</b>. Juzga qué tan probable es que cada una le dé alergia. Ya no verás el resultado.</p>"));
    for (const c of barajar(d.prueba)) timeline.push(juicio(c, "prueba", "Prueba", null));
    return timeline;
  },

  resumir(ensayos, p, extras = {}) {
    const prueba = (c) => ensayos.find((t) => t.fase === "prueba" && t.claves === c)?.valoracion ?? null;
    const m = [];
    const disenoId = extras.diseno || p?.diseno;
    if (disenoId === "bloqueo") {
      const b = prueba("B"), dd = prueba("D");
      m.push(num("bloqueo", "Índice de bloqueo (D − B)", b != null && dd != null ? dd - b : null, 1, { principal: true }));
      m.push(num("B", "Juicio de B (bloqueada)", b, 0), num("D", "Juicio de D (control)", dd, 0));
    } else if (disenoId === "inhibicion") {
      const x = prueba("X"), e = prueba("E");
      m.push(num("inhibicion", "Inhibición (E − X)", x != null && e != null ? e - x : null, 1, { principal: true }));
      m.push(num("X", "Juicio de X", x, 0), num("A", "Juicio de A", prueba("A"), 0));
    } else {
      m.push(num("A", "Juicio de A", prueba("A"), 0, { principal: true }), num("B", "Juicio de B", prueba("B"), 0), num("C", "Juicio de C (control)", prueba("C"), 0));
    }
    const apr = ensayos.filter((t) => t.fase === "aprendizaje");
    const ult = apr.slice(-Math.max(4, Math.round(apr.length / 4)));
    const error = media(ult.map((t) => Math.abs((t.alergia ? 10 : 0) - t.valoracion)));
    m.push(num("error_final", "Error medio al final del aprendizaje (0–10)", error, 1), cuenta("juicios", "Juicios", ensayos.length));
    return m;
  },
};
