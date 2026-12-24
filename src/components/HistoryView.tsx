import { Download, RotateCcw, Trash2 } from 'lucide-react';
import type { ClearedLogEntry } from '../types/activity';
import { exportClearedLogCsv, formatMb } from '../utils/format';

interface HistoryViewProps {
  entries: ClearedLogEntry[];
  onClearLog: () => void;
  onRestoreDemo: () => void;
}

const SCOPE_LABELS: Record<ClearedLogEntry['scope'], string> = {
  all: 'Full Clean',
  bulk: 'Bulk Action',
  app: 'Single App',
  process: 'Process',
  event: 'Activity Event',
};

export function HistoryView({ entries, onClearLog, onRestoreDemo }: HistoryViewProps) {
  const totalRamFreed = entries.reduce((sum, e) => sum + e.ramFreedMb, 0);
  const totalCacheFreed = entries.reduce((sum, e) => sum + e.cacheFreedMb, 0);
  const totalEventsCleared = entries.reduce((sum, e) => sum + e.eventsCleared, 0);
  const totalProcessesStopped = entries.reduce((sum, e) => sum + e.processesStopped, 0);

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Processes Stopped</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {totalProcessesStopped}
          </p>
        </div>
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Events Cleared</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {totalEventsCleared}
          </p>
        </div>
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cache Reclaimed</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatMb(totalCacheFreed)}
          </p>
        </div>
        <div className="bg-white p-4 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">RAM Freed</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatMb(totalRamFreed)}
          </p>
        </div>
      </section>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cleared Activity Log
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Persisted audit history of cleared caches, activity timelines, and stopped processes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRestoreDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Sample Data
            </button>
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={() => exportClearedLogCsv(entries)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={onClearLog}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Log
            </button>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No clearing actions logged yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Clear an app&apos;s activity history, end a background process, or run Clear All to see
              records here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Target &amp; Scope</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3 text-right">Processes</th>
                  <th className="px-4 py-3 text-right">Cache Freed</th>
                  <th className="px-5 py-3 text-right">RAM Freed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      {entry.timestamp}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {entry.targetLabel}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {SCOPE_LABELS[entry.scope]} · {entry.deviceName}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                      {entry.summary}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {entry.processesStopped}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {formatMb(entry.cacheFreedMb)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap dark:text-slate-100">
                      {formatMb(entry.ramFreedMb)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
