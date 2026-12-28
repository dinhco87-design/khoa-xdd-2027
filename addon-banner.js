/**
 * =========================================================================
 * GÓI MỞ RỘNG: TRANG BÌA BANNER 2027 — KHÔNG LOGO CỨNG (addon-banner.js v1.2)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai
 * =========================================================================
 * Ưu điểm:
 *  - KHÔNG cần tìm, xóa hay sửa đoạn CSS / HTML cũ trong index.html.
 *  - Tự động đè mọi kiểu Banner cũ (CSS gốc, CSS Banner cũ, CSS mobile v6.3).
 *  - Tự sắp xếp lại các nút sẵn có (giữ nguyên 100% ID, sự kiện & chức năng).
 *  - Bỏ hoàn toàn logo SVG cứng; khi chưa có ảnh logo, ô tự ẩn không chừa chỗ.
 *  - Hiển thị cân đối trên cả Laptop lẫn điện thoại (320px–430px).
 *  - (v1.1) Tự động đồng bộ Favicon trong suốt cho Tab Chrome/Edge/Firefox
 *    từ đúng logo đang hiển thị trên Banner (tự lọc viền trắng ngoài nếu có).
 *  - (v1.2) Sửa dứt điểm lỗi mất icon (hiện chữ G) trên Safari: không xóa
 *    thẻ icon tĩnh <link rel="icon"> và không thay bằng data:image/png trên
 *    Safari (giữ nguyên ảnh tĩnh logo.png từ <head> để Safari hiển thị ổn định).
 * =========================================================================
 */
(function () {
    'use strict';

    // Đã bật sẵn logo.png (đồng bộ cùng ?v=5 với phần <head> của index.html):
    const LOGO_URL = 'logo.png?v=5';

    const FONT_ID = 'addon-banner-font-barlow';
    const STYLE_ID = 'addon-banner-css';
    const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&display=swap';

    let logoObserver = null;
    let logoLoadFailed = false;
    let lastFaviconSrc = '';
    let lastFaviconDataUrl = '';

    // Nhận diện Safari (macOS & iOS) để không thay Favicon tĩnh bằng data:image/png
    function isSafariBrowser() {
        const ua = (navigator.userAgent || '').toLowerCase();
        return ua.indexOf('safari') !== -1 &&
            ua.indexOf('chrome') === -1 &&
            ua.indexOf('chromium') === -1 &&
            ua.indexOf('crios') === -1 &&
            ua.indexOf('edg') === -1 &&
            ua.indexOf('opr') === -1 &&
            ua.indexOf('fxios') === -1 &&
            ua.indexOf('firefox') === -1 &&
            ua.indexOf('android') === -1;
    }

    // 1. Nạp font chữ Barlow Condensed hỗ trợ đầy đủ dấu tiếng Việt
    function ensureFont() {
        if (!document.head || document.getElementById(FONT_ID)) return;
        const link = document.createElement('link');
        link.id = FONT_ID;
        link.rel = 'stylesheet';
        link.href = FONT_HREF;
        document.head.appendChild(link);
    }

    // 2. Nạp CSS độ ưu tiên cao (html body header.app-header) để tự thắng mọi CSS cũ
    function ensureStyles() {
        if (!document.head) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
        }

        style.textContent = `
            @keyframes hdrCloudSpin {
                to { transform: rotate(360deg); }
            }

            html body header.app-header {
                background-color: #2B0610 !important;
                background-image:
                    url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 380 130'%3E%3Cdefs%3E%3ClinearGradient id='g1' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%2338BDF8' stop-opacity='0.22'/%3E%3Cstop offset='100%25' stop-color='%230C4A6E' stop-opacity='0'/%3E%3C/linearGradient%3E%3ClinearGradient id='gGold' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23D97706' stop-opacity='0.78'/%3E%3Cstop offset='46%25' stop-color='%23FEF08A' stop-opacity='0.98'/%3E%3Cstop offset='100%25' stop-color='%23B45309' stop-opacity='0.14'/%3E%3C/linearGradient%3E%3ClinearGradient id='gRed' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23991B1B' stop-opacity='0.68'/%3E%3Cstop offset='100%25' stop-color='%23450A0A' stop-opacity='0'/%3E%3C/linearGradient%3E%3CradialGradient id='flareL' cx='50%25' cy='50%25' r='50%25'%3E%3Cstop offset='0%25' stop-color='%23FFF7D6' stop-opacity='0.95'/%3E%3Cstop offset='42%25' stop-color='%23F59E0B' stop-opacity='0.48'/%3E%3Cstop offset='100%25' stop-color='%23F59E0B' stop-opacity='0'/%3E%3C/radialGradient%3E%3C/defs%3E%3Cpolygon points='0,0 24,0 162,130 124,130' fill='url(%23g1)'/%3E%3Cpolygon points='0,46 106,130 80,130 0,68' fill='url(%23gRed)'/%3E%3Cpolygon points='0,16 130,130 122,130 0,22' fill='url(%23gGold)'/%3E%3Cellipse cx='44' cy='58' rx='28' ry='11' transform='rotate(41 44 58)' fill='url(%23flareL)'/%3E%3Cline x1='0' y1='76' x2='70' y2='130' stroke='%23FBBF24' stroke-width='1.3' stroke-opacity='0.65'/%3E%3Ccircle cx='14' cy='96' r='1.1' fill='%23FDE68A' fill-opacity='0.34'/%3E%3Ccircle cx='26' cy='106' r='1.1' fill='%23FDE68A' fill-opacity='0.30'/%3E%3Ccircle cx='38' cy='116' r='1.1' fill='%23FDE68A' fill-opacity='0.26'/%3E%3Ccircle cx='20' cy='114' r='1.0' fill='%23FDE68A' fill-opacity='0.22'/%3E%3Ccircle cx='48' cy='120' r='1.0' fill='%23FDE68A' fill-opacity='0.24'/%3E%3C/svg%3E"),
                    url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 380 130'%3E%3Cdefs%3E%3ClinearGradient id='rBand' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23DC2626' stop-opacity='0.52'/%3E%3Cstop offset='100%25' stop-color='%237F1D1D' stop-opacity='0.10'/%3E%3C/linearGradient%3E%3ClinearGradient id='rGold' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23EA580C' stop-opacity='0.88'/%3E%3Cstop offset='50%25' stop-color='%23FEF08A' stop-opacity='0.98'/%3E%3Cstop offset='100%25' stop-color='%23B91C1C' stop-opacity='0.30'/%3E%3C/linearGradient%3E%3CradialGradient id='flareR' cx='50%25' cy='50%25' r='50%25'%3E%3Cstop offset='0%25' stop-color='%23FFF7D6' stop-opacity='0.95'/%3E%3Cstop offset='42%25' stop-color='%23FF6B1A' stop-opacity='0.54'/%3E%3Cstop offset='100%25' stop-color='%23FF6B1A' stop-opacity='0'/%3E%3C/radialGradient%3E%3C/defs%3E%3Cpolygon points='214,0 282,0 380,84 380,128' fill='url(%23rBand)'/%3E%3Cpolygon points='268,0 278,0 380,88 380,96' fill='url(%23rGold)'/%3E%3Cpolygon points='304,0 380,0 380,64' fill='url(%23rBand)'/%3E%3Cellipse cx='328' cy='48' rx='34' ry='11' transform='rotate(41 328 48)' fill='url(%23flareR)'/%3E%3Cline x1='228' y1='0' x2='380' y2='124' stroke='%23FCA5A5' stroke-width='1' stroke-opacity='0.28'/%3E%3Ccircle cx='314' cy='14' r='1.1' fill='%23FDE68A' fill-opacity='0.32'/%3E%3Ccircle cx='326' cy='24' r='1.1' fill='%23FDE68A' fill-opacity='0.28'/%3E%3Ccircle cx='338' cy='34' r='1.1' fill='%23FDE68A' fill-opacity='0.24'/%3E%3Ccircle cx='350' cy='44' r='1.1' fill='%23FDE68A' fill-opacity='0.26'/%3E%3Ccircle cx='302' cy='18' r='1.0' fill='%23FCA5A5' fill-opacity='0.24'/%3E%3C/svg%3E"),
                    linear-gradient(108deg, #000E26 0%, #051630 22%, #2B0612 52%, #59050D 78%, #6D0710 100%) !important;
                background-position: left bottom, right top, center center !important;
                background-size: auto 104%, auto 108%, cover !important;
                background-repeat: no-repeat, no-repeat, no-repeat !important;
                border-bottom: 1.5px solid rgba(229, 193, 88, 0.62) !important;
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28) !important;
                overflow: visible !important;
                position: relative !important;
                z-index: 60 !important;
                width: 100% !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
            }

            html body header.app-header .header-inner {
                display: flex !important;
                flex-direction: row !important;
                align-items: center !important;
                justify-content: flex-start !important;
                gap: 14px !important;
                min-height: 116px !important;
                padding: 13px 24px 13px 16px !important;
                width: 100% !important;
                max-width: 100% !important;
                position: relative !important;
                box-sizing: border-box !important;
            }

            html body header.app-header #btn-toggle-rail {
                flex-shrink: 0 !important;
                width: 38px !important;
                height: 38px !important;
                border-radius: 9px !important;
                border: 1px solid rgba(229, 193, 88, 0.36) !important;
                background: rgba(2, 16, 36, 0.55) !important;
                color: #FDE68A !important;
            }
            html body header.app-header #btn-toggle-rail:hover {
                border-color: #E5C158 !important;
                background: rgba(15, 23, 42, 0.88) !important;
            }

            html body header.app-header .hdr-grid {
                flex: 1 1 auto !important;
                min-width: 0 !important;
                display: grid !important;
                grid-template-columns: minmax(0, 1fr) auto !important;
                grid-template-rows: auto auto !important;
                grid-template-areas:
                    "brand cloud"
                    "year  user" !important;
                column-gap: 16px !important;
                row-gap: 8px !important;
                align-items: center !important;
            }

            html body header.app-header .hdr-brand-top {
                grid-area: brand !important;
                display: flex !important;
                align-items: center !important;
                gap: 14px !important;
                min-width: 0 !important;
                width: 100% !important;
                flex: none !important;
                padding-right: 0 !important;
            }

            /* Vô hiệu hóa hoàn toàn logo SVG cứng của CSS cũ */
            html body header.app-header #brand-logo-box {
                flex-shrink: 0 !important;
                width: 62px !important;
                height: 70px !important;
                align-items: center !important;
                justify-content: center !important;
                background-image: none !important;
            }
            html body header.app-header #brand-logo-box:empty {
                display: none !important;
                background-image: none !important;
                filter: none !important;
            }
            html body header.app-header #brand-logo-box:not(:empty) {
                display: flex !important;
            }
            html body header.app-header #brand-logo-box img,
            html body header.app-header #brand-logo-box svg {
                width: 100% !important;
                height: 100% !important;
                object-fit: contain !important;
                display: block !important;
                filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.45)) !important;
            }

            html body header.app-header .brand-text {
                position: relative !important;
                padding-left: 16px !important;
                min-width: 0 !important;
                flex: 1 1 auto !important;
            }
            html body header.app-header .brand-text::before {
                content: "" !important;
                position: absolute !important;
                left: 0 !important;
                top: 2px !important;
                width: 1.5px !important;
                height: calc(100% + 36px) !important;
                background: linear-gradient(
                    180deg,
                    rgba(229, 193, 88, 0.16) 0%,
                    #E5C158 18%,
                    #E5C158 84%,
                    rgba(229, 193, 88, 0.16) 100%
                ) !important;
                pointer-events: none !important;
            }
            html body header.app-header .brand-school {
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
                font-size: 14.5px !important;
                font-weight: 600 !important;
                color: #F2D272 !important;
                letter-spacing: 0.75px !important;
                line-height: 1.2 !important;
                text-transform: uppercase !important;
            }
            html body header.app-header .brand-title {
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
                font-size: 30px !important;
                font-weight: 800 !important;
                color: #FFFFFF !important;
                letter-spacing: 0.6px !important;
                line-height: 1.12 !important;
                text-transform: uppercase !important;
                text-shadow: 0 2px 6px rgba(0, 0, 0, 0.45) !important;
            }

            /* Ghi đè triệt để vị trí/cỡ chữ cũ của nhãn NĂM 2027 */
            html body header.app-header .year-pill {
                grid-area: year !important;
                justify-self: start !important;
                align-self: start !important;
                position: relative !important;
                top: auto !important;
                right: auto !important;
                bottom: auto !important;
                left: auto !important;
                transform: none !important;
                margin: 0 0 0 16px !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 4px 14px !important;
                border-radius: 6px !important;
                border: 1px solid rgba(255, 180, 160, 0.48) !important;
                background: linear-gradient(180deg, #FF3B30 0%, #E0111F 52%, #B50612 100%) !important;
                color: #FFFFFF !important;
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
                font-size: 17px !important;
                font-weight: 800 !important;
                letter-spacing: 0.7px !important;
                line-height: 1.12 !important;
                white-space: nowrap !important;
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.36),
                    0 4px 14px rgba(255, 45, 32, 0.55),
                    0 2px 6px rgba(0, 0, 0, 0.35) !important;
                z-index: 2 !important;
            }
            html body header.app-header .hdr-grid.has-logo .year-pill {
                margin-left: 92px !important;
            }
            html body header.app-header .year-pill::after {
                content: "" !important;
                position: absolute !important;
                left: 50% !important;
                bottom: -6px !important;
                transform: translateX(-50%) !important;
                width: 82% !important;
                height: 10px !important;
                border-radius: 50% !important;
                background: radial-gradient(
                    ellipse at center,
                    rgba(255, 218, 110, 0.96) 0%,
                    rgba(255, 118, 28, 0.54) 48%,
                    rgba(255, 70, 0, 0) 76%
                ) !important;
                pointer-events: none !important;
            }

            /* Ghi đè triệt để CSS absolute cũ của nút đám mây */
            html body header.app-header #cloud-sync-pill {
                grid-area: cloud !important;
                justify-self: end !important;
                align-self: start !important;
                position: relative !important;
                top: auto !important;
                right: auto !important;
                bottom: auto !important;
                left: auto !important;
                transform: none !important;
                margin: 0 !important;
                width: 40px !important;
                height: 40px !important;
                padding: 0 !important;
                border-radius: 50% !important;
                border: 1px solid transparent !important;
                background: transparent !important;
                box-shadow: none !important;
                font-size: 0 !important;
                line-height: 0 !important;
                color: transparent !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                overflow: visible !important;
                transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease !important;
            }
            html body header.app-header #cloud-sync-pill:hover {
                background: rgba(255, 255, 255, 0.12) !important;
                border-color: rgba(255, 255, 255, 0.25) !important;
                transform: translateY(-1px) !important;
            }
            html body header.app-header #cloud-sync-pill::before {
                content: "" !important;
                display: block !important;
                width: 32px !important;
                height: 32px !important;
                background-repeat: no-repeat !important;
                background-position: center !important;
                background-size: contain !important;
                background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23FFFFFF' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242'/%3E%3Cpath d='M12 12v9'/%3E%3Cpath d='m8 17 4 4 4-4'/%3E%3C/svg%3E") !important;
                filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.45)) !important;
            }
            html body header.app-header #cloud-sync-pill::after {
                content: none !important;
            }
            html body header.app-header #cloud-sync-pill.synced {
                background: rgba(5, 150, 105, 0.22) !important;
                border-color: rgba(110, 231, 183, 0.52) !important;
            }
            html body header.app-header #cloud-sync-pill.synced::before {
                background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none'%3E%3Cpath d='M6.5 17.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 17.5 9a4.25 4.25 0 0 1-.25 8.5H6.5Z' stroke='%23FFFFFF' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M9 13.4l2.2 2.2 4.3-4.6' stroke='%234ADE80' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
            }
            html body header.app-header #cloud-sync-pill.syncing {
                background: rgba(217, 119, 6, 0.24) !important;
                border-color: rgba(253, 230, 138, 0.42) !important;
            }
            html body header.app-header #cloud-sync-pill.syncing::before {
                background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23FEF08A' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6.5 17.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 17.5 9a4.25 4.25 0 0 1-.25 8.5H6.5Z'/%3E%3C/svg%3E") !important;
            }
            html body header.app-header #cloud-sync-pill.syncing::after {
                content: "" !important;
                position: absolute !important;
                inset: -3px !important;
                border-radius: 50% !important;
                border: 2px solid transparent !important;
                border-top-color: #FDE047 !important;
                border-right-color: #FDE047 !important;
                animation: hdrCloudSpin 0.85s linear infinite !important;
                pointer-events: none !important;
            }
            html body header.app-header #cloud-sync-pill.error {
                background: rgba(220, 38, 38, 0.28) !important;
                border-color: rgba(252, 165, 165, 0.65) !important;
            }
            html body header.app-header #cloud-sync-pill.error::before {
                background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none'%3E%3Cpath d='M6.5 17.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 17.5 9a4.25 4.25 0 0 1-.25 8.5H6.5Z' stroke='%23FECACA' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M12 10.2v4' stroke='%23FCA5A5' stroke-width='2.3' stroke-linecap='round'/%3E%3Ccircle cx='12' cy='16.7' r='1.1' fill='%23FCA5A5'/%3E%3C/svg%3E") !important;
            }

            /* Khung kính tối bo tròn gom chung Chuông + Nút tài khoản */
            html body header.app-header .header-right {
                grid-area: user !important;
                justify-self: end !important;
                align-self: end !important;
                position: relative !important;
                top: auto !important;
                right: auto !important;
                margin: 0 !important;
                display: inline-flex !important;
                flex-direction: row !important;
                flex-wrap: nowrap !important;
                align-items: center !important;
                justify-content: flex-end !important;
                gap: 8px !important;
                min-height: 0 !important;
                width: auto !important;
                max-width: 100% !important;
                padding: 5px 6px 5px 5px !important;
                border-radius: 999px !important;
                border: 1px solid rgba(255, 255, 255, 0.16) !important;
                border-top: 1px solid rgba(255, 255, 255, 0.22) !important;
                background: linear-gradient(180deg, rgba(64, 14, 20, 0.58) 0%, rgba(30, 5, 9, 0.74) 100%) !important;
                backdrop-filter: blur(8px) !important;
                -webkit-backdrop-filter: blur(8px) !important;
                box-shadow:
                    0 6px 18px rgba(0, 0, 0, 0.36),
                    inset 0 1px 0 rgba(255, 255, 255, 0.10) !important;
            }

            html body header.app-header #head-notif-wrap {
                order: 0 !important;
                flex-shrink: 0 !important;
                display: inline-flex !important;
                margin: 0 !important;
            }

            html body header.app-header #head-notif-btn {
                width: 38px !important;
                height: 38px !important;
                border-radius: 50% !important;
                border: 1.5px solid #D4AF37 !important;
                background: radial-gradient(circle at 50% 35%, rgba(68, 16, 20, 0.65), rgba(22, 4, 8, 0.90)) !important;
                color: #FDE68A !important;
                overflow: visible !important;
                box-shadow:
                    0 0 10px rgba(212, 175, 55, 0.24),
                    inset 0 1px 2px rgba(255, 238, 170, 0.20) !important;
            }
            html body header.app-header #head-notif-btn:hover {
                background: rgba(94, 20, 26, 0.94) !important;
            }

            html body header.app-header #header-user-btn {
                order: 0 !important;
                margin: 0 !important;
                display: inline-block !important;
                flex: 0 1 auto !important;
                min-width: 0 !important;
                height: 38px !important;
                line-height: 35px !important;
                padding: 0 18px 0 14px !important;
                border-radius: 999px !important;
                border: 1.5px solid #E5C158 !important;
                background: radial-gradient(circle at 18% 50%, rgba(16, 56, 102, 0.72) 0%, rgba(28, 6, 12, 0.88) 56%, rgba(18, 4, 8, 0.95) 100%) !important;
                color: #FDE68A !important;
                font-size: 13.5px !important;
                font-weight: 700 !important;
                letter-spacing: 0.15px !important;
                white-space: nowrap !important;
                max-width: 265px !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                vertical-align: middle !important;
                box-shadow:
                    0 0 12px rgba(229, 193, 88, 0.26),
                    inset 0 1px 0 rgba(255, 240, 190, 0.24) !important;
            }
            html body header.app-header #header-user-btn:hover {
                border-color: #FEF08A !important;
                filter: brightness(1.08) !important;
            }

            html body header.app-header #head-notif-dropdown {
                z-index: 220 !important;
            }

            /* Responsive Điện thoại (<= 768px & màn hình nhỏ <= 360px) */
            @media (max-width: 768px) {
                html body header.app-header {
                    background-size: auto 92%, auto 94%, cover !important;
                }
                html body header.app-header .header-inner {
                    display: block !important;
                    min-height: auto !important;
                    padding: 11px 12px 10px !important;
                }
                html body header.app-header #btn-toggle-rail {
                    display: none !important;
                }
                html body header.app-header .hdr-grid {
                    grid-template-columns: minmax(0, 1fr) 36px !important;
                    grid-template-rows: auto auto !important;
                    grid-template-areas:
                        "brand cloud"
                        "row2  row2" !important;
                    column-gap: 8px !important;
                    row-gap: 9px !important;
                    align-items: center !important;
                }
                html body header.app-header .hdr-brand-top {
                    gap: 10px !important;
                    padding-right: 0 !important;
                }
                html body header.app-header #brand-logo-box {
                    width: 44px !important;
                    height: 50px !important;
                }
                html body header.app-header .brand-text {
                    padding-left: 11px !important;
                }
                html body header.app-header .brand-text::before {
                    top: 2px !important;
                    bottom: 2px !important;
                    height: auto !important;
                }
                html body header.app-header .brand-school {
                    font-size: 10.5px !important;
                    letter-spacing: 0.4px !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }
                html body header.app-header .brand-title {
                    font-size: 21px !important;
                    letter-spacing: 0.4px !important;
                    line-height: 1.15 !important;
                    white-space: nowrap !important;
                }
                html body header.app-header #cloud-sync-pill {
                    width: 34px !important;
                    height: 34px !important;
                }
                html body header.app-header #cloud-sync-pill::before {
                    width: 26px !important;
                    height: 26px !important;
                }
                html body header.app-header .year-pill,
                html body header.app-header .hdr-grid.has-logo .year-pill {
                    grid-column: 1 / -1 !important;
                    grid-row: 2 !important;
                    justify-self: start !important;
                    align-self: center !important;
                    margin: 0 !important;
                    padding: 4px 10px !important;
                    font-size: 13px !important;
                    letter-spacing: 0.45px !important;
                    line-height: 1.12 !important;
                }
                html body header.app-header .header-right {
                    grid-column: 1 / -1 !important;
                    grid-row: 2 !important;
                    justify-self: end !important;
                    align-self: center !important;
                    width: auto !important;
                    max-width: calc(100% - 86px) !important;
                    padding: 3px 4px 3px 3px !important;
                    gap: 5px !important;
                    border-top: 1px solid rgba(255, 255, 255, 0.22) !important;
                }
                html body header.app-header #head-notif-btn {
                    width: 32px !important;
                    height: 32px !important;
                }
                html body header.app-header #head-notif-btn svg {
                    width: 17px !important;
                    height: 17px !important;
                }
                html body header.app-header #header-user-btn {
                    height: 32px !important;
                    line-height: 29px !important;
                    padding: 0 11px 0 9px !important;
                    font-size: 11px !important;
                    max-width: calc(100% - 37px) !important;
                }
                html body header.app-header #head-notif-dropdown {
                    position: fixed !important;
                    top: 116px !important;
                    left: 10px !important;
                    right: 10px !important;
                    width: auto !important;
                    max-width: none !important;
                }
            }

            @media (max-width: 360px) {
                html body header.app-header #brand-logo-box {
                    width: 40px !important;
                    height: 46px !important;
                }
                html body header.app-header .brand-title {
                    font-size: 18.5px !important;
                }
                html body header.app-header .year-pill,
                html body header.app-header .hdr-grid.has-logo .year-pill {
                    font-size: 11.5px !important;
                    padding: 4px 8px !important;
                }
                html body header.app-header .header-right {
                    max-width: calc(100% - 74px) !important;
                }
                html body header.app-header #header-user-btn {
                    font-size: 10.5px !important;
                    padding: 0 8px 0 7px !important;
                }
            }
        `;

        // Luôn đặt thẻ style ở cuối cùng trong <head> để ưu tiên cao nhất
        document.head.appendChild(style);
    }

    // 3. Bảo vệ thẻ icon tĩnh trên Safari (không dùng data:image/png vì Safari bỏ qua)
    function ensureSafariStaticFavicon() {
        if (!document.head) return;
        const iconLinks = Array.from(document.head.querySelectorAll('link[rel]')).filter(function (el) {
            const rel = (el.getAttribute('rel') || '').toLowerCase();
            return /\bicon\b/.test(rel) && rel.indexOf('apple-touch-icon') === -1 && rel.indexOf('mask-icon') === -1;
        });

        if (iconLinks.length > 0) {
            iconLinks.forEach(function (el) {
                if (el.getAttribute('sizes') === 'any') {
                    el.removeAttribute('sizes');
                }
            });
            return;
        }

        // Chỉ chèn dự phòng khi index.html chưa có thẻ rel="icon"
        const fav = document.createElement('link');
        fav.rel = 'icon';
        fav.type = 'image/png';
        fav.href = LOGO_URL || 'logo.png?v=5';
        document.head.appendChild(fav);
    }

    // 4. Tự động đồng bộ Favicon trong suốt cho Tab Chrome/Edge/Firefox từ đúng logo trên Banner
    function applyTabFaviconDataUrl(dataUrl) {
        if (isSafariBrowser() || !document.head || !dataUrl || dataUrl === lastFaviconDataUrl) return;
        lastFaviconDataUrl = dataUrl;

        // Xóa mọi thẻ icon cũ/trùng trên Tab (GIỮ NGUYÊN apple-touch-icon & manifest cho điện thoại)
        Array.from(document.head.querySelectorAll('link[rel]')).forEach(function (el) {
            const rel = (el.getAttribute('rel') || '').toLowerCase();
            if (/\bicon\b/.test(rel) && rel.indexOf('apple-touch-icon') === -1 && rel.indexOf('mask-icon') === -1) {
                if (el.parentNode) el.parentNode.removeChild(el);
            }
        });

        const fav = document.createElement('link');
        fav.id = 'addon-banner-favicon';
        fav.rel = 'icon';
        fav.type = 'image/png';
        fav.sizes = 'any';
        fav.href = dataUrl;
        document.head.appendChild(fav);
    }

    // Lọc nền trắng nối liền 4 cạnh ngoài (chỉ chạy khi 4 góc ảnh bị nền trắng đục)
    function stripOuterWhiteIfOpaque(ctx, size, boxX, boxY, boxW, boxH) {
        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        const x0 = Math.max(0, boxX);
        const y0 = Math.max(0, boxY);
        const x1 = Math.min(size - 1, boxX + boxW - 1);
        const y1 = Math.min(size - 1, boxY + boxH - 1);

        const isNearWhite = function (pIdx) {
            const o = pIdx * 4;
            const r = d[o];
            const g = d[o + 1];
            const b = d[o + 2];
            const a = d[o + 3];
            if (a < 100) return false;
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            return r >= 230 && g >= 230 && b >= 230 && (maxC - minC) <= 18;
        };

        const corners = [
            y0 * size + x0,
            y0 * size + x1,
            y1 * size + x0,
            y1 * size + x1
        ];
        // Nếu 4 góc đã trong suốt sẵn thì giữ nguyên 100% ảnh gốc
        if (!corners.some(isNearWhite)) return;

        const visited = new Uint8Array(size * size);
        const queue = [];
        const tryPush = function (x, y) {
            if (x < x0 || x > x1 || y < y0 || y > y1) return;
            const pIdx = y * size + x;
            if (visited[pIdx]) return;
            if (isNearWhite(pIdx)) {
                visited[pIdx] = 1;
                queue.push(pIdx);
            }
        };

        for (let x = x0; x <= x1; x++) {
            tryPush(x, y0);
            tryPush(x, y1);
        }
        for (let y = y0; y <= y1; y++) {
            tryPush(x0, y);
            tryPush(x1, y);
        }

        let head = 0;
        while (head < queue.length) {
            const pIdx = queue[head++];
            d[pIdx * 4 + 3] = 0;
            const x = pIdx % size;
            const y = (pIdx - x) / size;
            tryPush(x + 1, y);
            tryPush(x - 1, y);
            tryPush(x, y + 1);
            tryPush(x, y - 1);
        }

        ctx.putImageData(imgData, 0, 0);
    }

    function syncTabFaviconFromImg(img) {
        if (!img) return;
        // Safari bỏ qua Favicon data:image/png -> giữ nguyên thẻ logo.png tĩnh trong <head>
        if (isSafariBrowser()) {
            ensureSafariStaticFavicon();
            return;
        }

        const src = img.currentSrc || img.src || '';
        if (!src || src === lastFaviconSrc) return;

        const run = function () {
            if (!img.naturalWidth || !img.naturalHeight) return;
            try {
                const size = 64;
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                ctx.clearRect(0, 0, size, size);
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';

                const ratio = Math.min(size / img.naturalWidth, size / img.naturalHeight);
                const drawW = Math.max(1, Math.round(img.naturalWidth * ratio));
                const drawH = Math.max(1, Math.round(img.naturalHeight * ratio));
                const x = Math.floor((size - drawW) / 2);
                const y = Math.floor((size - drawH) / 2);
                ctx.drawImage(img, x, y, drawW, drawH);

                stripOuterWhiteIfOpaque(ctx, size, x, y, drawW, drawH);

                const dataUrl = canvas.toDataURL('image/png');
                lastFaviconSrc = src;
                applyTabFaviconDataUrl(dataUrl);
                console.info('[addon-banner.js] v1.2 đã tự đồng bộ Favicon trong suốt cho Tab trình duyệt.');
            } catch (err) {
                console.warn('[addon-banner.js] Không tạo được Favicon tự động từ canvas:', err);
            }
        };

        if (img.complete && img.naturalWidth > 0) {
            run();
        } else {
            img.addEventListener('load', run, { once: true });
        }
    }

    // 5. Làm sạch khoảng trắng thừa trong ô logo, cập nhật cờ .has-logo & đồng bộ Favicon
    function syncLogoState(hdrGrid, logoBox) {
        if (!hdrGrid || !logoBox) return;

        try {
            // Xóa text node chỉ chứa khoảng trắng để CSS :empty khớp chính xác
            Array.from(logoBox.childNodes).forEach(function (node) {
                if (node.nodeType === 3 && !node.nodeValue.trim()) {
                    logoBox.removeChild(node);
                }
            });

            // Nếu đã cấu hình LOGO_URL, ô đang trống và ảnh chưa báo lỗi thì tự chèn <img>
            if (LOGO_URL && !logoLoadFailed && !logoBox.querySelector('img')) {
                logoBox.innerHTML = '';
                const img = document.createElement('img');
                img.src = LOGO_URL;
                img.alt = 'Logo Khoa Xây dựng Đảng';
                img.onerror = function () {
                    // Đánh dấu lỗi để ngăn MutationObserver lặp vô hạn nếu chưa tải logo.png hoặc sai tên tệp
                    logoLoadFailed = true;
                    if (img.parentNode === logoBox) {
                        logoBox.removeChild(img);
                    }
                    hdrGrid.classList.remove('has-logo');
                    console.warn('[addon-banner.js] Không tải được ảnh logo:', LOGO_URL);
                };
                logoBox.appendChild(img);
            }

            const activeImg = logoBox.querySelector('img');
            if (activeImg) {
                syncTabFaviconFromImg(activeImg);
            } else if (isSafariBrowser()) {
                ensureSafariStaticFavicon();
            }

            const hasContent = logoBox.children.length > 0 || (logoBox.textContent || '').trim().length > 0;
            hdrGrid.classList.toggle('has-logo', hasContent);
        } catch (err) {
            console.warn('[addon-banner.js] Lỗi đồng bộ logo Banner:', err);
        }
    }

    // 6. Tự động sắp xếp lại các phần tử sẵn có trong <header> (an toàn, không xóa nút)
    function applyBannerLayout() {
        ensureFont();
        ensureStyles();
        if (isSafariBrowser()) {
            ensureSafariStaticFavicon();
        }

        const header = document.querySelector('header.app-header');
        if (!header) return;
        const inner = header.querySelector('.header-inner');
        if (!inner) return;

        const toggleBtn = inner.querySelector('#btn-toggle-rail');
        const logoBox = header.querySelector('#brand-logo-box') || header.querySelector('.brand-logo');
        const brandText = header.querySelector('.brand-text');
        const yearPill = header.querySelector('.year-pill');
        const cloudPill = header.querySelector('#cloud-sync-pill');
        const notifWrap = header.querySelector('#head-notif-wrap');
        const userBtn = header.querySelector('#header-user-btn');
        let headerRight = header.querySelector('.header-right');

        if (logoBox && !logoBox.id) logoBox.id = 'brand-logo-box';

        // Tạo hoặc dùng lại khung lưới .hdr-grid
        let hdrGrid = inner.querySelector(':scope > .hdr-grid');
        if (!hdrGrid) {
            hdrGrid = document.createElement('div');
            hdrGrid.className = 'hdr-grid';
            if (toggleBtn && toggleBtn.nextSibling) {
                inner.insertBefore(hdrGrid, toggleBtn.nextSibling);
            } else {
                inner.appendChild(hdrGrid);
            }
        }

        // Tạo hoặc dùng lại cụm .hdr-brand-top (logo + tên Trường/Khoa)
        let brandTop = hdrGrid.querySelector(':scope > .hdr-brand-top');
        if (!brandTop) {
            brandTop = document.createElement('div');
            brandTop.className = 'brand hdr-brand-top';
            hdrGrid.appendChild(brandTop);
        }

        if (logoBox && logoBox.parentNode !== brandTop) {
            brandTop.appendChild(logoBox);
        }
        if (brandText && brandText.parentNode !== brandTop) {
            brandTop.appendChild(brandText);
        }

        // Đưa nhãn năm & nút đám mây lên làm con trực tiếp của .hdr-grid
        if (yearPill) {
            const rawYear = (yearPill.textContent || '').trim();
            const ym = rawYear.match(/^năm\s*(?:công\s*tác)?\s*[:\-]?\s*(\d{4})$/i);
            if (ym) {
                const targetTxt = 'NĂM ' + ym[1];
                if (rawYear !== targetTxt) yearPill.textContent = targetTxt;
            }
            if (yearPill.parentNode !== hdrGrid) hdrGrid.appendChild(yearPill);
        }

        if (cloudPill && cloudPill.parentNode !== hdrGrid) {
            hdrGrid.appendChild(cloudPill);
        }

        // Đảm bảo khung kính tối .header-right chứa gọn Chuông + Tên tài khoản
        if (!headerRight) {
            headerRight = document.createElement('div');
            headerRight.className = 'header-right';
        }
        if (notifWrap && notifWrap.parentNode !== headerRight) {
            headerRight.appendChild(notifWrap);
        }
        if (userBtn && userBtn.parentNode !== headerRight) {
            headerRight.appendChild(userBtn);
        }
        if (headerRight.parentNode !== hdrGrid) {
            hdrGrid.appendChild(headerRight);
        }

        // Dọn thẻ .brand cũ bị trống sau khi đã dời nội dung sang .hdr-brand-top
        inner.querySelectorAll(':scope > .brand').forEach(function (el) {
            if (el !== brandTop && el.children.length === 0) {
                el.remove();
            }
        });

        // Cập nhật trạng thái Logo & tự theo dõi nếu thầy tải logo qua mục CÀI ĐẶT
        if (logoBox) {
            syncLogoState(hdrGrid, logoBox);
            if (!logoObserver && typeof MutationObserver !== 'undefined') {
                logoObserver = new MutationObserver(function () {
                    syncLogoState(hdrGrid, logoBox);
                });
                logoObserver.observe(logoBox, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['src']
                });
            }
        }
    }

    // Chạy ngay khi DOM sẵn sàng và chạy lại 1 nhịp sau khi trang tải xong (thắng mọi CSS nạp muộn)
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyBannerLayout);
    } else {
        applyBannerLayout();
    }
    window.addEventListener('load', function () {
        setTimeout(applyBannerLayout, 30);
    });
})();