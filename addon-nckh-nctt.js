/**
 * =========================================================================
 * GÓI MỞ RỘNG: TÁI TẠO HẠNG MỤC NCKH (35 MÃ) & NCTT CHUẨN 2026
 * (addon-nckh-nctt.js — v1.1 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Nguyên tắc an toàn:
 *  - Chạy cắm rời, song song sau addon-quydoi.js và trước addon-forms.js.
 *  - GIỮ NGUYÊN 100% phần "GIỜ QUY ĐỔI" và "DỰ GIỜ & TG" của addon-quydoi.js
 *    (không ghi đè, không sửa công thức, không đổi giao diện Giờ Quy đổi).
 *  - Chỉ tiếp nhận khi người dùng chọn mở/sửa hạng mục NCKH hoặc NCTT.
 *
 * Tính năng đầy đủ (v1.1):
 *  1. Chuẩn hóa đủ 6 nhóm (I–VI) và 35 mã tính NCKH theo Mẫu kê khai 2026:
 *       - Tìm kiếm mã tính nhanh, tự động tính Giờ thực nhận = Giờ chuẩn / Số người.
 *       - Hỗ trợ minh chứng (số QĐ nghiệm thu / tạp chí, link Drive, tệp <= 900 KB).
 *       - Cảnh báo minh bạch cho mã TC_DT_DUOI1 (150% × 90 = 135 giờ/bài).
 *  2. Chuẩn hóa biểu mẫu NCTT theo Mẫu thống kê 2026:
 *       - Lưu riêng "Kế hoạch cá nhân" theo từng giảng viên (state.ncttPlans).
 *       - Nhập Địa điểm nghiên cứu, Chủ đề/nội dung, Từ ngày – Đến ngày
 *         (tự đếm số ngày bao gồm cả ngày đầu & ngày cuối), Minh chứng, Ghi chú.
 *       - Tự động cảnh báo TRÙNG NGÀY giữa các đợt NCTT và TRÙNG LỊCH GIẢNG.
 *       - Bảng tóm tắt trực tiếp 5 dòng: Định mức / Đã kê khai / Còn thiếu /
 *         Vượt định mức / Kết quả đánh giá (ĐẠT / THIẾU X NGÀY / VƯỢT X NGÀY).
 *  3. (Mới ở v1.1) Đồng bộ định mức thật dmNCKH / dmNCTT, tỷ lệ PTK 80% và
 *     định mức NCKH mặc định của GV = 270h (khớp 100% Trang Tổng quan & A4).
 *  4. Bổ sung thanh truy cập nhanh gọn nhẹ (thu gọn/mở rộng) ngay trong
 *     Trang TỰ NHẬP GIỜ CÁ NHÂN (#tab-logs) cho 6 nhóm NCKH (35 mã) & NCTT,
 *     đồng thời tự động cập nhật sang SỐ LIỆU CHI TIẾT & TỔNG QUAN.
 *  5. Không dùng alert() / confirm(); kiểm soát lỗi bằng try/catch.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.1';
    const STYLE_ID = 'addon-nckh-nctt-css';
    const STRIP_ID = 'nn-quick-strip';
    const MAX_PROOF_BYTES = 900 * 1024; // 900 KB để bảo vệ hạn mức ô Google Sheets
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // =========================================================================
    // 1. DANH MỤC CHUẨN 6 NHÓM (I–VI) & 35 MÃ TÍNH NCKH (MẪU 2026)
    // =========================================================================
    const NCKH_GROUPS_2026 = [
        { id: 'I',   title: 'I. Đề tài khoa học',                       short: 'I. Đề tài KH' },
        { id: 'II',  title: 'II. Biên soạn giáo trình, sách, tài liệu', short: 'II. Giáo trình, sách' },
        { id: 'III', title: 'III. Công bố bài báo, tham luận, kỷ yếu',  short: 'III. Bài báo, kỷ yếu' },
        { id: 'IV',  title: 'IV. Tổng kết thực tiễn, báo cáo kiến nghị', short: 'IV. Tổng kết TT' },
        { id: 'V',   title: 'V. Bài viết trang thông tin điện tử',      short: 'V. Bài điện tử' },
        { id: 'VI',  title: 'VI. Sáng kiến, mô hình',                   short: 'VI. Sáng kiến, MH' }
    ];

    const NCKH_CATALOG_2026 = [
        // I. ĐỀ TÀI KHOA HỌC (STT 1–12)
        { stt: 1,  groupId: 'I', type: 'Đề tài cấp nhà nước',  task: 'Chủ nhiệm',        code: 'DT_NN_CN',    hours: 600 },
        { stt: 2,  groupId: 'I', type: 'Đề tài cấp nhà nước',  task: 'Thư ký',           code: 'DT_NN_TK',    hours: 180 },
        { stt: 3,  groupId: 'I', type: 'Đề tài cấp nhà nước',  task: 'Thành viên chính', code: 'DT_NN_CHINH', hours: 240 },
        { stt: 4,  groupId: 'I', type: 'Đề tài cấp nhà nước',  task: 'Thành viên',       code: 'DT_NN_TV',    hours: 180 },
        { stt: 5,  groupId: 'I', type: 'Đề tài cấp bộ, tỉnh',  task: 'Chủ nhiệm',        code: 'DT_BT_CN',    hours: 500 },
        { stt: 6,  groupId: 'I', type: 'Đề tài cấp bộ, tỉnh',  task: 'Thư ký',           code: 'DT_BT_TK',    hours: 150 },
        { stt: 7,  groupId: 'I', type: 'Đề tài cấp bộ, tỉnh',  task: 'Thành viên chính', code: 'DT_BT_CHINH', hours: 200 },
        { stt: 8,  groupId: 'I', type: 'Đề tài cấp bộ, tỉnh',  task: 'Thành viên',       code: 'DT_BT_TV',    hours: 150 },
        { stt: 9,  groupId: 'I', type: 'Đề tài cấp cơ sở',     task: 'Chủ nhiệm',        code: 'DT_CS_CN',    hours: 200 },
        { stt: 10, groupId: 'I', type: 'Đề tài cấp cơ sở',     task: 'Thư ký',           code: 'DT_CS_TK',    hours: 60 },
        { stt: 11, groupId: 'I', type: 'Đề tài cấp cơ sở',     task: 'Thành viên chính', code: 'DT_CS_CHINH', hours: 80 },
        { stt: 12, groupId: 'I', type: 'Đề tài cấp cơ sở',     task: 'Thành viên',       code: 'DT_CS_TV',    hours: 60 },

        // II. BIÊN SOẠN GIÁO TRÌNH, SÁCH, TÀI LIỆU (STT 13–16)
        { stt: 13, groupId: 'II', type: 'Biên soạn tài liệu', task: 'Tham gia biên soạn giáo trình',      code: 'GTR',     hours: 100 },
        { stt: 14, groupId: 'II', type: 'Biên soạn tài liệu', task: 'Chủ biên sách/tài liệu',             code: 'SACH_CB', hours: 300 },
        { stt: 15, groupId: 'II', type: 'Biên soạn tài liệu', task: 'Thư ký biên tập sách/tài liệu',      code: 'SACH_TK', hours: 90 },
        { stt: 16, groupId: 'II', type: 'Biên soạn tài liệu', task: 'Thành viên biên soạn bài/chuyên đề', code: 'SACH_TV', hours: 80 },

        // III. CÔNG BỐ BÀI BÁO, THAM LUẬN, KỶ YẾU (STT 17–27)
        { stt: 17, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên tạp chí khoa học quốc tế có mã số ISI hoặc Scopus', code: 'QT_ISI', hours: 300 },
        { stt: 18, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên tạp chí khoa học có mã số ISSN, Kỷ yếu Hội thảo khoa học cấp quốc gia được Hội đồng chức danh giáo sư nhà nước tính 1,0 điểm', code: 'TC_1DIEM', altCodes: ['TC_IDIEM'], hours: 100 },
        { stt: 19, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên tạp chí khoa học có mã số ISSN được Hội đồng chức danh giáo sư nhà nước tính dưới 1,0 điểm', code: 'TC_DUOI1', hours: 90 },
        { stt: 20, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên tạp chí khoa học có mã số ISSN được Hội đồng chức danh giáo sư nhà nước tính dưới 1,0 điểm (đăng trên tạp chí điện tử thì được tính 150% giờ chuẩn/01 bài)', code: 'TC_DT_DUOI1', hours: 135, note: 'Mô tả mẫu quy định 150% giờ chuẩn/01 bài (90 × 150% = 135 giờ). Nếu bạn tách riêng 1 dòng phụ thu 50% cộng thêm vào mã TC_DUOI1, có thể chỉnh ô Giờ chuẩn/SP thành 45.' },
        { stt: 21, groupId: 'III', type: 'Công bố khoa học', task: 'Bản tin Thông tin công tác trường chính trị', code: 'BT_VTCT', hours: 90 },
        { stt: 22, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên tạp chí khoa học có mã số ISSN nhưng không được Hội đồng chức danh giáo sư nhà nước tính điểm', code: 'TC_KHONGDIEM', hours: 60 },
        { stt: 23, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên báo Trung ương', code: 'BAO_TW', hours: 60 },
        { stt: 24, groupId: 'III', type: 'Công bố khoa học', task: 'Bài báo khoa học công bố trên báo địa phương hoặc bản tin của trường', code: 'BAO_DP', hours: 40 },
        { stt: 25, groupId: 'III', type: 'Công bố khoa học', task: 'Bài công bố trên kỷ yếu hội thảo khoa học quốc tế', code: 'KY_QT', hours: 200 },
        { stt: 26, groupId: 'III', type: 'Công bố khoa học', task: 'Bài công bố trên kỷ yếu hội thảo khoa học cấp bộ hoặc cấp tỉnh', code: 'KY_BT', hours: 90 },
        { stt: 27, groupId: 'III', type: 'Công bố khoa học', task: 'Bài công bố trên kỷ yếu hội thảo khoa học cấp cơ sở', code: 'KY_CS', hours: 60 },

        // IV. TỔNG KẾT THỰC TIỄN, BÁO CÁO KIẾN NGHỊ (STT 28–30)
        { stt: 28, groupId: 'IV', type: 'Tổng kết thực tiễn', task: 'Báo cáo kiến nghị (gửi trung ương hoặc tỉnh ủy, thành ủy) từ kết quả nghiên cứu khoa học', code: 'KIEN_NGHI', hours: 50 },
        { stt: 29, groupId: 'IV', type: 'Tổng kết thực tiễn', task: 'Báo cáo tổng kết thực tiễn cấp tỉnh', code: 'TKTT_TINH', hours: 250 },
        { stt: 30, groupId: 'IV', type: 'Tổng kết thực tiễn', task: 'Báo cáo tổng kết thực tiễn cấp trường', code: 'TKTT_TRUONG', hours: 150 },

        // V. BÀI VIẾT TRANG THÔNG TIN ĐIỆN TỬ (STT 31–33)
        { stt: 31, groupId: 'V', type: 'Bài viết điện tử', task: 'Bài viết nghiên cứu khoa học đăng trên trang thông tin điện tử Trung ương', code: 'WEB_TW', hours: 50 },
        { stt: 32, groupId: 'V', type: 'Bài viết điện tử', task: 'Bài viết nghiên cứu khoa học đăng trên trang thông tin điện tử địa phương, của trường', code: 'WEB_DP', hours: 40 },
        { stt: 33, groupId: 'V', type: 'Bài viết điện tử', task: 'Bài đăng trên trang Việt Nam thịnh vượng', code: 'VIETNAM_THINH_VUONG', hours: 30 },

        // VI. SÁNG KIẾN, MÔ HÌNH (STT 34–35)
        { stt: 34, groupId: 'VI', type: 'Sáng kiến, mô hình', task: 'Sáng kiến - kinh nghiệm phục vụ công tác quản lý, giảng dạy, học tập được Hội đồng khoa học thẩm định và sử dụng trong trường', code: 'SANG_KIEN', hours: 70 },
        { stt: 35, groupId: 'VI', type: 'Sáng kiến, mô hình', task: 'Mô hình điển hình phục vụ công tác quản lý, giảng dạy, học tập được Hội đồng khoa học thẩm định và sử dụng trong nhà trường', code: 'MO_HINH', hours: 200 }
    ];

    // Xuất bộ danh mục dùng chung để addon-forms.js đọc cùng 1 nguồn chuẩn
    window.NCKH_GROUPS_2026 = NCKH_GROUPS_2026;
    window.NCKH_CATALOG_2026 = NCKH_CATALOG_2026;

    // Lưu tham chiếu hàm gốc từ addon-quydoi.js (KHÔNG bao giờ sửa logic Giờ Quy đổi)
    let origQdOpenQuickModal = null;
    let origQdSelectModalTab = null;
    let origOpenLogModal = null;
    let origQdEditLog = null;
    let origEditLog = null;
    let origOpenEditLogModal = null;

    let isInitialized = false;
    let initAttempts = 0;
    let expandedPanel = ''; // '' | 'NCKH' | 'NCTT'
    let logsObserver = null;
    let tabObserver = null;

    // Trạng thái nội bộ cho hộp thoại NCKH / NCTT đang mở
    const modalCtx = {
        mode: 'NCKH',          // 'NCKH' | 'NCTT'
        allowModeSwitch: true,
        editingId: null,
        editingGvId: '',
        proofData: '',
        proofName: '',
        nckhGroupFilter: 'ALL'
    };

    // =========================================================================
    // 2. HÀM TIỆN ÍCH AN TOÀN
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
        clearTimeout(el.__nnTimer);
        el.__nnTimer = setTimeout(function () { el.style.display = 'none'; }, 3400);
    }

    function fmtNum(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 2;
        const p = Math.pow(10, d);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function todayISO() {
        const APP = getApp();
        if (APP && typeof APP.formatDateLocalISO === 'function') {
            return APP.formatDateLocalISO(new Date());
        }
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function fmtDateVN(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(iso || '—');
    }

    function calcInclusiveDays(fromIso, toIso) {
        if (!fromIso || !toIso) return 0;
        const f = String(fromIso).slice(0, 10);
        const t = String(toIso).slice(0, 10);
        const d1 = new Date(f + 'T12:00:00');
        const d2 = new Date(t + 'T12:00:00');
        if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 < d1) return 0;
        return Math.round((d2 - d1) / 86400000) + 1;
    }

    function normalizeCode(raw) {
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

    function findCatalogByCode(rawCode) {
        const norm = normalizeCode(rawCode);
        if (!norm) return null;
        return NCKH_CATALOG_2026.find(function (item) {
            if (normalizeCode(item.code) === norm) return true;
            if (Array.isArray(item.altCodes)) {
                return item.altCodes.some(function (a) { return normalizeCode(a) === norm; });
            }
            return false;
        }) || null;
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

    function getWorkingYear() {
        const pill = document.querySelector('header.app-header .year-pill');
        if (pill) {
            const m = String(pill.textContent || '').match(/20\d{2}/);
            if (m) return m[0];
        }
        return '2027';
    }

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

        return {
            nckh: pick([gv && gv.dmNCKH, gv && gv.nckhQuota, gv && gv.quotaNCKH, qObj.nckh], Math.round((isGvc ? 290 : 270) * ratio * 10) / 10),
            nctt: pick([gv && gv.dmNCTT, gv && gv.ncttQuota, gv && gv.quotaNCTT, qObj.nctt], isGvc ? 12 : 15),
            ratioPct: Math.round(ratio * 100)
        };
    }

    function isNckhGroup(raw) {
        const g = String(raw || '').trim();
        return g === 'NCKH' || /nckh|nghiên cứu khoa học/i.test(g);
    }

    function isNcttGroup(raw) {
        const g = String(raw || '').trim();
        return g === 'NCTT' || (/nctt|nghiên cứu thực tế/i.test(g) && !/hướng dẫn|chấm|thu hoạch/i.test(g));
    }

    function getLogHours(lg) {
        if (!lg) return 0;
        const cands = [lg.qty, lg.hours, lg.amount];
        for (let i = 0; i < cands.length; i++) {
            const v = cands[i];
            if (v !== undefined && v !== null && v !== '' && isFinite(Number(v))) return Number(v);
        }
        return 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        const cands = [lg.days, lg.qty, lg.amount];
        for (let i = 0; i < cands.length; i++) {
            const v = cands[i];
            if (v !== undefined && v !== null && v !== '' && isFinite(Number(v)) && Number(v) > 0) return Number(v);
        }
        return calcInclusiveDays(lg.fromDate || lg.startDate || lg.date, lg.toDate || lg.endDate || lg.fromDate || lg.date);
    }

    function resolveLogGvId(lg, state) {
        if (!lg) return '';
        if (lg.gvId) return lg.gvId;
        if (lg.lecturerId) return lg.lecturerId;
        const pure = extractPureName(lg.lecturerName || lg.gvName || '');
        if (!pure || !state || !Array.isArray(state.lecturers)) return '';
        const hit = state.lecturers.find(function (l) { return l && extractPureName(l.name) === pure; });
        return hit ? hit.id : '';
    }

    function getPersonalLogsFor(gvId, filterFn) {
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st || !Array.isArray(st.logs)) return [];
        return st.logs.filter(function (lg) {
            if (!lg) return false;
            if (resolveLogGvId(lg, st) !== gvId) return false;
            return filterFn ? filterFn(lg) : true;
        });
    }

    function getNcttPlanNo(gvId) {
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st) return '';
        if (st.ncttPlans && typeof st.ncttPlans === 'object' && st.ncttPlans[gvId]) {
            return String(st.ncttPlans[gvId]);
        }
        const logs = getPersonalLogsFor(gvId, function (lg) { return isNcttGroup(lg.group) && lg.ncttPlanNo; });
        return logs.length ? String(logs[0].ncttPlanNo) : '';
    }

    function saveNcttPlanNo(gvId, planStr) {
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st || !gvId) return;
        if (!st.ncttPlans || typeof st.ncttPlans !== 'object') st.ncttPlans = {};
        st.ncttPlans[gvId] = String(planStr || '').trim();
    }

    function setModalWide(wide) {
        const box = document.querySelector('#app-modal .modal-box');
        if (box) box.classList.toggle('qd-modal-wide', !!wide);
    }

    function triggerCrossViewRefresh() {
        const APP = getApp();
        try {
            if (typeof window.renderLogs === 'function') window.renderLogs();
            if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
            else if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
            if (typeof window.renderDashboard === 'function') window.renderDashboard();
            if (typeof window.renderAll === 'function') window.renderAll();
            if (APP && typeof APP.renderNotificationsBell === 'function') APP.renderNotificationsBell();
        } catch (err) {
            console.warn('[addon-nckh-nctt.js] Lỗi làm mới chéo:', err);
        }
        renderQuickStrip();
    }

    function findNckhGroupIdForLog(lg) {
        const explicit = String((lg && lg.nckhGroup) || '').trim().toUpperCase();
        if (['I', 'II', 'III', 'IV', 'V', 'VI'].indexOf(explicit) >= 0) return explicit;
        const cat = findCatalogByCode(lg && lg.nckhCode);
        if (cat) return cat.groupId;
        const txt = String(((lg && lg.content) || '') + ' ' + ((lg && lg.desc) || '')).toLowerCase();
        if (/đề tài/i.test(txt)) return 'I';
        if (/giáo trình|chủ biên|biên tập|biên soạn sách/i.test(txt)) return 'II';
        if (/tổng kết thực tiễn|kiến nghị/i.test(txt)) return 'IV';
        if (/trang thông tin điện tử|việt nam thịnh vượng|web/i.test(txt)) return 'V';
        if (/sáng kiến|mô hình/i.test(txt)) return 'VI';
        return 'III';
    }

    // =========================================================================
    // 3. CSS RIÊNG (TIỀN TỐ .nn-* — KHÔNG ẢNH HƯỞNG GIỜ QUY ĐỔI)
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
        }

        style.textContent = `
            /* Thanh truy cập nhanh 6 nhóm NCKH & NCTT đặt gọn trong #tab-logs */
            .nn-quick-strip {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;
                margin: 10px 0 14px;
            }
            .nn-strip-card {
                background: #FFFFFF;
                border: 1px solid #CBD5E1;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
            }
            .nn-strip-card.is-nckh { border-top: 3px solid #1E293B; }
            .nn-strip-card.is-nctt { border-top: 3px solid #0F766E; }

            .nn-strip-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 9px 12px;
                background: #F8FAFC;
                cursor: pointer;
                user-select: none;
            }
            .nn-strip-head:hover { background: #F1F5F9; }
            .nn-strip-title-wrap {
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 1px;
            }
            .nn-strip-title {
                font-size: 12.5px;
                font-weight: 800;
                color: #0F172A;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .nn-strip-meta {
                font-size: 11px;
                color: #475569;
                font-weight: 600;
            }
            .nn-strip-actions {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-shrink: 0;
            }
            .nn-mini-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #0F172A;
                border-radius: 6px;
                padding: 4px 8px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
            }
            .nn-mini-btn:hover {
                border-color: #7F1D1D;
                color: #7F1D1D;
                background: #FEF2F2;
            }
            .nn-mini-btn.is-primary {
                background: #7F1D1D;
                border-color: #7F1D1D;
                color: #FFFFFF;
            }
            .nn-mini-btn.is-primary:hover { background: #611515; color: #FFFFFF; }
            .nn-mini-btn.is-teal {
                background: #0F766E;
                border-color: #0F766E;
                color: #FFFFFF;
            }
            .nn-mini-btn.is-teal:hover { background: #115E59; color: #FFFFFF; }

            .nn-strip-body {
                display: none;
                padding: 10px 12px 12px;
                border-top: 1px solid #E2E8F0;
            }
            .nn-strip-body.open { display: block; }

            .nn-grp-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
            }
            .nn-grp-tile {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 7px 9px;
                border-radius: 8px;
                border: 1px solid #E2E8F0;
                background: #F8FAFC;
                cursor: pointer;
                text-align: left;
                transition: border-color 0.13s ease, background 0.13s ease;
            }
            .nn-grp-tile:hover {
                border-color: #1E293B;
                background: #EFF6FF;
            }
            .nn-grp-name {
                font-size: 11.5px;
                font-weight: 700;
                color: #0F172A;
                line-height: 1.25;
            }
            .nn-grp-sub {
                font-size: 10.5px;
                color: #64748B;
            }
            .nn-grp-plus {
                width: 24px;
                height: 24px;
                border-radius: 999px;
                background: #FFFFFF;
                border: 1px solid #94A3B8;
                color: #0F172A;
                font-weight: 800;
                font-size: 13px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }

            .nn-nctt-kv {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 6px;
                margin-bottom: 9px;
            }
            .nn-kv-box {
                padding: 6px 8px;
                border-radius: 7px;
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                text-align: center;
            }
            .nn-kv-lbl {
                font-size: 10px;
                font-weight: 700;
                color: #64748B;
                text-transform: uppercase;
            }
            .nn-kv-val {
                font-size: 14px;
                font-weight: 800;
                color: #0F172A;
                margin-top: 1px;
            }
            .nn-kv-val.is-bad { color: #991B1B; }
            .nn-kv-val.is-good { color: #166534; }

            /* Modal NCKH & NCTT */
            .nn-meta-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 14px;
                padding: 8px 11px;
                border-radius: 8px;
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                font-size: 12px;
                color: #334155;
                margin-bottom: 11px;
            }
            .nn-meta-bar strong { color: #0F172A; }

            .nn-calc-box {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px 14px;
                padding: 10px 12px;
                border-radius: 9px;
                background: #EFF6FF;
                border: 1.5px solid #93C5FD;
                margin: 8px 0 11px;
            }
            .nn-calc-box.is-nctt {
                background: #F0FDFA;
                border-color: #5EEAD4;
            }
            .nn-calc-big {
                font-size: 20px;
                font-weight: 800;
                color: #1E3A8A;
                line-height: 1.15;
            }
            .nn-calc-box.is-nctt .nn-calc-big { color: #0F766E; }
            .nn-calc-sub {
                font-size: 11.5px;
                color: #334155;
                line-height: 1.35;
            }

            .nn-note-box {
                padding: 7px 10px;
                border-radius: 7px;
                background: #FFFBEB;
                border: 1px solid #FCD34D;
                color: #92400E;
                font-size: 11.5px;
                line-height: 1.4;
                margin: 6px 0 10px;
            }
            .nn-warn-box {
                padding: 8px 10px;
                border-radius: 7px;
                background: #FEF2F2;
                border: 1px solid #FCA5A5;
                color: #991B1B;
                font-size: 12px;
                line-height: 1.4;
                margin-bottom: 9px;
            }
            .nn-warn-box.is-amber {
                background: #FFFBEB;
                border-color: #FCD34D;
                color: #92400E;
            }

            .nn-summary-mini {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
                margin: 8px 0 12px;
            }
            .nn-summary-mini td {
                border: 1px solid #CBD5E1;
                padding: 5px 8px;
            }
            .nn-summary-mini td:last-child {
                text-align: right;
                font-weight: 800;
                width: 130px;
            }

            .nn-modal-foot {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin-top: 12px;
            }
            .nn-modal-foot .btn { flex: 1; min-width: 110px; }

            .nn-cat-table-wrap {
                max-height: 56vh;
                overflow-y: auto;
                border: 1px solid #CBD5E1;
                border-radius: 8px;
            }
            .nn-cat-row-grp td {
                background: #E2E8F0 !important;
                font-weight: 800;
                color: #0F172A;
                font-size: 12px;
            }
            .nn-cat-row-item:hover td { background: #FEF2F2 !important; }

            /* Switcher đồng bộ 4 hạng mục ở đầu hộp thoại */
            .nn-switch-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 7px;
            }
            .nn-back-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                border-radius: 7px;
                padding: 3.5px 9px;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .nn-back-btn:hover {
                border-color: #7F1D1D;
                color: #7F1D1D;
                background: #FEF2F2;
            }
            .nn-modal-tabs {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 5px;
                margin-bottom: 11px;
            }
            .nn-modal-tab-btn {
                border: 1px solid #CBD5E1;
                background: #F1F5F9;
                color: #334155;
                border-radius: 7px;
                padding: 6px 4px;
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                text-align: center;
                white-space: nowrap;
            }
            .nn-modal-tab-btn.active {
                background: #7F1D1D;
                border-color: #7F1D1D;
                color: #FFFFFF;
            }

            .nn-proof-box {
                background: #F8FAFC;
                border: 1px dashed #CBD5E1;
                border-radius: 8px;
                padding: 9px 10px;
                margin-top: 8px;
            }

            @media (max-width: 900px) {
                .nn-quick-strip { grid-template-columns: 1fr; }
            }
            @media (max-width: 640px) {
                .nn-grp-grid { grid-template-columns: 1fr; }
                .nn-nctt-kv { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .nn-modal-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .nn-modal-foot { flex-direction: column; }
                .nn-modal-foot .btn { width: 100%; }
            }
        `;

        document.head.appendChild(style);
    }

    // =========================================================================
    // 4. THANH TRUY CẬP NHANH 6 NHÓM NCKH (35 MÃ) & NCTT TRÊN #tab-logs
    // =========================================================================
    function ensureQuickStripDOM() {
        const tab = document.getElementById('tab-logs');
        if (!tab) return null;
        let strip = document.getElementById(STRIP_ID);
        if (strip) return strip;

        strip = document.createElement('div');
        strip.id = STRIP_ID;
        strip.className = 'nn-quick-strip no-print';

        const qdPanel = document.getElementById('qd-quick-panel');
        const historyShell = document.getElementById('qd-history-shell');
        if (historyShell && historyShell.parentNode) {
            historyShell.parentNode.insertBefore(strip, historyShell);
        } else if (qdPanel && qdPanel.parentNode) {
            qdPanel.parentNode.insertBefore(strip, qdPanel.nextSibling);
        } else {
            const firstPanel = tab.querySelector('.panel');
            if (firstPanel && firstPanel.parentNode) {
                firstPanel.parentNode.insertBefore(strip, firstPanel);
            } else {
                tab.appendChild(strip);
            }
        }
        return strip;
    }

    function renderQuickStrip() {
        const APP = getApp();
        if (!APP || typeof APP.getCurrentUser !== 'function') return;
        const u = APP.getCurrentUser();
        if (!u) return;
        const strip = ensureQuickStripDOM();
        if (!strip) return;

        const q = getLecturerQuotas(u);
        const nckhLogs = getPersonalLogsFor(u.id, function (lg) { return isNckhGroup(lg.group); });
        const ncttLogs = getPersonalLogsFor(u.id, function (lg) { return isNcttGroup(lg.group); });

        let nckhTotal = 0;
        const groupStats = {};
        NCKH_GROUPS_2026.forEach(function (g) {
            groupStats[g.id] = { cnt: 0, hrs: 0, codes: NCKH_CATALOG_2026.filter(function (c) { return c.groupId === g.id; }).length };
        });
        nckhLogs.forEach(function (lg) {
            const h = getLogHours(lg);
            nckhTotal += h;
            const gId = findNckhGroupIdForLog(lg);
            if (groupStats[gId]) {
                groupStats[gId].cnt += 1;
                groupStats[gId].hrs += h;
            }
        });
        const nckhDiff = Math.round((nckhTotal - q.nckh) * 100) / 100;

        let ncttDays = 0;
        ncttLogs.forEach(function (lg) { ncttDays += getNcttDays(lg); });
        const ncttMiss = Math.max(0, q.nctt - ncttDays);
        const ncttOver = Math.max(0, ncttDays - q.nctt);
        const ncttStatusTxt = ncttDays >= q.nctt
            ? (ncttOver > 0 ? ('VƯỢT ' + fmtNum(ncttOver, 1) + ' NGÀY') : 'ĐẠT ĐỊNH MỨC')
            : ('THIẾU ' + fmtNum(ncttMiss, 1) + ' NGÀY');
        const planNo = getNcttPlanNo(u.id);

        const nckhOpen = expandedPanel === 'NCKH';
        const ncttOpen = expandedPanel === 'NCTT';

        strip.innerHTML =
            // CARD NCKH (6 NHÓM - 35 MÃ)
            '<div class="nn-strip-card is-nckh">' +
                '<div class="nn-strip-head" onclick="nnToggleStrip(\'NCKH\')">' +
                    '<div class="nn-strip-title-wrap">' +
                        '<span class="nn-strip-title">NCKH — 6 nhóm (35 mã chuẩn 2026)</span>' +
                        '<span class="nn-strip-meta">' +
                            fmtNum(nckhTotal, 1) + ' / ' + fmtNum(q.nckh, 1) + 'h · ' + nckhLogs.length + ' CT · ' +
                            '<span style="color:' + (nckhDiff >= 0 ? '#166534' : '#991B1B') + ';">' + (nckhDiff >= 0 ? '+' : '') + fmtNum(nckhDiff, 1) + 'h</span>' +
                        '</span>' +
                    '</div>' +
                    '<div class="nn-strip-actions" onclick="event.stopPropagation()">' +
                        '<button type="button" class="nn-mini-btn is-primary" onclick="nnOpenNckhModal(\'ALL\', null, true)">+ Nhập</button>' +
                        '<button type="button" class="nn-mini-btn" onclick="nnToggleStrip(\'NCKH\')">' + (nckhOpen ? 'Thu gọn ▴' : '6 nhóm ▾') + '</button>' +
                    '</div>' +
                '</div>' +
                '<div class="nn-strip-body ' + (nckhOpen ? 'open' : '') + '">' +
                    '<div class="nn-grp-grid">' +
                        NCKH_GROUPS_2026.map(function (g) {
                            const st = groupStats[g.id];
                            return (
                                '<button type="button" class="nn-grp-tile" onclick="nnOpenNckhModal(\'' + g.id + '\', null, true)">' +
                                    '<div style="min-width:0;">' +
                                        '<div class="nn-grp-name">' + esc(g.short) + '</div>' +
                                        '<div class="nn-grp-sub">' + st.codes + ' mã · ' + st.cnt + ' CT (' + fmtNum(st.hrs, 1) + 'h)</div>' +
                                    '</div>' +
                                    '<span class="nn-grp-plus" aria-hidden="true">+</span>' +
                                '</button>'
                            );
                        }).join('') +
                    '</div>' +
                    '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-top:9px;">' +
                        '<button type="button" class="nn-mini-btn" onclick="nnOpenNckhCatalogModal()">📖 Xem &amp; chọn đủ 35 mã NCKH</button>' +
                        '<button type="button" class="nn-mini-btn" onclick="switchTab(\'forms\'); if(typeof selectForm===\'function\') selectForm(\'nckh\');">Mở biểu mẫu NCKH →</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +

            // CARD NCTT (ĐỊNH MỨC & KẾ HOẠCH CÁ NHÂN)
            '<div class="nn-strip-card is-nctt">' +
                '<div class="nn-strip-head" onclick="nnToggleStrip(\'NCTT\')">' +
                    '<div class="nn-strip-title-wrap">' +
                        '<span class="nn-strip-title">NCTT — Địa điểm, đợt &amp; Kế hoạch cá nhân</span>' +
                        '<span class="nn-strip-meta">' +
                            fmtNum(ncttDays, 1) + ' / ' + fmtNum(q.nctt, 0) + ' ngày · ' + ncttLogs.length + ' đợt · ' +
                            '<span style="color:' + (ncttDays >= q.nctt ? '#166534' : '#991B1B') + ';">' + esc(ncttStatusTxt) + '</span>' +
                        '</span>' +
                    '</div>' +
                    '<div class="nn-strip-actions" onclick="event.stopPropagation()">' +
                        '<button type="button" class="nn-mini-btn is-teal" onclick="nnOpenNcttModal(null, true)">+ Thêm đợt</button>' +
                        '<button type="button" class="nn-mini-btn" onclick="nnToggleStrip(\'NCTT\')">' + (ncttOpen ? 'Thu gọn ▴' : 'Chi tiết ▾') + '</button>' +
                    '</div>' +
                '</div>' +
                '<div class="nn-strip-body ' + (ncttOpen ? 'open' : '') + '">' +
                    '<div class="nn-nctt-kv">' +
                        '<div class="nn-kv-box"><div class="nn-kv-lbl">Định mức</div><div class="nn-kv-val">' + fmtNum(q.nctt, 0) + '</div></div>' +
                        '<div class="nn-kv-box"><div class="nn-kv-lbl">Đã kê khai</div><div class="nn-kv-val">' + fmtNum(ncttDays, 1) + '</div></div>' +
                        '<div class="nn-kv-box"><div class="nn-kv-lbl">Còn thiếu</div><div class="nn-kv-val ' + (ncttMiss > 0 ? 'is-bad' : '') + '">' + fmtNum(ncttMiss, 1) + '</div></div>' +
                        '<div class="nn-kv-box"><div class="nn-kv-lbl">Vượt ĐM</div><div class="nn-kv-val ' + (ncttOver > 0 ? 'is-good' : '') + '">' + fmtNum(ncttOver, 1) + '</div></div>' +
                    '</div>' +
                    '<div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-bottom:8px;">' +
                        '<input type="text" class="input" id="nn-strip-plan-inp" style="flex:1; min-width:170px; padding:5px 8px; font-size:12px;" placeholder="Số Kế hoạch cá nhân NCTT (VD: 01-KH/CN...)" value="' + esc(planNo) + '">' +
                        '<button type="button" class="nn-mini-btn is-teal" onclick="nnSaveStripPlan()">Lưu số KH</button>' +
                    '</div>' +
                    '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">' +
                        '<span style="font-size:11px; color:#64748B;">Tính cả ngày bắt đầu &amp; kết thúc; tự báo trùng ngày.</span>' +
                        '<button type="button" class="nn-mini-btn" onclick="switchTab(\'forms\'); if(typeof selectForm===\'function\') selectForm(\'nctt\');">Mở biểu mẫu NCTT →</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
    }

    function nnToggleStrip(panelKey) {
        expandedPanel = expandedPanel === panelKey ? '' : panelKey;
        renderQuickStrip();
    }

    function nnSaveStripPlan() {
        const APP = getApp();
        const u = APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null;
        if (!u) return;
        const inp = document.getElementById('nn-strip-plan-inp');
        saveNcttPlanNo(u.id, inp ? inp.value : '');
        if (APP && typeof APP.saveState === 'function') APP.saveState();
        if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
        toastSafe('Đã lưu Số Kế hoạch cá nhân NCTT và đồng bộ sang biểu mẫu.');
    }

    // =========================================================================
    // 5. THANH CHUYỂN ĐỔI 4 HẠNG MỤC ĐỒNG BỘ VỚI addon-quydoi.js
    // =========================================================================
    function buildModeTabsHTML(activeMode) {
        if (!modalCtx.allowModeSwitch) return '';
        return (
            '<div class="nn-switch-head">' +
                '<button type="button" class="nn-back-btn" onclick="nnSwitchToPicker()">← 4 hạng mục</button>' +
                '<span style="font-size:11.5px; color:#64748B;">Chuyển nhanh nhóm kê khai</span>' +
            '</div>' +
            '<div class="nn-modal-tabs">' +
                '<button type="button" class="nn-modal-tab-btn" onclick="nnSwitchToOtherTab(\'CONVERT\')">GIỜ QUY ĐỔI</button>' +
                '<button type="button" class="nn-modal-tab-btn ' + (activeMode === 'NCKH' ? 'active' : '') + '" onclick="nnOpenNckhModal(\'ALL\', null, true)">GIỜ NCKH</button>' +
                '<button type="button" class="nn-modal-tab-btn ' + (activeMode === 'NCTT' ? 'active' : '') + '" onclick="nnOpenNcttModal(null, true)">NGÀY NCTT</button>' +
                '<button type="button" class="nn-modal-tab-btn" onclick="nnSwitchToOtherTab(\'DGTG\')">DỰ GIỜ &amp; TG</button>' +
            '</div>'
        );
    }

    function nnSwitchToPicker() {
        if (typeof window.qdOpenCategoryPicker === 'function') {
            window.qdOpenCategoryPicker();
        }
    }

    function nnSwitchToOtherTab(targetMode) {
        // Giao thẳng về hàm gốc của addon-quydoi.js để giữ nguyên 100% Giờ Quy đổi & DG/TG
        if (typeof origQdSelectModalTab === 'function') {
            origQdSelectModalTab(targetMode);
            return;
        }
        if (typeof origQdOpenQuickModal === 'function') {
            origQdOpenQuickModal(targetMode, null, null, true);
        }
    }

    // =========================================================================
    // 6. HỘP THOẠI NHẬP / SỬA NCKH CHUẨN 2026 (35 MÃ - 6 NHÓM I–VI)
    // =========================================================================
    function buildCatalogOptionsHTML(groupFilter, searchText, selectedCode) {
        const q = String(searchText || '').trim().toLowerCase();
        const filtered = NCKH_CATALOG_2026.filter(function (it) {
            if (groupFilter && groupFilter !== 'ALL' && it.groupId !== groupFilter) return false;
            if (q) {
                const hay = (it.stt + ' ' + it.code + ' ' + it.type + ' ' + it.task).toLowerCase();
                if (hay.indexOf(q) < 0) return false;
            }
            return true;
        });

        if (!filtered.length) {
            return '<option value="">— Không tìm thấy mã phù hợp —</option>';
        }

        const groupsToShow = NCKH_GROUPS_2026.filter(function (g) {
            return filtered.some(function (it) { return it.groupId === g.id; });
        });

        return groupsToShow.map(function (g) {
            const items = filtered.filter(function (it) { return it.groupId === g.id; });
            return (
                '<optgroup label="' + esc(g.title) + '">' +
                    items.map(function (it) {
                        const shortTask = it.task.length > 78 ? (it.task.slice(0, 76) + '…') : it.task;
                        const selAttr = (normalizeCode(selectedCode) === normalizeCode(it.code)) ? ' selected' : '';
                        return '<option value="' + esc(it.code) + '"' + selAttr + '>#' + it.stt + ' [' + esc(it.code) + '] ' + esc(shortTask) + ' (' + it.hours + 'h)</option>';
                    }).join('') +
                '</optgroup>'
            );
        }).join('');
    }

    function nnOpenNckhModal(groupFilter, prefillLog, forceModeSwitch) {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        const curUser = APP.getCurrentUser();
        if (!curUser) return;

        const st = APP.getState() || {};
        const p = prefillLog || null;
        const ownerId = (p && resolveLogGvId(p, st)) || curUser.id;
        const ownerGv = (Array.isArray(st.lecturers) ? st.lecturers.find(function (l) { return l && l.id === ownerId; }) : null) || curUser;

        const matchedCat = p ? findCatalogByCode(p.nckhCode) : null;
        const initGroup = (groupFilter && groupFilter !== 'ALL')
            ? groupFilter
            : (matchedCat ? matchedCat.groupId : (p ? findNckhGroupIdForLog(p) : 'ALL'));

        let initCode = matchedCat ? matchedCat.code : '';
        if (!initCode) {
            const firstInGrp = NCKH_CATALOG_2026.find(function (it) { return initGroup === 'ALL' || it.groupId === initGroup; });
            initCode = firstInGrp ? firstInGrp.code : 'DT_CS_CN';
        }
        const activeCat = findCatalogByCode(initCode) || NCKH_CATALOG_2026[0];

        const initPeople = p ? Math.max(1, parseInt(p.nckhPeople, 10) || 1) : 1;
        const initStdHours = p
            ? (isFinite(Number(p.nckhStdHours)) && Number(p.nckhStdHours) > 0
                ? Number(p.nckhStdHours)
                : (matchedCat ? matchedCat.hours : (getLogHours(p) * initPeople)))
            : activeCat.hours;

        modalCtx.mode = 'NCKH';
        modalCtx.allowModeSwitch = !!forceModeSwitch && !p;
        modalCtx.editingId = p ? p.id : null;
        modalCtx.editingGvId = ownerId;
        modalCtx.proofData = p ? (p.proofData || '') : '';
        modalCtx.proofName = p ? (p.proofName || '') : '';
        modalCtx.nckhGroupFilter = initGroup || 'ALL';

        const q = getLecturerQuotas(ownerGv);
        const existingHoursOther = getPersonalLogsFor(ownerId, function (lg) {
            return isNckhGroup(lg.group) && (!p || lg.id !== p.id);
        }).reduce(function (sum, lg) { return sum + getLogHours(lg); }, 0);

        const rankLabel = (/\bGVC\b/i.test(String(ownerGv.rank || '')) || /\bGVC\b/i.test(String(ownerGv.name || '')))
            ? 'Giảng viên chính'
            : 'Giảng viên';

        setModalWide(true);
        APP.openModal(
            p ? 'Chỉnh sửa công trình NCKH (Mẫu 2026)' : 'Kê khai giờ NCKH cá nhân (35 mã chuẩn 2026)',
            buildModeTabsHTML('NCKH') +
            '<div class="nn-meta-bar">' +
                '<span>Họ và tên: <strong>' + esc(formatDisplayLecturer(ownerGv)) + '</strong> (' + esc(rankLabel) + ')</span>' +
                '<span>Định mức: <strong>' + fmtNum(q.nckh, 1) + 'h</strong> · Đã có (khác dòng này): <strong>' + fmtNum(existingHoursOther, 1) + 'h</strong></span>' +
            '</div>' +

            '<div class="form-grid" style="margin-bottom:8px;">' +
                '<div class="field">' +
                    '<label>Nhóm loại hình (I – VI)</label>' +
                    '<select class="select" id="nn-nckh-group" onchange="nnOnNckhFilterChange()">' +
                        '<option value="ALL"' + (modalCtx.nckhGroupFilter === 'ALL' ? ' selected' : '') + '>Tất cả 6 nhóm (35 mã tính)</option>' +
                        NCKH_GROUPS_2026.map(function (g) {
                            return '<option value="' + g.id + '"' + (modalCtx.nckhGroupFilter === g.id ? ' selected' : '') + '>' + esc(g.title) + '</option>';
                        }).join('') +
                    '</select>' +
                '</div>' +
                '<div class="field">' +
                    '<label>Tìm nhanh mã / tên loại hình</label>' +
                    '<input type="text" class="input" id="nn-nckh-search" placeholder="VD: KY_BT, Scopus, sáng kiến, web..." oninput="nnOnNckhFilterChange()">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">' +
                        '<label style="margin:0;">Chọn Mã tính NCKH (chuẩn Mẫu 2026) <span style="color:#DC2626;">*</span></label>' +
                        '<button type="button" class="nn-mini-btn" onclick="nnOpenNckhCatalogModal()">📖 Xem bảng đủ 35 mã</button>' +
                    '</div>' +
                    '<select class="select" id="nn-nckh-code" onchange="nnOnNckhCodeChange()">' +
                        buildCatalogOptionsHTML(modalCtx.nckhGroupFilter, '', initCode) +
                    '</select>' +
                '</div>' +
            '</div>' +

            '<div id="nn-nckh-code-detail" class="nn-meta-bar" style="background:#FFFFFF; margin-bottom:8px;"></div>' +
            '<div id="nn-nckh-code-note" style="display:none;" class="nn-note-box"></div>' +

            '<div class="form-grid" style="margin-bottom:8px;">' +
                '<div class="field field-full">' +
                    '<label>Tên công trình / đề tài / bài viết / sản phẩm <span style="color:#DC2626;">*</span></label>' +
                    '<input type="text" class="input" id="nn-nckh-title" placeholder="Nhập chính xác tên công trình / bài báo / đề tài..." value="' + esc(p ? (p.content || p.desc || '') : '') + '">' +
                '</div>' +
                '<div class="field">' +
                    '<label>Ngày nghiệm thu / công bố</label>' +
                    '<input type="date" class="input" id="nn-nckh-date" value="' + esc(p ? String(p.date || todayISO()).slice(0, 10) : todayISO()) + '">' +
                '</div>' +
                '<div class="field">' +
                    '<label>Số người chia giờ <span style="color:#DC2626;">*</span></label>' +
                    '<input type="number" min="1" step="1" class="input" id="nn-nckh-people" value="' + initPeople + '" oninput="nnUpdateNckhCalc()">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Giờ chuẩn / SP (tự điền theo mã — chỉnh nếu đặc thù)</label>' +
                    '<input type="number" min="0" step="0.5" class="input" id="nn-nckh-std" value="' + initStdHours + '" oninput="nnUpdateNckhCalc()">' +
                '</div>' +
            '</div>' +

            '<div class="nn-calc-box" id="nn-nckh-calc-box" data-base-hours="' + existingHoursOther + '" data-quota="' + q.nckh + '">' +
                '<div>' +
                    '<div style="font-size:11px; font-weight:700; color:#1E40AF; text-transform:uppercase;">Giờ thực nhận (cá nhân)</div>' +
                    '<div class="nn-calc-big" id="nn-nckh-real-hrs">0 giờ</div>' +
                '</div>' +
                '<div class="nn-calc-sub" id="nn-nckh-calc-sub"></div>' +
            '</div>' +

            '<div class="form-grid">' +
                '<div class="field field-full">' +
                    '<label>Minh chứng (Quyết định nghiệm thu; tên sách, năm xuất bản; Tạp chí...)</label>' +
                    '<input type="text" class="input" id="nn-nckh-dec" placeholder="VD: QĐ số 123-QĐ/TCT ngày ...; Tạp chí Lý luận chính trị số 05/2027" value="' + esc(p ? (p.decisionNo || p.decision || '') : '') + '">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Đường link minh chứng (Google Drive / Tạp chí online)</label>' +
                    '<input type="url" class="input" id="nn-nckh-url" placeholder="https://..." value="' + esc(p ? (p.proofUrl || p.proof || '') : '') + '">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Ghi chú thêm (không bắt buộc)</label>' +
                    '<input type="text" class="input" id="nn-nckh-notes" placeholder="Ghi chú nội bộ nếu có..." value="' + esc(p ? (p.notes || '') : '') + '">' +
                '</div>' +
            '</div>' +

            '<div class="nn-proof-box">' +
                '<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">' +
                    '<label class="btn btn-sm btn-blue" style="cursor:pointer;">' +
                        '📎 Đính kèm tệp minh chứng (≤ 900 KB)' +
                        '<input type="file" accept=".pdf,image/*" style="display:none;" onchange="nnHandleProofUpload(event)">' +
                    '</label>' +
                    '<span id="nn-proof-status" style="font-size:11.5px; color:#475569;">' +
                        (modalCtx.proofName ? ('Đã đính kèm: <strong>' + esc(modalCtx.proofName) + '</strong>') : 'Chưa đính kèm tệp rời (nên dán link Drive nếu tệp nặng).') +
                    '</span>' +
                    (modalCtx.proofName ? '<button type="button" class="nn-mini-btn" onclick="nnClearProof()">Gỡ tệp</button>' : '') +
                '</div>' +
            '</div>' +

            '<div class="nn-modal-foot">' +
                '<button type="button" class="btn" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal();">Hủy</button>' +
                (!p ? '<button type="button" class="btn btn-blue" onclick="nnSaveNckhEntry(true)">💾 Lưu &amp; Nhập tiếp</button>' : '') +
                '<button type="button" class="btn btn-primary" onclick="nnSaveNckhEntry(false)">' + (p ? '✅ Cập nhật NCKH' : '✅ Lưu công trình NCKH') + '</button>' +
            '</div>'
        );

        nnOnNckhCodeChange(true);
    }

    function nnOnNckhFilterChange() {
        const gEl = document.getElementById('nn-nckh-group');
        const sEl = document.getElementById('nn-nckh-search');
        const cEl = document.getElementById('nn-nckh-code');
        if (!cEl) return;
        const gVal = gEl ? gEl.value : 'ALL';
        const sVal = sEl ? sEl.value : '';
        const prevCode = cEl.value;
        modalCtx.nckhGroupFilter = gVal;
        cEl.innerHTML = buildCatalogOptionsHTML(gVal, sVal, prevCode);
        nnOnNckhCodeChange(false);
    }

    function nnOnNckhCodeChange(preserveStd) {
        const cEl = document.getElementById('nn-nckh-code');
        const dEl = document.getElementById('nn-nckh-code-detail');
        const nEl = document.getElementById('nn-nckh-code-note');
        const stdEl = document.getElementById('nn-nckh-std');
        if (!cEl) return;
        const cat = findCatalogByCode(cEl.value);
        if (!cat) {
            if (dEl) dEl.innerHTML = '<span style="color:#64748B;">Chọn 1 mã tính NCKH hợp lệ phía trên.</span>';
            if (nEl) nEl.style.display = 'none';
            nnUpdateNckhCalc();
            return;
        }
        if (stdEl && !preserveStd) {
            stdEl.value = cat.hours;
        }
        if (dEl) {
            dEl.innerHTML =
                '<span><strong>STT #' + cat.stt + '</strong> · ' + esc(cat.type) + ' · Mã: <code style="font-weight:800; color:#7F1D1D;">' + esc(cat.code) + '</code></span>' +
                '<span style="width:100%; color:#334155;">' + esc(cat.task) + '</span>';
        }
        if (nEl) {
            if (cat.note) {
                nEl.textContent = 'Lưu ý: ' + cat.note;
                nEl.style.display = 'block';
            } else {
                nEl.style.display = 'none';
            }
        }
        nnUpdateNckhCalc();
    }

    function nnUpdateNckhCalc() {
        const stdEl = document.getElementById('nn-nckh-std');
        const pplEl = document.getElementById('nn-nckh-people');
        const outEl = document.getElementById('nn-nckh-real-hrs');
        const subEl = document.getElementById('nn-nckh-calc-sub');
        const box = document.getElementById('nn-nckh-calc-box');
        if (!outEl || !box) return;

        const std = Math.max(0, Number(stdEl ? stdEl.value : 0) || 0);
        const ppl = Math.max(1, parseInt(pplEl ? pplEl.value : 1, 10) || 1);
        const real = Math.round((std / ppl) * 100) / 100;
        const baseHrs = Number(box.getAttribute('data-base-hours')) || 0;
        const quota = Number(box.getAttribute('data-quota')) || 0;
        const afterTot = Math.round((baseHrs + real) * 100) / 100;
        const diff = Math.round((afterTot - quota) * 100) / 100;

        outEl.textContent = fmtNum(real, 2) + ' giờ';
        if (subEl) {
            subEl.innerHTML =
                'Công thức: <strong>' + fmtNum(std, 1) + ' ÷ ' + ppl + ' người</strong><br>' +
                'Tổng NCKH sau khi lưu: <strong>' + fmtNum(afterTot, 1) + ' / ' + fmtNum(quota, 1) + 'h</strong> ' +
                '(<span style="color:' + (diff >= 0 ? '#166534' : '#991B1B') + '; font-weight:700;">' + (diff >= 0 ? '+' : '') + fmtNum(diff, 1) + 'h</span>)';
        }
    }

    function nnSaveNckhEntry(keepOpen) {
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function') return;
        const st = APP.getState();
        const curUser = APP.getCurrentUser();
        if (!st || !curUser) return;

        const codeVal = (document.getElementById('nn-nckh-code') || {}).value || '';
        const cat = findCatalogByCode(codeVal);
        const title = String((document.getElementById('nn-nckh-title') || {}).value || '').trim();
        const dateVal = String((document.getElementById('nn-nckh-date') || {}).value || todayISO()).slice(0, 10);
        const people = Math.max(1, parseInt((document.getElementById('nn-nckh-people') || {}).value, 10) || 1);
        const stdHours = Math.max(0, Number((document.getElementById('nn-nckh-std') || {}).value) || 0);
        const decisionNo = String((document.getElementById('nn-nckh-dec') || {}).value || '').trim();
        const proofUrl = String((document.getElementById('nn-nckh-url') || {}).value || '').trim();
        const notes = String((document.getElementById('nn-nckh-notes') || {}).value || '').trim();

        if (!cat) {
            toastSafe('Vui lòng chọn Mã tính NCKH hợp lệ trong danh sách 35 mã!');
            return;
        }
        if (!title) {
            toastSafe('Vui lòng nhập Tên công trình / sản phẩm!');
            const tEl = document.getElementById('nn-nckh-title');
            if (tEl) tEl.focus();
            return;
        }
        if (stdHours <= 0) {
            toastSafe('Giờ chuẩn / SP phải lớn hơn 0!');
            return;
        }

        const realHours = Math.round((stdHours / people) * 100) / 100;
        if (!Array.isArray(st.logs)) st.logs = [];

        const ownerId = modalCtx.editingGvId || curUser.id;
        const ownerGv = (Array.isArray(st.lecturers) ? st.lecturers.find(function (l) { return l && l.id === ownerId; }) : null) || curUser;

        const payload = {
            gvId: ownerId,
            lecturerName: formatDisplayLecturer(ownerGv),
            group: 'NCKH',
            date: dateVal,
            content: title,
            desc: title,
            nckhStt: cat.stt,
            nckhGroup: cat.groupId,
            nckhType: cat.type,
            nckhTask: cat.task,
            nckhCode: cat.code,
            nckhPeople: people,
            nckhStdHours: stdHours,
            qty: realHours,
            hours: realHours,
            amount: realHours,
            decisionNo: decisionNo,
            decision: decisionNo,
            proofUrl: proofUrl,
            proof: proofUrl,
            proofName: modalCtx.proofName || '',
            proofData: modalCtx.proofData || '',
            notes: notes,
            status: 'Đã duyệt',
            autoApproved: true,
            updatedAt: new Date().toISOString()
        };

        if (modalCtx.editingId) {
            const idx = st.logs.findIndex(function (x) { return x && x.id === modalCtx.editingId; });
            if (idx >= 0) {
                st.logs[idx] = Object.assign({}, st.logs[idx], payload);
            }
        } else {
            payload.id = 'LOG_NCKH_' + Date.now();
            payload.createdAt = new Date().toISOString();
            st.logs.unshift(payload);
        }

        APP.saveState();
        toastSafe((modalCtx.editingId ? 'Đã cập nhật' : 'Đã ghi nhận') + ' NCKH [' + cat.code + ']: ' + fmtNum(realHours, 2) + ' giờ!');

        if (keepOpen && !modalCtx.editingId) {
            nnOpenNckhModal(cat.groupId, null, modalCtx.allowModeSwitch);
            triggerCrossViewRefresh();
            return;
        }
        APP.closeModal();
        triggerCrossViewRefresh();
    }

    function nnOpenNckhCatalogModal() {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        setModalWide(true);
        APP.openModal('Bảng 35 mã tính giờ NCKH chuẩn 2026',
            '<div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:10px;">' +
                '<input type="text" class="input" id="nn-cat-search" style="flex:1; min-width:200px;" placeholder="Tìm nhanh theo STT, mã tính, loại hình..." oninput="nnFilterCatalogTable(this.value)">' +
                '<button type="button" class="btn btn-sm" onclick="nnOpenNckhModal(\'ALL\', null, true)">← Quay lại nhập NCKH</button>' +
            '</div>' +
            '<div class="nn-cat-table-wrap">' +
                '<table class="data-table" id="nn-cat-table" style="font-size:12px;">' +
                    '<thead><tr><th style="width:42px; text-align:center;">STT</th><th style="width:120px;">Mã tính</th><th>Nhiệm vụ / Loại hình sản phẩm</th><th style="width:76px; text-align:right;">Giờ chuẩn</th><th style="width:76px; text-align:center;">Chọn</th></tr></thead>' +
                    '<tbody id="nn-cat-tbody"></tbody>' +
                '</table>' +
            '</div>'
        );
        nnFilterCatalogTable('');
    }

    function nnFilterCatalogTable(query) {
        const tbody = document.getElementById('nn-cat-tbody');
        if (!tbody) return;
        const q = String(query || '').trim().toLowerCase();
        const rows = [];
        NCKH_GROUPS_2026.forEach(function (g) {
            const items = NCKH_CATALOG_2026.filter(function (it) {
                if (it.groupId !== g.id) return false;
                if (!q) return true;
                return (it.stt + ' ' + it.code + ' ' + it.type + ' ' + it.task).toLowerCase().indexOf(q) >= 0;
            });
            if (!items.length) return;
            rows.push('<tr class="nn-cat-row-grp"><td colspan="5">' + esc(g.title) + '</td></tr>');
            items.forEach(function (it) {
                rows.push(
                    '<tr class="nn-cat-row-item">' +
                        '<td style="text-align:center; font-weight:700;">' + it.stt + '</td>' +
                        '<td><code style="font-weight:800; color:#7F1D1D;">' + esc(it.code) + '</code></td>' +
                        '<td><strong>' + esc(it.type) + ':</strong> ' + esc(it.task) + (it.note ? '<div style="font-size:11px; color:#92400E; margin-top:2px;">' + esc(it.note) + '</div>' : '') + '</td>' +
                        '<td style="text-align:right; font-weight:800;">' + fmtNum(it.hours, 0) + '</td>' +
                        '<td style="text-align:center;"><button type="button" class="nn-mini-btn is-primary" onclick="nnPickCodeFromCatalog(\'' + esc(it.code) + '\')">Chọn</button></td>' +
                    '</tr>'
                );
            });
        });
        tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748B;">Không tìm thấy mã tính phù hợp.</td></tr>';
    }

    function nnPickCodeFromCatalog(code) {
        const cat = findCatalogByCode(code);
        if (!cat) return;
        nnOpenNckhModal(cat.groupId, null, true);
        setTimeout(function () {
            const cEl = document.getElementById('nn-nckh-code');
            if (cEl) {
                cEl.value = cat.code;
                nnOnNckhCodeChange(false);
            }
        }, 20);
    }

    // =========================================================================
    // 7. HỘP THOẠI NHẬP / SỬA NCTT CHUẨN 2026 (TỰ ĐẾM NGÀY & BÁO TRÙNG)
    // =========================================================================
    function checkNcttOverlaps(ownerGv, fromIso, toIso, excludeLogId) {
        const ncttConflicts = [];
        const schedConflicts = [];
        if (!fromIso || !toIso || toIso < fromIso || !ownerGv) {
            return { ncttConflicts: ncttConflicts, schedConflicts: schedConflicts };
        }

        // 1. Kiểm tra trùng ngày giữa các đợt NCTT cùng giảng viên
        getPersonalLogsFor(ownerGv.id, function (lg) {
            return isNcttGroup(lg.group) && (!excludeLogId || lg.id !== excludeLogId);
        }).forEach(function (lg) {
            const bf = String(lg.fromDate || lg.startDate || lg.date || '').slice(0, 10);
            const bt = String(lg.toDate || lg.endDate || bf).slice(0, 10);
            if (!bf || !bt) return;
            if (fromIso <= bt && bf <= toIso) {
                ncttConflicts.push({
                    place: lg.location || lg.place || lg.content || 'Đợt NCTT khác',
                    fromDate: bf,
                    toDate: bt
                });
            }
        });

        // 2. Kiểm tra trùng với buổi giảng trong Lịch giảng (state.schedules)
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        const myPure = extractPureName(ownerGv.name);
        if (st && Array.isArray(st.schedules) && myPure) {
            st.schedules.forEach(function (sc) {
                if (!sc || !Array.isArray(sc.sessions)) return;
                sc.sessions.forEach(function (s) {
                    if (!s || !s.date || s.isGuest) return;
                    const sDate = String(s.date).slice(0, 10);
                    if (sDate >= fromIso && sDate <= toIso && extractPureName(s.lecturer) === myPure) {
                        schedConflicts.push({
                            date: sDate,
                            session: s.session === 'C' ? 'Chiều' : 'Sáng',
                            className: sc.className || '',
                            status: sc.status || 'Nháp'
                        });
                    }
                });
            });
        }

        return { ncttConflicts: ncttConflicts, schedConflicts: schedConflicts };
    }

    function nnOpenNcttModal(prefillLog, forceModeSwitch) {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        const curUser = APP.getCurrentUser();
        if (!curUser) return;

        const st = APP.getState() || {};
        const p = prefillLog || null;
        const ownerId = (p && resolveLogGvId(p, st)) || curUser.id;
        const ownerGv = (Array.isArray(st.lecturers) ? st.lecturers.find(function (l) { return l && l.id === ownerId; }) : null) || curUser;

        modalCtx.mode = 'NCTT';
        modalCtx.allowModeSwitch = !!forceModeSwitch && !p;
        modalCtx.editingId = p ? p.id : null;
        modalCtx.editingGvId = ownerId;
        modalCtx.proofData = p ? (p.proofData || '') : '';
        modalCtx.proofName = p ? (p.proofName || '') : '';

        const q = getLecturerQuotas(ownerGv);
        const existingDaysOther = getPersonalLogsFor(ownerId, function (lg) {
            return isNcttGroup(lg.group) && (!p || lg.id !== p.id);
        }).reduce(function (sum, lg) { return sum + getNcttDays(lg); }, 0);

        const defFrom = p ? String(p.fromDate || p.startDate || p.date || todayISO()).slice(0, 10) : todayISO();
        const defTo = p ? String(p.toDate || p.endDate || defFrom).slice(0, 10) : defFrom;
        const planNo = (p && p.ncttPlanNo) || getNcttPlanNo(ownerId);

        setModalWide(true);
        APP.openModal(
            p ? 'Chỉnh sửa đợt Nghiên cứu thực tế (Mẫu 2026)' : 'Kê khai Nghiên cứu thực tế (NCTT — Mẫu 2026)',
            buildModeTabsHTML('NCTT') +
            '<div class="nn-meta-bar">' +
                '<span>Họ và tên: <strong>' + esc(formatDisplayLecturer(ownerGv)) + '</strong> · Năm kê khai: <strong>' + esc(getWorkingYear()) + '</strong></span>' +
                '<span>Định mức: <strong>' + fmtNum(q.nctt, 0) + ' ngày</strong> · Đã có (khác đợt này): <strong>' + fmtNum(existingDaysOther, 1) + ' ngày</strong></span>' +
            '</div>' +

            '<div style="font-size:11.5px; color:#475569; margin-bottom:10px; line-height:1.45; background:#F8FAFC; border-left:3px solid #0F766E; padding:6px 10px; border-radius:4px;">' +
                'Mỗi dòng là <strong>01 địa điểm trong 01 đợt</strong>; nhập đủ ngày bắt đầu và kết thúc. Số ngày tính <strong>cả 2 ngày đầu và cuối</strong>; không kê khai trùng ngày giữa các dòng.' +
            '</div>' +

            '<div class="form-grid" style="margin-bottom:8px;">' +
                '<div class="field field-full">' +
                    '<label>Kế hoạch cá nhân (áp dụng chung cho bảng thống kê NCTT)</label>' +
                    '<input type="text" class="input" id="nn-nctt-plan" placeholder="VD: Kế hoạch số 01-KH/CN ngày .../2027" value="' + esc(planNo) + '">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Địa điểm nghiên cứu <span style="color:#DC2626;">*</span></label>' +
                    '<input type="text" class="input" id="nn-nctt-place" placeholder="VD: Xã Phú Túc, Xã Gào, Xã Chư A Thai..." value="' + esc(p ? (p.location || p.place || '') : '') + '">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Chủ đề / nội dung nghiên cứu <span style="color:#DC2626;">*</span></label>' +
                    '<input type="text" class="input" id="nn-nctt-topic" placeholder="VD: Thực thi chính sách an sinh xã hội vùng đồng bào dân tộc thiểu số" value="' + esc(p ? (p.content || p.desc || '') : '') + '">' +
                '</div>' +
                '<div class="field">' +
                    '<label>Từ ngày <span style="color:#DC2626;">*</span></label>' +
                    '<input type="date" class="input" id="nn-nctt-from" value="' + esc(defFrom) + '" onchange="nnUpdateNcttCalc()">' +
                '</div>' +
                '<div class="field">' +
                    '<label>Đến ngày <span style="color:#DC2626;">*</span></label>' +
                    '<input type="date" class="input" id="nn-nctt-to" value="' + esc(defTo) + '" onchange="nnUpdateNcttCalc()">' +
                '</div>' +
            '</div>' +

            '<div class="nn-calc-box is-nctt" id="nn-nctt-calc-box" data-base-days="' + existingDaysOther + '" data-quota="' + q.nctt + '">' +
                '<div>' +
                    '<div style="font-size:11px; font-weight:700; color:#0F766E; text-transform:uppercase;">Số ngày (tự tính)</div>' +
                    '<div class="nn-calc-big" id="nn-nctt-days-out">0 ngày</div>' +
                '</div>' +
                '<div class="nn-calc-sub" id="nn-nctt-days-sub">Tính cả ngày bắt đầu &amp; kết thúc</div>' +
            '</div>' +

            '<div id="nn-nctt-overlap-box"></div>' +

            '<table class="nn-summary-mini" id="nn-nctt-summary-tbl">' +
                '<tbody>' +
                    '<tr><td>Định mức phải thực hiện</td><td id="nn-ns-q">' + fmtNum(q.nctt, 0) + ' ngày</td></tr>' +
                    '<tr><td>Tổng số ngày đã kê khai (sau khi lưu)</td><td id="nn-ns-tot">0 ngày</td></tr>' +
                    '<tr><td>Số ngày còn thiếu</td><td id="nn-ns-miss">0 ngày</td></tr>' +
                    '<tr><td>Số ngày vượt định mức</td><td id="nn-ns-over">0 ngày</td></tr>' +
                    '<tr><td><strong>Kết quả đánh giá</strong></td><td id="nn-ns-eval">—</td></tr>' +
                '</tbody>' +
            '</table>' +

            '<div class="form-grid">' +
                '<div class="field field-full">' +
                    '<label>Minh chứng (số KH khoa / QĐ / Công văn đi)</label>' +
                    '<input type="text" class="input" id="nn-nctt-dec" placeholder="VD: Kế hoạch cá nhân; Kế hoạch khoa số ...; Công văn số ...-KH ngày .../2027" value="' + esc(p ? (p.decisionNo || p.decision || '') : '') + '">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Đường link minh chứng (Google Drive)</label>' +
                    '<input type="url" class="input" id="nn-nctt-url" placeholder="https://..." value="' + esc(p ? (p.proofUrl || p.proof || '') : '') + '">' +
                '</div>' +
                '<div class="field field-full">' +
                    '<label>Ghi chú</label>' +
                    '<input type="text" class="input" id="nn-nctt-notes" placeholder="Ghi chú thêm (nếu có)..." value="' + esc(p ? (p.notes || '') : '') + '">' +
                '</div>' +
            '</div>' +

            '<div class="nn-proof-box">' +
                '<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">' +
                    '<label class="btn btn-sm btn-blue" style="cursor:pointer;">' +
                        '📎 Đính kèm tệp minh chứng (≤ 900 KB)' +
                        '<input type="file" accept=".pdf,image/*" style="display:none;" onchange="nnHandleProofUpload(event)">' +
                    '</label>' +
                    '<span id="nn-proof-status" style="font-size:11.5px; color:#475569;">' +
                        (modalCtx.proofName ? ('Đã đính kèm: <strong>' + esc(modalCtx.proofName) + '</strong>') : 'Chưa đính kèm tệp rời (nên dán link Drive nếu tệp nặng).') +
                    '</span>' +
                    (modalCtx.proofName ? '<button type="button" class="nn-mini-btn" onclick="nnClearProof()">Gỡ tệp</button>' : '') +
                '</div>' +
            '</div>' +

            '<div class="nn-modal-foot">' +
                '<button type="button" class="btn" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal();">Hủy</button>' +
                (!p ? '<button type="button" class="btn btn-blue" onclick="nnSaveNcttEntry(true)">💾 Lưu &amp; Thêm địa điểm khác</button>' : '') +
                '<button type="button" class="btn btn-primary" onclick="nnSaveNcttEntry(false)">' + (p ? '✅ Cập nhật đợt NCTT' : '✅ Lưu đợt NCTT') + '</button>' +
            '</div>'
        );

        nnUpdateNcttCalc();
    }

    function nnUpdateNcttCalc() {
        const fromEl = document.getElementById('nn-nctt-from');
        const toEl = document.getElementById('nn-nctt-to');
        const outEl = document.getElementById('nn-nctt-days-out');
        const subEl = document.getElementById('nn-nctt-days-sub');
        const box = document.getElementById('nn-nctt-calc-box');
        const ovBox = document.getElementById('nn-nctt-overlap-box');
        if (!fromEl || !toEl || !outEl || !box) return;

        const fromIso = String(fromEl.value || '').slice(0, 10);
        const toIso = String(toEl.value || '').slice(0, 10);
        const days = calcInclusiveDays(fromIso, toIso);

        const baseDays = Number(box.getAttribute('data-base-days')) || 0;
        const quota = Number(box.getAttribute('data-quota')) || 0;
        const totAfter = baseDays + days;
        const miss = Math.max(0, quota - totAfter);
        const over = Math.max(0, totAfter - quota);
        const evalTxt = totAfter >= quota
            ? (over > 0 ? ('VƯỢT ' + fmtNum(over, 1) + ' NGÀY') : 'ĐẠT ĐỊNH MỨC')
            : ('THIẾU ' + fmtNum(miss, 1) + ' NGÀY');

        if (days > 0) {
            outEl.textContent = fmtNum(days, 0) + ' ngày';
            if (subEl) subEl.textContent = fmtDateVN(fromIso) + ' → ' + fmtDateVN(toIso) + ' (tính cả 2 ngày)';
        } else {
            outEl.textContent = 'Chưa hợp lệ';
            if (subEl) subEl.textContent = 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu';
        }

        const setTxt = function (id, txt, clr) {
            const el = document.getElementById(id);
            if (!el) return;
            el.textContent = txt;
            if (clr) el.style.color = clr;
        };
        setTxt('nn-ns-tot', fmtNum(totAfter, 1) + ' ngày');
        setTxt('nn-ns-miss', fmtNum(miss, 1) + ' ngày', miss > 0 ? '#991B1B' : '#0F172A');
        setTxt('nn-ns-over', fmtNum(over, 1) + ' ngày', over > 0 ? '#166534' : '#0F172A');
        setTxt('nn-ns-eval', evalTxt, totAfter >= quota ? '#166534' : '#991B1B');

        if (ovBox) {
            const APP = getApp();
            const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
            const ownerGv = (st && Array.isArray(st.lecturers) ? st.lecturers.find(function (l) { return l && l.id === modalCtx.editingGvId; }) : null) || null;
            const ov = checkNcttOverlaps(ownerGv, fromIso, toIso, modalCtx.editingId);
            const parts = [];
            if (ov.ncttConflicts.length) {
                parts.push(
                    '<div class="nn-warn-box"><strong>⚠️ Trùng ngày với đợt NCTT khác:</strong> ' +
                    ov.ncttConflicts.map(function (c) {
                        return esc(c.place) + ' (' + fmtDateVN(c.fromDate) + ' – ' + fmtDateVN(c.toDate) + ')';
                    }).join('; ') +
                    '. Theo mẫu chuẩn, vui lòng không kê khai trùng ngày giữa các dòng.</div>'
                );
            }
            if (ov.schedConflicts.length) {
                parts.push(
                    '<div class="nn-warn-box is-amber"><strong>🟡 Lưu ý trùng Lịch giảng:</strong> Có ' + ov.schedConflicts.length + ' buổi giảng rơi vào khoảng thời gian này (' +
                    ov.schedConflicts.slice(0, 3).map(function (c) {
                        return fmtDateVN(c.date) + ' ' + c.session + ' — ' + esc(c.className);
                    }).join('; ') +
                    ').</div>'
                );
            }
            ovBox.innerHTML = parts.join('');
        }
    }

    function nnSaveNcttEntry(keepOpen) {
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function') return;
        const st = APP.getState();
        const curUser = APP.getCurrentUser();
        if (!st || !curUser) return;

        const planNo = String((document.getElementById('nn-nctt-plan') || {}).value || '').trim();
        const place = String((document.getElementById('nn-nctt-place') || {}).value || '').trim();
        const topic = String((document.getElementById('nn-nctt-topic') || {}).value || '').trim();
        const fromIso = String((document.getElementById('nn-nctt-from') || {}).value || '').slice(0, 10);
        const toIso = String((document.getElementById('nn-nctt-to') || {}).value || '').slice(0, 10);
        const decisionNo = String((document.getElementById('nn-nctt-dec') || {}).value || '').trim();
        const proofUrl = String((document.getElementById('nn-nctt-url') || {}).value || '').trim();
        const notes = String((document.getElementById('nn-nctt-notes') || {}).value || '').trim();

        if (!place) {
            toastSafe('Vui lòng nhập Địa điểm nghiên cứu!');
            const el = document.getElementById('nn-nctt-place');
            if (el) el.focus();
            return;
        }
        if (!topic) {
            toastSafe('Vui lòng nhập Chủ đề / nội dung nghiên cứu!');
            const el = document.getElementById('nn-nctt-topic');
            if (el) el.focus();
            return;
        }
        const days = calcInclusiveDays(fromIso, toIso);
        if (days <= 0) {
            toastSafe('Khoảng ngày chưa hợp lệ! Đến ngày phải lớn hơn hoặc bằng Từ ngày.');
            return;
        }

        const ownerId = modalCtx.editingGvId || curUser.id;
        const ownerGv = (Array.isArray(st.lecturers) ? st.lecturers.find(function (l) { return l && l.id === ownerId; }) : null) || curUser;

        if (!Array.isArray(st.logs)) st.logs = [];
        saveNcttPlanNo(ownerId, planNo);

        const payload = {
            gvId: ownerId,
            lecturerName: formatDisplayLecturer(ownerGv),
            group: 'NCTT',
            date: fromIso,
            fromDate: fromIso,
            toDate: toIso,
            startDate: fromIso,
            endDate: toIso,
            days: days,
            qty: days,
            amount: days,
            location: place,
            place: place,
            content: topic,
            desc: topic,
            ncttPlanNo: planNo,
            decisionNo: decisionNo,
            decision: decisionNo,
            proofUrl: proofUrl,
            proof: proofUrl,
            proofName: modalCtx.proofName || '',
            proofData: modalCtx.proofData || '',
            notes: notes,
            status: 'Đã duyệt',
            autoApproved: true,
            updatedAt: new Date().toISOString()
        };

        if (modalCtx.editingId) {
            const idx = st.logs.findIndex(function (x) { return x && x.id === modalCtx.editingId; });
            if (idx >= 0) {
                st.logs[idx] = Object.assign({}, st.logs[idx], payload);
            }
        } else {
            payload.id = 'LOG_NCTT_' + Date.now();
            payload.createdAt = new Date().toISOString();
            st.logs.unshift(payload);
        }

        APP.saveState();
        toastSafe((modalCtx.editingId ? 'Đã cập nhật' : 'Đã ghi nhận') + ' đợt NCTT tại "' + place + '" (' + days + ' ngày)!');

        if (keepOpen && !modalCtx.editingId) {
            nnOpenNcttModal(null, modalCtx.allowModeSwitch);
            triggerCrossViewRefresh();
            return;
        }
        APP.closeModal();
        triggerCrossViewRefresh();
    }

    // =========================================================================
    // 8. ĐÍNH KÈM TỆP MINH CHỨNG AN TOÀN (<= 900 KB)
    // =========================================================================
    function nnHandleProofUpload(ev) {
        const file = ev && ev.target && ev.target.files && ev.target.files[0];
        const statusEl = document.getElementById('nn-proof-status');
        if (!file) return;

        if (file.size > MAX_PROOF_BYTES) {
            toastSafe('Tệp vượt quá 900 KB — nên lưu trên Google Drive rồi dán link minh chứng để tránh nặng dữ liệu chung!');
            if (statusEl) {
                statusEl.innerHTML = '<span style="color:#991B1B; font-weight:700;">Tệp quá nặng (' + Math.round(file.size / 1024) + ' KB). Vui lòng dùng Link Google Drive!</span>';
            }
            ev.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = function () {
            modalCtx.proofData = String(reader.result || '');
            modalCtx.proofName = file.name || 'minh_chung';
            if (statusEl) {
                statusEl.innerHTML = 'Đã đính kèm: <strong>' + esc(modalCtx.proofName) + '</strong> (' + Math.max(1, Math.round(file.size / 1024)) + ' KB)';
            }
        };
        reader.onerror = function () {
            toastSafe('Không đọc được tệp minh chứng này.');
        };
        reader.readAsDataURL(file);
    }

    function nnClearProof() {
        modalCtx.proofData = '';
        modalCtx.proofName = '';
        const statusEl = document.getElementById('nn-proof-status');
        if (statusEl) statusEl.textContent = 'Đã gỡ tệp đính kèm.';
    }

    // =========================================================================
    // 9. TIẾP NHẬN CHỌN/SỬA CHỈ RIÊNG NCKH & NCTT (KHÔNG ĐỤNG GIỜ QUY ĐỔI)
    // =========================================================================
    function tryOpenEditForNckhOrNctt(logId) {
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st || !Array.isArray(st.logs)) return false;
        const found = st.logs.find(function (lg) { return lg && lg.id === logId; });
        if (!found) return false;
        if (isNckhGroup(found.group)) {
            nnOpenNckhModal(null, found, false);
            return true;
        }
        if (isNcttGroup(found.group)) {
            nnOpenNcttModal(found, false);
            return true;
        }
        return false; // Giờ Quy đổi & Dự giờ/TG để nguyên addon-quydoi.js xử lý!
    }

    function installSafeWrappers() {
        // 1. Chỉ tiếp nhận qdOpenQuickModal khi modeOrAll === 'NCKH' hoặc 'NCTT'
        if (typeof window.qdOpenQuickModal === 'function' && !window.qdOpenQuickModal.__wrappedNnV1) {
            origQdOpenQuickModal = window.qdOpenQuickModal;
            const wrapped = function (modeOrAll, preTaskId, prefillLog, forceModeSwitch) {
                if (modeOrAll === 'NCKH') {
                    if (prefillLog && prefillLog.id) {
                        nnOpenNckhModal(null, prefillLog, false);
                    } else {
                        nnOpenNckhModal('ALL', prefillLog || null, forceModeSwitch !== false);
                    }
                    return;
                }
                if (modeOrAll === 'NCTT') {
                    if (prefillLog && prefillLog.id) {
                        nnOpenNcttModal(prefillLog, false);
                    } else {
                        nnOpenNcttModal(prefillLog || null, forceModeSwitch !== false);
                    }
                    return;
                }
                return origQdOpenQuickModal.apply(this, arguments);
            };
            wrapped.__wrappedNnV1 = true;
            window.qdOpenQuickModal = wrapped;
        }

        // 2. Chỉ tiếp nhận qdSelectModalTab khi mode === 'NCKH' hoặc 'NCTT'
        if (typeof window.qdSelectModalTab === 'function' && !window.qdSelectModalTab.__wrappedNnV1) {
            origQdSelectModalTab = window.qdSelectModalTab;
            const wrappedTab = function (mode) {
                if (mode === 'NCKH') {
                    nnOpenNckhModal('ALL', null, true);
                    return;
                }
                if (mode === 'NCTT') {
                    nnOpenNcttModal(null, true);
                    return;
                }
                return origQdSelectModalTab.apply(this, arguments);
            };
            wrappedTab.__wrappedNnV1 = true;
            window.qdSelectModalTab = wrappedTab;
        }

        // 3. Tiếp nhận openLogModal nếu gọi trực tiếp với chuỗi/đối tượng NCKH hoặc NCTT
        if (typeof window.openLogModal === 'function' && !window.openLogModal.__wrappedNnV1) {
            origOpenLogModal = window.openLogModal;
            const wrappedOpen = function (prefillOrGroup) {
                if (typeof prefillOrGroup === 'string') {
                    if (isNckhGroup(prefillOrGroup)) { nnOpenNckhModal('ALL', null, true); return; }
                    if (isNcttGroup(prefillOrGroup)) { nnOpenNcttModal(null, true); return; }
                } else if (prefillOrGroup && typeof prefillOrGroup === 'object') {
                    if (isNckhGroup(prefillOrGroup.group)) { nnOpenNckhModal(null, prefillOrGroup, false); return; }
                    if (isNcttGroup(prefillOrGroup.group)) { nnOpenNcttModal(prefillOrGroup, false); return; }
                }
                return origOpenLogModal.apply(this, arguments);
            };
            wrappedOpen.__wrappedNnV1 = true;
            window.openLogModal = wrappedOpen;
        }

        // 4. Bọc các hàm Sửa dòng nếu tồn tại (chỉ chặn đúng dòng NCKH/NCTT)
        const editTargets = [
            ['qdEditLog', function (fn) { origQdEditLog = fn; }],
            ['editLog', function (fn) { origEditLog = fn; }],
            ['openEditLogModal', function (fn) { origOpenEditLogModal = fn; }]
        ];
        editTargets.forEach(function (pair) {
            const name = pair[0];
            const storeOrig = pair[1];
            if (typeof window[name] === 'function' && !window[name].__wrappedNnV1) {
                const orig = window[name];
                storeOrig(orig);
                const w = function (id) {
                    if (typeof id === 'string' && tryOpenEditForNckhOrNctt(id)) return;
                    return orig.apply(this, arguments);
                };
                w.__wrappedNnV1 = true;
                window[name] = w;
            }
        });

        // 5. Capture click trên nút Sửa (✏️) trong bảng #tab-logs để bắt cả bản ghi cũ NCKH/NCTT
        if (!window.__nnEditClickBound) {
            document.addEventListener('click', function (ev) {
                const tab = document.getElementById('tab-logs');
                if (!tab || !tab.contains(ev.target)) return;
                const btn = ev.target.closest('button');
                if (!btn) return;
                const oc = btn.getAttribute('onclick') || '';
                const m = oc.match(/(?:qdEditLog|editLog|openEditLogModal)\(\s*['"]([^'"]+)['"]\s*\)/);
                if (!m) return;
                if (tryOpenEditForNckhOrNctt(m[1])) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    ev.stopImmediatePropagation();
                }
            }, true);
            window.__nnEditClickBound = true;
        }

        // 6. Tự cập nhật thanh 6 nhóm NCKH & NCTT khi đổi tab / lưu / xóa / đổi tài khoản
        ['renderAll', 'renderLogs', 'switchTab', 'deleteLog', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(function (fnName) {
            const orig = window[fnName];
            if (typeof orig !== 'function' || orig.__wrappedNnRefreshV1) return;
            const w = function () {
                const res = orig.apply(this, arguments);
                try {
                    setTimeout(renderQuickStrip, 35);
                } catch (e) {}
                return res;
            };
            w.__wrappedNnRefreshV1 = true;
            window[fnName] = w;
        });
    }

    function installObservers() {
        if (typeof MutationObserver === 'undefined') return;
        const tab = document.getElementById('tab-logs');
        if (tab && !tabObserver) {
            tabObserver = new MutationObserver(function () {
                if (tab.classList.contains('active')) {
                    setTimeout(renderQuickStrip, 40);
                }
            });
            tabObserver.observe(tab, { attributes: true, attributeFilter: ['class'] });
        }
        const tbody = document.getElementById('logs-table-body');
        if (tbody && !logsObserver) {
            logsObserver = new MutationObserver(function () {
                setTimeout(renderQuickStrip, 50);
            });
            logsObserver.observe(tbody, { childList: true });
        }
    }

    function initNckhNcttAddon() {
        if (isInitialized) return;
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 50) setTimeout(initNckhNcttAddon, 180);
            else console.warn('[addon-nckh-nctt.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isInitialized = true;

        ensureStyles();
        installSafeWrappers();
        installObservers();
        renderQuickStrip();

        // Chạy bồi nhẹ phòng khi addon-quydoi.js nạp xong trễ hơn
        setTimeout(function () {
            installSafeWrappers();
            renderQuickStrip();
        }, 650);

        Object.assign(window, {
            nnGetVersion: function () { return VERSION_TAG; },
            nnToggleStrip: nnToggleStrip,
            nnSaveStripPlan: nnSaveStripPlan,
            nnOpenNckhModal: nnOpenNckhModal,
            nnOnNckhFilterChange: nnOnNckhFilterChange,
            nnOnNckhCodeChange: nnOnNckhCodeChange,
            nnUpdateNckhCalc: nnUpdateNckhCalc,
            nnSaveNckhEntry: nnSaveNckhEntry,
            nnOpenNckhCatalogModal: nnOpenNckhCatalogModal,
            nnFilterCatalogTable: nnFilterCatalogTable,
            nnPickCodeFromCatalog: nnPickCodeFromCatalog,
            nnOpenNcttModal: nnOpenNcttModal,
            nnUpdateNcttCalc: nnUpdateNcttCalc,
            nnSaveNcttEntry: nnSaveNcttEntry,
            nnHandleProofUpload: nnHandleProofUpload,
            nnClearProof: nnClearProof,
            nnSwitchToPicker: nnSwitchToPicker,
            nnSwitchToOtherTab: nnSwitchToOtherTab,
            nnRefreshStrip: renderQuickStrip
        });

        console.info('[addon-nckh-nctt.js] v' + VERSION_TAG + ' FULL (NCKH 35 mã & NCTT chuẩn 2026 — Giờ Quy đổi giữ nguyên) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initNckhNcttAddon, 35);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initNckhNcttAddon, 60);
            });
        }
    } catch (err) {
        console.error('[addon-nckh-nctt.js] Lỗi khởi tạo:', err);
    }
})();