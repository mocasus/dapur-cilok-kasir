# 008 — Consolidate repeated `cardIn` animations and inline PayModal keyframes

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 3 files, ~20 lines

## Problem

1. `.cart-item` (`src/styles/app.css:1274`) replays `cardIn 0.2s` every time the cart list re-mounts or swaps (e.g., resuming held orders or switching mobile cart view), adding unnecessary visual jitter to functional order lines.
2. `.print-help-box` (`src/styles/app.css:2083`) also replays `cardIn 0.2s`.
3. `src/components/PayModal.jsx:180` hardcodes an inline `animation: 'dialogIn 0.2s var(--ease-out)'` instead of sharing a CSS class.

```css
/* src/styles/app.css:1266-1275 — current */
.cart-item {
  padding: 10px 11px;
  border-radius: var(--r-s);
  border: 1px solid var(--line);
  background: #fffdfb;
  display: flex;
  flex-direction: column;
  gap: 6px;
  animation: cardIn 0.2s var(--ease-out) both;
}

/* src/styles/app.css:2083 — current */
  animation: cardIn 0.2s var(--ease-out) both;
```

```jsx
/* src/components/PayModal.jsx:171-182 — current */
          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              padding: 18,
              maxWidth: 380,
              width: '92vw',
              textAlign: 'center',
              position: 'relative',
              animation: 'dialogIn 0.2s var(--ease-out)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
```

## Target

- `.cart-item`: subtle `fadeIn 150ms var(--ease-out)` only (or no entrance keyframe when editing qty/resuming held orders — preferred: zero keyframe, keep row snappy).
- `.print-help-box`: `fadeIn 180ms var(--ease-out) both` (calm opacity reveal when expanded).
- `PayModal.jsx`: extract zoom card styles into `.qris-zoom-card` in `src/styles/app.css` using `animation: dialogIn 200ms var(--ease-out) both;`.

## Repo conventions to follow

- Existing modal/dialog styles live in `src/styles/app.css` using `var(--ease-out)` and `@keyframes dialogIn` / `fadeIn` from `src/styles/tokens.css`.

## Steps

1. In `src/styles/app.css:1274`, remove `animation: cardIn 0.2s var(--ease-out) both;` from `.cart-item`.
2. In `src/styles/app.css:2083`, replace `animation: cardIn 0.2s var(--ease-out) both;` with `animation: fadeIn 180ms var(--ease-out) both;`.
3. Add `.qris-zoom-card` to `src/styles/app.css` with the exact styles from `PayModal.jsx:172-181`, and replace the inline `style` prop in `src/components/PayModal.jsx:171` with `className="qris-zoom-card"`.

## Boundaries

- Do NOT modify `PayModal` QRIS image, price header, close button, or click handlers.
- Do NOT remove `@keyframes cardIn` if any other file still references it (verify with grep first).
- Do NOT add new dependencies.
- If a line no longer matches commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0; grep confirms no inline `animation:` strings in `src/components/PayModal.jsx`.
- **Feel check**: resume a held order into the cart (rows appear crisply without bobbing), open a print help box (calm fade), and tap QRIS to zoom (centered dialog entrance identical to before).
- **Done when**: all 3 places are clean and `npm run build` passes.
