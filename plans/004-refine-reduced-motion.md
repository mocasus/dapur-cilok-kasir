# 004 — Refine `prefers-reduced-motion` to preserve opacity and spinner feedback

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 file, ~20 lines

## Problem

The global reduced-motion block in `src/styles/tokens.css:229-238` sets every animation and transition to `0.01ms !important`. That removes helpful opacity/color comprehension cues and freezes the `.spin` loading indicator so users with reduced motion enabled cannot tell whether Bluetooth discovery, OTA download, or cloud sync is active.

```css
/* src/styles/tokens.css:229-238 — current */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

## Target

Drop position/scale movement while preserving brief `opacity`/color fades and gentle loading spinners (`.spin` slowed softly or preserved so progress stays legible).

```css
/* target: src/styles/tokens.css */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
  }

  .modal,
  .mobile-bar,
  .cart-item,
  .print-help-box,
  .toast {
    animation-name: fadeIn !important;
    animation-duration: 160ms !important;
    animation-timing-function: ease !important;
  }

  .top-badge,
  .badge-qty {
    animation: none !important;
  }

  .cart,
  .modal {
    transition-property: opacity !important;
    transition-duration: 160ms !important;
    transition-timing-function: ease !important;
  }

  .product-card,
  .btn-primary,
  .btn-secondary,
  .btn-pay,
  .btn-hold,
  .btn-top,
  .session-pill,
  .level-btn {
    transition-property: background-color, border-color, color, opacity, box-shadow !important;
    transition-duration: 140ms !important;
  }

  .spin {
    animation: spin 1.6s linear infinite !important;
  }

  .toast-progress {
    animation-duration: 1ms !important;
  }
}
```

## Repo conventions to follow

- `@keyframes fadeIn` and `@keyframes spin` already exist in `src/styles/tokens.css:155-158, 221-226`.

## Steps

1. Replace lines 229–238 in `src/styles/tokens.css` with the Target reduced-motion block.

## Boundaries

- Do NOT modify `src/hooks/useSwipeDismiss.js` (it already has its own `prefersReducedMotion()` guard at line 7).
- Do NOT remove `@keyframes fadeIn` or `@keyframes spin`.
- Do NOT add new dependencies.
- If lines 229–238 no longer match commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0.
- **Feel check**:
  - In DevTools Rendering panel, enable `Emulate CSS media feature prefers-reduced-motion: reduce`.
  - Open a modal and toast: confirm they softly fade in with `opacity` (zero upward slide/bounce).
  - Trigger Bluetooth refresh / sync: confirm `.spin` still gently rotates to signal loading.
- **Done when**: reduced-motion users get zero spatial movement/bounce while keeping opacity cues and active loading spinners.
