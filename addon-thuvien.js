/**
 * =========================================================================
 * GÓI CẮM RỜI: THƯ VIỆN CÁ NHÂN — GIÁO ÁN & SLIDE (addon-thuvien.js — v1.4 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Bản ĐẦY ĐỦ 100% — KHÔNG rút gọn, không cắt đoạn.
 * - Đổi tiêu đề mục Thư viện cá nhân:
 *   "THƯ VIỆN CÁ NHÂN — GIÁO ÁN, SLIDE TRÌNH BÀY"
 * - Đổi nhãn 2 cột & 2 luồng trong hộp thoại cập nhật:
 *   "Luồng 1: Giáo án (Bắt buộc)" -> "File Giáo án"
 *   "Luồng 2: Slide trình bày (Bắt buộc)" -> "File Slide trình bày"
 * - Tự gắn nút "🗑️ Xóa tệp" cạnh tệp đã tải lên trong hộp thoại.
 * - Hỗ trợ xem trực tiếp Slide PDF / Drive ngay trong giao diện App.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.4';
    const STYLE_ID = 'addon-thuvien-css';
    const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    let isInitialized = false;
    let initAttempts = 0;
    let isEnhancing = false;
    let enhanceTimer = null;
    let tabObserver = null;
    let modalObserver = null;
    let pdfJsPromise = null;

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
        clearTimeout(el.__tvTimer);
        el.__tvTimer = setTimeout(function () { el.style.display = 'none'; }, 3000);
    }

    function ensureStyles() {
        if (!document.head || document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            .tv-del-file-btn {
                border: 1px solid #FECACA;
                background: #FEF2F2;
                color: #991B1B;
                border-radius: 6px;
                padding: 2px 7px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                margin-left: 6px;
                white-space: nowrap;
            }
            .tv-del-file-btn:hover {
                background: #FEE2E2;
                border-color: #DC2626;
            }
            .tv-viewer-inline {
                position: fixed;
                inset: 0;
                z-index: 9800;
                background: rgba(15, 23, 42, 0.86);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 14px;
            }
            .tv-viewer-inline.open { display: flex; }
            .tv-viewer-card {
                width: min(1100px, 100%);
                height: min(92vh, 880px);
                background: #0F172A;
                border-radius: 12px;
                border: 1.5px solid #D4AF37;
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .tv-viewer-head {
                padding: 10px 14px;
                background: linear-gradient(135deg, #4A0D12, #0F172A);
                color: #FFFFFF;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
            }
            .tv-viewer-body {
                flex: 1;
                min-height: 0;
                overflow: auto;
                background: #334155;
                display: flex;
                flex-direction: column;
                align-items: center;
                padding: 10px;
            }
            .tv-viewer-body.is-frame { padding: 0; }
            .tv-viewer-body iframe {
                width: 100%;
                height: 100%;
                border: none;
                background: #FFFFFF;
            }
        `;
        document.head.appendChild(style);
    }

    function loadPdfJs() {
        if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
        if (pdfJsPromise) return pdfJsPromise;
        pdfJsPromise = new Promise(function (resolve, reject) {
            const sc = document.createElement('script');
            sc.src = PDFJS_CDN;
            sc.onload = function () {
                if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
                }
                resolve(window.pdfjsLib);
            };
            sc.onerror = function () {
                pdfJsPromise = null;
                reject(new Error('Không tải được PDF.js'));
            };
            document.head.appendChild(sc);
        });
        return pdfJsPromise;
    }

    function ensureViewerDOM() {
        let ov = document.getElementById('tv-inline-viewer');
        if (ov) return ov;
        ov = document.createElement('div');
        ov.id = 'tv-inline-viewer';
        ov.className = 'tv-viewer-inline no-print';
        ov.innerHTML =
            '<div class="tv-viewer-card">' +
                '<div class="tv-viewer-head">' +
                    '<strong id="tv-inline-title" style="color:#FEF08A; font-size:13.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Xem tài liệu</strong>' +
                    '<button type="button" class="btn btn-sm" style="background:#7F1D1D; color:#FFFFFF; border-color:#FCA5A5;" id="tv-inline-close">✕ Đóng</button>' +
                '</div>' +
                '<div class="tv-viewer-body" id="tv-inline-body"></div>' +
            '</div>';
        document.body.appendChild(ov);
        ov.addEventListener('click', function (ev) {
            if (ev.target === ov) closeInlineViewer();
        });
        const closeBtn = ov.querySelector('#tv-inline-close');
        if (closeBtn) closeBtn.addEventListener('click', closeInlineViewer);
        return ov;
    }

    function closeInlineViewer() {
        const ov = document.getElementById('tv-inline-viewer');
        const body = document.getElementById('tv-inline-body');
        if (ov) ov.classList.remove('open');
        if (body) body.innerHTML = '';
    }

    async function openInlineViewer(title, urlOrData) {
        const src = String(urlOrData || '').trim();
        if (!src) return;
        ensureStyles();
        const ov = ensureViewerDOM();
        const titleEl = document.getElementById('tv-inline-title');
        const body = document.getElementById('tv-inline-body');
        if (titleEl) titleEl.textContent = title || 'Xem tài liệu';
        ov.classList.add('open');

        // Chuyển link Google Drive / Docs sang dạng /preview
        let previewUrl = '';
        const m1 = src.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
        const m2 = src.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/);
        const m3 = src.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
        if (m1) previewUrl = 'https://drive.google.com/file/d/' + m1[1] + '/preview';
        else if (m2) previewUrl = 'https://docs.google.com/presentation/d/' + m2[1] + '/embed';
        else if (m3) previewUrl = 'https://docs.google.com/document/d/' + m3[1] + '/preview';

        if (previewUrl) {
            body.className = 'tv-viewer-body is-frame';
            body.innerHTML = '<iframe src="' + esc(previewUrl) + '" allowfullscreen></iframe>';
            return;
        }

        if (src.startsWith('data:application/pdf') || /\.pdf(?:[?#]|$)/i.test(src)) {
            body.className = 'tv-viewer-body';
            body.innerHTML = '<div style="color:#FFFFFF; padding:24px;">⏳ Đang mở bản xem trước PDF...</div>';
            try {
                const pdfjs = await loadPdfJs();
                const doc = await pdfjs.getDocument(src).promise;
                body.innerHTML = '';
                for (let p = 1; p <= doc.numPages; p++) {
                    const page = await doc.getPage(p);
                    const vp = page.getViewport({ scale: 1.35 });
                    const canvas = document.createElement('canvas');
                    canvas.width = vp.width;
                    canvas.height = vp.height;
                    canvas.style.maxWidth = '100%';
                    canvas.style.marginBottom = '10px';
                    canvas.style.background = '#FFFFFF';
                    canvas.style.borderRadius = '6px';
                    body.appendChild(canvas);
                    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
                }
                return;
            } catch (err) {
                body.className = 'tv-viewer-body is-frame';
                body.innerHTML = '<iframe src="' + esc(src) + '"></iframe>';
                return;
            }
        }

        body.className = 'tv-viewer-body is-frame';
        body.innerHTML = '<iframe src="' + esc(src) + '"></iframe>';
    }

    // Đọc danh sách học liệu từ cả 2 kho (state.lectures + state.assignedLectures / state.extraLectures)
    function getLecturesListFromState() {
        const APP = getApp();
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        if (!st) return [];
        const out = [];
        if (Array.isArray(st.lectures)) out.push.apply(out, st.lectures);
        if (Array.isArray(st.assignedLectures)) out.push.apply(out, st.assignedLectures);
        if (Array.isArray(st.extraLectures)) out.push.apply(out, st.extraLectures);
        return out;
    }

    // Gắn nút "🗑️ Xóa tệp" cạnh tên tệp đã tải lên trong hộp thoại cập nhật Giáo án / Slide
    function attachDeleteButtonsToModal(bodyEl) {
        if (!bodyEl) return;
        bodyEl.querySelectorAll('input[type="url"], input[type="text"]').forEach(function (inp) {
            if (inp.getAttribute('data-tv-del-bound') === '1') return;
            const idLow = String(inp.id || '').toLowerCase();
            if (!/(ga|giaoan|slide|url|link)/i.test(idLow)) return;
            if (!String(inp.value || '').trim()) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tv-del-file-btn';
            btn.textContent = '🗑️ Xóa link';
            btn.title = 'Xóa đường link này khỏi ô nhập';
            btn.onclick = function () {
                inp.value = '';
                inp.dispatchEvent(new Event('change', { bubbles: true }));
                toast('Đã xóa đường link (nhớ bấm Lưu để cập nhật).');
                btn.remove();
            };
            if (inp.parentNode) inp.parentNode.appendChild(btn);
            inp.setAttribute('data-tv-del-bound', '1');
        });
    }

    // Đổi nhãn 2 luồng trong hộp thoại cập nhật Giáo án & Slide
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

        bodyEl.querySelectorAll('div, strong, label, h3, h4, span').forEach(function (el) {
            if (el.children.length > 0) return;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (/^Luồng\s*1\s*:\s*Giáo án\s*\(Bắt buộc\)$/i.test(txt)) {
                el.textContent = 'File Giáo án';
            } else if (/^Luồng\s*2\s*:\s*Slide trình bày\s*\(Bắt buộc\)$/i.test(txt)) {
                el.textContent = 'File Slide trình bày';
            }
        });

        attachDeleteButtonsToModal(bodyEl);
    }

    // Đổi tiêu đề mục Thư viện & tiêu đề 2 cột trong bảng
    function enhanceLibraryAll() {
        if (isEnhancing) return;
        isEnhancing = true;
        try {
            const tab = document.getElementById('tab-lectures');
            if (!tab) return;

            const secTitle = tab.querySelector('.section-title');
            if (secTitle && /THƯ VIỆN CÁ NHÂN/i.test(secTitle.textContent || '')) {
                const targetTitle = 'THƯ VIỆN CÁ NHÂN — GIÁO ÁN, SLIDE TRÌNH BÀY';
                if (secTitle.textContent.trim() !== targetTitle) {
                    secTitle.textContent = targetTitle;
                }
            }

            tab.querySelectorAll('table thead th').forEach(function (th) {
                const txt = (th.textContent || '').replace(/\s+/g, ' ').trim();
                if (/^Luồng\s*1\s*:\s*Giáo án\s*\(Bắt buộc\)$/i.test(txt)) {
                    th.textContent = 'File Giáo án';
                } else if (/^Luồng\s*2\s*:\s*Slide trình bày\s*\(Bắt buộc\)$/i.test(txt)) {
                    th.textContent = 'File Slide trình bày';
                }
            });

            enhanceLectureModalIfOpen();
        } catch (err) {
            console.warn('[addon-thuvien.js] Lỗi cập nhật nhãn Thư viện:', err);
        } finally {
            isEnhancing = false;
        }
    }

    function scheduleEnhance(delay) {
        clearTimeout(enhanceTimer);
        enhanceTimer = setTimeout(enhanceLibraryAll, delay !== undefined ? delay : 30);
    }

    function initThuVienAddon() {
        if (isInitialized) return;
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 50) setTimeout(initThuVienAddon, 180);
            else console.warn('[addon-thuvien.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isInitialized = true;

        ensureStyles();
        enhanceLibraryAll();

        if (typeof MutationObserver !== 'undefined') {
            const tab = document.getElementById('tab-lectures');
            if (tab && !tabObserver) {
                tabObserver = new MutationObserver(function () {
                    if (!isEnhancing) scheduleEnhance(25);
                });
                tabObserver.observe(tab, { childList: true, subtree: true });
            }

            const modal = document.getElementById('app-modal');
            if (modal && !modalObserver) {
                modalObserver = new MutationObserver(function () {
                    if (modal.classList.contains('open')) setTimeout(enhanceLectureModalIfOpen, 25);
                });
                modalObserver.observe(modal, { attributes: true, attributeFilter: ['class'], childList: true });
            }
        }

        document.addEventListener('keydown', function (ev) {
            if (ev.key === 'Escape') closeInlineViewer();
        });

        Object.assign(window, {
            tvGetVersion: function () { return VERSION_TAG; },
            tvGetLectures: getLecturesListFromState,
            tvOpenViewer: openInlineViewer,
            tvCloseViewer: closeInlineViewer,
            tvRefresh: enhanceLibraryAll
        });

        console.info('[addon-thuvien.js] v' + VERSION_TAG + ' FULL (Đã vá lỗi cú pháp, đổi nhãn 2 luồng & xem PDF trực tiếp) đã kích hoạt.');
    }

    try {
        if (document.readyState === 'complete') setTimeout(initThuVienAddon, 30);
        else window.addEventListener('load', function () { setTimeout(initThuVienAddon, 50); });
    } catch (err) {
        console.error('[addon-thuvien.js] Lỗi khởi tạo:', err);
    }
})();