import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#09182E]/40 animate-backdrop-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel();
      }}
    >
      <div
        className="w-full sm:max-w-md glass-modal animate-sheet-up rounded-t-[28px] sm:rounded-[28px] p-6 pt-3 sm:pt-6"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#0F2544]/20 mx-auto mb-4" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <h2 id="confirm-modal-title" className="text-[20px] font-bold text-[#0F2544] tracking-tight">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="w-11 h-11 -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#52637A] hover:bg-[#0F2544]/8 hover:text-[#0F2544] cursor-pointer press-scale shrink-0"
            aria-label="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-2.5 text-[16px] text-[#334E68] leading-relaxed">{description}</p>
        <div className="mt-7 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="ios-btn ios-btn-secondary w-full sm:w-auto"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`ios-btn w-full sm:w-auto ${danger ? 'ios-btn-danger' : 'ios-btn-navy'}`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
