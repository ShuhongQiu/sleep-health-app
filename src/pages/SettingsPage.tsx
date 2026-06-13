import { useState, useEffect } from 'react';
import { Bell, Moon, Sun, Download, Trash2, Sparkles, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { getReminderSettings, saveReminderSettings, getSleepRecords, getHealthMetrics, getDailyLogs } from '../utils/storage';
import { getAIConfig, saveAIConfig } from '../ai/claude';
import type { ReminderSettings } from '../types';
import type { AIConfig } from '../ai/types';

const DAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

export default function SettingsPage() {
  const [settings, setSettings] = useState<ReminderSettings>(getReminderSettings);
  const [aiConfig, setAIConfig] = useState<AIConfig>(getAIConfig);
  const [showKey, setShowKey] = useState(false);
  const [aiSaved, setAISaved] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notifSupport, setNotifSupport] = useState(false);
  const [notifGranted, setNotifGranted] = useState(false);

  useEffect(() => {
    const supported = 'Notification' in window;
    setNotifSupport(supported);
    if (supported) setNotifGranted(Notification.permission === 'granted');
  }, []);

  const requestNotif = async () => {
    const perm = await Notification.requestPermission();
    setNotifGranted(perm === 'granted');
  };

  const handleSave = () => {
    saveReminderSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    scheduleReminders(settings);
  };

  const scheduleReminders = (s: ReminderSettings) => {
    if (!notifGranted) return;
    const scheduleNext = (label: string, timeStr: string, days: number[]) => {
      const [h, m] = timeStr.split(':').map(Number);
      const now = new Date();
      const candidate = new Date();
      candidate.setHours(h, m, 0, 0);
      let diff = candidate.getTime() - now.getTime();
      if (diff < 0) diff += 86400000;
      const targetDay = candidate.getDay();
      if (!days.includes(targetDay)) return;
      setTimeout(() => {
        new Notification(label === 'bed' ? '💤 睡前提醒' : '☀️ 起床提醒', {
          body: label === 'bed' ? '该准备睡觉啦，养成规律作息！' : '早安！美好的一天开始了！',
          icon: '/favicon.ico',
        });
      }, diff);
    };
    if (s.bedtimeReminder.enabled) scheduleNext('bed', s.bedtimeReminder.time, s.bedtimeReminder.daysOfWeek);
    if (s.wakeReminder.enabled) scheduleNext('wake', s.wakeReminder.time, s.wakeReminder.daysOfWeek);
  };

  const toggleDay = (type: 'bedtime' | 'wake', day: number) => {
    const key = type === 'bedtime' ? 'bedtimeReminder' : 'wakeReminder';
    const days = settings[key].daysOfWeek;
    setSettings({
      ...settings,
      [key]: {
        ...settings[key],
        daysOfWeek: days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort(),
      },
    });
  };

  const exportData = () => {
    const data = {
      sleepRecords: getSleepRecords(),
      healthMetrics: getHealthMetrics(),
      dailyLogs: getDailyLogs(),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `sleep-health-${new Date().toISOString().split('T')[0]}.json`;
    a.click(); URL.revokeObjectURL(url);
  };

  const clearData = () => {
    if (confirm('确认清除所有数据？此操作不可恢复！')) {
      ['sleep_records', 'daily_logs', 'health_metrics'].forEach((k) => localStorage.removeItem(k));
      alert('数据已清除');
      location.reload();
    }
  };

  return (
    <div className="page">
      <h1 className="page-title">设置</h1>

      {/* AI Config */}
      <div className="card">
        <h2 className="card-section-title"><Sparkles size={18} color="#818cf8" />AI 智能解析</h2>
        <div className="ai-config-intro">
          <p>日志语音/文字输入由 Claude AI 自动分类，需要 Anthropic API Key。</p>
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" className="ai-config-link">
            <ExternalLink size={13} />获取 API Key
          </a>
        </div>
        <div className="form-field">
          <label>API Key</label>
          <div className="api-key-input">
            <input
              type={showKey ? 'text' : 'password'}
              placeholder="sk-ant-..."
              value={aiConfig.apiKey}
              onChange={(e) => setAIConfig({ ...aiConfig, apiKey: e.target.value })}
            />
            <button className="icon-btn" onClick={() => setShowKey((v) => !v)}>
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>
        <div className="form-field">
          <label>模型</label>
          <select value={aiConfig.model} onChange={(e) => setAIConfig({ ...aiConfig, model: e.target.value })}>
            <option value="claude-sonnet-4-6">Claude Sonnet 4.6（推荐）</option>
            <option value="claude-haiku-4-5-20251001">Claude Haiku 4.5（更快更省）</option>
            <option value="claude-opus-4-8">Claude Opus 4.8（最强）</option>
          </select>
        </div>
        <div className="form-field">
          <label>API Base URL（默认即可，自建代理时修改）</label>
          <input
            type="text"
            value={aiConfig.baseUrl}
            onChange={(e) => setAIConfig({ ...aiConfig, baseUrl: e.target.value })}
          />
        </div>
        <button
          className={`btn-primary ${aiSaved ? 'saved' : ''}`}
          onClick={() => { saveAIConfig(aiConfig); setAISaved(true); setTimeout(() => setAISaved(false), 2000); }}
        >
          {aiSaved ? '✓ 已保存' : '保存 AI 设置'}
        </button>
      </div>

      {/* Notifications */}
      <div className="card">
        <h2 className="card-section-title"><Bell size={18} />提醒通知</h2>
        {!notifSupport && (
          <div className="alert alert-warn">您的浏览器不支持通知功能</div>
        )}
        {notifSupport && !notifGranted && (
          <div className="alert alert-info">
            <p>需要授权通知权限才能使用提醒功能</p>
            <button className="btn-primary sm" onClick={requestNotif}>授权通知</button>
          </div>
        )}

        {/* Bedtime */}
        <div className="reminder-block">
          <div className="reminder-header">
            <Moon size={18} color="#818cf8" />
            <span>就寝提醒</span>
            <label className="toggle-switch">
              <input type="checkbox" checked={settings.bedtimeReminder.enabled} onChange={(e) => setSettings({ ...settings, bedtimeReminder: { ...settings.bedtimeReminder, enabled: e.target.checked } })} />
              <span className="slider" />
            </label>
          </div>
          {settings.bedtimeReminder.enabled && (
            <>
              <div className="form-field">
                <label>提醒时间</label>
                <input type="time" value={settings.bedtimeReminder.time} onChange={(e) => setSettings({ ...settings, bedtimeReminder: { ...settings.bedtimeReminder, time: e.target.value } })} />
              </div>
              <div className="form-field">
                <label>重复日期</label>
                <div className="day-picker">
                  {DAY_LABELS.map((d, i) => (
                    <button key={i} className={`day-btn ${settings.bedtimeReminder.daysOfWeek.includes(i) ? 'active' : ''}`} onClick={() => toggleDay('bedtime', i)}>{d}</button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Wake */}
        <div className="reminder-block">
          <div className="reminder-header">
            <Sun size={18} color="#fbbf24" />
            <span>起床提醒</span>
            <label className="toggle-switch">
              <input type="checkbox" checked={settings.wakeReminder.enabled} onChange={(e) => setSettings({ ...settings, wakeReminder: { ...settings.wakeReminder, enabled: e.target.checked } })} />
              <span className="slider" />
            </label>
          </div>
          {settings.wakeReminder.enabled && (
            <>
              <div className="form-field">
                <label>提醒时间</label>
                <input type="time" value={settings.wakeReminder.time} onChange={(e) => setSettings({ ...settings, wakeReminder: { ...settings.wakeReminder, time: e.target.value } })} />
              </div>
              <div className="form-field">
                <label>重复日期</label>
                <div className="day-picker">
                  {DAY_LABELS.map((d, i) => (
                    <button key={i} className={`day-btn ${settings.wakeReminder.daysOfWeek.includes(i) ? 'active' : ''}`} onClick={() => toggleDay('wake', i)}>{d}</button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <button className={`btn-primary ${saved ? 'saved' : ''}`} onClick={handleSave} style={{ marginTop: '1rem' }}>
          {saved ? '✓ 已保存' : '保存设置'}
        </button>
      </div>

      {/* Data Management */}
      <div className="card">
        <h2 className="card-section-title">数据管理</h2>
        <div className="btn-group">
          <button className="btn-secondary" onClick={exportData}><Download size={16} />导出数据 (JSON)</button>
          <button className="btn-danger" onClick={clearData}><Trash2 size={16} />清除所有数据</button>
        </div>
      </div>

      {/* About */}
      <div className="card">
        <h2 className="card-section-title">关于</h2>
        <p className="about-text">睡眠健康管理系统 v1.0</p>
        <p className="about-text">数据存储在本地浏览器，保护您的隐私。</p>
        <div className="sleep-tips">
          <h3>睡眠健康小贴士</h3>
          <ul>
            <li>保持规律的作息时间，即使在周末</li>
            <li>睡前1小时避免使用电子设备</li>
            <li>保持卧室黑暗、安静、凉爽（18-20°C）</li>
            <li>避免睡前饮用咖啡因和酒精</li>
            <li>成年人每晚推荐睡眠时间为7-9小时</li>
            <li>规律运动有助于改善睡眠质量</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
