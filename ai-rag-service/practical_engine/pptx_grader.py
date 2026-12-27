import io
import re
import zipfile
from collections import Counter
from typing import Any, Dict, List

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE


def _res(status: str, ratio: float, actual: str, feedback: str) -> Dict[str, Any]:
    return {
        "status": status,
        "passed": status == "PASSED",
        "scoreRatio": round(max(0.0, min(1.0, ratio)), 4),
        "actualValue": actual,
        "feedback": feedback,
    }


def _slide_title_text(slide) -> str:
    if slide.shapes.title and slide.shapes.title.text:
        return slide.shapes.title.text.strip()
    for sh in slide.shapes:
        if sh.has_text_frame and sh.text_frame.text.strip():
            return sh.text_frame.text.strip().splitlines()[0]
    return ""


def _read_slide_xmls(file_bytes: bytes) -> List[str]:
    xmls = []
    with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
        slide_names = sorted(
            [n for n in zf.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)],
            key=lambda s: int(re.findall(r"\d+", s)[0]),
        )
        for n in slide_names:
            xmls.append(zf.read(n).decode("utf-8", errors="ignore"))
    return xmls


def evaluate_pptx_criterion(file_bytes: bytes, criterion: Dict[str, Any]) -> Dict[str, Any]:
    grading_mode = (criterion.get("gradingMode") or "AUTO").upper()
    ctype = (criterion.get("criterionType") or "").upper()
    expected = (criterion.get("expectedValue") or "").strip()

    if grading_mode == "MANUAL" or ctype in ("VISUAL_DESIGN", "MANUAL_CHECK", "MANUAL", "VISUAL"):
        return _res("NEEDS_REVIEW", 0.0, "Cần kiểm tra trực quan", "Tiêu chí này yêu cầu giảng viên đánh giá trực tiếp.")

    try:
        prs = Presentation(io.BytesIO(file_bytes))
        slide_xmls = _read_slide_xmls(file_bytes)
    except Exception as ex:
        return _res("ERROR", 0.0, "Không đọc được file PPTX", f"File PowerPoint không hợp lệ: {ex}")

    total_slides = len(prs.slides)

    if ctype == "SLIDE_COUNT":
        exact = expected.startswith("=")
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        ok = (total_slides == need) if exact else (total_slides >= need)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{total_slides} slide",
                    "Đủ số lượng slide." if ok else f"Hiện có {total_slides} slide, yêu cầu {expected}.")

    if ctype == "SLIDE_ORDER":
        wants = [w.strip().lower() for w in expected.split("|") if w.strip()]
        titles = [_slide_title_text(s).lower() for s in prs.slides]
        pos = 0
        matched = 0
        for w in wants:
            while pos < len(titles) and w not in titles[pos]:
                pos += 1
            if pos < len(titles):
                matched += 1
                pos += 1
        ratio = matched / max(1, len(wants))
        status = "PASSED" if ratio >= 0.999 else ("PARTIAL" if ratio > 0 else "FAILED")
        return _res(status, ratio, f"{matched}/{len(wants)} slide đúng thứ tự", f"Khớp {matched}/{len(wants)} thứ tự slide.")

    if ctype == "SLIDE_TITLE":
        if "=" in expected:
            s_idx_str, want = expected.split("=", 1)
            idx = int(re.findall(r"\d+", s_idx_str)[0]) - 1
            if idx < 0 or idx >= total_slides:
                return _res("FAILED", 0.0, "Không có slide", f"Slide {idx + 1} không tồn tại.")
            actual = _slide_title_text(prs.slides[idx])
            ok = want.strip().lower() in actual.lower()
            return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual or "(Trống)",
                        "Đúng tiêu đề slide." if ok else f"Tiêu đề slide {idx + 1} là '{actual}', cần '{want}'.")
        ok = any(expected.lower() in _slide_title_text(s).lower() for s in prs.slides)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Tìm thấy" if ok else "Không thấy",
                    "Có tiêu đề yêu cầu." if ok else f"Không tìm thấy tiêu đề '{expected}'.")

    if ctype == "SLIDE_SIZE":
        w_in = prs.slide_width.inches
        h_in = prs.slide_height.inches
        ratio_val = w_in / max(0.1, h_in)
        actual = "16:9" if abs(ratio_val - 16 / 9) < 0.1 else ("4:3" if abs(ratio_val - 4 / 3) < 0.1 else f"{w_in:.1f}x{h_in:.1f}")
        ok = expected in actual
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                    "Đúng kích thước slide." if ok else f"Kích thước hiện tại {actual}, cần {expected}.")

    if ctype == "SLIDE_LAYOUT":
        if "=" in expected:
            s_idx_str, want = expected.split("=", 1)
            idx = int(re.findall(r"\d+", s_idx_str)[0]) - 1
            if 0 <= idx < total_slides:
                actual = prs.slides[idx].slide_layout.name or ""
                ok = want.strip().lower() in actual.lower()
                return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                            "Đúng layout." if ok else f"Layout hiện tại là '{actual}', cần '{want}'.")
        return _res("FAILED", 0.0, "Không hợp lệ", "Không tìm thấy slide cần kiểm tra layout.")

    if ctype == "TRANSITION":
        cnt = sum(1 for x in slide_xmls if "<p:transition" in x)
        if expected.upper() == "ALL":
            ratio = cnt / max(1, total_slides)
            status = "PASSED" if cnt == total_slides and total_slides > 0 else ("PARTIAL" if cnt > 0 else "FAILED")
            return _res(status, ratio, f"{cnt}/{total_slides} slide có transition", f"{cnt}/{total_slides} slide có hiệu ứng chuyển trang.")
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        ok = cnt >= need
        return _res("PASSED" if ok else ("PARTIAL" if cnt > 0 else "FAILED"), min(1.0, cnt / max(1, need)), f"{cnt} slide",
                    f"Có {cnt}/{need} slide có transition.")

    if ctype == "ANIMATION":
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        cnt = sum(1 for x in slide_xmls if "<p:timing" in x)
        status = "PASSED" if cnt >= need else ("PARTIAL" if cnt > 0 else "FAILED")
        return _res(status, min(1.0, cnt / max(1, need)), f"{cnt} slide có animation", f"Có {cnt}/{need} slide có hiệu ứng đối tượng.")

    if ctype in ("IMAGE", "TABLE", "CHART", "SHAPE"):
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        cnt = 0
        for s in prs.slides:
            for sh in s.shapes:
                if ctype == "IMAGE" and sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
                    cnt += 1
                elif ctype == "TABLE" and sh.has_table:
                    cnt += 1
                elif ctype == "CHART" and sh.has_chart:
                    cnt += 1
                elif ctype == "SHAPE" and sh.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE:
                    cnt += 1
        status = "PASSED" if cnt >= need else ("PARTIAL" if cnt > 0 else "FAILED")
        return _res(status, min(1.0, cnt / max(1, need)), f"{cnt}", f"Tìm thấy {cnt}/{need} đối tượng {ctype}.")

    if ctype == "NOTES":
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        cnt = sum(1 for s in prs.slides if s.has_notes_slide and s.notes_slide.notes_text_frame.text.strip())
        status = "PASSED" if cnt >= need else ("PARTIAL" if cnt > 0 else "FAILED")
        return _res(status, min(1.0, cnt / max(1, need)), f"{cnt} slide", f"Có {cnt}/{need} slide có Speaker Notes.")

    if ctype == "FONT":
        counts: Counter = Counter()
        for s in prs.slides:
            for sh in s.shapes:
                if sh.has_text_frame:
                    for p in sh.text_frame.paragraphs:
                        for r in p.runs:
                            if r.text.strip() and r.font.name:
                                counts[r.font.name] += len(r.text.strip())
        actual = counts.most_common(1)[0][0] if counts else "Mặc định Theme"
        ok = expected.lower() in actual.lower()
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, actual,
                    "Đúng font chữ." if ok else f"Font chủ đạo là '{actual}', cần '{expected}'.")

    if ctype == "HYPERLINK":
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        cnt = sum(x.count("hlinkClick") for x in slide_xmls)
        ok = cnt >= need
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{cnt} liên kết", f"Có {cnt}/{need} hyperlink.")

    if ctype == "CONTAINS_TEXT":
        exp_low = expected.lower()
        all_txt = "\n".join(
            sh.text_frame.text
            for s in prs.slides
            for sh in s.shapes
            if sh.has_text_frame
        )
        ok = exp_low in all_txt.lower()
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Tìm thấy" if ok else "Không thấy",
                    "Đạt nội dung." if ok else f"Không tìm thấy '{expected}'.")

    return _res("UNSUPPORTED", 0.0, "Chưa hỗ trợ tự động", f"Tiêu chí '{ctype}' chưa được hỗ trợ tự động.")
