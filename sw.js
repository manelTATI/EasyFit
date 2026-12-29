// EasyFit service worker. It keeps the whole app on the phone, so it opens fast and works offline,
// and it opens the app when you tap a reminder.
// VERSION is made from the files below. After any change to them run: npm run stamp (npm test checks it).
const VERSION = '087712ebf8';
const CACHE = 'easyfit-' + VERSION;
// Pictures of the exercises: two for most of them, one for the others.
const EX = ['chest-press', 'chest-fly', 'wall-push-up', 'lat-pulldown', 'seated-row', 'supported-row', 'band-row', 'shoulder-press', 'rear-fly', 'band-rotation', 'biceps-curl', 'triceps-pushdown', 'leg-press', 'leg-extension', 'leg-curl', 'hip-abduction', 'glute-bridge', 'clamshell', 'seated-calf', 'calf-raise', 'pallof-press', 'dead-bug', 'bird-dog', 'incline-push-up', 'knee-push-up', 'chair-squat', 'step-up', 'side-leg-lift', 'standing-leg-lift', 'band-pull-apart', 'db-floor-press', 'db-row', 'db-curl', 'db-side-raise', 'db-goblet-squat', 'jumping-jacks', 'rowing'];
const ONE = ['bike', 'walk', 'elliptical', 'wall-sit', 'plank', 'march', 'run', 'incline-walk', 'stairs', 'neck-stretch', 'shoulder-stretch', 'chest-stretch', 'triceps-stretch', 'hip-stretch', 'hamstring-stretch', 'knee-hug', 'back-twist', 'cat-cow', 'child-pose', 'calf-stretch', 'quad-stretch'];
const FILES = ['./', 'app.css', 'plan.js', 'plus.js', 'timer.js', 'accounts.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  'img/body-front.webp', 'img/body-rest.webp', 'img/body-front-chest.webp', 'img/body-back-cut.webp']
  .concat(ONE.map((id) => 'img/ex/' + id + '-start.webp'), EX.flatMap((id) => ['img/ex/' + id + '-start.webp', 'img/ex/' + id + '-finish.webp']));

// The 3D person and the 3D muscles: 1.3 MB. The page asks for it when the app itself is ready (see the message below), so a slow connection does not wait for it.
const LATER = ['body3d.js', 'moves.js', 'coach3d.js', 'vendor/three-easyfit.js', 'vendor/person.bin', 'muscles3d.js', 'vendor/body.bin'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('easyfit-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('message', (event) => {
  if (event.data !== 'later') return;
  event.waitUntil(caches.open(CACHE).then(async (c) => { for (const f of LATER) if (!(await c.match(f))) await c.add(new Request(f, { cache: 'reload' })); }).catch(() => {}));
});
// Saved files first, then the network. The login and the coach (api/) always use the network.
self.addEventListener('fetch', (event) => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  event.respondWith(
    caches.open(CACHE).then(async (c) => {
      const home = req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
      return (await c.match(home ? './' : req, { ignoreSearch: true })) || fetch(req);
    }),
  );
});

// A reminder from the server, also when EasyFit is closed. It comes empty: the text is made here from the
// list of moments the page saved (savePushText in index.html). iPhone wants every push to show something.
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let title = 'EasyFit', body = 'You have a workout today. Time to get ready.';
    try {
      const s = await (await (await caches.open('push-data')).match('push.json')).json(), now = Date.now();
      // The moment this push belongs to: the newest one that has passed, 20 minutes ago at most.
      const m = s.list.filter((x) => Date.parse(x.at) <= now + 60000 && now - Date.parse(x.at) < 20 * 60000).pop();
      if (m) { title = 'EasyFit: ' + m.name; body = 'You have a workout today at ' + m.t + '.' + (m.early ? '' : ' Time to get ready.'); }
    } catch { /* no saved schedule: the short text is fine */ }
    await self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'easyfit-reminder', data: { url: './#today' } });
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './#today', self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of open) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client && client.url !== url) await client.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
