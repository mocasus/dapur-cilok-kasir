# 002 — Make Toast notifications interruptible without keyframe restarts

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: HIGH
- **Category**: Interruptibility
- **Estimated scope**: 3 files, ~45 lines

## Problem

When cashiers rapidly tap menu items (`+1 Seblak`, `+1 Es Teh`), `Toast.jsx` uses `key={toast.id}` so React unmounts and remounts the toast DOM node on every tap, restarting `@keyframes toastPopIn` / `toastPopInMobile` from zero with a bouncy `--spring` (`1.45` overshoot). In addition, `src/styles/tokens.css:199-218` keeps unused duplicate `@keyframes toastIn` and `toastInMobile`.

```jsx
/* src/components/Toast.jsx:54-65 — current */
  if (!toast) return null;
  const { tone, Icon } = meta;
  const durationMs = toast.action ? 5200 : 2500;

  return (
    <div
      key={toast.id}
      ref={toastRef}
      className={`toast toast-${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
```

```css
/* src/styles/app.css:2445 — current */
  animation: toastPopIn 0.28s var(--spring) both;

/* src/styles/app.css:2557-2577 — current */
@keyframes toastPopIn {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes toastPopInMobile {
  from {
    opacity: 0;
    transform: translate(-50%, 14px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
}

/* src/styles/app.css:2897 — current (inside @media max-width: 819px) */
    animation: toastPopInMobile 0.28s var(--spring) both;
```

## Target

Keep the toast container smoothly transitioned with `--ease-out` (no bouncy `1.45` overshoot), swap content in-place on rapid taps (only re-key the `.toast-progress` bar so the countdown resets without jumping the card), and remove dead `toastIn` / `toastInMobile` keyframes.

```css
/* target: src/styles/app.css */
.toast {
  /* ...unchanged layout/colors... */
  transition: transform 240ms var(--ease-out), opacity 200ms var(--ease-out);
  transform: translateY(0) scale(1);
  opacity: 1;
  @starting-style {
    opacity: 0;
    transform: translateY(10px) scale(0.97);
  }
}

@media (max-width: 819px) {
  .toast {
    left: 50%;
    bottom: max(84px, calc(env(safe-area-inset-bottom) + 78px));
    width: calc(100vw - 24px);
    max-width: 380px;
    transform: translateX(-50%) translateY(0) scale(1);
    white-space: normal;
    @starting-style {
      opacity: 0;
      transform: translateX(-50%) translateY(10px) scale(0.97);
    }
  }
}
```

```jsx
/* target: src/components/Toast.jsx */
/* Remove key={toast.id} from the outer .toast div, add key={toast.id} only on .toast-progress */
      <span
        key={toast.id}
        className="toast-progress"
        style={{ animationDuration: `${durationMs}ms` }}
        aria-hidden="true"
      />
```

## Repo conventions to follow

- Motion tokens live in `src/styles/tokens.css`.
- Exemplar: `src/hooks/useSwipeDismiss.js` already writes `data-swiping` to bypass transitions cleanly during drag.

## Steps

1. In `src/components/Toast.jsx`, remove `key={toast.id}` from the outer `.toast` element (line 60) and add `key={toast.id}` to `.toast-progress` (line 97) so the countdown resets cleanly without remounting the card.
2. In `src/styles/app.css`, replace `animation: toastPopIn 0.28s var(--spring) both;` (line 2445) with the transition + `@starting-style` block in Target.
3. In `src/styles/app.css` inside `@media (max-width: 819px)` (line 2897), replace `animation: toastPopInMobile 0.28s var(--spring) both;` with the mobile transition + `@starting-style` block in Target.
4. Remove `@keyframes toastPopIn` and `@keyframes toastPopInMobile` from `src/styles/app.css:2557-2577`.
5. Remove unused `@keyframes toastIn` and `@keyframes toastInMobile` from `src/styles/tokens.css:199-218`.

## Boundaries

- Do NOT modify toast tone detection, icons, colors, swipe-dismiss hook, or `.toast-progress` bar timing.
- Do NOT add new dependencies.
- If a line no longer matches commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0; grep confirms zero remaining references to `toastPopIn`, `toastPopInMobile`, `toastIn`, or `toastInMobile`.
- **Feel check**:
  - Rapidly tap 5 different menu items in 1 second: the toast card stays anchored smoothly while text/icon updates and only the bottom progress bar resets.
  - Swipe toast away on mobile viewport: dismisses smoothly without snapping.
  - In DevTools Animations panel at 10% speed, confirm entrance uses `translateY(10px) scale(0.97)` with crisp `ease-out` and zero overshoot.
- **Done when**: rapid item taps never jump/restart the toast container and `npm run build` passes.
