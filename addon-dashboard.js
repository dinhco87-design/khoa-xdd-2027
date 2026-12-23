/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN TRỰC QUAN — DASHBOARD 2027 (addon-dashboard.js — v3.8)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Nâng cấp v3.8:
 *   - Vá lỗi thiếu dòng đóng mảng `legendBadges` trong renderWeeklyMonitorCardHTML()
 *     (gây SyntaxError khiến Dashboard không hiển thị ở bản v3.7).
 *   - Giữ nguyên phân quyền Trưởng Khoa ("THEO DÕI LỊCH GIẢNG CỦA KHOA") và
 *     tài khoản cá nhân ("THEO DÕI LỊCH GIẢNG CỦA CÁ NHÂN"), 4 ô KPI 3D và bố cục 12/13 GV.
 * =========================================================================
 * Nâng cấp v3.7:
 *   - Trong TỔNG QUAN: Trưởng Khoa xem "THEO DÕI LỊCH GIẢNG CỦA KHOA" (toàn Khoa);
 *     tài khoản cá nhân tự đổi tiêu đề thành "THEO DÕI LỊCH GIẢNG CỦA CÁ NHÂN",
 *     chỉ lọc các buổi giảng của riêng mình và trỏ nút "Xem chi tiết →" về Lịch cá nhân.
 *   - Giữ nguyên trọn bộ v3.6 (ADJUNCT_IDS, 4 ô KPI 3D, bố cục 12 GV & 13 GV).
 * =========================================================================
 */
(function () {
    'use strict';

    // Mã 3 giảng viên kiêm giảng tách riêng khỏi danh sách 13 GV cơ hữu Khoa XDĐ
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Bảng màu mạnh mẽ đồng bộ với 4 khối KPI 3D (Đỏ Ruby — Vàng Hổ Phách — Xanh Hoàng Gia — Lục Bảo — Tím Hoàng Gia)
    const PALETTE = {
        red: '#8B1A1A',
        direct: '#B91C1C',
        convert: '#F59E0B',
        nckh: '#2563EB',
        nctt: '#059669',
        dgtg: '#7C3AED',
        teal: '#0F9D9A',
        tealDark: '#0B7A77',
        amber: '#F59E0B',
        coral: '#F26D5B',
        purple: '#7C3AED',
        gold: '#C9A227',
        green: '#059669',
        blue: '#2563EB',
        navy: '#0F172A',
        muted: '#64748B'
    };

    // Cấu hình tông màu 3D nổi khối cho 4 ô KPI đầu trang
    const KPI_3D_THEMES = {
        teaching: {
            top: '#C82333', mid: '#991B1B', bot: '#651010', bevel: '#450A0A',
            glow: 'rgba(153, 27, 27, 0.36)', ring: '#FDE68A'
        },
        nckh: {
            top: '#2563EB', mid: '#1D4ED8', bot: '#1E3A8A', bevel: '#112257',
            glow: 'rgba(29, 78, 216, 0.34)', ring: '#BFDBFE'
        },
        nctt: {
            top: '#10B981', mid: '#047857', bot: '#064E3B', bevel: '#022C22',
            glow: 'rgba(4, 120, 87, 0.34)', ring: '#A7F3D0'
        },
        dgtg: {
            top: '#8B5CF6', mid: '#6D28D9', bot: '#4C1D95', bevel: '#2E1065',
            glow: 'rgba(109, 40, 217, 0.34)', ring: '#DDD6FE'
        }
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
    let dashWeekMondayISO = '';   // Ngày Thứ 2 của tuần đang xem trong ô THEO DÕI LỊCH GIẢNG CỦA KHOA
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

            /* Ẩn giao diện phẳng cũ CHỈ KHI Dashboard mới đã vẽ xong (tránh trắng màn hình) */
            #tab-overview.dash-ready > .kpi-strip,
            #tab-overview.dash-ready > .grid-2 {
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
            .d4-title-ico svg {
                width: 14px;
                height: 14px;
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

            /* =========================================================
               NÂNG CẤP v3.4: 4 Ô KPI 3D NỔI KHỐI & TÔNG MÀU MẠNH MẼ
               ========================================================= */
            .d2-row-1.d5-kpi-grid-3d {
                gap: 15px;
                margin-bottom: 16px;
                align-items: stretch;
            }
            .d2-kpi-card.d5-kpi-3d {
                background: linear-gradient(155deg, var(--k-top) 0%, var(--k-mid) 52%, var(--k-bot) 100%);
                border: 1px solid rgba(255, 255, 255, 0.28);
                border-top: 1px solid rgba(255, 255, 255, 0.52);
                border-bottom: 5px solid var(--k-bevel);
                border-radius: 16px;
                padding: 14px 15px 13px;
                color: #FFFFFF;
                box-shadow:
                    0 11px 22px -6px var(--k-glow),
                    0 4px 10px rgba(15, 23, 42, 0.16),
                    inset 0 1px 0 rgba(255, 255, 255, 0.42),
                    inset 0 -3px 8px rgba(0, 0, 0, 0.2);
                transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease, border-bottom-width 0.12s ease;
            }
            /* Vệt bóng kính chéo 3D tạo chiều sâu nổi khối */
            .d2-kpi-card.d5-kpi-3d::before {
                content: "";
                position: absolute;
                inset: 0;
                background: linear-gradient(122deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.05) 36%, transparent 56%);
                pointer-events: none;
                z-index: 0;
            }
            .d2-kpi-card.d5-kpi-3d::after {
                top: -32px;
                right: -30px;
                width: 112px;
                height: 112px;
                background: radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0.04) 68%, transparent 100%);
                opacity: 1;
            }
            .d2-kpi-card.d5-kpi-3d:hover {
                transform: translateY(-4px);
                border-color: rgba(255, 255, 255, 0.5);
                box-shadow:
                    0 18px 30px -8px var(--k-glow),
                    0 8px 16px rgba(15, 23, 42, 0.2),
                    inset 0 1px 0 rgba(255, 255, 255, 0.55),
                    inset 0 -3px 8px rgba(0, 0, 0, 0.18);
            }
            .d2-kpi-card.d5-kpi-3d:active {
                transform: translateY(2px);
                border-bottom-width: 2px;
                box-shadow:
                    0 5px 12px -4px var(--k-glow),
                    inset 0 2px 5px rgba(0, 0, 0, 0.24);
            }
            .d5-kpi-3d .d4-kpi-ico {
                width: 34px;
                height: 34px;
                border-radius: 10px;
                background: linear-gradient(145deg, rgba(255, 255, 255, 0.32), rgba(255, 255, 255, 0.12));
                border: 1px solid rgba(255, 255, 255, 0.45);
                color: #FFFFFF;
                box-shadow:
                    0 4px 10px rgba(0, 0, 0, 0.24),
                    inset 0 1px 0 rgba(255, 255, 255, 0.58);
            }
            .d5-kpi-3d .d2-kpi-title {
                color: rgba(255, 255, 255, 0.96);
                font-size: 11px;
                letter-spacing: 0.4px;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.28);
            }
            .d5-kpi-3d .d2-kpi-main {
                color: #FFFFFF !important;
                font-size: 25px;
                text-shadow: 0 2px 4px rgba(0, 0, 0, 0.32);
            }
            .d5-kpi-3d .d2-kpi-quota {
                color: rgba(255, 255, 255, 0.82);
                font-weight: 700;
            }
            .d5-kpi-3d .d2-kpi-ring {
                width: 56px;
                height: 56px;
                filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.28));
            }
            .d5-kpi-3d .d2-kpi-foot {
                margin-top: 10px;
                color: rgba(255, 255, 255, 0.9);
            }
            .d5-kpi-3d .d5-pill-glass {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 3px 9px;
                border-radius: 999px;
                font-size: 10.5px;
                font-weight: 700;
                background: rgba(0, 0, 0, 0.2);
                border: 1px solid rgba(255, 255, 255, 0.26);
                color: #FFFFFF;
                box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.18);
            }
            .d5-kpi-3d .d3-teaching-split {
                gap: 7px;
            }
            .d5-kpi-3d .d3-teach-field {
                background: rgba(0, 0, 0, 0.2);
                border: 1px solid rgba(255, 255, 255, 0.24);
                box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.22);
                padding: 5px 8px;
            }
            .d5-kpi-3d .d3-teach-lbl {
                color: rgba(255, 255, 255, 0.88);
            }
            .d5-kpi-3d .d3-teach-val {
                color: #FEF08A !important;
                font-size: 13px;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.26);
            }

            /* Điều chỉnh tỷ lệ cột Trưởng Khoa & bố cục ngang cho 12 Giảng viên */
            .d4-main-grid {
                grid-template-columns: minmax(0, 1.38fr) minmax(340px, 0.92fr);
            }
            .d5-personal-stack {
                display: flex;
                flex-direction: column;
                gap: 14px;
                margin-bottom: 14px;
                min-width: 0;
            }
            .d5-pair-grid {
                display: grid;
                grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
                gap: 14px;
                align-items: stretch;
                min-width: 0;
            }
            .d5-pair-grid > .d2-card {
                height: 100%;
                min-width: 0;
            }
            .d2-rank-list.d5-personal-bars {
                display: grid;
                grid-template-columns: repeat(5, minmax(0, 1fr));
                gap: 9px;
            }
            .d2-rank-list.d5-personal-bars .d3-pbar-row {
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                padding: 8px 10px;
                min-width: 0;
            }
            .d2-rank-list.d5-personal-bars .d3-pbar-top {
                flex-direction: column;
                align-items: flex-start;
                gap: 3px;
                margin-bottom: 6px;
            }
            .d2-rank-list.d5-personal-bars .d3-pbar-lbl {
                font-size: 11px;
                line-height: 1.3;
            }
            .d2-rank-list.d5-personal-bars .d3-pbar-val {
                font-size: 12.5px;
            }

            /* Cập nhật màu pill phụ NCTT & DG/TG đồng bộ tông mới */
            .d3-mini-pill.is-nctt {
                background: #ECFDF5;
                color: #065F46;
                border-color: #A7F3D0;
            }
            .d3-mini-pill.is-dgtg {
                background: #F5F3FF;
                color: #5B21B6;
                border-color: #DDD6FE;
            }

            /* =========================================================
               NÂNG CẤP v3.4: "THEO DÕI LỊCH GIẢNG CỦA KHOA" (KIỂU TUẦN GỌN)
               ========================================================= */
            .d5-wk-card {
                min-width: 0;
                max-width: 100%;
                overflow: hidden;
            }
            .d5-wk-head-actions {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
                min-width: 0;
            }
            .d5-wk-nav {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                background: #FAF6EE;
                border: 1px solid #E5DCCB;
                border-radius: 999px;
                padding: 2px 4px;
            }
            .d5-wk-nav-btn {
                width: 22px;
                height: 22px;
                border-radius: 50%;
                border: 1px solid #DFD4BE;
                background: #FFFFFF;
                color: #8B1A1A;
                font-size: 10px;
                font-weight: 900;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: background 0.14s ease, color 0.14s ease;
            }
            .d5-wk-nav-btn:hover {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
            }
            .d5-wk-range {
                font-size: 11px;
                font-weight: 800;
                color: #1E293B;
                padding: 0 4px;
                white-space: nowrap;
            }
            .d5-wk-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px 6px;
                margin-bottom: 8px;
                font-size: 10px;
            }
            .d5-wk-hp-chip {
                display: inline-block;
                padding: 1.5px 6px;
                border-radius: 999px;
                font-size: 9.5px;
                font-weight: 800;
                letter-spacing: 0.2px;
                white-space: nowrap;
            }
            .d5-wk-mine-hint {
                margin-left: auto;
                font-size: 10px;
                font-weight: 700;
                color: #92400E;
                background: #FFFBEB;
                border: 1px solid #FDE68A;
                padding: 1px 6px;
                border-radius: 999px;
                white-space: nowrap;
            }

            /* Bảng tuần máy tính: khóa 100% khung ngang, KHÔNG tràn */
            .d5-wk-desktop {
                width: 100%;
                max-width: 100%;
                max-height: 360px;
                overflow-y: auto;
                overflow-x: hidden;
                border: 1px solid #E5DCCB;
                border-radius: 10px;
                background: #FFFFFF;
            }
            .d5-wk-table {
                width: 100%;
                table-layout: fixed;
                border-collapse: collapse;
                font-size: 10px;
            }
            .d5-wk-table th {
                position: sticky;
                top: 0;
                z-index: 2;
                background: #F4EFE6;
                color: #1E293B;
                border-bottom: 1.5px solid #DFD4BE;
                border-right: 1px solid #E6DEC8;
                padding: 5px 3px;
                text-align: center;
                font-size: 10px;
                font-weight: 800;
                line-height: 1.25;
            }
            .d5-wk-table th:last-child { border-right: none; }
            .d5-wk-table th.is-today {
                background: #FEF2F2;
                color: #8B1A1A;
                box-shadow: inset 0 -2px 0 #8B1A1A;
            }
            .d5-wk-table th.d5-wk-sess-col {
                width: 44px;
                vertical-align: middle;
                font-size: 9.5px;
                background: #FAF6EE;
            }
            .d5-wk-table td {
                border-top: 1px solid #ECE5D8;
                border-right: 1px solid #ECE5D8;
                padding: 4px;
                vertical-align: top;
                background: #FFFFFF;
                min-width: 0;
                max-width: 0;
                overflow: hidden;
            }
            .d5-wk-table td:last-child { border-right: none; }
            .d5-wk-table td.is-today-col {
                background: #FFFCFA;
            }
            .d5-wk-empty-cell {
                color: #CBD5E1;
                text-align: center;
                font-size: 11px;
                padding: 12px 0;
            }

            /* Ô buổi giảng rút gọn chuẩn "Cả Khoa theo Tuần" */
            .d5-wk-slot {
                border-radius: 6px;
                padding: 4px 5px;
                margin-bottom: 4px;
                border: 1px solid #E2E8F0;
                border-left: 3px solid #2563EB;
                background: #F8FAFC;
                cursor: pointer;
                min-width: 0;
                max-width: 100%;
                overflow: hidden;
                box-sizing: border-box;
                transition: transform 0.12s ease, box-shadow 0.12s ease;
            }
            .d5-wk-slot:last-child { margin-bottom: 0; }
            .d5-wk-slot:hover {
                transform: translateY(-1px);
                box-shadow: 0 3px 8px rgba(15, 23, 42, 0.1);
            }
            .d5-wk-slot.is-mine {
                box-shadow: inset 0 0 0 1px #D4AF37;
            }
            .d5-wk-slot-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 3px;
                margin-bottom: 2px;
                min-width: 0;
            }
            .d5-wk-hp-pill {
                display: inline-block;
                padding: 0.5px 4.5px;
                border-radius: 999px;
                font-size: 8.5px;
                font-weight: 800;
                line-height: 1.3;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .d5-wk-meta {
                font-size: 8.5px;
                font-weight: 700;
                color: #475569;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                min-width: 0;
            }
            .d5-wk-cls {
                font-size: 9.8px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d5-wk-les {
                font-size: 9.8px;
                font-weight: 700;
                color: #8B1A1A;
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d5-wk-gv {
                font-size: 9px;
                font-weight: 600;
                color: #334155;
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .d5-wk-conflict {
                display: block;
                margin-top: 2px;
                padding: 0.5px 4px;
                border-radius: 4px;
                font-size: 8px;
                font-weight: 800;
                background: #FEE2E2;
                color: #991B1B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            /* Cỡ chữ tinh gọn thêm khi đặt trong cột trái Trưởng Khoa */
            .d4-left-col .d5-wk-table th.d5-wk-sess-col { width: 38px; font-size: 9px; }
            .d4-left-col .d5-wk-table th { font-size: 9.2px; padding: 4px 2px; }
            .d4-left-col .d5-wk-table td { padding: 3px; }
            .d4-left-col .d5-wk-slot { padding: 3.5px 4px; }
            .d4-left-col .d5-wk-cls,
            .d4-left-col .d5-wk-les { font-size: 9.2px; }
            .d4-left-col .d5-wk-gv { font-size: 8.5px; }

            /* Phiên bản Điện thoại: lưới Sáng | Chiều gọn từng ngày trong 1 ô quy định */
            .d5-wk-mobile {
                display: none;
                flex-direction: column;
                gap: 6px;
                width: 100%;
                max-width: 100%;
                max-height: 365px;
                overflow-y: auto;
                overflow-x: hidden;
                box-sizing: border-box;
            }
            .d5-wk-day-card {
                border: 1px solid #E2D9C8;
                border-radius: 9px;
                overflow: hidden;
                background: #FFFFFF;
                min-width: 0;
                max-width: 100%;
            }
            .d5-wk-day-card.is-today {
                border-color: #8B1A1A;
                box-shadow: 0 0 0 1px rgba(139, 26, 26, 0.14);
            }
            .d5-wk-day-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 4.5px 8px;
                background: #F4EFE6;
                border-bottom: 1px solid #EAE1D2;
                font-size: 10.5px;
                font-weight: 800;
                color: #1E293B;
            }
            .d5-wk-day-card.is-today .d5-wk-day-head {
                background: #FEF2F2;
                color: #8B1A1A;
            }
            .d5-wk-pair {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 5px;
                padding: 5px 6px;
            }
            .d5-wk-pair-col {
                min-width: 0;
                overflow: hidden;
            }
            .d5-wk-pair-lbl {
                font-size: 9px;
                font-weight: 800;
                color: #64748B;
                text-transform: uppercase;
                margin-bottom: 3px;
                letter-spacing: 0.2px;
            }
            .d5-wk-day-empty {
                padding: 4px 8px;
                font-size: 10px;
                color: #94A3B8;
                font-style: italic;
            }

            @media (max-width: 1120px) {
                .d5-pair-grid { grid-template-columns: 1fr; }
                .d2-rank-list.d5-personal-bars { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            }

            @media (max-width: 768px) {
                .d2-row-1.d5-kpi-grid-3d {
                    gap: 10px;
                    margin-bottom: 13px;
                }
                .d2-kpi-card.d5-kpi-3d {
                    padding: 11px 11px 10px;
                    border-bottom-width: 4px;
                    border-radius: 13px;
                }
                .d5-kpi-3d .d4-kpi-ico {
                    width: 26px;
                    height: 26px;
                    border-radius: 8px;
                }
                .d5-kpi-3d .d2-kpi-title { font-size: 9.8px; }
                .d5-kpi-3d .d2-kpi-main { font-size: 19.5px; }
                .d5-kpi-3d .d2-kpi-ring { width: 44px; height: 44px; }
                .d5-kpi-3d .d3-teach-val { font-size: 11.5px; }
                .d5-kpi-3d .d5-pill-glass { font-size: 9.8px; padding: 2px 7px; }

                .d5-wk-desktop { display: none !important; }
                .d5-wk-mobile { display: flex !important; }
                .d5-wk-mine-hint { margin-left: 0; }
                .d5-wk-range { font-size: 10.5px; }
                .d5-wk-mobile .d5-wk-slot { padding: 3.5px 4.5px; margin-bottom: 3px; }
                .d5-wk-mobile .d5-wk-cls,
                .d5-wk-mobile .d5-wk-les { font-size: 9.5px; }
                .d5-wk-mobile .d5-wk-gv { font-size: 8.8px; }
                .d2-rank-list.d5-personal-bars { grid-template-columns: 1fr; }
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

    // === v3.4: Bộ hàm tính tuần & rút gọn chuẩn theo "Cả Khoa theo Tuần" trong LỊCH GIẢNG ===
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
        return `Lớp ${s}`;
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

    function getHpBadgeMeta(hpCode) {
        const code = String(hpCode || '').toUpperCase();
        if (code === 'B.I') return { border: '#2563EB', slotBg: '#EFF6FF', bg: '#DBEAFE', fg: '#1D4ED8' };
        if (code === 'B.II') return { border: '#059669', slotBg: '#ECFDF5', bg: '#D1FAE5', fg: '#047857' };
        if (code === 'C.I') return { border: '#8B1A1A', slotBg: '#FEF2F2', bg: '#FEE2E2', fg: '#991B1B' };
        if (code === 'C.III') return { border: '#7C3AED', slotBg: '#F5F3FF', bg: '#EDE9FE', fg: '#6D28D9' };
        if (code === 'E.I') return { border: '#D97706', slotBg: '#FFFBEB', bg: '#FEF3C7', fg: '#B45309' };
        return { border: '#7C3AED', slotBg: '#FAF5FF', bg: '#F3E8FF', fg: '#6B21A8' };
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
        return raw.length > 18 ? raw.slice(0, 17) + '…' : raw;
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

    function ensureDashWeekMonday(m) {
        if (dashWeekMondayISO && /^\d{4}-\d{2}-\d{2}$/.test(dashWeekMondayISO)) {
            return dashWeekMondayISO;
        }
        dashWeekMondayISO = (m && m.dashDefaultWeekISO) || getMondayISO(new Date());
        return dashWeekMondayISO;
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
     * Bộ icon SVG đồng bộ cho 4 khối KPI 3D và tiêu đề các khung
     */
    function getKpiIconSVG(name) {
        const base = 'viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
        switch (name) {
            case 'teaching':
                return `<svg ${base}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`;
            case 'nckh':
                return `<svg ${base}><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path></svg>`;
            case 'nctt':
                return `<svg ${base}><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>`;
            case 'dgtg':
                return `<svg ${base}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>`;
            case 'calendar':
                return `<svg ${base}><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`;
            case 'progress':
                return `<svg ${base}><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>`;
            case 'trend':
                return `<svg ${base}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>`;
            case 'staff':
                return `<svg ${base}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
            case 'workflow':
                return `<svg ${base}><circle cx="18" cy="18" r="3"></circle><circle cx="6" cy="6" r="3"></circle><path d="M13 6h3a2 2 0 0 1 2 2v7"></path><line x1="6" y1="9" x2="6" y2="21"></line></svg>`;
            default:
                return `<svg ${base}><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>`;
        }
    }

    /**
     * HÀNG 1: 4 Ô TỔNG QUAN 3D NỔI KHỐI (tông màu mạnh mẽ, gộp Giờ đứng lớp & Giờ quy đổi)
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
                theme: KPI_3D_THEMES.teaching,
                title: 'TỔNG GIỜ GIẢNG DẠY',
                value: `${fmtNum(totalTeachingHrs, 1)}h`,
                quota: `/ ${fmtNum(m.directQuota, 0)}h`,
                pct: teachingPct,
                foot: `
                    <div class="d3-teaching-split">
                        <div class="d3-teach-field">
                            <span class="d3-teach-lbl"><i class="d2-dot" style="background:#FFFFFF; width:6.5px; height:6.5px;"></i>Giờ đứng lớp</span>
                            <span class="d3-teach-val">${fmtNum(m.directHours, 1)}h</span>
                        </div>
                        <div class="d3-teach-field">
                            <span class="d3-teach-lbl"><i class="d2-dot" style="background:#F59E0B; width:6.5px; height:6.5px;"></i>Giờ quy đổi</span>
                            <span class="d3-teach-val">${fmtNum(m.convertHours, 1)}h</span>
                        </div>
                    </div>
                `,
                tip: `<strong>TỔNG GIỜ GIẢNG DẠY</strong><br>• Giờ đứng lớp (lịch đã duyệt): <strong>${fmtNum(m.directHours, 1)}h</strong> (${m.directSessions} buổi)<br>• Giờ quy đổi (tự nhập ghi nhận ngay): <strong>${fmtNum(m.convertHours, 1)}h</strong> (Chấm thi: ${fmtNum(m.examHours, 1)}h • Khác: ${fmtNum(m.otherConvertHours, 1)}h)<br>Bấm để mở Lịch giảng`,
                click: `switchTab('schedule')`
            },
            {
                icon: 'nckh',
                theme: KPI_3D_THEMES.nckh,
                title: 'TỔNG GIỜ NCKH',
                value: `${fmtNum(m.nckhHours, 1)}h`,
                quota: `/ ${fmtNum(m.nckhQuota, 0)}h`,
                pct: nckhPct,
                foot: `<span class="d5-pill-glass">${m.nckhCount} đề tài, bài viết ghi nhận</span>`,
                tip: `<strong>TỔNG GIỜ NCKH (QĐ 988)</strong><br>Thực hiện: <strong>${fmtNum(m.nckhHours, 1)}h</strong> / ${fmtNum(m.nckhQuota, 0)}h<br>Tự động ghi nhận ngay khi giảng viên nhập<br>Bấm để mở Biểu mẫu NCKH`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nckh');`
            },
            {
                icon: 'nctt',
                theme: KPI_3D_THEMES.nctt,
                title: 'TỔNG GIỜ NCTT',
                value: `${fmtNum(m.ncttDays, 0)} ngày`,
                quota: `/ ${fmtNum(m.ncttQuota, 0)} ngày`,
                pct: ncttPct,
                foot: `<span class="d5-pill-glass">${m.ncttTrips} đợt thực tế cơ sở</span>`,
                tip: `<strong>NGHIÊN CỨU THỰC TẾ (NCTT)</strong><br>Thực hiện: <strong>${fmtNum(m.ncttDays, 0)}</strong> / ${fmtNum(m.ncttQuota, 0)} ngày<br>Tự động ghi nhận ngay khi giảng viên nhập<br>Bấm để mở Biểu mẫu NCTT`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('nctt');`
            },
            {
                icon: 'dgtg',
                theme: KPI_3D_THEMES.dgtg,
                title: 'TỔNG DỰ GIỜ, THAO GIẢNG',
                value: `${fmtNum(m.dgtgCount, 0)}`,
                quota: `/ ${fmtNum(m.dgtgQuota, 0)} lần`,
                pct: dgtgPct,
                foot: `<span class="d5-pill-glass">Dự giờ: ${m.dgCount} • Thao giảng: ${m.tgCount}</span>`,
                tip: `<strong>TỔNG DỰ GIỜ &amp; THAO GIẢNG</strong><br>Dự giờ: <strong>${m.dgCount} lần</strong> • Thao giảng: <strong>${m.tgCount} lần</strong><br>Định mức: ${fmtNum(m.dgtgQuota, 0)} lần<br>Bấm để mở Biểu mẫu DG/TG`,
                click: `switchTab('forms'); if(typeof selectForm==='function') selectForm('thaogiang');`
            }
        ];

        return `
            <div class="d2-row-1 d5-kpi-grid-3d">
                ${cards.map(c => {
                    const t = c.theme;
                    const styleVars = `--k-top:${t.top}; --k-mid:${t.mid}; --k-bot:${t.bot}; --k-bevel:${t.bevel}; --k-glow:${t.glow};`;
                    return `
                        <div class="d2-kpi-card d5-kpi-3d" style="${styleVars}" data-tip="${esc(c.tip)}" onclick="${c.click}">
                            <div class="d4-kpi-head">
                                <span class="d4-kpi-ico">${getKpiIconSVG(c.icon)}</span>
                                <div class="d2-kpi-title">${esc(c.title)}</div>
                            </div>
                            <div class="d2-kpi-mid">
                                <div class="d2-kpi-nums">
                                    <div class="d2-kpi-main">${esc(c.value)}</div>
                                    <div class="d2-kpi-quota">${esc(c.quota)}</div>
                                </div>
                                ${renderMiniRingSVG(c.pct, t.ring, true)}
                            </div>
                            <div class="d2-kpi-foot">${c.foot}</div>
                        </div>
                    `;
                }).join('')}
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
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hDirect - 0.8).toFixed(1)}" rx="2.5" fill="${PALETTE.direct}"></rect>`;
            }
            if (hNckh > 0) {
                yCursor -= hNckh;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hNckh - 0.8).toFixed(1)}" rx="2.5" fill="${PALETTE.nckh}"></rect>`;
            }
            if (hConv > 0) {
                yCursor -= hConv;
                segs += `<rect x="${bx.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hConv - 0.8).toFixed(1)}" rx="2.5" fill="${PALETTE.convert}"></rect>`;
            }

            // Chấm tròn nhỏ dưới nhãn tháng nếu có NCTT (lục bảo) hoặc DG/TG (tím hoàng gia)
            let markerDots = '';
            if (nt > 0) markerDots += `<circle cx="${(cxBar - (dg > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 24).toFixed(1)}" r="2.7" fill="${PALETTE.nctt}"></circle>`;
            if (dg > 0) markerDots += `<circle cx="${(cxBar + (nt > 0 ? 4.5 : 0)).toFixed(1)}" cy="${(baseY + 24).toFixed(1)}" r="2.7" fill="${PALETTE.dgtg}"></circle>`;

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
                        <span><i class="d2-dot" style="background:${PALETTE.direct};"></i>Đứng lớp</span>
                        <span><i class="d2-dot" style="background:${PALETTE.nckh};"></i>NCKH</span>
                        <span><i class="d2-dot" style="background:${PALETTE.convert};"></i>Quy đổi</span>
                        <span><i class="d2-dot" style="background:${PALETTE.nctt};"></i>NCTT</span>
                        <span><i class="d2-dot" style="background:${PALETTE.dgtg};"></i>DG/TG</span>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * THEO DÕI LỊCH GIẢNG — Trưởng Khoa xem cả Khoa; Cá nhân xem riêng lịch cá nhân
     * (gọn chữ, khóa chặt khung ngang chống tràn trên cả máy tính lẫn điện thoại)
     */
    function renderWeeklyMonitorCardHTML(m, esc) {
        const isHead = !!m.isHeadScope;
        const cardTitle = isHead ? 'THEO DÕI LỊCH GIẢNG CỦA KHOA' : 'THEO DÕI LỊCH GIẢNG CỦA CÁ NHÂN';
        const targetSchedView = isHead ? 'week' : 'my';

        const monISO = ensureDashWeekMonday(m);
        const sunISO = addDaysISO(monISO, 6);
        const friISO = addDaysISO(monISO, 4);
        const todayISO = m.todayISO || new Date().toISOString().slice(0, 10);

        const allEntries = Array.isArray(m.allWeekEntries) ? m.allWeekEntries : [];
        const scopedEntries = isHead ? allEntries : allEntries.filter(e => e && e.isMine);
        const weekEntries = scopedEntries.filter(e => e && e.date >= monISO && e.date <= sunISO);
        const hasSat = weekEntries.some(e => e.date === addDaysISO(monISO, 5));
        const hasSun = weekEntries.some(e => e.date === sunISO);
        const dayCount = hasSun ? 7 : (hasSat ? 6 : 5);
        const weekDays = Array.from({ length: dayCount }, (_, i) => addDaysISO(monISO, i));
        const endISO = hasSun ? sunISO : (hasSat ? addDaysISO(monISO, 5) : friISO);
        const hasMineInWeek = weekEntries.some(e => e.isMine);

        const renderSlotHTML = (e) => {
            const hp = e.hpMeta || getHpBadgeMeta(e.displayHp);
            const tip = `<strong>${esc(e.fullClassName || e.shortCls)}</strong> (${esc(e.displayHp)})<br>${esc(e.fullLesson)}<br>📍 ${esc(e.campusTag)}${e.room ? ' • ' + esc(e.room) : ''}${e.hours ? ' • <strong>' + e.hours + ' tiết</strong>' : ''}<br>GV: <strong>${esc(e.gvDisplay)}</strong> • <span style="color:#FDE68A;">${esc(e.status)}</span>${e.conflictText ? `<br><span style="color:#FCA5A5;">${esc(e.conflictText)}</span>` : ''}`;
            const mineCls = (isHead && e.isMine) ? 'is-mine' : '';
            const star = (isHead && e.isMine) ? '<span style="color:#B45309; font-weight:900;">★ </span>' : '';
            const subLine = isHead ? e.gvDisplay : (e.room ? `${e.room} · ${e.status}` : e.status);
            const clickAttr = e.schedId
                ? `onclick="dashOpenScheduleFromWeek('${esc(e.schedId)}')"`
                : `onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('${targetSchedView}'); else if(typeof setSchedView==='function') setSchedView('${targetSchedView}');"`;
            return `
                <div class="d5-wk-slot ${mineCls}" style="border-left-color:${hp.border}; background:${hp.slotBg};" data-tip="${esc(tip)}" ${clickAttr}>
                    <div class="d5-wk-slot-top">
                        <span class="d5-wk-hp-pill" style="background:${hp.bg}; color:${hp.fg};">${esc(e.displayHp)}</span>
                        <span class="d5-wk-meta">${esc(e.campusTag)}${e.hours ? '·' + e.hours + 't' : ''}</span>
                    </div>
                    <div class="d5-wk-cls">${star}${esc(e.shortCls)}</div>
                    <div class="d5-wk-les">${esc(e.shortLesson)}</div>
                    <div class="d5-wk-gv">${esc(subLine)}</div>
                    ${e.hasConflict ? `<span class="d5-wk-conflict">${esc(e.conflictText || '⚠ Trùng buổi')}</span>` : ''}
                </div>
            `;
        };

        // Ma trận Tuần cho Máy tính
        const headCols = weekDays.map(d =>
            `<th class="${d === todayISO ? 'is-today' : ''}">${esc(fmtShortDayWord(d))}<br><span style="font-weight:600; font-size:9px; opacity:0.8;">${esc(fmtDdMm(d))}</span></th>`
        ).join('');
        const buildRow = (sessCode, sessLabel) => {
            const cells = weekDays.map(d => {
                const list = weekEntries.filter(e => e.date === d && e.session === sessCode);
                return `<td class="${d === todayISO ? 'is-today-col' : ''}">${list.length ? list.map(renderSlotHTML).join('') : `<div class="d5-wk-empty-cell">—</div>`}</td>`;
            }).join('');
            return `<tr><th class="d5-wk-sess-col">${sessLabel}</th>${cells}</tr>`;
        };
        const desktopHTML = `
            <div class="d5-wk-desktop">
                <table class="d5-wk-table">
                    <thead><tr><th class="d5-wk-sess-col">Buổi</th>${headCols}</tr></thead>
                    <tbody>
                        ${buildRow('S', 'Sáng')}
                        ${buildRow('C', 'Chiều')}
                    </tbody>
                </table>
            </div>
        `;

        // Lưới Sáng | Chiều gọn từng ngày cho Điện thoại (không tràn, cuộn dọc gọn trong ô)
        const mobileHTML = `
            <div class="d5-wk-mobile">
                ${weekDays.map(d => {
                    const sang = weekEntries.filter(e => e.date === d && e.session === 'S');
                    const chieu = weekEntries.filter(e => e.date === d && e.session === 'C');
                    const cnt = sang.length + chieu.length;
                    const isToday = d === todayISO;
                    return `
                        <div class="d5-wk-day-card ${isToday ? 'is-today' : ''}">
                            <div class="d5-wk-day-head">
                                <span>${esc(fmtShortDayWord(d))} — ${esc(fmtDdMmYyyy(d))}${isToday ? ' • Hôm nay' : ''}</span>
                                <span class="badge ${cnt ? 'badge-blue' : 'badge-gray'}" style="font-size:9px; padding:1px 6px;">${cnt} buổi</span>
                            </div>
                            ${cnt ? `
                                <div class="d5-wk-pair">
                                    <div class="d5-wk-pair-col">
                                        <div class="d5-wk-pair-lbl">☀ Sáng (${sang.length})</div>
                                        ${sang.length ? sang.map(renderSlotHTML).join('') : `<div style="font-size:9.5px; color:#CBD5E1; padding:3px 0;">—</div>`}
                                    </div>
                                    <div class="d5-wk-pair-col">
                                        <div class="d5-wk-pair-lbl">🌤 Chiều (${chieu.length})</div>
                                        ${chieu.length ? chieu.map(renderSlotHTML).join('') : `<div style="font-size:9.5px; color:#CBD5E1; padding:3px 0;">—</div>`}
                                    </div>
                                </div>
                            ` : `<div class="d5-wk-day-empty">Không có buổi giảng</div>`}
                        </div>
                    `;
                }).join('')}
            </div>
        `;

        const legendBadges = [
            { label: 'B.I', bg: '#DBEAFE', fg: '#1D4ED8' },
            { label: 'B.II', bg: '#D1FAE5', fg: '#047857' },
            { label: 'C.I', bg: '#FEE2E2', fg: '#991B1B' },
            { label: 'C.III', bg: '#EDE9FE', fg: '#6D28D9' },
            { label: 'E.I', bg: '#FEF3C7', fg: '#B45309' },
            { label: 'PDF', bg: '#F3E8FF', fg: '#6B21A8' }
        ].map(b => `<span class="d5-wk-hp-chip" style="background:${b.bg}; color:${b.fg};">${b.label}</span>`).join('');

        const sc = isHead
            ? (m.khoaSchedCounts || m.schedCounts || { total: 0, approved: 0, pending: 0, draft: 0 })
            : (m.schedCounts || { total: 0, approved: 0, pending: 0, draft: 0 });
        const summaryLabel = isHead ? `Kho lịch toàn Khoa (${sc.total}):` : `Lịch cá nhân của bạn (${sc.total}):`;
        const summaryHTML = `
            <div class="d3-up-summary">
                <span>${esc(summaryLabel)}</span>
                <div class="d3-up-sum-pills">
                    <span class="d2-pill-soft" style="background:#DBEAFE; color:#1D4ED8;">${sc.approved} đã duyệt</span>
                    ${sc.pending > 0 ? `<span class="d2-pill-soft" style="background:#FEF3C7; color:#B45309;">${sc.pending} chờ ký</span>` : ''}
                    ${sc.draft > 0 ? `<span class="d2-pill-soft" style="background:#F1F5F9; color:#475569;">${sc.draft} nháp</span>` : ''}
                </div>
            </div>
        `;

        return `
            <div class="d2-card d5-wk-card">
                <div class="d2-card-head" style="margin-bottom:8px;">
                    <div class="d2-card-title">
                        <span class="d4-title-ico">${getKpiIconSVG('calendar')}</span>
                        ${esc(cardTitle)}
                    </div>
                    <div class="d5-wk-head-actions">
                        <div class="d5-wk-nav">
                            <button type="button" class="d5-wk-nav-btn" title="Tuần trước" onclick="dashShiftWeek(-7)">◀</button>
                            <span class="d5-wk-range">Tuần ${esc(fmtDdMm(monISO))} – ${esc(fmtDdMmYyyy(endISO))}</span>
                            <button type="button" class="d5-wk-nav-btn" title="Tuần sau" onclick="dashShiftWeek(7)">▶</button>
                        </div>
                        <button type="button" class="d2-card-link" title="Về tuần có lịch gần nhất" onclick="dashJumpWeek()">Tuần có lịch</button>
                        <button type="button" class="d2-card-link" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('${targetSchedView}'); else if(typeof setSchedView==='function') setSchedView('${targetSchedView}');">Xem chi tiết →</button>
                    </div>
                </div>
                <div class="d5-wk-legend">
                    ${legendBadges}
                    <span class="d2-pill-soft" style="background:#F4EFE6; color:#475569;">${weekEntries.length} buổi trong tuần</span>
                    ${isHead && hasMineInWeek ? `<span class="d5-wk-mine-hint">★ Có lịch dạy của bạn</span>` : ''}
                </div>
                ${desktopHTML}
                ${mobileHTML}
                ${summaryHTML}
            </div>
        `;
    }

    /**
     * CỘT PHẢI: THỐNG KÊ CHI TIẾT — Hiển thị ĐỦ CẢ 13 GV CƠ HỮU cùng lúc
     * (Giảng viên thường: Chỉ xem số liệu cá nhân của chính mình, xếp ngang gọn gàng)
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
                    <div class="d2-rank-list d5-personal-bars">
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
                    <span><i class="d2-dot" style="background:${PALETTE.direct};"></i>Giờ đứng lớp</span>
                    <span><i class="d2-dot" style="background:${PALETTE.convert};"></i>Giờ quy đổi</span>
                    <span><i class="d2-dot" style="background:${PALETTE.nckh};"></i>NCKH</span>
                    <span><i class="d2-dot" style="background:${PALETTE.nctt};"></i>NCTT (ngày)</span>
                    <span><i class="d2-dot" style="background:${PALETTE.dgtg};"></i>DG/TG (lần)</span>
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
                                    ${wDirect > 0 ? `<div class="d3-stack-seg" style="width:${wDirect.toFixed(2)}%; background:${PALETTE.direct};"></div>` : ''}
                                    ${wConvert > 0 ? `<div class="d3-stack-seg" style="width:${wConvert.toFixed(2)}%; background:${PALETTE.convert};"></div>` : ''}
                                    ${wNckh > 0 ? `<div class="d3-stack-seg" style="width:${wNckh.toFixed(2)}%; background:${PALETTE.nckh};"></div>` : ''}
                                </div>
                                <div class="d3-subbar-grid">
                                    <div class="d3-subbar-item">
                                        <span class="d3-subbar-lbl" style="color:#065F46;">NCTT</span>
                                        <div class="d3-subbar-track">
                                            <div class="d3-subbar-fill" style="width:${wNctt.toFixed(1)}%; background:${PALETTE.nctt};"></div>
                                        </div>
                                    </div>
                                    <div class="d3-subbar-item">
                                        <span class="d3-subbar-lbl" style="color:#5B21B6;">DG/TG</span>
                                        <div class="d3-subbar-track">
                                            <div class="d3-subbar-fill" style="width:${wDgtg.toFixed(1)}%; background:${PALETTE.dgtg};"></div>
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
     * HÀNG 4: SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN (4 BƯỚC CHẠM NHANH)
     */
    function renderRow4WorkflowHTML(m, esc) {
        const sc = m.schedCounts || { total: 0, approved: 0, pending: 0, draft: 0, conflicts: 0 };
        const conflictPillCls = sc.conflicts > 0 ? 'hot' : 'ok';
        const conflictPillTxt = sc.conflicts > 0 ? `${sc.conflicts} trùng` : 'An toàn';
        const pendingPillCls = sc.pending > 0 ? 'amber' : 'ok';
        const pendingPillTxt = sc.pending > 0 ? `${sc.pending} chờ ký` : 'Đã xong';

        return `
            <div class="d2-card">
                <div class="d2-card-head">
                    <div class="d2-card-title">
                        <span class="d4-title-ico">${getKpiIconSVG('workflow')}</span>
                        SƠ ĐỒ QUY TRÌNH ĐIỀU HÀNH KHÉP KÍN
                    </div>
                    <span style="font-size:11px; color:#64748B; font-weight:600;">Chạm từng bước để mở nhanh phân hệ</span>
                </div>
                <div class="d2-flow-grid">
                    <button type="button" class="d2-step s-teal" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('list'); else if(typeof setSchedView==='function') setSchedView('list');">
                        <span class="d2-step-num">1</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Soạn Lịch giảng</div>
                            <div class="d2-step-sub">Dàn lịch tự động QĐ 3305</div>
                        </div>
                        <span class="d2-step-pill">${esc(String(sc.total))} lịch</span>
                    </button>
                    <div class="d2-flow-arrow" aria-hidden="true">→</div>
                    <button type="button" class="d2-step ${sc.conflicts > 0 ? 's-warn' : 's-teal'}" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('week'); else if(typeof setSchedView==='function') setSchedView('week');">
                        <span class="d2-step-num">2</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Quét trùng</div>
                            <div class="d2-step-sub">Đối chiếu 2 cơ sở &amp; NCTT</div>
                        </div>
                        <span class="d2-step-pill ${conflictPillCls}">${esc(conflictPillTxt)}</span>
                    </button>
                    <div class="d2-flow-arrow" aria-hidden="true">→</div>
                    <button type="button" class="d2-step ${sc.pending > 0 ? 's-amber' : 's-green'}" onclick="switchTab('schedule'); if(typeof setSchedViewFromDropdown==='function') setSchedViewFromDropdown('list'); else if(typeof setSchedView==='function') setSchedView('list');">
                        <span class="d2-step-num">3</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Ký/Phê duyệt</div>
                            <div class="d2-step-sub">Trưởng Khoa duyệt Lịch giảng</div>
                        </div>
                        <span class="d2-step-pill ${pendingPillCls}">${esc(pendingPillTxt)}</span>
                    </button>
                    <div class="d2-flow-arrow" aria-hidden="true">→</div>
                    <button type="button" class="d2-step s-green" onclick="switchTab('forms')">
                        <span class="d2-step-num">4</span>
                        <div class="d2-step-info">
                            <div class="d2-step-name">Xem Biểu mẫu chuẩn</div>
                            <div class="d2-step-sub">Tổng hợp A4, Word, Excel</div>
                        </div>
                        <span class="d2-step-pill ok">4 mẫu A4</span>
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * Vẽ vòng tròn tiến độ SVG 54x54 kèm tỷ lệ % ở tâm (hỗ trợ nền tối 3D)
     */
    function renderMiniRingSVG(pct, color, isOn3D) {
        const raw = Number(pct);
        const safePct = isFinite(raw) ? Math.max(0, raw) : 0;
        const clamped = Math.min(100, safePct);
        const r = 21;
        const circ = 2 * Math.PI * r;
        const offset = circ * (1 - clamped / 100);
        const label = safePct >= 100 ? `${Math.round(safePct)}%` : `${fmtNum(safePct, 1)}%`;
        const fontSize = label.length >= 5 ? 9.5 : 10.5;
        const trackColor = isOn3D ? 'rgba(255,255,255,0.22)' : '#EFEAE0';
        const arcColor = isOn3D ? (color || '#FEF08A') : (color || PALETTE.direct);
        const txtColor = isOn3D ? '#FFFFFF' : (color || '#0F172A');
        return `
            <svg class="d2-kpi-ring" viewBox="0 0 54 54" aria-hidden="true">
                <circle cx="27" cy="27" r="${r}" fill="none" stroke="${trackColor}" stroke-width="5.6"></circle>
                <circle class="d2-kpi-ring-arc" cx="27" cy="27" r="${r}" fill="none"
                    stroke="${arcColor}" stroke-width="5.6" stroke-linecap="round"
                    stroke-dasharray="${circ.toFixed(2)}"
                    stroke-dashoffset="${offset.toFixed(2)}"
                    transform="rotate(-90 27 27)"></circle>
                <text x="27" y="30.5" text-anchor="middle" font-size="${fontSize}" font-weight="800" fill="${txtColor}">${label}</text>
            </svg>
        `;
    }

    /**
     * Tự động chuyển toàn bộ bản ghi Tự nhập giờ cá nhân sang "Đã duyệt" (Đã ghi nhận)
     * để Trưởng Khoa CHỈ phê duyệt Lịch giảng của Phó Trưởng khoa được phân quyền.
     */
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
            try {
                APP.saveState();
            } catch (err) {
                console.warn('[addon-dashboard.js v3.3] Không lưu được trạng thái tự ghi nhận:', err);
            } finally {
                isAutoApprovingLogs = false;
            }
        }
        return changed;
    }

    /**
     * Cập nhật bảng Tự nhập giờ cá nhân: hiển thị "Đã ghi nhận" & ẩn nút phê duyệt cũ
     */
    function patchLogsNoApprovalUI() {
        const tbody = document.getElementById('logs-table-body');
        if (!tbody) return;

        tbody.querySelectorAll('tr').forEach(tr => {
            // Đổi nhãn trạng thái "Chờ duyệt" / "Đã duyệt" sang "Đã ghi nhận"
            tr.querySelectorAll('.badge').forEach(b => {
                const txt = (b.textContent || '').trim();
                if (/^(chờ duyệt|đã duyệt)$/i.test(txt)) {
                    b.textContent = 'Đã ghi nhận';
                    b.className = 'badge badge-green';
                    b.style.cursor = 'default';
                    b.removeAttribute('onclick');
                }
            });

            // Ẩn nút duyệt giờ tự nhập (giữ nguyên nút Sửa và Xóa)
            tr.querySelectorAll('button').forEach(btn => {
                const oc = btn.getAttribute('onclick') || '';
                const tt = btn.getAttribute('title') || '';
                if (/toggleLogStatus|quickApproveLog/i.test(oc) || /phê duyệt|duyệt nhanh|chuyển trạng thái/i.test(tt)) {
                    btn.style.display = 'none';
                }
            });
        });
    }

    /**
     * Ẩn các dòng phê duyệt giờ tự nhập trên Chuông thông báo 🔔
     * (giữ nguyên hoàn toàn Lịch giảng trình ký, cảnh báo trùng & Yêu cầu Quên mật khẩu)
     */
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

            // Ẩn các mục duyệt giờ tự nhập cá nhân
            listEl.querySelectorAll('.notif-item').forEach(item => {
                if (item.closest('.auth-reset-notif-node')) return;
                const oc = item.getAttribute('onclick') || '';
                const inner = item.innerHTML || '';
                const txt = item.textContent || '';
                if (isPersonalLogText(oc) || isPersonalLogText(inner) || isPersonalLogText(txt)) {
                    item.style.display = 'none';
                }
            });

            // Ẩn tiêu đề nhóm duyệt giờ tự nhập cá nhân
            listEl.querySelectorAll('.notif-group-hdr').forEach(hdr => {
                if (hdr.closest('.auth-reset-notif-node')) return;
                if (isPersonalLogText(hdr.textContent || '')) {
                    hdr.style.display = 'none';
                }
            });

            // Tính lại số thông báo thực tế đang hiển thị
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

            const emptyNode = listEl.querySelector('.notif-empty');
            if (total === 0) {
                if (!emptyNode) {
                    const div = document.createElement('div');
                    div.className = 'notif-empty';
                    div.textContent = 'Không có thông báo mới. Giờ tự nhập cá nhân đã được tự động ghi nhận.';
                    listEl.appendChild(div);
                }
            } else if (emptyNode) {
                emptyNode.remove();
            }
        } finally {
            isPatchingBell = false;
        }
    }

    // =========================================================================
    // 6. TÍNH TOÁN SỐ LIỆU THẬT TỪ KHOA_APP & SỐ LIỆU MẪU MINH HỌA
    // =========================================================================
    /**
     * Đọc định mức tham chiếu từ khung #ov-progress-list gốc của index.html (nếu có)
     */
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

    /**
     * Lấy định mức năm của từng giảng viên (tương thích mọi cấu trúc field của index.html)
     */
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

        const pickNum = (vals, fallback) => {
            for (let i = 0; i < vals.length; i++) {
                const n = Number(vals[i]);
                if (isFinite(n) && n > 0) return n;
            }
            return fallback;
        };

        const gdDef = Math.round((isGvc ? 290 : 270) * ratio * 10) / 10;
        const nckhDef = Math.round((isGvc ? 290 : 200) * ratio * 10) / 10;
        const ncttDef = isGvc ? 12 : 15;
        const dgtgDef = isHead ? 2 : 3;

        const gd = pickNum([gv && gv.directQuota, gv && gv.quotaGD, gv && gv.quotaTeaching, gv && gv.gdQuota, qObj.gd, qObj.direct, qObj.teaching], gdDef);
        const nckh = pickNum([gv && gv.nckhQuota, gv && gv.quotaNCKH, qObj.nckh], nckhDef);
        const nctt = pickNum([gv && gv.ncttQuota, gv && gv.quotaNCTT, qObj.nctt], ncttDef);
        const dgPart = Number(gv && (gv.dgQuota !== undefined ? gv.dgQuota : qObj.dg));
        const tgPart = Number(gv && (gv.tgQuota !== undefined ? gv.tgQuota : qObj.tg));
        const dgtgSum = (isFinite(dgPart) ? dgPart : 0) + (isFinite(tgPart) ? tgPart : 0);
        const dgtg = pickNum([gv && gv.dgtgQuota, gv && gv.quotaDGTG, dgtgSum > 0 ? dgtgSum : 0, qObj.dgtg], dgtgDef);

        return { gd, nckh, nctt, dgtg };
    }

    /**
     * Tổng hợp toàn bộ số liệu thật từ state của KHOA_APP
     * - Trưởng Khoa (GV01): tổng hợp Toàn Khoa (13 GV cơ hữu)
     * - Giảng viên thường / Phó Trưởng khoa: chỉ tổng hợp số liệu cá nhân của chính mình
     */
    function computeRealMetrics(APP) {
        const st = APP.getState() || {};
        const curUser = APP.getCurrentUser();
        const isHeadScope = isHeadOverviewScope(APP, curUser);
        const allLecturers = Array.isArray(st.lecturers) ? st.lecturers : [];
        const coreLecturers = allLecturers.filter(l => l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        const coreIds = new Set(coreLecturers.map(l => l.id));
        const scopedLecturers = isHeadScope
            ? coreLecturers
            : (curUser ? [curUser] : []);
        const scopedIds = new Set(scopedLecturers.map(l => l.id));

        const pureNameToGv = {};
        coreLecturers.forEach(l => {
            const p = extractPureName(l.name);
            if (p) pureNameToGv[p] = l;
        });

        const staffMap = {};
        coreLecturers.forEach(l => {
            staffMap[l.id] = {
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

        let directHours = 0;
        let directSessions = 0;
        let convertHours = 0;
        let examHours = 0;
        let otherConvertHours = 0;
        let nckhHours = 0;
        let nckhCount = 0;
        let ncttDays = 0;
        let ncttTrips = 0;
        let dgCount = 0;
        let tgCount = 0;

        const todayISO = (typeof APP.formatDateLocalISO === 'function')
            ? APP.formatDateLocalISO(new Date())
            : new Date().toISOString().slice(0, 10);

        const schedCounts = { total: 0, approved: 0, pending: 0, draft: 0, conflicts: 0 };
        const khoaSchedCounts = { total: 0, approved: 0, pending: 0, draft: 0 };
        const allWeekEntries = [];
        const curPure = curUser ? extractPureName(curUser.name) : '';
        const allSchedules = Array.isArray(st.schedules) ? st.schedules : [];

        allSchedules.forEach(sc => {
            if (!sc) return;
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            const displayHp = getDisplayHpCode(sc);
            const hpMeta = getHpBadgeMeta(displayHp);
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
            const relevantToScope = isHeadScope || hasMySession;

            if (relevantToScope) {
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

                // Thanh thống kê chi tiết 13 GV: tuân theo bộ lọc Tất cả / Đã duyệt riêng cho Lịch giảng
                if (gv && staffMap[gv.id] && (staffScopeMode === 'all' || isApproved)) {
                    staffMap[gv.id].direct += hrs;
                }

                // KPI & Biểu đồ tháng: chỉ cộng giờ giảng trực tiếp từ lịch Đã duyệt (chuẩn nghiệp vụ)
                if (inScope && isApproved && hrs > 0) {
                    directHours += hrs;
                    directSessions++;
                    if (mIdx >= 0 && mIdx < 12) monthly.direct[mIdx] += hrs;
                }

                // Thu thập toàn bộ buổi giảng toàn Khoa cho khung "THEO DÕI LỊCH GIẢNG CỦA KHOA"
                if (s.date && /^\d{4}-\d{2}-\d{2}/.test(String(s.date))) {
                    let hasConflict = false;
                    let conflictText = '';
                    if (typeof APP.checkLecturerConflicts === 'function' && s.lecturer) {
                        try {
                            const cs = APP.checkLecturerConflicts(s.lecturer, s.date, s.session, sc.campus, sc.id, sIdx) || [];
                            const red = cs.find(x => x && x.level === 'red');
                            if (red) {
                                hasConflict = true;
                                conflictText = red.text || 'Trùng buổi';
                            }
                        } catch (e) {}
                    }
                    const gvDisp = gv ? formatDisplayLecturer(gv, false) : (s.lecturer || '—');
                    allWeekEntries.push({
                        schedId: sc.id || '',
                        date: String(s.date).slice(0, 10),
                        session: s.session === 'C' ? 'C' : 'S',
                        displayHp,
                        hpMeta,
                        shortCls,
                        fullClassName: sc.className || shortCls,
                        campusTag: cTag,
                        room: sc.room || '',
                        hours: hrs,
                        shortLesson: formatShortLessonTitle(s.content, sessions, sIdx),
                        fullLesson: formatFullLessonTitle(s.content, sessions, sIdx),
                        gvDisplay: gvDisp,
                        status: sc.status || 'Nháp',
                        isMine: !!(curPure && gv && extractPureName(gv.name) === curPure),
                        hasConflict,
                        conflictText
                    });
                }
            });
        });
        // Xác định tuần mặc định hiển thị theo đúng phạm vi (Trưởng Khoa: cả Khoa | Cá nhân: chỉ lịch cá nhân)
        const scopeWeekEntries = isHeadScope ? allWeekEntries : allWeekEntries.filter(e => e.isMine);
        const todayMon = getMondayISO(todayISO);
        const todaySun = addDaysISO(todayMon, 6);
        let dashDefaultWeekISO = todayMon;
        if (!scopeWeekEntries.some(e => e.date >= todayMon && e.date <= todaySun)) {
            const futureDates = scopeWeekEntries.map(e => e.date).filter(d => d >= todayISO).sort();
            if (futureDates.length) {
                dashDefaultWeekISO = getMondayISO(futureDates[0]);
            } else {
                const allDates = scopeWeekEntries.map(e => e.date).sort();
                if (allDates.length) dashDefaultWeekISO = getMondayISO(allDates[allDates.length - 1]);
            }
        }

        // Cộng dồn toàn bộ giờ tự nhập cá nhân (tự động ghi nhận ngay, không cần chờ duyệt)
        const allLogs = Array.isArray(st.logs) ? st.logs : [];
        allLogs.forEach(lg => {
            if (!lg || !coreIds.has(lg.gvId)) return;
            const grp = String(lg.group || '');
            const mIdx = getMonthFromISO(lg.date || lg.fromDate);
            const inScope = scopedIds.has(lg.gvId);

            if (EXAM_GROUPS.has(grp)) {
                const h = getLogHours(lg);
                if (staffMap[lg.gvId]) staffMap[lg.gvId].convert += h;
                if (inScope) {
                    convertHours += h;
                    examHours += h;
                    if (mIdx >= 0 && mIdx < 12) monthly.convert[mIdx] += h;
                }
            } else if (OTHER_CONVERT_GROUPS.has(grp)) {
                const h = getLogHours(lg);
                if (staffMap[lg.gvId]) staffMap[lg.gvId].convert += h;
                if (inScope) {
                    convertHours += h;
                    otherConvertHours += h;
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
                    if (mIdx >= 0 && mIdx < 12) monthly.nctt[mIdx] += d;
                }
            } else if (grp === 'Dự giờ' || grp === 'Thao giảng') {
                if (staffMap[lg.gvId]) staffMap[lg.gvId].dgtg += 1;
                if (inScope) {
                    if (grp === 'Dự giờ') dgCount++;
                    else tgCount++;
                    if (mIdx >= 0 && mIdx < 12) monthly.dgtg[mIdx] += 1;
                }
            }
        });

        // Tính định mức (kết hợp field giảng viên & DOM gốc để khớp 100% số liệu Khoa)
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

        const dgtgCount = dgCount + tgCount;
        const totalTeaching = Math.round((directHours + convertHours) * 10) / 10;
        const pctGD = directQuota > 0 ? Math.round((totalTeaching / directQuota) * 1000) / 10 : 0;
        const pctNCKH = nckhQuota > 0 ? Math.round((nckhHours / nckhQuota) * 1000) / 10 : 0;
        const pctNCTT = ncttQuota > 0 ? Math.round((ncttDays / ncttQuota) * 1000) / 10 : 0;
        const pctDGTG = dgtgQuota > 0 ? Math.round((dgtgCount / dgtgQuota) * 1000) / 10 : 0;
        const avgPct = Math.round(((Math.min(100, pctGD) + Math.min(100, pctNCKH) + Math.min(100, pctNCTT) + Math.min(100, pctDGTG)) / 4) * 10) / 10;

        const progress4 = [
            { label: 'Giờ chuẩn Giảng dạy (Đứng lớp + Quy đổi)', done: totalTeaching, quota: directQuota, pct: pctGD, unit: 'giờ', color: PALETTE.direct, targetForm: 'giogiang' },
            { label: 'Nghiên cứu khoa học (QĐ 988)', done: Math.round(nckhHours * 10) / 10, quota: nckhQuota, pct: pctNCKH, unit: 'giờ', color: PALETTE.nckh, targetForm: 'nckh' },
            { label: 'Nghiên cứu thực tế (NCTT)', done: Math.round(ncttDays * 10) / 10, quota: ncttQuota, pct: pctNCTT, unit: 'ngày', color: PALETTE.nctt, targetForm: 'nctt' },
            { label: 'Dự giờ & Thao giảng', done: dgtgCount, quota: dgtgQuota, pct: pctDGTG, unit: 'lần', color: PALETTE.dgtg, targetForm: 'thaogiang' }
        ];

        const staffRows = Object.values(staffMap).map(r => ({
            ...r,
            direct: Math.round(r.direct * 10) / 10,
            convert: Math.round(r.convert * 10) / 10,
            nckh: Math.round(r.nckh * 10) / 10,
            total: Math.round((r.direct + r.convert + r.nckh) * 10) / 10
        }));

        if (staffSortMode === 'total') {
            staffRows.sort((a, b) => (b.total - a.total) || a.id.localeCompare(b.id));
        } else {
            staffRows.sort((a, b) => a.id.localeCompare(b.id));
        }

        const personalRows = [
            { label: 'Giờ đứng lớp (Lịch đã duyệt)', value: Math.round(directHours * 10) / 10, quota: directQuota, unit: 'h', color: PALETTE.direct },
            { label: 'Giờ quy đổi (Chấm thi & Khác)', value: Math.round(convertHours * 10) / 10, quota: Math.max(20, Math.round(directQuota * 0.25)), unit: 'h', color: PALETTE.convert },
            { label: 'Nghiên cứu khoa học (NCKH)', value: Math.round(nckhHours * 10) / 10, quota: nckhQuota, unit: 'h', color: PALETTE.nckh },
            { label: 'Nghiên cứu thực tế (NCTT)', value: ncttDays, quota: ncttQuota, unit: ' ngày', color: PALETTE.nctt },
            { label: 'Dự giờ & Thao giảng', value: dgtgCount, quota: dgtgQuota, unit: ' lần', color: PALETTE.dgtg }
        ];

        return {
            isHeadScope,
            todayISO,
            dashDefaultWeekISO,
            allWeekEntries,
            khoaSchedCounts,
            directHours: Math.round(directHours * 10) / 10,
            convertHours: Math.round(convertHours * 10) / 10,
            examHours: Math.round(examHours * 10) / 10,
            otherConvertHours: Math.round(otherConvertHours * 10) / 10,
            directSessions,
            directQuota: Math.round(directQuota),
            nckhHours: Math.round(nckhHours * 10) / 10,
            nckhQuota: Math.round(nckhQuota),
            nckhCount,
            ncttDays,
            ncttQuota: Math.round(ncttQuota),
            ncttTrips,
            dgtgCount,
            dgCount,
            tgCount,
            dgtgQuota: Math.round(dgtgQuota),
            avgPct,
            progress4,
            monthly,
            schedCounts,
            pendingSchedulesCount: schedCounts.pending,
            staffRows,
            personalRows
        };
    }

    /**
     * Dữ liệu mẫu minh họa khi bấm "👁️ Xem thử mẫu" (không ghi đè Google Sheets)
     */
    function buildDemoMetrics(isHeadScope, curUser) {
        const APP = window.KHOA_APP;
        const st = (APP && typeof APP.getState === 'function') ? APP.getState() : null;
        const core = (st && Array.isArray(st.lecturers))
            ? st.lecturers.filter(l => l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')))
            : [];

        const sampleData = [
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

        const staffRows = sampleData.map((s, idx) => {
            const gv = core[idx];
            const id = gv ? gv.id : `GV${String(idx + 1).padStart(2, '0')}`;
            const name = gv ? formatDisplayLecturer(gv, true) : `Giảng viên ${String(idx + 1).padStart(2, '0')}${idx === 0 ? ' (Trưởng khoa)' : ''}`;
            return {
                id,
                name,
                direct: s.d,
                convert: s.c,
                nckh: s.n,
                nctt: s.nt,
                dgtg: s.dg,
                total: s.d + s.c + s.n
            };
        });

        if (staffSortMode === 'total') {
            staffRows.sort((a, b) => (b.total - a.total) || a.id.localeCompare(b.id));
        } else {
            staffRows.sort((a, b) => a.id.localeCompare(b.id));
        }

        const scale = isHeadScope ? 1 : (1 / 12);
        const directHours = isHeadScope ? 980 : 88;
        const convertHours = isHeadScope ? 180 : 16;
        const examHours = isHeadScope ? 124 : 12;
        const otherConvertHours = isHeadScope ? 56 : 4;
        const directQuota = isHeadScope ? 2150 : 270;
        const nckhHours = isHeadScope ? 535 : 54;
        const nckhQuota = isHeadScope ? 1220 : 200;
        const ncttDays = isHeadScope ? 90 : 8;
        const ncttQuota = isHeadScope ? 168 : 15;
        const dgCount = isHeadScope ? 12 : 1;
        const tgCount = isHeadScope ? 6 : 1;
        const dgtgCount = dgCount + tgCount;
        const dgtgQuota = isHeadScope ? 35 : 3;

        const totalTeaching = directHours + convertHours;
        const pctGD = Math.round((totalTeaching / directQuota) * 1000) / 10;
        const pctNCKH = Math.round((nckhHours / nckhQuota) * 1000) / 10;
        const pctNCTT = Math.round((ncttDays / ncttQuota) * 1000) / 10;
        const pctDGTG = Math.round((dgtgCount / dgtgQuota) * 1000) / 10;
        const avgPct = Math.round(((Math.min(100, pctGD) + Math.min(100, pctNCKH) + Math.min(100, pctNCTT) + Math.min(100, pctDGTG)) / 4) * 10) / 10;

        const progress4 = [
            { label: 'Giờ chuẩn Giảng dạy (Đứng lớp + Quy đổi)', done: totalTeaching, quota: directQuota, pct: pctGD, unit: 'giờ', color: PALETTE.direct, targetForm: 'giogiang' },
            { label: 'Nghiên cứu khoa học (QĐ 988)', done: nckhHours, quota: nckhQuota, pct: pctNCKH, unit: 'giờ', color: PALETTE.nckh, targetForm: 'nckh' },
            { label: 'Nghiên cứu thực tế (NCTT)', done: ncttDays, quota: ncttQuota, pct: pctNCTT, unit: 'ngày', color: PALETTE.nctt, targetForm: 'nctt' },
            { label: 'Dự giờ & Thao giảng', done: dgtgCount, quota: dgtgQuota, pct: pctDGTG, unit: 'lần', color: PALETTE.dgtg, targetForm: 'thaogiang' }
        ];

        const baseMonthly = {
            direct:  [48, 72, 92, 68, 76, 102, 54, 80, 96, 84, 98, 110],
            nckh:    [28, 36, 44, 34, 42, 54, 32, 46, 52, 48, 60, 59],
            convert: [16, 22, 24, 18, 22, 32, 10, 14, 12, 6,  2,  2],
            nctt:    [8,  10, 12, 6,  10, 14, 4,  8,  6,  8,  4,  0],
            dgtg:    [2,  3,  2,  1,  2,  3,  1,  1,  2,  1,  0,  0]
        };
        const monthly = {
            direct: baseMonthly.direct.map(v => Math.round(v * scale * 10) / 10),
            nckh: baseMonthly.nckh.map(v => Math.round(v * scale * 10) / 10),
            convert: baseMonthly.convert.map(v => Math.round(v * scale * 10) / 10),
            nctt: baseMonthly.nctt.map(v => isHeadScope ? v : (v >= 8 ? 2 : (v >= 4 ? 1 : 0))),
            dgtg: baseMonthly.dgtg.map(v => isHeadScope ? v : (v >= 3 ? 1 : 0))
        };

        const rawGv = idx => (staffRows[idx] ? staffRows[idx].name.replace(/\s*\(Trưởng khoa\)/i, '') : `GV ${String(idx + 1).padStart(2, '0')}`);
        const makeDemoEntry = (date, session, hp, cls, les, fullLes, campus, hrs, gvIdx, status, mine) => ({
            schedId: '',
            date,
            session,
            displayHp: hp,
            hpMeta: getHpBadgeMeta(hp),
            shortCls: cls,
            fullClassName: cls,
            campusTag: campus,
            room: campus === '112 TBH' ? 'GĐ 1B' : 'GĐ 2A',
            hours: hrs,
            shortLesson: les,
            fullLesson: fullLes,
            gvDisplay: rawGv(gvIdx),
            status,
            isMine: !!mine,
            hasConflict: false,
            conflictText: ''
        });

        const allWeekEntries = [
            // Tuần 1 (04/01 – 08/01/2027)
            makeDemoEntry('2027-01-04', 'S', 'B.I', 'Lớp TCLLCT-K7A', 'Bài 1', 'Bài 1: Đảng Cộng sản Việt Nam ra đời (1930)', '58 LTT', 4, 0, 'Đã duyệt', true),
            makeDemoEntry('2027-01-04', 'C', 'B.II', 'Lớp TCLLCT-K6A', 'Bài 1', 'Bài 1: Phát triển kinh tế thị trường định hướng XHCN', '112 TBH', 4, 1, 'Đã duyệt', false),
            makeDemoEntry('2027-01-05', 'S', 'C.I', 'Lớp TCLLCT-K6A', 'Bài 1', 'Bài 1: Tổ chức cơ sở đảng trong giai đoạn mới', '112 TBH', 4, 2, 'Đã duyệt', false),
            makeDemoEntry('2027-01-05', 'S', 'B.II', 'Lớp TCLLCT-K6B', 'Bài 2', 'Bài 2: Đẩy mạnh công nghiệp hóa, hiện đại hóa', '58 LTT', 4, 3, 'Chờ duyệt', false),
            makeDemoEntry('2027-01-05', 'C', 'C.I', 'Lớp TCLLCT-K6A', 'Bài 1 (tt)', 'Bài 1: Tổ chức cơ sở đảng trong giai đoạn mới (tiếp theo)', '112 TBH', 4, 2, 'Đã duyệt', false),
            makeDemoEntry('2027-01-06', 'S', 'C.III', 'Lớp TCLLCT-K7B', 'Bài 3', 'Bài 3: MTTQ và các tổ chức chính trị - xã hội', '58 LTT', 4, 4, 'Đã duyệt', false),
            makeDemoEntry('2027-01-06', 'C', 'B.II', 'Lớp TCLLCT-K6B', 'Bài 5', 'Bài 5: Chính sách dân tộc, tôn giáo', '112 TBH', 4, 0, 'Đã duyệt', true),
            makeDemoEntry('2027-01-07', 'S', 'E.I', 'Lớp TCLLCT-K6A', 'Bài 2', 'Bài 2: Thực tiễn phát triển KT-XH tỉnh Gia Lai', '112 TBH', 4, 5, 'Đã duyệt', false),
            makeDemoEntry('2027-01-07', 'C', 'PDF', 'Lớp TCLLCT-K5B', 'Bài 4', 'Bài 4: Công tác tư tưởng của Đảng ở cơ sở', '58 LTT', 4, 6, 'Đã duyệt', false),
            makeDemoEntry('2027-01-08', 'S', 'C.I', 'Lớp TCLLCT-K6B', 'Bài 3', 'Bài 3: Công tác kiểm tra, giám sát và kỷ luật Đảng', '112 TBH', 4, 7, 'Chờ duyệt', false),
            // Tuần 2 (11/01 – 15/01/2027)
            makeDemoEntry('2027-01-11', 'S', 'B.II', 'Lớp TCLLCT-K6A', 'Bài 3', 'Bài 3: Đường lối phát triển kinh tế - xã hội', '112 TBH', 4, 3, 'Đã duyệt', false),
            makeDemoEntry('2027-01-12', 'C', 'B.I', 'Lớp TCLLCT-K7A', 'Bài 2', 'Bài 2: Cách mạng Tháng Tám năm 1945', '58 LTT', 4, 0, 'Đã duyệt', true),
            makeDemoEntry('2027-01-13', 'S', 'C.I', 'Lớp TCLLCT-K6A', 'Bài 4', 'Bài 4: Công tác tư tưởng của Đảng ở cơ sở', '112 TBH', 4, 4, 'Đã duyệt', false),
            makeDemoEntry('2027-01-14', 'S', 'C.III', 'Lớp TCLLCT-K6B', 'Bài 6', 'Bài 6: Công tác vận động quần chúng ở cơ sở', '58 LTT', 4, 5, 'Nháp', false),
            makeDemoEntry('2027-01-15', 'S', 'E.I', 'Lớp TCLLCT-K7B', 'Thi HP', 'Thi hết học phần E.I', '112 TBH', 4, 8, 'Đã duyệt', false)
        ];

        const personalRows = [
            { label: 'Giờ đứng lớp (Lịch đã duyệt)', value: directHours, quota: directQuota, unit: 'h', color: PALETTE.direct },
            { label: 'Giờ quy đổi (Chấm thi & Khác)', value: convertHours, quota: 68, unit: 'h', color: PALETTE.convert },
            { label: 'Nghiên cứu khoa học (NCKH)', value: nckhHours, quota: nckhQuota, unit: 'h', color: PALETTE.nckh },
            { label: 'Nghiên cứu thực tế (NCTT)', value: ncttDays, quota: ncttQuota, unit: ' ngày', color: PALETTE.nctt },
            { label: 'Dự giờ & Thao giảng', value: dgtgCount, quota: dgtgQuota, unit: ' lần', color: PALETTE.dgtg }
        ];

        const khoaSchedCounts = { total: 9, approved: 6, pending: 2, draft: 1 };

        return {
            isHeadScope,
            todayISO: '2027-01-05',
            dashDefaultWeekISO: '2027-01-04',
            allWeekEntries,
            khoaSchedCounts,
            directHours,
            convertHours,
            examHours,
            otherConvertHours,
            directSessions: isHeadScope ? 128 : 22,
            directQuota,
            nckhHours,
            nckhQuota,
            nckhCount: isHeadScope ? 14 : 3,
            ncttDays,
            ncttQuota,
            ncttTrips: isHeadScope ? 11 : 2,
            dgtgCount,
            dgCount,
            tgCount,
            dgtgQuota,
            avgPct,
            progress4,
            monthly,
            schedCounts: { total: isHeadScope ? 9 : 4, approved: isHeadScope ? 6 : 3, pending: isHeadScope ? 2 : 1, draft: isHeadScope ? 1 : 0, conflicts: 0 },
            pendingSchedulesCount: isHeadScope ? 2 : 1,
            staffRows,
            personalRows
        };
    }

    // =========================================================================
    // 7. KẾT NỐI TƯƠNG TÁC (TOOLTIP & ĐIỀU HƯỚNG TUẦN LỊCH GIẢNG)
    // =========================================================================
    function dashShiftWeek(deltaDays) {
        const APP = window.KHOA_APP;
        const curUser = APP ? APP.getCurrentUser() : null;
        const isHeadScope = isHeadOverviewScope(APP, curUser);
        const m = isDemoMode ? buildDemoMetrics(isHeadScope, curUser) : computeRealMetrics(APP);
        const base = ensureDashWeekMonday(m);
        dashWeekMondayISO = addDaysISO(base, Number(deltaDays) || 0);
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
        if (schedId && typeof window.selectSchedule === 'function') {
            window.selectSchedule(schedId);
        }
        if (typeof window.switchTab === 'function') {
            window.switchTab('schedule');
        }
        if (schedId && typeof window.setSchedViewFromDropdown === 'function') {
            window.setSchedViewFromDropdown('list');
        }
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
    }

    // =========================================================================
    // 8. VẼ TOÀN BỘ DASHBOARD (TÁCH BỐ CỤC TỐI ƯU CHO TRƯỞNG KHOA & 12 GIẢNG VIÊN)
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

            // Trưởng Khoa: giữ cột phải hiển thị trọn 13 GV cơ hữu.
            // 12 Giảng viên: đưa "XU HƯỚNG GIỜ CHUẨN THEO THÁNG" nằm bên phải "TIẾN ĐỘ 4 ĐẦU VIỆC (QĐ988)".
            const bodyLayoutHTML = m.isHeadScope
                ? `
                    <div class="d4-main-grid">
                        <div class="d4-left-col">
                            ${renderWeeklyMonitorCardHTML(m, esc)}
                            ${renderProgress4CardHTML(m, esc)}
                            ${renderMonthlyTrendCardHTML(m, esc)}
                        </div>
                        <div class="d4-right-col">
                            ${renderRankingCardHTML(m, esc)}
                        </div>
                    </div>
                `
                : `
                    <div class="d5-personal-stack">
                        ${renderWeeklyMonitorCardHTML(m, esc)}
                        <div class="d5-pair-grid">
                            ${renderProgress4CardHTML(m, esc)}
                            ${renderMonthlyTrendCardHTML(m, esc)}
                        </div>
                        ${renderRankingCardHTML(m, esc)}
                    </div>
                `;

            root.innerHTML = `
                ${renderRow1HTML(m, esc)}
                ${bodyLayoutHTML}
                ${renderRow4WorkflowHTML(m, esc)}
            `;

            bindInteractions();
            const tabOv = document.getElementById('tab-overview');
            if (tabOv) tabOv.classList.add('dash-ready');
        } catch (err) {
            const tabOv = document.getElementById('tab-overview');
            if (tabOv) tabOv.classList.remove('dash-ready');
            console.warn('[addon-dashboard.js v3.8] Lỗi hiển thị:', err);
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
        dashWeekMondayISO = '';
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
            dashShiftWeek,
            dashJumpWeek,
            dashOpenScheduleFromWeek,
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
        try {
            if (autoApproveAllPersonalLogs(APP, true)) {
                if (typeof window.renderAll === 'function') window.renderAll();
            }
            patchLogsNoApprovalUI();
            patchHeadNotifNoPersonalLogs();
        } catch (err) {
            console.warn('[addon-dashboard.js v3.3] Lỗi đồng bộ log cũ:', err);
        }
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
        console.error('[addon-dashboard.js v3.8] Lỗi khởi tạo:', err);
    }
})();