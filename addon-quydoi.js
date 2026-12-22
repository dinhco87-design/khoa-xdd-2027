/**
 * =========================================================================
 * GÓI MỞ RỘNG: TỰ NHẬP GIỜ QUY ĐỔI CHẤM THI (addon-quydoi.js — v1.0)
 * Căn cứ Quy định 988-QĐ/HVCTQG — Khoa Xây dựng Đảng (Gia Lai, 2027)
 * =========================================================================
 * Cách tích hợp (chạy độc lập, song song với addon-lichgiang.js & addon-auth.js):
 *   1. Tải tệp "addon-quydoi.js" lên kho GitHub (cùng thư mục với index.html).
 *   2. Chèn đúng 1 dòng ngay dưới dòng addon-auth.js (trước thẻ </body>):
 *        <script src="addon-quydoi.js?v=1"></script>
 *
 * Tính năng cốt lõi:
 *  1. Tự động tính Giờ quy đổi theo công thức chuẩn:
 *       Cá nhân nhận = (Tổng số bài / Số người chấm * Số lượt chấm) / Hệ số
 *       (với định mức giờ/đơn vị ở mục b, d, e: nhân trực tiếp hệ số giờ).
 *  2. Hỗ trợ trọn bộ 6 quy định chấm thi của Học viện (QĐ 988):
 *       a) Chấm thi viết: 4–6 bài = 1,0 giờ chuẩn/lượt (mặc định 2 lượt)
 *       b) Chấm thi vấn đáp: 1 học viên = 0,5 giờ chuẩn/người
 *       c) Chấm thi trắc nghiệm: 8–10 bài = 1,0 giờ chuẩn/người
 *       d) Chấm bài thi theo nhóm: 1,0–1,5 giờ chuẩn/nhóm
 *       đ) Chấm thu hoạch NCTT: 4 bài = 1,0 giờ chuẩn/lượt (mặc định 2 lượt)
 *       e) Chấm khóa luận tốt nghiệp: 1 khóa luận = 2,0 giờ chuẩn/lượt
 *  3. Đầy đủ trường thông tin: Loại kỳ chấm (Hết phần / Thu hoạch / Tốt nghiệp /
 *     KLTN), Lớp, Môn/Học phần, Ngày chấm, Số bài, Số người chấm, Số lượt chấm,
 *     Hệ số (4–6, 8–10, 1,0–1,5...), Số QĐ/DS phân công, Ô chèn Link & Ô tải lên
 *     tệp Quyết định/danh sách phân công (tự nén ảnh, kiểm soát dung lượng an toàn
 *     cho Google Sheets, xem trước trực tiếp trong App).
 *  4. Tự động tương thích schema dữ liệu state.logs của index.html để cộng thẳng
 *     vào Tổng quan, 4 Biểu mẫu A4 Số liệu chi tiết, Nhân sự & Chuông duyệt 🔔.
 *  5. Bảng tổng hợp Giờ quy đổi chấm thi + nút Xuất Excel (.xls) ngay trong
 *     mục TỰ NHẬP GIỜ CÁ NHÂN.
 * =========================================================================
 */
(function () {
    'use strict';

    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);
    const MAX_UPLOAD_BYTES = 900 * 1024; // Giới hạn 900 KB sau nén để đồng bộ Google Sheets luôn mượt
    const IMG_MAX_WIDTH = 1280;
    const IMG_QUALITY = 0.72;

    // Cấu hình chuẩn 6 quy định chấm thi theo QĐ 988-QĐ/HVCTQG
    const QD_RULES = [
        {
            key: 'a',
            code: 'a)',
            shortTitle: 'Thi viết (4–6 bài)',
            title: 'Chấm thi viết (Hết phần / Tốt nghiệp)',
            regulation: 'Chấm từ 4 đến 6 bài thi viết tính 1,0 giờ chuẩn/lượt (quy định chấm 2 lượt, mỗi lượt 1 người).',
            itemLabel: 'Tổng số bài thi viết',
            itemUnit: 'bài',
            defaultCategory: 'Chấm thi',
            allowedCategories: ['Chấm thi', 'Chấm thi TN'],
            factorMode: 'divisor', // Giờ = (N / G * R) / factor
            factorLabel: 'Hệ số quy đổi (4 – 6 bài = 1,0 giờ/lượt)',
            factorMin: 4,
            factorMax: 6,
            factorStep: 0.5,
            defaultFactor: 4,
            presets: [4, 5, 6],
            lockedFactor: false,
            defaultRounds: 2,
            defaultGraders: 2
        },
        {
            key: 'b',
            code: 'b)',
            shortTitle: 'Vấn đáp (0,5h/HV)',
            title: 'Chấm thi vấn đáp',
            regulation: '1 học viên tính 0,5 giờ chuẩn/người (tương đương hệ số chia = 2).',
            itemLabel: 'Tổng số học viên thi vấn đáp',
            itemUnit: 'học viên',
            defaultCategory: 'Chấm thi',
            allowedCategories: ['Chấm thi', 'Chấm thi TN'],
            factorMode: 'multiplier', // Giờ = (N / G * R) * 0.5
            factorLabel: 'Định mức cố định (0,5 giờ chuẩn / học viên)',
            factorMin: 0.5,
            factorMax: 0.5,
            factorStep: 0.5,
            defaultFactor: 0.5,
            presets: [0.5],
            lockedFactor: true,
            defaultRounds: 1,
            defaultGraders: 1
        },
        {
            key: 'c',
            code: 'c)',
            shortTitle: 'Trắc nghiệm (8–10 bài)',
            title: 'Chấm thi trắc nghiệm',
            regulation: 'Chấm từ 8 đến 10 bài thi trắc nghiệm tính 1,0 giờ chuẩn/người.',
            itemLabel: 'Tổng số bài trắc nghiệm',
            itemUnit: 'bài',
            defaultCategory: 'Chấm thi',
            allowedCategories: ['Chấm thi', 'Chấm thi TN'],
            factorMode: 'divisor',
            factorLabel: 'Hệ số quy đổi (8 – 10 bài = 1,0 giờ/người)',
            factorMin: 8,
            factorMax: 10,
            factorStep: 1,
            defaultFactor: 8,
            presets: [8, 9, 10],
            lockedFactor: false,
            defaultRounds: 1,
            defaultGraders: 1
        },
        {
            key: 'd',
            code: 'd)',
            shortTitle: 'Thi theo nhóm (1–1,5h)',
            title: 'Chấm bài thi theo nhóm',
            regulation: 'Chấm bài thi theo nhóm được tính từ 1,0 đến 1,5 giờ chuẩn/nhóm.',
            itemLabel: 'Tổng số nhóm bài thi',
            itemUnit: 'nhóm',
            defaultCategory: 'Chấm thi',
            allowedCategories: ['Chấm thi', 'Chấm thi TN'],
            factorMode: 'multiplier',
            factorLabel: 'Định mức quy đổi (1,0 – 1,5 giờ chuẩn / nhóm)',
            factorMin: 1.0,
            factorMax: 1.5,
            factorStep: 0.1,
            defaultFactor: 1.0,
            presets: [1.0, 1.25, 1.5],
            lockedFactor: false,
            defaultRounds: 1,
            defaultGraders: 1
        },
        {
            key: 'dd',
            code: 'đ)',
            shortTitle: 'Thu hoạch NCTT (4 bài)',
            title: 'Chấm bài thu hoạch nghiên cứu thực tế (NCTT)',
            regulation: 'Chấm 4 bài thu hoạch nghiên cứu thực tế tính 1,0 giờ chuẩn/lượt (quy định chấm 2 lượt, mỗi lượt 1 người).',
            itemLabel: 'Tổng số bài thu hoạch NCTT',
            itemUnit: 'bài thu hoạch',
            defaultCategory: 'Chấm Thu hoạch',
            allowedCategories: ['Chấm Thu hoạch'],
            factorMode: 'divisor',
            factorLabel: 'Hệ số cố định (4 bài = 1,0 giờ chuẩn/lượt)',
            factorMin: 4,
            factorMax: 4,
            factorStep: 1,
            defaultFactor: 4,
            presets: [4],
            lockedFactor: true,
            defaultRounds: 2,
            defaultGraders: 2
        },
        {
            key: 'e',
            code: 'e)',
            shortTitle: 'Khóa luận TN (2,0h/KL)',
            title: 'Chấm khóa luận tốt nghiệp (KLTN)',
            regulation: '1 khóa luận tốt nghiệp tính 2,0 giờ chuẩn/lượt (quy định chấm 2 lượt, mỗi lượt 1 người).',
            itemLabel: 'Tổng số khóa luận tốt nghiệp',
            itemUnit: 'khóa luận',
            defaultCategory: 'Chấm KLTN',
            allowedCategories: ['Chấm KLTN'],
            factorMode: 'multiplier',
            factorLabel: 'Định mức cố định (2,0 giờ chuẩn / khóa luận / lượt)',
            factorMin: 2.0,
            factorMax: 2.0,
            factorStep: 0.5,
            defaultFactor: 2.0,
            presets: [2.0],
            lockedFactor: true,
            defaultRounds: 2,
            defaultGraders: 2
        }
    ];

    const CATEGORY_LABELS = {
        'Chấm thi': 'Chấm thi Hết học phần',
        'Chấm thi TN': 'Chấm thi Tốt nghiệp',
        'Chấm Thu hoạch': 'Chấm Thu hoạch NCTT',
        'Chấm KLTN': 'Chấm Khóa luận tốt nghiệp'
    };

    const QD_GROUPS = new Set(['Chấm thi', 'Chấm thi TN', 'Chấm Thu hoạch', 'Chấm KLTN']);

    let isQdInitialized = false;
    let isEnhancingLogs = false;
    let activeEditLogId = null;
    let activeRuleKey = 'a';
    let stagedFile = null; // { name, type, size, dataUrl }
    let detectedSchema = null;
    let logsObserverTimer = null;

    // =========================================================================
    // 1. TIỆN ÍCH CHUNG (ĐỊNH DẠNG SỐ, BẢO MẬT URL, PHÁT HIỆN SCHEMA LÕI)
    // =========================================================================
    function getRuleByKey(key) {
        return QD_RULES.find(r => r.key === key) || QD_RULES[0];
    }

    function fmtNumVN(val, digits) {
        const num = Number(val);
        if (!isFinite(num)) return '0';
        const d = typeof digits === 'number' ? digits : 2;
        const fixed = (Math.round(num * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);
        return fixed.replace(/\.?0+$/, '').replace('.', ',') || '0';
    }

    function fmtFileSize(bytes) {
        const b = Number(bytes) || 0;
        if (b < 1024) return b + ' B';
        if (b < 1024 * 1024) return (b / 1024).toFixed(1).replace('.', ',') + ' KB';
        return (b / (1024 * 1024)).toFixed(2).replace('.', ',') + ' MB';
    }

    function sanitizeHttpUrl(raw) {
        const s = String(raw || '').trim();
        if (!s) return '';
        if (/^https?:\/\//i.test(s)) return s;
        if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\/|$)/i.test(s)) return 'https://' + s;
        return '';
    }

    /**
     * Tự động phát hiện tên trường dữ liệu của state.logs trong index.html
     * để cộng giờ chính xác 100% vào Tổng quan, 4 Biểu mẫu A4 & Nhân sự
     */
    function detectLogSchema(APP) {
        if (detectedSchema) return detectedSchema;
        const schema = {
            hoursKey: 'qty',
            detailKey: 'detail',
            proofUrlKey: 'proofUrl',
            proofNameKey: 'proofFileName',
            proofDataKey: 'proofFileData',
            docNoKey: 'docNo',
            hasUnitKey: true
        };
        try {
            const statsSrc = typeof APP.computeLecturerStats === 'function'
                ? Function.prototype.toString.call(APP.computeLecturerStats)
                : '';
            const renderSrc = typeof window.renderLogs === 'function'
                ? Function.prototype.toString.call(window.renderLogs)
                : '';
            const combined = statsSrc + '\n' + renderSrc;

            // Ưu tiên kiểm tra hàm tính thống kê gốc
            if (/\.\s*qty\b/.test(statsSrc)) schema.hoursKey = 'qty';
            else if (/\.\s*hours\b/.test(statsSrc)) schema.hoursKey = 'hours';
            else if (/\.\s*amount\b/.test(statsSrc)) schema.hoursKey = 'amount';
            else if (/\.\s*value\b/.test(statsSrc)) schema.hoursKey = 'value';
            else if (/\.\s*qty\b/.test(renderSrc)) schema.hoursKey = 'qty';
            else if (/\.\s*hours\b/.test(renderSrc)) schema.hoursKey = 'hours';

            if (/\bproofLink\b/.test(combined)) schema.proofUrlKey = 'proofLink';
            else if (/\bproofUrl\b/.test(combined)) schema.proofUrlKey = 'proofUrl';
            else if (/\bproof_url\b/.test(combined)) schema.proofUrlKey = 'proof_url';

            if (/\bproofFileData\b/.test(combined)) schema.proofDataKey = 'proofFileData';
            else if (/\bproofData\b/.test(combined)) schema.proofDataKey = 'proofData';
            else if (/\bproofFile\b/.test(combined)) schema.proofDataKey = 'proofFile';

            if (/\bproofFileName\b/.test(combined)) schema.proofNameKey = 'proofFileName';
            else if (/\bproofName\b/.test(combined)) schema.proofNameKey = 'proofName';
            else if (/\bfileName\b/.test(combined)) schema.proofNameKey = 'fileName';

            if (/\bproofRef\b/.test(combined)) schema.docNoKey = 'proofRef';
            else if (/\bdocNo\b/.test(combined)) schema.docNoKey = 'docNo';
            else if (/\bproofText\b/.test(combined)) schema.docNoKey = 'proofText';

            // Nếu đã có bản ghi mẫu trong state.logs thì ưu tiên tuyệt đối theo bản ghi thật
            const st = APP.getState();
            const sample = st && Array.isArray(st.logs) && st.logs.length ? st.logs[0] : null;
            if (sample && typeof sample === 'object') {
                if ('qty' in sample) schema.hoursKey = 'qty';
                else if ('hours' in sample) schema.hoursKey = 'hours';
                else if ('amount' in sample) schema.hoursKey = 'amount';

                if ('detail' in sample) schema.detailKey = 'detail';
                else if ('note' in sample) schema.detailKey = 'note';

                if ('proofLink' in sample) schema.proofUrlKey = 'proofLink';
                else if ('proofUrl' in sample) schema.proofUrlKey = 'proofUrl';

                if ('proofFileData' in sample) schema.proofDataKey = 'proofFileData';
                else if ('proofData' in sample) schema.proofDataKey = 'proofData';

                if ('proofFileName' in sample) schema.proofNameKey = 'proofFileName';
                else if ('proofName' in sample) schema.proofNameKey = 'proofName';

                if ('proofRef' in sample) schema.docNoKey = 'proofRef';
                else if ('docNo' in sample) schema.docNoKey = 'docNo';
            }
        } catch (err) {
            console.warn('[addon-quydoi.js] Không quét được schema tự động, dùng mặc định:', err);
        }
        detectedSchema = schema;
        return schema;
    }

    /**
     * Tính toán chính xác Giờ quy đổi theo công thức QĐ 988:
     *   - Hệ số chia (a, c, đ):  (Tổng số bài / Số người * Số lượt) / Hệ số
     *   - Định mức nhân (b, d, e): (Tổng số bài / Số người * Số lượt) * Định mức giờ
     */
    function computeConversion(params) {
        const rule = getRuleByKey(params.ruleKey);
        const totalPapers = Math.max(0, Number(params.totalPapers) || 0);
        const gradersCount = Math.max(1, Number(params.gradersCount) || 1);
        const rounds = Math.max(1, Number(params.rounds) || 1);
        let factor = Number(params.factor);
        if (!isFinite(factor) || factor <= 0) factor = rule.defaultFactor;

        const roundsPerPerson = (totalPapers / gradersCount) * rounds;
        let personalRaw = 0;
        let teamRaw = 0;
        let formulaText = '';
        let outOfRange = false;

        if (!rule.lockedFactor && (factor < rule.factorMin || factor > rule.factorMax)) {
            outOfRange = true;
        }

        if (rule.factorMode === 'divisor') {
            personalRaw = roundsPerPerson / factor;
            teamRaw = (totalPapers * rounds) / factor;
            formulaText = `(${fmtNumVN(totalPapers, 1)} ÷ ${fmtNumVN(gradersCount, 0)} × ${fmtNumVN(rounds, 0)}) ÷ ${fmtNumVN(factor, 2)}`;
        } else {
            personalRaw = roundsPerPerson * factor;
            teamRaw = (totalPapers * rounds) * factor;
            formulaText = `(${fmtNumVN(totalPapers, 1)} ÷ ${fmtNumVN(gradersCount, 0)} × ${fmtNumVN(rounds, 0)}) × ${fmtNumVN(factor, 2)}`;
        }

        const personalHours = Math.round(personalRaw * 100) / 100;
        const totalTeamHours = Math.round(teamRaw * 100) / 100;

        return {
            rule,
            totalPapers,
            gradersCount,
            rounds,
            factor,
            roundsPerPerson: Math.round(roundsPerPerson * 100) / 100,
            personalHours,
            totalTeamHours,
            formulaText,
            fullFormulaText: `${formulaText} = ${fmtNumVN(personalHours, 2)} giờ chuẩn`,
            outOfRange
        };
    }

    /**
     * Nén ảnh chụp từ điện thoại bằng Canvas trước khi lưu
     */
    function compressImageToDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
                img.onload = () => {
                    try {
                        let w = img.naturalWidth || img.width;
                        let h = img.naturalHeight || img.height;
                        if (w > IMG_MAX_WIDTH) {
                            h = Math.round((h * IMG_MAX_WIDTH) / w);
                            w = IMG_MAX_WIDTH;
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(img, 0, 0, w, h);
                        const dataUrl = canvas.toDataURL('image/jpeg', IMG_QUALITY);
                        const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
                        resolve({ dataUrl, approxBytes, mime: 'image/jpeg' });
                    } catch (e) {
                        reject(e);
                    }
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Không đọc được tệp đính kèm.'));
            reader.onload = () => resolve(String(reader.result || ''));
            reader.readAsDataURL(file);
        });
    }

    function dataUrlToBlob(dataUrl) {
        const parts = String(dataUrl || '').split(',');
        if (parts.length < 2) return null;
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
        const bin = atob(parts[1]);
        const len = bin.length;
        const arr = new Uint8Array(len);
        for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
        return new Blob([arr], { type: mime });
    }

    // =========================================================================
    // 2. BỘ GIAO DIỆN CSS ĐỒNG BỘ TONE MÀU ĐỎ ĐÔ — VÀNG ĐỒNG — NAVY
    // =========================================================================
    function injectQdStyles() {
        if (document.getElementById('addon-quydoi-css')) return;
        const style = document.createElement('style');
        style.id = 'addon-quydoi-css';
        style.textContent = `
            .qd-summary-panel {
                border: 1.5px solid #E2E8F0;
                border-top: 3px solid var(--red, #8B1A1A);
                border-radius: 10px;
                background: #FFFFFF;
                margin-bottom: 14px;
                overflow: hidden;
            }
            .qd-summary-head {
                background: linear-gradient(90deg, #FEF2F2 0%, #FFFBEB 100%);
                border-bottom: 1px solid #E2E8F0;
                padding: 10px 14px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .qd-summary-title {
                font-size: 13.5px;
                font-weight: 800;
                color: var(--red, #8B1A1A);
            }
            .qd-kpi-row {
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                border-bottom: 1px solid #E2E8F0;
            }
            .qd-kpi-item {
                padding: 10px 12px;
                border-right: 1px solid #E2E8F0;
                min-width: 0;
            }
            .qd-kpi-item:last-child { border-right: none; }
            .qd-kpi-lbl {
                font-size: 10.5px;
                font-weight: 700;
                color: #64748B;
                text-transform: uppercase;
                letter-spacing: 0.25px;
            }
            .qd-kpi-val {
                font-size: 19px;
                font-weight: 800;
                color: #0F172A;
                margin-top: 2px;
                line-height: 1.2;
            }
            .qd-kpi-val.is-main { color: var(--red, #8B1A1A); }
            .qd-kpi-sub {
                font-size: 11px;
                color: #64748B;
                margin-top: 1px;
            }
            .qd-summary-foot {
                padding: 8px 14px;
                background: #F8FAFC;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                font-size: 12px;
                color: #475569;
            }

            /* Modal tính Giờ quy đổi */
            .modal-box.qd-modal-wide {
                max-width: 760px !important;
            }
            .qd-rule-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 7px;
                margin-bottom: 10px;
            }
            .qd-rule-card {
                border: 1.5px solid #CBD5E1;
                background: #F8FAFC;
                border-radius: 9px;
                padding: 8px 9px;
                text-align: left;
                cursor: pointer;
                transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
            }
            .qd-rule-card:hover {
                border-color: var(--red, #8B1A1A);
                background: #FEF2F2;
            }
            .qd-rule-card.active {
                border-color: var(--red, #8B1A1A);
                background: #FEF2F2;
                box-shadow: 0 0 0 2px rgba(139, 26, 26, 0.14);
            }
            .qd-rule-code {
                font-size: 11px;
                font-weight: 800;
                color: var(--red, #8B1A1A);
            }
            .qd-rule-name {
                font-size: 12px;
                font-weight: 700;
                color: #0F172A;
                margin-top: 1px;
                line-height: 1.25;
            }
            .qd-reg-box {
                background: #FFFBEB;
                border: 1px solid #FDE68A;
                border-left: 3.5px solid #D97706;
                border-radius: 7px;
                padding: 7px 10px;
                font-size: 12px;
                color: #78350F;
                margin-bottom: 12px;
                line-height: 1.4;
            }
            .qd-form-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 10px;
                margin-bottom: 12px;
            }
            .qd-calc-grid {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 8px;
                margin-bottom: 10px;
            }
            .qd-preset-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
                margin-top: 5px;
            }
            .qd-preset-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #1E293B;
                border-radius: 999px;
                padding: 2px 9px;
                font-size: 11.5px;
                font-weight: 700;
            }
            .qd-preset-btn:hover {
                border-color: var(--red, #8B1A1A);
                color: var(--red, #8B1A1A);
            }
            .qd-preset-btn.active {
                background: var(--red, #8B1A1A);
                border-color: var(--red, #8B1A1A);
                color: #FFFFFF;
            }
            .qd-result-card {
                background: linear-gradient(125deg, #0F172A 0%, #1E293B 100%);
                border: 1.5px solid #D4AF37;
                border-radius: 10px;
                padding: 12px 15px;
                color: #FFFFFF;
                margin-bottom: 12px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
            }
            .qd-result-main {
                font-size: 25px;
                font-weight: 800;
                color: #FDE68A;
                line-height: 1.15;
            }
            .qd-result-formula {
                font-size: 12.5px;
                color: #E2E8F0;
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                margin-top: 3px;
            }
            .qd-result-side {
                text-align: right;
                font-size: 11.5px;
                color: #CBD5E1;
                line-height: 1.5;
            }
            .qd-warn-inline {
                display: none;
                background: #FEF2F2;
                border: 1px solid #FCA5A5;
                color: #991B1B;
                border-radius: 7px;
                padding: 6px 10px;
                font-size: 12px;
                font-weight: 600;
                margin-bottom: 10px;
            }
            .qd-warn-inline.show { display: block; }

            /* Khối đính kèm Quyết định / Danh sách phân công */
            .qd-evidence-box {
                background: #F8FAFC;
                border: 1px dashed #94A3B8;
                border-radius: 10px;
                padding: 11px 12px;
                margin-bottom: 12px;
            }
            .qd-evidence-title {
                font-size: 12.5px;
                font-weight: 800;
                color: #0F172A;
                margin-bottom: 8px;
            }
            .qd-upload-grid {
                display: grid;
                grid-template-columns: 1.15fr 1fr;
                gap: 10px;
                margin-top: 8px;
            }
            .qd-file-drop {
                background: #FFFFFF;
                border: 1.5px solid #CBD5E1;
                border-radius: 8px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 6px;
            }
            .qd-file-chip {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                background: #ECFDF5;
                border: 1px solid #6EE7B7;
                border-radius: 7px;
                padding: 5px 8px;
                font-size: 11.5px;
                color: #065F46;
            }
            .qd-row-meta {
                margin-top: 4px;
                padding: 4px 7px;
                border-radius: 6px;
                background: #FFFBEB;
                border: 1px solid #FDE68A;
                font-size: 11px;
                color: #78350F;
                line-height: 1.4;
            }
            .qd-proof-chip {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                margin: 2px 3px 2px 0;
                padding: 2px 7px;
                border-radius: 6px;
                font-size: 11px;
                font-weight: 700;
                border: 1px solid #93C5FD;
                background: #EFF6FF;
                color: #1D4ED8;
                text-decoration: none;
                cursor: pointer;
            }
            .qd-proof-chip.is-file {
                border-color: #6EE7B7;
                background: #ECFDF5;
                color: #047857;
            }

            /* Overlay xem trước tệp đính kèm độc lập (không làm mất form đang nhập) */
            .qd-preview-overlay {
                position: fixed;
                inset: 0;
                z-index: 1200;
                background: rgba(15, 23, 42, 0.78);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .qd-preview-overlay.open { display: flex; }
            .qd-preview-box {
                width: 100%;
                max-width: 900px;
                max-height: 90vh;
                background: #FFFFFF;
                border-radius: 12px;
                border-top: 3px solid #D4AF37;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
            }
            .qd-preview-head {
                background: #0F172A;
                color: #FFFFFF;
                padding: 10px 14px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .qd-preview-body {
                flex: 1;
                min-height: 240px;
                max-height: 76vh;
                overflow: auto;
                background: #E2E8F0;
                padding: 12px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .qd-preview-body img {
                max-width: 100%;
                height: auto;
                border-radius: 6px;
                background: #FFFFFF;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.16);
            }
            .qd-preview-body iframe {
                width: 100%;
                height: 70vh;
                border: none;
                border-radius: 6px;
                background: #FFFFFF;
            }

            /* Banner gợi ý ngay trong form Tự nhập giờ gốc */
            .qd-hint-banner {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: linear-gradient(90deg, #FEF2F2 0%, #FFFBEB 100%);
                border: 1.5px solid #F59E0B;
                border-radius: 9px;
                padding: 9px 11px;
                margin-bottom: 12px;
                font-size: 12px;
                color: #78350F;
            }

            @media (max-width: 768px) {
                .qd-kpi-row {
                    grid-template-columns: repeat(2, 1fr);
                }
                .qd-kpi-item {
                    border-bottom: 1px solid #E2E8F0;
                }
                .qd-kpi-item:nth-child(2n) { border-right: none; }
                .qd-kpi-item:last-child {
                    grid-column: 1 / -1;
                    border-right: none;
                    border-bottom: none;
                }
                .qd-rule-grid {
                    grid-template-columns: repeat(2, 1fr);
                }
                .qd-form-grid, .qd-calc-grid, .qd-upload-grid {
                    grid-template-columns: 1fr;
                }
                .qd-calc-grid {
                    grid-template-columns: repeat(2, 1fr);
                }
                .qd-result-side {
                    text-align: left;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function ensurePreviewOverlayDOM() {
        if (document.getElementById('qd-file-preview-overlay')) return;
        const ov = document.createElement('div');
        ov.id = 'qd-file-preview-overlay';
        ov.className = 'qd-preview-overlay no-print';
        ov.onclick = function (ev) {
            if (ev.target === ov) window.qdClosePreview();
        };
        ov.innerHTML = `
            <div class="qd-preview-box">
                <div class="qd-preview-head">
                    <strong id="qd-preview-title" style="font-size:13.5px; color:#FEF08A; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Xem tệp đính kèm</strong>
                    <div style="display:flex; gap:6px; flex-shrink:0;">
                        <a id="qd-preview-download" class="btn btn-sm btn-green" style="text-decoration:none;" download>⬇ Tải về</a>
                        <button type="button" class="btn btn-sm" onclick="qdClosePreview()">✕ Đóng</button>
                    </div>
                </div>
                <div class="qd-preview-body" id="qd-preview-body"></div>
            </div>
        `;
        document.body.appendChild(ov);
    }

    // =========================================================================
    // 3. KHỞI TẠO & GẮN VÀO HỆ THỐNG (window.KHOA_APP)
    // =========================================================================
    function initQuyDoiAddon() {
        if (isQdInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function') {
            console.warn('[addon-quydoi.js] Chưa tìm thấy window.KHOA_APP.');
            return;
        }
        isQdInitialized = true;

        const {
            getState, saveState, openModal, closeModal, showToast, esc,
            formatDateLocalISO, fmtDateVN, fmtShortDateVN,
            getCurrentUser, isAdminOrTechSupport, renderAll
        } = APP;

        const schema = detectLogSchema(APP);

        injectQdStyles();
        ensurePreviewOverlayDOM();

        function isCoreLecturer(l) {
            return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        }

        function getCoreLecturers() {
            const st = getState();
            return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
        }

        function canSelectAnyLecturer() {
            const u = getCurrentUser();
            const st = getState();
            return !!(u && (u.isHead || u.id === 'GV01' || (u.isTech && st && st.techSupportMode) || isAdminOrTechSupport(u)));
        }

        function getLogHours(lg) {
            if (!lg) return 0;
            if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
                return Number(lg.qdCalc.personalHours);
            }
            return Number(lg[schema.hoursKey]) || Number(lg.qty) || Number(lg.hours) || 0;
        }

        // =====================================================================
        // 4. CHÈN NÚT MỞ NHANH & BẢNG TỔNG HỢP GIỜ QUY ĐỔI TRONG TAB TỰ NHẬP
        // =====================================================================
        function ensureButtonsAndPanelDOM() {
            // 1. Nút trong toolbar Tab TỔNG QUAN
            const ovToolbar = document.querySelector('#tab-overview .section-head .toolbar');
            if (ovToolbar && !document.getElementById('btn-qd-open-overview')) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-qd-open-overview';
                btn.className = 'btn btn-amber';
                btn.innerHTML = '🧮 Chấm thi (QĐ 988)';
                btn.onclick = () => openQuyDoiModal('a', null);
                ovToolbar.appendChild(btn);
            }

            // 2. Nút trong toolbar Tab TỰ NHẬP GIỜ CÁ NHÂN
            const logsToolbar = document.querySelector('#tab-logs .section-head .toolbar');
            if (logsToolbar && !document.getElementById('btn-qd-open-logs')) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-qd-open-logs';
                btn.className = 'btn btn-amber';
                btn.innerHTML = '🧮 Tính giờ Chấm thi (QĐ 988)';
                btn.onclick = () => openQuyDoiModal('a', null);
                const addBtn = logsToolbar.querySelector('.btn-primary');
                if (addBtn) logsToolbar.insertBefore(btn, addBtn);
                else logsToolbar.appendChild(btn);
            }

            // 3. Khung thống kê nhanh Giờ quy đổi Chấm thi ngay phía trên bảng nhật ký
            const logsTab = document.getElementById('tab-logs');
            const logsPanel = logsTab ? logsTab.querySelector('.panel') : null;
            if (logsTab && logsPanel && !document.getElementById('qd-summary-panel')) {
                const box = document.createElement('div');
                box.id = 'qd-summary-panel';
                box.className = 'qd-summary-panel';
                logsTab.insertBefore(box, logsPanel);
            }
        }

        function renderQdSummaryPanel() {
            ensureButtonsAndPanelDOM();
            const box = document.getElementById('qd-summary-panel');
            if (!box) return;

            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const filterGvEl = document.getElementById('log-filter-gv');
            const canAll = canSelectAnyLecturer();
            const scopeGv = (canAll && filterGvEl) ? (filterGvEl.value || 'ALL') : u.id;

            const coreIds = new Set(getCoreLecturers().map(l => l.id));
            const matching = (st.logs || []).filter(lg => {
                if (!lg || !QD_GROUPS.has(lg.group)) return false;
                if (!coreIds.has(lg.gvId)) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            let hHetPhan = 0, hThuHoach = 0, hTotNghiep = 0, hKltn = 0;
            let cntHetPhan = 0, cntThuHoach = 0, cntTotNghiep = 0, cntKltn = 0;
            let hPending = 0;

            matching.forEach(lg => {
                const hrs = getLogHours(lg);
                if (lg.group === 'Chấm thi') { hHetPhan += hrs; cntHetPhan++; }
                else if (lg.group === 'Chấm Thu hoạch') { hThuHoach += hrs; cntThuHoach++; }
                else if (lg.group === 'Chấm thi TN') { hTotNghiep += hrs; cntTotNghiep++; }
                else if (lg.group === 'Chấm KLTN') { hKltn += hrs; cntKltn++; }
                if (lg.status !== 'Đã duyệt') hPending += hrs;
            });

            const total = hHetPhan + hThuHoach + hTotNghiep + hKltn;
            const scopeText = scopeGv === 'ALL'
                ? 'Toàn Khoa (13 GV cơ hữu)'
                : ((getCoreLecturers().find(l => l.id === scopeGv) || u).name || '');

            box.innerHTML = `
                <div class="qd-summary-head">
                    <div>
                        <div class="qd-summary-title">🧮 GIỜ QUY ĐỔI CHẤM THI (Căn cứ QĐ 988-QĐ/HVCTQG)</div>
                        <div style="font-size:11.5px; color:#64748B;">Phạm vi: <strong>${esc(scopeText)}</strong> • Tự động tính cho mục a–e kèm đính kèm QĐ/DS phân công</div>
                    </div>
                    <div class="toolbar">
                        <button type="button" class="btn btn-sm btn-primary" onclick="openQuyDoiModal('a', null)">+ Chấm thi Hết phần</button>
                        <button type="button" class="btn btn-sm btn-blue" onclick="openQuyDoiModal('dd', null)">+ Chấm Thu hoạch</button>
                        <button type="button" class="btn btn-sm btn-amber" onclick="openQuyDoiModal('e', null)">+ Chấm KLTN</button>
                        <button type="button" class="btn btn-sm btn-green" onclick="qdExportExcel()">⬇ Xuất Excel</button>
                    </div>
                </div>
                <div class="qd-kpi-row">
                    <div class="qd-kpi-item">
                        <div class="qd-kpi-lbl">Chấm thi Hết phần</div>
                        <div class="qd-kpi-val">${fmtNumVN(hHetPhan, 2)}h</div>
                        <div class="qd-kpi-sub">${cntHetPhan} đợt (a, b, c, d)</div>
                    </div>
                    <div class="qd-kpi-item">
                        <div class="qd-kpi-lbl">Chấm Thu hoạch NCTT</div>
                        <div class="qd-kpi-val">${fmtNumVN(hThuHoach, 2)}h</div>
                        <div class="qd-kpi-sub">${cntThuHoach} đợt (đ: 4 bài/1h)</div>
                    </div>
                    <div class="qd-kpi-item">
                        <div class="qd-kpi-lbl">Chấm thi Tốt nghiệp</div>
                        <div class="qd-kpi-val">${fmtNumVN(hTotNghiep, 2)}h</div>
                        <div class="qd-kpi-sub">${cntTotNghiep} đợt (a, b, c, d)</div>
                    </div>
                    <div class="qd-kpi-item">
                        <div class="qd-kpi-lbl">Chấm Khóa luận TN</div>
                        <div class="qd-kpi-val">${fmtNumVN(hKltn, 2)}h</div>
                        <div class="qd-kpi-sub">${cntKltn} đợt (e: 2h/KL/lượt)</div>
                    </div>
                    <div class="qd-kpi-item" style="background:#FEF2F2;">
                        <div class="qd-kpi-lbl" style="color:#991B1B;">Tổng giờ chấm thi</div>
                        <div class="qd-kpi-val is-main">${fmtNumVN(total, 2)}h</div>
                        <div class="qd-kpi-sub">${hPending > 0 ? `Chờ duyệt: ${fmtNumVN(hPending, 2)}h` : `${matching.length} bản ghi`}</div>
                    </div>
                </div>
                <div class="qd-summary-foot">
                    <span><strong>Công thức chuẩn:</strong> (Tổng số bài ÷ Số người chấm × Số lượt chấm) ÷ Hệ số &nbsp;|&nbsp; <em>Riêng b (0,5h/HV), d (1,0–1,5h/nhóm), e (2,0h/KL): nhân định mức giờ</em></span>
                    <button type="button" class="btn btn-sm" onclick="qdQuickFilterExamLogs()">🔍 Lọc riêng mục Chấm thi</button>
                </div>
            `;
        }

        function qdQuickFilterExamLogs() {
            const sel = document.getElementById('log-filter-group');
            if (sel) {
                sel.value = 'Chấm thi';
                sel.dispatchEvent(new Event('change'));
                showToast('Đang lọc hạng mục "Chấm thi". Chọn lại "Tất cả hạng mục" để xem toàn bộ.');
            }
        }

        // =====================================================================
        // 5. LÀM ĐẸP DÒNG DỮ LIỆU TRONG #logs-table-body (CHI TIẾT, TỆP QĐ & SỬA)
        // =====================================================================
        function enhanceLogsTableRows() {
            if (isEnhancingLogs) return;
            const tbody = document.getElementById('logs-table-body');
            if (!tbody) return;
            const st = getState();
            if (!st || !Array.isArray(st.logs)) return;

            isEnhancingLogs = true;
            try {
                const qdLogs = st.logs.filter(l => l && l.qdCalc && l.id);
                if (!qdLogs.length) return;

                const rows = Array.from(tbody.querySelectorAll('tr'));
                rows.forEach(tr => {
                    if (tr.getAttribute('data-qd-enhanced') === '1') return;

                    // Tìm đúng bản ghi log thông qua thuộc tính onclick chứa id trên nút xóa/duyệt
                    const html = tr.innerHTML || '';
                    const matched = qdLogs.find(l => html.includes(`'${l.id}'`) || html.includes(`"${l.id}"`));
                    if (!matched) return;

                    tr.setAttribute('data-qd-enhanced', '1');
                    const qd = matched.qdCalc;
                    const tds = tr.querySelectorAll('td');
                    if (tds.length < 8) return;

                    // Bổ sung hộp chi tiết công thức ngay dưới cột "Nội dung chi tiết" (cột 4, index 3)
                    const detailCell = tds[3];
                    const ruleObj = getRuleByKey(qd.ruleKey);
                    const metaDiv = document.createElement('div');
                    metaDiv.className = 'qd-row-meta';
                    metaDiv.innerHTML = `
                        <div><strong>${esc(ruleObj.code)} ${esc(ruleObj.shortTitle)}</strong>${qd.className ? ` • Lớp: <strong>${esc(qd.className)}</strong>` : ''}</div>
                        <div>${fmtNumVN(qd.totalPapers, 1)} ${esc(ruleObj.itemUnit)} • ${fmtNumVN(qd.gradersCount, 0)} người • ${fmtNumVN(qd.rounds, 0)} lượt • ${ruleObj.factorMode === 'divisor' ? 'Hệ số ' : 'Định mức '}${fmtNumVN(qd.factor, 2)}</div>
                        <div><code>${esc(qd.formulaText)} = ${fmtNumVN(qd.personalHours, 2)}h</code></div>
                    `;
                    detailCell.appendChild(metaDiv);

                    // Bổ sung chip Link + Tệp QĐ/DS phân công vào cột "Minh chứng" (cột 5, index 4)
                    const proofCell = tds[4];
                    const chips = [];
                    if (qd.decisionNo) {
                        chips.push(`<div style="font-size:11px; font-weight:700; color:#334155; margin-bottom:2px;">📄 ${esc(qd.decisionNo)}</div>`);
                    }
                    const safeUrl = sanitizeHttpUrl(qd.proofUrl);
                    if (safeUrl) {
                        chips.push(`<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="qd-proof-chip">↗ Link QĐ/DS</a>`);
                    }
                    if (qd.proofFileData) {
                        chips.push(`<button type="button" class="qd-proof-chip is-file" onclick="qdPreviewExistingLogFile('${esc(matched.id)}')">📎 ${esc((qd.proofFileName || 'Xem tệp').slice(0, 22))}</button>`);
                    }
                    if (chips.length) {
                        const proofWrap = document.createElement('div');
                        proofWrap.innerHTML = chips.join('');
                        proofCell.appendChild(proofWrap);
                    }

                    // Đảm bảo cột "Số lượng" hiển thị chuẩn "X giờ"
                    const qtyCell = tds[5];
                    if (qtyCell && /0\b/.test((qtyCell.textContent || '').trim()) && qd.personalHours > 0) {
                        qtyCell.innerHTML = `<strong>${fmtNumVN(qd.personalHours, 2)} giờ</strong>`;
                    }

                    // Chèn nút "✏️ Sửa" vào cột "Thao tác" (cột cuối)
                    const actCell = tds[tds.length - 1];
                    const u = getCurrentUser();
                    const canEditThis = !!(u && (canSelectAnyLecturer() || (matched.gvId === u.id && matched.status !== 'Đã duyệt')));
                    if (canEditThis && !actCell.querySelector('.btn-qd-edit')) {
                        const editBtn = document.createElement('button');
                        editBtn.type = 'button';
                        editBtn.className = 'btn-icon btn-qd-edit';
                        editBtn.title = 'Mở lại & chỉnh sửa bảng tính QĐ 988';
                        editBtn.textContent = '✏️';
                        editBtn.style.marginRight = '3px';
                        editBtn.onclick = () => qdEditLog(matched.id);
                        actCell.insertBefore(editBtn, actCell.firstChild);
                    }
                });
            } catch (err) {
                console.warn('[addon-quydoi.js] Lỗi hiển thị chi tiết QĐ 988:', err);
            } finally {
                isEnhancingLogs = false;
            }
        }

        // =========================================================================
        // 6. HỘP THOẠI NHẬP / SỬA "GIỜ QUY ĐỔI CHẤM THI" (QĐ 988)
        // =========================================================================
        function setModalWideQd(isWide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('qd-modal-wide', !!isWide);
        }

        function openQuyDoiModal(defaultRuleKey, editLogObj) {
            const u = getCurrentUser();
            const st = getState();
            if (!u || !st) return;

            const isEdit = !!(editLogObj && editLogObj.qdCalc);
            activeEditLogId = isEdit ? editLogObj.id : null;
            const prev = isEdit ? editLogObj.qdCalc : null;

            activeRuleKey = (prev && prev.ruleKey) ? prev.ruleKey : (defaultRuleKey || 'a');
            const rule = getRuleByKey(activeRuleKey);

            // Nạp tệp đính kèm cũ nếu đang sửa
            stagedFile = (prev && prev.proofFileData)
                ? {
                    name: prev.proofFileName || 'quyet-dinh.pdf',
                    type: prev.proofFileType || 'application/octet-stream',
                    size: prev.proofFileSize || 0,
                    dataUrl: prev.proofFileData
                }
                : null;

            const canPickGv = canSelectAnyLecturer();
            const coreLecturers = getCoreLecturers();
            const selGvId = isEdit ? editLogObj.gvId : u.id;
            const defDate = (prev && prev.examDate) || (isEdit && editLogObj.date) || formatDateLocalISO(new Date());
            const defCat = (prev && prev.examCategory) || rule.defaultCategory;
            const defClass = (prev && prev.className) || '';
            const defSubject = (prev && prev.subject) || '';
            const defPapers = (prev && prev.totalPapers !== undefined) ? prev.totalPapers : 40;
            const defGraders = (prev && prev.gradersCount) ? prev.gradersCount : rule.defaultGraders;
            const defRounds = (prev && prev.rounds) ? prev.rounds : rule.defaultRounds;
            const defFactor = (prev && prev.factor) ? prev.factor : rule.defaultFactor;
            const defDecision = (prev && prev.decisionNo) || '';
            const defUrl = (prev && prev.proofUrl) || '';
            const defAutoApprove = isEdit ? (editLogObj.status === 'Đã duyệt') : canPickGv;

            const gvFieldHTML = canPickGv
                ? `<select class="select" id="qd-gv-id">
                    ${coreLecturers.map(l => `<option value="${esc(l.id)}" ${l.id === selGvId ? 'selected' : ''}>${esc(l.id)} — ${esc(l.name)}</option>`).join('')}
                   </select>`
                : `<input type="text" class="input" value="${esc(u.name)}" disabled style="background:#F1F5F9; font-weight:700;">
                   <input type="hidden" id="qd-gv-id" value="${esc(u.id)}">`;

            const ruleCardsHTML = QD_RULES.map(r => `
                <button type="button" class="qd-rule-card ${r.key === activeRuleKey ? 'active' : ''}" data-rkey="${r.key}" onclick="qdSelectRule('${r.key}')">
                    <div class="qd-rule-code">Mục ${esc(r.code)} QĐ 988</div>
                    <div class="qd-rule-name">${esc(r.shortTitle)}</div>
                </button>
            `).join('');

            setModalWideQd(true);
            openModal(
                isEdit ? '✏️ Chỉnh sửa Giờ quy đổi Chấm thi (QĐ 988)' : '🧮 Tự nhập Giờ quy đổi Chấm thi (QĐ 988-QĐ/HVCTQG)',
                `
                <div style="font-size:12px; font-weight:700; color:#475569; margin-bottom:6px;">
                    1. Chọn hình thức chấm theo Quy định của Học viện (a – e):
                </div>
                <div class="qd-rule-grid" id="qd-rule-grid">${ruleCardsHTML}</div>
                <div class="qd-reg-box" id="qd-reg-box"></div>

                <div style="font-size:12px; font-weight:700; color:#475569; margin-bottom:6px;">
                    2. Thông tin kỳ chấm &amp; lớp học:
                </div>
                <div class="qd-form-grid">
                    <div class="field">
                        <label>Giảng viên kê khai</label>
                        ${gvFieldHTML}
                    </div>
                    <div class="field">
                        <label>Nhóm hạng mục ghi sổ</label>
                        <select class="select" id="qd-category"></select>
                    </div>
                    <div class="field">
                        <label>Lớp học <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-class" placeholder="VD: TCLLCT Khóa 6A (CS2)" value="${esc(defClass)}">
                    </div>
                    <div class="field">
                        <label>Học phần / Môn học / Nội dung đợt chấm</label>
                        <input type="text" class="input" id="qd-subject" placeholder="VD: Học phần B.II (Đợt thi lần 1)" value="${esc(defSubject)}">
                    </div>
                    <div class="field">
                        <label>Ngày chấm / Ngày hoàn thành</label>
                        <input type="date" class="input" id="qd-date" value="${esc(defDate)}">
                    </div>
                    <div class="field">
                        <label>Ghi chú thêm (nếu có)</label>
                        <input type="text" class="input" id="qd-note" placeholder="VD: Chấm lượt 1 & lượt 2..." value="${esc((prev && prev.note) || '')}">
                    </div>
                </div>

                <div style="font-size:12px; font-weight:700; color:#475569; margin-bottom:6px;">
                    3. Thông số tự động tính Giờ quy đổi:
                </div>
                <div class="qd-calc-grid">
                    <div class="field">
                        <label id="qd-lbl-papers">Tổng số bài chấm</label>
                        <input type="number" min="0" step="1" class="input" id="qd-papers" value="${esc(defPapers)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Số người chấm</label>
                        <input type="number" min="1" step="1" class="input" id="qd-graders" value="${esc(defGraders)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Số lượt chấm</label>
                        <input type="number" min="1" max="5" step="1" class="input" id="qd-rounds" value="${esc(defRounds)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label id="qd-lbl-factor">Hệ số (4 – 6)</label>
                        <input type="number" step="0.1" class="input" id="qd-factor" value="${esc(defFactor)}" oninput="qdRecalcLive()">
                        <div class="qd-preset-row" id="qd-factor-presets"></div>
                    </div>
                </div>

                <div class="qd-warn-inline" id="qd-factor-warn"></div>

                <div class="qd-result-card">
                    <div>
                        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.5px; color:#FCD34D; font-weight:700;">Số giờ quy đổi cá nhân (tự động)</div>
                        <div class="qd-result-main" id="qd-res-hours">0 giờ chuẩn</div>
                        <div class="qd-result-formula" id="qd-res-formula"></div>
                    </div>
                    <div class="qd-result-side" id="qd-res-side"></div>
                </div>

                <div class="qd-evidence-box">
                    <div class="qd-evidence-title">4. Minh chứng: Quyết định / Danh sách phân công chấm thi</div>
                    <div class="field">
                        <label>Số hiệu &amp; Ngày Quyết định / Danh sách phân công</label>
                        <input type="text" class="input" id="qd-decision-no" placeholder="VD: QĐ số 125-QĐ/TCT ngày 15/01/2027 (hoặc DS phân công Khoa)" value="${esc(defDecision)}">
                    </div>
                    <div class="qd-upload-grid">
                        <div class="field">
                            <label>🔗 Ô chèn Link (Google Drive / Văn phòng điện tử)</label>
                            <input type="url" class="input" id="qd-proof-url" placeholder="https://drive.google.com/file/d/..." value="${esc(defUrl)}" oninput="qdRefreshUrlPreview()">
                            <div id="qd-url-preview" style="margin-top:4px; font-size:11.5px;"></div>
                        </div>
                        <div class="field">
                            <label>📎 Ô tải lên tệp Quyết định / DS phân công</label>
                            <div class="qd-file-drop">
                                <label class="btn btn-sm btn-blue" style="cursor:pointer; width:100%;">
                                    📤 Chọn tệp (PDF, Ảnh, Word, Excel)
                                    <input type="file" id="qd-file-input" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf" style="display:none;" onchange="qdHandleFileChange(event)">
                                </label>
                                <div id="qd-file-chip-wrap" style="font-size:11px; color:#64748B;">
                                    Ảnh chụp tự nén gọn; tệp PDF/Word &le; 900 KB (tệp nặng hơn nên tải lên Google Drive rồi dán vào ô Link).
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                ${canPickGv ? `
                    <label style="display:inline-flex; align-items:center; gap:6px; font-size:12.5px; font-weight:700; color:#065F46; margin-bottom:12px; cursor:pointer;">
                        <input type="checkbox" id="qd-auto-approve" ${defAutoApprove ? 'checked' : ''}> Phê duyệt ngay khi lưu (cộng thẳng vào Tổng quan &amp; Biểu mẫu A4)
                    </label>
                ` : `
                    <div style="font-size:11.5px; color:#64748B; margin-bottom:12px;">
                        Khi bấm lưu, bản kê khai sẽ ở trạng thái <strong>Chờ duyệt</strong> và tự gửi lên <strong>Chuông thông báo 🔔</strong> của Trưởng khoa để phê duyệt.
                    </div>
                `}

                <div class="toolbar">
                    <button type="button" class="btn" onclick="closeModal()">Hủy</button>
                    ${!isEdit ? `<button type="button" class="btn btn-blue" style="flex:1;" onclick="qdSaveEntry(true)">➕ Lưu &amp; Nhập tiếp cùng QĐ</button>` : ''}
                    <button type="button" class="btn btn-primary" style="flex:1.2;" onclick="qdSaveEntry(false)">${isEdit ? '💾 Cập nhật bản ghi' : '💾 Lưu &amp; Đóng'}</button>
                </div>
                `
            );

            qdApplyRuleToUI(activeRuleKey, defCat, defFactor, true);
            qdRefreshFileChip();
            qdRefreshUrlPreview();
            qdRecalcLive();
        }

        function qdApplyRuleToUI(ruleKey, keepCat, keepFactor, isInitial) {
            const rule = getRuleByKey(ruleKey);
            activeRuleKey = rule.key;

            document.querySelectorAll('#qd-rule-grid .qd-rule-card').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-rkey') === rule.key);
            });

            const regBox = document.getElementById('qd-reg-box');
            if (regBox) {
                regBox.innerHTML = `<strong>Mục ${esc(rule.code)} ${esc(rule.title)}:</strong> ${esc(rule.regulation)}`;
            }

            const catSel = document.getElementById('qd-category');
            if (catSel) {
                const chosen = (keepCat && rule.allowedCategories.includes(keepCat)) ? keepCat : rule.defaultCategory;
                catSel.innerHTML = rule.allowedCategories.map(c =>
                    `<option value="${esc(c)}" ${c === chosen ? 'selected' : ''}>${esc(CATEGORY_LABELS[c] || c)}</option>`
                ).join('');
            }

            const lblPapers = document.getElementById('qd-lbl-papers');
            if (lblPapers) lblPapers.textContent = rule.itemLabel;

            const lblFactor = document.getElementById('qd-lbl-factor');
            if (lblFactor) lblFactor.textContent = rule.factorLabel;

            const factorInp = document.getElementById('qd-factor');
            if (factorInp) {
                factorInp.min = String(rule.factorMin);
                factorInp.max = String(rule.factorMax);
                factorInp.step = String(rule.factorStep);
                factorInp.disabled = !!rule.lockedFactor;
                factorInp.style.background = rule.lockedFactor ? '#F1F5F9' : '#FFFFFF';
                factorInp.value = isInitial && isFinite(Number(keepFactor)) ? keepFactor : rule.defaultFactor;
            }

            if (!isInitial) {
                const gInp = document.getElementById('qd-graders');
                const rInp = document.getElementById('qd-rounds');
                if (gInp) gInp.value = rule.defaultGraders;
                if (rInp) rInp.value = rule.defaultRounds;
            }

            renderFactorPresets(rule);
        }

        function renderFactorPresets(rule) {
            const wrap = document.getElementById('qd-factor-presets');
            if (!wrap) return;
            const curVal = Number((document.getElementById('qd-factor') || {}).value);
            if (rule.lockedFactor) {
                wrap.innerHTML = `<span style="font-size:11px; color:#64748B;">Cố định theo QĐ 988</span>`;
                return;
            }
            wrap.innerHTML = `<span style="font-size:11px; color:#64748B;">Chọn nhanh:</span>` +
                rule.presets.map(p =>
                    `<button type="button" class="qd-preset-btn ${Math.abs(curVal - p) < 0.001 ? 'active' : ''}" onclick="qdPickPreset(${p})">${fmtNumVN(p, 2)}</button>`
                ).join('');
        }

        function qdSelectRule(ruleKey) {
            qdApplyRuleToUI(ruleKey, null, null, false);
            qdRecalcLive();
        }

        function qdPickPreset(val) {
            const inp = document.getElementById('qd-factor');
            if (inp) inp.value = String(val);
            renderFactorPresets(getRuleByKey(activeRuleKey));
            qdRecalcLive();
        }

        function qdRecalcLive() {
            const calc = computeConversion({
                ruleKey: activeRuleKey,
                totalPapers: (document.getElementById('qd-papers') || {}).value,
                gradersCount: (document.getElementById('qd-graders') || {}).value,
                rounds: (document.getElementById('qd-rounds') || {}).value,
                factor: (document.getElementById('qd-factor') || {}).value
            });

            renderFactorPresets(calc.rule);

            const hEl = document.getElementById('qd-res-hours');
            const fEl = document.getElementById('qd-res-formula');
            const sEl = document.getElementById('qd-res-side');
            const wEl = document.getElementById('qd-factor-warn');

            if (hEl) hEl.textContent = `${fmtNumVN(calc.personalHours, 2)} giờ chuẩn`;
            if (fEl) fEl.textContent = `${calc.formulaText} = ${fmtNumVN(calc.personalHours, 2)} giờ/người`;
            if (sEl) {
                sEl.innerHTML = `
                    <div>Khối lượng/người: <strong>${fmtNumVN(calc.roundsPerPerson, 1)} lượt ${esc(calc.rule.itemUnit)}</strong></div>
                    <div>Tổng giờ cả hội đồng (${calc.gradersCount} người): <strong>${fmtNumVN(calc.totalTeamHours, 2)} giờ</strong></div>
                `;
            }
            if (wEl) {
                if (calc.outOfRange) {
                    wEl.className = 'qd-warn-inline show';
                    wEl.textContent = `⚠️ Lưu ý: Hệ số đang nằm ngoài khung quy định (${fmtNumVN(calc.rule.factorMin, 2)} – ${fmtNumVN(calc.rule.factorMax, 2)}) của mục ${calc.rule.code} QĐ 988. Vui lòng kiểm tra lại!`;
                } else {
                    wEl.className = 'qd-warn-inline';
                    wEl.textContent = '';
                }
            }
        }

        function qdRefreshUrlPreview() {
            const inp = document.getElementById('qd-proof-url');
            const out = document.getElementById('qd-url-preview');
            if (!inp || !out) return;
            const raw = inp.value.trim();
            if (!raw) {
                out.innerHTML = '';
                return;
            }
            const safe = sanitizeHttpUrl(raw);
            if (!safe) {
                out.innerHTML = `<span style="color:#B91C1C;">Đường link chưa hợp lệ (cần bắt đầu bằng https://...)</span>`;
            } else {
                out.innerHTML = `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer" style="color:#1D4ED8; font-weight:700;">↗ Kiểm tra mở link minh chứng</a>`;
            }
        }

        async function qdHandleFileChange(ev) {
            const file = ev && ev.target && ev.target.files ? ev.target.files[0] : null;
            if (!file) return;

            const wrap = document.getElementById('qd-file-chip-wrap');
            if (wrap) wrap.innerHTML = `⏳ Đang xử lý tệp <strong>${esc(file.name)}</strong>...`;

            try {
                const isImage = /^image\//i.test(file.type) || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
                if (isImage) {
                    const comp = await compressImageToDataUrl(file);
                    if (comp.approxBytes > MAX_UPLOAD_BYTES) {
                        showToast('Ảnh sau khi nén vẫn lớn hơn 900 KB. Vui lòng tải ảnh lên Google Drive và dán Link!');
                        ev.target.value = '';
                        qdRefreshFileChip();
                        return;
                    }
                    stagedFile = {
                        name: file.name.replace(/\.(png|webp)$/i, '.jpg'),
                        type: comp.mime,
                        size: comp.approxBytes,
                        dataUrl: comp.dataUrl
                    };
                    showToast(`✅ Đã nén gọn ảnh "${stagedFile.name}" (${fmtFileSize(stagedFile.size)})!`);
                } else {
                    if (file.size > MAX_UPLOAD_BYTES) {
                        if (wrap) {
                            wrap.innerHTML = `<span style="color:#B91C1C; font-weight:700;">⚠️ Tệp "${esc(file.name)}" nặng ${fmtFileSize(file.size)} (vượt mức an toàn 900 KB). Hãy tải tệp này lên Google Drive rồi dán vào ô Link bên trái để tránh chậm Google Sheets!</span>`;
                        }
                        ev.target.value = '';
                        return;
                    }
                    const dataUrl = await readFileAsDataUrl(file);
                    stagedFile = {
                        name: file.name,
                        type: file.type || 'application/octet-stream',
                        size: file.size,
                        dataUrl
                    };
                    showToast(`✅ Đã đính kèm tệp "${stagedFile.name}" (${fmtFileSize(stagedFile.size)})!`);
                }
                qdRefreshFileChip();
            } catch (err) {
                console.error('[addon-quydoi.js] Lỗi xử lý tệp tải lên:', err);
                showToast('Không thể đọc tệp đính kèm: ' + (err && err.message ? err.message : 'Lỗi tệp'));
                qdRefreshFileChip();
            }
        }

        function qdRefreshFileChip() {
            const wrap = document.getElementById('qd-file-chip-wrap');
            if (!wrap) return;
            if (!stagedFile || !stagedFile.dataUrl) {
                wrap.innerHTML = 'Ảnh chụp tự nén gọn; tệp PDF/Word &le; 900 KB (tệp nặng hơn nên tải lên Google Drive rồi dán vào ô Link).';
                return;
            }
            wrap.innerHTML = `
                <div class="qd-file-chip">
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:190px;">
                        📎 <strong>${esc(stagedFile.name)}</strong> (${fmtFileSize(stagedFile.size)})
                    </span>
                    <span style="display:inline-flex; gap:4px; flex-shrink:0;">
                        <button type="button" class="btn-icon" title="Xem trước" onclick="qdPreviewStagedFile()">👁️</button>
                        <button type="button" class="btn-icon" title="Gỡ tệp" onclick="qdClearFile()">✕</button>
                    </span>
                </div>
            `;
        }

        function qdClearFile() {
            stagedFile = null;
            const inp = document.getElementById('qd-file-input');
            if (inp) inp.value = '';
            qdRefreshFileChip();
        }

        // =====================================================================
        // 7. XEM TRƯỚC TỆP ĐÍNH KÈM (OVERLAY ĐỘC LẬP, KHÔNG MẤT FORM ĐANG NHẬP)
        // =====================================================================
        function openFilePreview(fileObj) {
            if (!fileObj || !fileObj.dataUrl) {
                showToast('Không tìm thấy dữ liệu tệp đính kèm!');
                return;
            }
            ensurePreviewOverlayDOM();
            const ov = document.getElementById('qd-file-preview-overlay');
            const title = document.getElementById('qd-preview-title');
            const dl = document.getElementById('qd-preview-download');
            const body = document.getElementById('qd-preview-body');

            const fName = fileObj.name || 'minh-chung';
            const fType = fileObj.type || '';
            title.textContent = `📎 ${fName} (${fmtFileSize(fileObj.size)})`;

            const blob = dataUrlToBlob(fileObj.dataUrl);
            const blobUrl = blob ? URL.createObjectURL(blob) : fileObj.dataUrl;
            dl.href = blobUrl;
            dl.download = fName;

            if (/^image\//i.test(fType) || /^data:image\//i.test(fileObj.dataUrl)) {
                body.innerHTML = `<img src="${esc(fileObj.dataUrl)}" alt="${esc(fName)}">`;
            } else if (/pdf/i.test(fType) || /\.pdf$/i.test(fName)) {
                body.innerHTML = `<iframe src="${esc(blobUrl)}" title="${esc(fName)}"></iframe>`;
            } else {
                body.innerHTML = `
                    <div style="background:#FFFFFF; padding:26px 24px; border-radius:10px; text-align:center; max-width:420px;">
                        <div style="font-size:38px; margin-bottom:10px;">📄</div>
                        <div style="font-weight:800; color:#0F172A; margin-bottom:6px;">${esc(fName)}</div>
                        <div style="font-size:12.5px; color:#64748B; margin-bottom:14px;">Định dạng tài liệu văn phòng — bấm nút bên dưới để tải về máy mở bằng Word / Excel.</div>
                        <a href="${esc(blobUrl)}" download="${esc(fName)}" class="btn btn-primary" style="text-decoration:none;">⬇ Tải tệp về máy</a>
                    </div>
                `;
            }

            ov.classList.add('open');
        }

        function qdPreviewStagedFile() {
            openFilePreview(stagedFile);
        }

        function qdPreviewExistingLogFile(logId) {
            const st = getState();
            const found = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!found || !found.qdCalc || !found.qdCalc.proofFileData) {
                showToast('Không tìm thấy tệp đính kèm của bản ghi này.');
                return;
            }
            openFilePreview({
                name: found.qdCalc.proofFileName,
                type: found.qdCalc.proofFileType,
                size: found.qdCalc.proofFileSize,
                dataUrl: found.qdCalc.proofFileData
            });
        }

        function qdClosePreview() {
            const ov = document.getElementById('qd-file-preview-overlay');
            if (ov) ov.classList.remove('open');
            const body = document.getElementById('qd-preview-body');
            if (body) body.innerHTML = '';
        }

        // =========================================================================
        // 8. LƯU BẢN KÊ KHAI VÀO state.logs (ĐỒNG BỘ GOOGLE SHEETS & TỔNG HỢP A4)
        // =========================================================================
        function qdSaveEntry(keepOpenForNext) {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const gvId = canSelectAnyLecturer()
                ? ((document.getElementById('qd-gv-id') || {}).value || u.id)
                : u.id;
            const category = (document.getElementById('qd-category') || {}).value || 'Chấm thi';
            const className = String((document.getElementById('qd-class') || {}).value || '').trim();
            const subject = String((document.getElementById('qd-subject') || {}).value || '').trim();
            const date = (document.getElementById('qd-date') || {}).value || formatDateLocalISO(new Date());
            const note = String((document.getElementById('qd-note') || {}).value || '').trim();
            const decisionNo = String((document.getElementById('qd-decision-no') || {}).value || '').trim();
            const rawUrl = String((document.getElementById('qd-proof-url') || {}).value || '').trim();
            const proofUrl = sanitizeHttpUrl(rawUrl);

            if (!className) {
                showToast('Vui lòng nhập Tên lớp chấm thi!');
                const el = document.getElementById('qd-class');
                if (el) el.focus();
                return;
            }
            if (rawUrl && !proofUrl) {
                showToast('Đường link minh chứng chưa hợp lệ (cần dạng https://...).');
                return;
            }

            const calc = computeConversion({
                ruleKey: activeRuleKey,
                totalPapers: (document.getElementById('qd-papers') || {}).value,
                gradersCount: (document.getElementById('qd-graders') || {}).value,
                rounds: (document.getElementById('qd-rounds') || {}).value,
                factor: (document.getElementById('qd-factor') || {}).value
            });

            if (calc.totalPapers <= 0 || calc.personalHours <= 0) {
                showToast('Vui lòng nhập Tổng số bài chấm lớn hơn 0!');
                return;
            }
            if (calc.outOfRange) {
                showToast(`Hệ số phải nằm trong khung ${fmtNumVN(calc.rule.factorMin, 2)} – ${fmtNumVN(calc.rule.factorMax, 2)} theo QĐ 988!`);
                return;
            }

            const autoApproveEl = document.getElementById('qd-auto-approve');
            const status = (canSelectAnyLecturer() && autoApproveEl && autoApproveEl.checked)
                ? 'Đã duyệt'
                : 'Chờ duyệt';

            const detailParts = [
                `${CATEGORY_LABELS[category] || category} (${calc.rule.code} ${calc.rule.shortTitle})`,
                `Lớp: ${className}`
            ];
            if (subject) detailParts.push(subject);
            if (note) detailParts.push(note);
            const detailText = detailParts.join(' — ');

            const qdCalc = {
                version: 1,
                ruleKey: calc.rule.key,
                ruleLabel: `${calc.rule.code} ${calc.rule.title}`,
                examCategory: category,
                className,
                subject,
                examDate: date,
                note,
                totalPapers: calc.totalPapers,
                gradersCount: calc.gradersCount,
                rounds: calc.rounds,
                factor: calc.factor,
                factorMode: calc.rule.factorMode,
                personalHours: calc.personalHours,
                totalTeamHours: calc.totalTeamHours,
                formulaText: calc.formulaText,
                decisionNo,
                proofUrl,
                proofFileName: stagedFile ? stagedFile.name : '',
                proofFileType: stagedFile ? stagedFile.type : '',
                proofFileSize: stagedFile ? stagedFile.size : 0,
                proofFileData: stagedFile ? stagedFile.dataUrl : ''
            };

            if (!Array.isArray(st.logs)) st.logs = [];

            let targetLog = activeEditLogId ? st.logs.find(l => l && l.id === activeEditLogId) : null;
            if (targetLog) {
                targetLog.date = date;
                targetLog.gvId = gvId;
                targetLog.group = category;
                targetLog[schema.detailKey] = detailText;
                targetLog.detail = detailText;
                targetLog[schema.hoursKey] = calc.personalHours;
                targetLog.qty = calc.personalHours;
                targetLog.hours = calc.personalHours;
                targetLog.unit = 'giờ';
                targetLog[schema.docNoKey] = decisionNo;
                targetLog[schema.proofUrlKey] = proofUrl;
                targetLog.proofUrl = proofUrl;
                targetLog[schema.proofNameKey] = qdCalc.proofFileName;
                targetLog[schema.proofDataKey] = qdCalc.proofFileData;
                targetLog.status = status;
                targetLog.qdCalc = qdCalc;
            } else {
                const newEntry = {
                    id: 'LG_QD_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                    date,
                    gvId,
                    group: category,
                    detail: detailText,
                    qty: calc.personalHours,
                    hours: calc.personalHours,
                    unit: 'giờ',
                    status,
                    docNo: decisionNo,
                    proofUrl,
                    proofFileName: qdCalc.proofFileName,
                    proofFileData: qdCalc.proofFileData,
                    qdCalc
                };
                newEntry[schema.detailKey] = detailText;
                newEntry[schema.hoursKey] = calc.personalHours;
                newEntry[schema.docNoKey] = decisionNo;
                newEntry[schema.proofUrlKey] = proofUrl;
                newEntry[schema.proofNameKey] = qdCalc.proofFileName;
                newEntry[schema.proofDataKey] = qdCalc.proofFileData;
                st.logs.unshift(newEntry);
            }

            saveState();
            if (typeof renderAll === 'function') renderAll();
            renderQdSummaryPanel();
            enhanceLogsTableRows();

            const msg = activeEditLogId
                ? `✅ Đã cập nhật ${fmtNumVN(calc.personalHours, 2)} giờ quy đổi (${className})!`
                : `✅ Đã lưu ${fmtNumVN(calc.personalHours, 2)} giờ quy đổi (${className}) — ${status}!`;

            if (keepOpenForNext && !activeEditLogId) {
                showToast(msg + ' Giữ nguyên QĐ/tệp đính kèm để nhập tiếp.');
                const clsEl = document.getElementById('qd-class');
                const subEl = document.getElementById('qd-subject');
                const pEl = document.getElementById('qd-papers');
                const nEl = document.getElementById('qd-note');
                if (clsEl) { clsEl.value = ''; clsEl.focus(); }
                if (subEl) subEl.value = '';
                if (pEl) pEl.value = '';
                if (nEl) nEl.value = '';
                qdRecalcLive();
            } else {
                activeEditLogId = null;
                setModalWideQd(false);
                closeModal();
                showToast(msg);
            }
        }

        function qdEditLog(logId) {
            const st = getState();
            const target = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!target || !target.qdCalc) return;
            openQuyDoiModal(target.qdCalc.ruleKey, target);
        }

        // =========================================================================
        // 9. XUẤT EXCEL (.XLS) BẢNG KÊ GIỜ QUY ĐỔI CHẤM THI (CHUẨN QĐ 988)
        // =========================================================================
        function qdExportExcel() {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const filterGvEl = document.getElementById('log-filter-gv');
            const scopeGv = (canSelectAnyLecturer() && filterGvEl) ? (filterGvEl.value || 'ALL') : u.id;
            const coreMap = new Map(getCoreLecturers().map(l => [l.id, l]));

            const list = (st.logs || []).filter(lg => {
                if (!lg || !QD_GROUPS.has(lg.group) || !coreMap.has(lg.gvId)) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            if (!list.length) {
                showToast('Chưa có bản ghi Chấm thi / Giờ quy đổi nào để xuất Excel.');
                return;
            }

            let sumHrs = 0;
            const rowsHTML = list.map((lg, i) => {
                const gv = coreMap.get(lg.gvId);
                const q = lg.qdCalc || null;
                const hrs = getLogHours(lg);
                sumHrs += hrs;
                const rule = q ? getRuleByKey(q.ruleKey) : null;
                return `
                    <tr>
                        <td style="text-align:center;">${i + 1}</td>
                        <td style="text-align:center;">${esc(fmtShortDateVN(lg.date || ''))}</td>
                        <td>${esc(gv ? gv.name : lg.gvId)}</td>
                        <td>${esc(CATEGORY_LABELS[lg.group] || lg.group)}</td>
                        <td>${esc(rule ? (rule.code + ' ' + rule.shortTitle) : 'Nhập thủ công')}</td>
                        <td>${esc(q ? q.className : '')}</td>
                        <td>${esc(q ? (q.subject || '') : (lg.detail || ''))}</td>
                        <td style="text-align:center;">${q ? q.totalPapers : ''}</td>
                        <td style="text-align:center;">${q ? q.gradersCount : ''}</td>
                        <td style="text-align:center;">${q ? q.rounds : ''}</td>
                        <td style="text-align:center;">${q ? String(q.factor).replace('.', ',') : ''}</td>
                        <td>${esc(q ? q.formulaText : '')}</td>
                        <td style="text-align:right; font-weight:bold;">${String(hrs).replace('.', ',')}</td>
                        <td>${esc(q ? (q.decisionNo || '') : (lg[schema.docNoKey] || ''))}</td>
                        <td>${esc(q ? (q.proofUrl || '') : (lg[schema.proofUrlKey] || ''))}</td>
                        <td style="text-align:center;">${esc(lg.status || '')}</td>
                    </tr>
                `;
            }).join('');

            const excelHTML = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                <head><meta charset="UTF-8"><style>
                    body { font-family: "Times New Roman", serif; font-size: 12pt; }
                    table { border-collapse: collapse; width: 100%; }
                    th, td { border: 1px solid #000; padding: 5px 6px; vertical-align: middle; }
                    th { background: #F1F5F9; font-weight: bold; text-align: center; }
                </style></head>
                <body>
                    <div style="text-align:center; font-weight:bold; font-size:14pt;">BẢNG KÊ GIỜ QUY ĐỔI CHẤM THI (CĂN CỨ QĐ 988-QĐ/HVCTQG)</div>
                    <div style="text-align:center; font-style:italic; margin-bottom:10px;">Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm 2027)</div>
                    <table>
                        <thead>
                            <tr>
                                <th>STT</th><th>Ngày</th><th>Giảng viên</th><th>Hạng mục</th><th>Quy định (a–e)</th>
                                <th>Lớp</th><th>Môn / Nội dung</th><th>Số bài/nhóm/KL</th><th>Số người</th>
                                <th>Số lượt</th><th>Hệ số / Định mức</th><th>Công thức</th>
                                <th>Giờ quy đổi</th><th>Số QĐ / DS phân công</th><th>Link minh chứng</th><th>Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHTML}
                            <tr>
                                <td colspan="12" style="text-align:right; font-weight:bold;">TỔNG CỘNG GIỜ QUY ĐỔI</td>
                                <td style="text-align:right; font-weight:bold;">${fmtNumVN(sumHrs, 2)}</td>
                                <td colspan="3"></td>
                            </tr>
                        </tbody>
                    </table>
                </body></html>
            `;

            const blob = new Blob(['\uFEFF' + excelHTML], { type: 'application/vnd.ms-excel;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `GioQuyDoi_ChamThi_QD988_${formatDateLocalISO(new Date())}.xls`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            showToast('📊 Đã xuất bảng kê Giờ quy đổi Chấm thi (Excel .xls)!');
        }

        // =========================================================================
        // 10. CHÈN GỢI Ý MỞ BẢNG TÍNH QĐ 988 NGAY TRONG MODAL TỰ NHẬP GỐC
        // =========================================================================
        function injectHintIntoOriginalLogModal() {
            const body = document.getElementById('modal-body');
            if (!body || document.getElementById('qd-orig-hint')) return;
            const grpSel = body.querySelector('select[id*="group"]');
            if (!grpSel) return;

            const hint = document.createElement('div');
            hint.id = 'qd-orig-hint';
            hint.className = 'qd-hint-banner';
            hint.innerHTML = `
                <div><strong>🧮 Kê khai Chấm thi / Thu hoạch / KLTN?</strong> Dùng bảng tính tự động theo QĐ 988 (mục a–e) có sẵn ô Link &amp; tải tệp Quyết định!</div>
                <button type="button" class="btn btn-sm btn-primary" onclick="openQuyDoiModal('a', null)">Mở bảng tính QĐ 988</button>
            `;
            body.insertBefore(hint, body.firstChild);

            if (!grpSel.__qdListener) {
                grpSel.__qdListener = true;
                grpSel.addEventListener('change', () => {
                    if (grpSel.value === 'Chấm Thu hoạch') {
                        hint.querySelector('button').onclick = () => openQuyDoiModal('dd', null);
                    } else if (grpSel.value === 'Chấm KLTN') {
                        hint.querySelector('button').onclick = () => openQuyDoiModal('e', null);
                    } else {
                        hint.querySelector('button').onclick = () => openQuyDoiModal('a', null);
                    }
                });
            }
        }

        // =========================================================================
        // 11. GẮN WRAPPER AN TOÀN VÀO CÁC HÀM ĐÃ CÓ (KHÔNG SỬA index.html)
        // =========================================================================
        function installHooks() {
            const origCloseModal = window.closeModal;
            if (typeof origCloseModal === 'function' && !origCloseModal.__wrappedQd) {
                const wrapped = function () {
                    setModalWideQd(false);
                    activeEditLogId = null;
                    return origCloseModal.apply(this, arguments);
                };
                wrapped.__wrappedQd = true;
                window.closeModal = wrapped;
            }

            const origOpenLog = window.openLogModal;
            if (typeof origOpenLog === 'function' && !origOpenLog.__wrappedQd) {
                const wrapped = function () {
                    setModalWideQd(false);
                    const res = origOpenLog.apply(this, arguments);
                    setTimeout(injectHintIntoOriginalLogModal, 15);
                    return res;
                };
                wrapped.__wrappedQd = true;
                window.openLogModal = wrapped;
            }

            ['renderLogs', 'renderAll', 'switchTab', 'saveLog', 'deleteLog', 'toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
                const orig = window[fnName];
                if (typeof orig === 'function' && !orig.__wrappedQd) {
                    const wrapped = function () {
                        const res = orig.apply(this, arguments);
                        setTimeout(() => {
                            renderQdSummaryPanel();
                            enhanceLogsTableRows();
                        }, 20);
                        return res;
                    };
                    wrapped.__wrappedQd = true;
                    window[fnName] = wrapped;
                }
            });

            const tbody = document.getElementById('logs-table-body');
            if (tbody && typeof MutationObserver !== 'undefined') {
                const obs = new MutationObserver(() => {
                    if (isEnhancingLogs) return;
                    clearTimeout(logsObserverTimer);
                    logsObserverTimer = setTimeout(() => {
                        renderQdSummaryPanel();
                        enhanceLogsTableRows();
                    }, 30);
                });
                obs.observe(tbody, { childList: true });
            }

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') qdClosePreview();
            });
        }

        Object.assign(window, {
            openQuyDoiModal,
            qdSelectRule,
            qdPickPreset,
            qdRecalcLive,
            qdRefreshUrlPreview,
            qdHandleFileChange,
            qdClearFile,
            qdPreviewStagedFile,
            qdPreviewExistingLogFile,
            qdClosePreview,
            qdSaveEntry,
            qdEditLog,
            qdExportExcel,
            qdQuickFilterExamLogs
        });

        installHooks();
        ensureButtonsAndPanelDOM();
        renderQdSummaryPanel();
        enhanceLogsTableRows();
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initQuyDoiAddon, 50);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initQuyDoiAddon, 60);
            });
        }
    } catch (err) {
        console.error('[addon-quydoi.js] Lỗi khởi tạo gói Giờ quy đổi:', err);
    }
})();