import type { DeviceAdapter, DeviceSpec, DeviceConnection, OAuthTokens, RawSleepEntry, SyncOptions } from '../types';
import { generatePKCE, buildOAuthUrl } from '../oauth';

const SPEC: DeviceSpec = {
  id: 'fitbit',
  name: 'Fitbit',
  brand: 'Google',
  logo: '🟦',
  authMethod: 'oauth2_pkce',
  description: '支持 Fitbit Charge、Sense、Versa 等全系设备，官方开放 API',
  oauthConfig: {
    authUrl: 'https://www.fitbit.com/oauth2/authorize',
    tokenUrl: 'https://api.fitbit.com/oauth2/token',
    clientId: '',
    scopes: ['sleep', 'heartrate', 'activity', 'profile'],
    redirectPath: '/oauth/fitbit',
  },
};

const API = 'https://api.fitbit.com';

export const fitbitAdapter: DeviceAdapter = {
  spec: SPEC,

  async initiateOAuth(clientId, redirectUri) {
    const { verifier, challenge } = await generatePKCE();
    const url = buildOAuthUrl(SPEC.oauthConfig!.authUrl, {
      client_id: clientId,
      response_type: 'code',
      scope: SPEC.oauthConfig!.scopes.join(' '),
      redirect_uri: redirectUri,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    sessionStorage.setItem('pkce_verifier_fitbit', verifier);
    return url;
  },

  async exchangeCode(code, codeVerifier, clientId, redirectUri) {
    const res = await fetch(SPEC.oauthConfig!.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      }),
    });
    if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
    const data = await res.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
      userId: data.user_id,
    };
  },

  async refreshTokens(tokens, clientId) {
    const res = await fetch(SPEC.oauthConfig!.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: tokens.refreshToken!,
      }),
    });
    if (!res.ok) throw new Error('Token refresh failed');
    const data = await res.json();
    return { ...tokens, accessToken: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  },

  async testConnection(conn) {
    const res = await fetch(`${API}/1/user/-/profile.json`, {
      headers: { Authorization: `Bearer ${conn.tokens!.accessToken}` },
    });
    if (!res.ok) throw new Error('Profile fetch failed');
    const data = await res.json();
    return data.user.displayName ?? data.user.fullName;
  },

  async fetchSleep({ startDate, endDate, connection }: SyncOptions): Promise<RawSleepEntry[]> {
    const token = connection.tokens!.accessToken;
    const res = await fetch(
      `${API}/1.2/user/-/sleep/date/${startDate}/${endDate}.json`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error(`Fitbit sleep fetch failed: ${res.status}`);
    const data = await res.json();

    return (data.sleep ?? []).map((s: any): RawSleepEntry => {
      const efficiency = s.efficiency ?? 80;
      return {
        startTime: s.startTime,
        endTime: s.endTime,
        durationMinutes: Math.round(s.duration / 60000),
        qualityScore: Math.round((efficiency / 100) * 4) + 1, // map 0-100 → 1-5
        stages: s.levels?.summary
          ? [
              { name: 'deep', durationMinutes: s.levels.summary.deep?.minutes ?? 0 },
              { name: 'light', durationMinutes: s.levels.summary.light?.minutes ?? 0 },
              { name: 'rem', durationMinutes: s.levels.summary.rem?.minutes ?? 0 },
              { name: 'awake', durationMinutes: s.levels.summary.wake?.minutes ?? 0 },
            ]
          : undefined,
        source: 'fitbit',
      };
    });
  },
};
