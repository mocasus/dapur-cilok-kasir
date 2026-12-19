# Kasir Dapur Cilok

Aplikasi kasir (POS) ringan untuk **Dapur Cilok** — warung seblak, cilok, mie pedas & nasi lalapan. Satu halaman HTML, tanpa server, data tersimpan di browser perangkat, dan struk bisa dicetak ke printer thermal 58mm / 80mm.

**Live:** https://dapur-cilok-kasir.vercel.app · **Repo:** https://github.com/mocasus/dapur-cilok-kasir (deploy otomatis ke Vercel setiap push ke `main`).

## Fitur

- Katalog 61 menu asli Dapur Cilok lengkap dengan kategori, deskripsi, dan harga. Pencarian & filter kategori tetap di atas saat daftar di-scroll (desktop).
- Keranjang dengan tambah/kurang jumlah, diskon rupiah, dan catatan per item. Untuk Mie dan Seblak ada tombol cepat **Level 0–5** dan **varian rasa** (Njedir/Juara/Jawara/Anak).
- Pembayaran **Tunai** (keypad + nominal cepat + hitung kembalian) dan **QRIS** (konfirmasi manual, mode demo).
- **Struk thermal siap cetak** (`Cetak struk` → dialog print browser): nama toko, "Since 2022", daftar item + catatan, total, LUNAS, teks **Wifi DAPUR CILOK : followdapurcilok**, dan **QR code** yang bisa dipindai.
- QR struk bisa diatur di **Kelola → Toko**: default berisi kredensial WiFi toko (scan → connect ke WiFi `DAPUR CILOK`), atau ganti ke mode tautan (URL menu/Instagram/WhatsApp).
- Ukuran kertas: **58mm (disarankan)**, 76mm, 80mm, atau A4/Letter untuk printer biasa — semua lewat dialog cetak yang sama.
- Riwayat transaksi + rekap transaksi & omzet hari ini; klik transaksi untuk melihat/mencetak ulang struk.
- Kelola menu (tambah, ubah, hapus + urungkan) dan pengaturan toko (identitas, teks WiFi, QR, ukuran kertas).
- Responsif: kasir desktop dengan keranjang di samping, atau HP/tablet dengan keranjang geser dari bawah.
- Pintasan keyboard: `/` untuk mencari menu, `F4` untuk membuka pembayaran, `Esc` untuk menutup dialog/keranjang.

## Menjalankan lokal

Cukup buka `index.html` di browser, atau jalankan server statis:

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

## Catatan penting

- Semua data (menu, transaksi, pengaturan) disimpan di **localStorage browser** perangkat itu. Data tidak tersinkron antar perangkat; pindah browser/perangkat berarti mulai dari data awal.
- Tombol `Reset ke data demo` di **Kelola → Toko** mengembalikan menu & pengaturan ke bawaan.
- **Cetak struk:** struk dicetak lewat dialog print browser. Pilih printer Anda (thermal 58mm disarankan), lalu samakan ukuran kertas di setelan printer dan di aplikasi (Kelola → Toko). QR di struk default berisi koneksi WiFi toko; scan untuk mencoba.
- QRIS di aplikasi ini bersifat pencatatan manual (belum terhubung ke payment gateway).
- Logo Dapur Cilok diambil dari situs sebelumnya (`dapurcilok.lovable.app`) dan dipotong/dioptimalkan untuk header.

## Deploy ke Vercel

Proyek ini statis, jadi bisa langsung diimpor ke Vercel lewat GitHub (root directory kosong, tanpa build command) atau:

```bash
vercel --prod
```

Struktur:

```
index.html
assets/logo-dapur-cilok.webp
assets/favicon.png
assets/qrcode.js   (library QR Code Generator by Kazuhiko Arase, MIT)
vercel.json
```
