import { useState, useRef, useCallback, useEffect } from 'react';

export type VoiceState = 'idle' | 'recording' | 'processing' | 'error';

interface UseVoiceInputResult {
  state: VoiceState;
  transcript: string;         // 实时识别文字
  finalTranscript: string;    // 最终确认文字
  isSupported: boolean;
  startRecording: () => void;
  stopRecording: () => void;
  reset: () => void;
  error: string;
}

export function useVoiceInput(lang = 'zh-CN'): UseVoiceInputResult {
  const [state, setState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState('');
  const recogRef = useRef<SpeechRecognition | null>(null);
  const finalRef = useRef('');

  const isSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const startRecording = useCallback(() => {
    if (!isSupported) {
      setError('您的浏览器不支持语音识别，请使用 Chrome 或 Edge');
      setState('error');
      return;
    }

    finalRef.current = '';
    setTranscript('');
    setFinalTranscript('');
    setError('');

    const SpeechRecognition =
      (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    const recog: SpeechRecognition = new SpeechRecognition();
    recog.lang = lang;
    recog.continuous = true;
    recog.interimResults = true;
    recog.maxAlternatives = 1;

    recog.onstart = () => setState('recording');

    recog.onresult = (e: SpeechRecognitionEvent) => {
      let interim = '';
      let final = finalRef.current;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          final += t;
          finalRef.current = final;
        } else {
          interim += t;
        }
      }
      setTranscript(final + interim);
      setFinalTranscript(final);
    };

    recog.onerror = (e: SpeechRecognitionErrorEvent) => {
      const msg: Record<string, string> = {
        'no-speech': '没有检测到声音，请重试',
        'not-allowed': '麦克风权限被拒绝，请在浏览器设置中允许',
        'network': '网络错误，请检查连接',
        'audio-capture': '无法访问麦克风',
      };
      setError(msg[e.error] ?? `语音识别错误: ${e.error}`);
      setState('error');
    };

    recog.onend = () => {
      // If we stopped normally (not error), keep processing state
      if (state !== 'error') setState('idle');
    };

    recogRef.current = recog;
    recog.start();
  }, [isSupported, lang, state]);

  const stopRecording = useCallback(() => {
    recogRef.current?.stop();
    recogRef.current = null;
    setState('processing');
  }, []);

  const reset = useCallback(() => {
    recogRef.current?.stop();
    recogRef.current = null;
    setTranscript('');
    setFinalTranscript('');
    finalRef.current = '';
    setError('');
    setState('idle');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => { recogRef.current?.stop(); };
  }, []);

  return { state, transcript, finalTranscript, isSupported, startRecording, stopRecording, reset, error };
}
