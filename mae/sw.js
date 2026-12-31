/* RMD Mãe de Mão Certeira: busca sempre a versão nova com internet; sem internet, usa a cópia guardada. */
const CACHE = "rmd-mae-ec4de6";
const ARQ = ["./", "index.html", "jogo.js", "voz/lista.json", "voz/a-eita-1.mp3", "voz/a-eita-2.mp3", "voz/a-eita-3.mp3", "voz/a-escapei-1.mp3", "voz/a-provoca-1.mp3", "voz/m-abraco-1.mp3", "voz/m-acertou-1.mp3", "voz/m-acertou-2.mp3", "voz/m-agua-1.mp3", "voz/m-bolo-1.mp3", "voz/m-mira-1.mp3", "voz/m-mira-2.mp3", "voz/m-mira-3.mp3", "voz/m-parede-1.mp3", "voz/m-varal-1.mp3", "voz/m-varre-1.mp3", "voz/m-vaso-1.mp3", "voz/o-eita-1.mp3", "voz/o-eita-2.mp3", "voz/o-eita-3.mp3", "voz/o-escapei-1.mp3", "voz/o-provoca-1.mp3", "voz/p-defende-1.mp3", "voz/p-defende-2.mp3", "voz/p-defende-3.mp3", "manifest.webmanifest", "icones/icone-192.png", "icones/icone-512.png", "../jogos/motor/three.module.min.js", "../jogos/motor/three.core.min.js", "../jogos/motor/RoundedBoxGeometry.js", "../jogos/motor/qrcode.js", "../jogos/motor/titulo.woff2", "../jogos/motor/texto.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ARQ.map((a) => fetch(new Request(a, { cache: "reload" })).then((r) => r.ok && c.put(a, r)).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ns) => Promise.all(ns.filter((n) => n.startsWith("rmd-mae-") && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || /\.mp4$/.test(u.pathname)) return; // vídeo vai direto, sem cópia guardada
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((x) => x || caches.match("index.html"))));
});
