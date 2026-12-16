import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../api/client';

const VOICE_PREFS_KEY = 'techedu_voice_tutor_prefs_v2';

const DEFAULT_VOICES = [
  { id: 'vi-VN-HoaiMyNeural', label: 'Hoài My (Nữ)', gender: 'female' },
  { id: 'vi-VN-NamMinhNeural', label: 'Nam Minh (Nam)', gender: 'male' },
];

export const VOICE_STATUS_META = {
  ready: { label: 'Sẵn sàng', tone: 'ready', icon: 'fa-solid fa-circle-check' },
  listening: { label: 'Đang lắng nghe', tone: 'listening', icon: 'fa-solid fa-microphone-lines' },
  processing: { label: 'Đang nhận diện...', tone: 'processing', icon: 'fa-solid fa-spinner fa-spin' },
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
        autoSpeak: p.autoSpeak === true,
        continuousMode: p.continuousMode === true,
      };
    }
  } catch {
    /* ignore */
  }
  return { voice: 'vi-VN-HoaiMyNeural', rate: 1.0, autoSpeak: false, continuousMode: false };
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

function stripMarkdownForSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' Xem đoạn mã minh họa trên màn hình. ')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[#*_`~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatRecDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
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
  const [isPaused, setIsPaused] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [waveLevels, setWaveLevels] = useState([0.25, 0.4, 0.55, 0.4, 0.25, 0.45, 0.3]);

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const audioElRef = useRef(null);
  const audioCacheRef = useRef(new Map());
  const audioCtxRef = useRef(null);
  const analyserRafRef = useRef(null);
  const recTimerRef = useRef(null);
  const previewRecRef = useRef(null);

  const browserCaptionRef = useRef('');
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const continuousModeRef = useRef(continuousMode);
  continuousModeRef.current = continuousMode;
  const onTranscriptReadyRef = useRef(onTranscriptReady);
  onTranscriptReadyRef.current = onTranscriptReady;

  // Persist voice preferences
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

  // Fetch Vietnamese voices from backend once opened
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

  // Track online/offline state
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

  const stopWaveformAndTimer = useCallback(() => {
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
  }, []);

  const stopPreviewRecognition = useCallback((shouldAbort = true) => {
    if (previewRecRef.current) {
      try {
        if (shouldAbort) {
          previewRecRef.current.abort();
        } else {
          previewRecRef.current.stop();
        }
      } catch {
        /* ignore */
      }
      previewRecRef.current = null;
    }
  }, []);

  // Stop any playing AI speech (barge-in / interrupt / close)
  const stopSpeaking = useCallback(() => {
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        /* ignore */
      }
      audioElRef.current = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    setIsPaused(false);
    setSpeakingMessageKey(null);
    setVoiceState((prev) => (prev === 'speaking' ? 'ready' : prev));
  }, []);

  // Cancel active recording without sending
  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    stopPreviewRecognition();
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
    setLiveCaption('');
    setRecordingSeconds(0);
    setVoiceState((prev) => (prev === 'listening' ? 'ready' : prev));
  }, [stopPreviewRecognition, stopWaveformAndTimer]);

  // Stop recording and transcribe
  const finishRecording = useCallback(() => {
    cancelledRef.current = false;
    // Use stop() instead of abort() so Web Speech flushes the final Vietnamese transcript!
    stopPreviewRecognition(false);
    stopWaveformAndTimer();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      // Small 180ms grace delay so SpeechRecognition onresult can deliver final words
      setTimeout(() => {
        try {
          if (rec.state !== 'inactive') rec.stop();
        } catch {
          /* ignore */
        }
      }, 180);
    }
  }, [stopPreviewRecognition, stopWaveformAndTimer]);

  // Fallback browser TTS
  const speakWithBrowserTts = useCallback((text, messageKey) => {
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
      utter.onend = () => {
        setIsPaused(false);
        setSpeakingMessageKey(null);
        setVoiceState('ready');
      };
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
  }, []);

  const playAudioPayload = useCallback(
    (audioBase64, mimeType, fallbackText, messageKey) => {
      stopSpeaking();
      if (!audioBase64) {
        if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
        return;
      }
      try {
        const audio = new Audio(`data:${mimeType || 'audio/mpeg'};base64,${audioBase64}`);
        audio.playbackRate = playbackRateRef.current;
        audioElRef.current = audio;

        audio.onplay = () => {
          setIsPaused(false);
          setSpeakingMessageKey(messageKey ?? 'active');
          setVoiceState('speaking');
        };
        audio.onpause = () => {
          if (!audio.ended && audio.currentTime > 0) setIsPaused(true);
        };
        audio.onended = () => {
          setIsPaused(false);
          setSpeakingMessageKey(null);
          setVoiceState('ready');
          audioElRef.current = null;
        };
        audio.onerror = () => {
          audioElRef.current = null;
          if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
          else {
            setSpeakingMessageKey(null);
            setVoiceState('ready');
          }
        };

        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
            else {
              setSpeakingMessageKey(null);
              setVoiceState('ready');
            }
          });
        }
      } catch {
        if (fallbackText) speakWithBrowserTts(fallbackText, messageKey);
        else {
          setSpeakingMessageKey(null);
          setVoiceState('ready');
        }
      }
    },
    [stopSpeaking, speakWithBrowserTts]
  );

  // Speak any specific message text (with in-memory cache by voice+rate+key)
  const speakMessage = useCallback(
    async (text, messageKey) => {
      if (!text) return;
      // Pause microphone while AI speaks to prevent echo
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecording();
      }
      stopSpeaking();
      setErrorMsg('');

      const cacheKey = `${messageKey || text.slice(0, 48)}::${selectedVoice}::${playbackRate}`;
      const cached = audioCacheRef.current.get(cacheKey);
      if (cached?.audioBase64) {
        playAudioPayload(cached.audioBase64, cached.mimeType, text, messageKey);
        return;
      }

      setSpeakingMessageKey(messageKey ?? 'active');
      try {
        const res = await api.post('/api/ai/voice/tts', {
          text,
          voice: selectedVoice,
          rate: playbackRate,
        });
        if (res.data?.success && res.data?.audioBase64) {
          const entry = { audioBase64: res.data.audioBase64, mimeType: res.data.mimeType || 'audio/mpeg' };
          audioCacheRef.current.set(cacheKey, entry);
          if (audioCacheRef.current.size > 15) {
            const firstKey = audioCacheRef.current.keys().next().value;
            audioCacheRef.current.delete(firstKey);
          }
          playAudioPayload(entry.audioBase64, entry.mimeType, text, messageKey);
          return;
        }
      } catch {
        /* fallback to browser TTS */
      }
      speakWithBrowserTts(text, messageKey);
    },
    [selectedVoice, playbackRate, cancelRecording, stopSpeaking, playAudioPayload, speakWithBrowserTts]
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

  // Start recording via MediaRecorder + hardware echo cancellation
  const startRecording = useCallback(async () => {
    if (!navigator.onLine) {
      setVoiceState('disconnected');
      setErrorMsg('Mất kết nối mạng. Vui lòng kiểm tra Internet.');
      return;
    }

    // Echo prevention & barge-in: immediately interrupt AI speech before opening mic
    stopSpeaking();
    setErrorMsg('');
    setLiveCaption('');
    setRecordingSeconds(0);
    cancelledRef.current = false;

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

      // Live audio waveform
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          const freqData = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(freqData);
            const bars = [2, 4, 6, 8, 10, 12, 14].map((idx) =>
              Math.max(0.18, Math.min(1, (freqData[idx] || 0) / 160))
            );
            setWaveLevels(bars);
            analyserRafRef.current = requestAnimationFrame(tick);
          };
          analyserRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        /* waveform optional */
      }

      // Live Vietnamese STT via Web Speech API (fast & accurate on Chrome/Edge)
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      browserCaptionRef.current = '';
      if (SpeechRecognition) {
        try {
          const previewRec = new SpeechRecognition();
          previewRec.lang = 'vi-VN';
          previewRec.continuous = true;
          previewRec.interimResults = true;
          previewRec.onresult = (event) => {
            let txt = '';
            for (let i = 0; i < event.results.length; i += 1) {
              txt += event.results[i][0]?.transcript || '';
            }
            const clean = txt.trim();
            if (clean) {
              browserCaptionRef.current = clean;
              setLiveCaption(clean);
            }
          };
          previewRec.onerror = () => {};
          previewRec.start();
          previewRecRef.current = previewRec;
        } catch {
          /* ignore */
        }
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
        stopPreviewRecognition(true);
        stopWaveformAndTimer();
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        if (cancelledRef.current) {
          chunksRef.current = [];
          browserCaptionRef.current = '';
          setVoiceState('ready');
          return;
        }

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        const capturedBrowserText = browserCaptionRef.current.trim();
        browserCaptionRef.current = '';

        // Fast path: if browser Web Speech already captured clear Vietnamese transcript, deliver immediately!
        if (capturedBrowserText) {
          setVoiceState('ready');
          setLiveCaption('');
          setRecordingSeconds(0);
          onTranscriptReadyRef.current?.(capturedBrowserText, {
            autoSend: continuousModeRef.current,
          });
          return;
        }

        if (blob.size < 400) {
          setErrorMsg('Đoạn ghi âm quá ngắn. Hãy nói rõ hơn một chút hoặc nhập bằng văn bản.');
          setVoiceState('ready');
          return;
        }

        // Fallback to server-side STT (/api/ai/voice/stt) for browsers without Web Speech (Safari/Firefox)
        setVoiceState('processing');
        let finalTranscript = '';
        let serverErr = '';
        try {
          const base64 = await blobToBase64(blob);
          const res = await api.post('/api/ai/voice/stt', {
            audioBase64: base64,
            mimeType: recorder.mimeType || 'audio/webm',
            language: 'vi-VN',
          });
          if (res.data?.success && (res.data?.transcript || '').trim()) {
            finalTranscript = res.data.transcript.trim();
          } else if (res.data?.error) {
            serverErr = res.data.error;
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
            serverErr || 'Không nhận diện được lời nói. Bạn hãy thử nói lại gần micro hơn hoặc nhập bằng văn bản.'
          );
          return;
        }

        onTranscriptReadyRef.current?.(finalTranscript, {
          autoSend: continuousModeRef.current,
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
  }, [stopSpeaking, stopPreviewRecognition, stopWaveformAndTimer]);

  // Stop mic and speech automatically when Clippy closes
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
    speakingMessageKey,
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
  };
}
