// Todos los experimentos que trae el laboratorio, en el orden en que se muestran.
import tr from "./tr.js";
import stroop from "./stroop.js";
import flanker from "./flanker.js";
import gonogo from "./gonogo.js";
import nback from "./nback.js";
import alergias from "./alergias.js";
import drm from "./drm.js";

export const EXPERIMENTOS = [tr, stroop, flanker, gonogo, nback, alergias, drm];

/** Parámetros con sus valores por defecto, mezclados con los guardados. */
export function parametrosDe(exp, guardados = {}) {
  const p = {};
  for (const x of exp.parametros || []) {
    let v = guardados[x.clave] ?? x.def;
    if (x.tipo === "numero") {
      v = Number(v);
      if (!Number.isFinite(v)) v = x.def;
      if (x.min != null) v = Math.max(x.min, v);
      if (x.max != null) v = Math.min(x.max, v);
    }
    if (x.tipo === "opciones" && !x.opciones.some(([o]) => o === v)) v = x.def;
    if (x.tipo === "texto") v = String(v ?? "").slice(0, 60);
    if (x.tipo === "casilla") v = v === true || v === "true" || v === "on";
    p[x.clave] = v;
  }
  return p;
}
