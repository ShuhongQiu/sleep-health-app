import type { SleepRecord } from '../types';

// ──────────────────────────────────────────────
//  Device Registry Types
// ──────────────────────────────────────────────

export type AuthMethod = 'oauth2_pkce' | 'account_proxy' | 'file_import';

export interface DeviceSpec {
  id: string;
  name: string;
  brand: string;
  logo: string; // emoji fallback
  authMethod: AuthMethod;
  description: string;
  /** OAuth only */
  oauthConfig?: OAuthConfig;
  /** Proxy method only */
  proxyConfig?: ProxyEndpointConfig;
  /** File import only */
  fileImportConfig?: FileImportConfig;
}

export interface OAuthConfig {
  authUrl: string;
  tokenUrl: string;
  clientId: string; // user fills this in settings
  scopes: string[];
  redirectPath: string;
}

export interface ProxyEndpointConfig {
  /** Endpoints the proxy must implement */
  endpoints: {
    login: string;
    sleepList: string;
    profile: string;
  };
  /** Example open-source proxy implementations */
  proxyRepos: { name: string; url: string }[];
}

export interface FileImportConfig {
  accept: string; // e.g. ".xml,.zip"
  format: 'apple_health_xml' | 'fitbit_json' | 'garmin_fit';
  instructions: string;
}

// ──────────────────────────────────────────────
//  Connection & Sync State
// ──────────────────────────────────────────────

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface DeviceConnection {
  deviceId: string;
  status: ConnectionStatus;
  connectedAt?: string;
  lastSyncAt?: string;
  displayName?: string; // user's account name on device platform
  error?: string;
  /** OAuth tokens (encrypted at rest) */
  tokens?: OAuthTokens;
  /** Proxy settings */
  proxySettings?: ProxySettings;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // unix ms
  userId?: string;
}

export interface ProxySettings {
  proxyUrl: string; // e.g. https://my-proxy.example.com
  /** Encrypted with a key derived from a user passphrase */
  encryptedCredentials?: string;
  /** Whether to use session-only credentials (never persisted) */
  sessionOnly: boolean;
}

// ──────────────────────────────────────────────
//  Raw Sleep Data from Devices
// ──────────────────────────────────────────────

export interface RawSleepEntry {
  startTime: string; // ISO 8601
  endTime: string;
  durationMinutes: number;
  /** 1-5 normalized from device-specific scale */
  qualityScore?: number;
  stages?: SleepStage[];
  heartRateAvg?: number;
  source: string; // device id
}

export interface SleepStage {
  name: 'deep' | 'light' | 'rem' | 'awake';
  durationMinutes: number;
}

// ──────────────────────────────────────────────
//  Adapter Interface (implement per device)
// ──────────────────────────────────────────────

export interface SyncOptions {
  startDate: string; // YYYY-MM-DD
  endDate: string;
  connection: DeviceConnection;
}

export interface SyncResult {
  success: boolean;
  records: SleepRecord[];
  rawEntries: RawSleepEntry[];
  error?: string;
  synced: number;
  skipped: number; // already in local DB
}

export interface DeviceAdapter {
  spec: DeviceSpec;
  /** Initiate OAuth flow — opens a popup */
  initiateOAuth?(clientId: string, redirectUri: string): Promise<string>;
  /** Exchange code for tokens after OAuth redirect */
  exchangeCode?(code: string, codeVerifier: string, clientId: string, redirectUri: string): Promise<OAuthTokens>;
  /** Refresh OAuth tokens */
  refreshTokens?(tokens: OAuthTokens, clientId: string): Promise<OAuthTokens>;
  /** Test connection & return user display name */
  testConnection(connection: DeviceConnection): Promise<string>;
  /** Fetch and return normalized sleep records */
  fetchSleep(options: SyncOptions): Promise<RawSleepEntry[]>;
}
