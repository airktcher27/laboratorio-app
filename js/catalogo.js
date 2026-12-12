// Encontrar un experimento por id: los que trae el laboratorio y los que diseñaste tú.
import { EXPERIMENTOS } from "./experimentos/index.js";
import { desdeDiseno } from "./experimentos/propio.js";
import { estado } from "./estado.js";

export function buscarExperimento(id) {
  if (!id) return null;
  if (id.startsWith("propio:")) {
    const d = estado.datos?.disenos?.find((x) => "propio:" + x.id === id);
    return d ? desdeDiseno(d) : null;
  }
  return EXPERIMENTOS.find((e) => e.id === id) || null;
}

/** Nombre para mostrar aunque el diseño ya no exista. */
export function nombreExperimento(id, respaldo = "") {
  return buscarExperimento(id)?.nombre || respaldo || id;
}
