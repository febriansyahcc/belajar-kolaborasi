/* Manusia ber-rangka (satu SkinnedMesh per orang) dan kendaraan. */
(function () {
'use strict';
const T = THREE, KT = window.KT, { rbox, cyl, lathe, tube, extrude, mat, Batch, box } = KT.B, PI = Math.PI;
// tulang: 0 panggul 1 dada 2 kepala 3/4 lengan atas ki/ka 5/6 lengan bawah 7/8 paha 9/10 betis 11/12 kaki
const BONES = [[-1, 0, .92, 0], [0, 0, 1.06, 0], [1, 0, 1.44, .005], [1, -.2, 1.355, 0], [1, .2, 1.355, 0], [3, -.215, 1.08, 0], [4, .215, 1.08, 0], [0, -.09, .9, 0], [0, .09, .9, 0], [7, -.095, .48, 0], [8, .095, .48, 0], [9, -.095, .075, 0], [10, .095, .075, 0]];
const SKIN = [0xc68a5e, 0xb57a50, 0xa86d45, 0xd29a70, 0x96603c];
const TOPS = [0xf4f1ea, 0x2f5d8c, 0x9c3b36, 0x41684a, 0xd9a441, 0x5b5f66, 0x7a5a8c, 0xe07b52, 0x233044, 0x8fb0c4];
const BOTT = [0x2a3140, 0x3b3a38, 0x5a4a3a, 0x1f2530, 0x4a5a74];
const HIJ = [0xe9dccb, 0x2d3b55, 0xc98f8a, 0x7b8f7a, 0x3a3a3f, 0xd6b07a, 0x9a6b7f];

class Loft {
  constructor() { this.P = []; this.C = []; this.SI = []; this.SW = []; this.I = []; }
  // rings: [y, rx, rz, cx, cz, warna, [tulang, bobot, tulang2]]
  add(rings, n = 14, map) {
    let prev = -1; const c = new T.Color();
    rings.forEach((r, k) => {
      const base = this.P.length / 3; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, x = r[3] + Math.sin(a) * r[1], z = r[4] + Math.cos(a) * r[2]; this.P.push(x, r[0], z); c.set(map ? map(r, a, r[5]) : r[5]).toArray(this.C, this.C.length); let [b0, w, b1] = r[6]; if (typeof b0 === 'function') [b0, w, b1] = b0(x, z); this.SI.push(b0, b1 ?? 0, 0, 0); this.SW.push(b1 == null ? 1 : w, b1 == null ? 0 : 1 - w, 0, 0); }
      if (prev >= 0) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.I.push(prev + i, base + i, base + j, prev + i, base + j, prev + j); }
      if (k === 0 || k === rings.length - 1) { const ctr = this.P.length / 3; this.P.push(r[3], r[0], r[4]); c.set(r[5]).toArray(this.C, this.C.length); this.SI.push(...this.SI.slice(base * 4, base * 4 + 4)); this.SW.push(...this.SW.slice(base * 4, base * 4 + 4)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; k ? this.I.push(base + i, ctr, base + j) : this.I.push(base + j, ctr, base + i); } }
      prev = base;
    });
  }
  ball(x, y, z, rx, ry, rz, col, b, n = 8) { const r = []; for (let k = 0; k <= 5; k++) { const a = -PI / 2 + k / 5 * PI, c = Math.max(.02, Math.cos(a)); r.push([y + Math.sin(a) * ry, rx * c, rz * c, x, z, col, [b]]); } this.add(r, n); }
  geo() { const g = new T.BufferGeometry(); // y naik = urutan dibalik agar sisi luar benar
    g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.SW, 4)); g.setIndex(this.I.map((_, i, a) => a[i - i % 3 + [0, 2, 1][i % 3]])); g.computeVertexNormals(); return g; }
}

function design(look, staff) {
  let s = (look * 7919 + 13) % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647, p = a => a[(r() * a.length) | 0]; r(); r();
  const f = staff ? look === 1 : r() < .42, d = { f, skin: p(SKIN), top: p(TOPS), bot: p(BOTT), h: f ? .93 + r() * .05 : .99 + r() * .07, hij: f && (staff || r() < .72) ? p(HIJ) : null, hair: r() < .1 ? 0x8a8682 : 0x17120f, sleeve: r() < .4 ? 1 : 0, fat: .94 + r() * .2 };
  d.skirt = f && !staff && r() < .55 ? p([0x3a4660, 0x6d4b57, 0x2f2f33, 0x55694f]) : null;
  if (!f && !staff && r() < .16) { d.skirt = p([0x5a2f2b, 0x24443a, 0x2b3a5c]); d.sarung = true; d.peci = true; } else if (!f && !staff && r() < .14) d.cap = p([0xc23b2a, 0x1f2937, 0xe8e4d8]);
  if (staff) { d.top = 0xf6f4ee; d.bot = 0x20242c; d.apron = 0x14407a; d.hij = f ? 0x14407a : null; d.sleeve = f ? 1 : 0; d.fat = 1; }
  if (f) d.sleeve = d.hij ? 1 : d.sleeve; return d;
}

function bodyGeo(d) {
  const L = new Loft(), k = d.fat, sk = d.skin, top = d.top, bot = d.bot, shoe = d.sarung ? 0x3a2a1e : 0x1c1c1f, sole = 0xe8e6e0;
  for (const s of [-1, 1]) { const q = s < 0 ? 0 : 1, th = 7 + q, sh = 9 + q, ft = 11 + q, x = s * .09, knee = [th, .5, sh];
    if (!d.skirt) L.add([[.1, .052, .056, x, -.005, bot, [sh]], [.12, .053, .057, x, -.005, bot, [sh]], [.28, .062, .068, x, -.01, bot, [sh]], [.41, .063, .068, x, -.002, bot, [sh, .85, th]], [.48, .066, .072, x, .004, bot, knee], [.55, .07, .076, x, .004, bot, [th, .85, sh]], [.7, .082 * k, .09 * k, x, 0, bot, [th]], [.83, .083 * k, .1 * k, x, -.005, bot, [th, .8, 0]], [.88, .07 * k, .088 * k, x * .85, -.005, bot, [th, .3, 0]]], 14);
    L.add([[.05, .034, .038, x, -.012, sk, [ft]], [.14, .036, .04, x, -.01, sk, [sh]]], 10);
    L.add([[0, .042, .12, x, .038, sole, [ft]], [.018, .045, .126, x, .038, sole, [ft]], [.0185, .043, .122, x, .038, shoe, [ft]], [.045, .042, .112, x, .03, shoe, [ft]], [.07, .037, .062, x, -.005, shoe, [ft]], [.085, .034, .045, x, -.014, shoe, [ft]]], 14);
    // lengan
    const ax = s * .205, u = 3 + q, fo = 5 + q, slv = d.sleeve, c1 = top, c2 = slv ? top : sk, e = slv ? .008 : 0;
    L.add([[.835, .024 + e, .028 + e, s * .225, .006, c2, [fo]], [.95, .031 + e, .034 + e, s * .22, .003, c2, [fo]], [1.04, .037 + e, .037 + e, s * .216, 0, c2, [fo, .8, u]], [1.08, .038 + e, .039 + e, s * .214, 0, c2, [u, .5, fo]], [1.12, .04 + e, .041 + e, s * .212, 0, c2, [u, .85, fo]], [1.165, .042 + e, .044 + e, s * .209, 0, c2, [u]], [1.166, .054, .058, s * .209, 0, c1, [u]], [1.28, .055 * k, .06 * k, ax, 0, c1, [u]], [1.345, .053 * k, .058 * k, s * .192, 0, c1, [u, .7, 1]], [1.385, .035, .045, s * .165, 0, c1, [u, .3, 1]]], 12);
    L.add([[.7, .012, .016, s * .222, .022, sk, [fo]], [.725, .016, .034, s * .224, .018, sk, [fo]], [.78, .019, .042, s * .225, .014, sk, [fo]], [.82, .02, .03, s * .225, .008, sk, [fo]], [.86, .022, .026, s * .224, .006, sk, [fo]]], 10); L.ball(s * .212, .785, .05, .011, .03, .012, sk, fo, 6);
  }
  // badan
  const w = d.f ? .93 : 1, hip = d.f ? 1.07 : 1; const apr = d.apron ? (r, a, c) => Math.cos(a) > .25 && r[0] < 1.3 ? d.apron : c : null;
  L.add([[.82, .186 * k * hip, .126 * k, 0, 0, top, [0]], [.9, .176 * k * hip, .124 * k, 0, 0, top, [0]], [1.0, .15 * k * w, .11 * k, 0, .004, top, [0, .6, 1]], [1.1, .15 * k * w, .11 * k, 0, .006, top, [1]], [1.22, .167 * k * w, (d.f ? .128 : .118) * k, 0, d.f ? .014 : .006, top, [1]], [1.31, .178 * w, .108, 0, 0, top, [1]], [1.37, .16 * w, .088, 0, -.006, top, [1]], [1.405, .1, .068, 0, -.008, top, [1]], [1.42, .062, .058, 0, -.006, top, [1]]], 20, apr);
  L.add([[1.38, .052, .052, 0, -.008, sk, [1]], [1.44, .048, .05, 0, -.004, sk, [1, .4, 2]], [1.5, .05, .054, 0, .002, sk, [2]]], 12);
  if (d.skirt) { const lg = (hi, m) => [(x) => { const s = x < 0 ? 0 : 1; return hi ? [7 + s, m, 0] : [9 + s, m, 7 + s]; }]; const c = d.skirt; L.add([[.09, .175, .16, 0, 0, c, lg(0, 1)], [.3, .172, .158, 0, 0, c, lg(0, 1)], [.44, .17, .152, 0, 0, c, lg(0, .75)], [.52, .17, .15, 0, 0, c, lg(0, .25)], [.7, .172, .142, 0, 0, c, lg(1, .95)], [.85, .17 * k, .122 * k, 0, 0, c, lg(1, .5)], [.97, .156 * k, .114 * k, 0, 0, c, [0]]], 20, d.sarung ? (r, a, col) => (Math.round(a * 8) % 3 === 0 || Math.round(r[0] * 14) % 3 === 0) ? 0xb9a98a : col : null); }
  // kepala
  const H = [2], hd = []; for (const [y, rx, rz, cz] of [[1.468, .02, .03, .045], [1.476, .038, .05, .032], [1.5, .056, .072, .016], [1.53, .067, .086, .007], [1.565, .073, .093, .003], [1.6, .076, .097, .0], [1.635, .073, .094, -.002], [1.665, .062, .08, -.005], [1.687, .042, .055, -.007], [1.697, .015, .02, -.008]]) hd.push([y, rx, rz, 0, cz, sk, H]); L.add(hd, 20);
  const dk = new T.Color(sk).multiplyScalar(.72).getHex(), lip = new T.Color(sk).lerp(new T.Color(0xa8443c), d.f ? .55 : .3).getHex();
  L.add([[1.548, .015, .012, 0, .098, sk, H], [1.555, .017, .017, 0, .1, sk, H], [1.575, .011, .012, 0, .098, sk, H], [1.6, .007, .006, 0, .094, sk, H]], 8);
  L.ball(0, 1.522, .087, .024, .006, .008, lip, 2);
  for (const s of [-1, 1]) { L.ball(s * .03, 1.594, .086, .0135, .0068, .0075, 0xf6f3ee, 2); L.ball(s * .03, 1.594, .0915, .0062, .0064, .004, 0x1b0f09, 2); L.ball(s * .031, 1.614, .0905, .018, .0032, .006, d.f ? 0x2b1d15 : 0x17100c, 2); L.ball(s * .03, 1.603, .0885, .0145, .0028, .006, dk, 2); if (!d.hij) L.ball(s * .077, 1.575, -.004, .01, .024, .016, sk, 2); }
  if (d.hij) { const c = d.hij, v = [1, .5, 2]; L.add([[1.25, .19, .135, 0, .004, c, [1]], [1.31, .19, .128, 0, .0, c, [1]], [1.37, .165, .11, 0, .0, c, [1]], [1.42, .11, .098, 0, .004, c, [1, .7, 2]], [1.455, .084, .086, 0, .008, c, v], [1.472, .08, .082, 0, .006, c, H], [1.5, .083, .084, 0, -.026, c, H], [1.56, .09, .096, 0, -.034, c, H], [1.61, .09, .1, 0, -.026, c, H], [1.645, .084, .1, 0, -.012, c, H], [1.68, .066, .084, 0, -.01, c, H], [1.706, .036, .046, 0, -.01, c, H], [1.713, .01, .012, 0, -.01, c, H]], 20); }
  else { const c = d.hair; L.add([[d.f ? 1.4 : 1.5, .055, .035, 0, -.06, c, H], [1.53, .072, .06, 0, -.044, c, H], [1.575, .081, .078, 0, -.03, c, H], [1.615, .083, .088, 0, -.02, c, H], [1.645, .08, .098, 0, -.006, c, H], [1.675, .069, .09, 0, -.004, c, H], [1.702, .046, .062, 0, -.008, c, H], [1.713, .012, .016, 0, -.01, c, H]], 18); }
  if (d.peci) L.add([[1.64, .084, .104, 0, -.006, 0x14100e, H], [1.72, .078, .096, 0, -.01, 0x14100e, H], [1.722, .07, .088, 0, -.01, 0x1d1816, H]], 20);
  if (d.cap) { L.add([[1.64, .085, .105, 0, -.004, d.cap, H], [1.68, .078, .096, 0, -.008, d.cap, H], [1.715, .048, .058, 0, -.01, d.cap, H], [1.722, .01, .01, 0, -.01, d.cap, H]], 18); L.add([[1.642, .06, .06, 0, .11, d.cap, H], [1.648, .06, .06, 0, .11, d.cap, H]], 14); }
  return L.geo();
}

const POSE = { // [panggulY, condong, kepala, bahuKi, bahuKa, sikuKi, sikuKa, pahaKi, pahaKa, lututKi, lututKa, bukaLengan]
  stand: [0, 0, 0, .04, .04, -.14, -.14, 0, 0, 0, 0, .07], sit: [-.425, .06, .06, -.55, -.55, -.95, -.95, -1.5, -1.5, 1.45, 1.45, .06],
  drink: [-.425, .0, -.06, -.55, -1.02, -.95, -1.75, -1.5, -1.5, 1.45, 1.45, .06], work: [0, .13, .3, -.62, -.62, -.95, -.95, 0, 0, 0, 0, .03],
  pull: [0, 0, .05, -2.15, -.35, -.5, -.9, 0, 0, 0, 0, .1], lift: [0, -.05, -.25, -2.2, -2.2, -.35, -.35, 0, 0, 0, 0, .06], reach: [0, 0, 0, .04, -1.5, -.14, -.2, 0, 0, 0, 0, .06],
  sweep: [0, .22, .25, -.7, -.95, -.6, -.5, .08, -.12, .05, .1, .02], wipe: [0, .42, .15, -.3, -1.05, -.5, -.35, .02, -.1, 0, .08, .04], carry: [0, -.03, .05, -.5, -.5, -1.15, -1.15, 0, 0, 0, 0, .02],
  ride: [-.4, .1, -.05, -.95, -.95, -.32, -.32, -1.18, -1.18, 1.32, 1.32, .06], pillion: [-.34, .06, 0, -.7, -.7, -.7, -.7, -1.25, -1.25, 1.35, 1.35, .05]
};
class Person {
  constructor(M, look, staff) {
    const d = this.d = design(look, staff), g = bodyGeo(d); this.bones = BONES.map(b => { const o = new T.Bone(); const p = b[0] < 0 ? [0, 0, 0, 0] : BONES[b[0]]; o.position.set(b[1] - p[1], b[2] - p[2], b[3] - p[3]); return o; });
    BONES.forEach((b, i) => { if (b[0] >= 0) this.bones[b[0]].add(this.bones[i]); });
    this.mesh = new T.SkinnedMesh(g, M.skin ||= new T.MeshStandardMaterial({ vertexColors: true, roughness: .78 })); this.mesh.add(this.bones[0]); this.mesh.bind(new T.Skeleton(this.bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.root = new T.Group(); this.root.add(this.mesh); this.root.scale.setScalar(d.h); this.cur = POSE.stand.slice(); this.h = 0; this.ph = Math.random() * 6; this.seed = Math.random() * 100;
    this.hand = new T.Group(); this.hand.position.set(.006, -.3, .06); this.bones[6].add(this.hand);
    this.helm = null;
  }
  set(pose, dt, phase, time, amt = 1) {
    const P = POSE[pose === 'walk' ? 'stand' : pose] || POSE.stand, c = this.cur, k = this.siap ? 1 - Math.exp(-dt * 9) : 1, t = time + this.seed, B = this.bones; this.siap = true; for (let i = 0; i < 12; i++) c[i] += (P[i] - c[i]) * k;
    const walk = pose === 'walk' || pose === 'carrywalk'; this.wk = (this.wk || 0) + ((walk ? 1 : 0) - (this.wk || 0)) * k; const w = this.wk, s = Math.sin(phase), co = Math.cos(phase);
    let wl = 0, wr = 0, tw = 0, br = Math.sin(t * 1.7) * .012, el = 0; if (pose === 'work') { wl = Math.sin(t * 5.2) * .12; wr = Math.sin(t * 5.2 + 1.4) * .16; tw = Math.sin(t * 1.3) * .08; } else if (pose === 'pull') { wl = Math.sin(t * 2.4) * .35; el = 0; } else if (pose === 'sweep') { wl = wr = Math.sin(t * 3.2) * .28; tw = Math.sin(t * 3.2) * .3; } else if (pose === 'wipe') { wr = Math.sin(t * 6) * .2; tw = Math.cos(t * 6) * .1; } else if (pose === 'lift') { wl = Math.sin(t * 4) * .2; wr = -wl; }
    B[0].position.y = .92 + c[0] / this.d.h + Math.abs(co) * .018 * w; B[0].rotation.set(0, s * .07 * w, 0); B[1].rotation.set(c[1] + br + .04 * w, tw - s * .12 * w, 0); B[2].rotation.set(c[2] - c[1] * .5, -tw * .5 + (walk ? 0 : Math.sin(t * .53) * Math.sin(t * .21) * .45 * (c[0] < -.2 ? 1 : .5)), 0);
    B[3].rotation.set(c[3] + wl + s * .48 * w * (c[5] < -.8 ? .1 : 1), 0, -c[11]); B[4].rotation.set(c[4] + wr - s * .48 * w * (c[6] < -.8 ? .1 : 1), 0, c[11]); B[5].rotation.x = c[5] - .2 * w; B[6].rotation.x = c[6] - .2 * w; if (pose === 'drink') { B[4].rotation.y = -.35; B[6].rotation.z = .25; }
    B[7].rotation.set(c[7] - s * .5 * w, 0, -.02 - (c[0] < -.2 ? .05 : 0)); B[8].rotation.set(c[8] + s * .5 * w, 0, .02 + (c[0] < -.2 ? .05 : 0)); B[9].rotation.x = c[9] + Math.max(0, co) * .95 * w; B[10].rotation.x = c[10] + Math.max(0, -co) * .95 * w; B[11].rotation.x = -(c[7] + c[9]) + s * .2 * w; B[12].rotation.x = -(c[8] + c[10]) - s * .2 * w;
  }
  helmet(M, on, col) { if (on && !this.helm) { const b = new Batch(M); b.add('gloss', new T.SphereGeometry(.128, 22, 14, 0, 2 * PI, 0, PI * .56), col, mat(0, .15, -.012, -.12, 0, 0, .95, 1.02, 1.08)); b.add('gloss', new T.SphereGeometry(.133, 18, 8, PI * .2, PI * .6, PI * .36, PI * .22), 0x20262c, mat(0, .15, -.008, -.12, 0, 0, .95, 1.02, 1.08)); this.helm = b.build(); this.bones[2].add(this.helm); } if (this.helm) this.helm.visible = on; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); if (this.helm) this.helm.children.forEach(c => c.geometry.dispose()); }
}

/* ---------- motor matic, menghadap +z ---------- */
const MCOL = [0xb3202a, 0x1c4f9c, 0xf2f2ef, 0x18191b, 0x7d858b, 0x2f8f86, 0xd9862a];
const mcache = {};
KT.motorMesh = (M, look) => {
  const ci = look % MCOL.length; if (!mcache[ci]) {
    const c = MCOL[ci], b = new Batch(M), side = mat(0, 0, 0, 0, -PI / 2, 0); // profil (z, y) → dunia
    const A = (key, pts, w, col, bev, sm) => b.add(key, extrude(pts, w, bev, sm), col, side);
    for (const z of [-.62, .63]) { b.add('matte', new T.TorusGeometry(.205, .048, 10, 30), 0x141414, mat(0, .25, z, 0, PI / 2)); b.add('metal', new T.TorusGeometry(.165, .012, 6, 26), 0x9ea4a7, mat(0, .25, z, 0, PI / 2)); b.add('metal', cyl(.035, .035, .11, 12), 0x6b7073, mat(0, .25, z, 0, 0, PI / 2)); for (let i = 0; i < 5; i++) b.add('metal', box(.022, .15, .03), 0x8b9194, mat(0, .25, z, i * 1.257).multiply(mat(0, .09, 0))); b.add('metal', cyl(.09, .09, .004, 20), 0xc4c9cb, mat(.045, .25, z, 0, 0, PI / 2)); }
    A('gloss', [[-.86, .72], [-.6, .74], [-.2, .68], [-.06, .55], [-.02, .36], [-.2, .34], [-.4, .42], [-.66, .56]], .27, c, .05); // bodi belakang
    A('matte', [[-.12, .3], [.36, .3], [.38, .35], [-.12, .35]], .3, 0x1d1f21, .015, false); // dek kaki
    A('gloss', [[.3, .34], [.42, .33], [.5, .6], [.44, .92], [.36, .94], [.36, .62]], .34, c, .05); // tameng depan
    A('matte', [[.27, .36], [.33, .36], [.37, .66], [.35, .9], [.29, .88], [.3, .6]], .3, 0x222426, .02);
    A('matte', [[-.74, .76], [-.45, .79], [-.2, .74], [-.0, .75], [.02, .7], [-.2, .68], [-.6, .7]], .25, 0x17181a, .035); // jok
    A('gloss', [[.4, .44], [.55, .5], [.72, .5], [.86, .4], [.88, .36], [.72, .45], [.55, .44]], .12, c, .02); // spakbor depan
    A('matte', [[-.62, .5], [-.82, .5], [-.95, .3], [-.92, .28], [-.76, .44]], .13, 0x191a1c, .01);
    b.add('metal', tube([[-.05, .62, .5], [-.055, .4, .58], [-.055, .25, .63]], .02, 8, 8), 0x8d9396); b.add('metal', tube([[.05, .62, .5], [.055, .4, .58], [.055, .25, .63]], .02, 8, 8), 0x8d9396);
    b.add('gloss', rbox(.3, .15, .2, .05), c, mat(0, 1.0, .33, -.35)); b.add('gloss', rbox(.2, .085, .04, .03), 0xf4f7f8, mat(0, .99, .43, -.35)); b.add('gloss', rbox(.16, .05, .04, .02), 0xf4f7f8, mat(0, .77, .495, -.1)); for (const s of [-1, 1]) { b.add('gloss', rbox(.07, .03, .05, .012), 0xf08a1c, mat(s * .13, .83, .46)); b.add('metal', cyl(.012, .012, .22, 8), 0x2a2c2e, mat(s * .22, 1.02, .27, 0, s * -.18, PI / 2)); b.add('matte', cyl(.018, .018, .12, 10), 0x111111, mat(s * .32, 1.015, .25, 0, s * -.18, PI / 2)); b.add('metal', tube([[s * .19, 1.04, .29], [s * .24, 1.16, .27], [s * .27, 1.22, .27]], .006, 6, 5), 0x222222); b.add('gloss', rbox(.1, .065, .014, .025), 0x202426, mat(s * .28, 1.25, .27)); }
    b.add('gloss', rbox(.2, .07, .05, .02), 0xb3121a, mat(0, .69, -.86)); b.add('matte', rbox(.24, .1, .008, .008), 0xf6f6f2, mat(0, .47, -.93, .35)); b.add('matte', box(.17, .034, .01), 0x111111, mat(0, .475, -.936, .35)); b.add('matte', rbox(.2, .085, .008, .008), 0xf6f6f2, mat(0, .63, .56, -.12));
    b.add('metal', tube([[.14, .3, -.2], [.16, .24, -.4], [.17, .3, -.55]], .018, 8, 8), 0x55595c); b.add('metal', cyl(.045, .052, .42, 14), 0x3a3d40, mat(.175, .34, -.7, PI / 2 - .16)); b.add('matte', rbox(.12, .2, .36, .04), 0x3a3d40, mat(-.08, .3, -.42)); b.add('metal', tube([[.1, .78, -.7], [.11, .84, -.9], [0, .85, -.95], [-.11, .84, -.9], [-.1, .78, -.7]], .011, 18, 6), 0x9aa0a3); b.add('metal', box(.02, .24, .02), 0x444444, mat(-.14, .12, -.15, 0, 0, -.4));
    mcache[ci] = b.build();
  } return mcache[ci].clone();
};
KT.helmetCol = look => [0xf4f4f0, 0x1b1c1e, 0xc0272d, 0x2a4f86, 0x6f7a7f][(look * 3) % 5];
/* mobil lewat, menghadap +z */
KT.carMesh = (M, kind, c) => {
  const b = new Batch(M), side = mat(0, 0, 0, 0, -PI / 2, 0), A = (k, p, w, col, bev, sm = false) => b.add(k, extrude(p, w, bev, sm), col, side);
  if (kind) { A('gloss', [[-2.1, .42], [2.1, .42], [2.12, .85], [1.95, 1.02], [1.3, 1.08], [.75, 1.72], [-.1, 1.74], [-.18, 1.02], [-2.1, 1.02]], 1.62, c, .05); A('gloss', [[1.2, 1.1], [.74, 1.62], [.05, 1.64], [.05, 1.1]], 1.7, 0x15191d, .01); for (const s of [-1, 1]) b.add('gloss', box(.05, .42, 1.95), c, mat(s * .8, 1.18, -1.12)); for (let i = 0; i < 5; i++) b.add('matte', rbox(.62, .46, .7, .08), [0xc9b48a, 0xb9a57c][i % 2], mat((i % 2 - .5) * .7, 1.3 + (i > 3 ? .4 : 0), -.55 - (i >> 1) * .62)); }
  else { A('gloss', [[-2.05, .4], [2.0, .4], [2.12, .72], [1.9, .98], [1.15, 1.08], [.45, 1.66], [-1.75, 1.7], [-2.05, 1.05]], 1.6, c, .07); A('gloss', [[.98, 1.12], [.42, 1.58], [-.2, 1.6], [-.2, 1.12]], 1.7, 0x14181c, .01); A('gloss', [[-.28, 1.12], [-.28, 1.6], [-1.65, 1.6], [-1.82, 1.12]], 1.7, 0x14181c, .01); b.add('gloss', box(1.4, .5, .02), 0x14181c, mat(0, 1.36, .84, -.92)); }
  for (const s of [-1, 1]) { for (const z of [-1.28, 1.3]) { b.add('matte', cyl(.31, .31, .2, 24), 0x141414, mat(s * .74, .31, z, 0, 0, PI / 2)); b.add('metal', cyl(.19, .19, .21, 16), 0xb4babd, mat(s * .745, .31, z, 0, 0, PI / 2)); } b.add('gloss', rbox(.32, .14, .06, .03), 0xf6f8f8, mat(s * .56, .8, 2.1)); b.add('gloss', rbox(.24, .2, .06, .03), 0xb3121a, mat(s * .62, .86, -2.12)); }
  b.add('matte', box(1.3, .14, .05), 0x1a1c1e, mat(0, .56, 2.13)); return b.build();
};
KT.Person = Person;
})();
