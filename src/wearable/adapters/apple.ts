/**
 * Apple Health 适配器 — 文件导入模式
 *
 * 在 iPhone "健康" App → 右上角头像 → 导出所有健康数据 → 共享 export.zip
 * 解压后将 apple_health_export/export.xml 拖入本应用即可解析。
 *
 * 完全在浏览器端处理，无需网络请求，隐私安全。
 */

import type { DeviceAdapter, DeviceSpec, DeviceConnection, RawSleepEntry, SyncOptions } from '../types';

const SPEC: DeviceSpec = {
  id: 'apple',
  name: 'Apple Health',
  brand: 'Apple',
  logo: '🍎',
  authMethod: 'file_import',
  description: '支持 Apple Watch 所有型号，通过导出 export.xml 文件导入',
  fileImportConfig: {
    accept: '.xml',
    format: 'apple_health_xml',
    instructions: '在 iPhone "健康" App → 个人头像 → 导出所有健康数据，解压 zip 后选择 export.xml',
  },
};

export const appleAdapter: DeviceAdapter = {
  spec: SPEC,

  // Apple Health is file-import only — no live connection
  async testConnection(_conn: DeviceConnection) {
    return 'Apple Health（文件导入）';
  },

  async fetchSleep(_options: SyncOptions): Promise<RawSleepEntry[]> {
    // fetchSleep is not used directly — parseExportXml is the entry point
    throw new Error('Apple Health 使用 parseExportXml() 方法，不支持实时同步');
  },
};

// ── XML Parser (runs fully in-browser) ────────────────────────────

export async function parseAppleHealthXml(file: File): Promise<RawSleepEntry[]> {
  const text = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'text/xml');

  const sleepNodes = Array.from(
    doc.querySelectorAll('Record[type="HKCategoryTypeIdentifierSleepAnalysis"]')
  );

  // Apple Health records each sleep phase as a separate Record entry
  // Merge overlapping records on the same night into one session
  const sessions = mergeSleepSessions(sleepNodes);
  return sessions;
}

interface AppleSession {
  startDate: Date;
  endDate: Date;
  phases: { type: string; start: Date; end: Date }[];
}

function mergeSleepSessions(nodes: Element[]): RawSleepEntry[] {
  const phases = nodes
    .map((n) => ({
      type: n.getAttribute('value') ?? '',
      start: new Date(n.getAttribute('startDate') ?? ''),
      end: new Date(n.getAttribute('endDate') ?? ''),
    }))
    .filter((p) => !isNaN(p.start.getTime()))
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  if (phases.length === 0) return [];

  // Group phases that are within 30 minutes of each other into one session
  const GAP_MS = 30 * 60 * 1000;
  const sessions: AppleSession[] = [];
  let current: AppleSession = { startDate: phases[0].start, endDate: phases[0].end, phases: [phases[0]] };

  for (let i = 1; i < phases.length; i++) {
    const p = phases[i];
    if (p.start.getTime() - current.endDate.getTime() <= GAP_MS) {
      current.phases.push(p);
      if (p.end > current.endDate) current.endDate = p.end;
    } else {
      sessions.push(current);
      current = { startDate: p.start, endDate: p.end, phases: [p] };
    }
  }
  sessions.push(current);

  return sessions.map((s): RawSleepEntry => {
    const totalMin = Math.round((s.endDate.getTime() - s.startDate.getTime()) / 60000);
    const deepMin = sumPhaseMinutes(s.phases, 'HKCategoryValueSleepAnalysisAsleepDeep');
    const remMin = sumPhaseMinutes(s.phases, 'HKCategoryValueSleepAnalysisAsleepREM');
    const lightMin = sumPhaseMinutes(s.phases, 'HKCategoryValueSleepAnalysisAsleepCore')
      + sumPhaseMinutes(s.phases, 'HKCategoryValueSleepAnalysisAsleepUnspecified');
    const awakeMin = sumPhaseMinutes(s.phases, 'HKCategoryValueSleepAnalysisAwake');

    // Estimate quality: deep+REM ratio
    const restorative = deepMin + remMin;
    const ratio = totalMin > 0 ? restorative / totalMin : 0;
    const quality = Math.max(1, Math.min(5, Math.round(ratio * 5 + 1))) as 1|2|3|4|5;

    return {
      startTime: s.startDate.toISOString(),
      endTime: s.endDate.toISOString(),
      durationMinutes: totalMin,
      qualityScore: quality,
      stages: [
        { name: 'deep', durationMinutes: deepMin },
        { name: 'light', durationMinutes: lightMin },
        { name: 'rem', durationMinutes: remMin },
        { name: 'awake', durationMinutes: awakeMin },
      ],
      source: 'apple',
    };
  });
}

function sumPhaseMinutes(phases: { type: string; start: Date; end: Date }[], type: string): number {
  return phases
    .filter((p) => p.type === type)
    .reduce((s, p) => s + Math.round((p.end.getTime() - p.start.getTime()) / 60000), 0);
}
