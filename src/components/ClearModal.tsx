import { useState } from 'react';
import { Eraser, X } from 'lucide-react';
import type { AppActivity, ClearOptions } from '../types/activity';
import { formatMb } from '../utils/format';

interface ClearModalProps {
  open: boolean;
  apps: AppActivity[];
  deviceName: string;
  onClose: () => void;
  onConfirm: (options: ClearOptions) => void;
}

export function ClearModal({ open, apps, deviceName, onClose, onConfirm }: ClearModalProps) {
  const [options, setOptions] = useState<ClearOptions>({
    stopProcesses: true,
    clearHistory: true,
    clearCache: true,
    includeExempt: false,
  });

  if (!open) return null;

  const targetApps = apps.filter((app) => options.includeExempt || !app.exemptFromClearAll);

  const processesToStop = options.stopProcesses
    ? targetApps.reduce(
        (sum, a) => sum + a.processes.filter((p) => p.state !== 'stopped' && !p.protected).length,
        0,
      )
    : 0;

  const ramToFree = options.stopProcesses
    ? targetApps.reduce(
        (sum, a) =>
          sum +
          a.processes.reduce(
            (ps, p) => (p.state !== 'stopped' && !p.protected ? ps + p.ramMb : ps),
            0,
          ),
        0,
      )
    : 0;

  const eventsToClear = options.clearHistory
    ? targetApps.reduce((sum, a) => sum + a.events.length, 0)
    : 0;

  const cacheToFree = options.clearCache
    ? targetApps.reduce((sum, a) => sum + a.cacheMb, 0)
    : 0;

  const exemptCount = apps.filter((a) => a.exemptFromClearAll).length;
  const nothingSelected = !options.stopProcesses && !options.clearHistory && !options.clearCache;

  const handleSubmit = () => {
    if (nothingSelected) return;
    onConfirm(options);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-modal-title"
    >
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[1px]"
      />
      <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="clear-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Clear Device Activities
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {deviceName} · {targetApps.length} of {apps.length} apps targeted
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            <label className="flex items-start gap-3 p-3.5">
              <input
                type="checkbox"
                checked={options.stopProcesses}
                onChange={(e) => setOptions((o) => ({ ...o, stopProcesses: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Stop background processes
                </div>
                <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  Ends {processesToStop} non-system services · frees {formatMb(ramToFree)} RAM
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5">
              <input
                type="checkbox"
                checked={options.clearHistory}
                onChange={(e) => setOptions((o) => ({ ...o, clearHistory: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Clear activity timelines
                </div>
                <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  Removes {eventsToClear} logged app launch and sync events
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5">
              <input
                type="checkbox"
                checked={options.clearCache}
                onChange={(e) => setOptions((o) => ({ ...o, clearCache: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Clear temporary app caches
                </div>
                <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  Reclaims {formatMb(cacheToFree)} without deleting account data
                </div>
              </div>
            </label>
          </div>

          <label className="flex items-center gap-2.5 px-1 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={options.includeExempt}
              onChange={(e) => setOptions((o) => ({ ...o, includeExempt: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-blue-600"
            />
            <span>Include {exemptCount} pinned / system apps (protected core services stay active)</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={nothingSelected}
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Selected
          </button>
        </div>
      </div>
    </div>
  );
}
