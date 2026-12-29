/**
 * =========================================================================
 * GÓI MỞ RỘNG: NÂNG CẤP QUÉT PDF, WORD (.docx) & OCR TIẾNG VIỆT
 * (addon-pdf-import.js — v1.0 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Nguyên tắc an toàn:
 *  - Chạy cắm rời độc lập, KHÔNG phải sửa hay xuất lại addon-lichgiang.js.
 *  - Giữ nguyên 100% phân quyền (Trưởng Khoa, Kỹ thuật GV13, GV có quyền)
 *    và cấu trúc lưu trữ SC_PDF_ tương thích mọi màn hình (Dashboard, Lịch
 *    tuần, Lịch cá nhân, Số liệu chi tiết, Chuông thông báo).
 *
 * 4 nâng cấp trọng tâm (xử lý dứt điểm lỗi báo nhầm "không có lớp chữ"):
 *  1. Động cơ PDF thông minh theo CỘT BẢNG (PDF.js + CMap + chuẩn hóa NFC):
 *       - Tách đúng biên 5 cột (Thứ/Ngày | Buổi | Tên bài | Số tiết | GV).
 *       - Xử lý chính xác ô gộp (rowspan) cột Ngày & cột Giảng viên do Word
 *         xuất ra (kể cả viết tắt S/C, lệch baseline, tên xuống 2 dòng).
 *       - Tự nhận diện Giảng viên bằng cả SĐT (rất chuẩn) & họ tên đã bỏ
 *         chức danh (TS./ThS./GVC/GV/đ/c).
 *       - Tự điền metadata phiếu (Lớp, Học phần, Cơ sở, Phòng học, Năm).
 *  2. Hỗ trợ đọc trực tiếp tệp Word gốc (.docx) bằng JSZip + XML parser:
 *       - Giải mã chuẩn xác 100% thẻ <w:vMerge> (rowspan) và <w:gridSpan>.
 *  3. Phân biệt rõ 3 tình huống (không còn báo nhầm):
 *       - (a) PDF thật sự là scan ảnh (rawChars < 25) -> gợi ý nút OCR.
 *       - (b) PDF có chữ nhưng lỗi mã font (CID/mojibake) -> gợi ý nút OCR.
 *       - (c) PDF có chữ rõ nhưng khác mẫu bảng -> mở hộp "Văn bản thô"
 *             để sửa nhẹ & bấm "Phân tích lại" ngay lập tức.
 *  4. Tích hợp quét OCR tiếng Việt (Tesseract.js vie) ngay trên trình duyệt
 *     (lọc nhẹ mực dấu đỏ để chữ đen nổi bật) cho PDF scan và ảnh chụp.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.0';
    const STYLE_ID = 'addon-pdf-import-css';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);
    const PDF_BTN_TEXT = '📄 Nhập lịch có sẵn - PDF';
    const PDF_SHORT_LABEL = 'Lịch có sẵn (PDF)';

    const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const PDFJS_CMAP = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/';
    const PDFJS_STD_FONTS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/';
    const JSZIP_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

    let pdfJsPromise = null;
    let jsZipPromise = null;
    let tesseractPromise = null;

    let isInitialized = false;
    let initAttempts = 0;

    // Bộ đệm phiên nhập hiện tại
    const piState = {
        mode: 'pdf',            // 'pdf' | 'cluster' | 'paste'
        allParsed: [],
        staging: [],
        rawText: '',
        yearGuess: '',
        lastFile: null,
        lastFileType: '',       // 'pdf' | 'docx' | 'image'
        lastPages: 0,
        lastRawChars: 0,
        ocrRunning: false,
        showRawBox: false
    };

    // =========================================================================
    // 1. TIỆN ÍCH CƠ BẢN & TRUY CẬP KHOA_APP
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

    function toast(msg) {
        const APP = getApp();
        if (APP && typeof APP.showToast === 'function') {
            APP.showToast(msg);
            return;
        }
        const el = document.getElementById('toast');
        if (!el) return;
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el.__piTimer);
        el.__piTimer = setTimeout(function () { el.style.display = 'none'; }, 3400);
    }

    function normNFC(s) {
        const raw = String(s == null ? '' : s);
        return typeof raw.normalize === 'function' ? raw.normalize('NFC') : raw;
    }

    function cleanSpaces(s) {
        return normNFC(s).replace(/[\u00A0\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function stripAccentsLower(s) {
        return normNFC(s)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase();
    }

    function digitsOnly(s) {
        return String(s || '').replace(/\D+/g, '');
    }

    function extractCorePersonName(name) {
        return normNFC(name)
            .replace(/^\d+\.\s*/, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\b(?:PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/[(),.;:]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function isCoreLecturer(l) {
        return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
    }

    function getCoreLecturers() {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
    }

    function getGuestLecturers() {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        return (st && Array.isArray(st.guestLecturers)) ? st.guestLecturers : [];
    }

    function formatDisplayLecturer(gv) {
        if (!gv) return '';
        let raw = String(gv.name || '').trim();
        if (!gv.isHead && !/\b(GVC|GV)\b/i.test(raw)) {
            const rankStr = String(gv.rank || '');
            const tag = /\bGVC\b/i.test(rankStr) ? 'GVC' : (/\bGV\b/i.test(rankStr) ? 'GV' : '');
            if (tag) {
                const m = raw.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
                raw = m ? (m[1] + ' ' + tag + ' ' + m[2]) : (tag + ' ' + raw);
            }
        }
        return raw;
    }

    function canUseImporter() {
        const APP = getApp();
        if (!APP || typeof APP.getCurrentUser !== 'function') return false;
        const u = APP.getCurrentUser();
        if (!u) return false;
        if (u.isHead || u.isTech || u.id === 'GV01' || u.id === 'GV13') return true;
        if (typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(u)) return true;
        return Array.isArray(u.perms) && u.perms.length > 0;
    }

    function getDefaultWorkingYear() {
        const pill = document.querySelector('header.app-header .year-pill');
        if (pill) {
            const m = String(pill.textContent || '').match(/202\d/);
            if (m) return m[0];
        }
        return String(new Date().getFullYear());
    }

    function todayISO() {
        const APP = getApp();
        if (APP && typeof APP.formatDateLocalISO === 'function') {
            return APP.formatDateLocalISO(new Date());
        }
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function nextWorkDayISO(iso, skipWknd) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        const d = m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : new Date();
        d.setDate(d.getDate() + 1);
        if (skipWknd) {
            while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
        }
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function nextSlot(dateIso, sess, skipWknd) {
        if (sess === 'S') return { date: dateIso, session: 'C' };
        return { date: nextWorkDayISO(dateIso, skipWknd), session: 'S' };
    }

    function isFooterOrStopLine(line) {
        const s = cleanSpaces(line);
        if (!s) return false;
        return /^(?:nơi\s*nhận|trưởng\s*khoa|kt\.\s*hiệu\s*trưởng|phó\s*hiệu\s*trưởng|hiệu\s*trưởng|lưu\s*[:;]|ghi\s*chú\s*[:\-]|tổng\s*cộng\b|cộng\s*:)/i.test(s);
    }

    function isHeaderNoiseLine(line) {
        const s = cleanSpaces(line);
        if (!s) return true;
        return /^(?:trường\s*chính\s*trị|cộng\s*hòa\s*xã\s*hội|đảng\s*cộng\s*sản\s*việt\s*nam|độc\s*lập\s*[-–]|số\s*[:.]?\s*\/|lịch\s*giảng\s*dạy\s*và\s*học\s*tập|lịch\s*giảng\s*dạy$|từ\s*ngày\s+\d|mở\s*tại\s*:|địa\s*điểm\s*học\s*:|phòng\s*học\s*:|\*$)/i.test(s);
    }

    // =========================================================================
    // 2. CSS RIÊNG (TIỀN TỐ .pi-*)
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
        }
        style.textContent = `
            .pi-drop-zone {
                border: 2px dashed #7C3AED;
                background: #FAF5FF;
                border-radius: 10px;
                padding: 14px 12px;
                text-align: center;
                margin-bottom: 10px;
                transition: background 0.14s ease, border-color 0.14s ease;
            }
            .pi-drop-zone.is-dragover {
                background: #EDE9FE;
                border-color: #5B21B6;
            }
            .pi-status-box {
                margin-top: 8px;
                padding: 8px 10px;
                border-radius: 8px;
                font-size: 12px;
                line-height: 1.45;
                text-align: left;
                background: #FFFFFF;
                border: 1px solid #CBD5E1;
                color: #1E293B;
                display: none;
            }
            .pi-status-box.show { display: block; }
            .pi-status-box.is-ok   { background: #ECFDF5; border-color: #6EE7B7; color: #065F46; }
            .pi-status-box.is-warn { background: #FFFBEB; border-color: #FCD34D; color: #92400E; }
            .pi-status-box.is-err  { background: #FEF2F2; border-color: #FCA5A5; color: #991B1B; }
            .pi-ocr-bar {
                margin-top: 8px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: center;
                gap: 7px;
            }
            .pi-progress-track {
                width: 100%;
                height: 7px;
                border-radius: 999px;
                background: #E2E8F0;
                overflow: hidden;
                margin-top: 6px;
            }
            .pi-progress-fill {
                height: 100%;
                border-radius: 999px;
                background: linear-gradient(90deg, #7C3AED, #2563EB);
                transition: width 0.2s ease;
            }
            .pi-raw-box {
                margin-top: 8px;
                padding: 9px 10px;
                border-radius: 8px;
                background: #F8FAFC;
                border: 1px solid #CBD5E1;
                margin-bottom: 10px;
            }
            .pi-summary-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 10px;
                font-size: 11.8px;
                color: #334155;
                margin-bottom: 6px;
            }
            .pi-row-warn td { background: #FFFBEB !important; }
            .pi-row-err td  { background: #FEF2F2 !important; }
            .pi-tag-match {
                display: inline-block;
                font-size: 9.5px;
                font-weight: 800;
                padding: 0 5px;
                border-radius: 4px;
                margin-top: 2px;
            }
            .pi-tag-match.is-core  { background: #DCFCE7; color: #166534; }
            .pi-tag-match.is-guest { background: #DBEAFE; color: #1D4ED8; }
            .pi-tag-match.is-empty { background: #FEF3C7; color: #92400E; }
            .pi-mode-tabs {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 6px;
                margin-bottom: 10px;
            }
            .pi-staging-wrap {
                max-height: 290px;
                overflow: auto;
                border: 1px solid #CBD5E1;
                border-radius: 8px;
                margin-bottom: 10px;
            }
            @media (max-width: 768px) {
                .pi-mode-tabs { grid-template-columns: 1fr; }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 3. NẠP THƯ VIỆN THEO NHU CẦU (PDF.js / JSZip / Tesseract OCR)
    // =========================================================================
    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            const sc = document.createElement('script');
            sc.src = src;
            sc.crossOrigin = 'anonymous';
            sc.onload = function () { resolve(); };
            sc.onerror = function () { reject(new Error('Không tải được thư viện: ' + src)); };
            document.head.appendChild(sc);
        });
    }

    function loadPdfJs() {
        if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
        if (pdfJsPromise) return pdfJsPromise;
        pdfJsPromise = loadScript(PDFJS_CDN).then(function () {
            if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
            }
            return window.pdfjsLib;
        }).catch(function (err) {
            pdfJsPromise = null;
            throw err;
        });
        return pdfJsPromise;
    }

    function loadJsZip() {
        if (window.JSZip) return Promise.resolve(window.JSZip);
        if (jsZipPromise) return jsZipPromise;
        jsZipPromise = loadScript(JSZIP_CDN).then(function () {
            return window.JSZip;
        }).catch(function (err) {
            jsZipPromise = null;
            throw err;
        });
        return jsZipPromise;
    }

    function loadTesseract() {
        if (window.Tesseract) return Promise.resolve(window.Tesseract);
        if (tesseractPromise) return tesseractPromise;
        tesseractPromise = loadScript(TESSERACT_CDN).then(function () {
            return window.Tesseract;
        }).catch(function (err) {
            tesseractPromise = null;
            throw err;
        });
        return tesseractPromise;
    }

    // =========================================================================
    // 4. NHẬN DIỆN GIẢNG VIÊN, NGÀY THÁNG, BUỔI & METADATA PHIẾU LỊCH
    // =========================================================================
    function parseDateFromText(text, yearGuess) {
        const s = cleanSpaces(text);
        if (!s) return null;

        // Tránh bắt nhầm số công văn / QĐ dạng "12/04" đứng ngay sau chữ "số", "qđ", "cv"
        const sanitized = s
            .replace(/(?:số|qđ|cv|tb|kh)\s*[:.]?\s*\d{1,4}\s*\/\s*[a-z0-9\-]+/gi, ' ')
            .replace(/\b19\d{2}\s*[-–]\s*(?:19\d{2}|20\d{2})\b/g, ' ');

        const m = sanitized.match(/\b(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2,4}))?\b/);
        if (!m) return null;

        const dd = parseInt(m[1], 10);
        const mm = parseInt(m[2], 10);
        if (!isFinite(dd) || !isFinite(mm) || dd < 1 || dd > 31 || mm < 1 || mm > 12) return null;

        let yy = m[3] ? m[3] : String(yearGuess || getDefaultWorkingYear());
        if (yy.length === 2) yy = '20' + yy;
        const yNum = parseInt(yy, 10);
        if (!isFinite(yNum) || yNum < 2020 || yNum > 2035) {
            yy = String(yearGuess || getDefaultWorkingYear());
        }

        return yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    }

    function detectSessionToken(text) {
        const s = cleanSpaces(text).replace(/[.:,;()\[\]\-–]/g, '').trim();
        if (!s) return '';
        const low = stripAccentsLower(s);
        if (/^(sang|s|sg|buoi sang|sa)$/.test(low)) return 'S';
        if (/^(chieu|c|ch|buoi chieu)$/.test(low)) return 'C';
        return '';
    }

    function detectHoursFromText(text) {
        const s = cleanSpaces(text);
        if (!s) return null;
        // Ưu tiên dạng số đứng 1 mình trong ô "Số tiết"
        if (/^\d{1,2}(?:[.,]\d)?$/.test(s)) {
            const v = Number(s.replace(',', '.'));
            if (isFinite(v) && v >= 0 && v <= 16) return v;
        }
        const m = s.match(/\b(\d{1,2}(?:[.,]\d)?)\s*(?:tiết|t|giờ|h)\b/i);
        if (m) {
            const v = Number(m[1].replace(',', '.'));
            if (isFinite(v) && v >= 0 && v <= 16) return v;
        }
        return null;
    }

    function matchLecturerFromText(rawText) {
        const s = cleanSpaces(rawText);
        if (!s) return { name: '', kind: 'empty' };
        if (/tự\s*nghiên\s*cứu|^tự\s*nc$/i.test(s)) return { name: 'Tự nghiên cứu', kind: 'special' };
        if (/ban\s*coi\s*thi/i.test(s)) return { name: 'Ban coi thi', kind: 'special' };
        if (/phòng\s*qlđt/i.test(s)) return { name: 'Phòng QLĐT&NCKH', kind: 'special' };
        if (/^(?:như\s*trên|\-?nt\-?|nt\.|")$/i.test(s)) return { name: '', kind: 'same' };

        const coreList = getCoreLecturers();
        const guestList = getGuestLecturers();
        const textDigits = digitsOnly(s);

        // 1. Ưu tiên khớp SĐT (cực kỳ chính xác, miễn nhiễm lỗi dấu tiếng Việt!)
        if (textDigits.length >= 8) {
            for (let i = 0; i < coreList.length; i++) {
                const ph = digitsOnly(coreList[i].phone);
                if (ph.length >= 8 && textDigits.indexOf(ph.slice(-8)) >= 0) {
                    return { name: coreList[i].name, kind: 'core' };
                }
            }
            for (let j = 0; j < guestList.length; j++) {
                const gph = digitsOnly(guestList[j].phone);
                if (gph.length >= 8 && textDigits.indexOf(gph.slice(-8)) >= 0) {
                    return { name: guestList[j].name, kind: 'guest' };
                }
            }
        }

        // 2. Khớp theo tên lõi đã bỏ chức danh (ưu tiên tên dài hơn tránh trùng)
        const sLow = normNFC(s).toLowerCase();
        const sNoAcc = stripAccentsLower(s);

        const sortedCore = coreList.slice().sort(function (a, b) {
            return extractCorePersonName(b.name).length - extractCorePersonName(a.name).length;
        });
        for (let i = 0; i < sortedCore.length; i++) {
            const cn = extractCorePersonName(sortedCore[i].name);
            if (cn.length >= 4 && (sLow.indexOf(cn) >= 0 || sNoAcc.indexOf(stripAccentsLower(cn)) >= 0)) {
                return { name: sortedCore[i].name, kind: 'core' };
            }
        }

        const sortedGuest = guestList.slice().sort(function (a, b) {
            return extractCorePersonName(b.name).length - extractCorePersonName(a.name).length;
        });
        for (let j = 0; j < sortedGuest.length; j++) {
            const gcn = extractCorePersonName(sortedGuest[j].name);
            if (gcn.length >= 4 && (sLow.indexOf(gcn) >= 0 || sNoAcc.indexOf(stripAccentsLower(gcn)) >= 0)) {
                return { name: sortedGuest[j].name, kind: 'guest' };
            }
        }

        // 3. Nếu không khớp danh bạ nhưng có dạng tên giảng viên mời ngoài rõ ràng
        const cleaned = s
            .replace(/(?:sđt|đt|tel)\s*[:.]?\s*[\d.\s+\-]+/gi, '')
            .replace(/(?:trưởng\s*khoa|phó\s*trưởng\s*khoa|p\.\s*trưởng\s*khoa|phó\s*hiệu\s*trưởng|khoa\s*xây\s*dựng\s*đảng|phòng\s*qlđt[^,;\n]*)/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (cleaned && /(?:TS\.|ThS\.|CN\.|PGS\.|GS\.|đ\/c|GVC|GV)/i.test(cleaned)) {
            return { name: cleaned.slice(0, 64), kind: 'guest' };
        }
        return { name: '', kind: 'empty' };
    }

    function extractMetadata(allLines, fileName) {
        const topLines = allLines.slice(0, 18).map(cleanSpaces);
        const topText = topLines.join('\n');
        const fullText = allLines.slice(0, 40).map(cleanSpaces).join(' ');

        const meta = {
            yearGuess: getDefaultWorkingYear(),
            className: '',
            campus: '',
            hpCode: '',
            hpTitle: '',
            room: '',
            issuerUnit: ''
        };

        // Từ ngày ... đến ngày ... -> chốt năm chính xác
        const rangeMatch = topText.match(/từ\s*ngày\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\s*đến\s*ngày\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/i);
        if (rangeMatch) {
            const ym = rangeMatch[2].match(/(202\d)/) || rangeMatch[1].match(/(202\d)/);
            if (ym) meta.yearGuess = ym[1];
        } else {
            const ymAny = topText.match(/\bnăm\s*(202\d)\b/i) || String(fileName || '').match(/(202\d)/);
            if (ymAny) meta.yearGuess = ymAny[1];
        }

        // Tên lớp
        const clsMatch = topText.match(/lớp\s*[:\-–]\s*([^\n]+?)(?:\s*(?:mở tại|từ ngày|địa điểm|học phần|$))/i)
            || topText.match(/^(lớp\s+[^\n]{3,80})/im);
        if (clsMatch) meta.className = cleanSpaces(clsMatch[1]).replace(/^lớp\s*/i, '');

        // Cơ sở đào tạo
        if (/58\s*lê\s*thánh\s*tôn|\bltt\b/i.test(fullText)) meta.campus = 'LTT';
        else if (/112\s*tăng\s*bạt\s*hổ|\btbh\b/i.test(fullText)) meta.campus = 'TBH';

        // Học phần (tự nhận diện B.I, B.II, C.I, C.III, E.I...)
        const hpLine = topLines.find(function (ln) { return /học\s*phần/i.test(ln); }) || '';
        if (hpLine) {
            meta.hpTitle = hpLine.replace(/\s*\(\d+\s*tiết\)\s*/i, '').trim();
        }
        const rm = (hpLine || topText).match(/\b([A-E])\.(III|II|IV|I|V)\b/i);
        if (rm) {
            meta.hpCode = rm[1].toUpperCase() + '.' + rm[2].toUpperCase();
        } else {
            const nm = (hpLine || topText).match(/học\s*phần\s*([ABCE])\s*([1-3])\b/i);
            if (nm) {
                const rMap = { '1': 'I', '2': 'II', '3': 'III' };
                meta.hpCode = nm[1].toUpperCase() + '.' + rMap[nm[2]];
            }
        }

        // Phòng học / Giảng đường
        const roomMatch = topText.match(/(?:phòng\s*học|giảng\s*đường)\s*[:\-–]?\s*([^\n,;]{1,42})/i);
        if (roomMatch) {
            const rv = cleanSpaces(roomMatch[1]);
            meta.room = /^giảng\s*đường/i.test(roomMatch[0]) ? cleanSpaces(roomMatch[0]) : rv;
        }

        // Đơn vị ban hành
        const issLine = topLines.slice(0, 6).find(function (ln) {
            return /^(?:khoa|phòng)\s+[a-zA-ZÀ-ỹ0-9&\s\-]{3,45}$/i.test(ln) && !/cộng sản/i.test(ln);
        });
        if (issLine) meta.issuerUnit = issLine;

        return meta;
    }

    function detectGarbledText(text) {
        const s = String(text || '');
        if (!s || s.length < 30) return false;
        const badCount = (s.match(/[\uFFFD\u0000-\u0008\u000E-\u001F□■]/g) || []).length;
        if (badCount >= 4 && badCount / s.length > 0.025) return true;
        // Phát hiện lỗi font không chuẩn (hầu như không có chữ cái tiếng Việt/ASCII hợp lệ)
        const goodChars = (s.match(/[A-Za-zÀ-ỹ0-9\s.,:;\/\-()]/g) || []).length;
        return goodChars / s.length < 0.65;
    }

    // =========================================================================
    // 5. ĐỘNG CƠ 1: TRÍCH XUẤT PDF THÔNG MINH THEO CỘT BẢNG (XỬ LÝ Ô GỘP ROWSPAN)
    // =========================================================================
    function stitchLineItems(lineItems) {
        const sorted = lineItems.slice().sort(function (a, b) { return a.x - b.x; });
        let out = '';
        let prev = null;
        for (let i = 0; i < sorted.length; i++) {
            const it = sorted[i];
            const txt = normNFC(it.str);
            if (!txt) continue;
            if (!prev) {
                out = txt;
                prev = it;
                continue;
            }
            const prevEnd = prev.x + (prev.w || 0);
            const gap = it.x - prevEnd;
            const fh = Math.max(6, prev.h || 10);
            const noSpaceBefore = /^[\u0300-\u036f,.:;)\]]/.test(txt);
            const noSpaceAfter = /[\(\[\-\/]$/.test(out);
            const tight = gap <= Math.max(1.2, fh * 0.16);
            if (noSpaceBefore || noSpaceAfter || tight) {
                out += txt;
            } else {
                out += ' ' + txt;
            }
            prev = it;
        }
        return cleanSpaces(out);
    }

    function groupItemsIntoLines(items) {
        const sorted = items.slice().sort(function (a, b) {
            if (Math.abs(b.y - a.y) > 2.5) return b.y - a.y;
            return a.x - b.x;
        });
        const lines = [];
        sorted.forEach(function (it) {
            if (!it.str || !it.str.trim()) return;
            const tol = Math.max(3.2, Math.min(6.2, (it.h || 10) * 0.46));
            let target = null;
            for (let i = lines.length - 1; i >= Math.max(0, lines.length - 4); i--) {
                if (Math.abs(lines[i].avgY - it.y) <= tol) {
                    target = lines[i];
                    break;
                }
            }
            if (!target) {
                target = { items: [it], sumY: it.y, avgY: it.y };
                lines.push(target);
            } else {
                target.items.push(it);
                target.sumY += it.y;
                target.avgY = target.sumY / target.items.length;
            }
        });
        lines.sort(function (a, b) { return b.avgY - a.avgY; });
        lines.forEach(function (ln) {
            ln.text = stitchLineItems(ln.items);
        });
        return lines;
    }

    /**
     * Dò biên 5 cột từ dòng tiêu đề bảng Word/PDF:
     * dateCol | sessCol | contentCol | hoursCol | gvCol
     */
    function detectColumnBoundsFromLines(lines, pageWidth) {
        for (let i = 0; i < lines.length; i++) {
            // Ghép tối đa 2 dòng gần nhau (VD: "Thứ" trên dòng 1, "ngày" trên dòng 2)
            const pool = lines[i].items.slice();
            let headerBottomY = lines[i].avgY - 4;
            if (i + 1 < lines.length && Math.abs(lines[i].avgY - lines[i + 1].avgY) <= 18) {
                const combinedTxt = stripAccentsLower(lines[i].text + ' ' + lines[i + 1].text);
                if (/(buoi|tiet|giang vien|bai giang|noi dung)/.test(combinedTxt)) {
                    Array.prototype.push.apply(pool, lines[i + 1].items);
                    headerBottomY = lines[i + 1].avgY - 4;
                }
            }

            // Phân loại từng từ trong dòng tiêu đề thành nhóm cột
            const hdrGroups = { date: null, sess: null, content: null, hours: null, gv: null };
            const mergeBox = function (key, it) {
                const x1 = it.x;
                const x2 = it.x + Math.max(it.w || 12, 8);
                if (!hdrGroups[key]) hdrGroups[key] = { x1: x1, x2: x2, cx: (x1 + x2) / 2 };
                else {
                    hdrGroups[key].x1 = Math.min(hdrGroups[key].x1, x1);
                    hdrGroups[key].x2 = Math.max(hdrGroups[key].x2, x2);
                    hdrGroups[key].cx = (hdrGroups[key].x1 + hdrGroups[key].x2) / 2;
                }
            };

            const subLines = groupItemsIntoLines(pool);
            subLines.forEach(function (sl) {
                // Gom các item liền kề nhau theo X thành từng ô tiêu đề rời
                const sItems = sl.items.slice().sort(function (a, b) { return a.x - b.x; });
                const clusters = [];
                sItems.forEach(function (it) {
                    const last = clusters[clusters.length - 1];
                    if (last && (it.x - (last.x2)) <= 12) {
                        last.items.push(it);
                        last.x2 = Math.max(last.x2, it.x + (it.w || 10));
                        last.text = stitchLineItems(last.items);
                    } else {
                        clusters.push({ items: [it], x1: it.x, x2: it.x + (it.w || 10), text: cleanSpaces(it.str) });
                    }
                });
                clusters.forEach(function (cl) {
                    const low = stripAccentsLower(cl.text);
                    if (/^(thu|ngay|thu\s*,?\s*ngay|thoi\s*gian)\b/.test(low) || /\bngay\b/.test(low)) mergeBox('date', { x: cl.x1, w: cl.x2 - cl.x1 });
                    else if (/\bbuoi\b/.test(low)) mergeBox('sess', { x: cl.x1, w: cl.x2 - cl.x1 });
                    else if (/(bai\s*giang|noi\s*dung|chuyen\s*de|ten\s*bai|mon\s*hoc)/.test(low)) mergeBox('content', { x: cl.x1, w: cl.x2 - cl.x1 });
                    else if (/(so\s*tiet|tiet|so\s*gio|gio)/.test(low)) mergeBox('hours', { x: cl.x1, w: cl.x2 - cl.x1 });
                    else if (/(giang\s*vien|nguoi\s*giang|bao\s*cao\s*vien|phu\s*trach)/.test(low)) mergeBox('gv', { x: cl.x1, w: cl.x2 - cl.x1 });
                });
            });

            const hitCount = ['date', 'sess', 'content', 'hours', 'gv'].filter(function (k) { return !!hdrGroups[k]; }).length;
            if (hitCount >= 3 && hdrGroups.sess && hdrGroups.content) {
                const W = pageWidth || 595;
                // Biên cột có trọng số chuẩn theo bảng Word (cột hẹp căn giữa, cột rộng căn trái)
                const bDateSess = hdrGroups.date
                    ? (hdrGroups.date.x2 + hdrGroups.sess.x1) / 2
                    : Math.max(0, hdrGroups.sess.x1 - 12);
                const bSessContent = hdrGroups.sess.x2 + 12;
                const bContentHours = hdrGroups.hours
                    ? (hdrGroups.hours.x1 - 10)
                    : (hdrGroups.gv ? (hdrGroups.gv.x1 - 45) : W * 0.65);
                const bHoursGv = hdrGroups.hours
                    ? (hdrGroups.hours.x2 + 10)
                    : (hdrGroups.gv ? (hdrGroups.gv.x1 - 6) : W * 0.72);

                if (bDateSess < bSessContent && bSessContent < bContentHours) {
                    return {
                        headerBottomY: headerBottomY,
                        dateEnd: bDateSess,
                        sessEnd: bSessContent,
                        contentEnd: bContentHours,
                        hoursEnd: Math.max(bContentHours + 14, bHoursGv),
                        hasGvCol: !!hdrGroups.gv || bHoursGv < W - 40
                    };
                }
            }
        }
        return null;
    }

    /**
     * Trích xuất buổi giảng trên 1 trang PDF dựa vào biên 5 cột (xử lý ô gộp Ngày & GV!)
     */
    function parsePageWithColumns(items, bounds, yearGuess, carryDate) {
        // Loại bỏ phần tiêu đề phía trên bảng và phần chân trang (Nơi nhận / Trưởng khoa...)
        const lines = groupItemsIntoLines(items);
        let footerTopY = -999999;
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].avgY < bounds.headerBottomY - 8 && isFooterOrStopLine(lines[i].text)) {
                footerTopY = lines[i].avgY + 3;
                break;
            }
        }

        const bodyItems = items.filter(function (it) {
            return it.y < bounds.headerBottomY && it.y > footerTopY && it.str.trim();
        });
        if (!bodyItems.length) return { sessions: [], lastDate: carryDate };

        // Tinh chỉnh nhẹ biên sessEnd nếu chữ "Chiều" dài hơn tiêu đề "Buổi"
        let maxSessX2 = bounds.sessEnd;
        let minContentX1 = 99999;
        bodyItems.forEach(function (it) {
            const cx = it.x + (it.w || 0) / 2;
            if (cx >= bounds.dateEnd - 6 && cx <= bounds.sessEnd + 18 && detectSessionToken(it.str)) {
                maxSessX2 = Math.max(maxSessX2, it.x + (it.w || 0) + 4);
            } else if (it.x > bounds.sessEnd + 4 && it.x < bounds.contentEnd - 15) {
                minContentX1 = Math.min(minContentX1, it.x - 3);
            }
        });
        const effSessEnd = Math.min(maxSessX2, minContentX1 < 99999 ? minContentX1 : maxSessX2);

        // Phân rổ item vào 5 cột
        const colItems = { date: [], sess: [], content: [], hours: [], gv: [] };
        bodyItems.forEach(function (it) {
            const cx = it.x + (it.w || 0) / 2;
            if (cx < bounds.dateEnd) colItems.date.push(it);
            else if (cx < effSessEnd) colItems.sess.push(it);
            else if (it.x < bounds.contentEnd - 4) colItems.content.push(it);
            else if (cx < bounds.hoursEnd) colItems.hours.push(it);
            else colItems.gv.push(it);
        });

        // 1. Xác định các mốc buổi (Sáng/Chiều/S/C) trong cột Buổi
        const sessLines = groupItemsIntoLines(colItems.sess);
        const anchors = [];
        sessLines.forEach(function (ln) {
            const tok = detectSessionToken(ln.text);
            if (tok) anchors.push({ y: ln.avgY, session: tok, date: '', content: '', hours: null, lecturer: '' });
        });
        anchors.sort(function (a, b) { return b.y - a.y; });
        if (!anchors.length) return { sessions: [], lastDate: carryDate };

        // Tạo dải Y [yTop, yBot] riêng cho từng buổi
        for (let i = 0; i < anchors.length; i++) {
            anchors[i].yTop = i === 0 ? bounds.headerBottomY + 2 : (anchors[i - 1].y + anchors[i].y) / 2;
            anchors[i].yBot = i === anchors.length - 1 ? footerTopY - 2 : (anchors[i].y + anchors[i + 1].y) / 2;
        }

        // 2. Gán ngày tháng (xử lý hoàn hảo ô gộp Sáng + Chiều do Word đặt ở giữa!)
        const dateLines = groupItemsIntoLines(colItems.date);
        const dateMarks = [];
        dateLines.forEach(function (ln) {
            const dIso = parseDateFromText(ln.text, yearGuess);
            if (dIso) dateMarks.push({ y: ln.avgY, date: dIso });
        });

        dateMarks.forEach(function (dm) {
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let i = 0; i < anchors.length; i++) {
                const dist = Math.abs(anchors[i].y - dm.y);
                // Khi ô gộp ngày nằm cân giữa Sáng (trên) và Chiều (dưới): ưu tiên gắn cho Sáng để Chiều tự thừa kế!
                if (dist < bestDist - 3) {
                    bestDist = dist;
                    bestIdx = i;
                } else if (Math.abs(dist - bestDist) <= 3 && anchors[i].session === 'S' && anchors[bestIdx].session === 'C') {
                    bestIdx = i;
                }
            }
            // Trường hợp Word đặt ngày giữa cặp S (cao) và C (thấp) mà hơi lệch nhẹ xuống C:
            if (anchors[bestIdx].session === 'C' && bestIdx > 0 && anchors[bestIdx - 1].session === 'S' && !anchors[bestIdx - 1].date && dm.y > anchors[bestIdx].y + 4) {
                anchors[bestIdx - 1].date = dm.date;
            } else {
                anchors[bestIdx].date = dm.date;
            }
        });

        // Kế thừa ngày xuôi dòng cho các buổi bị gộp ô (không có ngày riêng)
        let runningDate = carryDate || '';
        anchors.forEach(function (a) {
            if (a.date) runningDate = a.date;
            else if (runningDate) a.date = runningDate;
        });

        // 3. Gán Nội dung bài giảng & Số tiết theo đúng dải Y từng buổi
        for (let i = 0; i < anchors.length; i++) {
            const a = anchors[i];
            const cIts = colItems.content.filter(function (it) { return it.y <= a.yTop && it.y > a.yBot; });
            a.content = groupItemsIntoLines(cIts).map(function (ln) { return ln.text; }).join(' ').replace(/\s+/g, ' ').trim();

            const hIts = colItems.hours.filter(function (it) { return it.y <= a.yTop && it.y > a.yBot; });
            const hTxt = groupItemsIntoLines(hIts).map(function (ln) { return ln.text; }).join(' ');
            a.hours = detectHoursFromText(hTxt);
        }

        // 4. Tách từng khối Giảng viên (xử lý ô gộp nhiều dòng bằng khoảng cách gần nhất)
        const gvLines = groupItemsIntoLines(colItems.gv);
        const gvBlocks = [];
        gvLines.forEach(function (ln) {
            const prev = gvBlocks[gvBlocks.length - 1];
            const startsNew = /(?:^|\s)(?:PGS\.|GS\.|TS\.|ThS\.|CN\.|đ\/c)/i.test(ln.text) && !/^SĐT|^ĐT/i.test(ln.text);
            const bigGap = prev && Math.abs(prev.lastY - ln.avgY) > 19;
            if (!prev || bigGap || (startsNew && prev.hasPhoneOrName)) {
                gvBlocks.push({
                    lines: [ln.text],
                    sumY: ln.avgY,
                    lastY: ln.avgY,
                    hasPhoneOrName: true
                });
            } else {
                prev.lines.push(ln.text);
                prev.sumY += ln.avgY;
                prev.lastY = ln.avgY;
            }
        });
        gvBlocks.forEach(function (b) {
            b.centerY = b.sumY / b.lines.length;
            b.text = b.lines.join(' ');
            b.match = matchLecturerFromText(b.text);
        });
        const validGvBlocks = gvBlocks.filter(function (b) { return !!b.match.name; });

        // Gán khối GV gần nhất cho từng buổi giảng (bỏ qua "Tự nghiên cứu" / "Thi" nếu xa)
        if (validGvBlocks.length) {
            anchors.forEach(function (a, i) {
                if (/tự\s*nghiên\s*cứu/i.test(a.content)) {
                    a.lecturer = 'Tự nghiên cứu';
                    return;
                }
                let best = null;
                let bestDist = Infinity;
                for (let k = 0; k < validGvBlocks.length; k++) {
                    const dist = Math.abs(validGvBlocks[k].centerY - a.y);
                    // Nếu bằng nhau và buổi này là "Tiếp theo", ưu tiên giữ GV ở phía trên
                    if (dist < bestDist - 2) {
                        bestDist = dist;
                        best = validGvBlocks[k];
                    } else if (Math.abs(dist - bestDist) <= 2 && /^tiếp\s*theo/i.test(a.content) && i > 0) {
                        best = null;
                    }
                }
                const maxAllowedDist = Math.max(85, Math.abs(anchors[0].y - anchors[anchors.length - 1].y) / Math.max(1, validGvBlocks.length) * 1.15);
                if (best && bestDist <= maxAllowedDist) {
                    a.lecturer = best.match.name;
                } else if (/^tiếp\s*theo/i.test(a.content) && i > 0 && anchors[i - 1].lecturer) {
                    a.lecturer = anchors[i - 1].lecturer;
                } else if (/^(thi|kiểm\s*tra)/i.test(a.content)) {
                    a.lecturer = 'Ban coi thi';
                }
            });
        } else {
            anchors.forEach(function (a) {
                if (/tự\s*nghiên\s*cứu/i.test(a.content)) a.lecturer = 'Tự nghiên cứu';
                else if (/^(thi|kiểm\s*tra)/i.test(a.content)) a.lecturer = 'Ban coi thi';
            });
        }

        const outSessions = anchors
            .filter(function (a) { return a.content.length >= 2 || a.hours !== null; })
            .map(function (a) {
                return {
                    date: a.date || todayISO(),
                    session: a.session,
                    content: (a.content || 'Buổi giảng').slice(0, 180),
                    hours: a.hours !== null ? a.hours : (/tự\s*nghiên\s*cứu|^thi\b/i.test(a.content) ? 0 : 4),
                    lecturer: a.lecturer || ''
                };
            });

        return { sessions: outSessions, lastDate: runningDate };
    }

    // =========================================================================
    // 6. ĐỘNG CƠ 2: DÒ TỰ DO THEO DÒNG (DỰ PHÒNG CHO PDF / VĂN BẢN THÔ / OCR)
    // =========================================================================
    function parseLinesFallback(lines, yearGuess) {
        const parsed = [];
        let curDate = '';
        let curGv = '';
        let inFooter = false;

        for (let i = 0; i < lines.length; i++) {
            const raw = cleanSpaces(lines[i]);
            if (!raw) continue;
            if (parsed.length > 0 && isFooterOrStopLine(raw)) { inFooter = true; }
            if (inFooter || isHeaderNoiseLine(raw)) continue;

            // Tách trường nếu người dùng dán dạng bảng (tab / | / ;)
            if (/[\t|;]/.test(raw)) {
                const cols = raw.split(/[\t|;]+/).map(cleanSpaces);
                const dTry = parseDateFromText(cols[0] || '', yearGuess);
                if (dTry) curDate = dTry;
                const sTry = detectSessionToken(cols[1] || '') || (/\bchiều\b/i.test(cols[1] || '') ? 'C' : (/\bsáng\b/i.test(cols[1] || '') ? 'S' : ''));
                if (sTry && cols[2]) {
                    const hTry = detectHoursFromText(cols[3] || '');
                    const gvTry = matchLecturerFromText(cols[4] || '');
                    if (gvTry.name) curGv = gvTry.name;
                    parsed.push({
                        date: curDate || todayISO(),
                        session: sTry,
                        content: cols[2].slice(0, 180),
                        hours: hTry !== null ? hTry : 4,
                        lecturer: gvTry.name || (/^tiếp\s*theo/i.test(cols[2]) ? curGv : '')
                    });
                    continue;
                }
            }

            // Dạng dòng tự do (PDF text / OCR)
            const dIso = parseDateFromText(raw, yearGuess);
            if (dIso) curDate = dIso;

            const hasSang = /(?:^|\s|\|)(?:sáng|sg|sa)(?=\s|$|[.,:;|\-])/i.test(raw) || /\bsáng\b/i.test(raw);
            const hasChieu = /(?:^|\s|\|)(?:chiều|ch)(?=\s|$|[.,:;|\-])/i.test(raw) || /\bchiều\b/i.test(raw);
            const hasShortS = /\bS\b/.test(raw) && (!!dIso || /bài\s*\d|chuyên\s*đề|tiếp\s*theo|tự\s*nghiên|thi\s/i.test(raw));
            const hasShortC = /\bC\b/.test(raw) && (!!dIso || /bài\s*\d|chuyên\s*đề|tiếp\s*theo|tự\s*nghiên|thi\s/i.test(raw));

            const sess = hasChieu ? 'C' : (hasSang ? 'S' : (hasShortC ? 'C' : (hasShortS ? 'S' : '')));

            if (!sess) {
                // Có thể là dòng tiếp nối của bài trước hoặc dòng thông tin giảng viên
                const gvOnly = matchLecturerFromText(raw);
                if (gvOnly.name && parsed.length > 0 && !parsed[parsed.length - 1].lecturer) {
                    parsed[parsed.length - 1].lecturer = gvOnly.name;
                    curGv = gvOnly.name;
                } else if (parsed.length > 0 && /bài\s*\d|tiếp\s*theo|tự\s*nghiên|thảo\s*luận/i.test(raw) && parsed[parsed.length - 1].content.length < 28) {
                    parsed[parsed.length - 1].content = cleanSpaces(parsed[parsed.length - 1].content + ' ' + raw).slice(0, 180);
                }
                continue;
            }

            const gvMatch = matchLecturerFromText(raw);
            if (gvMatch.name) curGv = gvMatch.name;

            const hrsMatch = raw.match(/\b(\d{1,2})\s*(?:tiết|t|giờ)?\b(?:\s|$)/i);
            let hours = 4;
            if (/tự\s*nghiên\s*cứu|^thi\b/i.test(raw)) hours = 0;
            else if (hrsMatch) {
                const hv = Number(hrsMatch[1]);
                if ([2, 3, 4, 5, 6, 8].indexOf(hv) >= 0) hours = hv;
            }

            let content = raw
                .replace(/\b\d{1,2}\s*[\/\-.]\s*\d{1,2}(?:\s*[\/\-.]\s*\d{2,4})?\b/g, ' ')
                .replace(/thứ\s+(?:hai|ba|tư|năm|sáu|bảy|\d)|chủ\s+nhật/gi, ' ')
                .replace(/\b(?:sáng|chiều|S|C)\b/gi, ' ')
                .replace(/(?:sđt|đt)\s*[:.]?\s*[\d.\s+\-]+/gi, ' ');

            if (gvMatch.name && gvMatch.kind !== 'special') {
                const cn = extractCorePersonName(gvMatch.name);
                if (cn) {
                    content = content.replace(new RegExp('(?:PGS\\.?|GS\\.?|TS\\.?|ThS\\.?|CN\\.?|GVC|GV|đ\\/c)*\\s*' + cn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
                }
            }
            content = cleanSpaces(content).replace(/^[\-–:.,|]+|[\-–:.,|]+$/g, '').trim();

            if (content.length >= 2) {
                parsed.push({
                    date: curDate || todayISO(),
                    session: sess,
                    content: content.slice(0, 180),
                    hours: hours,
                    lecturer: gvMatch.name || (/^tiếp\s*theo/i.test(content) ? curGv : (/tự\s*nghiên/i.test(content) ? 'Tự nghiên cứu' : ''))
                });
            }
        }
        return parsed;
    }

    // =========================================================================
    // 7. ĐỘNG CƠ 3: ĐỌC TRỰC TIẾP TỆP WORD (.docx) VỚI HỖ TRỢ ĐẦY ĐỦ Ô GỘP
    // =========================================================================
    async function extractFromDocxFile(file) {
        const JSZip = await loadJsZip();
        const arrBuf = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(arrBuf);
        const docXmlEntry = zip.file('word/document.xml');
        if (!docXmlEntry) throw new Error('Tệp .docx không đúng định dạng Word.');
        const xmlStr = await docXmlEntry.async('string');
        const parser = new DOMParser();
        const xml = parser.parseFromString(xmlStr, 'application/xml');
        const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

        const getCellText = function (tc) {
            const pList = tc.getElementsByTagNameNS(W_NS, 'p');
            const pTexts = [];
            for (let i = 0; i < pList.length; i++) {
                const tList = pList[i].getElementsByTagNameNS(W_NS, 't');
                let pStr = '';
                for (let j = 0; j < tList.length; j++) pStr += tList[j].textContent || '';
                const cleanP = cleanSpaces(pStr);
                if (cleanP) pTexts.push(cleanP);
            }
            return pTexts.join('\n');
        };

        // Thu thập văn bản toàn tài liệu để tự điền metadata
        const allP = xml.getElementsByTagNameNS(W_NS, 'p');
        const allLines = [];
        for (let i = 0; i < allP.length; i++) {
            const tList = allP[i].getElementsByTagNameNS(W_NS, 't');
            let s = '';
            for (let j = 0; j < tList.length; j++) s += tList[j].textContent || '';
            const c = cleanSpaces(s);
            if (c) allLines.push(c);
        }
        const meta = extractMetadata(allLines, file.name);

        // Duyệt tất cả bảng để tìm bảng lịch giảng (hỗ trợ vMerge & gridSpan!)
        const tables = xml.getElementsByTagNameNS(W_NS, 'tbl');
        const parsed = [];
        for (let t = 0; t < tables.length; t++) {
            const tbl = tables[t];
            const trList = Array.from(tbl.childNodes).filter(function (n) { return n.localName === 'tr'; });
            if (trList.length < 2) continue;

            const matrix = [];
            const prevRowSpanCarry = [];

            trList.forEach(function (tr) {
                const tcList = Array.from(tr.childNodes).filter(function (n) { return n.localName === 'tc'; });
                const rowCells = [];
                let colCursor = 0;
                tcList.forEach(function (tc) {
                    const tcPr = tc.getElementsByTagNameNS(W_NS, 'tcPr')[0];
                    let span = 1;
                    let vMergeVal = null;
                    if (tcPr) {
                        const gs = tcPr.getElementsByTagNameNS(W_NS, 'gridSpan')[0];
                        if (gs) span = Math.max(1, parseInt(gs.getAttributeNS(W_NS, 'val') || gs.getAttribute('w:val') || '1', 10) || 1);
                        const vm = tcPr.getElementsByTagNameNS(W_NS, 'vMerge')[0];
                        if (vm) {
                            vMergeVal = (vm.getAttributeNS(W_NS, 'val') || vm.getAttribute('w:val') || 'continue').toLowerCase();
                        }
                    }
                    let txt = getCellText(tc);
                    if (vMergeVal === 'continue' && prevRowSpanCarry[colCursor] !== undefined) {
                        txt = prevRowSpanCarry[colCursor];
                    }
                    for (let k = 0; k < span; k++) {
                        rowCells[colCursor + k] = txt;
                        prevRowSpanCarry[colCursor + k] = txt;
                    }
                    colCursor += span;
                });
                matrix.push(rowCells);
            });

            // Xác định dòng tiêu đề và chỉ số 5 cột
            let hdrIdx = -1;
            let cols = { date: 0, sess: 1, content: 2, hours: 3, gv: 4 };
            for (let r = 0; r < Math.min(4, matrix.length); r++) {
                const joined = stripAccentsLower(matrix[r].join(' | '));
                if (/(buoi|bai giang|noi dung|giang vien)/.test(joined) && matrix[r].length >= 4) {
                    hdrIdx = r;
                    matrix[r].forEach(function (cellTxt, cIdx) {
                        const low = stripAccentsLower(cellTxt);
                        if (/(thu|ngay)/.test(low)) cols.date = cIdx;
                        else if (/\bbuoi\b/.test(low)) cols.sess = cIdx;
                        else if (/(bai\s*giang|noi\s*dung|chuyen\s*de)/.test(low)) cols.content = cIdx;
                        else if (/(so\s*tiet|tiet|so\s*gio)/.test(low)) cols.hours = cIdx;
                        else if (/(giang\s*vien|bao\s*cao\s*vien)/.test(low)) cols.gv = cIdx;
                    });
                    break;
                }
            }
            if (hdrIdx < 0) continue;

            let runningDate = '';
            for (let r = hdrIdx + 1; r < matrix.length; r++) {
                const row = matrix[r];
                const dIso = parseDateFromText(row[cols.date] || '', meta.yearGuess);
                if (dIso) runningDate = dIso;
                const sess = detectSessionToken(row[cols.sess] || '');
                const content = cleanSpaces(row[cols.content] || '');
                if (!sess && !content) continue;
                if (isFooterOrStopLine(content)) break;
                const hours = detectHoursFromText(row[cols.hours] || '');
                const gvM = matchLecturerFromText(row[cols.gv] || '');
                parsed.push({
                    date: runningDate || todayISO(),
                    session: sess || 'S',
                    content: (content || 'Bài giảng').slice(0, 180),
                    hours: hours !== null ? hours : (/tự\s*nghiên\s*cứu|^thi\b/i.test(content) ? 0 : 4),
                    lecturer: gvM.name || (/tự\s*nghiên/i.test(content) ? 'Tự nghiên cứu' : '')
                });
            }
        }

        return {
            method: 'docx_xml',
            meta: meta,
            pages: 1,
            rawChars: allLines.join(' ').length,
            rawText: allLines.join('\n'),
            looksGarbled: false,
            sessions: parsed
        };
    }

    // =========================================================================
    // 8. ĐỘNG CƠ 4: ĐỌC PDF ĐẦY ĐỦ + DỰ PHÒNG OCR TIẾNG VIỆT (TESSERACT.JS)
    // =========================================================================
    async function extractFromPdfFile(file) {
        const pdfjs = await loadPdfJs();
        const arrBuf = await file.arrayBuffer();
        const doc = await pdfjs.getDocument({
            data: arrBuf,
            cMapUrl: PDFJS_CMAP,
            cMapPacked: true,
            standardFontDataUrl: PDFJS_STD_FONTS
        }).promise;

        const pageLinesAll = [];
        const columnSessions = [];
        let activeBounds = null;
        let carryDate = '';
        let totalRawChars = 0;

        for (let p = 1; p <= doc.numPages; p++) {
            const page = await doc.getPage(p);
            const vp = page.getViewport({ scale: 1 });
            const content = await page.getTextContent({ includeMarkedContent: false });
            const items = [];
            content.items.forEach(function (it) {
                if (!it || typeof it.str !== 'string') return;
                const s = normNFC(it.str);
                if (!s.trim()) return;
                totalRawChars += s.replace(/\s+/g, '').length;
                items.push({
                    x: it.transform[4],
                    y: it.transform[5],
                    w: Math.abs(it.width || 0),
                    h: Math.abs(it.height || it.transform[3] || 10),
                    str: s
                });
            });

            const lines = groupItemsIntoLines(items);
            lines.forEach(function (ln) {
                if (ln.text) pageLinesAll.push(ln.text);
            });

            const pageBounds = detectColumnBoundsFromLines(lines, vp.width);
            if (pageBounds) {
                activeBounds = pageBounds;
            } else if (activeBounds && p > 1) {
                // Trang 2+ không lặp lại dòng tiêu đề bảng Word -> dùng lại biên cột từ trang 1 từ đỉnh trang!
                activeBounds = Object.assign({}, activeBounds, { headerBottomY: vp.height - 15 });
            }

            if (activeBounds) {
                const resPage = parsePageWithColumns(items, activeBounds, getDefaultWorkingYear(), carryDate);
                carryDate = resPage.lastDate || carryDate;
                Array.prototype.push.apply(columnSessions, resPage.sessions);
            }
        }

        const rawText = pageLinesAll.join('\n');
        const meta = extractMetadata(pageLinesAll, file.name);
        const looksGarbled = detectGarbledText(rawText);

        // Chỉnh lại năm cho các buổi đã bóc theo năm chính xác trong phần đầu tài liệu
        let finalSessions = columnSessions;
        let method = 'pdf_columns';
        if (!finalSessions.length) {
            finalSessions = parseLinesFallback(pageLinesAll, meta.yearGuess);
            method = 'pdf_lines';
        } else if (meta.yearGuess && meta.yearGuess !== getDefaultWorkingYear()) {
            // Re-run nhẹ với đúng năm trong header nếu khác năm mặc định trên Banner
            const reCol = [];
            let reBounds = null;
            let reCarry = '';
            for (let p = 1; p <= doc.numPages; p++) {
                const page = await doc.getPage(p);
                const vp = page.getViewport({ scale: 1 });
                const content = await page.getTextContent({ includeMarkedContent: false });
                const items = [];
                content.items.forEach(function (it) {
                    if (!it || typeof it.str !== 'string' || !it.str.trim()) return;
                    items.push({ x: it.transform[4], y: it.transform[5], w: Math.abs(it.width || 0), h: Math.abs(it.height || it.transform[3] || 10), str: normNFC(it.str) });
                });
                const lines = groupItemsIntoLines(items);
                const pb = detectColumnBoundsFromLines(lines, vp.width);
                if (pb) reBounds = pb;
                else if (reBounds && p > 1) reBounds = Object.assign({}, reBounds, { headerBottomY: vp.height - 15 });
                if (reBounds) {
                    const rp = parsePageWithColumns(items, reBounds, meta.yearGuess, reCarry);
                    reCarry = rp.lastDate || reCarry;
                    Array.prototype.push.apply(reCol, rp.sessions);
                }
            }
            if (reCol.length) finalSessions = reCol;
        }

        return {
            method: method,
            meta: meta,
            pages: doc.numPages,
            rawChars: totalRawChars,
            rawText: rawText,
            looksGarbled: looksGarbled,
            sessions: finalSessions
        };
    }

    /**
     * Khử nhẹ mực dấu đỏ trước khi đưa vào OCR (giúp chữ đen sắc nét hơn hẳn)
     */
    function preprocessCanvasForOcr(canvas) {
        const ctx = canvas.getContext('2d');
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            // Kênh đỏ được đẩy sáng để mờ dấu đỏ đè lên chữ đen
            const gray = Math.min(255, Math.round(r * 0.56 + g * 0.34 + b * 0.10));
            const boosted = gray > 195 ? 255 : (gray < 110 ? Math.max(0, gray - 35) : gray);
            d[i] = boosted; d[i + 1] = boosted; d[i + 2] = boosted;
        }
        ctx.putImageData(img, 0, 0);
    }

    async function runOcrOnCurrentFile() {
        if (!piState.lastFile || piState.ocrRunning) return;
        piState.ocrRunning = true;
        updateStatusBox('is-warn',
            '<strong>⏳ Đang tải bộ nhận diện chữ tiếng Việt (OCR)...</strong> Lần đầu tải mô hình mất ~5–10 giây, vui lòng giữ mở cửa sổ này.' +
            '<div class="pi-progress-track"><div class="pi-progress-fill" id="pi-ocr-fill" style="width:8%;"></div></div>' +
            '<div id="pi-ocr-step" style="font-size:11px; margin-top:4px;">Đang khởi tạo Tesseract...</div>'
        );

        let worker = null;
        try {
            const Tesseract = await loadTesseract();
            const setProg = function (pct, lbl) {
                const fill = document.getElementById('pi-ocr-fill');
                const st = document.getElementById('pi-ocr-step');
                if (fill) fill.style.width = Math.max(5, Math.min(100, pct)) + '%';
                if (st) st.textContent = lbl;
            };

            worker = await Tesseract.createWorker('vie', 1, {
                logger: function (m) {
                    if (m && m.status && typeof m.progress === 'number') {
                        setProg(Math.round(m.progress * 100), m.status + ' (' + Math.round(m.progress * 100) + '%)');
                    }
                }
            });

            const collectedTexts = [];
            if (piState.lastFileType === 'image') {
                setProg(20, 'Đang đọc ảnh chụp lịch...');
                const imgUrl = URL.createObjectURL(piState.lastFile);
                try {
                    const imgEl = new Image();
                    await new Promise(function (resolve, reject) {
                        imgEl.onload = resolve;
                        imgEl.onerror = reject;
                        imgEl.src = imgUrl;
                    });
                    const cv = document.createElement('canvas');
                    const maxW = 2000;
                    const sc = imgEl.width > maxW ? (maxW / imgEl.width) : 1;
                    cv.width = Math.round(imgEl.width * sc);
                    cv.height = Math.round(imgEl.height * sc);
                    cv.getContext('2d').drawImage(imgEl, 0, 0, cv.width, cv.height);
                    preprocessCanvasForOcr(cv);
                    const out = await worker.recognize(cv);
                    if (out && out.data && out.data.text) collectedTexts.push(normNFC(out.data.text));
                } finally {
                    URL.revokeObjectURL(imgUrl);
                }
            } else {
                const pdfjs = await loadPdfJs();
                const arrBuf = await piState.lastFile.arrayBuffer();
                const doc = await pdfjs.getDocument({ data: arrBuf, cMapUrl: PDFJS_CMAP, cMapPacked: true }).promise;
                const maxPages = Math.min(doc.numPages, 6);
                for (let p = 1; p <= maxPages; p++) {
                    setProg(Math.round(((p - 1) / maxPages) * 100), 'Đang quét OCR trang ' + p + '/' + maxPages + '...');
                    const page = await doc.getPage(p);
                    const vp = page.getViewport({ scale: 2.0 });
                    const cv = document.createElement('canvas');
                    cv.width = Math.ceil(vp.width);
                    cv.height = Math.ceil(vp.height);
                    await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
                    preprocessCanvasForOcr(cv);
                    const out = await worker.recognize(cv);
                    if (out && out.data && out.data.text) collectedTexts.push(normNFC(out.data.text));
                }
            }

            const fullRaw = collectedTexts.join('\n');
            const lines = fullRaw.split(/\r?\n/).map(cleanSpaces).filter(Boolean);
            const meta = extractMetadata(lines, piState.lastFile.name);
            const parsed = parseLinesFallback(lines, meta.yearGuess);

            piState.rawText = fullRaw;
            piState.yearGuess = meta.yearGuess;
            piState.allParsed = parsed;
            piState.showRawBox = true;

            applyMetadataToInputs(meta);
            updateRawTextarea();
            applyCoreFilter();

            if (parsed.length) {
                updateStatusBox('is-ok',
                    '<strong>✅ Quét OCR hoàn tất!</strong> Đã nhận diện được <strong>' + parsed.length + ' buổi giảng</strong> từ ' + collectedTexts.length + ' trang. ' +
                    'Thầy vui lòng rà nhanh chính tả &amp; ngày tháng ở bảng dưới trước khi Lưu!'
                );
            } else {
                updateStatusBox('is-warn',
                    '<strong>⚠️ OCR đã đọc được chữ (' + lines.length + ' dòng)</strong> nhưng bảng hơi lệch nên chưa tự tách buổi. ' +
                    'Thầy mở khung <strong>Văn bản thô</strong> bên dưới để chỉnh nhẹ 1–2 chỗ hoặc copy sang thẻ <strong>C. Dán bảng nhanh</strong>.'
                );
            }
        } catch (err) {
            console.error('[addon-pdf-import.js] Lỗi OCR:', err);
            updateStatusBox('is-err',
                '<strong>⚠️ Không chạy được OCR trên thiết bị này:</strong> ' + esc(err && err.message ? err.message : 'Lỗi kết nối thư viện.') +
                ' Thầy dùng thẻ <strong>C. Dán bảng nhanh</strong> hoặc chuyển PDF về tệp Word <strong>.docx</strong> để nạp nhé!'
            );
        } finally {
            piState.ocrRunning = false;
            if (worker && typeof worker.terminate === 'function') {
                try { await worker.terminate(); } catch (e) {}
            }
        }
    }

    // =========================================================================
    // 9. GIAO DIỆN HỘP THOẠI & XỬ LÝ SỰ KIỆN
    // =========================================================================
    function applyMetadataToInputs(meta) {
        if (!meta) return;
        const setIfEmpty = function (id, val) {
            if (!val) return;
            const el = document.getElementById(id);
            if (el && !String(el.value || '').trim()) el.value = val;
        };
        setIfEmpty('pi-class', meta.className);
        setIfEmpty('pi-issuer', meta.issuerUnit);
        setIfEmpty('pi-hp-title', meta.hpTitle);
        setIfEmpty('pi-room', meta.room);

        if (meta.campus) {
            const cEl = document.getElementById('pi-campus');
            if (cEl) cEl.value = meta.campus;
        }
        if (meta.hpCode) {
            const hEl = document.getElementById('pi-hp-code');
            if (hEl && ['B.I', 'B.II', 'C.I', 'C.III', 'E.I'].indexOf(meta.hpCode) >= 0) {
                hEl.value = meta.hpCode;
            }
        }
    }

    function updateStatusBox(cls, html) {
        const el = document.getElementById('pi-status-box');
        if (!el) return;
        el.className = 'pi-status-box show ' + (cls || '');
        el.innerHTML = html;
    }

    function updateRawTextarea() {
        const wrap = document.getElementById('pi-raw-wrap');
        const ta = document.getElementById('pi-raw-text');
        if (ta) ta.value = piState.rawText || '';
        if (wrap) wrap.style.display = (piState.showRawBox || (piState.rawText && !piState.allParsed.length)) ? 'block' : 'none';
    }

    function applyCoreFilter() {
        const onlyCore = !!((document.getElementById('pi-only-core') || {}).checked);
        const coreList = getCoreLecturers();
        const isCoreName = function (name) {
            const cn = extractCorePersonName(name);
            if (!cn) return false;
            return coreList.some(function (l) { return extractCorePersonName(l.name) === cn; });
        };
        piState.staging = onlyCore
            ? piState.allParsed.filter(function (s) { return isCoreName(s.lecturer); })
            : piState.allParsed.slice();
        renderStagingTable();
    }

    function renderStagingTable() {
        const body = document.getElementById('pi-staging-body');
        const sumEl = document.getElementById('pi-staging-summary');
        const cntEl = document.getElementById('pi-staging-count');
        if (cntEl) cntEl.textContent = String(piState.staging.length);

        const coreList = getCoreLecturers();
        let totalHrs = 0, coreCnt = 0, missingGvCnt = 0;
        piState.staging.forEach(function (s) {
            totalHrs += Number(s.hours) || 0;
            const cn = extractCorePersonName(s.lecturer);
            if (cn && coreList.some(function (l) { return extractCorePersonName(l.name) === cn; })) coreCnt++;
            if (!s.lecturer) missingGvCnt++;
        });
        if (sumEl) {
            sumEl.innerHTML =
                '<strong>Tổng: ' + piState.staging.length + ' buổi</strong> · ' + totalHrs + ' tiết · ' +
                '<span style="color:#166534;">' + coreCnt + ' buổi GV cơ hữu</span>' +
                (missingGvCnt ? ' · <span style="color:#92400E;">' + missingGvCnt + ' buổi trống tên GV</span>' : '');
        }
        if (!body) return;

        if (!piState.staging.length) {
            body.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:14px; color:#64748B;">Chưa có buổi giảng nào. Hãy tải tệp <strong>PDF / Word (.docx) / Ảnh</strong>, rã cụm, dán bảng hoặc bấm <strong>+ Thêm dòng trống</strong>.</td></tr>';
            return;
        }

        body.innerHTML = piState.staging.map(function (s, idx) {
            const cn = extractCorePersonName(s.lecturer);
            const isCore = !!(cn && coreList.some(function (l) { return extractCorePersonName(l.name) === cn; }));
            const rowCls = !s.content ? 'pi-row-err' : (!s.lecturer ? 'pi-row-warn' : '');
            const tag = isCore
                ? '<span class="pi-tag-match is-core">Cơ hữu</span>'
                : (s.lecturer ? '<span class="pi-tag-match is-guest">Mời/Khác</span>' : '<span class="pi-tag-match is-empty">Chưa rõ GV</span>');
            return (
                '<tr class="' + rowCls + '">' +
                    '<td><input type="date" class="input" style="padding:3px 4px; font-size:11.5px;" value="' + esc(s.date || '') + '" onchange="piUpdateRow(' + idx + ',\'date\',this.value)"></td>' +
                    '<td><select class="select" style="padding:3px 4px; font-size:11.5px;" onchange="piUpdateRow(' + idx + ',\'session\',this.value)">' +
                        '<option value="S"' + (s.session !== 'C' ? ' selected' : '') + '>Sáng</option>' +
                        '<option value="C"' + (s.session === 'C' ? ' selected' : '') + '>Chiều</option>' +
                    '</select></td>' +
                    '<td><input type="text" class="input" style="padding:3px 5px; font-size:11.5px;" value="' + esc(s.content || '') + '" onchange="piUpdateRow(' + idx + ',\'content\',this.value)"></td>' +
                    '<td><input type="number" min="0" class="input" style="padding:3px 4px; font-size:11.5px; width:54px;" value="' + (s.hours !== undefined ? s.hours : 4) + '" onchange="piUpdateRow(' + idx + ',\'hours\',this.value)"></td>' +
                    '<td><input type="text" list="pi-gv-datalist" class="input" style="padding:3px 5px; font-size:11.5px;" value="' + esc(s.lecturer || '') + '" onchange="piUpdateRow(' + idx + ',\'lecturer\',this.value)">' + tag + '</td>' +
                    '<td style="text-align:center;"><button type="button" class="btn-icon" onclick="piRemoveRow(' + idx + ')">🗑️</button></td>' +
                '</tr>'
            );
        }).join('');
    }

    async function handleSelectedFile(file) {
        if (!file) return;
        const nameLow = String(file.name || '').toLowerCase();
        const typeLow = String(file.type || '').toLowerCase();
        piState.lastFile = file;
        piState.allParsed = [];
        piState.rawText = '';
        piState.showRawBox = false;

        if (nameLow.endsWith('.docx') || typeLow.indexOf('wordprocessingml') >= 0) {
            piState.lastFileType = 'docx';
            updateStatusBox('is-warn', '⏳ Đang đọc trực tiếp bảng Word (<strong>' + esc(file.name) + '</strong>)...');
            try {
                const res = await extractFromDocxFile(file);
                piState.yearGuess = res.meta.yearGuess;
                piState.rawText = res.rawText;
                piState.lastPages = res.pages;
                piState.lastRawChars = res.rawChars;
                piState.allParsed = res.sessions;
                applyMetadataToInputs(res.meta);
                updateRawTextarea();
                applyCoreFilter();

                if (res.sessions.length) {
                    updateStatusBox('is-ok',
                        '<strong>✅ Đã đọc chuẩn xác tệp Word (.docx): ' + res.sessions.length + ' buổi giảng!</strong> ' +
                        '(Giải mã nguyên vẹn ô gộp Ngày &amp; Giảng viên). Vui lòng rà nhanh bảng dưới rồi bấm <strong>Lưu &amp; Tích hợp</strong>.'
                    );
                } else {
                    piState.showRawBox = true;
                    updateRawTextarea();
                    updateStatusBox('is-warn',
                        '<strong>⚠️ Đã đọc được ' + res.rawChars + ' ký tự từ tệp Word</strong> nhưng chưa khớp cấu trúc bảng 5 cột. ' +
                        'Thầy xem <strong>Văn bản thô</strong> bên dưới hoặc dùng thẻ <strong>C. Dán bảng nhanh</strong>.'
                    );
                }
            } catch (err) {
                console.warn('[addon-pdf-import.js] Lỗi đọc .docx:', err);
                updateStatusBox('is-err', '⚠️ Không đọc được tệp Word: ' + esc(err && err.message ? err.message : 'Tệp lỗi.'));
            }
            return;
        }

        if (typeLow.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(nameLow)) {
            piState.lastFileType = 'image';
            updateStatusBox('is-warn',
                '<strong>📷 Đã chọn ảnh chụp lịch:</strong> ' + esc(file.name) +
                '<div class="pi-ocr-bar"><button type="button" class="btn btn-sm btn-primary" onclick="piRunOcr()">🔍 Bắt đầu quét OCR tiếng Việt</button></div>'
            );
            return;
        }

        // Mặc định: PDF
        piState.lastFileType = 'pdf';
        updateStatusBox('is-warn', '⏳ Đang quét cấu trúc bảng &amp; ô gộp từ tệp PDF (<strong>' + esc(file.name) + '</strong>)...');
        try {
            const res = await extractFromPdfFile(file);
            piState.yearGuess = res.meta.yearGuess;
            piState.rawText = res.rawText;
            piState.lastPages = res.pages;
            piState.lastRawChars = res.rawChars;
            piState.allParsed = res.sessions;
            applyMetadataToInputs(res.meta);
            updateRawTextarea();
            applyCoreFilter();

            const ocrBtn = '<button type="button" class="btn btn-sm btn-primary" onclick="piRunOcr()">🔍 Quét OCR tiếng Việt (' + res.pages + ' trang)</button>';
            const rawBtn = '<button type="button" class="btn btn-sm" onclick="piToggleRawBox()">📋 Xem/sửa văn bản thô</button>';

            if (res.sessions.length && !res.looksGarbled) {
                const modeLabel = res.method === 'pdf_columns' ? 'Cột bảng (xử lý ô gộp)' : 'Dòng văn bản';
                updateStatusBox('is-ok',
                    '<strong>✅ Đã quét được ' + res.sessions.length + ' buổi giảng</strong> từ ' + res.pages + ' trang PDF (' + modeLabel + ' • ' + res.rawChars + ' ký tự). ' +
                    'Thầy rà nhanh bảng dưới — đặc biệt các dòng màu vàng.' +
                    '<div class="pi-ocr-bar">' + rawBtn + '<button type="button" class="btn btn-sm" onclick="piRunOcr()">Thử quét lại bằng OCR</button></div>'
                );
            } else if (res.rawChars < 25) {
                // THẬT SỰ không có lớp chữ (scan / in ra ảnh)
                updateStatusBox('is-err',
                    '<strong>⚠️ Tệp PDF này thật sự không có lớp chữ</strong> (' + res.rawChars + ' ký tự trên ' + res.pages + ' trang — thường gặp khi Word xuất qua máy in ảo thành ảnh hoặc bản scan). ' +
                    'Thầy chọn 1 trong 3 cách nhanh:<br>' +
                    '• Bấm <strong>Quét OCR tiếng Việt</strong> ngay bên dưới; hoặc<br>' +
                    '• Chọn thẳng tệp <strong>Word gốc (.docx)</strong> (chính xác 100%); hoặc<br>' +
                    '• Mở thẻ <strong>C. Dán bảng nhanh</strong>.' +
                    '<div class="pi-ocr-bar">' + ocrBtn + '</div>'
                );
            } else if (res.looksGarbled) {
                // CÓ lớp chữ nhưng bị lỗi font mã hóa (TCVN3/CID không có ToUnicode)
                piState.showRawBox = true;
                updateRawTextarea();
                updateStatusBox('is-warn',
                    '<strong>⚠️ Tệp PDF có lớp chữ nhưng bị lỗi bảng mã font</strong> (Word xuất bằng font cũ hoặc thiếu ToUnicode nên chữ bị vỡ). ' +
                    'Thầy bấm <strong>Quét OCR tiếng Việt</strong> (đọc trực tiếp hình ảnh trang) hoặc tải tệp <strong>Word (.docx)</strong> gốc lên là chuẩn 100%!' +
                    '<div class="pi-ocr-bar">' + ocrBtn + rawBtn + '</div>'
                );
            } else {
                // CÓ chữ tiếng Việt bình thường nhưng khác bố cục bảng -> KHÔNG báo nhầm là bản scan!
                piState.showRawBox = true;
                updateRawTextarea();
                updateStatusBox('is-warn',
                    '<strong>ℹ️ Tệp PDF CÓ lớp chữ đầy đủ (' + res.rawChars + ' ký tự / ' + res.pages + ' trang)</strong> nhưng bố cục bảng chưa khớp bộ tách tự động. ' +
                    'Thầy kiểm tra khung <strong>Văn bản thô</strong> bên dưới (có thể copy/chỉnh nhẹ rồi bấm <em>Phân tích lại</em>), ' +
                    'thử <strong>tải tệp Word (.docx)</strong> hoặc bấm <strong>Quét OCR</strong>.' +
                    '<div class="pi-ocr-bar">' + ocrBtn + rawBtn + '</div>'
                );
            }
        } catch (err) {
            console.error('[addon-pdf-import.js] Lỗi đọc PDF:', err);
            updateStatusBox('is-err',
                '<strong>⚠️ Lỗi đọc PDF:</strong> ' + esc(err && err.message ? err.message : 'Không đọc được tệp.') +
                '<div class="pi-ocr-bar"><button type="button" class="btn btn-sm btn-primary" onclick="piRunOcr()">🔍 Thử quét bằng OCR</button></div>'
            );
        }
    }

    function piOpenModal() {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        if (!canUseImporter()) {
            toast('Chức năng "Nhập lịch có sẵn - PDF" chỉ dành cho Trưởng Khoa, Kỹ thuật (GV13) và GV được phân quyền.');
            return;
        }
        ensureStyles();
        piState.mode = 'pdf';
        piState.allParsed = [];
        piState.staging = [];
        piState.rawText = '';
        piState.lastFile = null;
        piState.showRawBox = false;
        piState.yearGuess = getDefaultWorkingYear();

        const box = document.querySelector('#app-modal .modal-box');
        if (box) box.classList.add('lg-modal-wide');

        const coreList = getCoreLecturers();
        const guestList = getGuestLecturers();

        APP.openModal(PDF_BTN_TEXT + ' (Hỗ trợ PDF, Word .docx & OCR)',
            '<div style="background:#FAF5FF; border:1px solid #D8B4FE; color:#5B21B6; border-radius:8px; padding:8px 11px; font-size:12px; margin-bottom:10px;">' +
                '<strong>Đã nâng cấp:</strong> Tự giải mã ô gộp Ngày &amp; Giảng viên từ PDF xuất từ Word, đọc trực tiếp tệp <strong>Word (.docx)</strong> chính xác 100% và tích hợp <strong>OCR tiếng Việt</strong> cho bản scan/font lỗi.' +
            '</div>' +

            '<datalist id="pi-gv-datalist">' +
                coreList.map(function (l) { return '<option value="' + esc(formatDisplayLecturer(l)) + '"></option>'; }).join('') +
                guestList.map(function (g) { return '<option value="' + esc(g.name) + '"></option>'; }).join('') +
            '</datalist>' +

            '<div class="form-grid" style="margin-bottom:10px;">' +
                '<div class="field"><label>Tên lớp <span style="color:#DC2626;">*</span></label><input type="text" class="input" id="pi-class" placeholder="VD: TCLLCT K6A (CS2)"></div>' +
                '<div class="field"><label>Cơ sở đào tạo</label><select class="select" id="pi-campus"><option value="TBH">112 Tăng Bạt Hổ</option><option value="LTT">58 Lê Thánh Tôn</option></select></div>' +
                '<div class="field"><label>Mã học phần hiển thị ngắn</label><select class="select" id="pi-hp-code"><option value="AUTO">Tự nhận diện (VD: B.II)</option><option value="B.I">B.I</option><option value="B.II">B.II</option><option value="C.I">C.I</option><option value="C.III">C.III</option><option value="E.I">E.I</option><option value="PDF">PDF</option></select></div>' +
                '<div class="field"><label>Đơn vị soạn / ban hành</label><input type="text" class="input" id="pi-issuer" placeholder="VD: Phòng QLĐT&amp;NCKH"></div>' +
                '<div class="field"><label>Tên học phần / Môn học</label><input type="text" class="input" id="pi-hp-title" placeholder="VD: Học phần B.II: Đường lối của Đảng"></div>' +
                '<div class="field"><label>Phòng học / Giảng đường</label><input type="text" class="input" id="pi-room" placeholder="VD: Giảng đường 1B"></div>' +
                '<div class="field field-full"><label>Link Google Drive bản PDF gốc (tùy chọn)</label><input type="url" class="input" id="pi-pdf-url" placeholder="https://drive.google.com/file/d/..."></div>' +
            '</div>' +

            '<div class="pi-mode-tabs">' +
                '<button type="button" class="box-btn active" id="pi-tab-pdf" onclick="piSwitchMode(\'pdf\')">A. Quét PDF / Word / Ảnh</button>' +
                '<button type="button" class="box-btn" id="pi-tab-cluster" onclick="piSwitchMode(\'cluster\')">B. Rã cụm 4/8/12/16 tiết</button>' +
                '<button type="button" class="box-btn" id="pi-tab-paste" onclick="piSwitchMode(\'paste\')">C. Dán bảng nhanh</button>' +
            '</div>' +

            '<div id="pi-pane-pdf">' +
                '<div class="pi-drop-zone" id="pi-drop-zone">' +
                    '<label class="btn btn-primary" style="cursor:pointer;">' +
                        '📂 Chọn tệp PDF / Word (.docx) / Ảnh' +
                        '<input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,application/pdf,image/*" style="display:none;" onchange="piOnFileInput(event)">' +
                    '</label>' +
                    '<div style="font-size:11.5px; color:#475569; margin-top:6px;">' +
                        'Kéo thả tệp vào đây. Khuyên dùng tệp <strong>Word gốc (.docx)</strong> nếu có để tách bảng &amp; ô gộp chuẩn tuyệt đối!' +
                    '</div>' +
                    '<div class="pi-status-box" id="pi-status-box"></div>' +
                '</div>' +

                '<div class="pi-raw-box" id="pi-raw-wrap" style="display:none;">' +
                    '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px; flex-wrap:wrap;">' +
                        '<strong style="font-size:11.8px; color:#0F172A;">Văn bản thô đã trích xuất (có thể chỉnh sửa nhẹ rồi Phân tích lại):</strong>' +
                        '<div class="toolbar">' +
                            '<button type="button" class="btn btn-sm btn-blue" onclick="piReparseFromRaw()">↻ Phân tích lại</button>' +
                            '<button type="button" class="btn btn-sm" onclick="piToggleRawBox()">Ẩn</button>' +
                        '</div>' +
                    '</div>' +
                    '<textarea class="textarea" id="pi-raw-text" rows="5" style="font-family:monospace; font-size:11.5px;"></textarea>' +
                '</div>' +

                '<label style="display:inline-flex; align-items:center; gap:6px; font-size:12px; margin-bottom:8px; cursor:pointer; font-weight:700;">' +
                    '<input type="checkbox" id="pi-only-core" onchange="piApplyCoreFilter()"> Chỉ giữ lại các buổi của 13 GV cơ hữu Khoa XDĐ' +
                '</label>' +
            '</div>' +

            '<div id="pi-pane-cluster" style="display:none; background:#F8FAFC; border:1px solid #CBD5E1; border-radius:8px; padding:10px; margin-bottom:10px;">' +
                '<div class="form-grid" style="margin-bottom:8px;">' +
                    '<div class="field"><label>Ngày bắt đầu</label><input type="date" class="input" id="pi-cl-date" value="' + esc(todayISO()) + '"></div>' +
                    '<div class="field"><label>Buổi đầu</label><select class="select" id="pi-cl-sess"><option value="S">Sáng</option><option value="C">Chiều</option></select></div>' +
                    '<div class="field field-full"><label>Tên bài giảng</label><input type="text" class="input" id="pi-cl-title" placeholder="VD: Bài 1: ..."></div>' +
                    '<div class="field"><label>Tổng số tiết cụm</label><select class="select" id="pi-cl-hours"><option value="4">4 tiết (1 buổi)</option><option value="8" selected>8 tiết (2 buổi)</option><option value="12">12 tiết (3 buổi)</option><option value="16">16 tiết (4 buổi)</option></select></div>' +
                    '<div class="field"><label>Giảng viên</label><select class="select" id="pi-cl-gv">' + coreList.map(function (l) { return '<option value="' + esc(l.name) + '">' + esc(formatDisplayLecturer(l)) + '</option>'; }).join('') + '</select></div>' +
                '</div>' +
                '<button type="button" class="btn btn-sm btn-primary" onclick="piAddCluster()">+ Rã cụm &amp; thêm vào bảng dưới</button>' +
            '</div>' +

            '<div id="pi-pane-paste" style="display:none; margin-bottom:10px;">' +
                '<textarea class="textarea" id="pi-paste-text" rows="5" placeholder="Dán từ Excel/Word — mỗi dòng: Ngày (dd/mm/yyyy) | Sáng/Chiều | Tên bài | Số tiết | Giảng viên"></textarea>' +
                '<div style="margin-top:6px; text-align:right;">' +
                    '<button type="button" class="btn btn-sm btn-blue" onclick="piParsePaste()">Phân tích &amp; nạp vào bảng dưới</button>' +
                '</div>' +
            '</div>' +

            '<div class="pi-summary-bar">' +
                '<span id="pi-staging-summary">Tổng: <strong>0 buổi</strong></span>' +
                '<div class="toolbar">' +
                    '<button type="button" class="btn btn-sm" onclick="piAddBlankRow()">+ Thêm dòng trống</button>' +
                    '<button type="button" class="btn btn-sm" onclick="piClearAll()">🗑️ Xóa hết</button>' +
                '</div>' +
            '</div>' +
            '<div class="pi-staging-wrap">' +
                '<table class="data-table">' +
                    '<thead><tr>' +
                        '<th style="width:126px;">Ngày</th>' +
                        '<th style="width:76px;">Buổi</th>' +
                        '<th>Tên bài giảng</th>' +
                        '<th style="width:60px;">Tiết</th>' +
                        '<th style="width:168px;">Giảng viên (<span id="pi-staging-count">0</span>)</th>' +
                        '<th style="width:36px;"></th>' +
                    '</tr></thead>' +
                    '<tbody id="pi-staging-body"></tbody>' +
                '</table>' +
            '</div>' +

            '<button type="button" class="btn btn-primary" style="width:100%; padding:9px;" onclick="piSaveSchedule()">✅ Lưu &amp; Tích hợp Lịch có sẵn - PDF vào hệ thống</button>'
        );

        // Hỗ trợ kéo thả tệp trực tiếp vào vùng drop-zone
        const dz = document.getElementById('pi-drop-zone');
        if (dz) {
            dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('is-dragover'); });
            dz.addEventListener('dragleave', function () { dz.classList.remove('is-dragover'); });
            dz.addEventListener('drop', function (e) {
                e.preventDefault();
                dz.classList.remove('is-dragover');
                const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
                if (f) handleSelectedFile(f);
            });
        }

        renderStagingTable();
    }

    function piSwitchMode(m) {
        piState.mode = m;
        ['pdf', 'cluster', 'paste'].forEach(function (k) {
            const tb = document.getElementById('pi-tab-' + k);
            const pn = document.getElementById('pi-pane-' + k);
            if (tb) tb.classList.toggle('active', k === m);
            if (pn) pn.style.display = (k === m) ? 'block' : 'none';
        });
    }

    function piOnFileInput(ev) {
        const f = ev && ev.target && ev.target.files && ev.target.files[0];
        if (f) handleSelectedFile(f);
    }

    function piToggleRawBox() {
        piState.showRawBox = !piState.showRawBox;
        updateRawTextarea();
    }

    function piReparseFromRaw() {
        const ta = document.getElementById('pi-raw-text');
        const txt = normNFC(ta ? ta.value : '');
        piState.rawText = txt;
        const lines = txt.split(/\r?\n/).map(cleanSpaces).filter(Boolean);
        const meta = extractMetadata(lines, piState.lastFile ? piState.lastFile.name : '');
        piState.allParsed = parseLinesFallback(lines, meta.yearGuess || piState.yearGuess);
        applyMetadataToInputs(meta);
        applyCoreFilter();
        updateStatusBox(piState.allParsed.length ? 'is-ok' : 'is-warn',
            piState.allParsed.length
                ? ('✅ Đã phân tích lại được <strong>' + piState.allParsed.length + ' buổi giảng</strong> từ văn bản thô.')
                : '⚠️ Chưa tách được buổi nào. Thầy có thể thêm dấu <code>|</code> theo dạng <code>11/01/2027 | Sáng | Tên bài | 4 | Tên GV</code> rồi bấm <em>Phân tích lại</em>.'
        );
    }

    function piAddCluster() {
        let d = (document.getElementById('pi-cl-date') || {}).value || todayISO();
        let s = (document.getElementById('pi-cl-sess') || {}).value || 'S';
        const title = cleanSpaces((document.getElementById('pi-cl-title') || {}).value || '');
        const total = Math.max(1, Number((document.getElementById('pi-cl-hours') || {}).value) || 4);
        const gv = (document.getElementById('pi-cl-gv') || {}).value || '';
        if (!title) { toast('Vui lòng nhập Tên bài giảng trước khi rã cụm.'); return; }
        let rem = total, first = true;
        while (rem > 0) {
            const h = Math.min(4, rem);
            piState.allParsed.push({ date: d, session: s, content: first ? title : 'Tiếp theo', hours: h, lecturer: gv });
            rem -= h; first = false;
            const nx = nextSlot(d, s, true); d = nx.date; s = nx.session;
        }
        applyCoreFilter();
        toast('Đã rã cụm ' + total + ' tiết vào bảng xem trước!');
    }

    function piParsePaste() {
        const raw = normNFC((document.getElementById('pi-paste-text') || {}).value || '').trim();
        if (!raw) { toast('Vui lòng dán ít nhất 1 dòng lịch.'); return; }
        const lines = raw.split(/\r?\n/).map(cleanSpaces).filter(Boolean);
        const meta = extractMetadata(lines, '');
        const added = parseLinesFallback(lines, meta.yearGuess || piState.yearGuess);
        if (!added.length) {
            toast('Chưa tách được dòng hợp lệ. Hãy kiểm tra thứ tự: Ngày | Sáng/Chiều | Tên bài | Số tiết | Giảng viên.');
            return;
        }
        piState.allParsed = piState.allParsed.concat(added);
        applyCoreFilter();
        toast('Đã nạp ' + added.length + ' buổi giảng từ bảng dán!');
    }

    function piAddBlankRow() {
        const last = piState.staging[piState.staging.length - 1];
        const nx = last ? nextSlot(last.date, last.session, true) : { date: todayISO(), session: 'S' };
        const row = { date: nx.date, session: nx.session, content: '', hours: 4, lecturer: '' };
        piState.allParsed.push(row);
        piState.staging.push(row);
        renderStagingTable();
    }

    function piClearAll() {
        piState.allParsed = [];
        piState.staging = [];
        renderStagingTable();
    }

    function piUpdateRow(idx, field, val) {
        const r = piState.staging[idx];
        if (!r) return;
        r[field] = field === 'hours' ? (Number(val) || 0) : cleanSpaces(val);
        if (field === 'lecturer' || field === 'content') renderStagingTable();
    }

    function piRemoveRow(idx) {
        const target = piState.staging[idx];
        piState.staging.splice(idx, 1);
        const pos = piState.allParsed.indexOf(target);
        if (pos >= 0) piState.allParsed.splice(pos, 1);
        renderStagingTable();
    }

    function piSaveSchedule() {
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function') return;
        if (!canUseImporter()) { toast('Bạn không có quyền nhập lịch có sẵn.'); return; }
        const st = APP.getState();
        const curU = APP.getCurrentUser();

        const className = cleanSpaces((document.getElementById('pi-class') || {}).value || '');
        if (!className) { toast('Vui lòng nhập Tên lớp của lịch ban hành!'); return; }
        if (!piState.staging.length) { toast('Danh sách buổi giảng đang trống!'); return; }

        const campus = (document.getElementById('pi-campus') || {}).value || 'TBH';
        const chosenHpCode = (document.getElementById('pi-hp-code') || {}).value || 'AUTO';
        const issuerUnit = cleanSpaces((document.getElementById('pi-issuer') || {}).value || '') || 'Trường ban hành';
        const customHpTitle = cleanSpaces((document.getElementById('pi-hp-title') || {}).value || '') || PDF_SHORT_LABEL;
        const room = cleanSpaces((document.getElementById('pi-room') || {}).value || '');
        const sourcePdfUrl = cleanSpaces((document.getElementById('pi-pdf-url') || {}).value || '');
        const nowIso = new Date().toISOString();

        const coreList = getCoreLecturers();
        const cleanedSessions = piState.staging.map(function (s) {
            const cn = extractCorePersonName(s.lecturer);
            const gvObj = cn ? coreList.find(function (l) { return extractCorePersonName(l.name) === cn; }) : null;
            return {
                date: s.date || todayISO(),
                session: s.session === 'C' ? 'C' : 'S',
                content: s.content || 'Bài giảng',
                hours: Number(s.hours) || 0,
                lecturer: gvObj ? gvObj.name : (s.lecturer || ''),
                isGuest: !gvObj && !!(s.lecturer && !/tự nghiên cứu|phòng qlđt|ban coi thi/i.test(s.lecturer))
            };
        });

        const dates = cleanedSessions.map(function (x) { return x.date; }).filter(Boolean).sort();
        const sc = {
            id: 'SC_PDF_' + Date.now(),
            className: className,
            hp: 'CT_CU',
            customHpCode: chosenHpCode !== 'AUTO' ? chosenHpCode : '',
            isExternalSchedule: true,
            issuerUnit: issuerUnit,
            customHpTitle: customHpTitle,
            sourcePdfUrl: sourcePdfUrl,
            campus: campus,
            host: 'Trường Chính trị tỉnh Gia Lai',
            address: typeof APP.campusLabel === 'function' ? APP.campusLabel(campus) : campus,
            room: room,
            fromDate: dates[0] || todayISO(),
            toDate: dates[dates.length - 1] || dates[0] || todayISO(),
            cnl: '',
            status: 'Đã duyệt',
            createdBy: curU ? curU.id : '',
            submittedAt: nowIso,
            approvedAt: nowIso,
            sessions: cleanedSessions
        };

        if (!Array.isArray(st.schedules)) st.schedules = [];
        st.schedules.unshift(sc);
        st.activeScheduleId = sc.id;
        APP.saveState();
        APP.closeModal();

        if (typeof window.setSchedViewFromDropdown === 'function') window.setSchedViewFromDropdown('list');
        else if (typeof window.setSchedView === 'function') window.setSchedView('list');
        if (typeof window.renderAll === 'function') window.renderAll();
        if (typeof window.jumpToActiveWeek === 'function') window.jumpToActiveWeek();
        if (typeof APP.renderNotificationsBell === 'function') APP.renderNotificationsBell();

        toast('✅ Đã tích hợp Lịch có sẵn (' + className + ' — ' + cleanedSessions.length + ' buổi) vào hệ thống!');
    }

    // =========================================================================
    // 10. KHỞI TẠO & CHẶN AN TOÀN NÚT #btn-open-ext-pdf (KHÔNG SỬA addon-lichgiang.js)
    // =========================================================================
    function bindInterceptors() {
        // Capture click trên nút "Nhập lịch có sẵn - PDF" để mở thẳng trình quét mới
        if (!window.__piBtnCaptured) {
            document.addEventListener('click', function (ev) {
                const btn = ev.target && ev.target.closest ? ev.target.closest('#btn-open-ext-pdf') : null;
                if (!btn) return;
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                piOpenModal();
            }, true);
            window.__piBtnCaptured = true;
        }

        window.openExternalPdfModal = piOpenModal;
        window.handleExtPdfUpload = function (ev) {
            piOpenModal();
            piOnFileInput(ev);
        };
    }

    function initPdfImportAddon() {
        if (isInitialized) return;
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 50) setTimeout(initPdfImportAddon, 180);
            else console.warn('[addon-pdf-import.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isInitialized = true;

        ensureStyles();
        bindInterceptors();
        setTimeout(bindInterceptors, 600);

        Object.assign(window, {
            piGetVersion: function () { return VERSION_TAG; },
            piOpenModal: piOpenModal,
            piSwitchMode: piSwitchMode,
            piOnFileInput: piOnFileInput,
            piRunOcr: runOcrOnCurrentFile,
            piToggleRawBox: piToggleRawBox,
            piReparseFromRaw: piReparseFromRaw,
            piApplyCoreFilter: applyCoreFilter,
            piAddCluster: piAddCluster,
            piParsePaste: piParsePaste,
            piAddBlankRow: piAddBlankRow,
            piClearAll: piClearAll,
            piUpdateRow: piUpdateRow,
            piRemoveRow: piRemoveRow,
            piSaveSchedule: piSaveSchedule
        });

        console.info('[addon-pdf-import.js] v' + VERSION_TAG + ' FULL (PDF cột bảng + ô gộp, Word .docx, OCR tiếng Việt) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initPdfImportAddon, 40);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initPdfImportAddon, 70);
            });
        }
    } catch (err) {
        console.error('[addon-pdf-import.js] Lỗi khởi tạo:', err);
    }
})();