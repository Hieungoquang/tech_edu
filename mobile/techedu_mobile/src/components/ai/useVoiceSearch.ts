import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

interface UseVoiceSearchOptions {
  currentInput: string;
  inputRef: React.RefObject<any>;
  onTranscriptUpdate: (text: string) => void;
  onFinalSubmit: (text: string) => void;
}

export function useVoiceSearch({
  currentInput,
  inputRef,
  onTranscriptUpdate,
  onFinalSubmit,
}: UseVoiceSearchOptions) {
  const [listening, setListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const baseTextRef = useRef('');
  const finalTextRef = useRef('');
  const submittedRef = useRef(false);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const toggleVoiceSearch = useCallback(() => {
    setVoiceError(null);
    setVoiceHint(null);

    if (listening) {
      stopListening();
      return;
    }

    if (Platform.OS === 'web') {
      const win = typeof window !== 'undefined' ? (window as any) : null;
      const SpeechRecognition = win?.SpeechRecognition || win?.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setVoiceError('Trình duyệt chưa hỗ trợ nhận diện giọng nói (hãy dùng Chrome hoặc Edge).');
        return;
      }

      try {
        const rec = new SpeechRecognition();
        rec.lang = 'vi-VN';
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.continuous = false;

        baseTextRef.current = currentInput.trim();
        finalTextRef.current = '';
        submittedRef.current = false;

        rec.onstart = () => {
          setListening(true);
          setVoiceError(null);
        };

        rec.onresult = (event: any) => {
          let transcript = '';
          for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0]?.transcript || '';
          }
          const combined = [baseTextRef.current, transcript.trim()].filter(Boolean).join(' ');
          finalTextRef.current = combined;
          onTranscriptUpdate(combined);
        };

        rec.onerror = (event: any) => {
          const err = event?.error || '';
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            setVoiceError('Bạn chưa cấp quyền Micro cho trình duyệt.');
          } else if (err === 'no-speech') {
            setVoiceError('Không nghe thấy giọng nói. Bạn thử nói gần micro hơn nhé.');
          } else if (err !== 'aborted') {
            setVoiceError('Không thể nhận diện giọng nói lúc này.');
          }
          setListening(false);
        };

        rec.onend = () => {
          recognitionRef.current = null;
          setListening(false);
          const toSend = finalTextRef.current.trim();
          if (toSend && !submittedRef.current) {
            submittedRef.current = true;
            finalTextRef.current = '';
            onFinalSubmit(toSend);
          }
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        setListening(false);
        setVoiceError('Không thể khởi động micro. Vui lòng thử lại.');
      }
      return;
    }

    // Native iOS / Android: focus input so user can tap the built-in keyboard Dictation microphone
    inputRef.current?.focus();
    setVoiceHint('Hãy nhấn biểu tượng Micro trên bàn phím iOS/Android để đọc câu hỏi bằng giọng nói.');
  }, [listening, currentInput, inputRef, onTranscriptUpdate, onFinalSubmit, stopListening]);

  return {
    listening,
    voiceHint,
    voiceError,
    clearVoiceMessages: () => {
      setVoiceHint(null);
      setVoiceError(null);
    },
    toggleVoiceSearch,
    stopListening,
  };
}
