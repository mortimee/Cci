import { Activity, CheckCircle2, Layers, PauseCircle, Square, Zap } from 'lucide-react';
import type { AppStatusLabel, ProcessState } from '../types/activity';

export function AppStatusText({ status }: { status: AppStatusLabel }) {
  switch (status) {
    case 'Running':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Running
        </span>
      );
    case 'Background':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Background
        </span>
      );
    case 'Cached':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Cached
        </span>
      );
    case 'Idle':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
          <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Idle
        </span>
      );
    case 'Cleared':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Cleared
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-500 whitespace-nowrap">
          <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
          Stopped
        </span>
      );
  }
}

export function ProcessStateText({ state }: { state: ProcessState }) {
  switch (state) {
    case 'running':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Active
        </span>
      );
    case 'cached':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Cached
        </span>
      );
    case 'idle':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Idle
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-500 whitespace-nowrap">
          <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
          Stopped
        </span>
      );
  }
}
