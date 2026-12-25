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
  nama: 'Kopi Tiam Pagi', tirai: 0, bulan: 0, pelanggan: 50, staf: 1, qris: 40, spill: 1,
  sewa: 16000000, gaji: 3489893, hari: 26, util: 40000,
  price: Object.fromEntries(Object.entries(MENU).map(([k, m]) => [k, m.price])),
  hpp: Object.fromEntries(Object.entries(MENU).map(([k, m]) => [k, m.hpp]))
};

const T0 = 5 * 3600 + 1200, OPEN = 6 * 3600, CLOSE = 11 * 3600;
const HOURS = [.17, .31, .27, .15, .10];

/* ---------- tata letak ---------- */
const TABLES = [
  { x: -1.05, z: 3.9,  a: [45, 135, 225, 315] },
  { x: 1.05,  z: 2.5,  a: [45, 135, 225, 315] },
  { x: -1.05, z: 0.98, a: [0, 120, 240] }
];
const SEATS = [];
TABLES.forEach((t, ti) => t.a.forEach(d => {
  const r = d * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  SEATS.push({ t: ti, x: t.x + c * .64, z: t.z + s * .64, h: Math.atan2(-c, -s),
    ax: Math.max(-1.88, Math.min(1.88, t.x + c * 1.0)), az: Math.max(.1, t.z + s * 1.0), ang: r });
}));
const SLOT_X = [.65, -.1, -.85, -1.6];
const SLOTS = [];
[0, 4, -4].forEach((o, i) => SLOT_X.forEach(x => SLOTS.push({ x: x + o, z: 6.25, own: i === 0 })));
const QUEUE = [[.1, -.42], [.85, -.3], [1.5, .1], [1.55, .85], [.75, 1.1], [.1, 1.75], [0, 2.5], [.05, 3.3]];
const WAIT = [[1.72, -.75], [1.72, -1.3], [1.35, -.2], [1.8, .3], [1.75, .9], [1.0, .55]];
const SPOT = {
  cashier: [.1, -1.72, 0], pickup: [-.55, -1.72, 0], brew: [-.75, -2.22, Math.PI], toast: [.35, -2.22, Math.PI],
  egg: [-1.45, -2.22, Math.PI], wash: [-.4, -4.1, Math.PI], store: [1.25, -2.6, Math.PI], door: [1.2, .45, Math.PI]
};
const STORE = i => ({ x: 1.38, z: -1.0 - i * .8 });

/* ---------- lokasi: bekas Terminal Bintoro, Demak ----------
   Muka kios menghadap Jl. Diponegoro. Azimut 62 derajat diukur dari garis pada citra peta. +x mengarah ke Jl. Sultan Fatah. */
const LOK = { lat: -6.8985812, lon: 110.6355736, arah: 62 };
const KIOS = Array.from({ length: 10 }, (_, i) => (i - 5) * 4), MILIK = 5; // kios ke-5 dari sisi Jl. Sultan Fatah
function sunPos(date, sec) { // jam WIB -> tinggi & azimut matahari (derajat)
  const PI = Math.PI, r = PI / 180, n = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
  const B = 2 * PI * (n - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = 23.45 * r * Math.sin(2 * PI * (284 + n) / 365), lat = LOK.lat * r;
  const H = ((sec / 60 + eot + 4 * (LOK.lon - 105)) / 4 - 180) * r, sa = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(dec) - sa * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat))))); if (H > 0) az = 2 * PI - az; return { alt: alt / r, az: az / r };
}
const sunVec = p => { const r = (p.az - LOK.arah) * Math.PI / 180, e = p.alt * Math.PI / 180; return [-Math.sin(r) * Math.cos(e), Math.sin(e), Math.cos(r) * Math.cos(e)]; };
const tanggal = bulan => bulan ? new Date(new Date().getFullYear(), bulan - 1, 21) : new Date();
// Tirai gulung: sisi depan (z) dan sisi tenggara (x), turun sampai 75 cm dari lantai
const TIRAI = { z: 4.88, x: -1.97, x0: -1.97, x1: 1.0, z0: 1.0, bawah: .75, atas: 2.7 };
/* Apakah kepala orang duduk (1,15 m) kena matahari langsung? Pohon dan bangunan seberang tidak dihitung. */
function kenaMatahari(seat, v, payung, tirai) {
  if (v[1] < .05 || v[2] <= 0) return false; const x = seat.x, y = 1.15, z = seat.z, hit = (t) => [x + v[0] * t, y + v[1] * t, z + v[2] * t];
  let q = hit((3.7 - y) / v[1]); if (q[2] < 1.05) return false; // atap dan tritisan
  if (payung) for (const [h, r] of [[2.1, .9], [2.3, .5]]) { q = hit((h - y) / v[1]); if (TABLES.some(t => Math.hypot(q[0] - t.x, q[2] - t.z) < r)) return false; }
  if (tirai) { q = hit((TIRAI.z - z) / v[2]); if (q[0] > TIRAI.x0 && q[0] < TIRAI.x1 && q[1] > TIRAI.bawah && q[1] < TIRAI.atas) return false;
    if (v[0] < 0) { q = hit((TIRAI.x - x) / v[0]); if (q[2] > TIRAI.z0 && q[2] < TIRAI.z && q[1] > TIRAI.bawah && q[1] < TIRAI.atas) return false; } }
  return true;
}

/* ---------- navigasi A* pada grid 20 cm ---------- */
const G = .2, GX = -16, GZ = -5, GW = 160, GH = 68;
const cost = new Uint8Array(GW * GH).fill(1);
(function () {
  const rect = (x0, x1, z0, z1, v) => {
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = GX + (i + .5) * G, z = GZ + (j + .5) * G;
      if (x > x0 && x < x1 && z > z0 && z < z1) cost[j * GW + i] = Math.max(v, cost[j * GW + i]);
    }
  };
  rect(-16, -1.8, -5, .1, 255); rect(1.85, 16, -5, .1, 255);
  rect(-2, .68, -1.5, -.75, 255);          // meja kasir + etalase
  rect(-2, .95, -3.25, -2.5, 255);         // bar belakang + sekat
  rect(-2, 2, -5, -4.4, 255);
  for (const o of [-8, -4, 0, 4, 8]) rect(-2 + o, 1.05 + o, 5.15, 7.4, 255); // parkir
  TABLES.forEach(t => rect(t.x - .36, t.x + .36, t.z - .36, t.z + .36, 255));
  SEATS.forEach(s => rect(s.x - .25, s.x + .25, s.z - .25, s.z + .25, 7));
})();
const cell = (x, z) => [Math.max(0, Math.min(GW - 1, Math.floor((x - GX) / G))), Math.max(0, Math.min(GH - 1, Math.floor((z - GZ) / G)))];
function freeCell(x, z) {
  const [ci, cj] = cell(x, z);
  for (let r = 0; r < 14; r++) {
    let best = null, bd = 1e9;
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= GW || j >= GH || cost[j * GW + i] === 255) continue;
      const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = j * GW + i; }
    }
    if (best != null) return best;
  }
  return cj * GW + ci;
}
function clear(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .08);
  for (let k = 0; k <= n; k++) { const [i, j] = cell(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (cost[j * GW + i] !== 1) return false; }
  return true;
}
const cache = new Map(), selTirai = [];
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = GX + (i + .5) * G, z = GZ + (j + .5) * G; if ((x > -2.05 && x < 1.45 && z > 4.75 && z < 5.02) || (x > -2.25 && x < -1.85 && z > 0 && z < 5.02)) selTirai.push([j * GW + i, cost[j * GW + i]]); }
function pasangTirai(on) { for (const [n, c] of selTirai) cost[n] = on ? 255 : c; cache.clear(); } // orang memutar lewat bukaan kanan
function findPath(x0, z0, x1, z1) {
  const s = freeCell(x0, z0), e = freeCell(x1, z1), key = s * 20000 + e;
  let cells = cache.get(key);
  if (!cells) {
    const g = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), heap = [];
    const ei = e % GW, ej = (e / GW) | 0;
    const push = (f, n) => { let i = heap.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[i][0] <= heap[a][0]) break; [heap[a], heap[i]] = [heap[i], heap[a]]; i = a; } } return top; };
    g[s] = 0; push(0, s);
    while (heap.length) {
      const n = pop()[1]; if (n === e) break;
      const i = n % GW, j = (n / GW) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
        const m = b * GW + a, c = cost[m]; if (c === 255) continue;
        if (di && dj && (cost[j * GW + a] === 255 || cost[b * GW + i] === 255)) continue;
        const ng = g[n] + c * (di && dj ? 1.414 : 1);
        if (ng < g[m]) { g[m] = ng; from[m] = n; push(ng + Math.hypot(a - ei, b - ej), m); }
      }
    }
    cells = []; for (let n = e; n !== -1; n = from[n]) cells.push([GX + (n % GW + .5) * G, GZ + (((n / GW) | 0) + .5) * G]);
    cells.reverse(); if (cache.size > 4000) cache.clear(); cache.set(key, cells);
  }
  const pts = [[x0, z0], ...cells, [x1, z1]], out = []; let i = 0;
  while (i < pts.length - 1) {
    let j = Math.min(pts.length - 1, i + 40);
    while (j > i + 1 && !clear(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) j--;
    out.push(pts[j]); i = j;
  }
  return out;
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
class Sim {
  constructor(cfg, opt = {}) {
    this.cfg = Object.assign({}, DEFAULTS, cfg);
    let s = (opt.seed ?? Math.floor(Math.random() * 1e9)) >>> 0;
    this.rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.play = !!opt.play; this.tgl = tanggal(this.cfg.bulan); pasangTirai(!!this.cfg.tirai); this.t = T0; this.phase = 'setup'; this.id = 1; this.ev = [];
    this.w = { door: 0, lamp: 0, flame: 0, water: 28, kas: 0, roti: 0, gelas: 0, sign: 0, sapu: 0, tirai: 0 };
    this.furn = TABLES.map(() => ({ table: { st: 'in' }, chairs: { st: 'in' }, umb: { st: 'in', open: 0 } }));
    this.seats = SEATS.map(s => ({ ...s, g: null, dirty: false, items: [] }));
    this.slots = SLOTS.map(s => ({ ...s, m: null }));
    this.workers = [];
    for (let i = 0; i < 1 + this.cfg.staf; i++) this.workers.push({ id: 'w' + i, i, staff: true, name: i ? 'Karyawan ' + i : 'Anda', x: 1.9 + i * .7, z: 1.6 + i * .4, h: Math.PI, path: [], q: [], pose: 'stand', v: 1.25, look: i });
    this.people = []; this.groups = []; this.motors = []; this.queue = []; this.tickets = []; this.gelas = 0;
    this.stats = { rev: 0, hpp: 0, cust: 0, trx: 0, lost: {}, lostN: 0, waits: [], rate: [], items: {}, hour: [0, 0, 0, 0, 0], tunai: 0, qris: 0, peakMotor: 0, peakSeat: 0, peakQueue: 0, panas: HOURS.map(() => [0, 0]), dine: 0, away: 0 };
    this.tx = []; this.jobs = this.makeSetup(); this.arrivals = this.makeArrivals(); this.arrived = 0;
    if (!this.play) this.jobs.forEach(j => j.armed = true);
  }
  R(a, b) { return a + (b - a) * this.rnd(); }
  pick(list) { let r = this.rnd() * list.reduce((a, x) => a + x[1], 0); for (const x of list) if ((r -= x[1]) <= 0) return x[0]; return list[0][0]; }
  emit(type, d) { this.ev.push({ type, t: this.t, ...d }); }

  makeArrivals() {
    const out = []; let n = 0;
    while (n < this.cfg.pelanggan) {
      const size = Math.min(this.cfg.pelanggan - n, this.pick([[1, 50], [2, 35], [3, 15]])); n += size;
      const h = this.pick(HOURS.map((w, i) => [i, w]));
      const t = Math.min(OPEN + (h + this.rnd()) * 3600, CLOSE - 600 * this.rnd() - 300);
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

  /* ---- langkah persiapan ---- */
  makeSetup() {
    const W = this.w, F = this.furn, S = this;
    const at = (sp, sec, pose, tick, face) => [{ go: sp }, { wait: sec, pose, face: face ?? sp[2] ?? 0, tick }];
    const jobs = [
      { k: 'door', n: 'Buka rolling door', q: () => at(SPOT.door, 45, 'lift', p => W.door = p) , start: () => S.emit('door') },
      { k: 'lamp', n: 'Nyalakan lampu', need: ['door'], q: () => [...at([1.5, -.9], 10, 'reach', null, Math.PI / 2), { fn: () => W.lamp = 1 }] },
      { k: 'air', n: 'Rebus air sampai 95°C', need: ['lamp'], q: () => [...at(SPOT.egg, 90, 'work'), { fn: () => W.flame = 1 }] },
      { k: 'gelas', n: 'Tata gelas, bubuk kopi, saringan kain', need: ['lamp'], q: () => at(SPOT.brew, 540, 'work', p => W.gelas = p) },
      { k: 'sapu', n: 'Sapu teras', need: ['door'], q: () => [{ go: [-1, 4.4] }, { wait: 105, pose: 'sweep', face: 1 }, { go: [.8, 3.8] }, { wait: 105, pose: 'sweep', face: 0 }, { go: [-1, 2.6] }, { wait: 105, pose: 'sweep', face: 0 }, { go: [1, 1] }, { wait: 105, pose: 'sweep', face: 0 }, { fn: () => W.sapu = 1 }] },
      { k: 'meja', n: 'Keluarkan 3 meja dan 11 kursi', need: ['sapu'], q: w => { const q = []; F.forEach((f, i) => q.push(...S.trip(w, f.table, 'table', i, false), ...S.trip(w, f.chairs, 'chairs', i, false))); return q; } },
      { k: 'payung', n: 'Pasang dan buka 3 payung', need: ['meja'], q: w => { const q = []; F.forEach((f, i) => q.push(...S.trip(w, f.umb, 'umb', i, false), { wait: 20, pose: 'lift', tick: p => f.umb.open = p })); return q; } },
      ...(S.cfg.tirai ? [{ k: 'tirai', n: 'Turunkan tirai gulung', need: ['payung'], q: () => [{ go: [-.9, 4.5] }, { wait: 40, pose: 'lift', face: 0, tick: p => W.tirai = p * .5 }, { go: [-1.6, 2.6] }, { wait: 40, pose: 'lift', face: -Math.PI / 2, tick: p => W.tirai = .5 + p * .5 }] }] : []),
      { k: 'roti', n: 'Isi etalase roti dan srikaya', need: ['lamp'], q: () => at(SPOT.pickup, 540, 'work', p => W.roti = p) },
      { k: 'kas', n: 'Hitung uang kembalian, pasang QRIS', need: ['lamp'], q: () => at(SPOT.cashier, 300, 'work', p => W.kas = p) },
      { k: 'sign', n: 'Pasang papan menu di depan', need: ['payung'], q: () => [{ go: [1.7, 4.5] }, { wait: 25, pose: 'work', face: 0 }, { fn: () => W.sign = 1 }] }
    ];
    jobs.forEach(j => { j.st = 'todo'; j.armed = false; });
    return jobs;
  }
  makePack() {
    const W = this.w, F = this.furn, S = this;
    const j = [
      { k: 'p1', n: S.cfg.tirai ? 'Gulung tirai, masukkan payung' : 'Tutup dan masukkan payung', q: w => { const q = S.cfg.tirai ? [{ go: [-.9, 4.5] }, { wait: 40, pose: 'lift', face: 0, tick: p => W.tirai = 1 - p }] : []; F.forEach((f, i) => q.push({ go: S.tableSide(i) }, { wait: 15, pose: 'lift', face: S.faceTable(i), tick: p => f.umb.open = 1 - p }, ...S.trip(w, f.umb, 'umb', i, true))); return q; } },
      { k: 'p2', n: 'Cuci alat, matikan kompor', q: () => [{ go: SPOT.egg }, { wait: 20, pose: 'work', face: Math.PI }, { fn: () => { W.flame = 0; } }, { go: SPOT.wash }, { wait: 420, pose: 'work', face: Math.PI }, { fn: () => { W.gelas = .4; W.roti = 0; } }] },
      { k: 'p3', n: 'Masukkan meja dan kursi', need: ['p1'], q: w => { const q = [{ go: [1.6, 4.4] }, { fn: () => W.sign = 0 }]; F.forEach((f, i) => q.push(...S.trip(w, f.chairs, 'chairs', i, true), ...S.trip(w, f.table, 'table', i, true))); return q; } },
      { k: 'p4', n: 'Hitung kas dan cocokkan catatan', need: ['p2'], q: () => [{ go: SPOT.cashier }, { wait: 240, pose: 'work', face: 0 }, { fn: () => W.kas = 0 }] },
      { k: 'p5', n: 'Matikan lampu, tutup rolling door', need: ['p3', 'p4'], q: w => [{ go: [1.5, -.9] }, { wait: 8, pose: 'reach', face: Math.PI / 2 }, { fn: () => { W.lamp = 0; S.emit('door'); S.workers.forEach((o, i) => { if (o !== w) o.q = [{ go: [1.9, 1.6 + i * .5] }]; }); } }, { go: SPOT.door }, { wait: 40, pose: 'lift', face: Math.PI, tick: p => W.door = 1 - p }] }
    ];
    j.forEach(x => { x.st = 'todo'; x.armed = true; }); return j;
  }
  tableSide(i) { const t = TABLES[i]; return t.x < 0 ? [t.x + .85, t.z - .45] : [t.x - .85, t.z - .3]; }
  faceTable(i) { const t = TABLES[i], p = this.tableSide(i); return Math.atan2(t.x - p[0], t.z - p[1]); }
  trip(w, obj, kind, i, back) {
    const s = STORE(i), a = [s.x - .45, s.z], b = this.tableSide(i), sec = { table: 15, chairs: 45, umb: 30 }[kind];
    const grab = { fn: () => { obj.st = 'carry'; obj.by = w; w.carry = kind; } }, drop = { fn: () => { obj.st = back ? 'in' : 'out'; obj.by = null; w.carry = null; } };
    return back ? [{ go: b }, { wait: sec, pose: 'work', face: this.faceTable(i) }, grab, { go: a }, { wait: 5, pose: 'work', face: Math.PI / 2 }, drop]
      : [{ go: a }, { wait: 6, pose: 'work', face: Math.PI / 2 }, grab, { go: b }, drop, { wait: sec, pose: 'work', face: this.faceTable(i) }];
  }
  arm(k) { const j = this.jobs.find(j => j.k === k); if (j && this.canArm(j)) j.armed = true; }
  canArm(j) { return j.st === 'todo' && !j.armed && (j.need || []).every(n => this.jobs.find(x => x.k === n).st === 'done'); }

  /* ---- gerak & antrean langkah tiap orang ---- */
  move(a, dt) {
    while (dt > 1e-6 && a.path.length) {
      const [x, z] = a.path[0], dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), m = a.v * dt;
      if (d > 1e-4) a.h = Math.atan2(dx, dz);
      if (d <= m) { a.x = x; a.z = z; a.path.shift(); dt -= d / a.v; a.dist = (a.dist || 0) + d; }
      else { a.x += dx / d * m; a.z += dz / d * m; a.dist = (a.dist || 0) + m; dt = 0; }
    }
    a.pose = a.path.length ? 'walk' : a.rest || 'stand';
    return dt;
  }
  goTo(a, x, z) { a.path = findPath(a.x, a.z, x, z); }
  run(a, dt) {
    while (a.q.length) {
      const s = a.q[0];
      if (s.go) { if (!s.i) { s.i = 1; a.rest = null; this.goTo(a, s.go[0], s.go[1]); } dt = this.move(a, dt); if (a.path.length) return 0; a.q.shift(); }
      else if (s.wait != null) {
        if (!s.i) { s.i = 1; s.left = s.wait; if (s.face != null) a.h = s.face; }
        a.pose = s.pose || 'stand'; const u = Math.min(dt, s.left); s.left -= u; dt -= u;
        if (s.tick) s.tick(1 - s.left / s.wait);
        if (s.left <= 1e-6) a.q.shift(); else return 0;
      } else { a.q.shift(); s.fn(); }
    }
    return dt;
  }

  step(dt) { while (dt > 0 && this.phase !== 'done') { const d = Math.min(dt, .5); this._step(d); dt -= d; } }
  _step(dt) {
    this.t += dt;
    const W = this.w;
    if (W.flame) W.water = Math.min(95, W.water + dt * 67 / 720); else W.water = Math.max(28, W.water - dt * .01);
    while (this.arrived < this.arrivals.length && this.arrivals[this.arrived].t <= this.t) this.arrive(this.arrivals[this.arrived++]);
    if (this.phase === 'setup' && this.t >= OPEN && this.ready()) { this.phase = 'open'; this.emit('open'); }
    if (this.phase === 'open' && this.t >= CLOSE) { this.phase = 'closing'; this.emit('close'); this.groups.forEach(g => { if (g.until) g.until = Math.min(g.until, this.t + this.R(60, 900)); }); }
    if (this.phase === 'closing' && !this.groups.some(g => g.st !== 'gone' && g.st !== 'out') && this.workers.every(w => !w.q.length) && !this.seats.some(s => s.dirty)) { this.phase = 'pack'; this.jobs = this.makePack(); this.emit('pack'); }
    if (this.phase === 'pack' && this.jobs.every(j => j.st === 'done')) { this.phase = 'done'; this.emit('done'); }
    for (const m of this.motors) this.stepMotor(m, dt);
    this.motors = this.motors.filter(m => m.st !== 'gone');
    for (const g of this.groups) this.stepGroup(g, dt);
    this.groups = this.groups.filter(g => g.st !== 'gone');
    this.people = this.people.filter(p => !p.gone);
    this.stepQueue();
    for (const tk of this.tickets) for (const it of tk.items) if (it.st === 'wait' && this.t >= it.at) it.st = 'due';
    for (const w of this.workers) { if (!w.q.length) this.assign(w); const left = this.run(w, dt); if (!w.q.length && left > 0) this.move(w, 0); }
    const s = this.stats, jm = Math.floor((this.t - OPEN) / 3600);
    if (this.t >= OPEN && jm < 5 && this.t >= (this.tSun || 0)) { this.tSun = this.t + 300; const v = sunVec(sunPos(this.tgl, this.t)); s.panas[jm][0] += SEATS.filter(q => kenaMatahari(q, v, this.furn[0].umb.open > .5, this.w.tirai > .9)).length; s.panas[jm][1]++; }
    s.peakQueue = Math.max(s.peakQueue, this.queue.length);
    s.peakMotor = Math.max(s.peakMotor, this.slots.filter(x => x.m).length);
    s.peakSeat = Math.max(s.peakSeat, this.seats.filter(x => x.g).length);
  }
  ready() { return this.jobs.every(j => j.st === 'done') && this.w.water >= 90; }

  /* ---- pembagian kerja ---- */
  assign(w) {
    if (this.phase === 'setup' || this.phase === 'pack') {
      const j = this.jobs.find(j => j.armed && j.st === 'todo' && (j.need || []).every(n => this.jobs.find(x => x.k === n).st === 'done'));
      if (j) { j.st = 'run'; j.w = w; if (j.start) j.start(); w.q = [...j.q(w), { fn: () => { j.st = 'done'; this.emit('job', { k: j.k, n: j.n }); } }]; return; }
      if (this.phase === 'setup' && this.w.door >= 1) this.idle(w); return;
    }
    if (this.play && w.i === 0) return this.idle(w);
    const front = () => !this.play && this.takeOrder(w), fin = () => this.finishItem(w), beg = () => this.startItems(w), srv = () => this.serve(w), cln = () => this.clean(w), wsh = () => this.wash(w);
    const order = w.i === 0 ? [front, srv, fin, beg, cln, wsh] : [fin, beg, srv, w.i > 1 || !this.workers[0].serving ? front : () => false, cln, wsh];
    for (const f of order) if (f()) return;
    this.idle(w);
  }
  idle(w) {
    const h = w.i === 0 ? [.1, -1.72, 0] : w.i === 1 ? [-.75, -2.1, 0] : [.9, -2.0, 0];
    if (Math.hypot(w.x - h[0], w.z - h[1]) > .15) w.q = [{ go: h }, { wait: 1, face: h[2], pose: 'stand' }]; else w.h = h[2];
  }
  takeOrder(w) {
    const g = this.queue[0]; if (!g || !g.ready || g.by) return false;
    g.by = w; w.serving = g;
    w.q = [{ go: SPOT.cashier }, { fn: () => { g.stage = 'order'; this.emit('order', { g }); } }, { wait: this.R(18, 28) + g.order.length * 4, pose: 'work', face: 0 },
      { fn: () => { g.stage = 'pay'; } }, { wait: g.qris ? this.R(12, 20) : this.R(16, 28), pose: 'work', face: 0 }, { fn: () => { this.pay(g); w.serving = null; } }];
    return true;
  }
  load(st) { let n = 0; for (const t of this.tickets) for (const i of t.items) if (MENU[i.k].st === st && ['start', 'wait', 'due', 'end'].includes(i.st)) n++; return n; }
  mine(tk, it) { return this.play && MENU[it.k].st === 'brew' && this.t - tk.t < 240; }
  startItems(w) {
    for (const tk of this.tickets) for (const it of tk.items) {
      if (it.st !== 'new' || this.mine(tk, it)) continue;
      const st = MENU[it.k].st, room = CAP[st] - this.load(st); if (room <= 0) continue;
      const batch = [];
      for (const b of this.tickets) for (const x of b.items) if (batch.length < Math.min(room, 3) && x.st === 'new' && MENU[x.k].st === st && !this.mine(b, x)) batch.push(x);
      batch.forEach(x => x.st = 'start');
      w.q = [{ go: SPOT[st] }, { wait: MENU[it.k].a1 + (batch.length - 1) * 10, pose: 'work', face: Math.PI }, { fn: () => batch.forEach(x => { x.st = 'wait'; x.t0 = this.t; x.at = this.t + MENU[x.k].p; }) }];
      return true;
    }
    return false;
  }
  finishItem(w) {
    let best = null;
    for (const tk of this.tickets) for (const it of tk.items) if (it.st === 'due' && !it.player && (!best || it.at < best.at)) best = it;
    if (!best) return false; best.st = 'end';
    w.q = [{ go: SPOT[MENU[best.k].st] }, { wait: MENU[best.k].a2, pose: best.k === 'teh' ? 'pull' : 'work', face: Math.PI }, { fn: () => best.st = 'done' }];
    return true;
  }
  serve(w) {
    const tk = this.tickets.find(t => !t.by && t.items.every(i => i.st === 'done')); if (!tk) return false;
    tk.by = w; const g = tk.g;
    if (g.dine) {
      const s = g.seats[0], b = this.tableSide(s.t);
      w.q = [{ go: SPOT.pickup }, { wait: 8, pose: 'work', face: 0 }, { fn: () => { w.carry = 'tray'; w.tray = tk.items.map(i => i.k); tk.out = true; } }, { go: b }, { wait: 10, pose: 'work', face: this.faceTable(s.t) }, { fn: () => { w.carry = null; this.served(g, tk); } }];
    } else w.q = [{ go: SPOT.pickup }, { wait: 14 + tk.items.length * 3, pose: 'work', face: 0 }, { fn: () => this.served(g, tk) }];
    return true;
  }
  clean(w) {
    const s = this.seats.find(s => s.dirty && !s.by); if (!s) return false;
    const all = this.seats.filter(x => x.t === s.t && x.dirty && !x.by); all.forEach(x => x.by = w);
    w.q = [{ go: this.tableSide(s.t) }, { wait: 14 + all.length * 7, pose: 'wipe', face: this.faceTable(s.t) }, { fn: () => { all.forEach(x => { this.gelas += x.items.length; x.items = []; x.dirty = false; x.by = null; }); w.carry = 'tray'; w.tray = []; } }, { go: [1.15, -2.2] }, { fn: () => w.carry = null }];
    return true;
  }
  wash(w) {
    if (this.gelas < 5) return false; const n = Math.min(this.gelas, 10); this.gelas -= n;
    w.q = [{ go: SPOT.wash }, { wait: n * 12, pose: 'work', face: Math.PI }]; return true;
  }

  /* ---- pelanggan ---- */
  lose(a, why, size) { this.stats.lost[why] = (this.stats.lost[why] || 0) + size; this.stats.lostN += size; this.emit('lost', { why, size }); }
  arrive(a) {
    if (this.phase !== 'open') return this.lose(a, 'Kedai belum buka', a.size);
    const g = { id: this.id++, size: a.size, dine: a.dine, qris: a.qris, patience: a.patience, dwell: a.dwell, order: a.people.flat(), by: null, tArr: this.t, seats: null, motors: [], quality: 0 };
    g.each = a.people;
    if (a.motor) {
      const need = Math.ceil(a.size / 2), free = this.slots.filter(s => !s.m && (s.own || this.cfg.spill));
      if (free.length < need) return this.lose(a, 'Parkir motor penuh', a.size);
      for (let i = 0; i < need; i++) { const m = { id: this.id++, slot: free[i], st: 'in', s: 0, path: motorPath(free[i]), look: a.look + i * 7, riders: [], g }; free[i].m = m; Object.assign(m, along(m.path, 0)); g.motors.push(m); this.motors.push(m); m.s = -i * 5; }
    }
    const side = a.look % 2 ? 1 : -1;
    g.people = a.people.map((o, i) => ({ id: 'p' + this.id++, i, g, x: side * 15 + i * .7, z: 7.9 + (i % 2) * .4, h: 0, path: [], q: [], pose: 'stand', v: this.R(1.1, 1.35), look: a.look + i * 13 }));
    g.side = side;
    g.people.forEach((p, i) => { if (g.motors.length) { p.m = g.motors[i >> 1]; p.m.riders.push(p); p.ride = true; } this.people.push(p); });
    this.groups.push(g);
    if (g.motors.length) g.st = 'in'; else { g.st = 'walk'; g.people.forEach(p => p.q = [{ go: [1.5 + (p.i % 2) * .3, 6.9 + p.i * .4] }]); }
  }
  stepMotor(m, dt) {
    if (m.st === 'in') {
      const rem = m.path.len - m.s, v = Math.min(8, .5 + rem * .7); m.s += v * dt;
      if (m.s >= m.path.len - .02) { m.s = m.path.len; m.st = 'park'; }
      Object.assign(m, along(m.path, Math.max(0, m.s))); if (m.st === 'park') m.h = Math.PI;
    } else if (m.st === 'out') {
      const p = m.path, d = p.mundur; m.s += (m.s < d ? 1.1 : Math.min(8, 1.5 + (m.s - d) * .5)) * dt; const a = along(p, Math.max(0, m.s));
      m.x = a.x; m.z = a.z; m.h = a.h + (m.s < d ? Math.PI : 0); if (m.s >= d && m.slot.m === m) m.slot.m = null; if (m.s >= p.len) m.st = 'gone';
    }
  }
  allocSeats(n) {
    const T = TABLES.map((_, i) => this.seats.filter(s => s.t === i)), free = T.map(l => l.filter(s => !s.g && !s.dirty));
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
    g.st = 'queue'; g.tJoin = this.t; g.qi = -1; this.queue.push(g);
    g.people.forEach((p, i) => { if (!i) return; if (g.dine) this.sit(p, g.seats[i]); else p.q = [{ go: WAIT[(g.id + i) % WAIT.length] }]; });
  }
  sit(p, s) { p.q = [{ go: [s.ax, s.az] }, { fn: () => { p.x = s.x; p.z = s.z; p.h = s.h; p.seat = s; p.rest = 'sit'; p.pose = 'sit'; } }]; }
  stepQueue() {
    for (let i = this.queue.length - 1; i >= 0; i--) { const g = this.queue[i]; if (!g.by && !g.stage && this.t - g.tJoin > g.patience) { this.queue.splice(i, 1); this.leave(g, 'Terlalu lama menunggu'); } }
    this.queue.forEach((g, i) => {
      const p = g.people[0], q = QUEUE[Math.min(i, QUEUE.length - 1)];
      if (g.qi !== i) { g.qi = i; p.q = [{ go: q }]; }
      if (!p.q.length && !p.path.length) {
        const n = i ? QUEUE[Math.min(i, QUEUE.length - 1) - 1] : [.1, -1.7]; p.h = Math.atan2(n[0] - p.x, n[1] - p.z);
        if (!i && !g.ready) { g.ready = true; g.tReady = this.t; if (this.play) { g.stage = 'order'; this.emit('order', { g }); } }
      }
      if (this.play && !i && g.ready && this.t - g.tJoin > g.patience + 240) { this.queue.splice(i, 1); g.stage = null; this.leave(g, 'Terlalu lama menunggu'); }
    });
  }
  total(g) { return g.order.reduce((a, k) => a + this.cfg.price[k], 0); }
  cashFor(total, r = this.rnd()) {
    const c = [...new Set([total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 20000) * 20000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000])];
    return c[Math.min(c.length - 1, Math.floor(r * c.length))];
  }
  pay(g) {
    const total = this.total(g), s = this.stats, i = this.queue.indexOf(g); if (i >= 0) this.queue.splice(i, 1);
    g.stage = null; g.tPaid = this.t; g.cash = g.cash || this.cashFor(total);
    const tk = { id: this.id++, no: ++s.trx, g, t: this.t, items: g.order.map(k => ({ k, st: 'new' })), by: null };
    this.tickets.push(tk);
    s.rev += total; s.cust += g.size; s[g.qris ? 'qris' : 'tunai'] += total; s[g.dine ? 'dine' : 'away'] += g.size;
    s.hour[Math.max(0, Math.min(4, Math.floor((this.t - OPEN) / 3600)))] += total;
    g.order.forEach(k => { s.hpp += this.cfg.hpp[k]; s.items[k] = (s.items[k] || 0) + 1; });
    this.tx.push({ no: s.trx, t: this.t, order: g.order.slice(), total, qris: g.qris, cash: g.cash, dine: g.dine });
    this.emit('paid', { g, total });
    g.st = 'wait';
    const p = g.people[0]; if (g.dine) this.sit(p, g.seats[0]); else p.q = [{ go: WAIT[g.id % WAIT.length] }, { wait: 1, face: Math.PI * 1.25 }];
  }
  served(g, tk) {
    this.tickets.splice(this.tickets.indexOf(tk), 1);
    const w = this.t - g.tJoin; this.stats.waits.push(w);
    const r = Math.max(1, Math.min(5, 5 - Math.max(0, w - 420) / 240 - (g.quality || 0))); this.stats.rate.push(r); g.rate = r;
    this.emit('served', { g, wait: w, rate: r });
    if (g.dine) { g.st = 'eat'; g.tEat = this.t; g.until = this.t + (this.phase === 'closing' ? Math.min(g.dwell, 900) : g.dwell); g.each.forEach((o, i) => g.seats[i].items = o.map(k => ({ k, left: 1 }))); }
    else { g.bag = true; this.leave(g); }
  }
  leave(g, why) {
    if (why) this.lose(g, why, g.size);
    if (g.seats) g.seats.forEach(s => { s.g = null; if (s.items.length) { s.dirty = true; s.items.forEach(i => i.left = 0); } });
    g.st = 'leave'; g.lost = !!why;
    g.people.forEach((p, i) => {
      p.rest = null; if (p.seat) { p.x = p.seat.ax; p.z = p.seat.az; p.seat = null; }
      p.path = []; p.q = p.m ? [{ go: [p.m.slot.x + (p.i % 2 ? .25 : -.1), 7.6] }] : [{ go: [g.side * -14.5, 7.9 + i * .3] }];
    });
  }
  stepGroup(g, dt) {
    if (g.st === 'in') { if (g.motors.every(m => m.st === 'park')) { g.people.forEach(p => { p.ride = false; p.x = p.m.slot.x + (p.i % 2 ? .25 : -.1); p.z = 7.55 + (p.i % 2) * .2; p.q = [{ wait: 6 + p.i * 2, face: Math.PI, pose: 'work' }, { go: [1.5, 6.6 + p.i * .5] }]; }); g.st = 'walk'; } return; }
    for (const p of g.people) if (!p.ride) { this.run(p, dt); if (!p.q.length && p.rest) p.pose = p.rest; }
    if (g.st === 'walk' && g.people.every(p => !p.q.length)) this.decide(g);
    else if (g.st === 'eat') {
      const k = (this.t - g.tEat) / (g.until - g.tEat); g.seats.forEach(s => s.items.forEach(i => i.left = Math.max(0, 1 - k * 1.1)));
      if (this.t >= g.until) this.leave(g);
    } else if (g.st === 'leave' && g.people.every(p => !p.q.length)) {
      if (g.motors.length) { g.people.forEach(p => p.ride = true); g.motors.forEach((m, i) => { m.st = 'out'; m.s = -i * 2.5; m.path = motorPath(m.slot, true); }); g.st = 'out'; }
      else { g.people.forEach(p => p.gone = true); g.st = 'gone'; }
    } else if (g.st === 'out' && g.motors.every(m => m.st === 'gone')) { g.people.forEach(p => p.gone = true); g.st = 'gone'; }
  }

  /* ---- aksi pemain ---- */
  playerPaid(errors) { const g = this.queue[0]; if (!g || !g.ready) return; g.quality += errors * .4; this.pay(g); }
  playerStation(st, pose = 'work', sec = 12) { const w = this.workers[0]; w.q = [{ go: SPOT[st] }, { wait: sec, pose, face: SPOT[st][2] }]; }
  playerStart(items) { items.forEach(x => { x.st = 'wait'; x.player = true; x.t0 = this.t; x.at = this.t + 120; }); this.playerStation('brew'); }
  playerFinish(tk, items, errors) {
    const w = this.t - items[0].t0, bad = w < 120 ? .8 : w > 180 ? Math.min(1.6, .5 + (w - 180) / 240) : 0;
    tk.g.quality += bad + errors * .3; items.forEach(x => x.st = 'done'); this.playerStation('brew', items[0].k === 'teh' ? 'pull' : 'work', 10); return w < 120 ? 'encer' : w > 180 ? 'pahit' : 'pas';
  }

  report() {
    const c = this.cfg, s = this.stats, hari = Math.max(1, c.hari);
    const sewa = c.sewa / 12 / hari, gaji = c.gaji * c.staf / hari, tetap = sewa + gaji + c.util, kotor = s.rev - s.hpp;
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const perOrang = s.cust ? kotor / s.cust : 0;
    return { ...s, sewa, gaji, util: c.util, tetap, kotor, bersih: kotor - tetap, panasJam: s.panas.map(p => p[1] ? p[0] / p[1] : 0), wait: avg(s.waits), waitMax: Math.max(0, ...s.waits), rating: avg(s.rate), perOrang, bep: perOrang > 0 ? Math.ceil(tetap / perOrang) : null };
  }
}

root.KT = Object.assign(root.KT || {}, { MENU, DRINKS, DEFAULTS, TABLES, SEATS, LOK, KIOS, MILIK, TIRAI, sunPos, sunVec, tanggal, kenaMatahari, along, lintasan, SLOTS, SLOT_X, SPOT, STORE, Sim, findPath, T0, OPEN, CLOSE });
if (typeof module !== 'undefined') module.exports = root.KT;
})(typeof window !== 'undefined' ? window : globalThis);
