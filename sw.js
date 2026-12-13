// Permite abrir el Laboratorio sin internet. Siempre intenta traer la versión nueva primero.
const CACHE = "laboratorio-v0.2.0";
const ARCHIVOS = [
  "./", "index.html", "manifest.webmanifest", "img/icono.svg", "img/icono-192.png",
  "img/gatos/bolsa-sticker.webp", "img/gatos/frasco-sticker.webp", "python/analizar.py", "python/rescorla_wagner.py",
  "css/base.css","css/estilos.css","css/gatitos.css","css/temas.css","css/fuentes-sobrio.css","css/movimiento.css",
  "fuentes/plus-jakarta-sans-latin-wght-normal.woff2","fuentes/plus-jakarta-sans-latin-wght-italic.woff2","fuentes/plus-jakarta-sans-latin-ext-wght-normal.woff2","fuentes/plus-jakarta-sans-latin-ext-wght-italic.woff2",
  "js/ajuste.js","js/apariencia.js","js/estilos-app.js","js/movimiento.js","js/app.js","js/catalogo.js","js/comun/crypto.js","js/comun/documento.js","js/comun/errors.js","js/comun/github.js","js/comun/merge.js","js/comun/store.js","js/comun/sync.js","js/correr.js","js/csv.js","js/estado.js","js/experimentos/alergias.js","js/experimentos/comun.js","js/experimentos/drm.js","js/experimentos/flanker.js","js/experimentos/gonogo.js","js/experimentos/index.js","js/experimentos/nback.js","js/experimentos/propio.js","js/experimentos/stroop.js","js/experimentos/tr.js","js/grafico.js","js/participar.js","js/registros.js","js/rw.js","js/vendor/jspsych/jspsych.css","js/vendor/jspsych/jspsych.js","js/vendor/jspsych/plugin-call-function.js","js/vendor/jspsych/plugin-html-button-response.js","js/vendor/jspsych/plugin-html-keyboard-response.js","js/vendor/jspsych/plugin-html-slider-response.js","js/vendor/jspsych/plugin-instructions.js","js/vendor/jspsych/plugin-survey-likert.js","js/vendor/jspsych/plugin-survey-text.js","js/vistas/disenador.js","js/vistas/experimentos.js","js/vistas/resultados.js","js/vistas/sesion.js","js/vistas/simulador.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

// Todas tus apps comparten el mismo origen (airktcher27.github.io): solo se borran las cachés viejas de ESTA app.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith("laboratorio-")).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // GitHub API: nunca se cachea
  e.respondWith(
    fetch(e.request.url, { cache: "no-cache" })
      .then((r) => {
        const copia = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
