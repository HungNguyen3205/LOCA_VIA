'use client';

import { AlertTriangle, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ConfirmDeleteDialog({
  open,
  placeName,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  placeName: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      aria-describedby="confirm-delete-desc"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]"
      onClick={() => !busy && onCancel()}
    >
      <div
        className="w-full max-w-md space-y-4 rounded-2xl border border-berry/30 bg-card p-5 shadow-float"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-berry-soft text-berry">
              <AlertTriangle className="size-5" />
            </div>
            <div>
              <h3 id="confirm-delete-title" className="text-base font-extrabold text-ink">
                Cảnh báo xóa quán ăn
              </h3>
              <p id="confirm-delete-desc" className="mt-1 text-xs leading-relaxed text-muted">
                Bạn có chắc chắn muốn xóa vĩnh viễn quán <strong className="text-ink">&ldquo;{placeName}&rdquo;</strong>?
                Toàn bộ thực đơn, ảnh và dữ liệu liên quan của quán sẽ bị xóa và{' '}
                <strong className="text-berry">không thể hoàn tác</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Đóng hộp thoại"
            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-cream hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onCancel}>
            Hủy
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-berry px-3.5 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 disabled:pointer-events-none disabled:opacity-60"
          >
            <Trash2 className="size-3.5" />
            {busy ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
          </button>
        </div>
      </div>
    </div>
  );
}
