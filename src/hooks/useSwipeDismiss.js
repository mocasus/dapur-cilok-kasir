import { useEffect, useRef } from 'react';

const IOS_SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const SNAP_BACK_MS = 380;
const DISMISS_MS = 280;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/* Direct-manipulation gesture helper following two-phase track/release rules:
 * - Track phase: writes transform & linked backdrop opacity directly on DOM nodes (zero React re-renders, zero inherited CSS vars).
 * - Release phase: velocity + distance aware dismissal using interruptible CSS transitions (never keyframes).
 */
export function useSwipeDismiss({
  axis = 'y', // 'y' = swipe down to dismiss, 'x' = swipe right to dismiss
  enabled = true,
  isOpen = true,
  onDismiss,
  containerRef,
  backdropRef,
  handleSelector = null,
  scrollContainerSelector = null,
  thresholdRatio = 0.34,
  velocityThreshold = 0.55 // px/ms
}) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!enabled || !isOpen) return;
    const el = containerRef?.current;
    if (!el) return;

    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastPos = 0;
    let lastTime = 0;
    let velocity = 0;
    let dragging = false;
    let cancelled = false;
    let baseTransform = '';

    const setBackdropOpacity = (ratio) => {
      const bd = backdropRef?.current;
      if (!bd) return;
      bd.style.transition = 'none';
      bd.style.opacity = String(Math.max(0, Math.min(1, ratio)));
    };

    const resetStyles = (animateBack = true) => {
      const bd = backdropRef?.current;
      const reduced = prefersReducedMotion();
      if (animateBack && !reduced) {
        el.style.transition = `transform ${SNAP_BACK_MS}ms ${IOS_SHEET_EASE}`;
        if (bd) bd.style.transition = `opacity ${SNAP_BACK_MS}ms ${IOS_SHEET_EASE}`;
      } else if (animateBack && reduced) {
        el.style.transition = 'transform 120ms ease-out';
        if (bd) bd.style.transition = 'opacity 120ms ease-out';
      } else {
        el.style.transition = 'none';
        if (bd) bd.style.transition = 'none';
      }
      el.style.transform = '';
      if (bd) bd.style.opacity = '';
      el.removeAttribute('data-swiping');
    };

    const finishDismiss = () => {
      const bd = backdropRef?.current;
      const reduced = prefersReducedMotion();
      const travel = axis === 'x' ? el.getBoundingClientRect().width : el.getBoundingClientRect().height;
      const ms = reduced ? 120 : DISMISS_MS;
      el.style.transition = `transform ${ms}ms ${IOS_SHEET_EASE}`;
      el.style.transform =
        axis === 'x' ? `translate3d(${travel + 24}px, 0, 0)` : `translate3d(0, ${travel + 24}px, 0)`;
      if (bd) {
        bd.style.transition = `opacity ${ms}ms ${IOS_SHEET_EASE}`;
        bd.style.opacity = '0';
      }
      el.removeAttribute('data-swiping');
      setTimeout(() => {
        el.style.transition = '';
        el.style.transform = '';
        if (bd) {
          bd.style.transition = '';
          bd.style.opacity = '';
        }
        onDismissRef.current?.();
      }, ms);
    };

    const isIgnoredTarget = (target) => {
      if (!(target instanceof Element)) return false;
      if (target.closest('[data-no-drag], input, textarea, select')) return true;
      if (handleSelector && !target.closest(handleSelector)) {
        // Also allow dragging down from top of scrolled body if scrollTop === 0
        if (scrollContainerSelector) {
          const scroller = target.closest(scrollContainerSelector);
          if (scroller && scroller.scrollTop > 2) return true;
          if (!scroller) return true;
        } else {
          return true;
        }
      }
      return false;
    };

    const onPointerDown = (e) => {
      if (e.button && e.button !== 0) return;
      if (isIgnoredTarget(e.target)) return;
      if (scrollContainerSelector && axis === 'y') {
        const scroller = e.target instanceof Element ? e.target.closest(scrollContainerSelector) : null;
        if (scroller && scroller.scrollTop > 2) return;
      }

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startTime = performance.now();
      lastTime = startTime;
      lastPos = axis === 'x' ? startX : startY;
      velocity = 0;
      dragging = false;
      cancelled = false;
      baseTransform = el.style.transform;
    };

    const onPointerMove = (e) => {
      if (pointerId === null || e.pointerId !== pointerId || cancelled) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!dragging) {
        const mainDelta = axis === 'x' ? dx : dy;
        const crossDelta = axis === 'x' ? dy : dx;
        if (Math.abs(mainDelta) < 8 && Math.abs(crossDelta) < 8) return;
        // Cancel if user is clearly scrolling the opposite axis or dragging negative when not rubber-banding yet
        if (Math.abs(crossDelta) > Math.abs(mainDelta)) {
          cancelled = true;
          pointerId = null;
          return;
        }
        // For vertical modal body drag, only take over when pulling downward
        if (axis === 'y' && mainDelta < 0 && scrollContainerSelector) {
          cancelled = true;
          pointerId = null;
          return;
        }
        dragging = true;
        el.setAttribute('data-swiping', '');
        el.style.transition = 'none';
        try {
          el.setPointerCapture(pointerId);
        } catch {
          // ignore browsers that disallow capture
        }
      }

      const now = performance.now();
      const raw = axis === 'x' ? dx : dy;
      const curPos = axis === 'x' ? e.clientX : e.clientY;
      const dt = now - lastTime;
      if (dt > 0) {
        velocity = (curPos - lastPos) / dt;
        lastPos = curPos;
        lastTime = now;
      }

      // Rubber-band past boundary (0.2 elastic resistance)
      const offset = raw < 0 ? raw * 0.2 : raw;
      el.style.transform =
        axis === 'x'
          ? `translate3d(${offset}px, 0, 0)`
          : `translate3d(0, ${offset}px, 0)`;

      const size = Math.max(
        180,
        axis === 'x' ? el.getBoundingClientRect().width : el.getBoundingClientRect().height
      );
      setBackdropOpacity(1 - Math.max(0, offset) / size);
    };

    const onPointerEnd = (e) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const wasDragging = dragging;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const totalOffset = axis === 'x' ? dx : dy;
      const size = Math.max(
        180,
        axis === 'x' ? el.getBoundingClientRect().width : el.getBoundingClientRect().height
      );
      pointerId = null;
      dragging = false;

      if (!wasDragging) {
        el.style.transform = baseTransform;
        return;
      }

      if (totalOffset > size * thresholdRatio || (totalOffset > 28 && velocity > velocityThreshold)) {
        finishDismiss();
      } else {
        resetStyles(true);
      }
    };

    el.addEventListener('pointerdown', onPointerDown, { passive: true });
    el.addEventListener('pointermove', onPointerMove, { passive: true });
    el.addEventListener('pointerup', onPointerEnd);
    el.addEventListener('pointercancel', onPointerEnd);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerEnd);
      el.removeEventListener('pointercancel', onPointerEnd);
      el.removeAttribute('data-swiping');
      el.style.transition = '';
      el.style.transform = '';
      if (backdropRef?.current) {
        backdropRef.current.style.transition = '';
        backdropRef.current.style.opacity = '';
      }
    };
  }, [enabled, isOpen, axis, containerRef, backdropRef, handleSelector, scrollContainerSelector, thresholdRatio, velocityThreshold]);
}
