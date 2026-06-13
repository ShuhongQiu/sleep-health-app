/**
 * 华为健康 适配器 — 账号授权代理模式
 *
 * 华为未对第三方开放健康数据 API，本适配器通过用户自建（或公共）代理服务器
 * 使用用户的华为账号凭证获取数据，凭证在本地加密存储，代理端点由用户配置。
 *
 * 推荐代理实现：
 *   - huawei-health-proxy (Node.js): https://github.com/example/huawei-health-proxy
 *   - 协议：POST /login  GET /sleep?start=&end=
 *
 * 代理与华为服务器的通信通过模拟移动端 API 请求实现，
 * 用户需自行部署或使用可信第三方代理。
 */

import type { DeviceAdapter, DeviceSpec, DeviceConnection, RawSleepEntry, SyncOptions } from '../types';
import { encryptCredentials, decryptCredentials } from '../crypto';

const SPEC: DeviceSpec = {
  id: 'huawei',
  name: '华为健康',
  brand: 'Huawei',
  logo: '🔴',
  authMethod: 'account_proxy',
  description: '支持华为手表/手环全系，通过账号授权代理同步（华为未开放公共 API）',
  proxyConfig: {
    endpoints: {
      login: '/api/huawei/login',
      sleepList: '/api/huawei/sleep',
      profile: '/api/huawei/profile',
    },
    proxyRepos: [
      { name: 'huawei-health-proxy (Node.js)', url: 'https://github.com/example/huawei-health-proxy' },
    ],
  },
};

export const huaweiAdapter: DeviceAdapter = {
  spec: SPEC,

  async testConnection(conn) {
    const proxy = conn.proxySettings!.proxyUrl.replace(/\/$/, '');
    const headers = await buildAuthHeaders(conn);
    const res = await fetch(`${proxy}${SPEC.proxyConfig!.endpoints.profile}`, { headers });
    if (!res.ok) throw new Error(`华为代理连接失败 (${res.status})，请检查代理地址和凭证`);
    const d = await res.json();
    return d.displayName ?? d.account ?? '华为用户';
  },

  async fetchSleep({ startDate, endDate, connection }: SyncOptions): Promise<RawSleepEntry[]> {
    const proxy = connection.proxySettings!.proxyUrl.replace(/\/$/, '');
    const headers = await buildAuthHeaders(connection);
    const res = await fetch(
      `${proxy}${SPEC.proxyConfig!.endpoints.sleepList}?start=${startDate}&end=${endDate}`,
      { headers }
    );
    if (!res.ok) throw new Error(`华为睡眠数据获取失败 (${res.status})`);
    const data: HuaweiSleepRecord[] = await res.json();

    return data.map((r): RawSleepEntry => {
      // 华为睡眠评分 0-100，标准化为 1-5
      const q = r.sleepScore != null ? Math.max(1, Math.min(5, Math.ceil(r.sleepScore / 20))) : 3;
      return {
        startTime: r.startTime,
        endTime: r.endTime,
        durationMinutes: Math.round(r.totalSleepTime / 60),
        qualityScore: q,
        stages: [
          { name: 'deep', durationMinutes: Math.round((r.deepSleepTime ?? 0) / 60) },
          { name: 'light', durationMinutes: Math.round((r.lightSleepTime ?? 0) / 60) },
          { name: 'rem', durationMinutes: Math.round((r.remSleepTime ?? 0) / 60) },
          { name: 'awake', durationMinutes: Math.round((r.wakeTime ?? 0) / 60) },
        ],
        heartRateAvg: r.averageHeartRate,
        source: 'huawei',
      };
    });
  },
};

// ── helpers ──────────────────────────────────────

async function buildAuthHeaders(conn: DeviceConnection): Promise<HeadersInit> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (conn.proxySettings?.encryptedCredentials) {
    const creds = await decryptCredentials(conn.proxySettings.encryptedCredentials);
    // Pass as a signed bearer so the proxy can authenticate with Huawei on behalf of user
    headers['X-Device-Account'] = creds.username;
    headers['X-Device-Token'] = creds.password; // proxy exchanges this for session
  }
  return headers;
}

interface HuaweiSleepRecord {
  startTime: string;
  endTime: string;
  totalSleepTime: number; // seconds
  deepSleepTime?: number;
  lightSleepTime?: number;
  remSleepTime?: number;
  wakeTime?: number;
  sleepScore?: number; // 0-100
  averageHeartRate?: number;
}
