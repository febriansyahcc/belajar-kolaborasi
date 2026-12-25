/* Panggung: perabot yang terpasang menurut tata letak, benda yang berpindah tangan, letak hidangan, aliran air, dan uap.
   Benda yang berpindah diambil dari persediaan tiap gambar, jadi tidak ada yang tertinggal di udara. */
(function () {
'use strict';
const T = THREE, KT = window.KT, PI = Math.PI, { sin, cos, min, max, abs, hypot, atan2, floor } = Math, Y = .15;
const gy = z => z <= 5 ? Y : z >= 5.35 ? 0 : Y * (1 - (z - 5) / .35);
const Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), E = new T.Euler(), SY = new T.Vector3(0, 1, 0), VA = new T.Vector3(), VB = new T.Vector3();

/* tegakkan benda: h arah hadap orang, tx/tz miring menurut orang, yaw putaran benda sendiri */
const tegak = (m, x, y, z, h, tx = 0, tz = 0, yaw = 0) => { m.position.set(x, y, z); m.quaternion.setFromAxisAngle(SY, h).multiply(Q1.setFromEuler(E.set(tx, 0, tz))).multiply(Q2.setFromAxisAngle(SY, yaw)); return m; };

class Panggung {
  constructor(scene, M, cfg) {
    this.scene = scene; this.M = M; this.cfg = cfg; this.g = new T.Group(); scene.add(this.g); this.kolam = {}; this.jam = 0; this.uap = []; this.kursi = []; this.meja = []; this.payung = []; this.f = {};
    this.air = Array.from({ length: 6 }, () => { const m = new T.Mesh(new T.CylinderGeometry(1, .8, 1, 10, 1, true), new T.MeshStandardMaterial({ roughness: .12, transparent: true, opacity: .82 })); m.visible = false; scene.add(m); return m; }); this.nAir = 0;
    this.alat = {};
  }
  /* pasang perabot sesuai tata letak L */
  pasang(L) {
    this.L = L; this.g.clear(); this.f = {}; this.kursi = []; this.meja = []; this.payung = []; const M = this.M, simpan = this.proto ||= {};
    for (const f of L.isi) if (KT.perabot[f.j]) { const o = f.j === 'duo' || f.j === 'cuci' || f.j === 'rak' || f.j === 'kulkas' ? { g: (simpan[f.j] ||= KT.perabot[f.j](M, this.cfg).g).clone() } : (simpan[f.j] ||= KT.perabot[f.j](M, this.cfg)); this.letak(o.g, f.x, Y, f.z, L.hadap(f)); this.g.add(o.g); this.f[f.id] = o; }
    simpan.kd ||= KT.buatKursi(M, true); simpan.kt ||= KT.buatKursi(M, false); simpan.mj ||= KT.mejaBulat(M); simpan.py ||= KT.payung(M);
    for (const k of L.kursi) { const m = (k.dalam ? simpan.kd : simpan.kt).clone(); this.g.add(m); this.kursi.push(m); }
    for (const t of L.meja) if (!t.dalam) { const m = simpan.mj.clone(); this.g.add(m); this.meja.push(m); const g = simpan.py.g.clone(); this.g.add(g); this.payung.push({ g, top: g.children[1] }); }
    const b = this.f.bar; // alat bar bisa dipegang, jadi terpisah dari barnya
    if (b && !this.alat.ceret) { this.alat = { ceret: b.ceret, teko0: b.teko[0], teko1: b.teko[1], mug0: b.mug[0], mug1: b.mug[1], kaleng: KT.buatAlat(M, 'kaleng') }; for (const k in this.alat) this.scene.add(this.alat[k]); }
    this.rumahkan();
  }
  /* tempat asal alat bar dalam koordinat dunia */
  rumahkan() {
    const B = KT.TITIK.bar, hb = this.hb = this.L.hadap(this.L.f.bar);
    this.rumah = { ceret: [...this.dunia('bar', B.ceret), hb - PI / 2], teko0: [...this.dunia('bar', B.teko[0]), hb], teko1: [...this.dunia('bar', B.teko[1]), hb], mug0: [...this.dunia('bar', [-.2, .9, -.1]), hb], mug1: [...this.dunia('bar', [-.2, .9, .03]), hb], kaleng: [...this.dunia('bar', B.susu), hb] };
    for (const k in this.alat) { const r = this.rumah[k]; tegak(this.alat[k], r[0], r[1], r[2], r[3]); this.alat[k].userData.pakai = 0; }
  }
  letak(m, x, y, z, h) { m.position.set(x, y, z); m.rotation.set(0, h, 0); return m; }
  /* titik di kerangka perabot -> dunia */
  dunia(id, p) { const L = this.L, f = L.f[id], q = L.ke(f, p[0], p[2]); return [q[0], Y + p[1], q[1]]; }
  arahnya(id) { return this.L.hadap(this.L.f[id]); }

  /* ---- awal dan akhir tiap gambar ---- */
  mulai(dt) { this.jam += dt; this.dt = dt; this.no = (this.no || 0) + 1; for (const k in this.kolam) this.kolam[k].n = 0; this.nAir = 0; this.uap.length = 0; }
  selesai(dt) {
    for (const k in this.kolam) { const p = this.kolam[k]; for (let i = p.n; i < p.l.length; i++) p.l[i].visible = false; } for (let i = this.nAir; i < this.air.length; i++) this.air[i].visible = false;
    const e = 1 - Math.exp(-dt * 14); for (const k in this.alat) { const m = this.alat[k], r = this.rumah[k]; if (m.userData.pakai === this.no) continue; m.position.lerp(VA.set(r[0], r[1], r[2]), e); Q1.setFromAxisAngle(SY, r[3]); m.quaternion.slerp(Q1, e); }
  }
  pinjam(k, buat) { const p = this.kolam[k] ||= { n: 0, l: [] }; let m = p.l[p.n++]; if (!m) { const a = p.asal ||= buat ? buat() : k === 'sepotong' ? KT.sepotong(this.M) : KT.buatAlat(this.M, k); m = p.l.length ? a.clone() : a; this.scene.add(m); p.l.push(m); } m.visible = true; m.scale.setScalar(1); return m; }
  /* hidangan; sisa 1 penuh, 0 habis */
  hidang(k, sisa = 1) { const p = this.kolam['h_' + k] ||= { n: 0, l: [] }; let m = p.l[p.n++]; if (!m) { const a = p.asal ||= KT.itemBatch(this.M, k); m = p.l.length ? a.clone() : a; m.userData.k = k; this.scene.add(m); p.l.push(m); } m.visible = true; m.scale.setScalar(1); const s = Math.round(sisa * 40) / 40; if (m.userData.s !== s) { KT.sisa(m, s); m.userData.s = s; } return m; }
  helm(look) { const c = KT.helmetCol(look); return this.pinjam('helm' + c, () => KT.helm(this.M, c)); }
  tetap(k) { const m = this.alat[k]; m.userData.pakai = this.no; return m; }
  alir(a, b, warna, r = .004) { const m = this.air[this.nAir]; if (!m) return; this.nAir++; VA.set(...a); VB.set(...b); const l = VA.distanceTo(VB); if (l < .01) return; m.visible = true; m.material.color.setHex(warna); m.position.addVectors(VA, VB).multiplyScalar(.5); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(SY, VA.sub(VB).normalize()); }

  /* ---- letak hidangan ---- */
  /* di meja: minuman di kanan, makanan di kiri orang yang duduk */
  diMeja(s, j, n) { const t = this.L.meja[s.t], c = cos(s.ang), q = sin(s.ang), d = s.dalam, [r, k] = n === 1 ? [d ? .15 : .18, .07] : j === 0 ? [d ? .18 : .205, d ? .12 : .085] : j === 1 ? [d ? .14 : .19, d ? -.1 : -.098] : [d ? .05 : .055, .01]; return [t.x + c * r + q * k, Y + .74, t.z + q * r - c * k]; }
  /* di meja layan, berjajar di sisi pembeli */
  siap(i) { return this.dunia('layan', [-.47 + (i % 6) * .165, .95, i < 6 ? .165 : i < 12 ? .01 : -.15]); }
  /* helm yang ditinggal di jok motor yang diparkir */
  helmJok(m, i) { return [m.slot.x - .02, .98, 6.55 + (i || 0) * .3]; }
  baki() { return this.dunia('layan', [-.06, .95, -.1]); }
  /* di atas nampan (jari-jari 19 cm) */
  diBaki(i, n) { if (n === 1) return [0, 0]; const r = n === 2 ? .088 : n < 5 ? .105 : .125, a = i / min(n, 7) * 2 * PI + .5; return i >= 7 ? [0, 0] : [cos(a) * r, sin(a) * r]; }
}
Object.assign(KT, { Panggung, tegak, gy });
})();
