import type { SleepRecord, DailyLog, HealthMetric, ReminderSettings } from '../types';

const KEYS = {
  sleep: 'sleep_records',
  daily: 'daily_logs',
  health: 'health_metrics',
  reminders: 'reminder_settings',
};

function getItems<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function setItems<T>(key: string, items: T[]): void {
  localStorage.setItem(key, JSON.stringify(items));
}

// Sleep
export const getSleepRecords = (): SleepRecord[] =>
  getItems<SleepRecord>(KEYS.sleep).sort((a, b) => b.date.localeCompare(a.date));

export const saveSleepRecord = (record: SleepRecord): void => {
  const records = getItems<SleepRecord>(KEYS.sleep);
  const idx = records.findIndex((r) => r.id === record.id);
  if (idx >= 0) records[idx] = record;
  else records.push(record);
  setItems(KEYS.sleep, records);
};

export const deleteSleepRecord = (id: string): void => {
  setItems(KEYS.sleep, getItems<SleepRecord>(KEYS.sleep).filter((r) => r.id !== id));
};

// Daily Logs
export const getDailyLogs = (): DailyLog[] =>
  getItems<DailyLog>(KEYS.daily).sort((a, b) => b.date.localeCompare(a.date));

export const saveDailyLog = (log: DailyLog): void => {
  const logs = getItems<DailyLog>(KEYS.daily);
  const idx = logs.findIndex((l) => l.id === log.id);
  if (idx >= 0) logs[idx] = log;
  else logs.push(log);
  setItems(KEYS.daily, logs);
};

export const deleteDailyLog = (id: string): void => {
  setItems(KEYS.daily, getItems<DailyLog>(KEYS.daily).filter((l) => l.id !== id));
};

// Health Metrics
export const getHealthMetrics = (): HealthMetric[] =>
  getItems<HealthMetric>(KEYS.health).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

export const saveHealthMetric = (metric: HealthMetric): void => {
  const metrics = getItems<HealthMetric>(KEYS.health);
  const idx = metrics.findIndex((m) => m.id === metric.id);
  if (idx >= 0) metrics[idx] = metric;
  else metrics.push(metric);
  setItems(KEYS.health, metrics);
};

export const deleteHealthMetric = (id: string): void => {
  setItems(KEYS.health, getItems<HealthMetric>(KEYS.health).filter((m) => m.id !== id));
};

// Reminders
export const getReminderSettings = (): ReminderSettings => {
  try {
    return JSON.parse(localStorage.getItem(KEYS.reminders) || 'null') ?? defaultReminders;
  } catch {
    return defaultReminders;
  }
};

export const saveReminderSettings = (settings: ReminderSettings): void => {
  localStorage.setItem(KEYS.reminders, JSON.stringify(settings));
};

const defaultReminders: ReminderSettings = {
  bedtimeReminder: { enabled: false, time: '22:30', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] },
  wakeReminder: { enabled: false, time: '07:00', daysOfWeek: [1, 2, 3, 4, 5] },
};
