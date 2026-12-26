// ... existing code ...
 * =========================================================================
 * GÓI MỞ RỘNG: TỰ NHẬP GIỜ CÁ NHÂN & QUY ĐỔI QCCTNB 2026 (addon-quydoi.js — v4.7 FULL)
 * Trường Chính trị tỉnh Gia Lai — Khoa Xây dựng Đảng (Năm công tác 2027)
// ... existing code ...
    'use strict';

    const VERSION_TAG = '4.7';
// ... existing code ...
    function getQuickIconSVG(name) {
        const base = 'viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
        switch (name) {
            case 'plus':
                // Dấu cộng trắng nét dày bo tròn khớp nút tròn đỏ trong mẫu capsule
                return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5.2" x2="12" y2="18.8"></line><line x1="5.2" y1="12" x2="18.8" y2="12"></line></svg>';
            case 'calc':
// ... existing code ...
    function injectStyles() {
        // Đảm bảo luôn có font Barlow Condensed hỗ trợ đầy đủ dấu tiếng Việt
        if (document.head && !document.querySelector('link[href*="Barlow+Condensed"]')) {
            const fontLink = document.createElement('link');
            fontLink.id = 'qd-font-barlow';
            fontLink.rel = 'stylesheet';
            fontLink.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&display=swap';
            document.head.appendChild(fontLink);
        }
        let style = document.getElementById('addon-quydoi-css');
// ... existing code ...
            /* -------------------------------------------------
               LƯỚI 4 NÚT HẠNG MỤC KIỂU CAPSULE TINH GIẢN (2x2)
               ------------------------------------------------- */
            #qd-quick-panel {
                margin-bottom: 16px;
                min-width: 0;
                max-width: 100%;
            }
            .qd-quick-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 15px 18px;
                width: 100%;
                min-width: 0;
            }
            #qd-quick-panel .qd-quick-card {
                -webkit-appearance: none;
                appearance: none;
                touch-action: manipulation;
                box-sizing: border-box;
                position: relative;
                width: 100%;
                min-width: 0;
                min-height: 82px;
                display: flex;
                flex-direction: row;
                align-items: center;
                justify-content: space-between;
                gap: 14px;
                padding: 10px 12px 10px 10px;
                border-radius: 999px;
                border: 1.5px solid #D2D8E0;
                background: linear-gradient(180deg, #FFFFFF 0%, #FBFBFD 100%);
                color: #0E1F38;
                text-align: left;
                cursor: pointer;
                font-variant-numeric: tabular-nums;
                box-shadow:
                    0 4px 12px rgba(15, 23, 42, 0.08),
                    inset 0 1px 0 rgba(255, 255, 255, 0.96);
                transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.16s ease, border-color 0.16s ease;
            }
            @media (hover: hover) {
                #qd-quick-panel .qd-quick-card:hover {
                    transform: translateY(-2px);
                    border-color: #C81E2B;
                    box-shadow:
                        0 10px 22px rgba(153, 27, 27, 0.14),
                        inset 0 1px 0 #FFFFFF;
                }
            }
            #qd-quick-panel .qd-quick-card:active {
                transform: translateY(0) scale(0.992);
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);
            }
            #qd-quick-panel .qd-quick-card:focus-visible {
                outline: 2.5px solid #1E73BE;
                outline-offset: 2px;
            }

            /* Nút tròn đỏ có dấu + trắng bên trái */
            .qd-quick-ico {
                flex: 0 0 56px;
                width: 56px;
                height: 56px;
                border-radius: 50%;
                background: linear-gradient(135deg, #8A030A 0%, #C81018 50%, #E82329 100%);
                color: #FFFFFF;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                box-shadow:
                    0 3px 9px rgba(153, 27, 27, 0.34),
                    inset 0 1px 2px rgba(255, 255, 255, 0.28);
            }
            .qd-quick-ico svg {
                width: 58%;
                height: 58%;
                display: block;
            }

            /* Khối chữ ở giữa: Tiêu đề đậm navy / Đường kẻ xanh / Số bản ghi đỏ nâu */
            .qd-quick-mid {
                flex: 1 1 auto;
                min-width: 0;
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 4px;
            }
            .qd-quick-title {
                display: block;
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                font-size: 23px;
                font-weight: 800;
                line-height: 1.05;
                letter-spacing: 0.35px;
                color: #0E1F38;
                text-transform: uppercase;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .qd-quick-line {
                display: block;
                width: 100%;
                height: 2px;
                border-radius: 2px;
                background: linear-gradient(90deg, #1E73BE 0%, #3B82F6 100%);
            }
            .qd-quick-cnt {
                display: block;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                font-size: 14px;
                font-weight: 700;
                line-height: 1.2;
                color: #9A5E5E;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            /* Nhãn pill nền hồng cam - viền vàng - chữ xanh dương bên phải */
            .qd-quick-badge {
                flex: 0 0 auto;
                min-width: 132px;
                height: 52px;
                padding: 0 18px;
                border-radius: 999px;
                background: radial-gradient(ellipse at 50% 45%, #FFEADB 0%, #FBCBA8 68%, #F2B088 100%);
                border: 3.5px solid #F7EB85;
                box-shadow:
                    0 0 0 1px rgba(212, 184, 62, 0.42),
                    inset 0 2px 5px rgba(255, 255, 255, 0.68),
                    inset 0 -2px 6px rgba(190, 102, 56, 0.22);
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .qd-quick-val {
                display: block;
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                font-size: 23px;
                font-weight: 800;
                line-height: 1;
                letter-spacing: 0.2px;
                color: #006CB5;
                white-space: nowrap;
                text-shadow: 0 1px 0 rgba(255, 255, 255, 0.45);
            }

            /* -------------------------------------------------
               THANH GẬP GỌN "LỊCH SỬ ĐÃ NHẬP" (ĐÓNG MẶC ĐỊNH)
               ------------------------------------------------- */
// ... existing code ...
            /* Responsive Tablet & Laptop màn hình hẹp (<= 1024px) */
            @media (max-width: 1024px) {
                .qd-quick-grid {
                    gap: 12px;
                }
                #qd-quick-panel .qd-quick-card {
                    min-height: 70px;
                    padding: 9px 10px 9px 9px;
                    gap: 10px;
                }
                .qd-quick-ico {
                    flex-basis: 46px;
                    width: 46px;
                    height: 46px;
                }
                .qd-quick-title { font-size: 18.5px; letter-spacing: 0.2px; }
                .qd-quick-cnt { font-size: 12.5px; }
                .qd-quick-badge {
                    min-width: 102px;
                    height: 44px;
                    padding: 0 13px;
                    border-width: 3px;
                }
                .qd-quick-val { font-size: 18.5px; }
            }

            /* Responsive Điện thoại: 4 nút capsule tinh giản, bảng nhật ký dạng thẻ dọc */
            @media (max-width: 768px) {
                .qd-quick-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                }
                #qd-quick-panel .qd-quick-card {
                    min-height: 62px;
                    padding: 8px 9px 8px 8px;
                    gap: 8px;
                }
                .qd-quick-ico {
                    flex-basis: 40px;
                    width: 40px;
                    height: 40px;
                }
                .qd-quick-title { font-size: 16px; letter-spacing: 0.15px; }
                .qd-quick-line { height: 1.5px; }
                .qd-quick-cnt { font-size: 11.5px; }
                .qd-quick-badge {
                    min-width: 84px;
                    height: 40px;
                    padding: 0 10px;
                    border-width: 2.5px;
                }
                .qd-quick-val { font-size: 16px; }

                #qd-ctrl-row {
// ... existing code ...
            /* Điện thoại màn hình dọc (320px–640px): xếp 1 cột capsule rộng thoáng đúng mẫu */
            @media (max-width: 640px) {
                .qd-quick-grid {
                    grid-template-columns: minmax(0, 1fr);
                    gap: 10px;
                    max-width: 480px;
                    margin: 0 auto;
                }
                #qd-quick-panel .qd-quick-card {
                    min-height: 66px;
                    padding: 9px 10px 9px 9px;
                    gap: 11px;
                }
                .qd-quick-ico {
                    flex-basis: 46px;
                    width: 46px;
                    height: 46px;
                }
                .qd-quick-mid { gap: 3px; }
                .qd-quick-title { font-size: 19.5px; letter-spacing: 0.25px; }
                .qd-quick-line { height: 2px; }
                .qd-quick-cnt { font-size: 13px; }
                .qd-quick-badge {
                    min-width: 98px;
                    height: 46px;
                    padding: 0 14px;
                    border-width: 3px;
                }
                .qd-quick-val { font-size: 19px; }
            }

            @media (max-width: 360px) {
                #qd-quick-panel .qd-quick-card {
                    min-height: 58px;
                    padding: 7px 8px 7px 7px;
                    gap: 8px;
                }
                .qd-quick-ico {
                    flex-basis: 40px;
                    width: 40px;
                    height: 40px;
                }
                .qd-quick-title { font-size: 16.5px; letter-spacing: 0.1px; }
                .qd-quick-line { height: 1.5px; }
                .qd-quick-cnt { font-size: 11.5px; }
                .qd-quick-badge {
                    min-width: 78px;
                    height: 38px;
                    padding: 0 9px;
                    border-width: 2.5px;
                }
                .qd-quick-val { font-size: 15.5px; }
            }
        `;
    }
// ... existing code ...
            // 1. Lưới 4 nút hạng mục kiểu capsule tinh giản (2x2 trên Laptop, 1 cột trên điện thoại)
            if (!document.getElementById('qd-quick-panel')) {
                const quickDiv = document.createElement('div');
                quickDiv.id = 'qd-quick-panel';
                quickDiv.innerHTML = `
                    <div class="qd-quick-grid">
                        <button type="button" class="qd-quick-card" aria-label="Thêm Giờ quy đổi" onclick="qdOpenQuickModal('Chấm thi', 'g1_cham', 'CONVERT')">
                            <span class="qd-quick-ico" aria-hidden="true">${getQuickIconSVG('plus')}</span>
                            <span class="qd-quick-mid">
                                <span class="qd-quick-title">GIỜ QUY ĐỔI</span>
                                <span class="qd-quick-line" aria-hidden="true"></span>
                                <span class="qd-quick-cnt" id="qd-stat-convert-cnt">0 bản ghi</span>
                            </span>
                            <span class="qd-quick-badge">
                                <span class="qd-quick-val" id="qd-stat-convert-val">0 giờ</span>
                            </span>
                        </button>

                        <button type="button" class="qd-quick-card" aria-label="Thêm Giờ NCKH" onclick="qdOpenQuickModal('NCKH', null, 'NCKH')">
                            <span class="qd-quick-ico" aria-hidden="true">${getQuickIconSVG('plus')}</span>
                            <span class="qd-quick-mid">
                                <span class="qd-quick-title">GIỜ NCKH</span>
                                <span class="qd-quick-line" aria-hidden="true"></span>
                                <span class="qd-quick-cnt" id="qd-stat-nckh-cnt">0 công trình</span>
                            </span>
                            <span class="qd-quick-badge">
                                <span class="qd-quick-val" id="qd-stat-nckh-val">0 giờ</span>
                            </span>
                        </button>

                        <button type="button" class="qd-quick-card" aria-label="Thêm Ngày NCTT" onclick="qdOpenQuickModal('NCTT', null, 'NCTT')">
                            <span class="qd-quick-ico" aria-hidden="true">${getQuickIconSVG('plus')}</span>
                            <span class="qd-quick-mid">
                                <span class="qd-quick-title">NGÀY NCTT</span>
                                <span class="qd-quick-line" aria-hidden="true"></span>
                                <span class="qd-quick-cnt" id="qd-stat-nctt-cnt">0 đợt</span>
                            </span>
                            <span class="qd-quick-badge">
                                <span class="qd-quick-val" id="qd-stat-nctt-val">0 ngày</span>
                            </span>
                        </button>

                        <button type="button" class="qd-quick-card" aria-label="Thêm Dự giờ và Thao giảng" onclick="qdOpenQuickModal('Dự giờ', null, 'DGTG')">
                            <span class="qd-quick-ico" aria-hidden="true">${getQuickIconSVG('plus')}</span>
                            <span class="qd-quick-mid">
                                <span class="qd-quick-title">DỰ GIỜ &amp; TG</span>
                                <span class="qd-quick-line" aria-hidden="true"></span>
                                <span class="qd-quick-cnt" id="qd-stat-dgtg-cnt">DG: 0 - TG: 0</span>
                            </span>
                            <span class="qd-quick-badge">
                                <span class="qd-quick-val" id="qd-stat-dgtg-val">0 lần</span>
                            </span>
                        </button>
                    </div>
                `;
                if (tblPanel) tab.insertBefore(quickDiv, tblPanel);
                else tab.appendChild(quickDiv);
            }
// ... existing code ...
            setText('qd-stat-convert-val', `${fmtNum(convHrs, 2)} giờ`);
            setText('qd-stat-convert-cnt', `${convCnt} bản ghi`);
            setText('qd-stat-nckh-val', `${fmtNum(nckhHrs, 1)} giờ`);
            setText('qd-stat-nckh-cnt', `${nckhCnt} công trình`);
            setText('qd-stat-nctt-val', `${fmtNum(ncttDays, 0)} ngày`);
            setText('qd-stat-nctt-cnt', `${ncttCnt} đợt`);
            setText('qd-stat-dgtg-val', `${dgCnt + tgCnt} lần`);
            setText('qd-stat-dgtg-cnt', `DG: ${dgCnt} - TG: ${tgCnt}`);
// ... existing code ...