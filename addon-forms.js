/**
 * =========================================================================
 * GÓI MỞ RỘNG: SỐ LIỆU CHI TIẾT & BIỂU MẪU A4 CHUẨN (addon-forms.js — v2.6 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản ĐẦY ĐỦ 100% — KHÔNG rút gọn, KHÔNG dùng alert() / confirm().
 *
 * Khắc phục khẩn ở v2.6 FULL:
 *  - Khôi phục nguyên vẹn phần cuối collectFormsDataset(), các hàm tiện ích
 *    (fmtDiffHTML, buildPartyHeaderHTML, buildSignatureFooterHTML,
 *    parseClassInfo, compareClassInfo) và trọn bộ buildGioGiangHTML()
 *    (bị khuyết ở bản v2.5 gây SyntaxError làm ẩn cả 4 mẫu thống kê chuẩn).
 *  - Rà soát sạch cú pháp toàn tệp; giữ nguyên đầy đủ cả 4 biểu mẫu chuẩn:
 *      1. GIỜ GIẢNG (Khổ ngang A4 29,7cm × 21,0cm):
 *           - Toàn Khoa (CHỈ Trưởng khoa GV01 xem): cột lớp động + Khác,
 *             CNL 100%, Quy đổi khác, Tổng quy đổi, Tổng TCLLCT, Nghĩa vụ,
 *             Vượt/thiếu, dòng Σ | TỔNG CỘNG & chân ký đôi.
 *           - Cá nhân: 16 cột, tiêu đề gộp 3 tầng ("NỘI DUNG THỰC HIỆN"),
 *             ô 0 để trống ở dòng lớp & hiện thập phân ở dòng TỔNG CỘNG.
 *      2. NCKH (Khổ dọc A4 — 6 nhóm I–VI / 35 mã chuẩn 2026).
 *      3. NCTT (Khổ dọc A4 — đủ 8 cột, đệm 7 dòng, bảng II 5 dòng đánh giá).
 *      4. DỰ GIỜ & TG (Khổ dọc A4 — chi tiết buổi & bảng tổng hợp định mức).
 *  - Đồng bộ định mức thật dmGD / dmNCKH / dmNCTT / dmDG / dmTG (PTK 80%,
 *    GV NCKH 270h, DG+TG = 5) khớp 100% với addon-dashboard.js v4.6.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '2.6';
    const STYLE_ID = 'addon-forms-css';
    const PRINT_PAGE_STYLE_ID = 'af-dynamic-print-page';
    const COL_WIDTHS_KEY = 'KHOA_XDD_FORM_COL_WIDTHS_V3';
    const ROW_HEIGHTS_KEY = 'KHOA_XDD_FORM_ROW_HEIGHTS_V3';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // 11 cột giờ quy đổi khớp chính xác 1-1 với tiêu đề PDF & addon-quydoi.js (QCCTNB 2026)
    const CONVERT_COLS = [
        { key: 'Ra đề thi', short: 'Ra đề' },
        { key: 'Coi/Giám sát thi', short: 'Coi thi' },
        { key: 'Hướng dẫn NCTT', short: 'HD NCTT' },
        { key: 'Chấm thi', short: 'Chấm thi' },
        { key: 'Chấm Thu hoạch', short: 'Chấm TH' },
        { key: 'Hướng dẫn KL', short: 'HD KL' },
        { key: 'UVHĐ chấm TN', short: 'UV TN' },
        { key: 'Chấm thi TN', short: 'Chấm TN' },
        { key: 'UVHĐ chấm KL', short: 'UV KL' },
        { key: 'Chấm KLTN', short: 'Chấm KL' },
        { key: 'Chủ nhiệm Lớp', short: 'CNL' }
    ];
    const CONVERT_GROUP_SET = new Set(CONVERT_COLS.map(function (c) { return c.key; }));

    // Tỷ lệ khởi tạo cho bảng Kê khai Giờ giảng cá nhân (16 cột = 100.0%)
    const GIOGIANG_PERSONAL_WIDTHS = [
        3.2, 6.5, 11.5, 5.8,
        5.4, 6.6, 6.6, 5.8, 6.5, 6.1, 5.5, 6.1, 5.5, 5.6, 6.5,
        6.8
    ];

    // Bộ danh mục 6 nhóm / 35 mã NCKH chuẩn 2026 (dự phòng khi chưa nạp addon-nckh-nctt.js)
    const NCKH_GROUPS_FALLBACK = [
        { id: 'I',   title: 'I. ĐỀ TÀI KHOA HỌC',                         short: 'I. Đề tài' },
        { id: 'II',  title: 'II. BIÊN SOẠN GIÁO TRÌNH, SÁCH, TÀI LIỆU',   short: 'II. GT/Sách' },
        { id: 'III', title: 'III. CÔNG BỐ BÀI BÁO, THAM LUẬN, KỶ YẾU',    short: 'III. Bài báo' },
        { id: 'IV',  title: 'IV. TỔNG KẾT THỰC TIỄN, BÁO CÁO KIẾN NGHỊ',  short: 'IV. TKTT' },
        { id: 'V',   title: 'V. BÀI VIẾT TRANG THÔNG TIN ĐIỆN TỬ',        short: 'V. Web' },
        { id: 'VI',  title: 'VI. SÁNG KIẾN, MÔ HÌNH',                     short: 'VI. SK/MH' }
    ];
    const NCKH_CATALOG_FALLBACK = [
        { stt: 1,  groupId: 'I',   type: 'Đề tài cấp nhà nước',  task: 'Chủ nhiệm',        code: 'DT_NN_CN',            hours: 600 },
        { stt: 2,  groupId: 'I',   type: 'Đề tài cấp nhà nước',  task: 'Thư ký',           code: 'DT_NN_TK',            hours: 180 },
        { stt: 3,  groupId: 'I',   type: 'Đề tài cấp nhà nước',  task: 'Thành viên chính', code: 'DT_NN_CHINH',         hours: 240 },
        { stt: 4,  groupId: 'I',   type: 'Đề tài cấp nhà nước',  task: 'Thành viên',       code: 'DT_NN_TV',            hours: 180 },
        { stt: 5,  groupId: 'I',   type: 'Đề tài cấp bộ, tỉnh',  task: 'Chủ nhiệm',        code: 'DT_BT_CN',            hours: 500 },
        { stt: 6,  groupId: 'I',   type: 'Đề tài cấp bộ, tỉnh',  task: 'Thư ký',           code: 'DT_BT_TK',            hours: 150 },
        { stt: 7,  groupId: 'I',   type: 'Đề tài cấp bộ, tỉnh',  task: 'Thành viên chính', code: 'DT_BT_CHINH',         hours: 200 },
        { stt: 8,  groupId: 'I',   type: 'Đề tài cấp bộ, tỉnh',  task: 'Thành viên',       code: 'DT_BT_TV',            hours: 150 },
        { stt: 9,  groupId: 'I',   type: 'Đề tài cấp cơ sở',     task: 'Chủ nhiệm',        code: 'DT_CS_CN',            hours: 200 },
        { stt: 10, groupId: 'I',   type: 'Đề tài cấp cơ sở',     task: 'Thư ký',           code: 'DT_CS_TK',            hours: 60 },
        { stt: 11, groupId: 'I',   type: 'Đề tài cấp cơ sở',     task: 'Thành viên chính', code: 'DT_CS_CHINH',         hours: 80 },
        { stt: 12, groupId: 'I',   type: 'Đề tài cấp cơ sở',     task: 'Thành viên',       code: 'DT_CS_TV',            hours: 60 },
        { stt: 13, groupId: 'II',  type: 'Biên soạn tài liệu',   task: 'Tham gia biên soạn giáo trình',      code: 'GTR',     hours: 100 },
        { stt: 14, groupId: 'II',  type: 'Biên soạn tài liệu',   task: 'Chủ biên sách/tài liệu',             code: 'SACH_CB', hours: 300 },
        { stt: 15, groupId: 'II',  type: 'Biên soạn tài liệu',   task: 'Thư ký biên tập sách/tài liệu',      code: 'SACH_TK', hours: 90 },
        { stt: 16, groupId: 'II',  type: 'Biên soạn tài liệu',   task: 'Thành viên biên soạn bài/chuyên đề', code: 'SACH_TV', hours: 80 },
        { stt: 17, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo quốc tế ISI hoặc Scopus',    code: 'QT_ISI',  hours: 300 },
        { stt: 18, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo ISSN / Kỷ yếu QG được HĐCDGSNN tính 1,0 điểm', code: 'TC_1DIEM', altCodes: ['TC_IDIEM'], hours: 100 },
        { stt: 19, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo ISSN được HĐCDGSNN tính dưới 1,0 điểm',        code: 'TC_DUOI1', hours: 90 },
        { stt: 20, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo ISSN dưới 1,0 điểm đăng tạp chí điện tử (150%)', code: 'TC_DT_DUOI1', hours: 135 },
        { stt: 21, groupId: 'III', type: 'Công bố khoa học',     task: 'Bản tin Thông tin công tác trường chính trị',          code: 'BT_VTCT', hours: 90 },
        { stt: 22, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo ISSN không được HĐCDGSNN tính điểm',           code: 'TC_KHONGDIEM', hours: 60 },
        { stt: 23, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo khoa học công bố trên báo Trung ương',         code: 'BAO_TW', hours: 60 },
        { stt: 24, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài báo khoa học công bố trên báo địa phương / bản tin trường', code: 'BAO_DP', hours: 40 },
        { stt: 25, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài công bố trên kỷ yếu hội thảo khoa học quốc tế',    code: 'KY_QT', hours: 200 },
        { stt: 26, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài công bố trên kỷ yếu hội thảo cấp bộ hoặc cấp tỉnh', code: 'KY_BT', hours: 90 },
        { stt: 27, groupId: 'III', type: 'Công bố khoa học',     task: 'Bài công bố trên kỷ yếu hội thảo khoa học cấp cơ sở',  code: 'KY_CS', hours: 60 },
        { stt: 28, groupId: 'IV',  type: 'Tổng kết thực tiễn',   task: 'Báo cáo kiến nghị gửi TW hoặc tỉnh ủy, thành ủy',      code: 'KIEN_NGHI', hours: 50 },
        { stt: 29, groupId: 'IV',  type: 'Tổng kết thực tiễn',   task: 'Báo cáo tổng kết thực tiễn cấp tỉnh',                  code: 'TKTT_TINH', hours: 250 },
        { stt: 30, groupId: 'IV',  type: 'Tổng kết thực tiễn',   task: 'Báo cáo tổng kết thực tiễn cấp trường',                code: 'TKTT_TRUONG', hours: 150 },
        { stt: 31, groupId: 'V',   type: 'Bài viết điện tử',     task: 'Bài viết NCKH trang thông tin điện tử Trung ương',     code: 'WEB_TW', hours: 50 },
        { stt: 32, groupId: 'V',   type: 'Bài viết điện tử',     task: 'Bài viết NCKH trang thông tin điện tử địa phương / trường', code: 'WEB_DP', hours: 40 },
        { stt: 33, groupId: 'V',   type: 'Bài viết điện tử',     task: 'Bài đăng trên trang Việt Nam thịnh vượng',             code: 'VIETNAM_THINH_VUONG', hours: 30 },
        { stt: 34, groupId: 'VI',  type: 'Sáng kiến, mô hình',   task: 'Sáng kiến - kinh nghiệm được HĐKH thẩm định sử dụng trong trường', code: 'SANG_KIEN', hours: 70 },
        { stt: 35, groupId: 'VI',  type: 'Sáng kiến, mô hình',   task: 'Mô hình điển hình được HĐKH thẩm định sử dụng trong nhà trường',   code: 'MO_HINH', hours: 200 }
    ];

    function getNckhGroups() {
        return (Array.isArray(window.NCKH_GROUPS_2026) && window.NCKH_GROUPS_2026.length === 6)
            ? window.NCKH_GROUPS_2026
            : NCKH_GROUPS_FALLBACK;
    }

    function getNckhCatalog() {
        return (Array.isArray(window.NCKH_CATALOG_2026) && window.NCKH_CATALOG_2026.length >= 35)
            ? window.NCKH_CATALOG_2026
            : NCKH_CATALOG_FALLBACK;
    }

    function normalizeNckhCode(raw) {
        return String(raw || '')
            .replace(/\u03A4/g, 'T')
            .replace(/\u039A/g, 'K')
            .replace(/\u0399/g, 'I')
            .replace(/\u039D/g, 'N')
            .replace(/\u0397/g, 'H')
            .replace(/[\$\s\-]+/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')
            .toUpperCase();
    }

    function lookupNckhMeta(lg) {
        const catList = getNckhCatalog();
        const norm = normalizeNckhCode(lg && lg.nckhCode);
        let hit = null;
        if (norm) {
            hit = catList.find(function (it) {
                if (normalizeNckhCode(it.code) === norm) return true;
                return Array.isArray(it.altCodes) && it.altCodes.some(function (a) { return normalizeNckhCode(a) === norm; });
            }) || null;
        }
        if (hit) {
            return {
                groupId: hit.groupId,
                type: (lg && lg.nckhType) || hit.type,
                task: (lg && lg.nckhTask) || hit.task,
                code: hit.code,
                stdHours: (lg && isFinite(Number(lg.nckhStdHours)) && Number(lg.nckhStdHours) > 0) ? Number(lg.nckhStdHours) : hit.hours,
                people: (lg && Math.max(1, parseInt(lg.nckhPeople, 10) || 1)) || 1
            };
        }
        const explicitGrp = String((lg && lg.nckhGroup) || '').trim().toUpperCase();
        let grpId = ['I', 'II', 'III', 'IV', 'V', 'VI'].indexOf(explicitGrp) >= 0 ? explicitGrp : '';
        if (!grpId) {
            const txt = String(((lg && lg.content) || '') + ' ' + ((lg && lg.desc) || '')).toLowerCase();
            if (/đề tài/i.test(txt)) grpId = 'I';
            else if (/giáo trình|chủ biên|biên tập|biên soạn sách/i.test(txt)) grpId = 'II';
            else if (/tổng kết thực tiễn|kiến nghị/i.test(txt)) grpId = 'IV';
            else if (/trang thông tin điện tử|việt nam thịnh vượng|web/i.test(txt)) grpId = 'V';
            else if (/sáng kiến|mô hình/i.test(txt)) grpId = 'VI';
            else grpId = 'III';
        }
        const hrs = getLogHours(lg);
        const ppl = Math.max(1, parseInt(lg && lg.nckhPeople, 10) || 1);
        return {
            groupId: grpId,
            type: (lg && lg.nckhType) || 'Công trình NCKH',
            task: (lg && lg.nckhTask) || '—',
            code: (lg && lg.nckhCode) || '—',
            stdHours: (lg && isFinite(Number(lg.nckhStdHours)) && Number(lg.nckhStdHours) > 0) ? Number(lg.nckhStdHours) : (hrs * ppl),
            people: ppl
        };
    }

    let isInitialized = false;
    let initAttempts = 0;
    let isPatchingLabels = false;
    let isOptimizingSheet = false;
    let isRenderingForm = false;
    let isFormFitMode = true;
    let optimizeTimer = null;
    let sheetObserver = null;
    let scopeObserver = null;
    let barObserver = null;
    let tabClassObserver = null;
    let cloudObserver = null;
    let formResizeObserver = null;

    // =========================================================================
    // 1. HÀM TIỆN ÍCH AN TOÀN (KHÔNG DÙNG alert / confirm)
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

    function safeHref(url) {
        const s = String(url || '').trim();
        return /^https?:\/\//i.test(s) ? s : '';
    }

    function fmtNum(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 2;
        const p = Math.pow(10, d);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function fmtPdfNum(val, minDec, maxDec) {
        const n = Number(val);
        const minD = minDec !== undefined ? minDec : 0;
        const maxD = maxDec !== undefined ? maxDec : 2;
        if (!isFinite(n)) return minD > 0 ? ('0,' + '0'.repeat(minD)) : '0';
        const p = Math.pow(10, maxD);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: minD, maximumFractionDigits: maxD });
    }

    function fmtBlankIfZero(val) {
        const r = Math.round((Number(val) || 0) * 100) / 100;
        return r > 0 ? fmtPdfNum(r, 0, 2) : '';
    }

    function fmtDateVN(iso) {
        if (!iso) return '—';
        const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(iso);
    }

    function todayISO() {
        const APP = getApp();
        if (APP && typeof APP.formatDateLocalISO === 'function') {
            return APP.formatDateLocalISO(new Date());
        }
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function showToastSafe(msg) {
        const APP = getApp();
        if (APP && typeof APP.showToast === 'function') {
            APP.showToast(msg);
            return;
        }
        const el = document.getElementById('toast');
        if (!el) return;
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el.__afTimer);
        el.__afTimer = setTimeout(function () { el.style.display = 'none'; }, 3200);
    }

    function readJsonStorage(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return {};
            const obj = JSON.parse(raw);
            return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
        } catch (err) {
            return {};
        }
    }

    function writeJsonStorage(key, obj) {
        try {
            localStorage.setItem(key, JSON.stringify(obj || {}));
        } catch (err) {
            console.warn('[addon-forms.js] Không lưu được cấu hình cột/hàng:', err);
        }
    }

    function calcInclusiveDays(fromIso, toIso) {
        if (!fromIso || !toIso) return 0;
        const d1 = new Date(fromIso + 'T12:00:00');
        const d2 = new Date(toIso + 'T12:00:00');
        if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 < d1) return 0;
        return Math.round((d2 - d1) / 86400000) + 1;
    }

    function normNFC(str) {
        const s = String(str == null ? '' : str);
        return typeof s.normalize === 'function' ? s.normalize('NFC') : s;
    }

    function stripAccentsLower(str) {
        return normNFC(str)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase();
    }

    function parseVNNumber(raw) {
        if (raw === null || raw === undefined || raw === '') return 0;
        if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
        let s = String(raw).trim().replace(/[^\d.,-]/g, '');
        if (!s) return 0;
        if (s.includes(',') && s.includes('.')) {
            s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
        } else if (s.includes(',')) {
            const parts = s.split(',');
            s = (parts.length === 2 && parts[1].length <= 2) ? (parts[0] + '.' + parts[1]) : s.replace(/,/g, '');
        }
        const n = Number(s);
        return isFinite(n) ? n : 0;
    }

    function extractPureName(name) {
        return normNFC(name)
            .replace(/\([^)]*\)/g, ' ')
            .replace(/(?:sđt|đt|tel)\s*[:.]?\s*[\d.\s+\-]+/gi, ' ')
            .replace(/^\d+\.\s*/, '')
            .replace(/\b(PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/[.,;:]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function formatFullLecturerName(gv) {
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

    function formatCleanNameForPdf(gv) {
        if (!gv) return '';
        return String(gv.name || '')
            .replace(/^\d+\.\s*/, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\b(?:PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function formatShortPosRank(gv) {
        if (!gv) return 'GV';
        const roleStr = String(gv.role || '');
        const rankStr = String(gv.rank || '');
        const nameStr = String(gv.name || '');
        const isGvc = /\bGVC\b/i.test(rankStr) || /\bGVC\b/i.test(nameStr);
        const rankCode = isGvc ? 'GVC' : 'GV';
        if (gv.isHead || (/trưởng khoa/i.test(roleStr) && !/phó/i.test(roleStr))) {
            return 'TK/' + rankCode;
        }
        if (/phó trưởng khoa/i.test(roleStr)) {
            return 'PTK/' + rankCode;
        }
        return rankCode;
    }

    function isCoreLecturer(l) {
        return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
    }

    // CHỈ TRƯỞNG KHOA (GV01 / isHead) mới được xem bảng tổng hợp Toàn Khoa
    function isHeadOnly(u) {
        const APP = getApp();
        const user = u || (APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null);
        if (!user) return false;
        return !!(user.isHead || user.id === 'GV01');
    }

    function isLandscapeForm(formKey) {
        return formKey === 'giogiang';
    }

    function getSheetPixelWidth(formKey) {
        // A4 ngang 297mm = 1123px | A4 dọc 210mm = 794px (ở 96 DPI)
        return isLandscapeForm(formKey) ? 1123 : 794;
    }

    function isFormsTabActive() {
        const tab = document.getElementById('tab-forms');
        return !!(tab && tab.classList.contains('active'));
    }

    function getActiveFormKey() {
        const activeBtn = document.querySelector('#form-selector-bar .box-btn.active');
        if (activeBtn) {
            const k = activeBtn.getAttribute('data-form');
            if (k) return k;
        }
        return 'giogiang';
    }

    function getActiveScopeSuffix() {
        const sel = document.getElementById('form-scope-select');
        if (!isHeadOnly() || !sel || sel.style.display === 'none') return 'CaNhan';
        return sel.value === 'KHOA' ? 'ToanKhoa' : 'CaNhan';
    }

    function getActiveScopeValue() {
        const sel = document.getElementById('form-scope-select');
        if (!isHeadOnly() || !sel) return 'SELF';
        return sel.value === 'SELF' ? 'SELF' : 'KHOA';
    }

    function getFormFileBaseName(formKey) {
        switch (formKey) {
            case 'giogiang': return 'Thong_ke_Gio_giang';
            case 'nckh': return 'Bang_ke_NCKH';
            case 'nctt': return 'Thong_ke_NCTT';
            case 'thaogiang': return 'Tong_hop_Du_gio_Thao_giang';
            default: return 'Bieu_mau_KhoaXDD';
        }
    }

    function getCurrentSheetScale() {
        const sheet = document.getElementById('form-a4-sheet');
        if (!sheet) return 1;
        const rect = sheet.getBoundingClientRect();
        const rawW = sheet.offsetWidth || getSheetPixelWidth(getActiveFormKey());
        if (rawW > 0 && rect.width > 0) {
            const s = rect.width / rawW;
            if (isFinite(s) && s > 0.1) return s;
        }
        return 1;
    }

    function getDisplayHpCode(sc) {
        if (!sc) return '';
        const rawHp = String(sc.hp || '').trim();
        if (rawHp && rawHp.toUpperCase() !== 'CT_CU') return rawHp;
        const explicit = String(sc.customHpCode || '').trim();
        if (explicit && explicit.toUpperCase() !== 'CT_CU') return explicit;

        const headerText = [sc.customHpTitle, sc.className, sc.notes].filter(Boolean).join(' ');
        const romanMatch = headerText.match(/\b([A-E])\.(III|II|IV|I|V)\b/i);
        if (romanMatch) return romanMatch[1].toUpperCase() + '.' + romanMatch[2].toUpperCase();

        const numMatch = headerText.match(/(?:^|[\s,:(–-])([ABCE])\s*([1-3])(?=$|[\s,.:;)–-])/i);
        if (numMatch) {
            const rMap = { '1': 'I', '2': 'II', '3': 'III' };
            return numMatch[1].toUpperCase() + '.' + rMap[numMatch[2]];
        }

        const sessionsText = (Array.isArray(sc.sessions) ? sc.sessions : [])
            .map(function (s) { return String((s && s.content) || ''); })
            .join(' ');
        const combined = headerText + ' ' + sessionsText;

        if (/đường lối|kinh tế thị trường|công nghiệp hóa|\bcnh\b|\bhđh\b|đối ngoại|dân tộc.*tôn giáo|quốc phòng.*an ninh|an sinh xã hội/i.test(combined)) return 'B.II';
        if (/lịch sử đảng|ra đời.*1930|cách mạng tháng tám|kháng chiến chống pháp|kháng chiến chống mỹ/i.test(combined)) return 'B.I';
        if (/xây dựng đảng|tổ chức cơ sở đảng|kiểm tra.*giám sát|kỷ luật đảng|công tác tư tưởng|công tác tổ chức/i.test(combined)) return 'C.I';
        if (/mttq|mặt trận tổ quốc|tổ chức chính trị\s*-\s*xã hội|vận động quần chúng/i.test(combined)) return 'C.III';
        if (/thực tiễn.*địa phương|tỉnh gia lai/i.test(combined)) return 'E.I';
        return 'PDF';
    }

    function buildDocDateLine() {
        const d = new Date();
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return 'Gia Lai, ngày ' + dd + ' tháng ' + mm + ' năm ' + d.getFullYear();
    }

    function getWorkingYear() {
        const pill = document.querySelector('header.app-header .year-pill');
        if (pill) {
            const m = String(pill.textContent || '').match(/20\d{2}/);
            if (m) return m[0];
        }
        return '2027';
    }

    function formatUpdatedDateVN() {
        const d = new Date();
        return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    }

    // =========================================================================
    // 2. NẠP CSS (4 MỤC 1 HÀNG MOBILE, KHỔ A4 CHUẨN LỀ, LANDSCAPE & KÉO CỘT/HÀNG)
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
        }

        style.textContent = `
            #tab-forms #forms-scope-sub {
                display: none !important;
            }
            #tab-forms #form-selector-bar {
                display: inline-flex;
                flex-wrap: nowrap;
                align-items: center;
                gap: 6px;
            }
            #tab-forms #form-selector-bar .box-btn {
                white-space: nowrap;
                text-align: center;
            }
            #tab-forms #form-scope-select {
                font-weight: 700;
                min-width: 132px;
            }
            .af-margin-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 12px;
                padding: 7px 13px;
                background: #F8FAFC;
                border-bottom: 1px solid #E2E8F0;
                font-size: 11.8px;
                color: #334155;
            }
            .af-margin-badge {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px;
                font-weight: 600;
            }
            .af-reset-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                border-radius: 6px;
                padding: 3px 9px;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .af-reset-btn:hover {
                background: #FEF2F2;
                border-color: #8B1A1A;
                color: #8B1A1A;
            }
            #tab-forms #form-a4-sheet {
                box-sizing: border-box !important;
                width: 794px !important;
                min-width: 794px !important;
                min-height: 1123px !important;
                padding: 1.5cm 1.5cm 1.5cm 2.5cm !important;
                background: #FFFFFF !important;
                color: #000000 !important;
                font-family: "Times New Roman", Times, serif !important;
                font-size: 12pt !important;
                line-height: 1.35 !important;
            }
            #tab-forms #form-a4-sheet .a4-head-grid {
                display: grid;
                grid-template-columns: 45% 55%;
                gap: 0;
                text-align: center;
                font-size: 11.5pt !important;
                line-height: 1.3 !important;
                margin-bottom: 12px !important;
            }
            #tab-forms #form-a4-sheet .a4-title {
                font-size: 13.5pt !important;
                line-height: 1.28 !important;
                margin-top: 6px !important;
                margin-bottom: 3px !important;
                font-weight: 700 !important;
                text-transform: uppercase;
                text-align: center;
            }
            #tab-forms #form-a4-sheet .a4-sub {
                font-size: 11.5pt !important;
                line-height: 1.32 !important;
                margin-bottom: 8px !important;
                text-align: center;
            }
            #tab-forms #form-a4-sheet .a4-footer-grid {
                display: grid;
                grid-template-columns: 50% 50%;
                margin-top: 18px !important;
                font-size: 11.5pt !important;
                line-height: 1.35 !important;
                break-inside: avoid;
                page-break-inside: avoid;
            }
            #tab-forms #form-a4-sheet table.a4-table {
                width: 100% !important;
                table-layout: fixed !important;
                border-collapse: collapse !important;
                margin-top: 6px !important;
                margin-bottom: 8px !important;
                font-family: "Times New Roman", Times, serif !important;
                font-size: 10.5pt !important;
                line-height: 1.28 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols {
                font-size: 9.2pt !important;
                line-height: 1.24 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols th,
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols td {
                padding: 4px 3.5px !important;
            }
            #tab-forms #form-a4-sheet.af-landscape {
                width: 1123px !important;
                min-width: 1123px !important;
                min-height: 794px !important;
                padding: 1.5cm 1.5cm 1.5cm 2.5cm !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-wide-cols {
                font-size: 8.6pt !important;
                line-height: 1.22 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-wide-cols th,
            #tab-forms #form-a4-sheet table.a4-table.af-wide-cols td {
                padding: 3.5px 2.5px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-ultra-wide-cols {
                font-size: 6.7pt !important;
                line-height: 1.18 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-ultra-wide-cols th,
            #tab-forms #form-a4-sheet table.a4-table.af-ultra-wide-cols td {
                padding: 2.8px 1.6px !important;
                word-break: break-word;
            }
            #tab-forms #form-a4-sheet .af-personal-meta {
                font-family: "Times New Roman", Times, serif !important;
                font-size: 11pt !important;
                line-height: 1.42 !important;
                color: #000000 !important;
                margin: 4px 0 8px !important;
            }
            #tab-forms #form-a4-sheet .af-personal-meta-row {
                display: flex;
                flex-wrap: wrap;
                justify-content: space-between;
                gap: 2px 18px;
            }
            #tab-forms #form-a4-sheet .af-zero-muted {
                color: #64748B;
            }
            #tab-forms #form-a4-sheet .af-section-hdr {
                font-family: "Times New Roman", Times, serif !important;
                font-size: 11pt !important;
                font-weight: 700 !important;
                margin: 10px 0 4px !important;
                color: #000000 !important;
                break-after: avoid;
                page-break-after: avoid;
            }
            #tab-forms #form-a4-sheet .af-note-line {
                font-size: 9.5pt;
                font-style: italic;
                color: #334155;
                margin-top: 6px;
                line-height: 1.38;
            }
            #tab-forms #form-a4-sheet .af-diff-neg { color: #991B1B; font-weight: 700; }
            #tab-forms #form-a4-sheet .af-diff-pos { color: #166534; font-weight: 700; }
            #tab-forms #form-a4-sheet .af-empty-td {
                text-align: center !important;
                font-style: italic;
                color: #475569;
                padding: 12px 6px !important;
            }
            #tab-forms #form-a4-sheet table.af-meta-table {
                width: 100% !important;
                border-collapse: collapse !important;
                margin: 4px 0 6px !important;
                font-family: "Times New Roman", Times, serif !important;
                font-size: 9.8pt !important;
                line-height: 1.3 !important;
            }
            #tab-forms #form-a4-sheet table.af-meta-table td {
                border: 1px solid #94A3B8 !important;
                padding: 3px 6px !important;
                background: #FFFFFF !important;
                vertical-align: middle !important;
            }
            #tab-forms #form-a4-sheet table.af-meta-table td.af-mlbl {
                background: #F8FAFC !important;
                font-weight: 700 !important;
                color: #0F172A !important;
                white-space: nowrap !important;
            }
            #tab-forms #form-a4-sheet .af-usage-box {
                font-family: "Times New Roman", Times, serif !important;
                font-size: 8.6pt !important;
                font-style: italic;
                line-height: 1.32 !important;
                color: #1E293B;
                padding: 4px 6px;
                margin: 2px 0 6px;
                border: 1px solid #CBD5E1;
                background: #F8FAFC;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-ultra-compact-cols {
                font-size: 7.4pt !important;
                line-height: 1.22 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-ultra-compact-cols th,
            #tab-forms #form-a4-sheet table.a4-table.af-ultra-compact-cols td {
                padding: 3px 2.2px !important;
                word-break: break-word;
            }
            #tab-forms #form-a4-sheet table.a4-table tr.af-group-row td {
                background: #E2E8F0 !important;
                font-weight: 700 !important;
                color: #000000 !important;
                text-align: left !important;
                padding: 3.5px 5px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table tr.af-blank-row td {
                height: 22px;
                color: #94A3B8;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-nctt-summary-tbl {
                width: 68% !important;
                font-size: 9.8pt !important;
                margin-top: 4px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-nctt-summary-tbl td {
                padding: 4px 7px !important;
            }
            #tab-forms #form-a4-sheet table.a4-table.af-nctt-summary-tbl td:last-child {
                text-align: center !important;
                font-weight: 700 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table th,
            #tab-forms #form-a4-sheet table.a4-table td {
                position: relative;
                border: 1px solid #000000 !important;
                padding: 4.5px 5px !important;
                vertical-align: middle !important;
                overflow-wrap: break-word;
                word-wrap: break-word;
                white-space: normal !important;
            }
            #tab-forms #form-a4-sheet table.a4-table th {
                background: #F1F5F9 !important;
                text-align: center !important;
                font-weight: 700 !important;
                color: #000000 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table td.af-align-center { text-align: center !important; }
            #tab-forms #form-a4-sheet table.a4-table td.af-align-left   { text-align: left !important; }
            #tab-forms #form-a4-sheet table.a4-table td.af-align-right  { text-align: right !important; }
            #tab-forms #form-a4-sheet table.a4-table tr {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            #tab-forms #form-a4-sheet table.a4-table tr.af-row-total td {
                background: #F8FAFC !important;
                font-weight: 700 !important;
            }
            #tab-forms #form-a4-sheet table.a4-table thead {
                display: table-header-group;
            }
            .af-col-resizer {
                position: absolute;
                top: 0;
                right: -4px;
                width: 8px;
                height: 100%;
                cursor: col-resize;
                user-select: none;
                touch-action: none;
                z-index: 12;
            }
            .af-col-resizer:hover,
            .af-col-resizer.is-dragging {
                background: rgba(139, 26, 26, 0.25);
                border-right: 2px solid #8B1A1A;
            }
            .af-row-resizer {
                position: absolute;
                left: 0;
                bottom: -3px;
                width: 100%;
                height: 6px;
                cursor: row-resize;
                user-select: none;
                touch-action: none;
                z-index: 10;
            }
            .af-row-resizer:hover,
            .af-row-resizer.is-dragging {
                background: rgba(37, 99, 235, 0.25);
                border-bottom: 2px solid #2563EB;
            }
            @media (max-width: 768px) {
                #tab-forms .section-head {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 8px;
                }
                #tab-forms .section-head > .toolbar {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                }
                #tab-forms #form-scope-select {
                    min-width: 120px;
                    font-size: 13px;
                    padding: 6px 22px 6px 8px;
                }
                #tab-forms .panel > .panel-head {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 8px;
                    padding: 9px 8px;
                }
                #tab-forms #form-selector-bar {
                    display: grid !important;
                    grid-template-columns: 1.05fr 0.78fr 0.78fr 1.25fr !important;
                    gap: 3.5px !important;
                    width: 100% !important;
                    flex-wrap: nowrap !important;
                }
                #tab-forms #form-selector-bar .box-btn {
                    width: 100% !important;
                    min-width: 0 !important;
                    padding: 6px 2px !important;
                    font-size: clamp(9.2px, 2.75vw, 11px) !important;
                    letter-spacing: -0.15px !important;
                    line-height: 1.2 !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }
                .af-margin-toolbar {
                    padding: 6px 9px;
                    font-size: 10.8px;
                }
                .af-margin-hint-drag {
                    display: none;
                }
            }
            @media (max-width: 360px) {
                #tab-forms #form-selector-bar {
                    grid-template-columns: 1.02fr 0.76fr 0.76fr 1.28fr !important;
                    gap: 2.5px !important;
                }
                #tab-forms #form-selector-bar .box-btn {
                    font-size: 9px !important;
                    padding: 6px 1px !important;
                    letter-spacing: -0.25px !important;
                }
            }
            @media print {
                .af-margin-toolbar,
                .af-col-resizer,
                .af-row-resizer {
                    display: none !important;
                }
                #tab-forms.active #form-a4-sheet,
                #tab-forms.active #form-a4-sheet.af-landscape {
                    width: 100% !important;
                    min-width: 0 !important;
                    min-height: 0 !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    border: none !important;
                    box-shadow: none !important;
                }
                #tab-forms.active #form-a4-sheet .af-note-line {
                    color: #000000 !important;
                }
            }
        `;

        document.head.appendChild(style);
    }

    function syncDynamicPrintPageStyle() {
        if (!document.head) return;
        let pStyle = document.getElementById(PRINT_PAGE_STYLE_ID);
        if (isFormsTabActive()) {
            if (!pStyle) {
                pStyle = document.createElement('style');
                pStyle.id = PRINT_PAGE_STYLE_ID;
                document.head.appendChild(pStyle);
            }
            const orient = isLandscapeForm(getActiveFormKey()) ? 'landscape' : 'portrait';
            const css = '@page { size: A4 ' + orient + '; margin: 1.5cm 1.5cm 1.5cm 2.5cm; }';
            if (pStyle.textContent !== css) pStyle.textContent = css;
        } else if (pStyle) {
            pStyle.remove();
        }
    }

    // =========================================================================
    // 3. CHỈNH NHÃN, ẨN PHỤ ĐỀ, THANH THỂ THỨC A4 & NÚT ĐẶT LẠI CỘT/HÀNG
    // =========================================================================
    function ensureMarginToolbarDOM() {
        const scaleOuter = document.getElementById('form-scale-outer');
        if (!scaleOuter || !scaleOuter.parentNode) return;

        let bar = document.getElementById('af-margin-toolbar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'af-margin-toolbar';
            bar.className = 'af-margin-toolbar no-print';
            bar.innerHTML =
                '<span class="af-margin-badge" id="af-margin-badge-txt">' +
                    '📐 Khổ ngang A4 (Landscape) · Lề: Trái 2,5cm · Phải 1,5cm · Trên 1,5cm · Dưới 1,5cm' +
                '</span>' +
                '<button type="button" class="af-reset-btn" id="af-btn-reset-layout" style="display:none;" title="Đưa toàn bộ độ rộng cột và chiều cao hàng về chuẩn tự động">↺ Đặt lại cột/hàng</button>';
            scaleOuter.parentNode.insertBefore(bar, scaleOuter);

            const resetBtn = bar.querySelector('#af-btn-reset-layout');
            if (resetBtn) resetBtn.addEventListener('click', resetCurrentFormLayout);
        }
        updateMarginBadgeText();
        updateResetButtonVisibility();
    }

    function updateMarginBadgeText() {
        const badge = document.getElementById('af-margin-badge-txt');
        if (!badge) return;
        const isLand = isLandscapeForm(getActiveFormKey());
        const orientLabel = isLand ? 'Khổ ngang A4 (Landscape)' : 'Khổ dọc A4 (Portrait)';
        badge.innerHTML =
            '📐 ' + orientLabel + ' · Lề: Trái 2,5cm · Phải 1,5cm · Trên 1,5cm · Dưới 1,5cm' +
            '<span class="af-margin-hint-drag" style="font-weight:400; color:#64748B;"> (rê mép cột/hàng để kéo chỉnh)</span>';
    }

    function updateResetButtonVisibility() {
        const btn = document.getElementById('af-btn-reset-layout');
        if (!btn) return;
        const prefix = getActiveFormKey() + '_' + getActiveScopeValue() + '::';
        const colStore = readJsonStorage(COL_WIDTHS_KEY);
        const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
        const hasCustom = Object.keys(colStore).some(function (k) { return k.indexOf(prefix) === 0; })
            || Object.keys(rowStore).some(function (k) { return k.indexOf(prefix) === 0; });
        btn.style.display = hasCustom ? 'inline-flex' : 'none';
    }

    function patchFormStaticLabels() {
        if (isPatchingLabels) return;
        isPatchingLabels = true;
        try {
            const sub = document.getElementById('forms-scope-sub');
            if (sub && sub.style.display !== 'none') {
                sub.style.display = 'none';
            }

            const tgBtn = document.querySelector('#form-selector-bar .box-btn[data-form="thaogiang"]');
            if (tgBtn && tgBtn.textContent.trim() !== 'DỰ GIỜ & TG') {
                tgBtn.textContent = 'DỰ GIỜ & TG';
            }

            const sel = document.getElementById('form-scope-select');
            if (sel) {
                const headOk = isHeadOnly();
                sel.style.display = headOk ? '' : 'none';
                if (!headOk) sel.value = 'SELF';
                const optKhoa = sel.querySelector('option[value="KHOA"]');
                if (optKhoa && optKhoa.textContent.trim() !== 'Xem cả Khoa') {
                    optKhoa.textContent = 'Xem cả Khoa';
                }
                const optSelf = sel.querySelector('option[value="SELF"]');
                if (optSelf && optSelf.textContent.trim() !== 'Xem cá nhân') {
                    optSelf.textContent = 'Xem cá nhân';
                }
            }

            ensureMarginToolbarDOM();
            syncDynamicPrintPageStyle();
        } finally {
            isPatchingLabels = false;
        }
    }

    // =========================================================================
    // 4. LIÊN KẾT TRỰC TIẾP DỮ LIỆU TỪ "TỰ NHẬP GIỜ CÁ NHÂN" & "LỊCH GIẢNG"
    // =========================================================================
    function getLecturerQuotas(gv) {
        const isGvc = /\bGVC\b/i.test(String((gv && gv.rank) || '')) || /\bGVC\b/i.test(String((gv && gv.name) || ''));
        const isHead = !!(gv && gv.isHead);
        const isVice = !!(gv && /phó trưởng khoa/i.test(String(gv.role || '')));
        const ratioRaw = Number(gv && (gv.ratio !== undefined ? gv.ratio : gv.rate));
        const ratio = (isFinite(ratioRaw) && ratioRaw > 0)
            ? (ratioRaw > 2 ? ratioRaw / 100 : ratioRaw)
            : (isHead ? 0.75 : (isVice ? 0.80 : 1));
        const qObj = (gv && typeof gv.quota === 'object' && gv.quota)
            ? gv.quota
            : ((gv && typeof gv.quotas === 'object' && gv.quotas) ? gv.quotas : {});

        const pick = function (vals, fb) {
            for (let i = 0; i < vals.length; i++) {
                const raw = vals[i];
                if (raw === undefined || raw === null || raw === '') continue;
                const n = Number(raw);
                if (isFinite(n) && n >= 0) return n;
            }
            return fb;
        };

        // Đồng bộ chuẩn DEFAULT_LECTURERS trong index.html & addon-dashboard.js v4.6
        const gdDef = Math.round((isGvc ? 290 : 270) * ratio * 10) / 10;
        const nckhDef = Math.round((isGvc ? 290 : 270) * ratio * 10) / 10;
        const ncttDef = isGvc ? 12 : 15;
        const dgtgDef = 5;

        const dgRaw = (gv && gv.dmDG !== undefined) ? gv.dmDG : ((gv && gv.dgQuota !== undefined) ? gv.dgQuota : qObj.dg);
        const tgRaw = (gv && gv.dmTG !== undefined) ? gv.dmTG : ((gv && gv.tgQuota !== undefined) ? gv.tgQuota : qObj.tg);
        const hasDgTgPair = (dgRaw !== undefined && dgRaw !== null && dgRaw !== '') || (tgRaw !== undefined && tgRaw !== null && tgRaw !== '');
        const dgtgSum = (Number(dgRaw) || 0) + (Number(tgRaw) || 0);

        return {
            gd: pick([gv && gv.dmGD, gv && gv.directQuota, gv && gv.quotaGD, gv && gv.quotaTeaching, gv && gv.gdQuota, qObj.gd, qObj.direct, qObj.teaching], gdDef),
            nckh: pick([gv && gv.dmNCKH, gv && gv.nckhQuota, gv && gv.quotaNCKH, qObj.nckh], nckhDef),
            nctt: pick([gv && gv.dmNCTT, gv && gv.ncttQuota, gv && gv.quotaNCTT, qObj.nctt], ncttDef),
            dgtg: pick([gv && gv.dgtgQuota, gv && gv.quotaDGTG, hasDgTgPair ? dgtgSum : undefined, qObj.dgtg], dgtgDef),
            ratioPct: Math.round(ratio * 100)
        };
    }

    function classifyLog(lg) {
        const raw = String((lg && lg.group) || '').trim();
        if (CONVERT_GROUP_SET.has(raw)) {
            return { bucket: 'CONVERT', canonicalGroup: raw };
        }
        if (raw === 'NCKH' || /nckh|nghiên cứu khoa học/i.test(raw)) {
            return { bucket: 'NCKH', canonicalGroup: 'NCKH' };
        }
        if (raw === 'NCTT' || (/nctt|thực tế/i.test(raw) && !/hướng dẫn|chấm|thu hoạch/i.test(raw))) {
            return { bucket: 'NCTT', canonicalGroup: 'NCTT' };
        }
        if (raw === 'Thao giảng' || /thao giảng/i.test(raw)) {
            return { bucket: 'DGTG', canonicalGroup: 'Thao giảng' };
        }
        if (raw === 'Dự giờ' || /dự giờ/i.test(raw)) {
            return { bucket: 'DGTG', canonicalGroup: 'Dự giờ' };
        }
        if (/thu hoạch/i.test(raw)) return { bucket: 'CONVERT', canonicalGroup: 'Chấm Thu hoạch' };
        if (/khóa luận|kltn/i.test(raw)) {
            return { bucket: 'CONVERT', canonicalGroup: /hướng dẫn/i.test(raw) ? 'Hướng dẫn KL' : (/hđ|hội đồng|uvhđ/i.test(raw) ? 'UVHĐ chấm KL' : 'Chấm KLTN') };
        }
        if (/tốt nghiệp|\btn\b/i.test(raw)) {
            return { bucket: 'CONVERT', canonicalGroup: /hđ|hội đồng|uvhđ/i.test(raw) ? 'UVHĐ chấm TN' : 'Chấm thi TN' };
        }
        if (/chủ nhiệm|cnl/i.test(raw)) return { bucket: 'CONVERT', canonicalGroup: 'Chủ nhiệm Lớp' };
        if (/ra đề|đề thi/i.test(raw)) return { bucket: 'CONVERT', canonicalGroup: 'Ra đề thi' };
        if (/coi|giám sát/i.test(raw)) return { bucket: 'CONVERT', canonicalGroup: 'Coi/Giám sát thi' };
        if (/hướng dẫn/i.test(raw)) return { bucket: 'CONVERT', canonicalGroup: 'Hướng dẫn NCTT' };
        return { bucket: 'CONVERT', canonicalGroup: 'Chấm thi' };
    }

    function getLogHours(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && lg.qdCalc.personalHours !== '' && lg.qdCalc.personalHours !== null && lg.qdCalc.personalHours !== undefined) {
            const p = parseVNNumber(lg.qdCalc.personalHours);
            if (isFinite(p)) return p;
        }
        const candidates = [lg.qty, lg.hours, lg.amount];
        for (let i = 0; i < candidates.length; i++) {
            const raw = candidates[i];
            if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
                const n = parseVNNumber(raw);
                if (isFinite(n)) return n;
            }
        }
        return 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        const directRaw = (lg.days !== undefined && lg.days !== null && String(lg.days).trim() !== '')
            ? lg.days
            : ((lg.qty !== undefined && lg.qty !== null && String(lg.qty).trim() !== '') ? lg.qty : lg.amount);
        const direct = parseVNNumber(directRaw);
        if (directRaw !== undefined && directRaw !== null && String(directRaw).trim() !== '' && isFinite(direct) && direct > 0) {
            return direct;
        }
        return calcInclusiveDays(lg.fromDate || lg.startDate || lg.date, lg.toDate || lg.endDate || lg.fromDate || lg.date);
    }

    function getDgtgCount(lg) {
        if (!lg) return 1;
        const raw = (lg.qty !== undefined && lg.qty !== null && String(lg.qty).trim() !== '') ? lg.qty : lg.amount;
        const n = parseVNNumber(raw);
        return (isFinite(n) && n >= 1) ? Math.round(n) : 1;
    }

    function formatProofTextHTML(lg) {
        const decNo = String(lg.decisionNo || lg.decision || (lg.qdCalc && lg.qdCalc.decisionNo) || '').trim();
        const url = safeHref(lg.proofUrl || lg.proof || '');
        const fileName = String(lg.proofName || '').trim();
        const parts = [];
        if (decNo) parts.push(esc(decNo));
        if (url) parts.push('<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Link minh chứng</a>');
        else if (fileName) parts.push('Tệp: ' + esc(fileName));
        return parts.length ? parts.join('<br>') : '—';
    }

    function collectFormsDataset() {
        const APP = getApp();
        const st = (APP && typeof APP.getState === 'function') ? (APP.getState() || {}) : {};
        const curUser = (APP && typeof APP.getCurrentUser === 'function') ? APP.getCurrentUser() : null;
        const priv = isHeadOnly(curUser);
        const scope = priv ? getActiveScopeValue() : 'SELF';

        const scopeSel = document.getElementById('form-scope-select');
        if (scopeSel) {
            scopeSel.style.display = priv ? '' : 'none';
            if (!priv) scopeSel.value = 'SELF';
        }

        const allLecturers = Array.isArray(st.lecturers) ? st.lecturers : [];
        const coreLecturers = allLecturers.filter(isCoreLecturer).slice().sort(function (a, b) {
            return String(a.id || '').localeCompare(String(b.id || ''));
        });
        const scopedLecturers = scope === 'KHOA'
            ? coreLecturers
            : (curUser ? [curUser] : (coreLecturers[0] ? [coreLecturers[0]] : []));
        const scopedIds = new Set(scopedLecturers.map(function (l) { return l.id; }));

        const pureNameToGv = {};
        const noAccNameToGv = {};
        coreLecturers.forEach(function (l) {
            const p = extractPureName(l.name);
            if (p) {
                pureNameToGv[p] = l;
                noAccNameToGv[stripAccentsLower(p)] = l;
            }
        });
        const resolveGv = function (raw) {
            const p = extractPureName(raw);
            if (!p) return null;
            return pureNameToGv[p] || noAccNameToGv[stripAccentsLower(p)] || null;
        };

        const headObj = coreLecturers.find(function (l) { return l.isHead; }) || { name: 'TS. Lê Văn Minh' };

        const statsById = {};
        scopedLecturers.forEach(function (l) {
            const q = getLecturerQuotas(l);
            const convMap = {};
            CONVERT_COLS.forEach(function (c) { convMap[c.key] = 0; });
            statsById[l.id] = {
                gv: l,
                id: l.id,
                name: formatFullLecturerName(l),
                quotas: q,
                directHours: 0,
                convByGroup: convMap,
                convTotal: 0,
                nckhHours: 0,
                nckhCount: 0,
                ncttDays: 0,
                ncttTrips: 0,
                dgCount: 0,
                tgCount: 0
            };
        });

        // 1. Tổng hợp Giờ giảng trực tiếp từ LỊCH GIẢNG đã duyệt
        const directRows = [];
        let approvedSchedCnt = 0;
        let pendingSchedCnt = 0;
        let draftSchedCnt = 0;

        (Array.isArray(st.schedules) ? st.schedules : []).forEach(function (sc) {
            if (!sc) return;
            if (sc.status === 'Đã duyệt') approvedSchedCnt++;
            else if (sc.status === 'Chờ duyệt') pendingSchedCnt++;
            else draftSchedCnt++;

            if (sc.status !== 'Đã duyệt') return;
            const hpDisplay = getDisplayHpCode(sc);
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            sessions.forEach(function (s) {
                if (!s || s.isGuest) return;
                const rawGv = String(s.lecturer || '').trim();
                if (!rawGv || /tự\s*nghiên\s*cứu|phòng\s*qlđt|ban\s*coi\s*thi|^tự\s*nc$/i.test(rawGv)) return;
                const gv = resolveGv(rawGv);
                if (!gv || !scopedIds.has(gv.id)) return;
                const hrs = parseVNNumber(s.hours);
                if (hrs <= 0) return;
                statsById[gv.id].directHours += hrs;
                directRows.push({
                    date: s.date || '',
                    session: s.session === 'C' ? 'Chiều' : 'Sáng',
                    className: sc.className || '',
                    campus: sc.campus === 'LTT' ? '58 LTT' : (sc.campus === 'TBH' ? '112 TBH' : (sc.campus || '')),
                    hp: hpDisplay,
                    content: s.content || '',
                    hours: hrs,
                    gvId: gv.id,
                    gvName: statsById[gv.id].name
                });
            });
        });

        // 2. Liên kết trực tiếp 100% dữ liệu từ "TỰ NHẬP GIỜ CÁ NHÂN" (state.logs)
        const convRows = [];
        const nckhRows = [];
        const ncttRows = [];
        const dgtgRows = [];

        (Array.isArray(st.logs) ? st.logs : []).forEach(function (lg) {
            if (!lg) return;
            let gvId = lg.gvId || lg.lecturerId || '';
            if (!gvId && (lg.lecturerName || lg.gvName)) {
                const matchedGv = resolveGv(lg.lecturerName || lg.gvName);
                if (matchedGv) gvId = matchedGv.id;
            }
            if (!gvId || !scopedIds.has(gvId)) return;
            const stItem = statsById[gvId];
            if (!stItem) return;

            const cls = classifyLog(lg);
            const dateVal = lg.date || lg.fromDate || lg.startDate || '';

            if (cls.bucket === 'CONVERT') {
                const hrs = getLogHours(lg);
                stItem.convByGroup[cls.canonicalGroup] = (stItem.convByGroup[cls.canonicalGroup] || 0) + hrs;
                stItem.convTotal += hrs;
                convRows.push({ lg: lg, gvId: gvId, gvName: stItem.name, date: dateVal, group: cls.canonicalGroup, hours: hrs });
            } else if (cls.bucket === 'NCKH') {
                const hrs = getLogHours(lg);
                stItem.nckhHours += hrs;
                stItem.nckhCount += 1;
                nckhRows.push({ lg: lg, gvId: gvId, gvName: stItem.name, date: dateVal, hours: hrs });
            } else if (cls.bucket === 'NCTT') {
                const days = getNcttDays(lg);
                stItem.ncttDays += days;
                stItem.ncttTrips += 1;
                ncttRows.push({
                    lg: lg,
                    gvId: gvId,
                    gvName: stItem.name,
                    fromDate: lg.fromDate || lg.startDate || dateVal,
                    toDate: lg.toDate || lg.endDate || lg.fromDate || dateVal,
                    days: days
                });
            } else if (cls.bucket === 'DGTG') {
                const cnt = getDgtgCount(lg);
                if (cls.canonicalGroup === 'Thao giảng') stItem.tgCount += cnt;
                else stItem.dgCount += cnt;
                dgtgRows.push({ lg: lg, gvId: gvId, gvName: stItem.name, date: dateVal, type: cls.canonicalGroup, count: cnt });
            }
        });

        // Sắp xếp ổn định theo thời gian
        directRows.sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
        convRows.sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
        nckhRows.sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
        ncttRows.sort(function (a, b) { return String(a.fromDate || '').localeCompare(String(b.fromDate || '')); });
        dgtgRows.sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });

        const rows = scopedLecturers.map(function (l) {
            const it = statsById[l.id];
            it.directHours = Math.round(it.directHours * 100) / 100;
            it.convTotal = Math.round(it.convTotal * 100) / 100;
            it.nckhHours = Math.round(it.nckhHours * 100) / 100;
            return it;
        });

        return {
            curUser: curUser,
            scope: scope,
            headObj: headObj,
            rows: rows,
            directRows: directRows,
            convRows: convRows,
            nckhRows: nckhRows,
            ncttRows: ncttRows,
            dgtgRows: dgtgRows,
            ncttPlans: (st.ncttPlans && typeof st.ncttPlans === 'object') ? st.ncttPlans : {},
            approvedSchedCnt: approvedSchedCnt,
            pendingSchedCnt: pendingSchedCnt,
            draftSchedCnt: draftSchedCnt
        };
    }

    // =========================================================================
    // 5. HÀM DÙNG CHUNG CHO TIÊU ĐỀ ĐẢNG, CHỮ KÝ, CHÊNH LỆCH & GỘP MÃ LỚP
    // =========================================================================
    function fmtDiffHTML(val, unit) {
        const r = Math.round((Number(val) || 0) * 100) / 100;
        const suffix = unit ? (' ' + unit) : '';
        if (r > 0) return '<span class="af-diff-pos">+' + fmtPdfNum(r, 0, 2) + suffix + '</span>';
        if (r < 0) return '<span class="af-diff-neg">-' + fmtPdfNum(Math.abs(r), 0, 2) + suffix + '</span>';
        return '0' + suffix;
    }

    function buildPartyHeaderHTML(unitTitle, withDate) {
        const showDate = withDate !== false;
        const docDateLine = buildDocDateLine();
        return (
            '<div class="a4-head-grid">' +
                '<div>' +
                    '<div style="text-transform:uppercase;">TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div>' +
                    '<div style="font-weight:700; text-transform:uppercase;">' + esc(unitTitle || 'KHOA XÂY DỰNG ĐẢNG') + '</div>' +
                    '<div style="font-weight:700; line-height:1.1; margin-top:2px;">*</div>' +
                '</div>' +
                '<div>' +
                    '<div style="font-weight:700; text-transform:uppercase; display:inline-block; border-bottom:1px solid #000000; padding-bottom:2px;">ĐẢNG CỘNG SẢN VIỆT NAM</div>' +
                    (showDate ? '<div style="font-style:italic; margin-top:5px;">' + esc(docDateLine) + '</div>' : '') +
                '</div>' +
            '</div>'
        );
    }

    function buildSignatureFooterHTML(ds, isPersonal) {
        const docDateLine = buildDocDateLine();
        const headName = (ds.headObj && formatFullLecturerName(ds.headObj)) || 'Trưởng khoa';
        const me = ds.rows && ds.rows[0] ? ds.rows[0] : null;
        const meName = me ? me.name : (ds.curUser ? formatFullLecturerName(ds.curUser) : '');

        if (isPersonal) {
            return (
                '<div class="a4-footer-grid">' +
                    '<div style="text-align:center;">' +
                        '<div style="font-weight:700; text-transform:uppercase;">NGƯỜI KÊ KHAI</div>' +
                        '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(meName) + '</div>' +
                    '</div>' +
                    '<div style="text-align:center;">' +
                        '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                        '<div style="font-weight:700; text-transform:uppercase;">TRƯỞNG KHOA XÁC NHẬN</div>' +
                        '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }

        return (
            '<div class="a4-footer-grid">' +
                '<div style="text-align:center;">' +
                    '<div style="font-weight:700; text-transform:uppercase;">NGƯỜI LẬP BIỂU</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                '</div>' +
                '<div style="text-align:center;">' +
                    '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                    '<div style="font-weight:700; text-transform:uppercase;">TRƯỞNG KHOA XÂY DỰNG ĐẢNG</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function parseClassInfo(raw) {
        const clean = normNFC(raw).replace(/\s+/g, ' ').trim();
        if (!clean) {
            return { key: '__OTHER__', label: 'Khác', isOther: true, num: 999999, suf: '' };
        }
        const stripped = clean
            .replace(/^lớp\s+/i, '')
            .replace(/trung\s*cấp\s*(?:lý\s*luận\s*chính\s*trị|llct)|\btcllct\b/gi, '')
            .replace(/\([^)]*\)/g, '')
            .replace(/[–—\-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        const m = stripped.match(/(?:khóa|khoá|\bk\.?)\s*(\d{1,3})\s*([a-z0-9]*)\b/i)
            || stripped.match(/^(\d{1,3})\s*([a-z]?)\b/i);
        if (m) {
            const num = parseInt(m[1], 10);
            const suf = String(m[2] || '').toUpperCase();
            const label = 'K' + num + suf;
            return { key: label, label: label, isOther: false, num: num, suf: suf };
        }

        const shortRaw = clean.replace(/^lớp\s+/i, '').trim();
        return {
            key: 'RAW_' + shortRaw.toLowerCase(),
            label: shortRaw.length > 16 ? (shortRaw.slice(0, 15) + '…') : shortRaw,
            isOther: false,
            num: 500000,
            suf: shortRaw.toUpperCase()
        };
    }

    function compareClassInfo(a, b) {
        if (!!a.isOther !== !!b.isOther) return a.isOther ? 1 : -1;
        if (a.num !== b.num) return a.num - b.num;
        const sCmp = String(a.suf || '').localeCompare(String(b.suf || ''), 'vi');
        if (sCmp !== 0) return sCmp;
        return String(a.label || '').localeCompare(String(b.label || ''), 'vi');
    }

    // =========================================================================
    // 6. DỰNG 4 BIỂU MẪU CHUẨN 2026 (GIỜ GIẢNG NGANG, NCKH, NCTT, DỰ GIỜ & TG)
    // =========================================================================

    // 1. MẪU GIỜ GIẢNG — KHỔ NGANG (LANDSCAPE A4) — ĐỦ 2 MẪU TOÀN KHOA & CÁ NHÂN
    function buildGioGiangHTML(ds) {
        const workYear = getWorkingYear();
        const isKhoa = ds.scope === 'KHOA' && isHeadOnly(ds.curUser);
        const updatedStr = formatUpdatedDateVN();
        const docDateLine = buildDocDateLine();
        const headName = (ds.headObj && formatFullLecturerName(ds.headObj)) || 'TS. Lê Văn Minh';

        // ---------- 1A. BẢN TỔNG HỢP TOÀN KHOA (KHỔ NGANG A4 — CHỈ TRƯỞNG KHOA) ----------
        if (isKhoa) {
            const classMap = {
                '__OTHER__': { key: '__OTHER__', label: 'Khác', isOther: true, num: 999999, suf: '' }
            };
            const perGvCls = {};
            const perGvCnl = {};
            const perGvOther = {};

            ds.rows.forEach(function (r) {
                perGvCls[r.id] = {};
                perGvCnl[r.id] = 0;
                perGvOther[r.id] = 0;
            });

            ds.directRows.forEach(function (d) {
                const ci = parseClassInfo(d.className);
                classMap[ci.key] = ci;
                if (!perGvCls[d.gvId]) perGvCls[d.gvId] = {};
                perGvCls[d.gvId][ci.key] = (perGvCls[d.gvId][ci.key] || 0) + (Number(d.hours) || 0);
            });

            ds.convRows.forEach(function (cv) {
                const lg = cv.lg || {};
                const rawCls = (lg.qdCalc && lg.qdCalc.className) || lg.className || '';
                const ci = parseClassInfo(rawCls);
                classMap[ci.key] = ci;
                if (!perGvCls[cv.gvId]) perGvCls[cv.gvId] = {};
                const h = Number(cv.hours) || 0;
                perGvCls[cv.gvId][ci.key] = (perGvCls[cv.gvId][ci.key] || 0) + h;
                if (cv.group === 'Chủ nhiệm Lớp') perGvCnl[cv.gvId] = (perGvCnl[cv.gvId] || 0) + h;
                else perGvOther[cv.gvId] = (perGvOther[cv.gvId] || 0) + h;
            });

            const classCols = Object.values(classMap).sort(compareClassInfo);
            const classSums = {};
            classCols.forEach(function (c) { classSums[c.key] = 0; });

            let sumDirect = 0;
            let sumCnl = 0;
            let sumOtherConv = 0;
            let sumConvTotal = 0;
            let sumGrand = 0;
            let sumQuota = 0;

            const bodyRows = ds.rows.length
                ? ds.rows.map(function (r, idx) {
                    const clsMapGv = perGvCls[r.id] || {};
                    const cnl = Math.round((perGvCnl[r.id] || 0) * 100) / 100;
                    const oth = Math.round((perGvOther[r.id] || 0) * 100) / 100;
                    const qd = Math.round((cnl + oth) * 100) / 100;
                    const dir = Math.round((Number(r.directHours) || 0) * 100) / 100;
                    const tot = Math.round((dir + qd) * 100) / 100;
                    const qVal = Math.round((Number(r.quotas.gd) || 0) * 10) / 10;
                    const diff = Math.round((tot - qVal) * 100) / 100;

                    sumDirect += dir;
                    sumCnl += cnl;
                    sumOtherConv += oth;
                    sumConvTotal += qd;
                    sumGrand += tot;
                    sumQuota += qVal;

                    const classCells = classCols.map(function (c) {
                        const v = Math.round((clsMapGv[c.key] || 0) * 100) / 100;
                        classSums[c.key] += v;
                        return '<td class="af-align-center">' + (v > 0 ? fmtPdfNum(v, 0, 2) : '<span class="af-zero-muted">0</span>') + '</td>';
                    }).join('');

                    return (
                        '<tr>' +
                            '<td class="af-align-center">' + (idx + 1) + '</td>' +
                            '<td class="af-align-left"><strong>' + esc(formatCleanNameForPdf(r.gv) || r.name) + '</strong></td>' +
                            '<td class="af-align-center">' + esc(formatShortPosRank(r.gv)) + '</td>' +
                            classCells +
                            '<td class="af-align-center">' + fmtPdfNum(dir, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(cnl, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(oth, 0, 2) + '</td>' +
                            '<td class="af-align-center"><strong>' + fmtPdfNum(qd, 0, 2) + '</strong></td>' +
                            '<td class="af-align-center"><strong>' + fmtPdfNum(tot, 0, 2) + '</strong></td>' +
                            '<td class="af-align-center">' + fmtPdfNum(qVal, 0, 1) + '</td>' +
                            '<td class="af-align-center">' + fmtDiffHTML(diff, '') + '</td>' +
                        '</tr>'
                    );
                }).join('')
                : '<tr><td colspan="' + (10 + classCols.length) + '" class="af-empty-td">Chưa có dữ liệu giảng viên cơ hữu.</td></tr>';

            // Tính độ rộng cột tự động chuẩn 100%
            const sttW = 2.6;
            const nameW = 11.4;
            const posW = 5.0;
            const tailW = [5.6, 5.4, 5.2, 5.4, 6.0, 5.4, 5.8];
            const tailSum = tailW.reduce(function (a, b) { return a + b; }, 0);
            const clsPool = Math.max(8, 100 - sttW - nameW - posW - tailSum);
            const eachCls = Math.round((clsPool / Math.max(1, classCols.length)) * 100) / 100;
            const clsWidths = classCols.map(function () { return eachCls; });
            if (clsWidths.length) {
                const usedCls = clsWidths.reduce(function (a, b) { return a + b; }, 0);
                clsWidths[clsWidths.length - 1] = Math.round((clsWidths[clsWidths.length - 1] + (clsPool - usedCls)) * 100) / 100;
            }
            const initWidths = [sttW, nameW, posW].concat(clsWidths, tailW);
            const tblCls = classCols.length >= 6 ? 'a4-table af-ultra-wide-cols' : 'a4-table af-wide-cols';

            const sumClassCells = classCols.map(function (c) {
                return '<td class="af-align-center"><strong>' + fmtPdfNum(classSums[c.key], 0, 2) + '</strong></td>';
            }).join('');
            const sumDiff = Math.round((sumGrand - sumQuota) * 100) / 100;

            return (
                buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
                '<div class="a4-title">BẢNG TỔNG HỢP GIỜ GIẢNG TRUNG CẤP LÝ LUẬN CHÍNH TRỊ NĂM ' + esc(workYear) + '</div>' +
                '<div class="a4-sub" style="font-style:italic;">(Tổng hợp toàn Khoa — ' + ds.rows.length + ' GV cơ hữu, tính 100% giờ chủ nhiệm lớp · Cập nhật ' + esc(updatedStr) + ')</div>' +
                '<table class="' + tblCls + '" data-af-init-widths="' + esc(JSON.stringify(initWidths)) + '">' +
                    '<thead>' +
                        '<tr>' +
                            '<th rowspan="2">STT</th>' +
                            '<th rowspan="2">HỌ VÀ TÊN</th>' +
                            '<th rowspan="2">Chức vụ / Ngạch</th>' +
                            '<th colspan="' + classCols.length + '">SỐ GIỜ THỰC HIỆN Ở CÁC LỚP (GIỜ)</th>' +
                            '<th colspan="4">CHI TIẾT GIỜ GIẢNG VÀ QUY ĐỔI</th>' +
                            '<th colspan="3">THỰC HIỆN NGHĨA VỤ NĂM ' + esc(workYear) + '</th>' +
                        '</tr>' +
                        '<tr>' +
                            classCols.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('') +
                            '<th>Giảng bài, báo cáo</th>' +
                            '<th>Chủ nhiệm lớp (100%)</th>' +
                            '<th>Quy đổi khác</th>' +
                            '<th>Tổng giờ quy đổi</th>' +
                            '<th>Tổng số giờ TCLLCT</th>' +
                            '<th>Giờ nghĩa vụ</th>' +
                            '<th>Giờ vượt/thiếu</th>' +
                        '</tr>' +
                    '</thead>' +
                    '<tbody>' +
                        bodyRows +
                        '<tr class="af-row-total">' +
                            '<td class="af-align-center">Σ</td>' +
                            '<td class="af-align-center"><strong>TỔNG CỘNG</strong></td>' +
                            '<td class="af-align-center">' + ds.rows.length + ' GV</td>' +
                            sumClassCells +
                            '<td class="af-align-center">' + fmtPdfNum(sumDirect, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(sumCnl, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(sumOtherConv, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(sumConvTotal, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(sumGrand, 0, 2) + '</td>' +
                            '<td class="af-align-center">' + fmtPdfNum(sumQuota, 0, 1) + '</td>' +
                            '<td class="af-align-center">' + fmtDiffHTML(sumDiff, '') + '</td>' +
                        '</tr>' +
                    '</tbody>' +
                '</table>' +
                '<div class="af-note-line">Ghi chú: Dữ liệu tự động tổng hợp từ Lịch giảng <strong>Đã duyệt</strong> (' + ds.approvedSchedCnt + ' lịch; bỏ qua ' + ds.pendingSchedCnt + ' chờ duyệt, ' + ds.draftSchedCnt + ' nháp) và mục <em>"TỰ NHẬP GIỜ CÁ NHÂN"</em> (11 hạng mục quy đổi QCCTNB 2026). Không tính giảng viên kiêm giảng / mời ngoài.</div>' +
                '<div class="a4-footer-grid">' +
                    '<div style="text-align:center;">' +
                        '<div style="font-weight:700; text-transform:uppercase;">NGƯỜI LẬP BẢNG</div>' +
                        '<div style="font-style:italic; font-size:10pt;">(Ký, ghi họ và tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                    '</div>' +
                    '<div style="text-align:center;">' +
                        '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                        '<div style="font-weight:700; text-transform:uppercase;">TRƯỞNG KHOA XÂY DỰNG ĐẢNG</div>' +
                        '<div style="font-style:italic; font-size:10pt;">(Ký, ghi họ và tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }

        // ---------- 1B. BẢN KÊ KHAI GIỜ GIẢNG CÁ NHÂN (KHỔ NGANG A4 — 16 CỘT, 3 TẦNG) ----------
        const me = ds.rows[0];
        const meGv = me ? me.gv : ds.curUser;
        const meCleanName = formatCleanNameForPdf(meGv) || (me ? me.name : '');
        const meQuota = me ? (Number(me.quotas.gd) || 0) : 270;

        const byClass = {};
        const ensureClassBucket = function (rawCls) {
            const ci = parseClassInfo(rawCls);
            if (!byClass[ci.key]) {
                const conv = {};
                CONVERT_COLS.forEach(function (c) { conv[c.key] = 0; });
                byClass[ci.key] = {
                    info: ci,
                    hpList: [],
                    directHours: 0,
                    conv: conv
                };
            }
            return byClass[ci.key];
        };

        ds.directRows.forEach(function (d) {
            const b = ensureClassBucket(d.className);
            b.directHours += Number(d.hours) || 0;
            if (d.hp && b.hpList.indexOf(d.hp) < 0) b.hpList.push(d.hp);
        });

        ds.convRows.forEach(function (cv) {
            const lg = cv.lg || {};
            const rawCls = (lg.qdCalc && lg.qdCalc.className) || lg.className || '';
            const b = ensureClassBucket(rawCls);
            if (b.conv[cv.group] !== undefined) {
                b.conv[cv.group] += Number(cv.hours) || 0;
            }
        });

        const buckets = Object.values(byClass).sort(function (a, b) {
            return compareClassInfo(a.info, b.info);
        });

        let totDirect = 0;
        const totConv = {};
        CONVERT_COLS.forEach(function (c) { totConv[c.key] = 0; });
        let grandTotal = 0;

        const bodyRowsHTML = buckets.length
            ? buckets.map(function (b, idx) {
                let rowTotal = Number(b.directHours) || 0;
                totDirect += rowTotal;

                const convCells = CONVERT_COLS.map(function (c) {
                    const v = Number(b.conv[c.key]) || 0;
                    totConv[c.key] += v;
                    rowTotal += v;
                    return '<td class="af-align-center">' + fmtBlankIfZero(v) + '</td>';
                }).join('');

                grandTotal += rowTotal;
                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-center"><strong>' + esc(b.info.label) + '</strong></td>' +
                        '<td class="af-align-left">' + esc(b.hpList.join(', ')) + '</td>' +
                        '<td class="af-align-center">' + fmtBlankIfZero(b.directHours) + '</td>' +
                        convCells +
                        '<td class="af-align-center"><strong>' + fmtPdfNum(rowTotal, 0, 2) + '</strong></td>' +
                    '</tr>'
                );
            }).join('')
            : '<tr><td colspan="16" class="af-empty-td">Chưa có giờ giảng trực tiếp (từ Lịch giảng đã duyệt) hoặc giờ quy đổi (từ mục "TỰ NHẬP GIỜ CÁ NHÂN").</td></tr>';

        const diffVal = Math.round((grandTotal - meQuota) * 100) / 100;
        const diffLbl = diffVal >= 0 ? 'Số giờ vượt' : 'Số giờ thiếu';
        const diffHtml = diffVal >= 0
            ? '<span class="af-diff-pos">' + fmtPdfNum(diffVal, 1, 2) + '</span>'
            : '<span class="af-diff-neg">' + fmtPdfNum(Math.abs(diffVal), 1, 2) + '</span>';

        const totalConvCells = CONVERT_COLS.map(function (c) {
            return '<td class="af-align-center"><strong>' + fmtPdfNum(totConv[c.key], 1, 2) + '</strong></td>';
        }).join('');

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
            '<div class="a4-title">BẢNG KÊ KHAI SỐ GIỜ THỰC HIỆN NĂM ' + esc(workYear) + '</div>' +
            '<div class="a4-sub">Chương trình đào tạo Trung cấp lý luận chính trị</div>' +
            '<div class="af-personal-meta">' +
                '<div class="af-personal-meta-row">' +
                    '<span>Họ và tên giảng viên: <strong>' + esc(meCleanName) + '</strong></span>' +
                    '<span>' + diffLbl + ': ' + diffHtml + '</span>' +
                '</div>' +
                '<div class="af-personal-meta-row">' +
                    '<span>Đơn vị tính quy đổi: <strong>' + fmtPdfNum(meQuota, 0, 1) + ' giờ chuẩn</strong></span>' +
                    '<span>Cập nhật: <strong>' + esc(updatedStr) + '</strong></span>' +
                '</div>' +
            '</div>' +
            '<table class="a4-table af-wide-cols" data-af-init-widths="' + esc(JSON.stringify(GIOGIANG_PERSONAL_WIDTHS)) + '">' +
                '<thead>' +
                    '<tr>' +
                        '<th rowspan="3">STT</th>' +
                        '<th rowspan="3">TÊN LỚP</th>' +
                        '<th colspan="13">NỘI DUNG THỰC HIỆN</th>' +
                        '<th rowspan="3">Tổng số giờ</th>' +
                    '</tr>' +
                    '<tr>' +
                        '<th colspan="2">Giảng bài, báo cáo</th>' +
                        '<th rowspan="2">Ra đề thi</th>' +
                        '<th rowspan="2">Coi thi, Giám sát thi</th>' +
                        '<th rowspan="2">Hướng dẫn đi NCTT</th>' +
                        '<th rowspan="2">Chấm thi</th>' +
                        '<th rowspan="2">Chấm bài thu hoạch</th>' +
                        '<th rowspan="2">Hướng dẫn KL</th>' +
                        '<th colspan="2">HĐT tốt nghiệp</th>' +
                        '<th colspan="2">HĐT chấm KL</th>' +
                        '<th rowspan="2">Chủ nhiệm lớp</th>' +
                    '</tr>' +
                    '<tr>' +
                        '<th>Học phần</th>' +
                        '<th>Số giờ</th>' +
                        '<th>Ủy viên</th>' +
                        '<th>Chấm thi TN</th>' +
                        '<th>Ủy viên</th>' +
                        '<th>Chấm KL</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' +
                    bodyRowsHTML +
                    '<tr class="af-row-total">' +
                        '<td colspan="3" class="af-align-center"><strong>TỔNG CỘNG</strong></td>' +
                        '<td class="af-align-center"><strong>' + fmtPdfNum(totDirect, 1, 2) + '</strong></td>' +
                        totalConvCells +
                        '<td class="af-align-center"><strong>' + fmtPdfNum(grandTotal, 1, 2) + '</strong></td>' +
                    '</tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="af-note-line">Ghi chú: Tự động gom theo từng lớp từ Lịch giảng <strong>Đã duyệt</strong> và mục <em>"TỰ NHẬP GIỜ CÁ NHÂN"</em> (11 hạng mục quy đổi QCCTNB 2026). Ô bằng 0 để trống ở từng dòng lớp.</div>' +
            '<div class="a4-footer-grid">' +
                '<div></div>' +
                '<div style="text-align:center;">' +
                    '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                    '<div style="font-weight:700;">Người kê khai</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi họ và tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(meCleanName) + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    // 2. MẪU NCKH — KHỔ DỌC (PORTRAIT A4) KHỚP ĐÚNG MẪU KÊ KHAI NCKH 2026
    function buildNckhHTML(ds) {
        const workYear = getWorkingYear();
        const isKhoa = ds.scope === 'KHOA' && isHeadOnly(ds.curUser);
        const groups = getNckhGroups();
        const docDateLine = buildDocDateLine();
        const headName = (ds.headObj && formatFullLecturerName(ds.headObj)) || 'Trưởng khoa';

        if (isKhoa) {
            const perGvGrp = {};
            ds.rows.forEach(function (r) {
                perGvGrp[r.id] = { I: 0, II: 0, III: 0, IV: 0, V: 0, VI: 0 };
            });
            ds.nckhRows.forEach(function (item) {
                const meta = lookupNckhMeta(item.lg);
                if (!perGvGrp[item.gvId]) perGvGrp[item.gvId] = { I: 0, II: 0, III: 0, IV: 0, V: 0, VI: 0 };
                perGvGrp[item.gvId][meta.groupId] = (perGvGrp[item.gvId][meta.groupId] || 0) + (Number(item.hours) || 0);
            });

            let sumQ = 0, sumH = 0;
            const grpSums = { I: 0, II: 0, III: 0, IV: 0, V: 0, VI: 0 };

            const sumRows = ds.rows.map(function (r, idx) {
                const gMap = perGvGrp[r.id] || { I: 0, II: 0, III: 0, IV: 0, V: 0, VI: 0 };
                groups.forEach(function (g) { grpSums[g.id] += gMap[g.id] || 0; });
                const diff = r.nckhHours - r.quotas.nckh;
                sumQ += r.quotas.nckh;
                sumH += r.nckhHours;
                const evalTxt = diff >= 0 ? 'Đạt' : ('Thiếu ' + fmtPdfNum(Math.abs(diff), 0, 1) + 'h');
                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-left"><strong>' + esc(formatCleanNameForPdf(r.gv) || r.name) + '</strong></td>' +
                        '<td class="af-align-right">' + fmtPdfNum(r.quotas.nckh, 0, 1) + '</td>' +
                        groups.map(function (g) {
                            return '<td class="af-align-right">' + fmtBlankIfZero(gMap[g.id]) + '</td>';
                        }).join('') +
                        '<td class="af-align-right"><strong>' + fmtPdfNum(r.nckhHours, 0, 1) + '</strong></td>' +
                        '<td class="af-align-right">' + fmtDiffHTML(diff, '') + '</td>' +
                        '<td class="af-align-center" style="color:' + (diff >= 0 ? '#166534' : '#991B1B') + '; font-weight:700;">' + evalTxt + '</td>' +
                    '</tr>'
                );
            }).join('');

            const detailBody = ds.nckhRows.length
                ? ds.nckhRows.map(function (item, idx) {
                    const lg = item.lg;
                    const meta = lookupNckhMeta(lg);
                    return (
                        '<tr>' +
                            '<td class="af-align-center">' + (idx + 1) + '</td>' +
                            '<td class="af-align-left">' + esc(formatCleanNameForPdf({ name: item.gvName }) || item.gvName) + '</td>' +
                            '<td class="af-align-center">' + esc(meta.groupId) + '</td>' +
                            '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                            '<td class="af-align-center">' + esc(meta.code) + '</td>' +
                            '<td class="af-align-center">' + meta.people + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(meta.stdHours, 0, 1) + '</td>' +
                            '<td class="af-align-right"><strong>' + fmtPdfNum(item.hours, 0, 1) + '</strong></td>' +
                            '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                        '</tr>'
                    );
                }).join('')
                : '<tr><td colspan="9" class="af-empty-td">Chưa có công trình NCKH nào được kê khai trong mục "TỰ NHẬP GIỜ CÁ NHÂN".</td></tr>';

            return (
                buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
                '<div class="a4-title">BẢNG TỔNG HỢP GIỜ NGHIÊN CỨU KHOA HỌC TOÀN KHOA NĂM ' + esc(workYear) + '</div>' +
                '<div class="a4-sub">Phạm vi: Toàn Khoa (' + ds.rows.length + ' GV cơ hữu — Chỉ Trưởng khoa xem) &nbsp;|&nbsp; <em>Liên kết tự động từ 35 mã NCKH (Tự nhập giờ cá nhân)</em></div>' +
                '<div class="af-section-hdr">I. TỔNG HỢP THEO 6 NHÓM LOẠI HÌNH (I – VI) &amp; ĐỊNH MỨC</div>' +
                '<table class="a4-table af-ultra-compact-cols" data-af-init-widths="' + esc(JSON.stringify([4, 17, 7.5, 7, 7, 7.5, 7, 6.5, 7, 8.5, 9, 12])) + '">' +
                    '<thead><tr><th>STT</th><th>Họ và tên</th><th>Định mức</th>' +
                    groups.map(function (g) { return '<th>' + esc(g.short) + '</th>'; }).join('') +
                    '<th>Tổng kê khai</th><th>Chênh lệch</th><th>Đánh giá</th></tr></thead>' +
                    '<tbody>' + sumRows +
                        '<tr class="af-row-total"><td colspan="2" class="af-align-center"><strong>TỔNG CỘNG TOÀN KHOA</strong></td>' +
                        '<td class="af-align-right">' + fmtPdfNum(sumQ, 0, 1) + '</td>' +
                        groups.map(function (g) { return '<td class="af-align-right">' + fmtPdfNum(grpSums[g.id], 0, 1) + '</td>'; }).join('') +
                        '<td class="af-align-right">' + fmtPdfNum(sumH, 0, 1) + '</td>' +
                        '<td class="af-align-right">' + fmtDiffHTML(sumH - sumQ, '') + '</td>' +
                        '<td class="af-align-center">—</td></tr>' +
                    '</tbody>' +
                '</table>' +
                '<div class="af-section-hdr">II. CHI TIẾT CÔNG TRÌNH, BÀI VIẾT, ĐỀ TÀI TOÀN KHOA (' + ds.nckhRows.length + ' sản phẩm)</div>' +
                '<table class="a4-table af-ultra-compact-cols" data-af-init-widths="' + esc(JSON.stringify([4, 13, 5, 25, 11, 6, 7.5, 7.5, 21])) + '">' +
                    '<thead><tr><th>STT</th><th>Giảng viên</th><th>Nhóm</th><th>Tên công trình / sản phẩm</th><th>Mã tính</th><th>Số người</th><th>Giờ chuẩn</th><th>Thực nhận</th><th>Minh chứng</th></tr></thead>' +
                    '<tbody>' + detailBody + '</tbody>' +
                '</table>' +
                buildSignatureFooterHTML(ds, false)
            );
        }

        const me = ds.rows[0];
        const meGv = me ? me.gv : ds.curUser;
        const meName = me ? me.name : (meGv ? formatFullLecturerName(meGv) : '');
        const meRoleStr = String((meGv && meGv.role) || '');
        const mePos = (meGv && meGv.isHead) ? 'Trưởng khoa' : (/phó trưởng khoa/i.test(meRoleStr) ? 'Phó Trưởng khoa' : 'Không');
        const meRank = (meGv && (/\bGVC\b/i.test(String(meGv.rank || '')) || /\bGVC\b/i.test(String(meGv.name || '')))) ? 'Giảng viên chính' : 'Giảng viên';
        const meQuota = me ? Number(me.quotas.nckh) || 0 : 0;
        const meTotal = me ? Number(me.nckhHours) || 0 : 0;
        const meDiff = Math.round((meTotal - meQuota) * 100) / 100;

        const bucketByGrp = { I: [], II: [], III: [], IV: [], V: [], VI: [] };
        ds.nckhRows.forEach(function (item) {
            const meta = lookupNckhMeta(item.lg);
            if (!bucketByGrp[meta.groupId]) bucketByGrp[meta.groupId] = [];
            bucketByGrp[meta.groupId].push({ item: item, meta: meta });
        });

        let runningStt = 0;
        const bodyParts = [];
        groups.forEach(function (g) {
            bodyParts.push('<tr class="af-group-row"><td colspan="9">' + esc(g.title) + '</td></tr>');
            const list = bucketByGrp[g.id] || [];
            if (!list.length) {
                bodyParts.push('<tr class="af-blank-row"><td colspan="9" class="af-align-center" style="font-style:italic; font-size:7.6pt;">(Chưa kê khai công trình thuộc nhóm ' + esc(g.id) + ')</td></tr>');
            } else {
                list.forEach(function (entry) {
                    runningStt++;
                    const lg = entry.item.lg;
                    const meta = entry.meta;
                    bodyParts.push(
                        '<tr>' +
                            '<td class="af-align-center">' + runningStt + '</td>' +
                            '<td class="af-align-left">' + esc(meta.type) + '</td>' +
                            '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                            '<td class="af-align-left">' + esc(meta.task) + '</td>' +
                            '<td class="af-align-center"><strong>' + esc(meta.code) + '</strong></td>' +
                            '<td class="af-align-center">' + meta.people + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(meta.stdHours, 0, 1) + '</td>' +
                            '<td class="af-align-right"><strong>' + fmtPdfNum(entry.item.hours, 0, 2) + '</strong></td>' +
                            '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                        '</tr>'
                    );
                });
            }
        });

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
            '<div class="a4-title">BẢNG KÊ GIỜ NGHIÊN CỨU KHOA HỌC CÁ NHÂN NĂM ' + esc(workYear) + '</div>' +
            '<table class="af-meta-table">' +
                '<tbody>' +
                    '<tr>' +
                        '<td class="af-mlbl" style="width:19%;">Họ và tên:</td><td style="width:33%;"><strong>' + esc(meName) + '</strong></td>' +
                        '<td class="af-mlbl" style="width:17%;">Chức vụ:</td><td style="width:31%;">' + esc(mePos) + '</td>' +
                    '</tr>' +
                    '<tr>' +
                        '<td class="af-mlbl">Khoa/phòng:</td><td>Xây dựng Đảng</td>' +
                        '<td class="af-mlbl">Chức danh:</td><td>' + esc(meRank) + '</td>' +
                    '</tr>' +
                    '<tr>' +
                        '<td class="af-mlbl">Định mức giờ (đã giảm trừ):</td><td><strong>' + fmtPdfNum(meQuota, 0, 1) + '</strong></td>' +
                        '<td class="af-mlbl">Tổng giờ kê khai:</td><td><strong>' + fmtPdfNum(meTotal, 0, 2) + '</strong> &nbsp;|&nbsp; Chênh lệch (-thiếu/+dư): ' + fmtDiffHTML(meDiff, '') + '</td>' +
                    '</tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="af-usage-box">' +
                '<strong>Cách sử dụng:</strong> Kê khai tại mục <em>"TỰ NHẬP GIỜ CÁ NHÂN → GIỜ NCKH"</em> (chọn nhóm I–VI, mã tính trong 35 mã chuẩn 2026, tên công trình, số người chia giờ, minh chứng). ' +
                '<strong>Lưu ý:</strong> Giờ thực nhận = Giờ chuẩn/SP ÷ Số người chia giờ; Tổng giờ kê khai và chênh lệch được tính tự động.' +
            '</div>' +
            '<table class="a4-table af-ultra-compact-cols" data-af-init-widths="' + esc(JSON.stringify([4, 11, 20, 17, 10, 6.5, 7.5, 7.5, 16.5])) + '">' +
                '<thead>' +
                    '<tr>' +
                        '<th>STT</th>' +
                        '<th>LOẠI HÌNH</th>' +
                        '<th>TÊN CÔNG TRÌNH / SẢN PHẨM</th>' +
                        '<th>NHIỆM VỤ / CHỨC DANH THAM GIA</th>' +
                        '<th>MÃ TÍNH</th>' +
                        '<th>Số người chia giờ</th>' +
                        '<th>Giờ chuẩn/SP</th>' +
                        '<th>Giờ thực nhận</th>' +
                        '<th>Minh chứng (QĐ nghiệm thu; tên sách, năm XB; Tạp chí; link...)</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' +
                    bodyParts.join('') +
                    '<tr class="af-row-total">' +
                        '<td colspan="7" class="af-align-center"><strong>TỔNG GIỜ NGHIÊN CỨU KHOA HỌC CÁ NHÂN</strong></td>' +
                        '<td class="af-align-right"><strong>' + fmtPdfNum(meTotal, 1, 2) + '</strong></td>' +
                        '<td class="af-align-center">' + (meDiff >= 0 ? ('<span class="af-diff-pos">Đạt (+' + fmtPdfNum(meDiff, 0, 1) + 'h)</span>') : ('<span class="af-diff-neg">Thiếu ' + fmtPdfNum(Math.abs(meDiff), 0, 1) + 'h</span>')) + '</td>' +
                    '</tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="a4-footer-grid">' +
                '<div style="text-align:center;">' +
                    '<div style="font-weight:700; text-transform:uppercase;">XÁC NHẬN CỦA TRƯỞNG KHOA/PHÒNG</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                '</div>' +
                '<div style="text-align:center;">' +
                    '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                    '<div style="font-weight:700; text-transform:uppercase;">NGƯỜI KÊ KHAI</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(meName) + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    // 3. MẪU NCTT — KHỔ DỌC (PORTRAIT A4) KHỚP ĐÚNG MẪU THỐNG KÊ NCTT 2026
    function buildNcttHTML(ds) {
        const workYear = getWorkingYear();
        const isKhoa = ds.scope === 'KHOA' && isHeadOnly(ds.curUser);
        const docDateLine = buildDocDateLine();
        const headName = (ds.headObj && formatFullLecturerName(ds.headObj)) || 'Trưởng khoa';

        if (isKhoa) {
            let sumQ = 0, sumTrips = 0, sumDays = 0, sumMiss = 0, sumOver = 0;

            const sumRows = ds.rows.map(function (r, idx) {
                const miss = Math.max(0, r.quotas.nctt - r.ncttDays);
                const over = Math.max(0, r.ncttDays - r.quotas.nctt);
                sumQ += r.quotas.nctt;
                sumTrips += r.ncttTrips;
                sumDays += r.ncttDays;
                sumMiss += miss;
                sumOver += over;
                const evalTxt = r.ncttDays >= r.quotas.nctt
                    ? (over > 0 ? ('VƯỢT ' + fmtPdfNum(over, 0, 1) + ' NGÀY') : 'ĐẠT ĐỊNH MỨC')
                    : ('THIẾU ' + fmtPdfNum(miss, 0, 1) + ' NGÀY');
                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-left"><strong>' + esc(formatCleanNameForPdf(r.gv) || r.name) + '</strong></td>' +
                        '<td class="af-align-center">' + esc(formatShortPosRank(r.gv)) + '</td>' +
                        '<td class="af-align-center">' + fmtPdfNum(r.quotas.nctt, 0, 0) + '</td>' +
                        '<td class="af-align-center">' + r.ncttTrips + '</td>' +
                        '<td class="af-align-center"><strong>' + fmtPdfNum(r.ncttDays, 0, 1) + '</strong></td>' +
                        '<td class="af-align-center">' + (miss > 0 ? '<span class="af-diff-neg">' + fmtPdfNum(miss, 0, 1) + '</span>' : '0') + '</td>' +
                        '<td class="af-align-center">' + (over > 0 ? '<span class="af-diff-pos">' + fmtPdfNum(over, 0, 1) + '</span>' : '0') + '</td>' +
                        '<td class="af-align-center" style="font-weight:700; color:' + (r.ncttDays >= r.quotas.nctt ? '#166534' : '#991B1B') + ';">' + evalTxt + '</td>' +
                    '</tr>'
                );
            }).join('');

            const detailBody = ds.ncttRows.length
                ? ds.ncttRows.map(function (item, idx) {
                    const lg = item.lg;
                    return (
                        '<tr>' +
                            '<td class="af-align-center">' + (idx + 1) + '</td>' +
                            '<td class="af-align-left">' + esc(formatCleanNameForPdf({ name: item.gvName }) || item.gvName) + '</td>' +
                            '<td class="af-align-left">' + esc(lg.location || lg.place || '—') + '</td>' +
                            '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                            '<td class="af-align-center">' + esc(fmtDateVN(item.fromDate)) + '</td>' +
                            '<td class="af-align-center">' + esc(fmtDateVN(item.toDate)) + '</td>' +
                            '<td class="af-align-center"><strong>' + fmtPdfNum(item.days, 0, 1) + '</strong></td>' +
                            '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                            '<td class="af-align-left">' + esc(lg.notes || '') + '</td>' +
                        '</tr>'
                    );
                }).join('')
                : '<tr><td colspan="9" class="af-empty-td">Chưa có đợt Nghiên cứu thực tế nào được kê khai trong mục "TỰ NHẬP GIỜ CÁ NHÂN".</td></tr>';

            return (
                buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
                '<div class="a4-title">BẢNG TỔNG HỢP NGHIÊN CỨU THỰC TẾ TOÀN KHOA NĂM ' + esc(workYear) + '</div>' +
                '<div class="a4-sub">Phạm vi: Toàn Khoa (' + ds.rows.length + ' GV cơ hữu — Chỉ Trưởng khoa xem) &nbsp;|&nbsp; <em>Liên kết tự động từ Tự nhập giờ cá nhân</em></div>' +
                '<div class="af-section-hdr">I. TỔNG HỢP KẾT QUẢ THỰC HIỆN ĐỊNH MỨC NCTT</div>' +
                '<table class="a4-table af-compact-cols" data-af-init-widths="' + esc(JSON.stringify([4.5, 22, 12, 9, 7.5, 9.5, 9.5, 9.5, 16.5])) + '">' +
                    '<thead><tr><th>STT</th><th>Họ và tên</th><th>Chức vụ / Ngạch</th><th>Định mức</th><th>Số đợt</th><th>Tổng ngày</th><th>Còn thiếu</th><th>Vượt ĐM</th><th>Kết quả đánh giá</th></tr></thead>' +
                    '<tbody>' + sumRows +
                        '<tr class="af-row-total"><td colspan="3" class="af-align-center"><strong>TỔNG CỘNG TOÀN KHOA</strong></td><td class="af-align-center">' + fmtPdfNum(sumQ, 0, 0) + '</td><td class="af-align-center">' + sumTrips + '</td><td class="af-align-center">' + fmtPdfNum(sumDays, 0, 1) + '</td><td class="af-align-center">' + fmtPdfNum(sumMiss, 0, 1) + '</td><td class="af-align-center">' + fmtPdfNum(sumOver, 0, 1) + '</td><td class="af-align-center">—</td></tr>' +
                    '</tbody>' +
                '</table>' +
                '<div class="af-section-hdr">II. CHI TIẾT TỪNG ĐỊA ĐIỂM, ĐỢT NGHIÊN CỨU TOÀN KHOA (' + ds.ncttRows.length + ' dòng)</div>' +
                '<table class="a4-table af-ultra-compact-cols" data-af-init-widths="' + esc(JSON.stringify([4, 13, 12.5, 20, 9, 9, 6, 17.5, 9])) + '">' +
                    '<thead><tr><th>STT</th><th>Giảng viên</th><th>Địa điểm</th><th>Chủ đề / nội dung</th><th>Từ ngày</th><th>Đến ngày</th><th>Số ngày</th><th>Minh chứng (số KH/QĐ/CV)</th><th>Ghi chú</th></tr></thead>' +
                    '<tbody>' + detailBody + '</tbody>' +
                '</table>' +
                buildSignatureFooterHTML(ds, false)
            );
        }

        const me = ds.rows[0];
        const meGv = me ? me.gv : ds.curUser;
        const meId = me ? me.id : (meGv ? meGv.id : '');
        const meName = me ? me.name : (meGv ? formatFullLecturerName(meGv) : '');
        const meRoleStr = String((meGv && meGv.role) || '');
        const meRankLabel = (meGv && (/\bGVC\b/i.test(String(meGv.rank || '')) || /\bGVC\b/i.test(String(meGv.name || '')))) ? 'Giảng viên chính' : 'Giảng viên';
        const mePosText = (meGv && meGv.isHead) ? ('Trưởng khoa (' + meRankLabel + ')') : (/phó trưởng khoa/i.test(meRoleStr) ? ('Phó Trưởng khoa (' + meRankLabel + ')') : meRankLabel);
        const quota = me ? Number(me.quotas.nctt) || 0 : 0;
        const totalDays = me ? Number(me.ncttDays) || 0 : 0;
        const missDays = Math.max(0, quota - totalDays);
        const overDays = Math.max(0, totalDays - quota);
        const evalText = totalDays >= quota
            ? (overDays > 0 ? ('VƯỢT ' + fmtPdfNum(overDays, 0, 1) + ' NGÀY') : 'ĐẠT ĐỊNH MỨC')
            : ('THIẾU ' + fmtPdfNum(missDays, 0, 1) + ' NGÀY');
        const evalColor = totalDays >= quota ? '#166534' : '#991B1B';

        let planNo = (ds.ncttPlans && meId && ds.ncttPlans[meId]) ? String(ds.ncttPlans[meId]) : '';
        if (!planNo) {
            const foundPlan = ds.ncttRows.find(function (x) { return x.lg && x.lg.ncttPlanNo; });
            if (foundPlan) planNo = String(foundPlan.lg.ncttPlanNo);
        }

        const detailRowsArr = ds.ncttRows.map(function (item, idx) {
            const lg = item.lg;
            return (
                '<tr>' +
                    '<td class="af-align-center">' + (idx + 1) + '</td>' +
                    '<td class="af-align-left">' + esc(lg.location || lg.place || '—') + '</td>' +
                    '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                    '<td class="af-align-center">' + esc(fmtDateVN(item.fromDate)) + '</td>' +
                    '<td class="af-align-center">' + esc(fmtDateVN(item.toDate)) + '</td>' +
                    '<td class="af-align-center"><strong>' + fmtPdfNum(item.days, 0, 1) + '</strong></td>' +
                    '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                    '<td class="af-align-left">' + esc(lg.notes || '') + '</td>' +
                '</tr>'
            );
        });
        for (let b = detailRowsArr.length + 1; b <= 7; b++) {
            detailRowsArr.push(
                '<tr class="af-blank-row">' +
                    '<td class="af-align-center">' + b + '</td>' +
                    '<td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>' +
                '</tr>'
            );
        }

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
            '<div class="a4-title">BẢNG THỐNG KÊ NGHIÊN CỨU THỰC TẾ CỦA GIẢNG VIÊN NĂM ' + esc(workYear) + '</div>' +
            '<table class="af-meta-table">' +
                '<tbody>' +
                    '<tr>' +
                        '<td class="af-mlbl" style="width:17%;">Họ và tên:</td><td style="width:33%;"><strong>' + esc(meName) + '</strong></td>' +
                        '<td class="af-mlbl" style="width:17%;">Chức vụ:</td><td style="width:33%;">' + esc(mePosText) + '</td>' +
                    '</tr>' +
                    '<tr>' +
                        '<td class="af-mlbl">Khoa:</td><td>Khoa Xây dựng Đảng</td>' +
                        '<td class="af-mlbl">Năm kê khai:</td><td><strong>' + esc(workYear) + '</strong></td>' +
                    '</tr>' +
                    '<tr>' +
                        '<td class="af-mlbl">Định mức:</td><td><strong>' + fmtPdfNum(quota, 0, 0) + '</strong> ngày</td>' +
                        '<td class="af-mlbl">Kế hoạch cá nhân:</td><td>' + (planNo ? esc(planNo) : '<em>(chưa nhập số KH)</em>') + '</td>' +
                    '</tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="af-usage-box">' +
                '<strong>LƯU Ý:</strong> Mỗi dòng là 01 địa điểm trong 01 đợt; nhập đủ ngày bắt đầu và kết thúc tại mục <em>"TỰ NHẬP GIỜ CÁ NHÂN → NGÀY NCTT"</em>. ' +
                'Số ngày tính cả hai ngày; không kê khai trùng ngày giữa các dòng; bổ sung văn bản kế hoạch khoa, công văn đi; các ô tổng hợp còn lại tự động.' +
            '</div>' +
            '<div class="af-section-hdr">I. KÊ KHAI TỪNG ĐỊA ĐIỂM, ĐỢT NGHIÊN CỨU</div>' +
            '<table class="a4-table af-compact-cols" data-af-init-widths="' + esc(JSON.stringify([4.5, 14, 24.5, 10, 10, 7, 19, 11])) + '">' +
                '<thead>' +
                    '<tr>' +
                        '<th>STT</th>' +
                        '<th>Địa điểm nghiên cứu</th>' +
                        '<th>Chủ đề / nội dung nghiên cứu</th>' +
                        '<th>Từ ngày</th>' +
                        '<th>Đến ngày</th>' +
                        '<th>Số ngày (tự tính)</th>' +
                        '<th>Minh chứng (số KH/QĐ/CV)</th>' +
                        '<th>Ghi chú</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' + detailRowsArr.join('') + '</tbody>' +
            '</table>' +
            '<div class="af-section-hdr">II. TỔNG HỢP KẾT QUẢ NGHIÊN CỨU THỰC TẾ</div>' +
            '<table class="a4-table af-nctt-summary-tbl" data-af-init-widths="' + esc(JSON.stringify([68, 32])) + '">' +
                '<tbody>' +
                    '<tr><td>Định mức phải thực hiện</td><td>' + fmtPdfNum(quota, 0, 0) + '</td></tr>' +
                    '<tr><td>Tổng số ngày đã kê khai</td><td>' + fmtPdfNum(totalDays, 0, 1) + '</td></tr>' +
                    '<tr><td>Số ngày còn thiếu</td><td style="color:' + (missDays > 0 ? '#991B1B' : '#000000') + ';">' + fmtPdfNum(missDays, 0, 1) + '</td></tr>' +
                    '<tr><td>Số ngày vượt định mức</td><td style="color:' + (overDays > 0 ? '#166534' : '#000000') + ';">' + fmtPdfNum(overDays, 0, 1) + '</td></tr>' +
                    '<tr class="af-row-total"><td><strong>Kết quả đánh giá</strong></td><td style="color:' + evalColor + ';"><strong>' + evalText + '</strong></td></tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="a4-footer-grid">' +
                '<div style="text-align:center;">' +
                    '<div style="font-weight:700; text-transform:uppercase;">NGƯỜI KÊ KHAI</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(meName) + '</div>' +
                '</div>' +
                '<div style="text-align:center;">' +
                    '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                    '<div style="font-weight:700; text-transform:uppercase;">TRƯỞNG KHOA XÁC NHẬN</div>' +
                    '<div style="font-style:italic; font-size:10pt;">(Ký, ghi rõ họ tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    // 4. MẪU DỰ GIỜ & TG — KHỔ DỌC (PORTRAIT A4)
    function buildDgtgHTML(ds) {
        const workYear = getWorkingYear();
        const isKhoa = ds.scope === 'KHOA' && isHeadOnly(ds.curUser);
        let sumQ = 0, sumDg = 0, sumTg = 0;

        const detailBody = ds.dgtgRows.length
            ? ds.dgtgRows.map(function (item, idx) {
                const lg = item.lg;
                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-center">' + esc(fmtDateVN(item.date)) + '</td>' +
                        (isKhoa ? '<td class="af-align-left">' + esc(item.gvName) + '</td>' : '') +
                        '<td class="af-align-center"><strong>' + esc(item.type) + '</strong></td>' +
                        '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                        '<td class="af-align-center"><strong>' + item.count + '</strong></td>' +
                        '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                    '</tr>'
                );
            }).join('')
            : '<tr><td colspan="' + (isKhoa ? 7 : 6) + '" class="af-empty-td">Chưa có buổi Dự giờ hoặc Thao giảng nào được nhập trong mục "TỰ NHẬP GIỜ CÁ NHÂN".</td></tr>';

        const sumRows = ds.rows.map(function (r, idx) {
            const total = r.dgCount + r.tgCount;
            const pct = r.quotas.dgtg > 0 ? (total / r.quotas.dgtg) * 100 : 0;
            sumQ += r.quotas.dgtg;
            sumDg += r.dgCount;
            sumTg += r.tgCount;
            return (
                '<tr>' +
                    '<td class="af-align-center">' + (idx + 1) + '</td>' +
                    '<td class="af-align-left"><strong>' + esc(r.name) + '</strong></td>' +
                    '<td class="af-align-center">' + fmtNum(r.quotas.dgtg, 0) + '</td>' +
                    '<td class="af-align-center">' + r.dgCount + '</td>' +
                    '<td class="af-align-center">' + r.tgCount + '</td>' +
                    '<td class="af-align-center"><strong>' + total + '</strong></td>' +
                    '<td class="af-align-right">' + fmtNum(pct, 1) + '%</td>' +
                    '<td class="af-align-center">' + (pct >= 100 ? 'Đạt' : 'Chưa đủ') + '</td>' +
                '</tr>'
            );
        }).join('');

        const detailWidths = isKhoa ? [5, 12, 18, 12, 29, 8, 16] : [6, 13, 14, 38, 10, 19];
        const sumTotal = sumDg + sumTg;
        const sumPct = sumQ > 0 ? (sumTotal / sumQ) * 100 : 0;

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG') +
            '<div class="a4-title">BẢNG TỔNG HỢP DỰ GIỜ &amp; THAO GIẢNG NĂM ' + esc(workYear) + '</div>' +
            '<div class="a4-sub">' + (isKhoa ? 'Phạm vi: Toàn Khoa (' + ds.rows.length + ' GV cơ hữu — Chỉ Trưởng khoa xem)' : 'Giảng viên: <strong>' + esc(ds.rows[0] ? ds.rows[0].name : '') + '</strong>') + ' &nbsp;|&nbsp; <em>Liên kết tự động từ Tự nhập giờ cá nhân</em></div>' +
            '<div class="af-section-hdr">I. CHI TIẾT CÁC LẦN DỰ GIỜ &amp; THAO GIẢNG</div>' +
            '<table class="a4-table" data-af-init-widths="' + esc(JSON.stringify(detailWidths)) + '">' +
                '<thead><tr><th>STT</th><th>Ngày</th>' + (isKhoa ? '<th>Giảng viên</th>' : '') + '<th>Phân loại</th><th>Tên bài giảng / Lớp / GV được dự</th><th>Số lần</th><th>Số phiếu / Minh chứng</th></tr></thead>' +
                '<tbody>' + detailBody + '</tbody>' +
            '</table>' +
            '<div class="af-section-hdr">II. TỔNG HỢP ĐỊNH MỨC &amp; ĐÁNH GIÁ</div>' +
            '<table class="a4-table af-compact-cols" data-af-init-widths="' + esc(JSON.stringify([6, 28, 11, 10, 11, 11, 11, 12])) + '">' +
                '<thead><tr><th>STT</th><th>Họ và tên</th><th>Định mức</th><th>Dự giờ</th><th>Thao giảng</th><th>Tổng TH</th><th>% Đạt</th><th>Đánh giá</th></tr></thead>' +
                '<tbody>' + sumRows +
                    (isKhoa ? '<tr class="af-row-total"><td colspan="2" class="af-align-center"><strong>TỔNG CỘNG TOÀN KHOA</strong></td><td class="af-align-center">' + fmtNum(sumQ, 0) + '</td><td class="af-align-center">' + sumDg + '</td><td class="af-align-center">' + sumTg + '</td><td class="af-align-center">' + sumTotal + '</td><td class="af-align-right">' + fmtNum(sumPct, 1) + '%</td><td class="af-align-center">—</td></tr>' : '') +
                '</tbody>' +
            '</table>' +
            buildSignatureFooterHTML(ds, !isKhoa)
        );
    }

    // =========================================================================
    // 7. CANH CỘT TỰ ĐỘNG, ĐỌC TIÊU ĐỀ ĐA TẦNG & KÉO TAY CỘT/HÀNG (SCALE-AWARE)
    // =========================================================================
    function getTableHeaderInfo(table) {
        const thead = table.querySelector('thead');
        if (!thead || !thead.rows.length) {
            const firstRow = table.rows[0];
            if (!firstRow) return { colCount: 0, labels: [] };
            let cnt = 0;
            const labels = [];
            Array.from(firstRow.cells).forEach(function (cell) {
                const cs = Math.max(1, cell.colSpan || 1);
                const txt = String(cell.textContent || '').replace(/\s+/g, ' ').trim();
                for (let k = 0; k < cs; k++) labels.push(txt);
                cnt += cs;
            });
            return { colCount: cnt, labels: labels };
        }

        const gridOcc = [];
        const leafLabels = [];
        let maxCols = 0;

        Array.from(thead.rows).forEach(function (row, rIdx) {
            if (!gridOcc[rIdx]) gridOcc[rIdx] = [];
            let cPos = 0;
            Array.from(row.cells).forEach(function (th) {
                while (gridOcc[rIdx][cPos]) cPos++;
                const rs = Math.max(1, th.rowSpan || 1);
                const cs = Math.max(1, th.colSpan || 1);
                const txt = String(th.textContent || '').replace(/\s+/g, ' ').trim();
                for (let r = 0; r < rs; r++) {
                    if (!gridOcc[rIdx + r]) gridOcc[rIdx + r] = [];
                    for (let c = 0; c < cs; c++) {
                        gridOcc[rIdx + r][cPos + c] = true;
                    }
                }
                if (cs === 1) leafLabels[cPos] = txt;
                else if (leafLabels[cPos] === undefined) leafLabels[cPos] = txt;
                cPos += cs;
                if (cPos > maxCols) maxCols = cPos;
            });
        });

        const labels = [];
        for (let i = 0; i < maxCols; i++) {
            labels.push(leafLabels[i] || '');
        }
        return { colCount: maxCols, labels: labels };
    }

    function getColumnSemanticSpec(label) {
        const s = String(label || '').toLowerCase();
        if (/^stt$|^#$/i.test(s)) return { w: 5.5, align: 'center' };
        if (/họ và tên|giảng viên/i.test(s)) return { w: 20, align: 'left' };
        if (/công trình|đề tài|bài viết|chủ đề|nội dung|bài giảng|nhiệm vụ/i.test(s)) return { w: 24, align: 'left' };
        if (/loại hình|địa điểm|cơ sở/i.test(s)) return { w: 14, align: 'left' };
        if (/minh chứng|số qđ|số phiếu|kh\/qđ\/cv/i.test(s)) return { w: 17, align: 'left' };
        if (/ghi chú/i.test(s)) return { w: 11, align: 'left' };
        if (/ngày|phân loại|mã|đánh giá|chức vụ|ngạch|nhóm|số người/i.test(s)) return { w: 9.5, align: 'center' };
        if (/định mức|thực hiện|giờ|tỷ lệ|%|thiếu|vượt|số đợt|số ct|số ngày|số lần|dự giờ|thao giảng|tổng|thực nhận/i.test(s)) {
            return { w: 9, align: 'right' };
        }
        return { w: 10, align: 'center' };
    }

    function computeNormalizedWidths(specs) {
        const sum = specs.reduce(function (acc, sp) { return acc + (sp.w || 10); }, 0) || 100;
        const arr = specs.map(function (sp) { return Math.round(((sp.w || 10) / sum) * 1000) / 10; });
        const curSum = arr.reduce(function (acc, v) { return acc + v; }, 0);
        if (arr.length) arr[arr.length - 1] = Math.round((arr[arr.length - 1] + (100 - curSum)) * 10) / 10;
        return arr;
    }

    function applyColGroupWidths(table, widthsPct) {
        let cg = table.querySelector(':scope > colgroup');
        if (!cg) {
            cg = document.createElement('colgroup');
            table.insertBefore(cg, table.firstChild);
        }
        cg.innerHTML = widthsPct.map(function (w) {
            return '<col style="width:' + Math.max(2, Number(w) || 5).toFixed(2) + '%;">';
        }).join('');
    }

    function applyBodyCellAlignments(table, specs, savedRows) {
        const tbody = table.querySelector('tbody');
        if (!tbody) return;

        Array.from(tbody.rows).forEach(function (tr, rIdx) {
            if (savedRows && savedRows[rIdx] && isFinite(Number(savedRows[rIdx]))) {
                tr.style.height = Math.max(22, Number(savedRows[rIdx])) + 'px';
            } else {
                tr.style.height = '';
            }

            if (tr.classList.contains('af-row-total')) return;
            let cPos = 0;
            Array.from(tr.cells).forEach(function (td) {
                if (td.classList.contains('af-empty-td')) return;
                const cs = Math.max(1, td.colSpan || 1);
                if (cs === 1 && specs[cPos] && !td.classList.contains('af-align-left') && !td.classList.contains('af-align-center') && !td.classList.contains('af-align-right')) {
                    td.classList.add('af-align-' + specs[cPos].align);
                }
                cPos += cs;
            });
        });
    }

    function attachTableResizers(table, tableKey, widthsPct, colCount) {
        const thead = table.querySelector('thead');
        if (thead && thead.rows.length > 0 && colCount >= 2) {
            table.querySelectorAll('.af-col-resizer').forEach(function (el) { el.remove(); });

            const gridOcc = [];
            const leafByCol = new Array(colCount);
            Array.from(thead.rows).forEach(function (row, rIdx) {
                if (!gridOcc[rIdx]) gridOcc[rIdx] = [];
                let cPos = 0;
                Array.from(row.cells).forEach(function (th) {
                    while (gridOcc[rIdx][cPos]) cPos++;
                    const rs = Math.max(1, th.rowSpan || 1);
                    const cs = Math.max(1, th.colSpan || 1);
                    for (let r = 0; r < rs; r++) {
                        if (!gridOcc[rIdx + r]) gridOcc[rIdx + r] = [];
                        for (let c = 0; c < cs; c++) gridOcc[rIdx + r][cPos + c] = true;
                    }
                    if (cs === 1) leafByCol[cPos] = th;
                    cPos += cs;
                });
            });

            const colMap = [];
            for (let c = 0; c < colCount - 1; c++) {
                if (leafByCol[c]) colMap.push({ th: leafByCol[c], colIdx: c });
            }

            colMap.forEach(function (entry) {
                const handle = document.createElement('span');
                handle.className = 'af-col-resizer no-print';
                handle.title = 'Kéo trái/phải để chỉnh độ rộng cột (Nhấp đúp đặt lại bảng)';

                handle.addEventListener('dblclick', function (ev) {
                    ev.stopPropagation();
                    ev.preventDefault();
                    resetCurrentFormLayout();
                });

                handle.addEventListener('pointerdown', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();

                    const startX = ev.clientX;
                    const scale = getCurrentSheetScale();
                    const tableWidthPx = table.offsetWidth || (getSheetPixelWidth(getActiveFormKey()) - 150);
                    const leftIdx = entry.colIdx;
                    const rightIdx = entry.colIdx + 1;
                    const startLeftW = Number(widthsPct[leftIdx]) || 5;
                    const startRightW = Number(widthsPct[rightIdx]) || 5;
                    const pairSum = startLeftW + startRightW;
                    const minColPct = 2.4;

                    handle.classList.add('is-dragging');
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'col-resize';
                    if (handle.setPointerCapture) {
                        try { handle.setPointerCapture(ev.pointerId); } catch (e) {}
                    }

                    const onMove = function (moveEv) {
                        const dxUnscaled = (moveEv.clientX - startX) / scale;
                        const deltaPct = (dxUnscaled / Math.max(100, tableWidthPx)) * 100;
                        let newLeft = startLeftW + deltaPct;
                        if (newLeft < minColPct) newLeft = minColPct;
                        if (newLeft > pairSum - minColPct) newLeft = pairSum - minColPct;
                        const newRight = pairSum - newLeft;
                        widthsPct[leftIdx] = Math.round(newLeft * 100) / 100;
                        widthsPct[rightIdx] = Math.round(newRight * 100) / 100;
                        applyColGroupWidths(table, widthsPct);
                        table.setAttribute('data-af-widths', JSON.stringify(widthsPct));
                    };

                    const onUp = function () {
                        handle.classList.remove('is-dragging');
                        document.body.style.userSelect = '';
                        document.body.style.cursor = '';
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerup', onUp);
                        document.removeEventListener('pointercancel', onUp);

                        const store = readJsonStorage(COL_WIDTHS_KEY);
                        store[tableKey] = widthsPct.slice();
                        writeJsonStorage(COL_WIDTHS_KEY, store);
                        updateResetButtonVisibility();
                        syncFitPreview();
                    };

                    document.addEventListener('pointermove', onMove);
                    document.addEventListener('pointerup', onUp);
                    document.addEventListener('pointercancel', onUp);
                });

                entry.th.appendChild(handle);
            });
        }

        const tbody = table.querySelector('tbody');
        if (tbody) {
            table.querySelectorAll('.af-row-resizer').forEach(function (el) { el.remove(); });
            Array.from(tbody.rows).forEach(function (tr, rIdx) {
                const firstCell = tr.cells[0];
                if (!firstCell || firstCell.classList.contains('af-empty-td')) return;
                const rh = document.createElement('span');
                rh.className = 'af-row-resizer no-print';
                rh.title = 'Kéo lên/xuống để chỉnh chiều cao hàng (Nhấp đúp để đặt lại)';

                rh.addEventListener('dblclick', function (ev) {
                    ev.stopPropagation();
                    ev.preventDefault();
                    tr.style.height = '';
                    const store = readJsonStorage(ROW_HEIGHTS_KEY);
                    if (store[tableKey]) {
                        delete store[tableKey][rIdx];
                        if (!Object.keys(store[tableKey]).length) delete store[tableKey];
                        writeJsonStorage(ROW_HEIGHTS_KEY, store);
                    }
                    updateResetButtonVisibility();
                    syncFitPreview();
                });

                rh.addEventListener('pointerdown', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const startY = ev.clientY;
                    const scale = getCurrentSheetScale();
                    const startH = tr.offsetHeight || 26;

                    rh.classList.add('is-dragging');
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'row-resize';
                    if (rh.setPointerCapture) {
                        try { rh.setPointerCapture(ev.pointerId); } catch (e) {}
                    }

                    let finalH = startH;
                    const onMove = function (moveEv) {
                        const dyUnscaled = (moveEv.clientY - startY) / scale;
                        finalH = Math.max(22, Math.round(startH + dyUnscaled));
                        tr.style.height = finalH + 'px';
                    };

                    const onUp = function () {
                        rh.classList.remove('is-dragging');
                        document.body.style.userSelect = '';
                        document.body.style.cursor = '';
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerup', onUp);
                        document.removeEventListener('pointercancel', onUp);

                        const store = readJsonStorage(ROW_HEIGHTS_KEY);
                        if (!store[tableKey]) store[tableKey] = {};
                        store[tableKey][rIdx] = finalH;
                        writeJsonStorage(ROW_HEIGHTS_KEY, store);
                        updateResetButtonVisibility();
                        syncFitPreview();
                    };

                    document.addEventListener('pointermove', onMove);
                    document.addEventListener('pointerup', onUp);
                    document.addEventListener('pointercancel', onUp);
                });

                firstCell.appendChild(rh);
            });
        }
    }

    function syncFitPreview() {
        try {
            requestAnimationFrame(fitFormSheet);
        } catch (err) {}
    }

    function optimizeFormTables(forceReapply) {
        if (isOptimizingSheet) return;
        const sheet = document.getElementById('form-a4-sheet');
        if (!sheet) return;

        isOptimizingSheet = true;
        try {
            const formKey = getActiveFormKey();
            const scopeVal = getActiveScopeValue();
            const colStore = readJsonStorage(COL_WIDTHS_KEY);
            const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
            const tables = Array.from(sheet.querySelectorAll('table.a4-table'));

            tables.forEach(function (table, tIdx) {
                if (!forceReapply && table.getAttribute('data-af-opt') === '1') return;

                const info = getTableHeaderInfo(table);
                if (!info.colCount) return;

                if (
                    !table.classList.contains('af-wide-cols') &&
                    !table.classList.contains('af-ultra-wide-cols') &&
                    !table.classList.contains('af-ultra-compact-cols') &&
                    !table.classList.contains('af-nctt-summary-tbl')
                ) {
                    table.classList.toggle('af-compact-cols', info.colCount >= 7);
                }

                const specs = info.labels.map(getColumnSemanticSpec);
                const tableKey = formKey + '_' + scopeVal + '::' + tIdx + '::' + info.colCount;
                const savedCols = colStore[tableKey];

                let initWidths = null;
                try {
                    const attrW = table.getAttribute('data-af-init-widths');
                    if (attrW) {
                        const parsedW = JSON.parse(attrW);
                        if (Array.isArray(parsedW) && parsedW.length === info.colCount) initWidths = parsedW;
                    }
                } catch (e) {}

                const useWidths = (Array.isArray(savedCols) && savedCols.length === info.colCount)
                    ? savedCols.map(function (n) { return Math.max(2.4, Number(n) || 5); })
                    : (initWidths || computeNormalizedWidths(specs));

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

    function resetCurrentFormLayout() {
        const prefix = getActiveFormKey() + '_' + getActiveScopeValue() + '::';
        const colStore = readJsonStorage(COL_WIDTHS_KEY);
        const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
        Object.keys(colStore).forEach(function (k) {
            if (k.indexOf(prefix) === 0) delete colStore[k];
        });
        Object.keys(rowStore).forEach(function (k) {
            if (k.indexOf(prefix) === 0) delete rowStore[k];
        });
        writeJsonStorage(COL_WIDTHS_KEY, colStore);
        writeJsonStorage(ROW_HEIGHTS_KEY, rowStore);

        optimizeFormTables(true);
        showToastSafe('Đã đặt lại độ rộng cột và chiều cao hàng về chuẩn tự động.');
    }

    // =========================================================================
    // 8. CO GIÃN KHUNG XEM TRƯỚC (1123px LANDSCAPE / 794px PORTRAIT) & RENDER
    // =========================================================================
    function fitFormSheet() {
        const outer = document.getElementById('form-scale-outer');
        const stage = document.getElementById('form-scale-stage');
        const sheet = document.getElementById('form-a4-sheet');
        const btnFit = document.getElementById('btn-form-fit');
        const btnZoom = document.getElementById('btn-form-zoom');
        if (btnFit) btnFit.className = isFormFitMode ? 'btn btn-sm btn-blue' : 'btn btn-sm';
        if (btnZoom) btnZoom.className = !isFormFitMode ? 'btn btn-sm btn-blue' : 'btn btn-sm';
        if (!outer || !stage || !sheet) return;

        const sheetW = getSheetPixelWidth(getActiveFormKey());
        const isMobile = window.innerWidth <= 768;

        outer.classList.toggle('is-fit-mode', isFormFitMode);
        outer.classList.toggle('is-zoom-mode', !isFormFitMode);
        stage.classList.toggle('is-fit-stage', isFormFitMode);

        if (isFormFitMode) {
            sheet.style.position = 'absolute';
            sheet.style.top = '0';
            sheet.style.left = '0';
            sheet.style.margin = '0';
        }

        if (outer.clientWidth <= 20) return;
        const padX = isMobile ? 16 : 28;
        const docW = Math.min(
            window.innerWidth || 9999,
            (document.documentElement && document.documentElement.clientWidth) || 9999
        );
        const safeOuterW = isMobile
            ? Math.min(outer.clientWidth, Math.max(220, docW - 24))
            : outer.clientWidth;
        const availW = Math.max(200, safeOuterW - padX);

        if (isFormFitMode) {
            const scale = Math.min(1, availW / sheetW);
            sheet.style.transformOrigin = 'top left';
            sheet.style.transform = scale < 0.999 ? ('scale(' + scale.toFixed(4) + ')') : 'none';
            const rawH = Math.max(sheet.scrollHeight || 0, sheet.offsetHeight || 0, 420);
            stage.style.width = Math.floor(sheetW * scale) + 'px';
            stage.style.height = Math.ceil((rawH + 14) * scale) + 'px';
        } else {
            sheet.style.position = 'static';
            sheet.style.top = '';
            sheet.style.left = '';
            sheet.style.margin = '';
            sheet.style.transformOrigin = 'top left';
            sheet.style.transform = 'none';
            stage.style.width = sheetW + 'px';
            stage.style.height = 'auto';
        }
    }

    function renderActiveFormLive() {
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) return;
        const sheet = document.getElementById('form-a4-sheet');
        if (!sheet || isRenderingForm) return;

        isRenderingForm = true;
        try {
            const formKey = getActiveFormKey();
            const ds = collectFormsDataset();
            const isLand = isLandscapeForm(formKey);

            sheet.classList.toggle('af-landscape', isLand);

            let html = '';
            if (formKey === 'giogiang') html = buildGioGiangHTML(ds);
            else if (formKey === 'nckh') html = buildNckhHTML(ds);
            else if (formKey === 'nctt') html = buildNcttHTML(ds);
            else html = buildDgtgHTML(ds);

            sheet.innerHTML = html;
            sheet.querySelectorAll('table.a4-table').forEach(function (t) {
                t.removeAttribute('data-af-opt');
            });

            patchFormStaticLabels();
            optimizeFormTables(true);
            syncDynamicPrintPageStyle();
            requestAnimationFrame(fitFormSheet);
            setTimeout(fitFormSheet, 110);
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi tổng hợp biểu mẫu:', err);
        } finally {
            isRenderingForm = false;
        }
    }

    // =========================================================================
    // 9. XUẤT WORD (.DOC) & EXCEL (.XLS) CHUẨN LỀ A4 & KHỔ NGANG GIỜ GIẢNG
    // =========================================================================
    function convertFlexPairToTable(container, selector, leftW, rightW, marginBottomPt) {
        container.querySelectorAll(selector).forEach(function (gridEl) {
            const children = Array.from(gridEl.children);
            if (children.length < 2) return;
            const tbl = document.createElement('table');
            tbl.setAttribute('border', '0');
            tbl.setAttribute('cellspacing', '0');
            tbl.setAttribute('cellpadding', '0');
            tbl.style.width = '100%';
            tbl.style.borderCollapse = 'collapse';
            tbl.style.border = 'none';
            if (marginBottomPt) tbl.style.marginBottom = marginBottomPt;
            else tbl.style.marginTop = '14pt';

            const tr = document.createElement('tr');
            const tdL = document.createElement('td');
            const tdR = document.createElement('td');
            tdL.style.width = leftW + '%';
            tdR.style.width = rightW + '%';
            tdL.style.border = 'none';
            tdR.style.border = 'none';
            tdL.style.verticalAlign = 'top';
            tdR.style.verticalAlign = 'top';
            tdL.style.textAlign = children[0].style.textAlign || (selector.indexOf('head') >= 0 ? 'center' : 'left');
            tdR.style.textAlign = children[1].style.textAlign || 'center';
            tdL.innerHTML = children[0].innerHTML;
            tdR.innerHTML = children[1].innerHTML;
            tr.appendChild(tdL);
            tr.appendChild(tdR);
            tbl.appendChild(tr);
            gridEl.parentNode.replaceChild(tbl, gridEl);
        });
    }

    function convertPersonalMetaToTable(container) {
        container.querySelectorAll('.af-personal-meta').forEach(function (wrap) {
            const rows = Array.from(wrap.querySelectorAll('.af-personal-meta-row'));
            if (!rows.length) return;
            const tbl = document.createElement('table');
            tbl.setAttribute('border', '0');
            tbl.style.width = '100%';
            tbl.style.borderCollapse = 'collapse';
            tbl.style.margin = '4pt 0 7pt';
            rows.forEach(function (row) {
                const spans = Array.from(row.querySelectorAll(':scope > span'));
                const tr = document.createElement('tr');
                const tdL = document.createElement('td');
                const tdR = document.createElement('td');
                tdL.style.border = 'none';
                tdR.style.border = 'none';
                tdL.style.width = '68%';
                tdR.style.width = '32%';
                tdL.style.padding = '1pt 0';
                tdR.style.padding = '1pt 0';
                tdL.style.textAlign = 'left';
                tdR.style.textAlign = 'right';
                tdL.style.fontSize = '10.5pt';
                tdR.style.fontSize = '10.5pt';
                tdL.innerHTML = spans[0] ? spans[0].innerHTML : '';
                tdR.innerHTML = spans[1] ? spans[1].innerHTML : '';
                tr.appendChild(tdL);
                tr.appendChild(tdR);
                tbl.appendChild(tr);
            });
            wrap.parentNode.replaceChild(tbl, wrap);
        });
    }

    function prepareCloneForExport(sheet, targetFormat) {
        const clone = sheet.cloneNode(true);
        clone.querySelectorAll('.af-col-resizer, .af-row-resizer, .no-print').forEach(function (el) { el.remove(); });

        convertFlexPairToTable(clone, '.a4-head-grid', 45, 55, '10pt');
        convertFlexPairToTable(clone, '.a4-footer-grid', 50, 50, '');
        convertPersonalMetaToTable(clone);

        clone.querySelectorAll('table.af-meta-table').forEach(function (tbl) {
            tbl.style.width = '100%';
            tbl.style.borderCollapse = 'collapse';
            tbl.style.margin = '4pt 0 6pt';
            tbl.style.fontSize = '9.5pt';
            tbl.querySelectorAll('td').forEach(function (td) {
                td.style.border = '0.5pt solid #94A3B8';
                td.style.padding = '3pt 5pt';
                td.style.verticalAlign = 'middle';
                if (td.classList.contains('af-mlbl')) {
                    td.style.backgroundColor = '#F8FAFC';
                    td.style.fontWeight = 'bold';
                }
            });
        });

        clone.querySelectorAll('.af-usage-box').forEach(function (el) {
            el.style.border = '0.5pt solid #CBD5E1';
            el.style.backgroundColor = '#F8FAFC';
            el.style.padding = '3.5pt 5pt';
            el.style.fontSize = '8.5pt';
            el.style.fontStyle = 'italic';
            el.style.margin = '2pt 0 5pt';
        });

        clone.querySelectorAll('.a4-title').forEach(function (el) {
            el.style.textAlign = 'center';
            el.style.fontWeight = 'bold';
            el.style.fontSize = '13pt';
            el.style.margin = '6pt 0 2pt';
        });
        clone.querySelectorAll('.a4-sub').forEach(function (el) {
            el.style.textAlign = 'center';
            el.style.fontSize = '10.5pt';
            el.style.margin = '0 0 6pt';
        });

        clone.querySelectorAll('table.a4-table').forEach(function (tbl) {
            let widths = [];
            try {
                widths = JSON.parse(tbl.getAttribute('data-af-widths') || '[]');
            } catch (e) { widths = []; }

            tbl.style.width = '100%';
            tbl.style.borderCollapse = 'collapse';
            tbl.style.tableLayout = 'fixed';
            tbl.style.marginTop = '5pt';
            tbl.style.marginBottom = '7pt';

            if (targetFormat === 'excel' && widths.length) {
                const totalPx = isLandscapeForm(getActiveFormKey()) ? 970 : 680;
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
                    return '<col style="width:' + Number(w).toFixed(1) + '%;">';
                }).join('');
            }

            if (tbl.tHead && tbl.tHead.rows.length > 0 && widths.length) {
                const gridOcc = [];
                Array.from(tbl.tHead.rows).forEach(function (hdrRow, rIdx) {
                    if (!gridOcc[rIdx]) gridOcc[rIdx] = [];
                    let cPos = 0;
                    Array.from(hdrRow.cells).forEach(function (th) {
                        while (gridOcc[rIdx][cPos]) cPos++;
                        const rs = Math.max(1, th.rowSpan || 1);
                        const cs = Math.max(1, th.colSpan || 1);
                        for (let r = 0; r < rs; r++) {
                            if (!gridOcc[rIdx + r]) gridOcc[rIdx + r] = [];
                            for (let c = 0; c < cs; c++) gridOcc[rIdx + r][cPos + c] = true;
                        }
                        if (cs === 1 && widths[cPos] !== undefined) {
                            th.setAttribute('width', Number(widths[cPos]).toFixed(1) + '%');
                            th.style.width = Number(widths[cPos]).toFixed(1) + '%';
                        }
                        th.style.border = '0.75pt solid #000000';
                        th.style.backgroundColor = '#F1F5F9';
                        th.style.fontWeight = 'bold';
                        th.style.textAlign = 'center';
                        th.style.verticalAlign = 'middle';
                        th.style.padding = '3.5pt 2.5pt';
                        th.style.whiteSpace = 'normal';
                        cPos += cs;
                    });
                });
            }

            Array.from(tbl.querySelectorAll('tbody tr')).forEach(function (row) {
                Array.from(row.cells).forEach(function (td) {
                    td.style.border = '0.75pt solid #000000';
                    td.style.padding = '3pt 2.5pt';
                    td.style.verticalAlign = 'middle';
                    td.style.whiteSpace = 'normal';
                    if (td.classList.contains('af-align-right')) td.style.textAlign = 'right';
                    else if (td.classList.contains('af-align-center')) td.style.textAlign = 'center';
                    else if (td.classList.contains('af-align-left')) td.style.textAlign = 'left';
                    if (row.classList.contains('af-row-total')) {
                        td.style.backgroundColor = '#F8FAFC';
                        td.style.fontWeight = 'bold';
                    }
                });
            });
        });

        return clone;
    }

    function exportCurrentFormWordEnhanced() {
        try {
            const sheet = document.getElementById('form-a4-sheet');
            if (!sheet) {
                showToastSafe('Chưa có biểu mẫu để xuất Word.');
                return;
            }
            const clone = prepareCloneForExport(sheet, 'word');
            const formKey = getActiveFormKey();
            const isLand = isLandscapeForm(formKey);
            const pageSizeCss = isLand
                ? 'size: 29.7cm 21.0cm; mso-page-orientation: landscape;'
                : 'size: 21.0cm 29.7cm; mso-page-orientation: portrait;';
            const wordHtml =
                '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
                'xmlns:w="urn:schemas-microsoft-com:office:word" ' +
                'xmlns="http://www.w3.org/TR/REC-html40">' +
                '<head><meta charset="utf-8">' +
                '<style>' +
                    '@page Section1 { ' + pageSizeCss + ' margin: 1.5cm 1.5cm 1.5cm 2.5cm; mso-header-margin: 0.8cm; mso-footer-margin: 0.8cm; mso-paper-source: 0; }' +
                    'div.Section1 { page: Section1; }' +
                    'body { font-family: "Times New Roman", serif; font-size: 11.5pt; color: #000000; line-height: 1.32; margin: 0; padding: 0; }' +
                    'h3, h4, .af-section-hdr { font-family: "Times New Roman", serif; font-size: 11pt; font-weight: bold; margin: 10pt 0 4pt; page-break-after: avoid; }' +
                    '.af-note-line { font-size: 9pt; font-style: italic; margin-top: 6pt; }' +
                    'table.af-wide-cols { font-size: 7.8pt; }' +
                    'table.af-ultra-wide-cols { font-size: 6.5pt; }' +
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

            showToastSafe('Đã xuất Word (.doc) ' + (isLand ? 'Khổ ngang A4' : 'Khổ dọc A4') + ' (Trái 2,5cm · Phải/Trên/Dưới 1,5cm)!');
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi xuất Word:', err);
            showToastSafe('Không xuất được tệp Word. Vui lòng thử lại.');
        }
    }

    function exportCurrentFormExcelEnhanced() {
        try {
            const sheet = document.getElementById('form-a4-sheet');
            if (!sheet) {
                showToastSafe('Chưa có biểu mẫu để xuất Excel.');
                return;
            }
            const clone = prepareCloneForExport(sheet, 'excel');
            const formKey = getActiveFormKey();
            const isLand = isLandscapeForm(formKey);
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
                        '<x:Layout x:Orientation="' + (isLand ? 'Landscape' : 'Portrait') + '"/>' +
                        '<x:Header x:Margin="0.3"/>' +
                        '<x:Footer x:Margin="0.3"/>' +
                        '<x:PageMargins x:Bottom="0.591" x:Left="0.984" x:Right="0.591" x:Top="0.591"/>' +
                    '</x:PageSetup>' +
                '</x:WorksheetOptions>' +
                '</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>' +
                '</xml><![endif]-->' +
                '<style>' +
                    'body { font-family: "Times New Roman", serif; font-size: 10pt; color: #000000; }' +
                    'table { border-collapse: collapse; width: 100%; }' +
                    'th, td { border: 0.5pt solid #000000; padding: 3pt 3.5pt; vertical-align: middle; white-space: normal; }' +
                    'table.af-wide-cols { font-size: 8pt; }' +
                    'table.af-ultra-wide-cols { font-size: 7pt; }' +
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

            showToastSafe('Đã xuất Excel (.xls) ' + (isLand ? 'Khổ ngang A4' : 'Khổ dọc A4') + ' (Trái 2,5cm · Phải/Trên/Dưới 1,5cm)!');
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi xuất Excel:', err);
            showToastSafe('Không xuất được tệp Excel. Vui lòng thử lại.');
        }
    }

    // =========================================================================
    // 10. HOOK CHỐNG XUNG ĐỘT & THEO DÕI THAY ĐỔI ĐỘNG
    // =========================================================================
    function wrapAfter(fnName, afterFn) {
        const orig = window[fnName];
        if (typeof orig !== 'function' || orig.__wrappedAfV26) return;
        const wrapped = function () {
            const res = orig.apply(this, arguments);
            try {
                afterFn();
            } catch (err) {
                console.warn('[addon-forms.js] Lỗi hook sau ' + fnName + ':', err);
            }
            return res;
        };
        wrapped.__wrappedAfV26 = true;
        window[fnName] = wrapped;
    }

    function enforceCriticalOverrides() {
        window.renderFormPreview = function () {
            renderActiveFormLive();
        };

        window.selectForm = function (formKey) {
            const targetKey = formKey || 'giogiang';
            document.querySelectorAll('#form-selector-bar .box-btn').forEach(function (b) {
                b.classList.toggle('active', b.getAttribute('data-form') === targetKey);
            });
            renderActiveFormLive();
        };

        window.afRefreshForms = function () {
            renderActiveFormLive();
        };

        window.afGetVersion = function () {
            return VERSION_TAG;
        };

        const origFit = window.fitA4Preview;
        if (typeof origFit === 'function' && !origFit.__wrappedAfV26) {
            const wrappedFit = function () {
                const res = origFit.apply(this, arguments);
                try { fitFormSheet(); } catch (e) {}
                return res;
            };
            wrappedFit.__wrappedAfV26 = true;
            window.fitA4Preview = wrappedFit;
        } else if (typeof origFit !== 'function') {
            window.fitA4Preview = fitFormSheet;
            window.fitA4Preview.__wrappedAfV26 = true;
        }

        const origSetMode = window.setA4Mode;
        if (typeof origSetMode === 'function' && !origSetMode.__wrappedAfV26) {
            const wrappedMode = function (fit) {
                isFormFitMode = !!fit;
                const res = origSetMode.apply(this, arguments);
                try { fitFormSheet(); } catch (e) {}
                return res;
            };
            wrappedMode.__wrappedAfV26 = true;
            window.setA4Mode = wrappedMode;
        } else if (typeof origSetMode !== 'function') {
            window.setA4Mode = function (fit) {
                isFormFitMode = !!fit;
                fitFormSheet();
            };
            window.setA4Mode.__wrappedAfV26 = true;
        }

        if (!window.exportCurrentFormWord || !window.exportCurrentFormWord.__wrappedAfV26) {
            const wFn = function () { exportCurrentFormWordEnhanced(); };
            wFn.__wrappedAfV26 = true;
            window.exportCurrentFormWord = wFn;
        }
        if (!window.exportCurrentFormExcel || !window.exportCurrentFormExcel.__wrappedAfV26) {
            const eFn = function () { exportCurrentFormExcelEnhanced(); };
            eFn.__wrappedAfV26 = true;
            window.exportCurrentFormExcel = eFn;
        }
    }

    function installHooks() {
        enforceCriticalOverrides();

        ['renderAll', 'switchTab', 'saveLog', 'deleteLog', 'setScheduleStatus', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(function (fnName) {
            wrapAfter(fnName, function () {
                patchFormStaticLabels();
                if (isFormsTabActive() || fnName === 'saveLog' || fnName === 'deleteLog' || fnName === 'setScheduleStatus' || fnName === 'renderAll') {
                    renderActiveFormLive();
                } else {
                    syncDynamicPrintPageStyle();
                }
            });
        });

        window.addEventListener('resize', function () {
            if (isFormsTabActive()) requestAnimationFrame(fitFormSheet);
        });
        window.addEventListener('orientationchange', function () {
            if (isFormsTabActive()) {
                setTimeout(fitFormSheet, 140);
                setTimeout(fitFormSheet, 320);
            }
        });
        window.addEventListener('beforeprint', function () {
            syncDynamicPrintPageStyle();
        });
    }

    function installObservers() {
        if (typeof MutationObserver !== 'undefined') {
            const scopeSel = document.getElementById('form-scope-select');
            if (scopeSel && !scopeObserver) {
                scopeObserver = new MutationObserver(function () {
                    if (!isPatchingLabels) patchFormStaticLabels();
                });
                scopeObserver.observe(scopeSel, { childList: true, subtree: true, characterData: true });
            }

            const bar = document.getElementById('form-selector-bar');
            if (bar && !barObserver) {
                barObserver = new MutationObserver(function () {
                    if (!isPatchingLabels) patchFormStaticLabels();
                });
                barObserver.observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
            }

            const tab = document.getElementById('tab-forms');
            if (tab && !tabClassObserver) {
                tabClassObserver = new MutationObserver(function () {
                    syncDynamicPrintPageStyle();
                    if (isFormsTabActive()) {
                        patchFormStaticLabels();
                        clearTimeout(optimizeTimer);
                        optimizeTimer = setTimeout(renderActiveFormLive, 30);
                    }
                });
                tabClassObserver.observe(tab, { attributes: true, attributeFilter: ['class'] });
            }

            const sheet = document.getElementById('form-a4-sheet');
            if (sheet && !sheetObserver) {
                sheetObserver = new MutationObserver(function () {
                    if (!isRenderingForm && !isOptimizingSheet) {
                        clearTimeout(optimizeTimer);
                        optimizeTimer = setTimeout(function () {
                            optimizeFormTables(false);
                        }, 60);
                    }
                });
                sheetObserver.observe(sheet, { childList: true });
            }

            const cloudPill = document.getElementById('cloud-sync-pill');
            if (cloudPill && !cloudObserver) {
                cloudObserver = new MutationObserver(function () {
                    if (cloudPill.classList.contains('synced') && isFormsTabActive()) {
                        clearTimeout(optimizeTimer);
                        optimizeTimer = setTimeout(renderActiveFormLive, 80);
                    }
                });
                cloudObserver.observe(cloudPill, { attributes: true, attributeFilter: ['class'] });
            }
        }

        if (typeof ResizeObserver !== 'undefined' && !formResizeObserver) {
            const outer = document.getElementById('form-scale-outer');
            if (outer) {
                formResizeObserver = new ResizeObserver(function () {
                    if (isFormsTabActive()) fitFormSheet();
                });
                formResizeObserver.observe(outer);
            }
        }
    }

    function initFormsAddon() {
        if (isInitialized) return;
        const tab = document.getElementById('tab-forms');
        const APP = getApp();
        if (!tab || !APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 50) setTimeout(initFormsAddon, 180);
            else console.warn('[addon-forms.js] Chưa tìm thấy #tab-forms hoặc window.KHOA_APP sau thời gian chờ.');
            return;
        }
        isInitialized = true;

        ensureStyles();
        patchFormStaticLabels();
        installHooks();
        installObservers();
        renderActiveFormLive();

        setTimeout(function () {
            enforceCriticalOverrides();
            patchFormStaticLabels();
            renderActiveFormLive();
        }, 550);

        setTimeout(function () {
            enforceCriticalOverrides();
            patchFormStaticLabels();
            if (isFormsTabActive()) renderActiveFormLive();
        }, 1400);

        console.info('[addon-forms.js] v' + VERSION_TAG + ' FULL (Khôi phục trọn bộ 4 biểu mẫu chuẩn 2026: GIỜ GIẢNG ngang + NCKH 35 mã + NCTT + DỰ GIỜ & TG) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initFormsAddon, 25);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initFormsAddon, 45);
            });
        }
    } catch (err) {
        console.error('[addon-forms.js] Lỗi khởi tạo:', err);
    }
})();