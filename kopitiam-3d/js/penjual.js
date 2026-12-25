/* Jadi penjual: pemain menggerakkan badannya sendiri dengan papan ketik, tetikus, atau tuas di layar sentuh.
   Kamera mengikuti dari belakang bahu atau dari mata penjual. Aturan kerjanya (langkah, tabrakan, pekerjaan) ada di sim.js. */
(function () {
'use strict';
const T = THREE, KT = window.KT, PI = Math.PI, Y = .15, { sin, cos, min, max, abs, hypot, atan2, exp } = Math;
const jepit = (v, a, b) => v < a ? a : v > b ? b : v, selisih = (a, b) => atan2(sin(b - a), cos(b - a)), halus = (dt, k) => 1 - exp(-dt * k);
const ARAH = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
const V = new T.Vector3(), GAIB = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide });

/* Laju waktu saat dimainkan: pelan selagi pemain berjalan atau melayani, cepat selagi menunggu.
   Menjelang saringan harus diangkat (2 menit) waktu melambat supaya sempat. */
KT.lajuMain = (s, adaTugas) => {
  const w = s.workers[0], d = w.q[0]; if (s.phase === 'done') return 1; let k = 24;
  for (const t of s.tickets) for (const i of t.items) if (i.player && (i.st === 'wait' || i.st === 'due')) { const a = s.t - i.t0; k = min(k, a < 112 ? max(2.5, (116 - a) / 4) : a < 185 ? 1.6 : 4); }
  if (w.jalan || w.tuju || w.path.length || w.serving || w.racik) return min(k, 1.6);
  if (d && d.wait != null) return min(k, max(1.6, min(20, d.wait / 4))); if (adaTugas) return min(k, 2.5);
  return k > 6 && s.phase !== 'setup' && (s.motors.some(m => m.st !== 'park') || s.people.some(p => !p.ride && p.path.length)) ? 6 : k;
};

class Penjual {
  constructor(G, op = {}) {
    this.G = G; this.op = op; this.mata = false; this.yaw = PI; this.angguk = .2; this.jarak = 2.5; this.d = 2.5; this.tuas = [0, 0]; this.kunci = new Set(); this.vx = this.vz = 0; this.diam = 9; this.tahan = 0; this.sisi = 1; this.kerja = null; this.jauh = 0; this.lembar = this.naik = 0;
    this.T = new T.Vector3(); this.E = new T.Vector3(); this.fov = G.cam.fov; this.near = G.cam.near; this.gaib = new Map(); this.jam = 0; this.baru = true;
    /* penanda di lantai: lingkaran kecil di tiap pekerjaan, panah di tempat yang dituju */
    const bahan = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: T.DoubleSide }), datar = g => g.rotateX(-PI / 2);
    this.tanda = new T.Group(); this.titik = Array.from({ length: 12 }, () => { const m = new T.Mesh(datar(new T.RingGeometry(.15, .2, 28)), bahan(0xffffff, .85)); m.renderOrder = 2; this.tanda.add(m); return m; });
    this.tuju = new T.Group(); const r = new T.Mesh(datar(new T.RingGeometry(.29, .36, 40)), bahan(0xff6a2a, .95)), p = new T.Mesh(new T.ConeGeometry(.085, .17, 20).rotateX(PI), bahan(0xff6a2a, 1)); r.renderOrder = p.renderOrder = 3; this.tuju.add(r, p); this.panah = p; this.cincin = r; this.tanda.add(this.tuju); G.scene.add(this.tanda);
    this._d = e => this.tekan(e); this._u = e => this.kunci.delete(e.code); this._b = () => { this.kunci.clear(); this.tuas = [0, 0]; }; addEventListener('keydown', this._d); addEventListener('keyup', this._u); addEventListener('blur', this._b);
  }
  get aku() { return this.G.sim.workers[0]; }
  get atas() { return this.G.cam.position.y > 2.95; }
  get tampak() { return this.mata || this.d > .6; }
  tekan(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.code;
    if (ARAH[k] || k === 'ArrowLeft' || k === 'ArrowRight' || k.startsWith('Shift')) { this.kunci.add(k); if (k.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) return; if (k === 'KeyE') this.op.aksi && this.op.aksi(0); else if (/^Digit[1-3]$/.test(k)) this.op.aksi && this.op.aksi(+k[5] - 1); else if (k === 'KeyV') this.op.pandang && this.op.pandang(); else if (k === 'KeyO') this.op.otomatis && this.op.otomatis();
  }
  putar(dx, dy) { this.diam = 0; this.yaw -= dx * .0052; this.angguk = jepit(this.angguk + dy * .0042, this.mata ? -1.1 : -.25, this.mata ? 1.25 : 1.35); }
  zum(k) { if (this.mata) { if (k > 1) this.ganti(false); return; } if (k < 1 && this.jarak < 1.15) return this.ganti(true); this.jarak = jepit(this.jarak * k, 1.1, 6.5); }
  ganti(m = !this.mata) { this.mata = m; this.diam = 9; if (m) this.angguk = .18; else { this.angguk = .24; this.jarak = max(this.jarak, 2.2); } if (this.op.ubah) this.op.ubah(); }

  /* ---------- badan ---------- */
  gerak(dt) {
    const s = this.G.sim, w = this.aku; if (s.auto || s.phase === 'done') { w.jalan = false; return; }
    let ix = this.tuas[0], iy = this.tuas[1]; for (const k of this.kunci) if (ARAH[k]) { ix += ARAH[k][0]; iy += ARAH[k][1]; } if (this.kunci.has('ArrowLeft')) { this.yaw += dt * 2; this.diam = 0; } if (this.kunci.has('ArrowRight')) { this.yaw -= dt * 2; this.diam = 0; }
    let n = hypot(ix, iy); if (n > 1) { ix /= n; iy /= n; n = 1; } const mau = n > .14, L = w.q[0], bisaLepas = (w.serving && !w.serving.lunas && w.pose === 'kasir') || (w.racik && L && L.wait != null);
    if (mau && L && L.go && L.i && w.path.length && hypot(w.x - L.go[0], w.z - L.go[1]) > .85) { L.i = 0; w.path = []; w.otomatis = 0; w.tuju = L.go; } // mengambil alih jalan otomatis
    if (mau && bisaLepas) { if ((this.tahan += dt) > .5) { s.lepas(); this.op.ubah && this.op.ubah(); } } else this.tahan = 0;
    const bebas = !w.q.length || w.tuju; if (!bebas) { this.vx = this.vz = 0; w.jalan = false; return; }
    const lari = this.kunci.has('ShiftLeft') || this.kunci.has('ShiftRight') || hypot(...this.tuas) > .96, v = mau ? (lari ? 2.6 : 1.55 * min(1, n / .8)) * s.laju(w) / w.v : 0, sy = sin(this.yaw), cy = cos(this.yaw), k = halus(dt, mau ? 11 : 16);
    this.vx += ((sy * iy - cy * ix) / (n || 1) * v - this.vx) * k; this.vz += ((cy * iy + sy * ix) / (n || 1) * v - this.vz) * k; const V0 = hypot(this.vx, this.vz); if (V0 < .04) { this.vx = this.vz = 0; w.jalan = false; }
    else { const d = s.langkahPemain(this.vx, this.vz, dt) / dt; w.jalan = d > .22; if (d < V0 * .5) { this.vx *= .6; this.vz *= .6; } this.jauh += d * dt; }
    w.muka = this.mata; if (this.mata) w.h = this.yaw; else if (mau && V0 > .15) w.h = atan2(this.vx, this.vz);
  }

  /* ---------- kamera ---------- */
  padat(x, y, z) {
    const s = this.G.sim, h = y - Y, tinggi = this.angguk > .8; if (h < .14) return true; if (h > 4) return false;
    if (z < .17 && z > -.17) { if (abs(x) > 1.72) return true; return h > 2.42 ? !tinggi : h > s.w.door * 2.5 - .05; }
    if (z <= -.17) { if (abs(x) > 1.85 || z < -4.84) return true; if (h > 2.92) return !tinggi; for (const o of s.L.padat) if (o.t > 1.3 && !o.r && h < o.t + .06 && x > o.x0 - .07 && x < o.x1 + .07 && z > o.z0 - .07 && z < o.z1 + .07) return true; return false; }
    return z < 1.5 && h > 2.72 && !tinggi;
  }
  mundur(P, x, y, z, d) { for (let q = .25; q < d; q += .06) if (this.padat(P.x + x * q, P.y + y * q, P.z + z * q)) return max(.22, q - .12); return d; }
  kamera(dt) {
    const G = this.G, c = G.cam, w = this.aku, l = G.orang.get(w.id); if (!l) return; this.diam += dt; this.jam += dt; const L = w.q[0], bekerja = !!(L && L.wait != null && !w.santai && !w.tuju), tegak = c.aspect < 1, e = dt > 0 ? dt : .016;
    l.o.bagian[0].visible = !this.mata; const fov = this.mata ? (tegak ? 86 : 70) : (tegak ? 76 : 56); if (abs(c.fov - fov) > .1) { c.fov += (fov - c.fov) * halus(e, 9); c.updateProjectionMatrix(); } if (c.near !== .05) { c.near = .05; c.updateProjectionMatrix(); }
    if (bekerja && this.kerja !== L) { this.kerja = L; if (!this.mata) this.pilihSisi(l, w); } if (!bekerja) this.kerja = null;
    if (this.mata) {
      if (bekerja && this.diam > 1.2) { this.yaw += selisih(this.yaw, w.h) * halus(e, 4); this.angguk += ((w.serving ? .12 : .55) - this.angguk) * halus(e, 3); } else if (w.path.length && this.diam > 1) this.yaw += selisih(this.yaw, w.h) * halus(e, 4);
      l.o.mataPos(V); V.x -= l.x; V.y -= l.y; V.z -= l.z; if (this.baru) this.E.copy(V); else this.E.lerp(V, halus(e, 10)); const p = this.angguk, sy = sin(this.yaw), cy = cos(this.yaw); c.position.set(l.x + this.E.x + sy * .03, l.y + this.E.y, l.z + this.E.z + cy * .03); V.set(c.position.x + sy * cos(p), c.position.y - sin(p), c.position.z + cy * cos(p)); this.d = 0;
    } else {
      let jarak = this.jarak; if (bekerja && this.diam > 1.1) { this.yaw += selisih(this.yaw, w.h + this.sisi) * halus(e, 2.6); this.angguk += (.36 - this.angguk) * halus(e, 2.6); jarak = min(jarak, 2.1); }
      else if ((w.jalan || w.path.length) && this.diam > 1.3) { const b = selisih(this.yaw, w.h); if (abs(b) < 2.5) this.yaw += b * halus(e, w.path.length ? 2.4 : 1.1); this.angguk += (.24 - this.angguk) * halus(e, .8); }
      const p = this.angguk, sy = sin(this.yaw), cy = cos(this.yaw), kanan = .24 * min(1, this.d / 2) * (tegak ? .5 : 1); V.set(l.x - cy * kanan, l.y + 1.42 - max(0, w.pose === 'sapu' ? .1 : 0), l.z + sy * kanan); if (this.baru) this.T.copy(V); else this.T.lerp(V, halus(e, 14));
      const bx = -sy * cos(p), by = sin(p), bz = -cy * cos(p), m = this.mundur(this.T, bx, by, bz, jarak); if (this.baru) this.d = m; this.d += (m - this.d) * halus(e, m < this.d ? 20 : 3.2); c.position.set(this.T.x + bx * this.d, this.T.y + by * this.d, this.T.z + bz * this.d); V.set(this.T.x - bx * 2, this.T.y - by * 2 + .02, this.T.z - bz * 2);
    }
    this.naik += (this.lembar - this.naik) * halus(e, 7); const lw = G.canvas.clientWidth, lh = G.canvas.clientHeight; if (this.naik > .003) c.setViewOffset(lw, lh, 0, lh * this.naik, lw, lh); else if (c.view && c.view.enabled) c.clearViewOffset(); // sebagian layar tertutup lembar kasir
    c.up.set(0, 1, 0); c.lookAt(V); this.baru = false; this.payung(l); this.penanda();
  }
  /* saat bekerja kamera bergeser ke samping supaya tangan terlihat; dipilih sisi yang paling lapang */
  pilihSisi(l, w) { let b = -1; this.T.set(l.x, l.y + 1.42, l.z); for (const a of [1.15, -1.15, 1.75, -1.75, .7, -.7]) { const y = w.h + a, d = this.mundur(this.T, -sin(y) * .93, .36, -cos(y) * .93, 2.1) - abs(a) * .12 - abs(selisih(this.yaw, y)) * .12; if (d > b) { b = d; this.sisi = a; } } }
  /* payung yang menutupi pandangan tidak digambar, bayangannya tetap ada */
  payung(l) {
    const c = this.G.cam.position, P = this.G.P, B = this.G.sim.barang.payung; P.payung.forEach((q, i) => { const p = q.g.position, dekat = hypot(c.x - p.x, c.z - p.z), aku = hypot(l.x - p.x, l.z - p.z), tutup = !!B[i] && B[i].buka > .3 && c.y > Y + 1.72 && (dekat < 1.3 || (c.y > Y + 2.2 && aku < 1.5)); if (!!this.gaib.get(q) === tutup) return; this.gaib.set(q, tutup); q.top.traverse(m => { if (!m.isMesh) return; if (tutup) { m.userData.asli = m.material; m.material = GAIB; } else if (m.userData.asli) { m.material = m.userData.asli; m.userData.asli = null; } }); });
  }
  penanda() {
    const w = this.aku, t = w.tuju || this.arah, q = .5 + .5 * sin(this.jam * 4.2), A = w.q.length && !w.santai ? [] : this.daftar || []; this.tuju.visible = !!t; if (t) { const y = KT.gy(t[1]) + .012; this.tuju.position.set(t[0], y, t[1]); this.panah.position.y = 1.15 + q * .16; this.panah.rotation.y = this.jam * 2; this.panah.visible = hypot(t[0] - w.x, t[1] - w.z) > .6; this.cincin.scale.setScalar(1 + q * .1); }
    this.titik.forEach((m, i) => { const a = A[i]; m.visible = !!a && !(t && hypot(a.x - t[0], a.z - t[1]) < .1); if (a) m.position.set(a.x, KT.gy(a.z) + .01, a.z); });
  }
  selesai() {
    removeEventListener('keydown', this._d); removeEventListener('keyup', this._u); removeEventListener('blur', this._b); this.G.scene.remove(this.tanda); this.gaib.forEach((v, q) => v && q.top.traverse(m => { if (m.userData.asli) { m.material = m.userData.asli; m.userData.asli = null; } })); const l = this.G.orang.get('w0'); if (l) { l.o.bagian[0].visible = true; l.o.root.visible = true; } const w = this.aku; w.jalan = false; w.muka = false; this.G.cam.fov = this.fov; this.G.cam.near = this.near; this.G.cam.clearViewOffset(); this.G.cam.updateProjectionMatrix();
  }
}
KT.Penjual = Penjual;
})();
