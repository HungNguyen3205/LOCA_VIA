'use client';

import { useEffect } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  title: string;
  description?: string;
}

export function StudioToast({
  toast,
  onClose,
  durationMs = 4500,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
  durationMs?: number;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onClose, durationMs);
    return () => window.clearTimeout(t);
  }, [toast, durationMs, onClose]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      aria-live={isSuccess ? 'polite' : 'assertive'}
      className="fixed top-5 left-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 animate-in fade-in slide-in-from-top-3 duration-200"
    >
      <div
        className={cn(
          'flex items-start gap-3 rounded-2xl border p-3.5 shadow-float backdrop-blur-md',
          isSuccess
            ? 'border-leaf/50 bg-leaf-soft/95 text-leaf-deep'
            : 'border-berry/40 bg-berry-soft/95 text-berry',
        )}
      >
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-leaf-deep" />
        ) : (
          <XCircle className="mt-0.5 size-5 shrink-0 text-berry" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold leading-snug">{toast.title}</p>
          {toast.description && (
            <p className="mt-0.5 text-xs font-medium opacity-90">{toast.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-black/5"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
