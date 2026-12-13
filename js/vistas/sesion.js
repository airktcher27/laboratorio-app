// Una sesión: métricas, gráficos, tabla por condición, ajuste de Rescorla-Wagner y descargas.
import { estado, ganchos, $, escapar, descargar, fechaCorta, formatoValor, nombreArchivo, fechaArchivo } from "../estado.js";
import { buscarExperimento, nombreExperimento } from "../catalogo.js";
import { ensayosCSV } from "../csv.js";
import { histograma, lineas } from "../grafico.js";
import { ajustar } from "../ajuste.js";
import { media } from "../experimentos/comun.js";

const duracion = (ms) => {
  const s = Math.round((ms || 0) / 1000);
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
};

export function metricasHTML(resumen = []) {
  if (!resumen.length) return `<p class="vacio">Esta sesión no tiene métricas.</p>`;
  return `<div class="metricas">${resumen.map((m) => `<div class="metrica${m.principal ? " principal" : ""}">
    <span class="metrica-valor">${escapar(formatoValor(m))}</span>
    <span class="metrica-nombre">${escapar(m.nombre)}</span></div>`).join("")}</div>`;
}

/** Tabla por condición (cuando los ensayos traen condición). */
function tablaCondiciones(ensayos) {
  const prueba = ensayos.filter((t) => t.fase !== "practica" && t.condicion != null);
  const grupos = [...new Set(prueba.map((t) => String(t.condicion)))];
  if (grupos.length < 2) return "";
  const filas = grupos.map((g) => {
    const ts = prueba.filter((t) => String(t.condicion) === g);
    const conCorrecta = ts.filter((t) => t.correcto != null);
    const rts = ts.filter((t) => t.correcto !== false && typeof t.rt === "number").map((t) => t.rt);
    const acierto = conCorrecta.length ? (100 * conCorrecta.filter((t) => t.correcto).length) / conCorrecta.length : null;
    const m = media(rts);
    return `<tr><td>${escapar(g)}</td><td>${ts.length}</td><td>${acierto == null ? "—" : acierto.toFixed(1) + " %"}</td><td>${m == null ? "—" : Math.round(m) + " ms"}</td></tr>`;
  });
  return `<h2 class="subtitulo">Por condición</h2>
    <div class="tabla-envoltura"><table class="tabla"><thead><tr><th>Condición</th><th>Ensayos</th><th>Aciertos</th><th>TR medio</th></tr></thead><tbody>${filas.join("")}</tbody></table></div>`;
}

function graficoAlergias(s) {
  const ts = s.ensayos.filter((t) => typeof t.valoracion === "number");
  if (!ts.length) return "";
  const tipos = [...new Set(ts.map((t) => t.claves))];
  const nombre = (c) => (s.extras?.mapa ? c.split("").map((l) => s.extras.mapa[l] || l).join(" + ") : c);
  const series = tipos.map((c) => ({
    nombre: `${c} · ${nombre(c)}`,
    puntos: ts.map((t, i) => [i + 1, t.claves === c ? t.valoracion : null]).filter((p) => p[1] != null),
    marcar: true,
  }));
  const finAprendizaje = ts.findIndex((t) => t.fase === "prueba");
  return `<h2 class="subtitulo">Tus juicios, ensayo a ensayo</h2>
    ${lineas(series, { yMin: 0, yMax: 10, etiquetaX: "Ensayo", etiquetaY: "Juicio (0–10)", divisiones: finAprendizaje > 0 ? [{ x: finAprendizaje + 0.5, texto: "Prueba" }] : [] })}`;
}

function panelAjuste(s) {
  return `<div class="tarjeta panel-ajuste" id="panel-ajuste">
    <h2 class="subtitulo">¿Aprendiste como Rescorla-Wagner?</h2>
    <p>Busca las tasas de aprendizaje con las que el modelo reproduce mejor tus juicios: <b>a⁺ = α·β⁺</b> (cuando hubo alergia) y <b>a⁻ = α·β⁻</b> (cuando no).</p>
    <button class="boton mv-presiona primario" id="boton-ajustar">Ajustar el modelo</button>
    <div id="resultado-ajuste"></div>
  </div>`;
}

export function resultadoAjusteHTML(s, r) {
  const ts = r.ensayos;
  const nombre = (c) => (s.extras?.mapa ? `${c} (${s.extras.mapa[c] || c})` : c);
  const finAprendizaje = ts.findIndex((t) => t.fase === "prueba");
  const grafico = lineas([
    { nombre: "Tus juicios", puntos: ts.map((t, i) => [i + 1, t.valoracion]), marcar: true, grosor: 1.4 },
    { nombre: "Predicción del modelo", puntos: ts.map((t, i) => [i + 1, t.prediccion]), grosor: 2.6 },
  ], { yMin: 0, yMax: 10, etiquetaX: "Ensayo", etiquetaY: "Juicio (0–10)", divisiones: finAprendizaje > 0 ? [{ x: finAprendizaje + 0.5, texto: "Prueba" }] : [] });
  const v = Object.entries(r.finales).sort((a, b) => b[1] - a[1]);
  return `<div class="metricas">
      <div class="metrica principal"><span class="metrica-valor">${r.aMas.toFixed(2)}</span><span class="metrica-nombre">a⁺ (con alergia)</span></div>
      <div class="metrica"><span class="metrica-valor">${r.aMenos.toFixed(2)}</span><span class="metrica-nombre">a⁻ (sin alergia)</span></div>
      <div class="metrica"><span class="metrica-valor">${r.rmse.toFixed(2)}</span><span class="metrica-nombre">Error típico (RMSE, 0–10)</span></div>
      <div class="metrica"><span class="metrica-valor">${r.r2 == null ? "—" : r.r2.toFixed(2)}</span><span class="metrica-nombre">R² (varianza explicada)</span></div>
    </div>
    ${grafico}
    <div class="tabla-envoltura"><table class="tabla"><thead><tr><th>Comida</th><th>V al final</th></tr></thead><tbody>
      ${v.map(([c, x]) => `<tr><td>${escapar(nombre(c))}</td><td>${x.toFixed(2)}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="ayuda">Con ${r.n} juicios. Un R² bajo no es un fracaso: muestra lo que el modelo no captura (por ejemplo, que razones sobre las comidas en vez de solo asociarlas). En la prueba el modelo no aprende, solo predice.</p>`;
}

export function pintarSesion(id) {
  const caja = $("#sesion");
  const s = estado.datos.sesiones.find((x) => x.id === id);
  if (!s) { caja.innerHTML = `<p class="vacio">Esa sesión ya no existe.</p>`; return; }
  const exp = buscarExperimento(s.experimento);
  const rts = s.ensayos.filter((t) => t.fase !== "practica" && t.correcto !== false && typeof t.rt === "number" && t.rt >= 100 && t.rt <= 5000).map((t) => t.rt);
  const esAlergias = s.experimento === "alergias";
  caja.innerHTML = `
    <div class="cabeza-vista"><div>
      <span class="exp-area">${escapar(fechaCorta(s.fecha))}${s.participante ? ` · ${escapar(s.participante)}` : ""}</span>
      <h1>${escapar(nombreExperimento(s.experimento, s.nombre))}</h1>
    </div></div>
    <p class="ayuda">${s.ensayos.length} ensayos · ${duracion(s.duracion)} · ${escapar(s.dispositivo || "")}${s.pantalla ? ` · pantalla ${escapar(s.pantalla)}` : ""}</p>
    ${metricasHTML(s.resumen)}
    ${esAlergias ? graficoAlergias(s) + panelAjuste(s) : ""}
    ${!esAlergias && rts.length > 4 ? `<h2 class="subtitulo">Tiempos de reacción (correctos)</h2>${histograma(rts, { etiquetaX: "ms" })}` : ""}
    ${tablaCondiciones(s.ensayos)}
    <h2 class="subtitulo">Parámetros</h2>
    <p class="parametros-sesion">${Object.entries(s.parametros || {}).map(([k, v]) => `<span class="chip">${escapar(k)}: ${escapar(v)}</span>`).join(" ") || "—"}</p>
    <div class="botones-fila">
      <button class="boton mv-presiona primario" id="bajar-csv">Descargar ensayos (CSV)</button>
      <button class="boton mv-presiona" id="bajar-json">JSON</button>
      ${exp ? `<a class="boton mv-presiona" href="#preparar/${encodeURIComponent(s.experimento)}">Repetir</a>` : ""}
      <button class="boton mv-presiona peligro" id="borrar-sesion">Borrar sesión</button>
    </div>`;
  const base = `${nombreArchivo(s.nombre)}-${fechaArchivo(s.fecha)}`;
  $("#bajar-csv").onclick = () => descargar(`${base}.csv`, ensayosCSV([s]), "text/csv;charset=utf-8");
  $("#bajar-json").onclick = () => descargar(`${base}.json`, JSON.stringify(s, null, 2), "application/json");
  $("#borrar-sesion").onclick = () => {
    if (!confirm("¿Borrar esta sesión? Se borra también en tus otros dispositivos.")) return;
    const i = estado.datos.sesiones.indexOf(s);
    estado.datos.sesiones.splice(i, 1);
    ganchos.guardar();
    location.hash = "#resultados";
    ganchos.toast("Sesión borrada", { deshacer: () => { estado.datos.sesiones.splice(i, 0, s); ganchos.guardar(); ganchos.pintar(); } });
  };
  $("#boton-ajustar")?.addEventListener("click", (e) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = "Ajustando…";
    setTimeout(() => {
      try {
        const r = ajustar(s.ensayos);
        $("#resultado-ajuste").innerHTML = resultadoAjusteHTML(s, r);
        e.target.textContent = "Ajustado";
      } catch (err) {
        $("#resultado-ajuste").innerHTML = `<p class="error-form">${escapar(err.message)}</p>`;
        e.target.disabled = false;
        e.target.textContent = "Ajustar el modelo";
      }
    }, 30);
  });
}
