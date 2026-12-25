# Simulasi 3D kopi tiam pagi

Satu hari jualan di kios 4×5 m dengan teras 4×5 m, kios ke-5 dari 10 di bekas Terminal Bintoro, Demak, menghadap Jl. Diponegoro: dari buka rolling door pukul 05.20, melayani pembeli 06.00–11.00, sampai hitung kas.

## Menjalankan

Buka `index.html` di browser. Tidak perlu instalasi. Internet hanya dipakai untuk huruf (Google Fonts).

## Tiga cara memakai

- **Jadi penjual**: Anda berjalan sendiri, membuka kedai, mencatat pesanan, menerima bayaran, menyeduh, mengantar, dan membereskan meja. Yang tidak sempat Anda kerjakan diambil karyawan.
- **Tonton saja**: kedai berjalan sendiri, kamera bisa diputar.
- **Atur letak perabot**: geser dan putar perabot dari atas. Lebar jalan dihitung ulang setiap kali perabot dilepas, dan dampaknya bisa dibandingkan dengan susunan awal.

| Kendali | Laptop | HP |
| --- | --- | --- |
| Berjalan | W A S D, tahan Shift untuk lari | tuas kiri |
| Menoleh | seret tetikus, atau panah kiri dan kanan | geser layar |
| Bekerja | E, lalu 2 dan 3 untuk pilihan lain | tombol di kanan |
| Pandangan mata | V | tombol "Pandangan mata" |
| Jalan otomatis | O | tombol "Jalan otomatis" |
| Memutar perabot | R | tombol "Putar" |

## Isi

- `js/sim.js`: aturan kedai tanpa grafis (waktu, antrean, dapur, uang, jalur jalan). Harga dan asumsi awal ada di `MENU` dan `DEFAULTS`, letak perabot awal di `SUSUNAN`.
- `js/penjual.js`: kendali dan kamera pemain. `js/tata.js`: mengatur letak perabot.
- `js/orang.js`, `js/lakon.js`: tubuh orang dan gerakannya. `js/panggung.js`, `js/perabot.js`: perabot, alat, hidangan.
- `js/build.js`, `js/world.js`, `js/people.js`: bahan, bangunan dan sekitarnya, motor dan helm.
- `js/main.js`: kamera dan gambar 3D. `js/ui.js`: tombol, kasir, laporan, pengaturan.
- `orang/`: karakter dan rekaman gerak dari Microsoft Rocketbox (MIT), lihat [`orang/LISENSI.md`](orang/LISENSI.md).
- `vendor/three.min.js`: Three.js r160 (MIT).

## Uji

```
node test/sim.test.js [jumlah pembeli]
node test/penjual.test.js [jumlah pembeli] [jumlah hari]
```

Uji pertama menjalankan kedai otomatis beberapa hari. Uji kedua memainkan penjual dari buka sampai tutup.

## Yang belum pasti

Letak jalan dan panjang deretan diukur dari citra peta, bentuk bangunan mengikuti foto. Ukuran kios 4×5 m dan teras 5 m belum diukur di lapangan.

Jumlah pembeli, jam ramai, pilihan menu, harga jual, dan modal bahan adalah asumsi, bukan data Demak. Sumber angka lain tercantum di menu Atur.
