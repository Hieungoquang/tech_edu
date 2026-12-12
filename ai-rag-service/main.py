import base64
import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

import competency_insight_engine
import db
import exercise_engine
import learning_path_engine
import mistake_explainer_engine
import rag_engine
from practical_engine.exam_analyzer import analyze_exam_file
from practical_engine.rag_remediator import generate_rag_remediation
from practical_engine.rag_remediator import grade_office_submission

load_dotenv()

app = FastAPI(title="TechEdu Python RAG Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    try:
        db.ensure_chunks_table()
    except Exception as exc:
        print(f"[Python-RAG] Warning ensuring table on startup: {exc}")


class AskRequest(BaseModel):
    question: str
    courseId: Optional[int] = None
    lessonId: Optional[int] = None
    history: Optional[List[Dict[str, str]]] = None


class ExplainErrorRequest(BaseModel):
    questionContent: str = ""
    selectedAnswer: str = ""
    correctAnswer: str = ""
    topic: Optional[str] = None


class ProactiveTipRequest(BaseModel):
    pageContext: str = ""
    title: Optional[str] = None
    courseId: Optional[int] = None
    lessonId: Optional[int] = None


class GenerateQuizRequest(BaseModel):
    sourceType: str = "TOPIC"
    lessonId: Optional[int] = None
    documentId: Optional[int] = None
    topic: Optional[str] = None
    numQuestions: int = 5
    difficulty: int = 2
    category: str = "Microsoft Word"


class AnalyzeCompetencyRequest(BaseModel):
    examTitle: str = "Bài đánh giá năng lực"
    score: float = 0.0
    maxScore: float = 10.0
    passScore: float = 5.0
    passed: bool = False
    correctCount: int = 0
    totalQuestions: int = 0
    wrongQuestions: List[Dict[str, Any]] = []
    topicBreakdown: List[Dict[str, Any]] = []
    availableLessons: List[Dict[str, Any]] = []


class GenerateAssessmentQuestionsRequest(BaseModel):
    topic: Optional[str] = None
    lessonId: Optional[int] = None
    numQuestions: int = 5
    difficulty: str = "MEDIUM"
    questionTypes: Optional[List[str]] = None


@app.get("/health")
def health():
    return {"status": "ok", "engine": "python-rag", "geminiConfigured": rag_engine.is_gemini_configured()}


@app.get("/api/rag/status")
def status():
    stats = {"lessonsIndexed": 0, "documentsIndexed": 0, "totalChunks": 0}
    try:
        stats = db.get_index_stats()
    except Exception as exc:
        print(f"[Python-RAG] Status DB warning: {exc}")
    return {
        "active": True,
        "engine": "Python FastAPI RAG",
        "geminiConfigured": rag_engine.is_gemini_configured(),
        "model": rag_engine.get_gemini_model(),
        "lessonsIndexed": stats["lessonsIndexed"],
        "documentsIndexed": stats["documentsIndexed"],
        "totalChunks": stats["totalChunks"],
        "message": f"TechEdu Python RAG đang hoạt động ({rag_engine.get_gemini_model()})",
    }


@app.post("/api/rag/ask")
def ask(req: AskRequest):
    return rag_engine.ask_with_rag(
        question=req.question,
        course_id=req.courseId,
        lesson_id=req.lessonId,
        history=req.history,
    )


@app.post("/api/rag/explain-error")
def explain_error(req: ExplainErrorRequest):
    explanation = rag_engine.explain_mistake(
        question_content=req.questionContent,
        selected_answer=req.selectedAnswer,
        correct_answer=req.correctAnswer,
        topic=req.topic,
    )
    return {"success": True, "explanation": explanation}


@app.post("/api/rag/proactive-tip")
def proactive_tip(req: ProactiveTipRequest):
    return rag_engine.generate_proactive_tip(page_context=req.pageContext, title=req.title)


@app.post("/api/rag/generate-quiz")
def generate_quiz(req: GenerateQuizRequest):
    questions = rag_engine.generate_quiz_questions(
        source_type=req.sourceType,
        lesson_id=req.lessonId,
        document_id=req.documentId,
        topic=req.topic,
        num_questions=req.numQuestions,
        difficulty=req.difficulty,
        category=req.category,
    )
    return {"success": True, "questions": questions}


@app.post("/api/rag/analyze-competency")
def analyze_competency_endpoint(req: AnalyzeCompetencyRequest):
    return rag_engine.analyze_competency(req.model_dump())


@app.post("/api/rag/generate-assessment-questions")
def generate_assessment_questions_endpoint(req: GenerateAssessmentQuestionsRequest):
    questions = rag_engine.generate_assessment_questions(
        topic=req.topic,
        lesson_id=req.lessonId,
        num_questions=req.numQuestions,
        difficulty=req.difficulty,
        question_types=req.questionTypes,
    )
    return {"success": True, "questions": questions}


@app.post("/api/rag/index-lesson/{lesson_id}")
def index_lesson(lesson_id: int):
    count = rag_engine.index_lesson(lesson_id)
    return {"success": True, "chunksCreated": count}


@app.post("/api/rag/index-document/{document_id}")
def index_document(document_id: int):
    count = rag_engine.index_document(document_id)
    return {"success": True, "chunksCreated": count}


@app.delete("/api/rag/lesson/{lesson_id}")
def delete_lesson_chunks(lesson_id: int):
    db.delete_lesson_chunks(lesson_id)
    return {"success": True}


@app.delete("/api/rag/document/{document_id}")
def delete_document_chunks(document_id: int):
    db.delete_document_chunks(document_id)
    return {"success": True}


@app.post("/api/rag/index-all")
def index_all():
    res = rag_engine.index_all()
    return {"success": True, **res}


@app.get("/api/rag/exercise/{exercise_id}/pdf")
def download_exercise_pdf(exercise_id: str):
    pdf_path = exercise_engine.get_exercise_pdf_path(exercise_id)
    if not pdf_path:
        raise HTTPException(status_code=404, detail="Không tìm thấy file PDF đề bài tập.")
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"BaiTapThucHanh_{exercise_id}.pdf",
    )


@app.post("/api/rag/exercise/{exercise_id}/grade")
async def grade_exercise(exercise_id: str, file: UploadFile = File(...)):
    file_bytes = await file.read()
    if not file_bytes:
        return {"success": False, "error": "File tải lên đang rỗng."}
    if len(file_bytes) > 15 * 1024 * 1024:
        return {"success": False, "error": "File vượt quá giới hạn 15MB."}
    return exercise_engine.grade_exercise_submission(
        exercise_id=exercise_id,
        file_bytes=file_bytes,
        filename=file.filename or "submission.docx",
        call_gemini_fn=rag_engine.call_gemini,
    )


class PracticalGradeOfficeRequest(BaseModel):
    subjectCode: str = "WORD"
    fileBase64: str
    criteria: List[Dict[str, Any]] = []


class PracticalExplainErrorsRequest(BaseModel):
    subjectCode: str = "WORD"
    failedItems: List[Dict[str, Any]] = []


@app.post("/api/rag/analyze-practical-exam")
async def analyze_practical_exam(
    file: UploadFile = File(...),
    subjectCode: str = Form("WORD"),
):
    file_bytes = await file.read()
    if not file_bytes:
        return {"success": False, "error": "File đề bài tải lên đang rỗng."}
    if len(file_bytes) > 20 * 1024 * 1024:
        return {"success": False, "error": "File đề bài vượt quá giới hạn 20MB."}
    return analyze_exam_file(
        file_bytes=file_bytes,
        filename=file.filename or "exam.pdf",
        subject_code=subjectCode,
        call_gemini_fn=rag_engine.call_gemini,
    )


@app.post("/api/rag/grade-practical-office")
def grade_practical_office(req: PracticalGradeOfficeRequest):
    try:
        file_bytes = base64.b64decode(req.fileBase64)
    except Exception:
        return {"success": False, "error": "Dữ liệu fileBase64 không hợp lệ."}
    return grade_office_submission(
        subject_code=req.subjectCode,
        file_bytes=file_bytes,
        criteria=req.criteria,
    )


@app.post("/api/rag/explain-practical-errors")
def explain_practical_errors(req: PracticalExplainErrorsRequest):
    def _retrieve(query: str, top_k: int):
        pairs = rag_engine.retrieve_top_chunks(query, top_k=top_k)
        return [row for _, row in pairs]

    guides = generate_rag_remediation(
        subject_code=req.subjectCode,
        failed_items=req.failedItems,
        retrieve_fn=_retrieve,
        call_gemini_fn=rag_engine.call_gemini,
    )
    return {"success": True, "guides": guides}


@app.post("/api/rag/generate-learning-path")
def generate_learning_path_endpoint(payload: Dict[str, Any]):
    return learning_path_engine.generate_learning_path(payload, rag_engine)


@app.post("/api/rag/adapt-learning-path")
def adapt_learning_path_endpoint(payload: Dict[str, Any]):
    return learning_path_engine.adapt_learning_path(payload, rag_engine)


@app.post("/api/rag/competency-insights")
def competency_insights_endpoint(payload: Dict[str, Any]):
    return competency_insight_engine.generate_competency_insights(payload, rag_engine)


@app.post("/api/rag/suggest-skill-tags")
def suggest_skill_tags_endpoint(payload: Dict[str, Any]):
    return competency_insight_engine.suggest_skill_tags(payload, rag_engine)


@app.post("/api/rag/explain-mistake")
def explain_mistake_endpoint(payload: Dict[str, Any]):
    return mistake_explainer_engine.explain_mistake_with_rag(payload, rag_engine)


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
