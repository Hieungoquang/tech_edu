import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { mobileApi } from '@/services/api';

export type VoiceTutorState = 'ready' | 'listening' | 'processing' | 'speaking' | 'disconnected';

export interface VoiceOption {
  id: string;
  label: string;
  gender: string;
}

export interface VoiceSourceItem {
  title?: string;
  sourceTitle?: string;
  pageNumber?: number;
  snippet?: string;
}

const DEFAULT_VOICES: VoiceOption[] = [
  { id: 'vi-VN-HoaiMyNeural', label: 'Hoài My · Nữ chuẩn', gender: 'female' },
  { id: 'vi-VN-HoaiMyNeural:warm', label: 'Hoài My · Nữ trầm ấm', gender: 'female' },
  { id: 'vi-VN-HoaiMyNeural:bright', label: 'Hoài My · Nữ tươi sáng', gender: 'female' },
  { id: 'vi-VN-NamMinhNeural', label: 'Nam Minh · Nam chuẩn', gender: 'male' },
  { id: 'vi-VN-NamMinhNeural:deep', label: 'Nam Minh · Nam trầm ấm', gender: 'male' },
  { id: 'gtts-vi', label: 'Google Tiếng Việt · Nữ', gender: 'female' },
];

const PREVIEW_SAMPLE_TEXT =
  'Xin chào, mình là Clippy, trợ giảng AI của TechEdu. Rất vui được đồng hành học tập cùng bạn!';

export function formatRecSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

async function uriToBase64(uri: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
    reader.readAsDataURL(blob);
  });
}

export function useMobileVoiceTutor({
  onTranscriptReady,
}: {
  onTranscriptReady: (transcript: string, opts: { autoSend: boolean }) => void;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);

  const [voiceState, setVoiceState] = useState<VoiceTutorState>('ready');
  const [voices, setVoices] = useState<VoiceOption[]>(DEFAULT_VOICES);
  const [selectedVoice, setSelectedVoice] = useState<string>('vi-VN-HoaiMyNeural');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(false);
  const [continuousMode, setContinuousMode] = useState<boolean>(false);

  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const isPlayingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const continuousModeRef = useRef(continuousMode);
  continuousModeRef.current = continuousMode;
  const onTranscriptReadyRef = useRef(onTranscriptReady);
  onTranscriptReadyRef.current = onTranscriptReady;

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (playerStatus.playing) {
      isPlayingRef.current = true;
      setVoiceState('speaking');
    } else if (isPlayingRef.current && playerStatus.didJustFinish) {
      isPlayingRef.current = false;
      setSpeakingMessageId(null);
      setVoiceState('ready');
    }
  }, [playerStatus.playing, playerStatus.didJustFinish]);

  useEffect(() => {
    let active = true;
    mobileApi
      .getVoiceCapabilities()
      .then((res) => {
        if (active && Array.isArray(res?.voices) && res.voices.length > 0) {
          setVoices(res.voices);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      stopTimer();
    };
  }, [stopTimer]);

  const stopSpeaking = useCallback(() => {
    try {
      player.pause();
      player.seekTo(0);
    } catch {
      /* ignore */
    }
    isPlayingRef.current = false;
    setSpeakingMessageId(null);
    setVoiceState((prev) => (prev === 'speaking' ? 'ready' : prev));
  }, [player]);

  const togglePausePlayback = useCallback(() => {
    try {
      if (playerStatus.playing) {
        player.pause();
      } else {
        player.play();
      }
    } catch {
      /* ignore */
    }
  }, [player, playerStatus.playing]);

  const speakMessage = useCallback(
    async (text: string, messageId: string) => {
      if (!text) return;
      stopSpeaking();
      setErrorMsg('');
      setSpeakingMessageId(messageId);
      try {
        const res = await mobileApi.synthesizeAiVoice({
          text,
          voice: selectedVoice,
          rate: playbackRate,
        });
        if (res?.success && res.audioBase64) {
          await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
          const dataUri = `data:${res.mimeType || 'audio/mpeg'};base64,${res.audioBase64}`;
          player.replace(dataUri);
          try {
            player.setPlaybackRate(playbackRate);
          } catch {
            /* ignore */
          }
          player.play();
          isPlayingRef.current = true;
          setVoiceState('speaking');
          return;
        }
        setSpeakingMessageId(null);
        setErrorMsg(res?.error || 'Không thể phát giọng nói lúc này.');
      } catch {
        setSpeakingMessageId(null);
        setErrorMsg('Không thể phát giọng nói lúc này. Bạn có thể đọc câu trả lời dạng văn bản.');
      }
    },
    [selectedVoice, playbackRate, stopSpeaking, player]
  );

  const previewVoice = useCallback(
    async (voiceId: string) => {
      const previewKey = `preview:${voiceId}`;
      if (speakingMessageId === previewKey) {
        stopSpeaking();
        return;
      }
      stopSpeaking();
      setErrorMsg('');
      setSpeakingMessageId(previewKey);
      try {
        const res = await mobileApi.synthesizeAiVoice({
          text: PREVIEW_SAMPLE_TEXT,
          voice: voiceId,
          rate: playbackRate,
        });
        if (res?.success && res.audioBase64) {
          await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
          const dataUri = `data:${res.mimeType || 'audio/mpeg'};base64,${res.audioBase64}`;
          player.replace(dataUri);
          try {
            player.setPlaybackRate(playbackRate);
          } catch {
            /* ignore */
          }
          player.play();
          isPlayingRef.current = true;
          setVoiceState('speaking');
          return;
        }
        setSpeakingMessageId(null);
      } catch {
        setSpeakingMessageId(null);
      }
    },
    [speakingMessageId, playbackRate, stopSpeaking, player]
  );

  const updatePlaybackRate = useCallback(
    (nextRate: number) => {
      setPlaybackRate(nextRate);
      try {
        player.setPlaybackRate(nextRate);
      } catch {
        /* ignore */
      }
    },
    [player]
  );

  const startRecording = useCallback(async () => {
    stopSpeaking();
    setErrorMsg('');
    setRecordingSeconds(0);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Bạn chưa cấp quyền Micro. Bạn vẫn có thể nhập câu hỏi bằng văn bản.');
        setVoiceState('ready');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();
      setVoiceState('listening');
      stopTimer();
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('Không thể mở Microphone trên thiết bị.');
      setVoiceState('ready');
    }
  }, [recorder, stopSpeaking, stopTimer]);

  const cancelRecording = useCallback(async () => {
    stopTimer();
    try {
      if (recorderState.isRecording) {
        await recorder.stop();
      }
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      /* ignore */
    }
    setRecordingSeconds(0);
    setVoiceState('ready');
  }, [recorder, recorderState.isRecording, stopTimer]);

  const finishRecording = useCallback(async () => {
    stopTimer();
    try {
      await recorder.stop();
      const uri = recorder.uri;
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      setRecordingSeconds(0);

      if (!uri) {
        setErrorMsg('Không thu được âm thanh. Vui lòng thử lại.');
        setVoiceState('ready');
        return;
      }

      setVoiceState('processing');
      const base64 = await uriToBase64(uri);
      const mimeType = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';

      const res = await mobileApi.transcribeAiVoice({
        audioBase64: base64,
        mimeType,
        language: 'vi-VN',
      });

      setVoiceState('ready');
      const transcript = (res?.transcript || '').trim();
      if (!res?.success || !transcript) {
        setErrorMsg(res?.error || 'Không nghe rõ giọng nói. Bạn hãy nói lại hoặc nhập văn bản.');
        return;
      }

      onTranscriptReadyRef.current(transcript, { autoSend: continuousModeRef.current });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('network') || msg.toLowerCase().includes('timeout')) {
        setVoiceState('disconnected');
        setErrorMsg('Mất kết nối tới máy chủ AI.');
      } else {
        setVoiceState('ready');
        setErrorMsg('Không thể nhận diện giọng nói lúc này.');
      }
    }
  }, [recorder, stopTimer]);

  return {
    voiceState,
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
    speakingMessageId,
    errorMsg,
    clearError: () => setErrorMsg(''),
    isPlaying: playerStatus.playing,
    isListening: voiceState === 'listening' || recorderState.isRecording,
    isProcessing: voiceState === 'processing',
    isSpeaking: voiceState === 'speaking',
    startRecording,
    cancelRecording,
    finishRecording,
    stopSpeaking,
    togglePausePlayback,
    speakMessage,
    previewVoice,
  };
}
