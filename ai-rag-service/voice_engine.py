"""
Independent Speech-to-Text (STT) and Text-to-Speech (TTS) engine for TechEdu AI Voice Tutor.
- Processes all audio strictly in memory (no permanent audio file storage by default).
- Reads API keys exclusively from environment variables via rag_engine / dotenv.
- Supports Vietnamese STT (Gemini Multimodal Audio + optional OpenAI Whisper) and
  Vietnamese Neural TTS (Microsoft Edge Neural Voices via edge-tts).
"""

import asyncio
import base64
import io
import os
import re
from typing import Any, Dict, List, Optional

import requests

import rag_engine

try:
    import edge_tts  # type: ignore
except ImportError:
    edge_tts = None

try:
    from gtts import gTTS  # type: ignore
except ImportError:
    gTTS = None

MAX_AUDIO_BYTES = 15 * 1024 * 1024  # 15 MB safety limit
DEFAULT_VOICE = "vi-VN-HoaiMyNeural"

AVAILABLE_VOICES: List[Dict[str, str]] = [
    {
        "id": "vi-VN-HoaiMyNeural",
        "label": "Hoài My · Nữ chuẩn",
        "gender": "female",
        "locale": "vi-VN",
        "edgeVoice": "vi-VN-HoaiMyNeural",
        "pitch": "+0Hz",
        "provider": "edge",
    },
    {
        "id": "vi-VN-HoaiMyNeural:warm",
        "label": "Hoài My · Nữ trầm ấm",
        "gender": "female",
        "locale": "vi-VN",
        "edgeVoice": "vi-VN-HoaiMyNeural",
        "pitch": "-6Hz",
        "provider": "edge",
    },
    {
        "id": "vi-VN-HoaiMyNeural:bright",
        "label": "Hoài My · Nữ tươi sáng",
        "gender": "female",
        "locale": "vi-VN",
        "edgeVoice": "vi-VN-HoaiMyNeural",
        "pitch": "+6Hz",
        "provider": "edge",
    },
    {
        "id": "vi-VN-NamMinhNeural",
        "label": "Nam Minh · Nam chuẩn",
        "gender": "male",
        "locale": "vi-VN",
        "edgeVoice": "vi-VN-NamMinhNeural",
        "pitch": "+0Hz",
        "provider": "edge",
    },
    {
        "id": "vi-VN-NamMinhNeural:deep",
        "label": "Nam Minh · Nam trầm ấm",
        "gender": "male",
        "locale": "vi-VN",
        "edgeVoice": "vi-VN-NamMinhNeural",
        "pitch": "-6Hz",
        "provider": "edge",
    },
    {
        "id": "gtts-vi",
        "label": "Google Tiếng Việt · Nữ",
        "gender": "female",
        "locale": "vi-VN",
        "edgeVoice": "",
        "pitch": "+0Hz",
        "provider": "gtts",
    },
]
VOICE_BY_ID = {v["id"]: v for v in AVAILABLE_VOICES}
VALID_VOICE_IDS = set(VOICE_BY_ID.keys())

MIME_NORMALIZE = {
    "audio/m4a": "audio/mp4",
    "audio/x-m4a": "audio/mp4",
    "audio/mp4a-latm": "audio/mp4",
    "audio/aac": "audio/aac",
    "audio/mpeg": "audio/mp3",
    "audio/mp3": "audio/mp3",
    "audio/wav": "audio/wav",
    "audio/x-wav": "audio/wav",
    "audio/wave": "audio/wav",
    "audio/webm": "audio/webm",
    "audio/ogg": "audio/ogg",
    "audio/3gpp": "audio/3gpp",
}


def get_available_voices() -> List[Dict[str, str]]:
    return [
        {"id": v["id"], "label": v["label"], "gender": v["gender"], "locale": v["locale"]}
        for v in AVAILABLE_VOICES
    ]


def get_voice_capabilities() -> Dict[str, Any]:
    return {
        "sttAvailable": rag_engine.is_gemini_configured() or bool((os.getenv("OPENAI_API_KEY") or "").strip()),
        "sttProvider": "gemini-multimodal" if rag_engine.is_gemini_configured() else (
            "openai-whisper" if (os.getenv("OPENAI_API_KEY") or "").strip() else "client-fallback"
        ),
        "ttsAvailable": (edge_tts is not None) or (gTTS is not None),
        "ttsProvider": "edge-neural-tts" if edge_tts is not None else ("gtts-vi" if gTTS is not None else "client-fallback"),
        "defaultVoice": DEFAULT_VOICE,
        "voices": get_available_voices(),
    }


def normalize_mime_type(raw_mime: Optional[str]) -> str:
    base = (raw_mime or "audio/webm").split(";")[0].strip().lower()
    return MIME_NORMALIZE.get(base, base or "audio/webm")


def prepare_speech_text(raw_text: str, max_chars: int = 1600) -> str:
    """Strip Markdown, code fences, and raw symbols into natural spoken Vietnamese."""
    if not raw_text:
        return ""
    text = str(raw_text)
    # Replace fenced code blocks with a concise spoken cue
    text = re.sub(r"```[\s\S]*?```", " Xem đoạn mã minh họa trên màn hình. ", text)
    # Replace markdown links [label](url) -> label
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", text)
    # Remove URLs
    text = re.sub(r"https?://\S+", "", text)
    # Remove headings, bold/italic, inline code, tables
    text = re.sub(r"^#{1,6}\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*[-*•]\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"(\*\*|__)(.*?)\1", r"\2", text)
    text = re.sub(r"(\*|_)(.*?)\1", r"\2", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"[|*_~`#><]", " ", text)
    # Collapse whitespace and newlines to natural pauses
    text = re.sub(r"\n{2,}", ". ", text)
    text = re.sub(r"\n+", ", ", text)
    text = re.sub(r"\s{2,}", " ", text).strip()

    if len(text) > max_chars:
        cut = text[:max_chars]
        last_punct = max(cut.rfind("."), cut.rfind("!"), cut.rfind("?"))
        if last_punct > max_chars // 2:
            text = cut[: last_punct + 1]
        else:
            text = cut.rstrip() + "."
    return text


def rate_to_edge_string(rate: Optional[float]) -> str:
    try:
        r = float(rate if rate is not None else 1.0)
    except (TypeError, ValueError):
        r = 1.0
    r = max(0.75, min(1.5, r))
    pct = int(round((r - 1.0) * 100))
    return f"+{pct}%" if pct >= 0 else f"{pct}%"


def _transcribe_with_gemini(audio_bytes: bytes, mime_type: str, language: str = "vi-VN") -> Dict[str, Any]:
    api_key = rag_engine.get_gemini_key()
    if not api_key:
        return {
            "success": False,
            "error": "Chưa cấu hình GEMINI_API_KEY cho nhận diện giọng nói.",
            "provider": "gemini-multimodal",
        }

    primary_model = os.getenv("GEMINI_VOICE_MODEL", "").strip() or rag_engine.get_gemini_model()
    candidate_models = []
    for m in (primary_model, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"):
        if m and m not in candidate_models:
            candidate_models.append(m)

    b64_audio = base64.b64encode(audio_bytes).decode("ascii")
    prompt = (
        f"Hãy nghe đoạn ghi âm ({language}) và chuyển đổi chính xác nguyên văn lời nói thành văn bản tiếng Việt có dấu. "
        "Chỉ trả về đúng nội dung văn bản người nói đã nói, không thêm lời giải thích, không thêm dấu ngoặc kép hay ghi chú. "
        "Nếu đoạn âm thanh im lặng hoặc không có lời nói rõ ràng, chỉ trả về chuỗi rỗng."
    )

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {
                        "inline_data": {
                            "mime_type": mime_type,
                            "data": b64_audio,
                        }
                    },
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.0,
            "maxOutputTokens": 512,
        },
    }

    last_err = "Không thể nhận diện giọng nói."
    for model in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        try:
            resp = requests.post(url, json=payload, timeout=35)
            if resp.status_code != 200:
                last_err = f"STT ({model}) phản hồi mã {resp.status_code}."
                continue
            data = resp.json()
            candidates = data.get("candidates") or []
            parts = (candidates[0].get("content") or {}).get("parts") if candidates else []
            transcript = "".join(p.get("text", "") for p in (parts or [])).strip()
            transcript = transcript.strip("\"'“”").strip()
            return {
                "success": True,
                "transcript": transcript,
                "language": language,
                "provider": f"gemini:{model}",
            }
        except Exception as exc:
            last_err = f"Lỗi kết nối STT: {exc}"

    return {
        "success": False,
        "error": last_err,
        "provider": "gemini-multimodal",
    }


def _transcribe_with_openai_whisper(audio_bytes: bytes, mime_type: str, language: str = "vi") -> Dict[str, Any]:
    api_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    if not api_key:
        return {"success": False, "error": "OPENAI_API_KEY chưa được cấu hình.", "provider": "openai-whisper"}

    ext_map = {
        "audio/webm": "webm",
        "audio/mp4": "m4a",
        "audio/mp3": "mp3",
        "audio/wav": "wav",
        "audio/ogg": "ogg",
    }
    ext = ext_map.get(mime_type, "webm")
    lang_code = (language or "vi").split("-")[0].lower()

    try:
        resp = requests.post(
            "https://api.openai.com/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {api_key}"},
            files={"file": (f"voice.{ext}", audio_bytes, mime_type)},
            data={"model": "whisper-1", "language": lang_code},
            timeout=35,
        )
        if resp.status_code != 200:
            return {
                "success": False,
                "error": f"Whisper STT phản hồi mã {resp.status_code}.",
                "provider": "openai-whisper",
            }
        text = (resp.json().get("text") or "").strip()
        return {"success": True, "transcript": text, "language": language, "provider": "openai-whisper"}
    except Exception as exc:
        return {"success": False, "error": f"Lỗi Whisper STT: {exc}", "provider": "openai-whisper"}


def transcribe_audio(audio_bytes: bytes, mime_type: Optional[str] = None, language: str = "vi-VN") -> Dict[str, Any]:
    """Transcribe audio bytes in memory without saving permanent files."""
    if not audio_bytes:
        return {"success": False, "error": "Không nhận được dữ liệu âm thanh.", "transcript": ""}
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        return {"success": False, "error": "Đoạn ghi âm vượt quá giới hạn 15MB.", "transcript": ""}

    norm_mime = normalize_mime_type(mime_type)
    result = _transcribe_with_gemini(audio_bytes, norm_mime, language)
    if result.get("success"):
        return result

    # Fallback to OpenAI Whisper if configured
    if (os.getenv("OPENAI_API_KEY") or "").strip():
        whisper_res = _transcribe_with_openai_whisper(audio_bytes, norm_mime, language)
        if whisper_res.get("success"):
            return whisper_res

    return {
        "success": False,
        "transcript": "",
        "error": result.get("error") or "Không thể nhận diện giọng nói lúc này. Bạn hãy nhập câu hỏi bằng văn bản.",
        "provider": result.get("provider", "none"),
    }


def _synthesize_with_gtts(clean_text: str, voice: str, rate: float) -> Dict[str, Any]:
    if gTTS is None:
        return {"success": False, "error": "gTTS chưa được cài đặt."}
    try:
        buf = io.BytesIO()
        tts = gTTS(text=clean_text, lang="vi", slow=(rate <= 0.8))
        tts.write_to_fp(buf)
        raw = buf.getvalue()
        if not raw:
            return {"success": False, "error": "gTTS không trả về dữ liệu âm thanh."}
        return {
            "success": True,
            "audioBase64": base64.b64encode(raw).decode("ascii"),
            "mimeType": "audio/mpeg",
            "voice": voice,
            "rate": rate,
            "spokenTextLength": len(clean_text),
            "provider": "gtts-vi",
        }
    except Exception as exc:
        return {"success": False, "error": f"Lỗi gTTS: {exc}"}


async def synthesize_speech_async(
    text: str,
    voice: Optional[str] = None,
    rate: Optional[float] = 1.0,
) -> Dict[str, Any]:
    """Synthesize Vietnamese speech into in-memory MP3 base64 (Edge Neural TTS -> gTTS fallback)."""
    clean_text = prepare_speech_text(text)
    if not clean_text:
        return {"success": False, "error": "Nội dung trống, không thể tạo âm thanh.", "fallbackToClientTts": True}

    selected_voice = voice if voice in VALID_VOICE_IDS else DEFAULT_VOICE
    voice_cfg = VOICE_BY_ID[selected_voice]
    numeric_rate = max(0.75, min(1.5, float(rate if rate is not None else 1.0)))
    rate_str = rate_to_edge_string(numeric_rate)
    edge_err = None

    # Direct Google Vietnamese TTS if user explicitly selected gtts-vi
    if voice_cfg.get("provider") == "gtts":
        gtts_res = await asyncio.to_thread(_synthesize_with_gtts, clean_text, selected_voice, numeric_rate)
        if gtts_res.get("success"):
            return gtts_res

    if edge_tts is not None and voice_cfg.get("edgeVoice"):
        try:
            communicate = edge_tts.Communicate(
                clean_text,
                voice=voice_cfg["edgeVoice"],
                rate=rate_str,
                pitch=voice_cfg.get("pitch", "+0Hz"),
            )
            audio_buffer = bytearray()
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio" and chunk.get("data"):
                    audio_buffer.extend(chunk["data"])

            if audio_buffer:
                b64_mp3 = base64.b64encode(bytes(audio_buffer)).decode("ascii")
                return {
                    "success": True,
                    "audioBase64": b64_mp3,
                    "mimeType": "audio/mpeg",
                    "voice": selected_voice,
                    "rate": numeric_rate,
                    "spokenTextLength": len(clean_text),
                    "provider": "edge-neural-tts",
                }
        except Exception as exc:
            edge_err = str(exc)

    # Automatic in-memory fallback to gTTS Vietnamese MP3
    gtts_res = await asyncio.to_thread(_synthesize_with_gtts, clean_text, selected_voice, numeric_rate)
    if gtts_res.get("success"):
        return gtts_res

    return {
        "success": False,
        "error": f"Lỗi tổng hợp giọng nói TTS: {edge_err or gtts_res.get('error')}",
        "fallbackToClientTts": True,
        "voice": selected_voice,
        "rate": numeric_rate,
    }


def synthesize_speech(
    text: str,
    voice: Optional[str] = None,
    rate: Optional[float] = 1.0,
) -> Dict[str, Any]:
    """Sync wrapper for FastAPI sync handlers or scripts."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None

    if loop and loop.is_running():
        # Run in a dedicated thread with its own event loop
        import concurrent.futures

        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(asyncio.run, synthesize_speech_async(text, voice, rate)).result(timeout=30)
    return asyncio.run(synthesize_speech_async(text, voice, rate))
