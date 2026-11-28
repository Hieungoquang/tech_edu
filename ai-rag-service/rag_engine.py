import hashlib
import json
import math
import os
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from bs4 import BeautifulSoup

import db

VECTOR_DIM = 768


def get_gemini_key() -> str:
    return os.getenv("GEMINI_API_KEY", "").strip()


def get_gemini_model() -> str:
    return os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"


def get_embedding_model() -> str:
    return os.getenv("GEMINI_EMBEDDING_MODEL", "text-embedding-004").strip() or "text-embedding-004"


def is_gemini_configured() -> bool:
    return bool(get_gemini_key())


def strip_html(raw: Optional[str]) -> str:
    if not raw:
        return ""
    soup = BeautifulSoup(raw, "html.parser")
    text = soup.get_text(separator="\n")
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 120) -> List[str]:
    clean = (text or "").strip()
    if not clean:
        return []
    if len(clean) <= chunk_size:
        return [clean]
    chunks: List[str] = []
    start = 0
    step = max(1, chunk_size - overlap)
    while start < len(clean):
        end = min(len(clean), start + chunk_size)
        piece = clean[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(clean):
            break
        start += step
    return chunks


def deterministic_vector(text: str) -> List[float]:
    vec = [0.0] * VECTOR_DIM
    clean = re.sub(r"[^\w\s]", " ", (text or "").lower())
    for word in clean.split():
        if not word:
            continue
        digest = hashlib.md5(word.encode("utf-8")).digest()
        weight = 1.0 / math.sqrt(max(1, len(word)))
        for i in range(8):
            slot = ((digest[i * 2] << 8) | digest[i * 2 + 1]) % VECTOR_DIM
            vec[slot] += weight
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        return [v / norm for v in vec]
    return vec


def embed_text(text: str) -> List[float]:
    if not text or not text.strip():
        return [0.0] * VECTOR_DIM
    api_key = get_gemini_key()
    if api_key and not api_key.startswith("AQ."):
        try:
            model = get_embedding_model()
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:embedContent?key={api_key}"
            payload = {
                "model": f"models/{model}",
                "content": {"parts": [{"text": text[:4000]}]},
            }
            resp = requests.post(url, json=payload, timeout=20)
            if resp.status_code == 200:
                values = resp.json().get("embedding", {}).get("values")
                if isinstance(values, list) and values:
                    return [float(x) for x in values]
        except Exception as exc:
            print(f"[Python-RAG] Embedding fallback: {exc}")
    return deterministic_vector(text)


def cosine_similarity(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def call_gemini(system_prompt: str, user_prompt: str, temperature: float = 0.3) -> Tuple[Optional[str], Optional[str]]:
    api_key = get_gemini_key()
    if not api_key:
        return None, "GEMINI_API_KEY chưa được cấu hình trong Python RAG service (.env)"
    model = get_gemini_model()
    if api_key.startswith("AQ."):
        url = f"https://aiplatform.googleapis.com/v1/publishers/google/models/{model}:generateContent?key={api_key}"
    else:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {"temperature": temperature, "maxOutputTokens": 2048},
    }
    try:
        resp = requests.post(url, json=payload, timeout=45)
        if resp.status_code == 200:
            data = resp.json()
            candidates = data.get("candidates") or []
            if candidates:
                parts = candidates[0].get("content", {}).get("parts") or []
                if parts and parts[0].get("text"):
                    return parts[0]["text"], None
            return None, "Gemini trả về phản hồi rỗng"
        return None, f"HTTP {resp.status_code}: {resp.text[:200]}"
    except Exception as exc:
        return None, str(exc)


def index_lesson(lesson_id: int) -> int:
    lesson = db.fetch_lesson(lesson_id)
    if not lesson:
        return 0
    db.delete_lesson_chunks(lesson_id)
    parts = [
        lesson.get("title") or "",
        strip_html(lesson.get("description")),
        strip_html(lesson.get("content")),
    ]
    full_text = "\n\n".join(p for p in parts if p)
    pieces = chunk_text(full_text)
    rows = []
    for idx, piece in enumerate(pieces):
        rows.append(
            {
                "course_id": lesson.get("course_id"),
                "lesson_id": lesson_id,
                "document_id": None,
                "source_title": lesson.get("title") or f"Bài học #{lesson_id}",
                "content": piece,
                "chunk_index": idx,
                "page_number": None,
                "embedding": embed_text(piece),
            }
        )
    db.insert_chunks(rows)
    return len(rows)


def resolve_document_path(file_path: Optional[str]) -> Optional[Path]:
    if not file_path:
        return None
    p = Path(file_path)
    if p.is_file():
        return p
    # Spring Boot stores relative paths like "uploads/documents/1/xxx.pdf" relative to Backend/
    backend_dir = Path(__file__).resolve().parent.parent / "Backend"
    candidate = backend_dir / file_path
    if candidate.is_file():
        return candidate
    root_candidate = Path(__file__).resolve().parent.parent / file_path
    if root_candidate.is_file():
        return root_candidate
    return None


def extract_file_text_with_pages(path: Path) -> List[Tuple[Optional[int], str]]:
    ext = path.suffix.lower()
    if ext == ".pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(str(path))
            pages: List[Tuple[Optional[int], str]] = []
            for idx, page in enumerate(reader.pages, start=1):
                txt = (page.extract_text() or "").strip()
                if txt:
                    pages.append((idx, txt))
            return pages
        except Exception as exc:
            print(f"[Python-RAG] PDF extract error ({path.name}): {exc}")
            return []
    if ext == ".docx":
        try:
            import docx

            d = docx.Document(str(path))
            blocks = [p.text.strip() for p in d.paragraphs if p.text and p.text.strip()]
            for table in d.tables:
                for row in table.rows:
                    row_txt = " | ".join(c.text.strip() for c in row.cells if c.text and c.text.strip())
                    if row_txt:
                        blocks.append(row_txt)
            joined = "\n".join(blocks).strip()
            return [(None, joined)] if joined else []
        except Exception as exc:
            print(f"[Python-RAG] DOCX extract error ({path.name}): {exc}")
            return []
    if ext in {".txt", ".md", ".csv", ".json", ".html", ".htm"}:
        try:
            txt = strip_html(path.read_text(encoding="utf-8", errors="ignore"))
            return [(None, txt)] if txt else []
        except Exception:
            return []
    return []


def index_document(document_id: int) -> int:
    doc = db.fetch_document(document_id)
    if not doc:
        return 0
    db.delete_document_chunks(document_id)
    source_title = doc.get("title") or doc.get("file_name") or f"Tài liệu #{document_id}"
    resolved = resolve_document_path(doc.get("file_path"))

    rows = []
    chunk_idx = 0
    if resolved:
        for page_num, page_text in extract_file_text_with_pages(resolved):
            for piece in chunk_text(page_text):
                rows.append(
                    {
                        "course_id": None,
                        "lesson_id": None,
                        "document_id": document_id,
                        "source_title": source_title,
                        "content": piece,
                        "chunk_index": chunk_idx,
                        "page_number": page_num,
                        "embedding": embed_text(piece),
                    }
                )
                chunk_idx += 1

    if not rows:
        meta_text = "\n".join(
            p for p in [doc.get("title") or "", doc.get("file_name") or "", doc.get("description") or ""] if p
        )
        for piece in chunk_text(meta_text):
            rows.append(
                {
                    "course_id": None,
                    "lesson_id": None,
                    "document_id": document_id,
                    "source_title": source_title,
                    "content": piece,
                    "chunk_index": chunk_idx,
                    "page_number": None,
                    "embedding": embed_text(piece),
                }
            )
            chunk_idx += 1

    db.insert_chunks(rows)
    return len(rows)


def index_all() -> Dict[str, int]:
    db.ensure_chunks_table()
    lessons = db.fetch_all_lessons()
    docs = db.fetch_all_documents()
    total_chunks = 0
    for l in lessons:
        total_chunks += index_lesson(l["id"])
    for d in docs:
        total_chunks += index_document(d["id"])
    return {
        "lessonsProcessed": len(lessons),
        "documentsProcessed": len(docs),
        "totalChunksCreated": total_chunks,
    }


def retrieve_top_chunks(
    question: str,
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
    top_k: int = 4,
) -> List[Tuple[float, Dict[str, Any]]]:
    q_vec = embed_text(question)
    candidates = db.fetch_chunks(course_id=course_id, lesson_id=lesson_id)
    scored: List[Tuple[float, Dict[str, Any]]] = []
    q_words = set(re.findall(r"\w+", (question or "").lower()))
    for row in candidates:
        try:
            vec = json.loads(row.get("embedding_json") or "[]")
        except Exception:
            vec = []
        sim = cosine_similarity(q_vec, vec)
        # Mild lexical overlap boost for Vietnamese technical terms
        if q_words:
            c_words = set(re.findall(r"\w+", (row.get("content") or "").lower()))
            overlap = len(q_words & c_words) / max(1, len(q_words))
            sim = 0.75 * sim + 0.25 * overlap
        scored.append((sim, row))
    scored.sort(key=lambda x: x[0], reverse=True)
    return scored[:top_k]


def ask_with_rag(
    question: str,
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
    history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    top_chunks = retrieve_top_chunks(question, course_id=course_id, lesson_id=lesson_id, top_k=4)
    context_blocks = []
    sources = []
    for idx, (score, chunk) in enumerate(top_chunks, start=1):
        if score < 0.05:
            continue
        title = chunk.get("source_title") or "Tài liệu khóa học"
        content = (chunk.get("content") or "").strip()
        context_blocks.append(f"--- [TÀI LIỆU {idx}: {title}] ---\n{content}")
        sources.append(
            {
                "title": title,
                "snippet": content[:180] + ("..." if len(content) > 180 else ""),
                "lessonId": chunk.get("lesson_id"),
                "courseId": chunk.get("course_id"),
                "documentId": chunk.get("document_id"),
                "pageNumber": chunk.get("page_number"),
                "similarity": round(score, 3),
            }
        )

    system_prompt = (
        "Bạn là TechEdu AI Tutor (chạy trên Python RAG Engine) — trợ giảng Tin học & Lập trình thân thiện, "
        "trả lời rõ ràng bằng tiếng Việt, ưu tiên bám sát ngữ cảnh tài liệu khóa học nếu có và đưa ví dụ dễ hiểu."
    )
    user_prompt_parts = []
    if history:
        hist_lines = []
        for msg in history[-6:]:
            role = "Học viên" if msg.get("role") == "user" else "AI"
            hist_lines.append(f"{role}: {msg.get('content', '')}")
        user_prompt_parts.append("LỊCH SỬ HỘI THOẠI:\n" + "\n".join(hist_lines))
    if context_blocks:
        user_prompt_parts.append("NGỮ CẢNH TÀI LIỆU CỦA KHÓA HỌC:\n" + "\n\n".join(context_blocks))
    user_prompt_parts.append(f"CÂU HỎI CỦA HỌC VIÊN:\n{question}")
    full_user_prompt = "\n\n".join(user_prompt_parts)

    answer, err = call_gemini(system_prompt, full_user_prompt)
    if answer is None:
        if context_blocks:
            bullets = "\n".join(f"- **{s['title']}**: {s['snippet']}" for s in sources[:3])
            answer = (
                f"💡 **TechEdu AI Tutor (Python RAG - Chế độ trích xuất ngữ cảnh)**\n\n"
                f"Dựa trên tài liệu tìm thấy trong hệ thống:\n{bullets}\n\n"
                f"*(Ghi chú: {err})*"
            )
        else:
            answer = (
                f"💡 **TechEdu AI Tutor (Python RAG)**\n\n"
                f"Hệ thống Python RAG đã nhận câu hỏi của bạn nhưng chưa gọi được Gemini API (`{err}`). "
                f"Vui lòng thiết lập `GEMINI_API_KEY` trong `ai-rag-service/.env` rồi thử lại!"
            )

    return {
        "answer": answer,
        "sources": sources,
        "hasContext": bool(sources),
        "engine": "python-rag",
    }


def explain_mistake(
    question_content: str,
    selected_answer: str,
    correct_answer: str,
    topic: Optional[str] = None,
) -> str:
    system_prompt = (
        "Bạn là trợ giảng Tin học & Lập trình TechEdu. Hãy giải thích ngắn gọn, dễ hiểu bằng tiếng Việt "
        "vì sao đáp án học viên chọn chưa đúng và vì sao đáp án đúng lại chính xác."
    )
    user_prompt = (
        f"Chủ đề: {topic or 'Tin học / Lập trình'}\n"
        f"Câu hỏi: {question_content}\n"
        f"Học viên chọn: {selected_answer}\n"
        f"Đáp án đúng: {correct_answer}\n"
        f"Hãy giải thích chi tiết và đưa mẹo ghi nhớ."
    )
    answer, err = call_gemini(system_prompt, user_prompt)
    if answer:
        return answer
    return (
        f"Đáp án đúng là **{correct_answer}** (bạn đã chọn: {selected_answer}). "
        f"Hiện chưa kết nối được Gemini API trên Python RAG (`{err}`)."
    )


def generate_proactive_tip(page_context: str, title: Optional[str] = None) -> Dict[str, Any]:
    topic = title or page_context or "học tập"
    system_prompt = "Bạn là trợ giảng TechEdu. Hãy viết 1 mẹo học tập ngắn gọn (1-2 câu tiếng Việt) cực kỳ hữu ích."
    answer, _ = call_gemini(system_prompt, f"Người dùng đang ở màn hình: {topic}. Hãy đưa ra 1 gợi ý nhanh.")
    tip = answer.strip() if answer else f"💡 Mẹo nhanh: Đừng ngại hỏi TechEdu AI bất kỳ khái niệm hay lỗi bài tập nào ở mục {topic}!"
    return {
        "tip": tip,
        "suggestedPrompt": f"Tóm tắt kiến thức trọng tâm về {topic} giúp mình nhé!",
        "mood": "happy",
    }


def generate_quiz_questions(
    source_type: str,
    lesson_id: Optional[int],
    document_id: Optional[int],
    topic: Optional[str],
    num_questions: int = 5,
    difficulty: int = 2,
    category: str = "Microsoft Word",
) -> List[Dict[str, Any]]:
    context = ""
    if source_type == "LESSON" and lesson_id:
        lesson = db.fetch_lesson(lesson_id)
        if lesson:
            context = f"{lesson.get('title', '')}\n{strip_html(lesson.get('content'))}"
    elif source_type == "DOCUMENT" and document_id:
        doc = db.fetch_document(document_id)
        if doc:
            context = f"{doc.get('title', '')} {doc.get('description', '')}"
    if not context:
        context = topic or category

    diff_label = {1: "Dễ", 2: "Trung bình", 3: "Khó"}.get(difficulty, "Trung bình")
    system_prompt = (
        "Bạn là chuyên gia ra đề thi trắc nghiệm CNTT & Tin học văn phòng. "
        "Chỉ trả về một mảng JSON hợp lệ (KHÔNG giải thích ngoài JSON) với các trường: "
        "questionText, optionA, optionB, optionC, optionD, correctAnswer (A/B/C/D), explanation."
    )
    user_prompt = (
        f"Hãy tạo đúng {num_questions} câu hỏi trắc nghiệm tiếng Việt độ khó {diff_label} cho chủ đề '{category}'.\n"
        f"Nội dung tham khảo:\n{context[:5000]}"
    )
    raw, _ = call_gemini(system_prompt, user_prompt, temperature=0.4)
    if raw:
        clean = raw.strip()
        if clean.startswith("```json"):
            clean = clean[7:]
        elif clean.startswith("```"):
            clean = clean[3:]
        if clean.endswith("```"):
            clean = clean[:-3]
        start = clean.find("[")
        end = clean.rfind("]")
        if start != -1 and end > start:
            try:
                parsed = json.loads(clean[start : end + 1])
                result = []
                for item in parsed:
                    q_text = (item.get("questionText") or "").strip()
                    if not q_text:
                        continue
                    ans = str(item.get("correctAnswer") or "A").strip().upper()
                    if ans not in {"A", "B", "C", "D"}:
                        ans = "A"
                    result.append(
                        {
                            "tempId": str(uuid.uuid4()),
                            "questionText": q_text,
                            "optionA": str(item.get("optionA") or ""),
                            "optionB": str(item.get("optionB") or ""),
                            "optionC": str(item.get("optionC") or ""),
                            "optionD": str(item.get("optionD") or ""),
                            "correctAnswer": ans,
                            "explanation": str(item.get("explanation") or ""),
                            "difficulty": difficulty,
                            "category": category,
                        }
                    )
                if result:
                    return result
            except Exception as exc:
                print(f"[Python-RAG] Quiz JSON parse error: {exc}")

    return [
        {
            "tempId": str(uuid.uuid4()),
            "questionText": f"Câu hỏi mẫu #{i + 1} về {category} (chưa kết nối Gemini API trên Python RAG)",
            "optionA": "Lựa chọn A",
            "optionB": "Lựa chọn B",
            "optionC": "Lựa chọn C",
            "optionD": "Lựa chọn D",
            "correctAnswer": "A",
            "explanation": "Vui lòng cấu hình GEMINI_API_KEY trong ai-rag-service/.env để sinh câu hỏi bằng AI.",
            "difficulty": difficulty,
            "category": category,
        }
        for i in range(max(1, min(num_questions, 10)))
    ]
