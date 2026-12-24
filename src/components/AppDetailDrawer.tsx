import {
  Clock,
  Eraser,
  ExternalLink,
  Lock,
  Pin,
  ShieldAlert,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { AppActivity } from '../types/activity';
import {
  formatDuration,
  formatKb,
  formatMb,
  formatRelativeTime,
  formatSeconds,
  getAppActiveProcessCount,
  getAppActiveRam,
  getAppStatus,
} from '../utils/format';
import { AppIcon } from './AppIcon';
import { AppStatusText, ProcessStateText } from './StatusText';

interface AppDetailDrawerProps {
  app: AppActivity | null;
  isRealDevice: boolean;
  onClose: () => void;
  onClearHistory: (appId: string) => void;
  onClearCache: (appId: string) => void;
  onStopApp: (appId: string) => void;
  onOpenAppInfo: (packageName: string) => void;
  onStopProcess: (appId: string, processId: string) => void;
  onDeleteEvent: (appId: string, eventId: string) => void;
  onToggleRestrict: (appId: string) => void;
  onToggleExempt: (appId: string) => void;
}

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const EVENT_TYPE_LABELS: Record<AppActivity['events'][number]['type'], string> = {
  launch: 'App Activity',
  background_sync: 'Background Service',
  location: 'Location Poll',
  media: 'Media Session',
  notification: 'Notification',
  network: 'Activity State',
  sensor: 'Standby Bucket',
};

export function AppDetailDrawer({
  app,
  isRealDevice,
  onClose,
  onClearHistory,
  onClearCache,
  onStopApp,
  onOpenAppInfo,
  onStopProcess,
  onDeleteEvent,
  onToggleRestrict,
  onToggleExempt,
}: AppDetailDrawerProps) {
  if (!app) return null;

  const status = getAppStatus(app);
  const ram = getAppActiveRam(app);
  const procCount = getAppActiveProcessCount(app);
  const totalTime = Math.max(1, app.foregroundMinutes + app.backgroundMinutes);
  const fgPct = Math.round((app.foregroundMinutes / totalTime) * 100);
  const bgPct = 100 - fgPct;
  const maxWeekMin = Math.max(15, ...app.weeklyMinutes);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-app-title"
    >
      <button
        type="button"
        aria-label="Close inspector"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px] transition-opacity"
      />

      <aside className="relative flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppIcon icon={app.icon} tone={app.accentTone} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2
                  id="drawer-app-title"
                  className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  {app.name}
                </h2>
                <AppStatusText status={status} />
              </div>
              <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                {app.packageName} · v{app.version}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {app.isSystem ? 'System App' : 'User App'} · {app.category}
                {app.lastOpenedMinutesAgo < 1440
                  ? ` · Last used ${formatRelativeTime(app.lastOpenedMinutesAgo)}`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {isRealDevice && (
              <button
                type="button"
                onClick={() => onOpenAppInfo(app.packageName)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Open App Info (Force Stop / Cache)
              </button>
            )}
            <button
              type="button"
              disabled={!isRealDevice && (procCount === 0 || app.isSystem)}
              onClick={() => onStopApp(app.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap ${
                isRealDevice
                  ? 'border border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              {isRealDevice ? 'Kill Background Processes' : 'Force Stop'}
            </button>
            {!isRealDevice && (
              <>
                <button
                  type="button"
                  disabled={app.events.length === 0}
                  onClick={() => onClearHistory(app.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Activity ({app.events.length})
                </button>
                <button
                  type="button"
                  disabled={app.cacheMb === 0}
                  onClick={() => onClearCache(app.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Cache ({formatMb(app.cacheMb)})
                </button>
              </>
            )}
          </div>

          {isRealDevice && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              Android allows apps to terminate background tasks via <strong>Kill Background Processes</strong>. For a full system <strong>Force stop</strong> or <strong>Clear cache</strong>, tap <strong>Open App Info</strong> above to jump straight to Samsung Settings for this app.
            </p>
          )}

          <section className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Usage Breakdown
            </h3>
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 dark:border-slate-800 dark:bg-slate-800">
              <div className="bg-slate-50 p-3 dark:bg-slate-800/50">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Foreground</div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatDuration(app.foregroundMinutes)}
                </div>
              </div>
              <div className="bg-slate-50 p-3 dark:bg-slate-800/50">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Background</div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatDuration(app.backgroundMinutes)}
                </div>
              </div>
              <div className="bg-slate-50 p-3 dark:bg-slate-800/50">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Cache Size</div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatMb(app.cacheMb)}
                </div>
              </div>
            </div>

            <div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div style={{ width: `${fgPct}%` }} className="bg-blue-600 dark:bg-blue-500" />
                <div style={{ width: `${bgPct}%` }} className="bg-slate-300 dark:bg-slate-600" />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                <span>Foreground {fgPct}%</span>
                <span>Background {bgPct}%</span>
              </div>
            </div>

            {!isRealDevice && (
              <div className="pt-2">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>7-Day Trend</span>
                  <span className="font-mono tabular-nums">
                    Avg {formatDuration(app.weeklyMinutes.reduce((a, b) => a + b, 0) / 7)}/day
                  </span>
                </div>
                <div className="flex items-end gap-2 h-16">
                  {app.weeklyMinutes.map((mins, idx) => {
                    const pct = Math.max(8, Math.round((mins / maxWeekMin) * 100));
                    const isToday = idx === 6;
                    return (
                      <div key={idx} className="flex flex-1 flex-col items-center gap-1 h-full justify-end">
                        <div
                          title={`${formatDuration(mins)}`}
                          style={{ height: `${pct}%` }}
                          className={`w-full max-w-[32px] rounded-t-sm ${
                            isToday
                              ? 'bg-blue-600 dark:bg-blue-500'
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                          {WEEK_DAYS[idx]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Background Processes
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {procCount} active{!isRealDevice ? ` · ${formatMb(ram)} RAM` : ''}
              </span>
            </div>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {app.processes.map((proc) => (
                <div key={proc.id} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 break-all">
                          {proc.name}
                        </span>
                        <ProcessStateText state={proc.state} />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {proc.description}
                      </p>
                    </div>
                    {proc.protected ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Protected
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!isRealDevice && proc.state === 'stopped'}
                        onClick={() => onStopProcess(app.id, proc.id)}
                        className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                      >
                        End
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    <span>{proc.pid > 0 ? `PID ${proc.pid}` : proc.serviceType}</span>
                    {!isRealDevice && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatMb(proc.ramMb)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{proc.cpuPercent.toFixed(1)}% CPU</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(proc.runningMinutes)} runtime</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Activity Events
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {app.events.length} recorded
              </span>
            </div>

            {app.events.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center dark:border-slate-700">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  No recent events recorded
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {app.clearedAt
                    ? `Last cleared at ${app.clearedAt}.`
                    : 'No foreground or background transitions logged in the past 24 hours.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {app.events.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {ev.title}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 break-all">
                        {ev.detail}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {ev.timestamp}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{EVENT_TYPE_LABELS[ev.type]}</span>
                        {ev.durationSec > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatSeconds(ev.durationSec)}</span>
                          </>
                        )}
                        {ev.dataKb > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatKb(ev.dataKb)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {!isRealDevice && (
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(app.id, ev.id)}
                        aria-label={`Remove event: ${ev.title}`}
                        className="shrink-0 rounded p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Controls &amp; Storage
            </h3>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {!isRealDevice && (
                <label className="flex items-center justify-between gap-4 p-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                      <ShieldAlert className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      Restrict Background Activity
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Stops non-protected workers and blocks future wake-ups in this snapshot.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={app.isSystem}
                    checked={app.backgroundRestricted}
                    onChange={() => onToggleRestrict(app.id)}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-600 disabled:opacity-40"
                  />
                </label>
              )}

              <label className="flex items-center justify-between gap-4 p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                    <Pin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Keep Exempt from Clear All
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Skips this app when running bulk background cleanup.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={app.exemptFromClearAll}
                  onChange={() => onToggleExempt(app.id)}
                  className="h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-600"
                />
              </label>

              <div className="flex items-center justify-between p-3.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400">App &amp; Data Size</span>
                <span className="font-mono text-slate-900 tabular-nums dark:text-slate-100">
                  {formatMb(app.dataMb)}
                </span>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
