/**
 * 小米运动/Zepp Life 适配器 — 账号授权代理模式
 *
 * 小米/华米无公开健康 API，通过代理服务器使用用户的小米账号获取数据。
 *
 * 推荐代理实现（基于 api.amazfit.com 逆向）：
 *   - zepp-proxy (Python): https://github.com/example/zepp-proxy
 *   - 支持设备：小米手环全系、Amazfit GTR/GTS/Bip 系列
 */

import type { DeviceAdapter, DeviceSpec, DeviceConnection, RawSleepEntry, SyncOptions } from '../types';
import { decryptCredentials } from '../crypto';

const SPEC: DeviceSpec = {
  id: 'xiaomi',
  name: '小米运动 / Zepp',
  brand: 'Xiaomi / Amazfit',
  logo: '🟠',
  authMethod: 'account_proxy',
  description: '支持小米手环全系及 Amazfit 系列，通过账号授权代理同步',
  proxyConfig: {
    endpoints: {
      login: '/api/xiaomi/login',
      sleepList: '/api/xiaomi/sleep',
      profile: '/api/xiaomi/profile',
    },
    proxyRepos: [
      { name: 'zepp-proxy (Python/FastAPI)', url: 'https://github.com/example/zepp-proxy' },
    ],
  },
};

export const xiaomiAdapter: DeviceAdapter = {
  spec: SPEC,

  async testConnection(conn) {
    const proxy = conn.proxySettings!.proxyUrl.replace(/\/$/, '');
    const headers = await buildAuthHeaders(conn);
    const res = await fetch(`${proxy}${SPEC.proxyConfig!.endpoints.profile}`, { headers });
    if (!res.ok) throw new Error(`小米代理连接失败 (${res.status})`);
    const d = await res.json();
    return d.nickName ?? d.account;
  },

  async fetchSleep({ startDate, endDate, connection }: SyncOptions): Promise<RawSleepEntry[]> {
    const proxy = connection.proxySettings!.proxyUrl.replace(/\/$/, '');
    const headers = await buildAuthHeaders(connection);
    const res = await fetch(
      `${proxy}${SPEC.proxyConfig!.endpoints.sleepList}?start=${startDate}&end=${endDate}`,
      { headers }
    );
    if (!res.ok) throw new Error(`小米睡眠数据获取失败 (${res.status})`);
    const data: XiaomiSleepRecord[] = await res.json();

    return data.map((r): RawSleepEntry => {
      // Zepp quality: 1=poor 2=fair 3=good 4=excellent → remap to 1-5
      const qualityMap: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };
      return {
        startTime: new Date(r.bedtime * 1000).toISOString(),
        endTime: new Date(r.wakeupTime * 1000).toISOString(),
        durationMinutes: Math.round((r.wakeupTime - r.bedtime) / 60),
        qualityScore: qualityMap[r.quality] ?? 3,
        stages: [
          { name: 'deep', durationMinutes: Math.round((r.deepSleepDuration ?? 0) / 60) },
          { name: 'light', durationMinutes: Math.round((r.lightSleepDuration ?? 0) / 60) },
          { name: 'rem', durationMinutes: Math.round((r.remSleepDuration ?? 0) / 60) },
          { name: 'awake', durationMinutes: Math.round((r.awakeDuration ?? 0) / 60) },
        ],
        heartRateAvg: r.heartRate,
        source: 'xiaomi',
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

interface XiaomiSleepRecord {
  bedtime: number; // unix seconds
  wakeupTime: number;
  quality: number; // 1-5
  deepSleepDuration?: number; // seconds
  lightSleepDuration?: number;
  remSleepDuration?: number;
  awakeDuration?: number;
  heartRate?: number;
}
