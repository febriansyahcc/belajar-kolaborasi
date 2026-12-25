// Mode jadi penjual dimainkan bot: berjalan dengan tabrakan, melayani, menyeduh, mengantar, sampai kedai tutup.
// Jalankan: node test/penjual.test.js [jumlah pembeli] [jumlah hari]
const assert = require('assert'), K = require('../js/sim.js');
const jam = t => `${String(t / 3600 | 0).padStart(2, '0')}.${String((t % 3600) / 60 | 0).padStart(2, '0')}`;
const URUT = ['angkat', 'kasir', 'saji', 'buang', 'ambil', 'selesai', 'mulai', 'job', 'meja', 'cuci'];

function main(N, seed, { karyawan = 1, malas = 0 } = {}) {
  const s = new K.Sim({ pelanggan: N, staf: karyawan, tirai: seed % 2 }, { seed, play: true }), w = s.workers[0], dt = .1; let rute = null, sasaran = null, macet = 0, n = 0, sejak = 0; const jumlah = {}, hasil = {};
  while (s.phase !== 'done') {
    assert(++n < 400000, `tidak selesai: fase ${s.phase} ${jam(s.t)} ${s.jobs.map(j => j.k + ':' + j.st).join()} q=${w.q[0] && [w.q[0].go, w.q[0].wait, w.q[0].pose, w.pose]}`);
    let vx = 0, vz = 0, ke = w.tuju, ambang = .7;
    if (!w.q.length && !malas) { // pilih pekerjaan paling mendesak
      const A = s.aksi().filter(a => !a.id.startsWith('angkat') || s.t - a.d.t0 > 118).sort((a, b) => URUT.indexOf(a.id.split(':')[0]) - URUT.indexOf(b.id.split(':')[0])), a = A[0];
      if (a) { ke = [a.x, a.z]; if (Math.hypot(w.x - a.x, w.z - a.z) < 1.1 && !(a.id.startsWith('angkat') && s.t - a.d.t0 < 122)) { const j = a.id.split(':')[0]; jumlah[j] = (jumlah[j] || 0) + 1; w.otomatis = 1; if (j === 'angkat') s.playerFinish(a.d.tk, a.d.l); else assert(s.lakukan(a.id), 'tidak bisa: ' + a.id); ke = null; rute = null; sejak = s.t; } }
    } else if (w.serving && w.pose === 'kasir' && !w.path.length && s.t - sejak > 14) { s.playerOrder(); assert.equal(w.serving.stage, 'pay'); sejak = s.t; }
    else if (w.serving && w.pose === 'terima' && w.serving.uBayar === .5 && s.t - sejak > 12) { s.playerPaid(0); s.playerPaid(0); }
    else if (w.racik && w.pose === 'stand' && !w.path.length && !w.tuju && s.t - sejak > 8) s.playerStart(w.racik, 0);
    if (ke) { // ikuti jalur, seperti orang yang menekan tuas ke arah tujuan
      const kunci = ke.join(); if (kunci !== sasaran || !rute || !rute.length) { sasaran = kunci; rute = s.L.jalur(w.x, w.z, ke[0], ke[1], s.phase === 'setup' || s.phase === 'pack' ? 1 : 0); }
      while (rute.length > 1 && Math.hypot(rute[0][0] - w.x, rute[0][1] - w.z) < .12) rute.shift(); const q = rute[0], d = Math.hypot(q[0] - w.x, q[1] - w.z) || 1, v = 1.5; vx = (q[0] - w.x) / d * Math.min(v, d / dt); vz = (q[1] - w.z) / d * Math.min(v, d / dt);
      const g = s.langkahPemain(vx, vz, dt); macet = g < .02 ? macet + dt : 0; if (macet > 3) { rute = null; const a = n * 2.4; s.langkahPemain(Math.cos(a) * 1.5, Math.sin(a) * 1.5, .25); } assert(macet < 60, `macet 60 detik di ${w.x.toFixed(2)},${w.z.toFixed(2)} menuju ${ke} ${jam(s.t)} ${s.phase} ${w.carry}`);
      assert(s.L.bebas(w.x, w.z, o => !o.teras && o.id !== 'tirai' && o.id !== 'parkir') > .14, `pemain masuk perabot ${jam(s.t)} ${w.x.toFixed(2)},${w.z.toFixed(2)}`);
    }
    w.jalan = !!ke; s.step(dt); for (const e of s.ev.splice(0)) if (e.type === 'seduh') hasil[e.hasil] = (hasil[e.hasil] || 0) + 1;
  }
  const r = s.report(); assert.equal(r.cust + r.lostN, N); assert.equal(s.tx.reduce((a, x) => a + x.total, 0), r.rev); assert.equal(s.tickets.length, 0); assert.equal(s.gelas < 20, true);
  return { s, r, jumlah, hasil };
}
const N = +process.argv[2] || 50, H = +process.argv[3] || 6;
for (let seed = 1; seed <= H; seed++) { const { s, r, jumlah, hasil } = main(N, seed); console.log(`N=${N} hari ${seed}: tutup ${jam(s.t)} dilayani ${r.cust} batal ${JSON.stringify(r.lost)} puas ${r.rating.toFixed(1)} tunggu ${Math.round(r.wait)}s jalan pemain ${Math.round(s.workers[0].dist)} m | ${Object.entries(jumlah).map(([k, v]) => k + ' ' + v).join(', ')} | seduhan ${JSON.stringify(hasil)}`); assert((hasil.pas || 0) > (hasil.encer || 0) + (hasil.pahit || 0), 'seduhan bot seharusnya kebanyakan pas'); }
{ const { r } = main(N, 3, { malas: 1 }); console.log(`Pemain diam: dilayani ${r.cust}, batal ${JSON.stringify(r.lost)}`); assert(r.cust > 0, 'karyawan seharusnya tetap melayani'); }
{ // berpindah tempat saat melayani: pembeli kembali menunggu, lalu bisa dilayani lagi
  const s = new K.Sim({ pelanggan: 30 }, { seed: 2, play: true, auto: false }), w = s.workers[0]; s.auto = true; while (!(s.phase === 'open' && s.queue[0]?.ready && !s.queue[0].by && !w.serving)) s.step(.2); s.auto = false; w.q = []; w.path = []; w.carry = null; w.x = s.S.cashier[0]; w.z = s.S.cashier[1]; const g = s.queue[0]; assert(s.lakukan('kasir')); s.step(1); assert.equal(g.stage, 'order'); s.lepas(); assert.equal(g.stage, null); assert.equal(w.serving, null); s.step(.2); assert(s.lakukan('kasir')); s.step(1); s.playerOrder(); s.step(9); s.playerPaid(1); s.step(8); assert(!s.queue.includes(g)); assert.equal(s.tickets.at(-1).g, g); }
console.log('Mode penjual lulus');
