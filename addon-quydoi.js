/**
 * =========================================================================
 * GÓI MỞ RỘNG: TỰ NHẬP GIỜ CÁ NHÂN & QUY ĐỔI QCCTNB 2026 (addon-quydoi.js — v4.6 FULL)
 * Trường Chính trị tỉnh Gia Lai — Khoa Xây dựng Đảng (Năm công tác 2027)
 * =========================================================================
 * Bản đầy đủ 100% — KHÔNG rút gọn, KHÔNG chứa placeholder, KHÔNG dùng alert/confirm.
 *
 * Tính năng tích hợp đầy đủ:
 *  1. Chuẩn 11 nhóm nhiệm vụ / 42 dòng công việc trích đúng từ PDF
 *     "Quy định giờ quy đổi của TCT Gia Lai" (QCCTNB 2026).
 *     (Riêng 2 mục Trưởng ban / Ủy viên Ban đề thi TN để trống trong PDF gốc
 *      sẽ mở ô tự nhập định mức kèm cảnh báo vàng rõ ràng).
 *  2. Tắt triệt để chế độ chờ Trưởng Khoa duyệt giờ tự nhập cá nhân:
 *     mọi bản ghi tự động chuyển sang "Đã ghi nhận", ẩn khỏi Chuông thông báo
 *     (giữ nguyên duyệt Lịch giảng & Yêu cầu Quên mật khẩu).
 *  3. Giao diện trang TỰ NHẬP tinh giản kiểu POS: 4 ô hạng mục lớn xếp 2x2
 *     (Giờ quy đổi, Nghiên cứu khoa học, Nghiên cứu thực tế, Dự giờ & Thao giảng)
 *     + thanh gập gọn "Lịch sử đã nhập" đóng mặc định bên dưới.
 *  4. Lọc chặt ngay trong lõi khi bấm từng ô:
 *     - Giờ quy đổi: chỉ nạp 11 hạng mục quy đổi, ẩn dropdown gốc trùng lặp,
 *       dùng thẳng bảng chọn 11 nhóm / 42 công việc QCCTNB 2026.
 *     - NCKH / NCTT: khóa đúng 1 mục duy nhất, ẩn dropdown & hiện nhãn gọn.
 *     - Dự giờ & Thao giảng: khóa đúng 2 mục & đổi thành cặp nút [Dự giờ | Thao giảng].
 *     - Mở từ nút "+ Tự nhập giờ" trên Tổng quan: giữ đủ 15 mục như gốc.
 *  5. Tương thích ngược các bản ghi v2/v3, hỗ trợ đính kèm tệp/link minh chứng
 *     (tự nén ảnh <= 900KB), xem trước tệp, tra bảng ĐM PDF & xuất Excel (.xls).
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '4.6';

    // Mã 3 giảng viên kiêm giảng tách riêng khỏi nhóm 13 GV cơ hữu Khoa XDĐ
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Giới hạn tệp lưu trực tiếp vào JSON / Google Sheets (900 KB)
    const MAX_UPLOAD_BYTES = 900 * 1024;

    // 11 hạng mục quy đổi chuẩn khớp với <select id="log-group"> trong index.html
    const CONVERT_OPTIONS = [
        { value: 'Ra đề thi', label: 'Ra đề thi' },
        { value: 'Coi/Giám sát thi', label: 'Coi/Giám sát thi' },
        { value: 'Chấm thi', label: 'Chấm thi' },
        { value: 'Hướng dẫn NCTT', label: 'Hướng dẫn NCTT' },
        { value: 'Chấm Thu hoạch', label: 'Chấm Thu hoạch' },
        { value: 'Hướng dẫn KL', label: 'Hướng dẫn KL' },
        { value: 'UVHĐ chấm TN', label: 'UVHĐ chấm TN' },
        { value: 'Chấm thi TN', label: 'Chấm thi TN' },
        { value: 'UVHĐ chấm KL', label: 'UVHĐ chấm KL' },
        { value: 'Chấm KLTN', label: 'Chấm KLTN' },
        { value: 'Chủ nhiệm Lớp', label: 'Chủ nhiệm Lớp' }
    ];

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
    // DANH MỤC 11 NHÓM / 42 DÒNG CÔNG VIỆC CHUẨN QCCTNB 2026 (TRÍCH ĐÚNG PDF)
    // =========================================================================
    const QC_GROUPS = [
        {
            code: 'G1',
            name: '1. Thi học phần',
            shortName: '1. Thi học phần',
            note: 'Làm đáp án đã tính ở dòng ra đề thi.',
            items: [
                {
                    key: 'g1_coi',
                    label: 'Coi thi',
                    logGroup: 'Coi/Giám sát thi',
                    mode: 'mult',
                    rate: 0.5,
                    unitText: 'tiết/tiết coi thi',
                    qty1Label: 'Số tiết coi thi',
                    defaultQty1: 4,
                    formulaDesc: '0,5 × số tiết coi thi'
                },
                {
                    key: 'g1_cham',
                    label: 'Chấm bài thi',
                    logGroup: 'Chấm thi',
                    mode: 'bai_luot',
                    rate: 0.2,
                    unitText: 'tiết/bài/lượt',
                    qty1Label: 'Số bài thi',
                    defaultQty1: 40,
                    qty2Label: 'Số lượt chấm',
                    defaultQty2: 1,
                    qty3Label: 'Số người chia giờ',
                    defaultQty3: 1,
                    formulaDesc: '0,2 × số bài × số lượt (5 bài = 1 tiết)'
                },
                {
                    key: 'g1_de_viet',
                    label: 'Ra đề thi và đáp án (Viết)',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/đề',
                    qty1Label: 'Số đề thi viết',
                    defaultQty1: 1,
                    formulaDesc: '1,5 × số đề (đã gồm làm đáp án)'
                },
                {
                    key: 'g1_de_vandap',
                    label: 'Ra đề thi và đáp án (Vấn đáp)',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: 0.3,
                    unitText: 'tiết/đề',
                    qty1Label: 'Số đề vấn đáp',
                    defaultQty1: 1,
                    formulaDesc: '0,3 × số đề (đã gồm làm đáp án)'
                },
                {
                    key: 'g1_de_tn',
                    label: 'Ra đề thi và đáp án (Trắc nghiệm)',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: 2.0,
                    unitText: 'tiết/đề',
                    qty1Label: 'Số đề trắc nghiệm',
                    defaultQty1: 1,
                    formulaDesc: '2,0 × số đề (đã gồm làm đáp án)'
                },
                {
                    key: 'g1_duyet_de',
                    label: 'Duyệt đề thi',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: 0.5,
                    unitText: 'tiết/đề',
                    qty1Label: 'Số đề duyệt',
                    defaultQty1: 1,
                    formulaDesc: '0,5 × số đề'
                }
            ]
        },
        {
            code: 'G2',
            name: '2. Nghiên cứu thực tế (Quy đổi giờ)',
            shortName: '2. NCTT (quy đổi)',
            note: 'Hướng dẫn tối đa 2 GV/lớp/đợt. Chấm thu hoạch: 4 bài = 1 tiết.',
            items: [
                {
                    key: 'g2_hd',
                    label: 'Hướng dẫn nghiên cứu thực tế',
                    logGroup: 'Hướng dẫn NCTT',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi hướng dẫn',
                    defaultQty1: 2,
                    formulaDesc: '1,5 × số buổi (tối đa 2 GV/lớp/đợt)'
                },
                {
                    key: 'g2_cham',
                    label: 'Chấm bài thu hoạch',
                    logGroup: 'Chấm Thu hoạch',
                    mode: 'bai_luot',
                    rate: 0.25,
                    unitText: 'tiết/bài/lượt',
                    qty1Label: 'Số bài thu hoạch',
                    defaultQty1: 40,
                    qty2Label: 'Số lượt chấm',
                    defaultQty2: 1,
                    qty3Label: 'Số người chia giờ',
                    defaultQty3: 1,
                    formulaDesc: '0,25 × số bài × số lượt (4 bài = 1 tiết)'
                }
            ]
        },
        {
            code: 'G3',
            name: '3. Chủ nhiệm lớp',
            shortName: '3. Chủ nhiệm lớp',
            note: '15% số giờ chuẩn ngạch (GVC: 290 × 15% = 43,5; GV: 270 × 15% = 40,5).',
            items: [
                {
                    key: 'g3_gvc',
                    label: 'Chủ nhiệm lớp — Ngạch GVC (15% × 290)',
                    logGroup: 'Chủ nhiệm Lớp',
                    mode: 'mult',
                    rate: 43.5,
                    unitText: 'tiết/lớp',
                    qty1Label: 'Số lớp chủ nhiệm',
                    defaultQty1: 1,
                    formulaDesc: '43,5 × số lớp'
                },
                {
                    key: 'g3_gv',
                    label: 'Chủ nhiệm lớp — Ngạch GV (15% × 270)',
                    logGroup: 'Chủ nhiệm Lớp',
                    mode: 'mult',
                    rate: 40.5,
                    unitText: 'tiết/lớp',
                    qty1Label: 'Số lớp chủ nhiệm',
                    defaultQty1: 1,
                    formulaDesc: '40,5 × số lớp'
                }
            ]
        },
        {
            code: 'G4',
            name: '4. Ban quản lý lớp bồi dưỡng dưới 4 tuần',
            shortName: '4. BQL lớp BD <4t',
            note: 'Tính theo cá nhân: số lớp tham gia (mặc định 1 người).',
            items: [
                {
                    key: 'g4_tb',
                    label: 'Trưởng ban',
                    logGroup: 'Chủ nhiệm Lớp',
                    mode: 'mult',
                    rate: 5,
                    unitText: 'tiết/người/lớp',
                    qty1Label: 'Số lớp',
                    defaultQty1: 1,
                    formulaDesc: '5 × số lớp (cho 1 người)'
                },
                {
                    key: 'g4_pb',
                    label: 'Phó Ban',
                    logGroup: 'Chủ nhiệm Lớp',
                    mode: 'mult',
                    rate: 4,
                    unitText: 'tiết/người/lớp',
                    qty1Label: 'Số lớp',
                    defaultQty1: 1,
                    formulaDesc: '4 × số lớp (cho 1 người)'
                },
                {
                    key: 'g4_uv',
                    label: 'Ủy viên',
                    logGroup: 'Chủ nhiệm Lớp',
                    mode: 'mult',
                    rate: 3,
                    unitText: 'tiết/người/lớp',
                    qty1Label: 'Số lớp',
                    defaultQty1: 1,
                    formulaDesc: '3 × số lớp (cho 1 người)'
                }
            ]
        },
        {
            code: 'G5',
            name: '5. Hội đồng thi tốt nghiệp',
            shortName: '5. HĐ thi TN',
            note: 'Ghi chú trong PDF: 4 buổi.',
            items: [
                {
                    key: 'g5_ct',
                    label: 'Chủ tịch',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 3,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 4,
                    formulaDesc: '3 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    key: 'g5_pct',
                    label: 'Phó Chủ tịch',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 4,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    key: 'g5_uv',
                    label: 'Ủy viên',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 4,
                    formulaDesc: '1 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    key: 'g5_tk',
                    label: 'Thư ký / Thanh tra',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 4,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 4 buổi)'
                }
            ]
        },
        {
            code: 'G6',
            name: '6. Ban đề thi tốt nghiệp',
            shortName: '6. Ban đề thi TN',
            note: 'Ghi chú PDF: 3 buổi. Trưởng ban & Ủy viên để trống định mức trong PDF gốc.',
            items: [
                {
                    key: 'g6_tb',
                    label: 'Trưởng ban (PDF để trống định mức)',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: null,
                    manualRate: true,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 3,
                    formulaDesc: 'Tự nhập định mức × số buổi (PDF gốc chưa ghi)'
                },
                {
                    key: 'g6_uv',
                    label: 'Ủy viên (PDF để trống định mức)',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: null,
                    manualRate: true,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 3,
                    formulaDesc: 'Tự nhập định mức × số buổi (PDF gốc chưa ghi)'
                },
                {
                    key: 'g6_tt',
                    label: 'Thanh tra Ban đề thi tốt nghiệp',
                    logGroup: 'Ra đề thi',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 3,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 3 buổi)'
                }
            ]
        },
        {
            code: 'G7',
            name: '7. Ban coi thi tốt nghiệp',
            shortName: '7. Ban coi thi TN',
            note: 'Ghi chú trong PDF: 4 buổi.',
            items: [
                {
                    key: 'g7_tb',
                    label: 'Trưởng ban',
                    logGroup: 'Coi/Giám sát thi',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 4,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    key: 'g7_pb',
                    label: 'Phó trưởng ban',
                    logGroup: 'Coi/Giám sát thi',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 4,
                    formulaDesc: '1,5 × số buổi (ghi chú PDF: 4 buổi)'
                },
                {
                    key: 'g7_cb',
                    label: 'Cán bộ coi thi, giám sát',
                    logGroup: 'Coi/Giám sát thi',
                    mode: 'mult',
                    rate: 0.5,
                    unitText: 'tiết/tiết coi thi/người',
                    qty1Label: 'Số tiết coi thi',
                    defaultQty1: 4,
                    formulaDesc: '0,5 × số tiết coi thi'
                }
            ]
        },
        {
            code: 'G8',
            name: '8. Ban chấm thi tốt nghiệp',
            shortName: '8. Ban chấm thi TN',
            note: 'Ghi chú trong PDF: 2 buổi.',
            items: [
                {
                    key: 'g8_tb',
                    label: 'Trưởng ban',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g8_pb',
                    label: 'Phó Trưởng ban',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '1,5 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g8_tt',
                    label: 'Thanh tra chấm thi tốt nghiệp',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g8_tk',
                    label: 'Thư ký ban chấm thi',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g8_cham',
                    label: 'Chấm bài thi tốt nghiệp',
                    logGroup: 'Chấm thi TN',
                    mode: 'bai_luot',
                    rate: 0.2,
                    unitText: 'tiết/bài/lượt',
                    qty1Label: 'Số bài thi TN',
                    defaultQty1: 40,
                    qty2Label: 'Số lượt chấm',
                    defaultQty2: 1,
                    qty3Label: 'Số người chia giờ',
                    defaultQty3: 1,
                    formulaDesc: '0,2 × số bài × số lượt (5 bài = 1 tiết)'
                }
            ]
        },
        {
            code: 'G9',
            name: '9. Hướng dẫn, Hội đồng chấm khóa luận',
            shortName: '9. Khóa luận TN',
            note: 'Ghi chú trong PDF: 2 buổi cho các chức danh hội đồng.',
            items: [
                {
                    key: 'g9_ct',
                    label: 'Chủ tịch',
                    logGroup: 'UVHĐ chấm KL',
                    mode: 'mult',
                    rate: 3,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '3 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g9_pct',
                    label: 'Phó Chủ tịch',
                    logGroup: 'UVHĐ chấm KL',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g9_hd',
                    label: 'Hướng dẫn khóa luận',
                    logGroup: 'Hướng dẫn KL',
                    mode: 'mult',
                    rate: 8,
                    unitText: 'tiết/khóa luận',
                    qty1Label: 'Số khóa luận',
                    defaultQty1: 1,
                    formulaDesc: '8 × số khóa luận'
                },
                {
                    key: 'g9_tt',
                    label: 'Thanh tra chấm khóa luận tốt nghiệp',
                    logGroup: 'UVHĐ chấm KL',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g9_tk',
                    label: 'Thư ký Hội đồng chấm khóa luận',
                    logGroup: 'UVHĐ chấm KL',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 2,
                    formulaDesc: '2 × số buổi (ghi chú PDF: 2 buổi)'
                },
                {
                    key: 'g9_cham',
                    label: 'Chấm khóa luận',
                    logGroup: 'Chấm KLTN',
                    mode: 'bai_luot',
                    rate: 2,
                    unitText: 'tiết/quyển/lượt',
                    qty1Label: 'Số quyển khóa luận',
                    defaultQty1: 5,
                    qty2Label: 'Số lượt chấm',
                    defaultQty2: 1,
                    qty3Label: 'Số người chia giờ',
                    defaultQty3: 1,
                    formulaDesc: '2 × số quyển × số lượt'
                }
            ]
        },
        {
            code: 'G10',
            name: '10. Hội đồng tuyển sinh',
            shortName: '10. HĐ tuyển sinh',
            note: 'Tính theo định mức × số buổi.',
            items: [
                {
                    key: 'g10_ct',
                    label: 'Chủ tịch',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '2 × số buổi'
                },
                {
                    key: 'g10_pct',
                    label: 'Phó Chủ tịch',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '1,5 × số buổi'
                },
                {
                    key: 'g10_uv',
                    label: 'Ủy viên',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '1 × số buổi'
                },
                {
                    key: 'g10_tk',
                    label: 'Thư ký',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '1,5 × số buổi'
                }
            ]
        },
        {
            code: 'G11',
            name: '11. Hội đồng xét tốt nghiệp',
            shortName: '11. HĐ xét TN',
            note: 'Tính theo định mức × số buổi.',
            items: [
                {
                    key: 'g11_ct',
                    label: 'Chủ tịch',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 2,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '2 × số buổi'
                },
                {
                    key: 'g11_pct',
                    label: 'Phó Chủ tịch',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '1,5 × số buổi'
                },
                {
                    key: 'g11_uv',
                    label: 'Ủy viên',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '1 × số buổi'
                },
                {
                    key: 'g11_tk',
                    label: 'Thư ký',
                    logGroup: 'UVHĐ chấm TN',
                    mode: 'mult',
                    rate: 1.5,
                    unitText: 'tiết/buổi',
                    qty1Label: 'Số buổi',
                    defaultQty1: 1,
                    formulaDesc: '1,5 × số buổi'
                }
            ]
        }
    ];

    // Bản đồ tra cứu nhanh item theo key và nhóm logGroup mặc định
    const ITEM_LOOKUP = {};
    QC_GROUPS.forEach(g => {
        g.items.forEach(it => {
            ITEM_LOOKUP[it.key] = { ...it, groupCode: g.code, groupName: g.name, groupNote: g.note };
        });
    });

    const DEFAULT_ITEM_BY_LOG_GROUP = {
        'Ra đề thi': 'g1_de_viet',
        'Coi/Giám sát thi': 'g1_coi',
        'Chấm thi': 'g1_cham',
        'Hướng dẫn NCTT': 'g2_hd',
        'Chấm Thu hoạch': 'g2_cham',
        'Hướng dẫn KL': 'g9_hd',
        'UVHĐ chấm TN': 'g5_uv',
        'Chấm thi TN': 'g8_cham',
        'UVHĐ chấm KL': 'g9_ct',
        'Chấm KLTN': 'g9_cham',
        'Chủ nhiệm Lớp': 'g3_gv'
    };

    // Tương thích ngược với các mã quy tắc v2 cũ
    const LEGACY_KEY_MAP = {
        'cham_viet': 'g1_cham',
        'cham_vandap': 'g1_cham',
        'cham_tn': 'g1_cham',
        'cham_nhom': 'g1_cham',
        'thu_hoach': 'g2_cham',
        'cham_tn_hp': 'g8_cham',
        'kltn': 'g9_cham'
    };

    // Biến trạng thái nội bộ
    let isInitialized = false;
    let initAttempts = 0;
    let isInlineQdActive = false;
    let isModalMutating = false;
    let isHydratingEdit = false;
    let isMutatingLogs = false;
    let isPatchingBell = false;
    let isAutoApproving = false;

    let activeMainCategory = 'ALL'; // 'ALL' | 'CONVERT' | 'NCKH' | 'NCTT' | 'DGTG'
    let searchQuery = '';
    let sortMode = 'date_desc';     // 'date_desc' | 'date_asc' | 'qty_desc'
    let showLogsHistory = false;    // Đóng mặc định để giao diện gọn kiểu POS

    let activeEditLogId = null;
    let pendingEditLogObj = null;
    let pendingForceGroup = null;
    let pendingForceItemKey = null;
    let pendingModalBucket = null;  // 'CONVERT' | 'NCKH' | 'NCTT' | 'DGTG' | null
    let activeModalBucket = null;
    let savedInlineDraft = null;
    let stagedFile = null;          // { name, type, dataUrl, size }

    // =========================================================================
    // 1. HÀM TIỆN ÍCH CHUNG
    // =========================================================================
    function fmtNum(val, dec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = dec !== undefined ? dec : 2;
        const p = Math.pow(10, d);
        const r = Math.round(n * p) / p;
        return r.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function getItemInfo(key) {
        if (key && ITEM_LOOKUP[key]) return ITEM_LOOKUP[key];
        if (key && LEGACY_KEY_MAP[key] && ITEM_LOOKUP[LEGACY_KEY_MAP[key]]) {
            return ITEM_LOOKUP[LEGACY_KEY_MAP[key]];
        }
        return ITEM_LOOKUP['g1_cham'];
    }

    function getCategoryBucket(groupVal) {
        const g = String(groupVal || '').trim();
        if (CONVERT_GROUPS.has(g)) return 'CONVERT';
        if (g === 'NCKH') return 'NCKH';
        if (g === 'NCTT') return 'NCTT';
        if (DGTG_GROUPS.has(g)) return 'DGTG';
        return 'OTHER';
    }

    function isCoreLecturer(l) {
        return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
    }

    function isHeadScope(APP, u) {
        if (!u) return false;
        if (u.isHead || u.id === 'GV01' || u.isTech || u.id === 'GV13') return true;
        return !!(APP && typeof APP.isAdminOrTechSupport === 'function' && APP.isAdminOrTechSupport(u));
    }

    function getLogQtyValue(lg) {
        if (!lg) return 0;
        if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
            return Number(lg.qdCalc.personalHours);
        }
        const v = Number(lg.qty !== undefined ? lg.qty : (lg.hours !== undefined ? lg.hours : (lg.amount || 0)));
        return isFinite(v) ? v : 0;
    }

    function getNcttDaysValue(lg) {
        if (!lg) return 0;
        const direct = Number(lg.days !== undefined ? lg.days : lg.qty);
        if (isFinite(direct) && direct > 0) return direct;
        if (lg.fromDate && lg.toDate) {
            const d1 = new Date(lg.fromDate);
            const d2 = new Date(lg.toDate);
            if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d2 >= d1) {
                return Math.round((d2 - d1) / 86400000) + 1;
            }
        }
        return 0;
    }

    function calcItemResult(item, qty1, qty2, qty3, manualRateVal) {
        const rate = item.manualRate ? Math.max(0, Number(manualRateVal) || 0) : Number(item.rate || 0);
        const q1 = Math.max(0, Number(qty1) || 0);
        if (item.mode === 'bai_luot') {
            const q2 = Math.max(1, Number(qty2) || 1);
            const q3 = Math.max(1, Number(qty3) || 1);
            const total = Math.round(((q1 / q3) * q2 * rate) * 100) / 100;
            return {
                rate,
                personalHours: total,
                formulaText: `(${fmtNum(q1, 0)} bài ÷ ${fmtNum(q3, 0)} người) × ${fmtNum(q2, 0)} lượt × ${fmtNum(rate, 2)} = ${fmtNum(total, 2)} giờ`
            };
        }
        const total = Math.round((q1 * rate) * 100) / 100;
        return {
            rate,
            personalHours: total,
            formulaText: `${fmtNum(q1, 2)} × ${fmtNum(rate, 2)} = ${fmtNum(total, 2)} giờ`
        };
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Không đọc được tệp đã chọn.'));
            reader.readAsDataURL(file);
        });
    }

    function compressImageFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
                img.onload = () => {
                    const maxSide = 1600;
                    let w = img.width;
                    let h = img.height;
                    if (Math.max(w, h) > maxSide) {
                        const sc = maxSide / Math.max(w, h);
                        w = Math.round(w * sc);
                        h = Math.round(h * sc);
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    let q = 0.82;
                    let dataUrl = canvas.toDataURL('image/jpeg', q);
                    while (dataUrl.length * 0.75 > MAX_UPLOAD_BYTES && q > 0.35) {
                        q -= 0.12;
                        dataUrl = canvas.toDataURL('image/jpeg', q);
                    }
                    resolve({ dataUrl, mime: 'image/jpeg' });
                };
                img.src = String(reader.result || '');
            };
            reader.readAsDataURL(file);
        });
    }

    function getQuickIconSVG(name) {
        const base = 'viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
        switch (name) {
            case 'calc':
                return `<svg ${base}><rect x="4" y="2" width="16" height="20" rx="2"></rect><line x1="8" y1="6" x2="16" y2="6"></line><line x1="8" y1="10" x2="8.01" y2="10"></line><line x1="12" y1="10" x2="12.01" y2="10"></line><line x1="16" y1="10" x2="16.01" y2="10"></line><line x1="8" y1="14" x2="8.01" y2="14"></line><line x1="12" y1="14" x2="12.01" y2="14"></line><line x1="16" y1="14" x2="16.01" y2="14"></line><line x1="8" y1="18" x2="12" y2="18"></line><line x1="16" y1="18" x2="16.01" y2="18"></line></svg>`;
            case 'nckh':
                return `<svg ${base}><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path></svg>`;
            case 'nctt':
                return `<svg ${base}><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>`;
            case 'dgtg':
                return `<svg ${base}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>`;
            default:
                return `<svg ${base}><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>`;
        }
    }

    // =========================================================================
    // 2. NẠP CSS TINH GIẢN KIỂU POS + HỘP THOẠI QCCTNB 2026 + THẺ DỌC MOBILE
    // =========================================================================
    function injectStyles() {
        let style = document.getElementById('addon-quydoi-css');
        if (!style) {
            style = document.createElement('style');
            style.id = 'addon-quydoi-css';
            document.head.appendChild(style);
        }
        style.textContent = `
            /* Nền kem ngà đồng bộ Dashboard khi ở tab Tự nhập */
            #shell-scroll.qd-cream-bg {
                background: #FAF6EE !important;
            }
            #tab-logs.active {
                background: #FAF6EE;
            }
            #tab-logs .section-head {
                margin-bottom: 14px;
            }
            #tab-logs .section-title {
                font-size: 20px;
                color: #1E1B18;
            }
            #tab-logs .section-sub {
                color: #6B6258;
            }

            /* Ẩn dải thông báo xanh & nút thêm trùng lặp ở giao diện gốc */
            #tab-logs.qd-clean-ready > div[style*="EFF6FF"],
            #tab-logs.qd-clean-ready .section-head button[onclick*="openLogModal"] {
                display: none !important;
            }

            /* Ẩn các thành phần lọc gốc khỏi header (đã chuyển vào ngăn Lịch sử đã nhập) */
            #tab-logs.qd-clean-ready .section-head #log-filter-gv,
            #tab-logs.qd-clean-ready .section-head #log-filter-group {
                display: none !important;
            }

            /* Nút phụ nhẹ nhàng trên header */
            .qd-outline-btn {
                border: 1px solid #DFD5C3 !important;
                background: #FFFFFF !important;
                color: #475569 !important;
                font-weight: 700 !important;
                border-radius: 9px !important;
                padding: 7px 11px !important;
                font-size: 12px !important;
                transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
            }
            .qd-outline-btn:hover {
                border-color: #8B1A1A !important;
                color: #8B1A1A !important;
                background: #FEF2F2 !important;
            }

            /* -------------------------------------------------
               LƯỚI 4 HẠNG MỤC KIỂU POS (2x2 GỌN THOÁNG)
               ------------------------------------------------- */
            #qd-quick-panel {
                margin-bottom: 16px;
            }
            .qd-quick-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 14px;
            }
            .qd-quick-card {
                position: relative;
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                justify-content: space-between;
                gap: 12px;
                min-height: 158px;
                padding: 18px 20px;
                border-radius: 16px;
                border: 1.5px solid #EAE1D2;
                border-left: 5px solid var(--qc-color, #8B1A1A);
                background: #FFFFFF;
                text-align: left;
                cursor: pointer;
                box-shadow: 0 4px 16px rgba(80, 55, 25, 0.055);
                transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.16s ease, border-color 0.16s ease;
            }
            .qd-quick-card:hover {
                transform: translateY(-3px);
                border-color: var(--qc-color, #8B1A1A);
                box-shadow: 0 12px 26px rgba(80, 55, 25, 0.12);
            }
            .qd-quick-card:active {
                transform: translateY(0);
            }
            .qd-quick-top {
                width: 100%;
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 12px;
            }
            .qd-quick-ico {
                width: 48px;
                height: 48px;
                border-radius: 14px;
                background: var(--qc-bg, #FEF2F2);
                color: var(--qc-color, #8B1A1A);
                border: 1px solid rgba(15, 23, 42, 0.06);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .qd-quick-stat {
                text-align: right;
                min-width: 0;
            }
            .qd-quick-val {
                font-size: 22px;
                font-weight: 800;
                line-height: 1.1;
                color: var(--qc-color, #0F172A);
                letter-spacing: -0.3px;
            }
            .qd-quick-cnt {
                font-size: 11px;
                font-weight: 600;
                color: #64748B;
                margin-top: 2px;
            }
            .qd-quick-body {
                width: 100%;
            }
            .qd-quick-title {
                font-size: 16px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
                margin-bottom: 3px;
            }
            .qd-quick-desc {
                font-size: 12.5px;
                color: #64748B;
                line-height: 1.4;
            }
            .qd-quick-foot {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding-top: 10px;
                border-top: 1px solid #F3ECE0;
            }
            .qd-quick-pill {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 3.5px 10px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 700;
                background: var(--qc-bg, #FEF2F2);
                color: var(--qc-color, #8B1A1A);
            }
            .qd-quick-plus {
                width: 30px;
                height: 30px;
                border-radius: 50%;
                background: var(--qc-color, #8B1A1A);
                color: #FFFFFF;
                font-size: 18px;
                font-weight: 700;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                box-shadow: 0 3px 8px rgba(15, 23, 42, 0.16);
            }

            /* -------------------------------------------------
               THANH GẬP GỌN "LỊCH SỬ ĐÃ NHẬP" (ĐÓNG MẶC ĐỊNH)
               ------------------------------------------------- */
            #qd-history-toggle {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 12px 16px;
                border-radius: 13px;
                border: 1.5px solid #E5DCCB;
                background: #FFFFFF;
                color: #1E293B;
                font-size: 13.5px;
                font-weight: 800;
                cursor: pointer;
                box-shadow: 0 2px 8px rgba(80, 55, 25, 0.04);
                transition: border-color 0.14s ease, background 0.14s ease;
                margin-bottom: 12px;
            }
            #qd-history-toggle:hover {
                border-color: #8B1A1A;
                background: #FFFBF7;
            }
            #qd-history-toggle.is-open {
                border-color: #8B1A1A;
                color: #8B1A1A;
                border-bottom-left-radius: 8px;
                border-bottom-right-radius: 8px;
            }
            .qd-hist-left {
                display: inline-flex;
                align-items: center;
                gap: 8px;
            }
            .qd-hist-badge {
                padding: 2px 8px;
                border-radius: 999px;
                font-size: 11px;
                font-weight: 800;
                background: #F4EFE6;
                color: #475569;
            }
            #qd-history-toggle.is-open .qd-hist-badge {
                background: #FEF2F2;
                color: #8B1A1A;
            }
            .qd-hist-caret {
                font-size: 12px;
                color: #64748B;
                transition: transform 0.2s ease;
            }
            #qd-history-toggle.is-open .qd-hist-caret {
                transform: rotate(180deg);
                color: #8B1A1A;
            }

            /* Ngăn bộ lọc bên trong Lịch sử đã nhập */
            #qd-filter-shell {
                background: #FFFFFF;
                border: 1px solid #E5DCCB;
                border-radius: 12px;
                padding: 12px;
                margin-bottom: 12px;
                box-shadow: 0 2px 10px rgba(80, 55, 25, 0.04);
            }
            .qd-tabs-bar {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 10px;
            }
            .qd-tab-btn {
                border: 1px solid #E2D9C8;
                background: #FAF6EE;
                color: #475569;
                border-radius: 999px;
                padding: 5px 11px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                transition: all 0.14s ease;
            }
            .qd-tab-btn.active {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
            }
            .qd-tab-cnt {
                padding: 0 6px;
                border-radius: 999px;
                font-size: 10.5px;
                background: rgba(15, 23, 42, 0.08);
            }
            .qd-tab-btn.active .qd-tab-cnt {
                background: rgba(255, 255, 255, 0.22);
                color: #FFFFFF;
            }
            #qd-ctrl-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 8px;
            }
            #qd-ctrl-row .input,
            #qd-ctrl-row .select {
                height: 36px;
                padding: 5px 10px;
                font-size: 12.5px;
                border-radius: 8px;
            }
            #qd-search-input {
                flex: 1 1 200px;
                min-width: 160px;
            }
            #qd-ctrl-row #log-filter-gv,
            #qd-ctrl-row #log-filter-group,
            #qd-ctrl-row #qd-sort-select {
                width: auto;
                min-width: 135px;
            }

            /* Ẩn bảng lịch sử mặc định */
            #tab-logs.qd-history-closed #qd-filter-shell,
            #tab-logs.qd-history-closed > .panel {
                display: none !important;
            }

            /* Huy hiệu & metadata dòng trong bảng nhật ký */
            .qd-meta-sub {
                margin-top: 3px;
                font-size: 11px;
                color: #475569;
                line-height: 1.4;
            }
            .qd-meta-pill {
                display: inline-block;
                padding: 1px 6px;
                border-radius: 5px;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                color: #8B1A1A;
                font-size: 10.5px;
                font-weight: 700;
                margin-right: 4px;
            }
            .qd-empty-row td {
                text-align: center;
                padding: 22px 12px !important;
                color: #64748B;
                font-size: 12.5px;
            }

            /* -------------------------------------------------
               HỘP THOẠI NHÚNG QCCTNB 2026 & LỌC LÕI THEO HẠNG MỤC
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
                max-width: 720px !important;
                width: min(720px, 100%);
            }
            #qd-inline-panel {
                margin-top: 8px;
                padding: 12px;
                border-radius: 12px;
                background: #FCFBF7;
                border: 1.5px solid #E5DCCB;
            }
            .qd-sec-hdr {
                font-size: 12px;
                font-weight: 800;
                color: #8B1A1A;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                margin-bottom: 8px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .qd-note-box {
                padding: 7px 10px;
                border-radius: 8px;
                background: #EFF6FF;
                border: 1px solid #BFDBFE;
                color: #1E3A8A;
                font-size: 11.5px;
                margin-bottom: 10px;
                line-height: 1.4;
            }
            .qd-warn-box {
                padding: 8px 10px;
                border-radius: 8px;
                background: #FFFBEB;
                border: 1.5px solid #F59E0B;
                color: #92400E;
                font-size: 11.5px;
                font-weight: 600;
                margin-bottom: 10px;
                line-height: 1.4;
            }
            .qd-result-banner {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 10px 13px;
                margin: 10px 0;
                border-radius: 10px;
                background: linear-gradient(135deg, #FEF2F2 0%, #FFFBEB 100%);
                border: 1.5px solid #F59E0B;
            }
            .qd-result-formula {
                font-size: 11.5px;
                color: #475569;
                font-weight: 600;
            }
            .qd-result-hours {
                font-size: 20px;
                font-weight: 900;
                color: #8B1A1A;
                white-space: nowrap;
            }
            .qd-quick-chips {
                display: flex;
                flex-wrap: wrap;
                gap: 5px;
                margin-top: 5px;
            }
            .qd-chip-btn {
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
                font-size: 11px;
                font-weight: 700;
                padding: 2px 8px;
                border-radius: 999px;
                cursor: pointer;
            }
            .qd-chip-btn:hover {
                border-color: #8B1A1A;
                color: #8B1A1A;
                background: #FEF2F2;
            }
            .qd-file-staged {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 6px 10px;
                border-radius: 8px;
                background: #ECFDF5;
                border: 1px solid #A7F3D0;
                color: #065F46;
                font-size: 11.5px;
                margin-top: 6px;
            }
            .qd-ref-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 11.5px;
            }
            .qd-ref-table th {
                background: #8B1A1A;
                color: #FFFFFF;
                padding: 7px 8px;
                text-align: left;
                position: sticky;
                top: 0;
            }
            .qd-ref-table td {
                padding: 6px 8px;
                border-bottom: 1px solid #E2E8F0;
                vertical-align: top;
            }
            .qd-ref-grp td {
                background: #FAF2E6;
                color: #8B1A1A;
                font-weight: 800;
            }
            .qd-ref-blank {
                color: #B45309;
                font-weight: 700;
            }

            /* Responsive Điện thoại: 4 thẻ gọn 2x2 hoặc 1 cột hẹp, bảng nhật ký dạng thẻ dọc */
            @media (max-width: 768px) {
                .qd-quick-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                }
                .qd-quick-card {
                    min-height: 142px;
                    padding: 13px 12px;
                    gap: 8px;
                    border-radius: 14px;
                }
                .qd-quick-ico {
                    width: 38px;
                    height: 38px;
                    border-radius: 11px;
                }
                .qd-quick-ico svg {
                    width: 19px;
                    height: 19px;
                }
                .qd-quick-val { font-size: 17px; }
                .qd-quick-title { font-size: 13.5px; }
                .qd-quick-desc { font-size: 11px; }
                .qd-quick-pill { font-size: 10px; padding: 2.5px 7px; }
                .qd-quick-plus { width: 25px; height: 25px; font-size: 16px; }

                #qd-ctrl-row {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 6px;
                }
                #qd-search-input { grid-column: 1 / -1; }
                #qd-ctrl-row #log-filter-gv,
                #qd-ctrl-row #log-filter-group,
                #qd-ctrl-row #qd-sort-select {
                    width: 100%;
                    min-width: 0;
                    font-size: 12px;
                }

                /* Bảng lịch sử tự đổi sang dạng thẻ dọc gọn đẹp trên điện thoại */
                #tab-logs .data-table thead { display: none; }
                #tab-logs .data-table,
                #tab-logs .data-table tbody,
                #tab-logs .data-table tr,
                #tab-logs .data-table td {
                    display: block;
                    width: 100%;
                }
                #tab-logs .data-table tr {
                    border: 1px solid #E5DCCB;
                    border-radius: 11px;
                    background: #FFFFFF;
                    margin-bottom: 10px;
                    padding: 6px 10px;
                }
                #tab-logs .data-table tr.qd-empty-row {
                    border-style: dashed;
                }
                #tab-logs .data-table td {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 10px;
                    padding: 5px 0 !important;
                    border-bottom: 1px dashed #F1ECE2;
                    text-align: right;
                    font-size: 12.5px;
                }
                #tab-logs .data-table td:last-child {
                    border-bottom: none;
                    justify-content: flex-end;
                }
                #tab-logs .data-table td::before {
                    content: attr(data-label);
                    font-size: 11px;
                    font-weight: 700;
                    color: #64748B;
                    text-align: left;
                    flex-shrink: 0;
                }
                #tab-logs .data-table td[data-label="Nội dung chi tiết"] {
                    flex-direction: column;
                    align-items: flex-start;
                    text-align: left;
                }
                #tab-logs .data-table tr.qd-empty-row td {
                    display: block;
                    text-align: center;
                }
                #tab-logs .data-table tr.qd-empty-row td::before {
                    display: none;
                }
            }

            @media (max-width: 390px) {
                .qd-quick-grid {
                    grid-template-columns: 1fr;
                }
            }
        `;
    }

    // =========================================================================
    // 3. KHỞI CHẠY & GẮN VÀO CỔNG window.KHOA_APP
    // =========================================================================
    function initQuyDoiAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) {
                setTimeout(initQuyDoiAddon, 180);
            } else {
                console.warn('[addon-quydoi.js] Chưa tìm thấy window.KHOA_APP sau thời gian chờ.');
            }
            return;
        }
        isInitialized = true;

        const {
            getState, saveState, openModal, closeModal, showToast, esc,
            getCurrentUser, formatDateLocalISO, fmtShortDateVN, renderAll
        } = APP;

        injectStyles();

        // ---------------------------------------------------------------------
        // 3.1. ĐẢM BẢO & LỌC <option> TRONG <select> THEO ĐÚNG HẠNG MỤC LÕI
        // ---------------------------------------------------------------------
        function ensureGroupOptionsAndLabels(sel) {
            if (!sel) return;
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

        // ---------------------------------------------------------------------
        // 3.2. TẮT CHẾ ĐỘ DUYỆT GIỜ TỰ NHẬP (TỰ GHI NHẬN NGAY)
        // ---------------------------------------------------------------------
        function autoApproveAllPersonalLogs(persist) {
            if (isAutoApproving) return false;
            const st = getState();
            if (!st || !Array.isArray(st.logs)) return false;

            let changed = false;
            st.logs.forEach(lg => {
                if (lg && lg.status !== 'Đã duyệt') {
                    lg.status = 'Đã duyệt';
                    lg.autoApproved = true;
                    changed = true;
                }
            });

            if (changed && persist && typeof saveState === 'function') {
                isAutoApproving = true;
                try { saveState(); } catch (e) {} finally { isAutoApproving = false; }
            }
            return changed;
        }

        function patchHeadNotifNoPersonalLogs() {
            if (isPatchingBell) return;
            const listEl = document.getElementById('head-notif-list');
            const badge = document.getElementById('head-notif-badge');
            if (!listEl || !badge) return;

            isPatchingBell = true;
            try {
                const isPersonalLogText = (str) => {
                    const t = String(str || '');
                    if (/mật khẩu|lịch giảng|trùng|giáo án|slide/i.test(t)) return false;
                    return /tự nhập|nhật ký|đầu việc|chờ duyệt giờ|quickApproveLog|toggleLogStatus|switchTab\(['"]logs['"]\)/i.test(t);
                };

                listEl.querySelectorAll('.notif-item').forEach(item => {
                    if (item.closest('.auth-reset-notif-node')) return;
                    const oc = item.getAttribute('onclick') || '';
                    const txt = item.textContent || '';
                    if (isPersonalLogText(oc) || isPersonalLogText(txt)) {
                        item.style.display = 'none';
                    }
                });

                listEl.querySelectorAll('.notif-group-hdr').forEach(hdr => {
                    if (hdr.closest('.auth-reset-notif-node')) return;
                    if (isPersonalLogText(hdr.textContent || '')) {
                        hdr.style.display = 'none';
                    }
                });

                let visibleBase = 0;
                let visibleReset = 0;
                listEl.querySelectorAll('.notif-item').forEach(item => {
                    if (item.style.display === 'none') return;
                    if (item.closest('.auth-reset-notif-node')) visibleReset++;
                    else visibleBase++;
                });

                const total = visibleBase + visibleReset;
                badge.setAttribute('data-base-cnt', String(visibleBase));
                badge.textContent = total > 99 ? '99+' : String(total);
                badge.classList.toggle('show', total > 0);
            } finally {
                isPatchingBell = false;
            }
        }

        // ---------------------------------------------------------------------
        // 3.3. GIAO DIỆN TINH GIẢN 4 Ô POS + NGĂN GẬP "LỊCH SỬ ĐÃ NHẬP"
        // ---------------------------------------------------------------------
        function syncLogsPageBackground() {
            const scrollWrap = document.getElementById('shell-scroll');
            const tab = document.getElementById('tab-logs');
            if (scrollWrap && tab) {
                scrollWrap.classList.toggle('qd-cream-bg', tab.classList.contains('active'));
            }
        }

        function syncHistoryVisibility() {
            const tab = document.getElementById('tab-logs');
            const btn = document.getElementById('qd-history-toggle');
            if (tab) tab.classList.toggle('qd-history-closed', !showLogsHistory);
            if (btn) btn.classList.toggle('is-open', showLogsHistory);
        }

        function ensureButtonsAndPanelDOM() {
            const tab = document.getElementById('tab-logs');
            if (!tab) return false;
            syncLogsPageBackground();

            const sub = tab.querySelector('.section-sub');
            if (sub) {
                sub.textContent = 'Chọn hạng mục để kê khai nhanh — tự động ghi nhận, không cần chờ duyệt';
            }

            // Nút phụ gọn nhẹ ở góc phải header
            const toolbar = tab.querySelector('.section-head .toolbar');
            if (toolbar) {
                if (!document.getElementById('btn-qd-ref')) {
                    const refBtn = document.createElement('button');
                    refBtn.type = 'button';
                    refBtn.id = 'btn-qd-ref';
                    refBtn.className = 'btn qd-outline-btn';
                    refBtn.textContent = '📖 Bảng ĐM (QC 2026)';
                    refBtn.onclick = qdOpenRefTable;
                    toolbar.appendChild(refBtn);
                }
                if (!document.getElementById('btn-qd-excel')) {
                    const exBtn = document.createElement('button');
                    exBtn.type = 'button';
                    exBtn.id = 'btn-qd-excel';
                    exBtn.className = 'btn qd-outline-btn';
                    exBtn.textContent = '⬇ Xuất Excel (.xls)';
                    exBtn.onclick = qdExportExcel;
                    toolbar.appendChild(exBtn);
                }
            }

            const tblPanel = tab.querySelector(':scope > .panel');

            // 1. Lưới 4 thẻ POS chính (2x2)
            if (!document.getElementById('qd-quick-panel')) {
                const quickDiv = document.createElement('div');
                quickDiv.id = 'qd-quick-panel';
                quickDiv.innerHTML = `
                    <div class="qd-quick-grid">
                        <button type="button" class="qd-quick-card" style="--qc-color:#8B1A1A; --qc-bg:#FEF2F2;" onclick="qdOpenQuickModal('Chấm thi', 'g1_cham', 'CONVERT')">
                            <div class="qd-quick-top">
                                <span class="qd-quick-ico">${getQuickIconSVG('calc')}</span>
                                <div class="qd-quick-stat">
                                    <div class="qd-quick-val" id="qd-stat-convert-val">0h</div>
                                    <div class="qd-quick-cnt" id="qd-stat-convert-cnt">0 bản ghi</div>
                                </div>
                            </div>
                            <div class="qd-quick-body">
                                <div class="qd-quick-title">GIỜ QUY ĐỔI</div>
                                <div class="qd-quick-desc">11 nhóm / 42 mục theo QCCTNB 2026</div>
                            </div>
                            <div class="qd-quick-foot">
                                <span class="qd-quick-pill">Coi thi, chấm thi, chủ nhiệm...</span>
                                <span class="qd-quick-plus">+</span>
                            </div>
                        </button>

                        <button type="button" class="qd-quick-card" style="--qc-color:#1D4ED8; --qc-bg:#EFF6FF;" onclick="qdOpenQuickModal('NCKH', null, 'NCKH')">
                            <div class="qd-quick-top">
                                <span class="qd-quick-ico">${getQuickIconSVG('nckh')}</span>
                                <div class="qd-quick-stat">
                                    <div class="qd-quick-val" id="qd-stat-nckh-val">0h</div>
                                    <div class="qd-quick-cnt" id="qd-stat-nckh-cnt">0 công trình</div>
                                </div>
                            </div>
                            <div class="qd-quick-body">
                                <div class="qd-quick-title">NGHIÊN CỨU KHOA HỌC</div>
                                <div class="qd-quick-desc">Đề tài, bài báo, tham luận theo QĐ 988</div>
                            </div>
                            <div class="qd-quick-foot">
                                <span class="qd-quick-pill">Tự tính theo 34 mã NCKH</span>
                                <span class="qd-quick-plus">+</span>
                            </div>
                        </button>

                        <button type="button" class="qd-quick-card" style="--qc-color:#047857; --qc-bg:#ECFDF5;" onclick="qdOpenQuickModal('NCTT', null, 'NCTT')">
                            <div class="qd-quick-top">
                                <span class="qd-quick-ico">${getQuickIconSVG('nctt')}</span>
                                <div class="qd-quick-stat">
                                    <div class="qd-quick-val" id="qd-stat-nctt-val">0 ngày</div>
                                    <div class="qd-quick-cnt" id="qd-stat-nctt-cnt">0 đợt</div>
                                </div>
                            </div>
                            <div class="qd-quick-body">
                                <div class="qd-quick-title">NGHIÊN CỨU THỰC TẾ</div>
                                <div class="qd-quick-desc">Đi thực tế cơ sở &amp; báo trùng lịch giảng</div>
                            </div>
                            <div class="qd-quick-foot">
                                <span class="qd-quick-pill">Tự đếm số ngày theo đợt</span>
                                <span class="qd-quick-plus">+</span>
                            </div>
                        </button>

                        <button type="button" class="qd-quick-card" style="--qc-color:#6D28D9; --qc-bg:#F5F3FF;" onclick="qdOpenQuickModal('Dự giờ', null, 'DGTG')">
                            <div class="qd-quick-top">
                                <span class="qd-quick-ico">${getQuickIconSVG('dgtg')}</span>
                                <div class="qd-quick-stat">
                                    <div class="qd-quick-val" id="qd-stat-dgtg-val">0 lần</div>
                                    <div class="qd-quick-cnt" id="qd-stat-dgtg-cnt">DG: 0 • TG: 0</div>
                                </div>
                            </div>
                            <div class="qd-quick-body">
                                <div class="qd-quick-title">DỰ GIỜ, THAO GIẢNG</div>
                                <div class="qd-quick-desc">Ghi nhận các buổi dự giờ &amp; thao giảng</div>
                            </div>
                            <div class="qd-quick-foot">
                                <span class="qd-quick-pill">Chọn nhanh Dự giờ / Thao giảng</span>
                                <span class="qd-quick-plus">+</span>
                            </div>
                        </button>
                    </div>
                `;
                if (tblPanel) tab.insertBefore(quickDiv, tblPanel);
                else tab.appendChild(quickDiv);
            }

            // 2. Thanh gập gọn Lịch sử đã nhập (đóng mặc định)
            if (!document.getElementById('qd-history-toggle')) {
                const toggleBtn = document.createElement('button');
                toggleBtn.type = 'button';
                toggleBtn.id = 'qd-history-toggle';
                toggleBtn.onclick = qdToggleHistory;
                toggleBtn.innerHTML = `
                    <span class="qd-hist-left">
                        <span>📋 Lịch sử đã nhập</span>
                        <span class="qd-hist-badge" id="qd-hist-total-badge">0 bản ghi</span>
                    </span>
                    <span class="qd-hist-caret">▾</span>
                `;
                if (tblPanel) tab.insertBefore(toggleBtn, tblPanel);
                else tab.appendChild(toggleBtn);
            }

            // 3. Khung bộ lọc (5 tab + tìm kiếm + GV + chi tiết + sắp xếp)
            if (!document.getElementById('qd-filter-shell')) {
                const fShell = document.createElement('div');
                fShell.id = 'qd-filter-shell';
                fShell.innerHTML = `
                    <div class="qd-tabs-bar" id="qd-tabs-bar">
                        <button type="button" class="qd-tab-btn active" data-cat="ALL" onclick="qdSetMainCategory('ALL')">Tất cả <span class="qd-tab-cnt" id="qd-tcnt-ALL">0</span></button>
                        <button type="button" class="qd-tab-btn" data-cat="CONVERT" onclick="qdSetMainCategory('CONVERT')">Quy đổi <span class="qd-tab-cnt" id="qd-tcnt-CONVERT">0</span></button>
                        <button type="button" class="qd-tab-btn" data-cat="NCKH" onclick="qdSetMainCategory('NCKH')">NCKH <span class="qd-tab-cnt" id="qd-tcnt-NCKH">0</span></button>
                        <button type="button" class="qd-tab-btn" data-cat="NCTT" onclick="qdSetMainCategory('NCTT')">NCTT <span class="qd-tab-cnt" id="qd-tcnt-NCTT">0</span></button>
                        <button type="button" class="qd-tab-btn" data-cat="DGTG" onclick="qdSetMainCategory('DGTG')">DG/TG <span class="qd-tab-cnt" id="qd-tcnt-DGTG">0</span></button>
                    </div>
                    <div id="qd-ctrl-row">
                        <input type="text" id="qd-search-input" class="input" placeholder="Tìm nhanh nội dung, lớp, số QĐ, tên giảng viên..." oninput="qdSetSearchQuery(this.value)">
                        <select id="qd-sort-select" class="select" onchange="qdSetSortMode(this.value)">
                            <option value="date_desc">Mới nhất trước</option>
                            <option value="date_asc">Cũ nhất trước</option>
                            <option value="qty_desc">Số lượng cao → thấp</option>
                        </select>
                        <button type="button" class="btn btn-sm qd-outline-btn" onclick="qdClearAllFilters()">↺ Đặt lại</button>
                    </div>
                `;
                if (tblPanel) tab.insertBefore(fShell, tblPanel);
                else tab.appendChild(fShell);
            }

            // Chuyển 2 dropdown lọc gốc vào bên trong #qd-ctrl-row để giao diện thật gọn
            const ctrlRow = document.getElementById('qd-ctrl-row');
            const sortEl = document.getElementById('qd-sort-select');
            const gvFilter = document.getElementById('log-filter-gv');
            const grpFilter = document.getElementById('log-filter-group');

            if (gvFilter && ctrlRow && sortEl && !gvFilter.closest('#qd-ctrl-row')) {
                ctrlRow.insertBefore(gvFilter, sortEl);
            }
            if (grpFilter) {
                ensureGroupOptionsAndLabels(grpFilter);
                if (ctrlRow && sortEl && !grpFilter.closest('#qd-ctrl-row')) {
                    ctrlRow.insertBefore(grpFilter, sortEl);
                    syncFilterGroupDropdownOptions(activeMainCategory);
                }
            }

            // Kiểm tra ẩn/hiện lọc giảng viên theo vai trò
            const curU = getCurrentUser();
            const headOrTech = isHeadScope(APP, curU);
            if (gvFilter) {
                gvFilter.style.display = headOrTech ? '' : 'none';
            }

            tab.classList.add('qd-clean-ready');
            syncHistoryVisibility();
            return true;
        }

        function syncFilterTabUI() {
            document.querySelectorAll('#qd-tabs-bar .qd-tab-btn').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-cat') === activeMainCategory);
            });
        }

        function getScopedLogs() {
            const st = getState();
            const u = getCurrentUser();
            const head = isHeadScope(APP, u);
            const allLogs = (st && Array.isArray(st.logs)) ? st.logs : [];
            const gvFilter = document.getElementById('log-filter-gv');
            const selGv = (head && gvFilter && gvFilter.value) ? gvFilter.value : 'ALL';

            return allLogs.filter(lg => {
                if (!lg) return false;
                if (!head) return u && lg.gvId === u.id;
                if (selGv !== 'ALL') return lg.gvId === selGv;
                return true;
            });
        }

        function renderQdSummaryPanel() {
            if (!document.getElementById('qd-quick-panel')) return;
            const logs = getScopedLogs();
            let convHrs = 0, convCnt = 0;
            let nckhHrs = 0, nckhCnt = 0;
            let ncttDays = 0, ncttCnt = 0;
            let dgCnt = 0, tgCnt = 0;

            logs.forEach(lg => {
                const bucket = getCategoryBucket(lg.group);
                if (bucket === 'CONVERT') {
                    convHrs += getLogQtyValue(lg);
                    convCnt++;
                } else if (bucket === 'NCKH') {
                    nckhHrs += getLogQtyValue(lg);
                    nckhCnt++;
                } else if (bucket === 'NCTT') {
                    ncttDays += getNcttDaysValue(lg);
                    ncttCnt++;
                } else if (lg.group === 'Dự giờ') {
                    dgCnt++;
                } else if (lg.group === 'Thao giảng') {
                    tgCnt++;
                }
            });

            const setText = (id, text) => {
                const el = document.getElementById(id);
                if (el && el.textContent !== text) el.textContent = text;
            };

            setText('qd-stat-convert-val', `${fmtNum(convHrs, 2)}h`);
            setText('qd-stat-convert-cnt', `${convCnt} bản ghi`);
            setText('qd-stat-nckh-val', `${fmtNum(nckhHrs, 1)}h`);
            setText('qd-stat-nckh-cnt', `${nckhCnt} công trình`);
            setText('qd-stat-nctt-val', `${fmtNum(ncttDays, 0)} ngày`);
            setText('qd-stat-nctt-cnt', `${ncttCnt} đợt`);
            setText('qd-stat-dgtg-val', `${dgCnt + tgCnt} lần`);
            setText('qd-stat-dgtg-cnt', `DG: ${dgCnt} • TG: ${tgCnt}`);

            setText('qd-hist-total-badge', `${logs.length} bản ghi`);
            setText('qd-tcnt-ALL', String(logs.length));
            setText('qd-tcnt-CONVERT', String(convCnt));
            setText('qd-tcnt-NCKH', String(nckhCnt));
            setText('qd-tcnt-NCTT', String(ncttCnt));
            setText('qd-tcnt-DGTG', String(dgCnt + tgCnt));
        }

        function qdToggleHistory() {
            showLogsHistory = !showLogsHistory;
            syncHistoryVisibility();
            if (showLogsHistory) {
                enhanceLogsTableRows();
                applyLogsViewFiltersAndSort();
            }
        }

        function qdSetMainCategory(cat) {
            activeMainCategory = cat || 'ALL';
            showLogsHistory = true;
            syncHistoryVisibility();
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

        function qdSetSearchQuery(val) {
            searchQuery = String(val || '').trim().toLowerCase();
            applyLogsViewFiltersAndSort();
        }

        function qdSetSortMode(mode) {
            sortMode = mode || 'date_desc';
            applyLogsViewFiltersAndSort();
        }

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

        function qdFilterByGroup(groupVal) {
            const sel = document.getElementById('log-filter-group');
            if (!sel) return;
            showLogsHistory = true;
            syncHistoryVisibility();
            activeMainCategory = groupVal === 'ALL' ? 'ALL' : getCategoryBucket(groupVal);
            syncFilterGroupDropdownOptions(activeMainCategory);
            sel.value = groupVal || 'ALL';
            sel.dispatchEvent(new Event('change'));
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

        // ---------------------------------------------------------------------
        // 3.4. LÀM ĐẸP, TÌM KIẾM, SẮP XẾP DÒNG BẢNG #logs-table-body (CHỐNG LẶP)
        // ---------------------------------------------------------------------
        function parseRowLogId(tr) {
            if (!tr) return '';
            const btns = tr.querySelectorAll('button[onclick]');
            for (let i = 0; i < btns.length; i++) {
                const oc = btns[i].getAttribute('onclick') || '';
                const m = oc.match(/(?:editLog|deleteLog|toggleLogStatus|qdEditLog)\('([^']+)'\)/);
                if (m) return m[1];
            }
            return '';
        }

        function enhanceLogsTableRows() {
            const tbody = document.getElementById('logs-table-body');
            if (!tbody || isMutatingLogs) return;
            const st = getState();
            const logsMap = {};
            if (st && Array.isArray(st.logs)) {
                st.logs.forEach(l => { if (l && l.id) logsMap[l.id] = l; });
            }
            const colLabels = ['Ngày', 'Giảng viên', 'Hạng mục', 'Nội dung chi tiết', 'Minh chứng', 'Số lượng', 'Trạng thái', 'Thao tác'];

            isMutatingLogs = true;
            try {
                Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
                    const tds = tr.querySelectorAll('td');
                    if (tds.length < 7) {
                        tr.classList.add('qd-empty-row');
                        return;
                    }
                    tr.classList.remove('qd-empty-row');

                    for (let c = 0; c < tds.length && c < colLabels.length; c++) {
                        if (!tds[c].getAttribute('data-label')) {
                            tds[c].setAttribute('data-label', colLabels[c]);
                        }
                    }

                    const logId = parseRowLogId(tr);
                    const lg = logId ? logsMap[logId] : null;
                    if (lg) {
                        tr.setAttribute('data-qd-id', lg.id);
                        tr.setAttribute('data-qd-cat', getCategoryBucket(lg.group));
                        tr.setAttribute('data-qd-date', String(lg.date || lg.fromDate || ''));
                        tr.setAttribute('data-qd-qty', String(getLogQtyValue(lg)));
                    }

                    // Đổi trạng thái sang "Đã ghi nhận" & ẩn nút duyệt cũ
                    tds[6].querySelectorAll('.badge').forEach(b => {
                        const txt = (b.textContent || '').trim();
                        if (/^(chờ duyệt|đã duyệt)$/i.test(txt)) {
                            b.textContent = 'Đã ghi nhận';
                            b.className = 'badge badge-green';
                            b.style.cursor = 'default';
                            b.removeAttribute('onclick');
                        }
                    });
                    tds[7].querySelectorAll('button').forEach(btn => {
                        const oc = btn.getAttribute('onclick') || '';
                        const tt = btn.getAttribute('title') || '';
                        if (/toggleLogStatus|quickApproveLog/i.test(oc) || /duyệt nhanh|phê duyệt/i.test(tt)) {
                            btn.style.display = 'none';
                        }
                    });

                    // Bổ sung thông tin chi tiết QCCTNB 2026 & nút sửa/xem trước minh chứng
                    if (lg && lg.qdCalc && !tds[3].querySelector('.qd-meta-sub')) {
                        const q = lg.qdCalc;
                        const info = getItemInfo(q.itemKey || LEGACY_KEY_MAP[q.ruleKey] || DEFAULT_ITEM_BY_LOG_GROUP[lg.group]);
                        const subDiv = document.createElement('div');
                        subDiv.className = 'qd-meta-sub';
                        subDiv.innerHTML = `<span class="qd-meta-pill">${esc(info.groupCode)}</span>${q.className ? `Lớp: <strong>${esc(q.className)}</strong> • ` : ''}${q.decisionNo ? `Số QĐ: <strong>${esc(q.decisionNo)}</strong> • ` : ''}${esc(q.formulaDesc || `${fmtNum(getLogQtyValue(lg), 2)} giờ`)}`;
                        tds[3].appendChild(subDiv);
                    }

                    if (lg && lg.proofFile && lg.proofFile.dataUrl && !tds[4].querySelector('.qd-preview-btn')) {
                        const pv = document.createElement('button');
                        pv.type = 'button';
                        pv.className = 'btn btn-sm btn-blue qd-preview-btn';
                        pv.style.marginTop = '4px';
                        pv.style.padding = '2px 7px';
                        pv.style.fontSize = '11px';
                        pv.textContent = '📎 Xem tệp';
                        pv.onclick = () => qdPreviewLogProof(lg.id);
                        tds[4].appendChild(pv);
                    }

                    if (lg && lg.qdCalc && !tds[7].querySelector('.qd-edit-btn')) {
                        const eBtn = document.createElement('button');
                        eBtn.type = 'button';
                        eBtn.className = 'btn-icon qd-edit-btn';
                        eBtn.title = 'Chỉnh sửa Giờ quy đổi (QCCTNB 2026)';
                        eBtn.textContent = '✏️';
                        eBtn.style.marginRight = '4px';
                        eBtn.onclick = () => qdEditLog(lg.id);
                        tds[7].insertBefore(eBtn, tds[7].firstChild);
                    }
                });
            } finally {
                Promise.resolve().then(() => { isMutatingLogs = false; });
            }
        }

        function applyLogsViewFiltersAndSort() {
            const tbody = document.getElementById('logs-table-body');
            if (!tbody || isMutatingLogs) return;
            const rows = Array.from(tbody.querySelectorAll('tr')).filter(r => !r.classList.contains('qd-empty-row'));
            if (!rows.length) return;

            isMutatingLogs = true;
            try {
                const grpSel = document.getElementById('log-filter-group');
                const subGrp = grpSel ? grpSel.value : 'ALL';

                rows.forEach(tr => {
                    const cat = tr.getAttribute('data-qd-cat') || 'ALL';
                    const txt = (tr.textContent || '').toLowerCase();
                    let ok = true;
                    if (activeMainCategory !== 'ALL' && cat !== activeMainCategory) ok = false;
                    if (ok && searchQuery && !txt.includes(searchQuery)) ok = false;
                    if (ok && subGrp !== 'ALL') {
                        const catCell = tr.querySelectorAll('td')[2];
                        if (catCell && !(catCell.textContent || '').includes(subGrp)) ok = false;
                    }
                    tr.style.display = ok ? '' : 'none';
                });

                const sorted = rows.slice().sort((a, b) => {
                    if (sortMode === 'qty_desc') {
                        return (Number(b.getAttribute('data-qd-qty')) || 0) - (Number(a.getAttribute('data-qd-qty')) || 0);
                    }
                    const da = a.getAttribute('data-qd-date') || '';
                    const db = b.getAttribute('data-qd-date') || '';
                    return sortMode === 'date_asc' ? da.localeCompare(db) : db.localeCompare(da);
                });

                // Chỉ sắp lại DOM khi thứ tự thực sự thay đổi (ngăn lặp vô hạn MutationObserver)
                let orderChanged = false;
                for (let i = 0; i < sorted.length; i++) {
                    if (tbody.children[i] !== sorted[i]) {
                        orderChanged = true;
                        break;
                    }
                }
                if (orderChanged) {
                    const frag = document.createDocumentFragment();
                    sorted.forEach(r => frag.appendChild(r));
                    tbody.appendChild(frag);
                }
            } finally {
                Promise.resolve().then(() => { isMutatingLogs = false; });
            }
        }

        // ---------------------------------------------------------------------
        // 3.5. BẢNG TRA ĐỊNH MỨC PDF & XUẤT EXCEL (.XLS)
        // ---------------------------------------------------------------------
        function qdOpenRefTable() {
            setModalWideQd(true);
            const rowsHTML = QC_GROUPS.map(g => {
                const hdr = `<tr class="qd-ref-grp"><td colspan="4">${esc(g.name)} <span style="font-weight:500; color:#475569;">(${esc(g.note)})</span></td></tr>`;
                const items = g.items.map(it => `
                    <tr>
                        <td>${esc(it.label)}</td>
                        <td style="font-weight:800; color:${it.manualRate ? '#B45309' : '#8B1A1A'}; white-space:nowrap;">
                            ${it.manualRate ? '<span class="qd-ref-blank">Để trống (tự nhập)</span>' : fmtNum(it.rate, 2)}
                        </td>
                        <td style="white-space:nowrap;">${esc(it.unitText)}</td>
                        <td>${esc(it.formulaDesc)}</td>
                    </tr>
                `).join('');
                return hdr + items;
            }).join('');

            openModal('📖 Bảng định mức Giờ quy đổi (QCCTNB 2026 — TCT Gia Lai)', `
                <div style="font-size:12px; color:#475569; margin-bottom:10px;">
                    Trích nguyên văn từ tệp <em>Quy định giờ quy đổi của TCT Gia Lai.pdf</em> (Quy chế chi tiêu nội bộ năm 2026). Gồm <strong>11 nhóm / 42 dòng công việc</strong>.
                </div>
                <div style="max-height:58vh; overflow-y:auto; border:1px solid #E2E8F0; border-radius:8px;">
                    <table class="qd-ref-table">
                        <thead>
                            <tr>
                                <th>Công việc / Chức danh</th>
                                <th style="width:110px;">Định mức</th>
                                <th style="width:125px;">Đơn vị tính</th>
                                <th>Cách xác định</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHTML}</tbody>
                    </table>
                </div>
            `);
        }

        function qdExportExcel() {
            const st = getState();
            const gvMap = {};
            if (st && Array.isArray(st.lecturers)) {
                st.lecturers.forEach(l => { gvMap[l.id] = l.name; });
            }
            const logs = getScopedLogs().filter(lg => getCategoryBucket(lg.group) === 'CONVERT');
            if (!logs.length) {
                showToast('Chưa có bản ghi Giờ quy đổi nào để xuất Excel.');
                return;
            }
            const rows = logs.map((lg, i) => {
                const q = lg.qdCalc || {};
                return `
                    <tr>
                        <td style="text-align:center;">${i + 1}</td>
                        <td>${esc(lg.date || '')}</td>
                        <td>${esc(gvMap[lg.gvId] || lg.gvId || '')}</td>
                        <td>${esc(lg.group || '')}</td>
                        <td>${esc(q.label || lg.content || '')}</td>
                        <td>${esc(q.className || '')}</td>
                        <td>${esc(q.decisionNo || '')}</td>
                        <td style="text-align:right;">${String(getLogQtyValue(lg)).replace('.', ',')}</td>
                        <td>${esc(lg.proofLink || lg.proofUrl || lg.proof || '')}</td>
                    </tr>
                `;
            }).join('');

            const totalHrs = logs.reduce((s, lg) => s + getLogQtyValue(lg), 0);
            const html = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
                <head><meta charset="utf-8"><style>
                    table { border-collapse: collapse; font-family: "Times New Roman", serif; font-size: 12pt; }
                    th, td { border: 1px solid #000; padding: 5px 7px; }
                    th { background: #F1F5F9; font-weight: bold; }
                </style></head>
                <body>
                    <h3>BẢNG KÊ GIỜ QUY ĐỔI THEO QCCTNB 2026 — KHOA XÂY DỰNG ĐẢNG</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>STT</th><th>Ngày</th><th>Giảng viên</th><th>Hạng mục</th>
                                <th>Nội dung / Công việc</th><th>Lớp</th><th>Số QĐ / KH</th>
                                <th>Giờ chuẩn</th><th>Minh chứng</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                            <tr>
                                <td colspan="7" style="text-align:right; font-weight:bold;">TỔNG CỘNG GIỜ QUY ĐỔI:</td>
                                <td style="text-align:right; font-weight:bold;">${fmtNum(totalHrs, 2)}</td>
                                <td></td>
                            </tr>
                        </tbody>
                    </table>
                </body></html>
            `;
            const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Gio_quy_doi_QCCTNB2026_${formatDateLocalISO(new Date())}.xls`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            showToast(`Đã xuất Excel ${logs.length} bản ghi giờ quy đổi!`);
        }

        // ---------------------------------------------------------------------
        // 3.6. XỬ LÝ TỆP ĐÍNH KÈM & XEM TRƯỚC MINH CHỨNG
        // ---------------------------------------------------------------------
        async function qdHandleFilePick(ev) {
            const file = ev && ev.target && ev.target.files && ev.target.files[0];
            if (!file) return;
            try {
                if (/^image\//i.test(file.type)) {
                    const compressed = await compressImageFile(file);
                    stagedFile = {
                        name: file.name,
                        type: compressed.mime,
                        dataUrl: compressed.dataUrl,
                        size: Math.round(compressed.dataUrl.length * 0.75)
                    };
                } else {
                    if (file.size > MAX_UPLOAD_BYTES) {
                        showToast('Tệp vượt quá 900KB. Vui lòng lưu lên Google Drive rồi dán đường link vào ô Link minh chứng!');
                        ev.target.value = '';
                        return;
                    }
                    const dataUrl = await readFileAsDataUrl(file);
                    stagedFile = {
                        name: file.name,
                        type: file.type || 'application/octet-stream',
                        dataUrl,
                        size: file.size
                    };
                }
                qdRenderStagedFileInfo();
                showToast(`Đã đính kèm tệp: ${file.name}`);
            } catch (err) {
                showToast('Không thể đọc tệp đính kèm: ' + (err && err.message ? err.message : 'Lỗi không rõ'));
            }
        }

        function qdClearStagedFile() {
            stagedFile = null;
            const inp = document.getElementById('qd-file-inp');
            if (inp) inp.value = '';
            qdRenderStagedFileInfo();
        }

        function qdRenderStagedFileInfo() {
            const box = document.getElementById('qd-staged-file-box');
            if (!box) return;
            if (!stagedFile) {
                box.innerHTML = '';
                return;
            }
            const kb = Math.max(1, Math.round((stagedFile.size || 0) / 1024));
            box.innerHTML = `
                <div class="qd-file-staged">
                    <span>📎 <strong>${esc(stagedFile.name)}</strong> (${kb} KB)</span>
                    <button type="button" class="btn btn-sm" style="padding:2px 7px; font-size:11px;" onclick="qdClearStagedFile()">✕ Gỡ</button>
                </div>
            `;
        }

        function qdPreviewLogProof(logId) {
            const st = getState();
            const lg = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!lg || !lg.proofFile || !lg.proofFile.dataUrl) {
                showToast('Không tìm thấy dữ liệu tệp minh chứng.');
                return;
            }
            const pf = lg.proofFile;
            const isImg = /^image\//i.test(pf.type || '') || /^data:image\//i.test(pf.dataUrl);
            const isPdf = /pdf/i.test(pf.type || '') || /^data:application\/pdf/i.test(pf.dataUrl);
            setModalWideQd(true);
            openModal(`📎 Xem minh chứng: ${pf.name || 'Tệp đính kèm'}`, `
                <div style="text-align:center;">
                    ${isImg
                        ? `<img src="${pf.dataUrl}" alt="Minh chứng" style="max-width:100%; max-height:65vh; border-radius:8px; border:1px solid #CBD5E1;">`
                        : (isPdf
                            ? `<iframe src="${pf.dataUrl}" style="width:100%; height:62vh; border:1px solid #CBD5E1; border-radius:8px;"></iframe>`
                            : `<div style="padding:20px; color:#475569;">Định dạng tệp không hỗ trợ xem trực tiếp. Bấm tải xuống bên dưới.</div>`)}
                    <div style="margin-top:12px;">
                        <a href="${pf.dataUrl}" download="${esc(pf.name || 'minh_chung')}" class="btn btn-primary" style="text-decoration:none;">⬇ Tải tệp về máy</a>
                    </div>
                </div>
            `);
        }

        // ---------------------------------------------------------------------
        // 3.7. HỘP THOẠI NHÚNG QCCTNB 2026 & LỌC LÕI THEO 4 HẠNG MỤC
        // ---------------------------------------------------------------------
        function setModalWideQd(isWide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('qd-modal-wide', !!isWide);
        }

        function findLogModalControls(body) {
            if (!body) return null;
            const grpSel = body.querySelector('#log-group') || body.querySelector('select[onchange*="onLogGroupChange"]');
            const gvEl = body.querySelector('#log-gv') || body.querySelector('#lg-gv');
            const dateEl = body.querySelector('#log-date') || body.querySelector('input[type="date"]');
            const saveBtn = Array.from(body.querySelectorAll('button')).find(b => /saveLog/i.test(b.getAttribute('onclick') || '')) || null;
            return { grpSel, gvEl, dateEl, saveBtn };
        }

        function restoreHiddenOriginalFields(body) {
            if (!body) return;
            body.querySelectorAll('[data-qd-hidden="1"]').forEach(el => {
                el.style.display = el.getAttribute('data-qd-prev-display') || '';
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

        function applyModalBucketUI(body, ctrls) {
            if (!body || !ctrls || !ctrls.grpSel) return;
            const titleEl = document.getElementById('modal-title');
            const prevMut = isModalMutating;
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

                // 2. Ẩn ô chọn #log-group gốc trùng lặp (vẫn giữ DOM để saveLog đọc value)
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
                isModalMutating = prevMut;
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

        function readInlineDraft() {
            const grpSel = document.getElementById('qd-group-code');
            const itemSel = document.getElementById('qd-item-key');
            if (!grpSel || !itemSel) return savedInlineDraft;
            const q1 = document.getElementById('qd-qty1');
            const q2 = document.getElementById('qd-qty2');
            const q3 = document.getElementById('qd-qty3');
            const mr = document.getElementById('qd-manual-rate');
            const cls = document.getElementById('qd-class-name');
            const dec = document.getElementById('qd-decision-no');
            const lnk = document.getElementById('qd-proof-link');
            const nt = document.getElementById('qd-notes');
            return {
                groupCode: grpSel.value,
                itemKey: itemSel.value,
                qty1: q1 ? q1.value : '',
                qty2: q2 ? q2.value : '1',
                qty3: q3 ? q3.value : '1',
                manualRate: mr ? mr.value : '',
                className: cls ? cls.value : '',
                decisionNo: dec ? dec.value : '',
                proofLink: lnk ? lnk.value : '',
                notes: nt ? nt.value : ''
            };
        }

        function buildInlineQdHTML(draft) {
            const info = getItemInfo(draft && draft.itemKey ? draft.itemKey : 'g1_cham');
            const gCode = (draft && draft.groupCode) || info.groupCode;
            const curGroup = QC_GROUPS.find(g => g.code === gCode) || QC_GROUPS[0];
            const curItem = curGroup.items.find(it => it.key === info.key) || curGroup.items[0];
            const d = draft || {};
            const q1Val = d.qty1 !== undefined && d.qty1 !== '' ? d.qty1 : curItem.defaultQty1;
            const q2Val = d.qty2 !== undefined && d.qty2 !== '' ? d.qty2 : (curItem.defaultQty2 || 1);
            const q3Val = d.qty3 !== undefined && d.qty3 !== '' ? d.qty3 : (curItem.defaultQty3 || 1);
            const mrVal = d.manualRate !== undefined ? d.manualRate : '';

            return `
                <div class="qd-sec-hdr">
                    <span>🧮 Bảng tính Giờ quy đổi (QCCTNB 2026)</span>
                    <button type="button" class="btn btn-sm qd-outline-btn" style="padding:2px 8px; font-size:11px;" onclick="qdOpenRefTable()">📖 Tra ĐM</button>
                </div>

                <div class="form-grid" style="margin-bottom:8px;">
                    <div class="field field-full">
                        <label>Nhóm nhiệm vụ (11 nhóm QCCTNB 2026)</label>
                        <select class="select" id="qd-group-code" onchange="qdOnInlineGroupChange()">
                            ${QC_GROUPS.map(g => `<option value="${esc(g.code)}" ${g.code === curGroup.code ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="field field-full">
                        <label>Công việc / Chức danh</label>
                        <select class="select" id="qd-item-key" onchange="qdOnInlineItemChange()">
                            ${curGroup.items.map(it => `<option value="${esc(it.key)}" ${it.key === curItem.key ? 'selected' : ''}>${esc(it.label)}${it.manualRate ? ' (tự nhập ĐM)' : ` — ${fmtNum(it.rate, 2)} ${esc(it.unitText)}`}</option>`).join('')}
                        </select>
                    </div>
                </div>

                ${curItem.manualRate
                    ? `<div class="qd-warn-box">⚠️ Trong tệp PDF gốc, định mức của mục này đang <strong>để trống</strong>. Vui lòng nhập định mức theo quyết định bổ sung của Trường vào ô bên dưới.</div>`
                    : `<div class="qd-note-box"><strong>Công thức chuẩn:</strong> ${esc(curItem.formulaDesc)} ${curGroup.note ? `• <em>${esc(curGroup.note)}</em>` : ''}</div>`
                }

                <div class="form-grid">
                    ${curItem.manualRate ? `
                        <div class="field field-full">
                            <label>Định mức tự nhập (${esc(curItem.unitText)})</label>
                            <input type="number" step="0.1" min="0" class="input" id="qd-manual-rate" value="${esc(mrVal)}" placeholder="VD: 2" oninput="qdRecalcInlinePreview()">
                        </div>
                    ` : ''}
                    <div class="field">
                        <label>${esc(curItem.qty1Label)}</label>
                        <input type="number" step="0.5" min="0" class="input" id="qd-qty1" value="${esc(q1Val)}" oninput="qdRecalcInlinePreview()">
                    </div>
                    ${curItem.mode === 'bai_luot' ? `
                        <div class="field">
                            <label>${esc(curItem.qty2Label || 'Số lượt chấm')}</label>
                            <input type="number" step="1" min="1" class="input" id="qd-qty2" value="${esc(q2Val)}" oninput="qdRecalcInlinePreview()">
                            <div class="qd-quick-chips">
                                <button type="button" class="qd-chip-btn" onclick="qdSetQuickValue('qd-qty2', 1)">1 lượt</button>
                                <button type="button" class="qd-chip-btn" onclick="qdSetQuickValue('qd-qty2', 2)">2 lượt</button>
                            </div>
                        </div>
                        <div class="field field-full">
                            <label>${esc(curItem.qty3Label || 'Số người chia giờ')} (để 1 nếu nhập riêng bài mình chấm)</label>
                            <input type="number" step="1" min="1" class="input" id="qd-qty3" value="${esc(q3Val)}" oninput="qdRecalcInlinePreview()">
                            <div class="qd-quick-chips">
                                <button type="button" class="qd-chip-btn" onclick="qdSetQuickValue('qd-qty3', 1)">1 người (cá nhân)</button>
                                <button type="button" class="qd-chip-btn" onclick="qdSetQuickValue('qd-qty3', 2)">Chia 2 người</button>
                            </div>
                        </div>
                    ` : ''}
                </div>

                <div class="qd-result-banner">
                    <div class="qd-result-formula" id="qd-live-formula">Đang tính...</div>
                    <div class="qd-result-hours" id="qd-live-hours">0 giờ</div>
                </div>

                <div class="form-grid" style="margin-bottom:8px;">
                    <div class="field">
                        <label>Tên lớp / Hội đồng</label>
                        <input type="text" class="input" id="qd-class-name" value="${esc(d.className || '')}" placeholder="VD: TCLLCT K6A (CS2)">
                    </div>
                    <div class="field">
                        <label>Số QĐ / Kế hoạch phân công</label>
                        <input type="text" class="input" id="qd-decision-no" value="${esc(d.decisionNo || '')}" placeholder="VD: QĐ số 125/QĐ-TCT">
                    </div>
                    <div class="field field-full">
                        <label>Ghi chú thêm (không bắt buộc)</label>
                        <input type="text" class="input" id="qd-notes" value="${esc(d.notes || '')}" placeholder="Nội dung học phần, địa điểm, ghi chú...">
                    </div>
                    <div class="field field-full">
                        <label>Link Google Drive minh chứng (khuyên dùng với tệp &gt; 900KB)</label>
                        <input type="url" class="input" id="qd-proof-link" value="${esc(d.proofLink || '')}" placeholder="https://drive.google.com/...">
                    </div>
                    <div class="field field-full">
                        <label>Hoặc đính kèm trực tiếp ảnh / PDF (tối đa 900KB)</label>
                        <input type="file" class="input" id="qd-file-inp" accept="image/*,.pdf,application/pdf" style="padding:6px;" onchange="qdHandleFilePick(event)">
                        <div id="qd-staged-file-box"></div>
                    </div>
                </div>

                <div class="toolbar" style="margin-top:10px;">
                    <button type="button" class="btn btn-primary" style="flex:1.4;" onclick="qdSaveEntry(false)">
                        ${activeEditLogId ? '💾 Cập nhật bản ghi' : '💾 Lưu & Ghi nhận ngay'}
                    </button>
                    ${!activeEditLogId ? `<button type="button" class="btn btn-blue" style="flex:1;" onclick="qdSaveEntry(true)">➕ Lưu &amp; Nhập tiếp lớp khác</button>` : ''}
                </div>
            `;
        }

        function qdOnInlineGroupChange() {
            const gCode = (document.getElementById('qd-group-code') || {}).value || 'G1';
            const grp = QC_GROUPS.find(g => g.code === gCode) || QC_GROUPS[0];
            const firstItem = grp.items[0];
            const draft = readInlineDraft() || {};
            draft.groupCode = grp.code;
            draft.itemKey = firstItem.key;
            draft.qty1 = firstItem.defaultQty1;
            draft.qty2 = firstItem.defaultQty2 || 1;
            draft.qty3 = firstItem.defaultQty3 || 1;
            draft.manualRate = '';
            savedInlineDraft = draft;
            rerenderInlinePanel();
        }

        function qdOnInlineItemChange() {
            const itemKey = (document.getElementById('qd-item-key') || {}).value || 'g1_cham';
            const it = getItemInfo(itemKey);
            const draft = readInlineDraft() || {};
            draft.groupCode = it.groupCode;
            draft.itemKey = it.key;
            draft.qty1 = it.defaultQty1;
            draft.qty2 = it.defaultQty2 || 1;
            draft.qty3 = it.defaultQty3 || 1;
            draft.manualRate = '';
            savedInlineDraft = draft;
            rerenderInlinePanel();
        }

        function qdSetQuickValue(inputId, val) {
            const el = document.getElementById(inputId);
            if (!el) return;
            el.value = String(val);
            qdRecalcInlinePreview();
        }

        function qdRecalcInlinePreview() {
            const itemSel = document.getElementById('qd-item-key');
            if (!itemSel) return;
            const it = getItemInfo(itemSel.value);
            const q1 = (document.getElementById('qd-qty1') || {}).value || 0;
            const q2 = (document.getElementById('qd-qty2') || {}).value || 1;
            const q3 = (document.getElementById('qd-qty3') || {}).value || 1;
            const mr = (document.getElementById('qd-manual-rate') || {}).value || 0;
            const res = calcItemResult(it, q1, q2, q3, mr);

            const fEl = document.getElementById('qd-live-formula');
            const hEl = document.getElementById('qd-live-hours');
            if (fEl) fEl.textContent = res.formulaText;
            if (hEl) hEl.textContent = `${fmtNum(res.personalHours, 2)} giờ`;

            // Đồng bộ nhóm ngầm trong #log-group gốc
            const body = document.getElementById('modal-body');
            const ctrls = findLogModalControls(body);
            if (ctrls && ctrls.grpSel && ctrls.grpSel.value !== it.logGroup) {
                if (Array.from(ctrls.grpSel.options).some(o => o.value === it.logGroup)) {
                    ctrls.grpSel.value = it.logGroup;
                }
            }
        }

        function rerenderInlinePanel() {
            const panel = document.getElementById('qd-inline-panel');
            if (!panel) return;
            panel.innerHTML = buildInlineQdHTML(savedInlineDraft);
            qdRenderStagedFileInfo();
            qdRecalcInlinePreview();
        }

        function syncInlineQdVisibility(body, ctrls, forceShow) {
            if (!body || !ctrls || !ctrls.grpSel) return;
            const shouldShow = !!forceShow || CONVERT_GROUPS.has(ctrls.grpSel.value) || activeModalBucket === 'CONVERT';

            const prevMut = isModalMutating;
            isModalMutating = true;
            try {
                if (!shouldShow) {
                    isInlineQdActive = false;
                    setModalWideQd(false);
                    const existing = document.getElementById('qd-inline-panel');
                    if (existing) existing.remove();
                    restoreHiddenOriginalFields(body);
                    return;
                }

                isInlineQdActive = true;
                setModalWideQd(true);

                // Ẩn các trường nhập gốc trùng lặp nhưng GIỮ NGUYÊN ô Giảng viên, Ngày & Hạng mục (do bucket UI điều khiển)
                const shouldKeepEl = (el) => {
                    if (!el) return false;
                    if (el.id === 'qd-inline-panel' || el.id === 'qd-bucket-bar') return true;
                    if (ctrls.gvEl && el.contains(ctrls.gvEl)) return true;
                    if (ctrls.dateEl && el.contains(ctrls.dateEl)) return true;
                    if (ctrls.grpSel && el.contains(ctrls.grpSel)) return true;
                    return false;
                };

                Array.from(body.children).forEach(child => {
                    if (child.id === 'qd-inline-panel' || child.id === 'qd-bucket-bar') return;
                    if (child.classList && child.classList.contains('form-grid')) {
                        Array.from(child.children).forEach(cell => {
                            if (shouldKeepEl(cell)) {
                                if (cell.getAttribute('data-qd-hidden') === '1') {
                                    cell.style.display = cell.getAttribute('data-qd-prev-display') || '';
                                    cell.removeAttribute('data-qd-hidden');
                                    cell.removeAttribute('data-qd-prev-display');
                                }
                            } else if (cell.getAttribute('data-qd-hidden') !== '1') {
                                cell.setAttribute('data-qd-prev-display', cell.style.display || '');
                                cell.setAttribute('data-qd-hidden', '1');
                                cell.style.display = 'none';
                            }
                        });
                    } else if (!shouldKeepEl(child)) {
                        if (child.getAttribute('data-qd-hidden') !== '1') {
                            child.setAttribute('data-qd-prev-display', child.style.display || '');
                            child.setAttribute('data-qd-hidden', '1');
                            child.style.display = 'none';
                        }
                    }
                });

                // Chọn sẵn itemKey phù hợp nếu chưa có draft
                if (!savedInlineDraft) {
                    const initKey = pendingForceItemKey
                        || DEFAULT_ITEM_BY_LOG_GROUP[ctrls.grpSel.value]
                        || 'g1_cham';
                    pendingForceItemKey = null;
                    const it = getItemInfo(initKey);
                    savedInlineDraft = {
                        groupCode: it.groupCode,
                        itemKey: it.key,
                        qty1: it.defaultQty1,
                        qty2: it.defaultQty2 || 1,
                        qty3: it.defaultQty3 || 1,
                        manualRate: '',
                        className: '',
                        decisionNo: '',
                        proofLink: '',
                        notes: ''
                    };
                }

                let panel = document.getElementById('qd-inline-panel');
                if (!panel) {
                    panel = document.createElement('div');
                    panel.id = 'qd-inline-panel';
                    body.appendChild(panel);
                }
                panel.innerHTML = buildInlineQdHTML(savedInlineDraft);
                qdRenderStagedFileInfo();
                qdRecalcInlinePreview();
            } finally {
                isModalMutating = prevMut;
            }
        }

        function attachInlineQdToLogModal(editLogObj) {
            const body = document.getElementById('modal-body');
            if (!body) return;
            const ctrls = findLogModalControls(body);
            if (!ctrls || !ctrls.grpSel) return;

            ensureGroupOptionsAndLabels(ctrls.grpSel);

            if (!ctrls.grpSel.__qdBoundChange) {
                ctrls.grpSel.__qdBoundChange = true;
                ctrls.grpSel.addEventListener('change', () => {
                    if (isHydratingEdit || isModalMutating) return;
                    if (CONVERT_GROUPS.has(ctrls.grpSel.value) && activeModalBucket !== 'CONVERT') {
                        const targetKey = DEFAULT_ITEM_BY_LOG_GROUP[ctrls.grpSel.value] || 'g1_cham';
                        const it = getItemInfo(targetKey);
                        savedInlineDraft = {
                            ...(readInlineDraft() || {}),
                            groupCode: it.groupCode,
                            itemKey: it.key,
                            qty1: it.defaultQty1,
                            qty2: it.defaultQty2 || 1,
                            qty3: it.defaultQty3 || 1
                        };
                        syncInlineQdVisibility(body, ctrls, true);
                    } else if (!CONVERT_GROUPS.has(ctrls.grpSel.value)) {
                        syncInlineQdVisibility(body, ctrls, false);
                    }
                    applyModalBucketUI(body, ctrls);
                });
            }

            // Chế độ chỉnh sửa bản ghi quy đổi cũ (hỗ trợ cả v2 & v3/v4)
            if (editLogObj && editLogObj.qdCalc) {
                const q = editLogObj.qdCalc;
                const mappedKey = q.itemKey || LEGACY_KEY_MAP[q.ruleKey] || DEFAULT_ITEM_BY_LOG_GROUP[editLogObj.group] || 'g1_cham';
                const info = getItemInfo(mappedKey);
                activeEditLogId = editLogObj.id;
                activeModalBucket = 'CONVERT';
                stagedFile = editLogObj.proofFile ? { ...editLogObj.proofFile } : null;
                savedInlineDraft = {
                    groupCode: info.groupCode,
                    itemKey: info.key,
                    qty1: q.qty1 !== undefined ? q.qty1 : info.defaultQty1,
                    qty2: q.qty2 !== undefined ? q.qty2 : (info.defaultQty2 || 1),
                    qty3: q.qty3 !== undefined ? q.qty3 : (info.defaultQty3 || 1),
                    manualRate: q.isManualRate ? (q.rate || '') : '',
                    className: q.className || '',
                    decisionNo: q.decisionNo || '',
                    proofLink: editLogObj.proofLink || editLogObj.proofUrl || q.proofLink || '',
                    notes: q.notes || ''
                };

                isHydratingEdit = true;
                try {
                    if (ctrls.gvEl && editLogObj.gvId) ctrls.gvEl.value = editLogObj.gvId;
                    if (ctrls.dateEl && editLogObj.date) ctrls.dateEl.value = editLogObj.date;
                    if (Array.from(ctrls.grpSel.options).some(o => o.value === info.logGroup)) {
                        ctrls.grpSel.value = info.logGroup;
                    }
                } finally {
                    isHydratingEdit = false;
                }

                syncInlineQdVisibility(body, ctrls, true);
                applyModalBucketUI(body, ctrls);
                return;
            }

            // Mở thẳng đúng nhóm từ 4 ô POS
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

        function qdSaveEntry(keepOpenForNextClass) {
            const st = getState();
            const curU = getCurrentUser();
            if (!st || !curU) return;
            if (!Array.isArray(st.logs)) st.logs = [];

            const body = document.getElementById('modal-body');
            const ctrls = findLogModalControls(body);
            const draft = readInlineDraft();
            if (!draft) return;

            const item = getItemInfo(draft.itemKey);
            const mrVal = Number(draft.manualRate) || 0;
            if (item.manualRate && mrVal <= 0) {
                showToast('Vui lòng nhập định mức cho mục để trống trong PDF gốc!');
                const mrEl = document.getElementById('qd-manual-rate');
                if (mrEl) mrEl.focus();
                return;
            }

            const q1 = Number(draft.qty1) || 0;
            if (q1 <= 0) {
                showToast(`Vui lòng nhập ${item.qty1Label} lớn hơn 0!`);
                return;
            }
            const q2 = item.mode === 'bai_luot' ? Math.max(1, Number(draft.qty2) || 1) : 1;
            const q3 = item.mode === 'bai_luot' ? Math.max(1, Number(draft.qty3) || 1) : 1;
            const calc = calcItemResult(item, q1, q2, q3, mrVal);

            const dateVal = (ctrls && ctrls.dateEl && ctrls.dateEl.value)
                ? ctrls.dateEl.value
                : formatDateLocalISO(new Date());
            const gvId = (ctrls && ctrls.gvEl && isHeadScope(APP, curU) && ctrls.gvEl.value)
                ? ctrls.gvEl.value
                : curU.id;

            const className = (draft.className || '').trim();
            const decisionNo = (draft.decisionNo || '').trim();
            const proofLink = (draft.proofLink || '').trim();
            const notes = (draft.notes || '').trim();

            const titleParts = [item.label];
            if (className) titleParts.push(`Lớp ${className}`);
            if (notes) titleParts.push(notes);

            const proofParts = [];
            if (decisionNo) proofParts.push(decisionNo);
            if (proofLink) proofParts.push('Link Drive');
            if (stagedFile && stagedFile.name) proofParts.push(`Tệp: ${stagedFile.name}`);

            const record = {
                id: activeEditLogId || ('LOG_QD_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
                date: dateVal,
                gvId,
                group: item.logGroup,
                content: titleParts.join(' — '),
                qty: calc.personalHours,
                hours: calc.personalHours,
                unit: 'giờ',
                proof: proofParts.join(' • ') || 'Đã kê khai',
                proofUrl: proofLink,
                proofLink: proofLink,
                proofFile: stagedFile ? { ...stagedFile } : null,
                status: 'Đã duyệt',
                autoApproved: true,
                qdCalc: {
                    version: '2026.1',
                    itemKey: item.key,
                    groupCode: item.groupCode,
                    label: item.label,
                    rate: calc.rate,
                    unitText: item.unitText,
                    isManualRate: !!item.manualRate,
                    qty1: q1,
                    qty2: q2,
                    qty3: q3,
                    className,
                    decisionNo,
                    proofLink,
                    notes,
                    formulaDesc: calc.formulaText,
                    personalHours: calc.personalHours
                }
            };

            try {
                if (activeEditLogId) {
                    const idx = st.logs.findIndex(l => l && l.id === activeEditLogId);
                    if (idx >= 0) st.logs[idx] = { ...st.logs[idx], ...record };
                    else st.logs.unshift(record);
                } else {
                    st.logs.unshift(record);
                }
                saveState();
            } catch (err) {
                showToast('Không thể lưu (có thể bộ nhớ đầy do tệp nặng). Vui lòng gỡ tệp và dán Link Google Drive!');
                return;
            }

            if (typeof renderAll === 'function') renderAll();
            ensureButtonsAndPanelDOM();
            renderQdSummaryPanel();
            enhanceLogsTableRows();
            applyLogsViewFiltersAndSort();
            patchHeadNotifNoPersonalLogs();

            if (keepOpenForNextClass) {
                // Giữ nguyên QĐ, Link Drive & tệp đính kèm để nhập tiếp lớp khác cực nhanh
                activeEditLogId = null;
                savedInlineDraft = {
                    ...draft,
                    className: '',
                    notes: ''
                };
                rerenderInlinePanel();
                const clsEl = document.getElementById('qd-class-name');
                if (clsEl) clsEl.focus();
                showToast(`✅ Đã lưu ${fmtNum(calc.personalHours, 2)} giờ! Giữ nguyên QĐ/tệp để nhập tiếp lớp khác.`);
            } else {
                const wasEdit = !!activeEditLogId;
                closeModal();
                resetModalStateOnClose();
                showToast(wasEdit
                    ? `✅ Đã cập nhật bản ghi (${fmtNum(calc.personalHours, 2)} giờ chuẩn)!`
                    : `✅ Đã lưu & ghi nhận ngay ${fmtNum(calc.personalHours, 2)} giờ chuẩn!`);
            }
        }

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

        function openQuyDoiModal(itemKeyOrLegacy, editLogObj) {
            pendingModalBucket = 'CONVERT';
            if (editLogObj && editLogObj.qdCalc) {
                pendingEditLogObj = editLogObj;
            } else if (itemKeyOrLegacy) {
                const info = getItemInfo(itemKeyOrLegacy);
                pendingForceGroup = info.logGroup;
                pendingForceItemKey = info.key;
            } else {
                pendingForceGroup = 'Chấm thi';
                pendingForceItemKey = 'g1_cham';
            }
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }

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

        // ---------------------------------------------------------------------
        // 3.8. CÀI ĐẶT HOOK & OBSERVER AN TOÀN
        // ---------------------------------------------------------------------
        function installHooksAndObservers() {
            // Bọc openLogModal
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
                    setTimeout(() => attachInlineQdToLogModal(editObj), 18);
                    return res;
                };
                wrapped.__wrappedQd = true;
                window.openLogModal = wrapped;
            }

            // Bọc saveLog gốc: tự động chuyển sang "Đã duyệt" (Đã ghi nhận ngay)
            const origSaveLog = window.saveLog;
            if (typeof origSaveLog === 'function' && !origSaveLog.__wrappedQd) {
                const wrappedSave = function () {
                    const res = origSaveLog.apply(this, arguments);
                    autoApproveAllPersonalLogs(true);
                    ensureButtonsAndPanelDOM();
                    renderQdSummaryPanel();
                    enhanceLogsTableRows();
                    applyLogsViewFiltersAndSort();
                    patchHeadNotifNoPersonalLogs();
                    return res;
                };
                wrappedSave.__wrappedQd = true;
                window.saveLog = wrappedSave;
            }

            // Vô hiệu hóa duyệt tay đối với giờ tự nhập cá nhân
            ['toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
                if (typeof window[fnName] === 'function' && !window[fnName].__wrappedQd) {
                    const noOp = function () {
                        autoApproveAllPersonalLogs(true);
                        enhanceLogsTableRows();
                        patchHeadNotifNoPersonalLogs();
                        showToast('✅ Giờ tự nhập cá nhân được tự động ghi nhận, không cần Trưởng Khoa phê duyệt.');
                    };
                    noOp.__wrappedQd = true;
                    window[fnName] = noOp;
                }
            });

            // Bọc các hàm vẽ lại giao diện
            ['renderLogs', 'renderAll', 'switchTab', 'deleteLog', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(fnName => {
                const orig = window[fnName];
                if (typeof orig === 'function' && !orig.__wrappedQd) {
                    const wrapped = function () {
                        const res = orig.apply(this, arguments);
                        setTimeout(() => {
                            syncLogsPageBackground();
                            ensureButtonsAndPanelDOM();
                            renderQdSummaryPanel();
                            enhanceLogsTableRows();
                            applyLogsViewFiltersAndSort();
                            patchHeadNotifNoPersonalLogs();
                        }, 20);
                        return res;
                    };
                    wrapped.__wrappedQd = true;
                    window[fnName] = wrapped;
                }
            });

            if (typeof window.toggleHeadNotif === 'function' && !window.toggleHeadNotif.__wrappedQd) {
                const origNotif = window.toggleHeadNotif;
                const wrappedNotif = function () {
                    const res = origNotif.apply(this, arguments);
                    setTimeout(patchHeadNotifNoPersonalLogs, 15);
                    return res;
                };
                wrappedNotif.__wrappedQd = true;
                window.toggleHeadNotif = wrappedNotif;
            }

            // Theo dõi đóng modal để dọn sạch trạng thái bucket & chiều rộng
            const modalEl = document.getElementById('app-modal');
            if (modalEl && typeof MutationObserver !== 'undefined') {
                const obsModal = new MutationObserver(() => {
                    if (!modalEl.classList.contains('open')) {
                        if (isInlineQdActive || activeEditLogId || activeModalBucket
                            || document.getElementById('qd-bucket-bar')
                            || document.querySelector('#app-modal .qd-modal-wide')) {
                            resetModalStateOnClose();
                        }
                    }
                });
                obsModal.observe(modalEl, { attributes: true, attributeFilter: ['class'] });
            }

            // Theo dõi bảng nhật ký để luôn gắn nhãn "Đã ghi nhận", nút sửa & thẻ dọc mobile
            const logsBody = document.getElementById('logs-table-body');
            if (logsBody && typeof MutationObserver !== 'undefined') {
                const obsLogs = new MutationObserver(() => {
                    if (isMutatingLogs) return;
                    setTimeout(() => {
                        enhanceLogsTableRows();
                        applyLogsViewFiltersAndSort();
                        renderQdSummaryPanel();
                    }, 25);
                });
                obsLogs.observe(logsBody, { childList: true });
            }

            // Theo dõi Chuông thông báo
            const notifList = document.getElementById('head-notif-list');
            if (notifList && typeof MutationObserver !== 'undefined') {
                const obsNotif = new MutationObserver(() => {
                    if (!isPatchingBell) setTimeout(patchHeadNotifNoPersonalLogs, 20);
                });
                obsNotif.observe(notifList, { childList: true });
            }
        }

        // Đăng ký hàm lên window cho các nút HTML gọi trực tiếp
        Object.assign(window, {
            openQuyDoiModal,
            qdOpenQuickModal,
            qdPickDgtgType,
            qdToggleHistory,
            qdSetMainCategory,
            qdSetSearchQuery,
            qdSetSortMode,
            qdClearAllFilters,
            qdFilterByGroup,
            qdOpenRefTable,
            qdExportExcel,
            qdOnInlineGroupChange,
            qdOnInlineItemChange,
            qdSetQuickValue,
            qdRecalcInlinePreview,
            qdHandleFilePick,
            qdClearStagedFile,
            qdPreviewLogProof,
            qdSaveEntry,
            qdEditLog
        });

        installHooksAndObservers();
        autoApproveAllPersonalLogs(true);
        ensureButtonsAndPanelDOM();
        renderQdSummaryPanel();
        enhanceLogsTableRows();
        applyLogsViewFiltersAndSort();
        patchHeadNotifNoPersonalLogs();

        console.info(`[addon-quydoi.js] v${VERSION_TAG} FULL (QCCTNB 2026 — 4 ô POS & lọc lõi) đã kích hoạt thành công.`);
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initQuyDoiAddon, 35);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initQuyDoiAddon, 45);
            });
        }
    } catch (err) {
        console.error('[addon-quydoi.js] Lỗi khởi tạo:', err);
    }
})();