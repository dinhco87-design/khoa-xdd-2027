/**
 * =========================================================================
 * GÓI MỞ RỘNG NÂNG CẤP TÍNH NĂNG LỊCH GIẢNG (addon-lichgiang.js — v5)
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
 *  7. Lọc riêng 13 GV cơ hữu Khoa XDĐ để tổng hợp/theo dõi; chuyển 3 đ/c kiêm giảng
 *     cùng 8 đ/c giảng viên mời giảng của Trường sang Danh bạ Mời giảng chọn theo lịch.
 *  8. Nút "📄 Nhập lịch Giảng CT cũ (PDF)" dành riêng cho Trưởng Khoa (GV01) & Kỹ thuật (GV13):
 *     - Tải tệp PDF tự động bóc chữ (pdf.js) & lọc riêng buổi của 13 GV cơ hữu.
 *     - Dán nhanh bảng lịch (cho PDF scan ảnh dấu đỏ).
 *     - Tự rã cụm bài linh hoạt 4 / 8 / 12 / 16 tiết (1–4 buổi Sáng/Chiều, né T7-CN).
 *     - Đính kèm Link PDF gốc (Google Drive), tự cộng giờ giảng, báo trùng & Chuông TB.
 *  9. Tối ưu Banner hiển thị trên điện thoại: rút gọn "Năm 2027", đưa Nút Tài khoản /
 *     Đăng nhập xuống hàng dưới nằm gọn bên phải (hết lỗi tràn mép màn hình).
 * =========================================================================
 */
(function () {
    'use strict';

    // Mã 3 giảng viên kiêm giảng tách khỏi nhóm 13 GV cơ hữu Khoa XDĐ
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Danh mục chuẩn 11 giảng viên kiêm giảng & thường xuyên được Khoa mời giảng
    // (SĐT không lưu cứng trên GitHub Public để bảo mật — tự kế thừa hoặc dán 1 chạm lưu lên Google Sheets)
    const SCHOOL_INVITED_LECTURERS = [
        { name: 'ThS. GVC Dương Trung Kiên', unit: 'Khoa Lý luận cơ sở', phone: '' },
        { name: 'ThS. GV Dương Thị Thùy Dung', unit: 'Khoa Lý luận cơ sở', phone: '' },
        { name: 'TS. GVC Phan Thanh Nhất', unit: 'Phó Hiệu trưởng', phone: '', sourceId: 'GV14' },
        { name: 'ThS. GVC Nguyễn Tùng Lâm', unit: 'Trưởng khoa NNPL', phone: '' },
        { name: 'ThS. GVC Nguyễn Văn Toàn', unit: 'P. Trưởng khoa Lý luận cơ sở', phone: '' },
        { name: 'ThS. GVC Vũ Thị Thảo', unit: 'P. Trưởng phòng TC,HC,TTTL', phone: '', sourceId: 'GV16' },
        { name: 'ThS. GVC Ngô Khắc Ngọc', unit: 'Hiệu trưởng', phone: '' },
        { name: 'ThS. GVC Hoàng Nguyễn Trí Dương', unit: 'Phó Hiệu trưởng', phone: '' },
        { name: 'ThS. GVC Nguyễn Thành Vinh', unit: 'P. Trưởng khoa NNPL', phone: '' },
        { name: 'ThS. GVC Đỗ Văn Hòa', unit: 'Trưởng khoa Lý luận cơ sở', phone: '' },
        { name: 'ThS. GVC Phan Thị Nga', unit: 'Phó Hiệu trưởng', phone: '', sourceId: 'GV15' }
    ];

    // Trạng thái nội bộ của gói mở rộng
    let selectedSessionIdxs = new Set();
    let lastCheckedSessionIdx = null;
    let dragSessionIdxs = [];
    let autoKeepDatesOnMove = true;
    let autoDragLessonGroup = true;
    let isInitialized = false;
    let isPatchingCoreUI = false;
    let patchDebounceTimer = null;

    // Bộ đệm tạm cho hộp thoại Nhập lịch Giảng CT cũ (PDF)
    let extImportSessions = [];
    let extImportAllParsed = [];
    let extImportMode = 'pdf';
    let pdfJsLoadPromise = null;

    /**
     * Nạp tự động bộ CSS cho thanh thao tác cụm, kéo-thả, thẻ khách mời,
     * nhập PDF CT cũ & tối ưu Banner hiển thị trên điện thoại
     */
    function injectAddonStyles() {
        if (document.getElementById('addon-lichgiang-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-lichgiang-css';
        style.textContent = `
            /* Bổ sung mũi tên nhỏ để nhận diện rõ nút Đăng nhập / Đổi tài khoản */
            .header-right .user-btn::after {
                content: "▾";
                font-size: 11px;
                opacity: 0.85;
                margin-left: 2px;
            }

            /* Tối ưu Banner hiển thị trên điện thoại: không bị khuất nút Đăng nhập */
            @media (max-width: 768px) {
                .header-inner {
                    padding: 8px 12px !important;
                    gap: 6px !important;
                }
                .header-right {
                    display: grid !important;
                    grid-template-columns: auto auto 1fr !important;
                    align-items: center !important;
                    gap: 7px 8px !important;
                    padding-top: 7px !important;
                    width: 100% !important;
                }
                .header-right .cloud-pill {
                    grid-row: 1;
                    grid-column: 1;
                    justify-self: start;
                    padding: 5px 10px !important;
                    font-size: 11.5px !important;
                }
                .header-right .year-pill {
                    grid-row: 1;
                    grid-column: 2;
                    justify-self: start;
                    padding: 5px 10px !important;
                    font-size: 11.5px !important;
                }
                .header-right .notif-wrap {
                    grid-row: 1;
                    grid-column: 3;
                    justify-self: end;
                }
                .header-right .notif-bell-btn {
                    width: 34px !important;
                    height: 34px !important;
                }
                .header-right .user-btn {
                    grid-row: 2;
                    grid-column: 1 / -1;
                    justify-self: end;
                    padding: 5px 13px !important;
                    font-size: 12px !important;
                    max-width: 100%;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .notif-dropdown {
                    top: 158px !important;
                }
            }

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

            .invited-dir-wrap {
                max-height: 290px;
                overflow-y: auto;
                border: 1px solid var(--border, #E2E8F0);
                border-radius: 8px;
                margin-bottom: 12px;
            }
            .invited-dir-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
            }
            .invited-dir-table th {
                position: sticky;
                top: 0;
                background: #F1F5F9;
                padding: 7px 6px;
                text-align: left;
                border-bottom: 1px solid #CBD5E1;
                z-index: 2;
            }
            .invited-dir-table td {
                padding: 5px 6px;
                border-bottom: 1px solid #E2E8F0;
                vertical-align: middle;
            }

            /* Giao diện Modal rộng cho Nhập lịch Giảng CT cũ (PDF) */
            .modal-box.modal-wide {
                max-width: 860px !important;
            }
            .badge-purple {
                background: #F3E8FF;
                color: #6D28D9;
            }
            .week-slot-card.hp-ct_cu {
                border-left-color: #7C3AED;
                background: #FAF5FF;
            }
            .ext-mode-tabs {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 10px;
            }
            .ext-mode-box {
                background: #F8FAFC;
                border: 1px solid var(--border-strong, #CBD5E1);
                border-radius: 8px;
                padding: 10px 12px;
                margin-bottom: 12px;
            }
            .ext-pdf-drop {
                border: 2px dashed #93C5FD;
                background: #EFF6FF;
                border-radius: 8px;
                padding: 12px;
                text-align: center;
            }
            .ext-staging-wrap {
                max-height: 270px;
                overflow-y: auto;
                border: 1px solid var(--border-strong, #CBD5E1);
                border-radius: 8px;
                margin-bottom: 10px;
            }
            .ext-source-banner {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 9px 12px;
                margin-bottom: 10px;
                border-radius: 8px;
                background: #FAF5FF;
                border: 1.5px solid #D8B4FE;
                color: #5B21B6;
                font-size: 12.5px;
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Nâng cấp khung DOM bảng danh sách buổi giảng (chèn thanh chọn cụm, cột chọn,
     * nút Danh bạ Mời giảng, nút Nhập lịch Giảng CT cũ (PDF) & bộ lọc CT_CU)
     */
    function ensureScheduleEditorDOM() {
        const schedToolbar = document.querySelector('#tab-schedule .section-head .toolbar');
        if (schedToolbar) {
            let btnPdf = document.getElementById('btn-open-ext-pdf');
            if (!btnPdf) {
                btnPdf = document.createElement('button');
                btnPdf.type = 'button';
                btnPdf.id = 'btn-open-ext-pdf';
                btnPdf.className = 'btn btn-amber';
                btnPdf.style.display = 'none'; // Mặc định ẩn, chỉ bật cho Trưởng Khoa & GV13
                btnPdf.onclick = function () {
                    if (typeof window.openExternalPdfModal === 'function') window.openExternalPdfModal();
                };
                schedToolbar.insertBefore(btnPdf, schedToolbar.firstChild);
            }
            btnPdf.textContent = '📄 Nhập lịch Giảng CT cũ (PDF)';

            if (!document.getElementById('btn-open-invited-sched')) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-open-invited-sched';
                btn.className = 'btn btn-blue';
                btn.textContent = '🏛️ Danh bạ Mời giảng';
                btn.onclick = function () {
                    if (typeof window.openInvitedDirectoryModal === 'function') window.openInvitedDirectoryModal();
                };
                schedToolbar.insertBefore(btn, schedToolbar.firstChild);
            }
        }

        // Bổ sung tùy chọn lọc "CT cũ" vào thanh lọc học phần của Kho lịch
        const hpFilter = document.getElementById('sched-filter-hp');
        if (hpFilter && !hpFilter.querySelector('option[value="CT_CU"]')) {
            const opt = document.createElement('option');
            opt.value = 'CT_CU';
            opt.textContent = 'Lịch Giảng CT cũ';
            hpFilter.appendChild(opt);
        }

        // Bổ sung huy hiệu màu cho CT cũ trên Góc nhìn Tuần
        const weekLegend = document.querySelector('#sched-view-week .panel-head .toolbar:last-child');
        if (weekLegend && !weekLegend.querySelector('.badge-purple')) {
            const sp = document.createElement('span');
            sp.className = 'badge badge-purple';
            sp.textContent = 'CT cũ';
            weekLegend.appendChild(sp);
        }

        const staffToolbar = document.querySelector('#tab-staff .section-head .toolbar');
        if (staffToolbar && !document.getElementById('btn-open-invited-staff')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btn-open-invited-staff';
            btn.className = 'btn btn-blue';
            btn.textContent = '🏛️ Danh bạ Mời giảng (11 đ/c)';
            btn.onclick = function () {
                if (typeof window.openInvitedDirectoryModal === 'function') window.openInvitedDirectoryModal();
            };
            staffToolbar.insertBefore(btn, staffToolbar.firstChild);
        }

        const tbody = document.getElementById('sched-items-body');
        if (!tbody) return;
        const table = tbody.closest('table');
        const tableWrap = tbody.closest('.table-wrap');
        const panel = tbody.closest('.panel');
        if (!table || !tableWrap || !panel) return;

        const titleEl = panel.querySelector('.panel-title');
        if (titleEl) {
            titleEl.textContent = 'Danh sách buổi giảng (Chọn cụm 🧩 / Kéo thả ⠿ / Mời ngoài)';
        }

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

        // Đăng ký mã học phần mở rộng CT_CU (Lịch Giảng CT cũ)
        if (APP.HP_META && !APP.HP_META['CT_CU']) {
            APP.HP_META['CT_CU'] = {
                block: 'Lịch giảng Chương trình cũ (do Trường / Bộ phận khác ban hành)',
                name: 'Lịch Giảng CT cũ tích hợp từ PDF',
                totalLessons: 0
            };
        }

        injectAddonStyles();
        ensureScheduleEditorDOM();

        const {
            getState, saveState, openModal, closeModal, showToast, esc, normalizePhone,
            campusLabel, formatDateLocalISO, parseLocalDate, fmtDateVN, fmtShortDateVN,
            getCurrentUser, isAdminOrTechSupport, canEditSchedule, getActiveSchedule,
            renderAll, renderScheduleList, renderNotificationsBell, fitA4Preview,
            HP_META, ALL_HPS
        } = APP;

        function setModalWide(wide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('modal-wide', !!wide);
        }

        // Tự thu gọn độ rộng Modal khi đóng
        const origCloseModal = window.closeModal;
        if (typeof origCloseModal === 'function' && !origCloseModal.__wrappedWide) {
            const wrappedClose = function () {
                setModalWide(false);
                return origCloseModal.apply(this, arguments);
            };
            wrappedClose.__wrappedWide = true;
            window.closeModal = wrappedClose;
        }

        // =========================================================
        // 1. NHÓM HÀM PHÂN QUYỀN, LỌC 13 GV CƠ HỮU & DANH BẠ MỜI GIẢNG
        // =========================================================
        /**
         * Chỉ Trưởng Khoa (GV01 / isHead) và Kỹ thuật (GV13 / isTech)
         * mới được nhìn thấy và sử dụng nút "Nhập lịch Giảng CT cũ (PDF)"
         */
        function canUseOldProgramPdf(u) {
            const user = u || getCurrentUser();
            return !!(user && (user.isHead || user.isTech || user.id === 'GV01' || user.id === 'GV13'));
        }

        function updateExtPdfButtonVisibility() {
            const btnPdf = document.getElementById('btn-open-ext-pdf');
            if (!btnPdf) return;
            const allowed = canUseOldProgramPdf();
            btnPdf.textContent = '📄 Nhập lịch Giảng CT cũ (PDF)';
            btnPdf.style.display = allowed ? 'inline-flex' : 'none';
        }

        function isCoreLecturer(l) {
            return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        }

        function getCoreLecturers() {
            const st = getState();
            return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
        }

        function extractPersonCoreName(name) {
            return String(name || '')
                .replace(/^\d+\.\s*/, '')
                .replace(/\b(PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
                .replace(/đ\/c\.?\s*/gi, '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
        }

        function isSameLecturerName(a, b) {
            if (!a || !b) return false;
            const ca = extractPersonCoreName(a);
            const cb = extractPersonCoreName(b);
            return !!(ca && cb && ca === cb);
        }

        function ensureGuestStore() {
            const st = getState();
            if (!st) return [];
            if (!Array.isArray(st.guestLecturers)) {
                st.guestLecturers = [];
            }
            const rawLecturers = Array.isArray(st.lecturers) ? st.lecturers : [];

            SCHOOL_INVITED_LECTURERS.forEach(item => {
                const srcGv = item.sourceId ? rawLecturers.find(l => l.id === item.sourceId) : null;
                const fallbackPhone = srcGv && srcGv.phone ? formatPhoneDots(srcGv.phone) : '';
                const existing = st.guestLecturers.find(g => isSameLecturerName(g.name, item.name));

                if (!existing) {
                    st.guestLecturers.push({
                        name: item.name,
                        unit: item.unit,
                        phone: fallbackPhone,
                        isSchoolInvited: true
                    });
                } else {
                    if (!existing.unit && item.unit) existing.unit = item.unit;
                    if (!existing.phone && fallbackPhone) existing.phone = fallbackPhone;
                    if (existing.isSchoolInvited === undefined) existing.isSchoolInvited = true;
                }
            });

            const cnt = st.guestLecturers.length;
            const b1 = document.getElementById('btn-open-invited-sched');
            const b2 = document.getElementById('btn-open-invited-staff');
            if (b1) b1.textContent = `🏛️ Danh bạ Mời giảng (${cnt})`;
            if (b2) b2.textContent = `🏛️ Danh bạ Mời giảng (${cnt} đ/c)`;

            return st.guestLecturers;
        }

        function findCoreLecturerByName(name) {
            if (!name) return null;
            return getCoreLecturers().find(l => isSameLecturerName(l.name, name)) || null;
        }

        function findGuestByName(name) {
            if (!name) return null;
            return ensureGuestStore().find(g => isSameLecturerName(g.name, name)) || null;
        }

        function findLecturerByNameExt(name) {
            return findCoreLecturerByName(name);
        }

        function canEditScheduleExt(sc) {
            if (!sc) return false;
            const u = getCurrentUser();
            if (!u) return false;
            if (isAdminOrTechSupport(u)) return true;
            // Lịch Giảng CT cũ (PDF): dành riêng cho Trưởng Khoa (GV01) và Kỹ thuật (GV13)
            if (sc.hp === 'CT_CU' || sc.isExternalSchedule) {
                return canUseOldProgramPdf(u);
            }
            return canEditSchedule(sc);
        }

        function checkConflictsExt(lecturerName, dateISO, sessionType, campusCode, excludeSchedId, excludeSessIdx) {
            const conflicts = [];
            if (!lecturerName || !dateISO) return conflicts;
            const cleanLower = String(lecturerName).trim().toLowerCase();
            if (
                !cleanLower ||
                cleanLower.includes('tự nghiên cứu') ||
                cleanLower.includes('ban coi thi') ||
                cleanLower.includes('phòng qlđt') ||
                cleanLower.includes('mời khoa')
            ) {
                return conflicts;
            }

            const st = getState();
            const gvObj = findCoreLecturerByName(lecturerName);

            (st && Array.isArray(st.schedules) ? st.schedules : []).forEach(sc => {
                (sc.sessions || []).forEach((s, idx) => {
                    if (sc.id === excludeSchedId && idx === excludeSessIdx) return;
                    if (!s.lecturer || s.date !== dateISO) return;
                    if (!isSameLecturerName(s.lecturer, lecturerName)) return;

                    const hpTag = sc.hp === 'CT_CU' ? 'CT cũ' : sc.hp;
                    if (s.session === sessionType) {
                        conflicts.push({
                            level: 'red',
                            text: `🔴 Trùng buổi: ${lecturerName} đang có lịch ${sc.className} (${hpTag}) — ${s.session} ${fmtShortDateVN(s.date)}`
                        });
                    } else if (sc.campus && campusCode && sc.campus !== campusCode) {
                        conflicts.push({
                            level: 'orange',
                            text: `🟠 Khác cơ sở cùng ngày: ${campusLabel(campusCode)} ↔ ${campusLabel(sc.campus)} (${sc.className})`
                        });
                    }
                });
            });

            if (gvObj && st && Array.isArray(st.logs)) {
                st.logs.forEach(lg => {
                    if (lg.gvId !== gvObj.id || lg.group !== 'NCTT') return;
                    const fromD = lg.fromDate || lg.date;
                    const toD = lg.toDate || lg.date;
                    if (fromD && toD && dateISO >= fromD && dateISO <= toD) {
                        conflicts.push({
                            level: 'yellow',
                            text: `🟡 Trùng đợt NCTT: ${lg.location || lg.detail || 'Đi thực tế'} (${fmtShortDateVN(fromD)}–${fmtShortDateVN(toD)})`
                        });
                    }
                });
            }

            return conflicts;
        }

        function getScheduleConflictsSummaryExt(sc) {
            const res = { red: [], orange: [], yellow: [] };
            if (!sc || !Array.isArray(sc.sessions)) return res;
            sc.sessions.forEach((s, idx) => {
                const list = checkConflictsExt(s.lecturer, s.date, s.session, sc.campus, sc.id, idx);
                list.forEach(c => {
                    if (c.level === 'red') res.red.push({ idx, ...c });
                    else if (c.level === 'orange') res.orange.push({ idx, ...c });
                    else res.yellow.push({ idx, ...c });
                });
            });
            return res;
        }

        function formatFullLecturerName(gvOrName) {
            const gv = (typeof gvOrName === 'string') ? findCoreLecturerByName(gvOrName) : gvOrName;
            if (!gv) {
                const guest = (typeof gvOrName === 'string') ? findGuestByName(gvOrName) : null;
                return guest ? guest.name : String(gvOrName || '');
            }
            const rawName = String(gv.name || '').trim();
            if (/\b(GVC|GV)\b/i.test(rawName)) return rawName;
            if (gv.isHead) return rawName;

            const rankStr = String(gv.rank || '');
            const rankTag = /\bGVC\b/i.test(rankStr) ? 'GVC' : (/\bGV\b/i.test(rankStr) ? 'GV' : '');
            if (!rankTag) return rawName;

            const m = rawName.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
            return m ? `${m[1]} ${rankTag} ${m[2]}` : `${rankTag} ${rawName}`;
        }

        function getLecturerUnitForA4(gv) {
            if (!gv) return '';
            if (gv.isHead) return 'Trưởng khoa Xây dựng Đảng';
            const r = String(gv.role || '');
            if (/Phó Hiệu trưởng/i.test(r)) return 'Phó Hiệu trưởng';
            if (/Phó Trưởng Khoa/i.test(r)) return 'Phó Trưởng khoa Xây dựng Đảng';
            if (/Phó Trưởng phòng/i.test(r)) return 'Phó Trưởng phòng';
            return 'Khoa Xây dựng Đảng';
        }

        function formatPhoneDots(phone) {
            const d = normalizePhone(phone);
            if (d.length === 10) return `${d.slice(0, 4)}.${d.slice(4, 7)}.${d.slice(7)}`;
            if (d.length === 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
            return String(phone || '').trim();
        }

        function fmtDayWordVN(iso) {
            if (!iso) return '';
            const d = parseLocalDate(iso);
            const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
            return days[d.getDay()] || '';
        }

        /**
         * Tiện ích ngày làm việc & tự rã 1 bài (4 / 8 / 12 / 16 tiết hoặc bất kỳ)
         * thành các buổi Sáng / Chiều liên tiếp (mỗi buổi tối đa 4 tiết, tự né T7-CN)
         */
        function ensureWorkDateExt(d, skipWknd) {
            const nd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
            if (skipWknd) {
                while (nd.getDay() === 0 || nd.getDay() === 6) {
                    nd.setDate(nd.getDate() + 1);
                }
            }
            return nd;
        }

        function advanceSlotExt(dateObj, sessType, skipWknd) {
            if (sessType === 'S') {
                return { dateObj: new Date(dateObj.getTime()), session: 'C' };
            }
            const nextD = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() + 1, 12, 0, 0);
            return { dateObj: ensureWorkDateExt(nextD, skipWknd), session: 'S' };
        }

        function expandLessonToSessions(startDateISO, startSess, content, totalHours, lecturerObj, skipWknd) {
            let curDate = ensureWorkDateExt(parseLocalDate(startDateISO), skipWknd);
            let curSess = startSess === 'C' ? 'C' : 'S';
            const total = Math.max(0, Number(totalHours) || 0);
            const out = [];

            const makeRow = (dISO, sess, text, hrs) => ({
                date: dISO,
                session: sess,
                content: text,
                hours: hrs,
                lecturer: lecturerObj.lecturer || '',
                lecturerUnit: lecturerObj.lecturerUnit || '',
                lecturerPhone: lecturerObj.lecturerPhone || '',
                isGuest: !!lecturerObj.isGuest
            });

            if (total === 0) {
                out.push(makeRow(formatDateLocalISO(curDate), curSess, content, 0));
                const next = advanceSlotExt(curDate, curSess, skipWknd);
                return { sessions: out, nextDateISO: formatDateLocalISO(next.dateObj), nextSession: next.session };
            }

            let remaining = total;
            let partIdx = 0;
            while (remaining > 0) {
                const blockHours = Math.min(4, remaining);
                out.push(makeRow(
                    formatDateLocalISO(curDate),
                    curSess,
                    partIdx === 0 ? content : 'Tiếp theo',
                    blockHours
                ));
                remaining = Math.round((remaining - blockHours) * 10) / 10;
                partIdx++;
                const next = advanceSlotExt(curDate, curSess, skipWknd);
                curDate = next.dateObj;
                curSess = next.session;
            }

            return {
                sessions: out,
                nextDateISO: formatDateLocalISO(curDate),
                nextSession: curSess
            };
        }

        // =========================================================
        // 1B. CƠ CHẾ LỌC 13 GIẢNG VIÊN CƠ HỮU AN TOÀN VỚI GOOGLE SHEETS
        // =========================================================
        function patchCore13StaticLabels() {
            // Rút ngắn "Năm công tác: 2027" -> "Năm 2027" cho gọn gàng trên điện thoại & desktop
            const yearPill = document.querySelector('.app-header .year-pill');
            if (yearPill && /Năm công tác/i.test(yearPill.textContent || '')) {
                yearPill.textContent = 'Năm 2027';
            }

            const railStaff = document.querySelector('.rail-btn[data-tab="staff"]');
            if (railStaff) railStaff.setAttribute('data-tip', 'NHÂN SỰ (13 GV cơ hữu & Định mức)');

            const drawerStaff = document.querySelector('.drawer-item[onclick*="staff"]');
            if (drawerStaff) drawerStaff.textContent = '👥 Nhân sự (13 GV cơ hữu)';

            const staffSub = document.querySelector('#tab-staff .section-sub');
            if (staffSub) {
                staffSub.textContent = 'Danh sách 13 giảng viên cơ hữu của Khoa (đã tách 3 đ/c kiêm giảng sang Danh bạ Mời giảng), thống kê tiết phân công Lần 4 và phân quyền soạn lịch';
            }

            const staffTitle = document.querySelector('#tab-staff .panel-title');
            if (staffTitle) {
                staffTitle.textContent = 'Danh sách 13 Giảng viên cơ hữu & Phân quyền soạn lịch';
            }

            const formScopeOpt = document.querySelector('#form-scope-select option[value="KHOA"]');
            if (formScopeOpt) {
                formScopeOpt.textContent = 'Phạm vi: Toàn Khoa (13 GV cơ hữu)';
            }
        }

        function withCoreLecturersOnly(fn) {
            const st = getState();
            if (!st || !Array.isArray(st.lecturers)) return fn();
            ensureGuestStore();
            const origLecturers = st.lecturers;
            const coreOnly = origLecturers.filter(isCoreLecturer);
            try {
                st.lecturers = coreOnly;
                return fn();
            } finally {
                st.lecturers = origLecturers;
            }
        }

        function trimSelectToCore13(selId, keepFirstAll) {
            const sel = document.getElementById(selId);
            if (!sel) return;
            const prevVal = sel.value;
            const core = getCoreLecturers();
            sel.innerHTML = '';
            if (keepFirstAll) {
                const oAll = document.createElement('option');
                oAll.value = 'ALL';
                oAll.textContent = 'Tất cả giảng viên cơ hữu (13 GV)';
                sel.appendChild(oAll);
            }
            core.forEach(l => {
                const o = document.createElement('option');
                o.value = l.id;
                if (selId === 'lec-filter-gv') {
                    o.textContent = `Xem thư viện: ${formatFullLecturerName(l)}`;
                } else if (selId === 'tech-target-gv') {
                    o.textContent = `${l.id} — ${l.name} (${l.phone})`;
                } else {
                    o.textContent = `${l.id} — ${formatFullLecturerName(l)}`;
                }
                sel.appendChild(o);
            });
            if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
                sel.value = prevVal;
            }
        }

        /**
         * Gắn huy hiệu nhận diện "🏛️ Lịch Giảng CT cũ" và link mở PDF gốc lên thẻ Kho lịch
         */
        function patchScheduleCardsBadges() {
            updateExtPdfButtonVisibility();
            const st = getState();
            if (!st || !Array.isArray(st.schedules)) return;
            document.querySelectorAll('.sched-card').forEach(card => {
                const onclickStr = card.getAttribute('onclick') || '';
                const m = onclickStr.match(/selectSchedule\('([^']+)'\)/);
                if (!m) return;
                const sc = st.schedules.find(x => x.id === m[1]);
                if (!sc) return;

                if (sc.hp === 'CT_CU' || sc.isExternalSchedule) {
                    const hpBadge = card.querySelector('.badge-blue');
                    if (hpBadge) {
                        hpBadge.className = 'badge badge-purple';
                        hpBadge.textContent = '🏛️ Lịch Giảng CT cũ';
                    }
                    if (sc.sourcePdfUrl && !card.querySelector('.ext-pdf-card-link')) {
                        const a = document.createElement('a');
                        a.className = 'btn btn-sm btn-blue ext-pdf-card-link';
                        a.style.cssText = 'padding:2px 7px; font-size:11px; margin-top:2px; align-self:flex-start; text-decoration:none;';
                        a.href = sc.sourcePdfUrl;
                        a.target = '_blank';
                        a.textContent = '📄 Mở PDF gốc';
                        a.onclick = function (e) { e.stopPropagation(); };
                        card.appendChild(a);
                    }
                }
            });
        }

        function postPatchCore13TextAndTitles() {
            patchCore13StaticLabels();
            patchScheduleCardsBadges();
            updateExtPdfButtonVisibility();

            const ovSub = document.getElementById('ov-subtitle');
            if (ovSub && /16\s*giảng\s*viên/i.test(ovSub.textContent)) {
                ovSub.textContent = ovSub.textContent.replace(/16\s*giảng\s*viên/gi, '13 giảng viên cơ hữu');
            }

            const formSheet = document.getElementById('form-a4-sheet');
            if (formSheet && /16\s*giảng\s*viên/i.test(formSheet.innerHTML)) {
                formSheet.innerHTML = formSheet.innerHTML.replace(/16\s*giảng\s*viên/gi, '13 giảng viên cơ hữu');
            }

            const core = getCoreLecturers();
            document.querySelectorAll('#staff-table-body tr').forEach(tr => {
                const tds = tr.querySelectorAll('td');
                if (tds.length >= 2) {
                    const idTxt = (tds[0].textContent || '').trim();
                    const gv = core.find(l => l.id === idTxt);
                    if (gv) {
                        const strong = tds[1].querySelector('strong');
                        if (strong) strong.textContent = formatFullLecturerName(gv);
                    }
                }
            });

            document.querySelectorAll('#logs-table-body tr').forEach(tr => {
                const txt = tr.textContent || '';
                if (/\b(GV14|GV15|GV16)\b/.test(txt)) {
                    tr.style.display = 'none';
                }
            });
        }

        function syncCore13AllViews() {
            if (isPatchingCoreUI) return;
            isPatchingCoreUI = true;
            try {
                const st = getState();
                if (st && ADJUNCT_IDS.has(st.currentUserId)) {
                    st.currentUserId = 'GV01';
                }
                ensureGuestStore();
                trimSelectToCore13('log-filter-gv', true);
                trimSelectToCore13('lec-filter-gv', false);
                trimSelectToCore13('tech-target-gv', false);

                withCoreLecturersOnly(() => {
                    renderAll();
                });

                postPatchCore13TextAndTitles();
                setTimeout(fitA4Preview, 50);
            } catch (err) {
                console.warn('[addon-lichgiang.js] Lỗi đồng bộ khung 13 GV cơ hữu:', err);
            } finally {
                isPatchingCoreUI = false;
            }
        }

        // =========================================================
        // 1C. QUẢN LÝ DANH BẠ 11 GIẢNG VIÊN MỜI GIẢNG & DÁN NHANH SĐT
        // =========================================================
        function openInvitedDirectoryModal() {
            const guests = ensureGuestStore();
            const rowsHTML = guests.map((g, i) => `
                <tr>
                    <td style="text-align:center; font-weight:700; width:28px;">${i + 1}</td>
                    <td>
                        <input type="text" class="input" style="padding:4px 6px; font-size:12px;" value="${esc(g.name || '')}" onchange="updateInvitedField(${i}, 'name', this.value)">
                    </td>
                    <td>
                        <input type="text" class="input" style="padding:4px 6px; font-size:12px;" value="${esc(g.unit || '')}" placeholder="Đơn vị công tác" onchange="updateInvitedField(${i}, 'unit', this.value)">
                    </td>
                    <td style="width:118px;">
                        <input type="tel" class="input" style="padding:4px 6px; font-size:12px;" value="${esc(g.phone || '')}" placeholder="Nhập SĐT..." onchange="updateInvitedField(${i}, 'phone', this.value)">
                    </td>
                    <td style="text-align:center; width:34px;">
                        <button type="button" class="btn-icon" title="Xóa" onclick="deleteInvitedDirectoryItem(${i})">🗑️</button>
                    </td>
                </tr>
            `).join('');

            setModalWide(true);
            openModal(`🏛️ Danh bạ Kiêm giảng & Mời giảng của Trường (${guests.length} đ/c)`, `
                <div style="background:#EFF6FF; border:1px solid #BFDBFE; color:#1E3A8A; border-radius:8px; padding:8px 10px; font-size:12px; margin-bottom:10px;">
                    Nhóm này <strong>không cộng vào tổng 13 GV cơ hữu Khoa XDĐ</strong>, chỉ dùng để chọn giảng viên khi soạn Lịch giảng và in đủ Chức danh + Đơn vị + SĐT trên bản A4.
                </div>

                <details style="border:1px solid #A7F3D0; background:#ECFDF5; border-radius:8px; padding:8px 10px; margin-bottom:12px;">
                    <summary style="cursor:pointer; font-size:12.5px; font-weight:800; color:#065F46;">
                        📋 Dán nhanh danh sách có SĐT (tự khớp tên &amp; lưu lên Google Sheets)
                    </summary>
                    <div style="margin-top:8px;">
                        <textarea class="textarea" id="invited-bulk-paste" rows="4" style="font-size:12px; margin-bottom:6px;" placeholder="Dán nguyên đoạn danh sách (VD: 1. ThS. GVC Dương Trung Kiên, Khoa Lý luận cơ sở SĐT: 09xx.xxx.xxx; ...) rồi bấm nút bên dưới"></textarea>
                        <button type="button" class="btn btn-sm btn-primary" onclick="parseAndImportInvitedPhones()">⚡ Tự nhận diện &amp; Cập nhật SĐT</button>
                    </div>
                </details>

                <div class="invited-dir-wrap">
                    <table class="invited-dir-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Học vị, chức danh &amp; Họ tên</th>
                                <th>Đơn vị công tác / Chức vụ</th>
                                <th>SĐT</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>${rowsHTML}</tbody>
                    </table>
                </div>

                <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:8px; padding:10px; margin-bottom:10px;">
                    <div style="font-size:12px; font-weight:800; color:var(--navy); margin-bottom:6px;">+ Thêm giảng viên mời giảng mới</div>
                    <div class="form-grid" style="margin-bottom:8px;">
                        <div class="field field-full">
                            <input type="text" class="input" id="inv-new-name" placeholder="VD: ThS. GVC Nguyễn Văn A">
                        </div>
                        <div class="field">
                            <input type="text" class="input" id="inv-new-unit" placeholder="Đơn vị công tác / Chức vụ">
                        </div>
                        <div class="field">
                            <input type="tel" class="input" id="inv-new-phone" placeholder="Số điện thoại">
                        </div>
                    </div>
                    <button type="button" class="btn btn-sm btn-green" onclick="addInvitedDirectoryItem()">+ Thêm vào danh bạ</button>
                </div>
            `);
        }

        function updateInvitedField(idx, field, val) {
            const guests = ensureGuestStore();
            if (!guests[idx]) return;
            guests[idx][field] = field === 'phone' ? formatPhoneDots(val) : String(val || '').trim();
            saveState();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            showToast('Đã lưu thay đổi vào Danh bạ Mời giảng!');
        }

        function addInvitedDirectoryItem() {
            const name = (document.getElementById('inv-new-name').value || '').trim();
            const unit = (document.getElementById('inv-new-unit').value || '').trim();
            const phone = formatPhoneDots((document.getElementById('inv-new-phone').value || '').trim());
            if (!name) {
                showToast('Vui lòng nhập họ tên giảng viên mời giảng!');
                return;
            }
            const guests = ensureGuestStore();
            const exist = guests.find(g => isSameLecturerName(g.name, name));
            if (exist) {
                exist.name = name;
                if (unit) exist.unit = unit;
                if (phone) exist.phone = phone;
            } else {
                guests.push({ name, unit, phone, isSchoolInvited: true });
            }
            saveState();
            openInvitedDirectoryModal();
            renderActiveScheduleEditorExt();
            showToast(`Đã lưu ${name} vào Danh bạ Mời giảng!`);
        }

        function deleteInvitedDirectoryItem(idx) {
            const guests = ensureGuestStore();
            if (idx < 0 || idx >= guests.length) return;
            const removed = guests.splice(idx, 1)[0];
            saveState();
            openInvitedDirectoryModal();
            renderActiveScheduleEditorExt();
            showToast(`Đã xóa ${removed ? removed.name : 'mục'} khỏi Danh bạ Mời giảng.`);
        }

        function parseAndImportInvitedPhones() {
            const rawEl = document.getElementById('invited-bulk-paste');
            const raw = (rawEl ? rawEl.value : '').trim();
            if (!raw) {
                showToast('Vui lòng dán danh sách giảng viên có SĐT vào ô trước!');
                return;
            }

            const normalized = raw
                .replace(/;\s*(?=(?:SĐT|SDT|ĐT)\b)/gi, ', ')
                .replace(/\r\n/g, '\n');

            const chunks = normalized
                .split(/[\n;]+|(?=\b\d+\.\s*(?:PGS|GS|TS|ThS|CN|GVC|GV))/i)
                .map(s => s.trim())
                .filter(Boolean);

            const guests = ensureGuestStore();
            let updatedCount = 0;
            let addedCount = 0;

            chunks.forEach(chunk => {
                const phoneMatch = chunk.match(/(?:SĐT|SDT|ĐT)?\s*[:\-]?\s*(0[\d.\s-]{8,13}\d)/i);
                const phoneFormatted = phoneMatch ? formatPhoneDots(phoneMatch[1]) : '';

                let clean = chunk
                    .replace(/(?:[-,;\s]*(?:SĐT|SDT|ĐT)\s*[:\-]?\s*)?0[\d.\s-]{8,13}\d.*$/i, '')
                    .replace(/^\d+\.\s*/, '')
                    .replace(/\s+/g, ' ')
                    .trim();
                if (!clean || clean.length < 4) return;

                let namePart = clean;
                let unitPart = '';
                const commaIdx = clean.indexOf(',');
                if (commaIdx > 0) {
                    namePart = clean.slice(0, commaIdx).trim();
                    unitPart = clean.slice(commaIdx + 1).replace(/^[,\s-]+|[,\s-]+$/g, '').trim();
                }

                namePart = namePart
                    .replace(/\b(TS|ThS|PGS|GS|CN)\.\s*(GVC|GV)\b/gi, '$1. $2')
                    .replace(/\s+/g, ' ')
                    .trim();

                const existing = guests.find(g => isSameLecturerName(g.name, namePart));
                if (existing) {
                    if (phoneFormatted) {
                        existing.phone = phoneFormatted;
                        updatedCount++;
                    }
                    if (!existing.unit && unitPart) existing.unit = unitPart;
                } else if (namePart.length >= 5) {
                    guests.push({
                        name: namePart,
                        unit: unitPart,
                        phone: phoneFormatted,
                        isSchoolInvited: true
                    });
                    addedCount++;
                }
            });

            if (updatedCount === 0 && addedCount === 0) {
                showToast('Không nhận diện được SĐT hợp lệ. Hãy kiểm tra lại định dạng văn bản dán vào.');
                return;
            }

            saveState();
            openInvitedDirectoryModal();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            showToast(`✅ Đã cập nhật SĐT cho ${updatedCount} đ/c${addedCount ? ` và thêm mới ${addedCount} đ/c` : ''} (đã đồng bộ Google Sheets)!`);
        }

        // =========================================================
        // 1D. NHẬP LỊCH GIẢNG CT CŨ (PDF) — DÀNH RIÊNG TRƯỞNG KHOA & GV13
        // =========================================================
        function loadPdfJsLib() {
            if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
            if (pdfJsLoadPromise) return pdfJsLoadPromise;
            pdfJsLoadPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
                script.onload = function () {
                    if (window.pdfjsLib) {
                        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
                            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
                        resolve(window.pdfjsLib);
                    } else {
                        reject(new Error('Không khởi tạo được bộ đọc PDF'));
                    }
                };
                script.onerror = function () {
                    reject(new Error('Không tải được thư viện đọc PDF (kiểm tra kết nối mạng)'));
                };
                document.head.appendChild(script);
            });
            return pdfJsLoadPromise;
        }

        async function extractLinesFromPdfFile(file) {
            const pdfjsLib = await loadPdfJsLib();
            const buf = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
            const allLines = [];

            for (let p = 1; p <= pdf.numPages; p++) {
                const page = await pdf.getPage(p);
                const textContent = await page.getTextContent();
                const items = (textContent.items || [])
                    .map(it => ({
                        str: String(it.str || '').trim(),
                        x: it.transform ? it.transform[4] : 0,
                        y: it.transform ? it.transform[5] : 0
                    }))
                    .filter(it => it.str.length > 0);

                items.sort((a, b) => {
                    if (Math.abs(a.y - b.y) > 4.5) return b.y - a.y;
                    return a.x - b.x;
                });

                const rows = [];
                items.forEach(it => {
                    const last = rows[rows.length - 1];
                    if (last && Math.abs(last.y - it.y) <= 4.5) {
                        last.items.push(it);
                    } else {
                        rows.push({ y: it.y, items: [it] });
                    }
                });

                rows.forEach(r => {
                    r.items.sort((a, b) => a.x - b.x);
                    const line = r.items.map(it => it.str).join(' ').replace(/\s+/g, ' ').trim();
                    if (line) allLines.push(line);
                });
            }
            return allLines;
        }

        function detectLecturerInText(line) {
            const lower = String(line || '').toLowerCase();
            if (!lower) return null;

            const core = getCoreLecturers();
            for (let i = 0; i < core.length; i++) {
                const pureName = extractPersonCoreName(core[i].name);
                if (pureName && pureName.length >= 5 && lower.includes(pureName)) {
                    return {
                        lecturer: core[i].name,
                        lecturerUnit: '',
                        lecturerPhone: '',
                        isGuest: false,
                        isCore: true
                    };
                }
            }

            const guests = ensureGuestStore();
            for (let j = 0; j < guests.length; j++) {
                const pureG = extractPersonCoreName(guests[j].name);
                if (pureG && pureG.length >= 5 && lower.includes(pureG)) {
                    return {
                        lecturer: guests[j].name,
                        lecturerUnit: guests[j].unit || '',
                        lecturerPhone: guests[j].phone || '',
                        isGuest: true,
                        isCore: false
                    };
                }
            }

            if (/phòng\s*qlđt/i.test(line)) {
                return { lecturer: 'Phòng QLĐT&NCKH', lecturerUnit: '', lecturerPhone: '', isGuest: false, isCore: false };
            }
            if (/tự\s*nghiên\s*cứu/i.test(line)) {
                return { lecturer: 'Tự nghiên cứu', lecturerUnit: '', lecturerPhone: '', isGuest: false, isCore: false };
            }
            if (/ban\s*coi\s*thi/i.test(line)) {
                return { lecturer: 'Ban coi thi', lecturerUnit: '', lecturerPhone: '', isGuest: false, isCore: false };
            }
            return null;
        }

        function parseDateTokenToISO(token, fallbackYear) {
            const m = String(token || '').match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
            if (!m) return '';
            const dd = String(Number(m[1])).padStart(2, '0');
            const mm = String(Number(m[2])).padStart(2, '0');
            let yyyy = m[3] ? Number(m[3]) : (fallbackYear || 2027);
            if (yyyy < 100) yyyy += 2000;
            if (Number(dd) < 1 || Number(dd) > 31 || Number(mm) < 1 || Number(mm) > 12) return '';
            return `${yyyy}-${mm}-${dd}`;
        }

        function parseScheduleLinesSmart(lines, defaultYear) {
            const fullText = lines.join('\n');
            const meta = {
                className: '',
                campus: /58\s*lê\s*thánh\s*tôn/i.test(fullText) ? 'LTT' : 'TBH',
                room: '',
                customHpTitle: '',
                year: defaultYear || 2027
            };

            const yMatch = fullText.match(/Từ\s*ngày.*?\/(\d{4})/i) || fullText.match(/\b(202[6-9])\b/);
            if (yMatch) meta.year = Number(yMatch[1]);

            const clsMatch = fullText.match(/Lớp\s*:\s*([^\n]+)/i);
            if (clsMatch) meta.className = clsMatch[1].trim();

            const roomMatch = fullText.match(/Phòng\s*học\s*:\s*([^\n]+)/i);
            if (roomMatch) meta.room = roomMatch[1].trim();

            const hpMatch = fullText.match(/(Học\s*phần\s*[^\n]+)/i);
            if (hpMatch) meta.customHpTitle = hpMatch[1].trim();

            const sessions = [];
            let curDate = formatDateLocalISO(new Date(meta.year, 0, 5));
            let lastLecturer = null;

            lines.forEach(rawLine => {
                const line = String(rawLine || '').trim();
                if (!line) return;

                if (/^(CỘNG HÒA|ĐẢNG CỘNG SẢN|TRƯỜNG CHÍNH TRỊ|KHOA |TỈNH ỦY|LỊCH GIẢNG|Nơi nhận|Lưu |Thứ,?\s*ngày)/i.test(line)) {
                    return;
                }

                const isTabular = line.includes('\t') || (line.split('|').length >= 4);
                if (isTabular) {
                    const cols = (line.includes('\t') ? line.split('\t') : line.split('|'))
                        .map(c => c.trim())
                        .filter((_, idx, arr) => !(line.includes('|') && (idx === 0 || idx === arr.length - 1) && _ === ''));
                    if (cols.length >= 3) {
                        const dIso = parseDateTokenToISO(cols[0], meta.year);
                        if (dIso) curDate = dIso;
                        const sessCol = cols[1] || '';
                        const sess = /chiều|^c$/i.test(sessCol) ? 'C' : (/sáng|^s$/i.test(sessCol) ? 'S' : '');
                        if (sess || dIso) {
                            const content = cols[2] || 'Bài giảng';
                            const hrsRaw = cols[3] ? Number(String(cols[3]).replace(/[^\d.]/g, '')) : NaN;
                            const gvCol = cols[4] || cols[3] || '';
                            let gv = detectLecturerInText(gvCol);
                            if (!gv && /như\s*trên/i.test(gvCol) && lastLecturer) gv = { ...lastLecturer };
                            if (!gv && gvCol && !/^\d+(\.\d+)?$/.test(gvCol)) {
                                gv = { lecturer: gvCol, lecturerUnit: '', lecturerPhone: '', isGuest: true, isCore: false };
                            }
                            if (gv) lastLecturer = gv;
                            const isNoHour = /tự\s*nghiên\s*cứu|thi\b/i.test(content);
                            sessions.push({
                                date: curDate,
                                session: sess || 'S',
                                content,
                                hours: !isNaN(hrsRaw) ? hrsRaw : (isNoHour ? 0 : 4),
                                lecturer: gv ? gv.lecturer : '',
                                lecturerUnit: gv ? gv.lecturerUnit : '',
                                lecturerPhone: gv ? gv.lecturerPhone : '',
                                isGuest: gv ? !!gv.isGuest : false,
                                isCore: gv ? !!gv.isCore : false
                            });
                            return;
                        }
                    }
                }

                const dMatch = line.match(/(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/);
                if (dMatch) {
                    const parsedD = parseDateTokenToISO(dMatch[1], meta.year);
                    if (parsedD) curDate = parsedD;
                }

                const sessMatch = line.match(/\b(Sáng|Chiều)\b/i);
                const gvDetected = detectLecturerInText(line);
                const isSameAbove = /như\s*trên/i.test(line);

                if (gvDetected) lastLecturer = gvDetected;

                if (sessMatch) {
                    const sess = /chiều/i.test(sessMatch[1]) ? 'C' : 'S';
                    let body = line
                        .replace(/Thứ\s*(Hai|Ba|Tư|Năm|Sáu|Bảy|\d)|Chủ\s*nhật/gi, '')
                        .replace(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g, '')
                        .replace(/\b(Sáng|Chiều)\b/i, '')
                        .replace(/SĐT\s*:?\s*0[\d.\s-]+/gi, '')
                        .replace(/Như\s*trên/gi, '')
                        .trim();

                    const useGv = gvDetected || (isSameAbove ? lastLecturer : null);
                    if (useGv && useGv.lecturer) {
                        const pure = extractPersonCoreName(useGv.lecturer);
                        if (pure) {
                            const idxP = body.toLowerCase().indexOf(pure);
                            if (idxP > 3) body = body.slice(0, idxP).replace(/(PGS|GS|TS|ThS|CN|GVC|GV)\.?\s*$/i, '').trim();
                        }
                    }

                    let hrs = /tự\s*nghiên\s*cứu|thi\b/i.test(body) ? 0 : 4;
                    const hMatch = body.match(/\b(16|12|8|6|5|4|3|2)\b\s*(?:tiết)?$/i);
                    if (hMatch) {
                        hrs = Number(hMatch[1]);
                        body = body.slice(0, hMatch.index).trim();
                    }

                    body = body.replace(/^[\-\:\.\s]+|[\-\:\.\s]+$/g, '').trim() || 'Nội dung giảng dạy';

                    sessions.push({
                        date: curDate,
                        session: sess,
                        content: body,
                        hours: hrs,
                        lecturer: useGv ? useGv.lecturer : '',
                        lecturerUnit: useGv ? useGv.lecturerUnit : '',
                        lecturerPhone: useGv ? useGv.lecturerPhone : '',
                        isGuest: useGv ? !!useGv.isGuest : false,
                        isCore: useGv ? !!useGv.isCore : false
                    });
                } else if (gvDetected && sessions.length > 0 && !sessions[sessions.length - 1].lecturer) {
                    const prev = sessions[sessions.length - 1];
                    prev.lecturer = gvDetected.lecturer;
                    prev.lecturerUnit = gvDetected.lecturerUnit;
                    prev.lecturerPhone = gvDetected.lecturerPhone;
                    prev.isGuest = gvDetected.isGuest;
                    prev.isCore = gvDetected.isCore;
                }
            });

            return { meta, sessions };
        }

        function openExternalPdfModal() {
            if (!canUseOldProgramPdf()) {
                showToast('Chức năng "Nhập lịch Giảng CT cũ (PDF)" chỉ dành riêng cho Trưởng Khoa và Kỹ thuật (GV13).');
                return;
            }

            extImportSessions = [];
            extImportAllParsed = [];
            extImportMode = 'pdf';
            const today = formatDateLocalISO(new Date());
            const coreLecturers = getCoreLecturers();
            const guests = ensureGuestStore();

            setModalWide(true);
            openModal('📄 Nhập lịch Giảng CT cũ (PDF)', `
                <div style="background:#FAF5FF; border:1px solid #D8B4FE; color:#5B21B6; border-radius:8px; padding:8px 11px; font-size:12px; margin-bottom:10px;">
                    Chức năng dành riêng cho <strong>Trưởng Khoa &amp; Kỹ thuật (GV13)</strong>. Lịch nhập tại đây được đánh dấu sẵn <strong>🏛️ Lịch Giảng CT cũ (Đã duyệt)</strong> → <strong>tự cộng giờ giảng trực tiếp</strong> cho 13 GV cơ hữu, <strong>báo trùng chéo toàn Khoa</strong> và <strong>hiện trên Chuông thông báo 🔔</strong>.
                </div>

                <!-- 1. Thông tin chung của lịch Giảng CT cũ -->
                <div class="form-grid" style="margin-bottom:10px;">
                    <div class="field">
                        <label>Tên lớp (chương trình cũ / lớp ghép)</label>
                        <input type="text" class="input" id="ext-class" placeholder="VD: TCLLCT Khóa K12B (CT cũ)">
                    </div>
                    <div class="field">
                        <label>Đơn vị soạn / ban hành</label>
                        <input type="text" class="input" id="ext-issuer" value="Phòng QLĐT&amp;NCKH / Trường ban hành">
                    </div>
                    <div class="field">
                        <label>Cơ sở đào tạo</label>
                        <select class="select" id="ext-campus">
                            <option value="TBH">112 Tăng Bạt Hổ</option>
                            <option value="LTT">58 Lê Thánh Tôn</option>
                        </select>
                    </div>
                    <div class="field">
                        <label>Học phần / Môn học (ghi theo lịch gốc)</label>
                        <input type="text" class="input" id="ext-hp-title" placeholder="VD: Phần học Xây dựng Đảng (CT cũ)">
                    </div>
                    <div class="field">
                        <label>Phòng học / Giảng đường</label>
                        <input type="text" class="input" id="ext-room" placeholder="VD: Giảng đường 2A">
                    </div>
                    <div class="field">
                        <label>Link Google Drive bản PDF dấu đỏ gốc (khuyên gắn)</label>
                        <input type="url" class="input" id="ext-pdf-url" placeholder="https://drive.google.com/file/d/...">
                    </div>
                </div>

                <!-- 2. Chọn 1 trong 3 cách đưa buổi giảng vào -->
                <div class="ext-mode-tabs">
                    <button type="button" class="box-btn active" data-emode="pdf" onclick="switchExtImportMode('pdf')">📄 A. Tải tệp PDF tự quét</button>
                    <button type="button" class="box-btn" data-emode="cluster" onclick="switchExtImportMode('cluster')">⚡ B. Nhập nhanh cụm 4 / 8 / 12 / 16 tiết</button>
                    <button type="button" class="box-btn" data-emode="paste" onclick="switchExtImportMode('paste')">📋 C. Dán bảng (cho PDF scan)</button>
                </div>

                <!-- Chế độ A: Tải PDF tự bóc chữ -->
                <div id="ext-box-pdf" class="ext-mode-box">
                    <div class="ext-pdf-drop">
                        <label class="btn btn-primary" style="cursor:pointer;">
                            📂 Chọn tệp Lịch giảng (.pdf) để tự động quét
                            <input type="file" accept=".pdf,application/pdf" style="display:none;" onchange="handleExtPdfUpload(event)">
                        </label>
                        <div id="ext-pdf-status" style="font-size:12px; color:var(--text-muted); margin-top:6px;">
                            Hỗ trợ PDF xuất từ Word/Excel. Nếu là PDF scan chụp ảnh (không bôi đen được chữ), hãy chuyển sang thẻ <strong>B</strong> hoặc <strong>C</strong>.
                        </div>
                    </div>
                </div>

                <!-- Chế độ B: Nhập nhanh theo Bài 4 / 8 / 12 / 16 tiết (tự rã Sáng/Chiều) -->
                <div id="ext-box-cluster" class="ext-mode-box" style="display:none;">
                    <div style="font-size:12px; color:var(--navy); font-weight:700; margin-bottom:8px;">
                        ⚡ Nhập 1 dòng cho cả bài (4 / 8 / 12 / 16 tiết) — Hệ thống tự động chia thành 1–4 buổi Sáng/Chiều liên tiếp (tự né T7, CN):
                    </div>
                    <div class="form-grid" style="margin-bottom:8px;">
                        <div class="field">
                            <label>Ngày bắt đầu bài</label>
                            <input type="date" class="input" id="ext-c-date" value="${today}">
                        </div>
                        <div class="field">
                            <label>Buổi bắt đầu &amp; Tổng số tiết bài</label>
                            <div style="display:flex; gap:6px;">
                                <select class="select" id="ext-c-sess" style="width:110px;">
                                    <option value="S">Sáng</option>
                                    <option value="C">Chiều</option>
                                </select>
                                <select class="select" id="ext-c-hours" style="flex:1;">
                                    <option value="4">4 tiết (1 buổi)</option>
                                    <option value="8" selected>8 tiết (2 buổi)</option>
                                    <option value="12">12 tiết (3 buổi — CT cũ)</option>
                                    <option value="16">16 tiết (4 buổi)</option>
                                    <option value="6">6 tiết (4t + 2t)</option>
                                    <option value="2">2 tiết (1 buổi)</option>
                                </select>
                            </div>
                        </div>
                        <div class="field">
                            <label>Tên bài giảng</label>
                            <input type="text" class="input" id="ext-c-content" placeholder="VD: Bài 1: Công tác xây dựng tổ chức cơ sở đảng">
                        </div>
                        <div class="field">
                            <label>Giảng viên Khoa XDĐ / Mời giảng</label>
                            <select class="select" id="ext-c-gv">
                                <optgroup label="13 Giảng viên cơ hữu Khoa XDĐ (tự cộng giờ)">
                                    ${coreLecturers.map(l => `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`).join('')}
                                </optgroup>
                                <optgroup label="Kiêm giảng &amp; Mời giảng (${guests.length} đ/c)">
                                    ${guests.map((g, i) => `<option value="__GUEST__${i}">${esc(g.name)} (${esc(g.unit || 'Mời giảng')})</option>`).join('')}
                                </optgroup>
                            </select>
                        </div>
                    </div>
                    <div class="toolbar">
                        <label style="display:inline-flex; align-items:center; gap:5px; font-size:12px; cursor:pointer;">
                            <input type="checkbox" id="ext-c-skip-wknd" checked> Bỏ qua Thứ 7, CN
                        </label>
                        <button type="button" class="btn btn-sm btn-green" onclick="addExtClusterToStaging()">+ Rã bài vào bảng bên dưới</button>
                    </div>
                </div>

                <!-- Chế độ C: Dán nhanh bảng lịch -->
                <div id="ext-box-paste" class="ext-mode-box" style="display:none;">
                    <div style="font-size:12px; color:var(--text-muted); margin-bottom:6px;">
                        Dán các dòng lịch copy từ Word, Excel hoặc do AI trích từ PDF scan theo dạng: <code>Ngày | Buổi | Tên bài | Số tiết | Giảng viên</code> (VD: <code>15/01/2027 | Sáng | Bài 2: ... | 12 | ThS. Hoàng Thị Yến</code>)
                    </div>
                    <textarea class="textarea" id="ext-paste-area" rows="4" style="font-size:12px; margin-bottom:8px;" placeholder="15/01/2027 | Sáng | Bài 1: Xây dựng Đảng | 12 | ThS. Hoàng Thị Yến&#10;18/01/2027 | Chiều | Bài 2: Công tác kiểm tra | 4 | TS. Trần Thị Thu Lan"></textarea>
                    <div class="toolbar">
                        <label style="display:inline-flex; align-items:center; gap:5px; font-size:12px; cursor:pointer;">
                            <input type="checkbox" id="ext-paste-auto-split" checked> Tự rã dòng &gt; 4 tiết (8t, 12t...) thành từng buổi 4 tiết
                        </label>
                        <button type="button" class="btn btn-sm btn-primary" onclick="parseExtPastedLines()">⚡ Phân tích &amp; Đưa vào bảng</button>
                    </div>
                </div>

                <!-- 3. Bảng xem trước & chỉnh nhanh trước khi tích hợp -->
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
                    <strong style="font-size:12.5px; color:var(--navy);" id="ext-staging-title">Danh sách buổi sẽ tích hợp (0 buổi • 0 tiết)</strong>
                    <div class="toolbar">
                        <label style="display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:700; color:var(--red); cursor:pointer;">
                            <input type="checkbox" id="ext-only-core" onchange="applyExtCoreFilter()"> Chỉ giữ lại buổi của 13 GV cơ hữu Khoa XDĐ
                        </label>
                        <button type="button" class="btn btn-sm" onclick="addBlankExtRow()">+ Dòng lẻ</button>
                        <button type="button" class="btn btn-sm" onclick="clearExtStaging()">🗑️ Xóa bảng</button>
                    </div>
                </div>
                <div class="ext-staging-wrap">
                    <table class="invited-dir-table">
                        <thead>
                            <tr>
                                <th style="width:124px;">Ngày</th>
                                <th style="width:74px;">Buổi</th>
                                <th>Tên bài giảng</th>
                                <th style="width:54px;">Tiết</th>
                                <th style="width:190px;">Giảng viên</th>
                                <th style="width:32px;"></th>
                            </tr>
                        </thead>
                        <tbody id="ext-staging-body">
                            <tr><td colspan="6" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có buổi giảng nào. Hãy tải tệp PDF (thẻ A), rã nhanh cụm 4/8/12 tiết (thẻ B) hoặc dán bảng (thẻ C).</td></tr>
                        </tbody>
                    </table>
                </div>

                <div class="toolbar">
                    <button type="button" class="btn" style="flex:1;" onclick="closeModal()">Hủy</button>
                    <button type="button" class="btn btn-primary" style="flex:2;" onclick="saveExternalSchedule()">✅ Lưu &amp; Tích hợp tính giờ + Thông báo ngay</button>
                </div>
            `);
        }

        function switchExtImportMode(mode) {
            extImportMode = mode;
            document.querySelectorAll('.ext-mode-tabs .box-btn').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-emode') === mode);
            });
            ['pdf', 'cluster', 'paste'].forEach(m => {
                const el = document.getElementById('ext-box-' + m);
                if (el) el.style.display = (m === mode) ? 'block' : 'none';
            });
        }

        async function handleExtPdfUpload(ev) {
            const file = ev.target.files && ev.target.files[0];
            if (!file) return;
            const statusEl = document.getElementById('ext-pdf-status');
            if (statusEl) statusEl.innerHTML = '⏳ Đang nạp bộ đọc PDF và quét nội dung <strong>' + esc(file.name) + '</strong>...';

            try {
                const lines = await extractLinesFromPdfFile(file);
                const joinedLen = lines.join('').trim().length;
                if (joinedLen < 35) {
                    if (statusEl) {
                        statusEl.innerHTML = '<span style="color:#B45309; font-weight:700;">⚠️ Tệp PDF này là bản scan chụp ảnh (không có lớp chữ ẩn). Thầy vui lòng chuyển sang thẻ B (rã cụm 4/8/12 tiết) hoặc thẻ C (dán bảng trích từ AI), và dán Link Google Drive tệp PDF này ở ô phía trên!</span>';
                    }
                    return;
                }

                const { meta, sessions } = parseScheduleLinesSmart(lines, 2027);
                const clsInp = document.getElementById('ext-class');
                const campSel = document.getElementById('ext-campus');
                const roomInp = document.getElementById('ext-room');
                const hpInp = document.getElementById('ext-hp-title');

                if (clsInp && !clsInp.value.trim()) {
                    clsInp.value = meta.className || file.name.replace(/\.pdf$/i, '');
                }
                if (campSel && meta.campus) campSel.value = meta.campus;
                if (roomInp && !roomInp.value.trim() && meta.room) roomInp.value = meta.room;
                if (hpInp && !hpInp.value.trim() && meta.customHpTitle) hpInp.value = meta.customHpTitle;

                extImportAllParsed = sessions.slice();
                applyExtCoreFilter();

                const coreCnt = sessions.filter(s => s.isCore).length;
                if (statusEl) {
                    statusEl.innerHTML = sessions.length
                        ? `<span style="color:#047857; font-weight:700;">✅ Đã quét xong "${esc(file.name)}": tìm thấy ${sessions.length} buổi (trong đó ${coreCnt} buổi của 13 GV cơ hữu Khoa XDĐ). Kiểm tra bảng bên dưới trước khi bấm Lưu!</span>`
                        : `<span style="color:#B45309; font-weight:700;">⚠️ Đọc được chữ trong PDF nhưng bố cục bảng khác chuẩn. Thầy thử dùng thẻ B (Nhập nhanh cụm 4/8/12 tiết) hoặc thẻ C nhé!</span>`;
                }
            } catch (err) {
                console.error('[addon-lichgiang.js] Lỗi đọc PDF:', err);
                if (statusEl) {
                    statusEl.innerHTML = `<span style="color:#B91C1C; font-weight:700;">⚠️ Không đọc được tệp PDF này (${esc(err && err.message ? err.message : 'lỗi tệp')}). Thầy hãy dùng thẻ B hoặc thẻ C!</span>`;
                }
            }
        }

        function addExtClusterToStaging() {
            const startDate = document.getElementById('ext-c-date').value || formatDateLocalISO(new Date());
            const startSess = document.getElementById('ext-c-sess').value || 'S';
            const totalHours = Number(document.getElementById('ext-c-hours').value) || 4;
            const content = (document.getElementById('ext-c-content').value || '').trim();
            const skipWknd = document.getElementById('ext-c-skip-wknd').checked;
            const gvVal = document.getElementById('ext-c-gv').value;

            if (!content) {
                showToast('Vui lòng nhập tên bài giảng!');
                return;
            }

            let gvInfo = { lecturer: gvVal, lecturerUnit: '', lecturerPhone: '', isGuest: false, isCore: true };
            if (gvVal.startsWith('__GUEST__')) {
                const g = ensureGuestStore()[Number(gvVal.replace('__GUEST__', ''))];
                if (g) {
                    gvInfo = { lecturer: g.name, lecturerUnit: g.unit || '', lecturerPhone: g.phone || '', isGuest: true, isCore: false };
                }
            }

            const res = expandLessonToSessions(startDate, startSess, content, totalHours, gvInfo, skipWknd);
            res.sessions.forEach(s => {
                s.isCore = gvInfo.isCore;
                extImportAllParsed.push(s);
            });
            applyExtCoreFilter();

            document.getElementById('ext-c-date').value = res.nextDateISO;
            document.getElementById('ext-c-sess').value = res.nextSession;
            document.getElementById('ext-c-content').value = '';
            showToast(`⚡ Đã rã bài ${totalHours} tiết thành ${res.sessions.length} buổi liên tiếp!`);
        }

        function parseExtPastedLines() {
            const raw = (document.getElementById('ext-paste-area').value || '').trim();
            if (!raw) {
                showToast('Vui lòng dán nội dung bảng lịch vào ô trước!');
                return;
            }
            const autoSplit = document.getElementById('ext-paste-auto-split').checked;
            const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            const { sessions } = parseScheduleLinesSmart(lines, 2027);

            if (!sessions.length) {
                showToast('Chưa nhận diện được dòng lịch nào. Hãy dán theo mẫu: Ngày | Buổi | Tên bài | Số tiết | Giảng viên');
                return;
            }

            let added = 0;
            sessions.forEach(s => {
                if (autoSplit && Number(s.hours) > 4) {
                    const res = expandLessonToSessions(s.date, s.session, s.content, s.hours, s, true);
                    res.sessions.forEach(item => {
                        item.isCore = !!s.isCore;
                        extImportAllParsed.push(item);
                        added++;
                    });
                } else {
                    extImportAllParsed.push(s);
                    added++;
                }
            });

            applyExtCoreFilter();
            showToast(`✅ Đã đưa ${added} buổi từ bảng dán vào danh sách xem trước!`);
        }

        function applyExtCoreFilter() {
            const chk = document.getElementById('ext-only-core');
            const onlyCore = chk ? !!chk.checked : false;
            extImportSessions = onlyCore
                ? extImportAllParsed.filter(s => s.isCore || !!findCoreLecturerByName(s.lecturer))
                : extImportAllParsed.slice();
            renderExtStagingTable();
        }

        function addBlankExtRow() {
            const last = extImportAllParsed[extImportAllParsed.length - 1];
            let nextD = formatDateLocalISO(new Date());
            let nextS = 'S';
            if (last && last.date) {
                const adv = advanceSlotExt(parseLocalDate(last.date), last.session || 'S', true);
                nextD = formatDateLocalISO(adv.dateObj);
                nextS = adv.session;
            }
            const firstCore = getCoreLecturers()[0];
            extImportAllParsed.push({
                date: nextD,
                session: nextS,
                content: 'Bài giảng CT cũ',
                hours: 4,
                lecturer: firstCore ? firstCore.name : '',
                lecturerUnit: '',
                lecturerPhone: '',
                isGuest: false,
                isCore: true
            });
            applyExtCoreFilter();
        }

        function clearExtStaging() {
            extImportAllParsed = [];
            extImportSessions = [];
            renderExtStagingTable();
        }

        function updateExtStagingField(idx, field, val) {
            const row = extImportSessions[idx];
            if (!row) return;
            if (field === 'hours') {
                row.hours = Math.max(0, Number(val) || 0);
            } else if (field === 'lecturer') {
                if (val.startsWith('__GUEST__')) {
                    const g = ensureGuestStore()[Number(val.replace('__GUEST__', ''))];
                    if (g) {
                        row.lecturer = g.name;
                        row.lecturerUnit = g.unit || '';
                        row.lecturerPhone = g.phone || '';
                        row.isGuest = true;
                        row.isCore = false;
                    }
                } else {
                    const coreGv = findCoreLecturerByName(val);
                    row.lecturer = coreGv ? coreGv.name : val;
                    row.lecturerUnit = '';
                    row.lecturerPhone = '';
                    row.isGuest = false;
                    row.isCore = !!coreGv;
                }
            } else {
                row[field] = val;
            }
            updateExtStagingSummary();
        }

        function removeExtStagingRow(idx) {
            const row = extImportSessions[idx];
            if (!row) return;
            const origIdx = extImportAllParsed.indexOf(row);
            if (origIdx >= 0) extImportAllParsed.splice(origIdx, 1);
            applyExtCoreFilter();
        }

        function updateExtStagingSummary() {
            const titleEl = document.getElementById('ext-staging-title');
            if (!titleEl) return;
            const totalHrs = extImportSessions.reduce((acc, s) => acc + (Number(s.hours) || 0), 0);
            const coreHrs = extImportSessions
                .filter(s => !!findCoreLecturerByName(s.lecturer))
                .reduce((acc, s) => acc + (Number(s.hours) || 0), 0);
            titleEl.textContent = `Danh sách buổi sẽ tích hợp (${extImportSessions.length} buổi • Tổng ${totalHrs} tiết • Khoa XDĐ: ${coreHrs} tiết)`;
        }

        function renderExtStagingTable() {
            const tbody = document.getElementById('ext-staging-body');
            if (!tbody) return;
            updateExtStagingSummary();

            if (!extImportSessions.length) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có buổi giảng nào trong bảng.</td></tr>';
                return;
            }

            const coreLecturers = getCoreLecturers();
            const guests = ensureGuestStore();

            tbody.innerHTML = extImportSessions.map((s, idx) => {
                const coreGv = findCoreLecturerByName(s.lecturer);
                const guestGv = !coreGv ? findGuestByName(s.lecturer) : null;
                const extraOpt = (s.lecturer && !coreGv && !guestGv && !['Phòng QLĐT&NCKH', 'Ban coi thi', 'Tự nghiên cứu'].includes(s.lecturer))
                    ? `<option value="${esc(s.lecturer)}" selected>${esc(s.lecturer)}</option>` : '';

                return `
                    <tr>
                        <td><input type="date" class="input" style="padding:3px 4px; font-size:11.5px;" value="${esc(s.date)}" onchange="updateExtStagingField(${idx}, 'date', this.value)"></td>
                        <td>
                            <select class="select" style="padding:3px 4px; font-size:11.5px;" onchange="updateExtStagingField(${idx}, 'session', this.value)">
                                <option value="S" ${s.session === 'S' ? 'selected' : ''}>Sáng</option>
                                <option value="C" ${s.session === 'C' ? 'selected' : ''}>Chiều</option>
                            </select>
                        </td>
                        <td><input type="text" class="input" style="padding:3px 5px; font-size:11.5px;" value="${esc(s.content)}" onchange="updateExtStagingField(${idx}, 'content', this.value)"></td>
                        <td><input type="number" min="0" max="16" class="input" style="padding:3px 4px; font-size:11.5px; text-align:center;" value="${Number(s.hours) || 0}" onchange="updateExtStagingField(${idx}, 'hours', this.value)"></td>
                        <td>
                            <select class="select" style="padding:3px 4px; font-size:11.5px;" onchange="updateExtStagingField(${idx}, 'lecturer', this.value)">
                                ${extraOpt}
                                <option value="" ${!s.lecturer ? 'selected' : ''}>-- Chọn GV --</option>
                                <optgroup label="13 GV cơ hữu Khoa XDĐ">
                                    ${coreLecturers.map(l => `<option value="${esc(l.name)}" ${coreGv && coreGv.id === l.id ? 'selected' : ''}>${esc(formatFullLecturerName(l))}</option>`).join('')}
                                </optgroup>
                                <optgroup label="Kiêm giảng &amp; Mời giảng">
                                    ${guests.map((g, gi) => `<option value="__GUEST__${gi}" ${guestGv && isSameLecturerName(guestGv.name, g.name) ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
                                </optgroup>
                                <optgroup label="Khác">
                                    <option value="Phòng QLĐT&NCKH" ${s.lecturer === 'Phòng QLĐT&NCKH' ? 'selected' : ''}>Phòng QLĐT&amp;NCKH</option>
                                    <option value="Tự nghiên cứu" ${s.lecturer === 'Tự nghiên cứu' ? 'selected' : ''}>Tự nghiên cứu</option>
                                </optgroup>
                            </select>
                        </td>
                        <td style="text-align:center;">
                            <button type="button" class="btn-icon" title="Xóa dòng" onclick="removeExtStagingRow(${idx})">🗑️</button>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        function saveExternalSchedule() {
            if (!canUseOldProgramPdf()) {
                showToast('Chức năng này chỉ dành riêng cho Trưởng Khoa và Kỹ thuật (GV13).');
                return;
            }

            const st = getState();
            const className = (document.getElementById('ext-class').value || '').trim();
            if (!className) {
                showToast('Vui lòng nhập Tên lớp của lịch ban hành!');
                return;
            }
            if (!extImportSessions.length) {
                showToast('Danh sách buổi giảng đang trống! Hãy quét PDF, rã cụm 4/8/12 tiết hoặc thêm ít nhất 1 buổi.');
                return;
            }

            const campus = document.getElementById('ext-campus').value || 'TBH';
            const issuerUnit = (document.getElementById('ext-issuer').value || '').trim() || 'Trường ban hành';
            const customHpTitle = (document.getElementById('ext-hp-title').value || '').trim() || 'Lịch Giảng CT cũ';
            const room = (document.getElementById('ext-room').value || '').trim();
            const sourcePdfUrl = (document.getElementById('ext-pdf-url').value || '').trim();

            const cleanedSessions = extImportSessions.map(s => {
                const coreGv = findCoreLecturerByName(s.lecturer);
                return {
                    date: s.date || formatDateLocalISO(new Date()),
                    session: s.session === 'C' ? 'C' : 'S',
                    content: (s.content || '').trim() || 'Bài giảng',
                    hours: Math.max(0, Number(s.hours) || 0),
                    lecturer: coreGv ? coreGv.name : (s.lecturer || ''),
                    lecturerUnit: coreGv ? '' : (s.lecturerUnit || ''),
                    lecturerPhone: coreGv ? '' : (s.lecturerPhone || ''),
                    isGuest: coreGv ? false : !!s.isGuest
                };
            });

            cleanedSessions.sort((a, b) => {
                if (a.date !== b.date) return a.date.localeCompare(b.date);
                return (a.session === 'S' ? 0 : 1) - (b.session === 'S' ? 0 : 1);
            });

            const dates = cleanedSessions.map(x => x.date).filter(Boolean).sort();
            const sc = {
                id: 'SC_EXT_' + Date.now(),
                className,
                host: 'Trường Chính trị tỉnh Gia Lai',
                campus,
                address: campus === 'LTT' ? '58 Lê Thánh Tôn, phường Diên Hồng' : '112 Tăng Bạt Hổ, phường Quy Nhơn',
                hp: 'CT_CU',
                isExternalSchedule: true,
                issuerUnit,
                customHpTitle,
                sourcePdfUrl,
                room,
                fromDate: dates[0] || formatDateLocalISO(new Date()),
                toDate: dates[dates.length - 1] || dates[0] || formatDateLocalISO(new Date()),
                cnl: '',
                status: 'Đã duyệt',
                sessions: cleanedSessions
            };

            st.schedules.unshift(sc);
            st.activeScheduleId = sc.id;
            selectedSessionIdxs.clear();
            saveState();
            closeModal();
            if (typeof window.setSchedView === 'function') window.setSchedView('list');
            if (typeof window.jumpToActiveWeek === 'function') window.jumpToActiveWeek();
            syncCore13AllViews();
            showToast(`✅ Đã tích hợp Lịch Giảng CT cũ (${className} — ${cleanedSessions.length} buổi) vào hệ thống, tự cộng giờ & bật thông báo!`);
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
            patchScheduleCardsBadges();
            renderNotificationsBell();
            setTimeout(fitA4Preview, 40);
        }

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
                    patchScheduleCardsBadges();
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
            patchScheduleCardsBadges();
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

            setModalWide(false);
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
                const exist = guests.find(g => isSameLecturerName(g.name, name));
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
            patchScheduleCardsBadges();
            setTimeout(fitA4Preview, 40);
            showToast(`Đã gán giảng viên mời ngoài (${name}) cho ${idxs.length} buổi!`);
        }

        function openBulkLecturerModal() {
            const coreLecturers = getCoreLecturers();
            const idxs = Array.from(selectedSessionIdxs).sort((a, b) => a - b);
            if (!idxs.length) return;
            const guests = ensureGuestStore();

            setModalWide(false);
            openModal(`Đổi Giảng viên cho cả cụm (${idxs.length} buổi)`, `
                <div class="field" style="margin-bottom:12px;">
                    <label>Chọn Giảng viên áp dụng cho tất cả ${idxs.length} buổi đang chọn</label>
                    <select class="select" id="bulk-gv-select">
                        <optgroup label="Giảng viên cơ hữu Khoa XDĐ (${coreLecturers.length} GV)">
                            ${coreLecturers.map(l => `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`).join('')}
                        </optgroup>
                        ${guests.length ? `<optgroup label="Kiêm giảng &amp; Mời giảng của Trường (${guests.length} đ/c)">
                            ${guests.map((g, i) => `<option value="__GUEST__${i}">${esc(g.name)}${g.unit ? ' — ' + esc(g.unit) : ''}</option>`).join('')}
                        </optgroup>` : ''}
                        <optgroup label="Mời ngoài mới &amp; Khác">
                            <option value="__CUSTOM_GUEST__">✏️ + Tự nhập Giảng viên mời ngoài khác...</option>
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
            patchScheduleCardsBadges();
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
            withCoreLecturersOnly(() => {
                if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
            });
        }

        // =========================================================
        // 4. NÂNG CẤP TRÌNH SOẠN THẢO DANH SÁCH BUỔI GIẢNG
        // =========================================================
        function renderActiveScheduleEditorExt() {
            ensureScheduleEditorDOM();
            updateExtPdfButtonVisibility();

            const u = getCurrentUser();
            const isHead = isAdminOrTechSupport(u);
            const canOldPdf = canUseOldProgramPdf(u);
            const sc = getActiveSchedule();
            const dragOpts = document.getElementById('sched-drag-opts');
            const thSel = document.getElementById('sched-th-select');

            const oldExtBanner = document.getElementById('ext-sched-source-banner');
            if (oldExtBanner) oldExtBanner.remove();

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
                const extHint = canOldPdf ? ' hoặc <strong>📄 Nhập lịch Giảng CT cũ (PDF)</strong>' : '';
                const banner = document.getElementById('sched-conflict-banner');
                banner.className = 'conflict-banner clean no-print';
                banner.innerHTML = `<strong>📂 Bản vận hành chính thức (0 dữ liệu):</strong> Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} để bắt đầu.`;
                document.getElementById('sched-items-body').innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có lịch giảng nào. Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} ở phía trên.</td></tr>`;
                return;
            }

            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const editable = canEditScheduleExt(sc) && (isHead || (isExt && canOldPdf) || sc.status !== 'Đã duyệt');
            if (dragOpts) dragOpts.style.display = editable ? 'flex' : 'none';
            if (thSel) thSel.style.display = editable ? '' : 'none';
            if (!editable) selectedSessionIdxs.clear();

            const roomSuffix = sc.room ? ` • ${sc.room}` : '';
            const hpLabel = isExt ? (sc.customHpTitle || 'Lịch Giảng CT cũ') : `Học phần ${sc.hp}`;
            document.getElementById('active-sched-heading').textContent = `${isExt ? '🏛️ ' : ''}${sc.className} — ${hpLabel} (${campusLabel(sc.campus)}${roomSuffix})`;
            const stBadge = document.getElementById('sched-status-badge');
            stBadge.textContent = isExt ? (sc.status === 'Đã duyệt' ? 'Đã duyệt (CT cũ)' : sc.status) : sc.status;
            stBadge.className = 'badge ' + (sc.status === 'Đã duyệt' ? 'badge-green' : (sc.status === 'Chờ duyệt' ? 'badge-amber' : 'badge-gray'));

            document.getElementById('auto-sched-panel').style.display = (editable && !isExt) ? 'block' : 'none';
            document.getElementById('btn-add-session').style.display = editable ? 'inline-flex' : 'none';
            document.getElementById('btn-sched-meta').style.display = editable ? 'inline-flex' : 'none';

            const btnSign = document.getElementById('btn-sched-sign');
            const btnRevert = document.getElementById('btn-sched-revert');
            if (isHead) {
                btnSign.style.display = sc.status === 'Đã duyệt' ? 'none' : 'inline-flex';
                btnSign.textContent = '✅ Ký & Phê duyệt ban hành';
                btnRevert.style.display = sc.status !== 'Nháp' ? 'inline-flex' : 'none';
            } else if (canEditScheduleExt(sc) && !isExt) {
                btnSign.style.display = sc.status === 'Nháp' ? 'inline-flex' : 'none';
                btnSign.textContent = '📤 Trình Trưởng khoa ký';
                btnRevert.style.display = 'none';
            } else {
                btnSign.style.display = 'none';
                btnRevert.style.display = 'none';
            }

            const banner = document.getElementById('sched-conflict-banner');
            if (isExt && banner && banner.parentNode) {
                const extBar = document.createElement('div');
                extBar.id = 'ext-sched-source-banner';
                extBar.className = 'ext-source-banner no-print';
                extBar.innerHTML = `
                    <div>
                        <strong>🏛️ Lịch Giảng CT cũ (PDF)</strong> • Đơn vị ban hành: <strong>${esc(sc.issuerUnit || 'Trường ban hành')}</strong>
                        <span style="margin-left:6px; font-size:11.5px;">(Đã tự động tính giờ cho GV cơ hữu Khoa XDĐ)</span>
                    </div>
                    <div class="toolbar">
                        ${sc.sourcePdfUrl ? `<a href="${esc(sc.sourcePdfUrl)}" target="_blank" class="btn btn-sm btn-blue" style="text-decoration:none;">📄 Mở bản PDF dấu đỏ gốc</a>` : (canOldPdf ? `<button type="button" class="btn btn-sm" onclick="openMetaModal()">🔗 Gắn Link PDF gốc</button>` : '')}
                    </div>
                `;
                banner.parentNode.insertBefore(extBar, banner);
            }

            const autoCampus = document.getElementById('auto-campus');
            if (autoCampus) autoCampus.value = sc.campus || 'TBH';
            const autoHp = document.getElementById('auto-hp');
            if (autoHp && !isExt) {
                const allowedHPs = isHead ? ALL_HPS : (u.perms || [sc.hp]);
                autoHp.innerHTML = allowedHPs.map(hp => `<option value="${hp}" ${hp === sc.hp ? 'selected' : ''}>${hp} — ${esc((HP_META[hp] || {}).name || hp)}</option>`).join('');
            }
            const autoStart = document.getElementById('auto-start-date');
            if (autoStart && sc.fromDate) autoStart.value = sc.fromDate;

            const summary = getScheduleConflictsSummaryExt(sc);
            if (summary.red.length) {
                banner.className = 'conflict-banner no-print';
                banner.innerHTML = `<strong>🔴 CẢNH BÁO TRÙNG LỊCH (${summary.red.length} buổi trùng tuyệt đối):</strong> Vui lòng đổi giảng viên sang ĐG2 / Dự phòng đang rảnh bên dưới hoặc báo điều chỉnh lịch.`;
            } else if (summary.orange.length || summary.yellow.length) {
                banner.className = 'conflict-banner warn-only no-print';
                banner.innerHTML = `<strong>🟠 LƯU Ý ĐIỀU HÀNH:</strong> Có ${summary.orange.length} buổi khác cơ sở trong cùng ngày và ${summary.yellow.length} buổi trùng đợt NCTT. Kiểm tra chi tiết từng dòng bên dưới.`;
            } else {
                banner.className = 'conflict-banner clean no-print';
                banner.innerHTML = `<strong>✅ An toàn lịch giảng:</strong> Không phát hiện trùng buổi, khác cơ sở hay trùng đợt NCTT trên toàn Khoa.`;
            }

            const tbody = document.getElementById('sched-items-body');
            if (!sc.sessions || !sc.sessions.length) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có buổi giảng. Bấm <strong>+ Thêm buổi</strong> để thêm (hỗ trợ tự rã 4 / 8 / 12 / 16 tiết).</td></tr>`;
                updateBulkSelectionUI();
                return;
            }

            const guests = ensureGuestStore();
            const coreLecturers = getCoreLecturers();

            tbody.innerHTML = sc.sessions.map((s, idx) => {
                const conflicts = checkConflictsExt(s.lecturer, s.date, s.session, sc.campus, sc.id, idx);
                const conflictHTML = conflicts.map(c =>
                    `<span class="conflict-pill lvl-${c.level}">${esc(c.text)}</span>`
                ).join('');

                const internalGv = findCoreLecturerByName(s.lecturer);
                const matchedGuest = !internalGv ? findGuestByName(s.lecturer) : null;
                const displayGvName = internalGv
                    ? formatFullLecturerName(internalGv)
                    : (matchedGuest ? matchedGuest.name : (s.lecturer || '—'));
                let gvSelectHTML = `<strong>${esc(displayGvName)}</strong>`;

                if (editable) {
                    const opts = coreLecturers.map(l => {
                        const cs = checkConflictsExt(l.name, s.date, s.session, sc.campus, sc.id, idx);
                        const tag = cs.some(x => x.level === 'red')
                            ? '🔴 TRÙNG'
                            : (cs.some(x => x.level === 'orange')
                                ? '🟠 Khác CS'
                                : (cs.some(x => x.level === 'yellow') ? '🟡 NCTT' : '🟢 Rảnh'));
                        const isSelected = !s.isGuest && isSameLecturerName(l.name, s.lecturer);
                        return `<option value="${esc(l.name)}" ${isSelected ? 'selected' : ''}>${tag} — ${esc(formatFullLecturerName(l))}</option>`;
                    }).join('');

                    const guestOpts = guests.map((g, gi) => {
                        const cs = checkConflictsExt(g.name, s.date, s.session, sc.campus, sc.id, idx);
                        const tag = cs.some(x => x.level === 'red') ? '🔴 TRÙNG — ' : (cs.some(x => x.level === 'orange') ? '🟠 Khác CS — ' : '🏛️ ');
                        const isG = !internalGv && isSameLecturerName(g.name, s.lecturer);
                        return `<option value="__GUEST__${gi}" ${isG ? 'selected' : ''}>${tag}${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</option>`;
                    }).join('');

                    const knownSpecial = ['Phòng QLĐT&NCKH', 'Ban coi thi', 'Tự nghiên cứu'];
                    const inGuests = !!matchedGuest;
                    const extraOpt = (s.lecturer && !internalGv && !knownSpecial.includes(s.lecturer) && !inGuests)
                        ? `<option value="${esc(s.lecturer)}" selected>🏛️ ${esc(s.lecturer)}${s.lecturerUnit ? ' (' + esc(s.lecturerUnit) + ')' : ''}</option>`
                        : '';

                    gvSelectHTML = `
                        <select class="select" style="margin-top:4px; padding:4px 6px; font-size:12px;" onchange="onSessionLecturerChange(${idx}, this.value)">
                            ${extraOpt}
                            <optgroup label="Giảng viên cơ hữu Khoa XDĐ (${coreLecturers.length} GV)">${opts}</optgroup>
                            ${guests.length ? `<optgroup label="Kiêm giảng &amp; Mời giảng của Trường (${guests.length} đ/c)">${guestOpts}</optgroup>` : ''}
                            <optgroup label="Mời ngoài mới &amp; Khác">
                                <option value="__CUSTOM_GUEST__">✏️ + Mời ngoài (Tự nhập tên &amp; đơn vị)...</option>
                                <option value="Phòng QLĐT&NCKH" ${s.lecturer === 'Phòng QLĐT&NCKH' ? 'selected' : ''}>Phòng QLĐT&amp;NCKH</option>
                                <option value="Ban coi thi" ${s.lecturer === 'Ban coi thi' ? 'selected' : ''}>Ban coi thi</option>
                                <option value="Tự nghiên cứu" ${s.lecturer === 'Tự nghiên cứu' ? 'selected' : ''}>Tự nghiên cứu</option>
                            </optgroup>
                        </select>
                    `;
                }

                const effUnit = s.lecturerUnit || (matchedGuest ? matchedGuest.unit : '');
                const effPhone = s.lecturerPhone || (matchedGuest ? matchedGuest.phone : '');
                const showGuestTag = !internalGv && (s.isGuest || matchedGuest || effUnit || effPhone);
                const guestInfoHTML = showGuestTag ? `
                    <div class="guest-tag">
                        <span>🏛️ ${esc(effUnit || 'Mời giảng')}${effPhone ? ' • SĐT: ' + esc(formatPhoneDots(effPhone)) : ''}</span>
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
        // 5. NÂNG CẤP MODAL TẠO LỊCH, THÔNG TIN PHIẾU & THÊM BUỔI (TỰ RÃ CỤM 4/8/12/16 TIẾT)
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
            setModalWide(false);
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
            syncCore13AllViews();
            showToast(`Đã tạo lịch mới: ${className}. Bấm "⚡ Tự động dàn lịch phần học" để dàn ngày!`);
        }

        function openMetaModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            setModalWide(false);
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
                    ${isExt ? `
                        <div class="field">
                            <label>Đơn vị soạn / ban hành</label>
                            <input type="text" class="input" id="meta-issuer" value="${esc(sc.issuerUnit || '')}">
                        </div>
                        <div class="field">
                            <label>Tên học phần / Môn CT cũ</label>
                            <input type="text" class="input" id="meta-custom-hp" value="${esc(sc.customHpTitle || '')}">
                        </div>
                    ` : ''}
                    <div class="field field-full">
                        <label>Link Google Drive bản PDF dấu đỏ gốc (tùy chọn)</label>
                        <input type="url" class="input" id="meta-pdf-url" value="${esc(sc.sourcePdfUrl || '')}" placeholder="https://drive.google.com/file/d/...">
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
            if (document.getElementById('meta-issuer')) sc.issuerUnit = document.getElementById('meta-issuer').value.trim();
            if (document.getElementById('meta-custom-hp')) sc.customHpTitle = document.getElementById('meta-custom-hp').value.trim();
            if (document.getElementById('meta-pdf-url')) sc.sourcePdfUrl = document.getElementById('meta-pdf-url').value.trim();
            saveState();
            closeModal();
            syncCore13AllViews();
            showToast('Đã cập nhật thông tin phiếu lịch!');
        }

        function openAddSessionModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            let defDate = sc.fromDate || formatDateLocalISO(new Date());
            let defSess = 'S';
            if (sc.sessions.length) {
                const last = sc.sessions[sc.sessions.length - 1];
                if (last && last.date) {
                    const adv = advanceSlotExt(parseLocalDate(last.date), last.session || 'S', true);
                    defDate = formatDateLocalISO(adv.dateObj);
                    defSess = adv.session;
                }
            }
            const coreLecturers = getCoreLecturers();
            const guests = ensureGuestStore();

            setModalWide(false);
            openModal('Thêm buổi / cụm bài giảng mới (4, 8, 12, 16 tiết)', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field">
                        <label>Ngày bắt đầu</label>
                        <input type="date" class="input" id="as-date" value="${esc(defDate)}">
                    </div>
                    <div class="field">
                        <label>Buổi bắt đầu</label>
                        <select class="select" id="as-sess">
                            <option value="S" ${defSess === 'S' ? 'selected' : ''}>Sáng</option>
                            <option value="C" ${defSess === 'C' ? 'selected' : ''}>Chiều</option>
                        </select>
                    </div>
                    <div class="field field-full">
                        <label>Nội dung bài giảng</label>
                        <input type="text" class="input" id="as-content" placeholder="VD: Bài 1: ... hoặc Tiếp theo / Thi hết học phần">
                    </div>
                    <div class="field">
                        <label>Tổng số tiết (tự rã buổi nếu &gt; 4t)</label>
                        <div style="display:flex; gap:6px;">
                            <select class="select" id="as-preset" style="flex:1;" onchange="if(this.value!=='custom') document.getElementById('as-hours').value=this.value;">
                                <option value="4" selected>4 tiết (1 buổi)</option>
                                <option value="8">8 tiết (2 buổi — CT mới)</option>
                                <option value="12">12 tiết (3 buổi — CT cũ)</option>
                                <option value="16">16 tiết (4 buổi)</option>
                                <option value="0">0 tiết (Thi / Tự NC)</option>
                                <option value="custom">Tự nhập số tiết...</option>
                            </select>
                            <input type="number" min="0" max="32" class="input" id="as-hours" value="4" style="width:62px; text-align:center;" oninput="document.getElementById('as-preset').value='custom'">
                        </div>
                    </div>
                    <div class="field">
                        <label>Giảng viên</label>
                        <select class="select" id="as-gv" onchange="document.getElementById('as-guest-box').style.display=(this.value==='__CUSTOM_GUEST__'?'grid':'none')">
                            <optgroup label="Giảng viên cơ hữu Khoa XDĐ (${coreLecturers.length} GV)">
                                ${coreLecturers.map(l => `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`).join('')}
                            </optgroup>
                            ${guests.length ? `<optgroup label="Kiêm giảng &amp; Mời giảng của Trường (${guests.length} đ/c)">
                                ${guests.map((g, i) => `<option value="__GUEST__${i}">${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</option>`).join('')}
                            </optgroup>` : ''}
                            <optgroup label="Mời ngoài mới &amp; Khác">
                                <option value="__CUSTOM_GUEST__">✏️ + Mời ngoài (Tự nhập tên &amp; đơn vị)...</option>
                                <option value="Phòng QLĐT&NCKH">Phòng QLĐT&amp;NCKH</option>
                                <option value="Ban coi thi">Ban coi thi</option>
                                <option value="Tự nghiên cứu">Tự nghiên cứu</option>
                            </optgroup>
                        </select>
                    </div>
                </div>
                <label style="display:inline-flex; align-items:center; gap:6px; font-size:12px; color:var(--text-muted); margin-bottom:10px; cursor:pointer;">
                    <input type="checkbox" id="as-auto-split" checked> Tự tách bài &gt; 4 tiết thành các buổi 4 tiết liên tiếp (tự ghi 'Tiếp theo' &amp; bỏ qua T7, CN)
                </label>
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
            const sess = document.getElementById('as-sess').value || 'S';
            const content = (document.getElementById('as-content').value || '').trim();
            const totalHours = Math.max(0, Number(document.getElementById('as-hours').value) || 0);
            const autoSplit = document.getElementById('as-auto-split') ? document.getElementById('as-auto-split').checked : true;

            if (!content) {
                showToast('Vui lòng nhập nội dung buổi giảng!');
                return;
            }
            const gvVal = document.getElementById('as-gv').value;
            const gvObj = {
                lecturer: gvVal,
                lecturerUnit: '',
                lecturerPhone: '',
                isGuest: false
            };

            if (gvVal === '__CUSTOM_GUEST__') {
                const gName = (document.getElementById('as-g-name').value || '').trim();
                const gUnit = (document.getElementById('as-g-unit').value || '').trim();
                const gPhone = (document.getElementById('as-g-phone').value || '').trim();
                if (!gName) {
                    showToast('Vui lòng nhập họ tên giảng viên mời ngoài!');
                    return;
                }
                gvObj.lecturer = gName;
                gvObj.lecturerUnit = gUnit;
                gvObj.lecturerPhone = gPhone;
                gvObj.isGuest = true;

                const guests = ensureGuestStore();
                const exist = guests.find(g => isSameLecturerName(g.name, gName));
                if (exist) {
                    exist.unit = gUnit;
                    exist.phone = gPhone;
                } else {
                    guests.push({ name: gName, unit: gUnit, phone: gPhone });
                }
            } else if (gvVal.startsWith('__GUEST__')) {
                const g = ensureGuestStore()[Number(gvVal.replace('__GUEST__', ''))];
                if (g) {
                    gvObj.lecturer = g.name;
                    gvObj.lecturerUnit = g.unit || '';
                    gvObj.lecturerPhone = g.phone || '';
                    gvObj.isGuest = true;
                }
            }

            let addedCount = 0;
            if (autoSplit && totalHours > 4) {
                const expanded = expandLessonToSessions(date, sess, content, totalHours, gvObj, true);
                expanded.sessions.forEach(s => { sc.sessions.push(s); addedCount++; });
            } else {
                sc.sessions.push({
                    date,
                    session: sess,
                    content,
                    hours: totalHours,
                    lecturer: gvObj.lecturer,
                    lecturerUnit: gvObj.lecturerUnit,
                    lecturerPhone: gvObj.lecturerPhone,
                    isGuest: gvObj.isGuest
                });
                addedCount = 1;
            }

            const dates = sc.sessions.map(x => x.date).filter(Boolean).sort();
            if (dates.length) {
                sc.fromDate = dates[0];
                sc.toDate = dates[dates.length - 1];
            }
            saveState();
            closeModal();
            syncCore13AllViews();
            showToast(addedCount > 1
                ? `⚡ Đã tự rã bài ${totalHours} tiết thành ${addedCount} buổi liên tiếp!`
                : 'Đã thêm buổi giảng mới!');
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
                const extHint = canUseOldProgramPdf() ? ' hoặc <strong>📄 Nhập lịch Giảng CT cũ (PDF)</strong>' : '';
                sheet.innerHTML = `
                    <div style="text-align:center; padding:90px 24px; color:#64748B; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
                        <div style="font-size:16px; font-weight:800; color:#0F172A; margin-bottom:8px;">Chưa có phiếu Lịch giảng để xem trước</div>
                        <div style="font-size:13px;">Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} để xem trước bản A4 tại đây.</div>
                    </div>
                `;
                return;
            }

            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const hpInfo = HP_META[sc.hp] || { block: '', name: sc.hp, totalLessons: 48 };
            const sessions = sc.sessions || [];
            const totalSessHours = sessions.reduce((acc, s) => acc + (Number(s.hours) || 0), 0);
            const headObj = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(l => l.isHead) : null;
            const headSignName = headObj ? headObj.name : 'Trưởng khoa';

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
                    const gvObj = !s.isGuest ? findCoreLecturerByName(s.lecturer) : null;
                    if (gvObj) {
                        const phonePart = gvObj.phone ? `<br>SĐT: ${esc(formatPhoneDots(gvObj.phone))}` : '';
                        gvCellContent = `<strong>${esc(formatFullLecturerName(gvObj))}</strong><br>${esc(getLecturerUnitForA4(gvObj))}${phonePart}`;
                    } else {
                        const guestRef = findGuestByName(s.lecturer);
                        const fullName = guestRef ? guestRef.name : (s.lecturer || '');
                        const effUnit = s.lecturerUnit || (guestRef ? guestRef.unit : '');
                        const effPhone = s.lecturerPhone || (guestRef ? guestRef.phone : '');
                        const unitLine = effUnit ? `<br>${esc(effUnit)}` : '';
                        const phoneLine = effPhone ? `<br>SĐT: ${esc(formatPhoneDots(effPhone))}` : '';
                        gvCellContent = `<strong>${esc(fullName)}</strong>${unitLine}${phoneLine}`;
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
            const subHeadingHTML = isExt
                ? `<div><strong>${esc(sc.customHpTitle || 'Lịch Giảng CT cũ')} (${totalSessHours} tiết)</strong></div>
                   <div style="font-style:italic;">Đơn vị ban hành: ${esc(sc.issuerUnit || 'Trường Chính trị tỉnh Gia Lai')}</div>`
                : `<div><strong>${esc(hpInfo.block)}</strong></div>
                   <div><strong>Học phần ${esc(sc.hp)}: ${esc(hpInfo.name)} (${hpInfo.totalLessons} tiết)</strong></div>`;

            sheet.innerHTML = `
                <div class="a4-head-grid">
                    <div>
                        <div style="text-transform:uppercase;">TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div>
                        <div style="font-weight:700; text-transform:uppercase;">${isExt ? esc((sc.issuerUnit || 'KHOA XÂY DỰNG ĐẢNG').toUpperCase()) : 'KHOA XÂY DỰNG ĐẢNG'}</div>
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
                    ${subHeadingHTML}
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
                        <div style="font-weight:700;">${isExt ? 'TỔNG HỢP LỊCH GIẢNG CT CŨ' : 'KHOA XÂY DỰNG ĐẢNG'}</div>
                        <div style="font-weight:700;">${isExt ? 'KHOA XÂY DỰNG ĐẢNG' : 'TRƯỞNG KHOA'}</div>
                        ${sc.status === 'Đã duyệt' ? `<div style="margin:14px 0 8px; color:#8B1A1A; font-weight:700; font-size:12px;">[${isExt ? 'Đã tích hợp từ lịch CT cũ' : 'Đã ký duyệt điện tử'}]</div>` : '<br><br><br>'}
                        <div style="font-weight:700;">${esc(headSignName)}</div>
                    </div>
                </div>
            `;
        }

        // =========================================================
        // 7. BỌC CÁC HÀM GIAO DIỆN THEO 13 GV CƠ HỮU & GẮN CỔNG KẾT NỐI
        // =========================================================
        function installCore13Wrappers() {
            const wrapWithCore13 = (fnName, afterFn) => {
                const orig = window[fnName];
                if (typeof orig !== 'function' || orig.__wrappedCore13) return;
                const wrapped = function () {
                    const args = arguments;
                    const result = withCoreLecturersOnly(() => orig.apply(this, args));
                    if (typeof afterFn === 'function') afterFn();
                    return result;
                };
                wrapped.__wrappedCore13 = true;
                window[fnName] = wrapped;
            };

            wrapWithCore13('switchTab', () => {
                trimSelectToCore13('log-filter-gv', true);
                trimSelectToCore13('lec-filter-gv', false);
                trimSelectToCore13('tech-target-gv', false);
                postPatchCore13TextAndTitles();
            });
            wrapWithCore13('renderFormPreview', postPatchCore13TextAndTitles);
            wrapWithCore13('selectForm', postPatchCore13TextAndTitles);
            wrapWithCore13('renderStaff', postPatchCore13TextAndTitles);
            wrapWithCore13('exportStaffCSV');
            wrapWithCore13('renderLogs', postPatchCore13TextAndTitles);
            wrapWithCore13('openLogModal');
            wrapWithCore13('renderLectures');
            wrapWithCore13('openRoleModal');
            wrapWithCore13('togglePerm', postPatchCore13TextAndTitles);
            wrapWithCore13('saveQuotaModal', postPatchCore13TextAndTitles);
            wrapWithCore13('saveLog', postPatchCore13TextAndTitles);
            wrapWithCore13('toggleLogStatus', postPatchCore13TextAndTitles);
            wrapWithCore13('deleteLog', postPatchCore13TextAndTitles);
            wrapWithCore13('quickApproveLog', postPatchCore13TextAndTitles);
            wrapWithCore13('setScheduleStatus', postPatchCore13TextAndTitles);
            wrapWithCore13('submitPhoneLogin', postPatchCore13TextAndTitles);
            wrapWithCore13('techImpersonateUser', postPatchCore13TextAndTitles);
            wrapWithCore13('toggleTechSupportMode', postPatchCore13TextAndTitles);
            wrapWithCore13('renderScheduleList', patchScheduleCardsBadges);
            wrapWithCore13('setSchedView', patchScheduleCardsBadges);
            wrapWithCore13('selectSchedule', patchScheduleCardsBadges);

            const staffBody = document.getElementById('staff-table-body');
            if (staffBody && typeof MutationObserver !== 'undefined') {
                const observer = new MutationObserver(() => {
                    if (isPatchingCoreUI) return;
                    const rows = staffBody.querySelectorAll('tr').length;
                    const ovSub = document.getElementById('ov-subtitle');
                    const has16 = ovSub && /16\s*giảng\s*viên/i.test(ovSub.textContent || '');
                    if (rows > 13 || has16) {
                        clearTimeout(patchDebounceTimer);
                        patchDebounceTimer = setTimeout(syncCore13AllViews, 25);
                    }
                });
                observer.observe(staffBody, { childList: true });
            }
        }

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
            renderActiveScheduleEditorExt,
            openInvitedDirectoryModal,
            updateInvitedField,
            addInvitedDirectoryItem,
            deleteInvitedDirectoryItem,
            parseAndImportInvitedPhones,
            openExternalPdfModal,
            switchExtImportMode,
            handleExtPdfUpload,
            addExtClusterToStaging,
            parseExtPastedLines,
            applyExtCoreFilter,
            addBlankExtRow,
            clearExtStaging,
            updateExtStagingField,
            removeExtStagingRow,
            saveExternalSchedule
        });

        installCore13Wrappers();
        updateExtPdfButtonVisibility();

        try {
            if (getState()) {
                syncCore13AllViews();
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