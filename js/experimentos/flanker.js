import { ensayo, fijacion, instrucciones, aviso, retro, barajar, ms, pct, media, trValidos } from "./comun.js";

export default {
  id: "flanker",
  nombre: "Flanker (Eriksen)",
  area: "Atención selectiva",
  minutos: 3,
  descripcion: "Responde hacia dónde apunta la flecha del centro, ignorando las de los lados. Mide el costo de las distracciones que piden la respuesta contraria.",
  parametros: [
    { clave: "ensayos", nombre: "Ensayos", tipo: "numero", def: 64, min: 8, max: 400 },
    { clave: "congruentes", nombre: "Proporción congruente (%)", tipo: "numero", def: 50, min: 0, max: 100 },
    { clave: "practica", nombre: "Ensayos de práctica", tipo: "numero", def: 8, min: 0, max: 40 },
    { clave: "limite", nombre: "Tiempo para responder (ms)", tipo: "numero", def: 1500, min: 300, max: 10000 },
  ],

  construir(ctx) {
    const { p } = ctx;
    const opciones = [{ tecla: "f", etiqueta: "← Izquierda", valor: "izq" }, { tecla: "j", etiqueta: "Derecha →", valor: "der" }];
    const generar = (n) => {
      const nCong = Math.round(n * (p.congruentes / 100));
      return barajar(Array.from({ length: n }, (_, i) => ({ centro: i % 2 ? "izq" : "der", condicion: i < nCong ? "congruente" : "incongruente" })));
    };
    const flecha = (lado) => (lado === "izq" ? "←" : "→");
    const bloque = (n, fase) => generar(n).flatMap(({ centro, condicion }) => {
      const lados = condicion === "congruente" ? centro : centro === "izq" ? "der" : "izq";
      const fila = [lados, lados, centro, lados, lados].map(flecha).join("");
      const t = ensayo({ ctx, opciones, correcta: centro, duracion: p.limite, estimulo: `<div class="lab-flechas">${fila}</div>`, data: { fase, condicion, centro } });
      return fase === "practica" ? [fijacion(500), t, retro(ctx)] : [fijacion(500), t];
    });
    return [
      instrucciones([`<h2>Flanker</h2><p>Verás una fila de cinco flechas. Responde hacia dónde apunta <b>la del centro</b>.</p><p>${ctx.botones ? "Toca <b>← Izquierda</b> o <b>Derecha →</b>." : "Pulsa <kbd>F</kbd> si apunta a la izquierda y <kbd>J</kbd> si apunta a la derecha."}</p>`]),
      ...(p.practica > 0 ? [aviso("<p>Primero unos ensayos de práctica.</p>"), ...bloque(p.practica, "practica")] : []),
      aviso("<p>Empieza la prueba.</p>"),
      ...bloque(p.ensayos, "prueba"),
    ];
  },

  resumir(ensayos) {
    const ts = ensayos.filter((t) => t.fase === "prueba");
    const de = (c) => ts.filter((t) => t.condicion === c);
    const trC = media(trValidos(de("congruente")));
    const trI = media(trValidos(de("incongruente")));
    const prec = (xs) => (xs.length ? xs.filter((t) => t.correcto).length / xs.length : null);
    return [
      ms("efecto", "Efecto flanker (incongruente − congruente)", trI != null && trC != null ? trI - trC : null, { principal: true }),
      ms("tr_congruente", "TR congruente", trC),
      ms("tr_incongruente", "TR incongruente", trI),
      pct("prec_congruente", "Precisión congruente", prec(de("congruente"))),
      pct("prec_incongruente", "Precisión incongruente", prec(de("incongruente"))),
    ];
  },
};
