// Jalankan: node test/sim.test.js
const assert = require('assert'), K = require('../js/sim.js');
const jam = t => `${String(t / 3600 | 0).padStart(2, '0')}.${String((t % 3600) / 60 | 0).padStart(2, '0')}`;
for (const N of [20, 50, 120]) for (let seed = 1; seed <= 12; seed++) {
  const s = new K.Sim({ pelanggan: N }, { seed }); let open = 0, n = 0;
  while (s.phase !== 'done') {
    s.step(.5); if (!open && s.phase === 'open') open = s.t;
    assert(++n < 80000, `macet: N=${N} seed=${seed} fase=${s.phase}`);
    for (const p of [...s.people, ...s.workers]) assert(isFinite(p.x + p.z), 'posisi NaN');
    const used = s.seats.filter(x => x.g); used.forEach(x => assert(s.groups.includes(x.g), 'kursi hantu'));
  }
  const r = s.report();
  assert.equal(r.cust + r.lostN, N, 'semua pelanggan tercatat');
  assert.equal(s.tx.reduce((a, x) => a + x.total, 0), r.rev, 'omzet = jumlah struk');
  assert.equal(r.tunai + r.qris, r.rev); assert.equal(r.hour.reduce((a, b) => a + b), r.rev);
  assert.equal(Object.entries(r.items).reduce((a, [k, c]) => a + c * s.cfg.price[k], 0), r.rev);
  assert(r.peakSeat <= 11 && r.peakMotor <= 12); assert(open < 6.05 * 3600, 'buka terlambat ' + jam(open));
  assert(s.tx.every(x => x.cash >= x.total)); assert.equal(s.slots.filter(x => x.m).length, 0); assert.equal(s.tickets.length, 0);
  if (seed < 4) console.log(`N=${N} buka ${jam(open)} tutup ${jam(s.t)} omzet ${r.rev} bersih ${Math.round(r.bersih)} dilayani ${r.cust} batal ${JSON.stringify(r.lost)} tunggu ${Math.round(r.wait)}s maks ${Math.round(r.waitMax)}s puas ${r.rating.toFixed(1)} motor ${r.peakMotor} kursi ${r.peakSeat} antre ${r.peakQueue} bep ${r.bep}`);
}
console.log('Semua uji lulus');
