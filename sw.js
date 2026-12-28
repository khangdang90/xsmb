// Có mạng thì lấy bản mới, mất mạng hoặc mạng chậm quá 3 giây thì dùng bản đã lưu. Sửa app thì tăng số ở VERSION.
const VERSION = 'xsmb-v10';
const FILES = ['./', './index.html', './thongke.js', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Chỉ xóa bản cũ của app này: các app khác cùng địa chỉ github.io dùng chung kho lưu
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('xsmb-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const daLuu = () => caches.match(e.request, { cacheName: VERSION, ignoreSearch: true });
  const mang = fetch(e.request).then(async r => {
    if (!r.ok) return (await daLuu()) || r;
    const ban = r.clone(); // lưu lại mỗi lần có mạng, phòng khi kho lưu bị app khác dọn mất
    e.waitUntil(caches.open(VERSION).then(c => c.put(e.request, ban)));
    return r;
  });
  const cham = new Promise(r => setTimeout(r, 3000)).then(daLuu).then(c => c || mang);
  e.respondWith(Promise.race([mang, cham]).catch(daLuu));
});
