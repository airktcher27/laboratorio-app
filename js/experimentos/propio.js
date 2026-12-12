// Experimentos que armas tú en el Diseñador.
// Un diseño es: nombre, instrucciones y bloques. Cada bloque tiene su forma de responder y su lista de estímulos,
// escrita una por línea:  texto del estímulo | respuesta correcta | condición
import { ensayo, fijacion, instrucciones, aviso, retro, barajar, escapar, ms, pct, media, trValidos, cuenta } from "./comun.js";

const P = (n) => globalThis[n];

/** "f=Sí, j=No" → [{tecla:"f", etiqueta:"Sí", valor:"Sí"}, …] */
export function leerOpciones(texto) {
  return String(texto || "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = /^(.+?)\s*=\s*(.+)$/.exec(s);
      const tecla = (m ? m[1] : s).trim().toLowerCase().replace(/^espacio$/, " ");
      const etiqueta = (m ? m[2] : s).trim();
      return { tecla: tecla === "espacio" ? " " : tecla, etiqueta, valor: etiqueta };
    });
}

export function leerEstimulos(texto) {
  return String(texto || "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const [est, correcta, condicion] = l.split("|").map((x) => x?.trim());
      return { estimulo: est || "", correcta: correcta || null, condicion: condicion || null };
    });
}

export function disenoVacio() {
  return {
    id: "d" + Date.now().toString(36),
    nombre: "Mi experimento",
    instrucciones: "Responde lo más rápido que puedas.",
    bloques: [bloqueVacio()],
    creado: Date.now(),
  };
}

export function bloqueVacio() {
  return {
    nombre: "Bloque 1",
    respuesta: "teclas",
    opciones: "f=Sí, j=No",
    escalaMin: 1, escalaMax: 7, escalaIzq: "Nada", escalaDer: "Mucho",
    fijacion: 500, limite: 0, repeticiones: 1, aleatorio: true, retro: false, html: false,
    estimulos: "perro | Sí | animal\nmesa | No | objeto",
  };
}

/** Convierte un diseño en un experimento como los demás (construir + resumir). */
export function desdeDiseno(d) {
  return {
    id: "propio:" + d.id,
    nombre: d.nombre || "Experimento propio",
    area: "Diseñado por ti",
    minutos: null,
    descripcion: d.instrucciones || "",
    propio: true,
    parametros: [],
    construir(ctx) {
      const tl = [instrucciones([`<h2>${escapar(d.nombre)}</h2>${String(d.instrucciones || "").split(/\n{2,}/).map((p) => `<p>${escapar(p).replace(/\n/g, "<br>")}</p>`).join("")}`])];
      (d.bloques || []).forEach((b, bi) => {
        if (bi > 0 || (d.bloques || []).length > 1) tl.push(aviso(`<p><b>${escapar(b.nombre || `Bloque ${bi + 1}`)}</b></p>`, "Empezar"));
        let lista = [];
        const est = leerEstimulos(b.estimulos);
        for (let r = 0; r < Math.max(1, Number(b.repeticiones) || 1); r++) lista.push(...est);
        if (b.aleatorio) lista = barajar(lista);
        const html = (t) => (b.html ? t.estimulo : `<div class="lab-texto-estimulo">${escapar(t.estimulo)}</div>`);
        for (const t of lista) {
          if (Number(b.fijacion) > 0) tl.push(fijacion(Number(b.fijacion)));
          const data = { fase: "prueba", bloque: b.nombre || `Bloque ${bi + 1}`, estimulo: t.estimulo, condicion: t.condicion };
          const limite = Number(b.limite) > 0 ? Number(b.limite) : null;
          if (b.respuesta === "escala") {
            tl.push({
              type: P("jsPsychHtmlSliderResponse"),
              stimulus: html(t),
              min: Number(b.escalaMin) || 0, max: Number(b.escalaMax) || 10, step: 1,
              slider_start: Math.round(((Number(b.escalaMin) || 0) + (Number(b.escalaMax) || 10)) / 2),
              labels: [escapar(b.escalaIzq || String(b.escalaMin)), escapar(b.escalaDer || String(b.escalaMax))],
              require_movement: true, button_label: "Siguiente",
              trial_duration: limite,
              data: { ...data, guardar: true, correcta: null },
              on_finish: (x) => { x.resp = x.response == null ? null : Number(x.response); },
            });
          } else if (b.respuesta === "texto") {
            tl.push({
              type: P("jsPsychSurveyText"),
              preamble: html(t),
              questions: [{ prompt: "", rows: 2, required: false }],
              button_label: "Siguiente",
              data: { ...data, guardar: true, correcta: t.correcta },
              on_finish: (x) => {
                x.resp = x.response?.Q0 ?? "";
                if (t.correcta) x.correcto = x.resp.trim().toLowerCase() === t.correcta.trim().toLowerCase();
              },
            });
          } else {
            const opciones = leerOpciones(b.opciones);
            const op = opciones.length ? opciones : [{ tecla: " ", etiqueta: "Seguir", valor: "Seguir" }];
            const correcta = t.correcta ? op.find((o) => o.valor.toLowerCase() === t.correcta.toLowerCase())?.valor ?? t.correcta : null;
            tl.push(ensayo({ ctx, estimulo: html(t), opciones: op, correcta, duracion: limite, data }));
            if (b.retro && correcta) tl.push(retro(ctx));
          }
        }
      });
      tl.push(aviso("<p>¡Listo! Gracias.</p>", "Terminar"));
      return tl;
    },
    resumir(ensayos) {
      const ts = ensayos.filter((t) => t.fase === "prueba");
      const conCorrecta = ts.filter((t) => t.correcta != null && t.correcta !== "");
      const m = [
        ms("tr_media", "TR medio", media(ts.filter((t) => typeof t.rt === "number" && (t.correcto !== false)).map((t) => t.rt)), { principal: true }),
      ];
      if (conCorrecta.length) m.push(pct("precision", "Precisión", conCorrecta.filter((t) => t.correcto).length / conCorrecta.length));
      const condiciones = [...new Set(ts.map((t) => t.condicion).filter(Boolean))];
      for (const c of condiciones.slice(0, 6)) {
        const xs = ts.filter((t) => t.condicion === c);
        const rts = conCorrecta.length ? trValidos(xs) : xs.filter((t) => typeof t.rt === "number").map((t) => t.rt);
        m.push(ms("tr_" + c, `TR · ${c}`, media(rts)));
        const esc = xs.filter((t) => typeof t.resp === "number").map((t) => t.resp);
        if (esc.length) m.push({ clave: "escala_" + c, nombre: `Escala media · ${c}`, valor: Math.round(media(esc) * 100) / 100, unidad: "" });
      }
      m.push(cuenta("n", "Ensayos", ts.length));
      return m;
    },
  };
}
