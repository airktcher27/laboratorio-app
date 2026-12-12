// Cómo se parte el documento del Laboratorio en registros para el módulo común (y cómo se rearma).
// Cada sesión, diseño y simulación es un registro aparte: lo que hagas en el PC y en el celular se junta.

const sin = (obj, ...claves) => {
  const c = { ...obj };
  for (const k of claves) delete c[k];
  return c;
};

export const COLECCIONES = ["sesiones", "disenos", "simulaciones"];

export function aRegistros(d) {
  const r = [{ ...(d.ajustes || {}), col: "ajustes", id: "general" }];
  for (const col of COLECCIONES) (d[col] || []).forEach((x) => r.push({ ...sin(x, "id"), col, id: x.id }));
  return r;
}

const limpiar = (r, ...extra) => sin(r, "col", "updatedAt", "dev", "deleted", "trash", ...extra);

export function desdeRegistros(registros) {
  const de = (col) => registros.filter((r) => r.col === col && !r.deleted);
  const ajustes = de("ajustes").find((r) => r.id === "general");
  const d = { esquema: 1, ajustes: ajustes ? limpiar(ajustes, "id") : undefined };
  for (const col of COLECCIONES) d[col] = de(col).map((x) => limpiar(x));
  return d;
}
