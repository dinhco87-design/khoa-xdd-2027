/**
 * =========================================================================
 * GÓI CẮM RỜI: MÀN HÌNH CHỜ KHỞI ĐỘNG & THANH BÁO TRẠNG THÁI MẠNG
 * (addon-splash.js — v1.1 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai
 * =========================================================================
 * Cập nhật v1.1 (đồng bộ hoàn toàn với offline.html mới):
 *  - Đưa LogoXDD.jpg vào khung huy hiệu nền trắng viền vàng sang trọng
 *    (tự dự phòng về logo.png?v=5 nếu chưa tải LogoXDD.jpg lên).
 *  - Bỏ dòng khẩu hiệu cũ & dòng "Năm công tác 2027 • Phiên bản nội bộ".
 *  - Thêm lời chúc "Chúc các đồng chí làm việc vui vẻ!".
 *  - Đổi chân trang thành "Thầy/ Cô cần hỗ trợ kỹ thuật liên hệ Zalo Nguyễn Đình Cơ".
 *  - Kiểm tra nhanh qua Console: kxPreviewSplash() | kxGetSplashVersion().
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.1';
    const SPLASH_ID = 'kx-splash-overlay';
    const NETBAR_ID = 'kx-net-status-bar';
    const STYLE_ID = 'addon-splash-css';
    const LOGO_PRIMARY = 'LogoXDD.jpg';
    const LOGO_FALLBACK = 'logo.png?v=5';

    const MIN_SHOW_MS = 850;
    const MAX_SHOW_MS = 2300;
    const FADE_MS = 380;

    let startedAt = Date.now();
    let splashHidden = false;
    let maxTimer = null;
    let cloudObserver = null;
    let onlineToastTimer = null;

    function ensureStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${SPLASH_ID} {
                position: fixed;
                inset: 0;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 28px 24px max(34px, env(safe-area-inset-bottom));
                color: #FFFFFF;
                text-align: center;
                background:
                    radial-gradient(circle at 50% 36%, rgba(220, 38, 38, 0.36) 0%, rgba(89, 5, 13, 0.14) 44%, rgba(30, 3, 8, 0) 72%),
                    linear-gradient(155deg, #071429 0%, #3E050E 46%, #1B040A 100%);
                opacity: 1;
                visibility: visible;
                transition: opacity ${FADE_MS}ms ease, visibility ${FADE_MS}ms ease;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            }
            #${SPLASH_ID}.is-hidden {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
            }

            .kx-sp-deco {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
                opacity: 0.72;
            }

            .kx-sp-core {
                position: relative;
                z-index: 2;
                display: flex;
                flex-direction: column;
                align-items: center;
                max-width: 340px;
                width: 100%;
                animation: kxPopIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
            }
            @keyframes kxPopIn {
                from { opacity: 0; transform: scale(0.92) translateY(10px); }
                to   { opacity: 1; transform: scale(1) translateY(0); }
            }

            /* Huy hiệu nền trắng viền vàng ôm trọn LogoXDD.jpg */
            .kx-sp-logo-wrap {
                width: 138px;
                height: 112px;
                border-radius: 26px;
                padding: 9px 11px;
                margin-bottom: 20px;
                background: #FFFFFF;
                border: 2.5px solid #E5C158;
                box-shadow:
                    0 0 0 5px rgba(255, 255, 255, 0.14),
                    0 0 42px rgba(220, 38, 38, 0.42),
                    0 14px 34px rgba(0, 0, 0, 0.52);
                display: flex;
                align-items: center;
                justify-content: center;
                overflow: hidden;
            }
            .kx-sp-logo-wrap img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                display: block;
            }

            .kx-sp-school {
                font-size: 12.5px;
                font-weight: 700;
                letter-spacing: 0.8px;
                text-transform: uppercase;
                color: #FDE68A;
                margin-bottom: 3px;
            }
            .kx-sp-title {
                font-size: 24px;
                font-weight: 900;
                letter-spacing: 0.55px;
                text-transform: uppercase;
                color: #FFFFFF;
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
                line-height: 1.18;
            }
            .kx-sp-wish {
                margin-top: 10px;
                padding: 5px 14px;
                border-radius: 999px;
                background: rgba(253, 230, 138, 0.12);
                border: 1px solid rgba(253, 230, 138, 0.35);
                color: #FEF08A;
                font-size: 12.5px;
                font-weight: 600;
                letter-spacing: 0.15px;
            }

            .kx-sp-bar {
                position: relative;
                width: 170px;
                height: 3.5px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.16);
                overflow: hidden;
                margin: 22px 0 11px;
            }
            .kx-sp-bar-fill {
                position: absolute;
                top: 0;
                left: 0;
                bottom: 0;
                width: 44%;
                border-radius: 999px;
                background: linear-gradient(90deg, #F59E0B, #FDE68A, #F43F5E);
                animation: kxSlideBar 1.15s ease-in-out infinite;
            }
            #${SPLASH_ID}.is-ready .kx-sp-bar-fill {
                left: 0;
                width: 100%;
                animation: none;
                transition: width 0.25s ease;
            }
            @keyframes kxSlideBar {
                0%   { left: -45%; width: 42%; }
                50%  { left: 32%;  width: 52%; }
                100% { left: 105%; width: 40%; }
            }

            .kx-sp-status {
                font-size: 12px;
                font-weight: 600;
                color: rgba(255, 255, 255, 0.84);
                min-height: 18px;
            }

            .kx-sp-foot {
                position: absolute;
                left: 16px;
                right: 16px;
                bottom: max(20px, env(safe-area-inset-bottom));
                z-index: 2;
                font-size: 11.5px;
                font-weight: 600;
                color: rgba(253, 230, 138, 0.82);
                line-height: 1.4;
            }

            /* ----- THANH TRẠNG THÁI MẤT MẠNG / CÓ MẠNG TRỞ LẠI ----- */
            #${NETBAR_ID} {
                position: fixed;
                left: 50%;
                bottom: max(72px, calc(env(safe-area-inset-bottom) + 66px));
                transform: translate(-50%, 16px);
                z-index: 9500;
                display: flex;
                align-items: center;
                gap: 10px;
                max-width: calc(100vw - 24px);
                padding: 9px 13px;
                border-radius: 999px;
                background: #1E293B;
                color: #FDE68A;
                border: 1.5px solid #F59E0B;
                box-shadow: 0 10px 26px rgba(15, 23, 42, 0.35);
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                font-size: 12px;
                font-weight: 700;
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.22s ease, transform 0.22s ease, background 0.2s ease, border-color 0.2s ease;
            }
            #${NETBAR_ID}.show {
                opacity: 1;
                pointer-events: auto;
                transform: translate(-50%, 0);
            }
            #${NETBAR_ID}.is-online {
                background: #065F46;
                border-color: #6EE7B7;
                color: #FFFFFF;
            }
            .kx-nb-btn {
                border: 1px solid rgba(255, 255, 255, 0.32);
                background: rgba(255, 255, 255, 0.12);
                color: #FFFFFF;
                border-radius: 999px;
                padding: 3.5px 10px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
            }
            .kx-nb-btn:hover { background: rgba(255, 255, 255, 0.24); }

            @media (min-width: 769px) {
                #${NETBAR_ID} { bottom: 20px; }
            }
            @media (prefers-reduced-motion: reduce) {
                .kx-sp-core, .kx-sp-bar-fill { animation: none !important; }
                #${SPLASH_ID}, #${NETBAR_ID} { transition: none !important; }
            }
            @media print {
                #${SPLASH_ID}, #${NETBAR_ID} { display: none !important; }
            }
        `;
        document.head.appendChild(style);
    }

    function buildSplashElement() {
        let el = document.getElementById(SPLASH_ID);
        if (el) return el;
        el = document.createElement('div');
        el.id = SPLASH_ID;
        el.className = 'no-print';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        el.innerHTML =
            '<svg class="kx-sp-deco" viewBox="0 0 420 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
                '<defs>' +
                    '<linearGradient id="kxRay" x1="0" y1="0" x2="1" y2="1">' +
                        '<stop offset="0%" stop-color="#FDE68A" stop-opacity="0"/>' +
                        '<stop offset="50%" stop-color="#FDE68A" stop-opacity="0.16"/>' +
                        '<stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>' +
                    '</linearGradient>' +
                '</defs>' +
                '<polygon points="-20,60 440,360 440,420 -20,120" fill="url(#kxRay)"/>' +
                '<polygon points="-20,500 440,720 440,760 -20,560" fill="url(#kxRay)"/>' +
            '</svg>' +
            '<div class="kx-sp-core">' +
                '<div class="kx-sp-logo-wrap">' +
                    '<img src="' + LOGO_PRIMARY + '" alt="Logo Khoa Xây dựng Đảng" ' +
                    'onerror="if(!this.dataset.fb){this.dataset.fb=\'1\';this.src=\'' + LOGO_FALLBACK + '\';}else{this.style.display=\'none\';}">' +
                '</div>' +
                '<div class="kx-sp-school">Trường Chính trị tỉnh Gia Lai</div>' +
                '<div class="kx-sp-title">Khoa Xây dựng Đảng</div>' +
                '<div class="kx-sp-wish">Chúc các đồng chí làm việc vui vẻ!</div>' +
                '<div class="kx-sp-bar"><div class="kx-sp-bar-fill"></div></div>' +
                '<div class="kx-sp-status" id="kx-sp-status-text">' +
                    (navigator.onLine ? 'Đang khởi tạo hệ thống...' : 'Ngoại tuyến — đang mở dữ liệu trên máy...') +
                '</div>' +
            '</div>' +
            '<div class="kx-sp-foot">Thầy/ Cô cần hỗ trợ kỹ thuật liên hệ Zalo Nguyễn Đình Cơ</div>';
        return el;
    }

    function setSplashStatus(text) {
        const el = document.getElementById('kx-sp-status-text');
        if (el) el.textContent = text;
    }

    function hideSplash(immediate) {
        if (splashHidden) return;
        const el = document.getElementById(SPLASH_ID);
        if (!el) return;

        const elapsed = Date.now() - startedAt;
        const waitMs = immediate ? 0 : Math.max(0, MIN_SHOW_MS - elapsed);

        clearTimeout(maxTimer);
        setTimeout(function () {
            if (splashHidden) return;
            splashHidden = true;
            el.classList.add('is-ready');
            setTimeout(function () {
                el.classList.add('is-hidden');
                setTimeout(function () {
                    if (el && el.parentNode) el.parentNode.removeChild(el);
                }, FADE_MS + 40);
            }, 140);
        }, waitMs);
    }

    function mountSplash(previewMode) {
        ensureStyles();
        if (!document.body) return;
        splashHidden = false;
        startedAt = Date.now();
        const existing = document.getElementById(SPLASH_ID);
        if (existing) existing.remove();
        const el = buildSplashElement();
        document.body.appendChild(el);

        clearTimeout(maxTimer);
        maxTimer = setTimeout(function () {
            hideSplash(false);
        }, previewMode ? 2200 : MAX_SHOW_MS);
    }

    function ensureNetBar() {
        let bar = document.getElementById(NETBAR_ID);
        if (bar) return bar;
        if (!document.body) return null;
        bar = document.createElement('div');
        bar.id = NETBAR_ID;
        bar.className = 'no-print';
        bar.innerHTML =
            '<span id="kx-nb-text">⚠ Mất kết nối mạng — đang xem dữ liệu trên máy</span>' +
            '<button type="button" class="kx-nb-btn" id="kx-nb-retry">Thử lại</button>';
        document.body.appendChild(bar);
        bar.querySelector('#kx-nb-retry').addEventListener('click', function () {
            if (!navigator.onLine) {
                const txt = document.getElementById('kx-nb-text');
                if (txt) txt.textContent = '⚠ Vẫn ngoại tuyến — kiểm tra Wi-Fi / 4G';
                return;
            }
            if (typeof window.manualCloudPull === 'function') {
                window.manualCloudPull();
            } else {
                window.location.reload();
            }
        });
        return bar;
    }

    function updateNetworkBanner(isBackOnlineEvent) {
        const bar = ensureNetBar();
        if (!bar) return;
        const txt = document.getElementById('kx-nb-text');
        const retryBtn = document.getElementById('kx-nb-retry');
        clearTimeout(onlineToastTimer);

        if (!navigator.onLine) {
            bar.classList.remove('is-online');
            bar.classList.add('show');
            if (txt) txt.textContent = '⚠ Mất kết nối mạng — đang dùng bản lưu trên máy';
            if (retryBtn) retryBtn.style.display = 'inline-block';
        } else if (isBackOnlineEvent) {
            bar.classList.add('is-online', 'show');
            if (txt) txt.textContent = '✓ Đã có mạng trở lại — đang đồng bộ dữ liệu...';
            if (retryBtn) retryBtn.style.display = 'none';
            if (typeof window.manualCloudPull === 'function') {
                try { window.manualCloudPull(); } catch (e) {}
            }
            onlineToastTimer = setTimeout(function () {
                bar.classList.remove('show');
            }, 3200);
        } else {
            bar.classList.remove('show');
        }
    }

    function watchCloudSyncForSplash() {
        if (typeof MutationObserver === 'undefined') return;
        const pill = document.getElementById('cloud-sync-pill');
        if (!pill || cloudObserver) return;
        cloudObserver = new MutationObserver(function () {
            if (pill.classList.contains('syncing')) {
                setSplashStatus('Đang đồng bộ dữ liệu Google Sheets...');
            } else if (pill.classList.contains('synced')) {
                setSplashStatus('Dữ liệu đã sẵn sàng');
                hideSplash(false);
            } else if (pill.classList.contains('error')) {
                setSplashStatus('Đang mở dữ liệu lưu trên máy...');
                hideSplash(false);
            }
        });
        cloudObserver.observe(pill, { attributes: true, attributeFilter: ['class'] });
    }

    function init() {
        if (document.body) {
            mountSplash(false);
            updateNetworkBanner(false);
            watchCloudSyncForSplash();
        } else {
            document.addEventListener('DOMContentLoaded', function () {
                mountSplash(false);
                updateNetworkBanner(false);
                watchCloudSyncForSplash();
            });
        }

        window.addEventListener('load', function () {
            watchCloudSyncForSplash();
            if (!navigator.onLine) {
                setSplashStatus('Ngoại tuyến — đang mở dữ liệu trên máy...');
                hideSplash(false);
            } else {
                const pill = document.getElementById('cloud-sync-pill');
                if (pill && pill.classList.contains('synced')) {
                    setSplashStatus('Dữ liệu đã sẵn sàng');
                    hideSplash(false);
                } else {
                    setSplashStatus('Đang kiểm tra kết nối & đồng bộ...');
                    setTimeout(function () { hideSplash(false); }, 600);
                }
            }
        });

        window.addEventListener('offline', function () { updateNetworkBanner(false); });
        window.addEventListener('online', function () { updateNetworkBanner(true); });

        window.kxGetSplashVersion = function () { return VERSION_TAG; };
        window.kxPreviewSplash = function () { mountSplash(true); };
    }

    try {
        init();
    } catch (err) {
        console.warn('[addon-splash.js] Lỗi khởi tạo:', err);
    }
})();