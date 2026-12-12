import io
import re
import zipfile
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple
from xml.etree import ElementTree as ET

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def _res(status: str, ratio: float, actual: str, feedback: str) -> Dict[str, Any]:
    return {
        "status": status,
        "passed": status == "PASSED",
        "scoreRatio": round(max(0.0, min(1.0, ratio)), 4),
        "actualValue": actual,
        "feedback": feedback,
    }


def _get_default_font_and_size(doc: Document) -> Tuple[Optional[str], Optional[float]]:
    font_name = None
    font_size = None
    try:
        normal_style = doc.styles["Normal"]
        if normal_style and normal_style.font:
            font_name = normal_style.font.name
            if normal_style.font.size:
                font_size = round(normal_style.font.size.pt, 1)
    except Exception:
        pass
    try:
        styles_el = doc.styles._element
        rpr_def = styles_el.find(f".//{{{W_NS}}}docDefaults/{{{W_NS}}}rPrDefault/{{{W_NS}}}rPr")
        if rpr_def is not None:
            if not font_name:
                rfonts = rpr_def.find(f"{{{W_NS}}}rFonts")
                if rfonts is not None:
                    font_name = rfonts.get(qn("w:ascii")) or rfonts.get(qn("w:hAnsi"))
            if not font_size:
                sz = rpr_def.find(f"{{{W_NS}}}sz")
                if sz is not None and sz.get(qn("w:val")):
                    font_size = round(int(sz.get(qn("w:val"))) / 2.0, 1)
    except Exception:
        pass
    return font_name, font_size


def _effective_run_font(run, para, doc, def_font: Optional[str]) -> Optional[str]:
    if run.font and run.font.name:
        return run.font.name
    if run.style and run.style.font and run.style.font.name:
        return run.style.font.name
    st = para.style
    while st is not None:
        if st.font and st.font.name:
            return st.font.name
        st = st.base_style
    return def_font


def _effective_run_size(run, para, doc, def_size: Optional[float]) -> Optional[float]:
    if run.font and run.font.size:
        return round(run.font.size.pt, 1)
    if run.style and run.style.font and run.style.font.size:
        return round(run.style.font.size.pt, 1)
    st = para.style
    while st is not None:
        if st.font and st.font.size:
            return round(st.font.size.pt, 1)
        st = st.base_style
    return def_size


def _effective_para_align(para) -> Optional[str]:
    al = para.alignment
    if al is None and para.style and para.style.paragraph_format:
        al = para.style.paragraph_format.alignment
    mapping = {
        WD_ALIGN_PARAGRAPH.LEFT: "LEFT",
        WD_ALIGN_PARAGRAPH.CENTER: "CENTER",
        WD_ALIGN_PARAGRAPH.RIGHT: "RIGHT",
        WD_ALIGN_PARAGRAPH.JUSTIFY: "JUSTIFY",
    }
    return mapping.get(al, "LEFT" if al is None else str(al))


def _effective_bool(run_val: Optional[bool], para) -> bool:
    if run_val is not None:
        return bool(run_val)
    st = para.style
    while st is not None:
        if st.font and st.font.bold is not None:
            return bool(st.font.bold)
        st = st.base_style
    return False


def _detect_page_size(w_cm: float, h_cm: float) -> str:
    short_s, long_s = min(w_cm, h_cm), max(w_cm, h_cm)
    if abs(short_s - 21.0) < 0.6 and abs(long_s - 29.7) < 0.6:
        return "A4"
    if abs(short_s - 29.7) < 0.8 and abs(long_s - 42.0) < 0.8:
        return "A3"
    if abs(short_s - 14.8) < 0.6 and abs(long_s - 21.0) < 0.6:
        return "A5"
    if abs(short_s - 21.59) < 0.6 and abs(long_s - 27.94) < 0.6:
        return "LETTER"
    if abs(short_s - 21.59) < 0.6 and abs(long_s - 35.56) < 0.6:
        return "LEGAL"
    return f"{w_cm:.1f}x{h_cm:.1f}cm"


def evaluate_word_criterion(file_bytes: bytes, criterion: Dict[str, Any]) -> Dict[str, Any]:
    grading_mode = (criterion.get("gradingMode") or "AUTO").upper()
    ctype = (criterion.get("criterionType") or "").upper()
    expected = (criterion.get("expectedValue") or "").strip()

    if grading_mode == "MANUAL" or ctype == "VISUAL_LAYOUT":
        return _res("NEEDS_REVIEW", 0.0, "Cần kiểm tra trực quan", "Tiêu chí này yêu cầu giảng viên đánh giá trực tiếp.")

    try:
        doc = Document(io.BytesIO(file_bytes))
    except Exception as ex:
        return _res("ERROR", 0.0, "Không đọc được file DOCX", f"File Word không hợp lệ: {ex}")

    def_font, def_size = _get_default_font_and_size(doc)
    non_empty_paras = [p for p in doc.paragraphs if (p.text or "").strip()]
    all_text = "\n".join(p.text for p in doc.paragraphs)
    for tbl in doc.tables:
        for row in tbl.rows:
            all_text += "\n" + " ".join(c.text for c in row.cells)

    if ctype == "PAGE_SIZE":
        sec = doc.sections[0]
        w_cm = sec.page_width.cm if sec.page_width else 0.0
        h_cm = sec.page_height.cm if sec.page_height else 0.0
        actual = _detect_page_size(w_cm, h_cm)
        ok = actual.upper() == (expected or "A4").upper()
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                    "Đúng khổ giấy yêu cầu." if ok else f"Khổ giấy hiện tại là {actual}, cần {expected or 'A4'}.")

    if ctype == "PAGE_ORIENTATION":
        sec = doc.sections[0]
        w_cm = sec.page_width.cm if sec.page_width else 0.0
        h_cm = sec.page_height.cm if sec.page_height else 0.0
        actual = "LANDSCAPE" if w_cm > h_cm else "PORTRAIT"
        exp = (expected or "PORTRAIT").upper()
        ok = actual == exp
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                    "Đúng hướng trang." if ok else f"Hướng trang hiện tại là {actual}, cần {exp}.")

    if ctype == "MARGIN":
        sec = doc.sections[0]
        actual_map = {
            "top": round(sec.top_margin.cm, 2),
            "bottom": round(sec.bottom_margin.cm, 2),
            "left": round(sec.left_margin.cm, 2),
            "right": round(sec.right_margin.cm, 2),
        }
        actual_str = f"top={actual_map['top']};bottom={actual_map['bottom']};left={actual_map['left']};right={actual_map['right']}"
        exp_map: Dict[str, float] = {}
        if re.fullmatch(r"\d+(?:[.,]\d+)?", expected):
            val = float(expected.replace(",", "."))
            exp_map = {k: val for k in ("top", "bottom", "left", "right")}
        else:
            for part in re.split(r"[;,]", expected):
                if "=" in part:
                    k, v = part.split("=", 1)
                    try:
                        exp_map[k.strip().lower()] = float(v.strip().replace(",", "."))
                    except ValueError:
                        pass
        if not exp_map:
            return _res("NEEDS_REVIEW", 0.0, actual_str, "Chưa rõ giá trị lề chuẩn để đối chiếu.")
        matched = sum(1 for k, v in exp_map.items() if k in actual_map and abs(actual_map[k] - v) <= 0.15)
        ratio = matched / len(exp_map)
        if ratio >= 0.999:
            return _res("PASSED", 1.0, actual_str, "Căn lề trang đạt yêu cầu.")
        if ratio > 0:
            return _res("PARTIAL", ratio, actual_str, f"Đạt {matched}/{len(exp_map)} cạnh lề (yêu cầu: {expected}).")
        return _res("FAILED", 0.0, actual_str, f"Lề hiện tại: {actual_str}, cần: {expected}.")

    if ctype == "FONT":
        counts: Counter = Counter()
        for p in non_empty_paras:
            for r in p.runs:
                if (r.text or "").strip():
                    fn = _effective_run_font(r, p, doc, def_font)
                    if fn:
                        counts[fn] += len(r.text.strip())
        actual = counts.most_common(1)[0][0] if counts else (def_font or "Không xác định")
        ok = expected.lower() in actual.lower()
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                    f"Đúng font chữ {actual}." if ok else f"Font chủ đạo là '{actual}', cần '{expected}'.")

    if ctype == "FONT_SIZE":
        counts: Counter = Counter()
        for p in non_empty_paras:
            for r in p.runs:
                if (r.text or "").strip():
                    sz = _effective_run_size(r, p, doc, def_size)
                    if sz is not None:
                        counts[sz] += len(r.text.strip())
        actual_sz = counts.most_common(1)[0][0] if counts else def_size
        try:
            exp_sz = float(re.findall(r"\d+(?:[.,]\d+)?", expected)[0].replace(",", "."))
        except Exception:
            return _res("NEEDS_REVIEW", 0.0, str(actual_sz), "Không phân tích được cỡ chữ kỳ vọng.")
        ok = actual_sz is not None and abs(actual_sz - exp_sz) <= 0.5
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{actual_sz}pt" if actual_sz else "N/A",
                    "Đúng cỡ chữ yêu cầu." if ok else f"Cỡ chữ chủ đạo là {actual_sz}pt, cần {exp_sz}pt.")

    if ctype == "TITLE_FORMAT":
        if not non_empty_paras:
            return _res("FAILED", 0.0, "Văn bản trống", "Tài liệu chưa có nội dung.")
        tokens = [t.strip() for t in expected.split("|") if t.strip()]
        target_para = non_empty_paras[0]
        if tokens and "=" not in tokens[0] and tokens[0].lower() not in ("bold", "italic", "underline", "center", "left", "right", "uppercase"):
            needle = tokens[0].lower()
            found = next((p for p in non_empty_paras if needle in p.text.lower()), None)
            if not found:
                return _res("FAILED", 0.0, "Không tìm thấy tiêu đề", f"Không thấy đoạn chứa '{tokens[0]}'.")
            target_para = found
            tokens = tokens[1:]
        if not tokens:
            return _res("PASSED", 1.0, target_para.text[:60], "Đã có tiêu đề.")
        checks = []
        for tk in tokens:
            low = tk.lower()
            if low == "bold":
                is_b = any(_effective_bool(r.bold, target_para) for r in target_para.runs if (r.text or "").strip())
                checks.append(("In đậm", is_b))
            elif low == "italic":
                is_i = any(bool(r.italic) for r in target_para.runs if (r.text or "").strip())
                checks.append(("In nghiêng", is_i))
            elif low == "underline":
                is_u = any(bool(r.underline) for r in target_para.runs if (r.text or "").strip())
                checks.append(("Gạch chân", is_u))
            elif low in ("center", "left", "right", "justify"):
                checks.append((f"Căn {low}", _effective_para_align(target_para) == low.upper()))
            elif low.startswith("size="):
                try:
                    want = float(low.split("=", 1)[1])
                    got = next((_effective_run_size(r, target_para, doc, def_size) for r in target_para.runs if (r.text or "").strip()), def_size)
                    checks.append((f"Cỡ {want}pt", got is not None and abs(got - want) <= 0.5))
                except Exception:
                    pass
            elif low.startswith("font="):
                want = low.split("=", 1)[1].strip()
                got = next((_effective_run_font(r, target_para, doc, def_font) for r in target_para.runs if (r.text or "").strip()), def_font) or ""
                checks.append((f"Font {want}", want in got.lower()))
        if not checks:
            return _res("PASSED", 1.0, target_para.text[:60], "Đạt yêu cầu tiêu đề.")
        passed_c = [lbl for lbl, ok in checks if ok]
        failed_c = [lbl for lbl, ok in checks if not ok]
        ratio = len(passed_c) / len(checks)
        if ratio >= 0.999:
            return _res("PASSED", 1.0, target_para.text[:60], "Tiêu đề đạt đầy đủ định dạng.")
        if ratio > 0:
            return _res("PARTIAL", ratio, target_para.text[:60], f"Đạt {len(passed_c)}/{len(checks)} thuộc tính; thiếu: {', '.join(failed_c)}.")
        return _res("FAILED", 0.0, target_para.text[:60], f"Chưa đạt: {', '.join(failed_c)}.")

    if ctype == "ALIGNMENT":
        exp = (expected or "JUSTIFY").upper()
        counts = Counter(_effective_para_align(p) for p in non_empty_paras)
        actual = counts.most_common(1)[0][0] if counts else "LEFT"
        ok = actual == exp
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                    f"Căn lề {actual} đạt yêu cầu." if ok else f"Căn lề chủ đạo là {actual}, cần {exp}.")

    if ctype in ("TEXT_BOLD", "TEXT_ITALIC", "TEXT_UNDERLINE"):
        attr = {"TEXT_BOLD": "bold", "TEXT_ITALIC": "italic", "TEXT_UNDERLINE": "underline"}[ctype]
        matched = False
        for p in non_empty_paras:
            for r in p.runs:
                if (r.text or "").strip() and bool(getattr(r, attr, False)):
                    if not expected or expected.lower() in r.text.lower() or expected.lower() in p.text.lower():
                        matched = True
                        break
            if matched:
                break
        return _res("PASSED" if matched else "FAILED", 1.0 if matched else 0.0,
                    "Có" if matched else "Không",
                    "Đạt định dạng chữ." if matched else f"Chưa tìm thấy chữ có định dạng {attr} theo yêu cầu.")

    if ctype == "TEXT_COLOR":
        target_text = ""
        exp_hex = ""
        if "|" in expected:
            p0, p1 = expected.split("|", 1)
            target_text = p0.strip().lower()
            exp_hex = p1.replace("#", "").strip().upper()
        elif expected.strip().startswith("#") or re.fullmatch(r"[0-9a-fA-F]{6}", expected.strip()):
            exp_hex = expected.replace("#", "").strip().upper()
        else:
            target_text = expected.strip().lower()

        found_colors = []
        matched = False
        for p in non_empty_paras:
            if target_text and target_text not in (p.text or "").lower():
                continue
            for r in p.runs:
                if r.font and r.font.color and r.font.color.rgb:
                    hx = str(r.font.color.rgb).upper()
                    if hx != "000000":
                        found_colors.append(f"#{hx}")
                    if not exp_hex:
                        if hx != "000000":
                            matched = True
                    elif exp_hex == hx or (
                        len(exp_hex) == 6 and len(hx) == 6
                        and abs(int(exp_hex[0:2], 16) - int(hx[0:2], 16)) <= 45
                        and abs(int(exp_hex[2:4], 16) - int(hx[2:4], 16)) <= 45
                        and abs(int(exp_hex[4:6], 16) - int(hx[4:6], 16)) <= 45
                    ):
                        matched = True
        return _res("PASSED" if matched else "FAILED", 1.0 if matched else 0.0,
                    ", ".join(list(dict.fromkeys(found_colors))[:5]) or "Mặc định",
                    "Đúng màu chữ." if matched else f"Chưa thấy màu chữ #{exp_hex or 'nổi bật'}" + (f" cho '{target_text}'." if target_text else "."))

    if ctype == "PARAGRAPH_BORDER":
        target_text = expected.strip().lower()
        boxed = False
        for p in non_empty_paras:
            if target_text and target_text not in (p.text or "").lower():
                continue
            try:
                ppr = p._p.pPr
                if ppr is not None and ("pBdr" in ppr.xml or "shd" in ppr.xml):
                    boxed = True
                    break
            except Exception:
                pass
        if not boxed:
            for tbl in doc.tables:
                for row in tbl.rows:
                    for cell in row.cells:
                        if not target_text or target_text in (cell.text or "").lower():
                            boxed = True
                            break
                    if boxed:
                        break
                if boxed:
                    break
        return _res("PASSED" if boxed else "FAILED", 1.0 if boxed else 0.0,
                    "Có đóng khung" if boxed else "Chưa đóng khung",
                    "Đã đóng khung đoạn văn." if boxed else f"Chưa đóng khung đoạn '{expected or 'yêu cầu'}'.")

    if ctype == "LINE_SPACING":
        try:
            exp_sp = float(expected.replace(",", "."))
        except Exception:
            exp_sp = 1.5
        spacings = [p.paragraph_format.line_spacing for p in non_empty_paras if isinstance(p.paragraph_format.line_spacing, (int, float))]
        actual_sp = Counter(round(float(s), 2) for s in spacings).most_common(1)[0][0] if spacings else 1.0
        ok = abs(actual_sp - exp_sp) <= 0.15
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, str(actual_sp),
                    "Giãn dòng đạt yêu cầu." if ok else f"Giãn dòng hiện tại {actual_sp}, cần {exp_sp}.")

    if ctype == "INDENT":
        indents = [round(p.paragraph_format.first_line_indent.cm, 2) for p in non_empty_paras if p.paragraph_format.first_line_indent]
        ok = bool(indents)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0,
                    f"{indents[0]}cm" if indents else "0cm",
                    "Có thụt đầu dòng." if ok else "Chưa thụt đầu dòng đoạn văn.")

    if ctype == "HEADING_STYLE":
        exp_low = (expected or "Heading").lower()
        matched = [p for p in non_empty_paras if p.style and exp_low in (p.style.name or "").lower()]
        ok = len(matched) > 0
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{len(matched)} đoạn",
                    f"Đã áp dụng style {expected}." if ok else f"Chưa thấy đoạn dùng style {expected}.")

    if ctype == "BULLET_LIST":
        min_cnt = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        cnt = sum(1 for p in non_empty_paras if p._p.pPr is not None and p._p.pPr.numPr is not None)
        ratio = min(1.0, cnt / max(1, min_cnt))
        status = "PASSED" if cnt >= min_cnt else ("PARTIAL" if cnt > 0 else "FAILED")
        return _res(status, ratio, f"{cnt} mục", f"Tìm thấy {cnt}/{min_cnt} mục danh sách.")

    if ctype in ("TABLE", "TABLE_MERGE", "TABLE_STYLE"):
        tbl_cnt = len(doc.tables)
        if tbl_cnt == 0:
            return _res("FAILED", 0.0, "0 bảng", "Chưa chèn bảng biểu.")
        if ctype == "TABLE":
            m = re.match(r"(\d+)\s*[xX*]\s*(\d+)", expected)
            if m:
                need_r, need_c = int(m.group(1)), int(m.group(2))
                ok = any(len(t.rows) >= need_r and len(t.columns) >= need_c for t in doc.tables)
                actual = f"{len(doc.tables[0].rows)}x{len(doc.tables[0].columns)}"
                return _res("PASSED" if ok else "PARTIAL", 1.0 if ok else 0.5, actual,
                            "Bảng đạt kích thước." if ok else f"Bảng hiện tại {actual}, yêu cầu {need_r}x{need_c}.")
        if ctype == "TABLE_MERGE":
            xml_str = doc._element.xml
            has_merge = ("gridSpan" in xml_str) or ("vMerge" in xml_str)
            return _res("PASSED" if has_merge else "FAILED", 1.0 if has_merge else 0.0,
                        "Có gộp ô" if has_merge else "Không có gộp ô",
                        "Đã gộp ô trong bảng." if has_merge else "Chưa thấy thao tác gộp ô trong bảng.")
        return _res("PASSED", 1.0, f"{tbl_cnt} bảng", f"Đã có {tbl_cnt} bảng.")

    if ctype == "IMAGE":
        min_img = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        img_cnt = len(doc.inline_shapes)
        status = "PASSED" if img_cnt >= min_img else ("PARTIAL" if img_cnt > 0 else "FAILED")
        return _res(status, min(1.0, img_cnt / max(1, min_img)), f"{img_cnt} ảnh", f"Có {img_cnt}/{min_img} hình ảnh.")

    if ctype in ("HEADER", "FOOTER"):
        texts = []
        for s in doc.sections:
            hf = s.header if ctype == "HEADER" else s.footer
            texts.extend((p.text or "").strip() for p in hf.paragraphs if (p.text or "").strip())
        joined = " | ".join(texts)
        ok = (expected.lower() in joined.lower()) if expected else bool(joined)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, joined or "(Trống)",
                    f"Đã có {ctype}." if ok else f"Chưa đạt yêu cầu {ctype}.")

    if ctype == "PAGE_NUMBER":
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
            hf_xml = "".join(zf.read(n).decode("utf-8", errors="ignore") for n in zf.namelist() if "header" in n or "footer" in n)
        ok = "PAGE" in hf_xml
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Có trường PAGE" if ok else "Không có",
                    "Đã chèn số trang tự động." if ok else "Chưa chèn trường đánh số trang.")

    if ctype == "PAGE_BREAK":
        xml_str = doc._element.xml
        ok = ('type="page"' in xml_str) or ("sectPr" in doc._element.body.xml and len(doc.sections) > 1)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Có ngắt trang/section" if ok else "Không",
                    "Đã thực hiện ngắt trang/section." if ok else "Chưa thấy ngắt trang hoặc ngắt section.")

    if ctype == "HYPERLINK":
        min_hl = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        cnt = doc._element.xml.count("<w:hyperlink")
        ok = cnt >= min_hl
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{cnt} liên kết", f"Có {cnt}/{min_hl} hyperlink.")

    if ctype == "CONTAINS_TEXT":
        ok = expected.lower() in all_text.lower() if expected else bool(all_text.strip())
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Tìm thấy" if ok else "Không thấy",
                    "Nội dung văn bản đạt yêu cầu." if ok else f"Không tìm thấy đoạn văn bản '{expected}'.")

    return _res("UNSUPPORTED", 0.0, "Chưa hỗ trợ tự động", f"Loại tiêu chí '{ctype}' chưa được hỗ trợ tự động hoàn toàn ở Python Engine.")
