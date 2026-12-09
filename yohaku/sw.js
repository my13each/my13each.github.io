// 旅の余白 — オフラインでも開けるようにする (電波の弱い山の上・岬で使うため)
// BUILD は tools/deploy_pages.sh が公開用のコピーに書き込む。書き込まれていない (手元の開発) ときは、いつもネットを先に見る
"use strict";
const BUILD = "235fc4540371";
const DEV = BUILD.startsWith("__");
const SHELL = `shell-${BUILD}`;
const TILES = "tiles-v1";       // 地図の画像 (見たところだけ残す)
const TILE_MAX = 4000;          // 残す枚数の上限 (だいたい 60〜100MB)

// index.html と region.js に書かれた ?v つきのファイルを全部しまう
async function shellFiles() {
  const html = await (await fetch("./index.html", { cache: "reload" })).text();
  const region = await (await fetch(html.match(/region\.js\?v=\d+/)[0], { cache: "reload" })).text();
  const v = region.match(/data-\$\{id\}\.js\?v=(\d+)/)[1];
  const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1])
    .filter((u) => !u.startsWith("http") || u.startsWith("https://unpkg.com/"));
  return ["./", "./index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
    `data-oshima.js?v=${v}`, `data-shimanto.js?v=${v}`, ...refs];
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  if (DEV) return;
  e.waitUntil(shellFiles().then((files) => caches.open(SHELL).then((c) => c.addAll([...new Set(files)]))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("shell-") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

// ネットを先に見て、つながらない・遅すぎるときはしまってあるものを出す
async function networkFirst(req, wait) {
  const cache = await caches.open(SHELL);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, ng) => setTimeout(() => ng(new Error("slow")), wait)),
    ]);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: req.mode === "navigate" }) || await cache.match("./index.html");
    if (hit) return hit;
    throw err;
  }
}

// しまってあればそれを出す (?v が変われば別のファイルになるので古くならない)
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    await cache.put(req, res.clone());
    if (name === TILES) trimTiles(cache);
  }
  return res;
}

let trimming = false;
async function trimTiles(cache) {
  if (trimming) return;
  trimming = true;
  try {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - TILE_MAX; i++) await cache.delete(keys[i]); // 古い順に消す
  } finally { trimming = false; }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "cyberjapandata.gsi.go.jp") { e.respondWith(cacheFirst(req, TILES)); return; }
  if (DEV) return; // 手元ではふつうに読む
  if (req.mode === "navigate") { e.respondWith(networkFirst(req, 4000)); return; }
  if (url.origin === location.origin || url.hostname === "unpkg.com") e.respondWith(cacheFirst(req, SHELL));
});
