/* Lakon: menerjemahkan keadaan simulasi (pose, kemajuan 0..1, benda yang dibawa) menjadi gerak badan dan tangan.
   Badan memakai rekaman gerak; tangan diarahkan ke benda yang sebenarnya, jadi gelas, ceret, dan nampan selalu pas digenggam.
   Ruang orang: x ke kiri, y ke atas, z ke depan. Tangan 0 = kiri, 1 = kanan. */
(function () {
'use strict';
const T = THREE, KT = window.KT, PI = Math.PI, { sin, cos, min, max, abs, hypot, atan2, exp, floor } = Math, Y = .15, gy = KT.gy, tegak = KT.tegak;
const jepit = (v, a, b) => v < a ? a : v > b ? b : v, lunak = (a, b, t) => { t = jepit((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, belok = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
const sat = v => { const l = hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
const putarZ = (v, a) => [v[0] * cos(a) - v[1] * sin(a), v[0] * sin(a) + v[1] * cos(a), v[2]], putarX = (v, a) => [v[0], v[1] * cos(a) - v[2] * sin(a), v[1] * sin(a) + v[2] * cos(a)], putarY = (v, a) => [v[0] * cos(a) + v[2] * sin(a), v[1], -v[0] * sin(a) + v[2] * cos(a)];
const tengah = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/* titik di sepanjang kunci [[t, x, y, z], ...] */
const jalur = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = lunak(a[0], b[0], t); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; };
/* arah jari dan arah telapak untuk tangan kanan; tangan kiri cerminannya */
const duaTangan = (X, Z) => { X = sat(X); Z = sat(Z); return [[[-X[0], X[1], X[2]], [-Z[0], Z[1], Z[2]]], [X, Z]]; };
const GAYA = {
  samping: duaTangan([.35, 0, .94], [.94, 0, -.35]), atas: duaTangan([.14, -.12, .98], [0, -1, -.12]), bawah: duaTangan([.32, 0, .95], [0, 1, 0]), tekan: duaTangan([.1, -.5, .86], [0, -.86, -.5]),
  gagang: duaTangan([0, 0, 1], [0, -1, 0]), gantung: duaTangan([.1, -.98, .15], [.98, .1, .1]), jepit: duaTangan([.45, -.42, .79], [.72, -.35, -.6]), dalam: duaTangan([.5, -.15, .85], [.62, .75, -.2]), tiang: duaTangan([.55, 0, .83], [.83, 0, -.55]), depan: duaTangan([.05, .97, .2], [0, -.2, .97]), pipi: duaTangan([.15, .95, .25], [.98, -.12, -.1]), dorong: duaTangan([.1, .35, .93], [0, -.93, .35])
};
const PEG = { o: [.05, .043], susu: [.05, .043], es: [.075, .036], teh: [.065, .035], roti: [.014, .09], telur: [.026, .057] }; // tinggi dan jari-jari tempat memegang
const V1 = new T.Vector3(), V2 = new T.Vector3(), B3 = [0, 0, 0];

class Lakon {
  constructor(P, a) {
    this.P = P; this.a = a; const staf = a.staff ? (a.i % 2 === (P.cfg.saya === 'f' ? 1 : 0) ? 'm' : 'f') : null; let d = KT.rupa(a.look, staf); if (staf && a.i > 1) d = { ...d, k: staf === 'm' ? 'kMA09' : 'kBF01' };
    this.seed = ((a.look * 37 + (a.i || 0) * 11) % 101 + 101) % 101 / 101; this.o = new KT.Orang(P.M, d, null, this.seed * 9); P.scene.add(this.o.root);
    this.x = a.x; this.y = gy(a.z); this.z = a.z; this.h = a.h; this.v = 0; this.c = this.seed * 40; this.maju = this.mj = 0; this.tunda = []; this.pg = [[.085, .06], [.085, .06]]; this.ox = this.oz = 0; this.ac = { n: 'diam', t: 0, d: 1 + this.seed * 2 }; this.w = 0; this.helmOn = false; this.fase = 0;
  }
  /* titik relatif badan -> dunia */
  badan(x, y, z) { const h = this.h, s = this.o.d.t; return [this.x + x * cos(h) + z * sin(h), this.y + y * s, this.z - x * sin(h) + z * cos(h)]; }
  ke(W) { const c = cos(this.h), s = sin(this.h), dx = W[0] - this.x, dz = W[2] - this.z; return [dx * c - dz * s, W[1] - this.y, dx * s + dz * c]; }
  /* tangan s menggenggam titik dunia W; r jari-jari benda; tx/tz ikut miringnya benda */
  raih(s, W, gaya, r = .03, jari = 'gelas', op = {}) {
    let [X, Z] = typeof gaya === 'string' ? GAYA[gaya][s] : gaya; if (op.tx) { X = putarX(X, op.tx); Z = putarX(Z, op.tx); } if (op.tz) { X = putarZ(X, op.tz); Z = putarZ(Z, op.tz); } if (op.yaw) { X = putarY(X, op.yaw); Z = putarY(Z, op.yaw); }
    const p = this.o.kedalam(W[0], W[1], W[2], B3), m = op.maju ?? .085, d = .03 + r; this.o.capai(s, [p[0] - X[0] * m - Z[0] * d, p[1] - X[1] * m - Z[1] * d, p[2] - X[2] * m - Z[2] * d], KT.tangan(X, Z), jari, { kutub: op.kutub, laju: op.laju ?? 9, kp: this.kp, kq: this.kp }); this.pg[s] = [m, d];
  }
  /* benda m menempel di tangan s; g titik pegangnya di kerangka benda */
  tempel(s, m, g = [0, 0, 0], tx = 0, tz = 0, yaw = 0, lalu) { const [a, b] = this.pg[s]; this.tunda.push(() => { const v = this.o.digenggam(s, a, b, 0, V1); tegak(m, v.x, v.y, v.z, this.h, tx, tz, yaw); V2.set(g[0], g[1], g[2]).applyQuaternion(m.quaternion); m.position.sub(V2); if (lalu) lalu(m); }); return m; }
  taruh(m, W, yaw = PI) { return tegak(m, W[0], W[1], W[2], this.h, 0, 0, yaw); }
  /* tangan s memindahkan benda m dari A ke B; q 0..1 */
  pindah(s, m, A, B, q, op = {}) {
    const g = op.g ?? .03, k = lunak(.26, .78, q), W = tengah(A, B, k); W[1] += (op.naik ?? .12) * sin(PI * k); const jauh = q < .26 ? 1 - lunak(0, .22, q) : q > .8 ? lunak(.8, 1, q) : 0;
    this.raih(s, [W[0], W[1] + g + jauh * .1, W[2]], op.gaya || 'samping', op.r ?? .03, op.jari || 'gelas', op); if (q > .24 && q < .8) this.tempel(s, m, [0, g, 0], op.btx || 0, op.btz || 0, op.yaw ?? PI); else this.taruh(m, q < .5 ? A : B, op.yaw ?? PI); return m;
  }
  /* memegang hidangan k di titik W (alas benda) */
  pegangHidang(s, m, k, W, op = {}) { const [t, r] = PEG[k], sisi = s ? -1 : 1, rata = k === 'roti' || k === 'telur' || op.alas; // piring: jari di bawah bibir piring
    if (rata) { const q = r * .92, W2 = [W[0] + cos(this.h) * sisi * q, W[1] + (op.alas ? .012 : t * .4), W[2] - sin(this.h) * sisi * q]; this.raih(s, W2, 'bawah', -.012, 'jepit', { maju: .11, ...op }); return this.tempel(s, m, [-sisi * q * cos(0) * (1), (op.alas ? .012 : t * .4), 0], 0, 0, 0, x => { x.quaternion.setFromAxisAngle(V2.set(0, 1, 0), this.h + PI); const v = this.o.digenggam(s, .11, .018, 0, V1); x.position.set(v.x - cos(this.h) * sisi * q, v.y - (op.alas ? .012 : t * .4), v.z + sin(this.h) * sisi * q); }); }
    this.raih(s, [W[0], W[1] + t, W[2]], 'samping', r, 'gelas', op); return this.tempel(s, m, [0, t, 0], op.tx || 0, op.tz || 0, PI); }

  /* ---------- tiap gambar ---------- */
  gambar(dt, kec) {
    const a = this.a, o = this.o, P = this.P; if (dt <= 0) dt = 1e-4; this.dt = dt; this.kec = kec; const cepat = max(1, kec); this.lj = min(cepat, 2.4); this.c += dt * this.lj; this.kp = 1 - exp(-dt * 18 * min(4, cepat)); this.tunda.length = 0; this.maju = 0; this.dipegang = -1;
    const M = this.mau = { b: 0, p: 0, j: 0, t: 0 }; o.lihat = null; o.bicara = 0; o.mRahang = 0; o.kaki = null; o.tinggi = 0; o.gx = 0; o.gz = 0; o.kLihat = 4; o.tahan = 0; o.mCondong = 0; this.dasar = null; let pose = a.pose; const alih = ALIH.has(pose), tx = a.x + (alih ? 0 : this.ox), tz = a.z + (alih ? 0 : this.oz); if (pose !== 'helmLepas' && pose !== 'helmPakai') this.pakaiHelm(!!a.helm);
    // posisi menyusul simulasi dengan lembut
    const k = 1 - exp(-dt * (alih ? 30 : 9) * cepat), x0 = this.x, z0 = this.z; if (hypot(tx - this.x, tz - this.z) > max(2.5, cepat * .5)) { this.x = tx; this.z = tz; } else { this.x += (tx - this.x) * k; this.z += (tz - this.z) * k; }
    const dx = this.x - x0, dz = this.z - z0, dj = hypot(dx, dz); this.v += (min(dj / dt, 12) - this.v) * min(1, dt * 12); const vs = this.v / cepat, jalan = !alih && this.v > .13 && pose !== 'sit'; this.jalan = jalan; const h0 = this.h; this.h = belok(this.h, jalan && pose === 'walk' && dj > 1e-4 && !a.muka ? atan2(dx, dz) : a.h, 1 - exp(-dt * (jalan ? 9 : 7) * min(cepat, 4)));
    this.y = gy(this.z); o.tempat(this.x, this.y, this.z, this.h);
    // kaki: irama langkah mengikuti jarak yang benar-benar ditempuh
    if (jalan) { const n = vs > (this.kn === 'jalan' ? .92 : 1.02) ? 'jalan' : 'santai'; this.kn = n; const K = o.ganti(n, { f: .22, t: this.fase * 1 }); if (o.kn !== n) o.kn = n; o.t += min(dj / (K.s * o.d.t) * K.d, dt * 2.6); this.fase = o.t % K.d; }
    const belokan = abs(atan2(sin(this.h - h0), cos(this.h - h0))) / dt; this.bl = (this.bl || 0) + (min(belokan, 4) - (this.bl || 0)) * min(1, dt * 8);
    if (!jalan && !alih && pose !== 'sit' && this.bl > .5) { const K = KT.klip(o.d.g + '_pelan'); this.fp = (this.fp || 0) + dt * min(1.6, this.bl * .55); o.lapis = { k: K, t: this.fp, w: min(.75, this.bl * .4), dari: 15, sampai: 22 }; } else o.lapis = null;
    // tangan dan badan
    const F = jalan && !alih ? null : LAKU[pose]; if (F) { F(this, a.u || 0, a.d || {}); if (a.d && a.d.jadi) a.d.jadi.forEach((k, i) => { const T0 = KT.TITIK.bar, m = P.hidang(k); this.taruh(m, P.dunia('bar', T0.jadi[KT.MENU[k].st] || T0.isi[i])); }); } else if (!jalan) (a.staff ? LAKU.siaga : LAKU.tunggu)(this, 0, {}); if (a.carry && !(F && BAWA_SENDIRI.has(pose))) this.bawaan(jalan);
    if (jalan && !a.staff && !a.carry) { const g = a.g, t = g && g.people.length > 1 ? g.people[(a.i + 1) % g.people.length] : null; if (t && a.i && sin(this.c * .5) > .2) this.pandangi(t); }
    if (!jalan && !alih && !this.dasar && !this.klipSendiri) o.ganti('diam', { f: .28, t: this.seed * 9 }); else if (this.dasar && !jalan) o.ganti(this.dasar, { f: .35, t: this.seed * 6 }); if (!jalan && !this.klipSendiri) o.t += dt * min(1.3, this.lj); this.klipSendiri = false;
    if (a.tas) { this.o.capai(1, null2(this), KT.tangan(...GAYA.gantung[1]), 'genggam', { kp: this.kp, laju: 6 }); this.pg[1] = [.085, .05]; this.tempel(1, P.pinjam('tas'), [0, .285, 0], 0, 0, .3); }
    o.mBungkuk = M.b; o.mPutar = M.p; o.mTunduk = M.t; o.jongkok += (M.j - o.jongkok) * (1 - exp(-dt * 7 * min(3, cepat))); this.mj += (this.maju - this.mj) * (1 - exp(-dt * 6)); o.gz += this.mj;
    o.sandar.z += (o.tahan - o.sandar.z) * min(1, dt * 8 * min(3, cepat)); o.hitung(dt); for (const f of this.tunda) f();
  }
  pandangi(p) { const l = this.P.orang && this.P.orang.get(p.id); this.o.lihat = l ? [l.x, l.y + (l.a.seat || l.a.pose === 'sit' ? 1.13 : 1.5), l.z] : [p.x, Y + 1.45, p.z]; }

  /* ---------- barang bawaan sambil berjalan ---------- */
  bawaan(jalan) {
    const a = this.a, P = this.P, c = a.carry, goyang = jalan ? sin(this.fase * 9) * .008 : 0;
    if (c === 'nampan' || c === 'kotor') { const W = this.badan(0, 1.06 + goyang, .37); this.nampan(W, 2); if (c === 'nampan' && a.tk) this.isiNampan(a.tk.items.map(i => [i.k, 1])); else if (a.kotor) this.isiNampan(a.kotor.map(k => [k, 0])); }
    else if (c === 'cangkir') { (a.isi || []).forEach((k, i) => this.pegangHidang(i ? 0 : 1, P.hidang(k), k, this.badan(i ? .2 : -.2, 1.02 + goyang, .34), { alas: k !== 'es' && k !== 'teh' })); }
    else if (c === 'ceret') { this.raih(1, this.badan(-.24, .92 + goyang, .16), 'gantung', .0, 'genggam'); this.tempel(1, P.tetap('ceret'), [0, .315, 0], 0, 0, 0); }
    else if (a.bawa && a.bawa[0] && a.bawa[0].m) this.angkutan(1);
  }
  /* perabot yang dibawa: kursi satu di tiap tangan, meja dan papan dipegang berdua tangan */
  angkutan(k) {
    const a = this.a, B = a.bawa, c = a.carry, taruh = (m, x, y, z, yaw = 0, tx = 0, tz = 0) => { const W = this.badan(x, 0, z); tegak(m, W[0], this.y + y, W[2], this.h, tx, tz, yaw); };
    if (c === 'kursi') B.forEach((b, i) => { const s = i ? 0 : 1, sx = s ? -.36 : .36; this.raih(s, this.badan(sx, .93, .06), 'gantung', .0, 'genggam'); this.tunda.push(() => { const v = this.o.digenggam(s, .085, .03, 0, V1); tegak(b.m, v.x, v.y - .84, v.z, this.h, -.06, 0, 0); V2.set(0, 0, -.27).applyQuaternion(b.m.quaternion); b.m.position.sub(V2); }); });
    if (c === 'meja') { const W = this.badan(0, 0, .5); tegak(B[0].m, W[0], this.y + .2 * k, W[2], this.h, 0, 0, 0); for (const s of [0, 1]) this.raih(s, [...this.badan(s ? -.27 : .27, 0, .4)].map((v, i) => i === 1 ? this.y + .2 * k + .715 : v), 'dalam', 0, 'genggam'); this.mau.b = .12; }
    if (c === 'payung') { const W = this.badan(-.06, 0, .33); tegak(B[0].m, W[0], this.y + .12 * k, W[2], this.h, -.03, .05, 0); this.raih(1, [W[0], this.y + 1.3, W[2]], 'tiang', .02, 'genggam'); this.raih(0, [W[0], this.y + .98, W[2]], 'tiang', .02, 'genggam'); }
    if (c === 'papan') { taruh(B[0].m, 0, .16 * k, .42, 0); for (const s of [0, 1]) this.raih(s, this.badan(s ? -.24 : .24, 0, .42).map((v, i) => i === 1 ? this.y + .16 * k + .93 : v), 'atas', .0, 'genggam'); }
  }
  nampan(W, tangan) { const m = this.P.pinjam('nampan'); this.baki = m; tegak(m, W[0], W[1], W[2], this.h); const sisi = tangan === 2 ? [0, 1] : [tangan]; for (const s of sisi) { const q = this.ke(W), x = tangan === 2 ? (s ? -.15 : .15) : 0, U = [W[0] + x * cos(this.h) - .0 * sin(this.h), W[1], W[2] - x * sin(this.h)]; this.raih(s, U, 'bawah', 0, 'buka', { maju: .1 }); }
    this.tunda.push(() => { const v = V1.set(0, 0, 0); for (const s of sisi) { const u = this.o.digenggam(s, .1, .03, 0, V2); v.add(u); } v.multiplyScalar(1 / sisi.length); m.position.set(v.x, v.y, v.z); }); return m; }
  isiNampan(L, lewati) { const n = L.length; L.forEach(([k, s], i) => { if (lewati && lewati(i)) return; const m = this.P.hidang(k, s), [x, z] = this.P.diBaki(i, n); this.tunda.push(() => { const b = this.baki.position, c = cos(this.h), q = sin(this.h); tegak(m, b.x + x * c + z * q, b.y + .006, b.z - x * q + z * c, this.h, 0, 0, PI); }); }); }
  istirahat(s, W) { this.raih(s, W, 'atas', 0, 'buka', { laju: 5 }); }
  buang() { this.P.scene.remove(this.o.root); this.o.dispose(); }
}
const null2 = l => { const p = l.o.kedalam(...l.badan(-.27, .78, .05), [0, 0, 0]); return [p[0], p[1] + .06, p[2]]; };
const ALIH = new Set(['turun', 'naik', 'geser', 'turunMotor', 'naikMotor', 'diMotor', 'ride']), BAWA_SENDIRI = new Set(['saji', 'taruh', 'turunkan', 'atur', 'lap', 'kumpul', 'siap']);

/* ---------- pekerjaan ---------- */
const bar = (l, p) => l.P.dunia('bar', p), layan = (l, p) => l.P.dunia('layan', p), cuci = (l, p) => l.P.dunia('cuci', p);
const uapDari = (l, W, s = 1) => l.P.uap.push([W[0], W[1], W[2], s]);
const LAKU = {
  /* menakar bubuk ke saringan kain, lalu menuang air panas dari ceret */
  seduh(l, u, d) {
    const B = KT.TITIK.bar, P = l.P, f = B.saring[0], dua = d.l && d.l.length > 1; l.maju = .1; l.mau.b = .22;
    if (u < .36) { const n = dua ? 2 : 1, q = u / .36 * n % 1, F = dua && u > .18 ? B.saring[1] : f, W = jalur([[0, -.8, 1.16, .1], [.2, -.86, 1.03, .0], [.36, -.86, 1.02, -.01], [.56, -.76, 1.3, .08], [.72, F[0], 1.3, F[2]], [.88, F[0], 1.3, F[2]], [1, -.8, 1.16, .1]], q), tip = lunak(.7, .8, q) * (1 - lunak(.88, .98, q));
      l.raih(0, bar(l, [W[0], W[1] + .04, W[2] + .1]), 'jepit', 0, 'jepit', { maju: .13 }); l.tempel(0, P.pinjam('sendok'), [0, 0, 0], .34, -tip * 1.5, 0); if (q > .34 && q < .76) { const g = P.pinjam('bubuk'); const w = bar(l, [W[0], W[1] - .002, W[2] - .003]); g.position.set(...w); } l.istirahat(1, bar(l, [-.18, .925, .27])); l.o.lihat = bar(l, q < .5 ? [-.86, 1, 0] : F); return; }
    const c = B.ceret, H = [c[0], c[1] + .315, c[2]], tuang = lunak(.56, .62, u) * (1 - lunak(.86, .9, u)), F = dua && u > .73 ? lunak(.73, .77, u) : 0, fx = f[0] + (B.saring[1][0] - f[0]) * F, lingkar = [sin(l.c * 3.4) * .018, cos(l.c * 3.4) * .014], Q = [fx + .1 + lingkar[0], 1.525, f[2] + lingkar[1]];
    const W = jalur([[.36, H[0] + .02, H[1] + .1, H[2] + .1], [.42, ...H], [.46, H[0], H[1] + .03, H[2]], [.56, ...Q], [.86, ...Q], [.93, H[0], H[1] + .04, H[2]], [.95, ...H], [1, H[0] + .04, H[1] + .06, H[2] + .14]], u), tz = -.74 * tuang; l.raih(1, bar(l, W), 'gagang', 0, 'genggam', { tz: tz * .8, kutub: [-1, -.35, -.35] });
    if (u > .42 && u < .95) l.tempel(1, P.tetap('ceret'), [0, .315, 0], 0, tz, PI / 2, m => { if (tuang > .9) { V2.set(0, .205, .228).applyQuaternion(m.quaternion).add(m.position); P.alir([V2.x, V2.y, V2.z], bar(l, [fx, 1.2, f[2]]), 0xd8e6ea, .0045); uapDari(l, bar(l, [fx, 1.28, f[2]]), .8); } });
    if (tuang > .5) P.alir(bar(l, [fx, 1.1, f[2]]), bar(l, [fx, .98, f[2]]), 0x2a1509, .0025); l.raih(0, bar(l, [-.68, .925, .26]), 'atas', 0, 'buka', { laju: 5 }); l.o.lihat = bar(l, [fx, 1.2, f[2]]); l.mau.p = -.1;
  },
  /* cangkir disiapkan, susu kental, seduhan dituang dari teko, lalu diaduk */
  tuang(l, u, d) {
    const B = KT.TITIK.bar, P = l.P, k = d.l && d.l[0] || 'o', C = B.isi[d.n || 0], isi = lunak(.5, .74, u), m = P.hidang(k, max(.02, isi)), CW = bar(l, C); l.maju = .06; l.mau.b = .24; l.mau.t = .12; const susu = k !== 'o';
    if (u < .2) l.pindah(0, m, bar(l, [-.98, .9, .14]), CW, u / .2, { r: .04, g: .05 }); else l.taruh(m, CW);
    if (susu && u >= .18 && u < .4) { const q = (u - .18) / .22, S = B.susu, t = lunak(.4, .55, q) * (1 - lunak(.8, .9, q)), W = jalur([[0, S[0], 1.02, S[2] + .04], [.18, S[0], .945, S[2]], [.4, C[0] - .06, 1.08, C[2]], [.82, C[0] - .06, 1.08, C[2]], [1, S[0], .945, S[2]]], q); l.raih(0, bar(l, W), 'samping', .037, 'gelas', { tz: t * -1.35 * -1 * .0 }); l.tempel(0, P.tetap('kaleng'), [0, .045, 0], 0, -t * 1.5, 0); if (t > .9) P.alir(bar(l, [C[0] - .015, 1.05, C[2]]), bar(l, [C[0], .93, C[2]]), 0xf6ead0, .0035); }
    else if (u >= .2) l.raih(0, bar(l, [C[0] - .06, .955, C[2]]), 'samping', .02, 'gelas');
    const T0 = B.teko[0], q = (u - .36) / .44; if (q > 0 && q < 1) { const t = lunak(.34, .5, q) * (1 - lunak(.76, .86, q)), g = [T0[0] + .098, .99, T0[2]], A = [C[0] + .175, 1.12, C[2] - .02], W = jalur([[0, g[0] + .08, 1.06, g[2] + .1], [.14, ...g], [.34, ...A], [.8, A[0], A[1] + .06, A[2]], [.96, ...g], [1, g[0] + .06, 1.04, g[2] + .08]], q), tz = -1.05 * t; l.raih(1, bar(l, W), 'samping', -.005, 'genggam', { tz: tz * .7, kutub: [-.9, -.6, -.4] }); if (q > .14 && q < .96) l.tempel(1, P.tetap('teko0'), [.098, .09, 0], 0, tz, PI, m2 => { if (t > .85) { V2.set(-.074, .16, 0).applyQuaternion(m2.quaternion).add(m2.position); P.alir([V2.x, V2.y, V2.z], [CW[0], CW[1] + .05, CW[2]], k === 'teh' ? 0xa65f28 : 0x2b1408, .0042); uapDari(l, [CW[0], CW[1] + .1, CW[2]], .6); } }); }
    else if (u >= .8) { const g = u * 26, W = [C[0] + cos(g) * .012, 1.03, C[2] + sin(g) * .012 + .02]; l.raih(1, bar(l, W), 'jepit', 0, 'jepit', { maju: .13 }); l.tempel(1, P.pinjam('sendok'), [0, 0, -.04], 1.25, 0, 0); } else l.istirahat(1, bar(l, [-.2, .925, .27]));
    l.o.lihat = CW;
  },
  /* teh tarik: dituang bolak-balik dari cangkir tinggi ke cangkir rendah */
  tarik(l, u, d) {
    const P = l.P, B = KT.TITIK.bar, C = B.isi[d.n || 0], ambil = lunak(0, .08, u), pulang = lunak(.9, .98, u), t = (l.a.lama || 40) * jepit(u - .09, 0, 1) * .42, n = floor(t), q = t - n, atas = n % 2, angkat = u > .09 && u < .8 ? lunak(0, .42, q) * (1 - lunak(.8, 1, q)) : 0; l.maju = .02; l.mau.b = .06;
    const rend = 1.0, tg = 1.66 - (l.o.d.g === 'f' ? .06 : 0);
    for (const s of [0, 1]) { const naik = s === atas ? angkat : 0, sisi = s ? -1 : 1, x = sisi * (.075 + .03 * (1 - angkat)), W = l.badan(naik > .02 ? x : sisi * (.105 - .105 * angkat * .95), (rend + (tg - rend) * naik) , .4 - .03 * naik), R = l.P.rumah['mug' + s], asal = [R[0], R[1] + .06, R[2]], k = min(ambil, 1 - pulang), G = [W[0] + cos(l.h) * sisi * .092, W[1], W[2] - sin(l.h) * sisi * .092], tz = (s ? -1 : 1) * 1.15 * lunak(.3, .55, naik);
      const A = [asal[0] + cos(l.h) * sisi * .092, asal[1], asal[2] - sin(l.h) * sisi * .092], H = tengah(A, G, k); l.raih(s, H, 'samping', -.005, 'genggam', { tz: tz * .72, kutub: s ? [-.9, -.45, -.3] : [.9, -.45, -.3] }); if (k > .04) l.tempel(s, P.tetap('mug' + s), [.092, .06, 0], 0, tz, s ? PI : 0); }
    if (angkat > .55) l.tunda.push(() => { const hi = P.alat['mug' + atas], lo = P.alat['mug' + (1 - atas)]; V1.set(-.055, .125, 0).applyQuaternion(hi.quaternion).add(hi.position); V2.set(0, .06, 0).applyQuaternion(lo.quaternion).add(lo.position); P.alir([V1.x, V1.y, V1.z], [V2.x, V2.y, V2.z], 0xc08248, .0062); });
    const m = P.hidang('teh', max(.02, lunak(.82, .9, u))); l.taruh(m, bar(l, C)); l.o.lihat = l.badan(0, rend + (tg - rend) * angkat * .75, .42); l.o.kLihat = 6;
  },
  panggang(l, u) {
    const B = KT.TITIK.bar, P = l.P, q = u * 2.6, A = i => bar(l, [B.roti[0], 1.02 - i * .012, B.roti[2] - .04]), Z = i => bar(l, [B.bakar[0], 1.075, B.bakar[2] + (i ? .04 : -.04)]); l.maju = .1; l.mau.b = .2; l.mau.p = -.12;
    for (const i of [0, 1]) if (q > i && q < i + 1) { const v = q - i, m = P.pinjam('iris'); l.pindah(1, m, A(i), Z(i), v, { gaya: 'atas', jari: 'jepit', r: -.01, g: .02, naik: .16, btx: lunak(.4, .7, v) * PI / 2 }); l.o.lihat = v < .4 ? A(i) : Z(i); } else if (q >= i + 1) { const w = Z(i), m = P.pinjam('iris'); tegak(m, w[0], w[1] + .01 - lunak(2.2, 2.4, q) * .05, w[2], l.h, PI / 2); }
    if (q >= 2) { const v = q - 2, W = jalur([[0, B.bakar[0] - .16, 1.12, 0], [.2, B.bakar[0] - .16, 1.06, -.05], [.4, B.bakar[0] - .16, 1.0, -.05], [.6, B.bakar[0] - .2, 1.05, .08]], v); l.raih(1, bar(l, W), 'tekan', 0, 'tekan', { maju: .15 }); l.o.lihat = bar(l, B.bakar); } l.istirahat(0, bar(l, [.92, .925, .27]));
  },
  /* srikaya dioles, ditangkup, dipotong empat */
  oles(l, u) {
    const B = KT.TITIK.bar, P = l.P, b = B.papan, y = .92, L = [b[0] - .06, y, b[2]], R = [b[0] + .065, y, b[2]]; l.maju = .05; l.mau.b = .26; l.mau.t = .1; l.o.lihat = bar(l, b);
    const tutup = lunak(.6, .68, u), jadi = u > .9; if (!jadi) { l.taruh(P.pinjam('iris'), bar(l, L), 0); const m = P.pinjam('iris'), W = tengah(R, [L[0], y + .018, L[2]], tutup); W[1] += .05 * sin(PI * tutup); l.taruh(m, bar(l, W), 0); if (u > .22) { const o = P.pinjam('olesan'); o.scale.set(lunak(.2, .5, u), 1, 1); const w = bar(l, [L[0], y + .0135, L[2]]); o.position.set(...w); o.rotation.y = P.hb; } } else { const w = bar(l, [b[0], .918, b[2]]); l.taruh(P.hidang('roti'), w); }
    if (u < .6) { const q = u / .3 % 1, W = jalur([[0, b[0], 1.06, .1], [.2, B.srikaya[0], 1.05, B.srikaya[2] + .05], [.32, B.srikaya[0], 1.03, B.srikaya[2] + .03], [.46, L[0] - .03, y + .05, L[2] + .03], [1, L[0] + .02, y + .05, L[2] + .03]], q), g = q > .46 ? sin(u * 90) * .035 : 0; l.raih(1, bar(l, [W[0] + g + .03, W[1] + .015, W[2] + .06]), 'atas', -.005, 'genggam', { yaw: .35 }); l.tempel(1, P.pinjam('pisau'), [0, 0, -.02], .28, .2, .35); }
    else if (u > .68 && u < .92) { const g = sin(u * 130), x = u < .8 ? 0 : .0; l.raih(1, bar(l, [L[0] + .02 + x, y + .085, L[2] + .05 + g * .025]), 'atas', -.005, 'genggam'); l.tempel(1, P.pinjam('pisau'), [0, 0, -.02], .5, 1.3, 0); } else l.istirahat(1, bar(l, [1.3, .925, .27]));
    l.raih(0, bar(l, [L[0] - .055, y + .02, L[2] + .02]), 'jepit', 0, 'jepit', { maju: .12 });
  },
  rebus(l, u) {
    const B = KT.TITIK.bar, P = l.P, q = u * 2 % 1, A = [B.telur[0] - .066 + (u > .5 ? .044 : 0), .936, B.telur[2] + .04], Z = [B.panci[0], 1.09, B.panci[2] + .03]; l.maju = .06; l.mau.b = .2; if (q < .8) l.pindah(1, P.pinjam('butir'), bar(l, A), bar(l, Z), q, { gaya: 'atas', jari: 'jepit', r: 0, g: .02, naik: .2 }); else l.raih(1, bar(l, [Z[0] + .04, Z[1] + .1, Z[2] + .1]), 'atas', 0, 'buka'); l.istirahat(0, bar(l, [.2, .925, .27])); l.o.lihat = bar(l, q < .4 ? A : Z); uapDari(l, bar(l, [Z[0], 1.16, Z[2]]), .8);
  },
  pecah(l, u) {
    const B = KT.TITIK.bar, P = l.P, C = [B.mangkuk[0], .9, B.mangkuk[2]], Z = [B.panci[0], 1.12, B.panci[2]], m = P.hidang('telur', max(.02, lunak(.5, .8, u))); l.taruh(m, bar(l, C)); l.maju = .04; l.mau.b = .24; l.mau.t = .1; l.o.lihat = bar(l, C);
    if (u < .3) { l.pindah(1, P.pinjam('butir'), bar(l, Z), bar(l, [C[0], 1.03, C[2]]), u / .36, { gaya: 'atas', jari: 'jepit', r: 0, g: .02, naik: .1 }); l.istirahat(0, bar(l, [.2, .925, .27])); }
    else if (u < .72) { const q = (u - .3) / .42, g = lunak(.3, .6, q) * .05, e = P.pinjam('butir'); for (const s of [0, 1]) l.raih(s, bar(l, [C[0] + (s ? 1 : -1) * (.022 + g), 1.05, C[2]]), 'jepit', 0, 'jepit', { maju: .13 }); const w = bar(l, [C[0], 1.04 + sin(l.c * 14) * .006 * (q < .3), C[2]]); e.position.set(...w); e.visible = q < .5; if (q > .45 && q < .8) P.alir(bar(l, [C[0], 1.03, C[2]]), bar(l, [C[0], .93, C[2]]), 0xf2c766, .007); }
    else { const W = [C[0] + .03, 1.06 + abs(sin(l.c * 9)) * .025, C[2] + .02]; l.raih(1, bar(l, W), 'atas', .02, 'jepit'); l.istirahat(0, bar(l, [.2, .925, .27])); }
  },
  /* menaruh cangkir jadi di meja layan, atau nampan kotor di samping bak cuci */
  taruh(l, u) {
    const a = l.a, P = l.P; if (a.carry === 'cangkir') { l.mau.b = .22 * sin(PI * min(1, u * 1.2)); l.maju = .06; (a.brg || []).forEach((it, i) => { const s = i ? 0 : 1, Z = P.siap(it.tempat || 0), W = tengah(l.badan(i ? .2 : -.2, 1.02, .34), Z, lunak(0, .7, u)), m = P.hidang(it.k); if (u < .72) l.pegangHidang(s, m, it.k, W, {}); else { l.taruh(m, Z); } l.o.lihat = Z; }); }
    else if (a.carry === 'kotor') { const Z = cuci(l, [-.0, .9, .1]), W = tengah(l.badan(0, 1.06, .37), Z, lunak(0, .75, u)); l.nampan(W, 2); l.isiNampan((a.kotor || []).map(k => [k, 0])); l.mau.b = .16; l.o.lihat = Z; }
  },
  /* pesanan dipindah satu per satu ke nampan */
  siap(l, u, d) {
    const tk = d.tk, P = l.P, B = P.baki(), n = tk.items.length, m = P.pinjam('nampan'); tegak(m, B[0], B[1], B[2], l.h); l.maju = .03; l.mau.b = .2; const p = jepit((u - .08) / .8, 0, 1) * n, c = cos(l.h), q = sin(l.h);
    tk.items.forEach((it, i) => { const A = P.siap(it.tempat || 0), [x, z] = P.diBaki(i, n), Z = [B[0] + x * c + z * q, B[1] + .006, B[2] - x * q + z * c], v = jepit(p - i, 0, 1), g = P.hidang(it.k), [t, r] = PEG[it.k], s = l.ke(A)[0] > 0 ? 0 : 1; if (v > 0 && v < 1) { l.pindah(s, g, A, Z, v, { g: t, r, naik: .09 }); l.o.lihat = Z; l.raih(1 - s, l.badan(s ? .2 : -.2, .985 / l.o.d.t, .33), 'atas', 0, 'buka'); } else l.taruh(g, v ? Z : A); });
    if (u > .9) for (const s of [0, 1]) l.raih(s, l.badan(s ? -.17 : .17, .99, .3), 'bawah', 0, 'buka');
  },
  /* menyajikan: nampan di tangan kiri, hidangan ditaruh di depan pemesannya */
  saji(l, u, d) {
    const tk = d.tk, P = l.P, g = tk.g, n = tk.items.length, W = l.badan(.24, 1.06, .2); l.nampan(W, 0); l.mau.b = .2 * sin(PI * u); l.mau.p = -.14; const p = jepit((u - .1) / .85, 0, 1) * n;
    l.isiNampan(tk.items.map(i => [i.k, 1]), i => p > i); tk.items.forEach((it, i) => { if (p <= i) return; const v = jepit(p - i, 0, 1), s = g.seats[it.kursi], Z = P.diMeja(s, it.urut, it.jml), m = P.hidang(it.k); if (v < 1) { const [x, z] = P.diBaki(i, n), A = l.badan(.24 + x, 1.066, .2 + z); l.pindah(1, m, A, Z, v, { g: PEG[it.k][0], r: PEG[it.k][1], naik: .1 }); l.o.lihat = Z; } else l.piring(m, Z, s); });
    if (u > .82 || u < .1) { const q = g.people[0]; l.pandangi(q); l.o.bicara = 1; }
  },
  /* mengumpulkan gelas dan piring kosong */
  kumpul(l, u, d) {
    const P = l.P, B = []; for (const s of d.l || []) s.items.forEach((it, j) => B.push([it.k, s, j, s.items.length, it.left])); const n = B.length, W = l.badan(.24, 1.06, .2); l.nampan(W, 0); l.mau.b = .22; l.mau.p = -.14; const p = jepit((u - .05) / .92, 0, 1) * n;
    l.isiNampan(B.map(b => [b[0], 0]), i => p < i + 1); B.forEach(([k, s, j, m], i) => { if (p >= i + 1) return; const v = jepit(p - i, 0, 1), A = P.diMeja(s, j, m), g = P.hidang(k, 0); if (v > 0) { const [x, z] = P.diBaki(i, n); l.pindah(1, g, A, l.badan(.24 + x, 1.066, .2 + z), v, { g: PEG[k][0], r: PEG[k][1], naik: .1 }); l.o.lihat = A; } else l.piring(g, A, s); });
  },
  lap(l, u, d) {
    const P = l.P, t = P.L.meja[d.t]; if (l.a.kotor) { l.nampan(l.badan(.25, 1.04, .18), 0); l.isiNampan(l.a.kotor.map(k => [k, 0])); } const g = l.c * 5.2, r = .12 + .06 * sin(l.c * 1.1), W = [t.x + cos(g) * r, Y + .752, t.z + sin(g) * r]; l.raih(1, W, 'atas', -.005, 'buka'); l.tempel(1, P.pinjam('kain'), [0, .002, 0], 0, 0, .3); l.mau.b = .42; l.mau.p = -.12; l.o.lihat = W;
  },
  /* kasir: menekan layar, sesekali menatap pembeli */
  kasir(l, u, d) {
    const L = KT.TITIK.layan, q = l.c * 1.25, n = floor(q), v = q - n, tk = [[-.08, .03], [.02, .05], [.08, -.02], [-.03, -.04], [.06, .04], [-.07, -.03]][((n * 7) % 6 + 6) % 6], tekan = sin(PI * jepit(v * 1.6 - .5, 0, 1)), cust = d.g && d.g.people[0], lihatOrang = sin(l.c * .62) > .05;
    l.raih(1, layan(l, [L.layar[0] + tk[0], L.layar[1] + tk[1] + .012, L.layar[2] - .055 + tekan * .04]), 'tekan', 0, 'tekan', { maju: .165 }); l.raih(0, layan(l, [-.72, .965, -.2]), 'atas', 0, 'buka', { laju: 5 }); l.mau.b = .1; if (cust && lihatOrang) { l.pandangi(cust); l.o.bicara = sin(l.c * .62) > .6 ? 1 : 0; } else l.o.lihat = layan(l, L.layar);
  },
  /* menerima bayaran: QRIS ditunggu tanda masuk, tunai dihitung kembaliannya */
  terima(l, u, d) {
    const L = KT.TITIK.layan, g = d.g, p = g.people[0], P = l.P; l.mau.b = .08;
    if (g.qris) { if (u < .3) l.raih(0, layan(l, [L.qris[0], 1.08, L.qris[2] - .02]), 'bawah', 0, 'buka', { maju: .15 }); else l.istirahat(0, layan(l, [-.74, .965, -.2])); if (u > .6) { l.raih(1, layan(l, [L.layar[0] + .06, L.layar[1], L.layar[2] - .05 + sin(l.c * 4) * .01]), 'tekan', 0, 'tekan', { maju: .165 }); l.o.lihat = layan(l, L.layar); } else { l.istirahat(1, layan(l, [-1.14, .965, -.2])); l.pandangi(p); l.o.bicara = u < .25 ? 1 : 0; } return; }
    if (u < .32) { const W = jalur([[0, -.98, 1.1, .02], [.14, -.92, 1.12, .2], [.24, -.92, 1.12, .2], [.32, -.95, 1.03, -.2]], u); l.raih(1, layan(l, W), 'bawah', 0, 'jepit', { maju: .13 }); if (u > .2) l.tempel(1, P.pinjam('uang'), [0, 0, 0], .1, 0, PI / 2); l.istirahat(0, layan(l, [-.72, .965, -.2])); l.pandangi(p); }
    else if (u < .78) { const W = [-.95, .985, -.2]; l.raih(0, layan(l, [W[0] + .05, W[1], W[2]]), 'dalam', 0, 'jepit', { maju: .12 }); l.raih(1, layan(l, [W[0] - .045 + sin(l.c * 7) * .02, W[1] + .015, W[2] + .01]), 'jepit', 0, 'jepit', { maju: .13 }); l.tempel(0, P.pinjam('uang'), [0, 0, 0], .25, 0, .3); l.o.lihat = layan(l, W); l.mau.t = .1; }
    else { const W = jalur([[.78, -.95, 1.03, -.18], [.88, -.92, 1.12, .2], [.95, -.92, 1.12, .2], [1, -.96, 1.0, -.15]], u); l.raih(1, layan(l, W), 'bawah', 0, 'jepit', { maju: .13 }); if (u < .93) l.tempel(1, P.pinjam('uang'), [0, 0, 0], .1, 0, PI / 2); l.istirahat(0, layan(l, [-.72, .965, -.2])); l.pandangi(p); l.o.bicara = 1; }
  },
  hitung(l) { const P = l.P, W = [-.95, 1.0, -.17], q = sin(l.c * 5); l.raih(0, layan(l, [W[0] + .05, W[1], W[2]]), 'dalam', 0, 'jepit', { maju: .12 }); l.raih(1, layan(l, [W[0] - .05 + q * .02, W[1] + .015, W[2]]), 'jepit', 0, 'jepit', { maju: .13 }); l.tempel(0, P.pinjam('uang'), [0, 0, 0], .25, 0, .3); l.o.lihat = layan(l, W); l.mau.b = .1; l.mau.t = .12; },
  bungkus(l, u, d) {
    const P = l.P, tk = d.tk, L = KT.TITIK.layan, B = layan(l, L.tas), n = tk.items.length, m = P.pinjam('tas'); tegak(m, ...B, l.h, 0, 0, PI); l.maju = .03; l.mau.b = .14; const p = jepit((u - .12) / .62, 0, 1) * n;
    tk.items.forEach((it, i) => { const A = P.siap(it.tempat || 0), v = jepit(p - i, 0, 1); if (v >= 1) return; const g = P.hidang(it.k), Z = [B[0], B[1] + .24, B[2]], [t, r] = PEG[it.k], s = l.ke(A)[0] > 0 ? 0 : 1; if (v > 0) { l.pindah(s, g, A, Z, min(v, .79), { g: t, r, naik: .16 }); g.visible = v < .78; l.o.lihat = Z; l.raih(1 - s, [B[0], B[1] + .2, B[2]], 'jepit', .05, 'jepit'); } else l.taruh(g, A); });
    if (u > .76) { const q = lunak(.8, .96, u), W = tengah([B[0], B[1], B[2]], layan(l, [L.ambil ? 0 : -.1, .97, .16]), q); for (const s of [0, 1]) l.raih(s, [W[0] + cos(l.h) * (s ? -.05 : .05), W[1] + .27, W[2] - sin(l.h) * (s ? -.05 : .05)], 'atas', 0, 'jepit'); tegak(m, W[0], W[1], W[2], l.h, 0, 0, PI); const g = tk.g.people[0]; l.pandangi(g); l.o.bicara = u > .86 ? 1 : 0; }
  },
  /* mencuci gelas di bawah keran */
  cuci(l) { const P = l.P, K = KT.TITIK.cuci.bak, g = l.c * 6, W = cuci(l, [K[0], .96, K[2] + .03]); l.maju = .06; l.mau.b = .3; l.mau.t = .1; l.raih(0, W, 'samping', .035, 'gelas'); l.tempel(0, P.hidang(['teh', 'es'][floor(l.c / 12) % 2], 0), [0, .06, 0], .5, .35, 0); l.raih(1, cuci(l, [K[0] + .04 + cos(g) * .012, .985 + sin(g) * .02, K[2] + .05]), 'jepit', .01, 'jepit', { maju: .12 }); l.tempel(1, P.pinjam('spons'), [0, 0, 0], .5, 0, 0); P.alir(cuci(l, [K[0], 1.14, K[2] - .03]), cuci(l, [K[0], .87, K[2] - .03]), 0xdcebf0, .0055); l.o.lihat = W; },
  /* ---- persiapan pagi ---- */
  pintu(l, u, d) {
    const buka = d.buka, v = l.P.sim.w.door, y = .07 + v * 2.55, P = l.P, X = P.L.SPOT.door[0], W = s => [X + (s ? 1 : -1) * .24, Y + min(y, 2.02), .1]; l.maju = 0;
    if (buka ? u < .5 : u > .5) { l.mau.j = .42; l.mau.b = .55; for (const s of [0, 1]) l.raih(s, [X + (s ? .05 : -.05) + sin(l.c * 4 + s) * .01, Y + .13 + .02 * s, .16], 'jepit', 0, 'jepit', { maju: .12 }); l.o.lihat = [X, Y + .1, .1]; if (buka && u > .42) { for (const s of [0, 1]) l.raih(s, W(s), 'dalam', 0, 'genggam'); } return; }
    const t = jepit((1.0 - y) / .95, 0, 1); l.mau.j = .4 * t; l.mau.b = .5 * t; if (y < 2.35 || !buka) for (const s of [0, 1]) l.raih(s, W(s), y > 1.25 ? 'depan' : 'dalam', 0, y > 1.25 ? 'buka' : 'genggam', y > 1.25 ? { maju: .1 } : {}); l.o.lihat = [X, Y + y, .1];
  },
  saklar(l, u) { const W = [-1.9 + .02 * (1 - lunak(.3, .5, u)), Y + 1.32, l.P.L.SPOT.lampu[1]]; l.raih(1, W, 'tekan', 0, 'tekan', { maju: .165, tx: -.4 }); l.o.lihat = W; },
  isiCeret(l) { const P = l.P, K = KT.TITIK.cuci.bak, W = cuci(l, [K[0] + .02, 1.19, K[2] + .05]); l.maju = .06; l.mau.b = .2; l.raih(1, W, 'gagang', 0, 'genggam'); l.tempel(1, P.tetap('ceret'), [0, .315, 0], 0, 0, PI / 2); l.raih(0, cuci(l, [.24, .98, -.14]), 'jepit', .01, 'jepit'); P.alir(cuci(l, [K[0], 1.14, K[2] - .03]), cuci(l, [K[0], 1.07, K[2] - .03]), 0xdcebf0, .0055); l.o.lihat = W; },
  /* menaruh ceret di tungku, lalu memutar kenop */
  kompor(l, u) { const B = KT.TITIK.bar, P = l.P, C = B.ceret, H = [C[0], C[1] + .315, C[2]], q = u * (l.a.lama || 45); l.maju = .08; l.mau.b = .2; if (l.a.bawaCeret && q < 4) { const W = jalur([[0, H[0] + .1, H[1] + .1, H[2] + .3], [2.4, ...H], [4, ...H]], q); l.raih(1, bar(l, W), 'gagang', 0, 'genggam'); l.tempel(1, P.tetap('ceret'), [0, .315, 0], 0, 0, PI / 2); } else { const i = floor(q / 9) % 2, K = B.knob[i]; l.raih(1, bar(l, [K[0], K[1] - .015, K[2] + .0]), 'jepit', 0, 'jepit', { maju: .14, tz: sin(l.c * 2.2) * .5 }); l.o.lihat = bar(l, [K[0], 1, K[2]]); } l.istirahat(0, bar(l, [.24, .925, .27])); },
  ambilCeret(l, u) { const B = KT.TITIK.bar, C = B.ceret, H = [C[0], C[1] + .315, C[2]]; l.maju = .08; l.mau.b = .2; l.raih(1, bar(l, jalur([[0, H[0] - .1, H[1] + .1, H[2] + .25], [.55, ...H], [1, H[0], H[1] + .06, H[2] + .06]], u)), 'gagang', 0, 'genggam'); if (u > .55) l.tempel(1, l.P.tetap('ceret'), [0, .315, 0], 0, 0, PI / 2); l.o.lihat = bar(l, H); },
  sapu(l) {
    const P = l.P, q = l.c * 2.7, s = sin(q), m = P.pinjam('sapu'), A = l.badan(-.13 + s * .06, 1.2, .24), Z = l.badan(.16 + s * .06 + .22 * s, .06, .62 + .1 * cos(q)); V1.set(A[0] - Z[0], A[1] - Z[1], A[2] - Z[2]); const L = V1.length(), D = [V1.x / L, V1.y / L, V1.z / L], di = t => [Z[0] + D[0] * t, Z[1] + D[1] * t, Z[2] + D[2] * t]; l.raih(1, di(1.2), 'atas', .012, 'genggam'); l.raih(0, di(.84), 'tiang', .012, 'genggam', { tx: .5 }); l.mau.b = .2; l.mau.p = s * .12; l.mau.t = .15; l.o.lihat = [Z[0], Z[1], Z[2]];
    m.position.set(Z[0], max(Y + .0, Z[1] - .06), Z[2]); V2.set(0, 1, 0); m.quaternion.setFromUnitVectors(V2, V1.normalize()); const e = new T.Quaternion().setFromAxisAngle(V2, l.h); m.quaternion.multiply(e);
  },
  /* menata gelas atau roti: ambil dari peti, taruh di rak */
  tata(l, u, d) {
    const P = l.P, roti = d.t === 'roti', q = l.c / 3.1, n = floor(q), v = q - n, s = n % 2, f = roti ? layan : bar, x = ((n * 7) % 5 - 2) * .1, A = roti ? [.62 + s * .36, .965, -.22] : [-.92, .905, .2], Z = roti ? [.88 + x * 1.2, 1.2, -.05] : [-1.24 + x, .905, -.02 + ((n * 3) % 4) * .05], k = roti ? 'bun' : n % 3 ? 'gelasK' : 'cangkirK', m = P.pinjam(k); l.maju = .05; l.mau.b = .22;
    l.pindah(s, m, f(l, A), f(l, Z), v, { r: roti ? .03 : .036, g: roti ? .02 : .05, naik: .1, gaya: roti ? 'atas' : 'samping' }); l.istirahat(1 - s, f(l, roti ? [s ? .7 : 1.1, .97, -.24] : [s ? -1.3 : -.98, .925, .27])); l.o.lihat = f(l, v < .4 ? A : Z);
  },
  angkat(l, u, d) { const t = sin(PI * min(1, u * .62)), j = d.jenis, y = j === 'meja' ? .72 : j === 'payung' ? 1.1 : j === 'papan' ? .9 : .82; l.mau.b = (j === 'payung' ? .15 : .4) * t; l.mau.j = (j === 'payung' ? .05 : .16) * t; for (const s of [0, 1]) l.raih(s, l.badan((s ? -1 : 1) * (j === 'payung' ? .06 : .24), y + (j === 'payung' ? (s ? .18 : -.14) : 0), .42), j === 'payung' ? 'tiang' : 'dalam', 0, 'genggam'); l.o.lihat = l.badan(0, y, .45); },
  turunkan(l, u) { l.angkutan(1 - lunak(.2, .9, u)); l.mau.b = .34 * sin(PI * min(1, u)); l.o.lihat = l.badan(0, .5, .5); },
  atur(l, u, d) { const j = d.jenis, y = j === 'payung' ? 1.1 : j === 'papan' ? .92 : j === 'meja' ? .72 : .8, g = sin(l.c * 3) * .02; for (const s of [0, 1]) l.raih(s, l.badan((s ? -1 : 1) * (j === 'payung' ? .05 : .22) + g, y + (j === 'payung' ? s * .25 : 0), .42), j === 'payung' ? 'tiang' : 'atas', 0, j === 'payung' ? 'genggam' : 'buka'); l.mau.b = .22; l.o.lihat = l.badan(0, y, .45); },
  payung(l) { const P = l.P, t = l.P.L.meja[tempatPayung(l)], o = P.sim.barang.payung[t ? P.L.meja.indexOf(t) : 0].buka; if (!t) return; const y = 1.15 + .75 * o; l.raih(1, [t.x, Y + y, t.z], 'tiang', .02, 'genggam', { tx: -.5 * o }); l.raih(0, [t.x, Y + 1.0, t.z], 'tiang', .02, 'genggam'); l.o.lihat = [t.x, Y + 1.5 + .6 * o, t.z]; l.mau.b = .16; },
  tirai(l) { const q = l.c * 2.4, y = s => 1.5 + .22 * sin(q + s * PI); for (const s of [0, 1]) l.raih(s, l.badan(s ? -.02 : .02, y(s), .4), 'tiang', 0, 'genggam'); l.o.lihat = l.badan(0, 2.2, .5); },

  /* ---------- pembeli ---------- */
  tarikKursi(l, u, d) { l.kursi(d.s, l.a.pose === 'dorongKursi'); }, dorongKursi(l, u, d) { l.kursi(d.s); },
  turun(l, u) { l.cd = 0; l.sandaran(l.a.d.s); l.berpindah('turun', u, l.o.d.g === 'm' ? [.1, 2.2] : [1, 4.4], -1); const s = l.a.d.s; l.o.lihat = u < .35 ? [s.x, Y + .5, s.z] : null; },
  naik(l, u) { l.sandaran(l.a.d.s); l.berpindah('naik', u, l.o.d.g === 'm' ? [.5, 2.1] : [1.2, 2.8], 1); },
  geser(l) { l.duduk(); l.sandaran(l.a.d.s); for (const s of [0, 1]) l.raih(s, l.badan(s ? -.2 : .2, .5, .06), 'gantung', 0, 'genggam', { laju: 6 }); l.mau.b = .12; },
  sit(l) { const g = l.a.g; l.duduk(); l.sandaran(l.a.seat || l.a.kursi); if (g && g.st === 'eat' && l.a.seat) l.makan(); else l.diKursi(); l.condong(); },
  /* menunggu, antre, memesan, membayar */
  tunggu(l) {
    const a = l.a, g = a.g, o = l.o; if (g && g.stage && a.i === 0) return l.dimeja(g); const q = l.c / (9 + l.seed * 6) + l.seed * 7, n = floor(q) % 5;
    if (g && g.people.length > 1 && n % 2) { const t = g.people[(a.i + 1) % g.people.length]; if (hypot(t.x - a.x, t.z - a.z) < 1.8) { l.pandangi(t); const giliran = floor(l.P.jam / 4 + g.id) % g.people.length === a.i; o.bicara = giliran ? 1 : 0; l.dasar = giliran ? (n === 1 ? 'bicara1' : 'bicara2') : 'dengar'; return; } }
    if (n === 2 || (n === 4 && l.seed > .5)) { l.hp(); return; } l.dasar = ['tunggu', 'lihat', 'diam', 'tunggu', 'diam'][n]; if (g && g.st === 'queue' && n !== 1) { const m = l.P.menuDi; if (m && sin(l.c * .4) > .1) o.lihat = m; }
  },
  terimaBungkus(l, u) { const W = tengah(layan(l, [-.05, 1.24, .16]), l.badan(-.24, 1.0, .2), lunak(.35, 1, u)); l.raih(1, W, 'atas', 0, 'genggam'); if (u > .35) l.tempel(1, l.P.pinjam('tas'), [0, .285, 0], 0, 0, 0); else tegak(l.P.pinjam('tas'), ...layan(l, [-.05, .97, .16]), l.h, 0, 0, 0); l.o.lihat = W; },
  /* ---- motor ---- */
  diMotor(l, u, d) { l.boncengan(d.m, l.a.duduk, 1); }, ride(l, u, d) { l.boncengan(d.m, l.a.duduk, 0); },
  turunMotor(l, u, d) { l.turunNaik(d.m, u); }, naikMotor(l, u, d) { l.turunNaik(d.m, 1 - u); },
  helmLepas(l, u) { l.helm(u); }, helmPakai(l, u) { l.helm(1 - u); },
  /* ---- staf sedang luang ---- */
  siaga(l) {
    const a = l.a, P = l.P, sim = P.sim; if (a.kendali || !sim) { l.dasar = 'diam'; return; } const g = sim.queue[0]; if (g && hypot(g.people[0].x - l.x, g.people[0].z - l.z) < 2.2) l.pandangi(g.people[0]); const n = floor(l.c / 11 + l.seed * 5) % 4;
    if (a.santai && n === 1 && sim.phase === 'open') { const k = l.ke(layan(l, [0, .95, 0])); if (abs(k[2]) < 1.2 && k[2] > .2) { const q = l.c * 3.6, W = l.badan(sin(q) * .16, .962 / l.o.d.t, .42 + cos(q * .5) * .05); l.raih(1, W, 'atas', -.005, 'buka'); l.tempel(1, P.pinjam('kain'), [0, .002, 0], 0, 0, .3); l.mau.b = .22; l.o.lihat = W; return; } } l.dasar = ['diam', 'diam', 'tunggu', 'lihat'][n];
  }
};
const tempatPayung = l => { const L = l.P.L; let b = 0, d = 9; L.meja.forEach((t, i) => { if (t.dalam) return; const e = hypot(t.x - l.a.x, t.z - l.a.z); if (e < d) { d = e; b = i; } }); return b; };

Object.assign(Lakon.prototype, {
  piring(m, Z, s) { return tegak(m, Z[0], Z[1], Z[2], s.h, 0, 0, PI); },
  /* satu tangan menarik atau mendorong sandaran kursi */
  kursi(s) { const t = this.P.L.meja[s.t], r = .64 + s.geser * s.tarik + .26, W = [t.x + cos(s.ang) * r, Y + .86, t.z + sin(s.ang) * r], k = this.ke(W), q = k[0] > 0 ? 0 : 1; this.raih(q, W, 'atas', 0, 'genggam'); if (abs(k[0]) < .16) this.raih(1 - q, [W[0] + (q ? 1 : -1) * cos(this.h) * .2, W[1], W[2] - (q ? 1 : -1) * sin(this.h) * .2], 'atas', 0, 'genggam'); this.mau.b = .24; this.o.lihat = [s.x, Y + .5, s.z]; },
  /* bidang sandaran kursi s dalam ruang orang; bahan() di orang.js menahan kain dan punggung di depannya */
  sandaran(s) { if (!s || s.tarik == null) return; const t = this.P.L.meja[s.t], r = .64 + s.geser * s.tarik, k = this.ke([t.x + cos(s.ang) * r, Y, t.z + sin(s.ang) * r]), o = this.o, d = o.d; o.tahan = 1; o.sandar.x = (k[2] + (s.dalam ? -.043 : -.069)) / (d.t * d.l); o.sandar.y = -.215 / d.l; o.sandar.w = (s.dalam ? .91 : .86) / d.t; },
  /* klip duduk/berdiri: gerak akar klip dicocokkan dengan jarak kursi */
  berpindah(n, u, [t0, t1], arah) { const o = this.o, K = o.ganti(n, { f: .22, t: t0 }), S = KT.akarZ(K, t0), E = KT.akarZ(K, t1); o.t = t0 + (t1 - t0) * u; const A = KT.akarZ(K, o.t), k = (A - S) / (E - S || 1); o.gz = -A + arah * (k - u) * .43 / (o.d.t * o.d.l); this.klipSendiri = true; },
  duduk() { this.dasar = 'duduk' + (1 + floor(this.seed * 5.99)); },
  /* lengan bawah di tepi meja */
  siku(s, x = .15, z = .42) { this.raih(s, this.badan((s ? -1 : 1) * x, .775 / this.o.d.t, z), 'atas', -.01, 'buka', { laju: 4 }); },
  /* tangan beristirahat di paha */
  pangku(s) { const v = this.o.paha(s, .5, V2); this.raih(s, [v.x + (s ? .02 : -.02) * cos(this.h), v.y, v.z - (s ? .02 : -.02) * sin(this.h)], 'atas', -.012, 'buka', { laju: 4 }); },
  /* kemiringan duduk: maju bila lengan terlalu terentang ke meja, tegak kembali bila rekamannya terlalu membungkuk */
  condong() { const o = this.o, W = o.WP, r = max(0, max(o.rentang(0), o.rentang(1)) - .8), m = max(0, atan2(W[17] - W[2], W[16] - W[1]) - .15 - .12 * this.seed); this.cd = min(.45, max(-.45, (this.cd || 0) + (min(.7, r * 5) - min(.8, m * 6) - (this.cd || 0) * .15) * this.dt * min(3, this.lj))); o.mCondong = this.cd; },
  hp(duduk) { const o = this.o; if (duduk) { // ponsel sekitar 40 cm dari mata, di atas meja
      const e = o.mataPos(V1), k = this.ke([e.x, e.y, e.z]), y = min(1, max(.86, k[1] / o.d.t - .3)), z = min(.5, max(.3, k[2] + .27)), W = this.badan(-.05, y, z); this.raih(1, W, 'dalam', .0, 'jepit', { maju: .11, laju: 5 }); this.tempel(1, this.P.pinjam('hp'), [0, -.02, 0], -.75, 0, PI); o.lihat = W; this.mau.t = .1; if (sin(this.c * .8) > 0) this.raih(0, this.badan(.03, y - .015, z - .02 + .012 * sin(this.c * 9)), 'jepit', 0, 'tekan', { maju: .13, laju: 5 }); return; }
    const W = this.badan(-.09, 1.2, .33); this.dasar = 'diam'; this.raih(1, W, 'dalam', .0, 'jepit', { maju: .11, laju: 5 }); this.tempel(1, this.P.pinjam('hp'), [0, -.02, 0], -.6, 0, PI); o.lihat = W; this.mau.t = .12; if (sin(this.c * .5) > -.2) this.raih(0, this.badan(.02, 1.19 + .01 * sin(this.c * 7), .3), 'jepit', 0, 'tekan', { maju: .13, laju: 5 }); },
  teman() { const g = this.a.g; if (!g || g.people.length < 2) return null; const n = floor(this.P.jam / 5.5 + g.id * 1.7) % g.people.length, p = g.people[n]; return p === this.a ? { saya: 1, p: g.people[(n + 1 + floor(this.P.jam / 2.7) % (g.people.length - 1)) % g.people.length] } : { p }; },
  /* duduk sebelum pesanan datang */
  diKursi() { const o = this.o, t = this.teman(), n = floor(this.c / 8 + this.seed * 9) % 5; if (t) { this.pandangi(t.p); o.bicara = t.saya ? 1 : 0; if (t.saya) this.isyarat(); else for (const s of [0, 1]) (n + s) % 5 < 2 ? this.siku(s) : this.pangku(s); } else if (n < 3) this.hp(true); else { this.siku(0); this.siku(1); const m = this.P.menuDi; if (n === 4) o.lihat = [this.x + sin(this.h + sin(this.c * .3)) * 4, Y + 1.3, this.z + cos(this.h + sin(this.c * .3)) * 4]; } },
  /* gerak tangan kecil saat berbicara */
  isyarat() { const q = this.c * 1.7 + this.seed * 9, n = floor(q / 3) % 3; if (n < 2) this.raih(1, this.badan(-.16 - .05 * sin(q), .9 + .06 * sin(q * 1.6), .38 + .03 * cos(q)), 'dalam', 0, 'buka', { laju: 5 }); else this.siku(1); if (n === 1) this.raih(0, this.badan(.17 + .04 * sin(q + 1), .9 + .05 * sin(q * 1.4 + 2), .37), 'dalam', 0, 'buka', { laju: 5 }); else this.siku(0); },
  /* makan dan minum: tiap kegiatan punya awal dan akhir, lalu dipilih yang berikutnya */
  makan() {
    const a = this.a, s = a.seat, it = s.items, P = this.P, o = this.o, A = this.ac, n = it.length; A.t += this.dt * this.lj;
    if (A.t > A.d) { A.t = 0; A.n = 'jeda'; A.d = 2.5 + this.acak() * 5; const r = this.acak(); if (A.lalu !== 'x' && n) { const ada = it.map((i, j) => [i, j]).filter(([i]) => i.left > .04); if (ada.length && r < .72) { const [i, j] = ada[floor(this.acak() * ada.length)]; A.n = j === 0 && KT.DRINKS.includes(i.k) ? 'minum' : i.k === 'roti' ? 'gigit' : i.k === 'telur' ? 'suap' : 'minum'; A.j = j; A.d = { minum: 5.4, gigit: 5, suap: 4.2 }[A.n]; } } A.lalu = A.n === 'jeda' ? 'j' : 'x'; }
    const q = A.t / A.d, t = this.teman(); let pakai = -1; const mulut = o.mulut(V1), mu = [mulut.x, mulut.y, mulut.z], fx = sin(this.h), fz = cos(this.h); this.mu = this.mu ? tengah(this.mu, mu, .25) : mu; const U = this.mu;
    if (A.n === 'minum' && it[A.j]) { const i = it[A.j], Z = P.diMeja(s, A.j, n), sed = i.k === 'es', [tg, r] = PEG[i.k], G = [Z[0], Z[1] + tg, Z[2]], M = sed ? [U[0] + fx * .075, U[1] - .135 - .0, U[2] + fz * .075] : [U[0] + fx * .052, U[1] - (i.k === 'teh' ? .062 : .036), U[2] + fz * .052], k = lunak(.2, .42, q) * (1 - lunak(.66, .88, q)), W = tengah(G, M, k); W[1] += .05 * sin(PI * k); const tx = sed ? -.12 * k : -.95 * lunak(.42, .52, q) * (1 - lunak(.58, .66, q)) * (.5 + .5 * (1 - i.left)) - .12 * k;
      this.raih(1, W, 'samping', r, 'gelas', { tx: tx * .8, laju: 7, kutub: [-.55, -1, -.2] }); pakai = q > .18 && q < .88 ? A.j : -1; if (pakai >= 0) { const m = P.hidang(i.k, i.left); if (i.k === 'o' || i.k === 'susu') this.cangkirSaja = 1; this.tempel(1, m, [0, tg, 0], tx, 0, PI); } if (q > .44 && q < .64) { this.mau.t = sed ? .12 : -.1; o.mRahang = .03; } else if (q < .44) o.lihat = W; this.siku(0); if (q < .2 || q > .88) this.mau.b = .05; }
    else if (A.n === 'gigit' && it[A.j]) { const Z = P.diMeja(s, A.j, n), kiri = this.ke(Z)[0] > 0 ? 0 : 1, G = [Z[0], Z[1] + .035, Z[2]], M = [U[0] + fx * .05, U[1] - .005, U[2] + fz * .05], k = lunak(.16, .36, q) * (1 - lunak(.62, .84, q)), W = tengah(G, M, k); W[1] += .04 * sin(PI * k); this.raih(kiri, W, 'jepit', 0, 'jepit', { maju: .145, laju: 7, kutub: [kiri ? -.45 : .45, -1, -.25] }); if (q > .15 && q < .5) { const m = P.pinjam('sepotong'); this.tempel(kiri, m, [0, 0, 0], -.3 * k, 0, 0); } if (q > .4) o.mRahang = .05 + .06 * max(0, sin(this.c * 8.5)); if (q < .38) o.lihat = G; this.siku(1 - kiri); }
    else if (A.n === 'suap' && it[A.j]) { const Z = P.diMeja(s, A.j, n), G = [Z[0], Z[1] + .06, Z[2]], M = [U[0] + fx * .1, U[1] + .0, U[2] + fz * .1], k = lunak(.2, .42, q) * (1 - lunak(.6, .84, q)), W = tengah(G, M, k); this.raih(1, W, 'jepit', 0, 'jepit', { maju: .13, laju: 7, kutub: [-.45, -1, -.25] }); this.tempel(1, P.pinjam('sendok'), [0, 0, -.02], .5 - .5 * k, 0, PI * k * .5); if (q > .5) o.mRahang = .04 + .05 * max(0, sin(this.c * 8.5)); if (q < .4) o.lihat = Z; this.mau.b = .1; this.siku(0); }
    else if (t) { this.pandangi(t.p); if (t.saya) { o.bicara = 1; this.isyarat(); } else { const k = floor(this.c / 11 + this.seed * 7) % 4; this.siku(1); if (k === 1) this.pangku(0); else this.siku(0); if (floor(P.jam / 5.5 + this.seed * 3) % 4 === 0) o.mTunduk = .06 * sin(this.c * 5); } }
    else if (this.seed > .35 && floor(this.c / 19) % 3) this.hp(true); else { this.siku(0); this.siku(1); o.lihat = [this.x + sin(this.h + 1.1 * sin(this.c * .23)) * 5, Y + 1.25, this.z + cos(this.h + 1.1 * sin(this.c * .23)) * 5]; }
    it.forEach((i, j) => { if (j === pakai) return; this.piring(P.hidang(i.k, i.left), P.diMeja(s, j, n), s); }); this.barangku = true;
  },
  acak() { this.rs = ((this.rs ?? this.seed * 1e6 | 0) * 16807 + 11) % 2147483647; return this.rs / 2147483647; },
  /* di depan meja layan: memesan, lalu membayar */
  dimeja(g) {
    const P = this.P, L = KT.TITIK.layan, o = this.o, w = g.by; if (g.stage === 'order') { const q = sin(this.c * .7); if (q > .35 && P.menuDi) { o.lihat = P.menuDi; this.dasar = 'diam'; } else { if (w) this.pandangi(w); o.bicara = 1; this.dasar = 'bicara1'; } if (q > .6) this.raih(1, this.badan(-.2, 1.28, .42), 'depan', 0, 'tekan', { laju: 5 }); return; }
    const u = g.uBayar || 0; this.dasar = 'diam'; if (g.qris) { const q = lunak(.05, .2, u) * (1 - lunak(.62, .8, u)), W = tengah(this.badan(-.1, 1.12, .3), P.dunia('layan', [L.qris[0], 1.12, .4]), q); this.raih(1, W, 'dalam', 0, 'jepit', { maju: .11 }); this.tempel(1, P.pinjam('hp'), [0, -.02, 0], -.35 - .35 * (1 - q), 0, PI); o.lihat = W; this.mau.t = .08; }
    else { const beri = u < .2, terima = u > .8; if (beri || terima) { const q = beri ? lunak(0, .12, u) : lunak(.8, .88, u) * (1 - lunak(.94, 1, u)), W = tengah(this.badan(-.2, 1.0, .25), P.dunia('layan', [-.92, 1.12, .22]), q); this.raih(1, W, 'bawah', 0, 'jepit', { maju: .13 }); if (beri || u > .92) this.tempel(1, P.pinjam('uang'), [0, 0, 0], .1, 0, PI / 2); o.lihat = W; } else if (w) this.pandangi(w); }
  },
  /* ---- motor: duduk, memegang setang, turun, melepas helm ---- */
  boncengan(m, i, parkir) {
    const o = this.o, k = 1 / o.d.t, s = this; this.dasar = 'duduk1'; o.ganti('duduk1', { f: .15, t: 1 + this.seed * 4 }); o.tinggi = (i ? .93 : .9) * k - .59; o.gz = 0; const kiriTanah = parkir && !i;
    o.kaki = i ? [[.2 * k, .42 * k, .12 * k, .8, .3, 1, .15, -.2], [-.2 * k, .42 * k, .12 * k, -.8, .3, 1, .15, .2]] : [kiriTanah ? [.3 * k, .1 * k, .3 * k, .5, .2, 1, .1, -.2] : [.12 * k, .44 * k, .42 * k, .5, .3, 1, .05, -.05], [-.12 * k, .44 * k, .42 * k, -.5, .3, 1, .05, .05]];
    if (i) { for (const t of [0, 1]) this.raih(t, this.badan(t ? -.17 : .17, .98 * k, .3), 'dalam', 0, 'buka'); } else for (const t of [0, 1]) this.raih(t, this.badan(t ? -.31 : .31, 1.02 * k, .5), 'atas', .012, 'genggam', { yaw: t ? .2 : -.2, kutub: t ? [-1, -.5, -.3] : [1, -.5, -.3] }); this.mau.b = i ? .05 : .1; o.lihat = this.badan(0, 1.45, 6);
  },
  /* u 0 masih di jok, 1 berdiri di sisi kiri motor */
  turunNaik(m, u) {
    const o = this.o, k = 1 / o.d.t, i = this.a.duduk, e = lunak(.15, .85, u); this.dasar = u > .55 ? 'diam' : 'duduk1'; o.ganti(this.dasar, { f: .45, t: 1 }); const P0 = .9 * k, tegakY = o.d.g === 'm' ? .895 : .919, dasarY = o.klip === KT.klip(o.d.g + '_duduk1') ? (o.d.g === 'm' ? .579 : .611) : tegakY, y = P0 + (tegakY - P0) * e, f = o.f > 0 ? o.f / o.fT : 0; o.tinggi = y - dasarY;
    const xk = u < .5 ? lunak(0, .3, u) : 1, L = [.12, .1 * k, .06], kiri = tengah([.12 * k, .44 * k, .4 * k], [L[0], .095, .0], xk), kn = lunak(.25, .85, u), kanan = [(-.12 - .1 * sin(PI * kn)) * 1, (.44 * (1 - kn) + .095 * kn + .55 * sin(PI * kn)) , (.4 * (1 - kn) - .5 * sin(PI * kn))]; o.kaki = [[kiri[0] + (1 - xk) * 0, kiri[1], kiri[2], .4, .2, 1, .1, -.1], [kanan[0], kanan[1], kanan[2], -.6, .2, 1, .1 + .7 * sin(PI * kn), .1]];
    if (u > .97) o.kaki = null; if (!i && u < .8) for (const t of [0, 1]) { const W = [m.x + (t ? .31 : -.31), 1.02, m.z - .25]; if (u < .55 || !t) this.raih(t, W, 'atas', .012, 'genggam', { kutub: t ? [-1, -.5, -.3] : [1, -.5, -.3] }); } this.mau.b = .22 * sin(PI * u); o.lihat = this.badan(.3, .6, .6);
  },
  /* u 0 helm di kepala, 1 helm sudah ditaruh di jok */
  helm(u) {
    const o = this.o, m = this.a.d && this.a.d.m, pegang = u > .22 && u < .86, S = m ? this.P.helmJok(m, this.a.duduk) : this.badan(-.4, 1, 0); this.pakaiHelm(u <= .22); if (m && u >= .86) tegak(this.P.helm(this.a.look), S[0], S[1], S[2], PI); if (u > .9) return; const K = o.mataPos(V1), kep = [K.x - sin(this.h) * .08, K.y + .06, K.z - cos(this.h) * .08], di = u < .24 ? kep : tengah(tengah(kep, this.badan(0, 1.62 / o.d.t, .22), lunak(.24, .45, u)), S, lunak(.5, .84, u));
    for (const s of [0, 1]) this.raih(s, [di[0] + (s ? -1 : 1) * cos(this.h) * .15, di[1] - .02, di[2] - (s ? -1 : 1) * sin(this.h) * .15], 'pipi', -.03, 'buka', { tx: -.2 }); if (pegang) { const g = this.P.helm(this.a.look); this.tunda.push(() => { const A = o.digenggam(0, .085, 0, 0, V1), x = A.x, y = A.y, z = A.z, B = o.digenggam(1, .085, 0, 0, V2); tegak(g, (x + B.x) / 2, (y + B.y) / 2 + .0, (z + B.z) / 2, this.h); }); }
    if (u > .5) o.lihat = S;
  },
  pakaiHelm(on) { if (on === this.helmOn) return; this.helmOn = on; if (on) { this.hm = KT.helm(this.P.M, KT.helmetCol(this.a.look)); this.o.pasangkan(6, this.hm, true); } else if (this.hm) { this.o.lepas(this.hm); this.hm = null; } if (this.o.peci) this.o.peci.visible = !on; }
});
Object.assign(KT, { Lakon, LAKU });
})();
