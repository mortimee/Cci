import { ArrowRight, Eraser, ExternalLink, Square } from 'lucide-react';
import { buildHourlyUsageSeries } from '../data/mockDevices';
import type { AppActivity, DeviceProfile, NavView } from '../types/activity';
import {
  formatDuration,
  formatMb,
  getAppActiveProcessCount,
  getAppActiveRam,
  getAppStatus,
  getAppWakeLocks,
} from '../utils/format';
import { AppIcon } from './AppIcon';
import { AppStatusText } from './StatusText';
import { UsageTimelineChart } from './UsageTimelineChart';

interface OverviewViewProps {
  device: DeviceProfile;
  loading: boolean;
  isRealDevice: boolean;
  onInspectApp: (appId: string) => void;
  onClearApp: (appId: string) => void;
  onStopApp: (appId: string) => void;
  onOpenAppInfo: (packageName: string) => void;
  onNavigate: (view: NavView) => void;
}

export function OverviewView({
  device,
  loading,
  isRealDevice,
  onInspectApp,
  onClearApp,
  onStopApp,
  onOpenAppInfo,
  onNavigate,
}: OverviewViewProps) {
  const apps = device.apps;
  const userAppCount = apps.filter((a) => !a.isSystem).length;
  const systemAppCount = apps.filter((a) => a.isSystem).length;
  const totalForeground = apps.reduce((sum, a) => sum + a.foregroundMinutes, 0);
  const totalBackground = apps.reduce((sum, a) => sum + a.backgroundMinutes, 0);
  const activeProcesses = apps.reduce((sum, a) => sum + getAppActiveProcessCount(a), 0);
  const totalAppRam = apps.reduce((sum, a) => sum + getAppActiveRam(a), 0);
  const totalCacheMb = apps.reduce((sum, a) => sum + a.cacheMb, 0);
  const totalEvents = apps.reduce((sum, a) => sum + a.events.length, 0);
  const totalBattery = Number(
    apps.reduce((sum, a) => sum + a.batteryPercent, 0).toFixed(1),
  );
  const totalWakeLocks = apps.reduce((sum, a) => sum + getAppWakeLocks(a), 0);

  const usedRamMb = isRealDevice
    ? device.osReservedRamMb
    : device.osReservedRamMb + totalAppRam;
  const freeRamMb = isRealDevice && device.availableRamMb !== undefined
    ? device.availableRamMb
    : Math.max(0, device.totalRamMb - usedRamMb);
  const ramPercent = Math.min(100, Math.round((usedRamMb / Math.max(1, device.totalRamMb)) * 100));
  const osPercent = Math.min(
    100,
    Math.round((device.osReservedRamMb / Math.max(1, device.totalRamMb)) * 100),
  );
  const appRamPercent = isRealDevice
    ? 0
    : Math.min(100 - osPercent, Math.round((totalAppRam / Math.max(1, device.totalRamMb)) * 100));

  const hourlyData = device.hourlyUsage ?? buildHourlyUsageSeries(apps);

  const topApps = [...apps]
    .sort((a, b) => {
      const scoreA = a.foregroundMinutes + a.backgroundMinutes * 0.65;
      const scoreB = b.foregroundMinutes + b.backgroundMinutes * 0.65;
      if (scoreA !== scoreB) return scoreB - scoreA;
      if (a.events.length !== b.events.length) return b.events.length - a.events.length;
      if (a.cacheMb !== b.cacheMb) return b.cacheMb - a.cacheMb;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 10);

  const categoryTotals = apps.reduce<Record<string, number>>((acc, app) => {
    const val = app.foregroundMinutes + app.backgroundMinutes;
    if (val > 0 || !isRealDevice) {
      acc[app.category] = (acc[app.category] ?? 0) + val;
    }
    return acc;
  }, {});
  const topCategories = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxCategoryMin = Math.max(1, topCategories[0]?.[1] ?? 1);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Scanning device activity">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 xl:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white p-5 dark:bg-slate-900">
              <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-7 w-28 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-2 h-3 w-36 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section
        aria-label="Daily activity summary"
        className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 xl:grid-cols-4 dark:border-slate-800 dark:bg-slate-800"
      >
        <div className="bg-white p-5 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Screen Time Today</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {formatDuration(totalForeground)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {formatDuration(totalBackground)} background · {userAppCount} user · {systemAppCount} system
          </p>
        </div>

        <div className="bg-white p-5 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Processes</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {activeProcesses}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {isRealDevice
              ? `${formatMb(usedRamMb)} used RAM · ${totalWakeLocks} services`
              : `${formatMb(totalAppRam)} RAM · ${totalWakeLocks} wake locks`}
          </p>
        </div>

        <div className="bg-white p-5 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cache &amp; Events</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {formatMb(totalCacheMb)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {totalEvents} logged activity events
          </p>
        </div>

        <div className="bg-white p-5 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isRealDevice ? 'Device Battery' : 'App Battery Draw'}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {isRealDevice ? `${device.batteryLevel}%` : `${totalBattery}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {isRealDevice
              ? `${device.storageTotalGb} GB storage · ${device.lastSyncedLabel}`
              : `${device.batteryLevel}% remaining · ${device.lastSyncedLabel}`}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 items-stretch">
        <div className="xl:col-span-2">
          <UsageTimelineChart data={hourlyData} />
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Memory Allocation
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {ramPercent}% used
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {formatMb(usedRamMb)} of {formatMb(device.totalRamMb)} allocated
            </p>

            <div
              className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              role="img"
              aria-label={`Memory usage: ${formatMb(usedRamMb)} used, ${formatMb(freeRamMb)} available`}
            >
              <div
                style={{ width: `${osPercent}%` }}
                className={isRealDevice ? 'bg-blue-600 dark:bg-blue-500' : 'bg-slate-400 dark:bg-slate-600'}
              />
              {!isRealDevice && (
                <div
                  style={{ width: `${appRamPercent}%` }}
                  className="bg-blue-600 dark:bg-blue-500"
                />
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums dark:text-slate-300">
              {isRealDevice ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-blue-600 dark:bg-blue-500" aria-hidden="true" />
                    Used {formatMb(usedRamMb)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                    Free {formatMb(freeRamMb)}
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-blue-600 dark:bg-blue-500" aria-hidden="true" />
                    Apps {formatMb(totalAppRam)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-slate-400 dark:bg-slate-600" aria-hidden="true" />
                    OS {formatMb(device.osReservedRamMb)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                    Free {formatMb(freeRamMb)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Top Usage Categories
            </h3>
            {topCategories.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grant Usage Access to display screen time grouped by app category.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {topCategories.map(([cat, mins]) => {
                  const pct = Math.max(4, Math.round((mins / maxCategoryMin) * 100));
                  return (
                    <li key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-slate-300">{cat}</span>
                        <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                          {formatDuration(mins)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-slate-800 dark:bg-slate-300"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Most Active Applications
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ranked by combined screen time, background runtime, and recent activity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('apps')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            View all {apps.length} apps
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Application</th>
                <th className="px-4 py-3 text-right">Screen Time</th>
                <th className="px-4 py-3 text-right">Background</th>
                <th className="px-4 py-3 text-right">Cache</th>
                <th className="px-4 py-3">State</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              {topApps.map((app: AppActivity) => {
                const status = getAppStatus(app);
                const procCount = getAppActiveProcessCount(app);
                const hasClearable = app.cacheMb > 0 || app.events.length > 0;
                const canStop = isRealDevice ? true : procCount > 0 && !app.isSystem;

                return (
                  <tr
                    key={app.id}
                    onClick={() => onInspectApp(app.id)}
                    className="group cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <AppIcon icon={app.icon} tone={app.accentTone} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {app.name}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {app.isSystem ? 'System' : 'User'} · {app.category} · {app.events.length} events
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap dark:text-slate-100">
                      {formatDuration(app.foregroundMinutes)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {formatDuration(app.backgroundMinutes)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {formatMb(app.cacheMb)}
                    </td>
                    <td className="px-4 py-3">
                      <AppStatusText status={status} />
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div
                        className="inline-flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isRealDevice ? (
                          <button
                            type="button"
                            onClick={() => onOpenAppInfo(app.packageName)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            Force Stop
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!hasClearable}
                            onClick={() => onClearApp(app.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Eraser className="h-3 w-3" aria-hidden="true" />
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canStop}
                          onClick={() => onStopApp(app.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                        >
                          <Square className="h-3 w-3" aria-hidden="true" />
                          Kill BG
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
