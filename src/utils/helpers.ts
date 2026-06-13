export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function today(): string {
  return new Date().toISOString().split('T')[0];
}

export function calcSleepDuration(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  let minutes = (wh * 60 + wm) - (bh * 60 + bm);
  if (minutes < 0) minutes += 24 * 60;
  return minutes;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}小时${m}分钟` : `${h}小时`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
}

export function bpCategory(systolic: number, diastolic: number): { label: string; color: string } {
  if (systolic < 120 && diastolic < 80) return { label: '正常', color: '#22c55e' };
  if (systolic < 130 && diastolic < 80) return { label: '偏高', color: '#eab308' };
  if (systolic < 140 || diastolic < 90) return { label: '高血压1级', color: '#f97316' };
  return { label: '高血压2级', color: '#ef4444' };
}

export function qualityLabel(q: number): string {
  return ['', '很差', '较差', '一般', '较好', '很好'][q] ?? '';
}

export function qualityColor(q: number): string {
  return ['', '#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e'][q] ?? '#94a3b8';
}

export function moodLabel(score: number): string {
  return ['', '😞', '😕', '😐', '🙂', '😄'][score] ?? '';
}
