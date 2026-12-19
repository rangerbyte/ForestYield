// Sube este número cada vez que cambies algún archivo de la aplicación.
const VERSION = 8;
const CACHE = "aprovechamientos-v" + VERSION;
const FICHEROS = ["./","index.html","estilos.css","estadillo.js","plantilla.js","app.js","manifest.webmanifest",
  "lib/pdf.min.js","lib/pdf.worker.min.js","lib/pdf-lib.min.js",
  "icono-180.png","icono-192.png","icono-512.png"];
self.addEventListener("install", e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FICHEROS.map(f => new Request(f,{cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("aprovechamientos-") && k!==CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if(e.request.method!=="GET") return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request,{ignoreSearch:true})).then(r => r || fetch(e.request)));
});
