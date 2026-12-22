/**
 * =========================================================================
 * GÓI MỞ RỘNG BẢO MẬT TÀI KHOẢN & QUÊN MẬT KHẨU (addon-auth.js — v1.0)
 * Hệ thống Quản lý Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (2027)
 * =========================================================================
 * Cách tích hợp (chạy song song, độc lập với addon-lichgiang.js):
 *   1. Tải tệp "addon-auth.js" lên kho GitHub (cùng thư mục với index.html).
 *   2. Thêm 1 dòng ngay dưới dòng addon-lichgiang.js (trước thẻ </body>):
 *        <script src="addon-auth.js?v=1"></script>
 *
 * Tính năng bảo mật cốt lõi:
 *  1. Màn hình Đăng nhập bắt buộc (Auth Gate): chặn truy cập mặc định vào
 *     tài khoản Trưởng Khoa; bỏ điền sẵn "123456" & bỏ danh sách chọn SĐT.
 *  2. Chỉ cho phép 13 giảng viên cơ hữu đăng nhập và thao tác đúng tài khoản
 *     cá nhân; ẩn khung Sao lưu/Khôi phục JSON đối với giảng viên thường.
 *  3. Mã hóa mật khẩu 1 chiều bằng SHA-256 (có muối theo mã GV), xóa trắng
 *     mật khẩu chữ rõ khi lưu lên Google Sheets; chặn đặt lại "123456".
 *  4. Tự động nhắc đổi mật khẩu ngay khi đang dùng mật khẩu mặc định hoặc
 *     vừa được cấp lại; tự đăng xuất phiên cũ ở thiết bị khác khi đổi MK.
 *  5. Chống dò mật khẩu: sai 5 lần liên tiếp tự tạm khóa 60 giây.
 *  6. Chức năng "🔑 Quên mật khẩu?" ngay tại màn hình Đăng nhập:
 *     - Giảng viên gửi yêu cầu lên Google Sheets (kèm nút nhắn Zalo Kỹ thuật).
 *     - Yêu cầu hiện đỏ ngay trên Chuông thông báo 🔔 của Trưởng Khoa & Kỹ thuật
 *       (GV13) kèm nút 1 chạm "✓ Cấp lại MK (123456)".
 * =========================================================================
 */
(function () {
    'use strict';

    const AUTH_SESSION_KEY = 'KHOA_XDD_AUTH_SESSION_V1';
    const AUTH_LOCK_KEY = 'KHOA_XDD_AUTH_LOCK_V1';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);
    const MAX_LOGIN_FAILS = 5;
    const LOCK_SECONDS = 60;

    let isAuthInitialized = false;
    let lockCountdownTimer = null;
    let isUpdatingBell = false;
    let hasPromptedDefaultPwd = false;

    // =========================================================================
    // 1. HÀM BĂM MẬT KHẨU 1 CHIỀU SHA-256 THUẦN JS (CHẠY CHUẨN MỌI MÔI TRƯỜNG)
    // =========================================================================
    const SHA256_K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    function utf8Bytes(str) {
        if (typeof TextEncoder !== 'undefined') {
            return new TextEncoder().encode(String(str));
        }
        const utf8 = unescape(encodeURIComponent(String(str)));
        const out = new Uint8Array(utf8.length);
        for (let i = 0; i < utf8.length; i++) out[i] = utf8.charCodeAt(i);
        return out;
    }

    function sha256Hex(message) {
        const bytes = utf8Bytes(message);
        const bitLen = bytes.length * 8;
        const withOneLen = bytes.length + 1;
        const padZeroLen = (64 - ((withOneLen + 8) % 64)) % 64;
        const totalLen = withOneLen + padZeroLen + 8;
        const padded = new Uint8Array(totalLen);
        padded.set(bytes);
        padded[bytes.length] = 0x80;

        const dv = new DataView(padded.buffer);
        const hi = Math.floor(bitLen / 0x100000000);
        const lo = bitLen >>> 0;
        dv.setUint32(totalLen - 8, hi, false);
        dv.setUint32(totalLen - 4, lo, false);

        let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
        let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
        const w = new Uint32Array(64);

        const rotr = (x, n) => (x >>> n) | (x << (32 - n));

        for (let offset = 0; offset < totalLen; offset += 64) {
            for (let i = 0; i < 16; i++) {
                w[i] = dv.getUint32(offset + i * 4, false);
            }
            for (let i = 16; i < 64; i++) {
                const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
            }

            let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
            for (let i = 0; i < 64; i++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const temp2 = (S0 + maj) >>> 0;

                h = g; g = f; f = e;
                e = (d + temp1) >>> 0;
                d = c; c = b; b = a;
                a = (temp1 + temp2) >>> 0;
            }

            h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
            h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
        }

        return [h0, h1, h2, h3, h4, h5, h6, h7]
            .map(n => n.toString(16).padStart(8, '0'))
            .join('');
    }

    function hashPasswordForUser(gvId, rawPwd) {
        return 'sha256$' + sha256Hex('KHOA_XDD_2027::' + String(gvId || '') + '::' + String(rawPwd || ''));
    }

    // =========================================================================
    // 2. QUẢN LÝ PHIÊN ĐĂNG NHẬP & CHỐNG DÒ MẬT KHẨU
    // =========================================================================
    function readAuthSession() {
        try {
            const s1 = sessionStorage.getItem(AUTH_SESSION_KEY);
            if (s1) return JSON.parse(s1);
            const s2 = localStorage.getItem(AUTH_SESSION_KEY);
            if (s2) return JSON.parse(s2);
        } catch (e) {}
        return null;
    }

    function writeAuthSession(gvId, pwdVersion, remember) {
        const payload = JSON.stringify({
            gvId: String(gvId),
            pwdVersion: Number(pwdVersion) || 1,
            remember: !!remember,
            ts: Date.now()
        });
        try {
            sessionStorage.setItem(AUTH_SESSION_KEY, payload);
            if (remember) {
                localStorage.setItem(AUTH_SESSION_KEY, payload);
            } else {
                localStorage.removeItem(AUTH_SESSION_KEY);
            }
        } catch (e) {}
    }

    function clearAuthSession() {
        try {
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            localStorage.removeItem(AUTH_SESSION_KEY);
        } catch (e) {}
    }

    function readLockInfo() {
        try {
            const raw = localStorage.getItem(AUTH_LOCK_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) {}
        return { fails: 0, until: 0 };
    }

    function writeLockInfo(info) {
        try {
            localStorage.setItem(AUTH_LOCK_KEY, JSON.stringify(info));
        } catch (e) {}
    }

    // =========================================================================
    // 3. CSS CHO MÀN HÌNH ĐĂNG NHẬP BẮT BUỘC (AUTH GATE) & GIAO DIỆN BẢO MẬT
    // =========================================================================
    function injectAuthStyles() {
        if (document.getElementById('addon-auth-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-auth-css';
        style.textContent = `
            body.auth-locked .app-header,
            body.auth-locked .app-shell,
            body.auth-locked .mobile-bottom-nav,
            body.auth-locked .drawer-sheet,
            body.auth-locked .drawer-backdrop {
                visibility: hidden !important;
                pointer-events: none !important;
            }

            .auth-gate-overlay {
                position: fixed;
                inset: 0;
                z-index: 9999;
                background: linear-gradient(135deg, #5C0E0E 0%, #8B1A1A 45%, #0F172A 100%);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
                overflow-y: auto;
            }
            .auth-gate-overlay.open {
                display: flex;
            }

            .auth-card {
                width: 100%;
                max-width: 430px;
                background: #FFFFFF;
                border-radius: 16px;
                border-top: 4px solid #D4AF37;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.42);
                overflow: hidden;
                animation: authFadeIn 0.2s ease;
            }

            @keyframes authFadeIn {
                from { opacity: 0; transform: translateY(10px); }
                to { opacity: 1; transform: translateY(0); }
            }

            .auth-card-head {
                background: linear-gradient(135deg, #8B1A1A 0%, #4A0D12 100%);
                color: #FFFFFF;
                padding: 20px 20px 18px;
                text-align: center;
                border-bottom: 2px solid #D4AF37;
            }

            .auth-logo-wrap {
                width: 58px;
                height: 58px;
                margin: 0 auto 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 12px;
                background: rgba(255, 255, 255, 0.12);
                border: 1.5px solid rgba(212, 175, 55, 0.65);
                overflow: hidden;
            }
            .auth-logo-wrap img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                display: block;
            }
            .auth-logo-fallback {
                font-size: 26px;
                line-height: 1;
            }

            .auth-school {
                font-size: 11px;
                font-weight: 700;
                letter-spacing: 0.7px;
                color: #FDE68A;
                text-transform: uppercase;
            }

            .auth-dept {
                font-family: Georgia, "Times New Roman", serif;
                font-size: 20px;
                font-weight: 700;
                margin-top: 3px;
                letter-spacing: 0.4px;
            }

            .auth-year {
                display: inline-block;
                margin-top: 8px;
                padding: 3px 12px;
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.45);
                border: 1px solid #D4AF37;
                font-size: 11.5px;
                font-weight: 700;
                color: #FEF08A;
            }

            .auth-card-body {
                padding: 20px 22px 18px;
            }

            .auth-sync-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 7px 10px;
                border-radius: 8px;
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                font-size: 12px;
                color: #475569;
                margin-bottom: 14px;
            }
            .auth-sync-bar.ok {
                background: #ECFDF5;
                border-color: #A7F3D0;
                color: #065F46;
            }
            .auth-sync-bar.busy {
                background: #FFFBEB;
                border-color: #FDE68A;
                color: #92400E;
            }

            .auth-err {
                display: none;
                padding: 9px 11px;
                border-radius: 8px;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                color: #991B1B;
                font-size: 12.5px;
                font-weight: 600;
                margin-bottom: 12px;
                line-height: 1.4;
            }
            .auth-err.show { display: block; }

            .auth-ok {
                display: none;
                padding: 10px 12px;
                border-radius: 8px;
                background: #ECFDF5;
                border: 1px solid #A7F3D0;
                color: #065F46;
                font-size: 12.5px;
                font-weight: 600;
                margin-bottom: 12px;
                line-height: 1.45;
            }
            .auth-ok.show { display: block; }

            .auth-pwd-wrap {
                position: relative;
                display: flex;
                align-items: center;
            }
            .auth-pwd-wrap .input {
                padding-right: 42px;
            }
            .auth-pwd-eye {
                position: absolute;
                right: 6px;
                border: none;
                background: transparent;
                padding: 4px 7px;
                font-size: 15px;
                color: #64748B;
            }

            .auth-link-btn {
                border: none;
                background: transparent;
                color: #8B1A1A;
                font-size: 12.5px;
                font-weight: 700;
                text-decoration: underline;
                padding: 4px 2px;
            }
            .auth-link-btn:hover {
                color: #5C0E0E;
            }

            .auth-card-foot {
                padding: 11px 18px;
                background: #F8FAFC;
                border-top: 1px solid #E2E8F0;
                font-size: 11.5px;
                color: #64748B;
                text-align: center;
                line-height: 1.45;
            }

            .auth-reset-box {
                background: #FFF7ED;
                border: 1.5px solid #FDBA74;
                border-radius: 8px;
                padding: 10px 12px;
                margin-top: 6px;
            }
            .auth-reset-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 7px 0;
                border-bottom: 1px dashed #FED7AA;
                font-size: 12px;
            }
            .auth-reset-row:last-child { border-bottom: none; }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 4. KHỞI CHẠY & GẮN VÀO CỔNG KẾT NỐI window.KHOA_APP
    // =========================================================================
    function initAuthAddon() {
        if (isAuthInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function') {
            console.warn('[addon-auth.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isAuthInitialized = true;

        const {
            getState, saveState, openModal, closeModal, showToast, esc, normalizePhone,
            getCurrentUser, isAdminOrTechSupport, renderAll
        } = APP;

        injectAuthStyles();

        function isCoreLecturer(l) {
            return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        }

        function getCoreLecturers() {
            const st = getState();
            return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
        }

        function ensureResetStore() {
            const st = getState();
            if (!st) return [];
            if (!Array.isArray(st.passwordResetRequests)) {
                st.passwordResetRequests = [];
            }
            return st.passwordResetRequests;
        }

        function getPendingResetRequests() {
            return ensureResetStore().filter(r => r && r.status === 'pending');
        }

        function isHeadOrTech(u) {
            const user = u || getCurrentUser();
            return !!(user && (user.isHead || user.isTech || user.id === 'GV01' || user.id === 'GV13'));
        }

        function isUsingDefaultPassword(gv) {
            if (!gv) return true;
            if (gv.mustChangePwd) return true;
            if (gv.passwordHash) {
                return gv.passwordHash === hashPasswordForUser(gv.id, '123456');
            }
            return (gv.password || '123456') === '123456';
        }

        function verifyUserPassword(gv, inputPwd) {
            if (!gv) return false;
            const pwd = String(inputPwd || '');
            if (gv.passwordHash) {
                return gv.passwordHash === hashPasswordForUser(gv.id, pwd);
            }
            return (gv.password || '123456') === pwd;
        }

        /**
         * Tự động nâng cấp mật khẩu cũ (nếu giảng viên đã từng đổi sang mật khẩu khác 123456)
         * lên chuẩn SHA-256 và xóa mật khẩu dạng chữ rõ
         */
        function migrateLegacyPasswordsIfNeeded() {
            const st = getState();
            if (!st || !Array.isArray(st.lecturers)) return;
            let changed = false;
            st.lecturers.forEach(l => {
                if (!l.pwdVersion) l.pwdVersion = 1;
                if (!l.passwordHash && l.password && l.password !== '123456') {
                    l.passwordHash = hashPasswordForUser(l.id, l.password);
                    l.password = '';
                    changed = true;
                }
            });
            if (changed) saveState(true);
        }

        // =====================================================================
        // 5. DỰNG MÀN HÌNH ĐĂNG NHẬP BẮT BUỘC (AUTH GATE) & QUÊN MẬT KHẨU
        // =====================================================================
        function ensureAuthGateDOM() {
            if (document.getElementById('auth-gate-overlay')) return;
            const div = document.createElement('div');
            div.id = 'auth-gate-overlay';
            div.className = 'auth-gate-overlay no-print';
            div.innerHTML = `
                <div class="auth-card">
                    <div class="auth-card-head">
                        <div class="auth-logo-wrap" id="auth-logo-wrap">
                            <img src="logo.png" alt="Logo Khoa" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                            <span class="auth-logo-fallback" style="display:none;">🛡️</span>
                        </div>
                        <div class="auth-school">TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div>
                        <div class="auth-dept">KHOA XÂY DỰNG ĐẢNG</div>
                        <div class="auth-year">Hệ thống Quản lý Nội bộ • Năm 2027</div>
                    </div>

                    <div class="auth-card-body">
                        <div class="auth-sync-bar" id="auth-sync-bar">
                            <span id="auth-sync-text">☁️ Đang kiểm tra đồng bộ dữ liệu...</span>
                            <button type="button" class="btn btn-sm" style="padding:2px 8px; font-size:11px;" onclick="authRefreshCloud()">🔄 Tải mới</button>
                        </div>

                        <div id="auth-error-box" class="auth-err"></div>
                        <div id="auth-ok-box" class="auth-ok"></div>

                        <!-- FORM ĐĂNG NHẬP CHÍNH -->
                        <div id="auth-view-login">
                            <div class="field" style="margin-bottom:11px;">
                                <label>Số điện thoại đã đăng ký (13 GV cơ hữu)</label>
                                <input type="tel" class="input" id="auth-inp-phone" autocomplete="username" placeholder="Nhập SĐT cá nhân của bạn...">
                            </div>
                            <div class="field" style="margin-bottom:10px;">
                                <label>Mật khẩu cá nhân</label>
                                <div class="auth-pwd-wrap">
                                    <input type="password" class="input" id="auth-inp-pwd" autocomplete="current-password" placeholder="Nhập mật khẩu (lần đầu: 123456)" onkeydown="if(event.key==='Enter') authDoLogin()">
                                    <button type="button" class="auth-pwd-eye" title="Hiện / Ẩn mật khẩu" onclick="authTogglePwdEye('auth-inp-pwd', this)">👁️</button>
                                </div>
                            </div>
                            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:14px; font-size:12.5px;">
                                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; color:#334155;">
                                    <input type="checkbox" id="auth-inp-remember" checked> Ghi nhớ trên máy này
                                </label>
                                <button type="button" class="auth-link-btn" onclick="authSwitchView('forgot')">🔑 Quên mật khẩu?</button>
                            </div>
                            <button type="button" class="btn btn-primary" id="auth-btn-submit" style="width:100%; padding:10px 14px; font-size:14px;" onclick="authDoLogin()">
                                🔐 Đăng nhập hệ thống
                            </button>
                        </div>

                        <!-- FORM QUÊN MẬT KHẨU -->
                        <div id="auth-view-forgot" style="display:none;">
                            <div style="font-size:13px; font-weight:800; color:var(--navy); margin-bottom:6px;">
                                🔑 Yêu cầu cấp lại mật khẩu cá nhân
                            </div>
                            <p style="font-size:12px; color:#475569; margin-bottom:12px; line-height:1.45;">
                                Nhập Số điện thoại cá nhân đã đăng ký. Yêu cầu sẽ gửi trực tiếp lên <strong>Chuông thông báo</strong> của <strong>Trưởng Khoa</strong> &amp; <strong>Kỹ thuật viên</strong> để xác nhận cấp lại mật khẩu trong vài giây.
                            </p>
                            <div class="field" style="margin-bottom:10px;">
                                <label>Số điện thoại đã đăng ký</label>
                                <input type="tel" class="input" id="auth-fg-phone" placeholder="Nhập SĐT cá nhân...">
                            </div>
                            <div class="field" style="margin-bottom:12px;">
                                <label>Ghi chú ngắn (không bắt buộc)</label>
                                <input type="text" class="input" id="auth-fg-note" placeholder="VD: Cần cấp lại gấp để xem lịch giảng">
                            </div>
                            <div class="toolbar" style="margin-bottom:10px;">
                                <button type="button" class="btn" style="flex:1;" onclick="authSwitchView('login')">◀ Quay lại</button>
                                <button type="button" class="btn btn-primary" style="flex:2;" onclick="authSubmitForgot()">📨 Gửi yêu cầu cấp lại</button>
                            </div>
                            <div id="auth-fg-zalo-wrap" style="text-align:center; margin-top:6px;"></div>
                        </div>
                    </div>

                    <div class="auth-card-foot">
                        Mỗi giảng viên chỉ có quyền đăng nhập và xem số liệu của chính cá nhân mình.<br>
                        Mật khẩu sau khi đổi được mã hóa 1 chiều chuẩn <strong>SHA-256</strong>.
                    </div>
                </div>
            `;
            document.body.appendChild(div);
        }

        function updateAuthLogo() {
            const st = getState();
            const wrap = document.getElementById('auth-logo-wrap');
            if (!wrap) return;
            const img = wrap.querySelector('img');
            const fb = wrap.querySelector('.auth-logo-fallback');
            if (st && st.logoUrl && img) {
                img.src = st.logoUrl;
                img.style.display = 'block';
                if (fb) fb.style.display = 'none';
            }
        }

        function updateAuthSyncStatus() {
            const bar = document.getElementById('auth-sync-bar');
            const txt = document.getElementById('auth-sync-text');
            const pill = document.getElementById('cloud-sync-pill');
            if (!bar || !txt || !pill) return;

            const pillText = (pill.textContent || '').trim();
            bar.classList.remove('ok', 'busy');
            if (pill.classList.contains('synced')) {
                bar.classList.add('ok');
                txt.textContent = '☁️ Đã đồng bộ dữ liệu mới nhất từ Đám mây';
            } else if (pill.classList.contains('syncing')) {
                bar.classList.add('busy');
                txt.textContent = '⏳ Đang tải dữ liệu mật khẩu mới nhất...';
            } else if (pill.classList.contains('error')) {
                bar.classList.add('busy');
                txt.textContent = '⚠️ Chưa kết nối được Đám mây (đang dùng bản đệm)';
            } else {
                txt.textContent = pillText || '☁️ Sẵn sàng đăng nhập';
            }
        }

        function showAuthMsg(type, html) {
            const err = document.getElementById('auth-error-box');
            const ok = document.getElementById('auth-ok-box');
            if (err) { err.classList.remove('show'); err.innerHTML = ''; }
            if (ok) { ok.classList.remove('show'); ok.innerHTML = ''; }
            if (type === 'error' && err && html) {
                err.innerHTML = html;
                err.classList.add('show');
            } else if (type === 'ok' && ok && html) {
                ok.innerHTML = html;
                ok.classList.add('show');
            }
        }

        function authSwitchView(view) {
            const vLogin = document.getElementById('auth-view-login');
            const vForgot = document.getElementById('auth-view-forgot');
            if (vLogin) vLogin.style.display = view === 'login' ? 'block' : 'none';
            if (vForgot) vForgot.style.display = view === 'forgot' ? 'block' : 'none';
            showAuthMsg('', '');
            if (view === 'forgot') {
                const pLogin = document.getElementById('auth-inp-phone');
                const pFg = document.getElementById('auth-fg-phone');
                if (pLogin && pFg && pLogin.value.trim()) pFg.value = pLogin.value.trim();
                renderTechZaloLink();
            }
        }

        function renderTechZaloLink() {
            const wrap = document.getElementById('auth-fg-zalo-wrap');
            if (!wrap) return;
            const st = getState();
            const tech = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(l => l.isTech || l.id === 'GV13') : null;
            const techPhone = tech ? normalizePhone(tech.phone) : '';
            if (techPhone) {
                wrap.innerHTML = `<a href="https://zalo.me/${esc(techPhone)}" target="_blank" class="btn btn-sm btn-blue" style="text-decoration:none;">💬 Nhắn Zalo Kỹ thuật để duyệt nhanh</a>`;
            } else {
                wrap.innerHTML = '';
            }
        }

        function authTogglePwdEye(inputId, btn) {
            const inp = document.getElementById(inputId);
            if (!inp) return;
            const show = inp.type === 'password';
            inp.type = show ? 'text' : 'password';
            if (btn) btn.textContent = show ? '🙈' : '👁️';
        }

        function refreshLockButtonState() {
            const btn = document.getElementById('auth-btn-submit');
            if (!btn) return;
            const info = readLockInfo();
            const remain = Math.ceil((info.until - Date.now()) / 1000);
            if (remain > 0) {
                btn.disabled = true;
                btn.textContent = `🔒 Tạm khóa đăng nhập (${remain}s)`;
                clearTimeout(lockCountdownTimer);
                lockCountdownTimer = setTimeout(refreshLockButtonState, 1000);
            } else {
                btn.disabled = false;
                btn.textContent = '🔐 Đăng nhập hệ thống';
                if (info.until > 0) {
                    writeLockInfo({ fails: 0, until: 0 });
                }
            }
        }

        function showAuthGate(reasonMsg) {
            ensureAuthGateDOM();
            updateAuthLogo();
            updateAuthSyncStatus();
            document.body.classList.add('auth-locked');
            const ov = document.getElementById('auth-gate-overlay');
            if (ov) ov.classList.add('open');
            authSwitchView('login');
            const pwdEl = document.getElementById('auth-inp-pwd');
            if (pwdEl) pwdEl.value = '';
            if (reasonMsg) showAuthMsg('error', esc(reasonMsg));
            refreshLockButtonState();
            setTimeout(() => {
                const ph = document.getElementById('auth-inp-phone');
                if (ph && !ph.value) ph.focus();
            }, 60);
        }

        function hideAuthGate() {
            document.body.classList.remove('auth-locked');
            const ov = document.getElementById('auth-gate-overlay');
            if (ov) ov.classList.remove('open');
        }

        function authRefreshCloud() {
            if (typeof window.manualCloudPull === 'function') {
                window.manualCloudPull();
            }
            updateAuthSyncStatus();
        }

        function authDoLogin() {
            const info = readLockInfo();
            const remain = Math.ceil((info.until - Date.now()) / 1000);
            if (remain > 0) {
                showAuthMsg('error', `Bạn đã nhập sai quá ${MAX_LOGIN_FAILS} lần. Vui lòng thử lại sau ${remain} giây hoặc bấm "Quên mật khẩu?".`);
                refreshLockButtonState();
                return;
            }

            const phone = normalizePhone((document.getElementById('auth-inp-phone') || {}).value || '');
            const pwd = (document.getElementById('auth-inp-pwd') || {}).value || '';
            const remember = !!((document.getElementById('auth-inp-remember') || {}).checked);

            if (!phone || phone.length < 8) {
                showAuthMsg('error', 'Vui lòng nhập đầy đủ Số điện thoại cá nhân đã đăng ký.');
                return;
            }
            if (!pwd) {
                showAuthMsg('error', 'Vui lòng nhập mật khẩu cá nhân.');
                return;
            }

            const core = getCoreLecturers();
            const found = core.find(l => normalizePhone(l.phone) === phone);
            if (!found) {
                recordLoginFailure();
                return;
            }

            if (!verifyUserPassword(found, pwd)) {
                recordLoginFailure();
                return;
            }

            // Đăng nhập thành công -> xóa bộ đếm sai
            writeLockInfo({ fails: 0, until: 0 });
            if (!found.pwdVersion) found.pwdVersion = 1;

            // Nếu đã có mật khẩu khác 123456 mà chưa băm -> nâng cấp lên SHA-256 ngay
            let needSave = false;
            if (!found.passwordHash && pwd !== '123456') {
                found.passwordHash = hashPasswordForUser(found.id, pwd);
                found.password = '';
                needSave = true;
            }

            const st = getState();
            st.currentUserId = found.id;
            if (!found.isTech) st.techSupportMode = false;

            writeAuthSession(found.id, found.pwdVersion, remember);
            saveState(!needSave);
            hideAuthGate();
            renderAll();
            applyRoleSecurityUI();
            injectResetNotifsIntoBell();
            showToast(`Xin chào ${found.name}!`);

            // Nhắc đổi mật khẩu ngay nếu vẫn đang dùng mật khẩu mặc định hoặc vừa được cấp lại
            if (isUsingDefaultPassword(found) && !hasPromptedDefaultPwd) {
                hasPromptedDefaultPwd = true;
                setTimeout(() => openForceChangePwdModal(found), 450);
            }
        }

        function recordLoginFailure() {
            const info = readLockInfo();
            info.fails = (Number(info.fails) || 0) + 1;
            if (info.fails >= MAX_LOGIN_FAILS) {
                info.until = Date.now() + LOCK_SECONDS * 1000;
                writeLockInfo(info);
                showAuthMsg('error', `Nhập sai liên tiếp ${MAX_LOGIN_FAILS} lần. Tài khoản tạm khóa ${LOCK_SECONDS} giây để bảo mật.`);
                refreshLockButtonState();
            } else {
                writeLockInfo(info);
                const left = MAX_LOGIN_FAILS - info.fails;
                showAuthMsg('error', `Số điện thoại hoặc mật khẩu không đúng (còn ${left} lần thử). Nếu quên mật khẩu, hãy bấm "🔑 Quên mật khẩu?".`);
            }
        }

        function authSubmitForgot() {
            const phone = normalizePhone((document.getElementById('auth-fg-phone') || {}).value || '');
            const note = String((document.getElementById('auth-fg-note') || {}).value || '').trim();

            if (!phone || phone.length < 8) {
                showAuthMsg('error', 'Vui lòng nhập đúng Số điện thoại cá nhân đã đăng ký.');
                return;
            }

            const core = getCoreLecturers();
            const found = core.find(l => normalizePhone(l.phone) === phone);
            if (!found) {
                showAuthMsg('error', 'Số điện thoại này chưa có trong danh sách 13 giảng viên cơ hữu của Khoa. Vui lòng kiểm tra lại hoặc nhắn Zalo Kỹ thuật.');
                return;
            }

            const reqs = ensureResetStore();
            const existing = reqs.find(r => r.gvId === found.id && r.status === 'pending');
            const nowIso = new Date().toISOString();

            if (existing) {
                existing.requestedAt = nowIso;
                if (note) existing.note = note;
            } else {
                reqs.unshift({
                    id: 'RST_' + Date.now(),
                    gvId: found.id,
                    gvName: found.name,
                    note: note,
                    requestedAt: nowIso,
                    status: 'pending'
                });
            }

            // Đẩy ngay yêu cầu lên Google Sheets để Trưởng Khoa & Kỹ thuật nhận trên Chuông thông báo
            saveState(false);

            showAuthMsg('ok', `✅ Đã gửi yêu cầu cấp lại mật khẩu lên hệ thống!<br>Trưởng Khoa và Kỹ thuật viên sẽ thấy trên <strong>Chuông thông báo 🔔</strong> để cấp lại mật khẩu mặc định (<code>123456</code>). Sau khi được cấp lại, bạn bấm <strong>Quay lại</strong> để đăng nhập và đặt mật khẩu mới.`);
            const noteEl = document.getElementById('auth-fg-note');
            if (noteEl) noteEl.value = '';
        }

        function authLogout(reasonMsg) {
            clearAuthSession();
            hasPromptedDefaultPwd = false;
            const st = getState();
            if (st) st.techSupportMode = false;
            closeModal();
            showAuthGate(reasonMsg || '');
            if (!reasonMsg) showToast('Đã đăng xuất an toàn khỏi hệ thống.');
        }

        /**
         * Xác thực phiên đăng nhập hiện tại (chạy lúc mới mở trang & ngay sau mỗi lần đồng bộ Đám mây)
         */
        function validateActiveSession() {
            migrateLegacyPasswordsIfNeeded();
            const st = getState();
            const sess = readAuthSession();

            if (!sess || !sess.gvId) {
                showAuthGate('');
                return false;
            }

            const found = getCoreLecturers().find(l => l.id === sess.gvId);
            if (!found) {
                clearAuthSession();
                showAuthGate('Tài khoản phiên cũ không hợp lệ. Vui lòng đăng nhập lại.');
                return false;
            }

            const serverPwdVer = Number(found.pwdVersion) || 1;
            if (Number(sess.pwdVersion) !== serverPwdVer) {
                clearAuthSession();
                showAuthGate('Mật khẩu tài khoản này vừa được thay đổi hoặc cấp lại trên thiết bị khác. Vui lòng đăng nhập lại bằng mật khẩu mới.');
                return false;
            }

            if (st.currentUserId !== found.id) {
                st.currentUserId = found.id;
                if (!found.isTech) st.techSupportMode = false;
                saveState(true);
            }

            hideAuthGate();
            applyRoleSecurityUI();
            injectResetNotifsIntoBell();
            return true;
        }

        // =====================================================================
        // 6. HỘP THOẠI HỒ SƠ CÁ NHÂN (THAY THẾ HOÀN TOÀN BẢNG CHỌN ĐỒNG NGHIỆP)
        // =====================================================================
        function openPersonalAccountModal() {
            const u = getCurrentUser();
            if (!u) {
                showAuthGate('');
                return;
            }
            const isDef = isUsingDefaultPassword(u);
            const isHashed = !!u.passwordHash;
            const statusBadge = isDef
                ? '<span class="badge badge-amber">⚠️ Đang dùng mật khẩu mặc định (nên đổi ngay)</span>'
                : (isHashed ? '<span class="badge badge-green">🔒 Mật khẩu riêng đã mã hóa SHA-256</span>' : '<span class="badge badge-blue">Đã đặt mật khẩu riêng</span>');

            openModal('👤 Tài khoản cá nhân của tôi', `
                <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:14px; line-height:1.65;">
                    <div style="font-size:15px; font-weight:800; color:var(--navy);">${esc(u.name)}</div>
                    <div style="font-size:12.5px; color:var(--text-muted);">${esc(u.role)} • ${esc(u.rank || '')}</div>
                    <div style="font-size:12.5px; margin-top:4px;">Số điện thoại đăng nhập: <strong style="color:var(--red);">${esc(u.phone)}</strong></div>
                    <div style="margin-top:6px;">${statusBadge}</div>
                </div>

                <div style="background:#EFF6FF; border:1px solid #BFDBFE; color:#1E3A8A; border-radius:8px; padding:9px 11px; font-size:12px; margin-bottom:14px;">
                    🔒 Chế độ bảo mật đang bật: bạn chỉ có quyền sử dụng tài khoản cá nhân của mình. Để chuyển sang tài khoản khác, cần bấm <strong>Đăng xuất</strong> và đăng nhập bằng SĐT &amp; mật khẩu của tài khoản đó.
                </div>

                <div class="toolbar">
                    <button type="button" class="btn btn-blue" style="flex:1;" onclick="closeModal(); switchTab('settings');">🔐 Đổi mật khẩu / Email</button>
                    <button type="button" class="btn btn-primary" style="flex:1;" onclick="authLogout()">🚪 Đăng xuất</button>
                </div>
            `);
        }

        function openForceChangePwdModal(u) {
            openModal('🔐 Khuyến nghị đổi mật khẩu cá nhân', `
                <div style="background:#FFFBEB; border:1px solid #FDE68A; color:#92400E; border-radius:8px; padding:10px 12px; font-size:12.5px; margin-bottom:12px;">
                    Tài khoản <strong>${esc(u.name)}</strong> hiện đang dùng mật khẩu mặc định <code>123456</code>. Vui lòng đặt mật khẩu riêng để bảo vệ số liệu cá nhân của bạn!
                </div>
                <div class="field" style="margin-bottom:10px;">
                    <label>Mật khẩu mới (tối thiểu 6 ký tự, khác 123456)</label>
                    <input type="password" class="input" id="fp-new" placeholder="Nhập mật khẩu cá nhân mới...">
                </div>
                <div class="field" style="margin-bottom:14px;">
                    <label>Nhập lại mật khẩu mới</label>
                    <input type="password" class="input" id="fp-cfm" placeholder="Xác nhận lại mật khẩu mới..." onkeydown="if(event.key==='Enter') authSaveForcedPwd()">
                </div>
                <div class="toolbar">
                    <button type="button" class="btn" style="flex:1;" onclick="closeModal()">Để sau</button>
                    <button type="button" class="btn btn-primary" style="flex:2;" onclick="authSaveForcedPwd()">🔒 Lưu &amp; Mã hóa SHA-256</button>
                </div>
            `);
        }

        function authSaveForcedPwd() {
            const newP = (document.getElementById('fp-new') || {}).value || '';
            const cfmP = (document.getElementById('fp-cfm') || {}).value || '';
            if (newP.length < 6) {
                showToast('Mật khẩu mới cần tối thiểu 6 ký tự!');
                return;
            }
            if (newP === '123456') {
                showToast('Không được đặt lại mật khẩu mặc định 123456!');
                return;
            }
            if (newP !== cfmP) {
                showToast('Xác nhận mật khẩu mới chưa khớp!');
                return;
            }
            const u = getCurrentUser();
            const sess = readAuthSession();
            u.passwordHash = hashPasswordForUser(u.id, newP);
            u.password = '';
            u.mustChangePwd = false;
            u.pwdVersion = (Number(u.pwdVersion) || 1) + 1;
            writeAuthSession(u.id, u.pwdVersion, sess ? !!sess.remember : true);
            saveState(false);
            closeModal();
            showToast('🔒 Đã đổi mật khẩu mới và mã hóa SHA-256 thành công!');
        }

        /**
         * Nâng cấp hàm Đổi mật khẩu trong Tab Cài đặt (bắt buộc băm SHA-256 & tăng pwdVersion)
         */
        function changePersonalPasswordExt() {
            const u = getCurrentUser();
            if (!u) return;
            const oldP = (document.getElementById('set-pwd-old') || {}).value || '';
            const newP = (document.getElementById('set-pwd-new') || {}).value || '';
            const cfmP = (document.getElementById('set-pwd-confirm') || {}).value || '';

            if (!verifyUserPassword(u, oldP)) {
                showToast('Mật khẩu hiện tại không đúng!');
                return;
            }
            if (newP.length < 6) {
                showToast('Mật khẩu mới cần tối thiểu 6 ký tự!');
                return;
            }
            if (newP === '123456') {
                showToast('Vì lý do bảo mật, không được đặt mật khẩu mới là 123456!');
                return;
            }
            if (newP !== cfmP) {
                showToast('Xác nhận mật khẩu mới chưa khớp!');
                return;
            }

            const sess = readAuthSession();
            u.passwordHash = hashPasswordForUser(u.id, newP);
            u.password = '';
            u.mustChangePwd = false;
            u.pwdVersion = (Number(u.pwdVersion) || 1) + 1;

            writeAuthSession(u.id, u.pwdVersion, sess ? !!sess.remember : true);
            saveState(false);

            const oEl = document.getElementById('set-pwd-old');
            const nEl = document.getElementById('set-pwd-new');
            const cEl = document.getElementById('set-pwd-confirm');
            if (oEl) oEl.value = '';
            if (nEl) nEl.value = '';
            if (cEl) cEl.value = '';

            showToast('🔒 Đã đổi mật khẩu (mã hóa SHA-256) và tự đăng xuất các thiết bị cũ!');
        }

        // =====================================================================
        // 7. DUYỆT CẤP LẠI MẬT KHẨU (TRƯỞNG KHOA & KỸ THUẬT GV13)
        // =====================================================================
        function approvePasswordReset(gvId, reqId) {
            if (!isHeadOrTech()) {
                showToast('Chỉ Trưởng Khoa hoặc Kỹ thuật viên mới có quyền cấp lại mật khẩu!');
                return;
            }
            const st = getState();
            const target = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(l => l.id === gvId) : null;
            if (!target) return;

            target.passwordHash = '';
            target.password = '123456';
            target.mustChangePwd = true;
            target.pwdVersion = (Number(target.pwdVersion) || 1) + 1;

            ensureResetStore().forEach(r => {
                if (r.gvId === gvId && r.status === 'pending') {
                    r.status = 'done';
                    r.resolvedAt = new Date().toISOString();
                }
            });

            // Nếu admin tự cấp lại mật khẩu cho chính mình thì giữ nguyên phiên hiện tại
            const cur = getCurrentUser();
            if (cur && cur.id === target.id) {
                const sess = readAuthSession();
                writeAuthSession(cur.id, target.pwdVersion, sess ? !!sess.remember : true);
            }

            saveState(false);
            renderAll();
            applyRoleSecurityUI();
            injectResetNotifsIntoBell();
            showToast(`✅ Đã cấp lại mật khẩu mặc định (123456) cho ${target.name}. Giảng viên sẽ được nhắc đổi mật khẩu mới ngay khi đăng nhập!`);
        }

        function dismissPasswordReset(reqId) {
            if (!isHeadOrTech()) return;
            const req = ensureResetStore().find(r => r.id === reqId);
            if (req) {
                req.status = 'dismissed';
                saveState(false);
                applyRoleSecurityUI();
                injectResetNotifsIntoBell();
                showToast('Đã đóng yêu cầu cấp lại mật khẩu.');
            }
        }

        function techResetUserPasswordExt() {
            const sel = document.getElementById('tech-target-gv');
            if (!sel || !sel.value) return;
            approvePasswordReset(sel.value, '');
        }

        /**
         * Bổ sung nhóm thông báo "🔑 Yêu cầu cấp lại mật khẩu" vào Chuông thông báo 🔔
         * của Trưởng Khoa (GV01) và Kỹ thuật viên (GV13)
         */
        function injectResetNotifsIntoBell() {
            if (isUpdatingBell) return;
            const u = getCurrentUser();
            const badge = document.getElementById('head-notif-badge');
            const listEl = document.getElementById('head-notif-list');
            if (!badge || !listEl) return;

            isUpdatingBell = true;
            try {
                // Xóa khối cũ (nếu có) trước khi vẽ lại
                listEl.querySelectorAll('.auth-reset-notif-node').forEach(n => n.remove());

                if (!isHeadOrTech(u)) return;
                const pending = getPendingResetRequests();
                if (!pending.length) return;

                // Xóa dòng thông báo trống nếu trước đó không có thông báo khác
                const emptyEl = listEl.querySelector('.notif-empty');
                if (emptyEl) emptyEl.remove();

                const frag = document.createElement('div');
                frag.className = 'auth-reset-notif-node';
                frag.innerHTML = `
                    <div class="notif-group-hdr" style="background:#FFF7ED; color:#9A3412;">
                        🔑 Yêu cầu cấp lại mật khẩu (${pending.length})
                    </div>
                    ${pending.map(r => {
                        const dt = r.requestedAt ? new Date(r.requestedAt) : null;
                        const timeStr = (dt && !isNaN(dt.getTime()))
                            ? dt.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
                            : '';
                        return `
                            <div class="notif-item" style="background:#FFFBF5;">
                                <div class="notif-item-top">
                                    <span class="badge badge-red">Quên mật khẩu</span>
                                    <div style="display:flex; gap:4px;">
                                        <button type="button" class="btn btn-sm btn-green" style="padding:2px 7px; font-size:10.5px;" onclick="event.stopPropagation(); approvePasswordReset('${esc(r.gvId)}', '${esc(r.id)}')">✓ Cấp lại (123456)</button>
                                        <button type="button" class="btn btn-sm" style="padding:2px 6px; font-size:10.5px;" onclick="event.stopPropagation(); dismissPasswordReset('${esc(r.id)}')">✕</button>
                                    </div>
                                </div>
                                <div class="notif-item-title">${esc(r.gvName || r.gvId)}</div>
                                <div class="notif-item-meta">${r.note ? esc(r.note) + ' • ' : ''}Gửi lúc ${esc(timeStr)}</div>
                            </div>
                        `;
                    }).join('')}
                `;
                listEl.insertBefore(frag, listEl.firstChild);

                // Cập nhật số badge đỏ trên Chuông
                const baseNum = parseInt(badge.getAttribute('data-base-cnt') || badge.textContent || '0', 10) || 0;
                const total = baseNum + pending.length;
                badge.textContent = total > 99 ? '99+' : String(total);
                badge.classList.toggle('show', total > 0);
            } finally {
                isUpdatingBell = false;
            }
        }

        // =====================================================================
        // 8. KHÓA GIAO DIỆN THEO VAI TRÒ (ẨN SAO LƯU JSON & THÊM NÚT ĐĂNG XUẤT)
        // =====================================================================
        function applyRoleSecurityUI() {
            const u = getCurrentUser();
            const privileged = isHeadOrTech(u);

            // 1. Ẩn khung Sao lưu & Khôi phục JSON đối với giảng viên thường (chỉ mở cho Trưởng Khoa & GV13)
            const backupBtn = document.querySelector('#tab-settings button[onclick*="backupJSON"]');
            if (backupBtn) {
                const backupPanel = backupBtn.closest('.panel');
                if (backupPanel) {
                    backupPanel.style.display = privileged ? 'block' : 'none';
                }
            }

            // 2. Đổi nút "Đăng nhập SĐT khác" trong Tab Cài đặt thành nút "🚪 Đăng xuất"
            const switchAccBtn = document.querySelector('#tab-settings button[onclick*="openRoleModal"]');
            if (switchAccBtn) {
                switchAccBtn.textContent = '🚪 Đăng xuất';
                switchAccBtn.onclick = function () { authLogout(); };
            }

            // 3. Đổi nhãn nút trên Drawer điện thoại
            const drawerAccBtn = document.querySelector('.drawer-item[onclick*="openRoleModal"]');
            if (drawerAccBtn) {
                drawerAccBtn.textContent = '👤 Tài khoản / Đăng xuất';
            }

            // 4. Hiển thị danh sách yêu cầu Quên mật khẩu ngay trong Trung tâm Bảo trì của GV13
            const maintBody = document.querySelector('#gv13-maintenance-panel .panel-body');
            if (maintBody) {
                let box = document.getElementById('tech-reset-requests-box');
                const pending = getPendingResetRequests();
                if (privileged && pending.length) {
                    if (!box) {
                        box = document.createElement('div');
                        box.id = 'tech-reset-requests-box';
                        box.className = 'auth-reset-box';
                        maintBody.insertBefore(box, maintBody.firstChild);
                    }
                    box.innerHTML = `
                        <div style="font-size:12.5px; font-weight:800; color:#9A3412; margin-bottom:6px;">
                            🔑 Giảng viên đang yêu cầu cấp lại mật khẩu (${pending.length})
                        </div>
                        ${pending.map(r => `
                            <div class="auth-reset-row">
                                <div>
                                    <strong>${esc(r.gvName || r.gvId)}</strong>
                                    ${r.note ? `<span style="color:#7C2D12;"> — ${esc(r.note)}</span>` : ''}
                                </div>
                                <div class="toolbar">
                                    <button type="button" class="btn btn-sm btn-green" onclick="approvePasswordReset('${esc(r.gvId)}', '${esc(r.id)}')">✓ Cấp lại (123456)</button>
                                    <button type="button" class="btn btn-sm" onclick="dismissPasswordReset('${esc(r.id)}')">✕ Bỏ qua</button>
                                </div>
                            </div>
                        `).join('')}
                    `;
                } else if (box) {
                    box.remove();
                }
            }
        }

        // =====================================================================
        // 9. BỌC CÁC HÀM LÕI & THEO DÕI ĐỒNG BỘ ĐÁM MÂY
        // =====================================================================
        function installAuthHooks() {
            window.openRoleModal = openPersonalAccountModal;
            window.changePersonalPassword = changePersonalPasswordExt;
            window.techResetUserPassword = techResetUserPasswordExt;

            // Bọc switchTab để luôn giữ khóa UI bảo mật khi chuyển tab
            const origSwitchTab = window.switchTab;
            if (typeof origSwitchTab === 'function' && !origSwitchTab.__wrappedAuth) {
                const wrapped = function () {
                    const res = origSwitchTab.apply(this, arguments);
                    applyRoleSecurityUI();
                    injectResetNotifsIntoBell();
                    return res;
                };
                wrapped.__wrappedAuth = true;
                window.switchTab = wrapped;
            }

            // Bọc toggleHeadNotif để luôn nạp các yêu cầu Quên mật khẩu khi mở chuông
            const origToggleNotif = window.toggleHeadNotif;
            if (typeof origToggleNotif === 'function' && !origToggleNotif.__wrappedAuth) {
                const wrappedNotif = function () {
                    const res = origToggleNotif.apply(this, arguments);
                    const badge = document.getElementById('head-notif-badge');
                    if (badge) badge.setAttribute('data-base-cnt', badge.textContent || '0');
                    injectResetNotifsIntoBell();
                    return res;
                };
                wrappedNotif.__wrappedAuth = true;
                window.toggleHeadNotif = wrappedNotif;
            }

            // Bọc techImpersonateUser (chỉ GV13 dùng khi hỗ trợ lỗi) để cập nhật phiên hợp lệ
            const origImp = window.techImpersonateUser;
            if (typeof origImp === 'function' && !origImp.__wrappedAuth) {
                const wrappedImp = function () {
                    const res = origImp.apply(this, arguments);
                    const cur = getCurrentUser();
                    if (cur) {
                        writeAuthSession(cur.id, cur.pwdVersion || 1, false);
                        applyRoleSecurityUI();
                        injectResetNotifsIntoBell();
                    }
                    return res;
                };
                wrappedImp.__wrappedAuth = true;
                window.techImpersonateUser = wrappedImp;
            }

            // Theo dõi trạng thái đồng bộ Google Sheets (khi tải xong từ đám mây -> xác thực lại phiên & mật khẩu mới nhất)
            const cloudPill = document.getElementById('cloud-sync-pill');
            if (cloudPill && typeof MutationObserver !== 'undefined') {
                const obsCloud = new MutationObserver(() => {
                    updateAuthSyncStatus();
                    if (cloudPill.classList.contains('synced')) {
                        const sess = readAuthSession();
                        if (sess && sess.gvId) {
                            validateActiveSession();
                        } else {
                            updateAuthLogo();
                            renderTechZaloLink();
                        }
                    }
                });
                obsCloud.observe(cloudPill, { attributes: true, childList: true, characterData: true, subtree: true });
            }

            // Theo dõi Chuông thông báo khi renderAll() cập nhật lại badge
            const notifList = document.getElementById('head-notif-list');
            if (notifList && typeof MutationObserver !== 'undefined') {
                const obsBell = new MutationObserver(() => {
                    if (isUpdatingBell) return;
                    const badge = document.getElementById('head-notif-badge');
                    if (badge && !notifList.querySelector('.auth-reset-notif-node')) {
                        badge.setAttribute('data-base-cnt', badge.textContent || '0');
                        injectResetNotifsIntoBell();
                    }
                });
                obsBell.observe(notifList, { childList: true });
            }
        }

        Object.assign(window, {
            authDoLogin,
            authLogout,
            authSwitchView,
            authSubmitForgot,
            authTogglePwdEye,
            authRefreshCloud,
            authSaveForcedPwd,
            approvePasswordReset,
            dismissPasswordReset
        });

        installAuthHooks();
        ensureAuthGateDOM();
        validateActiveSession();
    }

    try {
        if (window.KHOA_APP) {
            // Chờ sau khi window.onload chạy xong loadState() để đọc đúng dữ liệu
            if (document.readyState === 'complete') {
                setTimeout(initAuthAddon, 20);
            } else {
                window.addEventListener('load', function () {
                    setTimeout(initAuthAddon, 30);
                });
            }
        } else {
            window.addEventListener('load', function () {
                setTimeout(initAuthAddon, 50);
            });
        }
    } catch (err) {
        console.error('[addon-auth.js] Lỗi khởi tạo bảo mật:', err);
    }
})();