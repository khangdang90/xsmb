// Có mạng thì lấy bản mới, mất mạng hoặc mạng chậm quá 3 giây thì dùng bản đã lưu. Sửa app thì tăng số ở VERSION.
// Mở app thì tải cả bộ file cùng lúc rồi mới lưu, để index.html và thongke.js luôn cùng một bản.
const VERSION = 'xsmb-v20';
const FILES = ['./', './index.html', './thongke.js', './manifest.webmanifest', './icon.svg', './icon-180.png'];
const CO = new Set(FILES.map(f => new URL(f, location).pathname));
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Chỉ xóa bản cũ của app này: các app khác cùng địa chỉ github.io dùng chung kho lưu
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('xsmb-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function taiBo() { // lưu lại mỗi lần có mạng, phòng khi kho lưu bị app khác dọn mất
  const ds = await Promise.all(FILES.map(f => fetch(f, { cache: 'no-cache' })));
  if (ds.some(r => !r.ok)) throw new Error('thiếu file');
  const kho = await caches.open(VERSION), trang = ds[1].clone();
  await Promise.all(ds.map((r, i) => kho.put(FILES[i], r)));
  return trang;
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !CO.has(url.pathname)) return;
  const daLuu = () => caches.match(e.request, { cacheName: VERSION, ignoreSearch: true });
  if (e.request.mode !== 'navigate') return e.respondWith(daLuu().then(r => r || fetch(e.request)));
  const mang = taiBo();
  e.waitUntil(mang.catch(() => {}));
  const cham = new Promise(r => setTimeout(r, 3000)).then(daLuu).then(c => c || mang);
  e.respondWith(Promise.race([mang, cham]).catch(async () => (await daLuu()) || fetch(e.request)));
});
