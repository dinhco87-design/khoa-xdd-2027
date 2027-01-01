/**
 * =========================================================================
 * GÓI MỞ RỘNG NÂNG CẤP TÍNH NĂNG LỊCH GIẢNG (addon-lichgiang.js — v6.4 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản đầy đủ 100% — KHÔNG rút gọn, KHÔNG chứa dữ liệu cá nhân/SĐT cứng.
 * Chạy song song, độc lập trên nền index.html (cổng window.KHOA_APP).
 *
 * Nâng cấp v6.4 (Vá 5 lỗi logic phát hiện qua rà soát mã nguồn):
 *  1. fitA4PreviewExt() tự nhận diện khổ ngang (.af-landscape -> 1123px)
 *     thay vì khóa cứng 794px, hết ghi đè méo biểu mẫu GIỜ GIẢNG ngang.
 *  2. syncCore13AllViews() và các hàm sửa buổi gọi qua window.renderAll /
 *     window.renderDashboard / window.afRefreshForms thay vì hàm gốc đã
 *     destructure từ APP (trước đó bỏ sót wrapper của Dashboard & Biểu mẫu).
 *  3. updateSessionHoursInline() hiểu số dấu phẩy ("4,5") và cập nhật ngay
 *     TỔNG QUAN, SỐ LIỆU CHI TIẾT & danh sách lịch.
 *  4. Chuẩn hóa Unicode NFC, loại bỏ "(...)" / "SĐT:", vá lỗi chuỗi rỗng
 *     "" === "" trong isSameLecturerName(), thêm khớp bỏ dấu dự phòng.
 *  5. handleExtPdfUpload() tự kế thừa giảng viên cho dòng "Tiếp theo" /
 *     "Như trên" & saveExternalSchedule() cảnh báo nếu nghi nhập trùng PDF.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '6.4';
    const SUBTITLE_PERM_TEXT = 'Chỉ GV được phân quyền mới chỉnh sửa được Lịch';
    const EDITOR_PANEL_TITLE = 'KHÔNG GIAN SOẠN LỊCH GIẢNG';
    const PDF_BTN_TEXT = '📄 Nhập lịch có sẵn - PDF';
    const PDF_SHORT_LABEL = 'Lịch có sẵn (PDF)';
    const PDFJS_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);
    const SPLIT_RATIO_KEY = 'KHOA_XDD_SCHED_SPLIT_RATIO_V1';
    const DEFAULT_SPLIT_RATIO = 0.45;
    let a4IsFitMode = true;
    let a4ResizeObserver = null;
    let schedSplitRatio = DEFAULT_SPLIT_RATIO;

    let extImportSessions = [];
    let extImportAllParsed = [];
    let extImportMode = 'pdf';
    let pdfJsLoadPromise = null;

    let weekViewMondayISO = '';
    let myWeekMondayISO = '';
    let mySchedDisplayMode = 'week';
    let a4ColObserver = null;

    let isInitialized = false;
    let initAttempts = 0;
    let isDraggingSplit = false;
    let selectedSessionIdxs = new Set();
    let lastCheckedSessionIdx = null;
    let dragSessionIdxs = [];
    let autoKeepDatesOnMove = true;
    let autoDragLessonGroup = true;

    try {
        const savedRatio = Number(localStorage.getItem(SPLIT_RATIO_KEY));
        if (isFinite(savedRatio) && savedRatio >= 0.28 && savedRatio <= 0.68) {
            schedSplitRatio = savedRatio;
        }
    } catch (e) {}

    // =========================================================================
    // 1. NẠP TOÀN BỘ CSS
    // =========================================================================
    function injectCore13Styles() {
        let style = document.getElementById('addon-lichgiang-css');
        if (!style) {
            style = document.createElement('style');
            style.id = 'addon-lichgiang-css';
            document.head.appendChild(style);
        }
        style.textContent = `
            .modal-box.lg-modal-wide { max-width: 860px !important; width: min(860px, 100%); }
            .badge-purple { background: #F3E8FF; color: #6B21A8; border: 1px solid #D8B4FE; }
            .week-slot-card.hp-ct_cu, .week-slot-card.hp-ext { border-left-color: #7C3AED !important; background: #FAF5FF !important; }
            .ext-source-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 12px; margin-bottom: 10px; border-radius: 8px; background: #FAF5FF; border: 1.5px solid #D8B4FE; color: #5B21B6; font-size: 12.5px; }
            .sched-drag-opts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 7px 12px; background: #F8FAFC; border-bottom: 1px solid var(--border, #E2E8F0); font-size: 11.5px; color: var(--text-muted, #475569); }
            .sched-bulk-bar { display: none; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: #FEF3C7; border-bottom: 1.5px solid #F59E0B; font-size: 12px; }
            .sched-bulk-bar.show { display: flex; }
            .drag-cell { width: 52px; text-align: center; vertical-align: middle !important; white-space: nowrap; user-select: none; }
            .drag-handle { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 24px; border-radius: 5px; cursor: grab; color: #64748B; font-size: 15px; font-weight: 800; vertical-align: middle; margin-right: 2px; }
            .drag-handle:hover { background: #E2E8F0; color: var(--red, #8B1A1A); }
            .drag-handle:active { cursor: grabbing; }
            tr.sched-row-dragging { opacity: 0.45; }
            tr.sched-drop-above td { border-top: 3px solid var(--red, #8B1A1A) !important; }
            tr.sched-drop-below td { border-bottom: 3px solid var(--red, #8B1A1A) !important; }
            .guest-tag { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 5px; margin-top: 4px; padding: 2px 7px; border-radius: 6px; background: #EFF6FF; border: 1px solid #BFDBFE; color: #1E40AF; font-size: 11px; }
            .ext-mode-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 11px; }
            .ext-drop-zone { border: 2px dashed #93C5FD; background: #EFF6FF; border-radius: 10px; padding: 14px; text-align: center; margin-bottom: 10px; }
            .ext-staging-wrap { max-height: 290px; overflow-y: auto; border: 1px solid var(--border, #E2E8F0); border-radius: 8px; margin-bottom: 10px; }
            #tab-schedule .section-head .toolbar.sched-top-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
            #tab-schedule .sched-top-actions .btn { padding: 7px 11px; font-size: 12px; }
            #sched-view-bar { display: none !important; }
            .sched-view-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; width: 100%; }
            .sched-view-select-wrap { display: inline-flex; align-items: center; gap: 7px; flex-shrink: 0; }
            .sched-view-select-wrap label { font-size: 12px; font-weight: 800; color: var(--navy, #0F172A); white-space: nowrap; }
            #sched-view-select { width: auto; min-width: 188px; padding: 6px 26px 6px 10px; font-size: 12.5px; font-weight: 700; color: var(--red, #8B1A1A); border: 1.5px solid var(--red, #8B1A1A); border-radius: 8px; background-color: #FEF2F2; cursor: pointer; }
            #sched-repo-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
            #sched-repo-filters .select { font-size: 12.5px; padding: 6px 9px; min-width: 108px; }
            #sched-items-body tr.day-band-tint td { background-color: #EFF6FF !important; }
            #sched-items-body tr.day-band-white td { background-color: #FFFFFF !important; }
            #sched-items-body tr.day-band-start td { border-top: 2px solid #93C5FD !important; }
            #sched-items-body tr.sched-row-selected td { background-color: #FEF3C7 !important; }
            #sched-items-body tr.sched-row-dragging td { background-color: #E2E8F0 !important; }
            .sched-split-bar { display: none; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 11px; margin-bottom: 10px; border-radius: 8px; background: #F1F5F9; border: 1px solid var(--border, #E2E8F0); font-size: 11.5px; color: #475569; }
            .sched-split-bar .split-preset-group { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; }
            .sched-split-btn { border: 1px solid #CBD5E1; background: #FFFFFF; color: #334155; border-radius: 6px; padding: 2.5px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
            .sched-split-btn:hover, .sched-split-btn.active { background: var(--red, #8B1A1A); border-color: var(--red, #8B1A1A); color: #FFFFFF; }
            .sched-split-resizer { display: none; }
            @media (min-width: 1025px) {
                .sched-split-bar { display: flex; }
                .sched-grid.sched-resizable { display: grid !important; grid-template-columns: minmax(280px, var(--sched-left-px, 45%)) 14px minmax(300px, 1fr) !important; gap: 0 !important; align-items: start; }
                .sched-split-resizer { display: flex !important; align-items: stretch; justify-content: center; cursor: col-resize; user-select: none; touch-action: none; position: relative; min-height: 240px; height: 100%; }
                .sched-split-resizer::before { content: ""; width: 3px; border-radius: 999px; background: #CBD5E1; margin: 6px 0; }
                .sched-split-resizer::after { content: "⋮"; position: sticky; top: 46vh; align-self: flex-start; width: 16px; height: 36px; margin-left: -9.5px; margin-right: -9.5px; border-radius: 999px; background: #FFFFFF; border: 1.5px solid #94A3B8; color: #475569; font-size: 13px; font-weight: 900; display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.14); }
                .sched-split-resizer:hover::before, .sched-split-resizer.dragging::before { background: var(--red, #8B1A1A); width: 4px; }
                .sched-split-resizer:hover::after, .sched-split-resizer.dragging::after { background: var(--red, #8B1A1A); border-color: var(--gold, #D4AF37); color: #FFFFFF; }
            }
            .a4-table tr { break-inside: avoid; page-break-inside: avoid; }
            .a4-scale-outer { -webkit-overflow-scrolling: touch; }
            .a4-scale-outer.is-fit-mode { overflow-x: hidden !important; }
            .a4-scale-outer.is-zoom-mode { overflow-x: auto !important; }
            .a4-scale-stage { margin: 0 auto; overflow: hidden; }
            @media (max-width: 768px) {
                #tab-schedule .section-head { flex-direction: column; align-items: stretch; gap: 9px; }
                #tab-schedule .section-head .toolbar.sched-top-actions { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 6px !important; width: 100% !important; }
                #tab-schedule .sched-top-actions .btn { width: 100% !important; padding: 7px 6px !important; font-size: 11.5px !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                #tab-schedule .sched-top-actions #btn-create-sched { grid-column: 1 / -1; order: -1; padding: 9px 10px !important; font-size: 12.5px !important; }
                .sched-view-toolbar { flex-direction: column; align-items: stretch; gap: 8px; }
                .sched-view-select-wrap { width: 100%; justify-content: space-between; }
                #sched-view-select { flex: 1; min-width: 0; font-size: 13px !important; padding: 6px 22px 6px 9px !important; }
                #sched-repo-filters { display: grid !important; grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 4px !important; width: 100% !important; flex-wrap: nowrap !important; }
                #sched-repo-filters .select { width: 100% !important; min-width: 0 !important; font-size: 11px !important; padding: 4px 16px 4px 5px !important; height: 34px; text-overflow: ellipsis; }
                .ext-mode-tabs { grid-template-columns: 1fr; }
                .a4-scale-outer { padding: 8px !important; }
                #sched-a4-col .panel-head .toolbar, #tab-forms .panel-head .toolbar:last-child { gap: 5px; }
                #btn-sched-fit, #btn-sched-zoom, #btn-form-fit, #btn-form-zoom { padding: 5px 8px !important; font-size: 11.5px !important; }
            }
            @media (max-width: 1024px) {
                .sched-grid, .sched-grid.sched-resizable { display: grid !important; grid-template-columns: minmax(0, 1fr) !important; width: 100% !important; max-width: 100% !important; }
                #sched-editor-col, #sched-a4-col, #sched-a4-col > .panel, .a4-scale-outer { min-width: 0 !important; max-width: 100% !important; width: 100% !important; box-sizing: border-box !important; }
            }
            .a4-scale-stage.is-fit-stage { position: relative !important; margin: 0 auto !important; overflow: hidden !important; }
            .a4-scale-stage.is-fit-stage > .a4-sheet { position: absolute !important; top: 0 !important; left: 0 !important; margin: 0 !important; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.14) !important; }
            @media (max-width: 768px) {
                html, body, .app-shell, .shell-body, .shell-scroll, .app-main, #tab-schedule, #tab-forms, #sched-view-list, #sched-view-week, #sched-view-my, .panel, .panel-body, .table-wrap { max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; }
                .app-header { width: 100% !important; max-width: 100% !important; box-sizing: border-box !important; }
                .app-header .header-inner { flex-direction: column !important; align-items: stretch !important; width: 100% !important; max-width: 100% !important; padding: 10px 12px !important; gap: 8px !important; }
                .app-header .brand { width: 100% !important; min-width: 0 !important; }
                .app-header .brand-text { min-width: 0 !important; overflow: hidden; }
                .app-header .brand-school { font-size: 10px !important; line-height: 1.25 !important; }
                .app-header .brand-title { font-size: 15.5px !important; line-height: 1.25 !important; }
                .app-header .header-right { display: flex !important; flex-wrap: wrap !important; align-items: center !important; justify-content: space-between !important; gap: 6px !important; width: 100% !important; max-width: 100% !important; padding-top: 8px !important; border-top: 1px solid rgba(212, 175, 55, 0.35) !important; }
                .app-header .cloud-pill, .app-header .year-pill, .app-header .user-btn { font-size: 11px !important; padding: 4px 9px !important; white-space: nowrap !important; max-width: 100% !important; overflow: hidden; text-overflow: ellipsis; }
                .app-header .notif-bell-btn { width: 34px !important; height: 34px !important; flex-shrink: 0 !important; }
                .app-header .notif-dropdown { top: 118px !important; }
                #sched-view-week .panel-head .toolbar, #sched-view-my .panel-head .toolbar { gap: 5px !important; flex-wrap: wrap !important; }
            }
            .wk-card-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px; margin-bottom: 3px; }
            .wk-hp-pill { display: inline-block; padding: 1px 6px; border-radius: 999px; font-size: 10px; font-weight: 800; letter-spacing: 0.2px; white-space: nowrap; }
            .wk-meta-pill { font-size: 10px; font-weight: 700; color: #475569; white-space: nowrap; }
            .wk-class-line { font-size: 11.5px; font-weight: 800; color: #0F172A; line-height: 1.25; }
            .wk-lesson-line { font-size: 11.5px; font-weight: 700; color: #8B1A1A; line-height: 1.3; margin-top: 2px; }
            .wk-lesson-full { font-size: 11.5px; font-weight: 600; color: #1E293B; line-height: 1.35; margin-top: 3px; word-break: break-word; }
            .wk-gv-line { font-size: 10.5px; color: #334155; margin-top: 2px; line-height: 1.25; }
            .wk-actions-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px; margin-top: 5px; padding-top: 4px; border-top: 1px dashed rgba(15, 23, 42, 0.12); }
            .wk-mini-btn { border: 1px solid #CBD5E1; background: #FFFFFF; color: #1E293B; border-radius: 5px; padding: 1.5px 6px; font-size: 10px; font-weight: 700; text-decoration: none; cursor: pointer; display: inline-flex; align-items: center; gap: 2px; }
            .wk-mini-btn:hover { border-color: var(--red, #8B1A1A); color: var(--red, #8B1A1A); background: #FEF2F2; }
            .wk-day-card-mobile { border: 1px solid #CBD5E1; border-radius: 10px; overflow: hidden; background: #FFFFFF; }
            .wk-day-card-head { background: #F1F5F9; padding: 7px 11px; border-bottom: 1px solid #E2E8F0; display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; font-weight: 800; color: #0F172A; }
            .wk-day-card-body { padding: 8px 10px; display: flex; flex-direction: column; gap: 7px; }
            .wk-sess-grp-label { font-size: 10.5px; font-weight: 800; text-transform: uppercase; color: #475569; letter-spacing: 0.3px; margin-bottom: 3px; }
            .my-week-subbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 14px; background: #F8FAFC; border-bottom: 1px solid var(--border, #E2E8F0); }
            .my-week-empty-note { text-align: center; padding: 18px 12px; color: #64748B; font-size: 12.5px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 9px; margin-bottom: 10px; }
            @media print {
                .sched-split-bar, .sched-split-resizer, .sched-view-select-wrap { display: none !important; }
                .a4-scale-stage, .a4-scale-stage.is-fit-stage { position: static !important; width: 100% !important; height: auto !important; overflow: visible !important; }
                .a4-scale-stage > .a4-sheet, .a4-scale-stage.is-fit-stage > .a4-sheet { position: static !important; transform: none !important; width: 100% !important; min-width: 0 !important; box-shadow: none !important; padding: 0 !important; }
            }
        `;
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH NGÀY GIỜ, UNICODE NFC & CHUẨN HÓA TÊN GIẢNG VIÊN
    // =========================================================================
    function normNFC(s) {
        const raw = String(s == null ? '' : s);
        return typeof raw.normalize === 'function' ? raw.normalize('NFC') : raw;
    }

    function stripAccentsLower(s) {
        return normNFC(s)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase();
    }

    function parseVNNumber(raw) {
        if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
        const s = String(raw || '').trim().replace(/[^\d.,-]/g, '').replace(',', '.');
        const n = Number(s);
        return isFinite(n) ? n : 0;
    }

    function getNextWorkDayISO(isoStr, skipWknd) {
        const parts = String(isoStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        const d = parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), 12, 0, 0) : new Date();
        d.setDate(d.getDate() + 1);
        if (skipWknd) {
            while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
        }
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getNextSessionSlot(dateIso, sessionCode, skipWknd) {
        if (sessionCode === 'S') return { date: dateIso, session: 'C' };
        return { date: getNextWorkDayISO(dateIso, skipWknd), session: 'S' };
    }

    function stripRankTag(name) {
        return normNFC(name)
            .replace(/\([^)]*\)/g, ' ')
            .replace(/(?:sđt|đt|tel)\s*[:.]?\s*[\d.\s+\-]+/gi, ' ')
            .replace(/^\d+\.\s*/, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\b(GVC|GV)\b\.?\s*/gi, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function extractPersonCoreName(name) {
        return normNFC(name)
            .replace(/\([^)]*\)/g, ' ')
            .replace(/(?:sđt|đt|tel)\s*[:.]?\s*[\d.\s+\-]+/gi, ' ')
            .replace(/^\d+\.\s*/, '')
            .replace(/đ\/c\.?\s*/gi, '')
            .replace(/\b(PGS|GS|TS|ThS|CN|GVC|GV)\b\.?\s*/gi, '')
            .replace(/[.,;:]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    // Vá lỗi chuỗi rỗng "" === "" trả về true + thêm khớp bỏ dấu dự phòng
    function isSameLecturerName(a, b) {
        if (!a || !b) return false;
        const sa = stripRankTag(a), sb = stripRankTag(b);
        if (sa && sb && sa === sb) return true;
        const ca = extractPersonCoreName(a), cb = extractPersonCoreName(b);
        if (!ca || !cb) return false;
        if (ca === cb) return true;
        return stripAccentsLower(ca) === stripAccentsLower(cb);
    }

    function formatPhoneDots(phone) {
        const d = String(phone || '').replace(/\D/g, '');
        if (d.length === 10) return `${d.slice(0, 4)}.${d.slice(4, 7)}.${d.slice(7)}`;
        if (d.length === 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
        return String(phone || '').trim();
    }

    function fmtDayWordVN(iso) {
        if (!iso) return '';
        const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        return ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][d.getDay()] || '';
    }

    function getLessonClusterIndices(sessions, anyIdx) {
        if (!Array.isArray(sessions) || anyIdx < 0 || anyIdx >= sessions.length) return [];
        const isCont = function (s) { return /^tiếp theo$/i.test(String((s && s.content) || '').trim()); };
        let start = anyIdx;
        while (start > 0 && isCont(sessions[start])) start--;
        const list = [start];
        let end = start + 1;
        while (end < sessions.length && isCont(sessions[end])) { list.push(end); end++; }
        return list;
    }

    function formatDocDateLine(sc) {
        const raw = sc && (sc.submittedAt || (sc.status === 'Đã duyệt' ? sc.approvedAt : ''));
        if (!raw) return 'Gia Lai, ngày.....tháng.....năm 2027';
        const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
        let dObj = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0) : new Date(raw);
        if (!dObj || isNaN(dObj.getTime())) return 'Gia Lai, ngày.....tháng.....năm 2027';
        const dd = String(dObj.getDate()).padStart(2, '0');
        const monthNum = dObj.getMonth() + 1;
        const mm = monthNum <= 2 ? String(monthNum).padStart(2, '0') : String(monthNum);
        return `Gia Lai, ngày ${dd} tháng ${mm} năm ${dObj.getFullYear()}`;
    }

    function getMondayISO(dateOrIso) {
        let d;
        if (dateOrIso instanceof Date) d = new Date(dateOrIso.getFullYear(), dateOrIso.getMonth(), dateOrIso.getDate(), 12, 0, 0);
        else {
            const m = String(dateOrIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
            d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0) : new Date();
            d.setHours(12, 0, 0, 0);
        }
        const day = d.getDay();
        d.setDate(d.getDate() + (day === 0 ? -6 : (1 - day)));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function addDaysISO(iso, delta) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0) : new Date();
        d.setDate(d.getDate() + (Number(delta) || 0));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function fmtDdMm(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}` : String(iso || ''); }
    function fmtDdMmYyyy(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || ''); }
    function fmtShortDayWord(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        return ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][d.getDay()] || '';
    }
    function shortCampusTag(campus) { const c = String(campus || '').toUpperCase(); return c === 'LTT' ? '58 LTT' : (c === 'TBH' ? '112 TBH' : (c || '')); }

    function parseMondayFromWeekRangeLabel() {
        const lbl = document.getElementById('week-range-label');
        if (!lbl) return '';
        const txt = String(lbl.textContent || '');
        const fullMatch = txt.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (fullMatch) return getMondayISO(`${fullMatch[3]}-${String(fullMatch[2]).padStart(2, '0')}-${String(fullMatch[1]).padStart(2, '0')}`);
        const shortAndYear = txt.match(/(\d{1,2})\/(\d{1,2})[^\d]+\d{1,2}\/\d{1,2}\/(\d{4})/);
        if (shortAndYear) return getMondayISO(`${shortAndYear[3]}-${String(shortAndYear[2]).padStart(2, '0')}-${String(shortAndYear[1]).padStart(2, '0')}`);
        return '';
    }

    function formatShortClassName(rawName) {
        let s = String(rawName || '').trim().replace(/^lớp\s+/i, '').trim();
        if (!s) return '';
        s = s.replace(/trung\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'TCLLCT').replace(/trung\s*cấp\s*llct/gi, 'TCLLCT')
             .replace(/cao\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'CCLLCT').replace(/cao\s*cấp\s*llct/gi, 'CCLLCT')
             .replace(/sơ\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'SCLLCT').replace(/sơ\s*cấp\s*llct/gi, 'SCLLCT')
             .replace(/\s*[-–—]?\s*(?:khóa|khoá|k)\.?\s*(\d+[a-z0-9]*)/gi, function (_, code) { return `-K${code.toUpperCase()}`; })
             .replace(/\s*[-–—]\s*/g, '-').replace(/-{2,}/g, '-').replace(/\s+/g, ' ').trim()
             .replace(/^(TCLLCT|CCLLCT|SCLLCT)\s+(K\d)/i, '$1-$2');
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
        if (numMatch) return `${numMatch[1].toUpperCase()}.${{ '1': 'I', '2': 'II', '3': 'III' }[numMatch[2]]}`;
        const sessionsText = (Array.isArray(sc.sessions) ? sc.sessions : []).map(function (s) { return String((s && s.content) || ''); }).join(' ');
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
        if (code === 'B.I') return { slotCls: 'hp-bi', bg: '#DBEAFE', fg: '#1D4ED8' };
        if (code === 'B.II') return { slotCls: 'hp-bii', bg: '#D1FAE5', fg: '#047857' };
        if (code === 'C.I') return { slotCls: 'hp-ci', bg: '#FEE2E2', fg: '#991B1B' };
        if (code === 'C.III') return { slotCls: 'hp-ciii', bg: '#EDE9FE', fg: '#6D28D9' };
        if (code === 'E.I') return { slotCls: 'hp-ei', bg: '#FEF3C7', fg: '#B45309' };
        return { slotCls: 'hp-ct_cu', bg: '#F3E8FF', fg: '#6B21A8' };
    }

    function resolveClusterStartTitle(sessions, idx) {
        if (!Array.isArray(sessions) || idx < 0 || idx >= sessions.length) return '';
        let i = idx;
        while (i > 0 && /^tiếp\s*theo$/i.test(String((sessions[i] && sessions[i].content) || '').trim())) i--;
        return String((sessions[i] && sessions[i].content) || '').trim();
    }

    function formatShortLessonTitle(rawTitle, sessions, idx) {
        const raw = String(rawTitle || '').trim();
        if (!raw) return 'Buổi giảng';
        if (/^tiếp\s*theo$/i.test(raw)) {
            const parent = resolveClusterStartTitle(sessions, idx);
            const pMatch = parent.match(/^bài\s*(\d+[a-z]?)(?=\s|[.:,\-–—]|$)/i);
            return pMatch ? `Bài ${pMatch[1]} (tt)` : 'Tiếp theo';
        }
        const lm = raw.match(/^bài\s*(\d+[a-z]?)(?=\s|[.:,\-–—]|$)/i);
        if (lm) return /\(?\s*(?:tiếp\s*theo|tt)\s*\)?\s*$/i.test(raw) ? `Bài ${lm[1]} (tt)` : `Bài ${lm[1]}`;
        if (/^tự\s*nghiên\s*cứu/i.test(raw)) return 'Tự NC';
        if (/^(thi|kiểm\s*tra)/i.test(raw)) return 'Thi HP';
        if (/^ôn\s*tập/i.test(raw)) return 'Ôn tập';
        return raw.length > 22 ? raw.slice(0, 21) + '…' : raw;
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

    // =========================================================================
    // 3. KHỞI TẠO & KẾT NỐI AN TOÀN VÀO window.KHOA_APP
    // =========================================================================
    function initCore13Addon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) setTimeout(initCore13Addon, 180);
            else console.warn('[addon-lichgiang.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isInitialized = true;

        const {
            getState, saveState, openModal, closeModal, showToast, esc, normalizePhone,
            campusLabel, formatDateLocalISO, fmtDateVN, fmtShortDateVN,
            getCurrentUser, isAdminOrTechSupport, canEditSchedule, getActiveSchedule,
            checkLecturerConflicts, getScheduleConflictsSummary,
            renderSchedule, renderScheduleList, renderNotificationsBell,
            HP_META, ALL_HPS
        } = APP;

        const origCheckConflicts = checkLecturerConflicts;
        const origFindLecturer = APP.findLecturerByName;

        // Gọi qua window.* để KHÔNG bỏ sót wrapper của addon-dashboard / addon-forms / addon-quydoi
        function notifyCrossViews() {
            if (typeof window.renderAll === 'function') window.renderAll();
            else if (typeof APP.renderAll === 'function') APP.renderAll();
            if (typeof window.renderDashboard === 'function') window.renderDashboard();
            if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
            else if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
            if (typeof window.renderNotificationsBell === 'function') window.renderNotificationsBell();
        }

        if (HP_META && !HP_META['CT_CU']) {
            HP_META['CT_CU'] = {
                block: 'Lịch giảng có sẵn (do Trường / Bộ phận khác ban hành)',
                name: 'Lịch có sẵn tích hợp từ PDF',
                totalLessons: 0
            };
        }

        injectCore13Styles();
        const tabSchedEl = document.getElementById('tab-schedule');
        if (tabSchedEl) tabSchedEl.setAttribute('data-lg-ver', VERSION_TAG);

        // ---------------------------------------------------------------------
        // 3.1. PHÂN QUYỀN, LỌC 13 GV CƠ HỮU & DANH BẠ MỜI GIẢNG
        // ---------------------------------------------------------------------
        function isCoreLecturer(l) {
            return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        }

        function getCoreLecturers() {
            const st = getState();
            return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
        }

        function findCoreLecturerByName(name) {
            if (!name) return null;
            const clean = stripRankTag(name);
            const coreName = extractPersonCoreName(name);
            if (!clean && !coreName) return null;
            const coreNoAcc = stripAccentsLower(coreName);
            const list = getCoreLecturers();
            return list.find(function (l) {
                if (clean && stripRankTag(l.name) === clean) return true;
                const lc = extractPersonCoreName(l.name);
                if (!lc || !coreName) return false;
                return lc === coreName || stripAccentsLower(lc) === coreNoAcc;
            }) || null;
        }

        function findLecturerExt(name) {
            if (!name) return null;
            const coreHit = findCoreLecturerByName(name);
            if (coreHit) return coreHit;
            const st = getState();
            const clean = stripRankTag(name);
            const hitAll = (clean && st && Array.isArray(st.lecturers))
                ? st.lecturers.find(function (l) { return stripRankTag(l.name) === clean; })
                : null;
            if (hitAll) return hitAll;
            return typeof origFindLecturer === 'function' ? origFindLecturer(name) : null;
        }

        function formatFullLecturerName(gvOrName) {
            const gv = (typeof gvOrName === 'string') ? findLecturerExt(gvOrName) : gvOrName;
            if (!gv) return String(gvOrName || '');
            const rawName = String(gv.name || '').trim();
            if (/\b(GVC|GV)\b/i.test(rawName) || gv.isHead) return rawName;
            const rankStr = String(gv.rank || '');
            const rankTag = /\bGVC\b/i.test(rankStr) ? 'GVC' : (/\bGV\b/i.test(rankStr) ? 'GV' : '');
            if (!rankTag) return rawName;
            const m = rawName.match(/^((?:PGS\.\s*)?(?:TS\.|ThS\.|CN\.))\s*(.+)$/i);
            return m ? `${m[1]} ${rankTag} ${m[2]}` : `${rankTag} ${rawName}`;
        }

        function getLecturerUnitForA4(gv) {
            if (!gv) return '';
            if (gv.isHead) return 'Trưởng khoa Xây dựng Đảng';
            const r = String(gv.role || '');
            if (/Phó Hiệu trưởng/i.test(r)) return 'Phó Hiệu trưởng';
            if (/Phó Trưởng Khoa/i.test(r)) return 'Phó Trưởng khoa Xây dựng Đảng';
            if (/Phó Trưởng phòng/i.test(r)) return 'Phó Trưởng phòng';
            return 'Khoa Xây dựng Đảng';
        }

        function ensureGuestStore() {
            const st = getState();
            if (!st) return [];
            if (!Array.isArray(st.guestLecturers)) st.guestLecturers = [];
            if (Array.isArray(st.lecturers)) {
                st.lecturers.forEach(function (l) {
                    if (!isCoreLecturer(l)) {
                        const exists = st.guestLecturers.some(function (g) { return isSameLecturerName(g.name, l.name); });
                        if (!exists) {
                            st.guestLecturers.push({ name: formatFullLecturerName(l), unit: l.role || 'Giảng viên kiêm giảng', phone: l.phone || '' });
                        }
                    }
                });
            }
            const cnt = st.guestLecturers.length;
            const b1 = document.getElementById('btn-open-invited-sched');
            const b2 = document.getElementById('btn-open-invited-staff');
            if (b1) b1.textContent = `🏛️ Danh bạ mời giảng (${cnt})`;
            if (b2) b2.textContent = `🏛️ Danh sách Mời giảng`;
            return st.guestLecturers;
        }

        function findGuestByName(name) {
            if (!name) return null;
            const core = extractPersonCoreName(name);
            if (!core) return null;
            return ensureGuestStore().find(function (g) {
                return g && (isSameLecturerName(g.name, name) || extractPersonCoreName(g.name) === core);
            }) || null;
        }

        function hasAnySchedulePerm(u) {
            const user = u || getCurrentUser();
            if (!user) return false;
            if (user.isHead || user.isTech || user.id === 'GV01' || user.id === 'GV13') return true;
            if (isAdminOrTechSupport(user)) return true;
            return Array.isArray(user.perms) && user.perms.length > 0;
        }

        function canUseOldProgramPdf(u) { return hasAnySchedulePerm(u); }

        function canEditScheduleExt(sc) {
            if (!sc) return false;
            const u = getCurrentUser();
            if (!u) return false;
            if (isAdminOrTechSupport(u)) return true;
            if (sc.hp === 'CT_CU' || sc.isExternalSchedule) {
                return hasAnySchedulePerm(u) && (u.isHead || u.isTech || sc.createdBy === u.id || sc.status !== 'Đã duyệt');
            }
            return typeof canEditSchedule === 'function' ? canEditSchedule(sc) : false;
        }

        function checkConflictsExt(lecturer, date, session, campus, excludeSchedId, excludeIdx) {
            const name = String(lecturer || '').trim();
            if (!name || /tự nghiên cứu|phòng qlđt|ban coi thi/i.test(name)) return [];
            const coreObj = findCoreLecturerByName(name);
            if (!coreObj) return [];
            try {
                if (typeof origCheckConflicts === 'function') {
                    return origCheckConflicts(coreObj.name, date, session, campus, excludeSchedId, excludeIdx) || [];
                }
            } catch (err) {}
            return [];
        }

        function setModalWide(isWide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('lg-modal-wide', !!isWide);
        }

        function stampScheduleWorkflowDate(sc, newStatus) {
            if (!sc) return;
            const u = getCurrentUser();
            const nowIso = new Date().toISOString();
            if (newStatus === 'Chờ duyệt') { sc.submittedAt = nowIso; sc.submittedBy = u ? u.name : ''; }
            else if (newStatus === 'Đã duyệt') { sc.approvedAt = nowIso; if (!sc.submittedAt) sc.submittedAt = nowIso; }
            else if (newStatus === 'Nháp') { sc.submittedAt = ''; sc.approvedAt = ''; }
        }

        // ---------------------------------------------------------------------
        // 3.2. NHÃN, PHÂN QUYỀN, DROPDOWN & KÉO CHIA KHUNG A4
        // ---------------------------------------------------------------------
        function updateExtPdfButtonVisibility() {
            const allowed = hasAnySchedulePerm();
            const btnPdf = document.getElementById('btn-open-ext-pdf');
            if (btnPdf) { btnPdf.textContent = PDF_BTN_TEXT; btnPdf.style.display = allowed ? 'inline-flex' : 'none'; }
            const btnInvSched = document.getElementById('btn-open-invited-sched');
            if (btnInvSched) btnInvSched.style.display = allowed ? 'inline-flex' : 'none';
            const btnCreate = document.getElementById('btn-create-sched');
            if (btnCreate) btnCreate.style.display = allowed ? 'inline-flex' : 'none';
            const btnInvStaff = document.getElementById('btn-open-invited-staff');
            if (btnInvStaff) btnInvStaff.style.display = allowed ? 'inline-flex' : 'none';
            const permLabel = document.getElementById('sched-perm-label');
            if (permLabel && permLabel.textContent !== SUBTITLE_PERM_TEXT) permLabel.textContent = SUBTITLE_PERM_TEXT;
        }

        function patchCore13StaticLabels() {
            const staffBody = document.getElementById('staff-table-body');
            if (staffBody) {
                staffBody.querySelectorAll('tr').forEach(function (tr) {
                    const txt = tr.textContent || '';
                    if (/\bGV1[456]\b/.test(txt) || /kiêm giảng/i.test(txt)) tr.style.display = 'none';
                });
            }
        }

        function trimSelectToCore13(selectId, keepAllOption) {
            const sel = document.getElementById(selectId);
            if (!sel) return;
            Array.from(sel.options).forEach(function (opt) {
                if (keepAllOption && opt.value === 'ALL') return;
                if (ADJUNCT_IDS.has(opt.value) || /kiêm giảng/i.test(opt.textContent || '')) opt.remove();
            });
        }

        function patchScheduleStaticLabelsExt() {
            const permLabel = document.getElementById('sched-perm-label');
            if (permLabel && permLabel.textContent !== SUBTITLE_PERM_TEXT) permLabel.textContent = SUBTITLE_PERM_TEXT;
            const autoTitle = document.querySelector('#auto-sched-panel .panel-title');
            if (autoTitle && autoTitle.textContent !== EDITOR_PANEL_TITLE) autoTitle.textContent = EDITOR_PANEL_TITLE;
            const stAll = document.querySelector('#sched-filter-status option[value="ALL"]');
            if (stAll && stAll.textContent !== 'Trạng thái') stAll.textContent = 'Trạng thái';
            const cpAll = document.querySelector('#sched-filter-campus option[value="ALL"]');
            if (cpAll && cpAll.textContent !== 'Cơ sở') cpAll.textContent = 'Cơ sở';
            const hpAll = document.querySelector('#sched-filter-hp option[value="ALL"]');
            if (hpAll && hpAll.textContent !== 'Học phần') hpAll.textContent = 'Học phần';
            const optExt = document.querySelector('#sched-filter-hp option[value="CT_CU"]');
            if (optExt && optExt.textContent !== PDF_SHORT_LABEL) optExt.textContent = PDF_SHORT_LABEL;
            const viewSel = document.getElementById('sched-view-select');
            const activeBtn = document.querySelector('#sched-view-bar .box-btn.active');
            if (viewSel && activeBtn) {
                const mode = activeBtn.getAttribute('data-sview') || 'list';
                if (viewSel.value !== mode) viewSel.value = mode;
            }
        }

        function ensureScheduleEditorDOM() {
            const schedToolbar = document.querySelector('#tab-schedule .section-head .toolbar');
            if (schedToolbar) {
                schedToolbar.classList.add('sched-top-actions');
                let btnPdf = document.getElementById('btn-open-ext-pdf');
                if (!btnPdf) {
                    btnPdf = document.createElement('button');
                    btnPdf.type = 'button';
                    btnPdf.id = 'btn-open-ext-pdf';
                    btnPdf.className = 'btn btn-amber';
                    btnPdf.style.display = 'none';
                    btnPdf.onclick = function () { openExternalPdfModal(); };
                    schedToolbar.insertBefore(btnPdf, schedToolbar.firstChild);
                }
                btnPdf.textContent = PDF_BTN_TEXT;
                if (!document.getElementById('btn-open-invited-sched')) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.id = 'btn-open-invited-sched';
                    btn.className = 'btn btn-blue';
                    btn.style.display = 'none';
                    btn.textContent = '🏛️ Danh bạ mời giảng';
                    btn.onclick = function () { openInvitedDirectoryModal(); };
                    schedToolbar.insertBefore(btn, schedToolbar.firstChild);
                }
            }

            const viewBar = document.getElementById('sched-view-bar');
            if (viewBar && viewBar.parentNode) {
                viewBar.parentNode.classList.add('sched-view-toolbar');
                if (!document.getElementById('sched-view-select-wrap')) {
                    const wrap = document.createElement('div');
                    wrap.id = 'sched-view-select-wrap';
                    wrap.className = 'sched-view-select-wrap';
                    wrap.innerHTML = `<label for="sched-view-select">Kiểu xem:</label><select id="sched-view-select" class="select"><option value="list">Danh sách Lịch lớp</option><option value="week">Cả Khoa theo Tuần</option><option value="my">Lịch của cá nhân</option></select>`;
                    viewBar.parentNode.insertBefore(wrap, viewBar);
                    const sel = wrap.querySelector('#sched-view-select');
                    if (sel) sel.onchange = function () { setSchedViewFromDropdown(sel.value); };
                }
            }

            const hpFilter = document.getElementById('sched-filter-hp');
            if (hpFilter) {
                let optExt = hpFilter.querySelector('option[value="CT_CU"]');
                if (!optExt) { optExt = document.createElement('option'); optExt.value = 'CT_CU'; hpFilter.appendChild(optExt); }
                optExt.textContent = PDF_SHORT_LABEL;
            }

            const weekLegend = document.querySelector('#sched-view-week .panel-head .toolbar:last-child');
            if (weekLegend && !weekLegend.querySelector('.badge-purple')) {
                const sp = document.createElement('span');
                sp.className = 'badge badge-purple';
                sp.textContent = 'PDF';
                weekLegend.appendChild(sp);
            }

            const staffToolbar = document.querySelector('#tab-staff .section-head .toolbar');
            if (staffToolbar && !document.getElementById('btn-open-invited-staff')) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-open-invited-staff';
                btn.className = 'btn btn-blue';
                btn.style.display = 'none';
                btn.textContent = '🏛️ Danh sách Mời giảng';
                btn.onclick = function () { openInvitedDirectoryModal(); };
                staffToolbar.insertBefore(btn, staffToolbar.firstChild);
            }

            const repoGrid = document.getElementById('sched-repo-grid');
            const repoPanel = repoGrid ? repoGrid.closest('.panel') : null;
            if (repoPanel) {
                const repoTitle = repoPanel.querySelector('.panel-title');
                if (repoTitle && !repoTitle.getAttribute('data-v6-titled')) {
                    const cntEl = document.getElementById('sched-repo-count');
                    repoTitle.innerHTML = `TOÀN BỘ LỊCH GIẢNG CỦA KHOA <span style="font-weight:600; color:#475569;">(Click chọn 1 lịch để xem/soạn)</span><span id="sched-repo-count" style="display:none;">${cntEl ? cntEl.textContent : '0'}</span>`;
                    repoTitle.setAttribute('data-v6-titled', '1');
                }
            }

            const viewList = document.getElementById('sched-view-list');
            const schedGrid = viewList ? viewList.querySelector('.sched-grid') : null;
            const editorCol = document.getElementById('sched-editor-col');
            const a4Col = document.getElementById('sched-a4-col');
            if (schedGrid && editorCol && a4Col) {
                schedGrid.classList.add('sched-resizable');
                if (!document.getElementById('sched-split-bar') && schedGrid.parentNode) {
                    const bar = document.createElement('div');
                    bar.id = 'sched-split-bar';
                    bar.className = 'sched-split-bar no-print';
                    bar.innerHTML = `<span>↔ Kéo thanh chia giữa 2 khung để mở rộng/thu hẹp không gian soạn &amp; mẫu A4 (nhấp đúp để đặt lại)</span><div class="split-preset-group"><button type="button" class="sched-split-btn" data-ratio="0.36">A4 rộng</button><button type="button" class="sched-split-btn" data-ratio="0.45">Mặc định</button><button type="button" class="sched-split-btn" data-ratio="0.50">50 / 50</button><button type="button" class="sched-split-btn" data-ratio="0.60">Soạn rộng</button></div>`;
                    schedGrid.parentNode.insertBefore(bar, schedGrid);
                    bar.querySelectorAll('.sched-split-btn').forEach(function (btn) {
                        btn.onclick = function () { setSplitRatioPreset(Number(btn.getAttribute('data-ratio'))); };
                    });
                }
                if (!document.getElementById('sched-split-resizer')) {
                    const resizer = document.createElement('div');
                    resizer.id = 'sched-split-resizer';
                    resizer.className = 'sched-split-resizer no-print';
                    schedGrid.insertBefore(resizer, a4Col);
                    initSplitResizerEvents();
                }
            }

            const tbody = document.getElementById('sched-items-body');
            if (tbody) {
                const table = tbody.closest('table');
                const tableWrap = tbody.closest('.table-wrap');
                const panel = tbody.closest('.panel');
                if (table && tableWrap && panel) {
                    const titleEl = panel.querySelector('.panel-title');
                    if (titleEl) titleEl.textContent = 'Danh sách buổi giảng (Chọn cụm 🧩 / Kéo thả ⠿ / Mời ngoài)';
                    if (!document.getElementById('sched-drag-opts')) {
                        const optsDiv = document.createElement('div');
                        optsDiv.id = 'sched-drag-opts';
                        optsDiv.className = 'sched-drag-opts';
                        optsDiv.innerHTML = `<label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-weight:700; color:var(--navy);"><input type="checkbox" id="chk-keep-dates" checked onchange="setMoveOptions()"> Tự giữ khung ngày/buổi khi kéo thả</label><label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-weight:700; color:var(--red);"><input type="checkbox" id="chk-drag-cluster" checked onchange="setMoveOptions()"> Kéo 1 bài tự kéo kèm 'Tiếp theo'</label>`;
                        panel.insertBefore(optsDiv, tableWrap);
                    }
                    if (!document.getElementById('sched-bulk-bar')) {
                        const bulkDiv = document.createElement('div');
                        bulkDiv.id = 'sched-bulk-bar';
                        bulkDiv.className = 'sched-bulk-bar';
                        bulkDiv.innerHTML = `<strong id="sched-bulk-count" style="color:#92400E;">Đang chọn 0 buổi</strong><div class="toolbar"><button type="button" class="btn btn-sm" onclick="moveSelectedSessions(-1)">⬆ Đưa cụm lên</button><button type="button" class="btn btn-sm" onclick="moveSelectedSessions(1)">⬇ Đưa cụm xuống</button><button type="button" class="btn btn-sm btn-blue" onclick="openBulkLecturerModal()">👤 Đổi GV cả cụm</button><button type="button" class="btn btn-sm" onclick="clearSessionSelection()">✕ Bỏ chọn</button></div>`;
                        panel.insertBefore(bulkDiv, tableWrap);
                    }
                    const theadRow = table.querySelector('thead tr');
                    if (theadRow && !document.getElementById('sched-th-select')) {
                        const th = document.createElement('th');
                        th.id = 'sched-th-select';
                        th.className = 'drag-cell';
                        th.innerHTML = `<input type="checkbox" id="chk-select-all-sess" title="Chọn tất cả buổi" onchange="toggleSelectAllSessions(this.checked)">`;
                        theadRow.insertBefore(th, theadRow.firstChild);
                    }
                }
            }

            ensureGuestStore();
            patchScheduleStaticLabelsExt();
            updateExtPdfButtonVisibility();
        }

        function applySplitLayout() {
            const schedGrid = document.querySelector('#sched-view-list .sched-grid');
            if (!schedGrid) return;
            schedGrid.classList.add('sched-resizable');
            document.querySelectorAll('#sched-split-bar .sched-split-btn').forEach(function (btn) {
                btn.classList.toggle('active', Math.abs(Number(btn.getAttribute('data-ratio')) - schedSplitRatio) < 0.015);
            });
            if (window.innerWidth <= 1024) { schedGrid.style.removeProperty('--sched-left-px'); return; }
            const totalW = schedGrid.getBoundingClientRect().width;
            if (totalW > 200) {
                const px = Math.round(Math.max(280, Math.min(Math.max(280, totalW - 314), totalW * schedSplitRatio)));
                schedGrid.style.setProperty('--sched-left-px', px + 'px');
            } else {
                schedGrid.style.setProperty('--sched-left-px', Math.round(schedSplitRatio * 100) + '%');
            }
        }

        function setSplitRatioPreset(ratio) {
            const num = Number(ratio);
            if (!isFinite(num)) return;
            schedSplitRatio = Math.max(0.28, Math.min(0.68, num));
            try { localStorage.setItem(SPLIT_RATIO_KEY, String(schedSplitRatio)); } catch (e) {}
            applySplitLayout();
            requestAnimationFrame(fitA4PreviewExt);
        }

        function initSplitResizerEvents() {
            const resizer = document.getElementById('sched-split-resizer');
            if (!resizer || resizer.__splitBound) return;
            resizer.__splitBound = true;
            resizer.addEventListener('dblclick', function () {
                setSplitRatioPreset(DEFAULT_SPLIT_RATIO);
                showToast('Đã đặt lại tỷ lệ 2 khung Soạn ↔ A4 về mặc định.');
            });
            resizer.addEventListener('pointerdown', function (ev) {
                if (window.innerWidth <= 1024) return;
                const schedGrid = document.querySelector('#sched-view-list .sched-grid');
                if (!schedGrid) return;
                ev.preventDefault();
                isDraggingSplit = true;
                resizer.classList.add('dragging');
                document.body.style.userSelect = 'none';
                document.body.style.cursor = 'col-resize';
                const onMove = function (moveEv) {
                    if (!isDraggingSplit) return;
                    const rect = schedGrid.getBoundingClientRect();
                    if (rect.width <= 200) return;
                    const clampedPx = Math.max(280, Math.min(Math.max(280, rect.width - 314), moveEv.clientX - rect.left - 7));
                    schedSplitRatio = Math.max(0.28, Math.min(0.68, clampedPx / rect.width));
                    schedGrid.style.setProperty('--sched-left-px', Math.round(clampedPx) + 'px');
                    fitA4PreviewExt();
                };
                const onUp = function () {
                    isDraggingSplit = false;
                    resizer.classList.remove('dragging');
                    document.body.style.userSelect = '';
                    document.body.style.cursor = '';
                    try { localStorage.setItem(SPLIT_RATIO_KEY, String(Math.round(schedSplitRatio * 1000) / 1000)); } catch (e) {}
                    document.removeEventListener('pointermove', onMove);
                    document.removeEventListener('pointerup', onUp);
                    document.removeEventListener('pointercancel', onUp);
                    setTimeout(fitA4PreviewExt, 25);
                };
                document.addEventListener('pointermove', onMove);
                document.addEventListener('pointerup', onUp);
                document.addEventListener('pointercancel', onUp);
            });
        }

        function setSchedViewFromDropdown(mode) {
            const viewSel = document.getElementById('sched-view-select');
            if (viewSel && viewSel.value !== mode) viewSel.value = mode;
            if (typeof window.setSchedView === 'function') window.setSchedView(mode);
            if (mode === 'list') setTimeout(function () { applySplitLayout(); fitA4PreviewExt(); }, 40);
            else if (mode === 'week') setTimeout(renderWeekMatrixExt, 25);
            else if (mode === 'my') setTimeout(renderMyScheduleWeekExt, 25);
        }

        // Vá v6.4: Tự nhận diện khổ ngang (.af-landscape -> 1123px) thay vì khóa cứng 794px!
        function fitA4PreviewExt() {
            const isMobile = window.innerWidth <= 768;
            const pairs = [
                ['sched-scale-outer', 'sched-scale-stage', 'sched-a4-sheet', 'btn-sched-fit', 'btn-sched-zoom'],
                ['form-scale-outer', 'form-scale-stage', 'form-a4-sheet', 'btn-form-fit', 'btn-form-zoom']
            ];
            pairs.forEach(function (tuple) {
                const outer = document.getElementById(tuple[0]);
                const stage = document.getElementById(tuple[1]);
                const sheet = document.getElementById(tuple[2]);
                const btnFit = document.getElementById(tuple[3]);
                const btnZoom = document.getElementById(tuple[4]);
                if (btnFit) btnFit.className = a4IsFitMode ? 'btn btn-sm btn-blue' : 'btn btn-sm';
                if (btnZoom) btnZoom.className = !a4IsFitMode ? 'btn btn-sm btn-blue' : 'btn btn-sm';
                if (!outer || !stage || !sheet) return;

                const isLand = sheet.classList.contains('af-landscape');
                const baseW = isLand ? 1123 : 794;

                outer.classList.toggle('is-fit-mode', a4IsFitMode);
                outer.classList.toggle('is-zoom-mode', !a4IsFitMode);
                stage.classList.toggle('is-fit-stage', a4IsFitMode);

                if (a4IsFitMode) {
                    sheet.style.position = 'absolute';
                    sheet.style.top = '0';
                    sheet.style.left = '0';
                    sheet.style.margin = '0';
                }
                if (outer.clientWidth <= 20) return;
                const padX = isMobile ? 16 : 28;
                const docW = Math.min(window.innerWidth || 9999, (document.documentElement && document.documentElement.clientWidth) || 9999);
                const safeOuterW = isMobile ? Math.min(outer.clientWidth, Math.max(220, docW - 24)) : outer.clientWidth;
                const availW = Math.max(200, safeOuterW - padX);

                if (a4IsFitMode) {
                    const scale = Math.min(1, availW / baseW);
                    sheet.style.transformOrigin = 'top left';
                    sheet.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : 'none';
                    const rawH = Math.max(sheet.scrollHeight || 0, sheet.offsetHeight || 0, 420);
                    stage.style.width = Math.floor(baseW * scale) + 'px';
                    stage.style.height = Math.ceil((rawH + 14) * scale) + 'px';
                } else {
                    sheet.style.position = 'static';
                    sheet.style.top = '';
                    sheet.style.left = '';
                    sheet.style.margin = '';
                    sheet.style.transformOrigin = 'top left';
                    sheet.style.transform = 'none';
                    stage.style.width = baseW + 'px';
                    stage.style.height = 'auto';
                }
            });
        }

        function setA4ModeExt(fit) {
            a4IsFitMode = !!fit;
            fitA4PreviewExt();
            setTimeout(fitA4PreviewExt, 60);
            setTimeout(fitA4PreviewExt, 180);
        }

        function observeA4OuterResizes() {
            if (typeof ResizeObserver !== 'undefined' && !a4ResizeObserver) {
                a4ResizeObserver = new ResizeObserver(function () { if (!isDraggingSplit) fitA4PreviewExt(); });
                ['sched-scale-outer', 'form-scale-outer'].forEach(function (id) {
                    const el = document.getElementById(id);
                    if (el) a4ResizeObserver.observe(el);
                });
            }
            if (typeof MutationObserver !== 'undefined' && !a4ColObserver) {
                const a4Col = document.getElementById('sched-a4-col');
                if (a4Col) {
                    a4ColObserver = new MutationObserver(function () {
                        setTimeout(fitA4PreviewExt, 25);
                        setTimeout(fitA4PreviewExt, 120);
                    });
                    a4ColObserver.observe(a4Col, { attributes: true, attributeFilter: ['class', 'style'] });
                }
            }
            const msegA4 = document.getElementById('mseg-a4');
            if (msegA4 && !msegA4.__fitBound) {
                msegA4.__fitBound = true;
                msegA4.addEventListener('click', function () {
                    setTimeout(fitA4PreviewExt, 30);
                    setTimeout(fitA4PreviewExt, 160);
                });
            }
        }

        function patchScheduleCardsBadges() {
            updateExtPdfButtonVisibility();
            patchScheduleStaticLabelsExt();
            const st = getState();
            if (!st || !Array.isArray(st.schedules)) return;
            document.querySelectorAll('.sched-card').forEach(function (card) {
                const onclickStr = card.getAttribute('onclick') || '';
                const m = onclickStr.match(/selectSchedule\('([^']+)'\)/);
                if (!m) return;
                const sc = st.schedules.find(function (x) { return x.id === m[1]; });
                if (!sc) return;
                if (sc.hp === 'CT_CU' || sc.isExternalSchedule) {
                    const displayHp = getDisplayHpCode(sc);
                    const hpMeta = getHpBadgeMeta(displayHp);
                    const hpBadge = card.querySelector('.badge-blue, .badge-purple');
                    if (hpBadge) {
                        hpBadge.className = 'badge badge-purple';
                        hpBadge.style.background = hpMeta.bg;
                        hpBadge.style.color = hpMeta.fg;
                        hpBadge.textContent = displayHp !== 'PDF' ? `${displayHp} (PDF)` : `🏛️ ${PDF_SHORT_LABEL}`;
                    }
                    if (sc.sourcePdfUrl && !card.querySelector('.ext-pdf-card-link')) {
                        const a = document.createElement('a');
                        a.className = 'btn btn-sm btn-blue ext-pdf-card-link';
                        a.href = sc.sourcePdfUrl;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.style.textDecoration = 'none';
                        a.style.alignSelf = 'flex-start';
                        a.style.marginTop = '2px';
                        a.textContent = '📄 Mở PDF gốc';
                        a.onclick = function (e) { e.stopPropagation(); };
                        card.appendChild(a);
                    }
                }
            });
        }

        function postPatchCore13TextAndTitles() {
            patchCore13StaticLabels();
            patchScheduleCardsBadges();
            updateExtPdfButtonVisibility();
            patchScheduleStaticLabelsExt();
            applySplitLayout();
        }

        function syncCore13AllViews() {
            ensureScheduleEditorDOM();
            trimSelectToCore13('log-filter-gv', true);
            trimSelectToCore13('lec-filter-gv', false);
            trimSelectToCore13('tech-target-gv', false);
            notifyCrossViews();
            postPatchCore13TextAndTitles();
            observeA4OuterResizes();
            setTimeout(fitA4PreviewExt, 45);
        }

        // ---------------------------------------------------------------------
        // 3.3. CHỌN CỤM BÀI, DI CHUYỂN & KÉO THẢ CHUỘT
        // ---------------------------------------------------------------------
        function setMoveOptions() {
            const k = document.getElementById('chk-keep-dates');
            const c = document.getElementById('chk-drag-cluster');
            if (k) autoKeepDatesOnMove = !!k.checked;
            if (c) autoDragLessonGroup = !!c.checked;
        }

        function updateBulkSelectionUI() {
            const sc = getActiveSchedule();
            const bar = document.getElementById('sched-bulk-bar');
            const cntEl = document.getElementById('sched-bulk-count');
            const allChk = document.getElementById('chk-select-all-sess');
            const total = (sc && Array.isArray(sc.sessions)) ? sc.sessions.length : 0;
            selectedSessionIdxs = new Set(Array.from(selectedSessionIdxs).filter(function (i) { return i >= 0 && i < total; }));
            const cnt = selectedSessionIdxs.size;
            if (bar) bar.classList.toggle('show', cnt > 0);
            if (cntEl) cntEl.textContent = `Đang chọn ${cnt} buổi giảng`;
            if (allChk) { allChk.checked = total > 0 && cnt === total; allChk.indeterminate = cnt > 0 && cnt < total; }
            document.querySelectorAll('#sched-items-body tr[data-sidx]').forEach(function (tr) {
                const i = Number(tr.getAttribute('data-sidx'));
                const isSel = selectedSessionIdxs.has(i);
                tr.classList.toggle('sched-row-selected', isSel);
                const cb = tr.querySelector('.sess-row-chk');
                if (cb) cb.checked = isSel;
            });
        }

        function toggleSelectSession(idx, ev) {
            if (ev && ev.shiftKey && lastCheckedSessionIdx !== null) {
                const lo = Math.min(lastCheckedSessionIdx, idx), hi = Math.max(lastCheckedSessionIdx, idx);
                for (let i = lo; i <= hi; i++) selectedSessionIdxs.add(i);
            } else {
                if (selectedSessionIdxs.has(idx)) selectedSessionIdxs.delete(idx);
                else selectedSessionIdxs.add(idx);
            }
            lastCheckedSessionIdx = idx;
            updateBulkSelectionUI();
        }

        function selectLessonCluster(idx) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions) return;
            const cluster = getLessonClusterIndices(sc.sessions, idx);
            const allSelected = cluster.every(function (i) { return selectedSessionIdxs.has(i); });
            cluster.forEach(function (i) { if (allSelected) selectedSessionIdxs.delete(i); else selectedSessionIdxs.add(i); });
            lastCheckedSessionIdx = idx;
            updateBulkSelectionUI();
            if (!allSelected) showToast(`Đã chọn nguyên cụm bài gồm ${cluster.length} buổi!`);
        }

        function toggleSelectAllSessions(checked) {
            const sc = getActiveSchedule();
            selectedSessionIdxs.clear();
            if (checked && sc && Array.isArray(sc.sessions)) sc.sessions.forEach(function (_, i) { selectedSessionIdxs.add(i); });
            updateBulkSelectionUI();
        }

        function clearSessionSelection() { selectedSessionIdxs.clear(); lastCheckedSessionIdx = null; updateBulkSelectionUI(); }

        function applyReorderedSessions(sc, newSessions, origSlots, newSelIndices) {
            if (autoKeepDatesOnMove && origSlots && origSlots.length === newSessions.length) {
                newSessions.forEach(function (s, i) { s.date = origSlots[i].date; s.session = origSlots[i].session; });
            }
            sc.sessions = newSessions;
            const dates = sc.sessions.map(function (x) { return x.date; }).filter(Boolean).sort();
            if (dates.length) { sc.fromDate = dates[0]; sc.toDate = dates[dates.length - 1]; }
            if (Array.isArray(newSelIndices)) selectedSessionIdxs = new Set(newSelIndices);
            saveState();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            if (typeof window.renderScheduleList === 'function') window.renderScheduleList();
            notifyCrossViews();
        }

        function moveSelectedSessions(dir) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions || !sc.sessions.length) return;
            const idxs = Array.from(selectedSessionIdxs).filter(function (i) { return i >= 0 && i < sc.sessions.length; }).sort(function (a, b) { return a - b; });
            if (!idxs.length) return;
            const origSlots = sc.sessions.map(function (s) { return { date: s.date, session: s.session }; });
            const pickedSet = new Set(idxs);
            const picked = idxs.map(function (i) { return sc.sessions[i]; });
            const rest = sc.sessions.filter(function (_, i) { return !pickedSet.has(i); });
            let insertAt = 0;
            if (dir < 0) { if (idxs[0] === 0) { showToast('Đã ở vị trí đầu!'); return; } insertAt = idxs[0] - 1; }
            else { if (idxs[idxs.length - 1] === sc.sessions.length - 1) { showToast('Đã ở vị trí cuối!'); return; } const anchorPos = rest.indexOf(sc.sessions[idxs[idxs.length - 1] + 1]); insertAt = anchorPos >= 0 ? anchorPos + 1 : rest.length; }
            const newSessions = rest.slice(0, insertAt).concat(picked, rest.slice(insertAt));
            applyReorderedSessions(sc, newSessions, origSlots, picked.map(function (_, k) { return insertAt + k; }));
            showToast(`Đã di chuyển cụm ${picked.length} buổi!`);
        }

        function moveSingleSessionExt(idx, dir) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions) return;
            const target = idx + dir;
            if (target < 0 || target >= sc.sessions.length) return;
            const origSlots = sc.sessions.map(function (s) { return { date: s.date, session: s.session }; });
            const copy = sc.sessions.slice();
            const tmp = copy[idx]; copy[idx] = copy[target]; copy[target] = tmp;
            applyReorderedSessions(sc, copy, origSlots, []);
        }

        function enableRowDrag(idx) { const row = document.querySelector(`#sched-items-body tr[data-sidx="${idx}"]`); if (row) row.setAttribute('draggable', 'true'); }
        function disableRowDrag(idx) { const row = document.querySelector(`#sched-items-body tr[data-sidx="${idx}"]`); if (row) row.removeAttribute('draggable'); }

        function onSessionDragStart(ev, idx) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions) return;
            dragSessionIdxs = selectedSessionIdxs.has(idx) ? Array.from(selectedSessionIdxs).sort(function (a, b) { return a - b; }) : (autoDragLessonGroup ? getLessonClusterIndices(sc.sessions, idx) : [idx]);
            if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', dragSessionIdxs.join(',')); }
            dragSessionIdxs.forEach(function (i) { const row = document.querySelector(`#sched-items-body tr[data-sidx="${i}"]`); if (row) row.classList.add('sched-row-dragging'); });
        }

        function onSessionDragOver(ev) {
            ev.preventDefault();
            const tr = ev.currentTarget;
            if (!tr) return;
            const rect = tr.getBoundingClientRect();
            const isBelow = (ev.clientY - rect.top) > (rect.height / 2);
            tr.classList.toggle('sched-drop-above', !isBelow);
            tr.classList.toggle('sched-drop-below', isBelow);
        }

        function onSessionDragLeave(ev) { const tr = ev.currentTarget; if (tr) tr.classList.remove('sched-drop-above', 'sched-drop-below'); }

        function onSessionDrop(ev, targetIdx) {
            ev.preventDefault();
            const tr = ev.currentTarget;
            const rect = tr ? tr.getBoundingClientRect() : { top: 0, height: 1 };
            const placeAfter = (ev.clientY - rect.top) > (rect.height / 2);
            onSessionDragEnd();
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions || !dragSessionIdxs.length) return;
            const draggedSet = new Set(dragSessionIdxs);
            if (draggedSet.has(targetIdx)) return;
            const wasSel = selectedSessionIdxs.has(dragSessionIdxs[0]);
            const origSlots = sc.sessions.map(function (s) { return { date: s.date, session: s.session }; });
            const targetItem = sc.sessions[targetIdx];
            const picked = dragSessionIdxs.slice().sort(function (a, b) { return a - b; }).map(function (i) { return sc.sessions[i]; });
            const rest = sc.sessions.filter(function (_, i) { return !draggedSet.has(i); });
            let insertAt = rest.indexOf(targetItem);
            if (insertAt < 0) insertAt = rest.length;
            else if (placeAfter) insertAt += 1;
            const newSessions = rest.slice(0, insertAt).concat(picked, rest.slice(insertAt));
            dragSessionIdxs = [];
            applyReorderedSessions(sc, newSessions, origSlots, wasSel ? picked.map(function (_, k) { return insertAt + k; }) : []);
            showToast(`Đã thả ${picked.length > 1 ? ('cụm ' + picked.length + ' buổi') : 'buổi giảng'} vào vị trí mới!`);
        }

        function onSessionDragEnd() {
            document.querySelectorAll('#sched-items-body tr').forEach(function (r) {
                r.classList.remove('sched-row-dragging', 'sched-drop-above', 'sched-drop-below');
                r.removeAttribute('draggable');
            });
        }

        // Vá v6.4: hiểu số dấu phẩy tiếng Việt & đồng bộ ngay sang Dashboard + Biểu mẫu!
        function updateSessionHoursInline(idx, val) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions[idx]) return;
            sc.sessions[idx].hours = Math.max(0, parseVNNumber(val));
            saveState();
            renderScheduleA4Ext();
            if (typeof window.renderDashboard === 'function') window.renderDashboard();
            if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
            else if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
            if (typeof window.renderScheduleList === 'function') window.renderScheduleList();
        }

        // ---------------------------------------------------------------------
        // 3.4. MỜI GIẢNG VIÊN NGOÀI & DANH BẠ MỜI GIẢNG
        // ---------------------------------------------------------------------
        function onSessionLecturerChange(idx, val) {
            const sc = getActiveSchedule();
            if (!sc || !sc.sessions[idx]) return;
            if (val === '__CUSTOM_GUEST__') { openGuestLecturerModal([idx]); return; }
            if (val.startsWith('__GUEST__')) {
                const g = ensureGuestStore()[Number(val.replace('__GUEST__', ''))];
                if (g) {
                    sc.sessions[idx].lecturer = g.name;
                    sc.sessions[idx].lecturerUnit = g.unit || '';
                    sc.sessions[idx].lecturerPhone = g.phone || '';
                    sc.sessions[idx].isGuest = true;
                    saveState();
                    renderActiveScheduleEditorExt();
                    renderScheduleA4Ext();
                    notifyCrossViews();
                    return;
                }
            }
            sc.sessions[idx].lecturer = val;
            sc.sessions[idx].lecturerUnit = '';
            sc.sessions[idx].lecturerPhone = '';
            sc.sessions[idx].isGuest = false;
            saveState();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            notifyCrossViews();
        }

        function openGuestLecturerModal(targetIdxs) {
            const sc = getActiveSchedule();
            if (!sc || !Array.isArray(targetIdxs) || !targetIdxs.length) return;
            const first = sc.sessions[targetIdxs[0]] || {};
            const guests = ensureGuestStore();
            setModalWide(false);
            openModal(targetIdxs.length > 1 ? `Nhập Giảng viên mời ngoài (${targetIdxs.length} buổi)` : 'Nhập Giảng viên mời ngoài', `
                ${guests.length ? `<div style="margin-bottom:10px;"><label style="display:block; font-size:12px; font-weight:700; color:#475569; margin-bottom:5px;">Chọn nhanh từ Danh bạ mời giảng:</label><div style="display:flex; flex-wrap:wrap; gap:5px; max-height:110px; overflow-y:auto;">${guests.map(function (g, i) { return `<button type="button" class="btn btn-sm btn-blue" onclick="fillGuestForm(${i})">${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</button>`; }).join('')}</div></div>` : ''}
                <div class="field" style="margin-bottom:9px;"><label>Họ và tên</label><input type="text" class="input" id="gm-name" value="${esc(first.isGuest ? (first.lecturer || '') : '')}"></div>
                <div class="field" style="margin-bottom:9px;"><label>Đơn vị / Chức vụ</label><input type="text" class="input" id="gm-unit" value="${esc(first.lecturerUnit || '')}"></div>
                <div class="field" style="margin-bottom:11px;"><label>SĐT (tùy chọn)</label><input type="tel" class="input" id="gm-phone" value="${esc(first.lecturerPhone || '')}"></div>
                <label style="display:inline-flex; align-items:center; gap:6px; font-size:12.5px; margin-bottom:12px; cursor:pointer;"><input type="checkbox" id="gm-save-dir" checked> Lưu vào Danh bạ mời giảng</label>
                <div class="toolbar"><button type="button" class="btn" style="flex:1;" onclick="closeModal(); renderActiveScheduleEditorExt();">Hủy</button><button type="button" class="btn btn-primary" style="flex:1;" onclick="saveGuestLecturer('${targetIdxs.join(',')}')">Áp dụng</button></div>
            `);
        }

        function fillGuestForm(gIdx) {
            const g = ensureGuestStore()[gIdx];
            if (!g) return;
            document.getElementById('gm-name').value = g.name || '';
            document.getElementById('gm-unit').value = g.unit || '';
            document.getElementById('gm-phone').value = g.phone || '';
        }

        function removeGuestFromDirectory(gIdx) { deleteInvitedDirectoryItem(gIdx); }

        function saveGuestLecturer(idxCsv) {
            const sc = getActiveSchedule();
            if (!sc) return;
            const name = (document.getElementById('gm-name').value || '').trim();
            const unit = (document.getElementById('gm-unit').value || '').trim();
            const phone = (document.getElementById('gm-phone').value || '').trim();
            const saveDir = !!(document.getElementById('gm-save-dir') || {}).checked;
            if (!name) { showToast('Vui lòng nhập họ tên giảng viên mời ngoài!'); return; }
            const idxs = String(idxCsv).split(',').map(Number).filter(function (i) { return !isNaN(i) && sc.sessions[i]; });
            idxs.forEach(function (i) {
                sc.sessions[i].lecturer = name;
                sc.sessions[i].lecturerUnit = unit;
                sc.sessions[i].lecturerPhone = phone;
                sc.sessions[i].isGuest = true;
            });
            if (saveDir) {
                const list = ensureGuestStore();
                const exist = list.find(function (g) { return isSameLecturerName(g.name, name); });
                if (exist) { exist.name = name; exist.unit = unit; exist.phone = phone; }
                else list.push({ name: name, unit: unit, phone: phone });
            }
            saveState();
            closeModal();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            notifyCrossViews();
            showToast(`Đã cập nhật giảng viên mời ngoài (${name})!`);
        }

        function openBulkLecturerModal() {
            const idxs = Array.from(selectedSessionIdxs).sort(function (a, b) { return a - b; });
            if (!idxs.length) return;
            const coreLecturers = getCoreLecturers();
            const guests = ensureGuestStore();
            setModalWide(false);
            openModal(`Đổi Giảng viên cho cả cụm (${idxs.length} buổi)`, `
                <div class="field" style="margin-bottom:12px;"><label>Chọn Giảng viên áp dụng</label><select class="select" id="bulk-gv-select"><optgroup label="13 Giảng viên cơ hữu Khoa XDĐ">${coreLecturers.map(function (l) { return `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`; }).join('')}</optgroup>${guests.length ? `<optgroup label="Danh bạ mời giảng (${guests.length})">${guests.map(function (g, i) { return `<option value="__GUEST__${i}">${esc(g.name)}${g.unit ? ' — ' + esc(g.unit) : ''}</option>`; }).join('')}</optgroup>` : ''}<optgroup label="Khác"><option value="Phòng QLĐT&NCKH">Phòng QLĐT&amp;NCKH</option><option value="Ban coi thi">Ban coi thi</option><option value="Tự nghiên cứu">Tự nghiên cứu</option><option value="__CUSTOM_GUEST__">✏️ + Tự nhập Giảng viên mời ngoài...</option></optgroup></select></div>
                <div class="toolbar"><button type="button" class="btn" style="flex:1;" onclick="closeModal()">Hủy</button><button type="button" class="btn btn-primary" style="flex:1;" onclick="applyBulkLecturer()">Áp dụng</button></div>
            `);
        }

        function applyBulkLecturer() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const val = document.getElementById('bulk-gv-select').value;
            const idxs = Array.from(selectedSessionIdxs).sort(function (a, b) { return a - b; });
            if (val === '__CUSTOM_GUEST__') { openGuestLecturerModal(idxs); return; }
            idxs.forEach(function (i) {
                if (!sc.sessions[i]) return;
                if (val.startsWith('__GUEST__')) {
                    const g = ensureGuestStore()[Number(val.replace('__GUEST__', ''))];
                    if (g) { sc.sessions[i].lecturer = g.name; sc.sessions[i].lecturerUnit = g.unit || ''; sc.sessions[i].lecturerPhone = g.phone || ''; sc.sessions[i].isGuest = true; }
                } else {
                    sc.sessions[i].lecturer = val; sc.sessions[i].lecturerUnit = ''; sc.sessions[i].lecturerPhone = ''; sc.sessions[i].isGuest = false;
                }
            });
            saveState();
            closeModal();
            renderActiveScheduleEditorExt();
            renderScheduleA4Ext();
            notifyCrossViews();
            showToast(`Đã đổi giảng viên cho ${idxs.length} buổi!`);
        }

        function openInvitedDirectoryModal() {
            if (!hasAnySchedulePerm()) { showToast('Chức năng này chỉ dành cho Trưởng Khoa, Kỹ thuật (GV13) và GV được phân quyền.'); return; }
            const guests = ensureGuestStore();
            setModalWide(true);
            openModal(`🏛️ Danh sách Mời giảng (${guests.length} đ/c)`, `
                <div style="background:#EFF6FF; border:1px solid #BFDBFE; color:#1E3A8A; border-radius:8px; padding:8px 11px; font-size:12px; margin-bottom:10px;">Lưu trữ riêng các giảng viên kiêm giảng, lãnh đạo và giảng viên khoa/phòng khác thường mời giảng (<strong>không cộng lẫn</strong> vào thống kê 13 GV cơ hữu Khoa XDĐ).</div>
                <div class="table-wrap" style="max-height:310px; overflow-y:auto; border:1px solid var(--border); border-radius:8px; margin-bottom:12px;">
                    <table class="data-table"><thead><tr><th style="width:40px;">#</th><th>Họ và tên</th><th>Đơn vị / Chức vụ</th><th style="width:135px;">SĐT</th><th style="width:50px;"></th></tr></thead><tbody>${guests.length ? guests.map(function (g, idx) { return `<tr><td style="text-align:center;">${idx + 1}</td><td><input type="text" class="input" style="padding:4px 6px; font-size:12px;" value="${esc(g.name || '')}" onchange="updateInvitedField(${idx}, 'name', this.value)"></td><td><input type="text" class="input" style="padding:4px 6px; font-size:12px;" value="${esc(g.unit || '')}" onchange="updateInvitedField(${idx}, 'unit', this.value)"></td><td><input type="tel" class="input" style="padding:4px 6px; font-size:12px;" value="${esc(g.phone || '')}" onchange="updateInvitedField(${idx}, 'phone', this.value)"></td><td style="text-align:center;"><button type="button" class="btn-icon" onclick="deleteInvitedDirectoryItem(${idx})">🗑️</button></td></tr>`; }).join('') : `<tr><td colspan="5" style="text-align:center; padding:14px; color:#64748B;">Chưa có giảng viên mời giảng nào.</td></tr>`}</tbody></table>
                </div>
                <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:8px; padding:10px; margin-bottom:10px;">
                    <div style="font-size:12px; font-weight:800; color:var(--navy); margin-bottom:6px;">+ Thêm giảng viên mời giảng mới</div>
                    <div class="form-grid" style="margin-bottom:8px;"><div class="field"><input type="text" class="input" id="inv-new-name" placeholder="Họ tên"></div><div class="field"><input type="text" class="input" id="inv-new-unit" placeholder="Đơn vị công tác"></div><div class="field field-full"><input type="tel" class="input" id="inv-new-phone" placeholder="Số điện thoại"></div></div>
                    <button type="button" class="btn btn-sm btn-primary" onclick="addInvitedDirectoryItem()">+ Thêm vào danh sách</button>
                </div>
                <div style="background:#FFFBEB; border:1px solid #FDE68A; border-radius:8px; padding:10px;">
                    <div style="font-size:12px; font-weight:800; color:#92400E; margin-bottom:4px;">📋 Dán nhanh nhiều dòng (Họ tên | Đơn vị | SĐT)</div>
                    <textarea class="textarea" id="inv-bulk-paste" rows="3"></textarea>
                    <div style="margin-top:6px; text-align:right;"><button type="button" class="btn btn-sm btn-amber" onclick="parseAndImportInvitedPhones()">Nạp nhanh</button></div>
                </div>
            `);
        }

        function updateInvitedField(idx, field, val) { const list = ensureGuestStore(); if (!list[idx]) return; list[idx][field] = String(val || '').trim(); saveState(); }
        function addInvitedDirectoryItem() {
            const name = (document.getElementById('inv-new-name').value || '').trim();
            if (!name) { showToast('Vui lòng nhập họ tên!'); return; }
            ensureGuestStore().push({ name: name, unit: (document.getElementById('inv-new-unit').value || '').trim(), phone: (document.getElementById('inv-new-phone').value || '').trim() });
            saveState(); openInvitedDirectoryModal(); showToast(`Đã thêm "${name}"!`);
        }
        function deleteInvitedDirectoryItem(idx) {
            const list = ensureGuestStore();
            if (!list[idx]) return;
            const removed = list.splice(idx, 1)[0];
            saveState(); openInvitedDirectoryModal(); showToast(`Đã xóa "${removed ? removed.name : ''}".`);
        }
        function parseAndImportInvitedPhones() {
            const raw = (document.getElementById('inv-bulk-paste').value || '').trim();
            if (!raw) { showToast('Vui lòng dán ít nhất 1 dòng!'); return; }
            const list = ensureGuestStore();
            let added = 0, updated = 0;
            raw.split(/\r?\n/).forEach(function (line) {
                const cols = line.trim().split(/[\t|;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
                if (!cols.length) return;
                const name = cols[0], unit = cols[1] || '', phone = cols[2] || (cols[1] && /^[\d.\s+]{8,}$/.test(cols[1]) ? cols[1] : '');
                const exist = list.find(function (g) { return isSameLecturerName(g.name, name); });
                if (exist) { if (unit && unit !== phone) exist.unit = unit; if (phone) exist.phone = phone; updated++; }
                else { list.push({ name: name, unit: unit === phone ? '' : unit, phone: phone }); added++; }
            });
            saveState(); openInvitedDirectoryModal(); showToast(`Đã thêm ${added} & cập nhật ${updated}!`);
        }

        // ---------------------------------------------------------------------
        // 3.5. NHẬP LỊCH CÓ SẴN - PDF (ĐÃ VÁ KẾ THỪA GV & CẢNH BÁO TRÙNG LỊCH)
        // ---------------------------------------------------------------------
        function loadPdfJsLibrary() {
            if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
            if (pdfJsLoadPromise) return pdfJsLoadPromise;
            pdfJsLoadPromise = new Promise(function (resolve, reject) {
                const sc = document.createElement('script');
                sc.src = PDFJS_CDN_URL;
                sc.onload = function () {
                    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
                    resolve(window.pdfjsLib);
                };
                sc.onerror = function () { reject(new Error('Không tải được thư viện đọc PDF.')); };
                document.head.appendChild(sc);
            });
            return pdfJsLoadPromise;
        }

        function renderExtStagingTable() {
            const wrap = document.getElementById('ext-staging-body');
            const cnt = document.getElementById('ext-staging-count');
            if (cnt) cnt.textContent = String(extImportSessions.length);
            if (!wrap) return;
            if (!extImportSessions.length) {
                wrap.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:14px; color:#64748B;">Chưa có buổi giảng nào.</td></tr>`;
                return;
            }
            wrap.innerHTML = extImportSessions.map(function (s, idx) {
                return `<tr><td><input type="date" class="input" style="padding:3px 4px; font-size:11.5px;" value="${esc(s.date || '')}" onchange="updateExtStagingField(${idx}, 'date', this.value)"></td><td><select class="select" style="padding:3px 4px; font-size:11.5px;" onchange="updateExtStagingField(${idx}, 'session', this.value)"><option value="S" ${s.session === 'S' ? 'selected' : ''}>Sáng</option><option value="C" ${s.session === 'C' ? 'selected' : ''}>Chiều</option></select></td><td><input type="text" class="input" style="padding:3px 5px; font-size:11.5px;" value="${esc(s.content || '')}" onchange="updateExtStagingField(${idx}, 'content', this.value)"></td><td><input type="number" min="0" class="input" style="padding:3px 4px; font-size:11.5px; width:56px;" value="${s.hours !== undefined ? s.hours : 4}" onchange="updateExtStagingField(${idx}, 'hours', this.value)"></td><td><input type="text" list="ext-gv-datalist" class="input" style="padding:3px 5px; font-size:11.5px;" value="${esc(s.lecturer || '')}" onchange="updateExtStagingField(${idx}, 'lecturer', this.value)"></td><td style="text-align:center;"><button type="button" class="btn-icon" onclick="removeExtStagingRow(${idx})">🗑️</button></td></tr>`;
            }).join('');
        }

        function openExternalPdfModal() {
            if (!canUseOldProgramPdf()) { showToast('Chức năng này chỉ dành cho Trưởng Khoa, Kỹ thuật (GV13) và GV được phân quyền.'); return; }
            extImportSessions = [];
            extImportAllParsed = [];
            extImportMode = 'pdf';
            const today = formatDateLocalISO(new Date());
            const coreLecturers = getCoreLecturers();
            const guests = ensureGuestStore();
            setModalWide(true);
            openModal(PDF_BTN_TEXT, `
                <div style="background:#FAF5FF; border:1px solid #D8B4FE; color:#5B21B6; border-radius:8px; padding:8px 11px; font-size:12px; margin-bottom:10px;">Lịch nhập tại đây được gắn nhãn <strong>🏛️ ${PDF_SHORT_LABEL}</strong> → tự cộng giờ giảng cho 13 GV cơ hữu và cảnh báo trùng chéo toàn Khoa.</div>
                <datalist id="ext-gv-datalist">${coreLecturers.map(function (l) { return `<option value="${esc(formatFullLecturerName(l))}"></option>`; }).join('')}${guests.map(function (g) { return `<option value="${esc(g.name)}"></option>`; }).join('')}</datalist>
                <div class="form-grid" style="margin-bottom:10px;">
                    <div class="field"><label>Tên lớp <span style="color:#DC2626;">*</span></label><input type="text" class="input" id="ext-class" placeholder="VD: TCLLCT K6A (CS2)"></div>
                    <div class="field"><label>Cơ sở đào tạo</label><select class="select" id="ext-campus"><option value="TBH">112 Tăng Bạt Hổ</option><option value="LTT">58 Lê Thánh Tôn</option></select></div>
                    <div class="field"><label>Mã học phần ngắn</label><select class="select" id="ext-hp-code"><option value="AUTO">Tự nhận diện</option><option value="B.I">B.I</option><option value="B.II">B.II</option><option value="C.I">C.I</option><option value="C.III">C.III</option><option value="E.I">E.I</option><option value="PDF">PDF</option></select></div>
                    <div class="field"><label>Đơn vị ban hành</label><input type="text" class="input" id="ext-issuer" placeholder="VD: Phòng QLĐT&amp;NCKH"></div>
                    <div class="field"><label>Tên học phần</label><input type="text" class="input" id="ext-hp-title"></div>
                    <div class="field"><label>Phòng học</label><input type="text" class="input" id="ext-room"></div>
                    <div class="field field-full"><label>Link Google Drive bản PDF gốc</label><input type="url" class="input" id="ext-pdf-url"></div>
                </div>
                <div class="ext-mode-tabs">
                    <button type="button" class="box-btn active" id="ext-tab-pdf" onclick="switchExtImportMode('pdf')">A. Tải tệp PDF tự quét</button>
                    <button type="button" class="box-btn" id="ext-tab-cluster" onclick="switchExtImportMode('cluster')">B. Rã cụm 4/8/12/16 tiết</button>
                    <button type="button" class="box-btn" id="ext-tab-paste" onclick="switchExtImportMode('paste')">C. Dán bảng nhanh</button>
                </div>
                <div id="ext-pane-pdf"><div class="ext-drop-zone"><label class="btn btn-primary" style="cursor:pointer;">📄 Chọn tệp PDF (.pdf)<input type="file" accept=".pdf,application/pdf" style="display:none;" onchange="handleExtPdfUpload(event)"></label><div id="ext-pdf-status" style="margin-top:5px; font-size:12px; font-weight:700; color:#1E40AF;"></div></div><label style="display:inline-flex; align-items:center; gap:6px; font-size:12px; margin-bottom:8px; cursor:pointer; font-weight:700;"><input type="checkbox" id="ext-only-core" onchange="applyExtCoreFilter()"> Chỉ giữ lại các buổi của 13 GV cơ hữu Khoa XDĐ</label></div>
                <div id="ext-pane-cluster" style="display:none; background:#F8FAFC; border:1px solid var(--border); border-radius:8px; padding:10px; margin-bottom:10px;"><div class="form-grid" style="margin-bottom:8px;"><div class="field"><label>Ngày bắt đầu</label><input type="date" class="input" id="ext-cl-date" value="${esc(today)}"></div><div class="field"><label>Buổi đầu</label><select class="select" id="ext-cl-sess"><option value="S">Sáng</option><option value="C">Chiều</option></select></div><div class="field field-full"><label>Tên bài giảng</label><input type="text" class="input" id="ext-cl-title"></div><div class="field"><label>Tổng số tiết cụm</label><select class="select" id="ext-cl-hours"><option value="4">4 tiết</option><option value="8" selected>8 tiết</option><option value="12">12 tiết</option><option value="16">16 tiết</option></select></div><div class="field"><label>Giảng viên</label><select class="select" id="ext-cl-gv">${coreLecturers.map(function (l) { return `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`; }).join('')}</select></div></div><button type="button" class="btn btn-sm btn-primary" onclick="addExtClusterToStaging()">+ Rã cụm</button></div>
                <div id="ext-pane-paste" style="display:none; margin-bottom:10px;"><textarea class="textarea" id="ext-paste-text" rows="4" placeholder="Ngày (dd/mm/yyyy) | Sáng/Chiều | Tên bài | Số tiết | Giảng viên"></textarea><div style="margin-top:6px; text-align:right;"><button type="button" class="btn btn-sm btn-blue" onclick="parseExtPastedLines()">Nạp vào bảng</button></div></div>
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;"><strong style="font-size:12.5px;">Xem trước (<span id="ext-staging-count">0</span> buổi)</strong><div class="toolbar"><button type="button" class="btn btn-sm" onclick="addBlankExtRow()">+ Dòng trống</button><button type="button" class="btn btn-sm" onclick="clearExtStaging()">🗑️ Xóa hết</button></div></div>
                <div class="ext-staging-wrap"><table class="data-table"><thead><tr><th style="width:128px;">Ngày</th><th style="width:76px;">Buổi</th><th>Tên bài giảng</th><th style="width:62px;">Tiết</th><th style="width:165px;">Giảng viên</th><th style="width:38px;"></th></tr></thead><tbody id="ext-staging-body"></tbody></table></div>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="saveExternalSchedule()">✅ Lưu &amp; Tích hợp Lịch có sẵn - PDF vào hệ thống</button>
            `);
            renderExtStagingTable();
        }

        function switchExtImportMode(mode) {
            extImportMode = mode;
            ['pdf', 'cluster', 'paste'].forEach(function (m) {
                const tab = document.getElementById('ext-tab-' + m), pane = document.getElementById('ext-pane-' + m);
                if (tab) tab.classList.toggle('active', m === mode);
                if (pane) pane.style.display = m === mode ? 'block' : 'none';
            });
        }

        async function handleExtPdfUpload(ev) {
            const file = ev && ev.target && ev.target.files && ev.target.files[0];
            if (!file) return;
            const stEl = document.getElementById('ext-pdf-status');
            if (stEl) stEl.textContent = '⏳ Đang đọc nội dung tệp PDF...';
            try {
                const pdfjs = await loadPdfJsLibrary();
                const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
                const allLines = [];
                for (let p = 1; p <= doc.numPages; p++) {
                    const page = await doc.getPage(p);
                    const content = await page.getTextContent();
                    const rows = {};
                    content.items.forEach(function (item) {
                        const y = Math.round(item.transform[5] / 4) * 4;
                        if (!rows[y]) rows[y] = [];
                        rows[y].push({ x: item.transform[4], str: normNFC(item.str) });
                    });
                    Object.keys(rows).sort(function (a, b) { return Number(b) - Number(a); }).forEach(function (y) {
                        const line = rows[y].sort(function (a, b) { return a.x - b.x; }).map(function (t) { return t.str; }).join(' ').replace(/\s+/g, ' ').trim();
                        if (line) allLines.push(line);
                    });
                }

                const coreLecturers = getCoreLecturers();
                const parsed = [];
                let curDate = formatDateLocalISO(new Date());
                let curGv = ''; // Vá v6.4: kế thừa giảng viên cho các dòng "Tiếp theo" / "Như trên"
                const yearGuess = String(new Date().getFullYear());

                allLines.forEach(function (line) {
                    const dm = line.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
                    if (dm) curDate = `${dm[3] || yearGuess}-${String(dm[2]).padStart(2, '0')}-${String(dm[1]).padStart(2, '0')}`;
                    const isMorning = /\bsáng\b/i.test(line), isAfternoon = /\bchiều\b/i.test(line);
                    if (!isMorning && !isAfternoon && !dm) return;
                    if (/trường chính trị|khoa xây dựng đảng|cộng hòa|đảng cộng sản|nơi nhận|trưởng khoa/i.test(line)) return;
                    const hrsMatch = line.match(/\b(2|3|4|5|6|8)\s*(?:tiết)?\b/);
                    const lineNoAcc = stripAccentsLower(line);
                    const matchedGv = coreLecturers.find(function (l) {
                        const cn = extractPersonCoreName(l.name);
                        return cn && (line.toLowerCase().includes(cn) || lineNoAcc.includes(stripAccentsLower(cn)));
                    });
                    if (matchedGv) curGv = matchedGv.name;
                    const cleanedContent = line.replace(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/g, '').replace(/thứ\s+(hai|ba|tư|năm|sáu|bảy|\d)|chủ\s+nhật/gi, '').replace(/\b(sáng|chiều)\b/gi, '').trim();
                    if (cleanedContent.length >= 3 && (isMorning || isAfternoon)) {
                        const isCont = /^tiếp\s*theo|^như\s*trên/i.test(cleanedContent);
                        parsed.push({
                            date: curDate,
                            session: isAfternoon ? 'C' : 'S',
                            content: cleanedContent.slice(0, 140),
                            hours: hrsMatch ? Number(hrsMatch[1]) : 4,
                            lecturer: matchedGv ? matchedGv.name : (isCont ? curGv : '')
                        });
                    }
                });

                extImportAllParsed = parsed;
                applyExtCoreFilter();
                if (stEl) stEl.textContent = parsed.length ? `✅ Đã quét được ${parsed.length} buổi (${doc.numPages} trang). Vui lòng rà lại cột Giảng viên.` : '⚠️ Không tách được buổi giảng từ tệp PDF này.';
            } catch (err) {
                if (stEl) stEl.textContent = '⚠️ Không đọc được PDF trực tiếp. Thầy chuyển sang thẻ B hoặc C nhé!';
            }
        }

        function applyExtCoreFilter() {
            const onlyCore = !!(document.getElementById('ext-only-core') || {}).checked;
            extImportSessions = onlyCore ? extImportAllParsed.filter(function (r) { return !!findCoreLecturerByName(r.lecturer); }) : extImportAllParsed.slice();
            renderExtStagingTable();
        }

        function addExtClusterToStaging() {
            let curDate = (document.getElementById('ext-cl-date') || {}).value || formatDateLocalISO(new Date());
            let curSess = (document.getElementById('ext-cl-sess') || {}).value || 'S';
            const title = ((document.getElementById('ext-cl-title') || {}).value || '').trim();
            const totalHrs = Math.max(1, Number((document.getElementById('ext-cl-hours') || {}).value) || 4);
            const gv = (document.getElementById('ext-cl-gv') || {}).value || '';
            if (!title) { showToast('Vui lòng nhập Tên bài giảng!'); return; }
            let remain = totalHrs, first = true;
            while (remain > 0) {
                const h = Math.min(4, remain);
                extImportSessions.push({ date: curDate, session: curSess, content: first ? title : 'Tiếp theo', hours: h, lecturer: gv });
                remain -= h; first = false;
                const next = getNextSessionSlot(curDate, curSess, true); curDate = next.date; curSess = next.session;
            }
            extImportAllParsed = extImportSessions.slice();
            renderExtStagingTable();
        }

        function parseExtPastedLines() {
            const raw = ((document.getElementById('ext-paste-text') || {}).value || '').trim();
            if (!raw) { showToast('Vui lòng dán ít nhất 1 dòng!'); return; }
            const yearGuess = String(new Date().getFullYear());
            let added = 0, curGv = '';
            raw.split(/\r?\n/).forEach(function (line) {
                if (!line.trim()) return;
                const cols = line.trim().split(/[\t|;]+/).map(function (c) { return c.trim(); });
                let isoDate = formatDateLocalISO(new Date());
                const dm = (cols[0] || '').match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
                if (dm) isoDate = `${dm[3] || yearGuess}-${String(dm[2]).padStart(2, '0')}-${String(dm[1]).padStart(2, '0')}`;
                else if (/^\d{4}-\d{2}-\d{2}$/.test(cols[0] || '')) isoDate = cols[0];
                const content = cols[2] || '';
                const rawGv = cols[4] || '';
                const matched = findCoreLecturerByName(rawGv);
                if (matched) curGv = matched.name;
                else if (rawGv && !/như trên/i.test(rawGv)) curGv = rawGv;
                if (content) {
                    extImportSessions.push({ date: isoDate, session: /chiều|^c$/i.test(cols[1] || '') ? 'C' : 'S', content: content, hours: parseVNNumber(cols[3]) || 4, lecturer: matched ? matched.name : (/^tiếp theo/i.test(content) ? curGv : rawGv) });
                    added++;
                }
            });
            extImportAllParsed = extImportSessions.slice();
            renderExtStagingTable();
            showToast(`Đã nạp ${added} buổi!`);
        }

        function addBlankExtRow() {
            const last = extImportSessions[extImportSessions.length - 1];
            const next = last ? getNextSessionSlot(last.date, last.session, true) : { date: formatDateLocalISO(new Date()), session: 'S' };
            extImportSessions.push({ date: next.date, session: next.session, content: '', hours: 4, lecturer: '' });
            renderExtStagingTable();
        }
        function clearExtStaging() { extImportSessions = []; extImportAllParsed = []; renderExtStagingTable(); }
        function updateExtStagingField(idx, field, val) { if (extImportSessions[idx]) extImportSessions[idx][field] = field === 'hours' ? parseVNNumber(val) : String(val || '').trim(); }
        function removeExtStagingRow(idx) { extImportSessions.splice(idx, 1); renderExtStagingTable(); }

        function commitExternalSchedule(force) {
            const st = getState(), curU = getCurrentUser();
            const className = ((document.getElementById('ext-class') || {}).value || '').trim();
            if (!className) { showToast('Vui lòng nhập Tên lớp!'); return; }
            if (!extImportSessions.length) { showToast('Danh sách buổi giảng đang trống!'); return; }

            // Vá v6.4: Cảnh báo nếu nghi nhập trùng cùng 1 lịch PDF (tránh cộng đúp 2 lần giờ giảng)
            const cleanedSessions = extImportSessions.map(function (s) {
                const gvObj = findCoreLecturerByName(s.lecturer);
                return {
                    date: s.date || formatDateLocalISO(new Date()),
                    session: s.session === 'C' ? 'C' : 'S',
                    content: s.content || 'Bài giảng',
                    hours: parseVNNumber(s.hours),
                    lecturer: gvObj ? gvObj.name : (s.lecturer || ''),
                    isGuest: !gvObj && !!(s.lecturer && !/tự nghiên cứu|phòng qlđt|ban coi thi/i.test(s.lecturer))
                };
            });
            const dates = cleanedSessions.map(function (x) { return x.date; }).filter(Boolean).sort();
            const fromD = dates[0] || formatDateLocalISO(new Date());
            const toD = dates[dates.length - 1] || fromD;

            if (!force && Array.isArray(st.schedules)) {
                const normCls = formatShortClassName(className).toLowerCase();
                const dup = st.schedules.find(function (old) {
                    return old && formatShortClassName(old.className).toLowerCase() === normCls && old.fromDate === fromD && (old.sessions || []).length === cleanedSessions.length;
                });
                if (dup) {
                    showToast(`⚠️ Nghi trùng lịch "${dup.className}" (${fmtDateVN(fromD)} — ${cleanedSessions.length} buổi). Nếu chắc chắn muốn thêm bản thứ 2, vui lòng đổi nhẹ tên lớp hoặc xóa bản cũ trước!`);
                    return;
                }
            }

            const campus = (document.getElementById('ext-campus') || {}).value || 'TBH';
            const chosenHpCode = (document.getElementById('ext-hp-code') || {}).value || 'AUTO';
            const nowIso = new Date().toISOString();
            const sc = {
                id: 'SC_PDF_' + Date.now(),
                className: className,
                hp: 'CT_CU',
                customHpCode: chosenHpCode !== 'AUTO' ? chosenHpCode : '',
                isExternalSchedule: true,
                issuerUnit: ((document.getElementById('ext-issuer') || {}).value || '').trim() || 'Trường ban hành',
                customHpTitle: ((document.getElementById('ext-hp-title') || {}).value || '').trim() || PDF_SHORT_LABEL,
                sourcePdfUrl: ((document.getElementById('ext-pdf-url') || {}).value || '').trim(),
                campus: campus,
                host: 'Trường Chính trị tỉnh Gia Lai',
                address: campusLabel(campus),
                room: ((document.getElementById('ext-room') || {}).value || '').trim(),
                fromDate: fromD,
                toDate: toD,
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
            selectedSessionIdxs.clear();
            saveState();
            closeModal();
            if (typeof window.setSchedView === 'function') window.setSchedView('list');
            if (typeof window.jumpToActiveWeek === 'function') window.jumpToActiveWeek();
            syncCore13AllViews();
            showToast(`✅ Đã tích hợp Lịch có sẵn - PDF (${className} — ${cleanedSessions.length} buổi)!`);
        }

        function saveExternalSchedule() {
            if (!canUseOldProgramPdf()) { showToast('Bạn không có quyền nhập lịch có sẵn.'); return; }
            commitExternalSchedule(false);
        }

        // ---------------------------------------------------------------------
        // 3.6. TẠO MỚI, SỬA PHIẾU & THÊM BUỔI GIẢNG
        // ---------------------------------------------------------------------
        function openNewScheduleModalExt() {
            const u = getCurrentUser();
            if (!hasAnySchedulePerm(u)) { showToast('Bạn chưa được phân quyền tạo lịch giảng mới.'); return; }
            const allowedHPs = isAdminOrTechSupport(u) ? (ALL_HPS || ['B.I', 'B.II', 'C.I', 'C.III', 'E.I']) : (u.perms || []);
            setModalWide(false);
            openModal('Tạo Lịch giảng mới', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field field-full"><label>Tên lớp</label><input type="text" class="input" id="ns-class" placeholder="VD: Trung cấp LLCT Khóa 7A"></div>
                    <div class="field"><label>Học phần</label><select class="select" id="ns-hp">${allowedHPs.map(function (hp) { return `<option value="${esc(hp)}">${esc(hp)} — ${esc((HP_META && HP_META[hp]) ? HP_META[hp].name : hp)}</option>`; }).join('')}</select></div>
                    <div class="field"><label>Cơ sở đào tạo</label><select class="select" id="ns-campus"><option value="TBH">112 Tăng Bạt Hổ</option><option value="LTT">58 Lê Thánh Tôn</option></select></div>
                    <div class="field"><label>Phòng học</label><input type="text" class="input" id="ns-room"></div>
                    <div class="field"><label>Ngày bắt đầu</label><input type="date" class="input" id="ns-from" value="${esc(formatDateLocalISO(new Date()))}"></div>
                    <div class="field field-full"><label>Mở tại</label><input type="text" class="input" id="ns-host" value="Trường Chính trị tỉnh Gia Lai"></div>
                    <div class="field field-full"><label>Chủ nhiệm lớp</label><input type="text" class="input" id="ns-cnl"></div>
                </div>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="createNewSchedule()">Tạo lịch giảng nháp</button>
            `);
        }

        function createNewScheduleExt() {
            const st = getState(), u = getCurrentUser();
            const className = ((document.getElementById('ns-class') || {}).value || '').trim();
            if (!className) { showToast('Vui lòng nhập Tên lớp!'); return; }
            const campus = (document.getElementById('ns-campus') || {}).value || 'TBH';
            const fromDate = (document.getElementById('ns-from') || {}).value || formatDateLocalISO(new Date());
            const sc = { id: 'SC_' + Date.now(), className: className, hp: (document.getElementById('ns-hp') || {}).value || 'B.I', campus: campus, room: ((document.getElementById('ns-room') || {}).value || '').trim(), host: ((document.getElementById('ns-host') || {}).value || '').trim() || 'Trường Chính trị tỉnh Gia Lai', address: campusLabel(campus), fromDate: fromDate, toDate: fromDate, cnl: ((document.getElementById('ns-cnl') || {}).value || '').trim(), status: 'Nháp', createdBy: u ? u.id : '', submittedAt: '', approvedAt: '', sessions: [] };
            if (!Array.isArray(st.schedules)) st.schedules = [];
            st.schedules.unshift(sc);
            st.activeScheduleId = sc.id;
            selectedSessionIdxs.clear();
            saveState();
            closeModal();
            if (typeof window.setSchedView === 'function') window.setSchedView('list');
            syncCore13AllViews();
            showToast(`Đã tạo lịch giảng mới cho lớp ${className}!`);
        }

        function openMetaModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const subDateVal = (sc.submittedAt && /^\d{4}-\d{2}-\d{2}/.test(sc.submittedAt)) ? sc.submittedAt.slice(0, 10) : '';
            setModalWide(false);
            openModal('Chỉnh sửa thông tin phiếu Lịch giảng', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field field-full"><label>Tên lớp</label><input type="text" class="input" id="meta-class" value="${esc(sc.className)}"></div>
                    <div class="field field-full"><label>Mở tại</label><input type="text" class="input" id="meta-host" value="${esc(sc.host || 'Trường Chính trị tỉnh Gia Lai')}"></div>
                    <div class="field"><label>Phòng học</label><input type="text" class="input" id="meta-room" value="${esc(sc.room || '')}"></div>
                    <div class="field"><label>Địa điểm học</label><input type="text" class="input" id="meta-addr" value="${esc(sc.address || campusLabel(sc.campus))}"></div>
                    <div class="field"><label>Từ ngày</label><input type="date" class="input" id="meta-from" value="${esc(sc.fromDate || '')}"></div>
                    <div class="field"><label>Đến ngày</label><input type="date" class="input" id="meta-to" value="${esc(sc.toDate || '')}"></div>
                    <div class="field field-full"><label>Ngày gửi ký duyệt</label><input type="date" class="input" id="meta-submitted-date" value="${esc(subDateVal)}"></div>
                    ${isExt ? `<div class="field"><label>Đơn vị ban hành</label><input type="text" class="input" id="meta-issuer" value="${esc(sc.issuerUnit || '')}"></div><div class="field"><label>Mã học phần ngắn</label><select class="select" id="meta-custom-hp-code">${['', 'B.I', 'B.II', 'C.I', 'C.III', 'E.I', 'PDF'].map(function (code) { return `<option value="${code}" ${(sc.customHpCode || '') === code ? 'selected' : ''}>${esc(code === '' ? ('Tự nhận diện (' + getDisplayHpCode(sc) + ')') : code)}</option>`; }).join('')}</select></div><div class="field field-full"><label>Tên học phần</label><input type="text" class="input" id="meta-custom-hp" value="${esc(sc.customHpTitle || '')}"></div>` : ''}
                    <div class="field field-full"><label>Link Google Drive bản PDF gốc</label><input type="url" class="input" id="meta-pdf-url" value="${esc(sc.sourcePdfUrl || '')}"></div>
                    <div class="field field-full"><label>Chủ nhiệm lớp</label><input type="text" class="input" id="meta-cnl" value="${esc(sc.cnl || '')}"></div>
                </div>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="saveMetaModal()">Lưu thông tin phiếu</button>
            `);
        }

        function saveMetaModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            sc.className = ((document.getElementById('meta-class') || {}).value || '').trim() || sc.className;
            sc.host = ((document.getElementById('meta-host') || {}).value || '').trim();
            sc.room = document.getElementById('meta-room') ? document.getElementById('meta-room').value.trim() : '';
            sc.address = ((document.getElementById('meta-addr') || {}).value || '').trim();
            sc.fromDate = (document.getElementById('meta-from') || {}).value || sc.fromDate;
            sc.toDate = (document.getElementById('meta-to') || {}).value || sc.toDate;
            const subInput = document.getElementById('meta-submitted-date');
            if (subInput && subInput.value) sc.submittedAt = subInput.value + 'T08:00:00.000Z';
            sc.cnl = ((document.getElementById('meta-cnl') || {}).value || '').trim();
            if (document.getElementById('meta-issuer')) sc.issuerUnit = document.getElementById('meta-issuer').value.trim();
            if (document.getElementById('meta-custom-hp')) sc.customHpTitle = document.getElementById('meta-custom-hp').value.trim();
            if (document.getElementById('meta-custom-hp-code')) sc.customHpCode = document.getElementById('meta-custom-hp-code').value.trim();
            if (document.getElementById('meta-pdf-url')) sc.sourcePdfUrl = document.getElementById('meta-pdf-url').value.trim();
            saveState(); closeModal(); syncCore13AllViews(); showToast('Đã cập nhật thông tin phiếu lịch!');
        }

        function openAddSessionModalExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            const last = sc.sessions && sc.sessions.length ? sc.sessions[sc.sessions.length - 1] : null;
            const nextSlot = last ? getNextSessionSlot(last.date, last.session, true) : { date: sc.fromDate || formatDateLocalISO(new Date()), session: 'S' };
            const coreLecturers = getCoreLecturers(), guests = ensureGuestStore();
            setModalWide(false);
            openModal('Thêm buổi giảng mới', `
                <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field"><label>Ngày bắt đầu</label><input type="date" class="input" id="as-date" value="${esc(nextSlot.date)}"></div>
                    <div class="field"><label>Buổi bắt đầu</label><select class="select" id="as-sess"><option value="S" ${nextSlot.session === 'S' ? 'selected' : ''}>Sáng</option><option value="C" ${nextSlot.session === 'C' ? 'selected' : ''}>Chiều</option></select></div>
                    <div class="field field-full"><label>Nội dung bài giảng</label><input type="text" class="input" id="as-content"></div>
                    <div class="field"><label>Tổng số tiết</label><input type="number" min="0" step="1" class="input" id="as-hours" value="4"></div>
                    <div class="field"><label>Giảng viên</label><select class="select" id="as-gv" onchange="document.getElementById('as-guest-box').style.display=(this.value==='__CUSTOM_GUEST__'?'grid':'none')"><optgroup label="13 Giảng viên cơ hữu Khoa XDĐ">${coreLecturers.map(function (l) { return `<option value="${esc(l.name)}">${esc(formatFullLecturerName(l))}</option>`; }).join('')}</optgroup>${guests.length ? `<optgroup label="Danh bạ mời giảng (${guests.length})">${guests.map(function (g, i) { return `<option value="__GUEST__${i}">${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</option>`; }).join('')}</optgroup>` : ''}<optgroup label="Mời ngoài &amp; Khác"><option value="__CUSTOM_GUEST__">✏️ + Tự nhập Giảng viên mời ngoài...</option><option value="Phòng QLĐT&NCKH">Phòng QLĐT&amp;NCKH</option><option value="Ban coi thi">Ban coi thi</option><option value="Tự nghiên cứu">Tự nghiên cứu</option></optgroup></select></div>
                </div>
                <div id="as-guest-box" class="form-grid" style="display:none; background:#EFF6FF; border:1px solid #BFDBFE; border-radius:8px; padding:10px; margin-bottom:12px;">
                    <div class="field field-full"><label>Họ tên &amp; Chức danh GV mời ngoài</label><input type="text" class="input" id="as-g-name"></div>
                    <div class="field"><label>Đơn vị</label><input type="text" class="input" id="as-g-unit"></div>
                    <div class="field"><label>SĐT</label><input type="tel" class="input" id="as-g-phone"></div>
                </div>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="saveAddSession()">Thêm vào lịch</button>
            `);
        }

        function saveAddSessionExt() {
            const sc = getActiveSchedule();
            if (!sc) return;
            let curDate = (document.getElementById('as-date') || {}).value || formatDateLocalISO(new Date());
            let curSess = (document.getElementById('as-sess') || {}).value || 'S';
            const content = ((document.getElementById('as-content') || {}).value || '').trim();
            if (!content) { showToast('Vui lòng nhập nội dung buổi giảng!'); return; }
            const totalHrs = Math.max(0, parseVNNumber((document.getElementById('as-hours') || {}).value));
            const gvVal = (document.getElementById('as-gv') || {}).value || '';
            const tpl = { lecturer: gvVal, lecturerUnit: '', lecturerPhone: '', isGuest: false };
            if (gvVal === '__CUSTOM_GUEST__') {
                const gName = ((document.getElementById('as-g-name') || {}).value || '').trim();
                const gUnit = ((document.getElementById('as-g-unit') || {}).value || '').trim();
                const gPhone = ((document.getElementById('as-g-phone') || {}).value || '').trim();
                if (!gName) { showToast('Vui lòng nhập họ tên giảng viên mời ngoài!'); return; }
                tpl.lecturer = gName; tpl.lecturerUnit = gUnit; tpl.lecturerPhone = gPhone; tpl.isGuest = true;
                const list = ensureGuestStore();
                if (!list.some(function (g) { return isSameLecturerName(g.name, gName); })) list.push({ name: gName, unit: gUnit, phone: gPhone });
            } else if (gvVal.startsWith('__GUEST__')) {
                const g = ensureGuestStore()[Number(gvVal.replace('__GUEST__', ''))];
                if (g) { tpl.lecturer = g.name; tpl.lecturerUnit = g.unit || ''; tpl.lecturerPhone = g.phone || ''; tpl.isGuest = true; }
            }
            if (!Array.isArray(sc.sessions)) sc.sessions = [];
            if (totalHrs <= 4) sc.sessions.push(Object.assign({ date: curDate, session: curSess, content: content, hours: totalHrs }, tpl));
            else {
                let remain = totalHrs, isFirst = true;
                while (remain > 0) {
                    const h = Math.min(4, remain);
                    sc.sessions.push(Object.assign({ date: curDate, session: curSess, content: isFirst ? content : 'Tiếp theo', hours: h }, tpl));
                    remain -= h; isFirst = false;
                    const next = getNextSessionSlot(curDate, curSess, true); curDate = next.date; curSess = next.session;
                }
            }
            const dates = sc.sessions.map(function (x) { return x.date; }).filter(Boolean).sort();
            if (dates.length) { sc.fromDate = dates[0]; sc.toDate = dates[dates.length - 1]; }
            saveState(); closeModal(); syncCore13AllViews();
            showToast(totalHrs > 4 ? `Đã tự động rã cụm ${totalHrs} tiết vào lịch!` : 'Đã thêm buổi giảng mới!');
        }

        // ---------------------------------------------------------------------
        // 3.7. SOẠN LỊCH GIẢNG
        // ---------------------------------------------------------------------
        function renderActiveScheduleEditorExt() {
            ensureScheduleEditorDOM();
            updateExtPdfButtonVisibility();
            patchScheduleStaticLabelsExt();
            applySplitLayout();

            const u = getCurrentUser(), isHead = isAdminOrTechSupport(u), canOldPdf = canUseOldProgramPdf(u), sc = getActiveSchedule();
            const dragOpts = document.getElementById('sched-drag-opts'), thSel = document.getElementById('sched-th-select');
            const oldExtBanner = document.getElementById('ext-sched-source-banner');
            if (oldExtBanner) oldExtBanner.remove();

            if (!sc) {
                selectedSessionIdxs.clear(); updateBulkSelectionUI();
                if (dragOpts) dragOpts.style.display = 'none';
                const heading = document.getElementById('active-sched-heading');
                if (heading) heading.textContent = 'Chưa có Lịch giảng nào được chọn';
                const stBadge = document.getElementById('sched-status-badge');
                if (stBadge) { stBadge.textContent = 'Trống'; stBadge.className = 'badge badge-gray'; }
                ['auto-sched-panel', 'btn-add-session', 'btn-sched-meta', 'btn-sched-sign', 'btn-sched-revert'].forEach(function (id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
                const extHint = canOldPdf ? ` hoặc <strong>${PDF_BTN_TEXT}</strong>` : '';
                const banner = document.getElementById('sched-conflict-banner');
                if (banner) { banner.className = 'conflict-banner clean no-print'; banner.innerHTML = `<strong>📂 Chưa có lịch giảng được chọn:</strong> Bấm <strong>+ Tạo Lịch giảng mới</strong>${extHint} để bắt đầu.`; }
                const tbodyEmpty = document.getElementById('sched-items-body');
                if (tbodyEmpty) tbodyEmpty.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có lịch giảng nào.</td></tr>`;
                return;
            }

            const isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const editable = canEditScheduleExt(sc) && (isHead || (isExt && (u.isTech || sc.createdBy === u.id)) || sc.status !== 'Đã duyệt');
            if (dragOpts) dragOpts.style.display = editable ? 'flex' : 'none';
            if (thSel) thSel.style.display = editable ? '' : 'none';
            if (!editable) selectedSessionIdxs.clear();

            const heading = document.getElementById('active-sched-heading');
            if (heading) heading.textContent = `${isExt ? '🏛️ ' : ''}${sc.className} — ${isExt ? (sc.customHpTitle || PDF_SHORT_LABEL) : ('Học phần ' + sc.hp)} (${campusLabel(sc.campus)}${sc.room ? ' • ' + sc.room : ''})`;
            const stBadge = document.getElementById('sched-status-badge');
            if (stBadge) { stBadge.textContent = isExt ? (sc.status === 'Đã duyệt' ? 'Đã duyệt (PDF)' : sc.status) : sc.status; stBadge.className = 'badge ' + (sc.status === 'Đã duyệt' ? 'badge-green' : (sc.status === 'Chờ duyệt' ? 'badge-amber' : 'badge-gray')); }

            const autoPanel = document.getElementById('auto-sched-panel'); if (autoPanel) autoPanel.style.display = (!isExt && editable) ? 'block' : 'none';
            const btnAdd = document.getElementById('btn-add-session'); if (btnAdd) btnAdd.style.display = editable ? 'inline-flex' : 'none';
            const btnMeta = document.getElementById('btn-sched-meta'); if (btnMeta) btnMeta.style.display = editable ? 'inline-flex' : 'none';
            const btnSign = document.getElementById('btn-sched-sign'), btnRevert = document.getElementById('btn-sched-revert');
            if (btnSign && btnRevert) {
                if (isExt) { btnSign.style.display = 'none'; btnRevert.style.display = 'none'; }
                else if (isHead) { btnSign.style.display = sc.status === 'Đã duyệt' ? 'none' : 'inline-flex'; btnSign.textContent = '✅ Ký & Phê duyệt ban hành'; btnRevert.style.display = sc.status !== 'Nháp' ? 'inline-flex' : 'none'; }
                else if (canEditScheduleExt(sc)) { btnSign.style.display = sc.status === 'Nháp' ? 'inline-flex' : 'none'; btnSign.textContent = '📤 Trình Trưởng khoa ký'; btnRevert.style.display = 'none'; }
                else { btnSign.style.display = 'none'; btnRevert.style.display = 'none'; }
            }

            const autoCampus = document.getElementById('auto-campus'); if (autoCampus) autoCampus.value = sc.campus || 'TBH';
            const autoHp = document.getElementById('auto-hp');
            if (autoHp && !isExt) {
                const allowedHPs = isHead ? (ALL_HPS || ['B.I', 'B.II', 'C.I', 'C.III', 'E.I']) : ((u && u.perms) || [sc.hp]);
                autoHp.innerHTML = allowedHPs.map(function (hp) { return `<option value="${esc(hp)}" ${hp === sc.hp ? 'selected' : ''}>${esc(hp)} — ${esc((HP_META && HP_META[hp]) ? HP_META[hp].name : hp)}</option>`; }).join('');
            }
            const autoStart = document.getElementById('auto-start-date'); if (autoStart && sc.fromDate) autoStart.value = sc.fromDate;

            const banner = document.getElementById('sched-conflict-banner');
            if (isExt && banner && banner.parentNode) {
                const extBar = document.createElement('div');
                extBar.id = 'ext-sched-source-banner';
                extBar.className = 'ext-source-banner no-print';
                extBar.innerHTML = `<div><strong>🏛️ ${PDF_SHORT_LABEL}</strong> • Đơn vị ban hành: <strong>${esc(sc.issuerUnit || 'Trường ban hành')}</strong></div><div class="toolbar">${sc.sourcePdfUrl ? `<a href="${esc(sc.sourcePdfUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-blue" style="text-decoration:none;">📄 Mở bản PDF gốc</a>` : (canOldPdf ? `<button type="button" class="btn btn-sm" onclick="openMetaModal()">🔗 Gắn Link PDF gốc</button>` : '')}</div>`;
                banner.parentNode.insertBefore(extBar, banner);
            }
            if (banner && typeof getScheduleConflictsSummary === 'function') {
                const summary = getScheduleConflictsSummary(sc) || { red: [], orange: [], yellow: [] };
                if (summary.red.length) { banner.className = 'conflict-banner no-print'; banner.innerHTML = `<strong>🔴 CẢNH BÁO TRÙNG LỊCH (${summary.red.length} buổi trùng tuyệt đối):</strong> Vui lòng xử lý trước khi trình ký.`; }
                else if (summary.orange.length || summary.yellow.length) { banner.className = 'conflict-banner warn-only no-print'; banner.innerHTML = `<strong>🟠 LƯU Ý ĐIỀU HÀNH:</strong> ${summary.orange.length} buổi khác cơ sở, ${summary.yellow.length} buổi trùng NCTT.`; }
                else { banner.className = 'conflict-banner clean no-print'; banner.innerHTML = `<strong>✅ An toàn lịch giảng:</strong> Không phát hiện trùng buổi, khác cơ sở hay trùng NCTT.`; }
            }

            const tbody = document.getElementById('sched-items-body');
            if (!tbody) return;
            if (!sc.sessions || !sc.sessions.length) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light); padding:16px;">Chưa có buổi giảng.</td></tr>`; updateBulkSelectionUI(); return; }

            const guests = ensureGuestStore(), coreLecturers = getCoreLecturers();
            let lastDateKey = null, dayBandIndex = -1;
            tbody.innerHTML = sc.sessions.map(function (s, idx) {
                const curDateKey = String(s.date || '').trim();
                const isNewDay = curDateKey !== lastDateKey;
                if (isNewDay) { dayBandIndex++; lastDateKey = curDateKey; }
                const dayBandCls = (dayBandIndex % 2 === 0) ? 'day-band-tint' : 'day-band-white';
                const dayStartCls = (isNewDay && idx > 0) ? 'day-band-start' : '';
                const conflicts = checkConflictsExt(s.lecturer, s.date, s.session, sc.campus, sc.id, idx);
                const conflictHTML = conflicts.map(function (c) { return `<span class="conflict-pill lvl-${esc(c.level)}">${esc(c.text)}</span>`; }).join('');
                const internalGv = !s.isGuest ? findCoreLecturerByName(s.lecturer) : null;
                const guestRef = !internalGv ? findGuestByName(s.lecturer) : null;
                let gvSelectHTML = `<div style="margin-top:3px;"><strong>${esc(internalGv ? formatFullLecturerName(internalGv) : (guestRef ? guestRef.name : (s.lecturer || '—')))}</strong></div>`;
                if (editable) {
                    const opts = coreLecturers.map(function (l) {
                        const cs = checkConflictsExt(l.name, s.date, s.session, sc.campus, sc.id, idx);
                        const tag = cs.some(function (x) { return x.level === 'red'; }) ? '🔴 TRÙNG' : (cs.some(function (x) { return x.level === 'orange'; }) ? '🟠 Khác CS' : (cs.some(function (x) { return x.level === 'yellow'; }) ? '🟡 NCTT' : '🟢 Rảnh'));
                        return `<option value="${esc(l.name)}" ${(!s.isGuest && isSameLecturerName(l.name, s.lecturer)) ? 'selected' : ''}>${tag} — ${esc(formatFullLecturerName(l))}</option>`;
                    }).join('');
                    const guestOpts = guests.map(function (g, gi) { return `<option value="__GUEST__${gi}" ${(s.isGuest || (!internalGv && guestRef)) && isSameLecturerName(s.lecturer, g.name) ? 'selected' : ''}>🏛️ ${esc(g.name)}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</option>`; }).join('');
                    const knownSpecial = ['Phòng QLĐT&NCKH', 'Ban coi thi', 'Tự nghiên cứu'];
                    const inGuests = guests.some(function (g) { return isSameLecturerName(s.lecturer, g.name); });
                    const extraOpt = (s.lecturer && !internalGv && knownSpecial.indexOf(s.lecturer) < 0 && !inGuests) ? `<option value="${esc(s.lecturer)}" selected>🏛️ ${esc(s.lecturer)}</option>` : '';
                    gvSelectHTML = `<div style="display:flex; gap:5px; align-items:center; margin-top:4px;"><select class="select" style="flex:1; min-width:0; padding:4px 6px; font-size:12px;" onchange="onSessionLecturerChange(${idx}, this.value)">${extraOpt}<optgroup label="13 GV cơ hữu Khoa XDĐ">${opts}</optgroup>${guests.length ? `<optgroup label="Danh sách Mời giảng (${guests.length})">${guestOpts}</optgroup>` : ''}<optgroup label="Mời ngoài &amp; Khác"><option value="__CUSTOM_GUEST__">✏️ + Tự nhập Giảng viên mời ngoài...</option><option value="Phòng QLĐT&NCKH" ${s.lecturer === 'Phòng QLĐT&NCKH' ? 'selected' : ''}>Phòng QLĐT&amp;NCKH</option><option value="Ban coi thi" ${s.lecturer === 'Ban coi thi' ? 'selected' : ''}>Ban coi thi</option><option value="Tự nghiên cứu" ${s.lecturer === 'Tự nghiên cứu' ? 'selected' : ''}>Tự nghiên cứu</option></optgroup></select><input type="number" min="0" step="0.5" class="input" style="width:52px; padding:4px; font-size:12px; text-align:center;" title="Số tiết" value="${s.hours !== undefined ? s.hours : 0}" onchange="updateSessionHoursInline(${idx}, this.value)"></div>`;
                }
                const effUnit = s.lecturerUnit || (guestRef ? guestRef.unit : ''), effPhone = s.lecturerPhone || (guestRef ? guestRef.phone : '');
                const guestInfoHTML = (s.isGuest || effUnit || effPhone) && !internalGv ? `<div class="guest-tag"><span>🏛️ ${esc(effUnit || 'Giảng viên mời ngoài')}${effPhone ? ' • SĐT: ' + esc(formatPhoneDots(effPhone)) : ''}</span>${editable ? `<button type="button" class="btn-icon" style="padding:1px 5px; font-size:10.5px;" onclick="openGuestLecturerModal([${idx}])">✏️ Sửa</button>` : ''}</div>` : '';
                const isSel = selectedSessionIdxs.has(idx);
                const dragAttrs = editable ? `ondragstart="onSessionDragStart(event, ${idx})" ondragover="onSessionDragOver(event)" ondragleave="onSessionDragLeave(event)" ondrop="onSessionDrop(event, ${idx})" ondragend="onSessionDragEnd()"` : '';
                return `<tr data-sidx="${idx}" class="${dayBandCls} ${dayStartCls} ${isSel ? 'sched-row-selected' : ''}" ${dragAttrs}>${editable ? `<td class="drag-cell"><span class="drag-handle" onpointerdown="enableRowDrag(${idx})" onpointerup="disableRowDrag(${idx})">⠿</span><input type="checkbox" class="sess-row-chk" ${isSel ? 'checked' : ''} onclick="toggleSelectSession(${idx}, event)"></td>` : ''}<td style="white-space:nowrap; width:122px;">${editable ? `<div style="font-size:10.5px; font-weight:800; color:#1E40AF; margin-bottom:2px;">${esc(fmtDayWordVN(s.date))}</div><input type="date" class="input" style="padding:3px 5px; font-size:11.5px; margin-bottom:3px;" value="${esc(s.date)}" onchange="updateSessionField(${idx}, 'date', this.value)"><select class="select" style="padding:2px 5px; font-size:11.5px;" onchange="updateSessionField(${idx}, 'session', this.value)"><option value="S" ${s.session === 'S' ? 'selected' : ''}>Sáng (S)</option><option value="C" ${s.session === 'C' ? 'selected' : ''}>Chiều (C)</option></select>` : `<strong>${esc(fmtDayWordVN(s.date))} ${esc(fmtShortDateVN(s.date))}</strong><br><span class="badge badge-blue">${s.session === 'C' ? 'Chiều' : 'Sáng'} (${s.hours || 0}t)</span>`}</td><td>${editable ? `<input type="text" class="input" style="padding:4px 6px; font-size:12.5px; font-weight:600;" value="${esc(s.content)}" onchange="updateSessionField(${idx}, 'content', this.value)">` : `<div><strong>${esc(s.content)}</strong></div>`}${gvSelectHTML}${guestInfoHTML}${conflictHTML}</td><td style="text-align:right; white-space:nowrap;">${editable ? `<button type="button" class="btn-icon" onclick="selectLessonCluster(${idx})">🧩</button><button type="button" class="btn-icon" onclick="moveSingleSessionExt(${idx}, -1)">▲</button><button type="button" class="btn-icon" onclick="moveSingleSessionExt(${idx}, 1)">▼</button><button type="button" class="btn-icon" onclick="deleteSession(${idx})">🗑️</button>` : `${s.hours || 0}t`}</td></tr>`;
            }).join('');
            updateBulkSelectionUI();
        }

        // ---------------------------------------------------------------------
        // 3.8. BẢN XEM TRƯỚC A4 & XUẤT WORD
        // ---------------------------------------------------------------------
        function buildScheduleA4BodyData(sc) {
            const st = getState(), isExt = !!(sc.isExternalSchedule || sc.hp === 'CT_CU');
            const hpInfo = (HP_META && HP_META[sc.hp]) || { block: '', name: sc.hp, totalLessons: 48 };
            const sessions = sc.sessions || [];
            const totalSessHours = sessions.reduce(function (acc, s) { return acc + parseVNNumber(s.hours); }, 0);
            const headObj = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(function (l) { return l.isHead; }) : null;
            const headSignName = headObj ? headObj.name : 'Trưởng khoa';
            const docDateLine = formatDocDateLine(sc);
            const dateSpans = new Array(sessions.length).fill(1);
            for (let i = sessions.length - 1; i >= 0; i--) { if (i < sessions.length - 1 && sessions[i].date === sessions[i + 1].date) { dateSpans[i] = dateSpans[i + 1] + 1; dateSpans[i + 1] = 0; } }
            const getGvMergeKey = function (s) {
                if (!s) return '';
                const raw = String(s.lecturer || '').trim();
                if (!raw || /tự nghiên cứu/i.test(raw)) return '';
                const gvObj = !s.isGuest ? findCoreLecturerByName(raw) : null;
                const guestRef = !gvObj ? findGuestByName(raw) : null;
                return (gvObj ? ('CORE:' + gvObj.id) : ('EXT:' + extractPersonCoreName(raw))) + '||' + String(s.lecturerUnit || (guestRef ? guestRef.unit : '')).trim().toLowerCase();
            };
            const gvSpans = new Array(sessions.length).fill(1);
            for (let i = sessions.length - 1; i >= 0; i--) {
                if (i < sessions.length - 1) {
                    const kCur = getGvMergeKey(sessions[i]), kNext = getGvMergeKey(sessions[i + 1]);
                    if (kCur && kCur === kNext) { gvSpans[i] = gvSpans[i + 1] + 1; gvSpans[i + 1] = 0; }
                }
            }
            const rowsHTML = sessions.length ? sessions.map(function (s, idx) {
                const dateCell = dateSpans[idx] > 0 ? `<td rowspan="${dateSpans[idx]}" style="text-align:center; vertical-align:middle; white-space:nowrap;">${esc(fmtDayWordVN(s.date))}<br>${esc(idx === 0 ? fmtDateVN(s.date) : fmtShortDateVN(s.date))}</td>` : '';
                const isSelfStudy = /tự nghiên cứu/i.test(String(s.lecturer || ''));
                let gvCellHTML = '';
                if (isSelfStudy) gvCellHTML = `<td style="vertical-align:middle;"></td>`;
                else if (gvSpans[idx] > 0) {
                    const gvObj = !s.isGuest ? findCoreLecturerByName(s.lecturer) : null;
                    if (gvObj) gvCellHTML = `<td rowspan="${gvSpans[idx]}" style="vertical-align:middle;"><strong>${esc(formatFullLecturerName(gvObj))}</strong><br>${esc(getLecturerUnitForA4(gvObj))}${gvObj.phone ? `<br>SĐT: ${esc(formatPhoneDots(gvObj.phone))}` : ''}</td>`;
                    else {
                        const gr = findGuestByName(s.lecturer);
                        const eu = s.lecturerUnit || (gr ? gr.unit : ''), ep = s.lecturerPhone || (gr ? gr.phone : '');
                        gvCellHTML = `<td rowspan="${gvSpans[idx]}" style="vertical-align:middle;"><strong>${esc(gr ? gr.name : (s.lecturer || ''))}</strong>${eu ? `<br>${esc(eu)}` : ''}${ep ? `<br>SĐT: ${esc(formatPhoneDots(ep))}` : ''}</td>`;
                    }
                }
                return `<tr>${dateCell}<td style="text-align:center; vertical-align:middle;">${s.session === 'C' ? 'Chiều' : 'Sáng'}</td><td>${esc(s.content)}</td><td style="text-align:center; vertical-align:middle;">${s.hours ? s.hours : ''}</td>${gvCellHTML}</tr>`;
            }).join('') : `<tr><td colspan="5" style="text-align:center; font-style:italic; padding:16px;">(Chưa có buổi giảng)</td></tr>`;
            const hostLine = sc.host || 'Trường Chính trị tỉnh Gia Lai';
            const campusSuffix = hostLine.toLowerCase().includes('cơ sở') ? '' : ` (Cơ sở ${campusLabel(sc.campus)})`;
            const subHeadingHTML = isExt ? `<div><strong>${esc(sc.customHpTitle || PDF_SHORT_LABEL)} (${totalSessHours} tiết)</strong></div><div style="font-style:italic;">Đơn vị ban hành: ${esc(sc.issuerUnit || 'Trường Chính trị tỉnh Gia Lai')}</div>` : `<div><strong>${esc(hpInfo.block)}</strong></div><div><strong>Học phần ${esc(sc.hp)}: ${esc(hpInfo.name)} (${hpInfo.totalLessons} tiết)</strong></div>`;
            return { isExt: isExt, headSignName: headSignName, docDateLine: docDateLine, hostLine: hostLine, campusSuffix: campusSuffix, subHeadingHTML: subHeadingHTML, rowsHTML: rowsHTML };
        }

        function renderScheduleA4Ext() {
            const sc = getActiveSchedule(), sheet = document.getElementById('sched-a4-sheet');
            if (!sheet) return;
            if (!sc) { sheet.innerHTML = `<div style="text-align:center; padding:90px 24px; color:#64748B;">Chưa có phiếu Lịch giảng để xem trước.</div>`; requestAnimationFrame(fitA4PreviewExt); return; }
            const d = buildScheduleA4BodyData(sc);
            sheet.innerHTML = `<div class="a4-head-grid"><div><div style="text-transform:uppercase;">TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div><div style="font-weight:700; text-transform:uppercase;">${d.isExt ? esc((sc.issuerUnit || 'KHOA XÂY DỰNG ĐẢNG').toUpperCase()) : 'KHOA XÂY DỰNG ĐẢNG'}</div><div style="font-weight:700; margin-top:2px;">*</div></div><div><div style="font-weight:700; text-transform:uppercase; display:inline-block; border-bottom:1px solid #000; padding-bottom:2px;">ĐẢNG CỘNG SẢN VIỆT NAM</div><div style="font-style:italic; margin-top:6px;">${esc(d.docDateLine)}</div></div></div><div class="a4-title">LỊCH GIẢNG DẠY VÀ HỌC TẬP</div><div class="a4-sub" style="line-height:1.5;"><div><strong>Lớp: ${esc(sc.className)}</strong></div><div>Mở tại: ${esc(d.hostLine)}${esc(d.campusSuffix)}</div><div>Từ ngày: ${esc(fmtDateVN(sc.fromDate))} đến ngày ${esc(fmtDateVN(sc.toDate))}</div>${d.subHeadingHTML}${sc.room ? `<div><strong>Phòng học: ${esc(sc.room)}</strong></div>` : `<div>Địa điểm học: ${esc(sc.address || campusLabel(sc.campus))}</div>`}</div><table class="a4-table"><thead><tr><th style="width:82px;">Thứ, ngày</th><th style="width:48px;">Buổi</th><th>Tên bài giảng</th><th style="width:46px;">Số tiết</th><th style="width:215px;">Giảng viên</th></tr></thead><tbody>${d.rowsHTML}</tbody></table><div class="a4-footer-grid"><div style="font-size:11.5px; line-height:1.45;"><strong><i>Nơi nhận:</i></strong><br>- Hiệu trưởng, các Phó Hiệu trưởng;<br>- Các phòng chức năng, GV giảng dạy;<br>${sc.cnl ? `- ${esc(sc.cnl)};<br>` : ''}- Lớp ${esc(sc.className)};<br>- Lưu VT, Khoa XDĐ, Phòng QLĐT&amp;NCKH.</div><div style="text-align:center;"><div style="font-weight:700;">${d.isExt ? 'TỔNG HỢP LỊCH CÓ SẴN (PDF)' : 'KHOA XÂY DỰNG ĐẢNG'}</div><div style="font-weight:700;">${d.isExt ? 'KHOA XÂY DỰNG ĐẢNG' : 'TRƯỞNG KHOA'}</div>${sc.status === 'Đã duyệt' ? `<div style="margin:14px 0 8px; color:#8B1A1A; font-weight:700; font-size:12px;">[${d.isExt ? 'Đã tích hợp từ lịch PDF có sẵn' : 'Đã ký duyệt điện tử'}]</div>` : '<br><br><br>'}<div style="font-weight:700;">${esc(d.headSignName)}</div></div></div>`;
            requestAnimationFrame(fitA4PreviewExt);
        }

        function exportScheduleWordExt() {
            const sc = getActiveSchedule();
            if (!sc) { showToast('Chưa có lịch giảng!'); return; }
            const d = buildScheduleA4BodyData(sc);
            const wordHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:1.8cm 1.6cm 1.8cm 2cm;}body{font-family:"Times New Roman",serif;font-size:13pt;}table.hdr,table.ftr{width:100%;border:none;}table.a4{width:100%;border-collapse:collapse;font-size:12pt;}table.a4 th,table.a4 td{border:1px solid #000;padding:4pt 5pt;}</style></head><body><table class="hdr"><tr><td style="width:46%;text-align:center;"><div>TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI</div><b>${d.isExt ? esc((sc.issuerUnit || 'KHOA XÂY DỰNG ĐẢNG').toUpperCase()) : 'KHOA XÂY DỰNG ĐẢNG'}</b><br><b>*</b></td><td style="width:54%;text-align:center;"><b style="text-decoration:underline;">ĐẢNG CỘNG SẢN VIỆT NAM</b><br><i>${esc(d.docDateLine)}</i></td></tr></table><div style="text-align:center;font-size:14.5pt;font-weight:bold;margin-top:10pt;">LỊCH GIẢNG DẠY VÀ HỌC TẬP</div><div style="text-align:center;margin:4pt 0 8pt;"><b>Lớp: ${esc(sc.className)}</b><br>Từ ngày: ${esc(fmtDateVN(sc.fromDate))} đến ngày ${esc(fmtDateVN(sc.toDate))}${d.subHeadingHTML}</div><table class="a4"><thead><tr><th style="width:15%;">Thứ, ngày</th><th style="width:8%;">Buổi</th><th style="width:37%;">Tên bài giảng</th><th style="width:8%;">Số tiết</th><th style="width:32%;">Giảng viên</th></tr></thead><tbody>${d.rowsHTML}</tbody></table></body></html>`;
            const blob = new Blob(['\uFEFF' + wordHtml], { type: 'application/msword;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = `Lich_giang_${String(sc.className || 'lop').replace(/[^\w\d]+/g, '_')}_${formatDateLocalISO(new Date())}.doc`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        }

        // ---------------------------------------------------------------------
        // 3.8B. LỊCH TUẦN CẢ KHOA & LỊCH CÁ NHÂN
        // ---------------------------------------------------------------------
        function isSessionForCurrentUser(s, u) {
            if (!s || !u || s.isGuest) return false;
            const raw = String(s.lecturer || '').trim();
            if (!raw || /tự nghiên cứu|phòng qlđt|ban coi thi/i.test(raw)) return false;
            return isSameLecturerName(raw, u.name);
        }

        function ensureWeekViewMondayInitialized() {
            if (weekViewMondayISO) return weekViewMondayISO;
            const fromLbl = parseMondayFromWeekRangeLabel();
            if (fromLbl) { weekViewMondayISO = fromLbl; return weekViewMondayISO; }
            const active = getActiveSchedule();
            if (active && active.fromDate) { weekViewMondayISO = getMondayISO(active.fromDate); return weekViewMondayISO; }
            const st = getState();
            const firstSc = (st && Array.isArray(st.schedules) && st.schedules[0]) ? st.schedules[0] : null;
            weekViewMondayISO = (firstSc && firstSc.fromDate) ? getMondayISO(firstSc.fromDate) : getMondayISO(new Date());
            return weekViewMondayISO;
        }

        function collectUserSessionsSorted(u) {
            const st = getState(), campusF = (document.getElementById('sched-filter-campus') || {}).value || 'ALL', out = [];
            if (!st || !Array.isArray(st.schedules) || !u) return out;
            st.schedules.forEach(function (sc) {
                if (!sc || (campusF !== 'ALL' && sc.campus !== campusF)) return;
                (Array.isArray(sc.sessions) ? sc.sessions : []).forEach(function (s, idx) {
                    if (s && s.date && isSessionForCurrentUser(s, u)) out.push({ sc: sc, s: s, idx: idx });
                });
            });
            out.sort(function (a, b) { return a.s.date !== b.s.date ? a.s.date.localeCompare(b.s.date) : ((a.s.session === 'C' ? 1 : 0) - (b.s.session === 'C' ? 1 : 0)); });
            return out;
        }

        function ensureMyWeekMondayInitialized(u) {
            if (myWeekMondayISO) return myWeekMondayISO;
            const todayISO = formatDateLocalISO(new Date()), items = collectUserSessionsSorted(u);
            const upcoming = items.find(function (x) { return x.s.date >= todayISO; });
            myWeekMondayISO = upcoming ? getMondayISO(upcoming.s.date) : (items.length ? getMondayISO(items[items.length - 1].s.date) : ensureWeekViewMondayInitialized());
            return myWeekMondayISO;
        }

        function openScheduleFromWeekCard(schedId) { if (!schedId) return; if (typeof window.selectSchedule === 'function') window.selectSchedule(schedId); setSchedViewFromDropdown('list'); }

        function renderWeekMatrixExt() {
            const deskEl = document.getElementById('week-matrix-desktop'), mobEl = document.getElementById('week-agenda-mobile'), lblEl = document.getElementById('week-range-label');
            if (!deskEl && !mobEl) return;
            const st = getState(), schedules = (st && Array.isArray(st.schedules)) ? st.schedules : [];
            const statusF = (document.getElementById('sched-filter-status') || {}).value || 'ALL', campusF = (document.getElementById('sched-filter-campus') || {}).value || 'ALL', hpF = (document.getElementById('sched-filter-hp') || {}).value || 'ALL';
            const monISO = ensureWeekViewMondayInitialized(), sunISO = addDaysISO(monISO, 6), friISO = addDaysISO(monISO, 4);
            const entries = []; let hasSat = false, hasSun = false;
            schedules.forEach(function (sc) {
                if (!sc) return;
                const displayHp = getDisplayHpCode(sc);
                if (statusF !== 'ALL' && sc.status !== statusF) return;
                if (campusF !== 'ALL' && sc.campus !== campusF) return;
                if (hpF !== 'ALL' && sc.hp !== hpF && displayHp !== hpF) return;
                (Array.isArray(sc.sessions) ? sc.sessions : []).forEach(function (s, idx) {
                    if (!s || !s.date || s.date < monISO || s.date > sunISO) return;
                    if (s.date === addDaysISO(monISO, 5)) hasSat = true;
                    if (s.date === sunISO) hasSun = true;
                    entries.push({ sc: sc, s: s, idx: idx, displayHp: displayHp });
                });
            });
            const dayCount = hasSun ? 7 : (hasSat ? 6 : 5);
            const weekDays = Array.from({ length: dayCount }, function (_, i) { return addDaysISO(monISO, i); });
            if (lblEl) lblEl.textContent = `Tuần ${fmtDdMm(monISO)} – ${fmtDdMmYyyy(hasSun ? sunISO : (hasSat ? addDaysISO(monISO, 5) : friISO))}`;
            const renderSlot = function (item) {
                const sc = item.sc, s = item.s, idx = item.idx, displayHp = item.displayHp, hpMeta = getHpBadgeMeta(displayHp);
                const gvObj = !s.isGuest ? findCoreLecturerByName(s.lecturer) : null;
                const conflicts = checkConflictsExt(s.lecturer, s.date, s.session, sc.campus, sc.id, idx);
                return `<div class="week-slot-card ${hpMeta.slotCls}" onclick="openScheduleFromWeekCard('${esc(sc.id)}')"><div class="wk-card-top"><span class="wk-hp-pill" style="background:${hpMeta.bg}; color:${hpMeta.fg};">${esc(displayHp)}</span><span class="wk-meta-pill">${esc(shortCampusTag(sc.campus))}${s.hours ? ' • ' + s.hours + 't' : ''}</span></div><div class="wk-class-line">${esc(formatShortClassName(sc.className))}</div><div class="wk-lesson-line">${esc(formatShortLessonTitle(s.content, sc.sessions, idx))}</div><div class="wk-gv-line">${esc(gvObj ? formatFullLecturerName(gvObj) : (s.lecturer || '—'))}</div>${conflicts.length ? `<span class="conflict-pill lvl-${esc(conflicts[0].level)}" style="margin-top:3px; padding:2px 5px; font-size:10px;">${esc(conflicts[0].text)}</span>` : ''}</div>`;
            };
            if (deskEl) deskEl.innerHTML = `<table class="week-table"><thead><tr><th style="width:66px;">Buổi</th>${weekDays.map(function (d) { return `<th>${esc(fmtShortDayWord(d))}<br><span style="font-weight:600; font-size:11px; color:#64748B;">${esc(fmtDdMm(d))}</span></th>`; }).join('')}</tr></thead><tbody>${['S', 'C'].map(function (code) { return `<tr><th style="vertical-align:middle;">${code === 'S' ? 'Sáng' : 'Chiều'}</th>${weekDays.map(function (d) { const l = entries.filter(function (e) { return e.s.date === d && (e.s.session === 'C' ? 'C' : 'S') === code; }); return `<td>${l.length ? l.map(renderSlot).join('') : '<div style="color:#CBD5E1; text-align:center; padding:12px 0;">—</div>'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
            if (mobEl) mobEl.innerHTML = weekDays.map(function (d) {
                const sang = entries.filter(function (e) { return e.s.date === d && (e.s.session === 'C' ? 'C' : 'S') === 'S'; });
                const chieu = entries.filter(function (e) { return e.s.date === d && e.s.session === 'C'; });
                return `<div class="wk-day-card-mobile"><div class="wk-day-card-head"><span>${esc(fmtShortDayWord(d))} — ${esc(fmtDdMmYyyy(d))}</span><span class="badge ${sang.length + chieu.length ? 'badge-blue' : 'badge-gray'}">${sang.length + chieu.length} buổi</span></div><div class="wk-day-card-body">${sang.length ? `<div><div class="wk-sess-grp-label">☀ Sáng</div>${sang.map(renderSlot).join('')}</div>` : ''}${chieu.length ? `<div><div class="wk-sess-grp-label">🌤 Chiều</div>${chieu.map(renderSlot).join('')}</div>` : ''}${!(sang.length + chieu.length) ? '<div style="color:#94A3B8; text-align:center;">Không có buổi giảng</div>' : ''}</div></div>`;
            }).join('');
        }

        function shiftWeekExt(deltaDays) { weekViewMondayISO = addDaysISO(ensureWeekViewMondayInitialized(), Number(deltaDays) || 0); renderWeekMatrixExt(); }
        function jumpToActiveWeekExt() { const sc = getActiveSchedule(); weekViewMondayISO = (sc && sc.fromDate) ? getMondayISO(sc.fromDate) : getMondayISO(new Date()); renderWeekMatrixExt(); }

        function ensureMyScheduleWeekDOM() {
            const viewMy = document.getElementById('sched-view-my');
            const panel = viewMy ? viewMy.querySelector('.panel') : null;
            if (!panel) return null;
            const head = panel.querySelector('.panel-head');
            if (head && !document.getElementById('my-sched-mode-toggle')) {
                const actWrap = document.createElement('div');
                actWrap.className = 'toolbar'; actWrap.id = 'my-sched-mode-toggle';
                actWrap.innerHTML = `<button type="button" class="btn btn-sm btn-blue" id="btn-my-mode-week" onclick="setMySchedDisplayMode('week')">🗓️ Theo tuần</button><button type="button" class="btn btn-sm" id="btn-my-mode-list" onclick="setMySchedDisplayMode('list')">📋 Danh sách</button>`;
                const icsBtn = head.querySelector('button[onclick*="downloadAllICS"]');
                if (icsBtn) actWrap.appendChild(icsBtn);
                head.appendChild(actWrap);
            }
            if (!document.getElementById('my-week-subbar')) {
                const subbar = document.createElement('div');
                subbar.id = 'my-week-subbar'; subbar.className = 'my-week-subbar';
                subbar.innerHTML = `<div class="toolbar"><button type="button" class="btn btn-sm" onclick="shiftMyWeek(-7)">◀ Tuần trước</button><strong id="my-week-range-label" style="font-size:13px;">Tuần ...</strong><button type="button" class="btn btn-sm" onclick="shiftMyWeek(7)">Tuần sau ▶</button><button type="button" class="btn btn-sm btn-blue" onclick="jumpToNearestMyWeek()">Về tuần có lịch</button></div>`;
                panel.insertBefore(subbar, panel.querySelector('.table-wrap') || null);
            }
            if (!document.getElementById('my-week-body')) {
                const weekBody = document.createElement('div');
                weekBody.id = 'my-week-body'; weekBody.className = 'panel-body';
                weekBody.innerHTML = `<div id="my-week-empty-banner"></div><div class="table-wrap week-matrix-desktop" id="my-week-matrix-desktop"></div><div class="week-agenda-mobile" id="my-week-agenda-mobile"></div>`;
                panel.insertBefore(weekBody, panel.querySelector('.table-wrap') || null);
            }
            return panel;
        }

        function buildGoogleCalUrl(sc, s, idx) {
            const m = String(s.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!m) return '#';
            const ymd = m[1] + m[2] + m[3];
            return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(formatShortClassName(sc.className) + ' (' + getDisplayHpCode(sc) + ') - ' + formatFullLessonTitle(s.content, sc.sessions, idx))}&dates=${ymd}T${s.session === 'C' ? '133000' : '073000'}/${ymd}T${s.session === 'C' ? '170000' : '110000'}&ctz=Asia/Ho_Chi_Minh&location=${encodeURIComponent((sc.room ? sc.room + ', ' : '') + campusLabel(sc.campus))}`;
        }

        function exportSingleSessionICS(schedId, sIdx) {
            const st = getState();
            const sc = (st && Array.isArray(st.schedules)) ? st.schedules.find(function (x) { return x.id === schedId; }) : null;
            const s = sc && Array.isArray(sc.sessions) ? sc.sessions[Number(sIdx)] : null;
            if (!sc || !s || !s.date) return;
            const m = String(s.date).match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!m) return;
            const ymd = m[1] + m[2] + m[3];
            const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${sc.id}_${sIdx}@khoaxdd`, `DTSTART:${ymd}T${s.session === 'C' ? '063000Z' : '003000Z'}`, `DTEND:${ymd}T${s.session === 'C' ? '100000Z' : '040000Z'}`, `SUMMARY:${formatShortClassName(sc.className)} - ${formatFullLessonTitle(s.content, sc.sessions, Number(sIdx))}`, `LOCATION:${campusLabel(sc.campus)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
            const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = `Lich_${s.date}_${s.session}.ics`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
        }

        function setMySchedDisplayMode(mode) { mySchedDisplayMode = mode === 'list' ? 'list' : 'week'; renderMyScheduleWeekExt(); }
        function shiftMyWeek(deltaDays) { myWeekMondayISO = addDaysISO(ensureMyWeekMondayInitialized(getCurrentUser()), Number(deltaDays) || 0); renderMyScheduleWeekExt(); }
        function jumpToNearestMyWeek() { myWeekMondayISO = ''; ensureMyWeekMondayInitialized(getCurrentUser()); renderMyScheduleWeekExt(); }

        function renderMyScheduleWeekExt() {
            const panel = ensureMyScheduleWeekDOM();
            if (!panel) return;
            const u = getCurrentUser();
            const titleEl = document.getElementById('my-sched-title');
            if (titleEl && u) titleEl.textContent = `👤 Lịch cá nhân — ${formatFullLecturerName(u)}`;
            const btnW = document.getElementById('btn-my-mode-week'), btnL = document.getElementById('btn-my-mode-list');
            if (btnW) btnW.className = mySchedDisplayMode === 'week' ? 'btn btn-sm btn-blue' : 'btn btn-sm';
            if (btnL) btnL.className = mySchedDisplayMode === 'list' ? 'btn btn-sm btn-blue' : 'btn btn-sm';
            const subbar = document.getElementById('my-week-subbar'), weekBody = document.getElementById('my-week-body'), tblWrap = panel.querySelector(':scope > .table-wrap');
            const allItems = collectUserSessionsSorted(u);
            if (mySchedDisplayMode === 'list') {
                if (subbar) subbar.style.display = 'none';
                if (weekBody) weekBody.style.display = 'none';
                if (tblWrap) tblWrap.style.display = 'block';
                const tbody = document.getElementById('my-sched-body');
                if (tbody) tbody.innerHTML = allItems.length ? allItems.map(function (x) {
                    const displayHp = getDisplayHpCode(x.sc), hpMeta = getHpBadgeMeta(displayHp);
                    return `<tr><td style="white-space:nowrap;"><strong>${esc(fmtShortDayWord(x.s.date))} ${esc(fmtDdMmYyyy(x.s.date))}</strong><br><span class="badge badge-blue">${x.s.session === 'C' ? 'Chiều' : 'Sáng'} (${x.s.hours || 0}t)</span></td><td><strong>${esc(formatShortClassName(x.sc.className))}</strong><br><span class="wk-hp-pill" style="background:${hpMeta.bg}; color:${hpMeta.fg};">${esc(displayHp)}</span></td><td><strong>${esc(formatFullLessonTitle(x.s.content, x.sc.sessions, x.idx))}</strong></td><td>${esc(shortCampusTag(x.sc.campus))}<br><span class="badge ${x.sc.status === 'Đã duyệt' ? 'badge-green' : 'badge-amber'}">${esc(x.sc.status)}</span></td><td>—</td><td style="text-align:right;"><a href="${esc(buildGoogleCalUrl(x.sc, x.s, x.idx))}" target="_blank" class="wk-mini-btn">GCal</a> <button type="button" class="wk-mini-btn" onclick="exportSingleSessionICS('${esc(x.sc.id)}', ${x.idx})">.ics</button></td></tr>`;
                }).join('') : `<tr><td colspan="6" style="text-align:center; padding:18px; color:#64748B;">Chưa có buổi giảng nào.</td></tr>`;
                return;
            }
            if (subbar) subbar.style.display = 'flex';
            if (weekBody) weekBody.style.display = 'block';
            if (tblWrap) tblWrap.style.display = 'none';
            const monISO = ensureMyWeekMondayInitialized(u), sunISO = addDaysISO(monISO, 6), friISO = addDaysISO(monISO, 4);
            const entries = allItems.filter(function (x) { return x.s.date >= monISO && x.s.date <= sunISO; });
            const hasSat = entries.some(function (x) { return x.s.date === addDaysISO(monISO, 5); }), hasSun = entries.some(function (x) { return x.s.date === sunISO; });
            const weekDays = Array.from({ length: hasSun ? 7 : (hasSat ? 6 : 5) }, function (_, i) { return addDaysISO(monISO, i); });
            const lblEl = document.getElementById('my-week-range-label');
            if (lblEl) lblEl.textContent = `Tuần ${fmtDdMm(monISO)} – ${fmtDdMmYyyy(hasSun ? sunISO : (hasSat ? addDaysISO(monISO, 5) : friISO))}`;
            const emptyBanner = document.getElementById('my-week-empty-banner');
            if (emptyBanner) emptyBanner.innerHTML = entries.length ? `<div style="font-size:12px; color:#475569; margin-bottom:8px;">Tuần này bạn có <strong style="color:var(--red);">${entries.length} buổi giảng</strong>.</div>` : `<div class="my-week-empty-note">Tuần này chưa có buổi giảng (tổng ${allItems.length} buổi ở tuần khác).</div>`;
            const renderCard = function (x) {
                const hpMeta = getHpBadgeMeta(getDisplayHpCode(x.sc));
                return `<div class="week-slot-card ${hpMeta.slotCls}" onclick="openScheduleFromWeekCard('${esc(x.sc.id)}')"><div class="wk-card-top"><span class="wk-hp-pill" style="background:${hpMeta.bg}; color:${hpMeta.fg};">${esc(getDisplayHpCode(x.sc))}</span><span class="badge ${x.sc.status === 'Đã duyệt' ? 'badge-green' : 'badge-amber'}" style="font-size:9.5px;">${esc(x.sc.status)}</span></div><div class="wk-class-line">${esc(formatShortClassName(x.sc.className))}</div><div class="wk-lesson-full">${esc(formatFullLessonTitle(x.s.content, x.sc.sessions, x.idx))}</div><div class="wk-gv-line">📍 ${esc(shortCampusTag(x.sc.campus))}${x.s.hours ? ' • ' + x.s.hours + ' tiết' : ''}</div><div class="wk-actions-row" onclick="event.stopPropagation()"><a href="${esc(buildGoogleCalUrl(x.sc, x.s, x.idx))}" target="_blank" class="wk-mini-btn">GCal</a><button type="button" class="wk-mini-btn" onclick="exportSingleSessionICS('${esc(x.sc.id)}', ${x.idx})">.ics</button></div></div>`;
            };
            const deskEl = document.getElementById('my-week-matrix-desktop'), mobEl = document.getElementById('my-week-agenda-mobile');
            if (deskEl) deskEl.innerHTML = `<table class="week-table"><thead><tr><th style="width:66px;">Buổi</th>${weekDays.map(function (d) { return `<th>${esc(fmtShortDayWord(d))}<br>${esc(fmtDdMm(d))}</th>`; }).join('')}</tr></thead><tbody>${['S', 'C'].map(function (code) { return `<tr><th>${code === 'S' ? 'Sáng' : 'Chiều'}</th>${weekDays.map(function (d) { const l = entries.filter(function (e) { return e.s.date === d && (e.s.session === 'C' ? 'C' : 'S') === code; }); return `<td>${l.length ? l.map(renderCard).join('') : '—'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
            if (mobEl) mobEl.innerHTML = weekDays.map(function (d) {
                const sang = entries.filter(function (e) { return e.s.date === d && (e.s.session === 'C' ? 'C' : 'S') === 'S'; });
                const chieu = entries.filter(function (e) { return e.s.date === d && e.s.session === 'C'; });
                return `<div class="wk-day-card-mobile"><div class="wk-day-card-head"><span>${esc(fmtShortDayWord(d))} — ${esc(fmtDdMmYyyy(d))}</span><span class="badge badge-blue">${sang.length + chieu.length} buổi</span></div><div class="wk-day-card-body">${sang.map(renderCard).join('')}${chieu.map(renderCard).join('')}${!(sang.length + chieu.length) ? 'Không có buổi giảng' : ''}</div></div>`;
            }).join('');
        }

        // ---------------------------------------------------------------------
        // 3.9. HOOK & XUẤT HÀM LÊN window
        // ---------------------------------------------------------------------
        function installCore13Wrappers() {
            if (typeof APP.hook === 'function') {
                APP.hook({
                    findLecturerByName: findLecturerExt,
                    renderActiveScheduleEditor: renderActiveScheduleEditorExt,
                    renderScheduleA4: renderScheduleA4Ext,
                    openAddSessionModal: openAddSessionModalExt,
                    saveAddSession: saveAddSessionExt,
                    openMetaModal: openMetaModalExt,
                    saveMetaModal: saveMetaModalExt,
                    openNewScheduleModal: openNewScheduleModalExt,
                    createNewSchedule: createNewScheduleExt
                });
            }

            function wrapWithCore13(fnName, afterFn) {
                const orig = window[fnName];
                if (typeof orig !== 'function' || orig.__wrappedCore13) return;
                const wrapped = function () {
                    const res = orig.apply(this, arguments);
                    try { afterFn(); } catch (err) { console.warn(`[addon-lichgiang.js] Lỗi hook ${fnName}:`, err); }
                    return res;
                };
                wrapped.__wrappedCore13 = true;
                window[fnName] = wrapped;
            }

            wrapWithCore13('switchTab', function () {
                trimSelectToCore13('log-filter-gv', true); trimSelectToCore13('lec-filter-gv', false); trimSelectToCore13('tech-target-gv', false);
                postPatchCore13TextAndTitles();
                setTimeout(function () { observeA4OuterResizes(); applySplitLayout(); fitA4PreviewExt(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); }, 40);
            });
            wrapWithCore13('renderFormPreview', function () { postPatchCore13TextAndTitles(); requestAnimationFrame(fitA4PreviewExt); });
            wrapWithCore13('selectForm', function () { postPatchCore13TextAndTitles(); requestAnimationFrame(fitA4PreviewExt); });
            wrapWithCore13('renderAll', function () { postPatchCore13TextAndTitles(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); });
            wrapWithCore13('renderScheduleList', function () { patchScheduleCardsBadges(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); });
            wrapWithCore13('renderSchedule', function () { ensureScheduleEditorDOM(); patchScheduleCardsBadges(); applySplitLayout(); observeA4OuterResizes(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); setTimeout(fitA4PreviewExt, 35); });
            wrapWithCore13('setSchedView', function () { patchScheduleCardsBadges(); patchScheduleStaticLabelsExt(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); setTimeout(function () { applySplitLayout(); fitA4PreviewExt(); }, 40); });
            wrapWithCore13('selectSchedule', function () { selectedSessionIdxs.clear(); patchScheduleCardsBadges(); setTimeout(function () { applySplitLayout(); fitA4PreviewExt(); }, 40); });
            wrapWithCore13('setScheduleStatus', function () { postPatchCore13TextAndTitles(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); });
            wrapWithCore13('submitPhoneLogin', function () { myWeekMondayISO = ''; postPatchCore13TextAndTitles(); renderMyScheduleWeekExt(); });
            wrapWithCore13('authDoLogin', function () { myWeekMondayISO = ''; postPatchCore13TextAndTitles(); renderMyScheduleWeekExt(); });
            wrapWithCore13('techImpersonateUser', function () { myWeekMondayISO = ''; postPatchCore13TextAndTitles(); renderMyScheduleWeekExt(); });
            wrapWithCore13('toggleTechSupportMode', postPatchCore13TextAndTitles);

            window.shiftWeek = shiftWeekExt;
            window.jumpToActiveWeek = jumpToActiveWeekExt;
            ['sched-filter-status', 'sched-filter-campus', 'sched-filter-hp'].forEach(function (id) {
                const el = document.getElementById(id);
                if (el && !el.__v62FilterBound) {
                    el.__v62FilterBound = true;
                    el.addEventListener('change', function () { setTimeout(function () { patchScheduleCardsBadges(); renderWeekMatrixExt(); renderMyScheduleWeekExt(); }, 15); });
                }
            });

            const origHandleSign = window.handleSignAction;
            if (typeof origHandleSign === 'function' && !origHandleSign.__wrappedSignV6) {
                const wrappedSign = function () {
                    const scBefore = getActiveSchedule(), prevStatus = scBefore ? scBefore.status : '';
                    const res = origHandleSign.apply(this, arguments);
                    const scAfter = getActiveSchedule();
                    if (scAfter && scAfter.status !== prevStatus) { stampScheduleWorkflowDate(scAfter, scAfter.status); saveState(); renderScheduleA4Ext(); }
                    return res;
                };
                wrappedSign.__wrappedSignV6 = true;
                window.handleSignAction = wrappedSign;
            }
            const origSetStatus = window.setScheduleStatus;
            if (typeof origSetStatus === 'function' && !origSetStatus.__wrappedStatusV6) {
                const wrappedStatus = function (newStatus) {
                    const sc = getActiveSchedule();
                    if (sc) stampScheduleWorkflowDate(sc, newStatus);
                    const res = origSetStatus.apply(this, arguments);
                    renderScheduleA4Ext();
                    return res;
                };
                wrappedStatus.__wrappedStatusV6 = true;
                window.setScheduleStatus = wrappedStatus;
            }

            window.exportScheduleWord = exportScheduleWordExt;
            window.setA4Mode = setA4ModeExt;
            window.fitA4Preview = fitA4PreviewExt;

            const origMobileSched = window.setMobileSchedView;
            if (typeof origMobileSched === 'function' && !origMobileSched.__wrappedMobileA4V6) {
                const wrappedMobile = function () {
                    const res = origMobileSched.apply(this, arguments);
                    setTimeout(fitA4PreviewExt, 30); setTimeout(fitA4PreviewExt, 180);
                    return res;
                };
                wrappedMobile.__wrappedMobileA4V6 = true;
                window.setMobileSchedView = wrappedMobile;
            }

            const userBtn = document.getElementById('header-user-btn');
            if (userBtn && typeof MutationObserver !== 'undefined') {
                const obsUser = new MutationObserver(function () {
                    myWeekMondayISO = ''; updateExtPdfButtonVisibility(); patchScheduleStaticLabelsExt();
                    const viewMy = document.getElementById('sched-view-my');
                    if (viewMy && viewMy.style.display !== 'none') renderMyScheduleWeekExt();
                });
                obsUser.observe(userBtn, { childList: true, characterData: true, subtree: true });
            }

            window.addEventListener('resize', function () { applySplitLayout(); fitA4PreviewExt(); });
            window.addEventListener('orientationchange', function () { setTimeout(function () { applySplitLayout(); fitA4PreviewExt(); }, 140); });
        }

        Object.assign(window, {
            lgGetVersion: function () { return VERSION_TAG; },
            setMoveOptions: setMoveOptions,
            toggleSelectSession: toggleSelectSession,
            selectLessonCluster: selectLessonCluster,
            toggleSelectAllSessions: toggleSelectAllSessions,
            clearSessionSelection: clearSessionSelection,
            moveSelectedSessions: moveSelectedSessions,
            moveSingleSessionExt: moveSingleSessionExt,
            enableRowDrag: enableRowDrag,
            disableRowDrag: disableRowDrag,
            onSessionDragStart: onSessionDragStart,
            onSessionDragOver: onSessionDragOver,
            onSessionDragLeave: onSessionDragLeave,
            onSessionDrop: onSessionDrop,
            onSessionDragEnd: onSessionDragEnd,
            onSessionLecturerChange: onSessionLecturerChange,
            openGuestLecturerModal: openGuestLecturerModal,
            fillGuestForm: fillGuestForm,
            removeGuestFromDirectory: removeGuestFromDirectory,
            saveGuestLecturer: saveGuestLecturer,
            openBulkLecturerModal: openBulkLecturerModal,
            applyBulkLecturer: applyBulkLecturer,
            updateSessionHoursInline: updateSessionHoursInline,
            renderActiveScheduleEditorExt: renderActiveScheduleEditorExt,
            openInvitedDirectoryModal: openInvitedDirectoryModal,
            updateInvitedField: updateInvitedField,
            addInvitedDirectoryItem: addInvitedDirectoryItem,
            deleteInvitedDirectoryItem: deleteInvitedDirectoryItem,
            parseAndImportInvitedPhones: parseAndImportInvitedPhones,
            openExternalPdfModal: openExternalPdfModal,
            switchExtImportMode: switchExtImportMode,
            handleExtPdfUpload: handleExtPdfUpload,
            addExtClusterToStaging: addExtClusterToStaging,
            parseExtPastedLines: parseExtPastedLines,
            applyExtCoreFilter: applyExtCoreFilter,
            addBlankExtRow: addBlankExtRow,
            clearExtStaging: clearExtStaging,
            updateExtStagingField: updateExtStagingField,
            removeExtStagingRow: removeExtStagingRow,
            saveExternalSchedule: saveExternalSchedule,
            setSchedViewFromDropdown: setSchedViewFromDropdown,
            setSplitRatioPreset: setSplitRatioPreset,
            fitA4PreviewExt: fitA4PreviewExt,
            setA4ModeExt: setA4ModeExt,
            renderWeekMatrixExt: renderWeekMatrixExt,
            renderMyScheduleWeekExt: renderMyScheduleWeekExt,
            shiftWeekExt: shiftWeekExt,
            jumpToActiveWeekExt: jumpToActiveWeekExt,
            shiftMyWeek: shiftMyWeek,
            jumpToNearestMyWeek: jumpToNearestMyWeek,
            setMySchedDisplayMode: setMySchedDisplayMode,
            exportSingleSessionICS: exportSingleSessionICS,
            openScheduleFromWeekCard: openScheduleFromWeekCard
        });

        installCore13Wrappers();
        ensureScheduleEditorDOM();
        applySplitLayout();
        observeA4OuterResizes();
        setTimeout(fitA4PreviewExt, 80);

        try {
            if (getState()) {
                syncCore13AllViews();
                renderWeekMatrixExt();
                renderMyScheduleWeekExt();
            }
        } catch (err) {
            console.warn('[addon-lichgiang.js] Lỗi đồng bộ lần đầu:', err);
        }

        console.info(`[addon-lichgiang.js] v${VERSION_TAG} FULL (Đã vá landscape A4, window.* sync, NFC/bỏ dấu & chống trùng PDF) đã kích hoạt.`);
    }

    try {
        if (document.readyState === 'complete') setTimeout(initCore13Addon, 20);
        else window.addEventListener('load', function () { setTimeout(initCore13Addon, 30); });
    } catch (err) {
        console.error('[addon-lichgiang.js] Lỗi khởi tạo:', err);
    }
})();
