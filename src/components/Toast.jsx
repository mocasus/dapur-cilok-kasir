import { useMemo, useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Printer,
  ShoppingBag,
  X
} from 'lucide-react';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';

function detectToastMeta(toast) {
  if (toast?.tone === 'success') return { tone: 'success', Icon: CheckCircle2 };
  if (toast?.tone === 'error') return { tone: 'error', Icon: AlertCircle };
  if (toast?.tone === 'warning') return { tone: 'warning', Icon: AlertTriangle };
  if (toast?.tone === 'print') return { tone: 'print', Icon: Printer };
  if (toast?.tone === 'cart') return { tone: 'cart', Icon: ShoppingBag };

  const msg = String(toast?.message || '').toLowerCase();
  if (/gagal|salah|ditolak|tidak dapat|tidak valid|timeout|error|terputus/.test(msg)) {
    return { tone: 'error', Icon: AlertCircle };
  }
  if (/habis|belum|mati|offline|kurang|void|batal|hapus|kosong/.test(msg)) {
    return { tone: 'warning', Icon: AlertTriangle };
  }
  if (/^\+\d+/.test(msg) || /keranjang|antrian disimpan|antrian dilanjutkan/.test(msg)) {
    return { tone: 'cart', Icon: ShoppingBag };
  }
  if (/struk|printer|mencetak|dicetak|test print|z-report|rawbt/.test(msg)) {
    return { tone: 'print', Icon: Printer };
  }
  if (/berhasil|selesai|tersimpan|disimpan|terhubung|tersinkron|terpasang|dipulihkan|diperbarui|ditambahkan|siap|terbaru/.test(msg)) {
    return { tone: 'success', Icon: CheckCircle2 };
  }
  return { tone: 'info', Icon: Info };
}

export function Toast({ toast, onDismiss }) {
  const toastRef = useRef(null);
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 819;

  useSwipeDismiss({
    axis: isMobile ? 'y' : 'x',
    enabled: !!toast,
    isOpen: !!toast,
    onDismiss,
    containerRef: toastRef,
    thresholdRatio: 0.35,
    velocityThreshold: 0.45
  });

  const meta = useMemo(() => detectToastMeta(toast), [toast]);

  if (!toast) return null;
  const { tone, Icon } = meta;
  const durationMs = toast.action ? 5200 : 2500;

  return (
    <div
      ref={toastRef}
      className={`toast toast-${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      <span className="toast-ic" aria-hidden="true">
        <Icon size={16} />
      </span>

      <span className="toast-msg">{toast.message}</span>

      {toast.action && (
        <button
          type="button"
          className="toast-action"
          data-no-drag
          onClick={() => {
            const fn = toast.action.onClick;
            onDismiss?.();
            fn?.();
          }}
        >
          {toast.action.label}
        </button>
      )}

      <button
        type="button"
        className="toast-close"
        data-no-drag
        aria-label="Tutup notifikasi"
        onClick={onDismiss}
      >
        <X size={14} />
      </button>

      <span
        key={toast.id}
        className="toast-progress"
        style={{ animationDuration: `${durationMs}ms` }}
        aria-hidden="true"
      />
    </div>
  );
}
