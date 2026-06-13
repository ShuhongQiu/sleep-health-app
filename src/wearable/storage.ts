import type { DeviceConnection } from './types';

const KEY = 'wearable_connections';

export function getConnections(): Record<string, DeviceConnection> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function getConnection(deviceId: string): DeviceConnection | null {
  return getConnections()[deviceId] ?? null;
}

export function saveConnection(conn: DeviceConnection): void {
  const all = getConnections();
  all[conn.deviceId] = conn;
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function removeConnection(deviceId: string): void {
  const all = getConnections();
  delete all[deviceId];
  localStorage.setItem(KEY, JSON.stringify(all));
}
