import { RotateCcw, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  message: string;
  canUndo: boolean;
}

interface ToastBarProps {
  toast: ToastMessage | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function ToastBar({ toast, onUndo, onDismiss }: ToastBarProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 z-40 flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white shadow-lg sm:left-auto sm:right-6 sm:bottom-6 sm:min-w-[320px] sm:max-w-md dark:border-slate-700 dark:bg-slate-800"
    >
      <span className="text-xs leading-relaxed text-slate-100">{toast.message}</span>
      <div className="flex items-center gap-2 shrink-0">
        {toast.canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/20"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
