import { useMemo, useState } from 'react';
import { ArrowUpDown, Eraser, ExternalLink, Search, Square, X } from 'lucide-react';
import type { AppActivity, AppCategory } from '../types/activity';
import {
  formatDuration,
  formatMb,
  formatRelativeTime,
  getAppActiveProcessCount,
  getAppActiveRam,
  getAppStatus,
} from '../utils/format';
import { AppIcon } from './AppIcon';
import { AppStatusText } from './StatusText';

type StateFilter = 'all' | 'active' | 'background' | 'cleared';
type ScopeFilter = 'all' | 'user' | 'system';
type SortKey = 'usage' | 'background' | 'ram' | 'cache' | 'name';

interface AppsViewProps {
  apps: AppActivity[];
  isRealDevice: boolean;
  onInspectApp: (appId: string) => void;
  onClearApp: (appId: string) => void;
  onStopApp: (appId: string) => void;
  onOpenAppInfo: (packageName: string) => void;
  onBulkClear: (appIds: string[]) => void;
  onBulkStop: (appIds: string[]) => void;
}

const CATEGORIES: Array<AppCategory | 'All'> = [
  'All',
  'Media',
  'Social',
  'Messaging',
  'Productivity',
  'Navigation',
  'Gaming',
  'Shopping',
  'Finance',
  'Health',
  'System',
];

const INITIAL_VISIBLE = 80;

export function AppsView({
  apps,
  isRealDevice,
  onInspectApp,
  onClearApp,
  onStopApp,
  onOpenAppInfo,
  onBulkClear,
  onBulkStop,
}: AppsViewProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [category, setCategory] = useState<AppCategory | 'All'>('All');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('usage');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const userCount = useMemo(() => apps.filter((a) => !a.isSystem).length, [apps]);
  const systemCount = useMemo(() => apps.filter((a) => a.isSystem).length, [apps]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps
      .filter((app) => {
        if (scope === 'user' && app.isSystem) return false;
        if (scope === 'system' && !app.isSystem) return false;
        if (category !== 'All' && app.category !== category) return false;
        const status = getAppStatus(app);
        if (stateFilter === 'active' && status !== 'Running' && status !== 'Background') return false;
        if (stateFilter === 'background' && getAppActiveProcessCount(app) === 0) return false;
        if (stateFilter === 'cleared' && status !== 'Cleared' && status !== 'Stopped') return false;
        if (q) {
          return (
            app.name.toLowerCase().includes(q) ||
            app.packageName.toLowerCase().includes(q) ||
            app.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'background':
            return b.backgroundMinutes - a.backgroundMinutes || a.name.localeCompare(b.name);
          case 'ram':
            return getAppActiveRam(b) - getAppActiveRam(a) || a.name.localeCompare(b.name);
          case 'cache':
            return b.cacheMb - a.cacheMb || a.name.localeCompare(b.name);
          case 'name':
            return a.name.localeCompare(b.name);
          case 'usage':
          default:
            return (
              b.foregroundMinutes - a.foregroundMinutes ||
              b.events.length - a.events.length ||
              a.name.localeCompare(b.name)
            );
        }
      });
  }, [apps, query, scope, category, stateFilter, sortBy]);

  const displayedApps = filteredApps.slice(0, visibleCount);
  const allVisibleSelected =
    displayedApps.length > 0 && displayedApps.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !displayedApps.some((a) => a.id === id)));
    } else {
      const merged = new Set([...selectedIds, ...displayedApps.map((a) => a.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleBulkClear = () => {
    onBulkClear(selectedIds);
    setSelectedIds([]);
  };

  const handleBulkStop = () => {
    onBulkStop(selectedIds);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(INITIAL_VISIBLE);
              }}
              placeholder="Search app name or package ID..."
              aria-label="Search applications"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope filter: All / User / System */}
            <div
              className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
              role="group"
              aria-label="Filter by app type"
            >
              {(
                [
                  { id: 'all', label: `All (${apps.length})` },
                  { id: 'user', label: `User (${userCount})` },
                  { id: 'system', label: `System (${systemCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setScope(tab.id);
                    setVisibleCount(INITIAL_VISIBLE);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    scope === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
              role="group"
              aria-label="Filter by state"
            >
              {(
                [
                  { id: 'all', label: 'Any State' },
                  { id: 'active', label: 'Active' },
                  { id: 'background', label: 'Running' },
                  { id: 'cleared', label: 'Stopped' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStateFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    stateFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AppCategory | 'All')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <div className="relative inline-flex items-center">
              <ArrowUpDown
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <select
                aria-label="Sort applications"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-7 pr-3 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="usage">Sort: Screen Time</option>
                <option value="background">Sort: Background</option>
                <option value="ram">Sort: RAM Usage</option>
                <option value="cache">Sort: Cache Size</option>
                <option value="name">Sort: Name</option>
              </select>
            </div>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
              {selectedIds.length} {selectedIds.length === 1 ? 'app' : 'apps'} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBulkClear}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Selected
              </button>
              <button
                type="button"
                onClick={handleBulkStop}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 whitespace-nowrap"
              >
                <Square className="h-3 w-3" aria-hidden="true" />
                Stop Selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible applications"
                    className="h-4 w-4 rounded border-slate-300 accent-blue-600 dark:border-slate-600"
                  />
                </th>
                <th className="px-3 py-3">Application</th>
                <th className="px-4 py-3 text-right">Screen Time</th>
                <th className="px-4 py-3 text-right">Background</th>
                <th className="px-4 py-3 text-right">Cache · Events</th>
                <th className="px-4 py-3">State</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              {displayedApps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      No matching apps found
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Try clearing your search term or adjusting the app type and state filters.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setScope('all');
                        setCategory('All');
                        setStateFilter('all');
                      }}
                      className="mt-4 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                displayedApps.map((app) => {
                  const status = getAppStatus(app);
                  const procCount = getAppActiveProcessCount(app);
                  const isSelected = selectedIds.includes(app.id);
                  const hasClearable = app.cacheMb > 0 || app.events.length > 0;
                  const canStop = isRealDevice ? true : procCount > 0 && !app.isSystem;

                  return (
                    <tr
                      key={app.id}
                      onClick={() => onInspectApp(app.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/50 dark:bg-blue-950/25'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOne(app.id)}
                          aria-label={`Select ${app.name}`}
                          className="h-4 w-4 rounded border-slate-300 accent-blue-600 dark:border-slate-600"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <AppIcon icon={app.icon} tone={app.accentTone} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                                {app.name}
                              </span>
                              <span className="text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                                · {app.isSystem ? 'System' : 'User'}
                              </span>
                            </div>
                            <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {app.packageName}
                              {app.lastOpenedMinutesAgo < 1440
                                ? ` · ${formatRelativeTime(app.lastOpenedMinutesAgo)}`
                                : ''}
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
                        {formatMb(app.cacheMb)} · {app.events.length}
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
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
          <span>
            Showing {displayedApps.length} of {filteredApps.length} matching apps ({apps.length} total)
          </span>
          {displayedApps.length < filteredApps.length ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 100)}
                className="font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Show 100 more
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredApps.length)}
                className="font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
              >
                Show all {filteredApps.length}
              </button>
            </div>
          ) : (
            <span>Click any row to inspect processes and event history</span>
          )}
        </div>
      </div>
    </div>
  );
}
