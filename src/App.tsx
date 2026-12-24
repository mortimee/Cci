import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Moon, RefreshCw, ShieldCheck, Sun } from 'lucide-react';
import { AppDetailDrawer } from './components/AppDetailDrawer';
import { AppsView } from './components/AppsView';
import { ClearModal } from './components/ClearModal';
import { HistoryView } from './components/HistoryView';
import { OverviewView } from './components/OverviewView';
import { ProcessesView } from './components/ProcessesView';
import { Sidebar } from './components/Sidebar';
import { ToastBar, type ToastMessage } from './components/ToastBar';
import { createInitialDevices } from './data/mockDevices';
import {
  fetchRealDeviceSnapshot,
  isNativeAndroid,
  killAllNativeBackground,
  killNativeBackgroundApp,
  openNativeAppInfo,
  openUsageAccessSettings,
} from './services/nativeDevice';
import type {
  AppActivity,
  ClearOptions,
  ClearedLogEntry,
  DeviceProfile,
  NavView,
} from './types/activity';
import { formatClockTimestamp, formatMb, getAppActiveProcessCount } from './utils/format';

const STORAGE_KEY_DEVICES = 'clearline_devices_v1';
const STORAGE_KEY_LOG = 'clearline_cleared_log_v1';
const STORAGE_KEY_DEVICE_ID = 'clearline_active_device_v1';
const STORAGE_KEY_THEME = 'clearline_theme_v1';

const VIEW_META: Record<NavView, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Daily screen time, memory footprint, and top active apps.',
  },
  apps: {
    title: 'All Applications',
    subtitle: 'User and system apps with usage time, cache size, and activity details.',
  },
  processes: {
    title: 'Background Processes',
    subtitle: 'Inspect running app and system services and terminate background tasks.',
  },
  history: {
    title: 'Cleared Log',
    subtitle: 'Audit trail of cleared app caches, timelines, and stopped processes.',
  },
};

function createPlaceholderAndroidDevice(): DeviceProfile {
  return {
    id: 'android-device',
    name: 'Android Device',
    osVersion: 'Reading device...',
    totalRamMb: 4096,
    osReservedRamMb: 0,
    availableRamMb: 4096,
    storageTotalGb: 128,
    batteryLevel: 100,
    lastSyncedLabel: 'Scanning...',
    isRealDevice: true,
    usageAccessGranted: false,
    apps: [],
  };
}

function loadInitialDevices(nativeMode: boolean): DeviceProfile[] {
  if (nativeMode) {
    return [createPlaceholderAndroidDevice()];
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEVICES);
    if (raw) {
      const parsed = JSON.parse(raw) as DeviceProfile[];
      if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0].apps)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seeded snapshot
  }
  return createInitialDevices();
}

function loadInitialLog(): ClearedLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOG);
    if (raw) {
      const parsed = JSON.parse(raw) as ClearedLogEntry[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function cloneDevices(devices: DeviceProfile[]): DeviceProfile[] {
  return JSON.parse(JSON.stringify(devices)) as DeviceProfile[];
}

export default function App() {
  const nativeAndroid = useMemo(() => isNativeAndroid(), []);
  const [devices, setDevices] = useState<DeviceProfile[]>(() => loadInitialDevices(nativeAndroid));
  const [activeDeviceId, setActiveDeviceId] = useState<string>(() => {
    if (nativeAndroid) return 'android-device';
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DEVICE_ID);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return 'pixel-9-pro';
  });
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [clearedLog, setClearedLog] = useState<ClearedLogEntry[]>(loadInitialLog);
  const [inspectedAppId, setInspectedAppId] = useState<string | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [scanning, setScanning] = useState(nativeAndroid);
  const [scanError, setScanError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) === 'dark';
    } catch {
      return false;
    }
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const undoSnapshotRef = useRef<{ devices: DeviceProfile[]; log: ClearedLogEntry[] } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const inspectedApp = useMemo(
    () => activeDevice.apps.find((a) => a.id === inspectedAppId) ?? null,
    [activeDevice.apps, inspectedAppId],
  );

  const activeProcessCount = useMemo(
    () => activeDevice.apps.reduce((sum, a) => sum + getAppActiveProcessCount(a), 0),
    [activeDevice.apps],
  );

  const showToast = useCallback((message: string, canUndo = false) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5200);
  }, []);

  const loadNativeSnapshot = useCallback(
    async (silent = false) => {
      if (!nativeAndroid) return;
      if (!silent) setScanning(true);
      setScanError(null);
      try {
        const snapshot = await fetchRealDeviceSnapshot();
        setDevices([snapshot]);
        setActiveDeviceId(snapshot.id);
        if (!silent) {
          showToast(
            `Scanned ${snapshot.name}: ${snapshot.apps.length} apps loaded.`,
            false,
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to read device information.';
        setScanError(msg);
      } finally {
        setScanning(false);
      }
    },
    [nativeAndroid, showToast],
  );

  useEffect(() => {
    if (!nativeAndroid) return;
    void loadNativeSnapshot(true);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadNativeSnapshot(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [nativeAndroid, loadNativeSnapshot]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    if (nativeAndroid) return;
    try {
      localStorage.setItem(STORAGE_KEY_DEVICES, JSON.stringify(devices));
    } catch {
      // ignore quota errors
    }
  }, [devices, nativeAndroid]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOG, JSON.stringify(clearedLog));
    } catch {
      // ignore
    }
  }, [clearedLog]);

  useEffect(() => {
    if (nativeAndroid) return;
    try {
      localStorage.setItem(STORAGE_KEY_DEVICE_ID, activeDeviceId);
    } catch {
      // ignore
    }
  }, [activeDeviceId, nativeAndroid]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (clearModalOpen) setClearModalOpen(false);
        else if (inspectedAppId) setInspectedAppId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearModalOpen, inspectedAppId]);

  const commitChange = useCallback(
    (
      updater: (apps: AppActivity[]) => AppActivity[],
      logEntry: Omit<ClearedLogEntry, 'id' | 'timestamp' | 'deviceName'> | null,
      toastText: string,
      allowUndo = true,
    ) => {
      if (allowUndo && !nativeAndroid) {
        undoSnapshotRef.current = {
          devices: cloneDevices(devices),
          log: [...clearedLog],
        };
      }
      const nowLabel = formatClockTimestamp();
      setDevices((prev) =>
        prev.map((d) =>
          d.id === activeDevice.id
            ? {
                ...d,
                lastSyncedLabel: 'Updated just now',
                apps: updater(d.apps),
              }
            : d,
        ),
      );
      if (logEntry) {
        setClearedLog((prev) => [
          {
            ...logEntry,
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: nowLabel,
            deviceName: activeDevice.name,
          },
          ...prev,
        ]);
      }
      showToast(toastText, allowUndo && !nativeAndroid);
    },
    [activeDevice.id, activeDevice.name, clearedLog, devices, nativeAndroid, showToast],
  );

  const handleUndo = () => {
    if (!undoSnapshotRef.current) return;
    setDevices(undoSnapshotRef.current.devices);
    setClearedLog(undoSnapshotRef.current.log);
    undoSnapshotRef.current = null;
    setToast(null);
    showToast('Previous device activity state restored.', false);
  };

  const handleGrantUsageAccess = async () => {
    try {
      await openUsageAccessSettings();
      showToast('Enable Usage Access for Clearline, then return to this app.', false);
    } catch {
      showToast('Open Settings → Apps → Special access → Usage data access.', false);
    }
  };

  const handleOpenAppInfo = async (packageName: string) => {
    if (!nativeAndroid) {
      showToast(`On Android, this opens App Info for ${packageName}.`, false);
      return;
    }
    try {
      await openNativeAppInfo(packageName);
    } catch {
      showToast(`Could not open App Info for ${packageName}.`, false);
    }
  };

  const handleScan = () => {
    if (scanning) return;
    if (nativeAndroid) {
      void loadNativeSnapshot(false);
      return;
    }
    setScanning(true);
    window.setTimeout(() => {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === activeDevice.id
            ? {
                ...d,
                lastSyncedLabel: `Scanned ${new Date().toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`,
              }
            : d,
        ),
      );
      setScanning(false);
      showToast(`Refreshed snapshot for ${activeDevice.name}.`, false);
    }, 380);
  };

  const handleClearAllConfirm = async (options: ClearOptions) => {
    if (nativeAndroid) {
      if (options.stopProcesses) {
        const exclude = options.includeExempt
          ? []
          : activeDevice.apps.filter((a) => a.exemptFromClearAll).map((a) => a.packageName);
        try {
          const res = await killAllNativeBackground(exclude);
          commitChange(
            (apps) =>
              apps.map((app) => {
                if (!options.includeExempt && app.exemptFromClearAll) return app;
                return {
                  ...app,
                  events: options.clearHistory ? [] : app.events,
                  processes: app.processes.map((p) =>
                    p.protected ? p : { ...p, state: 'stopped' as const, wakeLocks: 0 },
                  ),
                };
              }),
            {
              scope: 'all',
              targetLabel: `${res.attempted} apps`,
              summary: `Sent killBackgroundProcesses to ${res.attempted} packages (${res.skipped} skipped).`,
              processesStopped: res.attempted,
              eventsCleared: options.clearHistory
                ? activeDevice.apps.reduce((s, a) => s + a.events.length, 0)
                : 0,
              cacheFreedMb: 0,
              ramFreedMb: 0,
            },
            `Requested background cleanup across ${res.attempted} apps.`,
            false,
          );
          window.setTimeout(() => {
            void loadNativeSnapshot(true);
          }, 800);
        } catch {
          showToast('Unable to terminate background processes.', false);
        }
      }
      return;
    }

    let processesStopped = 0;
    let ramFreedMb = 0;
    let eventsCleared = 0;
    let cacheFreedMb = 0;
    let appsTouched = 0;
    const nowTime = new Date().toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    commitChange(
      (apps) =>
        apps.map((app) => {
          if (!options.includeExempt && app.exemptFromClearAll) return app;
          let changed = false;

          const nextProcesses = options.stopProcesses
            ? app.processes.map((proc) => {
                if (proc.state !== 'stopped' && !proc.protected) {
                  processesStopped += 1;
                  ramFreedMb += proc.ramMb;
                  changed = true;
                  return {
                    ...proc,
                    state: 'stopped' as const,
                    ramMb: 0,
                    cpuPercent: 0,
                    wakeLocks: 0,
                    runningMinutes: 0,
                  };
                }
                return proc;
              })
            : app.processes;

          const nextEvents =
            options.clearHistory && app.events.length > 0
              ? (() => {
                  eventsCleared += app.events.length;
                  changed = true;
                  return [];
                })()
              : app.events;

          const nextCache =
            options.clearCache && app.cacheMb > 0
              ? (() => {
                  cacheFreedMb += app.cacheMb;
                  changed = true;
                  return 0;
                })()
              : app.cacheMb;

          if (changed) appsTouched += 1;

          return {
            ...app,
            processes: nextProcesses,
            events: nextEvents,
            cacheMb: nextCache,
            clearedAt: changed ? nowTime : app.clearedAt,
          };
        }),
      {
        scope: 'all',
        targetLabel: `${appsTouched} applications`,
        summary: `Stopped ${processesStopped} processes, cleared ${eventsCleared} events, reclaimed ${formatMb(cacheFreedMb)} cache.`,
        processesStopped,
        eventsCleared,
        cacheFreedMb,
        ramFreedMb,
      },
      `Cleared ${eventsCleared} events, reclaimed ${formatMb(cacheFreedMb)} cache, and freed ${formatMb(ramFreedMb)} RAM.`,
      true,
    );
  };

  const handleClearApp = (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app) return;
    if (nativeAndroid) {
      void handleOpenAppInfo(app.packageName);
      return;
    }
    const eventsCleared = app.events.length;
    const cacheFreedMb = app.cacheMb;
    if (eventsCleared === 0 && cacheFreedMb === 0) return;
    const nowTime = new Date().toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    commitChange(
      (apps) =>
        apps.map((a) =>
          a.id === appId ? { ...a, events: [], cacheMb: 0, clearedAt: nowTime } : a,
        ),
      {
        scope: 'app',
        targetLabel: app.name,
        summary: `Cleared ${eventsCleared} activity events and ${formatMb(cacheFreedMb)} cache.`,
        processesStopped: 0,
        eventsCleared,
        cacheFreedMb,
        ramFreedMb: 0,
      },
      `Cleared ${app.name}: ${eventsCleared} events and ${formatMb(cacheFreedMb)} cache removed.`,
    );
  };

  const handleClearAppHistory = (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app || app.events.length === 0) return;
    const eventsCleared = app.events.length;
    const nowTime = new Date().toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    commitChange(
      (apps) =>
        apps.map((a) => (a.id === appId ? { ...a, events: [], clearedAt: nowTime } : a)),
      {
        scope: 'app',
        targetLabel: app.name,
        summary: `Cleared ${eventsCleared} activity timeline events.`,
        processesStopped: 0,
        eventsCleared,
        cacheFreedMb: 0,
        ramFreedMb: 0,
      },
      `Cleared ${eventsCleared} activity events for ${app.name}.`,
    );
  };

  const handleClearAppCache = (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app) return;
    if (nativeAndroid) {
      void handleOpenAppInfo(app.packageName);
      return;
    }
    if (app.cacheMb === 0) return;
    const cacheFreedMb = app.cacheMb;

    commitChange(
      (apps) => apps.map((a) => (a.id === appId ? { ...a, cacheMb: 0 } : a)),
      {
        scope: 'app',
        targetLabel: app.name,
        summary: `Reclaimed ${formatMb(cacheFreedMb)} temporary cache.`,
        processesStopped: 0,
        eventsCleared: 0,
        cacheFreedMb,
        ramFreedMb: 0,
      },
      `Cleared ${formatMb(cacheFreedMb)} cache for ${app.name}.`,
    );
  };

  const handleStopApp = async (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app) return;

    if (nativeAndroid) {
      try {
        await killNativeBackgroundApp(app.packageName);
        commitChange(
          (apps) =>
            apps.map((a) =>
              a.id === appId
                ? {
                    ...a,
                    processes: a.processes.map((p) =>
                      p.protected ? p : { ...p, state: 'stopped' as const, wakeLocks: 0 },
                    ),
                  }
                : a,
            ),
          {
            scope: 'app',
            targetLabel: app.name,
            summary: `Killed background processes for ${app.packageName}.`,
            processesStopped: 1,
            eventsCleared: 0,
            cacheFreedMb: 0,
            ramFreedMb: 0,
          },
          `Sent stop signal to ${app.name}. Use Force Stop for full halt.`,
          false,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : `Cannot stop ${app.name}.`, false);
      }
      return;
    }

    if (app.isSystem) return;
    let processesStopped = 0;
    let ramFreedMb = 0;

    for (const p of app.processes) {
      if (p.state !== 'stopped' && !p.protected) {
        processesStopped += 1;
        ramFreedMb += p.ramMb;
      }
    }
    if (processesStopped === 0) return;

    commitChange(
      (apps) =>
        apps.map((a) =>
          a.id === appId
            ? {
                ...a,
                processes: a.processes.map((p) =>
                  p.protected
                    ? p
                    : {
                        ...p,
                        state: 'stopped' as const,
                        ramMb: 0,
                        cpuPercent: 0,
                        wakeLocks: 0,
                        runningMinutes: 0,
                      },
                ),
              }
            : a,
        ),
      {
        scope: 'app',
        targetLabel: app.name,
        summary: `Force-stopped ${processesStopped} background services.`,
        processesStopped,
        eventsCleared: 0,
        cacheFreedMb: 0,
        ramFreedMb,
      },
      `Stopped ${app.name} and freed ${formatMb(ramFreedMb)} RAM.`,
    );
  };

  const handleStopProcess = (appId: string, processId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    const proc = app?.processes.find((p) => p.id === processId);
    if (!app || !proc || proc.protected) return;
    if (nativeAndroid) {
      void handleStopApp(appId);
      return;
    }
    if (proc.state === 'stopped') return;
    const ramFreedMb = proc.ramMb;

    commitChange(
      (apps) =>
        apps.map((a) =>
          a.id === appId
            ? {
                ...a,
                processes: a.processes.map((p) =>
                  p.id === processId
                    ? {
                        ...p,
                        state: 'stopped' as const,
                        ramMb: 0,
                        cpuPercent: 0,
                        wakeLocks: 0,
                        runningMinutes: 0,
                      }
                    : p,
                ),
              }
            : a,
        ),
      {
        scope: 'process',
        targetLabel: `${proc.name} (${app.name})`,
        summary: `Ended PID ${proc.pid} (${proc.serviceType}).`,
        processesStopped: 1,
        eventsCleared: 0,
        cacheFreedMb: 0,
        ramFreedMb,
      },
      `Ended ${proc.name} · freed ${formatMb(ramFreedMb)} RAM.`,
    );
  };

  const handleDeleteEvent = (appId: string, eventId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    const ev = app?.events.find((e) => e.id === eventId);
    if (!app || !ev) return;

    commitChange(
      (apps) =>
        apps.map((a) =>
          a.id === appId ? { ...a, events: a.events.filter((e) => e.id !== eventId) } : a,
        ),
      {
        scope: 'event',
        targetLabel: app.name,
        summary: `Removed event: ${ev.title}.`,
        processesStopped: 0,
        eventsCleared: 1,
        cacheFreedMb: 0,
        ramFreedMb: 0,
      },
      `Removed activity event from ${app.name}.`,
    );
  };

  const handleBulkClear = (appIds: string[]) => {
    if (nativeAndroid) {
      void handleBulkStop(appIds);
      return;
    }
    const idSet = new Set(appIds);
    let eventsCleared = 0;
    let cacheFreedMb = 0;
    const nowTime = new Date().toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    commitChange(
      (apps) =>
        apps.map((a) => {
          if (!idSet.has(a.id)) return a;
          eventsCleared += a.events.length;
          cacheFreedMb += a.cacheMb;
          return { ...a, events: [], cacheMb: 0, clearedAt: nowTime };
        }),
      {
        scope: 'bulk',
        targetLabel: `${appIds.length} selected apps`,
        summary: `Cleared ${eventsCleared} events and ${formatMb(cacheFreedMb)} cache.`,
        processesStopped: 0,
        eventsCleared,
        cacheFreedMb,
        ramFreedMb: 0,
      },
      `Cleared ${appIds.length} apps (${formatMb(cacheFreedMb)} cache removed).`,
    );
  };

  const handleBulkStop = async (appIds: string[]) => {
    if (nativeAndroid) {
      const targetPkgs = activeDevice.apps
        .filter((a) => appIds.includes(a.id) && !a.processes.some((p) => p.protected))
        .map((a) => a.packageName);
      for (const pkg of targetPkgs) {
        try {
          await killNativeBackgroundApp(pkg);
        } catch {
          // continue stopping remaining packages
        }
      }
      commitChange(
        (apps) =>
          apps.map((a) =>
            targetPkgs.includes(a.packageName)
              ? {
                  ...a,
                  processes: a.processes.map((p) =>
                    p.protected ? p : { ...p, state: 'stopped' as const, wakeLocks: 0 },
                  ),
                }
              : a,
          ),
        {
          scope: 'bulk',
          targetLabel: `${targetPkgs.length} selected apps`,
          summary: `Sent killBackgroundProcesses to ${targetPkgs.length} packages.`,
          processesStopped: targetPkgs.length,
          eventsCleared: 0,
          cacheFreedMb: 0,
          ramFreedMb: 0,
        },
        `Stopped background tasks for ${targetPkgs.length} selected apps.`,
        false,
      );
      return;
    }

    const idSet = new Set(appIds);
    let processesStopped = 0;
    let ramFreedMb = 0;

    commitChange(
      (apps) =>
        apps.map((a) => {
          if (!idSet.has(a.id) || a.isSystem) return a;
          return {
            ...a,
            processes: a.processes.map((p) => {
              if (p.protected || p.state === 'stopped') return p;
              processesStopped += 1;
              ramFreedMb += p.ramMb;
              return {
                ...p,
                state: 'stopped' as const,
                ramMb: 0,
                cpuPercent: 0,
                wakeLocks: 0,
                runningMinutes: 0,
              };
            }),
          };
        }),
      {
        scope: 'bulk',
        targetLabel: `${appIds.length} selected apps`,
        summary: `Stopped ${processesStopped} background processes.`,
        processesStopped,
        eventsCleared: 0,
        cacheFreedMb: 0,
        ramFreedMb,
      },
      `Stopped ${processesStopped} processes · freed ${formatMb(ramFreedMb)} RAM.`,
    );
  };

  const handleStopIdleProcesses = () => {
    if (nativeAndroid) {
      const idleIds = activeDevice.apps
        .filter((a) =>
          a.processes.some(
            (p) => !p.protected && (p.state === 'idle' || p.state === 'cached'),
          ),
        )
        .map((a) => a.id);
      void handleBulkStop(idleIds);
      return;
    }
    let processesStopped = 0;
    let ramFreedMb = 0;

    commitChange(
      (apps) =>
        apps.map((a) => ({
          ...a,
          processes: a.processes.map((p) => {
            if (!p.protected && (p.state === 'idle' || p.state === 'cached')) {
              processesStopped += 1;
              ramFreedMb += p.ramMb;
              return {
                ...p,
                state: 'stopped' as const,
                ramMb: 0,
                cpuPercent: 0,
                wakeLocks: 0,
                runningMinutes: 0,
              };
            }
            return p;
          }),
        })),
      {
        scope: 'bulk',
        targetLabel: 'Cached & Idle Services',
        summary: `Ended ${processesStopped} dormant background processes.`,
        processesStopped,
        eventsCleared: 0,
        cacheFreedMb: 0,
        ramFreedMb,
      },
      `Ended ${processesStopped} cached/idle processes · freed ${formatMb(ramFreedMb)} RAM.`,
    );
  };

  const handleStopNonEssential = async () => {
    if (nativeAndroid) {
      const exclude = activeDevice.apps
        .filter((a) => a.exemptFromClearAll)
        .map((a) => a.packageName);
      try {
        const res = await killAllNativeBackground(exclude);
        commitChange(
          (apps) =>
            apps.map((a) =>
              a.exemptFromClearAll
                ? a
                : {
                    ...a,
                    processes: a.processes.map((p) =>
                      p.protected ? p : { ...p, state: 'stopped' as const, wakeLocks: 0 },
                    ),
                  },
            ),
          {
            scope: 'bulk',
            targetLabel: 'All Non-Essential Apps',
            summary: `Killed background tasks across ${res.attempted} apps.`,
            processesStopped: res.attempted,
            eventsCleared: 0,
            cacheFreedMb: 0,
            ramFreedMb: 0,
          },
          `Cleared background tasks across ${res.attempted} apps.`,
          false,
        );
      } catch {
        showToast('Unable to terminate background tasks.', false);
      }
      return;
    }

    let processesStopped = 0;
    let ramFreedMb = 0;

    commitChange(
      (apps) =>
        apps.map((a) => {
          if (a.exemptFromClearAll) return a;
          return {
            ...a,
            processes: a.processes.map((p) => {
              if (!p.protected && p.state !== 'stopped') {
                processesStopped += 1;
                ramFreedMb += p.ramMb;
                return {
                  ...p,
                  state: 'stopped' as const,
                  ramMb: 0,
                  cpuPercent: 0,
                  wakeLocks: 0,
                  runningMinutes: 0,
                };
              }
              return p;
            }),
          };
        }),
      {
        scope: 'bulk',
        targetLabel: 'Non-Essential Processes',
        summary: `Stopped ${processesStopped} unpinned background services.`,
        processesStopped,
        eventsCleared: 0,
        cacheFreedMb: 0,
        ramFreedMb,
      },
      `Stopped ${processesStopped} non-essential services · freed ${formatMb(ramFreedMb)} RAM.`,
    );
  };

  const handleToggleRestrict = (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app || app.isSystem) return;
    const nextVal = !app.backgroundRestricted;

    commitChange(
      (apps) =>
        apps.map((a) =>
          a.id === appId
            ? {
                ...a,
                backgroundRestricted: nextVal,
                processes: nextVal
                  ? a.processes.map((p) =>
                      p.protected
                        ? p
                        : {
                            ...p,
                            state: 'stopped' as const,
                            ramMb: 0,
                            cpuPercent: 0,
                            wakeLocks: 0,
                            runningMinutes: 0,
                          },
                    )
                  : a.processes,
              }
            : a,
        ),
      null,
      nextVal
        ? `Restricted background activity for ${app.name}.`
        : `Allowed background activity for ${app.name}.`,
      false,
    );
  };

  const handleToggleExempt = (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app) return;
    const nextVal = !app.exemptFromClearAll;

    commitChange(
      (apps) =>
        apps.map((a) => (a.id === appId ? { ...a, exemptFromClearAll: nextVal } : a)),
      null,
      nextVal
        ? `Pinned ${app.name} — exempt from Clear All.`
        : `Unpinned ${app.name}.`,
      false,
    );
  };

  const handleRestoreDemo = () => {
    if (nativeAndroid) {
      void loadNativeSnapshot(false);
      return;
    }
    const fresh = createInitialDevices();
    setDevices(fresh);
    setInspectedAppId(null);
    showToast('Restored default device snapshots.', false);
  };

  const handleClearLog = () => {
    setClearedLog([]);
    showToast('Cleared audit log history.', false);
  };

  const viewInfo = VIEW_META[activeView];
  const needsUsageAccess = nativeAndroid && activeDevice.usageAccessGranted === false;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        devices={devices}
        activeDeviceId={activeDevice.id}
        onSelectDevice={(id) => {
          setActiveDeviceId(id);
          setInspectedAppId(null);
        }}
        isRealDevice={nativeAndroid}
        activeProcessCount={activeProcessCount}
        historyCount={clearedLog.length}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <span className="text-base font-bold tracking-tight text-slate-900 lg:hidden whitespace-nowrap shrink-0 dark:text-slate-100">
              Clearline
            </span>
            <span className="hidden sm:inline-block text-sm font-medium text-slate-500 whitespace-nowrap shrink-0 dark:text-slate-400">
              {activeDevice.name}
            </span>
            <span
              className="hidden sm:inline-block text-slate-300 dark:text-slate-700"
              aria-hidden="true"
            >
              /
            </span>
            <h1 className="truncate text-sm font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
              {viewInfo.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle color theme"
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {scanning ? 'Scanning...' : 'Scan'}
            </button>
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              Clear All
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {/* Mobile device header bar */}
          <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
            {nativeAndroid ? (
              <div className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {activeDevice.name}
                </div>
                <div className="truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {activeDevice.osVersion} · {activeDevice.batteryLevel}% battery
                </div>
              </div>
            ) : (
              <select
                aria-label="Select device snapshot"
                value={activeDevice.id}
                onChange={(e) => {
                  setActiveDeviceId(e.target.value);
                  setInspectedAppId(null);
                }}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.osVersion}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Scan
            </button>
          </div>

          {needsUsageAccess && (
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/40">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                    Usage Access required for activity times &amp; cache sizes
                  </div>
                  <p className="mt-0.5 text-xs text-amber-900/80 dark:text-amber-200/80">
                    Your installed &amp; system apps are listed below. Allow Usage Access in Samsung Settings so Clearline can read screen time, background services, activity logs, and cache storage.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleGrantUsageAccess()}
                className="shrink-0 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-800 whitespace-nowrap"
              >
                Grant Usage Access
              </button>
            </div>
          )}

          {scanError && (
            <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {scanError}
            </div>
          )}

          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {viewInfo.title}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{viewInfo.subtitle}</p>
          </div>

          {activeView === 'overview' && (
            <OverviewView
              device={activeDevice}
              loading={scanning}
              isRealDevice={nativeAndroid}
              onInspectApp={setInspectedAppId}
              onClearApp={handleClearApp}
              onStopApp={(id) => void handleStopApp(id)}
              onOpenAppInfo={(pkg) => void handleOpenAppInfo(pkg)}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'apps' && (
            <AppsView
              apps={activeDevice.apps}
              isRealDevice={nativeAndroid}
              onInspectApp={setInspectedAppId}
              onClearApp={handleClearApp}
              onStopApp={(id) => void handleStopApp(id)}
              onOpenAppInfo={(pkg) => void handleOpenAppInfo(pkg)}
              onBulkClear={handleBulkClear}
              onBulkStop={(ids) => void handleBulkStop(ids)}
            />
          )}

          {activeView === 'processes' && (
            <ProcessesView
              apps={activeDevice.apps}
              isRealDevice={nativeAndroid}
              onInspectApp={setInspectedAppId}
              onStopProcess={handleStopProcess}
              onOpenAppInfo={(pkg) => void handleOpenAppInfo(pkg)}
              onStopIdleProcesses={handleStopIdleProcesses}
              onStopNonEssential={() => void handleStopNonEssential()}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              entries={clearedLog}
              onClearLog={handleClearLog}
              onRestoreDemo={handleRestoreDemo}
            />
          )}
        </main>
      </div>

      <AppDetailDrawer
        app={inspectedApp}
        isRealDevice={nativeAndroid}
        onClose={() => setInspectedAppId(null)}
        onClearHistory={handleClearAppHistory}
        onClearCache={handleClearAppCache}
        onStopApp={(id) => void handleStopApp(id)}
        onOpenAppInfo={(pkg) => void handleOpenAppInfo(pkg)}
        onStopProcess={handleStopProcess}
        onDeleteEvent={handleDeleteEvent}
        onToggleRestrict={handleToggleRestrict}
        onToggleExempt={handleToggleExempt}
      />

      <ClearModal
        open={clearModalOpen}
        apps={activeDevice.apps}
        deviceName={activeDevice.name}
        onClose={() => setClearModalOpen(false)}
        onConfirm={(opts) => void handleClearAllConfirm(opts)}
      />

      <ToastBar toast={toast} onUndo={handleUndo} onDismiss={() => setToast(null)} />
    </div>
  );
}
