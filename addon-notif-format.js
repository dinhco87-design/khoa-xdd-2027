/**
 * =========================================================================
 * GÓI CẮM RỜI: ĐỊNH DẠNG LẠI THÔNG BÁO CHUÔNG (addon-notif-format.js — v1.0)
 * Khoa Xây dựng Đảng — Trường Chính trị tỉnh Gia Lai (Năm công tác 2027)
 * =========================================================================
 * Tự động chuẩn hóa hiển thị các mục lịch giảng trong #head-notif-list:
 *  - Bỏ nhãn "CT_CU".
 *  - Tiêu đề theo cấu trúc: "Sáng, Thứ 4, 20/01 - B.II, Bài 7. Chiến lược BVTQ..."
 *    (tự kế thừa tên bài gốc cho các buổi "Tiếp theo").
 *  - Dòng phụ viết tắt gọn: "Lớp TCLLCT K5A _ 112 TBT" hoặc "Lớp TCLLCT K5B _ 58 LTT".
 * Không can thiệp logic gốc của index.html hay các addon-*.js khác.
 * =========================================================================
 */
(function () {
    'use strict';

    const VERSION_TAG = '1.0';
    let isFormatting = false;
    let notifObserver = null;

    function normNFC(s) {
        const raw = String(s == null ? '' : s);
        return typeof raw.normalize === 'function' ? raw.normalize('NFC') : raw;
    }

    function guessHpFromText(text) {
        const t = normNFC(text);
        const rm = t.match(/\b([A-E])\.(III|II|IV|I|V)\b/i);
        if (rm) return rm[1].toUpperCase() + '.' + rm[2].toUpperCase();
        if (/chiến lược bảo vệ tổ quốc|bảo vệ tổ quốc|đường lối|kinh tế thị trường|công nghiệp hóa|\bcnh\b|\bhđh\b|đối ngoại|dân tộc.*tôn giáo|quốc phòng.*an ninh|an sinh xã hội/i.test(t)) return 'B.II';
        if (/lịch sử đảng|ra đời.*1930|cách mạng tháng tám|kháng chiến chống pháp|kháng chiến chống mỹ/i.test(t)) return 'B.I';
        if (/xây dựng đảng|tổ chức cơ sở đảng|kiểm tra.*giám sát|kỷ luật đảng|công tác tư tưởng|công tác tổ chức/i.test(t)) return 'C.I';
        if (/mttq|mặt trận tổ quốc|tổ chức chính trị\s*-\s*xã hội|vận động quần chúng/i.test(t)) return 'C.III';
        if (/thực tiễn.*địa phương|tỉnh gia lai/i.test(t)) return 'E.I';
        return '';
    }

    function formatShortClassAndCampus(metaText) {
        let s = normNFC(metaText).replace(/\s+/g, ' ').trim();
        let campusShort = '';
        if (/112\s*tăng\s*bạt\s*hổ|\btbh\b|\btbt\b/i.test(s)) {
            campusShort = '112 TBT';
        } else if (/58\s*lê\s*thánh\s*tôn|\bltt\b/i.test(s)) {
            campusShort = '58_LTT';
        }

        // Tách phần tên lớp trước dấu "•"
        let clsPart = s.split('•')[0].trim();
        clsPart = clsPart
            .replace(/trung\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'TCLLCT')
            .replace(/trung\s*cấp\s*llct/gi, 'TCLLCT')
            .replace(/cao\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'CCLLCT')
            .replace(/cao\s*cấp\s*llct/gi, 'CCLLCT')
            .replace(/sơ\s*cấp\s*lý\s*luận\s*chính\s*trị/gi, 'SCLLCT')
            .replace(/sơ\s*cấp\s*llct/gi, 'SCLLCT')
            .replace(/\s*[-–—]?\s*(?:khóa|khoá|k)\.?\s*(\d+[a-z0-9]*)/gi, (_, code) => ' K' + code.toUpperCase())
            .replace(/\s*[-–—]\s*/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        if (!/^lớp\b/i.test(clsPart) && clsPart) {
            clsPart = 'Lớp ' + clsPart;
        }
        return campusShort ? (clsPart + '_' + campusShort) : clsPart;
    }

    function formatLessonTitle(rawTitle) {
        let s = normNFC(rawTitle).replace(/\s+/g, ' ').trim();
        // Đổi "Bài 7: ..." -> "Bài 7. ..."
        s = s.replace(/^(Bài\s*\d+[a-z]?)\s*:\s*/i, '$1. ');
        return s;
    }

    function findHpAndTitleFromState(ddMm, sessCode, clsHint, rawLesson) {
        const APP = window.KHOA_APP;
        const st = APP && typeof APP.getState === 'function' ? APP.getState() : null;
        let hp = '';
        let lesson = rawLesson;
        if (!st || !Array.isArray(st.schedules)) return { hp: guessHpFromText(rawLesson), lesson: lesson };

        const clsNorm = clsHint.toLowerCase();
        for (let i = 0; i < st.schedules.length; i++) {
            const sc = st.schedules[i];
            if (!sc || !Array.isArray(sc.sessions)) continue;
            const scCls = normNFC(sc.className || '').toLowerCase();
            if (clsNorm && scCls && !scCls.includes(clsNorm.slice(0, 6)) && !clsNorm.includes(scCls.slice(0, 6))) {
                // Vẫn tìm tiếp nếu chưa khớp lớp
                continue;
            }
            for (let j = 0; j < sc.sessions.length; j++) {
                const sess = sc.sessions[j];
                if (!sess || !sess.date) continue;
                const m = String(sess.date).match(/^\d{4}-(\d{2})-(\d{2})/);
                const sDdMm = m ? (m[2] + '/' + m[1]) : '';
                if (sDdMm === ddMm && (sess.session === 'C' ? 'C' : 'S') === sessCode) {
                    const rawHp = String(sc.hp || '').trim();
                    if (rawHp && rawHp.toUpperCase() !== 'CT_CU') hp = rawHp;
                    else if (sc.customHpCode && sc.customHpCode.toUpperCase() !== 'CT_CU') hp = sc.customHpCode;
                    else hp = guessHpFromText([sc.customHpTitle, sc.className, sess.content].join(' '));

                    if (/^tiếp\s*theo$/i.test(String(sess.content || '').trim())) {
                        let k = j;
                        while (k > 0 && /^tiếp\s*theo$/i.test(String((sc.sessions[k] && sc.sessions[k].content) || '').trim())) k--;
                        const parent = String((sc.sessions[k] && sc.sessions[k].content) || '').trim();
                        if (parent && !/^tiếp\s*theo$/i.test(parent)) {
                            lesson = parent + ' (tt)';
                        }
                    } else if (sess.content) {
                        lesson = sess.content;
                    }
                    return { hp: hp, lesson: lesson };
                }
            }
        }
        return { hp: guessHpFromText(rawLesson), lesson: lesson };
    }

    function formatNotifList() {
        if (isFormatting) return;
        const listEl = document.getElementById('head-notif-list');
        if (!listEl) return;

        isFormatting = true;
        try {
            const items = listEl.querySelectorAll('.notif-item');
            let lastResolvedLesson = '';
            let lastResolvedHp = '';

            items.forEach(function (item) {
                const titleEl = item.querySelector('.notif-item-title');
                const metaEl = item.querySelector('.notif-item-meta');
                if (!titleEl) return;

                // 1. Ẩn bỏ badge "CT_CU"
                const badges = item.querySelectorAll('.badge');
                let hasCtCu = false;
                badges.forEach(function (b) {
                    const txt = normNFC(b.textContent || '').trim().toUpperCase();
                    if (txt === 'CT_CU') {
                        hasCtCu = true;
                        b.style.display = 'none';
                    }
                });

                const rawTitle = normNFC(titleEl.textContent || '').trim();
                const rawMeta = metaEl ? normNFC(metaEl.textContent || '').trim() : '';

                // Chỉ định dạng các dòng lịch giảng dạng: "Thứ 4 20/01 (S) — Bài 7: ..."
                const m = rawTitle.match(/^(Thứ\s+\d+|Chủ\s+nhật|CN)\s+(\d{1,2}\/\d{1,2})\s*\(([SC])\)\s*[—\-–]\s*(.+)$/i);
                if (!m) return;

                const dayWord = m[1];
                const ddMm = m[2];
                const sessCode = m[3].toUpperCase();
                const sessLabel = sessCode === 'C' ? 'Chiều' : 'Sáng';
                let lessonText = m[4].trim();

                // Tìm mã HP và tên bài gốc (nếu là "Tiếp theo")
                const metaCls = rawMeta.split('•')[0].trim();
                const resolved = findHpAndTitleFromState(ddMm, sessCode, metaCls, lessonText);
                let hpCode = resolved.hp || lastResolvedHp || guessHpFromText(lessonText);
                if (/^tiếp\s*theo$/i.test(resolved.lesson) && lastResolvedLesson) {
                    lessonText = lastResolvedLesson + ' (tt)';
                } else {
                    lessonText = resolved.lesson || lessonText;
                    if (!/^tiếp\s*theo/i.test(lessonText)) {
                        lastResolvedLesson = formatLessonTitle(lessonText).replace(/\s*\(tt\)$/i, '');
                    }
                }
                if (hpCode) lastResolvedHp = hpCode;

                const cleanLesson = formatLessonTitle(lessonText);
                const hpPart = hpCode ? (hpCode + ', ') : '';
                const newTitle = sessLabel + ', ' + dayWord + ', ' + ddMm + ' - ' + hpPart + cleanLesson;

                if (titleEl.textContent !== newTitle) {
                    titleEl.textContent = newTitle;
                }

                // Viết tắt dòng phụ: "Lớp TCLLCT K5A_112 TBT" hoặc "Lớp TCLLCT K5B_58_LTT"
                if (metaEl && rawMeta) {
                    const newMeta = formatShortClassAndCampus(rawMeta);
                    if (metaEl.textContent !== newMeta) {
                        metaEl.textContent = newMeta;
                    }
                }
            });
        } catch (err) {
            console.warn('[addon-notif-format.js] Lỗi định dạng thông báo:', err);
        } finally {
            isFormatting = false;
        }
    }

    function init() {
        const listEl = document.getElementById('head-notif-list');
        if (listEl && typeof MutationObserver !== 'undefined' && !notifObserver) {
            notifObserver = new MutationObserver(function () {
                if (!isFormatting) setTimeout(formatNotifList, 15);
            });
            notifObserver.observe(listEl, { childList: true, subtree: true });
        }

        if (typeof window.toggleHeadNotif === 'function' && !window.toggleHeadNotif.__nfWrapped) {
            const orig = window.toggleHeadNotif;
            const wrapped = function () {
                const res = orig.apply(this, arguments);
                setTimeout(formatNotifList, 25);
                return res;
            };
            wrapped.__nfWrapped = true;
            window.toggleHeadNotif = wrapped;
        }

        setTimeout(formatNotifList, 300);
        setTimeout(formatNotifList, 1000);
        window.nfGetVersion = function () { return VERSION_TAG; };
        window.nfFormatNow = formatNotifList;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    window.addEventListener('load', function () { setTimeout(init, 150); });
})();