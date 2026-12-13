// Diseñador: arma tus propios experimentos con bloques y listas de estímulos.
import { estado, ganchos, $, escapar, clonar, fechaCorta } from "../estado.js";
import { disenoVacio, bloqueVacio, leerEstimulos, leerOpciones } from "../experimentos/propio.js";
import { compartir } from "./experimentos.js";
import { buscarExperimento } from "../catalogo.js";

const buscar = (id) => estado.datos.disenos.find((d) => d.id === id);

$("#boton-nuevo-diseno").addEventListener("click", () => {
  const d = disenoVacio();
  estado.datos.disenos.unshift(d);
  ganchos.guardar();
  location.hash = "#disenador/" + d.id;
});

export function pintarDisenador(id) {
  const caja = $("#disenador");
  $("#boton-nuevo-diseno").hidden = !!id;
  if (id) return pintarEditor(id);
  const lista = estado.datos.disenos;
  caja.innerHTML = lista.length ? `<div class="rejilla">${lista.map((d) => {
    const n = (d.bloques || []).reduce((s, b) => s + leerEstimulos(b.estimulos).length * Math.max(1, Number(b.repeticiones) || 1), 0);
    return `<div class="tarjeta tarjeta-exp mv-aparece">
      <span class="exp-area">${(d.bloques || []).length} ${(d.bloques || []).length === 1 ? "bloque" : "bloques"} · ${n} ensayos</span>
      <h3>${escapar(d.nombre)}</h3>
      <p>${escapar(String(d.instrucciones || "").slice(0, 140))}</p>
      <div class="botones-fila">
        <a class="boton mv-presiona primario" href="#preparar/${encodeURIComponent("propio:" + d.id)}">Correr</a>
        <a class="boton mv-presiona" href="#disenador/${encodeURIComponent(d.id)}">Editar</a>
        <button type="button" class="boton mv-presiona" data-compartir="${escapar(d.id)}">Enlace</button>
        <button type="button" class="boton mv-presiona fantasma" data-duplicar="${escapar(d.id)}">Duplicar</button>
      </div>
    </div>`;
  }).join("")}</div>` : `<div class="tarjeta vacio-grande">
    <p>Aquí armas experimentos con tus propios estímulos: palabras, frases o preguntas, con respuesta por teclas, por escala o escrita.</p>
    <p>Por ejemplo, una <b>decisión léxica</b> (¿es una palabra?), un <b>priming</b> semántico o una encuesta de <b>credibilidad de testimonios</b>.</p>
    <button type="button" class="boton mv-presiona primario" id="crear-ejemplo">Crear un ejemplo de decisión léxica</button></div>`;
  caja.onclick = (e) => {
    const c = e.target.closest("[data-compartir]");
    const du = e.target.closest("[data-duplicar]");
    if (c) { const exp = buscarExperimento("propio:" + c.dataset.compartir); if (exp) compartir(exp, {}); }
    if (du) {
      const d = clonar(buscar(du.dataset.duplicar));
      d.id = "d" + Date.now().toString(36);
      d.nombre += " (copia)";
      d.creado = Date.now();
      estado.datos.disenos.unshift(d);
      ganchos.guardar();
      pintarDisenador();
    }
    if (e.target.id === "crear-ejemplo") {
      const d = disenoVacio();
      d.nombre = "Decisión léxica";
      d.instrucciones = "Verás letras en el centro de la pantalla.\n\nDecide lo más rápido que puedas si forman una palabra del español.";
      d.bloques = [{ ...bloqueVacio(), nombre: "Prueba", opciones: "f=Palabra, j=No palabra", repeticiones: 2, retro: false,
        estimulos: ["casa", "perro", "mesa", "libro", "fuego", "nube", "silla", "río"].map((w) => `${w} | Palabra | palabra`)
          .concat(["casp", "pirro", "mesu", "lubro", "fiego", "nobe", "sulla", "rao"].map((w) => `${w} | No palabra | pseudopalabra`)).join("\n") }];
      estado.datos.disenos.unshift(d);
      ganchos.guardar();
      location.hash = "#disenador/" + d.id;
    }
  };
}

function bloqueHTML(b, i, total) {
  const est = leerEstimulos(b.estimulos);
  const ops = leerOpciones(b.opciones);
  const sinCorrecta = b.respuesta === "teclas" ? est.filter((t) => t.correcta && !ops.some((o) => o.valor === t.correcta)).length : 0;
  return `<fieldset class="tarjeta bloque" data-bloque="${i}">
    <div class="bloque-cabeza">
      <input type="text" data-campo="nombre" value="${escapar(b.nombre)}" aria-label="Nombre del bloque" class="titulo-bloque" maxlength="80">
      <div class="botones-fila">
        <button type="button" class="boton mv-presiona fantasma boton-chico" data-mover="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
        <button type="button" class="boton mv-presiona fantasma boton-chico" data-mover="1" ${i === total - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
        <button type="button" class="boton mv-presiona fantasma boton-chico" data-quitar ${total === 1 ? "disabled" : ""}>Quitar</button>
      </div>
    </div>
    <div class="rejilla-campos">
      <label class="campo"><span>Cómo se responde</span><select class="selector" data-campo="respuesta">
        <option value="teclas" ${b.respuesta === "teclas" ? "selected" : ""}>Con teclas o botones</option>
        <option value="escala" ${b.respuesta === "escala" ? "selected" : ""}>Con una escala deslizante</option>
        <option value="texto" ${b.respuesta === "texto" ? "selected" : ""}>Escribiendo</option>
      </select></label>
      ${b.respuesta === "teclas" ? `<label class="campo"><span>Opciones (tecla=respuesta)</span><input type="text" data-campo="opciones" value="${escapar(b.opciones)}" spellcheck="false"><span class="ayuda">Ejemplo: <code>f=Sí, j=No</code> · usa <code>espacio</code> para la barra.</span></label>` : ""}
      ${b.respuesta === "escala" ? `
        <label class="campo"><span>Desde</span><input type="number" data-campo="escalaMin" value="${escapar(b.escalaMin)}"></label>
        <label class="campo"><span>Hasta</span><input type="number" data-campo="escalaMax" value="${escapar(b.escalaMax)}"></label>
        <label class="campo"><span>Texto a la izquierda</span><input type="text" data-campo="escalaIzq" value="${escapar(b.escalaIzq)}"></label>
        <label class="campo"><span>Texto a la derecha</span><input type="text" data-campo="escalaDer" value="${escapar(b.escalaDer)}"></label>` : ""}
      <label class="campo"><span>Cruz antes de cada estímulo (ms)</span><input type="number" min="0" max="5000" data-campo="fijacion" value="${escapar(b.fijacion)}"></label>
      ${b.respuesta === "teclas" ? `<label class="campo"><span>Tiempo para responder (ms, 0 = sin límite)</span><input type="number" min="0" data-campo="limite" value="${escapar(b.limite)}"></label>` : ""}
      <label class="campo"><span>Repeticiones de la lista</span><input type="number" min="1" max="50" data-campo="repeticiones" value="${escapar(b.repeticiones)}"></label>
    </div>
    <div class="casillas-fila">
      <label class="casilla"><input type="checkbox" data-campo="aleatorio" ${b.aleatorio ? "checked" : ""}> Mezclar el orden</label>
      ${b.respuesta === "teclas" ? `<label class="casilla"><input type="checkbox" data-campo="retro" ${b.retro ? "checked" : ""}> Avisar si acertó</label>` : ""}
      <label class="casilla"><input type="checkbox" data-campo="html" ${b.html ? "checked" : ""}> Los estímulos son HTML <span class="sutil">(solo en tu dispositivo; en enlaces van como texto)</span></label>
    </div>
    <label class="campo"><span>Estímulos, uno por línea: <code>texto | respuesta correcta | condición</code></span>
      <textarea data-campo="estimulos" rows="8" spellcheck="false">${escapar(b.estimulos)}</textarea>
      <span class="ayuda" data-resumen>${est.length} ${est.length === 1 ? "estímulo" : "estímulos"} × ${Math.max(1, Number(b.repeticiones) || 1)} = ${est.length * Math.max(1, Number(b.repeticiones) || 1)} ensayos.${sinCorrecta ? ` ${sinCorrecta} con una respuesta correcta que no está entre las opciones.` : ""} La respuesta correcta y la condición son opcionales.</span>
    </label>
  </fieldset>`;
}

function pintarEditor(id) {
  const d = buscar(id);
  const caja = $("#disenador");
  if (!d) { caja.innerHTML = `<p class="vacio">Ese diseño ya no existe. <a class="enlace" href="#disenador">Volver</a></p>`; return; }
  caja.innerHTML = `
    <a class="enlace volver" href="#disenador">← Tus diseños</a>
    <form id="form-diseno" class="editor-diseno" autocomplete="off">
      <label class="campo"><span>Nombre</span><input type="text" name="nombre" value="${escapar(d.nombre)}" maxlength="120"></label>
      <label class="campo"><span>Instrucciones (deja una línea en blanco entre párrafos)</span><textarea name="instrucciones" rows="4">${escapar(d.instrucciones)}</textarea></label>
      <div id="bloques">${d.bloques.map((b, i) => bloqueHTML(b, i, d.bloques.length)).join("")}</div>
      <div class="botones-fila">
        <button type="button" class="boton mv-presiona" id="agregar-bloque">+ Otro bloque</button>
        <div class="espaciador"></div>
        <a class="boton mv-presiona primario" href="#preparar/${encodeURIComponent("propio:" + d.id)}">Probarlo</a>
        <button type="button" class="boton mv-presiona peligro" id="borrar-diseno">Borrar diseño</button>
      </div>
      <p class="ayuda">Se guarda solo. Creado ${escapar(fechaCorta(d.creado || Date.now()))}.</p>
    </form>`;
  const f = $("#form-diseno");
  let t;
  const guardarLuego = () => { clearTimeout(t); t = setTimeout(() => ganchos.guardar(), 600); };
  f.addEventListener("input", (e) => {
    const el = e.target;
    if (el.name === "nombre" || el.name === "instrucciones") { d[el.name] = el.value; guardarLuego(); return; }
    const fs = el.closest("[data-bloque]");
    if (!fs || !el.dataset.campo) return;
    const b = d.bloques[Number(fs.dataset.bloque)];
    const campo = el.dataset.campo;
    b[campo] = el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
    if (campo === "respuesta") { pintarEditor(id); ganchos.guardar(); return; }
    if (campo === "estimulos" || campo === "repeticiones" || campo === "opciones") {
      const n = leerEstimulos(b.estimulos).length, r = Math.max(1, Number(b.repeticiones) || 1);
      const r1 = $("[data-resumen]", fs);
      if (r1) r1.textContent = `${n} ${n === 1 ? "estímulo" : "estímulos"} × ${r} = ${n * r} ensayos. La respuesta correcta y la condición son opcionales.`;
    }
    guardarLuego();
  });
  f.addEventListener("change", (e) => { if (e.target.dataset.campo === "respuesta") return; ganchos.guardar(); });
  f.addEventListener("click", (e) => {
    const fs = e.target.closest("[data-bloque]");
    if (!fs) return;
    const i = Number(fs.dataset.bloque);
    const mover = e.target.closest("[data-mover]");
    if (mover) {
      const j = i + Number(mover.dataset.mover);
      [d.bloques[i], d.bloques[j]] = [d.bloques[j], d.bloques[i]];
      ganchos.guardar(); pintarEditor(id);
    }
    if (e.target.closest("[data-quitar]") && confirm("¿Quitar este bloque?")) {
      d.bloques.splice(i, 1);
      ganchos.guardar(); pintarEditor(id);
    }
  });
  $("#agregar-bloque").onclick = () => {
    d.bloques.push({ ...bloqueVacio(), nombre: `Bloque ${d.bloques.length + 1}` });
    ganchos.guardar(); pintarEditor(id);
  };
  $("#borrar-diseno").onclick = () => {
    if (!confirm(`¿Borrar «${d.nombre}»? Las sesiones que ya corriste se quedan en Resultados.`)) return;
    const i = estado.datos.disenos.indexOf(d);
    estado.datos.disenos.splice(i, 1);
    ganchos.guardar();
    location.hash = "#disenador";
    ganchos.toast("Diseño borrado", { deshacer: () => { estado.datos.disenos.splice(i, 0, d); ganchos.guardar(); ganchos.pintar(); } });
  };
}
