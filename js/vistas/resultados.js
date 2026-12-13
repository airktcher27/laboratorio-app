// Resultados: todas las sesiones, filtro por experimento, tendencia y descargas para Python.
import { estado, $, escapar, descargar, fechaCorta, formatoValor, fechaArchivo } from "../estado.js";
import { nombreExperimento } from "../catalogo.js";
import { ensayosCSV, resumenCSV } from "../csv.js";
import { lineas } from "../grafico.js";

let filtro = "";

export function pintarResultados() {
  const pedido = sessionStorage.getItem("laboratorio:filtro");
  if (pedido != null) { filtro = pedido; sessionStorage.removeItem("laboratorio:filtro"); }
  const todas = estado.datos.sesiones;
  const ids = [...new Set(todas.map((s) => s.experimento))];
  if (filtro && !ids.includes(filtro)) filtro = "";
  const sel = $("#filtro-experimento");
  sel.innerHTML = `<option value="">Todos los experimentos</option>` +
    ids.map((id) => `<option value="${escapar(id)}" ${id === filtro ? "selected" : ""}>${escapar(nombreExperimento(id, todas.find((s) => s.experimento === id)?.nombre))}</option>`).join("");
  sel.onchange = () => { filtro = sel.value; pintarResultados(); };
  sel.hidden = !todas.length;

  const caja = $("#resultados");
  if (!todas.length) {
    caja.innerHTML = `<div class="tarjeta vacio-grande"><p>Todavía no hay sesiones. Corre un experimento en <a class="enlace" href="#experimentos">Experimentos</a> y aquí verás tus métricas, la tendencia entre sesiones y los datos listos para Python.</p></div>`;
    return;
  }
  const lista = filtro ? todas.filter((s) => s.experimento === filtro) : todas;
  const principal = (s) => (s.resumen || []).find((m) => m.principal) || (s.resumen || [])[0];

  let tendencia = "";
  if (filtro && lista.length >= 2) {
    const orden = [...lista].sort((a, b) => a.fecha - b.fecha);
    const m0 = principal(orden[0]);
    if (m0) {
      const puntos = orden.map((s, i) => [i + 1, (s.resumen || []).find((m) => m.clave === m0.clave)?.valor ?? null]);
      tendencia = `<h2 class="subtitulo">${escapar(m0.nombre)} por sesión</h2>${lineas([{ nombre: m0.nombre, puntos, marcar: true }], { etiquetaX: "Sesión", alto: 240 })}
        ${m0.menosEsMejor ? `<p class="ayuda">En esta medida, más bajo es mejor.</p>` : ""}`;
    }
  }

  caja.innerHTML = `
    ${tendencia}
    <div class="tabla-envoltura"><table class="tabla tabla-sesiones">
      <thead><tr><th>Fecha</th>${filtro ? "" : "<th>Experimento</th>"}<th>Participante</th><th>Medida principal</th></tr></thead>
      <tbody>${lista.map((s) => {
        const m = principal(s);
        return `<tr class="mv-aparece" data-sesion="${escapar(s.id)}" tabindex="0"><td>${escapar(fechaCorta(s.fecha))}</td>${filtro ? "" : `<td>${escapar(nombreExperimento(s.experimento, s.nombre))}</td>`}
          <td>${escapar(s.participante || "—")}</td><td>${m ? `${escapar(formatoValor(m))} <span class="sutil">${escapar(m.nombre)}</span>` : "—"}</td></tr>`;
      }).join("")}</tbody>
    </table></div>
    <div class="botones-fila">
      <button class="boton mv-presiona primario" id="csv-ensayos">Ensayos (CSV)</button>
      <button class="boton mv-presiona" id="csv-resumen">Una fila por sesión (CSV)</button>
      <a class="boton mv-presiona" href="python/analizar.py" download>Script de Python</a>
    </div>
    <p class="ayuda">${lista.length} ${lista.length === 1 ? "sesión" : "sesiones"}. El CSV de ensayos está en formato largo (una fila por ensayo): en Python, <code>pd.read_csv("archivo.csv")</code> y listo. El script hace los resúmenes y gráficos de cada prueba.</p>`;

  const abrir = (tr) => { location.hash = "#sesion/" + tr.dataset.sesion; };
  for (const tr of caja.querySelectorAll("tr[data-sesion]")) {
    tr.onclick = () => abrir(tr);
    tr.onkeydown = (e) => { if (e.key === "Enter") abrir(tr); };
  }
  const base = `laboratorio-${filtro ? filtro.replace(/[^a-z0-9]+/gi, "-") + "-" : ""}${fechaArchivo()}`;
  $("#csv-ensayos").onclick = () => descargar(`${base}-ensayos.csv`, ensayosCSV(lista), "text/csv;charset=utf-8");
  $("#csv-resumen").onclick = () => descargar(`${base}-sesiones.csv`, resumenCSV(lista), "text/csv;charset=utf-8");
}
