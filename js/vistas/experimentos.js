// Lista de experimentos, la pantalla para prepararlos, correrlos y compartirlos.
import { estado, ganchos, $, escapar, esTactil, aBase64url } from "../estado.js";
import { EXPERIMENTOS, parametrosDe } from "../experimentos/index.js";
import { buscarExperimento } from "../catalogo.js";
import { correr, pedirPantallaCompleta } from "../correr.js";

const sesionesDe = (id) => estado.datos.sesiones.filter((s) => s.experimento === id);

function tarjeta(exp, i = 0) {
  const n = sesionesDe(exp.id).length;
  return `<a class="tarjeta tarjeta-exp mv-entra mv-vivo" style="--i:${i + 1}" href="#preparar/${encodeURIComponent(exp.id)}">
    <span class="exp-area">${escapar(exp.area || "")}</span>
    <h3>${escapar(exp.nombre)}</h3>
    <p>${escapar(exp.descripcion || "")}</p>
    <span class="exp-pie">${exp.minutos ? `≈ ${exp.minutos} min · ` : ""}${n ? `${n} ${n === 1 ? "sesión" : "sesiones"}` : "sin sesiones"}${exp.conRW ? " · con modelo RW" : ""}</span>
  </a>`;
}

export function pintarLista() {
  $("#lista-experimentos").innerHTML = EXPERIMENTOS.map(tarjeta).join("");
  const propios = estado.datos.disenos.map((d) => buscarExperimento("propio:" + d.id)).filter(Boolean);
  $("#lista-propios").innerHTML = propios.length
    ? propios.map(tarjeta).join("")
    : `<p class="vacio">Aún no has diseñado experimentos. En <a class="enlace" href="#disenador">Diseñador</a> armas uno con tus propios estímulos.</p>`;
}

function campoParametro(x, v) {
  const id = `param-${x.clave}`;
  if (x.tipo === "casilla") return `<label class="casilla"><input type="checkbox" name="${x.clave}" ${v ? "checked" : ""}> ${escapar(x.nombre)}</label>`;
  let control;
  if (x.tipo === "opciones") control = `<select id="${id}" name="${x.clave}" class="selector">${x.opciones.map(([val, txt]) => `<option value="${escapar(val)}" ${val === v ? "selected" : ""}>${escapar(txt)}</option>`).join("")}</select>`;
  else if (x.tipo === "numero") control = `<input id="${id}" type="number" name="${x.clave}" value="${escapar(v)}" ${x.min != null ? `min="${x.min}"` : ""} ${x.max != null ? `max="${x.max}"` : ""} step="any" inputmode="decimal">`;
  else control = `<input id="${id}" type="text" name="${x.clave}" value="${escapar(v)}" maxlength="60" autocomplete="off">`;
  return `<label class="campo"><span>${escapar(x.nombre)}</span>${control}${x.ayuda ? `<div class="ayuda">${escapar(x.ayuda)}</div>` : ""}</label>`;
}

function leerFormulario(f, exp) {
  const p = {};
  for (const x of exp.parametros || []) {
    const el = f.elements[x.clave];
    if (!el) continue;
    p[x.clave] = x.tipo === "casilla" ? el.checked : el.value;
  }
  return parametrosDe(exp, p);
}

let botonesElegidos = null; // null = según el dispositivo

export function pintarPreparar(id) {
  const exp = buscarExperimento(id);
  const caja = $("#preparar");
  if (!exp) {
    caja.innerHTML = `<p class="vacio">Ese experimento ya no existe.</p>`;
    return;
  }
  const guardados = estado.datos.ajustes.parametros[exp.id] || {};
  const p = parametrosDe(exp, guardados);
  const botones = botonesElegidos ?? esTactil();
  const previas = sesionesDe(exp.id);
  caja.innerHTML = `
    <div class="cabeza-vista"><div>
      <span class="exp-area">${escapar(exp.area || "")}</span>
      <h1>${escapar(exp.nombre)}</h1>
    </div></div>
    <p class="descripcion-exp">${escapar(exp.descripcion || "")}</p>
    ${exp.referencia ? `<p class="ayuda">${escapar(exp.referencia)}</p>` : ""}
    <form id="form-preparar" class="tarjeta form-preparar" autocomplete="off">
      ${(exp.parametros || []).length ? `<h2 class="subtitulo">Ajustes de esta prueba</h2><div class="rejilla-campos">${exp.parametros.map((x) => campoParametro(x, p[x.clave])).join("")}</div>` : ""}
      <h2 class="subtitulo">Quién y cómo</h2>
      <div class="rejilla-campos">
        <label class="campo"><span>Participante</span><input type="text" name="participante" value="${escapar(estado.datos.ajustes.participante || "")}" placeholder="yo" maxlength="40"><div class="ayuda">Un código, no un nombre completo, si es otra persona.</div></label>
        <div class="campo"><span>Responder con</span>
          <div class="segmentado" id="modo-respuesta">
            <button type="button" data-botones="no" aria-pressed="${!botones}">Teclado</button>
            <button type="button" data-botones="si" aria-pressed="${botones}">Botones en pantalla</button>
          </div>
        </div>
      </div>
      <div class="botones-fila">
        <button type="submit" class="boton mv-presiona primario boton-grande">Empezar</button>
        <button type="button" class="boton mv-presiona" id="boton-compartir">Enlace para participantes</button>
        ${(exp.parametros || []).length ? `<button type="button" class="boton mv-presiona fantasma" id="boton-restaurar">Volver a los valores de fábrica</button>` : ""}
      </div>
    </form>
    ${previas.length ? `<p class="ayuda">Llevas ${previas.length} ${previas.length === 1 ? "sesión" : "sesiones"} de esta prueba. <a class="enlace" href="#resultados" data-filtro="${escapar(exp.id)}">Ver resultados</a></p>` : ""}`;

  const f = $("#form-preparar");
  $("#modo-respuesta").addEventListener("click", (e) => {
    const b = e.target.closest("[data-botones]");
    if (!b) return;
    botonesElegidos = b.dataset.botones === "si";
    for (const x of $("#modo-respuesta").children) x.setAttribute("aria-pressed", String(x === b));
  });
  $("#boton-restaurar")?.addEventListener("click", () => {
    delete estado.datos.ajustes.parametros[exp.id];
    ganchos.guardar();
    pintarPreparar(id);
    ganchos.toast("Valores de fábrica");
  });
  $("#boton-compartir").addEventListener("click", () => compartir(exp, leerFormulario(f, exp)));
  caja.querySelector("[data-filtro]")?.addEventListener("click", (e) => {
    sessionStorage.setItem("laboratorio:filtro", e.currentTarget.dataset.filtro);
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const params = leerFormulario(f, exp);
    estado.datos.ajustes.parametros[exp.id] = params;
    const participante = f.elements.participante.value.trim().slice(0, 40);
    ganchos.guardar();
    if (estado.datos.ajustes.pantallaCompleta !== false) pedirPantallaCompleta();
    let sesion;
    try {
      sesion = await correr(exp, params, { participante, botones: botonesElegidos ?? esTactil() });
    } catch (err) {
      console.error(err);
      ganchos.toast("El experimento se detuvo por un error: " + (err.message || err));
      ganchos.pintar();
      return;
    }
    if (!sesion) { ganchos.toast("Saliste antes de terminar: no se guardó nada."); ganchos.pintar(); return; }
    estado.datos.sesiones.unshift(sesion);
    ganchos.guardar();
    location.hash = "#sesion/" + sesion.id;
    ganchos.toast("Sesión guardada");
  });
}

/** Arma el enlace de participante. Los diseños propios viajan dentro del enlace, sin HTML. */
export function compartir(exp, params) {
  const carga = { v: 1, e: exp.id, p: params };
  if (exp.id.startsWith("propio:")) {
    const d = estado.datos.disenos.find((x) => "propio:" + x.id === exp.id);
    if (d) carga.d = { ...d, bloques: (d.bloques || []).map((b) => ({ ...b, html: false })) };
  }
  const url = `${location.origin}${location.pathname}#participar=${aBase64url(JSON.stringify(carga))}`;
  $("#enlace-compartir").value = url;
  const usaHtml = carga.d && estado.datos.disenos.find((x) => "propio:" + x.id === exp.id)?.bloques?.some((b) => b.html);
  $("#aviso-compartir").textContent = [
    url.length > 2000 ? `El enlace es largo (${url.length} caracteres); algunos chats lo cortan. Mejor mándalo por correo o como archivo de texto.` : "",
    usaHtml ? "Por seguridad, en el enlace los estímulos van como texto, no como HTML." : "",
  ].filter(Boolean).join(" ");
  $("#boton-copiar-enlace").onclick = async () => {
    try { await navigator.clipboard.writeText(url); ganchos.toast("Enlace copiado"); }
    catch { $("#enlace-compartir").select(); ganchos.toast("Selecciónalo y cópialo"); }
  };
  $("#dialogo-compartir").showModal();
}
