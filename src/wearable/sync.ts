/**
 * Core sync engine: fetch raw entries from a device adapter,
 * normalize to SleepRecord, and merge into local storage.
 */
import type { SyncResult, RawSleepEntry } from './types';
import type { DeviceConnection } from './types';
import type { SleepRecord } from '../types';
import { getAdapter } from './registry';
import { getSleepRecords, saveSleepRecord } from '../utils/storage';
import { generateId } from '../utils/helpers';

export async function syncDevice(
  deviceId: string,
  connection: DeviceConnection,
  startDate: string,
  endDate: string
): Promise<SyncResult> {
  const adapter = getAdapter(deviceId);
  if (!adapter) throw new Error(`Unknown device: ${deviceId}`);

  let rawEntries: RawSleepEntry[] = [];
  try {
    rawEntries = await adapter.fetchSleep({ startDate, endDate, connection });
  } catch (e: any) {
    return { success: false, records: [], rawEntries: [], error: e.message, synced: 0, skipped: 0 };
  }

  const existing = getSleepRecords();
  const existingDates = new Set(existing.map((r) => r.date));

  let synced = 0;
  let skipped = 0;
  const records: SleepRecord[] = [];

  for (const entry of rawEntries) {
    const date = entry.startTime.split('T')[0];
    if (existingDates.has(date)) {
      skipped++;
      continue;
    }
    const record: SleepRecord = normalizeEntry(entry, date);
    saveSleepRecord(record);
    records.push(record);
    existingDates.add(date); // prevent duplicates within the same sync batch
    synced++;
  }

  return { success: true, records, rawEntries, synced, skipped };
}

function normalizeEntry(entry: RawSleepEntry, date: string): SleepRecord {
  const start = new Date(entry.startTime);
  const end = new Date(entry.endTime);
  const bedtime = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
  const wakeTime = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;

  const stagesNote = entry.stages
    ? entry.stages
        .filter((s) => s.durationMinutes > 0)
        .map((s) => `${stageLabel(s.name)}${s.durationMinutes}分钟`)
        .join(' / ')
    : '';

  const hrNote = entry.heartRateAvg ? `平均心率 ${entry.heartRateAvg} bpm` : '';
  const notes = [stagesNote, hrNote].filter(Boolean).join(' · ');

  return {
    id: generateId(),
    date,
    bedtime,
    wakeTime,
    duration: entry.durationMinutes,
    quality: (Math.max(1, Math.min(5, entry.qualityScore ?? 3))) as 1 | 2 | 3 | 4 | 5,
    notes: `[${deviceLabel(entry.source)}] ${notes}`.trim(),
    createdAt: new Date().toISOString(),
  };
}

const stageLabel = (s: string) => ({ deep: '深睡', light: '浅睡', rem: 'REM ', awake: '清醒' }[s] ?? s);
const deviceLabel = (s: string) =>
  ({ fitbit: 'Fitbit', garmin: 'Garmin', huawei: '华为', xiaomi: '小米', samsung: 'Samsung', apple: 'Apple Watch' }[s] ?? s);
