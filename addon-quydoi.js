/**
 * =========================================================================
 * GÓI MỞ RỘNG: GIỜ QUY ĐỔI QCCTNB 2026 & THIẾT KẾ LẠI TRANG TỰ NHẬP
 *              (addon-quydoi.js — v4.0 FULL)
 * Trường Chính trị tỉnh Gia Lai — Khoa Xây dựng Đảng (Năm công tác 2027)
 * =========================================================================
 * Căn cứ: "DANH MỤC GIỜ QUY ĐỔI (Theo Quy chế chi tiêu nội bộ năm 2026)"
 *         (tệp Quy định giờ quy đổi của TCT Gia Lai.pdf — đủ 11 nhóm nhiệm vụ)
 *
 * Nâng cấp v4.0 FULL:
 *   1. Giữ nguyên đầy đủ 11 nhóm nhiệm vụ / 38 dòng định mức QCCTNB 2026
 *      (Chấm thi HP/TN 0,2 = 5 bài/tiết; Thu hoạch NCTT 0,25 = 4 bài/tiết;
 *      CNL GVC 43,5 / GV 40,5; BQL lớp BD <4 tuần; HĐ/Ban TN, TS, KL...).
 *   2. TẮT TRIỆT ĐỂ chế độ duyệt giờ tự nhập cá nhân cho Trưởng Khoa:
 *      - Mọi bản ghi Tự nhập (11 mục Quy đổi, NCKH, NCTT, Dự giờ, Thao giảng)
 *        tự động chuyển & lưu trạng thái "Đã duyệt" (hiển thị "✓ Đã ghi nhận").
 *      - Vô hiệu hóa toggleLogStatus / quickApproveLog, ẩn nút duyệt trên bảng.
 *      - Ẩn toàn bộ dòng duyệt giờ tự nhập trên Chuông thông báo 🔔 (bảo toàn
 *        nguyên vẹn duyệt Lịch giảng và Yêu cầu Quên mật khẩu).
 *   3. Thiết kế lại toàn bộ trang TỰ NHẬP GIỜ CÁ NHÂN (đồng bộ Dashboard):
 *      - Phông nền kem ngà sang trọng, dải ghi chú tự động hóa gọn sắc nét.
 *      - Khung 4 thẻ Kê khai nhanh 1 chạm (Quy đổi QCCTNB, NCKH, NCTT, DG/TG)
 *        mở thẳng đúng mẫu nhập trong hộp thoại.
 *      - 5 thẻ KPI tổng hợp (bấm từng thẻ để lọc nhanh) + dải thu gọn 4 cụm
 *        QCCTNB 2026 + bảng tra nhanh PDF & Xuất Excel (.xls).
 *      - Thanh lọc hợp nhất: 5 tab nhóm có bộ đếm, ô tìm kiếm tức thì, bộ lọc
 *        GV (chỉ Trưởng Khoa/GV13 thấy), hạng mục chi tiết & sắp xếp.
 *      - Hiển thị bảng thoáng đẹp trên máy tính & tự chuyển dạng thẻ dọc dễ
 *        chạm trên điện thoại (không tràn ngang).
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '4.0';

 * Trường Chính trị tỉnh Gia Lai — Khoa Xây dựng Đảng (Năm công tác 2027)
 * =========================================================================
 * Căn cứ: "DANH MỤC GIỜ QUY ĐỔI (Theo Quy chế chi tiêu nội bộ năm 2026)"
 *         (tệp Quy định giờ quy đổi của TCT Gia Lai.pdf — đủ 11 nhóm nhiệm vụ)
 *
 * Bản v3.0 FULL (đầy đủ 100%, không rút gọn, không chứa dữ liệu cá nhân):
 *   1. Vá dứt điểm 2 lỗi cú pháp còn sót từ bản v2.2 (lỗi đóng ngoặc ternary
 *      trong buildInlineQdHTML và lỗi khai báo lặp `const status` trong qdSaveEntry).
 *   2. Tích hợp trọn vẹn 11 nhóm nhiệm vụ quy đổi (38 dòng công việc/chức danh)
 *      theo đúng Quy chế chi tiêu nội bộ năm 2026 của TCT Gia Lai:
 *        - Nhóm 1: Thi học phần (Coi 0,5; Chấm 0,2 = 5 bài/tiết; Ra đề Viết 1,5 /
 *                  Vấn đáp 0,3 / Trắc nghiệm 2; Làm đáp án đã tính; Duyệt đề 0,5)
 *        - Nhóm 2: Nghiên cứu thực tế (HD 1,5/buổi tối đa 2 GV; Chấm TH 0,25 = 4 bài/tiết)
 *        - Nhóm 3: Chủ nhiệm lớp (15% giờ chuẩn ngạch: GVC 43,5 | GV 40,5)
 *        - Nhóm 4: Ban QL lớp BD dưới 4 tuần (TB 5; PB 4; UV 3 tiết/người/lớp)
 *        - Nhóm 5: Hội đồng thi tốt nghiệp — 4 buổi (CT 3; PCT 2; UV 1; TK/TT 2)
 *        - Nhóm 6: Ban đề thi tốt nghiệp — 3 buổi (TB & UV để trống PDF tự nhập; TT 2)
 *        - Nhóm 7: Ban coi thi tốt nghiệp — 4 buổi (TB 2; PTB 1,5; CBCT/GS 0,5)
 *        - Nhóm 8: Ban chấm thi tốt nghiệp — 2 buổi (TB 2; PTB 1,5; TT 2; TK 2; Chấm 0,2)
 *        - Nhóm 9: Hướng dẫn, HĐ chấm khóa luận — 2 buổi (CT 3; PCT 2; HD 8; TT 2; TK 2; Chấm 2)
 *        - Nhóm 10: Hội đồng tuyển sinh (CT 2; PCT 1,5; UV 1; TK 1,5)
 *        - Nhóm 11: Hội đồng xét tốt nghiệp (CT 2; PCT 1,5; UV 1; TK 1,5)
 *   3. Ánh xạ chuẩn vào đúng 11 value `lg.group` sẵn có của index.html &
 *      addon-dashboard.js để tự động cộng dồn vào Tổng quan, Biểu mẫu A4 và
 *      Thống kê chi tiết 13 GV mà không cần sửa lõi index.html.
 *   4. Tự động nhận diện ngạch GVC (43,5) / GV (40,5) cho mục Chủ nhiệm lớp.
 *   5. Hỗ trợ đọc & chỉnh sửa tương thích ngược các bản ghi v2 (QĐ 988: a–e).
 *   6. Mọi đầu việc tự nhập được tự động ghi nhận ngay ("Đã duyệt" / "Đã ghi nhận").
 *   7. Bổ sung hộp thoại "📖 Bảng tra nhanh 11 nhóm (PDF)", khung KPI tổng hợp
 *      toàn bộ 11 nhóm và Xuất Excel (.xls) đầy đủ cột.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '3.0';

    // Mã 3 giảng viên kiêm giảng tách khỏi nhóm 13 GV cơ hữu Khoa XDĐ
    const ADJUNCT_IDS = new Set(['GV14', 'GV15', 'GV16']);

    // Giới hạn dung lượng tệp đính kèm trực tiếp vào Google Sheets
    const MAX_FILE_BYTES = 900 * 1024; // ~900 KB
    const IMG_MAX_WIDTH = 1400;
    const IMG_JPEG_QUALITY = 0.72;

    // 11 mã hạng mục quy đổi gốc trong index.html & addon-dashboard.js
    const CONVERT_OPTIONS = [
        { value: 'Ra đề thi', label: '1. Thi HP: Ra đề / Duyệt đề (QCCTNB 2026)' },
        { value: 'Coi/Giám sát thi', label: '1&7. Coi thi HP / Coi thi TN (0,5 tiết)' },
        { value: 'Chấm thi', label: '1. Thi HP: Chấm bài thi (0,2 — 5 bài/tiết)' },
        { value: 'Hướng dẫn NCTT', label: '2. NCTT: Hướng dẫn NCTT (1,5 tiết/buổi)' },
        { value: 'Chấm Thu hoạch', label: '2. NCTT: Chấm thu hoạch (0,25 — 4 bài/tiết)' },
        { value: 'Chủ nhiệm Lớp', label: '3&4. Chủ nhiệm lớp (15%) / BQL lớp BD <4 tuần' },
        { value: 'UVHĐ chấm TN', label: '5–8,10–11. HĐ/Ban thi TN, Tuyển sinh, Xét TN' },
        { value: 'Chấm thi TN', label: '8. Thi TN: Chấm bài thi TN (0,2 — 5 bài/tiết)' },
        { value: 'Hướng dẫn KL', label: '9. Khóa luận: Hướng dẫn KL (8 tiết/KL)' },
        { value: 'UVHĐ chấm KL', label: '9. Khóa luận: HĐ chấm KL (CT/PCT/TT/TK)' },
        { value: 'Chấm KLTN', label: '9. Khóa luận: Chấm khóa luận (2 tiết/quyển/lượt)' }
    ];

    const CONVERT_GROUPS = new Set(CONVERT_OPTIONS.map(o => o.value));
    const EXAM_GROUPS = new Set(['Chấm thi', 'Chấm Thu hoạch', 'Chấm thi TN', 'Chấm KLTN']);

    // =========================================================================
    // DANH MỤC 11 NHÓM GIỜ QUY ĐỔI CHUẨN QCCTNB 2026 (TRÍCH ĐÚNG TỪ PDF)
    // =========================================================================
    const QC_GROUPS = [
        {
            id: 'g1',
            stt: '1',
            name: '1. Thi học phần',
            shortName: '1. Thi học phần',
            note: 'Làm đáp án đã tính ở dòng ra đề; chấm 5 bài = 1 tiết.',
            items: [
                {
                    key: 'g1_coi',
                    title: 'Coi thi',
                    rate: 0.5,
                    unit: 'tiết/tiết coi thi/người',
                    mode: 'per_qty',
                    qtyLabel: 'Số tiết coi thi',
                    defaultQty: 4,
                    presets: [2, 3, 4, 6],
                    logGroup: 'Coi/Giám sát thi',
                    desc: '0,5 × số tiết coi thi.'
                },
                {
                    key: 'g1_cham',
                    title: 'Chấm bài thi',
                    rate: 0.2,
                    unit: 'tiết/bài/lượt',
                    mode: 'grading',
                    qtyLabel: 'Tổng số bài thi',
                    itemUnit: 'bài',
                    defaultQty: 40,
                    defaultGraders: 2,
                    defaultRounds: 2,
                    logGroup: 'Chấm thi',
                    desc: '0,2 × số bài × số lượt (5 bài = 1 tiết).'
                },
                {
                    key: 'g1_rade_viet',
                    title: 'Ra đề thi và đáp án (Thi viết)',
                    rate: 1.5,
                    unit: 'tiết/đề',
                    mode: 'per_qty',
                    qtyLabel: 'Số đề thi viết',
                    defaultQty: 2,
                    presets: [1, 2, 3, 4],
                    logGroup: 'Ra đề thi',
                    desc: 'Định mức 1,5 × số đề (làm đáp án đã tính ở dòng ra đề).'
                },
                {
                    key: 'g1_rade_vd',
                    title: 'Ra đề thi và đáp án (Vấn đáp)',
                    rate: 0.3,
                    unit: 'tiết/đề',
                    mode: 'per_qty',
                    qtyLabel: 'Số đề vấn đáp',
                    defaultQty: 10,
                    presets: [5, 10, 15, 20],
                    logGroup: 'Ra đề thi',
                    desc: 'Định mức 0,3 × số đề (làm đáp án đã tính ở dòng ra đề).'
                },
                {
                    key: 'g1_rade_tn',
                    title: 'Ra đề thi và đáp án (Trắc nghiệm)',
                    rate: 2.0,
                    unit: 'tiết/đề',
                    mode: 'per_qty',
                    qtyLabel: 'Số đề trắc nghiệm',
                    defaultQty: 1,
                    presets: [1, 2, 3, 4],
                    logGroup: 'Ra đề thi',
                    desc: 'Định mức 2,0 × số đề (làm đáp án đã tính ở dòng ra đề).'
                },
                {
                    key: 'g1_duyet',
                    title: 'Duyệt đề thi',
                    rate: 0.5,
                    unit: 'tiết/đề',
                    mode: 'per_qty',
                    qtyLabel: 'Số đề duyệt',
                    defaultQty: 2,
                    presets: [1, 2, 3, 4],
                    logGroup: 'Ra đề thi',
                    desc: '0,5 × số đề.'
                }
            ]
        },
        {
            id: 'g2',
            stt: '2',
            name: '2. Nghiên cứu thực tế',
            shortName: '2. Nghiên cứu thực tế',
            note: 'Hướng dẫn tối đa 2 GV/lớp/đợt; chấm bài thu hoạch 4 bài = 1 tiết.',
            items: [
                {
                    key: 'g2_hd',
                    title: 'Hướng dẫn nghiên cứu thực tế',
                    rate: 1.5,
                    unit: 'tiết/buổi',
                    mode: 'per_qty',
                    qtyLabel: 'Số buổi hướng dẫn',
                    defaultQty: 2,
                    presets: [1, 2, 4, 6],
                    maxCoCount: 2,
                    logGroup: 'Hướng dẫn NCTT',
                    desc: '1,5 × số buổi (tối đa 2 GV/lớp/đợt).'
                },
                {
                    key: 'g2_cham',
                    title: 'Chấm bài thu hoạch',
                    rate: 0.25,
                    unit: 'tiết/bài/lượt',
                    mode: 'grading',
                    qtyLabel: 'Tổng số bài thu hoạch',
                    itemUnit: 'bài',
                    defaultQty: 40,
                    defaultGraders: 2,
                    defaultRounds: 2,
                    logGroup: 'Chấm Thu hoạch',
                    desc: '0,25 × số bài × số lượt (4 bài = 1 tiết).'
                }
            ]
        },
        {
            id: 'g3',
            stt: '3',
            name: '3. Chủ nhiệm lớp',
            shortName: '3. Chủ nhiệm lớp',
            note: '15% số giờ chuẩn ngạch: GVC (290×15% = 43,5) | GV (270×15% = 40,5).',
            items: [
                {
                    key: 'g3_cnl_gvc',
                    title: 'Chủ nhiệm lớp — Giảng viên chính (GVC)',
                    rate: 43.5,
                    unit: 'tiết/lớp',
                    mode: 'per_qty',
                    qtyLabel: 'Số lớp chủ nhiệm',
                    defaultQty: 1,
                    presets: [0.5, 1, 2],
                    logGroup: 'Chủ nhiệm Lớp',
                    desc: 'GVC: 290 × 15% = 43,5 tiết/lớp.'
                },
                {
                    key: 'g3_cnl_gv',
                    title: 'Chủ nhiệm lớp — Giảng viên (GV)',
                    rate: 40.5,
                    unit: 'tiết/lớp',
                    mode: 'per_qty',
                    qtyLabel: 'Số lớp chủ nhiệm',
                    defaultQty: 1,
                    presets: [0.5, 1, 2],
                    logGroup: 'Chủ nhiệm Lớp',
                    desc: 'GV: 270 × 15% = 40,5 tiết/lớp.'
                }
            ]
        },
        {
            id: 'g4',
            stt: '4',
            name: '4. Ban quản lý lớp BD dưới 4 tuần',
            shortName: '4. BQL lớp BD <4 tuần',
            note: 'Định mức tính trên người/lớp; công thức cả ban: ĐM × số người × số lớp.',
            items: [
                {
                    key: 'g4_tb',
                    title: 'Trưởng ban',
                    rate: 5,
                    unit: 'tiết/người/lớp',
                    mode: 'per_class_team',
                    qtyLabel: 'Số lớp',
                    defaultQty: 1,
                    defaultTeam: 1,
                    presets: [1, 2, 3],
                    logGroup: 'Chủ nhiệm Lớp',
                    desc: '5 × số người × số lớp (cá nhân nhận 5 × số lớp).'
                },
                {
                    key: 'g4_pb',
                    title: 'Phó Ban',
                    rate: 4,
                    unit: 'tiết/người/lớp',
                    mode: 'per_class_team',
                    qtyLabel: 'Số lớp',
                    defaultQty: 1,
                    defaultTeam: 1,
                    presets: [1, 2, 3],
                    logGroup: 'Chủ nhiệm Lớp',
                    desc: '4 × số người × số lớp (cá nhân nhận 4 × số lớp).'
                },
                {
                    key: 'g4_uv',
                    title: 'Ủy viên',
                    rate: 3,
                    unit: 'tiết/người/lớp',
                    mode: 'per_class_team',
                    qtyLabel: 'Số lớp',
                    defaultQty: 1,
                    defaultTeam: 1,
                    presets: [1, 2, 3],
                    logGroup: 'Chủ nhiệm Lớp',
                    desc: '3 × số người × số lớp (cá nhân nhận 3 × số lớp).'
                }
            ]
        },
        {
            id: 'g5',
            stt: '5',
            name: '5. Hội đồng thi tốt nghiệp',
            shortName: '5. HĐ thi TN (4 buổi)',
            note: 'Ghi chú trong quy định: 4 buổi.',
            items: [
                { key: 'g5_ct', title: 'Chủ tịch', rate: 3, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 4, presets: [1, 2, 4], logGroup: 'UVHĐ chấm TN', desc: '3 × số buổi (thường 4 buổi).' },
                { key: 'g5_pct', title: 'Phó Chủ tịch', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 4, presets: [1, 2, 4], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi (thường 4 buổi).' },
                { key: 'g5_uv', title: 'Ủy viên', rate: 1, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 4, presets: [1, 2, 4], logGroup: 'UVHĐ chấm TN', desc: '1 × số buổi (thường 4 buổi).' },
                { key: 'g5_tk', title: 'Thư ký / Thanh tra', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 4, presets: [1, 2, 4], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi (thường 4 buổi).' }
            ]
        },
        {
            id: 'g6',
            stt: '6',
            name: '6. Ban đề thi tốt nghiệp',
            shortName: '6. Ban đề thi TN (3 buổi)',
            note: 'Ghi chú trong quy định: 3 buổi. Dòng Trưởng ban & Ủy viên để trống trong PDF.',
            items: [
                {
                    key: 'g6_tb',
                    title: 'Trưởng ban (Tự nhập ĐM)',
                    rate: 0,
                    manualRate: true,
                    unit: 'tiết/buổi',
                    mode: 'per_qty',
                    qtyLabel: 'Số buổi',
                    defaultQty: 3,
                    presets: [1, 2, 3],
                    logGroup: 'UVHĐ chấm TN',
                    desc: 'Ô định mức đang để trống trong tệp PDF QCCTNB 2026 — vui lòng tự nhập theo văn bản áp dụng.'
                },
                {
                    key: 'g6_uv',
                    title: 'Ủy viên (Tự nhập ĐM)',
                    rate: 0,
                    manualRate: true,
                    unit: 'tiết/buổi',
                    mode: 'per_qty',
                    qtyLabel: 'Số buổi',
                    defaultQty: 3,
                    presets: [1, 2, 3],
                    logGroup: 'UVHĐ chấm TN',
                    desc: 'Ô định mức đang để trống trong tệp PDF QCCTNB 2026 — vui lòng tự nhập theo văn bản áp dụng.'
                },
                {
                    key: 'g6_tt',
                    title: 'Thanh tra Ban đề thi tốt nghiệp',
                    rate: 2,
                    unit: 'tiết/buổi',
                    mode: 'per_qty',
                    qtyLabel: 'Số buổi',
                    defaultQty: 3,
                    presets: [1, 2, 3],
                    logGroup: 'UVHĐ chấm TN',
                    desc: '2 × số buổi (thường 3 buổi).'
                }
            ]
        },
        {
            id: 'g7',
            stt: '7',
            name: '7. Ban coi thi tốt nghiệp',
            shortName: '7. Ban coi thi TN (4 buổi)',
            note: 'Ghi chú trong quy định: 4 buổi.',
            items: [
                { key: 'g7_tb', title: 'Trưởng ban', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 4, presets: [1, 2, 4], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi (thường 4 buổi).' },
                { key: 'g7_ptb', title: 'Phó trưởng ban', rate: 1.5, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 4, presets: [1, 2, 4], logGroup: 'UVHĐ chấm TN', desc: '1,5 × số buổi (thường 4 buổi).' },
                { key: 'g7_cbct', title: 'Cán bộ coi thi, giám sát', rate: 0.5, unit: 'tiết/tiết coi thi/người', mode: 'per_qty', qtyLabel: 'Số tiết coi thi', defaultQty: 4, presets: [2, 3, 4, 6], logGroup: 'Coi/Giám sát thi', desc: '0,5 × số tiết coi thi.' }
            ]
        },
        {
            id: 'g8',
            stt: '8',
            name: '8. Ban chấm thi tốt nghiệp',
            shortName: '8. Ban chấm thi TN (2 buổi)',
            note: 'Ghi chú trong quy định: 2 buổi; chấm bài 0,2 tiết/bài/lượt (5 bài = 1 tiết).',
            items: [
                { key: 'g8_tb', title: 'Trưởng ban', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi (thường 2 buổi).' },
                { key: 'g8_ptb', title: 'Phó Trưởng ban', rate: 1.5, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1,5 × số buổi (thường 2 buổi).' },
                { key: 'g8_tt', title: 'Thanh tra chấm thi tốt nghiệp', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi (thường 2 buổi).' },
                { key: 'g8_tk', title: 'Thư ký ban chấm thi', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi (thường 2 buổi).' },
                {
                    key: 'g8_cham',
                    title: 'Chấm bài thi tốt nghiệp',
                    rate: 0.2,
                    unit: 'tiết/bài/lượt',
                    mode: 'grading',
                    qtyLabel: 'Tổng số bài thi TN',
                    itemUnit: 'bài',
                    defaultQty: 40,
                    defaultGraders: 2,
                    defaultRounds: 2,
                    logGroup: 'Chấm thi TN',
                    desc: '0,2 × số bài × số lượt (5 bài = 1 tiết).'
                }
            ]
        },
        {
            id: 'g9',
            stt: '9',
            name: '9. Hướng dẫn, HĐ chấm khóa luận',
            shortName: '9. Khóa luận TN (2 buổi)',
            note: 'Ghi chú trong quy định: 2 buổi; HD 8 tiết/KL; Chấm 2 tiết/quyển/lượt.',
            items: [
                { key: 'g9_ct', title: 'Chủ tịch', rate: 3, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm KL', desc: '3 × số buổi (thường 2 buổi).' },
                { key: 'g9_pct', title: 'Phó Chủ tịch', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm KL', desc: '2 × số buổi (thường 2 buổi).' },
                { key: 'g9_hd', title: 'Hướng dẫn khóa luận', rate: 8, unit: 'tiết/khóa luận', mode: 'per_qty', qtyLabel: 'Số khóa luận', defaultQty: 2, presets: [1, 2, 3, 4], logGroup: 'Hướng dẫn KL', desc: '8 × số khóa luận.' },
                { key: 'g9_tt', title: 'Thanh tra chấm khóa luận tốt nghiệp', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm KL', desc: '2 × số buổi (thường 2 buổi).' },
                { key: 'g9_tk', title: 'Thư ký Hội đồng chấm khóa luận', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 2, presets: [1, 2, 3], logGroup: 'UVHĐ chấm KL', desc: '2 × số buổi (thường 2 buổi).' },
                {
                    key: 'g9_cham',
                    title: 'Chấm khóa luận',
                    rate: 2,
                    unit: 'tiết/quyển/lượt',
                    mode: 'grading',
                    qtyLabel: 'Tổng số quyển khóa luận',
                    itemUnit: 'quyển',
                    defaultQty: 2,
                    defaultGraders: 1,
                    defaultRounds: 1,
                    logGroup: 'Chấm KLTN',
                    desc: '2 × số quyển × số lượt.'
                }
            ]
        },
        {
            id: 'g10',
            stt: '10',
            name: '10. Hội đồng tuyển sinh',
            shortName: '10. HĐ tuyển sinh',
            note: 'Định mức × số buổi.',
            items: [
                { key: 'g10_ct', title: 'Chủ tịch', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi.' },
                { key: 'g10_pct', title: 'Phó Chủ tịch', rate: 1.5, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1,5 × số buổi.' },
                { key: 'g10_uv', title: 'Ủy viên', rate: 1, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1 × số buổi.' },
                { key: 'g10_tk', title: 'Thư ký', rate: 1.5, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1,5 × số buổi.' }
            ]
        },
        {
            id: 'g11',
            stt: '11',
            name: '11. Hội đồng xét tốt nghiệp',
            shortName: '11. HĐ xét tốt nghiệp',
            note: 'Định mức × số buổi.',
            items: [
                { key: 'g11_ct', title: 'Chủ tịch', rate: 2, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '2 × số buổi.' },
                { key: 'g11_pct', title: 'Phó Chủ tịch', rate: 1.5, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1,5 × số buổi.' },
                { key: 'g11_uv', title: 'Ủy viên', rate: 1, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1 × số buổi.' },
                { key: 'g11_tk', title: 'Thư ký', rate: 1.5, unit: 'tiết/buổi', mode: 'per_qty', qtyLabel: 'Số buổi', defaultQty: 1, presets: [1, 2, 3], logGroup: 'UVHĐ chấm TN', desc: '1,5 × số buổi.' }
            ]
        }
    ];

    // Ánh xạ nhanh itemKey -> { group, item }
    const ITEM_LOOKUP = {};
    QC_GROUPS.forEach(g => {
        g.items.forEach(it => {
            ITEM_LOOKUP[it.key] = { group: g, item: it };
        });
    });

    // Ánh xạ ngược từ dữ liệu v2 cũ (a–e) để hiển thị & sửa không mất dữ liệu
    const LEGACY_KEY_MAP = {
        a: 'g1_cham',
        b: 'g1_cham',
        c: 'g1_cham',
        d: 'g1_cham',
        dd: 'g2_cham',
        e: 'g9_cham'
    };

    // Mặc định khi người dùng chọn trực tiếp từng mục trong dropdown gốc #log-group
    const DEFAULT_ITEM_BY_LOG_GROUP = {
        'Ra đề thi': 'g1_rade_viet',
        'Coi/Giám sát thi': 'g1_coi',
        'Chấm thi': 'g1_cham',
        'Hướng dẫn NCTT': 'g2_hd',
        'Chấm Thu hoạch': 'g2_cham',
        'Chủ nhiệm Lớp': 'g3_cnl_gvc',
        'UVHĐ chấm TN': 'g5_ct',
        'Chấm thi TN': 'g8_cham',
        'Hướng dẫn KL': 'g9_hd',
        'UVHĐ chấm KL': 'g9_ct',
        'Chấm KLTN': 'g9_cham'
    };

    // Biến trạng thái nội bộ
    let isInitialized = false;
    let initAttempts = 0;
    let activeGroupId = 'g1';
    let activeItemKey = 'g1_cham';
    let activeEditLogId = null;
    let isEnhancingLogs = false;
    let isModalMutating = false;
    let stagedFile = null; // { name, type, size, dataUrl }
    let detectedSchema = null;
    let logsObserverTimer = null;
    let modalCheckTimer = null;
    let isInlineQdActive = false;
    let isHydratingEdit = false;
    let pendingEditLogObj = null;
    let pendingForceItemKey = null;
    let savedInlineDraft = null;
    let origModalTitleText = '';
    let origSaveBtnText = '';

    // Trạng thái bộ lọc & giao diện mới trang Tự nhập (v4.0)
    let activeMainCategory = 'ALL'; // 'ALL' | 'CONVERT' | 'NCKH' | 'NCTT' | 'DGTG'
    let searchQuery = '';
    let sortMode = 'date_desc';     // 'date_desc' | 'date_asc' | 'qty_desc'
    let showQdBreakdown = true;
    let pendingForceGroup = null;
    let isAutoApproving = false;
    let isPatchingBell = false;
    let isFilteringRows = false;
    let searchDebounce = null;

    // =========================================================================
    // 1. NẠP CSS CHO TRANG TỰ NHẬP MỚI, BẢNG TÍNH QCCTNB 2026 & TRA CỨU PDF
    // =========================================================================
    function injectQdStyles() {
        let style = document.getElementById('addon-quydoi-css');
        if (!style) {
            style = document.createElement('style');
            style.id = 'addon-quydoi-css';
            document.head.appendChild(style);
        }
        style.textContent = `
            /* Nền kem ngà đồng bộ Dashboard khi mở trang TỰ NHẬP */
            #shell-scroll.logs-cream-bg {
                background: #FAF6EE !important;
            }
            #tab-logs.active {
                background: #FAF6EE;
            }
            #tab-logs .section-head {
                margin-bottom: 12px;
                align-items: center;
            }
            #tab-logs .section-title {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 8px;
                font-size: 21px;
                color: #1E1B18;
                letter-spacing: 0.2px;
            }
            .qd-auto-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 3px 9px;
                border-radius: 999px;
                background: #ECFDF5;
                border: 1px solid #6EE7B7;
                color: #047857;
                font-size: 10.5px;
                font-weight: 800;
                letter-spacing: 0.2px;
                text-transform: uppercase;
            }
            #tab-logs .section-sub {
                color: #6B6258;
                margin-top: 3px;
            }
            #tab-logs .qd-head-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 7px;
            }

            /* Dải thông báo tự động hóa (tắt chế độ chờ Trưởng Khoa duyệt) */
            .qd-info-banner {
                display: flex;
                align-items: flex-start;
                gap: 10px;
                padding: 10px 14px;
                margin-bottom: 14px;
                border-radius: 12px;
                background: linear-gradient(135deg, #ECFDF5 0%, #F0FDF4 100%);
                border: 1px solid #A7F3D0;
                border-left: 4px solid #059669;
                color: #065F46;
                font-size: 12.2px;
                line-height: 1.48;
                box-shadow: 0 2px 8px rgba(5, 150, 105, 0.06);
            }
            .qd-info-banner-ico {
                width: 26px;
                height: 26px;
                border-radius: 8px;
                background: #D1FAE5;
                color: #047857;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                margin-top: 1px;
            }

            /* -------------------------------------------------
               KHU VỰC 1: 4 THẺ KÊ KHAI NHANH 1 CHẠM
               ------------------------------------------------- */
            .qd-quick-hub {
                margin-bottom: 14px;
            }
            .qd-quick-label {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                font-size: 11px;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.45px;
                color: #6B6258;
                margin-bottom: 7px;
            }
            .qd-quick-grid {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 11px;
            }
            .qd-quick-card {
                position: relative;
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 11px 13px;
                border-radius: 13px;
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-left: 4px solid var(--qc-color, #8B1A1A);
                text-align: left;
                cursor: pointer;
                min-width: 0;
                box-shadow: 0 2px 10px rgba(80, 55, 25, 0.045);
                transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
            }
            .qd-quick-card:hover {
                transform: translateY(-2px);
                border-color: var(--qc-color, #8B1A1A);
                box-shadow: 0 8px 18px rgba(80, 55, 25, 0.1);
            }
            .qd-quick-ico {
                width: 38px;
                height: 38px;
                border-radius: 11px;
                background: var(--qc-bg, #FEF2F2);
                color: var(--qc-color, #8B1A1A);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .qd-quick-info {
                flex: 1;
                min-width: 0;
            }
            .qd-quick-title {
                font-size: 12.8px;
                font-weight: 800;
                color: #0F172A;
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .qd-quick-sub {
                font-size: 11px;
                color: #64748B;
                margin-top: 2px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .qd-quick-plus {
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: var(--qc-bg, #FEF2F2);
                color: var(--qc-color, #8B1A1A);
                font-size: 15px;
                font-weight: 900;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }

            /* -------------------------------------------------
               KHU VỰC 2: 5 THẺ KPI TỔNG HỢP + 4 CỤM QCCTNB 2026
               ------------------------------------------------- */
            .qd-summary-panel {
                margin-bottom: 14px;
            }
            .qd-kpi-cards {
                display: grid;
                grid-template-columns: repeat(5, minmax(0, 1fr));
                gap: 11px;
                margin-bottom: 10px;
            }
            .qd-kpi-card {
                position: relative;
                overflow: hidden;
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-top: 3.5px solid var(--kp-color, #8B1A1A);
                border-radius: 13px;
                padding: 12px 13px 11px;
                cursor: pointer;
                min-width: 0;
                box-shadow: 0 2px 10px rgba(80, 55, 25, 0.05);
                transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
            }
            .qd-kpi-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 7px 16px rgba(80, 55, 25, 0.09);
            }
            .qd-kpi-card.is-active {
                background: #FFFDF7;
                border-color: var(--kp-color, #8B1A1A);
                box-shadow: 0 0 0 2px var(--kp-ring, rgba(139, 26, 26, 0.22)), 0 6px 14px rgba(80, 55, 25, 0.08);
            }
            .qd-kpi-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                margin-bottom: 5px;
            }
            .qd-kpi-lbl {
                font-size: 10.2px;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                color: #475569;
                line-height: 1.25;
            }
            .qd-kpi-dot {
                width: 9px;
                height: 9px;
                border-radius: 50%;
                background: var(--kp-color, #8B1A1A);
                flex-shrink: 0;
            }
            .qd-kpi-val {
                font-size: 22px;
                font-weight: 800;
                color: var(--kp-color, #0F172A);
                line-height: 1.15;
                font-variant-numeric: tabular-nums;
                white-space: nowrap;
            }
            .qd-kpi-sub {
                font-size: 10.8px;
                color: #64748B;
                margin-top: 3px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            /* Dải thu gọn 4 cụm chi tiết QCCTNB 2026 */
            .qd-breakdown-card {
                background: #FFFFFF;
                border: 1px solid #ECE5D8;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 2px 8px rgba(80, 55, 25, 0.04);
            }
            .qd-breakdown-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 13px;
                background: #FAF6EE;
                border-bottom: 1px solid #EDE5D7;
                font-size: 12px;
            }
            .qd-breakdown-title {
                font-weight: 800;
                color: #1E293B;
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            .qd-breakdown-toggle {
                border: 1px solid #DFD4BE;
                background: #FFFFFF;
                color: #8B1A1A;
                border-radius: 999px;
                padding: 2.5px 9px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
            }
            .qd-breakdown-body {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                border-bottom: 1px solid #F1ECE2;
            }
            .qd-cluster-cell {
                padding: 9px 12px;
                border-right: 1px solid #F1ECE2;
                cursor: pointer;
                transition: background 0.14s ease;
                min-width: 0;
            }
            .qd-cluster-cell:last-child { border-right: none; }
            .qd-cluster-cell:hover { background: #FEF2F2; }
            .qd-cluster-cell.is-active {
                background: #FEF3C7;
                box-shadow: inset 0 -3px 0 #8B1A1A;
            }
            .qd-cluster-lbl {
                font-size: 10.5px;
                font-weight: 700;
                color: #475569;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .qd-cluster-val {
                font-size: 16px;
                font-weight: 800;
                color: #0F172A;
                margin-top: 2px;
                font-variant-numeric: tabular-nums;
            }
            .qd-cluster-sub {
                font-size: 10.3px;
                color: #64748B;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .qd-rate-strip {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px 12px;
                padding: 6.5px 13px;
                background: #FFFBEB;
                font-size: 11px;
                color: #78350F;
            }
            .qd-rate-chips {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
            }
            .qd-rate-chip {
                display: inline-block;
                padding: 1.5px 7px;
                border-radius: 6px;
                background: rgba(255, 255, 255, 0.8);
                border: 1px solid #FDE68A;
                font-size: 10.5px;
                font-weight: 700;
                color: #92400E;
            }

            /* -------------------------------------------------
               KHU VỰC 3: BẢNG NHẬT KÝ & THANH LỌC HỢP NHẤT
               ------------------------------------------------- */
            #tab-logs .qd-table-panel {
                border: 1px solid #ECE5D8;
                border-radius: 14px;
                box-shadow: 0 3px 14px rgba(80, 55, 25, 0.055);
                overflow: hidden;
                background: #FFFFFF;
            }
            .qd-filter-bar {
                padding: 11px 14px;
                background: #FFFFFF;
                border-bottom: 1px solid #ECE5D8;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            .qd-tab-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .qd-seg-tabs {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
            }
            .qd-seg-tab {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 6px 11px;
                border-radius: 999px;
                border: 1px solid #E2D9C8;
                background: #FAF6EE;
                color: #475569;
                font-size: 11.8px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                transition: all 0.14s ease;
            }
            .qd-seg-tab:hover {
                border-color: #8B1A1A;
                color: #8B1A1A;
            }
            .qd-seg-tab.active {
                background: #8B1A1A;
                border-color: #8B1A1A;
                color: #FFFFFF;
                box-shadow: 0 2px 7px rgba(139, 26, 26, 0.25);
            }
            .qd-tab-cnt {
                display: inline-block;
                padding: 0.5px 6px;
                border-radius: 999px;
                font-size: 10.2px;
                font-weight: 800;
                background: rgba(15, 23, 42, 0.08);
                color: inherit;
            }
            .qd-seg-tab.active .qd-tab-cnt {
                background: rgba(255, 255, 255, 0.22);
                color: #FFFFFF;
            }
            .qd-row-stat {
                font-size: 11.5px;
                font-weight: 700;
                color: #64748B;
                white-space: nowrap;
            }
            .qd-ctrl-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 7px;
            }
            .qd-search-wrap {
                position: relative;
                flex: 1 1 210px;
                min-width: 175px;
            }
            .qd-search-ico {
                position: absolute;
                left: 10px;
                top: 50%;
                transform: translateY(-50%);
                color: #94A3B8;
                font-size: 13px;
                pointer-events: none;
            }
            #qd-search-input {
                padding: 6.5px 10px 6.5px 30px;
                font-size: 12.5px;
                border-radius: 8px;
                border-color: #CBD5E1;
                background: #F8FAFC;
            }
            #qd-search-input:focus {
                background: #FFFFFF;
                border-color: #8B1A1A;
            }
            #qd-filter-bar #log-filter-gv,
            #qd-filter-bar #log-filter-group,
            #qd-sort-select {
                width: auto !important;
                max-width: 220px;
                padding: 6.5px 10px;
                font-size: 12.2px;
                border-radius: 8px;
                border-color: #CBD5E1;
                background: #FFFFFF;
            }

            /* Bảng dữ liệu khoa học */
            #tab-logs .qd-table-panel .data-table th {
                background: #F4EFE6;
                color: #1E293B;
                font-size: 11px;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                border-bottom: 1.5px solid #DFD4BE;
                padding: 10px 10px;
            }
            #tab-logs .qd-table-panel .data-table tbody tr {
                transition: background 0.12s ease;
            }
            #tab-logs .qd-table-panel .data-table tbody tr:hover {
                background: #FCF9F2;
            }
            #tab-logs .qd-table-panel .data-table td {
                padding: 10px 10px;
                border-bottom: 1px solid #F1ECE2;
                vertical-align: top;
                font-size: 12.4px;
            }
            .qd-cat-badge {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2.5px 8px;
                border-radius: 999px;
                font-size: 10.8px;
                font-weight: 800;
                line-height: 1.3;
                white-space: nowrap;
            }
            .qd-status-recorded {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                padding: 2.5px 8px;
                border-radius: 999px;
                font-size: 10.8px;
                font-weight: 800;
                background: #ECFDF5;
                color: #047857;
                border: 1px solid #A7F3D0;
                white-space: nowrap;
            }
            .qd-qty-pill {
                display: inline-block;
                padding: 2px 8px;
                border-radius: 7px;
                background: #F1F5F9;
                color: #0F172A;
                font-size: 12.2px;
                font-weight: 800;
                font-variant-numeric: tabular-nums;
                white-space: nowrap;
            }
            .qd-empty-filter-td {
                text-align: center !important;
                padding: 26px 14px !important;
                color: #64748B;
                background: #FCFBF7;
            }

            /* -------------------------------------------------
               HỘP THOẠI NHÚNG QCCTNB 2026 & XEM TRƯỚC TỆP
               ------------------------------------------------- */
            .modal-box.qd-modal-wide {
                max-width: 820px !important;
                width: min(820px, 100%);
            }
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
                margin-bottom: 9px;
                padding-bottom: 6px;
                border-bottom: 1px dashed #CBD5E1;
            }
            .qd-inline-title {
                font-size: 12.5px;
                font-weight: 800;
                color: var(--red, #8B1A1A);
            }
            .qd-pick-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 9px;
                margin-bottom: 8px;
            }
            .qd-reg-box {
                padding: 7px 10px;
                margin-bottom: 10px;
                border-radius: 7px;
                background: #EFF6FF;
                border: 1px solid #BFDBFE;
                color: #1E3A8A;
                font-size: 11.5px;
                line-height: 1.4;
            }
            .qd-reg-box.is-warn {
                background: #FFFBEB;
                border-color: #FCD34D;
                color: #92400E;
            }
            .qd-form-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 9px;
                margin-bottom: 10px;
            }
            .qd-calc-grid {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 8px;
                margin-bottom: 8px;
            }
            .qd-calc-grid.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .qd-calc-grid.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
            .qd-preset-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px;
                margin-top: 4px;
            }
            .qd-preset-btn {
                padding: 2px 7px;
                font-size: 11px;
                font-weight: 700;
                border-radius: 999px;
                border: 1px solid #CBD5E1;
                background: #FFFFFF;
                color: #334155;
            }
            .qd-preset-btn:hover {
                border-color: var(--red, #8B1A1A);
                color: var(--red, #8B1A1A);
            }
            .qd-warn-inline {
                display: none;
                padding: 7px 10px;
                margin-bottom: 8px;
                border-radius: 7px;
                background: #FEF2F2;
                border: 1px solid #FECACA;
                color: #991B1B;
                font-size: 11.5px;
                font-weight: 700;
            }
            .qd-warn-inline.show { display: block; }
            .qd-result-card {
                background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
                color: #FFFFFF;
                border-radius: 10px;
                border-left: 4px solid #D4AF37;
                padding: 11px 14px;
                margin-bottom: 10px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
            }
            .qd-result-main {
                font-size: 22px;
                font-weight: 800;
                color: #FDE68A;
                line-height: 1.2;
            }
            .qd-result-formula {
                font-size: 11.5px;
                color: #CBD5E1;
                margin-top: 2px;
            }
            .qd-result-side {
                text-align: right;
                font-size: 11.5px;
                color: #E2E8F0;
                line-height: 1.5;
            }
            .qd-evidence-box {
                background: #F8FAFC;
                border: 1px dashed #94A3B8;
                border-radius: 9px;
                padding: 10px 11px;
                margin-bottom: 10px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .qd-evidence-title {
                font-size: 12px;
                font-weight: 800;
                color: var(--navy, #0F172A);
            }
            .qd-upload-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 9px;
                align-items: start;
            }
            .qd-file-drop {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .qd-file-chip {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
                padding: 5px 8px;
                background: #ECFDF5;
                border: 1px solid #6EE7B7;
                color: #065F46;
                border-radius: 7px;
                font-size: 11.5px;
                font-weight: 600;
            }
            .qd-auto-note {
                background: #ECFDF5;
                border: 1px solid #A7F3D0;
                border-radius: 8px;
                padding: 7px 10px;
                font-size: 11.5px;
                color: #065F46;
            }
            .qd-save-next-btn {
                margin-top: 7px;
                width: 100%;
            }
            .qd-row-meta {
                margin-top: 5px;
                padding: 5px 8px;
                background: #FAF6EE;
                border-left: 2.5px solid var(--red, #8B1A1A);
                border-radius: 5px;
                font-size: 11px;
                color: #475569;
                line-height: 1.42;
                text-align: left;
            }
            .qd-row-meta code {
                background: #EFE7D8;
                padding: 1px 5px;
                border-radius: 4px;
                font-size: 10.5px;
                color: #0F172A;
            }
            .qd-proof-chip {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                margin: 2px 3px 0 0;
                padding: 2px 7px;
                border-radius: 999px;
                font-size: 10.8px;
                font-weight: 700;
                text-decoration: none;
                border: 1px solid #93C5FD;
                background: #EFF6FF;
                color: #1D4ED8;
            }
            .qd-proof-chip.is-file {
                border-color: #6EE7B7;
                background: #ECFDF5;
                color: #047857;
                cursor: pointer;
            }

            /* Lớp phủ xem trước tệp & bảng tra cứu 11 nhóm PDF */
            .qd-preview-overlay {
                display: none;
                position: fixed;
                inset: 0;
                z-index: 10050;
                background: rgba(15, 23, 42, 0.78);
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .qd-preview-overlay.open { display: flex; }
            .qd-preview-box {
                width: min(960px, 100%);
                max-height: 92vh;
                background: #FFFFFF;
                border-radius: 12px;
                border-top: 3px solid #D4AF37;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
            }
            .qd-preview-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 10px 14px;
                background: #0F172A;
                color: #FFFFFF;
            }
            .qd-preview-body {
                padding: 12px;
                overflow: auto;
                max-height: calc(92vh - 56px);
                background: #F1F5F9;
                display: flex;
                align-items: flex-start;
                justify-content: center;
                min-height: 220px;
            }
            .qd-preview-body img {
                max-width: 100%;
                max-height: 78vh;
                object-fit: contain;
                border-radius: 6px;
                background: #FFFFFF;
            }
            .qd-preview-body iframe {
                width: 100%;
                height: 76vh;
                border: none;
                border-radius: 6px;
                background: #FFFFFF;
            }
            .qd-ref-table-wrap {
                width: 100%;
                overflow-x: auto;
                background: #FFFFFF;
                border-radius: 8px;
                border: 1px solid #CBD5E1;
            }
            .qd-ref-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
            }
            .qd-ref-table th {
                background: #8B1A1A;
                color: #FFFFFF;
                padding: 8px 9px;
                border: 1px solid #7F1D1D;
                text-align: left;
                white-space: nowrap;
            }
            .qd-ref-table td {
                padding: 6.5px 9px;
                border: 1px solid #E2E8F0;
                vertical-align: middle;
                color: #1E293B;
            }
            .qd-ref-table tr.is-grp td {
                background: #FEF2F2;
                font-weight: 800;
                color: #8B1A1A;
            }
            .qd-ref-table tr.is-missing td { background: #FFFBEB; }

            /* -------------------------------------------------
               RESPONSIVE: TABLET & THẺ DỌC GỌN ĐẸP TRÊN ĐIỆN THOẠI
               ------------------------------------------------- */
            @media (max-width: 1080px) {
                .qd-quick-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .qd-kpi-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                .qd-breakdown-body { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .qd-cluster-cell:nth-child(2n) { border-right: none; }
                .qd-cluster-cell { border-bottom: 1px solid #F1ECE2; }
            }

            @media (max-width: 768px) {
                #tab-logs .section-title { font-size: 18.5px; }
                #tab-logs .qd-head-toolbar {
                    width: 100%;
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 6px;
                }
                #tab-logs .qd-head-toolbar .btn-primary {
                    grid-column: 1 / -1;
                    order: -1;
                    padding: 9px 12px;
                }
                .qd-quick-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 8px;
                }
                .qd-quick-card {
                    padding: 9px 10px;
                    gap: 8px;
                }
                .qd-quick-ico { width: 32px; height: 32px; border-radius: 9px; }
                .qd-quick-title { font-size: 11.5px; }
                .qd-quick-sub { font-size: 10px; }
                .qd-quick-plus { display: none; }

                .qd-kpi-cards {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 8px;
                }
                .qd-kpi-card { padding: 10px 11px; }
                .qd-kpi-card:last-child { grid-column: 1 / -1; }
                .qd-kpi-val { font-size: 19px; }

                .qd-breakdown-body { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .qd-seg-tabs {
                    flex-wrap: nowrap;
                    overflow-x: auto;
                    -webkit-overflow-scrolling: touch;
                    padding-bottom: 2px;
                    width: 100%;
                }
                .qd-ctrl-row {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 6px;
                }
                .qd-search-wrap { grid-column: 1 / -1; min-width: 0; }
                #qd-filter-bar #log-filter-gv,
                #qd-filter-bar #log-filter-group,
                #qd-sort-select {
                    width: 100% !important;
                    max-width: none;
                    font-size: 12px;
                }

                /* Tự biến từng dòng bảng thành 1 thẻ dọc gọn đẹp, không cuộn ngang */
                #tab-logs .qd-table-panel {
                    background: transparent;
                    border: none;
                    box-shadow: none;
                }
                #tab-logs .qd-filter-bar {
                    border: 1px solid #ECE5D8;
                    border-radius: 13px;
                    margin-bottom: 10px;
                    box-shadow: 0 2px 10px rgba(80, 55, 25, 0.05);
                }
                #tab-logs .qd-table-panel .table-wrap {
                    overflow-x: visible;
                }
                #tab-logs .qd-table-panel table.data-table,
                #tab-logs .qd-table-panel table.data-table tbody {
                    display: block;
                    width: 100%;
                }
                #tab-logs .qd-table-panel table.data-table thead {
                    display: none;
                }
                #tab-logs .qd-table-panel table.data-table tbody tr {
                    display: block;
                    background: #FFFFFF;
                    border: 1px solid #E5DCCB;
                    border-left: 4px solid var(--row-accent, #8B1A1A);
                    border-radius: 12px;
                    padding: 9px 12px;
                    margin: 0 0 9px;
                    box-shadow: 0 2px 8px rgba(80, 55, 25, 0.055);
                }
                #tab-logs .qd-table-panel table.data-table tbody tr td {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 10px;
                    padding: 5px 0;
                    border-bottom: 1px dashed #F1ECE2;
                    text-align: right;
                    white-space: normal !important;
                }
                #tab-logs .qd-table-panel table.data-table tbody tr td:last-child {
                    border-bottom: none;
                    padding-top: 7px;
                    align-items: center;
                }
                #tab-logs .qd-table-panel table.data-table tbody tr td::before {
                    content: attr(data-label);
                    font-size: 10px;
                    font-weight: 800;
                    text-transform: uppercase;
                    letter-spacing: 0.25px;
                    color: #64748B;
                    text-align: left;
                    flex-shrink: 0;
                    max-width: 36%;
                    margin-top: 1px;
                }
                #tab-logs .qd-table-panel table.data-table tbody tr td[data-label="Nội dung chi tiết"] {
                    flex-direction: column;
                    align-items: stretch;
                    text-align: left;
                    gap: 4px;
                }
                #tab-logs .qd-table-panel table.data-table tbody tr td[colspan] {
                    display: block;
                    text-align: center;
                    border-bottom: none;
                }
                #tab-logs .qd-table-panel table.data-table tbody tr td[colspan]::before {
                    display: none;
                }

                .qd-pick-grid,
                .qd-form-grid,
                .qd-upload-grid {
                    grid-template-columns: 1fr;
                }
                .qd-calc-grid,
                .qd-calc-grid.cols-3 {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .qd-result-side { text-align: left; }
            }
        `;
    }

    // =========================================================================
    // 2. HÀM TIỆN ÍCH CHUNG & CÔNG THỨC QUY ĐỔI CHUẨN QCCTNB 2026
    // =========================================================================
    function getGroupById(gid) {
        return QC_GROUPS.find(g => g.id === gid) || QC_GROUPS[0];
    }

    function getItemInfo(itemKey) {
        if (itemKey && ITEM_LOOKUP[itemKey]) return ITEM_LOOKUP[itemKey];
        if (itemKey && LEGACY_KEY_MAP[itemKey]) return ITEM_LOOKUP[LEGACY_KEY_MAP[itemKey]];
        return ITEM_LOOKUP.g1_cham;
    }

    function fmtNumVN(val, maxDec) {
        const n = Number(val);
        if (!isFinite(n)) return '0';
        const d = maxDec !== undefined ? maxDec : 2;
        const rounded = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
        return rounded.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    function sanitizeHttpUrl(raw) {
        const s = String(raw || '').trim();
        if (!s) return '';
        if (/^https?:\/\/\S+/i.test(s)) return s;
        if (/^www\.\S+/i.test(s)) return 'https://' + s;
        return '';
    }

    function formatBytes(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
        return (n / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function computeConversion(params) {
        const { group, item } = getItemInfo(params && params.itemKey);
        const qty = Math.max(0, Number(params && params.qty) || 0);
        const gradersCount = Math.max(1, Math.round(Number(params && params.gradersCount) || item.defaultGraders || item.defaultTeam || 1));
        const rounds = Math.max(1, Math.round(Number(params && params.rounds) || item.defaultRounds || 1));

        let rate = item.manualRate
            ? Math.max(0, Number(params && params.customRate) || 0)
            : Number(item.rate);
        if (!isFinite(rate) || rate < 0) rate = 0;

        let personalHours = 0;
        let totalTeamHours = 0;
        let formulaText = '';
        let sideLine1 = '';
        let sideLine2 = '';
        let warningMsg = '';

        if (item.mode === 'grading') {
            const perPersonItems = (qty / gradersCount) * rounds;
            personalHours = perPersonItems * rate;
            totalTeamHours = personalHours * gradersCount;
            formulaText = `(${fmtNumVN(qty, 1)} ÷ ${fmtNumVN(gradersCount, 0)} × ${fmtNumVN(rounds, 0)}) × ${fmtNumVN(rate, 2)}`;
            sideLine1 = `Khối lượng/người: <strong>${fmtNumVN(perPersonItems, 1)} lượt ${escLite(item.itemUnit || 'bài')}</strong>`;
            sideLine2 = `Tổng cả tổ (${gradersCount} người): <strong>${fmtNumVN(totalTeamHours, 2)} tiết</strong>`;
        } else if (item.mode === 'per_class_team') {
            personalHours = qty * rate;
            totalTeamHours = qty * gradersCount * rate;
            formulaText = `${fmtNumVN(qty, 2)} lớp × ${fmtNumVN(rate, 2)}`;
            sideLine1 = `Cá nhân nhận: <strong>${fmtNumVN(personalHours, 2)} tiết</strong>`;
            sideLine2 = `Tổng cả nhóm (${gradersCount} người × ${fmtNumVN(qty, 2)} lớp): <strong>${fmtNumVN(totalTeamHours, 2)} tiết</strong>`;
        } else {
            personalHours = qty * rate;
            totalTeamHours = personalHours;
            formulaText = `${fmtNumVN(qty, 2)} × ${fmtNumVN(rate, 2)}`;
            sideLine1 = `Đơn vị tính: <strong>${escLite(item.unit)}</strong>`;
            if (item.maxCoCount) {
                sideLine2 = `Số GV cùng đợt: <strong>${gradersCount} GV</strong> (tối đa ${item.maxCoCount} GV/lớp/đợt)`;
                if (gradersCount > item.maxCoCount) {
                    warningMsg = `⚠️ Theo QCCTNB 2026, mục Hướng dẫn NCTT chỉ tính tối đa ${item.maxCoCount} GV/lớp/đợt.`;
                }
            } else {
                sideLine2 = `Nhóm: <strong>${escLite(group.shortName)}</strong>`;
            }
        }

        if (item.manualRate && rate <= 0) {
            warningMsg = '⚠️ Mục này để trống định mức trong tệp PDF QCCTNB 2026. Vui lòng tự nhập định mức (> 0) trước khi lưu.';
        }

        personalHours = Math.round(personalHours * 100) / 100;
        totalTeamHours = Math.round(totalTeamHours * 100) / 100;

        return {
            group,
            item,
            qty,
            gradersCount,
            rounds,
            rate,
            personalHours,
            totalTeamHours,
            formulaText,
            sideLine1,
            sideLine2,
            warningMsg
        };
    }

    function escLite(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function detectSchema(st) {
        if (detectedSchema) return detectedSchema;
        const s = {
            detailKey: 'detail',
            hoursKey: 'qty',
            docNoKey: 'docNo',
            proofUrlKey: 'proofUrl',
            proofNameKey: 'proofFileName',
            proofDataKey: 'proofFileData'
        };
        const logs = (st && Array.isArray(st.logs)) ? st.logs : [];
        const sample = logs.find(l => l && !l.qdCalc) || logs[0];
        if (sample && typeof sample === 'object') {
            if ('content' in sample && !('detail' in sample)) s.detailKey = 'content';
            else if ('note' in sample && !('detail' in sample)) s.detailKey = 'note';

            if ('hours' in sample && !('qty' in sample)) s.hoursKey = 'hours';
            else if ('amount' in sample && !('qty' in sample)) s.hoursKey = 'amount';
            else if ('value' in sample && !('qty' in sample)) s.hoursKey = 'value';

            if ('decisionNo' in sample && !('docNo' in sample)) s.docNoKey = 'decisionNo';
            else if ('proofRef' in sample && !('docNo' in sample)) s.docNoKey = 'proofRef';

            if ('proofLink' in sample && !('proofUrl' in sample)) s.proofUrlKey = 'proofLink';
            else if ('link' in sample && !('proofUrl' in sample)) s.proofUrlKey = 'link';

            if ('fileName' in sample && !('proofFileName' in sample)) s.proofNameKey = 'fileName';
            if ('fileData' in sample && !('proofFileData' in sample)) s.proofDataKey = 'fileData';
        }
        detectedSchema = s;
        return s;
    }

    // =========================================================================
    // 3. KHỞI TẠO & KẾT NỐI AN TOÀN VỚI window.KHOA_APP
    // =========================================================================
    function initQuyDoiAddon() {
        if (isInitialized) return;
        const APP = window.KHOA_APP;
        if (!APP || typeof APP.getState !== 'function' || !APP.getState()) {
            initAttempts++;
            if (initAttempts <= 45) {
                setTimeout(initQuyDoiAddon, 180);
            } else {
                console.warn('[addon-quydoi.js v3.0] Chưa thấy dữ liệu KHOA_APP sau thời gian chờ.');
            }
            return;
        }
        isInitialized = true;

        const {
            getState, saveState, closeModal, showToast, esc,
            formatDateLocalISO, getCurrentUser, isAdminOrTechSupport, renderAll
        } = APP;

        const schema = detectSchema(getState());
        injectQdStyles();

        function isCoreLecturer(l) {
            return !!(l && !ADJUNCT_IDS.has(l.id) && !/kiêm giảng/i.test(String(l.role || '')));
        }

        function getCoreLecturers() {
            const st = getState();
            return (st && Array.isArray(st.lecturers)) ? st.lecturers.filter(isCoreLecturer) : [];
        }

        function canSelectAnyLecturer() {
            const u = getCurrentUser();
            return !!(u && (isAdminOrTechSupport(u) || u.isHead || u.isTech || u.id === 'GV01' || u.id === 'GV13'));
        }

        function isLecturerGVC(gvId) {
            const st = getState();
            const gv = (st && Array.isArray(st.lecturers)) ? st.lecturers.find(l => l.id === gvId) : getCurrentUser();
            if (!gv) return false;
            return /\bGVC\b/i.test(String(gv.rank || '')) || /\bGVC\b/i.test(String(gv.name || ''));
        }

        function getLogHours(lg) {
            if (!lg) return 0;
            if (lg.qdCalc && isFinite(Number(lg.qdCalc.personalHours))) {
                return Number(lg.qdCalc.personalHours);
            }
            return Number(lg[schema.hoursKey]) || Number(lg.qty) || Number(lg.hours) || 0;
        }

        function getNcttDays(lg) {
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

        function getCategoryBucket(grp) {
            const g = String(grp || '').trim();
            if (CONVERT_GROUPS.has(g)) return 'CONVERT';
            if (g === 'NCKH') return 'NCKH';
            if (g === 'NCTT') return 'NCTT';
            if (g === 'Dự giờ' || g === 'Thao giảng') return 'DGTG';
            return 'OTHER';
        }

        function getCategoryBadgeMeta(grp) {
            const g = String(grp || '').trim();
            if (g === 'NCKH') return { bg: '#DBEAFE', fg: '#1D4ED8', border: '#2563EB' };
            if (g === 'NCTT') return { bg: '#D1FAE5', fg: '#047857', border: '#059669' };
            if (g === 'Dự giờ' || g === 'Thao giảng') return { bg: '#EDE9FE', fg: '#6D28D9', border: '#7C3AED' };
            if (EXAM_GROUPS.has(g)) return { bg: '#FEF3C7', fg: '#B45309', border: '#D97706' };
            if (CONVERT_GROUPS.has(g)) return { bg: '#FEE2E2', fg: '#991B1B', border: '#8B1A1A' };
            return { bg: '#F1F5F9', fg: '#334155', border: '#64748B' };
        }

        function getQuickIconSVG(name) {
            const base = 'viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
            switch (name) {
                case 'calc':
                    return `<svg ${base}><rect x="4" y="2" width="16" height="20" rx="2"></rect><line x1="8" y1="6" x2="16" y2="6"></line><line x1="8" y1="10" x2="8" y2="10.01"></line><line x1="12" y1="10" x2="12" y2="10.01"></line><line x1="16" y1="10" x2="16" y2="10.01"></line><line x1="8" y1="14" x2="8" y2="14.01"></line><line x1="12" y1="14" x2="12" y2="14.01"></line><line x1="16" y1="14" x2="16" y2="18"></line><line x1="8" y1="18" x2="12" y2="18"></line></svg>`;
                case 'nckh':
                    return `<svg ${base}><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path></svg>`;
                case 'nctt':
                    return `<svg ${base}><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>`;
                case 'dgtg':
                    return `<svg ${base}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>`;
                case 'check':
                    return `<svg ${base}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
                default:
                    return `<svg ${base}><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>`;
            }
        }

        /**
         * Tắt hoàn toàn chế độ chờ Trưởng Khoa duyệt cho TẤT CẢ giờ tự nhập cá nhân
         * (11 mục quy đổi, NCKH, NCTT, Dự giờ, Thao giảng)
         */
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
                try {
                    saveState();
                } catch (err) {
                    console.warn('[addon-quydoi.js v4.0] Không lưu được trạng thái tự ghi nhận:', err);
                } finally {
                    isAutoApproving = false;
                }
            }
            return changed;
        }

        /**
         * Ẩn các dòng phê duyệt giờ tự nhập trên Chuông thông báo 🔔 của Trưởng Khoa
         * (giữ nguyên hoàn toàn duyệt Lịch giảng, cảnh báo trùng & Yêu cầu Quên mật khẩu)
         */
        function patchHeadNotifNoLogApproval() {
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
                    const inner = item.innerHTML || '';
                    const txt = item.textContent || '';
                    if (isPersonalLogText(oc) || isPersonalLogText(inner) || isPersonalLogText(txt)) {
                        item.style.display = 'none';
                    }
                });

                listEl.querySelectorAll('.notif-group-hdr').forEach(hdr => {
                    if (hdr.closest('.auth-reset-notif-node')) return;
                    if (isPersonalLogText(hdr.textContent || '')) {
                        hdr.style.display = 'none';
                    }
                });

                let baseVisible = 0;
                let resetVisible = 0;
                listEl.querySelectorAll('.notif-item').forEach(item => {
                    if (item.style.display === 'none') return;
                    if (item.closest('.auth-reset-notif-node')) resetVisible++;
                    else baseVisible++;
                });

                const total = baseVisible + resetVisible;
                badge.setAttribute('data-base-cnt', String(baseVisible));
                badge.textContent = total > 99 ? '99+' : String(total);
                badge.classList.toggle('show', total > 0);

                const emptyNode = listEl.querySelector('.notif-empty');
                if (total === 0) {
                    if (!emptyNode) {
                        const div = document.createElement('div');
                        div.className = 'notif-empty';
                        div.textContent = 'Không có thông báo mới. Giờ tự nhập cá nhân đã được tự động ghi nhận.';
                        listEl.appendChild(div);
                    }
                } else if (emptyNode) {
                    emptyNode.remove();
                }
            } finally {
                isPatchingBell = false;
            }
        }

        /**
         * Cập nhật nhãn dễ hiểu cho 11 hạng mục quy đổi gốc trong ô <select>
         * (GIỮ NGUYÊN value để tương thích 100% với index.html & addon-dashboard.js)
         */
        function ensureGroupOptionsAndLabels(sel) {
            if (!sel) return;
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
        }

        // =====================================================================
        // 4. DỰNG GIAO DIỆN MỚI TRANG TỰ NHẬP (4 THẺ NHANH, 5 KPI, LỌC & TÌM)
        // =====================================================================
        function syncLogsPageBackground() {
            const logsTab = document.getElementById('tab-logs');
            const scrollWrap = document.getElementById('shell-scroll');
            if (logsTab && scrollWrap) {
                scrollWrap.classList.toggle('logs-cream-bg', logsTab.classList.contains('active'));
            }
        }

        function ensureButtonsAndPanelDOM() {
            const logsTab = document.getElementById('tab-logs');
            if (!logsTab) return;
            const logsPanel = logsTab.querySelector('.panel');
            if (!logsPanel) return;
            logsPanel.classList.add('qd-table-panel');

            syncLogsPageBackground();

            // 1. Nâng cấp tiêu đề & thanh nút gọn bên phải
            const secHead = logsTab.querySelector('.section-head');
            if (secHead) {
                const titleEl = secHead.querySelector('.section-title');
                if (titleEl && !titleEl.getAttribute('data-qd-v4-title')) {
                    titleEl.innerHTML = `TỰ NHẬP GIỜ CÁ NHÂN <span class="qd-auto-pill">✓ Tự động ghi nhận</span>`;
                    titleEl.setAttribute('data-qd-v4-title', '1');
                }
                const subEl = secHead.querySelector('.section-sub');
                if (subEl) {
                    subEl.textContent = 'Kê khai 11 nhóm giờ quy đổi (QCCTNB 2026), NCKH, NCTT & Dự giờ – Thao giảng • Không cần chờ Trưởng Khoa duyệt';
                }
                const headToolbar = secHead.querySelector('.toolbar');
                if (headToolbar) {
                    headToolbar.classList.add('qd-head-toolbar');
                    if (!document.getElementById('btn-qd-head-ref')) {
                        const btnRef = document.createElement('button');
                        btnRef.type = 'button';
                        btnRef.id = 'btn-qd-head-ref';
                        btnRef.className = 'btn btn-blue';
                        btnRef.textContent = '📖 Bảng ĐM PDF';
                        btnRef.onclick = qdOpenRefTable;
                        headToolbar.insertBefore(btnRef, headToolbar.firstChild);
                    }
                    if (!document.getElementById('btn-qd-head-xls')) {
                        const btnXls = document.createElement('button');
                        btnXls.type = 'button';
                        btnXls.id = 'btn-qd-head-xls';
                        btnXls.className = 'btn btn-green';
                        btnXls.textContent = '⬇ Xuất Excel';
                        btnXls.onclick = qdExportExcel;
                        const refBtn = document.getElementById('btn-qd-head-ref');
                        if (refBtn && refBtn.nextSibling) {
                            headToolbar.insertBefore(btnXls, refBtn.nextSibling);
                        } else {
                            headToolbar.insertBefore(btnXls, headToolbar.firstChild);
                        }
                    }
                }
            }

            // 2. Nâng cấp dải lưu ý gốc thành banner xanh ngọc (tắt chế độ chờ duyệt)
            const origInfo = Array.from(logsTab.children).find(el =>
                el.tagName === 'DIV' && el !== secHead && /giờ giảng trực tiếp trên lớp/i.test(el.textContent || '')
            );
            if (origInfo && !origInfo.getAttribute('data-qd-v4-banner')) {
                origInfo.className = 'qd-info-banner';
                origInfo.removeAttribute('style');
                origInfo.setAttribute('data-qd-v4-banner', '1');
                origInfo.innerHTML = `
                    <span class="qd-info-banner-ico">${getQuickIconSVG('check')}</span>
                    <div>
                        <strong>Chế độ tự động ghi nhận đang bật:</strong> Mọi đầu việc tự nhập (11 nhóm quy đổi QCCTNB 2026, NCKH, NCTT, Dự giờ, Thao giảng) được <strong>cộng thẳng vào Tổng quan &amp; Biểu mẫu A4 ngay khi lưu</strong> — đã tắt bước chờ Trưởng Khoa phê duyệt. <em>Riêng giờ đứng lớp trên lớp tự đồng bộ từ Lịch giảng đã duyệt (không cần tự nhập).</em>
                    </div>
                `;
            }

            // 3. Khung 4 thẻ Kê khai nhanh 1 chạm
            if (!document.getElementById('qd-quick-hub')) {
                const hub = document.createElement('div');
                hub.id = 'qd-quick-hub';
                hub.className = 'qd-quick-hub';
                hub.innerHTML = `
                    <div class="qd-quick-label">
                        <span>⚡ Kê khai nhanh 1 chạm</span>
                        <span style="font-weight:600; text-transform:none; letter-spacing:0; color:#64748B;">Chạm để mở đúng biểu mẫu nhập liệu</span>
                    </div>
                    <div class="qd-quick-grid">
                        <button type="button" class="qd-quick-card" style="--qc-color:#8B1A1A; --qc-bg:#FEF2F2;" onclick="qdOpenQuickModal('Chấm thi', 'g1_cham')">
                            <span class="qd-quick-ico">${getQuickIconSVG('calc')}</span>
                            <div class="qd-quick-info">
                                <div class="qd-quick-title">Quy đổi QCCTNB 2026</div>
                                <div class="qd-quick-sub">11 nhóm: Chấm/Coi/Ra đề, CNL, TN, KL</div>
                            </div>
                            <span class="qd-quick-plus">+</span>
                        </button>
                        <button type="button" class="qd-quick-card" style="--qc-color:#1D4ED8; --qc-bg:#EFF6FF;" onclick="qdOpenQuickModal('NCKH', null)">
                            <span class="qd-quick-ico">${getQuickIconSVG('nckh')}</span>
                            <div class="qd-quick-info">
                                <div class="qd-quick-title">Nghiên cứu khoa học</div>
                                <div class="qd-quick-sub">Tự chia giờ theo mã QĐ 988</div>
                            </div>
                            <span class="qd-quick-plus">+</span>
                        </button>
                        <button type="button" class="qd-quick-card" style="--qc-color:#047857; --qc-bg:#ECFDF5;" onclick="qdOpenQuickModal('NCTT', null)">
                            <span class="qd-quick-ico">${getQuickIconSVG('nctt')}</span>
                            <div class="qd-quick-info">
                                <div class="qd-quick-title">Nghiên cứu thực tế</div>
                                <div class="qd-quick-sub">Tự đếm ngày &amp; báo trùng lịch</div>
                            </div>
                            <span class="qd-quick-plus">+</span>
                        </button>
                        <button type="button" class="qd-quick-card" style="--qc-color:#6D28D9; --qc-bg:#F5F3FF;" onclick="qdOpenQuickModal('Dự giờ', null)">
                            <span class="qd-quick-ico">${getQuickIconSVG('dgtg')}</span>
                            <div class="qd-quick-info">
                                <div class="qd-quick-title">Dự giờ &amp; Thao giảng</div>
                                <div class="qd-quick-sub">Ghi nhận số lần thực hiện</div>
                            </div>
                            <span class="qd-quick-plus">+</span>
                        </button>
                    </div>
                `;
                logsTab.insertBefore(hub, logsPanel);
            }

            // 4. Khung KPI tổng hợp 5 ô + 4 cụm QCCTNB 2026 (nằm riêng để không mất focus ô tìm kiếm)
            if (!document.getElementById('qd-summary-panel')) {
                const box = document.createElement('div');
                box.id = 'qd-summary-panel';
                box.className = 'qd-summary-panel';
                logsTab.insertBefore(box, logsPanel);
            }

            // 5. Thanh tab phân nhóm, tìm kiếm tức thì & lọc hợp nhất đặt đầu bảng
            let filterBar = document.getElementById('qd-filter-bar');
            if (!filterBar) {
                filterBar = document.createElement('div');
                filterBar.id = 'qd-filter-bar';
                filterBar.className = 'qd-filter-bar';
                filterBar.innerHTML = `
                    <div class="qd-tab-row">
                        <div class="qd-seg-tabs" id="qd-seg-tabs">
                            <button type="button" class="qd-seg-tab active" data-cat="ALL" onclick="qdSetMainCategory('ALL')">Tất cả <span class="qd-tab-cnt" id="qd-cnt-ALL">0</span></button>
                            <button type="button" class="qd-seg-tab" data-cat="CONVERT" onclick="qdSetMainCategory('CONVERT')">Quy đổi (11 nhóm) <span class="qd-tab-cnt" id="qd-cnt-CONVERT">0</span></button>
                            <button type="button" class="qd-seg-tab" data-cat="NCKH" onclick="qdSetMainCategory('NCKH')">NCKH <span class="qd-tab-cnt" id="qd-cnt-NCKH">0</span></button>
                            <button type="button" class="qd-seg-tab" data-cat="NCTT" onclick="qdSetMainCategory('NCTT')">NCTT <span class="qd-tab-cnt" id="qd-cnt-NCTT">0</span></button>
                            <button type="button" class="qd-seg-tab" data-cat="DGTG" onclick="qdSetMainCategory('DGTG')">Dự giờ &amp; TG <span class="qd-tab-cnt" id="qd-cnt-DGTG">0</span></button>
                        </div>
                        <span class="qd-row-stat" id="qd-visible-stat">Hiển thị 0 bản ghi</span>
                    </div>
                    <div class="qd-ctrl-row" id="qd-ctrl-row">
                        <div class="qd-search-wrap">
                            <span class="qd-search-ico">🔍</span>
                            <input type="search" class="input" id="qd-search-input" placeholder="Tìm nhanh tên lớp, nội dung, số QĐ, tên giảng viên..." oninput="qdOnSearchInput(this.value)">
                        </div>
                        <select class="select" id="qd-sort-select" title="Sắp xếp danh sách" onchange="qdOnSortChange(this.value)">
                            <option value="date_desc">Mới nhất trước</option>
                            <option value="date_asc">Cũ nhất trước</option>
                            <option value="qty_desc">Số lượng cao → thấp</option>
                        </select>
                        <button type="button" class="btn btn-sm" id="btn-qd-clear-filters" style="display:none;" onclick="qdClearAllFilters()">✕ Xóa lọc</button>
                    </div>
                `;
                logsPanel.insertBefore(filterBar, logsPanel.firstChild);
            }

            // Chuyển an toàn 2 thẻ lọc gốc (#log-filter-gv, #log-filter-group) vào thanh lọc hợp nhất
            const ctrlRow = document.getElementById('qd-ctrl-row');
            const sortEl = document.getElementById('qd-sort-select');
            const gvFilter = document.getElementById('log-filter-gv');
            const grpFilter = document.getElementById('log-filter-group');

            if (grpFilter) {
                ensureGroupOptionsAndLabels(grpFilter);
                if (ctrlRow && sortEl && !grpFilter.closest('#qd-ctrl-row')) {
                    ctrlRow.insertBefore(grpFilter, sortEl);
                }
            }
            if (gvFilter) {
                if (ctrlRow && grpFilter && !gvFilter.closest('#qd-ctrl-row')) {
                    ctrlRow.insertBefore(gvFilter, grpFilter);
                }
                // Giảng viên thường chỉ xem bản ghi cá nhân nên ẩn bớt ô chọn GV cho gọn
                gvFilter.style.display = canSelectAnyLecturer() ? '' : 'none';
            }

            // Gắn sự kiện đồng bộ tab khi người dùng đổi dropdown chi tiết
            if (grpFilter && !grpFilter.__qdSyncBound) {
                grpFilter.__qdSyncBound = true;
                grpFilter.addEventListener('change', () => {
                    const v = grpFilter.value || 'ALL';
                    if (v === 'ALL') {
                        if (activeMainCategory !== 'CONVERT' && activeMainCategory !== 'DGTG') {
                            activeMainCategory = 'ALL';
                        }
                    } else {
                        activeMainCategory = getCategoryBucket(v);
                    }
                    syncFilterTabUI();
                });
            }
        }

        function syncFilterTabUI() {
            document.querySelectorAll('#qd-seg-tabs .qd-seg-tab').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-cat') === activeMainCategory);
            });
            const clearBtn = document.getElementById('btn-qd-clear-filters');
            const grpEl = document.getElementById('log-filter-group');
            const hasFilter = activeMainCategory !== 'ALL'
                || Boolean(searchQuery.trim())
                || (grpEl && grpEl.value !== 'ALL')
                || sortMode !== 'date_desc';
            if (clearBtn) clearBtn.style.display = hasFilter ? 'inline-flex' : 'none';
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
            const scopedLogs = (st.logs || []).filter(lg => {
                if (!lg || !coreIds.has(lg.gvId)) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            let hThiHp = 0, cThiHp = 0;
            let hNcttQd = 0, cNcttQd = 0;
            let hCnl = 0, cCnl = 0;
            let hTnKl = 0, cTnKl = 0;
            let hNckh = 0, cNckh = 0;
            let dNctt = 0, cNctt = 0;
            let cDg = 0, cTg = 0;
            let cConvertAll = 0;

            scopedLogs.forEach(lg => {
                const grp = String(lg.group || '').trim();
                if (CONVERT_GROUPS.has(grp)) {
                    const hrs = getLogHours(lg);
                    cConvertAll++;
                    if (grp === 'Ra đề thi' || grp === 'Coi/Giám sát thi' || grp === 'Chấm thi') {
                        hThiHp += hrs; cThiHp++;
                    } else if (grp === 'Hướng dẫn NCTT' || grp === 'Chấm Thu hoạch') {
                        hNcttQd += hrs; cNcttQd++;
                    } else if (grp === 'Chủ nhiệm Lớp') {
                        hCnl += hrs; cCnl++;
                    } else {
                        hTnKl += hrs; cTnKl++;
                    }
                } else if (grp === 'NCKH') {
                    hNckh += getLogHours(lg); cNckh++;
                } else if (grp === 'NCTT') {
                    dNctt += getNcttDays(lg); cNctt++;
                } else if (grp === 'Dự giờ') {
                    cDg++;
                } else if (grp === 'Thao giảng') {
                    cTg++;
                }
            });

            const totalConvert = hThiHp + hNcttQd + hCnl + hTnKl;
            const cDgtg = cDg + cTg;
            const scopeText = scopeGv === 'ALL'
                ? 'Toàn Khoa (13 GV cơ hữu)'
                : ((getCoreLecturers().find(l => l.id === scopeGv) || u).name || '');

            // Cập nhật số đếm trên 5 tab lọc
            const setCnt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
            setCnt('qd-cnt-ALL', scopedLogs.length);
            setCnt('qd-cnt-CONVERT', cConvertAll);
            setCnt('qd-cnt-NCKH', cNckh);
            setCnt('qd-cnt-NCTT', cNctt);
            setCnt('qd-cnt-DGTG', cDgtg);
            syncFilterTabUI();

            const isThiActive = ['Ra đề thi', 'Coi/Giám sát thi', 'Chấm thi'].includes(curGrp);
            const isNcttQdActive = ['Hướng dẫn NCTT', 'Chấm Thu hoạch'].includes(curGrp);
            const isCnlActive = curGrp === 'Chủ nhiệm Lớp';
            const isTnKlActive = ['UVHĐ chấm TN', 'Chấm thi TN', 'Hướng dẫn KL', 'UVHĐ chấm KL', 'Chấm KLTN'].includes(curGrp);

            box.innerHTML = `
                <div class="qd-kpi-cards">
                    <div class="qd-kpi-card ${activeMainCategory === 'CONVERT' ? 'is-active' : ''}" style="--kp-color:#8B1A1A; --kp-ring:rgba(139,26,26,0.22);" onclick="qdSetMainCategory('CONVERT')">
                        <div class="qd-kpi-top">
                            <span class="qd-kpi-lbl">Giờ quy đổi (11 nhóm)</span>
                            <span class="qd-kpi-dot"></span>
                        </div>
                        <div class="qd-kpi-val">${fmtNumVN(totalConvert, 2)}h</div>
                        <div class="qd-kpi-sub">${cConvertAll} bản ghi QCCTNB 2026</div>
                    </div>
                    <div class="qd-kpi-card ${activeMainCategory === 'NCKH' ? 'is-active' : ''}" style="--kp-color:#1D4ED8; --kp-ring:rgba(29,78,216,0.2);" onclick="qdSetMainCategory('NCKH')">
                        <div class="qd-kpi-top">
                            <span class="qd-kpi-lbl">Nghiên cứu khoa học</span>
                            <span class="qd-kpi-dot"></span>
                        </div>
                        <div class="qd-kpi-val">${fmtNumVN(hNckh, 1)}h</div>
                        <div class="qd-kpi-sub">${cNckh} đề tài / bài viết</div>
                    </div>
                    <div class="qd-kpi-card ${activeMainCategory === 'NCTT' ? 'is-active' : ''}" style="--kp-color:#047857; --kp-ring:rgba(4,120,87,0.2);" onclick="qdSetMainCategory('NCTT')">
                        <div class="qd-kpi-top">
                            <span class="qd-kpi-lbl">Nghiên cứu thực tế</span>
                            <span class="qd-kpi-dot"></span>
                        </div>
                        <div class="qd-kpi-val">${fmtNumVN(dNctt, 0)} ngày</div>
                        <div class="qd-kpi-sub">${cNctt} đợt thực tế cơ sở</div>
                    </div>
                    <div class="qd-kpi-card ${activeMainCategory === 'DGTG' ? 'is-active' : ''}" style="--kp-color:#6D28D9; --kp-ring:rgba(109,40,217,0.2);" onclick="qdSetMainCategory('DGTG')">
                        <div class="qd-kpi-top">
                            <span class="qd-kpi-lbl">Dự giờ &amp; Thao giảng</span>
                            <span class="qd-kpi-dot"></span>
                        </div>
                        <div class="qd-kpi-val">${cDgtg} lần</div>
                        <div class="qd-kpi-sub">Dự giờ: ${cDg} • Thao giảng: ${cTg}</div>
                    </div>
                    <div class="qd-kpi-card ${activeMainCategory === 'ALL' ? 'is-active' : ''}" style="--kp-color:#0F766E; --kp-ring:rgba(15,118,110,0.2);" onclick="qdSetMainCategory('ALL')">
                        <div class="qd-kpi-top">
                            <span class="qd-kpi-lbl">Tổng hồ sơ tự nhập</span>
                            <span class="qd-kpi-dot"></span>
                        </div>
                        <div class="qd-kpi-val">${scopedLogs.length} dòng</div>
                        <div class="qd-kpi-sub">100% Đã ghi nhận • ${esc(scopeText)}</div>
                    </div>
                </div>

                <div class="qd-breakdown-card">
                    <div class="qd-breakdown-head">
                        <div class="qd-breakdown-title">
                            <span>🧮 Phân rã 4 cụm Giờ quy đổi (QCCTNB 2026 — TCT Gia Lai)</span>
                            <span style="font-size:11px; font-weight:600; color:#64748B;">• ${esc(scopeText)}</span>
                        </div>
                        <button type="button" class="qd-breakdown-toggle" onclick="qdToggleBreakdown()">
                            ${showQdBreakdown ? '▲ Thu gọn' : '▼ Mở chi tiết'}
                        </button>
                    </div>
                    ${showQdBreakdown ? `
                        <div class="qd-breakdown-body">
                            <div class="qd-cluster-cell ${isThiActive ? 'is-active' : ''}" title="Lọc nhóm Thi học phần" onclick="qdFilterByGroup('Chấm thi')">
                                <div class="qd-cluster-lbl">1. Thi học phần</div>
                                <div class="qd-cluster-val">${fmtNumVN(hThiHp, 2)}h</div>
                                <div class="qd-cluster-sub">${cThiHp} đợt (Coi, Chấm, Ra/Duyệt đề)</div>
                            </div>
                            <div class="qd-cluster-cell ${isNcttQdActive ? 'is-active' : ''}" title="Lọc nhóm NCTT (HD & Chấm thu hoạch)" onclick="qdFilterByGroup('Chấm Thu hoạch')">
                                <div class="qd-cluster-lbl">2. NCTT (HD &amp; Thu hoạch)</div>
                                <div class="qd-cluster-val">${fmtNumVN(hNcttQd, 2)}h</div>
                                <div class="qd-cluster-sub">${cNcttQd} đợt (HD 1,5 • Chấm 0,25)</div>
                            </div>
                            <div class="qd-cluster-cell ${isCnlActive ? 'is-active' : ''}" title="Lọc Chủ nhiệm lớp & BQL lớp BD" onclick="qdFilterByGroup('Chủ nhiệm Lớp')">
                                <div class="qd-cluster-lbl">3–4. CNL &amp; BQL lớp BD</div>
                                <div class="qd-cluster-val">${fmtNumVN(hCnl, 2)}h</div>
                                <div class="qd-cluster-sub">${cCnl} lớp (15% • TB/PB/UV)</div>
                            </div>
                            <div class="qd-cluster-cell ${isTnKlActive ? 'is-active' : ''}" title="Lọc HĐ/Ban TN, Tuyển sinh & Khóa luận" onclick="qdFilterByGroup('UVHĐ chấm TN')">
                                <div class="qd-cluster-lbl">5–11. TN, TS &amp; Khóa luận</div>
                                <div class="qd-cluster-val">${fmtNumVN(hTnKl, 2)}h</div>
                                <div class="qd-cluster-sub">${cTnKl} đợt (HĐ/Ban TN, TS, KL)</div>
                            </div>
                        </div>
                        <div class="qd-rate-strip">
                            <div class="qd-rate-chips">
                                <strong>Định mức nhanh:</strong>
                                <span class="qd-rate-chip">Chấm HP/TN: 0,2 (5 bài = 1t)</span>
                                <span class="qd-rate-chip">Thu hoạch: 0,25 (4 bài = 1t)</span>
                                <span class="qd-rate-chip">Coi thi: 0,5</span>
                                <span class="qd-rate-chip">CNL: GVC 43,5 / GV 40,5</span>
                                <span class="qd-rate-chip">HD KL: 8t/KL</span>
                            </div>
                            <button type="button" style="border:none; background:transparent; color:#8B1A1A; font-size:11px; font-weight:800; cursor:pointer; text-decoration:underline;" onclick="qdOpenRefTable()">Xem trọn 11 nhóm PDF →</button>
                        </div>
                    ` : ''}
                </div>
            `;
        }

        function qdToggleBreakdown() {
            showQdBreakdown = !showQdBreakdown;
            renderQdSummaryPanel();
        }

        function qdSetMainCategory(cat) {
            activeMainCategory = cat || 'ALL';
            const grpSel = document.getElementById('log-filter-group');
            if (grpSel) {
                if (cat === 'NCKH') grpSel.value = 'NCKH';
                else if (cat === 'NCTT') grpSel.value = 'NCTT';
                else grpSel.value = 'ALL';
                grpSel.dispatchEvent(new Event('change'));
            }
            syncFilterTabUI();
            renderQdSummaryPanel();
            applyLogsViewFiltersAndSort();
        }

        function qdOnSearchInput(val) {
            searchQuery = String(val || '');
            syncFilterTabUI();
            clearTimeout(searchDebounce);
            searchDebounce = setTimeout(applyLogsViewFiltersAndSort, 70);
        }

        function qdOnSortChange(val) {
            sortMode = (val === 'date_asc' || val === 'qty_desc') ? val : 'date_desc';
            syncFilterTabUI();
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
                grpSel.value = 'ALL';
                grpSel.dispatchEvent(new Event('change'));
            }
            syncFilterTabUI();
            renderQdSummaryPanel();
            applyLogsViewFiltersAndSort();
        }

        function qdOpenQuickModal(targetGroupValue, forceItemKey) {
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
            activeMainCategory = groupVal === 'ALL' ? 'ALL' : getCategoryBucket(groupVal);
            sel.value = groupVal || 'ALL';
            sel.dispatchEvent(new Event('change'));
            syncFilterTabUI();
            renderQdSummaryPanel();
            applyLogsViewFiltersAndSort();
        }

        function qdQuickFilterExamLogs() {
            qdFilterByGroup('Chấm thi');
        }

        function qdOpenRefTable() {
            const ov = ensurePreviewOverlayDOM();
            const titleEl = document.getElementById('qd-preview-title');
            const dlEl = document.getElementById('qd-preview-dl');
            const bodyEl = document.getElementById('qd-preview-body');

            if (titleEl) titleEl.textContent = '📖 Bảng định mức 11 nhóm giờ quy đổi (QCCTNB 2026 — TCT Gia Lai)';
            if (dlEl) dlEl.style.display = 'none';

            if (bodyEl) {
                const rows = QC_GROUPS.map(g => {
                    const header = `
                        <tr class="is-grp">
                            <td style="text-align:center;">${esc(g.stt)}</td>
                            <td colspan="4">${esc(g.name)} <span style="font-weight:600; font-size:11px; color:#475569;">— ${esc(g.note || '')}</span></td>
                        </tr>
                    `;
                    const items = g.items.map(it => `
                        <tr class="${it.manualRate ? 'is-missing' : ''}">
                            <td></td>
                            <td><strong>${esc(it.title)}</strong></td>
                            <td style="text-align:center; font-weight:700; color:${it.manualRate ? '#B45309' : '#0F172A'};">
                                ${it.manualRate ? 'Trống PDF' : fmtNumVN(it.rate, 2)}
                            </td>
                            <td>${esc(it.unit)}</td>
                            <td>${esc(it.desc)}</td>
                        </tr>
                    `).join('');
                    return header + items;
                }).join('');

                bodyEl.innerHTML = `
                    <div class="qd-ref-table-wrap">
                        <table class="qd-ref-table">
                            <thead>
                                <tr>
                                    <th style="width:42px; text-align:center;">STT</th>
                                    <th>Công việc / Chức danh</th>
                                    <th style="width:88px; text-align:center;">Định mức</th>
                                    <th style="width:140px;">Đơn vị tính</th>
                                    <th>Cách xác định / Ghi chú</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                        <div style="padding:8px 10px; font-size:11.5px; color:#64748B; background:#F8FAFC;">
                            * Lưu ý: Dòng <em>Làm đáp án</em> (Nhóm 1) đã được tính chung trong định mức Ra đề thi. Hai dòng tô vàng ở Nhóm 6 (<em>Trưởng ban, Ủy viên Ban đề thi TN</em>) để trống trong tệp PDF gốc nên khi chọn sẽ cho phép tự nhập định mức.
                        </div>
                    </div>
                `;
            }
            ov.classList.add('open');
        }

        // =====================================================================
        // 5. LÀM ĐẸP BẢNG NHẬT KÝ, TẮT DUYỆT & LỌC/SẮP XẾP TỨC THÌ
        // =====================================================================
        function parseSortableDateFromText(raw) {
            const s = String(raw || '').trim();
            const m1 = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
            if (m1) return `${m1[1]}-${m1[2].padStart(2, '0')}-${m1[3].padStart(2, '0')}`;
            const m2 = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
            if (m2) return `${m2[3]}-${m2[2].padStart(2, '0')}-${m2[1].padStart(2, '0')}`;
            return s;
        }

        function parseFirstNumber(raw) {
            const m = String(raw || '').replace(/\s+/g, '').match(/-?[\d.,]+/);
            if (!m) return 0;
            let numStr = m[0];
            if (numStr.includes(',') && numStr.includes('.')) {
                numStr = numStr.lastIndexOf(',') > numStr.lastIndexOf('.')
                    ? numStr.replace(/\./g, '').replace(',', '.')
                    : numStr.replace(/,/g, '');
            } else if (numStr.includes(',')) {
                numStr = numStr.replace(',', '.');
            }
            const n = Number(numStr);
            return isFinite(n) ? n : 0;
        }

        function applyLogsViewFiltersAndSort() {
            if (isFilteringRows) return;
            const tbody = document.getElementById('logs-table-body');
            if (!tbody) return;

            isFilteringRows = true;
            try {
                const oldEmpty = document.getElementById('qd-empty-filter-row');
                if (oldEmpty) oldEmpty.remove();

                const dataRows = Array.from(tbody.querySelectorAll('tr')).filter(tr =>
                    tr.querySelectorAll('td').length >= 8
                );

                // Sắp xếp lại các dòng dữ liệu theo chế độ chọn
                if (dataRows.length > 1) {
                    const sorted = dataRows.slice().sort((a, b) => {
                        if (sortMode === 'date_asc') {
                            const da = a.getAttribute('data-qd-date') || '';
                            const db = b.getAttribute('data-qd-date') || '';
                            if (da !== db) return da.localeCompare(db);
                        } else if (sortMode === 'qty_desc') {
                            const na = Number(a.getAttribute('data-qd-num')) || 0;
                            const nb = Number(b.getAttribute('data-qd-num')) || 0;
                            if (na !== nb) return nb - na;
                        } else {
                            const da = a.getAttribute('data-qd-date') || '';
                            const db = b.getAttribute('data-qd-date') || '';
                            if (da !== db) return db.localeCompare(da);
                        }
                        return (Number(a.getAttribute('data-orig-idx')) || 0) - (Number(b.getAttribute('data-orig-idx')) || 0);
                    });
                    sorted.forEach(r => tbody.appendChild(r));
                }

                const kw = searchQuery.trim().toLowerCase();
                let visibleCount = 0;

                dataRows.forEach(tr => {
                    const grp = tr.getAttribute('data-qd-group') || '';
                    const bucket = getCategoryBucket(grp);
                    const matchCat = (activeMainCategory === 'ALL') || (bucket === activeMainCategory);
                    const matchKw = !kw || (tr.textContent || '').toLowerCase().includes(kw);
                    const show = matchCat && matchKw;
                    tr.style.display = show ? '' : 'none';
                    if (show) visibleCount++;
                });

                const statEl = document.getElementById('qd-visible-stat');
                if (statEl) {
                    statEl.textContent = dataRows.length
                        ? `Hiển thị ${visibleCount} / ${dataRows.length} bản ghi`
                        : 'Chưa có bản ghi';
                }

                if (dataRows.length > 0 && visibleCount === 0) {
                    const emptyTr = document.createElement('tr');
                    emptyTr.id = 'qd-empty-filter-row';
                    emptyTr.innerHTML = `
                        <td colspan="8" class="qd-empty-filter-td">
                            <div style="font-weight:700; color:#334155; margin-bottom:5px;">Không tìm thấy bản ghi nào khớp với bộ lọc hiện tại.</div>
                            <button type="button" class="btn btn-sm btn-primary" onclick="qdClearAllFilters()">✕ Xóa toàn bộ lọc</button>
                        </td>
                    `;
                    tbody.appendChild(emptyTr);
                }
            } finally {
                isFilteringRows = false;
            }
        }

        function enhanceLogsTableRows() {
            if (isEnhancingLogs) return;
            const tbody = document.getElementById('logs-table-body');
            if (!tbody) return;
            const st = getState();
            if (!st || !Array.isArray(st.logs)) return;

            isEnhancingLogs = true;
            try {
                const colLabels = ['Ngày', 'Giảng viên', 'Hạng mục', 'Nội dung chi tiết', 'Minh chứng', 'Số lượng', 'Trạng thái', 'Thao tác'];
                const qdLogs = st.logs.filter(l => l && l.qdCalc && l.id);

                Array.from(tbody.querySelectorAll('tr')).forEach((tr, rowIdx) => {
                    if (tr.id === 'qd-empty-filter-row') return;
                    const tds = tr.querySelectorAll('td');
                    if (tds.length < 8) return;

                    if (!tr.hasAttribute('data-orig-idx')) {
                        tr.setAttribute('data-orig-idx', String(rowIdx));
                    }

                    // Gắn data-label cho chế độ thẻ dọc trên điện thoại
                    colLabels.forEach((lbl, i) => {
                        if (tds[i] && tds[i].getAttribute('data-label') !== lbl) {
                            tds[i].setAttribute('data-label', lbl);
                        }
                    });

                    // Cache ngày để sắp xếp
                    if (!tr.hasAttribute('data-qd-date')) {
                        tr.setAttribute('data-qd-date', parseSortableDateFromText(tds[0].textContent));
                    }

                    // Làm đẹp cột Hạng mục thành huy hiệu màu & viền trái trên thẻ mobile
                    if (!tr.hasAttribute('data-qd-group')) {
                        const rawGrp = (tds[2].textContent || '').trim();
                        tr.setAttribute('data-qd-group', rawGrp);
                        const meta = getCategoryBadgeMeta(rawGrp);
                        tr.style.setProperty('--row-accent', meta.border);
                        tds[2].innerHTML = `<span class="qd-cat-badge" style="background:${meta.bg}; color:${meta.fg};">${esc(rawGrp)}</span>`;
                    }

                    // Luôn hiển thị "✓ Đã ghi nhận" & ẩn hoàn toàn nút phê duyệt cũ của Trưởng Khoa
                    if (tds[6]) {
                        const statusTxt = (tds[6].textContent || '').trim();
                        if (!/đã ghi nhận/i.test(statusTxt)) {
                            tds[6].innerHTML = `<span class="qd-status-recorded">✓ Đã ghi nhận</span>`;
                        }
                    }
                    const actCell = tds[7];
                    if (actCell) {
                        actCell.querySelectorAll('button').forEach(btn => {
                            const oc = btn.getAttribute('onclick') || '';
                            const tt = btn.getAttribute('title') || '';
                            if (/toggleLogStatus|quickApproveLog/i.test(oc) || /phê duyệt|duyệt nhanh|chuyển trạng thái/i.test(tt)) {
                                btn.style.display = 'none';
                            }
                        });
                    }

                    // Cache số lượng mặc định (cho dòng không thuộc qdCalc)
                    if (!tr.hasAttribute('data-qd-num')) {
                        tr.setAttribute('data-qd-num', String(parseFirstNumber(tds[5].textContent)));
                    }

                    // Đóng gói chi tiết QCCTNB 2026, Link/Tệp & nút Sửa cho các dòng quy đổi
                    if (tr.getAttribute('data-qd-enhanced') !== '1' && qdLogs.length) {
                        const html = tr.innerHTML || '';
                        const matched = qdLogs.find(l => html.includes(`'${l.id}'`) || html.includes(`"${l.id}"`));
                        if (matched) {
                            tr.setAttribute('data-qd-enhanced', '1');
                            const qd = matched.qdCalc;

                            const detailCell = tds[3];
                            const metaDiv = document.createElement('div');
                            metaDiv.className = 'qd-row-meta';

                            if (qd.version === 3) {
                                const info = getItemInfo(qd.itemKey);
                                const qtyVal = qd.qty !== undefined ? qd.qty : qd.totalPapers;
                                const extraLine = info.item.mode === 'grading'
                                    ? `${fmtNumVN(qtyVal, 1)} ${esc(info.item.itemUnit || 'bài')} • ${fmtNumVN(qd.gradersCount, 0)} người • ${fmtNumVN(qd.rounds, 0)} lượt • ĐM ${fmtNumVN(qd.rate, 2)}`
                                    : (info.item.mode === 'per_class_team'
                                        ? `${fmtNumVN(qtyVal, 2)} lớp • ĐM ${fmtNumVN(qd.rate, 2)} tiết/người/lớp`
                                        : `${fmtNumVN(qtyVal, 2)} (${esc(info.item.unit)}) • ĐM ${fmtNumVN(qd.rate, 2)}`);
                                metaDiv.innerHTML = `
                                    <div><strong>[${esc(info.group.stt)}] ${esc(info.item.title)}</strong>${qd.className ? ` • Lớp: <strong>${esc(qd.className)}</strong>` : ''}</div>
                                    <div>${extraLine}</div>
                                    <div><code>${esc(qd.formulaText)} = ${fmtNumVN(qd.personalHours, 2)} tiết</code></div>
                                `;
                            } else {
                                metaDiv.innerHTML = `
                                    <div><strong>${esc(qd.ruleLabel || 'QĐ 988')}</strong>${qd.className ? ` • Lớp: <strong>${esc(qd.className)}</strong>` : ''}</div>
                                    <div><code>${esc(qd.formulaText || '')} = ${fmtNumVN(qd.personalHours, 2)} giờ</code></div>
                                `;
                            }
                            detailCell.appendChild(metaDiv);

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

                            if (tds[5] && qd.personalHours > 0) {
                                tds[5].innerHTML = `<span class="qd-qty-pill">${fmtNumVN(qd.personalHours, 2)} giờ</span>`;
                                tr.setAttribute('data-qd-num', String(qd.personalHours));
                            }

                            const u = getCurrentUser();
                            const canEditThis = !!(u && (canSelectAnyLecturer() || matched.gvId === u.id));
                            if (actCell && canEditThis && !actCell.querySelector('.btn-qd-edit')) {
                                const editBtn = document.createElement('button');
                                editBtn.type = 'button';
                                editBtn.className = 'btn-icon btn-qd-edit';
                                editBtn.title = 'Mở lại & chỉnh sửa ngay trong hộp thoại Tự nhập';
                                editBtn.textContent = '✏️';
                                editBtn.style.marginRight = '3px';
                                editBtn.onclick = () => qdEditLog(matched.id);
                                actCell.insertBefore(editBtn, actCell.firstChild);
                            }
                        }
                    } else if (!tr.hasAttribute('data-qd-qty-styled')) {
                        // Định dạng gọn pill cho số lượng các dòng NCKH / NCTT / Dự giờ / Thao giảng
                        const rawQty = (tds[5].textContent || '').trim();
                        if (rawQty) {
                            tds[5].innerHTML = `<span class="qd-qty-pill">${esc(rawQty)}</span>`;
                        }
                        tr.setAttribute('data-qd-qty-styled', '1');
                    }
                });
            } catch (err) {
                console.warn('[addon-quydoi.js v4.0] Lỗi hiển thị chi tiết:', err);
            } finally {
                isEnhancingLogs = false;
            }

            applyLogsViewFiltersAndSort();
        }

        // =====================================================================
        // 4. KHUNG TỔNG HỢP KPI 11 NHÓM & BẢNG TRA CỨU NHANH PDF (QCCTNB 2026)
        // =====================================================================
        function ensureButtonsAndPanelDOM() {
            const oldOvBtn = document.getElementById('btn-qd-open-overview');
            if (oldOvBtn) oldOvBtn.remove();
            const oldLogBtn = document.getElementById('btn-qd-open-logs');
            if (oldLogBtn) oldLogBtn.remove();

            ensureGroupOptionsAndLabels(document.getElementById('log-filter-group'));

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
                if (!lg || !CONVERT_GROUPS.has(lg.group)) return false;
                if (!coreIds.has(lg.gvId)) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            let hThiHp = 0, cThiHp = 0;
            let hNcttQd = 0, cNcttQd = 0;
            let hCnl = 0, cCnl = 0;
            let hTnKl = 0, cTnKl = 0;

            matching.forEach(lg => {
                const hrs = getLogHours(lg);
                if (lg.group === 'Ra đề thi' || lg.group === 'Coi/Giám sát thi' || lg.group === 'Chấm thi') {
                    hThiHp += hrs; cThiHp++;
                } else if (lg.group === 'Hướng dẫn NCTT' || lg.group === 'Chấm Thu hoạch') {
                    hNcttQd += hrs; cNcttQd++;
                } else if (lg.group === 'Chủ nhiệm Lớp') {
                    hCnl += hrs; cCnl++;
                } else {
                    hTnKl += hrs; cTnKl++;
                }
            });

            const total = hThiHp + hNcttQd + hCnl + hTnKl;
            const scopeText = scopeGv === 'ALL'
                ? 'Toàn Khoa (13 GV cơ hữu)'
                : ((getCoreLecturers().find(l => l.id === scopeGv) || u).name || '');

            const isThiActive = ['Ra đề thi', 'Coi/Giám sát thi', 'Chấm thi'].includes(curGrp);
            const isNcttActive = ['Hướng dẫn NCTT', 'Chấm Thu hoạch'].includes(curGrp);
            const isCnlActive = curGrp === 'Chủ nhiệm Lớp';
            const isTnKlActive = ['UVHĐ chấm TN', 'Chấm thi TN', 'Hướng dẫn KL', 'UVHĐ chấm KL', 'Chấm KLTN'].includes(curGrp);

            box.innerHTML = `
                <div class="qd-summary-head">
                    <div>
                        <div class="qd-summary-title">🧮 TỔNG HỢP 11 NHÓM GIỜ QUY ĐỔI (QCCTNB 2026 — TCT Gia Lai)</div>
                        <div style="font-size:11.5px; color:#64748B;">Phạm vi: <strong>${esc(scopeText)}</strong> • Bấm <strong>+ Tự nhập đầu việc</strong> chọn bất kỳ mục quy đổi nào để tự tính giờ (tự ghi nhận ngay)</div>
                    </div>
                    <div class="toolbar">
                        ${CONVERT_GROUPS.has(curGrp) ? `<button type="button" class="btn btn-sm" onclick="qdFilterByGroup('ALL')">✕ Bỏ lọc</button>` : ''}
                        <button type="button" class="btn btn-sm btn-blue" onclick="qdOpenRefTable()">📖 Bảng định mức PDF</button>
                        <button type="button" class="btn btn-sm btn-green" onclick="qdExportExcel()">⬇ Xuất Excel (.xls)</button>
                    </div>
                </div>
                <div class="qd-kpi-row">
                    <div class="qd-kpi-item is-clickable ${isThiActive ? 'is-active' : ''}" title="Chạm để lọc nhóm Thi học phần" onclick="qdFilterByGroup('Chấm thi')">
                        <div class="qd-kpi-lbl">1. Thi học phần</div>
                        <div class="qd-kpi-val">${fmtNumVN(hThiHp, 2)}h</div>
                        <div class="qd-kpi-sub">${cThiHp} đợt (Coi, Chấm, Ra/Duyệt đề)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${isNcttActive ? 'is-active' : ''}" title="Chạm để lọc Chấm thu hoạch NCTT" onclick="qdFilterByGroup('Chấm Thu hoạch')">
                        <div class="qd-kpi-lbl">2. NCTT (HD &amp; TH)</div>
                        <div class="qd-kpi-val">${fmtNumVN(hNcttQd, 2)}h</div>
                        <div class="qd-kpi-sub">${cNcttQd} đợt (HD 1,5 • Chấm 0,25)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${isCnlActive ? 'is-active' : ''}" title="Chạm để lọc Chủ nhiệm lớp & BQL lớp BD" onclick="qdFilterByGroup('Chủ nhiệm Lớp')">
                        <div class="qd-kpi-lbl">3–4. CNL &amp; BQL BD</div>
                        <div class="qd-kpi-val">${fmtNumVN(hCnl, 2)}h</div>
                        <div class="qd-kpi-sub">${cCnl} lớp (15% • TB/PB/UV)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable ${isTnKlActive ? 'is-active' : ''}" title="Chạm để lọc HĐ/Ban TN, TS, Xét TN & Khóa luận" onclick="qdFilterByGroup('UVHĐ chấm TN')">
                        <div class="qd-kpi-lbl">5–11. TN, TS &amp; KL</div>
                        <div class="qd-kpi-val">${fmtNumVN(hTnKl, 2)}h</div>
                        <div class="qd-kpi-sub">${cTnKl} đợt (HĐ/Ban TN, TS, KL)</div>
                    </div>
                    <div class="qd-kpi-item is-clickable" style="background:#FEF2F2;" title="Chạm để xem tất cả hạng mục" onclick="qdFilterByGroup('ALL')">
                        <div class="qd-kpi-lbl" style="color:#991B1B;">Tổng giờ quy đổi</div>
                        <div class="qd-kpi-val is-main">${fmtNumVN(total, 2)}h</div>
                        <div class="qd-kpi-sub">${matching.length} bản ghi • Đã ghi nhận</div>
                    </div>
                </div>
                <div class="qd-summary-foot">
                    <span><strong>Điểm mới QCCTNB 2026:</strong> Chấm thi HP/TN = <strong>0,2 tiết/bài/lượt (5 bài = 1 tiết)</strong> &nbsp;|&nbsp; Thu hoạch NCTT = <strong>0,25 (4 bài = 1 tiết)</strong> &nbsp;|&nbsp; CNL = <strong>GVC 43,5 / GV 40,5</strong></span>
                    <span style="font-size:11px; color:#64748B;">Chạm từng ô để lọc nhanh</span>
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

        function qdOpenRefTable() {
            const ov = ensurePreviewOverlayDOM();
            const titleEl = document.getElementById('qd-preview-title');
            const dlEl = document.getElementById('qd-preview-dl');
            const bodyEl = document.getElementById('qd-preview-body');

            if (titleEl) titleEl.textContent = '📖 Bảng định mức 11 nhóm giờ quy đổi (QCCTNB 2026 — TCT Gia Lai)';
            if (dlEl) dlEl.style.display = 'none';

            if (bodyEl) {
                const rows = QC_GROUPS.map(g => {
                    const header = `
                        <tr class="is-grp">
                            <td style="text-align:center;">${esc(g.stt)}</td>
                            <td colspan="4">${esc(g.name)} <span style="font-weight:600; font-size:11px; color:#475569;">— ${esc(g.note || '')}</span></td>
                        </tr>
                    `;
                    const items = g.items.map(it => `
                        <tr class="${it.manualRate ? 'is-missing' : ''}">
                            <td></td>
                            <td><strong>${esc(it.title)}</strong></td>
                            <td style="text-align:center; font-weight:700; color:${it.manualRate ? '#B45309' : '#0F172A'};">
                                ${it.manualRate ? 'Trống PDF' : fmtNumVN(it.rate, 2)}
                            </td>
                            <td>${esc(it.unit)}</td>
                            <td>${esc(it.desc)}</td>
                        </tr>
                    `).join('');
                    return header + items;
                }).join('');

                bodyEl.innerHTML = `
                    <div class="qd-ref-table-wrap">
                        <table class="qd-ref-table">
                            <thead>
                                <tr>
                                    <th style="width:42px; text-align:center;">STT</th>
                                    <th>Công việc / Chức danh</th>
                                    <th style="width:88px; text-align:center;">Định mức</th>
                                    <th style="width:140px;">Đơn vị tính</th>
                                    <th>Cách xác định / Ghi chú</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                        <div style="padding:8px 10px; font-size:11.5px; color:#64748B; background:#F8FAFC;">
                            * Lưu ý: Dòng <em>Làm đáp án</em> (Nhóm 1) đã được tính chung trong định mức Ra đề thi. Hai dòng tô vàng ở Nhóm 6 (<em>Trưởng ban, Ủy viên Ban đề thi TN</em>) để trống trong tệp PDF gốc nên khi chọn sẽ cho phép tự nhập định mức.
                        </div>
                    </div>
                `;
            }
            ov.classList.add('open');
        }

        // =====================================================================
        // 5. HIỂN THỊ CHI TIẾT CÔNG THỨC, LINK, TỆP QĐ & NÚT SỬA TRÊN BẢNG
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

                Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
                    if (tr.getAttribute('data-qd-enhanced') === '1') return;

                    const html = tr.innerHTML || '';
                    const matched = qdLogs.find(l => html.includes(`'${l.id}'`) || html.includes(`"${l.id}"`));
                    if (!matched) return;

                    tr.setAttribute('data-qd-enhanced', '1');
                    const qd = matched.qdCalc;
                    const tds = tr.querySelectorAll('td');
                    if (tds.length < 8) return;

                    const detailCell = tds[3];
                    const metaDiv = document.createElement('div');
                    metaDiv.className = 'qd-row-meta';

                    if (qd.version === 3) {
                        const info = getItemInfo(qd.itemKey);
                        const qtyVal = qd.qty !== undefined ? qd.qty : qd.totalPapers;
                        const extraLine = info.item.mode === 'grading'
                            ? `${fmtNumVN(qtyVal, 1)} ${esc(info.item.itemUnit || 'bài')} • ${fmtNumVN(qd.gradersCount, 0)} người • ${fmtNumVN(qd.rounds, 0)} lượt • ĐM ${fmtNumVN(qd.rate, 2)}`
                            : (info.item.mode === 'per_class_team'
                                ? `${fmtNumVN(qtyVal, 2)} lớp • ĐM ${fmtNumVN(qd.rate, 2)} tiết/người/lớp`
                                : `${fmtNumVN(qtyVal, 2)} (${esc(info.item.unit)}) • ĐM ${fmtNumVN(qd.rate, 2)}`);
                        metaDiv.innerHTML = `
                            <div><strong>[${esc(info.group.stt)}] ${esc(info.item.title)}</strong>${qd.className ? ` • Lớp: <strong>${esc(qd.className)}</strong>` : ''}</div>
                            <div>${extraLine}</div>
                            <div><code>${esc(qd.formulaText)} = ${fmtNumVN(qd.personalHours, 2)} tiết</code></div>
                        `;
                    } else {
                        // Tương thích ngược các bản ghi v2 (QĐ 988: a–e)
                        metaDiv.innerHTML = `
                            <div><strong>${esc(qd.ruleLabel || 'QĐ 988')}</strong>${qd.className ? ` • Lớp: <strong>${esc(qd.className)}</strong>` : ''}</div>
                            <div><code>${esc(qd.formulaText || '')} = ${fmtNumVN(qd.personalHours, 2)} giờ</code></div>
                        `;
                    }
                    detailCell.appendChild(metaDiv);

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

                    const qtyCell = tds[5];
                    if (qtyCell && qd.personalHours > 0) {
                        qtyCell.innerHTML = `<strong>${fmtNumVN(qd.personalHours, 2)} giờ</strong>`;
                    }

                    const actCell = tds[tds.length - 1];
                    const u = getCurrentUser();
                    const canEditThis = !!(u && (canSelectAnyLecturer() || matched.gvId === u.id));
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
                console.warn('[addon-quydoi.js v3.0] Lỗi hiển thị chi tiết:', err);
            } finally {
                isEnhancingLogs = false;
            }
        }

        // =====================================================================
        // 6. TÍCH HỢP BẢNG TÍNH QCCTNB 2026 VÀO HỘP THOẠI "+ TỰ NHẬP" GỐC
        // =====================================================================
        function setModalWideQd(isWide) {
            const box = document.querySelector('#app-modal .modal-box');
            if (box) box.classList.toggle('qd-modal-wide', !!isWide);
        }

        function findLogModalControls(body) {
            if (!body) return null;
            const notInsideQd = el => el && !el.closest('#qd-inline-box');

            const allSelects = Array.from(body.querySelectorAll('select')).filter(notInsideQd);
            const grpSel = allSelects.find(s =>
                Array.from(s.options).some(o => o.value === 'Chấm thi' || o.value === 'Ra đề thi' || o.value === 'Chủ nhiệm Lớp')
            ) || null;
            if (!grpSel) return null;

            const gvEl = Array.from(body.querySelectorAll('select[id*="gv"], input[id*="gv"]')).find(notInsideQd)
                || allSelects.find(s => s !== grpSel && /gv|lect/i.test(s.id || ''))
                || null;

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

            const dynamicBoxes = Array.from(body.querySelectorAll(
                '[id*="nckh"], [id*="nctt"], [id*="log-extra"], [id*="log-dynamic"], [id*="log-special"]'
            )).filter(el => notInsideQd(el) && !el.contains(grpSel) && !(gvEl && el.contains(gvEl)) && !(dateEl && el.contains(dateEl)));

            let saveBtn = Array.from(body.querySelectorAll('button[onclick*="saveLog"]')).find(notInsideQd) || null;
            if (!saveBtn) {
                const primaries = Array.from(body.querySelectorAll('button.btn-primary'))
                    .filter(el => notInsideQd(el) && el.id !== 'btn-qd-save-next');
                saveBtn = primaries[primaries.length - 1] || null;
            }

            return { grpSel, gvEl, dateEl, detailEl, qtyEl, unitEl, proofBoxes, extraEvidenceInputs, dynamicBoxes, saveBtn };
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
                groupId: activeGroupId,
                itemKey: activeItemKey,
                className: (document.getElementById('qd-class') || {}).value || '',
                subject: (document.getElementById('qd-subject') || {}).value || '',
                note: (document.getElementById('qd-note') || {}).value || '',
                qty: (document.getElementById('qd-qty') || {}).value || '',
                gradersCount: (document.getElementById('qd-graders') || {}).value || '',
                rounds: (document.getElementById('qd-rounds') || {}).value || '',
                customRate: (document.getElementById('qd-rate') || {}).value || '',
                decisionNo: (document.getElementById('qd-decision-no') || {}).value || '',
                proofUrl: (document.getElementById('qd-proof-url') || {}).value || ''
            };
        }

        function buildInlineQdHTML(groupId, itemKey, draft) {
            const isEdit = !!activeEditLogId;
            const d = draft || {};
            const grpOpts = QC_GROUPS.map(g =>
                `<option value="${g.id}" ${g.id === groupId ? 'selected' : ''}>${esc(g.name)}</option>`
            ).join('');

            return `
                <div class="qd-inline-head">
                    <div class="qd-inline-title">🧮 Bảng tính Giờ quy đổi chuẩn — QCCTNB 2026 (TCT Gia Lai)</div>
                    <button type="button" class="btn btn-sm btn-blue" style="padding:2px 8px; font-size:11px;" onclick="qdOpenRefTable()">📖 Tra 11 nhóm PDF</button>
                </div>

                <div class="qd-pick-grid">
                    <div class="field">
                        <label>Nhóm nhiệm vụ (1 – 11 theo QCCTNB 2026)</label>
                        <select class="select" id="qd-group-select" onchange="qdOnGroupSelect(this.value)">${grpOpts}</select>
                    </div>
                    <div class="field">
                        <label>Công việc / Chức danh</label>
                        <select class="select" id="qd-item-select" onchange="qdOnItemSelect(this.value)"></select>
                    </div>
                </div>

                <div class="qd-reg-box" id="qd-reg-box"></div>

                <div class="qd-form-grid">
                    <div class="field">
                        <label>Lớp học / Đợt công tác <span style="color:#DC2626;">*</span></label>
                        <input type="text" class="input" id="qd-class" placeholder="VD: TCLLCT Khóa 6A (CS2)" value="${esc(d.className || '')}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Học phần / Môn / Nội dung đợt</label>
                        <input type="text" class="input" id="qd-subject" placeholder="VD: Học phần B.II (Đợt thi lần 1)" value="${esc(d.subject || '')}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field field-full">
                        <label>Ghi chú thêm (nếu có)</label>
                        <input type="text" class="input" id="qd-note" placeholder="VD: Phối hợp cùng đ/c..., đợt bổ sung..." value="${esc(d.note || '')}" oninput="qdRecalcLive()">
                    </div>
                </div>

                <div class="qd-calc-grid" id="qd-calc-fields"></div>
                <div class="qd-warn-inline" id="qd-inline-warn"></div>

                <div class="qd-result-card">
                    <div>
                        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.5px; color:#FCD34D; font-weight:700;">Số giờ quy đổi cá nhân (tự động)</div>
                        <div class="qd-result-main" id="qd-res-hours">0 tiết quy đổi</div>
                        <div class="qd-result-formula" id="qd-res-formula"></div>
                    </div>
                    <div class="qd-result-side" id="qd-res-side"></div>
                </div>

                <div class="qd-evidence-box">
                    <div class="qd-evidence-title">📎 Minh chứng: Quyết định / Danh sách phân công</div>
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

                <div class="qd-auto-note">
                    ✅ <strong>Tự động ghi nhận:</strong> Công việc tự nhập giờ cá nhân được cộng thẳng vào <strong>Tổng quan</strong> và <strong>Biểu mẫu A4</strong> ngay khi lưu (không cần Trưởng Khoa phê duyệt).
                </div>
                ${isEdit ? `<div style="margin-top:6px; font-size:11.5px; color:#B45309; font-weight:700;">✏️ Đang mở chế độ chỉnh sửa bản ghi đã lưu.</div>` : ''}
            `;
        }

        function populateItemDropdown(groupId, selectedItemKey) {
            const g = getGroupById(groupId);
            const itemSel = document.getElementById('qd-item-select');
            if (!itemSel) return;
            itemSel.innerHTML = g.items.map(it => {
                const rateTxt = it.manualRate ? 'tự nhập ĐM' : `${fmtNumVN(it.rate, 2)} ${it.unit}`;
                return `<option value="${it.key}" ${it.key === selectedItemKey ? 'selected' : ''}>${esc(it.title)} (${esc(rateTxt)})</option>`;
            }).join('');
        }

        function renderDynamicCalcFields(itemKey, draftValues) {
            const { group, item } = getItemInfo(itemKey);
            const wrap = document.getElementById('qd-calc-fields');
            const regBox = document.getElementById('qd-reg-box');
            if (!wrap) return;

            if (regBox) {
                regBox.className = item.manualRate ? 'qd-reg-box is-warn' : 'qd-reg-box';
                regBox.innerHTML = `<strong>${esc(group.name)} — ${esc(item.title)}:</strong> ${esc(item.desc)}${item.manualRate ? '' : ` • Định mức: <strong>${fmtNumVN(item.rate, 2)} ${esc(item.unit)}</strong>`}`;
            }

            const d = draftValues || {};
            const defQty = (d.qty !== undefined && d.qty !== '') ? d.qty : item.defaultQty;
            const defGraders = (d.gradersCount !== undefined && d.gradersCount !== '') ? d.gradersCount : (item.defaultGraders || item.defaultTeam || (item.maxCoCount ? 2 : 1));
            const defRounds = (d.rounds !== undefined && d.rounds !== '') ? d.rounds : (item.defaultRounds || 1);
            const defRate = item.manualRate
                ? ((d.customRate !== undefined && d.customRate !== '') ? d.customRate : '')
                : item.rate;

            const presetHTML = (Array.isArray(item.presets) && item.presets.length)
                ? `<div class="qd-preset-row"><span style="font-size:10.5px; color:#64748B;">Nhanh:</span>${item.presets.map(p => `<button type="button" class="qd-preset-btn" onclick="qdPickQtyPreset(${p})">${fmtNumVN(p, 1)}</button>`).join('')}</div>`
                : '';

            if (item.mode === 'grading') {
                wrap.className = 'qd-calc-grid';
                wrap.innerHTML = `
                    <div class="field">
                        <label>${esc(item.qtyLabel)}</label>
                        <input type="number" min="0" step="1" class="input" id="qd-qty" value="${esc(defQty)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Số người cùng chấm</label>
                        <input type="number" min="1" step="1" class="input" id="qd-graders" value="${esc(defGraders)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Số lượt chấm</label>
                        <input type="number" min="1" max="5" step="1" class="input" id="qd-rounds" value="${esc(defRounds)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Định mức (${esc(item.unit)})</label>
                        <input type="number" step="0.05" class="input" id="qd-rate" value="${esc(defRate)}" disabled style="background:#F1F5F9; font-weight:700;">
                        <div style="font-size:10.5px; color:#64748B; margin-top:3px;">Chuẩn QCCTNB 2026</div>
                    </div>
                `;
            } else if (item.mode === 'per_class_team') {
                wrap.className = 'qd-calc-grid cols-3';
                wrap.innerHTML = `
                    <div class="field">
                        <label>${esc(item.qtyLabel)}</label>
                        <input type="number" min="0" step="0.5" class="input" id="qd-qty" value="${esc(defQty)}" oninput="qdRecalcLive()">
                        ${presetHTML}
                    </div>
                    <div class="field">
                        <label>Số người cùng vai trò (tham chiếu)</label>
                        <input type="number" min="1" step="1" class="input" id="qd-graders" value="${esc(defGraders)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Định mức (${esc(item.unit)})</label>
                        <input type="number" step="0.5" class="input" id="qd-rate" value="${esc(defRate)}" disabled style="background:#F1F5F9; font-weight:700;">
                    </div>
                `;
            } else if (item.maxCoCount) {
                wrap.className = 'qd-calc-grid cols-3';
                wrap.innerHTML = `
                    <div class="field">
                        <label>${esc(item.qtyLabel)}</label>
                        <input type="number" min="0" step="0.5" class="input" id="qd-qty" value="${esc(defQty)}" oninput="qdRecalcLive()">
                        ${presetHTML}
                    </div>
                    <div class="field">
                        <label>Số GV cùng lớp/đợt (tối đa ${item.maxCoCount})</label>
                        <input type="number" min="1" step="1" class="input" id="qd-graders" value="${esc(defGraders)}" oninput="qdRecalcLive()">
                    </div>
                    <div class="field">
                        <label>Định mức (${esc(item.unit)})</label>
                        <input type="number" step="0.1" class="input" id="qd-rate" value="${esc(defRate)}" disabled style="background:#F1F5F9; font-weight:700;">
                    </div>
                `;
            } else {
                wrap.className = 'qd-calc-grid cols-2';
                wrap.innerHTML = `
                    <div class="field">
                        <label>${esc(item.qtyLabel)}</label>
                        <input type="number" min="0" step="0.5" class="input" id="qd-qty" value="${esc(defQty)}" oninput="qdRecalcLive()">
                        ${presetHTML}
                    </div>
                    <div class="field">
                        <label>Định mức (${esc(item.unit)})${item.manualRate ? ' <span style="color:#DC2626;">*</span>' : ''}</label>
                        <input type="number" min="0" step="0.1" class="input" id="qd-rate" value="${esc(defRate)}" ${item.manualRate ? 'placeholder="Nhập ĐM thực tế..."' : 'disabled style="background:#F1F5F9; font-weight:700;"'} oninput="qdRecalcLive()">
                    </div>
                `;
            }
        }

        function syncHiddenLogGroupToItem(itemKey) {
            const info = getItemInfo(itemKey);
            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            if (ctrls && ctrls.grpSel && ctrls.grpSel.value !== info.item.logGroup) {
                isHydratingEdit = true;
                try {
                    ctrls.grpSel.value = info.item.logGroup;
                } finally {
                    isHydratingEdit = false;
                }
            }
        }

        function qdOnGroupSelect(newGroupId) {
            const g = getGroupById(newGroupId);
            activeGroupId = g.id;
            let nextItemKey = g.items[0].key;
            // Tự chọn đúng ngạch GVC / GV cho mục Chủ nhiệm lớp
            if (g.id === 'g3') {
                const ctrls = findLogModalControls(document.getElementById('modal-body'));
                const u = getCurrentUser();
                const gvId = (canSelectAnyLecturer() && ctrls && ctrls.gvEl && ctrls.gvEl.value) ? ctrls.gvEl.value : (u ? u.id : '');
                nextItemKey = isLecturerGVC(gvId) ? 'g3_cnl_gvc' : 'g3_cnl_gv';
            }
            activeItemKey = nextItemKey;
            populateItemDropdown(activeGroupId, activeItemKey);
            renderDynamicCalcFields(activeItemKey, null);
            syncHiddenLogGroupToItem(activeItemKey);
            qdRecalcLive();
        }

        function qdOnItemSelect(newItemKey) {
            const info = getItemInfo(newItemKey);
            activeGroupId = info.group.id;
            activeItemKey = info.item.key;
            renderDynamicCalcFields(activeItemKey, null);
            syncHiddenLogGroupToItem(activeItemKey);
            qdRecalcLive();
        }

        function qdPickQtyPreset(val) {
            const inp = document.getElementById('qd-qty');
            if (inp) inp.value = String(val);
            qdRecalcLive();
        }

        function qdRecalcLive() {
            const calc = computeConversion({
                itemKey: activeItemKey,
                qty: (document.getElementById('qd-qty') || {}).value,
                gradersCount: (document.getElementById('qd-graders') || {}).value,
                rounds: (document.getElementById('qd-rounds') || {}).value,
                customRate: (document.getElementById('qd-rate') || {}).value
            });

            const hEl = document.getElementById('qd-res-hours');
            const fEl = document.getElementById('qd-res-formula');
            const sEl = document.getElementById('qd-res-side');
            const wEl = document.getElementById('qd-inline-warn');

            if (hEl) hEl.textContent = `${fmtNumVN(calc.personalHours, 2)} tiết quy đổi`;
            if (fEl) fEl.textContent = `${calc.formulaText} = ${fmtNumVN(calc.personalHours, 2)} tiết/người`;
            if (sEl) sEl.innerHTML = `<div>${calc.sideLine1}</div><div>${calc.sideLine2}</div>`;

            if (wEl) {
                if (calc.warningMsg) {
                    wEl.className = 'qd-warn-inline show';
                    wEl.textContent = calc.warningMsg;
                } else {
                    wEl.className = 'qd-warn-inline';
                    wEl.textContent = '';
                }
            }

            // Đồng bộ thầm về các ô gốc đang ẩn
            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            if (ctrls && isInlineQdActive) {
                if (ctrls.qtyEl) ctrls.qtyEl.value = String(calc.personalHours);
                const cls = String((document.getElementById('qd-class') || {}).value || '').trim();
                const sub = String((document.getElementById('qd-subject') || {}).value || '').trim();
                if (ctrls.detailEl && cls) {
                    ctrls.detailEl.value = `[${calc.group.stt}] ${calc.item.title} — Lớp: ${cls}${sub ? ' — ' + sub : ''}`;
                }
            }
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
                btn.textContent = '➕ Lưu & Nhập tiếp việc khác cùng QĐ / DS phân công';
                btn.onclick = () => qdSaveEntry(true);
                if (ctrls.saveBtn.parentNode) {
                    ctrls.saveBtn.parentNode.insertBefore(btn, ctrls.saveBtn.nextSibling);
                }
            }
        }

        function syncInlineQdVisibility(body, ctrls, preserveValues) {
            if (!body || !ctrls || !ctrls.grpSel) return;
            const grpVal = ctrls.grpSel.value || '';
            const shouldShow = CONVERT_GROUPS.has(grpVal);
            const titleEl = document.getElementById('modal-title');

            isModalMutating = true;
            try {
                if (shouldShow) {
                    isInlineQdActive = true;
                    setModalWideQd(true);

                    if (ctrls.detailEl) hideFieldSafely(ctrls.detailEl.closest('.field') || ctrls.detailEl, ctrls);
                    if (ctrls.qtyEl) hideFieldSafely(ctrls.qtyEl.closest('.field') || ctrls.qtyEl, ctrls);
                    if (ctrls.unitEl) hideFieldSafely(ctrls.unitEl.closest('.field') || ctrls.unitEl, ctrls);
                    ctrls.proofBoxes.forEach(pb => hideFieldSafely(pb, ctrls));
                    ctrls.extraEvidenceInputs.forEach(inp => hideFieldSafely(inp.closest('.field') || inp, ctrls));
                    ctrls.dynamicBoxes.forEach(db => hideFieldSafely(db, ctrls));

                    let desiredItemKey = activeItemKey;
                    if (pendingForceItemKey) {
                        desiredItemKey = pendingForceItemKey;
                        pendingForceItemKey = null;
                    } else if (!preserveValues) {
                        if (grpVal === 'Chủ nhiệm Lớp') {
                            const u = getCurrentUser();
                            const gvId = (canSelectAnyLecturer() && ctrls.gvEl && ctrls.gvEl.value) ? ctrls.gvEl.value : (u ? u.id : '');
                            desiredItemKey = isLecturerGVC(gvId) ? 'g3_cnl_gvc' : 'g3_cnl_gv';
                        } else {
                            desiredItemKey = DEFAULT_ITEM_BY_LOG_GROUP[grpVal] || 'g1_cham';
                        }
                    }

                    const info = getItemInfo(desiredItemKey);
                    activeGroupId = info.group.id;
                    activeItemKey = info.item.key;

                    let box = document.getElementById('qd-inline-box');
                    if (!box) {
                        box = document.createElement('div');
                        box.id = 'qd-inline-box';
                        box.className = 'qd-inline-box';
                        box.innerHTML = buildInlineQdHTML(activeGroupId, activeItemKey, savedInlineDraft);
                        if (ctrls.saveBtn && ctrls.saveBtn.parentNode === body) {
                            body.insertBefore(box, ctrls.saveBtn);
                        } else if (ctrls.saveBtn && ctrls.saveBtn.closest('.toolbar')) {
                            const tb = ctrls.saveBtn.closest('.toolbar');
                            tb.parentNode.insertBefore(box, tb);
                        } else {
                            body.appendChild(box);
                        }
                    }

                    const grpSelUI = document.getElementById('qd-group-select');
                    if (grpSelUI) grpSelUI.value = activeGroupId;
                    populateItemDropdown(activeGroupId, activeItemKey);
                    renderDynamicCalcFields(activeItemKey, preserveValues ? savedInlineDraft : null);

                    if (titleEl && activeEditLogId) {
                        titleEl.textContent = '✏️ Chỉnh sửa Giờ quy đổi (QCCTNB 2026)';
                    }
                    if (ctrls.saveBtn) {
                        ctrls.saveBtn.textContent = activeEditLogId
                            ? '💾 Cập nhật bản ghi (QCCTNB 2026)'
                            : '💾 Lưu & Ghi nhận ngay (QCCTNB 2026)';
                    }
                    updateSaveNextButton(ctrls, true);
                    qdRefreshFileChip();
                    qdRefreshUrlPreview();
                    qdRecalcLive();
                } else {
                    const wasActive = isInlineQdActive;
                    if (wasActive) snapshotInlineDraft();
                    isInlineQdActive = false;
                    setModalWideQd(false);

                    const box = document.getElementById('qd-inline-box');
                    if (box) box.remove();

                    restoreHiddenOriginalFields(body);
                    updateSaveNextButton(ctrls, false);

                    if (titleEl && origModalTitleText) titleEl.textContent = origModalTitleText;
                    if (ctrls.saveBtn && origSaveBtnText) ctrls.saveBtn.textContent = origSaveBtnText;

                    if (wasActive && typeof window.onLogGroupChange === 'function' && !isHydratingEdit) {
                        try { window.onLogGroupChange(); } catch (e) {}
                    }
                }
            } finally {
                isModalMutating = false;
            }
        }

        function attachInlineQdToLogModal(editLogObj) {
            const modal = document.getElementById('app-modal');
            const body = document.getElementById('modal-body');
            if (!modal || !body || !modal.classList.contains('open')) return;

            const ctrls = findLogModalControls(body);
            if (!ctrls) return;

            const titleEl = document.getElementById('modal-title');
            if (!ctrls.grpSel.__qdInlineBound) {
                origModalTitleText = titleEl ? titleEl.textContent : 'Tự nhập đầu việc';
                origSaveBtnText = ctrls.saveBtn ? ctrls.saveBtn.textContent : 'Lưu';
            }

            ensureGroupOptionsAndLabels(ctrls.grpSel);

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

            const parentForm = ctrls.grpSel.closest('form');
            if (parentForm && !parentForm.__qdBoundSubmit) {
                parentForm.__qdBoundSubmit = true;
                parentForm.addEventListener('submit', function (ev) {
                    if (isInlineQdActive) {
                        ev.preventDefault();
                        ev.stopImmediatePropagation();
                        qdSaveEntry(false);
                    }
                }, true);
            }

            // Đổi giảng viên khi đang ở mục 3 (Chủ nhiệm lớp) tự gợi ý lại GVC / GV
            if (ctrls.gvEl && !ctrls.gvEl.__qdGvBound) {
                ctrls.gvEl.__qdGvBound = true;
                ctrls.gvEl.addEventListener('change', () => {
                    if (isInlineQdActive && activeGroupId === 'g3' && !activeEditLogId) {
                        activeItemKey = isLecturerGVC(ctrls.gvEl.value) ? 'g3_cnl_gvc' : 'g3_cnl_gv';
                        populateItemDropdown('g3', activeItemKey);
                        renderDynamicCalcFields(activeItemKey, null);
                        qdRecalcLive();
                    }
                });
            }

            if (!ctrls.grpSel.__qdInlineBound) {
                ctrls.grpSel.__qdInlineBound = true;
                ctrls.grpSel.addEventListener('change', () => {
                    if (isHydratingEdit) return;
                    setTimeout(() => {
                        const freshBody = document.getElementById('modal-body');
                        const freshCtrls = findLogModalControls(freshBody);
                        if (freshCtrls) syncInlineQdVisibility(freshBody, freshCtrls, false);
                    }, 10);
                });
            }

            // Chế độ Chỉnh sửa bản ghi cũ (hỗ trợ cả v3 lẫn v2)
            if (editLogObj && editLogObj.qdCalc) {
                const q = editLogObj.qdCalc;
                const mappedKey = q.itemKey || LEGACY_KEY_MAP[q.ruleKey] || DEFAULT_ITEM_BY_LOG_GROUP[editLogObj.group] || 'g1_cham';
                const info = getItemInfo(mappedKey);

                isHydratingEdit = true;
                try {
                    activeEditLogId = editLogObj.id;
                    activeGroupId = info.group.id;
                    activeItemKey = info.item.key;
                    savedInlineDraft = {
                        groupId: info.group.id,
                        itemKey: info.item.key,
                        className: q.className || '',
                        subject: q.subject || '',
                        note: q.note || '',
                        qty: q.qty !== undefined ? q.qty : (q.totalPapers !== undefined ? q.totalPapers : info.item.defaultQty),
                        gradersCount: q.gradersCount || info.item.defaultGraders || 1,
                        rounds: q.rounds || info.item.defaultRounds || 1,
                        customRate: q.rate !== undefined ? q.rate : (info.item.manualRate ? '' : info.item.rate),
                        decisionNo: q.decisionNo || '',
                        proofUrl: q.proofUrl || ''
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

            // Hỗ trợ mở thẳng đúng nhóm từ 4 thẻ "Kê khai nhanh 1 chạm"
            if (pendingForceGroup) {
                const fg = pendingForceGroup;
                pendingForceGroup = null;
                if (Array.from(ctrls.grpSel.options).some(o => o.value === fg)) {
                    isHydratingEdit = true;
                    try {
                        ctrls.grpSel.value = fg;
                    } finally {
                        isHydratingEdit = false;
                    }
                    if (!CONVERT_GROUPS.has(fg)) {
                        try { ctrls.grpSel.dispatchEvent(new Event('change')); } catch (e) {}
                        if (typeof window.onLogGroupChange === 'function') {
                            try { window.onLogGroupChange(); } catch (e) {}
                        }
                    }
                }
            }

            syncInlineQdVisibility(body, ctrls, false);
        }

        // =====================================================================
        // 7. XỬ LÝ LINK, TẢI TỆP (TỰ NÉN ẢNH) & LỚP PHỦ XEM TRƯỚC ĐỘC LẬP
        // =====================================================================
        function qdRefreshUrlPreview() {
            const wrap = document.getElementById('qd-url-preview');
            const inp = document.getElementById('qd-proof-url');
            if (!wrap || !inp) return;
            const raw = (inp.value || '').trim();
            if (!raw) { wrap.innerHTML = ''; return; }
            const safe = sanitizeHttpUrl(raw);
            wrap.innerHTML = safe
                ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer" class="qd-proof-chip">↗ Mở kiểm tra Link QĐ/DS</a>`
                : `<span style="color:#DC2626; font-weight:700;">⚠️ Link cần bắt đầu bằng https:// hoặc http://</span>`;
        }

        function readFileAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('Không đọc được tệp'));
                reader.readAsDataURL(file);
            });
        }

        function compressImageFile(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onerror = () => reject(new Error('Không đọc được ảnh'));
                reader.onload = () => {
                    const img = new Image();
                    img.onerror = () => resolve(String(reader.result || ''));
                    img.onload = () => {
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
                        resolve(canvas.toDataURL('image/jpeg', IMG_JPEG_QUALITY));
                    };
                    img.src = String(reader.result || '');
                };
                reader.readAsDataURL(file);
            });
        }

        async function qdHandleFileChange(ev) {
            const input = ev && ev.target;
            const file = input && input.files && input.files[0];
            if (!file) return;

            try {
                let dataUrl = '';
                let finalType = file.type || 'application/octet-stream';
                if (/^image\//i.test(finalType)) {
                    showToast('⏳ Đang nén gọn ảnh chụp để đồng bộ nhanh...');
                    dataUrl = await compressImageFile(file);
                    finalType = 'image/jpeg';
                } else {
                    if (file.size > MAX_FILE_BYTES) {
                        showToast(`⚠️ Tệp nặng ${formatBytes(file.size)} (> 900 KB). Hãy tải lên Google Drive rồi dán Link ở ô bên trái!`);
                        input.value = '';
                        return;
                    }
                    dataUrl = await readFileAsDataUrl(file);
                }

                const estBytes = Math.round((dataUrl.length * 3) / 4);
                if (estBytes > MAX_FILE_BYTES) {
                    showToast(`⚠️ Sau khi nén tệp vẫn nặng ${formatBytes(estBytes)} (> 900 KB). Vui lòng dùng Link Google Drive!`);
                    input.value = '';
                    return;
                }

                stagedFile = { name: file.name, type: finalType, size: estBytes, dataUrl };
                qdRefreshFileChip();
                showToast(`✅ Đã đính kèm tệp: ${file.name} (${formatBytes(estBytes)})`);
            } catch (err) {
                console.error('[addon-quydoi.js v3.0] Lỗi tải tệp:', err);
                showToast('Không thể đính kèm tệp này. Thầy thử lại hoặc dán Link Google Drive nhé!');
            }
        }

        function qdRefreshFileChip() {
            const wrap = document.getElementById('qd-file-chip-wrap');
            if (!wrap) return;
            if (!stagedFile) {
                wrap.innerHTML = 'Ảnh chụp tự nén gọn; tệp PDF/Word &le; 900 KB (tệp nặng hơn nên tải lên Google Drive rồi dán Link).';
                return;
            }
            wrap.innerHTML = `
                <div class="qd-file-chip">
                    <span>📎 ${esc(stagedFile.name)} (${formatBytes(stagedFile.size)})</span>
                    <button type="button" class="btn btn-sm" style="padding:1px 6px; font-size:10.5px;" onclick="qdPreviewStagedFile()">👁 Xem</button>
                    <button type="button" class="btn btn-sm" style="padding:1px 6px; font-size:10.5px;" onclick="qdClearFile()">✕ Gỡ</button>
                </div>
            `;
        }

        function qdClearFile() {
            stagedFile = null;
            const inp = document.getElementById('qd-file-input');
            if (inp) inp.value = '';
            qdRefreshFileChip();
        }

        function ensurePreviewOverlayDOM() {
            let ov = document.getElementById('qd-file-preview-overlay');
            if (ov) return ov;
            ov = document.createElement('div');
            ov.id = 'qd-file-preview-overlay';
            ov.className = 'qd-preview-overlay no-print';
            ov.onclick = function (ev) { if (ev.target === ov) qdClosePreview(); };
            ov.innerHTML = `
                <div class="qd-preview-box">
                    <div class="qd-preview-head">
                        <strong id="qd-preview-title" style="font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Xem trước</strong>
                        <div style="display:flex; gap:6px;">
                            <a id="qd-preview-dl" class="btn btn-sm btn-green" style="text-decoration:none;">⬇ Tải xuống</a>
                            <button type="button" class="btn btn-sm" onclick="qdClosePreview()">Đóng</button>
                        </div>
                    </div>
                    <div class="qd-preview-body" id="qd-preview-body"></div>
                </div>
            `;
            document.body.appendChild(ov);
            return ov;
        }

        function openPreviewWithData(name, type, dataUrl) {
            if (!dataUrl) {
                showToast('Chưa có dữ liệu tệp đính kèm để xem trước.');
                return;
            }
            const ov = ensurePreviewOverlayDOM();
            const titleEl = document.getElementById('qd-preview-title');
            const dlEl = document.getElementById('qd-preview-dl');
            const bodyEl = document.getElementById('qd-preview-body');

            if (titleEl) titleEl.textContent = name || 'Tệp Quyết định / DS phân công';
            if (dlEl) {
                dlEl.style.display = 'inline-flex';
                dlEl.href = dataUrl;
                dlEl.download = name || 'quyet-dinh';
            }

            const isImg = /^image\//i.test(type || '') || /^data:image\//i.test(dataUrl);
            const isPdf = /pdf/i.test(type || '') || /^data:application\/pdf/i.test(dataUrl);
            if (bodyEl) {
                if (isImg) {
                    bodyEl.innerHTML = `<img src="${dataUrl}" alt="${esc(name || 'Minh chứng')}">`;
                } else if (isPdf) {
                    bodyEl.innerHTML = `<iframe src="${dataUrl}" title="${esc(name || 'PDF')}"></iframe>`;
                } else {
                    bodyEl.innerHTML = `
                        <div style="text-align:center; padding:24px; color:#334155;">
                            <div style="font-size:36px; margin-bottom:8px;">📄</div>
                            <div style="font-weight:700; margin-bottom:6px;">${esc(name || 'Tệp đính kèm')}</div>
                            <div style="font-size:12.5px; color:#64748B;">Trình duyệt không xem trực tiếp định dạng này. Bấm <strong>⬇ Tải xuống</strong> để mở xem nhé!</div>
                        </div>
                    `;
                }
            }
            ov.classList.add('open');
        }

        function qdPreviewStagedFile() {
            if (!stagedFile) return;
            openPreviewWithData(stagedFile.name, stagedFile.type, stagedFile.dataUrl);
        }

        function qdPreviewExistingLogFile(logId) {
            const st = getState();
            const lg = (st && Array.isArray(st.logs)) ? st.logs.find(l => l && l.id === logId) : null;
            if (!lg || !lg.qdCalc || !lg.qdCalc.proofFileData) {
                showToast('Không tìm thấy tệp đính kèm trong bản ghi này.');
                return;
            }
            openPreviewWithData(lg.qdCalc.proofFileName, lg.qdCalc.proofFileType, lg.qdCalc.proofFileData);
        }

        function qdClosePreview() {
            const ov = document.getElementById('qd-file-preview-overlay');
            if (ov) ov.classList.remove('open');
            const bodyEl = document.getElementById('qd-preview-body');
            if (bodyEl) bodyEl.innerHTML = '';
        }

        // =====================================================================
        // 8. LƯU BẢN KÊ KHAI VÀO state.logs (ĐÃ VÁ SẠCH LỖI `const status`)
        // =====================================================================
        function qdSaveEntry(keepOpenForNext) {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const ctrls = findLogModalControls(document.getElementById('modal-body'));
            const gvId = (canSelectAnyLecturer() && ctrls && ctrls.gvEl && ctrls.gvEl.value)
                ? ctrls.gvEl.value
                : u.id;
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
                showToast('Vui lòng nhập Tên lớp / Đợt công tác!');
                const el = document.getElementById('qd-class');
                if (el) el.focus();
                return;
            }
            if (rawUrl && !proofUrl) {
                showToast('Đường link minh chứng chưa hợp lệ (cần dạng https://...).');
                return;
            }

            const calc = computeConversion({
                itemKey: activeItemKey,
                qty: (document.getElementById('qd-qty') || {}).value,
                gradersCount: (document.getElementById('qd-graders') || {}).value,
                rounds: (document.getElementById('qd-rounds') || {}).value,
                customRate: (document.getElementById('qd-rate') || {}).value
            });

            if (calc.item.manualRate && calc.rate <= 0) {
                showToast('Vui lòng nhập định mức (> 0) cho mục để trống trong tệp PDF!');
                const el = document.getElementById('qd-rate');
                if (el) el.focus();
                return;
            }
            if (calc.qty <= 0 || calc.personalHours <= 0) {
                showToast(`Vui lòng nhập ${calc.item.qtyLabel} lớn hơn 0!`);
                const el = document.getElementById('qd-qty');
                if (el) el.focus();
                return;
            }

            // Mọi đầu việc Tự nhập giờ cá nhân được tự động ghi nhận ngay (không cần phê duyệt)
            const status = 'Đã duyệt';
            const category = calc.item.logGroup;

            const detailParts = [
                `[${calc.group.stt}] ${calc.item.title}`,
                `Lớp: ${className}`
            ];
            if (subject) detailParts.push(subject);
            if (note) detailParts.push(note);
            const detailText = detailParts.join(' — ');

            const qdCalc = {
                version: 3,
                regulation: 'QCCTNB 2026 TCT Gia Lai',
                groupId: calc.group.id,
                groupStt: calc.group.stt,
                groupName: calc.group.name,
                itemKey: calc.item.key,
                itemTitle: calc.item.title,
                unit: calc.item.unit,
                mode: calc.item.mode,
                examCategory: category,
                className,
                subject,
                examDate: date,
                note,
                qty: calc.qty,
                totalPapers: calc.qty, // tương thích ngược với bộ đọc v2
                gradersCount: calc.gradersCount,
                rounds: calc.rounds,
                rate: calc.rate,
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
            autoApproveAllPersonalLogs(false);
            patchHeadNotifNoLogApproval();
            renderQdSummaryPanel();
            enhanceLogsTableRows();
            if (typeof window.renderDashboard === 'function') {
                try { window.renderDashboard(); } catch (e) {}
            }

            const msg = activeEditLogId
                ? `✅ Đã cập nhật ${fmtNumVN(calc.personalHours, 2)} tiết quy đổi (${className})!`
                : `✅ Đã lưu & tự động ghi nhận ${fmtNumVN(calc.personalHours, 2)} tiết quy đổi (${className})!`;

            if (keepOpenForNext && !activeEditLogId) {
                showToast(msg + ' Giữ nguyên QĐ/tệp đính kèm để nhập tiếp.');
                const clsEl = document.getElementById('qd-class');
                const subEl = document.getElementById('qd-subject');
                const nEl = document.getElementById('qd-note');
                if (clsEl) { clsEl.value = ''; clsEl.focus(); }
                if (subEl) subEl.value = '';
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

        // =====================================================================
        // 9. XUẤT EXCEL (.XLS) TOÀN BỘ 11 NHÓM GIỜ QUY ĐỔI (QCCTNB 2026)
        // =====================================================================
        function qdExportExcel() {
            const st = getState();
            const u = getCurrentUser();
            if (!st || !u) return;

            const filterGvEl = document.getElementById('log-filter-gv');
            const canAll = canSelectAnyLecturer();
            const scopeGv = (canAll && filterGvEl) ? (filterGvEl.value || 'ALL') : u.id;
            const coreLecturers = getCoreLecturers();
            const coreMap = {};
            coreLecturers.forEach(l => { coreMap[l.id] = l.name; });

            const rows = (st.logs || []).filter(lg => {
                if (!lg || !CONVERT_GROUPS.has(lg.group)) return false;
                if (!coreMap[lg.gvId]) return false;
                if (scopeGv !== 'ALL' && lg.gvId !== scopeGv) return false;
                return true;
            });

            if (!rows.length) {
                showToast('Chưa có bản ghi Giờ quy đổi nào để xuất Excel.');
                return;
            }

            let sumPersonal = 0;
            const bodyRows = rows.map((lg, i) => {
                const q = lg.qdCalc || {};
                const hrs = getLogHours(lg);
                sumPersonal += hrs;
                const grpLabel = q.groupName || lg.group;
                const itemLabel = q.itemTitle || q.ruleLabel || 'Nhập thủ công';
                const qtyVal = q.qty !== undefined ? q.qty : (q.totalPapers !== undefined ? q.totalPapers : '');
                const rateVal = q.rate !== undefined ? q.rate : (q.factor !== undefined ? q.factor : '');
                return `
                    <tr>
                        <td style="text-align:center;">${i + 1}</td>
                        <td style="text-align:center;">${esc(q.examDate || lg.date || '')}</td>
                        <td>${esc(coreMap[lg.gvId] || lg.gvId)}</td>
                        <td>${esc(grpLabel)}</td>
                        <td>${esc(itemLabel)}</td>
                        <td>${esc(q.className || '')}</td>
                        <td>${esc(q.subject || lg.detail || '')}</td>
                        <td style="text-align:right;">${qtyVal !== '' ? esc(String(qtyVal).replace('.', ',')) : ''}</td>
                        <td style="text-align:right;">${q.gradersCount !== undefined ? esc(String(q.gradersCount)) : ''}</td>
                        <td style="text-align:right;">${q.rounds !== undefined ? esc(String(q.rounds)) : ''}</td>
                        <td style="text-align:right;">${rateVal !== '' ? esc(String(rateVal).replace('.', ',')) : ''}</td>
                        <td>${esc(q.formulaText || '')}</td>
                        <td style="text-align:right; font-weight:bold;">${esc(String(hrs).replace('.', ','))}</td>
                        <td style="text-align:right;">${q.totalTeamHours !== undefined ? esc(String(q.totalTeamHours).replace('.', ',')) : ''}</td>
                        <td>${esc(q.decisionNo || lg[schema.docNoKey] || '')}</td>
                        <td>${esc(q.proofUrl || lg[schema.proofUrlKey] || '')}</td>
                        <td>${esc(q.proofFileName || '')}</td>
                        <td style="text-align:center;">Đã ghi nhận</td>
                    </tr>
                `;
            }).join('');

            const excelHtml = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                <head><meta charset="utf-8"><style>
                    table { border-collapse: collapse; font-family: "Times New Roman", serif; font-size: 12pt; }
                    th, td { border: 1px solid #000; padding: 5px 7px; vertical-align: middle; }
                    th { background: #F1F5F9; font-weight: bold; text-align: center; }
                </style></head>
                <body>
                    <h3 style="text-align:center; margin-bottom:4px;">BẢNG KÊ 11 NHÓM GIỜ QUY ĐỔI (QCCTNB 2026 — TRƯỜNG CHÍNH TRỊ TỈNH GIA LAI)</h3>
                    <p style="text-align:center; margin-top:0;">Khoa Xây dựng Đảng — Năm công tác 2027</p>
                    <table>
                        <thead>
                            <tr>
                                <th>STT</th>
                                <th>Ngày</th>
                                <th>Giảng viên</th>
                                <th>Nhóm nhiệm vụ</th>
                                <th>Công việc / Chức danh</th>
                                <th>Lớp / Đợt</th>
                                <th>Nội dung chi tiết</th>
                                <th>Số lượng</th>
                                <th>Số người</th>
                                <th>Số lượt</th>
                                <th>Định mức</th>
                                <th>Công thức tính</th>
                                <th>Tiết quy đổi cá nhân</th>
                                <th>Tổng giờ cả nhóm</th>
                                <th>Số QĐ / DS phân công</th>
                                <th>Link minh chứng</th>
                                <th>Tệp đính kèm</th>
                                <th>Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bodyRows}
                            <tr>
                                <td colspan="12" style="text-align:right; font-weight:bold;">TỔNG CỘNG GIỜ QUY ĐỔI CÁ NHÂN:</td>
                                <td style="text-align:right; font-weight:bold;">${esc(String(Math.round(sumPersonal * 100) / 100).replace('.', ','))}</td>
                                <td colspan="5"></td>
                            </tr>
                        </tbody>
                    </table>
                </body>
                </html>
            `;

            const blob = new Blob(['\uFEFF' + excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Gio_Quy_Doi_QCCTNB_2026_TCT_GiaLai_${formatDateLocalISO(new Date())}.xls`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            showToast(`✅ Đã xuất Excel (${rows.length} bản ghi • ${fmtNumVN(sumPersonal, 2)} tiết)!`);
        }

        // =====================================================================
        // 10. GẮN WRAPPER & OBSERVER AN TOÀN
        // =====================================================================
        // 10. GẮN WRAPPER, TẮT DUYỆT GIỜ TỰ NHẬP & OBSERVER AN TOÀN
        // =====================================================================
        function resetModalStateOnClose() {
            setModalWideQd(false);
            isInlineQdActive = false;
            activeEditLogId = null;
            pendingEditLogObj = null;
            pendingForceGroup = null;
            pendingForceItemKey = null;
            savedInlineDraft = null;
            stagedFile = null;
        }

        function installHooks() {
            const origCloseModal = window.closeModal;
            if (typeof origCloseModal === 'function' && !origCloseModal.__wrappedQd) {
                const wrapped = function () {
                    resetModalStateOnClose();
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
                    const res = origSaveLog.apply(this, arguments);
                    // Tự động ghi nhận ngay cho cả NCKH, NCTT, Dự giờ, Thao giảng
                    autoApproveAllPersonalLogs(true);
                    patchHeadNotifNoLogApproval();
                    setTimeout(() => {
                        renderQdSummaryPanel();
                        enhanceLogsTableRows();
                        if (typeof window.renderDashboard === 'function') {
                            try { window.renderDashboard(); } catch (e) {}
                        }
                    }, 30);
                    return res;
                };
                wrappedSave.__wrappedQd = true;
                window.saveLog = wrappedSave;
            }

            // Tắt hẳn chế độ duyệt giờ tự nhập cho Trưởng Khoa (kể cả khi gọi trực tiếp)
            ['toggleLogStatus', 'quickApproveLog'].forEach(fnName => {
                const wrappedNoOp = function () {
                    autoApproveAllPersonalLogs(true);
                    patchHeadNotifNoLogApproval();
                    renderQdSummaryPanel();
                    enhanceLogsTableRows();
                    showToast('✅ Chế độ duyệt giờ tự nhập đã tắt — mọi đầu việc cá nhân tự động ghi nhận ngay.');
                };
                wrappedNoOp.__wrappedQd = true;
                window[fnName] = wrappedNoOp;
            });

            // Ẩn các dòng duyệt giờ tự nhập mỗi khi mở Chuông thông báo
            const origToggleNotif = window.toggleHeadNotif;
            if (typeof origToggleNotif === 'function' && !origToggleNotif.__wrappedQd) {
                const wrappedNotif = function () {
                    const res = origToggleNotif.apply(this, arguments);
                    setTimeout(patchHeadNotifNoLogApproval, 20);
                    return res;
                };
                wrappedNotif.__wrappedQd = true;
                window.toggleHeadNotif = wrappedNotif;
            }

            ['renderLogs', 'renderAll', 'switchTab', 'deleteLog', 'authDoLogin', 'authLogout', 'techImpersonateUser'].forEach(fnName => {
                const orig = window[fnName];
                if (typeof orig === 'function' && !orig.__wrappedQd) {
                    const wrapped = function () {
                        const res = orig.apply(this, arguments);
                        syncLogsPageBackground();
                        setTimeout(() => {
                            autoApproveAllPersonalLogs(false);
                            patchHeadNotifNoLogApproval();
                            renderQdSummaryPanel();
                            enhanceLogsTableRows();
                        }, 25);
                        return res;
                    };
                    wrapped.__wrappedQd = true;
                    window[fnName] = wrapped;
                }
            });

            const modalEl = document.getElementById('app-modal');
            const modalBody = document.getElementById('modal-body');
            if (modalEl && typeof MutationObserver !== 'undefined') {
                const obsModal = new MutationObserver(() => {
                    if (isModalMutating) return;
                    if (!modalEl.classList.contains('open')) {
                        if (isInlineQdActive || activeEditLogId || document.querySelector('#app-modal .qd-modal-wide')) {
                            resetModalStateOnClose();
                        }
                        return;
                    }
                    clearTimeout(modalCheckTimer);
                    modalCheckTimer = setTimeout(() => {
                        const b = document.getElementById('modal-body');
                        const ctrls = findLogModalControls(b);
                        if (!ctrls) return;
                        if (!ctrls.grpSel.__qdInlineBound) {
                            const editObj = pendingEditLogObj;
                            pendingEditLogObj = null;
                            attachInlineQdToLogModal(editObj);
                        }
                    }, 20);
                });
                obsModal.observe(modalEl, { attributes: true, attributeFilter: ['class'] });
                if (modalBody) obsModal.observe(modalBody, { childList: true });
            }

            const tbody = document.getElementById('logs-table-body');
            if (tbody && typeof MutationObserver !== 'undefined') {
                const obs = new MutationObserver(() => {
                    if (isEnhancingLogs || isFilteringRows) return;
                    clearTimeout(logsObserverTimer);
                    logsObserverTimer = setTimeout(() => {
                        renderQdSummaryPanel();
                        enhanceLogsTableRows();
                    }, 35);
                });
                obs.observe(tbody, { childList: true });
            }

            // Luôn ẩn mục duyệt giờ tự nhập trên Chuông khi danh sách chuông thay đổi
            const notifList = document.getElementById('head-notif-list');
            if (notifList && typeof MutationObserver !== 'undefined') {
                const obsBell = new MutationObserver(() => {
                    if (!isPatchingBell) setTimeout(patchHeadNotifNoLogApproval, 20);
                });
                obsBell.observe(notifList, { childList: true });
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

        function openQuyDoiModal(itemKeyOrLegacy, editLogObj) {
            if (editLogObj && editLogObj.qdCalc) {
                pendingEditLogObj = editLogObj;
            } else if (itemKeyOrLegacy) {
                pendingForceItemKey = ITEM_LOOKUP[itemKeyOrLegacy]
                    ? itemKeyOrLegacy
                    : (LEGACY_KEY_MAP[itemKeyOrLegacy] || 'g1_cham');
            }
            if (typeof window.openLogModal === 'function') {
                window.openLogModal();
            }
        }

        Object.assign(window, {
            openQuyDoiModal,
            qdOpenQuickModal,
            qdSetMainCategory,
            qdOnSearchInput,
            qdOnSortChange,
            qdClearAllFilters,
            qdToggleBreakdown,
            qdOnGroupSelect,
            qdOnItemSelect,
            qdPickQtyPreset,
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
            qdQuickFilterExamLogs,
            qdOpenRefTable
        });

        installHooks();
        // Đồng bộ ngay trạng thái "Đã ghi nhận" cho các bản ghi cũ còn "Chờ duyệt"
        autoApproveAllPersonalLogs(true);
        patchHeadNotifNoLogApproval();
        ensureButtonsAndPanelDOM();
        renderQdSummaryPanel();
        enhanceLogsTableRows();

        console.info(`[addon-quydoi.js] v${VERSION_TAG} FULL (QCCTNB 2026 — Tắt duyệt giờ tự nhập & Thiết kế lại trang Tự nhập) đã kích hoạt.`);
    }

    try {
        if (document.readyState === 'complete') {
            setTimeout(initQuyDoiAddon, 30);
        } else {
            window.addEventListener('load', function () {
                setTimeout(initQuyDoiAddon, 40);
            });
        }
    } catch (err) {
        console.error('[addon-quydoi.js v4.0] Lỗi nạp gói mở rộng:', err);
    }
})();