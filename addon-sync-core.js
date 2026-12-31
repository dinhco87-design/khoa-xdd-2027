/**
 * =========================================================================
 * GÓI CẮM RỜI ĐỒNG BỘ TRUNG TÂM: NHÂN SỰ ↔ TỔNG QUAN ↔ SỐ LIỆU CHI TIẾT
 * (addon-sync-core.js — v1.0 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Ưu điểm an toàn tuyệt đối (không đụng sửa các file addon-*.js đã ổn định):
 *  - Chỉ thêm 1 file duy nhất + 1 dòng <script> ở cuối index.html.
 *  - Thiết lập 1 nguồn sự thật duy nhất (window.KHOA_SYNC) đọc trực tiếp từ
 *    state.lecturers (13 GV cơ hữu, tách riêng GV14–GV16 kiêm giảng),
 *    state.schedules (tách bạch Đã duyệt vs Nháp/Chờ duyệt) và state.logs.
 *  - Đồng bộ tức thì cả 5 chỉ tiêu: GIỜ GIẢNG (ĐL + QĐ), NCKH, NCTT,
 *    DỰ GIỜ (dmDG), THAO GIẢNG (dmTG) tại cả 3 nơi:
 *      1. NHÂN SỰ (#tab-staff): Hiện thực hiện / định mức (%) của cả 5 chỉ
 *         tiêu ngay trong cột "Định mức năm", nâng cấp hộp thoại sửa định mức
 *         (thêm nút tính nhanh theo %, hiện số đã đạt, lưu xong tự đồng bộ
 *         ngay sang TỔNG QUAN & SỐ LIỆU CHI TIẾT + Google Sheets).
 *      2. SỐ LIỆU CHI TIẾT (#tab-forms): Nâng cấp Bảng II của mẫu
 *         "DỰ GIỜ & TG" tách riêng đúng ĐM DG | Đã DG | ĐM TG | Đã TG |
 *         Tổng ĐM | Tổng TH | % Đạt | Đánh giá (đồng bộ 100% với NHÂN SỰ,
 *         tự xét đạt đủ cả Dự giờ lẫn Thao giảng; xuất Word/Excel/PDF chuẩn).
 *         Gắn thanh trạng thái đồng bộ & nút "↻ Đồng bộ ngay" trên cả 4 mẫu.
 *         GIỮ NGUYÊN quyền: CHỈ Trưởng khoa (GV01) được "Xem cả Khoa".
 *      3. TỔNG QUAN (#tab-overview): Tự cập nhật ngay sau mọi thay đổi ở
 *         NHÂN SỰ / Lịch giảng / Tự nhập giờ / tải Google Sheets; bổ sung
 *         dòng tách rõ DG: X/dmDG · TG: Y/dmTG trên ô KPI thứ 4 và nút
 *         "Đối chiếu 3 nơi" để kiểm chứng khớp 100% ngay trong cuộc họp Khoa.
 *  - Giữ nguyên 100% 6 nhãn tinh gọn mục NHÂN SỰ và ẩn GV14–GV16.
 *  - KHÔNG dùng alert() / confirm() / prompt().
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.4';
    const STYLE_ID = 'addon-sync-core-css';
    const PHONE_OVERRIDE_KEY = 'KHOA_XDD_PHONE_OVERRIDES_V1';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    let isInitialized = false;
    let initAttempts = 0;
    let isSyncing = false;
    let isPatchingStaff = false;
    let isPatchingForm = false;
    let isPatchingOverview = false;
    let pendingTimer = null;

    let staffObserver = null;
    let formSheetObserver = null;
    let formTabObserver = null;
    let overviewObserver = null;
    let cloudObserver = null;

    // =========================================================================
    // 1. HÀM TIỆN ÍCH CHUẨN HÓA UNICODE NFC, SỐ DẤU PHẨY & PHÂN QUYỀN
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
        clearTimeout(el.__scTimer);
        el.__scTimer = setTimeout(function () { el.style.display = 'none'; }, 3200);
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

    function extractPureName(name) {
        return normNFC(name)
            .replace(/\([^)]*\)/g, ' ')
            .replace(/(?:sđt|đt|tel)\s*[:.]?\s*[\d.\s+\-]+/gi, ' ')
            .replace(/^\d+\.\s*/, '')
            .replace(/\b(?:PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/[.,;:]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function formatCleanName(gv) {
        if (!gv) return '';
        return normNFC(gv.name)
            .replace(/^\d+\.\s*/, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\b(?:PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function formatFullName(gv) {
        if (!gv) return '';
        let raw = String(gv.name || '').trim();
        if (!gv.isHead && !/\b(?:GVC|GV)\b/i.test(raw)) {
            const rStr = String(gv.rank || '');
            const tag = /\bGVC\b/i.test(rStr) ? 'GVC' : (/\bGV\b/i.test(rStr) ? 'GV' : '');
            if (tag) {
                const m = raw.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
                raw = m ? (m[1] + ' ' + tag + ' ' + m[2]) : (tag + ' ' + raw);
            }
        }
        return raw;
    }

    function parseVNNumber(raw) {
        if (raw === null || raw === undefined || raw === '') return 0;
        if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
        let s = String(raw).trim().replace(/[^\d.,-]/g, '');
        if (!s) return 0;
        if (s.includes(',') && s.includes('.')) {
            s = s.lastIndexOf(',') > s.lastIndexOf('.')
                ? s.replace(/\./g, '').replace(',', '.')
                : s.replace(/,/g, '');
        } else if (s.includes(',')) {
            const parts = s.split(',');
            s = (parts.length === 2 && parts[1].length <= 2) ? (parts[0] + '.' + parts[1]) : s.replace(/,/g, '');
        } else if (s.includes('.')) {
            const parts = s.split('.');
            if (parts.length === 2 && parts[1].length === 3 && Math.abs(Number(parts[0])) >= 1) {
                s = parts.join('');
            }
        }
        const n = Number(s);
        return isFinite(n) ? n : 0;
    }

    function fmtNum(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 1;
        const p = Math.pow(10, d);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function round1(val) { return Math.round((Number(val) || 0) * 10) / 10; }
    function round2(val) { return Math.round((Number(val) || 0) * 100) / 100; }

    function isCoreLecturer(l) {
        return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
    }

    // CHỈ Trưởng khoa (GV01 / isHead) được xem toàn Khoa trong SỐ LIỆU CHI TIẾT
    function isHeadStrictly(u) {
        const APP = getApp();
        const user = u || (APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null);
        return !!(user && (user.isHead || user.id === 'GV01'));
    }

    function isStaffManager(u) {
        const APP = getApp();
        const user = u || (APP && typeof APP.getCurrentUser === 'function' ? APP.getCurrentUser() : null);
        if (!user) return false;
        if (user.isHead || user.id === 'GV01') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(user));
    }

    function getActiveFormKey() {
        const btn = document.querySelector('#form-selector-bar .box-btn.active');
        return (btn && btn.getAttribute('data-form')) || 'giogiang';
    }

    function getActiveFormScope() {
        if (!isHeadStrictly()) return 'SELF';
        const sel = document.getElementById('form-scope-select');
        return (sel && sel.value === 'SELF') ? 'SELF' : 'KHOA';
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

    function classifyLogGroup(rawGroup) {
        const g = String(rawGroup || '').trim();
        if (g === 'NCKH' || /nckh|nghiên cứu khoa học/i.test(g)) return 'NCKH';
        if (g === 'NCTT' || (/nctt|thực tế/i.test(g) && !/hướng dẫn|chấm|thu hoạch/i.test(g))) return 'NCTT';
        if (g === 'Thao giảng' || /thao giảng/i.test(g)) return 'TG';
        if (g === 'Dự giờ' || /dự giờ/i.test(g)) return 'DG';
        return 'CONVERT';
    }

    function getLogHours(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && lg.qdCalc.personalHours !== undefined && lg.qdCalc.personalHours !== null && String(lg.qdCalc.personalHours).trim() !== '') {
            return parseVNNumber(lg.qdCalc.personalHours);
        }
        const cands = [lg.qty, lg.hours, lg.amount];
        for (let i = 0; i < cands.length; i++) {
            if (cands[i] !== undefined && cands[i] !== null && String(cands[i]).trim() !== '') {
                return parseVNNumber(cands[i]);
            }
        }
        return 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        const cands = [lg.days, lg.qty, lg.amount];
        for (let i = 0; i < cands.length; i++) {
            if (cands[i] !== undefined && cands[i] !== null && String(cands[i]).trim() !== '') {
                const n = parseVNNumber(cands[i]);
                if (n > 0) return n;
            }
        }
        return calcInclusiveDays(lg.fromDate || lg.startDate || lg.date, lg.toDate || lg.endDate || lg.fromDate || lg.date);
    }

    function getDgtgCount(lg) {
        if (!lg) return 1;
        const raw = (lg.qty !== undefined && lg.qty !== null && String(lg.qty).trim() !== '') ? lg.qty : lg.amount;
        const n = parseVNNumber(raw);
        return (isFinite(n) && n >= 1) ? Math.round(n) : 1;
    }

    // =========================================================================
    // 2. NGUỒN SỰ THẬT DUY NHẤT: ĐỌC TRỰC TIẾP ĐỊNH MỨC & KẾT QUẢ 13 GV CƠ HỮU
    // =========================================================================
    function getCanonicalQuotas(gv) {
        const isGvc = /\bGVC\b/i.test(String((gv && gv.rank) || '')) || /\bGVC\b/i.test(String((gv && gv.name) || ''));
        const isHead = !!(gv && gv.isHead);
        const isVice = !!(gv && /phó trưởng khoa/i.test(String(gv.role || '')));
        const rateRaw = parseVNNumber(gv && (gv.rate !== undefined ? gv.rate : gv.ratio));
        const ratePct = (isFinite(rateRaw) && rateRaw > 0)
            ? (rateRaw <= 2 ? Math.round(rateRaw * 100) : Math.round(rateRaw))
            : (isHead ? 75 : (isVice ? 80 : 100));
        const ratio = ratePct / 100;

        const pickFinite = function (raw, fb) {
            if (raw === undefined || raw === null || String(raw).trim() === '') return fb;
            const n = parseVNNumber(raw);
            return (isFinite(n) && n >= 0) ? n : fb;
        };

        const gdDef = round1((isGvc ? 290 : 270) * ratio);
        const nckhDef = round1((isGvc ? 290 : 270) * ratio);
        const ncttDef = isGvc ? 12 : 15;

        const dmGD = pickFinite(gv && gv.dmGD, gdDef);
        const dmNCKH = pickFinite(gv && gv.dmNCKH, nckhDef);
        const dmNCTT = pickFinite(gv && gv.dmNCTT, ncttDef);
        const dmDG = pickFinite(gv && gv.dmDG, 4);
        const dmTG = pickFinite(gv && gv.dmTG, 1);

        return {
            rate: ratePct,
            isGvc: isGvc,
            dmGD: dmGD,
            dmNCKH: dmNCKH,
            dmNCTT: dmNCTT,
            dmDG: dmDG,
            dmTG: dmTG,
            dmDGTG: round1(dmDG + dmTG)
        };
    }

    function computeUnifiedDataset() {
        const APP = getApp();
        const st = (APP && typeof APP.getState === 'function') ? (APP.getState() || {}) : {};
        const allLecturers = Array.isArray(st.lecturers) ? st.lecturers : [];
        const coreLecturers = allLecturers.filter(isCoreLecturer).slice().sort(function (a, b) {
            return String(a.id || '').localeCompare(String(b.id || ''));
        });

        const byId = {};
        const pureMap = {};
        const noAccMap = {};

        coreLecturers.forEach(function (l) {
            const q = getCanonicalQuotas(l);
            const item = {
                gv: l,
                id: l.id,
                name: formatFullName(l),
                cleanName: formatCleanName(l),
                quotas: q,
                gdDirect: 0,
                gdDraft: 0,
                gdConv: 0,
                gdTotal: 0,
                nckh: 0,
                nckhCount: 0,
                nctt: 0,
                ncttTrips: 0,
                dg: 0,
                tg: 0,
                dgtg: 0,
                convBreakdown: {}
            };
            byId[l.id] = item;
            const p = pureMapKey(l.name);
            if (p) {
                pureMap[p] = item;
                noAccMap[stripAccentsLower(p)] = item;
            }
        });

        function pureMapKey(n) { return extractPureName(n); }
        function resolveItem(rawName) {
            const p = extractPureName(rawName);
            if (!p) return null;
            return pureMap[p] || noAccMap[stripAccentsLower(p)] || null;
        }

        // 1. Giờ giảng trực tiếp từ Lịch giảng (tách bạch Đã duyệt vs Nháp/Chờ duyệt)
        (Array.isArray(st.schedules) ? st.schedules : []).forEach(function (sc) {
            if (!sc) return;
            const isApproved = sc.status === 'Đã duyệt';
            (Array.isArray(sc.sessions) ? sc.sessions : []).forEach(function (s) {
                if (!s || s.isGuest) return;
                const rawGv = String(s.lecturer || '').trim();
                if (!rawGv || /tự\s*nghiên\s*cứu|ban\s*coi\s*thi|phòng\s*qlđt|^tự\s*nc$/i.test(rawGv)) return;
                const it = resolveItem(rawGv);
                if (!it) return;
                const hrs = parseVNNumber(s.hours);
                if (hrs <= 0) return;
                if (isApproved) it.gdDirect += hrs;
                else it.gdDraft += hrs;
            });
        });

        // 2. Nhật ký Tự nhập (đồng bộ tất cả 4 nhóm, đọc đủ qdCalc / qty / hours / amount / days)
        (Array.isArray(st.logs) ? st.logs : []).forEach(function (lg) {
            if (!lg) return;
            let it = byId[lg.gvId || lg.lecturerId || ''] || null;
            if (!it && (lg.lecturerName || lg.gvName)) {
                it = resolveItem(lg.lecturerName || lg.gvName);
            }
            if (!it) return;

            const bucket = classifyLogGroup(lg.group);
            if (bucket === 'CONVERT') {
                const h = getLogHours(lg);
                it.gdConv += h;
                it.convBreakdown[lg.group] = round2((it.convBreakdown[lg.group] || 0) + h);
            } else if (bucket === 'NCKH') {
                it.nckh += getLogHours(lg);
                it.nckhCount += 1;
            } else if (bucket === 'NCTT') {
                it.nctt += getNcttDays(lg);
                it.ncttTrips += 1;
            } else if (bucket === 'DG') {
                it.dg += getDgtgCount(lg);
            } else if (bucket === 'TG') {
                it.tg += getDgtgCount(lg);
            }
        });

        const totals = {
            count: coreLecturers.length,
            dmGD: 0, gdDirect: 0, gdDraft: 0, gdConv: 0, gdTotal: 0,
            dmNCKH: 0, nckh: 0, nckhCount: 0,
            dmNCTT: 0, nctt: 0, ncttTrips: 0,
            dmDG: 0, dg: 0, dmTG: 0, tg: 0, dmDGTG: 0, dgtg: 0,
            dgtgPassCount: 0
        };

        const rows = coreLecturers.map(function (l) {
            const it = byId[l.id];
            it.gdDirect = round2(it.gdDirect);
            it.gdDraft = round2(it.gdDraft);
            it.gdConv = round2(it.gdConv);
            it.gdTotal = round2(it.gdDirect + it.gdConv);
            it.nckh = round2(it.nckh);
            it.nctt = round1(it.nctt);
            it.dgtg = it.dg + it.tg;
            it.dgtgPassed = (it.dg >= it.quotas.dmDG && it.tg >= it.quotas.dmTG);

            totals.dmGD += it.quotas.dmGD;
            totals.gdDirect += it.gdDirect;
            totals.gdDraft += it.gdDraft;
            totals.gdConv += it.gdConv;
            totals.gdTotal += it.gdTotal;
            totals.dmNCKH += it.quotas.dmNCKH;
            totals.nckh += it.nckh;
            totals.nckhCount += it.nckhCount;
            totals.dmNCTT += it.quotas.dmNCTT;
            totals.nctt += it.nctt;
            totals.ncttTrips += it.ncttTrips;
            totals.dmDG += it.quotas.dmDG;
            totals.dg += it.dg;
            totals.dmTG += it.quotas.dmTG;
            totals.tg += it.tg;
            totals.dmDGTG += it.quotas.dmDGTG;
            totals.dgtg += it.dgtg;
            if (it.dgtgPassed) totals.dgtgPassCount += 1;
            return it;
        });

        totals.dmGD = round1(totals.dmGD);
        totals.gdDirect = round2(totals.gdDirect);
        totals.gdDraft = round2(totals.gdDraft);
        totals.gdConv = round2(totals.gdConv);
        totals.gdTotal = round2(totals.gdTotal);
        totals.dmNCKH = round1(totals.dmNCKH);
        totals.nckh = round2(totals.nckh);
        totals.nctt = round1(totals.nctt);
        totals.dmDGTG = round1(totals.dmDG + totals.dmTG);

        return { rows: rows, byId: byId, totals: totals };
    }

    // =========================================================================
    // 3. CSS NHẸ NHÀNG (TIỀN TỐ .sc-*)
    // =========================================================================
    function ensureStyles() {
        if (!document.head) return;
        let st = document.getElementById(STYLE_ID);
        if (!st) {
            st = document.createElement('style');
            st.id = STYLE_ID;
            document.head.appendChild(st);
        }
        st.textContent = `
            .sc-staff-cell {
                display: flex;
                flex-direction: column;
                gap: 2.5px;
                font-size: 11.4px;
                line-height: 1.38;
                min-width: 195px;
            }
            .sc-staff-line {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                white-space: nowrap;
            }
            .sc-pct {
                display: inline-block;
                padding: 0 5px;
                border-radius: 999px;
                font-size: 10px;
                font-weight: 800;
                background: #F1F5F9;
                color: #334155;
            }
            .sc-pct.is-ok   { background: #DCFCE7; color: #166534; }
            .sc-pct.is-warn { background: #FEF2F2; color: #991B1B; }
            .sc-mini-draft  { font-size: 10px; color: #2563EB; font-style: italic; }

            .sc-staff-summary-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px 14px;
                padding: 8px 12px;
                margin-bottom: 10px;
                border-radius: 8px;
                background: #F8FAFC;
                border: 1px solid #CBD5E1;
                border-left: 3.5px solid #0F766E;
                font-size: 12px;
                color: #1E293B;
            }
            .sc-form-sync-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 12px;
                padding: 6px 13px;
                background: #F0FDF4;
                border-bottom: 1px solid #BBF7D0;
                font-size: 11.5px;
                color: #166534;
            }
            .sc-sync-btn {
                border: 1px solid #86EFAC;
                background: #FFFFFF;
                color: #166534;
                border-radius: 6px;
                padding: 2.5px 8px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
            }
            .sc-sync-btn:hover {
                background: #DCFCE7;
                border-color: #16A34A;
            }
            .sc-ov-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 12px;
                padding: 7px 12px;
                border-radius: 8px;
                background: #F0FDFA;
                border: 1px solid #99F6E4;
                font-size: 11.8px;
                color: #115E59;
            }
            .sc-dgtg-miss { color: #991B1B; font-weight: 700; font-size: 0.92em; }
            .sc-dgtg-pass { color: #166534; font-weight: 700; }

            /* Ẩn 2 ô NCKH & NCTT dư trong TỰ NHẬP GIỜ CÁ NHÂN (đã có 4 nút Capsule ở trên) */
            #tab-logs #nn-quick-strip {
                display: none !important;
            }
            /* Khung cuộn dọc cho Lịch sử đã nhập (hiển thị vừa ~10 dòng mới nhất) */
            #tab-logs #qd-history-shell .table-wrap,
            #tab-logs #logs-table-body {
                max-height: 460px;
                overflow-y: auto;
                -webkit-overflow-scrolling: touch;
            }
            #tab-logs #qd-history-shell thead th {
                position: sticky;
                top: 0;
                z-index: 2;
                background: #F8FAFC;
            }

            @media (max-width: 768px) {
                .sc-staff-summary-bar,
                .sc-form-sync-bar,
                .sc-ov-bar {
                    font-size: 11px;
                    padding: 6px 9px;
                }
            }
            @media print {
                .sc-form-sync-bar,
                .sc-staff-summary-bar,
                .sc-ov-bar {
                    display: none !important;
                }
            }
        `;
    }

    // =========================================================================
    // 4. ĐỒNG BỘ MỤC "NHÂN SỰ" (#tab-staff) — HIỆN ĐỦ THỰC HIỆN / ĐỊNH MỨC
    // =========================================================================
    function patchStaffView() {
        if (isPatchingStaff) return;
        const tab = document.getElementById('tab-staff');
        const tbody = document.getElementById('staff-table-body');
        if (!tab || !tbody) return;

        isPatchingStaff = true;
        try {
            const ds = computeUnifiedDataset();
            const isMgr = isStaffManager();

            // 4A. Thanh tóm tắt tổng tiến độ toàn Khoa ngay trên bảng NHÂN SỰ
            const panel = tbody.closest('.panel');
            if (panel && panel.parentNode) {
                let sBar = document.getElementById('sc-staff-summary-bar');
                if (!sBar) {
                    sBar = document.createElement('div');
                    sBar.id = 'sc-staff-summary-bar';
                    sBar.className = 'sc-staff-summary-bar no-print';
                    panel.parentNode.insertBefore(sBar, panel);
                }
                const t = ds.totals;
                const gdPct = t.dmGD > 0 ? round1((t.gdTotal / t.dmGD) * 100) : 0;
                const nckhPct = t.dmNCKH > 0 ? round1((t.nckh / t.dmNCKH) * 100) : 0;
                sBar.innerHTML =
                    '<span><strong>🔄 Đồng bộ trực tiếp với Tổng quan &amp; 4 biểu mẫu A4 (' + t.count + ' GV):</strong> ' +
                        'GD <strong>' + fmtNum(t.gdTotal, 1) + '/' + fmtNum(t.dmGD, 1) + 'h</strong> (' + fmtNum(gdPct, 1) + '%) · ' +
                        'NCKH <strong>' + fmtNum(t.nckh, 1) + '/' + fmtNum(t.dmNCKH, 1) + 'h</strong> (' + fmtNum(nckhPct, 1) + '%) · ' +
                        'NCTT <strong>' + fmtNum(t.nctt, 1) + '/' + fmtNum(t.dmNCTT, 0) + '</strong> ng · ' +
                        'DG <strong>' + t.dg + '/' + t.dmDG + '</strong> · ' +
                        'TG <strong>' + t.tg + '/' + t.dmTG + '</strong> ' +
                        '<span style="color:#0F766E; font-weight:700;">(' + t.dgtgPassCount + '/' + t.count + ' đạt DG&amp;TG)</span>' +
                    '</span>' +
                    '<div class="toolbar">' +
                        '<button type="button" class="sc-sync-btn" onclick="scOpenAuditDialog()">📊 Đối chiếu 3 nơi</button>' +
                        '<button type="button" class="sc-sync-btn" onclick="scSyncNow()">↻ Đồng bộ</button>' +
                    '</div>';
            }

            // 4B. Cập nhật từng dòng GV01–GV13 ở cột 4 ("Định mức năm" — GIỮ NGUYÊN tên cột!)
            Array.from(tbody.rows).forEach(function (tr) {
                if (!tr.cells || tr.cells.length < 4) return;
                const gvId = String(tr.cells[0].textContent || '').trim();
                if (ADJUNCT_IDS.has(gvId)) {
                    tr.style.display = 'none';
                    return;
                }
                const it = ds.byId[gvId];
                if (!it) return;

                const q = it.quotas;
                const gdPct = q.dmGD > 0 ? round1((it.gdTotal / q.dmGD) * 100) : 0;
                const nckhPct = q.dmNCKH > 0 ? round1((it.nckh / q.dmNCKH) * 100) : 0;
                const ncttOk = it.nctt >= q.dmNCTT;
                const dgOk = it.dg >= q.dmDG;
                const tgOk = it.tg >= q.dmTG;

                const hash = [q.dmGD, q.dmNCKH, q.dmNCTT, q.dmDG, q.dmTG, it.gdTotal, it.gdDraft, it.nckh, it.nctt, it.dg, it.tg, isMgr ? 1 : 0].join('|');
                const cell = tr.cells[3];
                if (cell.getAttribute('data-sc-hash') === hash) return;

                const editBtn = isMgr
                    ? '<button type="button" class="btn-icon" style="padding:1px 6px; font-size:11px; margin-left:4px;" title="Chỉnh định mức &amp; đồng bộ toàn hệ thống" onclick="openQuotaModal(\'' + esc(gvId) + '\')">✏️ Sửa</button>'
                    : '';
                const draftHint = it.gdDraft > 0
                    ? ' <span class="sc-mini-draft">(+' + fmtNum(it.gdDraft, 1) + 'h chưa duyệt)</span>'
                    : '';

                cell.innerHTML =
                    '<div class="sc-staff-cell">' +
                        '<div class="sc-staff-line">' +
                            '<span>GD: <strong>' + fmtNum(it.gdTotal, 1) + '</strong>/' + fmtNum(q.dmGD, 1) + 'h' + draftHint + '</span>' +
                            '<span class="sc-pct ' + (gdPct >= 100 ? 'is-ok' : '') + '">' + fmtNum(gdPct, 0) + '%</span>' +
                        '</div>' +
                        '<div class="sc-staff-line">' +
                            '<span>NCKH: <strong>' + fmtNum(it.nckh, 1) + '</strong>/' + fmtNum(q.dmNCKH, 1) + 'h</span>' +
                            '<span class="sc-pct ' + (nckhPct >= 100 ? 'is-ok' : '') + '">' + fmtNum(nckhPct, 0) + '%</span>' +
                        '</div>' +
                        '<div class="sc-staff-line">' +
                            '<span>NCTT: <strong style="color:' + (ncttOk ? '#166534' : '#0F172A') + ';">' + fmtNum(it.nctt, 1) + '</strong>/' + fmtNum(q.dmNCTT, 0) + ' · ' +
                            'DG: <strong style="color:' + (dgOk ? '#166534' : '#991B1B') + ';">' + it.dg + '</strong>/' + fmtNum(q.dmDG, 0) + ' · ' +
                            'TG: <strong style="color:' + (tgOk ? '#166534' : '#991B1B') + ';">' + it.tg + '</strong>/' + fmtNum(q.dmTG, 0) + '</span>' +
                            editBtn +
                        '</div>' +
                    '</div>';
                cell.setAttribute('data-sc-hash', hash);
            });

            // 4C. Gắn nút "✏️ Đổi SĐT" ở cột 7 ("SĐT / Zalo") — chỉ quyền Trưởng Khoa & Kỹ thuật
            Array.from(tbody.rows).forEach(function (tr) {
                if (!tr.cells || tr.cells.length < 7) return;
                const gvId = String(tr.cells[0].textContent || '').trim();
                if (ADJUNCT_IDS.has(gvId)) return;
                const it = ds.byId[gvId];
                if (!it || !it.gv) return;

                const phoneCell = tr.cells[6];
                const rawPhone = String(it.gv.phone || '').trim();
                const pHash = rawPhone + '|' + (isMgr ? '1' : '0');
                if (phoneCell.getAttribute('data-sc-phone-hash') === pHash) return;

                const editPhoneBtn = isMgr
                    ? ' <button type="button" class="btn-icon" style="padding:1px 6px; font-size:11px; margin-left:4px;" title="Đổi số điện thoại đăng nhập (GV01 &amp; GV13)" onclick="scOpenPhoneModal(\'' + esc(gvId) + '\')">✏️</button>'
                    : '';

                phoneCell.innerHTML =
                    '<span style="white-space:nowrap; font-weight:600;">' +
                        (rawPhone ? esc(rawPhone) : '<span style="color:#94A3B8;">Chưa có</span>') +
                        editPhoneBtn +
                    '</span>';
                phoneCell.setAttribute('data-sc-phone-hash', pHash);
            });
        } catch (err) {
            console.warn('[addon-sync-core.js] Lỗi cập nhật NHÂN SỰ:', err);
        } finally {
            isPatchingStaff = false;
        }
    }

    // =========================================================================
    // 4D. HỘP THOẠI ĐỔI SĐT ĐĂNG NHẬP (QUYỀN TRƯỞNG KHOA & KỸ THUẬT)
    // =========================================================================
    function scOpenPhoneModal(gvId) {
        if (!isStaffManager()) {
            toast('Chỉ Trưởng Khoa (GV01) và Kỹ thuật (GV13) mới có quyền đổi SĐT đăng nhập.');
            return;
        }
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        const st = APP.getState();
        const l = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(function (x) { return x && x.id === gvId; }) : null;
        if (!l) return;

        APP.openModal('📱 Đổi SĐT đăng nhập — ' + l.name,
            '<div style="background:#EFF6FF; border:1px solid #BFDBFE; color:#1E3A8A; border-radius:8px; padding:9px 11px; margin-bottom:12px; font-size:12px; line-height:1.5;">' +
                '<strong>Lưu ý an toàn:</strong> Tài khoản được định danh bằng mã <strong>' + esc(l.id) + '</strong>. ' +
                'Khi đổi sang SĐT mới, toàn bộ <strong>lịch giảng, giờ tự nhập, NCKH, NCTT, thư viện bài giảng và mật khẩu đã đổi</strong> đều được giữ nguyên 100%.' +
            '</div>' +
            '<div class="field" style="margin-bottom:10px;">' +
                '<label>Số điện thoại hiện tại</label>' +
                '<input type="text" class="input" value="' + esc(l.phone || '(Chưa có)') + '" readonly style="background:#F1F5F9; color:#475569;">' +
            '</div>' +
            '<div class="field" style="margin-bottom:12px;">' +
                '<label>Số điện thoại mới (10 chữ số, bắt đầu bằng 0) <span style="color:#DC2626;">*</span></label>' +
                '<input type="tel" class="input" id="sc-new-phone" placeholder="VD: 0912345678" value="' + esc(l.phone || '') + '" onkeydown="if(event.key===\'Enter\') scSavePhoneModal(\'' + esc(l.id) + '\')">' +
            '</div>' +
            '<div class="toolbar">' +
                '<button type="button" class="btn" style="flex:1;" onclick="if(window.KHOA_APP) KHOA_APP.closeModal();">Hủy</button>' +
                '<button type="button" class="btn btn-primary" style="flex:2;" onclick="scSavePhoneModal(\'' + esc(l.id) + '\')">✅ Lưu SĐT mới &amp; Đồng bộ</button>' +
            '</div>'
        );
        setTimeout(function () {
            const inp = document.getElementById('sc-new-phone');
            if (inp) { inp.focus(); inp.select(); }
        }, 60);
    }

    function scSavePhoneModal(gvId) {
        if (!isStaffManager()) {
            toast('Bạn không có quyền đổi SĐT đăng nhập.');
            return;
        }
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function') return;
        const st = APP.getState();
        const l = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(function (x) { return x && x.id === gvId; }) : null;
        if (!l) return;

        const inp = document.getElementById('sc-new-phone');
        const newDigits = String((inp && inp.value) || '').replace(/\D+/g, '');

        // Chốt 1: Kiểm tra đúng 10 chữ số bắt đầu bằng 0
        if (!/^0\d{9}$/.test(newDigits)) {
            toast('⚠️ SĐT chưa hợp lệ! Vui lòng nhập đúng 10 chữ số bắt đầu bằng số 0.');
            if (inp) inp.focus();
            return;
        }

        // Chốt 2: Kiểm tra không trùng với giảng viên cơ hữu khác
        const dup = (st.lecturers || []).find(function (other) {
            if (!other || other.id === l.id || ADJUNCT_IDS.has(other.id)) return false;
            return String(other.phone || '').replace(/\D+/g, '') === newDigits;
        });
        if (dup) {
            toast('⚠️ SĐT ' + newDigits + ' đã được dùng cho ' + dup.name + ' (' + dup.id + ')!');
            if (inp) inp.focus();
            return;
        }

        const oldPhone = String(l.phone || '').trim();
        if (oldPhone.replace(/\D+/g, '') === newDigits) {
            if (typeof APP.closeModal === 'function') APP.closeModal();
            toast('Số điện thoại không thay đổi.');
            return;
        }

        l.phone = newDigits;
        // Lưu thêm bản đồ phoneOverrides để đồng bộ đăng nhập chắc chắn trên mọi trình duyệt
        if (!st.phoneOverrides || typeof st.phoneOverrides !== 'object') st.phoneOverrides = {};
        st.phoneOverrides[l.id] = newDigits;
        try {
            const ov = JSON.parse(localStorage.getItem(PHONE_OVERRIDE_KEY) || '{}');
            ov[l.id] = newDigits;
            localStorage.setItem(PHONE_OVERRIDE_KEY, JSON.stringify(ov));
        } catch (e) {}

        if (typeof APP.saveState === 'function') APP.saveState();
        if (typeof APP.closeModal === 'function') APP.closeModal();

        syncAllViews('quota_saved');
        if (typeof window.renderScheduleA4 === 'function') window.renderScheduleA4();
        toast('✅ Đã đổi SĐT của ' + l.name + ' sang ' + newDigits + ' và đồng bộ đăng nhập lên Đám mây!');
    }

    // Áp dụng các SĐT đã đổi vào state.lecturers ngay khi khởi động hoặc sau khi kéo Cloud
    function applyPhoneOverridesToState() {
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st || !Array.isArray(st.lecturers)) return;

        let localOv = {};
        try { localOv = JSON.parse(localStorage.getItem(PHONE_OVERRIDE_KEY) || '{}'); } catch (e) {}
        const cloudOv = (st.phoneOverrides && typeof st.phoneOverrides === 'object') ? st.phoneOverrides : {};
        const merged = Object.assign({}, localOv, cloudOv);

        st.lecturers.forEach(function (gv) {
            if (!gv || ADJUNCT_IDS.has(gv.id)) return;
            const ovPhone = merged[gv.id];
            if (ovPhone && /^0\d{9}$/.test(String(ovPhone).replace(/\D+/g, ''))) {
                gv.phone = String(ovPhone).replace(/\D+/g, '');
            }
        });
    }

    // Hộp thoại sửa định mức nâng cấp: hiển thị đối chiếu số đã đạt + tính nhanh theo % + lưu đồng bộ 3 nơi
    function scOpenQuotaModal(gvId) {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        const st = APP.getState();
        const l = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(function (x) { return x && x.id === gvId; }) : null;
        if (!l) return;

        const ds = computeUnifiedDataset();
        const it = ds.byId[gvId];
        const q = it ? it.quotas : getCanonicalQuotas(l);

        APP.openModal('Chỉnh định mức năm 2027 — ' + l.name,
            '<div style="background:#F0FDFA; border:1px solid #99F6E4; border-radius:8px; padding:8px 11px; margin-bottom:11px; font-size:12px; color:#115E59; line-height:1.5;">' +
                '<strong>Số liệu thực hiện hiện tại (tự động từ Lịch đã duyệt &amp; Tự nhập):</strong><br>' +
                'GD: <strong>' + fmtNum(it ? it.gdTotal : 0, 1) + 'h</strong> (ĐL ' + fmtNum(it ? it.gdDirect : 0, 1) + ' + QĐ ' + fmtNum(it ? it.gdConv : 0, 1) + ') · ' +
                'NCKH: <strong>' + fmtNum(it ? it.nckh : 0, 1) + 'h</strong> · ' +
                'NCTT: <strong>' + fmtNum(it ? it.nctt : 0, 1) + ' ng</strong> · ' +
                'DG: <strong>' + (it ? it.dg : 0) + '</strong> · TG: <strong>' + (it ? it.tg : 0) + '</strong>' +
            '</div>' +
            '<div class="form-grid" style="margin-bottom:10px;">' +
                '<div class="field">' +
                    '<label>Tỷ lệ định mức (%)</label>' +
                    '<div style="display:flex; gap:6px;">' +
                        '<input type="number" min="0" max="200" step="1" class="input" id="q-rate" value="' + q.rate + '">' +
                        '<button type="button" class="btn btn-sm btn-blue" title="Tự tính lại ĐM GD &amp; NCKH theo tỷ lệ % và ngạch" onclick="scRecalcQuotaFromRate(\'' + esc(l.id) + '\')">Tính ĐM</button>' +
                    '</div>' +
                '</div>' +
                '<div class="field"><label>Định mức Giảng dạy (giờ)</label><input type="number" min="0" step="0.5" class="input" id="q-gd" value="' + q.dmGD + '"></div>' +
                '<div class="field"><label>Định mức NCKH (giờ)</label><input type="number" min="0" step="0.5" class="input" id="q-nckh" value="' + q.dmNCKH + '"></div>' +
                '<div class="field"><label>Định mức NCTT (ngày)</label><input type="number" min="0" step="0.5" class="input" id="q-nctt" value="' + q.dmNCTT + '"></div>' +
                '<div class="field"><label>Định mức Dự giờ (lần)</label><input type="number" min="0" step="1" class="input" id="q-dg" value="' + q.dmDG + '"></div>' +
                '<div class="field"><label>Định mức Thao giảng (lần)</label><input type="number" min="0" step="1" class="input" id="q-tg" value="' + q.dmTG + '"></div>' +
            '</div>' +
            '<div style="font-size:11.5px; color:#475569; margin-bottom:11px;">Sau khi bấm Lưu, định mức mới sẽ tự đồng bộ ngay sang <strong>NHÂN SỰ</strong>, <strong>TỔNG QUAN</strong> và <strong>SỐ LIỆU CHI TIẾT (cả 4 biểu mẫu A4)</strong>.</div>' +
            '<div class="toolbar">' +
                '<button type="button" class="btn" style="flex:1;" onclick="if(window.KHOA_APP) KHOA_APP.closeModal();">Hủy</button>' +
                '<button type="button" class="btn btn-primary" style="flex:2;" onclick="saveQuotaModal(\'' + esc(l.id) + '\')">✅ Lưu &amp; Đồng bộ toàn hệ thống</button>' +
            '</div>'
        );
    }

    function scRecalcQuotaFromRate(gvId) {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        const l = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(function (x) { return x && x.id === gvId; }) : null;
        if (!l) return;
        const isGvc = /\bGVC\b/i.test(String(l.rank || '')) || /\bGVC\b/i.test(String(l.name || ''));
        const ratePct = Math.max(0, parseVNNumber((document.getElementById('q-rate') || {}).value));
        const val = round1((isGvc ? 290 : 270) * (ratePct / 100));
        const gdEl = document.getElementById('q-gd');
        const nckhEl = document.getElementById('q-nckh');
        if (gdEl) gdEl.value = val;
        if (nckhEl) nckhEl.value = val;
        toast('Đã tính lại ĐM GD & NCKH = ' + fmtNum(val, 1) + 'h (' + (isGvc ? 'GVC 290' : 'GV 270') + ' × ' + ratePct + '%).');
    }

    function scSaveQuotaModal(gvId) {
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function') return;
        const st = APP.getState();
        const l = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(function (x) { return x && x.id === gvId; }) : null;
        if (!l) return;

        const readNonNeg = function (id, fb) {
            const el = document.getElementById(id);
            if (!el || String(el.value).trim() === '') return fb;
            const n = parseVNNumber(el.value);
            return (isFinite(n) && n >= 0) ? n : fb;
        };

        l.rate = readNonNeg('q-rate', l.rate || 100);
        l.dmGD = readNonNeg('q-gd', 0);
        l.dmNCKH = readNonNeg('q-nckh', 0);
        l.dmNCTT = readNonNeg('q-nctt', 0);
        l.dmDG = readNonNeg('q-dg', 0);
        l.dmTG = readNonNeg('q-tg', 0);

        if (typeof APP.saveState === 'function') APP.saveState();
        if (typeof APP.closeModal === 'function') APP.closeModal();
        syncAllViews('quota_saved');
        toast('✅ Đã cập nhật định mức cho ' + l.name + ' và đồng bộ cả 3 mục!');
    }

    // =========================================================================
    // 5. ĐỒNG BỘ MỤC "SỐ LIỆU CHI TIẾT" (#tab-forms) — ĐẶC BIỆT BẢNG II DỰ GIỜ & TG
    // =========================================================================
    function patchFormsSyncBarAndDgtg() {
        if (isPatchingForm) return;
        const tab = document.getElementById('tab-forms');
        const sheet = document.getElementById('form-a4-sheet');
        if (!tab || !sheet) return;

        isPatchingForm = true;
        try {
            const APP = getApp();
            const curUser = APP && APP.getCurrentUser ? APP.getCurrentUser() : null;
            const ds = computeUnifiedDataset();
            const isKhoa = getActiveFormScope() === 'KHOA' && isHeadStrictly(curUser);

            // 5A. Gắn thanh xác nhận đồng bộ ngay dưới thanh lề A4
            const scaleOuter = document.getElementById('form-scale-outer');
            if (scaleOuter && scaleOuter.parentNode) {
                let fBar = document.getElementById('sc-form-sync-bar');
                if (!fBar) {
                    fBar = document.createElement('div');
                    fBar.id = 'sc-form-sync-bar';
                    fBar.className = 'sc-form-sync-bar no-print';
                    scaleOuter.parentNode.insertBefore(fBar, scaleOuter);
                }
                if (isKhoa) {
                    const t = ds.totals;
                    fBar.innerHTML =
                        '<span><strong>✅ Đồng bộ NHÂN SỰ (' + t.count + ' GV):</strong> ' +
                            'GD ' + fmtNum(t.gdTotal, 1) + '/' + fmtNum(t.dmGD, 1) + 'h · ' +
                            'NCKH ' + fmtNum(t.nckh, 1) + '/' + fmtNum(t.dmNCKH, 1) + 'h · ' +
                            'NCTT ' + fmtNum(t.nctt, 1) + '/' + fmtNum(t.dmNCTT, 0) + 'ng · ' +
                            'DG ' + t.dg + '/' + t.dmDG + ' · TG ' + t.tg + '/' + t.dmTG +
                        '</span>' +
                        '<div class="toolbar">' +
                            '<button type="button" class="sc-sync-btn" onclick="switchTab(\'staff\')">✎ Định mức (Nhân sự)</button>' +
                            '<button type="button" class="sc-sync-btn" onclick="scSyncNow()">↻ Đồng bộ</button>' +
                        '</div>';
                } else {
                    const me = curUser ? ds.byId[curUser.id] : null;
                    fBar.innerHTML =
                        '<span><strong>✅ Đồng bộ hồ sơ cá nhân:</strong> ' +
                            (me
                                ? ('GD ' + fmtNum(me.gdTotal, 1) + '/' + fmtNum(me.quotas.dmGD, 1) + 'h · NCKH ' + fmtNum(me.nckh, 1) + '/' + fmtNum(me.quotas.dmNCKH, 1) + 'h · NCTT ' + fmtNum(me.nctt, 1) + '/' + fmtNum(me.quotas.dmNCTT, 0) + 'ng · DG ' + me.dg + '/' + me.quotas.dmDG + ' · TG ' + me.tg + '/' + me.quotas.dmTG)
                                : 'Đang đồng bộ số liệu...') +
                        '</span>' +
                        '<button type="button" class="sc-sync-btn" onclick="scSyncNow()">↻ Đồng bộ</button>';
                }
            }

            // 5B. Nâng cấp Bảng II của biểu mẫu "DỰ GIỜ & TG" tách riêng ĐM Dự giờ & ĐM Thao giảng khớp 1-1 NHÂN SỰ
            if (getActiveFormKey() !== 'thaogiang') return;

            const tables = Array.from(sheet.querySelectorAll('table.a4-table'));
            if (!tables.length) return;
            const summaryTbl = tables.length >= 2 ? tables[1] : tables[0];
            if (summaryTbl.getAttribute('data-sc-dgtg-synced') === '1') return;

            const targetRows = isKhoa
                ? ds.rows
                : (curUser && ds.byId[curUser.id] ? [ds.byId[curUser.id]] : []);

            const widths = [4.5, 23.5, 8, 7.5, 8, 7.5, 8, 7.5, 9, 16.5];
            let sumDmDG = 0, sumDG = 0, sumDmTG = 0, sumTG = 0, sumDmAll = 0, sumThAll = 0, passCnt = 0;

            const bodyHTML = targetRows.map(function (r, idx) {
                const qDG = r.quotas.dmDG;
                const qTG = r.quotas.dmTG;
                const qAll = round1(qDG + qTG);
                const thAll = r.dg + r.tg;
                const pct = qAll > 0 ? round1((thAll / qAll) * 100) : 100;
                const missDG = Math.max(0, qDG - r.dg);
                const missTG = Math.max(0, qTG - r.tg);
                const isPass = (missDG === 0 && missTG === 0);

                sumDmDG += qDG; sumDG += r.dg;
                sumDmTG += qTG; sumTG += r.tg;
                sumDmAll += qAll; sumThAll += thAll;
                if (isPass) passCnt++;

                let evalHTML = '';
                if (isPass) {
                    evalHTML = '<span class="sc-dgtg-pass">Đạt</span>';
                } else {
                    const missParts = [];
                    if (missDG > 0) missParts.push('Thiếu ' + fmtNum(missDG, 0) + ' DG');
                    if (missTG > 0) missParts.push('Thiếu ' + fmtNum(missTG, 0) + ' TG');
                    evalHTML = '<span class="sc-dgtg-miss">' + esc(missParts.join(', ')) + '</span>';
                }

                return (
                    '<tr>' +
                        '<td class="af-align-center">' + (idx + 1) + '</td>' +
                        '<td class="af-align-left"><strong>' + esc(r.name) + '</strong></td>' +
                        '<td class="af-align-center">' + fmtNum(qDG, 0) + '</td>' +
                        '<td class="af-align-center">' + r.dg + '</td>' +
                        '<td class="af-align-center">' + fmtNum(qTG, 0) + '</td>' +
                        '<td class="af-align-center">' + r.tg + '</td>' +
                        '<td class="af-align-center">' + fmtNum(qAll, 0) + '</td>' +
                        '<td class="af-align-center"><strong>' + thAll + '</strong></td>' +
                        '<td class="af-align-right">' + fmtNum(pct, 1) + '%</td>' +
                        '<td class="af-align-center">' + evalHTML + '</td>' +
                    '</tr>'
                );
            }).join('');

            const totalPct = sumDmAll > 0 ? round1((sumThAll / sumDmAll) * 100) : 0;
            const totalRowHTML = isKhoa
                ? (
                    '<tr class="af-row-total">' +
                        '<td colspan="2" class="af-align-center"><strong>TỔNG CỘNG TOÀN KHOA (' + targetRows.length + ' GV)</strong></td>' +
                        '<td class="af-align-center"><strong>' + fmtNum(sumDmDG, 0) + '</strong></td>' +
                        '<td class="af-align-center"><strong>' + sumDG + '</strong></td>' +
                        '<td class="af-align-center"><strong>' + fmtNum(sumDmTG, 0) + '</strong></td>' +
                        '<td class="af-align-center"><strong>' + sumTG + '</strong></td>' +
                        '<td class="af-align-center"><strong>' + fmtNum(sumDmAll, 0) + '</strong></td>' +
                        '<td class="af-align-center"><strong>' + sumThAll + '</strong></td>' +
                        '<td class="af-align-right"><strong>' + fmtNum(totalPct, 1) + '%</strong></td>' +
                        '<td class="af-align-center"><strong>' + passCnt + '/' + targetRows.length + ' đạt</strong></td>' +
                    '</tr>'
                )
                : '';

            summaryTbl.className = 'a4-table af-compact-cols';
            summaryTbl.setAttribute('data-af-init-widths', JSON.stringify(widths));
            summaryTbl.setAttribute('data-af-widths', JSON.stringify(widths));
            summaryTbl.setAttribute('data-af-opt', '1');
            summaryTbl.setAttribute('data-sc-dgtg-synced', '1');
            summaryTbl.innerHTML =
                '<colgroup>' + widths.map(function (w) { return '<col style="width:' + w + '%;">'; }).join('') + '</colgroup>' +
                '<thead>' +
                    '<tr>' +
                        '<th>STT</th>' +
                        '<th>Họ và tên</th>' +
                        '<th>ĐM DG</th>' +
                        '<th>Đã DG</th>' +
                        '<th>ĐM TG</th>' +
                        '<th>Đã TG</th>' +
                        '<th>Tổng ĐM</th>' +
                        '<th>Tổng TH</th>' +
                        '<th>% Đạt</th>' +
                        '<th>Đánh giá</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' + bodyHTML + totalRowHTML + '</tbody>';

            if (typeof window.fitA4Preview === 'function') {
                requestAnimationFrame(window.fitA4Preview);
            }
        } catch (err) {
            console.warn('[addon-sync-core.js] Lỗi nâng cấp Bảng Dự giờ & TG:', err);
        } finally {
            isPatchingForm = false;
        }
    }

    // =========================================================================
    // 6. ĐỒNG BỘ MỤC "TỔNG QUAN" (#tab-overview) — HIỆN TÁCH RÕ DG / TG & ĐỐI CHIẾU
    // =========================================================================
    function patchOverviewSync() {
        if (isPatchingOverview) return;
        const root = document.getElementById('dash-visual-root');
        if (!root) return;

        isPatchingOverview = true;
        try {
            const APP = getApp();
            const curUser = APP && APP.getCurrentUser ? APP.getCurrentUser() : null;
            const isHeadView = isStaffManager(curUser);
            const ds = computeUnifiedDataset();
            const me = curUser ? ds.byId[curUser.id] : null;

            // 6A. Tách rõ DG: x/dmDG · TG: y/dmTG ở ô KPI thứ 4 (Dự giờ & Thao giảng)
            const kpiCells = root.querySelectorAll('.dx-kpi-strip .dx-kpi-cell');
            if (kpiCells.length >= 4) {
                const dgCell = kpiCells[3];
                const subEl = dgCell.querySelector('.dx-kpi-sub');
                const targetSub = isHeadView
                    ? ('DG: <strong>' + ds.totals.dg + '/' + fmtNum(ds.totals.dmDG, 0) + '</strong> · TG: <strong>' + ds.totals.tg + '/' + fmtNum(ds.totals.dmTG, 0) + '</strong>')
                    : (me ? ('DG: <strong>' + me.dg + '/' + fmtNum(me.quotas.dmDG, 0) + '</strong> · TG: <strong>' + me.tg + '/' + fmtNum(me.quotas.dmTG, 0) + '</strong>') : '');
                if (subEl && targetSub && subEl.innerHTML !== targetSub) {
                    subEl.innerHTML = targetSub;
                }
            }

            // 6B. Gắn 1 dải nhỏ cuối TỔNG QUAN xác nhận đồng bộ 3 nơi (chỉ cho Trưởng khoa)
            if (isHeadView) {
                let ovBar = document.getElementById('sc-ov-sync-bar');
                if (!ovBar) {
                    ovBar = document.createElement('div');
                    ovBar.id = 'sc-ov-sync-bar';
                    ovBar.className = 'sc-ov-bar no-print';
                    root.appendChild(ovBar);
                }
                const t = ds.totals;
                const targetTxt =
                    '<span><strong>🔗 Tiến độ đồng bộ toàn Khoa (' + t.count + ' GV cơ hữu — khớp 100% Nhân sự &amp; Số liệu):</strong> ' +
                    'GD ' + fmtNum(t.gdTotal, 1) + '/' + fmtNum(t.dmGD, 1) + 'h · ' +
                    'NCKH ' + fmtNum(t.nckh, 1) + '/' + fmtNum(t.dmNCKH, 1) + 'h · ' +
                    'NCTT ' + fmtNum(t.nctt, 1) + '/' + fmtNum(t.dmNCTT, 0) + ' ng · ' +
                    'DG ' + t.dg + '/' + t.dmDG + ' · TG ' + t.tg + '/' + t.dmTG + '</span>' +
                    '<div class="toolbar">' +
                        '<button type="button" class="sc-sync-btn" onclick="scOpenAuditDialog()">📊 Đối chiếu 3 nơi</button>' +
                        '<button type="button" class="sc-sync-btn" onclick="switchTab(\'staff\')">Mở Nhân sự →</button>' +
                    '</div>';
                if (ovBar.innerHTML !== targetTxt) ovBar.innerHTML = targetTxt;
            }
        } catch (err) {
            console.warn('[addon-sync-core.js] Lỗi cập nhật dải đồng bộ TỔNG QUAN:', err);
        } finally {
            isPatchingOverview = false;
        }
    }

    // =========================================================================
    // 7. HỘP THOẠI & HÀM KIỂM TRA ĐỐI CHIẾU 3 NƠI (NHÂN SỰ / TỔNG QUAN / SỐ LIỆU)
    // =========================================================================
    function scOpenAuditDialog() {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        const ds = computeUnifiedDataset();
        const t = ds.totals;

        const mBox = document.querySelector('#app-modal .modal-box');
        if (mBox) mBox.classList.add('lg-modal-wide');

        const rowsHTML = ds.rows.map(function (r, idx) {
            const q = r.quotas;
            const missDG = Math.max(0, q.dmDG - r.dg);
            const missTG = Math.max(0, q.dmTG - r.tg);
            return (
                '<tr>' +
                    '<td style="text-align:center;">' + (idx + 1) + '</td>' +
                    '<td><strong>' + esc(r.name) + '</strong></td>' +
                    '<td style="text-align:center;">' + fmtNum(r.gdTotal, 1) + '/' + fmtNum(q.dmGD, 1) + '</td>' +
                    '<td style="text-align:center;">' + fmtNum(r.nckh, 1) + '/' + fmtNum(q.dmNCKH, 1) + '</td>' +
                    '<td style="text-align:center;">' + fmtNum(r.nctt, 1) + '/' + fmtNum(q.dmNCTT, 0) + '</td>' +
                    '<td style="text-align:center; color:' + (missDG ? '#991B1B' : '#166534') + '; font-weight:700;">' + r.dg + '/' + fmtNum(q.dmDG, 0) + '</td>' +
                    '<td style="text-align:center; color:' + (missTG ? '#991B1B' : '#166534') + '; font-weight:700;">' + r.tg + '/' + fmtNum(q.dmTG, 0) + '</td>' +
                    '<td style="text-align:center;">' + (r.dgtgPassed ? '<span class="badge badge-green">Đạt</span>' : '<span class="badge badge-red">Chưa đủ</span>') + '</td>' +
                '</tr>'
            );
        }).join('');

        APP.openModal('📊 Đối chiếu đồng bộ 3 nơi: Nhân sự ↔ Tổng quan ↔ Số liệu',
            '<div style="background:#F0FDF4; border:1px solid #86EFAC; color:#166534; border-radius:8px; padding:8px 11px; margin-bottom:10px; font-size:12px;">' +
                '<strong>Nguồn chuẩn duy nhất (13 GV cơ hữu — không tính kiêm giảng GV14–GV16):</strong> ' +
                'GD <strong>' + fmtNum(t.gdTotal, 1) + '/' + fmtNum(t.dmGD, 1) + 'h</strong> · ' +
                'NCKH <strong>' + fmtNum(t.nckh, 1) + '/' + fmtNum(t.dmNCKH, 1) + 'h</strong> · ' +
                'NCTT <strong>' + fmtNum(t.nctt, 1) + '/' + fmtNum(t.dmNCTT, 0) + ' ng</strong> · ' +
                'DG <strong>' + t.dg + '/' + t.dmDG + '</strong> · TG <strong>' + t.tg + '/' + t.dmTG + '</strong>.' +
            '</div>' +
            '<div class="table-wrap" style="max-height:52vh; overflow:auto; border:1px solid #CBD5E1; border-radius:8px; margin-bottom:10px;">' +
                '<table class="data-table" style="font-size:11.8px;">' +
                    '<thead><tr><th style="text-align:center;">STT</th><th>Giảng viên</th><th style="text-align:center;">GD (giờ)</th><th style="text-align:center;">NCKH (giờ)</th><th style="text-align:center;">NCTT (ngày)</th><th style="text-align:center;">DG (lần)</th><th style="text-align:center;">TG (lần)</th><th style="text-align:center;">Đạt DG&amp;TG</th></tr></thead>' +
                    '<tbody>' + rowsHTML + '</tbody>' +
                '</table>' +
            '</div>' +
            '<div class="toolbar" style="justify-content:flex-end;">' +
                '<button type="button" class="btn btn-sm btn-green" onclick="exportStaffCSV()">⬇ Xuất CSV 13 GV (kèm TH)</button>' +
                '<button type="button" class="btn btn-sm btn-primary" onclick="if(window.KHOA_APP) KHOA_APP.closeModal();">Đóng</button>' +
            '</div>'
        );
    }

    function scAuditSync() {
        const ds = computeUnifiedDataset();
        console.table({
            version: VERSION_TAG,
            coreLecturers: ds.totals.count,
            GD: ds.totals.gdTotal + ' / ' + ds.totals.dmGD,
            NCKH: ds.totals.nckh + ' / ' + ds.totals.dmNCKH,
            NCTT: ds.totals.nctt + ' / ' + ds.totals.dmNCTT,
            DG: ds.totals.dg + ' / ' + ds.totals.dmDG,
            TG: ds.totals.tg + ' / ' + ds.totals.dmTG,
            DGTG_Pass: ds.totals.dgtgPassCount + '/' + ds.totals.count
        });
        return ds;
    }

    // =========================================================================
    // 8. XUẤT CSV NHÂN SỰ (GIỮ 13 GV CƠ HỮU, THÊM ĐỦ SỐ THỰC HIỆN CẢ 5 CHỈ TIÊU)
    // =========================================================================
    function scExportStaffCSV() {
        const ds = computeUnifiedDataset();
        const header = [
            'Ma', 'HoTen', 'ChucVu', 'Ngach', 'TyLe',
            'DM_GD', 'TH_GD_TrucTiep', 'TH_GD_QuyDoi', 'TH_GD_Tong',
            'DM_NCKH', 'TH_NCKH',
            'DM_NCTT', 'TH_NCTT',
            'DM_DG', 'TH_DG',
            'DM_TG', 'TH_TG',
            'SDT'
        ];
        const lines = [header];
        ds.rows.forEach(function (r) {
            lines.push([
                r.id, r.name, r.gv.role || '', r.gv.rank || '', r.quotas.rate + '%',
                r.quotas.dmGD, r.gdDirect, r.gdConv, r.gdTotal,
                r.quotas.dmNCKH, r.nckh,
                r.quotas.dmNCTT, r.nctt,
                r.quotas.dmDG, r.dg,
                r.quotas.dmTG, r.tg,
                r.gv.phone || ''
            ]);
        });
        const csv = '\uFEFF' + lines.map(function (row) {
            return row.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
        }).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'DanhSach_13GV_DongBo_KhoaXDD_2027.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        toast('Đã xuất CSV 13 GV cơ hữu kèm đủ Định mức & Thực hiện 5 chỉ tiêu!');
    }

    // =========================================================================
    // 9. ĐIỀU PHỐI ĐỒNG BỘ CHÉO & HOOK AN TOÀN (CHỐNG ĐỆ QUY)
    // =========================================================================
    function syncAllViews(reason) {
        if (isSyncing) return;
        isSyncing = true;
        try {
            // 1. Luôn làm mới TỔNG QUAN (addon-dashboard.js)
            if (typeof window.renderDashboard === 'function') {
                window.renderDashboard();
            }
            patchOverviewSync();

            // 2. Luôn làm mới SỐ LIỆU CHI TIẾT (giữ nguyên tab & phạm vi đang chọn)
            if (reason === 'quota_saved' || reason === 'cloud_synced' || reason === 'manual' || isTabActive('tab-forms')) {
                if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
                else if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
            }
            patchFormsSyncBarAndDgtg();

            // 3. Luôn làm mới bảng NHÂN SỰ (đảm bảo giữ ẩn GV14–GV16 & 6 nhãn gọn)
            if (reason === 'quota_saved' || reason === 'cloud_synced' || reason === 'manual' || isTabActive('tab-staff')) {
                if (typeof window.renderStaff === 'function') window.renderStaff();
            }
            patchStaffView();

            // 4. Cập nhật thanh truy cập NCKH/NCTT nếu đang mở
            if (typeof window.nnRefreshStrip === 'function' && (reason === 'quota_saved' || reason === 'cloud_synced' || reason === 'manual')) {
                window.nnRefreshStrip();
            }
        } catch (err) {
            console.warn('[addon-sync-core.js] Lỗi syncAllViews:', err);
        } finally {
            isSyncing = false;
        }
    }

    function schedulePatchOnly(delay) {
        clearTimeout(pendingTimer);
        pendingTimer = setTimeout(function () {
            patchStaffView();
            patchFormsSyncBarAndDgtg();
            patchOverviewSync();
        }, delay !== undefined ? delay : 35);
    }

    function isTabActive(tabId) {
        const el = document.getElementById(tabId);
        return !!(el && el.classList.contains('active'));
    }

    function scSyncNow() {
        syncAllViews('manual');
        toast('✅ Đã đồng bộ số liệu & định mức giữa Nhân sự, Tổng quan và Số liệu chi tiết!');
    }

    function installHooksAndObservers() {
        const APP = getApp();

        // Nâng cấp cổng KHOA_APP.computeLecturerStats dùng chung 1 nguồn chuẩn!
        if (APP && !APP.__scPatchedStats) {
            APP.computeLecturerStats = function (gvId) {
                const ds = computeUnifiedDataset();
                const it = ds.byId[gvId];
                if (!it) {
                    return { gdDirect: 0, gdConv: 0, gdTotal: 0, nckh: 0, nctt: 0, dg: 0, tg: 0, convBreakdown: {} };
                }
                return {
                    gdDirect: it.gdDirect,
                    gdConv: it.gdConv,
                    gdTotal: it.gdTotal,
                    nckh: it.nckh,
                    nctt: it.nctt,
                    dg: it.dg,
                    tg: it.tg,
                    convBreakdown: Object.assign({}, it.convBreakdown)
                };
            };
            APP.__scPatchedStats = true;
        }

        // Thay thế hộp thoại sửa định mức & lưu định mức để đồng bộ tức thì 3 nơi
        window.openQuotaModal = scOpenQuotaModal;
        window.saveQuotaModal = scSaveQuotaModal;
        window.exportStaffCSV = scExportStaffCSV;

        // Bọc nhẹ các hàm cập nhật dữ liệu (CHỈ gắn 1 lần, không gây đệ quy)
        const dataMutators = [
            'qdSaveEntry', 'qdDoDeleteLog', 'nnSaveNckhEntry', 'nnSaveNcttEntry',
            'saveLog', 'deleteLog', 'setScheduleStatus', 'updateSessionField',
            'updateSessionHoursInline', 'saveAddSession', 'deleteSession',
            'saveExternalSchedule', 'piSaveSchedule', 'deleteSchedule', 'togglePerm'
        ];
        dataMutators.forEach(function (fnName) {
            const orig = window[fnName];
            if (typeof orig !== 'function' || orig.__scWrappedMut) return;
            const wrapped = function () {
                const res = orig.apply(this, arguments);
                setTimeout(function () {
                    if (!isSyncing) schedulePatchOnly(45);
                }, 40);
                return res;
            };
            wrapped.__scWrappedMut = true;
            window[fnName] = wrapped;
        });

        // Đảm bảo luôn áp dụng SĐT mới trước khi đăng nhập (authDoLogin / submitPhoneLogin)
        ['authDoLogin', 'submitPhoneLogin'].forEach(function (loginFn) {
            const origLogin = window[loginFn];
            if (typeof origLogin !== 'function' || origLogin.__scPhoneWrapped) return;
            const wrappedLogin = function () {
                applyPhoneOverridesToState();
                return origLogin.apply(this, arguments);
            };
            wrappedLogin.__scPhoneWrapped = true;
            window[loginFn] = wrappedLogin;
        });

        // Observers an toàn
        if (typeof MutationObserver !== 'undefined') {
            const staffBody = document.getElementById('staff-table-body');
            if (staffBody && !staffObserver) {
                staffObserver = new MutationObserver(function () {
                    if (!isPatchingStaff && !isSyncing) setTimeout(patchStaffView, 30);
                });
                staffObserver.observe(staffBody, { childList: true });
            }

            const formSheet = document.getElementById('form-a4-sheet');
            if (formSheet && !formSheetObserver) {
                formSheetObserver = new MutationObserver(function () {
                    if (!isPatchingForm && !isSyncing) setTimeout(patchFormsSyncBarAndDgtg, 45);
                });
                formSheetObserver.observe(formSheet, { childList: true });
            }

            const formTab = document.getElementById('tab-forms');
            if (formTab && !formTabObserver) {
                formTabObserver = new MutationObserver(function () {
                    if (formTab.classList.contains('active') && !isPatchingForm) {
                        setTimeout(patchFormsSyncBarAndDgtg, 60);
                    }
                });
                formTabObserver.observe(formTab, { attributes: true, attributeFilter: ['class'] });
            }

            const dashRoot = document.getElementById('dash-visual-root');
            if (dashRoot && !overviewObserver) {
                overviewObserver = new MutationObserver(function () {
                    if (!isPatchingOverview && !isSyncing) setTimeout(patchOverviewSync, 40);
                });
                overviewObserver.observe(dashRoot, { childList: true });
            }

            // Tự đồng bộ 3 nơi ngay khi Google Sheets tải xong (sửa luôn lỗi pullFromCloud gọi renderAll nội bộ)
            const cloudPill = document.getElementById('cloud-sync-pill');
            if (cloudPill && !cloudObserver) {
                cloudObserver = new MutationObserver(function () {
                    if (cloudPill.classList.contains('synced') && !isSyncing) {
                        setTimeout(function () { syncAllViews('cloud_synced'); }, 80);
                    }
                });
                cloudObserver.observe(cloudPill, { attributes: true, attributeFilter: ['class'] });
            }
        }
    }

    function initSyncCore() {
        if (isInitialized) return;
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 50) setTimeout(initSyncCore, 180);
            else console.warn('[addon-sync-core.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isInitialized = true;

        ensureStyles();
        applyPhoneOverridesToState();
        Object.assign(window, {
            scGetVersion: function () { return VERSION_TAG; },
            scSyncNow: scSyncNow,
            scAuditSync: scAuditSync,
            scOpenAuditDialog: scOpenAuditDialog,
            scRecalcQuotaFromRate: scRecalcQuotaFromRate,
            scOpenPhoneModal: scOpenPhoneModal,
            scSavePhoneModal: scSavePhoneModal,
            KHOA_SYNC: {
                version: VERSION_TAG,
                getDataset: computeUnifiedDataset,
                getCanonicalQuotas: getCanonicalQuotas,
                syncAllViews: syncAllViews,
                audit: scAuditSync
            }
        });

        installHooksAndObservers();
        syncAllViews('init');

        // Chạy bồi nhẹ sau khi script ẩn GV14–GV16 & dữ liệu cloud hoàn tất
        setTimeout(function () {
            window.exportStaffCSV = scExportStaffCSV;
            window.openQuotaModal = scOpenQuotaModal;
            applyPhoneOverridesToState();
            patchStaffView();
        }, 650);

        // 3. Tự động mở sẵn Lịch sử đã nhập trong TỰ NHẬP GIỜ CÁ NHÂN
        try {
            const shell = document.getElementById('qd-history-shell');
            const toggleBtn = document.getElementById('qd-history-toggle');
            if (shell && !shell.classList.contains('is-open')) {
                shell.classList.add('is-open');
                if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
            }
        } catch (e) {}

        console.info('[addon-sync-core.js] v' + VERSION_TAG + ' FULL (Đồng bộ trung tâm Nhân sự ↔ Tổng quan ↔ Số liệu chi tiết cho 5 chỉ tiêu) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'complete') setTimeout(initSyncCore, 60);
        else window.addEventListener('load', function () { setTimeout(initSyncCore, 140); });
    } catch (err) {
        console.error('[addon-sync-core.js] Lỗi khởi tạo:', err);
    }
})();