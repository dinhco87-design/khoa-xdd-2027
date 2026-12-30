/**
 * =========================================================================
 * GÓI CẮM RỜI: MÀN HÌNH CHỜ KHỞI ĐỘNG ĐỒNG BỘ 100% VỚI OFFLINE.HTML
 * (addon-splash.js — v2.0 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai
 * =========================================================================
 * Cập nhật v2.0:
 *  - Bố cục đồng nhất 100% với offline.html (1/3 bìa đỏ đô - 2/3 thẻ trắng).
 *  - Logo góc trên trái XÓA NỀN, phóng lớn & cân đối (ưu tiên logo.png?v=5,
 *    tự lọc nền trắng ngoài bằng canvas nếu ảnh gốc còn nền trắng).
 *  - Phông chữ "Dancing Script" chuẩn dấu tiếng Việt cho lời chúc
 *    "Chúc các đồng chí làm việc vui vẻ!" (dự phòng Georgia italic).
 *  - Vòng tròn ảnh đại diện cá nhân chính giữa (dùng chung ảnh đã lưu
 *    với offline.html & hiển thị "Xin chào, [Tên GV]").
 *  - Kiểm tra nhanh qua Console: kxPreviewSplash() | kxGetSplashVersion().
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '2.0';
    const SPLASH_ID = 'kx-splash-overlay';
    const NETBAR_ID = 'kx-net-status-bar';
    const STYLE_ID = 'addon-splash-css';
    const FONT_ID = 'kx-splash-font-dancing';
    const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&display=swap';
    const LOGO_PRIMARY = 'logo.png?v=5';
    const LOGO_FALLBACK = 'LogoXDD.jpg';
    const AVATAR_STORAGE_PREFIX = 'KHOA_XDD_LOCAL_AVATAR_V1_';

    const MIN_SHOW_MS = 950;
    const MAX_SHOW_MS = 2400;
    const FADE_MS = 380;

    let startedAt = Date.now();
    let splashHidden = false;
    let maxTimer = null;
    let cloudObserver = null;
    let onlineToastTimer = null;

    function ensureFont() {
        if (!document.head || document.getElementById(FONT_ID)) return;
        const link = document.createElement('link');
        link.id = FONT_ID;
        link.rel = 'stylesheet';
        link.href = FONT_HREF;
        document.head.appendChild(link);
    }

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
                min-height: 100vh;
                min-height: 100dvh;
                background: #26040C;
                color: #0F172A;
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

            /* ----- 1/3 TRÊN: BÌA ĐỎ ĐÔ ----- */
            .kx-hero {
                position: relative;
                flex: 0 0 auto;
                min-height: 35vh;
                padding: max(14px, env(safe-area-inset-top)) 16px 84px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: flex-start;
                text-align: center;
                color: #FFFFFF;
                overflow: hidden;
                background:
                    radial-gradient(circle at 50% 18%, rgba(220, 38, 38, 0.42) 0%, rgba(110, 10, 22, 0) 58%),
                    radial-gradient(circle at 88% 12%, rgba(229, 193, 88, 0.24) 0%, rgba(229, 193, 88, 0) 40%),
                    linear-gradient(142deg, #071429 0%, #3E050E 36%, #6E0A16 74%, #2B050C 100%);
            }
            .kx-hero-deco {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
            }
            .kx-topbar {
                position: relative;
                z-index: 3;
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                margin-bottom: 6px;
            }
            .kx-logo-left {
                width: 68px;
                height: 60px;
                background: transparent;
                border: none;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .kx-logo-left img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                display: block;
                filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.52));
            }
            .kx-status-pill {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 4.5px 10px;
                border-radius: 999px;
                background: rgba(5, 150, 105, 0.85);
                border: 1px solid #6EE7B7;
                font-size: 11px;
                font-weight: 700;
                color: #FFFFFF;
                white-space: nowrap;
            }
            .kx-status-pill.is-offline {
                background: rgba(15, 23, 42, 0.56);
                border-color: rgba(255, 255, 255, 0.22);
                color: #FDE68A;
            }
            .kx-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #FFFFFF;
            }
            .kx-status-pill.is-offline .kx-dot { background: #FBBF24; }

            .kx-hero-content {
                position: relative;
                z-index: 2;
                max-width: 420px;
            }
            .kx-school {
                font-size: 12px;
                font-weight: 700;
                letter-spacing: 0.8px;
                text-transform: uppercase;
                color: #FDE68A;
                margin-bottom: 3px;
            }
            .kx-title {
                font-size: clamp(22px, 6vw, 28px);
                font-weight: 900;
                letter-spacing: 0.5px;
                text-transform: uppercase;
                line-height: 1.15;
                color: #FFFFFF;
                text-shadow: 0 3px 12px rgba(0, 0, 0, 0.45);
            }
            .kx-divider {
                width: 60px;
                height: 2px;
                border-radius: 99px;
                background: linear-gradient(90deg, transparent, #E5C158, transparent);
                margin: 7px auto 9px;
            }
            .kx-wish {
                display: inline-block;
                padding: 4px 18px;
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.30);
                border: 1px solid rgba(253, 230, 138, 0.38);
                font-family: "Dancing Script", Georgia, "Times New Roman", serif;
                font-style: italic;
                font-size: clamp(19px, 5vw, 23px);
                font-weight: 700;
                letter-spacing: 0.2px;
                line-height: 1.35;
                color: #FDE68A;
                text-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
            }

            /* ----- 2/3 DƯỚI: THẺ TRẮNG BO TRÒN ----- */
            .kx-sheet {
                position: relative;
                z-index: 4;
                flex: 1 1 65%;
                margin-top: -22px;
                background: #FFFFFF;
                border-radius: 28px 28px 0 0;
                padding: 0 18px max(22px, env(safe-area-inset-bottom));
                box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.25);
                display: flex;
                flex-direction: column;
                align-items: center;
                text-align: center;
            }
            .kx-sheet-inner {
                width: 100%;
                max-width: 400px;
                display: flex;
                flex-direction: column;
                align-items: center;
                flex: 1 1 auto;
            }
            .kx-avatar {
                width: 88px;
                height: 88px;
                margin-top: -44px;
                margin-bottom: 12px;
                border-radius: 50%;
                background: #FFE4E6;
                border: 3px solid #FFFFFF;
                box-shadow: 0 0 0 2px #FECDD3, 0 10px 24px rgba(43, 6, 16, 0.22);
                color: #E11D48;
                display: flex;
                align-items: center;
                justify-content: center;
                overflow: hidden;
            }
            .kx-avatar.has-photo {
                box-shadow: 0 0 0 2px #E5C158, 0 10px 24px rgba(43, 6, 16, 0.26);
            }
            .kx-avatar svg { width: 44px; height: 44px; }
            .kx-avatar img { width: 100%; height: 100%; object-fit: cover; object-position: center top; display: block; }

            .kx-greeting {
                font-size: 19px;
                font-weight: 800;
                color: #0F172A;
                margin-bottom: 18px;
            }

            .kx-bar {
                position: relative;
                width: 210px;
                height: 4.5px;
                border-radius: 999px;
                background: #E2E8F0;
                overflow: hidden;
                margin: 4px 0 12px;
            }
            .kx-bar-fill {
                position: absolute;
                top: 0;
                left: 0;
                bottom: 0;
                width: 44%;
                border-radius: 999px;
                background: linear-gradient(90deg, #991B1B, #E11D48, #F59E0B);
                animation: kxSlideBar 1.15s ease-in-out infinite;
            }
            #${SPLASH_ID}.is-ready .kx-bar-fill {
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

            .kx-status-text {
                font-size: 13px;
                font-weight: 600;
                color: #475569;
                min-height: 20px;
            }

            .kx-foot {
                width: 100%;
                margin-top: auto;
                padding-top: 14px;
                border-top: 1px dashed #E2E8F0;
                font-size: 12px;
                font-weight: 600;
                color: #475569;
            }
            .kx-foot strong { color: #9F1239; font-weight: 800; }

            /* ----- THANH BÁO TRẠNG THÁI MẠNG NỔI ----- */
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
                font-size: 12px;
                font-weight: 700;
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.22s ease, transform 0.22s ease;
            }
            #${NETBAR_ID}.show { opacity: 1; pointer-events: auto; transform: translate(-50%, 0); }
            #${NETBAR_ID}.is-online { background: #065F46; border-color: #6EE7B7; color: #FFFFFF; }
            .kx-nb-btn {
                border: 1px solid rgba(255, 255, 255, 0.32);
                background: rgba(255, 255, 255, 0.12);
                color: #FFFFFF;
                border-radius: 999px;
                padding: 3.5px 10px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
            }
            @media (min-width: 640px) {
                #${SPLASH_ID} {
                    align-items: center;
                    justify-content: center;
                    padding: 24px;
                    background: linear-gradient(135deg, #071429 0%, #3E050E 52%, #19040A 100%);
                }
                .kx-hero { width: min(460px, 100%); border-radius: 26px 26px 0 0; min-height: 210px; }
                .kx-sheet { width: min(460px, 100%); flex: 0 0 auto; border-radius: 28px 28px 26px 26px; padding-bottom: 22px; min-height: 310px; }
                #${NETBAR_ID} { bottom: 20px; }
            }
            @media print { #${SPLASH_ID}, #${NETBAR_ID} { display: none !important; } }
        `;
        document.head.appendChild(style);
    }

    function readUserProfile() {
        let uid = 'DEFAULT';
        let name = '';
        let avatar = '';
        try {
            const lastUid = localStorage.getItem('KHOA_XDD_LOCAL_USER_ID_V1') || '';
            if (lastUid) uid = lastUid;
            const rawState = localStorage.getItem('KHOA_XDD_GIALAI_2027_OFFICIAL_V1') || '';
            if (lastUid && rawState) {
                const parsed = JSON.parse(rawState);
                if (parsed && Array.isArray(parsed.lecturers)) {
                    const found = parsed.lecturers.find(function (l) { return l && l.id === lastUid; });
                    if (found && found.name) name = found.name;
                }
            }
            avatar = localStorage.getItem(AVATAR_STORAGE_PREFIX + uid) || '';
        } catch (e) {}
        return { uid: uid, name: name, avatar: avatar };
    }

    function stripWhiteBackground(imgEl) {
        if (!imgEl) return;
        const run = function () {
            if (!imgEl.naturalWidth || !imgEl.naturalHeight || imgEl.dataset.stripped) return;
            try {
                const cv = document.createElement('canvas');
                const w = Math.min(256, imgEl.naturalWidth);
                const h = Math.max(1, Math.round((imgEl.naturalHeight * w) / imgEl.naturalWidth));
                cv.width = w; cv.height = h;
                const ctx = cv.getContext('2d');
                ctx.drawImage(imgEl, 0, 0, w, h);
                const idata = ctx.getImageData(0, 0, w, h);
                const d = idata.data;
                const isWhite = function (p) {
                    const o = p * 4;
                    return d[o + 3] > 100 && d[o] >= 232 && d[o + 1] >= 232 && d[o + 2] >= 232;
                };
                if (!isWhite(0) && !isWhite(w - 1) && !isWhite((h - 1) * w)) return;
                const seen = new Uint8Array(w * h);
                const q = [];
                const push = function (x, y) {
                    if (x < 0 || x >= w || y < 0 || y >= h) return;
                    const p = y * w + x;
                    if (!seen[p] && isWhite(p)) { seen[p] = 1; q.push(p); }
                };
                for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
                for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
                let head = 0;
                while (head < q.length) {
                    const p = q[head++];
                    d[p * 4 + 3] = 0;
                    const x = p % w, y = (p - x) / w;
                    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
                }
                ctx.putImageData(idata, 0, 0);
                imgEl.dataset.stripped = '1';
                imgEl.src = cv.toDataURL('image/png');
            } catch (e) {}
        };
        if (imgEl.complete) run();
        imgEl.addEventListener('load', run);
    }

    function buildSplashElement() {
        const profile = readUserProfile();
        const isOnline = navigator.onLine;
        const el = document.createElement('div');
        el.id = SPLASH_ID;
        el.className = 'no-print';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');

        const avatarInner = profile.avatar
            ? '<img src="' + profile.avatar + '" alt="Ảnh đại diện">'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.6"></circle><path d="M5.2 19.6c0-3.3 3.05-5.6 6.8-5.6s6.8 2.3 6.8 5.6"></path></svg>';

        el.innerHTML =
            '<header class="kx-hero">' +
                '<svg class="kx-hero-deco" viewBox="0 0 460 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
                    '<defs>' +
                        '<linearGradient id="kxRayGold" x1="0" y1="0" x2="1" y2="1">' +
                            '<stop offset="0%" stop-color="#FDE68A" stop-opacity="0"/>' +
                            '<stop offset="50%" stop-color="#FDE68A" stop-opacity="0.22"/>' +
                            '<stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>' +
                        '</linearGradient>' +
                    '</defs>' +
                    '<polygon points="-20,0 160,200 108,200 -20,58" fill="url(#kxRayGold)"/>' +
                '</svg>' +
                '<div class="kx-topbar">' +
                    '<div class="kx-logo-left">' +
                        '<img id="kx-sp-logo-img" src="' + LOGO_PRIMARY + '" alt="Logo Khoa Xây dựng Đảng" ' +
                        'onerror="if(!this.dataset.fb){this.dataset.fb=\'1\';this.src=\'' + LOGO_FALLBACK + '\';}else{this.style.display=\'none\';}">' +
                    '</div>' +
                    '<div class="kx-status-pill ' + (isOnline ? '' : 'is-offline') + '">' +
                        '<span class="kx-dot"></span>' +
                        '<span>' + (isOnline ? 'Đang kết nối' : 'Ngoại tuyến') + '</span>' +
                    '</div>' +
                '</div>' +
                '<div class="kx-hero-content">' +
                    '<div class="kx-school">Trường Chính trị tỉnh Gia Lai</div>' +
                    '<div class="kx-title">Khoa Xây dựng Đảng</div>' +
                    '<div class="kx-divider"></div>' +
                    '<div class="kx-wish">Chúc các đồng chí làm việc vui vẻ!</div>' +
                '</div>' +
            '</header>' +
            '<main class="kx-sheet">' +
                '<div class="kx-sheet-inner">' +
                    '<div class="kx-avatar ' + (profile.avatar ? 'has-photo' : '') + '">' + avatarInner + '</div>' +
                    '<div class="kx-greeting">' + (profile.name ? ('Xin chào, ' + profile.name) : 'Xin chào') + '</div>' +
                    '<div class="kx-bar"><div class="kx-bar-fill"></div></div>' +
                    '<div class="kx-status-text" id="kx-sp-status-text">' +
                        (isOnline ? 'Đang kiểm tra kết nối &amp; đồng bộ...' : 'Ngoại tuyến — vui lòng kiểm tra mạng...') +
                    '</div>' +
                    '<div class="kx-foot">Thầy/ Cô cần hỗ trợ kỹ thuật liên hệ <strong>Zalo Nguyễn Đình Cơ</strong></div>' +
                '</div>' +
            '</main>';

        setTimeout(function () {
            stripWhiteBackground(document.getElementById('kx-sp-logo-img'));
        }, 0);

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
        ensureFont();
        ensureStyles();
        if (!document.body) return;
        splashHidden = false;
        startedAt = Date.now();
        const existing = document.getElementById(SPLASH_ID);
        if (existing) existing.remove();
        document.body.appendChild(buildSplashElement());

        clearTimeout(maxTimer);
        maxTimer = setTimeout(function () {
            hideSplash(false);
        }, previewMode ? 2300 : MAX_SHOW_MS);
    }

    function ensureNetBar() {
        let bar = document.getElementById(NETBAR_ID);
        if (bar) return bar;
        if (!document.body) return null;
        bar = document.createElement('div');
        bar.id = NETBAR_ID;
        bar.className = 'no-print';
        bar.innerHTML =
            '<span id="kx-nb-text">⚠ Mất kết nối mạng</span>' +
            '<button type="button" class="kx-nb-btn" id="kx-nb-retry">Thử lại</button>';
        document.body.appendChild(bar);
        bar.querySelector('#kx-nb-retry').addEventListener('click', function () {
            if (!navigator.onLine) {
                const txt = document.getElementById('kx-nb-text');
                if (txt) txt.textContent = '⚠ Vẫn ngoại tuyến — kiểm tra Wi-Fi / 4G';
                return;
            }
            if (typeof window.manualCloudPull === 'function') window.manualCloudPull();
            else window.location.reload();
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
            if (txt) txt.textContent = '⚠ Mất kết nối mạng — kiểm tra Wi-Fi / 4G';
            if (retryBtn) retryBtn.style.display = 'inline-block';
        } else if (isBackOnlineEvent) {
            bar.classList.add('is-online', 'show');
            if (txt) txt.textContent = '✓ Đã có mạng trở lại — đang đồng bộ dữ liệu...';
            if (retryBtn) retryBtn.style.display = 'none';
            if (typeof window.manualCloudPull === 'function') {
                try { window.manualCloudPull(); } catch (e) {}
            }
            onlineToastTimer = setTimeout(function () { bar.classList.remove('show'); }, 3200);
        } else {
            bar.classList.remove('show');
        }
    }

    function watchCloudSyncForSplash() {
        if (typeof MutationObserver === 'undefined') return;
        const pill = document.getElementById('cloud-sync-pill');
        if (!pill || cloudObserver) return;
        cloudObserver = new MutationObserver(function () {
            if (pill.classList.contains('syncing')) setSplashStatus('Đang đồng bộ dữ liệu Google Sheets...');
            else if (pill.classList.contains('synced')) { setSplashStatus('Dữ liệu đã sẵn sàng'); hideSplash(false); }
            else if (pill.classList.contains('error')) { setSplashStatus('Đang mở dữ liệu lưu trên máy...'); hideSplash(false); }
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
                setSplashStatus('Ngoại tuyến — vui lòng kiểm tra mạng...');
                hideSplash(false);
            } else {
                const pill = document.getElementById('cloud-sync-pill');
                if (pill && pill.classList.contains('synced')) {
                    setSplashStatus('Dữ liệu đã sẵn sàng');
                    hideSplash(false);
                } else {
                    setSplashStatus('Đang kiểm tra kết nối & đồng bộ...');
                    setTimeout(function () { hideSplash(false); }, 650);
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