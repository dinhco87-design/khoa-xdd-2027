/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN TRỰC QUAN — DASHBOARD 2027 (addon-dashboard.js — v3.0)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Phong cách thiết kế: Đồng bộ nhận diện ảnh mẫu (Nền kem ngà #FAF6EE,
 * thẻ trắng bo góc tinh tế, bảng màu Teal / Amber / Coral / Purple / Gold,
 * đồ họa SVG thuần 100%, siêu nhẹ và sắc nét trên cả Máy tính & Điện thoại).
 *
 * Cách cập nhật lên GitHub Pages:
 *   1. Tải đè tệp "addon-dashboard.js" lên kho GitHub (cùng cấp index.html).
 *   2. Trong tệp index.html (gần thẻ </body>), đổi ?v=2 thành ?v=3:
 *        <script src="addon-dashboard.js?v=3"></script>
 *
 * Bố cục 4 hàng bản v3.0:
 *   - Hàng 1 (4 ô KPI có vòng tròn tiến độ mini):
 *       1. TỔNG GIỜ GIẢNG DẠY (gồm 2 trường: Giờ đứng lớp & Giờ quy đổi)
 *       2. TỔNG GIỜ NCKH
 *       3. TỔNG GIỜ NCTT
 *       4. TỔNG DỰ GIỜ, THAO GIẢNG
 *   - Hàng 2 (3 biểu đồ cân đối):
 *       1. TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)
 *       2. TỶ LỆ ĐẦU VIỆC TOÀN KHOA / CÁ NHÂN (Biểu đồ Donut kèm chú giải ngoài)
 *       3. XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) (Cột chồng + Đường xu hướng vàng)
 *   - Hàng 3 (2 khối ĐỘC LẬP chiều cao — align-items: start):
 *       1. LỊCH GIẢNG SẮP TỚI (băng trượt ngang ◀ ▶ đẩy qua xem tiếp + nút "Xem chi tiết →")
 *       2. THỐNG KÊ CHI TIẾT (TOÀN KHOA / CÁ NHÂN) (thanh đo đa sắc theo hạng mục đầu việc)
 *   - Hàng 4 (Toàn chiều rộng):
 *       SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN:
 *       Soạn Lịch giảng → Quét trùng → Ký/Phê duyệt (chỉ Lịch giảng PTK) → Xem Biểu mẫu chuẩn
 *
 * Quy tắc phân quyền & tự động ghi nhận giờ tự nhập:
 *   - Trưởng Khoa (GV01) xem tổng hợp Toàn Khoa; từng Giảng viên chỉ xem số liệu cá nhân.
 *   - Trưởng Khoa CHỈ phê duyệt Lịch giảng do Phó Trưởng khoa được phân quyền trình ký.
 *   - Toàn bộ đầu việc Tự nhập giờ cá nhân được tự động ghi nhận ngay (không cần phê duyệt).
 * =========================================================================
 */
// ... existing code ...
    let monthViewMode = 'h1';   // 'h1' (T1-T6) | 'h2' (T7-T12) | 'year' (T1-T12)
    let staffExpanded = false;  // Mặc định hiện 5 GV cho cân chiều cao, bấm mở rộng đủ 13 GV
    let staffSortMode = 'total'; // 'total' | 'id'
    let staffScopeMode = 'all';  // 'all' | 'approved' (chỉ áp dụng cho Lịch giảng; giờ tự nhập luôn được tính)
    let upcomingPage = 0;        // Trang hiện tại của băng trượt Lịch giảng sắp tới
    let upcomingTotalPages = 1;  // Tổng số trang băng trượt hiện có
    let isAutoApprovingLogs = false;
    let tooltipEl = null;

    // Văn bản phụ đề trang Tổng quan theo đúng yêu cầu
    const OVERVIEW_SUBTITLE_TEXT = 'Tự động thống kê theo Lịch giảng và tự nhập của giảng viên';
    const UPCOMING_PER_PAGE = 2; // 2 thẻ gọn đẹp mỗi lượt trượt (máy tính ngang, điện thoại dọc)

    // =========================================================================
    // 1. NẠP CSS PHONG CÁCH KEM NGÀ & BỐ CỤC 4 HÀNG (MÁY TÍNH, TABLET, MOBILE)
    // =========================================================================
// ... existing code ...
            /* -------------------------------------------------
               HÀNG 1: 4 Ô KPI KÈM VÒNG TRÒN TIẾN ĐỘ MINI
               ------------------------------------------------- */
            .d2-row-1 {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 13px;
                margin-bottom: 14px;
            }
            .d2-kpi-card {
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-radius: 14px;
                padding: 13px 14px 12px 15px;
                box-shadow: 0 3px 14px rgba(80, 55, 25, 0.055);
                cursor: pointer;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                min-width: 0;
                transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
            }
            .d2-kpi-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 8px 22px rgba(80, 55, 25, 0.1);
                border-color: #D7C7AB;
            }
            .d2-kpi-title {
                font-size: 11px;
                font-weight: 800;
                color: #334155;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                line-height: 1.3;
                margin-bottom: 8px;
                min-height: 18px;
                display: flex;
                align-items: flex-start;
            }
            .d2-kpi-mid {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .d2-kpi-nums {
                min-width: 0;
                flex: 1;
            }
            .d2-kpi-main {
                font-size: 24px;
                font-weight: 800;
                line-height: 1.1;
                letter-spacing: -0.4px;
                white-space: nowrap;
            }
            .d2-kpi-quota {
                font-size: 11.5px;
                font-weight: 600;
                color: #64748B;
                margin-top: 2px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-kpi-ring {
                width: 54px;
                height: 54px;
                flex-shrink: 0;
            }
            .d2-kpi-ring-arc {
                transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .d2-kpi-foot {
                margin-top: 9px;
                font-size: 11px;
                color: #64748B;
                line-height: 1.35;
                display: flex;
                align-items: center;
                gap: 5px;
                flex-wrap: wrap;
            }
            .d2-pill-soft {
                display: inline-block;
                padding: 1.5px 7px;
                border-radius: 999px;
                font-size: 10.5px;
                font-weight: 700;
            }
            /* 2 trường tách bạch bên trong ô TỔNG GIỜ GIẢNG DẠY */
            .d3-teaching-split {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 6px;
                width: 100%;
                margin-top: 1px;
            }
            .d3-teach-field {
                background: #FAF6EE;
                border: 1px solid #ECE2D0;
                border-radius: 8px;
                padding: 5px 8px;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 1px;
            }
            .d3-teach-lbl {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 10px;
                font-weight: 700;
                color: #475569;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d3-teach-val {
                font-size: 12.5px;
                font-weight: 800;
                color: #0F172A;
                white-space: nowrap;
            }

            /* -------------------------------------------------
               HÀNG 2: 3 BIỂU ĐỒ (TIẾN ĐỘ | DONUT | XU HƯỚNG)
               ------------------------------------------------- */
// ... existing code ...
            /* -------------------------------------------------
               HÀNG 3: 2 KHỐI ĐỘC LẬP CHIỀU CAO (LỊCH SẮP TỚI | THỐNG KÊ ĐA SẮC)
               ------------------------------------------------- */
            .d2-row-3 {
                display: grid;
                grid-template-columns: 1fr 1.18fr;
                gap: 14px;
                margin-bottom: 14px;
                align-items: start;
            }

            /* Điều khiển băng trượt ngang cho LỊCH GIẢNG SẮP TỚI */
            .d3-car-controls {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-wrap: nowrap;
            }
            .d3-car-btn {
                width: 26px;
                height: 26px;
                border-radius: 50%;
                border: 1px solid #DFD4BE;
                background: #FAF6EE;
                color: #8B1A1A;
                font-size: 11px;
                font-weight: 900;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
            }
            .d3-car-btn:hover:not(:disabled) {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
            }
            .d3-car-btn:disabled {
                opacity: 0.35;
                cursor: default;
            }
            .d3-car-page {
                font-size: 11px;
                font-weight: 800;
                color: #475569;
                min-width: 28px;
                text-align: center;
            }
            .d3-car-viewport {
                width: 100%;
                overflow: hidden;
                border-radius: 10px;
                touch-action: pan-y;
            }
            .d3-car-track {
                display: flex;
                width: 100%;
                transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
                will-change: transform;
            }
            .d3-car-slide {
                flex: 0 0 100%;
                width: 100%;
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;
                padding: 2px 1px;
            }
            .d3-car-dots {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                margin-top: 10px;
            }
            .d3-car-dot {
                width: 7px;
                height: 7px;
                border-radius: 999px;
                border: none;
                padding: 0;
                background: #DFD5C3;
                cursor: pointer;
                transition: width 0.2s ease, background 0.2s ease;
            }
            .d3-car-dot.active {
                width: 18px;
                background: #8B1A1A;
            }

            /* Thẻ rút gọn lịch giảng sắp tới (cân đối, gọn gàng, chiều cao cố định) */
            .d2-up-card {
                border-radius: 11px;
                padding: 11px 12px;
                border: 1px solid #E2E8F0;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 7px;
                cursor: pointer;
                min-width: 0;
                min-height: 116px;
                transition: transform 0.14s ease, box-shadow 0.14s ease;
            }
            .d2-up-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 5px 14px rgba(15, 23, 42, 0.08);
            }
            .d2-up-card.st-live { background: #ECFDF5; border-color: #A7F3D0; }
            .d2-up-card.st-approved { background: #EFF6FF; border-color: #BFDBFE; }
            .d2-up-card.st-pending { background: #FFFBEB; border-color: #FDE68A; }
            .d2-up-card.st-draft { background: #F8FAFC; border-color: #E2E8F0; }
            .d3-up-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            .d2-up-date {
                font-size: 11px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-up-title {
                font-size: 12.2px;
                font-weight: 700;
                color: #1E293B;
                line-height: 1.35;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }
            .d3-up-foot {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            .d2-up-gv {
                font-size: 11px;
                color: #475569;
                font-weight: 600;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                min-width: 0;
            }
            .d3-up-tag {
                font-size: 10px;
                font-weight: 700;
                color: #64748B;
                background: rgba(255, 255, 255, 0.72);
                border: 1px solid rgba(15, 23, 42, 0.08);
                padding: 1.5px 6px;
                border-radius: 5px;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d2-up-badge {
                padding: 2px 7px;
                border-radius: 6px;
                font-size: 10px;
                font-weight: 800;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d2-up-badge.st-live { background: #D1FAE5; color: #047857; }
            .d2-up-badge.st-approved { background: #DBEAFE; color: #1D4ED8; }
            .d2-up-badge.st-pending { background: #FEF3C7; color: #B45309; }
            .d2-up-badge.st-draft { background: #E2E8F0; color: #475569; }

            /* Thống kê chi tiết — Thanh đo đa sắc các hạng mục đầu việc */
            .d3-stack-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px 11px;
                padding: 6px 9px;
                margin-bottom: 10px;
                border-radius: 8px;
                background: #FAF6EE;
                border: 1px solid #EFE7D8;
                font-size: 10.5px;
                font-weight: 700;
                color: #475569;
            }
            .d3-stack-legend span {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                white-space: nowrap;
            }
            .d2-rank-list {
                display: flex;
                flex-direction: column;
                gap: 9px;
            }
            .d3-stack-row {
                padding: 6px 8px;
                border-radius: 9px;
                border: 1px solid #F3ECE0;
                background: #FFFFFF;
                cursor: pointer;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .d3-stack-row:hover {
                background: #FAF6EE;
                border-color: #DFD2BB;
            }
            .d3-stack-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 5px;
            }
            .d2-rank-name {
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                min-width: 0;
            }
            .d3-stack-metrics {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-shrink: 0;
            }
            .d3-mini-pill {
                font-size: 10px;
                font-weight: 800;
                padding: 1.5px 6px;
                border-radius: 999px;
                white-space: nowrap;
            }
            .d3-mini-pill.is-nctt {
                background: #F3EEFF;
                color: #6D28D9;
                border: 1px solid #DDD6FE;
            }
            .d3-mini-pill.is-dgtg {
                background: #FEF7E0;
                color: #8A6808;
                border: 1px solid #FDE68A;
            }
            .d2-rank-hours {
                text-align: right;
                font-size: 12px;
                font-weight: 800;
                color: #0F172A;
                min-width: 40px;
                white-space: nowrap;
            }
            .d3-stack-track {
                width: 100%;
                height: 11px;
                border-radius: 999px;
                background: #EFEAE0;
                overflow: hidden;
                display: flex;
                gap: 1.5px;
            }
            .d3-stack-seg {
                height: 100%;
                transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .d3-stack-seg:first-child { border-top-left-radius: 999px; border-bottom-left-radius: 999px; }
            .d3-stack-seg:last-child { border-top-right-radius: 999px; border-bottom-right-radius: 999px; }

            /* Thanh đo 5 màu riêng cho chế độ Cá nhân */
            .d3-pbar-row {
                padding: 6px 8px;
                border-radius: 8px;
                cursor: pointer;
                transition: background 0.14s ease;
            }
            .d3-pbar-row:hover { background: #FAF6EE; }
            .d3-pbar-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 5px;
                font-size: 12px;
            }
            .d3-pbar-lbl {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 700;
                color: #1E293B;
            }
            .d3-pbar-val {
                font-weight: 800;
                color: #0F172A;
                white-space: nowrap;
            }
            .d3-pbar-val span {
                color: #64748B;
                font-weight: 600;
                font-size: 11px;
            }
            .d3-pbar-track {
                width: 100%;
                height: 10px;
                background: #EFEAE0;
                border-radius: 999px;
                overflow: hidden;
            }
            .d3-pbar-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
            }

            .d2-rank-expand {
                margin-top: 9px;
                padding-top: 7px;
                border-top: 1px dashed #E5DCCB;
                text-align: center;
            }
            .d2-rank-expand button {
                border: none;
                background: transparent;
                color: #8B1A1A;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .d2-rank-expand button:hover { text-decoration: underline; }

            /* -------------------------------------------------
               HÀNG 4: SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN
               ------------------------------------------------- */
// ... existing code ...
            /* -------------------------------------------------
               RESPONSIVE: TABLET & ĐIỆN THOẠI
               ------------------------------------------------- */
            @media (max-width: 1180px) {
                .d2-row-1 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .d2-row-2 { grid-template-columns: 1fr 1fr; }
                .d2-row-2 > .d2-card:last-child { grid-column: 1 / -1; }
                .d2-row-3 { grid-template-columns: 1fr; align-items: start; }
                .d2-flow-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .d2-flow-arrow { display: none; }
            }

            @media (max-width: 768px) {
                #tab-overview .section-title { font-size: 19px; }
                .d2-row-1 {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 9px;
                }
                .d2-kpi-card { padding: 11px 11px 10px 12px; }
                .d2-kpi-title { min-height: auto; font-size: 10px; }
                .d2-kpi-main { font-size: 20px; }
                .d2-kpi-ring { width: 44px; height: 44px; }
                .d3-teaching-split { grid-template-columns: 1fr; gap: 4px; }

                .d2-row-2,
                .d2-row-3,
                .d2-flow-grid {
                    grid-template-columns: 1fr;
                }
                .d3-car-slide {
                    grid-template-columns: 1fr;
                }
                .d2-up-card { min-height: 98px; }
                .d2-donut-label-group { display: none; }
                .d2-donut-legend-mobile { display: grid; }
                .d2-donut-svg { max-width: 210px; }
                .d3-stack-top { flex-wrap: wrap; gap: 4px; }
            }

            @media print {
// ... existing code ...
        // Hỗ trợ nền kem ngà cho trình duyệt cũ không hỗ trợ :has()
        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) {
            scrollWrap.classList.toggle('dash-cream-bg', tab.classList.contains('active'));
        }

        // Cập nhật đúng dòng phụ đề trang Tổng quan
        const ovSub = document.getElementById('ov-subtitle');
        if (ovSub && ovSub.textContent !== OVERVIEW_SUBTITLE_TEXT) {
            ovSub.textContent = OVERVIEW_SUBTITLE_TEXT;
        }

        return true;
    }

    // =========================================================================
    // 4. ĐỌC ĐỊNH MỨC CHUẨN TỪ #ov-progress-list & GOM SỐ LIỆU THỰC TẾ
    // =========================================================================
    function isHeadOverviewScope(APP, u) {
        if (!u) return false;
        if (u.isHead || u.id === 'GV01') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(u));
    }

    /**
     * Tự động ghi nhận toàn bộ công việc Tự nhập giờ cá nhân (state.logs)
     * Trưởng Khoa không cần phê duyệt giờ tự nhập nữa — chỉ phê duyệt Lịch giảng của PTK
     */
    function autoApproveAllPersonalLogs(APP, doSave) {
        if (isAutoApprovingLogs || !APP || typeof APP.getState !== 'function') return false;
        const st = APP.getState();
        if (!st || !Array.isArray(st.logs)) return false;

        let changed = false;
        st.logs.forEach(lg => {
            if (lg && lg.status !== 'Đã duyệt') {
                lg.status = 'Đã duyệt';
                changed = true;
            }
        });

        if (changed && doSave && typeof APP.saveState === 'function') {
            isAutoApprovingLogs = true;
            try {
                APP.saveState(true);
            } finally {
                isAutoApprovingLogs = false;
            }
        }
        return changed;
    }

    /**
     * Cập nhật nhãn hiển thị ở Tab Tự nhập giờ cá nhân (không còn yêu cầu Trưởng Khoa duyệt)
     */
    function patchLogsNoApprovalUI() {
        const logsTab = document.getElementById('tab-logs');
        if (logsTab) {
            const infoBanner = Array.from(logsTab.querySelectorAll('div')).find(el =>
                el.children.length <= 2 && /không cần tự nhập tại đây/i.test(el.textContent || '')
            );
            if (infoBanner && !/không cần Trưởng Khoa phê duyệt/i.test(infoBanner.textContent || '')) {
                infoBanner.innerHTML = '<strong>Lưu ý tự động hóa:</strong> Giờ giảng trực tiếp trên lớp <strong>không cần tự nhập tại đây</strong> — hệ thống tự động cộng ngay khi Lịch giảng được Trưởng Khoa phê duyệt ban hành. <strong>Các đầu việc tự nhập cá nhân</strong> (11 hạng mục quy đổi, NCKH, NCTT, Dự giờ, Thao giảng) được <strong>tự động ghi nhận ngay</strong>, không cần Trưởng Khoa phê duyệt.';
            }
        }

        const tbody = document.getElementById('logs-table-body');
        if (!tbody) return;
        tbody.querySelectorAll('tr').forEach(tr => {
            const tds = tr.querySelectorAll('td');
            if (tds.length < 8) return;
            // Đổi nhãn trạng thái "Đã duyệt" / "Chờ duyệt" -> "Đã ghi nhận"
            const statusBadge = tds[6].querySelector('.badge');
            if (statusBadge && /đã duyệt|chờ duyệt/i.test(statusBadge.textContent || '')) {
                statusBadge.className = 'badge badge-green';
                statusBadge.textContent = 'Đã ghi nhận';
            }
            // Ẩn nút Duyệt / Hủy duyệt trên từng dòng tự nhập (chỉ giữ Sửa & Xóa)
            tds[7].querySelectorAll('button').forEach(btn => {
                const oc = btn.getAttribute('onclick') || '';
                const title = btn.getAttribute('title') || '';
                if (/toggleLogStatus|quickApproveLog/i.test(oc) || /duyệt/i.test(title)) {
                    btn.style.display = 'none';
                }
            });
        });
    }

    function readRealProgressQuotas() {
// ... existing code ...
    function buildDemoMetrics(isHeadScope, curUser) {
        const demoStaff = [
            { id: 'GV01', name: 'TS. Lê Văn Minh (Trưởng khoa)', direct: 112, convert: 28, nckh: 45, nctt: 10, dgtg: 2 },
            { id: 'GV02', name: 'ThS. GVC Hoàng Thị Yến', direct: 98, convert: 24, nckh: 40, nctt: 12, dgtg: 2 },
            { id: 'GV03', name: 'ThS. GV Nguyễn Đình Cơ', direct: 96, convert: 22, nckh: 36, nctt: 12, dgtg: 2 },
            { id: 'GV04', name: 'ThS. GVC Trương Văn Quan', direct: 92, convert: 20, nckh: 36, nctt: 10, dgtg: 2 },
            { id: 'GV05', name: 'ThS. GVC Dương Trung Kiên', direct: 88, convert: 18, nckh: 36, nctt: 10, dgtg: 2 },
            { id: 'GV06', name: 'ThS. GV Dương Thị Thùy Dung', direct: 84, convert: 16, nckh: 36, nctt: 10, dgtg: 1 },
            { id: 'GV07', name: 'ThS. GV Phan Thị Hoa', direct: 82, convert: 14, nckh: 34, nctt: 9, dgtg: 1 },
            { id: 'GV08', name: 'GV cơ hữu 08 (mẫu)', direct: 78, convert: 14, nckh: 32, nctt: 9, dgtg: 1 },
            { id: 'GV09', name: 'GV cơ hữu 09 (mẫu)', direct: 76, convert: 10, nckh: 30, nctt: 8, dgtg: 1 },
            { id: 'GV10', name: 'GV cơ hữu 10 (mẫu)', direct: 72, convert: 6, nckh: 28, nctt: 7, dgtg: 1 },
            { id: 'GV11', name: 'GV cơ hữu 11 (mẫu)', direct: 70, convert: 4, nckh: 26, nctt: 6, dgtg: 1 },
            { id: 'GV12', name: 'GV cơ hữu 12 (mẫu)', direct: 66, convert: 2, nckh: 24, nctt: 6, dgtg: 1 },
            { id: 'GV13', name: 'GV cơ hữu 13 (mẫu)', direct: 64, convert: 2, nckh: 22, nctt: 6, dgtg: 1 }
        ].map(x => ({ ...x, total: x.direct + x.convert + x.nckh }));

        const allDemoUpcoming = [
            {
                schedId: '', dateLabel: 'Thứ Ba 05/01 • Sáng', classTag: 'TCLLCT K6A • CS2',
                title: 'Bài 1: Phát triển kinh tế thị trường định hướng XHCN',
                lecturer: 'ThS. GVC Hoàng Thị Yến', state: 'live', statusLabel: 'Đang giảng'
            },
            {
                schedId: '', dateLabel: 'Thứ Tư 06/01 • Chiều', classTag: 'TCLLCT K6A • CS2',
                title: 'Bài 2: Đẩy mạnh CNH, HĐH gắn với kinh tế tri thức',
                lecturer: 'ThS. GV Nguyễn Đình Cơ', state: 'approved', statusLabel: 'Đã duyệt'
            },
            {
                schedId: '', dateLabel: 'Thứ Sáu 08/01 • Sáng', classTag: 'TCLLCT K6B • CS1',
                title: 'Bài 5: Chính sách dân tộc, tôn giáo của Đảng',
                lecturer: 'TS. Lê Văn Minh', state: 'pending', statusLabel: 'Chờ duyệt'
            },
            {
                schedId: '', dateLabel: 'Thứ Hai 11/01 • Sáng', classTag: 'TCLLCT K6A • CS2',
                title: 'Bài 3: Xây dựng tổ chức cơ sở đảng trong sạch, vững mạnh',
                lecturer: 'ThS. GVC Trương Văn Quan', state: 'approved', statusLabel: 'Đã duyệt'
            },
            {
                schedId: '', dateLabel: 'Thứ Ba 12/01 • Chiều', classTag: 'TCLLCT K6B • CS1',
                title: 'Bài 4: Công tác kiểm tra, giám sát và kỷ luật của Đảng',
                lecturer: 'ThS. GV Phan Thị Hoa', state: 'approved', statusLabel: 'Đã duyệt'
            },
            {
                schedId: '', dateLabel: 'Thứ Tư 13/01 • Sáng', classTag: 'Bồi dưỡng CB • CS2',
                title: 'Chuyên đề: Công tác dân vận trong tình hình mới',
                lecturer: 'TS. Lê Văn Minh', state: 'approved', statusLabel: 'Đã duyệt'
            },
            {
                schedId: '', dateLabel: 'Thứ Năm 14/01 • Chiều', classTag: 'TCLLCT K6A • CS2',
                title: 'Bài 6: Đổi mới phương thức lãnh đạo của Đảng',
                lecturer: 'ThS. GVC Hoàng Thị Yến', state: 'draft', statusLabel: 'Nháp'
            },
            {
                schedId: '', dateLabel: 'Thứ Sáu 15/01 • Sáng', classTag: 'TCLLCT K6B • CS1',
                title: 'Thảo luận học phần C.I — Công tác Xây dựng Đảng',
                lecturer: 'ThS. GV Nguyễn Đình Cơ', state: 'approved', statusLabel: 'Đã duyệt'
            }
        ];

        // Giả lập cá nhân cho giảng viên thường (bám sát yêu cầu phân tách quyền xem)
        if (!isHeadScope) {
            const selfName = curUser ? formatDisplayLecturer(curUser, false) : 'ThS. GV Nguyễn Đình Cơ';
            const selfUpcoming = allDemoUpcoming.slice(0, 4).map(it => ({ ...it, lecturer: selfName }));
            return {
                isDemo: true,
                isHeadScope: false,
                directHours: 96,
                directQuota: 270,
                directSessions: 24,
                convertHours: 22,
                examHours: 14,
                otherConvertHours: 8,
                nckhHours: 142,
                nckhQuota: 230,
                nckhCount: 3,
                ncttDays: 12,
                ncttQuota: 15,
                ncttTrips: 2,
                dgtgCount: 2,
                dgtgQuota: 4,
                dgCount: 1,
                tgCount: 1,
                progress4: [
                    { label: 'Giờ chuẩn Giảng dạy (Đứng lớp + Quy đổi)', done: 118, quota: 270, unit: 'giờ', pct: 43.7, color: PALETTE.teal, targetForm: 'giogiang' },
                    { label: 'Nghiên cứu khoa học (QĐ 988)', done: 142, quota: 230, unit: 'giờ', pct: 61.7, color: PALETTE.coral, targetForm: 'nckh' },
                    { label: 'Nghiên cứu thực tế (NCTT)', done: 12, quota: 15, unit: 'ngày', pct: 80.0, color: PALETTE.purple, targetForm: 'nctt' },
                    { label: 'Dự giờ & Thao giảng', done: 2, quota: 4, unit: 'lần', pct: 50.0, color: PALETTE.gold, targetForm: 'thaogiang' }
                ],
                monthly: {
                    direct:  [12, 16, 20, 14, 18, 16, 12, 16, 18, 14, 10, 6],
                    nckh:    [20, 24, 28, 22, 24, 24, 16, 20, 22, 18, 14, 8],
                    convert: [2,  4,  4,  2,  4,  6,  2,  4,  4,  2,  2,  2],
                    nctt:    [2,  2,  2,  2,  2,  2,  0,  2,  2,  0,  0,  0],
                    dgtg:    [0,  1,  0,  0,  1,  0,  0,  1,  0,  0,  0,  0]
                },
                upcoming: selfUpcoming,
                staffRows: [],
                personalRows: [
                    { label: 'Giờ đứng lớp', value: 96, quota: 270, unit: 'h', color: PALETTE.teal },
                    { label: 'Giờ quy đổi (Chấm thi / CNL)', value: 22, quota: 60, unit: 'h', color: PALETTE.amber },
                    { label: 'Nghiên cứu khoa học (NCKH)', value: 142, quota: 230, unit: 'h', color: PALETTE.coral },
                    { label: 'Nghiên cứu thực tế (NCTT)', value: 12, quota: 15, unit: ' ngày', color: PALETTE.purple },
                    { label: 'Dự giờ & Thao giảng', value: 2, quota: 4, unit: ' lần', color: PALETTE.gold }
                ],
                schedCounts: { total: 4, draft: 0, pending: 1, approved: 3, conflicts: 0 },
                pendingSchedulesCount: 1,
                avgPct: 59,
                userLabel: selfName
            };
        }

        return {
            isDemo: true,
            isHeadScope: true,
            directHours: 980,
            directQuota: 2262,
            directSessions: 128,
            convertHours: 180,
            examHours: 124,
            otherConvertHours: 56,
            nckhHours: 704,
            nckhQuota: 1220,
            nckhCount: 8,
            ncttDays: 115,
            ncttQuota: 185,
            ncttTrips: 6,
            dgtgCount: 18,
            dgtgQuota: 35,
            dgCount: 12,
            tgCount: 6,
            progress4: [
                { label: 'Giờ chuẩn Giảng dạy (Đứng lớp + Quy đổi)', done: 1160, quota: 2262, unit: 'giờ', pct: 51.3, color: PALETTE.teal, targetForm: 'giogiang' },
                { label: 'Nghiên cứu khoa học (QĐ 988)', done: 704, quota: 1220, unit: 'giờ', pct: 57.7, color: PALETTE.coral, targetForm: 'nckh' },
                { label: 'Nghiên cứu thực tế (NCTT)', done: 115, quota: 185, unit: 'ngày', pct: 62.2, color: PALETTE.purple, targetForm: 'nctt' },
                { label: 'Dự giờ & Thao giảng', done: 18, quota: 35, unit: 'lần', pct: 51.4, color: PALETTE.gold, targetForm: 'thaogiang' }
            ],
            monthly: {
                direct:  [48, 66, 92, 64, 72, 102, 54, 70, 86, 68, 52, 26],
                nckh:    [26, 32, 42, 34, 40, 50,  28, 36, 44, 38, 30, 18],
                convert: [16, 24, 24, 20, 22, 34,  14, 18, 26, 22, 16, 12],
                nctt:    [10, 16, 18, 14, 18, 20,  10, 12, 16, 14, 10, 6],
                dgtg:    [6,  8,  10, 8,  10, 12,  6,  8,  10, 8,  6,  4]
            },
            upcoming: allDemoUpcoming,
            staffRows: demoStaff,
            personalRows: [],
            schedCounts: { total: 16, draft: 2, pending: 1, approved: 13, conflicts: 0 },
            pendingSchedulesCount: 1,
            avgPct: 56,
            userLabel: curUser ? formatDisplayLecturer(curUser, true) : 'TS. Lê Văn Minh'
        };
    }

    function computeRealMetrics(APP) {
        const st = APP.getState();
        const u = APP.getCurrentUser();
        const isHeadScope = isHeadOverviewScope(APP, u);

        const coreLecturers = (st.lecturers || []).filter(l => l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        const coreById = {};
        const coreByPureName = {};
        coreLecturers.forEach(l => {
            coreById[l.id] = l;
            const pn = extractPureName(l.name);
            if (pn) coreByPureName[pn] = l;
        });

        const matchCoreGv = (name) => {
            const pn = extractPureName(name);
            return (pn && coreByPureName[pn]) ? coreByPureName[pn] : null;
        };

        const staffAgg = {};
        coreLecturers.forEach(l => {
            staffAgg[l.id] = {
                id: l.id,
                name: formatDisplayLecturer(l, true),
                direct: 0,
                convert: 0,
                nckh: 0,
                nctt: 0,
                dgtg: 0,
                total: 0
            };
        });

        const monthly = {
            direct: new Array(12).fill(0),
            nckh: new Array(12).fill(0),
            convert: new Array(12).fill(0),
            nctt: new Array(12).fill(0),
            dgtg: new Array(12).fill(0)
        };

        const schedCounts = { total: 0, draft: 0, pending: 0, approved: 0, conflicts: 0 };
        const upcomingPool = [];
        const todayISO = (typeof APP.formatDateLocalISO === 'function')
            ? APP.formatDateLocalISO(new Date())
            : new Date().toISOString().slice(0, 10);

        let directHours = 0;
        let directSessions = 0;

        // 1. Quét toàn bộ lịch giảng (Trưởng Khoa: Toàn Khoa; Giảng viên: chỉ của cá nhân mình)
        (Array.isArray(st.schedules) ? st.schedules : []).forEach(sc => {
            if (!sc) return;
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            const involvesMe = isHeadScope || sessions.some(s => {
                const gv = matchCoreGv(s && s.lecturer);
                return gv && u && gv.id === u.id;
            });

            if (involvesMe) {
                schedCounts.total++;
                if (sc.status === 'Đã duyệt') schedCounts.approved++;
                else if (sc.status === 'Chờ duyệt') schedCounts.pending++;
                else schedCounts.draft++;

                if (typeof APP.getScheduleConflictsSummary === 'function') {
                    try {
                        const sum = APP.getScheduleConflictsSummary(sc);
                        if (sum && sum.red && sum.red.length) {
                            schedCounts.conflicts += sum.red.length;
                        }
                    } catch (e) {}
                }
            }

            sessions.forEach(s => {
                if (!s) return;
                const hrs = Number(s.hours) || 0;
                const gvObj = matchCoreGv(s.lecturer);
                const isMine = !!(gvObj && u && gvObj.id === u.id);

                // Buổi giảng sắp tới (Trưởng Khoa thấy toàn Khoa, Giảng viên chỉ thấy buổi của mình)
                if (isHeadScope || isMine) {
                    const isSelf = /tự nghiên cứu/i.test(String(s.content || s.lecturer || ''));
                    if (!isSelf && s.date) {
                        const stKey = (s.date === todayISO || (sc.fromDate <= todayISO && sc.toDate >= todayISO && sc.status === 'Đã duyệt'))
                            ? 'live'
                            : (sc.status === 'Đã duyệt' ? 'approved' : (sc.status === 'Chờ duyệt' ? 'pending' : 'draft'));
                        const stLabel = stKey === 'live' ? 'Đang giảng' : (sc.status || 'Nháp');
                        const shortClass = String(sc.className || '').replace(/Trung cấp Lý luận chính trị/i, 'TCLLCT').trim();
                        const csTag = sc.campus === 'LTT' ? 'CS1' : 'CS2';
                        upcomingPool.push({
                            schedId: sc.id,
                            date: s.date,
                            sessionOrder: s.session === 'C' ? 1 : 0,
                            dateLabel: `${fmtWeekdayShortDate(s.date)} • ${s.session === 'C' ? 'Chiều' : 'Sáng'}`,
                            classTag: shortClass ? `${shortClass.slice(0, 16)} • ${csTag}` : csTag,
                            title: String(s.content || 'Nội dung bài giảng'),
                            lecturer: gvObj ? formatDisplayLecturer(gvObj, false) : (s.lecturer || '—'),
                            state: stKey,
                            statusLabel: stLabel
                        });
                    }
                }

                // Thống kê giờ chỉ tính 13 GV cơ hữu Khoa XDĐ
                if (!gvObj) return;
                if (!isHeadScope && !isMine) return;

                if (sc.status === 'Đã duyệt') {
                    directHours += hrs;
                    directSessions++;
                }
                if (staffScopeMode === 'all' || sc.status === 'Đã duyệt') {
                    staffAgg[gvObj.id].direct += hrs;
                    const mIdx = getMonthFromISO(s.date);
                    if (mIdx >= 0 && mIdx < 12) monthly.direct[mIdx] += hrs;
                }
            });
        });

        // Sắp xếp và lấy tối đa 16 buổi sắp tới để băng trượt ◀ ▶ xem tiếp mượt mà
        upcomingPool.sort((a, b) => a.date.localeCompare(b.date) || (a.sessionOrder - b.sessionOrder));
        const futureOnly = upcomingPool.filter(x => x.date >= todayISO);
        const upcoming = (futureOnly.length ? futureOnly : upcomingPool.slice(-8)).slice(0, 16);

        // 2. Quét toàn bộ nhật ký tự nhập (tự động ghi nhận ngay — KHÔNG cần phê duyệt)
        let examHours = 0, otherConvertHours = 0, nckhHours = 0, nckhCount = 0;
        let ncttDays = 0, ncttTrips = 0, dgCount = 0, tgCount = 0;

        (Array.isArray(st.logs) ? st.logs : []).forEach(lg => {
            if (!lg || !coreById[lg.gvId]) return;
            const isMine = !!(u && lg.gvId === u.id);
            if (!isHeadScope && !isMine) return;

            const hrs = getLogHours(lg);
            const mIdx = getMonthFromISO(lg.date || lg.fromDate);

            if (EXAM_GROUPS.has(lg.group)) {
                examHours += hrs;
                staffAgg[lg.gvId].convert += hrs;
                if (mIdx >= 0 && mIdx < 12) monthly.convert[mIdx] += hrs;
            } else if (OTHER_CONVERT_GROUPS.has(lg.group)) {
                otherConvertHours += hrs;
                staffAgg[lg.gvId].convert += hrs;
                if (mIdx >= 0 && mIdx < 12) monthly.convert[mIdx] += hrs;
            } else if (lg.group === 'NCKH') {
                nckhHours += hrs;
                nckhCount++;
                staffAgg[lg.gvId].nckh += hrs;
                if (mIdx >= 0 && mIdx < 12) monthly.nckh[mIdx] += hrs;
            } else if (lg.group === 'NCTT') {
                const days = getNcttDays(lg);
                ncttDays += days;
                ncttTrips++;
                staffAgg[lg.gvId].nctt += days;
                if (mIdx >= 0 && mIdx < 12) monthly.nctt[mIdx] += days;
            } else if (lg.group === 'Dự giờ') {
                dgCount++;
                staffAgg[lg.gvId].dgtg += 1;
                if (mIdx >= 0 && mIdx < 12) monthly.dgtg[mIdx] += 1;
            } else if (lg.group === 'Thao giảng') {
                tgCount++;
                staffAgg[lg.gvId].dgtg += 1;
                if (mIdx >= 0 && mIdx < 12) monthly.dgtg[mIdx] += 1;
            }
        });

        // 3. Đọc định mức gốc từ #ov-progress-list để đảm bảo 100% chuẩn theo thiết lập Nhân sự
        const q = readRealProgressQuotas();
        const gdQuotaTotal = Math.max(1, q[0].quota);
        const nckhQuota = Math.max(1, q[1].quota);
        const ncttQuota = Math.max(1, q[2].quota);
        const dgtgQuota = Math.max(1, q[3].quota);

        const convertHours = Math.round((examHours + otherConvertHours) * 10) / 10;
        directHours = Math.round(directHours * 10) / 10;
        const totalTeachingHours = Math.round((directHours + convertHours) * 10) / 10;
        nckhHours = Math.round(nckhHours * 10) / 10;
        const dgtgCount = dgCount + tgCount;

        const progress4 = [
            {
                label: 'Giờ chuẩn Giảng dạy (Đứng lớp + Quy đổi)',
                done: totalTeachingHours,
                quota: gdQuotaTotal,
                unit: 'giờ',
                pct: Math.round((totalTeachingHours / gdQuotaTotal) * 1000) / 10,
                color: PALETTE.teal,
                targetForm: 'giogiang'
            },
            {
                label: 'Nghiên cứu khoa học (QĐ 988)',
                done: nckhHours,
                quota: nckhQuota,
                unit: 'giờ',
                pct: Math.round((nckhHours / nckhQuota) * 1000) / 10,
                color: PALETTE.coral,
                targetForm: 'nckh'
            },
            {
                label: 'Nghiên cứu thực tế (NCTT)',
                done: ncttDays,
                quota: ncttQuota,
                unit: 'ngày',
                pct: Math.round((ncttDays / ncttQuota) * 1000) / 10,
                color: PALETTE.purple,
                targetForm: 'nctt'
            },
            {
                label: 'Dự giờ & Thao giảng',
                done: dgtgCount,
                quota: dgtgQuota,
                unit: 'lần',
                pct: Math.round((dgtgCount / dgtgQuota) * 1000) / 10,
                color: PALETTE.gold,
                targetForm: 'thaogiang'
            }
        ];

        const staffRows = Object.values(staffAgg).map(r => ({
            ...r,
            direct: Math.round(r.direct * 10) / 10,
            convert: Math.round(r.convert * 10) / 10,
            nckh: Math.round(r.nckh * 10) / 10,
            total: Math.round((r.direct + r.convert + r.nckh) * 10) / 10
        }));

        if (staffSortMode === 'id') {
            staffRows.sort((a, b) => a.id.localeCompare(b.id));
        } else {
            staffRows.sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
        }

        const avgPct = Math.round(progress4.reduce((s, p) => s + Math.min(100, Number(p.pct) || 0), 0) / 4);

        return {
            isDemo: false,
            isHeadScope,
            directHours,
            directQuota: gdQuotaTotal,
            directSessions,
            convertHours,
            examHours: Math.round(examHours * 10) / 10,
            otherConvertHours: Math.round(otherConvertHours * 10) / 10,
            nckhHours,
            nckhQuota,
            nckhCount,
            ncttDays,
            ncttQuota,
            ncttTrips,
            dgtgCount,
            dgtgQuota,
            dgCount,
            tgCount,
            progress4,
            monthly,
            upcoming,
            staffRows,
            personalRows: [
                { label: 'Giờ đứng lớp', value: directHours, quota: gdQuotaTotal, unit: 'h', color: PALETTE.teal },
                { label: 'Giờ quy đổi (Chấm thi / CNL)', value: convertHours, quota: Math.max(20, Math.round(gdQuotaTotal * 0.25)), unit: 'h', color: PALETTE.amber },
                { label: 'Nghiên cứu khoa học (NCKH)', value: nckhHours, quota: nckhQuota, unit: 'h', color: PALETTE.coral },
                { label: 'Nghiên cứu thực tế (NCTT)', value: ncttDays, quota: ncttQuota, unit: ' ngày', color: PALETTE.purple },
                { label: 'Dự giờ & Thao giảng', value: dgtgCount, quota: dgtgQuota, unit: ' lần', color: PALETTE.gold }
            ],
            schedCounts,
            pendingSchedulesCount: schedCounts.pending,
            avgPct,
            userLabel: u ? formatDisplayLecturer(u, true) : ''
        };
    }

    // =========================================================================
    // 5. DỰNG SVG TỪNG THÀNH PHẦN (HÀNG 1 → HÀNG 4)
    // =========================================================================
// ... existing code ...
    /**
     * HÀNG 1: 4 Ô KPI (Gộp Giờ đứng lớp & Giờ quy đổi vào TỔNG GIỜ GIẢNG DẠY)
     */
    function renderRow1HTML(m, esc) {
        const totalTeachingHrs = Math.round((m.directHours + m.convertHours) * 10) / 10;
        const teachingPct = m.directQuota > 0 ? Math.round((totalTeachingHrs / m.directQuota) * 1000) / 10 : 0;
        const nckhPct = m.nckhQuota > 0 ? Math.round((m.nckhHours / m.nckhQuota) * 1000) / 10 : 0;
        const ncttPct = m.ncttQuota > 0 ? Math.round((m.ncttDays / m.ncttQuota) * 1000) / 10 : 0;
        const dgtgPct = m.dgtgQuota > 0 ? Math.round((m.dgtgCount / m.dgtgQuota) * 1000) / 10 : 0;

        const cards = [
            {
                title: 'TỔNG GIỜ GIẢNG DẠY',
                value: `${fmtNum(totalTeachingHrs, 1)}h`,
                quota: `/ ${fmtNum(m.directQuota, 0)}h`,
                pct: teachingPct,
                color: PALETTE.teal,
                foot: `
                    <div class="d3-teaching-split">
                        <div class="d3-teach-field">
                            <span class="d3-teach-lbl"><i class="d2-dot" style="background:${PALETTE.teal}; width:7px; height:7px;"></i>Giờ đứng lớp</span>
                            <span class="d3-teach-val" style="color:${PALETTE.teal};">${fmtNum(m.directHours, 1)}h</span>
                        </div>
                        <div class="d3-teach-field">
                            <span class="d3-teach-lbl"><i class="d2-dot" style="background:${PALETTE.amber}; width:7px; height:7px;"></i>Giờ quy đổi</span>
                            <span class="d3-teach-val" style="color:#B45309;">${fmtNum(m.convertHours, 1)}h</span>
                        </div>
                    </div>
                `,
                tip: `<strong>TỔNG GIỜ GIẢNG DẠY</strong><br>• Giờ đứng lớp (lịch đã duyệt): <strong>${fmtNum(m.directHours, 1)}h</strong> (${m.directSessions} buổi)<br>• Giờ quy đổi (tự nhập ghi nhận ngay): <strong>${fmtNum(m.convertHours, 1)}h</strong> (Chấm thi: ${fmtNum(m.examHours, 1)}h • Khác: ${fmtNum(m.otherConvertHours, 1)}h)<br>Bấm để mở Lịch giảng`,
                click: `switchTab('schedule')`
            },
            {
                title: 'TỔNG GIỜ NCKH',
                value: `${fmtNum(m.nckhHours, 1)}h`,
                quota: `/ ${fmtNum(m.nckhQuota, 0)}h`,
                pct: nckhPct,
                color: PALETTE.coral,
                foot: `<span class="d2-pill-soft" style="background:#FFF1EE; color:#C2410C;">${m.nckhCount} đề tài, bài viết ghi nhận</span>`,
                tip: `<strong>TỔNG GIỜ NCKH (QĐ 988)</strong><br>Thực hiện: <strong>${fmtNum(m.nckhHours, 1)}h</strong> / ${fmtNum(m.nckhQuota, 1)}h<br>Tự động ghi nhận ngay khi giảng viên nhập<br>Bấm để mở Biểu mẫu NCKH`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nckh');`
            },
            {
                title: 'TỔNG GIỜ NCTT',
                value: `${fmtNum(m.ncttDays, 0)} ngày`,
                quota: `/ ${fmtNum(m.ncttQuota, 0)} ngày`,
                pct: ncttPct,
                color: PALETTE.purple,
                foot: `<span class="d2-pill-soft" style="background:#F3EEFF; color:#6D28D9;">${m.ncttTrips} đợt thực tế cơ sở</span>`,
                tip: `<strong>NGHIÊN CỨU THỰC TẾ (NCTT)</strong><br>Thực hiện: <strong>${fmtNum(m.ncttDays, 0)}</strong> / ${fmtNum(m.ncttQuota, 0)} ngày<br>Tự động ghi nhận ngay khi giảng viên nhập<br>Bấm để mở Biểu mẫu NCTT`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nctt');`
            },
            {
                title: 'TỔNG DỰ GIỜ, THAO GIẢNG',
                value: `${fmtNum(m.dgtgCount, 0)}`,
                quota: `/ ${fmtNum(m.dgtgQuota, 0)} lần`,
                pct: dgtgPct,
                color: PALETTE.gold,
                foot: `<span class="d2-pill-soft" style="background:#FEF7E0; color:#8A6808;">DG: ${m.dgCount} • TG: ${m.tgCount}</span>`,
                tip: `<strong>TỔNG DỰ GIỜ & THAO GIẢNG</strong><br>Dự giờ: <strong>${m.dgCount} lần</strong> • Thao giảng: <strong>${m.tgCount} lần</strong><br>Định mức: ${fmtNum(m.dgtgQuota, 0)} lần<br>Bấm để mở Biểu mẫu DG/TG`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('thaogiang');`
            }
        ];

        return `
            <div class="d2-row-1">
                ${cards.map(c => `
                    <div class="d2-kpi-card" data-tip="${esc(c.tip)}" onclick="${c.click}">
                        <div class="d2-kpi-title">${esc(c.title)}</div>
                        <div class="d2-kpi-mid">
                            <div class="d2-kpi-nums">
                                <div class="d2-kpi-main" style="color:${c.color};">${esc(c.value)}</div>
                                <div class="d2-kpi-quota">${esc(c.quota)}</div>
                            </div>
                            ${renderMiniRingSVG(c.pct, c.color)}
                        </div>
                        <div class="d2-kpi-foot">${c.foot}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    /**
     * HÀNG 2.1: TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)
     */
// ... existing code ...
    function renderDonutCardHTML(m, esc) {
        const titleTxt = m.isHeadScope ? 'TỶ LỆ ĐẦU VIỆC TOÀN KHOA' : 'TỶ LỆ ĐẦU VIỆC CÁ NHÂN';
        const totalStdHours = Math.round((m.directHours + m.convertHours + m.nckhHours) * 10) / 10;

        // Gom 5 nhóm đầu việc (NCTT/DGTG hiển thị đúng đơn vị gốc trong chú giải và tooltip)
        const rawSlices = [
            { key: 'direct', label: 'Giờ đứng lớp', val: m.directHours, unitLabel: `${fmtNum(m.directHours, 1)}h`, color: PALETTE.teal },
            { key: 'nckh', label: 'NCKH', val: m.nckhHours, unitLabel: `${fmtNum(m.nckhHours, 1)}h`, color: PALETTE.coral },
            { key: 'convert', label: 'Giờ quy đổi', val: m.convertHours, unitLabel: `${fmtNum(m.convertHours, 1)}h`, color: PALETTE.amber },
            { key: 'nctt', label: 'NCTT', val: m.ncttDays, unitLabel: `${fmtNum(m.ncttDays, 0)} ngày`, color: PALETTE.purple },
            { key: 'dgtg', label: 'Dự giờ & TG', val: m.dgtgCount, unitLabel: `${fmtNum(m.dgtgCount, 0)} lần`, color: PALETTE.gold }
        ];
// ... existing code ...
            const tip = `<strong>Tháng ${mIdx + 1}/2027</strong><br>Giờ đứng lớp: <strong>${fmtNum(dH, 1)}h</strong><br>NCKH: <strong>${fmtNum(nH, 1)}h</strong><br>Giờ quy đổi: <strong>${fmtNum(cH, 1)}h</strong><br>Tổng giờ chuẩn: <strong>${fmtNum(pureHrs, 1)}h</strong>${nt ? `<br>NCTT: ${fmtNum(nt, 0)} ngày` : ''}${dg ? `<br>DG/TG: ${fmtNum(dg, 0)} lần` : ''}`;
// ... existing code ...
                    <div class="d2-trend-legend">
                        <span><i class="d2-dot" style="background:${PALETTE.teal};"></i>Đứng lớp</span>
                        <span><i class="d2-dot" style="background:${PALETTE.coral};"></i>NCKH</span>
                        <span><i class="d2-dot" style="background:${PALETTE.amber};"></i>Quy đổi</span>
                        <span><i class="d2-dot" style="background:${PALETTE.purple};"></i>NCTT</span>
                        <span><i class="d2-dot" style="background:${PALETTE.gold};"></i>DG/TG</span>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 3.1: LỊCH GIẢNG SẮP TỚI — Băng trượt ngang có nút bấm (◀ ▶) đẩy qua xem tiếp
     */
    function renderUpcomingCardHTML(m, esc) {
        const list = m.upcoming || [];
        const totalPages = Math.max(1, Math.ceil(list.length / UPCOMING_PER_PAGE));
        upcomingTotalPages = totalPages;
        if (upcomingPage >= totalPages) upcomingPage = totalPages - 1;
        if (upcomingPage < 0) upcomingPage = 0;

        let bodyHTML = '';
        if (!list.length) {
            bodyHTML = `<div class="d2-empty">
                <div style="font-size:20px;">📅</div>
                <div>Chưa có lịch giảng sắp tới.</div>
                <div style="font-size:11px;">Vào <strong>LỊCH GIẢNG</strong> để tạo hoặc xem lịch đã ban hành.</div>
            </div>`;
        } else {
            const slides = [];
            for (let p = 0; p < totalPages; p++) {
                const chunk = list.slice(p * UPCOMING_PER_PAGE, (p + 1) * UPCOMING_PER_PAGE);
                slides.push(`
                    <div class="d3-car-slide">
                        ${chunk.map(u => {
                            const cls = `st-${u.state}`;
                            const click = u.schedId
                                ? `if(typeof selectSchedule==='function') selectSchedule('${esc(u.schedId)}'); switchTab('schedule');`
                                : `switchTab('schedule');`;
                            return `
                                <div class="d2-up-card ${cls}" data-tip="${esc(u.dateLabel)}${u.classTag ? ' • ' + esc(u.classTag) : ''}<br><strong>${esc(u.title)}</strong><br>${esc(u.lecturer)}" onclick="${click}">
                                    <div class="d3-up-top">
                                        <span class="d2-up-date">${esc(u.dateLabel)}</span>
                                        <span class="d2-up-badge ${cls}">${esc(u.statusLabel)}</span>
                                    </div>
                                    <div class="d2-up-title">${esc(u.title)}</div>
                                    <div class="d3-up-foot">
                                        <span class="d2-up-gv">• ${esc(u.lecturer)}</span>
                                        ${u.classTag ? `<span class="d3-up-tag">${esc(u.classTag)}</span>` : ''}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `);
            }

            const dotsHTML = totalPages > 1
                ? `<div class="d3-car-dots" id="d3-up-dots">
                    ${Array.from({ length: totalPages }).map((_, i) =>
                        `<button type="button" class="d3-car-dot ${i === upcomingPage ? 'active' : ''}" title="Trang ${i + 1}" onclick="dashUpcomingGo(${i})"></button>`
                    ).join('')}
                </div>`
                : '';

            bodyHTML = `
                <div class="d3-car-viewport" id="d3-up-viewport">
                    <div class="d3-car-track" id="d3-up-track" style="transform:translateX(-${upcomingPage * 100}%);">
                        ${slides.join('')}
                    </div>
                </div>
                ${dotsHTML}
            `;
        }

        const navHTML = totalPages > 1
            ? `<div class="d3-car-controls">
                <button type="button" class="d3-car-btn" id="d3-up-prev" ${upcomingPage === 0 ? 'disabled' : ''} title="Lịch trước" onclick="dashUpcomingMove(-1)">◀</button>
                <span class="d3-car-page" id="d3-up-page">${upcomingPage + 1}/${totalPages}</span>
                <button type="button" class="d3-car-btn" id="d3-up-next" ${upcomingPage >= totalPages - 1 ? 'disabled' : ''} title="Xem tiếp lịch sau" onclick="dashUpcomingMove(1)">▶</button>
            </div>`
            : '';

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">LỊCH GIẢNG SẮP TỚI ${list.length ? `<span class="d2-pill-soft" style="background:#F4EFE6; color:#475569; margin-left:4px;">${list.length}</span>` : ''}</div>
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        ${navHTML}
                        <button type="button" class="d2-card-link" onclick="switchTab('schedule')">Xem chi tiết →</button>
                    </div>
                </div>
                ${bodyHTML}
            </div>
        `;
    }

    /**
     * HÀNG 3.2: THỐNG KÊ CHI TIẾT — Thanh đo đa sắc các hạng mục đầu việc
     * (Trưởng Khoa: Toàn Khoa 13 GV; Giảng viên: Chỉ số liệu cá nhân)
     */
    function renderRankingCardHTML(m, esc) {
        if (!m.isHeadScope) {
            return `
                <div class="d2-card">
                    <div class="d2-card-head">
                        <div class="d2-card-title">THỐNG KÊ CHI TIẾT (CÁ NHÂN)</div>
                        <button type="button" class="d2-card-link" onclick="switchTab('forms')">Số liệu A4</button>
                    </div>
                    <div class="d2-rank-list">
                        ${m.personalRows.map(r => {
                            const quota = Math.max(0.1, Number(r.quota) || 1);
                            const pct = Math.max(0, Math.min(100, (r.value / quota) * 100));
                            const tip = `<strong>${esc(r.label)}</strong><br>Đã đạt: <strong>${fmtNum(r.value, 1)}${esc(r.unit)}</strong> / ${fmtNum(quota, 0)}${esc(r.unit)} (${fmtNum(pct, 1)}%)`;
                            return `
                                <div class="d3-pbar-row" data-tip="${esc(tip)}" onclick="switchTab('logs')">
                                    <div class="d3-pbar-top">
                                        <span class="d3-pbar-lbl"><i class="d2-dot" style="background:${r.color};"></i>${esc(r.label)}</span>
                                        <span class="d3-pbar-val">${fmtNum(r.value, 1)}${esc(r.unit)} <span>/ ${fmtNum(quota, 0)}${esc(r.unit)} (${fmtNum(pct, 0)}%)</span></span>
                                    </div>
                                    <div class="d3-pbar-track">
                                        <div class="d3-pbar-fill" style="width:${pct.toFixed(1)}%; background:${r.color};"></div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }

        const list = staffExpanded ? m.staffRows : m.staffRows.slice(0, 5);
        const maxHrs = Math.max(10, ...m.staffRows.map(r => r.total));

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">THỐNG KÊ CHI TIẾT (TOÀN KHOA)</div>
                    <div class="d2-seg" title="Giờ tự nhập luôn được ghi nhận ngay; bộ lọc này chỉ áp dụng cho Lịch giảng">
                        <button type="button" class="d2-seg-btn ${staffScopeMode === 'all' ? 'active' : ''}" onclick="dashSetStaffScope('all')">Tất cả</button>
                        <button type="button" class="d2-seg-btn ${staffScopeMode === 'approved' ? 'active' : ''}" onclick="dashSetStaffScope('approved')">Lịch đã duyệt</button>
                    </div>
                </div>
                <div class="d3-stack-legend">
                    <span><i class="d2-dot" style="background:${PALETTE.teal};"></i>Giờ đứng lớp</span>
                    <span><i class="d2-dot" style="background:${PALETTE.amber};"></i>Giờ quy đổi</span>
                    <span><i class="d2-dot" style="background:${PALETTE.coral};"></i>NCKH</span>
                    <span><i class="d2-dot" style="background:${PALETTE.purple};"></i>NCTT (ngày)</span>
                    <span><i class="d2-dot" style="background:${PALETTE.gold};"></i>DG/TG (lần)</span>
                </div>
                <div class="d2-rank-list">
                    ${list.map(r => {
                        const wDirect = (r.direct / maxHrs) * 100;
                        const wConvert = (r.convert / maxHrs) * 100;
                        const wNckh = (r.nckh / maxHrs) * 100;
                        const tip = `<strong>${esc(r.name)}</strong><br>🟦 Giờ đứng lớp: <strong>${fmtNum(r.direct, 1)}h</strong><br>🟨 Giờ quy đổi: <strong>${fmtNum(r.convert, 1)}h</strong><br>🟧 NCKH: <strong>${fmtNum(r.nckh, 1)}h</strong><br>🟪 NCTT: <strong>${fmtNum(r.nctt, 0)} ngày</strong><br>🏅 Dự giờ &amp; TG: <strong>${fmtNum(r.dgtg, 0)} lần</strong><br><em>Tổng giờ chuẩn: ${fmtNum(r.total, 1)}h</em>`;
                        return `
                            <div class="d3-stack-row" data-tip="${esc(tip)}" onclick="switchTab('staff')">
                                <div class="d3-stack-top">
                                    <div class="d2-rank-name">${esc(r.name)}</div>
                                    <div class="d3-stack-metrics">
                                        <span class="d3-mini-pill is-nctt" title="NCTT">${fmtNum(r.nctt, 0)}n</span>
                                        <span class="d3-mini-pill is-dgtg" title="Dự giờ & Thao giảng">${fmtNum(r.dgtg, 0)}l</span>
                                        <span class="d2-rank-hours">${fmtNum(r.total, 0)}h</span>
                                    </div>
                                </div>
                                <div class="d3-stack-track">
                                    ${wDirect > 0 ? `<div class="d3-stack-seg" style="width:${wDirect.toFixed(2)}%; background:${PALETTE.teal};"></div>` : ''}
                                    ${wConvert > 0 ? `<div class="d3-stack-seg" style="width:${wConvert.toFixed(2)}%; background:${PALETTE.amber};"></div>` : ''}
                                    ${wNckh > 0 ? `<div class="d3-stack-seg" style="width:${wNckh.toFixed(2)}%; background:${PALETTE.coral};"></div>` : ''}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
                ${m.staffRows.length > 5 ? `
                    <div class="d2-rank-expand">
                        <button type="button" onclick="dashToggleStaffExpand()">
                            ${staffExpanded ? '▲ Thu gọn (hiện 5 GV đầu)' : `▼ Xem đủ ${m.staffRows.length} giảng viên cơ hữu`}
                        </button>
                    </div>
                ` : ''}
            </div>
        `;
    }

    /**
     * HÀNG 4: SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN (4 bước chuẩn theo yêu cầu)
     * Chỉ phê duyệt Lịch giảng của Phó Trưởng khoa; giờ tự nhập ghi nhận tự động
     */
    function renderRow4WorkflowHTML(m, esc) {
        const conflictCnt = m.schedCounts.conflicts;
        const pendSchedCnt = m.pendingSchedulesCount;

        return `
            <div class="d2-card">
                <div class="d2-card-head" style="margin-bottom:10px;">
                    <div class="d2-card-title">SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN</div>
                    <span style="font-size:11px; color:#64748B;">Chạm từng bước để chuyển nhanh tới phân hệ</span>
                </div>
                <div class="d2-flow-grid">
                    <button type="button" class="d2-step" onclick="switchTab('schedule')">
                        <span class="d2-step-num">1</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Soạn Lịch giảng</div>
                            <div class="d2-step-sub">${m.schedCounts.total} lịch trong kho • ${m.schedCounts.draft} bản nháp</div>
                        </div>
                        <span class="d2-step-pill">${m.schedCounts.total}</span>
                    </button>

                    <div class="d2-flow-arrow">›</div>

                    <button type="button" class="d2-step ${conflictCnt > 0 ? 's-warn' : 's-teal'}" onclick="switchTab('schedule'); if(typeof setSchedView==='function') setSchedView('week');">
                        <span class="d2-step-num">2</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Quét trùng</div>
                            <div class="d2-step-sub">${conflictCnt > 0 ? 'Có buổi trùng cần đổi ĐG2/DP' : 'Không trùng lịch 2 cơ sở'}</div>
                        </div>
                        <span class="d2-step-pill ${conflictCnt > 0 ? 'hot' : 'ok'}">${conflictCnt > 0 ? conflictCnt + ' trùng' : 'An toàn'}</span>
                    </button>

                    <div class="d2-flow-arrow">›</div>

                    <button type="button" class="d2-step ${pendSchedCnt > 0 ? 's-amber' : 's-green'}" onclick="if(typeof toggleHeadNotif==='function') toggleHeadNotif(event);">
                        <span class="d2-step-num">3</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Ký/Phê duyệt</div>
                            <div class="d2-step-sub">${pendSchedCnt} lịch PTK trình ký • Tự nhập ghi nhận ngay</div>
                        </div>
                        <span class="d2-step-pill ${pendSchedCnt > 0 ? 'amber' : 'ok'}">${pendSchedCnt > 0 ? pendSchedCnt + ' lịch chờ' : 'Xong'}</span>
                    </button>

                    <div class="d2-flow-arrow">›</div>

                    <button type="button" class="d2-step s-green" onclick="switchTab('forms')">
                        <span class="d2-step-num">4</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Xem Biểu mẫu chuẩn</div>
                            <div class="d2-step-sub">4 mẫu A4 tự động (Word / PDF)</div>
                        </div>
                        <span class="d2-step-pill ok">${m.avgPct}%</span>
                    </button>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 6. KẾT NỐI TƯƠNG TÁC (TOOLTIP, DONUT & VUỐT TRƯỢT LỊCH GIẢNG SẮP TỚI)
    // =========================================================================
    function applyUpcomingCarouselTransform() {
        const track = document.getElementById('d3-up-track');
        if (track) track.style.transform = `translateX(-${upcomingPage * 100}%)`;
        const pageLbl = document.getElementById('d3-up-page');
        if (pageLbl) pageLbl.textContent = `${upcomingPage + 1}/${upcomingTotalPages}`;
        const prevBtn = document.getElementById('d3-up-prev');
        const nextBtn = document.getElementById('d3-up-next');
        if (prevBtn) prevBtn.disabled = upcomingPage <= 0;
        if (nextBtn) nextBtn.disabled = upcomingPage >= upcomingTotalPages - 1;
        document.querySelectorAll('#d3-up-dots .d3-car-dot').forEach((dot, i) => {
            dot.classList.toggle('active', i === upcomingPage);
        });
    }

    function dashUpcomingMove(delta) {
        const next = Math.max(0, Math.min(upcomingTotalPages - 1, upcomingPage + delta));
        if (next === upcomingPage) return;
        upcomingPage = next;
        applyUpcomingCarouselTransform();
    }

    function dashUpcomingGo(pageIdx) {
        const next = Math.max(0, Math.min(upcomingTotalPages - 1, Number(pageIdx) || 0));
        upcomingPage = next;
        applyUpcomingCarouselTransform();
    }

    function bindUpcomingSwipe() {
        const vp = document.getElementById('d3-up-viewport');
        if (!vp || vp.__swipeBound) return;
        vp.__swipeBound = true;
        let startX = 0;
        vp.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches[0]) startX = e.touches[0].clientX;
        }, { passive: true });
        vp.addEventListener('touchend', (e) => {
            if (!e.changedTouches || !e.changedTouches[0]) return;
            const dx = e.changedTouches[0].clientX - startX;
            if (Math.abs(dx) > 42) {
                dashUpcomingMove(dx < 0 ? 1 : -1);
            }
        }, { passive: true });
    }

    function bindInteractions() {
// ... existing code ...
            el.addEventListener('mouseleave', () => {
                if (cVal && cLbl) {
                    cVal.textContent = defVal;
                    cLbl.textContent = defLbl;
                }
            });
        });

        bindUpcomingSwipe();
    }

    // =========================================================================
    // 7. VẼ TOÀN BỘ 4 HÀNG DASHBOARD & CÁC HÀM ĐIỀU KHIỂN
    // =========================================================================
    function renderDashboard() {
        const APP = window.KHOA_APP;
        if (!APP || !APP.getState() || isRendering) return;
        if (!ensureDashboardDOM()) return;

        isRendering = true;
        try {
            // Đảm bảo mọi đầu việc tự nhập cá nhân luôn được ghi nhận tự động
            autoApproveAllPersonalLogs(APP, false);
            patchLogsNoApprovalUI();

            const esc = APP.esc;
            const curUser = APP.getCurrentUser();
            const isHeadScope = isHeadOverviewScope(APP, curUser);

            // Luôn giữ đúng câu phụ đề người dùng chốt
            const ovSub = document.getElementById('ov-subtitle');
            if (ovSub && ovSub.textContent !== OVERVIEW_SUBTITLE_TEXT) {
                ovSub.textContent = OVERVIEW_SUBTITLE_TEXT;
            }

            // Đồng bộ nút & dải cảnh báo Xem thử mẫu
            const btnDemo = document.getElementById('btn-dash-demo-toggle');
            const demoBanner = document.getElementById('dash-demo-banner');
            if (btnDemo) {
                btnDemo.textContent = isDemoMode ? '📊 Số liệu thật' : '👁️ Xem thử mẫu';
                btnDemo.className = isDemoMode ? 'btn btn-green' : 'btn btn-amber';
            }
            if (demoBanner) demoBanner.classList.toggle('show', isDemoMode);

            const m = isDemoMode ? buildDemoMetrics(isHeadScope, curUser) : computeRealMetrics(APP);

            const root = document.getElementById('dash-visual-root');
            if (!root) return;

            root.innerHTML = `
                ${renderRow1HTML(m, esc)}
                <div class="d2-row-2">
                    ${renderProgress4CardHTML(m, esc)}
                    ${renderDonutCardHTML(m, esc)}
                    ${renderMonthlyTrendCardHTML(m, esc)}
                </div>
                <div class="d2-row-3">
                    ${renderUpcomingCardHTML(m, esc)}
                    ${renderRankingCardHTML(m, esc)}
                </div>
                ${renderRow4WorkflowHTML(m, esc)}
            `;

            bindInteractions();
        } catch (err) {
            console.warn('[addon-dashboard.js v3] Lỗi hiển thị:', err);
        } finally {
            isRendering = false;
        }
    }

    function scheduleRender(delay) {
        clearTimeout(renderDebounce);
        renderDebounce = setTimeout(renderDashboard, delay !== undefined ? delay : 55);
    }

    function dashToggleDemo() {
        isDemoMode = !isDemoMode;
        upcomingPage = 0;
        hideTooltip();
        renderDashboard();
        const APP = window.KHOA_APP;
        if (APP && APP.showToast) {
            APP.showToast(isDemoMode
                ? '👁️ Đang xem giao diện với số liệu mẫu (không ảnh hưởng Google Sheets).'
                : '📊 Đã quay về hiển thị số liệu thật của Khoa.');
        }
    }
// ... existing code ...
        Object.assign(window, {
            dashToggleDemo,
            dashSetMonthView,
            dashSetStaffScope,
            dashToggleStaffExpand,
            dashUpcomingMove,
            dashUpcomingGo,
            renderDashboard
        });

        // Chặn luồng yêu cầu phê duyệt cho công việc tự nhập cá nhân (tự động ghi nhận ngay)
        if (typeof window.saveLog === 'function' && !window.saveLog.__wrappedNoApproveV3) {
            const origSaveLog = window.saveLog;
            const wrappedSaveLog = function () {
                const res = origSaveLog.apply(this, arguments);
                autoApproveAllPersonalLogs(APP, true);
                patchLogsNoApprovalUI();
                scheduleRender(45);
                return res;
            };
            wrappedSaveLog.__wrappedNoApproveV3 = true;
            window.saveLog = wrappedSaveLog;
        }

        ['toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
            if (typeof window[fnName] === 'function' && !window[fnName].__wrappedNoApproveV3) {
                const wrappedNoOp = function () {
                    autoApproveAllPersonalLogs(APP, true);
                    patchLogsNoApprovalUI();
                    scheduleRender(45);
                    if (APP && APP.showToast) {
                        APP.showToast('✅ Công việc tự nhập cá nhân được tự động ghi nhận, không cần Trưởng Khoa phê duyệt.');
                    }
                };
                wrappedNoOp.__wrappedNoApproveV3 = true;
                window[fnName] = wrappedNoOp;
            }
        });

        // Làm mới biểu đồ mỗi khi chuyển tab hoặc thao tác dữ liệu
        ['renderAll', 'renderLogs', 'switchTab', 'deleteLog', 'setScheduleStatus', 'authDoLogin', 'authLogout', 'approvePasswordReset', 'techImpersonateUser'].forEach(fnName => {
            const orig = window[fnName];
            if (typeof orig === 'function' && !orig.__wrappedDashV3) {
                const wrapped = function () {
                    const res = orig.apply(this, arguments);
                    const scrollWrap = document.getElementById('shell-scroll');
                    const tab = document.getElementById('tab-overview');
                    if (scrollWrap && tab) {
                        scrollWrap.classList.toggle('dash-cream-bg', tab.classList.contains('active'));
                    }
                    if (fnName === 'authDoLogin' || fnName === 'techImpersonateUser') {
                        upcomingPage = 0;
                        staffExpanded = false;
                    }
                    if (fnName === 'renderLogs' || fnName === 'switchTab' || fnName === 'renderAll') {
                        setTimeout(patchLogsNoApprovalUI, 25);
                    }
                    scheduleRender(45);
                    return res;
                };
                wrapped.__wrappedDashV3 = true;
                window[fnName] = wrapped;
            }
        });

        // Tự cập nhật ngay khi dữ liệu thật từ Google Sheets vừa nạp xong
        const progList = document.getElementById('ov-progress-list');
        if (progList && typeof MutationObserver !== 'undefined') {
            const obs = new MutationObserver(() => {
                if (!isRendering) scheduleRender(75);
            });
            obs.observe(progList, { childList: true, subtree: true, characterData: true });
        }

        // Theo dõi bảng nhật ký để luôn giữ nhãn "Đã ghi nhận" & ẩn nút duyệt
        const logsBody = document.getElementById('logs-table-body');
        if (logsBody && typeof MutationObserver !== 'undefined') {
            const obsLogs = new MutationObserver(() => {
                setTimeout(patchLogsNoApprovalUI, 20);
            });
            obsLogs.observe(logsBody, { childList: true });
        }

        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) scrollWrap.addEventListener('scroll', hideTooltip, { passive: true });
        window.addEventListener('scroll', hideTooltip, { passive: true });

        // Đồng bộ trạng thái đã ghi nhận cho các log cũ đang "Chờ duyệt" nếu có (1 lần khi mở)
        if (autoApproveAllPersonalLogs(APP, true)) {
            if (typeof window.renderAll === 'function') window.renderAll();
        }
        patchLogsNoApprovalUI();
        scheduleRender(80);
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initDashboardAddon, 60);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initDashboardAddon, 80);
            });
        }
    } catch (err) {
        console.error('[addon-dashboard.js v3] Lỗi khởi tạo:', err);
    }
})();