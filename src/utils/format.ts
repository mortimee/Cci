import type { AppActivity, AppStatusLabel, ClearedLogEntry } from '../types/activity';

export function formatDuration(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  if (rounded === 0) return '0m';
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatSeconds(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds));
  if (rounded < 60) return `${rounded}s`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins < 60) {
    return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins === 0 ? `${hours}h` : `${hours}h ${remMins}m`;
}

export function formatMb(mb: number): string {
  const safe = Math.max(0, mb);
  if (safe === 0) return '0 MB';
  if (safe >= 1024) {
    return `${(safe / 1024).toFixed(2)} GB`;
  }
  return `${Math.round(safe)} MB`;
}

export function formatKb(kb: number): string {
  const safe = Math.max(0, kb);
  if (safe === 0) return '0 KB';
  if (safe >= 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(1)} GB`;
  if (safe >= 1024) return `${(safe / 1024).toFixed(1)} MB`;
  return `${Math.round(safe)} KB`;
}

export function formatRelativeTime(minutesAgo: number): string {
  if (minutesAgo <= 0) return 'Just now';
  if (minutesAgo < 60) return `${minutesAgo}m ago`;
  const hours = Math.floor(minutesAgo / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatClockTimestamp(date: Date = new Date()): string {
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getAppActiveRam(app: AppActivity): number {
  return app.processes.reduce((sum, proc) => (proc.state === 'stopped' ? sum : sum + proc.ramMb), 0);
}

export function getAppActiveProcessCount(app: AppActivity): number {
  return app.processes.filter((proc) => proc.state !== 'stopped').length;
}

export function getAppRunningProcessCount(app: AppActivity): number {
  return app.processes.filter((proc) => proc.state === 'running').length;
}

export function getAppWakeLocks(app: AppActivity): number {
  return app.processes.reduce((sum, proc) => (proc.state === 'stopped' ? sum : sum + proc.wakeLocks), 0);
}

export function getAppCpu(app: AppActivity): number {
  return Number(
    app.processes
      .reduce((sum, proc) => (proc.state === 'stopped' ? sum : sum + proc.cpuPercent), 0)
      .toFixed(1),
  );
}

export function getAppStatus(app: AppActivity): AppStatusLabel {
  const running = app.processes.some((p) => p.state === 'running');
  const cached = app.processes.some((p) => p.state === 'cached');
  const idle = app.processes.some((p) => p.state === 'idle');
  const hasEvents = app.events.length > 0;
  const hasCache = app.cacheMb > 0;

  if (running && app.lastOpenedMinutesAgo <= 12) return 'Running';
  if (running) return 'Background';
  if (cached) return 'Cached';
  if (idle) return 'Idle';
  if (app.clearedAt && !hasEvents && !hasCache) return 'Cleared';
  return 'Stopped';
}

export function exportClearedLogCsv(entries: ClearedLogEntry[]): void {
  const headers = [
    'Timestamp',
    'Device',
    'Scope',
    'Target',
    'Summary',
    'Processes Stopped',
    'Events Cleared',
    'Cache Freed (MB)',
    'RAM Freed (MB)',
  ];

  const escape = (val: string | number) => {
    const str = String(val).replaceAll('"', '""');
    return `"${str}"`;
  };

  const rows = entries.map((e) =>
    [
      escape(e.timestamp),
      escape(e.deviceName),
      escape(e.scope),
      escape(e.targetLabel),
      escape(e.summary),
      e.processesStopped,
      e.eventsCleared,
      Math.round(e.cacheFreedMb),
      Math.round(e.ramFreedMb),
    ].join(','),
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `clearline-log-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
