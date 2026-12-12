import { ensayo, fijacion, instrucciones, aviso, retro, entre, barajar, ms, pct, cuenta, media, mediana, de, trValidos } from "./comun.js";

export default {
  id: "tr",
  nombre: "Tiempo de reacción",
  area: "Atención y velocidad",
  minutos: 3,
  descripcion: "Responde lo más rápido que puedas cuando aparece el estímulo. En la versión simple hay un solo estímulo; en la de elección, uno a cada lado.",
  parametros: [
    { clave: "tipo", nombre: "Versión", tipo: "opciones", def: "eleccion", opciones: [["simple", "Simple (una respuesta)"], ["eleccion", "De elección (izquierda o derecha)"]] },
    { clave: "ensayos", nombre: "Ensayos", tipo: "numero", def: 40, min: 4, max: 300 },
    { clave: "practica", nombre: "Ensayos de práctica", tipo: "numero", def: 6, min: 0, max: 40 },
    { clave: "esperaMin", nombre: "Espera mínima antes del estímulo (ms)", tipo: "numero", def: 600, min: 100, max: 5000 },
    { clave: "esperaMax", nombre: "Espera máxima (ms)", tipo: "numero", def: 1800, min: 100, max: 8000 },
    { clave: "limite", nombre: "Tiempo para responder (ms)", tipo: "numero", def: 1500, min: 300, max: 10000 },
  ],

  construir(ctx) {
    const { p } = ctx;
    const simple = p.tipo === "simple";
    const opciones = simple
      ? [{ tecla: " ", etiqueta: "¡Ya!", valor: "si" }]
      : [{ tecla: "f", etiqueta: "Izquierda", valor: "izq" }, { tecla: "j", etiqueta: "Derecha", valor: "der" }];
    const bloque = (n, fase) => {
      const lados = simple ? Array(n).fill("centro") : barajar(Array.from({ length: n }, (_, i) => (i % 2 ? "izq" : "der")));
      return lados.flatMap((lado) => {
        const espera = entre(p.esperaMin, Math.max(p.esperaMin, p.esperaMax));
        const est = `<div class="lab-campo-tr"><span class="lab-circulo ${lado}"></span></div>`;
        const t = ensayo({
          ctx, estimulo: est, opciones, duracion: p.limite,
          correcta: simple ? "si" : lado,
          data: { fase, lado, espera },
        });
        return fase === "practica" ? [fijacion(espera), t, retro(ctx)] : [fijacion(espera), t];
      });
    };
    const como = simple
      ? (ctx.botones ? "toca <b>¡Ya!</b>" : "pulsa la <kbd>barra espaciadora</kbd>")
      : (ctx.botones ? "toca <b>Izquierda</b> o <b>Derecha</b> según el lado" : "pulsa <kbd>F</kbd> si aparece a la izquierda y <kbd>J</kbd> si aparece a la derecha");
    return [
      instrucciones([
        `<h2>Tiempo de reacción</h2><p>Mira la cruz del centro. Después de una espera variable aparece un círculo.</p><p>Cuando lo veas, ${como}, lo más rápido que puedas sin equivocarte.</p>`,
      ]),
      ...(p.practica > 0 ? [aviso("<p>Primero unos ensayos de práctica, con aviso de acierto.</p>"), ...bloque(p.practica, "practica")] : []),
      aviso("<p>Ahora empieza la prueba. Ya no verás si acertaste.</p>"),
      ...bloque(p.ensayos, "prueba"),
    ];
  },

  resumir(ensayos) {
    const ts = ensayos.filter((t) => t.fase === "prueba");
    const rts = trValidos(ts);
    return [
      ms("tr_media", "TR medio (correctos)", media(rts), { principal: true }),
      ms("tr_mediana", "TR mediano", mediana(rts)),
      ms("tr_de", "Desviación estándar", de(rts)),
      pct("precision", "Precisión", ts.length ? ts.filter((t) => t.correcto).length / ts.length : null),
      cuenta("anticipaciones", "Anticipaciones (< 150 ms)", ts.filter((t) => typeof t.rt === "number" && t.rt < 150).length),
      cuenta("omisiones", "Sin respuesta", ts.filter((t) => t.rt == null).length),
    ];
  },
};
