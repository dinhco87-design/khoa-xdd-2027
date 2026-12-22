/**
 * =========================================================================
 * GÓI MỞ RỘNG: TỰ NHẬP GIỜ QUY ĐỔI CHẤM THI (addon-quydoi.js — v2.0)
 * Căn cứ Quy định 988-QĐ/HVCTQG — Khoa Xây dựng Đảng (Gia Lai, 2027)
 * =========================================================================
 * Cách tích hợp (chạy độc lập, song song với addon-lichgiang.js & addon-auth.js):
 *   1. Tải đè tệp "addon-quydoi.js" lên kho GitHub (cùng thư mục với index.html).
 *   2. Đổi số phiên bản ở dòng trước </body> trong index.html:
 *        <script src="addon-quydoi.js?v=2"></script>
 *
 * Nâng cấp bản v2.0 (Tích hợp 100% vào hộp thoại "+ Tự nhập" có sẵn):
 *  1. GỠ BỎ toàn bộ các nút thêm trùng lặp (chỉ giữ duy nhất nút
 *     "+ Tự nhập giờ" / "+ Tự nhập đầu việc" sẵn có để tránh nhầm sót).
 *  2. Tự kiểm tra & bổ sung đủ 4 hạng mục chấm thi (Chấm thi Hết phần,
 *     Chấm Thu hoạch NCTT, Chấm thi Tốt nghiệp, Chấm Khóa luận TN) vào
 *     ô chọn Hạng mục có sẵn (giữ nguyên mã value để khớp 100% báo cáo A4).
 *  3. Khi chọn 1 trong 4 hạng mục chấm thi, bảng tính QĐ 988 (a–e) cùng ô
 *     Lớp, Số bài, Số người, Số lượt, Hệ số, Số QĐ, Link & Tải tệp tự động
 *     mở ngay bên trong cùng 1 form (không mở thêm cửa sổ thứ hai).
 *  4. Khi chuyển sang hạng mục khác (NCKH, NCTT, Ra đề, Coi thi, Dự giờ...),
 *     bảng tính tự thu gọn và trả lại nguyên vẹn form gốc.
 *  5. Khung KPI phía trên bảng nhật ký chỉ để thống kê, lọc nhanh (chạm vào
 *     từng ô KPI) và Xuất Excel (.xls).
 * =========================================================================
 */
// ... existing code ...
    let stagedFile = null; // { name, type, size, dataUrl }
    let detectedSchema = null;
    let logsObserverTimer = null;
    let isInlineQdActive = false;
    let isHydratingEdit = false;
    let pendingEditLogObj = null;
    let pendingForceRuleKey = null;
    let pendingForceGroup = null;
    let savedInlineDraft = null;
    let origModalTitleText = '';
    let origSaveBtnText = '';

    // 4 hạng mục chấm thi chuẩn khớp hoàn toàn với schema & báo cáo A4 của index.html
    const REQUIRED_QD_OPTIONS = [
        { value: 'Chấm thi', label: 'Chấm thi Hết phần (QĐ 988: a–d)', afterValue: 'Coi/Giám sát thi' },
        { value: 'Chấm Thu hoạch', label: 'Chấm Thu hoạch NCTT (QĐ 988: đ)', afterValue: 'Hướng dẫn NCTT' },
        { value: 'Chấm thi TN', label: 'Chấm thi Tốt nghiệp (QĐ 988: a–d)', afterValue: 'UVHĐ chấm TN' },
        { value: 'Chấm KLTN', label: 'Chấm Khóa luận TN (QĐ 988: e)', afterValue: 'UVHĐ chấm KL' }
    ];
// ... existing code ...
            .qd-kpi-item:last-child { border-right: none; }
            .qd-kpi-item.is-clickable {
                cursor: pointer;
                transition: background 0.15s ease, box-shadow 0.15s ease;
            }
            .qd-kpi-item.is-clickable:hover {
                background: #FEF2F2;
            }
            .qd-kpi-item.is-active {
                background: #FEF3C7 !important;
                box-shadow: inset 0 -3px 0 var(--red, #8B1A1A);
            }
            .qd-kpi-lbl {
// ... existing code ...
            /* Khung tính giờ QĐ 988 nhúng trực tiếp bên trong form "+ Tự nhập" gốc */
            .qd-inline-box {
                margin: 10px 0 12px;
                padding: 12px;
                background: #FFFFFF;
                border: 1.5px solid #E2E8F0;
                border-top: 3px solid var(--red, #8B1A1A);
                border-radius: 10px;
                box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
            }
            .qd-inline-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                margin-bottom: 8px;
                padding-bottom: 6px;
                border-bottom: 1px dashed #CBD5E1;
            }
            .qd-inline-title {
                font-size: 12.5px;
                font-weight: 800;
                color: var(--red, #8B1A1A);
            }
            .qd-save-next-btn {
                margin-top: 6px;
                width: 100%;
            }

            @media (max-width: 768px) {
// ... existing code ...
        function getLogHours(lg) {
            if (!lg) return 0;
            if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
                return Number(lg.qdCalc.personalHours);
            }
            return Number(lg[schema.hoursKey]) || Number(lg.qty) || Number(lg.hours) || 0;
        }

        /**
         * Đảm bảo ô chọn Hạng mục (trong cả form Tự nhập lẫn bộ lọc) có đủ 4 mục
         * chấm thi QĐ 988; nếu thiếu tự bổ sung và ghi nhãn rõ ràng (giữ nguyên value gốc)
         */
        function ensureGroupOptionsAndLabels(sel) {
            if (!sel) return;
            REQUIRED_QD_OPTIONS.forEach(item => {
                let opt = Array.from(sel.options).find(o => o.value === item.value);
                if (opt) {
                    if (opt.textContent !== item.label) {
                        opt.textContent = item.label;
                    }
                } else {
                    opt = document.createElement('option');
                    opt.value = item.value;
                    opt.textContent = item.label;
                    const anchor = item.afterValue
                        ? Array.from(sel.options).find(o => o.value === item.afterValue)
                        : null;
                    if (anchor && anchor.nextSibling) {
                        sel.insertBefore(opt, anchor.nextSibling);
                    } else {
                        sel.appendChild(opt);
                    }
                }
            });
        }

        // =====================================================================
        // 4. GỠ NÚT THÊM RỜI & CHÈN KHUNG THỐNG KÊ KPI (LỌC NHANH + XUẤT EXCEL)
        // =====================================================================
        function ensureButtonsAndPanelDOM() {
            // Gỡ các nút rời của bản v1.0 nếu còn sót trong DOM để chỉ giữ 1 nút "+ Tự nhập" duy nhất
            const oldOvBtn = document.getElementById('btn-qd-open-overview');
            if (oldOvBtn) oldOvBtn.remove();
            const oldLogBtn = document.getElementById('btn-qd-open-logs');
            if (oldLogBtn) oldLogBtn.remove();

            // Cập nhật nhãn bộ lọc hạng mục cho khớp 1-1 với form "+ Tự nhập"
            ensureGroupOptionsAndLabels(document.getElementById('log-filter-group'));

            // Khung thống kê nhanh Giờ quy đổi Chấm thi (chỉ thống kê, chạm để lọc & Xuất Excel)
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
            const filterGrpEl = document.getElementById('log-filter-group');
            const curGrp = filterGrpEl ? (filterGrpEl.value || 'ALL') : 'ALL';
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
                        <div class="qd-summary-title">🧮 TỔNG HỢP GIỜ QUY ĐỔI CHẤM THI (Căn cứ QĐ 988-QĐ/HVCTQG)</div>
                        <div style="font-size:11.5px; color:#64748B;">Phạm vi: <strong>${esc(scopeText)}</strong> • Bấm <strong>+ Tự nhập đầu việc</strong> và chọn mục Chấm thi để tự động tính giờ</div>
                    </div>
                    <div class="toolbar">
                        ${QD_GROUPS.has(curGrp) ? `<button type="button" class="btn btn-sm" onclick="qdFilterByGroup('ALL')">✕ Bỏ lọc</button>` : ''}
                        <button type="button" class="btn btn-sm btn-green" onclick="qdExportExcel()">⬇ Xuất Excel (.xls)</button>
                    </div>
                </div>
                <div class="qd-kpi-row">
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm thi' ? 'is-active' : ''}" title="Chạm để lọc Chấm thi Hết phần" onclick="qdFilterByGroup('Chấm thi')">
                        <div class="qd-kpi-lbl">Chấm thi Hết phần</div>
                        <div class="qd-kpi-val">${fmtNumVN(hHetPhan, 2)}h</div>
                        <div class="qd-kpi-sub">${cntHetPhan} đợt (a, b, c, d)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm Thu hoạch' ? 'is-active' : ''}" title="Chạm để lọc Chấm Thu hoạch NCTT" onclick="qdFilterByGroup('Chấm Thu hoạch')">
                        <div class="qd-kpi-lbl">Chấm Thu hoạch NCTT</div>
                        <div class="qd-kpi-val">${fmtNumVN(hThuHoach, 2)}h</div>
                        <div class="qd-kpi-sub">${cntThuHoach} đợt (đ: 4 bài/1h)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm thi TN' ? 'is-active' : ''}" title="Chạm để lọc Chấm thi Tốt nghiệp" onclick="qdFilterByGroup('Chấm thi TN')">
                        <div class="qd-kpi-lbl">Chấm thi Tốt nghiệp</div>
                        <div class="qd-kpi-val">${fmtNumVN(hTotNghiep, 2)}h</div>
                        <div class="qd-kpi-sub">${cntTotNghiep} đợt (a, b, c, d)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${curGrp === 'Chấm KLTN' ? 'is-active' : ''}" title="Chạm để lọc Chấm Khóa luận TN" onclick="qdFilterByGroup('Chấm KLTN')">
                        <div class="qd-kpi-lbl">Chấm Khóa luận TN</div>
                        <div class="qd-kpi-val">${fmtNumVN(hKltn, 2)}h</div>
                        <div class="qd-kpi-sub">${cntKltn} đợt (e: 2h/KL/lượt)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable" style="background:#FEF2F2;" title="Chạm để xem tất cả hạng mục" onclick="qdFilterByGroup('ALL')">
                        <div class="qd-kpi-lbl" style="color:#991B1B;">Tổng giờ chấm thi</div>
                        <div class="qd-kpi-val is-main">${fmtNumVN(total, 2)}h</div>
                        <div class="qd-kpi-sub">${hPending > 0 ? `Chờ duyệt: ${fmtNumVN(hPending, 2)}h` : `${matching.length} bản ghi`}</div>
                    </div>
                </div>
                <div class="qd-summary-foot">
                    <span><strong>Công thức QĐ 988:</strong> (Tổng số bài ÷ Số người chấm × Số lượt chấm) ÷ Hệ số &nbsp;|&nbsp; <em>Mục b (0,5h/HV), d (1,0–1,5h/nhóm), e (2,0h/KL): nhân định mức giờ</em></span>
                    <span style="font-size:11px; color:#64748B;">Chạm từng ô KPI để lọc nhanh</span>
                </div>
            `;
        }

        function qdFilterByGroup(groupVal) {
            const sel = document.getElementById('log-filter-group');
            if (!sel) return;
            sel.value = groupVal || 'ALL';
            sel.dispatchEvent(new Event('change'));
        }

        function qdQuickFilterExamLogs() {
            qdFilterByGroup('Chấm thi');
        }

        // =====================================================================
        // 5. HIỂN THỊ CHI TIẾT CÔNG THỨC, LINK, TỆP QĐ & NÚT SỬA TRONG BẢNG NHẬT KÝ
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

                    const html = tr.innerHTML || '';
                    const matched = qdLogs.find(l => html.includes(`'${l.id}'`) || html.includes(`"${l.id}"`));
                    if (!matched) return;

                    tr.setAttribute('data-qd-enhanced', '1');
                    const qd = matched.qdCalc;
                    const tds = tr.querySelectorAll('td');
                    if (tds.length < 8) return;

                    // Bổ sung hộp chi tiết công thức dưới cột "Nội dung chi tiết"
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

                    // Bổ sung chip Số QĐ / Link / Tệp đính kèm (tránh hiển thị trùng với ô gốc)
                    const proofCell = tds[4];
                    const chips = [];
                    const existingTxt = proofCell.textContent || '';
                    if (qd.decisionNo && !existingTxt.includes(qd.decisionNo)) {
                        chips.push(`<div style="font-size:11px; font-weight:700; color:#334155; margin-bottom:2px;">📄 ${esc(qd.decisionNo)}</div>`);
                    }
                    const safeUrl = sanitizeHttpUrl(qd.proofUrl);
                    const hasUrlAlready = safeUrl && Array.from(proofCell.querySelectorAll('a')).some(a => (a.getAttribute('href') || '').trim() === safeUrl);
                    if (safeUrl && !hasUrlAlready) {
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

                    // Chèn nút "✏️ Sửa" (mở lại thẳng trong hộp thoại "+ Tự nhập" gốc)
                    const actCell = tds[tds.length - 1];
                    const u = getCurrentUser();
                    const canEditThis = !!(u && (canSelectAnyLecturer() || (matched.gvId === u.id && matched.status !== 'Đã duyệt')));
                    if (canEditThis && !actCell.querySelector('.btn-qd-edit')) {
                        const editBtn = document.createElement('button');
                        editBtn.type = 'button';
                        editBtn.className = 'btn-icon btn-qd-edit';
                        editBtn.title = 'Mở lại & chỉnh sửa ngay trong hộp thoại Tự nhập';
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

        // =====================================================================
        // 6. TÍCH HỢP TRỰC TIẾP BẢNG TÍNH QĐ 988 VÀO HỘP THOẠI "+ TỰ NHẬP" GỐC
        // =====================================================================
        function setModalWideQd(isWide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('qd-modal-wide', !!isWide);
        }

        /**
         * Tự động dò tìm các ô điều khiển bên trong form "+ Tự nhập" gốc
         */
        function findLogModalControls(body) {
            if (!body) return null;
            const notInsideQd = el => el && !el.closest('#qd-inline-box');

            let grpSel = body.querySelector('select[id*="group"]');
            if (!grpSel) {
                grpSel = Array.from(body.querySelectorAll('select')).find(s =>
                    notInsideQd(s) && Array.from(s.options).some(o => o.value === 'Chấm thi')
                ) || null;
            }
            if (!grpSel || !notInsideQd(grpSel)) return null;

            const gvEl = Array.from(body.querySelectorAll('select[id*="gv"], input[id*="gv"]')).find(notInsideQd) || null;

            const dateCandidates = Array.from(body.querySelectorAll('input[type="date"]')).filter(notInsideQd);
            const dateEl = dateCandidates.find(d => !/from|to/i.test(d.id || '')) || dateCandidates[0] || null;

            const detailEl = Array.from(body.querySelectorAll(
                'textarea[id*="detail"], input[id*="detail"], input[id*="content"], textarea, input[id*="note"]'
            )).find(notInsideQd) || null;

            const qtyCandidates = Array.from(body.querySelectorAll('input[type="number"]')).filter(notInsideQd);
            const qtyEl = qtyCandidates.find(i => /qty|hour|amount|val|num/i.test(i.id || '')) || qtyCandidates[0] || null;

            const unitEl = Array.from(body.querySelectorAll('input[id*="unit"], select[id*="unit"]')).find(notInsideQd) || null;

            const proofBoxes = Array.from(body.querySelectorAll('.proof-upload-box')).filter(notInsideQd);

            const extraEvidenceInputs = Array.from(body.querySelectorAll(
                'input[id*="proof"], input[id*="doc"], input[id*="ref"], input[id*="link"], input[id*="url"], input[type="file"]'
            )).filter(el => notInsideQd(el) && el !== grpSel && el !== gvEl && el !== dateEl && el !== detailEl && el !== qtyEl);

            let saveBtn = Array.from(body.querySelectorAll('button[onclick*="saveLog"]')).find(notInsideQd) || null;
            if (!saveBtn) {
                const primaries = Array.from(body.querySelectorAll('button.btn-primary')).filter(el => notInsideQd(el) && el.id !== 'btn-qd-save-next');
                saveBtn = primaries[primaries.length - 1] || null;
            }

            return { grpSel, gvEl, dateEl, detailEl, qtyEl, unitEl, proofBoxes, extraEvidenceInputs, saveBtn };
        }

        function hideFieldSafely(target, ctrls) {
            if (!target || target.id === 'qd-inline-box' || target.closest('#qd-inline-box')) return;
            if (target.contains(ctrls.grpSel)) return;
            if (ctrls.gvEl && target.contains(ctrls.gvEl)) return;
            if (ctrls.dateEl && target.contains(ctrls.dateEl)) return;
            if (ctrls.saveBtn && target.contains(ctrls.saveBtn)) return;
            if (target.getAttribute('data-qd-hidden') === '1') return;

            target.setAttribute('data-qd-prev-display', target.style.display || '');
            target.setAttribute('data-qd-hidden', '1');
            target.style.display = 'none';
        }

        function restoreHiddenOriginalFields(body) {
            if (!body) return;
            body.querySelectorAll('[data-qd-hidden="1"]').forEach(el => {
                const prev = el.getAttribute('data-qd-prev-display') || '';
                el.style.display = prev;
                el.removeAttribute('data-qd-hidden');
                el.removeAttribute('data-qd-prev-display');
            });
        }

        function snapshotInlineDraft() {
            const box = document.getElementById('qd-inline-box');
            if (!box) return;
            savedInlineDraft = {
                ruleKey: activeRuleKey,
                className: (document.getElementById('qd-class') || {}).value || '',
                subject: (document.getElementById('qd-subject') || {}).value || '',
                note: (document.getElementById('qd-note') || {}).value || '',
                totalPapers: (document.getElementById('qd-papers') || {}).value || '',
                gradersCount: (document.getElementById('qd-graders') || {}).value || '',
                rounds: (document.getElementById('qd-rounds') || {}).value || '',
                factor: (document.getElementById('qd-factor') || {}).value || '',
                decisionNo: (document.getElementById('qd-decision-no') || {}).value || '',
                proofUrl: (document.getElementById('qd-proof-url') || {}).value || '',
                autoApprove: !!((document.getElementById('qd-auto-approve') || {}).checked)
            };
        }

        function buildInlineQdHTML(ruleKey, draft) {
            const canPickGv = canSelectAnyLecturer();
            const isEdit = !!activeEditLogId;
            const d = draft || {};
            const defPapers = d.totalPapers !== undefined && d.totalPapers !== '' ? d.totalPapers : 40;
            const rule = getRuleByKey(ruleKey);
            const defGraders = d.gradersCount || rule.defaultGraders;
            const defRounds = d.rounds || rule.defaultRounds;
            const defFactor = d.factor || rule.defaultFactor;
            const defAutoApprove = d.autoApprove !== undefined ? d.autoApprove : canPickGv;

            const ruleCardsHTML = QD_RULES.map(r => `
                <button type="button" class="qd-rule-card ${r.key === ruleKey ? 'active' : ''}" data-rkey="${r.key}" onclick="qdSelectRule('${r.key}')">
                    <div class="qd-rule-code">Mục ${esc(r.code)} QĐ 988</div>
                    <div class="qd-rule-name">${esc(r.shortTitle)}</div>
                </button>
            `).join('');

            return `
                <div class="qd-inline-head">
                    <div class="qd-inline-title">🧮 Bảng tính Giờ quy đổi Chấm thi tự động (QĐ 988-QĐ/HVCTQG)</div>
                    <span class="badge badge-amber" id="qd-inline-cat-badge">Tự cộng Tổng quan &amp; A4</span>
                </div>

                <div style="font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">
                    Chọn quy định chấm (a – e):
                </div>
                <div class="qd-rule-grid" id="qd-rule-grid">${ruleCardsHTML}</div>
                <div class="qd-reg-box" id="qd-reg-box"></div>

                <div class="qd-form-grid">
                    <div class="field">
                        <label>Lớp học <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-class" placeholder="VD: TCLLCT Khóa 6A (CS2)" value="${esc(d.className || '')}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Học phần / Môn học / Đợt chấm</label>
                        <input type="text" class="input" id="qd-subject" placeholder="VD: Học phần B.II (Đợt thi lần 1)" value="${esc(d.subject || '')}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field field-full">
                        <label>Ghi chú thêm (nếu có)</label>
                        <input type="text" class="input" id="qd-note" placeholder="VD: Chấm lượt 1 &amp; lượt 2..." value="${esc(d.note || '')}" oninput="qdRecalcLive()">
                    </div>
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
                    <div class="qd-evidence-title">📎 Minh chứng: Quyết định / Danh sách phân công chấm thi</div>
                    <div class="field">
                        <label>Số hiệu &amp; Ngày Quyết định / Danh sách phân công</label>
                        <input type="text" class="input" id="qd-decision-no" placeholder="VD: QĐ số 125-QĐ/TCT ngày 15/01/2027 (hoặc DS phân công Khoa)" value="${esc(d.decisionNo || '')}">
                    </div>
                    <div class="qd-upload-grid">
                        <div class="field">
                            <label>🔗 Ô chèn Link (Google Drive / VP điện tử)</label>
                            <input type="url" class="input" id="qd-proof-url" placeholder="https://drive.google.com/file/d/..." value="${esc(d.proofUrl || '')}" oninput="qdRefreshUrlPreview()">
                            <div id="qd-url-preview" style="margin-top:4px; font-size:11.5px;"></div>
                        </div>
                        <div class="field">
                            <label>📤 Ô tải lên tệp Quyết định / DS phân công</label>
                            <div class="qd-file-drop">
                                <label class="btn btn-sm btn-blue" style="cursor:pointer; width:100%;">
                                    Chọn tệp (PDF, Ảnh, Word, Excel)
                                    <input type="file" id="qd-file-input" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf" style="display:none;" onchange="qdHandleFileChange(event)">
                                </label>
                                <div id="qd-file-chip-wrap" style="font-size:11px; color:#64748B;">
                                    Ảnh chụp tự nén gọn; tệp PDF/Word &le; 900 KB (tệp nặng hơn nên tải lên Google Drive rồi dán Link).
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                ${canPickGv ? `
                    <label style="display:inline-flex; align-items:center; gap:6px; font-size:12.5px; font-weight:700; color:#065F46; cursor:pointer;">
                        <input type="checkbox" id="qd-auto-approve" ${defAutoApprove ? 'checked' : ''}> Phê duyệt ngay khi lưu (cộng thẳng vào Tổng quan &amp; Biểu mẫu A4)
                    </label>
                ` : `
                    <div style="font-size:11.5px; color:#64748B;">
                        Khi bấm lưu, bản kê khai sẽ ở trạng thái <strong>Chờ duyệt</strong> và tự gửi lên <strong>Chuông thông báo 🔔</strong> của Trưởng khoa phê duyệt.
                    </div>
                `}
                ${isEdit ? `<div style="margin-top:6px; font-size:11.5px; color:#B45309; font-weight:700;">✏️ Đang mở chế độ chỉnh sửa bản ghi đã lưu.</div>` : ''}
            `;
        }

        function updateSaveNextButton(ctrls, show) {
            const oldBtn = document.getElementById('btn-qd-save-next');
            if (!show || !ctrls || !ctrls.saveBtn || activeEditLogId) {
                if (oldBtn) oldBtn.remove();
                return;
            }
            if (!oldBtn) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btn-qd-save-next';
                btn.className = 'btn btn-blue qd-save-next-btn';
                btn.textContent = '➕ Lưu & Nhập tiếp lớp khác cùng QĐ / DS phân công';
                btn.onclick = () => qdSaveEntry(true);
                if (ctrls.saveBtn.parentNode) {
                    ctrls.saveBtn.parentNode.insertBefore(btn, ctrls.saveBtn.nextSibling);
                }
            }
        }

        function syncInlineQdVisibility(body, ctrls, preserveValues) {
            if (!body || !ctrls || !ctrls.grpSel) return;
            const grpVal = ctrls.grpSel.value || '';
            const shouldShow = QD_GROUPS.has(grpVal);
            const titleEl = document.getElementById('modal-title');

            if (shouldShow) {
                const wasActive = isInlineQdActive;
                isInlineQdActive = true;
                setModalWideQd(true);

                // Ẩn gọn các ô thủ công bị thay thế (giữ nguyên Giảng viên, Hạng mục, Ngày ở phía trên)
                if (ctrls.detailEl) hideFieldSafely(ctrls.detailEl.closest('.field') || ctrls.detailEl, ctrls);
                if (ctrls.qtyEl) hideFieldSafely(ctrls.qtyEl.closest('.field') || ctrls.qtyEl, ctrls);
                if (ctrls.unitEl) hideFieldSafely(ctrls.unitEl.closest('.field') || ctrls.unitEl, ctrls);
                ctrls.proofBoxes.forEach(pb => hideFieldSafely(pb, ctrls));
                ctrls.extraEvidenceInputs.forEach(inp => hideFieldSafely(inp.closest('.field') || inp, ctrls));

                // Chọn quy định mặc định phù hợp với hạng mục đang chọn
                let desiredRule = activeRuleKey;
                if (pendingForceRuleKey) {
                    desiredRule = pendingForceRuleKey;
                    pendingForceRuleKey = null;
                } else if (!preserveValues) {
                    if (grpVal === 'Chấm Thu hoạch') desiredRule = 'dd';
                    else if (grpVal === 'Chấm KLTN') desiredRule = 'e';
                    else if (!wasActive || desiredRule === 'dd' || desiredRule === 'e') desiredRule = 'a';
                }

                // Tạo hoặc giữ khối tính giờ QĐ 988 ngay trong #modal-body (ngay trên nút Lưu)
                let box = document.getElementById('qd-inline-box');
                if (!box) {
                    box = document.createElement('div');
                    box.id = 'qd-inline-box';
                    box.className = 'qd-inline-box';
                    box.innerHTML = buildInlineQdHTML(desiredRule, savedInlineDraft);
                    if (ctrls.saveBtn && ctrls.saveBtn.parentNode === body) {
                        body.insertBefore(box, ctrls.saveBtn);
                    } else if (ctrls.saveBtn && ctrls.saveBtn.closest('.toolbar')) {
                        const tb = ctrls.saveBtn.closest('.toolbar');
                        tb.parentNode.insertBefore(box, tb);
                    } else {
                        body.appendChild(box);
                    }
                }

                const badge = document.getElementById('qd-inline-cat-badge');
                if (badge) badge.textContent = CATEGORY_LABELS[grpVal] || grpVal;

                if (titleEl && activeEditLogId) {
                    titleEl.textContent = '✏️ Chỉnh sửa Giờ quy đổi Chấm thi (QĐ 988)';
                }
                if (ctrls.saveBtn) {
                    ctrls.saveBtn.textContent = activeEditLogId
                        ? '💾 Cập nhật bản ghi (QĐ 988)'
                        : '💾 Lưu & Đóng (QĐ 988)';
                }
                updateSaveNextButton(ctrls, true);

                qdApplyRuleToUI(desiredRule, grpVal, preserveValues && savedInlineDraft ? savedInlineDraft.factor : null, !!preserveValues);
                qdRefreshFileChip();
                qdRefreshUrlPreview();
                qdRecalcLive();
            } else {
                if (isInlineQdActive) {
                    snapshotInlineDraft();
                }
                isInlineQdActive = false;
                setModalWideQd(false);

                const box = document.getElementById('qd-inline-box');
                if (box) box.remove();

                restoreHiddenOriginalFields(body);
                updateSaveNextButton(ctrls, false);

                if (titleEl && origModalTitleText) titleEl.textContent = origModalTitleText;
                if (ctrls.saveBtn && origSaveBtnText) ctrls.saveBtn.textContent = origSaveBtnText;
            }
            lastSelectedGroup = grpVal;
        }

        function attachInlineQdToLogModal(editLogObj) {
            const body = document.getElementById('modal-body');
            const ctrls = findLogModalControls(body);
            if (!ctrls) return;

            const titleEl = document.getElementById('modal-title');
            origModalTitleText = titleEl ? titleEl.textContent : 'Tự nhập đầu việc';
            origSaveBtnText = ctrls.saveBtn ? ctrls.saveBtn.textContent : 'Lưu';

            // Đảm bảo có đủ 4 hạng mục chấm thi QĐ 988 trong ô Hạng mục gốc
            ensureGroupOptionsAndLabels(ctrls.grpSel);

            // Chặn sự kiện click trên nút Lưu gốc khi đang dùng chế độ QĐ 988 (tránh chạy 2 lần)
            if (ctrls.saveBtn && !ctrls.saveBtn.__qdBoundSave) {
                ctrls.saveBtn.__qdBoundSave = true;
                ctrls.saveBtn.addEventListener('click', function (ev) {
                    if (isInlineQdActive) {
                        ev.preventDefault();
                        ev.stopImmediatePropagation();
                        ev.stopPropagation();
                        qdSaveEntry(false);
                    }
                }, true);
            }

            // Theo dõi khi người dùng đổi Hạng mục ngay trong hộp thoại
            if (!ctrls.grpSel.__qdInlineBound) {
                ctrls.grpSel.__qdInlineBound = true;
                ctrls.grpSel.addEventListener('change', () => {
                    if (isHydratingEdit) return;
                    setTimeout(() => {
                        const freshCtrls = findLogModalControls(document.getElementById('modal-body'));
                        if (freshCtrls) syncInlineQdVisibility(document.getElementById('modal-body'), freshCtrls, false);
                    }, 0);
                });
            }

            // Nếu đang mở ở chế độ Sửa bản ghi cũ hoặc truyền sẵn hạng mục
            if (editLogObj && editLogObj.qdCalc) {
                const q = editLogObj.qdCalc;
                isHydratingEdit = true;
                try {
                    activeEditLogId = editLogObj.id;
                    activeRuleKey = q.ruleKey || 'a';
                    savedInlineDraft = {
                        ruleKey: q.ruleKey || 'a',
                        className: q.className || '',
                        subject: q.subject || '',
                        note: q.note || '',
                        totalPapers: q.totalPapers,
                        gradersCount: q.gradersCount,
                        rounds: q.rounds,
                        factor: q.factor,
                        decisionNo: q.decisionNo || '',
                        proofUrl: q.proofUrl || '',
                        autoApprove: editLogObj.status === 'Đã duyệt'
                    };
                    stagedFile = q.proofFileData ? {
                        name: q.proofFileName || 'quyet-dinh.pdf',
                        type: q.proofFileType || 'application/octet-stream',
                        size: q.proofFileSize || 0,
                        dataUrl: q.proofFileData
                    } : null;

                    if (ctrls.gvEl && canSelectAnyLecturer()) ctrls.gvEl.value = editLogObj.gvId;
                    if (ctrls.dateEl) ctrls.dateEl.value = q.examDate || editLogObj.date || formatDateLocalISO(new Date());
                    ctrls.grpSel.value = editLogObj.group;
                    ctrls.grpSel.dispatchEvent(new Event('change'));
                } finally {
                    isHydratingEdit = false;
                }
                syncInlineQdVisibility(body, ctrls, true);
                return;
            }

            if (pendingForceGroup) {
                ctrls.grpSel.value = pendingForceGroup;
                pendingForceGroup = null;
                ctrls.grpSel.dispatchEvent(new Event('change'));
            }

            syncInlineQdVisibility(body, ctrls, false);
        }

        /**
         * Giữ tương thích ngược: nếu nơi nào gọi openQuyDoiModal thì vẫn mở đúng
         * hộp thoại "+ Tự nhập" gốc và chọn sẵn hạng mục chấm thi tương ứng
         */
        function openQuyDoiModal(defaultRuleKey, editLogObj) {
            if (editLogObj && editLogObj.qdCalc) {
                pendingEditLogObj = editLogObj;
            } else {
                const rKey = defaultRuleKey || 'a';
                pendingForceRuleKey = rKey;
                pendingForceGroup = rKey === 'dd' ? 'Chấm Thu hoạch' : (rKey === 'e' ? 'Chấm KLTN' : 'Chấm thi');
            }
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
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
                factorInp.value = (isInitial && keepFactor !== null && isFinite(Number(keepFactor)))
                    ? keepFactor
                    : rule.defaultFactor;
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
            const rule = getRuleByKey(ruleKey);
            const body = document.getElementById('modal-body');
            const ctrls = findLogModalControls(body);

            // Tự đồng bộ ô Hạng mục gốc ở trên cho khớp với quy định a–e vừa bấm
            if (ctrls && ctrls.grpSel) {
                let targetCat = ctrls.grpSel.value;
                if (rule.key === 'dd') targetCat = 'Chấm Thu hoạch';
                else if (rule.key === 'e') targetCat = 'Chấm KLTN';
                else if (targetCat !== 'Chấm thi TN') targetCat = 'Chấm thi';

                if (ctrls.grpSel.value !== targetCat) {
                    ctrls.grpSel.value = targetCat;
                    const badge = document.getElementById('qd-inline-cat-badge');
                    if (badge) badge.textContent = CATEGORY_LABELS[targetCat] || targetCat;
                }
            }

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

            // Đồng bộ thầm giá trị giờ & nội dung về ô gốc đang ẩn
            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            if (ctrls && isInlineQdActive) {
                if (ctrls.qtyEl) ctrls.qtyEl.value = String(calc.personalHours);
                const cls = String((document.getElementById('qd-class') || {}).value || '').trim();
                const sub = String((document.getElementById('qd-subject') || {}).value || '').trim();
                if (ctrls.detailEl && cls) {
                    ctrls.detailEl.value = `${CATEGORY_LABELS[ctrls.grpSel.value] || ctrls.grpSel.value} (${calc.rule.code}) — Lớp: ${cls}${sub ? ' — ' + sub : ''}`;
                }
            }
        }
// ... existing code ...
        function qdClearFile() {
            stagedFile = null;
            const inp = document.getElementById('qd-file-input');
            if (inp) inp.value = '';
            qdRefreshFileChip();
        }

        // =====================================================================
        // 7. XEM TRƯỚC TỆP ĐÍNH KÈM (OVERLAY ĐỘC LẬP, KHÔNG MẤT FORM ĐANG NHẬP)
// ... existing code ...
        // =========================================================================
        // 8. LƯU BẢN KÊ KHAI VÀO state.logs (ĐỒNG BỘ GOOGLE SHEETS & TỔNG HỢP A4)
        // =========================================================================
        function qdSaveEntry(keepOpenForNext) {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            const gvId = (canSelectAnyLecturer() && ctrls && ctrls.gvEl && ctrls.gvEl.value)
                ? ctrls.gvEl.value
                : u.id;
            const category = (ctrls && ctrls.grpSel && QD_GROUPS.has(ctrls.grpSel.value))
                ? ctrls.grpSel.value
                : (activeRuleKey === 'dd' ? 'Chấm Thu hoạch' : (activeRuleKey === 'e' ? 'Chấm KLTN' : 'Chấm thi'));
            const date = (ctrls && ctrls.dateEl && ctrls.dateEl.value)
                ? ctrls.dateEl.value
                : formatDateLocalISO(new Date());

            const className = String((document.getElementById('qd-class') || {}).value || '').trim();
            const subject = String((document.getElementById('qd-subject') || {}).value || '').trim();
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
                version: 2,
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

            const targetLog = activeEditLogId ? st.logs.find(l => l && l.id === activeEditLogId) : null;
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
                snapshotInlineDraft();
                qdRecalcLive();
            } else {
                activeEditLogId = null;
                savedInlineDraft = null;
                stagedFile = null;
                isInlineQdActive = false;
                setModalWideQd(false);
                closeModal();
                showToast(msg);
            }
        }

        function qdEditLog(logId) {
            const st = getState();
            const target = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!target || !target.qdCalc) return;
            pendingEditLogObj = target;
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }

        // =========================================================================
        // 9. XUẤT EXCEL (.XLS) BẢNG KÊ GIỜ QUY ĐỔI CHẤM THI (CHUẨN QĐ 988)
// ... existing code ...
        // =========================================================================
        // 10. GẮN WRAPPER AN TOÀN VÀO HỘP THOẠI "+ TỰ NHẬP" GỐC (KHÔNG SỬA index.html)
        // =========================================================================
        function installHooks() {
            const origCloseModal = window.closeModal;
            if (typeof origCloseModal === 'function' && !origCloseModal.__wrappedQd) {
                const wrapped = function () {
                    setModalWideQd(false);
                    isInlineQdActive = false;
                    activeEditLogId = null;
                    pendingEditLogObj = null;
                    pendingForceRuleKey = null;
                    pendingForceGroup = null;
                    savedInlineDraft = null;
                    stagedFile = null;
                    return origCloseModal.apply(this, arguments);
                };
                wrapped.__wrappedQd = true;
                window.closeModal = wrapped;
            }

            const origOpenLog = window.openLogModal;
            if (typeof origOpenLog === 'function' && !origOpenLog.__wrappedQd) {
                const wrapped = function () {
                    const editObj = pendingEditLogObj;
                    pendingEditLogObj = null;
                    if (!editObj) {
                        activeEditLogId = null;
                        savedInlineDraft = null;
                        stagedFile = null;
                        isInlineQdActive = false;
                    }
                    setModalWideQd(false);
                    const res = origOpenLog.apply(this, arguments);
                    setTimeout(() => attachInlineQdToLogModal(editObj), 15);
                    return res;
                };
                wrapped.__wrappedQd = true;
                window.openLogModal = wrapped;
            }

            const origSaveLog = window.saveLog;
            if (typeof origSaveLog === 'function' && !origSaveLog.__wrappedQd) {
                const wrappedSave = function () {
                    if (isInlineQdActive) {
                        qdSaveEntry(false);
                        return;
                    }
                    return origSaveLog.apply(this, arguments);
                };
                wrappedSave.__wrappedQd = true;
                window.saveLog = wrappedSave;
            }

            ['renderLogs', 'renderAll', 'switchTab', 'deleteLog', 'toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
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
                if (e.key === 'Escape') {
                    const ov = document.getElementById('qd-file-preview-overlay');
                    if (ov && ov.classList.contains('open')) {
                        e.stopPropagation();
                        qdClosePreview();
                    }
                }
            }, true);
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
            qdFilterByGroup,
            qdQuickFilterExamLogs
        });

        installHooks();
        ensureButtonsAndPanelDOM();
        renderQdSummaryPanel();
        enhanceLogsTableRows();
    }
// ... existing code ...