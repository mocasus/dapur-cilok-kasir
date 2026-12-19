# Kasir Dapur Cilok

Aplikasi kasir (POS) ringan untuk **Dapur Cilok** — warung seblak, cilok, mie pedas & nasi lalapan. Satu halaman HTML, tanpa server, data tersimpan di browser perangkat, dan struk bisa dicetak ke printer thermal 58mm / 80mm.

**Live:** https://dapur-cilok-kasir.vercel.app · **Repo:** https://github.com/mocasus/dapur-cilok-kasir (deploy otomatis ke Vercel setiap push ke `main`).

## Fitur

- Katalog 61 menu asli Dapur Cilok lengkap dengan kategori, deskripsi, dan harga.
- Keranjang dengan tambah/kurang jumlah, catatan per item (mis. `Level 3, Mie Juara`), dan diskon rupiah.
- Pembayaran **Tunai** (keypad + nominal cepat + hitung kembalian) dan **QRIS** (konfirmasi manual, mode demo).
- Struk untuk dicetak (`Cetak struk` → dialog print browser), ukuran kertas 58mm/80mm bisa dipilih di **Kelola → Toko**.
- Riwayat transaksi + rekap transaksi & omzet hari ini; klik transaksi untuk melihat/mencetak ulang struk.
- Kelola menu (tambah, ubah, hapus + urungkan) dan pengaturan toko (nama, alamat, telepon, catatan kaki struk, ukuran kertas).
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
- **Cetak struk:** struk dicetak lewat dialog print browser. Pilih printer thermal Anda, lalu samakan ukuran kertas (58mm/80mm) di setelan printer dan di aplikasi. Untuk hasil rapi, aktifkan "Background graphics" bila diperlukan.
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
vercel.json
```
