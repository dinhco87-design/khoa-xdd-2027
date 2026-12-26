// ... existing code ...
(function () {
    'use strict';

    const VERSION_TAG = '4.5';

    // Mã 3 giảng viên kiêm giảng tách khỏi nhóm 13 GV cơ hữu Khoa XDĐ
// ... existing code ...
    const CONVERT_GROUPS = new Set(CONVERT_OPTIONS.map(o => o.value));
    const EXAM_GROUPS = new Set(['Chấm thi', 'Chấm Thu hoạch', 'Chấm thi TN', 'Chấm KLTN']);
    const DGTG_GROUPS = new Set(['Dự giờ', 'Thao giảng']);

    // Cấu hình lọc lõi riêng cho từng ô trong 4 hạng mục chính
    const BUCKET_META = {
        CONVERT: {
            title: '🧮 Giờ quy đổi (QCCTNB 2026)',
            editTitle: '✏️ Chỉnh sửa Giờ quy đổi (QCCTNB 2026)',
            allowed: CONVERT_GROUPS,
            filterAllLabel: 'Tất cả mục Quy đổi (11)'
        },
        NCKH: {
            title: '💡 Nghiên cứu khoa học (NCKH)',
            allowed: new Set(['NCKH']),
            note: 'Kê khai công trình / bài viết theo QĐ 988 — tự động cộng vào biểu mẫu A4 NCKH.'
        },
        NCTT: {
            title: '🧭 Nghiên cứu thực tế (NCTT)',
            allowed: new Set(['NCTT']),
            note: 'Kê khai đợt đi thực tế cơ sở (tính ngày). Giờ hướng dẫn / chấm thu hoạch nằm ở ô Giờ quy đổi.'
        },
        DGTG: {
            title: '👥 Dự giờ & Thao giảng',
            allowed: DGTG_GROUPS,
            filterAllLabel: 'Cả Dự giờ & Thao giảng'
        }
    };

    // =========================================================================
    // DANH MỤC 11 NHÓM GIỜ QUY ĐỔI CHUẨN QCCTNB 2026 (TRÍCH ĐÚNG TỪ PDF)
// ... existing code ...
    let showLogsHistory = false;    // Ẩn mặc định lịch sử để chỉ hiển thị gọn 4 hạng mục
    let pendingForceGroup = null;
    let pendingModalBucket = null;  // 'CONVERT' | 'NCKH' | 'NCTT' | 'DGTG' | null
    let activeModalBucket = null;
    let isAutoApproving = false;
// ... existing code ...
            /* -------------------------------------------------
               HỘP THOẠI NHÚNG QCCTNB 2026 & XEM TRƯỚC TỆP
               ------------------------------------------------- */
            .qd-bucket-bar {
                margin: 2px 0 11px;
            }
            .qd-bucket-chip {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 8px 11px;
                border-radius: 9px;
                font-size: 12px;
                font-weight: 600;
                line-height: 1.4;
                border: 1px solid transparent;
            }
            .qd-bucket-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                flex-shrink: 0;
            }
            .qd-bucket-chip.is-nckh {
                background: #EFF6FF;
                border-color: #BFDBFE;
                color: #1E3A8A;
            }
            .qd-bucket-chip.is-nckh .qd-bucket-dot { background: #1D4ED8; }
            .qd-bucket-chip.is-nctt {
                background: #ECFDF5;
                border-color: #A7F3D0;
                color: #065F46;
            }
            .qd-bucket-chip.is-nctt .qd-bucket-dot { background: #047857; }
            .qd-dgtg-seg {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
                padding: 5px;
                background: #F5F3FF;
                border: 1.5px solid #DDD6FE;
                border-radius: 11px;
            }
            .qd-dgtg-btn {
                border: 1px solid transparent;
                background: transparent;
                color: #5B21B6;
                font-size: 13px;
                font-weight: 800;
                padding: 8px 10px;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.14s ease;
            }
            .qd-dgtg-btn:hover {
                background: rgba(109, 40, 217, 0.08);
            }
            .qd-dgtg-btn.active {
                background: #6D28D9;
                color: #FFFFFF;
                box-shadow: 0 3px 8px rgba(109, 40, 217, 0.28);
            }

            .modal-box.qd-modal-wide {
// ... existing code ...
        function ensureGroupOptionsAndLabels(sel) {
            if (!sel) return;
            // Không nạp đè lại 15 mục khi ô <select> đang ở chế độ lọc riêng theo hạng mục
            if (sel.getAttribute('data-qd-filtered') === '1') return;

            CONVERT_OPTIONS.forEach(item => {
                let opt = Array.from(sel.options).find(o => o.value === item.value);
                if (opt) {
                    if (opt.textContent !== item.label) opt.textContent = item.label;
                } else {
                    opt = document.createElement('option');
                    opt.value = item.value;
                    opt.textContent = item.label;
                    sel.appendChild(opt);
                }
            });

            if (!sel.__qdAllOptions) {
                sel.__qdAllOptions = Array.from(sel.options).map(o => ({
                    value: o.value,
                    label: o.textContent
                }));
            }
        }

        /**
         * Lọc danh sách <option> thật trong DOM (tương thích 100% iOS Safari & Android)
         */
        function applySelectOptionsFilter(sel, allowedSet, allLabel) {
            if (!sel) return;
            ensureGroupOptionsAndLabels(sel);
            const fullList = sel.__qdAllOptions || [];
            const prevVal = sel.value;
            let nextList = [];

            if (!allowedSet) {
                nextList = fullList.slice();
                sel.removeAttribute('data-qd-filtered');
            } else {
                if (allLabel) {
                    nextList.push({ value: 'ALL', label: allLabel });
                }
                fullList.forEach(opt => {
                    if (allowedSet.has(opt.value)) {
                        nextList.push(opt);
                    }
                });
                sel.setAttribute('data-qd-filtered', '1');
            }

            if (!nextList.length) return;
            sel.innerHTML = nextList.map(opt =>
                `<option value="${esc(opt.value)}">${esc(opt.label)}</option>`
            ).join('');

            if (nextList.some(o => o.value === prevVal)) {
                sel.value = prevVal;
            } else {
                sel.value = nextList[0].value;
            }
        }

        /**
         * Đồng bộ ô lọc chi tiết #log-filter-group theo 5 tab của Lịch sử đã nhập
         */
        function syncFilterGroupDropdownOptions(cat) {
            const grpSel = document.getElementById('log-filter-group');
            if (!grpSel) return;
            const c = cat || 'ALL';
            if (c === 'CONVERT') {
                applySelectOptionsFilter(grpSel, CONVERT_GROUPS, BUCKET_META.CONVERT.filterAllLabel);
                grpSel.style.display = '';
            } else if (c === 'DGTG') {
                applySelectOptionsFilter(grpSel, DGTG_GROUPS, BUCKET_META.DGTG.filterAllLabel);
                grpSel.style.display = '';
            } else if (c === 'NCKH') {
                applySelectOptionsFilter(grpSel, BUCKET_META.NCKH.allowed, null);
                grpSel.style.display = 'none';
            } else if (c === 'NCTT') {
                applySelectOptionsFilter(grpSel, BUCKET_META.NCTT.allowed, null);
                grpSel.style.display = 'none';
            } else {
                applySelectOptionsFilter(grpSel, null, null);
                grpSel.style.display = '';
            }
        }
// ... existing code ...
                    <div class="qd-quick-grid">
                        <button type="button" class="qd-quick-card" style="--qc-color:#8B1A1A; --qc-bg:#FEF2F2;" onclick="qdOpenQuickModal('Chấm thi', 'g1_cham', 'CONVERT')">
                            <span class="qd-quick-ico">${getQuickIconSVG('calc')}</span>
// ... existing code ...
                        <button type="button" class="qd-quick-card" style="--qc-color:#1D4ED8; --qc-bg:#EFF6FF;" onclick="qdOpenQuickModal('NCKH', null, 'NCKH')">
                            <span class="qd-quick-ico">${getQuickIconSVG('nckh')}</span>
// ... existing code ...
                        <button type="button" class="qd-quick-card" style="--qc-color:#047857; --qc-bg:#ECFDF5;" onclick="qdOpenQuickModal('NCTT', null, 'NCTT')">
                            <span class="qd-quick-ico">${getQuickIconSVG('nctt')}</span>
// ... existing code ...
                        <button type="button" class="qd-quick-card" style="--qc-color:#6D28D9; --qc-bg:#F5F3FF;" onclick="qdOpenQuickModal('Dự giờ', null, 'DGTG')">
                            <span class="qd-quick-ico">${getQuickIconSVG('dgtg')}</span>
// ... existing code ...
            if (grpFilter) {
                ensureGroupOptionsAndLabels(grpFilter);
                if (ctrlRow && sortEl && !grpFilter.closest('#qd-ctrl-row')) {
                    ctrlRow.insertBefore(grpFilter, sortEl);
                    syncFilterGroupDropdownOptions(activeMainCategory);
                }
            }
// ... existing code ...
        function qdSetMainCategory(cat) {
            activeMainCategory = cat || 'ALL';
            showLogsHistory = true;
            const grpSel = document.getElementById('log-filter-group');
            if (grpSel) {
                syncFilterGroupDropdownOptions(activeMainCategory);
                if (activeMainCategory === 'NCKH') grpSel.value = 'NCKH';
                else if (activeMainCategory === 'NCTT') grpSel.value = 'NCTT';
                else grpSel.value = 'ALL';
                grpSel.dispatchEvent(new Event('change'));
            }
            syncFilterTabUI();
            renderQdSummaryPanel();
            applyLogsViewFiltersAndSort();
        }
// ... existing code ...
        function qdClearAllFilters() {
            activeMainCategory = 'ALL';
            searchQuery = '';
            sortMode = 'date_desc';
            const sEl = document.getElementById('qd-search-input');
            if (sEl) sEl.value = '';
            const sortEl = document.getElementById('qd-sort-select');
            if (sortEl) sortEl.value = 'date_desc';
            const grpSel = document.getElementById('log-filter-group');
            if (grpSel) {
                syncFilterGroupDropdownOptions('ALL');
                grpSel.value = 'ALL';
                grpSel.dispatchEvent(new Event('change'));
            }
            syncFilterTabUI();
            renderQdSummaryPanel();
            applyLogsViewFiltersAndSort();
        }

        function qdOpenQuickModal(targetGroupValue, forceItemKey, bucket) {
            const derived = bucket || (targetGroupValue ? getCategoryBucket(targetGroupValue) : null);
            pendingModalBucket = (derived && BUCKET_META[derived]) ? derived : null;
            pendingForceGroup = targetGroupValue || null;
            pendingForceItemKey = forceItemKey || null;
            activeEditLogId = null;
            savedInlineDraft = null;
            stagedFile = null;
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }

        function qdFilterByGroup(groupVal) {
            const sel = document.getElementById('log-filter-group');
            if (!sel) return;
            showLogsHistory = true;
            activeMainCategory = groupVal === 'ALL' ? 'ALL' : getCategoryBucket(groupVal);
            syncFilterGroupDropdownOptions(activeMainCategory);
            sel.value = groupVal || 'ALL';
            sel.dispatchEvent(new Event('change'));
            syncFilterTabUI();
            renderQdSummaryPanel();
            applyLogsViewFiltersAndSort();
        }
// ... existing code ...
        function restoreHiddenOriginalFields(body) {
            if (!body) return;
            body.querySelectorAll('[data-qd-hidden="1"]').forEach(el => {
                const prev = el.getAttribute('data-qd-prev-display') || '';
                el.style.display = prev;
                el.removeAttribute('data-qd-hidden');
                el.removeAttribute('data-qd-prev-display');
            });
        }

        function getSafeGroupWrapper(ctrls) {
            if (!ctrls || !ctrls.grpSel) return null;
            const grpField = ctrls.grpSel.closest('.field');
            if (grpField
                && !(ctrls.gvEl && grpField.contains(ctrls.gvEl))
                && !(ctrls.dateEl && grpField.contains(ctrls.dateEl))
                && !(ctrls.saveBtn && grpField.contains(ctrls.saveBtn))) {
                return grpField;
            }
            return ctrls.grpSel;
        }

        function restoreModalBucketUI(body) {
            const oldBar = document.getElementById('qd-bucket-bar');
            if (oldBar) oldBar.remove();
            if (!body) return;
            body.querySelectorAll('[data-qd-bucket-hidden="1"]').forEach(el => {
                el.style.display = el.getAttribute('data-qd-bucket-prev-display') || '';
                el.removeAttribute('data-qd-bucket-hidden');
                el.removeAttribute('data-qd-bucket-prev-display');
            });
        }

        /**
         * Khóa lọc đúng các đầu việc con bên trong modal theo ô đã bấm
         * - CONVERT: lọc 11 mục Quy đổi & ẩn dropdown trùng lặp (dùng bảng tính QCCTNB 2026)
         * - NCKH / NCTT: lọc đúng 1 mục duy nhất, ẩn dropdown & hiện nhãn gọn
         * - DGTG: lọc đúng 2 mục & thay bằng 2 nút chọn lớn [ Dự giờ ] / [ Thao giảng ]
         */
        function applyModalBucketUI(body, ctrls) {
            if (!body || !ctrls || !ctrls.grpSel) return;
            const titleEl = document.getElementById('modal-title');
            const prevMutating = isModalMutating;
            isModalMutating = true;
            try {
                restoreModalBucketUI(body);
                const bucket = activeModalBucket;
                const meta = bucket ? BUCKET_META[bucket] : null;
                if (!meta) {
                    applySelectOptionsFilter(ctrls.grpSel, null, null);
                    return;
                }

                // 1. Lọc chặt <option> trong #log-group đúng hạng mục đang mở
                const prevVal = ctrls.grpSel.value;
                applySelectOptionsFilter(ctrls.grpSel, meta.allowed, null);
                if (ctrls.grpSel.value !== prevVal && bucket !== 'CONVERT') {
                    isHydratingEdit = true;
                    try {
                        ctrls.grpSel.dispatchEvent(new Event('change'));
                        if (typeof window.onLogGroupChange === 'function') {
                            try { window.onLogGroupChange(); } catch (e) {}
                        }
                    } finally {
                        isHydratingEdit = false;
                    }
                }

                // 2. Ẩn ô chọn #log-group gốc bị trùng lặp (vẫn giữ DOM để saveLog đọc value)
                const grpWrap = getSafeGroupWrapper(ctrls);
                if (grpWrap) {
                    grpWrap.setAttribute('data-qd-bucket-prev-display', grpWrap.style.display || '');
                    grpWrap.setAttribute('data-qd-bucket-hidden', '1');
                    grpWrap.style.display = 'none';
                }

                // 3. Đặt tiêu đề & nút lưu đồng nhất theo đúng ô đã bấm
                if (titleEl) {
                    titleEl.textContent = (bucket === 'CONVERT' && activeEditLogId) ? meta.editTitle : meta.title;
                }
                if (bucket !== 'CONVERT' && ctrls.saveBtn) {
                    ctrls.saveBtn.textContent = '💾 Lưu & Ghi nhận ngay';
                }

                // 4. Dựng thanh nhãn gọn (NCKH / NCTT) hoặc cặp nút chọn nhanh (Dự giờ / Thao giảng)
                if (bucket !== 'CONVERT') {
                    const bar = document.createElement('div');
                    bar.id = 'qd-bucket-bar';
                    bar.className = 'qd-bucket-bar';

                    if (bucket === 'DGTG') {
                        const curVal = ctrls.grpSel.value || 'Dự giờ';
                        bar.innerHTML = `
                            <div class="qd-dgtg-seg" role="group" aria-label="Chọn Dự giờ hoặc Thao giảng">
                                <button type="button" class="qd-dgtg-btn ${curVal === 'Dự giờ' ? 'active' : ''}" data-val="Dự giờ" onclick="qdPickDgtgType('Dự giờ')">Dự giờ</button>
                                <button type="button" class="qd-dgtg-btn ${curVal === 'Thao giảng' ? 'active' : ''}" data-val="Thao giảng" onclick="qdPickDgtgType('Thao giảng')">Thao giảng</button>
                            </div>
                        `;
                    } else {
                        bar.innerHTML = `
                            <div class="qd-bucket-chip is-${bucket.toLowerCase()}">
                                <span class="qd-bucket-dot"></span>
                                <span>${esc(meta.note)}</span>
                            </div>
                        `;
                    }

                    if (grpWrap && grpWrap.parentNode) {
                        grpWrap.parentNode.insertBefore(bar, grpWrap.nextSibling);
                    } else {
                        body.insertBefore(bar, body.firstChild);
                    }
                }
            } finally {
                isModalMutating = prevMutating;
            }
        }

        function qdPickDgtgType(val) {
            if (!DGTG_GROUPS.has(val)) return;
            const body = document.getElementById('modal-body');
            const ctrls = findLogModalControls(body);
            if (!ctrls || !ctrls.grpSel) return;
            isHydratingEdit = true;
            try {
                ctrls.grpSel.value = val;
                ctrls.grpSel.dispatchEvent(new Event('change'));
                if (typeof window.onLogGroupChange === 'function') {
                    try { window.onLogGroupChange(); } catch (e) {}
                }
            } finally {
                isHydratingEdit = false;
            }
            document.querySelectorAll('#qd-bucket-bar .qd-dgtg-btn').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-val') === val);
            });
        }
// ... existing code ...
            // Chế độ Chỉnh sửa bản ghi cũ (hỗ trợ cả v3 lẫn v2)
            if (editLogObj && editLogObj.qdCalc) {
                const q = editLogObj.qdCalc;
                const mappedKey = q.itemKey || LEGACY_KEY_MAP[q.ruleKey] || DEFAULT_ITEM_BY_LOG_GROUP[editLogObj.group] || 'g1_cham';
                const info = getItemInfo(mappedKey);
                activeModalBucket = 'CONVERT';

                isHydratingEdit = true;
// ... existing code ...
                syncInlineQdVisibility(body, ctrls, true);
                applyModalBucketUI(body, ctrls);
                return;
            }

            // Hỗ trợ mở thẳng đúng nhóm từ 4 thẻ "Kê khai nhanh 1 chạm"
            if (pendingForceGroup) {
                const fg = pendingForceGroup;
                pendingForceGroup = null;
                if (Array.from(ctrls.grpSel.options).some(o => o.value === fg)) {
                    isHydratingEdit = true;
                    try {
                        ctrls.grpSel.value = fg;
                        if (!CONVERT_GROUPS.has(fg)) {
                            try { ctrls.grpSel.dispatchEvent(new Event('change')); } catch (e) {}
                            if (typeof window.onLogGroupChange === 'function') {
                                try { window.onLogGroupChange(); } catch (e) {}
                            }
                        }
                    } finally {
                        isHydratingEdit = false;
                    }
                }
            }

            syncInlineQdVisibility(body, ctrls, false);
            applyModalBucketUI(body, ctrls);
        }
// ... existing code ...
        function qdEditLog(logId) {
            const st = getState();
            const target = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!target || !target.qdCalc) return;
            pendingEditLogObj = target;
            pendingModalBucket = 'CONVERT';
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }
// ... existing code ...
        function resetModalStateOnClose() {
            restoreModalBucketUI(document.getElementById('modal-body'));
            setModalWideQd(false);
            isInlineQdActive = false;
            activeEditLogId = null;
            activeModalBucket = null;
            pendingModalBucket = null;
            pendingEditLogObj = null;
            pendingForceGroup = null;
            pendingForceItemKey = null;
            savedInlineDraft = null;
            stagedFile = null;
        }
// ... existing code ...
            const origOpenLog = window.openLogModal;
            if (typeof origOpenLog === 'function' && !origOpenLog.__wrappedQd) {
                const wrapped = function () {
                    const editObj = pendingEditLogObj;
                    pendingEditLogObj = null;
                    activeModalBucket = pendingModalBucket;
                    pendingModalBucket = null;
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
// ... existing code ...
                    if (!modalEl.classList.contains('open')) {
                        if (isInlineQdActive || activeEditLogId || activeModalBucket || document.getElementById('qd-bucket-bar') || document.querySelector('#app-modal .qd-modal-wide')) {
                            resetModalStateOnClose();
                        }
                        return;
                    }
// ... existing code ...
        function openQuyDoiModal(itemKeyOrLegacy, editLogObj) {
            pendingModalBucket = 'CONVERT';
            if (editLogObj && editLogObj.qdCalc) {
                pendingEditLogObj = editLogObj;
            } else if (itemKeyOrLegacy) {
// ... existing code ...
        Object.assign(window, {
            openQuyDoiModal,
            qdOpenQuickModal,
            qdPickDgtgType,
            qdToggleHistory,
// ... existing code ...