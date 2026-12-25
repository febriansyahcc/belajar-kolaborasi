/* Antarmuka: kasir, dapur, laporan, pengaturan. */
{
const KT = window.KT, M = KT.MENU, $ = id => document.getElementById(id), rp = KT.rupiah, KEY = 'kopitiam-cfg-1';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jam = t => String(t / 3600 | 0).padStart(2, '0') + '.' + String((t % 3600) / 60 | 0).padStart(2, '0');
const lama = s => s < 60 ? Math.round(s) + ' detik' : (s / 60).toFixed(1).replace('.', ',') + ' menit';
const count = l => Object.entries(l.reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {}));
const kecil = k => k === 'o' ? 'kopi O' : M[k].s.toLowerCase();
const daftar = l => count(l).map(([k, n]) => `${n} ${kecil(k)}`).join(', ');

const cfg = structuredClone(KT.DEFAULTS);
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { for (const k in cfg) if (typeof s[k] === typeof cfg[k] && k !== 'price' && k !== 'hpp') cfg[k] = s[k]; for (const g of ['price', 'hpp']) for (const k in cfg[g]) if (s[g]?.[k] >= 0) cfg[g][k] = +s[g][k]; } } catch (e) {}

const CAMS = [['depan', 'Depan'], ['teras', 'Teras'], ['meja', 'Meja'], ['penjual', 'Mata penjual'], ['dapur', 'Bar seduh'], ['atas', 'Dari atas'], ['deret', '10 kios'], ['lokasi', 'Peta lokasi']];
const STEPS = {
  o: ['2 sdm bubuk robusta ke saringan', 'Tuang 200 ml air 90–95°C'], susu: ['2 sdm kental manis ke cangkir', '2 sdm bubuk robusta ke saringan', 'Tuang 200 ml air 90–95°C'],
  es: ['Kental manis dan es ke gelas', '2 sdm bubuk robusta ke saringan', 'Tuang 200 ml air 90–95°C'], teh: ['2 sdm kental manis ke gelas', 'Daun teh ke saringan', 'Tuang 200 ml air 90–95°C']
};
let G = null, mode = null, sig = '', pos = null, brew = null, muted = false, ac = null, note = '';

/* ---- suara kecil ---- */
const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} };
function tone(f, d, v = .05, t = 0) { if (muted || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); }
function rumble() { if (muted || !ac) return; const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (.5 + .5 * Math.sin(i / ac.sampleRate * 2 * Math.PI * 17)) * (1 - i / n); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 900; g.gain.value = .07; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start(); }

/* ---- bingkai per frame ---- */
let acc = 0; const pops = []; let bub = null;
function frame(dt) {
  const s = G.sim; acc += dt;
  for (const p of pops) { p.a += dt; const q = G.project(p.p[0], p.p[1] + p.a * .5, p.p[2]); p.el.style.transform = q ? `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)` : 'translate(-999px,0)'; if (p.a > 1.8) { p.el.remove(); p.dead = 1; } }
  for (let i = pops.length; i--;) if (pops[i].dead) pops.splice(i, 1);
  const h = s.queue[0], show = h && h.stage && mode, id = show ? h.id + h.stage : '';
  if (!show) { if (bub) { bub.remove(); bub = null; } }
  else { if (!bub) { bub = document.createElement('div'); bub.className = 'bub'; $('fx').append(bub); } if (bub.dataset.id !== id) { bub.dataset.id = id; bub.textContent = h.stage === 'order' ? daftar(h.order) + (h.dine ? '' : ', dibungkus') : h.qris ? 'Pakai QRIS ya' : 'Bayar tunai'; }
    const p = G.headOf(h.people[0].id), q = p && G.project(...p); bub.classList.toggle('tepi', !!q && q[1] - bub.offsetHeight < 94); bub.style.transform = q ? `translate(${Math.max(8, Math.min($('stage').clientWidth - bub.offsetWidth - 8, q[0] - bub.offsetWidth / 2 + (q[1] - bub.offsetHeight < 94 ? 150 : 0)))}px,${Math.max(86, q[1] - bub.offsetHeight - 8)}px)` : 'translate(-999px,0)'; }
  if (acc > .15) { acc = 0; hud(); panel(); }
}
const PH = { setup: 'Persiapan', open: 'Buka', closing: 'Menunggu tamu terakhir', pack: 'Beres-beres', done: 'Tutup' };
function hud() { const s = G.sim; $('clock').textContent = jam(s.t); $('phase').textContent = s.phase === 'setup' && s.jobs.every(j => j.st === 'done') ? (s.w.water < 90 ? 'Menunggu air panas' : 'Siap, buka 06.00') : PH[s.phase]; $('sRev').textContent = rp(s.stats.rev); $('sCust').textContent = s.stats.cust; $('sQ').textContent = s.queue.length; $('sSeat').textContent = s.seats.filter(x => x.g).length + '/11'; $('sMot').textContent = s.slots.filter(x => x.m).length; }

function events(ev) {
  for (const e of ev) {
    if (!mode) continue;
    if (e.type === 'paid') { const p = G.headOf(e.g.people[0].id); if (p && $('fx').childElementCount < 6) { const el = document.createElement('div'); el.className = 'pop'; el.textContent = '+' + rp(e.total); $('fx').append(el); pops.push({ el, p, a: 0 }); } if (G.speed <= 20) { tone(1320, .18); tone(1760, .3, .05, .09); } }
    if (e.type === 'door') rumble();
    if (e.type === 'open') { note = ''; if (mode === 'auto' && G.speed > 6) setSpeed(6); if (mode === 'play') setSpeed(Math.min(6, G.speed)); G.setView(mode === 'play' ? 'penjual' : 'depan'); cams(); dock(); }
    if (e.type === 'pack') { setSpeed(20); G.setView('depan'); cams(); dock(); }
    if (e.type === 'done') { G.setView('depan'); cams(); report(); dock(); }
  }
}

/* ---- panel samping ---- */
let held = false; // jangan gambar ulang selagi tombol ditekan, supaya klik tidak hilang
$('side').addEventListener('pointerdown', () => held = true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => held = false, 60));
function panel(force) {
  if (!mode || (held && !force)) return; const s = G.sim; let k;
  if (s.phase === 'setup' || s.phase === 'pack') k = s.phase + s.jobs.map(j => j.st[0] + (j.armed ? 1 : 0) + (s.canArm(j) ? 1 : 0)).join() + note;
  else if (s.phase === 'done') k = 'done';
  else { const h = s.queue[0]; if (mode === 'play') { if (pos && pos.g !== h) pos = null; if (!pos && h?.ready) pos = { g: h, cart: [], st: 'order', given: 0, err: 0, t: s.t, bad: '' }; if (brew && !s.tickets.includes(brew.tk)) brew = null; }
    k = s.phase + s.queue.length + (h ? h.id + (h.stage || '') : '') + s.tickets.map(t => t.id + t.items.map(i => i.st[0]).join('') + (t.by ? 1 : 0)).join() + s.tx.length + (pos ? pos.st + pos.cart.join('') + pos.given + pos.bad + (pos.st === 'qris' && s.t - pos.t > 8) : '') + (brew ? brew.tk.id + brew.k + brew.i + brew.err : '') + note; }
  meters(s); if (k === sig && !force) return; sig = k; const el = $('side'), y = el.scrollTop, id = document.activeElement?.dataset?.f;
  el.innerHTML = s.phase === 'setup' || s.phase === 'pack' ? jobs(s) : s.phase === 'done' ? `<div class="sec"><h2>Kedai tutup</h2><button class="main" data-act="rep">Lihat laporan</button><button data-act="again">Ulang hari baru</button></div>` : service(s);
  el.scrollTop = y; if (id) el.querySelector(`[data-f="${id}"]`)?.focus({ preventScroll: true }); meters(s);
}
function meters(s) { if ($('air')) $('air').textContent = Math.round(s.w.water) + '°C'; document.querySelectorAll('[data-t0]').forEach(m => m.style.left = Math.min(98, (s.t - m.dataset.t0) / 300 * 100) + '%'); }
function jobs(s) {
  const L = s.jobs.map(j => { const c = j.st === 'done' ? 'done' : j.st === 'run' ? 'run' : ''; return `<li class="${c}"><span>${j.n}</span>${mode === 'play' && s.phase === 'setup' && s.canArm(j) ? `<button class="main" data-f="${j.k}" data-act="arm" data-k="${j.k}">Kerjakan</button>` : `<small>${j.st === 'done' ? 'selesai' : j.st === 'run' ? j.w.name : j.armed ? 'menunggu giliran' : 'belum bisa'}</small><i></i>`}</li>`; }).join('');
  return `<div class="sec"><h2>${s.phase === 'setup' ? 'Persiapan pagi' : 'Tutup kedai'}</h2><p class="soft">${s.phase === 'setup' ? `Target buka pukul 06.00. Air di ceret <span id="air"></span>.` : 'Semua dimasukkan ke kios dan kas dicocokkan.'}</p><ul class="list">${L}</ul></div>`;
}
const ST = { new: 'belum dibuat', start: 'disiapkan', wait: 'diproses', due: 'siap diangkat', end: 'diselesaikan', done: 'jadi' };
function service(s) {
  const h = s.queue[0]; let a = '';
  if (mode === 'play') a = pos ? kasir(s) : `<div class="sec"><h2>Kasir</h2><p class="soft">${s.phase === 'closing' ? 'Tidak ada pembeli baru. Tamu terakhir menghabiskan pesanan.' : 'Belum ada yang antre. Cek pesanan di bawah.'}</p></div>`;
  else a = `<div class="sec"><h2>Kasir</h2>${h?.stage ? `<p class="say">${daftar(h.order)}</p><div class="row big"><span>Total</span><span>${rp(s.total(h))}</span></div><p class="soft">${h.stage === 'pay' ? (h.qris ? 'Pembeli memindai QRIS' : 'Pembeli membayar tunai') : 'Mencatat pesanan'}</p>` : `<p class="soft">${s.phase === 'closing' ? 'Tidak ada pembeli baru.' : 'Belum ada yang antre.'}</p>`}</div>`;
  const T = s.tickets.map(t => {
    let items = ''; if (mode === 'play') { const g = {}; t.items.forEach(i => (g[i.k + i.st] ||= []).push(i)); items = Object.values(g).map(l => { const i = l[0], d = M[i.k].st === 'brew', n = `${l.length} ${kecil(i.k)}`; if (d && i.st === 'new') return `<li><span>${n}</span><button class="main" data-f="b${t.id}${i.k}" data-act="brew" data-t="${t.id}" data-k="${i.k}">Seduh</button></li>`; if (d && i.player && i.st !== 'done') return `<li><span>${n}<span class="meter" style="display:block;margin-top:8px"><u data-t0="${i.t0}"></u></span></span><button class="main" data-f="l${t.id}${i.k}" data-act="lift" data-t="${t.id}" data-k="${i.k}">Angkat</button></li>`; return `<li><span>${n}</span><small>${ST[i.st]}</small></li>`; }).join(''); }
    else items = count(t.items.map(i => i.k)).map(([k, n]) => `<li><span>${n} ${kecil(k)}</span><small>${ST[t.items.find(i => i.k === k).st]}</small></li>`).join('');
    return `<li style="display:block"><div class="row"><b>Pesanan ${t.no}</b><small>${t.by ? 'diantar' : t.g.dine ? 'makan di teras' : 'dibungkus'}</small></div><ul class="list">${items}</ul>${brew && brew.tk === t ? racik() : ''}</li>`;
  }).join('');
  const X = s.tx.slice(-6).reverse().map(x => `<li><span>${jam(x.t)} · ${daftar(x.order)}<br><small>${x.qris ? 'QRIS' : x.cash === x.total ? 'Tunai, uang pas' : `Tunai ${rp(x.cash)}, kembali ${rp(x.cash - x.total)}`}</small></span><b>${rp(x.total)}</b></li>`).join('');
  return a + (note ? `<p class="say">${note}</p>` : '') + `<div class="sec"><h3>Sedang dibuat (${s.tickets.length})</h3>${T ? `<ul class="list">${T}</ul>${mode === 'play' ? '<small>Angkat saringan saat jarum di pita biru, 2–3 menit. Lewat 4 menit tanpa diseduh, karyawan mengambil alih.</small>' : ''}` : '<p class="soft">Tidak ada pesanan berjalan.</p>'}</div><div class="sec"><h3>Transaksi terakhir</h3>${X ? `<ul class="list">${X}</ul>` : '<p class="soft">Belum ada transaksi.</p>'}</div>`;
}
function kasir(s) {
  const g = pos.g, tot = s.total(g), n = k => pos.cart.filter(x => x === k).length;
  if (pos.st === 'order') return `<div class="sec"><h2>Catat pesanan</h2><p class="say">“${daftar(g.order)}${g.dine ? '' : ', dibungkus'}”</p><div class="menu">${Object.keys(M).map(k => `<button data-f="m${k}" data-act="add" data-k="${k}">${M[k].s}<small>${rp(s.cfg.price[k])}</small>${n(k) ? `<b>${n(k)}</b>` : ''}</button>`).join('')}</div>${pos.bad ? `<p class="bad">${pos.bad}</p>` : ''}<div class="btns"><button data-act="clr">Hapus</button><button class="main" data-f="ok" data-act="ok" ${pos.cart.length ? '' : 'disabled'}>Total ${rp(pos.cart.reduce((a, k) => a + s.cfg.price[k], 0))}</button></div></div>`;
  if (pos.st === 'qris') { const ok = s.t - pos.t > 8; return `<div class="sec"><h2>Bayar QRIS</h2><div class="row big"><span>Tagihan</span><span>${rp(tot)}</span></div><p class="say">${ok ? `Notifikasi: ${rp(tot)} masuk` : 'Menunggu notifikasi pembayaran…'}</p><button class="main" data-f="ok" data-act="fin" ${ok ? '' : 'disabled'}>Uang sudah masuk</button><small>Cek notifikasi di HP Anda, jangan hanya layar pembeli.</small></div>`; }
  const need = g.cash - tot, cash = [50000, 20000, 10000, 5000, 2000, 1000];
  return `<div class="sec"><h2>Bayar tunai</h2><div class="row"><span>Tagihan</span><b>${rp(tot)}</b></div><div class="row"><span>Uang pembeli</span><b>${rp(g.cash)}</b></div>${need ? `<div class="row big"><span>Kembalian Anda</span><span>${rp(pos.given)}</span></div><div class="cash">${cash.map(c => `<button data-f="c${c}" data-act="cash" data-v="${c}">${c / 1000}.000</button>`).join('')}</div>` : '<p class="say">Uang pas</p>'}${pos.bad ? `<p class="bad">${pos.bad}</p>` : ''}<div class="btns">${need ? '<button data-act="clr">Ulangi</button>' : ''}<button class="main" data-f="ok" data-act="fin">${need ? 'Serahkan kembalian' : 'Terima'}</button></div></div>`;
}
const racik = () => `<div class="sec"><p class="soft">Ketuk sesuai urutan: ${STEPS[brew.k].join(' → ')}</p><div class="sec">${brew.opt.map(i => `<button data-f="s${i}" data-act="step" data-i="${i}" ${i < brew.i ? 'disabled' : ''}>${STEPS[brew.k][i]}</button>`).join('')}</div>${brew.err ? '<p class="bad">Urutannya terbalik, coba lagi.</p>' : ''}</div>`;

/* ---- bilah bawah ---- */
function cams() { $('cams').innerHTML = CAMS.map(([k, n]) => `<button data-act="cam" data-k="${k}" aria-pressed="${G.view === k}">${n}</button>`).join(''); }
function dock() {
  const s = G.sim, sp = mode === 'play' && s.phase !== 'setup' && s.phase !== 'pack' ? [1, 3, 6] : [1, 6, 20, 60];
  $('dock').innerHTML = `<button data-act="pause" aria-label="${G.paused ? 'Lanjutkan' : 'Jeda'}">${G.paused ? 'Lanjut' : 'Jeda'}</button>${sp.map(v => `<button data-act="speed" data-v="${v}" aria-pressed="${G.speed === v}">${v}×</button>`).join('')}<span class="grow"></span>${s.phase === 'done' ? '<button class="main" data-act="rep">Laporan</button>' : `<button data-act="skip">${s.phase === 'setup' ? 'Lewati ke buka' : 'Lewati ke laporan'}</button>`}<button data-act="mute" aria-pressed="${muted}">Senyap</button><button data-act="set">Atur</button>`;
}
const setSpeed = v => { G.speed = v; };

/* ---- aturan main ---- */
function begin(m) {
  audio(); mode = m; pos = brew = null; note = ''; sig = ''; G.sim = new KT.Sim(cfg, { play: m === 'play' }); G.paused = false; setSpeed(m === 'play' ? 6 : 20);
  $('start').hidden = true; for (const i of ['hud', 'dock', 'cams']) $(i).hidden = false; $('app').classList.remove('wide'); G.setView('depan'); cams(); dock(); hud(); panel(true);
}
function preview() { mode = null; const s = new KT.Sim(cfg, { seed: 5 }); while (s.t < 7.62 * 3600) s.step(.5); s.ev.length = 0; G.sim = s; setSpeed(1); G.paused = false; }
function skip() {
  const s = G.sim; s.jobs.forEach(j => j.armed = true); let n = 0;
  if (s.phase === 'setup') { while (s.phase === 'setup' && n++ < 2e5) s.step(.5); }
  else { s.play = false; s.queue.forEach(g => { if (!g.by) g.stage = null; }); s.tickets.forEach(t => t.items.forEach(i => i.player = false)); while (s.phase !== 'done' && n++ < 2e5) s.step(.5); }
  const keep = s.ev.filter(e => ['open', 'done'].includes(e.type)).slice(-1); s.ev.length = 0; events(keep); panel(true); hud(); dock();
}
const shake = b => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); tone(180, .2, .06); };
const ACT = {
  auto: () => begin('auto'), play: () => begin('play'), again: () => { $('rep').close(); begin(mode || 'auto'); }, set: settings, rep: report, skip,
  cam: b => { G.setView(b.dataset.k); cams(); }, pause: () => { G.paused = !G.paused; dock(); }, speed: b => { setSpeed(+b.dataset.v); G.paused = false; dock(); }, mute: () => { muted = !muted; dock(); },
  arm: b => { G.sim.arm(b.dataset.k); panel(true); },
  add: b => { pos.cart.push(b.dataset.k); pos.bad = ''; tone(700, .06, .03); panel(true); }, clr: () => { pos.cart = []; pos.given = 0; pos.bad = ''; panel(true); },
  ok: () => { const a = pos.cart.slice().sort().join(), g = pos.g; if (a !== g.order.slice().sort().join()) { pos.err++; pos.bad = 'Belum sama dengan pesanan. Cek jumlah dan menunya.'; return panel(true); } g.cash = g.cash || G.sim.cashFor(G.sim.total(g)); g.stage = 'pay'; pos.st = g.qris ? 'qris' : 'cash'; pos.t = G.sim.t; pos.bad = ''; panel(true); },
  cash: b => { pos.given += +b.dataset.v; pos.bad = ''; tone(500, .06, .03); panel(true); },
  fin: () => { const g = pos.g, need = g.cash - G.sim.total(g); if (pos.st === 'cash' && pos.given !== need) { pos.err++; pos.bad = pos.given < need ? 'Kembaliannya kurang.' : 'Kembaliannya kelebihan.'; pos.given = 0; return panel(true); } const e = pos.err; pos = null; G.sim.playerPaid(e); panel(true); },
  brew: b => { const tk = G.sim.tickets.find(t => t.id === +b.dataset.t), k = b.dataset.k; if (!tk) return; const n = STEPS[k].length; brew = { tk, k, i: 0, err: 0, opt: [...Array(n).keys()].sort(() => Math.random() - .5) }; G.sim.playerStation('brew', 'work', 60); note = ''; panel(true); },
  step: b => { if (+b.dataset.i !== brew.i) { brew.err++; shake(b); return panel(true); } brew.i++; tone(600 + brew.i * 90, .08, .03); if (brew.i === STEPS[brew.k].length) { const l = brew.tk.items.filter(i => i.k === brew.k && i.st === 'new'); l.forEach(i => i.err = brew.err); if (l.length) G.sim.playerStart(l); brew = null; } panel(true); },
  lift: b => { const tk = G.sim.tickets.find(t => t.id === +b.dataset.t); if (!tk) return; const l = tk.items.filter(i => i.k === b.dataset.k && i.player && i.st !== 'done'); if (!l.length) return; const r = G.sim.playerFinish(tk, l, l[0].err || 0); note = { pas: 'Seduhan pas.', encer: 'Seduhan masih encer, belum 2 menit.', pahit: 'Seduhan terlalu pahit, lewat 3 menit.' }[r]; panel(true); },
  x: b => b.closest('dialog').close(), save: () => { if (!$('fcfg').reportValidity()) return; readCfg(); $('cfg').close(); G.refresh(); mode ? begin(mode) : preview(); }, reset: () => { Object.assign(cfg, structuredClone(KT.DEFAULTS)); fillCfg(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b); });
document.addEventListener('keydown', e => { if (e.code === 'Space' && mode && (e.target === document.body || e.target === $('c'))) { e.preventDefault(); ACT.pause(); } });

/* ---- laporan ---- */
function report() {
  const r = G.sim.report(), c = G.sim.cfg, mx = Math.max(r.rev, 1), bar = (n, v, m, h, t) => `<div class="bar ${h ? 'hot' : ''}"><span>${n}</span><div><u style="width:${Math.max(0, v / m * 100)}%"></u></div><b>${t ?? rp(v)}</b></div>`;
  const hm = Math.max(...r.hour, 1), items = Object.entries(r.items).sort((a, b) => b[1] - a[1]), im = items[0]?.[1] || 1, lost = Object.entries(r.lost).sort((a, b) => b[1] - a[1]), tips = [];
  if (r.peakMotor > 4) tips.push(`Motor terbanyak ${r.peakMotor} sekaligus, sedangkan petak Anda hanya 4. Sebanyak ${r.peakMotor - 4} motor memakai lahan depan kios sebelah, jadi perlu izin tetangga.`); else tips.push(`Motor terbanyak ${r.peakMotor} sekaligus, masih cukup di 4 petak depan kios Anda.`);
  tips.push(`Kursi paling ramai terisi ${r.peakSeat} dari 11.`); if (r.lost['Kursi penuh']) tips.push(`${r.lost['Kursi penuh']} orang batal karena kursi penuh. Menu bungkus bisa menampung sebagian dari mereka.`);
  const jp = r.panasJam.indexOf(Math.max(...r.panasJam)); if (r.panasJam[jp] >= 1) tips.push(`Paling panas pukul ${jam((6 + jp) * 3600)}–${jam((7 + jp) * 3600)}: rata-rata ${r.panasJam[jp].toFixed(0)} dari 11 kursi kena matahari langsung${c.tirai ? ', walau tirai sudah turun' : '. Bandingkan dengan tirai gulung di Atur'}.`);
  if (r.bep) tips.push(`Dengan laba kotor rata-rata ${rp(r.perOrang)} per orang, biaya tetap harian tertutup setelah ${r.bep} pembeli.`);
  $('rep').innerHTML = `<div class="head"><p>Hasil hari ini, ${esc(c.nama)}</p><h2 id="repT">${r.bersih >= 0 ? 'Laba' : 'Rugi'} ${rp(Math.abs(r.bersih))}</h2><p>Dari ${r.cust} pembeli dan ${r.trx} transaksi. Belum termasuk upah Anda sendiri, modal awal, bahan terbuang, dan pajak.</p></div>
  <div class="body"><div><h3>Uang hari ini</h3>${bar('Omzet', r.rev, mx)}${bar('Modal bahan', r.hpp, mx, 1, '−' + rp(r.hpp))}${bar('Sewa kios', r.sewa, mx, 1, '−' + rp(r.sewa))}${bar(`Gaji ${c.staf} orang`, r.gaji, mx, 1, '−' + rp(r.gaji))}${bar('Listrik, gas, air', r.util, mx, 1, '−' + rp(r.util))}${bar(r.bersih >= 0 ? 'Laba' : 'Rugi', Math.abs(r.bersih), mx, r.bersih < 0)}</div>
  <div class="kpi"><div><b>${lama(r.wait)}</b><small>rata-rata antre sampai pesanan tiba</small></div><div><b>${r.rating.toFixed(1).replace('.', ',')}/5</b><small>kepuasan pembeli</small></div><div><b>${rp(r.cust ? r.rev / r.cust : 0)}</b><small>belanja per orang</small></div><div><b>${r.rev ? Math.round(r.qris / r.rev * 100) : 0}%</b><small>omzet lewat QRIS</small></div></div>
  <div class="two"><div><h3>Omzet per jam</h3>${r.hour.map((v, i) => bar(`${jam((6 + i) * 3600)}–${jam((7 + i) * 3600)}`, v, hm)).join('')}</div><div><h3>Menu terjual</h3>${items.map(([k, n]) => bar(M[k].s, n, im, 0, n + ' porsi')).join('') || '<p>Belum ada.</p>'}</div></div>
  <div><h3>Kursi yang kena matahari langsung, dari 11</h3>${r.panasJam.map((v, i) => bar(`${jam((6 + i) * 3600)}–${jam((7 + i) * 3600)}`, v, 11, 1, v.toFixed(1).replace('.', ',') + ' kursi')).join('')}</div>
  <div class="two"><div><h3>Yang perlu diperhatikan</h3><ul class="list">${tips.map(t => `<li><span>${t}</span></li>`).join('')}</ul></div><div><h3>Pembeli yang batal: ${r.lostN} orang</h3>${lost.length ? `<ul class="list">${lost.map(([k, n]) => `<li><span>${k}</span><b>${n}</b></li>`).join('')}</ul>` : '<p class="soft">Semua yang datang terlayani.</p>'}</div></div>
  <p class="soft">Ini hasil simulasi satu hari, bukan ramalan. Jumlah pembeli dan pilihan menu adalah asumsi yang bisa Anda ganti di Atur.</p></div>
  <div class="foot"><button data-act="x">Kembali ke kedai</button><button data-act="set">Ubah angka</button><button class="main" data-act="again">Ulang hari baru</button></div>`;
  if (!$('rep').open) $('rep').showModal(); $('rep').scrollTop = 0;
}

/* ---- pengaturan ---- */
const F = [['nama', 'Nama kedai', 'text', 'Muncul di papan nama'], ['pelanggan', 'Calon pembeli per hari', 'number', 'Asumsi. Coba 20, 50, 120', 1, 200], ['staf', 'Karyawan selain Anda', 'number', '1 sampai 3', 1, 3], ['qris', 'Pembeli yang pakai QRIS (%)', 'number', 'Asumsi', 0, 100], ['sewa', 'Sewa kios per tahun (Rp)', 'number', 'Belum diketahui. Ini angka sementara', 0], ['gaji', 'Gaji per karyawan per bulan (Rp)', 'number', 'UMK Demak 2027', 0], ['hari', 'Hari buka per bulan', 'number', 'Asumsi', 1, 31], ['util', 'Listrik, gas, air per hari (Rp)', 'number', 'Asumsi', 0]];
function settings() {
  if ($('rep').open) $('rep').close(); G.paused = true; dock();
  $('cfg').innerHTML = `<div class="head"><h2 id="cfgT">Atur kedai</h2><p>Ganti dengan angka nyata Anda supaya labanya mendekati keadaan sebenarnya.</p></div><form id="fcfg" class="body"><div class="fields">${F.map(([k, n, t, h, a, b]) => `<label for="f-${k}">${n}<input id="f-${k}" type="${t}" ${t === 'text' ? 'maxlength="26"' : `inputmode="numeric" step="1" min="${a}" ${b ? `max="${b}"` : ''}`} required><small>${h}</small></label>`).join('')}
  <label for="f-tirai">Peneduh teras pagi<select id="f-tirai"><option value="0">Payung saja</option><option value="1">Payung dan tirai gulung</option></select><small>Tirai di sisi depan dan tenggara teras</small></label><label for="f-bulan">Matahari bulan<select id="f-bulan"><option value="0">Hari ini</option><option value="3">Maret</option><option value="6">Juni</option><option value="9">September</option><option value="12">Desember</option></select><small>Arah matahari berubah sepanjang tahun</small></label><label for="f-spill">Parkir di depan kios sebelah<select id="f-spill"><option value="1">Boleh</option><option value="0">Tidak boleh</option></select><small>Petak Anda sendiri muat 4 motor</small></label></div>
  <table><thead><tr><th>Menu</th><th>Harga jual</th><th>Modal bahan</th></tr></thead><tbody>${Object.keys(M).map(k => `<tr><td>${M[k].s}</td><td><input id="f-p-${k}" aria-label="Harga jual ${M[k].s}" type="number" inputmode="numeric" min="0" step="1" required></td><td><input id="f-h-${k}" aria-label="Modal bahan ${M[k].s}" type="number" inputmode="numeric" min="0" step="1" required></td></tr>`).join('')}</tbody></table>
  <div><h3>Dari mana angka awalnya</h3><ul class="src"><li>Gaji: <a href="https://www.detik.com/jateng/bisnis/d-8770599/daftar-umk-2027-kota-semarang-dan-sekitarnya">UMK Demak 2027 Rp3.489.893 (detikJateng)</a>. UMK 2026 <a href="https://www.detik.com/jateng/bisnis/d-8276274/umk-demak-2026-naik-jadi-rp-3-1-juta">Rp3.122.805</a>.</li><li>Sewa: tarif kios di bekas Terminal Bintoro belum diketahui. Angka awal memakai iklan ruko termurah yang ditemukan di Kabupaten Demak, dari <a href="https://www.pinhome.id/sewa/jawa-tengah/kab-demak/durasi/tahunan/properti">Rp16 juta</a> sampai Rp125 juta per tahun.</li><li>Lokasi: terminal <a href="https://regional.kompas.com/read/2026/04/07/145259378/terminal-bus-bintoro-demak-tutup-permanen-pos-penjagaan-kini-dibongkar">tutup sejak 1 April 2026 (Kompas)</a>. Letak jalan dan panjang deretan sekitar 40 m diukur dari citra peta. Bentuk kios dan atap merah mengikuti foto, digambar dalam keadaan jadi. Penyewa kios lain, detail rumah, dan pohon hanya contoh.</li><li>Matahari dihitung untuk titik lokasi, dengan kios menghadap Jl. Diponegoro. Teduh dari pohon dan bangunan seberang tidak dihitung.</li><li>Cara seduh: <a href="https://www.fimela.com/food/read/6014627/resep-kopi-ala-kopitiam">2 sdm robusta, 200 ml air 90–95°C, 2–3 menit, saring kain, 2 sdm kental manis (Fimela)</a>.</li><li>Petak motor 0,75×2 m: <a href="https://eprints.upj.ac.id/id/eprint/14424/9/9.%20BAB%20II.pdf">pedoman Ditjen Perhubungan Darat, dikutip skripsi UPJ</a>.</li><li>QRIS: biaya 0% untuk usaha mikro sampai Rp500.000 per transaksi, <a href="https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-QRIS.aspx">Bank Indonesia</a>.</li><li>Harga jual, modal bahan, jumlah pembeli, jam ramai, lama duduk, dan pilihan menu adalah asumsi. Harga kedai di Demak belum ditemukan.</li></ul></div></form>
  <div class="foot"><button data-act="reset">Kembalikan awal</button><button data-act="x">Batal</button><button class="main" data-act="save">Simpan dan mulai hari baru</button></div>`;
  fillCfg(); $('cfg').showModal(); $('cfg').scrollTop = 0;
}
$('cfg').addEventListener('close', () => { G.paused = false; dock(); });
function fillCfg() { F.forEach(([k]) => $('f-' + k).value = cfg[k]); $('f-tirai').value = cfg.tirai; $('f-bulan').value = cfg.bulan; $('f-spill').value = cfg.spill; for (const k in M) { $('f-p-' + k).value = cfg.price[k]; $('f-h-' + k).value = cfg.hpp[k]; } }
function readCfg() { F.forEach(([k, , t]) => cfg[k] = t === 'text' ? $('f-' + k).value.trim() || KT.DEFAULTS.nama : +$('f-' + k).value); cfg.tirai = +$('f-tirai').value; cfg.bulan = +$('f-bulan').value; cfg.spill = +$('f-spill').value; for (const k in M) { cfg.price[k] = +$('f-p-' + k).value; cfg.hpp[k] = +$('f-h-' + k).value; } try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }
$('cfg').addEventListener('submit', e => { e.preventDefault(); ACT.save(); });

/* ---- mulai ---- */
setTimeout(async () => {
  try { await Promise.race([Promise.all(['40px "Alfa Slab One"', '40px "Archivo Black"', '700 40px "Be Vietnam Pro"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  try { G = KT.G = KT.start($('c'), cfg, { frame, events }); } catch (e) { console.error(e); $('loadmsg').textContent = 'Perangkat ini tidak bisa menampilkan 3D (WebGL). Coba Chrome atau Safari versi terbaru.'; return; }
  preview(); G.go(); $('load').hidden = true; $('start').hidden = false; document.fonts?.ready.then(() => G.refresh());
}, 30);
}
