// ... existing code ...
(function () {
    'use strict';

    const VERSION_TAG = '2.1';
    const STYLE_ID = 'addon-forms-css';
    const PRINT_PAGE_STYLE_ID = 'af-dynamic-print-page';
    const COL_WIDTHS_KEY = 'KHOA_XDD_FORM_COL_WIDTHS_V3';
    const ROW_HEIGHTS_KEY = 'KHOA_XDD_FORM_ROW_HEIGHTS_V3';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // 11 nhóm giờ quy đổi đồng bộ với addon-quydoi.js (QCCTNB 2026)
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

    function fmtDateVN(iso) {
        if (!iso) return '—';
        const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(iso);
    }

    function calcInclusiveDays(fromIso, toIso) {
        if (!fromIso || !toIso) return 0;
        const d1 = new Date(fromIso + 'T12:00:00');
        const d2 = new Date(toIso + 'T12:00:00');
        if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 < d1) return 0;
        return Math.round((d2 - d1) / 86400000) + 1;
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

    function isCoreLecturer(l) {
        return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
    }

    function isPrivileged(u) {
        const APP = getApp();
        const user = u || (APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null);
        if (!user) return false;
        if (user.isHead || user.isTech || user.id === 'GV01' || user.id === 'GV13') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(user));
    }

    function isLandscapeForm(formKey) {
        return formKey === 'giogiang';
    }

    function getSheetPixelWidth(formKey) {
        // A4 ngang 297mm = 1123px | A4 dọc 210mm = 794px (ở 96 DPI)
        return isLandscapeForm(formKey) ? 1123 : 794;
    }
// ... existing code ...
    function getActiveScopeSuffix() {
        const sel = document.getElementById('form-scope-select');
        if (!sel || sel.style.display === 'none') return 'CaNhan';
        return sel.value === 'KHOA' ? 'ToanKhoa' : 'CaNhan';
    }

    function getActiveScopeValue() {
        const sel = document.getElementById('form-scope-select');
        if (!isPrivileged() || !sel) return 'SELF';
        return sel.value === 'SELF' ? 'SELF' : 'KHOA';
    }
// ... existing code ...
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols th,
            #tab-forms #form-a4-sheet table.a4-table.af-compact-cols td {
                padding: 4px 3.5px !important;
            }

            /* Khổ ngang A4 (Landscape) dành riêng cho mẫu GIỜ GIẢNG (29,7cm × 21,0cm) */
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
            /* Cỡ chữ cô đọng cho bảng Toàn khoa khi có nhiều cột lớp (giống mẫu PDF 2026) */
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
            #tab-forms #form-a4-sheet .af-meta-strip {
                display: flex;
                flex-wrap: wrap;
                justify-content: center;
                gap: 4px 18px;
                font-size: 11pt;
                margin: 4px 0 8px;
                color: #000000;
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
            #tab-forms #form-a4-sheet table.a4-table th {
// ... existing code ...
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
// ... existing code ...
    /**
     * Chỉ áp dụng @page margin 1.5cm 1.5cm 1.5cm 2.5cm khi đang đứng ở mục SỐ LIỆU CHI TIẾT:
     *  - Mẫu GIỜ GIẢNG: A4 landscape (nằm ngang)
     *  - Các mẫu còn lại (NCKH, NCTT, DỰ GIỜ & TG): A4 portrait (dọc)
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
            const orient = isLandscapeForm(getActiveFormKey()) ? 'landscape' : 'portrait';
            const css = '@page { size: A4 ' + orient + '; margin: 1.5cm 1.5cm 1.5cm 2.5cm; }';
            if (pStyle.textContent !== css) pStyle.textContent = css;
        } else if (pStyle) {
            pStyle.remove();
        }
    }
// ... existing code ...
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

    // =========================================================================
    // 3B. LIÊN KẾT TRỰC TIẾP DỮ LIỆU TỪ "TỰ NHẬP GIỜ CÁ NHÂN" & "LỊCH GIẢNG"
    // =========================================================================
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

        const pick = function (vals, fb) {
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

        const dgPart = Number(gv && (gv.dgQuota !== undefined ? gv.dgQuota : qObj.dg));
        const tgPart = Number(gv && (gv.tgQuota !== undefined ? gv.tgQuota : qObj.tg));
        const dgtgSum = (isFinite(dgPart) ? dgPart : 0) + (isFinite(tgPart) ? tgPart : 0);

        return {
            gd: pick([gv && gv.directQuota, gv && gv.quotaGD, gv && gv.quotaTeaching, gv && gv.gdQuota, qObj.gd, qObj.direct, qObj.teaching], gdDef),
            nckh: pick([gv && gv.nckhQuota, gv && gv.quotaNCKH, qObj.nckh], nckhDef),
            nctt: pick([gv && gv.ncttQuota, gv && gv.quotaNCTT, qObj.nctt], ncttDef),
            dgtg: pick([gv && gv.dgtgQuota, gv && gv.quotaDGTG, dgtgSum > 0 ? dgtgSum : 0, qObj.dgtg], dgtgDef),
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
        if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
            return Number(lg.qdCalc.personalHours);
        }
        const candidates = [lg.qty, lg.hours, lg.amount];
        for (let i = 0; i < candidates.length; i++) {
            const n = Number(candidates[i]);
            if (candidates[i] !== undefined && candidates[i] !== '' && isFinite(n)) return n;
        }
        return 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        const direct = Number(lg.days !== undefined ? lg.days : (lg.qty !== undefined ? lg.qty : lg.amount));
        if (isFinite(direct) && direct > 0) return direct;
        return calcInclusiveDays(lg.fromDate || lg.startDate || lg.date, lg.toDate || lg.endDate || lg.fromDate || lg.date);
    }

    function getDgtgCount(lg) {
        if (!lg) return 1;
        const n = Number(lg.qty !== undefined ? lg.qty : lg.amount);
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
        const priv = isPrivileged(curUser);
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
        coreLecturers.forEach(function (l) {
            const p = extractPureName(l.name);
            if (p) pureNameToGv[p] = l;
        });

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
            const sessions = Array.isArray(sc.sessions) ? sc.sessions : [];
            sessions.forEach(function (s) {
                if (!s || s.isGuest) return;
                const rawGv = String(s.lecturer || '').trim();
                if (!rawGv || /tự nghiên cứu|phòng qlđt|ban coi thi/i.test(rawGv)) return;
                const gv = pureNameToGv[extractPureName(rawGv)];
                if (!gv || !scopedIds.has(gv.id)) return;
                const hrs = Number(s.hours) || 0;
                if (hrs <= 0) return;
                statsById[gv.id].directHours += hrs;
                directRows.push({
                    date: s.date || '',
                    session: s.session === 'C' ? 'Chiều' : 'Sáng',
                    className: sc.className || '',
                    campus: sc.campus === 'LTT' ? '58 LTT' : (sc.campus === 'TBH' ? '112 TBH' : (sc.campus || '')),
                    hp: sc.customHpCode || sc.hp || '',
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
            const gvId = lg.gvId || lg.lecturerId || '';
            if (!gvId || !scopedIds.has(gvId)) return;
            const stItem = statsById[gvId];
            if (!stItem) return;

            const cls = classifyLog(lg);
            const dateVal = lg.date || lg.fromDate || lg.startDate || '';

            if (cls.bucket === 'CONVERT') {
                const hrs = getLogHours(lg);
                stItem.convByGroup[cls.canonicalGroup] = (stItem.convByGroup[cls.canonicalGroup] || 0) + hrs;
                stItem.convTotal += hrs;
                convRows.push({ lg: lg, gvName: stItem.name, date: dateVal, group: cls.canonicalGroup, hours: hrs });
            } else if (cls.bucket === 'NCKH') {
                const hrs = getLogHours(lg);
                stItem.nckhHours += hrs;
                stItem.nckhCount += 1;
                nckhRows.push({ lg: lg, gvName: stItem.name, date: dateVal, hours: hrs });
            } else if (cls.bucket === 'NCTT') {
                const days = getNcttDays(lg);
                stItem.ncttDays += days;
                stItem.ncttTrips += 1;
                ncttRows.push({
                    lg: lg,
                    gvName: stItem.name,
                    fromDate: lg.fromDate || lg.startDate || dateVal,
                    toDate: lg.toDate || lg.endDate || lg.fromDate || dateVal,
                    days: days
                });
            } else if (cls.bucket === 'DGTG') {
                const cnt = getDgtgCount(lg);
                if (cls.canonicalGroup === 'Thao giảng') stItem.tgCount += cnt;
                else stItem.dgCount += cnt;
                dgtgRows.push({ lg: lg, gvName: stItem.name, date: dateVal, type: cls.canonicalGroup, count: cnt });
            }
        });

        const byDateAsc = function (a, b) {
            return String(a.date || a.fromDate || '').localeCompare(String(b.date || b.fromDate || ''));
        };
        directRows.sort(byDateAsc);
        convRows.sort(byDateAsc);
        nckhRows.sort(byDateAsc);
        ncttRows.sort(byDateAsc);
        dgtgRows.sort(byDateAsc);

        return {
            scope: scope,
            curUser: curUser,
            headObj: headObj,
            rows: scopedLecturers.map(function (l) { return statsById[l.id]; }),
            directRows: directRows,
            convRows: convRows,
            nckhRows: nckhRows,
            ncttRows: ncttRows,
            dgtgRows: dgtgRows,
            schedMeta: { approved: approvedSchedCnt, pending: pendingSchedCnt, draft: draftSchedCnt }
        };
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
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return dd + '/' + mm + '/' + d.getFullYear();
    }

    /**
     * Định dạng số kiểu Việt Nam dùng dấu phẩy thập phân:
     *  - Dùng minDec=1, maxDec=2 cho dòng Tổng cộng cá nhân (VD: 0,0 · 22,0 · 69,6 · 15,25)
     *  - Dùng minDec=0, maxDec=2 cho từng ô chi tiết (VD: 28 · 15,4 · 30,5 · 20,75)
     */
    function fmtPdfNum(val, minDec, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return minDec > 0 ? ('0,' + '0'.repeat(minDec)) : '0';
        const minD = minDec !== undefined ? minDec : 0;
        const maxD = maxDec !== undefined ? maxDec : 2;
        const p = Math.pow(10, maxD);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: minD, maximumFractionDigits: maxD });
    }

    function fmtBlankIfZero(val) {
        const r = Math.round((Number(val) || 0) * 100) / 100;
        return r > 0 ? fmtPdfNum(r, 0, 2) : '';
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

    /**
     * Chuẩn hóa tên lớp để gộp chính xác giữa Lịch giảng và Tự nhập giờ cá nhân
     * (VD: "Lớp TCLLCT K6A (CS2)", "TCLLCT-K6A", "6A" -> cùng mã "K6A"; "1B" -> "K1B")
     */
    function parseClassInfo(raw) {
        const clean = String(raw || '').replace(/\s+/g, ' ').trim();
        if (!clean) return { key: '__OTHER__', label: 'Khác', isOther: true, num: 999999, group: 9 };

        // Loại bỏ phần mở đầu "Lớp" và ghi chú cơ sở (CS1)/(CS2)/(58 LTT)/(112 TBH)
        let s = clean
            .replace(/^lớp\s+/i, '')
            .replace(/\(\s*(?:cs\s*\d+|58\s*ltt|112\s*tbh|cơ sở\s*\d+)\s*\)/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        let prefix = 'TC';
        let labelPrefix = '';
        if (/cao\s*cấp|\bccllct\b/i.test(s)) {
            prefix = 'CC';
            labelPrefix = 'CC.';
        } else if (/sơ\s*cấp|\bscllct\b/i.test(s)) {
            prefix = 'SC';
            labelPrefix = 'SC.';
        } else if (/bồi\s*dưỡng|\bbd\b/i.test(s) && !/trung\s*cấp|\btcllct\b/i.test(s)) {
            const rawKey = 'RAW_' + s.toLowerCase().replace(/[^a-z0-9\u00C0-\u1EF9]+/g, '');
            return { key: rawKey, label: s, isOther: false, num: 500000, group: 2 };
        }

        // Bắt mã khóa K1A, K36, khóa 6A, hoặc dạng ngắn 1B, 3A, 4A, 6A
        const mCohort = s.match(/(?:khóa|khoá|\bk\.?)\s*(\d+)([a-z]?)\b/i)
            || s.match(/^(\d+)([a-z]?)\b/i);
        if (mCohort) {
            const num = parseInt(mCohort[1], 10);
            const suf = (mCohort[2] || '').toUpperCase();
            const code = 'K' + num + suf;
            return {
                key: prefix + '_' + code,
                label: labelPrefix + code,
                isOther: false,
                num: isFinite(num) ? num : 99999,
                suffix: suf,
                group: prefix === 'TC' ? 0 : 1
            };
        }

        const rawKey = 'RAW_' + s.toLowerCase().replace(/[^a-z0-9\u00C0-\u1EF9]+/g, '');
        return { key: rawKey, label: s, isOther: false, num: 500000, suffix: '', group: 2 };
    }

    function compareClassInfo(a, b) {
        if (a.isOther !== b.isOther) return a.isOther ? 1 : -1;
        if (a.group !== b.group) return a.group - b.group;
        if (a.num !== b.num) return a.num - b.num;
        if ((a.suffix || '') !== (b.suffix || '')) return String(a.suffix || '').localeCompare(String(b.suffix || ''));
        return String(a.label || '').localeCompare(String(b.label || ''), 'vi');
    }

    function extractHpCodesFromText(text) {
        const matches = String(text || '').match(/\b[A-E]\.(?:III|II|IV|I|V)\b/gi);
        return matches ? matches.map(function (x) { return x.toUpperCase(); }) : [];
    }

    function computeFacultyWidths(numClassCols) {
        const m = Math.max(1, numClassCols);
        let stt, name, role, eachRight;
        if (m <= 6) {
            stt = 3.0; name = 14.5; role = 6.5; eachRight = 5.8;
        } else if (m <= 13) {
            stt = 2.6; name = 12.2; role = 5.4; eachRight = 5.0;
        } else {
            stt = 2.3; name = 10.2; role = 4.6; eachRight = 4.4;
        }
        const rem = Math.max(10, 100 - stt - name - role - (eachRight * 7));
        const eachClass = Math.round((rem / m) * 100) / 100;
        const arr = [stt, name, role];
        for (let i = 0; i < m; i++) arr.push(eachClass);
        for (let j = 0; j < 7; j++) arr.push(eachRight);

        const sumSoFar = arr.reduce(function (s, v) { return s + v; }, 0);
        arr[arr.length - 1] = Math.round((arr[arr.length - 1] + (100 - sumSoFar)) * 100) / 100;
        return arr;
    }

    function buildPartyHeaderHTML(subDeptLine, showDate) {
        const withDate = showDate !== false;
        return (
            '<div class="a4-head-grid">' +
                '<div>' +
                    '<div style="text-transform:uppercase;">TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div>' +
                    '<div style="font-weight:700; text-transform:uppercase;">' + esc(subDeptLine || 'KHOA XÂY DỰNG ĐẢNG') + '</div>' +
                    '<div style="font-weight:700; line-height:1.1; margin-top:2px;">*</div>' +
                '</div>' +
                '<div>' +
                    '<div style="font-weight:700; text-transform:uppercase; display:inline-block; border-bottom:1px solid #000000; padding-bottom:2px;">ĐẢNG CỘNG SẢN VIỆT NAM</div>' +
                    (withDate ? ('<div style="font-style:italic; margin-top:5px;">' + esc(buildDocDateLine()) + '</div>') : '') +
                '</div>' +
            '</div>'
        );
    }

    function buildSignatureFooterHTML(ds, isPersonalReport) {
        const headName = (ds.headObj && ds.headObj.name) ? ds.headObj.name : 'Trưởng khoa';
        const userName = (ds.curUser && formatFullLecturerName(ds.curUser)) || headName;
        if (isPersonalReport) {
            return (
                '<div class="a4-footer-grid">' +
                    '<div style="text-align:center;">' +
                        '<div style="font-weight:700;">XÁC NHẬN CỦA KHOA</div>' +
                        '<div style="font-weight:700;">TRƯỞNG KHOA</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                    '</div>' +
                    '<div style="text-align:center;">' +
                        '<div style="font-weight:700;">NGƯỜI KÊ KHAI</div>' +
                        '<div style="font-style:italic; font-size:10.5pt;">(Ký và ghi rõ họ tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(userName) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }
        return (
            '<div class="a4-footer-grid">' +
                '<div style="font-size:10.5pt; line-height:1.4;">' +
                    '<strong><i>Nơi nhận:</i></strong><br>' +
                    '- Ban Giám hiệu (báo cáo);<br>' +
                    '- Phòng QLĐT&amp;NCKH;<br>' +
                    '- Lưu Khoa Xây dựng Đảng.' +
                '</div>' +
                '<div style="text-align:center;">' +
                    '<div style="font-weight:700;">KHOA XÂY DỰNG ĐẢNG</div>' +
                    '<div style="font-weight:700;">TRƯỞNG KHOA</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(headName) + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function fmtDiffHTML(val, unit) {
        const r = Math.round(val * 100) / 100;
        if (r > 0) return '<span class="af-diff-pos">+' + fmtNum(r, 2) + (unit || '') + '</span>';
        if (r < 0) return '<span class="af-diff-neg">' + fmtNum(r, 2) + (unit || '') + '</span>';
        return '0' + (unit || '');
    }

    // 1. MẪU GIỜ GIẢNG — KHỔ NGANG (LANDSCAPE A4) KHỚP 100% 2 MẪU PDF CHUẨN 2026
    function buildGioGiangHTML(ds) {
        const workYear = getWorkingYear();
        const updatedStr = formatUpdatedDateVN();
        const docDateLine = buildDocDateLine();
        const headCleanName = formatCleanNameForPdf(ds.headObj) || 'Trưởng khoa';

        // ---------- MẪU 1: TỔNG HỢP GIỜ GIẢNG TOÀN KHOA (DÀNH CHO TRƯỞNG KHOA) ----------
        if (ds.scope === 'KHOA') {
            const classInfoMap = {};
            const perGvByClass = {};
            const perGvCnl = {};
            const perGvOtherConv = {};

            ds.rows.forEach(function (r) {
                perGvByClass[r.id] = {};
                perGvCnl[r.id] = 0;
                perGvOtherConv[r.id] = 0;
            });

            // Gom giờ giảng trực tiếp (từ Lịch giảng đã duyệt) theo từng lớp
            ds.directRows.forEach(function (dr) {
                const cInfo = parseClassInfo(dr.className);
                if (!classInfoMap[cInfo.key]) classInfoMap[cInfo.key] = cInfo;
                if (!perGvByClass[dr.gvId]) perGvByClass[dr.gvId] = {};
                perGvByClass[dr.gvId][cInfo.key] = (perGvByClass[dr.gvId][cInfo.key] || 0) + (Number(dr.hours) || 0);
            });

            // Gom 11 nhóm giờ quy đổi (từ Tự nhập giờ cá nhân) theo từng lớp; tách riêng Chủ nhiệm lớp (100%)
            ds.convRows.forEach(function (cr) {
                const lg = cr.lg || {};
                const gvId = lg.gvId || lg.lecturerId || '';
                if (!gvId || !perGvByClass[gvId]) return;
                const rawCls = (lg.qdCalc && lg.qdCalc.className) || lg.className || '';
                const cInfo = parseClassInfo(rawCls);
                if (!classInfoMap[cInfo.key]) classInfoMap[cInfo.key] = cInfo;
                const h = Number(cr.hours) || 0;
                perGvByClass[gvId][cInfo.key] = (perGvByClass[gvId][cInfo.key] || 0) + h;
                if (cr.group === 'Chủ nhiệm Lớp') {
                    perGvCnl[gvId] = (perGvCnl[gvId] || 0) + h;
                } else {
                    perGvOtherConv[gvId] = (perGvOtherConv[gvId] || 0) + h;
                }
            });

            // Luôn đảm bảo có cột "Khác" ở cuối nhóm lớp giống mẫu PDF
            if (!classInfoMap['__OTHER__']) {
                classInfoMap['__OTHER__'] = { key: '__OTHER__', label: 'Khác', isOther: true, num: 999999, group: 9 };
            }

            const classCols = Object.values(classInfoMap).sort(compareClassInfo);
            const totalCols = 3 + classCols.length + 7;
            const widthArr = computeFacultyWidths(classCols.length);
            const tableCls = totalCols >= 18 ? 'a4-table af-ultra-wide-cols' : 'a4-table af-wide-cols';

            const classSums = {};
            classCols.forEach(function (c) { classSums[c.key] = 0; });
            let sumDirect = 0, sumCnl = 0, sumOtherConv = 0, sumConvTot = 0, sumGrand = 0, sumQuota = 0;

            const bodyRows = ds.rows.map(function (r, idx) {
                const cleanName = formatCleanNameForPdf(r.gv) || r.name;
                const posRank = formatShortPosRank(r.gv);
                const direct = Number(r.directHours) || 0;
                const cnl = Number(perGvCnl[r.id]) || 0;
                const otherConv = Number(perGvOtherConv[r.id]) || 0;
                const convTot = cnl + otherConv;
                const grand = direct + convTot;
                const quota = Number(r.quotas.gd) || 0;
                const diff = grand - quota;

                sumDirect += direct;
                sumCnl += cnl;
                sumOtherConv += otherConv;
                sumConvTot += convTot;
                sumGrand += grand;
                sumQuota += quota;

                const clsCells = classCols.map(function (c) {
                    const v = Math.round(((perGvByClass[r.id] && perGvByClass[r.id][c.key]) || 0) * 100) / 100;
                    classSums[c.key] += v;
                    return v > 0
                        ? ('<td class="af-align-right">' + fmtPdfNum(v, 0, 2) + '</td>')
                        : '<td class="af-align-right af-zero-muted">0</td>';
                }).join('');

                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-left"><strong>' + esc(cleanName) + '</strong></td>' +
                        '<td class="af-align-center">' + esc(posRank) + '</td>' +
                        clsCells +
                        '<td class="af-align-right">' + fmtPdfNum(direct, 0, 2) + '</td>' +
                        '<td class="af-align-right">' + fmtPdfNum(cnl, 0, 2) + '</td>' +
                        '<td class="af-align-right">' + fmtPdfNum(otherConv, 0, 2) + '</td>' +
                        '<td class="af-align-right"><strong>' + fmtPdfNum(convTot, 0, 2) + '</strong></td>' +
                        '<td class="af-align-right"><strong>' + fmtPdfNum(grand, 0, 2) + '</strong></td>' +
                        '<td class="af-align-right">' + fmtPdfNum(quota, 0, 2) + '</td>' +
                        '<td class="af-align-right">' + fmtDiffHTML(diff, '') + '</td>' +
                    '</tr>'
                );
            }).join('');

            const sumClsCells = classCols.map(function (c) {
                return '<td class="af-align-right">' + fmtPdfNum(classSums[c.key], 0, 2) + '</td>';
            }).join('');
            const sumDiff = sumGrand - sumQuota;

            const compilerName = formatCleanNameForPdf(ds.curUser) || headCleanName;

            return (
                buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
                '<div class="a4-title">BẢNG TỔNG HỢP GIỜ GIẢNG TRUNG CẤP LÝ LUẬN CHÍNH TRỊ NĂM ' + esc(workYear) + '</div>' +
                '<div class="a4-sub"><i>(Tổng hợp đầy đủ các cột theo biểu mẫu quy đổi mới, tính 100% giờ chủ nhiệm lớp, cập nhật ngày ' + esc(updatedStr) + ')</i></div>' +
                '<table class="' + tableCls + '" data-af-init-widths="' + esc(JSON.stringify(widthArr)) + '">' +
                    '<thead>' +
                        '<tr>' +
                            '<th rowspan="2">STT</th>' +
                            '<th rowspan="2">HỌ VÀ TÊN<br>GIẢNG VIÊN</th>' +
                            '<th rowspan="2">Chức vụ /<br>Ngạch</th>' +
                            '<th colspan="' + classCols.length + '">SỐ GIỜ THỰC HIỆN Ở CÁC LỚP TRUNG CẤP LÝ LUẬN CHÍNH TRỊ (GIỜ)</th>' +
                            '<th colspan="4">CHI TIẾT GIỜ GIẢNG VÀ GIỜ QUY ĐỔI</th>' +
                            '<th colspan="3">TỔNG HỢP THỰC HIỆN NGHĨA VỤ NĂM ' + esc(workYear) + '</th>' +
                        '</tr>' +
                        '<tr>' +
                            classCols.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('') +
                            '<th>Giảng bài,<br>báo cáo</th>' +
                            '<th>Chủ nhiệm<br>lớp (100%)</th>' +
                            '<th>Quy đổi<br>khác</th>' +
                            '<th>Tổng giờ<br>quy đổi</th>' +
                            '<th>Tổng số giờ<br>TCLLCT</th>' +
                            '<th>Giờ nghĩa<br>vụ</th>' +
                            '<th>Giờ<br>vượt/thiếu</th>' +
                        '</tr>' +
                    '</thead>' +
                    '<tbody>' +
                        (bodyRows || ('<tr><td colspan="' + totalCols + '" class="af-empty-td">Chưa có dữ liệu giảng viên cơ hữu.</td></tr>')) +
                        '<tr class="af-row-total">' +
                            '<td class="af-align-center">Σ</td>' +
                            '<td class="af-align-left"><strong>TỔNG CỘNG</strong></td>' +
                            '<td class="af-align-center">' + ds.rows.length + ' giảng viên</td>' +
                            sumClsCells +
                            '<td class="af-align-right">' + fmtPdfNum(sumDirect, 0, 2) + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(sumCnl, 0, 2) + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(sumOtherConv, 0, 2) + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(sumConvTot, 0, 2) + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(sumGrand, 0, 2) + '</td>' +
                            '<td class="af-align-right">' + fmtPdfNum(sumQuota, 0, 2) + '</td>' +
                            '<td class="af-align-right">' + fmtDiffHTML(sumDiff, '') + '</td>' +
                        '</tr>' +
                    '</tbody>' +
                '</table>' +
                '<div class="af-note-line">' +
                    'Ghi chú: Cột "Giảng bài, báo cáo" liên kết tự động từ ' + ds.schedMeta.approved + ' lịch giảng đã duyệt' +
                    ((ds.schedMeta.pending || ds.schedMeta.draft) ? (' (còn ' + ds.schedMeta.pending + ' lịch chờ ký, ' + ds.schedMeta.draft + ' lịch nháp chưa cộng)') : '') +
                    '; các cột giờ quy đổi liên kết trực tiếp từ mục "Tự nhập giờ cá nhân" (' + ds.convRows.length + ' bản ghi).' +
                '</div>' +
                '<div class="a4-footer-grid">' +
                    '<div style="text-align:center;">' +
                        '<div style="font-weight:700; text-transform:uppercase;">NGƯỜI LẬP BẢNG</div>' +
                        '<div style="font-style:italic; font-size:10.5pt;">(Ký, ghi họ và tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(compilerName) + '</div>' +
                    '</div>' +
                    '<div style="text-align:center;">' +
                        '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                        '<div style="font-weight:700; text-transform:uppercase;">TRƯỞNG KHOA/PHÒNG</div>' +
                        '<div style="font-style:italic; font-size:10.5pt;">(Ký, ghi họ và tên)</div>' +
                        '<br><br><br>' +
                        '<div style="font-weight:700;">' + esc(headCleanName) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }

        // ---------- MẪU 2: BẢNG KÊ KHAI SỐ GIỜ THỰC HIỆN CÁ NHÂN (16 CỘT ĐÚNG PDF) ----------
        const me = ds.rows[0];
        const meNameClean = me ? (formatCleanNameForPdf(me.gv) || me.name) : '';
        const quota = me ? (Number(me.quotas.gd) || 270) : 270;

        const clsBucketMap = {};
        const ensureBucket = function (rawCls) {
            const info = parseClassInfo(rawCls);
            if (!clsBucketMap[info.key]) {
                const cols = {};
                CONVERT_COLS.forEach(function (c) { cols[c.key] = 0; });
                clsBucketMap[info.key] = {
                    info: info,
                    hpList: [],
                    direct: 0,
                    cols: cols
                };
            }
            return clsBucketMap[info.key];
        };

        ds.directRows.forEach(function (dr) {
            const b = ensureBucket(dr.className);
            b.direct += Number(dr.hours) || 0;
            const hpStr = String(dr.hp || '').trim();
            if (hpStr && b.hpList.indexOf(hpStr) === -1) {
                b.hpList.push(hpStr);
            }
        });

        ds.convRows.forEach(function (cr) {
            const lg = cr.lg || {};
            const rawCls = (lg.qdCalc && lg.qdCalc.className) || lg.className || '';
            const b = ensureBucket(rawCls);
            b.cols[cr.group] = (b.cols[cr.group] || 0) + (Number(cr.hours) || 0);
            if (b.hpList.length === 0) {
                extractHpCodesFromText((lg.content || '') + ' ' + (lg.desc || '')).forEach(function (code) {
                    if (b.hpList.indexOf(code) === -1) b.hpList.push(code);
                });
            }
        });

        const sortedBuckets = Object.values(clsBucketMap).sort(function (a, b) {
            return compareClassInfo(a.info, b.info);
        });

        let sumDirect = 0;
        const sumCols = {};
        CONVERT_COLS.forEach(function (c) { sumCols[c.key] = 0; });
        let sumGrand = 0;

        const personalRowsHTML = sortedBuckets.map(function (b, idx) {
            let rowTotal = b.direct;
            sumDirect += b.direct;

            const convCells = CONVERT_COLS.map(function (c) {
                const v = b.cols[c.key] || 0;
                sumCols[c.key] += v;
                rowTotal += v;
                return '<td class="af-align-right">' + fmtBlankIfZero(v) + '</td>';
            }).join('');

            sumGrand += rowTotal;
            return (
                '<tr>' +
                    '<td class="af-align-center">' + (idx + 1) + '</td>' +
                    '<td class="af-align-center"><strong>' + esc(b.info.label) + '</strong></td>' +
                    '<td class="af-align-center">' + esc(b.hpList.join(', ')) + '</td>' +
                    '<td class="af-align-right">' + fmtBlankIfZero(b.direct) + '</td>' +
                    convCells +
                    '<td class="af-align-right"><strong>' + fmtPdfNum(rowTotal, 0, 2) + '</strong></td>' +
                '</tr>'
            );
        }).join('');

        const diff = sumGrand - quota;
        const diffLabel = diff >= 0 ? 'Số giờ vượt' : 'Số giờ thiếu';
        const diffValStr = fmtPdfNum(Math.abs(diff), 1, 2);
        const diffColorCls = diff >= 0 ? 'af-diff-pos' : 'af-diff-neg';

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG', false) +
            '<div class="a4-title">BẢNG KÊ KHAI SỐ GIỜ THỰC HIỆN NĂM ' + esc(workYear) + '</div>' +
            '<div class="a4-sub"><strong>Chương trình đào tạo Trung cấp lý luận chính trị</strong></div>' +
            '<div class="af-personal-meta">' +
                '<div class="af-personal-meta-row">' +
                    '<span>Họ và tên giảng viên: <strong>' + esc(meNameClean) + '</strong></span>' +
                    '<span>Cập nhật: ' + esc(updatedStr) + '</span>' +
                '</div>' +
                '<div class="af-personal-meta-row">' +
                    '<span>Đơn vị tính quy đổi: <strong>' + fmtPdfNum(quota, 0, 1) + ' giờ chuẩn</strong></span>' +
                    '<span>' + diffLabel + ': <span class="' + diffColorCls + '">' + diffValStr + '</span></span>' +
                '</div>' +
            '</div>' +
            '<table class="a4-table af-wide-cols" data-af-init-widths="' + esc(JSON.stringify(GIOGIANG_PERSONAL_WIDTHS)) + '">' +
                '<thead>' +
                    '<tr>' +
                        '<th rowspan="3">STT</th>' +
                        '<th rowspan="3">TÊN LỚP</th>' +
                        '<th colspan="13">NỘI DUNG THỰC HIỆN</th>' +
                        '<th rowspan="3">Tổng số<br>giờ</th>' +
                    '</tr>' +
                    '<tr>' +
                        '<th colspan="2">Giảng bài, báo<br>cáo</th>' +
                        '<th rowspan="2">Ra đề<br>thi</th>' +
                        '<th rowspan="2">Coi thi,<br>Giám sát<br>thi</th>' +
                        '<th rowspan="2">Hướng<br>dẫn đi<br>NCTT</th>' +
                        '<th rowspan="2">Chấm<br>thi</th>' +
                        '<th rowspan="2">Chấm bài<br>thu hoạch</th>' +
                        '<th rowspan="2">Hướng<br>dẫn KL</th>' +
                        '<th colspan="2">HĐT<br>tốt nghiệp</th>' +
                        '<th colspan="2">HĐT<br>chấm KL</th>' +
                        '<th rowspan="2">Chủ<br>nhiệm<br>lớp</th>' +
                    '</tr>' +
                    '<tr>' +
                        '<th>Học phần</th>' +
                        '<th>Số giờ</th>' +
                        '<th>Ủy<br>viên</th>' +
                        '<th>Chấm thi<br>TN</th>' +
                        '<th>Ủy<br>viên</th>' +
                        '<th>Chấm<br>KL</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' +
                    (personalRowsHTML || '<tr><td colspan="16" class="af-empty-td">Chưa có giờ giảng đã duyệt hoặc bản ghi Giờ quy đổi trong mục "TỰ NHẬP GIỜ CÁ NHÂN".</td></tr>') +
                    '<tr class="af-row-total">' +
                        '<td colspan="3" class="af-align-center"><strong>TỔNG CỘNG</strong></td>' +
                        '<td class="af-align-right">' + fmtPdfNum(sumDirect, 1, 2) + '</td>' +
                        CONVERT_COLS.map(function (c) {
                            return '<td class="af-align-right">' + fmtPdfNum(sumCols[c.key], 1, 2) + '</td>';
                        }).join('') +
                        '<td class="af-align-right">' + fmtPdfNum(sumGrand, 1, 2) + '</td>' +
                    '</tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="af-note-line">' +
                'Số liệu tự động tổng hợp từ Lịch giảng đã duyệt (' + ds.directRows.length + ' buổi) và mục "Tự nhập giờ cá nhân" (' + ds.convRows.length + ' bản ghi). ' +
                ((ds.schedMeta.pending || ds.schedMeta.draft) ? ('Lưu ý: ' + ds.schedMeta.pending + ' lịch chờ ký, ' + ds.schedMeta.draft + ' lịch nháp chưa được cộng.') : '') +
            '</div>' +
            '<div class="a4-footer-grid">' +
                '<div>&nbsp;</div>' +
                '<div style="text-align:center;">' +
                    '<div style="font-style:italic; margin-bottom:2px;">' + esc(docDateLine) + '</div>' +
                    '<div style="font-weight:700;">Người kê khai</div>' +
                    '<div style="font-style:italic; font-size:10.5pt;">(Ký, ghi họ và tên)</div>' +
                    '<br><br><br>' +
                    '<div style="font-weight:700;">' + esc(meNameClean) + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    // 2. MẪU NCKH — KHỔ DỌC (PORTRAIT A4)
    function buildNckhHTML(ds) {
        const isKhoa = ds.scope === 'KHOA';
        let sumQ = 0, sumCnt = 0, sumH = 0;

        const sumRows = ds.rows.map(function (r, idx) {
            const pct = r.quotas.nckh > 0 ? (r.nckhHours / r.quotas.nckh) * 100 : 0;
            const diff = r.nckhHours - r.quotas.nckh;
            sumQ += r.quotas.nckh;
            sumCnt += r.nckhCount;
            sumH += r.nckhHours;
            return (
                '<tr>' +
                    '<td class="af-align-center">' + (idx + 1) + '</td>' +
                    '<td class="af-align-left"><strong>' + esc(r.name) + '</strong></td>' +
                    '<td class="af-align-right">' + fmtNum(r.quotas.nckh, 1) + '</td>' +
                    '<td class="af-align-center">' + r.nckhCount + '</td>' +
                    '<td class="af-align-right"><strong>' + fmtNum(r.nckhHours, 1) + '</strong></td>' +
                    '<td class="af-align-right">' + fmtNum(pct, 1) + '%</td>' +
                    '<td class="af-align-right">' + fmtDiffHTML(diff, '') + '</td>' +
                    '<td class="af-align-center">' + (pct >= 100 ? 'Đạt' : 'Chưa đủ') + '</td>' +
                '</tr>'
            );
        }).join('');

        const detailBody = ds.nckhRows.length
            ? ds.nckhRows.map(function (item, idx) {
                const lg = item.lg;
                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-center">' + esc(fmtDateVN(item.date)) + '</td>' +
                        (isKhoa ? '<td class="af-align-left">' + esc(item.gvName) + '</td>' : '') +
                        '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                        '<td class="af-align-center">' + esc(lg.nckhCode || '—') + '</td>' +
                        '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                        '<td class="af-align-right"><strong>' + fmtNum(item.hours, 1) + '</strong></td>' +
                    '</tr>'
                );
            }).join('')
            : '<tr><td colspan="' + (isKhoa ? 7 : 6) + '" class="af-empty-td">Chưa có công trình NCKH nào được nhập trong mục "TỰ NHẬP GIỜ CÁ NHÂN".</td></tr>';

        const detailWidths = isKhoa ? [5, 11, 18, 28, 12, 17, 9] : [6, 12, 39, 14, 19, 10];
        const sumPct = sumQ > 0 ? (sumH / sumQ) * 100 : 0;

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG') +
            '<div class="a4-title">BẢNG KÊ GIỜ NGHIÊN CỨU KHOA HỌC NĂM 2027</div>' +
            '<div class="a4-sub">' + (isKhoa ? 'Phạm vi: Toàn Khoa (' + ds.rows.length + ' GV cơ hữu)' : 'Giảng viên: <strong>' + esc(ds.rows[0] ? ds.rows[0].name : '') + '</strong>') + ' &nbsp;|&nbsp; <em>Liên kết tự động từ Tự nhập giờ cá nhân</em></div>' +
            '<div class="af-section-hdr">I. CHI TIẾT CÔNG TRÌNH, BÀI VIẾT, ĐỀ TÀI ĐÃ GHI NHẬN</div>' +
            '<table class="a4-table" data-af-init-widths="' + esc(JSON.stringify(detailWidths)) + '">' +
                '<thead><tr><th>STT</th><th>Ngày</th>' + (isKhoa ? '<th>Giảng viên</th>' : '') + '<th>Tên công trình / đề tài / bài viết</th><th>Mã / Cấp độ</th><th>Số QĐ / Minh chứng</th><th>Giờ chuẩn</th></tr></thead>' +
                '<tbody>' + detailBody +
                    '<tr class="af-row-total"><td colspan="' + (isKhoa ? 6 : 5) + '" class="af-align-right"><strong>Tổng giờ NCKH thực hiện:</strong></td><td class="af-align-right">' + fmtNum(sumH, 1) + '</td></tr>' +
                '</tbody>' +
            '</table>' +
            '<div class="af-section-hdr">II. TỔNG HỢP ĐỊNH MỨC &amp; ĐÁNH GIÁ</div>' +
            '<table class="a4-table af-compact-cols" data-af-init-widths="' + esc(JSON.stringify([6, 26, 12, 10, 12, 11, 12, 11])) + '">' +
                '<thead><tr><th>STT</th><th>Họ và tên</th><th>Định mức</th><th>Số CT</th><th>Thực hiện</th><th>% Đạt</th><th>Thiếu/Vượt</th><th>Đánh giá</th></tr></thead>' +
                '<tbody>' + sumRows +
                    (isKhoa ? '<tr class="af-row-total"><td colspan="2" class="af-align-center"><strong>TỔNG CỘNG TOÀN KHOA</strong></td><td class="af-align-right">' + fmtNum(sumQ, 1) + '</td><td class="af-align-center">' + sumCnt + '</td><td class="af-align-right">' + fmtNum(sumH, 1) + '</td><td class="af-align-right">' + fmtNum(sumPct, 1) + '%</td><td class="af-align-right">' + fmtDiffHTML(sumH - sumQ, '') + '</td><td class="af-align-center">—</td></tr>' : '') +
                '</tbody>' +
            '</table>' +
            buildSignatureFooterHTML(ds, !isKhoa)
        );
    }

    // 3. MẪU NCTT — KHỔ DỌC (PORTRAIT A4)
    function buildNcttHTML(ds) {
        const isKhoa = ds.scope === 'KHOA';
        let sumQ = 0, sumTrips = 0, sumDays = 0;

        const detailBody = ds.ncttRows.length
            ? ds.ncttRows.map(function (item, idx) {
                const lg = item.lg;
                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        (isKhoa ? '<td class="af-align-left">' + esc(item.gvName) + '</td>' : '') +
                        '<td class="af-align-center">' + esc(fmtDateVN(item.fromDate)) + '</td>' +
                        '<td class="af-align-center">' + esc(fmtDateVN(item.toDate)) + '</td>' +
                        '<td class="af-align-left">' + esc(lg.location || lg.place || '—') + '</td>' +
                        '<td class="af-align-left">' + esc(lg.content || lg.desc || '—') + '</td>' +
                        '<td class="af-align-right"><strong>' + fmtNum(item.days, 1) + '</strong></td>' +
                        '<td class="af-align-left">' + formatProofTextHTML(lg) + '</td>' +
                    '</tr>'
                );
            }).join('')
            : '<tr><td colspan="' + (isKhoa ? 8 : 7) + '" class="af-empty-td">Chưa có đợt Nghiên cứu thực tế nào được nhập trong mục "TỰ NHẬP GIỜ CÁ NHÂN".</td></tr>';

        const sumRows = ds.rows.map(function (r, idx) {
            const pct = r.quotas.nctt > 0 ? (r.ncttDays / r.quotas.nctt) * 100 : 0;
            const diff = r.ncttDays - r.quotas.nctt;
            sumQ += r.quotas.nctt;
            sumTrips += r.ncttTrips;
            sumDays += r.ncttDays;
            return (
                '<tr>' +
                    '<td class="af-align-center">' + (idx + 1) + '</td>' +
                    '<td class="af-align-left"><strong>' + esc(r.name) + '</strong></td>' +
                    '<td class="af-align-center">' + fmtNum(r.quotas.nctt, 0) + '</td>' +
                    '<td class="af-align-center">' + r.ncttTrips + '</td>' +
                    '<td class="af-align-center"><strong>' + fmtNum(r.ncttDays, 1) + '</strong></td>' +
                    '<td class="af-align-right">' + fmtNum(pct, 1) + '%</td>' +
                    '<td class="af-align-right">' + fmtDiffHTML(diff, '') + '</td>' +
                    '<td class="af-align-center">' + (pct >= 100 ? 'Đạt' : 'Chưa đủ') + '</td>' +
                '</tr>'
            );
        }).join('');

        const detailWidths = isKhoa ? [5, 16, 10, 10, 17, 19, 8, 15] : [6, 12, 12, 22, 23, 9, 16];
        const sumPct = sumQ > 0 ? (sumDays / sumQ) * 100 : 0;

        return (
            buildPartyHeaderHTML('KHOA XÂY DỰNG ĐẢNG') +
            '<div class="a4-title">BẢNG THỐNG KÊ NGHIÊN CỨU THỰC TẾ (NCTT) NĂM 2027</div>' +
            '<div class="a4-sub">' + (isKhoa ? 'Phạm vi: Toàn Khoa (' + ds.rows.length + ' GV cơ hữu)' : 'Giảng viên: <strong>' + esc(ds.rows[0] ? ds.rows[0].name : '') + '</strong>') + ' &nbsp;|&nbsp; <em>Liên kết tự động từ Tự nhập giờ cá nhân</em></div>' +
            '<div class="af-section-hdr">I. KÊ KHAI CHI TIẾT CÁC ĐỢT NGHIÊN CỨU THỰC TẾ</div>' +
            '<table class="a4-table af-compact-cols" data-af-init-widths="' + esc(JSON.stringify(detailWidths)) + '">' +
                '<thead><tr><th>STT</th>' + (isKhoa ? '<th>Giảng viên</th>' : '') + '<th>Từ ngày</th><th>Đến ngày</th><th>Địa điểm / Cơ sở</th><th>Chủ đề / Nội dung</th><th>Số ngày</th><th>Số QĐ / Minh chứng</th></tr></thead>' +
                '<tbody>' + detailBody + '</tbody>' +
            '</table>' +
            '<div class="af-section-hdr">II. TỔNG HỢP THIẾU / VƯỢT ĐỊNH MỨC &amp; ĐÁNH GIÁ</div>' +
            '<table class="a4-table af-compact-cols" data-af-init-widths="' + esc(JSON.stringify([6, 26, 12, 9, 12, 11, 12, 12])) + '">' +
                '<thead><tr><th>STT</th><th>Họ và tên</th><th>Định mức</th><th>Số đợt</th><th>Thực hiện</th><th>% Đạt</th><th>Thiếu/Vượt</th><th>Đánh giá</th></tr></thead>' +
                '<tbody>' + sumRows +
                    (isKhoa ? '<tr class="af-row-total"><td colspan="2" class="af-align-center"><strong>TỔNG CỘNG TOÀN KHOA</strong></td><td class="af-align-center">' + fmtNum(sumQ, 0) + '</td><td class="af-align-center">' + sumTrips + '</td><td class="af-align-center">' + fmtNum(sumDays, 1) + '</td><td class="af-align-right">' + fmtNum(sumPct, 1) + '%</td><td class="af-align-right">' + fmtDiffHTML(sumDays - sumQ, '') + '</td><td class="af-align-center">—</td></tr>' : '') +
                '</tbody>' +
            '</table>' +
            buildSignatureFooterHTML(ds, !isKhoa)
        );
    }

    // 4. MẪU DỰ GIỜ & TG — KHỔ DỌC (PORTRAIT A4)
    function buildDgtgHTML(ds) {
        const isKhoa = ds.scope === 'KHOA';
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
            '<div class="a4-title">BẢNG TỔNG HỢP DỰ GIỜ &amp; THAO GIẢNG NĂM 2027</div>' +
            '<div class="a4-sub">' + (isKhoa ? 'Phạm vi: Toàn Khoa (' + ds.rows.length + ' GV cơ hữu)' : 'Giảng viên: <strong>' + esc(ds.rows[0] ? ds.rows[0].name : '') + '</strong>') + ' &nbsp;|&nbsp; <em>Liên kết tự động từ Tự nhập giờ cá nhân</em></div>' +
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
            setTimeout(fitFormSheet, 100);
        } catch (err) {
            console.warn('[addon-forms.js] Lỗi tổng hợp biểu mẫu:', err);
        } finally {
            isRenderingForm = false;
        }
    }
// ... existing code ...
    function attachTableResizers(table, tableKey, widthsPct, colCount) {
        // 1. Tay nắm kéo độ rộng cột (hỗ trợ cả thead 2 dòng có colspan/rowspan)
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
// ... existing code ...
    function syncFitPreview() {
        try {
            requestAnimationFrame(fitFormSheet);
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
            const scopeVal = getActiveScopeValue();
            const colStore = readJsonStorage(COL_WIDTHS_KEY);
            const rowStore = readJsonStorage(ROW_HEIGHTS_KEY);
            const tables = Array.from(sheet.querySelectorAll('table.a4-table'));

            tables.forEach(function (table, tIdx) {
                if (!forceReapply && table.getAttribute('data-af-opt') === '1') return;

                const info = getTableHeaderInfo(table);
                if (!info.colCount) return;

                if (!table.classList.contains('af-wide-cols') && !table.classList.contains('af-ultra-wide-cols')) {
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
                    ? savedCols.map(function (n) { return Math.max(2.5, Number(n) || 5); })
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
// ... existing code ...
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
// ... existing code ...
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
                    return '<col style="width:' + w.toFixed(1) + '%;">';
                }).join('');
            }

            // Gán width trực tiếp vào các ô lá thead để MS Word tôn trọng tuyệt đối kể cả bảng nhiều tầng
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
                            th.setAttribute('width', widths[cPos].toFixed(1) + '%');
                            th.style.width = widths[cPos].toFixed(1) + '%';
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
// ... existing code ...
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
                    '.af-meta-strip { text-align: center; font-size: 10.5pt; margin: 3pt 0 7pt; }' +
                    '.af-meta-strip span { margin: 0 8pt; }' +
                    '.af-note-line { font-size: 9pt; font-style: italic; margin-top: 6pt; }' +
                    '.af-personal-meta { font-size: 10.5pt; margin: 4pt 0 7pt; line-height: 1.4; }' +
                    '.af-personal-meta-row { display: block; margin-bottom: 1.5pt; }' +
                    '.af-personal-meta-row span { margin-right: 18pt; }' +
                    'table.af-wide-cols { font-size: 7.8pt; }' +
                    'table.af-ultra-wide-cols { font-size: 6.6pt; }' +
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
// ... existing code ...
            const formKey = getActiveFormKey();
            const isLand = isLandscapeForm(formKey);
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
// ... existing code ...
    function installHooks() {
        // Liên kết trực tiếp bộ tổng hợp dữ liệu thực (Lịch giảng đã duyệt + Tự nhập giờ cá nhân)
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

        // Đảm bảo Fit / 100% nhận đúng chiều ngang 1123px cho khổ ngang GIỜ GIẢNG
        const origFit = window.fitA4Preview;
        if (typeof origFit === 'function' && !origFit.__wrappedAfV2) {
            const wrappedFit = function () {
                const res = origFit.apply(this, arguments);
                try { fitFormSheet(); } catch (e) {}
                return res;
            };
            wrappedFit.__wrappedAfV2 = true;
            window.fitA4Preview = wrappedFit;
        }

        const origSetMode = window.setA4Mode;
        if (typeof origSetMode === 'function' && !origSetMode.__wrappedAfV2) {
            const wrappedMode = function (fit) {
                isFormFitMode = !!fit;
                const res = origSetMode.apply(this, arguments);
                try { fitFormSheet(); } catch (e) {}
                return res;
            };
            wrappedMode.__wrappedAfV2 = true;
            window.setA4Mode = wrappedMode;
        }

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

        // Bọc xuất Word / Excel để giữ đúng lề A4, khổ ngang GIỜ GIẢNG và độ rộng cột đã canh chỉnh
        if (typeof window.exportCurrentFormWord === 'function' && !window.exportCurrentFormWord.__wrappedAfV1) {
// ... existing code ...
    function initFormsAddon() {
        if (isInitialized) return;
        const tab = document.getElementById('tab-forms');
        const APP = getApp();
        if (!tab || !APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) setTimeout(initFormsAddon, 180);
            return;
        }
        isInitialized = true;

        ensureStyles();
        patchFormStaticLabels();
        installHooks();
        installObservers();
        renderActiveFormLive();

        // Chạy bồi nhẹ sau khi các addon khác nạp xong
        setTimeout(function () {
            patchFormStaticLabels();
            renderActiveFormLive();
        }, 500);

        console.info('[addon-forms.js] v' + VERSION_TAG + ' (Liên kết Tự nhập + Landscape GIỜ GIẢNG) đã kích hoạt.');
    }
// ... existing code ...