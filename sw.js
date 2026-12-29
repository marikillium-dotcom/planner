const C = 'shell-1', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('shell-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// open from the saved copy at once, and refresh that copy in the background for next time
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const net = caches.open(C).then(c => fetch(e.request).then(r => { if (r.ok) c.put(key, r.clone()); return r; }));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.open(C).then(c => c.match(key)).then(r => r || net));
});

// Pop-up reminders. The push itself is empty: the text is fetched from the site with this device's own key, which the app saved in 'plannerApp'.
const mine = () => new Promise(ok => { const r = indexedDB.open('plannerApp', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => ok(null);
  r.onsuccess = () => { try { const q = r.result.transaction('kv').objectStore('kv').get('push'); q.onsuccess = () => { ok(q.result || null); r.result.close(); }; q.onerror = () => ok(null); } catch (e) { ok(null); } }; });
self.addEventListener('push', e => e.waitUntil((async () => {
  const show = (t, b, k) => self.registration.showNotification(t, { body: b, tag: k, renotify: true, icon: 'icon-192.png', requireInteraction: k !== 'test' }); let L = null;
  try { const me = await mine(); for (let i = 0; i < 2 && !L; i++) try { const j = await (await fetch(me.site, { method: 'POST', body: JSON.stringify({ app: 1, fn: 'pushGet', args: [me.key] }) })).json(); if (j.ok) L = j.r; } catch (x) {} } catch (x) {}
  if (L && L.length) for (const m of L) await show(m.t, m.b, m.k); else if (!L || !(await self.registration.getNotifications()).length) await show('Planner reminder', 'Open the planner to see it.', 'planner');
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(c => { const w = c.find(x => x.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow('./'); })); });
