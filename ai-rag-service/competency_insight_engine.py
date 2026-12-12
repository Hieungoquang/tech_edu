import json
from typing import Any, Dict, List


def generate_competency_insights(payload: Dict[str, Any], rag_engine_mod: Any) -> Dict[str, Any]:
    """Phân tích hồ sơ năng lực dựa trên số liệu Backend đã tính (không gửi PII) và truy xuất RAG."""
    skills = payload.get("skills") or []
    weak_skills = [s for s in skills if s.get("level") in ("NEEDS_IMPROVEMENT", "BASIC")]
    assessed = [s for s in skills if s.get("level") != "NOT_ASSESSED"]
    not_assessed = [s for s in skills if s.get("level") == "NOT_ASSESSED"]
    catalog = payload.get("accessibleCatalog") or []
    profile_summary = payload.get("profileSummary") or {}
    recent_mistakes = payload.get("recentMistakes") or []
    learning_goal = payload.get("learningGoal") or ""

    if len(assessed) == 0:
        return {
            "success": True,
            "insufficientData": True,
            "ragSourcesCount": 0,
            "summaryText": "Chưa đủ cơ sở phân tích vì bạn chưa có bằng chứng đánh giá nào. Hãy hoàn thành ít nhất một bài luyện tập hoặc bài đánh giá năng lực.",
            "strengths": [],
            "weaknesses": [],
            "recommendations": [],
        }

    # Truy xuất RAG cho các kỹ năng cần cải thiện
    query_terms = [str(s.get("name") or "") for s in weak_skills[:4]]
    rag_query = " ".join(query_terms).strip() or str(payload.get("groupName") or "tin học văn phòng")
    rag_hits: List[Dict[str, Any]] = []
    try:
        for h in rag_engine_mod._query_qdrant_optional(rag_query, top_k=5):
            rag_hits.append(h)
    except Exception:
        pass
    try:
        for score, row in rag_engine_mod.retrieve_top_chunks(rag_query, top_k=5):
            rag_hits.append(
                {
                    "title": row.get("source_title") or "Tài liệu khóa học",
                    "lessonId": row.get("lesson_id"),
                    "courseId": row.get("course_id"),
                    "snippet": str(row.get("content") or "")[:300],
                    "similarity": round(float(score), 4),
                }
            )
    except Exception:
        pass

    system_prompt = (
        "Bạn là chuyên gia phân tích hồ sơ năng lực học tập.\n"
        "QUY TẮC BẮT BUỘC:\n"
        "1. Chỉ nhận xét dựa trên bằng chứng điểm số, số minh chứng và lỗi sai thực tế được cung cấp; tuyệt đối không suy diễn về trí thông minh hay tính cách.\n"
        "2. KHÔNG tự tạo hoặc thay đổi điểm năng lực.\n"
        "3. KHÔNG kết luận học viên yếu ở kỹ năng `NOT_ASSESSED` (chưa được đánh giá); chỉ đề xuất làm bài đánh giá bổ sung.\n"
        "4. KHÔNG khẳng định học viên thành thạo hoàn toàn khi độ bao phủ chưa đủ hoặc kỹ năng còn `provisional: true`.\n"
        "5. Không tự tạo ID học liệu; chỉ chọn courseId, lessonId, practiceTaskId, codingProblemId có trong accessibleCatalog.\n"
        "6. Trả về JSON hợp lệ theo cấu trúc:\n"
        '{"summaryText": "...", "strengths": ["..."], "weaknesses": ["..."], '
        '"recommendations": [{"competencyCode": "...", "title": "...", "reason": "...", '
        '"courseId": null, "lessonId": null, "practiceTaskId": null, "codingProblemId": null}]}'
    )
    user_prompt = json.dumps(
        {
            "groupCode": payload.get("groupCode"),
            "profileSummary": profile_summary,
            "learningGoal": learning_goal,
            "assessedSkills": assessed,
            "notAssessedSkills": [s.get("name") for s in not_assessed],
            "recentMistakes": recent_mistakes,
            "ragContext": rag_hits[:6],
            "accessibleCatalog": catalog[:50],
        },
        ensure_ascii=False,
    )

    raw_text, err = rag_engine_mod.call_gemini(system_prompt, user_prompt, temperature=0.25)
    if err or not raw_text:
        return {
            "success": False,
            "error": err or "LLM không phản hồi.",
            "ragSourcesCount": len(rag_hits),
        }

    parsed = rag_engine_mod._extract_json_block(raw_text)
    if not isinstance(parsed, dict) or not isinstance(parsed.get("summaryText"), str):
        return {
            "success": False,
            "error": "Phản hồi phân tích năng lực không đúng định dạng JSON.",
            "ragSourcesCount": len(rag_hits),
        }

    return {
        "success": True,
        "insufficientData": False,
        "ragSourcesCount": len(rag_hits),
        "summaryText": parsed.get("summaryText", ""),
        "strengths": parsed.get("strengths") or [],
        "weaknesses": parsed.get("weaknesses") or [],
        "recommendations": parsed.get("recommendations") or [],
    }


def suggest_skill_tags(payload: Dict[str, Any], rag_engine_mod: Any) -> Dict[str, Any]:
    title = str(payload.get("title") or "")
    content = str(payload.get("content") or "")[:1500]
    available_skills = payload.get("availableSkills") or []
    if not available_skills:
        return {"success": True, "suggestedCodes": []}

    system_prompt = (
        "Hãy chọn tối đa 3 mã kỹ năng (`code`) phù hợp nhất từ `availableSkills` cho nội dung học tập dưới đây. "
        'Trả về JSON: {"suggestedCodes": ["CODE_1", "CODE_2"]}. Không tự bịa mã ngoài danh sách.'
    )
    user_prompt = json.dumps(
        {"title": title, "content": content, "availableSkills": available_skills},
        ensure_ascii=False,
    )
    raw_text, err = rag_engine_mod.call_gemini(system_prompt, user_prompt, temperature=0.1)
    if err or not raw_text:
        return {"success": False, "error": err or "Không thể gợi ý nhãn kỹ năng.", "suggestedCodes": []}
    parsed = rag_engine_mod._extract_json_block(raw_text)
    codes = parsed.get("suggestedCodes") if isinstance(parsed, dict) and isinstance(parsed.get("suggestedCodes"), list) else []
    valid_set = {str(s.get("code")) for s in available_skills}
    return {"success": True, "suggestedCodes": [c for c in codes if str(c) in valid_set]}
