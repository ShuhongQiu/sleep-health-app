import { useState } from 'react';
import { Activity, Smile, Utensils, Tag, Sparkles, ChevronDown, ChevronUp, Edit3 } from 'lucide-react';
import type { AIExtractedLog } from '../ai/types';

interface Props {
  result: AIExtractedLog;
  onChange: (updated: AIExtractedLog) => void;
}

const INTENSITY_LABEL = { low: '低强度', medium: '中强度', high: '高强度' };
const MOOD_EMOJI = ['', '😞', '😕', '😐', '🙂', '😄'];
const MOOD_LABEL = ['', '很差', '较差', '一般', '较好', '很好'];

export default function AIResultCard({ result, onChange }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (k: string) => setExpanded((e) => ({ ...e, [k]: !e[k] }));

  const updateMoodScore = (s: 1|2|3|4|5) => onChange({ ...result, mood: result.mood ? { ...result.mood, score: s } : { score: s, emotions: [], summary: '' } });
  const updateExerciseDuration = (v: string) => onChange({ ...result, exercise: result.exercise ? { ...result.exercise, duration: +v || undefined } : undefined });
  const updateExerciseIntensity = (v: string) => onChange({ ...result, exercise: result.exercise ? { ...result.exercise, intensity: v as any } : undefined });

  return (
    <div className="ai-result">
      {/* AI Summary */}
      <div className="ai-summary">
        <Sparkles size={15} className="sparkle-icon" />
        <p>{result.summary}</p>
      </div>

      {/* Tags */}
      {result.tags.length > 0 && (
        <div className="ai-tags">
          {result.tags.map((t) => (
            <span key={t} className="ai-tag">#{t}</span>
          ))}
        </div>
      )}

      {/* Mood */}
      {result.mood && (
        <div className="ai-section">
          <button className="ai-section-header" onClick={() => toggle('mood')}>
            <Smile size={16} color="#fbbf24" />
            <span>情绪</span>
            <span className="ai-section-value">{MOOD_EMOJI[result.mood.score]} {result.mood.summary}</span>
            {expanded.mood ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {expanded.mood && (
            <div className="ai-section-body">
              <div className="form-field">
                <label>心情评分</label>
                <div className="mood-picker compact">
                  {([1,2,3,4,5] as const).map((s) => (
                    <button key={s} className={`mood-btn ${result.mood!.score === s ? 'active' : ''}`} onClick={() => updateMoodScore(s)}>
                      <span style={{ fontSize: '1.2rem' }}>{MOOD_EMOJI[s]}</span>
                      <span>{MOOD_LABEL[s]}</span>
                    </button>
                  ))}
                </div>
              </div>
              {result.mood.emotions.length > 0 && (
                <div className="ai-emotions">
                  {result.mood.emotions.map((e) => <span key={e} className="emotion-tag">{e}</span>)}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Exercise */}
      {result.exercise && (
        <div className="ai-section">
          <button className="ai-section-header" onClick={() => toggle('exercise')}>
            <Activity size={16} color="#34d399" />
            <span>运动</span>
            <span className="ai-section-value">
              {result.exercise.type}{result.exercise.duration ? ` · ${result.exercise.duration}分钟` : ''}
            </span>
            {expanded.exercise ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {expanded.exercise && (
            <div className="ai-section-body">
              <div className="form-grid">
                <div className="form-field">
                  <label>时长（分钟）</label>
                  <input type="number" min={1} value={result.exercise.duration ?? ''} onChange={(e) => updateExerciseDuration(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>强度</label>
                  <select value={result.exercise.intensity} onChange={(e) => updateExerciseIntensity(e.target.value)}>
                    <option value="low">低强度</option>
                    <option value="medium">中强度</option>
                    <option value="high">高强度</option>
                  </select>
                </div>
              </div>
              <p className="ai-original-text">原文：{result.exercise.detail}</p>
            </div>
          )}
        </div>
      )}

      {/* Diet */}
      {result.diet && (
        <div className="ai-section">
          <button className="ai-section-header" onClick={() => toggle('diet')}>
            <Utensils size={16} color="#818cf8" />
            <span>饮食</span>
            <span className="ai-section-value">
              {result.diet.meals.slice(0, 2).join('、')}{result.diet.caffeine ? ' · ☕' : ''}{result.diet.alcohol ? ' · 🍷' : ''}
            </span>
            {expanded.diet ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {expanded.diet && (
            <div className="ai-section-body">
              <div className="ai-diet-meals">
                {result.diet.meals.map((m) => <span key={m} className="meal-tag">{m}</span>)}
              </div>
              <div className="check-group" style={{ marginTop: '0.5rem' }}>
                <label className="check-label">
                  <input type="checkbox" checked={result.diet.caffeine}
                    onChange={(e) => onChange({ ...result, diet: { ...result.diet!, caffeine: e.target.checked } })} />
                  含咖啡因
                </label>
                <label className="check-label">
                  <input type="checkbox" checked={result.diet.alcohol}
                    onChange={(e) => onChange({ ...result, diet: { ...result.diet!, alcohol: e.target.checked } })} />
                  饮酒
                </label>
              </div>
              <p className="ai-original-text">原文：{result.diet.detail}</p>
            </div>
          )}
        </div>
      )}

      {/* Health Events */}
      {(result.healthEvents ?? []).length > 0 && (
        <div className="ai-section">
          <div className="ai-section-header no-toggle">
            <Tag size={16} color="#f97316" />
            <span>健康事件</span>
            <span className="ai-section-value">{result.healthEvents!.join('、')}</span>
          </div>
        </div>
      )}

      {/* Sleep note */}
      {result.sleepNote && (
        <div className="ai-sleep-note">
          <Edit3 size={13} />
          <span>睡眠备注：{result.sleepNote}</span>
        </div>
      )}

      {/* Confidence */}
      <div className="ai-confidence">
        <div className="conf-bar">
          <div className="conf-fill" style={{ width: `${Math.round(result.confidence * 100)}%` }} />
        </div>
        <span>AI 置信度 {Math.round(result.confidence * 100)}%</span>
      </div>
    </div>
  );
}
