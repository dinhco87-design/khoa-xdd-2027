/**
 * =========================================================================
 * GÓI MỞ RỘNG NÂNG CẤP TÍNH NĂNG LỊCH GIẢNG (addon-lichgiang.js)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Tính năng tích hợp (không cần sửa nhiều chỗ trong index.html):
 *  1. Chuẩn hóa hiển thị đầy đủ chức danh/ngạch: ThS. GVC, ThS. GV, TS. GVC...
 *  2. Mời giảng viên ngoài: tự nhập Họ tên, Đơn vị công tác, SĐT & lưu danh bạ.
 *  3. Bổ sung trường Phòng học / Giảng đường (hiển thị chuẩn trên bản in A4).
 *  4. Chọn vùng (Shift + Click), chọn nhanh cả cụm bài (🧩) & di chuyển lên/xuống.
 *  5. Kéo thả chuột trực tiếp (⠿) cho 1 buổi hoặc nguyên cụm bài + tự nối ngày.
 *  6. Chuẩn hóa bản xem trước & xuất A4 theo mẫu Lịch giảng thực tế 2027
 *     (Thứ bằng chữ, Buổi Sáng/Chiều, SĐT dấu chấm, cùng GV ghi "Như trên").
 * =========================================================================
 */
(function () {
    'use strict';

    // Trạng thái nội bộ của gói mở rộng
    let selectedSessionIdxs = new Set();
    let lastCheckedSessionIdx = null;
    let dragSessionIdxs = [];
    let autoKeepDatesOnMove = true;
    let autoDragLessonGroup = true;
    let isInitialized = false;

    /**
     * Nạp tự động bộ CSS cho thanh thao tác cụm, tay nắm kéo-thả & thẻ khách mời
     */
    function injectAddonStyles() {
        if (document.getElementById('addon-lichgiang-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-lichgiang-css';
        style.textContent = `
            .sched-bulk-bar {
                display: none;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 12px;
                background: #FEF3C7;
                border-bottom: 1.5px solid #F59E0B;
                font-size: 12px;
            }
            .sched-bulk-bar.show { display: flex; }

            .sched-drag-opts {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 12px;
                padding: 7px 12px;
                background: #F8FAFC;
                border-bottom: 1px solid var(--border, #E2E8F0);
                font-size: 11.5px;
                color: var(--text-muted, #475569);
            }

            .drag-cell {
                width: 54px;
                text-align: center;
                vertical-align: middle !important;
                white-space: nowrap;
                user-select: none;
            }

            .drag-handle {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 24px;
                height: 26px;
                border-radius: 5px;
                cursor: grab;
                color: #64748B;
                font-size: 15px;
                font-weight: 800;
                vertical-align: middle;
                transition: background 0.15s ease, color 0.15s ease;
            }
            .drag-handle:hover {
                background: #E2E8F0;
                color: var(--red, #8B1A1A);
            }
            .drag-handle:active { cursor: grabbing; }

            tr.sched-row-selected td {
                background: #FEF3C7 !important;
            }
            tr.sched-row-dragging {
                opacity: 0.42;
                background: #E2E8F0 !important;
            }
            tr.sched-drop-above td {
                border-top: 3px solid var(--red, #8B1A1A) !important;
            }
            tr.sched-drop-below td {
                border-bottom: 3px solid var(--red, #8B1A1A) !important;
            }

            .guest-tag {
                display: inline-flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
                margin-top: 4px;
                padding: 3px 7px;
                border-radius: 6px;
                background: #EFF6FF;
                border: 1px solid #BFDBFE;
                color: #1E40AF;
                font-size: 11px;
            }

            .sess-slot-row {
                display: flex;
                align-items: center;
                gap: 4px;
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Nâng cấp khung DOM bảng danh sách buổi giảng (chèn thanh chọn cụm & cột chọn)
     * Thực hiện an toàn, chỉ chạy 1 lần dù gọi lại nhiều lần
     */
    function ensureScheduleEditorDOM() {
        const tbody = document.getElementById('sched-items-body');
        if (!tbody) return;
        const table = tbody.closest('table');
        const tableWrap = tbody.closest('.table-wrap');
        const panel = tbody.closest('.panel');
        if (!table || !tableWrap || !panel) return;

        // Cập nhật tiêu đề khung danh sách
        const titleEl = panel.querySelector('.panel-title');
        if (titleEl) {
            titleEl.textContent = 'Danh sách buổi giảng (Chọn cụm 🧩 / Kéo thả ⠿ / Mời ngoài)';
        }

        // Chèn thanh tùy chọn kéo thả thông minh
        if (!document.getElementById('sched-drag-opts')) {
            const optsDiv = document.createElement('div');
            optsDiv.id = 'sched-drag-opts';
            optsDiv.className = 'sched-drag-opts';
            optsDiv.innerHTML = `
                <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-weight:700; color:var(--navy);">
                    <input type="checkbox" id="chk-keep-dates" checked onchange="setMoveOptions()"> Tự giữ khung ngày/buổi khi kéo thả
                </label>
                <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-weight:700; color:var(--red);">
                    <input type="checkbox" id="chk-drag-cluster" checked onchange="setMoveOptions()"> Kéo 1 bài tự kéo kèm 'Tiếp theo'
                </label>
            `;
            panel.insertBefore(optsDiv, tableWrap);
        }

        // Chèn thanh công cụ thao tác hàng loạt cho vùng/cụm đang chọn
        if (!document.getElementById('sched-bulk-bar')) {
            const bulkDiv = document.createElement('div');
            bulkDiv.id = 'sched-bulk-bar';
            bulkDiv.className = 'sched-bulk-bar';
            bulkDiv.innerHTML = `
                <strong id="sched-bulk-count" style="color:#92400E;">Đang chọn 0 buổi</strong>
                <div class="toolbar">
                    <button type="button" class="btn btn-sm" onclick="moveSelectedSessions(-1)">⬆ Đưa cụm lên</button>
                    <button type="button" class="btn btn-sm" onclick="moveSelectedSessions(1)">⬇ Đưa cụm xuống</button>
                    <button type="button" class="btn btn-sm btn-blue" onclick="openBulkLecturerModal()">👤 Đổi GV cả cụm</button>
                    <button type="button" class="btn btn-sm" onclick="clearSessionSelection()">✕ Bỏ chọn</button>
                </div>
            `;
            panel.insertBefore(bulkDiv, tableWrap);
        }

        // Chèn cột checkbox chọn tất cả ở đầu bảng
        const theadRow = table.querySelector('thead tr');
        if (theadRow && !document.getElementById('sched-th-select')) {
            const th = document.createElement('th');
            th.id = 'sched-th-select';
            th.className = 'drag-cell';
            th.innerHTML = `<input type="checkbox" id="chk-select-all-sess" title="Chọn tất cả buổi" onchange="toggleSelectAllSessions(this.checked)">`;
            theadRow.insertBefore(th, theadRow.firstChild);
        }
    }

    /**
     * Khởi chạy gói mở rộng và gắn vào Cổng kết nối window.KHOA_APP
     */
    function initAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.hook !== 'function') {
            console.warn('[addon-lichgiang.js] Chưa tìm thấy window.KHOA_APP. Vui lòng kiểm tra Bước 1 trong index.html.');
            return;
        }
        isInitialized = true;

        injectAddonStyles();
        ensureScheduleEditorDOM();

        const {
            getState, saveState, openModal, closeModal, showToast, esc, normalizePhone,
            campusLabel, formatDateLocalISO, parseLocalDate, fmtDateVN, fmtShortDateVN,
            getCurrentUser, isAdminOrTechSupport, canEditSchedule, getActiveSchedule,
            checkLecturerConflicts, getScheduleConflictsSummary,
            renderAll, renderScheduleList, renderNotificationsBell, fitA4Preview,
            HP_META, ALL_HPS
        } = APP;

        // =========================================================
        // 1. NHÓM HÀM CHUẨN HÓA CHỨC DANH, ĐƠN VỊ, SĐT & THỨ/NGÀY
        // =========================================================
        function ensureGuestStore() {
            const st = getState();
            if (st && !Array.isArray(st.guestLecturers)) {
                st.guestLecturers = [];
            }
            return st ? st.guestLecturers : [];
        }

        function stripRankTag(name) {
            return String(name || '')
                .replace(/\b(GVC|GV)\b\.?\s*/gi, '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
        }

        function isSameLecturerName(a, b) {
            if (!a || !b) return false;
            return stripRankTag(a) === stripRankTag(b);
        }

        function findLecturerByNameExt(name) {
            if (!name) return null;
            const st = getState();
            const clean = stripRankTag(name);
            return (st && Array.isArray(st.lecturers))
                ? (st.lecturers.find(l => stripRankTag(l.name) === clean) || null)
                : null;
        }

        /**
         * Tự động định dạng đầy đủ học vị + chức danh (ThS. GVC ..., ThS. GV ..., TS. GVC ...)
         * Riêng Trưởng khoa giữ dạng trang trọng "TS. Lê Văn Minh" khớp mẫu PDF
         */
        function formatFullLecturerName(gvOrName) {
            const gv = (typeof gvOrName === 'string') ? findLecturerByNameExt(gvOrName) : gvOrName;
            if (!gv) return String(gvOrName || '');
            const rawName = String(gv.name || '').trim();
            if (/\b(GVC|GV)\b/i.test(rawName)) return rawName;
            if (gv.isHead) return rawName;

            const rankStr = String(gv.rank || '');
            const rankTag = /\bGVC\b/i.test(rankStr) ? 'GVC' : (/\bGV\b/i.test(rankStr) ? 'GV' : '');
            if (!rankTag) return rawName;

            const m = rawName.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
            return m ? `${m[1]} ${rankTag} ${m[2]}` : `${rankTag} ${rawName}`;
        }

        /**
         * Đơn vị / chức vụ hiển thị dưới tên giảng viên trên tờ A4
         */
        function getLecturerUnitForA4(gv) {
            if (!gv) return '';
            if (gv.isHead) return 'Trưởng khoa Xây dựng Đảng';
            const r = String(gv.role || '');
            if (/Phó Hiệu trưởng/i.test(r)) return 'Phó Hiệu trưởng';
            if (/Phó Trưởng Khoa/i.test(r)) return 'Phó Trưởng khoa Xây dựng Đảng';
            if (/Phó Trưởng phòng/i.test(r)) return 'Phó Trưởng phòng';
            return 'Khoa Xây dựng Đảng';
        }

        /**
         * Định dạng số điện thoại có dấu chấm (0xxx.xxx.xxx) khớp mẫu PDF
         */
        function formatPhoneDots(phone) {
            const d = normalizePhone(phone);
            if (d.length === 10) return `${d.slice(0, 4)}.${d.slice(4, 7)}.${d.slice(7)}`;
            if (d.length === 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
            return String(phone || '').trim();
        }

        /**
         * Hiển thị Thứ bằng chữ chuẩn thể thức hành chính: Thứ Hai, Thứ Ba...
         */
        function fmtDayWordVN(iso) {
            if (!iso) return '';
            const d = parseLocalDate(iso);
            const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
            return days[d.getDay()] || '';
        }

        // =========================================================
        // 2. CHỌN VÙNG, CHỌN NGUYÊN CỤM BÀI (🧩) & KÉO THẢ CHUỘT (⠿)
        // =========================================================
        function setMoveOptions() {
            const k = document.getElementById('chk-keep-dates');
            const c = document.getElementById('chk-drag-cluster');
            if (k) autoKeepDatesOnMove = !!k.checked;
            if (c) autoDragLessonGroup = !!c.checked;
        }

        /**
         * Tìm trọn bộ chỉ số của 1 cụm bài giảng (dòng tên Bài + các dòng "Tiếp theo" liền sau)
         */
        function getLessonClusterIndices(sessions, anyIdx) {
            if (!Array.isArray(sessions) || anyIdx < 0 || anyIdx >= sessions.length) return [];
            const isCont = (s) => /^tiếp theo$/i.test(String(s && s.content || '').trim());
            let start = anyIdx;
            while (start > 0 && isCont(sessions[start])) {
                start--;
            }
            const list = [start];
            let end = start + 1;
            while (end < sessions.length && isCont(sessions[end])) {
                list.push(end);
                end++;
            }
            return list;
        }

        function updateBulkSelectionUI() {
            const sc = getActiveSchedule();
            const bar = document.getElementById('sched-bulk-bar');
            const cntEl = document.getElementById('sched-bulk-count');
            const allChk = document.getElementById('chk-select-all-sess');
            const total = (sc && Array.isArray(sc.sessions)) ? sc.sessions.length : 0;

            selectedSessionIdxs = new Set(Array.from(selectedSessionIdxs).filter(i => i >= 0 && i < total));
            const cnt = selectedSessionIdxs.size;

            if (bar) bar.classList.toggle('show', cnt > 0);
            if (cntEl) cntEl.textContent = `Đang chọn ${cnt} buổi giảng`;
            if (allChk) {
                allChk.checked = total > 0 && cnt === total;
                allChk.indeterminate = cnt > 0 && cnt < total;
            }

            document.querySelectorAll('#sched-items-body tr[data-sidx]').forEach(tr => {
                const i = Number(tr.getAttribute('data-sidx'));
                const isSel = selectedSessionIdxs.has(i);
                tr.classList.toggle('sched-row-selected', isSel);
                const cb = tr.querySelector('.sess-row-chk');
                if (cb) cb.checked = isSel;
            });
        }

        function toggleSelectSession(idx, ev) {
            if (ev && ev.shiftKey && lastCheckedSessionIdx !== null) {
                const lo = Math.min(lastCheckedSessionIdx, idx);
                const hi = Math.max(lastCheckedSessionIdx, idx);
                for (let i = lo; i <= hi; i++) selectedSessionIdxs.add(i);
            } else {
                if (selectedSessionIdxs.has(idx)) selectedSessionIdxs.delete(idx);
                else selectedSessionIdxs.add(idx);
            }
            lastCheckedSessionIdx = idx;
            updateBulkSelectionUI();
        }

        function selectLessonCluster(idx) {
            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(sc.sessions)) return;
            const cluster = getLessonClusterIndices(sc.sessions, idx);
            const allSelected = cluster.every(i => selectedSessionIdxs.has(i));
            cluster.forEach(i => {
                if (allSelected) selectedSessionIdxs.delete(i);
                else selectedSessionIdxs.add(i);
            });
            lastCheckedSessionIdx = idx;
            updateBulkSelectionUI();
            if (!allSelected) {
                showToast(`Đã chọn nguyên cụm bài gồm ${cluster.length} buổi!`);
            }
        }

        function toggleSelectAllSessions(checked) {
            const sc = getActiveSchedule();
            selectedSessionIdxs.clear();
            if (checked && sc && Array.isArray(sc.sessions)) {
                sc.sessions.forEach((_, i) => selectedSessionIdxs.add(i));
            }
            updateBulkSelectionUI();
        }

        function clearSessionSelection() {
            selectedSessionIdxs.clear();
            lastCheckedSessionIdx = null;
            updateBulkSelectionUI();
        }

        function applyReorderedSessions(sc, newSessions, origSlots, newSelIndices) {
            if (autoKeepDatesOnMove && origSlots && origSlots.length === newSessions.length) {
                newSessions.forEach((s, i) => {
                    s.date = origSlots[i].date;
                    s.session = origSlots[i].session;
                });
            }
            sc.sessions = newSessions;
            const dates = sc.sessions.map(x => x.date).filter(Boolean).sort();
            if (dates.length) {
                sc.fromDate = dates[0];
                sc.toDate = dates[dates.length - 1];
            }
            if (Array.isArray(newSelIndices)) {
                selectedSessionIdxs = new Set(newSelIndices);
            }
            saveState();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            renderScheduleList();
            renderNotificationsBell();
            setTimeout(fitA4Preview, 40);
        }

        /**
         * Di chuyển 1 buổi đơn lẻ (nút ▲ / ▼) có tôn trọng tùy chọn giữ khung ngày/buổi
         */
        function moveSingleSessionExt(idx, dir) {
            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(sc.sessions)) return;
            const target = idx + dir;
            if (target < 0 || target >= sc.sessions.length) return;

            const origSlots = sc.sessions.map(s => ({ date: s.date, session: s.session }));
            const next = sc.sessions.slice();
            const tmp = next[idx];
            next[idx] = next[target];
            next[target] = tmp;

            applyReorderedSessions(sc, next, origSlots, null);
        }

        /**
         * Di chuyển toàn bộ vùng/cụm đang chọn lên hoặc xuống 1 nấc
         */
        function moveSelectedSessions(dir) {
            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(sc.sessions) || !sc.sessions.length) return;
            const idxs = Array.from(selectedSessionIdxs)
                .filter(i => i >= 0 && i < sc.sessions.length)
                .sort((a, b) => a - b);
            if (!idxs.length) return;

            const origSlots = sc.sessions.map(s => ({ date: s.date, session: s.session }));
            const pickedSet = new Set(idxs);
            const picked = idxs.map(i => sc.sessions[i]);
            const rest = sc.sessions.filter((_, i) => !pickedSet.has(i));
            let insertAt = 0;

            if (dir < 0) {
                if (idxs[0] === 0) {
                    showToast('Cụm buổi giảng đã ở vị trí đầu tiên!');
                    return;
                }
                insertAt = idxs[0] - 1;
            } else {
                if (idxs[idxs.length - 1] === sc.sessions.length - 1) {
                    showToast('Cụm buổi giảng đã ở vị trí cuối cùng!');
                    return;
                }
                const anchorItem = sc.sessions[idxs[idxs.length - 1] + 1];
                const anchorPos = rest.indexOf(anchorItem);
                insertAt = anchorPos >= 0 ? anchorPos + 1 : rest.length;
            }

            const newSessions = [...rest.slice(0, insertAt), ...picked, ...rest.slice(insertAt)];
            const newSel = picked.map((_, k) => insertAt + k);
            applyReorderedSessions(sc, newSessions, origSlots, newSel);
            showToast(`Đã di chuyển cụm ${picked.length} buổi ${dir < 0 ? 'lên trên' : 'xuống dưới'}!`);
        }

        /**
         * Kích hoạt kéo chỉ khi người dùng nắm vào tay nắm ⠿ (không ảnh hưởng khi bôi đen chữ trong ô nhập)
         */
        function enableRowDrag(handleEl) {
            const tr = handleEl ? handleEl.closest('tr') : null;
            if (tr) tr.setAttribute('draggable', 'true');
        }

        function disableRowDrag(handleEl) {
            const tr = handleEl ? handleEl.closest('tr') : null;
            if (tr) tr.removeAttribute('draggable');
        }

        function onSessionDragStart(ev, idx) {
            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(sc.sessions)) return;

            if (selectedSessionIdxs.has(idx)) {
                dragSessionIdxs = Array.from(selectedSessionIdxs).sort((a, b) => a - b);
            } else if (autoDragLessonGroup) {
                dragSessionIdxs = getLessonClusterIndices(sc.sessions, idx);
            } else {
                dragSessionIdxs = [idx];
            }

            if (ev.dataTransfer) {
                ev.dataTransfer.effectAllowed = 'move';
                try { ev.dataTransfer.setData('text/plain', dragSessionIdxs.join(',')); } catch (e) {}
            }

            dragSessionIdxs.forEach(i => {
                const row = document.querySelector(`#sched-items-body tr[data-sidx="${i}"]`);
                if (row) row.classList.add('sched-row-dragging');
            });
        }

        function onSessionDragOver(ev, targetIdx) {
            ev.preventDefault();
            if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
            const tr = ev.currentTarget;
            if (!tr) return;
            const rect = tr.getBoundingClientRect();
            const isBelow = (ev.clientY - rect.top) > (rect.height / 2);
            tr.classList.toggle('sched-drop-above', !isBelow);
            tr.classList.toggle('sched-drop-below', isBelow);
        }

        function onSessionDragLeave(ev) {
            const tr = ev.currentTarget;
            if (tr) tr.classList.remove('sched-drop-above', 'sched-drop-below');
        }

        function onSessionDrop(ev, targetIdx) {
            ev.preventDefault();
            const tr = ev.currentTarget;
            const rect = tr ? tr.getBoundingClientRect() : { top: 0, height: 1 };
            const placeAfter = (ev.clientY - rect.top) > (rect.height / 2);
            onSessionDragEnd();

            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(sc.sessions) || !dragSessionIdxs.length) return;
            const draggedSet = new Set(dragSessionIdxs);
            if (draggedSet.has(targetIdx)) {
                dragSessionIdxs = [];
                return;
            }

            const wasSelectedDrag = selectedSessionIdxs.has(dragSessionIdxs[0]);
            const origSlots = sc.sessions.map(s => ({ date: s.date, session: s.session }));
            const targetItem = sc.sessions[targetIdx];
            const picked = dragSessionIdxs.slice().sort((a, b) => a - b).map(i => sc.sessions[i]);
            const rest = sc.sessions.filter((_, i) => !draggedSet.has(i));

            let insertAt = rest.indexOf(targetItem);
            if (insertAt < 0) insertAt = rest.length;
            else if (placeAfter) insertAt += 1;

            const newSessions = [...rest.slice(0, insertAt), ...picked, ...rest.slice(insertAt)];
            const newSel = wasSelectedDrag ? picked.map((_, k) => insertAt + k) : [];
            dragSessionIdxs = [];
            applyReorderedSessions(sc, newSessions, origSlots, newSel);
            showToast(`Đã thả ${picked.length > 1 ? ('cụm ' + picked.length + ' buổi') : 'buổi giảng'} vào vị trí mới!`);
        }

        function onSessionDragEnd() {
            document.querySelectorAll('#sched-items-body tr').forEach(r => {
                r.removeAttribute('draggable');
                r.classList.remove('sched-row-dragging', 'sched-drop-above', 'sched-drop-below');
            });
        }

        // =========================================================
        // 3. GIẢNG VIÊN MỜI NGOÀI & ĐỔI GIẢNG VIÊN CHO CẢ CỤM
        // =========================================================
        function onSessionLecturerChange(idx, val) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions[idx]) return;

            if (val === '__CUSTOM_GUEST__') {
                openGuestLecturerModal([idx]);
                return;
            }
            if (val.startsWith('__GUEST__')) {
                const gIdx = Number(val.replace('__GUEST__', ''));
                const g = ensureGuestStore()[gIdx];
                if (g) {
                    sc.sessions[idx].lecturer = g.name;
                    sc.sessions[idx].lecturerUnit = g.unit || '';
                    sc.sessions[idx].lecturerPhone = g.phone || '';
                    sc.sessions[idx].isGuest = true;
                    saveState();
                    renderActiveScheduleEditorExt();
                    renderScheduleA4Ext();
                    renderScheduleList();
                    return;
                }
            }

            sc.sessions[idx].lecturer = val;
            sc.sessions[idx].lecturerUnit = '';
            sc.sessions[idx].lecturerPhone = '';
            sc.sessions[idx].isGuest = false;
            saveState();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            renderScheduleList();
            renderNotificationsBell();
        }

        function openGuestLecturerModal(targetIdxs) {
            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(targetIdxs) || !targetIdxs.length) return;
            const first = sc.sessions[targetIdxs[0]] || {};
            const guests = ensureGuestStore();

            const savedListHTML = guests.length ? `
                <div style="margin-bottom:12px;">
                    <label style="display:block; font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:5px;">
                        Chọn nhanh giảng viên mời ngoài đã lưu (${guests.length}):
                    </label>
                    <div style="display:flex; flex-wrap:wrap; gap:6px; max-height:110px; overflow-y:auto;">
                        ${guests.map((g, i) => `
                            <span style="display:inline-flex; align-items:center; gap:2px;">
                                <button type="button" class="btn btn-sm btn-blue" onclick="fillGuestForm(${i})">
                                    ${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}
                                </button>
                                <button type="button" class="btn-icon" title="Xóa khỏi danh bạ" onclick="removeGuestFromDirectory(${i}, '${targetIdxs.join(',')}')">✕</button>
                            </span>
                        `).join('')}
                    </div>
                </div>
            ` : '';

            openModal(
                targetIdxs.length > 1
                    ? `Nhập Giảng viên mời ngoài cho ${targetIdxs.length} buổi`
                    : 'Nhập Giảng viên mời ngoài (Khoa khác / Đơn vị ngoài)',
                `
                ${savedListHTML}
                <div class="field" style="margin-bottom:10px;">
                    <label>Họ và tên (đầy đủ học vị, chức danh)</label>
                    <input type="text" class="input" id="gm-name" placeholder="VD: ThS. GVC Dương Trung Kiên" value="${esc(first.isGuest ? (first.lecturer || '') : '')}">
                </div>
                <div class="field" style="margin-bottom:10px;">
                    <label>Đơn vị công tác / Chức vụ (hiển thị dưới tên trên bản A4)</label>
                    <input type="text" class="input" id="gm-unit" placeholder="VD: Khoa Lý luận cơ sở / Trưởng khoa NN-PL" value="${esc(first.lecturerUnit || '')}">
                </div>
                <div class="field" style="margin-bottom:12px;">
                    <label>Số điện thoại liên hệ (không bắt buộc)</label>
                    <input type="tel" class="input" id="gm-phone" placeholder="VD: 09xx.xxx.xxx" value="${esc(first.lecturerPhone || '')}">
                </div>
                <label style="display:inline-flex; align-items:center; gap:6px; font-size:12.5px; margin-bottom:14px; cursor:pointer;">
                    <input type="checkbox" id="gm-save-dir" checked> Lưu vào danh bạ Giảng viên mời ngoài để chọn nhanh lần sau
                </label>
                <div class="toolbar">
                    <button type="button" class="btn" style="flex:1;" onclick="closeModal(); renderActiveScheduleEditorExt();">Hủy</button>
                    <button type="button" class="btn btn-primary" style="flex:1;" onclick="saveGuestLecturer('${targetIdxs.join(',')}')">Áp dụng vào lịch</button>
                </div>
            `
            );
        }

        function fillGuestForm(gIdx) {
            const g = ensureGuestStore()[gIdx];
            if (!g) return;
            const n = document.getElementById('gm-name');
            const u = document.getElementById('gm-unit');
            const p = document.getElementById('gm-phone');
            if (n) n.value = g.name || '';
            if (u) u.value = g.unit || '';
            if (p) p.value = g.phone || '';
        }

        function removeGuestFromDirectory(gIdx, targetCsv) {
            const guests = ensureGuestStore();
            if (gIdx < 0 || gIdx >= guests.length) return;
            const removed = guests.splice(gIdx, 1)[0];
            saveState();
            const idxs = String(targetCsv || '').split(',').map(Number).filter(i => !isNaN(i));
            if (idxs.length) openGuestLecturerModal(idxs);
            showToast(`Đã xóa ${removed ? removed.name : 'khách mời'} khỏi danh bạ.`);
        }

        function saveGuestLecturer(idxCsv) {
            const sc = getActiveSchedule();
            if (!sc) return;
            const name = (document.getElementById('gm-name').value || '').trim();
            const unit = (document.getElementById('gm-unit').value || '').trim();
            const phone = (document.getElementById('gm-phone').value || '').trim();
            const saveDir = document.getElementById('gm-save-dir').checked;

            if (!name) {
                showToast('Vui lòng nhập họ tên giảng viên mời ngoài!');
                return;
            }

            const idxs = String(idxCsv).split(',').map(Number).filter(i => !isNaN(i) && sc.sessions[i]);
            idxs.forEach(i => {
                sc.sessions[i].lecturer = name;
                sc.sessions[i].lecturerUnit = unit;
                sc.sessions[i].lecturerPhone = phone;
                sc.sessions[i].isGuest = true;
            });

            if (saveDir) {
                const guests = ensureGuestStore();
                const exist = guests.find(g => g.name.trim().toLowerCase() === name.toLowerCase());
                if (exist) {
                    exist.unit = unit;
                    exist.phone = phone;
                } else {
                    guests.push({ name, unit, phone });
                }
            }

            saveState();
            closeModal();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            renderScheduleList();
            setTimeout(fitA4Preview, 40);
            showToast(`Đã gán giảng viên mời ngoài (${name}) cho ${idxs.length} buổi!`);
        }

        function openBulkLecturerModal() {
            const st = getState();
            const idxs = Array.from(selectedSessionIdxs).sort((a, b) => a - b);
            if (!idxs.length || !st) return;
            const guests = ensureGuestStore();

            openModal(`Đổi Giảng viên cho cả cụm (${idxs.length} buổi)`, `
                <div class="field" style="margin-bottom:12px;">
                    <label>Chọn Giảng viên áp dụng cho tất cả ${idxs.length} buổi đang chọn</label>
                    <select class="select" id="bulk-gv-select">
                        <optgroup label="Giảng viên Khoa (${st.lecturers.length} GV)">
                            ${st.lecturers.map(l => `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`).join('')}
                        </optgroup>
                        ${guests.length ? `<optgroup label="Giảng viên mời ngoài đã lưu">
                            ${guests.map((g, i) => `<option value="__GUEST__${i}">${esc(g.name)}${g.unit ? ' — ' + esc(g.unit) : ''}</option>`).join('')}
                        </optgroup>` : ''}
                        <optgroup label="Mời ngoài &amp; Khác">
                            <option value="__CUSTOM_GUEST__">✏️ + Tự nhập Giảng viên mời ngoài...</option>
                            <option value="Phòng QLĐT&NCKH">Phòng QLĐT&amp;NCKH</option>
                            <option value="Ban coi thi">Ban coi thi</option>
                            <option value="Tự nghiên cứu">Tự nghiên cứu</option>
                        </optgroup>
                    </select>
                </div>
                <div class="toolbar">
                    <button type="button" class="btn" style="flex:1;" onclick="closeModal()">Hủy</button>
                    <button type="button" class="btn btn-primary" style="flex:1;" onclick="applyBulkLecturer()">Áp dụng cho cả cụm</button>
                </div>
            `);
        }

        function applyBulkLecturer() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const val = document.getElementById('bulk-gv-select').value;
            const idxs = Array.from(selectedSessionIdxs).sort((a, b) => a - b);

            if (val === '__CUSTOM_GUEST__') {
                openGuestLecturerModal(idxs);
                return;
            }

            idxs.forEach(i => {
                if (!sc.sessions[i]) return;
                if (val.startsWith('__GUEST__')) {
                    const g = ensureGuestStore()[Number(val.replace('__GUEST__', ''))];
                    if (g) {
                        sc.sessions[i].lecturer = g.name;
                        sc.sessions[i].lecturerUnit = g.unit || '';
                        sc.sessions[i].lecturerPhone = g.phone || '';
                        sc.sessions[i].isGuest = true;
                    }
                } else {
                    sc.sessions[i].lecturer = val;
                    sc.sessions[i].lecturerUnit = '';
                    sc.sessions[i].lecturerPhone = '';
                    sc.sessions[i].isGuest = false;
                }
            });

            saveState();
            closeModal();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            renderScheduleList();
            renderNotificationsBell();
            setTimeout(fitA4Preview, 40);
            showToast(`Đã đổi giảng viên cho ${idxs.length} buổi trong cụm!`);
        }

        function updateSessionHoursInline(idx, val) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions[idx]) return;
            sc.sessions[idx].hours = Math.max(0, Number(val) || 0);
            saveState();
            renderScheduleA4Ext();
        }

        // =========================================================
        // 4. NÂNG CẤP TRÌNH SOẠN THẢO DANH SÁCH BUỔI GIẢNG
        // =========================================================
        function renderActiveScheduleEditorExt() {
            ensureScheduleEditorDOM();
            const st = getState();
            const u = getCurrentUser();
            const isHead = isAdminOrTechSupport(u);
            const sc = getActiveSchedule();
            const dragOpts = document.getElementById('sched-drag-opts');
            const thSel = document.getElementById('sched-th-select');

            if (!sc) {
                selectedSessionIdxs.clear();
                updateBulkSelectionUI();
                if (dragOpts) dragOpts.style.display = 'none';
                document.getElementById('active-sched-heading').textContent = 'Chưa có Lịch giảng nào được chọn';
                const stBadge = document.getElementById('sched-status-badge');
                stBadge.textContent = 'Trống';
                stBadge.className = 'badge badge-gray';
                document.getElementById('auto-sched-panel').style.display = 'none';
                document.getElementById('btn-add-session').style.display = 'none';
                document.getElementById('btn-sched-meta').style.display = 'none';
                document.getElementById('btn-sched-sign').style.display = 'none';
                document.getElementById('btn-sched-revert').style.display = 'none';
                const banner = document.getElementById('sched-conflict-banner');
                banner.className = 'conflict-banner clean no-print';
                banner.innerHTML = '<strong>📂 Bản vận hành chính thức (0 dữ liệu):</strong> Bấm <strong>+ Tạo Lịch giảng mới</strong> để bắt đầu soạn lịch giảng đầu tiên của Khoa.';
                document.getElementById('sched-items-body').innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có lịch giảng nào. Bấm <strong>+ Tạo Lịch giảng mới</strong> ở phía trên để bắt đầu.</td></tr>';
                return;
            }

            const editable = canEditSchedule(sc) && (isHead || sc.status !== 'Đã duyệt');
            if (dragOpts) dragOpts.style.display = editable ? 'flex' : 'none';
            if (thSel) thSel.style.display = editable ? '' : 'none';
            if (!editable) selectedSessionIdxs.clear();

            const roomSuffix = sc.room ? ` • ${sc.room}` : '';
            document.getElementById('active-sched-heading').textContent = `${sc.className} — Học phần ${sc.hp} (${campusLabel(sc.campus)}${roomSuffix})`;
            const stBadge = document.getElementById('sched-status-badge');
            stBadge.textContent = sc.status;
            stBadge.className = 'badge ' + (sc.status === 'Đã duyệt' ? 'badge-green' : (sc.status === 'Chờ duyệt' ? 'badge-amber' : 'badge-gray'));

            document.getElementById('auto-sched-panel').style.display = editable ? 'block' : 'none';
            document.getElementById('btn-add-session').style.display = editable ? 'inline-flex' : 'none';
            document.getElementById('btn-sched-meta').style.display = editable ? 'inline-flex' : 'none';

            const btnSign = document.getElementById('btn-sched-sign');
            const btnRevert = document.getElementById('btn-sched-revert');
            if (isHead) {
                btnSign.style.display = sc.status === 'Đã duyệt' ? 'none' : 'inline-flex';
                btnSign.textContent = '✅ Ký & Phê duyệt ban hành';
                btnRevert.style.display = sc.status !== 'Nháp' ? 'inline-flex' : 'none';
            } else if (canEditSchedule(sc)) {
                btnSign.style.display = sc.status === 'Nháp' ? 'inline-flex' : 'none';
                btnSign.textContent = '📤 Trình Trưởng khoa ký';
                btnRevert.style.display = 'none';
            } else {
                btnSign.style.display = 'none';
                btnRevert.style.display = 'none';
            }

            // Đồng bộ ô chọn dàn lịch tự động
            const autoCampus = document.getElementById('auto-campus');
            if (autoCampus) autoCampus.value = sc.campus || 'TBH';
            const autoHp = document.getElementById('auto-hp');
            if (autoHp) {
                const allowedHPs = isHead ? ALL_HPS : (u.perms || [sc.hp]);
                autoHp.innerHTML = allowedHPs.map(hp => `<option value="${hp}" ${hp === sc.hp ? 'selected' : ''}>${hp} — ${esc((HP_META[hp] || {}).name || hp)}</option>`).join('');
            }
            const autoStart = document.getElementById('auto-start-date');
            if (autoStart && sc.fromDate) autoStart.value = sc.fromDate;

            // Banner cảnh báo trùng lịch 3 cấp độ
            const summary = getScheduleConflictsSummary(sc);
            const banner = document.getElementById('sched-conflict-banner');
            if (summary.red.length) {
                banner.className = 'conflict-banner no-print';
                banner.innerHTML = `<strong>🔴 CẢNH BÁO TRÙNG LỊCH (${summary.red.length} buổi trùng tuyệt đối):</strong> Vui lòng đổi giảng viên sang ĐG2 / Dự phòng đang rảnh bên dưới trước khi trình ký ban hành.`;
            } else if (summary.orange.length || summary.yellow.length) {
                banner.className = 'conflict-banner warn-only no-print';
                banner.innerHTML = `<strong>🟠 LƯU Ý ĐIỀU HÀNH:</strong> Có ${summary.orange.length} buổi khác cơ sở trong cùng ngày và ${summary.yellow.length} buổi trùng đợt NCTT. Kiểm tra chi tiết từng dòng bên dưới.`;
            } else {
                banner.className = 'conflict-banner clean no-print';
                banner.innerHTML = `<strong>✅ An toàn lịch giảng:</strong> Không phát hiện trùng buổi, khác cơ sở hay trùng đợt NCTT trên toàn Khoa.`;
            }

            const tbody = document.getElementById('sched-items-body');
            if (!sc.sessions || !sc.sessions.length) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có buổi giảng. Bấm <strong>⚡ Tự động dàn lịch phần học</strong> hoặc <strong>+ Thêm buổi</strong>.</td></tr>`;
                updateBulkSelectionUI();
                return;
            }

            const guests = ensureGuestStore();
            const lecturers = (st && Array.isArray(st.lecturers)) ? st.lecturers : [];

            tbody.innerHTML = sc.sessions.map((s, idx) => {
                const conflicts = checkLecturerConflicts(s.lecturer, s.date, s.session, sc.campus, sc.id, idx);
                const conflictHTML = conflicts.map(c =>
                    `<span class="conflict-pill lvl-${c.level}">${esc(c.text)}</span>`
                ).join('');

                const internalGv = findLecturerByNameExt(s.lecturer);
                const displayGvName = internalGv ? formatFullLecturerName(internalGv) : (s.lecturer || '—');
                let gvSelectHTML = `<strong>${esc(displayGvName)}</strong>`;

                if (editable) {
                    const opts = lecturers.map(l => {
                        const cs = checkLecturerConflicts(l.name, s.date, s.session, sc.campus, sc.id, idx);
                        const tag = cs.some(x => x.level === 'red')
                            ? '🔴 TRÙNG'
                            : (cs.some(x => x.level === 'orange')
                                ? '🟠 Khác CS'
                                : (cs.some(x => x.level === 'yellow') ? '🟡 NCTT' : '🟢 Rảnh'));
                        const isSelected = !s.isGuest && isSameLecturerName(l.name, s.lecturer);
                        return `<option value="${esc(l.name)}" ${isSelected ? 'selected' : ''}>${tag} — ${esc(formatFullLecturerName(l))}</option>`;
                    }).join('');

                    const guestOpts = guests.map((g, gi) => {
                        const isG = s.isGuest && s.lecturer === g.name && (s.lecturerUnit || '') === (g.unit || '');
                        return `<option value="__GUEST__${gi}" ${isG ? 'selected' : ''}>🏛️ ${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</option>`;
                    }).join('');

                    const knownSpecial = ['Phòng QLĐT&NCKH', 'Ban coi thi', 'Tự nghiên cứu'];
                    const inGuests = guests.some(g => s.isGuest && s.lecturer === g.name && (s.lecturerUnit || '') === (g.unit || ''));
                    const extraOpt = (s.lecturer && !internalGv && !knownSpecial.includes(s.lecturer) && !inGuests)
                        ? `<option value="${esc(s.lecturer)}" selected>🏛️ ${esc(s.lecturer)}${s.lecturerUnit ? ' (' + esc(s.lecturerUnit) + ')' : ''}</option>`
                        : '';

                    gvSelectHTML = `
                        <select class="select" style="margin-top:4px; padding:4px 6px; font-size:12px;" onchange="onSessionLecturerChange(${idx}, this.value)">
                            ${extraOpt}
                            <optgroup label="Giảng viên Khoa (${lecturers.length} GV)">${opts}</optgroup>
                            ${guests.length ? `<optgroup label="Giảng viên mời ngoài đã lưu">${guestOpts}</optgroup>` : ''}
                            <optgroup label="Mời ngoài &amp; Khác">
                                <option value="__CUSTOM_GUEST__">✏️ + Mời ngoài (Tự nhập tên &amp; đơn vị)...</option>
                                <option value="Phòng QLĐT&NCKH" ${s.lecturer === 'Phòng QLĐT&NCKH' ? 'selected' : ''}>Phòng QLĐT&amp;NCKH</option>
                                <option value="Ban coi thi" ${s.lecturer === 'Ban coi thi' ? 'selected' : ''}>Ban coi thi</option>
                                <option value="Tự nghiên cứu" ${s.lecturer === 'Tự nghiên cứu' ? 'selected' : ''}>Tự nghiên cứu</option>
                            </optgroup>
                        </select>
                    `;
                }

                const guestInfoHTML = (s.isGuest || s.lecturerUnit || s.lecturerPhone) ? `
                    <div class="guest-tag">
                        <span>🏛️ ${esc(s.lecturerUnit || 'Giảng viên mời ngoài')}${s.lecturerPhone ? ' • SĐT: ' + esc(formatPhoneDots(s.lecturerPhone)) : ''}</span>
                        ${editable ? `<button type="button" class="btn-icon" style="padding:1px 5px; font-size:10.5px;" onclick="openGuestLecturerModal([${idx}])">✏️ Sửa</button>` : ''}
                    </div>
                ` : '';

                const isSel = selectedSessionIdxs.has(idx);
                const dragAttrs = editable
                    ? `ondragstart="onSessionDragStart(event, ${idx})" ondragover="onSessionDragOver(event, ${idx})" ondragleave="onSessionDragLeave(event)" ondrop="onSessionDrop(event, ${idx})" ondragend="onSessionDragEnd()"`
                    : '';

                return `
                    <tr data-sidx="${idx}" class="${isSel ? 'sched-row-selected' : ''}" ${dragAttrs}>
                        ${editable ? `
                            <td class="drag-cell">
                                <span class="drag-handle"
                                      onmousedown="enableRowDrag(this)"
                                      onmouseup="disableRowDrag(this)"
                                      title="Giữ chuột kéo lên/xuống thả vào vị trí cần">⠿</span>
                                <input type="checkbox" class="sess-row-chk" ${isSel ? 'checked' : ''} onclick="toggleSelectSession(${idx}, event)" title="Tích chọn buổi (Giữ Shift để chọn nhiều buổi liên tiếp)">
                            </td>
                        ` : ''}
                        <td style="white-space:nowrap; width:132px;">
                            ${editable
                                ? `<input type="date" class="input" style="padding:4px 5px; font-size:11.5px; margin-bottom:4px;" value="${esc(s.date)}" onchange="updateSessionField(${idx}, 'date', this.value)">
                                   <div class="sess-slot-row">
                                       <select class="select" style="padding:3px 4px; font-size:11.5px; flex:1;" onchange="updateSessionField(${idx}, 'session', this.value)">
                                           <option value="S" ${s.session === 'S' ? 'selected' : ''}>Sáng</option>
                                           <option value="C" ${s.session === 'C' ? 'selected' : ''}>Chiều</option>
                                       </select>
                                       <input type="number" min="0" max="12" class="input" style="width:46px; padding:3px 4px; font-size:11.5px; text-align:center;" title="Số tiết" value="${Number(s.hours) || 0}" onchange="updateSessionHoursInline(${idx}, this.value)">
                                   </div>`
                                : `<strong>${fmtDayWordVN(s.date)} ${fmtShortDateVN(s.date)}</strong><br><span class="badge badge-blue">${s.session === 'C' ? 'Chiều' : 'Sáng'} (${s.hours || 0}t)</span>`
                            }
                        </td>
                        <td>
                            ${editable
                                ? `<input type="text" class="input" style="padding:4px 6px; font-size:12.5px;" value="${esc(s.content)}" onchange="updateSessionField(${idx}, 'content', this.value)">`
                                : `<div><strong>${esc(s.content)}</strong></div>`
                            }
                            ${gvSelectHTML}
                            ${guestInfoHTML}
                            ${conflictHTML}
                        </td>
                        <td style="text-align:right; white-space:nowrap;">
                            ${editable ? `
                                <button type="button" class="btn-icon" title="Chọn nguyên cụm bài giảng này" onclick="selectLessonCluster(${idx})">🧩</button>
                                <button type="button" class="btn-icon" title="Đưa lên 1 nấc" onclick="moveSingleSessionExt(${idx}, -1)">▲</button>
                                <button type="button" class="btn-icon" title="Đưa xuống 1 nấc" onclick="moveSingleSessionExt(${idx}, 1)">▼</button>
                                <button type="button" class="btn-icon" title="Xóa buổi" onclick="deleteSession(${idx})">🗑️</button>
                            ` : `${s.hours || 0}t`}
                        </td>
                    </tr>
                `;
            }).join('');

            updateBulkSelectionUI();
        }

        // =========================================================
        // 5. NÂNG CẤP MODAL TẠO LỊCH, THÔNG TIN PHIẾU & THÊM BUỔI
        // =========================================================
        function openNewScheduleModalExt() {
            const u = getCurrentUser();
            const isHead = isAdminOrTechSupport(u);
            const allowedHPs = isHead ? ALL_HPS : (u.perms || []);
            if (!allowedHPs.length) {
                showToast('Tài khoản của bạn chưa được phân quyền soạn lịch!');
                return;
            }
            const today = formatDateLocalISO(new Date());
            openModal('Tạo Lịch giảng mới', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field field-full">
                        <label>Tên lớp</label>
                        <input type="text" class="input" id="ns-class" placeholder="VD: Trung cấp Lý luận chính trị - khóa 6A">
                    </div>
                    <div class="field">
                        <label>Mở tại</label>
                        <input type="text" class="input" id="ns-host" value="Trường Chính trị tỉnh Gia Lai">
                    </div>
                    <div class="field">
                        <label>Cơ sở đào tạo</label>
                        <select class="select" id="ns-campus">
                            <option value="TBH">112 Tăng Bạt Hổ</option>
                            <option value="LTT">58 Lê Thánh Tôn</option>
                        </select>
                    </div>
                    <div class="field">
                        <label>Học phần</label>
                        <select class="select" id="ns-hp">
                            ${allowedHPs.map(hp => `<option value="${hp}">${hp} — ${esc((HP_META[hp] || {}).name || hp)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="field">
                        <label>Ngày bắt đầu dự kiến</label>
                        <input type="date" class="input" id="ns-from" value="${today}">
                    </div>
                    <div class="field">
                        <label>Phòng học / Giảng đường</label>
                        <input type="text" class="input" id="ns-room" placeholder="VD: Giảng đường 1B">
                    </div>
                    <div class="field">
                        <label>Chủ nhiệm lớp (ghi ở Nơi nhận)</label>
                        <input type="text" class="input" id="ns-cnl" placeholder="VD: Đ/c Nguyễn Đức Tốt (CNL)">
                    </div>
                </div>
                <div class="toolbar">
                    <button type="button" class="btn btn-primary" style="flex:1;" onclick="createNewSchedule()">Tạo lịch &amp; Mở soạn thảo</button>
                </div>
            `);
        }

        function createNewScheduleExt() {
            const st = getState();
            const className = (document.getElementById('ns-class').value || '').trim();
            if (!className) {
                showToast('Vui lòng nhập tên lớp!');
                return;
            }
            const campus = document.getElementById('ns-campus').value;
            const fromDate = document.getElementById('ns-from').value || formatDateLocalISO(new Date());
            const sc = {
                id: 'SC_' + Date.now(),
                className,
                host: (document.getElementById('ns-host').value || '').trim() || 'Trường Chính trị tỉnh Gia Lai',
                campus,
                address: campus === 'LTT' ? '58 Lê Thánh Tôn, phường Diên Hồng' : '112 Tăng Bạt Hổ, phường Quy Nhơn',
                hp: document.getElementById('ns-hp').value,
                fromDate,
                toDate: fromDate,
                room: document.getElementById('ns-room') ? document.getElementById('ns-room').value.trim() : '',
                cnl: (document.getElementById('ns-cnl').value || '').trim(),
                status: 'Nháp',
                sessions: []
            };
            st.schedules.unshift(sc);
            st.activeScheduleId = sc.id;
            selectedSessionIdxs.clear();
            saveState();
            closeModal();
            if (typeof window.setSchedView === 'function') window.setSchedView('list');
            if (typeof window.jumpToActiveWeek === 'function') window.jumpToActiveWeek();
            renderAll();
            showToast(`Đã tạo lịch mới: ${className}. Bấm "⚡ Tự động dàn lịch phần học" để dàn ngày!`);
        }

        function openMetaModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            openModal('Chỉnh sửa thông tin phiếu Lịch giảng', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field field-full">
                        <label>Tên lớp</label>
                        <input type="text" class="input" id="meta-class" value="${esc(sc.className)}">
                    </div>
                    <div class="field field-full">
                        <label>Mở tại</label>
                        <input type="text" class="input" id="meta-host" value="${esc(sc.host || 'Trường Chính trị tỉnh Gia Lai')}">
                    </div>
                    <div class="field">
                        <label>Phòng học / Giảng đường</label>
                        <input type="text" class="input" id="meta-room" value="${esc(sc.room || '')}" placeholder="VD: Giảng đường 1B">
                    </div>
                    <div class="field">
                        <label>Địa điểm học</label>
                        <input type="text" class="input" id="meta-addr" value="${esc(sc.address || campusLabel(sc.campus))}">
                    </div>
                    <div class="field">
                        <label>Từ ngày</label>
                        <input type="date" class="input" id="meta-from" value="${esc(sc.fromDate || '')}">
                    </div>
                    <div class="field">
                        <label>Đến ngày</label>
                        <input type="date" class="input" id="meta-to" value="${esc(sc.toDate || '')}">
                    </div>
                    <div class="field field-full">
                        <label>Chủ nhiệm lớp (Nơi nhận)</label>
                        <input type="text" class="input" id="meta-cnl" value="${esc(sc.cnl || '')}">
                    </div>
                </div>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="saveMetaModal()">Lưu thông tin phiếu</button>
            `);
        }

        function saveMetaModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            sc.className = (document.getElementById('meta-class').value || '').trim() || sc.className;
            sc.host = (document.getElementById('meta-host').value || '').trim();
            sc.room = document.getElementById('meta-room') ? document.getElementById('meta-room').value.trim() : '';
            sc.address = (document.getElementById('meta-addr').value || '').trim();
            sc.fromDate = document.getElementById('meta-from').value || sc.fromDate;
            sc.toDate = document.getElementById('meta-to').value || sc.toDate;
            sc.cnl = (document.getElementById('meta-cnl').value || '').trim();
            saveState();
            closeModal();
            renderAll();
            showToast('Đã cập nhật thông tin phiếu lịch!');
        }

        function openAddSessionModalExt() {
            const st = getState();
            const sc = getActiveSchedule();
            if (!sc || !st) return;
            const lastDate = sc.sessions.length
                ? sc.sessions[sc.sessions.length - 1].date
                : (sc.fromDate || formatDateLocalISO(new Date()));
            const guests = ensureGuestStore();

            openModal('Thêm buổi giảng mới', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field">
                        <label>Ngày</label>
                        <input type="date" class="input" id="as-date" value="${esc(lastDate)}">
                    </div>
                    <div class="field">
                        <label>Buổi</label>
                        <select class="select" id="as-sess">
                            <option value="S">Sáng</option>
                            <option value="C">Chiều</option>
                        </select>
                    </div>
                    <div class="field field-full">
                        <label>Nội dung bài giảng</label>
                        <input type="text" class="input" id="as-content" placeholder="VD: Bài 1: ... hoặc Tiếp theo / Thi hết học phần">
                    </div>
                    <div class="field">
                        <label>Số tiết</label>
                        <input type="number" min="0" class="input" id="as-hours" value="4">
                    </div>
                    <div class="field">
                        <label>Giảng viên</label>
                        <select class="select" id="as-gv" onchange="document.getElementById('as-guest-box').style.display=(this.value==='__CUSTOM_GUEST__'?'grid':'none')">
                            <optgroup label="Giảng viên Khoa (${st.lecturers.length} GV)">
                                ${st.lecturers.map(l => `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`).join('')}
                            </optgroup>
                            ${guests.length ? `<optgroup label="Giảng viên mời ngoài đã lưu">
                                ${guests.map((g, i) => `<option value="__GUEST__${i}">${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</option>`).join('')}
                            </optgroup>` : ''}
                            <optgroup label="Mời ngoài &amp; Khác">
                                <option value="__CUSTOM_GUEST__">✏️ + Mời ngoài (Tự nhập tên &amp; đơn vị)...</option>
                                <option value="Phòng QLĐT&NCKH">Phòng QLĐT&amp;NCKH</option>
                                <option value="Ban coi thi">Ban coi thi</option>
                                <option value="Tự nghiên cứu">Tự nghiên cứu</option>
                            </optgroup>
                        </select>
                    </div>
                </div>
                <div id="as-guest-box" class="form-grid" style="display:none; background:#EFF6FF; border:1px solid #BFDBFE; border-radius:8px; padding:10px; margin-bottom:12px;">
                    <div class="field field-full">
                        <label>Họ tên &amp; Chức danh Giảng viên mời ngoài</label>
                        <input type="text" class="input" id="as-g-name" placeholder="VD: ThS. GVC Dương Trung Kiên">
                    </div>
                    <div class="field">
                        <label>Đơn vị công tác / Chức vụ</label>
                        <input type="text" class="input" id="as-g-unit" placeholder="VD: Khoa Lý luận cơ sở">
                    </div>
                    <div class="field">
                        <label>Số điện thoại (tùy chọn)</label>
                        <input type="tel" class="input" id="as-g-phone" placeholder="VD: 09xx.xxx.xxx">
                    </div>
                </div>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="saveAddSession()">Thêm vào lịch</button>
            `);
        }

        function saveAddSessionExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const date = document.getElementById('as-date').value || formatDateLocalISO(new Date());
            const content = (document.getElementById('as-content').value || '').trim();
            if (!content) {
                showToast('Vui lòng nhập nội dung buổi giảng!');
                return;
            }
            const gvVal = document.getElementById('as-gv').value;
            const newSess = {
                date,
                session: document.getElementById('as-sess').value,
                content,
                hours: Math.max(0, Number(document.getElementById('as-hours').value) || 0),
                lecturer: gvVal
            };

            if (gvVal === '__CUSTOM_GUEST__') {
                const gName = (document.getElementById('as-g-name').value || '').trim();
                const gUnit = (document.getElementById('as-g-unit').value || '').trim();
                const gPhone = (document.getElementById('as-g-phone').value || '').trim();
                if (!gName) {
                    showToast('Vui lòng nhập họ tên giảng viên mời ngoài!');
                    return;
                }
                newSess.lecturer = gName;
                newSess.lecturerUnit = gUnit;
                newSess.lecturerPhone = gPhone;
                newSess.isGuest = true;

                const guests = ensureGuestStore();
                const exist = guests.find(g => g.name.trim().toLowerCase() === gName.toLowerCase());
                if (exist) {
                    exist.unit = gUnit;
                    exist.phone = gPhone;
                } else {
                    guests.push({ name: gName, unit: gUnit, phone: gPhone });
                }
            } else if (gvVal.startsWith('__GUEST__')) {
                const g = ensureGuestStore()[Number(gvVal.replace('__GUEST__', ''))];
                if (g) {
                    newSess.lecturer = g.name;
                    newSess.lecturerUnit = g.unit || '';
                    newSess.lecturerPhone = g.phone || '';
                    newSess.isGuest = true;
                }
            }

            sc.sessions.push(newSess);
            const dates = sc.sessions.map(x => x.date).filter(Boolean).sort();
            if (dates.length) {
                sc.fromDate = dates[0];
                sc.toDate = dates[dates.length - 1];
            }
            saveState();
            closeModal();
            renderAll();
            showToast('Đã thêm buổi giảng mới!');
        }

        // =========================================================
        // 6. BẢN XEM TRƯỚC & XUẤT A4 CHUẨN MẪU PDF 2027
        // =========================================================
        function renderScheduleA4Ext() {
            const st = getState();
            const sc = getActiveSchedule();
            const sheet = document.getElementById('sched-a4-sheet');
            if (!sheet) return;

            if (!sc) {
                sheet.innerHTML = `
                    <div style="text-align:center; padding:90px 24px; color:#64748B; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
                        <div style="font-size:16px; font-weight:800; color:#0F172A; margin-bottom:8px;">Chưa có phiếu Lịch giảng để xem trước</div>
                        <div style="font-size:13px;">Bấm <strong>+ Tạo Lịch giảng mới</strong> để khởi tạo lịch chính thức và xem trước bản A4 chuẩn thể thức tại đây.</div>
                    </div>
                `;
                return;
            }

            const hpInfo = HP_META[sc.hp] || { block: '', name: sc.hp, totalLessons: 48 };
            const sessions = sc.sessions || [];
            const headObj = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(l => l.isHead) : null;
            const headSignName = headObj ? headObj.name : 'Trưởng khoa';

            // Gộp cột Thứ, ngày cho các buổi cùng một ngày
            const dateSpans = new Array(sessions.length).fill(1);
            for (let i = sessions.length - 1; i >= 0; i--) {
                if (i < sessions.length - 1 && sessions[i].date === sessions[i + 1].date) {
                    dateSpans[i] = dateSpans[i + 1] + 1;
                    dateSpans[i + 1] = 0;
                }
            }

            const rowsHTML = sessions.length ? sessions.map((s, idx) => {
                let dateCell = '';
                if (dateSpans[idx] > 0) {
                    const dateTxt = idx === 0 ? fmtDateVN(s.date) : fmtShortDateVN(s.date);
                    dateCell = `<td rowspan="${dateSpans[idx]}" style="text-align:center; vertical-align:middle; white-space:nowrap;">${fmtDayWordVN(s.date)}<br>${dateTxt}</td>`;
                }

                // Cột Giảng viên: buổi đầu đủ Chức danh + Đơn vị + SĐT; buổi liền sau cùng GV ghi "Như trên"
                const prev = idx > 0 ? sessions[idx - 1] : null;
                const isSelfStudy = /tự nghiên cứu/i.test(String(s.lecturer || ''));
                const isSamePrev = !isSelfStudy && prev && s.lecturer && prev.lecturer &&
                    isSameLecturerName(s.lecturer, prev.lecturer) &&
                    (s.lecturerUnit || '') === (prev.lecturerUnit || '');

                let gvCellContent = '';
                if (isSelfStudy) {
                    gvCellContent = '';
                } else if (isSamePrev) {
                    gvCellContent = `<div style="text-align:center;">Như trên</div>`;
                } else {
                    const gvObj = !s.isGuest ? findLecturerByNameExt(s.lecturer) : null;
                    if (gvObj) {
                        const phonePart = gvObj.phone ? `<br>SĐT: ${esc(formatPhoneDots(gvObj.phone))}` : '';
                        gvCellContent = `<strong>${esc(formatFullLecturerName(gvObj))}</strong><br>${esc(getLecturerUnitForA4(gvObj))}${phonePart}`;
                    } else {
                        const unitLine = s.lecturerUnit ? `<br>${esc(s.lecturerUnit)}` : '';
                        const phoneLine = s.lecturerPhone ? `<br>SĐT: ${esc(formatPhoneDots(s.lecturerPhone))}` : '';
                        gvCellContent = `<strong>${esc(s.lecturer || '')}</strong>${unitLine}${phoneLine}`;
                    }
                }

                const sessWord = s.session === 'C' ? 'Chiều' : (s.session === 'S' ? 'Sáng' : esc(s.session));
                return `
                    <tr>
                        ${dateCell}
                        <td style="text-align:center; vertical-align:middle;">${sessWord}</td>
                        <td>${esc(s.content)}</td>
                        <td style="text-align:center; vertical-align:middle;">${s.hours ? s.hours : ''}</td>
                        <td style="vertical-align:middle;">${gvCellContent}</td>
                    </tr>
                `;
            }).join('') : `<tr><td colspan="5" style="text-align:center; font-style:italic; padding:16px;">(Chưa có buổi giảng nào được dàn lịch)</td></tr>`;

            const hostLine = sc.host || 'Trường Chính trị tỉnh Gia Lai';
            const campusSuffix = hostLine.toLowerCase().includes('cơ sở') ? '' : ` (Cơ sở ${campusLabel(sc.campus)})`;

            sheet.innerHTML = `
                <div class="a4-head-grid">
                    <div>
                        <div style="text-transform:uppercase;">TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div>
                        <div style="font-weight:700; text-transform:uppercase;">KHOA XÂY DỰNG ĐẢNG</div>
                        <div style="font-weight:700; line-height:1.1; margin-top:2px;">*</div>
                    </div>
                    <div>
                        <div style="font-weight:700; text-transform:uppercase; display:inline-block; border-bottom:1px solid #000000; padding-bottom:2px;">ĐẢNG CỘNG SẢN VIỆT NAM</div>
                        <div style="font-style:italic; margin-top:6px;">Gia Lai, ngày.....tháng.....năm 2027</div>
                    </div>
                </div>

                <div class="a4-title">LỊCH GIẢNG DẠY VÀ HỌC TẬP</div>
                <div class="a4-sub" style="line-height:1.5;">
                    <div><strong>Lớp: ${esc(sc.className)}</strong></div>
                    <div>Mở tại: ${esc(hostLine)}${campusSuffix}</div>
                    <div>Từ ngày: ${fmtDateVN(sc.fromDate)} đến ngày ${fmtDateVN(sc.toDate)}</div>
                    <div><strong>${esc(hpInfo.block)}</strong></div>
                    <div><strong>Học phần ${esc(sc.hp)}: ${esc(hpInfo.name)} (${hpInfo.totalLessons} tiết)</strong></div>
                    ${sc.room ? `<div><strong>Phòng học: ${esc(sc.room)}</strong></div>` : `<div>Địa điểm học: ${esc(sc.address || campusLabel(sc.campus))}</div>`}
                </div>

                <table class="a4-table">
                    <thead>
                        <tr>
                            <th style="width:82px;">Thứ, ngày</th>
                            <th style="width:48px;">Buổi</th>
                            <th>Tên bài giảng</th>
                            <th style="width:46px;">Số tiết</th>
                            <th style="width:215px;">Giảng viên</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHTML}</tbody>
                </table>

                <div class="a4-footer-grid">
                    <div style="font-size:11.5px; line-height:1.45;">
                        <strong><i>Nơi nhận:</i></strong><br>
                        - Hiệu trưởng, các Phó Hiệu trưởng;<br>
                        - Các phòng chức năng, giảng viên giảng dạy;<br>
                        ${sc.cnl ? `- ${esc(sc.cnl)};<br>` : ''}
                        - Lớp ${esc(sc.className)};<br>
                        - Văn phòng điện tử;<br>
                        - Lưu Văn thư, Khoa Xây dựng Đảng (05 bản), Phòng QLĐT&amp;NCKH (03 bản).
                    </div>
                    <div style="text-align:center;">
                        <div style="font-weight:700;">KHOA XÂY DỰNG ĐẢNG</div>
                        <div style="font-weight:700;">TRƯỞNG KHOA</div>
                        ${sc.status === 'Đã duyệt' ? `<div style="margin:14px 0 8px; color:#8B1A1A; font-weight:700; font-size:12px;">[Đã ký duyệt điện tử]</div>` : '<br><br><br>'}
                        <div style="font-weight:700;">${esc(headSignName)}</div>
                    </div>
                </div>
            `;
        }

        // =========================================================
        // 7. GẮN VÀO CỔNG KẾT NỐI & ĐĂNG KÝ HÀM LÊN WINDOW
        // =========================================================
        APP.hook({
            findLecturerByName: findLecturerByNameExt,
            renderActiveScheduleEditor: renderActiveScheduleEditorExt,
            renderScheduleA4: renderScheduleA4Ext,
            openAddSessionModal: openAddSessionModalExt,
            saveAddSession: saveAddSessionExt,
            openMetaModal: openMetaModalExt,
            saveMetaModal: saveMetaModalExt,
            openNewScheduleModal: openNewScheduleModalExt,
            createNewSchedule: createNewScheduleExt
        });

        Object.assign(window, {
            setMoveOptions,
            toggleSelectSession,
            selectLessonCluster,
            toggleSelectAllSessions,
            clearSessionSelection,
            moveSelectedSessions,
            moveSingleSessionExt,
            enableRowDrag,
            disableRowDrag,
            onSessionDragStart,
            onSessionDragOver,
            onSessionDragLeave,
            onSessionDrop,
            onSessionDragEnd,
            onSessionLecturerChange,
            openGuestLecturerModal,
            fillGuestForm,
            removeGuestFromDirectory,
            saveGuestLecturer,
            openBulkLecturerModal,
            applyBulkLecturer,
            updateSessionHoursInline,
            renderActiveScheduleEditorExt
        });

        // Nếu App đã tải xong trước khi script này chạy thì tự render lại lịch ngay
        try {
            if (getState()) {
                renderActiveScheduleEditorExt();
                renderScheduleA4Ext();
                setTimeout(fitA4Preview, 60);
            }
        } catch (err) {
            console.warn('[addon-lichgiang.js] Lỗi khởi tạo giao diện:', err);
        }
    }

    try {
        if (window.KHOA_APP) {
            initAddon();
        } else {
            document.addEventListener('DOMContentLoaded', initAddon);
        }
    } catch (err) {
        console.error('[addon-lichgiang.js] Lỗi nạp gói mở rộng:', err);
    }
})();