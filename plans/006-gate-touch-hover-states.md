# 006 — Gate non-catalog `:hover` transitions behind `(hover: hover)`

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 file, ~40 lines

## Problem

Only `.product-card:hover` is wrapped in `@media (hover: hover) and (pointer: fine)` (`src/styles/app.css:924`). Interactive buttons hit heavily on Huawei Tab / Android touchscreens (`.btn-top`, `.session-pill`, `.chip`, `.btn-hold`, `.btn-pay`, `.print-opt`, `.printer-row`) still have ungated `:hover` rules, which cause sticky phantom hover highlights after tapping on touch devices.

Verified ungated `:hover` rules in `src/styles/app.css`:
- `.btn-top:hover` (line ~164)
- `.session-pill:hover` (line ~259)
- `.chip:hover` (line ~822)
- `.btn-hold:hover` (line ~1501)
- `.btn-pay:hover` (line ~1525)
- `.print-opt:hover:not(:disabled)` (line ~2008)
- `.printer-row:hover` (line ~3197)

## Target

Wrap those `:hover` rules in `@media (hover: hover) and (pointer: fine) { ... }` matching the existing pattern in `src/styles/app.css:924-930`, while leaving `:active` press feedback active on both touch and mouse devices.

```css
/* exemplar pattern already in src/styles/app.css:924-930 */
@media (hover: hover) and (pointer: fine) {
  .product-card:hover:not(:disabled) {
    transform: translateY(-2px);
    border-color: var(--cat-border, var(--line-strong));
    box-shadow: var(--shadow-md);
  }
}
```

## Repo conventions to follow

- Exemplar: `src/styles/app.css:924-930` (touch-safe hover gating).

## Steps

1. In `src/styles/app.css`, wrap each of the 7 `:hover` rules listed in Problem inside `@media (hover: hover) and (pointer: fine) { ... }`. (Keep `:active` and `:focus-visible` rules outside the media query.)
2. Verify no `:hover` rule accidentally dropped its closing brace or nested media query.

## Boundaries

- Do NOT remove `:active` or `:focus-visible` rules.
- Do NOT alter desktop hover colors or transitions.
- Do NOT add new dependencies.
- If a rule shifted or changed since commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0 with zero CSS parse warnings.
- **Feel check**:
  - On desktop mouse (or DevTools Device Toolbar = Desktop): hovering `.btn-top`, `.chip`, `.btn-pay`, `.print-opt`, `.printer-row` still highlights normally.
  - On touch emulation / real Huawei Tab: tapping `.btn-top`, `.chip`, or `.printer-row` never leaves a stuck hover background after lifting finger.
- **Done when**: all 7 listed `:hover` rules are gated under `@media (hover: hover) and (pointer: fine)` and `npm run build` passes.
