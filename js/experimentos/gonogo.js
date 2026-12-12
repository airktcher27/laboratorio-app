import { ensayo, fijacion, instrucciones, aviso, retro, barajar, elegir, ms, pct, num, cuenta, media, trValidos, dprima } from "./comun.js";

const LETRAS_GO = "BCDFGHKLMNPRST".split("");

export default {
  id: "gonogo",
  nombre: "Go / No-go",
  area: "Control inhibitorio",
  minutos: 3,
  descripcion: "Responde a todas las letras menos a la X. Mide qué tan bien frenas una respuesta que ya estaba en marcha (errores de comisión).",
  parametros: [
    { clave: "ensayos", nombre: "Ensayos", tipo: "numero", def: 80, min: 10, max: 400 },
    { clave: "nogo", nombre: "Proporción No-go (%)", tipo: "numero", def: 25, min: 5, max: 60 },
    { clave: "letraNogo", nombre: "Letra No-go", tipo: "texto", def: "X" },
    { clave: "duracion", nombre: "Duración del estímulo (ms)", tipo: "numero", def: 500, min: 100, max: 3000 },
    { clave: "limite", nombre: "Tiempo para responder (ms)", tipo: "numero", def: 1000, min: 200, max: 5000 },
    { clave: "practica", nombre: "Ensayos de práctica", tipo: "numero", def: 8, min: 0, max: 40 },
  ],

  construir(ctx) {
    const { p } = ctx;
    const nogo = ((String(p.letraNogo || "X").trim().match(/[A-Za-zÑñ]/) || ["X"])[0]).toUpperCase();
    const letras = LETRAS_GO.filter((l) => l !== nogo);
    const opciones = [{ tecla: " ", etiqueta: "¡Ya!", valor: "si" }];
    const bloque = (n, fase) => {
      const nNo = Math.max(1, Math.round(n * (p.nogo / 100)));
      const lista = barajar(Array.from({ length: n }, (_, i) => (i < nNo ? "nogo" : "go")));
      return lista.flatMap((cond) => {
        const letra = cond === "nogo" ? nogo : elegir(letras);
        const t = ensayo({
          ctx, opciones, correcta: cond === "go" ? "si" : "no", sinRespuesta: "no",
          duracion: p.limite, duracionEstimulo: p.duracion, leyenda: false,
          estimulo: `<div class="lab-letra">${letra}</div>`, data: { fase, condicion: cond, letra },
        });
        return fase === "practica" ? [fijacion(400), t, retro(ctx)] : [fijacion(400), t];
      });
    };
    return [
      instrucciones([`<h2>Go / No-go</h2><p>Aparecerán letras una por una.</p><p>${ctx.botones ? "Toca <b>¡Ya!</b>" : "Pulsa la <kbd>barra espaciadora</kbd>"} lo más rápido que puedas con cada letra, <b>excepto con la ${nogo}</b>: con la ${nogo} no hagas nada.</p>`]),
      ...(p.practica > 0 ? [aviso("<p>Primero unos ensayos de práctica.</p>"), ...bloque(p.practica, "practica")] : []),
      aviso("<p>Empieza la prueba.</p>"),
      ...bloque(p.ensayos, "prueba"),
    ];
  },

  resumir(ensayos) {
    const ts = ensayos.filter((t) => t.fase === "prueba");
    const go = ts.filter((t) => t.condicion === "go");
    const no = ts.filter((t) => t.condicion === "nogo");
    const aciertos = go.filter((t) => t.resp === "si").length;
    const comisiones = no.filter((t) => t.resp === "si").length;
    return [
      pct("comision", "Errores de comisión (respondió a la No-go)", no.length ? comisiones / no.length : null, { principal: true, menosEsMejor: true }),
      pct("omision", "Omisiones (no respondió a una Go)", go.length ? (go.length - aciertos) / go.length : null),
      ms("tr_go", "TR medio en Go", media(trValidos(go))),
      num("dprima", "d′ (sensibilidad)", dprima(aciertos, go.length, comisiones, no.length)),
      cuenta("n_nogo", "Ensayos No-go", no.length),
    ];
  },
};
