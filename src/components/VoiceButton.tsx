import { Mic, MicOff, Square } from 'lucide-react';
import type { VoiceState } from '../hooks/useVoiceInput';

interface Props {
  state: VoiceState;
  onStart: () => void;
  onStop: () => void;
  disabled?: boolean;
}

export default function VoiceButton({ state, onStart, onStop, disabled }: Props) {
  const isRecording = state === 'recording';
  const isProcessing = state === 'processing';

  return (
    <div className="voice-btn-wrap">
      <button
        className={`voice-btn ${isRecording ? 'recording' : ''} ${isProcessing ? 'processing' : ''}`}
        onMouseDown={onStart}
        onMouseUp={onStop}
        onTouchStart={(e) => { e.preventDefault(); onStart(); }}
        onTouchEnd={(e) => { e.preventDefault(); onStop(); }}
        disabled={disabled || isProcessing}
        aria-label={isRecording ? '松开停止录音' : '按住说话'}
      >
        <div className="voice-ripple" />
        <div className="voice-ripple delay" />
        {isProcessing ? (
          <div className="voice-spinner" />
        ) : isRecording ? (
          <Square size={28} fill="white" color="white" />
        ) : (
          <Mic size={28} />
        )}
      </button>
      <span className="voice-hint">
        {isProcessing ? 'AI 分析中…' : isRecording ? '松开停止' : '按住说话'}
      </span>
    </div>
  );
}
