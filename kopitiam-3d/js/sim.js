/* Mesin simulasi: murni logika, tanpa grafis. Satuan waktu detik, jarak meter.
   Sumbu x sejajar jalan, z=0 garis rolling door, z positif ke arah jalan. */
(function (root) {
'use strict';

const MENU = {
  o:    { n: 'Kopi O',                 s: 'Kopi O',        st: 'brew',  a1: 25, p: 150, a2: 15, price: 10000, hpp: 2200 },
  susu: { n: 'Kopi susu',              s: 'Kopi susu',     st: 'brew',  a1: 30, p: 150, a2: 20, price: 15000, hpp: 3600 },
  es:   { n: 'Es kopi susu',           s: 'Es kopi susu',  st: 'brew',  a1: 30, p: 150, a2: 30, price: 16000, hpp: 4400 },
  teh:  { n: 'Teh tarik',              s: 'Teh tarik',     st: 'brew',  a1: 25, p: 150, a2: 40, price: 14000, hpp: 3000 },
  roti: { n: 'Roti srikaya',           s: 'Roti srikaya',  st: 'toast', a1: 20, p: 120, a2: 35, price: 18000, hpp: 5500 },
  telur:{ n: 'Telur setengah matang',  s: 'Telur ½ matang',st: 'egg',   a1: 15, p: 400, a2: 25, price: 14000, hpp: 4000 }
};
const DRINKS = ['o', 'susu', 'es', 'teh'];
const CAP = { brew: 4, toast: 3, egg: 4 };

const DEFAULTS = {
  nama: 'Kopi Tiam Pagi', saya: 'm', tirai: 0, bulan: 0, pelanggan: 50, staf: 1, qris: 40, spill: 1,
  sewa: 16000000, gaji: 3489893, hari: 26, util: 40000,
  price: Object.fromEntries(Object.entries(MENU).map(([k, m]) => [k, m.price])),
  hpp: Object.fromEntries(Object.entries(MENU).map(([k, m]) => [k, m.hpp]))
};

const T0 = 5 * 3600 + 1200, OPEN = 6 * 3600, CLOSE = 11 * 3600;
const HOURS = [.17, .31, .27, .15, .10];

/* ---------- perabot ----------
   Tiap perabot punya kerangka sendiri: x sepanjang badan, z ke arah muka. r = putaran per 90 derajat
   (0 muka ke jalan, 1 ke +x, 2 ke belakang, 3 ke -x); khusus meja payung r dalam derajat untuk letak kursinya. */
const { PI, sin, cos, hypot, min, max, abs, ceil, atan2 } = Math;
const JENIS = {
  bar:    { n: 'Bar seduh',        w: 3.2,  d: .6,  t: 1.9,  titik: { gelas: [-1.12, .58], brew: [-.42, .58], egg: [.42, .58], toast: [1.12, .58] } },
  layan:  { n: 'Meja layan',       w: 2.65, d: .55, t: 1.42, titik: { cashier: [-.95, -.55], pickup: [-.1, -.55], pajang: [.85, -.55], order: [-.95, .66], ambil: [-.1, .66] } },
  cuci:   { n: 'Bak cuci',         w: 1.5,  d: .5,  t: 1.2,  titik: { wash: [.2, .52] } },
  rak:    { n: 'Rak stok',         w: 1.2,  d: .4,  t: 1.7,  titik: { stok: [0, .5] } },
  kulkas: { n: 'Kulkas',           w: .62,  d: .6,  t: 1.72, titik: { kulkas: [0, .62] } },
  duo:    { n: 'Meja dua orang',   w: .6,   d: .5,  t: .74,  meja: 1 },
  payung: { n: 'Meja payung',      w: .6,   d: .6,  t: .74,  meja: 1, teras: 1 },
  papan:  { n: 'Papan menu berdiri', w: .6, d: .36, t: .95,  teras: 1 }
};
/* Tata letak awal: bar memanjang di dinding kiri, meja layan di tengah, 4 kursi dalam di dinding kanan. */
const SUSUNAN = [
  { id: 'bar',    j: 'bar',    x: -1.63, z: -2.05,  r: 1 },
  { id: 'layan',  j: 'layan',  x: -.125, z: -2.275, r: 1 },
  { id: 'cuci',   j: 'cuci',   x: -1.17, z: -4.66,  r: 0 },
  { id: 'rak',    j: 'rak',    x: .3,    z: -4.72,  r: 0 },
  { id: 'kulkas', j: 'kulkas', x: 1.59,  z: -4.6,   r: 0 },
  { id: 'd1',     j: 'duo',    x: 1.67,  z: -1,     r: 3 },
  { id: 'd2',     j: 'duo',    x: 1.67,  z: -3.05,  r: 3 },
  { id: 't1',     j: 'payung', x: -1.15, z: 3.85,   r: 45, n: 4 },
  { id: 't2',     j: 'payung', x: 1.15,  z: 2.5,    r: 45, n: 4 },
  { id: 't3',     j: 'payung', x: -1.15, z: .98,    r: 0,  n: 3 },
  { id: 'papan',  j: 'papan',  x: 1.68,  z: 3.78,   r: 0 }
];
const SLOT_X = [.65, -.1, -.85, -1.6];
const SLOTS = [];
[0, 4, -4].forEach((o, i) => SLOT_X.forEach(x => SLOTS.push({ x: x + o, z: 6.25, own: i === 0 })));
const LEBAR = .92; // lorong satu pengguna kursi roda (Permen PUPR 14/2017)

/* ---------- lokasi: bekas Terminal Bintoro, Demak ----------
   Muka kios menghadap Jl. Diponegoro. Azimut 62 derajat diukur dari garis pada citra peta. +x mengarah ke Jl. Sultan Fatah. */
const LOK = { lat: -6.8985812, lon: 110.6355736, arah: 62 };
const KIOS = Array.from({ length: 10 }, (_, i) => (i - 5) * 4), MILIK = 5; // kios ke-5 dari sisi Jl. Sultan Fatah
function sunPos(date, sec) { // jam WIB -> tinggi & azimut matahari (derajat)
  const r = PI / 180, n = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
  const B = 2 * PI * (n - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = 23.45 * r * Math.sin(2 * PI * (284 + n) / 365), lat = LOK.lat * r;
  const H = ((sec / 60 + eot + 4 * (LOK.lon - 105)) / 4 - 180) * r, sa = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(dec) - sa * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat))))); if (H > 0) az = 2 * PI - az; return { alt: alt / r, az: az / r };
}
const sunVec = p => { const r = (p.az - LOK.arah) * PI / 180, e = p.alt * PI / 180; return [-Math.sin(r) * Math.cos(e), Math.sin(e), Math.cos(r) * Math.cos(e)]; };
const tanggal = bulan => bulan ? new Date(new Date().getFullYear(), bulan - 1, 21) : new Date();
// Tirai gulung: sisi depan (z) dan sisi tenggara (x), turun sampai 75 cm dari lantai
const TIRAI = { z: 4.88, x: -1.97, x0: -1.97, x1: 1.0, z0: 1.0, bawah: .75, atas: 2.7 };
/* Apakah kepala orang duduk (1,15 m) kena matahari langsung? Pohon dan bangunan seberang tidak dihitung. */
function kenaMatahari(seat, v, L, payung, tirai) {
  if (v[1] < .05 || v[2] <= 0) return false; const x = seat.x, y = 1.15, z = seat.z, hit = t => [x + v[0] * t, y + v[1] * t, z + v[2] * t];
  let q; if (z < 0) { q = hit(-z / v[2]); if (abs(q[0]) > 1.8 || q[1] > 2.6) return false; } // dinding samping dan balok pintu
  q = hit((3.7 - y) / v[1]); if (q[2] < 1.05) return false; // atap dan tritisan
  if (payung) for (const [h, r] of [[2.1, .9], [2.3, .5]]) { q = hit((h - y) / v[1]); if (L.meja.some(t => !t.dalam && hypot(q[0] - t.x, q[2] - t.z) < r)) return false; }
  if (tirai) { q = hit((TIRAI.z - z) / v[2]); if (q[0] > TIRAI.x0 && q[0] < TIRAI.x1 && q[1] > TIRAI.bawah && q[1] < TIRAI.atas) return false;
    if (v[0] < 0) { q = hit((TIRAI.x - x) / v[0]); if (q[2] > TIRAI.z0 && q[2] < TIRAI.z && q[1] > TIRAI.bawah && q[1] < TIRAI.atas) return false; } }
  return true;
}

/* ---------- tata letak: dari daftar perabot dihitung kursi, titik kerja, antrean, dan jalur ---------- */
const G = .1, GX = -3, GZ = -5.1, GW = 60, GH = 138, LUAR = 2.94;
const R_MEJA = .3, R_KURSI = .64; // jari-jari meja; pusat kursi dari pusat meja
class Tata {
  constructor(isi, opt = {}) {
    this.isi = (isi || SUSUNAN).map(f => ({ ...f })); this.tirai = !!opt.tirai; this.f = {}; this.isi.forEach(f => this.f[f.id] = f);
    this.padat = []; this.meja = []; this.kursi = []; this.SPOT = { door: [0, .46, PI], lampu: [-1.5, -.2, -PI / 2] };
    const K = (x0, x1, z0, z1, t, id, teras) => this.padat.push({ x0, x1, z0, z1, t, id, teras });
    K(-9, -1.93, -9, .06, 4); K(1.93, 9, -9, .06, 4); K(-9, 9, -9, -4.93, 4); K(-2.1, -1.8, -.12, .16, 3); K(1.8, 2.1, -.12, .16, 3);
    for (const o of [-4, 0, 4]) K(-2 + o, 1.02 + o, 5.2, 7.35, 1.1, 'parkir');
    if (this.tirai) { K(TIRAI.x0 - .04, TIRAI.x1 + .04, TIRAI.z - .04, TIRAI.z + .04, 2.7, 'tirai'); K(TIRAI.x - .04, TIRAI.x + .04, TIRAI.z0 - .04, TIRAI.z + .04, 2.7, 'tirai'); }
    for (const f of this.isi) { const J = JENIS[f.j];
      for (const k in J.titik || {}) { const p = J.titik[k], q = this.ke(f, p[0], p[1]); this.SPOT[k] = [q[0], q[1], this.hadap(f) + (p[1] > 0 ? PI : 0)]; }
      if (f.j === 'payung') this.padat.push({ x: f.x, z: f.z, r: R_MEJA, t: J.t, id: f.id, teras: 1 }); else { const b = this.kotak(f); K(b[0], b[1], b[2], b[3], J.t, f.id, J.teras); }
    }
    for (const f of [...this.isi].sort((a, b) => (JENIS[b.j].teras || 0) - (JENIS[a.j].teras || 0))) { const J = JENIS[f.j];
      if (!J.meja) continue; const t = this.meja.length, dalam = !J.teras; this.meja.push({ x: f.x, z: f.z, dalam, id: f.id });
      const sudut = dalam ? [-1, 1].map(s => { const q = this.ke(f, s, 0); return atan2(q[1] - f.z, q[0] - f.x); }) : Array.from({ length: f.n }, (_, i) => (f.r + i * 360 / f.n) * PI / 180);
      sudut.forEach(a => { const c = cos(a), s = sin(a); this.kursi.push({ i: this.kursi.length, t, dalam, x: f.x + c * R_KURSI, z: f.z + s * R_KURSI, h: atan2(-c, -s), ang: a }); }); }
    this.lapis = [null, null]; this.cache = new Map(); this.simpan = this.gudang(); this.masuk(); this.antre();
  }
  hadap(f) { return f.j === 'payung' ? 0 : f.r * PI / 2; }
  ke(f, x, z) { const h = this.hadap(f), c = cos(h), s = sin(h); return [f.x + x * c + z * s, f.z - x * s + z * c]; }
  kotak(f) { const J = JENIS[f.j], b = f.j !== 'payung' && f.r % 2, w = (b ? J.d : J.w) / 2, d = (b ? J.w : J.d) / 2; return [f.x - w, f.x + w, f.z - d, f.z + d]; }
  /* jarak ke benda padat terdekat; nol berarti di dalamnya */
  bebas(x, z, saring) { let d = 9; for (const o of this.padat) { if (saring && !saring(o)) continue; const e = o.r ? hypot(x - o.x, z - o.z) - o.r : hypot(max(o.x0 - x, 0, x - o.x1), max(o.z0 - z, 0, z - o.z1)); if (e < d) d = e; } return max(0, d); }
  /* lapis 0 = kedai buka, lapis 1 = perabot teras masih di dalam */
  biaya(m) {
    if (this.lapis[m]) return this.lapis[m]; const C = new Float32Array(GW * GH), sar = m ? o => !o.teras && o.id !== 'tirai' : null;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = GX + (i + .5) * G, z = GZ + (j + .5) * G, d = this.bebas(x, z, sar); let c = d < .15 ? Infinity : d < .34 ? 1 + (.34 - d) * 16 : 1;
      for (const s of this.kursi) if ((!m || s.dalam) && hypot(x - s.x, z - s.z) < .3) c += 7; if (m && this.simpan) for (const s of this.simpan.semua) if (hypot(x - s[0], z - s[1]) < .34) c += 6; C[j * GW + i] = c; }
    return this.lapis[m] = C;
  }
  sel(x, z) { return [max(0, min(GW - 1, Math.floor((x - GX) / G))), max(0, min(GH - 1, Math.floor((z - GZ) / G)))]; }
  selBebas(x, z, C) {
    const [ci, cj] = this.sel(x, z);
    for (let r = 0; r < 24; r++) { let b = -1, bd = 1e9; for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (max(abs(i - ci), abs(j - cj)) !== r || i < 0 || j < 0 || i >= GW || j >= GH || C[j * GW + i] === Infinity) continue; const d = (i - ci) ** 2 + (j - cj) ** 2 + C[j * GW + i] * .2; if (d < bd) { bd = d; b = j * GW + i; } } if (b >= 0) return b; }
    return cj * GW + ci;
  }
  /* A* pada petak 10 cm */
  rute(s, e, m) {
    const key = (m * 9000 + s) * 9000 + e; let R = this.cache.get(key); if (R) return R; const C = this.biaya(m), n = GW * GH, g = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), H = [], ei = e % GW, ej = (e / GW) | 0;
    const push = (f, q) => { let i = H.push([f, q]) - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const pop = () => { const top = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= H.length) break; if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++; if (H[i][0] <= H[a][0]) break; [H[a], H[i]] = [H[i], H[a]]; i = a; } } return top; };
    g[s] = 0; push(0, s);
    while (H.length) { const q = pop()[1]; if (q === e) break; const i = q % GW, j = (q / GW) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GW || b >= GH) continue; const o = b * GW + a, c = C[o]; if (c === Infinity || (di && dj && (C[j * GW + a] === Infinity || C[b * GW + i] === Infinity))) continue; const ng = g[q] + c * (di && dj ? 1.4142 : 1); if (ng < g[o] - 1e-4) { g[o] = ng; from[o] = q; push(ng + hypot(a - ei, b - ej), o); } } }
    R = { ada: s === e || from[e] >= 0, biaya: g[e] * G, sel: [] }; if (R.ada) { for (let q = e; q !== -1; q = from[q]) R.sel.push([GX + (q % GW + .5) * G, GZ + (((q / GW) | 0) + .5) * G]); R.sel.reverse(); }
    if (this.cache.size > 5000) this.cache.clear(); this.cache.set(key, R); return R;
  }
  /* biaya garis lurus, dipakai untuk meluruskan jalur */
  lurus(a, b, C) { const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, ceil(L / .05)); let s = 0; for (let k = 0; k <= n; k++) { const [i, j] = this.sel(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), c = C[j * GW + i]; if (c === Infinity) return c; s += c; } return s / (n + 1) * L; }
  jalur(x0, z0, x1, z1, m = 0) {
    const C = this.biaya(m), awal = [x0, z0], akhir = [x1, z1], A = [], Z = [], tepi = (x, z) => [x < 0 ? -LUAR : LUAR, max(7.55, min(8.4, z))]; let a = awal, b = akhir;
    if (abs(x0) > LUAR) { if (abs(x1) > LUAR && x0 * x1 > 0) return [akhir]; a = tepi(x0, z0); A.push(a); } if (abs(x1) > LUAR) { b = tepi(x1, z1); Z.push(akhir); }
    const s = this.selBebas(a[0], a[1], C), e = this.selBebas(b[0], b[1], C), R = this.rute(s, e, m), P = [a, ...R.sel, b], Q = [0]; for (let i = 1; i < P.length; i++) Q.push(Q[i - 1] + min(60, this.lurus(P[i - 1], P[i], C)));
    const out = []; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && this.lurus(P[i], P[j], C) > (Q[j] - Q[i]) * 1.04 + .02) j--; out.push(P[j]); i = j; }
    return [...A, ...out, ...Z];
  }
  panjang(a, b, m = 0) { let x = a[0], z = a[1], d = 0; for (const p of this.jalur(a[0], a[1], b[0], b[1], m)) { d += hypot(p[0] - x, p[1] - z); [x, z] = p; } return d; }
  sampai(a, b, m = 0) { const C = this.biaya(m), s = this.selBebas(a[0], a[1], C), e = this.selBebas(b[0], b[1], C), [i, j] = this.sel(b[0], b[1]); return hypot(e % GW - i, ((e / GW) | 0) - j) < 2.5 && this.rute(s, e, m).ada; }
  /* tempat menyimpan perabot teras saat kios tutup: dari pintu ke dalam, tidak menutup jalan staf */
  gudang() {
    const S = this.SPOT, jaga = ['door', 'lampu', 'brew', 'egg', 'toast', 'gelas', 'cashier', 'pickup', 'pajang', 'wash'].map(k => S[k]).filter(Boolean), pakai = [], meja = this.meja.filter(t => !t.dalam), kursi = this.kursi.filter(k => !k.dalam), sar = o => !o.teras;
    const cari = r => { let b = null, bv = 1e9; for (let z = -.55; z > -4.6; z -= .1) for (let x = -1.7; x <= 1.7; x += .1) { if (this.bebas(x, z, sar) < r || jaga.some(p => hypot(p[0] - x, p[1] - z) < r + .3) || pakai.some(p => hypot(p[0] - x, p[1] - z) < r + p[2]) || this.kursi.some(k => k.dalam && hypot(k.x - x, k.z - z) < r + .2)) continue; const v = -z + abs(x - .8) * .35; if (v < bv) { bv = v; b = [x, z, r]; } } if (!b) { b = [.75, -2.4 - pakai.length * .04, r]; this.sesak = true; } pakai.push(b); return b; };
    const o = { meja: meja.map(() => cari(.31)), kursi: [], payung: [], papan: null }; let t = null; kursi.forEach((k, i) => { if (i % 4 === 0) t = cari(.27); o.kursi[k.i] = [t[0], t[1], i % 4]; }); meja.forEach((_, i) => o.payung.push(cari(.17))); o.papan = cari(.2); o.semua = pakai; return o;
  }
  /* titik di samping kursi (a), di depan kursi (f), dan letak duduk saat kursi ditarik (b) */
  masuk() {
    const asal = [1.5, 5]; for (const k of this.kursi) { const M = this.meja[k.t], u = [cos(k.ang), sin(k.ang)], tarik = k.dalam ? .27 : .32; k.tarik = tarik; let best = null, bv = 1e9;
      for (const w of [-1, 1]) for (const [r, d] of [[.82, 48], [.74, 52], [.9, 40], [.8, 62]]) { const q = k.ang + w * d * PI / 180, a = [M.x + r * cos(q), M.z + r * sin(q)]; let v = this.bebas(a[0], a[1]) < .16 || a[1] < -4.8 ? 60 : 0; v += abs(a[0]) > 2.12 && a[1] > 0 ? 20 : 0; for (const o of this.kursi) if (o !== k && hypot(o.x - a[0], o.z - a[1]) < .3) v += 15; if (v < 60) v += this.rute(this.selBebas(asal[0], asal[1], this.biaya(0)), this.selBebas(a[0], a[1], this.biaya(0)), 0).biaya; if (v < bv) { bv = v; best = a; } }
      const f = R_KURSI + tarik - .43, p = r => [M.x + u[0] * r, M.z + u[1] * r]; k.masuk = { a: best, f: p(f), b: p(R_KURSI + tarik), ha: atan2(M.x + u[0] * .84 - best[0], M.z + u[1] * .84 - best[1]) }; k.buntu = bv >= 60; }
    /* sisi meja tempat staf menyajikan: di antara kursi, paling dekat dari tempat ambil */
    this.sisi = this.meja.map((M, t) => { let b = null, bv = 1e9; for (let d = 0; d < 360; d += 15) for (const r of [.68, .78]) { const q = d * PI / 180, p = [M.x + r * cos(q), M.z + r * sin(q)]; if (this.bebas(p[0], p[1]) < .2 || (abs(p[0]) > 2 && p[1] > 0)) continue; let v = this.rute(this.selBebas(this.SPOT.pickup[0], this.SPOT.pickup[1], this.biaya(0)), this.selBebas(p[0], p[1], this.biaya(0)), 0).biaya + r; for (const k of this.kursi) { const e = hypot(k.x - p[0], k.z - p[1]); if (e < .52) v += (.52 - e) * 14; } if (v < bv) { bv = v; b = p; } } b = b || [M.x, M.z + .8]; return [b[0], b[1], atan2(M.x - b[0], M.z - b[1])]; });
  }
  antre() {
    const o = this.SPOT.order, P = [o, ...this.jalur(o[0], o[1], 1.5, 5.05)], Q = [[o[0], o[1]]]; let sisa = .66; for (let i = 1; i < P.length && Q.length < 8; i++) { let a = P[i - 1]; const b = P[i]; let L = hypot(b[0] - a[0], b[1] - a[1]); while (L >= sisa && Q.length < 8) { a = [a[0] + (b[0] - a[0]) * sisa / L, a[1] + (b[1] - a[1]) * sisa / L]; Q.push(a); L -= sisa; sisa = .62; } sisa -= L; } while (Q.length < 8) Q.push([1.5, 5.1]); this.QUEUE = Q;
    /* tempat menunggu pesanan bungkus: dekat meja layan, tidak di jalur */
    const C = [], am = this.SPOT.ambil; for (let z = -4.2; z < 4.6; z += .1) for (let x = -1.8; x <= 1.8; x += .1) { if (this.bebas(x, z) < .24 || this.kursi.some(k => hypot(k.x - x, k.z - z) < .5 || hypot(k.masuk.a[0] - x, k.masuk.a[1] - z) < .3) || this.sisi.some(p => hypot(p[0] - x, p[1] - z) < .42)) continue; if (['cashier', 'pickup', 'pajang', 'brew', 'egg', 'toast', 'gelas', 'wash'].some(k => hypot(this.SPOT[k][0] - x, this.SPOT[k][1] - z) < .6)) continue; let v = hypot(x - am[0], z - am[1]); for (const q of Q.slice(0, 5)) v += max(0, .62 - hypot(q[0] - x, q[1] - z)) * 7; v += hypot(o[0] - x, o[1] - z) < .7 ? 2 : 0; C.push([x, z, v]); }
    C.sort((a, b) => a[2] - b[2]); this.WAIT = []; for (const c of C) { if (this.WAIT.length >= 6) break; if (this.WAIT.every(w => hypot(w[0] - c[0], w[1] - c[1]) > .58)) this.WAIT.push([c[0], c[1], atan2(this.f.layan.x - c[0], this.f.layan.z - c[1])]); } if (!this.WAIT.length) this.WAIT.push([1.4, 4.6, PI]);
  }
  /* celah paling sempit pada jalur terlebar antara dua titik (termasuk kursi yang dirapatkan), dalam meter */
  lebar(a, b) {
    const H = .05, w = 120, h = 212, X = i => GX + (i + .5) * H, Z = j => GZ + (j + .5) * H, D = new Float32Array(w * h).fill(-1), S = new Float32Array(w * h).fill(-1), from = new Int32Array(w * h).fill(-1);
    const jr = (x, z) => { if (z > .1 && abs(x) > 2.02) return 0; let d = this.bebas(x, z, o => o.id !== 'parkir'); for (const k of this.kursi) d = min(d, hypot(k.x - x, k.z - z) - .21); return max(0, d); }, sel = p => max(0, min(h - 1, ((p[1] - GZ) / H) | 0)) * w + max(0, min(w - 1, ((p[0] - GX) / H) | 0)), s = sel(a), e = sel(b), ember = Array.from({ length: 101 }, () => []);
    const isi = (q, v, f) => { if (v > S[q]) { S[q] = v; from[q] = f; ember[min(100, (v * 100) | 0)].push(q); } }; isi(s, 1, -1);
    for (let k = 100; k > 0;) { const q = ember[k].pop(); if (q == null) { k--; continue; } if (q === e) break; if (((min(1, S[q]) * 100) | 0) > k) continue; const i = q % w, j = (q / w) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= w || y >= h) continue; const o = y * w + x; if (D[o] < 0) D[o] = jr(X(x), Z(y)); const dekat = min(hypot(X(x) - a[0], Z(y) - a[1]), hypot(X(x) - b[0], Z(y) - b[1])) < .42; isi(o, min(S[q], dekat ? 1 : D[o]), q); if (S[o] > min(1, S[q]) - 1e-6) k = max(k, min(100, (S[o] * 100) | 0)); } }
    if (S[e] <= 0) return { l: 0 }; let q = e, bq = -1, bd = 9; while (q >= 0) { const x = X(q % w), z = Z((q / w) | 0), dekat = min(hypot(x - a[0], z - a[1]), hypot(x - b[0], z - b[1])) < .42; if (!dekat && D[q] >= 0 && D[q] < bd) { bd = D[q]; bq = q; } q = from[q]; } if (bq < 0) return { l: 9 };
    let x = X(bq % w), z = Z((bq / w) | 0), m = bd; for (let k = 0; k < 40; k++) { let ok = 0; for (const [dx, dz] of [[.006, 0], [-.006, 0], [0, .006], [0, -.006]]) { const v = jr(x + dx, z + dz); if (v > m && hypot(x + dx - X(bq % w), z + dz - Z((bq / w) | 0)) < .045) { m = v; x += dx; z += dz; ok = 1; } } if (!ok) break; } return { l: m * 2, x, z };
  }
  /* pemeriksaan untuk mode geser perabot */
  periksa() {
    const P = [], S = this.SPOT, dalam = this.isi.filter(f => f.j !== 'payung'), nm = f => JENIS[f.j].n;
    for (const f of this.isi) { const b = this.kotak(f), J = JENIS[f.j]; if (J.teras ? b[2] < .1 || b[3] > 4.98 || b[0] < -2.03 || b[1] > 2.03 : b[2] < -4.94 || b[3] > -.02 || b[0] < -1.94 || b[1] > 1.94) P.push({ id: f.id, n: `${nm(f)} keluar dari ${J.teras ? 'teras' : 'kios'}` });
      for (const o of this.isi) if (o.id > f.id) { const c = this.kotak(o); if (min(b[1], c[1]) - max(b[0], c[0]) > .01 && min(b[3], c[3]) - max(b[2], c[2]) > .01) P.push({ id: f.id, id2: o.id, n: `${nm(f)} bertumpuk dengan ${nm(o).toLowerCase()}` }); } }
    for (const k of this.kursi) { const M = this.meja[k.t], d = this.bebas(k.x, k.z, o => o.id !== M.id && o.id !== 'parkir'); if (d < .17 || (!k.dalam && (abs(k.x) > 1.86 || k.z > 4.82 || k.z < .3))) P.push({ id: M.id, n: 'Kursi tidak muat', k: k.i }); }
    if (!P.length) { const luar = [1.5, 5]; for (const [k, n] of [['order', 'tempat memesan'], ['cashier', 'kasir'], ['pickup', 'tempat mengambil pesanan'], ['brew', 'tempat menyeduh'], ['toast', 'pemanggang roti'], ['egg', 'kompor'], ['wash', 'bak cuci']]) if (this.bebas(S[k][0], S[k][1]) < .14 || !this.sampai(luar, S[k])) P.push({ id: null, n: `Jalan ke ${n} tertutup`, x: S[k][0], z: S[k][1] }); if (this.kursi.some(k => k.buntu)) P.push({ id: this.meja[this.kursi.find(k => k.buntu).t].id, n: 'Ada kursi yang tidak bisa dicapai' }); if (this.sesak) P.push({ id: null, n: 'Perabot teras tidak muat disimpan di dalam', ringan: 1 }); }
    return P;
  }
  jalurUtama() { const S = this.SPOT, d = this.meja.findIndex(t => t.dalam), L = [['Teras ke tempat memesan', [1.5, 5], S.order], ['Bar ke teras (staf)', S.pickup, [this.sisi[0][0], this.sisi[0][1]]], ['Bar ke bak cuci', S.brew, S.wash]]; if (d >= 0) L.splice(1, 0, ['Tempat memesan ke meja dalam', S.order, this.sisi[this.meja.length - 1]]); return L.map(([n, a, b]) => ({ n, ...this.lebar(a, b) })); }
  /* mendorong lingkaran (badan orang) keluar dari benda padat */
  dorong(p, r = .2, daftar = this.padat) { for (let k = 0; k < 3; k++) for (const o of daftar) { if (o.id === 'parkir') continue; let dx, dz, d; if (o.r) { dx = p.x - o.x; dz = p.z - o.z; d = hypot(dx, dz) || 1e-4; const m = o.r + r; if (d < m) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } continue; } const cx = max(o.x0, min(p.x, o.x1)), cz = max(o.z0, min(p.z, o.z1)); dx = p.x - cx; dz = p.z - cz; d = hypot(dx, dz); if (d > 1e-5) { if (d < r) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } } else { const e = [[p.x - o.x0 + r, -1, 0], [o.x1 - p.x + r, 1, 0], [p.z - o.z0 + r, 0, -1], [o.z1 - p.z + r, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += e[1] * e[0]; p.z += e[2] * e[0]; } } return p; }
}

/* ---------- lintasan motor ---------- */
function motorPath(slot, out) {
  const L = 10.2, P = [], x = slot.x; let n0 = 0;
  const bez = (a, b, c, d, n) => { for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; P.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]); } };
  if (!out) { P.push([x - 34, L]); P.push([x - 4, L]); bez([x - 4, L], [x - 1.2, L], [x, L - .3], [x, 8.1], 14); P.push([x, slot.z]); }
  else { P.push([x, slot.z]); P.push([x, 7.4]); bez([x, 7.4], [x, 9.2], [x - .5, L - .2], [x - 2.0, L], 12); n0 = P.length; P.push([22, L]); bez([22, L], [27, L], [29.5, 7], [29.5, 2], 10); P.push([29.5, -45]); }
  const path = lintasan(P); path.mundur = n0 ? path.pts[n0 - 1].s : 0; return path;
}
function lintasan(titik) { const pts = titik.map(p => ({ x: p[0], z: p[1], s: 0 })); let s = 0; for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); pts[i].s = s; } return { pts, len: s }; }
function along(p, s) {
  const a = p.pts; let i = 1; while (i < a.length - 1 && a[i].s < s) i++;
  const A = a[i - 1], B = a[i], k = Math.max(0, Math.min(1, (s - A.s) / (B.s - A.s || 1)));
  return { x: A.x + (B.x - A.x) * k, z: A.z + (B.z - A.z) * k, h: Math.atan2(B.x - A.x, B.z - A.z) };
}

/* ---------- simulasi ---------- */
const halus = (a, b, t) => { t = max(0, min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
class Sim {
  constructor(cfg, opt = {}) {
    this.cfg = Object.assign({}, DEFAULTS, cfg);
    let s = (opt.seed ?? Math.floor(Math.random() * 1e9)) >>> 0; this.benih = s;
    this.rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.L = opt.tata || new Tata(this.cfg.susun, { tirai: !!this.cfg.tirai }); this.S = this.L.SPOT;
    this.play = !!opt.play; this.auto = !!opt.auto; this.tgl = tanggal(this.cfg.bulan); this.t = T0; this.phase = 'setup'; this.id = 1; this.ev = [];
    this.w = { door: 0, lamp: 0, flame: 0, water: 28, kas: 0, roti: 0, gelas: 0, sapu: 0, tirai: 0, payung: 0 };
    const taruh = () => ({ st: 'in', by: null }), L = this.L;
    this.barang = { meja: L.meja.filter(t => !t.dalam).map(taruh), kursi: L.kursi.filter(k => !k.dalam).map(taruh), payung: L.meja.filter(t => !t.dalam).map(() => ({ st: 'in', by: null, buka: 0 })), papan: taruh() };
    this.seats = L.kursi.map(k => ({ ...k, g: null, dirty: false, items: [], geser: 0 }));
    this.slots = SLOTS.map(s => ({ ...s, m: null }));
    this.workers = [];
    for (let i = 0; i < 1 + this.cfg.staf; i++) this.workers.push({ id: 'w' + i, i, staff: true, name: i ? 'Karyawan ' + i : 'Anda', x: .2 + i * .8, z: 1.5 + i * .5, h: PI, path: [], q: [], pose: 'stand', v: 1.25, look: i, dist: 0, kendali: this.play && !i });
    this.people = []; this.groups = []; this.motors = []; this.queue = []; this.tickets = []; this.gelas = 0;
    this.stats = { rev: 0, hpp: 0, cust: 0, trx: 0, lost: {}, lostN: 0, waits: [], rate: [], items: {}, hour: [0, 0, 0, 0, 0], tunai: 0, qris: 0, peakMotor: 0, peakSeat: 0, peakQueue: 0, panas: HOURS.map(() => [0, 0]), dine: 0, away: 0 };
    this.tx = []; this.jobs = this.makeSetup(); this.arrivals = this.makeArrivals(); this.arrived = 0;
  }
  R(a, b) { return a + (b - a) * this.rnd(); }
  pick(list) { let r = this.rnd() * list.reduce((a, x) => a + x[1], 0); for (const x of list) if ((r -= x[1]) <= 0) return x[0]; return list[0][0]; }
  emit(type, d) { this.ev.push({ type, t: this.t, ...d }); }

  makeArrivals() {
    const out = []; let n = 0;
    while (n < this.cfg.pelanggan) {
      const size = min(this.cfg.pelanggan - n, this.pick([[1, 50], [2, 35], [3, 15]])); n += size;
      const h = this.pick(HOURS.map((w, i) => [i, w]));
      const t = min(OPEN + (h + this.rnd()) * 3600, CLOSE - 600 * this.rnd() - 300);
      const people = [];
      const dine = this.rnd() < .7;
      for (let i = 0; i < size; i++) {
        const o = [this.pick([['susu', 38], ['o', 20], ['es', 14], ['teh', 28]])];
        if (this.rnd() < .4) o.push('roti');
        if (dine && this.rnd() < .15) o.push('telur');
        people.push(o);
      }
      out.push({ t, size, people, dine, motor: this.rnd() < .8, qris: this.rnd() * 100 < this.cfg.qris, look: Math.floor(this.rnd() * 1e6), patience: this.R(480, 780), dwell: this.R(18, 38) * 60 });
    }
    return out.sort((a, b) => a.t - b.t);
  }

  /* ---- langkah persiapan ----
     Jenis langkah: {go} berjalan, {garis} geser lurus, {alih} berpindah selama sec detik, {wait} bekerja di tempat, {fn} kejadian. */
  makeSetup() {
    const W = this.w, B = this.barang, S = this.S, L = this.L, X = this, di = (k, sec, pose, tick, d) => [{ go: S[k] }, { wait: sec, pose, face: S[k][2], tick, d }];
    const teras = L.meja.map((m, i) => ({ ...m, i })).filter(m => !m.dalam), sapu = [[-1.2, 4.55], [-.2, 4.5], [.8, 4.5], [1.5, 4.2], [.6, 3.6], [-.5, 3.4], [-1.4, 3.2], [-1.3, 2.3], [-.3, 2.3], [.8, 2.4], [1.4, 1.6], [.3, 1.5], [-.7, 1.4], [-1.3, .7], [0, .7]];
    const jobs = [
      { k: 'door', n: 'Buka rolling door', di: S.door, q: () => [{ go: S.door }, { wait: 26, pose: 'pintu', face: PI, d: { buka: 1 }, tick: p => { W.door = halus(.5, .92, p); if (p > .5 && !W.bunyi) { W.bunyi = 1; X.emit('door'); } } }] },
      { k: 'lamp', n: 'Nyalakan lampu', need: ['door'], di: S.lampu, q: () => [...di('lampu', 3, 'saklar', p => { if (p > .5) W.lamp = 1; })] },
      { k: 'air', n: 'Rebus air sampai 95°C', need: ['lamp'], di: S.egg, q: w => [...di('egg', 1.6, 'ambilCeret'), { fn: () => { w.carry = 'ceret'; } }, { go: S.wash }, { fn: () => { w.carry = null; } }, { wait: 25, pose: 'isiCeret', face: S.wash[2] }, { fn: () => { w.carry = 'ceret'; } }, { go: S.egg }, { fn: () => { w.carry = null; w.bawaCeret = true; } }, { wait: 45, pose: 'kompor', face: S.egg[2], tick: p => { if (p > .6) W.flame = 1; } }, { fn: () => { w.bawaCeret = false; } }] },
      { k: 'sapu', n: 'Sapu teras', need: ['door'], di: sapu[0], q: w => [{ fn: () => { w.alat = 'sapu'; } }, ...sapu.flatMap(([x, z], i) => [{ go: [x, z] }, { wait: 24, pose: 'sapu', face: i % 2 ? .4 : -.4 }]), { fn: () => { w.alat = null; W.sapu = 1; } }] },
      { k: 'gelas', n: 'Tata gelas, bubuk kopi, saringan kain', need: ['lamp'], di: S.gelas, q: () => di('gelas', 500, 'tata', p => W.gelas = p, { t: 'gelas' }) },
      { k: 'meja', n: `Keluarkan ${B.meja.length} meja dan ${B.kursi.length} kursi`, need: ['sapu'], di: () => [L.simpan.meja[0][0], L.simpan.meja[0][1] + .5], q: w => { const q = []; teras.forEach((m, i) => q.push(...X.angkut(w, [B.meja[i]], 'meja', L.simpan.meja[i], L.sisi[m.i], [m.x, m.z], 5))); const K = L.kursi.filter(k => !k.dalam); for (let i = 0; i < K.length; i += 2) { const l = K.slice(i, i + 2).filter(k => k.t === K[i].t); if (l.length < 2) i--; q.push(...X.angkut(w, l.map(k => B.kursi[k.i]), 'kursi', L.simpan.kursi[l[0].i], l[0].masuk.a, [l[0].x, l[0].z], 5)); } return q; } },
      { k: 'payung', n: `Pasang dan buka ${B.payung.length} payung`, need: ['meja'], di: () => [L.simpan.payung[0][0], L.simpan.payung[0][1] + .5], q: w => { const q = []; teras.forEach((m, i) => q.push(...X.angkut(w, [B.payung[i]], 'payung', L.simpan.payung[i], L.sisi[m.i], [m.x, m.z], 4), { wait: 12, pose: 'payung', face: L.sisi[m.i][2], tick: p => B.payung[i].buka = halus(.15, .9, p) })); q.push({ fn: () => W.payung = 1 }); return q; } },
      ...(X.cfg.tirai ? [{ k: 'tirai', n: 'Turunkan tirai gulung', need: ['payung'], di: [-.55, 4.6], q: () => [{ go: [-.55, 4.6] }, { wait: 24, pose: 'tirai', face: 0, tick: p => W.tirai = p * .5 }, { go: [-1.72, 2.45] }, { wait: 24, pose: 'tirai', face: -PI / 2, tick: p => W.tirai = .5 + p * .5 }] }] : []),
      { k: 'roti', n: 'Isi etalase roti dan srikaya', need: ['lamp'], di: S.pajang, q: () => di('pajang', 480, 'tata', p => W.roti = p, { t: 'roti' }) },
      { k: 'kas', n: 'Hitung uang kembalian, pasang QRIS', need: ['lamp'], di: S.cashier, q: () => di('cashier', 260, 'hitung', p => W.kas = p) },
      { k: 'papan', n: 'Pasang papan menu di depan', need: ['payung'], di: () => [L.simpan.papan[0], L.simpan.papan[1] + .5], q: w => { const p = L.f.papan; return X.angkut(w, [B.papan], 'papan', L.simpan.papan, [p.x - .75, p.z + .15], [p.x, p.z], 4); } }
    ];
    jobs.forEach(j => { j.st = 'todo'; if (typeof j.di === 'function') j.di = j.di(); });
    return jobs;
  }
  makePack() {
    const W = this.w, B = this.barang, S = this.S, L = this.L, X = this, di = (k, sec, pose, tick, d) => [{ go: S[k] }, { wait: sec, pose, face: S[k][2], tick, d }], teras = L.meja.map((m, i) => ({ ...m, i })).filter(m => !m.dalam);
    const j = [
      { k: 'p1', n: X.cfg.tirai ? 'Gulung tirai, tutup dan masukkan payung' : 'Tutup dan masukkan payung', di: L.sisi[teras[0].i], q: w => { const q = X.cfg.tirai ? [{ go: [-.55, 4.6] }, { wait: 24, pose: 'tirai', face: 0, tick: p => W.tirai = 1 - p }] : []; teras.forEach((m, i) => q.push({ go: L.sisi[m.i] }, { wait: 9, pose: 'payung', face: L.sisi[m.i][2], tick: p => B.payung[i].buka = 1 - halus(.1, .9, p) }, ...X.angkut(w, [B.payung[i]], 'payung', L.sisi[m.i], X.dekat(L.simpan.payung[i]), L.simpan.payung[i], 1, true))); q.push({ fn: () => W.payung = 0 }); return q; } },
      { k: 'p2', n: 'Matikan kompor, cuci alat', di: S.egg, q: () => [...di('egg', 8, 'kompor', p => { if (p > .5) W.flame = 0; }), ...di('wash', 380, 'cuci'), { fn: () => { W.gelas = .4; W.roti = 0; } }] },
      { k: 'p3', n: 'Masukkan papan, kursi, dan meja', need: ['p1'], di: [L.f.papan.x - .75, L.f.papan.z + .15], q: w => { const p = L.f.papan, q = X.angkut(w, [B.papan], 'papan', [p.x - .75, p.z + .15, PI / 2], X.dekat(L.simpan.papan), L.simpan.papan, 1, true), K = L.kursi.filter(k => !k.dalam); for (let i = 0; i < K.length;) { const l = K.slice(i, i + 2).filter(k => k.t === K[i].t), k = l[0]; q.push(...X.angkut(w, l.map(o => B.kursi[o.i]), 'kursi', [...k.masuk.a, atan2(k.x - k.masuk.a[0], k.z - k.masuk.a[1])], X.dekat(L.simpan.kursi[k.i]), L.simpan.kursi[k.i], 1, true)); i += l.length; } teras.slice().reverse().forEach(m => { const i = teras.findIndex(o => o.i === m.i); q.push(...X.angkut(w, [B.meja[i]], 'meja', L.sisi[m.i], X.dekat(L.simpan.meja[i]), L.simpan.meja[i], 1, true)); }); return q; } },
      { k: 'p4', n: 'Hitung kas dan cocokkan catatan', need: ['p2'], di: S.cashier, q: () => [...di('cashier', 220, 'hitung'), { fn: () => W.kas = 0 }] },
      { k: 'p5', n: 'Matikan lampu, tutup rolling door', need: ['p3', 'p4'], di: S.lampu, q: w => [...di('lampu', 3, 'saklar', p => { if (p > .5) W.lamp = 0; }), { fn: () => X.workers.forEach((o, i) => { if (o !== w && !o.kendali) o.q = [{ go: [1.5, 1.4 + i * .6] }]; }) }, { go: S.door }, { wait: 22, pose: 'pintu', face: PI, d: { buka: 0 }, tick: p => { W.door = 1 - halus(.1, .5, p); if (p > .1 && W.bunyi) { W.bunyi = 0; X.emit('door'); } } }] }
    ];
    j.forEach(x => x.st = 'todo'); return j;
  }
  /* berdiri di sebelah barang yang tersimpan */
  dekat(s) { let b = null, bv = 1e9; for (const [dx, dz] of [[0, .5], [.48, .1], [-.48, .1], [.36, .36], [-.36, .36], [0, -.5]]) { const p = [s[0] + dx, s[1] + dz], d = this.L.bebas(p[0], p[1], o => !o.teras); const v = d < .2 ? 50 - d * 20 : -dz; if (v < bv) { bv = v; b = p; } } return b; }
  angkut(w, barang, jenis, dari, ke, titik, sec, masuk) {
    const a = masuk ? dari : this.dekat(dari), h0 = masuk ? dari[2] : atan2(dari[0] - a[0], dari[1] - a[1]), h1 = atan2(titik[0] - ke[0], titik[1] - ke[1]);
    return [{ go: a }, { wait: jenis === 'meja' ? 2.4 : 1.8, pose: 'angkat', face: h0, d: { jenis } }, { fn: () => { barang.forEach(o => { o.st = 'bawa'; o.by = w; }); w.carry = jenis; w.bawa = barang; } },
      { go: ke }, { wait: 1.4, pose: 'turunkan', face: h1, d: { jenis } }, { fn: () => { barang.forEach(o => { o.st = masuk ? 'in' : 'out'; o.by = null; }); w.carry = w.bawa = null; } }, { wait: sec, pose: 'atur', face: h1, d: { jenis } }];
  }
  bisa(j) { return j.st === 'todo' && (j.need || []).every(n => this.jobs.find(x => x.k === n).st === 'done'); }
  kerjakan(w, j) { j.st = 'run'; j.w = w; w.job = j; w.q = [...j.q(w), { fn: () => { j.st = 'done'; w.job = null; this.emit('job', { k: j.k, n: j.n }); } }]; }

  /* ---- gerak & antrean langkah tiap orang ---- */
  laju(a) { return a.v * (a.carry === 'meja' || a.carry === 'payung' ? .72 : a.carry === 'nampan' || a.carry === 'kotor' || a.carry === 'kursi' ? .82 : a.pelan ? .75 : 1); }
  move(a, dt) {
    const v = this.laju(a);
    while (dt > 1e-6 && a.path.length) {
      const [x, z] = a.path[0], dx = x - a.x, dz = z - a.z, d = hypot(dx, dz), m = v * dt;
      if (d > 1e-4) a.h = atan2(dx, dz);
      if (d <= m) { a.x = x; a.z = z; a.path.shift(); dt -= d / v; a.dist = (a.dist || 0) + d; }
      else { a.x += dx / d * m; a.z += dz / d * m; a.dist = (a.dist || 0) + m; dt = 0; }
    }
    a.pose = a.path.length ? 'walk' : a.rest || 'stand';
    return dt;
  }
  goTo(a, x, z) { a.path = this.L.jalur(a.x, a.z, x, z, this.phase === 'setup' || this.phase === 'pack' ? 1 : 0); }
  run(a, dt) {
    while (a.q.length) {
      const s = a.q[0];
      if (s.go) { // pemain berjalan sendiri sampai dekat, lalu dirapikan ke titiknya
        if (a.kendali && !this.auto && !a.otomatis && !s.i && hypot(a.x - s.go[0], a.z - s.go[1]) > .8) { a.tuju = s.go; a.pose = a.jalan ? 'walk' : 'stand'; return 0; }
        if (!s.i) { s.i = 1; a.rest = null; a.tuju = null; this.goTo(a, s.go[0], s.go[1]); } dt = this.move(a, dt); if (a.path.length) return 0; a.q.shift(); if (a.otomatis === 1) a.otomatis = 0; }
      else if (s.garis) { if (!s.i) { s.i = 1; a.path = [s.garis]; a.pelan = true; } dt = this.move(a, dt); if (a.path.length) return 0; a.pelan = false; a.q.shift(); }
      else if (s.alih) {
        if (!s.i) { s.i = 1; s.left = s.sec; s.dr = [a.x, a.z]; } if (s.face != null) a.h = s.face; a.pose = s.pose; a.lama = s.sec; a.d = s.d; const u = min(dt, s.left); s.left -= u; dt -= u; a.u = 1 - s.left / s.sec;
        a.x = s.dr[0] + (s.alih[0] - s.dr[0]) * a.u; a.z = s.dr[1] + (s.alih[1] - s.dr[1]) * a.u; if (s.tick) s.tick(a.u); if (s.left <= 1e-6) a.q.shift(); else return 0;
      } else if (s.wait != null) {
        if (!s.i) { s.i = 1; s.left = s.wait; if (s.face != null) a.h = s.face; }
        a.pose = s.pose || a.rest || 'stand'; a.lama = s.wait; a.d = s.d; const u = min(dt, s.left); s.left -= u; dt -= u; a.u = 1 - s.left / s.wait; if (s.dari != null) a.u = s.dari + (s.ke - s.dari) * a.u;
        if (s.tick) s.tick(a.u);
        if (s.left <= 1e-6) a.q.shift(); else return 0;
      } else { a.q.shift(); s.fn(); }
    }
    return dt;
  }

  step(dt) { while (dt > 0 && this.phase !== 'done') { const d = min(dt, .5); this._step(d); dt -= d; } }
  _step(dt) {
    this.t += dt;
    const W = this.w;
    if (W.flame) W.water = min(95, W.water + dt * 67 / 720); else W.water = max(28, W.water - dt * .01);
    while (this.arrived < this.arrivals.length && this.arrivals[this.arrived].t <= this.t) this.arrive(this.arrivals[this.arrived++]);
    if (this.phase === 'setup' && this.t >= OPEN && this.ready()) { this.phase = 'open'; this.emit('open'); }
    if (this.phase === 'open' && this.t >= CLOSE) { this.phase = 'closing'; this.emit('close'); this.groups.forEach(g => { if (g.until) g.until = min(g.until, this.t + this.R(60, 900)); }); }
    if (this.phase === 'closing' && !this.groups.some(g => g.st !== 'gone' && g.st !== 'out') && this.workers.every(w => !w.q.length || w.santai) && !this.seats.some(s => s.dirty)) { this.phase = 'pack'; this.workers.forEach(w => { w.q = []; w.path = []; w.carry = null; }); this.jobs = this.makePack(); this.emit('pack'); }
    if (this.phase === 'pack' && this.jobs.every(j => j.st === 'done')) { this.phase = 'done'; this.emit('done'); }
    for (const m of this.motors) this.stepMotor(m, dt);
    this.motors = this.motors.filter(m => m.st !== 'gone');
    for (const g of this.groups) this.stepGroup(g, dt);
    this.groups = this.groups.filter(g => g.st !== 'gone');
    this.people = this.people.filter(p => !p.gone);
    this.stepQueue(dt);
    for (const tk of this.tickets) for (const it of tk.items) if (it.st === 'wait' && this.t >= it.at) it.st = 'due';
    for (const w of this.workers) { if (!w.q.length || w.santai) this.assign(w); const left = this.run(w, dt); if (!w.q.length && left > 0 && !w.kendali) this.move(w, 0); if (w.kendali && !w.q.length && !w.path.length) w.pose = w.jalan ? 'walk' : 'stand'; }
    const s = this.stats, jm = Math.floor((this.t - OPEN) / 3600);
    if (this.t >= OPEN && jm < 5 && this.t >= (this.tSun || 0)) { this.tSun = this.t + 300; const v = sunVec(sunPos(this.tgl, this.t)); s.panas[jm][0] += this.L.kursi.filter(q => kenaMatahari(q, v, this.L, this.w.payung > .5, this.w.tirai > .9)).length; s.panas[jm][1]++; }
    s.peakQueue = max(s.peakQueue, this.queue.length);
    s.peakMotor = max(s.peakMotor, this.slots.filter(x => x.m).length);
    s.peakSeat = max(s.peakSeat, this.seats.filter(x => x.g).length);
  }
  ready() { return this.jobs.every(j => j.st === 'done') && this.w.water >= 90; }

  /* ---- pembagian kerja ---- */
  assign(w) {
    if (w.kendali && !this.auto) return; w.santai = false;
    if (this.phase === 'setup' || this.phase === 'pack') {
      const j = this.jobs.find(j => this.bisa(j) && !(this.play && this.t < (j.tunda || 0)));
      if (j) { if (this.play && !j.tunda && !this.auto) { this.jobs.forEach(x => { if (this.bisa(x)) x.tunda = this.t + 40; }); } else return this.kerjakan(w, j); }
      if (this.phase === 'setup' && this.w.door >= 1) this.idle(w); return;
    }
    const front = () => this.takeOrder(w), fin = () => this.finishItem(w), beg = () => this.startItems(w), srv = () => this.serve(w), cln = () => this.clean(w), wsh = () => this.wash(w);
    const kasirAnda = (!this.play || this.auto) && !this.workers[0].serving && this.workers[0].santai;
    const order = w.i === 0 ? [front, srv, fin, beg, cln, wsh] : [fin, beg, srv, kasirAnda || (this.play && !this.auto) ? () => false : front, cln, wsh];
    if (w.i && this.play && !this.auto) order.unshift(() => this.queue[0]?.ready && this.t - this.queue[0].tReady > 30 && front());
    for (const f of order) if (f()) { w.santai = false; return; }
    this.idle(w);
  }
  idle(w) {
    w.santai = true; if (w.q.length && w.q[0].santai) return;
    // menunggu di tempat yang tidak sedang atau akan dipakai rekannya, menghadap ke ruangan
    const S = this.S, C = [S.cashier, S.brew, S.pajang, S.gelas, S.pickup, S.toast], n = w.i % 4, dipakai = p => this.workers.some(o => { if (o === w) return false; const kena = q => !!q && hypot(q[0] - p[0], q[1] - p[1]) < .62, g = o.q.find(s => s.go); return kena(o.tuju) || kena(o.path.length ? o.path[o.path.length - 1] : [o.x, o.z]) || (!!g && kena(g.go)); });
    const h = w.tempat && !dipakai(w.tempat) ? w.tempat : [...C.slice(n), ...C.slice(0, n)].find(p => !dipakai(p)) || C[n], muka = h === S.brew || h === S.gelas || h === S.toast ? h[2] + PI : h[2]; w.tempat = h;
    w.q = hypot(w.x - h[0], w.z - h[1]) > .15 ? [{ go: h, santai: 1 }, { wait: 1, face: muka, pose: 'stand', santai: 1 }] : [{ wait: 1, face: muka, pose: 'stand', santai: 1 }];
  }
  takeOrder(w) {
    const g = this.queue[0], S = this.S; if (!g || !g.ready || g.by) return false;
    g.by = w; w.serving = g; const h = S.cashier[2];
    w.q = [{ go: S.cashier }, { fn: () => { g.stage = 'order'; this.emit('order', { g }); } }, { wait: this.R(18, 28) + g.order.length * 4, pose: 'kasir', face: h, d: { g } },
      { fn: () => { g.stage = 'pay'; g.cash = g.cash || this.cashFor(this.total(g)); g.tPay = this.t; } }, { wait: g.qris ? this.R(12, 20) : this.R(16, 28), pose: 'terima', face: h, d: { g }, tick: u => g.uBayar = u }, { fn: () => { this.pay(g); w.serving = null; } }];
    return true;
  }
  load(st) { let n = 0; for (const t of this.tickets) for (const i of t.items) if (MENU[i.k].st === st && ['start', 'wait', 'due', 'end'].includes(i.st)) n++; return n; }
  /* seduhan disisakan sebentar untuk pemain */
  mine(tk, it) { return this.play && !this.auto && (it.tahan || (MENU[it.k].st === 'brew' && this.t - tk.t < 75)); }
  /* karyawan memberi pemain waktu n detik sejak t0 sebelum mengambil pekerjaan itu */
  giliran(t0, n) { return !this.play || this.auto || this.t - t0 > n; }
  startItems(w) {
    for (const tk of this.tickets) for (const it of tk.items) {
      if (it.st !== 'new' || this.mine(tk, it)) continue;
      const st = MENU[it.k].st, room = CAP[st] - this.load(st); if (room <= 0) continue;
      const batch = [];
      for (const b of this.tickets) for (const x of b.items) if (batch.length < min(room, 3) && x.st === 'new' && MENU[x.k].st === st && !this.mine(b, x)) batch.push(x);
      this.mulai(w, batch); return true;
    }
    return false;
  }
  mulai(w, batch) {
    const k = batch[0].k, st = MENU[k].st; batch.forEach(x => { x.st = 'start'; x.by = w; });
    w.q = [{ go: this.S[st] }, { wait: MENU[k].a1 + (batch.length - 1) * 10, pose: { brew: 'seduh', toast: 'panggang', egg: 'rebus' }[st], face: this.S[st][2], d: { l: batch.map(x => x.k) } }, { fn: () => batch.forEach(x => { x.st = 'wait'; x.t0 = this.t; x.at = this.t + MENU[x.k].p; }) }];
  }
  finishItem(w, pilih) {
    let best = pilih || null; if (!best) for (const tk of this.tickets) for (const it of tk.items) if (it.st === 'due' && !it.player && this.giliran(it.at, 25) && (!best || it.at < best.at)) best = it;
    if (!best) return false; const st = MENU[best.k].st, l = [best]; for (const tk of this.tickets) for (const it of tk.items) if (l.length < 2 && it !== best && it.st === 'due' && !it.player && MENU[it.k].st === st) l.push(it);
    l.forEach(x => { x.st = 'end'; x.by = w; }); const kerja = l.map((x, n) => ({ wait: MENU[x.k].a2, pose: x.k === 'teh' ? 'tarik' : { brew: 'tuang', toast: 'oles', egg: 'pecah' }[st], face: this.S[st][2], d: { l: [x.k], n, jadi: l.slice(0, n).map(y => y.k) } }));
    w.q = [{ go: this.S[st] }, ...kerja, ...this.antarBar(w, l)]; return true;
  }
  /* bawa yang sudah jadi dari bar ke meja layan */
  antarBar(w, l) {
    if (l.length > 2) return [...this.antarBar(w, l.slice(0, 2)), { go: this.S[MENU[l[2].k].st] }, ...this.antarBar(w, l.slice(2))];
    const P = this.S.pickup;
    return [{ fn: () => { w.carry = 'cangkir'; w.isi = l.map(x => x.k); w.brg = l; l.forEach(x => { x.st = 'angkut'; x.tempat = this.tempatSiap(); }); } }, { go: P }, { wait: 1.1, pose: 'taruh', face: P[2] }, { fn: () => { l.forEach(x => x.st = 'done'); w.carry = w.isi = w.brg = null; for (const t of this.tickets) if (!t.tSiap && t.items.every(i => i.st === 'done')) t.tSiap = this.t; } }];
  }
  /* nomor tempat kosong di meja layan untuk hidangan yang sudah jadi */
  tempatSiap() { const p = new Set(); for (const t of this.tickets) if (!t.out) for (const i of t.items) if (i.tempat != null) p.add(i.tempat); let n = 0; while (p.has(n)) n++; return n; }
  serve(w, pilih) {
    const tk = pilih || this.tickets.find(t => !t.by && t.items.every(i => i.st === 'done') && this.giliran(t.tSiap, 25)); if (!tk) return false;
    tk.by = w; const g = tk.g, P = this.S.pickup, n = tk.items.length;
    if (g.dine) {
      const t = g.seats[0].t, b = this.L.sisi[t];
      w.q = [{ go: P }, { wait: 3 + n * 1.4, pose: 'siap', face: P[2], d: { tk }, tick: u => tk.muat = u }, { fn: () => { w.carry = 'nampan'; w.tk = tk; tk.out = true; tk.muat = 1; } },
        { go: b }, { wait: 2 + n * 1.8, pose: 'saji', face: b[2], d: { tk }, tick: u => tk.saji = u }, { fn: () => { w.carry = null; w.tk = null; w.baki = true; this.served(g, tk); } }];
    } else w.q = [{ go: P }, { fn: () => { const p = g.people[0], A = this.S.ambil; p.q = [{ go: A }, { wait: 40, pose: 'tunggu', face: A[2] }]; } }, { wait: 10 + n * 3, pose: 'bungkus', face: P[2], d: { tk }, tick: u => tk.muat = u }, { fn: () => this.served(g, tk) }];
    return true;
  }
  clean(w, meja) {
    const siap = s => s.dirty && !s.by && !this.seats.some(x => x.t === s.t && x.g && x.g.st === 'leave'), s = this.seats.find(s => siap(s) && (meja == null ? this.giliran(s.tKotor, 45) : s.t === meja)); if (!s) return false;
    const all = this.seats.filter(x => x.t === s.t && x.dirty && !x.by), b = this.L.sisi[s.t]; all.forEach(x => x.by = w); const n = all.reduce((a, x) => a + x.items.length, 0), S = this.S.wash;
    w.q = [{ go: b }, { wait: 4 + n * 1.6, pose: 'kumpul', face: b[2], d: { t: s.t, l: all }, tick: u => all.forEach(x => x.angkat = u) }, { fn: () => { w.kotor = all.flatMap(x => x.items.map(i => i.k)); all.forEach(x => { x.items = []; x.angkat = 0; }); w.carry = 'kotor'; } }, { wait: 6, pose: 'lap', face: b[2], d: { t: s.t } }, { fn: () => all.forEach(x => { x.dirty = false; x.by = null; }) },
      { go: S }, { wait: 2.5, pose: 'taruh', face: S[2] }, { fn: () => { this.gelas += n; w.carry = w.kotor = null; } }];
    return true;
  }
  wash(w, paksa) {
    if (this.gelas < (paksa ? 1 : this.play && !this.auto ? 9 : 5)) return false; const n = min(this.gelas, 10); this.gelas -= n;
    w.q = [{ go: this.S.wash }, { wait: n * 12, pose: 'cuci', face: this.S.wash[2] }]; return true;
  }

  /* ---- pelanggan ---- */
  lose(a, why, size) { this.stats.lost[why] = (this.stats.lost[why] || 0) + size; this.stats.lostN += size; this.emit('lost', { why, size }); }
  arrive(a) {
    if (this.phase !== 'open') return this.lose(a, 'Kedai belum buka', a.size);
    const g = { id: this.id++, size: a.size, dine: a.dine, qris: a.qris, patience: a.patience, dwell: a.dwell, order: a.people.flat(), by: null, tArr: this.t, seats: null, motors: [], quality: 0 };
    g.each = a.people;
    if (a.motor) {
      const need = ceil(a.size / 2), free = this.slots.filter(s => !s.m && (s.own || this.cfg.spill));
      if (free.length < need) return this.lose(a, 'Parkir motor penuh', a.size);
      for (let i = 0; i < need; i++) { const m = { id: this.id++, slot: free[i], st: 'in', s: 0, path: motorPath(free[i]), look: a.look + i * 7, riders: [], g }; free[i].m = m; Object.assign(m, along(m.path, 0)); g.motors.push(m); this.motors.push(m); m.s = -i * 5; }
    }
    const side = a.look % 2 ? 1 : -1;
    g.people = a.people.map((o, i) => ({ id: 'p' + this.id++, i, g, x: side * 15 + i * .7, z: 7.9 + (i % 2) * .4, h: 0, path: [], q: [], pose: 'stand', v: this.R(1.1, 1.35), look: a.look + i * 13 }));
    g.side = side;
    g.people.forEach((p, i) => { if (g.motors.length) { p.m = g.motors[i >> 1]; p.duduk = p.m.riders.length; p.m.riders.push(p); p.ride = p.helm = true; } this.people.push(p); });
    this.groups.push(g);
    if (g.motors.length) g.st = 'in'; else { g.st = 'walk'; g.people.forEach(p => p.q = [{ go: [1.42 + (p.i % 2) * .34, 5.6 + p.i * .5] }]); }
  }
  stepMotor(m, dt) {
    if (m.st === 'in') {
      const rem = m.path.len - m.s, v = min(8, .5 + rem * .7); m.s += v * dt; m.v = v;
      if (m.s >= m.path.len - .02) { m.s = m.path.len; m.st = 'park'; m.v = 0; }
      Object.assign(m, along(m.path, max(0, m.s))); if (m.st === 'park') m.h = PI;
    } else if (m.st === 'out') {
      const p = m.path, d = p.mundur, v = m.s < d ? 1.1 : min(8, 1.5 + (m.s - d) * .5); m.s += v * dt; m.v = m.s < d ? -v : v; const a = along(p, max(0, m.s));
      m.x = a.x; m.z = a.z; m.h = a.h + (m.s < d ? PI : 0); if (m.s >= d && m.slot.m === m) m.slot.m = null; if (m.s >= p.len) m.st = 'gone';
    }
  }
  allocSeats(n) {
    const T = this.L.meja.map((_, i) => this.seats.filter(s => s.t === i)), free = T.map(l => l.filter(s => !s.g && !s.dirty));
    let best = -1, bv = 1e9;
    T.forEach((l, i) => { if (free[i].length < n) return; const v = (free[i].length === l.length ? 0 : 10) + l.length - n + i * .1; if (v < bv) { bv = v; best = i; } });
    return best < 0 ? null : free[best].slice(0, n);
  }
  decide(g) {
    if (this.queue.length >= 6 || (this.queue.length >= 4 && this.rnd() < .5)) return this.leave(g, 'Antrean terlalu panjang');
    if (g.dine) {
      const s = this.allocSeats(g.size);
      if (s) { g.seats = s; s.forEach(x => x.g = g); }
      else if (this.rnd() < .5) { g.dine = false; g.order = g.order.filter(k => k !== 'telur'); g.each = g.each.map(o => o.filter(k => k !== 'telur')); }
      else return this.leave(g, 'Kursi penuh');
    }
    g.st = 'queue'; g.tJoin = this.t; g.qi = -1; this.queue.push(g); const W = this.L.WAIT;
    g.people.forEach((p, i) => { if (!i) return; if (g.dine) this.sit(p, g.seats[i], i * 1.2); else { const w = W[(g.id + i) % W.length]; p.q = [{ go: w }, { wait: 1, face: w[2], pose: 'tunggu' }]; } });
  }
  /* tarik kursi, masuk dari samping, duduk, lalu merapat ke meja */
  sit(p, s, tunda = 0) {
    const m = s.masuk; p.kursi = s; p.rest = null;
    p.q = [...(tunda ? [{ wait: tunda, pose: 'stand' }] : []), { go: m.a }, { wait: .9, pose: 'tarikKursi', face: m.ha, d: { s }, tick: u => s.geser = u }, { garis: m.f }, { wait: .35, pose: 'stand', face: s.h }, { alih: m.b, sec: 2.2, pose: 'turun', face: s.h, d: { s } },
      { fn: () => { p.seat = s; p.rest = 'sit'; } }, { alih: [s.x, s.z], sec: .9, pose: 'geser', face: s.h, d: { s }, tick: u => s.geser = 1 - u }];
  }
  bangun(p, s, tunda) {
    const m = s.masuk;
    return [{ wait: tunda, pose: 'sit' }, { alih: m.b, sec: .8, pose: 'geser', face: s.h, d: { s, keluar: 1 }, tick: u => s.geser = u }, { fn: () => { p.seat = null; p.rest = null; } }, { alih: m.f, sec: 1.8, pose: 'naik', face: s.h, d: { s } }, { garis: m.a },
      { wait: .8, pose: 'dorongKursi', face: m.ha, d: { s }, tick: u => s.geser = 1 - u }, { fn: () => this.kosong(s) }];
  }
  kosong(s) { s.geser = 0; s.g = null; if (s.items.length) { s.dirty = true; s.tKotor = this.t; s.items.forEach(i => i.left = 0); } }
  stepQueue(dt) {
    const Q = this.L.QUEUE, S = this.S;
    for (let i = this.queue.length - 1; i >= 0; i--) { const g = this.queue[i]; if (!g.by && !g.stage && this.t - g.tJoin > g.patience) { this.queue.splice(i, 1); this.leave(g, 'Terlalu lama menunggu'); } }
    this.queue.forEach((g, i) => {
      const p = g.people[0], q = Q[min(i, Q.length - 1)];
      if (g.qi !== i) { const w = g.qi > i ? .3 + .5 * ((g.id * 7) % 5) / 5 : 0; g.qi = i; p.q = [...(w ? [{ wait: w, pose: 'stand' }] : []), { go: q }]; }
      if (!p.q.length && !p.path.length) {
        const n = i ? Q[min(i, Q.length - 1) - 1] : S.cashier; p.h = atan2(n[0] - p.x, n[1] - p.z);
        if (!i && !g.ready) { g.ready = true; g.tReady = this.t; }
      }
    });
  }
  total(g) { return g.order.reduce((a, k) => a + this.cfg.price[k], 0); }
  cashFor(total, r = this.rnd()) {
    const c = [...new Set([total, ceil(total / 10000) * 10000, ceil(total / 20000) * 20000, ceil(total / 50000) * 50000, ceil(total / 100000) * 100000])];
    return c[min(c.length - 1, Math.floor(r * c.length))];
  }
  pay(g) {
    const total = this.total(g), s = this.stats, i = this.queue.indexOf(g); if (i >= 0) this.queue.splice(i, 1);
    g.stage = null; g.tPaid = this.t; g.cash = g.cash || this.cashFor(total);
    let n = 0; const urut = g.each.flatMap((o, i) => o.map((k, j) => ({ k, st: 'new', kursi: i, urut: j, jml: o.length, no: n++ })));
    const tk = { id: this.id++, no: ++s.trx, g, t: this.t, items: urut, by: null, muat: 0, saji: 0 };
    this.tickets.push(tk);
    s.rev += total; s.cust += g.size; s[g.qris ? 'qris' : 'tunai'] += total; s[g.dine ? 'dine' : 'away'] += g.size;
    s.hour[max(0, min(4, Math.floor((this.t - OPEN) / 3600)))] += total;
    g.order.forEach(k => { s.hpp += this.cfg.hpp[k]; s.items[k] = (s.items[k] || 0) + 1; });
    this.tx.push({ no: s.trx, t: this.t, order: g.order.slice(), total, qris: g.qris, cash: g.cash, dine: g.dine });
    this.emit('paid', { g, total });
    g.st = 'wait';
    const p = g.people[0], W = this.L.WAIT; if (g.dine) this.sit(p, g.seats[0]); else { const w = W[g.id % W.length]; p.q = [{ go: w }, { wait: 1, face: w[2], pose: 'tunggu' }]; }
  }
  served(g, tk) {
    this.tickets.splice(this.tickets.indexOf(tk), 1);
    const w = this.t - g.tJoin; this.stats.waits.push(w);
    const r = max(1, min(5, 5 - max(0, w - 420) / 240 - (g.quality || 0))); this.stats.rate.push(r); g.rate = r;
    this.emit('served', { g, wait: w, rate: r });
    if (g.dine) { g.st = 'eat'; g.tEat = this.t; g.until = this.t + (this.phase === 'closing' ? min(g.dwell, 900) : g.dwell); g.each.forEach((o, i) => g.seats[i].items = o.map((k, j) => ({ k, left: 1, j, n: o.length }))); }
    else { g.bag = true; this.leave(g); }
  }
  leave(g, why) {
    if (why) this.lose(g, why, g.size); g.st = 'leave'; g.lost = !!why; const dapat = new Set();
    g.people.forEach((p, i) => {
      const m = p.m, pergi = m ? [{ go: [m.slot.x - .42, 7.62 + (p.duduk || 0) * .25] }, { garis: [m.slot.x - .42, p.duduk ? 6.92 : 6.48] }, { wait: p.duduk ? 4.2 : 3, pose: 'helmPakai', face: PI, d: { m } }, { fn: () => { p.helm = true; } }, { alih: this.jok(m, p.duduk), sec: 1.5, pose: 'naikMotor', face: PI, d: { m } }, { fn: () => { p.ride = true; } }] : [{ go: [g.side * -14.5, 7.9 + i * .3] }];
      const s = p.kursi && (p.seat || p.kursi.geser > 0 || p.pose === 'turun') ? p.kursi : null; if (s) dapat.add(s);
      const sisa = s && !p.seat ? p.q : []; p.path = s && !p.seat ? p.path : []; const beri = !s && g.bag && !i ? [{ wait: 1.6, pose: 'terimaBungkus', face: this.S.ambil[2] }, { fn: () => { p.tas = true; } }] : [];
      p.q = [...beri, ...sisa, ...(s ? this.bangun(p, s, .3 + i * .7) : []), ...pergi];
    });
    if (g.seats) g.seats.forEach(s => { if (!dapat.has(s)) this.kosong(s); });
  }
  jok(m, i) { return [m.slot.x, 6.25 + (i ? .62 : .27)]; }
  stepGroup(g, dt) {
    if (g.st === 'in') { if (g.motors.every(m => m.st === 'park')) { g.people.forEach(p => { const m = p.m, z = this.jok(m, p.duduk)[1], x = m.slot.x - .42; p.ride = false; p.x = m.slot.x; p.z = z; p.h = PI; p.q = [{ wait: p.duduk || m.riders.length < 2 ? .5 : 2.1, pose: 'diMotor', d: { m } }, { alih: [x, p.duduk ? 6.92 : 6.48], sec: 1.5, pose: 'turunMotor', face: PI, d: { m } }, { wait: 3.6, pose: 'helmLepas', face: PI, d: { m } }, { fn: () => { p.helm = false; } }, { garis: [x, 7.62 + (p.duduk || 0) * .1] }, { go: [1.42 + (p.i % 2) * .34, 5.6 + p.i * .5] }]; }); g.st = 'walk'; } return; }
    for (const p of g.people) if (!p.ride) { this.run(p, dt); if (!p.q.length && p.rest) p.pose = p.rest; }
    if (g.st === 'walk' && g.people.every(p => !p.q.length)) this.decide(g);
    else if (g.st === 'eat') {
      const k = (this.t - g.tEat) / (g.until - g.tEat); g.seats.forEach(s => s.items.forEach(i => i.left = max(0, 1 - k * 1.1)));
      if (this.t >= g.until) this.leave(g);
    } else if (g.st === 'leave' && g.people.every(p => !p.q.length)) {
      if (g.motors.length) { g.people.forEach(p => p.ride = true); g.motors.forEach((m, i) => { m.st = 'out'; m.s = -i * 2.5; m.path = motorPath(m.slot, true); }); g.st = 'out'; }
      else { g.people.forEach(p => p.gone = true); g.st = 'gone'; }
    } else if (g.st === 'out' && g.motors.every(m => m.st === 'gone')) { g.people.forEach(p => p.gone = true); g.st = 'gone'; }
  }

  /* ---- mode penjual: daftar yang bisa dikerjakan pemain sekarang ---- */
  aksi() {
    const w = this.workers[0], S = this.S, L = this.L, A = [], add = (id, n, p, d) => A.push({ id, n, x: p[0], z: p[1], d }), nama = l => { const c = {}; l.forEach(x => c[x.k] = (c[x.k] || 0) + 1); return Object.entries(c).map(([k, n]) => `${n} ${MENU[k].s.toLowerCase()}`).join(', '); };
    if (this.phase === 'setup' || this.phase === 'pack') { this.jobs.forEach(j => { if (this.bisa(j)) add('job:' + j.k, j.n, j.di, j); }); return A; }
    if (w.carry === 'nampan') { if (w.tk) add('saji', `Sajikan pesanan ${w.tk.no}`, L.sisi[w.tk.g.seats[0].t], w.tk); return A; }
    if (w.carry === 'kotor') { add('buang', 'Taruh di bak cuci', S.wash); return A; }
    const g = this.queue[0]; if (g && g.ready && (!g.by || g.by === w)) add('kasir', 'Layani pembeli', S.cashier, g);
    for (const tk of this.tickets) {
      for (const k in MENU) { const st = MENU[k].st, l = tk.items.filter(i => i.st === 'new' && i.k === k), sisa = CAP[st] - this.load(st); if (l.length && sisa > 0) add(`mulai:${tk.id}:${k}`, `${{ brew: 'Seduh', toast: 'Panggang', egg: 'Rebus' }[st]} ${nama(l.slice(0, sisa))}`, S[st], { tk, k, st, l: l.slice(0, sisa) }); }
      for (const k in MENU) { const l = tk.items.filter(i => i.k === k && i.player && ['wait', 'due'].includes(i.st)); if (l.length) add(`angkat:${tk.id}:${k}`, `Angkat saringan ${nama(l)}`, S[MENU[k].st], { tk, k, l, t0: l[0].t0 }); }
      for (const i of tk.items) if (i.st === 'due' && !i.player) { add(`selesai:${tk.id}:${i.no}`, `Selesaikan ${nama([i])}`, S[MENU[i.k].st], i); break; }
      if (!tk.by && tk.items.every(i => i.st === 'done')) add('ambil:' + tk.id, tk.g.dine ? `Antar pesanan ${tk.no}` : `Bungkus pesanan ${tk.no}`, S.pickup, tk);
    }
    L.meja.forEach((m, t) => { if (this.seats.some(s => s.t === t && s.dirty && !s.by) && !this.seats.some(s => s.t === t && s.g && s.g.st === 'leave')) add('meja:' + t, 'Bereskan meja', L.sisi[t], t); });
    if (this.gelas) add('cuci', `Cuci ${min(10, this.gelas)} gelas`, S.wash);
    return A;
  }
  lakukan(id) {
    const w = this.workers[0]; if (w.q.length && !w.santai) return false; const a = this.aksi().find(x => x.id === id); if (!a) return false; const [j] = id.split(':'); w.santai = false; w.q = []; w.path = [];
    if (j === 'job') this.kerjakan(w, a.d);
    else if (j === 'mulai') { if (a.d.st === 'brew' && this.play && !this.auto) this.siapRacik(a.d.l); else this.mulai(w, a.d.l); }
    else if (j === 'selesai') this.finishItem(w, a.d);
    else if (j === 'ambil') this.serve(w, a.d);
    else if (j === 'meja') this.clean(w, a.d);
    else if (j === 'cuci') this.wash(w, 1);
    else if (j === 'kasir') { if (!this.play || this.auto) return this.takeOrder(w); a.d.by = w; w.serving = a.d; if (!a.d.stage) { a.d.stage = 'order'; this.emit('order', { g: a.d }); } w.q = [{ go: this.S.cashier }, { wait: 7200, pose: 'kasir', face: this.S.cashier[2], d: { g: a.d } }]; }
    else return false; return true;
  }
  /* melepas pekerjaan yang belum selesai: kasir, racikan, atau perjalanan ke tempat kerja */
  lepas() {
    const w = this.workers[0], g = w.serving; if (w.racik) { w.racik.forEach(x => x.tahan = false); w.racik = null; w.q = []; w.path = []; }
    if (g && !g.lunas) { if (this.queue.includes(g)) { g.by = null; g.stage = null; g.uBayar = 0; g.tReady = this.t; } w.serving = null; w.q = []; w.path = []; } w.tuju = null; w.otomatis = 0;
  }
  /* pesanan sudah dicatat benar: pembeli menyerahkan uang atau memindai QRIS, lalu menunggu pemain */
  playerOrder() {
    const w = this.workers[0], g = w.serving; if (!g || g.stage !== 'order') return; g.cash = g.cash || this.cashFor(this.total(g)); g.stage = 'pay'; g.tPay = this.t;
    const T = { pose: 'terima', face: this.S.cashier[2], d: { g }, tick: u => g.uBayar = u }; w.q = [{ wait: 7, dari: 0, ke: .5, ...T }, { wait: 7200, dari: .5, ke: .5, ...T }];
  }
  playerPaid(errors) {
    const w = this.workers[0], g = w.serving || this.queue[0]; if (!g || !g.ready || g.lunas) return; g.lunas = 1; g.quality += errors * .4;
    w.q = [{ wait: 5, dari: .64, ke: 1, pose: 'terima', face: this.S.cashier[2], d: { g }, tick: u => g.uBayar = u }, { fn: () => { this.pay(g); w.serving = null; } }];
  }
  /* pemain berdiri di bar dan meracik; karyawan tidak mengambil pesanan ini */
  siapRacik(l) { const w = this.workers[0], S = this.S.brew; l.forEach(x => x.tahan = true); w.racik = l; w.santai = false; w.q = [{ go: S }, { wait: 7200, pose: 'stand', face: S[2] }]; }
  /* langkah pemain (vx, vz meter per detik), lalu didorong keluar dari benda padat, kursi, motor, dan orang */
  langkahPemain(vx, vz, dt) {
    const w = this.workers[0], L = this.L, W = this.w, B = this.barang, D = [], tetap = [], x0 = w.x, z0 = w.z, p = { x: x0 + vx * dt, z: z0 + vz * dt };
    for (const o of L.padat) { if (o.id === 'parkir' || (o.id === 'tirai' && W.tirai < .4)) continue; if (o.teras && (o.id === 'papan' ? B.papan.st !== 'out' : B.meja[L.meja.findIndex(m => m.id === o.id)].st !== 'out')) continue; tetap.push(o); }
    if (W.door < .75) tetap.push({ x0: -1.85, x1: 1.85, z0: -.05, z1: .05 });
    this.seats.forEach((s, i) => { if (!s.dalam && B.kursi[i].st !== 'out') return; const r = R_KURSI + s.geser * s.tarik, m = L.meja[s.t]; D.push({ x: m.x + cos(s.ang) * r, z: m.z + sin(s.ang) * r, r: s.g && s.g.people.some(q => q.seat === s) ? .23 : .18 }); });
    for (const o of this.people) if (!o.ride && !o.seat) D.push({ x: o.x, z: o.z, r: .1 }); for (const o of this.workers) if (o !== w) D.push({ x: o.x, z: o.z, r: .1 });
    for (const m of this.motors) if (m.st === 'park') D.push({ x0: m.slot.x - .27, x1: m.slot.x + .27, z0: 5.4, z1: 7.1 });
    L.dorong(p, .16, D.concat(tetap)); p.x = max(-15, min(15, p.x)); p.z = max(-4.85, min(9.4, p.z)); w.x = p.x; w.z = p.z; const d = hypot(p.x - x0, p.z - z0); w.dist += d; return d;
  }
  /* seduhan pemain: diangkat sendiri, paling baik 2 sampai 3 menit */
  playerStart(items, errors = 0) { const w = this.workers[0], st = MENU[items[0].k].st; items.forEach(x => { x.st = 'start'; x.by = w; x.player = st === 'brew'; x.tahan = false; x.err = errors; }); w.racik = null; w.santai = false; w.q = [{ go: this.S[st] }, { wait: 7, pose: { brew: 'seduh', toast: 'panggang', egg: 'rebus' }[st], face: this.S[st][2], d: { l: items.map(x => x.k) } }, { fn: () => items.forEach(x => { x.st = 'wait'; x.t0 = this.t; x.at = this.t + MENU[x.k].p; }) }]; }
  playerFinish(tk, items) {
    const p = this.workers[0], S = this.S.brew, nilai = () => { const w = this.t - items[0].t0; tk.g.quality += (w < 120 ? .8 : w > 180 ? min(1.6, .5 + (w - 180) / 240) : 0) + (items[0].err || 0) * .3; this.emit('seduh', { hasil: w < 120 ? 'encer' : w > 180 ? 'pahit' : 'pas', lama: w }); };
    items.forEach(x => { x.st = 'end'; x.by = p; }); p.santai = false; p.path = []; p.q = [{ go: S }, { fn: nilai }, ...items.map((x, n) => ({ wait: n ? 4 : 7, pose: x.k === 'teh' ? 'tarik' : 'tuang', face: S[2], d: { l: [x.k], n: min(n, 2), jadi: items.slice(0, min(n, 2)).map(y => y.k) } })), ...this.antarBar(p, items)];
  }

  report() {
    const c = this.cfg, s = this.stats, hari = max(1, c.hari);
    const sewa = c.sewa / 12 / hari, gaji = c.gaji * c.staf / hari, tetap = sewa + gaji + c.util, kotor = s.rev - s.hpp;
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const perOrang = s.cust ? kotor / s.cust : 0;
    return { ...s, sewa, gaji, util: c.util, tetap, kotor, bersih: kotor - tetap, panasJam: s.panas.map(p => p[1] ? p[0] / p[1] : 0), wait: avg(s.waits), waitMax: max(0, ...s.waits), rating: avg(s.rate), perOrang, bep: perOrang > 0 ? ceil(tetap / perOrang) : null, kursi: this.seats.length, jalan: this.workers.reduce((a, w) => a + w.dist, 0) };
  }
}

root.KT = Object.assign(root.KT || {}, { MENU, DRINKS, DEFAULTS, JENIS, SUSUNAN, LEBAR, Tata, LOK, KIOS, MILIK, TIRAI, sunPos, sunVec, tanggal, kenaMatahari, along, lintasan, SLOTS, SLOT_X, Sim, T0, OPEN, CLOSE });
if (typeof module !== 'undefined') module.exports = root.KT;
})(typeof window !== 'undefined' ? window : globalThis);
