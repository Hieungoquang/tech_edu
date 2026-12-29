import asyncio
import base64
import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

import agent_features
import competency_insight_engine
import db
import exercise_engine
import learning_path_engine
import mistake_explainer_engine
import rag_engine
import voice_engine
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
    userId: Optional[int] = None
    history: Optional[List[Dict[str, str]]] = None
    imageBase64: Optional[str] = None
    imageMimeType: Optional[str] = None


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
    userId: Optional[int] = None
    triggerReason: Optional[str] = None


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
        user_id=req.userId,
        image_base64=req.imageBase64,
        image_mime_type=req.imageMimeType,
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
    if req.triggerReason:
        return agent_features.build_behavioral_proactive_tip(
            page_context=req.pageContext,
            title=req.title,
            user_id=req.userId,
            trigger_reason=req.triggerReason,
        )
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


@app.post("/api/rag/index-document/{document_id}/file")
async def index_document_file(document_id: int, file: UploadFile = File(...)):
    file_bytes = await file.read()
    count = rag_engine.index_document(document_id, file_bytes=file_bytes, filename=file.filename)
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


# ==================== AI VOICE TUTOR (STT + RAG + TTS + WEBSOCKET) ====================
class VoiceSttRequest(BaseModel):
    audioBase64: str
    mimeType: Optional[str] = "audio/webm"
    language: Optional[str] = "vi-VN"


class VoiceTtsRequest(BaseModel):
    text: str
    voice: Optional[str] = voice_engine.DEFAULT_VOICE
    rate: Optional[float] = 1.0


class VoiceAskRequest(BaseModel):
    audioBase64: Optional[str] = None
    mimeType: Optional[str] = "audio/webm"
    language: Optional[str] = "vi-VN"
    question: Optional[str] = None
    courseId: Optional[int] = None
    lessonId: Optional[int] = None
    userId: Optional[int] = None
    history: Optional[List[Dict[str, str]]] = None
    voice: Optional[str] = voice_engine.DEFAULT_VOICE
    rate: Optional[float] = 1.0
    includeAudio: Optional[bool] = True


@app.get("/api/rag/voice/voices")
def list_voice_capabilities():
    return {"success": True, **voice_engine.get_voice_capabilities()}


@app.post("/api/rag/voice/stt")
async def voice_stt_endpoint(req: VoiceSttRequest):
    try:
        raw_b64 = req.audioBase64.split(",", 1)[-1].strip()
        audio_bytes = base64.b64decode(raw_b64)
    except Exception:
        return {"success": False, "transcript": "", "error": "Dữ liệu âm thanh base64 không hợp lệ."}
    return await asyncio.to_thread(
        voice_engine.transcribe_audio, audio_bytes, req.mimeType, req.language or "vi-VN"
    )


@app.post("/api/rag/voice/tts")
async def voice_tts_endpoint(req: VoiceTtsRequest):
    return await voice_engine.synthesize_speech_async(
        text=req.text,
        voice=req.voice,
        rate=req.rate,
    )


@app.post("/api/rag/voice/ask")
async def voice_ask_endpoint(req: VoiceAskRequest):
    transcript = (req.question or "").strip()
    stt_provider = "text"

    if not transcript and req.audioBase64:
        try:
            raw_b64 = req.audioBase64.split(",", 1)[-1].strip()
            audio_bytes = base64.b64decode(raw_b64)
        except Exception:
            return {"success": False, "error": "Dữ liệu âm thanh không hợp lệ."}

        stt_res = await asyncio.to_thread(
            voice_engine.transcribe_audio, audio_bytes, req.mimeType, req.language or "vi-VN"
        )
        if not stt_res.get("success") or not (stt_res.get("transcript") or "").strip():
            return {
                "success": False,
                "stage": "stt",
                "transcript": "",
                "error": stt_res.get("error") or "Không nghe rõ giọng nói. Bạn hãy nói lại hoặc nhập bằng văn bản.",
            }
        transcript = stt_res["transcript"].strip()
        stt_provider = stt_res.get("provider", "gemini-multimodal")

    if not transcript:
        return {"success": False, "stage": "input", "error": "Vui lòng nói hoặc nhập câu hỏi."}

    rag_res = await asyncio.to_thread(
        rag_engine.ask_with_rag,
        question=transcript,
        course_id=req.courseId,
        lesson_id=req.lessonId,
        history=req.history,
        user_id=req.userId,
    )
    answer = rag_res.get("answer") or ""
    sources = rag_res.get("sources") or []

    tts_res: Dict[str, Any] = {}
    if req.includeAudio and answer:
        tts_res = await voice_engine.synthesize_speech_async(
            text=answer,
            voice=req.voice,
            rate=req.rate,
        )

    return {
        "success": True,
        "transcript": transcript,
        "sttProvider": stt_provider,
        "answer": answer,
        "sources": sources,
        "hasContext": rag_res.get("hasContext", False),
        "audioBase64": tts_res.get("audioBase64"),
        "mimeType": tts_res.get("mimeType"),
        "voice": tts_res.get("voice") or req.voice or voice_engine.DEFAULT_VOICE,
        "rate": tts_res.get("rate") or req.rate or 1.0,
        "ttsFallback": bool(req.includeAudio and not tts_res.get("success")),
        "ttsError": tts_res.get("error") if req.includeAudio and not tts_res.get("success") else None,
    }


@app.websocket("/ws/voice")
async def voice_websocket_endpoint(websocket: WebSocket):
    """Real-time bidirectional AI Voice Tutor WebSocket session."""
    await websocket.accept()
    await websocket.send_json({"type": "state", "state": "ready", **voice_engine.get_voice_capabilities()})
    try:
        while True:
            payload = await websocket.receive_json()
            msg_type = str(payload.get("type") or "").lower()

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            if msg_type == "cancel":
                await websocket.send_json({"type": "state", "state": "ready"})
                continue

            if msg_type not in ("audio_turn", "text_turn"):
                await websocket.send_json({"type": "error", "error": f"Loại thông điệp không hỗ trợ: {msg_type}"})
                continue

            await websocket.send_json({"type": "state", "state": "processing"})

            transcript = str(payload.get("question") or "").strip()
            if msg_type == "audio_turn" and not transcript:
                raw_b64 = str(payload.get("audioBase64") or "").split(",", 1)[-1].strip()
                if not raw_b64:
                    await websocket.send_json({"type": "error", "stage": "stt", "error": "Thiếu dữ liệu âm thanh."})
                    await websocket.send_json({"type": "state", "state": "ready"})
                    continue
                try:
                    audio_bytes = base64.b64decode(raw_b64)
                except Exception:
                    await websocket.send_json({"type": "error", "stage": "stt", "error": "Dữ liệu âm thanh không hợp lệ."})
                    await websocket.send_json({"type": "state", "state": "ready"})
                    continue

                stt_res = await asyncio.to_thread(
                    voice_engine.transcribe_audio,
                    audio_bytes,
                    payload.get("mimeType") or "audio/webm",
                    payload.get("language") or "vi-VN",
                )
                if not stt_res.get("success") or not (stt_res.get("transcript") or "").strip():
                    await websocket.send_json({
                        "type": "error",
                        "stage": "stt",
                        "error": stt_res.get("error") or "Không nghe rõ giọng nói.",
                    })
                    await websocket.send_json({"type": "state", "state": "ready"})
                    continue
                transcript = stt_res["transcript"].strip()
                await websocket.send_json({"type": "transcript", "text": transcript})

            rag_res = await asyncio.to_thread(
                rag_engine.ask_with_rag,
                question=transcript,
                course_id=payload.get("courseId"),
                lesson_id=payload.get("lessonId"),
                history=payload.get("history"),
                user_id=payload.get("userId"),
            )
            answer = rag_res.get("answer") or ""
            sources = rag_res.get("sources") or []
            await websocket.send_json({
                "type": "answer",
                "transcript": transcript,
                "answer": answer,
                "sources": sources,
                "hasContext": rag_res.get("hasContext", False),
            })

            include_audio = payload.get("includeAudio", True)
            if include_audio and answer:
                tts_res = await voice_engine.synthesize_speech_async(
                    text=answer,
                    voice=payload.get("voice"),
                    rate=payload.get("rate", 1.0),
                )
                if tts_res.get("success"):
                    await websocket.send_json({
                        "type": "audio",
                        "audioBase64": tts_res.get("audioBase64"),
                        "mimeType": tts_res.get("mimeType", "audio/mpeg"),
                        "voice": tts_res.get("voice"),
                        "rate": tts_res.get("rate"),
                    })
                else:
                    await websocket.send_json({
                        "type": "tts_fallback",
                        "error": tts_res.get("error"),
                    })

            await websocket.send_json({"type": "state", "state": "ready"})
    except WebSocketDisconnect:
        return
    except Exception as exc:
        try:
            await websocket.send_json({"type": "error", "error": str(exc)})
        except Exception:
            pass


@app.post("/api/rag/code-exec")
def execute_code_fallback(payload: Dict[str, Any]):
    import code_runner
    return code_runner.execute_code(
        language_id=int(payload.get("language_id") or 71),
        source_code=str(payload.get("source_code") or ""),
        stdin=str(payload.get("stdin") or ""),
        time_limit_sec=float(payload.get("time_limit_sec") or 3.0),
        memory_limit_kb=int(payload.get("memory_limit_kb") or 262144),
    )


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
