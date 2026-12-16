"""
Deep 4-Tier Context Provider for Clippy AI (TechEdu Learning Hub).

Tier 1: Course Syllabus + Previous/Current/Next Lesson awareness
Tier 2: Personalized Student Context (enrollments, progress, mistakes, exams, learning path, XP/badges)
Tier 3: TechEdu System Catalog (active courses, published coding problems, platform routes/features)
Tier 4: Lightweight Intent Router to selectively inject only relevant context blocks (keeping latency low for Voice Tutor)
"""

import re
import unicodedata
from typing import Any, Dict, List, Optional

from psycopg2.extras import RealDictCursor

import db


def _strip_html(text: Optional[str]) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"<[^>]+>", " ", str(text))
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def _normalize_vi(text: str) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFD", text.lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.replace("đ", "d")
    return re.sub(r"\s+", " ", s).strip()


def _has_any(norm_q: str, keywords: List[str]) -> bool:
    return any(kw in norm_q for kw in keywords)


def detect_intents(
    question: str,
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> Dict[str, bool]:
    """Tier 4: Fast keyword/regex intent classifier (~<1ms)."""
    norm_q = _normalize_vi(question)

    syllabus_full = _has_any(
        norm_q,
        [
            "bai sau",
            "bai tiep theo",
            "bai ke tiep",
            "bai truoc",
            "bai vua hoc",
            "chuong",
            "muc luc",
            "danh sach bai",
            "khoa nay co may bai",
            "con bao nhieu bai",
            "hoc gi tiep",
            "tiep theo hoc gi",
            "next lesson",
            "previous lesson",
            "syllabus",
            "lo trinh khoa",
        ],
    )

    student_progress = _has_any(
        norm_q,
        [
            "tien do",
            "hoc den dau",
            "hoan thanh bao nhieu",
            "khoa hoc cua toi",
            "khoa toi dang hoc",
            "toi dang hoc",
            "hom nay hoc gi",
            "nen hoc gi",
            "lo trinh cua toi",
            "lo trinh hoc",
            "muc tieu",
            "bai tiep theo cua toi",
            "my progress",
        ],
    )

    student_mistakes = _has_any(
        norm_q,
        [
            "loi sai",
            "hay sai",
            "diem yeu",
            "yeu phan nao",
            "can on gi",
            "on tap gi",
            "sai o dau",
            "mistake",
            "so tay loi sai",
            "khac phuc",
        ],
    )

    student_exams = _has_any(
        norm_q,
        [
            "diem thi",
            "ket qua thi",
            "bai thi",
            "kiem tra",
            "danh gia nang luc",
            "thi thu",
            "dat hay chua",
            "score",
            "exam",
        ],
    )

    student_gamification = _has_any(
        norm_q,
        [
            "xp",
            "kinh nghiem",
            "huy hieu",
            "badge",
            "cap do",
            "level",
            "thanh tich",
            "bang xep hang",
            "rank",
            "len cap",
            "chuoi ngay",
        ],
    )

    catalog_and_nav = _has_any(
        norm_q,
        [
            "khoa hoc nao",
            "co nhung khoa",
            "danh sach khoa",
            "he thong",
            "techedu",
            "tinh nang",
            "o dau",
            "vao dau",
            "cach dung",
            "huong dan su dung",
            "luyen code",
            "lap trinh",
            "coding",
            "thuc hanh",
            "cong dong",
            "lop hoc",
            "phong thi",
            "tu van khoa",
            "goi y khoa",
        ],
    )

    # Also treat general "what should I learn next?" when outside a lesson as progress + catalog
    wants_personal = bool(
        user_id is not None
        and (
            student_progress
            or student_mistakes
            or student_exams
            or student_gamification
            or (lesson_id is None and syllabus_full)
        )
    )

    return {
        "syllabus_compact": bool(course_id is not None or lesson_id is not None),
        "syllabus_full": bool((course_id is not None or lesson_id is not None) and syllabus_full),
        "student_progress": bool(user_id is not None and (student_progress or (lesson_id is None and syllabus_full))),
        "student_mistakes": bool(user_id is not None and (student_mistakes or student_progress)),
        "student_exams": bool(user_id is not None and student_exams),
        "student_gamification": bool(user_id is not None and student_gamification),
        "student_summary": bool(user_id is not None and not wants_personal and lesson_id is None),
        "catalog": bool(catalog_and_nav or lesson_id is None),
        "coding_catalog": bool(
            _has_any(norm_q, ["luyen code", "lap trinh", "coding", "thuat toan", "python", "java", "c++", "bai tap code"])
        ),
    }


def build_syllabus_context(
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
    include_full_list: bool = False,
) -> str:
    """Tier 1: Course syllabus + exact previous/current/next lesson details."""
    if course_id is None and lesson_id is None:
        return ""

    try:
        with db.get_conn() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                resolved_course_id = course_id
                if resolved_course_id is None and lesson_id is not None:
                    cur.execute("SELECT course_id FROM lessons WHERE id = %s", (lesson_id,))
                    row = cur.fetchone()
                    if row:
                        resolved_course_id = row["course_id"]

                if resolved_course_id is None:
                    return ""

                cur.execute(
                    """
                    SELECT id, title, category, level, description
                    FROM courses
                    WHERE id = %s
                    """,
                    (resolved_course_id,),
                )
                course = cur.fetchone()

                cur.execute(
                    """
                    SELECT id, title, chapter_title, description, content, content_markdown,
                           order_index, lesson_type, is_published
                    FROM lessons
                    WHERE course_id = %s
                      AND (is_published IS NULL OR is_published = TRUE)
                    ORDER BY COALESCE(order_index, id) ASC, id ASC
                    """,
                    (resolved_course_id,),
                )
                lessons = cur.fetchall()
    except Exception as exc:
        print(f"[ContextProvider] Tier 1 syllabus error: {exc}")
        return ""

    if not lessons:
        return ""

    lines: List[str] = []
    if course:
        meta = " | ".join(p for p in [course.get("category"), course.get("level")] if p)
        lines.append(
            f"Khóa học hiện tại: {course['title']}"
            + (f" ({meta})" if meta else "")
            + f" — Tổng cộng {len(lessons)} bài học."
        )

    current_idx = None
    if lesson_id is not None:
        for idx, l in enumerate(lessons):
            if l["id"] == lesson_id:
                current_idx = idx
                break

    if current_idx is not None:
        curr = lessons[current_idx]
        curr_ch = f" [{curr['chapter_title']}]" if curr.get("chapter_title") else ""
        lines.append(f"- Bài đang học ({current_idx + 1}/{len(lessons)}): {curr['title']}{curr_ch}")

        if current_idx > 0:
            prev_l = lessons[current_idx - 1]
            prev_ch = f" [{prev_l['chapter_title']}]" if prev_l.get("chapter_title") else ""
            lines.append(f"- Bài trước đó ({current_idx}/{len(lessons)}): {prev_l['title']}{prev_ch}")
        else:
            lines.append("- Bài trước đó: Đây là bài đầu tiên của khóa học.")

        if current_idx + 1 < len(lessons):
            nxt = lessons[current_idx + 1]
            nxt_ch = f" [{nxt['chapter_title']}]" if nxt.get("chapter_title") else ""
            nxt_preview = _strip_html(nxt.get("description") or nxt.get("content_markdown") or nxt.get("content"))
            if len(nxt_preview) > 280:
                nxt_preview = nxt_preview[:280].rsplit(" ", 1)[0] + "..."
            lines.append(
                f"- Bài tiếp theo ({current_idx + 2}/{len(lessons)}): {nxt['title']}{nxt_ch}"
                + (f" — Tóm tắt nội dung: {nxt_preview}" if nxt_preview else "")
            )
        else:
            lines.append("- Bài tiếp theo: Đây là bài cuối cùng của khóa học.")

    if include_full_list or current_idx is None:
        lines.append("Mục lục các bài học trong khóa:")
        for idx, l in enumerate(lessons[:30], start=1):
            marker = " ← (Đang học)" if idx - 1 == current_idx else ""
            ch = f"[{l['chapter_title']}] " if l.get("chapter_title") else ""
            lines.append(f"  {idx}. {ch}{l['title']}{marker}")
        if len(lessons) > 30:
            lines.append(f"  ... và {len(lessons) - 30} bài học khác.")

    return "\n".join(lines)


def build_student_context(
    user_id: Optional[int],
    include_progress: bool = True,
    include_mistakes: bool = False,
    include_exams: bool = False,
    include_gamification: bool = False,
    compact_only: bool = False,
) -> str:
    """Tier 2: Personalized student context queried live from PostgreSQL."""
    if user_id is None:
        return ""

    sections: List[str] = []

    try:
        with db.get_conn() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                # 1. Enrolled courses + completion progress + next unfinished lesson
                if include_progress or compact_only:
                    try:
                        cur.execute(
                            """
                            SELECT c.id, c.title,
                                   COUNT(DISTINCT l.id) AS total_lessons,
                                   COUNT(DISTINCT lc.lesson_id) AS completed_lessons
                            FROM enrollments e
                            JOIN courses c ON c.id = e.course_id
                            LEFT JOIN lessons l
                              ON l.course_id = c.id AND (l.is_published IS NULL OR l.is_published = TRUE)
                            LEFT JOIN lesson_completions lc
                              ON lc.course_id = c.id AND lc.user_id = e.user_id AND lc.lesson_id = l.id
                            WHERE e.user_id = %s
                            GROUP BY c.id, c.title, e.enrolled_at
                            ORDER BY e.enrolled_at DESC
                            LIMIT 6
                            """,
                            (user_id,),
                        )
                        enrolled = cur.fetchall()
                        if enrolled:
                            prog_lines = ["Tiến độ các khóa học học viên đã đăng ký:"]
                            for row in enrolled:
                                total = int(row["total_lessons"] or 0)
                                done = int(row["completed_lessons"] or 0)
                                pct = round((done / total) * 100) if total > 0 else 0
                                next_hint = ""
                                if not compact_only and total > done:
                                    cur.execute(
                                        """
                                        SELECT l.title
                                        FROM lessons l
                                        WHERE l.course_id = %s
                                          AND (l.is_published IS NULL OR l.is_published = TRUE)
                                          AND NOT EXISTS (
                                              SELECT 1 FROM lesson_completions lc
                                              WHERE lc.user_id = %s AND lc.lesson_id = l.id
                                          )
                                        ORDER BY COALESCE(l.order_index, l.id) ASC, l.id ASC
                                        LIMIT 1
                                        """,
                                        (row["id"], user_id),
                                    )
                                    nxt_row = cur.fetchone()
                                    if nxt_row:
                                        next_hint = f" | Bài chưa học tiếp theo: {nxt_row['title']}"
                                prog_lines.append(f"- {row['title']}: {done}/{total} bài ({pct}%){next_hint}")
                            sections.append("\n".join(prog_lines))
                        elif not compact_only:
                            sections.append("Tiến độ khóa học: Học viên chưa đăng ký khóa học nào.")
                    except Exception as exc:
                        print(f"[ContextProvider] Enrollments query warning: {exc}")

                # 2. Active Learning Path
                if include_progress and not compact_only:
                    try:
                        cur.execute(
                            """
                            SELECT id, title, status, progress_percent, completed_stages, total_stages, current_stage_order
                            FROM learning_paths
                            WHERE user_id = %s AND UPPER(COALESCE(status, '')) IN ('ACTIVE', 'IN_PROGRESS')
                            ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
                            LIMIT 1
                            """,
                            (user_id,),
                        )
                        lp = cur.fetchone()
                        if lp:
                            lp_line = (
                                f"Lộ trình học cá nhân đang theo: {lp['title']} "
                                f"({lp.get('progress_percent') or 0}%, "
                                f"{lp.get('completed_stages') or 0}/{lp.get('total_stages') or 0} chặng)."
                            )
                            cur.execute(
                                """
                                SELECT stage_order, title, status, skill_group
                                FROM learning_path_stages
                                WHERE path_id = %s
                                ORDER BY stage_order ASC
                                LIMIT 6
                                """,
                                (lp["id"],),
                            )
                            stages = cur.fetchall()
                            if stages:
                                stage_lines = [lp_line]
                                for st in stages:
                                    stage_lines.append(
                                        f"  • Chặng {st['stage_order']}: {st['title']} ({st.get('status') or 'PENDING'})"
                                    )
                                sections.append("\n".join(stage_lines))
                            else:
                                sections.append(lp_line)
                    except Exception as exc:
                        print(f"[ContextProvider] LearningPath query warning: {exc}")

                # 3. Unresolved Student Mistakes
                if include_mistakes and not compact_only:
                    try:
                        cur.execute(
                            """
                            SELECT title, subject_name, mistake_type, occurrence_count, status, short_description
                            FROM student_mistakes
                            WHERE user_id = %s
                              AND UPPER(COALESCE(status, 'OPEN')) NOT IN ('RESOLVED', 'MASTERED')
                              AND (hidden_from_main IS NULL OR hidden_from_main = FALSE)
                            ORDER BY COALESCE(priority_score, 0) DESC, occurrence_count DESC NULLS LAST, last_occurred_at DESC NULLS LAST
                            LIMIT 5
                            """,
                            (user_id,),
                        )
                        mistakes = cur.fetchall()
                        if mistakes:
                            m_lines = ["Các lỗi sai / điểm yếu học viên cần ôn tập (từ Sổ tay lỗi sai):"]
                            for m in mistakes:
                                subj = f"[{m['subject_name']}] " if m.get("subject_name") else ""
                                cnt = f" (sai {m['occurrence_count']} lần)" if m.get("occurrence_count") else ""
                                desc = _strip_html(m.get("short_description"))
                                m_lines.append(f"- {subj}{m['title']}{cnt}" + (f": {desc[:120]}" if desc else ""))
                            sections.append("\n".join(m_lines))
                        else:
                            sections.append("Sổ tay lỗi sai: Hiện chưa có lỗi sai nào chưa khắc phục.")
                    except Exception as exc:
                        print(f"[ContextProvider] Mistakes query warning: {exc}")

                # 4. Recent Exam Results
                if include_exams and not compact_only:
                    try:
                        cur.execute(
                            """
                            SELECT exam_title, score, correct_answers, total_questions, is_passed, completed_at
                            FROM exam_results
                            WHERE user_id = %s
                            ORDER BY completed_at DESC NULLS LAST, id DESC
                            LIMIT 4
                            """,
                            (user_id,),
                        )
                        exams = cur.fetchall()
                        if exams:
                            e_lines = ["Kết quả các bài thi / đánh giá gần đây của học viên:"]
                            for ex in exams:
                                passed_str = "Đạt" if ex.get("is_passed") else "Chưa đạt"
                                e_lines.append(
                                    f"- {ex.get('exam_title') or 'Bài thi'}: {ex.get('score') or 0} điểm "
                                    f"({ex.get('correct_answers') or 0}/{ex.get('total_questions') or 0} câu đúng, {passed_str})"
                                )
                            sections.append("\n".join(e_lines))
                        else:
                            sections.append("Kết quả thi: Học viên chưa hoàn thành bài thi nào.")
                    except Exception as exc:
                        print(f"[ContextProvider] Exams query warning: {exc}")

                # 5. Gamification: XP, Level, Badges
                if include_gamification and not compact_only:
                    try:
                        cur.execute(
                            "SELECT COALESCE(SUM(xp_amount), 0) AS total_xp FROM user_xp_logs WHERE user_id = %s",
                            (user_id,),
                        )
                        xp_row = cur.fetchone()
                        total_xp = int((xp_row or {}).get("total_xp") or 0)
                        level = (total_xp // 200) + 1
                        xp_to_next = 200 - (total_xp % 200)

                        cur.execute(
                            """
                            SELECT badge_name
                            FROM user_badges
                            WHERE user_id = %s
                            ORDER BY earned_at DESC NULLS LAST
                            """,
                            (user_id,),
                        )
                        badges = [b["badge_name"] for b in cur.fetchall() if b.get("badge_name")]
                        badge_preview = ", ".join(badges[:4]) if badges else "chưa có"
                        sections.append(
                            f"Thành tích học tập (Gamification): Cấp độ {level} | Tổng {total_xp} XP "
                            f"(cần thêm {xp_to_next} XP để lên cấp {level + 1}) | "
                            f"Đã đạt {len(badges)} huy hiệu ({badge_preview})."
                        )
                    except Exception as exc:
                        print(f"[ContextProvider] Gamification query warning: {exc}")
    except Exception as exc:
        print(f"[ContextProvider] Tier 2 student context error: {exc}")
        return ""

    return "\n\n".join(sections)


def build_catalog_context(include_coding: bool = False) -> str:
    """Tier 3: TechEdu system catalog + platform navigation map."""
    parts: List[str] = []

    try:
        with db.get_conn() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT title, category, level, total_lessons
                    FROM courses
                    WHERE is_active IS NULL OR is_active = TRUE
                    ORDER BY id ASC
                    LIMIT 15
                    """
                )
                courses = cur.fetchall()
                if courses:
                    c_lines = ["Danh sách khóa học hiện có trên TechEdu:"]
                    for c in courses:
                        meta = ", ".join(
                            p
                            for p in [
                                c.get("category"),
                                c.get("level"),
                                f"{c['total_lessons']} bài" if c.get("total_lessons") else None,
                            ]
                            if p
                        )
                        c_lines.append(f"- {c['title']}" + (f" ({meta})" if meta else ""))
                    parts.append("\n".join(c_lines))

                if include_coding:
                    cur.execute(
                        """
                        SELECT title, difficulty
                        FROM coding_problems
                        WHERE UPPER(COALESCE(status, 'PUBLISHED')) = 'PUBLISHED'
                        ORDER BY COALESCE(display_order, id) ASC
                        LIMIT 10
                        """
                    )
                    probs = cur.fetchall()
                    if probs:
                        p_lines = ["Một số bài luyện lập trình (Coding Practice) trên hệ thống:"]
                        for p in probs:
                            diff = f" [{p['difficulty']}]" if p.get("difficulty") else ""
                            p_lines.append(f"- {p['title']}{diff}")
                        parts.append("\n".join(p_lines))
    except Exception as exc:
        print(f"[ContextProvider] Tier 3 catalog error: {exc}")

    parts.append(
        "Các khu vực chức năng chính trên TechEdu Learning Hub (có thể hướng dẫn học viên truy cập):\n"
        "- Khóa học (/courses): Word, Excel, PowerPoint, Lập trình, lý thuyết + thực hành chấm tự động.\n"
        "- Luyện Code (/coding): Bài tập lập trình có chấm test case tự động.\n"
        "- Phòng thi & Đánh giá năng lực (/assessments): Thi thử trắc nghiệm tính giờ + AI phân tích năng lực.\n"
        "- Lộ trình học cá nhân (/learning-path): AI sinh lộ trình theo mục tiêu & kết quả đánh giá.\n"
        "- Sổ tay lỗi sai (/mistakes): Tổng hợp câu sai và bài tập ôn tập khắc phục điểm yếu.\n"
        "- Thành tích học tập (/progress/achievements): XP, Cấp độ, Huy hiệu và Bảng xếp hạng.\n"
        "- Lớp học (/classrooms) và Cộng đồng thảo luận (/community)."
    )

    return "\n\n".join(parts)


def build_enriched_context(
    question: str,
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Build combined 4-tier context string based on detected intents.
    Returns: {"context_text": str, "intents": dict}
    """
    intents = detect_intents(question, course_id=course_id, lesson_id=lesson_id, user_id=user_id)
    blocks: List[str] = []

    if intents["syllabus_compact"]:
        syl = build_syllabus_context(
            course_id=course_id,
            lesson_id=lesson_id,
            include_full_list=intents["syllabus_full"],
        )
        if syl:
            blocks.append("[MỤC LỤC & VỊ TRÍ BÀI HỌC TRONG KHÓA]\n" + syl)

    if (
        intents["student_progress"]
        or intents["student_mistakes"]
        or intents["student_exams"]
        or intents["student_gamification"]
        or intents["student_summary"]
    ):
        stu = build_student_context(
            user_id=user_id,
            include_progress=intents["student_progress"],
            include_mistakes=intents["student_mistakes"],
            include_exams=intents["student_exams"],
            include_gamification=intents["student_gamification"],
            compact_only=intents["student_summary"],
        )
        if stu:
            blocks.append("[HỒ SƠ & TIẾN ĐỘ HỌC TẬP CỦA HỌC VIÊN HIỆN TẠI]\n" + stu)

    if intents["catalog"] or intents["coding_catalog"]:
        cat = build_catalog_context(include_coding=intents["coding_catalog"])
        if cat:
            blocks.append("[THÔNG TIN HỆ THỐNG TECHEDU LEARNING HUB]\n" + cat)

    return {
        "context_text": "\n\n".join(blocks),
        "intents": intents,
    }
