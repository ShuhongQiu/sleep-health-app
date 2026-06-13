import { useState, useRef } from 'react';
import { Wifi, WifiOff, RefreshCw, Trash2, ChevronRight, Upload, ExternalLink, Shield, Info, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import { DEVICE_ADAPTERS } from '../wearable/registry';
import { getConnections, saveConnection, removeConnection } from '../wearable/storage';
import { syncDevice } from '../wearable/sync';
import { encryptCredentials } from '../wearable/crypto';
import { parseAppleHealthXml } from '../wearable/adapters/apple';
import { saveSleepRecord } from '../utils/storage';
import { generateId } from '../utils/helpers';
import type { DeviceConnection } from '../wearable/types';

type ModalState =
  | { type: 'none' }
  | { type: 'oauth'; deviceId: string }
  | { type: 'proxy'; deviceId: string }
  | { type: 'apple' }
  | { type: 'sync'; deviceId: string }
  | { type: 'result'; deviceId: string; synced: number; skipped: number; error?: string };

export default function WearablePage() {
  const [connections, setConnections] = useState<Record<string, DeviceConnection>>(getConnections);
  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [busy, setBusy] = useState(false);
  const [syncDates, setSyncDates] = useState({ start: thirtyDaysAgo(), end: today() });
  const fileRef = useRef<HTMLInputElement>(null);

  const refreshConns = () => setConnections(getConnections());

  const handleDisconnect = (deviceId: string) => {
    if (!confirm(`确认断开 ${DEVICE_ADAPTERS[deviceId].spec.name}？`)) return;
    removeConnection(deviceId);
    refreshConns();
  };

  const handleSync = async (deviceId: string) => {
    const conn = connections[deviceId];
    if (!conn) return;
    setBusy(true);
    try {
      const result = await syncDevice(deviceId, conn, syncDates.start, syncDates.end);
      // Update lastSyncAt
      saveConnection({ ...conn, lastSyncAt: new Date().toISOString() });
      refreshConns();
      setModal({ type: 'result', deviceId, synced: result.synced, skipped: result.skipped, error: result.error });
    } finally {
      setBusy(false);
    }
  };

  const handleAppleFile = async (file: File) => {
    setBusy(true);
    try {
      const entries = await parseAppleHealthXml(file);
      let synced = 0;
      for (const e of entries) {
        const date = e.startTime.split('T')[0];
        if (date >= syncDates.start && date <= syncDates.end) {
          const start = new Date(e.startTime);
          const end = new Date(e.endTime);
          saveSleepRecord({
            id: generateId(),
            date,
            bedtime: `${String(start.getHours()).padStart(2,'0')}:${String(start.getMinutes()).padStart(2,'0')}`,
            wakeTime: `${String(end.getHours()).padStart(2,'0')}:${String(end.getMinutes()).padStart(2,'0')}`,
            duration: e.durationMinutes,
            quality: (Math.max(1, Math.min(5, e.qualityScore ?? 3))) as 1|2|3|4|5,
            notes: `[Apple Watch] ${formatStages(e.stages)}`,
            createdAt: new Date().toISOString(),
          });
          synced++;
        }
      }
      saveConnection({ deviceId: 'apple', status: 'connected', connectedAt: new Date().toISOString(), lastSyncAt: new Date().toISOString(), displayName: 'Apple Watch' });
      refreshConns();
      setModal({ type: 'result', deviceId: 'apple', synced, skipped: entries.length - synced });
    } catch (e: any) {
      setModal({ type: 'result', deviceId: 'apple', synced: 0, skipped: 0, error: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">穿戴设备同步</h1>
      </div>

      {/* Sync Date Range */}
      <div className="card wearable-date-bar">
        <span className="stat-label">同步时间范围</span>
        <div className="wearable-date-inputs">
          <input type="date" value={syncDates.start} onChange={(e) => setSyncDates({ ...syncDates, start: e.target.value })} />
          <span>至</span>
          <input type="date" value={syncDates.end} onChange={(e) => setSyncDates({ ...syncDates, end: e.target.value })} />
        </div>
      </div>

      {/* Device List */}
      <div className="device-list">
        {Object.values(DEVICE_ADAPTERS).map((adapter) => {
          const { spec } = adapter;
          const conn = connections[spec.id];
          const connected = conn?.status === 'connected';
          return (
            <div key={spec.id} className={`device-card ${connected ? 'connected' : ''}`}>
              <div className="device-logo">{spec.logo}</div>
              <div className="device-info">
                <div className="device-name">{spec.name}</div>
                <div className="device-brand">{spec.brand}</div>
                <div className="device-desc">{spec.description}</div>
                {connected && (
                  <div className="device-meta">
                    <Wifi size={12} />
                    {conn.displayName && <span>{conn.displayName}</span>}
                    {conn.lastSyncAt && <span>上次同步 {new Date(conn.lastSyncAt).toLocaleDateString('zh-CN')}</span>}
                  </div>
                )}
              </div>
              <div className="device-actions">
                <MethodBadge method={spec.authMethod} />
                {connected ? (
                  <div className="device-btns">
                    <button className="btn-primary sm" onClick={() => handleSync(spec.id)} disabled={busy}>
                      {busy ? <Loader size={14} className="spin" /> : <RefreshCw size={14} />}
                      同步
                    </button>
                    <button className="icon-btn danger" onClick={() => handleDisconnect(spec.id)}><Trash2 size={15} /></button>
                  </div>
                ) : (
                  <button
                    className="btn-secondary sm connect-btn"
                    onClick={() => {
                      if (spec.authMethod === 'oauth2_pkce') setModal({ type: 'oauth', deviceId: spec.id });
                      else if (spec.authMethod === 'account_proxy') setModal({ type: 'proxy', deviceId: spec.id });
                      else if (spec.id === 'apple') fileRef.current?.click();
                    }}
                  >
                    连接 <ChevronRight size={14} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Hidden file input for Apple */}
      <input
        ref={fileRef}
        type="file"
        accept=".xml"
        style={{ display: 'none' }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleAppleFile(f); e.target.value = ''; }}
      />

      {/* OAuth Modal */}
      {modal.type === 'oauth' && (
        <OAuthModal deviceId={modal.deviceId} onClose={() => setModal({ type: 'none' })} onConnected={refreshConns} />
      )}

      {/* Proxy Modal */}
      {modal.type === 'proxy' && (
        <ProxyModal deviceId={modal.deviceId} onClose={() => setModal({ type: 'none' })} onConnected={refreshConns} />
      )}

      {/* Result Modal */}
      {modal.type === 'result' && (
        <div className="modal-overlay" onClick={() => setModal({ type: 'none' })}>
          <div className="modal result-modal" onClick={(e) => e.stopPropagation()}>
            {modal.error ? (
              <>
                <AlertCircle size={40} color="#ef4444" />
                <h2>同步失败</h2>
                <p className="result-error">{modal.error}</p>
              </>
            ) : (
              <>
                <CheckCircle size={40} color="#22c55e" />
                <h2>同步完成</h2>
                <div className="result-stats">
                  <div><span className="stat-value">{modal.synced}</span><span className="stat-label">条新记录</span></div>
                  <div><span className="stat-value">{modal.skipped}</span><span className="stat-label">条已跳过</span></div>
                </div>
              </>
            )}
            <button className="btn-primary" onClick={() => setModal({ type: 'none' })}>确定</button>
          </div>
        </div>
      )}

      {/* Privacy Notice */}
      <div className="card privacy-notice">
        <Shield size={16} color="#818cf8" />
        <div>
          <strong>隐私保护说明</strong>
          <p>账号凭证经 AES-256-GCM 加密后仅存储在您的浏览器本地，不会上传至任何服务器。代理服务器由您自行控制，健康数据全程不经过第三方。</p>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────

function MethodBadge({ method }: { method: string }) {
  const map: Record<string, { label: string; color: string }> = {
    oauth2_pkce: { label: 'OAuth2 官方', color: '#22c55e' },
    account_proxy: { label: '账号代理', color: '#fbbf24' },
    file_import: { label: '文件导入', color: '#818cf8' },
  };
  const { label, color } = map[method] ?? { label: method, color: '#94a3b8' };
  return <span className="method-badge" style={{ background: color + '20', color }}>{label}</span>;
}

function OAuthModal({ deviceId, onClose, onConnected }: { deviceId: string; onClose: () => void; onConnected: () => void }) {
  const adapter = DEVICE_ADAPTERS[deviceId];
  const [clientId, setClientId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleConnect = async () => {
    if (!clientId.trim()) { setError('请填写 Client ID'); return; }
    setBusy(true);
    try {
      const redirectUri = `${location.origin}/oauth/${deviceId}`;
      const url = await adapter.initiateOAuth!(clientId.trim(), redirectUri);
      // Open OAuth popup
      const popup = window.open(url, 'oauth', 'width=600,height=700');
      // Listen for redirect message
      const handler = async (e: MessageEvent) => {
        if (e.origin !== location.origin) return;
        if (e.data?.type !== 'oauth_callback' || e.data?.deviceId !== deviceId) return;
        window.removeEventListener('message', handler);
        popup?.close();
        try {
          const verifier = sessionStorage.getItem(`pkce_verifier_${deviceId}`) ?? '';
          const tokens = await adapter.exchangeCode!(e.data.code, verifier, clientId, redirectUri);
          const conn: DeviceConnection = { deviceId, status: 'connecting', tokens };
          const name = await adapter.testConnection!(conn);
          saveConnection({ ...conn, status: 'connected', displayName: name, connectedAt: new Date().toISOString() });
          onConnected();
          onClose();
        } catch (err: any) {
          setError(err.message);
        } finally {
          setBusy(false);
        }
      };
      window.addEventListener('message', handler);
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-device-header">
          <span className="modal-logo">{adapter.spec.logo}</span>
          <h2>连接 {adapter.spec.name}</h2>
        </div>
        <div className="info-box">
          <Info size={14} />
          <p>需要在 <strong>{adapter.spec.name}</strong> 开发者平台注册应用，获取 Client ID。<br />Redirect URI 设为：<code>{location.origin}/oauth/{deviceId}</code></p>
        </div>
        <div className="form-field">
          <label>Client ID</label>
          <input placeholder={`${adapter.spec.name} 应用的 Client ID`} value={clientId} onChange={(e) => setClientId(e.target.value)} />
        </div>
        {error && <div className="alert alert-warn">{error}</div>}
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>取消</button>
          <button className="btn-primary" onClick={handleConnect} disabled={busy}>
            {busy ? <Loader size={14} className="spin" /> : <ExternalLink size={14} />}
            授权登录
          </button>
        </div>
      </div>
    </div>
  );
}

function ProxyModal({ deviceId, onClose, onConnected }: { deviceId: string; onClose: () => void; onConnected: () => void }) {
  const adapter = DEVICE_ADAPTERS[deviceId];
  const [proxyUrl, setProxyUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sessionOnly, setSessionOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleConnect = async () => {
    if (!proxyUrl.trim()) { setError('请填写代理服务器地址'); return; }
    if (!username.trim() || !password.trim()) { setError('请填写账号和密码'); return; }
    setBusy(true);
    setError('');
    try {
      const encrypted = await encryptCredentials({ username, password });
      const conn: DeviceConnection = {
        deviceId,
        status: 'connecting',
        proxySettings: { proxyUrl: proxyUrl.trim(), encryptedCredentials: encrypted, sessionOnly },
      };
      const name = await adapter.testConnection(conn);
      saveConnection({ ...conn, status: 'connected', displayName: name, connectedAt: new Date().toISOString() });
      onConnected();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-device-header">
          <span className="modal-logo">{adapter.spec.logo}</span>
          <h2>连接 {adapter.spec.name}</h2>
        </div>

        <div className="info-box warning">
          <Info size={14} />
          <div>
            <p>需要先部署代理服务器，推荐开源实现：</p>
            {adapter.spec.proxyConfig?.proxyRepos.map((r) => (
              <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="proxy-repo-link">
                <ExternalLink size={12} /> {r.name}
              </a>
            ))}
          </div>
        </div>

        <div className="form-field">
          <label>代理服务器地址</label>
          <input placeholder="https://your-proxy.example.com" value={proxyUrl} onChange={(e) => setProxyUrl(e.target.value)} />
        </div>
        <div className="form-field">
          <label>{adapter.spec.name} 账号（手机号/邮箱）</label>
          <input placeholder="账号" value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div className="form-field">
          <label>密码</label>
          <input type="password" placeholder="密码" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <label className="toggle-label">
          <input type="checkbox" checked={sessionOnly} onChange={(e) => setSessionOnly(e.target.checked)} />
          仅本次会话（关闭浏览器后自动清除凭证，更安全）
        </label>
        <div className="security-note">
          <Shield size={13} />
          <span>密码经 AES-256-GCM 加密后仅存储在本地浏览器</span>
        </div>
        {error && <div className="alert alert-warn">{error}</div>}
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>取消</button>
          <button className="btn-primary" onClick={handleConnect} disabled={busy}>
            {busy ? <Loader size={14} className="spin" /> : <Wifi size={14} />}
            连接测试
          </button>
        </div>
      </div>
    </div>
  );
}

// ── helpers ───────────────────────────────────────────────────────

function today() { return new Date().toISOString().split('T')[0]; }
function thirtyDaysAgo() {
  const d = new Date(); d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
}
function formatStages(stages?: { name: string; durationMinutes: number }[]): string {
  if (!stages) return '';
  return stages.filter((s) => s.durationMinutes > 0)
    .map((s) => `${({ deep:'深睡', light:'浅睡', rem:'REM', awake:'清醒' } as any)[s.name]}${s.durationMinutes}分`)
    .join(' ');
}
