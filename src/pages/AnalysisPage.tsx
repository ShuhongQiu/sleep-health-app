import { useState } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import { getSleepRecords, getHealthMetrics, getDailyLogs } from '../utils/storage';
import { formatDuration } from '../utils/helpers';

type Range = '7' | '30' | '90';

export default function AnalysisPage() {
  const [range, setRange] = useState<Range>('30');

  const days = parseInt(range);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split('T')[0];

  const sleepRecords = getSleepRecords().filter((r) => r.date >= cutoffStr);
  const healthMetrics = getHealthMetrics().filter((m) => m.date >= cutoffStr);
  const dailyLogs = getDailyLogs().filter((l) => l.date >= cutoffStr);

  const sleepData = sleepRecords.slice().reverse().map((r) => ({
    date: r.date.slice(5),
    时长: +(r.duration / 60).toFixed(1),
    质量: r.quality,
  }));

  const bpData = healthMetrics.slice().reverse().map((m) => ({
    date: `${m.date.slice(5)} ${m.time}`,
    收缩压: m.systolic,
    舒张压: m.diastolic,
    心率: m.heartRate,
  }));

  const exerciseDays = dailyLogs.filter((l) => l.exercise).length;
  const avgSleep = sleepRecords.length
    ? (sleepRecords.reduce((s, r) => s + r.duration, 0) / sleepRecords.length / 60).toFixed(1)
    : null;
  const avgQuality = sleepRecords.length
    ? (sleepRecords.reduce((s, r) => s + r.quality, 0) / sleepRecords.length).toFixed(1)
    : null;
  const avgBP = healthMetrics.length
    ? {
        sys: Math.round(healthMetrics.reduce((s, m) => s + m.systolic, 0) / healthMetrics.length),
        dia: Math.round(healthMetrics.reduce((s, m) => s + m.diastolic, 0) / healthMetrics.length),
        hr: Math.round(healthMetrics.reduce((s, m) => s + m.heartRate, 0) / healthMetrics.length),
      }
    : null;

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">数据分析</h1>
        <div className="range-picker">
          {(['7', '30', '90'] as Range[]).map((r) => (
            <button key={r} className={`range-btn ${range === r ? 'active' : ''}`} onClick={() => setRange(r)}>
              {r}天
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="card-grid">
        <div className="stat-card mini">
          <span className="stat-label">平均睡眠</span>
          <span className="stat-value">{avgSleep ? `${avgSleep}h` : '-'}</span>
        </div>
        <div className="stat-card mini">
          <span className="stat-label">平均质量</span>
          <span className="stat-value">{avgQuality ?? '-'}/5</span>
        </div>
        <div className="stat-card mini">
          <span className="stat-label">平均血压</span>
          <span className="stat-value">{avgBP ? `${avgBP.sys}/${avgBP.dia}` : '-'}</span>
        </div>
        <div className="stat-card mini">
          <span className="stat-label">运动天数</span>
          <span className="stat-value">{exerciseDays}天</span>
        </div>
      </div>

      {/* Sleep Duration Chart */}
      <div className="card">
        <h2 className="chart-title">睡眠时长趋势（小时）</h2>
        {sleepData.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={sleepData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f020" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 12]} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [`${v}h`, '睡眠时长']} />
              <ReferenceLine y={8} stroke="#818cf8" strokeDasharray="4 4" label={{ value: '目标8h', position: 'right', fontSize: 11, fill: '#818cf8' }} />
              <Bar dataKey="时长" fill="#818cf8" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : <div className="chart-empty">暂无数据</div>}
      </div>

      {/* Sleep Quality Chart */}
      <div className="card">
        <h2 className="chart-title">睡眠质量趋势</h2>
        {sleepData.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={sleepData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f020" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [['很差', '较差', '一般', '较好', '很好'][v - 1], '质量']} />
              <Line type="monotone" dataKey="质量" stroke="#34d399" strokeWidth={2} dot={{ r: 4, fill: '#34d399' }} />
            </LineChart>
          </ResponsiveContainer>
        ) : <div className="chart-empty">暂无数据</div>}
      </div>

      {/* Blood Pressure Chart */}
      <div className="card">
        <h2 className="chart-title">血压趋势 (mmHg)</h2>
        {bpData.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={bpData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f020" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis domain={[40, 180]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <ReferenceLine y={120} stroke="#eab308" strokeDasharray="3 3" />
              <ReferenceLine y={80} stroke="#eab308" strokeDasharray="3 3" />
              <Line type="monotone" dataKey="收缩压" stroke="#f43656" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="舒张压" stroke="#818cf8" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : <div className="chart-empty">暂无数据</div>}
      </div>

      {/* Heart Rate Chart */}
      {bpData.length > 0 && (
        <div className="card">
          <h2 className="chart-title">心率趋势 (bpm)</h2>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={bpData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f020" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis domain={[40, 120]} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [`${v} bpm`, '心率']} />
              <ReferenceLine y={60} stroke="#94a3b8" strokeDasharray="3 3" />
              <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="3 3" />
              <Line type="monotone" dataKey="心率" stroke="#fbbf24" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Sleep Stats Table */}
      {sleepRecords.length > 0 && (
        <div className="card">
          <h2 className="chart-title">睡眠统计汇总</h2>
          <table className="data-table">
            <thead>
              <tr><th>指标</th><th>最短</th><th>最长</th><th>平均</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>睡眠时长</td>
                <td>{formatDuration(Math.min(...sleepRecords.map((r) => r.duration)))}</td>
                <td>{formatDuration(Math.max(...sleepRecords.map((r) => r.duration)))}</td>
                <td>{formatDuration(Math.round(sleepRecords.reduce((s, r) => s + r.duration, 0) / sleepRecords.length))}</td>
              </tr>
              <tr>
                <td>睡眠质量</td>
                <td>{Math.min(...sleepRecords.map((r) => r.quality))}/5</td>
                <td>{Math.max(...sleepRecords.map((r) => r.quality))}/5</td>
                <td>{avgQuality}/5</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
