/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN TRỰC QUAN — DASHBOARD 2027 (addon-dashboard.js — v3.1)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản cập nhật v3.1: Đã bỏ ô biểu đồ Donut "TỶ LỆ ĐẦU VIỆC TOÀN KHOA / CÁ NHÂN"
 * và tái bố cục toàn Trang Tổng quan theo lưới dọc thẳng trục 2 cột khoa học.
 *
 * Cách cập nhật lên GitHub Pages:
 *   1. Tải đè tệp "addon-dashboard.js" lên kho GitHub (cùng cấp index.html).
 *   2. Ở cuối tệp index.html (trước thẻ </body>), tăng số phiên bản để tải mới ngay:
 *        <script src="addon-dashboard.js?v=4"></script>
 *      (nếu đang để ?v=4 thì tăng lên ?v=5 rồi bấm Commit changes).
 *
 * Cấu trúc 4 tầng điều hành chuẩn bản v3.1 (lưới thẳng trục dọc, cân đối chiều cao):
 *   - Tầng 1 — Chỉ số cốt lõi (4 ô KPI đồng đều, viền màu đỉnh + vòng tròn % mini):
 *       1. TỔNG GIỜ GIẢNG DẠY (gộp & hiển thị rõ: Giờ đứng lớp | Giờ quy đổi)
 *       2. TỔNG GIỜ NCKH
 *       3. TỔNG GIỜ NCTT
 *       4. TỔNG DỰ GIỜ, THAO GIẢNG
 *   - Tầng 2 — Phân tích Tiến độ & Xu hướng (2 cột tỷ lệ 1 : 1.38, bằng chiều cao):
 *       1. TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988) (kèm chỉ số trung bình hoàn thành)
 *       2. XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) (biểu đồ rộng, có nhãn số trên cột)
 *   - Tầng 3 — Tác nghiệp gần & Theo dõi chi tiết (thẳng trục dọc Tầng 2, độc lập chiều cao):
 *       1. LỊCH GIẢNG SẮP TỚI (băng trượt ◀ ▶, 3 thẻ ngang gọn/trang + thống kê kho lịch)
 *       2. THỐNG KÊ CHI TIẾT (TOÀN KHOA / CÁ NHÂN) (thanh đo đa sắc 5 hạng mục)
 *   - Tầng 4 — Quy trình điều hành khép kín (Toàn chiều rộng):
 *       ① Soạn Lịch giảng → ② Quét trùng → ③ Ký/Phê duyệt → ④ Xem Biểu mẫu chuẩn
 *
 * Phân quyền & Quy trình phê duyệt chuẩn:
 *   - Trưởng Khoa (GV01) xem tổng hợp Toàn Khoa (13 GV cơ hữu).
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
    let staffExpanded = false;    // Mặc định hiện 5 GV đầu, bấm mở rộng đủ 13 GV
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
                align-items: center;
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
                gap: 4px;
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
               HÀNG 2: 2 CỘT THẲNG TRỤC (TIẾN ĐỘ 4 ĐẦU VIỆC | XU HƯỚNG THÁNG)
               ------------------------------------------------- */
            .d2-row-2 {
                display: grid;
                grid-template-columns: minmax(0, 1fr) minmax(0, 1.38fr);
                gap: 14px;
                margin-bottom: 14px;
                align-items: stretch;
            }

            /* Thanh tiến độ 4 đầu việc */
            .d2-prog-list {
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 12px;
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
                margin-bottom: 6px;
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
                height: 11px;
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
                margin-top: 12px;
                padding: 8px 10px;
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
            @media (max-width: 1180px) {
                .d2-row-1 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .d2-row-2 { grid-template-columns: 1fr; }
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
                .d3-upcoming-sticky { position: static; }
                .d3-stack-top { flex-wrap: wrap; gap: 4px; }
                .d3-prog-summary { flex-wrap: wrap; }
            }

            @media print {
                .d2-demo-banner,
                .d2-tooltip,
                .d3-car-controls,
                .d3-car-dots { display: none !important; }
                .d3-upcoming-sticky { position: static !important; }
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
     * Tự động ghi nhận toàn bộ công việc Tự nhập giờ cá nhân (state.logs)
     * Trưởng Khoa chỉ phê duyệt Lịch giảng của Phó Trưởng khoa được phân quyền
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
     * Cập nhật nhãn ở Tab Tự nhập giờ cá nhân ("Đã ghi nhận") và ẩn nút duyệt giờ tự nhập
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
            const statusBadge = tds[6].querySelector('.badge');
            if (statusBadge && /đã duyệt|chờ duyệt/i.test(statusBadge.textContent || '')) {
                statusBadge.className = 'badge badge-green';
                statusBadge.textContent = 'Đã ghi nhận';
            }
            tds[7].querySelectorAll('button').forEach(btn => {
                const oc = btn.getAttribute('onclick') || '';
                const title = btn.getAttribute('title') || '';
                if (/toggleLogStatus|quickApproveLog/i.test(oc) || /duyệt/i.test(title)) {
                    btn.style.display = 'none';
                }
            });
        });
    }

    /**
     * Ẩn mục "Đầu việc tự nhập chờ duyệt" trong Chuông thông báo 🔔
     * (chỉ giữ Lịch giảng trình ký, cảnh báo trùng lịch và yêu cầu Quên mật khẩu)
     */
    function patchHeadNotifNoPersonalLogs() {
        if (isPatchingBell) return;
        const listEl = document.getElementById('head-notif-list');
        const badge = document.getElementById('head-notif-badge');
        if (!listEl || !badge) return;

        isPatchingBell = true;
        try {
            let hideCurrentGroup = false;
            let removedCount = 0;

            Array.from(listEl.children).forEach(node => {
                if (node.classList.contains('auth-reset-notif-node')) {
                    hideCurrentGroup = false;
                    return;
                }
                if (node.classList.contains('notif-group-hdr')) {
                    const txt = (node.textContent || '').toLowerCase();
                    hideCurrentGroup = /tự nhập.*chờ duyệt|đầu việc.*chờ duyệt|kê khai.*chờ duyệt/.test(txt);
                    if (hideCurrentGroup) {
                        node.style.display = 'none';
                    }
                    return;
                }
                if (node.classList.contains('notif-item')) {
                    const oc = node.getAttribute('onclick') || '';
                    const inner = node.innerHTML || '';
                    if (hideCurrentGroup || /quickApproveLog/i.test(oc) || /quickApproveLog/i.test(inner)) {
                        node.style.display = 'none';
                        removedCount++;
                    }
                }
            });

            if (removedCount > 0) {
                const visibleItems = Array.from(listEl.querySelectorAll('.notif-item')).filter(el => el.style.display !== 'none').length;
                badge.textContent = visibleItems > 99 ? '99+' : String(visibleItems);
                badge.classList.toggle('show', visibleItems > 0);
                if (visibleItems === 0 && !listEl.querySelector('.notif-empty')) {
                    const emp = document.createElement('div');
                    emp.className = 'notif-empty';
                    emp.textContent = 'Không có lịch giảng chờ duyệt hoặc cảnh báo mới.';
                    listEl.appendChild(emp);
                }
            }
        } finally {
            isPatchingBell = false;
        }
    }

    // =========================================================================
    // 5. ĐỌC ĐỊNH MỨC CHUẨN & TỔNG HỢP SỐ LIỆU THỰC TẾ / MẪU MINH HỌA
    // =========================================================================
    function readRealProgressQuotas(isHeadScope) {
        const defaults = isHeadScope
            ? [
                { done: 0, quota: 2262, unit: 'giờ' },
                { done: 0, quota: 1220, unit: 'giờ' },
                { done: 0, quota: 185, unit: 'ngày' },
                { done: 0, quota: 35, unit: 'lần' }
            ]
            : [
                { done: 0, quota: 270, unit: 'giờ' },
                { done: 0, quota: 230, unit: 'giờ' },
                { done: 0, quota: 15, unit: 'ngày' },
                { done: 0, quota: 4, unit: 'lần' }
            ];

        const list = document.getElementById('ov-progress-list');
        if (!list) return defaults;
        const items = list.querySelectorAll('.progress-item');
        if (items.length < 4) return defaults;

        for (let i = 0; i < 4; i++) {
            const topEl = items[i].querySelector('.progress-top');
            if (!topEl) continue;
            const txt = topEl.textContent || '';
            const m = txt.match(/([\d.,]+)\s*\/\s*([\d.,]+)/);
            if (m) {
                const parsedDone = parseVNNumber(m[1]);
                const parsedQuota = parseVNNumber(m[2]);
                if (parsedQuota > 0) {
                    defaults[i].done = parsedDone;
                    defaults[i].quota = parsedQuota;
                }
            }
        }
        return defaults;
    }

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

        // Giả lập góc nhìn cá nhân cho tài khoản giảng viên thường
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
            staffRows: staffSortMode === 'id'
                ? demoStaff.slice().sort((a, b) => a.id.localeCompare(b.id))
                : demoStaff.slice().sort((a, b) => b.total - a.total || a.id.localeCompare(b.id)),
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

        const coreLecturers = (Array.isArray(st.lecturers) ? st.lecturers : [])
            .filter(l => l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));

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

        // 1. Quét toàn bộ lịch giảng (Trưởng Khoa: Toàn Khoa; Giảng viên: chỉ buổi của mình)
        (Array.isArray(st.schedules) ? st.schedules : []).forEach(sc => {
            if (!sc) return;
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            const involvesMe = isHeadScope || sessions.some(s => {
                const gv = matchCoreGv(s && s.lecturer);
                return !!(gv && u && gv.id === u.id);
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

                // Thu thập buổi giảng sắp tới
                if (isHeadScope || isMine) {
                    const isSelf = /tự nghiên cứu/i.test(String(s.content || s.lecturer || ''));
                    if (!isSelf && s.date) {
                        const isLive = (s.date === todayISO) || (sc.fromDate <= todayISO && sc.toDate >= todayISO && sc.status === 'Đã duyệt');
                        const stKey = isLive ? 'live' : (sc.status === 'Đã duyệt' ? 'approved' : (sc.status === 'Chờ duyệt' ? 'pending' : 'draft'));
                        const stLabel = isLive ? 'Đang giảng' : (sc.status || 'Nháp');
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

                // Thống kê giờ đứng lớp chỉ tính 13 GV cơ hữu Khoa XDĐ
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

        // 3. Đọc định mức chuẩn từ #ov-progress-list
        const q = readRealProgressQuotas(isHeadScope);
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
    // 6. CÁC HÀM VẼ SVG & HTML CHO TỪNG HÀNG (HÀNG 1 → HÀNG 4)
    // =========================================================================
    function renderMiniRingSVG(pct, color) {
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const r = 21;
        const c = 2 * Math.PI * r;
        const offset = c * (1 - clamped / 100);
        const label = clamped >= 100 ? '100%' : `${fmtNum(clamped, clamped < 10 ? 1 : 0)}%`;
        return `
            <svg class="d2-kpi-ring" viewBox="0 0 54 54" aria-hidden="true">
                <circle cx="27" cy="27" r="${r}" fill="none" stroke="#F0EAE0" stroke-width="5.5"></circle>
                <circle class="d2-kpi-ring-arc" cx="27" cy="27" r="${r}" fill="none" stroke="${color}" stroke-width="5.5"
                    stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
                    transform="rotate(-90 27 27)"></circle>
                <text x="27" y="30.5" text-anchor="middle" font-size="11" font-weight="800" fill="${color}">${label}</text>
            </svg>
        `;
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
                tip: `<strong>TỔNG DỰ GIỜ &amp; THAO GIẢNG</strong><br>Dự giờ: <strong>${m.dgCount} lần</strong> • Thao giảng: <strong>${m.tgCount} lần</strong><br>Định mức: ${fmtNum(m.dgtgQuota, 0)} lần<br>Bấm để mở Biểu mẫu DG/TG`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('thaogiang');`
            }
        ];

        return `
            <div class="d2-row-1">
                ${cards.map(c => `
                    <div class="d2-kpi-card" style="border-top:3px solid ${c.color};" data-tip="${esc(c.tip)}" onclick="${c.click}">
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
    function renderProgress4CardHTML(m, esc) {
        const avgPct = Math.max(0, Math.min(100, Number(m.avgPct) || 0));
        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)</div>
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
     * HÀNG 2.2: XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) — Cột chồng + Đường xu hướng vàng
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
        const svgW = isYear ? 680 : 520;
        const svgH = 222;
        const padL = 40, padR = 16, padT = 26, padB = 34;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;
        const baseY = padT + plotH;

        const totals = indices.map(i => (m.monthly.direct[i] || 0) + (m.monthly.nckh[i] || 0) + (m.monthly.convert[i] || 0));
        const yMax = computeNiceYMax(Math.max(10, ...totals));
        const slotW = plotW / indices.length;
        const barW = Math.min(isYear ? 28 : 42, slotW * 0.56);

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

            // Vạch đánh dấu nhỏ cho tháng có NCTT (tím) hoặc DG/TG (vàng đồng)
            let markerDots = '';
            if (nt > 0) markerDots += `<circle cx="${(cxBar - (dg > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 26).toFixed(1)}" r="2.8" fill="${PALETTE.purple}"></circle>`;
            if (dg > 0) markerDots += `<circle cx="${(cxBar + (nt > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 26).toFixed(1)}" r="2.8" fill="${PALETTE.gold}"></circle>`;

            const ptY = Math.max(padT, yCursor);
            const valLabelSVG = pureHrs > 0
                ? `<text x="${cxBar.toFixed(1)}" y="${Math.max(12, ptY - 9).toFixed(1)}" text-anchor="middle" font-size="${isYear ? '8.8' : '10'}" font-weight="800" fill="#475569">${fmtNum(pureHrs, 0)}${isYear ? '' : 'h'}</text>`
                : '';

            trendPts.push({ x: cxBar, y: ptY });
            const lbl = isYear ? `T${mIdx + 1}` : `Tháng ${mIdx + 1}`;
            const tip = `<strong>Tháng ${mIdx + 1}/2027</strong><br>Giờ đứng lớp: <strong>${fmtNum(dH, 1)}h</strong><br>NCKH: <strong>${fmtNum(nH, 1)}h</strong><br>Giờ quy đổi: <strong>${fmtNum(cH, 1)}h</strong><br>Tổng giờ chuẩn: <strong>${fmtNum(pureHrs, 1)}h</strong>${nt ? `<br>NCTT: ${fmtNum(nt, 0)} ngày` : ''}${dg ? `<br>DG/TG: ${fmtNum(dg, 0)} lần` : ''}`;

            barsSVG += `
                <g class="d2-bar-hit" data-tip="${esc(tip)}">
                    <rect x="${(cxBar - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH + 28}" fill="transparent"></rect>
                    ${segs}
                    ${valLabelSVG}
                    <text x="${cxBar.toFixed(1)}" y="${(baseY + 16).toFixed(1)}" text-anchor="middle" font-size="${isYear ? '10' : '10.5'}" font-weight="700" fill="#475569">${lbl}</text>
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
                    <div class="d2-card-title">XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027)</div>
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
     * HÀNG 3.1: LỊCH GIẢNG SẮP TỚI — Băng trượt ngang có nút (◀ ▶) đẩy qua xem tiếp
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
            <div class="d2-card d3-upcoming-sticky">
                <div class="d2-card-head">
                    <div class="d2-card-title">LỊCH GIẢNG SẮP TỚI ${list.length ? `<span class="d2-pill-soft" style="background:#F4EFE6; color:#475569; margin-left:4px;">${list.length}</span>` : ''}</div>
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
     * HÀNG 2.1: TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)
     */
    function renderProgress4CardHTML(m, esc) {
        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)</div>
                    <button type="button" class="d2-card-link" onclick="switchTab('forms')">Biểu mẫu A4</button>
                </div>
                <div class="d2-prog-list">
                    ${m.progress4.map(p => {
                        const pctBar = Math.max(0, Math.min(100, Number(p.pct) || 0));
                        const tip = `<strong>${esc(p.label)}</strong><br>Đã đạt: <strong>${fmtNum(p.done, 1)} / ${fmtNum(p.quota, 0)} ${esc(p.unit)}</strong> (${fmtNum(p.pct, 1)}%)<br>Bấm để mở Biểu mẫu A4`;
                        return `
                            <div class="d2-prog-item" data-tip="${esc(tip)}" onclick="switchTab('forms'); if(typeof selectForm==='function') selectForm('${p.targetForm}');">
                                <div class="d2-prog-top">
                                    <span class="d2-prog-lbl">${esc(p.label)}</span>
                                    <span class="d2-prog-val"><strong>${fmtNum(p.done, 1)}</strong> / ${fmtNum(p.quota, 0)} ${esc(p.unit)} (${fmtNum(p.pct, 1)}%)</span>
                                </div>
                                <div class="d2-prog-track">
                                    <div class="d2-prog-fill" style="width:${pctBar.toFixed(1)}%; background:${p.color};"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 2.2: TỶ LỆ ĐẦU VIỆC TOÀN KHOA / CÁ NHÂN (Biểu đồ Donut SVG chống chồng nhãn)
     */
    function polarToXY(cx, cy, radius, angleRad) {
        return {
            x: cx + radius * Math.cos(angleRad),
            y: cy + radius * Math.sin(angleRad)
        };
    }

    function renderDonutCardHTML(m, esc) {
        const titleTxt = m.isHeadScope ? 'TỶ LỆ ĐẦU VIỆC TOÀN KHOA' : 'TỶ LỆ ĐẦU VIỆC CÁ NHÂN';
        const totalStdHours = Math.round((m.directHours + m.convertHours + m.nckhHours) * 10) / 10;

        const rawSlices = [
            { key: 'direct', label: 'Giờ đứng lớp', val: Math.max(0, m.directHours), unitLabel: `${fmtNum(m.directHours, 1)}h`, color: PALETTE.teal },
            { key: 'nckh', label: 'NCKH', val: Math.max(0, m.nckhHours), unitLabel: `${fmtNum(m.nckhHours, 1)}h`, color: PALETTE.coral },
            { key: 'convert', label: 'Giờ quy đổi', val: Math.max(0, m.convertHours), unitLabel: `${fmtNum(m.convertHours, 1)}h`, color: PALETTE.amber },
            { key: 'nctt', label: 'NCTT', val: Math.max(0, m.ncttDays), unitLabel: `${fmtNum(m.ncttDays, 0)} ngày`, color: PALETTE.purple },
            { key: 'dgtg', label: 'Dự giờ & TG', val: Math.max(0, m.dgtgCount), unitLabel: `${fmtNum(m.dgtgCount, 0)} lần`, color: PALETTE.gold }
        ];

        const activeSlices = rawSlices.filter(s => s.val > 0);
        const totalWeight = activeSlices.reduce((acc, s) => acc + s.val, 0);

        const cx = 210, cy = 112, R = 64, strokeW = 24;
        let slicesSVG = '';
        let labelsSVG = '';
        let mobileLegHTML = '';

        if (totalWeight <= 0) {
            slicesSVG = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#EFEAE0" stroke-width="${strokeW}" stroke-dasharray="6 5"></circle>`;
            mobileLegHTML = `<div style="grid-column:1/-1; text-align:center; color:#64748B;">Chưa có dữ liệu phát sinh</div>`;
        } else {
            let curAngle = -Math.PI / 2;
            const leftLabels = [];
            const rightLabels = [];

            activeSlices.forEach(s => {
                const frac = s.val / totalWeight;
                const pct = Math.round(frac * 1000) / 10;
                const sweep = frac * 2 * Math.PI;
                const startA = curAngle;
                const endA = curAngle + sweep;
                const midA = startA + sweep / 2;
                curAngle = endA;

                const tip = `<strong>${esc(s.label)}</strong><br>Thực hiện: <strong>${esc(s.unitLabel)}</strong><br>Tỷ trọng cơ cấu: <strong>${fmtNum(pct, 1)}%</strong>`;
                if (activeSlices.length === 1) {
                    slicesSVG += `<circle class="d2-donut-slice" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${s.color}" stroke-width="${strokeW}" data-cval="${esc(s.unitLabel)}" data-clbl="${esc(s.label)}" data-tip="${esc(tip)}"></circle>`;
                } else {
                    const p1 = polarToXY(cx, cy, R, startA);
                    const p2 = polarToXY(cx, cy, R, endA);
                    const largeArc = sweep > Math.PI ? 1 : 0;
                    const d = `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${R} ${R} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
                    slicesSVG += `<path class="d2-donut-slice" d="${d}" fill="none" stroke="${s.color}" stroke-width="${strokeW}" data-cval="${esc(s.unitLabel)}" data-clbl="${esc(s.label)}" data-tip="${esc(tip)}"></path>`;
                }

                // Tách nhãn sang trái/phải để sắp xếp chống chồng chữ
                const anchor = polarToXY(cx, cy, R + strokeW / 2 + 2, midA);
                const elbow = polarToXY(cx, cy, R + strokeW / 2 + 13, midA);
                const isRight = Math.cos(midA) >= 0;
                const info = {
                    label: s.label,
                    pctText: `${fmtNum(pct, pct < 10 ? 1 : 0)}%`,
                    unitLabel: s.unitLabel,
                    color: s.color,
                    ax: anchor.x,
                    ay: anchor.y,
                    ex: elbow.x,
                    ey: elbow.y,
                    y: elbow.y,
                    isRight
                };
                if (isRight) rightLabels.push(info);
                else leftLabels.push(info);

                mobileLegHTML += `
                    <div class="d2-donut-leg-item">
                        <i class="d2-dot" style="background:${s.color};"></i>
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.label)}: <strong>${esc(s.unitLabel)}</strong></span>
                    </div>
                `;
            });

            // Thuật toán tách khoảng cách tối thiểu theo trục Y (không bao giờ đè nhau)
            const layoutSide = (arr) => {
                if (!arr.length) return;
                arr.sort((a, b) => a.y - b.y);
                const MIN_GAP = 34;
                for (let i = 1; i < arr.length; i++) {
                    if (arr[i].y - arr[i - 1].y < MIN_GAP) {
                        arr[i].y = arr[i - 1].y + MIN_GAP;
                    }
                }
                const maxY = 198;
                if (arr[arr.length - 1].y > maxY) {
                    const shift = arr[arr.length - 1].y - maxY;
                    arr.forEach(item => { item.y -= shift; });
                }
                const minY = 26;
                if (arr[0].y < minY) {
                    arr[0].y = minY;
                    for (let i = 1; i < arr.length; i++) {
                        if (arr[i].y - arr[i - 1].y < MIN_GAP) arr[i].y = arr[i - 1].y + MIN_GAP;
                    }
                }
            };
            layoutSide(leftLabels);
            layoutSide(rightLabels);

            const drawCallouts = (arr) => arr.map(it => {
                const lx = it.isRight ? 310 : 110;
                const tx = it.isRight ? 315 : 105;
                const align = it.isRight ? 'start' : 'end';
                return `
                    <polyline points="${it.ax.toFixed(1)},${it.ay.toFixed(1)} ${it.ex.toFixed(1)},${it.y.toFixed(1)} ${lx},${it.y.toFixed(1)}"
                        fill="none" stroke="${it.color}" stroke-width="1.4" opacity="0.85"></polyline>
                    <circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="2.5" fill="${it.color}"></circle>
                    <text x="${tx}" y="${(it.y - 2).toFixed(1)}" text-anchor="${align}" font-size="10.5" font-weight="700" fill="#1E293B">${esc(it.label)}</text>
                    <text x="${tx}" y="${(it.y + 10.5).toFixed(1)}" text-anchor="${align}" font-size="10" font-weight="700" fill="${it.color}">${esc(it.pctText)} • ${esc(it.unitLabel)}</text>
                `;
            }).join('');

            labelsSVG = `<g class="d2-donut-label-group">${drawCallouts(leftLabels)}${drawCallouts(rightLabels)}</g>`;
        }

        const defVal = fmtNum(totalStdHours, 0);
        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">${esc(titleTxt)}</div>
                    <span class="d2-pill-soft" style="background:#FAF6EE; color:#6B6258; border:1px solid #E6DEC8;">5 đầu việc</span>
                </div>
                <div class="d2-donut-wrap">
                    <svg class="d2-donut-svg" viewBox="0 0 420 224" role="img" aria-label="${esc(titleTxt)}">
                        ${slicesSVG}
                        ${labelsSVG}
                        <text class="d2-donut-center-val" data-def="${esc(defVal)}" x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="22" font-weight="800" fill="#0F172A">${esc(defVal)}</text>
                        <text class="d2-donut-center-lbl" data-def="GIỜ CHUẨN" x="${cx}" y="${cy + 19}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64748B" letter-spacing="0.4">GIỜ CHUẨN</text>
                    </svg>
                    <div class="d2-donut-legend-mobile">${mobileLegHTML}</div>
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 2.3: XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) — Cột chồng + Đường xu hướng vàng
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
        const svgW = isYear ? 560 : 410;
        const svgH = 208;
        const padL = 38, padR = 14, padT = 18, padB = 30;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;
        const baseY = padT + plotH;

        const totals = indices.map(i => (m.monthly.direct[i] || 0) + (m.monthly.nckh[i] || 0) + (m.monthly.convert[i] || 0));
        const yMax = computeNiceYMax(Math.max(10, ...totals));
        const slotW = plotW / indices.length;
        const barW = Math.min(isYear ? 24 : 34, slotW * 0.56);

        let gridSVG = '';
        for (let g = 0; g <= 4; g++) {
            const val = (yMax / 4) * g;
            const gy = baseY - (plotH * g) / 4;
            gridSVG += `
                <line x1="${padL}" y1="${gy.toFixed(1)}" x2="${svgW - padR}" y2="${gy.toFixed(1)}"
                    stroke="${g === 0 ? '#CBD5E1' : '#EFEAE0'}" stroke-dasharray="${g === 0 ? '' : '3 3'}"></line>
                <text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="600" fill="#64748B">${Math.round(val)}</text>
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
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hDirect - 0.8).toFixed(1)}" rx="2" fill="${PALETTE.teal}"></rect>`;
            }
            if (hNckh > 0) {
                yCursor -= hNckh;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hNckh - 0.8).toFixed(1)}" rx="2" fill="${PALETTE.coral}"></rect>`;
            }
            if (hConv > 0) {
                yCursor -= hConv;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hConv - 0.8).toFixed(1)}" rx="2" fill="${PALETTE.amber}"></rect>`;
            }

            // Vạch đánh dấu nhỏ cho tháng có NCTT (tím) hoặc DG/TG (vàng đồng)
            let markerDots = '';
            if (nt > 0) markerDots += `<circle cx="${(cxBar - (dg > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 23).toFixed(1)}" r="2.7" fill="${PALETTE.purple}"></circle>`;
            if (dg > 0) markerDots += `<circle cx="${(cxBar + (nt > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 23).toFixed(1)}" r="2.7" fill="${PALETTE.gold}"></circle>`;

            trendPts.push({ x: cxBar, y: Math.max(padT, yCursor) });
            const lbl = isYear ? `T${mIdx + 1}` : `Tháng ${mIdx + 1}`;
            const tip = `<strong>Tháng ${mIdx + 1}/2027</strong><br>Giờ đứng lớp: <strong>${fmtNum(dH, 1)}h</strong><br>NCKH: <strong>${fmtNum(nH, 1)}h</strong><br>Giờ quy đổi: <strong>${fmtNum(cH, 1)}h</strong><br>Tổng giờ chuẩn: <strong>${fmtNum(pureHrs, 1)}h</strong>${nt ? `<br>NCTT: ${fmtNum(nt, 0)} ngày` : ''}${dg ? `<br>DG/TG: ${fmtNum(dg, 0)} lần` : ''}`;

            barsSVG += `
                <g class="d2-bar-hit" data-tip="${esc(tip)}">
                    <rect x="${(cxBar - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH + 26}" fill="transparent"></rect>
                    ${segs}
                    <text x="${cxBar.toFixed(1)}" y="${(baseY + 14).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">${lbl}</text>
                    ${markerDots}
                </g>
            `;
        });

        const pathD = buildSmoothPath(trendPts);
        const lineSVG = `
            <path d="${pathD}" fill="none" stroke="${PALETTE.gold}" stroke-width="2.4" stroke-linecap="round" pointer-events="none"></path>
            ${trendPts.map(pt => `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="3.4" fill="#FFFFFF" stroke="${PALETTE.gold}" stroke-width="2" pointer-events="none"></circle>`).join('')}
        `;

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027)</div>
                    <div class="d2-seg">
                        <button type="button" class="d2-seg-btn ${monthViewMode === 'h1' ? 'active' : ''}" onclick="dashSetMonthView('h1')">T1–T6</button>
                        <button type="button" class="d2-seg-btn ${monthViewMode === 'h2' ? 'active' : ''}" onclick="dashSetMonthView('h2')">T7–T12</button>
                        <button type="button" class="d2-seg-btn ${monthViewMode === 'year' ? 'active' : ''}" onclick="dashSetMonthView('year')">12T</button>
                    </div>
                </div>
                <div class="d2-trend-wrap">
                    <div class="d2-trend-scroll">
                        <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; min-width:${isYear ? '460px' : '300px'}; height:auto; display:block;">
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
     * HÀNG 3.1: LỊCH GIẢNG SẮP TỚI — Băng trượt ngang có nút (◀ ▶) đẩy qua xem tiếp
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
     * (Trưởng Khoa: Toàn Khoa 13 GV; Giảng viên: Chỉ xem số liệu cá nhân)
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
        const maxNctt = Math.max(1, ...m.staffRows.map(r => r.nctt));
        const maxDgtg = Math.max(1, ...m.staffRows.map(r => r.dgtg));

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">THỐNG KÊ CHI TIẾT (TOÀN KHOA)</div>
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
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
                    ${list.map(r => {
                        const wDirect = (r.direct / maxHrs) * 100;
                        const wConvert = (r.convert / maxHrs) * 100;
                        const wNckh = (r.nckh / maxHrs) * 100;
                        const wNctt = Math.min(100, (r.nctt / maxNctt) * 100);
                        const wDgtg = Math.min(100, (r.dgtg / maxDgtg) * 100);
                        const tip = `<strong>${esc(r.name)}</strong><br>• Giờ đứng lớp: <strong>${fmtNum(r.direct, 1)}h</strong><br>• Giờ quy đổi: <strong>${fmtNum(r.convert, 1)}h</strong><br>• NCKH: <strong>${fmtNum(r.nckh, 1)}h</strong><br>• NCTT: <strong>${fmtNum(r.nctt, 0)} ngày</strong><br>• Dự giờ &amp; TG: <strong>${fmtNum(r.dgtg, 0)} lần</strong><br><em>Tổng giờ chuẩn: ${fmtNum(r.total, 1)}h</em>`;
                        return `
                            <div class="d3-stack-row" data-tip="${esc(tip)}" onclick="switchTab('staff')">
                                <div class="d3-stack-top">
                                    <div class="d2-rank-name">${esc(r.name)}</div>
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
                <div class="d2-row-2">
                    ${renderProgress4CardHTML(m, esc)}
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
            console.warn('[addon-dashboard.js v3.1] Lỗi hiển thị:', err);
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

    function dashToggleStaffExpand() {
        staffExpanded = !staffExpanded;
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
                console.warn('[addon-dashboard.js v3.1] Chưa tìm thấy KHOA_APP sau 8 giây chờ.');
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
            dashToggleStaffExpand,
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
                        staffExpanded = false;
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
        console.error('[addon-dashboard.js v3.1] Lỗi khởi tạo:', err);
    }
})();