// ... existing code ...
(function () {
    'use strict';

    const VERSION_TAG = '1.3';
    const STYLE_ID = 'addon-thuvien-css';
// ... existing code ...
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

        // Đổi nhãn 2 luồng trong hộp thoại cho gọn (chịu được khoảng trắng thừa / xuống dòng)
        bodyEl.querySelectorAll('div, strong, label, h3, h4, span').forEach(function (el) {
            if (el.children.length > 0) return;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (/^Luồng\s*1\s*:\s*Giáo án\s*\(Bắt buộc\)$/i.test(txt)) {
                el.textContent = 'File Giáo án';
            } else if (/^Luồng\s*2\s*:\s*Slide trình bày\s*\(Bắt buộc\)$/i.test(txt)) {
                el.textContent = 'File Slide trình bày';
            }
        });

        // Tự gắn nút "🗑️ Xóa tệp" cạnh tên tệp đã tải lên (cả Giáo án & Slide)
        attachDeleteButtonsToModal(bodyEl);
// ... existing code ...
        // Hỗ trợ phím tắt Esc đóng trình xem PDF & phím mũi tên lật trang Slide
// ... existing code ...
    function enhanceLibraryAll() {
        if (isEnhancing) return;
        isEnhancing = true;
        try {
            const tab = document.getElementById('tab-lectures');
            if (!tab) return;

            // 1. Đổi tiêu đề chính của mục Thư viện cá nhân
            const secTitle = tab.querySelector('.section-title');
            if (secTitle && /THƯ VIỆN CÁ NHÂN/i.test(secTitle.textContent || '')) {
                const targetTitle = 'THƯ VIỆN CÁ NHÂN — GIÁO ÁN, SLIDE TRÌNH BÀY';
                if (secTitle.textContent.trim() !== targetTitle) {
                    secTitle.textContent = targetTitle;
                }
            }

            // 2. Đổi tiêu đề cột "Luồng 1" & "Luồng 2" trong bảng Thư viện
            tab.querySelectorAll('table thead th').forEach(function (th) {
                const txt = (th.textContent || '').replace(/\s+/g, ' ').trim();
                if (/^Luồng\s*1\s*:\s*Giáo án\s*\(Bắt buộc\)$/i.test(txt)) {
                    th.textContent = 'File Giáo án';
                } else if (/^Luồng\s*2\s*:\s*Slide trình bày\s*\(Bắt buộc\)$/i.test(txt)) {
                    th.textContent = 'File Slide trình bày';
                }
            });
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
// ... existing code ...