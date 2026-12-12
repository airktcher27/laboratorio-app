import { ensayo, fijacion, instrucciones, aviso, retro, barajar, elegir, ms, pct, media, trValidos } from "./comun.js";

const COLORES = [
  { valor: "rojo", palabra: "ROJO", css: "#e0412f", tecla: "d", etiqueta: "Rojo" },
  { valor: "verde", palabra: "VERDE", css: "#2f9e44", tecla: "f", etiqueta: "Verde" },
  { valor: "azul", palabra: "AZUL", css: "#2f6fe0", tecla: "j", etiqueta: "Azul" },
  { valor: "amarillo", palabra: "AMARILLO", css: "#e6b800", tecla: "k", etiqueta: "Amarillo" },
];

export default {
  id: "stroop",
  nombre: "Stroop",
  area: "Control inhibitorio",
  minutos: 4,
  descripcion: "Di el color de la tinta, no lo que dice la palabra. Mide cuánto te frena la interferencia cuando la palabra y el color no coinciden.",
  parametros: [
    { clave: "ensayos", nombre: "Ensayos", tipo: "numero", def: 60, min: 8, max: 400 },
    { clave: "congruentes", nombre: "Proporción congruente (%)", tipo: "numero", def: 40, min: 0, max: 100 },
    { clave: "neutros", nombre: "Incluir ensayos neutros (XXXX)", tipo: "casilla", def: true },
    { clave: "practica", nombre: "Ensayos de práctica", tipo: "numero", def: 8, min: 0, max: 40 },
    { clave: "limite", nombre: "Tiempo para responder (ms)", tipo: "numero", def: 2500, min: 500, max: 10000 },
  ],

  construir(ctx) {
    const { p } = ctx;
    const opciones = COLORES.map((c) => ({ tecla: c.tecla, etiqueta: c.etiqueta, valor: c.valor }));
    const generar = (n) => {
      const lista = [];
      const nCong = Math.round(n * (p.congruentes / 100));
      const nNeu = p.neutros ? Math.round((n - nCong) / 3) : 0;
      for (let i = 0; i < n; i++) {
        const tinta = COLORES[i % COLORES.length];
        let condicion, palabra;
        if (i < nCong) { condicion = "congruente"; palabra = tinta.palabra; }
        else if (i < nCong + nNeu) { condicion = "neutro"; palabra = "X".repeat(tinta.palabra.length); }
        else { condicion = "incongruente"; palabra = elegir(COLORES.filter((c) => c !== tinta)).palabra; }
        lista.push({ tinta, palabra, condicion });
      }
      return barajar(lista);
    };
    const bloque = (n, fase) => generar(n).flatMap(({ tinta, palabra, condicion }) => {
      const t = ensayo({
        ctx, opciones, correcta: tinta.valor, duracion: p.limite,
        estimulo: `<div class="lab-palabra" style="color:${tinta.css}">${palabra}</div>`,
        data: { fase, condicion, palabra, tinta: tinta.valor },
      });
      return fase === "practica" ? [fijacion(500), t, retro(ctx)] : [fijacion(500), t];
    });
    const muestra = COLORES.map((c) => `<span style="color:${c.css};font-weight:800">${c.etiqueta}</span>${ctx.botones ? "" : ` = <kbd>${c.tecla.toUpperCase()}</kbd>`}`).join(" · ");
    return [
      instrucciones([
        `<h2>Stroop</h2><p>Verás palabras de colores escritas con tinta de color.</p><p>Responde <b>el color de la tinta</b> e ignora lo que dice la palabra. Si ves <span style="color:#2f6fe0;font-weight:800">ROJO</span>, la respuesta es <b>azul</b>.</p><p>${muestra}</p><p>Ve rápido, pero tratando de no equivocarte.</p>`,
      ]),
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
    const trN = media(trValidos(de("neutro")));
    const prec = (xs) => (xs.length ? xs.filter((t) => t.correcto).length / xs.length : null);
    return [
      ms("efecto", "Efecto Stroop (incongruente − congruente)", trI != null && trC != null ? trI - trC : null, { principal: true }),
      ms("tr_congruente", "TR congruente", trC),
      ms("tr_incongruente", "TR incongruente", trI),
      ...(de("neutro").length ? [ms("tr_neutro", "TR neutro", trN)] : []),
      pct("prec_congruente", "Precisión congruente", prec(de("congruente"))),
      pct("prec_incongruente", "Precisión incongruente", prec(de("incongruente"))),
    ];
  },
};
