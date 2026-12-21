# 009 — Add polish transitions for CustomerView QRIS, cart scrim, and receipt confirmation

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: LOW
- **Category**: Missed opportunities
- **Estimated scope**: 2 files, ~35 lines

## Problem

Three additive UX seams currently snap abruptly or use un-tokenized timing:

1. `.scrim` (`src/styles/app.css:1551`) uses `transition: opacity 0.22s;` (un-tokenized bare `ease`), slightly out of sync with the mobile `.cart` slide curve (`cubic-bezier(0.32, 0.72, 0, 1)`).
2. In `src/components/CustomerViewModal.jsx:96`, toggling **Tampilkan QRIS** mounts `.cv-qris-panel` instantly with no entrance transition.
3. In `src/components/ReceiptModal.jsx`, completing a new transaction (`!fromHistory`) shows the same static heading with zero subtle celebratory confirmation cue.

## Target

1. `.scrim` uses `transition: opacity 320ms var(--ease-drawer);` matching `.cart` open/close motion.
2. `.cv-qris-panel` enters calmly with `opacity` + `translateY(8px)` (`200ms var(--ease-out)`).
3. In `ReceiptModal.jsx`, when `!fromHistory && !txn.voided`, display a subtle emerald check badge (`scale(0.96 -> 1)` + `opacity`, `220ms var(--ease-out)`) inside the subtitle or modal notice — respecting `prefers-reduced-motion` (fade only).

```css
/* target: src/styles/app.css */
.scrim {
  /* ...unchanged positioning/colors... */
  transition: opacity 320ms var(--ease-drawer);
}

.cv-qris-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 200ms var(--ease-out) both;
}

.rcpt-done-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--green-soft);
  color: var(--green);
  border: 1px solid #bbf7d0;
  font-size: 12px;
  font-weight: 700;
  align-self: center;
  animation: dialogIn 220ms var(--ease-out) both;
}
```

## Repo conventions to follow

- Depends on plan `005` (`--ease-drawer`, updated `--ease-out`).
- Uses existing `CheckCircle2` icon from `lucide-react` and existing `--green` / `--green-soft` tokens from `src/styles/tokens.css`.

## Steps

1. Update `.scrim` transition at `src/styles/app.css:1551` to `transition: opacity 320ms var(--ease-drawer);`.
2. Add `animation: fadeIn 200ms var(--ease-out) both;` to `.cv-qris-panel` in `src/styles/app.css` and add `.rcpt-done-pill` styles.
3. In `src/components/ReceiptModal.jsx`, import `CheckCircle2` from `lucide-react` and render `<div className="rcpt-done-pill"><CheckCircle2 size={14} /> Pembayaran diterima</div>` above the preview toggle when `!fromHistory && !txn.voided`.

## Boundaries

- Do NOT animate `ReceiptView` itself (it is also rendered into the hidden print container).
- Do NOT delay closing the modal or starting auto-print.
- Do NOT add new dependencies.
- If a line no longer matches commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0.
- **Feel check**:
  - Open/close mobile cart drawer: scrim opacity tracks smoothly with the drawer curve.
  - Toggle `Tampilkan QRIS` in `CustomerViewModal`: QRIS panel fades in smoothly without harsh snapping.
  - Complete a payment: `Pembayaran diterima` pill settles calmly above the receipt tabs without blocking any button.
- **Done when**: all 3 polish seams animate smoothly with repo tokens and `npm run build` passes.
