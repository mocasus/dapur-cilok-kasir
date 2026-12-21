import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { CategoryIconById } from './Icons';

export function CustomSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Pilih...',
  className = '',
  style,
  compact = false,
  footerAction = null, // { label, onClick }
  ariaLabel
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [menuStyle, setMenuStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const selectedOpt = options.find((o) => o.value === value) || null;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const gap = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minW = Math.max(rect.width, compact ? 220 : 240);
    const width = Math.min(minW, vw - pad * 2);
    let left = rect.left;
    if (left + width > vw - pad) left = vw - pad - width;
    if (left < pad) left = pad;

    const spaceBelow = vh - rect.bottom - pad - gap;
    const spaceAbove = rect.top - pad - gap;
    const maxCap = Math.min(310, vh * 0.52);
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(maxCap, openUp ? spaceAbove : spaceBelow));

    setMenuStyle({
      left: `${Math.round(left)}px`,
      width: `${Math.round(width)}px`,
      maxHeight: `${Math.round(maxHeight)}px`,
      ...(openUp
        ? { bottom: `${Math.round(vh - rect.top + gap)}px`, top: 'auto', transformOrigin: 'bottom center' }
        : { top: `${Math.round(rect.bottom + gap)}px`, bottom: 'auto', transformOrigin: 'top center' })
    });
  }, [compact]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    setActiveIdx(selectedIndex);
  }, [open, selectedIndex, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (triggerRef.current?.contains(e.target)) return;
      if (menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onScroll = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      updatePosition();
    };
    const onResize = () => updatePosition();

    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const row = menuRef.current?.querySelector(`[data-opt-idx="${activeIdx}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIdx]);

  const handleSelect = (opt) => {
    onChange?.(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIdx(Math.max(0, options.length - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (options[activeIdx]) handleSelect(options[activeIdx]);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`cselect-trigger ${compact ? 'compact' : ''} ${open ? 'open' : ''} ${className}`}
        style={style}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
      >
        <span className="cselect-value">
          {selectedOpt?.icon && (
            <span
              className="cselect-ic"
              style={{
                background: selectedOpt.bg || 'var(--surface-2)',
                borderColor: selectedOpt.border || 'var(--line)',
                color: selectedOpt.color || 'var(--ink-soft)'
              }}
            >
              <CategoryIconById icon={selectedOpt.icon} size={compact ? 13 : 14} strokeWidth={2.2} />
            </span>
          )}
          <span className="cselect-label">{selectedOpt ? selectedOpt.label : placeholder}</span>
        </span>
        <span className="cselect-right">
          {typeof selectedOpt?.count === 'number' && !compact && (
            <span className="cselect-count num">{selectedOpt.count}</span>
          )}
          <ChevronDown size={16} className={`cselect-chevron ${open ? 'open' : ''}`} aria-hidden="true" />
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={listId}
            className="cselect-menu"
            role="listbox"
            style={menuStyle}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className="cselect-list">
              {options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-opt-idx={idx}
                    className={`cselect-opt ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => handleSelect(opt)}
                  >
                    <span
                      className="cselect-opt-ic"
                      style={{
                        background: opt.bg || 'var(--surface-2)',
                        borderColor: opt.border || 'var(--line)',
                        color: opt.color || 'var(--ink-soft)'
                      }}
                    >
                      {opt.icon ? (
                        <CategoryIconById icon={opt.icon} size={15} strokeWidth={2.1} />
                      ) : (
                        <span className="cselect-dot" />
                      )}
                    </span>
                    <span className="cselect-opt-copy">
                      <span className="cselect-opt-label">{opt.label}</span>
                      {opt.sublabel && <span className="cselect-opt-sub">{opt.sublabel}</span>}
                    </span>
                    {typeof opt.count === 'number' && (
                      <span className="cselect-opt-count num">{opt.count}</span>
                    )}
                    <span className="cselect-check" aria-hidden="true">
                      {isSelected && <Check size={15} strokeWidth={2.6} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {footerAction && (
              <div className="cselect-footer">
                <button
                  type="button"
                  className="cselect-add-btn"
                  onClick={() => {
                    setOpen(false);
                    footerAction.onClick?.();
                  }}
                >
                  <Plus size={14} strokeWidth={2.4} />
                  {footerAction.label}
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
