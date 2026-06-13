import { useState } from 'react';
import { Plus, Trash2, Moon, Star } from 'lucide-react';
import { getSleepRecords, saveSleepRecord, deleteSleepRecord } from '../utils/storage';
import { generateId, today, calcSleepDuration, formatDuration, formatDate, qualityColor } from '../utils/helpers';
import type { SleepRecord } from '../types';

const emptyForm = (): Omit<SleepRecord, 'id' | 'createdAt'> => ({
  date: today(),
  bedtime: '23:00',
  wakeTime: '07:00',
  duration: 480,
  quality: 3,
  notes: '',
});

export default function SleepPage() {
  const [records, setRecords] = useState(getSleepRecords);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SleepRecord | null>(null);
  const [form, setForm] = useState(emptyForm());

  const refresh = () => setRecords(getSleepRecords());

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const openEdit = (r: SleepRecord) => {
    setEditing(r);
    setForm({ date: r.date, bedtime: r.bedtime, wakeTime: r.wakeTime, duration: r.duration, quality: r.quality, notes: r.notes });
    setShowForm(true);
  };

  const handleChange = (key: string, val: string | number) => {
    const updated = { ...form, [key]: val };
    if (key === 'bedtime' || key === 'wakeTime') {
      updated.duration = calcSleepDuration(
        key === 'bedtime' ? (val as string) : form.bedtime,
        key === 'wakeTime' ? (val as string) : form.wakeTime
      );
    }
    setForm(updated as typeof form);
  };

  const handleSave = () => {
    const record: SleepRecord = {
      ...form,
      id: editing?.id ?? generateId(),
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    };
    saveSleepRecord(record);
    refresh();
    setShowForm(false);
  };

  const handleDelete = (id: string) => {
    if (confirm('确认删除这条睡眠记录？')) {
      deleteSleepRecord(id);
      refresh();
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">睡眠记录</h1>
        <button className="btn-primary" onClick={openAdd}><Plus size={18} />添加记录</button>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editing ? '编辑睡眠记录' : '新增睡眠记录'}</h2>
            <div className="form-grid">
              <div className="form-field">
                <label>日期</label>
                <input type="date" value={form.date} onChange={(e) => handleChange('date', e.target.value)} />
              </div>
              <div className="form-field">
                <label>入睡时间</label>
                <input type="time" value={form.bedtime} onChange={(e) => handleChange('bedtime', e.target.value)} />
              </div>
              <div className="form-field">
                <label>起床时间</label>
                <input type="time" value={form.wakeTime} onChange={(e) => handleChange('wakeTime', e.target.value)} />
              </div>
              <div className="form-field">
                <label>睡眠时长（自动计算）</label>
                <div className="duration-display">{formatDuration(form.duration)}</div>
              </div>
              <div className="form-field full-width">
                <label>睡眠质量</label>
                <div className="quality-picker">
                  {([1, 2, 3, 4, 5] as const).map((q) => (
                    <button
                      key={q}
                      className={`quality-btn ${form.quality === q ? 'active' : ''}`}
                      style={form.quality === q ? { background: qualityColor(q), color: 'white', borderColor: qualityColor(q) } : {}}
                      onClick={() => handleChange('quality', q)}
                    >
                      <Star size={14} fill={form.quality >= q ? 'currentColor' : 'none'} />
                      {['很差', '较差', '一般', '较好', '很好'][q - 1]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="form-field full-width">
                <label>备注</label>
                <textarea value={form.notes} onChange={(e) => handleChange('notes', e.target.value)} rows={3} placeholder="记录睡眠感受、影响因素等..." />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowForm(false)}>取消</button>
              <button className="btn-primary" onClick={handleSave}>保存</button>
            </div>
          </div>
        </div>
      )}

      {records.length === 0 ? (
        <div className="empty-state card">
          <Moon size={48} color="#818cf8" />
          <p>还没有睡眠记录</p>
          <button className="btn-primary" onClick={openAdd}><Plus size={16} />开始记录</button>
        </div>
      ) : (
        <div className="record-cards">
          {records.map((r) => (
            <div key={r.id} className="sleep-record-card" onClick={() => openEdit(r)}>
              <div className="sleep-record-left">
                <div className="sleep-date">{formatDate(r.date)}</div>
                <div className="sleep-time">{r.bedtime} → {r.wakeTime}</div>
                {r.notes && <div className="sleep-notes">{r.notes}</div>}
              </div>
              <div className="sleep-record-right">
                <div className="sleep-duration">{formatDuration(r.duration)}</div>
                <div className="sleep-quality-badge" style={{ background: qualityColor(r.quality) + '25', color: qualityColor(r.quality) }}>
                  {['', '很差', '较差', '一般', '较好', '很好'][r.quality]}
                </div>
                <button className="icon-btn danger" onClick={(e) => { e.stopPropagation(); handleDelete(r.id); }}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
