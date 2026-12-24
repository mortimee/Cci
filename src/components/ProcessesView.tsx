import { useMemo, useState } from 'react';
import { ExternalLink, Lock, PauseCircle, Search, Square } from 'lucide-react';
import type { AppActivity, BackgroundProcess } from '../types/activity';
import { formatDuration, formatMb } from '../utils/format';
import { AppIcon } from './AppIcon';
import { ProcessStateText } from './StatusText';

interface FlattenedProcess {
  app: AppActivity;
  process: BackgroundProcess;
}

interface ProcessesViewProps {
  apps: AppActivity[];
  isRealDevice: boolean;
  onInspectApp: (appId: string) => void;
  onStopProcess: (appId: string, processId: string) => void;
  onOpenAppInfo: (packageName: string) => void;
  onStopIdleProcesses: () => void;
  onStopNonEssential: () => void;
}

export function ProcessesView({
  apps,
  isRealDevice,
  onInspectApp,
  onStopProcess,
  onOpenAppInfo,
  onStopIdleProcesses,
  onStopNonEssential,
}: ProcessesViewProps) {
  const [query, setQuery] = useState('');
  const [showSystem, setShowSystem] = useState(true);
  const [stateFilter, setStateFilter] = useState<'all' | 'running' | 'cached' | 'idle' | 'stopped'>(
    'all',
  );
  const [visibleCount, setVisibleCount] = useState(80);

  const allRows = useMemo<FlattenedProcess[]>(() => {
    const items: FlattenedProcess[] = [];
    for (const app of apps) {
      for (const proc of app.processes) {
        items.push({ app, process: proc });
      }
    }
    return items.sort((a, b) => {
      const order = { running: 0, cached: 1, idle: 2, stopped: 3 };
      const diff = order[a.process.state] - order[b.process.state];
      if (diff !== 0) return diff;
      if (b.process.ramMb !== a.process.ramMb) return b.process.ramMb - a.process.ramMb;
      return b.process.runningMinutes - a.process.runningMinutes;
    });
  }, [apps]);

  const activeRows = allRows.filter((r) => r.process.state !== 'stopped');
  const totalRam = activeRows.reduce((s, r) => s + r.process.ramMb, 0);
  const totalCpu = activeRows.reduce((s, r) => s + r.process.cpuPercent, 0).toFixed(1);
  const totalWakeLocks = activeRows.reduce((s, r) => s + r.process.wakeLocks, 0);
  const idleCount = allRows.filter(
    (r) => (r.process.state === 'idle' || r.process.state === 'cached') && !r.process.protected,
  ).length;
  const nonEssentialCount = allRows.filter(
    (r) => r.process.state !== 'stopped' && !r.process.protected && !r.app.exemptFromClearAll,
  ).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter(({ app, process }) => {
      if (!showSystem && app.isSystem) return false;
      if (stateFilter !== 'all' && process.state !== stateFilter) return false;
      if (q) {
        return (
          process.name.toLowerCase().includes(q) ||
          process.serviceType.toLowerCase().includes(q) ||
          app.name.toLowerCase().includes(q) ||
          String(process.pid).includes(q)
        );
      }
      return true;
    });
  }, [allRows, query, showSystem, stateFilter]);

  const displayed = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active / Recent</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {activeRows.length}
          </p>
        </div>
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Listed</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {allRows.length}
          </p>
        </div>
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isRealDevice ? 'Active Services' : 'Background CPU'}
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {isRealDevice ? totalWakeLocks : `${totalCpu}%`}
          </p>
        </div>
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isRealDevice ? 'Non-Essential Active' : 'Allocated RAM'}
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {isRealDevice ? nonEssentialCount : formatMb(totalRam)}
          </p>
        </div>
      </section>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(80);
              }}
              placeholder="Search process name, app, or PID..."
              aria-label="Search background processes"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={idleCount === 0}
              onClick={onStopIdleProcesses}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              End Cached &amp; Idle ({idleCount})
            </button>
            <button
              type="button"
              disabled={!isRealDevice && nonEssentialCount === 0}
              onClick={onStopNonEssential}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              {isRealDevice ? 'Kill All Background' : `Stop Non-Essential (${nonEssentialCount})`}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div
            className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            role="group"
            aria-label="Filter processes by state"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'running', label: 'Active' },
                { id: 'cached', label: 'Cached' },
                { id: 'idle', label: 'Idle' },
                { id: 'stopped', label: 'Stopped' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStateFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  stateFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 select-none">
            <input
              type="checkbox"
              checked={showSystem}
              onChange={(e) => setShowSystem(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-blue-600 dark:border-slate-600"
            />
            Show system app processes
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Process &amp; App</th>
                <th className="px-4 py-3 text-right">PID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Runtime</th>
                <th className="px-4 py-3">State</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              {displayed.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      No processes match the current filter
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Adjust your search query or state filter to inspect other services.
                    </p>
                  </td>
                </tr>
              ) : (
                displayed.map(({ app, process }) => (
                  <tr
                    key={process.id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => onInspectApp(app.id)}
                        className="flex items-center gap-3 text-left min-w-[230px]"
                      >
                        <AppIcon icon={app.icon} tone={app.accentTone} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                            {process.name}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {app.name}
                            {app.isSystem ? ' · System' : ''}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      {process.pid > 0 ? process.pid : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {process.serviceType}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {formatDuration(process.runningMinutes)}
                    </td>
                    <td className="px-4 py-3">
                      <ProcessStateText state={process.state} />
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {process.protected ? (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Protected
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          {isRealDevice && (
                            <button
                              type="button"
                              onClick={() => onOpenAppInfo(app.packageName)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              Force Stop
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!isRealDevice && process.state === 'stopped'}
                            onClick={() => onStopProcess(app.id, process.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                          >
                            <Square className="h-3 w-3" aria-hidden="true" />
                            End
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {displayed.length < filtered.length && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Showing {displayed.length} of {filtered.length} processes
            </span>
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 100)}
              className="font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Show 100 more
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
