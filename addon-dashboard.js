/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG TỔNG QUAN TRỰC QUAN — DASHBOARD 2027 (addon-dashboard.js — v1.0)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Cách tích hợp lên GitHub Pages (chạy song song với 3 gói mở rộng sẵn có):
 *   1. Tải tệp "addon-dashboard.js" lên kho GitHub (cùng thư mục với index.html).
 *   2. Thêm 1 dòng ở cuối index.html (ngay trước thẻ </body>):
 *        <script src="addon-dashboard.js?v=1"></script>
 *
 * Đặc điểm nổi bật:
 *  - Đồ họa SVG thuần 100% (siêu nhẹ, không phụ thuộc thư viện mạng ngoài).
 *  - Bảo toàn nguyên vẹn ID & logic gốc của index.html (#kpi-*, #ov-progress-list,
 *    #ov-upcoming-body).
 *  - Sơ đồ quy trình điều hành 4 bước tương tác có bộ đếm trực tiếp.
 *  - 4 Vòng tròn tiến độ QĐ 988 (bấm mở thẳng Biểu mẫu A4 tương ứng).
 *  - Biểu đồ Vành khuyên (Donut) cơ cấu giờ chuẩn & hoạt động.
 *  - Biểu đồ Cột nhóm 12 tháng (Cả năm / Quý hiện tại) + Tooltip nổi.
 *  - Sơ đồ Kho Lịch giảng, so sánh 2 Cơ sở (58 LTT ↔ 112 TBH) & phân bổ Học phần.
 *  - Phân vai bảo mật: Trưởng khoa/GV13 xem biểu đồ xếp chồng 13 GV cơ hữu;
 *    Giảng viên cá nhân chỉ xem biểu đồ Học phần & Hạng mục của chính mình.
 *  - Tích hợp nút "👁️ Xem thử mẫu" (tạm hiển thị trong bộ nhớ để báo cáo Sếp,
 *    TUYỆT ĐỐI không ghi vào state hay Google Sheets).
 * =========================================================================
 */
(function () {
    'use strict';

    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);
    const EXAM_GROUPS = new Set(['Chấm thi', 'Chấm Thu hoạch', 'Chấm thi TN', 'Chấm KLTN']);
    const OTHER_CONVERT_GROUPS = new Set([
        'Ra đề thi', 'Coi/Giám sát thi', 'Hướng dẫn NCTT',
        'Hướng dẫn KL', 'UVHĐ chấm TN', 'UVHĐ chấm KL', 'Chủ nhiệm Lớp'
    ]);

    const HP_COLORS = {
        'B.I': { label: 'B.I — Lịch sử Đảng', color: '#2563EB', bg: '#EFF6FF' },
        'B.II': { label: 'B.II — Đường lối', color: '#059669', bg: '#ECFDF5' },
        'C.I': { label: 'C.I — Xây dựng Đảng', color: '#8B1A1A', bg: '#FEF2F2' },
        'C.III': { label: 'C.III — MTTQ & CT-XH', color: '#7C3AED', bg: '#F5F3FF' },
        'E.I': { label: 'E.I — Thực tiễn ĐP', color: '#D97706', bg: '#FFFBEB' },
        'CT_CU': { label: 'Lịch Giảng CT cũ', color: '#6D28D9', bg: '#FAF5FF' }
    };

    const FORM_TARGETS = ['giogiang', 'nckh', 'nctt', 'thaogiang'];

    // Trạng thái hiển thị cục bộ của Dashboard (không lưu vào Google Sheets)
    let isInitialized = false;
    let initAttempts = 0;
    let isRendering = false;
    let renderDebounce = null;
    let isDemoMode = false;
    let monthRangeMode = 'year'; // 'year' | 'quarter'
    let staffSortMode = 'total'; // 'total' | 'id'
    let staffFilterMode = 'all'; // 'all' | 'approved'
    let tooltipEl = null;

    // =========================================================================
    // 1. NẠP CSS CHO TOÀN BỘ DASHBOARD TRỰC QUAN (MÁY TÍNH & ĐIỆN THOẠI)
    // =========================================================================
    function injectDashStyles() {
        if (document.getElementById('addon-dashboard-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-dashboard-css';
        style.textContent = `
            /* Nâng cấp dải 4 ô KPI gốc thành 4 thẻ nổi hiện đại */
            #tab-overview .kpi-strip {
                background: transparent !important;
                border: none !important;
                overflow: visible !important;
                gap: 12px !important;
                margin-bottom: 14px !important;
            }
            #tab-overview .kpi-cell {
                position: relative;
                background: #FFFFFF !important;
                border: 1px solid #E2E8F0 !important;
                border-radius: 12px !important;
                padding: 14px 16px 13px !important;
                box-shadow: 0 3px 12px rgba(15, 23, 42, 0.05);
                overflow: hidden;
                transition: transform 0.16s ease, box-shadow 0.16s ease;
            }
            #tab-overview .kpi-cell:hover {
                transform: translateY(-2px);
                box-shadow: 0 8px 20px rgba(15, 23, 42, 0.09);
            }
            #tab-overview .kpi-cell:nth-child(1) { border-top: 3.5px solid #8B1A1A !important; }
            #tab-overview .kpi-cell:nth-child(2) { border-top: 3.5px solid #D97706 !important; }
            #tab-overview .kpi-cell:nth-child(3) { border-top: 3.5px solid #2563EB !important; }
            #tab-overview .kpi-cell:nth-child(4) { border-top: 3.5px solid #059669 !important; }

            #tab-overview .kpi-cell::after {
                position: absolute;
                top: 12px;
                right: 12px;
                width: 34px;
                height: 34px;
                border-radius: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
            }
            #tab-overview .kpi-cell:nth-child(1)::after { content: "⏱️"; background: #FEF2F2; }
            #tab-overview .kpi-cell:nth-child(2)::after { content: "⏳"; background: #FFFBEB; }
            #tab-overview .kpi-cell:nth-child(3)::after { content: "📅"; background: #EFF6FF; }
            #tab-overview .kpi-cell:nth-child(4)::after { content: "📝"; background: #ECFDF5; }

            #tab-overview .kpi-label {
                padding-right: 40px;
                font-size: 10.5px;
                color: #64748B;
            }
            #tab-overview .kpi-value {
                font-size: 26px;
                letter-spacing: -0.3px;
            }

            /* Dải cảnh báo khi đang bật chế độ Xem thử số liệu mẫu */
            .dash-demo-banner {
                display: none;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding: 9px 14px;
                margin-bottom: 14px;
                border-radius: 10px;
                background: #FFFBEB;
                border: 1.5px solid #F59E0B;
                color: #92400E;
                font-size: 12.5px;
            }
            .dash-demo-banner.show { display: flex; }

            /* Ẩn gọn khối .grid-2 cũ phần Progress (giữ trong DOM để đọc dữ liệu chính xác) */
            #tab-overview .dash-orig-progress-hidden {
                display: none !important;
            }
            #tab-overview .dash-orig-grid {
                display: grid !important;
                grid-template-columns: 1.45fr 1fr !important;
                gap: 14px !important;
                align-items: start;
            }

            /* Thanh Sơ đồ Quy trình 4 bước */
            .dash-flow-panel {
                background: #FFFFFF;
                border: 1px solid #E2E8F0;
                border-radius: 12px;
                padding: 13px 15px;
                margin-bottom: 14px;
                box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
            }
            .dash-flow-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 10px;
            }
            .dash-flow-title {
                font-size: 12.5px;
                font-weight: 800;
                color: #0F172A;
                letter-spacing: 0.2px;
                text-transform: uppercase;
            }
            .dash-flow-grid {
                display: grid;
                grid-template-columns: 1fr auto 1fr auto 1fr auto 1fr;
                align-items: center;
                gap: 8px;
            }
            .dash-step-card {
                position: relative;
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 10px 12px;
                border-radius: 10px;
                border: 1.5px solid #E2E8F0;
                background: #F8FAFC;
                cursor: pointer;
                text-align: left;
                transition: border-color 0.16s ease, background 0.16s ease, transform 0.16s ease;
            }
            .dash-step-card:hover {
                border-color: #8B1A1A;
                background: #FEF2F2;
                transform: translateY(-1px);
            }
            .dash-step-num {
                width: 30px;
                height: 30px;
                border-radius: 50%;
                background: #8B1A1A;
                color: #FFFFFF;
                font-size: 13px;
                font-weight: 800;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                box-shadow: 0 2px 6px rgba(139, 26, 26, 0.28);
            }
            .dash-step-card.is-warn .dash-step-num { background: #DC2626; }
            .dash-step-card.is-amber .dash-step-num { background: #D97706; }
            .dash-step-card.is-green .dash-step-num { background: #059669; }
            .dash-step-body {
                min-width: 0;
                flex: 1;
            }
            .dash-step-title {
                font-size: 12.5px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
            }
            .dash-step-sub {
                font-size: 11px;
                color: #64748B;
                margin-top: 2px;
                line-height: 1.25;
            }
            .dash-step-pill {
                display: inline-block;
                padding: 2px 7px;
                border-radius: 999px;
                font-size: 10.5px;
                font-weight: 800;
                background: #E2E8F0;
                color: #334155;
                flex-shrink: 0;
            }
            .dash-step-pill.hot {
                background: #FEE2E2;
                color: #991B1B;
                animation: dashPulse 1.8s infinite;
            }
            .dash-step-pill.amber {
                background: #FEF3C7;
                color: #92400E;
            }
            .dash-step-pill.ok {
                background: #ECFDF5;
                color: #047857;
            }
            @keyframes dashPulse {
                0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.35); }
                50% { box-shadow: 0 0 0 5px rgba(220, 38, 38, 0); }
            }
            .dash-flow-arrow {
                color: #D4AF37;
                font-size: 16px;
                font-weight: 900;
                user-select: none;
            }

            /* Lưới các Card Biểu đồ */
            .dash-row {
                display: grid;
                gap: 14px;
                margin-bottom: 14px;
                align-items: stretch;
            }
            .dash-row-1 { grid-template-columns: 1.15fr 1fr; }
            .dash-row-2 { grid-template-columns: 1.45fr 1fr; }
            .dash-row-full { grid-template-columns: 1fr; }

            .dash-card {
                background: #FFFFFF;
                border: 1px solid #E2E8F0;
                border-radius: 12px;
                box-shadow: 0 3px 12px rgba(15, 23, 42, 0.04);
                overflow: hidden;
                display: flex;
                flex-direction: column;
            }
            .dash-card-head {
                padding: 11px 15px;
                background: #F8FAFC;
                border-bottom: 1px solid #E2E8F0;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .dash-card-title {
                font-size: 13.5px;
                font-weight: 800;
                color: #0F172A;
            }
            .dash-card-sub {
                font-size: 11.5px;
                color: #64748B;
                margin-top: 1px;
            }
            .dash-card-body {
                padding: 14px 15px;
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: center;
            }

            .dash-mini-tabs {
                display: inline-flex;
                gap: 4px;
                background: #E2E8F0;
                padding: 2px;
                border-radius: 8px;
            }
            .dash-mini-tab {
                border: none;
                background: transparent;
                padding: 3px 9px;
                border-radius: 6px;
                font-size: 11px;
                font-weight: 700;
                color: #475569;
                cursor: pointer;
                transition: background 0.14s ease, color 0.14s ease;
            }
            .dash-mini-tab.active {
                background: #8B1A1A;
                color: #FFFFFF;
                box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
            }

            /* 4 Vòng tròn tiến độ QĐ 988 */
            .dash-gauges-grid {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 10px;
            }
            .dash-gauge-item {
                border: 1px solid #F1F5F9;
                background: #FAFAFC;
                border-radius: 10px;
                padding: 10px 6px 9px;
                text-align: center;
                cursor: pointer;
                transition: border-color 0.15s ease, background 0.15s ease, transform 0.15s ease;
            }
            .dash-gauge-item:hover {
                border-color: #CBD5E1;
                background: #FFFFFF;
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
            }
            .dash-gauge-svg {
                width: 88px;
                height: 88px;
                display: block;
                margin: 0 auto 6px;
            }
            .dash-gauge-arc {
                transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .dash-gauge-name {
                font-size: 11.5px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
                min-height: 29px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .dash-gauge-meta {
                font-size: 10.5px;
                color: #64748B;
                margin-top: 2px;
                line-height: 1.3;
            }
            .dash-gauge-hint {
                margin-top: 10px;
                font-size: 11px;
                color: #64748B;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding-top: 8px;
                border-top: 1px dashed #E2E8F0;
            }

            /* Biểu đồ Donut */
            .dash-donut-wrap {
                display: grid;
                grid-template-columns: 185px 1fr;
                align-items: center;
                gap: 16px;
            }
            .dash-donut-svg {
                width: 185px;
                height: 185px;
                display: block;
                margin: 0 auto;
            }
            .dash-donut-slice {
                cursor: pointer;
                transition: stroke-width 0.16s ease, opacity 0.16s ease;
            }
            .dash-donut-slice:hover,
            .dash-donut-slice.is-hl {
                stroke-width: 28;
            }
            .dash-legend-list {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .dash-legend-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 6px 9px;
                border-radius: 8px;
                background: #F8FAFC;
                border: 1px solid #F1F5F9;
                cursor: pointer;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .dash-legend-row:hover,
            .dash-legend-row.is-hl {
                background: #FEF2F2;
                border-color: #FECACA;
            }
            .dash-legend-left {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .dash-dot {
                width: 11px;
                height: 11px;
                border-radius: 3px;
                flex-shrink: 0;
            }
            .dash-legend-name {
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .dash-legend-val {
                font-size: 12px;
                font-weight: 800;
                color: #0F172A;
                white-space: nowrap;
            }
            .dash-legend-pct {
                font-size: 10.5px;
                color: #64748B;
                font-weight: 600;
                margin-left: 3px;
            }

            /* Biểu đồ cột 12 tháng */
            .dash-bar-scroll {
                width: 100%;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .dash-bar-legend {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 14px;
                margin-bottom: 8px;
                font-size: 11.5px;
                color: #475569;
                font-weight: 600;
            }
            .dash-bar-legend span {
                display: inline-flex;
                align-items: center;
                gap: 5px;
            }
            .dash-col-rect {
                cursor: pointer;
                transition: opacity 0.14s ease;
            }
            .dash-col-rect:hover { opacity: 0.82; }

            /* Kho Lịch & 2 Cơ sở */
            .dash-stack-bar {
                height: 18px;
                width: 100%;
                border-radius: 999px;
                background: #E2E8F0;
                overflow: hidden;
                display: flex;
                margin: 8px 0 6px;
            }
            .dash-stack-seg {
                height: 100%;
                transition: width 0.55s ease;
                cursor: pointer;
            }
            .dash-status-pills {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                font-size: 11.5px;
                margin-bottom: 12px;
            }
            .dash-campus-row {
                margin-bottom: 10px;
            }
            .dash-campus-top {
                display: flex;
                justify-content: space-between;
                font-size: 12px;
                font-weight: 700;
                color: #1E293B;
                margin-bottom: 4px;
            }
            .dash-campus-track {
                height: 10px;
                border-radius: 999px;
                background: #F1F5F9;
                overflow: hidden;
            }
            .dash-campus-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.55s ease;
            }
            .dash-hp-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 6px;
                margin-top: 10px;
                padding-top: 10px;
                border-top: 1px dashed #E2E8F0;
            }
            .dash-hp-chip {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 5px 8px;
                border-radius: 7px;
                font-size: 11.5px;
                font-weight: 700;
                border: 1px solid #E2E8F0;
            }

            /* Biểu đồ xếp chồng 13 GV cơ hữu / Cơ cấu cá nhân */
            .dash-staff-list {
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .dash-staff-row {
                display: grid;
                grid-template-columns: 190px 1fr 78px;
                align-items: center;
                gap: 10px;
                padding: 5px 8px;
                border-radius: 8px;
                background: #FAFAFC;
                border: 1px solid #F1F5F9;
                cursor: pointer;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .dash-staff-row:hover {
                background: #FEF2F2;
                border-color: #FECACA;
            }
            .dash-staff-name {
                font-size: 12px;
                font-weight: 700;
                color: #0F172A;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .dash-staff-code {
                display: inline-block;
                font-size: 10px;
                font-weight: 800;
                color: #8B1A1A;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                border-radius: 4px;
                padding: 0 4px;
                margin-right: 4px;
            }
            .dash-staff-track {
                height: 16px;
                border-radius: 6px;
                background: #E2E8F0;
                overflow: hidden;
                display: flex;
            }
            .dash-staff-seg {
                height: 100%;
                transition: width 0.55s ease;
            }
            .dash-staff-total {
                text-align: right;
                font-size: 12px;
                font-weight: 800;
                color: #0F172A;
                white-space: nowrap;
            }

            /* Thẻ Tâm điểm Cần xử lý hôm nay */
            .dash-action-list {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .dash-action-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 9px 11px;
                border-radius: 9px;
                border: 1px solid #E2E8F0;
                background: #F8FAFC;
                cursor: pointer;
                transition: border-color 0.14s ease, background 0.14s ease;
            }
            .dash-action-item:hover {
                border-color: #8B1A1A;
                background: #FEF2F2;
            }
            .dash-action-left {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
            }
            .dash-action-ico {
                width: 30px;
                height: 30px;
                border-radius: 8px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 15px;
                flex-shrink: 0;
            }
            .dash-action-title {
                font-size: 12.5px;
                font-weight: 700;
                color: #0F172A;
            }
            .dash-action-meta {
                font-size: 11px;
                color: #64748B;
            }

            /* Hộp chú thích (Tooltip) nổi dùng chung */
            #dash-tooltip {
                position: fixed;
                z-index: 10100;
                pointer-events: none;
                background: rgba(15, 23, 42, 0.96);
                color: #FFFFFF;
                border: 1px solid #D4AF37;
                border-radius: 9px;
                padding: 8px 11px;
                font-size: 11.5px;
                line-height: 1.45;
                box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
                max-width: 260px;
                opacity: 0;
                transform: translateY(4px);
                transition: opacity 0.12s ease, transform 0.12s ease;
            }
            #dash-tooltip.show {
                opacity: 1;
                transform: translateY(0);
            }
            #dash-tooltip strong { color: #FDE68A; }

            /* Responsive Điện thoại */
            @media (max-width: 1024px) {
                .dash-row-1,
                .dash-row-2,
                #tab-overview .dash-orig-grid {
                    grid-template-columns: 1fr !important;
                }
                .dash-flow-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .dash-flow-arrow { display: none; }
            }
            @media (max-width: 768px) {
                #tab-overview .kpi-strip {
                    gap: 8px !important;
                }
                #tab-overview .kpi-cell {
                    padding: 11px 11px 10px !important;
                }
                #tab-overview .kpi-cell::after {
                    width: 28px;
                    height: 28px;
                    font-size: 13px;
                    top: 9px;
                    right: 8px;
                }
                #tab-overview .kpi-value {
                    font-size: 21px;
                }
                .dash-gauges-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .dash-donut-wrap {
                    grid-template-columns: 1fr;
                }
                .dash-staff-row {
                    grid-template-columns: 120px 1fr 56px;
                    gap: 7px;
                }
                .dash-flow-grid {
                    grid-template-columns: 1fr;
                }
            }
            @media print {
                #dash-tooltip, .dash-demo-banner { display: none !important; }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH CHUNG (TOOLTIP, SỐ LIỆU, TÁCH TÊN GV)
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
        if (!el) return;
        el.addEventListener('mouseenter', (ev) => showTooltip(ev, html));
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
        // Nếu chứa cả dấu chấm và phẩy -> xác định dấu nào là thập phân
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

    function getLogHours(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
            return Number(lg.qdCalc.personalHours);
        }
        return Number(lg.qty) || Number(lg.hours) || Number(lg.amount) || 0;
    }

    function getMonthFromISO(iso) {
        if (!iso || typeof iso !== 'string') return -1;
        const m = iso.match(/^(\d{4})-(\d{1,2})/);
        if (!m) return -1;
        const mm = Number(m[2]);
        return (mm >= 1 && mm <= 12) ? mm - 1 : -1;
    }

    // =========================================================================
    // 3. TẠO KHUNG DOM MỞ RỘNG TRÊN #tab-overview (GIỮ NGUYÊN THẺ GỐC)
    // =========================================================================
    function ensureDashboardDOM() {
        const tab = document.getElementById('tab-overview');
        if (!tab) return false;

        // 1. Nút bật/tắt "Xem thử mẫu" ở thanh công cụ đầu trang
        const toolbar = tab.querySelector('.section-head .toolbar');
        if (toolbar && !document.getElementById('btn-dash-demo-toggle')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btn-dash-demo-toggle';
            btn.className = 'btn btn-amber';
            btn.title = 'Xem thử giao diện biểu đồ với số liệu minh họa (không ảnh hưởng dữ liệu thật)';
            btn.textContent = '👁️ Xem thử mẫu';
            btn.onclick = dashToggleDemo;
            toolbar.insertBefore(btn, toolbar.firstChild);
        }

        // 2. Dải thông báo khi bật chế độ mẫu
        const kpiStrip = tab.querySelector('.kpi-strip');
        if (kpiStrip && !document.getElementById('dash-demo-banner')) {
            const banner = document.createElement('div');
            banner.id = 'dash-demo-banner';
            banner.className = 'dash-demo-banner';
            banner.innerHTML = `
                <div>
                    <strong>👁️ ĐANG XEM SỐ LIỆU MẪU MINH HỌA (phục vụ trình bày / báo cáo)</strong> — Dữ liệu thật trên Google Sheets vẫn an toàn nguyên vẹn 100%.
                </div>
                <button type="button" class="btn btn-sm btn-primary" onclick="dashToggleDemo()">Quay lại Số liệu thật</button>
            `;
            tab.insertBefore(banner, kpiStrip);
        }

        // 3. Vùng chứa toàn bộ sơ đồ & biểu đồ mới (nằm giữa dải KPI và bảng Lịch sắp tới)
        const origGrid = tab.querySelector('.grid-2');
        if (origGrid && !document.getElementById('dash-visual-root')) {
            const root = document.createElement('div');
            root.id = 'dash-visual-root';
            tab.insertBefore(root, origGrid);
        }

        // 4. Giữ nguyên Panel "Tiến độ 4 nhóm công tác" trong DOM (ẩn gọn để đọc dữ liệu)
        //    và ghép thẻ "Tâm điểm Cần xử lý" sang bên phải bảng "Lịch giảng sắp tới"
        if (origGrid) {
            origGrid.classList.add('dash-orig-grid');
            const progressList = document.getElementById('ov-progress-list');
            if (progressList) {
                const progPanel = progressList.closest('.panel');
                if (progPanel) progPanel.classList.add('dash-orig-progress-hidden');
            }
            if (!document.getElementById('dash-action-panel')) {
                const actionPanel = document.createElement('div');
                actionPanel.id = 'dash-action-panel';
                actionPanel.className = 'dash-card';
                origGrid.appendChild(actionPanel);
            }
        }

        return true;
    }

    // =========================================================================
    // 4. THU THẬP SỐ LIỆU THẬT TỪ state + #ov-progress-list (HOẶC DỮ LIỆU MẪU)
    // =========================================================================
    function readRealProgressItems(esc) {
        const defaults = [
            { label: 'Giờ chuẩn Giảng dạy', done: 0, quota: 1, unit: 'giờ', pct: 0, color: '#8B1A1A', targetForm: 'giogiang' },
            { label: 'Nghiên cứu khoa học', done: 0, quota: 1, unit: 'giờ', pct: 0, color: '#B45309', targetForm: 'nckh' },
            { label: 'Nghiên cứu thực tế', done: 0, quota: 1, unit: 'ngày', pct: 0, color: '#059669', targetForm: 'nctt' },
            { label: 'Dự giờ & Thao giảng', done: 0, quota: 1, unit: 'lần', pct: 0, color: '#2563EB', targetForm: 'thaogiang' }
        ];
        const container = document.getElementById('ov-progress-list');
        if (!container) return defaults;

        const items = Array.from(container.querySelectorAll('.progress-item'));
        if (!items.length) return defaults;

        return items.slice(0, 4).map((el, i) => {
            const top = el.querySelector('.progress-top');
            const spans = top ? Array.from(top.querySelectorAll('span')) : [];
            const rawLabel = spans[0] ? spans[0].textContent.trim() : defaults[i].label;
            const cleanLabel = rawLabel.replace(/^\d+\.\s*/, '').replace(/\s*\(Trực tiếp \+ Quy đổi\)/i, '').replace(/\s*\(QĐ 988\)/i, '').trim();
            const rawStat = spans[1] ? spans[1].textContent.trim() : '';
            const m = rawStat.match(/([\d.,]+)\s*\/\s*([\d.,]+)\s*([^\(]+?)\s*\(([\d.,]+)\s*%\)/);

            return {
                label: cleanLabel || defaults[i].label,
                done: m ? parseAnyNum(m[1]) : 0,
                quota: m ? Math.max(0.1, parseAnyNum(m[2])) : defaults[i].quota,
                unit: m ? m[3].trim() : defaults[i].unit,
                pct: m ? parseAnyNum(m[4]) : 0,
                color: defaults[i].color,
                targetForm: FORM_TARGETS[i] || 'giogiang'
            };
        });
    }

    function buildDemoMetrics(isPrivileged, curUser) {
        const coreLabels = [
            { id: 'GV01', name: 'TS. Lê Văn Minh' },
            { id: 'GV02', name: 'Phó Trưởng khoa 1' },
            { id: 'GV03', name: 'Phó Trưởng khoa 2' },
            { id: 'GV04', name: 'Phó Trưởng khoa 3' },
            { id: 'GV05', name: 'GV cơ hữu 05' },
            { id: 'GV06', name: 'GV cơ hữu 06' },
            { id: 'GV07', name: 'GV cơ hữu 07' },
            { id: 'GV08', name: 'GV cơ hữu 08' },
            { id: 'GV09', name: 'GV cơ hữu 09' },
            { id: 'GV10', name: 'GV cơ hữu 10' },
            { id: 'GV11', name: 'GV cơ hữu 11' },
            { id: 'GV12', name: 'GV cơ hữu 12' },
            { id: 'GV13', name: 'GV cơ hữu 13' }
        ];
        const sampleStaff = coreLabels.map((s, idx) => ({
            id: s.id,
            name: (curUser && curUser.id === s.id) ? curUser.name : `Giảng viên mẫu ${String(idx + 1).padStart(2, '0')}`,
            direct: [112, 168, 154, 140, 192, 176, 164, 148, 132, 128, 144, 108, 156][idx],
            exam: [24, 32, 28, 22, 42, 36, 30, 26, 20, 18, 24, 16, 30][idx],
            other: [14, 18, 16, 12, 22, 16, 14, 18, 12, 10, 14, 8, 16][idx],
            nckh: [120, 145, 95, 110, 88, 130, 75, 105, 65, 90, 60, 50, 115][idx]
        })).map(x => ({ ...x, total: x.direct + x.exam + x.other + x.nckh }));

        const mult = isPrivileged ? 1 : 0.1;
        return {
            isDemo: true,
            isPrivileged,
            gauges: [
                { label: 'Giờ chuẩn Giảng dạy', done: Math.round(2446 * mult), quota: Math.round(3684 * mult) || 290, unit: 'giờ', pct: 66, color: '#8B1A1A', targetForm: 'giogiang' },
                { label: 'Nghiên cứu khoa học', done: Math.round(1248 * mult), quota: Math.round(3684 * mult) || 290, unit: 'giờ', pct: 34, color: '#B45309', targetForm: 'nckh' },
                { label: 'Nghiên cứu thực tế', done: isPrivileged ? 92 : 8, quota: isPrivileged ? 185 : 12, unit: 'ngày', pct: isPrivileged ? 50 : 67, color: '#059669', targetForm: 'nctt' },
                { label: 'Dự giờ & Thao giảng', done: isPrivileged ? 104 : 9, quota: isPrivileged ? 140 : 12, unit: 'lần', pct: isPrivileged ? 74 : 75, color: '#2563EB', targetForm: 'thaogiang' }
            ],
            donut: [
                { key: 'direct', label: 'Giảng trực tiếp', value: isPrivileged ? 1922 : 172, color: '#8B1A1A' },
                { key: 'exam', label: 'Chấm thi / Quy đổi', value: isPrivileged ? 348 : 34, color: '#D97706' },
                { key: 'other', label: 'Khảo thí & Kiêm nhiệm', value: isPrivileged ? 176 : 18, color: '#2563EB' },
                { key: 'nckh', label: 'NCKH (QĐ 988)', value: isPrivileged ? 1248 : 112, color: '#059669' }
            ],
            monthlyTeaching: isPrivileged
                ? [168, 124, 216, 192, 224, 184, 112, 160, 208, 176, 108, 50]
                : [16, 12, 20, 16, 24, 18, 8, 16, 20, 14, 8, 0],
            monthlySelf: isPrivileged
                ? [84, 70, 152, 128, 196, 220, 140, 116, 184, 210, 164, 108]
                : [8, 6, 14, 12, 22, 24, 14, 10, 18, 22, 16, 8],
            schedCounts: { approved: 11, pending: 3, draft: 2, total: 16, conflicts: 1 },
            pendingLogsCount: isPrivileged ? 4 : 1,
            campus: {
                LTT: { sessions: isPrivileged ? 68 : 12, hours: isPrivileged ? 272 : 48 },
                TBH: { sessions: isPrivileged ? 114 : 24, hours: isPrivileged ? 456 : 96 }
            },
            hpHours: { 'B.I': 128, 'B.II': 168, 'C.I': 184, 'C.III': 96, 'E.I': 88, 'CT_CU': 64 },
            staffRows: sampleStaff,
            personalGroups: [
                { label: 'Chấm thi Hết phần / TN', hours: 34, color: '#D97706' },
                { label: 'NCKH (QĐ 988)', hours: 112, color: '#059669' },
                { label: 'Ra đề / Coi thi / Hướng dẫn', hours: 18, color: '#2563EB' },
                { label: 'Chủ nhiệm lớp', hours: 12, color: '#7C3AED' }
            ],
            yearLabel: '2027'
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
            staffAgg[l.id] = { id: l.id, name: l.name, direct: 0, exam: 0, other: 0, nckh: 0, total: 0 };
        });

        const monthlyTeaching = new Array(12).fill(0);
        const monthlySelf = new Array(12).fill(0);
        const campus = { LTT: { sessions: 0, hours: 0 }, TBH: { sessions: 0, hours: 0 } };
        const hpHours = { 'B.I': 0, 'B.II': 0, 'C.I': 0, 'C.III': 0, 'E.I': 0, 'CT_CU': 0 };
        const schedCounts = { approved: 0, pending: 0, draft: 0, total: 0, conflicts: 0 };
        let personalDirect = 0;

        const schedules = Array.isArray(st.schedules) ? st.schedules : [];
        const personalLogGroups = {};

        // Quét toàn bộ lịch giảng
        schedules.forEach(sc => {
            if (!sc) return;
            const scSessions = Array.isArray(sc.sessions) ? sc.sessions : [];

            // Đếm trạng thái lịch & cảnh báo trùng
            const hasMySession = isPriv || scSessions.some(s => {
                const gv = matchCoreGv(s && s.lecturer);
                return gv && u && gv.id === u.id;
            });
            if (hasMySession) {
                schedCounts.total++;
                if (sc.status === 'Đã duyệt') schedCounts.approved++;
                else if (sc.status === 'Chờ duyệt') schedCounts.pending++;
                else schedCounts.draft++;

                if (typeof APP.getScheduleConflictsSummary === 'function') {
                    try {
                        const sum = APP.getScheduleConflictsSummary(sc);
                        if (sum && sum.red && sum.red.length) schedCounts.conflicts += sum.red.length;
                    } catch (e) {}
                }
            }

            const hpKey = (sc.isExternalSchedule || sc.hp === 'CT_CU') ? 'CT_CU' : (HP_COLORS[sc.hp] ? sc.hp : 'CT_CU');
            const campKey = sc.campus === 'LTT' ? 'LTT' : 'TBH';

            scSessions.forEach(s => {
                if (!s) return;
                const hrs = Number(s.hours) || 0;
                const gvObj = matchCoreGv(s.lecturer);
                if (!gvObj) return; // Chỉ thống kê 13 GV cơ hữu Khoa XDĐ

                const isMine = u && gvObj.id === u.id;
                if (!isPriv && !isMine) return;

                const includeForStaff = staffFilterMode === 'all' ? true : (sc.status === 'Đã duyệt');
                if (includeForStaff && staffAgg[gvObj.id]) {
                    staffAgg[gvObj.id].direct += hrs;
                }

                if (sc.status === 'Đã duyệt') {
                    personalDirect += hrs;
                }

                const mIdx = getMonthFromISO(s.date);
                if (mIdx >= 0 && mIdx < 12) monthlyTeaching[mIdx] += hrs;

                campus[campKey].sessions++;
                campus[campKey].hours += hrs;
                hpHours[hpKey] = (hpHours[hpKey] || 0) + hrs;
            });
        });

        // Quét toàn bộ nhật ký tự nhập
        let totalExam = 0, totalOther = 0, totalNckh = 0, pendingLogsCount = 0;
        const logs = Array.isArray(st.logs) ? st.logs : [];
        logs.forEach(lg => {
            if (!lg || !coreById[lg.gvId]) return;
            const isMine = u && lg.gvId === u.id;
            if (!isPriv && !isMine) return;

            if (lg.status !== 'Đã duyệt') pendingLogsCount++;

            const hrs = getLogHours(lg);
            const includeForStaff = staffFilterMode === 'all' ? true : (lg.status === 'Đã duyệt');
            const mIdx = getMonthFromISO(lg.date);

            if (lg.group === 'NCKH') {
                if (lg.status === 'Đã duyệt') totalNckh += hrs;
                if (includeForStaff && staffAgg[lg.gvId]) staffAgg[lg.gvId].nckh += hrs;
                if (mIdx >= 0 && mIdx < 12) monthlySelf[mIdx] += hrs;
                personalLogGroups['NCKH (QĐ 988)'] = (personalLogGroups['NCKH (QĐ 988)'] || 0) + hrs;
            } else if (EXAM_GROUPS.has(lg.group)) {
                if (lg.status === 'Đã duyệt') totalExam += hrs;
                if (includeForStaff && staffAgg[lg.gvId]) staffAgg[lg.gvId].exam += hrs;
                if (mIdx >= 0 && mIdx < 12) monthlySelf[mIdx] += hrs;
                personalLogGroups['Chấm thi / Quy đổi QĐ 988'] = (personalLogGroups['Chấm thi / Quy đổi QĐ 988'] || 0) + hrs;
            } else if (OTHER_CONVERT_GROUPS.has(lg.group)) {
                if (lg.status === 'Đã duyệt') totalOther += hrs;
                if (includeForStaff && staffAgg[lg.gvId]) staffAgg[lg.gvId].other += hrs;
                if (mIdx >= 0 && mIdx < 12) monthlySelf[mIdx] += hrs;
                const grpLabel = lg.group === 'Chủ nhiệm Lớp' ? 'Chủ nhiệm lớp' : 'Khảo thí & Kiêm nhiệm khác';
                personalLogGroups[grpLabel] = (personalLogGroups[grpLabel] || 0) + hrs;
            }
        });

        const staffRows = Object.values(staffAgg).map(r => ({
            ...r,
            direct: Math.round(r.direct * 10) / 10,
            exam: Math.round(r.exam * 10) / 10,
            other: Math.round(r.other * 10) / 10,
            nckh: Math.round(r.nckh * 10) / 10,
            total: Math.round((r.direct + r.exam + r.other + r.nckh) * 10) / 10
        }));

        if (staffSortMode === 'total') {
            staffRows.sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
        } else {
            staffRows.sort((a, b) => a.id.localeCompare(b.id));
        }

        const pColors = {
            'Chấm thi / Quy đổi QĐ 988': '#D97706',
            'NCKH (QĐ 988)': '#059669',
            'Khảo thí & Kiêm nhiệm khác': '#2563EB',
            'Chủ nhiệm lớp': '#7C3AED'
        };
        const personalGroups = Object.keys(personalLogGroups).map(k => ({
            label: k,
            hours: Math.round(personalLogGroups[k] * 10) / 10,
            color: pColors[k] || '#64748B'
        })).sort((a, b) => b.hours - a.hours);

        return {
            isDemo: false,
            isPrivileged: isPriv,
            gauges: readRealProgressItems(APP.esc),
            donut: [
                { key: 'direct', label: 'Giảng trực tiếp', value: Math.round(personalDirect * 10) / 10, color: '#8B1A1A' },
                { key: 'exam', label: 'Chấm thi / Quy đổi', value: Math.round(totalExam * 10) / 10, color: '#D97706' },
                { key: 'other', label: 'Khảo thí & Kiêm nhiệm', value: Math.round(totalOther * 10) / 10, color: '#2563EB' },
                { key: 'nckh', label: 'NCKH (QĐ 988)', value: Math.round(totalNckh * 10) / 10, color: '#059669' }
            ],
            monthlyTeaching: monthlyTeaching.map(v => Math.round(v * 10) / 10),
            monthlySelf: monthlySelf.map(v => Math.round(v * 10) / 10),
            schedCounts,
            pendingLogsCount,
            campus,
            hpHours,
            staffRows,
            personalGroups,
            yearLabel: '2027'
        };
    }

    // =========================================================================
    // 5. DỰNG TỪNG THÀNH PHẦN ĐỒ HỌA SVG THUẦN (TƯƠNG TÁC CAO)
    // =========================================================================
    function renderWorkflowHTML(m, esc) {
        const pendingTotal = m.schedCounts.pending + m.pendingLogsCount;
        const conflictCnt = m.schedCounts.conflicts;
        const avgPct = m.gauges.length
            ? Math.round(m.gauges.reduce((s, g) => s + Math.min(100, Number(g.pct) || 0), 0) / m.gauges.length)
            : 0;

        return `
            <div class="dash-flow-panel">
                <div class="dash-flow-head">
                    <div class="dash-flow-title">🔄 Sơ đồ quy trình điều hành khép kín (Chạm từng bước để mở nhanh)</div>
                    <span style="font-size:11.5px; color:#64748B;">Cập nhật trực tiếp theo thời gian thực</span>
                </div>
                <div class="dash-flow-grid">
                    <button type="button" class="dash-step-card" onclick="switchTab('schedule')">
                        <span class="dash-step-num">1</span>
                        <div class="dash-step-body">
                            <div class="dash-step-title">Soạn lịch &amp; Nhập giờ</div>
                            <div class="dash-step-sub">${m.schedCounts.total} lịch trong kho • ${m.schedCounts.draft} bản nháp</div>
                        </div>
                        <span class="dash-step-pill">${m.schedCounts.total}</span>
                    </button>
                    <div class="dash-flow-arrow">▶</div>
                    <button type="button" class="dash-step-card ${conflictCnt > 0 ? 'is-warn' : 'is-green'}" onclick="switchTab('schedule'); if(typeof setSchedView==='function') setSchedView('week');">
                        <span class="dash-step-num">2</span>
                        <div class="dash-step-body">
                            <div class="dash-step-title">Quét trùng tự động</div>
                            <div class="dash-step-sub">${conflictCnt > 0 ? 'Phát hiện buổi trùng cần xử lý' : 'An toàn lịch 2 cơ sở'}</div>
                        </div>
                        <span class="dash-step-pill ${conflictCnt > 0 ? 'hot' : 'ok'}">${conflictCnt > 0 ? conflictCnt + ' trùng' : 'An toàn'}</span>
                    </button>
                    <div class="dash-flow-arrow">▶</div>
                    <button type="button" class="dash-step-card ${pendingTotal > 0 ? 'is-amber' : 'is-green'}" onclick="if(typeof toggleHeadNotif==='function') toggleHeadNotif(event);">
                        <span class="dash-step-num">3</span>
                        <div class="dash-step-body">
                            <div class="dash-step-title">Phê duyệt ký (🔔)</div>
                            <div class="dash-step-sub">${m.schedCounts.pending} lịch • ${m.pendingLogsCount} đầu việc chờ</div>
                        </div>
                        <span class="dash-step-pill ${pendingTotal > 0 ? 'amber' : 'ok'}">${pendingTotal > 0 ? pendingTotal + ' chờ' : 'Xong'}</span>
                    </button>
                    <div class="dash-flow-arrow">▶</div>
                    <button type="button" class="dash-step-card is-green" onclick="switchTab('forms')">
                        <span class="dash-step-num">4</span>
                        <div class="dash-step-body">
                            <div class="dash-step-title">Biểu mẫu A4 &amp; Quyết toán</div>
                            <div class="dash-step-sub">Tiến độ bình quân 4 nhóm QĐ 988</div>
                        </div>
                        <span class="dash-step-pill ok">${avgPct}%</span>
                    </button>
                </div>
            </div>
        `;
    }

    function renderRadialGaugesHTML(m, esc) {
        const r = 34;
        const C = 2 * Math.PI * r;
        const gaugesHTML = m.gauges.map(g => {
            const pctClamped = Math.max(0, Math.min(100, Number(g.pct) || 0));
            const offset = C - (pctClamped / 100) * C;
            const ringColor = pctClamped >= 100 ? '#059669' : g.color;
            return `
                <div class="dash-gauge-item" data-tip="${esc(g.label)}: ${fmtNum(g.done, 1)} / ${fmtNum(g.quota, 1)} ${esc(g.unit)} (${fmtNum(g.pct, 0)}%)" onclick="switchTab('forms'); if(typeof selectForm==='function') selectForm('${g.targetForm}');">
                    <svg class="dash-gauge-svg" viewBox="0 0 88 88" aria-label="${esc(g.label)}">
                        <circle cx="44" cy="44" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="8"></circle>
                        <circle class="dash-gauge-arc" cx="44" cy="44" r="${r}" fill="none"
                            stroke="${ringColor}" stroke-width="8" stroke-linecap="round"
                            stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
                            transform="rotate(-90 44 44)"></circle>
                        <text x="44" y="42" text-anchor="middle" dominant-baseline="central"
                            font-size="16" font-weight="800" fill="${ringColor}">${fmtNum(g.pct, 0)}%</text>
                        <text x="44" y="57" text-anchor="middle" dominant-baseline="central"
                            font-size="9.5" font-weight="700" fill="#64748B">${esc(g.unit)}</text>
                    </svg>
                    <div class="dash-gauge-name">${esc(g.label)}</div>
                    <div class="dash-gauge-meta"><strong>${fmtNum(g.done, 1)}</strong> / ${fmtNum(g.quota, 1)}</div>
                </div>
            `;
        }).join('');

        return `
            <div class="dash-card">
                <div class="dash-card-head">
                    <div>
                        <div class="dash-card-title">🎯 Tiến độ 4 nhóm công tác (QĐ 988)</div>
                        <div class="dash-card-sub">${m.isPrivileged ? 'Tổng hợp toàn Khoa (13 GV cơ hữu)' : 'Tiến độ định mức cá nhân của bạn'} • Bấm vòng tròn mở A4</div>
                    </div>
                    <button type="button" class="btn btn-sm" onclick="switchTab('logs')">+ Tự nhập</button>
                </div>
                <div class="dash-card-body">
                    <div class="dash-gauges-grid">${gaugesHTML}</div>
                    <div class="dash-gauge-hint">
                        <span>💡 Chạm từng vòng tròn để mở thẳng <strong>Biểu mẫu A4</strong> tương ứng</span>
                        <span>Xanh lá: đạt ≥100%</span>
                    </div>
                </div>
            </div>
        `;
    }

    function renderDonutHTML(m, esc) {
        const total = m.donut.reduce((s, d) => s + d.value, 0);
        const r = 64;
        const C = 2 * Math.PI * r;
        let acc = 0;

        const slicesSVG = total > 0
            ? m.donut.filter(d => d.value > 0).map(d => {
                const len = (d.value / total) * C;
                const dashArr = `${Math.max(2, len).toFixed(2)} ${(C - Math.max(2, len)).toFixed(2)}`;
                const dashOff = (-acc).toFixed(2);
                acc += len;
                const pct = Math.round((d.value / total) * 100);
                return `<circle class="dash-donut-slice" data-dkey="${d.key}" data-dlabel="${esc(d.label)}" data-dval="${d.value}" data-dpct="${pct}"
                    cx="92" cy="92" r="${r}" fill="none" stroke="${d.color}" stroke-width="22"
                    stroke-dasharray="${dashArr}" stroke-dashoffset="${dashOff}"
                    transform="rotate(-90 92 92)"></circle>`;
            }).join('')
            : `<circle cx="92" cy="92" r="${r}" fill="none" stroke="#CBD5E1" stroke-width="18" stroke-dasharray="6 6"></circle>`;

        const legendHTML = m.donut.map(d => {
            const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
            return `
                <div class="dash-legend-row" data-dkey="${d.key}" data-dlabel="${esc(d.label)}" data-dval="${d.value}" data-dpct="${pct}">
                    <div class="dash-legend-left">
                        <span class="dash-dot" style="background:${d.color};"></span>
                        <span class="dash-legend-name">${esc(d.label)}</span>
                    </div>
                    <div>
                        <span class="dash-legend-val">${fmtNum(d.value, 1)}h</span>
                        <span class="dash-legend-pct">(${pct}%)</span>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="dash-card">
                <div class="dash-card-head">
                    <div>
                        <div class="dash-card-title">🍩 Cơ cấu giờ chuẩn &amp; Hoạt động</div>
                        <div class="dash-card-sub">Tính từ lịch &amp; nhật ký đã duyệt (rê chuột xem chi tiết)</div>
                    </div>
                </div>
                <div class="dash-card-body">
                    <div class="dash-donut-wrap">
                        <svg class="dash-donut-svg" viewBox="0 0 184 184" id="dash-donut-svg">
                            <circle cx="92" cy="92" r="${r}" fill="none" stroke="#F1F5F9" stroke-width="22"></circle>
                            ${slicesSVG}
                            <text x="92" y="84" text-anchor="middle" id="dash-donut-center-val" font-size="22" font-weight="800" fill="#0F172A">${fmtNum(total, 1)}h</text>
                            <text x="92" y="103" text-anchor="middle" id="dash-donut-center-lbl" font-size="10.5" font-weight="700" fill="#64748B">${total > 0 ? 'Tổng giờ đã duyệt' : 'Chưa có giờ duyệt'}</text>
                        </svg>
                        <div class="dash-legend-list" id="dash-donut-legend">${legendHTML}</div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderMonthlyChartHTML(m) {
        const curMonthIdx = new Date().getMonth();
        const curQuarter = Math.floor(curMonthIdx / 3);
        const startM = monthRangeMode === 'quarter' ? curQuarter * 3 : 0;
        const endM = monthRangeMode === 'quarter' ? startM + 2 : 11;

        const indices = [];
        for (let i = startM; i <= endM; i++) indices.push(i);

        let maxVal = 10;
        indices.forEach(i => {
            maxVal = Math.max(maxVal, m.monthlyTeaching[i] || 0, m.monthlySelf[i] || 0);
        });
        const yMax = Math.ceil(maxVal / 20) * 20 || 20;

        const count = indices.length;
        const colGroupW = count <= 3 ? 130 : 44;
        const padLeft = 40;
        const padRight = 14;
        const padTop = 14;
        const padBot = 28;
        const chartH = 165;
        const svgW = padLeft + padRight + count * colGroupW;
        const svgH = padTop + chartH + padBot;

        // Lưới ngang + trục Y
        let gridSVG = '';
        for (let t = 0; t <= 4; t++) {
            const val = (yMax * t) / 4;
            const y = padTop + chartH - (t / 4) * chartH;
            gridSVG += `
                <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${svgW - padRight}" y2="${y.toFixed(1)}" stroke="${t === 0 ? '#CBD5E1' : '#F1F5F9'}" stroke-width="1"></line>
                <text x="${padLeft - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748B">${fmtNum(val, 0)}</text>
            `;
        }

        // Các cặp cột theo tháng
        let barsSVG = '';
        indices.forEach((mIdx, pos) => {
            const vTeach = m.monthlyTeaching[mIdx] || 0;
            const vSelf = m.monthlySelf[mIdx] || 0;
            const cx = padLeft + pos * colGroupW + colGroupW / 2;
            const barW = count <= 3 ? 28 : 13;
            const h1 = (vTeach / yMax) * chartH;
            const h2 = (vSelf / yMax) * chartH;
            const isCur = mIdx === curMonthIdx;

            const bgHighlight = isCur
                ? `<rect x="${(cx - barW - 6).toFixed(1)}" y="${padTop}" width="${(barW * 2 + 12).toFixed(1)}" height="${chartH}" rx="6" fill="#FEF2F2" opacity="0.65"></rect>`
                : '';

            const tip = `<strong>Tháng ${mIdx + 1}/${m.yearLabel}</strong><br>Giảng dạy trên lịch: <strong>${fmtNum(vTeach, 1)} tiết</strong><br>Tự nhập / NCKH / Quy đổi: <strong>${fmtNum(vSelf, 1)} giờ</strong>`;
            barsSVG += `
                ${bgHighlight}
                <rect class="dash-col-rect" data-mtip="${tip.replace(/"/g, '&quot;')}"
                    x="${(cx - barW - 1.5).toFixed(1)}" y="${(padTop + chartH - h1).toFixed(1)}"
                    width="${barW}" height="${Math.max(vTeach > 0 ? 3 : 0, h1).toFixed(1)}" rx="3" fill="#8B1A1A"></rect>
                <rect class="dash-col-rect" data-mtip="${tip.replace(/"/g, '&quot;')}"
                    x="${(cx + 1.5).toFixed(1)}" y="${(padTop + chartH - h2).toFixed(1)}"
                    width="${barW}" height="${Math.max(vSelf > 0 ? 3 : 0, h2).toFixed(1)}" rx="3" fill="#D97706"></rect>
                <text x="${cx.toFixed(1)}" y="${(padTop + chartH + 17).toFixed(1)}" text-anchor="middle"
                    font-size="10.5" font-weight="${isCur ? '800' : '600'}" fill="${isCur ? '#8B1A1A' : '#475569'}">T${mIdx + 1}</text>
            `;
        });

        const totalT = m.monthlyTeaching.reduce((a, b) => a + b, 0);
        const totalS = m.monthlySelf.reduce((a, b) => a + b, 0);

        return `
            <div class="dash-card">
                <div class="dash-card-head">
                    <div>
                        <div class="dash-card-title">📊 Nhịp độ Giảng dạy &amp; NCKH theo Tháng</div>
                        <div class="dash-card-sub">Tổng trên lịch: <strong>${fmtNum(totalT, 1)} tiết</strong> • Tự nhập/NCKH: <strong>${fmtNum(totalS, 1)} giờ</strong></div>
                    </div>
                    <div class="dash-mini-tabs">
                        <button type="button" class="dash-mini-tab ${monthRangeMode === 'year' ? 'active' : ''}" onclick="dashSetMonthMode('year')">Cả năm</button>
                        <button type="button" class="dash-mini-tab ${monthRangeMode === 'quarter' ? 'active' : ''}" onclick="dashSetMonthMode('quarter')">Quý ${curQuarter + 1}</button>
                    </div>
                </div>
                <div class="dash-card-body">
                    <div class="dash-bar-legend">
                        <span><i class="dash-dot" style="background:#8B1A1A; display:inline-block;"></i> Tiết giảng trên lịch</span>
                        <span><i class="dash-dot" style="background:#D97706; display:inline-block;"></i> Tự nhập / Chấm thi / NCKH</span>
                        <span style="margin-left:auto; font-size:11px; color:#64748B;">Tháng hiện tại được tô nền nhẹ</span>
                    </div>
                    <div class="dash-bar-scroll">
                        <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; min-width:${Math.min(520, svgW)}px; height:auto; display:block;" id="dash-monthly-svg">
                            ${gridSVG}
                            ${barsSVG}
                        </svg>
                    </div>
                </div>
            </div>
        `;
    }

    function renderCampusAndRepoHTML(m, esc) {
        const sc = m.schedCounts;
        const scTotal = Math.max(1, sc.total);
        const pctApp = Math.round((sc.approved / scTotal) * 100);
        const pctPend = Math.round((sc.pending / scTotal) * 100);
        const pctDraft = Math.max(0, sc.total > 0 ? 100 - pctApp - pctPend : 0);

        const campTotal = Math.max(1, m.campus.LTT.hours + m.campus.TBH.hours);
        const pctLTT = Math.round((m.campus.LTT.hours / campTotal) * 100);
        const pctTBH = Math.round((m.campus.TBH.hours / campTotal) * 100);

        const hpChips = Object.keys(HP_COLORS).map(k => {
            const meta = HP_COLORS[k];
            const hrs = m.hpHours[k] || 0;
            return `
                <div class="dash-hp-chip" style="background:${meta.bg}; border-color:${meta.color}33; color:${meta.color};">
                    <span style="display:inline-flex; align-items:center; gap:5px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        <i style="width:8px; height:8px; border-radius:50%; background:${meta.color}; flex-shrink:0;"></i>
                        ${esc(k === 'CT_CU' ? 'CT cũ' : k)}
                    </span>
                    <strong style="color:#0F172A; white-space:nowrap;">${fmtNum(hrs, 0)}t</strong>
                </div>
            `;
        }).join('');

        return `
            <div class="dash-card">
                <div class="dash-card-head">
                    <div>
                        <div class="dash-card-title">🏫 Trạng thái Kho lịch &amp; 2 Cơ sở</div>
                        <div class="dash-card-sub">Phân bổ số tiết giảng tại 58 LTT và 112 TBH</div>
                    </div>
                </div>
                <div class="dash-card-body">
                    <div style="font-size:12px; font-weight:700; color:#334155;">Trạng thái phiếu lịch (${sc.total} lịch)</div>
                    <div class="dash-stack-bar">
                        <div class="dash-stack-seg" style="width:${sc.total ? pctApp : 0}%; background:#059669;" title="Đã duyệt: ${sc.approved} lịch"></div>
                        <div class="dash-stack-seg" style="width:${sc.total ? pctPend : 0}%; background:#F59E0B;" title="Chờ duyệt: ${sc.pending} lịch"></div>
                        <div class="dash-stack-seg" style="width:${sc.total ? pctDraft : 0}%; background:#94A3B8;" title="Nháp: ${sc.draft} lịch"></div>
                    </div>
                    <div class="dash-status-pills">
                        <span class="badge badge-green">Đã duyệt: ${sc.approved}</span>
                        <span class="badge badge-amber">Chờ duyệt: ${sc.pending}</span>
                        <span class="badge badge-gray">Nháp: ${sc.draft}</span>
                    </div>

                    <div class="dash-campus-row">
                        <div class="dash-campus-top">
                            <span>📍 112 Tăng Bạt Hổ</span>
                            <span>${m.campus.TBH.sessions} buổi • ${fmtNum(m.campus.TBH.hours, 0)} tiết (${m.campus.TBH.hours + m.campus.LTT.hours > 0 ? pctTBH : 0}%)</span>
                        </div>
                        <div class="dash-campus-track">
                            <div class="dash-campus-fill" style="width:${m.campus.TBH.hours + m.campus.LTT.hours > 0 ? pctTBH : 0}%; background:linear-gradient(90deg,#8B1A1A,#C53030);"></div>
                        </div>
                    </div>
                    <div class="dash-campus-row">
                        <div class="dash-campus-top">
                            <span>📍 58 Lê Thánh Tôn</span>
                            <span>${m.campus.LTT.sessions} buổi • ${fmtNum(m.campus.LTT.hours, 0)} tiết (${m.campus.TBH.hours + m.campus.LTT.hours > 0 ? pctLTT : 0}%)</span>
                        </div>
                        <div class="dash-campus-track">
                            <div class="dash-campus-fill" style="width:${m.campus.TBH.hours + m.campus.LTT.hours > 0 ? pctLTT : 0}%; background:linear-gradient(90deg,#2563EB,#3B82F6);"></div>
                        </div>
                    </div>

                    <div class="dash-hp-grid">${hpChips}</div>
                </div>
            </div>
        `;
    }

    function renderRoleBottomChartHTML(m, esc) {
        if (m.isPrivileged) {
            const maxTot = Math.max(10, ...m.staffRows.map(r => r.total));
            const rowsHTML = m.staffRows.map(r => {
                const wDirect = (r.direct / maxTot) * 100;
                const wExam = (r.exam / maxTot) * 100;
                const wOther = (r.other / maxTot) * 100;
                const wNckh = (r.nckh / maxTot) * 100;
                const tip = `<strong>${esc(r.id)} — ${esc(r.name)}</strong><br>Giảng trực tiếp: <strong>${fmtNum(r.direct, 1)}h</strong><br>Chấm thi/QĐ 988: <strong>${fmtNum(r.exam, 1)}h</strong><br>Khảo thí/Khác: <strong>${fmtNum(r.other, 1)}h</strong><br>NCKH: <strong>${fmtNum(r.nckh, 1)}h</strong><br>Tổng cộng: <strong>${fmtNum(r.total, 1)}h</strong>`;
                return `
                    <div class="dash-staff-row" data-stip="${tip.replace(/"/g, '&quot;')}" onclick="switchTab('staff')">
                        <div class="dash-staff-name"><span class="dash-staff-code">${esc(r.id)}</span>${esc(r.name)}</div>
                        <div class="dash-staff-track">
                            <div class="dash-staff-seg" style="width:${wDirect.toFixed(2)}%; background:#8B1A1A;"></div>
                            <div class="dash-staff-seg" style="width:${wExam.toFixed(2)}%; background:#D97706;"></div>
                            <div class="dash-staff-seg" style="width:${wOther.toFixed(2)}%; background:#2563EB;"></div>
                            <div class="dash-staff-seg" style="width:${wNckh.toFixed(2)}%; background:#059669;"></div>
                        </div>
                        <div class="dash-staff-total">${fmtNum(r.total, 1)}h</div>
                    </div>
                `;
            }).join('');

            return `
                <div class="dash-card">
                    <div class="dash-card-head">
                        <div>
                            <div class="dash-card-title">👥 So sánh khối lượng 13 Giảng viên cơ hữu (Chế độ Điều hành)</div>
                            <div class="dash-card-sub">Bóc tách rõ Giảng trực tiếp • Chấm thi QĐ 988 • Khảo thí khác • NCKH</div>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px;">
                            <div class="dash-mini-tabs">
                                <button type="button" class="dash-mini-tab ${staffFilterMode === 'all' ? 'active' : ''}" onclick="dashSetStaffFilter('all')">Tất cả giờ</button>
                                <button type="button" class="dash-mini-tab ${staffFilterMode === 'approved' ? 'active' : ''}" onclick="dashSetStaffFilter('approved')">Chỉ Đã duyệt</button>
                            </div>
                            <div class="dash-mini-tabs">
                                <button type="button" class="dash-mini-tab ${staffSortMode === 'total' ? 'active' : ''}" onclick="dashSetStaffSort('total')">Cao → Thấp</button>
                                <button type="button" class="dash-mini-tab ${staffSortMode === 'id' ? 'active' : ''}" onclick="dashSetStaffSort('id')">Mã GV</button>
                            </div>
                        </div>
                    </div>
                    <div class="dash-card-body">
                        <div class="dash-bar-legend" style="margin-bottom:10px;">
                            <span><i class="dash-dot" style="background:#8B1A1A; display:inline-block;"></i> Giảng trực tiếp</span>
                            <span><i class="dash-dot" style="background:#D97706; display:inline-block;"></i> Chấm thi / Quy đổi</span>
                            <span><i class="dash-dot" style="background:#2563EB; display:inline-block;"></i> Khảo thí khác</span>
                            <span><i class="dash-dot" style="background:#059669; display:inline-block;"></i> NCKH</span>
                        </div>
                        <div class="dash-staff-list">${rowsHTML}</div>
                    </div>
                </div>
            `;
        }

        // Góc nhìn riêng cho Giảng viên thường (bảo mật tuyệt đối — không lộ số liệu đồng nghiệp)
        const maxG = Math.max(10, ...m.personalGroups.map(g => g.hours));
        const gRows = m.personalGroups.length
            ? m.personalGroups.map(g => `
                <div class="dash-staff-row" style="grid-template-columns:195px 1fr 70px;" onclick="switchTab('logs')">
                    <div class="dash-staff-name">${esc(g.label)}</div>
                    <div class="dash-staff-track">
                        <div class="dash-staff-seg" style="width:${((g.hours / maxG) * 100).toFixed(1)}%; background:${g.color};"></div>
                    </div>
                    <div class="dash-staff-total">${fmtNum(g.hours, 1)}h</div>
                </div>
            `).join('')
            : `<div style="text-align:center; padding:18px; color:#64748B; font-size:12.5px;">Chưa có đầu việc tự nhập cá nhân. Bấm <strong>+ Tự nhập giờ</strong> để bắt đầu kê khai NCKH, NCTT, Chấm thi QĐ 988!</div>`;

        return `
            <div class="dash-card">
                <div class="dash-card-head">
                    <div>
                        <div class="dash-card-title">📌 Phân bổ Đầu việc tự nhập cá nhân (Bảo mật riêng)</div>
                        <div class="dash-card-sub">Thống kê theo từng nhóm công tác QĐ 988 của riêng bạn</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-primary" onclick="openLogModal()">+ Tự nhập giờ</button>
                </div>
                <div class="dash-card-body">
                    <div class="dash-staff-list">${gRows}</div>
                </div>
            </div>
        `;
    }

    function renderActionPanel(m, esc) {
        const panel = document.getElementById('dash-action-panel');
        if (!panel) return;
        const items = [];

        if (m.schedCounts.conflicts > 0) {
            items.push({
                ico: '🔴', bg: '#FEF2F2',
                title: `${m.schedCounts.conflicts} buổi cảnh báo trùng lịch`,
                meta: 'Bấm để mở Lịch giảng kiểm tra & đổi ĐG2 / DP',
                badge: 'badge-red', badgeTxt: 'Khẩn',
                action: `switchTab('schedule'); if(typeof setSchedView==='function') setSchedView('list');`
            });
        }
        if (m.schedCounts.pending > 0) {
            items.push({
                ico: '📤', bg: '#FFFBEB',
                title: `${m.schedCounts.pending} lịch giảng chờ Trưởng khoa duyệt`,
                meta: m.isPrivileged ? 'Bấm duyệt để cộng thẳng giờ giảng' : 'Đang chờ Trưởng khoa ký ban hành',
                badge: 'badge-amber', badgeTxt: 'Chờ duyệt',
                action: `switchTab('schedule');`
            });
        }
        if (m.pendingLogsCount > 0) {
            items.push({
                ico: '🧾', bg: '#EFF6FF',
                title: `${m.pendingLogsCount} đầu việc tự nhập chờ duyệt`,
                meta: 'Chấm thi, NCKH, NCTT, Dự giờ / Thao giảng',
                badge: 'badge-blue', badgeTxt: 'Đang chờ',
                action: `switchTab('logs');`
            });
        }
        if (m.schedCounts.draft > 0) {
            items.push({
                ico: '✏️', bg: '#F1F5F9',
                title: `${m.schedCounts.draft} bản nháp lịch giảng chưa trình ký`,
                meta: 'Rà soát đủ buổi & gửi trình Trưởng khoa',
                badge: 'badge-gray', badgeTxt: 'Nháp',
                action: `switchTab('schedule');`
            });
        }
        if (!items.length) {
            items.push({
                ico: '✅', bg: '#ECFDF5',
                title: 'Mọi hồ sơ đều đã sạch & sẵn sàng!',
                meta: 'Không có cảnh báo trùng hay hồ sơ tồn đọng.',
                badge: 'badge-green', badgeTxt: 'Ổn định',
                action: `switchTab('forms');`
            });
        }

        // Lối tắt nhanh tới 2 tiện ích hay dùng nhất
        items.push({
            ico: '📚', bg: '#FAF5FF',
            title: 'Rà soát Thư viện Giáo án & Slide (2 luồng)',
            meta: 'Kiểm tra các bài giảng còn khuyết thiếu học liệu',
            badge: 'badge-blue', badgeTxt: 'Mở ngay',
            action: `switchTab('lectures');`
        });

        panel.innerHTML = `
            <div class="dash-card-head">
                <div>
                    <div class="dash-card-title">⚡ Tâm điểm cần xử lý</div>
                    <div class="dash-card-sub">Tự động gom việc ưu tiên hôm nay</div>
                </div>
            </div>
            <div class="dash-card-body" style="justify-content:flex-start;">
                <div class="dash-action-list">
                    ${items.map(it => `
                        <div class="dash-action-item" onclick="${it.action}">
                            <div class="dash-action-left">
                                <span class="dash-action-ico" style="background:${it.bg};">${it.ico}</span>
                                <div style="min-width:0;">
                                    <div class="dash-action-title">${esc(it.title)}</div>
                                    <div class="dash-action-meta">${esc(it.meta)}</div>
                                </div>
                            </div>
                            <span class="badge ${it.badge}">${esc(it.badgeTxt)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 6. KẾT NỐI SỰ KIỆN TƯƠNG TÁC (HOVER HIGHLIGHT & TOOLTIP)
    // =========================================================================
    function bindDashboardInteractions() {
        // 1. Vòng tròn tiến độ tooltip
        document.querySelectorAll('.dash-gauge-item[data-tip]').forEach(el => {
            bindTooltip(el, el.getAttribute('data-tip'));
        });

        // 2. Đồng bộ tương tác Donut Slice <-> Legend Row
        const centerVal = document.getElementById('dash-donut-center-val');
        const centerLbl = document.getElementById('dash-donut-center-lbl');
        const defaultCenterVal = centerVal ? centerVal.textContent : '0h';
        const defaultCenterLbl = centerLbl ? centerLbl.textContent : '';

        const highlightDonut = (key, label, val, pct, active) => {
            document.querySelectorAll(`.dash-donut-slice[data-dkey="${key}"], .dash-legend-row[data-dkey="${key}"]`).forEach(n => {
                n.classList.toggle('is-hl', active);
            });
            if (centerVal && centerLbl) {
                if (active) {
                    centerVal.textContent = `${fmtNum(val, 1)}h`;
                    centerLbl.textContent = `${label} (${pct}%)`;
                } else {
                    centerVal.textContent = defaultCenterVal;
                    centerLbl.textContent = defaultCenterLbl;
                }
            }
        };

        document.querySelectorAll('.dash-donut-slice, .dash-legend-row').forEach(el => {
            const k = el.getAttribute('data-dkey');
            const l = el.getAttribute('data-dlabel');
            const v = Number(el.getAttribute('data-dval')) || 0;
            const p = Number(el.getAttribute('data-dpct')) || 0;
            el.addEventListener('mouseenter', () => highlightDonut(k, l, v, p, true));
            el.addEventListener('mouseleave', () => highlightDonut(k, l, v, p, false));
        });

        // 3. Cột 12 tháng tooltip
        document.querySelectorAll('#dash-monthly-svg .dash-col-rect[data-mtip]').forEach(el => {
            bindTooltip(el, el.getAttribute('data-mtip'));
        });

        // 4. Thanh 13 GV tooltip
        document.querySelectorAll('.dash-staff-row[data-stip]').forEach(el => {
            bindTooltip(el, el.getAttribute('data-stip'));
        });
    }

    // =========================================================================
    // 7. VẼ TOÀN BỘ DASHBOARD & CÁC HÀM ĐIỀU KHIỂN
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

            // Cập nhật nút & banner Demo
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
                ${renderWorkflowHTML(m, esc)}
                <div class="dash-row dash-row-1">
                    ${renderRadialGaugesHTML(m, esc)}
                    ${renderDonutHTML(m, esc)}
                </div>
                <div class="dash-row dash-row-2">
                    ${renderMonthlyChartHTML(m)}
                    ${renderCampusAndRepoHTML(m, esc)}
                </div>
                <div class="dash-row dash-row-full">
                    ${renderRoleBottomChartHTML(m, esc)}
                </div>
            `;

            renderActionPanel(m, esc);
            bindDashboardInteractions();
        } catch (err) {
            console.warn('[addon-dashboard.js] Lỗi hiển thị Dashboard:', err);
        } finally {
            isRendering = false;
        }
    }

    function scheduleDashboardRender(delay) {
        clearTimeout(renderDebounce);
        renderDebounce = setTimeout(renderDashboard, delay !== undefined ? delay : 60);
    }

    function dashToggleDemo() {
        isDemoMode = !isDemoMode;
        hideTooltip();
        renderDashboard();
        const APP = window.KHOA_APP;
        if (APP && APP.showToast) {
            APP.showToast(isDemoMode
                ? '👁️ Đang bật chế độ Xem thử số liệu mẫu (không ảnh hưởng dữ liệu thật).'
                : '📊 Đã quay về hiển thị Số liệu thật từ Google Sheets.');
        }
    }

    function dashSetMonthMode(mode) {
        monthRangeMode = mode === 'quarter' ? 'quarter' : 'year';
        renderDashboard();
    }

    function dashSetStaffSort(mode) {
        staffSortMode = mode === 'id' ? 'id' : 'total';
        renderDashboard();
    }

    function dashSetStaffFilter(mode) {
        staffFilterMode = mode === 'approved' ? 'approved' : 'all';
        renderDashboard();
    }

    // =========================================================================
    // 8. KHỞI TẠO AN TOÀN & GẮN THEO DÕI CẬP NHẬT TỰ ĐỘNG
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

        injectDashStyles();
        ensureDashboardDOM();

        Object.assign(window, {
            dashToggleDemo,
            dashSetMonthMode,
            dashSetStaffSort,
            dashSetStaffFilter,
            renderDashboard
        });

        // Bọc các hàm cập nhật chính để biểu đồ luôn làm mới đồng bộ
        ['renderAll', 'switchTab', 'saveLog', 'deleteLog', 'toggleLogStatus', 'quickApproveLog', 'setScheduleStatus', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(fnName => {
            const orig = window[fnName];
            if (typeof orig === 'function' && !orig.__wrappedDash) {
                const wrapped = function () {
                    const res = orig.apply(this, arguments);
                    scheduleDashboardRender(45);
                    return res;
                };
                wrapped.__wrappedDash = true;
                window[fnName] = wrapped;
            }
        });

        // Theo dõi #ov-progress-list khi dữ liệu từ Google Sheets tải xong
        const progList = document.getElementById('ov-progress-list');
        if (progList && typeof MutationObserver !== 'undefined') {
            const obs = new MutationObserver(() => {
                if (!isRendering) scheduleDashboardRender(80);
            });
            obs.observe(progList, { childList: true, subtree: true, characterData: true });
        }

        // Ẩn tooltip khi cuộn trang
        const scrollWrap = document.getElementById('shell-scroll');
        if (scrollWrap) {
            scrollWrap.addEventListener('scroll', hideTooltip, { passive: true });
        }
        window.addEventListener('scroll', hideTooltip, { passive: true });

        scheduleDashboardRender(80);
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
        console.error('[addon-dashboard.js] Lỗi khởi tạo:', err);
    }
})();