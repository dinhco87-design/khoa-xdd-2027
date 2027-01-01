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

    const VERSION_TAG = '1.2';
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
            /* 2. Nhãn "Sáng - Thứ Tư" / "Chiều - Thứ Tư" gọn đẹp, xếp dọc với ô ngày */
            #sched-items-body td.lg-ui-date-td {
                display: table-cell !important;
                vertical-align: middle !important;
                width: clamp(114px, 18%, 146px) !important;
                min-width: 114px !important;
                max-width: 146px !important;
                padding: 6px 8px !important;
                white-space: normal !important;
                box-sizing: border-box !important;
            }
            .lg-ui-date-wrap {
                display: flex;
                flex-direction: column;
                align-items: stretch;
                gap: 4px;
                width: 100%;
                box-sizing: border-box;
            }
            .lg-ui-day-lbl {
                display: block;
                font-size: 11px;
                font-weight: 800;
                color: #1E40AF;
                text-align: center;
                white-space: nowrap;
                cursor: pointer;
                user-select: none;
                line-height: 1.2;
            }
            .lg-ui-day-lbl:hover {
                text-decoration: underline;
                color: #8B1A1A;
            }
            /* Ô ngày nền xanh nhạt nổi bật, tự co giãn vừa cột khi kéo */
            #sched-items-body td.lg-ui-date-td input[type="date"] {
                width: 100% !important;
                min-width: 0 !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
                background-color: #EFF6FF !important;
                border: 1.5px solid #93C5FD !important;
                border-radius: 7px !important;
                padding: 4px 5px !important;
                font-size: 11.5px !important;
                font-weight: 700 !important;
                color: #1E3A8A !important;
                text-align: center !important;
            }
            #sched-items-body td.lg-ui-date-td.is-merged {
                background-color: #F8FAFC !important;
                vertical-align: middle !important;
                border-right: 1px solid #E2E8F0 !important;
            }
            #sched-items-body td.lg-ui-date-td.is-merged .lg-ui-day-lbl {
                margin-bottom: 3px;
            }
            #sched-items-body td.lg-ui-date-td input[type="date"]:focus {
                border-color: #1D4ED8 !important;
                background-color: #DBEAFE !important;
                outline: none !important;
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
            // (2) & (3) Duyệt từng dòng buổi giảng trong bảng & GỘP Ô NGÀY CHO SÁNG/CHIỀU CÙNG NGÀY
            const rows = Array.from(tbody.querySelectorAll('tr[data-sidx]'));
            // Reset rowspan cũ trước khi tính lại
            rows.forEach(function (tr) {
                const td = tr.querySelector('td.lg-ui-date-td');
                if (td) {
                    td.style.display = '';
                    td.removeAttribute('rowspan');
                    td.classList.remove('is-merged');
                }
            });

            rows.forEach(function (tr, rPos) {
                const idx = Number(tr.getAttribute('data-sidx'));
                const sess = (sc && Array.isArray(sc.sessions)) ? sc.sessions[idx] : null;
                if (!sess) return;

                const dateInp = tr.querySelector('input[type="date"]');
                const dateTd = dateInp ? dateInp.closest('td') : null;
                if (dateTd && dateInp) {
                    dateTd.classList.add('lg-ui-date-td');
                    const sessSelect = dateTd.querySelector('select');
                    if (sessSelect) sessSelect.classList.add('lg-ui-hide-sess');

                    const targetLabel = (sess.session === 'C' ? 'Chiều' : 'Sáng') + ' - ' + fmtDayWordVN(sess.date);
                    let wrap = dateTd.querySelector('.lg-ui-date-wrap');
                    if (!wrap) {
                        wrap = document.createElement('div');
                        wrap.className = 'lg-ui-date-wrap';
                        dateTd.insertBefore(wrap, dateTd.firstChild);
                    }

                    let lbl = dateTd.querySelector('.lg-ui-day-lbl');
                    if (!lbl) {
                        const oldTop = dateTd.querySelector('div:not(.lg-ui-date-wrap), strong');
                        if (oldTop && !oldTop.querySelector('input')) {
                            lbl = oldTop;
                            lbl.className = 'lg-ui-day-lbl';
                        } else {
                            lbl = document.createElement('div');
                            lbl.className = 'lg-ui-day-lbl';
                        }
                        lbl.title = 'Bấm để đổi nhanh Sáng / Chiều';
                        lbl.onclick = function () {
                            if (typeof window.updateSessionField === 'function') {
                                window.updateSessionField(idx, 'session', sess.session === 'C' ? 'S' : 'C');
                            }
                        };
                    }
                    if (lbl.textContent !== targetLabel) lbl.textContent = targetLabel;
                    if (lbl.parentNode !== wrap) wrap.appendChild(lbl);
                    if (dateInp.parentNode !== wrap) wrap.appendChild(dateInp);

                    // Gộp ô ngày (rowspan) nếu các dòng liền sau cùng ngày
                    if (rPos === 0 || !rows[rPos - 1]) {
                        // Tiếp tục tính ở dưới
                    }
                    const prevIdx = rPos > 0 ? Number(rows[rPos - 1].getAttribute('data-sidx')) : -1;
                    const prevSess = (prevIdx >= 0 && sc && Array.isArray(sc.sessions)) ? sc.sessions[prevIdx] : null;
                    if (prevSess && prevSess.date === sess.date) {
                        // Đã được gộp vào dòng đầu tiên của ngày này -> ẩn ô dateTd dòng sau
                        dateTd.style.display = 'none';
                    } else {
                        let spanCount = 1;
                        const groupIdxs = [idx];
                        for (let k = rPos + 1; k < rows.length; k++) {
                            const nextIdx = Number(rows[k].getAttribute('data-sidx'));
                            const nextSess = (sc && Array.isArray(sc.sessions)) ? sc.sessions[nextIdx] : null;
                            if (nextSess && nextSess.date === sess.date) {
                                spanCount++;
                                groupIdxs.push(nextIdx);
                            } else {
                                break;
                            }
                        }
                        if (spanCount > 1) {
                            dateTd.setAttribute('rowspan', String(spanCount));
                            dateTd.classList.add('is-merged');
                            // Đổi nhãn thành "Sáng & Chiều - Thứ ..." hoặc "Thứ ..."
                            lbl.textContent = 'Sáng & Chiều - ' + fmtDayWordVN(sess.date);
                            // Khi đổi ngày ở ô gộp, cập nhật luôn cho toàn bộ buổi trong ngày đó
                            dateInp.onchange = function () {
                                const newDate = dateInp.value;
                                if (!newDate) return;
                                pushUndoSnapshot();
                                groupIdxs.forEach(function (gi) {
                                    if (sc.sessions[gi]) sc.sessions[gi].date = newDate;
                                });
                                if (typeof APP.saveState === 'function') APP.saveState();
                                if (typeof window.renderActiveScheduleEditorExt === 'function') window.renderActiveScheduleEditorExt();
                                if (typeof window.renderScheduleA4 === 'function') window.renderScheduleA4();
                                if (typeof window.renderDashboard === 'function') window.renderDashboard();
                                schedulePatch(30);
                            };
                        }
                    }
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