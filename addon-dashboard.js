/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN ĐIỀU HÀNH (addon-dashboard.js — v4.1 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Thiết kế lại hoàn toàn theo chuẩn Quản trị Hành chính Tối giản:
 *  1. Hệ màu kiềm chế, trang trọng: Nền #F8FAFC, thẻ trắng #FFFFFF viền 1px
 *     #E2E8F0, điểm nhấn duy nhất Đỏ đô trầm #7F1D1D + Xám Slate trung tính.
 *     Loại bỏ triệt để 3D, gradient cầu vồng, nền kem vàng, emoji lòe loẹt
 *     và khung quy trình 4 bước rườm rà.
 *  2. Chấm dứt hoàn toàn số liệu trùng lặp:
 *     - Hàng 1: 1 dải 4 chỉ số KPI phẳng duy nhất (có thanh tiến độ mảnh 3px,
 *       không vẽ thêm vòng tròn % hay lặp lại panel "Tiến độ 4 đầu việc").
 *     - Thanh cảnh báo mảnh (chỉ tự hiện khi có lịch chờ ký hoặc trùng buổi).
 *     - Hàng 2 (2 cột 58% / 42%): Lịch giảng trong tuần (phân vai Trưởng Khoa
 *       / Cá nhân) + Biểu đồ cột giờ chuẩn theo tháng tinh gọn.
 *     - Hàng 3 (toàn chiều rộng):
 *         + Trưởng Khoa: Bảng theo dõi định mức 13 GV dạng sổ kế toán chuẩn
 *           (căn phải tabular-nums, dễ rà soát, không thanh màu lắt nhắt).
 *         + Cá nhân: Danh sách các buổi giảng sắp tới kèm nút GCal / .ics.
 *  3. Tiền tố CSS mới hoàn toàn (.dx-*): tự động tách khỏi mọi đoạn CSS
 *     thực hành cũ (.d2-*, .d5-kpi-3d) còn sót trong index.html.
 *  4. Giữ nguyên tương thích: tự ghi nhận giờ tự nhập cá nhân, ẩn mục duyệt
 *     giờ tự nhập khỏi Chuông thông báo (giữ Lịch giảng & Quên mật khẩu).
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '4.1';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Hệ màu hành chính trung tính & trang trọng (Executive Minimalist)
    const THEME = {
        brand: '#7F1D1D',       // Đỏ đô trầm (nhận diện Khoa/Trường, dùng tiết chế)
        brandSoft: '#FEF2F2',
        convert: '#B45309',     // Đồng trầm (giờ quy đổi)
        slateDark: '#1E293B',   // Xám than đậm (NCKH)
        slate: '#475569',       // Xám trung tính
        slateMid: '#64748B',
        slateLight: '#94A3B8',
        border: '#E2E8F0',
        surface: '#FFFFFF',
        canvas: '#F8FAFC'
    };

    const EXAM_GROUPS = new Set(['Chấm thi', 'Chấm Thu hoạch', 'Chấm thi TN', 'Chấm KLTN']);
    const OTHER_CONVERT_GROUPS = new Set([
        'Ra đề thi', 'Coi/Giám sát thi', 'Hướng dẫn NCTT', 'Hướng dẫn KL',
        'UVHĐ chấm TN', 'UVHĐ chấm KL', 'Chủ nhiệm Lớp'
    ]);

    // Trạng thái nội bộ
    let isInitialized = false;
    let initAttempts = 0;
    let isDemoMode = false;
    let isRendering = false;
    let renderDebounce = null;
    let monthViewMode = 'h1';     // 'h1' | 'h2' | 'year'
    let staffSortMode = 'total';  // 'total' | 'id'
    let staffScopeMode = 'all';   // 'all' | 'approved'
    let dashWeekMondayISO = '';
    let isAutoApprovingLogs = false;
    let isPatchingBell = false;
    let tooltipEl = null;
    let lastRenderedWeekSlots = [];
    // =========================================================================
    // 1. NẠP CSS PHONG CÁCH TỐI GIẢN, PHẲNG & CHUYÊN NGHIỆP (TIỀN TỐ .dx-*)
    // =========================================================================
    function injectDashboardStyles() {
        let style = document.getElementById('addon-dashboard-css');
        if (!style) {
            style = document.createElement('style');
            style.id = 'addon-dashboard-css';
            document.head.appendChild(style);
        }
        style.textContent = `
            /* Trả nền Tổng quan về xám trắng chuẩn mực #F8FAFC */
            #shell-scroll.dx-clean-bg,
            #tab-overview.active {
                background: #F8FAFC !important;
            }

            #tab-overview .section-head {
                margin-bottom: 16px;
                padding-bottom: 12px;
                border-bottom: 1px solid #E2E8F0;
            }
            #tab-overview .section-title {
                font-size: 20px;
                font-weight: 700;
                color: #0F172A;
                letter-spacing: -0.2px;
                text-transform: none;
            }
            #tab-overview .section-sub {
                font-size: 12.5px;
                color: #64748B;
                margin-top: 2px;
            }

            /* Tinh chỉnh nhóm nút góc phải: 1 nút chính đỏ đô trầm, các nút phụ viền xám gọn */
            #tab-overview .section-head .toolbar .btn {
                border-radius: 7px;
                font-size: 12.5px;
                font-weight: 600;
                padding: 7px 12px;
                box-shadow: none;
            }
            #tab-overview .section-head .toolbar .btn-primary {
                background: #7F1D1D !important;
                border-color: #7F1D1D !important;
                color: #FFFFFF !important;
            }
            #tab-overview .section-head .toolbar .btn-primary:hover {
                background: #611515 !important;
            }
            #tab-overview .section-head .toolbar .btn-green,
            #tab-overview .section-head .toolbar .dx-btn-secondary {
                background: #FFFFFF !important;
                border: 1px solid #CBD5E1 !important;
                color: #334155 !important;
            }
            #tab-overview .section-head .toolbar .btn-green:hover,
            #tab-overview .section-head .toolbar .dx-btn-secondary:hover {
                background: #F1F5F9 !important;
                border-color: #94A3B8 !important;
                color: #0F172A !important;
            }
            #tab-overview .section-head .toolbar .dx-btn-demo-active {
                background: #FEF2F2 !important;
                border: 1px solid #FECACA !important;
                color: #7F1D1D !important;
            }

            /* Ẩn bảng gốc CHỈ KHI Dashboard v4.0 đã vẽ xong */
            #tab-overview.dash-ready > .kpi-strip,
            #tab-overview.dash-ready > .grid-2 {
                display: none !important;
            }

            /* Dải nhắc gọn khi bật chế độ Xem thử mẫu */
            .dx-demo-banner {
                display: none;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding: 8px 14px;
                margin-bottom: 14px;
                border-radius: 8px;
                background: #FFFFFF;
                border: 1px solid #CBD5E1;
                border-left: 3px solid #B45309;
                color: #334155;
                font-size: 12.5px;
            }
            .dx-demo-banner.show { display: flex; }

            /* Khung chính */
            #dash-visual-root {
                display: flex;
                flex-direction: column;
                gap: 16px;
                font-variant-numeric: tabular-nums;
            }

            /* Thanh thông báo cần xử lý (chỉ hiện khi thực sự có lịch chờ duyệt hoặc trùng buổi) */
            .dx-alert-strip {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px 14px;
                padding: 9px 14px;
                border-radius: 8px;
                background: #FFFFFF;
                border: 1px solid #E2E8F0;
                border-left: 3px solid #B45309;
                font-size: 12.5px;
                color: #1E293B;
            }
            .dx-alert-strip.is-critical {
                border-left-color: #991B1B;
                background: #FFFCFC;
            }
            .dx-alert-items {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px 14px;
            }
            .dx-alert-dot {
                display: inline-block;
                width: 6px;
                height: 6px;
                border-radius: 50%;
                margin-right: 6px;
                vertical-align: middle;
            }
            .dx-text-link {
                border: none;
                background: transparent;
                color: #7F1D1D;
                font-size: 12px;
                font-weight: 600;
                cursor: pointer;
                padding: 2px 4px;
                white-space: nowrap;
            }
            .dx-text-link:hover { text-decoration: underline; }

            /* -------------------------------------------------
               HÀNG 1: DẢI 4 CHỈ SỐ KPI PHẲNG (SINGLE SOURCE OF TRUTH)
               ------------------------------------------------- */
            .dx-kpi-strip {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                background: #FFFFFF;
                border: 1px solid #E2E8F0;
                border-radius: 10px;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
                overflow: hidden;
            }
            .dx-kpi-cell {
                padding: 16px 18px 14px;
                border-right: 1px solid #E2E8F0;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                min-width: 0;
                cursor: pointer;
                transition: background 0.14s ease;
            }
            .dx-kpi-cell:last-child { border-right: none; }
            .dx-kpi-cell:hover { background: #F8FAFC; }

            .dx-kpi-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 10px;
            }
            .dx-kpi-label {
                font-size: 12px;
                font-weight: 600;
                color: #475569;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .dx-kpi-pct {
                font-size: 11.5px;
                font-weight: 700;
                color: #334155;
                background: #F1F5F9;
                padding: 1.5px 7px;
                border-radius: 999px;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .dx-kpi-pct.is-primary {
                color: #7F1D1D;
                background: #FEF2F2;
            }
            .dx-kpi-pct.is-done {
                color: #166534;
                background: #F0FDF4;
            }

            .dx-kpi-value-row {
                display: flex;
                align-items: baseline;
                gap: 6px;
                margin-bottom: 8px;
                min-width: 0;
            }
            .dx-kpi-value {
                font-size: 26px;
                font-weight: 700;
                color: #0F172A;
                line-height: 1.1;
                letter-spacing: -0.5px;
                white-space: nowrap;
            }
            .dx-kpi-quota {
                font-size: 12.5px;
                font-weight: 500;
                color: #64748B;
                white-space: nowrap;
            }
            .dx-kpi-bar {
                width: 100%;
                height: 3.5px;
                border-radius: 999px;
                background: #E2E8F0;
                overflow: hidden;
                margin-bottom: 9px;
            }
            .dx-kpi-bar > div {
                height: 100%;
                border-radius: 999px;
                transition: width 0.5s ease;
            }
            .dx-kpi-sub {
                font-size: 11.5px;
                color: #64748B;
                line-height: 1.35;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .dx-kpi-sub strong {
                color: #334155;
                font-weight: 600;
            }

            /* -------------------------------------------------
               CARD CHUẨN PHẲNG
               ------------------------------------------------- */
            .dx-card {
                background: #FFFFFF;
                border: 1px solid #E2E8F0;
                border-radius: 10px;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
                overflow: hidden;
                min-width: 0;
                display: flex;
                flex-direction: column;
            }
            .dx-card-head {
                padding: 12px 16px;
                border-bottom: 1px solid #E2E8F0;
                background: #FFFFFF;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px 12px;
            }
            .dx-card-title-wrap {
                display: flex;
                flex-direction: column;
                gap: 1px;
                min-width: 0;
            }
            .dx-card-title {
                font-size: 13.5px;
                font-weight: 700;
                color: #0F172A;
                display: inline-flex;
                align-items: center;
                gap: 7px;
            }
            .dx-card-title svg {
                width: 15px;
                height: 15px;
                color: #64748B;
                flex-shrink: 0;
            }
            .dx-card-desc {
                font-size: 11.5px;
                color: #64748B;
            }
            .dx-card-tools {
                display: inline-flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 7px;
            }
            .dx-card-body {
                padding: 14px 16px;
                flex: 1;
                display: flex;
                flex-direction: column;
                min-width: 0;
            }

            /* Nút phân đoạn xám tinh gọn */
            .dx-seg {
                display: inline-flex;
                background: #F1F5F9;
                border: 1px solid #E2E8F0;
                border-radius: 7px;
                padding: 2px;
                gap: 2px;
            }
            .dx-seg-btn {
                border: none;
                background: transparent;
                color: #475569;
                font-size: 11.5px;
                font-weight: 600;
                padding: 3px 9px;
                border-radius: 5px;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.14s ease, color 0.14s ease;
            }
            .dx-seg-btn:hover { color: #0F172A; }
            .dx-seg-btn.active {
                background: #FFFFFF;
                color: #0F172A;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.09);
            }

            .dx-pill-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                border-radius: 6px;
                padding: 3.5px 9px;
                font-size: 11.5px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .dx-pill-btn:hover {
                background: #F1F5F9;
                border-color: #94A3B8;
                color: #0F172A;
            }

            /* -------------------------------------------------
               HÀNG 2: 2 CỘT CÂN ĐỐI (LỊCH TUẦN 58% | BIỂU ĐỒ THÁNG 42%)
               ------------------------------------------------- */
            .dx-main-grid {
                display: grid;
                grid-template-columns: minmax(0, 1.38fr) minmax(320px, 1fr);
                gap: 16px;
                align-items: stretch;
            }

            /* Điều hướng tuần gọn */
            .dx-wk-nav {
                display: inline-flex;
                align-items: center;
                border: 1px solid #E2E8F0;
                border-radius: 6px;
                background: #F8FAFC;
                overflow: hidden;
            }
            .dx-wk-nav-btn {
                width: 25px;
                height: 25px;
                border: none;
                background: transparent;
                color: #475569;
                font-size: 10px;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .dx-wk-nav-btn:hover {
                background: #E2E8F0;
                color: #0F172A;
            }
            .dx-wk-range {
                font-size: 11.5px;
                font-weight: 600;
                color: #1E293B;
                padding: 0 8px;
                border-left: 1px solid #E2E8F0;
                border-right: 1px solid #E2E8F0;
                white-space: nowrap;
                line-height: 25px;
            }

            /* Bảng tuần máy tính (trung tính, viền 1px sắc nét, không lòe loẹt) */
            .dx-wk-desktop {
                width: 100%;
                overflow-x: hidden;
                overflow-y: auto;
                max-height: 310px;
                border: 1px solid #E2E8F0;
                border-radius: 8px;
            }
            .dx-wk-table {
                width: 100%;
                table-layout: fixed;
                border-collapse: collapse;
                font-size: 11px;
            }
            .dx-wk-table th {
                position: sticky;
                top: 0;
                z-index: 2;
                background: #F8FAFC;
                color: #475569;
                font-size: 11px;
                font-weight: 600;
                text-align: center;
                padding: 7px 4px;
                border-bottom: 1px solid #E2E8F0;
                border-right: 1px solid #E2E8F0;
                line-height: 1.3;
            }
            .dx-wk-table th:last-child { border-right: none; }
            .dx-wk-table th.is-today {
                color: #7F1D1D;
                background: #FEF2F2;
                box-shadow: inset 0 -2px 0 #7F1D1D;
            }
            .dx-wk-table th.dx-wk-sess {
                width: 48px;
                vertical-align: middle;
                color: #64748B;
            }
            .dx-wk-table td {
                border-top: 1px solid #E2E8F0;
                border-right: 1px solid #E2E8F0;
                padding: 5px;
                vertical-align: top;
                background: #FFFFFF;
                min-width: 0;
                max-width: 0;
            }
            .dx-wk-table td:last-child { border-right: none; }
            .dx-wk-table td.is-today-col { background: #FCFCFD; }

            .dx-wk-slot {
                padding: 5px 6px;
                margin-bottom: 5px;
                border-radius: 5px;
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                border-left: 3px solid #475569;
                cursor: pointer;
                min-width: 0;
                overflow: hidden;
                transition: background 0.12s ease, border-color 0.12s ease;
            }
            .dx-wk-slot:last-child { margin-bottom: 0; }
            .dx-wk-slot:hover {
                background: #F1F5F9;
                border-color: #CBD5E1;
            }
            .dx-wk-slot.is-mine {
                background: #FEF2F2;
                border-color: #FECACA;
            }
            .dx-wk-slot-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 4px;
                font-size: 9.5px;
                color: #64748B;
                font-weight: 600;
                margin-bottom: 2px;
            }
            .dx-wk-hp {
                color: #0F172A;
                font-weight: 700;
                white-space: nowrap;
            }
            .dx-wk-cls {
                font-size: 10.5px;
                font-weight: 700;
                color: #0F172A;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                line-height: 1.25;
            }
            .dx-wk-les {
                font-size: 10.5px;
                font-weight: 500;
                color: #7F1D1D;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                line-height: 1.25;
            }
            .dx-wk-gv {
                font-size: 9.8px;
                color: #64748B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                line-height: 1.25;
                margin-top: 1px;
            }
            .dx-wk-conflict {
                display: block;
                margin-top: 3px;
                font-size: 9px;
                font-weight: 700;
                color: #991B1B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .dx-wk-empty {
                color: #CBD5E1;
                text-align: center;
                font-size: 11px;
                padding: 16px 0;
            }

            /* Bảng lưới tuần siêu gọn cho điện thoại (hiển thị trọn cả tuần, không cắt dòng) */
            .dx-wk-mobile {
                display: none;
                width: 100%;
                border: 1px solid #E2E8F0;
                border-radius: 8px;
                overflow: hidden;
            }
            .dx-wm-table {
                width: 100%;
                table-layout: fixed;
                border-collapse: collapse;
                font-size: 10px;
            }
            .dx-wm-table th {
                background: #F8FAFC;
                color: #475569;
                font-size: 10.5px;
                font-weight: 700;
                text-align: center;
                padding: 5px 4px;
                border-bottom: 1px solid #E2E8F0;
                border-right: 1px solid #E2E8F0;
                line-height: 1.2;
            }
            .dx-wm-table th:last-child,
            .dx-wm-table td:last-child { border-right: none; }
            .dx-wm-table .dx-wm-day-col {
                width: 42px;
                vertical-align: middle;
                text-align: center;
                padding: 4px 2px;
                background: #F8FAFC;
            }
            .dx-wm-table tbody tr {
                border-bottom: 1px solid #E2E8F0;
            }
            .dx-wm-table tbody tr:last-child { border-bottom: none; }
            .dx-wm-table tbody tr.is-today .dx-wm-day-col {
                background: #FEF2F2;
                color: #7F1D1D;
                box-shadow: inset 2.5px 0 0 #7F1D1D;
            }
            .dx-wm-table tbody tr.is-today td { background: #FFFCFC; }
            .dx-wm-table td {
                padding: 4px;
                vertical-align: top;
                border-right: 1px solid #E2E8F0;
                background: #FFFFFF;
                min-width: 0;
            }
            .dx-wm-table tbody tr.is-empty-day td {
                padding: 3px 4px;
                vertical-align: middle;
            }
            .dx-wm-dname {
                display: block;
                font-size: 10.5px;
                font-weight: 700;
                color: #0F172A;
                line-height: 1.15;
            }
            .dx-wm-table tbody tr.is-today .dx-wm-dname { color: #7F1D1D; }
            .dx-wm-ddate {
                display: block;
                font-size: 9px;
                font-weight: 500;
                color: #64748B;
                margin-top: 1px;
                line-height: 1.1;
            }
            .dx-wm-chip {
                -webkit-appearance: none;
                appearance: none;
                display: block;
                width: 100%;
                text-align: left;
                font-family: inherit;
                padding: 3px 4px;
                margin: 0 0 3px 0;
                border-radius: 4px;
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                border-left: 2.5px solid #475569;
                font-size: 9.8px;
                font-weight: 600;
                color: #0F172A;
                line-height: 1.25;
                letter-spacing: -0.15px;
                word-break: break-word;
                cursor: pointer;
                transition: background 0.12s ease;
            }
            .dx-wm-chip:last-child { margin-bottom: 0; }
            .dx-wm-chip:active { background: #E2E8F0; }
            .dx-wm-chip.is-mine {
                background: #FEF2F2;
                border-color: #FECACA;
            }
            .dx-wm-chip.is-conflict {
                background: #FEF2F2;
                border-color: #FCA5A5;
            }
            .dx-wm-warn {
                color: #991B1B;
                font-weight: 800;
            }
            .dx-wm-empty {
                color: #CBD5E1;
                text-align: center;
                font-size: 10.5px;
                line-height: 1.2;
            }
            .dx-wm-hint {
                display: none;
                font-size: 10.5px;
                color: #94A3B8;
                font-style: italic;
            }

            .dx-wk-foot {
                margin-top: 10px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px 12px;
                font-size: 11.5px;
                color: #64748B;
            }
            .dx-wk-legend {
                display: inline-flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px 10px;
            }
            .dx-wk-lg-item {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 11px;
                color: #475569;
            }
            .dx-wk-swatch {
                width: 8px;
                height: 8px;
                border-radius: 2px;
                display: inline-block;
            }

            /* Biểu đồ cột chồng tinh gọn theo tháng */
            .dx-chart-wrap {
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                min-width: 0;
            }
            .dx-chart-scroll {
                width: 100%;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .dx-chart-legend {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px 14px;
                margin-top: 10px;
                padding-top: 10px;
                border-top: 1px solid #F1F5F9;
                font-size: 11.5px;
                color: #475569;
            }
            .dx-chart-legend span {
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            .dx-bar-hit {
                cursor: pointer;
                transition: opacity 0.12s ease;
            }
            .dx-bar-hit:hover { opacity: 0.82; }

            /* -------------------------------------------------
               HÀNG 3: BẢNG SỐ LIỆU CHUẨN (13 GV / BUỔI GIẢNG SẮP TỚI)
               ------------------------------------------------- */
            .dx-table-scroll {
                width: 100%;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .dx-ledger {
                width: 100%;
                border-collapse: collapse;
                font-size: 12.5px;
            }
            .dx-ledger th {
                background: #F8FAFC;
                color: #475569;
                font-size: 11.5px;
                font-weight: 600;
                padding: 9px 12px;
                border-bottom: 1px solid #E2E8F0;
                text-align: left;
                white-space: nowrap;
            }
            .dx-ledger th.num,
            .dx-ledger td.num {
                text-align: right;
            }
            .dx-ledger th.ctr,
            .dx-ledger td.ctr {
                text-align: center;
            }
            .dx-ledger td {
                padding: 9px 12px;
                border-bottom: 1px solid #F1F5F9;
                color: #1E293B;
                vertical-align: middle;
                white-space: nowrap;
            }
            .dx-ledger tr:last-child td { border-bottom: none; }
            .dx-ledger tbody tr {
                transition: background 0.12s ease;
            }
            .dx-ledger tbody tr:hover {
                background: #F8FAFC;
            }
            .dx-ledger tr.is-clickable { cursor: pointer; }
            .dx-gv-cell {
                display: flex;
                flex-direction: column;
                gap: 1px;
                white-space: normal;
                min-width: 190px;
            }
            .dx-gv-name {
                font-weight: 600;
                color: #0F172A;
            }
            .dx-gv-role {
                font-size: 11px;
                color: #64748B;
            }
            .dx-inline-prog {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                min-width: 128px;
            }
            .dx-inline-track {
                flex: 1;
                height: 5px;
                border-radius: 999px;
                background: #E2E8F0;
                overflow: hidden;
            }
            .dx-inline-fill {
                height: 100%;
                border-radius: 999px;
                background: #7F1D1D;
            }
            .dx-inline-fill.is-done { background: #15803D; }
            .dx-inline-pct {
                font-size: 11.5px;
                font-weight: 600;
                color: #334155;
                min-width: 38px;
                text-align: right;
            }

            /* Nhãn trạng thái phẳng tối giản */
            .dx-status {
                display: inline-block;
                padding: 2px 8px;
                border-radius: 999px;
                font-size: 11px;
                font-weight: 600;
                border: 1px solid transparent;
                white-space: nowrap;
            }
            .dx-status.st-approved {
                background: #F0FDF4;
                color: #166534;
                border-color: #BBF7D0;
            }
            .dx-status.st-pending {
                background: #FFFBEB;
                color: #92400E;
                border-color: #FDE68A;
            }
            .dx-status.st-draft {
                background: #F8FAFC;
                color: #475569;
                border-color: #E2E8F0;
            }
            .dx-status.st-conflict {
                background: #FEF2F2;
                color: #991B1B;
                border-color: #FECACA;
            }

            .dx-action-link {
                display: inline-block;
                padding: 2px 7px;
                border-radius: 5px;
                border: 1px solid #E2E8F0;
                background: #FFFFFF;
                color: #334155;
                font-size: 11px;
                font-weight: 600;
                text-decoration: none;
                cursor: pointer;
                margin-left: 4px;
            }
            .dx-action-link:hover {
                border-color: #7F1D1D;
                color: #7F1D1D;
                background: #FEF2F2;
            }

            .dx-empty-state {
                padding: 24px 16px;
                text-align: center;
                color: #64748B;
                font-size: 12.5px;
            }

            /* Tooltip phẳng, sạch */
            .dx-tooltip {
                position: fixed;
                z-index: 10090;
                pointer-events: none;
                background: #0F172A;
                color: #F8FAFC;
                border-radius: 7px;
                padding: 8px 11px;
                font-size: 11.5px;
                line-height: 1.5;
                box-shadow: 0 10px 24px rgba(15, 23, 42, 0.24);
                max-width: 260px;
                opacity: 0;
                transform: translateY(3px);
                transition: opacity 0.1s ease, transform 0.1s ease;
            }
            .dx-tooltip.show {
                opacity: 1;
                transform: translateY(0);
            }

            /* -------------------------------------------------
               RESPONSIVE TABLET & ĐIỆN THOẠI
               ------------------------------------------------- */
            @media (max-width: 1100px) {
                .dx-main-grid { grid-template-columns: 1fr; }
            }

            @media (max-width: 768px) {
                #tab-overview .section-title { font-size: 18px; }
                .dx-kpi-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .dx-kpi-cell {
                    padding: 13px 14px 12px;
                    border-bottom: 1px solid #E2E8F0;
                }
                .dx-kpi-cell:nth-child(2n) { border-right: none; }
                .dx-kpi-cell:nth-last-child(-n+2) { border-bottom: none; }
                .dx-kpi-value { font-size: 22px; }
                .dx-kpi-quota { font-size: 11.5px; }
                .dx-kpi-sub { font-size: 10.8px; }

                .dx-wk-desktop { display: none !important; }
                .dx-wk-mobile { display: block !important; }
                .dx-wm-hint { display: inline !important; }
                .dx-card-head { padding: 11px 13px; }
                .dx-card-body { padding: 12px 13px; }
                .dx-ledger th, .dx-ledger td { padding: 8px 9px; font-size: 12px; }
                .dx-gv-cell { min-width: 150px; }
            }

            @media (max-width: 360px) {
                .dx-wm-table .dx-wm-day-col { width: 38px; }
                .dx-wm-chip {
                    font-size: 9.1px;
                    padding: 2.5px 3px;
                    letter-spacing: -0.2px;
                }
            }

            @media print {
                .dx-demo-banner,
                .dx-tooltip,
                .dx-wk-nav,
                .dx-seg { display: none !important; }
                .dx-card, .dx-kpi-strip { box-shadow: none !important; }
            }
        `;
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH CHUNG
    // =========================================================================
    function fmtNum(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 1;
        const p = Math.pow(10, d);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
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
            if (parts.length === 2 && parts[1].length <= 2) s = parts[0] + '.' + parts[1];
            else s = s.replace(/,/g, '');
        } else if (s.includes('.')) {
            const parts = s.split('.');
            if (parts.length === 2 && parts[1].length === 3 && Number(parts[0]) >= 1) s = parts.join('');
        }
        const n = Number(s);
        return isFinite(n) ? n : 0;
    }

    function isHeadOverviewScope(APP, u) {
        if (!u) return false;
        if (u.isHead || u.id === 'GV01') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(u));
    }

    function getMondayISO(dateOrIso) {
        let d;
        if (dateOrIso instanceof Date) {
            d = new Date(dateOrIso.getFullYear(), dateOrIso.getMonth(), dateOrIso.getDate(), 12, 0, 0);
        } else {
            const m = String(dateOrIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
            d = m
                ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
                : new Date();
            d.setHours(12, 0, 0, 0);
        }
        const day = d.getDay();
        const diff = (day === 0) ? -6 : (1 - day);
        d.setDate(d.getDate() + diff);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function addDaysISO(iso, delta) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        const d = m
            ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
            : new Date();
        d.setDate(d.getDate() + (Number(delta) || 0));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function fmtDdMm(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? `${m[3]}/${m[2]}` : String(iso || '');
    }

    function fmtDdMmYyyy(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
    }

    function fmtShortDayWord(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        const map = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
        return map[d.getDay()] || '';
    }

    function shortCampusTag(campus) {
        const c = String(campus || '').toUpperCase();
        if (c === 'LTT') return '58 LTT';
        if (c === 'TBH') return '112 TBH';
        return c || '';
    }

    function formatShortClassName(rawName) {
        let s = String(rawName || '').trim();
        if (!s) return '';
        s = s.replace(/^lớp\s+/i, '').trim();
        s = s.replace(/trung\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'TCLLCT');
        s = s.replace(/trung\s*cấp\s*llct/gi, 'TCLLCT');
        s = s.replace(/cao\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'CCLLCT');
        s = s.replace(/cao\s*cấp\s*llct/gi, 'CCLLCT');
        s = s.replace(/sơ\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'SCLLCT');
        s = s.replace(/sơ\s*cấp\s*llct/gi, 'SCLLCT');
        s = s.replace(/\s*[-–—]?\s*(?:khóa|khoá|k)\.?\s*(\d+[a-z0-9]*)/gi, (_, code) => `-K${code.toUpperCase()}`);
        s = s.replace(/\s*[-–—]\s*/g, '-').replace(/-{2,}/g, '-').replace(/\s+/g, ' ').trim();
        s = s.replace(/^(TCLLCT|CCLLCT|SCLLCT)\s+(K\d)/i, '$1-$2');
        return s;
    }

    function getDisplayHpCode(sc) {
        if (!sc) return '';
        const rawHp = String(sc.hp || '').trim();
        if (rawHp && rawHp.toUpperCase() !== 'CT_CU') return rawHp;
        const explicit = String(sc.customHpCode || '').trim();
        if (explicit && explicit.toUpperCase() !== 'CT_CU') return explicit;

        const headerText = [sc.customHpTitle, sc.className, sc.notes].filter(Boolean).join(' ');
        const romanMatch = headerText.match(/\b([A-E])\.(III|II|IV|I|V)\b/i);
        if (romanMatch) return `${romanMatch[1].toUpperCase()}.${romanMatch[2].toUpperCase()}`;

        const numMatch = headerText.match(/(?:^|[\s,:(–-])([ABCE])\s*([1-3])(?=$|[\s,.:;)–-])/i);
        if (numMatch) {
            const rMap = { '1': 'I', '2': 'II', '3': 'III' };
            return `${numMatch[1].toUpperCase()}.${rMap[numMatch[2]]}`;
        }

        const sessionsText = (Array.isArray(sc.sessions) ? sc.sessions : [])
            .map(s => String((s && s.content) || ''))
            .join(' ');
        const combined = `${headerText} ${sessionsText}`;

        if (/đường lối|kinh tế thị trường|công nghiệp hóa|\bcnh\b|\bhđh\b|đối ngoại|dân tộc.*tôn giáo|quốc phòng.*an ninh|an sinh xã hội/i.test(combined)) return 'B.II';
        if (/lịch sử đảng|ra đời.*1930|cách mạng tháng tám|kháng chiến chống pháp|kháng chiến chống mỹ/i.test(combined)) return 'B.I';
        if (/xây dựng đảng|tổ chức cơ sở đảng|kiểm tra.*giám sát|kỷ luật đảng|công tác tư tưởng|công tác tổ chức/i.test(combined)) return 'C.I';
        if (/mttq|mặt trận tổ quốc|tổ chức chính trị\s*-\s*xã hội|vận động quần chúng/i.test(combined)) return 'C.III';
        if (/thực tiễn.*địa phương|tỉnh gia lai/i.test(combined)) return 'E.I';
        return 'PDF';
    }

    // Màu viền mảnh, dịu & trang nhã cho từng học phần trong lịch tuần
    function getHpAccentColor(hpCode) {
        const code = String(hpCode || '').toUpperCase();
        if (code === 'B.I') return '#334155';
        if (code === 'B.II') return '#0F766E';
        if (code === 'C.I') return '#7F1D1D';
        if (code === 'C.III') return '#475569';
        if (code === 'E.I') return '#92400E';
        return '#64748B';
    }

    function resolveClusterStartTitle(sessions, idx) {
        if (!Array.isArray(sessions) || idx < 0 || idx >= sessions.length) return '';
        let i = idx;
        while (i > 0 && /^tiếp\s*theo$/i.test(String((sessions[i] && sessions[i].content) || '').trim())) {
            i--;
        }
        return String((sessions[i] && sessions[i].content) || '').trim();
    }

    function formatShortLessonTitle(rawTitle, sessions, idx) {
        const raw = String(rawTitle || '').trim();
        if (!raw) return 'Buổi giảng';
        if (/^tiếp\s*theo$/i.test(raw)) {
            const parent = resolveClusterStartTitle(sessions, idx);
            if (parent && parent !== raw) {
                const pMatch = parent.match(/^bài\s*(\d+[a-z]?)(?=\s|[.:,\-–—]|$)/i);
                if (pMatch) return `Bài ${pMatch[1]} (tt)`;
            }
            return 'Tiếp theo';
        }
        const lessonMatch = raw.match(/^bài\s*(\d+[a-z]?)(?=\s|[.:,\-–—]|$)/i);
        if (lessonMatch) {
            const hasCont = /\(?\s*(?:tiếp\s*theo|tt)\s*\)?\s*$/i.test(raw);
            return hasCont ? `Bài ${lessonMatch[1]} (tt)` : `Bài ${lessonMatch[1]}`;
        }
        if (/^tự\s*nghiên\s*cứu/i.test(raw)) return 'Tự NC';
        if (/^(thi|kiểm\s*tra)/i.test(raw)) return 'Thi HP';
        if (/^ôn\s*tập/i.test(raw)) return 'Ôn tập';
        return raw.length > 20 ? raw.slice(0, 19) + '…' : raw;
    }

    function formatFullLessonTitle(rawTitle, sessions, idx) {
        const raw = String(rawTitle || '').trim();
        if (!raw) return 'Buổi giảng';
        if (/^tiếp\s*theo$/i.test(raw)) {
            const parent = resolveClusterStartTitle(sessions, idx);
            if (parent && parent !== raw) return `${parent} (tiếp theo)`;
        }
        return raw;
    }

    function fmtTinyDayCode(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        const map = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
        return map[d.getDay()] || '';
    }

    // Mã hóa tên lớp ngắn gọn cho điện thoại: "TCLLCT-K6A" -> "K6A", "CCLLCT-K2" -> "CC.K2"
    function encodeClassCode(rawName, shortCls) {
        const base = String(shortCls || formatShortClassName(rawName) || '').trim();
        if (!base) return 'Lớp';
        const kMatch = base.match(/(?:^|[-–\s])K(\d+[A-Z0-9]*)(?=$|[-–\s(])/i);
        if (kMatch) {
            const kCode = 'K' + kMatch[1].toUpperCase();
            if (/^CCLLCT/i.test(base)) return `CC.${kCode}`;
            if (/^SCLLCT/i.test(base)) return `SC.${kCode}`;
            return kCode;
        }
        const compact = base
            .replace(/^lớp\s+/i, '')
            .replace(/bồi\s*dưỡng/gi, 'BD')
            .replace(/\([^)]*\)/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        return compact.length > 10 ? compact.slice(0, 9) + '…' : compact;
    }

    function extractNameTokens(rawName) {
        const cleaned = String(rawName || '')
            .replace(/\([^)]*\)/g, '')
            .replace(/^\d+\.\s*/, '')
            .replace(/\b(PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        return cleaned ? cleaned.split(' ') : [];
    }

    // Tự động rút gọn tên gọi chính ("Cơ", "Yến"...) và thêm chữ lót viết tắt nếu bị trùng tên
    function buildShortLecturerMap(entries, staffRows) {
        const pureToTokens = {};
        const addName = (raw) => {
            if (!raw || /tự nghiên cứu|phòng qlđt|ban coi thi/i.test(String(raw))) return;
            const tokens = extractNameTokens(raw);
            if (!tokens.length) return;
            const pure = tokens.join(' ').toLowerCase();
            if (!pureToTokens[pure]) pureToTokens[pure] = tokens;
        };
        (Array.isArray(staffRows) ? staffRows : []).forEach(r => addName(r && r.name));
        (Array.isArray(entries) ? entries : []).forEach(e => addName(e && e.gvDisplay));

        const givenBuckets = {};
        Object.keys(pureToTokens).forEach(pure => {
            const tokens = pureToTokens[pure];
            const gKey = tokens[tokens.length - 1].toLowerCase();
            if (!givenBuckets[gKey]) givenBuckets[gKey] = [];
            givenBuckets[gKey].push(pure);
        });

        const shortMap = {};
        Object.keys(givenBuckets).forEach(gKey => {
            const list = givenBuckets[gKey];
            if (list.length === 1) {
                const t = pureToTokens[list[0]];
                shortMap[list[0]] = t[t.length - 1];
            } else {
                const midMap = {};
                list.forEach(pure => {
                    const t = pureToTokens[pure];
                    const midInit = t.length >= 2 ? t[t.length - 2].charAt(0).toUpperCase() : '';
                    const key = midInit + '.' + t[t.length - 1];
                    if (!midMap[key]) midMap[key] = [];
                    midMap[key].push(pure);
                });
                Object.keys(midMap).forEach(key => {
                    if (midMap[key].length === 1) {
                        shortMap[midMap[key][0]] = key;
                    } else {
                        midMap[key].forEach(pure => {
                            const t = pureToTokens[pure];
                            const famInit = t[0] ? t[0].charAt(0).toUpperCase() : '';
                            shortMap[pure] = `${famInit}.${key}`;
                        });
                    }
                });
            }
        });
        return shortMap;
    }

    function encodeShortLecturerName(gvDisplay, shortMap) {
        const raw = String(gvDisplay || '').trim();
        if (!raw || raw === '—' || /tự nghiên cứu/i.test(raw)) return '';
        if (/phòng qlđt/i.test(raw)) return 'QLĐT';
        if (/ban coi thi/i.test(raw)) return 'Coi thi';
        const tokens = extractNameTokens(raw);
        if (!tokens.length) return '';
        const pure = tokens.join(' ').toLowerCase();
        return (shortMap && shortMap[pure]) ? shortMap[pure] : tokens[tokens.length - 1];
    }

    // Mã hóa 1 ô lịch tuần điện thoại: "K6A-B.II.Bài 7, Cơ" / "K5B-B.II.Bài 5, Yến"
    function encodeMobileSlotText(e, isHead, shortMap) {
        const cls = encodeClassCode(e.fullClassName, e.shortCls);
        const hp = String(e.displayHp || '').trim();
        const les = String(e.shortLesson || 'Buổi').replace(/\s+\(tt\)$/i, '(tt)');
        const headCode = `${cls}-${hp ? hp + '.' : ''}${les}`;

        if (isHead) {
            const gvShort = encodeShortLecturerName(e.gvDisplay, shortMap);
            return gvShort ? `${headCode}, ${gvShort}` : headCode;
        }
        // Chế độ cá nhân: thay tên mình bằng mã phòng/cơ sở gọn để tiện xem nhanh
        const roomShort = e.room
            ? String(e.room).replace(/giảng\s*đường\s*/gi, 'GĐ').replace(/\s+/g, '')
            : (String(e.campusTag || '').includes('LTT') ? 'LTT' : (String(e.campusTag || '').includes('TBH') ? 'TBH' : ''));
        return roomShort ? `${headCode}, ${roomShort}` : headCode;
    }

    function ensureDashWeekMonday(m) {
        if (dashWeekMondayISO && /^\d{4}-\d{2}-\d{2}$/.test(dashWeekMondayISO)) {
            return dashWeekMondayISO;
        }
        dashWeekMondayISO = (m && m.dashDefaultWeekISO) || getMondayISO(new Date());
        return dashWeekMondayISO;
    }

    function getIconSVG(name) {
        const a = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
        switch (name) {
            case 'calendar':
                return `<svg ${a}><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`;
            case 'chart':
                return `<svg ${a}><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`;
            case 'users':
                return `<svg ${a}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
            case 'clock':
                return `<svg ${a}><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`;
            default:
                return '';
        }
    }

    function getStatusClass(status) {
        if (status === 'Đã duyệt') return 'st-approved';
        if (status === 'Chờ duyệt') return 'st-pending';
        return 'st-draft';
    }

    // =========================================================================
    // 3. TOOLTIP NỔI PHẲNG
    // =========================================================================
    function ensureTooltip() {
        if (tooltipEl) return tooltipEl;
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'dx-tooltip';
        tooltipEl.className = 'dx-tooltip no-print';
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
        let x = clientX + 12;
        let y = clientY - rect.height - 10;
        if (x + rect.width > window.innerWidth - pad) x = window.innerWidth - rect.width - pad;
        if (x < pad) x = pad;
        if (y < pad) y = clientY + 16;
        if (y + rect.height > window.innerHeight - pad) y = window.innerHeight - rect.height - pad;
        tooltipEl.style.left = x + 'px';
        tooltipEl.style.top = y + 'px';
    }

    function hideTooltip() {
        if (tooltipEl) tooltipEl.classList.remove('show');
    }

    // =========================================================================
    // 4. DỰNG KHUNG DOM & ĐỒNG BỘ TỰ GHI NHẬN GIỜ TỰ NHẬP
    // =========================================================================
    function ensureDashboardDOM() {
        const tab = document.getElementById('tab-overview');
        if (!tab) return false;

        // Nút Xem thử mẫu trung tính, gọn nhẹ
        const toolbar = tab.querySelector('.section-head .toolbar');
        if (toolbar && !document.getElementById('btn-dash-demo-toggle')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btn-dash-demo-toggle';
            btn.className = 'btn dx-btn-secondary';
            btn.textContent = 'Xem số liệu mẫu';
            btn.onclick = dashToggleDemo;
            toolbar.insertBefore(btn, toolbar.firstChild);
        }

        // Bỏ emoji thừa ở nút Tải .ics để đồng bộ sự trang trọng
        const icsBtn = tab.querySelector('.section-head .toolbar button[onclick*="downloadAllICS"]');
        if (icsBtn && /📅/.test(icsBtn.textContent || '')) {
            icsBtn.textContent = 'Tải lịch .ics';
        }

        const anchor = tab.querySelector('.kpi-strip');
        if (!document.getElementById('dash-demo-banner')) {
            const banner = document.createElement('div');
            banner.id = 'dash-demo-banner';
            banner.className = 'dx-demo-banner no-print';
            banner.innerHTML = `
                <span>Đang hiển thị <strong>dữ liệu mẫu minh họa</strong> (không làm thay đổi dữ liệu thật trên Google Sheets).</span>
                <button type="button" class="dx-text-link" onclick="dashToggleDemo()">Quay về số liệu thật</button>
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
            scrollWrap.classList.toggle('dx-clean-bg', tab.classList.contains('active'));
        }
        return true;
    }

    function autoApproveAllPersonalLogs(APP, persist) {
        if (isAutoApprovingLogs || !APP || typeof APP.getState !== 'function') return false;
        const st = APP.getState();
        if (!st || !Array.isArray(st.logs)) return false;

        let changed = false;
        st.logs.forEach(lg => {
            if (lg && lg.status !== 'Đã duyệt') {
                lg.status = 'Đã duyệt';
                lg.autoApproved = true;
                changed = true;
            }
        });

        if (changed && persist && typeof APP.saveState === 'function') {
            isAutoApprovingLogs = true;
            try { APP.saveState(); } catch (e) {} finally { isAutoApprovingLogs = false; }
        }
        return changed;
    }

    function patchLogsNoApprovalUI() {
        const tbody = document.getElementById('logs-table-body');
        if (!tbody) return;
        tbody.querySelectorAll('tr').forEach(tr => {
            tr.querySelectorAll('.badge').forEach(b => {
                const txt = (b.textContent || '').trim();
                if (/^(chờ duyệt|đã duyệt)$/i.test(txt)) {
                    b.textContent = 'Đã ghi nhận';
                    b.className = 'badge badge-green';
                    b.style.cursor = 'default';
                    b.removeAttribute('onclick');
                }
            });
            tr.querySelectorAll('button').forEach(btn => {
                const oc = btn.getAttribute('onclick') || '';
                const tt = btn.getAttribute('title') || '';
                if (/toggleLogStatus|quickApproveLog/i.test(oc) || /phê duyệt|duyệt nhanh|chuyển trạng thái/i.test(tt)) {
                    btn.style.display = 'none';
                }
            });
        });
    }

    function patchHeadNotifNoPersonalLogs() {
        if (isPatchingBell) return;
        const listEl = document.getElementById('head-notif-list');
        const badge = document.getElementById('head-notif-badge');
        if (!listEl || !badge) return;

        isPatchingBell = true;
        try {
            const isPersonalLogText = (str) => {
                const t = String(str || '');
                if (/mật khẩu|lịch giảng|trùng|giáo án|slide/i.test(t)) return false;
                return /tự nhập|nhật ký|đầu việc|chờ duyệt giờ|quickApproveLog|toggleLogStatus|switchTab\(['"]logs['"]\)/i.test(t);
            };
            listEl.querySelectorAll('.notif-item').forEach(item => {
                if (item.closest('.auth-reset-notif-node')) return;
                const oc = item.getAttribute('onclick') || '';
                const txt = item.textContent || '';
                if (isPersonalLogText(oc) || isPersonalLogText(txt)) item.style.display = 'none';
            });
            listEl.querySelectorAll('.notif-group-hdr').forEach(hdr => {
                if (hdr.closest('.auth-reset-notif-node')) return;
                if (isPersonalLogText(hdr.textContent || '')) hdr.style.display = 'none';
            });

            let baseVisible = 0;
            let resetVisible = 0;
            listEl.querySelectorAll('.notif-item').forEach(item => {
                if (item.style.display === 'none') return;
                if (item.closest('.auth-reset-notif-node')) resetVisible++;
                else baseVisible++;
            });
            const total = baseVisible + resetVisible;
            badge.setAttribute('data-base-cnt', String(baseVisible));
            badge.textContent = total > 99 ? '99+' : String(total);
            badge.classList.toggle('show', total > 0);
        } finally {
            isPatchingBell = false;
        }
    }

    // =========================================================================
    // 5. DỰNG CÁC KHỐI GIAO DIỆN (KHÔNG TRÙNG LẶP SỐ LIỆU)
    // =========================================================================
    function renderActionAlertHTML(m) {
        const sc = m.schedCounts || { pending: 0, conflicts: 0 };
        if (sc.pending <= 0 && sc.conflicts <= 0) return '';

        const parts = [];
        if (sc.conflicts > 0) {
            parts.push(`<span><i class="dx-alert-dot" style="background:#991B1B;"></i><strong>${sc.conflicts}</strong> buổi cảnh báo trùng lịch giảng viên</span>`);
        }
        if (sc.pending > 0) {
            parts.push(`<span><i class="dx-alert-dot" style="background:#B45309;"></i><strong>${sc.pending}</strong> lịch giảng đang chờ Trưởng khoa ký duyệt</span>`);
        }
        const cls = sc.conflicts > 0 ? 'dx-alert-strip is-critical' : 'dx-alert-strip';
        return `
            <div class="${cls}">
                <div class="dx-alert-items">${parts.join('')}</div>
                <button type="button" class="dx-text-link" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('list'); else if(typeof setSchedView==='function') setSchedView('list');">Mở Lịch giảng để xử lý →</button>
            </div>
        `;
    }

    /**
     * HÀNG 1: Dải 4 chỉ số KPI phẳng — Nơi DUY NHẤT hiển thị 4 tổng số & % định mức
     */
    function renderKpiStripHTML(m, esc) {
        const totalTeaching = Math.round((m.directHours + m.convertHours) * 10) / 10;
        const pct = (v, q) => (q > 0 ? Math.round((v / q) * 1000) / 10 : 0);

        const items = [
            {
                label: 'Giờ giảng dạy',
                value: `${fmtNum(totalTeaching, 1)}h`,
                quota: `/ ${fmtNum(m.directQuota, 0)}h`,
                pct: pct(totalTeaching, m.directQuota),
                barColor: THEME.brand,
                primary: true,
                sub: `Đứng lớp: <strong>${fmtNum(m.directHours, 1)}h</strong> · Quy đổi: <strong>${fmtNum(m.convertHours, 1)}h</strong>`,
                tip: `<strong>Giờ chuẩn Giảng dạy</strong><br>Đứng lớp (lịch đã duyệt): ${fmtNum(m.directHours, 1)}h (${m.directSessions} buổi)<br>Quy đổi chấm thi &amp; khác: ${fmtNum(m.convertHours, 1)}h<br>Bấm để mở biểu mẫu Giờ giảng`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('giogiang');`
            },
            {
                label: 'Nghiên cứu khoa học',
                value: `${fmtNum(m.nckhHours, 1)}h`,
                quota: `/ ${fmtNum(m.nckhQuota, 0)}h`,
                pct: pct(m.nckhHours, m.nckhQuota),
                barColor: THEME.slateDark,
                primary: false,
                sub: `${m.nckhCount} đề tài, bài viết đã ghi nhận`,
                tip: `<strong>Nghiên cứu khoa học (QĐ 988)</strong><br>Thực hiện: ${fmtNum(m.nckhHours, 1)}h / ${fmtNum(m.nckhQuota, 0)}h<br>Bấm để mở biểu mẫu NCKH`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nckh');`
            },
            {
                label: 'Nghiên cứu thực tế',
                value: `${fmtNum(m.ncttDays, 0)} ngày`,
                quota: `/ ${fmtNum(m.ncttQuota, 0)} ngày`,
                pct: pct(m.ncttDays, m.ncttQuota),
                barColor: THEME.slate,
                primary: false,
                sub: `${m.ncttTrips} đợt thực tế cơ sở`,
                tip: `<strong>Nghiên cứu thực tế (NCTT)</strong><br>Thực hiện: ${fmtNum(m.ncttDays, 0)} / ${fmtNum(m.ncttQuota, 0)} ngày<br>Bấm để mở biểu mẫu NCTT`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nctt');`
            },
            {
                label: 'Dự giờ & Thao giảng',
                value: `${fmtNum(m.dgtgCount, 0)}`,
                quota: `/ ${fmtNum(m.dgtgQuota, 0)} lần`,
                pct: pct(m.dgtgCount, m.dgtgQuota),
                barColor: THEME.slate,
                primary: false,
                sub: `Dự giờ: <strong>${m.dgCount}</strong> · Thao giảng: <strong>${m.tgCount}</strong>`,
                tip: `<strong>Dự giờ &amp; Thao giảng</strong><br>Dự giờ: ${m.dgCount} lần · Thao giảng: ${m.tgCount} lần<br>Bấm để mở biểu mẫu DG/TG`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('thaogiang');`
            }
        ];

        return `
            <div class="dx-kpi-strip">
                ${items.map(it => {
                    const barW = Math.max(0, Math.min(100, it.pct));
                    const pctCls = it.pct >= 100 ? 'dx-kpi-pct is-done' : (it.primary ? 'dx-kpi-pct is-primary' : 'dx-kpi-pct');
                    return `
                        <div class="dx-kpi-cell" data-tip="${esc(it.tip)}" onclick="${it.click}">
                            <div class="dx-kpi-top">
                                <span class="dx-kpi-label">${esc(it.label)}</span>
                                <span class="${pctCls}">${fmtNum(it.pct, 1)}%</span>
                            </div>
                            <div class="dx-kpi-value-row">
                                <span class="dx-kpi-value">${esc(it.value)}</span>
                                <span class="dx-kpi-quota">${esc(it.quota)}</span>
                            </div>
                            <div class="dx-kpi-bar">
                                <div style="width:${barW.toFixed(1)}%; background:${it.pct >= 100 ? '#15803D' : it.barColor};"></div>
                            </div>
                            <div class="dx-kpi-sub">${it.sub}</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    /**
     * HÀNG 2 (TRÁI): Lịch giảng trong tuần (phân vai Trưởng Khoa / Cá nhân)
     */
    function renderWeeklyScheduleCardHTML(m, esc) {
        const isHead = !!m.isHeadScope;
        const title = isHead ? 'Lịch giảng tuần — Toàn Khoa' : 'Lịch giảng tuần — Cá nhân';
        const targetView = isHead ? 'week' : 'my';

        const monISO = ensureDashWeekMonday(m);
        const sunISO = addDaysISO(monISO, 6);
        const friISO = addDaysISO(monISO, 4);
        const todayISO = m.todayISO || new Date().toISOString().slice(0, 10);

        const allEntries = Array.isArray(m.allWeekEntries) ? m.allWeekEntries : [];
        const scoped = isHead ? allEntries : allEntries.filter(e => e && e.isMine);
        const weekEntries = scoped.filter(e => e && e.date >= monISO && e.date <= sunISO);

        const hasSat = weekEntries.some(e => e.date === addDaysISO(monISO, 5));
        const hasSun = weekEntries.some(e => e.date === sunISO);
        const dayCount = hasSun ? 7 : (hasSat ? 6 : 5);
        const weekDays = Array.from({ length: dayCount }, (_, i) => addDaysISO(monISO, i));
        const endISO = hasSun ? sunISO : (hasSat ? addDaysISO(monISO, 5) : friISO);

        const renderSlotHTML = (e) => {
            const accent = getHpAccentColor(e.displayHp);
            const tip = `<strong>Lớp ${esc(e.fullClassName || e.shortCls)}</strong> (${esc(e.displayHp)})<br>${esc(e.fullLesson)}<br>${esc(e.campusTag)}${e.room ? ' · ' + esc(e.room) : ''}${e.hours ? ' · ' + e.hours + ' tiết' : ''}<br>GV: ${esc(e.gvDisplay)} · ${esc(e.status)}${e.conflictText ? `<br><span style="color:#FCA5A5;">${esc(e.conflictText)}</span>` : ''}`;
            const subLine = isHead ? e.gvDisplay : (e.room ? `${e.room} · ${e.status}` : e.status);
            const clickAttr = e.schedId
                ? `onclick="dashOpenScheduleFromWeek('${esc(e.schedId)}')"`
                : `onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('${targetView}'); else if(typeof setSchedView==='function') setSchedView('${targetView}');"`;
            return `
                <div class="dx-wk-slot ${(isHead && e.isMine) ? 'is-mine' : ''}" style="border-left-color:${accent};" data-tip="${esc(tip)}" ${clickAttr}>
                    <div class="dx-wk-slot-top">
                        <span class="dx-wk-hp">${esc(e.displayHp)}</span>
                        <span>${esc(e.campusTag)}${e.hours ? ' · ' + e.hours + 't' : ''}</span>
                    </div>
                    <div class="dx-wk-cls">${esc(e.shortCls)}</div>
                    <div class="dx-wk-les">${esc(e.shortLesson)}</div>
                    <div class="dx-wk-gv">${esc(subLine)}</div>
                    ${e.hasConflict ? `<span class="dx-wk-conflict">Trùng buổi</span>` : ''}
                </div>
            `;
        };

        const headCols = weekDays.map(d =>
            `<th class="${d === todayISO ? 'is-today' : ''}">${esc(fmtShortDayWord(d))}<br><span style="font-weight:500; font-size:10px; opacity:0.8;">${esc(fmtDdMm(d))}</span></th>`
        ).join('');
        const buildRow = (code, label) => `
            <tr>
                <th class="dx-wk-sess">${label}</th>
                ${weekDays.map(d => {
                    const list = weekEntries.filter(e => e.date === d && e.session === code);
                    return `<td class="${d === todayISO ? 'is-today-col' : ''}">${list.length ? list.map(renderSlotHTML).join('') : '<div class="dx-wk-empty">—</div>'}</td>`;
                }).join('')}
            </tr>
        `;

        const desktopHTML = `
            <div class="dx-wk-desktop">
                <table class="dx-wk-table">
                    <thead><tr><th class="dx-wk-sess">Buổi</th>${headCols}</tr></thead>
                    <tbody>
                        ${buildRow('S', 'Sáng')}
                        ${buildRow('C', 'Chiều')}
                    </tbody>
                </table>
            </div>
        `;

        const shortGvMap = buildShortLecturerMap(allEntries, m.staffRows);
        lastRenderedWeekSlots = weekEntries;

        const renderMobileChipHTML = (e) => {
            const accent = getHpAccentColor(e.displayHp);
            const encoded = encodeMobileSlotText(e, isHead, shortGvMap);
            const slotIdx = lastRenderedWeekSlots.indexOf(e);
            const clsList = ['dx-wm-chip'];
            if (isHead && e.isMine) clsList.push('is-mine');
            if (e.hasConflict) clsList.push('is-conflict');
            return `<button type="button" class="${clsList.join(' ')}" style="border-left-color:${accent};" onclick="dashOpenMobileSlot(${slotIdx})">${esc(encoded)}${e.hasConflict ? ' <span class="dx-wm-warn">!</span>' : ''}</button>`;
        };

        const mobileHTML = `
            <div class="dx-wk-mobile">
                <table class="dx-wm-table">
                    <thead>
                        <tr>
                            <th class="dx-wm-day-col">Thứ</th>
                            <th>Sáng</th>
                            <th>Chiều</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${weekDays.map(d => {
                            const sang = weekEntries.filter(e => e.date === d && e.session === 'S');
                            const chieu = weekEntries.filter(e => e.date === d && e.session === 'C');
                            const isToday = d === todayISO;
                            const isEmpty = !sang.length && !chieu.length;
                            return `
                                <tr class="${isToday ? 'is-today' : ''} ${isEmpty ? 'is-empty-day' : ''}">
                                    <th class="dx-wm-day-col">
                                        <span class="dx-wm-dname">${esc(fmtTinyDayCode(d))}</span>
                                        <span class="dx-wm-ddate">${esc(fmtDdMm(d))}</span>
                                    </th>
                                    <td>${sang.length ? sang.map(renderMobileChipHTML).join('') : '<div class="dx-wm-empty">—</div>'}</td>
                                    <td>${chieu.length ? chieu.map(renderMobileChipHTML).join('') : '<div class="dx-wm-empty">—</div>'}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;

        const sc = isHead
            ? (m.khoaSchedCounts || m.schedCounts || { total: 0, approved: 0, pending: 0, draft: 0 })
            : (m.schedCounts || { total: 0, approved: 0, pending: 0, draft: 0 });

        const legendItems = [
            ['B.I', '#334155'],
            ['B.II', '#0F766E'],
            ['C.I', '#7F1D1D'],
            ['C.III', '#475569'],
            ['E.I', '#92400E']
        ].map(([lbl, clr]) => `<span class="dx-wk-lg-item"><i class="dx-wk-swatch" style="background:${clr};"></i>${lbl}</span>`).join('');

        return `
            <div class="dx-card">
                <div class="dx-card-head">
                    <div class="dx-card-title-wrap">
                        <div class="dx-card-title">${getIconSVG('calendar')}<span>${esc(title)}</span></div>
                        <div class="dx-card-desc">${weekEntries.length} buổi trong tuần · Kho lịch: ${sc.approved} đã duyệt${sc.pending ? `, ${sc.pending} chờ ký` : ''}${sc.draft ? `, ${sc.draft} nháp` : ''}</div>
                    </div>
                    <div class="dx-card-tools">
                        <div class="dx-wk-nav">
                            <button type="button" class="dx-wk-nav-btn" title="Tuần trước" onclick="dashShiftWeek(-7)">‹</button>
                            <span class="dx-wk-range">${esc(fmtDdMm(monISO))} – ${esc(fmtDdMmYyyy(endISO))}</span>
                            <button type="button" class="dx-wk-nav-btn" title="Tuần sau" onclick="dashShiftWeek(7)">›</button>
                        </div>
                        <button type="button" class="dx-pill-btn" onclick="dashJumpWeek()">Hôm nay</button>
                    </div>
                </div>
                <div class="dx-card-body">
                    ${desktopHTML}
                    ${mobileHTML}
                    <div class="dx-wk-foot">
                        <div class="dx-wk-legend">${legendItems}</div>
                        <span class="dx-wm-hint">Chạm ô để xem chi tiết</span>
                        <button type="button" class="dx-text-link" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('${targetView}'); else if(typeof setSchedView==='function') setSchedView('${targetView}');">Xem toàn bộ lịch →</button>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 2 (PHẢI): Biểu đồ cột chồng giờ chuẩn theo tháng (tối đa 3 tông màu trầm)
     */
    function computeNiceYMax(rawMax) {
        if (rawMax <= 10) return 10;
        if (rawMax <= 20) return 20;
        if (rawMax <= 40) return 40;
        if (rawMax <= 80) return 80;
        if (rawMax <= 120) return 120;
        if (rawMax <= 200) return Math.ceil(rawMax / 50) * 50;
        return Math.ceil(rawMax / 100) * 100;
    }

    function renderMonthlyChartCardHTML(m, esc) {
        const indices = monthViewMode === 'h2'
            ? [6, 7, 8, 9, 10, 11]
            : (monthViewMode === 'year' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5]);

        const isYear = monthViewMode === 'year';
        const svgW = isYear ? 560 : 440;
        const svgH = 225;
        const padL = 34, padR = 10, padT = 18, padB = 26;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;
        const baseY = padT + plotH;

        const totals = indices.map(i => (m.monthly.direct[i] || 0) + (m.monthly.convert[i] || 0) + (m.monthly.nckh[i] || 0));
        const yMax = computeNiceYMax(Math.max(10, ...totals));
        const slotW = plotW / indices.length;
        const barW = Math.min(isYear ? 24 : 38, slotW * 0.56);

        let gridSVG = '';
        for (let g = 0; g <= 4; g++) {
            const val = (yMax / 4) * g;
            const gy = baseY - (plotH * g) / 4;
            gridSVG += `
                <line x1="${padL}" y1="${gy.toFixed(1)}" x2="${svgW - padR}" y2="${gy.toFixed(1)}"
                    stroke="${g === 0 ? '#CBD5E1' : '#F1F5F9'}" stroke-width="1"></line>
                <text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748B">${Math.round(val)}</text>
            `;
        }

        let barsSVG = '';
        indices.forEach((mIdx, pos) => {
            const dH = Number(m.monthly.direct[mIdx]) || 0;
            const cH = Number(m.monthly.convert[mIdx]) || 0;
            const nH = Number(m.monthly.nckh[mIdx]) || 0;
            const sum = Math.round((dH + cH + nH) * 10) / 10;

            const cx = padL + slotW * pos + slotW / 2;
            const bx = cx - barW / 2;
            const hDirect = (dH / yMax) * plotH;
            const hConv = (cH / yMax) * plotH;
            const hNckh = (nH / yMax) * plotH;

            let y = baseY;
            let segs = '';
            if (hDirect > 0) {
                y -= hDirect;
                segs += `<rect x="${bx.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hDirect).toFixed(1)}" fill="${THEME.brand}"></rect>`;
            }
            if (hConv > 0) {
                y -= hConv;
                segs += `<rect x="${bx.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hConv).toFixed(1)}" fill="${THEME.convert}"></rect>`;
            }
            if (hNckh > 0) {
                y -= hNckh;
                segs += `<rect x="${bx.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hNckh).toFixed(1)}" rx="2" fill="${THEME.slateDark}"></rect>`;
            }

            const topLabel = sum > 0
                ? `<text x="${cx.toFixed(1)}" y="${Math.max(11, y - 5).toFixed(1)}" text-anchor="middle" font-size="${isYear ? '8.8' : '10'}" font-weight="600" fill="#475569">${fmtNum(sum, 0)}</text>`
                : '';

            const tip = `<strong>Tháng ${mIdx + 1}/2027</strong><br>Đứng lớp: ${fmtNum(dH, 1)}h<br>Quy đổi: ${fmtNum(cH, 1)}h<br>NCKH: ${fmtNum(nH, 1)}h<br><strong>Tổng: ${fmtNum(sum, 1)}h</strong>`;
            barsSVG += `
                <g class="dx-bar-hit" data-tip="${esc(tip)}">
                    <rect x="${(cx - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH + 22}" fill="transparent"></rect>
                    ${segs}
                    ${topLabel}
                    <text x="${cx.toFixed(1)}" y="${(baseY + 15).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#64748B">T${mIdx + 1}</text>
                </g>
            `;
        });

        const totalPeriod = indices.reduce((s, idx) => s + (m.monthly.direct[idx] || 0) + (m.monthly.convert[idx] || 0) + (m.monthly.nckh[idx] || 0), 0);

        return `
            <div class="dx-card">
                <div class="dx-card-head">
                    <div class="dx-card-title-wrap">
                        <div class="dx-card-title">${getIconSVG('chart')}<span>Giờ chuẩn theo tháng</span></div>
                        <div class="dx-card-desc">Tổng kỳ đang xem: ${fmtNum(totalPeriod, 1)} giờ (GD + Quy đổi + NCKH)</div>
                    </div>
                    <div class="dx-seg">
                        <button type="button" class="dx-seg-btn ${monthViewMode === 'h1' ? 'active' : ''}" onclick="dashSetMonthView('h1')">T1–T6</button>
                        <button type="button" class="dx-seg-btn ${monthViewMode === 'h2' ? 'active' : ''}" onclick="dashSetMonthView('h2')">T7–T12</button>
                        <button type="button" class="dx-seg-btn ${monthViewMode === 'year' ? 'active' : ''}" onclick="dashSetMonthView('year')">12T</button>
                    </div>
                </div>
                <div class="dx-card-body">
                    <div class="dx-chart-wrap">
                        <div class="dx-chart-scroll">
                            <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; min-width:${isYear ? '460px' : '280px'}; height:auto; display:block;">
                                ${gridSVG}
                                ${barsSVG}
                            </svg>
                        </div>
                        <div class="dx-chart-legend">
                            <span><i class="dx-wk-swatch" style="background:${THEME.brand};"></i>Giờ đứng lớp</span>
                            <span><i class="dx-wk-swatch" style="background:${THEME.convert};"></i>Giờ quy đổi</span>
                            <span><i class="dx-wk-swatch" style="background:${THEME.slateDark};"></i>NCKH</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 3 (TRƯỞNG KHOA): Bảng theo dõi định mức 13 GV dạng sổ kế toán chuẩn
     */
    function renderStaffLedgerTableHTML(m, esc) {
        const list = m.staffRows || [];
        return `
            <div class="dx-card">
                <div class="dx-card-head">
                    <div class="dx-card-title-wrap">
                        <div class="dx-card-title">${getIconSVG('users')}<span>Bảng theo dõi định mức giảng viên cơ hữu (${list.length} đ/c)</span></div>
                        <div class="dx-card-desc">Bấm vào từng dòng để mở phân hệ Nhân sự &amp; Phân quyền</div>
                    </div>
                    <div class="dx-card-tools">
                        <div class="dx-seg">
                            <button type="button" class="dx-seg-btn ${staffSortMode === 'total' ? 'active' : ''}" onclick="dashSetStaffSort('total')">Tổng giờ ↓</button>
                            <button type="button" class="dx-seg-btn ${staffSortMode === 'id' ? 'active' : ''}" onclick="dashSetStaffSort('id')">Mã GV</button>
                        </div>
                        <div class="dx-seg" title="Áp dụng cho giờ đứng lớp (Tất cả lịch / Chỉ lịch đã duyệt)">
                            <button type="button" class="dx-seg-btn ${staffScopeMode === 'all' ? 'active' : ''}" onclick="dashSetStaffScope('all')">Tất cả lịch</button>
                            <button type="button" class="dx-seg-btn ${staffScopeMode === 'approved' ? 'active' : ''}" onclick="dashSetStaffScope('approved')">Đã duyệt</button>
                        </div>
                    </div>
                </div>
                <div class="dx-table-scroll">
                    <table class="dx-ledger">
                        <thead>
                            <tr>
                                <th class="ctr" style="width:52px;">Mã</th>
                                <th>Giảng viên</th>
                                <th class="num">Đứng lớp (h)</th>
                                <th class="num">Quy đổi (h)</th>
                                <th class="num">NCKH (h)</th>
                                <th class="num">Tổng giờ</th>
                                <th style="width:160px;">Tiến độ GD</th>
                                <th class="num">NCTT (ngày)</th>
                                <th class="num">DG/TG (lần)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${list.length ? list.map(r => {
                                const gdTotal = (Number(r.direct) || 0) + (Number(r.convert) || 0);
                                const gdQuota = Math.max(1, Number(r.gdQuota) || 270);
                                const gdPct = Math.round((gdTotal / gdQuota) * 1000) / 10;
                                const barW = Math.min(100, Math.max(0, gdPct));
                                return `
                                    <tr class="is-clickable" onclick="switchTab('staff')">
                                        <td class="ctr" style="color:#64748B; font-weight:600;">${esc(r.id)}</td>
                                        <td>
                                            <div class="dx-gv-cell">
                                                <span class="dx-gv-name">${esc(r.name)}</span>
                                                <span class="dx-gv-role">${esc(r.roleLabel || '')}</span>
                                            </div>
                                        </td>
                                        <td class="num">${fmtNum(r.direct, 1)}</td>
                                        <td class="num">${fmtNum(r.convert, 1)}</td>
                                        <td class="num">${fmtNum(r.nckh, 1)}</td>
                                        <td class="num" style="font-weight:700; color:#0F172A;">${fmtNum(r.total, 1)}</td>
                                        <td>
                                            <div class="dx-inline-prog">
                                                <div class="dx-inline-track">
                                                    <div class="dx-inline-fill ${gdPct >= 100 ? 'is-done' : ''}" style="width:${barW.toFixed(1)}%;"></div>
                                                </div>
                                                <span class="dx-inline-pct">${fmtNum(gdPct, 0)}%</span>
                                            </div>
                                        </td>
                                        <td class="num">${fmtNum(r.nctt, 0)}</td>
                                        <td class="num">${fmtNum(r.dgtg, 0)}</td>
                                    </tr>
                                `;
                            }).join('') : `<tr><td colspan="9" class="dx-empty-state">Chưa có dữ liệu giảng viên cơ hữu.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    /**
     * HÀNG 3 (CÁ NHÂN): Bảng các buổi giảng sắp tới (KHÔNG lặp lại số KPI)
     */
    function buildGoogleCalUrl(e) {
        const m = String(e.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return '#';
        const ymd = `${m[1]}${m[2]}${m[3]}`;
        const st = e.session === 'C' ? '133000' : '073000';
        const en = e.session === 'C' ? '170000' : '110000';
        const title = `${e.shortCls} (${e.displayHp}) - ${e.fullLesson}`;
        const loc = `${e.room ? e.room + ', ' : ''}${e.campusTag}`;
        return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${ymd}T${st}/${ymd}T${en}&ctz=Asia/Ho_Chi_Minh&location=${encodeURIComponent(loc)}`;
    }

    function renderUpcomingPersonalTableHTML(m, esc) {
        const rows = Array.isArray(m.upcomingMine) ? m.upcomingMine.slice(0, 6) : [];
        return `
            <div class="dx-card">
                <div class="dx-card-head">
                    <div class="dx-card-title-wrap">
                        <div class="dx-card-title">${getIconSVG('clock')}<span>Các buổi giảng sắp tới của tôi</span></div>
                        <div class="dx-card-desc">Nhấn GCal hoặc .ics để thêm nhắc lịch vào điện thoại</div>
                    </div>
                    <button type="button" class="dx-text-link" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('my'); else if(typeof setSchedView==='function') setSchedView('my');">Mở lịch cá nhân →</button>
                </div>
                <div class="dx-table-scroll">
                    <table class="dx-ledger">
                        <thead>
                            <tr>
                                <th style="width:130px;">Ngày / Buổi</th>
                                <th style="width:135px;">Lớp / Học phần</th>
                                <th>Tên bài giảng</th>
                                <th style="width:140px;">Cơ sở / Phòng</th>
                                <th class="ctr" style="width:98px;">Trạng thái</th>
                                <th class="num" style="width:105px;">Nhắc lịch</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows.length ? rows.map(e => `
                                <tr class="is-clickable" onclick="${e.schedId ? `dashOpenScheduleFromWeek('${esc(e.schedId)}')` : `switchTab('schedule')`}">
                                    <td>
                                        <strong style="color:#0F172A;">${esc(fmtShortDayWord(e.date))} ${esc(fmtDdMmYyyy(e.date))}</strong><br>
                                        <span style="font-size:11px; color:#64748B;">${e.session === 'C' ? 'Chiều' : 'Sáng'}${e.hours ? ` · ${e.hours} tiết` : ''}</span>
                                    </td>
                                    <td>
                                        <strong>${esc(e.shortCls)}</strong><br>
                                        <span style="font-size:11px; color:#64748B;">Học phần ${esc(e.displayHp)}</span>
                                    </td>
                                    <td style="white-space:normal; min-width:220px;">${esc(e.fullLesson)}</td>
                                    <td>${esc(e.campusTag)}${e.room ? `<br><span style="font-size:11px; color:#64748B;">${esc(e.room)}</span>` : ''}</td>
                                    <td class="ctr"><span class="dx-status ${getStatusClass(e.status)}">${esc(e.status)}</span></td>
                                    <td class="num" onclick="event.stopPropagation()">
                                        <a class="dx-action-link" href="${esc(buildGoogleCalUrl(e))}" target="_blank" rel="noopener noreferrer">GCal</a>
                                        ${e.schedId && typeof window.exportSingleSessionICS === 'function'
                                            ? `<button type="button" class="dx-action-link" onclick="exportSingleSessionICS('${esc(e.schedId)}', ${Number(e.sIdx) || 0})">.ics</button>`
                                            : ''}
                                    </td>
                                </tr>
                            `).join('') : `<tr><td colspan="6" class="dx-empty-state">Hiện chưa có buổi giảng sắp tới được phân công cho tài khoản của bạn.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 6. TÍNH TOÁN SỐ LIỆU THẬT & DỮ LIỆU MẪU
    // =========================================================================
    function parseDomProgressQuotas() {
        const res = { gd: 0, nckh: 0, nctt: 0, dgtg: 0 };
        const wrap = document.getElementById('ov-progress-list');
        if (!wrap) return res;
        wrap.querySelectorAll('.progress-item .progress-top').forEach(top => {
            const text = (top.textContent || '').trim();
            const m = text.match(/([\d.,]+)\s*\/\s*([\d.,]+)/);
            if (!m) return;
            const qVal = parseVNNumber(m[2]);
            if (qVal <= 0) return;
            if (/giảng dạy|giờ giảng/i.test(text)) res.gd = qVal;
            else if (/nckh|nghiên cứu khoa học/i.test(text)) res.nckh = qVal;
            else if (/nctt|thực tế/i.test(text)) res.nctt = qVal;
            else if (/dự giờ|thao giảng/i.test(text)) res.dgtg = qVal;
        });
        return res;
    }

    function getLecturerQuotas(gv) {
        const isGvc = /\bGVC\b/i.test(String((gv && gv.rank) || '')) || /\bGVC\b/i.test(String((gv && gv.name) || ''));
        const isHead = !!(gv && gv.isHead);
        const isVice = !!(gv && /phó trưởng khoa/i.test(String(gv.role || '')));
        const ratioRaw = Number(gv && (gv.ratio !== undefined ? gv.ratio : gv.rate));
        const ratio = (isFinite(ratioRaw) && ratioRaw > 0)
            ? (ratioRaw > 2 ? ratioRaw / 100 : ratioRaw)
            : (isHead ? 0.75 : (isVice ? 0.85 : 1));
        const qObj = (gv && typeof gv.quota === 'object' && gv.quota)
            ? gv.quota
            : ((gv && typeof gv.quotas === 'object' && gv.quotas) ? gv.quotas : {});

        const pick = (vals, fb) => {
            for (let i = 0; i < vals.length; i++) {
                const n = Number(vals[i]);
                if (isFinite(n) && n > 0) return n;
            }
            return fb;
        };

        const gdDef = Math.round((isGvc ? 290 : 270) * ratio * 10) / 10;
        const nckhDef = Math.round((isGvc ? 290 : 200) * ratio * 10) / 10;
        const ncttDef = isGvc ? 12 : 15;
        const dgtgDef = isHead ? 2 : 3;

        const gd = pick([gv && gv.directQuota, gv && gv.quotaGD, gv && gv.quotaTeaching, gv && gv.gdQuota, qObj.gd, qObj.direct, qObj.teaching], gdDef);
        const nckh = pick([gv && gv.nckhQuota, gv && gv.quotaNCKH, qObj.nckh], nckhDef);
        const nctt = pick([gv && gv.ncttQuota, gv && gv.quotaNCTT, qObj.nctt], ncttDef);
        const dgPart = Number(gv && (gv.dgQuota !== undefined ? gv.dgQuota : qObj.dg));
        const tgPart = Number(gv && (gv.tgQuota !== undefined ? gv.tgQuota : qObj.tg));
        const dgtgSum = (isFinite(dgPart) ? dgPart : 0) + (isFinite(tgPart) ? tgPart : 0);
        const dgtg = pick([gv && gv.dgtgQuota, gv && gv.quotaDGTG, dgtgSum > 0 ? dgtgSum : 0, qObj.dgtg], dgtgDef);

        return { gd, nckh, nctt, dgtg };
    }

    function computeRealMetrics(APP) {
        const st = APP.getState() || {};
        const curUser = APP.getCurrentUser();
        const isHeadScope = isHeadOverviewScope(APP, curUser);
        const allLecturers = Array.isArray(st.lecturers) ? st.lecturers : [];
        const coreLecturers = allLecturers.filter(l => l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        const coreIds = new Set(coreLecturers.map(l => l.id));
        const scopedLecturers = isHeadScope ? coreLecturers : (curUser ? [curUser] : []);
        const scopedIds = new Set(scopedLecturers.map(l => l.id));

        const pureNameToGv = {};
        coreLecturers.forEach(l => {
            const p = extractPureName(l.name);
            if (p) pureNameToGv[p] = l;
        });

        const staffMap = {};
        coreLecturers.forEach(l => {
            const q = getLecturerQuotas(l);
            staffMap[l.id] = {
                id: l.id,
                name: formatDisplayLecturer(l, false),
                roleLabel: l.role || (/\bGVC\b/i.test(String(l.rank || '')) ? 'Giảng viên chính' : 'Giảng viên'),
                gdQuota: q.gd,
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
            convert: new Array(12).fill(0),
            nckh: new Array(12).fill(0)
        };

        let directHours = 0, directSessions = 0;
        let convertHours = 0, nckhHours = 0, nckhCount = 0;
        let ncttDays = 0, ncttTrips = 0, dgCount = 0, tgCount = 0;

        const todayISO = (typeof APP.formatDateLocalISO === 'function')
            ? APP.formatDateLocalISO(new Date())
            : new Date().toISOString().slice(0, 10);

        const schedCounts = { total: 0, approved: 0, pending: 0, draft: 0, conflicts: 0 };
        const khoaSchedCounts = { total: 0, approved: 0, pending: 0, draft: 0 };
        const allWeekEntries = [];
        const curPure = curUser ? extractPureName(curUser.name) : '';

        (Array.isArray(st.schedules) ? st.schedules : []).forEach(sc => {
            if (!sc) return;
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            const displayHp = getDisplayHpCode(sc);
            const shortCls = formatShortClassName(sc.className);
            const cTag = shortCampusTag(sc.campus);

            khoaSchedCounts.total++;
            if (sc.status === 'Đã duyệt') khoaSchedCounts.approved++;
            else if (sc.status === 'Chờ duyệt') khoaSchedCounts.pending++;
            else khoaSchedCounts.draft++;

            const hasMySession = sessions.some(s => {
                const gv = pureNameToGv[extractPureName(s && s.lecturer)];
                return gv && scopedIds.has(gv.id);
            });
            if (isHeadScope || hasMySession) {
                schedCounts.total++;
                if (sc.status === 'Đã duyệt') schedCounts.approved++;
                else if (sc.status === 'Chờ duyệt') schedCounts.pending++;
                else schedCounts.draft++;
                if (typeof APP.getScheduleConflictsSummary === 'function') {
                    try {
                        const cSum = APP.getScheduleConflictsSummary(sc);
                        if (cSum && Array.isArray(cSum.red)) schedCounts.conflicts += cSum.red.length;
                    } catch (e) {}
                }
            }

            const isApproved = sc.status === 'Đã duyệt';
            sessions.forEach((s, sIdx) => {
                if (!s) return;
                const hrs = Number(s.hours) || 0;
                const gv = pureNameToGv[extractPureName(s.lecturer)];
                const inScope = gv && scopedIds.has(gv.id);
                const mIdx = getMonthFromISO(s.date);

                if (gv && staffMap[gv.id] && (staffScopeMode === 'all' || isApproved)) {
                    staffMap[gv.id].direct += hrs;
                }
                if (inScope && isApproved && hrs > 0) {
                    directHours += hrs;
                    directSessions++;
                    if (mIdx >= 0 && mIdx < 12) monthly.direct[mIdx] += hrs;
                }

                if (s.date && /^\d{4}-\d{2}-\d{2}/.test(String(s.date))) {
                    let hasConflict = false;
                    let conflictText = '';
                    if (typeof APP.checkLecturerConflicts === 'function' && s.lecturer) {
                        try {
                            const cs = APP.checkLecturerConflicts(s.lecturer, s.date, s.session, sc.campus, sc.id, sIdx) || [];
                            const red = cs.find(x => x && x.level === 'red');
                            if (red) { hasConflict = true; conflictText = red.text || 'Trùng buổi'; }
                        } catch (e) {}
                    }
                    allWeekEntries.push({
                        schedId: sc.id || '',
                        sIdx,
                        date: String(s.date).slice(0, 10),
                        session: s.session === 'C' ? 'C' : 'S',
                        displayHp,
                        shortCls,
                        fullClassName: sc.className || shortCls,
                        campusTag: cTag,
                        room: sc.room || '',
                        hours: hrs,
                        shortLesson: formatShortLessonTitle(s.content, sessions, sIdx),
                        fullLesson: formatFullLessonTitle(s.content, sessions, sIdx),
                        gvDisplay: gv ? formatDisplayLecturer(gv, false) : (s.lecturer || '—'),
                        status: sc.status || 'Nháp',
                        isMine: !!(curPure && gv && extractPureName(gv.name) === curPure),
                        hasConflict,
                        conflictText
                    });
                }
            });
        });

        const scopeEntries = isHeadScope ? allWeekEntries : allWeekEntries.filter(e => e.isMine);
        const todayMon = getMondayISO(todayISO);
        const todaySun = addDaysISO(todayMon, 6);
        let dashDefaultWeekISO = todayMon;
        if (!scopeEntries.some(e => e.date >= todayMon && e.date <= todaySun)) {
            const futureDates = scopeEntries.map(e => e.date).filter(d => d >= todayISO).sort();
            if (futureDates.length) dashDefaultWeekISO = getMondayISO(futureDates[0]);
            else {
                const allDates = scopeEntries.map(e => e.date).sort();
                if (allDates.length) dashDefaultWeekISO = getMondayISO(allDates[allDates.length - 1]);
            }
        }

        const upcomingMine = allWeekEntries
            .filter(e => e.isMine && e.date >= todayISO)
            .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : (a.session === 'C' ? 1 : 0) - (b.session === 'C' ? 1 : 0)));

        (Array.isArray(st.logs) ? st.logs : []).forEach(lg => {
            if (!lg || !coreIds.has(lg.gvId)) return;
            const grp = String(lg.group || '');
            const mIdx = getMonthFromISO(lg.date || lg.fromDate);
            const inScope = scopedIds.has(lg.gvId);

            if (EXAM_GROUPS.has(grp) || OTHER_CONVERT_GROUPS.has(grp)) {
                const h = getLogHours(lg);
                if (staffMap[lg.gvId]) staffMap[lg.gvId].convert += h;
                if (inScope) {
                    convertHours += h;
                    if (mIdx >= 0 && mIdx < 12) monthly.convert[mIdx] += h;
                }
            } else if (grp === 'NCKH') {
                const h = getLogHours(lg);
                if (staffMap[lg.gvId]) staffMap[lg.gvId].nckh += h;
                if (inScope) {
                    nckhHours += h;
                    nckhCount++;
                    if (mIdx >= 0 && mIdx < 12) monthly.nckh[mIdx] += h;
                }
            } else if (grp === 'NCTT') {
                const d = getNcttDays(lg);
                if (staffMap[lg.gvId]) staffMap[lg.gvId].nctt += d;
                if (inScope) {
                    ncttDays += d;
                    ncttTrips++;
                }
            } else if (grp === 'Dự giờ' || grp === 'Thao giảng') {
                if (staffMap[lg.gvId]) staffMap[lg.gvId].dgtg += 1;
                if (inScope) {
                    if (grp === 'Dự giờ') dgCount++;
                    else tgCount++;
                }
            }
        });

        let directQuota = 0, nckhQuota = 0, ncttQuota = 0, dgtgQuota = 0;
        scopedLecturers.forEach(l => {
            const q = getLecturerQuotas(l);
            directQuota += q.gd;
            nckhQuota += q.nckh;
            ncttQuota += q.nctt;
            dgtgQuota += q.dgtg;
        });

        const domQ = parseDomProgressQuotas();
        if (domQ.gd > 0) directQuota = domQ.gd;
        if (domQ.nckh > 0) nckhQuota = domQ.nckh;
        if (domQ.nctt > 0) ncttQuota = domQ.nctt;
        if (domQ.dgtg > 0) dgtgQuota = domQ.dgtg;

        const staffRows = Object.values(staffMap).map(r => ({
            ...r,
            direct: Math.round(r.direct * 10) / 10,
            convert: Math.round(r.convert * 10) / 10,
            nckh: Math.round(r.nckh * 10) / 10,
            total: Math.round((r.direct + r.convert + r.nckh) * 10) / 10
        }));
        if (staffSortMode === 'total') staffRows.sort((a, b) => (b.total - a.total) || a.id.localeCompare(b.id));
        else staffRows.sort((a, b) => a.id.localeCompare(b.id));

        return {
            isHeadScope,
            userDisplay: curUser ? formatDisplayLecturer(curUser, false) : '',
            todayISO,
            dashDefaultWeekISO,
            allWeekEntries,
            upcomingMine,
            khoaSchedCounts,
            schedCounts,
            directHours: Math.round(directHours * 10) / 10,
            directSessions,
            convertHours: Math.round(convertHours * 10) / 10,
            directQuota: Math.round(directQuota),
            nckhHours: Math.round(nckhHours * 10) / 10,
            nckhQuota: Math.round(nckhQuota),
            nckhCount,
            ncttDays,
            ncttQuota: Math.round(ncttQuota),
            ncttTrips,
            dgtgCount: dgCount + tgCount,
            dgCount,
            tgCount,
            dgtgQuota: Math.round(dgtgQuota),
            monthly,
            staffRows
        };
    }

    function buildDemoMetrics(isHeadScope, curUser) {
        const APP = window.KHOA_APP;
        const st = (APP && typeof APP.getState === 'function') ? APP.getState() : null;
        const core = (st && Array.isArray(st.lecturers))
            ? st.lecturers.filter(l => l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')))
            : [];

        const sample = [
            { d: 108, c: 22, n: 55, nt: 10, dg: 3 },
            { d: 96,  c: 18, n: 62, nt: 8,  dg: 2 },
            { d: 92,  c: 15, n: 48, nt: 9,  dg: 2 },
            { d: 88,  c: 20, n: 40, nt: 6,  dg: 1 },
            { d: 84,  c: 12, n: 52, nt: 8,  dg: 2 },
            { d: 78,  c: 16, n: 44, nt: 7,  dg: 1 },
            { d: 76,  c: 14, n: 38, nt: 6,  dg: 1 },
            { d: 72,  c: 10, n: 46, nt: 9,  dg: 2 },
            { d: 68,  c: 14, n: 32, nt: 5,  dg: 1 },
            { d: 64,  c: 12, n: 30, nt: 6,  dg: 1 },
            { d: 60,  c: 10, n: 36, nt: 4,  dg: 1 },
            { d: 52,  c: 9,  n: 28, nt: 5,  dg: 0 },
            { d: 42,  c: 8,  n: 24, nt: 4,  dg: 1 }
        ];

        const staffRows = sample.map((s, idx) => {
            const gv = core[idx];
            const q = gv ? getLecturerQuotas(gv) : { gd: 270 };
            return {
                id: gv ? gv.id : `GV${String(idx + 1).padStart(2, '0')}`,
                name: gv ? formatDisplayLecturer(gv, false) : `Giảng viên ${String(idx + 1).padStart(2, '0')}`,
                roleLabel: gv ? (gv.role || 'Giảng viên') : (idx === 0 ? 'Trưởng khoa' : 'Giảng viên'),
                gdQuota: q.gd,
                direct: s.d,
                convert: s.c,
                nckh: s.n,
                nctt: s.nt,
                dgtg: s.dg,
                total: s.d + s.c + s.n
            };
        });
        if (staffSortMode === 'total') staffRows.sort((a, b) => (b.total - a.total) || a.id.localeCompare(b.id));
        else staffRows.sort((a, b) => a.id.localeCompare(b.id));

        const scale = isHeadScope ? 1 : (1 / 12);
        const mk = (date, session, hp, cls, les, fullLes, campus, room, hrs, gvIdx, status, mine) => ({
            schedId: '',
            sIdx: 0,
            date,
            session,
            displayHp: hp,
            shortCls: cls,
            fullClassName: cls,
            campusTag: campus,
            room,
            hours: hrs,
            shortLesson: les,
            fullLesson: fullLes,
            gvDisplay: staffRows[gvIdx] ? staffRows[gvIdx].name : `GV ${gvIdx + 1}`,
            status,
            isMine: !!mine,
            hasConflict: false,
            conflictText: ''
        });

        const allWeekEntries = [
            mk('2027-01-04', 'S', 'B.I', 'TCLLCT-K7A', 'Bài 1', 'Bài 1: Đảng Cộng sản Việt Nam ra đời (1930)', '58 LTT', 'GĐ 2A', 4, 0, 'Đã duyệt', true),
            mk('2027-01-04', 'C', 'B.II', 'TCLLCT-K6A', 'Bài 1', 'Bài 1: Phát triển kinh tế thị trường định hướng XHCN', '112 TBH', 'GĐ 1B', 4, 1, 'Đã duyệt', false),
            mk('2027-01-05', 'S', 'C.I', 'TCLLCT-K6A', 'Bài 1', 'Bài 1: Tổ chức cơ sở đảng trong giai đoạn mới', '112 TBH', 'GĐ 1B', 4, 2, 'Đã duyệt', false),
            mk('2027-01-05', 'C', 'C.I', 'TCLLCT-K6A', 'Bài 1 (tt)', 'Bài 1: Tổ chức cơ sở đảng trong giai đoạn mới (tiếp theo)', '112 TBH', 'GĐ 1B', 4, 2, 'Đã duyệt', false),
            mk('2027-01-06', 'S', 'C.III', 'TCLLCT-K7B', 'Bài 3', 'Bài 3: MTTQ và các tổ chức chính trị - xã hội', '58 LTT', 'GĐ 2B', 4, 4, 'Đã duyệt', false),
            mk('2027-01-06', 'C', 'B.II', 'TCLLCT-K6B', 'Bài 5', 'Bài 5: Chính sách dân tộc, tôn giáo', '112 TBH', 'GĐ 1A', 4, 0, 'Đã duyệt', true),
            mk('2027-01-07', 'S', 'E.I', 'TCLLCT-K6A', 'Bài 2', 'Bài 2: Thực tiễn phát triển KT-XH tỉnh Gia Lai', '112 TBH', 'GĐ 1B', 4, 5, 'Đã duyệt', false),
            mk('2027-01-08', 'S', 'C.I', 'TCLLCT-K6B', 'Bài 3', 'Bài 3: Công tác kiểm tra, giám sát và kỷ luật Đảng', '112 TBH', 'GĐ 1A', 4, 7, 'Chờ duyệt', false)
        ];

        const baseMonthly = {
            direct:  [48, 72, 92, 68, 76, 102, 54, 80, 96, 84, 98, 110],
            convert: [16, 22, 24, 18, 22, 32, 10, 14, 12, 6,  2,  2],
            nckh:    [28, 36, 44, 34, 42, 54, 32, 46, 52, 48, 60, 59]
        };

        return {
            isHeadScope,
            userDisplay: curUser ? formatDisplayLecturer(curUser, false) : 'Giảng viên',
            todayISO: '2027-01-05',
            dashDefaultWeekISO: '2027-01-04',
            allWeekEntries,
            upcomingMine: allWeekEntries.filter(e => e.isMine),
            khoaSchedCounts: { total: 9, approved: 6, pending: 2, draft: 1 },
            schedCounts: { total: isHeadScope ? 9 : 4, approved: isHeadScope ? 6 : 3, pending: isHeadScope ? 2 : 1, draft: isHeadScope ? 1 : 0, conflicts: 0 },
            directHours: isHeadScope ? 980 : 88,
            directSessions: isHeadScope ? 128 : 16,
            convertHours: isHeadScope ? 180 : 16,
            directQuota: isHeadScope ? 2150 : 270,
            nckhHours: isHeadScope ? 535 : 54,
            nckhQuota: isHeadScope ? 1220 : 200,
            nckhCount: isHeadScope ? 14 : 3,
            ncttDays: isHeadScope ? 90 : 8,
            ncttQuota: isHeadScope ? 168 : 15,
            ncttTrips: isHeadScope ? 11 : 2,
            dgtgCount: isHeadScope ? 18 : 2,
            dgCount: isHeadScope ? 12 : 1,
            tgCount: isHeadScope ? 6 : 1,
            dgtgQuota: isHeadScope ? 35 : 3,
            monthly: {
                direct: baseMonthly.direct.map(v => Math.round(v * scale * 10) / 10),
                convert: baseMonthly.convert.map(v => Math.round(v * scale * 10) / 10),
                nckh: baseMonthly.nckh.map(v => Math.round(v * scale * 10) / 10)
            },
            staffRows
        };
    }

    // =========================================================================
    // 7. VẼ GIAO DIỆN & TƯƠNG TÁC
    // =========================================================================
    function bindInteractions() {
        const root = document.getElementById('dash-visual-root');
        if (!root) return;
        root.querySelectorAll('[data-tip]').forEach(el => {
            el.addEventListener('mouseenter', ev => showTooltip(el.getAttribute('data-tip'), ev.clientX, ev.clientY));
            el.addEventListener('mousemove', ev => moveTooltip(ev.clientX, ev.clientY));
            el.addEventListener('mouseleave', hideTooltip);
        });
    }

    function renderDashboard() {
        const APP = window.KHOA_APP;
        if (!APP || !APP.getState() || isRendering) return;
        if (!ensureDashboardDOM()) return;

        isRendering = true;
        try {
            autoApproveAllPersonalLogs(APP, false);
            patchLogsNoApprovalUI();
            patchHeadNotifNoPersonalLogs();

            const esc = APP.esc;
            const curUser = APP.getCurrentUser();
            const isHeadScope = isHeadOverviewScope(APP, curUser);
            const m = isDemoMode ? buildDemoMetrics(isHeadScope, curUser) : computeRealMetrics(APP);

            const ovSub = document.getElementById('ov-subtitle');
            if (ovSub) {
                ovSub.textContent = isHeadScope
                    ? 'Phạm vi: Toàn Khoa (13 giảng viên cơ hữu) · Năm công tác 2027'
                    : `Phạm vi: Cá nhân — ${m.userDisplay || 'Giảng viên'} · Năm công tác 2027`;
            }

            const btnDemo = document.getElementById('btn-dash-demo-toggle');
            const demoBanner = document.getElementById('dash-demo-banner');
            if (btnDemo) {
                btnDemo.textContent = isDemoMode ? 'Về số liệu thật' : 'Xem số liệu mẫu';
                btnDemo.className = isDemoMode ? 'btn dx-btn-demo-active' : 'btn dx-btn-secondary';
            }
            if (demoBanner) demoBanner.classList.toggle('show', isDemoMode);

            const root = document.getElementById('dash-visual-root');
            if (!root) return;

            root.innerHTML = `
                ${renderActionAlertHTML(m)}
                ${renderKpiStripHTML(m, esc)}
                <div class="dx-main-grid">
                    ${renderWeeklyScheduleCardHTML(m, esc)}
                    ${renderMonthlyChartCardHTML(m, esc)}
                </div>
                ${m.isHeadScope
                    ? renderStaffLedgerTableHTML(m, esc)
                    : renderUpcomingPersonalTableHTML(m, esc)}
            `;

            bindInteractions();
            const tabOv = document.getElementById('tab-overview');
            if (tabOv) tabOv.classList.add('dash-ready');
        } catch (err) {
            const tabOv = document.getElementById('tab-overview');
            if (tabOv) tabOv.classList.remove('dash-ready');
            console.warn(`[addon-dashboard.js] v${VERSION_TAG} lỗi hiển thị:`, err);
        } finally {
            isRendering = false;
        }
    }

    function scheduleRender(delay) {
        clearTimeout(renderDebounce);
        renderDebounce = setTimeout(renderDashboard, delay !== undefined ? delay : 50);
    }

    function dashShiftWeek(deltaDays) {
        const APP = window.KHOA_APP;
        const curUser = APP ? APP.getCurrentUser() : null;
        const isHeadScope = isHeadOverviewScope(APP, curUser);
        const m = isDemoMode ? buildDemoMetrics(isHeadScope, curUser) : computeRealMetrics(APP);
        dashWeekMondayISO = addDaysISO(ensureDashWeekMonday(m), Number(deltaDays) || 0);
        hideTooltip();
        renderDashboard();
    }

    function dashJumpWeek() {
        dashWeekMondayISO = '';
        hideTooltip();
        renderDashboard();
    }

    function dashOpenScheduleFromWeek(schedId) {
        hideTooltip();
        if (schedId && typeof window.selectSchedule === 'function') window.selectSchedule(schedId);
        if (typeof window.switchTab === 'function') window.switchTab('schedule');
        if (schedId && typeof window.setSchedViewFromDropdown === 'function') window.setSchedViewFromDropdown('list');
    }

    // Chạm 1 ô mã hóa trên điện thoại sẽ mở bottom sheet xem đầy đủ bài giảng, phòng học & nút mở lịch
    function dashOpenMobileSlot(slotIdx) {
        const e = lastRenderedWeekSlots[Number(slotIdx)];
        if (!e) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.openModal !== 'function') {
            if (e.schedId) dashOpenScheduleFromWeek(e.schedId);
            return;
        }
        const esc = APP.esc;
        const mBox = document.querySelector('#app-modal .modal-box');
        if (mBox) mBox.classList.remove('lg-modal-wide', 'qd-modal-wide');

        const sessTxt = e.session === 'C' ? 'Chiều' : 'Sáng';
        const statusCls = getStatusClass(e.status);
        const targetView = isHeadOverviewScope(APP, APP.getCurrentUser()) ? 'week' : 'my';
        const openBtn = e.schedId
            ? `<button type="button" class="btn btn-primary" style="width:100%;" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal(); dashOpenScheduleFromWeek('${esc(e.schedId)}')">Mở phiếu Lịch giảng →</button>`
            : `<button type="button" class="btn btn-primary" style="width:100%;" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal(); switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('${targetView}'); else if(typeof setSchedView==='function') setSchedView('${targetView}');">Xem toàn bộ lịch →</button>`;

        APP.openModal(`${fmtShortDayWord(e.date)}, ${fmtDdMmYyyy(e.date)} · ${sessTxt}`, `
            <div style="display:flex; flex-direction:column; gap:10px; font-size:13px; color:#1E293B; line-height:1.5;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:15px; color:#0F172A;">Lớp ${esc(e.fullClassName || e.shortCls)}</strong>
                    <span class="dx-status ${statusCls}">${esc(e.status)}</span>
                </div>
                <div style="padding:9px 11px; border-radius:8px; background:#F8FAFC; border:1px solid #E2E8F0; border-left:3px solid ${getHpAccentColor(e.displayHp)};">
                    <div style="font-size:11.5px; font-weight:700; color:#64748B; margin-bottom:2px;">Học phần ${esc(e.displayHp)}${e.hours ? ' · ' + esc(e.hours) + ' tiết' : ''}</div>
                    <div style="font-weight:700; color:#7F1D1D;">${esc(e.fullLesson)}</div>
                </div>
                <div style="display:grid; grid-template-columns:92px 1fr; gap:5px 8px; font-size:12.5px;">
                    <span style="color:#64748B; font-weight:600;">Giảng viên:</span>
                    <strong>${esc(e.gvDisplay)}</strong>
                    <span style="color:#64748B; font-weight:600;">Địa điểm:</span>
                    <span>${esc(e.campusTag)}${e.room ? ' · ' + esc(e.room) : ''}</span>
                </div>
                ${e.hasConflict ? `<div style="padding:8px 10px; border-radius:7px; background:#FEF2F2; border:1px solid #FECACA; color:#991B1B; font-size:12px; font-weight:600;">Cảnh báo: ${esc(e.conflictText || 'Trùng buổi giảng')}</div>` : ''}
                <div style="margin-top:4px;">${openBtn}</div>
            </div>
        `);
    }

    function dashToggleDemo() {
        isDemoMode = !isDemoMode;
        dashWeekMondayISO = '';
        hideTooltip();
        renderDashboard();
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
    // 8. KHỞI CHẠY & GẮN WRAPPER AN TOÀN
    // =========================================================================
    function initDashboardAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) setTimeout(initDashboardAddon, 180);
            else console.warn(`[addon-dashboard.js] v${VERSION_TAG}: chưa tìm thấy KHOA_APP.`);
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
            dashShiftWeek,
            dashJumpWeek,
            dashOpenScheduleFromWeek,
            dashOpenMobileSlot,
            renderDashboard
        });

        if (typeof window.saveLog === 'function' && !window.saveLog.__wrappedNoApproveV4) {
            const origSaveLog = window.saveLog;
            const wrapped = function () {
                const res = origSaveLog.apply(this, arguments);
                autoApproveAllPersonalLogs(APP, true);
                patchLogsNoApprovalUI();
                patchHeadNotifNoPersonalLogs();
                scheduleRender(40);
                return res;
            };
            wrapped.__wrappedNoApproveV4 = true;
            window.saveLog = wrapped;
        }

        ['toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
            if (typeof window[fnName] === 'function' && !window[fnName].__wrappedNoApproveV4) {
                const noOp = function () {
                    autoApproveAllPersonalLogs(APP, true);
                    patchLogsNoApprovalUI();
                    patchHeadNotifNoPersonalLogs();
                    scheduleRender(40);
                    if (APP.showToast) APP.showToast('Giờ tự nhập cá nhân được tự động ghi nhận, không cần chờ duyệt.');
                };
                noOp.__wrappedNoApproveV4 = true;
                window[fnName] = noOp;
            }
        });

        if (typeof window.toggleHeadNotif === 'function' && !window.toggleHeadNotif.__wrappedDashV4) {
            const orig = window.toggleHeadNotif;
            const wrapped = function () {
                const res = orig.apply(this, arguments);
                setTimeout(patchHeadNotifNoPersonalLogs, 15);
                return res;
            };
            wrapped.__wrappedDashV4 = true;
            window.toggleHeadNotif = wrapped;
        }

        ['renderAll', 'renderLogs', 'switchTab', 'deleteLog', 'setScheduleStatus', 'authDoLogin', 'authLogout', 'approvePasswordReset', 'techImpersonateUser'].forEach(fnName => {
            const orig = window[fnName];
            if (typeof orig === 'function' && !orig.__wrappedDashV4) {
                const wrapped = function () {
                    const res = orig.apply(this, arguments);
                    const scrollWrap = document.getElementById('shell-scroll');
                    const tab = document.getElementById('tab-overview');
                    if (scrollWrap && tab) scrollWrap.classList.toggle('dx-clean-bg', tab.classList.contains('active'));
                    if (fnName === 'authDoLogin' || fnName === 'techImpersonateUser' || fnName === 'authLogout') {
                        dashWeekMondayISO = '';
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
                wrapped.__wrappedDashV4 = true;
                window[fnName] = wrapped;
            }
        });

        const progList = document.getElementById('ov-progress-list');
        if (progList && typeof MutationObserver !== 'undefined') {
            const obs = new MutationObserver(() => { if (!isRendering) scheduleRender(75); });
            obs.observe(progList, { childList: true, subtree: true, characterData: true });
        }

        const logsBody = document.getElementById('logs-table-body');
        if (logsBody && typeof MutationObserver !== 'undefined') {
            const obsLogs = new MutationObserver(() => setTimeout(patchLogsNoApprovalUI, 20));
            obsLogs.observe(logsBody, { childList: true });
        }

        const notifList = document.getElementById('head-notif-list');
        if (notifList && typeof MutationObserver !== 'undefined') {
            const obsNotif = new MutationObserver(() => { if (!isPatchingBell) setTimeout(patchHeadNotifNoPersonalLogs, 20); });
            obsNotif.observe(notifList, { childList: true });
        }

        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) scrollWrap.addEventListener('scroll', hideTooltip, { passive: true });
        window.addEventListener('scroll', hideTooltip, { passive: true });

        try {
            if (autoApproveAllPersonalLogs(APP, true) && typeof window.renderAll === 'function') window.renderAll();
            patchLogsNoApprovalUI();
            patchHeadNotifNoPersonalLogs();
        } catch (err) {
            console.warn(`[addon-dashboard.js] v${VERSION_TAG} lỗi đồng bộ ban đầu:`, err);
        }

        scheduleRender(70);
        console.info(`[addon-dashboard.js] v${VERSION_TAG} FULL (Tối giản chuyên nghiệp) đã kích hoạt thành công.`);
    }

    try {
        if (document.readyState === 'complete') setTimeout(initDashboardAddon, 45);
        else window.addEventListener('load', function () { setTimeout(initDashboardAddon, 65); });
    } catch (err) {
        console.error(`[addon-dashboard.js] v${VERSION_TAG} lỗi khởi tạo:`, err);
    }
})();