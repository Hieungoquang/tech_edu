import io
import json
import os
import random
import re
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fpdf import FPDF

BASE_DIR = Path(__file__).resolve().parent
EXERCISES_DIR = BASE_DIR / "generated_exercises"
EXERCISES_DIR.mkdir(parents=True, exist_ok=True)

EXERCISE_REQUEST_PATTERN = re.compile(
    r"(tạo|cho\s+(mình|tôi|em)|ra|gợi\s+ý|làm|đổi|sinh)\s+.*?(bài\s+tập|đề\s+thực\s+hành|bài\s+thực\s+hành|đề\s+bài|đề\s+khác|đề\s+mới)|"
    r"bài\s+tập\s+(thực\s+hành|tham\s+khảo|áp\s+dụng|về\s+nhà|ôn\s+tập|nâng\s+cao|cơ\s+bản|tình\s+huống|khác|mới)",
    re.IGNORECASE,
)

EXERCISE_VARIATIONS = [
    ("Tình huống công sở", "Soạn thảo / xử lý dữ liệu cho phòng Hành chính - Nhân sự (thông báo, danh sách nhân sự, lịch họp)"),
    ("Tình huống kinh doanh", "Xây dựng tài liệu / bảng tính / slide cho cửa hàng hoặc doanh nghiệp bán lẻ (báo cáo doanh thu, danh mục sản phẩm, bảng giá)"),
    ("Tình huống học tập - sinh viên", "Lập kế hoạch học tập, bảng điểm môn học, báo cáo đồ án hoặc bài thuyết trình nhóm"),
    ("Tình huống tổ chức sự kiện", "Chuẩn bị kế hoạch, danh sách khách mời, ngân sách hoặc thư mời cho một hội thảo / CLB"),
    ("Bài tập sửa lỗi & chuẩn hóa", "Đưa sẵn một đoạn dữ liệu/văn bản mẫu còn lộn xộn hoặc thiếu định dạng để học viên sao chép, sắp xếp và chuẩn hóa lại theo đúng kỹ thuật bài học"),
    ("Bài tập thực chiến tổng hợp", "Kết hợp kỹ năng chính của bài học với tình huống thực tế nhiều bước có yêu cầu trình bày chuyên nghiệp"),
]


def is_exercise_request(question: str) -> bool:
    q = (question or "").strip()
    if not q or len(q) > 260:
        return False
    return bool(EXERCISE_REQUEST_PATTERN.search(q))


def _find_vietnamese_fonts() -> Tuple[Optional[str], Optional[str]]:
    candidates = [
        (r"C:\Windows\Fonts\arial.ttf", r"C:\Windows\Fonts\arialbd.ttf"),
        (r"C:\Windows\Fonts\tahoma.ttf", r"C:\Windows\Fonts\tahomabd.ttf"),
        (r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\segoeuib.ttf"),
        ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ]
    for regular, bold in candidates:
        if os.path.isfile(regular):
            return regular, bold if os.path.isfile(bold) else regular
    return None, None


def _safe_pdf_text(text: str) -> str:
    if not text:
        return ""
    # Remove emojis / 4-byte unicode chars that standard TTF fonts cannot render
    cleaned = re.sub(r"[\U00010000-\U0010FFFF]", "", str(text))
    cleaned = cleaned.replace("\r\n", "\n").replace("\t", "    ")
    return cleaned.strip()


def render_exercise_pdf(exercise: Dict[str, Any], output_path: Path) -> Path:
    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    regular_font, bold_font = _find_vietnamese_fonts()
    font_family = "Helvetica"
    if regular_font:
        font_family = "VNFont"
        pdf.add_font(font_family, "", regular_font, uni=True)
        pdf.add_font(font_family, "B", bold_font or regular_font, uni=True)

    # Top Orange Banner
    pdf.set_fill_color(249, 115, 22)
    pdf.rect(0, 0, 210, 26, style="F")
    pdf.set_xy(15, 6)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font(font_family, "B", 15)
    pdf.cell(0, 7, _safe_pdf_text("TECHEDU LEARNING HUB"), new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(15)
    pdf.set_font(font_family, "", 10)
    pdf.cell(0, 6, _safe_pdf_text("PHIẾU BÀI TẬP THỰC HÀNH (TẠO TỰ ĐỘNG BỞI CLIPPY AI)"), new_x="LMARGIN", new_y="NEXT")

    pdf.ln(8)
    pdf.set_text_color(17, 24, 39)
    epw = pdf.epw

    def write_multi(h: float, text: str, border: int = 0, fill: bool = False):
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(epw, h, _safe_pdf_text(text), border=border, fill=fill, new_x="LMARGIN", new_y="NEXT")

    # Title
    pdf.set_font(font_family, "B", 15)
    write_multi(8, exercise.get("title") or "BÀI TẬP THỰC HÀNH")
    pdf.ln(2)

    # Metadata bar
    meta_parts = []
    if exercise.get("lessonTitle"):
        meta_parts.append(f"Bài học: {exercise['lessonTitle']}")
    if exercise.get("software"):
        meta_parts.append(f"Phần mềm: {exercise['software']}")
    if exercise.get("exerciseType"):
        meta_parts.append(f"Dạng bài: {exercise['exerciseType']}")
    if exercise.get("difficulty"):
        meta_parts.append(f"Mức độ: {exercise['difficulty']}")
    meta_parts.append(f"Mã đề: {exercise.get('id', '')}")
    meta_parts.append(f"Ngày tạo: {datetime.now().strftime('%d/%m/%Y %H:%M')}")

    pdf.set_fill_color(255, 247, 237)
    pdf.set_draw_color(253, 186, 116)
    pdf.set_font(font_family, "", 9.5)
    pdf.set_text_color(124, 45, 18)
    write_multi(6.5, "  |  ".join(meta_parts), border=1, fill=True)
    pdf.ln(4)

    # Objective
    pdf.set_text_color(17, 24, 39)
    if exercise.get("objective"):
        pdf.set_font(font_family, "B", 11.5)
        pdf.set_x(pdf.l_margin)
        pdf.cell(epw, 7, _safe_pdf_text("1. Mục tiêu bài tập"), new_x="LMARGIN", new_y="NEXT")
        pdf.set_font(font_family, "", 10.5)
        write_multi(6.2, exercise["objective"])
        pdf.ln(3)

    # Requirements
    pdf.set_font(font_family, "B", 11.5)
    pdf.set_x(pdf.l_margin)
    pdf.cell(epw, 7, _safe_pdf_text("2. Yêu cầu thực hành chi tiết"), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font(font_family, "", 10.5)
    requirements = exercise.get("requirements") or []
    for idx, req in enumerate(requirements, start=1):
        write_multi(6.2, f"Bước {idx}: {req}")
        pdf.ln(1)
    pdf.ln(2)

    # Sample data if provided
    if exercise.get("sampleData"):
        pdf.set_font(font_family, "B", 11.5)
        pdf.set_x(pdf.l_margin)
        pdf.cell(epw, 7, _safe_pdf_text("3. Dữ liệu mẫu tham khảo"), new_x="LMARGIN", new_y="NEXT")
        pdf.set_fill_color(248, 250, 252)
        pdf.set_draw_color(203, 213, 225)
        pdf.set_font(font_family, "", 10)
        write_multi(6, exercise["sampleData"], border=1, fill=True)
        pdf.ln(3)

    # Rubric
    rubric = exercise.get("rubric") or []
    if rubric:
        section_no = 4 if exercise.get("sampleData") else 3
        pdf.set_font(font_family, "B", 11.5)
        pdf.set_x(pdf.l_margin)
        pdf.cell(epw, 7, _safe_pdf_text(f"{section_no}. Tiêu chí chấm điểm (Thang 10 điểm)"), new_x="LMARGIN", new_y="NEXT")
        pdf.set_font(font_family, "", 10)
        for item in rubric:
            crit = item.get("criterion") or ""
            pts = item.get("maxPoints", 0)
            write_multi(6, f"- {crit} ({pts} điểm)")
        pdf.ln(3)

    # Submission instructions
    hint = exercise.get("submissionHint") or (
        "Sau khi hoàn thành bài làm trên máy tính, hãy lưu file (.docx, .xlsx, .pptx hoặc .pdf) "
        "và tải trực tiếp lên khung chat Clippy AI để được chấm điểm và nhận xét chi tiết."
    )
    pdf.set_fill_color(240, 253, 244)
    pdf.set_draw_color(134, 239, 172)
    pdf.set_text_color(22, 101, 52)
    pdf.set_font(font_family, "B", 10)
    write_multi(6.2, f"Hướng dẫn nộp bài: {hint}", border=1, fill=True)

    pdf.output(str(output_path))
    return output_path


def save_exercise_record(exercise: Dict[str, Any]) -> None:
    meta_path = EXERCISES_DIR / f"{exercise['id']}.json"
    meta_path.write_text(json.dumps(exercise, ensure_ascii=False, indent=2), encoding="utf-8")


def load_exercise_record(exercise_id: str) -> Optional[Dict[str, Any]]:
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "", exercise_id or "")
    if not safe_id:
        return None
    meta_path = EXERCISES_DIR / f"{safe_id}.json"
    if not meta_path.is_file():
        return None
    try:
        return json.loads(meta_path.read_text(encoding="utf-8"))
    except Exception:
        return None


def get_exercise_pdf_path(exercise_id: str) -> Optional[Path]:
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "", exercise_id or "")
    if not safe_id:
        return None
    pdf_path = EXERCISES_DIR / f"{safe_id}.pdf"
    return pdf_path if pdf_path.is_file() else None


def detect_accepted_extensions(software: str) -> str:
    sw = (software or "").lower()
    if "excel" in sw:
        return ".xlsx,.xls,.pdf"
    if "powerpoint" in sw or "ppt" in sw:
        return ".pptx,.ppt,.pdf"
    if "word" in sw:
        return ".docx,.doc,.pdf"
    return ".docx,.xlsx,.pptx,.pdf,.txt"


def _get_recent_history_for_lesson(lesson_id: Optional[int], limit: int = 6) -> Tuple[List[str], List[str]]:
    titles: List[str] = []
    types: List[str] = []
    try:
        files = sorted(EXERCISES_DIR.glob("ex_*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
        for fp in files[:25]:
            try:
                rec = json.loads(fp.read_text(encoding="utf-8"))
                if lesson_id is None or rec.get("lessonId") == lesson_id:
                    t = (rec.get("title") or "").strip()
                    et = (rec.get("exerciseType") or "").strip()
                    if t and t not in titles:
                        titles.append(t)
                    if et and et not in types:
                        types.append(et)
                    if len(titles) >= limit:
                        break
            except Exception:
                continue
    except Exception:
        pass
    return titles, types


def _detect_requested_difficulty(question: str) -> str:
    q = (question or "").lower()
    if any(k in q for k in ("nâng cao", "khó", "thử thách", "chuyên sâu", "phức tạp")):
        return "Nâng cao"
    if any(k in q for k in ("dễ", "cơ bản", "nhẹ nhàng", "người mới")):
        return "Cơ bản"
    if any(k in q for k in ("trung bình", "vừa")):
        return "Trung bình"
    return random.choice(["Cơ bản", "Trung bình", "Nâng cao"])


def create_practice_exercise(
    question: str,
    lesson: Optional[Dict[str, Any]],
    call_gemini_fn,
    strip_html_fn,
) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    lesson_title = (lesson or {}).get("title") or "Tin học văn phòng"
    lesson_desc = strip_html_fn((lesson or {}).get("description"))
    lesson_content = strip_html_fn((lesson or {}).get("content"))
    recent_titles, recent_types = _get_recent_history_for_lesson((lesson or {}).get("id"))
    fresh_variations = [v for v in EXERCISE_VARIATIONS if v[0] not in recent_types[:3]]
    var_type, var_context = random.choice(fresh_variations or EXERCISE_VARIATIONS)
    difficulty = _detect_requested_difficulty(question)

    system_prompt = (
        "Bạn là giảng viên Tin học văn phòng (Word, Excel, PowerPoint) sáng tạo của hệ thống TechEdu Learning Hub. "
        "Hãy thiết kế một BÀI TẬP THỰC HÀNH MỚI LẠ, ĐA DẠNG và SÁT THỰC TẾ dựa trên bài học để học viên tải file PDF đề bài về tự làm trên máy rồi nộp file chấm điểm.\n"
        "CHỈ trả về DUY NHẤT một đối tượng JSON hợp lệ (không thêm markdown ```json, không giải thích ngoài JSON) theo cấu trúc:\n"
        "{\n"
        '  "title": "Tên bài tập thực hành cụ thể, sinh động theo tình huống",\n'
        '  "software": "Microsoft Word | Microsoft Excel | Microsoft PowerPoint",\n'
        '  "exerciseType": "Dạng bài tập (VD: Tình huống kinh doanh / Sửa lỗi & chuẩn hóa / Thực chiến tổng hợp)",\n'
        '  "difficulty": "Cơ bản | Trung bình | Nâng cao",\n'
        '  "objective": "Mục tiêu thực hành (1-2 câu)",\n'
        '  "requirements": ["Yêu cầu bước 1 cụ thể, dễ kiểm tra", "Yêu cầu bước 2...", "Yêu cầu bước 3...", "Yêu cầu bước 4..."],\n'
        '  "sampleData": "Dữ liệu văn bản/bảng mẫu cụ thể, sinh động để học viên dùng thực hành (bắt buộc có nếu bài cần dữ liệu đầu vào)",\n'
        '  "rubric": [\n'
        '    {"criterion": "Tiêu chí 1", "maxPoints": 2.5},\n'
        '    {"criterion": "Tiêu chí 2", "maxPoints": 2.5},\n'
        '    {"criterion": "Tiêu chí 3", "maxPoints": 2.5},\n'
        '    {"criterion": "Tiêu chí 4", "maxPoints": 2.5}\n'
        '  ],\n'
        '  "submissionHint": "Hướng dẫn ngắn gọn định dạng file cần nộp (.docx / .xlsx / .pptx)"\n'
        "}\n"
        "Quy tắc quan trọng:\n"
        "- Tổng maxPoints trong rubric PHẢI đúng bằng 10.\n"
        "- Tạo đề bài độc đáo theo bối cảnh được gợi ý (trừ khi học viên chỉ định rõ chủ đề khác thì ưu tiên yêu cầu học viên).\n"
        "- Tránh lặp lại các đề bài đã tạo trước đó."
    )

    user_parts = [
        f"YÊU CẦU CỦA HỌC VIÊN: {question}",
        f"HƯỚNG ĐA DẠNG HÓA ĐỀ XUẤT:\n- Dạng bài: {var_type}\n- Bối cảnh gợi ý: {var_context}\n- Mức độ: {difficulty}",
    ]
    if recent_titles:
        user_parts.append(
            "CÁC ĐỀ BÀI ĐÃ TẠO TRƯỚC ĐÓ (HÃY TẠO Ý TƯỞNG KHÁC HOÀN TOÀN):\n"
            + "\n".join(f"- {t}" for t in recent_titles)
        )
    if lesson:
        user_parts.append(
            f"BÀI HỌC ĐANG XEM: {lesson_title}\n"
            f"{lesson_desc}\n\n"
            f"NỘI DUNG BÀI HỌC:\n{lesson_content[:5000]}"
        )
    else:
        user_parts.append("Học viên đang ở ngoài bài học cụ thể; hãy tạo bài tập thực hành phù hợp với yêu cầu.")

    raw, err = call_gemini_fn(system_prompt, "\n\n".join(user_parts), temperature=0.75)
    if not raw:
        return None, err or "Không thể tạo đề bài tập thực hành."

    start_idx = raw.find("{")
    end_idx = raw.rfind("}")
    if start_idx < 0 or end_idx <= start_idx:
        return None, "AI không trả về đúng định dạng đề bài JSON."

    try:
        data = json.loads(raw[start_idx : end_idx + 1])
    except Exception as exc:
        return None, f"Lỗi phân tích đề bài JSON: {exc}"

    exercise_id = f"ex_{uuid.uuid4().hex[:10]}"
    software = data.get("software") or "Microsoft Word"
    exercise: Dict[str, Any] = {
        "id": exercise_id,
        "lessonId": (lesson or {}).get("id"),
        "courseId": (lesson or {}).get("course_id"),
        "lessonTitle": lesson_title,
        "title": data.get("title") or f"Bài tập thực hành: {lesson_title}",
        "software": software,
        "exerciseType": data.get("exerciseType") or var_type,
        "difficulty": data.get("difficulty") or difficulty,
        "objective": data.get("objective") or "",
        "requirements": data.get("requirements") or [],
        "sampleData": data.get("sampleData") or "",
        "rubric": data.get("rubric") or [],
        "submissionHint": data.get("submissionHint") or "",
        "acceptedTypes": detect_accepted_extensions(software),
        "pdfUrl": f"/api/rag/exercise/{exercise_id}/pdf",
        "createdAt": datetime.now().isoformat(),
    }

    pdf_path = EXERCISES_DIR / f"{exercise_id}.pdf"
    render_exercise_pdf(exercise, pdf_path)
    save_exercise_record(exercise)
    return exercise, None


def extract_submission_text(file_bytes: bytes, filename: str) -> Tuple[str, List[str]]:
    ext = Path(filename or "").suffix.lower()
    details: List[str] = []

    if ext == ".docx":
        import docx

        d = docx.Document(io.BytesIO(file_bytes))
        lines: List[str] = []
        para_count = 0
        for idx, p in enumerate(d.paragraphs, start=1):
            txt = (p.text or "").strip()
            if not txt:
                continue
            para_count += 1
            fmt_tags = []
            if p.alignment is not None:
                fmt_tags.append(f"align={p.alignment}")
            if p.style and p.style.name:
                fmt_tags.append(f"style={p.style.name}")
            bold = any(r.bold for r in p.runs if (r.text or "").strip())
            italic = any(r.italic for r in p.runs if (r.text or "").strip())
            underline = any(r.underline for r in p.runs if (r.text or "").strip())
            if bold:
                fmt_tags.append("Bold")
            if italic:
                fmt_tags.append("Italic")
            if underline:
                fmt_tags.append("Underline")
            tag_str = f" [{', '.join(fmt_tags)}]" if fmt_tags else ""
            lines.append(f"Đoạn {para_count}{tag_str}: {txt}")

        for t_idx, table in enumerate(d.tables, start=1):
            lines.append(f"--- Bảng {t_idx} ({len(table.rows)} dòng x {len(table.columns)} cột) ---")
            for row in table.rows:
                row_txt = " | ".join((c.text or "").strip() for c in row.cells)
                if row_txt.strip(" |"):
                    lines.append(row_txt)

        details.append(f"File Word (.docx): {para_count} đoạn văn, {len(d.tables)} bảng.")
        return "\n".join(lines)[:8000], details

    if ext in {".xlsx", ".xlsm"}:
        import openpyxl

        wb_formulas = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=False)
        wb_values = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        lines = []
        formula_count = 0
        for sheet_name in wb_formulas.sheetnames:
            ws_f = wb_formulas[sheet_name]
            ws_v = wb_values[sheet_name]
            lines.append(f"=== Sheet: {sheet_name} ({ws_f.max_row} dòng x {ws_f.max_column} cột) ===")
            for r in range(1, min(ws_f.max_row + 1, 60)):
                row_items = []
                for c in range(1, min(ws_f.max_column + 1, 20)):
                    cell_f = ws_f.cell(r, c)
                    val_f = cell_f.value
                    val_v = ws_v.cell(r, c).value
                    if val_f is None:
                        continue
                    coord = cell_f.coordinate
                    if isinstance(val_f, str) and val_f.startswith("="):
                        formula_count += 1
                        row_items.append(f"{coord}: {val_f} (kq={val_v})")
                    else:
                        row_items.append(f"{coord}: {val_f}")
                if row_items:
                    lines.append(" | ".join(row_items))
        details.append(f"File Excel (.xlsx): {len(wb_formulas.sheetnames)} sheet, {formula_count} công thức.")
        return "\n".join(lines)[:8000], details

    if ext == ".pptx":
        from pptx import Presentation

        prs = Presentation(io.BytesIO(file_bytes))
        lines = []
        for idx, slide in enumerate(prs.slides, start=1):
            slide_texts = []
            shape_count = len(slide.shapes)
            for sh in slide.shapes:
                if sh.has_text_frame:
                    t = (sh.text_frame.text or "").strip()
                    if t:
                        slide_texts.append(t)
                if sh.has_table:
                    for row in sh.table.rows:
                        row_txt = " | ".join((c.text or "").strip() for c in row.cells)
                        if row_txt.strip(" |"):
                            slide_texts.append(f"[Bảng] {row_txt}")
            lines.append(f"=== Slide {idx} ({shape_count} đối tượng) ===")
            lines.extend(slide_texts or ["(Slide trống)"])
        details.append(f"File PowerPoint (.pptx): {len(prs.slides)} slide.")
        return "\n".join(lines)[:8000], details

    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(file_bytes))
        pages = []
        for idx, page in enumerate(reader.pages, start=1):
            t = (page.extract_text() or "").strip()
            if t:
                pages.append(f"--- Trang {idx} ---\n{t}")
        details.append(f"File PDF: {len(reader.pages)} trang.")
        return "\n\n".join(pages)[:8000], details

    # Fallback plain text
    txt = file_bytes.decode("utf-8", errors="ignore").strip()
    details.append(f"File văn bản ({ext or 'unknown'}): {len(txt)} ký tự.")
    return txt[:8000], details


def grade_exercise_submission(
    exercise_id: str,
    file_bytes: bytes,
    filename: str,
    call_gemini_fn,
) -> Dict[str, Any]:
    exercise = load_exercise_record(exercise_id)
    if not exercise:
        return {"success": False, "error": "Không tìm thấy mã bài tập này. Bạn hãy tạo bài tập mới rồi nộp lại nhé."}

    try:
        extracted_text, file_details = extract_submission_text(file_bytes, filename)
    except Exception as exc:
        return {"success": False, "error": f"Không thể đọc file '{filename}': {exc}"}

    if not extracted_text.strip():
        return {
            "success": True,
            "score": 0.0,
            "maxScore": 10.0,
            "summary": "File nộp hiện đang trống hoặc không trích xuất được nội dung văn bản. Bạn hãy kiểm tra lại bài làm rồi nộp lại nhé!",
            "criteriaResults": [],
            "strengths": [],
            "improvements": ["Hãy nhập đầy đủ nội dung theo các bước yêu cầu trong file PDF đề bài và lưu lại trước khi nộp."],
            "fileDetails": file_details,
            "exerciseTitle": exercise.get("title"),
            "fileName": filename,
        }

    req_lines = "\n".join(f"{i}. {r}" for i, r in enumerate(exercise.get("requirements") or [], start=1))
    rubric_lines = "\n".join(
        f"- {item.get('criterion')} (tối đa {item.get('maxPoints')} điểm)"
        for item in (exercise.get("rubric") or [])
    )

    system_prompt = (
        "Bạn là giảng viên Tin học văn phòng công tâm của TechEdu Learning Hub. "
        "Hãy chấm điểm bài nộp của học viên dựa trên ĐỀ BÀI, RUBRIC và NỘI DUNG TRÍCH XUẤT TỪ FILE NỘP.\n"
        "CHỈ trả về DUY NHẤT một đối tượng JSON hợp lệ (không markdown ```json) theo mẫu:\n"
        "{\n"
        '  "score": 8.5,\n'
        '  "summary": "Nhận xét tổng quan ngắn gọn 2-3 câu bằng tiếng Việt",\n'
        '  "criteriaResults": [\n'
        '    {"criterion": "Tên tiêu chí", "earned": 2.5, "max": 2.5, "comment": "Nhận xét ngắn gọn"}\n'
        '  ],\n'
        '  "strengths": ["Điểm làm tốt 1"],\n'
        '  "improvements": ["Điểm cần cải thiện 1"]\n'
        "}\n"
        "Lưu ý: score phải bằng tổng earned của các tiêu chí (từ 0 đến 10, làm tròn 0.5 hoặc 0.1). Chấm khách quan dựa đúng trên nội dung thực tế học viên làm."
    )

    user_prompt = (
        f"=== ĐỀ BÀI THỰC HÀNH ===\n"
        f"Tiêu đề: {exercise.get('title')}\n"
        f"Phần mềm: {exercise.get('software')}\n"
        f"Mục tiêu: {exercise.get('objective')}\n"
        f"Các yêu cầu:\n{req_lines}\n\n"
        f"=== RUBRIC CHẤM ĐIỂM (THANG 10) ===\n{rubric_lines}\n\n"
        f"=== THÔNG TIN FILE NỘP ===\n"
        f"Tên file: {filename}\n"
        f"Phân tích cấu trúc: {'; '.join(file_details)}\n\n"
        f"=== NỘI DUNG BÀI LÀM HỌC VIÊN ===\n{extracted_text}"
    )

    raw, err = call_gemini_fn(system_prompt, user_prompt, temperature=0.2)
    if not raw:
        return {"success": False, "error": f"AI chấm bài tạm thời gặp lỗi: {err}"}

    start_idx = raw.find("{")
    end_idx = raw.rfind("}")
    if start_idx < 0 or end_idx <= start_idx:
        return {"success": False, "error": "AI trả về kết quả chấm bài không đúng định dạng JSON."}

    try:
        parsed = json.loads(raw[start_idx : end_idx + 1])
    except Exception as exc:
        return {"success": False, "error": f"Lỗi đọc kết quả chấm bài: {exc}"}

    score = float(parsed.get("score", 0.0))
    score = round(max(0.0, min(10.0, score)), 1)

    return {
        "success": True,
        "score": score,
        "maxScore": 10.0,
        "summary": parsed.get("summary") or "Đã hoàn tất chấm bài thực hành.",
        "criteriaResults": parsed.get("criteriaResults") or [],
        "strengths": parsed.get("strengths") or [],
        "improvements": parsed.get("improvements") or [],
        "fileDetails": file_details,
        "exerciseTitle": exercise.get("title"),
        "fileName": filename,
    }
