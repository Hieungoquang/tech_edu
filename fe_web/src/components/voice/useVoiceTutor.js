import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../api/client';

const VOICE_PREFS_KEY = 'techedu_voice_tutor_prefs_v3';

const DEFAULT_VOICES = [
  { id: 'vi-VN-HoaiMyNeural', label: 'Hoài My · Nữ chuẩn', gender: 'female' },
  { id: 'vi-VN-HoaiMyNeural:warm', label: 'Hoài My · Nữ trầm ấm', gender: 'female' },
  { id: 'vi-VN-HoaiMyNeural:bright', label: 'Hoài My · Nữ tươi sáng', gender: 'female' },
  { id: 'vi-VN-NamMinhNeural', label: 'Nam Minh · Nam chuẩn', gender: 'male' },
  { id: 'vi-VN-NamMinhNeural:deep', label: 'Nam Minh · Nam trầm ấm', gender: 'male' },
  { id: 'gtts-vi', label: 'Google Tiếng Việt · Nữ', gender: 'female' },
];

const PREVIEW_SAMPLE_TEXT =
  'Xin chào, mình là Clippy, trợ giảng AI của TechEdu. Rất vui được đồng hành học tập cùng bạn!';

export const VOICE_STATUS_META = {
  ready: { label: 'Sẵn sàng', tone: 'ready', icon: 'fa-solid fa-circle-check' },
  listening: { label: 'Đang lắng nghe...', tone: 'listening', icon: 'fa-solid fa-microphone-lines' },
  processing: { label: 'Đang suy nghĩ...', tone: 'processing', icon: 'fa-solid fa-spinner fa-spin' },
  speaking: { label: 'Đang trả lời', tone: 'speaking', icon: 'fa-solid fa-volume-high' },
  disconnected: { label: 'Mất kết nối', tone: 'disconnected', icon: 'fa-solid fa-wifi' },
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(VOICE_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        voice: p.voice || 'vi-VN-HoaiMyNeural',
        rate: Number(p.rate) || 1.0,
        autoSpeak: p.autoSpeak !== false, // Siri-style: auto-speak ON by default
        continuousMode: p.continuousMode === true,
      };
    }
  } catch {
    /* ignore */
  }
  return { voice: 'vi-VN-HoaiMyNeural', rate: 1.0, autoSpeak: true, continuousMode: false };
}

function playSiriChime(kind = 'start') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = kind === 'start' ? [523.25, 659.25] : [659.25, 493.88];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.18);
    });
    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        /* ignore */
      }
    }, 450);
  } catch {
    /* ignore */
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu âm thanh.'));
    reader.readAsDataURL(blob);
  });
}

function stripEmbeddedRichTags(input) {
  let out = String(input || '');
  const tags = ['AGENT_ACTION', 'QUIZ_CARD', 'FLASHCARD_SET', 'STEP_GUIDE', 'EXERCISE_CARD'];
  for (const tag of tags) {
    const prefix = `[${tag}:`;
    let idx = out.indexOf(prefix);
    while (idx !== -1) {
      const jsonStart = idx + prefix.length;
      if (out[jsonStart] !== '{') break;
      let depth = 0;
      let inStr = false;
      let esc = false;
      let end = -1;
      for (let i = jsonStart; i < out.length; i += 1) {
        const ch = out[i];
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
          continue;
        }
        if (ch === '"') inStr = true;
        else if (ch === '{') depth += 1;
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            end = i;
            break;
          }
        }
      }
      if (end === -1) break;
      const after = out[end + 1] === ']' ? end + 2 : end + 1;
      out = out.slice(0, idx) + ' ' + out.slice(after);
      idx = out.indexOf(prefix);
    }
  }
  return out;
}

function stripMarkdownForSpeech(text) {
  return stripEmbeddedRichTags(text)
    .replace(/```[\s\S]*?```/g, ' Xem đoạn mã minh họa trên màn hình. ')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[#*_`~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoSpeechChunks(rawText) {
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return [];
  // Split by sentence boundaries so the first sentence starts speaking in ~0.35s
  const rawSentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  for (let i = 0; i < rawSentences.length; i += 1) {
    const s = rawSentences[i];
    // Keep chunk 0 short (first sentence) for instant time-to-first-word!
    if (chunks.length === 0) {
      chunks.push(s);
    } else if (chunks[chunks.length - 1].length + s.length + 1 <= 240 && chunks.length > 1) {
      chunks[chunks.length - 1] += ` ${s}`;
    } else {
      chunks.push(s);
    }
  }
  return chunks.slice(0, 8);
}

export function formatRecDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let preferDirectRagVoice = false;

async function requestVoiceTts(payload) {
  if (!preferDirectRagVoice) {
    try {
      const res = await api.post('/api/ai/voice/tts', payload, { timeout: 15000 });
      if (res.data?.success && res.data?.audioBase64) return res.data;
    } catch (err) {
      const st = err?.response?.status;
      if (st === 404 || st === 405 || st === 500 || !st) {
        preferDirectRagVoice = true;
      }
    }
  }
  try {
    const res = await api.post('/api/rag/voice/tts', payload, { timeout: 25000 });
    if (res.data?.success && res.data?.audioBase64) return res.data;
  } catch {
    /* ignore */
  }
  return null;
}

async function requestVoiceStt(payload) {
  if (!preferDirectRagVoice) {
    try {
      const res = await api.post('/api/ai/voice/stt', payload, { timeout: 25000 });
      if (res.data?.success) return res.data;
    } catch (err) {
      const st = err?.response?.status;
      if (st === 404 || st === 405 || !st) {
        preferDirectRagVoice = true;
      }
    }
  }
  const res = await api.post('/api/rag/voice/stt', payload, { timeout: 35000 });
  return res.data;
}

export function useVoiceTutor({
  enabled,
  onTranscriptReady,
}) {
  const initialPrefs = loadPrefs();
  const [voiceState, setVoiceState] = useState('ready'); // ready | listening | processing | speaking | disconnected
  const [voices, setVoices] = useState(DEFAULT_VOICES);
  const [selectedVoice, setSelectedVoice] = useState(initialPrefs.voice);
  const [playbackRate, setPlaybackRate] = useState(initialPrefs.rate);
  const [autoSpeak, setAutoSpeak] = useState(initialPrefs.autoSpeak);
  const [continuousMode, setContinuousMode] = useState(initialPrefs.continuousMode);

  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveCaption, setLiveCaption] = useState('');
  const [speakingMessageKey, setSpeakingMessageKey] = useState(null);
  const [loadingAudioKey, setLoadingAudioKey] = useState(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [waveLevels, setWaveLevels] = useState([0.25, 0.4, 0.55, 0.4, 0.25, 0.45, 0.3]);
  const [orbIntensity, setOrbIntensity] = useState(0.25);

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const audioElRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const audioCacheRef = useRef(new Map());
  const speechSessionRef = useRef(0);

  // Unlock a single persistent Audio element inside user click gesture so async Siri autoplay is never blocked
  const ensureAudioUnlocked = useCallback(() => {
    try {
      if (!audioElRef.current) {
        audioElRef.current = new Audio();
      }
      if (!audioUnlockedRef.current) {
        const el = audioElRef.current;
        el.src = SILENT_WAV_DATA_URI;
        el.volume = 0.01;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            el.pause();
            el.currentTime = 0;
            el.volume = 1;
            audioUnlockedRef.current = true;
          }).catch(() => {
            el.volume = 1;
          });
        } else {
          el.volume = 1;
          audioUnlockedRef.current = true;
        }
      }
    } catch {
      /* ignore */
    }
  }, []);
  const audioCtxRef = useRef(null);
  const analyserRafRef = useRef(null);
  const recTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const previewRecRef = useRef(null);
  const browserCaptionRef = useRef('');
  const finishingRef = useRef(false);
  const startRecordingRef = useRef(null);

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const continuousModeRef = useRef(continuousMode);
  continuousModeRef.current = continuousMode;
  const onTranscriptReadyRef = useRef(onTranscriptReady);
  onTranscriptReadyRef.current = onTranscriptReady;

  useEffect(() => {
    try {
      localStorage.setItem(
        VOICE_PREFS_KEY,
        JSON.stringify({ voice: selectedVoice, rate: playbackRate, autoSpeak, continuousMode })
      );
    } catch {
      /* ignore */
    }
  }, [selectedVoice, playbackRate, autoSpeak, continuousMode]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api
      .get('/api/ai/voice/voices')
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.voices;
        if (Array.isArray(list) && list.length > 0) setVoices(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    const onOffline = () => setVoiceState('disconnected');
    const onOnline = () => setVoiceState((s) => (s === 'disconnected' ? 'ready' : s));
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    if (!navigator.onLine) setVoiceState('disconnected');
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopWaveformAndTimer = useCallback(() => {
    clearSilenceTimer();
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (analyserRafRef.current) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        /* ignore */
      }
      audioCtxRef.current = null;
    }
    setWaveLevels([0.25, 0.4, 0.55, 0.4, 0.25, 0.45, 0.3]);
    setOrbIntensity(0.25);
  }, [clearSilenceTimer]);

  const stopPreviewRecognition = useCallback((shouldAbort = true) => {
    if (previewRecRef.current) {
      try {
        if (shouldAbort) previewRecRef.current.abort();
        else previewRecRef.current.stop();
      } catch {
        /* ignore */
      }
      previewRecRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speechSessionRef.current += 1;
    if (audioElRef.current) {
      try {
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.onplay = null;
        audioElRef.current.onpause = null;
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    setIsPaused(false);
    setLoadingAudioKey(null);
    setSpeakingMessageKey(null);
    setPreviewingVoiceId(null);
    setVoiceState((prev) => (prev === 'speaking' ? 'ready' : prev));
  }, []);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    finishingRef.current = false;
    stopPreviewRecognition(true);
    stopWaveformAndTimer();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    browserCaptionRef.current = '';
    setLiveCaption('');
    setRecordingSeconds(0);
    setVoiceState((prev) => (prev === 'listening' ? 'ready' : prev));
  }, [stopPreviewRecognition, stopWaveformAndTimer]);

  const finishRecording = useCallback(() => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    cancelledRef.current = false;
    clearSilenceTimer();
    playSiriChime('stop');

    // If using native Web Speech API (Chrome/Edge), stop() flushes the final transcript and triggers onend
    if (previewRecRef.current) {
      stopWaveformAndTimer();
      try {
        previewRecRef.current.stop();
      } catch {
        finishingRef.current = false;
      }
      return;
    }

    // Otherwise stop MediaRecorder (Safari/Firefox fallback)
    stopWaveformAndTimer();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        finishingRef.current = false;
      }
    } else {
      finishingRef.current = false;
      setVoiceState('ready');
    }
  }, [clearSilenceTimer, stopWaveformAndTimer]);

  const handleSpeechFinished = useCallback(() => {
    setIsPaused(false);
    const wasPreview = String(speakingMessageKey || '').startsWith('preview:');
    setSpeakingMessageKey(null);
    setPreviewingVoiceId(null);
    setVoiceState('ready');
    // Siri follow-up: wait 900ms echo-guard cooldown before reopening mic in continuous mode
    if (!wasPreview && continuousModeRef.current && enabledRef.current) {
      setTimeout(() => {
        if (continuousModeRef.current && enabledRef.current) {
          startRecordingRef.current?.();
        }
      }, 900);
    }
  }, [speakingMessageKey]);

  const speakWithBrowserTts = useCallback(
    (text, messageKey) => {
      if (!('speechSynthesis' in window)) {
        setVoiceState('ready');
        setSpeakingMessageKey(null);
        return;
      }
      const clean = stripMarkdownForSpeech(text);
      if (!clean) {
        setVoiceState('ready');
        setSpeakingMessageKey(null);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'vi-VN';
        utter.rate = playbackRateRef.current;
        const viVoice = window.speechSynthesis
          .getVoices()
          .find((v) => v.lang && v.lang.toLowerCase().startsWith('vi'));
        if (viVoice) utter.voice = viVoice;
        utter.onstart = () => {
          setIsPaused(false);
          setSpeakingMessageKey(messageKey ?? 'active');
          setVoiceState('speaking');
        };
        utter.onend = handleSpeechFinished;
        utter.onerror = () => {
          setIsPaused(false);
          setSpeakingMessageKey(null);
          setVoiceState('ready');
        };
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeakingMessageKey(null);
        setVoiceState('ready');
      }
    },
    [handleSpeechFinished]
  );

  const playAudioPayload = useCallback(
    (audioBase64, mimeType, fallbackText, messageKey) => {
      stopSpeaking();
      if (!audioBase64) {
        if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
        return;
      }
      try {
        if (!audioElRef.current) {
          audioElRef.current = new Audio();
        }
        const audio = audioElRef.current;
        audio.volume = 1;
        audio.src = `data:${mimeType || 'audio/mpeg'};base64,${audioBase64}`;
        audio.playbackRate = playbackRateRef.current;

        audio.onplay = () => {
          setIsPaused(false);
          setLoadingAudioKey(null);
          setSpeakingMessageKey(messageKey ?? 'active');
          setVoiceState('speaking');
        };
        audio.onpause = () => {
          if (!audio.ended && audio.currentTime > 0) setIsPaused(true);
        };
        audio.onended = () => {
          handleSpeechFinished();
        };
        audio.onerror = () => {
          setLoadingAudioKey(null);
          if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
          else {
            setSpeakingMessageKey(null);
            setVoiceState('ready');
          }
        };

        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            setLoadingAudioKey(null);
            if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
            else {
              setSpeakingMessageKey(null);
              setVoiceState('ready');
            }
          });
        }
      } catch {
        setLoadingAudioKey(null);
        if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
        else {
          setSpeakingMessageKey(null);
          setVoiceState('ready');
        }
      }
    },
    [stopSpeaking, speakWithBrowserTts, handleSpeechFinished]
  );

  const fetchChunkAudio = useCallback(
    async (chunkText, voiceId, rate) => {
      const cacheKey = `${chunkText.slice(0, 64)}::${voiceId}::${rate}`;
      const cached = audioCacheRef.current.get(cacheKey);
      if (cached?.audioBase64) return cached;
      const ttsData = await requestVoiceTts({ text: chunkText, voice: voiceId, rate });
      if (ttsData?.success && ttsData?.audioBase64) {
        const entry = { audioBase64: ttsData.audioBase64, mimeType: ttsData.mimeType || 'audio/mpeg' };
        audioCacheRef.current.set(cacheKey, entry);
        if (audioCacheRef.current.size > 40) {
          const firstKey = audioCacheRef.current.keys().next().value;
          audioCacheRef.current.delete(firstKey);
        }
        return entry;
      }
      return null;
    },
    []
  );

  // Instant Siri-style pipelined TTS: speaks the 1st sentence immediately while prefetching remaining sentences in parallel!
  const speakMessage = useCallback(
    async (text, messageKey) => {
      if (!text) return;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecording();
      }
      stopSpeaking();
      setErrorMsg('');

      const chunks = splitIntoSpeechChunks(text);
      if (!chunks.length) return;

      const sessionId = ++speechSessionRef.current;
      const voiceId = selectedVoice;
      const rate = playbackRate;

      setLoadingAudioKey(messageKey ?? 'active');
      setSpeakingMessageKey(messageKey ?? 'active');

      // Kick off chunk 0 AND prefetch chunk 1 immediately in parallel
      const promises = new Map();
      const getChunkPromise = (idx) => {
        if (!promises.has(idx)) {
          promises.set(idx, fetchChunkAudio(chunks[idx], voiceId, rate));
        }
        return promises.get(idx);
      };

      getChunkPromise(0);
      if (chunks.length > 1) getChunkPromise(1);

      const playSingleChunk = (entry) =>
        new Promise((resolve, reject) => {
          if (speechSessionRef.current !== sessionId) {
            resolve('cancelled');
            return;
          }
          if (!audioElRef.current) {
            audioElRef.current = new Audio();
          }
          const audio = audioElRef.current;
          audio.volume = 1;
          audio.src = `data:${entry.mimeType || 'audio/mpeg'};base64,${entry.audioBase64}`;
          audio.playbackRate = playbackRateRef.current;

          audio.onplay = () => {
            if (speechSessionRef.current !== sessionId) return;
            setIsPaused(false);
            setLoadingAudioKey(null);
            setSpeakingMessageKey(messageKey ?? 'active');
            setVoiceState('speaking');
          };
          audio.onpause = () => {
            if (!audio.ended && audio.currentTime > 0 && speechSessionRef.current === sessionId) {
              setIsPaused(true);
            }
          };
          audio.onended = () => resolve('ended');
          audio.onerror = () => reject(new Error('audio_error'));

          const p = audio.play();
          if (p && typeof p.catch === 'function') {
            p.catch((err) => reject(err));
          }
        });

      try {
        for (let i = 0; i < chunks.length; i += 1) {
          if (speechSessionRef.current !== sessionId) return;
          // Prefetch next chunk while current chunk is about to play
          if (i + 1 < chunks.length) getChunkPromise(i + 1);

          const entry = await getChunkPromise(i);
          if (speechSessionRef.current !== sessionId) return;

          if (!entry?.audioBase64) {
            // Fallback to browser TTS for remaining text if server TTS unavailable
            setLoadingAudioKey(null);
            speakWithBrowserTts(chunks.slice(i).join(' '), messageKey);
            return;
          }

          const status = await playSingleChunk(entry);
          if (status === 'cancelled' || speechSessionRef.current !== sessionId) return;
        }
        if (speechSessionRef.current === sessionId) {
          handleSpeechFinished();
        }
      } catch {
        setLoadingAudioKey(null);
        if (speechSessionRef.current === sessionId) {
          speakWithBrowserTts(text, messageKey);
        }
      }
    },
    [selectedVoice, playbackRate, cancelRecording, stopSpeaking, fetchChunkAudio, speakWithBrowserTts, handleSpeechFinished]
  );

  const previewVoice = useCallback(
    async (voiceId) => {
      if (!voiceId) return;
      const previewKey = `preview:${voiceId}`;
      if (speakingMessageKey === previewKey) {
        stopSpeaking();
        return;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecording();
      }
      stopSpeaking();
      setPreviewingVoiceId(voiceId);
      setSpeakingMessageKey(previewKey);

      const cacheKey = `${previewKey}::${playbackRate}`;
      const cached = audioCacheRef.current.get(cacheKey);
      if (cached?.audioBase64) {
        setPreviewingVoiceId(null);
        playAudioPayload(cached.audioBase64, cached.mimeType, PREVIEW_SAMPLE_TEXT, previewKey);
        return;
      }

      try {
        const ttsData = await requestVoiceTts({
          text: PREVIEW_SAMPLE_TEXT,
          voice: voiceId,
          rate: playbackRate,
        });
        setPreviewingVoiceId(null);
        if (ttsData?.success && ttsData?.audioBase64) {
          const entry = { audioBase64: ttsData.audioBase64, mimeType: ttsData.mimeType || 'audio/mpeg' };
          audioCacheRef.current.set(cacheKey, entry);
          playAudioPayload(entry.audioBase64, entry.mimeType, PREVIEW_SAMPLE_TEXT, previewKey);
          return;
        }
      } catch {
        setPreviewingVoiceId(null);
      }
      speakWithBrowserTts(PREVIEW_SAMPLE_TEXT, previewKey);
    },
    [speakingMessageKey, playbackRate, cancelRecording, stopSpeaking, playAudioPayload, speakWithBrowserTts]
  );

  const togglePausePlayback = useCallback(() => {
    const audio = audioElRef.current;
    if (audio) {
      if (audio.paused) {
        audio.play().catch(() => {});
        setIsPaused(false);
        setVoiceState('speaking');
      } else {
        audio.pause();
        setIsPaused(true);
      }
      return;
    }
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
    }
  }, []);

  const updatePlaybackRate = useCallback((nextRate) => {
    setPlaybackRate(nextRate);
    if (audioElRef.current) {
      try {
        audioElRef.current.playbackRate = nextRate;
      } catch {
        /* ignore */
      }
    }
  }, []);

  // Siri-style 1-tap voice activation with native end-of-speech detection
  const startRecording = useCallback(async () => {
    if (!navigator.onLine) {
      setVoiceState('disconnected');
      setErrorMsg('Mất kết nối mạng. Vui lòng kiểm tra Internet.');
      return;
    }

    // Unlock persistent Audio element right inside user click so Siri auto-reply always plays!
    ensureAudioUnlocked();
    stopSpeaking();
    setErrorMsg('');
    setLiveCaption('');
    setRecordingSeconds(0);
    cancelledRef.current = false;
    finishingRef.current = false;
    browserCaptionRef.current = '';

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    // PATH 1: Native Web Speech API (Chrome / Edge) — NO conflicting getUserMedia lock!
    // Built-in Siri-grade Vietnamese STT + automatic end-of-speech detection.
    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.lang = 'vi-VN';
        rec.continuous = false; // Auto-stops cleanly right after user finishes speaking!
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        let delivered = false;
        let pulsePhase = 0;

        rec.onstart = () => {
          playSiriChime('start');
          setVoiceState('listening');
          setOrbIntensity(0.42);
          recTimerRef.current = setInterval(() => {
            setRecordingSeconds((s) => s + 1);
            pulsePhase += 1;
            setOrbIntensity(0.32 + (pulsePhase % 2) * 0.22);
          }, 600);
          // Safety auto-stop if complete silence for 9 seconds
          clearSilenceTimer();
          silenceTimerRef.current = setTimeout(() => {
            if (!cancelledRef.current && !delivered && !browserCaptionRef.current) {
              try {
                rec.stop();
              } catch {
                /* ignore */
              }
            }
          }, 9000);
        };

        rec.onresult = (event) => {
          let txt = '';
          let hasFinal = false;
          for (let i = 0; i < event.results.length; i += 1) {
            txt += event.results[i][0]?.transcript || '';
            if (event.results[i].isFinal) hasFinal = true;
          }
          const clean = txt.trim();
          if (clean) {
            browserCaptionRef.current = clean;
            setLiveCaption(clean);
            setOrbIntensity(0.75);
            // Reset short silence timer so pausing 1.2s after speaking auto-sends like Siri
            clearSilenceTimer();
            silenceTimerRef.current = setTimeout(() => {
              if (!cancelledRef.current && !delivered) {
                try {
                  rec.stop();
                } catch {
                  /* ignore */
                }
              }
            }, hasFinal ? 450 : 1250);
          }
        };

        rec.onspeechend = () => {
          clearSilenceTimer();
          silenceTimerRef.current = setTimeout(() => {
            if (!cancelledRef.current && !delivered) {
              try {
                rec.stop();
              } catch {
                /* ignore */
              }
            }
          }, 400);
        };

        rec.onerror = (event) => {
          const code = event?.error;
          stopWaveformAndTimer();
          previewRecRef.current = null;
          finishingRef.current = false;
          if (cancelledRef.current || code === 'aborted') {
            setVoiceState('ready');
            return;
          }
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setErrorMsg('Bạn chưa cấp quyền Micro cho trình duyệt. Bạn vẫn có thể nhập câu hỏi bằng văn bản.');
          } else if (code === 'no-speech') {
            setErrorMsg('Clippy chưa nghe thấy lời nói. Hãy chạm Micro và nói rõ hơn nhé.');
          } else if (code === 'network') {
            setErrorMsg('Lỗi kết nối dịch vụ nhận diện giọng nói. Hãy thử lại hoặc nhập văn bản.');
          } else {
            setErrorMsg('Không thể nhận diện giọng nói lúc này. Bạn hãy thử lại hoặc nhập văn bản.');
          }
          setVoiceState('ready');
        };

        rec.onend = () => {
          stopWaveformAndTimer();
          previewRecRef.current = null;
          finishingRef.current = false;
          setRecordingSeconds(0);

          if (cancelledRef.current || delivered) {
            setLiveCaption('');
            setVoiceState('ready');
            return;
          }

          const finalTranscript = browserCaptionRef.current.trim();
          browserCaptionRef.current = '';
          setLiveCaption('');
          setVoiceState('ready');

          if (finalTranscript) {
            delivered = true;
            playSiriChime('stop');
            onTranscriptReadyRef.current?.(finalTranscript, {
              autoSend: true,
              fromVoice: true,
            });
          } else {
            setErrorMsg('Clippy chưa nghe rõ câu hỏi. Bạn hãy chạm Micro và nói lại nhé.');
          }
        };

        previewRecRef.current = rec;
        rec.start();
        return;
      } catch {
        previewRecRef.current = null;
        /* fall through to MediaRecorder fallback */
      }
    }

    // PATH 2: MediaRecorder + adaptive time-domain VAD + Server STT (Safari / Firefox)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Trình duyệt không hỗ trợ ghi âm micro. Bạn hãy nhập câu hỏi bằng văn bản.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      playSiriChime('start');

      // Adaptive time-domain RMS silence detector
      let spokeViaAudio = false;
      let lastLoudTime = Date.now();
      let noiseFloor = 0.02;
      let samples = 0;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          const timeData = new Uint8Array(analyser.fftSize);
          const tick = () => {
            analyser.getByteTimeDomainData(timeData);
            let sumSq = 0;
            for (let i = 0; i < timeData.length; i += 1) {
              const norm = (timeData[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / timeData.length);
            if (samples < 15) {
              noiseFloor = Math.max(0.015, (noiseFloor * samples + rms) / (samples + 1));
              samples += 1;
            }
            const level = Math.min(1, rms * 5.5);
            setOrbIntensity(Math.max(0.2, level));

            if (rms > noiseFloor * 2.2 + 0.015) {
              spokeViaAudio = true;
              lastLoudTime = Date.now();
            } else if (spokeViaAudio && Date.now() - lastLoudTime > 1500 && !finishingRef.current) {
              finishRecording();
              return;
            }
            analyserRafRef.current = requestAnimationFrame(tick);
          };
          analyserRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        /* VAD optional */
      }

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        finishingRef.current = false;
        stopWaveformAndTimer();
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        if (cancelledRef.current) {
          chunksRef.current = [];
          setVoiceState('ready');
          return;
        }

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];

        if (blob.size < 400) {
          setErrorMsg('Clippy chưa nghe rõ lời bạn nói. Hãy chạm Micro và nói lại nhé.');
          setVoiceState('ready');
          return;
        }

        setVoiceState('processing');
        let finalTranscript = '';
        let serverErr = '';
        try {
          const base64 = await blobToBase64(blob);
          const sttData = await requestVoiceStt({
            audioBase64: base64,
            mimeType: recorder.mimeType || 'audio/webm',
            language: 'vi-VN',
          });
          if (sttData?.success && (sttData?.transcript || '').trim()) {
            finalTranscript = sttData.transcript.trim();
          } else if (sttData?.error) {
            serverErr = sttData.error;
          }
        } catch (err) {
          if (!navigator.onLine) {
            setVoiceState('disconnected');
            setErrorMsg('Mất kết nối mạng khi nhận diện giọng nói.');
            return;
          }
          serverErr = err?.response?.data?.error || '';
        }

        setVoiceState('ready');
        setLiveCaption('');
        setRecordingSeconds(0);

        if (!finalTranscript) {
          setErrorMsg(
            serverErr || 'Không nhận diện được lời nói. Bạn hãy nói gần micro hơn hoặc nhập văn bản.'
          );
          return;
        }

        onTranscriptReadyRef.current?.(finalTranscript, {
          autoSend: true,
          fromVoice: true,
        });
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setVoiceState('listening');
      recTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      stopWaveformAndTimer();
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setErrorMsg('Bạn chưa cấp quyền Micro cho trình duyệt. Bạn vẫn có thể nhập câu hỏi bằng văn bản.');
      } else {
        setErrorMsg('Không thể khởi động Microphone. Vui lòng kiểm tra thiết bị hoặc nhập văn bản.');
      }
      setVoiceState('ready');
    }
  }, [stopSpeaking, clearSilenceTimer, finishRecording, stopWaveformAndTimer]);

  startRecordingRef.current = startRecording;

  useEffect(() => {
    if (!enabled) {
      cancelRecording();
      stopSpeaking();
    }
  }, [enabled, cancelRecording, stopSpeaking]);

  useEffect(() => {
    return () => {
      cancelRecording();
      stopSpeaking();
    };
  }, [cancelRecording, stopSpeaking]);

  return {
    voiceState,
    statusMeta: VOICE_STATUS_META[voiceState] || VOICE_STATUS_META.ready,
    voices,
    selectedVoice,
    setSelectedVoice,
    playbackRate,
    setPlaybackRate: updatePlaybackRate,
    autoSpeak,
    setAutoSpeak,
    continuousMode,
    setContinuousMode,
    recordingSeconds,
    liveCaption,
    orbIntensity,
    speakingMessageKey,
    loadingAudioKey,
    previewingVoiceId,
    isPaused,
    isSpeaking: voiceState === 'speaking',
    isListening: voiceState === 'listening',
    isProcessing: voiceState === 'processing',
    errorMsg,
    clearError: () => setErrorMsg(''),
    waveLevels,
    startRecording,
    finishRecording,
    cancelRecording,
    stopSpeaking,
    togglePausePlayback,
    speakMessage,
    previewVoice,
    ensureAudioUnlocked,
  };
}
