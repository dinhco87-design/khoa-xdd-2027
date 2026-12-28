/* Service Worker tối giản (Pass-through) — Đạt chuẩn cài đặt PWA Chrome
 * Không lưu cache cũ để luôn nhận bản mới và không can thiệp API Google Sheets.
 */
self.addEventListener('install', function () {
    self.skipWaiting();
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys()
            .then(function (keys) {
                return Promise.all(keys.map(function (k) { return caches.delete(k); }));
            })
            .then(function () {
                return self.clients.claim();
            })
    );
});

self.addEventListener('fetch', function (event) {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(req).catch(function () {
            return new Response(
                'Đang mất kết nối mạng. Vui lòng kiểm tra Wi-Fi/4G và tải lại trang.',
                { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
            );
        })
    );
});
