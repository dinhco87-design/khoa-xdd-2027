/**
 * =========================================================================
 * GÓI CẮM RỜI: 4 NÂNG CẤP GIAO DIỆN & UNDO CHO LỊCH GIẢNG
 * (addon-lichgiang-ui.js — v1.0 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Ưu điểm an toàn tuyệt đối:
 *  - KHÔNG đụng sửa 1 dòng nào vào addon-lichgiang.js (v6.4 đang chạy ổn).
 *  - Tự động áp dụng 4 điều chỉnh bằng CSS + DOM Observer nhẹ nhàng:
 *      1. Đưa nút "📄 Mở PDF gốc" lên góc trên cùng bên phải của ô lịch.
 *      2. Ẩn ô chọn Sáng/Chiều bị chìm phía sau; đổi nhãn thành
 *         "Sáng - Thứ Tư", "Chiều - Thứ Tư", ... (bấm để đổi nhanh Sáng/Chiều).
 *      3. Gom 2 hình tam giác ▲ ▼ xếp dọc gọn gàng cạnh nút 🧩 và 🗑️.
 *      4. Gắn nút Undo (↩️) ngay liền trước chữ "Sửa" trên tiêu đề bảng.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.0';
    const STYLE_ID = 'addon-lichgiang-ui-css';
    const MAX_UNDO_STEPS = 25;

    let isInitialized = false;
    let initAttempts = 0;
    let isPatching = false;
    let patchTimer = null;
    let undoStack = [];
    let isUndoing = false;

    function getApp() {
        return window.KHOA_APP || null;
    }

    function toast(msg) {
        const APP = getApp();
        if (APP && typeof APP.showToast === 'function') {
            APP.showToast(msg);
            return;
        }
        const el = document.getElementById('toast');
        if (!el) return;
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el.__lguiTimer);
        el.__lguiTimer = setTimeout(function () { el.style.display = 'none'; }, 2800);
    }

    function getActiveSchedule() {
        const APP = getApp();
        if (!APP || typeof APP.getActiveSchedule !== 'function') return null;
        return APP.getActiveSchedule();
    }

    function fmtDayWordVN(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        return ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][d.getDay()] || '';
    }

    // =========================================================================
    // 1. NẠP CSS RIÊNG (KHÔNG ẢNH HƯỞNG LOGIC LỊCH GIẢNG v6.4)
    // =========================================================================
    function ensureStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            /* 1. Đưa "📄 Mở PDF gốc" lên góc trên cùng bên phải của thẻ lịch */
            #tab-schedule .sched-card {
                position: relative !important;
            }
            #tab-schedule .sched-card .ext-pdf-card-link {
                position: absolute !important;
                top: 9px !important;
                right: 9px !important;
                margin: 0 !important;
                padding: 3px 8px !important;
                font-size: 10.8px !important;
                z-index: 3 !important;
            }

            /* 2. Nhãn "Sáng - Thứ Tư" / "Chiều - Thứ Tư" gọn đẹp, bấm để đổi nhanh */
            .lg-ui-day-lbl {
                display: inline-block;
                font-size: 11px;
                font-weight: 800;
                color: #1E40AF;
                margin-bottom: 3px;
                white-space: nowrap;
                cursor: pointer;
                user-select: none;
            }
            .lg-ui-day-lbl:hover {
                text-decoration: underline;
                color: #8B1A1A;
            }
            /* Ẩn ô chọn Sáng/Chiều bị chìm phía sau */
            #sched-items-body select.lg-ui-hide-sess {
                display: none !important;
            }

            /* 3. Gom cụm 🧩 + [▲/▼ xếp dọc] + 🗑️ thật khoa học */
            .lg-ui-action-cluster {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                vertical-align: middle;
            }
            .lg-ui-tri-stack {
                display: inline-flex;
                flex-direction: column;
                gap: 1px;
                vertical-align: middle;
            }
            .lg-ui-tri-stack .btn-icon {
                width: 24px !important;
                height: 18px !important;
                padding: 0 !important;
                font-size: 9px !important;
                line-height: 1 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
            }

            /* 4. Nút Undo (↩️) nằm liền trước chữ "Sửa" trên tiêu đề bảng */
            .lg-ui-undo-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                border-radius: 6px;
                padding: 2px 6px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                margin-right: 6px;
                vertical-align: middle;
                line-height: 1.2;
            }
            .lg-ui-undo-btn:hover:not(:disabled) {
                border-color: #8B1A1A;
                color: #8B1A1A;
                background: #FEF2F2;
            }
            .lg-ui-undo-btn:disabled {
                opacity: 0.4;
                cursor: default;
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 2. QUẢN LÝ LỊCH SỬ HOÀN TÁC (UNDO)
    // =========================================================================
    function pushUndoSnapshot() {
        if (isUndoing) return;
        const sc = getActiveSchedule();
        if (!sc || !Array.isArray(sc.sessions)) return;
        undoStack.push({
            schedId: sc.id,
            sessions: JSON.parse(JSON.stringify(sc.sessions)),
            fromDate: sc.fromDate || '',
            toDate: sc.toDate || ''
        });
        if (undoStack.length > MAX_UNDO_STEPS) undoStack.shift();
        updateUndoBtnState();
    }

    function updateUndoBtnState() {
        const btn = document.getElementById('lg-ui-btn-undo');
        if (btn) btn.disabled = undoStack.length === 0;
    }

    function doUndo() {
        if (!undoStack.length) {
            toast('Chưa có thao tác nào để hoàn tác (Undo).');
            return;
        }
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st || !Array.isArray(st.schedules)) return;

        const snap = undoStack.pop();
        const sc = st.schedules.find(function (x) { return x && x.id === snap.schedId; });
        if (!sc) {
            updateUndoBtnState();
            return;
        }

        isUndoing = true;
        try {
            sc.sessions = snap.sessions;
            sc.fromDate = snap.fromDate;
            sc.toDate = snap.toDate;
            if (typeof APP.saveState === 'function') APP.saveState();
            if (typeof window.renderActiveScheduleEditorExt === 'function') window.renderActiveScheduleEditorExt();
            if (typeof window.renderScheduleA4 === 'function') window.renderScheduleA4();
            if (typeof window.renderDashboard === 'function') window.renderDashboard();
            updateUndoBtnState();
            toast('↩️ Đã hoàn tác (Undo) thao tác trước đó!');
        } finally {
            isUndoing = false;
            schedulePatch(30);
        }
    }

    function wrapUndoMutators() {
        const mutators = [
            'updateSessionField',
            'updateSessionHoursInline',
            'onSessionLecturerChange',
            'moveSingleSessionExt',
            'moveSelectedSessions',
            'deleteSession',
            'saveAddSession'
        ];
        mutators.forEach(function (fnName) {
            const orig = window[fnName];
            if (typeof orig !== 'function' || orig.__lguiUndoWrapped) return;
            const wrapped = function () {
                pushUndoSnapshot();
                const res = orig.apply(this, arguments);
                schedulePatch(30);
                return res;
            };
            wrapped.__lguiUndoWrapped = true;
            window[fnName] = wrapped;
        });
    }

    // =========================================================================
    // 3. ÁP DỤNG 4 ĐIỀU CHỈNH GIAO DIỆN LÊN DOM ĐANG HIỂN THỊ
    // =========================================================================
    function applyAllEnhancements() {
        if (isPatching) return;
        isPatching = true;
        try {
            const sc = getActiveSchedule();
            const tbody = document.getElementById('sched-items-body');
            if (!tbody) return;

            // (4) Gắn nút Undo (↩️) ngay liền trước chữ "Sửa" trên tiêu đề bảng
            const table = tbody.closest('table');
            const theadTr = table ? table.querySelector('thead tr') : null;
            if (theadTr && theadTr.lastElementChild) {
                const lastTh = theadTr.lastElementChild;
                if (!document.getElementById('lg-ui-btn-undo')) {
                    const undoBtn = document.createElement('button');
                    undoBtn.type = 'button';
                    undoBtn.id = 'lg-ui-btn-undo';
                    undoBtn.className = 'lg-ui-undo-btn';
                    undoBtn.title = 'Hoàn tác thao tác trước đó (Undo)';
                    undoBtn.innerHTML = '↩️';
                    undoBtn.onclick = function (ev) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        doUndo();
                    };
                    lastTh.insertBefore(undoBtn, lastTh.firstChild);
                }
                updateUndoBtnState();
            }

            // (2) & (3) Duyệt từng dòng buổi giảng trong bảng
            const rows = Array.from(tbody.querySelectorAll('tr[data-sidx]'));
            rows.forEach(function (tr) {
                const idx = Number(tr.getAttribute('data-sidx'));
                const sess = (sc && Array.isArray(sc.sessions)) ? sc.sessions[idx] : null;
                if (!sess) return;

                // (2) Bỏ/ẩn ô select Sáng/Chiều bị đè, hiện "Sáng - Thứ Tư" / "Chiều - Thứ Tư"
                const dateTd = tr.querySelector('input[type="date"]') ? tr.querySelector('input[type="date"]').closest('td') : null;
                if (dateTd) {
                    const sessSelect = dateTd.querySelector('select');
                    if (sessSelect) sessSelect.classList.add('lg-ui-hide-sess');

                    const targetLabel = (sess.session === 'C' ? 'Chiều' : 'Sáng') + ' - ' + fmtDayWordVN(sess.date);
                    let lbl = dateTd.querySelector('.lg-ui-day-lbl');
                    if (!lbl) {
                        // Tận dụng thẻ <div>/<strong> hiển thị thứ cũ phía trên ô ngày nếu có
                        const oldTop = dateTd.querySelector('div, strong');
                        if (oldTop && !oldTop.querySelector('input')) {
                            lbl = oldTop;
                            lbl.className = 'lg-ui-day-lbl';
                        } else {
                            lbl = document.createElement('div');
                            lbl.className = 'lg-ui-day-lbl';
                            dateTd.insertBefore(lbl, dateTd.firstChild);
                        }
                        lbl.title = 'Bấm để đổi nhanh Sáng / Chiều';
                        lbl.onclick = function () {
                            if (typeof window.updateSessionField === 'function') {
                                window.updateSessionField(idx, 'session', sess.session === 'C' ? 'S' : 'C');
                            }
                        };
                    }
                    if (lbl.textContent !== targetLabel) lbl.textContent = targetLabel;
                }

                // (3) Gom 2 hình tam giác ▲ ▼ xếp dọc trong cụm thao tác cột cuối
                const actionTd = tr.lastElementChild;
                if (actionTd && !actionTd.querySelector('.lg-ui-tri-stack')) {
                    const btns = Array.from(actionTd.querySelectorAll('button'));
                    const upBtn = btns.find(function (b) { return (b.textContent || '').trim() === '▲'; });
                    const downBtn = btns.find(function (b) { return (b.textContent || '').trim() === '▼'; });
                    if (upBtn && downBtn) {
                        const stack = document.createElement('span');
                        stack.className = 'lg-ui-tri-stack';
                        upBtn.parentNode.insertBefore(stack, upBtn);
                        stack.appendChild(upBtn);
                        stack.appendChild(downBtn);
                    }
                    if (!actionTd.querySelector('.lg-ui-action-cluster')) {
                        const cluster = document.createElement('div');
                        cluster.className = 'lg-ui-action-cluster';
                        while (actionTd.firstChild) cluster.appendChild(actionTd.firstChild);
                        actionTd.appendChild(cluster);
                    }
                }
            });
        } catch (err) {
            console.warn('[addon-lichgiang-ui.js] Lỗi áp dụng giao diện:', err);
        } finally {
            isPatching = false;
        }
    }

    function schedulePatch(delay) {
        clearTimeout(patchTimer);
        patchTimer = setTimeout(applyAllEnhancements, delay !== undefined ? delay : 30);
    }

    function init() {
        if (isInitialized) return;
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 50) setTimeout(init, 180);
            return;
        }
        isInitialized = true;

        ensureStyles();
        wrapUndoMutators();
        applyAllEnhancements();

        if (typeof MutationObserver !== 'undefined') {
            const tbody = document.getElementById('sched-items-body');
            if (tbody) {
                const obs = new MutationObserver(function () {
                    if (!isPatching) schedulePatch(20);
                });
                obs.observe(tbody, { childList: true });
            }
        }

        window.lgUiGetVersion = function () { return VERSION_TAG; };
        window.lgUiUndo = doUndo;
        console.info('[addon-lichgiang-ui.js] v' + VERSION_TAG + ' (4 nâng cấp giao diện & Undo — giữ nguyên v6.4) đã kích hoạt.');
    }

    if (document.readyState === 'complete') setTimeout(init, 50);
    else window.addEventListener('load', function () { setTimeout(init, 100); });
})();