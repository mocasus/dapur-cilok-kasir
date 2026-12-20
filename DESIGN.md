# DESIGN.md - Kasir Dapur Cilok

Direction for the point-of-sale app.

## Who uses it

- Warung staff on an Android phone (primary): one thumb, standing, under time
  pressure, across a counter from a customer.
- Owner on a laptop (secondary): edits menu, reads history, changes store settings.

## Identity

- **System**: shadcn/ui language: white surfaces, zinc neutrals, 1px `#e4e4e7`
  borders, 8-14px radii, compact controls, black primary button. Motion follows
  the Animate UI feel: short distance, soft ease-out, no bounce, no looping.
- **Palette**: page `#fafafa`, surface `#ffffff`, muted `#71717a`, ink `#09090b`.
  One brand accent, brick `#a63a1e`, used only for the owner role chip and
  selected note chips. Red and green are status text only.
- **Typeface**: Geist for UI; Geist Mono only for the receipt because thermal
  output is monospace.
- **Motif**: the price and total anchor. Tabular numerals everywhere; the
  pay button carries the running total.

## Dials

ENERGY 1 / RHYTHM 1 / MOTION 2

- ENERGY 1: a tool, not a landing page. No hero, no badges, no ticker.
- RHYTHM 1: one screen, three zones (catalog, cart, payment).
- MOTION 2: dialogs rise and fade 10px, catalog cards enter with a 12ms stagger,
  cart rows fade in, drawer slides. All 220-260ms ease-out. No looping, no glow,
  no shine, disabled under `prefers-reduced-motion`.

## Layout rules

- Phone: catalog on top, cart as a right drawer opened by the floating total
  bar; Kelola becomes a full-screen sheet.
- Tablet and up (>= 820px): catalog left, cart right, both scroll independently.
- Tap targets >= 44px on coarse pointers. Every control has a visible label or an
  aria-label.

## Session gate

- First screen asks for the cashier name and a mode: Karyawan or Owner.
- Owner needs a PIN (4-6 digits). First time: create PIN, then repeat it in a
  second field. Both fields have an eye toggle to show or hide the digits.
- Every transaction stores the cashier name and role; the receipt prints
  `Kasir <name>`.

## Printing

- Receipt is 58mm by default (option 76 / 80 / A4). `@page` size follows the
  selected paper so the browser print dialog opens on the roll, not A4.
- Tapping "Cetak struk" opens a print options dialog first: pick Bluetooth, RawBT,
  or the browser print dialog. Unsupported options are disabled with a reason.
- QR is a raster image; the print rules force the final state so it cannot print
  blank.
