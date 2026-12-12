// Laboratorio · arranque, datos, sincronización, ajustes y navegación entre vistas.
import { VERSION, estado, ganchos, $, $$, escapar, clonar, descargar, fechaArchivo } from "./estado.js";
import { aplicarApariencia, estiloCompartido, temaDispositivo, guardarTema, opcionesEstilo } from "./apariencia.js";

// Un enlace de participante corre aparte: sin cuenta, sin sincronizar y sin guardar nada.
if (location.hash.startsWith("#participar=")) {
  const { iniciarParticipante } = await import("./participar.js");
  iniciarParticipante();
} else {
  await iniciarApp();
}

async function iniciarApp() {
  const { crearDocumento, ESTADOS } = await import("./comun/documento.js");
  const { aRegistros, desdeRegistros } = await import("./registros.js");
  const vExp = await import("./vistas/experimentos.js");
  const vSesion = await import("./vistas/sesion.js");
  const vRes = await import("./vistas/resultados.js");
  const vSim = await import("./vistas/simulador.js");
  const vDis = await import("./vistas/disenador.js");
  const { hayExperimentoEnCurso } = await import("./correr.js");

  const AJUSTES = () => ({ estilo: estiloCompartido(), participante: "", pantallaCompleta: true, parametros: {}, avisoSyncOculto: false });
  const datosIniciales = () => ({ esquema: 1, ajustes: AJUSTES(), sesiones: [], disenos: [], simulaciones: [] });
  function normalizarDatos(d) {
    if (!d || typeof d !== "object") return datosIniciales();
    d.ajustes = { ...AJUSTES(), ...(d.ajustes || {}) };
    if (!d.ajustes.parametros || typeof d.ajustes.parametros !== "object") d.ajustes.parametros = {};
    for (const col of ["sesiones", "disenos", "simulaciones"]) if (!Array.isArray(d[col])) d[col] = [];
    d.sesiones.sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
    d.esquema = 1;
    return d;
  }

  let listo = false;
  const sync = await crearDocumento({
    app: "laboratorio",
    version: VERSION,
    inicial: datosIniciales,
    aRegistros,
    desdeRegistros,
    pedirContrasena,
    alCambiar: ({ estado: e, mensaje, datosCambiaron }) => {
      if (!listo) return;
      if (datosCambiaron) {
        estado.datos = normalizarDatos(clonar(sync.datos));
        estado.datos.ajustes.estilo = aplicarApariencia(estado.datos.ajustes.estilo);
        // No repintes encima de un experimento en curso ni de lo que estás escribiendo.
        if (!hayExperimentoEnCurso() && !document.activeElement?.closest?.("#disenador, #simulador")) pintar();
      }
      pintarEstadoSync(e, mensaje);
    },
  });
  estado.sync = sync;
  estado.datos = normalizarDatos(clonar(sync.datos));
  estado.datos.ajustes.estilo = aplicarApariencia(estado.datos.ajustes.estilo);

  function guardar() {
    sync.guardar(clonar(estado.datos));
  }
  ganchos.guardar = guardar;
  ganchos.pintar = () => pintar();
  ganchos.toast = mostrarToast;

  matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => aplicarApariencia(estado.datos.ajustes.estilo));

  // ---------- navegación ----------
  const VISTAS = ["experimentos", "preparar", "sesion", "resultados", "simulador", "disenador"];
  function ruta() {
    const h = decodeURIComponent(location.hash.slice(1));
    const [vista, ...resto] = h.split("/");
    return { vista: VISTAS.includes(vista) ? vista : "experimentos", id: resto.join("/") || null };
  }
  function pintar() {
    const { vista, id } = ruta();
    for (const s of $$(".vista")) s.hidden = s.id !== `vista-${vista}`;
    const pestana = { preparar: "experimentos", sesion: "resultados" }[vista] || vista;
    for (const a of $$(".pestanas a")) {
      if (a.dataset.vista === pestana) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    if (vista === "experimentos") vExp.pintarLista();
    else if (vista === "preparar") vExp.pintarPreparar(id);
    else if (vista === "sesion") vSesion.pintarSesion(id);
    else if (vista === "resultados") vRes.pintarResultados();
    else if (vista === "simulador") vSim.pintarSimulador();
    else if (vista === "disenador") vDis.pintarDisenador(id);
  }
  let vistaAnterior = null;
  window.addEventListener("hashchange", () => {
    if (hayExperimentoEnCurso()) return;
    const r = ruta();
    pintar();
    const clave = r.vista + "/" + (r.id || "");
    if (clave !== vistaAnterior) window.scrollTo({ top: 0 });
    vistaAnterior = clave;
  });

  // ---------- estado de sincronización ----------
  const TEXTO_SYNC = {
    [ESTADOS.SIN_CONFIGURAR]: "Sin conectar",
    [ESTADOS.BLOQUEADO]: "Falta contraseña",
    [ESTADOS.SINCRONIZADO]: "Sincronizado",
    [ESTADOS.PENDIENTE]: "Guardando…",
    [ESTADOS.SINCRONIZANDO]: "Sincronizando…",
    [ESTADOS.ERROR]: "Error",
    [ESTADOS.SIN_CONEXION]: "Sin conexión",
  };
  function pintarEstadoSync(e, mensaje) {
    const b = $("#boton-sync");
    b.dataset.estado = e;
    $(".texto", b).textContent = TEXTO_SYNC[e] || e;
    b.title = mensaje || TEXTO_SYNC[e] || "";
    const avisos = $("#avisos");
    if (e === ESTADOS.ERROR) {
      avisos.innerHTML = `<div class="aviso alerta"><p><b>No se pudo sincronizar.</b> ${escapar(mensaje)} Tus datos siguen guardados en este dispositivo.</p>
        <button class="boton" data-accion-app="reintentar">Reintentar</button></div>`;
    } else if (e === ESTADOS.BLOQUEADO) {
      avisos.innerHTML = `<div class="aviso alerta"><p>${escapar(mensaje || "Escribe tu contraseña de cifrado para sincronizar en este dispositivo.")}</p>
        <button class="boton primario" data-accion-app="desbloquear">Escribir contraseña</button></div>`;
    } else if (e === ESTADOS.SIN_CONFIGURAR && !estado.datos.ajustes.avisoSyncOculto) {
      avisos.innerHTML = `<div class="aviso"><p>Tus sesiones y simulaciones están guardadas solo en este dispositivo. Conecta tu repo privado <code>laboratorio-datos</code> para tenerlas también en el PC o el celular.</p>
        <button class="boton primario" data-accion-app="conectar">Conectar</button>
        <button class="boton fantasma" data-accion-app="ocultar-aviso-sync">Después</button></div>`;
    } else avisos.innerHTML = "";
    if ($("#dialogo-ajustes").open) pintarAjustesSync();
  }

  // ---------- toast ----------
  let temporizadorToast;
  function mostrarToast(texto, { deshacer = null } = {}) {
    document.querySelector(".toast")?.remove();
    const t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.innerHTML = `<span>${escapar(texto)}</span>${deshacer ? `<button>Deshacer</button>` : ""}`;
    if (deshacer) $("button", t).onclick = () => { deshacer(); t.remove(); };
    (document.querySelector("dialog[open]") || document.body).append(t);
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(() => t.remove(), deshacer ? 6000 : 3500);
  }

  // ---------- clics generales ----------
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-accion-app]");
    if (b) {
      switch (b.dataset.accionApp) {
        case "conectar": abrirConectar(); break;
        case "desbloquear": case "reintentar": case "sincronizar-ya": sync.sincronizar({ interactivo: true }); break;
        case "olvidar-clave":
          if (confirm("¿Olvidar la contraseña en este dispositivo? Se pedirá otra vez al sincronizar.")) sync.olvidarContrasena();
          break;
        case "ocultar-aviso-sync": estado.datos.ajustes.avisoSyncOculto = true; guardar(); $("#avisos").innerHTML = ""; break;
        case "desconectar":
          if (confirm("¿Desconectar este dispositivo de GitHub? Tus datos siguen aquí y en GitHub; solo deja de sincronizar.")) sync.desconectar();
          break;
      }
    }
    if (e.target.matches("[data-cerrar]")) e.target.closest("dialog").close();
  });
  for (const d of $$("dialog")) {
    d.addEventListener("click", (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  }

  // ---------- ajustes ----------
  $("#boton-ajustes").addEventListener("click", abrirAjustes);
  $("#boton-sync").addEventListener("click", () => {
    if (sync.estado === ESTADOS.SIN_CONFIGURAR) abrirConectar();
    else sync.sincronizar({ interactivo: true });
  });

  function abrirAjustes() {
    $("#version").textContent = VERSION;
    pintarAjustesApariencia();
    $("#ajuste-participante").value = estado.datos.ajustes.participante || "";
    $("#ajuste-pantalla-completa").checked = estado.datos.ajustes.pantallaCompleta !== false;
    pintarAjustesSync();
    $("#dialogo-ajustes").showModal();
  }
  function pintarAjustesApariencia() {
    for (const b of $("#opciones-tema").children) b.setAttribute("aria-pressed", String(b.dataset.tema === temaDispositivo()));
    $("#opciones-estilo").innerHTML = opcionesEstilo(estado.datos.ajustes.estilo);
  }
  $("#opciones-estilo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-estilo]");
    if (!b) return;
    estado.datos.ajustes.estilo = aplicarApariencia(b.dataset.estilo);
    guardar();
    pintarAjustesApariencia();
  });
  $("#opciones-tema").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tema]");
    if (!b) return;
    guardarTema(b.dataset.tema);
    aplicarApariencia(estado.datos.ajustes.estilo);
    pintarAjustesApariencia();
  });
  $("#ajuste-participante").addEventListener("change", (e) => {
    estado.datos.ajustes.participante = e.target.value.trim().slice(0, 40);
    guardar();
  });
  $("#ajuste-pantalla-completa").addEventListener("change", (e) => {
    estado.datos.ajustes.pantallaCompleta = e.target.checked;
    guardar();
  });

  function pintarAjustesSync() {
    const c = sync.config;
    const info = $("#info-sync");
    const botones = $("#botones-sync");
    if (!c) {
      info.textContent = "No está conectado. Tus datos viven solo en este dispositivo.";
      botones.innerHTML = `<button class="boton primario" data-accion-app="conectar">Conectar con GitHub</button>`;
      return;
    }
    const cuandoSync = sync.ultimaSincronizacion ? new Date(sync.ultimaSincronizacion).toLocaleString("es-CO") : "aún no";
    info.innerHTML = `Conectado a <code>${escapar(c.usuario)}/${escapar(c.repo)}</code> · ${escapar(TEXTO_SYNC[sync.estado])} · última revisión: ${escapar(cuandoSync)}`;
    botones.innerHTML = `
      <button class="boton" data-accion-app="sincronizar-ya">Sincronizar ahora</button>
      ${sync.estado === ESTADOS.BLOQUEADO ? `<button class="boton" data-accion-app="desbloquear">Escribir contraseña</button>` : ""}
      <button class="boton" data-accion-app="conectar">Cambiar conexión</button>
      <button class="boton" data-accion-app="olvidar-clave">Olvidar contraseña aquí</button>
      <button class="boton peligro" data-accion-app="desconectar">Desconectar</button>`;
  }

  // ---------- conectar / contraseña ----------
  function abrirConectar() {
    const f = $("#form-conectar");
    const c = sync.config;
    if (c) { f.usuario.value = c.usuario; f.repo.value = c.repo; }
    $("#error-conectar").textContent = "";
    $("#dialogo-conectar").showModal();
  }
  $("#form-conectar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const boton = $("#boton-conectar-ok");
    boton.disabled = true;
    boton.textContent = "Probando…";
    $("#error-conectar").textContent = "";
    try {
      $("#dialogo-conectar").close();
      await sync.configurar({ usuario: f.usuario.value, repo: f.repo.value, token: f.token.value });
      f.token.value = "";
      if (sync.estado === ESTADOS.SINCRONIZADO) mostrarToast("Conectado con GitHub");
    } catch (err) {
      $("#error-conectar").textContent = err.message || String(err);
      $("#dialogo-conectar").showModal();
    } finally {
      boton.disabled = false;
      boton.textContent = "Conectar";
    }
  });

  function pedirContrasena({ isNew }) {
    return new Promise((resolver) => {
      const dlg = $("#dialogo-desbloquear");
      const f = $("#form-desbloquear");
      f.reset();
      $("#titulo-contrasena").textContent = isNew ? "Crea una contraseña de cifrado" : "Escribe tu contraseña de cifrado";
      $("#texto-contrasena").textContent = isNew
        ? "Cifra tus datos antes de subirlos a GitHub. Usa la misma en el PC y en el celular. Si la pierdes, no se pueden recuperar."
        : "Es la contraseña con la que cifraste tus datos del Laboratorio en tu otro dispositivo.";
      $("#repetir-contrasena").classList.toggle("oculto", !isNew);
      f.repetir.required = !!isNew;
      $("#error-desbloquear").textContent = "";
      const terminar = (valor) => {
        f.removeEventListener("submit", enviar);
        dlg.removeEventListener("close", cerrar);
        if (dlg.open) dlg.close();
        resolver(valor);
      };
      const enviar = (e) => {
        e.preventDefault();
        if (isNew && f.contrasena.value.length < 8) { $("#error-desbloquear").textContent = "Usa al menos 8 caracteres."; return; }
        if (isNew && f.contrasena.value !== f.repetir.value) { $("#error-desbloquear").textContent = "Las contraseñas no coinciden."; return; }
        terminar(f.contrasena.value);
      };
      const cerrar = () => terminar(null);
      f.addEventListener("submit", enviar);
      dlg.addEventListener("close", cerrar);
      dlg.showModal();
      f.contrasena.focus();
    });
  }

  // ---------- respaldo ----------
  $("#boton-exportar").addEventListener("click", () => {
    descargar(`laboratorio-respaldo-${fechaArchivo()}.json`,
      JSON.stringify({ app: "laboratorio", version: VERSION, exportado: new Date().toISOString(), datos: estado.datos }, null, 2), "application/json");
  });
  $("#archivo-importar").addEventListener("change", async (e) => {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    try {
      const json = JSON.parse(await archivo.text());
      const nuevos = json.app === "laboratorio" ? json.datos : json;
      if (!nuevos || !Array.isArray(nuevos.sesiones)) throw new Error("formato");
      if (!confirm("Esto reemplaza todos los datos actuales del Laboratorio por los del respaldo. ¿Seguir?")) return;
      const antes = clonar(estado.datos);
      estado.datos = normalizarDatos(nuevos);
      guardar();
      estado.datos.ajustes.estilo = aplicarApariencia(estado.datos.ajustes.estilo);
      pintar();
      $("#dialogo-ajustes").close();
      mostrarToast("Respaldo restaurado", { deshacer: () => { estado.datos = antes; guardar(); pintar(); } });
    } catch {
      mostrarToast("Ese archivo no es un respaldo del Laboratorio.");
    }
  });

  // ---------- arranque ----------
  listo = true;
  pintarEstadoSync(sync.estado, sync.mensaje);
  pintar();
  sync.iniciar();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
