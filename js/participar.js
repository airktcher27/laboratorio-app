// Modo participante: alguien abre un enlace, hace el experimento y descarga sus datos.
// No usa la cuenta de Mateo, no sincroniza y no guarda nada en el navegador.
import { $, escapar, esTactil, desdeBase64url, descargar, fechaArchivo, nombreArchivo } from "./estado.js";
import { aplicarApariencia } from "./estilos-app.js";
import { EXPERIMENTOS, parametrosDe } from "./experimentos/index.js";
import { desdeDiseno } from "./experimentos/propio.js";
import { correr, pedirPantallaCompleta } from "./correr.js";
import { ensayosCSV } from "./csv.js";

const texto = (x, max) => String(x ?? "").slice(0, max);

/** Limpia un diseño que llegó en un enlace: sin HTML y con tamaños razonables. */
function disenoSeguro(d) {
  return {
    id: texto(d.id, 40) || "enlace",
    nombre: texto(d.nombre, 120) || "Experimento",
    instrucciones: texto(d.instrucciones, 4000),
    bloques: (Array.isArray(d.bloques) ? d.bloques : []).slice(0, 20).map((b) => ({
      nombre: texto(b.nombre, 80),
      respuesta: ["teclas", "escala", "texto"].includes(b.respuesta) ? b.respuesta : "teclas",
      opciones: texto(b.opciones, 300),
      escalaMin: Number(b.escalaMin) || 0, escalaMax: Number(b.escalaMax) || 10,
      escalaIzq: texto(b.escalaIzq, 60), escalaDer: texto(b.escalaDer, 60),
      fijacion: Math.min(5000, Math.max(0, Number(b.fijacion) || 0)),
      limite: Math.min(60000, Math.max(0, Number(b.limite) || 0)),
      repeticiones: Math.min(50, Math.max(1, Number(b.repeticiones) || 1)),
      aleatorio: !!b.aleatorio, retro: !!b.retro,
      html: false,
      estimulos: texto(b.estimulos, 20000),
    })),
  };
}

function leerEnlace() {
  const carga = JSON.parse(desdeBase64url(location.hash.slice("#participar=".length)));
  if (carga.d) {
    const exp = desdeDiseno(disenoSeguro(carga.d));
    return { exp, params: {} };
  }
  const exp = EXPERIMENTOS.find((e) => e.id === carga.e);
  if (!exp) throw new Error("experimento desconocido");
  return { exp, params: parametrosDe(exp, carga.p || {}) };
}

export function iniciarParticipante() {
  aplicarApariencia(null, { recordar: false });
  for (const s of document.querySelectorAll(".vista")) s.hidden = s.id !== "vista-participar";
  const caja = $("#participar");
  let exp, params;
  try {
    ({ exp, params } = leerEnlace());
  } catch {
    caja.innerHTML = `<div class="tarjeta participar"><h1>Este enlace no funciona</h1><p>Puede que se haya cortado al copiarlo. Pídele a quien te lo mandó que te lo envíe otra vez.</p></div>`;
    return;
  }
  let botones = esTactil();
  caja.innerHTML = `<div class="tarjeta participar">
    <span class="exp-area">Experimento</span>
    <h1>${escapar(exp.nombre)}</h1>
    <p>${escapar(exp.descripcion || "")}</p>
    ${exp.minutos ? `<p class="ayuda">Dura unos ${exp.minutos} minutos. Busca un lugar tranquilo.</p>` : ""}
    <form id="form-participar" autocomplete="off">
      <label class="campo"><span>Tu código de participante (opcional)</span><input type="text" name="codigo" maxlength="40" placeholder="el que te dieron"></label>
      <div class="campo"><span>Responder con</span>
        <div class="segmentado" id="modo-respuesta">
          <button type="button" data-botones="no" aria-pressed="${!botones}">Teclado</button>
          <button type="button" data-botones="si" aria-pressed="${botones}">Botones en pantalla</button>
        </div>
      </div>
      <p class="ayuda">Tus respuestas no se envían a ningún lado: al final descargas un archivo y se lo mandas a quien te invitó.</p>
      <button type="submit" class="boton mv-presiona primario boton-grande">Empezar</button>
    </form>
  </div>`;
  $("#modo-respuesta").addEventListener("click", (e) => {
    const b = e.target.closest("[data-botones]");
    if (!b) return;
    botones = b.dataset.botones === "si";
    for (const x of $("#modo-respuesta").children) x.setAttribute("aria-pressed", String(x === b));
  });
  $("#form-participar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const codigo = e.target.elements.codigo.value.trim();
    pedirPantallaCompleta();
    let sesion;
    try {
      sesion = await correr(exp, params, { participante: codigo, botones });
    } catch (err) {
      caja.innerHTML = `<div class="tarjeta participar"><h1>Algo falló</h1><p>${escapar(err.message || err)}</p><p><a class="boton mv-presiona" href="">Volver a empezar</a></p></div>`;
      return;
    }
    if (!sesion) { iniciarParticipante(); return; }
    const base = `${nombreArchivo(exp.nombre)}-${nombreArchivo(codigo || "participante")}-${fechaArchivo()}`;
    caja.innerHTML = `<div class="tarjeta participar">
      <h1>¡Gracias!</h1>
      <p>Terminaste. Descarga tus datos y envíaselos a quien te invitó.</p>
      <div class="botones-fila">
        <button class="boton mv-presiona primario boton-grande" id="bajar-csv">Descargar mis datos (CSV)</button>
        <button class="boton mv-presiona" id="bajar-json">Descargar en JSON</button>
      </div>
      <p class="ayuda">Si cierras esta página sin descargar, tus respuestas se pierden.</p>
    </div>`;
    $("#bajar-csv").onclick = () => descargar(`${base}.csv`, ensayosCSV([sesion]), "text/csv;charset=utf-8");
    $("#bajar-json").onclick = () => descargar(`${base}.json`, JSON.stringify(sesion, null, 2), "application/json");
    window.addEventListener("beforeunload", (ev) => { ev.preventDefault(); ev.returnValue = ""; });
  });
}
