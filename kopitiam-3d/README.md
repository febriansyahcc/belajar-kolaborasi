# Simulasi 3D kopi tiam pagi

Satu hari jualan di kios 4×5 m dengan teras 4×5 m: dari buka rolling door pukul 05.20, melayani pembeli 06.00–11.00, sampai hitung kas.

## Menjalankan

Buka `index.html` di browser. Tidak perlu instalasi. Internet hanya dipakai untuk huruf (Google Fonts).

## Isi

- `js/sim.js`: mesin simulasi tanpa grafis (waktu, antrean, dapur, uang). Harga dan asumsi awal ada di `MENU` dan `DEFAULTS`.
- `js/build.js`, `js/world.js`, `js/people.js`: tekstur, bangunan, orang, motor.
- `js/main.js`: kamera dan gambar 3D. `js/ui.js`: kasir, laporan, pengaturan.
- `vendor/three.min.js`: Three.js r160 (lisensi MIT).

## Uji

`node test/sim.test.js`

Jumlah pembeli, jam ramai, pilihan menu, harga jual, dan modal bahan adalah asumsi, bukan data Demak. Sumber angka lain tercantum di menu Atur.
