# Kasir Dapur Cilok

Aplikasi kasir (POS) untuk **Dapur Cilok** — warung seblak, cilok, mie pedas & nasi lalapan. Berjalan di browser dan bisa dipasang sebagai aplikasi (PWA), dengan data tersimpan di browser perangkat. Struk bisa dicetak ke printer thermal **58mm / 76mm / 80mm / A4** lewat dialog print, **Bluetooth langsung (Web Bluetooth)**, atau **RawBT** di Android.

**Live:** https://dapur-cilok-kasir.vercel.app · **Repo:** https://github.com/mocasus/dapur-cilok-kasir (deploy otomatis ke Vercel setiap push ke `main`).

## Fitur

- **Katalog 61 menu asli Dapur Cilok** dengan kategori, deskripsi, harga, pencarian, dan filter kategori sticky di desktop.
- **Keranjang** dengan tambah/kurang jumlah, diskon rupiah, catatan per item, tombol cepat **Level 0–5** dan **varian rasa** Mie (Njedir/Juara/Jawara/Anak). Catatan dirapikan otomatis (Level → rasa → catatan lain).
- **Bayar Tunai** (keypad, nominal cepat, hitung kembalian) dan **QRIS** memakai **gambar QRIS merchant asli Dapur Cilok** (`assets/qris-dapur-cilok.jpg`) yang bisa diketuk untuk diperbesar layar penuh. Pembayaran QRIS dikonfirmasi manual setelah dana masuk.
- **Struk thermal**: nama toko, "SINCE 2022", alamat/telepon, item + catatan, subtotal, TOTAL, Tunai/QRIS + kembalian, teks terima kasih, **`Wifi DAPUR CILOK : followdapurcilok`**, dan **QR code** yang bisa dipindai.
- **QR struk bisa diatur** di **Kelola → Toko**: default WiFi toko (`WIFI:T:WPA;S:DAPUR CILOK;P:followdapurcilok;;`) atau mode tautan URL.
- **Tiga cara cetak struk** (pilih di **Kelola → Toko → Printer struk**):
  1. **Dialog cetak browser** — semua perangkat (PC/laptop/Android/iPhone/iPad). Ukuran kertas 58mm (disarankan), 76mm, 80mm, atau A4/Letter.
  2. **Bluetooth langsung (Web Bluetooth)** — Chrome/Edge di Android atau komputer. Printer harus mendukung BLE. Tombol *Hubungkan printer* + *Tes cetak* tersedia di pengaturan.
  3. **RawBT (Android)** — paling kompatibel untuk printer Bluetooth 58mm (termasuk ALGOO AT-58CT & printer thermal WOYA 58mm). Install app RawBT dari Play Store, pilih printer di dalam RawBT, lalu pilih mode ini. Aplikasi mengirim struk sebagai perintah **ESC/POS** (teks + QR + potong kertas) lewat intent RawBT.
- **Struk ESC/POS** untuk Bluetooth/RawBT: 32 kolom (58mm), 42 kolom (76mm), 48 kolom (80mm/A4), QR asli lewat perintah `GS ( k`, auto cut.
- **Riwayat transaksi** + rekap transaksi & omzet hari ini; klik transaksi untuk mencetak ulang struk.
- **Kelola menu** (tambah, ubah, hapus + urungkan) dan **pengaturan toko** (identitas, teks WiFi, QR struk, ukuran kertas, cara cetak, pasang aplikasi, reset data).
- **Bisa dipasang jadi aplikasi (PWA)**: tombol **Pasang app** di header (Chrome/Edge Android & komputer), atau di iPhone/iPad lewat Safari → **Bagikan → Tambah ke Layar Utama**. Aplikasi punya ikon sendiri, mode layar penuh, shortcut *Kasir* & *Riwayat*, dan tetap terbuka saat internet putus (service worker).
- **UI hidup & responsif**: animasi masuk kartu, item terbang ke keranjang, shimmer tombol bayar, uap mangkuk kosong, stempel LUNAS, ticker promo, latar aura lembut, transisi drawer; layout diuji dari 320px sampai 1920px (HP, tablet, iPad, laptop, desktop); mendukung `prefers-reduced-motion`.
- **Pintasan keyboard**: `/` cari menu, `F4` buka pembayaran, `Esc` tutup dialog/keranjang/QRIS.

## Menjalankan lokal

Cukup buka `index.html` di browser, atau jalankan server statis:

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

(PWA/service worker & Web Bluetooth aktif di `https://` atau `http://localhost`.)

## Catatan penting

- Semua data (menu, transaksi, pengaturan) disimpan di **localStorage browser** perangkat itu. Data tidak tersinkron antar perangkat; pindah browser/perangkat berarti mulai dari data awal.
- Tombol **Reset ke data demo** di **Kelola → Toko** mengembalikan menu & pengaturan ke bawaan.
- **QRIS**: gambar yang dipakai adalah QRIS merchant asli Dapur Cilok dari situs lama (NMID `ID1024335917232`, QR terverifikasi bisa di-decode). Aplikasi belum terhubung ke payment gateway; kasir menekan *Konfirmasi pembayaran diterima* setelah dana masuk.
- **Cetak Bluetooth di iPhone/iPad**: Safari tidak mendukung Web Bluetooth dan RawBT hanya untuk Android. Di iPhone/iPad gunakan **dialog cetak browser** (AirPrint / printer yang didukung) atau aplikasi bawaan printer.
- **QR saat dicetak**: QR struk disimpan sebagai gambar dan aturan print memaksa tampilan final (bukan state animasi), supaya tidak muncul kosong/tertipa. Untuk Bluetooth/RawBT, ukuran modul QR disesuaikan ukuran kertas.
- **Kalau printer tidak muncul di daftar Web Bluetooth**: printer kemungkinan hanya Bluetooth klasik (SPP) — gunakan mode **RawBT** di Android. Di komputer, gunakan dialog cetak dengan driver printer.
- Logo Dapur Cilok diambil dari situs sebelumnya (`dapurcilok.lovable.app`) dan dipotong/dioptimalkan untuk header.

## Deploy ke Vercel

Proyek statis, langsung diimpor dari GitHub (tanpa build command) atau:

```bash
vercel --prod
```

Struktur:

```
index.html                     aplikasi (HTML + CSS + JS inline)
manifest.webmanifest           manifest PWA
sw.js                          service worker (offline)
assets/logo-dapur-cilok.webp   logo header
assets/favicon.png
assets/icon-192.png, icon-512.png, icon-maskable-512.png, icon-180.png
assets/qrcode.js               QR Code Generator by Kazuhiko Arase (MIT)
assets/qris-dapur-cilok.jpg    QRIS merchant asli Dapur Cilok
vercel.json                    cleanUrls + header SW/manifest
```
