# Lisensi karakter dan gerakan orang

Berkas di folder ini dibuat dari [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), commit `0943055db6ec570bcef9f2c8b41c9e5467c808f9`. Teks lisensi aslinya:

> MIT License
>
> Copyright (c) 2020 Microsoft
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Yang dipakai

- Kepala (`k*.js`): Male_Adult_09, 10, 14, 15; Business_Male_02, 05; Wood_Male_01; Female_Adult_06, 10; Business_Female_01; Medical_Female_01.
- Badan (`b*.js`): Male_Adult_09, 10, 15, 17; Business_Male_06; Wood_Male_01; Female_Adult_05, 06, 09, 10; Medical_Female_01.
- Gerakan (`gerak.js`): rekaman berjalan, berdiri, duduk, bangun, berbicara, mendengar, minum, memakai ponsel, dan bekerja di meja, versi pria dan wanita.

## Yang diubah

- Kepala dan badan dipisah supaya bisa dipasangkan, lalu disederhanakan menjadi tiga tingkat kerincian.
- Lapisan pakaian yang tersembunyi digeser ke dalam, paling jauh 4 cm, dan dibuang pada versi sederhana, supaya tidak menembus baju luar saat orangnya duduk atau berjalan.
- Pengaruh tulang pada kerudung Female_Adult_06 dan gamis Female_Adult_10 diratakan supaya lipatannya halus. Bagian tunik Female_Adult_06 yang tertutup kerudung dibuat bergerak bersama kerudung itu, dan yang tidak pernah terlihat dibuang.
- Tekstur diperkecil. Warna kulit, rambut, dan pakaian bisa diganti saat simulasi berjalan.
- Pada Male_Adult_09, tato dan kuncir dihapus, dan gambar di kausnya diganti kain polos. Rumbai kerudung Female_Adult_06 diganti tepi berkelim.
- Rekaman gerak dipotong dan disimpan pada 15 gambar per detik.
- Celemek (`c*.js`), peci, helm, dan motif batik dibuat sendiri untuk proyek ini. Gerakan menyeduh, menarik teh, menyapu, dan membawa nampan juga disusun sendiri di `js/lakon.js`.
