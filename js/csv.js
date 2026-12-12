// CSV para analizar en Python (pandas.read_csv), R o Excel. Separador coma, UTF-8 con BOM para Excel.

const celda = (v) => {
  if (v == null) return "";
  if (typeof v === "object") v = JSON.stringify(v);
  let s = String(v);
  if (typeof v === "string" && /^[=+@\t\r]/.test(s)) s = "'" + s; // que Excel no lo tome como fórmula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function aCSV(filas, columnasPrimero = []) {
  const cols = [...columnasPrimero];
  for (const f of filas) for (const k of Object.keys(f)) if (!cols.includes(k)) cols.push(k);
  const lineas = [cols.join(",")];
  for (const f of filas) lineas.push(cols.map((c) => celda(f[c])).join(","));
  return "﻿" + lineas.join("\n") + "\n";
}

const PRIMERAS = ["sesion", "experimento", "participante", "fecha", "ensayo", "fase", "condicion", "resp", "correcta", "correcto", "rt"];

/** Ensayos de una o varias sesiones en formato largo (una fila por ensayo). */
export function ensayosCSV(sesiones) {
  const filas = [];
  for (const s of sesiones) {
    s.ensayos.forEach((t, i) => filas.push({
      sesion: s.id, experimento: s.experimento, participante: s.participante || "", fecha: new Date(s.fecha).toISOString(), ensayo: i + 1, ...t,
    }));
  }
  return aCSV(filas, PRIMERAS);
}

/** Una fila por sesión con sus métricas y parámetros. */
export function resumenCSV(sesiones) {
  const filas = sesiones.map((s) => {
    const f = { sesion: s.id, experimento: s.experimento, participante: s.participante || "", fecha: new Date(s.fecha).toISOString(), dispositivo: s.dispositivo || "" };
    for (const m of s.resumen || []) f[m.clave] = m.valor;
    for (const [k, v] of Object.entries(s.parametros || {})) f["p_" + k] = v;
    return f;
  });
  return aCSV(filas, ["sesion", "experimento", "participante", "fecha"]);
}

/** Lo que guarda cada ensayo: quita lo interno de jsPsych y el HTML del estímulo. */
const FUERA = new Set(["internal_node_id", "trial_type", "guardar", "stimulus", "plugin_version", "relleno", "response", "question_order"]);
export function limpiarEnsayo(d) {
  const t = {};
  for (const [k, v] of Object.entries(d)) if (!FUERA.has(k) && v !== undefined) t[k] = v;
  if (typeof d.response === "string" && d.trial_type === "html-keyboard-response") t.tecla = d.response;
  if (typeof t.rt === "number") t.rt = Math.round(t.rt);
  if (typeof t.time_elapsed === "number") t.time_elapsed = Math.round(t.time_elapsed);
  return t;
}
