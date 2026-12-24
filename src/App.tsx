import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Moon, RefreshCw, Sun } from 'lucide-react';
import { AppDetailDrawer } from './components/AppDetailDrawer';
import { AppsView } from './components/AppsView';
import { ClearModal } from './components/ClearModal';
import { HistoryView } from './components/HistoryView';
import { OverviewView } from './components/OverviewView';
import { ProcessesView } from './components/ProcessesView';
import { Sidebar } from './components/Sidebar';
import { ToastBar, type ToastMessage } from './components/ToastBar';
import { createInitialDevices } from './data/mockDevices';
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
    subtitle: 'Usage time, background activity, RAM, and cache across every app.',
  },
  processes: {
    title: 'Background Processes',
    subtitle: 'Inspect running services, wake locks, CPU, and memory usage.',
  },
  history: {
    title: 'Cleared Log',
    subtitle: 'Audit trail of cleared app caches, timelines, and stopped processes.',
  },
};

function loadInitialDevices(): DeviceProfile[] {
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
  const [devices, setDevices] = useState<DeviceProfile[]>(loadInitialDevices);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(() => {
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
  const [scanning, setScanning] = useState(false);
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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DEVICES, JSON.stringify(devices));
    } catch {
      // ignore quota errors
    }
  }, [devices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOG, JSON.stringify(clearedLog));
    } catch {
      // ignore
    }
  }, [clearedLog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DEVICE_ID, activeDeviceId);
    } catch {
      // ignore
    }
  }, [activeDeviceId]);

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

  const showToast = useCallback((message: string, canUndo = false) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5200);
  }, []);

  const commitChange = useCallback(
    (
      updater: (apps: AppActivity[]) => AppActivity[],
      logEntry: Omit<ClearedLogEntry, 'id' | 'timestamp' | 'deviceName'> | null,
      toastText: string,
      allowUndo = true,
    ) => {
      if (allowUndo) {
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
      showToast(toastText, allowUndo);
    },
    [activeDevice.id, activeDevice.name, clearedLog, devices, showToast],
  );

  const handleUndo = () => {
    if (!undoSnapshotRef.current) return;
    setDevices(undoSnapshotRef.current.devices);
    setClearedLog(undoSnapshotRef.current.log);
    undoSnapshotRef.current = null;
    setToast(null);
    showToast('Previous device activity state restored.', false);
  };

  const handleScan = () => {
    if (scanning) return;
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

  const handleClearAllConfirm = (options: ClearOptions) => {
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
    if (!app || app.cacheMb === 0) return;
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

  const handleStopApp = (appId: string) => {
    const app = activeDevice.apps.find((a) => a.id === appId);
    if (!app || app.isSystem) return;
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
    if (!app || !proc || proc.protected || proc.state === 'stopped') return;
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

  const handleBulkStop = (appIds: string[]) => {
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

  const handleStopNonEssential = () => {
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
        activeProcessCount={activeProcessCount}
        historyCount={clearedLog.length}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Context / Device on left, primary action on right */}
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

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {/* Mobile device selector strip */}
          <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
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
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Scan
            </button>
          </div>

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
              onInspectApp={setInspectedAppId}
              onClearApp={handleClearApp}
              onStopApp={handleStopApp}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'apps' && (
            <AppsView
              apps={activeDevice.apps}
              onInspectApp={setInspectedAppId}
              onClearApp={handleClearApp}
              onStopApp={handleStopApp}
              onBulkClear={handleBulkClear}
              onBulkStop={handleBulkStop}
            />
          )}

          {activeView === 'processes' && (
            <ProcessesView
              apps={activeDevice.apps}
              onInspectApp={setInspectedAppId}
              onStopProcess={handleStopProcess}
              onStopIdleProcesses={handleStopIdleProcesses}
              onStopNonEssential={handleStopNonEssential}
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
        onClose={() => setInspectedAppId(null)}
        onClearHistory={handleClearAppHistory}
        onClearCache={handleClearAppCache}
        onStopApp={handleStopApp}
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
        onConfirm={handleClearAllConfirm}
      />

      <ToastBar toast={toast} onUndo={handleUndo} onDismiss={() => setToast(null)} />
    </div>
  );
}
