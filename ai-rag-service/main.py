import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import db
import rag_engine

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


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
