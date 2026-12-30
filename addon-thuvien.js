/**
 * =========================================================================
 * GÓI MỞ RỘNG: THƯ VIỆN CÁ NHÂN & TRÌNH XEM GIÁO ÁN / SLIDE PDF (addon-thuvien.js — v1.1 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản ĐẦY ĐỦ 100% — KHÔNG rút gọn, KHÔNG dùng alert() / confirm().
 *
 * Thực hiện đầy đủ 7 yêu cầu chỉnh sửa mục THƯ VIỆN CÁ NHÂN (#tab-lectures):
 *  1. Đổi tiêu đề: "THƯ VIỆN CÁ NHÂN — GIÁO ÁN & SLIDE BẮT BUỘC"
 *     -> "THƯ VIỆN CÁ NHÂN (Giáo án, Slide)".
 *  2. Ẩn dòng phụ đề "Tự động liệt kê toàn bộ bài giảng được phân công...".
 *  3. Đổi tiêu đề bảng 1 -> "DANH MỤC BÀI GIẢNG ĐƯỢC PHÂN CÔNG".
 *  4. Đổi lựa chọn "Tất cả vai trò (ĐG1/ĐG2/DP)" -> "Tất cả vai trò".
 *  5. Trên điện thoại (<= 768px): nén cả 3 ô lọc ("Tất cả học phần",
 *     "Tất cả vai trò", "Tất cả trạng thái") nằm trọn trên đúng 1 hàng ngang.
 *  6. Gọn nhẹ tiêu đề & bảng biểu (áp dụng cho cả 2 bảng):
 *       - "Bài giảng & Vai trò phân công" -> "Tên Bài giảng"
 *       - Bỏ "Luồng 1:" và "(Bắt buộc)" -> "Giáo án"
 *       - Bỏ "Luồng 2:" và "(Bắt buộc)" -> "Slide"
 *       - Trên điện thoại tự chuyển thành thẻ gọn 2 cột (Giáo án | Slide),
 *         không phải cuộn ngang mất thẩm mỹ.
 *  7. Trình xem trực tiếp Giáo án & Slide (ưu tiên PDF) ngay trên giao diện:
 *       - Slide PDF (.pdf / data:application/pdf): vẽ bằng PDF.js sắc nét
 *         trên cả iPhone, Android và Laptop; hỗ trợ lật từng trang Slide
 *         (nút ◀ ▶, phím mũi tên, vuốt cảm ứng), đổi sang Cuộn dọc,
 *         phóng to/thu nhỏ, Toàn màn hình trình chiếu & tải về.
 *       - Link Google Drive / Google Slides / Google Docs: tự đổi sang
 *         đường dẫn /preview hoặc /embed xem trực tiếp trong App.
 *       - Giáo án PDF / Ảnh / Word (.doc, .docx URL hoặc .docx tải lên):
 *         tự mở trình xem phù hợp ngay trên giao diện.
 *       - Khi thêm/bổ sung tệp Slide trong hộp thoại, tự lọc ưu tiên .PDF
 *         và hiển thị nhắc nhẹ định dạng chuẩn .PDF.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.1';
    const STYLE_ID = 'addon-thuvien-css';
    const VIEWER_ID = 'tv-viewer-overlay';
    const PDFJS_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const MAMMOTH_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';

    // Trạng thái khởi tạo & bộ theo dõi DOM (chống lặp vô hạn)
    let isInitialized = false;
    let initAttempts = 0;
    let isEnhancing = false;
    let enhanceTimer = null;
    let tabObserver = null;
    let assignedObserver = null;
    let extraObserver = null;
    let modalObserver = null;

    // Trạng thái tải thư viện ngoài theo nhu cầu
    let pdfJsPromise = null;
    let mammothPromise = null;

    // Trạng thái trình xem tài liệu đang mở
    const viewerState = {
        open: false,
        sessionId: 0,
        kind: 'slide',             // 'ga' | 'slide'
        title: '',
        filename: '',
        sourceUrl: '',             // link gốc hoặc data:
        downloadUrl: '',           // link tải về trực tiếp
        openNewTabUrl: '',         // link mở tab mới
        blobUrl: '',               // Blob URL tạo tạm (thu hồi khi đóng)
        engine: 'none',            // 'pdfjs' | 'iframe' | 'image' | 'docx' | 'fallback'
        iframeAltUrl: '',          // URL dự phòng (VD: MS Office <-> Google Docs Viewer)
        iframeCurrentAlt: false,
        pdfDoc: null,
        pdfPage: 1,
        pdfTotal: 0,
        pdfMode: 'single',         // 'single' (mặc định Slide) | 'scroll' (mặc định Giáo án)
        pdfScale: 1,               // hệ số phóng to bổ sung so với Vừa khung
        pdfRenderTask: null,
        imgZoom: 1,
        isPseudoFs: false,
        touchStartX: 0,
        touchStartY: 0,
        touchActive: false
    };

    // =========================================================================
    // 1. HÀM TIỆN ÍCH AN TOÀN (KHÔNG DÙNG alert() / confirm())
    // =========================================================================
    function getApp() {
        return window.KHOA_APP || null;
    }

    function esc(val) {
        const APP = getApp();
        if (APP && typeof APP.esc === 'function') return APP.esc(val);
        return String(val == null ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function toastSafe(msg) {
        const APP = getApp();
        if (APP && typeof APP.showToast === 'function') {
            APP.showToast(msg);
            return;
        }
        const el = document.getElementById('toast');
        if (!el) return;
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el.__tvTimer);
        el.__tvTimer = setTimeout(function () { el.style.display = 'none'; }, 3200);
    }

    function isHttpUrl(url) {
        return /^https?:\/\//i.test(String(url || '').trim());
    }

    function isSafeDataUrl(url) {
        return /^data:(?:application\/pdf|image\/[a-z0-9.+-]+|application\/msword|application\/vnd\.openxmlformats-officedocument\.[a-z0-9.+-]+|application\/vnd\.ms-powerpoint|application\/octet-stream)(?:;[^,]*)?,/i.test(String(url || '').trim());
    }

    function safeUrl(url) {
        const s = String(url || '').trim();
        if (!s) return '';
        if (isHttpUrl(s) || isSafeDataUrl(s)) return s;
        return '';
    }

    function getDataMime(dataUrl) {
        const m = String(dataUrl || '').match(/^data:([^;,]+)[;,]/i);
        return m ? m[1].toLowerCase() : '';
    }

    function dataUrlToUint8Array(dataUrl) {
        const s = String(dataUrl || '').trim();
        const commaIdx = s.indexOf(',');
        if (commaIdx < 0) throw new Error('Chuỗi data URL không hợp lệ.');
        const header = s.slice(0, commaIdx).toLowerCase();
        const body = s.slice(commaIdx + 1).replace(/\s+/g, '');

        if (header.indexOf(';base64') >= 0) {
            const binary = atob(body);
            const len = binary.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return bytes;
        }
        const decoded = decodeURIComponent(body);
        const out = new Uint8Array(decoded.length);
        for (let i = 0; i < decoded.length; i++) {
            out[i] = decoded.charCodeAt(i);
        }
        return out;
    }

    function revokeCurrentBlobUrl() {
        if (viewerState.blobUrl) {
            try { URL.revokeObjectURL(viewerState.blobUrl); } catch (e) {}
            viewerState.blobUrl = '';
        }
    }

    function createTempBlobUrl(bytes, mime) {
        revokeCurrentBlobUrl();
        try {
            const blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
            viewerState.blobUrl = URL.createObjectURL(blob);
            return viewerState.blobUrl;
        } catch (err) {
            return '';
        }
    }

    function normalizeText(str) {
        return String(str || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function detectExt(url, filename) {
        const candidate = String(filename || url || '').split('?')[0].split('#')[0].trim().toLowerCase();
        const m = candidate.match(/\.([a-z0-9]{2,5})$/i);
        return m ? m[1] : '';
    }

    function isPdfResource(url, filename, mimeHint) {
        const s = String(url || '');
        const mime = String(mimeHint || (s.startsWith('data:') ? getDataMime(s) : '')).toLowerCase();
        if (mime === 'application/pdf') return true;
        if (detectExt(url, filename) === 'pdf') return true;
        if (/\.pdf(?:[?#]|$)/i.test(s)) return true;
        return false;
    }

    function isImageResource(url, filename, mimeHint) {
        const s = String(url || '');
        const mime = String(mimeHint || (s.startsWith('data:') ? getDataMime(s) : '')).toLowerCase();
        if (mime.startsWith('image/')) return true;
        const ext = detectExt(url, filename);
        return ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].indexOf(ext) >= 0;
    }

    function isDocxResource(url, filename, mimeHint) {
        const s = String(url || '');
        const mime = String(mimeHint || (s.startsWith('data:') ? getDataMime(s) : '')).toLowerCase();
        if (mime.indexOf('wordprocessingml.document') >= 0) return true;
        return detectExt(url, filename) === 'docx';
    }

    function isPptResource(url, filename, mimeHint) {
        const s = String(url || '');
        const mime = String(mimeHint || (s.startsWith('data:') ? getDataMime(s) : '')).toLowerCase();
        if (mime.indexOf('powerpoint') >= 0 || mime.indexOf('presentationml') >= 0) return true;
        const ext = detectExt(url, filename);
        return ext === 'ppt' || ext === 'pptx';
    }

    function isDocLegacyResource(url, filename, mimeHint) {
        const s = String(url || '');
        const mime = String(mimeHint || (s.startsWith('data:') ? getDataMime(s) : '')).toLowerCase();
        if (mime === 'application/msword') return true;
        return detectExt(url, filename) === 'doc';
    }

    function extractGoogleDriveInfo(url) {
        const s = String(url || '').trim();
        if (!isHttpUrl(s)) return null;

        let u;
        try { u = new URL(s); } catch (e) { return null; }
        const host = u.hostname.toLowerCase();

        if (host.indexOf('drive.google.com') >= 0) {
            const folderMatch = u.pathname.match(/\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
            if (folderMatch) {
                return {
                    type: 'drive_folder',
                    id: folderMatch[1],
                    previewUrl: '',
                    downloadUrl: s
                };
            }
            const fileMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
            const idParam = u.searchParams.get('id');
            const id = fileMatch ? fileMatch[1] : idParam;
            if (id) {
                return {
                    type: 'drive_file',
                    id: id,
                    previewUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/preview',
                    downloadUrl: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id)
                };
            }
        }

        if (host.indexOf('docs.google.com') >= 0) {
            const presMatch = u.pathname.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/);
            if (presMatch) {
                return {
                    type: 'gslides',
                    id: presMatch[1],
                    previewUrl: 'https://docs.google.com/presentation/d/' + encodeURIComponent(presMatch[1]) + '/embed?start=false&loop=false&delayms=3000',
                    downloadUrl: 'https://docs.google.com/presentation/d/' + encodeURIComponent(presMatch[1]) + '/export/pdf'
                };
            }
            const docMatch = u.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
            if (docMatch) {
                return {
                    type: 'gdocs',
                    id: docMatch[1],
                    previewUrl: 'https://docs.google.com/document/d/' + encodeURIComponent(docMatch[1]) + '/preview',
                    downloadUrl: 'https://docs.google.com/document/d/' + encodeURIComponent(docMatch[1]) + '/export?format=pdf'
                };
            }
            const sheetMatch = u.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
            if (sheetMatch) {
                return {
                    type: 'gsheets',
                    id: sheetMatch[1],
                    previewUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetMatch[1]) + '/preview',
                    downloadUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetMatch[1]) + '/export?format=pdf'
                };
            }
        }

        return null;
    }

    function guessDownloadName(url, filename, kind) {
        if (filename && String(filename).trim()) return String(filename).trim();
        if (isHttpUrl(url)) {
            try {
                const seg = new URL(url).pathname.split('/').pop() || '';
                if (seg && seg.indexOf('.') > 0) return decodeURIComponent(seg);
            } catch (e) {}
        }
        return kind === 'slide' ? 'Slide_bai_giang.pdf' : 'Giao_an_bai_giang.pdf';
    }

    // =========================================================================
    // 2. NẠP CSS (THU GỌN 3 LỌC 1 HÀNG MOBILE, THẺ GỌN & TRÌNH XEM PDF)
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
        }

        style.textContent = `
            /* 2. Ẩn dòng phụ đề Thư viện cá nhân */
            #tab-lectures #lec-sub {
                display: none !important;
            }

            /* Tinh gọn khoảng cách tiêu đề & KPI */
            #tab-lectures .section-head {
                margin-bottom: 12px;
                align-items: center;
            }
            #tab-lectures .section-title {
                font-size: 18px;
                font-weight: 800;
                color: #0F172A;
            }

            /* 5. Thanh lọc 3 dropdown gọn trên Desktop & 1 hàng trên Mobile */
            #tab-lectures .tv-filter-row,
            #tab-lectures .panel-head .toolbar:has(#lec-filter-hp) {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
            }

            /* 6. Bảng gọn trên Laptop/Desktop */
            #tab-lectures table.tv-compact-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12.5px;
            }
            #tab-lectures table.tv-compact-table th {
                padding: 8px 9px !important;
                font-size: 11.8px !important;
                white-space: nowrap !important;
            }
            #tab-lectures table.tv-compact-table td {
                padding: 7.5px 9px !important;
                vertical-align: middle !important;
            }
            #tab-lectures table.tv-compact-table th[data-tv-col="hp"] {
                width: 68px;
                text-align: center;
            }
            #tab-lectures table.tv-compact-table th[data-tv-col="ga"],
            #tab-lectures table.tv-compact-table th[data-tv-col="slide"] {
                width: 158px;
            }
            #tab-lectures table.tv-compact-table th[data-tv-col="status"] {
                width: 112px;
                text-align: center;
            }
            #tab-lectures table.tv-compact-table th[data-tv-col="action"] {
                width: 88px;
                text-align: right;
            }
            #tab-lectures table.tv-compact-table td[data-tv-col="hp"],
            #tab-lectures table.tv-compact-table td[data-tv-col="status"] {
                text-align: center;
            }
            #tab-lectures table.tv-compact-table td[data-tv-col="action"] {
                text-align: right;
                white-space: nowrap;
            }

            /* 7. Nút / Nhãn bấm xem Giáo án & Slide ngay trên giao diện */
            .tv-view-chip {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 4px !important;
                max-width: 100% !important;
                padding: 4px 8.5px !important;
                margin: 2px 3px 2px 0 !important;
                border-radius: 7px !important;
                font-size: 11.5px !important;
                font-weight: 700 !important;
                line-height: 1.25 !important;
                text-decoration: none !important;
                cursor: pointer !important;
                white-space: nowrap !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                border: 1px solid #CBD5E1 !important;
                background: #F8FAFC !important;
                color: #1E293B !important;
                transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease !important;
            }
            .tv-view-chip:hover {
                transform: translateY(-1px);
            }
            .tv-view-chip.is-ga {
                background: #EFF6FF !important;
                border-color: #93C5FD !important;
                color: #1D4ED8 !important;
            }
            .tv-view-chip.is-ga:hover {
                background: #DBEAFE !important;
                border-color: #2563EB !important;
            }
            .tv-view-chip.is-slide {
                background: #FEF2F2 !important;
                border-color: #FCA5A5 !important;
                color: #991B1B !important;
            }
            .tv-view-chip.is-slide:hover {
                background: #FEE2E2 !important;
                border-color: #DC2626 !important;
            }
            .tv-pdf-tag {
                display: inline-block;
                font-size: 9px;
                font-weight: 800;
                padding: 1px 4px;
                border-radius: 4px;
                background: #991B1B;
                color: #FFFFFF;
                letter-spacing: 0.2px;
                flex-shrink: 0;
            }
            .tv-chip-txt {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .tv-missing-pill {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                padding: 3px 7.5px;
                border-radius: 6px;
                border: 1px dashed #CBD5E1;
                background: #F8FAFC;
                color: #64748B;
                font-size: 11px;
                font-weight: 600;
            }

            /* Ghi chú định dạng PDF trong modal thêm/bổ sung */
            .tv-slide-pdf-hint {
                display: flex;
                align-items: flex-start;
                gap: 6px;
                margin-top: 5px;
                padding: 6px 9px;
                border-radius: 7px;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                color: #991B1B;
                font-size: 11.5px;
                line-height: 1.4;
                font-weight: 600;
            }
            .tv-slide-pdf-hint.is-warn {
                background: #FFFBEB;
                border-color: #FCD34D;
                color: #92400E;
            }

            /* =====================================================
               GIAO DIỆN ĐIỆN THOẠI (<= 768px):
               - 3 ô lọc nằm trọn 1 hàng
               - Từng bài giảng biến thành thẻ gọn, KHÔNG cuộn ngang
               ===================================================== */
            @media (max-width: 768px) {
                #tab-lectures .section-head {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 8px;
                }
                #tab-lectures .section-title {
                    font-size: 16px;
                }
                #tab-lectures .section-head > .toolbar {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                }
                #tab-lectures .section-head > .toolbar .btn {
                    flex: 1;
                    font-size: 12px;
                    padding: 7px 10px;
                }

                #tab-lectures .kpi-strip {
                    margin-bottom: 12px;
                }
                #tab-lectures .kpi-cell {
                    padding: 9px 10px;
                }
                #tab-lectures .kpi-value {
                    font-size: 19px;
                }
                #tab-lectures .kpi-meta {
                    font-size: 10.5px;
                }

                #tab-lectures .panel-head {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 8px;
                    padding: 9px 10px;
                }
                #tab-lectures .panel-title {
                    font-size: 12.5px;
                }

                /* 5. Nén 3 ô lọc: Tất cả học phần | Tất cả vai trò | Tất cả trạng thái trên 1 hàng */
                #tab-lectures .tv-filter-row,
                #tab-lectures .panel-head .toolbar:has(#lec-filter-hp) {
                    display: grid !important;
                    grid-template-columns: 1.05fr 0.90fr 1.05fr !important;
                    gap: 4px !important;
                    width: 100% !important;
                    flex-wrap: nowrap !important;
                }
                #tab-lectures #lec-filter-hp,
                #tab-lectures #lec-filter-role,
                #tab-lectures #lec-filter-status {
                    width: 100% !important;
                    min-width: 0 !important;
                    height: 34px !important;
                    font-size: clamp(9.8px, 2.75vw, 11.5px) !important;
                    padding: 4px 13px 4px 5px !important;
                    letter-spacing: -0.15px !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                }

                /* 6. Bảng gọn dạng thẻ trên điện thoại — không tràn ngang */
                #tab-lectures .table-wrap {
                    overflow-x: visible !important;
                }
                #tab-lectures table.tv-compact-table thead {
                    display: none !important;
                }
                #tab-lectures table.tv-compact-table,
                #tab-lectures table.tv-compact-table tbody {
                    display: block !important;
                    width: 100% !important;
                }
                #tab-lectures table.tv-compact-table tbody tr:not(.tv-empty-row) {
                    display: grid !important;
                    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
                    grid-template-areas:
                        "hp     status"
                        "title  title"
                        "ga     slide"
                        "action action" !important;
                    gap: 6px 7px !important;
                    padding: 10px 10px 9px !important;
                    border-bottom: 1.5px solid #E2E8F0 !important;
                    background: #FFFFFF !important;
                    align-items: stretch !important;
                }
                #tab-lectures table.tv-compact-table tbody tr:not(.tv-empty-row):last-child {
                    border-bottom: none !important;
                }
                #tab-lectures table.tv-compact-table tbody tr.tv-empty-row,
                #tab-lectures table.tv-compact-table tbody tr.tv-empty-row td {
                    display: block !important;
                    width: 100% !important;
                    text-align: center !important;
                    padding: 16px 10px !important;
                }

                #tab-lectures table.tv-compact-table td {
                    display: block !important;
                    padding: 0 !important;
                    border: none !important;
                    min-width: 0 !important;
                    background: transparent !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="hp"] {
                    grid-area: hp !important;
                    justify-self: start !important;
                    align-self: center !important;
                    text-align: left !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="status"] {
                    grid-area: status !important;
                    justify-self: end !important;
                    align-self: center !important;
                    text-align: right !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="title"] {
                    grid-area: title !important;
                    font-size: 13px !important;
                    line-height: 1.35 !important;
                    color: #0F172A !important;
                    text-align: left !important;
                    padding: 1px 0 2px !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="ga"],
                #tab-lectures table.tv-compact-table td[data-tv-col="slide"] {
                    border: 1px solid #E2E8F0 !important;
                    border-radius: 8px !important;
                    background: #F8FAFC !important;
                    padding: 6px 7px !important;
                    text-align: left !important;
                    display: flex !important;
                    flex-direction: column !important;
                    justify-content: flex-start !important;
                    gap: 4px !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="ga"] {
                    grid-area: ga !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="slide"] {
                    grid-area: slide !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="ga"]::before {
                    content: "Giáo án";
                    font-size: 10.5px;
                    font-weight: 800;
                    color: #1E40AF;
                    text-transform: uppercase;
                    letter-spacing: 0.2px;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="slide"]::before {
                    content: "Slide (PDF)";
                    font-size: 10.5px;
                    font-weight: 800;
                    color: #991B1B;
                    text-transform: uppercase;
                    letter-spacing: 0.2px;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="ga"] .tv-view-chip,
                #tab-lectures table.tv-compact-table td[data-tv-col="slide"] .tv-view-chip {
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 5.5px 6px !important;
                    font-size: 11px !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="action"] {
                    grid-area: action !important;
                    justify-self: end !important;
                    display: flex !important;
                    flex-wrap: wrap !important;
                    justify-content: flex-end !important;
                    gap: 5px !important;
                    padding-top: 2px !important;
                }
                #tab-lectures table.tv-compact-table td[data-tv-col="action"] .btn,
                #tab-lectures table.tv-compact-table td[data-tv-col="action"] .btn-icon {
                    font-size: 11.5px !important;
                    padding: 4.5px 10px !important;
                }
            }

            @media (max-width: 360px) {
                #tab-lectures .tv-filter-row,
                #tab-lectures .panel-head .toolbar:has(#lec-filter-hp) {
                    gap: 3px !important;
                }
                #tab-lectures #lec-filter-hp,
                #tab-lectures #lec-filter-role,
                #tab-lectures #lec-filter-status {
                    font-size: 9.2px !important;
                    padding: 3px 11px 3px 4px !important;
                    letter-spacing: -0.25px !important;
                }
            }

            /* =====================================================
               7. TRÌNH XEM TRỰC TIẾP GIÁO ÁN & SLIDE PDF TRONG APP
               ===================================================== */
            .tv-viewer-overlay {
                display: none;
                position: fixed;
                inset: 0;
                z-index: 9500;
                background: rgba(15, 23, 42, 0.78);
                backdrop-filter: blur(3px);
                -webkit-backdrop-filter: blur(3px);
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .tv-viewer-overlay.open {
                display: flex;
            }
            .tv-viewer-overlay.is-fullscreen {
                padding: 0 !important;
                background: #0F172A !important;
            }

            .tv-viewer-box {
                width: min(1160px, 100%);
                height: min(92vh, 920px);
                background: #0F172A;
                border-radius: 14px;
                border: 1.5px solid rgba(212, 175, 55, 0.55);
                box-shadow: 0 24px 64px rgba(0, 0, 0, 0.52);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .tv-viewer-overlay.is-fullscreen .tv-viewer-box {
                width: 100vw !important;
                height: 100vh !important;
                height: 100dvh !important;
                border-radius: 0 !important;
                border: none !important;
            }

            .tv-viewer-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 10px 14px;
                background: linear-gradient(135deg, #4A0D12 0%, #0F172A 72%);
                border-bottom: 1.5px solid rgba(212, 175, 55, 0.45);
                color: #FFFFFF;
                flex-shrink: 0;
            }
            .tv-viewer-title-wrap {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
                flex: 1;
            }
            .tv-kind-badge {
                padding: 2.5px 8px;
                border-radius: 6px;
                font-size: 10.5px;
                font-weight: 800;
                letter-spacing: 0.35px;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .tv-kind-badge.is-slide {
                background: #DC2626;
                color: #FFFFFF;
                border: 1px solid #FCA5A5;
            }
            .tv-kind-badge.is-ga {
                background: #1D4ED8;
                color: #FFFFFF;
                border: 1px solid #93C5FD;
            }
            .tv-viewer-title {
                font-size: 13.5px;
                font-weight: 700;
                color: #FEF08A;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .tv-viewer-sub {
                font-size: 11px;
                color: #CBD5E1;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .tv-viewer-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 10px;
                padding: 7px 12px;
                background: #1E293B;
                border-bottom: 1px solid rgba(255, 255, 255, 0.12);
                color: #E2E8F0;
                flex-shrink: 0;
            }
            .tv-tb-group {
                display: inline-flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            .tv-tb-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                padding: 4.5px 9px;
                border-radius: 6px;
                border: 1px solid rgba(255, 255, 255, 0.22);
                background: rgba(255, 255, 255, 0.08);
                color: #F8FAFC;
                font-size: 11.8px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                text-decoration: none;
                transition: background 0.13s ease, border-color 0.13s ease;
            }
            .tv-tb-btn:hover:not(:disabled) {
                background: rgba(255, 255, 255, 0.18);
                border-color: #D4AF37;
            }
            .tv-tb-btn:disabled {
                opacity: 0.42;
                cursor: not-allowed;
            }
            .tv-tb-btn.active {
                background: #8B1A1A;
                border-color: #FDE68A;
                color: #FFFFFF;
            }
            .tv-tb-btn.is-close {
                background: rgba(220, 38, 38, 0.26);
                border-color: rgba(252, 165, 165, 0.5);
            }
            .tv-tb-btn.is-close:hover {
                background: #DC2626;
                border-color: #FFFFFF;
            }
            .tv-page-jump {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 11.8px;
                font-weight: 700;
                color: #F1F5F9;
            }
            .tv-page-jump input {
                width: 44px;
                padding: 3px 4px;
                border-radius: 5px;
                border: 1px solid rgba(255, 255, 255, 0.28);
                background: #0F172A;
                color: #FFFFFF;
                text-align: center;
                font-size: 11.8px;
                font-weight: 700;
            }
            .tv-zoom-readout {
                min-width: 42px;
                text-align: center;
                font-size: 11.5px;
                font-weight: 700;
                color: #FDE68A;
            }

            .tv-viewer-notice {
                display: none;
                padding: 6px 12px;
                font-size: 11.5px;
                line-height: 1.4;
                background: #FFFBEB;
                color: #92400E;
                border-bottom: 1px solid #FDE68A;
                flex-shrink: 0;
            }
            .tv-viewer-notice.show {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
            }
            .tv-viewer-notice.is-info {
                background: #EFF6FF;
                color: #1E3A8A;
                border-bottom-color: #BFDBFE;
            }

            .tv-viewer-stage {
                position: relative;
                flex: 1;
                min-height: 0;
                overflow: auto;
                -webkit-overflow-scrolling: touch;
                background: #334155;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: flex-start;
                padding: 14px;
            }
            .tv-viewer-stage.is-iframe,
            .tv-viewer-stage.is-single-slide {
                padding: 0;
            }
            .tv-viewer-stage.is-single-slide {
                padding: 10px;
                justify-content: center;
            }
            .tv-viewer-stage iframe {
                width: 100%;
                height: 100%;
                border: none;
                background: #FFFFFF;
                display: block;
            }

            .tv-pdf-single-wrap {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                min-height: 100%;
            }
            .tv-pdf-canvas-card {
                background: #FFFFFF;
                border-radius: 6px;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
                overflow: hidden;
                max-width: none;
                display: block;
            }
            .tv-pdf-scroll-list {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 14px;
                width: 100%;
                padding-bottom: 18px;
            }
            .tv-pdf-page-block {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 4px;
                max-width: 100%;
            }
            .tv-pdf-page-lbl {
                font-size: 11px;
                font-weight: 700;
                color: #E2E8F0;
                opacity: 0.9;
            }

            .tv-docx-paper {
                width: min(820px, 100%);
                background: #FFFFFF;
                color: #0F172A;
                padding: 28px 32px;
                border-radius: 8px;
                box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35);
                font-family: "Times New Roman", Times, serif;
                font-size: 14.5px;
                line-height: 1.55;
            }
            .tv-docx-paper img { max-width: 100%; height: auto; }
            .tv-docx-paper table { border-collapse: collapse; width: 100%; margin: 8px 0; }
            .tv-docx-paper td, .tv-docx-paper th { border: 1px solid #94A3B8; padding: 5px 7px; }

            .tv-img-preview {
                max-width: 100%;
                height: auto;
                border-radius: 6px;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.4);
                background: #FFFFFF;
                transform-origin: top center;
                transition: width 0.14s ease;
            }

            .tv-state-card {
                margin: auto;
                max-width: 460px;
                width: 100%;
                padding: 24px 20px;
                border-radius: 12px;
                background: #FFFFFF;
                color: #0F172A;
                text-align: center;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
            }
            .tv-state-card h4 {
                font-size: 15px;
                font-weight: 800;
                margin-bottom: 6px;
            }
            .tv-state-card p {
                font-size: 12.5px;
                color: #475569;
                line-height: 1.5;
                margin-bottom: 14px;
            }
            .tv-spinner {
                width: 30px;
                height: 30px;
                border-radius: 50%;
                border: 3px solid rgba(15, 23, 42, 0.14);
                border-top-color: #8B1A1A;
                margin: 0 auto 10px;
                animation: tvSpin 0.8s linear infinite;
            }
            @keyframes tvSpin { to { transform: rotate(360deg); } }

            /* Thanh lật trang nổi bên dưới khi xem Slide trên điện thoại */
            .tv-mobile-slide-bar {
                display: none;
                padding: 8px 12px;
                background: #1E293B;
                border-top: 1px solid rgba(255, 255, 255, 0.14);
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                flex-shrink: 0;
            }
            .tv-mobile-slide-bar.show {
                display: flex;
            }

            @media (max-width: 768px) {
                .tv-viewer-overlay {
                    padding: 0;
                }
                .tv-viewer-box {
                    width: 100vw;
                    height: 100vh;
                    height: 100dvh;
                    border-radius: 0;
                    border: none;
                }
                .tv-viewer-head {
                    padding: 8px 10px;
                }
                .tv-viewer-title {
                    font-size: 12.5px;
                }
                .tv-viewer-toolbar {
                    padding: 6px 8px;
                    gap: 5px;
                }
                .tv-tb-btn {
                    padding: 5px 8px;
                    font-size: 11px;
                }
                .tv-docx-paper {
                    padding: 16px 14px;
                    font-size: 13.5px;
                }
                .tv-viewer-stage {
                    padding: 8px;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // =========================================================================
    // 3. CẬP NHẬT NHÃN, TIÊU ĐỀ, 3 LỌC 1 HÀNG & DỮ LIỆU XEM TRỰC TIẾP
    // =========================================================================
    function patchStaticTextsAndHeaders() {
        const tab = document.getElementById('tab-lectures');
        if (!tab) return;

        // 1. Đổi tiêu đề chính
        const mainTitle = tab.querySelector('.section-head .section-title');
        const targetMain = 'THƯ VIỆN CÁ NHÂN (Giáo án, Slide)';
        if (mainTitle && mainTitle.textContent.trim() !== targetMain) {
            mainTitle.textContent = targetMain;
        }

        // 2. Ẩn dòng phụ đề
        const sub = document.getElementById('lec-sub');
        if (sub && sub.style.display !== 'none') {
            sub.style.display = 'none';
        }

        // Làm gọn chữ phụ ở các ô KPI cho đồng bộ (không đổi id hay số liệu)
        tab.querySelectorAll('.kpi-cell').forEach(function (cell) {
            const lbl = cell.querySelector('.kpi-label');
            const meta = cell.querySelector('.kpi-meta');
            if (lbl && lbl.textContent.trim() === 'Thiếu Slide trình bày') {
                lbl.textContent = 'Thiếu Slide';
            }
            if (meta && /2 luồng bắt buộc/i.test(meta.textContent || '')) {
                meta.textContent = 'Hoàn thiện Giáo án & Slide';
            }
        });

        // 3. Đổi tiêu đề bảng 1
        const assignedBody = document.getElementById('lectures-assigned-body');
        if (assignedBody) {
            const panel1 = assignedBody.closest('.panel');
            if (panel1) {
                const pTitle = panel1.querySelector('.panel-title');
                const targetP1 = 'DANH MỤC BÀI GIẢNG ĐƯỢC PHÂN CÔNG';
                if (pTitle && pTitle.textContent.trim() !== targetP1) {
                    pTitle.textContent = targetP1;
                }
            }
            const tbl1 = assignedBody.closest('table');
            if (tbl1) {
                tbl1.classList.add('tv-compact-table');
                const ths = tbl1.querySelectorAll('thead th');
                const map1 = ['hp', 'title', 'ga', 'slide', 'status', 'action'];
                ths.forEach(function (th, idx) {
                    if (map1[idx]) th.setAttribute('data-tv-col', map1[idx]);
                    if (idx === 1 && th.textContent.trim() !== 'Tên Bài giảng') {
                        th.textContent = 'Tên Bài giảng';
                    } else if (idx === 2 && th.textContent.trim() !== 'Giáo án') {
                        th.textContent = 'Giáo án';
                    } else if (idx === 3 && th.textContent.trim() !== 'Slide') {
                        th.textContent = 'Slide';
                    }
                });
            }
        }

        // 6b. Gọn tiêu đề bảng 2 (Tài liệu ngoài phân công)
        const extraBody = document.getElementById('lectures-table-body');
        if (extraBody) {
            const tbl2 = extraBody.closest('table');
            if (tbl2) {
                tbl2.classList.add('tv-compact-table');
                const ths = tbl2.querySelectorAll('thead th');
                const map2 = ['hp', 'title', 'ga', 'slide', 'status', 'action'];
                ths.forEach(function (th, idx) {
                    if (map2[idx]) th.setAttribute('data-tv-col', map2[idx]);
                    if (idx === 1 && th.textContent.trim() !== 'Tên bài giảng / Tài liệu') {
                        th.textContent = 'Tên bài giảng / Tài liệu';
                    } else if (idx === 2 && th.textContent.trim() !== 'Giáo án') {
                        th.textContent = 'Giáo án';
                    } else if (idx === 3 && th.textContent.trim() !== 'Slide') {
                        th.textContent = 'Slide';
                    }
                });
            }
        }

        // 4. Đổi "Tất cả vai trò (ĐG1/ĐG2/DP)" -> "Tất cả vai trò"
        const roleSel = document.getElementById('lec-filter-role');
        if (roleSel) {
            const optAll = roleSel.querySelector('option[value="ALL"]');
            if (optAll && optAll.textContent.trim() !== 'Tất cả vai trò') {
                optAll.textContent = 'Tất cả vai trò';
            }
        }

        // 5. Gắn class cho thanh chứa 3 ô lọc để nén nằm gọn trên 1 hàng ở điện thoại
        const hpSel = document.getElementById('lec-filter-hp');
        if (hpSel && hpSel.parentNode) {
            hpSel.parentNode.classList.add('tv-filter-row');
        }
    }

    function getLecturesListFromState() {
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function') return [];
        const st = APP.getState();
        if (!st) return [];
        const out = [];
        // Đọc đúng cả assignedLectures (bài phân công) & extraLectures (tài liệu bổ sung) của index.html
        if (st.assignedLectures && typeof st.assignedLectures === 'object') {
            Object.keys(st.assignedLectures).forEach(function (k) {
                const rec = st.assignedLectures[k];
                if (rec && typeof rec === 'object') {
                    out.push(Object.assign({ assignKey: k, id: k }, rec));
                }
            });
        }
        if (Array.isArray(st.extraLectures)) {
            st.extraLectures.forEach(function (rec) {
                if (rec && typeof rec === 'object') out.push(rec);
            });
        }
        if (Array.isArray(st.lectures)) {
            st.lectures.forEach(function (rec) {
                if (rec && typeof rec === 'object') out.push(rec);
            });
        } else if (st.lectures && typeof st.lectures === 'object') {
            Object.values(st.lectures).forEach(function (rec) {
                if (rec && typeof rec === 'object') out.push(rec);
            });
        }
        return out;
    }

    function getCurrentViewedGvId() {
        const sel = document.getElementById('lec-filter-gv');
        if (sel && sel.style.display !== 'none' && sel.value) {
            return sel.value;
        }
        const APP = getApp();
        const u = APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null;
        return u ? u.id : '';
    }

    function pickFileFromRecord(rec, kind) {
        if (!rec || typeof rec !== 'object') return null;

        if (kind === 'ga') {
            const url = safeUrl(rec.gaUrl || rec.gaLink || rec.lessonPlanUrl || rec.planUrl || (typeof rec.ga === 'string' ? rec.ga : '') || '');
            const data = safeUrl(rec.gaData || rec.gaFileData || rec.lessonPlanData || rec.planData || '');
            const name = rec.gaName || rec.gaFileName || rec.lessonPlanName || rec.planName || '';
            const chosen = data || url;
            return chosen ? { url: chosen, filename: name, isData: !!data && chosen === data } : null;
        }

        const url = safeUrl(rec.slideUrl || rec.slideLink || rec.slidesUrl || rec.pdfUrl || (typeof rec.slide === 'string' ? rec.slide : '') || '');
        const data = safeUrl(rec.slideData || rec.slideFileData || rec.slidesData || rec.pdfData || '');
        const name = rec.slideName || rec.slideFileName || rec.slidesName || rec.pdfName || '';
        const chosen = data || url;
        return chosen ? { url: chosen, filename: name, isData: !!data && chosen === data } : null;
    }

    function resolveRowRecord(tr) {
        const lectures = getLecturesListFromState();
        if (!tr || !lectures.length) return null;

        // Ưu tiên khớp chính xác theo key/ID trong onclick của các nút downloadLecFile / openAssignedLectureModal / deleteExtraLecture
        const html = tr.innerHTML || '';
        const fnKeyMatch = html.match(/(?:downloadLecFile|openAssignedLectureModal|deleteExtraLecture)\(\s*['"]([^'"]+)['"]/);
        if (fnKeyMatch) {
            const kTarget = fnKeyMatch[1];
            const exactByFn = lectures.find(function (l) {
                return l && (l.assignKey === kTarget || l.id === kTarget || l.key === kTarget);
            });
            if (exactByFn) return exactByFn;
        }

        const idMatches = html.match(/['"]((?:LEC|DOC|TL|ASS|EX_)[A-Za-z0-9_-]+)['"]/g) || [];
        for (let i = 0; i < idMatches.length; i++) {
            const candidateId = idMatches[i].slice(1, -1);
            const exact = lectures.find(function (l) {
                return l && (l.id === candidateId || l.assignKey === candidateId || l.key === candidateId);
            });
            if (exact) return exact;
        }

        // Khớp dự phòng theo học phần + tiêu đề bài giảng + mã GV đang xem
        const hpTxt = normalizeText((tr.cells[0] && tr.cells[0].textContent) || '').toUpperCase();
        const titleRaw = (tr.cells[1] && tr.cells[1].textContent) || '';
        const titleNorm = normalizeText(titleRaw);
        const gvId = getCurrentViewedGvId();

        const candidates = lectures.filter(function (l) {
            if (!l) return false;
            if (gvId && gvId !== 'ALL' && l.gvId && l.gvId !== gvId) return false;
            const lHp = normalizeText(l.hp || '').toUpperCase();
            if (hpTxt && lHp && hpTxt.indexOf(lHp) < 0 && lHp.indexOf(hpTxt) < 0) return false;
            const lTitle = normalizeText(l.title || l.lesson || l.name || '');
            if (!lTitle) return false;
            return titleNorm.indexOf(lTitle) >= 0 || lTitle.indexOf(titleNorm.slice(0, 26)) >= 0;
        });

        return candidates.length === 1 ? candidates[0] : null;
    }

    function extractRowDisplayTitle(tr, kind) {
        if (!tr || !tr.cells || !tr.cells[1]) {
            return kind === 'slide' ? 'Slide bài giảng' : 'Giáo án bài giảng';
        }
        const hp = ((tr.cells[0] && tr.cells[0].textContent) || '').replace(/\s+/g, ' ').trim();
        const titleCell = tr.cells[1];
        const strongEl = titleCell.querySelector('strong, b');
        const mainText = (strongEl ? strongEl.textContent : titleCell.textContent) || '';
        const cleanTitle = mainText.replace(/\s+/g, ' ').trim();
        return hp ? (hp + ' — ' + cleanTitle) : cleanTitle;
    }

    function isActionButtonNotView(el) {
        const oc = String(el.getAttribute('onclick') || '');
        const txt = normalizeText(el.textContent || '');
        const tt = normalizeText(el.getAttribute('title') || '');
        if (/delete|remove|edit|openlecturemodal|openassigned|update|upload|save|bổ sung|xóa|sửa|cập nhật|thêm/i.test(oc)) {
            return true;
        }
        if (/^(xóa|sửa|bổ sung|cập nhật|thêm|tải lên|upload|\+)/i.test(txt)) {
            return true;
        }
        if (/xóa|chỉnh sửa|bổ sung|cập nhật/i.test(tt)) {
            return true;
        }
        return false;
    }

    function makeChipLabel(kind, isPdf, rawText, filename) {
        const cleanRaw = String(rawText || '').replace(/[🔗📎👁️👁📄📊]+/g, '').replace(/\s+/g, ' ').trim();
        if (cleanRaw && cleanRaw.length >= 2 && cleanRaw.length <= 24 && !/^(https?:|data:)/i.test(cleanRaw)) {
            if (/^mở link$|^xem link$|^link$/i.test(cleanRaw)) {
                return kind === 'slide' ? 'Xem Slide' : 'Xem Giáo án';
            }
            if (/^tải về$|^download$|^xem tệp$|^xem$/i.test(cleanRaw)) {
                return kind === 'slide' ? (isPdf ? 'Xem Slide' : 'Xem tệp') : 'Xem Giáo án';
            }
            return cleanRaw;
        }
        if (filename && String(filename).trim()) {
            const fn = String(filename).trim();
            return fn.length > 20 ? (fn.slice(0, 18) + '…') : fn;
        }
        return kind === 'slide' ? (isPdf ? 'Xem Slide' : 'Xem tệp') : 'Xem Giáo án';
    }

    function enhanceFileCell(td, tr, kind) {
        if (!td) return;
        const docTitle = extractRowDisplayTitle(tr, kind);
        const rec = resolveRowRecord(tr);
        const recFile = pickFileFromRecord(rec, kind);
        const isSlide = kind === 'slide';

        // 1. Nâng cấp các thẻ <a> có sẵn trong ô
        let foundAnyPreview = false;
        Array.from(td.querySelectorAll('a[href]')).forEach(function (a) {
            if (isActionButtonNotView(a)) return;
            const rawHref = a.getAttribute('href') || '';
            const href = safeUrl(rawHref);
            if (!href) return;

            foundAnyPreview = true;
            const fileName = a.getAttribute('download') || a.getAttribute('data-tv-name') || (recFile && recFile.filename) || '';
            const isPdf = isPdfResource(href, fileName, '') || (isSlide && !!extractGoogleDriveInfo(href));

            a.classList.add('tv-view-chip', isSlide ? 'is-slide' : 'is-ga');
            a.setAttribute('data-tv-preview', '1');
            a.setAttribute('data-tv-kind', kind);
            a.setAttribute('data-tv-url', href);
            a.setAttribute('data-tv-name', fileName);
            a.setAttribute('data-tv-title', docTitle);
            a.setAttribute('title', isSlide ? 'Bấm để xem trực tiếp Slide trên giao diện' : 'Bấm để xem trực tiếp Giáo án trên giao diện');

            if (a.getAttribute('data-tv-labeled') !== '1') {
                const lbl = makeChipLabel(kind, isPdf, a.textContent, fileName);
                a.innerHTML =
                    '<span aria-hidden="true">👁</span>' +
                    '<span class="tv-chip-txt">' + esc(lbl) + '</span>' +
                    (isPdf ? '<span class="tv-pdf-tag">PDF</span>' : '');
                a.setAttribute('data-tv-labeled', '1');
            }
        });

        // 2. Nâng cấp nút xem tệp sẵn có (nếu index.html render <button> thay vì <a>)
        Array.from(td.querySelectorAll('button')).forEach(function (btn) {
            if (btn.classList.contains('tv-injected-chip')) {
                foundAnyPreview = true;
                return;
            }
            if (isActionButtonNotView(btn)) return;

            const oc = String(btn.getAttribute('onclick') || '');
            const looksLikeView = /view|preview|openfile|opendata|openproof|download/i.test(oc)
                || /xem|pdf|giáo án|slide|tệp|file/i.test(btn.textContent || '');

            if (looksLikeView && recFile) {
                foundAnyPreview = true;
                const isPdf = isPdfResource(recFile.url, recFile.filename, '') || (isSlide && !!extractGoogleDriveInfo(recFile.url));
                btn.classList.add('tv-view-chip', isSlide ? 'is-slide' : 'is-ga');
                btn.setAttribute('data-tv-preview', '1');
                btn.setAttribute('data-tv-kind', kind);
                btn.setAttribute('data-tv-url', recFile.url);
                btn.setAttribute('data-tv-name', recFile.filename || '');
                btn.setAttribute('data-tv-title', docTitle);
                if (btn.getAttribute('data-tv-labeled') !== '1') {
                    const lbl = makeChipLabel(kind, isPdf, btn.textContent, recFile.filename);
                    btn.innerHTML =
                        '<span aria-hidden="true">👁</span>' +
                        '<span class="tv-chip-txt">' + esc(lbl) + '</span>' +
                        (isPdf ? '<span class="tv-pdf-tag">PDF</span>' : '');
                    btn.setAttribute('data-tv-labeled', '1');
                }
            }
        });

        // 3. Nếu ô chưa có nút/link xem nào nhưng state.lectures có sẵn URL/file thì tự thêm nút Xem
        if (!foundAnyPreview && recFile && !td.querySelector('.tv-injected-chip')) {
            const isPdf = isPdfResource(recFile.url, recFile.filename, '') || (isSlide && !!extractGoogleDriveInfo(recFile.url));
            const lbl = makeChipLabel(kind, isPdf, '', recFile.filename);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tv-view-chip tv-injected-chip ' + (isSlide ? 'is-slide' : 'is-ga');
            btn.setAttribute('data-tv-preview', '1');
            btn.setAttribute('data-tv-kind', kind);
            btn.setAttribute('data-tv-url', recFile.url);
            btn.setAttribute('data-tv-name', recFile.filename || '');
            btn.setAttribute('data-tv-title', docTitle);
            btn.title = isSlide ? 'Bấm để xem trực tiếp Slide' : 'Bấm để xem trực tiếp Giáo án';
            btn.innerHTML =
                '<span aria-hidden="true">👁</span>' +
                '<span class="tv-chip-txt">' + esc(lbl) + '</span>' +
                (isPdf ? '<span class="tv-pdf-tag">PDF</span>' : '');
            td.innerHTML = '';
            td.appendChild(btn);
            foundAnyPreview = true;
        }

        // 4. Làm gọn ô trống ("Chưa có" / "Thiếu" / "—")
        if (!foundAnyPreview && !td.querySelector('.tv-missing-pill') && !td.querySelector('a, button')) {
            const raw = normalizeText(td.textContent || '');
            if (!raw || raw === '—' || raw === '-' || /chưa có|chưa nộp|thiếu|trống/i.test(raw)) {
                td.innerHTML = '<span class="tv-missing-pill">' + (isSlide ? 'Chưa có PDF' : 'Chưa có') + '</span>';
            }
        }
    }

    function enhanceLectureTbody(tbodyId) {
        const tbody = document.getElementById(tbodyId);
        if (!tbody) return;
        const map = ['hp', 'title', 'ga', 'slide', 'status', 'action'];

        Array.from(tbody.rows).forEach(function (tr) {
            if (!tr.cells || !tr.cells.length) return;
            // Dòng thông báo trống (colspan)
            if (tr.cells.length === 1 && (tr.cells[0].colSpan || 1) >= 4) {
                tr.classList.add('tv-empty-row');
                return;
            }
            tr.classList.remove('tv-empty-row');

            Array.from(tr.cells).forEach(function (td, idx) {
                if (map[idx]) td.setAttribute('data-tv-col', map[idx]);
            });

            // Làm gọn nhãn trạng thái ("Đủ 2 luồng" -> "Đã đủ", "Thiếu 2 luồng" -> "Chưa có")
            const statusCell = tr.cells[4];
            if (statusCell) {
                statusCell.querySelectorAll('.badge').forEach(function (b) {
                    const txt = (b.textContent || '').trim();
                    if (/đủ\s*2\s*luồng/i.test(txt)) b.textContent = '✓ Đã đủ';
                    else if (/thiếu\s*2\s*luồng/i.test(txt)) b.textContent = 'Chưa có';
                });
            }

            enhanceFileCell(tr.cells[2], tr, 'ga');
            enhanceFileCell(tr.cells[3], tr, 'slide');
        });
    }

    function enhanceLibraryAll() {
        if (isEnhancing) return;
        const tab = document.getElementById('tab-lectures');
        if (!tab) return;

        isEnhancing = true;
        try {
            ensureStyles();
            patchStaticTextsAndHeaders();
            enhanceLectureTbody('lectures-assigned-body');
            enhanceLectureTbody('lectures-table-body');
        } catch (err) {
            console.warn('[addon-thuvien.js] Lỗi cập nhật giao diện Thư viện:', err);
        } finally {
            isEnhancing = false;
        }
    }

    function scheduleEnhance(delay) {
        clearTimeout(enhanceTimer);
        enhanceTimer = setTimeout(enhanceLibraryAll, delay !== undefined ? delay : 35);
    }

    // =========================================================================
    // 4. NHẮC NHẸ & ƯU TIÊN ĐỊNH DẠNG .PDF KHI TẢI LÊN SLIDE TRONG HỘP THOẠI
    // =========================================================================
    function enhanceLectureModalIfOpen() {
        const modal = document.getElementById('app-modal');
        if (!modal || !modal.classList.contains('open')) return;
        const titleEl = document.getElementById('modal-title');
        const bodyEl = document.getElementById('modal-body');
        if (!bodyEl) return;

        const mTitle = (titleEl && titleEl.textContent) || '';
        const looksLikeLectureModal = /(giáo án|slide|bài giảng|tài liệu|thư viện)/i.test(mTitle)
            || /(giáo án|slide)/i.test(bodyEl.textContent || '');
        if (!looksLikeLectureModal) return;

        bodyEl.querySelectorAll('input[type="file"]').forEach(function (inp) {
            if (inp.getAttribute('data-tv-pdf-bound') === '1') return;
            const fieldWrap = inp.closest('.field, .proof-upload-box, div');
            const ctxText = [
                inp.id || '',
                inp.name || '',
                (fieldWrap && fieldWrap.previousElementSibling && fieldWrap.previousElementSibling.textContent) || '',
                (fieldWrap && fieldWrap.textContent) || ''
            ].join(' ');

            if (!/slide/i.test(ctxText)) return;
            inp.setAttribute('data-tv-pdf-bound', '1');
            inp.setAttribute('accept', '.pdf,application/pdf');

            const hint = document.createElement('div');
            hint.className = 'tv-slide-pdf-hint';
            hint.innerHTML = '<span>📄</span><span><strong>Định dạng Slide:</strong> Lưu và tải lên tệp <strong>.PDF</strong> để xem trực tiếp sắc nét, giữ nguyên phông chữ trên điện thoại &amp; laptop (tệp nặng nên lưu Google Drive rồi dán link).</span>';
            const anchor = inp.closest('label') || inp;
            if (anchor.parentNode) {
                anchor.parentNode.insertBefore(hint, anchor.nextSibling);
            }

            inp.addEventListener('change', function () {
                const file = inp.files && inp.files[0];
                if (!file) {
                    hint.classList.remove('is-warn');
                    return;
                }
                const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
                if (!isPdf) {
                    hint.classList.add('is-warn');
                    hint.innerHTML = '<span>⚠️</span><span>Tệp <strong>' + esc(file.name) + '</strong> chưa phải định dạng <strong>.PDF</strong>. Thầy cô nên xuất Slide sang <strong>.PDF</strong> (PowerPoint → Lưu dạng PDF) để xem trực tiếp mượt trên giao diện.</span>';
                    toastSafe('Lưu ý: Slide nên định dạng .PDF để xem trực tiếp trên giao diện.');
                } else {
                    hint.classList.remove('is-warn');
                    hint.innerHTML = '<span>✅</span><span>Đã chọn Slide PDF: <strong>' + esc(file.name) + '</strong> (' + Math.max(1, Math.round(file.size / 1024)) + ' KB).</span>';
                }
            });
        });
    }

    // =========================================================================
    // 5. NẠP THƯ VIỆN PDF.JS & MAMMOTH.JS KHI CẦN
    // =========================================================================
    function loadPdfJs() {
        if (window.pdfjsLib) {
            if (window.pdfjsLib.GlobalWorkerOptions && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
            }
            return Promise.resolve(window.pdfjsLib);
        }
        if (pdfJsPromise) return pdfJsPromise;
        pdfJsPromise = new Promise(function (resolve, reject) {
            const sc = document.createElement('script');
            sc.src = PDFJS_CDN_URL;
            sc.onload = function () {
                if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
                }
                resolve(window.pdfjsLib);
            };
            sc.onerror = function () {
                pdfJsPromise = null;
                reject(new Error('Không tải được thư viện đọc PDF (PDF.js).'));
            };
            document.head.appendChild(sc);
        });
        return pdfJsPromise;
    }

    function loadMammoth() {
        if (window.mammoth) return Promise.resolve(window.mammoth);
        if (mammothPromise) return mammothPromise;
        mammothPromise = new Promise(function (resolve, reject) {
            const sc = document.createElement('script');
            sc.src = MAMMOTH_CDN_URL;
            sc.onload = function () { resolve(window.mammoth); };
            sc.onerror = function () {
                mammothPromise = null;
                reject(new Error('Không tải được thư viện đọc Word (.docx).'));
            };
            document.head.appendChild(sc);
        });
        return mammothPromise;
    }

    // =========================================================================
    // 6. XÂY DỰNG & VẬN HÀNH TRÌNH XEM TRỰC TIẾP GIÁO ÁN & SLIDE PDF
    // =========================================================================
    function ensureViewerDOM() {
        let ov = document.getElementById(VIEWER_ID);
        if (ov) return ov;

        ov = document.createElement('div');
        ov.id = VIEWER_ID;
        ov.className = 'tv-viewer-overlay no-print';
        ov.innerHTML =
            '<div class="tv-viewer-box" role="dialog" aria-modal="true" aria-labelledby="tv-viewer-title">' +
                '<div class="tv-viewer-head">' +
                    '<div class="tv-viewer-title-wrap">' +
                        '<span class="tv-kind-badge is-slide" id="tv-kind-badge">SLIDE • PDF</span>' +
                        '<div style="min-width:0; flex:1;">' +
                            '<div class="tv-viewer-title" id="tv-viewer-title">Xem tài liệu</div>' +
                            '<div class="tv-viewer-sub" id="tv-viewer-sub"></div>' +
                        '</div>' +
                    '</div>' +
                    '<button type="button" class="tv-tb-btn is-close" id="tv-btn-close" title="Đóng trình xem (Phím Esc)">✕ Đóng</button>' +
                '</div>' +
                '<div class="tv-viewer-toolbar" id="tv-viewer-toolbar">' +
                    '<div class="tv-tb-group" id="tv-tb-left"></div>' +
                    '<div class="tv-tb-group" id="tv-tb-right"></div>' +
                '</div>' +
                '<div class="tv-viewer-notice" id="tv-viewer-notice"></div>' +
                '<div class="tv-viewer-stage" id="tv-viewer-stage"></div>' +
                '<div class="tv-mobile-slide-bar" id="tv-mobile-slide-bar">' +
                    '<button type="button" class="tv-tb-btn" id="tv-mob-prev">◀ Trang trước</button>' +
                    '<span id="tv-mob-page-lbl" style="font-size:12px; font-weight:700; color:#FDE68A;">1 / 1</span>' +
                    '<button type="button" class="tv-tb-btn" id="tv-mob-next">Trang sau ▶</button>' +
                '</div>' +
            '</div>';

        document.body.appendChild(ov);

        // Đóng khi bấm nền tối ngoài khung
        ov.addEventListener('click', function (ev) {
            if (ev.target === ov) tvCloseViewer();
        });
        ov.querySelector('#tv-btn-close').addEventListener('click', tvCloseViewer);
        ov.querySelector('#tv-mob-prev').addEventListener('click', function () { tvGoPdfPage(viewerState.pdfPage - 1); });
        ov.querySelector('#tv-mob-next').addEventListener('click', function () { tvGoPdfPage(viewerState.pdfPage + 1); });

        // Hỗ trợ vuốt trái / phải trên điện thoại để lật trang Slide PDF
        const stage = ov.querySelector('#tv-viewer-stage');
        stage.addEventListener('touchstart', function (ev) {
            if (viewerState.engine !== 'pdfjs' || viewerState.pdfMode !== 'single' || viewerState.pdfScale > 1.05) return;
            const t = ev.touches && ev.touches[0];
            if (!t) return;
            viewerState.touchStartX = t.clientX;
            viewerState.touchStartY = t.clientY;
            viewerState.touchActive = true;
        }, { passive: true });
        stage.addEventListener('touchend', function (ev) {
            if (!viewerState.touchActive) return;
            viewerState.touchActive = false;
            const t = ev.changedTouches && ev.changedTouches[0];
            if (!t) return;
            const dx = t.clientX - viewerState.touchStartX;
            const dy = t.clientY - viewerState.touchStartY;
            if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                if (dx < 0) tvGoPdfPage(viewerState.pdfPage + 1);
                else tvGoPdfPage(viewerState.pdfPage - 1);
            }
        }, { passive: true });

        return ov;
    }

    function setViewerNotice(type, html) {
        const el = document.getElementById('tv-viewer-notice');
        if (!el) return;
        if (!html) {
            el.className = 'tv-viewer-notice';
            el.innerHTML = '';
            return;
        }
        el.className = 'tv-viewer-notice show' + (type === 'info' ? ' is-info' : '');
        el.innerHTML = html;
    }

    function setViewerLoading(msg) {
        const stage = document.getElementById('tv-viewer-stage');
        if (!stage) return;
        stage.className = 'tv-viewer-stage';
        stage.innerHTML =
            '<div class="tv-state-card">' +
                '<div class="tv-spinner"></div>' +
                '<h4>Đang mở tài liệu...</h4>' +
                '<p style="margin-bottom:0;">' + esc(msg || 'Vui lòng chờ giây lát.') + '</p>' +
            '</div>';
    }

    function setViewerFallback(title, desc, extraBtnsHTML) {
        const stage = document.getElementById('tv-viewer-stage');
        if (!stage) return;
        stage.className = 'tv-viewer-stage';
        const dlBtn = viewerState.downloadUrl
            ? '<a class="btn btn-green" style="text-decoration:none;" href="' + esc(viewerState.downloadUrl) + '" download="' + esc(viewerState.filename || 'tai_lieu') + '">⬇ Tải về máy</a>'
            : '';
        const newTabBtn = viewerState.openNewTabUrl
            ? '<a class="btn btn-blue" style="text-decoration:none;" href="' + esc(viewerState.openNewTabUrl) + '" target="_blank" rel="noopener noreferrer">↗ Mở tab mới</a>'
            : '';
        stage.innerHTML =
            '<div class="tv-state-card">' +
                '<h4>' + esc(title) + '</h4>' +
                '<p>' + esc(desc) + '</p>' +
                '<div class="toolbar" style="justify-content:center;">' + (extraBtnsHTML || '') + dlBtn + newTabBtn + '</div>' +
            '</div>';
    }

    function renderViewerToolbar() {
        const left = document.getElementById('tv-tb-left');
        const right = document.getElementById('tv-tb-right');
        const mobBar = document.getElementById('tv-mobile-slide-bar');
        const mobLbl = document.getElementById('tv-mob-page-lbl');
        const mobPrev = document.getElementById('tv-mob-prev');
        const mobNext = document.getElementById('tv-mob-next');
        if (!left || !right) return;

        const e = viewerState.engine;
        const leftParts = [];

        if (e === 'pdfjs' && viewerState.pdfTotal > 0) {
            leftParts.push(
                '<button type="button" class="tv-tb-btn ' + (viewerState.pdfMode === 'single' ? 'active' : '') + '" id="tv-mode-single">Từng trang</button>' +
                '<button type="button" class="tv-tb-btn ' + (viewerState.pdfMode === 'scroll' ? 'active' : '') + '" id="tv-mode-scroll">Cuộn dọc</button>'
            );
            if (viewerState.pdfMode === 'single') {
                leftParts.push(
                    '<button type="button" class="tv-tb-btn" id="tv-btn-prev" ' + (viewerState.pdfPage <= 1 ? 'disabled' : '') + '>◀</button>' +
                    '<span class="tv-page-jump"><input type="number" id="tv-inp-page" min="1" max="' + viewerState.pdfTotal + '" value="' + viewerState.pdfPage + '"> / ' + viewerState.pdfTotal + '</span>' +
                    '<button type="button" class="tv-tb-btn" id="tv-btn-next" ' + (viewerState.pdfPage >= viewerState.pdfTotal ? 'disabled' : '') + '>▶</button>'
                );
            } else {
                leftParts.push('<span style="font-size:11.5px; color:#CBD5E1; padding:0 4px;">' + viewerState.pdfTotal + ' trang</span>');
            }
            leftParts.push(
                '<button type="button" class="tv-tb-btn" id="tv-zoom-out" title="Thu nhỏ">−</button>' +
                '<span class="tv-zoom-readout" id="tv-zoom-val">' + Math.round(viewerState.pdfScale * 100) + '%</span>' +
                '<button type="button" class="tv-tb-btn" id="tv-zoom-in" title="Phóng to">+</button>' +
                '<button type="button" class="tv-tb-btn" id="tv-zoom-fit">Vừa khung</button>'
            );
        } else if (e === 'image') {
            leftParts.push(
                '<button type="button" class="tv-tb-btn" id="tv-zoom-out">−</button>' +
                '<span class="tv-zoom-readout">' + Math.round(viewerState.imgZoom * 100) + '%</span>' +
                '<button type="button" class="tv-tb-btn" id="tv-zoom-in">+</button>' +
                '<button type="button" class="tv-tb-btn" id="tv-zoom-fit">Vừa khung</button>'
            );
        } else if (e === 'iframe' && viewerState.iframeAltUrl) {
            leftParts.push(
                '<button type="button" class="tv-tb-btn" id="tv-btn-alt-iframe">' +
                    (viewerState.iframeCurrentAlt ? 'Chuyển trình xem chính' : 'Đổi trình xem dự phòng') +
                '</button>'
            );
        }

        left.innerHTML = leftParts.join('');

        const rightParts = [
            '<button type="button" class="tv-tb-btn" id="tv-btn-fs">' + (viewerState.isPseudoFs ? '🗗 Thoát toàn MH' : '⛶ Toàn màn hình') + '</button>'
        ];
        if (viewerState.downloadUrl) {
            rightParts.push('<a class="tv-tb-btn" href="' + esc(viewerState.downloadUrl) + '" download="' + esc(viewerState.filename || 'tai_lieu') + '">⬇ Tải về</a>');
        }
        if (viewerState.openNewTabUrl) {
            rightParts.push('<a class="tv-tb-btn" href="' + esc(viewerState.openNewTabUrl) + '" target="_blank" rel="noopener noreferrer">↗ Tab mới</a>');
        }
        right.innerHTML = rightParts.join('');

        // Gắn sự kiện nút
        const bind = function (id, fn) {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', fn);
        };
        bind('tv-mode-single', function () { tvSetPdfMode('single'); });
        bind('tv-mode-scroll', function () { tvSetPdfMode('scroll'); });
        bind('tv-btn-prev', function () { tvGoPdfPage(viewerState.pdfPage - 1); });
        bind('tv-btn-next', function () { tvGoPdfPage(viewerState.pdfPage + 1); });
        bind('tv-zoom-out', function () { tvChangeZoom(-0.2); });
        bind('tv-zoom-in', function () { tvChangeZoom(0.2); });
        bind('tv-zoom-fit', function () { tvResetZoom(); });
        bind('tv-btn-fs', tvToggleFullscreen);
        bind('tv-btn-alt-iframe', function () {
            viewerState.iframeCurrentAlt = !viewerState.iframeCurrentAlt;
            const ifr = document.querySelector('#tv-viewer-stage iframe');
            if (ifr) {
                ifr.src = viewerState.iframeCurrentAlt ? viewerState.iframeAltUrl : viewerState.iframePrimaryUrl;
            }
            renderViewerToolbar();
        });

        const pageInp = document.getElementById('tv-inp-page');
        if (pageInp) {
            pageInp.addEventListener('change', function () {
                tvGoPdfPage(parseInt(pageInp.value, 10) || 1);
            });
        }

        // Thanh lật trang nổi dưới đáy trên điện thoại khi xem Slide PDF từng trang
        if (mobBar) {
            const showMobBar = e === 'pdfjs' && viewerState.pdfMode === 'single' && viewerState.pdfTotal > 1 && window.innerWidth <= 768;
            mobBar.classList.toggle('show', showMobBar);
            if (mobLbl) mobLbl.textContent = viewerState.pdfPage + ' / ' + viewerState.pdfTotal;
            if (mobPrev) mobPrev.disabled = viewerState.pdfPage <= 1;
            if (mobNext) mobNext.disabled = viewerState.pdfPage >= viewerState.pdfTotal;
        }
    }

    function cancelPdfRenderTask() {
        if (viewerState.pdfRenderTask && typeof viewerState.pdfRenderTask.cancel === 'function') {
            try { viewerState.pdfRenderTask.cancel(); } catch (e) {}
        }
        viewerState.pdfRenderTask = null;
    }

    async function renderPdfCurrentView() {
        const doc = viewerState.pdfDoc;
        const stage = document.getElementById('tv-viewer-stage');
        if (!doc || !stage) return;

        const mySession = viewerState.sessionId;
        cancelPdfRenderTask();

        const stageW = Math.max(240, (stage.clientWidth || window.innerWidth) - (window.innerWidth <= 768 ? 16 : 28));
        const stageH = Math.max(240, (stage.clientHeight || (window.innerHeight * 0.72)) - 22);
        const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 1.75 : 2);

        if (viewerState.pdfMode === 'single') {
            stage.className = 'tv-viewer-stage is-single-slide';
            const pageNum = Math.max(1, Math.min(doc.numPages, viewerState.pdfPage));
            viewerState.pdfPage = pageNum;
            renderViewerToolbar();

            try {
                const page = await doc.getPage(pageNum);
                if (mySession !== viewerState.sessionId || !viewerState.open) return;

                const vpBase = page.getViewport({ scale: 1 });
                const fitScale = Math.min(stageW / vpBase.width, stageH / vpBase.height);
                const effScale = Math.max(0.2, fitScale * viewerState.pdfScale);
                const vpRender = page.getViewport({ scale: effScale * dpr });

                const canvas = document.createElement('canvas');
                canvas.className = 'tv-pdf-canvas-card';
                canvas.width = Math.ceil(vpRender.width);
                canvas.height = Math.ceil(vpRender.height);
                canvas.style.width = Math.ceil(vpBase.width * effScale) + 'px';
                canvas.style.height = Math.ceil(vpBase.height * effScale) + 'px';

                stage.innerHTML = '<div class="tv-pdf-single-wrap"></div>';
                stage.firstChild.appendChild(canvas);
                stage.scrollTop = 0;

                const ctx = canvas.getContext('2d');
                const task = page.render({ canvasContext: ctx, viewport: vpRender });
                viewerState.pdfRenderTask = task;
                await task.promise;
                viewerState.pdfRenderTask = null;
            } catch (err) {
                if (err && err.name === 'RenderingCancelledException') return;
                console.warn('[addon-thuvien.js] Lỗi vẽ trang PDF:', err);
            }
            return;
        }

        // Chế độ cuộn dọc liên tục (mặc định cho Giáo án PDF)
        stage.className = 'tv-viewer-stage';
        stage.innerHTML = '<div class="tv-pdf-scroll-list" id="tv-pdf-scroll-list"></div>';
        const listEl = stage.querySelector('#tv-pdf-scroll-list');
        renderViewerToolbar();

        const targetWidth = Math.min(stageW, 920);
        for (let p = 1; p <= doc.numPages; p++) {
            if (mySession !== viewerState.sessionId || !viewerState.open) return;
            try {
                const page = await doc.getPage(p);
                if (mySession !== viewerState.sessionId || !viewerState.open) return;

                const vpBase = page.getViewport({ scale: 1 });
                const fitScale = targetWidth / vpBase.width;
                const effScale = Math.max(0.2, fitScale * viewerState.pdfScale);
                const vpRender = page.getViewport({ scale: effScale * dpr });

                const block = document.createElement('div');
                block.className = 'tv-pdf-page-block';
                const lbl = document.createElement('div');
                lbl.className = 'tv-pdf-page-lbl';
                lbl.textContent = 'Trang ' + p + ' / ' + doc.numPages;

                const canvas = document.createElement('canvas');
                canvas.className = 'tv-pdf-canvas-card';
                canvas.width = Math.ceil(vpRender.width);
                canvas.height = Math.ceil(vpRender.height);
                canvas.style.width = Math.ceil(vpBase.width * effScale) + 'px';
                canvas.style.height = Math.ceil(vpBase.height * effScale) + 'px';

                block.appendChild(canvas);
                block.appendChild(lbl);
                listEl.appendChild(block);

                const ctx = canvas.getContext('2d');
                const task = page.render({ canvasContext: ctx, viewport: vpRender });
                viewerState.pdfRenderTask = task;
                await task.promise;
                viewerState.pdfRenderTask = null;

                // Nhả luồng nhẹ giữa các trang để cuộn mượt trên điện thoại
                await new Promise(function (r) { setTimeout(r, 0); });
            } catch (err) {
                if (err && err.name === 'RenderingCancelledException') return;
                console.warn('[addon-thuvien.js] Lỗi vẽ trang PDF #' + p + ':', err);
            }
        }
    }

    function tvSetPdfMode(mode) {
        viewerState.pdfMode = mode === 'scroll' ? 'scroll' : 'single';
        viewerState.pdfScale = 1;
        renderPdfCurrentView();
    }

    function tvGoPdfPage(pageNum) {
        if (!viewerState.pdfDoc) return;
        const clamped = Math.max(1, Math.min(viewerState.pdfDoc.numPages, Number(pageNum) || 1));
        if (clamped === viewerState.pdfPage && document.querySelector('#tv-viewer-stage canvas')) return;
        viewerState.pdfPage = clamped;
        renderPdfCurrentView();
    }

    function tvChangeZoom(delta) {
        if (viewerState.engine === 'pdfjs') {
            viewerState.pdfScale = Math.max(0.6, Math.min(2.6, Math.round((viewerState.pdfScale + delta) * 10) / 10));
            renderPdfCurrentView();
        } else if (viewerState.engine === 'image') {
            viewerState.imgZoom = Math.max(0.6, Math.min(3.0, Math.round((viewerState.imgZoom + delta) * 10) / 10));
            const img = document.querySelector('#tv-viewer-stage img.tv-img-preview');
            if (img) {
                img.style.width = Math.round(viewerState.imgZoom * 100) + '%';
                img.style.maxWidth = viewerState.imgZoom > 1 ? 'none' : '100%';
            }
            renderViewerToolbar();
        }
    }

    function tvResetZoom() {
        if (viewerState.engine === 'pdfjs') {
            viewerState.pdfScale = 1;
            renderPdfCurrentView();
        } else if (viewerState.engine === 'image') {
            viewerState.imgZoom = 1;
            const img = document.querySelector('#tv-viewer-stage img.tv-img-preview');
            if (img) {
                img.style.width = 'auto';
                img.style.maxWidth = '100%';
            }
            renderViewerToolbar();
        }
    }

    function tvToggleFullscreen() {
        const ov = document.getElementById(VIEWER_ID);
        if (!ov) return;
        viewerState.isPseudoFs = !viewerState.isPseudoFs;
        ov.classList.toggle('is-fullscreen', viewerState.isPseudoFs);

        if (viewerState.isPseudoFs) {
            if (ov.requestFullscreen) {
                try { ov.requestFullscreen().catch(function () {}); } catch (e) {}
            }
        } else if (document.fullscreenElement && document.exitFullscreen) {
            try { document.exitFullscreen().catch(function () {}); } catch (e) {}
        }

        renderViewerToolbar();
        if (viewerState.engine === 'pdfjs') {
            setTimeout(renderPdfCurrentView, 90);
        }
    }

    function showIframeInStage(primaryUrl, altUrl) {
        const stage = document.getElementById('tv-viewer-stage');
        if (!stage) return;
        viewerState.engine = 'iframe';
        viewerState.iframePrimaryUrl = primaryUrl;
        viewerState.iframeAltUrl = altUrl || '';
        viewerState.iframeCurrentAlt = false;
        stage.className = 'tv-viewer-stage is-iframe';
        stage.innerHTML = '<iframe src="' + esc(primaryUrl) + '" referrerpolicy="no-referrer" allowfullscreen title="' + esc(viewerState.title || 'Xem tài liệu') + '"></iframe>';
        renderViewerToolbar();
    }

    async function openPdfViaPdfJs(srcUrl, isData, sessionId) {
        setViewerLoading('Đang tải và dựng từng trang PDF...');
        try {
            const pdfjs = await loadPdfJs();
            if (sessionId !== viewerState.sessionId || !viewerState.open) return;

            let docTask;
            if (isData) {
                const bytes = dataUrlToUint8Array(srcUrl);
                viewerState.downloadUrl = createTempBlobUrl(bytes, 'application/pdf') || srcUrl;
                viewerState.openNewTabUrl = viewerState.downloadUrl;
                docTask = pdfjs.getDocument({ data: bytes });
            } else {
                docTask = pdfjs.getDocument({ url: srcUrl });
            }

            const doc = await docTask.promise;
            if (sessionId !== viewerState.sessionId || !viewerState.open) {
                try { doc.destroy(); } catch (e) {}
                return;
            }

            viewerState.pdfDoc = doc;
            viewerState.pdfTotal = doc.numPages;
            viewerState.pdfPage = 1;
            viewerState.pdfScale = 1;
            viewerState.pdfMode = viewerState.kind === 'slide' ? 'single' : 'scroll';
            viewerState.engine = 'pdfjs';
            renderPdfCurrentView();
        } catch (err) {
            if (sessionId !== viewerState.sessionId || !viewerState.open) return;
            console.warn('[addon-thuvien.js] PDF.js fallback:', err);

            // Dự phòng mượt khi máy chủ ngoài chặn CORS hoặc mất mạng CDN PDF.js
            if (!isData && isHttpUrl(srcUrl)) {
                const gview = 'https://docs.google.com/gview?url=' + encodeURIComponent(srcUrl) + '&embedded=true';
                setViewerNotice('info', '<span>Đang hiển thị bằng trình xem PDF dự phòng. Nếu khung trắng, bấm <strong>↗ Tab mới</strong> hoặc <strong>⬇ Tải về</strong>.</span>');
                showIframeInStage(gview, srcUrl);
            } else {
                setViewerFallback(
                    'Không thể dựng trực tiếp tệp PDF này',
                    'Thiết bị hoặc trình duyệt tạm thời không tải được bộ đọc PDF. Thầy cô có thể bấm Tải về hoặc Mở tab mới để xem ngay.'
                );
                renderViewerToolbar();
            }
        }
    }

    async function openDocxDataViaMammoth(dataUrl, sessionId) {
        setViewerLoading('Đang đọc nội dung Giáo án (.docx)...');
        try {
            const bytes = dataUrlToUint8Array(dataUrl);
            viewerState.downloadUrl = createTempBlobUrl(bytes, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') || dataUrl;
            const mammoth = await loadMammoth();
            if (sessionId !== viewerState.sessionId || !viewerState.open) return;

            const result = await mammoth.convertToHtml({ arrayBuffer: bytes.buffer.slice(0) });
            if (sessionId !== viewerState.sessionId || !viewerState.open) return;

            const stage = document.getElementById('tv-viewer-stage');
            if (!stage) return;
            viewerState.engine = 'docx';
            stage.className = 'tv-viewer-stage';
            stage.innerHTML = '<div class="tv-docx-paper">' + (result.value || '<p><em>Tệp không có nội dung văn bản.</em></p>') + '</div>';
            setViewerNotice('info', '<span>Đang xem nhanh nội dung Word (.docx). Để giữ chính xác tuyệt đối định dạng bảng biểu, bấm <strong>⬇ Tải về</strong> hoặc xuất sang <strong>.PDF</strong>.</span>');
            renderViewerToolbar();
        } catch (err) {
            if (sessionId !== viewerState.sessionId || !viewerState.open) return;
            setViewerFallback(
                'Không xem trước được tệp Word (.docx) này',
                'Vui lòng bấm Tải về để mở bằng Microsoft Word, hoặc lưu lại dưới dạng .PDF để xem trực tiếp trong App.'
            );
            renderViewerToolbar();
        }
    }

    function tvOpenViewer(opts) {
        const cfg = opts || {};
        const url = safeUrl(cfg.url || '');
        if (!url) {
            toastSafe('Đường dẫn hoặc tệp minh chứng chưa hợp lệ.');
            return;
        }

        const ov = ensureViewerDOM();
        viewerState.sessionId++;
        const mySession = viewerState.sessionId;

        // Dọn tài nguyên cũ trước khi mở tệp mới
        cancelPdfRenderTask();
        if (viewerState.pdfDoc) {
            try { viewerState.pdfDoc.destroy(); } catch (e) {}
            viewerState.pdfDoc = null;
        }
        revokeCurrentBlobUrl();

        const kind = cfg.kind === 'ga' ? 'ga' : 'slide';
        const isSlide = kind === 'slide';
        const filename = guessDownloadName(url, cfg.filename || '', kind);
        const isData = isSafeDataUrl(url);
        const gInfo = !isData ? extractGoogleDriveInfo(url) : null;

        viewerState.open = true;
        viewerState.kind = kind;
        viewerState.title = cfg.title || (isSlide ? 'Slide bài giảng' : 'Giáo án bài giảng');
        viewerState.filename = filename;
        viewerState.sourceUrl = url;
        viewerState.downloadUrl = gInfo ? gInfo.downloadUrl : url;
        viewerState.openNewTabUrl = isData ? '' : url;
        viewerState.iframeAltUrl = '';
        viewerState.iframeCurrentAlt = false;
        viewerState.pdfTotal = 0;
        viewerState.pdfPage = 1;
        viewerState.pdfScale = 1;
        viewerState.imgZoom = 1;
        viewerState.isPseudoFs = false;
        ov.classList.remove('is-fullscreen');

        // Cập nhật tiêu đề & badge
        const badge = document.getElementById('tv-kind-badge');
        const titleEl = document.getElementById('tv-viewer-title');
        const subEl = document.getElementById('tv-viewer-sub');
        if (badge) {
            const pdfMark = isPdfResource(url, filename, '') || (isSlide && gInfo && gInfo.type === 'drive_file');
            badge.className = 'tv-kind-badge ' + (isSlide ? 'is-slide' : 'is-ga');
            badge.textContent = isSlide ? (pdfMark ? 'SLIDE • PDF' : 'SLIDE') : (pdfMark ? 'GIÁO ÁN • PDF' : 'GIÁO ÁN');
        }
        if (titleEl) titleEl.textContent = viewerState.title;
        if (subEl) subEl.textContent = gInfo ? 'Google Drive / Docs' : (isData ? filename : filename);

        setViewerNotice('', '');
        ov.classList.add('open');
        document.body.style.overflow = 'hidden';

        // 1. Thư mục Google Drive
        if (gInfo && gInfo.type === 'drive_folder') {
            viewerState.engine = 'fallback';
            setViewerFallback(
                'Đây là thư mục Google Drive',
                'Google Drive không cho phép xem trực tiếp cả thư mục bên trong khung nhỏ. Bấm "Mở tab mới" để xem danh sách tệp bên trong.'
            );
            renderViewerToolbar();
            return;
        }

        // 2. Tệp Google Drive / Google Slides / Google Docs
        if (gInfo && gInfo.previewUrl) {
            if (isSlide && gInfo.type === 'gslides') {
                setViewerNotice('info', '<span>Đang xem Google Slides. Nếu cần quyền truy cập hoặc xem PDF gốc, bấm <strong>↗ Tab mới</strong>.</span>');
            } else {
                setViewerNotice('info', '<span>Nếu khung Google Drive báo cần quyền truy cập, hãy bật chia sẻ <strong>"Bất kỳ ai có đường liên kết"</strong> hoặc bấm <strong>↗ Tab mới</strong>.</span>');
            }
            showIframeInStage(gInfo.previewUrl, '');
            return;
        }

        // 3. Tệp PDF (ưu tiên vẽ bằng PDF.js cho cả Slide & Giáo án)
        if (isPdfResource(url, filename, '')) {
            openPdfViaPdfJs(url, isData, mySession);
            return;
        }

        // 4. Ảnh trực tiếp
        if (isImageResource(url, filename, '')) {
            const stage = document.getElementById('tv-viewer-stage');
            viewerState.engine = 'image';
            if (isData) {
                try {
                    const bytes = dataUrlToUint8Array(url);
                    viewerState.downloadUrl = createTempBlobUrl(bytes, getDataMime(url)) || url;
                    viewerState.openNewTabUrl = viewerState.downloadUrl;
                } catch (e) {}
            }
            if (isSlide) {
                setViewerNotice('', '<span>Lưu ý: Nên xuất Slide sang tệp <strong>.PDF</strong> để xem chuẩn theo từng trang trình chiếu.</span>');
            }
            if (stage) {
                stage.className = 'tv-viewer-stage';
                stage.innerHTML = '<img class="tv-img-preview" src="' + esc(url) + '" alt="' + esc(viewerState.title) + '">';
            }
            renderViewerToolbar();
            return;
        }

        // 5. Tệp Word .docx tải lên dạng data:
        if (isData && isDocxResource(url, filename, '')) {
            openDocxDataViaMammoth(url, mySession);
            return;
        }

        // 6. Tệp Word / PowerPoint công khai qua Internet (http/https)
        if (!isData && (isDocxResource(url, filename, '') || isDocLegacyResource(url, filename, '') || isPptResource(url, filename, ''))) {
            const officeUrl = 'https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(url);
            const gviewUrl = 'https://docs.google.com/gview?url=' + encodeURIComponent(url) + '&embedded=true';
            if (isSlide && isPptResource(url, filename, '')) {
                setViewerNotice('', '<span>Lưu ý: Slide đang ở dạng PowerPoint (.ppt/.pptx). Nên xuất sang <strong>.PDF</strong> để mở nhanh và không lỗi phông trên điện thoại.</span>');
            }
            showIframeInStage(officeUrl, gviewUrl);
            return;
        }

        // 7. Các liên kết http/https khác (mở thử iframe + có nút mở tab mới)
        if (!isData && isHttpUrl(url)) {
            if (isSlide) {
                setViewerNotice('', '<span>Lưu ý: Với Slide, nên gắn link tệp <strong>.PDF</strong> trực tiếp hoặc Google Drive để xem mượt ngay trong App.</span>');
            }
            showIframeInStage(url, '');
            return;
        }

        // 8. Tệp tải lên định dạng khác (.doc cũ / .pptx dạng data:)
        viewerState.engine = 'fallback';
        if (isData) {
            try {
                const bytes = dataUrlToUint8Array(url);
                viewerState.downloadUrl = createTempBlobUrl(bytes, getDataMime(url)) || url;
            } catch (e) {}
        }
        setViewerFallback(
            isSlide ? 'Slide chưa phải định dạng .PDF' : 'Không xem trực tiếp định dạng tệp này',
            isSlide
                ? 'Tệp Slide tải lên hiện không phải .PDF nên trình duyệt không dựng trực tiếp được. Vui lòng xuất sang .PDF khi tải lên lần sau, hoặc bấm Tải về máy để xem.'
                : 'Trình duyệt không hỗ trợ dựng trực tiếp định dạng này. Thầy cô vui lòng bấm Tải về máy để mở xem.'
        );
        renderViewerToolbar();
    }

    function tvCloseViewer() {
        const ov = document.getElementById(VIEWER_ID);
        viewerState.open = false;
        viewerState.sessionId++;
        cancelPdfRenderTask();
        if (viewerState.pdfDoc) {
            try { viewerState.pdfDoc.destroy(); } catch (e) {}
            viewerState.pdfDoc = null;
        }
        revokeCurrentBlobUrl();

        if (document.fullscreenElement && document.exitFullscreen) {
            try { document.exitFullscreen().catch(function () {}); } catch (e) {}
        }
        viewerState.isPseudoFs = false;

        if (ov) {
            ov.classList.remove('open', 'is-fullscreen');
            const stage = ov.querySelector('#tv-viewer-stage');
            if (stage) stage.innerHTML = '';
        }
        document.body.style.overflow = '';
    }

    // =========================================================================
    // 7. BẮT SỰ KIỆN CLICK, PHÍM TẮT & HOOK ĐỒNG BỘ AN TOÀN
    // =========================================================================
    function installClickAndKeyHandlers() {
        // Bắt click ở capture phase CHỈ bên trong #tab-lectures
        document.addEventListener('click', function (ev) {
            const tab = document.getElementById('tab-lectures');
            if (!tab || !tab.contains(ev.target)) return;

            const trigger = ev.target.closest('[data-tv-preview="1"]');
            if (!trigger) return;

            // Cho phép Ctrl/Cmd + Click mở tab mới nếu người dùng chủ đích
            if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;

            const url = trigger.getAttribute('data-tv-url') || trigger.getAttribute('href') || '';
            if (!safeUrl(url)) return;

            ev.preventDefault();
            ev.stopPropagation();

            tvOpenViewer({
                kind: trigger.getAttribute('data-tv-kind') || 'slide',
                url: url,
                filename: trigger.getAttribute('data-tv-name') || '',
                title: trigger.getAttribute('data-tv-title') || ''
            });
        }, true);

        // Phím tắt trình chiếu Slide PDF & Esc đóng trình xem
        document.addEventListener('keydown', function (ev) {
            if (!viewerState.open) return;
            if (ev.key === 'Escape') {
                if (viewerState.isPseudoFs) {
                    tvToggleFullscreen();
                } else {
                    tvCloseViewer();
                }
                return;
            }
            if (viewerState.engine === 'pdfjs' && viewerState.pdfMode === 'single') {
                if (ev.key === 'ArrowRight' || ev.key === 'PageDown' || ev.key === ' ') {
                    if (ev.target && ev.target.tagName === 'INPUT') return;
                    ev.preventDefault();
                    tvGoPdfPage(viewerState.pdfPage + 1);
                } else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') {
                    if (ev.target && ev.target.tagName === 'INPUT') return;
                    ev.preventDefault();
                    tvGoPdfPage(viewerState.pdfPage - 1);
                }
            }
        });

        window.addEventListener('resize', function () {
            if (viewerState.open && viewerState.engine === 'pdfjs') {
                clearTimeout(window.__tvResizeTimer);
                window.__tvResizeTimer = setTimeout(function () {
                    renderViewerToolbar();
                    renderPdfCurrentView();
                }, 140);
            }
        });
    }

    function installHooks() {
        ['renderLectures', 'renderAll', 'switchTab', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(function (fnName) {
            const orig = window[fnName];
            if (typeof orig !== 'function' || orig.__wrappedTvV1) return;
            const wrapped = function () {
                const res = orig.apply(this, arguments);
                try {
                    scheduleEnhance(20);
                } catch (err) {
                    console.warn('[addon-thuvien.js] Lỗi hook sau ' + fnName + ':', err);
                }
                return res;
            };
            wrapped.__wrappedTvV1 = true;
            window[fnName] = wrapped;
        });

        // Bộ lọc trong tab Thư viện
        ['lec-filter-gv', 'lec-filter-hp', 'lec-filter-role', 'lec-filter-status'].forEach(function (id) {
            const el = document.getElementById(id);
            if (el && !el.__tvFilterBound) {
                el.__tvFilterBound = true;
                el.addEventListener('change', function () {
                    scheduleEnhance(25);
                });
            }
        });
    }

    function installObservers() {
        if (typeof MutationObserver === 'undefined') return;

        const tab = document.getElementById('tab-lectures');
        if (tab && !tabObserver) {
            tabObserver = new MutationObserver(function () {
                if (tab.classList.contains('active') && !isEnhancing) {
                    scheduleEnhance(30);
                }
            });
            tabObserver.observe(tab, { attributes: true, attributeFilter: ['class'] });
        }

        const assignedBody = document.getElementById('lectures-assigned-body');
        if (assignedBody && !assignedObserver) {
            assignedObserver = new MutationObserver(function () {
                if (!isEnhancing) scheduleEnhance(35);
            });
            assignedObserver.observe(assignedBody, { childList: true });
        }

        const extraBody = document.getElementById('lectures-table-body');
        if (extraBody && !extraObserver) {
            extraObserver = new MutationObserver(function () {
                if (!isEnhancing) scheduleEnhance(35);
            });
            extraObserver.observe(extraBody, { childList: true });
        }

        const modal = document.getElementById('app-modal');
        if (modal && !modalObserver) {
            modalObserver = new MutationObserver(function () {
                if (modal.classList.contains('open')) {
                    setTimeout(enhanceLectureModalIfOpen, 40);
                }
            });
            modalObserver.observe(modal, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
        }
    }

    function initThuVienAddon() {
        if (isInitialized) return;
        const tab = document.getElementById('tab-lectures');
        if (!tab) {
            initAttempts++;
            if (initAttempts <= 45) setTimeout(initThuVienAddon, 180);
            else console.warn('[addon-thuvien.js] Chưa tìm thấy #tab-lectures sau thời gian chờ.');
            return;
        }
        isInitialized = true;

        ensureStyles();
        installClickAndKeyHandlers();
        installHooks();
        installObservers();
        enhanceLibraryAll();

        // Chạy bồi nhẹ sau khi dữ liệu đám mây tải xong
        setTimeout(enhanceLibraryAll, 600);
        setTimeout(enhanceLibraryAll, 1500);

        Object.assign(window, {
            tvOpenViewer: tvOpenViewer,
            tvCloseViewer: tvCloseViewer,
            tvRefreshLibrary: enhanceLibraryAll,
            tvGetVersion: function () { return VERSION_TAG; }
        });

        console.info('[addon-thuvien.js] v' + VERSION_TAG + ' FULL (Thư viện gọn mobile + Trình xem Giáo án & Slide PDF) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initThuVienAddon, 25);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initThuVienAddon, 40);
            });
        }
    } catch (err) {
        console.error('[addon-thuvien.js] Lỗi khởi tạo:', err);
    }
})();