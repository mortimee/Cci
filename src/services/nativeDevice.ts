import { Capacitor, registerPlugin } from '@capacitor/core';
import type { DeviceProfile } from '../types/activity';

export interface DeviceActivityPluginInterface {
  hasUsagePermission(): Promise<{ granted: boolean }>;
  openUsageAccessSettings(): Promise<{ opened: boolean }>;
  openAppInfo(options: { packageName: string }): Promise<{ opened: boolean }>;
  killBackgroundApp(options: { packageName: string }): Promise<{ success: boolean; packageName: string }>;
  killAllBackground(options?: { excludePackages?: string[] }): Promise<{ attempted: number; skipped: number }>;
  getDeviceSnapshot(): Promise<DeviceProfile>;
}

const DeviceActivity = registerPlugin<DeviceActivityPluginInterface>('DeviceActivity');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function fetchRealDeviceSnapshot(): Promise<DeviceProfile> {
  return DeviceActivity.getDeviceSnapshot();
}

export async function checkUsageAccess(): Promise<boolean> {
  const res = await DeviceActivity.hasUsagePermission();
  return Boolean(res.granted);
}

export async function openUsageAccessSettings(): Promise<void> {
  await DeviceActivity.openUsageAccessSettings();
}

export async function openNativeAppInfo(packageName: string): Promise<void> {
  await DeviceActivity.openAppInfo({ packageName });
}

export async function killNativeBackgroundApp(packageName: string): Promise<void> {
  await DeviceActivity.killBackgroundApp({ packageName });
}

export async function killAllNativeBackground(excludePackages: string[] = []): Promise<{
  attempted: number;
  skipped: number;
}> {
  return DeviceActivity.killAllBackground({ excludePackages });
}
