// Estado compartido entre las vistas y utilidades pequeñas.

export const VERSION = "0.2.0";

export const estado = {
  datos: null, // { esquema, ajustes, sesiones, disenos, simulaciones }
  sync: null,
};

// Las vistas llaman a estas funciones; app.js las conecta.
export const ganchos = {
  guardar: () => {},
  toast: () => {},
  pintar: () => {},
};

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export const escapar = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const nuevoId = (prefijo = "") => prefijo + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const clonar = (x) => (typeof structuredClone === "function" ? structuredClone(x) : JSON.parse(JSON.stringify(x)));

export function descargar(nombre, contenido, tipo = "text/plain;charset=utf-8") {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export const fechaArchivo = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

export const fechaCorta = (t) => new Date(t).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function formatoValor(m) {
  if (!m || m.valor == null || Number.isNaN(m.valor)) return "—";
  const v = typeof m.valor === "number" ? m.valor.toLocaleString("es-CO", { maximumFractionDigits: 2 }) : String(m.valor);
  return m.unidad ? `${v} ${m.unidad}` : v;
}

export const nombreArchivo = (s) =>
  String(s || "archivo").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "archivo";

/** Texto ⇄ base64url (para los enlaces de participantes). */
export function aBase64url(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function desdeBase64url(b64) {
  const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export const esTactil = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
