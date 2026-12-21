# 001 — Remove catalog card entrance stagger on high-frequency filtering

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: HIGH
- **Category**: Purpose & frequency
- **Estimated scope**: 2 files, ~10 lines

## Problem

Every time a cashier switches category chips or types in search, `.product-card` mounts with `cardIn` (`0.28s`) plus a per-card `animationDelay` up to `180ms`. Because cashiers tap categories and search 100+ times per day during rush hours, repeating an entrance stagger adds perceived lag to the most frequent surface in the app.

```css
/* src/styles/app.css:883-894 — current */
.product-card {
  position: relative;
  display: flex;
  flex-direction: column;
  text-align: left;
  padding: 12px;
  border-radius: var(--r-m);
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  transition: transform 0.16s var(--spring), border-color 0.16s, box-shadow 0.16s;
  animation: cardIn 0.28s var(--ease-out) both;
  overflow: hidden;
}
```

```jsx
/* src/components/Catalog.jsx:169,179 — current */
const delay = Math.min(idx * 14, 180);
...
                style={{
                  '--cat-bg': meta.bg,
                  '--cat-border': meta.border,
                  '--cat-color': meta.color,
                  animationDelay: `${delay}ms`
                }}
```

## Target

Catalog cards render immediately with zero entrance keyframe or stagger delay, while keeping crisp press feedback (`scale(0.97)` on `:active`).

```css
/* target: src/styles/app.css */
.product-card {
  position: relative;
  display: flex;
  flex-direction: column;
  text-align: left;
  padding: 12px;
  border-radius: var(--r-m);
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  transition: transform 160ms var(--ease-out), border-color 160ms ease, box-shadow 160ms ease;
  overflow: hidden;
}
```

```jsx
/* target: src/components/Catalog.jsx */
/* Remove const delay = Math.min(idx * 14, 180); and animationDelay */
                style={{
                  '--cat-bg': meta.bg,
                  '--cat-border': meta.border,
                  '--cat-color': meta.color
                }}
```

## Repo conventions to follow

- Motion tokens live in `src/styles/tokens.css` (`--ease-out`).
- Exemplar: `src/styles/app.css:945-947` already applies crisp press feedback `transform: scale(0.97)` on `.product-card:active:not(:disabled)`.

## Steps

1. In `src/styles/app.css` around line 891–892, replace `transition: transform 0.16s var(--spring), border-color 0.16s, box-shadow 0.16s;` with `transition: transform 160ms var(--ease-out), border-color 160ms ease, box-shadow 160ms ease;` and remove `animation: cardIn 0.28s var(--ease-out) both;`.
2. In `src/components/Catalog.jsx` around line 169 and 179, delete `const delay = Math.min(idx * 14, 180);` and remove `animationDelay: \`${delay}ms\`` from the card `style` object. Also drop unused `idx` parameter in `filtered.map((p, idx) => ...)` if unused.

## Boundaries

- Do NOT modify `.product-card` layout, padding, colors, badges, or click handlers.
- Do NOT remove `@keyframes cardIn` from `src/styles/tokens.css` (check plan 008 for remaining callers).
- Do NOT add new dependencies.
- If a line no longer matches commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0 with zero errors.
- **Feel check**:
  - Rapidly tap between 4–5 category chips (`Seblak`, `Mie`, `Minuman`, `Semua`): cards appear instantly with zero wave delay.
  - Type quickly in search: matching cards appear immediately without fading from bottom.
  - Tap and hold a card: subtle `scale(0.97)` press response still snaps back smoothly.
- **Done when**: no `cardIn` or `animationDelay` remains on catalog cards and `npm run build` passes.
