/**
 * =========================================================================
 * GÓI MỞ RỘNG: TỰ NHẬP GIỜ CÁ NHÂN & QUY ĐỔI QCCTNB 2026 (addon-quydoi.js — v5.2 FULL)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Nâng cấp v5.2:
 *  - Dọn bỏ 2 khai báo trùng của getLogHours() và getNcttDays() (vốn làm
 *    mất khả năng đọc trường dữ liệu cũ amount / startDate / endDate).
 *  - Chuẩn hóa getLogHours(), getNcttDays(), getDgtgCount() khớp 100% với
 *    addon-dashboard.js v4.4 & addon-forms.js v2.2.
 *  - Dùng getDgtgCount(lg) trong getSortMetric() để sắp xếp Dự giờ & TG chuẩn.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '5.2';
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);
    const MAX_RAW_FILE_BYTES = 900 * 1024; // 900 KB cho PDF / tệp gốc

    // 11 mã nhóm giờ quy đổi tương thích trực tiếp với addon-dashboard.js & Biểu mẫu A4
    const CONVERT_GROUPS = [
        'Ra đề thi',
        'Coi/Giám sát thi',
        'Chấm thi',
        'Hướng dẫn NCTT',
        'Chấm Thu hoạch',
        'Hướng dẫn KL',
        'UVHĐ chấm TN',
        'Chấm thi TN',
        'UVHĐ chấm KL',
        'Chấm KLTN',
        'Chủ nhiệm Lớp'
    ];
    const CONVERT_GROUP_SET = new Set(CONVERT_GROUPS);
    const DGTG_GROUPS = ['Dự giờ', 'Thao giảng'];

    // =========================================================================
    // 1. DANH MỤC 11 NHÓM NHIỆM VỤ / 43 DÒNG ĐỊNH MỨC (QCCTNB NĂM 2026 — GIA LAI)
    // =========================================================================
    const QC_GROUPS = [
        {
            key: 'g1',
            stt: '1',
            title: '1. Thi học phần',
            note: '',
            items: [
                {
                    id: 'g1_coi',
                    label: 'Coi thi',
                    group: 'Coi/Giám sát thi',
                    rate: 0.5,
                    unit: 'tiết/tiết coi thi',
                    qtyLabel: 'Số tiết coi thi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '0,5 × số tiết coi thi'
                },
                {
                    id: 'g1_cham',
                    label: 'Chấm bài thi',
                    group: 'Chấm thi',
                    rate: 0.2,
                    unit: 'tiết/bài/lượt',
                    qtyLabel: 'Tổng số bài thi',
                    formula: 'item_turn',
                    defaultQty: 40,
                    defaultTurns: 2,
                    note: '0,2 × số bài × số lượt (5 bài = 1 tiết)'
                },
                {
                    id: 'g1_rade_viet',
                    label: 'Ra đề thi và đáp án — Viết',
                    group: 'Ra đề thi',
                    rate: 1.5,
                    unit: 'tiết/đề',
                    qtyLabel: 'Số đề thi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: 'Định mức đã bao gồm làm đáp án'
                },
                {
                    id: 'g1_rade_vandap',
                    label: 'Ra đề thi và đáp án — Vấn đáp',
                    group: 'Ra đề thi',
                    rate: 0.3,
                    unit: 'tiết/đề',
                    qtyLabel: 'Số đề thi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: 'Định mức đã bao gồm làm đáp án'
                },
                {
                    id: 'g1_rade_tn',
                    label: 'Ra đề thi và đáp án — Trắc nghiệm',
                    group: 'Ra đề thi',
                    rate: 2,
                    unit: 'tiết/đề',
                    qtyLabel: 'Số đề thi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: 'Định mức đã bao gồm làm đáp án'
                },
                {
                    id: 'g1_dapan',
                    label: 'Làm đáp án',
                    group: 'Ra đề thi',
                    rate: 0,
                    unit: 'tiết/đề',
                    qtyLabel: 'Số đáp án',
                    formula: 'info_only',
                    defaultQty: 1,
                    isInfoOnly: true,
                    note: 'Đã tính ở dòng Ra đề thi và đáp án (không cộng trùng).'
                },
                {
                    id: 'g1_duyet',
                    label: 'Duyệt đề thi',
                    group: 'Ra đề thi',
                    rate: 0.5,
                    unit: 'tiết/đề',
                    qtyLabel: 'Số đề duyệt',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '0,5 × số đề'
                }
            ]
        },
        {
            key: 'g2',
            stt: '2',
            title: '2. Nghiên cứu thực tế',
            note: '',
            items: [
                {
                    id: 'g2_hd',
                    label: 'Hướng dẫn nghiên cứu thực tế',
                    group: 'Hướng dẫn NCTT',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi hướng dẫn',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '1,5 × số buổi (tối đa 2 GV/lớp/đợt)'
                },
                {
                    id: 'g2_cham_th',
                    label: 'Chấm bài thu hoạch',
                    group: 'Chấm Thu hoạch',
                    rate: 0.25,
                    unit: 'tiết/bài/lượt',
                    qtyLabel: 'Tổng số bài thu hoạch',
                    formula: 'item_turn',
                    defaultQty: 40,
                    defaultTurns: 2,
                    note: '0,25 × số bài × số lượt (4 bài = 1 tiết)'
                }
            ]
        },
        {
            key: 'g3',
            stt: '3',
            title: '3. Chủ nhiệm lớp',
            note: '15% số giờ chuẩn ngạch',
            items: [
                {
                    id: 'g3_cnl_gvc',
                    label: 'Chủ nhiệm lớp — GVC (15% × 290)',
                    group: 'Chủ nhiệm Lớp',
                    rate: 43.5,
                    unit: 'tiết/lớp',
                    qtyLabel: 'Số lớp chủ nhiệm',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    rankHint: 'GVC',
                    note: 'GVC: 290 × 15% = 43,5 tiết/lớp'
                },
                {
                    id: 'g3_cnl_gv',
                    label: 'Chủ nhiệm lớp — GV (15% × 270)',
                    group: 'Chủ nhiệm Lớp',
                    rate: 40.5,
                    unit: 'tiết/lớp',
                    qtyLabel: 'Số lớp chủ nhiệm',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    rankHint: 'GV',
                    note: 'GV: 270 × 15% = 40,5 tiết/lớp'
                }
            ]
        },
        {
            key: 'g4',
            stt: '4',
            title: '4. Ban quản lý lớp BD dưới 4 tuần',
            note: 'Tính theo cá nhân/lớp',
            items: [
                {
                    id: 'g4_tb',
                    label: 'Trưởng ban',
                    group: 'Chủ nhiệm Lớp',
                    rate: 5,
                    unit: 'tiết/người/lớp',
                    qtyLabel: 'Số lớp tham gia',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '5 × số lớp (tính riêng từng người)'
                },
                {
                    id: 'g4_pb',
                    label: 'Phó Ban',
                    group: 'Chủ nhiệm Lớp',
                    rate: 4,
                    unit: 'tiết/người/lớp',
                    qtyLabel: 'Số lớp tham gia',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '4 × số lớp (tính riêng từng người)'
                },
                {
                    id: 'g4_uv',
                    label: 'Ủy viên',
                    group: 'Chủ nhiệm Lớp',
                    rate: 3,
                    unit: 'tiết/người/lớp',
                    qtyLabel: 'Số lớp tham gia',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '3 × số lớp (tính riêng từng người)'
                }
            ]
        },
        {
            key: 'g5',
            stt: '5',
            title: '5. Hội đồng thi tốt nghiệp',
            note: 'Ghi chú PDF: 4 buổi',
            items: [
                {
                    id: 'g5_ct',
                    label: 'Chủ tịch',
                    group: 'UVHĐ chấm TN',
                    rate: 3,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '3 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    id: 'g5_pct',
                    label: 'Phó Chủ tịch',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '2 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    id: 'g5_uv',
                    label: 'Ủy viên',
                    group: 'UVHĐ chấm TN',
                    rate: 1,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '1 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    id: 'g5_tk_tt',
                    label: 'Thư ký / Thanh tra',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '2 × số buổi (ghi chú PDF: 4 buổi)'
                }
            ]
        },
        {
            key: 'g6',
            stt: '6',
            title: '6. Ban đề thi tốt nghiệp',
            note: 'Ghi chú PDF: 3 buổi',
            items: [
                {
                    id: 'g6_tb',
                    label: 'Trưởng ban (PDF để trống ĐM)',
                    group: 'Ra đề thi',
                    rate: null,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 3,
                    note: 'Tệp PDF gốc để trống định mức ô này — vui lòng tự nhập định mức thực tế.'
                },
                {
                    id: 'g6_uv',
                    label: 'Ủy viên (PDF để trống ĐM)',
                    group: 'Ra đề thi',
                    rate: null,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 3,
                    note: 'Tệp PDF gốc để trống định mức ô này — vui lòng tự nhập định mức thực tế.'
                },
                {
                    id: 'g6_tt',
                    label: 'Thanh tra Ban đề thi tốt nghiệp',
                    group: 'Ra đề thi',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 3,
                    note: '2 × số buổi (ghi chú PDF: 3 buổi)'
                }
            ]
        },
        {
            key: 'g7',
            stt: '7',
            title: '7. Ban coi thi tốt nghiệp',
            note: 'Ghi chú PDF: 4 buổi',
            items: [
                {
                    id: 'g7_tb',
                    label: 'Trưởng ban',
                    group: 'Coi/Giám sát thi',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '2 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    id: 'g7_pb',
                    label: 'Phó trưởng ban',
                    group: 'Coi/Giám sát thi',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '1,5 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    id: 'g7_cbct',
                    label: 'Cán bộ coi thi, giám sát',
                    group: 'Coi/Giám sát thi',
                    rate: 0.5,
                    unit: 'tiết/tiết coi thi/người',
                    qtyLabel: 'Số tiết coi thi',
                    formula: 'qty_rate',
                    defaultQty: 4,
                    note: '0,5 × số tiết coi thi'
                }
            ]
        },
        {
            key: 'g8',
            stt: '8',
            title: '8. Ban chấm thi tốt nghiệp',
            note: 'Ghi chú PDF: 2 buổi',
            items: [
                {
                    id: 'g8_tb',
                    label: 'Trưởng ban',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g8_pb',
                    label: 'Phó Trưởng ban',
                    group: 'UVHĐ chấm TN',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '1,5 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g8_tt',
                    label: 'Thanh tra chấm thi tốt nghiệp',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g8_tk',
                    label: 'Thư ký ban chấm thi',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g8_cham',
                    label: 'Chấm bài thi tốt nghiệp',
                    group: 'Chấm thi TN',
                    rate: 0.2,
                    unit: 'tiết/bài/lượt',
                    qtyLabel: 'Tổng số bài thi TN',
                    formula: 'item_turn',
                    defaultQty: 40,
                    defaultTurns: 2,
                    note: '0,2 × số bài × số lượt (5 bài = 1 tiết)'
                }
            ]
        },
        {
            key: 'g9',
            stt: '9',
            title: '9. Hướng dẫn, HĐ chấm khóa luận',
            note: 'Ghi chú PDF: 2 buổi',
            items: [
                {
                    id: 'g9_ct',
                    label: 'Chủ tịch',
                    group: 'UVHĐ chấm KL',
                    rate: 3,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '3 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g9_pct',
                    label: 'Phó Chủ tịch',
                    group: 'UVHĐ chấm KL',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g9_hd',
                    label: 'Hướng dẫn khóa luận',
                    group: 'Hướng dẫn KL',
                    rate: 8,
                    unit: 'tiết/khóa luận',
                    qtyLabel: 'Số khóa luận hướng dẫn',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '8 × số khóa luận'
                },
                {
                    id: 'g9_tt',
                    label: 'Thanh tra chấm khóa luận tốt nghiệp',
                    group: 'UVHĐ chấm KL',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g9_tk',
                    label: 'Thư ký Hội đồng chấm khóa luận',
                    group: 'UVHĐ chấm KL',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 2,
                    note: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    id: 'g9_cham',
                    label: 'Chấm khóa luận',
                    group: 'Chấm KLTN',
                    rate: 2,
                    unit: 'tiết/quyển/lượt',
                    qtyLabel: 'Tổng số quyển khóa luận',
                    formula: 'item_turn',
                    defaultQty: 5,
                    defaultTurns: 2,
                    note: '2 × số quyển × số lượt'
                }
            ]
        },
        {
            key: 'g10',
            stt: '10',
            title: '10. Hội đồng tuyển sinh',
            note: '',
            items: [
                {
                    id: 'g10_ct',
                    label: 'Chủ tịch',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '2 × số buổi'
                },
                {
                    id: 'g10_pct',
                    label: 'Phó Chủ tịch',
                    group: 'UVHĐ chấm TN',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '1,5 × số buổi'
                },
                {
                    id: 'g10_uv',
                    label: 'Ủy viên',
                    group: 'UVHĐ chấm TN',
                    rate: 1,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '1 × số buổi'
                },
                {
                    id: 'g10_tk',
                    label: 'Thư ký',
                    group: 'UVHĐ chấm TN',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '1,5 × số buổi'
                }
            ]
        },
        {
            key: 'g11',
            stt: '11',
            title: '11. Hội đồng xét tốt nghiệp',
            note: '',
            items: [
                {
                    id: 'g11_ct',
                    label: 'Chủ tịch',
                    group: 'UVHĐ chấm TN',
                    rate: 2,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '2 × số buổi'
                },
                {
                    id: 'g11_pct',
                    label: 'Phó Chủ tịch',
                    group: 'UVHĐ chấm TN',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '1,5 × số buổi'
                },
                {
                    id: 'g11_uv',
                    label: 'Ủy viên',
                    group: 'UVHĐ chấm TN',
                    rate: 1,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '1 × số buổi'
                },
                {
                    id: 'g11_tk',
                    label: 'Thư ký',
                    group: 'UVHĐ chấm TN',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    qtyLabel: 'Số buổi',
                    formula: 'qty_rate',
                    defaultQty: 1,
                    note: '1,5 × số buổi'
                }
            ]
        }
    ];

    // Trạng thái nội bộ
    let isInitialized = false;
    let initAttempts = 0;
    let isHistoryOpen = false;
    let activeTabFilter = 'ALL';      // 'ALL' | 'CONVERT' | 'NCKH' | 'NCTT' | 'DGTG'
    let activeSubGroup = 'ALL';
    let activeGvFilter = 'SELF';      // 'SELF' | 'ALL' | gvId
    let activeSearchText = '';
    let activeSortMode = 'newest';    // 'newest' | 'oldest' | 'qty_desc'
    let isAutoApproving = false;
    let isPatchingBell = false;

    // Trạng thái biểu mẫu Modal đang mở
    let modalState = {
        mode: 'CONVERT',              // 'CONVERT' | 'NCKH' | 'NCTT' | 'DGTG'
        allowModeSwitch: false,
        editId: null,
        selectedGroupKey: 'g1',
        selectedTaskId: 'g1_cham',
        dgtgType: 'Dự giờ',
        proofName: '',
        proofData: '',
        proofType: ''
    };

    // =========================================================================
    // 2. HÀM TIỆN ÍCH AN TOÀN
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

    function fmtNum(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 2;
        const p = Math.pow(10, d);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function todayISO() {
        const APP = getApp();
        if (APP && typeof APP.formatDateLocalISO === 'function') {
            return APP.formatDateLocalISO(new Date());
        }
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function fmtDateVN(iso) {
        if (!iso) return '—';
        const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso);
    }

    function calcInclusiveDays(fromIso, toIso) {
        if (!fromIso || !toIso) return 0;
        const d1 = new Date(fromIso + 'T12:00:00');
        const d2 = new Date(toIso + 'T12:00:00');
        if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 < d1) return 0;
        return Math.round((d2 - d1) / 86400000) + 1;
    }

    function toastSafe(msg) {
        const APP = getApp();
        if (APP && typeof APP.showToast === 'function') {
            APP.showToast(msg);
            return;
        }
        const el = document.getElementById('toast');
        if (!el) return;
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el.__qdTimer);
        el.__qdTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
    }

    function saveStateSafe(silent) {
        const APP = getApp();
        if (!APP || typeof APP.saveState !== 'function') return;
        try {
            APP.saveState(silent);
        } catch (err) {
            console.warn('[addon-quydoi.js] Lỗi saveState:', err);
        }
    }

    function isCoreLecturer(l) {
        return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
    }

    function getCoreLecturers() {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
    }

    function isPrivileged(u) {
        const APP = getApp();
        const user = u || (APP && APP.getCurrentUser ? APP.getCurrentUser() : null);
        if (!user) return false;
        if (user.isHead || user.isTech || user.id === 'GV01' || user.id === 'GV13') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(user));
    }

    function getLecturerById(gvId) {
        const list = getCoreLecturers();
        return list.find(l => l.id === gvId) || null;
    }

    function getLecturerName(gvId) {
        const gv = getLecturerById(gvId);
        return gv ? gv.name : (gvId || '—');
    }

    function getCategoryBucket(groupName) {
        const g = String(groupName || '').trim();
        if (CONVERT_GROUP_SET.has(g)) return 'CONVERT';
        if (g === 'NCKH' || /nckh|nghiên cứu khoa học/i.test(g)) return 'NCKH';
        if (g === 'NCTT' || (/nctt|thực tế/i.test(g) && !/hướng dẫn|chấm|thu hoạch/i.test(g))) return 'NCTT';
        if (g === 'Dự giờ' || g === 'Thao giảng' || /dự giờ|thao giảng/i.test(g)) return 'DGTG';
        return 'CONVERT';
    }

    function getLogHours(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && lg.qdCalc.personalHours !== '' && lg.qdCalc.personalHours !== null && isFinite(Number(lg.qdCalc.personalHours))) {
            return Number(lg.qdCalc.personalHours);
        }
        const candidates = [lg.qty, lg.hours, lg.amount];
        for (let i = 0; i < candidates.length; i++) {
            const raw = candidates[i];
            if (raw !== undefined && raw !== null && raw !== '') {
                const n = Number(raw);
                if (isFinite(n)) return n;
            }
        }
        return 0;
    }

    function getNcttDays(lg) {
        if (!lg) return 0;
        const directRaw = lg.days !== undefined && lg.days !== '' ? lg.days : (lg.qty !== undefined && lg.qty !== '' ? lg.qty : lg.amount);
        const direct = Number(directRaw);
        if (directRaw !== undefined && directRaw !== null && directRaw !== '' && isFinite(direct) && direct > 0) {
            return direct;
        }
        const fromIso = String(lg.fromDate || lg.startDate || lg.date || '').slice(0, 10);
        const toIso = String(lg.toDate || lg.endDate || fromIso).slice(0, 10);
        return calcInclusiveDays(fromIso, toIso);
    }

    function getDgtgCount(lg) {
        if (!lg) return 1;
        const n = Number(lg.qty !== undefined ? lg.qty : lg.amount);
        return (isFinite(n) && n >= 1) ? Math.round(n) : 1;
    }

    function findTaskById(taskId) {
        for (let i = 0; i < QC_GROUPS.length; i++) {
            const g = QC_GROUPS[i];
            const found = g.items.find(it => it.id === taskId);
            if (found) return { group: g, item: found };
        }
        return { group: QC_GROUPS[0], item: QC_GROUPS[0].items[0] };
    }

    function findTaskByGroupName(grpName) {
        for (let i = 0; i < QC_GROUPS.length; i++) {
            const g = QC_GROUPS[i];
            const found = g.items.find(it => it.group === grpName && !it.isInfoOnly);
            if (found) return { group: g, item: found };
        }
        return { group: QC_GROUPS[0], item: QC_GROUPS[0].items[1] || QC_GROUPS[0].items[0] };
    }

    function computeQcHours(item, rawQty, customRate, people, turns) {
        const qty = Math.max(0, Number(rawQty) || 0);
        const ppl = Math.max(1, Math.round(Number(people) || 1));
        const trn = Math.max(1, Number(turns) || 1);
        const isMissingRate = item.rate === null || item.rate === undefined;
        const effRate = isMissingRate ? Math.max(0, Number(customRate) || 0) : Number(item.rate);

        if (item.isInfoOnly || item.formula === 'info_only') {
            return {
                rate: 0,
                hours: 0,
                people: 1,
                turns: 1,
                isMissingRate: false,
                formulaText: 'Đã tính gộp ở dòng Ra đề thi và đáp án (0 giờ cộng thêm).'
            };
        }

        if (item.formula === 'item_turn') {
            const raw = (qty / ppl) * trn * effRate;
            const rounded = Math.round(raw * 100) / 100;
            const parts = [];
            parts.push(ppl > 1 ? `(${fmtNum(qty, 1)} ÷ ${ppl} người)` : fmtNum(qty, 1));
            parts.push(`× ${fmtNum(trn, 1)} lượt`);
            parts.push(`× ${fmtNum(effRate, 2)}`);
            return {
                rate: effRate,
                hours: rounded,
                people: ppl,
                turns: trn,
                isMissingRate,
                formulaText: `${parts.join(' ')} = ${fmtNum(rounded, 2)} giờ chuẩn`
            };
        }

        const raw = qty * effRate;
        const rounded = Math.round(raw * 100) / 100;
        return {
            rate: effRate,
            hours: rounded,
            people: 1,
            turns: 1,
            isMissingRate,
            formulaText: `${fmtNum(qty, 2)} × ${fmtNum(effRate, 2)} = ${fmtNum(rounded, 2)} giờ chuẩn`
        };
    }

    function getQuickIconSVG(name) {
        switch (name) {
            case 'plus':
                return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5.2" x2="12" y2="18.8"></line><line x1="5.2" y1="12" x2="18.8" y2="12"></line></svg>';
            default:
                return '';
        }
    }

    function countTotalQcTasks() {
        return QC_GROUPS.reduce((sum, g) => sum + g.items.length, 0);
    }

    // =========================================================================
    // 3. NẠP CSS (4 NÚT CAPSULE TINH GIẢN + THANH LỊCH SỬ GẬP GỌN + MODAL)
    // =========================================================================
    function injectStyles() {
        if (document.head && !document.querySelector('link[href*="Barlow+Condensed"]')) {
            const fontLink = document.createElement('link');
            fontLink.id = 'qd-font-barlow';
            fontLink.rel = 'stylesheet';
            fontLink.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&display=swap';
            document.head.appendChild(fontLink);
        }

        let style = document.getElementById('addon-quydoi-css');
        if (!style) {
            style = document.createElement('style');
            style.id = 'addon-quydoi-css';
            document.head.appendChild(style);
        }

        style.textContent = `
            /* Ẩn các thành phần rườm rà gốc CHỈ KHI v4.8 đã nạp xong */
            #tab-logs.qd-v4-active > .section-head > .toolbar:not(.qd-head-tools),
            #tab-logs.qd-v4-active > div[style*="#EFF6FF"],
            #tab-logs.qd-v4-active > .panel:not(#qd-history-shell) {
                display: none !important;
            }

            #tab-logs.qd-v4-active .section-head {
                align-items: center;
                margin-bottom: 18px;
                padding-bottom: 12px;
                border-bottom: 1px solid #E2E8F0;
            }
            #tab-logs.qd-v4-active .section-title {
                font-size: 20px;
                font-weight: 800;
                color: #0F172A;
            }
            #tab-logs.qd-v4-active .section-sub {
                font-size: 12.5px;
                color: #64748B;
            }

            /* Hai nút tiện ích mảnh góc phải */
            .qd-head-tools {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 7px;
            }
            .qd-outline-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 6.5px 11px;
                border-radius: 8px;
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
            }
            .qd-outline-btn:hover {
                background: #F8FAFC;
                border-color: #8B1A1A;
                color: #8B1A1A;
            }
            .qd-outline-btn.is-green:hover {
                border-color: #059669;
                color: #047857;
                background: #ECFDF5;
            }

            /* -------------------------------------------------
               LƯỚI 4 NÚT HẠNG MỤC KIỂU CAPSULE NÉN GỌN
               - Laptop (> 900px): 4 mục / 1 hàng ngang
               - Điện thoại / Tablet dọc (<= 900px): 2 hàng x 2 cột
               ------------------------------------------------- */
            #qd-quick-panel {
                margin-bottom: 16px;
                min-width: 0;
                max-width: 100%;
            }
            .qd-quick-grid {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 10px;
                width: 100%;
                min-width: 0;
                align-items: stretch;
            }
            #qd-quick-panel .qd-quick-card {
                -webkit-appearance: none;
                appearance: none;
                touch-action: manipulation;
                box-sizing: border-box;
                position: relative;
                width: 100%;
                height: 100%;
                min-width: 0;
                min-height: 58px;
                display: flex;
                flex-direction: row;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 7px 8px 7px 7px;
                border-radius: 999px;
                border: 1.5px solid #D2D8E0;
                background: linear-gradient(180deg, #FFFFFF 0%, #FBFBFD 100%);
                color: #0E1F38;
                text-align: left;
                cursor: pointer;
                font-variant-numeric: tabular-nums;
                box-shadow:
                    0 3px 10px rgba(15, 23, 42, 0.07),
                    inset 0 1px 0 rgba(255, 255, 255, 0.96);
                transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.16s ease, border-color 0.16s ease;
            }
            @media (hover: hover) {
                #qd-quick-panel .qd-quick-card:hover {
                    transform: translateY(-2px);
                    border-color: #C81E2B;
                    box-shadow:
                        0 8px 18px rgba(153, 27, 27, 0.14),
                        inset 0 1px 0 #FFFFFF;
                }
            }
            #qd-quick-panel .qd-quick-card:active {
                transform: translateY(0) scale(0.99);
                box-shadow: 0 2px 5px rgba(15, 23, 42, 0.12);
            }
            #qd-quick-panel .qd-quick-card:focus-visible {
                outline: 2.5px solid #1E73BE;
                outline-offset: 2px;
            }

            /* Nút tròn đỏ dấu + trắng */
            .qd-quick-ico {
                box-sizing: border-box;
                flex: 0 0 clamp(34px, 2.9vw, 42px);
                width: clamp(34px, 2.9vw, 42px);
                height: clamp(34px, 2.9vw, 42px);
                border-radius: 50%;
                background: linear-gradient(135deg, #8A030A 0%, #C81018 50%, #E82329 100%);
                color: #FFFFFF;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                box-shadow:
                    0 2px 7px rgba(153, 27, 27, 0.32),
                    inset 0 1px 2px rgba(255, 255, 255, 0.28);
            }
            .qd-quick-ico svg {
                width: 56%;
                height: 56%;
                display: block;
            }

            /* Khối chữ giữa */
            .qd-quick-mid {
                flex: 1 1 auto;
                min-width: 0;
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 3px;
            }
            .qd-quick-title {
                display: block;
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                font-size: clamp(14.5px, 1.25vw, 18px);
                font-weight: 800;
                line-height: 1.05;
                letter-spacing: 0.25px;
                color: #0E1F38;
                text-transform: uppercase;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .qd-quick-line {
                display: block;
                width: 100%;
                height: 1.8px;
                border-radius: 2px;
                background: linear-gradient(90deg, #1E73BE 0%, #3B82F6 100%);
            }
            .qd-quick-cnt {
                display: block;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                font-size: clamp(10.5px, 0.85vw, 12px);
                font-weight: 700;
                line-height: 1.2;
                color: #9A5E5E;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            /* Nhãn pill nền hồng cam - viền vàng - chữ xanh dương */
            .qd-quick-badge {
                box-sizing: border-box;
                flex: 0 0 auto;
                min-width: clamp(64px, 5.8vw, 88px);
                height: clamp(34px, 2.9vw, 42px);
                padding: 0 clamp(8px, 0.85vw, 12px);
                border-radius: 999px;
                background: radial-gradient(ellipse at 50% 45%, #FFEADB 0%, #FBCBA8 68%, #F2B088 100%);
                border: 2.5px solid #F7EB85;
                box-shadow:
                    0 0 0 1px rgba(212, 184, 62, 0.42),
                    inset 0 2px 4px rgba(255, 255, 255, 0.68),
                    inset 0 -2px 5px rgba(190, 102, 56, 0.2);
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .qd-quick-val {
                display: block;
                font-family: "Barlow Condensed", "Roboto Condensed", "Arial Narrow", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                font-size: clamp(14.5px, 1.25vw, 18px);
                font-weight: 800;
                line-height: 1;
                letter-spacing: 0.15px;
                color: #006CB5;
                white-space: nowrap;
                text-shadow: 0 1px 0 rgba(255, 255, 255, 0.45);
            }

            /* -------------------------------------------------
               THANH GẬP GỌN "LỊCH SỬ ĐÃ NHẬP" (ĐÓNG MẶC ĐỊNH)
               ------------------------------------------------- */
            #qd-history-shell {
                background: #FFFFFF;
                border: 1px solid #E2E8F0;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
            }
            #qd-history-toggle {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 12px 16px;
                border: none;
                background: #F8FAFC;
                color: #0F172A;
                font-size: 13.5px;
                font-weight: 700;
                cursor: pointer;
                text-align: left;
                transition: background 0.14s ease;
            }
            #qd-history-toggle:hover {
                background: #F1F5F9;
            }
            .qd-hist-left {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .qd-hist-cnt {
                display: inline-flex;
                align-items: center;
                padding: 1.5px 8px;
                border-radius: 999px;
                background: #E2E8F0;
                color: #334155;
                font-size: 11.5px;
                font-weight: 700;
            }
            .qd-hist-arrow {
                font-size: 13px;
                color: #64748B;
                transition: transform 0.18s ease;
            }
            #qd-history-shell.is-open .qd-hist-arrow {
                transform: rotate(180deg);
            }
            #qd-history-body {
                display: none;
                border-top: 1px solid #E2E8F0;
            }
            #qd-history-shell.is-open #qd-history-body {
                display: block;
            }

            /* Thanh tab lọc + tìm kiếm bên trong Lịch sử */
            .qd-hist-controls {
                padding: 11px 14px;
                background: #FFFFFF;
                border-bottom: 1px solid #E2E8F0;
                display: flex;
                flex-direction: column;
                gap: 9px;
            }
            .qd-tabs-row {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
            }
            .qd-tab-pill {
                border: 1px solid #CBD5E1;
                background: #F8FAFC;
                color: #334155;
                border-radius: 999px;
                padding: 4.5px 11px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.13s ease, color 0.13s ease, border-color 0.13s ease;
            }
            .qd-tab-pill:hover {
                border-color: #8B1A1A;
                color: #8B1A1A;
            }
            .qd-tab-pill.active {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
            }
            #qd-ctrl-row {
                display: grid;
                grid-template-columns: minmax(180px, 1.5fr) repeat(3, minmax(120px, 1fr));
                gap: 8px;
                align-items: center;
            }
            #qd-ctrl-row.no-gv-filter {
                grid-template-columns: minmax(180px, 1.6fr) repeat(2, minmax(130px, 1fr));
            }
            #qd-ctrl-row .input,
            #qd-ctrl-row .select {
                padding: 6.5px 9px;
                font-size: 12.5px;
            }

            .qd-table-wrap {
                width: 100%;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
            }
            .qd-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12.5px;
            }
            .qd-table th {
                background: #F8FAFC;
                color: #475569;
                font-size: 11.5px;
                font-weight: 700;
                padding: 9px 11px;
                border-bottom: 1.5px solid #E2E8F0;
                text-align: left;
                white-space: nowrap;
            }
            .qd-table td {
                padding: 9px 11px;
                border-bottom: 1px solid #F1F5F9;
                vertical-align: top;
                color: #1E293B;
            }
            .qd-table tr:last-child td { border-bottom: none; }
            .qd-meta-line {
                font-size: 11.3px;
                color: #64748B;
                margin-top: 2px;
                line-height: 1.35;
            }
            .qd-val-chip {
                display: inline-block;
                padding: 2.5px 8px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 800;
                white-space: nowrap;
            }
            .qd-val-chip.is-convert { background: #FEF2F2; color: #8B1A1A; border: 1px solid #FECACA; }
            .qd-val-chip.is-nckh    { background: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE; }
            .qd-val-chip.is-nctt    { background: #ECFDF5; color: #047857; border: 1px solid #A7F3D0; }
            .qd-val-chip.is-dgtg    { background: #F5F3FF; color: #6D28D9; border: 1px solid #DDD6FE; }
            .qd-empty-row {
                text-align: center;
                padding: 22px 14px;
                color: #64748B;
                font-size: 12.5px;
            }

            /* -------------------------------------------------
               MODAL NHẬP LIỆU & BẢNG ĐỊNH MỨC
               ------------------------------------------------- */
            .modal-box.qd-modal-wide {
                max-width: 760px !important;
                width: min(760px, 100%);
            }
            .qd-modal-tabs {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 6px;
                margin-bottom: 12px;
            }
            .qd-modal-tab-btn {
                border: 1.5px solid #CBD5E1;
                background: #F8FAFC;
                color: #334155;
                border-radius: 8px;
                padding: 6.5px 6px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                text-align: center;
            }
            .qd-modal-tab-btn.active {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
            }

            .qd-calc-box {
                background: #F8FAFC;
                border: 1px solid #CBD5E1;
                border-left: 3.5px solid #8B1A1A;
                border-radius: 9px;
                padding: 11px 12px;
                margin-bottom: 12px;
            }
            .qd-calc-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 9px;
                font-size: 12px;
                font-weight: 800;
                color: #0F172A;
            }
            .qd-calc-result {
                margin-top: 9px;
                padding: 9px 11px;
                border-radius: 8px;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
            }
            .qd-calc-formula {
                font-size: 12px;
                color: #475569;
            }
            .qd-calc-total {
                font-size: 16.5px;
                font-weight: 800;
                color: #8B1A1A;
            }
            .qd-warn-box {
                margin-top: 8px;
                padding: 7px 10px;
                border-radius: 7px;
                background: #FFFBEB;
                border: 1px solid #FCD34D;
                color: #92400E;
                font-size: 11.8px;
                font-weight: 600;
            }
            .qd-info-box {
                margin-bottom: 10px;
                padding: 8px 11px;
                border-radius: 8px;
                background: #EFF6FF;
                border: 1px solid #BFDBFE;
                color: #1E3A8A;
                font-size: 12px;
                line-height: 1.45;
            }
            .qd-err-box {
                display: none;
                margin-bottom: 10px;
                padding: 8px 11px;
                border-radius: 8px;
                background: #FEF2F2;
                border: 1px solid #FCA5A5;
                color: #991B1B;
                font-size: 12px;
                font-weight: 700;
            }
            .qd-err-box.show { display: block; }

            .qd-dgtg-switch {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 8px;
                margin-bottom: 12px;
            }
            .qd-dgtg-btn {
                padding: 10px 12px;
                border-radius: 9px;
                border: 1.5px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                font-size: 13.5px;
                font-weight: 800;
                cursor: pointer;
                transition: all 0.14s ease;
            }
            .qd-dgtg-btn.active {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
                box-shadow: 0 3px 8px rgba(139, 26, 26, 0.24);
            }
            .qd-proof-box {
                background: #F8FAFC;
                border: 1px dashed #CBD5E1;
                border-radius: 9px;
                padding: 10px 12px;
                margin-bottom: 12px;
            }
            .qd-ref-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
            }
            .qd-ref-table th {
                position: sticky;
                top: 0;
                z-index: 2;
                background: #F1F5F9;
                color: #334155;
                font-weight: 800;
                padding: 8px 9px;
                border-bottom: 1.5px solid #CBD5E1;
                text-align: left;
            }
            .qd-ref-table td {
                padding: 7px 9px;
                border-bottom: 1px solid #E2E8F0;
                vertical-align: middle;
            }
            .qd-ref-table tr.qd-ref-grp td {
                background: #FEF2F2;
                color: #7F1D1D;
                font-weight: 800;
                font-size: 12.2px;
                padding: 7px 9px;
            }
            /* Laptop màn hình vừa/nhỏ (<= 1220px): giữ 4 mục gọn trên 1 hàng, không tràn chữ */
            @media (max-width: 1220px) {
                .qd-quick-grid { gap: 8px; }
                #qd-quick-panel .qd-quick-card {
                    min-height: 54px;
                    padding: 6px 6px 6px 6px;
                    gap: 6px;
                }
                .qd-quick-ico { flex-basis: 32px; width: 32px; height: 32px; }
                .qd-quick-title { font-size: 14.5px; letter-spacing: 0.1px; }
                .qd-quick-cnt { font-size: 10.5px; }
                .qd-quick-badge {
                    min-width: 58px;
                    height: 32px;
                    padding: 0 8px;
                    border-width: 2px;
                }
                .qd-quick-val { font-size: 14.5px; }
            }

            /* Máy tính bảng dọc (<= 900px): chuyển sang 2 hàng x 2 cột thoáng đẹp */
            @media (max-width: 900px) {
                .qd-quick-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                }
                #qd-quick-panel .qd-quick-card {
                    min-height: 60px;
                    padding: 7px 9px 7px 8px;
                    gap: 9px;
                }
                .qd-quick-ico { flex-basis: 38px; width: 38px; height: 38px; }
                .qd-quick-title { font-size: 17px; letter-spacing: 0.2px; }
                .qd-quick-cnt { font-size: 12px; }
                .qd-quick-badge {
                    min-width: 78px;
                    height: 38px;
                    padding: 0 11px;
                    border-width: 2.5px;
                }
                .qd-quick-val { font-size: 17px; }
            }

            /* Điện thoại (<= 768px): GIỮ 2 hàng x 2 cột rõ nét
               Hàng trên: GIỜ QUY ĐỔI | GIỜ NCKH — Hàng dưới: NGÀY NCTT | DỰ GIỜ & TG */
            @media (max-width: 768px) {
                #qd-quick-panel { margin-bottom: 14px; }
                .qd-quick-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 8px;
                }
                #qd-quick-panel .qd-quick-card {
                    display: grid;
                    grid-template-columns: 28px minmax(0, 1fr) auto;
                    grid-template-rows: auto 2px auto;
                    grid-template-areas:
                        "ico title title"
                        "ico line  line"
                        "cnt cnt   badge";
                    column-gap: 7px;
                    row-gap: 3px;
                    align-items: center;
                    min-height: 74px;
                    padding: 8px 8px 8px 8px;
                    border-radius: 18px;
                }
                .qd-quick-ico {
                    grid-area: ico;
                    align-self: center;
                    width: 28px;
                    height: 28px;
                }
                .qd-quick-mid {
                    display: contents;
                }
                .qd-quick-title {
                    grid-area: title;
                    align-self: end;
                    font-size: 14.5px;
                    letter-spacing: 0.15px;
                    line-height: 1.05;
                }
                .qd-quick-line {
                    grid-area: line;
                    align-self: start;
                    height: 1.8px;
                }
                .qd-quick-cnt {
                    grid-area: cnt;
                    align-self: center;
                    margin-top: 4px;
                    font-size: 11px;
                }
                .qd-quick-badge {
                    grid-area: badge;
                    align-self: center;
                    justify-self: end;
                    margin-top: 4px;
                    min-width: 56px;
                    height: 28px;
                    padding: 0 9px;
                    border-width: 2px;
                }
                .qd-quick-val {
                    font-size: 14px;
                }

                #qd-ctrl-row,
                #qd-ctrl-row.no-gv-filter {
                    grid-template-columns: 1fr 1fr;
                }
                #qd-ctrl-row #qd-search-input {
                    grid-column: 1 / -1;
                }
                .qd-modal-tabs {
                    grid-template-columns: repeat(2, 1fr);
                }

                /* Biến bảng Lịch sử thành thẻ dọc gọn đẹp trên điện thoại */
                .qd-table thead { display: none; }
                .qd-table, .qd-table tbody, .qd-table tr, .qd-table td {
                    display: block;
                    width: 100%;
                }
                .qd-table tr {
                    padding: 10px 13px;
                    border-bottom: 1px solid #CBD5E1;
                    background: #FFFFFF;
                }
                .qd-table td {
                    padding: 2.5px 0;
                    border: none;
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 10px;
                    text-align: right;
                }
                .qd-table td::before {
                    content: attr(data-label);
                    font-size: 11px;
                    font-weight: 700;
                    color: #64748B;
                    text-align: left;
                    flex-shrink: 0;
                }
                .qd-table td.qd-td-empty {
                    display: block;
                    text-align: center;
                    padding: 18px 8px;
                }
                .qd-table td.qd-td-empty::before { display: none; }
            }

            /* Điện thoại màn hình rất hẹp (<= 360px): giữ nguyên 2 hàng x 2 cột, thu nhẹ viền/chữ */
            @media (max-width: 360px) {
                .qd-quick-grid { gap: 6px; }
                #qd-quick-panel .qd-quick-card {
                    grid-template-columns: 24px minmax(0, 1fr) auto;
                    column-gap: 5px;
                    min-height: 68px;
                    padding: 7px 6px 7px 6px;
                    border-radius: 15px;
                }
                .qd-quick-ico { width: 24px; height: 24px; }
                .qd-quick-title { font-size: 13px; letter-spacing: 0.05px; }
                .qd-quick-cnt { font-size: 10px; margin-top: 3px; }
                .qd-quick-badge {
                    min-width: 48px;
                    height: 25px;
                    padding: 0 7px;
                    margin-top: 3px;
                }
                .qd-quick-val { font-size: 12.5px; }
            }
        `;
    }

    // =========================================================================
    // 4. TỰ ĐỘNG GHI NHẬN GIỜ TỰ NHẬP & ẨN DUYỆT KHỎI CHUÔNG THÔNG BÁO
    // =========================================================================
    function autoApproveAllLogs(persist) {
        if (isAutoApproving) return false;
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        if (!st || !Array.isArray(st.logs)) return false;

        let changed = false;
        st.logs.forEach(lg => {
            if (lg && lg.status !== 'Đã duyệt') {
                lg.status = 'Đã duyệt';
                lg.autoApproved = true;
                changed = true;
            }
        });

        if (changed && persist) {
            isAutoApproving = true;
            try { saveStateSafe(true); } finally { isAutoApproving = false; }
        }
        return changed;
    }

    function patchBellRemovePersonalLogs() {
        if (isPatchingBell) return;
        const listEl = document.getElementById('head-notif-list');
        const badge = document.getElementById('head-notif-badge');
        if (!listEl || !badge) return;

        isPatchingBell = true;
        try {
            const isPersonalLogItem = (txt) => {
                const s = String(txt || '');
                if (/mật khẩu|lịch giảng|trùng|giáo án|slide/i.test(s)) return false;
                return /tự nhập|nhật ký|đầu việc|chờ duyệt giờ|quickApproveLog|toggleLogStatus|switchTab\(['"]logs['"]\)/i.test(s);
            };
            listEl.querySelectorAll('.notif-item').forEach(el => {
                if (el.closest('.auth-reset-notif-node')) return;
                const oc = el.getAttribute('onclick') || '';
                if (isPersonalLogItem(oc) || isPersonalLogItem(el.textContent || '')) {
                    el.style.display = 'none';
                }
            });
            listEl.querySelectorAll('.notif-group-hdr').forEach(hdr => {
                if (hdr.closest('.auth-reset-notif-node')) return;
                if (isPersonalLogItem(hdr.textContent || '')) {
                    hdr.style.display = 'none';
                }
            });

            let baseCnt = 0;
            let resetCnt = 0;
            listEl.querySelectorAll('.notif-item').forEach(el => {
                if (el.style.display === 'none') return;
                if (el.closest('.auth-reset-notif-node')) resetCnt++;
                else baseCnt++;
            });
            const total = baseCnt + resetCnt;
            badge.setAttribute('data-base-cnt', String(baseCnt));
            badge.textContent = total > 99 ? '99+' : String(total);
            badge.classList.toggle('show', total > 0);
        } finally {
            isPatchingBell = false;
        }
    }

    // =========================================================================
    // 5. XÂY DỰNG GIAO DIỆN 4 NÚT CAPSULE & THANH LỊCH SỬ GẬP GỌN
    // =========================================================================
    function ensureLogsPageDOM() {
        const tab = document.getElementById('tab-logs');
        if (!tab) return false;

        tab.classList.add('qd-v4-active');

        // Cập nhật dòng phụ đề ngắn gọn
        const sub = tab.querySelector('.section-head .section-sub');
        if (sub) {
            sub.textContent = 'Chọn hạng mục để kê khai nhanh giờ công tác cá nhân (tự động ghi nhận)';
        }

        // Gắn 2 nút tiện ích mảnh (Bảng ĐM & Xuất Excel) vào góc phải tiêu đề
        const head = tab.querySelector('.section-head');
        if (head && !head.querySelector('.qd-head-tools')) {
            const tools = document.createElement('div');
            tools.className = 'toolbar qd-head-tools';
            tools.innerHTML = `
                <button type="button" class="qd-outline-btn" onclick="qdOpenRefTable()">📖 Bảng ĐM (QC 2026)</button>
                <button type="button" class="qd-outline-btn is-green" onclick="qdExportExcel()">⬇ Xuất Excel (.xls)</button>
            `;
            head.appendChild(tools);
        }

        // 1. Lưới 4 nút Capsule tinh giản (2x2 Laptop, 1 cột Mobile)
        let quickDiv = document.getElementById('qd-quick-panel');
        if (!quickDiv) {
            quickDiv = document.createElement('div');
            quickDiv.id = 'qd-quick-panel';
            quickDiv.innerHTML = `
                <div class="qd-quick-grid">
                    <button type="button" class="qd-quick-card" aria-label="Thêm Giờ quy đổi" onclick="qdOpenQuickModal('CONVERT', 'g1_cham')">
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

                    <button type="button" class="qd-quick-card" aria-label="Thêm Giờ NCKH" onclick="qdOpenQuickModal('NCKH')">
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

                    <button type="button" class="qd-quick-card" aria-label="Thêm Ngày NCTT" onclick="qdOpenQuickModal('NCTT')">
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

                    <button type="button" class="qd-quick-card" aria-label="Thêm Dự giờ và Thao giảng" onclick="qdOpenQuickModal('DGTG')">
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
            const origPanel = tab.querySelector(':scope > .panel:not(#qd-history-shell)');
            if (origPanel) tab.insertBefore(quickDiv, origPanel);
            else tab.appendChild(quickDiv);
        }

        // 2. Thanh gập gọn "Lịch sử đã nhập" (mặc định đóng kín)
        let histShell = document.getElementById('qd-history-shell');
        if (!histShell) {
            histShell = document.createElement('div');
            histShell.id = 'qd-history-shell';
            histShell.className = 'panel' + (isHistoryOpen ? ' is-open' : '');
            histShell.innerHTML = `
                <button type="button" id="qd-history-toggle" aria-expanded="${isHistoryOpen ? 'true' : 'false'}" onclick="qdToggleHistory()">
                    <span class="qd-hist-left">
                        <span>📋 Lịch sử đã nhập</span>
                        <span class="qd-hist-cnt" id="qd-history-count">0 bản ghi</span>
                    </span>
                    <span class="qd-hist-arrow" aria-hidden="true">▾</span>
                </button>
                <div id="qd-history-body">
                    <div class="qd-hist-controls">
                        <div class="qd-tabs-row" id="qd-tabs-row">
                            <button type="button" class="qd-tab-pill active" data-qtab="ALL" onclick="qdSetTabFilter('ALL')">Tất cả (0)</button>
                            <button type="button" class="qd-tab-pill" data-qtab="CONVERT" onclick="qdSetTabFilter('CONVERT')">Quy đổi (0)</button>
                            <button type="button" class="qd-tab-pill" data-qtab="NCKH" onclick="qdSetTabFilter('NCKH')">NCKH (0)</button>
                            <button type="button" class="qd-tab-pill" data-qtab="NCTT" onclick="qdSetTabFilter('NCTT')">NCTT (0)</button>
                            <button type="button" class="qd-tab-pill" data-qtab="DGTG" onclick="qdSetTabFilter('DGTG')">Dự giờ &amp; TG (0)</button>
                        </div>
                        <div id="qd-ctrl-row">
                            <input type="text" class="input" id="qd-search-input" placeholder="Tìm theo nội dung, lớp, số QĐ, tên GV..." oninput="qdOnSearchInput(this.value)">
                            <select class="select" id="qd-gv-select" onchange="qdOnGvFilterChange(this.value)"></select>
                            <select class="select" id="qd-group-select" onchange="qdOnSubGroupChange(this.value)"></select>
                            <select class="select" id="qd-sort-select" onchange="qdOnSortChange(this.value)">
                                <option value="newest">Sắp xếp: Mới nhất</option>
                                <option value="oldest">Sắp xếp: Cũ nhất</option>
                                <option value="qty_desc">Sắp xếp: Số lượng cao → thấp</option>
                            </select>
                        </div>
                    </div>
                    <div class="qd-table-wrap">
                        <table class="qd-table">
                            <thead>
                                <tr>
                                    <th style="width:92px;">Ngày</th>
                                    <th id="qd-th-gv" style="width:155px;">Giảng viên</th>
                                    <th style="width:140px;">Hạng mục</th>
                                    <th>Nội dung &amp; Chi tiết</th>
                                    <th style="width:110px;">Minh chứng</th>
                                    <th style="width:104px; text-align:right;">Số lượng</th>
                                    <th style="width:108px; text-align:center;">Trạng thái</th>
                                    <th style="width:76px; text-align:right;">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody id="qd-logs-tbody"></tbody>
                        </table>
                    </div>
                </div>
            `;
            quickDiv.parentNode.insertBefore(histShell, quickDiv.nextSibling);
        }

        return true;
    }

    function syncHistoryFilterControls() {
        const APP = getApp();
        const curUser = APP && APP.getCurrentUser ? APP.getCurrentUser() : null;
        const priv = isPrivileged(curUser);

        const ctrlRow = document.getElementById('qd-ctrl-row');
        const gvSel = document.getElementById('qd-gv-select');
        const thGv = document.getElementById('qd-th-gv');

        if (gvSel) {
            if (priv) {
                gvSel.style.display = '';
                if (ctrlRow) ctrlRow.classList.remove('no-gv-filter');
                if (thGv) thGv.style.display = '';
                const core = getCoreLecturers();
                const opts = [
                    `<option value="SELF" ${activeGvFilter === 'SELF' ? 'selected' : ''}>Của tôi (${esc(curUser ? curUser.name : '')})</option>`,
                    `<option value="ALL" ${activeGvFilter === 'ALL' ? 'selected' : ''}>Tất cả 13 GV cơ hữu</option>`,
                    ...core.map(l => `<option value="${esc(l.id)}" ${activeGvFilter === l.id ? 'selected' : ''}>${esc(l.id)} — ${esc(l.name)}</option>`)
                ];
                gvSel.innerHTML = opts.join('');
            } else {
                activeGvFilter = 'SELF';
                gvSel.style.display = 'none';
                if (ctrlRow) ctrlRow.classList.add('no-gv-filter');
                if (thGv) thGv.style.display = 'none';
            }
        }

        // Lọc dropdown chi tiết theo đúng tab đang chọn
        const grpSel = document.getElementById('qd-group-select');
        if (grpSel) {
            let options = [];
            if (activeTabFilter === 'CONVERT') options = CONVERT_GROUPS.slice();
            else if (activeTabFilter === 'NCKH') options = ['NCKH'];
            else if (activeTabFilter === 'NCTT') options = ['NCTT'];
            else if (activeTabFilter === 'DGTG') options = DGTG_GROUPS.slice();
            else options = [...CONVERT_GROUPS, 'NCKH', 'NCTT', ...DGTG_GROUPS];

            if (activeSubGroup !== 'ALL' && !options.includes(activeSubGroup)) {
                activeSubGroup = 'ALL';
            }

            grpSel.innerHTML = [
                `<option value="ALL" ${activeSubGroup === 'ALL' ? 'selected' : ''}>Tất cả mục con</option>`,
                ...options.map(g => `<option value="${esc(g)}" ${activeSubGroup === g ? 'selected' : ''}>${esc(g)}</option>`)
            ].join('');
        }
    }

    function getPersonalLogs() {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        const curUser = APP && APP.getCurrentUser ? APP.getCurrentUser() : null;
        if (!st || !Array.isArray(st.logs) || !curUser) return [];
        return st.logs.filter(lg => lg && lg.gvId === curUser.id);
    }

    function getScopedLogsForHistory() {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        const curUser = APP && APP.getCurrentUser ? APP.getCurrentUser() : null;
        if (!st || !Array.isArray(st.logs) || !curUser) return [];

        const coreIds = new Set(getCoreLecturers().map(l => l.id));
        const priv = isPrivileged(curUser);

        if (!priv || activeGvFilter === 'SELF') {
            return st.logs.filter(lg => lg && lg.gvId === curUser.id);
        }
        if (activeGvFilter === 'ALL') {
            return st.logs.filter(lg => lg && (coreIds.size ? coreIds.has(lg.gvId) : true));
        }
        return st.logs.filter(lg => lg && lg.gvId === activeGvFilter);
    }

    function formatProofCellHTML(lg) {
        const decNo = lg.decisionNo || (lg.qdCalc && lg.qdCalc.decisionNo) || '';
        const url = lg.proofUrl || lg.proof || '';
        const fileName = lg.proofName || '';
        const hasData = !!(lg.proofData && String(lg.proofData).startsWith('data:'));

        const parts = [];
        if (decNo) parts.push(`<div style="font-weight:700; font-size:11.2px; color:#334155;">${esc(decNo)}</div>`);
        if (url && /^https?:\/\//i.test(String(url).trim())) {
            parts.push(`<a href="${esc(String(url).trim())}" target="_blank" rel="noopener noreferrer" style="color:#1D4ED8; font-size:11.2px; font-weight:700; text-decoration:underline;">🔗 Mở link</a>`);
        }
        if (hasData) {
            parts.push(`<button type="button" class="btn-icon" style="padding:1px 6px; font-size:11px; color:#8B1A1A;" onclick="qdOpenProof('${esc(lg.id)}')">📎 ${esc(fileName ? (fileName.length > 14 ? fileName.slice(0, 13) + '…' : fileName) : 'Xem tệp')}</button>`);
        }
        return parts.length ? parts.join(' ') : '<span style="color:#94A3B8; font-size:11.5px;">—</span>';
    }

    function getSortMetric(lg) {
        const bucket = getCategoryBucket(lg.group);
        if (bucket === 'NCTT') return getNcttDays(lg);
        if (bucket === 'DGTG') return getDgtgCount(lg);
        return getLogHours(lg);
    }

    function renderLogsPage() {
        const APP = getApp();
        if (!APP || !APP.getState || !APP.getState()) return;
        if (!ensureLogsPageDOM()) return;

        autoApproveAllLogs(false);
        patchBellRemovePersonalLogs();

        // 1. Cập nhật số liệu trên 4 nút Capsule (luôn theo tài khoản cá nhân đang đăng nhập)
        const myLogs = getPersonalLogs();
        let convHrs = 0, convCnt = 0;
        let nckhHrs = 0, nckhCnt = 0;
        let ncttDays = 0, ncttCnt = 0;
        let dgCnt = 0, tgCnt = 0;

        myLogs.forEach(lg => {
            const b = getCategoryBucket(lg.group);
            if (b === 'CONVERT') {
                convHrs += getLogHours(lg);
                convCnt++;
            } else if (b === 'NCKH') {
                nckhHrs += getLogHours(lg);
                nckhCnt++;
            } else if (b === 'NCTT') {
                ncttDays += getNcttDays(lg);
                ncttCnt++;
            } else if (b === 'DGTG') {
                const cnt = getDgtgCount(lg);
                if (/thao giảng/i.test(String(lg.group || ''))) tgCnt += cnt;
                else dgCnt += cnt;
            }
        });

        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        setText('qd-stat-convert-val', `${fmtNum(convHrs, 2)} giờ`);
        setText('qd-stat-convert-cnt', `${convCnt} bản ghi`);
        setText('qd-stat-nckh-val', `${fmtNum(nckhHrs, 1)} giờ`);
        setText('qd-stat-nckh-cnt', `${nckhCnt} công trình`);
        setText('qd-stat-nctt-val', `${fmtNum(ncttDays, 0)} ngày`);
        setText('qd-stat-nctt-cnt', `${ncttCnt} đợt`);
        setText('qd-stat-dgtg-val', `${dgCnt + tgCnt} lần`);
        setText('qd-stat-dgtg-cnt', `DG: ${dgCnt} - TG: ${tgCnt}`);

        // 2. Cập nhật số đếm & bộ lọc trong Lịch sử đã nhập
        syncHistoryFilterControls();
        const scopedLogs = getScopedLogsForHistory();
        const cntMap = { ALL: scopedLogs.length, CONVERT: 0, NCKH: 0, NCTT: 0, DGTG: 0 };
        scopedLogs.forEach(lg => {
            const b = getCategoryBucket(lg.group);
            cntMap[b] = (cntMap[b] || 0) + 1;
        });

        setText('qd-history-count', `${scopedLogs.length} bản ghi`);
        const tabLabels = {
            ALL: `Tất cả (${cntMap.ALL})`,
            CONVERT: `Quy đổi (${cntMap.CONVERT})`,
            NCKH: `NCKH (${cntMap.NCKH})`,
            NCTT: `NCTT (${cntMap.NCTT})`,
            DGTG: `Dự giờ & TG (${cntMap.DGTG})`
        };
        document.querySelectorAll('#qd-tabs-row .qd-tab-pill').forEach(btn => {
            const k = btn.getAttribute('data-qtab');
            if (tabLabels[k]) btn.textContent = tabLabels[k];
            btn.classList.toggle('active', k === activeTabFilter);
        });

        // 3. Lọc & sắp xếp danh sách bản ghi
        const q = activeSearchText.trim().toLowerCase();
        const filtered = scopedLogs.filter(lg => {
            if (activeTabFilter !== 'ALL' && getCategoryBucket(lg.group) !== activeTabFilter) return false;
            if (activeSubGroup !== 'ALL' && lg.group !== activeSubGroup) return false;
            if (q) {
                const hay = [
                    lg.group,
                    lg.content || lg.desc || '',
                    lg.decisionNo || (lg.qdCalc && lg.qdCalc.decisionNo) || '',
                    (lg.qdCalc && lg.qdCalc.className) || '',
                    lg.location || '',
                    getLecturerName(lg.gvId),
                    lg.date || ''
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            const da = String(a.date || a.fromDate || '');
            const db = String(b.date || b.fromDate || '');
            if (activeSortMode === 'oldest') {
                return da.localeCompare(db) || String(a.id || '').localeCompare(String(b.id || ''));
            }
            if (activeSortMode === 'qty_desc') {
                return (getSortMetric(b) - getSortMetric(a)) || db.localeCompare(da);
            }
            return db.localeCompare(da) || String(b.id || '').localeCompare(String(a.id || ''));
        });

        const tbody = document.getElementById('qd-logs-tbody');
        if (!tbody) return;
        const priv = isPrivileged();

        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="${priv ? 8 : 7}" class="qd-empty-row qd-td-empty">Chưa có bản ghi nào phù hợp bộ lọc. Bấm 1 trong 4 ô hạng mục ở trên để thêm mới.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(lg => {
            const bucket = getCategoryBucket(lg.group);
            const chipCls = bucket === 'NCKH' ? 'is-nckh' : (bucket === 'NCTT' ? 'is-nctt' : (bucket === 'DGTG' ? 'is-dgtg' : 'is-convert'));
            let valTxt = '';
            if (bucket === 'NCTT') valTxt = `${fmtNum(getNcttDays(lg), 0)} ngày`;
            else if (bucket === 'DGTG') valTxt = `${fmtNum(getDgtgCount(lg), 0)} lần`;
            else valTxt = `${fmtNum(getLogHours(lg), 2)} giờ`;

            const dateDisplay = (bucket === 'NCTT' && lg.fromDate && lg.toDate)
                ? `${fmtDateVN(lg.fromDate)}<br><span style="font-size:10.5px; color:#64748B;">→ ${fmtDateVN(lg.toDate)}</span>`
                : fmtDateVN(lg.date || lg.fromDate);

            const contentMain = lg.content || lg.desc || lg.note || '—';
            const metaParts = [];
            if (lg.qdCalc && lg.qdCalc.className) metaParts.push(`Lớp: ${lg.qdCalc.className}`);
            if (lg.qdCalc && lg.qdCalc.taskLabel) metaParts.push(lg.qdCalc.taskLabel);
            if (lg.qdCalc && lg.qdCalc.formulaText && lg.qdCalc.version === 'QC2026') {
                metaParts.push(lg.qdCalc.formulaText);
            }
            if (lg.location) metaParts.push(`Địa điểm: ${lg.location}`);
            if (lg.nckhCode) metaParts.push(`Mã: ${lg.nckhCode}`);

            return `
                <tr>
                    <td data-label="Ngày" style="white-space:nowrap;">${dateDisplay}</td>
                    ${priv ? `<td data-label="Giảng viên"><strong>${esc(getLecturerName(lg.gvId))}</strong></td>` : ''}
                    <td data-label="Hạng mục"><span class="badge badge-gray" style="font-weight:700;">${esc(lg.group)}</span></td>
                    <td data-label="Nội dung">
                        <div><strong>${esc(contentMain)}</strong></div>
                        ${metaParts.length ? `<div class="qd-meta-line">${esc(metaParts.join(' • '))}</div>` : ''}
                    </td>
                    <td data-label="Minh chứng">${formatProofCellHTML(lg)}</td>
                    <td data-label="Số lượng" style="text-align:right; white-space:nowrap;"><span class="qd-val-chip ${chipCls}">${esc(valTxt)}</span></td>
                    <td data-label="Trạng thái" style="text-align:center; white-space:nowrap;"><span class="badge badge-green">✓ Đã ghi nhận</span></td>
                    <td data-label="Thao tác" style="text-align:right; white-space:nowrap;">
                        <button type="button" class="btn-icon" title="Chỉnh sửa" onclick="qdEditLog('${esc(lg.id)}')">✏️</button>
                        <button type="button" class="btn-icon" title="Xóa bản ghi" onclick="qdConfirmDeleteLog('${esc(lg.id)}')">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Các hàm điều khiển thanh Lịch sử
    function qdToggleHistory() {
        isHistoryOpen = !isHistoryOpen;
        const shell = document.getElementById('qd-history-shell');
        const btn = document.getElementById('qd-history-toggle');
        if (shell) shell.classList.toggle('is-open', isHistoryOpen);
        if (btn) btn.setAttribute('aria-expanded', isHistoryOpen ? 'true' : 'false');
        if (isHistoryOpen) renderLogsPage();
    }

    function qdSetTabFilter(tab) {
        activeTabFilter = tab || 'ALL';
        activeSubGroup = 'ALL';
        renderLogsPage();
    }

    function qdOnSearchInput(val) {
        activeSearchText = String(val || '');
        renderLogsPage();
    }

    function qdOnGvFilterChange(val) {
        activeGvFilter = val || 'SELF';
        renderLogsPage();
    }

    function qdOnSubGroupChange(val) {
        activeSubGroup = val || 'ALL';
        renderLogsPage();
    }

    function qdOnSortChange(val) {
        activeSortMode = val || 'newest';
        renderLogsPage();
    }

    // =========================================================================
    // 6. HỘP THOẠI TỰ NHẬP LỌC LÕI THEO ĐÚNG 4 HẠNG MỤC
    // =========================================================================
    function setModalWide(wide) {
        const box = document.querySelector('#app-modal .modal-box');
        if (box) box.classList.toggle('qd-modal-wide', !!wide);
    }

    function buildModalBodyHTML(prefill) {
        const APP = getApp();
        const curUser = APP && APP.getCurrentUser ? APP.getCurrentUser() : null;
        const priv = isPrivileged(curUser);
        const core = getCoreLecturers();
        const mode = modalState.mode;
        const p = prefill || {};

        const gvIdVal = p.gvId || (curUser ? curUser.id : (core[0] ? core[0].id : 'GV01'));
        const dateVal = p.date || todayISO();
        const decVal = p.decisionNo || (p.qdCalc && p.qdCalc.decisionNo) || '';
        const proofUrlVal = p.proofUrl || p.proof || '';
        const classVal = (p.qdCalc && p.qdCalc.className) || p.className || '';

        const modeTabsHTML = modalState.allowModeSwitch ? `
            <div class="qd-modal-tabs">
                <button type="button" class="qd-modal-tab-btn ${mode === 'CONVERT' ? 'active' : ''}" onclick="qdSelectModalTab('CONVERT')">GIỜ QUY ĐỔI</button>
                <button type="button" class="qd-modal-tab-btn ${mode === 'NCKH' ? 'active' : ''}" onclick="qdSelectModalTab('NCKH')">GIỜ NCKH</button>
                <button type="button" class="qd-modal-tab-btn ${mode === 'NCTT' ? 'active' : ''}" onclick="qdSelectModalTab('NCTT')">NGÀY NCTT</button>
                <button type="button" class="qd-modal-tab-btn ${mode === 'DGTG' ? 'active' : ''}" onclick="qdSelectModalTab('DGTG')">DỰ GIỜ &amp; TG</button>
            </div>
        ` : '';

        const gvRowHTML = priv ? `
            <div class="field field-full">
                <label>Giảng viên kê khai</label>
                <select class="select" id="qd-f-gv" onchange="qdOnGvSelectChange()">
                    ${core.map(l => `<option value="${esc(l.id)}" ${l.id === gvIdVal ? 'selected' : ''}>${esc(l.id)} — ${esc(l.name)}${l.rank ? ' (' + esc(l.rank) + ')' : ''}</option>`).join('')}
                </select>
            </div>
        ` : '';

        let coreFieldsHTML = '';

        if (mode === 'CONVERT') {
            const grpObj = QC_GROUPS.find(g => g.key === modalState.selectedGroupKey) || QC_GROUPS[0];
            const itemObj = grpObj.items.find(it => it.id === modalState.selectedTaskId) || grpObj.items[0];
            const rawQtyVal = (p.qdCalc && p.qdCalc.rawQty !== undefined) ? p.qdCalc.rawQty : (itemObj.defaultQty || 1);
            const pplVal = (p.qdCalc && p.qdCalc.people) ? p.qdCalc.people : 1;
            const trnVal = (p.qdCalc && p.qdCalc.turns) ? p.qdCalc.turns : (itemObj.defaultTurns || 2);
            const customRateVal = (p.qdCalc && isFinite(Number(p.qdCalc.rate))) ? p.qdCalc.rate : '';

            coreFieldsHTML = `
                <div class="qd-calc-box">
                    <div class="qd-calc-head">
                        <span>Bảng tính giờ quy đổi — QCCTNB 2026 (TCT Gia Lai)</span>
                        <button type="button" class="btn btn-sm" style="padding:2px 8px; font-size:11px;" onclick="qdOpenRefTable()">📖 Xem bảng ĐM</button>
                    </div>
                    <div class="form-grid">
                        <div class="field field-full">
                            <label>Nhóm nhiệm vụ (11 nhóm)</label>
                            <select class="select" id="qd-f-qc-group" onchange="qdOnGroupChange(this.value)">
                                ${QC_GROUPS.map(g => `<option value="${esc(g.key)}" ${g.key === grpObj.key ? 'selected' : ''}>${esc(g.title)}${g.note ? ' — ' + esc(g.note) : ''}</option>`).join('')}
                            </select>
                        </div>
                        <div class="field field-full">
                            <label>Công việc / Chức danh</label>
                            <select class="select" id="qd-f-qc-task" onchange="qdOnTaskChange(this.value)">
                                ${grpObj.items.map(it => {
                                    const rLabel = it.rate === null ? 'Tự nhập ĐM' : (it.isInfoOnly ? 'Đã tính ở ra đề' : `${fmtNum(it.rate, 2)} ${it.unit}`);
                                    return `<option value="${esc(it.id)}" ${it.id === itemObj.id ? 'selected' : ''}>${esc(it.label)} (${esc(rLabel)})</option>`;
                                }).join('')}
                            </select>
                        </div>
                        <div class="field" id="qd-f-qty-wrap">
                            <label id="qd-f-qty-lbl">${esc(itemObj.qtyLabel || 'Số lượng')}</label>
                            <input type="number" min="0" step="0.5" class="input" id="qd-f-qty" value="${esc(rawQtyVal)}" oninput="qdRecalcLive()">
                        </div>
                        <div class="field" id="qd-f-rate-wrap" style="${itemObj.rate === null ? '' : 'display:none;'}">
                            <label>Định mức tự nhập (${esc(itemObj.unit)}) <span style="color:#DC2626;">*</span></label>
                            <input type="number" min="0" step="0.1" class="input" id="qd-f-custom-rate" placeholder="VD: 2" value="${esc(customRateVal)}" oninput="qdRecalcLive()">
                        </div>
                        <div class="field" id="qd-f-people-wrap" style="${itemObj.formula === 'item_turn' ? '' : 'display:none;'}">
                            <label>Số người cùng chia bài</label>
                            <input type="number" min="1" step="1" class="input" id="qd-f-people" value="${esc(pplVal)}" oninput="qdRecalcLive()">
                        </div>
                        <div class="field" id="qd-f-turns-wrap" style="${itemObj.formula === 'item_turn' ? '' : 'display:none;'}">
                            <label>Số lượt chấm</label>
                            <input type="number" min="1" step="1" class="input" id="qd-f-turns" value="${esc(trnVal)}" oninput="qdRecalcLive()">
                        </div>
                    </div>
                    <div id="qd-f-task-note" class="qd-warn-box" style="${(itemObj.rate === null || itemObj.isInfoOnly) ? '' : 'display:none;'}">${esc(itemObj.note || '')}</div>
                    <div class="qd-calc-result">
                        <span class="qd-calc-formula" id="qd-live-formula">—</span>
                        <strong class="qd-calc-total" id="qd-live-total">0 giờ chuẩn</strong>
                    </div>
                </div>

                <div class="form-grid" style="margin-bottom:10px;">
                    ${gvRowHTML}
                    <div class="field">
                        <label>Ngày thực hiện / ghi nhận</label>
                        <input type="date" class="input" id="qd-f-date" value="${esc(dateVal)}">
                    </div>
                    <div class="field">
                        <label>Lớp / Khóa / Đợt (nếu có)</label>
                        <input type="text" class="input" id="qd-f-class" placeholder="VD: TCLLCT K6A (CS2)" value="${esc(classVal)}">
                    </div>
                    <div class="field field-full">
                        <label>Nội dung / Học phần chi tiết</label>
                        <input type="text" class="input" id="qd-f-content" placeholder="VD: Chấm thi viết hết HP B.II..." value="${esc(p.content || p.desc || '')}">
                    </div>
                    <div class="field field-full">
                        <label>Số Quyết định / Kế hoạch phân công (không bắt buộc)</label>
                        <input type="text" class="input" id="qd-f-decision" placeholder="VD: QĐ 125/QĐ-TCT ngày ..." value="${esc(decVal)}">
                    </div>
                </div>
            `;
        } else if (mode === 'NCKH') {
            coreFieldsHTML = `
                <div class="qd-info-box">
                    <strong>Nghiên cứu khoa học (NCKH):</strong> Kê khai đề tài, bài báo khoa học, giáo trình, sách tham khảo hoặc biên soạn tài liệu theo QĐ 988.
                </div>
                <div class="form-grid" style="margin-bottom:10px;">
                    ${gvRowHTML}
                    <div class="field">
                        <label>Ngày công bố / nghiệm thu</label>
                        <input type="date" class="input" id="qd-f-date" value="${esc(dateVal)}">
                    </div>
                    <div class="field">
                        <label>Số giờ chuẩn thực nhận <span style="color:#DC2626;">*</span></label>
                        <input type="number" min="0" step="0.5" class="input" id="qd-f-qty" placeholder="VD: 15" value="${esc(p.qty !== undefined ? p.qty : '')}">
                    </div>
                    <div class="field field-full">
                        <label>Tên công trình / bài viết / đề tài <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-f-content" placeholder="Nhập đầy đủ tên công trình, tạp chí/hội thảo..." value="${esc(p.content || p.desc || '')}">
                    </div>
                    <div class="field">
                        <label>Mã tính / Cấp độ (nếu có)</label>
                        <input type="text" class="input" id="qd-f-nckh-code" placeholder="VD: Bài báo cấp Trường / Tỉnh" value="${esc(p.nckhCode || '')}">
                    </div>
                    <div class="field">
                        <label>Số QĐ / Giấy chứng nhận</label>
                        <input type="text" class="input" id="qd-f-decision" placeholder="VD: QĐ công nhận / Số tạp chí..." value="${esc(decVal)}">
                    </div>
                </div>
            `;
        } else if (mode === 'NCTT') {
            const fromVal = p.fromDate || dateVal;
            const toVal = p.toDate || dateVal;
            const daysVal = p.days !== undefined ? p.days : (calcInclusiveDays(fromVal, toVal) || 1);
            coreFieldsHTML = `
                <div class="qd-info-box">
                    <strong>Lưu ý:</strong> Phần <strong>ngày đi thực tế cơ sở</strong> tính tại đây (phục vụ cảnh báo trùng lịch giảng). Riêng giờ <em>Hướng dẫn NCTT</em> và <em>Chấm bài thu hoạch</em> vui lòng kê khai ở ô <strong>GIỜ QUY ĐỔI</strong>.
                </div>
                <div class="form-grid" style="margin-bottom:10px;">
                    ${gvRowHTML}
                    <div class="field">
                        <label>Từ ngày <span style="color:#DC2626;">*</span></label>
                        <input type="date" class="input" id="qd-f-from" value="${esc(fromVal)}" onchange="qdOnNcttDateChange()">
                    </div>
                    <div class="field">
                        <label>Đến ngày <span style="color:#DC2626;">*</span></label>
                        <input type="date" class="input" id="qd-f-to" value="${esc(toVal)}" onchange="qdOnNcttDateChange()">
                    </div>
                    <div class="field">
                        <label>Tổng số ngày thực tế <span style="color:#DC2626;">*</span></label>
                        <input type="number" min="0.5" step="0.5" class="input" id="qd-f-days" value="${esc(daysVal)}">
                    </div>
                    <div class="field">
                        <label>Số QĐ / Kế hoạch đợt NCTT</label>
                        <input type="text" class="input" id="qd-f-decision" placeholder="VD: KH 18/KH-TCT..." value="${esc(decVal)}">
                    </div>
                    <div class="field field-full">
                        <label>Địa điểm / Cơ sở đi thực tế <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-f-location" placeholder="VD: Huyện ủy / UBND xã..." value="${esc(p.location || '')}">
                    </div>
                    <div class="field field-full">
                        <label>Chủ đề / Nội dung đợt nghiên cứu</label>
                        <input type="text" class="input" id="qd-f-content" placeholder="VD: Đợt thực tế cơ sở lớp TCLLCT..." value="${esc(p.content || p.desc || '')}">
                    </div>
                </div>
            `;
        } else {
            // DGTG
            coreFieldsHTML = `
                <div class="qd-dgtg-switch">
                    <button type="button" class="qd-dgtg-btn ${modalState.dgtgType === 'Dự giờ' ? 'active' : ''}" id="qd-btn-dugio" onclick="qdSelectDgtg('Dự giờ')">Dự giờ</button>
                    <button type="button" class="qd-dgtg-btn ${modalState.dgtgType === 'Thao giảng' ? 'active' : ''}" id="qd-btn-thaogiang" onclick="qdSelectDgtg('Thao giảng')">Thao giảng</button>
                </div>
                <div class="form-grid" style="margin-bottom:10px;">
                    ${gvRowHTML}
                    <div class="field">
                        <label>Ngày thực hiện</label>
                        <input type="date" class="input" id="qd-f-date" value="${esc(dateVal)}">
                    </div>
                    <div class="field">
                        <label>Số lần thực hiện</label>
                        <input type="number" min="1" step="1" class="input" id="qd-f-qty" value="${esc(p.qty !== undefined ? p.qty : 1)}">
                    </div>
                    <div class="field field-full">
                        <label>Tên bài giảng / Lớp / GV được dự giờ <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-f-content" placeholder="VD: Dự giờ Bài 3 HP B.II — Lớp TCLLCT K6A..." value="${esc(p.content || p.desc || '')}">
                    </div>
                    <div class="field field-full">
                        <label>Số phiếu / Kết quả / Số QĐ (nếu có)</label>
                        <input type="text" class="input" id="qd-f-decision" placeholder="VD: Phiếu dự giờ cấp Khoa / QĐ thao giảng..." value="${esc(decVal)}">
                    </div>
                </div>
            `;
        }

        const proofHint = modalState.proofName
            ? `<span style="font-size:11.5px; color:#047857; font-weight:700;">📎 ${esc(modalState.proofName)}</span> <button type="button" class="btn-icon" style="padding:1px 6px; font-size:11px;" onclick="qdClearFile()">✕ Bỏ tệp</button>`
            : '<span style="font-size:11.5px; color:#64748B;">Hỗ trợ ảnh (tự nén) hoặc PDF ≤ 900 KB.</span>';

        const isEditing = !!modalState.editId;
        const buttonsHTML = (mode === 'CONVERT' && !isEditing)
            ? `
                <div class="toolbar">
                    <button type="button" class="btn" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal();">Đóng</button>
                    <button type="button" class="btn btn-blue" style="flex:1;" onclick="qdSaveEntry(true)">➕ Lưu &amp; Nhập tiếp cùng QĐ</button>
                    <button type="button" class="btn btn-primary" style="flex:1;" onclick="qdSaveEntry(false)">✅ Lưu &amp; Ghi nhận</button>
                </div>
            `
            : `
                <div class="toolbar">
                    <button type="button" class="btn" style="flex:1;" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal();">Đóng</button>
                    <button type="button" class="btn btn-primary" style="flex:2;" onclick="qdSaveEntry(false)">${isEditing ? '💾 Lưu cập nhật' : '✅ Lưu & Ghi nhận'}</button>
                </div>
            `;

        return `
            ${modeTabsHTML}
            <div id="qd-form-err" class="qd-err-box"></div>
            ${coreFieldsHTML}
            <div class="qd-proof-box">
                <div class="field" style="margin-bottom:7px;">
                    <label>Link minh chứng Google Drive (khuyên dùng cho tệp nặng)</label>
                    <input type="url" class="input" id="qd-f-proof-url" placeholder="https://drive.google.com/..." value="${esc(proofUrlVal)}">
                </div>
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                    <label class="btn btn-sm" style="cursor:pointer;">
                        📎 Đính kèm tệp / ảnh
                        <input type="file" accept="image/*,.pdf,application/pdf" style="display:none;" onchange="qdPickFile(event)">
                    </label>
                    <span id="qd-proof-status">${proofHint}</span>
                </div>
            </div>
            ${buttonsHTML}
        `;
    }

    function getModalTitle(mode, isEdit) {
        const prefix = isEdit ? 'Chỉnh sửa ' : 'Thêm mới ';
        if (mode === 'CONVERT') return prefix + 'Giờ quy đổi (QCCTNB 2026)';
        if (mode === 'NCKH') return prefix + 'Giờ Nghiên cứu khoa học';
        if (mode === 'NCTT') return prefix + 'Ngày Nghiên cứu thực tế';
        if (mode === 'DGTG') return prefix + 'Dự giờ & Thao giảng';
        return 'Tự nhập giờ cá nhân';
    }

    function qdOpenQuickModal(modeOrAll, preTaskId, prefillLog) {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;

        const isAll = modeOrAll === 'ALL';
        const mode = isAll ? 'CONVERT' : (['CONVERT', 'NCKH', 'NCTT', 'DGTG'].includes(modeOrAll) ? modeOrAll : 'CONVERT');
        const p = prefillLog || {};

        modalState.mode = mode;
        modalState.allowModeSwitch = isAll && !p.id;
        modalState.editId = p.id || null;
        modalState.dgtgType = (p.group === 'Thao giảng') ? 'Thao giảng' : 'Dự giờ';
        modalState.proofName = p.proofName || '';
        modalState.proofData = p.proofData || '';
        modalState.proofType = p.proofType || '';

        if (preTaskId) {
            const hit = findTaskById(preTaskId);
            modalState.selectedGroupKey = hit.group.key;
            modalState.selectedTaskId = hit.item.id;
        } else if (p.qdCalc && p.qdCalc.taskId) {
            const hit = findTaskById(p.qdCalc.taskId);
            modalState.selectedGroupKey = hit.group.key;
            modalState.selectedTaskId = hit.item.id;
        } else if (p.group && CONVERT_GROUP_SET.has(p.group)) {
            const hit = findTaskByGroupName(p.group);
            modalState.selectedGroupKey = hit.group.key;
            modalState.selectedTaskId = hit.item.id;
        } else {
            modalState.selectedGroupKey = 'g1';
            modalState.selectedTaskId = 'g1_cham';
        }

        setModalWide(mode === 'CONVERT');
        APP.openModal(getModalTitle(mode, !!modalState.editId), buildModalBodyHTML(p));
        if (mode === 'CONVERT') qdRecalcLive();
    }

    function qdSelectModalTab(newMode) {
        modalState.mode = newMode;
        const titleEl = document.getElementById('modal-title');
        const bodyEl = document.getElementById('modal-body');
        if (titleEl) titleEl.textContent = getModalTitle(newMode, !!modalState.editId);
        setModalWide(newMode === 'CONVERT');
        if (bodyEl) bodyEl.innerHTML = buildModalBodyHTML({});
        if (newMode === 'CONVERT') qdRecalcLive();
    }

    function qdOnGvSelectChange() {
        // Nếu đang ở Nhóm 3 (Chủ nhiệm lớp), tự gợi ý GVC / GV theo ngạch của giảng viên
        if (modalState.mode !== 'CONVERT' || modalState.selectedGroupKey !== 'g3') return;
        const gvSel = document.getElementById('qd-f-gv');
        const taskSel = document.getElementById('qd-f-qc-task');
        if (!gvSel || !taskSel) return;
        const gv = getLecturerById(gvSel.value);
        if (!gv) return;
        const isGvc = /\bGVC\b/i.test(String(gv.rank || '')) || /\bGVC\b/i.test(String(gv.name || ''));
        const targetId = isGvc ? 'g3_cnl_gvc' : 'g3_cnl_gv';
        taskSel.value = targetId;
        modalState.selectedTaskId = targetId;
        qdRecalcLive();
    }

    function qdOnGroupChange(grpKey) {
        const grp = QC_GROUPS.find(g => g.key === grpKey) || QC_GROUPS[0];
        modalState.selectedGroupKey = grp.key;
        let pickItem = grp.items[0];

        // Tự động gợi ý đúng dòng GVC / GV nếu chọn Nhóm 3 (Chủ nhiệm lớp)
        if (grp.key === 'g3') {
            const APP = getApp();
            const gvSel = document.getElementById('qd-f-gv');
            const gv = gvSel ? getLecturerById(gvSel.value) : (APP && APP.getCurrentUser ? APP.getCurrentUser() : null);
            const isGvc = gv && (/\bGVC\b/i.test(String(gv.rank || '')) || /\bGVC\b/i.test(String(gv.name || '')));
            pickItem = grp.items.find(it => it.id === (isGvc ? 'g3_cnl_gvc' : 'g3_cnl_gv')) || grp.items[0];
        }
        modalState.selectedTaskId = pickItem.id;

        const taskSel = document.getElementById('qd-f-qc-task');
        if (taskSel) {
            taskSel.innerHTML = grp.items.map(it => {
                const rLabel = it.rate === null ? 'Tự nhập ĐM' : (it.isInfoOnly ? 'Đã tính ở ra đề' : `${fmtNum(it.rate, 2)} ${it.unit}`);
                return `<option value="${esc(it.id)}" ${it.id === pickItem.id ? 'selected' : ''}>${esc(it.label)} (${esc(rLabel)})</option>`;
            }).join('');
        }
        qdOnTaskChange(pickItem.id);
    }

    function qdOnTaskChange(taskId) {
        const hit = findTaskById(taskId);
        const item = hit.item;
        modalState.selectedGroupKey = hit.group.key;
        modalState.selectedTaskId = item.id;

        const qtyLbl = document.getElementById('qd-f-qty-lbl');
        const qtyInp = document.getElementById('qd-f-qty');
        const rateWrap = document.getElementById('qd-f-rate-wrap');
        const pplWrap = document.getElementById('qd-f-people-wrap');
        const trnWrap = document.getElementById('qd-f-turns-wrap');
        const trnInp = document.getElementById('qd-f-turns');
        const noteBox = document.getElementById('qd-f-task-note');

        if (qtyLbl) qtyLbl.textContent = item.qtyLabel || 'Số lượng';
        if (qtyInp && item.defaultQty !== undefined) qtyInp.value = item.defaultQty;
        if (rateWrap) rateWrap.style.display = item.rate === null ? '' : 'none';
        if (pplWrap) pplWrap.style.display = item.formula === 'item_turn' ? '' : 'none';
        if (trnWrap) trnWrap.style.display = item.formula === 'item_turn' ? '' : 'none';
        if (trnInp && item.defaultTurns !== undefined) trnInp.value = item.defaultTurns;
        if (noteBox) {
            if (item.rate === null || item.isInfoOnly) {
                noteBox.textContent = item.note || '';
                noteBox.style.display = '';
            } else {
                noteBox.style.display = 'none';
            }
        }
        qdRecalcLive();
    }

    function qdRecalcLive() {
        const hit = findTaskById(modalState.selectedTaskId);
        const item = hit.item;
        const qty = (document.getElementById('qd-f-qty') || {}).value;
        const cRate = (document.getElementById('qd-f-custom-rate') || {}).value;
        const ppl = (document.getElementById('qd-f-people') || {}).value;
        const trn = (document.getElementById('qd-f-turns') || {}).value;
        const res = computeQcHours(item, qty, cRate, ppl, trn);

        const fEl = document.getElementById('qd-live-formula');
        const tEl = document.getElementById('qd-live-total');
        if (fEl) {
            fEl.textContent = res.isMissingRate && !Number(cRate)
                ? 'Vui lòng nhập định mức (vì PDF gốc để trống)'
                : res.formulaText;
        }
        if (tEl) tEl.textContent = `${fmtNum(res.hours, 2)} giờ chuẩn`;
    }

    function qdOnNcttDateChange() {
        const f = (document.getElementById('qd-f-from') || {}).value;
        const t = (document.getElementById('qd-f-to') || {}).value;
        const dEl = document.getElementById('qd-f-days');
        if (f && t && dEl) {
            const days = calcInclusiveDays(f, t);
            if (days > 0) dEl.value = days;
        }
    }

    function qdSelectDgtg(val) {
        modalState.dgtgType = (val === 'Thao giảng') ? 'Thao giảng' : 'Dự giờ';
        const b1 = document.getElementById('qd-btn-dugio');
        const b2 = document.getElementById('qd-btn-thaogiang');
        if (b1) b1.classList.toggle('active', modalState.dgtgType === 'Dự giờ');
        if (b2) b2.classList.toggle('active', modalState.dgtgType === 'Thao giảng');
    }

    function showFormError(msg) {
        const el = document.getElementById('qd-form-err');
        if (!el) {
            toastSafe(msg);
            return;
        }
        if (!msg) {
            el.textContent = '';
            el.classList.remove('show');
            return;
        }
        el.textContent = msg;
        el.classList.add('show');
    }

    // Nén ảnh hoặc đọc PDF <= 900 KB
    function qdPickFile(ev) {
        const file = ev && ev.target && ev.target.files && ev.target.files[0];
        if (!file) return;
        const statusEl = document.getElementById('qd-proof-status');

        if (/^image\//i.test(file.type)) {
            const reader = new FileReader();
            reader.onload = function () {
                const img = new Image();
                img.onload = function () {
                    try {
                        const maxDim = 1200;
                        let w = img.width, h = img.height;
                        if (w > maxDim || h > maxDim) {
                            const scale = maxDim / Math.max(w, h);
                            w = Math.round(w * scale);
                            h = Math.round(h * scale);
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, w, h);
                        modalState.proofData = canvas.toDataURL('image/jpeg', 0.72);
                        modalState.proofName = file.name.replace(/\.[^.]+$/, '.jpg');
                        modalState.proofType = 'image/jpeg';
                        if (statusEl) {
                            statusEl.innerHTML = `<span style="font-size:11.5px; color:#047857; font-weight:700;">📎 ${esc(modalState.proofName)} (đã nén)</span> <button type="button" class="btn-icon" style="padding:1px 6px; font-size:11px;" onclick="qdClearFile()">✕ Bỏ tệp</button>`;
                        }
                    } catch (err) {
                        showFormError('Không nén được ảnh. Vui lòng dán link Google Drive thay thế.');
                    }
                };
                img.onerror = function () {
                    showFormError('Không đọc được định dạng ảnh này.');
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
            return;
        }

        if (file.size > MAX_RAW_FILE_BYTES) {
            showFormError('Tệp PDF nặng hơn 900 KB. Thầy cô nên tải lên Google Drive rồi dán link vào ô bên trên để dữ liệu chung luôn nhẹ.');
            ev.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = function () {
            modalState.proofData = String(reader.result || '');
            modalState.proofName = file.name;
            modalState.proofType = file.type || 'application/pdf';
            if (statusEl) {
                statusEl.innerHTML = `<span style="font-size:11.5px; color:#047857; font-weight:700;">📎 ${esc(modalState.proofName)}</span> <button type="button" class="btn-icon" style="padding:1px 6px; font-size:11px;" onclick="qdClearFile()">✕ Bỏ tệp</button>`;
            }
            showFormError('');
        };
        reader.readAsDataURL(file);
    }

    function qdClearFile() {
        modalState.proofData = '';
        modalState.proofName = '';
        modalState.proofType = '';
        const statusEl = document.getElementById('qd-proof-status');
        if (statusEl) {
            statusEl.innerHTML = '<span style="font-size:11.5px; color:#64748B;">Hỗ trợ ảnh (tự nén) hoặc PDF ≤ 900 KB.</span>';
        }
    }

    function qdSaveEntry(keepOpenForNext) {
        showFormError('');
        const APP = getApp();
        if (!APP || !APP.getState) return;
        const st = APP.getState();
        const curUser = APP.getCurrentUser ? APP.getCurrentUser() : null;
        if (!st || !curUser) return;
        if (!Array.isArray(st.logs)) st.logs = [];

        const priv = isPrivileged(curUser);
        const gvSel = document.getElementById('qd-f-gv');
        const gvId = (priv && gvSel && gvSel.value) ? gvSel.value : curUser.id;
        const proofUrl = ((document.getElementById('qd-f-proof-url') || {}).value || '').trim();
        const decisionNo = ((document.getElementById('qd-f-decision') || {}).value || '').trim();
        const mode = modalState.mode;

        let entry = null;

        if (mode === 'CONVERT') {
            const hit = findTaskById(modalState.selectedTaskId);
            const item = hit.item;
            const rawQty = Number((document.getElementById('qd-f-qty') || {}).value) || 0;
            const customRate = Number((document.getElementById('qd-f-custom-rate') || {}).value) || 0;
            const ppl = Number((document.getElementById('qd-f-people') || {}).value) || 1;
            const trn = Number((document.getElementById('qd-f-turns') || {}).value) || 1;
            const date = (document.getElementById('qd-f-date') || {}).value || todayISO();
            const className = ((document.getElementById('qd-f-class') || {}).value || '').trim();
            const content = ((document.getElementById('qd-f-content') || {}).value || '').trim() || item.label;

            if (item.rate === null && customRate <= 0) {
                showFormError('Công việc này PDF gốc để trống định mức — vui lòng nhập định mức (> 0) trước khi lưu.');
                return;
            }
            if (!item.isInfoOnly && rawQty <= 0) {
                showFormError('Vui lòng nhập số lượng lớn hơn 0.');
                return;
            }

            const calc = computeQcHours(item, rawQty, customRate, ppl, trn);
            entry = {
                id: modalState.editId || ('LOG_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
                gvId,
                date,
                group: item.group,
                content,
                desc: content,
                qty: calc.hours,
                hours: calc.hours,
                amount: calc.hours,
                unit: 'giờ chuẩn',
                decisionNo,
                proofUrl,
                proof: proofUrl,
                proofName: modalState.proofName,
                proofData: modalState.proofData,
                proofType: modalState.proofType,
                status: 'Đã duyệt',
                autoApproved: true,
                qdCalc: {
                    version: 'QC2026',
                    groupKey: hit.group.key,
                    taskId: item.id,
                    taskLabel: item.label,
                    rate: calc.rate,
                    rawQty,
                    people: calc.people,
                    turns: calc.turns,
                    personalHours: calc.hours,
                    formulaText: calc.formulaText,
                    className,
                    decisionNo
                }
            };
        } else if (mode === 'NCKH') {
            const date = (document.getElementById('qd-f-date') || {}).value || todayISO();
            const qty = Number((document.getElementById('qd-f-qty') || {}).value);
            const content = ((document.getElementById('qd-f-content') || {}).value || '').trim();
            const nckhCode = ((document.getElementById('qd-f-nckh-code') || {}).value || '').trim();
            if (!content) {
                showFormError('Vui lòng nhập tên công trình / bài viết / đề tài.');
                return;
            }
            if (!isFinite(qty) || qty <= 0) {
                showFormError('Vui lòng nhập số giờ chuẩn thực nhận (> 0).');
                return;
            }
            entry = {
                id: modalState.editId || ('LOG_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
                gvId,
                date,
                group: 'NCKH',
                content,
                desc: content,
                nckhCode,
                qty: Math.round(qty * 100) / 100,
                hours: Math.round(qty * 100) / 100,
                amount: Math.round(qty * 100) / 100,
                unit: 'giờ chuẩn',
                decisionNo,
                proofUrl,
                proof: proofUrl,
                proofName: modalState.proofName,
                proofData: modalState.proofData,
                proofType: modalState.proofType,
                status: 'Đã duyệt',
                autoApproved: true
            };
        } else if (mode === 'NCTT') {
            const fromDate = (document.getElementById('qd-f-from') || {}).value || todayISO();
            const toDate = (document.getElementById('qd-f-to') || {}).value || fromDate;
            const days = Number((document.getElementById('qd-f-days') || {}).value) || calcInclusiveDays(fromDate, toDate);
            const location = ((document.getElementById('qd-f-location') || {}).value || '').trim();
            const content = ((document.getElementById('qd-f-content') || {}).value || '').trim() || ('Đi thực tế cơ sở: ' + location);
            if (toDate < fromDate) {
                showFormError('Ngày kết thúc không được nhỏ hơn ngày bắt đầu.');
                return;
            }
            if (!location) {
                showFormError('Vui lòng nhập địa điểm / cơ sở đi thực tế.');
                return;
            }
            if (!isFinite(days) || days <= 0) {
                showFormError('Số ngày thực tế phải lớn hơn 0.');
                return;
            }
            entry = {
                id: modalState.editId || ('LOG_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
                gvId,
                date: fromDate,
                fromDate,
                toDate,
                startDate: fromDate,
                endDate: toDate,
                days: Math.round(days * 10) / 10,
                qty: Math.round(days * 10) / 10,
                amount: Math.round(days * 10) / 10,
                unit: 'ngày',
                group: 'NCTT',
                location,
                place: location,
                content,
                desc: content,
                decisionNo,
                proofUrl,
                proof: proofUrl,
                proofName: modalState.proofName,
                proofData: modalState.proofData,
                proofType: modalState.proofType,
                status: 'Đã duyệt',
                autoApproved: true
            };
        } else {
            const date = (document.getElementById('qd-f-date') || {}).value || todayISO();
            const qty = Math.max(1, Math.round(Number((document.getElementById('qd-f-qty') || {}).value) || 1));
            const content = ((document.getElementById('qd-f-content') || {}).value || '').trim();
            if (!content) {
                showFormError('Vui lòng nhập tên bài giảng / lớp / GV được dự giờ hoặc thao giảng.');
                return;
            }
            entry = {
                id: modalState.editId || ('LOG_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
                gvId,
                date,
                group: modalState.dgtgType,
                content,
                desc: content,
                qty,
                amount: qty,
                unit: 'lần',
                decisionNo,
                proofUrl,
                proof: proofUrl,
                proofName: modalState.proofName,
                proofData: modalState.proofData,
                proofType: modalState.proofType,
                status: 'Đã duyệt',
                autoApproved: true
            };
        }

        if (modalState.editId) {
            const idx = st.logs.findIndex(x => x && x.id === modalState.editId);
            if (idx >= 0) st.logs[idx] = entry;
            else st.logs.unshift(entry);
        } else {
            st.logs.unshift(entry);
        }

        saveStateSafe(false);
        if (typeof window.renderAll === 'function') window.renderAll();
        if (typeof window.renderDashboard === 'function') window.renderDashboard();
        if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
        if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
        renderLogsPage();
        patchBellRemovePersonalLogs();

        if (keepOpenForNext && mode === 'CONVERT' && !modalState.editId) {
            const cEl = document.getElementById('qd-f-class');
            const ctEl = document.getElementById('qd-f-content');
            if (cEl) cEl.value = '';
            if (ctEl) ctEl.value = '';
            if (cEl) cEl.focus();
            toastSafe('✅ Đã ghi nhận! Giữ nguyên QĐ & tệp minh chứng để nhập tiếp lớp khác.');
            return;
        }

        if (typeof APP.closeModal === 'function') APP.closeModal();
        toastSafe(modalState.editId ? '💾 Đã cập nhật và tự động ghi nhận!' : '✅ Đã lưu và tự động ghi nhận giờ công tác!');
        modalState.editId = null;
    }

    function qdEditLog(logId) {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        if (!st || !Array.isArray(st.logs)) return;
        const lg = st.logs.find(x => x && x.id === logId);
        if (!lg) return;
        const bucket = getCategoryBucket(lg.group);
        qdOpenQuickModal(bucket, lg.qdCalc && lg.qdCalc.taskId, lg);
    }

    function qdConfirmDeleteLog(logId) {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        if (!APP || !st || !Array.isArray(st.logs)) return;
        const lg = st.logs.find(x => x && x.id === logId);
        if (!lg) return;

        setModalWide(false);
        APP.openModal('Xác nhận xóa bản ghi', `
            <div style="font-size:13px; color:#1E293B; line-height:1.5; margin-bottom:14px;">
                Bạn chắc chắn muốn xóa bản ghi <strong>${esc(lg.group)}</strong>: <em>${esc(lg.content || lg.desc || '')}</em>?
                <div style="color:#991B1B; font-size:12px; margin-top:6px;">Hành động này không thể hoàn tác.</div>
            </div>
            <div class="toolbar">
                <button type="button" class="btn" style="flex:1;" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal();">Hủy</button>
                <button type="button" class="btn btn-primary" style="flex:1;" onclick="qdDoDeleteLog('${esc(logId)}')">🗑️ Xác nhận xóa</button>
            </div>
        `);
    }

    function qdDoDeleteLog(logId) {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        if (!st || !Array.isArray(st.logs)) return;
        st.logs = st.logs.filter(x => x && x.id !== logId);
        saveStateSafe(false);
        if (APP && typeof APP.closeModal === 'function') APP.closeModal();
        if (typeof window.renderAll === 'function') window.renderAll();
        if (typeof window.renderDashboard === 'function') window.renderDashboard();
        if (typeof window.renderFormPreview === 'function') window.renderFormPreview();
        if (typeof window.afRefreshForms === 'function') window.afRefreshForms();
        renderLogsPage();
        toastSafe('🗑️ Đã xóa bản ghi khỏi lịch sử.');
    }

    function qdOpenProof(logId) {
        const APP = getApp();
        const st = APP && APP.getState ? APP.getState() : null;
        if (!APP || !st || !Array.isArray(st.logs)) return;
        const lg = st.logs.find(x => x && x.id === logId);
        if (!lg || !lg.proofData) return;

        setModalWide(true);
        const isImg = /^data:image\//i.test(lg.proofData);
        const body = isImg
            ? `<div style="text-align:center;"><img src="${esc(lg.proofData)}" alt="Minh chứng" style="max-width:100%; max-height:68vh; border-radius:8px; border:1px solid #CBD5E1;"></div>`
            : `<iframe src="${esc(lg.proofData)}" style="width:100%; height:64vh; border:1px solid #CBD5E1; border-radius:8px;"></iframe>`;
        APP.openModal(`Minh chứng: ${lg.proofName || 'Tệp đính kèm'}`, `
            ${body}
            <div class="toolbar" style="margin-top:12px; justify-content:flex-end;">
                <a class="btn btn-blue" href="${esc(lg.proofData)}" download="${esc(lg.proofName || 'minh_chung')}" style="text-decoration:none;">⬇ Tải về</a>
                <button type="button" class="btn btn-primary" onclick="if(window.KHOA_APP&&KHOA_APP.closeModal) KHOA_APP.closeModal();">Đóng</button>
            </div>
        `);
    }

    // =========================================================================
    // 7. BẢNG TRA CỨU ĐỊNH MỨC QCCTNB 2026 & XUẤT EXCEL (.XLS)
    // =========================================================================
    function buildRefTableRowsHTML(keyword) {
        const q = String(keyword || '').trim().toLowerCase();
        const out = [];
        QC_GROUPS.forEach(g => {
            const matched = g.items.filter(it => {
                if (!q) return true;
                return [g.title, g.note, it.label, it.group, it.note, it.unit].join(' ').toLowerCase().includes(q);
            });
            if (!matched.length) return;
            out.push(`<tr class="qd-ref-grp"><td colspan="5">${esc(g.title)}${g.note ? ` <span style="font-weight:500; color:#475569;">(${esc(g.note)})</span>` : ''}</td></tr>`);
            matched.forEach(it => {
                const rateTxt = it.rate === null
                    ? '<span class="badge badge-amber">Tự nhập</span>'
                    : (it.isInfoOnly ? '<span class="badge badge-gray">0 (gộp)</span>' : `<strong>${fmtNum(it.rate, 2)}</strong>`);
                out.push(`
                    <tr>
                        <td><strong>${esc(it.label)}</strong>${it.note ? `<div class="qd-meta-line">${esc(it.note)}</div>` : ''}</td>
                        <td style="text-align:center; white-space:nowrap;">${rateTxt}</td>
                        <td style="white-space:nowrap;">${esc(it.unit)}</td>
                        <td style="font-size:11px; color:#475569;">${esc(it.group)}</td>
                        <td style="text-align:right; white-space:nowrap;">
                            <button type="button" class="btn btn-sm btn-primary" style="padding:3px 8px; font-size:11px;" onclick="qdQuickStartFromRef('${esc(it.id)}')">+ Nhập</button>
                        </td>
                    </tr>
                `);
            });
        });
        return out.length ? out.join('') : '<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748B;">Không tìm thấy công việc phù hợp.</td></tr>';
    }

    function qdOpenRefTable() {
        const APP = getApp();
        if (!APP || typeof APP.openModal !== 'function') return;
        setModalWide(true);
        APP.openModal(`Bảng định mức giờ quy đổi (QCCTNB 2026 — 11 nhóm / ${countTotalQcTasks()} mục)`, `
            <div class="qd-info-box">
                Trích đúng từ tệp <strong>Quy định giờ quy đổi của TCT Gia Lai.pdf (Quy chế chi tiêu nội bộ năm 2026)</strong>. Bấm <strong>+ Nhập</strong> tại bất kỳ dòng nào để mở thẳng công thức tương ứng.
            </div>
            <input type="text" class="input" id="qd-ref-search" style="margin-bottom:10px;" placeholder="Tìm nhanh: chấm thi, vấn đáp, khóa luận, chủ nhiệm, tuyển sinh..." oninput="qdFilterRefTable(this.value)">
            <div style="max-height:58vh; overflow-y:auto; border:1px solid #CBD5E1; border-radius:8px;">
                <table class="qd-ref-table">
                    <thead>
                        <tr>
                            <th>Công việc / Chức danh</th>
                            <th style="width:82px; text-align:center;">Định mức</th>
                            <th style="width:125px;">Đơn vị tính</th>
                            <th style="width:118px;">Nhóm App</th>
                            <th style="width:72px;"></th>
                        </tr>
                    </thead>
                    <tbody id="qd-ref-tbody">${buildRefTableRowsHTML('')}</tbody>
                </table>
            </div>
        `);
    }

    function qdFilterRefTable(val) {
        const tb = document.getElementById('qd-ref-tbody');
        if (tb) tb.innerHTML = buildRefTableRowsHTML(val);
    }

    function qdQuickStartFromRef(taskId) {
        qdOpenQuickModal('CONVERT', taskId);
    }

    function qdExportExcel() {
        const rows = getScopedLogsForHistory();
        if (!rows.length) {
            toastSafe('Chưa có dữ liệu tự nhập để xuất Excel.');
            return;
        }
        const sorted = rows.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
        const bodyHTML = sorted.map((lg, i) => {
            const bucket = getCategoryBucket(lg.group);
            const c = lg.qdCalc || {};
            const val = bucket === 'NCTT' ? getNcttDays(lg) : (bucket === 'DGTG' ? getDgtgCount(lg) : getLogHours(lg));
            const unit = bucket === 'NCTT' ? 'ngày' : (bucket === 'DGTG' ? 'lần' : 'giờ chuẩn');
            return `
                <tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td style="text-align:center;">${esc(fmtDateVN(lg.date || lg.fromDate))}</td>
                    <td>${esc(getLecturerName(lg.gvId))}</td>
                    <td>${esc(lg.group)}</td>
                    <td>${esc(c.taskLabel || lg.group)}</td>
                    <td>${esc(lg.content || lg.desc || '')}</td>
                    <td>${esc(c.className || lg.location || '')}</td>
                    <td style="text-align:right;">${c.rate !== undefined ? esc(fmtNum(c.rate, 2)) : ''}</td>
                    <td style="text-align:right;">${c.rawQty !== undefined ? esc(fmtNum(c.rawQty, 2)) : ''}</td>
                    <td style="text-align:center;">${c.people || ''}</td>
                    <td style="text-align:center;">${c.turns || ''}</td>
                    <td style="text-align:right; font-weight:bold;">${esc(fmtNum(val, 2))}</td>
                    <td>${esc(unit)}</td>
                    <td>${esc(lg.decisionNo || c.decisionNo || '')}</td>
                    <td>${esc(lg.proofUrl || lg.proof || lg.proofName || '')}</td>
                    <td style="text-align:center;">Đã ghi nhận</td>
                </tr>
            `;
        }).join('');

        const xlsHTML = `
            <html xmlns:x="urn:schemas-microsoft-com:office:excel">
            <head><meta charset="utf-8"><style>
                table { border-collapse: collapse; font-family: "Times New Roman", serif; font-size: 11pt; }
                th, td { border: 1px solid #000; padding: 4px 6px; }
                th { background: #E2E8F0; font-weight: bold; }
            </style></head>
            <body>
                <h3>BẢNG KÊ GIỜ TỰ NHẬP &amp; QUY ĐỔI QCCTNB 2026 — KHOA XÂY DỰNG ĐẢNG</h3>
                <table>
                    <thead>
                        <tr>
                            <th>STT</th><th>Ngày</th><th>Giảng viên</th><th>Nhóm App</th><th>Công việc (QC 2026)</th>
                            <th>Nội dung chi tiết</th><th>Lớp / Địa điểm</th><th>Định mức</th><th>SL gốc</th>
                            <th>Số người</th><th>Số lượt</th><th>Thực nhận</th><th>Đơn vị</th>
                            <th>Số QĐ / KH</th><th>Minh chứng</th><th>Trạng thái</th>
                        </tr>
                    </thead>
                    <tbody>${bodyHTML}</tbody>
                </table>
            </body></html>
        `;

        const blob = new Blob(['\uFEFF' + xlsHTML], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Tu_nhap_gio_KhoaXDD_${todayISO()}.xls`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        toastSafe(`Đã xuất Excel (${sorted.length} bản ghi)!`);
    }

    // =========================================================================
    // 8. KHỞI TẠO & GẮN WRAPPER AN TOÀN
    // =========================================================================
    function initQuyDoiAddon() {
        if (isInitialized) return;
        const APP = getApp();
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) setTimeout(initQuyDoiAddon, 180);
            else console.warn(`[addon-quydoi.js] v${VERSION_TAG}: chưa tìm thấy window.KHOA_APP.`);
            return;
        }
        isInitialized = true;

        injectStyles();
        ensureLogsPageDOM();

        // Xuất đầy đủ hàm ra window
        Object.assign(window, {
            qdOpenQuickModal,
            qdSelectModalTab,
            qdOnGvSelectChange,
            qdOnGroupChange,
            qdOnTaskChange,
            qdRecalcLive,
            qdOnNcttDateChange,
            qdSelectDgtg,
            qdPickFile,
            qdClearFile,
            qdSaveEntry,
            qdEditLog,
            qdConfirmDeleteLog,
            qdDoDeleteLog,
            qdOpenProof,
            qdToggleHistory,
            qdSetTabFilter,
            qdOnSearchInput,
            qdOnGvFilterChange,
            qdOnSubGroupChange,
            qdOnSortChange,
            qdOpenRefTable,
            qdFilterRefTable,
            qdQuickStartFromRef,
            qdExportExcel
        });

        // Thay thế nút "+ Tự nhập giờ" gọi từ Tổng quan hoặc nơi khác để mở hộp thoại lọc lõi đồng bộ
        if (!window.__qdWrappedOpenLogModal) {
            const origOpenLog = window.openLogModal;
            window.openLogModal = function (prefillOrGroup) {
                try {
                    if (typeof prefillOrGroup === 'string') {
                        const raw = prefillOrGroup.trim();
                        if (!raw || raw.toUpperCase() === 'ALL') {
                            qdOpenQuickModal('ALL');
                        } else {
                            qdOpenQuickModal(getCategoryBucket(raw));
                        }
                    } else {
                        qdOpenQuickModal('ALL');
                    }
                } catch (err) {
                    if (typeof origOpenLog === 'function') origOpenLog.apply(this, arguments);
                }
            };
            window.__qdWrappedOpenLogModal = true;
        }

        // Vô hiệu hóa cơ chế chờ duyệt / duyệt thủ công giờ tự nhập
        ['toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
            if (typeof window[fnName] === 'function' && !window[fnName].__wrappedQdV48) {
                const noOp = function () {
                    autoApproveAllLogs(true);
                    renderLogsPage();
                    patchBellRemovePersonalLogs();
                    toastSafe('Giờ tự nhập cá nhân được tự động ghi nhận, không cần chờ duyệt.');
                };
                noOp.__wrappedQdV48 = true;
                window[fnName] = noOp;
            }
        });

        // Bọc renderLogs / renderAll / switchTab / đổi tài khoản để luôn giữ giao diện 4 Capsule
        ['renderLogs', 'renderAll', 'switchTab', 'saveLog', 'deleteLog', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(fnName => {
            const orig = window[fnName];
            if (typeof orig === 'function' && !orig.__wrappedQdV48) {
                const wrapped = function () {
                    const res = orig.apply(this, arguments);
                    try {
                        if (fnName === 'authDoLogin' || fnName === 'authLogout' || fnName === 'techImpersonateUser') {
                            activeGvFilter = 'SELF';
                        }
                        if (fnName === 'saveLog') autoApproveAllLogs(true);
                        renderLogsPage();
                        patchBellRemovePersonalLogs();
                    } catch (err) {
                        console.warn(`[addon-quydoi.js] Lỗi hook sau ${fnName}:`, err);
                    }
                    return res;
                };
                wrapped.__wrappedQdV48 = true;
                window[fnName] = wrapped;
            }
        });

        // Bọc Chuông thông báo để không hiện duyệt giờ tự nhập
        if (typeof window.toggleHeadNotif === 'function' && !window.toggleHeadNotif.__wrappedQdV48) {
            const origNotif = window.toggleHeadNotif;
            const wrappedNotif = function () {
                const res = origNotif.apply(this, arguments);
                setTimeout(patchBellRemovePersonalLogs, 15);
                return res;
            };
            wrappedNotif.__wrappedQdV48 = true;
            window.toggleHeadNotif = wrappedNotif;
        }

        const notifList = document.getElementById('head-notif-list');
        if (notifList && typeof MutationObserver !== 'undefined') {
            const obsBell = new MutationObserver(() => {
                if (!isPatchingBell) setTimeout(patchBellRemovePersonalLogs, 20);
            });
            obsBell.observe(notifList, { childList: true });
        }

        // Khởi chạy đồng bộ lần đầu
        try {
            autoApproveAllLogs(true);
            renderLogsPage();
            patchBellRemovePersonalLogs();
        } catch (err) {
            console.warn(`[addon-quydoi.js] v${VERSION_TAG} lỗi đồng bộ lần đầu:`, err);
        }

        console.info(`[addon-quydoi.js] v${VERSION_TAG} FULL (4 ô Capsule, lọc lõi, 11 nhóm / ${countTotalQcTasks()} dòng QCCTNB 2026) đã kích hoạt thành công.`);
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initQuyDoiAddon, 35);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initQuyDoiAddon, 55);
            });
        }
    } catch (err) {
        console.error(`[addon-quydoi.js] v${VERSION_TAG} lỗi khởi tạo:`, err);
    }
})();