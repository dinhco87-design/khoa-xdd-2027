/* =========================================================================
 * SERVICE WORKER (sw.js — v2.1 Smart Offline & Branded Fallback)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai
 * =========================================================================
 * Cập nhật v2.1:
 *  - Tăng tên cache lên 'khoa-xdd-shell-v3' để tự thay thế offline.html cũ.
 *  - Đệm sẵn './LogoXDD.jpg' để màn hình chờ & ngoại tuyến hiện đúng logo
 *    ngay cả khi điện thoại bật Chế độ máy bay.
 *  - Luôn ưu tiên bản mới từ GitHub (Network-First) & KHÔNG đệm Google Sheets.
 * =========================================================================
 */
'use strict';

const CACHE_NAME = 'khoa-xdd-shell-v3';
const NAV_TIMEOUT_MS = 6000;

const CORE_ASSETS = [
    './offline.html',
    './LogoXDD.jpg',
    './manifest.json?v=2',
    './logo.png?v=5',
    './icon-192.png?v=5',
    './icon-512.png?v=5'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function (cache) {
                return Promise.all(
                    CORE_ASSETS.map(function (assetUrl) {
                        return cache.add(assetUrl).catch(function () {
                            return null;
                        });
                    })
                );
            })
            .then(function () {
                return self.skipWaiting();
            })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys()
            .then(function (keys) {
                return Promise.all(
                    keys.map(function (k) {
                        if (k !== CACHE_NAME) {
                            return caches.delete(k);
                        }
                        return null;
                    })
                );
            })
            .then(function () {
                return self.clients.claim();
            })
    );
});

function fetchWithTimeout(request, timeoutMs) {
    if (typeof AbortController === 'undefined') {
        return fetch(request);
    }
    const controller = new AbortController();
    const timer = setTimeout(function () {
        controller.abort();
    }, timeoutMs);

    return fetch(request, { signal: controller.signal }).finally(function () {
        clearTimeout(timer);
    });
}

self.addEventListener('fetch', function (event) {
    const req = event.request;
    if (req.method !== 'GET') return;

    let url;
    try {
        url = new URL(req.url);
    } catch (e) {
        return;
    }

    if (url.origin !== self.location.origin) return;
    if (url.searchParams.has('ping')) return;

    // 1. Điều hướng mở trang chính
    if (req.mode === 'navigate') {
        event.respondWith(
            fetchWithTimeout(req, NAV_TIMEOUT_MS)
                .then(function (res) {
                    if (res && res.status === 200 && res.type === 'basic') {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then(function (cache) {
                            cache.put('./index.html', copy).catch(function () {});
                        });
                    }
                    return res;
                })
                .catch(function () {
                    return caches.match(req)
                        .then(function (cached) {
                            if (cached) return cached;
                            return caches.match('./index.html');
                        })
                        .then(function (cachedIndex) {
                            if (cachedIndex) return cachedIndex;
                            return caches.match('./offline.html');
                        })
                        .then(function (fallback) {
                            if (fallback) return fallback;
                            return new Response(
                                '<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><title>Ngoại tuyến</title><body style="font-family:sans-serif;text-align:center;padding:40px;background:#26040C;color:#fff;"><h2>Không có kết nối mạng</h2><p>Thầy/ Cô cần hỗ trợ kỹ thuật liên hệ Zalo Nguyễn Đình Cơ.</p></body></html>',
                                { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                            );
                        });
                })
        );
        return;
    }

    // 2. Tài nguyên tĩnh cùng tên miền (Network-First)
    event.respondWith(
        fetch(req)
            .then(function (res) {
                if (res && res.status === 200 && res.type === 'basic') {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then(function (cache) {
                        cache.put(req, copy).catch(function () {});
                    });
                }
                return res;
            })
            .catch(function () {
                return caches.match(req).then(function (cached) {
                    if (cached) return cached;
                    if (req.destination === 'document') {
                        return caches.match('./offline.html');
                    }
                    return new Response('', { status: 504, statusText: 'Offline' });
                });
            })
    );
});