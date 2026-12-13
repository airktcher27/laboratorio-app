// Gráficos en SVG sin librerías. Los colores salen de las variables del tema, así que siguen al estilo y al modo.
import { escapar } from "./estado.js";

export const COLORES = ["var(--serie-1)", "var(--serie-2)", "var(--serie-3)", "var(--serie-4)", "var(--serie-5)", "var(--serie-6)", "var(--serie-7)", "var(--serie-8)"];

const fmt = (v) => {
  const a = Math.abs(v);
  const d = a >= 100 ? 0 : a >= 10 ? 1 : 2;
  return Number(v.toFixed(d)).toLocaleString("es-CO");
};

/** Marcas "bonitas" para un eje. */
export function marcas(min, max, cuantas = 5) {
  if (min === max) { min -= 1; max += 1; }
  const paso0 = (max - min) / cuantas;
  const pot = 10 ** Math.floor(Math.log10(paso0));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= paso0) || paso0;
  const ini = Math.ceil(min / paso - 1e-9) * paso;
  const out = [];
  for (let v = ini; v <= max + paso * 1e-6; v += paso) out.push(Number(v.toFixed(10)));
  return out;
}

/**
 * Gráfico de líneas.
 * series: [{ nombre, puntos: [[x, y], …], color?, punteada?, puntos?: bool }]
 * opciones: { yMin, yMax, xMin, xMax, divisiones: [{ x, texto }], etiquetaX, etiquetaY, alto, cero }
 */
export function lineas(series, o = {}) {
  const W = 720, H = o.alto || 300, m = { i: 46, d: 14, a: 14, b: 38 };
  const xs = series.flatMap((s) => s.puntos.map((p) => p[0]));
  const ys = series.flatMap((s) => s.puntos.map((p) => p[1])).filter((y) => y != null && Number.isFinite(y));
  if (!xs.length) return `<p class="vacio">Todavía no hay datos para graficar.</p>`;
  const xMin = o.xMin ?? Math.min(...xs), xMax = o.xMax ?? Math.max(...xs);
  let yMin = o.yMin ?? Math.min(0, ...ys), yMax = o.yMax ?? Math.max(...ys);
  if (yMin === yMax) { yMin -= 1; yMax += 1; }
  const pad = (yMax - yMin) * 0.06;
  if (o.yMin == null) yMin -= pad;
  if (o.yMax == null) yMax += pad;
  const X = (x) => m.i + ((x - xMin) / (xMax - xMin || 1)) * (W - m.i - m.d);
  const Y = (y) => m.a + (1 - (y - yMin) / (yMax - yMin)) * (H - m.a - m.b);
  const ty = marcas(yMin, yMax, 5).filter((v) => v >= yMin && v <= yMax);
  const tx = marcas(xMin, xMax, 6).filter((v) => v >= xMin && v <= xMax && Number.isInteger(v));
  let svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapar(o.titulo || "Gráfico")}">`;
  for (const v of ty) svg += `<line class="rejilla-g" x1="${m.i}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}"/><text class="eje" x="${m.i - 6}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  if (yMin < 0 && yMax > 0) svg += `<line class="cero" x1="${m.i}" x2="${W - m.d}" y1="${Y(0)}" y2="${Y(0)}"/>`;
  for (const v of tx) svg += `<text class="eje" x="${X(v)}" y="${H - m.b + 16}" text-anchor="middle">${fmt(v)}</text>`;
  for (const d of o.divisiones || []) {
    svg += `<line class="division" x1="${X(d.x)}" x2="${X(d.x)}" y1="${m.a}" y2="${H - m.b}"/>`;
    if (d.texto) svg += `<text class="eje division-texto" x="${X(d.x) + 4}" y="${m.a + 10}">${escapar(d.texto)}</text>`;
  }
  series.forEach((s, i) => {
    const color = s.color || COLORES[i % COLORES.length];
    const pts = s.puntos.filter((p) => p[1] != null && Number.isFinite(p[1]));
    if (!pts.length) return;
    const d = pts.map((p, k) => `${k ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
    svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${s.grosor || 2.4}" ${s.punteada ? 'stroke-dasharray="6 5"' : ""} stroke-linejoin="round" stroke-linecap="round" opacity="${s.opacidad ?? 1}"/>`;
    if (s.marcar || pts.length < 25) for (const p of pts) svg += `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${s.radio || 3}" fill="${color}" opacity="${s.opacidad ?? 1}"/>`;
  });
  if (o.etiquetaX) svg += `<text class="eje titulo-eje" x="${(m.i + W - m.d) / 2}" y="${H - 4}" text-anchor="middle">${escapar(o.etiquetaX)}</text>`;
  if (o.etiquetaY) svg += `<text class="eje titulo-eje" transform="translate(12 ${(m.a + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${escapar(o.etiquetaY)}</text>`;
  svg += `</svg>`;
  const leyenda = series.filter((s) => s.nombre && !s.sinLeyenda).map((s, i) => `<span class="item-leyenda"><i style="background:${s.color || COLORES[series.indexOf(s) % COLORES.length]}${s.punteada ? ";opacity:.55" : ""}"></i>${escapar(s.nombre)}</span>`).join("");
  return `<figure class="figura">${svg}${leyenda ? `<figcaption class="leyenda-g">${leyenda}</figcaption>` : ""}</figure>`;
}

/** Histograma simple. */
export function histograma(valores, { bins = 15, etiquetaX = "", alto = 200 } = {}) {
  const v = valores.filter((x) => Number.isFinite(x));
  if (v.length < 2) return `<p class="vacio">Pocos datos para un histograma.</p>`;
  const min = Math.min(...v), max = Math.max(...v);
  const ancho = (max - min) / bins || 1;
  const cuentas = Array(bins).fill(0);
  for (const x of v) cuentas[Math.min(bins - 1, Math.floor((x - min) / ancho))]++;
  const W = 720, H = alto, m = { i: 36, d: 10, a: 10, b: 34 };
  const top = Math.max(...cuentas);
  const bw = (W - m.i - m.d) / bins;
  let svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Histograma">`;
  for (const t of marcas(0, top, 4).filter((t) => t <= top && Number.isInteger(t))) {
    const y = m.a + (1 - t / top) * (H - m.a - m.b);
    svg += `<line class="rejilla-g" x1="${m.i}" x2="${W - m.d}" y1="${y}" y2="${y}"/><text class="eje" x="${m.i - 6}" y="${y + 4}" text-anchor="end">${t}</text>`;
  }
  cuentas.forEach((c, i) => {
    const h = (c / top) * (H - m.a - m.b);
    svg += `<rect class="mv-llena" x="${m.i + i * bw + 1}" y="${H - m.b - h}" width="${Math.max(1, bw - 2)}" height="${h}" rx="3" fill="var(--serie-1)" opacity="0.85"/>`;
  });
  for (const t of marcas(min, max, 6).filter((t) => t >= min && t <= max)) {
    const x = m.i + ((t - min) / (max - min || 1)) * (W - m.i - m.d);
    svg += `<text class="eje" x="${x}" y="${H - m.b + 16}" text-anchor="middle">${fmt(t)}</text>`;
  }
  if (etiquetaX) svg += `<text class="eje titulo-eje" x="${W / 2}" y="${H - 3}" text-anchor="middle">${escapar(etiquetaX)}</text>`;
  return `<figure class="figura">${svg}</figure>`;
}
