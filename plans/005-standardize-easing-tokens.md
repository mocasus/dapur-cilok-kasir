# 005 — Standardize easing tokens and tone down button overshoot

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 3 files, ~25 lines

## Problem

1. `--ease-out` in `src/styles/tokens.css:60` is `cubic-bezier(0.22, 1, 0.36, 1)` instead of the crisper standard `cubic-bezier(0.23, 1, 0.32, 1)`.
2. `--ease-drawer` (`cubic-bezier(0.32, 0.72, 0, 1)`) is not tokenized and is duplicated verbatim in `src/styles/app.css:2782, 2853, 2854` and `src/hooks/useSwipeDismiss.js:3`.
3. `src/styles/app.css:1572` uses bare `ease-out` (`animation: fadeIn 0.18s ease-out both;`).
4. Everyday POS buttons use `--spring` (`cubic-bezier(0.34, 1.45, 0.64, 1)`, high overshoot) on `src/styles/app.css:334` (`.btn-primary`) and `src/styles/app.css:1522` (`.btn-pay`), which mismatches a crisp cashier tool.

```css
/* src/styles/tokens.css:60-61 — current */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --spring: cubic-bezier(0.34, 1.45, 0.64, 1);
```

## Target

```css
/* target: src/styles/tokens.css */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --spring: cubic-bezier(0.34, 1.24, 0.64, 1);
```

- `src/styles/app.css:334` (`.btn-primary`): `transition: transform 150ms var(--ease-out), filter 150ms ease, box-shadow 150ms ease;`
- `src/styles/app.css:1522` (`.btn-pay`): `transition: transform 150ms var(--ease-out), filter 150ms ease;`
- `src/styles/app.css:1572` (`.modal-backdrop`): `animation: fadeIn 180ms var(--ease-out) both;`
- `src/styles/app.css:2782` (`.cart`): `transition: transform 420ms var(--ease-drawer);`
- `src/styles/app.css:2853` (`.modal`): `transition: transform 420ms var(--ease-drawer);`
- `src/styles/app.css:2854` (`.modal`): use `var(--ease-drawer)` (or see plan 007).
- `src/hooks/useSwipeDismiss.js:3`: keep `const IOS_SHEET_EASE = 'var(--ease-drawer)';` (or read token once via constant comment). Actually verify: setting inline `el.style.transition = 'transform 380ms var(--ease-drawer)'` is 100% valid in all modern browsers and Android WebView!

## Repo conventions to follow

- All shared design tokens live in `:root` inside `src/styles/tokens.css`.

## Steps

1. Update `--ease-out`, add `--ease-in-out` and `--ease-drawer`, and dial `--spring` overshoot from `1.45` down to `1.24` in `src/styles/tokens.css:60-61`.
2. Update `.btn-primary` (`app.css:334`), `.btn-pay` (`app.css:1522`), `.modal-backdrop` (`app.css:1572`), `.cart` (`app.css:2782`), and `.modal` (`app.css:2853`) to use the tokens above.
3. Update `IOS_SHEET_EASE` in `src/hooks/useSwipeDismiss.js:3` to `'var(--ease-drawer)'`.

## Boundaries

- Do NOT modify `--spring` usage on badge pop (`popBadge`) — subtle bounce there is fine.
- Do NOT touch component markup or logic.
- Do NOT add new dependencies.
- If a line no longer matches commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0; grep confirms `cubic-bezier(0.32, 0.72, 0, 1)` only appears once in `src/styles/tokens.css`.
- **Feel check**:
  - Press `.btn-primary` and `.btn-pay` repeatedly: response feels snappy and grounded (zero rubbery overshoot).
  - Open/close mobile cart drawer and drag-release a modal sheet: curve feels identically smooth with iOS-like deceleration.
- **Done when**: all curves flow through `src/styles/tokens.css` tokens and `npm run build` passes.
