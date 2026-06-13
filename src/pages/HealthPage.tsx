import { useState } from 'react';
import { Plus, Trash2, Heart } from 'lucide-react';
import { getHealthMetrics, saveHealthMetric, deleteHealthMetric } from '../utils/storage';
import { generateId, today, formatDate, bpCategory } from '../utils/helpers';
import type { HealthMetric } from '../types';

const emptyForm = (): Omit<HealthMetric, 'id' | 'createdAt'> => ({
  date: today(),
  time: new Date().toTimeString().slice(0, 5),
  systolic: 120,
  diastolic: 80,
  heartRate: 70,
  weight: undefined,
  notes: '',
});

export default function HealthPage() {
  const [metrics, setMetrics] = useState(getHealthMetrics);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<HealthMetric | null>(null);
  const [form, setForm] = useState(emptyForm());

  const refresh = () => setMetrics(getHealthMetrics());

  const openAdd = () => { setEditing(null); setForm(emptyForm()); setShowForm(true); };
  const openEdit = (m: HealthMetric) => {
    setEditing(m);
    setForm({ date: m.date, time: m.time, systolic: m.systolic, diastolic: m.diastolic, heartRate: m.heartRate, weight: m.weight, notes: m.notes });
    setShowForm(true);
  };

  const f = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const val = e.target.type === 'number' ? (e.target.value ? +e.target.value : undefined) : e.target.value;
    setForm({ ...form, [key]: val });
  };

  const handleSave = () => {
    const metric: HealthMetric = { ...form, id: editing?.id ?? generateId(), createdAt: editing?.createdAt ?? new Date().toISOString() };
    saveHealthMetric(metric);
    refresh();
    setShowForm(false);
  };

  const handleDelete = (id: string) => { if (confirm('确认删除？')) { deleteHealthMetric(id); refresh(); } };

  const bp = bpCategory(form.systolic, form.diastolic);

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">健康指标</h1>
        <button className="btn-primary" onClick={openAdd}><Plus size={18} />添加测量</button>
      </div>

      {/* BP Reference */}
      <div className="card bp-guide">
        <h3>血压参考范围</h3>
        <div className="bp-legend">
          <span style={{ color: '#22c55e' }}>● 正常 &lt;120/80</span>
          <span style={{ color: '#eab308' }}>● 偏高 120-129/&lt;80</span>
          <span style={{ color: '#f97316' }}>● 1级 130-139/80-89</span>
          <span style={{ color: '#ef4444' }}>● 2级 ≥140/90</span>
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editing ? '编辑健康指标' : '新增健康指标'}</h2>
            <div className="form-grid">
              <div className="form-field">
                <label>日期</label>
                <input type="date" value={form.date} onChange={f('date')} />
              </div>
              <div className="form-field">
                <label>时间</label>
                <input type="time" value={form.time} onChange={f('time')} />
              </div>
              <div className="form-field">
                <label>收缩压（高压）mmHg</label>
                <input type="number" min={60} max={250} value={form.systolic} onChange={f('systolic')} />
              </div>
              <div className="form-field">
                <label>舒张压（低压）mmHg</label>
                <input type="number" min={40} max={150} value={form.diastolic} onChange={f('diastolic')} />
              </div>
              <div className="form-field">
                <label>心率 bpm</label>
                <input type="number" min={30} max={250} value={form.heartRate} onChange={f('heartRate')} />
              </div>
              <div className="form-field">
                <label>体重 kg（可选）</label>
                <input type="number" min={20} max={300} step={0.1} value={form.weight ?? ''} onChange={f('weight')} placeholder="选填" />
              </div>
            </div>
            <div className="bp-preview" style={{ borderColor: bp.color, color: bp.color }}>
              血压状态：{bp.label} — {form.systolic}/{form.diastolic} mmHg
            </div>
            <div className="form-field">
              <label>备注</label>
              <textarea value={form.notes} onChange={f('notes')} rows={2} placeholder="测量环境、身体状态等..." />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowForm(false)}>取消</button>
              <button className="btn-primary" onClick={handleSave}>保存</button>
            </div>
          </div>
        </div>
      )}

      {metrics.length === 0 ? (
        <div className="empty-state card">
          <Heart size={48} color="#f43656" />
          <p>还没有健康指标记录</p>
          <button className="btn-primary" onClick={openAdd}><Plus size={16} />开始记录</button>
        </div>
      ) : (
        <div className="record-cards">
          {metrics.map((m) => {
            const cat = bpCategory(m.systolic, m.diastolic);
            return (
              <div key={m.id} className="health-card" onClick={() => openEdit(m)}>
                <div className="health-card-left">
                  <div className="health-date">{formatDate(m.date)} {m.time}</div>
                  <div className="health-bp">
                    <span style={{ color: cat.color, fontWeight: 700, fontSize: '1.25rem' }}>{m.systolic}/{m.diastolic}</span>
                    <span className="health-bp-unit">mmHg</span>
                    <span className="chip" style={{ background: cat.color + '20', color: cat.color }}>{cat.label}</span>
                  </div>
                  <div className="health-hr">❤️ 心率 {m.heartRate} bpm{m.weight ? ` · ⚖️ ${m.weight} kg` : ''}</div>
                  {m.notes && <div className="health-notes">{m.notes}</div>}
                </div>
                <button className="icon-btn danger" onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }}>
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
