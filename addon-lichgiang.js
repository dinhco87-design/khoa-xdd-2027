/**
 * =========================================================================
 * GÓI MỞ RỘNG NÂNG CẤP TÍNH NĂNG LỊCH GIẢNG (addon-lichgiang.js — v6)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Tính năng tích hợp (chạy song song, độc lập trên nền index.html):
 *  1. Chuẩn hóa hiển thị đầy đủ chức danh/ngạch: ThS. GVC, ThS. GV, TS. GVC...
 *  2. Mời giảng viên ngoài: tự nhập Họ tên, Đơn vị công tác, SĐT & lưu danh bạ.
 *  3. Bổ sung trường Phòng học / Giảng đường (hiển thị chuẩn trên bản in A4).
 *  4. Chọn vùng (Shift + Click), chọn nhanh cả cụm bài (🧩) & di chuyển lên/xuống.
 *  5. Kéo thả chuột trực tiếp (⠿) cho 1 buổi hoặc nguyên cụm bài + tự nối ngày.
 *  6. Chuẩn hóa bản xem trước & xuất A4 theo mẫu Lịch giảng thực tế 2027:
 *     dồn ô (rowspan) cột Giảng viên thay chữ "Như trên" & tự điền ngày/tháng
 *     gửi ký duyệt vào dòng "Gia Lai, ngày ... tháng ... năm 2027".
 *  7. Lọc riêng 13 GV cơ hữu Khoa XDĐ; chuyển 11 đ/c kiêm giảng & mời giảng
 *     sang Danh bạ Mời giảng.
 *  8. "Nhập lịch có sẵn - PDF": chỉ hiển thị cho Trưởng Khoa, Kỹ thuật (GV13)
 *     & giảng viên được phân quyền soạn lịch (cùng Danh bạ Mời giảng & + Tạo lịch).
 *  9. Gom gọn 3 chế độ xem vào dropdown "Kiểu xem", nén 3 bộ lọc (Trạng thái,
 *     Cơ sở, Học phần) trên 1 hàng điện thoại, tô 2 màu nhạt xen kẽ theo ngày,
 *     đổi tên "KHÔNG GIAN SOẠN LỊCH GIẢNG", hỗ trợ kéo rộng/hẹp 2 khung Soạn ↔ A4
 *     & tối ưu Fit / 100% sắc nét trên điện thoại.
 * =========================================================================
 */
(function () {
    'use strict';

    // ... existing code ...
    // Bộ đệm tạm cho hộp thoại Nhập lịch có sẵn - PDF
    let extImportSessions = [];
    let extImportAllParsed = [];
    let extImportMode = 'pdf';
    let pdfJsLoadPromise = null;

    // Trạng thái tỷ lệ kéo rộng/hẹp 2 khung Soạn ↔ Xem trước A4 & chế độ Fit
    const SPLIT_RATIO_KEY = 'KHOA_XDD_SCHED_SPLIT_RATIO_V1';
    const DEFAULT_SPLIT_RATIO = 0.45;
    let schedSplitRatio = DEFAULT_SPLIT_RATIO;
    let isDraggingSplit = false;
    let a4IsFitMode = true;
    try {
        const savedRatio = Number(localStorage.getItem(SPLIT_RATIO_KEY));
        if (isFinite(savedRatio) && savedRatio >= 0.28 && savedRatio <= 0.68) {
            schedSplitRatio = savedRatio;
        }
    } catch (e) {}
    // ... existing code ...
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

            /* === v6: Thanh tác vụ gọn gàng trên Desktop & Điện thoại === */
            #tab-schedule .section-head .toolbar.sched-top-actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 7px;
            }
            #tab-schedule .sched-top-actions .btn {
                padding: 7px 11px;
                font-size: 12px;
            }

            /* Dropdown Kiểu xem thay thế 3 nút rời */
            #sched-view-bar {
                display: none !important;
            }
            .sched-view-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                width: 100%;
            }
            .sched-view-select-wrap {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                flex-shrink: 0;
            }
            .sched-view-select-wrap label {
                font-size: 12px;
                font-weight: 800;
                color: var(--navy, #0F172A);
                white-space: nowrap;
            }
            #sched-view-select {
                width: auto;
                min-width: 185px;
                padding: 6px 28px 6px 10px;
                font-size: 12.5px;
                font-weight: 700;
                color: var(--red, #8B1A1A);
                border: 1.5px solid var(--red, #8B1A1A);
                border-radius: 8px;
                background-color: #FEF2F2;
                cursor: pointer;
            }
            #sched-repo-filters {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 7px;
            }
            #sched-repo-filters .select {
                font-size: 12.5px;
                padding: 6px 9px;
                min-width: 108px;
            }

            /* === v6: Tô 2 màu nhạt cách ngày trong bảng soạn lịch === */
            #sched-items-body tr.day-band-tint td {
                background-color: #EFF6FF;
            }
            #sched-items-body tr.day-band-white td {
                background-color: #FFFFFF;
            }
            #sched-items-body tr.day-band-start td {
                border-top: 2px solid #BFDBFE;
            }
            #sched-items-body tr.sched-row-selected td {
                background-color: #FEF3C7 !important;
            }
            #sched-items-body tr.sched-row-dragging td {
                background-color: #E2E8F0 !important;
            }

            /* === v6: Kéo rộng / hẹp 2 không gian Soạn ↔ Xem trước A4 === */
            .sched-split-bar {
                display: none;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 6px 11px;
                margin-bottom: 10px;
                border-radius: 8px;
                background: #F1F5F9;
                border: 1px solid var(--border, #E2E8F0);
                font-size: 11.5px;
                color: #475569;
            }
            .sched-split-bar .split-preset-group {
                display: inline-flex;
                align-items: center;
                gap: 5px;
            }
            .sched-split-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                border-radius: 6px;
                padding: 2px 8px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
            }
            .sched-split-btn:hover,
            .sched-split-btn.active {
                background: var(--red, #8B1A1A);
                border-color: var(--red, #8B1A1A);
                color: #FFFFFF;
            }
            .sched-split-resizer {
                display: none;
            }

            @media (min-width: 1025px) {
                .sched-split-bar {
                    display: flex;
                }
                .sched-grid.sched-resizable {
                    display: grid !important;
                    grid-template-columns: minmax(320px, var(--sched-left-px, 46%)) 14px minmax(340px, 1fr) !important;
                    gap: 0 !important;
                    align-items: start;
                }
                .sched-split-resizer {
                    display: flex !important;
                    align-items: stretch;
                    justify-content: center;
                    cursor: col-resize;
                    user-select: none;
                    touch-action: none;
                    position: relative;
                    min-height: 220px;
                    height: 100%;
                }
                .sched-split-resizer::before {
                    content: "";
                    width: 3px;
                    border-radius: 999px;
                    background: #CBD5E1;
                    margin: 6px 0;
                    transition: background 0.15s ease, width 0.15s ease;
                }
                .sched-split-resizer::after {
                    content: "⋮";
                    position: sticky;
                    top: 46vh;
                    align-self: flex-start;
                    width: 16px;
                    height: 36px;
                    margin-left: -9.5px;
                    margin-right: -9.5px;
                    border-radius: 999px;
                    background: #FFFFFF;
                    border: 1.5px solid #94A3B8;
                    color: #475569;
                    font-size: 13px;
                    font-weight: 900;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);
                    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
                }
                .sched-split-resizer:hover::before,
                .sched-split-resizer.dragging::before {
                    background: var(--red, #8B1A1A);
                    width: 4px;
                }
                .sched-split-resizer:hover::after,
                .sched-split-resizer.dragging::after {
                    background: var(--red, #8B1A1A);
                    border-color: var(--gold, #D4AF37);
                    color: #FFFFFF;
                }
            }

            /* === v6: Chống cắt dòng gộp & tối ưu Fit / 100% trên Điện thoại === */
            .a4-table tr {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            .a4-scale-outer {
                -webkit-overflow-scrolling: touch;
            }
            .a4-scale-outer.is-fit-mode {
                overflow-x: hidden !important;
            }
            .a4-scale-outer.is-zoom-mode {
                overflow-x: auto !important;
            }
            .a4-scale-stage {
                margin: 0 auto;
                overflow: hidden;
            }

            @media (max-width: 768px) {
                #tab-schedule .section-head {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 9px;
                }
                #tab-schedule .section-head .toolbar.sched-top-actions {
                    display: grid !important;
                    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    gap: 6px !important;
                    width: 100% !important;
                }
                #tab-schedule .sched-top-actions .btn {
                    width: 100% !important;
                    padding: 7px 6px !important;
                    font-size: 11.5px !important;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                #tab-schedule .sched-top-actions #btn-create-sched {
                    grid-column: 1 / -1;
                    order: -1;
                    padding: 9px 10px !important;
                    font-size: 12.5px !important;
                }

                .sched-view-toolbar {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 8px;
                }
                .sched-view-select-wrap {
                    width: 100%;
                    justify-content: space-between;
                }
                #sched-view-select {
                    flex: 1;
                    min-width: 0;
                    font-size: 13px !important;
                    padding: 6px 22px 6px 9px !important;
                }

                /* Nén 3 bộ lọc Trạng thái / Cơ sở / Học phần trên ĐÚNG 1 HÀNG trên điện thoại */
                #sched-repo-filters {
                    display: grid !important;
                    grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
                    gap: 5px !important;
                    width: 100% !important;
                    flex-wrap: nowrap !important;
                }
                #sched-repo-filters .select {
                    width: 100% !important;
                    min-width: 0 !important;
                    font-size: 11.5px !important;
                    padding: 6px 4px !important;
                    height: 34px;
                    text-overflow: ellipsis;
                }

                /* Khung xem trước A4 gọn nét trên màn hình điện thoại */
                .a4-scale-outer {
                    padding: 8px !important;
                }
                #sched-a4-col .panel-head .toolbar,
                #tab-forms .panel-head .toolbar:last-child {
                    gap: 5px;
                }
                #btn-sched-fit, #btn-sched-zoom, #btn-form-fit, #btn-form-zoom {
                    padding: 5px 8px !important;
                    font-size: 11.5px !important;
                }
            }

            @media print {
                .sched-split-bar,
                .sched-split-resizer,
                .sched-view-select-wrap {
                    display: none !important;
                }
            }
        `;
        document.head.appendChild(style);
    }
    // ... existing code ...
    /**
     * Nâng cấp khung DOM bảng danh sách buổi giảng (chèn thanh chọn cụm, cột chọn,
     * nút Danh bạ Mời giảng, nút Nhập lịch có sẵn - PDF, dropdown Kiểu xem,
     * bộ lọc gọn 1 hàng mobile & thanh kéo rộng/hẹp 2 khung Soạn ↔ A4)
     */
    function ensureScheduleEditorDOM() {
        const schedToolbar = document.querySelector('#tab-schedule .section-head .toolbar');
        if (schedToolbar) {
            schedToolbar.classList.add('sched-top-actions');
            let btnPdf = document.getElementById('btn-open-ext-pdf');
            if (!btnPdf) {
                btnPdf = document.createElement('button');
                btnPdf.type = 'button';
                btnPdf.id = 'btn-open-ext-pdf';
                btnPdf.className = 'btn btn-amber';
                btnPdf.style.display = 'none'; // Mặc định ẩn, chỉ bật cho Trưởng Khoa, GV13 & GV được phân quyền
                btnPdf.onclick = function () {
                    if (typeof window.openExternalPdfModal === 'function') window.openExternalPdfModal();
                };
                schedToolbar.insertBefore(btnPdf, schedToolbar.firstChild);
            }
            btnPdf.textContent = '📄 Nhập lịch có sẵn - PDF';

            if (!document.getElementById('btn-open-invited-sched')) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-open-invited-sched';
                btn.className = 'btn btn-blue';
                btn.style.display = 'none';
                btn.textContent = '🏛️ Danh bạ mời giảng';
                btn.onclick = function () {
                    if (typeof window.openInvitedDirectoryModal === 'function') window.openInvitedDirectoryModal();
                };
                schedToolbar.insertBefore(btn, schedToolbar.firstChild);
            }
        }

        // Gom 3 chế độ xem vào mục "Kiểu xem" dạng mũi tên đổ xuống
        const viewBar = document.getElementById('sched-view-bar');
        const filterBar = document.getElementById('sched-repo-filters');
        if (viewBar && viewBar.parentNode) {
            viewBar.parentNode.classList.add('sched-view-toolbar');
            if (!document.getElementById('sched-view-select-wrap')) {
                const wrap = document.createElement('div');
                wrap.id = 'sched-view-select-wrap';
                wrap.className = 'sched-view-select-wrap';
                wrap.innerHTML = `
                    <label for="sched-view-select">Kiểu xem:</label>
                    <select id="sched-view-select" class="select">
                        <option value="list">Danh sách Lịch lớp</option>
                        <option value="week">Cả Khoa theo Tuần</option>
                        <option value="my">Lịch của cá nhân</option>
                    </select>
                `;
                viewBar.parentNode.insertBefore(wrap, viewBar);
                const sel = wrap.querySelector('#sched-view-select');
                if (sel) {
                    sel.onchange = function () {
                        if (typeof window.setSchedViewFromDropdown === 'function') {
                            window.setSchedViewFromDropdown(sel.value);
                        } else if (typeof window.setSchedView === 'function') {
                            window.setSchedView(sel.value);
                        }
                    };
                }
            }
        }

        // Đổi tên ngắn gọn 3 thanh lọc & bổ sung nhãn Lịch có sẵn (PDF)
        if (filterBar) {
            const stAll = document.querySelector('#sched-filter-status option[value="ALL"]');
            if (stAll) stAll.textContent = 'Trạng thái';
            const cpAll = document.querySelector('#sched-filter-campus option[value="ALL"]');
            if (cpAll) cpAll.textContent = 'Cơ sở';
            const hpAll = document.querySelector('#sched-filter-hp option[value="ALL"]');
            if (hpAll) hpAll.textContent = 'Học phần';
        }
        const hpFilter = document.getElementById('sched-filter-hp');
        if (hpFilter) {
            let optExt = hpFilter.querySelector('option[value="CT_CU"]');
            if (!optExt) {
                optExt = document.createElement('option');
                optExt.value = 'CT_CU';
                hpFilter.appendChild(optExt);
            }
            optExt.textContent = 'Lịch có sẵn (PDF)';
        }

        // Bổ sung huy hiệu màu cho Lịch có sẵn (PDF) trên Góc nhìn Tuần
        const weekLegend = document.querySelector('#sched-view-week .panel-head .toolbar:last-child');
        if (weekLegend) {
            let sp = weekLegend.querySelector('.badge-purple');
            if (!sp) {
                sp = document.createElement('span');
                sp.className = 'badge badge-purple';
                weekLegend.appendChild(sp);
            }
            sp.textContent = 'PDF';
        }

        const staffToolbar = document.querySelector('#tab-staff .section-head .toolbar');
        if (staffToolbar && !document.getElementById('btn-open-invited-staff')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btn-open-invited-staff';
            btn.className = 'btn btn-blue';
            btn.style.display = 'none';
            btn.textContent = '🏛️ Danh bạ mời giảng (11 đ/c)';
            btn.onclick = function () {
                if (typeof window.openInvitedDirectoryModal === 'function') window.openInvitedDirectoryModal();
            };
            staffToolbar.insertBefore(btn, staffToolbar.firstChild);
        }

        // Đổi tiêu đề Kho lịch & dòng mô tả phân quyền (giữ nguyên #sched-repo-count ẩn để tránh lỗi index.html)
        const permLabel = document.getElementById('sched-perm-label');
        if (permLabel) {
            permLabel.textContent = 'Chỉ GV được phân quyền mới chỉnh sửa được Lịch';
        }
        const repoGrid = document.getElementById('sched-repo-grid');
        const repoPanel = repoGrid ? repoGrid.closest('.panel') : null;
        if (repoPanel) {
            const repoTitle = repoPanel.querySelector('.panel-title');
            if (repoTitle && !repoTitle.getAttribute('data-v6-titled')) {
                const cntEl = document.getElementById('sched-repo-count');
                const cntText = cntEl ? cntEl.textContent : '0';
                repoTitle.innerHTML = `TOÀN BỘ LỊCH GIẢNG CỦA KHOA <span style="font-weight:600; color:#475569;">(Click chọn 1 lịch để xem/soạn)</span><span id="sched-repo-count" style="display:none;">${cntText}</span>`;
                repoTitle.setAttribute('data-v6-titled', '1');
            }
        }

        // Đổi tên panel Soạn lịch tự động -> KHÔNG GIAN SOẠN LỊCH GIẢNG
        const autoTitle = document.querySelector('#auto-sched-panel .panel-title');
        if (autoTitle) {
            autoTitle.textContent = 'KHÔNG GIAN SOẠN LỊCH GIẢNG';
        }

        // Gắn thanh chọn nhanh tỷ lệ & tay nắm kéo rộng/hẹp giữa 2 cột Soạn ↔ Xem trước A4
        const viewList = document.getElementById('sched-view-list');
        const schedGrid = viewList ? viewList.querySelector('.sched-grid') : null;
        const editorCol = document.getElementById('sched-editor-col');
        const a4Col = document.getElementById('sched-a4-col');
        if (schedGrid && editorCol && a4Col) {
            schedGrid.classList.add('sched-resizable');

            if (!document.getElementById('sched-split-bar') && schedGrid.parentNode) {
                const bar = document.createElement('div');
                bar.id = 'sched-split-bar';
                bar.className = 'sched-split-bar no-print';
                bar.innerHTML = `
                    <span>↔ Kéo thanh chia giữa 2 khung để mở rộng/thu hẹp không gian soạn &amp; mẫu A4 (nhấp đúp để đặt lại)</span>
                    <div class="split-preset-group">
                        <button type="button" class="sched-split-btn" data-ratio="0.36" title="Ưu tiên xem rộng bản A4">A4 rộng</button>
                        <button type="button" class="sched-split-btn" data-ratio="0.45" title="Tỷ lệ mặc định cân đối">Mặc định</button>
                        <button type="button" class="sched-split-btn" data-ratio="0.50" title="Chia đôi 50/50">50 / 50</button>
                        <button type="button" class="sched-split-btn" data-ratio="0.60" title="Ưu tiên mở rộng nơi soạn">Soạn rộng</button>
                    </div>
                `;
                schedGrid.parentNode.insertBefore(bar, schedGrid);
                bar.querySelectorAll('.sched-split-btn').forEach(btn => {
                    btn.onclick = function () {
                        const r = Number(btn.getAttribute('data-ratio'));
                        if (typeof window.setSplitRatioPreset === 'function') {
                            window.setSplitRatioPreset(r);
                        }
                    };
                });
            }

            if (!document.getElementById('sched-split-resizer')) {
                const resizer = document.createElement('div');
                resizer.id = 'sched-split-resizer';
                resizer.className = 'sched-split-resizer no-print';
                resizer.title = 'Giữ chuột kéo trái/phải để thay đổi độ rộng (Nhấp đúp đặt lại mặc định)';
                schedGrid.insertBefore(resizer, a4Col);
                if (typeof initSplitResizerEvents === 'function') {
                    initSplitResizerEvents();
                }
            }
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
     * Áp dụng tỷ lệ chia độ rộng 2 khung Soạn ↔ Xem trước A4 (chỉ trên Desktop > 1024px)
     */
    function applySplitLayout() {
        const schedGrid = document.querySelector('#sched-view-list .sched-grid');
        if (!schedGrid) return;
        schedGrid.classList.add('sched-resizable');

        // Cập nhật trạng thái nổi bật cho các nút chọn nhanh tỷ lệ
        document.querySelectorAll('#sched-split-bar .sched-split-btn').forEach(btn => {
            const r = Number(btn.getAttribute('data-ratio'));
            btn.classList.toggle('active', Math.abs(r - schedSplitRatio) < 0.015);
        });

        if (window.innerWidth <= 1024) {
            schedGrid.style.removeProperty('--sched-left-px');
            return;
        }
        const totalW = schedGrid.getBoundingClientRect().width;
        if (totalW > 200) {
            const minLeft = 320;
            const maxLeft = Math.max(minLeft, totalW - 354);
            const px = Math.round(Math.max(minLeft, Math.min(maxLeft, totalW * schedSplitRatio)));
            schedGrid.style.setProperty('--sched-left-px', px + 'px');
        } else {
            schedGrid.style.setProperty('--sched-left-px', Math.round(schedSplitRatio * 100) + '%');
        }
    }

    function setSplitRatioPreset(ratio) {
        const num = Number(ratio);
        if (!isFinite(num)) return;
        schedSplitRatio = Math.max(0.28, Math.min(0.68, num));
        try { localStorage.setItem(SPLIT_RATIO_KEY, String(schedSplitRatio)); } catch (e) {}
        applySplitLayout();
        if (typeof window.fitA4PreviewExt === 'function') {
            requestAnimationFrame(window.fitA4PreviewExt);
        } else if (typeof window.fitA4Preview === 'function') {
            requestAnimationFrame(window.fitA4Preview);
        }
    }

    function initSplitResizerEvents() {
        const resizer = document.getElementById('sched-split-resizer');
        if (!resizer || resizer.__splitBound) return;
        resizer.__splitBound = true;

        resizer.addEventListener('dblclick', function () {
            setSplitRatioPreset(DEFAULT_SPLIT_RATIO);
            if (window.KHOA_APP && window.KHOA_APP.showToast) {
                window.KHOA_APP.showToast('Đã đặt lại tỷ lệ 2 khung Soạn ↔ A4 về mặc định.');
            }
        });

        resizer.addEventListener('pointerdown', function (ev) {
            if (window.innerWidth <= 1024) return;
            const schedGrid = document.querySelector('#sched-view-list .sched-grid');
            if (!schedGrid) return;
            ev.preventDefault();
            isDraggingSplit = true;
            resizer.classList.add('dragging');
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'col-resize';
            if (resizer.setPointerCapture) {
                try { resizer.setPointerCapture(ev.pointerId); } catch (e) {}
            }

            const onMove = (moveEv) => {
                if (!isDraggingSplit) return;
                const rect = schedGrid.getBoundingClientRect();
                if (rect.width <= 200) return;
                const rawLeft = moveEv.clientX - rect.left - 7;
                const minLeft = 320;
                const maxLeft = Math.max(minLeft, rect.width - 354);
                const clampedPx = Math.max(minLeft, Math.min(maxLeft, rawLeft));
                schedSplitRatio = Math.max(0.28, Math.min(0.68, clampedPx / rect.width));
                schedGrid.style.setProperty('--sched-left-px', Math.round(clampedPx) + 'px');
                document.querySelectorAll('#sched-split-bar .sched-split-btn').forEach(btn => {
                    const r = Number(btn.getAttribute('data-ratio'));
                    btn.classList.toggle('active', Math.abs(r - schedSplitRatio) < 0.015);
                });
                if (typeof window.fitA4PreviewExt === 'function') {
                    window.fitA4PreviewExt();
                }
            };

            const onUp = () => {
                if (!isDraggingSplit) return;
                isDraggingSplit = false;
                resizer.classList.remove('dragging');
                document.body.style.userSelect = '';
                document.body.style.cursor = '';
                try { localStorage.setItem(SPLIT_RATIO_KEY, String(Math.round(schedSplitRatio * 1000) / 1000)); } catch (e) {}
                document.removeEventListener('pointermove', onMove);
                document.removeEventListener('pointerup', onUp);
                document.removeEventListener('pointercancel', onUp);
                if (typeof window.fitA4PreviewExt === 'function') {
                    setTimeout(window.fitA4PreviewExt, 25);
                }
            };

            document.addEventListener('pointermove', onMove);
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onUp);
        });
    }
    // ... existing code ...
        // Đăng ký mã học phần mở rộng CT_CU (Lịch có sẵn - PDF)
        if (APP.HP_META && !APP.HP_META['CT_CU']) {
            APP.HP_META['CT_CU'] = {
                block: 'Lịch giảng có sẵn (do Trường / Bộ phận khác ban hành)',
                name: 'Lịch có sẵn tích hợp từ PDF',
                totalLessons: 0
            };
        }
    // ... existing code ...
        // =========================================================
        // 1. NHÓM HÀM PHÂN QUYỀN, LỌC 13 GV CƠ HỮU & DANH BẠ MỜI GIẢNG
        // =========================================================
        /**
         * Chỉ Trưởng Khoa (GV01), Kỹ thuật (GV13) và các Giảng viên được phân quyền soạn lịch
         * mới thấy và thao tác: "Danh bạ mời giảng", "Nhập lịch có sẵn - PDF" và "+ Tạo lịch giảng mới"
         */
        function hasAnySchedulePerm(u) {
            const user = u || getCurrentUser();
            if (!user) return false;
            if (user.isHead || user.isTech || user.id === 'GV01' || user.id === 'GV13') return true;
            if (isAdminOrTechSupport(user)) return true;
            return Array.isArray(user.perms) && user.perms.length > 0;
        }

        function canUseOldProgramPdf(u) {
            return hasAnySchedulePerm(u);
        }

        function updateExtPdfButtonVisibility() {
            const allowed = hasAnySchedulePerm();

            const btnPdf = document.getElementById('btn-open-ext-pdf');
            if (btnPdf) {
                btnPdf.textContent = '📄 Nhập lịch có sẵn - PDF';
                btnPdf.style.display = allowed ? 'inline-flex' : 'none';
            }
            const btnInvSched = document.getElementById('btn-open-invited-sched');
            if (btnInvSched) {
                btnInvSched.style.display = allowed ? 'inline-flex' : 'none';
            }
            const btnCreate = document.getElementById('btn-create-sched');
            if (btnCreate) {
                btnCreate.style.display = allowed ? 'inline-flex' : 'none';
            }
            const btnInvStaff = document.getElementById('btn-open-invited-staff');
            if (btnInvStaff) {
                btnInvStaff.style.display = allowed ? 'inline-flex' : 'none';
            }

            const permLabel = document.getElementById('sched-perm-label');
            if (permLabel && permLabel.textContent !== 'Chỉ GV được phân quyền mới chỉnh sửa được Lịch') {
                permLabel.textContent = 'Chỉ GV được phân quyền mới chỉnh sửa được Lịch';
            }
        }
    // ... existing code ...
            const cnt = st.guestLecturers.length;
            const b1 = document.getElementById('btn-open-invited-sched');
            const b2 = document.getElementById('btn-open-invited-staff');
            if (b1) b1.textContent = `🏛️ Danh bạ mời giảng (${cnt})`;
            if (b2) b2.textContent = `🏛️ Danh bạ mời giảng (${cnt} đ/c)`;

            return st.guestLecturers;
        }
    // ... existing code ...
        function canEditScheduleExt(sc) {
            if (!sc) return false;
            const u = getCurrentUser();
            if (!u) return false;
            if (isAdminOrTechSupport(u)) return true;
            // Lịch có sẵn (PDF): chỉ GV được phân quyền mới tạo/sửa; sửa lịch đã duyệt chỉ Trưởng Khoa / GV13 hoặc người vừa nhập
            if (sc.hp === 'CT_CU' || sc.isExternalSchedule) {
                return hasAnySchedulePerm(u) && (u.isHead || u.isTech || sc.createdBy === u.id || sc.status !== 'Đã duyệt');
            }
            return canEditSchedule(sc);
        }
    // ... existing code ...
        /**
         * Định dạng ngày gửi ký duyệt ở dòng "Gia Lai, ngày ... tháng ... năm 2027"
         */
        function formatDocDateLine(sc) {
            const raw = sc && (sc.submittedAt || (sc.status === 'Đã duyệt' ? sc.approvedAt : ''));
            if (!raw) return 'Gia Lai, ngày.....tháng.....năm 2027';
            const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
            let dObj = null;
            if (m) {
                dObj = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
            } else {
                const parsed = new Date(raw);
                if (!isNaN(parsed.getTime())) dObj = parsed;
            }
            if (!dObj || isNaN(dObj.getTime())) return 'Gia Lai, ngày.....tháng.....năm 2027';
            const dd = String(dObj.getDate()).padStart(2, '0');
            const monthNum = dObj.getMonth() + 1;
            const mm = monthNum <= 2 ? String(monthNum).padStart(2, '0') : String(monthNum);
            const yyyy = dObj.getFullYear();
            return `Gia Lai, ngày ${dd} tháng ${mm} năm ${yyyy}`;
        }

        /**
         * Ghi lại mốc ngày khi GV gửi ký duyệt hoặc khi đưa lịch về Nháp
         */
        function stampScheduleWorkflowDate(sc, newStatus) {
            if (!sc) return;
            const u = getCurrentUser();
            const nowIso = new Date().toISOString();
            if (newStatus === 'Chờ duyệt') {
                sc.submittedAt = nowIso;
                sc.submittedBy = u ? u.name : '';
            } else if (newStatus === 'Đã duyệt') {
                sc.approvedAt = nowIso;
                if (!sc.submittedAt) sc.submittedAt = nowIso;
            } else if (newStatus === 'Nháp') {
                sc.submittedAt = '';
                sc.approvedAt = '';
            }
        }

        /**
         * Đồng bộ toàn bộ nhãn chuẩn hóa của tab LỊCH GIẢNG (chống index.html ghi đè)
         */
        function patchScheduleStaticLabelsExt() {
            const permLabel = document.getElementById('sched-perm-label');
            if (permLabel && permLabel.textContent !== 'Chỉ GV được phân quyền mới chỉnh sửa được Lịch') {
                permLabel.textContent = 'Chỉ GV được phân quyền mới chỉnh sửa được Lịch';
            }

            const autoTitle = document.querySelector('#auto-sched-panel .panel-title');
            if (autoTitle && autoTitle.textContent !== 'KHÔNG GIAN SOẠN LỊCH GIẢNG') {
                autoTitle.textContent = 'KHÔNG GIAN SOẠN LỊCH GIẢNG';
            }

            const stAll = document.querySelector('#sched-filter-status option[value="ALL"]');
            if (stAll && stAll.textContent !== 'Trạng thái') stAll.textContent = 'Trạng thái';
            const cpAll = document.querySelector('#sched-filter-campus option[value="ALL"]');
            if (cpAll && cpAll.textContent !== 'Cơ sở') cpAll.textContent = 'Cơ sở';
            const hpAll = document.querySelector('#sched-filter-hp option[value="ALL"]');
            if (hpAll && hpAll.textContent !== 'Học phần') hpAll.textContent = 'Học phần';
            const optExt = document.querySelector('#sched-filter-hp option[value="CT_CU"]');
            if (optExt && optExt.textContent !== 'Lịch có sẵn (PDF)') optExt.textContent = 'Lịch có sẵn (PDF)';

            // Đồng bộ giá trị đang chọn trên dropdown Kiểu xem theo nút active ẩn của index.html
            const viewSel = document.getElementById('sched-view-select');
            const activeBtn = document.querySelector('#sched-view-bar .box-btn.active');
            if (viewSel && activeBtn) {
                const mode = activeBtn.getAttribute('data-sview') || 'list';
                if (viewSel.value !== mode) viewSel.value = mode;
            }
        }

        function setSchedViewFromDropdown(mode) {
            const viewSel = document.getElementById('sched-view-select');
            if (viewSel && viewSel.value !== mode) viewSel.value = mode;
            if (typeof window.setSchedView === 'function') {
                window.setSchedView(mode);
            }
            if (mode === 'list') {
                setTimeout(() => {
                    applySplitLayout();
                    fitA4PreviewExt();
                }, 40);
            }
        }

        /**
         * Tính toán tự co giãn A4 chuẩn cho cả Máy tính (split-pane) và Điện thoại
         */
        function fitA4PreviewExt() {
            const isMobile = window.innerWidth <= 768;
            const pairs = [
                ['sched-scale-outer', 'sched-scale-stage', 'sched-a4-sheet', 'btn-sched-fit', 'btn-sched-zoom'],
                ['form-scale-outer', 'form-scale-stage', 'form-a4-sheet', 'btn-form-fit', 'btn-form-zoom']
            ];
            pairs.forEach(([outerId, stageId, sheetId, btnFitId, btnZoomId]) => {
                const outer = document.getElementById(outerId);
                const stage = document.getElementById(stageId);
                const sheet = document.getElementById(sheetId);
                const btnFit = document.getElementById(btnFitId);
                const btnZoom = document.getElementById(btnZoomId);

                if (btnFit) btnFit.className = a4IsFitMode ? 'btn btn-sm btn-blue' : 'btn btn-sm';
                if (btnZoom) btnZoom.className = !a4IsFitMode ? 'btn btn-sm btn-blue' : 'btn btn-sm';
                if (!outer || !stage || !sheet) return;

                outer.classList.toggle('is-fit-mode', a4IsFitMode);
                outer.classList.toggle('is-zoom-mode', !a4IsFitMode);

                // Bỏ qua nếu khung đang ẩn (tránh tính ra clientWidth = 0)
                if (outer.clientWidth <= 20) return;

                const padX = isMobile ? 16 : 28;
                const availW = Math.max(220, outer.clientWidth - padX);

                if (a4IsFitMode) {
                    const scale = Math.min(1, availW / 794);
                    sheet.style.transformOrigin = 'top left';
                    sheet.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : 'none';
                    const rawH = Math.max(sheet.scrollHeight || 0, sheet.offsetHeight || 0, 400);
                    stage.style.width = Math.round(794 * scale) + 'px';
                    stage.style.height = Math.ceil(rawH * scale) + 'px';
                } else {
                    sheet.style.transformOrigin = 'top left';
                    sheet.style.transform = 'none';
                    stage.style.width = '794px';
                    stage.style.height = 'auto';
                }
            });
        }

        function setA4ModeExt(fit) {
            a4IsFitMode = !!fit;
            fitA4PreviewExt();
            setTimeout(fitA4PreviewExt, 35);
        }

        /**
         * Gắn huy hiệu nhận diện "🏛️ Lịch có sẵn (PDF)" và link mở PDF gốc lên thẻ Kho lịch
         */
        function patchScheduleCardsBadges() {
            updateExtPdfButtonVisibility();
            patchScheduleStaticLabelsExt();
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
                        hpBadge.textContent = '🏛️ Lịch có sẵn (PDF)';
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
            patchScheduleStaticLabelsExt();
            applySplitLayout();
    // ... existing code ...
        function openExternalPdfModal() {
            if (!canUseOldProgramPdf()) {
                showToast('Chức năng "Nhập lịch có sẵn - PDF" chỉ dành cho Trưởng Khoa, Kỹ thuật (GV13) và GV được phân quyền.');
                return;
            }

            extImportSessions = [];
            extImportAllParsed = [];
            extImportMode = 'pdf';
            const today = formatDateLocalISO(new Date());
            const coreLecturers = getCoreLecturers();
            const guests = ensureGuestStore();

            setModalWide(true);
            openModal('📄 Nhập lịch có sẵn - PDF', `
                <div style="background:#FAF5FF; border:1px solid #D8B4FE; color:#5B21B6; border-radius:8px; padding:8px 11px; font-size:12px; margin-bottom:10px;">
                    Chức năng dành cho <strong>Trưởng Khoa, Kỹ thuật (GV13) &amp; GV được phân quyền</strong>. Lịch nhập tại đây được đánh dấu <strong>🏛️ Lịch có sẵn (PDF)</strong> → <strong>tự cộng giờ giảng trực tiếp</strong> cho 13 GV cơ hữu, <strong>báo trùng chéo toàn Khoa</strong> và <strong>hiện trên Chuông thông báo 🔔</strong>.
                </div>
    // ... existing code ...
        function saveExternalSchedule() {
            if (!canUseOldProgramPdf()) {
                showToast('Chức năng này chỉ dành cho Trưởng Khoa, Kỹ thuật (GV13) và GV được phân quyền.');
                return;
            }

            const st = getState();
            const curU = getCurrentUser();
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
            const customHpTitle = (document.getElementById('ext-hp-title').value || '').trim() || 'Lịch có sẵn (PDF)';
            const room = (document.getElementById('ext-room').value || '').trim();
            const sourcePdfUrl = (document.getElementById('ext-pdf-url').value || '').trim();
            const nowIso = new Date().toISOString();
    // ... existing code ...
                fromDate: dates[0] || formatDateLocalISO(new Date()),
                toDate: dates[dates.length - 1] || dates[0] || formatDateLocalISO(new Date()),
                cnl: '',
                status: 'Đã duyệt',
                createdBy: curU ? curU.id : '',
                submittedAt: nowIso,
                approvedAt: nowIso,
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
            showToast(`✅ Đã tích hợp Lịch có sẵn - PDF (${className} — ${cleanedSessions.length} buổi) vào hệ thống, tự cộng giờ & bật thông báo!`);
        }
    // ... existing code ...
        function renderActiveScheduleEditorExt() {
            ensureScheduleEditorDOM();
            updateExtPdfButtonVisibility();
            patchScheduleStaticLabelsExt();
            applySplitLayout();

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
                const extHint = canOldPdf ? ' hoặc <strong>📄 Nhập lịch có sẵn - PDF</strong>' : '';
                const banner = document.getElementById('sched-conflict-banner');
                banner.className = 'conflict-banner clean no-print';
                banner.innerHTML = `<strong>📂 Bản vận hành chính thức (0 dữ liệu):</strong> Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} để bắt đầu.`;
                document.getElementById('sched-items-body').innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có lịch giảng nào. Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} ở phía trên.</td></tr>`;
                return;
            }

            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const editable = canEditScheduleExt(sc) && (isHead || (isExt && (u.isTech || sc.createdBy === u.id)) || sc.status !== 'Đã duyệt');
            if (dragOpts) dragOpts.style.display = editable ? 'flex' : 'none';
            if (thSel) thSel.style.display = editable ? '' : 'none';
            if (!editable) selectedSessionIdxs.clear();

            const roomSuffix = sc.room ? ` • ${sc.room}` : '';
            const hpLabel = isExt ? (sc.customHpTitle || 'Lịch có sẵn (PDF)') : `Học phần ${sc.hp}`;
            document.getElementById('active-sched-heading').textContent = `${isExt ? '🏛️ ' : ''}${sc.className} — ${hpLabel} (${campusLabel(sc.campus)}${roomSuffix})`;
            const stBadge = document.getElementById('sched-status-badge');
            stBadge.textContent = isExt ? (sc.status === 'Đã duyệt' ? 'Đã duyệt (PDF)' : sc.status) : sc.status;
            stBadge.className = 'badge ' + (sc.status === 'Đã duyệt' ? 'badge-green' : (sc.status === 'Chờ duyệt' ? 'badge-amber' : 'badge-gray'));
    // ... existing code ...
            if (isExt && banner && banner.parentNode) {
                const extBar = document.createElement('div');
                extBar.id = 'ext-sched-source-banner';
                extBar.className = 'ext-source-banner no-print';
                extBar.innerHTML = `
                    <div>
                        <strong>🏛️ Lịch có sẵn (PDF)</strong> • Đơn vị ban hành: <strong>${esc(sc.issuerUnit || 'Trường ban hành')}</strong>
                        <span style="margin-left:6px; font-size:11.5px;">(Đã tự động tính giờ cho GV cơ hữu Khoa XDĐ)</span>
                    </div>
                    <div class="toolbar">
                        ${sc.sourcePdfUrl ? `<a href="${esc(sc.sourcePdfUrl)}" target="_blank" class="btn btn-sm btn-blue" style="text-decoration:none;">📄 Mở bản PDF dấu đỏ gốc</a>` : (canOldPdf ? `<button type="button" class="btn btn-sm" onclick="openMetaModal()">🔗 Gắn Link PDF gốc</button>` : '')}
                    </div>
                `;
                banner.parentNode.insertBefore(extBar, banner);
            }
    // ... existing code ...
            const guests = ensureGuestStore();
            const coreLecturers = getCoreLecturers();

            // Phân 2 màu nhạt xen kẽ theo từng ngày (Sáng/Chiều cùng ngày chung 1 màu nền)
            let lastDateKey = null;
            let dayBandIndex = -1;

            tbody.innerHTML = sc.sessions.map((s, idx) => {
                const curDateKey = String(s.date || '');
                const isNewDay = curDateKey !== lastDateKey;
                if (isNewDay) {
                    dayBandIndex++;
                    lastDateKey = curDateKey;
                }
                const dayBandCls = (dayBandIndex % 2 === 0) ? 'day-band-tint' : 'day-band-white';
                const dayStartCls = (isNewDay && idx > 0) ? 'day-band-start' : '';

                const conflicts = checkConflictsExt(s.lecturer, s.date, s.session, sc.campus, sc.id, idx);
                const conflictHTML = conflicts.map(c =>
                    `<span class="conflict-pill lvl-${c.level}">${esc(c.text)}</span>`
                ).join('');
    // ... existing code ...
                return `
                    <tr data-sidx="${idx}" class="${dayBandCls} ${dayStartCls} ${isSel ? 'sched-row-selected' : ''}" ${dragAttrs}>
                        ${editable ? `
                            <td class="drag-cell">
    // ... existing code ...
        function openMetaModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const subDateVal = (sc.submittedAt && /^\d{4}-\d{2}-\d{2}/.test(sc.submittedAt))
                ? sc.submittedAt.slice(0, 10)
                : '';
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
                    <div class="field field-full">
                        <label>Ngày gửi ký duyệt (hiển thị "Gia Lai, ngày ... tháng ... năm ..." trên bản A4)</label>
                        <input type="date" class="input" id="meta-submitted-date" value="${esc(subDateVal)}">
                    </div>
                    ${isExt ? `
                        <div class="field">
                            <label>Đơn vị soạn / ban hành</label>
                            <input type="text" class="input" id="meta-issuer" value="${esc(sc.issuerUnit || '')}">
                        </div>
                        <div class="field">
                            <label>Tên học phần / Môn học</label>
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
            const subInput = document.getElementById('meta-submitted-date');
            if (subInput && subInput.value) {
                sc.submittedAt = subInput.value + 'T08:00:00.000Z';
            }
            sc.cnl = (document.getElementById('meta-cnl').value || '').trim();
            if (document.getElementById('meta-issuer')) sc.issuerUnit = document.getElementById('meta-issuer').value.trim();
            if (document.getElementById('meta-custom-hp')) sc.customHpTitle = document.getElementById('meta-custom-hp').value.trim();
            if (document.getElementById('meta-pdf-url')) sc.sourcePdfUrl = document.getElementById('meta-pdf-url').value.trim();
            saveState();
            closeModal();
            syncCore13AllViews();
            showToast('Đã cập nhật thông tin phiếu lịch!');
        }
    // ... existing code ...
        // =========================================================
        // 6. BẢN XEM TRƯỚC & XUẤT A4 CHUẨN MẪU PDF 2027
        // =========================================================
        function renderScheduleA4Ext() {
            const st = getState();
            const sc = getActiveSchedule();
            const sheet = document.getElementById('sched-a4-sheet');
            if (!sheet) return;

            if (!sc) {
                const extHint = canUseOldProgramPdf() ? ' hoặc <strong>📄 Nhập lịch có sẵn - PDF</strong>' : '';
                sheet.innerHTML = `
                    <div style="text-align:center; padding:90px 24px; color:#64748B; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
                        <div style="font-size:16px; font-weight:800; color:#0F172A; margin-bottom:8px;">Chưa có phiếu Lịch giảng để xem trước</div>
                        <div style="font-size:13px;">Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} để xem trước bản A4 tại đây.</div>
                    </div>
                `;
                requestAnimationFrame(fitA4PreviewExt);
                return;
            }

            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const hpInfo = HP_META[sc.hp] || { block: '', name: sc.hp, totalLessons: 48 };
            const sessions = sc.sessions || [];
            const totalSessHours = sessions.reduce((acc, s) => acc + (Number(s.hours) || 0), 0);
            const headObj = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(l => l.isHead) : null;
            const headSignName = headObj ? headObj.name : 'Trưởng khoa';
            const docDateLine = formatDocDateLine(sc);

            // Gộp cột Ngày cho các buổi cùng ngày
            const dateSpans = new Array(sessions.length).fill(1);
            for (let i = sessions.length - 1; i >= 0; i--) {
                if (i < sessions.length - 1 && sessions[i].date === sessions[i + 1].date) {
                    dateSpans[i] = dateSpans[i + 1] + 1;
                    dateSpans[i + 1] = 0;
                }
            }

            // Nhận diện khóa giảng viên để dồn ô (rowspan) thay cho chữ "Như trên"
            const getGvMergeKey = (s) => {
                if (!s) return '';
                const raw = String(s.lecturer || '').trim();
                if (!raw || /tự nghiên cứu/i.test(raw)) return '';
                const gvObj = !s.isGuest ? findCoreLecturerByName(raw) : null;
                const guestRef = !gvObj ? findGuestByName(raw) : null;
                const effUnit = s.lecturerUnit || (guestRef ? guestRef.unit : '');
                const who = gvObj ? ('CORE:' + gvObj.id) : ('EXT:' + extractPersonCoreName(raw));
                return who + '||' + String(effUnit || '').trim().toLowerCase();
            };

            const gvSpans = new Array(sessions.length).fill(1);
            for (let i = sessions.length - 1; i >= 0; i--) {
                if (i < sessions.length - 1) {
                    const kCur = getGvMergeKey(sessions[i]);
                    const kNext = getGvMergeKey(sessions[i + 1]);
                    if (kCur && kCur === kNext) {
                        gvSpans[i] = gvSpans[i + 1] + 1;
                        gvSpans[i + 1] = 0;
                    }
                }
            }

            const rowsHTML = sessions.length ? sessions.map((s, idx) => {
                let dateCell = '';
                if (dateSpans[idx] > 0) {
                    const dateTxt = idx === 0 ? fmtDateVN(s.date) : fmtShortDateVN(s.date);
                    dateCell = `<td rowspan="${dateSpans[idx]}" style="text-align:center; vertical-align:middle; white-space:nowrap;">${fmtDayWordVN(s.date)}<br>${dateTxt}</td>`;
                }

                const isSelfStudy = /tự nghiên cứu/i.test(String(s.lecturer || ''));
                let gvCellHTML = '';
                if (isSelfStudy) {
                    gvCellHTML = `<td style="vertical-align:middle;"></td>`;
                } else if (gvSpans[idx] > 0) {
                    let gvCellContent = '';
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
                    gvCellHTML = `<td rowspan="${gvSpans[idx]}" style="vertical-align:middle;">${gvCellContent}</td>`;
                }

                const sessWord = s.session === 'C' ? 'Chiều' : (s.session === 'S' ? 'Sáng' : esc(s.session));
                return `
                    <tr>
                        ${dateCell}
                        <td style="text-align:center; vertical-align:middle;">${sessWord}</td>
                        <td>${esc(s.content)}</td>
                        <td style="text-align:center; vertical-align:middle;">${s.hours ? s.hours : ''}</td>
                        ${gvCellHTML}
                    </tr>
                `;
            }).join('') : `<tr><td colspan="5" style="text-align:center; font-style:italic; padding:16px;">(Chưa có buổi giảng nào được dàn lịch)</td></tr>`;

            const hostLine = sc.host || 'Trường Chính trị tỉnh Gia Lai';
            const campusSuffix = hostLine.toLowerCase().includes('cơ sở') ? '' : ` (Cơ sở ${campusLabel(sc.campus)})`;
            const subHeadingHTML = isExt
                ? `<div><strong>${esc(sc.customHpTitle || 'Lịch có sẵn (PDF)')} (${totalSessHours} tiết)</strong></div>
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
                        <div style="font-style:italic; margin-top:6px;">${esc(docDateLine)}</div>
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
                        <div style="font-weight:700;">${isExt ? 'TỔNG HỢP LỊCH CÓ SẴN (PDF)' : 'KHOA XÂY DỰNG ĐẢNG'}</div>
                        <div style="font-weight:700;">${isExt ? 'KHOA XÂY DỰNG ĐẢNG' : 'TRƯỞNG KHOA'}</div>
                        ${sc.status === 'Đã duyệt' ? `<div style="margin:14px 0 8px; color:#8B1A1A; font-weight:700; font-size:12px;">[${isExt ? 'Đã tích hợp từ lịch PDF có sẵn' : 'Đã ký duyệt điện tử'}]</div>` : '<br><br><br>'}
                        <div style="font-weight:700;">${esc(headSignName)}</div>
                    </div>
                </div>
            `;

            requestAnimationFrame(fitA4PreviewExt);
        }
    // ... existing code ...
            wrapWithCore13('switchTab', () => {
                trimSelectToCore13('log-filter-gv', true);
                trimSelectToCore13('lec-filter-gv', false);
                trimSelectToCore13('tech-target-gv', false);
                postPatchCore13TextAndTitles();
                setTimeout(() => {
                    applySplitLayout();
                    fitA4PreviewExt();
                }, 40);
            });
            wrapWithCore13('renderFormPreview', () => {
                postPatchCore13TextAndTitles();
                requestAnimationFrame(fitA4PreviewExt);
            });
            wrapWithCore13('selectForm', () => {
                postPatchCore13TextAndTitles();
                requestAnimationFrame(fitA4PreviewExt);
            });
    // ... existing code ...
            wrapWithCore13('setScheduleStatus', postPatchCore13TextAndTitles);
            wrapWithCore13('submitPhoneLogin', postPatchCore13TextAndTitles);
            wrapWithCore13('techImpersonateUser', postPatchCore13TextAndTitles);
            wrapWithCore13('toggleTechSupportMode', postPatchCore13TextAndTitles);
            wrapWithCore13('renderScheduleList', patchScheduleCardsBadges);
            wrapWithCore13('renderSchedule', () => {
                patchScheduleCardsBadges();
                applySplitLayout();
                setTimeout(fitA4PreviewExt, 30);
            });
            wrapWithCore13('setSchedView', (mode) => {
                patchScheduleCardsBadges();
                const viewSel = document.getElementById('sched-view-select');
                const activeBtn = document.querySelector('#sched-view-bar .box-btn.active');
                if (viewSel && activeBtn) viewSel.value = activeBtn.getAttribute('data-sview') || 'list';
                setTimeout(() => {
                    applySplitLayout();
                    fitA4PreviewExt();
                }, 35);
            });
            wrapWithCore13('selectSchedule', () => {
                patchScheduleCardsBadges();
                setTimeout(() => {
                    applySplitLayout();
                    fitA4PreviewExt();
                }, 35);
            });

            // Ghi dấu ngày gửi ký duyệt khi GV bấm Trình Trưởng khoa ký hoặc đổi trạng thái lịch
            const origHandleSign = window.handleSignAction;
            if (typeof origHandleSign === 'function' && !origHandleSign.__wrappedSignV6) {
                const wrappedSign = function () {
                    const scBefore = getActiveSchedule();
                    const prevStatus = scBefore ? scBefore.status : '';
                    const res = origHandleSign.apply(this, arguments);
                    const scAfter = getActiveSchedule();
                    if (scAfter && scAfter.status !== prevStatus) {
                        stampScheduleWorkflowDate(scAfter, scAfter.status);
                        saveState();
                        renderScheduleA4Ext();
                    }
                    return res;
                };
                wrappedSign.__wrappedSignV6 = true;
                window.handleSignAction = wrappedSign;
            }

            const origSetStatus = window.setScheduleStatus;
            if (typeof origSetStatus === 'function' && !origSetStatus.__wrappedStatusV6) {
                const wrappedStatus = function (newStatus) {
                    const sc = getActiveSchedule();
                    if (sc) {
                        stampScheduleWorkflowDate(sc, newStatus);
                    }
                    const res = origSetStatus.apply(this, arguments);
                    renderScheduleA4Ext();
                    return res;
                };
                wrappedStatus.__wrappedStatusV6 = true;
                window.setScheduleStatus = wrappedStatus;
            }

            // Nâng cấp chuyển đổi Fit / 100% & tab Soạn / A4 trên điện thoại
            window.setA4Mode = setA4ModeExt;
            window.fitA4Preview = fitA4PreviewExt;

            const origMobileSched = window.setMobileSchedView;
            if (typeof origMobileSched === 'function' && !origMobileSched.__wrappedMobileA4V6) {
                const wrappedMobile = function () {
                    const res = origMobileSched.apply(this, arguments);
                    setTimeout(fitA4PreviewExt, 30);
                    setTimeout(fitA4PreviewExt, 180);
                    return res;
                };
                wrappedMobile.__wrappedMobileA4V6 = true;
                window.setMobileSchedView = wrappedMobile;
            }

            window.addEventListener('resize', function () {
                applySplitLayout();
                fitA4PreviewExt();
            });
    // ... existing code ...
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
            saveExternalSchedule,
            setSchedViewFromDropdown,
            setSplitRatioPreset,
            fitA4PreviewExt,
            setA4ModeExt
        });

        installCore13Wrappers();
        updateExtPdfButtonVisibility();
        patchScheduleStaticLabelsExt();
        applySplitLayout();
        initSplitResizerEvents();
        setTimeout(fitA4PreviewExt, 80);

        try {
            if (getState()) {
                syncCore13AllViews();
            }
        } catch (err) {
            console.warn('[addon-lichgiang.js] Lỗi khởi tạo giao diện:', err);
        }
    }
    // ... existing code ...