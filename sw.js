/* RMD Jogos: busca sempre a versão nova com internet; sem internet, usa a cópia guardada. */
const CACHE = "rmd-jogos-9c4236";
const ARQ = ["./", "index.html", "manifest.webmanifest", "jogos/motor/titulo.woff2", "jogos/motor/texto.woff2", "jogos/icones/icone-192.png", "jogos/icones/icone-512.png", "jogos/fotos/arca.jpg", "jogos/fotos/balanca-g.jpg", "jogos/fotos/balanca.jpg", "jogos/fotos/bingo.jpg", "jogos/fotos/camelos-g.jpg", "jogos/fotos/camelos.jpg", "jogos/fotos/caminho.jpg", "jogos/fotos/cidade.jpg", "jogos/fotos/davi-g.jpg", "jogos/fotos/davi.jpg", "jogos/fotos/desenha.jpg", "jogos/fotos/feira.jpg", "jogos/fotos/impostor.jpg", "jogos/fotos/jerico.jpg", "jogos/fotos/leilao.jpg", "jogos/fotos/naval-g.jpg", "jogos/fotos/naval.jpg", "jogos/fotos/pares.jpg", "jogos/fotos/pesca-g.jpg", "jogos/fotos/pesca.jpg", "jogos/fotos/quemsou.jpg", "jogos/fotos/sinos.jpg", "jogos/fotos/sumiu.jpg", "jogos/fotos/travessia-g.jpg", "jogos/fotos/travessia.jpg", "jogos/fotos/verdade.jpg", "jogos/fotos/verso.jpg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ARQ.map((a) => fetch(new Request(a, { cache: "reload" })).then((r) => r.ok && c.put(a, r)).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ns) => Promise.all(ns.filter((n) => n.startsWith("rmd-jogos-") && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || /\.mp4$/.test(u.pathname)) return; // vídeo vai direto, sem cópia guardada
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((x) => x || caches.match("index.html"))));
});
