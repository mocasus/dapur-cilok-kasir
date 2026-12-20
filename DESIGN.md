# DESIGN.md — Kasir Dapur Cilok

Direction for the point-of-sale app. Direction existed before this pass; this file
writes it down so the layout decisions can be checked against something.

## Who uses it

- Warung staff on an Android phone (primary): one thumb, standing, under time
  pressure, often across a counter from a customer.
- Owner on a laptop (secondary): edits menu, reads history, changes store settings.

## Identity

- **Palette**: paper warm neutral (`#EDE7DC` page, `#FFFFFF` card), ink `#1C1917`,
  one accent `#A63A1E` (brick red, the colour of the seblak broth). Green and red
  appear only as status text (change due, error). No gradients, no glow.
- **Typeface**: Plus Jakarta Sans for UI (legible at 12-14px, Indonesian text runs
  long); Bricolage Grotesque only for the store name and the cash total on the
  receipt. Monospace only for the receipt itself, because thermal output is
  monospace.
- **Motif**: the price is the anchor. Totals use tabular numerals and the display
  face; everything else defers to them.

## Dials

ENERGY 1 / RHYTHM 1 / MOTION 1

- ENERGY 1: this is a tool, not a landing page. No hero, no badges, no ticker.
- RHYTHM 1: one screen, three zones (catalog, cart, payment). Uniform on purpose.
- MOTION 1: hover and press states, drawer slide, receipt modal pop. No looping
  animations, no arrows flying to the cart, no shine sweeping across the pay button.

## Layout rules

- Phone: catalog on top, cart as a bottom sheet opened by the floating total bar.
- Tablet and up (>= 820px): catalog left, cart right, both scroll independently.
- Tap targets >= 44px. Every control has a visible text label or an aria-label.
- One focal point per screen: the pay button total.

## Printing

- Receipt is 58mm by default (option 76 / 80 / A4). `@page` size follows the
  selected paper so the browser print dialog opens on the roll, not A4.
- Tapping "Cetak struk" opens a print options dialog first: pick Bluetooth, RawBT,
  or the browser print dialog. No silent jump into the print preview.
- QR is a raster image; the print rules force the final state so it cannot print
  blank.
