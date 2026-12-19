// La versión la pone fuente/build.py.
const VERSION = "72aad11b2f";
const CACHE = "aprovechamientos-" + VERSION;
const FICHEROS = ["./","manifest.webmanifest","icono-180.png","icono-192.png","icono-512.png"];
self.addEventListener("install", e => e.waitUntil(
  caches.open(CACHE).then(c => Promise.allSettled(FICHEROS.map(f => c.add(new Request(f,{cache:"reload"}))))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("aprovechamientos-") && k!==CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
// Primero la red, para tener siempre la última versión; sin conexión, la copia guardada
self.addEventListener("fetch", e => {
  if(e.request.method!=="GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, e.request.mode==="navigate" ? {cache:"no-cache"} : {}).then(r => {
    if(r.ok){ const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request,copia))); }
    return r;
  }).catch(() => caches.open(CACHE).then(async c =>
    await c.match(e.request,{ignoreSearch:true}) || (e.request.mode==="navigate" ? await c.match("./") : null) || Response.error())));
});
