// Corre un experimento con jsPsych a pantalla completa y devuelve la sesión (o null si saliste antes).
import { $, nuevoId, esTactil } from "./estado.js";
import { limpiarEnsayo } from "./csv.js";

let enCurso = null;

export function hayExperimentoEnCurso() {
  return !!enCurso;
}

/** Pide pantalla completa. Hay que llamarla dentro del clic (los navegadores lo exigen). */
export function pedirPantallaCompleta() {
  try { document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch?.(() => {}); } catch {}
}

export async function correr(exp, p, { participante = "", botones = esTactil() } = {}) {
  if (enCurso) throw new Error("Ya hay un experimento en curso.");
  const escenario = $("#escenario");
  const destino = $("#jspsych-destino");
  destino.innerHTML = "";
  escenario.hidden = false;
  document.body.classList.add("con-escenario");
  let salio = false;
  const inicio = Date.now();
  const jsPsych = globalThis.initJsPsych({ display_element: destino });
  const ctx = { jsPsych, p, botones, extras: {} };
  enCurso = { jsPsych, salir: () => { salio = true; jsPsych.abortExperiment(""); } };
  $("#boton-salir-escenario").onclick = () => {
    if (confirm("¿Salir del experimento? Lo que llevas no se guarda.")) enCurso?.salir();
  };
  try {
    const timeline = exp.construir(ctx);
    await jsPsych.run(timeline);
  } finally {
    enCurso = null;
    escenario.hidden = true;
    document.body.classList.remove("con-escenario");
    destino.innerHTML = "";
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {}
  }
  if (salio) return null;
  const ensayos = jsPsych.data.get().filter({ guardar: true }).values().map(limpiarEnsayo);
  return {
    id: nuevoId("s"),
    experimento: exp.id,
    nombre: exp.nombre,
    fecha: inicio,
    duracion: Date.now() - inicio,
    participante: participante || "",
    parametros: p,
    extras: ctx.extras,
    dispositivo: botones ? "táctil" : "teclado",
    pantalla: `${screen.width}×${screen.height}`,
    ensayos,
    resumen: exp.resumir(ensayos, p, ctx.extras),
  };
}
