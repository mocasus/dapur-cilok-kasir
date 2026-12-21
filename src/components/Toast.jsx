import { useRef } from 'react';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';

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

  if (!toast) return null;
  return (
    <div ref={toastRef} className="toast" role="status" aria-live="polite">
      <span>{toast.message}</span>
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
    </div>
  );
}
