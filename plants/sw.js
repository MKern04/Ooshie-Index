// Leaflog service worker: offline cache, daily background check, and the
// "Watered it" notification button. Reads the same IndexedDB as the page.
const VERSION = "leaflog-v2.1";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon.svg"];

self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first so updates arrive; cache fallback so it works offline.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});

/* ---- IndexedDB (same layout as the page) ---- */
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("leaflog", 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv"); if (!d.objectStoreNames.contains("photos")) d.createObjectStore("photos"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function kv(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => { const tx = d.transaction("kv", mode); const q = fn(tx.objectStore("kv")); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); });
}
const get = k => kv("readonly", o => o.get(k));
const put = (k, v) => kv("readwrite", o => o.put(v, k));
const today = () => { const z = new Date(); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, "0")}-${String(z.getDate()).padStart(2, "0")}`; };
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

async function dailyCheck() {
  const raw = await get("schedule"); if (!raw) return;
  const s = JSON.parse(raw), t = today();
  if (!s.notify || (await get("lastNotified")) === t || new Date().getHours() < s.hour) return;
  const due = s.water.filter(w => w.due && w.due <= t);
  if (!due.length) return;
  await self.registration.showNotification(`💧 ${due.length} plant${due.length > 1 ? "s" : ""} need${due.length > 1 ? "" : "s"} water`, {
    body: due.slice(0, 5).map(w => `${w.name} — ${w.amount}`).join("\n") + (due.length > 5 ? `\n+${due.length - 5} more` : ""),
    tag: "leaflog-daily", icon: "icon.svg", badge: "icon.svg", data: { ids: due.map(w => w.id), date: t },
    actions: [{ action: "water", title: due.length > 1 ? "💧 Watered them" : "💧 Watered it" }, { action: "open", title: "Open" }],
  });
  await put("lastNotified", t);
}
self.addEventListener("periodicsync", e => { if (e.tag === "leaflog-daily") e.waitUntil(dailyCheck()); });

/* Log watering straight into the stored state, then tell open pages to reload. */
async function waterIds(ids) {
  const raw = await get("state"); if (!raw) return 0;
  const state = JSON.parse(raw), t = today(); let n = 0;
  const sched = JSON.parse((await get("schedule")) || '{"water":[]}');
  for (const id of ids) {
    const p = state.plants.find(x => x.id === id); if (!p) continue;
    if (p.log.some(l => l.type === "water" && l.date === t)) continue;
    const w = sched.water.find(x => x.id === id);
    p.tasks.water.last = t; p.tasks.water.snooze = "";
    p.log.unshift({ id: Math.random().toString(36).slice(2, 10), type: "water", date: t, note: "via notification", ml: w ? w.ml : undefined });
    if (w) w.due = addDays(t, w.every);
    n++;
  }
  await put("state", JSON.stringify(state));
  await put("schedule", JSON.stringify(sched));
  const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  cs.forEach(c => c.postMessage({ type: "changed" }));
  if ("BroadcastChannel" in self) new BroadcastChannel("leaflog").postMessage({ type: "changed" });
  return n;
}
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const ids = (e.notification.data && e.notification.data.ids) || [];
  if (e.action === "water") {
    e.waitUntil(waterIds(ids).then(n => n && self.registration.showNotification("🌱 Logged", { body: `Watering logged for ${n} plant${n > 1 ? "s" : ""}.`, tag: "leaflog-done", icon: "icon.svg", silent: true })));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow("./#today")));
});
// Lets the page (and tests) trigger the same paths.
self.addEventListener("message", e => {
  if (e.data && e.data.type === "water-ids") e.waitUntil(waterIds(e.data.ids).then(n => e.source && e.source.postMessage({ type: "watered", n })));
  if (e.data && e.data.type === "daily-check") e.waitUntil(dailyCheck());
});
