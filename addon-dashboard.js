/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN TRỰC QUAN — DASHBOARD 2027 (addon-dashboard.js — v3.2)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản cập nhật v3.2:
 *   - Dọn sạch toàn bộ hàm trùng lặp & hàm biểu đồ Donut dư từ bản cũ.
 *   - Bổ sung bộ icon SVG trang trí & hiệu ứng nền nhẹ tinh tế cho 4 ô KPI.
 *   - Sắp xếp lại thành lưới 2 cột cân đối chiều cao (đỉnh & đáy thẳng hàng):
 *       + Hàng trên cùng: 4 ô KPI tổng hợp giờ (Giờ đứng lớp | Giờ quy đổi trong ô GD).
 *       + Cột trái (3 khối xếp dọc):
 *           1. LỊCH GIẢNG SẮP TỚI (băng trượt ◀ ▶, 3 thẻ gọn/trang + thống kê kho lịch)
 *           2. TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988) (kèm thanh hoàn thành trung bình)
 *           3. XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) (cột chồng + số trên cột + đường cong)
 *       + Cột phải (đứng riêng 1 mình, cao trọn cột trái):
 *           • THỐNG KÊ CHI TIẾT (TOÀN KHOA) — Hiển thị TRỌN ĐỦ 13 GV cơ hữu cùng lúc
 *             (có huy hiệu thứ hạng 01–13, thanh đo đa sắc 5 hạng mục & lọc/sắp xếp).
 *       + Hàng dưới cùng (Toàn chiều rộng):
 *           • SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN (4 bước).
 *
 * Cách cập nhật lên GitHub Pages:
 *   1. Tải đè tệp "addon-dashboard.js" lên kho GitHub (cùng cấp index.html).
 *   2. Ở cuối tệp index.html (trước thẻ </body>), tăng số phiên bản lên 1 nấc
 *      (VD: ?v=5 hoặc ?v=6 nếu trước đó đã đặt ?v=5) rồi bấm Commit changes.
 *
 * Phân quyền & Quy trình phê duyệt chuẩn:
 *   - Trưởng Khoa (GV01) xem tổng hợp Toàn Khoa (đủ 13 GV cơ hữu).
 *   - Từng Giảng viên (kể cả Phó Trưởng khoa) chỉ thấy số liệu tổng hợp của chính mình.
 *   - Trưởng Khoa CHỈ phê duyệt Lịch giảng của Phó Trưởng khoa được phân quyền.
 *   - Toàn bộ đầu việc Tự nhập giờ cá nhân được tự động ghi nhận ngay (không cần phê duyệt).
 * =========================================================================
 */
(function () {
    'use strict';

    // Mã 3 giảng viên kiêm giảng tách khỏi nhóm 13 GV cơ hữu Khoa XDĐ
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Bảng màu thống nhất theo nhận diện kem ngà — Đỏ cờ — Vàng đồng
    const PALETTE = {
        red: '#8B1A1A',
        teal: '#0F9D9A',
        tealDark: '#0B7A77',
        amber: '#F59E0B',
        coral: '#F26D5B',
        purple: '#8B5CF6',
        gold: '#C9A227',
        green: '#059669',
        blue: '#2563EB',
        navy: '#0F172A',
        muted: '#64748B'
    };

    // Phân nhóm đầu việc khớp 100% với ô chọn Hạng mục gốc trong index.html
    const EXAM_GROUPS = new Set(['Chấm thi', 'Chấm Thu hoạch', 'Chấm thi TN', 'Chấm KLTN']);
    const OTHER_CONVERT_GROUPS = new Set([
        'Ra đề thi', 'Coi/Giám sát thi', 'Hướng dẫn NCTT', 'Hướng dẫn KL',
        'UVHĐ chấm TN', 'UVHĐ chấm KL', 'Chủ nhiệm Lớp'
    ]);

    // Văn bản phụ đề chuẩn trang Tổng quan & số thẻ mỗi trang trượt
    const OVERVIEW_SUBTITLE_TEXT = 'Tự động thống kê theo Lịch giảng và tự nhập của giảng viên';
    const UPCOMING_PER_PAGE = 3;

    // Biến trạng thái nội bộ
    let isInitialized = false;
    let initAttempts = 0;
    let isDemoMode = false;
    let isRendering = false;
    let renderDebounce = null;
    let monthViewMode = 'h1';     // 'h1' (T1-T6) | 'h2' (T7-T12) | 'year' (T1-T12)
    let staffSortMode = 'total';  // 'total' | 'id'
    let staffScopeMode = 'all';   // 'all' | 'approved' (chỉ áp dụng cho Lịch giảng; giờ tự nhập luôn tính)
    let upcomingPage = 0;         // Trang hiện tại của băng trượt Lịch giảng sắp tới
    let upcomingTotalPages = 1;   // Tổng số trang băng trượt
    let isAutoApprovingLogs = false;
    let isPatchingBell = false;
    let tooltipEl = null;

    // =========================================================================
    // 1. NẠP CSS PHONG CÁCH KEM NGÀ & BỐ CỤC 4 HÀNG (DESKTOP, TABLET, MOBILE)
    // =========================================================================
    function injectDashboardStyles() {
        if (document.getElementById('addon-dashboard-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-dashboard-css';
        style.textContent = `
            /* Nền kem ngà sang trọng riêng cho trang TỔNG QUAN */
            #shell-scroll.dash-cream-bg {
                background: #FAF6EE !important;
            }
            #tab-overview.active {
                background: #FAF6EE;
            }
            #tab-overview .section-head {
                margin-bottom: 13px;
            }
            #tab-overview .section-title {
                font-size: 21px;
                color: #1E1B18;
                letter-spacing: 0.25px;
            }
            #tab-overview .section-sub {
                color: #6B6258;
            }

            /* Ẩn giao diện phẳng cũ nhưng giữ nguyên trong DOM để đọc định mức gốc */
            #tab-overview > .kpi-strip,
            #tab-overview > .grid-2 {
                display: none !important;
            }

            /* Dải nhắc khi đang bật chế độ Xem thử số liệu mẫu */
            .d2-demo-banner {
                display: none;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 14px;
                margin-bottom: 13px;
                border-radius: 10px;
                background: #FFFBEB;
                border: 1.5px solid #F59E0B;
                color: #92400E;
                font-size: 12px;
                font-weight: 600;
            }
            .d2-demo-banner.show { display: flex; }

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
                position: relative;
                overflow: hidden;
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
            /* Điểm nhấn vòng tròn nền mờ góc trên phải cho thẻ KPI sinh động hơn */
            .d2-kpi-card::after {
                content: "";
                position: absolute;
                top: -26px;
                right: -26px;
                width: 84px;
                height: 84px;
                border-radius: 50%;
                background: var(--kpi-accent, #8B1A1A);
                opacity: 0.065;
                pointer-events: none;
            }
            .d2-kpi-card > * {
                position: relative;
                z-index: 1;
            }
            .d2-kpi-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 8px 22px rgba(80, 55, 25, 0.1);
                border-color: #D7C7AB;
            }
            .d4-kpi-head {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-bottom: 9px;
            }
            .d4-kpi-ico {
                width: 30px;
                height: 30px;
                border-radius: 9px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .d2-kpi-title {
                font-size: 11px;
                font-weight: 800;
                color: #334155;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                line-height: 1.3;
                margin: 0;
                flex: 1;
                min-width: 0;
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
            .d2-dot {
                display: inline-block;
                width: 8px;
                height: 8px;
                border-radius: 50%;
                flex-shrink: 0;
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
               THẺ PANEL CHUNG
               ------------------------------------------------- */
            .d2-card {
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-radius: 14px;
                padding: 14px 16px;
                box-shadow: 0 3px 14px rgba(80, 55, 25, 0.055);
                min-width: 0;
                display: flex;
                flex-direction: column;
            }
            .d2-card-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding-bottom: 9px;
                margin-bottom: 11px;
                border-bottom: 1px solid #F3ECE0;
            }
            .d2-card-title {
                font-size: 12.5px;
                font-weight: 800;
                color: #1E293B;
                text-transform: uppercase;
                letter-spacing: 0.35px;
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            .d4-title-ico {
                width: 24px;
                height: 24px;
                border-radius: 7px;
                background: #FAF2E6;
                border: 1px solid #EBDDC8;
                color: #8B1A1A;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .d2-card-link {
                border: 1px solid #E5DCCB;
                background: #FAF6EE;
                color: #8B1A1A;
                border-radius: 999px;
                padding: 3px 10px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .d2-card-link:hover {
                background: #FEF2F2;
                border-color: #8B1A1A;
            }

            /* Nhóm nút chuyển đoạn nhỏ gọn */
            .d2-seg {
                display: inline-flex;
                background: #F4EFE6;
                border: 1px solid #E6DEC8;
                border-radius: 8px;
                padding: 2px;
                gap: 2px;
            }
            .d2-seg-btn {
                border: none;
                background: transparent;
                color: #475569;
                font-size: 10.5px;
                font-weight: 700;
                padding: 3px 7px;
                border-radius: 6px;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.14s ease, color 0.14s ease;
            }
            .d2-seg-btn.active {
                background: #8B1A1A;
                color: #FFFFFF;
                box-shadow: 0 1px 3px rgba(139, 26, 26, 0.25);
            }

            /* -------------------------------------------------
               LƯỚI CHÍNH 2 CỘT CÂN ĐỐI (v3.2):
               • Cột trái: Lịch giảng sắp tới → Tiến độ 4 đầu việc → Xu hướng tháng
               • Cột phải: Thống kê chi tiết (đủ 13 GV cơ hữu, cao bằng cột trái)
               ------------------------------------------------- */
            .d4-main-grid {
                display: grid;
                grid-template-columns: minmax(0, 1.24fr) minmax(360px, 0.96fr);
                gap: 14px;
                margin-bottom: 14px;
                align-items: stretch;
            }
            .d4-main-grid.is-personal {
                align-items: start;
            }
            .d4-left-col {
                display: flex;
                flex-direction: column;
                gap: 14px;
                min-width: 0;
            }
            .d4-left-col > .d2-card:last-child {
                flex: 1;
            }
            .d4-right-col {
                display: flex;
                flex-direction: column;
                min-width: 0;
            }
            .d4-right-col > .d2-card {
                flex: 1;
                height: 100%;
            }
            .d4-main-grid.is-personal .d4-right-col > .d2-card {
                height: auto;
            }

            /* Thanh tiến độ 4 đầu việc */
            .d2-prog-list {
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 9px;
                flex: 1;
            }
            .d2-prog-item {
                cursor: pointer;
                padding: 4px 6px;
                border-radius: 8px;
                transition: background 0.14s ease;
            }
            .d2-prog-item:hover { background: #FAF6EE; }
            .d2-prog-top {
                display: flex;
                align-items: baseline;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 5px;
            }
            .d2-prog-lbl {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                min-width: 0;
            }
            .d2-prog-val {
                font-size: 11.5px;
                font-weight: 700;
                color: #475569;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d2-prog-val strong { color: #0F172A; }
            .d2-prog-track {
                height: 10px;
                background: #EFEAE0;
                border-radius: 999px;
                overflow: hidden;
            }
            .d2-prog-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.65s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .d3-prog-summary {
                margin-top: 10px;
                padding: 7px 10px;
                border-radius: 9px;
                background: #FAF6EE;
                border: 1px solid #ECE2D0;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                font-size: 11.5px;
                font-weight: 700;
                color: #475569;
            }
            .d3-prog-summary-bar {
                flex: 1;
                max-width: 170px;
                height: 6px;
                border-radius: 999px;
                background: #E6DEC8;
                overflow: hidden;
            }
            .d3-prog-summary-bar > div {
                height: 100%;
                border-radius: 999px;
                background: linear-gradient(90deg, #8B1A1A 0%, #C9A227 100%);
                transition: width 0.65s cubic-bezier(0.22, 1, 0.36, 1);
            }

            /* Biểu đồ cột chồng + đường xu hướng tháng */
            .d2-trend-wrap {
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: center;
            }
            .d2-trend-scroll {
                width: 100%;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .d2-trend-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: center;
                gap: 6px 12px;
                margin-top: 6px;
                font-size: 11px;
                font-weight: 600;
                color: #475569;
            }
            .d2-trend-legend span {
                display: inline-flex;
                align-items: center;
                gap: 5px;
            }
            .d2-bar-hit {
                cursor: pointer;
                transition: opacity 0.14s ease;
            }
            .d2-bar-hit:hover { opacity: 0.85; }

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
                grid-template-columns: 1fr;
                gap: 7px;
                padding: 1px;
            }
            .d3-car-dots {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                margin-top: 8px;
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

            /* Thẻ ngang rút gọn lịch giảng sắp tới (gọn sắc nét, đọc rõ tên bài & GV) */
            .d2-up-card {
                border-radius: 10px;
                padding: 8px 11px;
                border: 1px solid #E2E8F0;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 3px;
                cursor: pointer;
                min-width: 0;
                transition: transform 0.14s ease, box-shadow 0.14s ease;
            }
            .d2-up-card:hover {
                transform: translateY(-1px);
                box-shadow: 0 5px 14px rgba(15, 23, 42, 0.08);
            }
            .d2-up-card.st-live { background: #ECFDF5; border-color: #A7F3D0; border-left: 3.5px solid #059669; }
            .d2-up-card.st-approved { background: #EFF6FF; border-color: #BFDBFE; border-left: 3.5px solid #2563EB; }
            .d2-up-card.st-pending { background: #FFFBEB; border-color: #FDE68A; border-left: 3.5px solid #D97706; }
            .d2-up-card.st-draft { background: #F8FAFC; border-color: #E2E8F0; border-left: 3.5px solid #64748B; }
            .d3-up-summary {
                margin-top: 8px;
                padding-top: 8px;
                border-top: 1px dashed #E5DCCB;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                font-size: 11px;
                color: #475569;
                font-weight: 700;
            }
            .d3-up-sum-pills {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
            }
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
                line-height: 1.2;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-up-title {
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                line-height: 1.32;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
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
                background: rgba(255, 255, 255, 0.78);
                border: 1px solid rgba(15, 23, 42, 0.08);
                padding: 1px 6px;
                border-radius: 5px;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d2-up-badge {
                padding: 1.5px 7px;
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

            /* Thống kê chi tiết — Hiển thị trọn 13 GV cơ hữu, thanh đo đa sắc 5 hạng mục */
            .d3-stack-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px 10px;
                padding: 6px 9px;
                margin-bottom: 9px;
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
                gap: 6px;
                flex: 1;
                justify-content: space-between;
            }
            .d4-main-grid.is-personal .d2-rank-list {
                justify-content: flex-start;
                gap: 9px;
            }
            .d3-stack-row {
                padding: 5.5px 9px;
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
                gap: 7px;
                margin-bottom: 4px;
            }
            .d4-rank-left {
                display: flex;
                align-items: center;
                gap: 7px;
                min-width: 0;
                flex: 1;
            }
            .d4-rank-badge {
                width: 21px;
                height: 21px;
                border-radius: 6px;
                font-size: 10px;
                font-weight: 800;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                background: #F1EFEA;
                color: #475569;
            }
            .d4-rank-badge.top-1 { background: #FEF3C7; color: #92400E; border: 1px solid #F59E0B; }
            .d4-rank-badge.top-2 { background: #F1F5F9; color: #334155; border: 1px solid #94A3B8; }
            .d4-rank-badge.top-3 { background: #FFEDD5; color: #9A3412; border: 1px solid #FB923C; }
            .d2-rank-name {
                font-size: 11.8px;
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
                gap: 4px;
                flex-shrink: 0;
            }
            .d3-mini-pill {
                font-size: 9.8px;
                font-weight: 800;
                padding: 1px 5.5px;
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
                font-size: 11.8px;
                font-weight: 800;
                color: #0F172A;
                min-width: 36px;
                white-space: nowrap;
            }
            .d3-stack-track {
                width: 100%;
                height: 8px;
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

            /* Cặp thanh đo phụ siêu gọn cho NCTT (ngày) và DG/TG (lần) */
            .d3-subbar-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
                margin-top: 4px;
            }
            .d3-subbar-item {
                display: flex;
                align-items: center;
                gap: 5px;
                min-width: 0;
            }
            .d3-subbar-lbl {
                font-size: 9px;
                font-weight: 700;
                color: #64748B;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d3-subbar-track {
                flex: 1;
                height: 4px;
                background: #EFEAE0;
                border-radius: 999px;
                overflow: hidden;
                min-width: 24px;
            }
            .d3-subbar-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1);
            }

            /* Thanh đo 5 màu riêng cho chế độ Cá nhân */
            .d3-pbar-row {
                padding: 7px 9px;
                border-radius: 9px;
                border: 1px solid #F3ECE0;
                background: #FFFFFF;
                cursor: pointer;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .d3-pbar-row:hover {
                background: #FAF6EE;
                border-color: #DFD2BB;
            }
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
            .d4-personal-foot {
                margin-top: 12px;
                padding: 10px 11px;
                border-radius: 10px;
                background: #FAF6EE;
                border: 1px solid #ECE2D0;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                font-size: 11.5px;
                color: #475569;
            }
            .d3-prog-summary-bar {
                flex: 1;
                max-width: 150px;
                height: 6px;
                border-radius: 999px;
                background: #E6DEC8;
                overflow: hidden;
            }
            .d3-prog-summary-bar > div {
                height: 100%;
                border-radius: 999px;
                background: linear-gradient(90deg, #8B1A1A 0%, #C9A227 100%);
                transition: width 0.65s cubic-bezier(0.22, 1, 0.36, 1);
            }

            /* Biểu đồ cột chồng + đường xu hướng tháng */
            .d2-trend-wrap {
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
            }
            .d2-trend-scroll {
                width: 100%;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .d2-trend-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: center;
                gap: 6px 12px;
                margin-top: 6px;
                font-size: 11px;
                font-weight: 600;
                color: #475569;
            }
            .d2-trend-legend span {
                display: inline-flex;
                align-items: center;
                gap: 5px;
            }
            .d2-bar-hit {
                cursor: pointer;
                transition: opacity 0.14s ease;
            }
            .d2-bar-hit:hover { opacity: 0.85; }

            /* -------------------------------------------------
               HÀNG 3: 2 KHỐI ĐỘC LẬP CHIỀU CAO, THẲNG TRỤC VỚI HÀNG 2
               ------------------------------------------------- */
            .d2-row-3 {
                display: grid;
                grid-template-columns: minmax(0, 1fr) minmax(0, 1.38fr);
                gap: 14px;
                margin-bottom: 14px;
                align-items: start;
            }
            @media (min-width: 1181px) {
                .d3-upcoming-sticky {
                    position: sticky;
                    top: 12px;
                }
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
                grid-template-columns: 1fr;
                gap: 9px;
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

            /* Thẻ ngang rút gọn lịch giảng sắp tới (đọc trọn tên bài & giảng viên) */
            .d2-up-card {
                border-radius: 11px;
                padding: 10px 12px;
                border: 1px solid #E2E8F0;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 5px;
                cursor: pointer;
                min-width: 0;
                transition: transform 0.14s ease, box-shadow 0.14s ease;
            }
            .d2-up-card:hover {
                transform: translateY(-1px);
                box-shadow: 0 5px 14px rgba(15, 23, 42, 0.08);
            }
            .d2-up-card.st-live { background: #ECFDF5; border-color: #A7F3D0; border-left: 3.5px solid #059669; }
            .d2-up-card.st-approved { background: #EFF6FF; border-color: #BFDBFE; border-left: 3.5px solid #2563EB; }
            .d2-up-card.st-pending { background: #FFFBEB; border-color: #FDE68A; border-left: 3.5px solid #D97706; }
            .d2-up-card.st-draft { background: #F8FAFC; border-color: #E2E8F0; border-left: 3.5px solid #64748B; }
            .d3-up-summary {
                margin-top: 10px;
                padding-top: 9px;
                border-top: 1px dashed #E5DCCB;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                font-size: 11px;
                color: #475569;
                font-weight: 700;
            }
            .d3-up-sum-pills {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
            }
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
                background: rgba(255, 255, 255, 0.78);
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

            /* Thống kê chi tiết — Thanh đo đa sắc 5 hạng mục đầu việc */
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
                gap: 8px;
            }
            .d3-stack-row {
                padding: 7px 9px;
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
                height: 10px;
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

            /* Cặp thanh đo phụ siêu gọn cho NCTT (ngày) và DG/TG (lần) */
            .d3-subbar-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
                margin-top: 5px;
            }
            .d3-subbar-item {
                display: flex;
                align-items: center;
                gap: 5px;
                min-width: 0;
            }
            .d3-subbar-lbl {
                font-size: 9.5px;
                font-weight: 700;
                color: #64748B;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d3-subbar-track {
                flex: 1;
                height: 4.5px;
                background: #EFEAE0;
                border-radius: 999px;
                overflow: hidden;
                min-width: 24px;
            }
            .d3-subbar-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1);
            }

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
            .d2-flow-grid {
                display: grid;
                grid-template-columns: 1fr auto 1fr auto 1fr auto 1fr;
                align-items: center;
                gap: 9px;
            }
            .d2-step {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 11px 12px;
                border-radius: 12px;
                border: 1px solid #ECE5D8;
                background: #FCFBF7;
                cursor: pointer;
                text-align: left;
                width: 100%;
                min-width: 0;
                transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
            }
            .d2-step:hover {
                transform: translateY(-2px);
                border-color: #D4AF37;
                background: #FFFFFF;
                box-shadow: 0 6px 16px rgba(80, 55, 25, 0.08);
            }
            .d2-step-num {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                background: #8B1A1A;
                color: #FFFFFF;
                font-size: 12.5px;
                font-weight: 800;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .d2-step.s-teal .d2-step-num { background: #0F9D9A; }
            .d2-step.s-warn .d2-step-num { background: #DC2626; }
            .d2-step.s-amber .d2-step-num { background: #D97706; }
            .d2-step.s-green .d2-step-num { background: #059669; }
            .d2-step-info { min-width: 0; flex: 1; }
            .d2-step-name {
                font-size: 12.5px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
            }
            .d2-step-sub {
                font-size: 11px;
                color: #64748B;
                margin-top: 2px;
                line-height: 1.3;
            }
            .d2-step-pill {
                padding: 2.5px 8px;
                border-radius: 999px;
                font-size: 10.5px;
                font-weight: 800;
                background: #F1F5F9;
                color: #334155;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d2-step-pill.hot { background: #FEE2E2; color: #991B1B; }
            .d2-step-pill.amber { background: #FEF3C7; color: #B45309; }
            .d2-step-pill.ok { background: #D1FAE5; color: #047857; }
            .d2-flow-arrow {
                color: #C9A227;
                font-size: 20px;
                font-weight: 900;
                text-align: center;
                user-select: none;
            }

            /* Trạng thái trống thân thiện */
            .d2-empty {
                border: 1.5px dashed #E2D9C8;
                border-radius: 10px;
                background: #FCFBF7;
                color: #6B6258;
                padding: 18px 12px;
                text-align: center;
                font-size: 12px;
                line-height: 1.5;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 4px;
            }

            /* Tooltip nổi khi rê chuột / chạm */
            .d2-tooltip {
                position: fixed;
                z-index: 10090;
                pointer-events: none;
                background: rgba(15, 23, 42, 0.96);
                color: #F8FAFC;
                border: 1px solid #D4AF37;
                border-radius: 9px;
                padding: 8px 11px;
                font-size: 11.5px;
                line-height: 1.48;
                box-shadow: 0 12px 28px rgba(0, 0, 0, 0.3);
                max-width: 270px;
                opacity: 0;
                transform: translateY(4px);
                transition: opacity 0.12s ease, transform 0.12s ease;
            }
            .d2-tooltip.show {
                opacity: 1;
                transform: translateY(0);
            }

            /* -------------------------------------------------
               RESPONSIVE: TABLET & ĐIỆN THOẠI
               ------------------------------------------------- */
            @media (max-width: 1120px) {
                .d2-row-1 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .d4-main-grid { grid-template-columns: 1fr; }
                .d4-right-col > .d2-card { height: auto; }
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
                .d4-kpi-head { gap: 6px; margin-bottom: 7px; }
                .d4-kpi-ico { width: 25px; height: 25px; border-radius: 7px; }
                .d4-kpi-ico svg { width: 14px; height: 14px; }
                .d2-kpi-title { font-size: 10px; }
                .d2-kpi-main { font-size: 20px; }
                .d2-kpi-ring { width: 44px; height: 44px; }
                .d3-teaching-split { grid-template-columns: 1fr; gap: 4px; }

                .d4-main-grid,
                .d2-flow-grid {
                    grid-template-columns: 1fr;
                }
                .d2-up-title {
                    white-space: normal;
                    display: -webkit-box;
                    -webkit-line-clamp: 2;
                    -webkit-box-orient: vertical;
                }
                .d3-stack-top { flex-wrap: wrap; gap: 4px; }
                .d3-prog-summary { flex-wrap: wrap; }
            }

            @media print {
                .d2-demo-banner,
                .d2-tooltip,
                .d3-car-controls,
                .d3-car-dots { display: none !important; }
                #dash-visual-root { break-inside: avoid; }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH (ĐỊNH DẠNG, NHẬN DIỆN TÊN & PHÂN QUYỀN TỔNG QUAN)
    // =========================================================================
    function fmtNum(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 1;
        const factor = Math.pow(10, d);
        const rounded = Math.round(n * factor) / factor;
        return rounded.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function extractPureName(name) {
        return String(name || '')
            .replace(/^\d+\.\s*/, '')
            .replace(/\b(PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function formatDisplayLecturer(gv, withHeadSuffix) {
        if (!gv) return '';
        let raw = String(gv.name || '').trim();
        if (!gv.isHead && !/\b(GVC|GV)\b/i.test(raw)) {
            const rankStr = String(gv.rank || '');
            const tag = /\bGVC\b/i.test(rankStr) ? 'GVC' : (/\bGV\b/i.test(rankStr) ? 'GV' : '');
            if (tag) {
                const m = raw.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
                raw = m ? `${m[1]} ${tag} ${m[2]}` : `${tag} ${raw}`;
            }
        }
        if (withHeadSuffix && gv.isHead && !/trưởng khoa/i.test(raw)) {
            raw += ' (Trưởng khoa)';
        }
        return raw;
    }

    function getMonthFromISO(isoStr) {
        if (!isoStr) return -1;
        const s = String(isoStr).trim();
        const m1 = s.match(/^\d{4}-(\d{1,2})-\d{1,2}/);
        if (m1) return Math.max(0, Math.min(11, Number(m1[1]) - 1));
        const m2 = s.match(/^\d{1,2}\/(\d{1,2})\/\d{4}/);
        if (m2) return Math.max(0, Math.min(11, Number(m2[1]) - 1));
        return -1;
    }

    function fmtWeekdayShortDate(isoStr) {
        if (!isoStr) return '';
        const m = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return String(isoStr);
        const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
        return `${days[dt.getDay()]} ${m[3]}/${m[2]}`;
    }

    function getLogHours(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
            return Number(lg.qdCalc.personalHours);
        }
        const v = Number(lg.qty !== undefined ? lg.qty : (lg.hours !== undefined ? lg.hours : (lg.amount || 0)));
        return isFinite(v) ? v : 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        const direct = Number(lg.days !== undefined ? lg.days : lg.qty);
        if (isFinite(direct) && direct > 0) return direct;
        if (lg.fromDate && lg.toDate) {
            const d1 = new Date(lg.fromDate);
            const d2 = new Date(lg.toDate);
            if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d2 >= d1) {
                return Math.round((d2 - d1) / 86400000) + 1;
            }
        }
        return 0;
    }

    function parseVNNumber(raw) {
        if (!raw) return 0;
        let s = String(raw).trim().replace(/[^\d.,]/g, '');
        if (!s) return 0;
        if (s.includes(',') && s.includes('.')) {
            if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
                s = s.replace(/\./g, '').replace(',', '.');
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (s.includes(',')) {
            const parts = s.split(',');
            if (parts.length === 2 && parts[1].length <= 2) {
                s = parts[0] + '.' + parts[1];
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (s.includes('.')) {
            const parts = s.split('.');
            if (parts.length === 2 && parts[1].length === 3 && Number(parts[0]) >= 1) {
                s = parts.join('');
            }
        }
        const n = Number(s);
        return isFinite(n) ? n : 0;
    }

    function isHeadOverviewScope(APP, u) {
        if (!u) return false;
        if (u.isHead || u.id === 'GV01') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(u));
    }

    // =========================================================================
    // 3. TOOLTIP NỔI TƯƠNG TÁC (RÊ CHUỘT / CHẠM)
    // =========================================================================
    function ensureTooltip() {
        if (tooltipEl) return tooltipEl;
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'd2-tooltip';
        tooltipEl.className = 'd2-tooltip no-print';
        document.body.appendChild(tooltipEl);
        return tooltipEl;
    }

    function showTooltip(html, clientX, clientY) {
        if (!html) return;
        const tip = ensureTooltip();
        tip.innerHTML = html;
        tip.classList.add('show');
        moveTooltip(clientX, clientY);
    }

    function moveTooltip(clientX, clientY) {
        if (!tooltipEl || !tooltipEl.classList.contains('show')) return;
        const rect = tooltipEl.getBoundingClientRect();
        const pad = 12;
        let x = clientX + 14;
        let y = clientY - rect.height - 12;
        if (x + rect.width > window.innerWidth - pad) {
            x = window.innerWidth - rect.width - pad;
        }
        if (x < pad) x = pad;
        if (y < pad) y = clientY + 18;
        if (y + rect.height > window.innerHeight - pad) {
            y = window.innerHeight - rect.height - pad;
        }
        tooltipEl.style.left = x + 'px';
        tooltipEl.style.top = y + 'px';
    }

    function hideTooltip() {
        if (tooltipEl) tooltipEl.classList.remove('show');
    }

    // =========================================================================
    // 4. DỰNG KHUNG DOM TỔNG QUAN & CẬP NHẬT TỰ ĐỘNG GHI NHẬN GIỜ TỰ NHẬP
    // =========================================================================
    function ensureDashboardDOM() {
        const tab = document.getElementById('tab-overview');
        if (!tab) return false;

        // Nút bật/tắt chế độ Xem thử mẫu (tiện trình chiếu báo cáo Sếp)
        const toolbar = tab.querySelector('.section-head .toolbar');
        if (toolbar && !document.getElementById('btn-dash-demo-toggle')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btn-dash-demo-toggle';
            btn.className = 'btn btn-amber';
            btn.textContent = '👁️ Xem thử mẫu';
            btn.onclick = dashToggleDemo;
            toolbar.insertBefore(btn, toolbar.firstChild);
        }

        const anchor = tab.querySelector('.kpi-strip');
        if (!document.getElementById('dash-demo-banner')) {
            const banner = document.createElement('div');
            banner.id = 'dash-demo-banner';
            banner.className = 'd2-demo-banner no-print';
            banner.innerHTML = `
                <span>👁️ <strong>Đang xem thử số liệu mẫu minh họa</strong> (không ghi đè, không ảnh hưởng dữ liệu thật trên Google Sheets).</span>
                <button type="button" class="btn btn-sm btn-primary" onclick="dashToggleDemo()">Quay về số liệu thật</button>
            `;
            if (anchor) tab.insertBefore(banner, anchor);
            else tab.appendChild(banner);
        }

        if (!document.getElementById('dash-visual-root')) {
            const root = document.createElement('div');
            root.id = 'dash-visual-root';
            if (anchor) tab.insertBefore(root, anchor);
            else tab.appendChild(root);
        }

        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) {
            scrollWrap.classList.toggle('dash-cream-bg', tab.classList.contains('active'));
        }

        // Luôn đặt đúng câu phụ đề người dùng chốt
        const ovSub = document.getElementById('ov-subtitle');
        if (ovSub && ovSub.textContent !== OVERVIEW_SUBTITLE_TEXT) {
            ovSub.textContent = OVERVIEW_SUBTITLE_TEXT;
        }

        return true;
    }

    /**
     * Bộ icon SVG tối giản đồng bộ nhận diện cho 4 ô KPI & tiêu đề các khối
     */
    function getKpiIconSVG(type) {
        switch (type) {
            case 'teaching':
                return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10L12 5 2 10l10 5 10-5z"></path><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"></path></svg>`;
            case 'nckh':
                return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`;
            case 'nctt':
                return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>`;
            case 'dgtg':
                return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
            case 'calendar':
                return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`;
            case 'progress':
                return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="12" x2="16" y2="12"></line><line x1="4" y1="18" x2="12" y2="18"></line></svg>`;
            case 'trend':
                return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>`;
            case 'staff':
                return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
            default:
                return '';
        }
    }

    /**
     * HÀNG 1: 4 Ô TỔNG QUAN (gộp Giờ đứng lớp & Giờ quy đổi vào TỔNG GIỜ GIẢNG DẠY)
     */
    function renderRow1HTML(m, esc) {
        const totalTeachingHrs = Math.round((m.directHours + m.convertHours) * 10) / 10;
        const teachingPct = m.directQuota > 0 ? Math.round((totalTeachingHrs / m.directQuota) * 1000) / 10 : 0;
        const nckhPct = m.nckhQuota > 0 ? Math.round((m.nckhHours / m.nckhQuota) * 1000) / 10 : 0;
        const ncttPct = m.ncttQuota > 0 ? Math.round((m.ncttDays / m.ncttQuota) * 1000) / 10 : 0;
        const dgtgPct = m.dgtgQuota > 0 ? Math.round((m.dgtgCount / m.dgtgQuota) * 1000) / 10 : 0;

        const cards = [
            {
                icon: 'teaching',
                icoBg: '#E6F7F6',
                icoBd: '#BFEBE8',
                title: 'TỔNG GIỜ GIẢNG DẠY',
                value: `${fmtNum(totalTeachingHrs, 1)}h`,
                quota: `/ ${fmtNum(m.directQuota, 0)}h`,
                pct: teachingPct,
                color: PALETTE.teal,
                foot: `
                    <div class="d3-teaching-split">
                        <div class="d3-teach-field">
                            <span class="d3-teach-lbl"><i class="d2-dot" style="background:${PALETTE.teal}; width:7px; height:7px;"></i>Giờ đứng lớp</span>
                            <span class="d3-teach-val" style="color:${PALETTE.tealDark};">${fmtNum(m.directHours, 1)}h</span>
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
                icon: 'nckh',
                icoBg: '#FFF1EE',
                icoBd: '#FBD5CC',
                title: 'TỔNG GIỜ NCKH',
                value: `${fmtNum(m.nckhHours, 1)}h`,
                quota: `/ ${fmtNum(m.nckhQuota, 0)}h`,
                pct: nckhPct,
                color: PALETTE.coral,
                foot: `<span class="d2-pill-soft" style="background:#FFF1EE; color:#C2410C;">${m.nckhCount} đề tài, bài viết ghi nhận</span>`,
                tip: `<strong>TỔNG GIỜ NCKH (QĐ 988)</strong><br>Thực hiện: <strong>${fmtNum(m.nckhHours, 1)}h</strong> / ${fmtNum(m.nckhQuota, 0)}h<br>Tự động ghi nhận ngay khi giảng viên nhập<br>Bấm để mở Biểu mẫu NCKH`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nckh');`
            },
            {
                icon: 'nctt',
                icoBg: '#F3EEFF',
                icoBd: '#DDD6FE',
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
                icon: 'dgtg',
                icoBg: '#FEF7E0',
                icoBd: '#F4E1A1',
                title: 'TỔNG DỰ GIỜ, THAO GIẢNG',
                value: `${fmtNum(m.dgtgCount, 0)}`,
                quota: `/ ${fmtNum(m.dgtgQuota, 0)} lần`,
                pct: dgtgPct,
                color: PALETTE.gold,
                foot: `<span class="d2-pill-soft" style="background:#FEF7E0; color:#8A6808;">DG: ${m.dgCount} • TG: ${m.tgCount}</span>`,
                tip: `<strong>TỔNG DỰ GIỜ &amp; THAO GIẢNG</strong><br>Dự giờ: <strong>${m.dgCount} lần</strong> • Thao giảng: <strong>${m.tgCount} lần</strong><br>Định mức: ${fmtNum(m.dgtgQuota, 0)} lần<br>Bấm để mở Biểu mẫu DG/TG`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('thaogiang');`
            }
        ];

        return `
            <div class="d2-row-1">
                ${cards.map(c => `
                    <div class="d2-kpi-card" style="border-top:3px solid ${c.color}; --kpi-accent:${c.color};" data-tip="${esc(c.tip)}" onclick="${c.click}">
                        <div class="d4-kpi-head">
                            <span class="d4-kpi-ico" style="background:${c.icoBg}; color:${c.color}; border:1px solid ${c.icoBd};">${getKpiIconSVG(c.icon)}</span>
                            <div class="d2-kpi-title">${esc(c.title)}</div>
                        </div>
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
     * CỘT TRÁI — KHỐI 2: TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)
     */
    function renderProgress4CardHTML(m, esc) {
        const avgPct = Math.max(0, Math.min(100, Number(m.avgPct) || 0));
        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">
                        <span class="d4-title-ico">${getKpiIconSVG('progress')}</span>
                        TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)
                    </div>
                    <button type="button" class="d2-card-link" onclick="switchTab('forms')">Biểu mẫu A4</button>
                </div>
                <div class="d2-prog-list">
                    ${m.progress4.map(p => {
                        const pctBar = Math.max(0, Math.min(100, Number(p.pct) || 0));
                        const tip = `<strong>${esc(p.label)}</strong><br>Đã đạt: <strong>${fmtNum(p.done, 1)} / ${fmtNum(p.quota, 0)} ${esc(p.unit)}</strong> (${fmtNum(p.pct, 1)}%)<br>Bấm để mở Biểu mẫu A4`;
                        return `
                            <div class="d2-prog-item" data-tip="${esc(tip)}" onclick="switchTab('forms'); if(typeof selectForm==='function') selectForm('${p.targetForm}');">
                                <div class="d2-prog-top">
                                    <span class="d2-prog-lbl"><i class="d2-dot" style="background:${p.color};"></i>${esc(p.label)}</span>
                                    <span class="d2-prog-val"><strong>${fmtNum(p.done, 1)}</strong> / ${fmtNum(p.quota, 0)} ${esc(p.unit)} (${fmtNum(p.pct, 1)}%)</span>
                                </div>
                                <div class="d2-prog-track">
                                    <div class="d2-prog-fill" style="width:${pctBar.toFixed(1)}%; background:${p.color};"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="d3-prog-summary">
                    <span>Hoàn thành trung bình 4 đầu việc:</span>
                    <div class="d3-prog-summary-bar"><div style="width:${avgPct}%;"></div></div>
                    <strong style="color:#8B1A1A; font-size:12.5px;">${avgPct}%</strong>
                </div>
            </div>
        `;
    }

    /**
     * CỘT TRÁI — KHỐI 3: XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027)
     */
    function buildSmoothPath(points) {
        if (!points.length) return '';
        if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
        let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i];
            const p1 = points[i + 1];
            const mx = (p0.x + p1.x) / 2;
            d += ` C ${mx.toFixed(1)} ${p0.y.toFixed(1)}, ${mx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
        }
        return d;
    }

    function computeNiceYMax(rawMax) {
        if (rawMax <= 10) return 10;
        if (rawMax <= 20) return 20;
        if (rawMax <= 40) return 40;
        if (rawMax <= 80) return 80;
        if (rawMax <= 120) return 120;
        if (rawMax <= 200) return Math.ceil(rawMax / 50) * 50;
        return Math.ceil(rawMax / 100) * 100;
    }

    function renderMonthlyTrendCardHTML(m, esc) {
        const indices = monthViewMode === 'h2'
            ? [6, 7, 8, 9, 10, 11]
            : (monthViewMode === 'year' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5]);

        const isYear = monthViewMode === 'year';
        const svgW = isYear ? 680 : 540;
        const svgH = 200;
        const padL = 38, padR = 14, padT = 22, padB = 30;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;
        const baseY = padT + plotH;

        const totals = indices.map(i => (m.monthly.direct[i] || 0) + (m.monthly.nckh[i] || 0) + (m.monthly.convert[i] || 0));
        const yMax = computeNiceYMax(Math.max(10, ...totals));
        const slotW = plotW / indices.length;
        const barW = Math.min(isYear ? 28 : 44, slotW * 0.56);

        let gridSVG = '';
        for (let g = 0; g <= 4; g++) {
            const val = (yMax / 4) * g;
            const gy = baseY - (plotH * g) / 4;
            gridSVG += `
                <line x1="${padL}" y1="${gy.toFixed(1)}" x2="${svgW - padR}" y2="${gy.toFixed(1)}"
                    stroke="${g === 0 ? '#CBD5E1' : '#EFEAE0'}" stroke-dasharray="${g === 0 ? '' : '3 3'}"></line>
                <text x="${padL - 7}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="600" fill="#64748B">${Math.round(val)}</text>
            `;
        }

        const trendPts = [];
        let barsSVG = '';
        indices.forEach((mIdx, pos) => {
            const dH = Number(m.monthly.direct[mIdx]) || 0;
            const nH = Number(m.monthly.nckh[mIdx]) || 0;
            const cH = Number(m.monthly.convert[mIdx]) || 0;
            const nt = Number(m.monthly.nctt[mIdx]) || 0;
            const dg = Number(m.monthly.dgtg[mIdx]) || 0;
            const pureHrs = Math.round((dH + nH + cH) * 10) / 10;

            const cxBar = padL + slotW * pos + slotW / 2;
            const bx = cxBar - barW / 2;

            const hDirect = (dH / yMax) * plotH;
            const hNckh = (nH / yMax) * plotH;
            const hConv = (cH / yMax) * plotH;

            let yCursor = baseY;
            let segs = '';
            if (hDirect > 0) {
                yCursor -= hDirect;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hDirect - 0.8).toFixed(1)}" rx="2.5" fill="${PALETTE.teal}"></rect>`;
            }
            if (hNckh > 0) {
                yCursor -= hNckh;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hNckh - 0.8).toFixed(1)}" rx="2.5" fill="${PALETTE.coral}"></rect>`;
            }
            if (hConv > 0) {
                yCursor -= hConv;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hConv - 0.8).toFixed(1)}" rx="2.5" fill="${PALETTE.amber}"></rect>`;
            }

            // Chấm tròn nhỏ dưới nhãn tháng nếu có NCTT (tím) hoặc DG/TG (vàng đồng)
            let markerDots = '';
            if (nt > 0) markerDots += `<circle cx="${(cxBar - (dg > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 24).toFixed(1)}" r="2.7" fill="${PALETTE.purple}"></circle>`;
            if (dg > 0) markerDots += `<circle cx="${(cxBar + (nt > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 24).toFixed(1)}" r="2.7" fill="${PALETTE.gold}"></circle>`;

            const ptY = Math.max(padT, yCursor);
            const valLabelSVG = pureHrs > 0
                ? `<text x="${cxBar.toFixed(1)}" y="${Math.max(12, ptY - 8).toFixed(1)}" text-anchor="middle" font-size="${isYear ? '8.8' : '10'}" font-weight="800" fill="#475569">${fmtNum(pureHrs, 0)}${isYear ? '' : 'h'}</text>`
                : '';

            trendPts.push({ x: cxBar, y: ptY });
            const lbl = isYear ? `T${mIdx + 1}` : `Tháng ${mIdx + 1}`;
            const tip = `<strong>Tháng ${mIdx + 1}/2027</strong><br>Giờ đứng lớp: <strong>${fmtNum(dH, 1)}h</strong><br>NCKH: <strong>${fmtNum(nH, 1)}h</strong><br>Giờ quy đổi: <strong>${fmtNum(cH, 1)}h</strong><br>Tổng giờ chuẩn: <strong>${fmtNum(pureHrs, 1)}h</strong>${nt ? `<br>NCTT: ${fmtNum(nt, 0)} ngày` : ''}${dg ? `<br>DG/TG: ${fmtNum(dg, 0)} lần` : ''}`;

            barsSVG += `
                <g class="d2-bar-hit" data-tip="${esc(tip)}">
                    <rect x="${(cxBar - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH + 26}" fill="transparent"></rect>
                    ${segs}
                    ${valLabelSVG}
                    <text x="${cxBar.toFixed(1)}" y="${(baseY + 15).toFixed(1)}" text-anchor="middle" font-size="${isYear ? '10' : '10.5'}" font-weight="700" fill="#475569">${lbl}</text>
                    ${markerDots}
                </g>
            `;
        });

        const pathD = buildSmoothPath(trendPts);
        const lineSVG = `
            <path d="${pathD}" fill="none" stroke="${PALETTE.gold}" stroke-width="2.5" stroke-linecap="round" pointer-events="none"></path>
            ${trendPts.map(pt => `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="${PALETTE.gold}" stroke-width="2" pointer-events="none"></circle>`).join('')}
        `;

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">
                        <span class="d4-title-ico">${getKpiIconSVG('trend')}</span>
                        XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027)
                    </div>
                    <div class="d2-seg">
                        <button type="button" class="d2-seg-btn ${monthViewMode === 'h1' ? 'active' : ''}" onclick="dashSetMonthView('h1')">T1–T6</button>
                        <button type="button" class="d2-seg-btn ${monthViewMode === 'h2' ? 'active' : ''}" onclick="dashSetMonthView('h2')">T7–T12</button>
                        <button type="button" class="d2-seg-btn ${monthViewMode === 'year' ? 'active' : ''}" onclick="dashSetMonthView('year')">12T</button>
                    </div>
                </div>
                <div class="d2-trend-wrap">
                    <div class="d2-trend-scroll">
                        <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; min-width:${isYear ? '520px' : '320px'}; height:auto; display:block;">
                            ${gridSVG}
                            ${barsSVG}
                            ${lineSVG}
                        </svg>
                    </div>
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
     * CỘT TRÁI — KHỐI 1: LỊCH GIẢNG SẮP TỚI (băng trượt ngang ◀ ▶, gọn dễ nhìn)
     */
    function renderUpcomingCardHTML(m, esc) {
        const list = m.upcoming || [];
        const totalPages = Math.max(1, Math.ceil(list.length / UPCOMING_PER_PAGE));
        upcomingTotalPages = totalPages;
        if (upcomingPage >= totalPages) upcomingPage = totalPages - 1;
        if (upcomingPage < 0) upcomingPage = 0;

        let bodyHTML = '';
        if (!list.length) {
            bodyHTML = `
                <div class="d2-empty">
                    <div style="font-size:20px;">📅</div>
                    <div>Chưa có lịch giảng sắp tới.</div>
                    <div style="font-size:11px;">Vào <strong>LỊCH GIẢNG</strong> để tạo hoặc xem lịch đã ban hành.</div>
                </div>
            `;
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
                            const tip = `<strong>${esc(u.dateLabel)}</strong>${u.classTag ? ' • ' + esc(u.classTag) : ''}<br>${esc(u.title)}<br>Giảng viên: <strong>${esc(u.lecturer)}</strong>`;
                            return `
                                <div class="d2-up-card ${cls}" data-tip="${esc(tip)}" onclick="${click}">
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

        const sc = m.schedCounts || { total: 0, approved: 0, pending: 0, draft: 0 };
        const summaryHTML = `
            <div class="d3-up-summary">
                <span>Kho lịch (${sc.total}):</span>
                <div class="d3-up-sum-pills">
                    <span class="d2-pill-soft" style="background:#DBEAFE; color:#1D4ED8;">${sc.approved} đã duyệt</span>
                    ${sc.pending > 0 ? `<span class="d2-pill-soft" style="background:#FEF3C7; color:#B45309;">${sc.pending} chờ ký</span>` : ''}
                    ${sc.draft > 0 ? `<span class="d2-pill-soft" style="background:#F1F5F9; color:#475569;">${sc.draft} nháp</span>` : ''}
                </div>
            </div>
        `;

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">
                        <span class="d4-title-ico">${getKpiIconSVG('calendar')}</span>
                        LỊCH GIẢNG SẮP TỚI ${list.length ? `<span class="d2-pill-soft" style="background:#F4EFE6; color:#475569;">${list.length}</span>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        ${navHTML}
                        <button type="button" class="d2-card-link" onclick="switchTab('schedule')">Xem chi tiết →</button>
                    </div>
                </div>
                ${bodyHTML}
                ${summaryHTML}
            </div>
        `;
    }

    /**
     * CỘT PHẢI: THỐNG KÊ CHI TIẾT — Hiển thị ĐỦ CẢ 13 GV CƠ HỮU cùng lúc
     * (Giảng viên thường: Chỉ xem số liệu cá nhân của chính mình)
     */
    function renderRankingCardHTML(m, esc) {
        if (!m.isHeadScope) {
            return `
                <div class="d2-card">
                    <div class="d2-card-head">
                        <div class="d2-card-title">
                            <span class="d4-title-ico">${getKpiIconSVG('staff')}</span>
                            THỐNG KÊ CHI TIẾT (CÁ NHÂN)
                        </div>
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
                    <div class="d4-personal-foot">
                        <span>Tổng giờ chuẩn cá nhân đã ghi nhận:</span>
                        <strong style="color:#8B1A1A; font-size:13px;">${fmtNum(m.directHours + m.convertHours + m.nckhHours, 1)}h</strong>
                    </div>
                </div>
            `;
        }

        const list = m.staffRows || [];
        const maxHrs = Math.max(10, ...list.map(r => r.total));
        const maxNctt = Math.max(1, ...list.map(r => r.nctt));
        const maxDgtg = Math.max(1, ...list.map(r => r.dgtg));

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">
                        <span class="d4-title-ico">${getKpiIconSVG('staff')}</span>
                        THỐNG KÊ CHI TIẾT (TOÀN KHOA)
                        <span class="d2-pill-soft" style="background:#F4EFE6; color:#475569;">${list.length} GV</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                        <div class="d2-seg" title="Sắp xếp danh sách giảng viên">
                            <button type="button" class="d2-seg-btn ${staffSortMode === 'total' ? 'active' : ''}" onclick="dashSetStaffSort('total')">Giờ ↓</button>
                            <button type="button" class="d2-seg-btn ${staffSortMode === 'id' ? 'active' : ''}" onclick="dashSetStaffSort('id')">GV01–13</button>
                        </div>
                        <div class="d2-seg" title="Giờ tự nhập luôn được ghi nhận ngay; bộ lọc này chỉ áp dụng cho Lịch giảng">
                            <button type="button" class="d2-seg-btn ${staffScopeMode === 'all' ? 'active' : ''}" onclick="dashSetStaffScope('all')">Tất cả</button>
                            <button type="button" class="d2-seg-btn ${staffScopeMode === 'approved' ? 'active' : ''}" onclick="dashSetStaffScope('approved')">Đã duyệt</button>
                        </div>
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
                    ${list.map((r, idx) => {
                        const rankNum = String(idx + 1).padStart(2, '0');
                        const medalCls = (staffSortMode === 'total' && idx < 3) ? `top-${idx + 1}` : '';
                        const wDirect = (r.direct / maxHrs) * 100;
                        const wConvert = (r.convert / maxHrs) * 100;
                        const wNckh = (r.nckh / maxHrs) * 100;
                        const wNctt = Math.min(100, (r.nctt / maxNctt) * 100);
                        const wDgtg = Math.min(100, (r.dgtg / maxDgtg) * 100);
                        const tip = `<strong>${esc(r.name)}</strong><br>• Giờ đứng lớp: <strong>${fmtNum(r.direct, 1)}h</strong><br>• Giờ quy đổi: <strong>${fmtNum(r.convert, 1)}h</strong><br>• NCKH: <strong>${fmtNum(r.nckh, 1)}h</strong><br>• NCTT: <strong>${fmtNum(r.nctt, 0)} ngày</strong><br>• Dự giờ &amp; TG: <strong>${fmtNum(r.dgtg, 0)} lần</strong><br><em>Tổng giờ chuẩn: ${fmtNum(r.total, 1)}h</em>`;
                        return `
                            <div class="d3-stack-row" data-tip="${esc(tip)}" onclick="switchTab('staff')">
                                <div class="d3-stack-top">
                                    <div class="d4-rank-left">
                                        <span class="d4-rank-badge ${medalCls}">${rankNum}</span>
                                        <div class="d2-rank-name">${esc(r.name)}</div>
                                    </div>
                                    <div class="d3-stack-metrics">
                                        <span class="d3-mini-pill is-nctt" title="NCTT">${fmtNum(r.nctt, 0)}n</span>
                                        <span class="d3-mini-pill is-dgtg" title="Dự giờ &amp; Thao giảng">${fmtNum(r.dgtg, 0)}l</span>
                                        <span class="d2-rank-hours">${fmtNum(r.total, 0)}h</span>
                                    </div>
                                </div>
                                <div class="d3-stack-track" title="Thanh giờ chuẩn: Đứng lớp + Quy đổi + NCKH">
                                    ${wDirect > 0 ? `<div class="d3-stack-seg" style="width:${wDirect.toFixed(2)}%; background:${PALETTE.teal};"></div>` : ''}
                                    ${wConvert > 0 ? `<div class="d3-stack-seg" style="width:${wConvert.toFixed(2)}%; background:${PALETTE.amber};"></div>` : ''}
                                    ${wNckh > 0 ? `<div class="d3-stack-seg" style="width:${wNckh.toFixed(2)}%; background:${PALETTE.coral};"></div>` : ''}
                                </div>
                                <div class="d3-subbar-grid">
                                    <div class="d3-subbar-item">
                                        <span class="d3-subbar-lbl" style="color:#6D28D9;">NCTT</span>
                                        <div class="d3-subbar-track">
                                            <div class="d3-subbar-fill" style="width:${wNctt.toFixed(1)}%; background:${PALETTE.purple};"></div>
                                        </div>
                                    </div>
                                    <div class="d3-subbar-item">
                                        <span class="d3-subbar-lbl" style="color:#8A6808;">DG/TG</span>
                                        <div class="d3-subbar-track">
                                            <div class="d3-subbar-fill" style="width:${wDgtg.toFixed(1)}%; background:${PALETTE.gold};"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 4: SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN
     * (Soạn Lịch giảng → Quét trùng → Ký/Phê duyệt → Xem Biểu mẫu chuẩn)
     */
    function renderRow4WorkflowHTML(m, esc) {
        const conflictCnt = m.schedCounts.conflicts;
        const pendSchedCnt = m.pendingSchedulesCount;
        const step3Click = m.isHeadScope
            ? `event.stopPropagation(); if(typeof toggleHeadNotif==='function') toggleHeadNotif(event);`
            : `switchTab('schedule');`;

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

                    <button type="button" class="d2-step ${pendSchedCnt > 0 ? 's-amber' : 's-green'}" onclick="${step3Click}">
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
    // 7. KẾT NỐI TƯƠNG TÁC (TOOLTIP, DONUT HOVER & BĂNG TRƯỢT VUỐT NGANG)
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
        upcomingPage = Math.max(0, Math.min(upcomingTotalPages - 1, Number(pageIdx) || 0));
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
        const root = document.getElementById('dash-visual-root');
        if (!root) return;

        // Tooltip chung cho mọi phần tử có thuộc tính data-tip
        root.querySelectorAll('[data-tip]').forEach(el => {
            el.addEventListener('mouseenter', (ev) => {
                const html = el.getAttribute('data-tip');
                if (html) showTooltip(html, ev.clientX, ev.clientY);
            });
            el.addEventListener('mousemove', (ev) => {
                moveTooltip(ev.clientX, ev.clientY);
            });
            el.addEventListener('mouseleave', hideTooltip);
        });

        bindUpcomingSwipe();
    }

    // =========================================================================
    // 8. VẼ TOÀN BỘ 4 HÀNG DASHBOARD & CÁC HÀM ĐIỀU KHIỂN
    // =========================================================================
    function renderDashboard() {
        const APP = window.KHOA_APP;
        if (!APP || !APP.getState() || isRendering) return;
        if (!ensureDashboardDOM()) return;

        isRendering = true;
        try {
            // Đảm bảo toàn bộ đầu việc tự nhập cá nhân luôn ở trạng thái đã ghi nhận
            autoApproveAllPersonalLogs(APP, false);
            patchLogsNoApprovalUI();
            patchHeadNotifNoPersonalLogs();

            const esc = APP.esc;
            const curUser = APP.getCurrentUser();
            const isHeadScope = isHeadOverviewScope(APP, curUser);

            const ovSub = document.getElementById('ov-subtitle');
            if (ovSub && ovSub.textContent !== OVERVIEW_SUBTITLE_TEXT) {
                ovSub.textContent = OVERVIEW_SUBTITLE_TEXT;
            }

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
                <div class="d4-main-grid ${m.isHeadScope ? '' : 'is-personal'}">
                    <div class="d4-left-col">
                        ${renderUpcomingCardHTML(m, esc)}
                        ${renderProgress4CardHTML(m, esc)}
                        ${renderMonthlyTrendCardHTML(m, esc)}
                    </div>
                    <div class="d4-right-col">
                        ${renderRankingCardHTML(m, esc)}
                    </div>
                </div>
                ${renderRow4WorkflowHTML(m, esc)}
            `;

            bindInteractions();
        } catch (err) {
            console.warn('[addon-dashboard.js v3.2] Lỗi hiển thị:', err);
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

    function dashSetMonthView(mode) {
        if (mode !== 'h1' && mode !== 'h2' && mode !== 'year') return;
        monthViewMode = mode;
        hideTooltip();
        renderDashboard();
    }

    function dashSetStaffScope(mode) {
        if (mode !== 'all' && mode !== 'approved') return;
        staffScopeMode = mode;
        hideTooltip();
        renderDashboard();
    }

    function dashSetStaffSort(mode) {
        if (mode !== 'total' && mode !== 'id') return;
        staffSortMode = mode;
        hideTooltip();
        renderDashboard();
    }

    // =========================================================================
    // 9. KHỞI CHẠY & GẮN WRAPPER AN TOÀN VÀO window.KHOA_APP
    // =========================================================================
    function initDashboardAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 40) {
                setTimeout(initDashboardAddon, 200);
            } else {
                console.warn('[addon-dashboard.js v3.2] Chưa tìm thấy KHOA_APP sau 8 giây chờ.');
            }
            return;
        }
        isInitialized = true;

        injectDashboardStyles();
        ensureDashboardDOM();

        Object.assign(window, {
            dashToggleDemo,
            dashSetMonthView,
            dashSetStaffScope,
            dashSetStaffSort,
            dashUpcomingMove,
            dashUpcomingGo,
            renderDashboard
        });

        // Chặn yêu cầu phê duyệt đối với công việc tự nhập cá nhân (tự động ghi nhận ngay)
        if (typeof window.saveLog === 'function' && !window.saveLog.__wrappedNoApproveV3) {
            const origSaveLog = window.saveLog;
            const wrappedSaveLog = function () {
                const res = origSaveLog.apply(this, arguments);
                const changed = autoApproveAllPersonalLogs(APP, false);
                if (changed && typeof APP.saveState === 'function') {
                    isAutoApprovingLogs = true;
                    try { APP.saveState(); } finally { isAutoApprovingLogs = false; }
                }
                patchLogsNoApprovalUI();
                patchHeadNotifNoPersonalLogs();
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
                    patchHeadNotifNoPersonalLogs();
                    scheduleRender(45);
                    if (APP && APP.showToast) {
                        APP.showToast('✅ Công việc tự nhập cá nhân được tự động ghi nhận, không cần Trưởng Khoa phê duyệt.');
                    }
                };
                wrappedNoOp.__wrappedNoApproveV3 = true;
                window[fnName] = wrappedNoOp;
            }
        });

        // Bọc toggleHeadNotif để ẩn các dòng duyệt giờ tự nhập mỗi khi mở chuông
        if (typeof window.toggleHeadNotif === 'function' && !window.toggleHeadNotif.__wrappedDashV3) {
            const origToggleNotif = window.toggleHeadNotif;
            const wrappedToggleNotif = function () {
                const res = origToggleNotif.apply(this, arguments);
                setTimeout(patchHeadNotifNoPersonalLogs, 15);
                return res;
            };
            wrappedToggleNotif.__wrappedDashV3 = true;
            window.toggleHeadNotif = wrappedToggleNotif;
        }

        // Làm mới Dashboard mỗi khi chuyển tab hoặc thay đổi dữ liệu/tài khoản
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
                    if (fnName === 'authDoLogin' || fnName === 'techImpersonateUser' || fnName === 'authLogout') {
                        upcomingPage = 0;
                    }
                    if (fnName === 'renderLogs' || fnName === 'switchTab' || fnName === 'renderAll') {
                        setTimeout(() => {
                            patchLogsNoApprovalUI();
                            patchHeadNotifNoPersonalLogs();
                        }, 25);
                    }
                    scheduleRender(45);
                    return res;
                };
                wrapped.__wrappedDashV3 = true;
                window[fnName] = wrapped;
            }
        });

        // Tự cập nhật ngay khi #ov-progress-list vừa nhận số liệu thật từ Google Sheets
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

        // Theo dõi Chuông thông báo để luôn ẩn mục duyệt giờ tự nhập (giữ nguyên Quên mật khẩu & Lịch giảng)
        const notifList = document.getElementById('head-notif-list');
        if (notifList && typeof MutationObserver !== 'undefined') {
            const obsNotif = new MutationObserver(() => {
                if (!isPatchingBell) setTimeout(patchHeadNotifNoPersonalLogs, 20);
            });
            obsNotif.observe(notifList, { childList: true });
        }

        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) scrollWrap.addEventListener('scroll', hideTooltip, { passive: true });
        window.addEventListener('scroll', hideTooltip, { passive: true });

        // Đồng bộ trạng thái đã ghi nhận cho các log cũ đang "Chờ duyệt" (nếu có) 1 lần khi mở trang
        if (autoApproveAllPersonalLogs(APP, true)) {
            if (typeof window.renderAll === 'function') window.renderAll();
        }
        patchLogsNoApprovalUI();
        patchHeadNotifNoPersonalLogs();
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
        console.error('[addon-dashboard.js v3.2] Lỗi khởi tạo:', err);
    }
})();