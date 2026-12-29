/* K·Ace: giữ sẵn trang để cài được lên máy và mở được khi mất mạng.
   Có mạng thì luôn lấy bản mới nhất trước, nên cả nhóm mở lại là cùng một phiên bản.
   Chỉ phụ trách thư mục của trang này, không đụng tới trang khác cùng địa chỉ github.io. */
const KEEP = 'kace-1.1.0-00fb5449';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const LIBS = /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|www\.gstatic\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;      // thư viện ghim phiên bản và phông chữ

self.addEventListener('install', e => e.waitUntil(
  caches.open(KEEP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('kace-') && k !== KEEP).map(k => caches.delete(k)))).then(() => self.clients.claim())));

/* Trang: hỏi máy chủ trước. Mất mạng hoặc quá 4 giây thì mở bản đã giữ, còn bản mới vẫn tải tiếp để dùng cho lần sau. */
async function page(e) {
  const box = await caches.open(KEEP);
  const fresh = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(async r => { if (r.ok) await box.put('./', r.clone()); return r; });
  e.waitUntil(fresh.catch(() => {}));
  try { return await Promise.race([fresh, new Promise((_, no) => setTimeout(() => no(new Error('chậm')), 4000))]); }
  catch (err) { return (await box.match('./')) || fresh; }
}
/* Thư viện, phông chữ, icon: có sẵn thì dùng luôn. */
async function asset(request) {
  const box = await caches.open(KEEP), hit = await box.match(request);
  if (hit) return hit;
  const r = await fetch(request);
  if (r.ok) box.put(request, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') e.respondWith(page(e));
  else if (r.url.startsWith(self.registration.scope) || LIBS.test(r.url)) e.respondWith(asset(r));
});
