import {
  Battery,
  Cpu,
  History,
  LayoutGrid,
  Moon,
  Smartphone,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type { DeviceProfile, NavView } from '../types/activity';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  devices: DeviceProfile[];
  activeDeviceId: string;
  onSelectDevice: (id: string) => void;
  isRealDevice: boolean;
  activeProcessCount: number;
  historyCount: number;
  darkMode: boolean;
  onToggleDark: () => void;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof TrendingUp }> = [
  { id: 'overview', label: 'Overview', icon: TrendingUp },
  { id: 'apps', label: 'All Apps', icon: LayoutGrid },
  { id: 'processes', label: 'Processes', icon: Cpu },
  { id: 'history', label: 'Cleared Log', icon: History },
];

export function Sidebar({
  activeView,
  onSelectView,
  devices,
  activeDeviceId,
  onSelectDevice,
  isRealDevice,
  activeProcessCount,
  historyCount,
  darkMode,
  onToggleDark,
}: SidebarProps) {
  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? devices[0];

  return (
    <>
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900">
        <div className="flex h-16 items-center px-6 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            Clearline
          </button>
        </div>

        <div className="px-4 pt-5 pb-3">
          <div className="px-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            {isRealDevice ? 'This Device' : 'Connected Snapshot'}
          </div>
          {isRealDevice ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100">
              <Smartphone className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              <span className="truncate">{activeDevice.name}</span>
            </div>
          ) : (
            <div className="relative">
              <select
                id="device-selector"
                value={activeDeviceId}
                onChange={(e) => onSelectDevice(e.target.value)}
                className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 pr-8 text-sm font-medium text-slate-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-slate-600"
              >
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.name}
                  </option>
                ))}
              </select>
              <Smartphone
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
            </div>
          )}
          <div className="mt-2 flex items-center justify-between px-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="truncate">{activeDevice.osVersion}</span>
            <span className="inline-flex items-center gap-1 shrink-0 ml-2">
              <Battery className="h-3.5 w-3.5" aria-hidden="true" />
              {activeDevice.batteryLevel}%
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            const count =
              id === 'processes' ? activeProcessCount : id === 'history' ? historyCount : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectView(id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {label}
                </span>
                {count !== null && count > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onToggleDark}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {darkMode ? 'Light Appearance' : 'Dark Appearance'}
            </span>
          </button>
          <p className="px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {isRealDevice
              ? 'Reading live device metrics via Android system APIs.'
              : 'Interactive device snapshot stored locally in this browser.'}
          </p>
        </div>
      </aside>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[60px] items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-sm lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              className={`flex h-full flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label === 'Cleared Log' ? 'History' : label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
