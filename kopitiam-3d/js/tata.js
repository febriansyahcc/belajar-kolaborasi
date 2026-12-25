/* Atur letak: perabot digeser dan diputar dari pandangan atas. Lebar jalan dan jangkauannya diperiksa lagi setiap kali perabot dilepas. */
(function () {
'use strict';
const T = THREE, KT = window.KT, PI = Math.PI, Y = .15, { min, max, abs, hypot, round } = Math;
const SNAP = .05, V = new T.Vector3(), M4 = new T.Matrix4(), WARNA = new T.Color();

class Geser {
  constructor(G, cfg, op = {}) {
    this.G = G; this.cfg = cfg; this.op = op; this.atas = true; this.pilih = null; this.seret = null; this.isi = (cfg.susun || KT.SUSUNAN).map(f => ({ ...f })); this.awal = JSON.stringify(this.isi); this.riwayat = []; this.dampak = null;
    this.garis = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: .95, depthTest: false }), 200); this.garis.frustumCulled = false; this.garis.renderOrder = 4; G.scene.add(this.garis);
    this.skala = 1; this.cx = 0; this.cz = -.02; this.fov = G.cam.fov;
    this._k = e => this.tekan(e); addEventListener('keydown', this._k); this.bangun();
  }
  /* kedai kosong dengan semua perabot terpasang */
  bangun() {
    const L = this.L = new KT.Tata(this.isi, { tirai: !!this.cfg.tirai }), s = new KT.Sim(this.cfg, { seed: 5, tata: L }), B = s.barang; for (const k of ['meja', 'kursi', 'payung']) B[k].forEach(b => { b.st = 'out'; if (k === 'payung') b.buka = 0; }); B.papan.st = 'out';
    Object.assign(s.w, { door: 1, lamp: 1, kas: 1, roti: 1, gelas: 1, tirai: 1 }); s.t = 8 * 3600; s.phase = 'tata'; s.workers = []; s.jobs = []; s.step = () => {}; this.masalah = L.periksa(); this.jalan = this.masalah.some(p => !p.ringan) ? [] : L.jalurUtama(); this.G.sim = s; this.gambar(); if (this.op.ubah) this.op.ubah();
  }
  f(id = this.pilih) { return this.L.f[id]; }
  get sah() { return !this.masalah.some(p => !p.ringan); }
  get berubah() { return JSON.stringify(this.isi) !== this.awal; }
  /* kamera denah: tegak lurus dari jauh dengan sudut sempit, jadi ukuran dan garis tepinya tidak miring */
  get separuh() { return max(5.2, 2.6 / this.G.cam.aspect) / this.skala; }
  putar(dx, dy) { const k = 2 * this.separuh / this.G.canvas.clientHeight; this.cx = max(-4, min(4, this.cx - dx * k)); this.cz = max(-6, min(6, this.cz - dy * k)); }
  zum(k) { this.skala = max(.7, min(4, this.skala / k)); }
  kamera() { const c = this.G.cam, F = 15; if (c.fov !== F) { c.fov = F; c.updateProjectionMatrix(); } c.position.set(this.cx, Y + this.separuh / Math.tan(F * PI / 360), this.cz); c.up.set(0, 0, -1); c.lookAt(this.cx, 0, this.cz); }
  /* titik lantai di bawah penunjuk */
  lantai(e, y = Y + .5) { const c = this.G.canvas, r = c.getBoundingClientRect(), cam = this.G.cam; V.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, .5).unproject(cam).sub(cam.position); const k = (y - cam.position.y) / V.y; return [cam.position.x + V.x * k, cam.position.z + V.z * k]; }
  cari(x, z) { let b = null, bd = .34; for (const f of this.L.isi) { const k = this.batas(f), d = f.j === 'payung' ? max(0, hypot(x - f.x, z - f.z) - .85) + .05 : hypot(max(k[0] - x, 0, x - k[1]), max(k[2] - z, 0, z - k[3])); if (d < bd) { bd = d; b = f; } } return b; }
  turun(e) {
    if (this.seret) return true; const [x, z] = this.lantai(e), f = this.cari(x, z); if (!f) { if (this.pilih) { this.pilih = null; this.gambar(); this.op.ubah && this.op.ubah(); } return false; }
    this.G.canvas.setPointerCapture(e.pointerId); this.pilih = f.id; this.seret = { id: e.pointerId, dx: f.x - x, dz: f.z - z, x: f.x, z: f.z, geser: false }; this.gambar(); this.op.ubah && this.op.ubah(); return true;
  }
  gerakPtr(e) { const s = this.seret; if (!s) return false; if (s.id !== e.pointerId) return true; const [x, z] = this.lantai(e); if (this.pindah(x + s.dx, z + s.dz)) s.geser = true; return true; }
  naik(e) { const s = this.seret; if (!s || s.id !== e.pointerId) return; this.seret = null; const f = this.f(); if (s.geser && f && (f.x !== s.x || f.z !== s.z)) this.simpan(); }
  /* menggeser perabot terpilih: kelipatan 5 cm, menempel ke dinding bila sudah dekat */
  pindah(x, z) {
    const f = this.f(); if (!f) return false; const J = KT.JENIS[f.j], b = this.L.kotak(f), w = (b[1] - b[0]) / 2, d = (b[3] - b[2]) / 2, B = J.teras ? [-2, 2, .12, 4.96] : [-1.93, 1.93, -4.93, -.06], pas = (v, a, c, h) => { v = round(v / SNAP) * SNAP; if (abs(v - h - a) < .07) v = a + h; if (abs(v + h - c) < .07) v = c - h; return max(a + h, min(c - h, v)); };
    x = pas(x, B[0], B[1], w); z = pas(z, B[2], B[3], d); if (abs(x - f.x) < 1e-4 && abs(z - f.z) < 1e-4) return false; f.x = x; f.z = z; const m = this.L.meja.find(m => m.id === f.id); if (m) { m.x = x; m.z = z; } this.ikut(f); this.gambar(); return true;
  }
  ikut(f) { const P = this.G.P, o = P.f[f.id]; if (o) P.letak(o.g, f.x, Y, f.z, this.L.hadap(f)); if (f.j === 'bar') P.rumahkan(); }
  simpan(r, n) { const f = this.f(), a = this.isi.find(q => q.id === f.id); this.riwayat.push(JSON.stringify(this.isi)); Object.assign(a, { x: +f.x.toFixed(3), z: +f.z.toFixed(3) }); if (r != null) a.r = r; if (n != null) a.n = n; this.dampak = null; this.bangun(); }
  putarTerpilih() { const f = this.f(); if (!f) return; const r = f.r = f.j === 'payung' ? (f.r + 15) % 360 : (f.r + 1) % 4; if (f.j !== 'payung') this.pindah(f.x, f.z); this.simpan(r); }
  kursi(n) { const f = this.f(); if (f && f.j === 'payung' && f.n !== n) this.simpan(null, n); }
  dorong(dx, dz) { const f = this.f(); if (f && this.pindah(f.x + dx, f.z + dz)) this.simpan(); }
  urung() { const j = this.riwayat.pop(); if (!j) return; this.isi = JSON.parse(j); this.dampak = null; this.bangun(); }
  semula() { this.riwayat.push(JSON.stringify(this.isi)); this.isi = KT.SUSUNAN.map(f => ({ ...f })); this.pilih = null; this.dampak = null; this.bangun(); }
  tekan(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const a = { ArrowLeft: [-SNAP, 0], ArrowRight: [SNAP, 0], ArrowUp: [0, -SNAP], ArrowDown: [0, SNAP] }[e.key];
    if (a && this.pilih) { e.preventDefault(); this.dorong(...a); } else if (e.key === 'r' || e.key === 'R') this.putarTerpilih(); else if (e.key === 'Escape' && this.pilih) { this.pilih = null; this.gambar(); this.op.ubah && this.op.ubah(); }
  }
  /* garis tepi tiap perabot, kursinya ikut: putih biasa, oranye terpilih, merah bermasalah */
  batas(f) { const b = this.L.kotak(f), i = this.L.meja.findIndex(m => m.id === f.id); if (i >= 0) for (const k of this.L.kursi) if (k.t === i) { const m = this.L.meja[i], x = m.x + Math.cos(k.ang) * .64, z = m.z + Math.sin(k.ang) * .64; b[0] = min(b[0], x - .22); b[1] = max(b[1], x + .22); b[2] = min(b[2], z - .22); b[3] = max(b[3], z + .22); } return b; }
  gambar() {
    let n = 0; const salah = new Set(this.masalah.filter(p => !p.ringan).flatMap(p => [p.id, p.id2])), S = new T.Vector3(), Q = new T.Quaternion(), SY = new T.Vector3(0, 1, 0);
    const ruas = (x, z, w, d, h, c) => { this.garis.setMatrixAt(n, M4.compose(V.set(x, Y + .02, z), Q.setFromAxisAngle(SY, h), S.set(w, .01, d))); this.garis.setColorAt(n++, WARNA.setHex(c)); };
    for (const f of this.L.isi) {
      const p = f.id === this.pilih, c = salah.has(f.id) ? 0xe02020 : p ? 0xf25a22 : 0xffffff, t = p || salah.has(f.id) ? .06 : .03, g = .03 + t / 2;
      if (f.j === 'payung') { for (let i = 0; i < 40; i++) { const a = i * PI / 20, r = .96; ruas(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, t, r * PI / 20 + t * .4, -a, c); } continue; }
      const b = this.batas(f), x0 = b[0] - g, x1 = b[1] + g, z0 = b[2] - g, z1 = b[3] + g; ruas((x0 + x1) / 2, z0, x1 - x0 + t, t, 0, c); ruas((x0 + x1) / 2, z1, x1 - x0 + t, t, 0, c); ruas(x0, (z0 + z1) / 2, t, z1 - z0, 0, c); ruas(x1, (z0 + z1) / 2, t, z1 - z0, 0, c);
    }
    this.garis.count = n; this.garis.instanceMatrix.needsUpdate = true; if (this.garis.instanceColor) this.garis.instanceColor.needsUpdate = true;
  }
  /* membandingkan susunan ini dengan susunan awal pada hari-hari yang sama, dicicil supaya layar tidak macet */
  async hitung(hari = 8, lapor) {
    if (!this.sah) return null; const no = this.noHitung = (this.noHitung || 0) + 1, A = [new KT.Tata(null, { tirai: !!this.cfg.tirai }), this.L], R = A.map(() => ({ jalan: 0, tunggu: 0, batal: 0, kursi: 0, panas: 0, layan: 0 })), cfg = structuredClone(this.cfg); delete cfg.susun;
    for (let h = 0; h < hari; h++) for (const i of [0, 1]) { const s = new KT.Sim(cfg, { seed: 101 + h, tata: A[i] }); while (s.phase !== 'done') { const t = performance.now(); while (s.phase !== 'done' && performance.now() - t < 22) for (let k = 0; k < 60; k++) s.step(.5); await new Promise(r => setTimeout(r)); if (no !== this.noHitung || !this.garis.parent) return null; }
      const r = s.report(), q = R[i]; q.jalan += r.jalan / hari; q.tunggu += r.wait / hari; q.batal += r.lostN / hari; q.kursi += (r.lost['Kursi penuh'] || 0) / hari; q.panas += r.panasJam.reduce((a, b) => a + b, 0) / r.panasJam.length / hari; q.layan += r.cust / hari; if (lapor) lapor((h * 2 + i + 1) / hari / 2); }
    return this.dampak = { awal: R[0], ini: R[1], hari };
  }
  selesai() { removeEventListener('keydown', this._k); this.noHitung = -1; this.G.scene.remove(this.garis); this.garis.dispose(); this.G.cam.fov = this.fov; this.G.cam.updateProjectionMatrix(); }
}
KT.Geser = Geser;
/* susunan tersimpan hanya dipakai bila lengkap dan semua angkanya sah */
KT.susunanSah = a => Array.isArray(a) && a.length === KT.SUSUNAN.length && KT.SUSUNAN.every(f => { const q = a.find(o => o && o.id === f.id); return q && q.j === f.j && [q.x, q.z, q.r].every(Number.isFinite) && abs(q.x) < 3 && abs(q.z) < 6 && (f.j !== 'payung' || q.n === 3 || q.n === 4) && (f.j === 'payung' || [0, 1, 2, 3].includes(q.r)); }) && !new KT.Tata(a).periksa().some(p => !p.ringan);
})();
