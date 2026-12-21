# 007 — Replace mobile modal `sheetIn` keyframe with interruptible transition

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: MEDIUM
- **Category**: Interruptibility
- **Estimated scope**: 1 file, ~15 lines

## Problem

On mobile viewports (`<= 819px`), `.modal` declares both a `transition` AND a `both`-filled `@keyframes` animation at the same time. If a cashier grabs the sheet handle right as it opens, `useSwipeDismiss` has to abruptly strip the running keyframe (`animation: none !important`), breaking smooth velocity continuity.

```css
/* src/styles/app.css:2846-2855 — current */
  .modal {
    max-width: 100%;
    max-height: 92vh;
    max-height: calc(var(--app-vh, 1vh) * 92);
    max-height: 92dvh;
    border-radius: 22px 22px 0 0;
    transition: transform 0.42s cubic-bezier(0.32, 0.72, 0, 1);
    animation: sheetIn 0.34s cubic-bezier(0.32, 0.72, 0, 1) both;
  }
```

## Target

Use CSS `@starting-style` + `transition` (no competing `animation: sheetIn`) so the sheet enters smoothly via a transition and can be caught/dragged at any millisecond without cancelling a keyframe.

```css
/* target: src/styles/app.css (inside @media max-width: 819px) */
  .modal {
    max-width: 100%;
    max-height: 92vh;
    max-height: calc(var(--app-vh, 1vh) * 92);
    max-height: 92dvh;
    border-radius: 22px 22px 0 0;
    animation: none;
    transform: translateY(0);
    opacity: 1;
    transition: transform 360ms var(--ease-drawer), opacity 220ms var(--ease-out);

    @starting-style {
      transform: translateY(40px);
      opacity: 0;
    }
  }
```

## Repo conventions to follow

- Depends gently on plan `005` adding `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);` in `src/styles/tokens.css` (or inline the curve temporarily if executed before `005`).
- Exemplar: `src/hooks/useSwipeDismiss.js:158` already clears `el.style.transition = 'none'` cleanly on drag start.

## Steps

1. In `src/styles/app.css` inside `@media (max-width: 819px)` around line 2846–2855, replace the `transition` + `animation: sheetIn` lines with the Target block.
2. Confirm desktop `.modal` (centered dialog) retains its normal `dialogIn` entrance.

## Boundaries

- Do NOT modify `src/components/Modal.jsx` or `src/hooks/useSwipeDismiss.js`.
- Do NOT remove `@keyframes sheetIn` until `.mobile-bar` (`app.css:2812`) is also checked (keep `sheetIn` intact in `tokens.css`).
- Do NOT add new dependencies.
- If lines 2846–2855 no longer match commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0.
- **Feel check**:
  - At mobile viewport (`390×844`) or on Android tablet, open a bottom sheet (`VariantSheet` / `PayModal`): it glides up smoothly from `translateY(40px)` with zero flash.
  - Grab the sheet handle mid-open (~100ms after tapping): it follows the finger seamlessly without snapping or jumping.
- **Done when**: mobile `.modal` opens via interruptible transition with `@starting-style` and `npm run build` passes.
