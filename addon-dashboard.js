/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN TRỰC QUAN — DASHBOARD 2027 (addon-dashboard.js — v2.0)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Phong cách thiết kế: Đồng bộ nhận diện ảnh mẫu (Nền kem ngà #FAF6EE,
 * thẻ trắng bo góc tinh tế, bảng màu Teal / Coral / Purple / Gold / Crimson,
 * đồ họa SVG thuần 100%, siêu nhẹ và sắc nét trên cả Máy tính & Điện thoại).
 *
 * Cách cập nhật lên GitHub Pages:
 *   1. Tải đè tệp "addon-dashboard.js" lên kho GitHub (cùng cấp index.html).
 *   2. Trong tệp index.html (gần thẻ </body>), đổi ?v=1 thành ?v=2:
 *        <script src="addon-dashboard.js?v=2"></script>
 *
 * Bố cục 4 hàng theo đúng yêu cầu điều chỉnh:
 *   - Hàng 1 (5 ô KPI có vòng tròn tiến độ mini):
 *       1. TỔNG GIỜ GIẢNG
 *       2. TỔNG GIỜ QUY ĐỔI
 *       3. TỔNG GIỜ NCKH
 *       4. TỔNG GIỜ NCTT
 *       5. TỔNG DỰ GIỜ, THAO GIẢNG
 *   - Hàng 2 (3 biểu đồ cân đối):
 *       1. TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)
 *       2. TỶ LỆ ĐẦU VIỆC TOÀN KHOA (Biểu đồ Donut kèm chú giải ngoài)
 *       3. XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) (Cột chồng + Đường xu hướng vàng)
 *   - Hàng 3 (3 khối điều hành):
 *       1. LỊCH GIẢNG SẮP TỚI + nút "Xem chi tiết" (dạng thẻ rút gọn pastel)
 *       2. ĐẦU VIỆC CHỜ DUYỆT (Lịch trình ký, nhật ký tự nhập, trùng lịch, quên MK)
 *       3. THỐNG KÊ CHI TIẾT (TOÀN KHOA) (Thanh mũi tên vàng » » >, mở rộng đủ 13 GV)
 *   - Hàng 4 (Toàn chiều rộng):
 *       SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN:
 *       Soạn Lịch giảng → Quét trùng → Ký/Phê duyệt → Xem Biểu mẫu chuẩn
 * =========================================================================
 */
(function () {
    'use strict';

    // Danh sách mã 3 giảng viên kiêm giảng tách khỏi nhóm 13 GV cơ hữu
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // 11 hạng mục giờ quy đổi theo QĐ 988 (tách bạch với Giảng trực tiếp và NCKH)
    const EXAM_GROUPS = new Set(['Chấm thi', 'Chấm Thu hoạch', 'Chấm thi TN', 'Chấm KLTN']);
    const OTHER_CONVERT_GROUPS = new Set([
        'Ra đề thi', 'Coi/Giám sát thi', 'Hướng dẫn NCTT',
        'Hướng dẫn KL', 'UVHĐ chấm TN', 'UVHĐ chấm KL', 'Chủ nhiệm Lớp'
    ]);
    const ALL_CONVERT_GROUPS = new Set([...EXAM_GROUPS, ...OTHER_CONVERT_GROUPS]);

    // Bảng màu hài hòa bám sát ảnh mẫu thiết kế
    const PALETTE = {
        crimson: '#8B1A1A',   // Đỏ cờ truyền thống (điểm nhấn nút / thương hiệu)
        teal: '#14A098',      // Xanh ngọc — Giảng dạy trực tiếp
        coral: '#F27052',     // Cam san hô — Nghiên cứu khoa học (NCKH)
        amber: '#F0A830',     // Vàng cam — Chấm thi & Giờ quy đổi (QĐ 988)
        purple: '#9466E8',    // Tím dịu — Nghiên cứu thực tế (NCTT)
        gold: '#CFA328',      // Vàng đồng — Dự giờ, Thao giảng & Đường xu hướng
        goldLight: '#E8C962',
        ink: '#0F172A',
        muted: '#64748B',
        track: '#ECE5D8'
    };

    const FORM_TARGETS = ['giogiang', 'nckh', 'nctt', 'thaogiang'];

    // Trạng thái hiển thị cục bộ (không ghi vào Google Sheets)
    let isInitialized = false;
    let initAttempts = 0;
    let isRendering = false;
    let renderDebounce = null;
    let isDemoMode = false;
    let monthViewMode = 'h1';   // 'h1' (T1-T6) | 'h2' (T7-T12) | 'year' (T1-T12)
    let staffExpanded = false;  // Mặc định hiện 4-5 GV cho cân chiều cao, bấm mở rộng đủ 13 GV
    let staffSortMode = 'total'; // 'total' | 'id'
    let staffScopeMode = 'all';  // 'all' | 'approved'
    let tooltipEl = null;

    // =========================================================================
    // 1. NẠP CSS PHONG CÁCH KEM NGÀ & BỐ CỤC 4 HÀNG (MÁY TÍNH, TABLET, MOBILE)
    // =========================================================================
    function injectDashV2Styles() {
        const old = document.getElementById('addon-dashboard-css');
        if (old) old.remove();

        const style = document.createElement('style');
        style.id = 'addon-dashboard-css';
        style.textContent = `
            /* Nền kem ngà ấm sang trọng đúng mẫu khi ở tab Tổng quan */
            .shell-scroll.dash-cream-bg,
            .shell-scroll:has(#tab-overview.active) {
                background: #FAF6EE !important;
            }
            #tab-overview {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            }
            #tab-overview .section-head {
                margin-bottom: 14px;
            }
            #tab-overview .section-title {
                font-size: 21px;
                font-weight: 800;
                color: #1E293B;
                letter-spacing: 0.2px;
            }
            #tab-overview .section-sub {
                font-size: 12.5px;
                color: #64748B;
            }
            #tab-overview .toolbar .btn {
                border-radius: 9px;
                background: #FFFFFF;
                border-color: #E2DACB;
                box-shadow: 0 1px 4px rgba(80, 50, 20, 0.05);
            }
            #tab-overview .toolbar .btn:hover {
                background: #FFFBF2;
                border-color: #C9A96E;
            }
            #tab-overview .toolbar .btn-primary {
                background: #8B1A1A !important;
                border-color: #8B1A1A !important;
                color: #FFFFFF !important;
            }
            #tab-overview .toolbar .btn-primary:hover {
                background: #6B1111 !important;
            }
            #tab-overview .toolbar .btn-green {
                background: #ECFDF5 !important;
                border-color: #6EE7B7 !important;
                color: #047857 !important;
            }
            #tab-overview .toolbar .btn-amber {
                background: #FFFBEB !important;
                border-color: #FCD34D !important;
                color: #92400E !important;
            }

            /* Ẩn gọn khung KPI / Progress / Table gốc nhưng giữ nguyên trong DOM để không lỗi index.html */
            #tab-overview .dash-orig-hidden {
                display: none !important;
            }

            /* Dải nhắc khi đang xem thử dữ liệu mẫu */
            .dash-demo-banner {
                display: none;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding: 8px 14px;
                margin-bottom: 12px;
                border-radius: 10px;
                background: #FFFBEB;
                border: 1.5px solid #F59E0B;
                color: #92400E;
                font-size: 12.5px;
            }
            .dash-demo-banner.show { display: flex; }

            /* Khung thẻ trắng mềm dùng chung */
            .d2-card {
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-radius: 14px;
                box-shadow: 0 3px 14px rgba(80, 55, 25, 0.055);
                padding: 15px 16px;
                display: flex;
                flex-direction: column;
                min-width: 0;
                transition: box-shadow 0.18s ease, transform 0.18s ease;
            }
            .d2-card:hover {
                box-shadow: 0 6px 20px rgba(80, 55, 25, 0.09);
            }
            .d2-card-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                margin-bottom: 11px;
            }
            .d2-card-title {
                font-size: 12.5px;
                font-weight: 800;
                color: #1E293B;
                text-transform: uppercase;
                letter-spacing: 0.35px;
                line-height: 1.3;
            }
            .d2-card-link {
                border: none;
                background: #FAF6EE;
                color: #8B1A1A;
                border: 1px solid #E5D9C3;
                border-radius: 999px;
                padding: 3px 10px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.15s ease, color 0.15s ease;
            }
            .d2-card-link:hover {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
            }

            /* Nút chuyển nhỏ gọn (T1-T6 / T7-T12 / Cả năm) */
            .d2-seg {
                display: inline-flex;
                background: #F4EFE6;
                padding: 2px;
                border-radius: 8px;
                gap: 2px;
            }
            .d2-seg-btn {
                border: none;
                background: transparent;
                padding: 3px 7px;
                border-radius: 6px;
                font-size: 10.5px;
                font-weight: 700;
                color: #64748B;
                cursor: pointer;
                transition: background 0.14s ease, color 0.14s ease;
            }
            .d2-seg-btn.active {
                background: #8B1A1A;
                color: #FFFFFF;
                box-shadow: 0 1px 4px rgba(139, 26, 26, 0.28);
            }

            /* -------------------------------------------------
               HÀNG 1: 5 Ô KPI KÈM VÒNG TRÒN TIẾN ĐỘ MINI
               ------------------------------------------------- */
            .d2-row-1 {
                display: grid;
                grid-template-columns: repeat(5, minmax(0, 1fr));
                gap: 12px;
                margin-bottom: 14px;
            }
            .d2-kpi-card {
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-radius: 14px;
                padding: 13px 13px 12px 15px;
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
                font-size: 10.5px;
                font-weight: 800;
                color: #334155;
                text-transform: uppercase;
                letter-spacing: 0.25px;
                line-height: 1.3;
                margin-bottom: 8px;
                min-height: 27px;
                display: flex;
                align-items: flex-start;
            }
            .d2-kpi-mid {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            .d2-kpi-nums {
                min-width: 0;
                flex: 1;
            }
            .d2-kpi-main {
                font-size: 22px;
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
                width: 52px;
                height: 52px;
                flex-shrink: 0;
            }
            .d2-kpi-ring-arc {
                transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .d2-kpi-foot {
                margin-top: 8px;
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

            /* -------------------------------------------------
               HÀNG 2: 3 BIỂU ĐỒ (TIẾN ĐỘ | DONUT | XU HƯỚNG)
               ------------------------------------------------- */
            .d2-row-2 {
                display: grid;
                grid-template-columns: 1.05fr 1fr 1.18fr;
                gap: 14px;
                margin-bottom: 14px;
                align-items: stretch;
            }
            .d2-prog-list {
                display: flex;
                flex-direction: column;
                gap: 14px;
                flex: 1;
                justify-content: center;
            }
            .d2-prog-item {
                cursor: pointer;
                padding: 3px 4px;
                border-radius: 8px;
                transition: background 0.14s ease;
            }
            .d2-prog-item:hover {
                background: #FAF6EE;
            }
            .d2-prog-top {
                display: flex;
                align-items: baseline;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 6px;
            }
            .d2-prog-name {
                font-size: 12px;
                font-weight: 700;
                color: #334155;
                line-height: 1.25;
            }
            .d2-prog-val {
                font-size: 11.5px;
                font-weight: 700;
                color: #1E293B;
                white-space: nowrap;
            }
            .d2-prog-val span {
                color: #64748B;
                font-weight: 600;
            }
            .d2-prog-track {
                width: 100%;
                height: 10px;
                background: #EFEAE0;
                border-radius: 999px;
                overflow: hidden;
            }
            .d2-prog-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.7s cubic-bezier(0.22, 1, 0.36, 1);
            }

            /* Biểu đồ Donut có chú giải xung quanh */
            .d2-donut-wrap {
                flex: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
            }
            .d2-donut-svg {
                width: 100%;
                max-width: 390px;
                height: auto;
                display: block;
                overflow: visible;
            }
            .d2-donut-arc {
                cursor: pointer;
                transition: opacity 0.15s ease, stroke-width 0.15s ease;
            }
            .d2-donut-arc:hover,
            .d2-donut-arc.is-hl {
                opacity: 0.88;
                stroke-width: 31;
            }
            .d2-donut-legend-mobile {
                display: none;
                width: 100%;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 6px 10px;
                margin-top: 8px;
            }
            .d2-dl-item {
                display: flex;
                align-items: center;
                gap: 6px;
                font-size: 11px;
                color: #334155;
                font-weight: 600;
                min-width: 0;
            }
            .d2-dot {
                width: 9px;
                height: 9px;
                border-radius: 3px;
                flex-shrink: 0;
            }

            /* Biểu đồ cột chồng + đường xu hướng */
            .d2-trend-wrap {
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: center;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .d2-trend-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 8px 12px;
                font-size: 10.5px;
                color: #475569;
                font-weight: 600;
                margin-top: 6px;
                justify-content: center;
            }
            .d2-trend-legend span {
                display: inline-flex;
                align-items: center;
                gap: 4px;
            }
            .d2-bar-seg {
                cursor: pointer;
                transition: opacity 0.14s ease;
            }
            .d2-bar-seg:hover { opacity: 0.82; }

            /* -------------------------------------------------
               HÀNG 3: LỊCH SẮP TỚI | CHỜ DUYỆT | THỐNG KÊ GV
               ------------------------------------------------- */
            .d2-row-3 {
                display: grid;
                grid-template-columns: 1.25fr 0.95fr 1.05fr;
                gap: 14px;
                margin-bottom: 14px;
                align-items: stretch;
            }

            /* Thẻ rút gọn lịch giảng sắp tới */
            .d2-upcoming-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 9px;
                flex: 1;
            }
            .d2-up-card {
                border-radius: 10px;
                padding: 10px 10px 9px;
                border: 1px solid #E2E8F0;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 6px;
                cursor: pointer;
                min-width: 0;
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
            .d2-up-date {
                font-size: 11px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
            }
            .d2-up-title {
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                line-height: 1.3;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }
            .d2-up-gv {
                font-size: 11px;
                color: #475569;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-up-badge {
                align-self: flex-start;
                padding: 2px 8px;
                border-radius: 6px;
                font-size: 10px;
                font-weight: 800;
            }
            .d2-up-badge.st-live { background: #D1FAE5; color: #047857; }
            .d2-up-badge.st-approved { background: #DBEAFE; color: #1D4ED8; }
            .d2-up-badge.st-pending { background: #FEF3C7; color: #B45309; }
            .d2-up-badge.st-draft { background: #E2E8F0; color: #475569; }

            /* Đầu việc chờ duyệt */
            .d2-pending-list {
                display: flex;
                flex-direction: column;
                gap: 7px;
                flex: 1;
            }
            .d2-pend-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 10px;
                border-radius: 9px;
                background: #FAF6EE;
                border: 1px solid #ECE2D0;
                cursor: pointer;
                transition: border-color 0.14s ease, background 0.14s ease;
            }
            .d2-pend-item:hover {
                border-color: #8B1A1A;
                background: #FEF2F2;
            }
            .d2-pend-ico {
                width: 28px;
                height: 28px;
                border-radius: 8px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 13px;
                flex-shrink: 0;
            }
            .d2-pend-txt {
                min-width: 0;
                flex: 1;
            }
            .d2-pend-name {
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-pend-meta {
                font-size: 10.5px;
                color: #64748B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-pend-btn {
                border: 1px solid #10B981;
                background: #ECFDF5;
                color: #047857;
                font-size: 10.5px;
                font-weight: 800;
                padding: 3px 8px;
                border-radius: 6px;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d2-pend-btn:hover {
                background: #059669;
                color: #FFFFFF;
            }
            .d2-pend-btn.is-warn {
                border-color: #F59E0B;
                background: #FFFBEB;
                color: #B45309;
            }
            .d2-pend-btn.is-red {
                border-color: #EF4444;
                background: #FEF2F2;
                color: #B91C1C;
            }

            /* Thống kê chi tiết — Thanh mũi tên vàng » » > */
            .d2-rank-list {
                display: flex;
                flex-direction: column;
                gap: 9px;
                flex: 1;
                justify-content: center;
            }
            .d2-rank-row {
                display: grid;
                grid-template-columns: minmax(115px, 1.2fr) 104px 48px;
                align-items: center;
                gap: 8px;
                padding: 4px 5px;
                border-radius: 7px;
                cursor: pointer;
                transition: background 0.14s ease;
            }
            .d2-rank-row:hover {
                background: #FAF6EE;
            }
            .d2-rank-name {
                font-size: 11.8px;
                font-weight: 700;
                color: #1E293B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d2-rank-hours {
                text-align: right;
                font-size: 12px;
                font-weight: 800;
                color: #1E293B;
                white-space: nowrap;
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
                gap: 10px;
            }
            .d2-step {
                display: flex;
                align-items: center;
                gap: 11px;
                padding: 11px 13px;
                border-radius: 11px;
                border: 1.5px solid #ECE2D0;
                background: #FAF6EE;
                cursor: pointer;
                text-align: left;
                transition: border-color 0.16s ease, background 0.16s ease, transform 0.16s ease;
            }
            .d2-step:hover {
                border-color: #8B1A1A;
                background: #FEF2F2;
                transform: translateY(-2px);
            }
            .d2-step-num {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                background: #8B1A1A;
                color: #FFFFFF;
                font-size: 13.5px;
                font-weight: 800;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                box-shadow: 0 3px 8px rgba(139, 26, 26, 0.28);
            }
            .d2-step.s-teal .d2-step-num { background: #14A098; box-shadow: 0 3px 8px rgba(20, 160, 152, 0.3); }
            .d2-step.s-warn .d2-step-num { background: #DC2626; box-shadow: 0 3px 8px rgba(220, 38, 38, 0.32); }
            .d2-step.s-amber .d2-step-num { background: #D97706; box-shadow: 0 3px 8px rgba(217, 119, 6, 0.3); }
            .d2-step.s-green .d2-step-num { background: #059669; box-shadow: 0 3px 8px rgba(5, 150, 105, 0.3); }
            .d2-step-info {
                min-width: 0;
                flex: 1;
            }
            .d2-step-name {
                font-size: 13px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
            }
            .d2-step-sub {
                font-size: 11px;
                color: #64748B;
                margin-top: 2px;
                line-height: 1.25;
            }
            .d2-step-pill {
                padding: 2.5px 8px;
                border-radius: 999px;
                font-size: 10.5px;
                font-weight: 800;
                background: #E2E8F0;
                color: #334155;
                flex-shrink: 0;
                white-space: nowrap;
            }
            .d2-step-pill.hot {
                background: #FEE2E2;
                color: #B91C1C;
                animation: d2Pulse 1.8s infinite;
            }
            .d2-step-pill.amber { background: #FEF3C7; color: #92400E; }
            .d2-step-pill.ok { background: #D1FAE5; color: #047857; }
            @keyframes d2Pulse {
                0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.35); }
                50% { box-shadow: 0 0 0 5px rgba(220, 38, 38, 0); }
            }
            .d2-flow-arrow {
                color: #CFA328;
                font-size: 20px;
                font-weight: 900;
                user-select: none;
                text-align: center;
            }

            /* Trạng thái trống gọn đẹp */
            .d2-empty {
                text-align: center;
                padding: 18px 10px;
                color: #64748B;
                font-size: 12px;
                background: #FAF6EE;
                border: 1px dashed #DFD4BE;
                border-radius: 9px;
                flex: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 4px;
            }

            /* Hộp chú thích (Tooltip) nổi */
            #dash-tooltip {
                position: fixed;
                z-index: 10150;
                pointer-events: none;
                background: rgba(15, 23, 42, 0.96);
                color: #FFFFFF;
                border: 1px solid #CFA328;
                border-radius: 9px;
                padding: 8px 11px;
                font-size: 11.5px;
                line-height: 1.45;
                box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
                max-width: 265px;
                opacity: 0;
                transform: translateY(4px);
                transition: opacity 0.12s ease, transform 0.12s ease;
            }
            #dash-tooltip.show { opacity: 1; transform: translateY(0); }
            #dash-tooltip strong { color: #FDE68A; }

            /* -------------------------------------------------
               RESPONSIVE: TABLET & ĐIỆN THOẠI
               ------------------------------------------------- */
            @media (max-width: 1180px) {
                .d2-row-1 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                .d2-row-2 { grid-template-columns: 1fr 1fr; }
                .d2-row-2 > .d2-card:last-child { grid-column: 1 / -1; }
                .d2-row-3 { grid-template-columns: 1fr 1fr; }
                .d2-row-3 > .d2-card:first-child { grid-column: 1 / -1; }
                .d2-flow-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .d2-flow-arrow { display: none; }
            }

            @media (max-width: 768px) {
                #tab-overview .section-title { font-size: 19px; }
                .d2-row-1 {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 9px;
                }
                .d2-row-1 > .d2-kpi-card:first-child {
                    grid-column: 1 / -1;
                }
                .d2-kpi-title { min-height: auto; font-size: 10px; }
                .d2-kpi-main { font-size: 20px; }
                .d2-kpi-ring { width: 46px; height: 46px; }

                .d2-row-2,
                .d2-row-3,
                .d2-upcoming-grid,
                .d2-flow-grid {
                    grid-template-columns: 1fr;
                }
                .d2-donut-label-group { display: none; }
                .d2-donut-legend-mobile { display: grid; }
                .d2-donut-svg { max-width: 210px; }
                .d2-rank-row {
                    grid-template-columns: minmax(105px, 1fr) 92px 44px;
                }
            }

            @media print {
                .shell-scroll, #tab-overview {
                    background: #FAF6EE !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
                #dash-tooltip, .dash-demo-banner, .d2-seg, #btn-dash-demo-toggle, #btn-dash-export {
                    display: none !important;
                }
                .d2-card, .d2-kpi-card, .d2-up-card, .d2-step {
                    box-shadow: none !important;
                    break-inside: avoid;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH (TOOLTIP, SỐ LIỆU, ĐỊNH DẠNG CHỨC DANH, NGÀY THỨ)
    // =========================================================================
    function ensureTooltip() {
        if (tooltipEl) return tooltipEl;
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'dash-tooltip';
        document.body.appendChild(tooltipEl);
        return tooltipEl;
    }

    function showTooltip(ev, html) {
        const el = ensureTooltip();
        el.innerHTML = html;
        el.classList.add('show');
        moveTooltip(ev);
    }

    function moveTooltip(ev) {
        if (!tooltipEl || !tooltipEl.classList.contains('show')) return;
        const pad = 12;
        const rect = tooltipEl.getBoundingClientRect();
        let x = (ev.clientX || 0) + 14;
        let y = (ev.clientY || 0) - rect.height - 12;
        if (x + rect.width + pad > window.innerWidth) {
            x = Math.max(pad, window.innerWidth - rect.width - pad);
        }
        if (y < pad) {
            y = (ev.clientY || 0) + 16;
        }
        tooltipEl.style.left = x + 'px';
        tooltipEl.style.top = y + 'px';
    }

    function hideTooltip() {
        if (tooltipEl) tooltipEl.classList.remove('show');
    }

    function bindTooltip(el, html) {
        if (!el || !html) return;
        el.addEventListener('mouseenter', ev => showTooltip(ev, html));
        el.addEventListener('mousemove', moveTooltip);
        el.addEventListener('mouseleave', hideTooltip);
    }

    function fmtNum(v, dec) {
        const n = Number(v);
        if (!isFinite(n)) return '0';
        const d = dec !== undefined ? dec : 1;
        const r = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function parseAnyNum(raw) {
        const s = String(raw || '').trim();
        if (!s) return 0;
        if (s.includes('.') && s.includes(',')) {
            if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
                return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
            }
            return parseFloat(s.replace(/,/g, '')) || 0;
        }
        return parseFloat(s.replace(',', '.')) || 0;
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

    function formatDisplayLecturer(gvOrName, addRoleSuffix) {
        const APP = window.KHOA_APP;
        const st = APP && APP.getState ? APP.getState() : null;
        let gv = null;
        if (typeof gvOrName === 'object' && gvOrName) {
            gv = gvOrName;
        } else if (gvOrName && st && Array.isArray(st.lecturers)) {
            const p = extractPureName(gvOrName);
            gv = st.lecturers.find(l => extractPureName(l.name) === p) || null;
        }
        if (!gv) return String(gvOrName || '—');
        let raw = String(gv.name || '').trim();
        if (!/\b(GVC|GV)\b/i.test(raw) && !gv.isHead) {
            const rankStr = String(gv.rank || '');
            const tag = /\bGVC\b/i.test(rankStr) ? 'GVC' : (/\bGV\b/i.test(rankStr) ? 'GV' : '');
            if (tag) {
                const m = raw.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
                raw = m ? `${m[1]} ${tag} ${m[2]}` : `${tag} ${raw}`;
            }
        }
        if (addRoleSuffix && gv.isHead && !/trưởng khoa/i.test(raw)) {
            raw += ' (Trưởng khoa)';
        }
        return raw;
    }

    function getLogHours(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
            return Number(lg.qdCalc.personalHours);
        }
        return Number(lg.qty) || Number(lg.hours) || Number(lg.amount) || 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        if (isFinite(Number(lg.days)) && Number(lg.days) > 0) return Number(lg.days);
        if (isFinite(Number(lg.qty)) && Number(lg.qty) > 0) return Number(lg.qty);
        if (lg.fromDate && lg.toDate) {
            const d1 = new Date(lg.fromDate);
            const d2 = new Date(lg.toDate);
            if (!isNaN(d1) && !isNaN(d2) && d2 >= d1) {
                return Math.round((d2 - d1) / 86400000) + 1;
            }
        }
        return 0;
    }

    function getMonthFromISO(iso) {
        if (!iso || typeof iso !== 'string') return -1;
        const m = iso.match(/^(\d{4})-(\d{1,2})/);
        if (!m) return -1;
        const mm = Number(m[2]);
        return (mm >= 1 && mm <= 12) ? mm - 1 : -1;
    }

    function fmtWeekdayShortDate(iso) {
        if (!iso) return '';
        const parts = String(iso).split('-');
        if (parts.length < 3) return iso;
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
        const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
        const dd = String(parts[2]).padStart(2, '0');
        const mm = String(parts[1]).padStart(2, '0');
        return `${days[d.getDay()] || ''} ${dd}/${mm}`;
    }

    // =========================================================================
    // 3. CHUẨN BỊ KHUNG DOM TRÊN #tab-overview (GIỮ NGUYÊN THẺ GỐC CỦA APP)
    // =========================================================================
    function ensureDashboardDOM() {
        const tab = document.getElementById('tab-overview');
        if (!tab) return false;

        // Nút công cụ khớp mẫu: [👁️ Xem thử mẫu] [⬇ Xuất báo cáo] [📅 Tải lịch .ics] [+ Tự nhập giờ]
        const toolbar = tab.querySelector('.section-head .toolbar');
        if (toolbar) {
            if (!document.getElementById('btn-dash-export')) {
                const btnExp = document.createElement('button');
                btnExp.type = 'button';
                btnExp.id = 'btn-dash-export';
                btnExp.className = 'btn';
                btnExp.title = 'In / Xuất báo cáo Tổng quan trực quan';
                btnExp.textContent = '⬇ Xuất báo cáo';
                btnExp.onclick = function () { window.print(); };
                toolbar.insertBefore(btnExp, toolbar.firstChild);
            }
            if (!document.getElementById('btn-dash-demo-toggle')) {
                const btnDemo = document.createElement('button');
                btnDemo.type = 'button';
                btnDemo.id = 'btn-dash-demo-toggle';
                btnDemo.className = 'btn btn-amber';
                btnDemo.title = 'Xem thử giao diện với số liệu mẫu minh họa (không ghi vào Google Sheets)';
                btnDemo.textContent = '👁️ Xem thử mẫu';
                btnDemo.onclick = dashToggleDemo;
                toolbar.insertBefore(btnDemo, toolbar.firstChild);
            }
        }

        // Dải nhắc chế độ xem thử mẫu
        const kpiStrip = tab.querySelector('.kpi-strip');
        if (kpiStrip && !document.getElementById('dash-demo-banner')) {
            const banner = document.createElement('div');
            banner.id = 'dash-demo-banner';
            banner.className = 'dash-demo-banner';
            banner.innerHTML = `
                <div>
                    <strong>👁️ ĐANG XEM SỐ LIỆU MẪU MINH HỌA (trình chiếu / báo cáo)</strong> — Dữ liệu thật trên Google Sheets vẫn giữ nguyên an toàn 100%.
                </div>
                <button type="button" class="btn btn-sm btn-primary" onclick="dashToggleDemo()">Quay lại Số liệu thật</button>
            `;
            tab.insertBefore(banner, kpiStrip);
        }

        // Ẩn gọn 2 khối gốc để giữ nguyên ID phục vụ renderOverview() của index.html
        if (kpiStrip) kpiStrip.classList.add('dash-orig-hidden');
        const origGrid = tab.querySelector('.grid-2');
        if (origGrid) origGrid.classList.add('dash-orig-hidden');

        // Tạo vùng chứa duy nhất cho toàn bộ bố cục 4 hàng mới
        if (!document.getElementById('dash-visual-root')) {
            const root = document.createElement('div');
            root.id = 'dash-visual-root';
            if (kpiStrip) tab.insertBefore(root, kpiStrip);
            else tab.appendChild(root);
        }

        // Hỗ trợ nền kem ngà cho trình duyệt cũ không hỗ trợ :has()
        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) {
            scrollWrap.classList.toggle('dash-cream-bg', tab.classList.contains('active'));
        }

        return true;
    }

    // =========================================================================
    // 4. ĐỌC ĐỊNH MỨC CHUẨN TỪ #ov-progress-list & GOM SỐ LIỆU THỰC TẾ
    // =========================================================================
    function readRealProgressQuotas() {
        const defaults = [
            { label: 'Giờ chuẩn Giảng dạy (Trực tiếp + Quy đổi)', done: 0, quota: 1, unit: 'giờ', pct: 0 },
            { label: 'Nghiên cứu khoa học (QĐ 988)', done: 0, quota: 1, unit: 'giờ', pct: 0 },
            { label: 'Nghiên cứu thực tế (NCTT)', done: 0, quota: 1, unit: 'ngày', pct: 0 },
            { label: 'Dự giờ & Thao giảng', done: 0, quota: 1, unit: 'lần', pct: 0 }
        ];
        const container = document.getElementById('ov-progress-list');
        if (!container) return defaults;

        const items = Array.from(container.querySelectorAll('.progress-item'));
        if (!items.length) return defaults;

        return items.slice(0, 4).map((el, i) => {
            const top = el.querySelector('.progress-top');
            const spans = top ? Array.from(top.querySelectorAll('span')) : [];
            const rawStat = spans[1] ? spans[1].textContent.trim() : '';
            const m = rawStat.match(/([\d.,]+)\s*\/\s*([\d.,]+)\s*([^\(]+?)\s*\(([\d.,]+)\s*%\)/);
            return {
                label: defaults[i].label,
                done: m ? parseAnyNum(m[1]) : 0,
                quota: m ? Math.max(0.1, parseAnyNum(m[2])) : defaults[i].quota,
                unit: m ? m[3].trim() : defaults[i].unit,
                pct: m ? parseAnyNum(m[4]) : 0
            };
        });
    }

    function buildDemoMetrics(isPriv, curUser) {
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

        return {
            isDemo: true,
            isPrivileged: isPriv,
            // 5 chỉ số Hàng 1
            directHours: 980,
            directQuota: 1842,
            directSessions: 128,
            convertHours: 180,
            convertQuota: 420,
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
            // 4 đầu việc QĐ 988 Hàng 2.1
            progress4: [
                { label: 'Giờ chuẩn Giảng dạy (Trực tiếp + Quy đổi)', done: 1160, quota: 2262, unit: 'giờ', pct: 51.3, color: PALETTE.teal, targetForm: 'giogiang' },
                { label: 'Nghiên cứu khoa học (QĐ 988)', done: 704, quota: 1220, unit: 'giờ', pct: 57.7, color: PALETTE.coral, targetForm: 'nckh' },
                { label: 'Nghiên cứu thực tế (NCTT)', done: 115, quota: 185, unit: 'ngày', pct: 62.2, color: PALETTE.purple, targetForm: 'nctt' },
                { label: 'Dự giờ & Thao giảng', done: 18, quota: 35, unit: 'lần', pct: 51.4, color: PALETTE.gold, targetForm: 'thaogiang' }
            ],
            // Dữ liệu tháng Hàng 2.3 (12 tháng)
            monthly: {
                direct:  [48, 66, 92, 64, 72, 102, 54, 70, 86, 68, 52, 26],
                nckh:    [26, 32, 42, 34, 40, 50,  28, 36, 44, 38, 30, 18],
                convert: [16, 24, 24, 20, 22, 34,  14, 18, 26, 22, 16, 12],
                nctt:    [10, 16, 18, 14, 18, 20,  10, 12, 16, 14, 10, 6],
                dgtg:    [6,  8,  10, 8,  10, 12,  6,  8,  10, 8,  6,  4]
            },
            // Lịch giảng sắp tới Hàng 3.1
            upcoming: [
                {
                    schedId: '', dateLabel: 'Thứ Ba 05/01 | Sáng',
                    title: 'Bài 1: Phát triển kinh tế thị trường định hướng XHCN',
                    lecturer: 'ThS. GVC Dương Trung Kiên',
                    state: 'live', statusLabel: 'Đang giảng'
                },
                {
                    schedId: '', dateLabel: 'Thứ Tư 06/01 | Chiều',
                    title: 'Bài 2: Đẩy mạnh CNH, HĐH gắn với kinh tế tri thức',
                    lecturer: 'ThS. GV Dương Thị Thùy Dung',
                    state: 'approved', statusLabel: 'Đã duyệt'
                },
                {
                    schedId: '', dateLabel: 'Thứ Sáu 08/01 | Sáng',
                    title: 'Bài 5: Chính sách dân tộc, tôn giáo',
                    lecturer: 'TS. Lê Văn Minh',
                    state: 'pending', statusLabel: 'Chờ duyệt'
                }
            ],
            // Đầu việc chờ duyệt Hàng 3.2
            pendingItems: [
                { type: 'sched', title: 'Lịch lớp TCLLCT K6A (Học phần B.II)', meta: '12 buổi • Trình ký bởi Phó TK', badge: 'Duyệt', badgeCls: 'is-warn', action: `switchTab('schedule')` },
                { type: 'log', title: 'Chấm thi viết Hết phần B.I (K5B)', meta: 'ThS. GVC Hoàng Thị Yến • 10 giờ quy đổi', badge: 'Chờ duyệt', badgeCls: '', action: `switchTab('logs')` },
                { type: 'log', title: 'Đề tài NCKH cấp cơ sở 2027', meta: 'ThS. GV Nguyễn Đình Cơ • 40 giờ NCKH', badge: 'Chờ duyệt', badgeCls: '', action: `switchTab('logs')` }
            ],
            // Thống kê chi tiết Hàng 3.3
            staffRows: demoStaff,
            personalRows: [
                { label: 'Giảng trực tiếp trên lớp', value: 98, unit: 'h', color: PALETTE.teal },
                { label: 'Giờ quy đổi (Chấm thi / CNL)', value: 24, unit: 'h', color: PALETTE.amber },
                { label: 'Nghiên cứu khoa học (NCKH)', value: 40, unit: 'h', color: PALETTE.coral },
                { label: 'Nghiên cứu thực tế (NCTT)', value: 12, unit: ' ngày', color: PALETTE.purple },
                { label: 'Dự giờ & Thao giảng', value: 2, unit: ' lần', color: PALETTE.gold }
            ],
            // Số liệu Hàng 4 (Quy trình khép kín)
            schedCounts: { total: 16, draft: 2, pending: 1, approved: 13, conflicts: 0 },
            pendingTotalCount: 3,
            avgPct: 56,
            userLabel: curUser ? formatDisplayLecturer(curUser, true) : 'TS. Lê Văn Minh'
        };
    }

    function computeRealMetrics(APP) {
        const st = APP.getState();
        const u = APP.getCurrentUser();
        const isPriv = !!(u && (APP.isAdminOrTechSupport(u) || u.isHead || u.isTech || u.id === 'GV01' || u.id === 'GV13'));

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
        const pendingItems = [];
        const todayISO = (typeof APP.formatDateLocalISO === 'function')
            ? APP.formatDateLocalISO(new Date())
            : new Date().toISOString().slice(0, 10);

        let directHours = 0;
        let directSessions = 0;

        // 1. Quét toàn bộ lịch giảng
        (Array.isArray(st.schedules) ? st.schedules : []).forEach(sc => {
            if (!sc) return;
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            const involvesMe = isPriv || sessions.some(s => {
                const gv = matchCoreGv(s && s.lecturer);
                return gv && u && gv.id === u.id;
            });

            if (involvesMe) {
                schedCounts.total++;
                if (sc.status === 'Đã duyệt') schedCounts.approved++;
                else if (sc.status === 'Chờ duyệt') {
                    schedCounts.pending++;
                    pendingItems.push({
                        type: 'sched',
                        title: `Lịch ${sc.className || 'lớp học'} (${sc.hp === 'CT_CU' ? 'CT cũ' : sc.hp})`,
                        meta: `${sessions.length} buổi • ${typeof APP.campusLabel === 'function' ? APP.campusLabel(sc.campus) : (sc.campus || '')}`,
                        badge: isPriv ? 'Ký duyệt' : 'Chờ duyệt',
                        badgeCls: 'is-warn',
                        action: `if(typeof selectSchedule==='function') selectSchedule('${APP.esc(sc.id)}'); switchTab('schedule');`
                    });
                } else {
                    schedCounts.draft++;
                }

                if (typeof APP.getScheduleConflictsSummary === 'function') {
                    try {
                        const sum = APP.getScheduleConflictsSummary(sc);
                        if (sum && sum.red && sum.red.length) {
                            schedCounts.conflicts += sum.red.length;
                            pendingItems.unshift({
                                type: 'conflict',
                                title: `Cảnh báo trùng: ${sc.className}`,
                                meta: `${sum.red.length} buổi bị trùng giờ cần đổi ĐG2/DP`,
                                badge: `${sum.red.length} trùng`,
                                badgeCls: 'is-red',
                                action: `if(typeof selectSchedule==='function') selectSchedule('${APP.esc(sc.id)}'); switchTab('schedule');`
                            });
                        }
                    } catch (e) {}
                }
            }

            sessions.forEach(s => {
                if (!s) return;
                const hrs = Number(s.hours) || 0;
                const gvObj = matchCoreGv(s.lecturer);
                const isMine = !!(gvObj && u && gvObj.id === u.id);

                // Thu thập danh sách buổi sắp tới (gồm cả GV mời giảng nếu Trưởng khoa xem)
                if (isPriv || isMine) {
                    const isSelf = /tự nghiên cứu/i.test(String(s.content || s.lecturer || ''));
                    if (!isSelf && s.date) {
                        const stKey = (s.date === todayISO || (sc.fromDate <= todayISO && sc.toDate >= todayISO && sc.status === 'Đã duyệt'))
                            ? 'live'
                            : (sc.status === 'Đã duyệt' ? 'approved' : (sc.status === 'Chờ duyệt' ? 'pending' : 'draft'));
                        const stLabel = stKey === 'live' ? 'Đang giảng' : (sc.status || 'Nháp');
                        upcomingPool.push({
                            schedId: sc.id,
                            date: s.date,
                            sessionOrder: s.session === 'C' ? 1 : 0,
                            dateLabel: `${fmtWeekdayShortDate(s.date)} | ${s.session === 'C' ? 'Chiều' : 'Sáng'}`,
                            title: String(s.content || 'Nội dung bài giảng'),
                            lecturer: gvObj ? formatDisplayLecturer(gvObj, false) : (s.lecturer || '—'),
                            state: stKey,
                            statusLabel: stLabel
                        });
                    }
                }

                // Thống kê giờ chỉ tính 13 GV cơ hữu Khoa XDĐ
                if (!gvObj) return;
                if (!isPriv && !isMine) return;

                if (sc.status === 'Đã duyệt') {
                    directHours += hrs;
                    directSessions++;
                }
                if (staffScopeMode === 'all' || sc.status === 'Đã duyệt') {
                    staffAgg[gvObj.id].direct += hrs;
                }
                const mIdx = getMonthFromISO(s.date);
                if (mIdx >= 0 && mIdx < 12 && (staffScopeMode === 'all' || sc.status === 'Đã duyệt')) {
                    monthly.direct[mIdx] += hrs;
                }
            });
        });

        // Sắp xếp buổi sắp tới: ưu tiên date >= todayISO
        upcomingPool.sort((a, b) => a.date.localeCompare(b.date) || (a.sessionOrder - b.sessionOrder));
        const futureOnly = upcomingPool.filter(x => x.date >= todayISO);
        const upcoming = (futureOnly.length ? futureOnly : upcomingPool.slice(-3)).slice(0, 3);

        // 2. Quét toàn bộ nhật ký tự nhập
        let examHours = 0, otherConvertHours = 0, nckhHours = 0, nckhCount = 0;
        let ncttDays = 0, ncttTrips = 0, dgCount = 0, tgCount = 0;

        (Array.isArray(st.logs) ? st.logs : []).forEach(lg => {
            if (!lg || !coreById[lg.gvId]) return;
            const isMine = !!(u && lg.gvId === u.id);
            if (!isPriv && !isMine) return;

            const isApproved = lg.status === 'Đã duyệt';
            const hrs = getLogHours(lg);
            const mIdx = getMonthFromISO(lg.date || lg.fromDate);
            const includeInChart = staffScopeMode === 'all' || isApproved;

            if (!isApproved) {
                const gvName = coreById[lg.gvId] ? formatDisplayLecturer(coreById[lg.gvId], false) : lg.gvId;
                const valTxt = lg.group === 'NCTT'
                    ? `${fmtNum(getNcttDays(lg), 0)} ngày`
                    : ((lg.group === 'Dự giờ' || lg.group === 'Thao giảng') ? '1 lần' : `${fmtNum(hrs, 1)}h`);
                pendingItems.push({
                    type: 'log',
                    logId: lg.id,
                    title: `${lg.group}: ${lg.detail || lg.className || 'Đầu việc kê khai'}`,
                    meta: `${gvName} • ${valTxt}`,
                    badge: isPriv ? '✓ Duyệt' : 'Chờ duyệt',
                    badgeCls: '',
                    action: isPriv
                        ? `if(typeof quickApproveLog==='function'){ quickApproveLog('${APP.esc(lg.id)}'); } else { switchTab('logs'); }`
                        : `switchTab('logs');`
                });
            }

            if (EXAM_GROUPS.has(lg.group)) {
                if (isApproved) examHours += hrs;
                if (includeInChart) {
                    staffAgg[lg.gvId].convert += hrs;
                    if (mIdx >= 0 && mIdx < 12) monthly.convert[mIdx] += hrs;
                }
            } else if (OTHER_CONVERT_GROUPS.has(lg.group)) {
                if (isApproved) otherConvertHours += hrs;
                if (includeInChart) {
                    staffAgg[lg.gvId].convert += hrs;
                    if (mIdx >= 0 && mIdx < 12) monthly.convert[mIdx] += hrs;
                }
            } else if (lg.group === 'NCKH') {
                if (isApproved) { nckhHours += hrs; nckhCount++; }
                if (includeInChart) {
                    staffAgg[lg.gvId].nckh += hrs;
                    if (mIdx >= 0 && mIdx < 12) monthly.nckh[mIdx] += hrs;
                }
            } else if (lg.group === 'NCTT') {
                const days = getNcttDays(lg);
                if (isApproved) { ncttDays += days; ncttTrips++; }
                if (includeInChart) {
                    staffAgg[lg.gvId].nctt += days;
                    if (mIdx >= 0 && mIdx < 12) monthly.nctt[mIdx] += days;
                }
            } else if (lg.group === 'Dự giờ') {
                if (isApproved) dgCount++;
                if (includeInChart) {
                    staffAgg[lg.gvId].dgtg += 1;
                    if (mIdx >= 0 && mIdx < 12) monthly.dgtg[mIdx] += 1;
                }
            } else if (lg.group === 'Thao giảng') {
                if (isApproved) tgCount++;
                if (includeInChart) {
                    staffAgg[lg.gvId].dgtg += 1;
                    if (mIdx >= 0 && mIdx < 12) monthly.dgtg[mIdx] += 1;
                }
            }
        });

        // 3. Yêu cầu quên mật khẩu đang chờ (nếu addon-auth.js đã tạo)
        if (isPriv && Array.isArray(st.passwordResetRequests)) {
            st.passwordResetRequests.filter(r => r && r.status === 'pending').forEach(r => {
                pendingItems.unshift({
                    type: 'reset',
                    title: `Quên mật khẩu: ${r.gvName || r.gvId}`,
                    meta: r.note || 'Cần cấp lại MK mặc định (123456)',
                    badge: 'Cấp lại',
                    badgeCls: 'is-warn',
                    action: `if(typeof approvePasswordReset==='function'){ approvePasswordReset('${APP.esc(r.gvId)}', '${APP.esc(r.id)}'); }`
                });
            });
        }

        // 4. Đọc định mức gốc từ #ov-progress-list để đảm bảo 100% chuẩn theo thiết lập Nhân sự
        const q = readRealProgressQuotas();
        const gdQuotaTotal = Math.max(1, q[0].quota);
        const nckhQuota = Math.max(1, q[1].quota);
        const ncttQuota = Math.max(1, q[2].quota);
        const dgtgQuota = Math.max(1, q[3].quota);

        const convertHours = Math.round((examHours + otherConvertHours) * 10) / 10;
        directHours = Math.round(directHours * 10) / 10;
        nckhHours = Math.round(nckhHours * 10) / 10;
        const dgtgCount = dgCount + tgCount;

        const progress4 = [
            {
                label: 'Giờ chuẩn Giảng dạy (Trực tiếp + Quy đổi)',
                done: q[0].done || (directHours + convertHours),
                quota: gdQuotaTotal,
                unit: 'giờ',
                pct: q[0].pct || Math.round(((directHours + convertHours) / gdQuotaTotal) * 1000) / 10,
                color: PALETTE.teal,
                targetForm: 'giogiang'
            },
            {
                label: 'Nghiên cứu khoa học (QĐ 988)',
                done: q[1].done || nckhHours,
                quota: nckhQuota,
                unit: 'giờ',
                pct: q[1].pct || Math.round((nckhHours / nckhQuota) * 1000) / 10,
                color: PALETTE.coral,
                targetForm: 'nckh'
            },
            {
                label: 'Nghiên cứu thực tế (NCTT)',
                done: q[2].done || ncttDays,
                quota: ncttQuota,
                unit: 'ngày',
                pct: q[2].pct || Math.round((ncttDays / ncttQuota) * 1000) / 10,
                color: PALETTE.purple,
                targetForm: 'nctt'
            },
            {
                label: 'Dự giờ & Thao giảng',
                done: q[3].done || dgtgCount,
                quota: dgtgQuota,
                unit: 'lần',
                pct: q[3].pct || Math.round((dgtgCount / dgtgQuota) * 1000) / 10,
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
            isPrivileged: isPriv,
            directHours,
            directQuota: gdQuotaTotal,
            directSessions,
            convertHours,
            convertQuota: 0, // Không có định mức riêng tách khỏi định mức GD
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
            pendingItems,
            staffRows,
            personalRows: [
                { label: 'Giảng trực tiếp trên lớp', value: directHours, unit: 'h', color: PALETTE.teal },
                { label: 'Giờ quy đổi (Chấm thi / CNL)', value: convertHours, unit: 'h', color: PALETTE.amber },
                { label: 'Nghiên cứu khoa học (NCKH)', value: nckhHours, unit: 'h', color: PALETTE.coral },
                { label: 'Nghiên cứu thực tế (NCTT)', value: ncttDays, unit: ' ngày', color: PALETTE.purple },
                { label: 'Dự giờ & Thao giảng', value: dgtgCount, unit: ' lần', color: PALETTE.gold }
            ],
            schedCounts,
            pendingTotalCount: pendingItems.filter(p => p.type !== 'conflict').length,
            avgPct,
            userLabel: u ? formatDisplayLecturer(u, true) : ''
        };
    }

    // =========================================================================
    // 5. DỰNG SVG TỪNG THÀNH PHẦN (HÀNG 1 → HÀNG 4)
    // =========================================================================
    function renderMiniRingSVG(pct, color) {
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const r = 21;
        const C = 2 * Math.PI * r;
        const offset = C - (clamped / 100) * C;
        const text = clamped >= 100 ? '100%' : `${fmtNum(clamped, 1)}%`;
        return `
            <svg class="d2-kpi-ring" viewBox="0 0 52 52" aria-hidden="true">
                <circle cx="26" cy="26" r="${r}" fill="none" stroke="#EFEAE0" stroke-width="5"></circle>
                <circle class="d2-kpi-ring-arc" cx="26" cy="26" r="${r}" fill="none"
                    stroke="${color}" stroke-width="5" stroke-linecap="round"
                    stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
                    transform="rotate(-90 26 26)"></circle>
                <text x="26" y="26" text-anchor="middle" dominant-baseline="central"
                    font-size="10.2" font-weight="800" fill="${color}">${text}</text>
            </svg>
        `;
    }

    /**
     * HÀNG 1: 5 Ô KPI — Đúng 5 nhãn người dùng yêu cầu
     */
    function renderRow1HTML(m, esc) {
        const totalStdHrs = Math.round((m.directHours + m.convertHours + m.nckhHours) * 10) / 10;
        const directPct = m.directQuota > 0 ? Math.round((m.directHours / m.directQuota) * 1000) / 10 : 0;
        const convertPct = m.convertQuota > 0
            ? Math.round((m.convertHours / m.convertQuota) * 1000) / 10
            : (totalStdHrs > 0 ? Math.round((m.convertHours / totalStdHrs) * 1000) / 10 : 0);
        const nckhPct = m.nckhQuota > 0 ? Math.round((m.nckhHours / m.nckhQuota) * 1000) / 10 : 0;
        const ncttPct = m.ncttQuota > 0 ? Math.round((m.ncttDays / m.ncttQuota) * 1000) / 10 : 0;
        const dgtgPct = m.dgtgQuota > 0 ? Math.round((m.dgtgCount / m.dgtgQuota) * 1000) / 10 : 0;

        const cards = [
            {
                title: 'TỔNG GIỜ GIẢNG',
                value: `${fmtNum(m.directHours, 1)}h`,
                quota: `/ ${fmtNum(m.directQuota, 0)}h`,
                pct: directPct,
                color: PALETTE.teal,
                foot: `<span class="d2-pill-soft" style="background:#E6F7F5; color:#0D736D;">${m.directSessions} buổi đã duyệt</span>`,
                tip: `<strong>TỔNG GIỜ GIẢNG (Trực tiếp)</strong><br>Đã duyệt: <strong>${fmtNum(m.directHours, 1)}h</strong> (${m.directSessions} buổi)<br>Định mức GD cả năm: ${fmtNum(m.directQuota, 1)}h<br>Bấm để mở Lịch giảng`,
                click: `switchTab('schedule')`
            },
            {
                title: 'TỔNG GIỜ QUY ĐỔI',
                value: `${fmtNum(m.convertHours, 1)}h`,
                quota: m.convertQuota > 0 ? `/ ${fmtNum(m.convertQuota, 0)}h` : `tỷ trọng giờ chuẩn`,
                pct: convertPct,
                color: PALETTE.amber,
                foot: `Chấm thi: <strong>${fmtNum(m.examHours, 1)}h</strong> • Khác: <strong>${fmtNum(m.otherConvertHours, 1)}h</strong>`,
                tip: `<strong>TỔNG GIỜ QUY ĐỔI (QĐ 988)</strong><br>Chấm thi / Thu hoạch / KLTN: <strong>${fmtNum(m.examHours, 1)}h</strong><br>Ra đề, Coi thi, HD, CNL: <strong>${fmtNum(m.otherConvertHours, 1)}h</strong><br>Bấm để mở Tự nhập giờ`,
                click: `switchTab('logs')`
            },
            {
                title: 'TỔNG GIỜ NCKH',
                value: `${fmtNum(m.nckhHours, 1)}h`,
                quota: `/ ${fmtNum(m.nckhQuota, 0)}h`,
                pct: nckhPct,
                color: PALETTE.coral,
                foot: `<strong>${m.nckhCount}</strong> đề tài, bài viết đã duyệt`,
                tip: `<strong>TỔNG GIỜ NCKH (QĐ 988)</strong><br>Thực hiện: <strong>${fmtNum(m.nckhHours, 1)}h</strong> / ${fmtNum(m.nckhQuota, 1)}h<br>Số đầu việc đã duyệt: ${m.nckhCount}<br>Bấm để mở Biểu mẫu NCKH`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nckh');`
            },
            {
                title: 'TỔNG GIỜ NCTT',
                value: `${fmtNum(m.ncttDays, 0)} ngày`,
                quota: `/ ${fmtNum(m.ncttQuota, 0)} ngày`,
                pct: ncttPct,
                color: PALETTE.purple,
                foot: `<strong>${m.ncttTrips}</strong> đợt thực tế cơ sở`,
                tip: `<strong>NGHIÊN CỨU THỰC TẾ (NCTT)</strong><br>Thực hiện: <strong>${fmtNum(m.ncttDays, 0)}</strong> / ${fmtNum(m.ncttQuota, 0)} ngày<br>(QĐ 988 theo dõi định mức NCTT theo ngày)<br>Bấm để mở Biểu mẫu NCTT`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nctt');`
            },
            {
                title: 'TỔNG DỰ GIỜ, THAO GIẢNG',
                value: `${fmtNum(m.dgtgCount, 0)}`,
                quota: `/ ${fmtNum(m.dgtgQuota, 0)} lần`,
                pct: dgtgPct,
                color: PALETTE.gold,
                foot: `<span class="d2-pill-soft" style="background:#FEF7E0; color:#8A6808;">DG: ${m.dgCount} • TG: ${m.tgCount}</span>`,
                tip: `<strong>TỔNG DỰ GIỜ & THAO GIẢNG</strong><br>Dự giờ: <strong>${m.dgCount} lần</strong><br>Thao giảng: <strong>${m.tgCount} lần</strong><br>Định mức: ${fmtNum(m.dgtgQuota, 0)} lần<br>Bấm để mở Biểu mẫu DG/TG`,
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
    function renderProgress4CardHTML(m, esc) {
        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)</div>
                    <button type="button" class="d2-card-link" onclick="switchTab('forms')">Biểu mẫu A4</button>
                </div>
                <div class="d2-prog-list">
                    ${m.progress4.map(p => {
                        const w = Math.max(0, Math.min(100, Number(p.pct) || 0));
                        const tip = `<strong>${esc(p.label)}</strong><br>Đạt: <strong>${fmtNum(p.done, 1)} / ${fmtNum(p.quota, 1)} ${esc(p.unit)}</strong> (${fmtNum(p.pct, 1)}%)<br>Bấm để mở Biểu mẫu A4 tương ứng`;
                        return `
                            <div class="d2-prog-item" data-tip="${esc(tip)}" onclick="switchTab('forms'); if(typeof selectForm==='function') selectForm('${p.targetForm}');">
                                <div class="d2-prog-top">
                                    <span class="d2-prog-name">${esc(p.label)}</span>
                                    <span class="d2-prog-val">${fmtNum(p.done, 0)} <span>/ ${fmtNum(p.quota, 0)} ${esc(p.unit)} (${fmtNum(p.pct, 1)}%)</span></span>
                                </div>
                                <div class="d2-prog-track">
                                    <div class="d2-prog-fill" style="width:${w.toFixed(1)}%; background:${p.color};"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 2.2: TỶ LỆ ĐẦU VIỆC TOÀN KHOA (Donut SVG kèm nhãn gọi ngoài chống chồng đè)
     */
    function renderDonutCardHTML(m, esc) {
        const titleTxt = m.isPrivileged ? 'TỶ LỆ ĐẦU VIỆC TOÀN KHOA' : 'TỶ LỆ ĐẦU VIỆC CÁ NHÂN';
        const totalStdHours = Math.round((m.directHours + m.convertHours + m.nckhHours) * 10) / 10;

        // Gom 5 nhóm đầu việc (NCTT/DGTG hiển thị đúng đơn vị gốc trong chú giải và tooltip)
        const rawSlices = [
            { key: 'direct', label: 'Giảng trực tiếp', val: m.directHours, unitLabel: `${fmtNum(m.directHours, 1)}h`, color: PALETTE.teal },
            { key: 'nckh', label: 'NCKH', val: m.nckhHours, unitLabel: `${fmtNum(m.nckhHours, 1)}h`, color: PALETTE.coral },
            { key: 'convert', label: 'Quy đổi', val: m.convertHours, unitLabel: `${fmtNum(m.convertHours, 1)}h`, color: PALETTE.amber },
            { key: 'nctt', label: 'NCTT', val: m.ncttDays, unitLabel: `${fmtNum(m.ncttDays, 0)} ngày`, color: PALETTE.purple },
            { key: 'dgtg', label: 'Dự giờ & TG', val: m.dgtgCount, unitLabel: `${fmtNum(m.dgtgCount, 0)} lần`, color: PALETTE.gold }
        ];

        const active = rawSlices.filter(s => s.val > 0);
        const totalWeight = active.reduce((acc, s) => acc + s.val, 0);

        const cx = 195, cy = 112, r = 60, strokeW = 26;
        const C = 2 * Math.PI * r;
        let startFrac = 0;

        const arcsSVG = [];
        const labelCandidates = [];

        if (totalWeight > 0) {
            active.forEach(s => {
                const frac = s.val / totalWeight;
                const pctInt = Math.round(frac * 100);
                const arcLen = frac * C;
                const gap = active.length > 1 ? 2.2 : 0;
                const visLen = Math.max(2, arcLen - gap);
                const dashOff = -(startFrac * C + gap / 2);

                const midFrac = startFrac + frac / 2;
                const angle = midFrac * 2 * Math.PI - Math.PI / 2; // bắt đầu từ đỉnh 12h
                const tip = `<strong>${esc(s.label)}</strong><br>Số liệu: <strong>${esc(s.unitLabel)}</strong> (${pctInt}% tỷ trọng đầu việc)${s.key === 'nctt' || s.key === 'dgtg' ? '<br><em>Ghi chú: không cộng ngày/lần vào tổng giờ chuẩn ở tâm</em>' : ''}`;

                arcsSVG.push(`
                    <circle class="d2-donut-arc" data-dkey="${s.key}" data-dlabel="${esc(s.label)}" data-dval="${esc(s.unitLabel)}" data-dpct="${pctInt}"
                        data-tip="${esc(tip)}" cx="${cx}" cy="${cy}" r="${r}" fill="none"
                        stroke="${s.color}" stroke-width="${strokeW}"
                        stroke-dasharray="${visLen.toFixed(2)} ${(C - visLen).toFixed(2)}"
                        stroke-dashoffset="${dashOff.toFixed(2)}"
                        transform="rotate(-90 ${cx} ${cy})"></circle>
                `);

                const px1 = cx + Math.cos(angle) * (r + strokeW / 2 + 2);
                const py1 = cy + Math.sin(angle) * (r + strokeW / 2 + 2);
                const px2 = cx + Math.cos(angle) * (r + strokeW / 2 + 12);
                const py2 = cy + Math.sin(angle) * (r + strokeW / 2 + 12);
                const isRight = Math.cos(angle) >= 0;

                labelCandidates.push({
                    label: s.label,
                    pctText: (s.key === 'nctt' || s.key === 'dgtg') ? s.unitLabel : `${pctInt}%`,
                    color: s.color,
                    isRight,
                    px1, py1,
                    tx: isRight ? cx + 96 : cx - 96,
                    x2: px2,
                    ty: py2
                });

                startFrac += frac;
            });
        } else {
            arcsSVG.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E8E1D3" stroke-width="22" stroke-dasharray="6 6"></circle>`);
        }

        // Thuật toán chống chồng đè nhãn trái / phải
        const resolveCollisions = (list) => {
            const MIN_GAP = 20;
            const MIN_Y = 20;
            const MAX_Y = 204;
            list.sort((a, b) => a.ty - b.ty);
            for (let i = 1; i < list.length; i++) {
                if (list[i].ty - list[i - 1].ty < MIN_GAP) {
                    list[i].ty = list[i - 1].ty + MIN_GAP;
                }
            }
            for (let i = list.length - 1; i >= 0; i--) {
                if (list[i].ty > MAX_Y) list[i].ty = MAX_Y;
                if (i > 0 && list[i].ty - list[i - 1].ty < MIN_GAP) {
                    list[i - 1].ty = list[i].ty - MIN_GAP;
                }
            }
            list.forEach(item => {
                if (item.ty < MIN_Y) item.ty = MIN_Y;
            });
        };

        const rightLabels = labelCandidates.filter(l => l.isRight);
        const leftLabels = labelCandidates.filter(l => !l.isRight);
        resolveCollisions(rightLabels);
        resolveCollisions(leftLabels);

        const labelsSVG = [...rightLabels, ...leftLabels].map(l => {
            const anchor = l.isRight ? 'start' : 'end';
            const textX = l.isRight ? l.tx + 5 : l.tx - 5;
            return `
                <g class="d2-donut-label-group">
                    <polyline points="${l.px1.toFixed(1)},${l.py1.toFixed(1)} ${l.x2.toFixed(1)},${l.ty.toFixed(1)} ${l.tx.toFixed(1)},${l.ty.toFixed(1)}"
                        fill="none" stroke="${l.color}" stroke-width="1.2" opacity="0.7"></polyline>
                    <circle cx="${l.px1.toFixed(1)}" cy="${l.py1.toFixed(1)}" r="2.3" fill="${l.color}"></circle>
                    <text x="${textX.toFixed(1)}" y="${(l.ty + 3.5).toFixed(1)}" text-anchor="${anchor}"
                        font-size="10.2" font-weight="700" fill="#334155">${esc(l.label)}: <tspan fill="${l.color}" font-weight="800">${esc(l.pctText)}</tspan></text>
                </g>
            `;
        }).join('');

        const mobileLegendHTML = rawSlices.map(s => {
            const pctInt = totalWeight > 0 ? Math.round((s.val / totalWeight) * 100) : 0;
            return `
                <div class="d2-dl-item">
                    <i class="d2-dot" style="background:${s.color};"></i>
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.label)}: <strong>${esc(s.unitLabel)}</strong>${totalWeight > 0 ? ` (${pctInt}%)` : ''}</span>
                </div>
            `;
        }).join('');

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">${titleTxt}</div>
                </div>
                <div class="d2-donut-wrap">
                    <svg class="d2-donut-svg" viewBox="0 0 390 224" aria-label="${titleTxt}">
                        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F4EFE6" stroke-width="${strokeW}"></circle>
                        ${arcsSVG.join('')}
                        ${labelsSVG}
                        <text id="d2-donut-cval" x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="22" font-weight="800" fill="#0F172A">${fmtNum(totalStdHours, 0)}</text>
                        <text id="d2-donut-clbl" x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64748B" letter-spacing="0.4">${totalStdHours > 0 ? 'GIỜ CHUẨN' : 'CHƯA CÓ GIỜ'}</text>
                    </svg>
                    <div class="d2-donut-legend-mobile">${mobileLegendHTML}</div>
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 2.3: XU HƯỚNG GIỜ CHUẨN THEO THÁNG (2027) — Cột chồng + Đường xu hướng vàng cong
     */
    function renderMonthlyTrendCardHTML(m, esc) {
        let indices = [0, 1, 2, 3, 4, 5];
        if (monthViewMode === 'h2') indices = [6, 7, 8, 9, 10, 11];
        else if (monthViewMode === 'year') indices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

        const totals = indices.map(i =>
            (m.monthly.direct[i] || 0) +
            (m.monthly.nckh[i] || 0) +
            (m.monthly.convert[i] || 0) +
            (m.monthly.nctt[i] || 0) +
            (m.monthly.dgtg[i] || 0)
        );
        const rawMax = Math.max(10, ...totals);
        const step = rawMax > 200 ? 50 : (rawMax > 80 ? 25 : 10);
        const yMax = Math.ceil((rawMax * 1.12) / step) * step;

        const W = 380, H = 200;
        const padL = 34, padR = 12, padT = 16, padB = 26;
        const chartW = W - padL - padR;
        const chartH = H - padT - padB;
        const colStep = chartW / indices.length;
        const barW = indices.length <= 6 ? Math.min(34, colStep * 0.62) : Math.min(18, colStep * 0.66);

        // Lưới ngang trục Y
        let gridSVG = '';
        for (let t = 0; t <= 4; t++) {
            const y = padT + chartH - (t / 4) * chartH;
            const val = (yMax * t) / 4;
            gridSVG += `
                <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${t === 0 ? '#CBD5E1' : '#EFEAE0'}" stroke-width="1"></line>
                <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#64748B">${fmtNum(val, 0)}</text>
            `;
        }

        const segDefs = [
            { key: 'direct', color: PALETTE.teal, unit: 'h' },
            { key: 'nckh', color: PALETTE.coral, unit: 'h' },
            { key: 'convert', color: PALETTE.amber, unit: 'h' },
            { key: 'nctt', color: PALETTE.purple, unit: ' ngày' },
            { key: 'dgtg', color: PALETTE.gold, unit: ' lần' }
        ];

        let barsSVG = '';
        const linePts = [];

        indices.forEach((mIdx, pos) => {
            const cx = padL + pos * colStep + colStep / 2;
            const x = cx - barW / 2;
            let curY = padT + chartH;

            const dH = m.monthly.direct[mIdx] || 0;
            const nH = m.monthly.nckh[mIdx] || 0;
            const cH = m.monthly.convert[mIdx] || 0;
            const nt = m.monthly.nctt[mIdx] || 0;
            const dg = m.monthly.dgtg[mIdx] || 0;
            const pureHrs = Math.round((dH + nH + cH) * 10) / 10;

            const tip = `<strong>Tháng ${mIdx + 1}/2027</strong><br>Giảng trực tiếp: <strong>${fmtNum(dH, 1)}h</strong><br>NCKH: <strong>${fmtNum(nH, 1)}h</strong><br>Quy đổi/Chấm thi: <strong>${fmtNum(cH, 1)}h</strong><br>Tổng giờ chuẩn: <strong>${fmtNum(pureHrs, 1)}h</strong>${nt ? `<br>NCTT: ${fmtNum(nt, 0)} ngày` : ''}${dg ? `<br>DG/TG: ${fmtNum(dg, 0)} lần` : ''}`;

            segDefs.forEach(sd => {
                const v = m.monthly[sd.key][mIdx] || 0;
                if (v <= 0) return;
                const h = (v / yMax) * chartH;
                curY -= h;
                barsSVG += `<rect class="d2-bar-seg" data-tip="${esc(tip)}" x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1.5, h).toFixed(1)}" rx="2" fill="${sd.color}" stroke="#FFFFFF" stroke-width="1"></rect>`;
            });

            linePts.push({ x: cx, y: Math.max(padT + 4, curY - 4), tip });

            const lbl = indices.length <= 6 ? `Tháng ${mIdx + 1}` : `T${mIdx + 1}`;
            barsSVG += `<text x="${cx.toFixed(1)}" y="${(padT + chartH + 16).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#475569">${lbl}</text>`;
        });

        // Đường xu hướng cong mượt màu vàng đồng (Catmull-Rom -> Cubic Bezier)
        let linePath = '';
        if (linePts.length >= 2) {
            linePath = `M ${linePts[0].x.toFixed(1)} ${linePts[0].y.toFixed(1)}`;
            for (let i = 0; i < linePts.length - 1; i++) {
                const p0 = linePts[i === 0 ? 0 : i - 1];
                const p1 = linePts[i];
                const p2 = linePts[i + 1];
                const p3 = linePts[i + 2 < linePts.length ? i + 2 : i + 1];
                const cp1x = p1.x + (p2.x - p0.x) / 6;
                const cp1y = p1.y + (p2.y - p0.y) / 6;
                const cp2x = p2.x - (p3.x - p1.x) / 6;
                const cp2y = p2.y - (p3.y - p1.y) / 6;
                linePath += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
            }
        }

        const dotsSVG = linePts.map(pt =>
            `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="3.4" fill="${PALETTE.gold}" stroke="#FFFFFF" stroke-width="1.6" class="d2-bar-seg" data-tip="${esc(pt.tip)}"></circle>`
        ).join('');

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
                    <svg viewBox="0 0 ${W} ${H}" style="width:100%; min-width:300px; height:auto; display:block;">
                        ${gridSVG}
                        ${barsSVG}
                        ${linePath ? `<path d="${linePath}" fill="none" stroke="${PALETTE.gold}" stroke-width="2.2" stroke-linecap="round"></path>` : ''}
                        ${dotsSVG}
                    </svg>
                    <div class="d2-trend-legend">
                        <span><i class="d2-dot" style="background:${PALETTE.teal};"></i>Giảng</span>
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
     * HÀNG 3.1: LỊCH GIẢNG SẮP TỚI (dạng thẻ rút gọn pastel) + nút "Xem chi tiết"
     */
    function renderUpcomingCardHTML(m, esc) {
        const bodyHTML = m.upcoming.length
            ? `<div class="d2-upcoming-grid">
                ${m.upcoming.map(u => {
                    const cls = `st-${u.state}`;
                    const click = u.schedId
                        ? `if(typeof selectSchedule==='function') selectSchedule('${esc(u.schedId)}'); switchTab('schedule');`
                        : `switchTab('schedule');`;
                    return `
                        <div class="d2-up-card ${cls}" data-tip="${esc(u.dateLabel)}<br><strong>${esc(u.title)}</strong><br>${esc(u.lecturer)}" onclick="${click}">
                            <div>
                                <div class="d2-up-date">${esc(u.dateLabel)}</div>
                                <div class="d2-up-title" style="margin-top:4px;">${esc(u.title)}</div>
                            </div>
                            <div>
                                <div class="d2-up-gv" style="margin-bottom:5px;">• ${esc(u.lecturer)}</div>
                                <span class="d2-up-badge ${cls}">${esc(u.statusLabel)}</span>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>`
            : `<div class="d2-empty">
                <div style="font-size:20px;">📅</div>
                <div>Chưa có lịch giảng sắp tới.</div>
                <div style="font-size:11px;">Vào <strong>LỊCH GIẢNG</strong> để tạo hoặc xem lịch đã ban hành.</div>
            </div>`;

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">LỊCH GIẢNG SẮP TỚI</div>
                    <button type="button" class="d2-card-link" onclick="switchTab('schedule')">Xem chi tiết →</button>
                </div>
                ${bodyHTML}
            </div>
        `;
    }

    /**
     * HÀNG 3.2: ĐẦU VIỆC CHỜ DUYỆT
     */
    function renderPendingCardHTML(m, esc) {
        const shown = m.pendingItems.slice(0, 4);
        const bodyHTML = shown.length
            ? `<div class="d2-pending-list">
                ${shown.map(it => {
                    const icoBg = it.type === 'conflict' ? '#FEE2E2' : (it.type === 'reset' ? '#FFEDD5' : (it.type === 'sched' ? '#FEF3C7' : '#DBEAFE'));
                    const ico = it.type === 'conflict' ? '🔴' : (it.type === 'reset' ? '🔑' : (it.type === 'sched' ? '📅' : '🧾'));
                    return `
                        <div class="d2-pend-item" onclick="${it.action}">
                            <span class="d2-pend-ico" style="background:${icoBg};">${ico}</span>
                            <div class="d2-pend-txt">
                                <div class="d2-pend-name">${esc(it.title)}</div>
                                <div class="d2-pend-meta">${esc(it.meta)}</div>
                            </div>
                            <span class="d2-pend-btn ${it.badgeCls}">${esc(it.badge)}</span>
                        </div>
                    `;
                }).join('')}
                ${m.pendingItems.length > 4 ? `<div style="text-align:center; font-size:11px; color:#64748B;">Còn ${m.pendingItems.length - 4} đầu việc khác chờ xử lý...</div>` : ''}
            </div>`
            : `<div class="d2-empty" style="background:#ECFDF5; border-color:#A7F3D0; color:#065F46;">
                <div style="font-size:20px;">✅</div>
                <div style="font-weight:700;">Không có đầu việc chờ duyệt</div>
                <div style="font-size:11px;">Toàn bộ lịch giảng &amp; hồ sơ kê khai đều đã xử lý xong.</div>
            </div>`;

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">ĐẦU VIỆC CHỜ DUYỆT ${m.pendingItems.length ? `<span class="badge badge-amber" style="margin-left:4px;">${m.pendingItems.length}</span>` : ''}</div>
                    <button type="button" class="d2-card-link" onclick="switchTab('logs')">Mở tất cả</button>
                </div>
                ${bodyHTML}
            </div>
        `;
    }

    /**
     * Thanh mũi tên vàng (» » » >) tái hiện đúng họa tiết trong ảnh mẫu
     */
    function renderChevronBarSVG(pct, colorHex) {
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const activeColor = colorHex || PALETTE.goldLight;
        const chevrons = [];
        for (let i = 0; i < 9; i++) {
            const x = i * 11.2;
            const d = `M ${x + 1} 2 L ${x + 6} 2 L ${x + 9.5} 7 L ${x + 6} 12 L ${x + 1} 12 L ${x + 4.5} 7 Z`;
            chevrons.push(`<path d="${d}"></path>`);
        }
        const clipId = 'cv_' + Math.random().toString(36).slice(2, 8);
        return `
            <svg viewBox="0 0 104 14" style="width:100%; height:14px; display:block;" aria-hidden="true">
                <defs>
                    <clipPath id="${clipId}">
                        <rect x="0" y="0" width="${(clamped * 1.04).toFixed(1)}" height="14"></rect>
                    </clipPath>
                </defs>
                <g fill="#EAE3D5">${chevrons.join('')}</g>
                <g fill="${activeColor}" clip-path="url(#${clipId})">${chevrons.join('')}</g>
            </svg>
        `;
    }

    /**
     * HÀNG 3.3: THỐNG KÊ CHI TIẾT (TOÀN KHOA) — Bảo mật riêng cho tài khoản GV thường
     */
    function renderRankingCardHTML(m, esc) {
        if (!m.isPrivileged) {
            const maxVal = Math.max(10, ...m.personalRows.map(r => r.value));
            return `
                <div class="d2-card">
                    <div class="d2-card-head">
                        <div class="d2-card-title">THỐNG KÊ CHI TIẾT (CÁ NHÂN)</div>
                        <button type="button" class="d2-card-link" onclick="switchTab('forms')">Số liệu A4</button>
                    </div>
                    <div class="d2-rank-list">
                        ${m.personalRows.map(r => `
                            <div class="d2-rank-row" style="grid-template-columns:138px 1fr 56px;" onclick="switchTab('logs')">
                                <div class="d2-rank-name">${esc(r.label)}</div>
                                <div>${renderChevronBarSVG(r.value > 0 ? Math.max(14, (r.value / maxVal) * 100) : 0, r.color)}</div>
                                <div class="d2-rank-hours">${fmtNum(r.value, 1)}${esc(r.unit)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        const list = staffExpanded ? m.staffRows : m.staffRows.slice(0, 4);
        const maxHrs = Math.max(10, ...m.staffRows.map(r => r.total));

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">THỐNG KÊ CHI TIẾT (TOÀN KHOA)</div>
                    <div class="d2-seg">
                        <button type="button" class="d2-seg-btn ${staffScopeMode === 'all' ? 'active' : ''}" onclick="dashSetStaffScope('all')">Tất cả</button>
                        <button type="button" class="d2-seg-btn ${staffScopeMode === 'approved' ? 'active' : ''}" onclick="dashSetStaffScope('approved')">Đã duyệt</button>
                    </div>
                </div>
                <div class="d2-rank-list">
                    ${list.map(r => {
                        const pct = r.total > 0 ? Math.max(12, (r.total / maxHrs) * 100) : 0;
                        const tip = `<strong>${esc(r.name)}</strong><br>Giảng trực tiếp: <strong>${fmtNum(r.direct, 1)}h</strong><br>Quy đổi / Chấm thi: <strong>${fmtNum(r.convert, 1)}h</strong><br>NCKH: <strong>${fmtNum(r.nckh, 1)}h</strong><br>NCTT: ${fmtNum(r.nctt, 0)} ngày • DG/TG: ${fmtNum(r.dgtg, 0)} lần`;
                        return `
                            <div class="d2-rank-row" data-tip="${esc(tip)}" onclick="switchTab('staff')">
                                <div class="d2-rank-name">${esc(r.name)}</div>
                                <div>${renderChevronBarSVG(pct, PALETTE.gold)}</div>
                                <div class="d2-rank-hours">${fmtNum(r.total, 0)}h</div>
                            </div>
                        `;
                    }).join('')}
                </div>
                ${m.staffRows.length > 4 ? `
                    <div class="d2-rank-expand">
                        <button type="button" onclick="dashToggleStaffExpand()">
                            ${staffExpanded ? '▲ Thu gọn (hiện 4 GV đầu)' : `▼ Xem đủ ${m.staffRows.length} giảng viên cơ hữu`}
                        </button>
                    </div>
                ` : ''}
            </div>
        `;
    }

    /**
     * HÀNG 4: SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN (4 bước chuẩn theo yêu cầu)
     */
    function renderRow4WorkflowHTML(m, esc) {
        const conflictCnt = m.schedCounts.conflicts;
        const pendCnt = m.pendingTotalCount;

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

                    <button type="button" class="d2-step ${pendCnt > 0 ? 's-amber' : 's-green'}" onclick="if(typeof toggleHeadNotif==='function') toggleHeadNotif(event);">
                        <span class="d2-step-num">3</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Ký/Phê duyệt</div>
                            <div class="d2-step-sub">${m.schedCounts.pending} lịch • ${Math.max(0, pendCnt - m.schedCounts.pending)} đầu việc chờ</div>
                        </div>
                        <span class="d2-step-pill ${pendCnt > 0 ? 'amber' : 'ok'}">${pendCnt > 0 ? pendCnt + ' chờ' : 'Xong'}</span>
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
    // 6. KẾT NỐI TƯƠNG TÁC (TOOLTIP & HOVER ĐỒNG BỘ DONUT)
    // =========================================================================
    function bindInteractions() {
        document.querySelectorAll('#dash-visual-root [data-tip]').forEach(el => {
            bindTooltip(el, el.getAttribute('data-tip'));
        });

        const cVal = document.getElementById('d2-donut-cval');
        const cLbl = document.getElementById('d2-donut-clbl');
        const defVal = cVal ? cVal.textContent : '0';
        const defLbl = cLbl ? cLbl.textContent : '';

        document.querySelectorAll('.d2-donut-arc').forEach(el => {
            el.addEventListener('mouseenter', () => {
                if (cVal && cLbl) {
                    cVal.textContent = el.getAttribute('data-dval') || defVal;
                    cLbl.textContent = `${el.getAttribute('data-dlabel') || ''} (${el.getAttribute('data-dpct') || 0}%)`;
                }
            });
            el.addEventListener('mouseleave', () => {
                if (cVal && cLbl) {
                    cVal.textContent = defVal;
                    cLbl.textContent = defLbl;
                }
            });
        });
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
            const esc = APP.esc;
            const curUser = APP.getCurrentUser();
            const isPriv = !!(curUser && (APP.isAdminOrTechSupport(curUser) || curUser.isHead || curUser.isTech || curUser.id === 'GV01' || curUser.id === 'GV13'));

            // Đồng bộ nút & dải cảnh báo Xem thử mẫu
            const btnDemo = document.getElementById('btn-dash-demo-toggle');
            const demoBanner = document.getElementById('dash-demo-banner');
            if (btnDemo) {
                btnDemo.textContent = isDemoMode ? '📊 Số liệu thật' : '👁️ Xem thử mẫu';
                btnDemo.className = isDemoMode ? 'btn btn-green' : 'btn btn-amber';
            }
            if (demoBanner) demoBanner.classList.toggle('show', isDemoMode);

            const m = isDemoMode ? buildDemoMetrics(isPriv, curUser) : computeRealMetrics(APP);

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
                    ${renderPendingCardHTML(m, esc)}
                    ${renderRankingCardHTML(m, esc)}
                </div>
                ${renderRow4WorkflowHTML(m, esc)}
            `;

            bindInteractions();
        } catch (err) {
            console.warn('[addon-dashboard.js v2] Lỗi hiển thị:', err);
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
        monthViewMode = (mode === 'h2' || mode === 'year') ? mode : 'h1';
        renderDashboard();
    }

    function dashSetStaffScope(mode) {
        staffScopeMode = mode === 'approved' ? 'approved' : 'all';
        renderDashboard();
    }

    function dashToggleStaffExpand() {
        staffExpanded = !staffExpanded;
        renderDashboard();
    }

    // =========================================================================
    // 8. KHỞI TẠO AN TOÀN & THEO DÕI CẬP NHẬT TỰ ĐỘNG
    // =========================================================================
    function initDashboardAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) setTimeout(initDashboardAddon, 200);
            return;
        }
        isInitialized = true;

        injectDashV2Styles();
        ensureDashboardDOM();

        Object.assign(window, {
            dashToggleDemo,
            dashSetMonthView,
            dashSetStaffScope,
            dashToggleStaffExpand,
            renderDashboard
        });

        // Làm mới biểu đồ mỗi khi chuyển tab hoặc thao tác dữ liệu
        ['renderAll', 'switchTab', 'saveLog', 'deleteLog', 'toggleLogStatus', 'quickApproveLog', 'setScheduleStatus', 'authDoLogin', 'authLogout', 'approvePasswordReset', 'techImpersonateUser'].forEach(fnName => {
            const orig = window[fnName];
            if (typeof orig === 'function' && !orig.__wrappedDashV2) {
                const wrapped = function () {
                    const res = orig.apply(this, arguments);
                    const scrollWrap = document.getElementById('shell-scroll');
                    const tab = document.getElementById('tab-overview');
                    if (scrollWrap && tab) {
                        scrollWrap.classList.toggle('dash-cream-bg', tab.classList.contains('active'));
                    }
                    scheduleRender(45);
                    return res;
                };
                wrapped.__wrappedDashV2 = true;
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

        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) scrollWrap.addEventListener('scroll', hideTooltip, { passive: true });
        window.addEventListener('scroll', hideTooltip, { passive: true });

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
        console.error('[addon-dashboard.js v2] Lỗi khởi tạo:', err);
    }
})();