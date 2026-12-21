# 003 — Replace all `transition: all` declarations with explicit properties

- **Status**: DONE
- **Commit**: 20dad4c
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 1 file, 9 lines

## Problem

Nine interactive selectors in `src/styles/app.css` use `transition: all`, which animates unintended properties (including layout/paint properties) off the GPU compositor — especially noticeable on budget Android/Huawei tablets.

Current occurrences (all in `src/styles/app.css`):

- Line 770 (`.stock-mode-btn`): `transition: all 0.15s;`
- Line 819 (`.chip`): `transition: all 0.16s var(--ease-out);`
- Line 1498 (`.btn-hold`): `transition: all 0.14s;`
- Line 1681 (`.level-btn`): `transition: all 0.14s var(--spring);`
- Line 1717 (`.choice-card`): `transition: all 0.14s;`
- Line 1755 (`.pill-choice`): `transition: all 0.14s;`
- Line 1823 (`.topping-btn`): `transition: all 0.14s;`
- Line 2005 (`.print-opt`): `transition: all 0.15s;`
- Line 2992 (`.printer-hero-ic`): `transition: all 0.2s var(--ease-out);`

## Target

Every selector animates only the exact properties it actually changes:

```css
/* src/styles/app.css:770 (.stock-mode-btn) */
transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease, box-shadow 150ms ease;

/* src/styles/app.css:819 (.chip) */
transition: border-color 160ms var(--ease-out), background-color 160ms var(--ease-out), color 160ms var(--ease-out), box-shadow 160ms var(--ease-out);

/* src/styles/app.css:1498 (.btn-hold) */
transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease, transform 140ms var(--ease-out);

/* src/styles/app.css:1681 (.level-btn) */
transition: transform 140ms var(--ease-out), border-color 140ms ease, background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;

/* src/styles/app.css:1717 (.choice-card) */
transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;

/* src/styles/app.css:1755 (.pill-choice) */
transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;

/* src/styles/app.css:1823 (.topping-btn) */
transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;

/* src/styles/app.css:2005 (.print-opt) */
transition: border-color 150ms ease, background-color 150ms ease;

/* src/styles/app.css:2992 (.printer-hero-ic) */
transition: background-color 200ms var(--ease-out), color 200ms var(--ease-out), border-color 200ms var(--ease-out);
```

## Repo conventions to follow

- Exemplar: `src/styles/app.css:3194` (`.printer-row`) already uses explicit `transition: border-color 0.15s ease, background 0.15s ease;`.

## Steps

1. Update each of the 9 lines listed in Problem in `src/styles/app.css` to the exact Target declaration.
2. Run a grep sweep for `transition:\s*all` across `src/` to confirm zero matches remain.

## Boundaries

- Do NOT alter colors, shadows, border-radius, padding, or layout of any component.
- Do NOT touch unrelated selectors.
- Do NOT add new dependencies.
- If a line no longer matches commit `20dad4c`, STOP and report.

## Verification

- **Mechanical**: `Select-String -Path src\**\*.css -Pattern "transition:\s*all"` returns 0 matches; `npm run build` exits 0.
- **Feel check**: toggle category chips, VariantSheet level/flavor/topping buttons, and print options — state feedback stays identical and crisp with zero unintended size/spacing shifts.
- **Done when**: zero `transition: all` declarations remain anywhere in `src/` and `npm run build` passes.
