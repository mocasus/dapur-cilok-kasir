# Animation Improvement Plans — Kasir Dapur Cilok

Generated from `/improve-animations` audit at commit `20dad4c`.
All plans follow Emil Kowalski's animation philosophy and use only plain CSS + `useSwipeDismiss.js` (zero new dependencies).

| # | Plan | Severity | Category | Status |
| --- | --- | --- | --- | --- |
| 001 | [Remove catalog card stagger](001-remove-catalog-card-stagger.md) | HIGH | Purpose & frequency | DONE |
| 002 | [Interruptible toast transitions](002-interruptible-toast-transitions.md) | HIGH | Interruptibility | DONE |
| 003 | [Replace `transition: all`](003-replace-transition-all.md) | HIGH | Performance | DONE |
| 004 | [Refine `prefers-reduced-motion`](004-refine-reduced-motion.md) | MEDIUM | Accessibility | DONE |
| 005 | [Standardize easing tokens](005-standardize-easing-tokens.md) | MEDIUM | Easing & duration | DONE |
| 006 | [Gate touch `:hover` states](006-gate-touch-hover-states.md) | MEDIUM | Accessibility | DONE |
| 007 | [Interruptible mobile sheet entrance](007-interruptible-mobile-sheet.md) | MEDIUM | Interruptibility | DONE |
| 008 | [Consolidate `cardIn` and PayModal inline animation](008-consolidate-card-and-paymodal-motion.md) | LOW | Cohesion & tokens | DONE |
| 009 | [CustomerView QRIS, scrim, and receipt confirmation](009-customer-view-scrim-and-receipt-polish.md) | LOW | Missed opportunities | DONE |

## Recommended Execution Order

1. **005** — add `--ease-in-out`, `--ease-drawer`, and updated `--ease-out` tokens first (used by 001, 002, 003, 007, 009).
2. **001**, **002**, **003** — highest-leverage feel & performance fixes on hot cashier paths.
3. **004**, **006**, **007** — accessibility (reduced-motion & touch sticky hover) and swipe interruptibility.
4. **008**, **009** — cleanup & additive polish.

## Dependencies

- `007` and `009` reference `--ease-drawer` introduced by `005`.
- `001` removes `cardIn` from catalog cards; `008` cleans up the remaining `cardIn` callers (`.cart-item` and `.print-help-box`).

To execute a plan with `/improve-animations`: run `/improve-animations execute plans/005-standardize-easing-tokens.md` (or hand each file directly to an implementing agent).
