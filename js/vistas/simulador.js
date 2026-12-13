// Simulador de Rescorla-Wagner: escribe un diseño, mueve los parámetros y mira cómo cambia V.
import { estado, ganchos, $, $$, escapar, descargar, nuevoId, fechaCorta, fechaArchivo, nombreArchivo } from "../estado.js";
import { DISENOS, leerDiseno, estimulosDe, simular, prediccionCompuesto } from "../rw.js";
import { lineas, COLORES } from "../grafico.js";
import { aCSV } from "../csv.js";
import { ajustar } from "../ajuste.js";
import { resultadoAjusteHTML } from "./sesion.js";

const PRESET_INICIAL = DISENOS.find((d) => d.id === "bloqueo");
const sim = {
  disenoId: PRESET_INICIAL.id,
  texto: PRESET_INICIAL.texto,
  lambda: 1, betaMas: 0.5, betaMenos: 0.5,
  alfa: { ...PRESET_INICIAL.alfa },
  alfaPorDefecto: 0.3,
  semilla: 1,
  comparar: false,
  anterior: null,
  ultimo: null,
};
let montado = false;

const fmt = (x) => (x == null ? "—" : (Math.round(x * 100) / 100).toFixed(2));

function cargarPreset(id) {
  const d = DISENOS.find((x) => x.id === id);
  if (!d) return;
  sim.disenoId = d.id;
  sim.texto = d.texto;
  sim.alfa = { ...(d.alfa || {}) };
  sim.lambda = 1; sim.betaMas = 0.5; sim.betaMenos = 0.5;
  sim.anterior = null;
}

const deslizador = (clave, nombre, valor, min, max, paso, ayuda = "") => `
  <label class="deslizador"><span class="deslizador-cabeza"><span>${nombre}</span><output data-salida="${clave}">${fmt(valor)}</output></span>
  <input type="range" data-param="${clave}" min="${min}" max="${max}" step="${paso}" value="${valor}">${ayuda ? `<span class="ayuda">${ayuda}</span>` : ""}</label>`;

export function pintarSimulador() {
  const sel = $("#sim-diseno");
  sel.innerHTML = `<option value="">Diseño propio</option>` + DISENOS.map((d) => `<option value="${d.id}" ${d.id === sim.disenoId ? "selected" : ""}>${escapar(d.nombre)}</option>`).join("");
  sel.onchange = () => {
    if (sel.value) cargarPreset(sel.value);
    else sim.disenoId = "";
    montado = false;
    pintarSimulador();
  };
  if (montado && $("#sim-texto")) { calcular(); return; }
  montado = true;
  $("#simulador").innerHTML = `
    <div class="sim-rejilla">
      <div class="tarjeta sim-controles">
        <label class="campo"><span>Diseño</span>
          <textarea id="sim-texto" rows="4" spellcheck="false" autocapitalize="characters">${escapar(sim.texto)}</textarea>
          <span class="ayuda">Una fase por línea: <code>Nombre: 20 A+, 20 AX-</code>. Letras mayúsculas = estímulos; <code>+</code> con EI, <code>-</code> sin EI; <code>A+0.5</code> usa λ = 0,5 en ese ensayo. Añade <code>(en orden)</code> para no mezclar.</span>
        </label>
        <p class="error-form" id="sim-error"></p>
        ${deslizador("lambda", "λ (lo máximo que se puede aprender)", sim.lambda, 0, 2, 0.05)}
        ${deslizador("betaMas", "β⁺ (tasa con EI)", sim.betaMas, 0, 1, 0.01)}
        ${deslizador("betaMenos", "β⁻ (tasa sin EI)", sim.betaMenos, 0, 1, 0.01)}
        <div id="sim-alfas"></div>
        <div class="fila-orden">
          <label class="campo campo-semilla"><span>Orden (semilla)</span><input type="number" id="sim-semilla" value="${sim.semilla}" min="1" step="1"></label>
          <button type="button" class="boton mv-presiona" id="sim-otro-orden">Otro orden</button>
        </div>
        <label class="casilla"><input type="checkbox" id="sim-comparar" ${sim.comparar ? "checked" : ""}> Dejar la corrida anterior punteada para comparar</label>
        <button type="button" class="boton mv-presiona fantasma" id="sim-fijar">Fijar esta corrida como referencia</button>
      </div>
      <div class="sim-salida">
        <div id="sim-grafico"></div>
        <div id="sim-tablas"></div>
        <div id="sim-explica"></div>
        <div class="botones-fila">
          <button type="button" class="boton mv-presiona" id="sim-csv">Ensayos (CSV)</button>
          <button type="button" class="boton mv-presiona" id="sim-python">Código Python</button>
          <button type="button" class="boton mv-presiona primario" id="sim-guardar">Guardar simulación</button>
        </div>
        <div id="sim-python-caja"></div>
        <div id="sim-guardadas"></div>
        <div id="sim-ajuste"></div>
      </div>
    </div>`;
  conectar();
  pintarAlfas();
  calcular();
  pintarGuardadas();
  pintarAjuste();
}

function pintarAlfas() {
  let est = [];
  try { est = estimulosDe(leerDiseno(sim.texto)); } catch {}
  const caja = $("#sim-alfas");
  const actuales = $$("[data-alfa]", caja).map((x) => x.dataset.alfa).join("");
  if (actuales === est.join("") && caja.innerHTML) return;
  caja.innerHTML = est.length
    ? `<p class="mini-titulo">α de cada estímulo (qué tan llamativo es)</p>` + est.map((e) => `
      <label class="deslizador"><span class="deslizador-cabeza"><span>α(${e})</span><output data-salida-alfa="${e}">${fmt(sim.alfa[e] ?? sim.alfaPorDefecto)}</output></span>
      <input type="range" data-alfa="${e}" min="0" max="1" step="0.01" value="${sim.alfa[e] ?? sim.alfaPorDefecto}"></label>`).join("")
    : "";
}

function conectar() {
  let t;
  $("#sim-texto").addEventListener("input", (e) => {
    sim.texto = e.target.value;
    const preset = DISENOS.find((d) => d.id === sim.disenoId);
    if (preset && preset.texto !== sim.texto) { sim.disenoId = ""; $("#sim-diseno").value = ""; }
    clearTimeout(t);
    t = setTimeout(() => { pintarAlfas(); calcular(); }, 250);
  });
  $(".sim-controles").addEventListener("input", (e) => {
    const p = e.target.dataset.param;
    const a = e.target.dataset.alfa;
    if (p) { sim[p] = Number(e.target.value); $(`[data-salida="${p}"]`).textContent = fmt(sim[p]); calcular(); }
    if (a) { sim.alfa[a] = Number(e.target.value); $(`[data-salida-alfa="${a}"]`).textContent = fmt(sim.alfa[a]); calcular(); }
  });
  $("#sim-semilla").addEventListener("change", (e) => { sim.semilla = Math.max(1, Math.round(Number(e.target.value) || 1)); calcular(); });
  $("#sim-otro-orden").addEventListener("click", () => {
    sim.semilla = 1 + Math.floor(Math.random() * 99999);
    $("#sim-semilla").value = sim.semilla;
    calcular();
  });
  $("#sim-comparar").addEventListener("change", (e) => { sim.comparar = e.target.checked; calcular(); });
  $("#sim-fijar").addEventListener("click", () => { sim.anterior = sim.ultimo; sim.comparar = true; $("#sim-comparar").checked = true; calcular(); ganchos.toast("Corrida fijada como referencia"); });
  $("#sim-csv").addEventListener("click", descargarCSV);
  $("#sim-python").addEventListener("click", mostrarPython);
  $("#sim-guardar").addEventListener("click", guardarSimulacion);
}

function parametros() {
  return { lambda: sim.lambda, betaMas: sim.betaMas, betaMenos: sim.betaMenos, alfa: { ...sim.alfa }, alfaPorDefecto: sim.alfaPorDefecto };
}

function calcular() {
  let fases, r;
  try {
    fases = leerDiseno(sim.texto);
    r = simular(fases, parametros(), sim.semilla);
    $("#sim-error").textContent = "";
  } catch (err) {
    $("#sim-error").textContent = err.message;
    return;
  }
  const previo = sim.ultimo;
  sim.ultimo = r;
  if (!sim.comparar) sim.anterior = null;
  else if (!sim.anterior && previo) sim.anterior = previo;

  const series = r.estimulos.map((e, i) => ({ nombre: `V(${e})`, puntos: [[0, 0], ...r.ensayos.map((t) => [t.n, t.V[e]])], color: COLORES[i % COLORES.length] }));
  if (sim.comparar && sim.anterior && sim.anterior !== r) {
    for (const [i, e] of sim.anterior.estimulos.entries()) {
      const j = r.estimulos.indexOf(e);
      series.push({ nombre: `antes ${e}`, sinLeyenda: true, punteada: true, opacidad: 0.5, grosor: 1.6, color: COLORES[(j >= 0 ? j : i) % COLORES.length], puntos: [[0, 0], ...sim.anterior.ensayos.map((t) => [t.n, t.V[e]])] });
    }
  }
  const divisiones = [];
  let acumulado = 0;
  fases.forEach((f, i) => {
    divisiones.push({ x: acumulado + 0.5, texto: f.nombre });
    acumulado += f.bloques.reduce((s, b) => s + b.n, 0);
    if (i === 0) divisiones[0].x = 0;
  });
  $("#sim-grafico").innerHTML = lineas(series, { divisiones, etiquetaX: "Ensayo", etiquetaY: "Fuerza asociativa V", alto: 320, titulo: "Fuerza asociativa por ensayo" });

  // Tabla: V al final de cada fase, y predicción para cada compuesto del diseño.
  const compuestos = [...new Set(fases.flatMap((f) => f.bloques.filter((b) => b.estimulos.length > 1).map((b) => b.estimulos.join(""))))];
  const final = r.finFase.at(-1) || {};
  $("#sim-tablas").innerHTML = `<div class="tabla-envoltura"><table class="tabla tabla-numeros">
    <thead><tr><th>Al final de…</th>${r.estimulos.map((e) => `<th>V(${e})</th>`).join("")}${compuestos.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
    <tbody>${r.finFase.map((V, i) => V ? `<tr><td>${escapar(r.fases[i])}</td>${r.estimulos.map((e) => `<td>${fmt(V[e])}</td>`).join("")}${compuestos.map((c) => `<td>${fmt(prediccionCompuesto(V, c))}</td>`).join("")}</tr>` : "").join("")}</tbody>
  </table></div>
  <p class="ayuda">Las columnas de compuestos son ΣV: lo que el modelo predice si se presentan juntos. ${r.ensayos.length} ensayos.${Object.keys(final).length ? "" : ""}</p>`;

  const preset = DISENOS.find((d) => d.id === sim.disenoId);
  $("#sim-explica").innerHTML = preset ? `<div class="tarjeta explica">
    <h3>${escapar(preset.nombre)}</h3><p>${escapar(preset.explica)}</p>
    <p class="limite"><b>Dónde se queda corto:</b> ${escapar(preset.limite)}</p></div>` : "";
}

function descargarCSV() {
  const r = sim.ultimo;
  if (!r) return;
  const filas = r.ensayos.map((t) => {
    const f = { ensayo: t.n, fase: r.fases[t.fase], tipo: t.tipo, ei: t.ei ? 1 : 0, prediccion: +t.prediccion.toFixed(4), error: +t.error.toFixed(4) };
    for (const e of r.estimulos) f["V_" + e] = +t.V[e].toFixed(4);
    return f;
  });
  descargar(`rescorla-wagner-${nombreArchivo(sim.disenoId || "propio")}-${fechaArchivo()}.csv`, aCSV(filas), "text/csv;charset=utf-8");
}

/** Script de Python que reproduce esta simulación (con numpy y matplotlib). */
export function codigoPython(texto, p, semilla) {
  const fases = leerDiseno(texto);
  const est = estimulosDe(fases);
  const py = (x) => JSON.stringify(x);
  const fasesPy = fases.map((f) => `    (${py(f.nombre)}, ${f.orden === "orden" ? "False" : "True"}, [${f.bloques.map((b) => `(${b.n}, ${py(b.estimulos.join(""))}, ${b.ei ? "True" : "False"}, ${b.lambda == null ? "None" : b.lambda})`).join(", ")}]),`).join("\n");
  const alfas = est.map((e) => `${py(e)}: ${p.alfa[e] ?? p.alfaPorDefecto}`).join(", ");
  return `"""Rescorla-Wagner: ΔV = α · β · (λ − ΣV)
Generado por el Laboratorio. Corre con: python rescorla_wagner_sim.py
Necesita: pip install numpy matplotlib pandas
(El orden al azar usa el generador de numpy, así que puede no coincidir ensayo a ensayo con la app.)
"""
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

LAMBDA = ${p.lambda}
BETA_MAS = ${p.betaMas}     # tasa cuando hay EI
BETA_MENOS = ${p.betaMenos}   # tasa cuando no hay EI
ALFA = {${alfas}}
SEMILLA = ${semilla}

# (nombre, mezclar_al_azar, [(veces, estimulos, hay_EI, lambda_propio_o_None), ...])
FASES = [
${fasesPy}
]


def secuencia(fases, semilla):
    rng = np.random.default_rng(semilla)
    ensayos = []
    for i, (nombre, azar, bloques) in enumerate(fases):
        lista = [(i, nombre, est, ei, lam) for n, est, ei, lam in bloques for _ in range(n)]
        if azar:
            rng.shuffle(lista)
        ensayos.extend(lista)
    return ensayos


def rescorla_wagner(ensayos):
    V = {e: 0.0 for e in ALFA}
    filas = []
    for n, (fase, nombre, est, ei, lam) in enumerate(ensayos, start=1):
        suma = sum(V[e] for e in est)
        l = (LAMBDA if lam is None else lam) if ei else 0.0
        beta = BETA_MAS if ei else BETA_MENOS
        error = l - suma
        for e in est:
            V[e] += ALFA[e] * beta * error
        filas.append({"ensayo": n, "fase": nombre, "tipo": est + ("+" if ei else "-"),
                      "prediccion": suma, "error": error, **{f"V_{e}": V[e] for e in V}})
    return pd.DataFrame(filas)


datos = rescorla_wagner(secuencia(FASES, SEMILLA))
print(datos.groupby("fase", sort=False).last().filter(like="V_").round(3))

fig, ax = plt.subplots(figsize=(9, 4.5))
for e in ALFA:
    ax.plot(datos["ensayo"], datos[f"V_{e}"], label=f"V({e})", linewidth=2)
limites = datos.groupby("fase", sort=False)["ensayo"].min().iloc[1:]
for x in limites:
    ax.axvline(x - 0.5, color="gray", linestyle=":", linewidth=1)
ax.axhline(0, color="black", linewidth=0.6)
ax.set_xlabel("Ensayo")
ax.set_ylabel("Fuerza asociativa V")
ax.legend()
ax.set_title("Rescorla-Wagner")
plt.tight_layout()
plt.show()
`;
}

function mostrarPython() {
  let codigo;
  try { codigo = codigoPython(sim.texto, parametros(), sim.semilla); }
  catch (err) { ganchos.toast(err.message); return; }
  const caja = $("#sim-python-caja");
  if (caja.innerHTML) { caja.innerHTML = ""; return; }
  caja.innerHTML = `<div class="tarjeta codigo-caja">
    <div class="botones-fila"><button type="button" class="boton mv-presiona" id="py-copiar">Copiar</button><button type="button" class="boton mv-presiona" id="py-bajar">Descargar .py</button></div>
    <pre class="codigo"><code>${escapar(codigo)}</code></pre></div>`;
  $("#py-copiar").onclick = async () => { try { await navigator.clipboard.writeText(codigo); ganchos.toast("Código copiado"); } catch { ganchos.toast("No se pudo copiar; usa Descargar"); } };
  $("#py-bajar").onclick = () => descargar("rescorla_wagner_sim.py", codigo, "text/x-python;charset=utf-8");
}

function guardarSimulacion() {
  try { leerDiseno(sim.texto); } catch (err) { ganchos.toast(err.message); return; }
  const preset = DISENOS.find((d) => d.id === sim.disenoId);
  const nombre = prompt("Nombre para esta simulación", preset ? `${preset.nombre} (β⁺ ${fmt(sim.betaMas)})` : "Mi diseño");
  if (nombre == null) return;
  estado.datos.simulaciones.unshift({ id: nuevoId("m"), nombre: nombre.trim().slice(0, 80) || "Simulación", texto: sim.texto, disenoId: sim.disenoId, parametros: parametros(), semilla: sim.semilla, fecha: Date.now() });
  ganchos.guardar();
  pintarGuardadas();
  ganchos.toast("Simulación guardada");
}

function pintarGuardadas() {
  const lista = estado.datos.simulaciones;
  const caja = $("#sim-guardadas");
  if (!caja) return;
  caja.innerHTML = lista.length ? `<h2 class="subtitulo">Guardadas</h2><ul class="lista-simple">${lista.map((m) => `
    <li class="mv-aparece"><button type="button" class="enlace" data-cargar="${escapar(m.id)}">${escapar(m.nombre)}</button>
      <span class="sutil">${escapar(fechaCorta(m.fecha))}</span>
      <button type="button" class="boton mv-presiona fantasma boton-chico" data-borrar="${escapar(m.id)}" aria-label="Borrar">Borrar</button></li>`).join("")}</ul>` : "";
  caja.onclick = (e) => {
    const c = e.target.closest("[data-cargar]");
    const b = e.target.closest("[data-borrar]");
    if (c) {
      const m = lista.find((x) => x.id === c.dataset.cargar);
      if (!m) return;
      Object.assign(sim, { texto: m.texto, disenoId: m.disenoId || "", semilla: m.semilla || 1, ...m.parametros, alfa: { ...(m.parametros?.alfa || {}) } });
      montado = false;
      pintarSimulador();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (b) {
      const i = lista.findIndex((x) => x.id === b.dataset.borrar);
      if (i < 0) return;
      const [quitada] = lista.splice(i, 1);
      ganchos.guardar();
      pintarGuardadas();
      ganchos.toast("Simulación borrada", { deshacer: () => { lista.splice(i, 0, quitada); ganchos.guardar(); pintarGuardadas(); } });
    }
  };
}

/** Ajustar el modelo a una sesión de la tarea de alergias. */
function pintarAjuste() {
  const sesiones = estado.datos.sesiones.filter((s) => s.experimento === "alergias");
  const caja = $("#sim-ajuste");
  caja.innerHTML = `<div class="tarjeta panel-ajuste">
    <h2 class="subtitulo">Ajustar el modelo a tus respuestas</h2>
    ${sesiones.length ? `<p>Elige una sesión de la tarea de alergias. El modelo busca las tasas de aprendizaje que mejor reproducen tus juicios.</p>
      <div class="botones-fila"><select class="selector" id="ajuste-sesion">${sesiones.map((s) => `<option value="${escapar(s.id)}">${escapar(fechaCorta(s.fecha))} · ${escapar(s.parametros?.diseno || "")}${s.participante ? " · " + escapar(s.participante) : ""}</option>`).join("")}</select>
      <button type="button" class="boton mv-presiona primario" id="ajuste-correr">Ajustar</button></div>
      <div id="ajuste-resultado"></div>`
      : `<p>Haz la tarea de <a class="enlace" href="#preparar/alergias">Alergias</a>: das un juicio en cada ensayo y aquí el modelo se ajusta a tus respuestas.</p>`}
  </div>`;
  $("#ajuste-correr")?.addEventListener("click", () => {
    const s = sesiones.find((x) => x.id === $("#ajuste-sesion").value);
    try {
      const r = ajustar(s.ensayos);
      $("#ajuste-resultado").innerHTML = resultadoAjusteHTML(s, r);
    } catch (err) {
      $("#ajuste-resultado").innerHTML = `<p class="error-form">${escapar(err.message)}</p>`;
    }
  });
}
