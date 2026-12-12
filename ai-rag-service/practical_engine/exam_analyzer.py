import io
import json
import os
import re
import shutil
from typing import Any, Callable, Dict, List, Optional, Tuple

from docx import Document
from pydantic import BaseModel, Field, ValidationError

try:
    import fitz  # PyMuPDF
except Exception:
    fitz = None

try:
    import pytesseract
    from PIL import Image
except Exception:
    pytesseract = None
    Image = None

from pypdf import PdfReader


class AnalyzedCriterionItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str = ""
    criterionType: str = Field(..., min_length=1, max_length=50)
    targetObject: str = ""
    propertyName: str = ""
    expectedValue: str = ""
    unit: str = ""
    conditionType: str = "EQUALS"
    score: float = Field(default=0.5, ge=0.0, le=10.0)
    gradingMode: str = "AUTO"  # AUTO | MANUAL | AI_ASSISTED
    automationSupport: str = "FULL"  # FULL | PARTIAL | MANUAL
    verificationStatus: str = "VERIFIED"  # VERIFIED | NEEDS_CONFIRMATION


class AnalyzedExamResponse(BaseModel):
    extractedText: str = ""
    summary: str = ""
    suggestedTitle: str = ""
    subjectCode: str = "WORD"
    ocrUsed: bool = False
    scoreSuggestedByAi: bool = False
    criteria: List[AnalyzedCriterionItem] = Field(default_factory=list)


SUBJECT_CRITERION_TYPES: Dict[str, List[str]] = {
    "WORD": [
        "PAGE_SIZE", "PAGE_ORIENTATION", "MARGIN", "FONT", "FONT_SIZE", "TEXT_COLOR",
        "TITLE_FORMAT", "TEXT_BOLD", "TEXT_ITALIC", "TEXT_UNDERLINE", "ALIGNMENT",
        "LINE_SPACING", "PARAGRAPH_FORMAT", "PARAGRAPH_BORDER", "INDENT", "HEADING_STYLE", "BULLET_LIST",
        "TABLE", "TABLE_MERGE", "TABLE_STYLE", "IMAGE", "HEADER", "FOOTER",
        "PAGE_NUMBER", "PAGE_BREAK", "HYPERLINK", "COLUMNS", "DROP_CAP",
        "PAGE_BORDER", "WATERMARK", "TOC", "CONTAINS_TEXT", "VISUAL_LAYOUT",
    ],
    "EXCEL": [
        "SHEET_COUNT", "SHEET_NAME", "CELL_VALUE", "CELL_FORMULA", "FORMULA_FUNCTION",
        "CELL_REFERENCE", "NUMBER_FORMAT", "CELL_FONT", "CELL_BOLD", "CELL_FILL",
        "CELL_ALIGNMENT", "BORDER", "MERGED_CELLS", "COL_ROW_SIZE", "SORTED",
        "AUTO_FILTER", "CONDITIONAL_FORMAT", "DATA_VALIDATION", "CHART",
        "FREEZE_PANE", "PIVOT_TABLE", "CONTAINS_TEXT",
    ],
    "POWERPOINT": [
        "SLIDE_COUNT", "SLIDE_ORDER", "SLIDE_TITLE", "SLIDE_LAYOUT", "SLIDE_SIZE",
        "SLIDE_BACKGROUND", "THEME", "TRANSITION", "ANIMATION", "IMAGE", "SHAPE",
        "TABLE", "CHART", "SMARTART", "HYPERLINK", "OBJECT_POSITION", "NOTES",
        "FONT", "FONT_SIZE", "TEXT_FORMAT", "CONTAINS_TEXT", "VISUAL_DESIGN",
    ],
}


def _int_color_to_hex(color_val: Any) -> Optional[str]:
    if not isinstance(color_val, int):
        return None
    r = (color_val >> 16) & 0xFF
    g = (color_val >> 8) & 0xFF
    b = color_val & 0xFF
    # Ignore near-black default text colors
    if r < 35 and g < 35 and b < 35:
        return None
    return f"#{r:02X}{g:02X}{b:02X}"


def _is_bbox_inside_any_box(bbox: Tuple[float, float, float, float], boxes: List[Tuple[float, float, float, float]]) -> bool:
    x0, y0, x1, y1 = bbox
    cx = (x0 + x1) / 2.0
    cy = (y0 + y1) / 2.0
    for bx0, by0, bx1, by1 in boxes:
        if (bx0 - 4) <= cx <= (bx1 + 4) and (by0 - 4) <= cy <= (by1 + 4):
            return True
    return False


def extract_text_from_pdf(file_bytes: bytes) -> Tuple[str, bool]:
    """Đọc đề từ PDF bằng PyMuPDF kèm phân tích định dạng từng dòng (đậm, nghiêng, màu chữ, đóng khung, căn lề), fallback Tesseract OCR nếu PDF scan."""
    ocr_used = False
    if fitz is not None:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        pages_text: List[str] = []
        has_tesseract = pytesseract is not None and Image is not None and shutil.which("tesseract") is not None
        for idx, page in enumerate(doc):
            plain_txt = (page.get_text("text") or "").strip()
            if len(plain_txt) < 25 and has_tesseract:
                try:
                    pix = page.get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_txt = (pytesseract.image_to_string(img, lang="vie+eng") or "").strip()
                    if ocr_txt:
                        pages_text.append(f"--- Trang {idx + 1} ---\n{ocr_txt}")
                        ocr_used = True
                        continue
                except Exception:
                    pass

            # Collect drawn rectangles/borders/shaded boxes on the page
            page_boxes: List[Tuple[float, float, float, float]] = []
            try:
                page_w = float(page.rect.width or 595.0)
                page_h = float(page.rect.height or 842.0)
                for dr in page.get_drawings() or []:
                    rect = dr.get("rect")
                    if not rect:
                        continue
                    w = rect.width
                    h = rect.height
                    # Filter out tiny ticks or full-page background rects
                    if w >= 40 and h >= 12 and not (w > page_w * 0.95 and h > page_h * 0.95):
                        if dr.get("color") is not None or dr.get("fill") is not None:
                            page_boxes.append((rect.x0, rect.y0, rect.x1, rect.y1))
            except Exception:
                page_w = 595.0

            formatted_lines: List[str] = []
            try:
                page_dict = page.get_text("dict") or {}
                for block in page_dict.get("blocks", []):
                    if block.get("type") != 0:
                        continue
                    for line in block.get("lines", []):
                        spans = line.get("spans", [])
                        line_text = "".join(s.get("text", "") for s in spans).strip()
                        if not line_text:
                            continue

                        total_chars = 0
                        bold_chars = 0
                        italic_chars = 0
                        colors: List[str] = []
                        sizes: List[float] = []
                        fonts: List[str] = []

                        for sp in spans:
                            st = (sp.get("text") or "").strip()
                            if not st:
                                continue
                            n = len(st)
                            total_chars += n
                            flags = int(sp.get("flags") or 0)
                            fname = str(sp.get("font") or "")
                            fname_low = fname.lower()
                            if (flags & 16) or "bold" in fname_low or "-bd" in fname_low or "black" in fname_low:
                                bold_chars += n
                            if (flags & 2) or "italic" in fname_low or "oblique" in fname_low or "-it" in fname_low:
                                italic_chars += n
                            hx = _int_color_to_hex(sp.get("color"))
                            if hx and hx not in colors:
                                colors.append(hx)
                            sz = sp.get("size")
                            if isinstance(sz, (int, float)) and sz > 0:
                                sizes.append(round(float(sz), 1))
                            if fname:
                                clean_fn = fname.split("+")[-1].split("-")[0]
                                if clean_fn and clean_fn not in fonts:
                                    fonts.append(clean_fn)

                        tags: List[str] = []
                        if total_chars > 0:
                            if bold_chars >= total_chars * 0.5:
                                tags.append("Đậm")
                            elif bold_chars > 0:
                                tags.append("Có chữ đậm")
                            if italic_chars >= total_chars * 0.5:
                                tags.append("Nghiêng")
                            elif italic_chars > 0:
                                tags.append("Có chữ nghiêng")
                        if colors:
                            tags.append(f"Màu:{','.join(colors[:2])}")
                        if sizes:
                            avg_sz = round(sum(sizes) / len(sizes), 1)
                            tags.append(f"{avg_sz:g}pt")
                        bbox = line.get("bbox")
                        if bbox and len(bbox) == 4:
                            if _is_bbox_inside_any_box(tuple(bbox), page_boxes):
                                tags.append("Đóng khung")
                            left_m = bbox[0]
                            right_m = page_w - bbox[2]
                            line_w = bbox[2] - bbox[0]
                            if line_w < page_w * 0.72:
                                if abs(left_m - right_m) < 28 and left_m > 75:
                                    tags.append("Căn giữa")
                                elif left_m > page_w * 0.45 and right_m < 95:
                                    tags.append("Căn phải")

                        if tags:
                            formatted_lines.append(f"[{', '.join(tags)}] {line_text}")
                        else:
                            formatted_lines.append(line_text)
            except Exception:
                formatted_lines = [plain_txt] if plain_txt else []

            if formatted_lines:
                pages_text.append(f"--- Trang {idx + 1} ---\n" + "\n".join(formatted_lines))
        doc.close()
        return "\n\n".join(pages_text).strip(), ocr_used

    reader = PdfReader(io.BytesIO(file_bytes))
    pages_text = []
    for idx, page in enumerate(reader.pages):
        txt = (page.extract_text() or "").strip()
        if txt:
            pages_text.append(f"--- Trang {idx + 1} ---\n{txt}")
    return "\n\n".join(pages_text).strip(), False


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Đọc toàn bộ đoạn văn và bảng biểu từ file đề DOCX kèm thông tin định dạng từng dòng (đậm, nghiêng, gạch chân, màu chữ, đóng khung, căn lề)."""
    doc = Document(io.BytesIO(file_bytes))
    parts: List[str] = []
    for p in doc.paragraphs:
        t = (p.text or "").strip()
        if not t:
            continue
        tags: List[str] = []
        style_name = p.style.name if p.style else ""
        if style_name and "Heading" in style_name:
            tags.append(style_name)

        has_bold = any(r.bold for r in p.runs if (r.text or "").strip())
        has_italic = any(r.italic for r in p.runs if (r.text or "").strip())
        has_underline = any(r.underline for r in p.runs if (r.text or "").strip())
        colors: List[str] = []
        sizes: List[float] = []
        for r in p.runs:
            if not (r.text or "").strip():
                continue
            if r.font and r.font.color and r.font.color.rgb:
                hx = f"#{str(r.font.color.rgb).upper()}"
                if hx not in ("#000000", "#111111") and hx not in colors:
                    colors.append(hx)
            if r.font and r.font.size:
                sizes.append(round(r.font.size.pt, 1))
        if has_bold:
            tags.append("Đậm")
        if has_italic:
            tags.append("Nghiêng")
        if has_underline:
            tags.append("Gạch chân")
        if colors:
            tags.append(f"Màu:{','.join(colors[:2])}")
        if sizes:
            tags.append(f"{sizes[0]:g}pt")
        if p.alignment is not None:
            al = str(p.alignment).upper()
            if "CENTER" in al:
                tags.append("Căn giữa")
            elif "RIGHT" in al:
                tags.append("Căn phải")
            elif "JUSTIFY" in al:
                tags.append("Căn đều")
        try:
            ppr = p._p.pPr
            if ppr is not None:
                xml_str = ppr.xml
                if "pBdr" in xml_str:
                    tags.append("Đóng khung")
                if "shd" in xml_str:
                    tags.append("Tô nền")
        except Exception:
            pass

        if tags:
            parts.append(f"[{', '.join(tags)}] {t}")
        else:
            parts.append(t)

    for ti, table in enumerate(doc.tables):
        rows_txt = []
        for row in table.rows:
            cells = [re.sub(r"\s+", " ", (c.text or "").strip()) for c in row.cells]
            rows_txt.append(" | ".join(cells))
        if rows_txt:
            parts.append(f"[Bảng {ti + 1}]\n" + "\n".join(rows_txt))
    return "\n".join(parts).strip()


def extract_exam_text(file_bytes: bytes, filename: str) -> Tuple[str, bool]:
    ext = os.path.splitext(filename or "")[1].lower()
    if ext == ".pdf":
        return extract_text_from_pdf(file_bytes)
    if ext == ".docx":
        return extract_text_from_docx(file_bytes), False
    try:
        return file_bytes.decode("utf-8", errors="replace").strip(), False
    except Exception:
        return "", False


def _strip_json_fences(raw: str) -> str:
    text = (raw or "").strip()
    m = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, re.IGNORECASE)
    if m:
        return m.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        return text[start : end + 1]
    return text


def _normalize_scores_to_10(criteria: List[AnalyzedCriterionItem]) -> List[AnalyzedCriterionItem]:
    if not criteria:
        return criteria
    total = sum(max(0.0, float(c.score)) for c in criteria)
    if total <= 0:
        each = round(10.0 / len(criteria), 2)
        for c in criteria:
            c.score = each
        diff = round(10.0 - sum(c.score for c in criteria), 2)
        criteria[-1].score = round(max(0.0, criteria[-1].score + diff), 2)
        return criteria
    if abs(total - 10.0) > 0.05:
        scale = 10.0 / total
        for c in criteria:
            c.score = round(float(c.score) * scale, 2)
        diff = round(10.0 - sum(c.score for c in criteria), 2)
        criteria[-1].score = round(max(0.0, criteria[-1].score + diff), 2)
    return criteria


def analyze_exam_file(
    file_bytes: bytes,
    filename: str,
    subject_code: str,
    call_gemini_fn: Callable[[str, str, float], Tuple[Optional[str], Optional[str]]],
) -> Dict[str, Any]:
    subj = (subject_code or "WORD").strip().upper()
    if subj not in SUBJECT_CRITERION_TYPES:
        subj = "WORD"

    extracted_text, ocr_used = extract_exam_text(file_bytes, filename)
    if not extracted_text:
        return {
            "success": False,
            "error": "Không thể trích xuất nội dung văn bản từ file đề bài.",
        }

    allowed_types = SUBJECT_CRITERION_TYPES[subj]
    system_prompt = (
        "Bạn là chuyên gia phân tích đề thi thực hành Tin học văn phòng (Word, Excel, PowerPoint). "
        "Nhiệm vụ của bạn là đọc nội dung đề bài và chuyển đổi thành danh sách tiêu chí chấm điểm JSON có cấu trúc chặt chẽ.\n"
        "QUY TẮC BẮT BUỘC:\n"
        "1. CHỈ trả về duy nhất 1 JSON object hợp lệ (không thêm giải thích ngoài JSON).\n"
        "2. Tách nhỏ từng yêu cầu thành các tiêu chí nguyên tử có thể kiểm tra độc lập. "
        "QUAN TRỌNG VỚI ĐỀ WORD/OFFICE: Nội dung đề bên dưới đã được gắn nhãn định dạng trực quan cho TỪNG DÒNG như "
        "[Đậm, Nghiêng, Gạch chân, Màu:#RRGGBB, Đóng khung, Căn giữa, 16pt]. "
        "KHÔNG ĐƯỢC chỉ sinh tiêu chí CONTAINS_TEXT! Hãy phân tích kỹ từng dòng/mục có định dạng nổi bật để tạo đầy đủ tiêu chí định dạng:\n"
        "   - Dòng có [Đậm] hoặc [Có chữ đậm] -> dùng TEXT_BOLD (expectedValue = đoạn chữ cần in đậm) hoặc TITLE_FORMAT.\n"
        "   - Dòng có [Nghiêng] hoặc [Có chữ nghiêng] -> dùng TEXT_ITALIC (expectedValue = đoạn chữ cần in nghiêng).\n"
        "   - Dòng có [Gạch chân] -> dùng TEXT_UNDERLINE (expectedValue = đoạn chữ cần gạch chân).\n"
        "   - Dòng có [Màu:#RRGGBB] -> dùng TEXT_COLOR (expectedValue = 'Đoạn chữ|#RRGGBB', VD: 'CÔNG TY TNHH|#FF0000').\n"
        "   - Dòng có [Đóng khung] hoặc [Tô nền] -> dùng PARAGRAPH_BORDER (expectedValue = đoạn chữ nằm trong khung, VD: 'THÔNG BÁO TUYỂN DỤNG').\n"
        "   - Tiêu đề chính có nhiều định dạng (đậm + căn giữa + cỡ chữ lớn) -> dùng TITLE_FORMAT (VD: 'Nội dung|bold|center|size=16').\n"
        "   - Danh sách gạch đầu dòng/đánh số -> dùng BULLET_LIST; bảng biểu -> TABLE.\n"
        "3. KHÔNG tự suy diễn yêu cầu không có trong đề hoặc không có trong nhãn định dạng. Nếu yêu cầu mơ hồ hoặc không nêu điểm thành phần, "
        "đặt verificationStatus = 'NEEDS_CONFIRMATION'.\n"
        "4. Tổng điểm toàn bộ tiêu chí đề xuất PHẢI quy về thang 10.0 (nếu đề không ghi điểm, đặt scoreSuggestedByAi = true và phân bổ hợp lý).\n"
        f"5. Môn học hiện tại: {subj}. Trường criterionType PHẢI nằm trong danh sách: {', '.join(allowed_types)}.\n"
        "6. Định dạng expectedValue chuẩn theo hệ thống:\n"
        "   - WORD: PAGE_SIZE='A4', PAGE_ORIENTATION='PORTRAIT'|'LANDSCAPE', MARGIN='top=2;bottom=2;left=3;right=2', "
        "FONT='Times New Roman', FONT_SIZE='13', TITLE_FORMAT='Nội dung|bold|center|size=18|font=Times New Roman', "
        "TEXT_BOLD='Đoạn chữ cần in đậm', TEXT_ITALIC='Đoạn chữ cần in nghiêng', TEXT_UNDERLINE='Đoạn chữ cần gạch chân', "
        "TEXT_COLOR='Đoạn chữ|#FF0000', PARAGRAPH_BORDER='Đoạn chữ được đóng khung', "
        "ALIGNMENT='JUSTIFY', LINE_SPACING='1.5', TABLE='5x4', IMAGE='1', BULLET_LIST='3', HEADER/FOOTER/PAGE_NUMBER/TOC.\n"
        "   - EXCEL: SHEET_COUNT='2', SHEET_NAME='TenSheet', CELL_VALUE='Sheet1!F12=15000', CELL_FORMULA='F2:F10=SUM', "
        "FORMULA_FUNCTION='VLOOKUP', NUMBER_FORMAT='E2:E10=#,##0', MERGED_CELLS='A1:F1', BORDER='A3:F10', CHART='PIE', SORTED='B2:B10=ASC'.\n"
        "   - POWERPOINT: SLIDE_COUNT='5', SLIDE_TITLE='1=Giới thiệu', SLIDE_LAYOUT='2=Title and Content', "
        "SLIDE_SIZE='16:9', TRANSITION='ALL', ANIMATION='1', IMAGE='1', TABLE='1', CHART='1', NOTES='1', FONT='Arial'.\n"
        "7. Các tiêu chí thẩm mỹ/bố cục trực quan (VISUAL_LAYOUT, VISUAL_DESIGN) phải đặt gradingMode='AI_ASSISTED', automationSupport='MANUAL', verificationStatus='NEEDS_CONFIRMATION'."
    )

    user_prompt = (
        f"Hãy phân tích đề bài thực hành môn {subj} dưới đây và trả về JSON theo cấu trúc:\n"
        "{\n"
        '  "suggestedTitle": "Tên đề gợi ý",\n'
        '  "summary": "Tóm tắt yêu cầu chính",\n'
        '  "scoreSuggestedByAi": false,\n'
        '  "criteria": [\n'
        "    {\n"
        '      "name": "Tên tiêu chí ngắn gọn",\n'
        '      "description": "Mô tả chi tiết yêu cầu từ đề",\n'
        '      "criterionType": "MÃ_TIÊU_CHÍ_HỢP_LỆ",\n'
        '      "targetObject": "Đối tượng (VD: Tiêu đề, Toàn văn bản, Sheet1!F2:F10, Slide 1)",\n'
        '      "propertyName": "Thuộc tính (VD: font_name, font_size, bold, formula)",\n'
        '      "expectedValue": "Giá trị mong đợi chuẩn cú pháp",\n'
        '      "unit": "pt | cm | % | count | ",\n'
        '      "conditionType": "EQUALS | MIN | MAX | CONTAINS | EQUIVALENT_FORMULA",\n'
        '      "score": 0.5,\n'
        '      "gradingMode": "AUTO | MANUAL | AI_ASSISTED",\n'
        '      "automationSupport": "FULL | PARTIAL | MANUAL",\n'
        '      "verificationStatus": "VERIFIED | NEEDS_CONFIRMATION"\n'
        "    }\n"
        "  ]\n"
        "}\n\n"
        f"NỘI DUNG ĐỀ BÀI:\n{extracted_text[:14000]}"
    )

    raw_text, err = call_gemini_fn(system_prompt, user_prompt, 0.15)
    if err or not raw_text:
        return {
            "success": False,
            "extractedText": extracted_text,
            "error": err or "AI không trả về dữ liệu phân tích.",
        }

    try:
        parsed_dict = json.loads(_strip_json_fences(raw_text))
        parsed_dict["extractedText"] = extracted_text
        parsed_dict["subjectCode"] = subj
        parsed_dict["ocrUsed"] = ocr_used

        raw_criteria = parsed_dict.get("criteria") or []
        cleaned_criteria = []
        for item in raw_criteria:
            if not isinstance(item, dict):
                continue
            ct = str(item.get("criterionType") or "").strip().upper()
            if ct not in allowed_types:
                ct = "CONTAINS_TEXT"
                item["verificationStatus"] = "NEEDS_CONFIRMATION"
            item["criterionType"] = ct
            if item.get("gradingMode") not in ("AUTO", "MANUAL", "AI_ASSISTED"):
                item["gradingMode"] = "AUTO"
            if item.get("automationSupport") not in ("FULL", "PARTIAL", "MANUAL"):
                item["automationSupport"] = "FULL"
            if item.get("verificationStatus") not in ("VERIFIED", "NEEDS_CONFIRMATION"):
                item["verificationStatus"] = "VERIFIED"
            cleaned_criteria.append(item)
        parsed_dict["criteria"] = cleaned_criteria

        validated = AnalyzedExamResponse(**parsed_dict)
        validated.criteria = _normalize_scores_to_10(validated.criteria)
        return {"success": True, **validated.model_dump()}
    except (json.JSONDecodeError, ValidationError) as ex:
        return {
            "success": False,
            "extractedText": extracted_text,
            "error": f"Dữ liệu AI trả về không đúng JSON schema: {ex}",
        }
