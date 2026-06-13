import { fitbitAdapter } from './adapters/fitbit';
import { garminAdapter } from './adapters/garmin';
import { huaweiAdapter } from './adapters/huawei';
import { xiaomiAdapter } from './adapters/xiaomi';
import { samsungAdapter } from './adapters/samsung';
import { appleAdapter } from './adapters/apple';
import type { DeviceAdapter } from './types';

export const DEVICE_ADAPTERS: Record<string, DeviceAdapter> = {
  fitbit: fitbitAdapter,
  garmin: garminAdapter,
  huawei: huaweiAdapter,
  xiaomi: xiaomiAdapter,
  samsung: samsungAdapter,
  apple: appleAdapter,
};

export function getAdapter(deviceId: string): DeviceAdapter | undefined {
  return DEVICE_ADAPTERS[deviceId];
}
