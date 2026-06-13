import { useState, useRef } from 'react';
import { Sparkles, Mic, Keyboard, Trash2, BookOpen, CheckCircle, AlertCircle, Settings, RotateCcw } from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { extractDailyLog, isAIConfigured } from '../ai/claude';
import VoiceButton from '../components/VoiceButton';
import AIResultCard from '../components/AIResultCard';
import { getDailyLogs, saveDailyLog, deleteDailyLog } from '../utils/storage';
import { generateId, today, formatDate, moodLabel } from '../utils/helpers';
import type { DailyLog } from '../types';
import type { AIExtractedLog } from '../ai/types';
import type { Page } from '../types';

type InputMode = 'voice' | 'text';
type Stage = 'input' | 'reviewing' | 'done';

interface Props { onNavigate?: (p: Page) => void }

export default function DailyPage({ onNavigate }: Props) {
  const [logs, setLogs] = useState(getDailyLogs);
  const [inputMode, setInputMode] = useState<InputMode>('voice');
  const [stage, setStage] = useState<Stage>('input');
  const [textInput, setTextInput] = useState('');
  const [aiResult, setAiResult] = useState<AIExtractedLog | null>(null);
  const [aiError, setAiError] = useState('');
  const [streamPreview, setStreamPreview] = useState('');
  const [selectedDate, setSelectedDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const voice = useVoiceInput();
  const aiConfigured = isAIConfigured();

  const refresh = () => setLogs(getDailyLogs());

  // ── Step 1: After getting text, call AI ──────────────────────────

  const handleAnalyze = async (text: string) => {
    if (!text.trim()) return;
    setBusy(true);
    setAiError('');
    setStreamPreview('');
    setStage('reviewing');

    try {
      const result = await extractDailyLog(text, selectedDate, (partial) => {
        setStreamPreview(partial);
      });
      setAiResult(result);
      setStreamPreview('');
    } catch (e: any) {
      setAiError(e.message);
      setStage('input');
    } finally {
      setBusy(false);
    }
  };

  const handleVoiceStop = () => {
    voice.stopRecording();
    // Wait for final transcript
    setTimeout(() => {
      const text = voice.finalTranscript || voice.transcript;
      if (text.trim()) handleAnalyze(text);
      else { voice.reset(); setStage('input'); }
    }, 500);
  };

  const handleTextSubmit = () => handleAnalyze(textInput);

  // ── Step 2: Save confirmed AI result ────────────────────────────

  const handleSave = () => {
    if (!aiResult) return;
    const log: DailyLog = {
      id: generateId(),
      date: selectedDate,
      exercise: aiResult.exercise
        ? { type: aiResult.exercise.type, duration: aiResult.exercise.duration ?? 30, intensity: aiResult.exercise.intensity, calories: undefined }
        : null,
      mood: aiResult.mood
        ? { score: aiResult.mood.score, tags: aiResult.mood.emotions, notes: aiResult.mood.summary }
        : null,
      diet: aiResult.diet
        ? { breakfast: true, lunch: true, dinner: true, caffeine: aiResult.diet.caffeine, alcohol: aiResult.diet.alcohol, waterIntake: aiResult.diet.water ?? 0, notes: aiResult.diet.meals.join('、') }
        : null,
      notes: `[AI] ${aiResult.summary}${aiResult.sleepNote ? '\n睡眠备注：' + aiResult.sleepNote : ''}${(aiResult.healthEvents ?? []).length ? '\n健康事件：' + aiResult.healthEvents!.join('、') : ''}`,
      createdAt: new Date().toISOString(),
    };
    saveDailyLog(log);
    refresh();
    setStage('done');
  };

  const handleReset = () => {
    voice.reset();
    setAiResult(null);
    setAiError('');
    setStreamPreview('');
    setTextInput('');
    setStage('input');
  };

  const handleDeleteLog = (id: string) => {
    if (confirm('确认删除？')) { deleteDailyLog(id); refresh(); }
  };

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">每日日志</h1>
        <div className="daily-date-pick">
          <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
        </div>
      </div>

      {/* ── AI Input Card ── */}
      <div className={`ai-input-card ${stage === 'reviewing' ? 'reviewing' : ''}`}>

        {/* Not configured warning */}
        {!aiConfigured && stage === 'input' && (
          <div className="ai-unconfigured">
            <Sparkles size={20} color="#818cf8" />
            <div>
              <strong>配置 AI 解析</strong>
              <p>在设置中填写 Anthropic API Key，即可用语音或文字智能记录日志</p>
            </div>
            <button className="btn-secondary sm" onClick={() => onNavigate?.('settings')}>
              <Settings size={14} />去设置
            </button>
          </div>
        )}

        {/* Stage: input */}
        {stage === 'input' && (
          <>
            {/* Mode toggle */}
            <div className="input-mode-toggle">
              <button className={`mode-btn ${inputMode === 'voice' ? 'active' : ''}`} onClick={() => setInputMode('voice')}>
                <Mic size={15} />语音
              </button>
              <button className={`mode-btn ${inputMode === 'text' ? 'active' : ''}`} onClick={() => { setInputMode('text'); setTimeout(() => textareaRef.current?.focus(), 50); }}>
                <Keyboard size={15} />文字
              </button>
            </div>

            {inputMode === 'voice' ? (
              <div className="voice-input-area">
                <VoiceButton
                  state={voice.state}
                  onStart={voice.startRecording}
                  onStop={handleVoiceStop}
                  disabled={!aiConfigured}
                />
                {voice.transcript && (
                  <div className="voice-transcript">
                    <p>{voice.transcript}</p>
                  </div>
                )}
                {voice.error && (
                  <div className="alert alert-warn" style={{ marginTop: '0.75rem' }}>{voice.error}</div>
                )}
                {!voice.isSupported && (
                  <p className="voice-unsupported">此浏览器不支持语音识别，请使用文字输入或切换至 Chrome</p>
                )}
                <p className="voice-prompt">
                  说说今天发生了什么吧 —<br />
                  <em>情绪、运动、饮食、烦心事、开心的事…</em>
                </p>
              </div>
            ) : (
              <div className="text-input-area">
                <textarea
                  ref={textareaRef}
                  className="ai-textarea"
                  rows={5}
                  placeholder="今天发生了什么？随手写下来，AI 会自动帮你整理分类…&#10;&#10;例如：今天早上跑了5公里，心情还不错，中午吃了沙拉，但下午开会有点烦躁，喝了两杯咖啡…"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleTextSubmit(); }}
                  disabled={!aiConfigured}
                />
                <div className="text-input-footer">
                  <span className="ai-shortcut">⌘+Enter 发送</span>
                  <button className="btn-primary" onClick={handleTextSubmit} disabled={!textInput.trim() || !aiConfigured || busy}>
                    <Sparkles size={15} />AI 解析
                  </button>
                </div>
              </div>
            )}

            {aiError && <div className="alert alert-warn" style={{ marginTop: '0.75rem' }}><AlertCircle size={15} />{aiError}</div>}
          </>
        )}

        {/* Stage: reviewing (AI processing / showing result) */}
        {stage === 'reviewing' && (
          <>
            {/* Original text */}
            <div className="review-source">
              <span className="review-label">原始记录</span>
              <p className="review-text">{aiResult?.rawText || voice.transcript || textInput}</p>
            </div>

            {/* Streaming preview */}
            {streamPreview && !aiResult && (
              <div className="stream-preview">
                <div className="stream-indicator">
                  <span className="stream-dot" /><span className="stream-dot" /><span className="stream-dot" />
                </div>
                <p className="stream-text">{streamPreview}</p>
              </div>
            )}

            {/* AI Result */}
            {aiResult && (
              <>
                <AIResultCard result={aiResult} onChange={setAiResult} />
                <div className="review-actions">
                  <button className="btn-secondary" onClick={handleReset}><RotateCcw size={15} />重新记录</button>
                  <button className="btn-primary" onClick={handleSave}><CheckCircle size={15} />确认保存</button>
                </div>
              </>
            )}
          </>
        )}

        {/* Stage: done */}
        {stage === 'done' && (
          <div className="done-state">
            <CheckCircle size={40} color="#22c55e" />
            <p>已保存到 {formatDate(selectedDate)}</p>
            <button className="btn-primary" onClick={handleReset}><Mic size={15} />继续记录</button>
          </div>
        )}
      </div>

      {/* ── History ── */}
      {logs.length > 0 && (
        <div className="log-history">
          <h2 className="history-title">历史记录</h2>
          {logs.map((log) => <LogCard key={log.id} log={log} onDelete={handleDeleteLog} />)}
        </div>
      )}

      {logs.length === 0 && stage === 'input' && (
        <div className="empty-state" style={{ marginTop: '1rem' }}>
          <BookOpen size={36} color="#34d399" />
          <p>还没有日志，按住麦克风开始第一条记录</p>
        </div>
      )}
    </div>
  );
}

// ── Log History Card ──────────────────────────────────────────────

function LogCard({ log, onDelete }: { log: DailyLog; onDelete: (id: string) => void }) {
  return (
    <div className="log-card">
      <div className="log-card-header">
        <span className="log-date">{formatDate(log.date)}</span>
        <button className="icon-btn danger" onClick={() => onDelete(log.id)}><Trash2 size={14} /></button>
      </div>
      {log.notes && <p className="log-notes">{log.notes.replace(/^\[AI\]\s*/, '')}</p>}
      <div className="log-chips">
        {log.mood && (
          <span className="chip chip-yellow">{moodLabel(log.mood.score)} {log.mood.tags.slice(0,2).join(' ')}</span>
        )}
        {log.exercise && (
          <span className="chip chip-green">🏃 {log.exercise.type} {log.exercise.duration}分钟</span>
        )}
        {log.diet && (
          <span className="chip chip-blue">🍽️ {log.diet.notes?.slice(0, 20)}{log.diet.caffeine ? ' ☕' : ''}</span>
        )}
      </div>
    </div>
  );
}
