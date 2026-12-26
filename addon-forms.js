/**
 * =========================================================================
 * GÓI MỞ RỘNG: CHUẨN HÓA MỤC "SỐ LIỆU CHI TIẾT" (addon-forms.js — v1.0 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Cách tích hợp (KHÔNG cần tìm/xóa mã cũ trong index.html):
 *   1. Tải tệp "addon-forms.js" lên kho GitHub (cùng cấp index.html).
 *   2. Thêm đúng 1 dòng ngay trước thẻ </body> ở cuối index.html:
 *        <script src="addon-forms.js?v=1"></script>
 *
 * 4 nâng cấp chính:
 *   1. Ẩn dòng phụ đề "Cá nhân chỉ xem số liệu của bản thân; Trưởng khoa
 *      xem được toàn khoa" — giữ nguyên 100% chức năng phân quyền gốc.
 *   2. Rút gọn "THAO GIẢNG, DỰ GIỜ" → "DỰ GIỜ & TG" và nén cả 4 nút
 *      ("GIỜ GIẢNG", "NCKH", "NCTT", "DỰ GIỜ & TG") nằm gọn trên 1 HÀNG
 *      duy nhất trên cả điện thoại màn hình nhỏ (320px+).
 *   3. Đổi nhãn bộ lọc phạm vi:
 *        - value="KHOA" → "Xem cả Khoa"
 *        - value="SELF" → "Xem cá nhân"
 *      (Giữ nguyên value & sự kiện onchange="renderFormPreview()".)
 *   4. Định dạng biểu mẫu chuẩn thể thức A4 & canh lề chính xác:
 *        - Trái: 2,5cm | Phải: 1,5cm | Trên: 1,5cm | Dưới: 1,5cm
 *        - Tự động phân bổ tỷ lệ cột theo ngữ nghĩa nội dung (STT, Họ tên,
 *          Nội dung, Định mức, Giờ, %, Minh chứng...) & căn lề chuẩn.
 *        - Hỗ trợ kéo thả tinh chỉnh trực tiếp độ rộng cột & chiều cao hàng
 *          (lưu tự động trên máy, nhấp đúp để đặt lại) và áp dụng đồng bộ
 *          cho bản Xem trước, In PDF, Xuất Word (.doc) và Xuất Excel (.xls).
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.0';
    const STYLE_ID = 'addon-forms-css';
    const PRINT_PAGE_STYLE_ID = 'af-dynamic-print-page';
    const COL_WIDTHS_KEY = 'KHOA_XDD_FORM_COL_WIDTHS_V1';
    const ROW_HEIGHTS_KEY = 'KHOA_XDD_FORM_ROW_HEIGHTS_V1';

    let isInitialized = false;
    let isPatchingLabels = false;
    let isOptimizingSheet = false;
    let optimizeTimer = null;
    let sheetObserver = null;
    let scopeObserver = null;
    let barObserver = null;

    // =========================================================================
    // 1. HÀM TIỆN ÍCH AN TOÀN (KHÔNG DÙNG alert / confirm)
    // =========================================================================
    function getApp() {
        return window.KHOA_APP || null;
    }

    function showToastSafe(msg) {
        try {
            const APP = getApp();
            if (APP && typeof APP.showToast === 'function') {
                APP.showToast(msg);
                return;
            }
            const toast = document.getElementById('toast');
            if (!toast) return;
            toast.textContent = String(msg || '');
            toast.style.display = 'block';
            clearTimeout(toast.__afTimer);
            toast.__afTimer = setTimeout(function () {
                toast.style.display = 'none';
            }, 3000);
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi hiển thị thông báo:', err);
        }
    }

    function readJsonStorage(key) {
        try {
            const raw = localStorage.getItem(key);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') return parsed;
            }
        } catch (err) {
            // Bỏ qua nếu trình duyệt chặn localStorage
        }
        return {};
    }

    function writeJsonStorage(key, obj) {
        try {
            localStorage.setItem(key, JSON.stringify(obj || {}));
        } catch (err) {
            // Bỏ qua nếu vượt quota hoặc chế độ riêng tư hạn chế
        }
    }

    function todayISO() {
        const APP = getApp();
        if (APP && typeof APP.formatDateLocalISO === 'function') {
            return APP.formatDateLocalISO(new Date());
        }
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
    }

    function getActiveFormKey() {
        const activeBtn = document.querySelector('#form-selector-bar .box-btn.active');
        return (activeBtn && activeBtn.getAttribute('data-form')) || 'giogiang';
    }

    function getActiveScopeSuffix() {
        const sel = document.getElementById('form-scope-select');
        if (!sel || sel.style.display === 'none') return 'CaNhan';
        return sel.value === 'KHOA' ? 'ToanKhoa' : 'CaNhan';
    }

    function getFormFileBaseName(formKey) {
        const map = {
            giogiang: 'Gio_giang',
            nckh: 'NCKH',
            nctt: 'NCTT',
            thaogiang: 'Du_gio_Thao_giang'
        };
        return map[formKey] || 'So_lieu_chi_tiet';
    }

    function isFormsTabActive() {
        const tab = document.getElementById('tab-forms');
        return !!(tab && tab.classList.contains('active'));
    }

    // =========================================================================
    // 2. NẠP CSS: ẨN PHỤ ĐỀ, 4 NÚT 1 HÀNG TRÊN MOBILE, CHUẨN LỀ A4 & TAY KÉO
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
        }

        style.textContent = `
            /* 1. Ẩn hoàn toàn dòng phụ đề (giữ nguyên thẻ DOM để tránh lỗi script gốc) */
            #tab-forms #forms-scope-sub {
                display: none !important;
            }
            #tab-forms .section-head {
                align-items: center !important;
                margin-bottom: 12px !important;
            }

            /* 3. Kiểu dáng gọn đẹp cho hộp chọn phạm vi "Xem cả Khoa" / "Xem cá nhân" */
            #tab-forms #form-scope-select {
                font-weight: 700 !important;
                color: #7F1D1D !important;
                border-color: #CBD5E1 !important;
                background-color: #FFFFFF !important;
                min-width: 128px;
                padding: 7px 10px !important;
                font-size: 12.5px !important;
            }

            /* 2. Thanh 4 nút hạng mục trên Desktop */
            #tab-forms #form-selector-bar {
                display: flex;
                flex-wrap: nowrap;
                align-items: center;
                gap: 6px;
            }
            #tab-forms #form-selector-bar .box-btn {
                white-space: nowrap !important;
                padding: 7px 12px;
                font-size: 12px;
            }

            /* Dòng chú thích nhỏ hướng dẫn lề & kéo cột (chỉ hiện trên máy tính) */
            .af-margin-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px 12px;
                padding: 6px 14px;
                background: #F8FAFC;
                border-bottom: 1px solid #E2E8F0;
                font-size: 11.5px;
                color: #475569;
            }
            .af-margin-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 600;
                color: #334155;
            }
            .af-reset-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                border-radius: 6px;
                padding: 2.5px 9px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
            }
            .af-reset-btn:hover {
                border-color: #8B1A1A;
                color: #8B1A1A;
                background: #FEF2F2;
            }

            /* 4. Định dạng tờ A4 chuẩn thể thức & đúng lề: Trái 2,5cm | Phải 1,5cm | Trên 1,5cm | Dưới 1,5cm */
            #tab-forms #form-a4-sheet {
                width: 794px !important;
                min-width: 794px !important;
                min-height: 1123px;
                box-sizing: border-box !important;
                /* CSS shorthand: top right bottom left */
                padding: 1.5cm 1.5cm 1.5cm 2.5cm !important;
                background: #FFFFFF !important;
                color: #000000 !important;
                font-family: "Times New Roman", Times, serif !important;
                font-size: 12pt !important;
                line-height: 1.38 !important;
                border: 1px solid #CBD5E1;
                box-shadow: 0 4px 16px rgba(15, 23, 42, 0.14) !important;
            }

            /* Khối quốc hiệu / tên cơ quan chuẩn thể thức văn bản Đảng */
            #tab-forms #form-a4-sheet .a4-head-grid {
                display: grid !important;
                grid-template-columns: 44% 56% !important;
                gap: 6px;
                text-align: center !important;
                margin-bottom: 14px !important;
                font-size: 11.5pt !important;
                line-height: 1.35 !important;
                color: #000000 !important;
            }
            #tab-forms #form-a4-sheet .a4-head-grid > div {
                min-width: 0;
            }
            #tab-forms #form-a4-sheet .a4-title {
                text-align: center !important;
                font-size: 13.5pt !important;
                font-weight: 700 !important;
                text-transform: uppercase !important;
                line-height: 1.3 !important;
                margin: 10px 0 4px !important;
                color: #000000 !important;
            }
            #tab-forms #form-a4-sheet .a4-sub {
                text-align: center !important;
                font-size: 11.5pt !important;
                line-height: 1.4 !important;
                margin: 2px 0 10px !important;
                color: #000000 !important;
            }

            /* Tiêu đề phần (VD: I. CHI TIẾT..., II. TỔNG HỢP...) */
            #tab-forms #form-a4-sheet h3,
            #tab-forms #form-a4-sheet h4 {
                font-family: "Times New Roman", Times, serif !important;
                font-size: 11.5pt !important;
                font-weight: 700 !important;
                margin: 12px 0 5px !important;
                color: #000000 !important;
                break-after: avoid;
                page-break-after: avoid;
            }

            /* Bảng dữ liệu A4: cố định 100% khung nội dung 17,0cm (21 - 2,5 - 1,5), hiển thị rõ không tràn */
            #tab-forms #form-a4-sheet table.a4-table {
                width: 100% !important;
                table-layout: fixed !important;
                border-collapse: collapse !important;
                margin: 6px 0 12px !important;
                font-family: "Times New Roman", Times, serif !important;
                font-size: 10.5pt !important;
                line-height: 1.3 !important;
                color: #000000 !important;
                font-variant-numeric: tabular-nums;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols {
                font-size: 9.8pt !important;
                line-height: 1.26 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table thead {
                display: table-header-group;
            }
            #tab-forms #form-a4-sheet table.a4-table tr {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            #tab-forms #form-a4-sheet table.a4-table th,
            #tab-forms #form-a4-sheet table.a4-table td {
                border: 1px solid #000000 !important;
                padding: 4.5px 4.5px !important;
                vertical-align: middle !important;
                white-space: normal !important;
                word-wrap: break-word !important;
                overflow-wrap: break-word !important;
                hyphens: none !important;
                box-sizing: border-box !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols th,
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols td {
                padding: 4px 3.5px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table th {
                position: relative;
                text-align: center !important;
                font-weight: 700 !important;
                background: #F1F5F9 !important;
                color: #000000 !important;
                padding-top: 6px !important;
                padding-bottom: 6px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table td.af-td-group {
                background: #F8FAFC !important;
                font-weight: 700 !important;
                text-align: left !important;
                padding: 5px 6px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table tr.af-row-total td {
                background: #F8FAFC !important;
                font-weight: 700 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table td.af-align-center { text-align: center !important; }
            #tab-forms #form-a4-sheet table.a4-table td.af-align-left   { text-align: left !important; }
            #tab-forms #form-a4-sheet table.a4-table td.af-align-right  { text-align: right !important; }

            /* Đảm bảo đường link minh chứng trong bảng A4 xuống dòng gọn, không kéo tràn cột */
            #tab-forms #form-a4-sheet table.a4-table a {
                word-break: break-word !important;
                overflow-wrap: anywhere !important;
                color: #1D4ED8;
            }

            /* Khối chữ ký cuối trang */
            #tab-forms #form-a4-sheet .a4-footer-grid {
                display: grid !important;
                grid-template-columns: 48% 52% !important;
                gap: 8px;
                margin-top: 18px !important;
                font-size: 11.5pt !important;
                line-height: 1.4 !important;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                color: #000000 !important;
            }

            /* Tay nắm kéo canh chỉnh độ rộng cột & chiều cao hàng (chỉ hiện trên màn hình) */
            .af-col-resizer {
                position: absolute;
                top: 0;
                right: -4px;
                bottom: 0;
                width: 8px;
                cursor: col-resize;
                user-select: none;
                touch-action: none;
                z-index: 6;
            }
            .af-col-resizer::after {
                content: "";
                position: absolute;
                top: 4px;
                bottom: 4px;
                left: 3px;
                width: 2px;
                border-radius: 2px;
                background: transparent;
                transition: background 0.14s ease;
            }
            #tab-forms #form-a4-sheet table.a4-table th:hover .af-col-resizer::after,
            .af-col-resizer.dragging::after {
                background: #8B1A1A;
            }

            #tab-forms #form-a4-sheet table.a4-table tbody td.af-row-anchor {
                position: relative;
            }
            .af-row-resizer {
                position: absolute;
                left: 0;
                right: -1px;
                bottom: -3px;
                height: 6px;
                cursor: row-resize;
                user-select: none;
                touch-action: none;
                z-index: 5;
            }
            .af-row-resizer::after {
                content: "";
                position: absolute;
                left: 2px;
                right: 2px;
                top: 2px;
                height: 2px;
                background: transparent;
                transition: background 0.14s ease;
            }
            #tab-forms #form-a4-sheet table.a4-table tbody tr:hover td.af-row-anchor .af-row-resizer::after,
            .af-row-resizer.dragging::after {
                background: rgba(139, 26, 26, 0.55);
            }

            /* -------------------------------------------------
               RESPONSIVE ĐIỆN THOẠI: NÉN 4 MỤC TRÊN 1 HÀNG DUY NHẤT
               ------------------------------------------------- */
            @media (max-width: 768px) {
                #tab-forms .section-head {
                    flex-direction: column !important;
                    align-items: stretch !important;
                    gap: 8px !important;
                }
                #tab-forms .section-head > .toolbar {
                    display: flex !important;
                    flex-wrap: wrap !important;
                    gap: 6px !important;
                    width: 100% !important;
                }
                #tab-forms #form-scope-select {
                    flex: 1 1 100% !important;
                    width: 100% !important;
                    min-width: 0 !important;
                    height: 38px !important;
                    font-size: 13px !important;
                }
                #tab-forms .section-head > .toolbar > .btn {
                    flex: 1 1 0 !important;
                    min-width: 0 !important;
                    padding: 7px 6px !important;
                    font-size: 11.5px !important;
                }

                #tab-forms .panel-head {
                    flex-direction: column !important;
                    align-items: stretch !important;
                    gap: 7px !important;
                    padding: 9px 8px !important;
                }

                /* Nén cả 4 mục: GIỜ GIẢNG | NCKH | NCTT | DỰ GIỜ & TG trên ĐÚNG 1 HÀNG */
                #tab-forms #form-selector-bar {
                    display: flex !important;
                    flex-wrap: nowrap !important;
                    align-items: stretch !important;
                    justify-content: space-between !important;
                    gap: 4px !important;
                    width: 100% !important;
                    min-width: 0 !important;
                    overflow: hidden !important;
                }
                #tab-forms #form-selector-bar .box-btn {
                    flex: 1 1 auto !important;
                    min-width: 0 !important;
                    white-space: nowrap !important;
                    text-align: center !important;
                    padding: 7px 5px !important;
                    font-size: 10.5px !important;
                    font-weight: 800 !important;
                    letter-spacing: 0 !important;
                    line-height: 1.2 !important;
                    border-radius: 7px !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }

                /* Hàng 2 nút Fit / 100% gọn 2 cột đều nhau */
                #tab-forms .panel-head > .toolbar:not(#form-selector-bar) {
                    display: grid !important;
                    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    gap: 6px !important;
                    width: 100% !important;
                }
                #tab-forms .panel-head > .toolbar:not(#form-selector-bar) .btn {
                    width: 100% !important;
                    padding: 5.5px 6px !important;
                    font-size: 11.5px !important;
                }

                .af-margin-toolbar {
                    padding: 5px 10px;
                    font-size: 10.5px;
                }
                .af-margin-hint-drag {
                    display: none;
                }
            }

            /* Điện thoại màn hình cực hẹp (<= 360px): đảm bảo vẫn gọn đúng 1 hàng */
            @media (max-width: 360px) {
                #tab-forms .panel-head {
                    padding: 8px 6px !important;
                }
                #tab-forms #form-selector-bar {
                    gap: 3px !important;
                }
                #tab-forms #form-selector-bar .box-btn {
                    padding: 6px 3px !important;
                    font-size: 9.4px !important;
                    border-width: 1px !important;
                }
            }

            /* -------------------------------------------------
               CHẾ ĐỘ IN PDF: KHÔNG BỊ LẶP LỀ & GIỮ CHỮ SẮC NÉT
               ------------------------------------------------- */
            @media print {
                .af-margin-toolbar,
                .af-col-resizer,
                .af-row-resizer {
                    display: none !important;
                }
                #tab-forms.active #form-a4-sheet {
                    width: 100% !important;
                    min-width: 0 !important;
                    min-height: 0 !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    border: none !important;
                    box-shadow: none !important;
                }
                #tab-forms.active #form-a4-sheet table.a4-table {
                    page-break-inside: auto !important;
                }
                #tab-forms.active #form-a4-sheet table.a4-table tr {
                    page-break-inside: avoid !important;
                    break-inside: avoid !important;
                }
                #tab-forms.active #form-a4-sheet table.a4-table thead {
                    display: table-header-group !important;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /**
     * Chỉ áp dụng @page margin 1.5cm 1.5cm 1.5cm 2.5cm khi đang đứng ở mục SỐ LIỆU CHI TIẾT
     * để không ảnh hưởng khổ in riêng của Lịch giảng.
     */
    function syncDynamicPrintPageStyle() {
        if (!document.head) return;
        let pStyle = document.getElementById(PRINT_PAGE_STYLE_ID);
        if (isFormsTabActive()) {
            if (!pStyle) {
                pStyle = document.createElement('style');
                pStyle.id = PRINT_PAGE_STYLE_ID;
                document.head.appendChild(pStyle);
            }
            const css = '@page { size: A4 portrait; margin: 1.5cm 1.5cm 1.5cm 2.5cm; }';
            if (pStyle.textContent !== css) pStyle.textContent = css;
        } else if (pStyle) {
            pStyle.remove();
        }
    }

    // =========================================================================
    // 3. CẬP NHẬT NHÃN GIAO DIỆN (1, 2, 3) — BẢO TOÀN PHÂN QUYỀN GỐC
    // =========================================================================
    function patchFormStaticLabels() {
        if (isPatchingLabels) return;
        isPatchingLabels = true;
        try {
            // 1. Ẩn dòng phụ đề (vẫn giữ nguyên logic phân quyền trong core)
            const sub = document.getElementById('forms-scope-sub');
            if (sub) {
                sub.style.display = 'none';
                if (sub.textContent !== '') sub.textContent = '';
            }

            // 2. Rút gọn "THAO GIẢNG, DỰ GIỜ" → "DỰ GIỜ & TG"
            const btnTg = document.querySelector('#form-selector-bar .box-btn[data-form="thaogiang"]');
            if (btnTg && btnTg.textContent.trim() !== 'DỰ GIỜ & TG') {
                btnTg.textContent = 'DỰ GIỜ & TG';
                btnTg.setAttribute('title', 'Thao giảng, dự giờ');
            }

            // Đảm bảo 3 nút còn lại luôn ngắn gọn đồng nhất
            const shortLabels = {
                giogiang: 'GIỜ GIẢNG',
                nckh: 'NCKH',
                nctt: 'NCTT'
            };
            Object.keys(shortLabels).forEach(function (k) {
                const b = document.querySelector('#form-selector-bar .box-btn[data-form="' + k + '"]');
                if (b && b.textContent.trim() !== shortLabels[k]) {
                    b.textContent = shortLabels[k];
                }
            });

            // 3. Đổi text trong hộp chọn phạm vi (#form-scope-select)
            const scopeSel = document.getElementById('form-scope-select');
            if (scopeSel) {
                const optKhoa = scopeSel.querySelector('option[value="KHOA"]');
                if (optKhoa && optKhoa.textContent.trim() !== 'Xem cả Khoa') {
                    optKhoa.textContent = 'Xem cả Khoa';
                }
                const optSelf = scopeSel.querySelector('option[value="SELF"]');
                if (optSelf && optSelf.textContent.trim() !== 'Xem cá nhân') {
                    optSelf.textContent = 'Xem cá nhân';
                }
            }

            // Gắn thanh thông tin thể thức & nút đặt lại cột/hàng ngay trên khung xem trước
            ensureMarginToolbarDOM();
            syncDynamicPrintPageStyle();
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi cập nhật nhãn:', err);
        } finally {
            isPatchingLabels = false;
        }
    }

    function ensureMarginToolbarDOM() {
        const scaleOuter = document.getElementById('form-scale-outer');
        if (!scaleOuter || !scaleOuter.parentNode) return;

        let bar = document.getElementById('af-margin-toolbar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'af-margin-toolbar';
            bar.className = 'af-margin-toolbar no-print';
            bar.innerHTML =
                '<span class="af-margin-badge">' +
                    '📐 Chuẩn A4 · Lề: Trái 2,5cm · Phải 1,5cm · Trên 1,5cm · Dưới 1,5cm' +
                    '<span class="af-margin-hint-drag" style="font-weight:400; color:#64748B;"> (rê mép cột/hàng để kéo chỉnh)</span>' +
                '</span>' +
                '<button type="button" class="af-reset-btn" id="af-btn-reset-layout" style="display:none;" title="Đưa toàn bộ độ rộng cột và chiều cao hàng về chuẩn tự động">↺ Đặt lại cột/hàng</button>';
            scaleOuter.parentNode.insertBefore(bar, scaleOuter);

            const resetBtn = bar.querySelector('#af-btn-reset-layout');
            if (resetBtn) {
                resetBtn.addEventListener('click', resetCurrentFormLayout);
            }
        }
        updateResetButtonVisibility();
    }

    function updateResetButtonVisibility() {
        const btn = document.getElementById('af-btn-reset-layout');
        if (!btn) return;
        const formKey = getActiveFormKey();
        const colStore = readJsonStorage(COL_WIDTHS_KEY);
        const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
        const hasCustom = Object.keys(colStore).some(function (k) { return k.indexOf(formKey + '::') === 0; })
            || Object.keys(rowStore).some(function (k) { return k.indexOf(formKey + '::') === 0; });
        btn.style.display = hasCustom ? 'inline-flex' : 'none';
    }

    // =========================================================================
    // 4. ĐỊNH DẠNG BẢNG A4 THÔNG MINH & TÍNH TỶ LỆ CỘT CHUẨN NGỮ NGHĨA
    // =========================================================================
    function getTableHeaderInfo(table) {
        const thead = table.querySelector('thead');
        const rows = thead ? Array.from(thead.rows) : (table.rows.length ? [table.rows[0]] : []);
        if (!rows.length) return { labels: [], colCount: 0 };

        const grid = [];
        let maxCols = 0;

        rows.forEach(function (tr, rIdx) {
            if (!grid[rIdx]) grid[rIdx] = [];
            let cIdx = 0;
            Array.from(tr.cells).forEach(function (cell) {
                while (grid[rIdx][cIdx] !== undefined) cIdx++;
                const rs = Math.max(1, cell.rowSpan || 1);
                const cs = Math.max(1, cell.colSpan || 1);
                const txt = String(cell.textContent || '').replace(/\s+/g, ' ').trim();
                for (let r = 0; r < rs; r++) {
                    if (!grid[rIdx + r]) grid[rIdx + r] = [];
                    for (let c = 0; c < cs; c++) {
                        grid[rIdx + r][cIdx + c] = txt;
                    }
                }
                cIdx += cs;
                if (cIdx > maxCols) maxCols = cIdx;
            });
        });

        const labels = [];
        for (let c = 0; c < maxCols; c++) {
            const parts = [];
            for (let r = 0; r < grid.length; r++) {
                const v = grid[r] && grid[r][c];
                if (v && parts[parts.length - 1] !== v) parts.push(v);
            }
            labels.push(parts.join(' ').trim());
        }
        return { labels: labels, colCount: maxCols };
    }

    function getColumnSemanticSpec(headerText) {
        const h = String(headerText || '').toLowerCase().replace(/\s+/g, ' ').trim();

        if (/^(stt|tt|số\s*tt|s\.tt)$/.test(h)) {
            return { weight: 5.2, align: 'center', minPct: 4.0, textFormat: true };
        }
        if (/mã\s*tính|mã\s*số|^mã$|mã\s*gv|mã\s*sp/.test(h)) {
            return { weight: 7.5, align: 'center', minPct: 5.5, textFormat: true };
        }
        if (/tỷ\s*lệ|hệ\s*số|^ngạch$|ngạch/.test(h)) {
            return { weight: 7.8, align: 'center', minPct: 5.5, textFormat: true };
        }
        if (/số\s*người|người\s*chia|số\s*lượt|^lượt$|số\s*bài|^sl$|số\s*lượng/.test(h)) {
            return { weight: 7.8, align: 'center', minPct: 5.5, textFormat: false };
        }
        if (/họ\s*và\s*tên|họ\s*tên|giảng\s*viên|tác\s*giả/.test(h)) {
            return { weight: 21, align: 'left', minPct: 12.0, textFormat: true };
        }
        if (/chức\s*vụ|đơn\s*vị|học\s*vị/.test(h)) {
            return { weight: 12, align: 'left', minPct: 8.0, textFormat: true };
        }
        if (/nội\s*dung|tên\s*bài|công\s*trình|sản\s*phẩm|chủ\s*đề|đề\s*tài|bài\s*viết|tạp\s*chí/.test(h)) {
            return { weight: 29, align: 'left', minPct: 14.0, textFormat: true };
        }
        if (/địa\s*điểm|cơ\s*sở|nơi\s*đi|nơi\s*công\s*tác/.test(h)) {
            return { weight: 16, align: 'left', minPct: 10.0, textFormat: true };
        }
        if (/từ\s*ngày|đến\s*ngày|thời\s*gian|ngày\s*tháng|ngày\s*thực\s*hiện|^ngày$/.test(h)) {
            return { weight: 12.5, align: 'center', minPct: 8.0, textFormat: true };
        }
        if (/minh\s*chứng|quyết\s*định|số\s*qđ|hồ\s*sơ|nguồn/.test(h)) {
            return { weight: 12.5, align: 'left', minPct: 8.0, textFormat: true };
        }
        if (/đánh\s*giá|xếp\s*loại|kết\s*quả|tình\s*trạng|trạng\s*thái/.test(h)) {
            return { weight: 11.5, align: 'center', minPct: 8.0, textFormat: true };
        }
        if (/ghi\s*chú/.test(h)) {
            return { weight: 11.5, align: 'left', minPct: 7.0, textFormat: true };
        }
        if (/%|đạt$/.test(h)) {
            return { weight: 8.5, align: 'right', minPct: 6.0, textFormat: false };
        }
        if (/dự\s*giờ|thao\s*giảng|số\s*lần|^lần$|số\s*ngày|^ngày$/.test(h)) {
            return { weight: 9.0, align: 'center', minPct: 6.0, textFormat: false };
        }
        if (/định\s*mức|giảng\s*tt|trực\s*tiếp|đứng\s*lớp|quy\s*đổi|thực\s*hiện|thực\s*nhận|tổng\s*cộng|tổng\s*giờ|tổng\s*số|tổng$|giờ\s*chuẩn|chênh\s*lệch|thiếu|vượt|tiết|giờ/.test(h)) {
            return { weight: 9.8, align: 'right', minPct: 6.5, textFormat: false };
        }
        return { weight: 11, align: 'left', minPct: 6.0, textFormat: true };
    }

    function computeNormalizedWidths(specs) {
        const total = specs.reduce(function (s, sp) { return s + sp.weight; }, 0) || 1;
        const pcts = specs.map(function (sp) {
            return Math.max(sp.minPct, (sp.weight / total) * 100);
        });
        const sumAfterMin = pcts.reduce(function (s, p) { return s + p; }, 0) || 100;
        const rounded = pcts.map(function (p) {
            return Math.round((p / sumAfterMin) * 1000) / 10;
        });
        // Bù phần làm tròn vào cột rộng nhất để tổng đúng chính xác 100%
        const sumRounded = rounded.reduce(function (s, p) { return s + p; }, 0);
        let widestIdx = 0;
        for (let i = 1; i < rounded.length; i++) {
            if (rounded[i] > rounded[widestIdx]) widestIdx = i;
        }
        rounded[widestIdx] = Math.round((rounded[widestIdx] + (100 - sumRounded)) * 10) / 10;
        return rounded;
    }

    function applyColGroupWidths(table, widthsPct) {
        let cg = table.querySelector(':scope > colgroup.af-colgroup');
        if (!cg) {
            // Gỡ colgroup cũ nếu có để tránh lệch số lượng cột
            table.querySelectorAll(':scope > colgroup').forEach(function (el) { el.remove(); });
            cg = document.createElement('colgroup');
            cg.className = 'af-colgroup';
            table.insertBefore(cg, table.firstChild);
        }
        cg.innerHTML = widthsPct.map(function (w) {
            return '<col style="width:' + w.toFixed(1) + '%;">';
        }).join('');
    }

    function applyBodyCellAlignments(table, specs, rowHeights) {
        const tbodyList = table.tBodies ? Array.from(table.tBodies) : [];
        const allRows = [];
        tbodyList.forEach(function (tb) {
            Array.from(tb.rows).forEach(function (tr) { allRows.push(tr); });
        });
        if (table.tFoot) {
            Array.from(table.tFoot.rows).forEach(function (tr) { allRows.push(tr); });
        }

        const spanOccupy = [];
        allRows.forEach(function (tr, rIdx) {
            if (!spanOccupy[rIdx]) spanOccupy[rIdx] = [];
            const txtRow = String(tr.textContent || '').trim();
            const cells = Array.from(tr.cells);
            const firstCell = cells[0];
            const firstColSpan = firstCell ? (firstCell.colSpan || 1) : 1;

            // Nhận diện dòng tiêu đề nhóm (VD: I. Đề tài khoa học...) trong bảng NCKH
            const isGroupHeaderRow = cells.length === 1 && firstColSpan >= Math.max(3, specs.length - 1);
            if (isGroupHeaderRow) {
                firstCell.classList.add('af-td-group');
            }

            // Nhận diện dòng Tổng cộng / Cộng
            const isTotalRow = !isGroupHeaderRow && (
                (tr.parentNode && tr.parentNode.tagName === 'TFOOT') ||
                /^(tổng cộng|tổng số|cộng chung|cộng:|tổng:)\b/i.test(txtRow)
            );
            if (isTotalRow) {
                tr.classList.add('af-row-total');
            }

            // Áp dụng chiều cao hàng do người dùng đã kéo chỉnh (nếu có)
            const savedH = rowHeights && rowHeights[String(rIdx)];
            if (savedH && Number(savedH) >= 20) {
                tr.style.height = Math.round(Number(savedH)) + 'px';
            }

            let cIdx = 0;
            cells.forEach(function (td) {
                while (spanOccupy[rIdx][cIdx]) cIdx++;
                const rs = Math.max(1, td.rowSpan || 1);
                const cs = Math.max(1, td.colSpan || 1);

                for (let r = 0; r < rs; r++) {
                    if (!spanOccupy[rIdx + r]) spanOccupy[rIdx + r] = [];
                    for (let c = 0; c < cs; c++) {
                        spanOccupy[rIdx + r][cIdx + c] = true;
                    }
                }

                // Không ghi đè căn lề lên ô gộp nhiều cột hoặc dòng tiêu đề nhóm
                if (!isGroupHeaderRow && cs === 1 && specs[cIdx]) {
                    td.classList.remove('af-align-left', 'af-align-center', 'af-align-right');
                    td.classList.add('af-align-' + specs[cIdx].align);
                }

                cIdx += cs;
            });
        });
    }

    function attachTableResizers(table, tableKey, widthsPct, colCount) {
        // 1. Tay nắm kéo độ rộng cột trên hàng đầu của thead
        const thead = table.querySelector('thead');
        if (thead && thead.rows.length > 0 && colCount >= 2) {
            const hdrRow = thead.rows[0];
            // Gỡ tay nắm cũ trước khi gắn mới
            table.querySelectorAll('.af-col-resizer').forEach(function (el) { el.remove(); });

            // Chỉ gắn tay nắm vào các ô lá không gộp nhiều cột ở hàng cuối hoặc ô có colSpan===1
            const targetCells = [];
            Array.from(hdrRow.cells).forEach(function (th) {
                if ((th.colSpan || 1) === 1) targetCells.push(th);
            });
            const colMap = [];
            let curCol = 0;
            Array.from(hdrRow.cells).forEach(function (th) {
                const cs = Math.max(1, th.colSpan || 1);
                if (cs === 1 && curCol < colCount - 1) {
                    colMap.push({ th: th, colIdx: curCol });
                }
                curCol += cs;
            });

            colMap.forEach(function (entry) {
                const handle = document.createElement('span');
                handle.className = 'af-col-resizer no-print';
                handle.setAttribute('title', 'Kéo trái/phải để canh độ rộng cột (Nhấp đúp đặt lại)');

                handle.addEventListener('dblclick', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const store = readJsonStorage(COL_WIDTHS_KEY);
                    delete store[tableKey];
                    writeJsonStorage(COL_WIDTHS_KEY, store);
                    optimizeFormTables(true);
                    showToastSafe('Đã đặt lại độ rộng cột về chuẩn tự động.');
                });

                handle.addEventListener('pointerdown', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const startX = ev.clientX;
                    const rect = table.getBoundingClientRect();
                    const rawW = table.offsetWidth || rect.width || 642;
                    const scale = rawW > 0 ? (rect.width / rawW) : 1;
                    const startWidths = widthsPct.slice();
                    const leftIdx = entry.colIdx;
                    const rightIdx = leftIdx + 1;
                    const pairSum = (startWidths[leftIdx] || 10) + (startWidths[rightIdx] || 10);
                    const minLeft = 4.0;
                    const minRight = 4.0;

                    handle.classList.add('dragging');
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'col-resize';
                    if (handle.setPointerCapture) {
                        try { handle.setPointerCapture(ev.pointerId); } catch (e) {}
                    }

                    const onMove = function (mEv) {
                        const dxUnscaled = (mEv.clientX - startX) / (scale || 1);
                        const dPct = (dxUnscaled / rawW) * 100;
                        let newLeft = startWidths[leftIdx] + dPct;
                        newLeft = Math.max(minLeft, Math.min(pairSum - minRight, newLeft));
                        const newRight = pairSum - newLeft;
                        widthsPct[leftIdx] = Math.round(newLeft * 10) / 10;
                        widthsPct[rightIdx] = Math.round(newRight * 10) / 10;
                        applyColGroupWidths(table, widthsPct);
                    };

                    const onUp = function () {
                        handle.classList.remove('dragging');
                        document.body.style.userSelect = '';
                        document.body.style.cursor = '';
                        const store = readJsonStorage(COL_WIDTHS_KEY);
                        store[tableKey] = widthsPct.slice();
                        writeJsonStorage(COL_WIDTHS_KEY, store);
                        updateResetButtonVisibility();
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerup', onUp);
                        document.removeEventListener('pointercancel', onUp);
                        syncFitPreview();
                    };

                    document.addEventListener('pointermove', onMove);
                    document.addEventListener('pointerup', onUp);
                    document.addEventListener('pointercancel', onUp);
                });

                entry.th.appendChild(handle);
            });
        }

        // 2. Tay nắm kéo chiều cao hàng ở cạnh dưới ô đầu tiên mỗi dòng tbody
        table.querySelectorAll('.af-row-resizer').forEach(function (el) { el.remove(); });
        const tbodyRows = [];
        if (table.tBodies) {
            Array.from(table.tBodies).forEach(function (tb) {
                Array.from(tb.rows).forEach(function (tr) { tbodyRows.push(tr); });
            });
        }
        tbodyRows.forEach(function (tr, rIdx) {
            const firstTd = tr.cells[0];
            if (!firstTd) return;
            firstTd.classList.add('af-row-anchor');

            const rHandle = document.createElement('span');
            rHandle.className = 'af-row-resizer no-print';
            rHandle.setAttribute('title', 'Kéo lên/xuống để canh chiều cao hàng (Nhấp đúp đặt lại)');

            rHandle.addEventListener('dblclick', function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                tr.style.height = '';
                const store = readJsonStorage(ROW_HEIGHTS_KEY);
                if (store[tableKey]) {
                    delete store[tableKey][String(rIdx)];
                    if (!Object.keys(store[tableKey]).length) delete store[tableKey];
                    writeJsonStorage(ROW_HEIGHTS_KEY, store);
                }
                updateResetButtonVisibility();
                syncFitPreview();
            });

            rHandle.addEventListener('pointerdown', function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                const startY = ev.clientY;
                const tableRect = table.getBoundingClientRect();
                const scale = table.offsetWidth > 0 ? (tableRect.width / table.offsetWidth) : 1;
                const startH = tr.offsetHeight || 28;

                rHandle.classList.add('dragging');
                document.body.style.userSelect = 'none';
                document.body.style.cursor = 'row-resize';
                if (rHandle.setPointerCapture) {
                    try { rHandle.setPointerCapture(ev.pointerId); } catch (e) {}
                }

                const onMove = function (mEv) {
                    const dyUnscaled = (mEv.clientY - startY) / (scale || 1);
                    const nextH = Math.max(22, Math.min(320, Math.round(startH + dyUnscaled)));
                    tr.style.height = nextH + 'px';
                };

                const onUp = function () {
                    rHandle.classList.remove('dragging');
                    document.body.style.userSelect = '';
                    document.body.style.cursor = '';
                    const store = readJsonStorage(ROW_HEIGHTS_KEY);
                    if (!store[tableKey]) store[tableKey] = {};
                    store[tableKey][String(rIdx)] = Math.round(parseFloat(tr.style.height) || tr.offsetHeight || 28);
                    writeJsonStorage(ROW_HEIGHTS_KEY, store);
                    updateResetButtonVisibility();
                    document.removeEventListener('pointermove', onMove);
                    document.removeEventListener('pointerup', onUp);
                    document.removeEventListener('pointercancel', onUp);
                    syncFitPreview();
                };

                document.addEventListener('pointermove', onMove);
                document.addEventListener('pointerup', onUp);
                document.addEventListener('pointercancel', onUp);
            });

            firstTd.appendChild(rHandle);
        });
    }

    function syncFitPreview() {
        try {
            if (typeof window.fitA4Preview === 'function') {
                requestAnimationFrame(window.fitA4Preview);
            }
        } catch (err) {
            // Bỏ qua nếu hàm co giãn chưa sẵn sàng
        }
    }

    function optimizeFormTables(forceReapply) {
        if (isOptimizingSheet) return;
        const sheet = document.getElementById('form-a4-sheet');
        if (!sheet) return;

        isOptimizingSheet = true;
        try {
            const formKey = getActiveFormKey();
            const colStore = readJsonStorage(COL_WIDTHS_KEY);
            const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
            const tables = Array.from(sheet.querySelectorAll('table.a4-table'));

            tables.forEach(function (table, tIdx) {
                if (!forceReapply && table.getAttribute('data-af-opt') === '1') return;

                const info = getTableHeaderInfo(table);
                if (!info.colCount) return;

                // Tự thu cỡ chữ nhẹ khi bảng có >= 7 cột để vừa đẹp trong vùng 17,0cm
                table.classList.toggle('af-compact-cols', info.colCount >= 7);

                const specs = info.labels.map(getColumnSemanticSpec);
                const tableKey = formKey + '::' + tIdx + '::' + info.colCount;
                const savedCols = colStore[tableKey];
                const useWidths = (Array.isArray(savedCols) && savedCols.length === info.colCount)
                    ? savedCols.map(function (n) { return Math.max(3.5, Number(n) || 5); })
                    : computeNormalizedWidths(specs);

                // Lưu danh sách metadata để xuất Word/Excel chính xác
                table.setAttribute('data-af-widths', JSON.stringify(useWidths));
                table.setAttribute('data-af-specs', JSON.stringify(specs));

                applyColGroupWidths(table, useWidths);
                applyBodyCellAlignments(table, specs, rowStore[tableKey] || null);
                attachTableResizers(table, tableKey, useWidths.slice(), info.colCount);
                table.setAttribute('data-af-opt', '1');
            });

            updateResetButtonVisibility();
            syncFitPreview();
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi canh chỉnh bảng A4:', err);
        } finally {
            isOptimizingSheet = false;
        }
    }

    function scheduleOptimize(delay) {
        clearTimeout(optimizeTimer);
        optimizeTimer = setTimeout(function () {
            patchFormStaticLabels();
            optimizeFormTables(false);
        }, delay !== undefined ? delay : 30);
    }

    function resetCurrentFormLayout() {
        const formKey = getActiveFormKey();
        const colStore = readJsonStorage(COL_WIDTHS_KEY);
        const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
        Object.keys(colStore).forEach(function (k) {
            if (k.indexOf(formKey + '::') === 0) delete colStore[k];
        });
        Object.keys(rowStore).forEach(function (k) {
            if (k.indexOf(formKey + '::') === 0) delete rowStore[k];
        });
        writeJsonStorage(COL_WIDTHS_KEY, colStore);
        writeJsonStorage(ROW_HEIGHTS_KEY, rowStore);

        const sheet = document.getElementById('form-a4-sheet');
        if (sheet) {
            sheet.querySelectorAll('table.a4-table tbody tr').forEach(function (tr) {
                tr.style.height = '';
            });
            sheet.querySelectorAll('table.a4-table').forEach(function (t) {
                t.removeAttribute('data-af-opt');
            });
        }
        optimizeFormTables(true);
        showToastSafe('Đã đặt lại độ rộng cột và chiều cao hàng về chuẩn tự động.');
    }

    // =========================================================================
    // 5. XUẤT WORD (.DOC) & EXCEL (.XLS) CHUẨN LỀ TRÁI 2,5CM / PHẢI-TRÊN-DƯỚI 1,5CM
    // =========================================================================
    function convertDivGridToBorderlessTable(gridEl, leftPct, rightPct, fontSizePt) {
        const children = Array.from(gridEl.children);
        const leftHtml = children[0] ? children[0].innerHTML : '';
        const rightHtml = children[1] ? children[1].innerHTML : '';
        const tbl = document.createElement('table');
        tbl.setAttribute('style', 'width:100%; border-collapse:collapse; border:none; margin:4pt 0 8pt; font-family:"Times New Roman",serif; font-size:' + fontSizePt + 'pt; line-height:1.35; color:#000;');
        tbl.innerHTML =
            '<tr>' +
                '<td style="width:' + leftPct + '%; border:none; vertical-align:top; text-align:center; padding:0 4pt 0 0;">' + leftHtml + '</td>' +
                '<td style="width:' + rightPct + '%; border:none; vertical-align:top; text-align:center; padding:0 0 0 4pt;">' + rightHtml + '</td>' +
            '</tr>';
        return tbl;
    }

    function clonePreparedSheetForExport(targetFormat) {
        const sheet = document.getElementById('form-a4-sheet');
        if (!sheet || !sheet.innerHTML.trim()) return null;

        const clone = sheet.cloneNode(true);
        // Xóa tay kéo & các phần tử chỉ hiển thị trên web
        clone.querySelectorAll('.no-print, .af-col-resizer, .af-row-resizer').forEach(function (el) {
            el.remove();
        });

        // Chuyển CSS Grid (Word không hỗ trợ) sang bảng không viền chuẩn
        clone.querySelectorAll('.a4-head-grid').forEach(function (g) {
            const tbl = convertDivGridToBorderlessTable(g, 44, 56, 11.5);
            g.parentNode.replaceChild(tbl, g);
        });
        clone.querySelectorAll('.a4-footer-grid').forEach(function (g) {
            const tbl = convertDivGridToBorderlessTable(g, 48, 52, 11.5);
            tbl.style.marginTop = '14pt';
            g.parentNode.replaceChild(tbl, g);
        });

        // Đồng bộ inline styles cho mọi bảng số liệu (để Word & Excel giữ đúng cột, hàng, viền, căn lề)
        const tables = Array.from(clone.querySelectorAll('table.a4-table'));
        tables.forEach(function (tbl) {
            let widths = [];
            let specs = [];
            try { widths = JSON.parse(tbl.getAttribute('data-af-widths') || '[]'); } catch (e) {}
            try { specs = JSON.parse(tbl.getAttribute('data-af-specs') || '[]'); } catch (e) {}

            const colCount = widths.length || getTableHeaderInfo(tbl).colCount || 1;
            const fontPt = colCount >= 7 ? 9.5 : 10.5;
            tbl.setAttribute('style', 'width:100%; table-layout:fixed; border-collapse:collapse; margin:6pt 0 10pt; font-family:"Times New Roman",serif; font-size:' + fontPt + 'pt; line-height:1.28; color:#000;');

            if (targetFormat === 'excel' && widths.length) {
                const totalPx = 680; // Khớp chiều ngang in 17,0cm
                let cg = tbl.querySelector(':scope > colgroup');
                if (!cg) {
                    cg = document.createElement('colgroup');
                    tbl.insertBefore(cg, tbl.firstChild);
                }
                cg.innerHTML = widths.map(function (w) {
                    return '<col width="' + Math.round((w / 100) * totalPx) + '">';
                }).join('');
            } else if (widths.length) {
                let cg = tbl.querySelector(':scope > colgroup');
                if (!cg) {
                    cg = document.createElement('colgroup');
                    tbl.insertBefore(cg, tbl.firstChild);
                }
                cg.innerHTML = widths.map(function (w) {
                    return '<col style="width:' + w.toFixed(1) + '%;">';
                }).join('');
            }

            // Gán width trực tiếp vào ô thead hàng đầu để MS Word tôn trọng tuyệt đối
            if (tbl.tHead && tbl.tHead.rows.length > 0 && widths.length) {
                let cPos = 0;
                Array.from(tbl.tHead.rows[0].cells).forEach(function (th) {
                    const cs = Math.max(1, th.colSpan || 1);
                    if (cs === 1 && widths[cPos] !== undefined) {
                        th.setAttribute('width', widths[cPos].toFixed(1) + '%');
                        th.style.width = widths[cPos].toFixed(1) + '%';
                    }
                    th.style.border = '0.75pt solid #000000';
                    th.style.backgroundColor = '#F1F5F9';
                    th.style.fontWeight = 'bold';
                    th.style.textAlign = 'center';
                    th.style.verticalAlign = 'middle';
                    th.style.padding = '4pt 3pt';
                    th.style.whiteSpace = 'normal';
                    cPos += cs;
                });
            }

            // Gán viền, đệm ô & căn lề rõ ràng cho từng ô th/td
            tbl.querySelectorAll('th, td').forEach(function (cell) {
                cell.style.border = '0.75pt solid #000000';
                cell.style.verticalAlign = 'middle';
                if (!cell.style.padding) cell.style.padding = '3.5pt 3.5pt';
                cell.style.whiteSpace = 'normal';

                if (cell.classList.contains('af-td-group')) {
                    cell.style.backgroundColor = '#F8FAFC';
                    cell.style.fontWeight = 'bold';
                    cell.style.textAlign = 'left';
                } else if (cell.classList.contains('af-align-center')) {
                    cell.style.textAlign = 'center';
                } else if (cell.classList.contains('af-align-right')) {
                    cell.style.textAlign = 'right';
                } else if (cell.classList.contains('af-align-left')) {
                    cell.style.textAlign = 'left';
                }

                if (cell.parentNode && cell.parentNode.classList.contains('af-row-total')) {
                    cell.style.fontWeight = 'bold';
                    cell.style.backgroundColor = '#F8FAFC';
                }
            });

            // Bảo vệ định dạng văn bản cho cột Ngày / Mã / STT / Tỷ lệ khi mở bằng Excel
            if (targetFormat === 'excel' && specs.length) {
                Array.from(tbl.tBodies || []).forEach(function (tb) {
                    Array.from(tb.rows).forEach(function (tr) {
                        let cPos = 0;
                        Array.from(tr.cells).forEach(function (td) {
                            const cs = Math.max(1, td.colSpan || 1);
                            if (cs === 1 && specs[cPos] && specs[cPos].textFormat) {
                                td.style.msoNumberFormat = '\\@';
                            }
                            cPos += cs;
                        });
                    });
                });
            }
        });

        // Căn chỉnh tiêu đề trên Word/Excel
        clone.querySelectorAll('.a4-title').forEach(function (el) {
            el.setAttribute('style', 'text-align:center; font-size:13.5pt; font-weight:bold; text-transform:uppercase; margin:8pt 0 3pt; color:#000;');
        });
        clone.querySelectorAll('.a4-sub').forEach(function (el) {
            el.setAttribute('style', 'text-align:center; font-size:11pt; margin:2pt 0 8pt; color:#000; line-height:1.35;');
        });

        return clone;
    }

    function exportCurrentFormWordExt(origFn) {
        try {
            optimizeFormTables(false);
            const clone = clonePreparedSheetForExport('word');
            if (!clone) {
                if (typeof origFn === 'function') return origFn();
                showToastSafe('Chưa có dữ liệu biểu mẫu để xuất Word.');
                return;
            }

            const formKey = getActiveFormKey();
            const wordHtml =
                '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
                'xmlns:w="urn:schemas-microsoft-com:office:word" ' +
                'xmlns="http://www.w3.org/TR/REC-html40">' +
                '<head><meta charset="utf-8">' +
                '<style>' +
                    '@page Section1 { size: 21.0cm 29.7cm; margin: 1.5cm 1.5cm 1.5cm 2.5cm; mso-header-margin: 0.8cm; mso-footer-margin: 0.8cm; mso-paper-source: 0; }' +
                    'div.Section1 { page: Section1; }' +
                    'body { font-family: "Times New Roman", serif; font-size: 12pt; color: #000000; line-height: 1.35; margin: 0; padding: 0; }' +
                    'h3, h4 { font-family: "Times New Roman", serif; font-size: 11.5pt; font-weight: bold; margin: 10pt 0 4pt; page-break-after: avoid; }' +
                    'tr { page-break-inside: avoid; }' +
                    'thead { display: table-header-group; }' +
                '</style></head>' +
                '<body><div class="Section1">' + clone.innerHTML + '</div></body></html>';

            const blob = new Blob(['\uFEFF' + wordHtml], { type: 'application/msword;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = getFormFileBaseName(formKey) + '_' + getActiveScopeSuffix() + '_' + todayISO() + '.doc';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

            showToastSafe('Đã xuất Word (.doc) chuẩn A4 (Trái 2,5cm · Phải/Trên/Dưới 1,5cm)!');
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi xuất Word, chuyển về hàm gốc:', err);
            if (typeof origFn === 'function') return origFn();
        }
    }

    function exportCurrentFormExcelExt(origFn) {
        try {
            optimizeFormTables(false);
            const clone = clonePreparedSheetForExport('excel');
            if (!clone) {
                if (typeof origFn === 'function') return origFn();
                showToastSafe('Chưa có dữ liệu biểu mẫu để xuất Excel.');
                return;
            }

            const formKey = getActiveFormKey();
            // Excel dùng đơn vị inch: 2,5cm = 0,984in | 1,5cm = 0,591in
            const xlsHtml =
                '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
                'xmlns:x="urn:schemas-microsoft-com:office:excel" ' +
                'xmlns="http://www.w3.org/TR/REC-html40">' +
                '<head><meta charset="utf-8">' +
                '<!--[if gte mso 9]><xml>' +
                '<x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>' +
                '<x:Name>' + getFormFileBaseName(formKey).slice(0, 28) + '</x:Name>' +
                '<x:WorksheetOptions>' +
                    '<x:Print>' +
                        '<x:ValidPrinterInfo/>' +
                        '<x:PaperSizeIndex>9</x:PaperSizeIndex>' +
                        '<x:FitWidth>1</x:FitWidth>' +
                        '<x:FitHeight>0</x:FitHeight>' +
                    '</x:Print>' +
                    '<x:PageSetup>' +
                        '<x:Layout x:Orientation="Portrait"/>' +
                        '<x:Header x:Margin="0.3"/>' +
                        '<x:Footer x:Margin="0.3"/>' +
                        '<x:PageMargins x:Bottom="0.591" x:Left="0.984" x:Right="0.591" x:Top="0.591"/>' +
                    '</x:PageSetup>' +
                '</x:WorksheetOptions>' +
                '</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>' +
                '</xml><![endif]-->' +
                '<style>' +
                    'body { font-family: "Times New Roman", serif; font-size: 10.5pt; color: #000000; }' +
                    'table { border-collapse: collapse; width: 100%; }' +
                    'th, td { border: 0.5pt solid #000000; padding: 3pt 4pt; vertical-align: middle; white-space: normal; }' +
                '</style></head>' +
                '<body>' + clone.innerHTML + '</body></html>';

            const blob = new Blob(['\uFEFF' + xlsHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = getFormFileBaseName(formKey) + '_' + getActiveScopeSuffix() + '_' + todayISO() + '.xls';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

            showToastSafe('Đã xuất Excel (.xls) chuẩn A4 (Trái 2,5cm · Phải/Trên/Dưới 1,5cm)!');
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi xuất Excel, chuyển về hàm gốc:', err);
            if (typeof origFn === 'function') return origFn();
        }
    }

    // =========================================================================
    // 6. GẮN WRAPPER AN TOÀN & THEO DÕI DOM (KHÔNG GÂY VÒNG LẶP)
    // =========================================================================
    function wrapAfter(fnName, afterFn) {
        const orig = window[fnName];
        if (typeof orig !== 'function' || orig.__wrappedAfV1) return;
        const wrapped = function () {
            const res = orig.apply(this, arguments);
            try {
                afterFn();
            } catch (err) {
                console.warn('[addon-forms.js] Lỗi hook sau ' + fnName + ':', err);
            }
            return res;
        };
        wrapped.__wrappedAfV1 = true;
        window[fnName] = wrapped;
    }

    function installObservers() {
        if (typeof MutationObserver === 'undefined') return;

        // Theo dõi nội dung bảng biểu mẫu thay đổi khi lọc/đổi mục/tải Cloud
        const sheet = document.getElementById('form-a4-sheet');
        if (sheet && !sheetObserver) {
            sheetObserver = new MutationObserver(function () {
                if (isOptimizingSheet) return;
                const hasUnopt = Array.from(sheet.querySelectorAll('table.a4-table')).some(function (t) {
                    return t.getAttribute('data-af-opt') !== '1';
                });
                if (hasUnopt) scheduleOptimize(25);
            });
            sheetObserver.observe(sheet, { childList: true });
        }

        // Bảo vệ nhãn "Xem cả Khoa" / "Xem cá nhân" không bị script khác ghi đè
        const scopeSel = document.getElementById('form-scope-select');
        if (scopeSel && !scopeObserver) {
            scopeObserver = new MutationObserver(function () {
                if (!isPatchingLabels) patchFormStaticLabels();
            });
            scopeObserver.observe(scopeSel, { childList: true, characterData: true, subtree: true });
        }

        // Bảo vệ nhãn "DỰ GIỜ & TG"
        const bar = document.getElementById('form-selector-bar');
        if (bar && !barObserver) {
            barObserver = new MutationObserver(function () {
                if (!isPatchingLabels) patchFormStaticLabels();
            });
            barObserver.observe(bar, { childList: true, characterData: true, subtree: true });
        }
    }

    function installHooks() {
        ['renderFormPreview', 'selectForm', 'renderAll', 'switchTab', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(function (fnName) {
            wrapAfter(fnName, function () {
                patchFormStaticLabels();
                scheduleOptimize(35);
            });
        });

        // Bọc xuất Word / Excel để giữ đúng lề A4 và độ rộng cột đã canh chỉnh
        if (typeof window.exportCurrentFormWord === 'function' && !window.exportCurrentFormWord.__wrappedAfV1) {
            const origW = window.exportCurrentFormWord;
            const wrappedW = function () { return exportCurrentFormWordExt(origW); };
            wrappedW.__wrappedAfV1 = true;
            window.exportCurrentFormWord = wrappedW;
        }
        if (typeof window.exportCurrentFormExcel === 'function' && !window.exportCurrentFormExcel.__wrappedAfV1) {
            const origE = window.exportCurrentFormExcel;
            const wrappedE = function () { return exportCurrentFormExcelExt(origE); };
            wrappedE.__wrappedAfV1 = true;
            window.exportCurrentFormExcel = wrappedE;
        }

        // Đảm bảo khổ lề @page luôn khớp ngay trước khi bấm In PDF
        if (typeof window.print === 'function' && !window.print.__wrappedAfV1) {
            const origPrint = window.print.bind(window);
            const wrappedPrint = function () {
                try { syncDynamicPrintPageStyle(); } catch (e) {}
                return origPrint();
            };
            wrappedPrint.__wrappedAfV1 = true;
            window.print = wrappedPrint;
        }
        window.addEventListener('beforeprint', syncDynamicPrintPageStyle);
    }

    function initFormsAddon() {
        if (isInitialized) return;
        const tab = document.getElementById('tab-forms');
        if (!tab) return;
        isInitialized = true;

        ensureStyles();
        patchFormStaticLabels();
        installHooks();
        installObservers();
        scheduleOptimize(40);

        // Chạy bồi nhẹ sau khi các addon khác (addon-lichgiang.js, addon-quydoi.js) nạp xong
        setTimeout(function () {
            patchFormStaticLabels();
            optimizeFormTables(false);
        }, 500);
        setTimeout(function () {
            patchFormStaticLabels();
            optimizeFormTables(false);
        }, 1200);

        console.info('[addon-forms.js] v' + VERSION_TAG + ' (Chuẩn A4 lề 2,5/1,5cm & 4 nút 1 hàng mobile) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initFormsAddon);
        } else {
            initFormsAddon();
        }
        window.addEventListener('load', function () {
            setTimeout(function () {
                if (!isInitialized) initFormsAddon();
                else {
                    patchFormStaticLabels();
                    scheduleOptimize(40);
                }
            }, 90);
        });
    } catch (err) {
        console.error('[addon-forms.js] Lỗi khởi tạo:', err);
    }
})();