import json
import re
from typing import Any, Callable, Dict, List, Optional, Tuple

from .excel_grader import _recalc_with_libreoffice, evaluate_excel_criterion
from .pptx_grader import evaluate_pptx_criterion
from .word_grader import evaluate_word_criterion


def grade_office_submission(
    subject_code: str,
    file_bytes: bytes,
    criteria: List[Dict[str, Any]],
) -> Dict[str, Any]:
    subj = (subject_code or "WORD").strip().upper()
    recalc_bytes = _recalc_with_libreoffice(file_bytes) if subj == "EXCEL" else None

    results = []
    for c in criteria:
        if subj == "WORD":
            r = evaluate_word_criterion(file_bytes, c)
        elif subj == "EXCEL":
            r = evaluate_excel_criterion(file_bytes, c, cached_recalc_bytes=recalc_bytes)
        elif subj == "POWERPOINT":
            r = evaluate_pptx_criterion(file_bytes, c)
        else:
            r = evaluate_word_criterion(file_bytes, c)

        results.append({
            "criteriaId": c.get("id"),
            "criterionType": c.get("criterionType"),
            **r,
        })

    return {"success": True, "subjectCode": subj, "results": results}


def generate_rag_remediation(
    subject_code: str,
    failed_items: List[Dict[str, Any]],
    retrieve_fn: Optional[Callable[[str, int], List[Dict[str, Any]]]],
    call_gemini_fn: Callable[[str, str, float], Tuple[Optional[str], Optional[str]]],
) -> Dict[str, str]:
    """Sinh hướng dẫn khắc phục cho từng tiêu chí chưa đạt dựa trên RAG giáo trình."""
    if not failed_items:
        return {}

    query = f"Hướng dẫn thực hành {subject_code}: " + "; ".join(
        f"{it.get('criteriaName', '')} ({it.get('expectedValue', '')})" for it in failed_items[:8]
    )
    chunks = retrieve_fn(query, 4) if retrieve_fn else []
    context = "\n---\n".join(c.get("content", "")[:600] for c in chunks) if chunks else "Không có trích đoạn giáo trình khớp trực tiếp."

    system_prompt = (
        "Bạn là trợ giảng Tin học văn phòng. Hãy viết hướng dẫn khắc phục ngắn gọn (1-2 câu cụ thể từng bước thao tác trong Word/Excel/PowerPoint) "
        "cho từng tiêu chí học viên làm chưa đạt, ưu tiên bám sát tài liệu tham khảo bên dưới. "
        "CHỈ trả về JSON object dạng {\"<key>\": \"hướng dẫn...\"}."
    )
    items_desc = "\n".join(
        f"- key={it.get('key')}: Tiêu chí '{it.get('criteriaName')}', Mong đợi '{it.get('expectedValue')}', Thực tế '{it.get('actualValue')}', Lỗi '{it.get('feedback')}'"
        for it in failed_items[:15]
    )
    user_prompt = f"TÀI LIỆU GIÁO TRÌNH:\n{context}\n\nDANH SÁCH LỖI:\n{items_desc}"

    raw, err = call_gemini_fn(system_prompt, user_prompt, 0.2)
    if err or not raw:
        return {}

    m = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw, re.IGNORECASE)
    cleaned = m.group(1).strip() if m else raw.strip()
    try:
        data = json.loads(cleaned)
        if isinstance(data, dict):
            return {str(k): str(v) for k, v in data.items()}
    except Exception:
        pass
    return {}
