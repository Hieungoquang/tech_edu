import hashlib
import json
import math
import os
import re
import tempfile
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv

import agent_features
import context_provider
import db
import exercise_engine

VECTOR_DIM = 768
ENV_FILE = Path(__file__).resolve().parent / ".env"
PLACEHOLDER_KEYS = {
    "your_google_api_key_here",
    "your_gemini_api_key_here",
    "your_api_key_here",
    "changeme",
}


def get_gemini_key() -> str:
    if ENV_FILE.is_file():
        load_dotenv(dotenv_path=ENV_FILE, override=True)
    for env_name in ("GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = (os.getenv(env_name) or "").strip()
        if val and val.lower() not in PLACEHOLDER_KEYS:
            return val
    return ""


def get_gemini_model() -> str:
    if ENV_FILE.is_file():
        load_dotenv(dotenv_path=ENV_FILE, override=True)
    return os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"


def get_embedding_model() -> str:
    if ENV_FILE.is_file():
        load_dotenv(dotenv_path=ENV_FILE, override=True)
    return os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001").strip() or "gemini-embedding-001"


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
    if api_key:
        try:
            model = get_embedding_model()
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:embedContent"
            payload = {
                "model": f"models/{model}",
                "content": {"parts": [{"text": text[:4000]}]},
                "outputDimensionality": VECTOR_DIM,
            }
            resp = requests.post(url, headers={"x-goog-api-key": api_key}, json=payload, timeout=20)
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


def clean_latex_symbols(text: str) -> str:
    if not text:
        return text
    replacements = [
        (r"\\(?:rightarrow|to)\b", "→"),
        (r"\\leftarrow\b", "←"),
        (r"\\leftrightarrow\b", "↔"),
        (r"\\Rightarrow\b", "⇒"),
        (r"\\Leftarrow\b", "⇐"),
        (r"\\Leftrightarrow\b", "⇔"),
        (r"\\times\b", "×"),
        (r"\\div\b", "÷"),
        (r"\\(?:leq|le)\b", "≤"),
        (r"\\(?:geq|ge)\b", "≥"),
        (r"\\(?:neq|ne)\b", "≠"),
        (r"\\approx\b", "≈"),
        (r"\\pm\b", "±"),
        (r"\\cdot\b", "·"),
        (r"\\(?:ldots|dots)\b", "…"),
    ]

    def _replace_math(m: re.Match) -> str:
        if m.group(1):
            return m.group(1)
        body = m.group(2).strip()
        updated = body
        for pat, sym in replacements:
            updated = re.sub(pat, sym, updated)
        return updated if updated != body else m.group(0)

    cleaned = re.sub(r"(`[^`]+`)|\$([^$\n]+)\$", _replace_math, text)
    cleaned = re.sub(r"\\(?:rightarrow|to)\b", "→", cleaned)
    return cleaned


DEFAULT_GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-flash-lite-latest",
    "gemini-flash-latest",
]


def _get_candidate_gemini_models() -> List[str]:
    primary = get_gemini_model()
    raw_env = (os.getenv("GEMINI_FALLBACK_MODELS") or "").strip()
    extras = [m.strip() for m in raw_env.split(",") if m.strip()] if raw_env else DEFAULT_GEMINI_FALLBACK_MODELS
    ordered: List[str] = []
    for m in [primary, *extras]:
        if m and m not in ordered:
            ordered.append(m)
    return ordered


def _format_gemini_http_error(status_code: int, body_text: str) -> str:
    if status_code == 503:
        return "Hệ thống AI đang quá tải tạm thời (503). Vui lòng thử lại sau ít phút."
    if status_code == 429:
        return "Hệ thống AI đang chạm giới hạn lượt gọi (429). Vui lòng thử lại sau ít giây."
    if status_code in (401, 403):
        return f"Khóa API AI không hợp lệ hoặc bị từ chối quyền truy cập ({status_code})."
    try:
        parsed = json.loads(body_text or "{}")
        msg = (parsed.get("error") or {}).get("message")
        if msg:
            return f"Lỗi AI (HTTP {status_code}): {msg[:160]}"
    except Exception:
        pass
    return f"Lỗi kết nối AI (HTTP {status_code})."


def call_gemini(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.3,
    max_output_tokens: int = 2048,
    response_mime_type: Optional[str] = None,
) -> Tuple[Optional[str], Optional[str]]:
    api_key = get_gemini_key()
    if not api_key:
        return None, "GEMINI_API_KEY chưa được cấu hình trong dịch vụ AI (.env)"

    headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
    gen_config: Dict[str, Any] = {
        "temperature": temperature,
        "maxOutputTokens": max_output_tokens,
    }
    if response_mime_type:
        gen_config["responseMimeType"] = response_mime_type
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": gen_config,
    }

    models = _get_candidate_gemini_models()
    last_error = "Không thể kết nối tới dịch vụ AI."

    for idx, model in enumerate(models):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            resp = requests.post(url, headers=headers, json=payload, timeout=45)
            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates") or []
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts") or []
                    text_parts = [p.get("text", "") for p in parts if p.get("text") and not p.get("thought")]
                    if text_parts:
                        return "\n".join(text_parts), None
                    if parts and parts[0].get("text"):
                        return parts[0]["text"], None
                last_error = "AI trả về phản hồi rỗng."
                continue

            last_error = _format_gemini_http_error(resp.status_code, resp.text)
            # Chỉ fallback sang model khác khi quá tải, rate-limit, lỗi tạm thời hoặc model không tồn tại
            if resp.status_code in (404, 429, 500, 502, 503, 504) and idx < len(models) - 1:
                time.sleep(0.6)
                continue
            return None, last_error
        except requests.Timeout:
            last_error = "Hết thời gian chờ phản hồi từ dịch vụ AI."
            if idx < len(models) - 1:
                continue
            return None, last_error
        except Exception as exc:
            last_error = f"Không thể kết nối dịch vụ AI: {exc}"
            if idx < len(models) - 1:
                continue
            return None, last_error

    return None, last_error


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


def extract_bytes_text_with_pages(file_bytes: bytes, filename: str) -> List[Tuple[Optional[int], str]]:
    if not file_bytes:
        return []
    ext = Path(filename or "").suffix.lower() or ".pdf"
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = Path(tmp.name)
        return extract_file_text_with_pages(tmp_path)
    except Exception as exc:
        print(f"[Python-RAG] Bytes extract error ({filename}): {exc}")
        return []
    finally:
        if tmp_path is not None:
            try:
                tmp_path.unlink(missing_ok=True)
            except Exception:
                pass


def index_document(
    document_id: int,
    file_bytes: Optional[bytes] = None,
    filename: Optional[str] = None,
) -> int:
    doc = db.fetch_document(document_id)
    if not doc:
        return 0
    db.delete_document_chunks(document_id)
    source_title = doc.get("title") or doc.get("file_name") or f"Tài liệu #{document_id}"

    extracted_pages: List[Tuple[Optional[int], str]] = []
    if file_bytes:
        extracted_pages = extract_bytes_text_with_pages(file_bytes, filename or doc.get("file_name") or "")
    if not extracted_pages:
        resolved = resolve_document_path(doc.get("file_path"))
        if resolved:
            extracted_pages = extract_file_text_with_pages(resolved)

    rows = []
    chunk_idx = 0
    max_chunks = 250
    for page_num, page_text in extracted_pages:
        for piece in chunk_text(page_text):
            if chunk_idx >= max_chunks:
                break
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
        if chunk_idx >= max_chunks:
            break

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
    stale_removed = db.cleanup_stale_chunks()
    lessons = db.fetch_all_lessons()
    docs = db.fetch_all_documents()
    total_chunks = 0
    for l in lessons:
        total_chunks += index_lesson(l["id"])
    for d in docs:
        total_chunks += index_document(d["id"])
    return {
        "staleChunksRemoved": stale_removed,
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


GENERAL_GUIDANCE_PATTERN = re.compile(
    r"(nên\s+(bắt\s+đầu|học)\s+(từ\s+)?(khóa|môn)|lộ\s+trình\s+(học|ôn\s+thi)|chọn\s+khóa\s+học|khóa\s+học\s+nào|hệ\s+thống\s+có\s+những\s+khóa|xin\s+chào|bạn\s+là\s+ai)",
    re.IGNORECASE,
)


def is_general_guidance_question(question: str) -> bool:
    q = (question or "").strip()
    return len(q) <= 120 and bool(GENERAL_GUIDANCE_PATTERN.search(q))


def format_courses_catalog() -> str:
    try:
        courses = db.fetch_courses_summary()
    except Exception:
        return ""
    if not courses:
        return ""
    lines = []
    for c in courses:
        title = c.get("title") or f"Khóa học #{c.get('id')}"
        cat = c.get("category") or ""
        level = c.get("level") or "Cơ bản"
        cnt = c.get("lesson_count") or 0
        desc = strip_html(c.get("description"))[:140]
        line = f"- **{title}** (Danh mục: {cat}, Cấp độ: {level}, {cnt} bài học)"
        if desc:
            line += f": {desc}"
        lines.append(line)
    return "\n".join(lines)


def ask_with_rag(
    question: str,
    course_id: Optional[int] = None,
    lesson_id: Optional[int] = None,
    history: Optional[List[Dict[str, str]]] = None,
    user_id: Optional[int] = None,
    image_base64: Optional[str] = None,
    image_mime_type: Optional[str] = None,
) -> Dict[str, Any]:
    skip_rag = is_general_guidance_question(question) and lesson_id is None and course_id is None
    context_blocks = []
    sources = []

    # Khi học viên đang ở trong một bài học cụ thể, LUÔN nạp thẳng nội dung bài học đó
    # để các câu như "tóm tắt bài học này đi", "giải thích bài này" luôn có đủ ngữ cảnh.
    current_lesson = None
    if lesson_id is not None:
        try:
            current_lesson = db.fetch_lesson(lesson_id)
        except Exception:
            current_lesson = None

    resolved_course_id = course_id
    if resolved_course_id is None and current_lesson is not None:
        resolved_course_id = current_lesson.get("course_id")

    lesson_title_str = (current_lesson.get("title") if current_lesson else None)
    lesson_plain_text = ""
    if current_lesson:
        l_desc_tmp = strip_html(current_lesson.get("description"))
        l_cont_tmp = strip_html(current_lesson.get("content"))
        lesson_plain_text = "\n\n".join(p for p in [f"Tiêu đề: {lesson_title_str}", l_desc_tmp, l_cont_tmp] if p)

    # Feature 3: Multimodal Vision — phân tích ảnh chụp màn hình lỗi Excel/Word/PowerPoint/Code (Ctrl+V hoặc đính kèm)
    if image_base64:
        enriched_vis = context_provider.build_enriched_context(
            question=question or "phân tích ảnh lỗi",
            course_id=resolved_course_id,
            lesson_id=lesson_id,
            user_id=user_id,
        )
        vis_answer, vis_err = agent_features.ask_gemini_with_image(
            question=question,
            image_base64=image_base64,
            image_mime_type=image_mime_type or "image/png",
            lesson_text=lesson_plain_text,
            enriched_text=enriched_vis.get("context_text") or "",
            get_key_fn=get_gemini_key,
            get_model_fn=get_gemini_model,
        )
        if vis_answer:
            return {
                "answer": vis_answer,
                "sources": [],
                "hasContext": True,
                "engine": "python-rag-vision",
            }
        print(f"[Python-RAG] Vision fallback: {vis_err}")

    # Feature 1: AI Agent Navigation & Direct Web Actions (mở bài tiếp theo, hoàn thành bài, mở trang...)
    agent_res = agent_features.try_handle_agent_action(
        question=question,
        course_id=resolved_course_id,
        lesson_id=lesson_id,
    )
    if agent_res:
        return agent_res

    # Nếu học viên yêu cầu tạo bài tập thực hành -> tự động sinh đề + xuất file PDF để tải về & nộp bài chấm điểm
    if exercise_engine.is_exercise_request(question):
        ex, ex_err = exercise_engine.create_practice_exercise(
            question=question,
            lesson=current_lesson,
            call_gemini_fn=call_gemini,
            strip_html_fn=strip_html,
        )
        if ex:
            req_preview = "\n".join(f"{i}. {r}" for i, r in enumerate(ex.get("requirements") or [], start=1))
            card_payload = json.dumps(
                {
                    "id": ex["id"],
                    "title": ex["title"],
                    "software": ex["software"],
                    "exerciseType": ex.get("exerciseType") or "",
                    "difficulty": ex.get("difficulty") or "",
                    "pdfUrl": ex["pdfUrl"],
                    "acceptedTypes": ex["acceptedTypes"],
                    "submissionHint": ex.get("submissionHint") or "",
                },
                ensure_ascii=False,
            )
            answer_text = (
                f"Mình đã tạo xong **Phiếu bài tập thực hành** cho bạn và xuất sẵn file **PDF** để bạn tải về làm trực tiếp trên máy!\n\n"
                f"**{ex['title']}**\n"
                f"{req_preview}\n\n"
                f"Sau khi làm xong, hãy bấm **Nộp bài để AI chấm điểm** ngay bên dưới nhé.\n"
                f"[EXERCISE_CARD:{card_payload}]"
            )
            return {
                "answer": answer_text,
                "sources": [],
                "hasContext": bool(current_lesson),
                "engine": "python-rag",
                "exercise": ex,
            }
        # Nếu sinh PDF gặp lỗi, fallback tiếp về trả lời text bình thường
        print(f"[Python-RAG] Exercise PDF fallback: {ex_err}")

    # Feature 2: Socratic Voice Quiz tương tác ngay trong khung chat
    quiz_res = agent_features.try_handle_socratic_quiz(
        question=question,
        lesson_text=lesson_plain_text,
        lesson_title=lesson_title_str,
        call_gemini_fn=call_gemini,
    )
    if quiz_res:
        return quiz_res

    # Feature 4: Tự động tạo bộ Flashcards kèm nút Lưu vào Flashcards của tôi
    fc_res = agent_features.try_handle_flashcards(
        question=question,
        lesson_text=lesson_plain_text,
        lesson_title=lesson_title_str,
        call_gemini_fn=call_gemini,
    )
    if fc_res:
        return fc_res

    # Feature 6: Chế độ Dạy từng bước (Step-by-Step Guided Practice)
    guide_res = agent_features.try_handle_step_guide(
        question=question,
        lesson_text=lesson_plain_text,
        lesson_title=lesson_title_str,
        call_gemini_fn=call_gemini,
    )
    if guide_res:
        return guide_res

    if current_lesson:
            l_title = current_lesson.get("title") or f"Bài học #{lesson_id}"
            l_desc = strip_html(current_lesson.get("description"))
            l_content = strip_html(current_lesson.get("content"))
            lesson_text = "\n\n".join(p for p in [f"Tiêu đề: {l_title}", l_desc, l_content] if p)
            if lesson_text:
                context_blocks.append(f"[NỘI DUNG BÀI HỌC ĐANG XEM - {l_title}]\n{lesson_text[:6000]}")
                sources.append(
                    {
                        "title": l_title,
                        "snippet": (l_content or l_desc)[:180] + ("..." if len(l_content or l_desc) > 180 else ""),
                        "lessonId": lesson_id,
                        "courseId": current_lesson.get("course_id") or course_id,
                        "documentId": None,
                        "pageNumber": None,
                        "similarity": 1.0,
                    }
                )

    top_chunks = [] if (skip_rag or current_lesson is not None) else retrieve_top_chunks(question, course_id=course_id, lesson_id=lesson_id, top_k=4)
    min_score = 0.45 if (lesson_id is None and course_id is None) else 0.25
    for idx, (score, chunk) in enumerate(top_chunks, start=1):
        if score < min_score:
            continue
        title = chunk.get("source_title") or "Tài liệu khóa học"
        content = (chunk.get("content") or "").strip()
        context_blocks.append(f"[{title}]\n{content}")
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

    resolved_course_id = course_id
    if resolved_course_id is None and current_lesson is not None:
        resolved_course_id = current_lesson.get("course_id")

    enriched = context_provider.build_enriched_context(
        question=question,
        course_id=resolved_course_id,
        lesson_id=lesson_id,
        user_id=user_id,
    )
    enriched_text = enriched.get("context_text") or ""
    enriched_intents = enriched.get("intents") or {}

    system_prompt = (
        "Bạn là Clippy — trợ giảng AI thông minh, thân thiện của nền tảng học tập TechEdu Learning Hub. "
        "Hãy trả lời tự nhiên, ngắn gọn, rõ ràng và dễ hiểu bằng tiếng Việt. "
        "Nguyên tắc quan trọng:\n"
        "1. Khi học viên hỏi về bài tiếp theo, bài trước đó, mục lục hay số lượng bài trong khóa, hãy trả lời CHÍNH XÁC dựa trên khối [MỤC LỤC & VỊ TRÍ BÀI HỌC TRONG KHÓA].\n"
        "2. Khi học viên hỏi về tiến độ, lỗi sai cần ôn, điểm thi, XP, huy hiệu hoặc lộ trình cá nhân, hãy dựa trên khối [HỒ SƠ & TIẾN ĐỘ HỌC TẬP CỦA HỌC VIÊN HIỆN TẠI]; nếu không có dữ liệu cá nhân (chưa đăng nhập), hãy nhắc học viên đăng nhập để xem thông tin cá nhân hóa.\n"
        "3. Khi học viên hỏi về khóa học hoặc tính năng hệ thống TechEdu, hãy tư vấn dựa trên khối [THÔNG TIN HỆ THỐNG TECHEDU LEARNING HUB].\n"
        "4. Chỉ sử dụng các đoạn NGỮ CẢNH TÀI LIỆU nếu chúng thực sự liên quan đến câu hỏi; tuyệt đối không nhắc các nhãn kỹ thuật như 'Tài liệu 1, Tài liệu 2' hay bịa thông tin không có trong dữ liệu.\n"
        "5. Nếu có ví dụ hoặc các bước thực hành, trình bày gọn gàng bằng gạch đầu dòng.\n"
        "6. KHÔNG dùng cú pháp LaTeX (như $\\rightarrow$, $\\times$, $...$); hãy dùng ký hiệu Unicode trực tiếp (→, ←, ×, ≤, ≥, ≠) và dùng backtick cho phím tắt hoặc mã nguồn."
    )
    user_prompt_parts = []
    if enriched_text:
        user_prompt_parts.append(enriched_text)
    elif lesson_id is None and not enriched_intents.get("catalog"):
        catalog = format_courses_catalog()
        if catalog:
            user_prompt_parts.append("DANH SÁCH KHÓA HỌC HIỆN CÓ TRÊN HỆ THỐNG TECHEDU:\n" + catalog)
    if history:
        hist_lines = []
        for msg in history[-6:]:
            role = "Học viên" if msg.get("role") == "user" else "AI"
            hist_lines.append(f"{role}: {msg.get('content', '')}")
        user_prompt_parts.append("LỊCH SỬ HỘI THOẠI:\n" + "\n".join(hist_lines))
    if context_blocks:
        user_prompt_parts.append("NGỮ CẢNH TÀI LIỆU LIÊN QUAN:\n" + "\n\n".join(context_blocks))
    user_prompt_parts.append(f"CÂU HỎI CỦA HỌC VIÊN:\n{question}")
    full_user_prompt = "\n\n".join(user_prompt_parts)

    answer, err = call_gemini(system_prompt, full_user_prompt)
    if answer is not None:
        answer = clean_latex_symbols(answer)
    if answer is None:
        if context_blocks:
            bullets = "\n".join(f"- **{s['title']}**: {s['snippet']}" for s in sources[:3])
            answer = (
                f"**TechEdu AI Tutor**\n\n"
                f"Dựa trên tài liệu tìm thấy trong hệ thống:\n{bullets}\n\n"
                f"*(Ghi chú: {err})*"
            )
        else:
            answer = (
                f"**TechEdu AI Tutor**\n\n"
                f"Hệ thống đã nhận câu hỏi của bạn nhưng hiện chưa kết nối được mô hình AI (`{err}`). "
                f"Vui lòng kiểm tra cấu hình `GEMINI_API_KEY` rồi thử lại!"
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
    tip = answer.strip() if answer else f"Mẹo nhanh: Đừng ngại hỏi TechEdu AI bất kỳ khái niệm hay lỗi bài tập nào ở mục {topic}!"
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


def _extract_json_block(raw: str) -> Optional[Any]:
    if not raw:
        return None
    cleaned = raw.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence:
        cleaned = fence.group(1).strip()
    try:
        return json.loads(cleaned)
    except Exception:
        pass
    for start_ch, end_ch in (("{", "}"), ("[", "]")):
        s = cleaned.find(start_ch)
        e = cleaned.rfind(end_ch)
        if s != -1 and e != -1 and e > s:
            try:
                return json.loads(cleaned[s : e + 1])
            except Exception:
                continue
    return None


def _query_qdrant_optional(query_text: str, top_k: int = 4) -> List[Dict[str, Any]]:
    """Truy xuất ngữ cảnh bổ sung từ Qdrant nếu dịch vụ Qdrant đang chạy."""
    qdrant_url = os.getenv("QDRANT_URL", "http://localhost:6333").rstrip("/")
    collection = os.getenv("QDRANT_COLLECTION", "itlearning_chunks")
    try:
        vec = embed_text(query_text)
        resp = requests.post(
            f"{qdrant_url}/collections/{collection}/points/search",
            json={"vector": vec, "limit": top_k, "with_payload": True},
            timeout=3,
        )
        if resp.status_code == 200:
            hits = resp.json().get("result") or []
            out = []
            for h in hits:
                payload = h.get("payload") or {}
                out.append(
                    {
                        "title": payload.get("source_title") or payload.get("title") or "Tài liệu Qdrant",
                        "snippet": str(payload.get("content") or "")[:350],
                        "similarity": float(h.get("score") or 0.0),
                        "lessonId": payload.get("lesson_id"),
                        "courseId": payload.get("course_id"),
                    }
                )
            return out
    except Exception:
        pass
    return []


def analyze_competency(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Phân tích năng lực học viên sau bài đánh giá bằng RAG (Qdrant + PostgreSQL chunks) & Gemini LLM."""
    exam_title = str(payload.get("examTitle") or "Bài đánh giá năng lực")
    score = float(payload.get("score") or 0.0)
    max_score = float(payload.get("maxScore") or 10.0)
    pass_score = float(payload.get("passScore") or 5.0)
    passed = bool(payload.get("passed"))
    correct_count = int(payload.get("correctCount") or 0)
    total_questions = int(payload.get("totalQuestions") or 0)
    wrong_questions = payload.get("wrongQuestions") or []
    topic_breakdown = payload.get("topicBreakdown") or []
    available_lessons = payload.get("availableLessons") or []

    # 1. Xây dựng truy vấn RAG từ chủ đề yếu và câu trả lời sai
    weak_topics = [
        str(t.get("topic") or "")
        for t in topic_breakdown
        if float(t.get("accuracy") or 0) < 70 and t.get("topic")
    ]
    wrong_snippets = [str(w.get("content") or "")[:180] for w in wrong_questions[:6]]
    rag_query = " ".join(weak_topics + wrong_snippets).strip() or exam_title

    rag_sources: List[Dict[str, Any]] = []
    # Ưu tiên Qdrant nếu có dữ liệu
    rag_sources.extend(_query_qdrant_optional(rag_query, top_k=4))
    # Bổ sung từ PostgreSQL document_chunks RAG hiện có
    try:
        chunks = retrieve_top_chunks(rag_query, top_k=5)
        for ch in chunks:
            rag_sources.append(
                {
                    "title": ch.get("source_title") or "Bài giảng hệ thống",
                    "snippet": str(ch.get("content") or "")[:350],
                    "similarity": round(float(ch.get("similarity") or 0.0), 4),
                    "lessonId": ch.get("lesson_id"),
                    "courseId": ch.get("course_id"),
                }
            )
    except Exception as exc:
        print(f"[Python-RAG] Competency retrieve warning: {exc}")

    context_text = "\n\n".join(
        f"[{idx + 1}] {s.get('title')}: {s.get('snippet')}" for idx, s in enumerate(rag_sources[:6])
    )
    lessons_catalog = [
        {
            "lessonId": l.get("lessonId"),
            "courseId": l.get("courseId"),
            "title": l.get("title"),
            "courseTitle": l.get("courseTitle"),
            "url": l.get("url"),
        }
        for l in available_lessons[:25]
        if l.get("lessonId")
    ]
    lessons_by_id = {int(l["lessonId"]): l for l in lessons_catalog}

    system_prompt = (
        "Bạn là chuyên gia AI phân tích năng lực học tập trong hệ thống ITLearning (TechEdu). "
        "Hãy phân tích kết quả bài đánh giá của học viên hoàn toàn bằng tiếng Việt, khách quan, súc tích, mang tính sư phạm. "
        "TUYỆT ĐỐI KHÔNG tự tạo liên kết hay bài giảng không có trong danh sách bài giảng thực tế được cung cấp. "
        "Chỉ trả về duy nhất một JSON object hợp lệ (không thêm markdown thừa) theo cấu trúc:\n"
        "{\n"
        '  "overallFeedback": "Nhận xét tổng quan 2-4 câu về mức độ năng lực hiện tại",\n'
        '  "strengths": ["Kiến thức đã nắm vững 1", "..."],\n'
        '  "weaknesses": ["Kiến thức cần cải thiện 1", "..."],\n'
        '  "mistakeExplanations": [{"question": "tóm tắt câu hỏi", "topic": "chủ đề", "reason": "nguyên nhân trả lời sai và cách hiểu đúng"}],\n'
        '  "recommendedLessonIds": [{"lessonId": 123, "reason": "lý do nên ôn bài này"}],\n'
        '  "recommendedPractices": [{"title": "Tên chủ đề luyện tập", "topic": "Chủ đề", "reason": "lý do luyện tập"}],\n'
        '  "studyPlan": [{"step": 1, "title": "Bước ôn tập", "description": "Hành động cụ thể", "duration": "20 phút"}]\n'
        "}"
    )

    user_prompt = json.dumps(
        {
            "examTitle": exam_title,
            "scoreScale10": score,
            "maxScore": max_score,
            "passScore": pass_score,
            "passed": passed,
            "correctCount": correct_count,
            "totalQuestions": total_questions,
            "topicBreakdown": topic_breakdown,
            "wrongQuestions": wrong_questions[:10],
            "retrievedLectureContext": context_text,
            "availableSystemLessons": lessons_catalog,
        },
        ensure_ascii=False,
    )

    raw_text, err = call_gemini(system_prompt, user_prompt, temperature=0.25)
    parsed = _extract_json_block(raw_text or "") if raw_text else None

    if isinstance(parsed, dict) and parsed.get("overallFeedback"):
        # Chỉ giữ lại các bài giảng thực sự tồn tại trong hệ thống
        rec_lessons = []
        for item in parsed.get("recommendedLessonIds") or []:
            if not isinstance(item, dict):
                continue
            try:
                lid = int(item.get("lessonId"))
            except Exception:
                continue
            if lid in lessons_by_id:
                real_l = dict(lessons_by_id[lid])
                real_l["reason"] = str(item.get("reason") or "Ôn tập củng cố kiến thức liên quan.")
                rec_lessons.append(real_l)

        return {
            "success": True,
            "status": "COMPLETED",
            "modelUsed": get_gemini_model(),
            "overallFeedback": str(parsed.get("overallFeedback") or ""),
            "strengths": [str(x) for x in (parsed.get("strengths") or []) if x],
            "weaknesses": [str(x) for x in (parsed.get("weaknesses") or []) if x],
            "mistakeExplanations": parsed.get("mistakeExplanations") or [],
            "recommendedLessons": rec_lessons,
            "recommendedPractices": parsed.get("recommendedPractices") or [],
            "studyPlan": parsed.get("studyPlan") or [],
            "ragSources": rag_sources[:5],
        }

    # Fallback phân tích có cấu trúc khi LLM không khả dụng (không bao giờ làm lỗi trang kết quả)
    strengths = [
        f"{t.get('topic')} ({t.get('correct')}/{t.get('total')} câu đúng - {t.get('accuracy')}%)"
        for t in topic_breakdown
        if float(t.get("accuracy") or 0) >= 70
    ]
    weaknesses = [
        f"{t.get('topic')} ({t.get('correct')}/{t.get('total')} câu đúng - {t.get('accuracy')}%)"
        for t in topic_breakdown
        if float(t.get("accuracy") or 0) < 70
    ]
    mistake_explanations = [
        {
            "question": str(w.get("content") or "")[:140],
            "topic": str(w.get("topic") or "Chung"),
            "reason": str(w.get("explanation") or f"Cần đối chiếu lại đáp án đúng: {w.get('correctAnswer') or 'xem lời giải chi tiết'}."),
        }
        for w in wrong_questions[:5]
    ]
    rec_lessons = []
    for l in lessons_catalog[:3]:
        item = dict(l)
        item["reason"] = "Bài giảng liên quan trong hệ thống giúp củng cố kiến thức."
        rec_lessons.append(item)

    overall = (
        f"Bạn đạt {score:.2f}/10 điểm ({correct_count}/{total_questions} câu đúng) ở bài đánh giá \"{exam_title}\". "
        + ("Chúc mừng bạn đã đạt chuẩn năng lực yêu cầu!" if passed else f"Bạn cần đạt tối thiểu {pass_score:.2f}/10 điểm. Hãy tập trung ôn lại các chủ đề còn yếu.")
    )

    return {
        "success": True,
        "status": "FALLBACK",
        "modelUsed": "rule-based-fallback",
        "errorMessage": err,
        "overallFeedback": overall,
        "strengths": strengths or (["Hoàn thành toàn bộ bài đánh giá đúng thời gian quy định."] if passed else []),
        "weaknesses": weaknesses or ([] if passed else ["Cần ôn tập lại kiến thức nền tảng của các câu trả lời sai."]),
        "mistakeExplanations": mistake_explanations,
        "recommendedLessons": rec_lessons,
        "recommendedPractices": [
            {
                "title": f"Luyện tập chủ đề {w}",
                "topic": w,
                "reason": "Củng cố lại các dạng câu hỏi có tỷ lệ sai cao.",
            }
            for w in (weak_topics[:3] or [exam_title])
        ],
        "studyPlan": [
            {
                "step": 1,
                "title": "Xem lại các câu trả lời sai",
                "description": "Đọc kỹ giải thích từng câu chưa đúng để hiểu rõ bản chất kiến thức.",
                "duration": "15 phút",
            },
            {
                "step": 2,
                "title": "Ôn tập bài giảng liên quan",
                "description": "Học lại các bài giảng được đề xuất trong hệ thống đối với các chủ đề dưới 70%.",
                "duration": "30 phút",
            },
            {
                "step": 3,
                "title": "Luyện tập và làm lại bài đánh giá",
                "description": "Thực hành thêm tại mục Luyện tập kiến thức rồi làm lại bài đánh giá để đo mức tiến bộ.",
                "duration": "25 phút",
            },
        ],
        "ragSources": rag_sources[:5],
    }


def generate_assessment_questions(
    topic: Optional[str] = None,
    lesson_id: Optional[int] = None,
    num_questions: int = 5,
    difficulty: str = "MEDIUM",
    question_types: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """Sinh câu hỏi đánh giá năng lực bằng AI dựa trên nội dung bài giảng (cần giảng viên duyệt)."""
    n = max(1, min(int(num_questions or 5), 15))
    allowed_types = question_types or ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE"]
    context_text = ""
    if lesson_id:
        lesson = db.fetch_lesson(lesson_id)
        if lesson:
            context_text = f"{lesson.get('title', '')}\n{strip_html(lesson.get('content'))}"[:4000]
    if not context_text and topic:
        chunks = retrieve_top_chunks(topic, top_k=4)
        context_text = "\n\n".join(c.get("content", "") for c in chunks)[:4000]

    system_prompt = (
        "Bạn là giảng viên CNTT chuyên biên soạn câu hỏi đánh giá năng lực bằng tiếng Việt. "
        "Hãy tạo đúng danh sách JSON array các câu hỏi (không kèm văn bản thừa). "
        "Mỗi phần tử có dạng:\n"
        '{"content":"Nội dung câu hỏi","type":"SINGLE_CHOICE|MULTIPLE_CHOICE|TRUE_FALSE|FILL_IN_BLANK|MATCHING",'
        '"difficulty":"EASY|MEDIUM|HARD","explanation":"Giải thích đáp án chi tiết",'
        '"options":[{"content":"Phương án","isCorrect":true}],'
        '"correctTextAnswer":"đáp án điền chỗ trống (chỉ khi type=FILL_IN_BLANK)",'
        '"matchingPairs":[{"left":"Khái niệm","right":"Định nghĩa"}]}'
    )
    user_prompt = (
        f"Hãy tạo {n} câu hỏi đánh giá năng lực mức độ {difficulty}, sử dụng các loại câu hỏi: {', '.join(allowed_types)}.\n"
        f"Chủ đề: {topic or 'Kiến thức bài giảng'}\n"
        f"Nội dung bài giảng tham khảo:\n{context_text or 'Kiến thức CNTT tiêu chuẩn'}"
    )

    raw_text, _ = call_gemini(system_prompt, user_prompt, temperature=0.35)
    parsed = _extract_json_block(raw_text or "") if raw_text else None
    if isinstance(parsed, list) and parsed:
        cleaned = []
        for item in parsed[:n]:
            if not isinstance(item, dict) or not item.get("content"):
                continue
            q_type = str(item.get("type") or "SINGLE_CHOICE").upper()
            if q_type not in {"SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "FILL_IN_BLANK", "MATCHING"}:
                q_type = "SINGLE_CHOICE"
            cleaned.append(
                {
                    "content": str(item.get("content")).strip(),
                    "type": q_type,
                    "difficulty": str(item.get("difficulty") or difficulty).upper(),
                    "explanation": str(item.get("explanation") or "").strip(),
                    "options": item.get("options") or [],
                    "correctTextAnswer": str(item.get("correctTextAnswer") or "").strip(),
                    "matchingPairs": item.get("matchingPairs") or [],
                    "aiGenerated": True,
                    "aiVerified": False,
                }
            )
        if cleaned:
            return cleaned

    return [
        {
            "content": f"Câu hỏi đánh giá #{i + 1} về {topic or 'nội dung bài giảng'} (AI tạo nháp - cần giảng viên kiểm tra)",
            "type": "SINGLE_CHOICE",
            "difficulty": difficulty,
            "explanation": "Giảng viên vui lòng cập nhật nội dung và xác nhận câu hỏi trước khi xuất bản.",
            "options": [
                {"content": "Đáp án đúng mẫu", "isCorrect": True},
                {"content": "Đáp án nhiễu 1", "isCorrect": False},
                {"content": "Đáp án nhiễu 2", "isCorrect": False},
                {"content": "Đáp án nhiễu 3", "isCorrect": False},
            ],
            "correctTextAnswer": "",
            "matchingPairs": [],
            "aiGenerated": True,
            "aiVerified": False,
        }
        for i in range(n)
    ]
