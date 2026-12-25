// Jalankan: node test/sim.test.js            (semua, sekitar setengah menit)
//       atau: node test/sim.test.js 20 50    (hanya jumlah pembeli itu; bisa dijalankan bersamaan)
const assert = require('assert'), K = require('../js/sim.js');
const jam = t => `${String(t / 3600 | 0).padStart(2, '0')}.${String((t % 3600) / 60 | 0).padStart(2, '0')}`;

function hari(cfg, opt, main) {
  const s = new K.Sim(cfg, opt), N = s.cfg.pelanggan, L = s.L, lalu = new Map(); let open = 0, n = 0;
  while (s.phase !== 'done') {
    s.step(.5); if (!open && s.phase === 'open') open = s.t; if (main) main(s);
    assert(++n < 80000, `macet: ${JSON.stringify(cfg)} ${JSON.stringify(opt)} fase=${s.phase} ${s.jobs.map(j => j.k + ':' + j.st).join()}`);
    for (const p of [...s.people, ...s.workers]) {
      assert(isFinite(p.x + p.z), 'posisi NaN'); const a = lalu.get(p); lalu.set(p, [p.x, p.z]); if (!a) continue;
      const potong = (i, garis) => { const d = [p.x, p.z], j = 1 - i; return (a[i] - garis) * (d[i] - garis) < 0 ? a[j] + (d[j] - a[j]) * (garis - a[i]) / (d[i] - a[i]) : null; };
      const pintu = potong(1, 0); assert(pintu == null || Math.abs(pintu) < 1.8, `menembus dinding depan ${jam(s.t)} x=${pintu}`);
      if (p.pose === 'walk' && !p.pelan && Math.abs(p.x) < 2.9 && p.z < 5) assert(L.bebas(p.x, p.z, s.phase === 'open' || s.phase === 'closing' ? null : o => !o.teras && o.id !== 'tirai') > .05, `berjalan menembus perabot ${jam(s.t)} ${p.id} ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
      if (s.cfg.tirai && s.phase === 'open') { const Q = K.TIRAI, x = potong(1, Q.z), z = potong(0, Q.x); assert(x == null || x <= Q.x0 || x >= Q.x1, `menembus tirai depan ${jam(s.t)} x=${x}`); assert(z == null || z <= Q.z0 || z >= Q.z, `menembus tirai samping ${jam(s.t)} z=${z}`); }
    }
    s.seats.forEach(x => { assert(!x.g || s.groups.includes(x.g), 'kursi hantu'); assert(x.g || x.geser === 0, 'kursi tertinggal di luar meja'); });
    const rak = s.tickets.filter(t => !t.out).flatMap(t => t.items).filter(i => i.tempat != null).map(i => i.tempat); assert.equal(new Set(rak).size, rak.length, 'dua hidangan di satu tempat');
    const duduk = s.people.filter(p => p.seat).map(p => p.seat.i); assert.equal(new Set(duduk).size, duduk.length, 'dua orang di satu kursi');
  }
  const r = s.report();
  assert.equal(r.cust + r.lostN, N, 'semua pelanggan tercatat');
  assert.equal(s.tx.reduce((a, x) => a + x.total, 0), r.rev, 'omzet = jumlah struk');
  assert.equal(r.tunai + r.qris, r.rev); assert.equal(r.hour.reduce((a, b) => a + b), r.rev);
  assert.equal(Object.entries(r.items).reduce((a, [k, c]) => a + c * s.cfg.price[k], 0), r.rev);
  assert(r.peakSeat <= L.kursi.length && r.peakMotor <= 12); assert(r.panasJam.every(x => x >= 0 && x <= L.kursi.length)); assert(open < 6.05 * 3600, 'buka terlambat ' + jam(open));
  assert(s.tx.every(x => x.cash >= x.total)); assert.equal(s.slots.filter(x => x.m).length, 0); assert.equal(s.tickets.length, 0);
  assert([...s.barang.meja, ...s.barang.kursi, ...s.barang.payung, s.barang.papan].every(b => b.st === 'in' && !b.by), 'perabot belum masuk semua');
  return { s, r, open };
}

/* tata letak: semua titik kerja dan kursi bisa dicapai, lorong utama cukup lebar */
for (const tirai of [0, 1]) {
  const L = new K.Tata(null, { tirai }); assert.deepEqual(L.periksa(), []); assert.equal(L.kursi.length, 15); assert.equal(L.kursi.filter(k => k.dalam).length, 4);
  for (const j of L.jalurUtama()) { console.log(`${j.n}: ${Math.round(j.l * 100)} cm`); assert(j.l >= K.LEBAR, `${j.n} hanya ${j.l}`); }
}
{ // perabot yang ditumpuk atau menutup jalan harus ketahuan
  const geser = (id, o) => new K.Tata(K.SUSUNAN.map(f => f.id === id ? { ...f, ...o } : f)).periksa();
  assert(geser('d1', { x: .1 }).some(p => /bertumpuk/.test(p.n))); assert(geser('t1', { x: -2.4 }).length); assert(geser('kulkas', { x: 1.9, z: -4.9 }).some(p => /keluar/.test(p.n)));
  assert(new K.Tata(K.SUSUNAN.map(f => f.id === 'layan' ? { ...f, r: 0, x: -.3, z: -.5 } : f.id === 'kulkas' ? { ...f, x: 1.35, z: -.4 } : f)).periksa().length, 'jalan tertutup tidak ketahuan');
}

const pilih = process.argv.slice(2).map(Number);
for (const N of pilih.length ? pilih : [20, 50, 120]) for (let seed = 1; seed <= 12; seed++) {
  const { s, r, open } = hari({ pelanggan: N, tirai: seed % 2 }, { seed });
  if (seed < 4) console.log(`N=${N} buka ${jam(open)} tutup ${jam(s.t)} omzet ${r.rev} bersih ${Math.round(r.bersih)} dilayani ${r.cust} batal ${JSON.stringify(r.lost)} tunggu ${Math.round(r.wait)}s maks ${Math.round(r.waitMax)}s puas ${r.rating.toFixed(1)} motor ${r.peakMotor} kursi ${r.peakSeat} antre ${r.peakQueue} bep ${r.bep} jalan staf ${Math.round(r.jalan)} m`);
}
console.log('Semua uji lulus');
