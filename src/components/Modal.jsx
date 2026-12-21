import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';

const openStack = [];

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  size = 'md',
  footer = null,
  zIndex = 60,
  hideClose = false,
  children
}) {
  const modalId = useId();
  const cardRef = useRef(null);
  const backdropRef = useRef(null);

  useSwipeDismiss({
    axis: 'y',
    enabled: !hideClose,
    isOpen: open,
    onDismiss: onClose,
    containerRef: cardRef,
    backdropRef,
    handleSelector: '.sheet-grab, .modal-head',
    scrollContainerSelector: '.modal-body',
    thresholdRatio: 0.3,
    velocityThreshold: 0.5
  });

  useEffect(() => {
    if (!open) return;
    openStack.push(modalId);
    const prevActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const onKeyDown = (e) => {
      if (openStack[openStack.length - 1] !== modalId) return;
      if (e.key === 'Escape' && !hideClose) {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
        return;
      }
      if (e.key === 'Tab' && cardRef.current) {
        const focusables = cardRef.current.querySelectorAll(
          'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      const idx = openStack.lastIndexOf(modalId);
      if (idx >= 0) openStack.splice(idx, 1);
      window.removeEventListener('keydown', onKeyDown);
      if (prevActive && prevActive.isConnected) prevActive.focus();
    };
  }, [open, modalId, onClose, hideClose]);

  if (!open) return null;

  const sizeClass = size === 'wide' ? 'modal-wide' : size === 'sm' ? 'modal-sm' : '';

  return (
    <div
      ref={backdropRef}
      className="modal-backdrop"
      style={{ zIndex }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !hideClose) onClose?.();
      }}
    >
      <div
        ref={cardRef}
        className={`modal ${sizeClass}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {!hideClose && (
          <div className="sheet-grab" aria-hidden="true">
            <span />
          </div>
        )}
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="modal-sub">{subtitle}</p>}
          </div>
          {!hideClose && (
            <button
              type="button"
              className="icon-btn"
              data-no-drag
              onClick={onClose}
              aria-label="Tutup dialog"
            >
              <X size={18} />
            </button>
          )}
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
