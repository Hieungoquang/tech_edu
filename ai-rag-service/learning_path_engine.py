import json
from typing import Any, Dict, List


GOAL_LABELS = {
    "TIN_HOC_CO_BAN": "Tin học cơ bản (CNTT cơ bản, Word, Excel, PowerPoint, Internet)",
    "TIN_HOC_NANG_CAO": "Tin học nâng cao (Word, Excel, PowerPoint nâng cao)",
    "PYTHON": "Lập trình Python",
    "JAVA": "Lập trình Java",
    "SKILL_IMPROVEMENT": "Cải thiện kỹ năng cụ thể",
}


def _collect_rag_context(query_text: str, top_k: int, rag_engine_mod: Any) -> List[Dict[str, Any]]:
    hits: List[Dict[str, Any]] = []
    try:
        qdrant_hits = rag_engine_mod._query_qdrant_optional(query_text, top_k=top_k)
        for h in qdrant_hits:
            hits.append(
                {
                    "source": "Qdrant",
                    "title": h.get("title"),
                    "lessonId": h.get("lessonId"),
                    "courseId": h.get("courseId"),
                    "snippet": h.get("snippet"),
                    "similarity": h.get("similarity", 0.0),
                }
            )
    except Exception:
        pass

    try:
        pg_pairs = rag_engine_mod.retrieve_top_chunks(query_text, top_k=top_k)
        for score, row in pg_pairs:
            hits.append(
                {
                    "source": "PostgreSQL",
                    "title": row.get("source_title") or "Tài liệu khóa học",
                    "lessonId": row.get("lesson_id"),
                    "courseId": row.get("course_id"),
                    "snippet": str(row.get("content") or "")[:350],
                    "similarity": round(float(score), 4),
                }
            )
    except Exception:
        pass
    return hits


def _validate_generated_schema(data: Any) -> bool:
    if not isinstance(data, dict):
        return False
    if not isinstance(data.get("title"), str) or not data["title"].strip():
        return False
    stages = data.get("stages")
    if not isinstance(stages, list) or len(stages) == 0:
        return False
    for st in stages:
        if not isinstance(st, dict):
            return False
        if not isinstance(st.get("title"), str) or not st["title"].strip():
            return False
        items = st.get("items")
        if not isinstance(items, list) or len(items) == 0:
            return False
        for it in items:
            if not isinstance(it, dict):
                return False
            if not isinstance(it.get("title"), str) or not it["title"].strip():
                return False
    return True


def generate_learning_path(payload: Dict[str, Any], rag_engine_mod: Any) -> Dict[str, Any]:
    goal = payload.get("goal") or {}
    analytics = payload.get("analytics") or {}
    catalog = payload.get("accessibleCatalog") or []
    top_k = max(2, min(15, int(payload.get("ragTopK") or 6)))

    goal_type = str(goal.get("goalType") or "TIN_HOC_CO_BAN")
    target_skill = str(goal.get("targetSkill") or "")
    weak_areas = analytics.get("weakAreas") or []
    wrong_topics = list((analytics.get("wrongTopics") or {}).keys())[:5]

    query_parts = [GOAL_LABELS.get(goal_type, goal_type), target_skill]
    query_parts.extend([str(w) for w in weak_areas])
    query_parts.extend([str(t) for t in wrong_topics])
    rag_query = " ".join([p for p in query_parts if p]).strip()

    rag_hits = _collect_rag_context(rag_query, top_k=top_k, rag_engine_mod=rag_engine_mod)

    if not catalog:
        return {
            "success": False,
            "error": "Hệ thống chưa có học liệu công khai phù hợp với quyền truy cập của học viên.",
            "ragHitsCount": len(rag_hits),
        }

    system_prompt = (
        "Bạn là chuyên gia thiết kế lộ trình học tập cá nhân hóa cho hệ thống ITLearning.\n"
        "NHIỆM VỤ: Dựa trên mục tiêu học viên, dữ liệu phân tích thực tế, ngữ cảnh RAG và danh mục học liệu hợp lệ bên dưới, "
        "hãy thiết kế một lộ trình học tập theo từng chặng từ cơ bản đến nâng cao.\n"
        "QUY TẮC BẮT BUỘC:\n"
        "1. CHỈ sử dụng các ID học liệu (courseId, lessonId, practiceTaskId, codingProblemId, assessmentExamId, documentId) "
        "có mặt chính xác trong `accessibleCatalog`. TUYỆT ĐỐI KHÔNG tự bịa ID.\n"
        "2. Nếu học viên chưa có dữ liệu kiểm tra (`hasData: false`), KHÔNG đánh giá học viên yếu; hãy thiết kế lộ trình khởi đầu phù hợp.\n"
        "3. `itemType` chỉ được dùng một trong các giá trị: THEORY_LESSON, VIDEO, DOCUMENT, QUIZ, OFFICE_PRACTICE, CODING_PRACTICE, ASSESSMENT.\n"
        "4. Chỉ trả về DUY NHẤT một JSON object hợp lệ (không markdown thừa) theo schema:\n"
        "{\n"
        '  "title": "Tên lộ trình",\n'
        '  "summary": "Tóm tắt mục tiêu và định hướng lộ trình",\n'
        '  "goalType": "' + goal_type + '",\n'
        '  "stages": [\n'
        "    {\n"
        '      "stageOrder": 1,\n'
        '      "title": "Chặng 1: ...",\n'
        '      "description": "Mô tả ngắn",\n'
        '      "skillGroup": "Nhóm kỹ năng",\n'
        '      "reason": "Lý do đề xuất chặng này dựa trên dữ liệu học viên",\n'
        '      "estimatedMinutes": 60,\n'
        '      "completionCriteria": "Điều kiện hoàn thành chặng",\n'
        '      "optionalStage": false,\n'
        '      "items": [\n'
        "        {\n"
        '          "itemType": "THEORY_LESSON",\n'
        '          "title": "Tên học liệu",\n'
        '          "reason": "Lý do đề xuất",\n'
        '          "courseId": null,\n'
        '          "lessonId": null,\n'
        '          "practiceTaskId": null,\n'
        '          "codingProblemId": null,\n'
        '          "assessmentExamId": null,\n'
        '          "documentId": null,\n'
        '          "estimatedMinutes": 25,\n'
        '          "completionRule": "Hoàn thành bài giảng",\n'
        '          "requiredItem": true\n'
        "        }\n"
        "      ]\n"
        "    }\n"
        "  ]\n"
        "}"
    )

    user_prompt = json.dumps(
        {
            "goal": goal,
            "studentAnalytics": analytics,
            "ragContext": rag_hits[:8],
            "accessibleCatalog": catalog[:60],
        },
        ensure_ascii=False,
    )

    parsed = None
    last_err = None
    for temp in (0.25, 0.1):
        raw_text, err = rag_engine_mod.call_gemini(
            system_prompt,
            user_prompt,
            temperature=temp,
            max_output_tokens=8192,
            response_mime_type="application/json",
        )
        if err or not raw_text:
            last_err = err or "Không nhận được phản hồi từ Gemini LLM."
            continue
        candidate = rag_engine_mod._extract_json_block(raw_text)
        if isinstance(candidate, dict) and isinstance(candidate.get("learningPath"), dict):
            candidate = candidate["learningPath"]
        if _validate_generated_schema(candidate):
            parsed = candidate
            break
        last_err = "Dữ liệu lộ trình do LLM trả về không đạt kiểm tra JSON Schema."

    if parsed is None:
        return {
            "success": False,
            "error": last_err or "Dữ liệu lộ trình do LLM trả về không đạt kiểm tra JSON Schema.",
            "ragHitsCount": len(rag_hits),
        }

    return {
        "success": True,
        "ragHitsCount": len(rag_hits),
        "learningPath": parsed,
    }


def adapt_learning_path(payload: Dict[str, Any], rag_engine_mod: Any) -> Dict[str, Any]:
    analytics = payload.get("analytics") or {}
    catalog = payload.get("accessibleCatalog") or []
    weak_areas = analytics.get("weakAreas") or []
    strong_areas = analytics.get("strongAreas") or []
    rag_query = " ".join([str(w) for w in (weak_areas + strong_areas)]) or str(payload.get("goalType") or "tin học")
    rag_hits = _collect_rag_context(rag_query, top_k=5, rag_engine_mod=rag_engine_mod)

    system_prompt = (
        "Bạn là trợ lý điều chỉnh lộ trình học tập thông minh.\n"
        "Dựa trên kết quả học tập mới nhất, hãy đề xuất điều chỉnh (tối đa 3 đề xuất) dưới dạng JSON object:\n"
        '{"recommendations": [{"recommendationType": "REMEDIAL|ADVANCE|SKIP_OPTIONAL", "title": "...", "reason": "...", '
        '"suggestedCourseId": null, "suggestedLessonId": null, "suggestedPracticeTaskId": null, '
        '"suggestedCodingProblemId": null, "suggestedAssessmentId": null}]}\n'
        "CHỈ dùng ID tồn tại trong accessibleCatalog. Nếu điểm yếu cần ôn tập -> REMEDIAL; nếu đã thành thạo -> ADVANCE hoặc SKIP_OPTIONAL."
    )
    user_prompt = json.dumps(
        {
            "pathTitle": payload.get("pathTitle"),
            "goalType": payload.get("goalType"),
            "triggerEvent": payload.get("triggerEvent"),
            "analytics": analytics,
            "ragContext": rag_hits[:5],
            "accessibleCatalog": catalog[:50],
        },
        ensure_ascii=False,
    )

    raw_text, err = rag_engine_mod.call_gemini(
        system_prompt,
        user_prompt,
        temperature=0.25,
        max_output_tokens=4096,
        response_mime_type="application/json",
    )
    if err or not raw_text:
        return {"success": False, "error": err or "LLM không phản hồi.", "ragHitsCount": len(rag_hits)}

    parsed = rag_engine_mod._extract_json_block(raw_text)
    if not isinstance(parsed, dict) or not isinstance(parsed.get("recommendations"), list):
        return {"success": False, "error": "Phản hồi điều chỉnh lộ trình không đúng schema.", "ragHitsCount": len(rag_hits)}

    return {
        "success": True,
        "ragHitsCount": len(rag_hits),
        "recommendations": parsed["recommendations"],
    }
