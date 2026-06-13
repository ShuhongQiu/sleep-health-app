import { Moon, Heart, Activity, Smile, TrendingUp, AlertCircle } from 'lucide-react';
import { getSleepRecords, getHealthMetrics, getDailyLogs } from '../utils/storage';
import { formatDuration, qualityColor, bpCategory, formatDate } from '../utils/helpers';
import type { Page } from '../types';

interface Props { onNavigate: (p: Page) => void }

export default function Dashboard({ onNavigate }: Props) {
  const sleepRecords = getSleepRecords();
  const healthMetrics = getHealthMetrics();
  const dailyLogs = getDailyLogs();

  const lastSleep = sleepRecords[0];
  const lastMetric = healthMetrics[0];
  const lastLog = dailyLogs[0];

  const recentSleep = sleepRecords.slice(0, 7);
  const avgDuration = recentSleep.length
    ? Math.round(recentSleep.reduce((s, r) => s + r.duration, 0) / recentSleep.length)
    : null;
  const avgQuality = recentSleep.length
    ? (recentSleep.reduce((s, r) => s + r.quality, 0) / recentSleep.length).toFixed(1)
    : null;

  const sleepGoal = 480; // 8 hours

  return (
    <div className="page">
      <h1 className="page-title">健康总览</h1>

      {/* Summary Cards */}
      <div className="card-grid">
        <div className="stat-card" onClick={() => onNavigate('sleep')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ background: '#818cf820' }}>
            <Moon size={24} color="#818cf8" />
          </div>
          <div>
            <div className="stat-label">上次睡眠</div>
            {lastSleep ? (
              <>
                <div className="stat-value">{formatDuration(lastSleep.duration)}</div>
                <div className="stat-sub" style={{ color: qualityColor(lastSleep.quality) }}>
                  质量：{['', '很差', '较差', '一般', '较好', '很好'][lastSleep.quality]}
                </div>
              </>
            ) : (
              <div className="stat-empty">暂无记录</div>
            )}
          </div>
        </div>

        <div className="stat-card" onClick={() => onNavigate('health')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ background: '#f4365620' }}>
            <Heart size={24} color="#f43656" />
          </div>
          <div>
            <div className="stat-label">最近血压</div>
            {lastMetric ? (
              <>
                <div className="stat-value">{lastMetric.systolic}/{lastMetric.diastolic}</div>
                <div className="stat-sub" style={{ color: bpCategory(lastMetric.systolic, lastMetric.diastolic).color }}>
                  {bpCategory(lastMetric.systolic, lastMetric.diastolic).label} · 心率 {lastMetric.heartRate}
                </div>
              </>
            ) : (
              <div className="stat-empty">暂无记录</div>
            )}
          </div>
        </div>

        <div className="stat-card" onClick={() => onNavigate('daily')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ background: '#34d39920' }}>
            <Activity size={24} color="#34d399" />
          </div>
          <div>
            <div className="stat-label">今日运动</div>
            {lastLog?.exercise ? (
              <>
                <div className="stat-value">{lastLog.exercise.duration}分钟</div>
                <div className="stat-sub">{lastLog.exercise.type}</div>
              </>
            ) : (
              <div className="stat-empty">暂无记录</div>
            )}
          </div>
        </div>

        <div className="stat-card" onClick={() => onNavigate('daily')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ background: '#fbbf2420' }}>
            <Smile size={24} color="#fbbf24" />
          </div>
          <div>
            <div className="stat-label">今日心情</div>
            {lastLog?.mood ? (
              <>
                <div className="stat-value" style={{ fontSize: '1.5rem' }}>
                  {['', '😞', '😕', '😐', '🙂', '😄'][lastLog.mood.score]}
                </div>
                <div className="stat-sub">{lastLog.mood.tags.join(' · ')}</div>
              </>
            ) : (
              <div className="stat-empty">暂无记录</div>
            )}
          </div>
        </div>
      </div>

      {/* Weekly Sleep Summary */}
      <div className="card">
        <div className="card-header">
          <TrendingUp size={18} />
          <h2>近7天睡眠</h2>
        </div>
        {recentSleep.length > 0 ? (
          <>
            <div className="sleep-week-stats">
              <div>
                <span className="stat-label">平均时长</span>
                <span className="stat-value-sm">{avgDuration ? formatDuration(avgDuration) : '-'}</span>
              </div>
              <div>
                <span className="stat-label">平均质量</span>
                <span className="stat-value-sm">{avgQuality ?? '-'} / 5</span>
              </div>
              <div>
                <span className="stat-label">达标天数</span>
                <span className="stat-value-sm">
                  {recentSleep.filter((r) => r.duration >= sleepGoal).length} / {recentSleep.length}
                </span>
              </div>
            </div>
            <div className="sleep-bars">
              {recentSleep.slice().reverse().map((r) => {
                const pct = Math.min((r.duration / sleepGoal) * 100, 130);
                return (
                  <div key={r.id} className="sleep-bar-col">
                    <div className="sleep-bar-wrap">
                      <div
                        className="sleep-bar"
                        style={{ height: `${pct}%`, background: qualityColor(r.quality) }}
                        title={`${formatDate(r.date)}: ${formatDuration(r.duration)}`}
                      />
                    </div>
                    <span className="sleep-bar-label">{r.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <AlertCircle size={32} />
            <p>还没有睡眠记录，快去添加吧！</p>
            <button className="btn-primary" onClick={() => onNavigate('sleep')}>记录睡眠</button>
          </div>
        )}
      </div>

      {/* Recent Records */}
      <div className="card">
        <div className="card-header">
          <h2>最近记录</h2>
        </div>
        {sleepRecords.length === 0 && healthMetrics.length === 0 && dailyLogs.length === 0 ? (
          <div className="empty-state">
            <p>开始记录你的健康数据吧！</p>
          </div>
        ) : (
          <div className="record-list">
            {sleepRecords.slice(0, 3).map((r) => (
              <div key={r.id} className="record-item">
                <Moon size={16} color="#818cf8" />
                <span className="record-date">{formatDate(r.date)}</span>
                <span className="record-value">{formatDuration(r.duration)}</span>
                <span className="record-badge" style={{ background: qualityColor(r.quality) + '30', color: qualityColor(r.quality) }}>
                  {['', '很差', '较差', '一般', '较好', '很好'][r.quality]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
