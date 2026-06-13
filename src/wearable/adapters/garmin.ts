import type { DeviceAdapter, DeviceSpec, DeviceConnection, OAuthTokens, RawSleepEntry, SyncOptions } from '../types';
import { generatePKCE, buildOAuthUrl } from '../oauth';

// Garmin Health API — requires partner approval for production;
// Developer/sandbox access is available at connect.garmin.com/developer
const SPEC: DeviceSpec = {
  id: 'garmin',
  name: 'Garmin Connect',
  brand: 'Garmin',
  logo: '🟢',
  authMethod: 'oauth2_pkce',
  description: '支持 Garmin Fenix、Forerunner、Venu 等系列，官方 Health API',
  oauthConfig: {
    authUrl: 'https://connect.garmin.com/oauth2/authorize',
    tokenUrl: 'https://connect.garmin.com/oauth2/token',
    clientId: '',
    scopes: ['SLEEP', 'HEART_RATE', 'ACTIVITY'],
    redirectPath: '/oauth/garmin',
  },
};

const API = 'https://apis.garmin.com/wellness-api/rest';

export const garminAdapter: DeviceAdapter = {
  spec: SPEC,

  async initiateOAuth(clientId, redirectUri) {
    const { verifier, challenge } = await generatePKCE();
    sessionStorage.setItem('pkce_verifier_garmin', verifier);
    return buildOAuthUrl(SPEC.oauthConfig!.authUrl, {
      client_id: clientId,
      response_type: 'code',
      scope: SPEC.oauthConfig!.scopes.join(' '),
      redirect_uri: redirectUri,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
  },

  async exchangeCode(code, codeVerifier, clientId, redirectUri) {
    const res = await fetch(SPEC.oauthConfig!.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, grant_type: 'authorization_code', code, code_verifier: codeVerifier, redirect_uri: redirectUri }),
    });
    if (!res.ok) throw new Error('Garmin token exchange failed');
    const d = await res.json();
    return { accessToken: d.access_token, refreshToken: d.refresh_token, expiresAt: Date.now() + d.expires_in * 1000 };
  },

  async refreshTokens(tokens, clientId) {
    const res = await fetch(SPEC.oauthConfig!.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, grant_type: 'refresh_token', refresh_token: tokens.refreshToken! }),
    });
    if (!res.ok) throw new Error('Garmin token refresh failed');
    const d = await res.json();
    return { ...tokens, accessToken: d.access_token, expiresAt: Date.now() + d.expires_in * 1000 };
  },

  async testConnection(conn) {
    const res = await fetch(`${API}/user/id`, { headers: { Authorization: `Bearer ${conn.tokens!.accessToken}` } });
    if (!res.ok) throw new Error('Garmin profile fetch failed');
    const d = await res.json();
    return d.displayName ?? d.userId;
  },

  async fetchSleep({ startDate, endDate, connection }: SyncOptions): Promise<RawSleepEntry[]> {
    // Garmin Wellness API: epoch-based date range
    const start = Math.floor(new Date(startDate).getTime() / 1000);
    const end = Math.floor(new Date(endDate + 'T23:59:59').getTime() / 1000);
    const res = await fetch(
      `${API}/sleeps?uploadStartTimeInSeconds=${start}&uploadEndTimeInSeconds=${end}`,
      { headers: { Authorization: `Bearer ${connection.tokens!.accessToken}` } }
    );
    if (!res.ok) throw new Error(`Garmin sleep fetch failed: ${res.status}`);
    const data = await res.json();

    return (data ?? []).map((s: any): RawSleepEntry => {
      const totalMin = Math.round((s.durationInSeconds ?? 0) / 60);
      // Garmin quality: 0-5 (FAIR=1, GOOD=2, EXCELLENT=3 etc.)
      const qualityMap: Record<string, number> = { POOR: 1, FAIR: 2, AVERAGE: 3, GOOD: 4, EXCELLENT: 5 };
      return {
        startTime: new Date((s.startTimeInSeconds ?? 0) * 1000).toISOString(),
        endTime: new Date(((s.startTimeInSeconds ?? 0) + (s.durationInSeconds ?? 0)) * 1000).toISOString(),
        durationMinutes: totalMin,
        qualityScore: qualityMap[s.overallSleepScore?.qualityRating] ?? 3,
        stages: s.sleepLevelsMap
          ? [
              { name: 'deep', durationMinutes: Math.round((s.sleepLevelsMap.deep?.reduce((a: number, b: any) => a + b.endTimeInSeconds - b.startTimeInSeconds, 0) ?? 0) / 60) },
              { name: 'light', durationMinutes: Math.round((s.sleepLevelsMap.light?.reduce((a: number, b: any) => a + b.endTimeInSeconds - b.startTimeInSeconds, 0) ?? 0) / 60) },
              { name: 'rem', durationMinutes: Math.round((s.sleepLevelsMap.rem?.reduce((a: number, b: any) => a + b.endTimeInSeconds - b.startTimeInSeconds, 0) ?? 0) / 60) },
              { name: 'awake', durationMinutes: Math.round((s.sleepLevelsMap.awake?.reduce((a: number, b: any) => a + b.endTimeInSeconds - b.startTimeInSeconds, 0) ?? 0) / 60) },
            ]
          : undefined,
        heartRateAvg: s.averageHeartRate,
        source: 'garmin',
      };
    });
  },
};
