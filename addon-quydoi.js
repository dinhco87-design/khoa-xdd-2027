/**
 * =========================================================================
 * GÓI MỞ RỘNG: TỰ NHẬP GIỜ QUY ĐỔI CHẤM THI (addon-quydoi.js — v2.1 FULL)
 * Căn cứ Quy định 988-QĐ/HVCTQG — Khoa Xây dựng Đảng (Gia Lai, 2027)
 * =========================================================================
 * Bản đầy đủ 100% (tự chạy độc lập, song song với addon-lichgiang.js & addon-auth.js)
 *
 * Cách tích hợp lên GitHub Pages:
 *   1. Tải đè tệp "addon-quydoi.js" này lên kho GitHub (cùng cấp với index.html).
 *   2. Ở cuối tệp index.html (ngay trước thẻ </body>), đặt phiên bản mới:
 *        <script src="addon-lichgiang.js?v=5"></script>
 *        <script src="addon-auth.js?v=1"></script>
 *        <script src="addon-quydoi.js?v=3"></script>
 *
 * Tính năng đã tích hợp đầy đủ:
 *   1. Gỡ bỏ hoàn toàn nút rời trùng lặp — chỉ dùng duy nhất nút "+ Tự nhập giờ" /
 *      "+ Tự nhập đầu việc" sẵn có của App.
 *   2. Tự kiểm tra & chuẩn hóa đủ 4 hạng mục chấm thi trong ô chọn Hạng mục gốc:
 *      - Chấm thi Hết phần (QĐ 988: a–d)      [value: "Chấm thi"]
 *      - Chấm Thu hoạch NCTT (QĐ 988: đ)       [value: "Chấm Thu hoạch"]
 *      - Chấm thi Tốt nghiệp (QĐ 988: a–d)     [value: "Chấm thi TN"]
 *      - Chấm Khóa luận TN (QĐ 988: e)         [value: "Chấm KLTN"]
 *   3. Khi chọn 1 trong 4 hạng mục trên, bảng tính QĐ 988 (a–e) cùng ô Lớp,
 *      Số bài, Số người chấm, Số lượt chấm, Hệ số, Số QĐ, Link & Tải tệp
 *      tự động mở NGAY BÊN TRONG cùng 1 hộp thoại (không mở cửa sổ khác).
 *   4. Khi đổi sang hạng mục khác (NCKH, NCTT, Ra đề, Coi thi, Dự giờ...),
 *      bảng tính tự thu gọn và trả lại nguyên vẹn form gốc.
 *   5. Hỗ trợ nén ảnh chụp tự động, xem trước tệp đính kèm trên lớp phủ riêng
 *      (không mất dữ liệu đang gõ), Lưu & Nhập tiếp cùng QĐ, Sửa bản ghi cũ
 *      ngay trong form "+ Tự nhập", Khung KPI lọc nhanh & Xuất Excel (.xls).
 * =========================================================================
 */
(function () {
    'use strict';

    // Mã 3 giảng viên kiêm giảng tách khỏi nhóm 13 GV cơ hữu Khoa XDĐ
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Giới hạn dung lượng tệp đính kèm trực tiếp vào Google Sheets
    const MAX_FILE_BYTES = 900 * 1024; // ~900 KB
    const IMG_MAX_WIDTH = 1400;
    const IMG_JPEG_QUALITY = 0.72;

    // 4 mã hạng mục chấm thi khớp 100% với index.html (value gốc giữ nguyên)
    const REQUIRED_QD_OPTIONS = [
        { value: 'Chấm thi', label: 'Chấm thi Hết phần (QĐ 988: a–d)', afterValue: 'Coi/Giám sát thi' },
        { value: 'Chấm Thu hoạch', label: 'Chấm Thu hoạch NCTT (QĐ 988: đ)', afterValue: 'Hướng dẫn NCTT' },
        { value: 'Chấm thi TN', label: 'Chấm thi Tốt nghiệp (QĐ 988: a–d)', afterValue: 'UVHĐ chấm TN' },
        { value: 'Chấm KLTN', label: 'Chấm Khóa luận TN (QĐ 988: e)', afterValue: 'UVHĐ chấm KL' }
    ];

    const QD_GROUPS = new Set(REQUIRED_QD_OPTIONS.map(o => o.value));

    const CATEGORY_LABELS = {
        'Chấm thi': 'Chấm thi Hết phần',
        'Chấm Thu hoạch': 'Chấm Thu hoạch NCTT',
        'Chấm thi TN': 'Chấm thi Tốt nghiệp',
        'Chấm KLTN': 'Chấm Khóa luận TN'
    };

    // Danh mục 6 quy định tính giờ chấm thi theo QĐ 988-QĐ/HVCTQG
    const QD_RULES = [
        {
            key: 'a',
            code: 'a)',
            shortTitle: 'Thi viết (4–6 bài/1h)',
            title: 'Chấm thi viết (Hết phần / Tốt nghiệp)',
            regulation: 'Chấm từ 4 đến 6 bài thi viết tính 1,0 giờ chuẩn/lượt (mặc định chấm 2 lượt, mỗi lượt 1 người).',
            itemLabel: 'Tổng số bài thi viết',
            itemUnit: 'bài',
            factorLabel: 'Hệ số (4 – 6 bài = 1h/lượt)',
            factorMode: 'divisor', // (Tổng bài / Số người * Số lượt) / Hệ số
            factorMin: 4,
            factorMax: 6,
            factorStep: 0.5,
            defaultFactor: 4,
            lockedFactor: false,
            presets: [4, 5, 6],
            defaultGraders: 2,
            defaultRounds: 2
        },
        {
            key: 'b',
            code: 'b)',
            shortTitle: 'Vấn đáp (0,5h/HV)',
            title: 'Chấm thi vấn đáp',
            regulation: 'Chấm thi vấn đáp: 1 học viên tính 0,5 giờ chuẩn/người (có thể chỉnh Số người / Số lượt theo hội đồng thực tế).',
            itemLabel: 'Tổng số học viên',
            itemUnit: 'HV',
            factorLabel: 'Định mức (giờ chuẩn / HV / người)',
            factorMode: 'multiplier', // (Số HV / Số người * Số lượt) * Định mức
            factorMin: 0.5,
            factorMax: 0.5,
            factorStep: 0.1,
            defaultFactor: 0.5,
            lockedFactor: true,
            presets: [0.5],
            defaultGraders: 2,
            defaultRounds: 2
        },
        {
            key: 'c',
            code: 'c)',
            shortTitle: 'Trắc nghiệm (8–10 bài/1h)',
            title: 'Chấm thi trắc nghiệm',
            regulation: 'Chấm thi trắc nghiệm từ 8 đến 10 bài tính 1,0 giờ chuẩn/người.',
            itemLabel: 'Tổng số bài trắc nghiệm',
            itemUnit: 'bài',
            factorLabel: 'Hệ số (8 – 10 bài = 1h/người)',
            factorMode: 'divisor',
            factorMin: 8,
            factorMax: 10,
            factorStep: 0.5,
            defaultFactor: 8,
            lockedFactor: false,
            presets: [8, 9, 10],
            defaultGraders: 2,
            defaultRounds: 2
        },
        {
            key: 'd',
            code: 'd)',
            shortTitle: 'Theo nhóm (1,0–1,5h/nhóm)',
            title: 'Chấm bài thi theo nhóm',
            regulation: 'Chấm bài thi theo nhóm được tính từ 1,0 đến 1,5 giờ chuẩn/nhóm.',
            itemLabel: 'Tổng số nhóm thi',
            itemUnit: 'nhóm',
            factorLabel: 'Định mức (1,0 – 1,5 giờ / nhóm)',
            factorMode: 'multiplier',
            factorMin: 1.0,
            factorMax: 1.5,
            factorStep: 0.1,
            defaultFactor: 1.0,
            lockedFactor: false,
            presets: [1.0, 1.25, 1.5],
            defaultGraders: 2,
            defaultRounds: 2
        },
        {
            key: 'dd',
            code: 'đ)',
            shortTitle: 'Thu hoạch NCTT (4 bài/1h)',
            title: 'Chấm bài thu hoạch nghiên cứu thực tế',
            regulation: 'Chấm 4 bài thu hoạch nghiên cứu thực tế tính 1,0 giờ chuẩn/lượt (mặc định chấm 2 lượt, mỗi lượt 1 người).',
            itemLabel: 'Tổng số bài thu hoạch',
            itemUnit: 'bài',
            factorLabel: 'Hệ số cố định (4 bài = 1h/lượt)',
            factorMode: 'divisor',
            factorMin: 4,
            factorMax: 4,
            factorStep: 1,
            defaultFactor: 4,
            lockedFactor: true,
            presets: [4],
            defaultGraders: 2,
            defaultRounds: 2
        },
        {
            key: 'e',
            code: 'e)',
            shortTitle: 'Khóa luận TN (2,0h/KL)',
            title: 'Chấm khóa luận tốt nghiệp',
            regulation: 'Chấm khóa luận tốt nghiệp: 1 khóa luận tính 2,0 giờ chuẩn/lượt (mặc định 2 lượt, mỗi lượt 1 người).',
            itemLabel: 'Tổng số khóa luận',
            itemUnit: 'KL',
            factorLabel: 'Định mức cố định (2,0 giờ / KL / lượt)',
            factorMode: 'multiplier',
            factorMin: 2.0,
            factorMax: 2.0,
            factorStep: 0.5,
            defaultFactor: 2.0,
            lockedFactor: true,
            presets: [2.0],
            defaultGraders: 2,
            defaultRounds: 2
        }
    ];

    // Biến trạng thái nội bộ
    let isInitialized = false;
    let initAttempts = 0;
    let activeRuleKey = 'a';
    let activeEditLogId = null;
    let lastSelectedGroup = '';
    let isEnhancingLogs = false;
    let isModalMutating = false;
    let stagedFile = null; // { name, type, size, dataUrl }
    let detectedSchema = null;
    let logsObserverTimer = null;
    let modalCheckTimer = null;
    let isInlineQdActive = false;
    let isHydratingEdit = false;
    let pendingEditLogObj = null;
    let pendingForceRuleKey = null;
    let pendingForceGroup = null;
    let savedInlineDraft = null;
    let origModalTitleText = '';
    let origSaveBtnText = '';

    // =========================================================================
    // 1. NẠP CSS CHO BẢNG TÍNH QĐ 988, KPI THỐNG KÊ & LỚP PHỦ XEM TRƯỚC TỆP
    // =========================================================================
    function injectQdStyles() {
        if (document.getElementById('addon-quydoi-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-quydoi-css';
        style.textContent = `
            .modal-box.qd-modal-wide {
                max-width: 780px !important;
                width: min(780px, 100%);
            }

            /* Khung tổng hợp KPI Giờ quy đổi Chấm thi (Tab Tự nhập) */
            .qd-summary-panel {
                background: #FFFFFF;
                border: 1px solid var(--border, #E2E8F0);
                border-top: 3px solid var(--red, #8B1A1A);
                border-radius: 10px;
                margin-bottom: 14px;
                overflow: hidden;
                box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
            }
            .qd-summary-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 10px 14px;
                background: #F8FAFC;
                border-bottom: 1px solid var(--border, #E2E8F0);
            }
            .qd-summary-title {
                font-size: 13px;
                font-weight: 800;
                color: var(--navy, #0F172A);
            }
            .qd-kpi-row {
                display: grid;
                grid-template-columns: repeat(5, minmax(0, 1fr));
                border-bottom: 1px solid var(--border, #E2E8F0);
            }
            .qd-kpi-item {
                padding: 11px 12px;
                border-right: 1px solid var(--border, #E2E8F0);
                min-width: 0;
            }
            .qd-kpi-item:last-child { border-right: none; }
            .qd-kpi-item.is-clickable {
                cursor: pointer;
                transition: background 0.15s ease, box-shadow 0.15s ease;
            }
            .qd-kpi-item.is-clickable:hover {
                background: #FEF2F2;
            }
            .qd-kpi-item.is-active {
                background: #FEF3C7 !important;
                box-shadow: inset 0 -3px 0 var(--red, #8B1A1A);
            }
            .qd-kpi-lbl {
                font-size: 10.5px;
                font-weight: 700;
                text-transform: uppercase;
                color: #64748B;
                letter-spacing: 0.25px;
            }
            .qd-kpi-val {
                font-size: 19px;
                font-weight: 800;
                color: var(--navy, #0F172A);
                margin: 2px 0;
                line-height: 1.2;
            }
            .qd-kpi-val.is-main {
                color: var(--red, #8B1A1A);
                font-size: 21px;
            }
            .qd-kpi-sub {
                font-size: 11px;
                color: #64748B;
            }
            .qd-summary-foot {
                padding: 7px 14px;
                background: #FFFBEB;
                font-size: 11.5px;
                color: #78350F;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }

            /* Khung tính giờ QĐ 988 nhúng trực tiếp bên trong form "+ Tự nhập" gốc */
            .qd-inline-box {
                margin: 10px 0 12px;
                padding: 12px;
                background: #FFFFFF;
                border: 1.5px solid #E2E8F0;
                border-top: 3px solid var(--red, #8B1A1A);
                border-radius: 10px;
                box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
            }
            .qd-inline-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                margin-bottom: 8px;
                padding-bottom: 6px;
                border-bottom: 1px dashed #CBD5E1;
            }
            .qd-inline-title {
                font-size: 12.5px;
                font-weight: 800;
                color: var(--red, #8B1A1A);
            }
            .qd-rule-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 6px;
                margin-bottom: 8px;
            }
            .qd-rule-card {
                text-align: left;
                padding: 7px 9px;
                border: 1.5px solid #CBD5E1;
                border-radius: 8px;
                background: #F8FAFC;
                cursor: pointer;
                transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
            }
            .qd-rule-card:hover {
                border-color: var(--red, #8B1A1A);
                background: #FEF2F2;
            }
            .qd-rule-card.active {
                background: var(--red, #8B1A1A);
                border-color: var(--gold, #D4AF37);
                color: #FFFFFF;
                box-shadow: 0 2px 6px rgba(139, 26, 26, 0.25);
            }
            .qd-rule-code {
                font-size: 10.5px;
                font-weight: 800;
                opacity: 0.85;
            }
            .qd-rule-name {
                font-size: 11.5px;
                font-weight: 700;
                line-height: 1.25;
                margin-top: 2px;
            }
            .qd-reg-box {
                padding: 7px 10px;
                margin-bottom: 10px;
                border-radius: 7px;
                background: #EFF6FF;
                border: 1px solid #BFDBFE;
                color: #1E3A8A;
                font-size: 11.5px;
                line-height: 1.4;
            }
            .qd-form-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 9px;
                margin-bottom: 10px;
            }
            .qd-calc-grid {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 8px;
                margin-bottom: 8px;
            }
            .qd-preset-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px;
                margin-top: 4px;
            }
            .qd-preset-btn {
                padding: 2px 7px;
                font-size: 11px;
                font-weight: 700;
                border-radius: 999px;
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
            }
            .qd-preset-btn:hover {
                border-color: var(--red, #8B1A1A);
                color: var(--red, #8B1A1A);
            }
            .qd-preset-btn.active {
                background: var(--red, #8B1A1A);
                border-color: var(--red, #8B1A1A);
                color: #FFFFFF;
            }
            .qd-warn-inline {
                display: none;
                padding: 7px 10px;
                margin-bottom: 8px;
                border-radius: 7px;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                color: #991B1B;
                font-size: 11.5px;
                font-weight: 700;
            }
            .qd-warn-inline.show { display: block; }

            .qd-result-card {
                background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
                color: #FFFFFF;
                border-radius: 10px;
                border-left: 4px solid #D4AF37;
                padding: 11px 14px;
                margin-bottom: 10px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
            }
            .qd-result-main {
                font-size: 22px;
                font-weight: 800;
                color: #FDE68A;
                line-height: 1.2;
            }
            .qd-result-formula {
                font-size: 11.5px;
                color: #CBD5E1;
                margin-top: 2px;
            }
            .qd-result-side {
                text-align: right;
                font-size: 11.5px;
                color: #E2E8F0;
                line-height: 1.5;
            }

            .qd-evidence-box {
                background: #F8FAFC;
                border: 1px dashed #94A3B8;
                border-radius: 9px;
                padding: 10px 11px;
                margin-bottom: 10px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .qd-evidence-title {
                font-size: 12px;
                font-weight: 800;
                color: var(--navy, #0F172A);
            }
            .qd-upload-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 9px;
                align-items: start;
            }
            .qd-file-drop {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .qd-file-chip {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
                padding: 5px 8px;
                background: #ECFDF5;
                border: 1px solid #6EE7B7;
                color: #065F46;
                border-radius: 7px;
                font-size: 11.5px;
                font-weight: 600;
            }

            .qd-save-next-btn {
                margin-top: 7px;
                width: 100%;
            }

            /* Chi tiết QĐ 988 bổ sung trên bảng nhật ký */
            .qd-row-meta {
                margin-top: 4px;
                padding: 4px 7px;
                background: #F8FAFC;
                border-left: 2.5px solid var(--red, #8B1A1A);
                border-radius: 4px;
                font-size: 11px;
                color: #475569;
                line-height: 1.4;
            }
            .qd-row-meta code {
                background: #E2E8F0;
                padding: 1px 4px;
                border-radius: 4px;
                font-size: 10.5px;
                color: #0F172A;
            }
            .qd-proof-chip {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                margin: 2px 3px 0 0;
                padding: 2px 7px;
                border-radius: 999px;
                font-size: 11px;
                font-weight: 700;
                text-decoration: none;
                border: 1px solid #93C5FD;
                background: #EFF6FF;
                color: #1D4ED8;
            }
            .qd-proof-chip.is-file {
                border-color: #6EE7B7;
                background: #ECFDF5;
                color: #047857;
                cursor: pointer;
            }

            /* Lớp phủ xem trước tệp đính kèm (độc lập, không làm mất form đang gõ) */
            .qd-preview-overlay {
                display: none;
                position: fixed;
                inset: 0;
                z-index: 10050;
                background: rgba(15, 23, 42, 0.78);
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .qd-preview-overlay.open { display: flex; }
            .qd-preview-box {
                width: min(920px, 100%);
                max-height: 92vh;
                background: #FFFFFF;
                border-radius: 12px;
                border-top: 3px solid #D4AF37;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
            }
            .qd-preview-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 10px 14px;
                background: #0F172A;
                color: #FFFFFF;
            }
            .qd-preview-body {
                padding: 12px;
                overflow: auto;
                max-height: calc(92vh - 56px);
                background: #F1F5F9;
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 220px;
            }
            .qd-preview-body img {
                max-width: 100%;
                max-height: 78vh;
                object-fit: contain;
                border-radius: 6px;
                background: #FFFFFF;
            }
            .qd-preview-body iframe {
                width: 100%;
                height: 76vh;
                border: none;
                border-radius: 6px;
                background: #FFFFFF;
            }

            @media (max-width: 768px) {
                .qd-kpi-row {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .qd-kpi-item {
                    border-bottom: 1px solid var(--border, #E2E8F0);
                }
                .qd-kpi-item:nth-child(2n) { border-right: none; }
                .qd-kpi-item:last-child {
                    grid-column: 1 / -1;
                    border-right: none;
                    border-bottom: none;
                }
                .qd-rule-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .qd-form-grid,
                .qd-upload-grid {
                    grid-template-columns: 1fr;
                }
                .qd-calc-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .qd-result-side {
                    text-align: left;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH CHUNG (ĐỊNH DẠNG, XÁC THỰC LINK, CÔNG THỨC QĐ 988)
    // =========================================================================
    function getRuleByKey(key) {
        return QD_RULES.find(r => r.key === key) || QD_RULES[0];
    }

    function fmtNumVN(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 2;
        const rounded = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
        return rounded.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function sanitizeHttpUrl(raw) {
        const s = String(raw || '').trim();
        if (!s) return '';
        if (/^https?:\/\/\S+/i.test(s)) return s;
        if (/^www\.\S+/i.test(s)) return 'https://' + s;
        return '';
    }

    function formatBytes(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
        return (n / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function computeConversion(params) {
        const rule = getRuleByKey(params && params.ruleKey);
        const totalPapers = Math.max(0, Number(params && params.totalPapers) || 0);
        const gradersCount = Math.max(1, Math.round(Number(params && params.gradersCount) || rule.defaultGraders));
        const rounds = Math.max(1, Math.round(Number(params && params.rounds) || rule.defaultRounds));
        let factor = Number(params && params.factor);
        if (!isFinite(factor) || factor <= 0) factor = rule.defaultFactor;

        const roundsPerPerson = (totalPapers / gradersCount) * rounds;
        let personalHours = 0;
        let formulaText = '';

        if (rule.factorMode === 'divisor') {
            personalHours = roundsPerPerson / factor;
            formulaText = `(${fmtNumVN(totalPapers, 1)} ÷ ${fmtNumVN(gradersCount, 0)} × ${fmtNumVN(rounds, 0)}) ÷ ${fmtNumVN(factor, 2)}`;
        } else {
            personalHours = roundsPerPerson * factor;
            formulaText = `(${fmtNumVN(totalPapers, 1)} ÷ ${fmtNumVN(gradersCount, 0)} × ${fmtNumVN(rounds, 0)}) × ${fmtNumVN(factor, 2)}`;
        }

        personalHours = Math.round(personalHours * 100) / 100;
        const totalTeamHours = Math.round(personalHours * gradersCount * 100) / 100;
        const outOfRange = !rule.lockedFactor && (factor < rule.factorMin - 0.001 || factor > rule.factorMax + 0.001);

        return {
            rule,
            totalPapers,
            gradersCount,
            rounds,
            factor,
            roundsPerPerson,
            personalHours,
            totalTeamHours,
            formulaText,
            outOfRange
        };
    }

    function detectSchema(st) {
        if (detectedSchema) return detectedSchema;
        const s = {
            detailKey: 'detail',
            hoursKey: 'qty',
            docNoKey: 'docNo',
            proofUrlKey: 'proofUrl',
            proofNameKey: 'proofFileName',
            proofDataKey: 'proofFileData'
        };
        const logs = (st && Array.isArray(st.logs)) ? st.logs : [];
        const sample = logs.find(l => l && !l.qdCalc) || logs[0];
        if (sample && typeof sample === 'object') {
            if ('content' in sample && !('detail' in sample)) s.detailKey = 'content';
            else if ('note' in sample && !('detail' in sample)) s.detailKey = 'note';

            if ('hours' in sample && !('qty' in sample)) s.hoursKey = 'hours';
            else if ('amount' in sample && !('qty' in sample)) s.hoursKey = 'amount';
            else if ('value' in sample && !('qty' in sample)) s.hoursKey = 'value';

            if ('decisionNo' in sample && !('docNo' in sample)) s.docNoKey = 'decisionNo';
            else if ('proofRef' in sample && !('docNo' in sample)) s.docNoKey = 'proofRef';

            if ('proofLink' in sample && !('proofUrl' in sample)) s.proofUrlKey = 'proofLink';
            else if ('link' in sample && !('proofUrl' in sample)) s.proofUrlKey = 'link';

            if ('fileName' in sample && !('proofFileName' in sample)) s.proofNameKey = 'fileName';
            if ('fileData' in sample && !('proofFileData' in sample)) s.proofDataKey = 'fileData';
        }
        detectedSchema = s;
        return s;
    }

    // =========================================================================
    // 3. KHỞI CHẠY & KẾT NỐI VỚI window.KHOA_APP
    // =========================================================================
    function initQuyDoiAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 40) {
                setTimeout(initQuyDoiAddon, 200);
            } else {
                console.warn('[addon-quydoi.js] Chưa thấy dữ liệu KHOA_APP sau 8 giây chờ.');
            }
            return;
        }
        isInitialized = true;

        const {
            getState, saveState, closeModal, showToast, esc,
            formatDateLocalISO, getCurrentUser, isAdminOrTechSupport, renderAll
        } = APP;

        const schema = detectSchema(getState());
        injectQdStyles();

        function isCoreLecturer(l) {
            return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        }

        function getCoreLecturers() {
            const st = getState();
            return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
        }

        function canSelectAnyLecturer() {
            const u = getCurrentUser();
            return !!(u && (isAdminOrTechSupport(u) || u.isHead || u.isTech || u.id === 'GV01' || u.id === 'GV13'));
        }

        function getLogHours(lg) {
            if (!lg) return 0;
            if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
                return Number(lg.qdCalc.personalHours);
            }
            return Number(lg[schema.hoursKey]) || Number(lg.qty) || Number(lg.hours) || 0;
        }

        /**
         * Đảm bảo ô chọn Hạng mục có đủ 4 mục chấm thi QĐ 988 (giữ nguyên value gốc)
         */
        function ensureGroupOptionsAndLabels(sel) {
            if (!sel) return;
            REQUIRED_QD_OPTIONS.forEach(item => {
                let opt = Array.from(sel.options).find(o => o.value === item.value);
                if (opt) {
                    if (opt.textContent !== item.label) {
                        opt.textContent = item.label;
                    }
                } else {
                    opt = document.createElement('option');
                    opt.value = item.value;
                    opt.textContent = item.label;
                    const anchor = item.afterValue
                        ? Array.from(sel.options).find(o => o.value === item.afterValue)
                        : null;
                    if (anchor && anchor.nextSibling) {
                        sel.insertBefore(opt, anchor.nextSibling);
                    } else {
                        sel.appendChild(opt);
                    }
                }
            });
        }

        // =====================================================================
        // 4. GỠ NÚT RỜI TRÙNG LẶP & DỰNG KHUNG THỐNG KÊ KPI (LỌC + XUẤT EXCEL)
        // =====================================================================
        function ensureButtonsAndPanelDOM() {
            const oldOvBtn = document.getElementById('btn-qd-open-overview');
            if (oldOvBtn) oldOvBtn.remove();
            const oldLogBtn = document.getElementById('btn-qd-open-logs');
            if (oldLogBtn) oldLogBtn.remove();

            ensureGroupOptionsAndLabels(document.getElementById('log-filter-group'));

            const logsTab = document.getElementById('tab-logs');
            const logsPanel = logsTab ? logsTab.querySelector('.panel') : null;
            if (logsTab && logsPanel && !document.getElementById('qd-summary-panel')) {
                const box = document.createElement('div');
                box.id = 'qd-summary-panel';
                box.className = 'qd-summary-panel';
                logsTab.insertBefore(box, logsPanel);
            }
        }

        function renderQdSummaryPanel() {
            ensureButtonsAndPanelDOM();
            const box = document.getElementById('qd-summary-panel');
            if (!box) return;

            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const filterGvEl = document.getElementById('log-filter-gv');
            const filterGrpEl = document.getElementById('log-filter-group');
            const curGrp = filterGrpEl ? (filterGrpEl.value || 'ALL') : 'ALL';
            const canAll = canSelectAnyLecturer();
            const scopeGv = (canAll && filterGvEl) ? (filterGvEl.value || 'ALL') : u.id;

            const coreIds = new Set(getCoreLecturers().map(l => l.id));
            const matching = (st.logs || []).filter(lg => {
                if (!lg || !QD_GROUPS.has(lg.group)) return false;
                if (!coreIds.has(lg.gvId)) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            let hHetPhan = 0, hThuHoach = 0, hTotNghiep = 0, hKltn = 0;
            let cntHetPhan = 0, cntThuHoach = 0, cntTotNghiep = 0, cntKltn = 0;
            let hPending = 0;

            matching.forEach(lg => {
                const hrs = getLogHours(lg);
                if (lg.group === 'Chấm thi') { hHetPhan += hrs; cntHetPhan++; }
                else if (lg.group === 'Chấm Thu hoạch') { hThuHoach += hrs; cntThuHoach++; }
                else if (lg.group === 'Chấm thi TN') { hTotNghiep += hrs; cntTotNghiep++; }
                else if (lg.group === 'Chấm KLTN') { hKltn += hrs; cntKltn++; }
                if (lg.status !== 'Đã duyệt') hPending += hrs;
            });

            const total = hHetPhan + hThuHoach + hTotNghiep + hKltn;
            const scopeText = scopeGv === 'ALL'
                ? 'Toàn Khoa (13 GV cơ hữu)'
                : ((getCoreLecturers().find(l => l.id === scopeGv) || u).name || '');

            box.innerHTML = `
                <div class="qd-summary-head">
                    <div>
                        <div class="qd-summary-title">🧮 TỔNG HỢP GIỜ QUY ĐỔI CHẤM THI (Căn cứ QĐ 988-QĐ/HVCTQG)</div>
                        <div style="font-size:11.5px; color:#64748B;">Phạm vi: <strong>${esc(scopeText)}</strong> • Bấm <strong>+ Tự nhập đầu việc</strong> rồi chọn mục Chấm thi để tự động tính giờ</div>
                    </div>
                    <div class="toolbar">
                        ${QD_GROUPS.has(curGrp) ? `<button type="button" class="btn btn-sm" onclick="qdFilterByGroup('ALL')">✕ Bỏ lọc</button>` : ''}
                        <button type="button" class="btn btn-sm btn-green" onclick="qdExportExcel()">⬇ Xuất Excel (.xls)</button>
                    </div>
                </div>
                <div class="qd-kpi-row">
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm thi' ? 'is-active' : ''}" title="Chạm để lọc Chấm thi Hết phần" onclick="qdFilterByGroup('Chấm thi')">
                        <div class="qd-kpi-lbl">Chấm thi Hết phần</div>
                        <div class="qd-kpi-val">${fmtNumVN(hHetPhan, 2)}h</div>
                        <div class="qd-kpi-sub">${cntHetPhan} đợt (a, b, c, d)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm Thu hoạch' ? 'is-active' : ''}" title="Chạm để lọc Chấm Thu hoạch NCTT" onclick="qdFilterByGroup('Chấm Thu hoạch')">
                        <div class="qd-kpi-lbl">Chấm Thu hoạch NCTT</div>
                        <div class="qd-kpi-val">${fmtNumVN(hThuHoach, 2)}h</div>
                        <div class="qd-kpi-sub">${cntThuHoach} đợt (đ: 4 bài/1h)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm thi TN' ? 'is-active' : ''}" title="Chạm để lọc Chấm thi Tốt nghiệp" onclick="qdFilterByGroup('Chấm thi TN')">
                        <div class="qd-kpi-lbl">Chấm thi Tốt nghiệp</div>
                        <div class="qd-kpi-val">${fmtNumVN(hTotNghiep, 2)}h</div>
                        <div class="qd-kpi-sub">${cntTotNghiep} đợt (a, b, c, d)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm KLTN' ? 'is-active' : ''}" title="Chạm để lọc Chấm Khóa luận TN" onclick="qdFilterByGroup('Chấm KLTN')">
                        <div class="qd-kpi-lbl">Chấm Khóa luận TN</div>
                        <div class="qd-kpi-val">${fmtNumVN(hKltn, 2)}h</div>
                        <div class="qd-kpi-sub">${cntKltn} đợt (e: 2h/KL/lượt)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable" style="background:#FEF2F2;" title="Chạm để xem tất cả hạng mục" onclick="qdFilterByGroup('ALL')">
                        <div class="qd-kpi-lbl" style="color:#991B1B;">Tổng giờ chấm thi</div>
                        <div class="qd-kpi-val is-main">${fmtNumVN(total, 2)}h</div>
                        <div class="qd-kpi-sub">${hPending > 0 ? `Chờ duyệt: ${fmtNumVN(hPending, 2)}h` : `${matching.length} bản ghi`}</div>
                    </div>
                </div>
                <div class="qd-summary-foot">
                    <span><strong>Công thức QĐ 988:</strong> (Tổng số bài ÷ Số người chấm × Số lượt chấm) ÷ Hệ số &nbsp;|&nbsp; <em>Mục b (0,5h/HV), d (1,0–1,5h/nhóm), e (2,0h/KL): nhân định mức giờ</em></span>
                    <span style="font-size:11px; color:#64748B;">Chạm từng ô KPI để lọc nhanh</span>
                </div>
            `;
        }

        function qdFilterByGroup(groupVal) {
            const sel = document.getElementById('log-filter-group');
            if (!sel) return;
            sel.value = groupVal || 'ALL';
            sel.dispatchEvent(new Event('change'));
        }

        function qdQuickFilterExamLogs() {
            qdFilterByGroup('Chấm thi');
        }

        // =====================================================================
        // 5. HIỂN THỊ CHI TIẾT CÔNG THỨC, LINK, TỆP QĐ & NÚT SỬA TRÊN BẢNG
        // =====================================================================
        function enhanceLogsTableRows() {
            if (isEnhancingLogs) return;
            const tbody = document.getElementById('logs-table-body');
            if (!tbody) return;
            const st = getState();
            if (!st || !Array.isArray(st.logs)) return;

            isEnhancingLogs = true;
            try {
                const qdLogs = st.logs.filter(l => l && l.qdCalc && l.id);
                if (!qdLogs.length) return;

                const rows = Array.from(tbody.querySelectorAll('tr'));
                rows.forEach(tr => {
                    if (tr.getAttribute('data-qd-enhanced') === '1') return;

                    const html = tr.innerHTML || '';
                    const matched = qdLogs.find(l => html.includes(`'${l.id}'`) || html.includes(`"${l.id}"`));
                    if (!matched) return;

                    tr.setAttribute('data-qd-enhanced', '1');
                    const qd = matched.qdCalc;
                    const tds = tr.querySelectorAll('td');
                    if (tds.length < 8) return;

                    const detailCell = tds[3];
                    const ruleObj = getRuleByKey(qd.ruleKey);
                    const metaDiv = document.createElement('div');
                    metaDiv.className = 'qd-row-meta';
                    metaDiv.innerHTML = `
                        <div><strong>${esc(ruleObj.code)} ${esc(ruleObj.shortTitle)}</strong>${qd.className ? ` • Lớp: <strong>${esc(qd.className)}</strong>` : ''}</div>
                        <div>${fmtNumVN(qd.totalPapers, 1)} ${esc(ruleObj.itemUnit)} • ${fmtNumVN(qd.gradersCount, 0)} người • ${fmtNumVN(qd.rounds, 0)} lượt • ${ruleObj.factorMode === 'divisor' ? 'Hệ số ' : 'Định mức '}${fmtNumVN(qd.factor, 2)}</div>
                        <div><code>${esc(qd.formulaText)} = ${fmtNumVN(qd.personalHours, 2)}h</code></div>
                    `;
                    detailCell.appendChild(metaDiv);

                    const proofCell = tds[4];
                    const chips = [];
                    const existingTxt = proofCell.textContent || '';
                    if (qd.decisionNo && !existingTxt.includes(qd.decisionNo)) {
                        chips.push(`<div style="font-size:11px; font-weight:700; color:#334155; margin-bottom:2px;">📄 ${esc(qd.decisionNo)}</div>`);
                    }
                    const safeUrl = sanitizeHttpUrl(qd.proofUrl);
                    const hasUrlAlready = safeUrl && Array.from(proofCell.querySelectorAll('a')).some(a => (a.getAttribute('href') || '').trim() === safeUrl);
                    if (safeUrl && !hasUrlAlready) {
                        chips.push(`<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="qd-proof-chip">↗ Link QĐ/DS</a>`);
                    }
                    if (qd.proofFileData) {
                        chips.push(`<button type="button" class="qd-proof-chip is-file" onclick="qdPreviewExistingLogFile('${esc(matched.id)}')">📎 ${esc((qd.proofFileName || 'Xem tệp').slice(0, 22))}</button>`);
                    }
                    if (chips.length) {
                        const proofWrap = document.createElement('div');
                        proofWrap.innerHTML = chips.join('');
                        proofCell.appendChild(proofWrap);
                    }

                    const qtyCell = tds[5];
                    if (qtyCell && qd.personalHours > 0) {
                        qtyCell.innerHTML = `<strong>${fmtNumVN(qd.personalHours, 2)} giờ</strong>`;
                    }

                    const actCell = tds[tds.length - 1];
                    const u = getCurrentUser();
                    const canEditThis = !!(u && (canSelectAnyLecturer() || (matched.gvId === u.id && matched.status !== 'Đã duyệt')));
                    if (canEditThis && !actCell.querySelector('.btn-qd-edit')) {
                        const editBtn = document.createElement('button');
                        editBtn.type = 'button';
                        editBtn.className = 'btn-icon btn-qd-edit';
                        editBtn.title = 'Mở lại & chỉnh sửa ngay trong hộp thoại Tự nhập';
                        editBtn.textContent = '✏️';
                        editBtn.style.marginRight = '3px';
                        editBtn.onclick = () => qdEditLog(matched.id);
                        actCell.insertBefore(editBtn, actCell.firstChild);
                    }
                });
            } catch (err) {
                console.warn('[addon-quydoi.js] Lỗi hiển thị chi tiết QĐ 988:', err);
            } finally {
                isEnhancingLogs = false;
            }
        }

        // =====================================================================
        // 6. TÍCH HỢP TRỰC TIẾP BẢNG TÍNH QĐ 988 VÀO HỘP THOẠI "+ TỰ NHẬP" GỐC
        // =====================================================================
        function setModalWideQd(isWide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('qd-modal-wide', !!isWide);
        }

        /**
         * Tự động dò tìm chính xác các ô điều khiển bên trong form "+ Tự nhập" gốc
         * (chỉ nhận diện là form Tự nhập khi thấy ô select có chứa option "Chấm thi")
         */
        function findLogModalControls(body) {
            if (!body) return null;
            const notInsideQd = el => el && !el.closest('#qd-inline-box');

            const allSelects = Array.from(body.querySelectorAll('select')).filter(notInsideQd);
            const grpSel = allSelects.find(s =>
                Array.from(s.options).some(o => o.value === 'Chấm thi' || o.value === 'Chấm Thu hoạch' || o.value === 'Chấm KLTN')
            ) || null;
            if (!grpSel) return null;

            const gvEl = Array.from(body.querySelectorAll('select[id*="gv"], input[id*="gv"]')).find(notInsideQd)
                || allSelects.find(s => s !== grpSel && /gv|lect/i.test(s.id || ''))
                || null;

            const dateCandidates = Array.from(body.querySelectorAll('input[type="date"]')).filter(notInsideQd);
            const dateEl = dateCandidates.find(d => !/from|to/i.test(d.id || '')) || dateCandidates[0] || null;

            const detailEl = Array.from(body.querySelectorAll(
                'textarea[id*="detail"], input[id*="detail"], input[id*="content"], textarea, input[id*="note"]'
            )).find(notInsideQd) || null;

            const qtyCandidates = Array.from(body.querySelectorAll('input[type="number"]')).filter(notInsideQd);
            const qtyEl = qtyCandidates.find(i => /qty|hour|amount|val|num/i.test(i.id || '')) || qtyCandidates[0] || null;

            const unitEl = Array.from(body.querySelectorAll('input[id*="unit"], select[id*="unit"]')).find(notInsideQd) || null;

            const proofBoxes = Array.from(body.querySelectorAll('.proof-upload-box')).filter(notInsideQd);

            const extraEvidenceInputs = Array.from(body.querySelectorAll(
                'input[id*="proof"], input[id*="doc"], input[id*="ref"], input[id*="link"], input[id*="url"], input[type="file"]'
            )).filter(el => notInsideQd(el) && el !== grpSel && el !== gvEl && el !== dateEl && el !== detailEl && el !== qtyEl);

            const dynamicBoxes = Array.from(body.querySelectorAll(
                '[id*="nckh"], [id*="nctt"], [id*="log-extra"], [id*="log-dynamic"], [id*="log-special"]'
            )).filter(el => notInsideQd(el) && !el.contains(grpSel) && !(gvEl && el.contains(gvEl)) && !(dateEl && el.contains(dateEl)));

            let saveBtn = Array.from(body.querySelectorAll('button[onclick*="saveLog"]')).find(notInsideQd) || null;
            if (!saveBtn) {
                const primaries = Array.from(body.querySelectorAll('button.btn-primary'))
                    .filter(el => notInsideQd(el) && el.id !== 'btn-qd-save-next');
                saveBtn = primaries[primaries.length - 1] || null;
            }

            return { grpSel, gvEl, dateEl, detailEl, qtyEl, unitEl, proofBoxes, extraEvidenceInputs, dynamicBoxes, saveBtn };
        }

        function hideFieldSafely(target, ctrls) {
            if (!target || target.id === 'qd-inline-box' || target.closest('#qd-inline-box')) return;
            if (target.contains(ctrls.grpSel)) return;
            if (ctrls.gvEl && target.contains(ctrls.gvEl)) return;
            if (ctrls.dateEl && target.contains(ctrls.dateEl)) return;
            if (ctrls.saveBtn && target.contains(ctrls.saveBtn)) return;
            if (target.getAttribute('data-qd-hidden') === '1') return;

            target.setAttribute('data-qd-prev-display', target.style.display || '');
            target.setAttribute('data-qd-hidden', '1');
            target.style.display = 'none';
        }

        function restoreHiddenOriginalFields(body) {
            if (!body) return;
            body.querySelectorAll('[data-qd-hidden="1"]').forEach(el => {
                const prev = el.getAttribute('data-qd-prev-display') || '';
                el.style.display = prev;
                el.removeAttribute('data-qd-hidden');
                el.removeAttribute('data-qd-prev-display');
            });
        }

        function snapshotInlineDraft() {
            const box = document.getElementById('qd-inline-box');
            if (!box) return;
            savedInlineDraft = {
                ruleKey: activeRuleKey,
                className: (document.getElementById('qd-class') || {}).value || '',
                subject: (document.getElementById('qd-subject') || {}).value || '',
                note: (document.getElementById('qd-note') || {}).value || '',
                totalPapers: (document.getElementById('qd-papers') || {}).value || '',
                gradersCount: (document.getElementById('qd-graders') || {}).value || '',
                rounds: (document.getElementById('qd-rounds') || {}).value || '',
                factor: (document.getElementById('qd-factor') || {}).value || '',
                decisionNo: (document.getElementById('qd-decision-no') || {}).value || '',
                proofUrl: (document.getElementById('qd-proof-url') || {}).value || '',
                autoApprove: !!((document.getElementById('qd-auto-approve') || {}).checked)
            };
        }

        function buildInlineQdHTML(ruleKey, draft) {
            const canPickGv = canSelectAnyLecturer();
            const isEdit = !!activeEditLogId;
            const d = draft || {};
            const defPapers = d.totalPapers !== undefined && d.totalPapers !== '' ? d.totalPapers : 40;
            const rule = getRuleByKey(ruleKey);
            const defGraders = d.gradersCount || rule.defaultGraders;
            const defRounds = d.rounds || rule.defaultRounds;
            const defFactor = d.factor || rule.defaultFactor;
            const defAutoApprove = d.autoApprove !== undefined ? d.autoApprove : canPickGv;

            const ruleCardsHTML = QD_RULES.map(r => `
                <button type="button" class="qd-rule-card ${r.key === ruleKey ? 'active' : ''}" data-rkey="${r.key}" onclick="qdSelectRule('${r.key}')">
                    <div class="qd-rule-code">Mục ${esc(r.code)} QĐ 988</div>
                    <div class="qd-rule-name">${esc(r.shortTitle)}</div>
                </button>
            `).join('');

            return `
                <div class="qd-inline-head">
                    <div class="qd-inline-title">🧮 Bảng tính Giờ quy đổi Chấm thi tự động (QĐ 988-QĐ/HVCTQG)</div>
                    <span class="badge badge-amber" id="qd-inline-cat-badge">Tự cộng Tổng quan &amp; A4</span>
                </div>

                <div style="font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">
                    Chọn quy định chấm (a – e):
                </div>
                <div class="qd-rule-grid" id="qd-rule-grid">${ruleCardsHTML}</div>
                <div class="qd-reg-box" id="qd-reg-box"></div>

                <div class="qd-form-grid">
                    <div class="field">
                        <label>Lớp học <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-class" placeholder="VD: TCLLCT Khóa 6A (CS2)" value="${esc(d.className || '')}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Học phần / Môn học / Đợt chấm</label>
                        <input type="text" class="input" id="qd-subject" placeholder="VD: Học phần B.II (Đợt thi lần 1)" value="${esc(d.subject || '')}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field field-full">
                        <label>Ghi chú thêm (nếu có)</label>
                        <input type="text" class="input" id="qd-note" placeholder="VD: Chấm lượt 1 &amp; lượt 2..." value="${esc(d.note || '')}" oninput="qdRecalcLive()">
                    </div>
                </div>

                <div class="qd-calc-grid">
                    <div class="field">
                        <label id="qd-lbl-papers">Tổng số bài chấm</label>
                        <input type="number" min="0" step="1" class="input" id="qd-papers" value="${esc(defPapers)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Số người chấm</label>
                        <input type="number" min="1" step="1" class="input" id="qd-graders" value="${esc(defGraders)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Số lượt chấm</label>
                        <input type="number" min="1" max="5" step="1" class="input" id="qd-rounds" value="${esc(defRounds)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label id="qd-lbl-factor">Hệ số (4 – 6)</label>
                        <input type="number" step="0.1" class="input" id="qd-factor" value="${esc(defFactor)}" oninput="qdRecalcLive()">
                        <div class="qd-preset-row" id="qd-factor-presets"></div>
                    </div>
                </div>

                <div class="qd-warn-inline" id="qd-factor-warn"></div>

                <div class="qd-result-card">
                    <div>
                        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.5px; color:#FCD34D; font-weight:700;">Số giờ quy đổi cá nhân (tự động)</div>
                        <div class="qd-result-main" id="qd-res-hours">0 giờ chuẩn</div>
                        <div class="qd-result-formula" id="qd-res-formula"></div>
                    </div>
                    <div class="qd-result-side" id="qd-res-side"></div>
                </div>

                <div class="qd-evidence-box">
                    <div class="qd-evidence-title">📎 Minh chứng: Quyết định / Danh sách phân công chấm thi</div>
                    <div class="field">
                        <label>Số hiệu &amp; Ngày Quyết định / Danh sách phân công</label>
                        <input type="text" class="input" id="qd-decision-no" placeholder="VD: QĐ số 125-QĐ/TCT ngày 15/01/2027 (hoặc DS phân công Khoa)" value="${esc(d.decisionNo || '')}">
                    </div>
                    <div class="qd-upload-grid">
                        <div class="field">
                            <label>🔗 Ô chèn Link (Google Drive / VP điện tử)</label>
                            <input type="url" class="input" id="qd-proof-url" placeholder="https://drive.google.com/file/d/..." value="${esc(d.proofUrl || '')}" oninput="qdRefreshUrlPreview()">
                            <div id="qd-url-preview" style="margin-top:4px; font-size:11.5px;"></div>
                        </div>
                        <div class="field">
                            <label>📤 Ô tải lên tệp Quyết định / DS phân công</label>
                            <div class="qd-file-drop">
                                <label class="btn btn-sm btn-blue" style="cursor:pointer; width:100%;">
                                    Chọn tệp (PDF, Ảnh, Word, Excel)
                                    <input type="file" id="qd-file-input" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf" style="display:none;" onchange="qdHandleFileChange(event)">
                                </label>
                                <div id="qd-file-chip-wrap" style="font-size:11px; color:#64748B;">
                                    Ảnh chụp tự nén gọn; tệp PDF/Word &le; 900 KB (tệp nặng hơn nên tải lên Google Drive rồi dán Link).
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                ${canPickGv ? `
                    <label style="display:inline-flex; align-items:center; gap:6px; font-size:12.5px; font-weight:700; color:#065F46; cursor:pointer;">
                        <input type="checkbox" id="qd-auto-approve" ${defAutoApprove ? 'checked' : ''}> Phê duyệt ngay khi lưu (cộng thẳng vào Tổng quan &amp; Biểu mẫu A4)
                    </label>
                ` : `
                    <div style="font-size:11.5px; color:#64748B;">
                        Khi bấm lưu, bản kê khai sẽ ở trạng thái <strong>Chờ duyệt</strong> và tự gửi lên <strong>Chuông thông báo 🔔</strong> của Trưởng khoa phê duyệt.
                    </div>
                `}
                ${isEdit ? `<div style="margin-top:6px; font-size:11.5px; color:#B45309; font-weight:700;">✏️ Đang mở chế độ chỉnh sửa bản ghi đã lưu.</div>` : ''}
            `;
        }

        function updateSaveNextButton(ctrls, show) {
            const oldBtn = document.getElementById('btn-qd-save-next');
            if (!show || !ctrls || !ctrls.saveBtn || activeEditLogId) {
                if (oldBtn) oldBtn.remove();
                return;
            }
            if (!oldBtn) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-qd-save-next';
                btn.className = 'btn btn-blue qd-save-next-btn';
                btn.textContent = '➕ Lưu & Nhập tiếp lớp khác cùng QĐ / DS phân công';
                btn.onclick = () => qdSaveEntry(true);
                if (ctrls.saveBtn.parentNode) {
                    ctrls.saveBtn.parentNode.insertBefore(btn, ctrls.saveBtn.nextSibling);
                }
            }
        }

        function syncInlineQdVisibility(body, ctrls, preserveValues) {
            if (!body || !ctrls || !ctrls.grpSel) return;
            const grpVal = ctrls.grpSel.value || '';
            const shouldShow = QD_GROUPS.has(grpVal);
            const titleEl = document.getElementById('modal-title');

            isModalMutating = true;
            try {
                if (shouldShow) {
                    const wasActive = isInlineQdActive;
                    isInlineQdActive = true;
                    setModalWideQd(true);

                    // Ẩn gọn các ô thủ công & khung phụ của mục khác (giữ nguyên Giảng viên, Hạng mục, Ngày ở trên)
                    if (ctrls.detailEl) hideFieldSafely(ctrls.detailEl.closest('.field') || ctrls.detailEl, ctrls);
                    if (ctrls.qtyEl) hideFieldSafely(ctrls.qtyEl.closest('.field') || ctrls.qtyEl, ctrls);
                    if (ctrls.unitEl) hideFieldSafely(ctrls.unitEl.closest('.field') || ctrls.unitEl, ctrls);
                    ctrls.proofBoxes.forEach(pb => hideFieldSafely(pb, ctrls));
                    ctrls.extraEvidenceInputs.forEach(inp => hideFieldSafely(inp.closest('.field') || inp, ctrls));
                    ctrls.dynamicBoxes.forEach(db => hideFieldSafely(db, ctrls));

                    // Chọn quy định mặc định phù hợp với hạng mục đang chọn
                    let desiredRule = activeRuleKey;
                    if (pendingForceRuleKey) {
                        desiredRule = pendingForceRuleKey;
                        pendingForceRuleKey = null;
                    } else if (!preserveValues) {
                        if (grpVal === 'Chấm Thu hoạch') desiredRule = 'dd';
                        else if (grpVal === 'Chấm KLTN') desiredRule = 'e';
                        else if (!wasActive || desiredRule === 'dd' || desiredRule === 'e') desiredRule = 'a';
                    }

                    let box = document.getElementById('qd-inline-box');
                    if (!box) {
                        box = document.createElement('div');
                        box.id = 'qd-inline-box';
                        box.className = 'qd-inline-box';
                        box.innerHTML = buildInlineQdHTML(desiredRule, savedInlineDraft);
                        if (ctrls.saveBtn && ctrls.saveBtn.parentNode === body) {
                            body.insertBefore(box, ctrls.saveBtn);
                        } else if (ctrls.saveBtn && ctrls.saveBtn.closest('.toolbar')) {
                            const tb = ctrls.saveBtn.closest('.toolbar');
                            tb.parentNode.insertBefore(box, tb);
                        } else {
                            body.appendChild(box);
                        }
                    }

                    const badge = document.getElementById('qd-inline-cat-badge');
                    if (badge) badge.textContent = CATEGORY_LABELS[grpVal] || grpVal;

                    if (titleEl && activeEditLogId) {
                        titleEl.textContent = '✏️ Chỉnh sửa Giờ quy đổi Chấm thi (QĐ 988)';
                    }
                    if (ctrls.saveBtn) {
                        ctrls.saveBtn.textContent = activeEditLogId
                            ? '💾 Cập nhật bản ghi (QĐ 988)'
                            : '💾 Lưu & Đóng (QĐ 988)';
                    }
                    updateSaveNextButton(ctrls, true);

                    qdApplyRuleToUI(
                        desiredRule,
                        grpVal,
                        preserveValues && savedInlineDraft ? savedInlineDraft.factor : null,
                        !!preserveValues
                    );
                    qdRefreshFileChip();
                    qdRefreshUrlPreview();
                    qdRecalcLive();
                } else {
                    const wasActive = isInlineQdActive;
                    if (wasActive) {
                        snapshotInlineDraft();
                    }
                    isInlineQdActive = false;
                    setModalWideQd(false);

                    const box = document.getElementById('qd-inline-box');
                    if (box) box.remove();

                    restoreHiddenOriginalFields(body);
                    updateSaveNextButton(ctrls, false);

                    if (titleEl && origModalTitleText) titleEl.textContent = origModalTitleText;
                    if (ctrls.saveBtn && origSaveBtnText) ctrls.saveBtn.textContent = origSaveBtnText;

                    // Nếu vừa chuyển từ nhóm Chấm thi sang hạng mục khác (NCKH, NCTT...), gọi lại hàm hiển thị gốc nếu có
                    if (wasActive && typeof window.onLogGroupChange === 'function' && !isHydratingEdit) {
                        try { window.onLogGroupChange(); } catch (e) {}
                    }
                }
                lastSelectedGroup = grpVal;
            } finally {
                isModalMutating = false;
            }
        }

        function attachInlineQdToLogModal(editLogObj) {
            const modal = document.getElementById('app-modal');
            const body = document.getElementById('modal-body');
            if (!modal || !body || !modal.classList.contains('open')) return;

            const ctrls = findLogModalControls(body);
            if (!ctrls) return;

            const titleEl = document.getElementById('modal-title');
            if (!ctrls.grpSel.__qdInlineBound) {
                origModalTitleText = titleEl ? titleEl.textContent : 'Tự nhập đầu việc';
                origSaveBtnText = ctrls.saveBtn ? ctrls.saveBtn.textContent : 'Lưu';
            }

            ensureGroupOptionsAndLabels(ctrls.grpSel);

            // Chặn sự kiện click của nút Lưu gốc khi đang dùng chế độ QĐ 988 (chỉ lưu 1 lần)
            if (ctrls.saveBtn && !ctrls.saveBtn.__qdBoundSave) {
                ctrls.saveBtn.__qdBoundSave = true;
                ctrls.saveBtn.addEventListener('click', function (ev) {
                    if (isInlineQdActive) {
                        ev.preventDefault();
                        ev.stopImmediatePropagation();
                        ev.stopPropagation();
                        qdSaveEntry(false);
                    }
                }, true);
            }

            // Chặn sự kiện submit nếu form gốc dùng thẻ <form>
            const parentForm = ctrls.grpSel.closest('form');
            if (parentForm && !parentForm.__qdBoundSubmit) {
                parentForm.__qdBoundSubmit = true;
                parentForm.addEventListener('submit', function (ev) {
                    if (isInlineQdActive) {
                        ev.preventDefault();
                        ev.stopImmediatePropagation();
                        qdSaveEntry(false);
                    }
                }, true);
            }

            if (!ctrls.grpSel.__qdInlineBound) {
                ctrls.grpSel.__qdInlineBound = true;
                ctrls.grpSel.addEventListener('change', () => {
                    if (isHydratingEdit) return;
                    setTimeout(() => {
                        const freshBody = document.getElementById('modal-body');
                        const freshCtrls = findLogModalControls(freshBody);
                        if (freshCtrls) syncInlineQdVisibility(freshBody, freshCtrls, false);
                    }, 10);
                });
            }

            // Chế độ Sửa bản ghi cũ
            if (editLogObj && editLogObj.qdCalc) {
                const q = editLogObj.qdCalc;
                isHydratingEdit = true;
                try {
                    activeEditLogId = editLogObj.id;
                    activeRuleKey = q.ruleKey || 'a';
                    savedInlineDraft = {
                        ruleKey: q.ruleKey || 'a',
                        className: q.className || '',
                        subject: q.subject || '',
                        note: q.note || '',
                        totalPapers: q.totalPapers,
                        gradersCount: q.gradersCount,
                        rounds: q.rounds,
                        factor: q.factor,
                        decisionNo: q.decisionNo || '',
                        proofUrl: q.proofUrl || '',
                        autoApprove: editLogObj.status === 'Đã duyệt'
                    };
                    stagedFile = q.proofFileData ? {
                        name: q.proofFileName || 'quyet-dinh.pdf',
                        type: q.proofFileType || 'application/octet-stream',
                        size: q.proofFileSize || 0,
                        dataUrl: q.proofFileData
                    } : null;

                    if (ctrls.gvEl && canSelectAnyLecturer()) ctrls.gvEl.value = editLogObj.gvId;
                    if (ctrls.dateEl) ctrls.dateEl.value = q.examDate || editLogObj.date || formatDateLocalISO(new Date());
                    ctrls.grpSel.value = editLogObj.group;
                    ctrls.grpSel.dispatchEvent(new Event('change'));
                } finally {
                    isHydratingEdit = false;
                }
                syncInlineQdVisibility(body, ctrls, true);
                return;
            }

            if (pendingForceGroup) {
                ctrls.grpSel.value = pendingForceGroup;
                pendingForceGroup = null;
                ctrls.grpSel.dispatchEvent(new Event('change'));
            }

            syncInlineQdVisibility(body, ctrls, false);
        }

        function openQuyDoiModal(defaultRuleKey, editLogObj) {
            if (editLogObj && editLogObj.qdCalc) {
                pendingEditLogObj = editLogObj;
            } else {
                const rKey = defaultRuleKey || 'a';
                pendingForceRuleKey = rKey;
                pendingForceGroup = rKey === 'dd' ? 'Chấm Thu hoạch' : (rKey === 'e' ? 'Chấm KLTN' : 'Chấm thi');
            }
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }

        function qdApplyRuleToUI(ruleKey, keepCat, keepFactor, isInitial) {
            const rule = getRuleByKey(ruleKey);
            activeRuleKey = rule.key;

            document.querySelectorAll('#qd-rule-grid .qd-rule-card').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-rkey') === rule.key);
            });

            const regBox = document.getElementById('qd-reg-box');
            if (regBox) {
                regBox.innerHTML = `<strong>Mục ${esc(rule.code)} ${esc(rule.title)}:</strong> ${esc(rule.regulation)}`;
            }

            const lblPapers = document.getElementById('qd-lbl-papers');
            if (lblPapers) lblPapers.textContent = rule.itemLabel;

            const lblFactor = document.getElementById('qd-lbl-factor');
            if (lblFactor) lblFactor.textContent = rule.factorLabel;

            const factorInp = document.getElementById('qd-factor');
            if (factorInp) {
                factorInp.min = String(rule.factorMin);
                factorInp.max = String(rule.factorMax);
                factorInp.step = String(rule.factorStep);
                factorInp.disabled = !!rule.lockedFactor;
                factorInp.style.background = rule.lockedFactor ? '#F1F5F9' : '#FFFFFF';
                factorInp.value = (isInitial && keepFactor !== null && isFinite(Number(keepFactor)))
                    ? keepFactor
                    : rule.defaultFactor;
            }

            if (!isInitial) {
                const gInp = document.getElementById('qd-graders');
                const rInp = document.getElementById('qd-rounds');
                if (gInp) gInp.value = rule.defaultGraders;
                if (rInp) rInp.value = rule.defaultRounds;
            }

            renderFactorPresets(rule);
        }

        function renderFactorPresets(rule) {
            const wrap = document.getElementById('qd-factor-presets');
            if (!wrap) return;
            const curVal = Number((document.getElementById('qd-factor') || {}).value);
            if (rule.lockedFactor) {
                wrap.innerHTML = `<span style="font-size:11px; color:#64748B;">Cố định theo QĐ 988</span>`;
                return;
            }
            wrap.innerHTML = `<span style="font-size:11px; color:#64748B;">Chọn nhanh:</span>` +
                rule.presets.map(p =>
                    `<button type="button" class="qd-preset-btn ${Math.abs(curVal - p) < 0.001 ? 'active' : ''}" onclick="qdPickPreset(${p})">${fmtNumVN(p, 2)}</button>`
                ).join('');
        }

        function qdSelectRule(ruleKey) {
            const rule = getRuleByKey(ruleKey);
            const body = document.getElementById('modal-body');
            const ctrls = findLogModalControls(body);

            if (ctrls && ctrls.grpSel) {
                let targetCat = ctrls.grpSel.value;
                if (rule.key === 'dd') targetCat = 'Chấm Thu hoạch';
                else if (rule.key === 'e') targetCat = 'Chấm KLTN';
                else if (targetCat !== 'Chấm thi TN') targetCat = 'Chấm thi';

                if (ctrls.grpSel.value !== targetCat) {
                    isHydratingEdit = true;
                    try {
                        ctrls.grpSel.value = targetCat;
                    } finally {
                        isHydratingEdit = false;
                    }
                    const badge = document.getElementById('qd-inline-cat-badge');
                    if (badge) badge.textContent = CATEGORY_LABELS[targetCat] || targetCat;
                }
            }

            qdApplyRuleToUI(ruleKey, null, null, false);
            qdRecalcLive();
        }

        function qdPickPreset(val) {
            const inp = document.getElementById('qd-factor');
            if (inp) inp.value = String(val);
            renderFactorPresets(getRuleByKey(activeRuleKey));
            qdRecalcLive();
        }

        function qdRecalcLive() {
            const calc = computeConversion({
                ruleKey: activeRuleKey,
                totalPapers: (document.getElementById('qd-papers') || {}).value,
                gradersCount: (document.getElementById('qd-graders') || {}).value,
                rounds: (document.getElementById('qd-rounds') || {}).value,
                factor: (document.getElementById('qd-factor') || {}).value
            });

            renderFactorPresets(calc.rule);

            const hEl = document.getElementById('qd-res-hours');
            const fEl = document.getElementById('qd-res-formula');
            const sEl = document.getElementById('qd-res-side');
            const wEl = document.getElementById('qd-factor-warn');

            if (hEl) hEl.textContent = `${fmtNumVN(calc.personalHours, 2)} giờ chuẩn`;
            if (fEl) fEl.textContent = `${calc.formulaText} = ${fmtNumVN(calc.personalHours, 2)} giờ/người`;
            if (sEl) {
                sEl.innerHTML = `
                    <div>Khối lượng/người: <strong>${fmtNumVN(calc.roundsPerPerson, 1)} lượt ${esc(calc.rule.itemUnit)}</strong></div>
                    <div>Tổng giờ cả hội đồng (${calc.gradersCount} người): <strong>${fmtNumVN(calc.totalTeamHours, 2)} giờ</strong></div>
                `;
            }
            if (wEl) {
                if (calc.outOfRange) {
                    wEl.className = 'qd-warn-inline show';
                    wEl.textContent = `⚠️ Lưu ý: Hệ số đang nằm ngoài khung quy định (${fmtNumVN(calc.rule.factorMin, 2)} – ${fmtNumVN(calc.rule.factorMax, 2)}) của mục ${calc.rule.code} QĐ 988. Vui lòng kiểm tra lại!`;
                } else {
                    wEl.className = 'qd-warn-inline';
                    wEl.textContent = '';
                }
            }

            // Đồng bộ thầm giá trị giờ & nội dung về ô gốc đang ẩn
            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            if (ctrls && isInlineQdActive) {
                if (ctrls.qtyEl) ctrls.qtyEl.value = String(calc.personalHours);
                const cls = String((document.getElementById('qd-class') || {}).value || '').trim();
                const sub = String((document.getElementById('qd-subject') || {}).value || '').trim();
                if (ctrls.detailEl && cls) {
                    ctrls.detailEl.value = `${CATEGORY_LABELS[ctrls.grpSel.value] || ctrls.grpSel.value} (${calc.rule.code}) — Lớp: ${cls}${sub ? ' — ' + sub : ''}`;
                }
            }
        }

        // =====================================================================
        // 7. XỬ LÝ LINK, TẢI TỆP (TỰ NÉN ẢNH) & LỚP PHỦ XEM TRƯỚC ĐỘC LẬP
        // =====================================================================
        function qdRefreshUrlPreview() {
            const wrap = document.getElementById('qd-url-preview');
            const inp = document.getElementById('qd-proof-url');
            if (!wrap || !inp) return;
            const raw = (inp.value || '').trim();
            if (!raw) {
                wrap.innerHTML = '';
                return;
            }
            const safe = sanitizeHttpUrl(raw);
            if (!safe) {
                wrap.innerHTML = `<span style="color:#DC2626; font-weight:700;">⚠️ Link cần bắt đầu bằng https:// hoặc http://</span>`;
            } else {
                wrap.innerHTML = `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer" class="qd-proof-chip">↗ Mở kiểm tra Link QĐ/DS</a>`;
            }
        }

        function readFileAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('Không đọc được tệp'));
                reader.readAsDataURL(file);
            });
        }

        function compressImageFile(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onerror = () => reject(new Error('Không đọc được ảnh'));
                reader.onload = () => {
                    const img = new Image();
                    img.onerror = () => resolve(String(reader.result || ''));
                    img.onload = () => {
                        let w = img.naturalWidth || img.width;
                        let h = img.naturalHeight || img.height;
                        if (w > IMG_MAX_WIDTH) {
                            h = Math.round((h * IMG_MAX_WIDTH) / w);
                            w = IMG_MAX_WIDTH;
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(img, 0, 0, w, h);
                        const dataUrl = canvas.toDataURL('image/jpeg', IMG_JPEG_QUALITY);
                        resolve(dataUrl);
                    };
                    img.src = String(reader.result || '');
                };
                reader.readAsDataURL(file);
            });
        }

        async function qdHandleFileChange(ev) {
            const input = ev && ev.target;
            const file = input && input.files && input.files[0];
            if (!file) return;

            try {
                let dataUrl = '';
                let finalType = file.type || 'application/octet-stream';
                const isImage = /^image\//i.test(finalType);

                if (isImage) {
                    showToast('⏳ Đang nén gọn ảnh chụp để đồng bộ nhanh...');
                    dataUrl = await compressImageFile(file);
                    finalType = 'image/jpeg';
                } else {
                    if (file.size > MAX_FILE_BYTES) {
                        showToast(`⚠️ Tệp nặng ${formatBytes(file.size)} (vượt giới hạn 900 KB). Hãy tải lên Google Drive rồi dán Link ở ô bên trái!`);
                        input.value = '';
                        return;
                    }
                    dataUrl = await readFileAsDataUrl(file);
                }

                const estBytes = Math.round((dataUrl.length * 3) / 4);
                if (estBytes > MAX_FILE_BYTES) {
                    showToast(`⚠️ Sau khi nén tệp vẫn nặng ${formatBytes(estBytes)} (> 900 KB). Vui lòng tải lên Google Drive rồi dán Link!`);
                    input.value = '';
                    return;
                }

                stagedFile = {
                    name: file.name,
                    type: finalType,
                    size: estBytes,
                    dataUrl
                };
                qdRefreshFileChip();
                showToast(`✅ Đã đính kèm tệp: ${file.name} (${formatBytes(estBytes)})`);
            } catch (err) {
                console.error('[addon-quydoi.js] Lỗi tải tệp:', err);
                showToast('Không thể đính kèm tệp này. Thầy thử lại hoặc dán Link Google Drive nhé!');
            }
        }

        function qdRefreshFileChip() {
            const wrap = document.getElementById('qd-file-chip-wrap');
            if (!wrap) return;
            if (!stagedFile) {
                wrap.innerHTML = 'Ảnh chụp tự nén gọn; tệp PDF/Word &le; 900 KB (tệp nặng hơn nên tải lên Google Drive rồi dán Link).';
                return;
            }
            wrap.innerHTML = `
                <div class="qd-file-chip">
                    <span>📎 ${esc(stagedFile.name)} (${formatBytes(stagedFile.size)})</span>
                    <button type="button" class="btn btn-sm" style="padding:1px 6px; font-size:10.5px;" onclick="qdPreviewStagedFile()">👁 Xem</button>
                    <button type="button" class="btn btn-sm" style="padding:1px 6px; font-size:10.5px;" onclick="qdClearFile()">✕ Gỡ</button>
                </div>
            `;
        }

        function qdClearFile() {
            stagedFile = null;
            const inp = document.getElementById('qd-file-input');
            if (inp) inp.value = '';
            qdRefreshFileChip();
        }

        function ensurePreviewOverlayDOM() {
            let ov = document.getElementById('qd-file-preview-overlay');
            if (ov) return ov;
            ov = document.createElement('div');
            ov.id = 'qd-file-preview-overlay';
            ov.className = 'qd-preview-overlay no-print';
            ov.onclick = function (ev) {
                if (ev.target === ov) qdClosePreview();
            };
            ov.innerHTML = `
                <div class="qd-preview-box">
                    <div class="qd-preview-head">
                        <strong id="qd-preview-title" style="font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Xem tệp đính kèm</strong>
                        <div style="display:flex; gap:6px;">
                            <a id="qd-preview-dl" class="btn btn-sm btn-green" style="text-decoration:none;">⬇ Tải xuống</a>
                            <button type="button" class="btn btn-sm" onclick="qdClosePreview()">Đóng</button>
                        </div>
                    </div>
                    <div class="qd-preview-body" id="qd-preview-body"></div>
                </div>
            `;
            document.body.appendChild(ov);
            return ov;
        }

        function openPreviewWithData(name, type, dataUrl) {
            if (!dataUrl) {
                showToast('Chưa có dữ liệu tệp đính kèm để xem trước.');
                return;
            }
            const ov = ensurePreviewOverlayDOM();
            const titleEl = document.getElementById('qd-preview-title');
            const dlEl = document.getElementById('qd-preview-dl');
            const bodyEl = document.getElementById('qd-preview-body');

            if (titleEl) titleEl.textContent = name || 'Tệp Quyết định / DS phân công';
            if (dlEl) {
                dlEl.href = dataUrl;
                dlEl.download = name || 'quyet-dinh';
            }

            const isImg = /^image\//i.test(type || '') || /^data:image\//i.test(dataUrl);
            const isPdf = /pdf/i.test(type || '') || /^data:application\/pdf/i.test(dataUrl);
            if (bodyEl) {
                if (isImg) {
                    bodyEl.innerHTML = `<img src="${dataUrl}" alt="${esc(name || 'Minh chứng')}">`;
                } else if (isPdf) {
                    bodyEl.innerHTML = `<iframe src="${dataUrl}" title="${esc(name || 'PDF')}"></iframe>`;
                } else {
                    bodyEl.innerHTML = `
                        <div style="text-align:center; padding:24px; color:#334155;">
                            <div style="font-size:36px; margin-bottom:8px;">📄</div>
                            <div style="font-weight:700; margin-bottom:6px;">${esc(name || 'Tệp đính kèm')}</div>
                            <div style="font-size:12.5px; color:#64748B;">Trình duyệt không hỗ trợ xem trực tiếp định dạng Word/Excel này. Thầy bấm nút <strong>⬇ Tải xuống</strong> ở góc trên phải để mở xem nhé!</div>
                        </div>
                    `;
                }
            }
            ov.classList.add('open');
        }

        function qdPreviewStagedFile() {
            if (!stagedFile) return;
            openPreviewWithData(stagedFile.name, stagedFile.type, stagedFile.dataUrl);
        }

        function qdPreviewExistingLogFile(logId) {
            const st = getState();
            const lg = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!lg || !lg.qdCalc || !lg.qdCalc.proofFileData) {
                showToast('Không tìm thấy tệp đính kèm trong bản ghi này.');
                return;
            }
            openPreviewWithData(lg.qdCalc.proofFileName, lg.qdCalc.proofFileType, lg.qdCalc.proofFileData);
        }

        function qdClosePreview() {
            const ov = document.getElementById('qd-file-preview-overlay');
            if (ov) ov.classList.remove('open');
            const bodyEl = document.getElementById('qd-preview-body');
            if (bodyEl) bodyEl.innerHTML = '';
        }

        // =====================================================================
        // 8. LƯU BẢN KÊ KHAI VÀO state.logs (ĐỒNG BỘ GOOGLE SHEETS & A4)
        // =====================================================================
        function qdSaveEntry(keepOpenForNext) {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            const gvId = (canSelectAnyLecturer() && ctrls && ctrls.gvEl && ctrls.gvEl.value)
                ? ctrls.gvEl.value
                : u.id;
            const category = (ctrls && ctrls.grpSel && QD_GROUPS.has(ctrls.grpSel.value))
                ? ctrls.grpSel.value
                : (activeRuleKey === 'dd' ? 'Chấm Thu hoạch' : (activeRuleKey === 'e' ? 'Chấm KLTN' : 'Chấm thi'));
            const date = (ctrls && ctrls.dateEl && ctrls.dateEl.value)
                ? ctrls.dateEl.value
                : formatDateLocalISO(new Date());

            const className = String((document.getElementById('qd-class') || {}).value || '').trim();
            const subject = String((document.getElementById('qd-subject') || {}).value || '').trim();
            const note = String((document.getElementById('qd-note') || {}).value || '').trim();
            const decisionNo = String((document.getElementById('qd-decision-no') || {}).value || '').trim();
            const rawUrl = String((document.getElementById('qd-proof-url') || {}).value || '').trim();
            const proofUrl = sanitizeHttpUrl(rawUrl);

            if (!className) {
                showToast('Vui lòng nhập Tên lớp chấm thi!');
                const el = document.getElementById('qd-class');
                if (el) el.focus();
                return;
            }
            if (rawUrl && !proofUrl) {
                showToast('Đường link minh chứng chưa hợp lệ (cần dạng https://...).');
                return;
            }

            const calc = computeConversion({
                ruleKey: activeRuleKey,
                totalPapers: (document.getElementById('qd-papers') || {}).value,
                gradersCount: (document.getElementById('qd-graders') || {}).value,
                rounds: (document.getElementById('qd-rounds') || {}).value,
                factor: (document.getElementById('qd-factor') || {}).value
            });

            if (calc.totalPapers <= 0 || calc.personalHours <= 0) {
                showToast('Vui lòng nhập Tổng số bài chấm lớn hơn 0!');
                return;
            }
            if (calc.outOfRange) {
                showToast(`Hệ số phải nằm trong khung ${fmtNumVN(calc.rule.factorMin, 2)} – ${fmtNumVN(calc.rule.factorMax, 2)} theo QĐ 988!`);
                return;
            }

            const autoApproveEl = document.getElementById('qd-auto-approve');
            const status = (canSelectAnyLecturer() && autoApproveEl && autoApproveEl.checked)
                ? 'Đã duyệt'
                : 'Chờ duyệt';

            const detailParts = [
                `${CATEGORY_LABELS[category] || category} (${calc.rule.code} ${calc.rule.shortTitle})`,
                `Lớp: ${className}`
            ];
            if (subject) detailParts.push(subject);
            if (note) detailParts.push(note);
            const detailText = detailParts.join(' — ');

            const qdCalc = {
                version: 2,
                ruleKey: calc.rule.key,
                ruleLabel: `${calc.rule.code} ${calc.rule.title}`,
                examCategory: category,
                className,
                subject,
                examDate: date,
                note,
                totalPapers: calc.totalPapers,
                gradersCount: calc.gradersCount,
                rounds: calc.rounds,
                factor: calc.factor,
                factorMode: calc.rule.factorMode,
                personalHours: calc.personalHours,
                totalTeamHours: calc.totalTeamHours,
                formulaText: calc.formulaText,
                decisionNo,
                proofUrl,
                proofFileName: stagedFile ? stagedFile.name : '',
                proofFileType: stagedFile ? stagedFile.type : '',
                proofFileSize: stagedFile ? stagedFile.size : 0,
                proofFileData: stagedFile ? stagedFile.dataUrl : ''
            };

            if (!Array.isArray(st.logs)) st.logs = [];

            const targetLog = activeEditLogId ? st.logs.find(l => l && l.id === activeEditLogId) : null;
            if (targetLog) {
                targetLog.date = date;
                targetLog.gvId = gvId;
                targetLog.group = category;
                targetLog[schema.detailKey] = detailText;
                targetLog.detail = detailText;
                targetLog[schema.hoursKey] = calc.personalHours;
                targetLog.qty = calc.personalHours;
                targetLog.hours = calc.personalHours;
                targetLog.unit = 'giờ';
                targetLog[schema.docNoKey] = decisionNo;
                targetLog[schema.proofUrlKey] = proofUrl;
                targetLog.proofUrl = proofUrl;
                targetLog[schema.proofNameKey] = qdCalc.proofFileName;
                targetLog[schema.proofDataKey] = qdCalc.proofFileData;
                targetLog.status = status;
                targetLog.qdCalc = qdCalc;
            } else {
                const newEntry = {
                    id: 'LG_QD_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                    date,
                    gvId,
                    group: category,
                    detail: detailText,
                    qty: calc.personalHours,
                    hours: calc.personalHours,
                    unit: 'giờ',
                    status,
                    docNo: decisionNo,
                    proofUrl,
                    proofFileName: qdCalc.proofFileName,
                    proofFileData: qdCalc.proofFileData,
                    qdCalc
                };
                newEntry[schema.detailKey] = detailText;
                newEntry[schema.hoursKey] = calc.personalHours;
                newEntry[schema.docNoKey] = decisionNo;
                newEntry[schema.proofUrlKey] = proofUrl;
                newEntry[schema.proofNameKey] = qdCalc.proofFileName;
                newEntry[schema.proofDataKey] = qdCalc.proofFileData;
                st.logs.unshift(newEntry);
            }

            saveState();
            if (typeof renderAll === 'function') renderAll();
            renderQdSummaryPanel();
            enhanceLogsTableRows();

            const msg = activeEditLogId
                ? `✅ Đã cập nhật ${fmtNumVN(calc.personalHours, 2)} giờ quy đổi (${className})!`
                : `✅ Đã lưu ${fmtNumVN(calc.personalHours, 2)} giờ quy đổi (${className}) — ${status}!`;

            if (keepOpenForNext && !activeEditLogId) {
                showToast(msg + ' Giữ nguyên QĐ/tệp đính kèm để nhập tiếp.');
                const clsEl = document.getElementById('qd-class');
                const subEl = document.getElementById('qd-subject');
                const pEl = document.getElementById('qd-papers');
                const nEl = document.getElementById('qd-note');
                if (clsEl) { clsEl.value = ''; clsEl.focus(); }
                if (subEl) subEl.value = '';
                if (pEl) pEl.value = '';
                if (nEl) nEl.value = '';
                snapshotInlineDraft();
                qdRecalcLive();
            } else {
                activeEditLogId = null;
                savedInlineDraft = null;
                stagedFile = null;
                isInlineQdActive = false;
                setModalWideQd(false);
                closeModal();
                showToast(msg);
            }
        }

        function qdEditLog(logId) {
            const st = getState();
            const target = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!target || !target.qdCalc) return;
            pendingEditLogObj = target;
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }

        // =====================================================================
        // 9. XUẤT EXCEL (.XLS) BẢNG KÊ GIỜ QUY ĐỔI CHẤM THI (CHUẨN QĐ 988)
        // =====================================================================
        function qdExportExcel() {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const filterGvEl = document.getElementById('log-filter-gv');
            const canAll = canSelectAnyLecturer();
            const scopeGv = (canAll && filterGvEl) ? (filterGvEl.value || 'ALL') : u.id;
            const coreLecturers = getCoreLecturers();
            const coreMap = {};
            coreLecturers.forEach(l => { coreMap[l.id] = l.name; });

            const rows = (st.logs || []).filter(lg => {
                if (!lg || !QD_GROUPS.has(lg.group)) return false;
                if (!coreMap[lg.gvId]) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            if (!rows.length) {
                showToast('Chưa có bản ghi Giờ quy đổi Chấm thi nào để xuất Excel.');
                return;
            }

            let sumPersonal = 0;
            const bodyRows = rows.map((lg, i) => {
                const q = lg.qdCalc || {};
                const hrs = getLogHours(lg);
                sumPersonal += hrs;
                const rule = q.ruleKey ? getRuleByKey(q.ruleKey) : null;
                return `
                    <tr>
                        <td style="text-align:center;">${i + 1}</td>
                        <td style="text-align:center;">${esc(q.examDate || lg.date || '')}</td>
                        <td>${esc(coreMap[lg.gvId] || lg.gvId)}</td>
                        <td>${esc(CATEGORY_LABELS[lg.group] || lg.group)}</td>
                        <td>${esc(rule ? (rule.code + ' ' + rule.title) : 'Nhập thủ công')}</td>
                        <td>${esc(q.className || '')}</td>
                        <td>${esc(q.subject || lg.detail || '')}</td>
                        <td style="text-align:right;">${q.totalPapers !== undefined ? esc(String(q.totalPapers)) : ''}</td>
                        <td style="text-align:right;">${q.gradersCount !== undefined ? esc(String(q.gradersCount)) : ''}</td>
                        <td style="text-align:right;">${q.rounds !== undefined ? esc(String(q.rounds)) : ''}</td>
                        <td style="text-align:right;">${q.factor !== undefined ? esc(String(q.factor)) : ''}</td>
                        <td>${esc(q.formulaText || '')}</td>
                        <td style="text-align:right; font-weight:bold;">${esc(String(hrs).replace('.', ','))}</td>
                        <td style="text-align:right;">${q.totalTeamHours !== undefined ? esc(String(q.totalTeamHours).replace('.', ',')) : ''}</td>
                        <td>${esc(q.decisionNo || lg[schema.docNoKey] || '')}</td>
                        <td>${esc(q.proofUrl || lg[schema.proofUrlKey] || '')}</td>
                        <td>${esc(q.proofFileName || '')}</td>
                        <td style="text-align:center;">${esc(lg.status || '')}</td>
                    </tr>
                `;
            }).join('');

            const excelHtml = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                <head><meta charset="utf-8"><style>
                    table { border-collapse: collapse; font-family: "Times New Roman", serif; font-size: 12pt; }
                    th, td { border: 1px solid #000; padding: 5px 7px; vertical-align: middle; }
                    th { background: #F1F5F9; font-weight: bold; text-align: center; }
                </style></head>
                <body>
                    <h3 style="text-align:center; margin-bottom:4px;">BẢNG KÊ GIỜ QUY ĐỔI CHẤM THI (CĂN CỨ QĐ 988-QĐ/HVCTQG)</h3>
                    <p style="text-align:center; margin-top:0;">Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm 2027)</p>
                    <table>
                        <thead>
                            <tr>
                                <th>STT</th>
                                <th>Ngày chấm</th>
                                <th>Giảng viên</th>
                                <th>Hạng mục</th>
                                <th>Quy định QĐ 988</th>
                                <th>Lớp học</th>
                                <th>Học phần / Nội dung</th>
                                <th>Số bài/HV/Nhóm/KL</th>
                                <th>Số người chấm</th>
                                <th>Số lượt chấm</th>
                                <th>Hệ số / Định mức</th>
                                <th>Công thức tính</th>
                                <th>Giờ chuẩn cá nhân</th>
                                <th>Tổng giờ hội đồng</th>
                                <th>Số QĐ / DS phân công</th>
                                <th>Link minh chứng</th>
                                <th>Tệp đính kèm</th>
                                <th>Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bodyRows}
                            <tr>
                                <td colspan="12" style="text-align:right; font-weight:bold;">TỔNG CỘNG GIỜ CHUẨN CÁ NHÂN:</td>
                                <td style="text-align:right; font-weight:bold;">${esc(String(Math.round(sumPersonal * 100) / 100).replace('.', ','))}</td>
                                <td colspan="5"></td>
                            </tr>
                        </tbody>
                    </table>
                </body>
                </html>
            `;

            const blob = new Blob(['\uFEFF' + excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Gio_Quy_Doi_Cham_Thi_QD988_${formatDateLocalISO(new Date())}.xls`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            showToast(`✅ Đã xuất Excel (${rows.length} bản ghi • ${fmtNumVN(sumPersonal, 2)} giờ)!`);
        }

        // =====================================================================
        // 10. GẮN WRAPPER & MUTATION OBSERVER BẮT 100% MỌI CÁCH MỞ "+ TỰ NHẬP"
        // =====================================================================
        function resetModalStateOnClose() {
            setModalWideQd(false);
            isInlineQdActive = false;
            activeEditLogId = null;
            pendingEditLogObj = null;
            pendingForceRuleKey = null;
            pendingForceGroup = null;
            savedInlineDraft = null;
            stagedFile = null;
            lastSelectedGroup = '';
        }

        function installHooks() {
            const origCloseModal = window.closeModal;
            if (typeof origCloseModal === 'function' && !origCloseModal.__wrappedQd) {
                const wrapped = function () {
                    resetModalStateOnClose();
                    return origCloseModal.apply(this, arguments);
                };
                wrapped.__wrappedQd = true;
                window.closeModal = wrapped;
            }

            const origOpenLog = window.openLogModal;
            if (typeof origOpenLog === 'function' && !origOpenLog.__wrappedQd) {
                const wrapped = function () {
                    const editObj = pendingEditLogObj;
                    pendingEditLogObj = null;
                    if (!editObj) {
                        activeEditLogId = null;
                        savedInlineDraft = null;
                        stagedFile = null;
                        isInlineQdActive = false;
                    }
                    setModalWideQd(false);
                    const res = origOpenLog.apply(this, arguments);
                    setTimeout(() => attachInlineQdToLogModal(editObj), 15);
                    return res;
                };
                wrapped.__wrappedQd = true;
                window.openLogModal = wrapped;
            }

            const origSaveLog = window.saveLog;
            if (typeof origSaveLog === 'function' && !origSaveLog.__wrappedQd) {
                const wrappedSave = function () {
                    if (isInlineQdActive) {
                        qdSaveEntry(false);
                        return;
                    }
                    return origSaveLog.apply(this, arguments);
                };
                wrappedSave.__wrappedQd = true;
                window.saveLog = wrappedSave;
            }

            ['renderLogs', 'renderAll', 'switchTab', 'deleteLog', 'toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
                const orig = window[fnName];
                if (typeof orig === 'function' && !orig.__wrappedQd) {
                    const wrapped = function () {
                        const res = orig.apply(this, arguments);
                        setTimeout(() => {
                            renderQdSummaryPanel();
                            enhanceLogsTableRows();
                        }, 25);
                        return res;
                    };
                    wrapped.__wrappedQd = true;
                    window[fnName] = wrapped;
                }
            });

            // Theo dõi trực tiếp #app-modal & #modal-body (bắt chắc chắn dù openLogModal được gọi nội bộ)
            const modalEl = document.getElementById('app-modal');
            const modalBody = document.getElementById('modal-body');
            if (modalEl && typeof MutationObserver !== 'undefined') {
                const obsModal = new MutationObserver(() => {
                    if (isModalMutating) return;
                    if (!modalEl.classList.contains('open')) {
                        if (isInlineQdActive || activeEditLogId || document.querySelector('#app-modal .qd-modal-wide')) {
                            resetModalStateOnClose();
                        }
                        return;
                    }
                    clearTimeout(modalCheckTimer);
                    modalCheckTimer = setTimeout(() => {
                        const b = document.getElementById('modal-body');
                        const ctrls = findLogModalControls(b);
                        if (!ctrls) return;
                        if (!ctrls.grpSel.__qdInlineBound) {
                            const editObj = pendingEditLogObj;
                            pendingEditLogObj = null;
                            attachInlineQdToLogModal(editObj);
                        }
                    }, 20);
                });
                obsModal.observe(modalEl, { attributes: true, attributeFilter: ['class'] });
                if (modalBody) {
                    obsModal.observe(modalBody, { childList: true });
                }
            }

            // Theo dõi bảng nhật ký để luôn cập nhật KPI và chip minh chứng
            const tbody = document.getElementById('logs-table-body');
            if (tbody && typeof MutationObserver !== 'undefined') {
                const obs = new MutationObserver(() => {
                    if (isEnhancingLogs) return;
                    clearTimeout(logsObserverTimer);
                    logsObserverTimer = setTimeout(() => {
                        renderQdSummaryPanel();
                        enhanceLogsTableRows();
                    }, 35);
                });
                obs.observe(tbody, { childList: true });
            }

            // Đóng lớp phủ xem trước tệp bằng phím Esc mà không tắt form đang nhập
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    const ov = document.getElementById('qd-file-preview-overlay');
                    if (ov && ov.classList.contains('open')) {
                        e.stopPropagation();
                        qdClosePreview();
                    }
                }
            }, true);
        }

        Object.assign(window, {
            openQuyDoiModal,
            qdSelectRule,
            qdPickPreset,
            qdRecalcLive,
            qdRefreshUrlPreview,
            qdHandleFileChange,
            qdClearFile,
            qdPreviewStagedFile,
            qdPreviewExistingLogFile,
            qdClosePreview,
            qdSaveEntry,
            qdEditLog,
            qdExportExcel,
            qdFilterByGroup,
            qdQuickFilterExamLogs
        });

        installHooks();
        ensureButtonsAndPanelDOM();
        renderQdSummaryPanel();
        enhanceLogsTableRows();
    }

    // Chờ trang & dữ liệu KHOA_APP sẵn sàng (tự thử lại nếu tải chậm từ Google Sheets)
    try {
        if (document.readyState === 'complete') {
            setTimeout(initQuyDoiAddon, 30);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initQuyDoiAddon, 40);
            });
        }
    } catch (err) {
        console.error('[addon-quydoi.js] Lỗi nạp gói mở rộng:', err);
    }
})();