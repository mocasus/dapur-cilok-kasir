# Kasir Dapur Cilok v2

Aplikasi kasir (POS) modern untuk **Dapur Cilok** — warung seblak, cilok, mie pedas, wonton, dan nasi lalapan. Dibangun ulang dengan **Vite + React** modular, tampilan **Warm Warung Modern** yang selaras dengan logo Dapur Cilok, offline-first PWA, dan cetak struk thermal (pembeli & dapur).

**Live:** https://dapur-cilok-kasir.vercel.app · **Repo:** https://github.com/mocasus/dapur-cilok-kasir (otomatis build & deploy di Vercel setiap push ke `main`).

## Fitur Utama v2

- **Warm Warung Modern & Tipografi Lokal**: tema krem hangat + aksen merah-oranye cabai dari logo, warna & ikon SVG per kategori, badge `Best Seller`, foto menu opsional, pairing **Plus Jakarta Sans** + **Geist** + **Geist Mono** (self-hosted untuk mode offline).
- **Smart Tap & Split Item**:
  - Menu pedas/custom (Seblak, Mie, Wonton, Cilok Njedir) otomatis membuka sheet cepat: **Level 0–5**, **varian rasa Mie** (Njedir, Juara, Jawara, Anak), catatan cepat, & checklist **topping tambahan** yang langsung menghitung harga.
  - Menu non-pedas (Minuman, Nasi, Snack biasa) langsung masuk keranjang dengan 1 ketukan.
  - Item sama dengan level/rasa/topping/catatan berbeda otomatis dipisah menjadi baris berbeda di keranjang.
- **Tipe Pesanan, Nomor Antrian & Hold**: toggle **Makan di tempat / Bungkus**, input opsional Nama / No. meja, **nomor antrian harian otomatis** (`#001`, `#002`, ... reset setiap hari), dan tombol **Hold** ke laci **Antrian** (bisa dilanjut atau langsung dicetak struk dapurnya).
- **Stok Habis Cepat**: Karyawan maupun Owner bisa mengaktifkan mode **Stok** di katalog untuk menandai menu habis/tersedia dengan 1 ketukan.
- **Cetak Struk Pembeli & Struk Dapur**:
  - Mendukung **Dialog cetak browser** (58mm / 76mm / 80mm / A4 dengan `@page` dinamis + QR raster), **Bluetooth langsung (Web Bluetooth ESC/POS)**, dan **RawBT (Android ESC/POS)**.
  - Pilihan cetak: **Pembeli**, **Dapur** (no. antrian besar, tipe pesanan, nama, item + catatan tanpa harga & QR), atau **Keduanya**.
- **Hak Akses Karyawan vs Owner**:
  - **Karyawan**: jualan, Hold/lanjut antrian, cetak struk & ulang, toggle Stok habis.
  - **Owner** (PIN 4–6 angka, bisa **ganti PIN tanpa reset data**): Kelola menu (CRUD + upload foto otomatis dikompres + flag custom/best seller/habis), Pengaturan toko, **Void transaksi** (alasan + konfirmasi PIN, status `VOID` tetap tercatat), **Laporan omzet lengkap** (filter Hari ini / 7 hari / Semua, Tunai vs QRIS, menu terlaris), **Export CSV**, serta **Backup / Restore JSON**.
- **Migrasi Otomatis**: data lama `localStorage` (`kasir.dapurcilok.v2`) otomatis dimigrasikan ke format v3 (`kasir.dapurcilok.v3`).

## Menjalankan Lokal

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

## Struktur Proyek

```
index.html                   entry HTML Vite
vite.config.js               konfigurasi Vite
vercel.json                  build & header cache sw.js / manifest
public/
  manifest.webmanifest       manifest PWA
  sw.js                      service worker v6 (offline-first)
  assets/                    logo, ikon PWA, QRIS, font Geist lokal
src/
  data/defaults.js           61 menu, kategori, meta warna, konfigurasi toko
  utils/format.js            formatter Rupiah, antrian, varian & wrapping teks
  utils/qr.js                generator QR raster (data URL)
  utils/storage.js           adapter localStorage v3 + migrasi v2 + CSV/JSON
  utils/print.js             ESC/POS customer & kitchen, Bluetooth BLE, RawBT
  hooks/usePosState.js       state & aksi kasir terpusat
  components/                komponen UI modular (Catalog, Cart, VariantSheet, dll.)
  styles/                    tokens.css, app.css, receipt.css
```
