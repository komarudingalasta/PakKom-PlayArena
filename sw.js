const scope = self.registration.scope;
const prefix = "playarena:" + encodeURIComponent(scope) + ":";
const version = prefix + "v1";
const logo = new URL("assets/playarena.svg", scope).href;
const home = new URL(scope).pathname;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.add(new Request(logo, {cache: "reload"}))));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== version)
    .map(key => caches.delete(key)))));
});

// Only the public mark is cached. Never store room URLs, scripts, auth or API data.
// Use a standalone document so that retry works even if the Firebase CDN is down.
function offline() {
  return new Response(`<!doctype html>
<html lang="id"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PakKom PlayArena — Luring</title>
<style>
body{font:18px/1.5 system-ui;color:#142A53;background:#F4F7FC;margin:0}
main{max-width:25rem;margin:12vh auto;padding:1rem;text-align:center}
h1{font-size:1.6rem}strong{display:block;color:#245BE8}
a{display:inline-block;padding:.8rem 2rem;color:white;background:#245BE8;border-radius:1rem;text-decoration:none;font-weight:bold}
</style>
<main><img width="76" height="76" src="./assets/playarena.svg" alt="">
<strong>PakKom PlayArena</strong><h1>Koneksi terputus</h1>
<p>Hubungkan perangkat ke internet untuk membuka permainan, lalu coba lagi.</p>
<a href="">Coba lagi</a></main></html>`, {
    headers: {"Content-Type":"text/html; charset=utf-8", "Cache-Control":"no-store"}
  });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && [home, home + "index.html"].includes(url.pathname)) {
    event.respondWith(fetch(request, {cache:"no-cache"}).catch(offline));
  } else if (request.url === logo) {
    event.respondWith(fetch(request).catch(() => caches.match(logo, {cacheName:version})));
  }
});
