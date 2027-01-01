/**
 * =========================================================================
 * GÓI CẮM RỜI: 4 NÂNG CẤP GIAO DIỆN & UNDO CHO LỊCH GIẢNG
 * (addon-lichgiang-ui.js — v1.3 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản ĐẦY ĐỦ 100% — KHÔNG rút gọn, KHÔNG đụng sửa addon-lichgiang.js v6.4.
 *  1. Đưa nút "📄 Mở PDF gốc" lên góc trên cùng bên phải của thẻ lịch.
 *  2. Ẩn ô chọn Sáng/Chiều bị đè phía sau; tự động gộp ô ngày (rowspan)
 *     nằm chính giữa 2 buổi Sáng & Chiều cùng ngày (nền xanh nhạt nổi bật,
 *     co giãn linh hoạt theo cột khi kéo).
 *  3. Gom 2 hình tam giác ▲ ▼ xếp dọc trên 1 cột cạnh 🧩 và 🗑️.
 *  4. Gắn nút Undo (↩️) ngay liền trước chữ "Sửa" trên tiêu đề bảng.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.8';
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

    function getActiveSchedule() {
        const APP = getApp();
        if (APP && typeof APP.getActiveSchedule === 'function') {
            return APP.getActiveSchedule();
        }
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st || !Array.isArray(st.schedules)) return null;
        return st.schedules.find(function (s) { return s && s.id === st.activeScheduleId; }) || st.schedules[0] || null;
    }

    function fmtDayWordVN(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        return ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][d.getDay()] || '';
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
        clearTimeout(el.__lgUiTimer);
        el.__lgUiTimer = setTimeout(function () { el.style.display = 'none'; }, 3000);
    }

    // =========================================================================
    // 1. NẠP CSS
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            document.head.appendChild(style);
        }
        style.textContent = `
            /* 1. Đưa nút "📄 Mở PDF gốc" xuống góc dưới bên phải, cùng hàng với "✓ Không trùng lịch" */
            .sched-card {
                position: relative !important;
                padding-bottom: 12px !important;
            }
            .ext-pdf-card-link.is-top-right {
                position: static !important;
                display: inline-flex !important;
                align-items: center !important;
                float: right !important;
                margin-top: 2px !important;
                padding: 3px 9px !important;
                font-size: 11px !important;
            }

            /* 3. Cột thao tác cuối: gọn gàng chỉ giữ lại nút thùng rác 🗑️ */
            .lg-ui-action-cluster {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                vertical-align: middle;
            }
            .lg-ui-hide-btn {
                display: none !important;
            }
            .lg-ui-tri-stack {
                display: none !important;
            }
            #sched-items-body td.lg-ui-date-td.is-merged {
                background-color: #F8FAFC !important;
                vertical-align: middle !important;
                border-right: 1px solid #E2E8F0 !important;
            }
            /* Bắt buộc ẩn hẳn ô ngày bị gộp rowspan (ưu tiên cao hơn mọi rule display: table-cell) */
            #sched-items-body td.lg-ui-date-td.is-merged-hidden {
                display: none !important;
                width: 0 !important;
                padding: 0 !important;
                border: none !important;
            }
            #sched-items-body td.lg-ui-sess-td {
                display: table-cell;
                vertical-align: middle !important;
                text-align: center !important;
                width: 64px;
                min-width: 56px;
                max-width: 76px;
                padding: 6px 6px !important;
                font-size: 12px !important;
                font-weight: 800 !important;
                color: #1E3A8A !important;
                background-color: #FFFFFF !important;
                border-right: 1px solid #E2E8F0 !important;
                cursor: pointer;
                user-select: none;
                white-space: nowrap !important;
            }
            #sched-items-body td.lg-ui-sess-td:hover {
                background-color: #EFF6FF !important;
                color: #8B1A1A !important;
            }
            /* Giữ cố định độ rộng cột thao tác cuối để không phình/lệch khi ẩn 3 nút */
            #sched-items-body td.lg-ui-action-td {
                width: 48px !important;
                min-width: 48px !important;
                max-width: 54px !important;
                text-align: center !important;
                vertical-align: middle !important;
                padding: 6px 4px !important;
            }
            #sched-items-body td.lg-ui-sess-td:hover {
                background-color: #EFF6FF !important;
                color: #8B1A1A !important;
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
                line-height: 1.25;
            }
            .lg-ui-day-lbl:hover {
                text-decoration: underline;
                color: #8B1A1A;
            }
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

            /* Responsive điện thoại: thu gọn cột Ngày / Buổi / Nội dung / Xóa, không vỡ hàng */
            @media (max-width: 768px) {
                #sched-items-body td.lg-ui-date-td {
                    width: 96px !important;
                    min-width: 92px !important;
                    max-width: 112px !important;
                    padding: 5px 4px !important;
                }
                .lg-ui-day-lbl {
                    font-size: 10.5px !important;
                }
                #sched-items-body td.lg-ui-date-td input[type="date"] {
                    font-size: 10.5px !important;
                    padding: 3px 3px !important;
                }
                #sched-items-body td.lg-ui-sess-td {
                    width: 48px !important;
                    min-width: 44px !important;
                    max-width: 54px !important;
                    padding: 5px 3px !important;
                    font-size: 11px !important;
                }
                #sched-items-body td.lg-ui-action-td {
                    width: 40px !important;
                    min-width: 40px !important;
                    max-width: 44px !important;
                    padding: 4px 2px !important;
                }
                #sched-items-body td:not(.drag-cell):not(.lg-ui-date-td):not(.lg-ui-sess-td):not(.lg-ui-action-td) .select {
                    min-width: 0 !important;
                    font-size: 11.5px !important;
                }
            }
        `;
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
            schedulePatch(30);
            toast('↩️ Đã hoàn tác (Undo) thao tác trước đó!');
        } finally {
            isUndoing = false;
        }
    }

    function wrapUndoMutators() {
        const fnNames = [
            'updateSessionField', 'updateSessionHoursInline', 'deleteSession',
            'moveSingleSessionExt', 'moveSelectedSessions', 'onSessionDrop',
            'onSessionLecturerChange', 'saveAddSession'
        ];
        fnNames.forEach(function (name) {
            const orig = window[name];
            if (typeof orig !== 'function' || orig.__lgUiUndoWrapped) return;
            const wrapped = function () {
                pushUndoSnapshot();
                const res = orig.apply(this, arguments);
                schedulePatch(35);
                return res;
            };
            wrapped.__lgUiUndoWrapped = true;
            window[name] = wrapped;
        });

        // Nâng cấp thêm buổi: tự động chèn (sắp xếp) đúng vị trí ngày/buổi đã chọn thay vì đưa về cuối
        const origSaveAdd = window.saveAddSession;
        if (typeof origSaveAdd === 'function' && !origSaveAdd.__lgUiSortWrapped) {
            const wrappedAdd = function () {
                pushUndoSnapshot();
                const res = origSaveAdd.apply(this, arguments);
                const sc = getActiveSchedule();
                if (sc && Array.isArray(sc.sessions) && sc.sessions.length > 1) {
                    sc.sessions.sort(function (a, b) {
                        const da = String(a.date || '');
                        const db = String(b.date || '');
                        if (da !== db) return da.localeCompare(db);
                        const sa = a.session === 'C' ? 1 : 0;
                        const sb = b.session === 'C' ? 1 : 0;
                        return sa - sb;
                    });
                    const dates = sc.sessions.map(function (x) { return x.date; }).filter(Boolean).sort();
                    if (dates.length) {
                        sc.fromDate = dates[0];
                        sc.toDate = dates[dates.length - 1];
                    }
                    const APP = getApp();
                    if (APP && typeof APP.saveState === 'function') APP.saveState();
                    if (typeof window.renderActiveScheduleEditorExt === 'function') window.renderActiveScheduleEditorExt();
                    if (typeof window.renderScheduleA4 === 'function') window.renderScheduleA4();
                    if (typeof window.renderDashboard === 'function') window.renderDashboard();
                }
                schedulePatch(35);
                return res;
            };
            wrappedAdd.__lgUiSortWrapped = true;
            wrappedAdd.__lgUiUndoWrapped = true;
            window.saveAddSession = wrappedAdd;
        }
    }

    // =========================================================================
    // 3. ÁP DỤNG 4 NÂNG CẤP GIAO DIỆN & GỘP Ô NGÀY SÁNG - CHIỀU
    // =========================================================================
    function applyAllEnhancements() {
        if (isPatching) return;
        isPatching = true;
        try {
            const APP = getApp();
            const sc = getActiveSchedule();
            const tbody = document.getElementById('sched-items-body');
            if (!tbody) return;

            // Đảm bảo khung Dàn lịch tự động luôn hiển thị với lịch nội bộ có quyền sửa
            const autoPanel = document.getElementById('auto-sched-panel');
            if (autoPanel && sc && !sc.isExternalSchedule && sc.hp !== 'CT_CU') {
                const u = APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null;
                const canEdit = APP && typeof APP.canEditSchedule === 'function' ? APP.canEditSchedule(sc) : true;
                if (u && canEdit) {
                    autoPanel.style.display = 'block';
                }
            }

            // (1) Gắn nút Undo (↩️) ngay liền trước chữ "Sửa" trên tiêu đề bảng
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
                    undoBtn.textContent = '↩️';
                    undoBtn.onclick = function (ev) {
                        ev.stopPropagation();
                        doUndo();
                    };
                    lastTh.insertBefore(undoBtn, lastTh.firstChild);
                }
                updateUndoBtnState();

                // Gộp tiêu đề "Ngày / Buổi" thành colspan="2" để phủ đều cả 2 cột Ngày & Buổi độc lập
                const thDate = Array.from(theadTr.children).find(function (th) {
                    return /ngày\s*\/?\s*buổi/i.test((th.textContent || '').trim());
                });
                if (thDate && thDate.getAttribute('colspan') !== '2') {
                    thDate.setAttribute('colspan', '2');
                    thDate.style.textAlign = 'center';
                }
            }

            // (2) & (3) Duyệt từng dòng buổi giảng: tách riêng cột Ngày (rowspan) và cột Buổi (Sáng / Chiều độc lập)
            const rows = Array.from(tbody.querySelectorAll('tr[data-sidx]'));
            rows.forEach(function (tr) {
                const td = tr.querySelector('td.lg-ui-date-td');
                if (td) {
                    td.style.display = '';
                    td.removeAttribute('rowspan');
                    td.classList.remove('is-merged', 'is-merged-hidden');
                }
                // Dọn các ô buổi thừa nếu có render lại từ DOM cũ
                const extraSessTds = Array.from(tr.querySelectorAll('td.lg-ui-sess-td'));
                if (extraSessTds.length > 1) {
                    extraSessTds.slice(1).forEach(function (n) { n.remove(); });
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

                    const dayWordLabel = fmtDayWordVN(sess.date);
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
                    }
                    if (lbl.textContent !== dayWordLabel) lbl.textContent = dayWordLabel;
                    lbl.title = '';
                    lbl.onclick = null;
                    if (lbl.parentNode !== wrap) wrap.appendChild(lbl);
                    if (dateInp.parentNode !== wrap) wrap.appendChild(dateInp);

                    // Tạo hoặc cập nhật cột Buổi (Sáng / Chiều) độc lập ngay bên cạnh cột Ngày
                    let sessTd = tr.querySelector('td.lg-ui-sess-td');
                    if (!sessTd) {
                        sessTd = document.createElement('td');
                        sessTd.className = 'lg-ui-sess-td';
                        sessTd.title = 'Bấm để đổi nhanh Sáng / Chiều';
                        dateTd.parentNode.insertBefore(sessTd, dateTd.nextSibling);
                    }
                    const sessTxt = sess.session === 'C' ? 'Chiều' : 'Sáng';
                    if (sessTd.textContent !== sessTxt) sessTd.textContent = sessTxt;
                    sessTd.onclick = function () {
                        if (typeof window.updateSessionField === 'function') {
                            window.updateSessionField(idx, 'session', sess.session === 'C' ? 'S' : 'C');
                        }
                    };

                    // Gộp ô ngày (rowspan) nếu các dòng liền sau cùng ngày
                    const prevIdx = rPos > 0 ? Number(rows[rPos - 1].getAttribute('data-sidx')) : -1;
                    const prevSess = (prevIdx >= 0 && sc && Array.isArray(sc.sessions)) ? sc.sessions[prevIdx] : null;
                    if (prevSess && prevSess.date === sess.date) {
                        dateTd.classList.add('is-merged-hidden');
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
                            dateInp.onchange = function () {
                                const newDate = dateInp.value;
                                if (!newDate) return;
                                pushUndoSnapshot();
                                groupIdxs.forEach(function (gi) {
                                    if (sc.sessions[gi]) sc.sessions[gi].date = newDate;
                                });
                                if (APP && typeof APP.saveState === 'function') APP.saveState();
                                if (typeof window.renderActiveScheduleEditorExt === 'function') window.renderActiveScheduleEditorExt();
                                if (typeof window.renderScheduleA4 === 'function') window.renderScheduleA4();
                                if (typeof window.renderDashboard === 'function') window.renderDashboard();
                                schedulePatch(30);
                            };
                        }
                    }
                }

                // (3) Ẩn 3 nút 🧩, ▲, ▼ — chỉ giữ lại nút thùng rác 🗑️ cho thoáng bảng
                const actionTd = tr.lastElementChild;
                if (actionTd) {
                    actionTd.classList.add('lg-ui-action-td');
                    const btns = Array.from(actionTd.querySelectorAll('button'));
                    btns.forEach(function (b) {
                        const txt = (b.textContent || '').trim();
                        if (txt === '🧩' || txt === '▲' || txt === '▼') {
                            b.classList.add('lg-ui-hide-btn');
                        }
                    });
                    if (!actionTd.querySelector('.lg-ui-action-cluster')) {
                        const cluster = document.createElement('div');
                        cluster.className = 'lg-ui-action-cluster';
                        while (actionTd.firstChild) cluster.appendChild(actionTd.firstChild);
                        actionTd.appendChild(cluster);
                    }
                    actionTd.style.textAlign = 'center';
                    actionTd.style.width = '';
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
        console.info('[addon-lichgiang-ui.js] v' + VERSION_TAG + ' FULL (4 nâng cấp giao diện, gộp ô ngày & Undo) đã kích hoạt.');
    }

    if (document.readyState === 'complete') setTimeout(init, 50);
    else window.addEventListener('load', function () { setTimeout(init, 100); });
})();