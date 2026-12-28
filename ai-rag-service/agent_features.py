"""
6 Advanced Clippy AI Agent Features for TechEdu Learning Hub:
1. Voice/Text Navigation & Direct Web Actions ([AGENT_ACTION:...])
2. Interactive Socratic Voice Quiz ([QUIZ_CARD:...])
3. Multimodal Screenshot/Error Vision Analysis (Excel/Word/Code)
4. Auto-Generated Flashcard Sets ([FLASHCARD_SET:...])
5. Behavioral Proactive Coach (real student mistakes + lesson context)
6. Step-by-Step Guided Practice ([STEP_GUIDE:...])
"""

import json
import re
import unicodedata
import uuid
from typing import Any, Callable, Dict, List, Optional, Tuple

import requests
from psycopg2.extras import RealDictCursor

import db


def _norm(text: str) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFD", text.lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.replace("đ", "d")
    return re.sub(r"\s+", " ", s).strip()


def _extract_json_block(raw: Optional[str]) -> Optional[Dict[str, Any]]:
    if not raw:
        return None
    text = raw.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
    if fence:
        text = fence.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        return json.loads(text[start : end + 1])
    except Exception:
        return None


def _resolve_adjacent_lessons(course_id: Optional[int], lesson_id: Optional[int]) -> Dict[str, Any]:
    """Fetch course_id, current, previous, and next lesson from PostgreSQL."""
    if course_id is None and lesson_id is None:
        return {}
    try:
        with db.get_conn() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cid = course_id
                if cid is None and lesson_id is not None:
                    cur.execute("SELECT course_id FROM lessons WHERE id = %s", (lesson_id,))
                    r = cur.fetchone()
                    if r:
                        cid = r["course_id"]
                if cid is None:
                    return {}
                cur.execute(
                    """
                    SELECT id, title, chapter_title, order_index
                    FROM lessons
                    WHERE course_id = %s
                      AND (is_published IS NULL OR is_published = TRUE)
                    ORDER BY COALESCE(order_index, id) ASC, id ASC
                    """,
                    (cid,),
                )
                rows = cur.fetchall()
                idx = next((i for i, x in enumerate(rows) if x["id"] == lesson_id), None)
                return {
                    "course_id": cid,
                    "current": rows[idx] if idx is not None else None,
                    "prev": rows[idx - 1] if (idx is not None and idx > 0) else None,
                    "next": rows[idx + 1] if (idx is not None and idx + 1 < len(rows)) else None,
                    "first": rows[0] if rows else None,
                }
    except Exception as exc:
        print(f"[AgentFeatures] adjacent lessons error: {exc}")
        return {}


# ==================== 1. AI AGENT NAVIGATION & ACTIONS ====================

ROUTE_COMMANDS: List[Tuple[List[str], str, str]] = [
    (["thanh tich", "huy hieu", "bang xep hang", "diem xp"], "/progress/achievements", "Thành tích học tập"),
    (["so tay loi sai", "loi sai", "on loi sai"], "/mistakes", "Sổ tay lỗi sai"),
    (["luyen code", "bai tap code", "lap trinh", "coding"], "/coding", "Luyện Code"),
    (["phong thi", "thi thu", "danh gia nang luc", "bai thi"], "/assessments", "Phòng thi & Đánh giá năng lực"),
    (["lo trinh hoc", "lo trinh ca nhan"], "/learning-path", "Lộ trình học cá nhân"),
    (["flashcard", "the ghi nho", "on tap the"], "/flashcards", "Ôn tập Flashcards"),
    (["thuc hanh", "bai tap thuc hanh"], "/practice", "Thực hành"),
    (["danh sach khoa hoc", "trang khoa hoc", "cac khoa hoc"], "/courses", "Danh sách khóa học"),
    (["lop hoc"], "/classrooms", "Lớp học"),
    (["cong dong", "thao luan", "dien dan"], "/community", "Cộng đồng thảo luận"),
    (["trang chu", "ve nha", "dashboard"], "/", "Trang chủ"),
]


def try_handle_agent_action(
    question: str,
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    """Feature 1: Detect direct voice/text web action commands and return [AGENT_ACTION:...]."""
    q = _norm(question)
    if not q or len(q) > 120:
        return None

    has_action_verb = any(
        v in q
        for v in [
            "mo ",
            "chuyen sang",
            "chuyen den",
            "chuyen toi",
            "di den",
            "di toi",
            "vao ",
            "qua bai",
            "quay lai",
            "danh dau hoan thanh",
            "hoan thanh bai",
            "xong bai nay",
            "ve trang chu",
            "open ",
            "go to ",
        ]
    )

    # 1a. Complete current lesson
    if any(k in q for k in ["danh dau hoan thanh", "hoan thanh bai nay", "hoan thanh bai hoc nay", "xong bai nay"]):
        if lesson_id is None:
            return {
                "answer": "Bạn đang không ở trong một bài học cụ thể. Hãy mở một bài học rồi bảo mình đánh dấu hoàn thành nhé!",
                "sources": [],
                "hasContext": False,
                "engine": "python-rag-agent",
            }
        payload = {
            "type": "COMPLETE_LESSON",
            "lessonId": lesson_id,
            "courseId": course_id,
            "label": "Đánh dấu hoàn thành bài học",
            "autoExecute": True,
        }
        return {
            "answer": (
                f"Đã rõ! Mình đang **đánh dấu hoàn thành bài học hiện tại** và cập nhật XP cho bạn ngay bây giờ.\n"
                f"[AGENT_ACTION:{json.dumps(payload, ensure_ascii=False)}]"
            ),
            "sources": [],
            "hasContext": True,
            "engine": "python-rag-agent",
            "agentAction": payload,
        }

    if not has_action_verb:
        return None

    # 1b. Next lesson
    if any(k in q for k in ["bai tiep theo", "bai sau", "bai ke tiep", "next lesson"]):
        adj = _resolve_adjacent_lessons(course_id, lesson_id)
        nxt = adj.get("next")
        cid = adj.get("course_id") or course_id
        if nxt and cid:
            path = f"/courses/{cid}/lessons/{nxt['id']}"
            payload = {
                "type": "NAVIGATE",
                "path": path,
                "label": f"Mở {nxt['title']}",
                "autoExecute": True,
            }
            return {
                "answer": (
                    f"Đang chuyển bạn sang bài tiếp theo: **{nxt['title']}**!\n"
                    f"[AGENT_ACTION:{json.dumps(payload, ensure_ascii=False)}]"
                ),
                "sources": [],
                "hasContext": True,
                "engine": "python-rag-agent",
                "agentAction": payload,
            }
        if adj.get("current") and not nxt:
            return {
                "answer": "Chúc mừng bạn! Bài hiện tại đã là **bài cuối cùng** của khóa học này rồi.",
                "sources": [],
                "hasContext": True,
                "engine": "python-rag-agent",
            }
        return None

    # 1c. Previous lesson
    if any(k in q for k in ["bai truoc", "previous lesson"]):
        adj = _resolve_adjacent_lessons(course_id, lesson_id)
        prev_l = adj.get("prev")
        cid = adj.get("course_id") or course_id
        if prev_l and cid:
            path = f"/courses/{cid}/lessons/{prev_l['id']}"
            payload = {
                "type": "NAVIGATE",
                "path": path,
                "label": f"Quay lại {prev_l['title']}",
                "autoExecute": True,
            }
            return {
                "answer": (
                    f"Đang quay lại bài trước đó: **{prev_l['title']}**!\n"
                    f"[AGENT_ACTION:{json.dumps(payload, ensure_ascii=False)}]"
                ),
                "sources": [],
                "hasContext": True,
                "engine": "python-rag-agent",
                "agentAction": payload,
            }
        if adj.get("current") and not prev_l:
            return {
                "answer": "Bài hiện tại đang là **bài đầu tiên** của khóa học nên chưa có bài trước đó.",
                "sources": [],
                "hasContext": True,
                "engine": "python-rag-agent",
            }
        return None

    # 1d. Named platform routes
    for keywords, path, label in ROUTE_COMMANDS:
        if any(kw in q for kw in keywords):
            payload = {
                "type": "NAVIGATE",
                "path": path,
                "label": f"Mở {label}",
                "autoExecute": True,
            }
            return {
                "answer": (
                    f"Ok, mình đang mở trang **{label}** cho bạn ngay đây!\n"
                    f"[AGENT_ACTION:{json.dumps(payload, ensure_ascii=False)}]"
                ),
                "sources": [],
                "hasContext": True,
                "engine": "python-rag-agent",
                "agentAction": payload,
            }

    return None


# ==================== 2. INTERACTIVE SOCRATIC VOICE QUIZ ====================

def is_mini_quiz_request(question: str) -> bool:
    q = _norm(question)
    triggers = [
        "kiem tra nhanh",
        "kiem tra bai cu",
        "hoi toi",
        "do toi",
        "do vui",
        "quiz nhanh",
        "trac nghiem nhanh",
        "ra cau hoi on tap",
        "tao 3 cau",
        "tao 5 cau",
        "cho toi 3 cau",
        "test nhanh",
    ]
    return any(t in q for t in triggers)


def try_handle_socratic_quiz(
    question: str,
    lesson_text: str,
    lesson_title: Optional[str],
    call_gemini_fn: Callable[[str, str], Tuple[Optional[str], Optional[str]]],
) -> Optional[Dict[str, Any]]:
    """Feature 2: Generate a 3-question interactive mini quiz right inside Clippy chat."""
    if not is_mini_quiz_request(question):
        return None

    num_match = re.search(r"\b([2-5])\s*(?:cau|question)", _norm(question))
    num_q = int(num_match.group(1)) if num_match else 3
    topic = lesson_title or question

    sys_prompt = (
        "Bạn là trợ giảng TechEdu tạo bài kiểm tra nhanh trắc nghiệm tương tác bằng tiếng Việt. "
        "CHỈ trả về JSON hợp lệ, KHÔNG thêm giải thích ngoài JSON."
    )
    user_prompt = (
        f"Hãy tạo đúng {num_q} câu hỏi trắc nghiệm ngắn gọn, rõ ràng để kiểm tra kiến thức học viên.\n"
        f"Yêu cầu học viên: {question}\n"
        f"Chủ đề / Bài học: {topic}\n"
        + (f"Nội dung bài học tham khảo:\n{lesson_text[:3500]}\n" if lesson_text else "")
        + """
Trả về JSON đúng cấu trúc sau:
{
  "title": "Kiểm tra nhanh: <tên ngắn gọn>",
  "questions": [
    {
      "question": "Nội dung câu hỏi ngắn gọn?",
      "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
      "correctIndex": 0,
      "explanation": "Giải thích ngắn gọn 1 câu vì sao đúng."
    }
  ]
}
"""
    )

    raw, err = call_gemini_fn(sys_prompt, user_prompt)
    parsed = _extract_json_block(raw)
    if not parsed or not isinstance(parsed.get("questions"), list) or not parsed["questions"]:
        print(f"[AgentFeatures] Socratic quiz fallback: {err}")
        return None

    clean_qs = []
    for item in parsed["questions"][:5]:
        opts = item.get("options") or []
        if not item.get("question") or len(opts) < 2:
            continue
        ci = int(item.get("correctIndex", 0))
        if ci < 0 or ci >= len(opts):
            ci = 0
        clean_qs.append(
            {
                "question": str(item["question"]).strip(),
                "options": [str(o).strip() for o in opts[:4]],
                "correctIndex": ci,
                "explanation": str(item.get("explanation") or "Đáp án chính xác theo nội dung bài học.").strip(),
            }
        )

    if not clean_qs:
        return None

    quiz_payload = {
        "id": f"quiz-{uuid.uuid4().hex[:8]}",
        "title": str(parsed.get("title") or f"Kiểm tra nhanh ({len(clean_qs)} câu)"),
        "questions": clean_qs,
    }
    first_q = clean_qs[0]["question"]
    return {
        "answer": (
            f"Sẵn sàng kiểm tra nhanh rồi! Mình đã chuẩn bị **{len(clean_qs)} câu hỏi** cho bạn. "
            f"Câu 1: {first_q} — Bạn hãy chọn đáp án hoặc đọc to A, B, C, D nhé!\n"
            f"[QUIZ_CARD:{json.dumps(quiz_payload, ensure_ascii=False)}]"
        ),
        "sources": [],
        "hasContext": bool(lesson_text),
        "engine": "python-rag-quiz",
        "quiz": quiz_payload,
    }


# ==================== 3. MULTIMODAL SCREENSHOT / ERROR VISION ====================

def ask_gemini_with_image(
    question: str,
    image_base64: str,
    image_mime_type: str,
    lesson_text: str,
    enriched_text: str,
    get_key_fn: Callable[[], str],
    get_model_fn: Callable[[], str],
) -> Tuple[Optional[str], Optional[str]]:
    """Feature 3: Analyze uploaded/pasted screenshot (Excel/Word/PowerPoint/Code errors) via Gemini Vision."""
    api_key = get_key_fn()
    if not api_key:
        return None, "Chưa cấu hình GEMINI_API_KEY trong ai-rag-service/.env"

    clean_b64 = image_base64.split(",", 1)[-1].strip()
    mime = (image_mime_type or "image/png").split(";")[0].strip()

    prompt_parts = [
        "Bạn là Clippy — trợ giảng Tin học văn phòng & Lập trình của TechEdu Learning Hub.",
        "Học viên vừa gửi một ảnh chụp màn hình (có thể là lỗi công thức Excel như #REF!, #N/A, #VALUE!, #NAME?, lỗi định dạng Word/PowerPoint, hoặc lỗi biên dịch/runtime code Python/Java/C++).",
        "Hãy quan sát thật kỹ hình ảnh và trả lời ngắn gọn, rõ ràng bằng tiếng Việt theo cấu trúc:",
        "1. **Vấn đề phát hiện trong ảnh** (chỉ rõ ô Excel / thanh công cụ / dòng code bị lỗi).",
        "2. **Nguyên nhân** (1-2 câu dễ hiểu).",
        "3. **Cách sửa từng bước** (gạch đầu dòng rõ ràng, kèm công thức/code đúng nếu có).",
    ]
    if enriched_text:
        prompt_parts.append("Ngữ cảnh học tập:\n" + enriched_text[:1500])
    if lesson_text:
        prompt_parts.append("Nội dung bài đang học:\n" + lesson_text[:2000])
    prompt_parts.append(f"Câu hỏi của học viên: {question or 'Hãy xem ảnh này giúp mình kiểm tra lỗi và hướng dẫn cách sửa.'}")

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": "\n\n".join(prompt_parts)},
                    {"inline_data": {"mime_type": mime, "data": clean_b64}},
                ],
            }
        ],
        "generationConfig": {"temperature": 0.25, "maxOutputTokens": 1200},
    }

    primary_model = get_model_fn()
    models_to_try = []
    for m in (primary_model, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"):
        if m and m not in models_to_try:
            models_to_try.append(m)

    last_err = None
    for model in models_to_try:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            resp = requests.post(url, json=payload, timeout=40)
            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates") or []
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    text = "".join(p.get("text", "") for p in parts).strip()
                    if text:
                        return text, None
            last_err = f"HTTP {resp.status_code}"
        except Exception as exc:
            last_err = str(exc)

    return None, f"Không thể phân tích ảnh lúc này ({last_err})"


# ==================== 4. AUTO-GENERATED FLASHCARDS ====================

def is_flashcard_request(question: str) -> bool:
    q = _norm(question)
    return any(
        k in q
        for k in [
            "flashcard",
            "flash card",
            "the ghi nho",
            "bo the on tap",
            "tao the hoc",
            "tao the on",
        ]
    )


def try_handle_flashcards(
    question: str,
    lesson_text: str,
    lesson_title: Optional[str],
    call_gemini_fn: Callable[[str, str], Tuple[Optional[str], Optional[str]]],
) -> Optional[Dict[str, Any]]:
    """Feature 4: Generate interactive flippable flashcards with 1-click Save to My Flashcards."""
    if not is_flashcard_request(question):
        return None

    num_match = re.search(r"\b([3-9]|10)\s*(?:the|card|flashcard)", _norm(question))
    num_cards = int(num_match.group(1)) if num_match else 5
    topic = lesson_title or question

    sys_prompt = (
        "Bạn là trợ giảng TechEdu tạo bộ thẻ Flashcard ôn tập cô đọng bằng tiếng Việt. "
        "CHỈ trả về JSON hợp lệ, KHÔNG kèm văn bản ngoài JSON."
    )
    user_prompt = (
        f"Hãy tạo đúng {num_cards} thẻ Flashcard giúp học viên ghi nhớ nhanh kiến thức/phím tắt/công thức.\n"
        f"Yêu cầu: {question}\n"
        f"Chủ đề: {topic}\n"
        + (f"Nội dung bài học:\n{lesson_text[:3500]}\n" if lesson_text else "")
        + """
Trả về JSON đúng cấu trúc:
{
  "title": "Flashcards: <tên ngắn gọn>",
  "category": "<Microsoft Word | Microsoft Excel | Microsoft PowerPoint | Lập trình | CNTT>",
  "description": "Mô tả 1 câu ngắn gọn",
  "cards": [
    {
      "front": "Câu hỏi / Phím tắt / Khái niệm (mặt trước)",
      "back": "Câu trả lời ngắn gọn, dễ nhớ (mặt sau)",
      "hint": "Mẹo ghi nhớ ngắn (tùy chọn)"
    }
  ]
}
"""
    )

    raw, err = call_gemini_fn(sys_prompt, user_prompt)
    parsed = _extract_json_block(raw)
    if not parsed or not isinstance(parsed.get("cards"), list) or not parsed["cards"]:
        print(f"[AgentFeatures] Flashcards fallback: {err}")
        return None

    clean_cards = []
    for idx, c in enumerate(parsed["cards"][:10], start=1):
        front = str(c.get("front") or "").strip()
        back = str(c.get("back") or "").strip()
        if not front or not back:
            continue
        clean_cards.append(
            {
                "id": f"c-{idx}",
                "front": front,
                "back": back,
                "hint": str(c.get("hint") or "").strip(),
            }
        )

    if not clean_cards:
        return None

    deck_payload = {
        "id": f"ai-{uuid.uuid4().hex[:8]}",
        "title": str(parsed.get("title") or f"Flashcards: {topic[:45]}"),
        "category": str(parsed.get("category") or "AI Flashcards"),
        "description": str(parsed.get("description") or "Bộ thẻ ghi nhớ do Clippy AI tạo riêng cho bạn."),
        "cards": clean_cards,
    }
    return {
        "answer": (
            f"Mình đã tạo xong bộ **{len(clean_cards)} thẻ Flashcard** cho bạn! "
            f"Bạn có thể bấm trực tiếp vào thẻ để lật xem đáp án hoặc bấm **Lưu vào Flashcards của tôi** để ôn tập lại bất cứ lúc nào.\n"
            f"[FLASHCARD_SET:{json.dumps(deck_payload, ensure_ascii=False)}]"
        ),
        "sources": [],
        "hasContext": bool(lesson_text),
        "engine": "python-rag-flashcards",
        "flashcardSet": deck_payload,
    }


# ==================== 6. STEP-BY-STEP GUIDED PRACTICE ====================

def is_step_guide_request(question: str) -> bool:
    q = _norm(question)
    return any(
        k in q
        for k in [
            "tung buoc",
            "day tung buoc",
            "huong dan tung buoc",
            "cach lam tung buoc",
            "step by step",
            "chi tung buoc",
            "lam sao tao",
            "huong dan thao tac",
        ]
    )


def try_handle_step_guide(
    question: str,
    lesson_text: str,
    lesson_title: Optional[str],
    call_gemini_fn: Callable[[str, str], Tuple[Optional[str], Optional[str]]],
) -> Optional[Dict[str, Any]]:
    """Feature 6: Generate an interactive step-by-step checklist card with voice readout per step."""
    if not is_step_guide_request(question):
        return None

    sys_prompt = (
        "Bạn là trợ giảng thực hành TechEdu. Hãy chia quy trình thao tác thành các bước ngắn gọn, dễ làm theo từng bước. "
        "CHỈ trả về JSON hợp lệ, KHÔNG kèm văn bản ngoài JSON."
    )
    user_prompt = (
        f"Hãy tạo hướng dẫn thực hành từng bước (4 đến 6 bước) cho yêu cầu sau:\n"
        f"Yêu cầu: {question}\n"
        + (f"Bài học hiện tại: {lesson_title}\n" if lesson_title else "")
        + (f"Nội dung tham khảo:\n{lesson_text[:3000]}\n" if lesson_text else "")
        + """
Trả về JSON đúng cấu trúc:
{
  "title": "Hướng dẫn từng bước: <tên thao tác>",
  "steps": [
    {
      "step": 1,
      "title": "Tên ngắn gọn bước 1",
      "instruction": "Hướng dẫn cụ thể cần bấm vào đâu / gõ gì (1-2 câu rõ ràng).",
      "tip": "Phím tắt hoặc lưu ý nhanh (có thể rỗng)"
    }
  ]
}
"""
    )

    raw, err = call_gemini_fn(sys_prompt, user_prompt)
    parsed = _extract_json_block(raw)
    if not parsed or not isinstance(parsed.get("steps"), list) or not parsed["steps"]:
        print(f"[AgentFeatures] Step guide fallback: {err}")
        return None

    clean_steps = []
    for idx, st in enumerate(parsed["steps"][:8], start=1):
        title = str(st.get("title") or f"Bước {idx}").strip()
        instr = str(st.get("instruction") or "").strip()
        if not instr:
            continue
        clean_steps.append(
            {
                "step": idx,
                "title": title,
                "instruction": instr,
                "tip": str(st.get("tip") or "").strip(),
            }
        )

    if not clean_steps:
        return None

    guide_payload = {
        "id": f"guide-{uuid.uuid4().hex[:8]}",
        "title": str(parsed.get("title") or "Hướng dẫn thực hành từng bước"),
        "steps": clean_steps,
    }
    first = clean_steps[0]
    return {
        "answer": (
            f"Mình đã chia thành **{len(clean_steps)} bước thực hành** để bạn làm theo dễ dàng. "
            f"Bắt đầu với Bước 1 — **{first['title']}**: {first['instruction']}\n"
            f"[STEP_GUIDE:{json.dumps(guide_payload, ensure_ascii=False)}]"
        ),
        "sources": [],
        "hasContext": bool(lesson_text),
        "engine": "python-rag-step-guide",
        "stepGuide": guide_payload,
    }


# ==================== 5. BEHAVIORAL PROACTIVE COACH ====================

def build_behavioral_proactive_tip(
    page_context: str,
    title: Optional[str] = None,
    user_id: Optional[int] = None,
    trigger_reason: Optional[str] = None,
) -> Dict[str, Any]:
    """Feature 5: Real-data behavioral coaching nudge (lingering on lesson, recent mistakes, post-exam)."""
    # Try real unresolved mistakes first when user is logged in and on mistakes/exam/home/lingering
    if user_id is not None and (trigger_reason in ("mistakes", "post_exam", "linger") or "mistake" in (page_context or "").lower()):
        try:
            with db.get_conn() as conn:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        """
                        SELECT title, subject_name, occurrence_count
                        FROM student_mistakes
                        WHERE user_id = %s
                          AND UPPER(COALESCE(status, 'OPEN')) NOT IN ('RESOLVED', 'MASTERED')
                          AND (hidden_from_main IS NULL OR hidden_from_main = FALSE)
                        ORDER BY COALESCE(priority_score, 0) DESC, occurrence_count DESC NULLS LAST
                        LIMIT 1
                        """,
                        (user_id,),
                    )
                    m = cur.fetchone()
                    if m and trigger_reason in ("mistakes", "post_exam"):
                        cnt = int(m.get("occurrence_count") or 1)
                        return {
                            "tip": f"Mình thấy bạn từng vướng ở phần **{m['title']}** ({cnt} lần). Muốn mình giảng lại trong 30 giây hoặc kiểm tra nhanh 3 câu không?",
                            "quickActions": [
                                {"label": "Giảng nhanh 30 giây", "prompt": f"Giảng nhanh dễ hiểu trong 30 giây về: {m['title']}"},
                                {"label": "Kiểm tra nhanh 3 câu", "prompt": f"Kiểm tra nhanh 3 câu về: {m['title']}"},
                            ],
                        }
        except Exception as exc:
            print(f"[AgentFeatures] Proactive coach DB warning: {exc}")

    if trigger_reason == "linger" and title:
        return {
            "tip": f"Bạn đang xem khá kỹ bài **{title}**. Cần mình tóm tắt nhanh, dạy từng bước hay kiểm tra thử 3 câu không?",
            "quickActions": [
                {"label": "Kiểm tra nhanh 3 câu", "prompt": "Kiểm tra nhanh 3 câu về bài học này đi"},
                {"label": "Tạo 5 Flashcards", "prompt": "Tạo 5 thẻ flashcard ghi nhớ bài học này"},
            ],
        }

    return {
        "tip": f"Chào bạn! Nếu cần giải thích nhanh, tạo bài tập thực hành hoặc dán ảnh lỗi (Ctrl+V), cứ gọi mình nhé!",
        "quickActions": [
            {"label": "Tóm tắt bài này", "prompt": "Tóm tắt các ý chính của bài học này"},
            {"label": "Kiểm tra nhanh 3 câu", "prompt": "Kiểm tra nhanh 3 câu về bài học này"},
        ],
    }
