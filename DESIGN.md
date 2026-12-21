# DESIGN.md — Kasir Dapur Cilok v2

Visual direction and interaction principles for the Dapur Cilok point-of-sale app.

## Who uses it

- **Warung staff on an Android phone (primary)**: one thumb, standing, under rush-hour pressure.
- **Owner on a laptop or tablet (secondary)**: edits menu & photos, manages store settings, reads omzet reports, voids mistaken orders, backs up data.

## Identity — Warm Warung Modern

- **Anchored to the real logo**: warm cream canvas (`#faf6f1`), crisp white cards (`#ffffff`), soft warm borders (`#e5d8c8`), espresso ink (`#1f1713`), and chili red-orange brand accent (`#c83214` / `#ea580c`) pulled directly from `logo-dapur-cilok.webp`.
- **Category color coding**: subtle tinted icon headers and top accent lines per category so 61 menu items can be scanned instantly without needing 61 uploaded photos.
- **Typography**:
  - `Plus Jakarta Sans` (self-hosted via `@fontsource/plus-jakarta-sans`) for headings, menu titles, prices, and primary CTAs.
  - `Geist` (local woff2) for UI controls and tabular numerals.
  - `Geist Mono` (local woff2) exclusively for thermal customer receipts and kitchen tickets.

## Interaction & Motion

- **Smart tap**: Seblak, Mie, Wonton, and Cilok Njedir open the quick variant sheet (Level 0–5, Mie flavor, quick notes, paid topping checklist). Non-spicy items add in 1 tap.
- **Split cart lines**: same item with different level/flavor/toppings/note stays on its own cart row.
- **Spring-smooth feedback**: dialogs and bottom sheets enter smoothly, in-cart badges pop on update, category chips fade subtly at the scroll edge, toast floats at top-center clear of modal actions and mobile cart bar. All animations respect `prefers-reduced-motion`.

## Printing

- Customer receipt and **Struk Dapur** (large queue number, Dine-in / Takeaway, customer name, items & spice notes, zero prices, zero QR).
- Print dialog offers **Pembeli**, **Dapur**, or **Keduanya** over **Dialog cetak browser**, **Bluetooth ESC/POS**, or **RawBT (Android)**.
- QR renders as a raster data URL so browser print/PDF never drops it; `@page` height dynamically tracks receipt length.
