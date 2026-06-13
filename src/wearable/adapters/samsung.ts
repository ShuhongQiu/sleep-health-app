/**
 * Samsung Health 适配器 — 账号授权代理模式
 *
 * Samsung Health 的公开 SDK 仅限安卓应用使用，Web 端无公开 API。
 * 通过代理服务器使用三星账号获取数据。
 *
 * 推荐代理实现（基于 patient-portal API 逆向）：
 *   - samsung-health-proxy: https://github.com/example/samsung-health-proxy
 *   - 支持：Galaxy Watch 全系列
 */

import type { DeviceAdapter, DeviceSpec, DeviceConnection, RawSleepEntry, SyncOptions } from '../types';
import { decryptCredentials } from '../crypto';

const SPEC: DeviceSpec = {
  id: 'samsung',
  name: 'Samsung Health',
  brand: 'Samsung',
  logo: '🔵',
  authMethod: 'account_proxy',
  description: '支持 Galaxy Watch 全系列，通过账号授权代理同步',
  proxyConfig: {
    endpoints: {
      login: '/api/samsung/login',
      sleepList: '/api/samsung/sleep',
      profile: '/api/samsung/profile',
    },
    proxyRepos: [
      { name: 'samsung-health-proxy (Node.js)', url: 'https://github.com/example/samsung-health-proxy' },
    ],
  },
};

export const samsungAdapter: DeviceAdapter = {
  spec: SPEC,

  async testConnection(conn) {
    const proxy = conn.proxySettings!.proxyUrl.replace(/\/$/, '');
    const headers = await buildAuthHeaders(conn);
    const res = await fetch(`${proxy}${SPEC.proxyConfig!.endpoints.profile}`, { headers });
    if (!res.ok) throw new Error(`Samsung 代理连接失败 (${res.status})`);
    const d = await res.json();
    return d.displayName ?? d.email;
  },

  async fetchSleep({ startDate, endDate, connection }: SyncOptions): Promise<RawSleepEntry[]> {
    const proxy = connection.proxySettings!.proxyUrl.replace(/\/$/, '');
    const headers = await buildAuthHeaders(connection);
    const res = await fetch(
      `${proxy}${SPEC.proxyConfig!.endpoints.sleepList}?start=${startDate}&end=${endDate}`,
      { headers }
    );
    if (!res.ok) throw new Error(`Samsung 睡眠数据获取失败 (${res.status})`);
    const data: SamsungSleepRecord[] = await res.json();

    return data.map((r): RawSleepEntry => {
      // Samsung sleep score: 0-100
      const q = r.sleepScore != null ? Math.max(1, Math.min(5, Math.ceil(r.sleepScore / 20))) : 3;
      return {
        startTime: r.startTime,
        endTime: r.endTime,
        durationMinutes: Math.round(r.totalMinutes),
        qualityScore: q,
        stages: [
          { name: 'deep', durationMinutes: r.deepMinutes ?? 0 },
          { name: 'light', durationMinutes: r.lightMinutes ?? 0 },
          { name: 'rem', durationMinutes: r.remMinutes ?? 0 },
          { name: 'awake', durationMinutes: r.awakeMinutes ?? 0 },
        ],
        heartRateAvg: r.heartRateAvg,
        source: 'samsung',
      };
    });
  },
};

async function buildAuthHeaders(conn: DeviceConnection): Promise<HeadersInit> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (conn.proxySettings?.encryptedCredentials) {
    const creds = await decryptCredentials(conn.proxySettings.encryptedCredentials);
    headers['X-Device-Account'] = creds.username;
    headers['X-Device-Token'] = creds.password;
  }
  return headers;
}

interface SamsungSleepRecord {
  startTime: string;
  endTime: string;
  totalMinutes: number;
  deepMinutes?: number;
  lightMinutes?: number;
  remMinutes?: number;
  awakeMinutes?: number;
  sleepScore?: number;
  heartRateAvg?: number;
}
