export type AppCategory =
  | 'Social'
  | 'Media'
  | 'Messaging'
  | 'Productivity'
  | 'Navigation'
  | 'Finance'
  | 'Shopping'
  | 'Health'
  | 'Gaming'
  | 'System';

export type ProcessState = 'running' | 'cached' | 'idle' | 'stopped';

export type AppIconKey =
  | 'camera'
  | 'video'
  | 'music'
  | 'message'
  | 'mail'
  | 'map'
  | 'globe'
  | 'wallet'
  | 'bag'
  | 'heart'
  | 'gamepad'
  | 'calendar'
  | 'cloud'
  | 'phone'
  | 'clock'
  | 'radio'
  | 'shield'
  | 'file'
  | 'image'
  | 'settings';

export type ActivityEventType =
  | 'launch'
  | 'background_sync'
  | 'location'
  | 'media'
  | 'notification'
  | 'network'
  | 'sensor';

export interface BackgroundProcess {
  id: string;
  pid: number;
  name: string;
  serviceType: string;
  description: string;
  state: ProcessState;
  ramMb: number;
  cpuPercent: number;
  wakeLocks: number;
  runningMinutes: number;
  protected: boolean;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  minutesAgo: number;
  type: ActivityEventType;
  title: string;
  detail: string;
  durationSec: number;
  dataKb: number;
}

export interface AppActivity {
  id: string;
  name: string;
  packageName: string;
  version: string;
  category: AppCategory;
  icon: AppIconKey;
  accentTone: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate' | 'cyan' | 'orange';
  foregroundMinutes: number;
  backgroundMinutes: number;
  screenOffMinutes: number;
  weeklyMinutes: number[]; // Mon - Sun
  batteryPercent: number;
  cacheMb: number;
  dataMb: number;
  lastOpenedMinutesAgo: number;
  backgroundRestricted: boolean;
  exemptFromClearAll: boolean;
  isSystem: boolean;
  isLaunchable?: boolean;
  clearedAt?: string;
  processes: BackgroundProcess[];
  events: ActivityEvent[];
}

export interface HourlyUsagePoint {
  hour: number;
  label: string;
  foregroundMin: number;
  backgroundMin: number;
}

export interface DeviceProfile {
  id: string;
  name: string;
  manufacturer?: string;
  model?: string;
  osVersion: string;
  totalRamMb: number;
  osReservedRamMb: number;
  availableRamMb?: number;
  storageTotalGb: number;
  batteryLevel: number;
  lastSyncedLabel: string;
  isRealDevice?: boolean;
  usageAccessGranted?: boolean;
  hourlyUsage?: HourlyUsagePoint[];
  apps: AppActivity[];
}

export interface ClearedLogEntry {
  id: string;
  timestamp: string;
  deviceName: string;
  scope: 'all' | 'bulk' | 'app' | 'process' | 'event';
  targetLabel: string;
  summary: string;
  processesStopped: number;
  eventsCleared: number;
  cacheFreedMb: number;
  ramFreedMb: number;
}

export interface ClearOptions {
  stopProcesses: boolean;
  clearHistory: boolean;
  clearCache: boolean;
  includeExempt: boolean;
}

export type NavView = 'overview' | 'apps' | 'processes' | 'history';

export type AppStatusLabel = 'Running' | 'Background' | 'Cached' | 'Idle' | 'Stopped' | 'Cleared';
