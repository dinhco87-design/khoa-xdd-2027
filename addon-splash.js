/**
 * =========================================================================
 * GÓI CẮM RỜI: MÀN HÌNH CHỜ KHỞI ĐỘNG & THANH BÁO TRẠNG THÁI MẠNG
 * (addon-splash.js — v2.1 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai
 * =========================================================================
 * Cập nhật v2.1:
 *  - Giữ NGUYÊN BẢN ảnh logo.png?v=5 đã xóa nền chuẩn (không lọc canvas
 *    để bảo toàn phần màu trắng của biểu tượng cuốn sách).
 *  - Kéo nhẹ thời gian chờ tối thiểu (MIN_SHOW_MS = 2350ms, tối đa 3600ms)
 *    để dòng chữ "Chúc các đồng chí làm việc vui vẻ!" chạy trọn hiệu ứng
 *    hiện dần + lướt ánh sáng vàng kim (shimmer) thật đẹp mắt trước khi vào App.
 *  - (v2.2) Khôi phục tự xóa nền trắng CHỈ KHI rơi về ảnh dự phòng LogoXDD.jpg
 *    (bảo toàn 100% ảnh logo.png?v=5 đã xóa nền chuẩn của Khoa).
 *  - (v2.3) Ưu tiên dùng CHUNG đúng ảnh logo của Banner chính (#brand-logo-box img
 *    hoặc state.logoUrl lưu cục bộ trong localStorage).
 *  - Kiểm tra nhanh qua Console: kxPreviewSplash() | kxGetSplashVersion().
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '2.3';
    const SPLASH_ID = 'kx-splash-overlay';
    const NETBAR_ID = 'kx-net-status-bar';
    const STYLE_ID = 'addon-splash-css';
    const AVATAR_STORAGE_PREFIX = 'KHOA_XDD_LOCAL_AVATAR_V1_';

    const MIN_SHOW_MS = 2350;
    const MAX_SHOW_MS = 3600;
    const FADE_MS = 420;

    let startedAt = Date.now();
    let splashHidden = false;
    let maxTimer = null;
    let cloudObserver = null;
    let onlineToastTimer = null;

    function ensureWishFont() {
        if (!document.head || document.getElementById('kx-wish-font')) return;
        const link = document.createElement('link');
        link.id = 'kx-wish-font';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&display=swap';
        document.head.appendChild(link);
    }

    function ensureStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        ensureWishFont();
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${SPLASH_ID} {
                position: fixed;
                inset: 0;
                z-index: 99999;
                display: flex;
                flex-direction: column;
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

            .kx-sp-hero {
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
            .kx-sp-deco {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
            }

            .kx-sp-topbar {
                position: relative;
                z-index: 3;
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 10px;
            }
            .kx-sp-logo {
                width: 78px;
                height: 62px;
                display: flex;
                align-items: center;
                justify-content: flex-start;
            }
            .kx-sp-logo img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                display: block;
                filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45));
            }
            .kx-sp-pill {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 4.5px 11px;
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.56);
                border: 1px solid rgba(255, 255, 255, 0.22);
                font-size: 11px;
                font-weight: 700;
                color: #FDE68A;
            }
            .kx-sp-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #34D399;
                box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.26);
                animation: kxPulse 1.4s ease-in-out infinite;
            }
            @keyframes kxPulse {
                0%, 100% { transform: scale(1); opacity: 1; }
                50% { transform: scale(0.8); opacity: 0.6; }
            }

            .kx-sp-hero-content {
                position: relative;
                z-index: 2;
                max-width: 420px;
            }
            .kx-sp-school {
                font-size: 12px;
                font-weight: 700;
                letter-spacing: 0.8px;
                text-transform: uppercase;
                color: #FDE68A;
                margin-bottom: 3px;
            }
            .kx-sp-title {
                font-size: clamp(22px, 6vw, 28px);
                font-weight: 900;
                letter-spacing: 0.5px;
                text-transform: uppercase;
                line-height: 1.15;
                color: #FFFFFF;
                text-shadow: 0 3px 12px rgba(0, 0, 0, 0.45);
            }
            .kx-sp-divider {
                width: 64px;
                height: 2px;
                border-radius: 99px;
                background: linear-gradient(90deg, transparent, #E5C158, transparent);
                margin: 8px auto 10px;
            }

            /* === HIỆU ỨNG ĐỘNG CHẠY QUA CHO DÒNG CHỮ THƯ PHÁP === */
            .kx-sp-wish {
                position: relative;
                display: inline-block;
                padding: 4px 18px;
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.34);
                border: 1px solid rgba(253, 230, 138, 0.42);
                overflow: hidden;
                animation: kxWishFadeIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both;
            }
            .kx-sp-wish-text {
                display: inline-block;
                font-family: "Dancing Script", Georgia, "Times New Roman", serif;
                font-size: clamp(19px, 5vw, 23px);
                font-weight: 700;
                letter-spacing: 0.3px;
                background: linear-gradient(
                    110deg,
                    #FDE68A 0%,
                    #FDE68A 36%,
                    #FFFFFF 50%,
                    #FEF08A 58%,
                    #FDE68A 68%,
                    #FDE68A 100%
                );
                background-size: 240% 100%;
                background-position: 180% center;
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.45));
                animation: kxWishShimmer 2.0s ease-in-out 0.35s 1 forwards;
            }
            .kx-sp-wish::after {
                content: "";
                position: absolute;
                top: 0;
                left: -65%;
                width: 45%;
                height: 100%;
                background: linear-gradient(
                    105deg,
                    rgba(255, 255, 255, 0) 0%,
                    rgba(255, 250, 205, 0.35) 50%,
                    rgba(255, 255, 255, 0) 100%
                );
                transform: skewX(-20deg);
                animation: kxPillSweep 2.0s ease-in-out 0.35s 1 forwards;
                pointer-events: none;
            }
            @keyframes kxWishFadeIn {
                from { opacity: 0; transform: translateY(8px) scale(0.96); }
                to   { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes kxWishShimmer {
                0%   { background-position: 180% center; }
                100% { background-position: -60% center; }
            }
            @keyframes kxPillSweep {
                0%   { left: -65%; opacity: 0; }
                18%  { opacity: 1; }
                85%  { opacity: 1; }
                100% { left: 130%; opacity: 0; }
            }

            /* ----- THẺ TRẮNG (~2/3) + AVATAR CHÂN DUNG ----- */
            .kx-sp-sheet {
                position: relative;
                z-index: 4;
                flex: 1 1 65%;
                margin-top: -22px;
                background: #FFFFFF;
                border-radius: 28px 28px 0 0;
                padding: 0 20px max(22px, env(safe-area-inset-bottom));
                box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.25);
                display: flex;
                flex-direction: column;
                align-items: center;
                text-align: center;
            }
            .kx-sp-avatar {
                width: 90px;
                height: 90px;
                margin-top: -45px;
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
            .kx-sp-avatar.has-photo {
                box-shadow: 0 0 0 2px #E5C158, 0 10px 24px rgba(43, 6, 16, 0.26);
            }
            .kx-sp-avatar img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: center top;
            }
            .kx-sp-greeting {
                font-size: 19px;
                font-weight: 800;
                color: #0F172A;
                margin-bottom: 18px;
            }

            .kx-sp-bar {
                position: relative;
                width: min(230px, 78%);
                height: 5px;
                border-radius: 999px;
                background: #F1F5F9;
                overflow: hidden;
                margin-bottom: 12px;
            }
            .kx-sp-bar-fill {
                position: absolute;
                top: 0;
                left: 0;
                bottom: 0;
                width: 44%;
                border-radius: 999px;
                background: linear-gradient(90deg, #E11D48, #E5C158, #9F1239);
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
                font-size: 13px;
                font-weight: 600;
                color: #475569;
                min-height: 20px;
            }
            .kx-sp-foot {
                margin-top: auto;
                width: 100%;
                max-width: 420px;
                padding-top: 12px;
                border-top: 1px dashed #E2E8F0;
                font-size: 12px;
                font-weight: 600;
                color: #475569;
            }
            .kx-sp-foot strong { color: #9F1239; font-weight: 800; }

            @media (min-width: 640px) {
                #${SPLASH_ID} {
                    align-items: center;
                    justify-content: center;
                    padding: 24px;
                    background: linear-gradient(135deg, #071429 0%, #3E050E 52%, #19040A 100%);
                }
                .kx-sp-hero {
                    width: min(460px, 100%);
                    border-radius: 26px 26px 0 0;
                    min-height: 225px;
                }
                .kx-sp-sheet {
                    width: min(460px, 100%);
                    flex: 0 0 310px;
                    border-radius: 28px 28px 26px 26px;
                    padding-bottom: 20px;
                    box-shadow: 0 24px 62px rgba(0, 0, 0, 0.48);
                }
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
                white-space: nowrap;
            }
            @media (min-width: 769px) { #${NETBAR_ID} { bottom: 20px; } }
            @media (prefers-reduced-motion: reduce) {
                .kx-sp-wish, .kx-sp-wish-text, .kx-sp-wish::after, .kx-sp-bar-fill, .kx-sp-dot { animation: none !important; }
                #${SPLASH_ID}, #${NETBAR_ID} { transition: none !important; }
                .kx-sp-wish-text { color: #FDE68A; background: none; }
            }
            @media print { #${SPLASH_ID}, #${NETBAR_ID} { display: none !important; } }
        `;
        document.head.appendChild(style);
    }

    function readUserProfile() {
        let name = '';
        let avatar = '';
        let bannerLogo = '';
        try {
            const uid = localStorage.getItem('KHOA_XDD_LOCAL_USER_ID_V1') || '';
            avatar = localStorage.getItem(AVATAR_STORAGE_PREFIX + (uid || 'DEFAULT')) || '';
            const rawState = localStorage.getItem('KHOA_XDD_GIALAI_2027_OFFICIAL_V1') || '';
            if (rawState) {
                const parsed = JSON.parse(rawState);
                if (parsed && parsed.logoUrl) bannerLogo = parsed.logoUrl;
                if (uid && parsed && Array.isArray(parsed.lecturers)) {
                    const hit = parsed.lecturers.find(function (l) { return l && l.id === uid; });
                    if (hit && hit.name) name = hit.name;
                }
            }
            const bannerImg = document.querySelector('#brand-logo-box img');
            if (bannerImg && (bannerImg.currentSrc || bannerImg.getAttribute('src'))) {
                bannerLogo = bannerImg.currentSrc || bannerImg.getAttribute('src');
            }
        } catch (e) {}
        return { name: name, avatar: avatar, logo: bannerLogo || 'logo.png?v=5' };
    }
            }
        } catch (e) {}
        return { name: name, avatar: avatar };
    }

    function buildSplashElement() {
        const profile = readUserProfile();
        const el = document.createElement('div');
        el.id = SPLASH_ID;
        el.className = 'no-print';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');

        const avatarInner = profile.avatar
            ? '<img src="' + profile.avatar + '" alt="Ảnh đại diện">'
            : '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.2" r="3.6"></circle><path d="M5.2 19.6c0-3.3 3.05-5.6 6.8-5.6s6.8 2.3 6.8 5.6"></path></svg>';

        el.innerHTML =
            '<header class="kx-sp-hero">' +
                '<svg class="kx-sp-deco" viewBox="0 0 460 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
                    '<defs>' +
                        '<linearGradient id="kxRayGold" x1="0" y1="0" x2="1" y2="1">' +
                            '<stop offset="0%" stop-color="#FDE68A" stop-opacity="0"/>' +
                            '<stop offset="50%" stop-color="#FDE68A" stop-opacity="0.2"/>' +
                            '<stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>' +
                        '</linearGradient>' +
                    '</defs>' +
                    '<polygon points="-20,0 160,220 108,220 -20,58" fill="url(#kxRayGold)"/>' +
                '</svg>' +
                '<div class="kx-sp-topbar">' +
                    '<div class="kx-sp-logo">' +
                        '<img id="kx-sp-logo-img" src="' + profile.logo + '" alt="Logo Khoa Xây dựng Đảng">' +
                    '</div>' +
                    '<div class="kx-sp-pill"><span class="kx-sp-dot"></span><span>Đang mở ứng dụng</span></div>' +
                '</div>' +
                '<div class="kx-sp-hero-content">' +
                    '<div class="kx-sp-school">Trường Chính trị tỉnh Gia Lai</div>' +
                    '<div class="kx-sp-title">Khoa Xây dựng Đảng</div>' +
                    '<div class="kx-sp-divider"></div>' +
                    '<div class="kx-sp-wish"><span class="kx-sp-wish-text">Chúc các đồng chí làm việc vui vẻ!</span></div>' +
                '</div>' +
            '</header>' +
            '<main class="kx-sp-sheet">' +
                '<div class="kx-sp-avatar' + (profile.avatar ? ' has-photo' : '') + '">' + avatarInner + '</div>' +
                '<div class="kx-sp-greeting">' + (profile.name ? ('Xin chào, ' + profile.name) : 'Xin chào') + '</div>' +
                '<div class="kx-sp-bar"><div class="kx-sp-bar-fill"></div></div>' +
                '<div class="kx-sp-status" id="kx-sp-status-text">' +
                    (navigator.onLine ? 'Đang khởi tạo hệ thống...' : 'Đang kiểm tra kết nối mạng...') +
                '</div>' +
                '<div class="kx-sp-foot">Thầy/ Cô cần hỗ trợ kỹ thuật liên hệ <strong>Zalo Nguyễn Đình Cơ</strong></div>' +
            '</main>';

        // Giữ nguyên bản logo.png?v=5; chỉ tự lọc nền trắng ngoài NẾU rơi về ảnh dự phòng LogoXDD.jpg
        const logoImg = el.querySelector('#kx-sp-logo-img');
        if (logoImg) {
            logoImg.addEventListener('error', function onErr() {
                if (logoImg.dataset.fb) return;
                logoImg.dataset.fb = '1';
                logoImg.addEventListener('load', function onFbLoad() {
                    try {
                        const w = logoImg.naturalWidth, h = logoImg.naturalHeight;
                        if (!w || !h) return;
                        const cv = document.createElement('canvas');
                        cv.width = w; cv.height = h;
                        const ctx = cv.getContext('2d');
                        ctx.drawImage(logoImg, 0, 0);
                        const imgData = ctx.getImageData(0, 0, w, h);
                        const d = imgData.data;
                        const isWhite = function (i) {
                            const o = i * 4;
                            return d[o + 3] > 120 && d[o] >= 236 && d[o + 1] >= 236 && d[o + 2] >= 236;
                        };
                        const visited = new Uint8Array(w * h);
                        const q = [];
                        const push = function (x, y) {
                            if (x < 0 || x >= w || y < 0 || y >= h) return;
                            const idx = y * w + x;
                            if (visited[idx] || !isWhite(idx)) return;
                            visited[idx] = 1; q.push(idx);
                        };
                        for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
                        for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
                        for (let head = 0; head < q.length; head++) {
                            const idx = q[head];
                            d[idx * 4 + 3] = 0;
                            const x = idx % w, y = (idx - x) / w;
                            push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
                        }
                        ctx.putImageData(imgData, 0, 0);
                        logoImg.src = cv.toDataURL('image/png');
                    } catch (e) {}
                }, { once: true });
                logoImg.src = 'LogoXDD.jpg';
            }, { once: true });
        }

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
        const waitMs = immediate ? 0 : Math.max(0, MIN_SHOW_MS - (Date.now() - startedAt));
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
            }, 160);
        }, waitMs);
    }

    function mountSplash(previewMode) {
        ensureStyles();
        if (!document.body) return;
        splashHidden = false;
        startedAt = Date.now();
        const old = document.getElementById(SPLASH_ID);
        if (old) old.remove();
        document.body.appendChild(buildSplashElement());
        clearTimeout(maxTimer);
        maxTimer = setTimeout(function () { hideSplash(false); }, previewMode ? 2800 : MAX_SHOW_MS);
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
            if (txt) txt.textContent = '⚠ Mất kết nối mạng';
            if (retryBtn) retryBtn.style.display = 'inline-block';
        } else if (isBackOnlineEvent) {
            bar.classList.add('is-online', 'show');
            if (txt) txt.textContent = '✓ Đã có mạng trở lại — đang đồng bộ...';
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
            if (pill.classList.contains('syncing')) {
                setSplashStatus('Đang đồng bộ dữ liệu Google Sheets...');
            } else if (pill.classList.contains('synced')) {
                setSplashStatus('Dữ liệu đã sẵn sàng');
                hideSplash(false);
            } else if (pill.classList.contains('error')) {
                setSplashStatus('Đang mở ứng dụng...');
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
            if (navigator.onLine) {
                const pill = document.getElementById('cloud-sync-pill');
                if (pill && pill.classList.contains('synced')) {
                    setSplashStatus('Dữ liệu đã sẵn sàng');
                } else {
                    setSplashStatus('Đang kiểm tra kết nối & đồng bộ...');
                }
            }
            hideSplash(false);
        });
        window.addEventListener('offline', function () { updateNetworkBanner(false); });
        window.addEventListener('online', function () { updateNetworkBanner(true); });

        window.kxGetSplashVersion = function () { return VERSION_TAG; };
        window.kxPreviewSplash = function () { mountSplash(true); };
    }

    try { init(); } catch (err) { console.warn('[addon-splash.js] Lỗi khởi tạo:', err); }
})();