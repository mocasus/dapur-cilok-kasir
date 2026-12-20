# Kasir Dapur Cilok

Aplikasi kasir untuk **Dapur Cilok**: warung seblak, cilok, mie pedas, dan nasi lalapan. Berjalan di browser atau dipasang sebagai aplikasi. Data tersimpan di browser perangkat. Struk dicetak ke printer thermal 58mm / 76mm / 80mm / A4 lewat dialog cetak browser, Bluetooth langsung, atau RawBT.

**Live:** https://dapur-cilok-kasir.vercel.app · **Repo:** https://github.com/mocasus/dapur-cilok-kasir (deploy otomatis setiap push ke `main`).

## Alur pemakaian

1. **Mulai sesi**: isi nama kasir, pilih mode Karyawan atau Owner. Mode owner memakai PIN 4 sampai 6 angka. Saat pertama membuat PIN, ketik PIN lalu ulangi di field kedua supaya tidak salah ketik. Ikon mata di kedua field untuk menampilkan atau menyembunyikan angka. Nama kasir dan mode tercatat di setiap transaksi, riwayat, dan struk. Tombol sesi di topbar untuk ganti kasir.
2. **Jualan**: ketuk menu untuk masuk keranjang, atur jumlah, diskon rupiah, dan catatan per item.
3. **Bayar**: Tunai dengan keypad atau nominal cepat, atau QRIS dengan gambar QRIS merchant asli.
4. **Cetak**: tekan *Cetak struk*, lalu pilih tujuan di dialog: dialog cetak browser, Bluetooth langsung, atau RawBT.

Hak akses:

- Karyawan: katalog, keranjang, bayar, struk, riwayat transaksi.
- Owner: semua yang bisa dilakukan karyawan, plus Kelola (tambah, ubah, hapus menu) dan pengaturan toko (identitas, QR, ukuran kertas, printer, reset data).

## Fitur

- Katalog 61 menu Dapur Cilok dengan pencarian dan filter kategori.
- Catatan per item dengan tombol cepat Level 0–5 dan varian rasa Mie: Njedir, Juara, Jawara, Anak.
- Struk thermal: nama toko, alamat, telepon, nomor, waktu, metode, nama kasir, item dan catatan, subtotal, diskon, TOTAL, tunai atau QRIS, kembalian, catatan kaki, teks WiFi, dan QR.
- QR struk bisa diatur: WiFi toko atau tautan URL.
- Ukuran kertas 58mm, 76mm, 80mm, atau A4. Aturan `@page` mengikuti pilihan kertas.
- Riwayat transaksi dengan nama kasir, rekap transaksi dan omzet hari ini, klik transaksi untuk cetak ulang.
- Bisa dipasang sebagai PWA. Service worker menyimpan aset untuk mode offline.
- Pintasan keyboard: `/` cari menu, `F4` buka pembayaran, `Esc` tutup dialog atau keranjang.

## Cetak

- **Dialog cetak browser**: semua perangkat. Di Android Chrome, pilih printer thermal atau Simpan sebagai PDF. Ukuran kertas di pengaturan menentukan lebar struk dan `@page size`.
- **Bluetooth langsung**: Chrome atau Edge, printer thermal BLE (ESC/POS). Hubungkan printer di Kelola, tab Toko.
- **RawBT**: Android saja. Install app RawBT, pilih printer di dalamnya. Struk dikirim sebagai perintah ESC/POS.
- QR struk dibuat sebagai gambar raster dan aturan print memaksa state final, jadi QR tidak hilang di PDF.
- Untuk Bluetooth dan RawBT, ukuran modul QR menyesuaikan lebar kertas (32/42/48 kolom).

## Menjalankan lokal

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

PWA dan Web Bluetooth aktif lewat `https://` atau `http://localhost`.

## Catatan

- Data disimpan di `localStorage` perangkat. Tidak tersinkron antar perangkat.
- Tombol *Reset ke data demo* di Kelola, tab Toko mengembalikan menu, transaksi, dan pengaturan. PIN owner ikut terhapus.
- QRIS memakai gambar merchant asli Dapur Cilok (NMID `ID1024335917232`). Belum terhubung payment gateway, dana masuk dicek manual.
- Safari di iPhone dan iPad tidak mendukung Web Bluetooth. Pakai dialog cetak browser.
- Arah desain ada di `DESIGN.md`. Sistem visual memakai bahasa shadcn/ui (putih, zinc, border tipis, radius 8-14px, tombol utama hitam) dengan font Geist lokal. Animasi pendek 220-260ms mengikuti gaya Animate UI, tanpa loop, dan mati saat `prefers-reduced-motion`.

## Deploy

Proyek statis, terhubung ke Vercel dari GitHub. Setiap push ke `main` otomatis deploy production.

```
index.html                     aplikasi (HTML, CSS, JS inline)
manifest.webmanifest           manifest PWA
sw.js                          service worker
assets/                        logo, ikon, QRIS, qrcode.js, font lokal
vercel.json                    cleanUrls dan header
DESIGN.md                      arah desain
```
