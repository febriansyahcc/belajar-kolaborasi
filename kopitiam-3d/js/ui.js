/* Antarmuka: menonton, jadi penjual, atur letak perabot, laporan, pengaturan. */
{
const KT = window.KT, M = KT.MENU, $ = id => document.getElementById(id), rp = KT.rupiah, KEY = 'kopitiam-cfg-1', KEYT = 'kopitiam-tata-1';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jam = t => String(t / 3600 | 0).padStart(2, '0') + '.' + String((t % 3600) / 60 | 0).padStart(2, '0');
const lama = s => s < 60 ? Math.round(s) + ' detik' : (s / 60).toFixed(1).replace('.', ',') + ' menit';
const count = l => Object.entries(l.reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {}));
const kecil = k => k === 'o' ? 'kopi O' : M[k].s.toLowerCase();
const daftar = l => count(l).map(([k, n]) => `${n} ${kecil(k)}`).join(', ');

const cfg = structuredClone(KT.DEFAULTS);
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { for (const k in cfg) if (typeof s[k] === typeof cfg[k] && k !== 'price' && k !== 'hpp') cfg[k] = s[k]; for (const g of ['price', 'hpp']) for (const k in cfg[g]) if (s[g]?.[k] >= 0) cfg[g][k] = +s[g][k]; } } catch (e) {}
try { const a = JSON.parse(localStorage.getItem(KEYT)); if (a && KT.susunanSah(a)) cfg.susun = a; } catch (e) {}
const sentuh = matchMedia('(pointer: coarse)').matches, sempit = () => matchMedia('(max-width: 900px)').matches;

const CAMS = [['depan', 'Depan'], ['teras', 'Teras'], ['meja', 'Meja'], ['penjual', 'Mata penjual'], ['dapur', 'Bar seduh'], ['atas', 'Dari atas'], ['deret', '10 kios'], ['lokasi', 'Peta lokasi']];
const STEPS = {
  o: ['2 sdm bubuk robusta ke saringan', 'Tuang 200 ml air 90–95°C'], susu: ['2 sdm kental manis ke cangkir', '2 sdm bubuk robusta ke saringan', 'Tuang 200 ml air 90–95°C'],
  es: ['Kental manis dan es ke gelas', '2 sdm bubuk robusta ke saringan', 'Tuang 200 ml air 90–95°C'], teh: ['2 sdm kental manis ke gelas', 'Daun teh ke saringan', 'Tuang 200 ml air 90–95°C']
};
let G = null, mode = null, sig = '', pos = null, brew = null, muted = false, ac = null, alami = false, jual = null, geser = null, A = [], pesanT = 0, buka = false, hitung = null;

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
  const h = s.queue && s.queue[0], show = h && h.stage && mode && !geser, id = show ? h.id + h.stage : '';
  if (!show) { if (bub) { bub.remove(); bub = null; } }
  else if (!geser) { if (!bub) { bub = document.createElement('div'); bub.className = 'bub'; $('fx').append(bub); } if (bub.dataset.id !== id) { bub.dataset.id = id; bub.textContent = h.stage === 'order' ? daftar(h.order) + (h.dine ? '' : ', dibungkus') : h.qris ? 'Pakai QRIS ya' : 'Bayar tunai'; }
    const p = G.headOf(h.people[0].id), q = p && G.project(...p); bub.classList.toggle('tepi', !!q && q[1] - bub.offsetHeight < 94); bub.style.transform = q ? `translate(${Math.max(8, Math.min($('stage').clientWidth - bub.offsetWidth - 8, q[0] - bub.offsetWidth / 2 + (q[1] - bub.offsetHeight < 94 ? 150 : 0)))}px,${Math.max(86, q[1] - bub.offsetHeight - 8)}px)` : 'translate(-999px,0)'; }
  if (jual) arahkan(s); if (pesanT > 0 && (pesanT -= dt) <= 0) $('pesan').hidden = true; if (geser) ukur();
  if (acc > .12) { acc = 0; if (geser) return panel(); hud(); if (jual) tugas(s); panel(); }
}
const PH = { setup: 'Persiapan', open: 'Buka', closing: 'Menunggu tamu terakhir', pack: 'Beres-beres', done: 'Tutup' };
function hud() { const s = G.sim; $('clock').textContent = jam(s.t); $('phase').textContent = s.phase === 'setup' && s.jobs.every(j => j.st === 'done') ? (s.w.water < 90 ? 'Menunggu air panas' : 'Siap, buka 06.00') : PH[s.phase]; $('sRev').textContent = rp(s.stats.rev); $('sCust').textContent = s.stats.cust; $('sQ').textContent = s.queue.length; $('sSeat').textContent = s.seats.filter(x => x.g).length + '/' + s.seats.length; $('sMot').textContent = s.slots.filter(x => x.m).length; }

function events(ev) {
  for (const e of ev) {
    if (!mode || geser) continue;
    if (e.type === 'paid') { const p = G.headOf(e.g.people[0].id); if (p && $('fx').childElementCount < 8) { const el = document.createElement('div'); el.className = 'pop'; el.textContent = '+' + rp(e.total); $('fx').append(el); pops.push({ el, p, a: 0 }); } if (G.kec <= 20) { tone(1320, .18); tone(1760, .3, .05, .09); } }
    if (e.type === 'door') rumble();
    if (e.type === 'seduh' && jual) pesan({ pas: 'Seduhan pas', encer: 'Masih encer, belum 2 menit', pahit: 'Terlalu pahit, lewat 3 menit' }[e.hasil] + ` (${menit(e.lama)})`, e.hasil !== 'pas');
    if (e.type === 'lost' && jual && e.size) pesan(`${e.size} orang batal: ${e.why.toLowerCase()}`, 1);
    if (e.type === 'open') { if (mode === 'auto') G.setView('depan'); else pesan('Kedai buka'); alami = true; cams(); dock(); }
    if (e.type === 'pack') { if (mode === 'auto') { setSpeed(20); G.setView('depan'); } else pesan('Tamu terakhir sudah pulang. Saatnya beres-beres.'); cams(); dock(); }
    if (e.type === 'done') { lepasKendali(); G.setView('depan'); cams(); report(); dock(); }
  }
}
const menit = d => `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`;
function pesan(t, buruk) { const p = $('pesan'); p.textContent = t; p.className = 'plate' + (buruk ? ' buruk' : ''); p.hidden = false; pesanT = 3.5; if (buruk) tone(240, .25, .05); }

/* ---- jadi penjual: pekerjaan yang bisa dilakukan sekarang ---- */
const KERJA = { pintu: 'Menggeser rolling door', saklar: 'Menekan sakelar', ambilCeret: 'Mengambil ceret', isiCeret: 'Mengisi ceret', kompor: 'Mengatur kompor', sapu: 'Menyapu', tata: 'Menata', hitung: 'Menghitung uang', angkat: 'Mengangkat', turunkan: 'Menurunkan', atur: 'Merapikan letaknya', payung: 'Mengurus payung', tirai: 'Menarik tirai', seduh: 'Menyeduh', panggang: 'Memanggang roti', rebus: 'Merebus telur', tuang: 'Menuang minuman', tarik: 'Menarik teh', oles: 'Mengoles srikaya', pecah: 'Membuka telur', taruh: 'Menaruh', siap: 'Menyusun nampan', saji: 'Menyajikan', bungkus: 'Membungkus pesanan', kumpul: 'Mengumpulkan gelas', lap: 'Mengelap meja', cuci: 'Mencuci gelas', terima: 'Menerima bayaran' };
const TUJU = { angkat: d => 'Ambil ' + d.jenis, turunkan: d => `Taruh ${d.jenis} di sini`, sapu: 'Sapu bagian ini', saji: 'Antar ke meja ini', taruh: 'Taruh di sini', isiCeret: 'Isi ceret di bak cuci', kompor: 'Ke kompor', ambilCeret: 'Ke kompor', pintu: 'Ke rolling door', saklar: 'Ke sakelar', payung: 'Ke meja ini', tirai: 'Ke tirai', siap: 'Ke meja layan', bungkus: 'Ke meja layan', kumpul: 'Kumpulkan gelas di sini', cuci: 'Ke bak cuci', kasir: 'Ke kasir', stand: 'Ke bar seduh', seduh: 'Ke bar seduh', tuang: 'Ke bar seduh', tarik: 'Ke bar seduh', panggang: 'Ke pemanggang roti', oles: 'Ke pemanggang roti', rebus: 'Ke kompor', pecah: 'Ke kompor', hitung: 'Ke kasir', tata: 'Ke tempat menata' };
const URUT = ['angkat', 'kasir', 'saji', 'buang', 'ambil', 'selesai', 'mulai', 'job', 'meja', 'cuci'];
const jenis = id => id.split(':')[0], nyaris = (s, a) => jenis(a.id) === 'angkat' && s.t - a.d.t0 < 100, urut = (s, a) => nyaris(s, a) ? 9 : URUT.indexOf(jenis(a.id));
const melayani = w => w.serving && !w.serving.lunas && w.pose !== 'walk' && !w.path.length && !w.tuju, meracik = w => w.racik && w.q[0] && w.q[0].wait != null;
let sigA = '', arah = null, labelTuju = '';
function tugas(s) {
  const w = s.workers[0], luang = !w.q.length || w.santai; A = s.phase === 'done' ? [] : s.aksi().map(a => ({ ...a, jauh: Math.hypot(a.x - w.x, a.z - w.z) })).sort((p, q) => urut(s, p) - urut(s, q) || p.jauh - q.jauh); jual.daftar = A;
  const dekat = luang ? A.filter(a => a.jauh < 1.3).slice(0, 3) : [], jauh = luang ? A.find(a => a.jauh >= 1.3 && !nyaris(s, a) && (!dekat.length || urut(s, a) < urut(s, dekat[0]))) : null, d = w.q[0]; jual.dekat = dekat; let h = '', k = '';
  jual.arah = null; labelTuju = '';
  if (melayani(w) || meracik(w)) { k = 'panel'; h = `<button data-act="lepas">${w.serving ? 'Tinggalkan kasir' : 'Batal meracik'}</button>`; }
  else if (w.tuju) { const n = w.q.find((x, i) => i && x.wait != null), t = n && TUJU[n.pose] || 'Ke penanda'; labelTuju = typeof t === 'function' ? t(n.d) : t; k = 'tuju' + labelTuju; h = `<span class="ket">${labelTuju}</span><button data-act="jalan">Jalan otomatis</button>`; }
  else if (d && d.wait != null && !w.santai) { const n = KERJA[w.pose] || 'Bekerja'; k = 'kerja' + n; h = `<div class="kerja"><span>${n}</span><div><u></u></div></div>`; }
  else if (d && d.go && !w.santai) { k = 'jalan'; h = ''; }
  else { k = dekat.map(a => a.id + a.n).join() + '|' + (jauh ? jauh.id + Math.round(jauh.jauh) : ''); h = dekat.map((a, i) => `<button class="${i || nyaris(s, a) ? '' : 'main'}" data-act="aksi" data-id="${a.id}">${a.n}${jenis(a.id) === 'angkat' ? ' <span class="lama"></span>' : ''}${sentuh ? '' : `<kbd>${i ? i + 1 : 'E'}</kbd>`}</button>`).join('') + (jauh ? `<button data-act="aksi" data-id="${jauh.id}"><i class="panah"></i>${jauh.n}<small>${Math.max(1, Math.round(jauh.jauh))} m</small></button>` : ''); if (jauh) { jual.arah = [jauh.x, jauh.z]; labelTuju = jauh.n; } }
  arah = w.tuju || jual.arah; const el = $('aksi'); if (k !== sigA && !heldA) { sigA = k; el.innerHTML = h; }
  const u = el.querySelector('.kerja u'); if (u) u.style.width = Math.round((w.u || 0) * 100) + '%'; const l = el.querySelector('.lama'); if (l && dekat[0]) { const a = dekat.find(a => jenis(a.id) === 'angkat'); if (a) { const q = s.t - a.d.t0; l.textContent = menit(q); l.className = 'lama ' + (q < 120 ? '' : q <= 180 ? 'pas' : 'lewat'); } }
  if (jual.jauh > 2.5 || jual.jam > 25 || pos || brew) $('bantu').hidden = true;
}
let heldA = false; $('aksi').addEventListener('pointerdown', () => heldA = true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => heldA = false, 60));
/* tiap gambar: panah pada tombol dan label di atas tempat yang dituju */
function arahkan(s) {
  const w = s.workers[0], p = $('aksi').querySelector('.panah'), t = arah, el = $('label'); if (p && t) p.style.transform = `rotate(${(jual.yaw - Math.atan2(t[0] - w.x, t[1] - w.z)) * 57.3}deg)`;
  const q = t && labelTuju && Math.hypot(t[0] - w.x, t[1] - w.z) > .9 ? G.project(t[0], 1.62, t[1]) : null; el.hidden = !q; if (q) { if (el.textContent !== labelTuju) el.textContent = labelTuju; el.style.transform = `translate(${Math.max(8, Math.min($('stage').clientWidth - el.offsetWidth - 8, q[0] - el.offsetWidth / 2))}px,${Math.max(84, Math.min($('stage').clientHeight - el.offsetHeight - 10, q[1] - el.offsetHeight))}px)`; }
}
/* mengerjakan sesuatu: dari dekat langsung, dari jauh berjalan sendiri dulu */
function kerjakan(id) {
  const s = G.sim, w = s.workers[0], a = s.aksi().find(x => x.id === id); if (!a || (w.q.length && !w.santai)) return; w.otomatis = jual.selalu || id === 'job:sapu' ? 2 : 1; w.path = [];
  if (jenis(id) === 'angkat') { if (s.t - a.d.t0 < 60) { w.otomatis = 0; return pesan('Belum 1 menit, tunggu sebentar', 1); } s.playerFinish(a.d.tk, a.d.l); } else if (!s.lakukan(id)) w.otomatis = 0; if (sempit()) bukaPanel(false); tone(520, .07, .03); tugas(s); panel(true);
}
function bukaPanel(v) { buka = v; $('app').classList.toggle('buka', v); if (jual) jual.lembar = v && sempit() && innerHeight > innerWidth ? .3 : 0; }

/* ---- panel samping ---- */
let held = false; // jangan gambar ulang selagi tombol ditekan, supaya klik tidak hilang
$('side').addEventListener('pointerdown', () => held = true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => held = false, 60));
let macam = ''; // jenis isi panel; berganti jenis berarti digulir kembali ke atas
function panel(force) {
  if (!mode || (held && !force)) return; const s = G.sim, w = s.workers[0]; let k;
  if (geser) k = 'geser' + geser.L.isi.map(f => f.x + ',' + f.z + ',' + f.r + ',' + f.n).join() + geser.pilih + (hitung ?? '') + (geser.dampak ? 'd' : '') + geser.riwayat.length;
  else if (s.phase === 'setup' || s.phase === 'pack') k = s.phase + s.jobs.map(j => j.st[0] + (s.bisa(j) ? 1 : 0)).join() + (w.q.length && !w.santai ? 1 : 0);
  else if (s.phase === 'done') k = 'done';
  else {
    const h = s.queue[0]; if (mode === 'play') {
      if (pos && (w.serving !== pos.g || pos.g.lunas)) pos = null; if (!pos && w.serving && melayani(w) && w.pose === 'kasir') { pos = { g: w.serving, cart: [], st: 'order', given: 0, err: 0, t: s.t, bad: '' }; if (sempit()) bukaPanel(true); }
      if (brew && brew.l !== w.racik) brew = null; if (!brew && meracik(w)) { const kk = w.racik[0].k; brew = { l: w.racik, k: kk, i: 0, err: 0, opt: [...STEPS[kk].keys()].sort(() => Math.random() - .5) }; if (sempit()) bukaPanel(true); }
    }
    k = s.phase + s.queue.length + (h ? h.id + (h.stage || '') : '') + s.tickets.map(t => t.id + t.items.map(i => i.st[0]).join('') + (t.by ? 1 : 0)).join() + s.tx.length + (pos ? pos.st + pos.cart.join('') + pos.given + pos.bad + (pos.st === 'qris' && s.t - pos.t > 8) : '') + (brew ? brew.k + brew.i + brew.err : '') + (mode === 'play' ? A.map(a => a.id).join() + (w.q.length && !w.santai ? 1 : 0) : ''); }
  meters(s); if (k === sig && !force) return; sig = k; const mm = geser ? 'geser' : s.phase + (pos ? 'pos' : brew ? 'racik' : ''), el = $('side'), y = mm === macam ? el.scrollTop : 0, id = document.activeElement?.dataset?.f; macam = mm;
  el.innerHTML = (mode === 'play' && !geser ? '<button class="tutup" data-act="tutup">Tutup</button>' : '') + (geser ? panelTata() : s.phase === 'setup' || s.phase === 'pack' ? jobs(s) : s.phase === 'done' ? `<div class="sec"><h2>Kedai tutup</h2><button class="main" data-act="rep">Lihat laporan</button><button data-act="again">Ulang hari baru</button></div>` : service(s));
  el.scrollTop = y; if (id) el.querySelector(`[data-f="${id}"]`)?.focus({ preventScroll: true }); meters(s);
}
function meters(s) { if ($('air')) $('air').textContent = Math.round(s.w.water) + '°C'; document.querySelectorAll('[data-t0]').forEach(m => m.style.left = Math.min(98, (s.t - m.dataset.t0) / 300 * 100) + '%'); }
function jobs(s) {
  const w0 = s.workers[0], sibuk = w0.q.length && !w0.santai;
  const L = s.jobs.map(j => { const c = j.st === 'done' ? 'done' : j.st === 'run' ? 'run' : ''; return `<li class="${c}"><span>${j.n}</span>${mode === 'play' && s.bisa(j) && !sibuk ? `<button class="main" data-f="${j.k}" data-act="aksi" data-id="job:${j.k}">Kerjakan</button>` : `<small>${j.st === 'done' ? 'selesai' : j.st === 'run' ? j.w.name : 'menunggu'}</small><i></i>`}</li>`; }).join('');
  return `<div class="sec"><h2>${s.phase === 'setup' ? 'Persiapan pagi' : 'Tutup kedai'}</h2><p class="soft">${s.phase === 'setup' ? `Target buka pukul 06.00. Air di ceret <span id="air"></span>.${mode === 'play' ? ' Karyawan mengerjakan yang tidak Anda ambil.' : ''}` : 'Semua dimasukkan ke kios dan kas dicocokkan.'}</p><ul class="list">${L}</ul></div>`;
}
const ST = { new: 'belum dibuat', start: 'disiapkan', wait: 'diproses', due: 'siap diangkat', end: 'diselesaikan', angkut: 'dibawa ke meja', done: 'jadi' };
function service(s) {
  const h = s.queue[0], w = s.workers[0], sibuk = w.q.length && !w.santai; let a = '';
  if (mode === 'play') {
    a = pos ? kasir(s) : brew ? racik() : ''; const L = A.filter(x => !nyaris(s, x));
    if (!pos && !brew) a = `<div class="sec"><h2>Yang bisa dikerjakan</h2>${L.length ? `<ul class="list">${L.slice(0, 7).map((x, i) => `<li><span>${x.n}</span><button class="${i || sibuk ? '' : 'main'}" data-f="t${x.id}" data-act="aksi" data-id="${x.id}" ${sibuk ? 'disabled' : ''}>Kerjakan</button></li>`).join('')}</ul>` : `<p class="soft">${s.phase === 'closing' ? 'Tidak ada pembeli baru. Tamu terakhir menghabiskan pesanan.' : 'Belum ada. Waktu dipercepat sampai ada pembeli.'}</p>`}</div>`;
  } else a = `<div class="sec"><h2>Kasir</h2>${h?.stage ? `<p class="say">${daftar(h.order)}</p><div class="row big"><span>Total</span><span>${rp(s.total(h))}</span></div><p class="soft">${h.stage === 'pay' ? (h.qris ? 'Pembeli memindai QRIS' : 'Pembeli membayar tunai') : 'Mencatat pesanan'}</p>` : `<p class="soft">${s.phase === 'closing' ? 'Tidak ada pembeli baru.' : 'Belum ada yang antre.'}</p>`}</div>`;
  const T = s.tickets.map(t => {
    const g = {}; t.items.forEach(i => (g[i.k + i.st] ||= []).push(i));
    return `<li style="display:block"><div class="row"><b>Pesanan ${t.no}</b><small>${t.by ? 'diantar' : t.g.dine ? 'makan di tempat' : 'dibungkus'}</small></div><ul class="list">${Object.values(g).map(l => { const i = l[0], n = `${l.length} ${kecil(i.k)}`; return i.player && ['wait', 'due'].includes(i.st) ? `<li><span>${n}<span class="meter" style="display:block;margin-top:8px"><u data-t0="${i.t0}"></u></span></span><small>${ST[i.st]}</small></li>` : `<li><span>${n}</span><small>${ST[i.st]}</small></li>`; }).join('')}</ul></li>`;
  }).join('');
  const X = s.tx.slice(-6).reverse().map(x => `<li><span>${jam(x.t)} · ${daftar(x.order)}<br><small>${x.qris ? 'QRIS' : x.cash === x.total ? 'Tunai, uang pas' : `Tunai ${rp(x.cash)}, kembali ${rp(x.cash - x.total)}`}</small></span><b>${rp(x.total)}</b></li>`).join('');
  return a + `<div class="sec"><h3>Sedang dibuat (${s.tickets.length})</h3>${T ? `<ul class="list">${T}</ul>${mode === 'play' ? '<small>Angkat saringan saat jarum di pita biru, 2 sampai 3 menit.</small>' : ''}` : '<p class="soft">Tidak ada pesanan berjalan.</p>'}</div><div class="sec"><h3>Transaksi terakhir</h3>${X ? `<ul class="list">${X}</ul>` : '<p class="soft">Belum ada transaksi.</p>'}</div>`;
}
function kasir(s) {
  const g = pos.g, tot = s.total(g), n = k => pos.cart.filter(x => x === k).length;
  if (pos.st === 'order') return `<div class="sec"><h2>Catat pesanan</h2><p class="say">“${daftar(g.order)}${g.dine ? '' : ', dibungkus'}”</p><div class="menu">${Object.keys(M).map(k => `<button data-f="m${k}" data-act="add" data-k="${k}">${M[k].s}<small>${rp(s.cfg.price[k])}</small>${n(k) ? `<b>${n(k)}</b>` : ''}</button>`).join('')}</div>${pos.bad ? `<p class="bad">${pos.bad}</p>` : ''}<div class="btns"><button data-act="clr">Hapus</button><button class="main" data-f="ok" data-act="ok" ${pos.cart.length ? '' : 'disabled'}>Total ${rp(pos.cart.reduce((a, k) => a + s.cfg.price[k], 0))}</button></div></div>`;
  if (pos.st === 'qris') { const ok = s.t - pos.t > 8; return `<div class="sec"><h2>Bayar QRIS</h2><div class="row big"><span>Tagihan</span><span>${rp(tot)}</span></div><p class="say">${ok ? `Notifikasi: ${rp(tot)} masuk` : 'Menunggu notifikasi pembayaran…'}</p><button class="main" data-f="ok" data-act="fin" ${ok ? '' : 'disabled'}>Uang sudah masuk</button><small>Cek notifikasi di HP Anda, jangan hanya layar pembeli.</small></div>`; }
  const need = g.cash - tot, cash = [50000, 20000, 10000, 5000, 2000, 1000];
  return `<div class="sec"><h2>Bayar tunai</h2><div class="row"><span>Tagihan</span><b>${rp(tot)}</b></div><div class="row"><span>Uang pembeli</span><b>${rp(g.cash)}</b></div>${need ? `<div class="row big"><span>Kembalian Anda</span><span>${rp(pos.given)}</span></div><div class="cash">${cash.map(c => `<button data-f="c${c}" data-act="cash" data-v="${c}">${c / 1000}.000</button>`).join('')}</div>` : '<p class="say">Uang pas</p>'}${pos.bad ? `<p class="bad">${pos.bad}</p>` : ''}<div class="btns">${need ? '<button data-act="clr">Ulangi</button>' : ''}<button class="main" data-f="ok" data-act="fin">${need ? 'Serahkan kembalian' : 'Terima'}</button></div></div>`;
}
const racik = () => `<div class="sec"><h2>Racik ${daftar(brew.l.map(x => x.k))}</h2><p class="soft">Ketuk sesuai urutan: ${STEPS[brew.k].join(' → ')}</p><div class="sec">${brew.opt.map(i => `<button data-f="s${i}" data-act="step" data-i="${i}" ${i < brew.i ? 'disabled' : ''}>${STEPS[brew.k][i]}</button>`).join('')}</div>${brew.err ? '<p class="bad">Urutannya terbalik, coba lagi.</p>' : ''}</div>`;

/* ---- bilah bawah ---- */
function cams() { $('cams').innerHTML = CAMS.map(([k, n]) => `<button data-act="cam" data-k="${k}" aria-pressed="${G.view === k}">${n}</button>`).join(''); }
function dock() {
  const s = G.sim, main = mode === 'play'; if (geser) return $('dock').hidden = true; $('dock').hidden = false;
  $('dock').innerHTML = `<button data-act="pause" aria-label="${G.paused ? 'Lanjutkan' : 'Jeda'}">${G.paused ? 'Lanjut' : 'Jeda'}</button>${main && s.phase !== 'done' ? '<button class="kecil" data-act="daftar">Daftar tugas</button>' : ''}<button data-act="alami" aria-pressed="${alami}">Alami</button>${(main ? [1] : [1, 6, 20, 60]).map(v => `<button data-act="speed" data-v="${v}" aria-pressed="${!alami && G.speed === v}">${v}×</button>`).join('')}${main && s.phase !== 'done' ? `<button data-act="pandang" aria-pressed="${!!(jual && jual.mata)}">Pandangan mata</button><button data-act="jalan" aria-pressed="${!!(jual && jual.selalu)}">Jalan otomatis</button>` : ''}<span class="grow"></span>${s.phase === 'done' ? '<button class="main" data-act="rep">Laporan</button>' : main ? '<button data-act="tonton">Tonton saja</button>' : `<button class="blue" data-act="ambil">Jadi penjual</button><button data-act="skip">${s.phase === 'setup' ? 'Lewati ke buka' : 'Lewati ke laporan'}</button>`}<button data-act="mute" aria-pressed="${muted}">Senyap</button><button data-act="set">Atur</button>`;
}
const setSpeed = v => { G.speed = v; alami = false; }, laju = s => geser || !mode || !alami ? 0 : mode === 'play' ? KT.lajuMain(s, A.some(a => !nyaris(s, a))) : KT.lajuAlami(s);

/* ---- aturan main ---- */
function lepasKendali() { if (jual) { jual.selesai(); jual = null; G.kontrol = null; } for (const i of ['aksi', 'tuas', 'bantu', 'label']) $(i).hidden = true; $('app').classList.remove('jual'); bukaPanel(false); sigA = ''; }
function ambilKendali() {
  const s = G.sim, w = s.workers[0]; s.play = true; s.auto = false; w.kendali = true; w.otomatis = 0; jual = new KT.Penjual(G, { aksi: i => { if (jual.dekat && jual.dekat[i]) kerjakan(jual.dekat[i].id); }, pandang: () => ACT.pandang(), otomatis: () => ACT.jalan(), ubah: () => { dock(); panel(true); } }); jual.yaw = w.h; G.kontrol = jual;
  $('aksi').hidden = false; $('tuas').hidden = !sentuh; $('bantu').hidden = false; $('app').classList.add('jual'); alami = true; $('c').focus({ preventScroll: true });
}
function begin(m, lanjut) {
  audio(); lepasKendali(); if (geser) tutupTata(); mode = m; pos = brew = null; sig = ''; A = []; { const s = new KT.Sim(cfg, { play: m === 'play' && !lanjut, seed: lanjut ? lanjut.benih : undefined }); if (lanjut) { let n = 0; while (s.t < lanjut.t && s.phase !== 'done' && n++ < 2e5) s.step(.5); s.ev.length = 0; } G.sim = s; } G.paused = false; setSpeed(20);
  $('start').hidden = true; for (const i of ['hud', 'dock']) $(i).hidden = false; $('cams').hidden = m === 'play'; $('app').classList.remove('wide'); if (m === 'play') ambilKendali(); else G.setView('depan'); cams(); dock(); hud(); panel(true);
}
function preview() { mode = null; const s = new KT.Sim(cfg, { seed: 5 }); while (s.t < 7.62 * 3600) s.step(.5); s.ev.length = 0; G.sim = s; setSpeed(1); G.paused = false; }
/* pekerjaan pemain diserahkan ke simulasi: kedai berjalan sendiri lagi */
function serahkan() { const s = G.sim, w = s.workers[0]; s.lepas(); s.auto = true; s.play = false; w.kendali = false; w.jalan = false; s.tickets.forEach(t => t.items.forEach(i => { i.player = false; i.tahan = false; })); pos = brew = null; lepasKendali(); }
function skip() {
  const s = G.sim; let n = 0; if (mode === 'play') serahkan();
  if (s.phase === 'setup') while (s.phase === 'setup' && n++ < 2e5) s.step(.5); else while (s.phase !== 'done' && n++ < 2e5) s.step(.5);
  const keep = s.ev.filter(e => ['open', 'done'].includes(e.type)).slice(-1); s.ev.length = 0; events(keep); panel(true); hud(); dock();
}

/* ---- atur letak perabot ---- */
const ukuran = [];
function bukaTata() { audio(); lepasKendali(); mode = 'geser'; pos = brew = null; sig = ''; hitung = null; $('start').hidden = true; $('hud').hidden = $('cams').hidden = true; $('app').classList.remove('wide'); $('app').classList.add('tata'); if (bub) { bub.remove(); bub = null; } G.paused = false; setSpeed(1); G.setView('atas', true); geser = new KT.Geser(G, cfg, { ubah: () => { if (geser) { tandai(); panel(true); } } }); G.kontrol = geser; $('dock').hidden = true; tandai(); panel(true); }
function tutupTata() { geser.selesai(); geser = null; hitung = null; G.kontrol = null; ukuran.splice(0).forEach(u => u.el.remove()); $('app').classList.remove('tata'); }
const KET = { 'Teras ke tempat memesan': 'Jalan masuk', 'Tempat memesan ke meja dalam': 'Ke meja dalam', 'Bar ke teras (staf)': 'Staf ke teras', 'Bar ke bak cuci': 'Bar ke bak cuci' }, cukup = l => l >= KT.LEBAR - .005;
function tandai() { ukuran.splice(0).forEach(u => u.el.remove()); for (const j of geser.jalan) { if (j.x == null) continue; const el = document.createElement('div'); el.className = 'ukur' + (cukup(j.l) ? '' : ' sempit'); el.textContent = Math.round(j.l * 100) + ' cm'; $('fx').append(el); ukuran.push({ el, p: [j.x, .2, j.z] }); } }
function ukur() { const bar = $('stage').clientWidth; for (const u of ukuran) { const q = G.project(...u.p); u.el.style.transform = q ? `translate(${Math.min(bar - 60, q[0])}px,${q[1]}px) translate(-50%,-50%)` : 'translate(-999px,0)'; u.el.style.opacity = geser.seret ? .25 : 1; } }
function panelTata() {
  const f = geser.f(), J = f && KT.JENIS[f.j], salah = geser.masalah.filter(p => !p.ringan), ringan = geser.masalah.filter(p => p.ringan), D = geser.dampak, koma = (v, n = 1) => v.toFixed(n).replace('.', ','), unik = [...new Set(salah.map(p => p.n))];
  const baris = (n, a, b, sat, kecilBaik = 1, des = 0) => { const beda = b - a, sama = Math.abs(beda) < (des ? .15 : 1); return `<tr><th scope="row">${n}</th><td>${koma(a, des)}${sat}</td><td class="${sama ? '' : (beda < 0) === !!kecilBaik ? 'naik' : 'turun'}">${koma(b, des)}${sat}</td></tr>`; };
  return `<div class="sec"><h2>Atur letak perabot</h2><p class="soft">Seret perabot di gambar. Seret lantai untuk menggeser pandangan.</p></div>
  <div class="sec">${f ? `<h3>${J.n}${f.j === 'payung' ? `, ${f.n} kursi` : ''}</h3><div class="btns"><button data-f="putar" data-act="putar">Putar${sentuh ? '' : ' (R)'}</button>${f.j === 'payung' ? `<button data-f="n3" data-act="nkursi" data-v="3" aria-pressed="${f.n === 3}">3 kursi</button><button data-f="n4" data-act="nkursi" data-v="4" aria-pressed="${f.n === 4}">4 kursi</button>` : ''}</div><div class="btns empat">${[['Kiri', -1, 0], ['Kanan', 1, 0], ['Belakang', 0, -1], ['Depan', 0, 1]].map(([n, x, z]) => `<button data-f="g${n}" data-act="dorong" data-x="${x}" data-z="${z}">${n}</button>`).join('')}</div><small>Tiap ketukan bergeser 5 cm.</small>` : '<p class="say">Pilih perabot dulu di gambar.</p>'}</div>
  <div class="sec"><h3>${salah.length ? 'Perlu dibetulkan' : 'Lebar jalan'}</h3>${salah.length ? `<ul class="list">${unik.slice(0, 6).map(n => `<li><span class="bad">${n}</span></li>`).join('')}</ul>` : `<ul class="list">${geser.jalan.map(j => `<li><span>${KET[j.n] || j.n}</span><b class="${cukup(j.l) ? '' : 'bad'}">${j.l > 3 ? 'lega' : Math.round(j.l * 100) + ' cm'}</b></li>`).join('')}</ul><small>Kursi roda butuh paling sedikit 92 cm.${geser.jalan.some(j => !cukup(j.l)) ? ' Yang merah kurang dari itu.' : ''}</small>`}${ringan.map(p => `<p class="soft">${p.n}.</p>`).join('')}</div>
  <div class="sec"><h3>Dampaknya pada jualan</h3>${D ? `<table class="banding"><thead><tr><th></th><th>Awal</th><th>Susunan ini</th></tr></thead><tbody>${baris('Staf berjalan per hari', D.awal.jalan, D.ini.jalan, ' m')}${baris('Antre sampai pesanan tiba', D.awal.tunggu / 60, D.ini.tunggu / 60, ' mnt', 1, 1)}${baris('Batal karena kursi penuh', D.awal.kursi, D.ini.kursi, ' org', 1, 1)}${baris('Semua yang batal', D.awal.batal, D.ini.batal, ' org', 1, 1)}${baris('Kursi kena matahari', D.awal.panas, D.ini.panas, '', 1, 1)}</tbody></table><small>Rata-rata ${D.hari} hari simulasi dengan ${cfg.pelanggan} calon pembeli dan ${1 + cfg.staf} orang staf. Kedua susunan memakai hari yang sama.</small>` : hitung != null ? `<div class="kerja"><span>Menghitung ${Math.round(hitung * 100)}%</span><div><u style="width:${hitung * 100}%"></u></div></div>` : `<button data-f="dampak" data-act="dampak" ${geser.sah ? '' : 'disabled'}>Bandingkan dengan susunan awal</button>`}</div>
  <div class="sec"><button class="main" data-f="pakai" data-act="pakai" ${geser.sah ? '' : 'disabled'}>Pakai susunan ini</button><div class="btns"><button data-f="urung" data-act="urung" ${geser.riwayat.length ? '' : 'disabled'}>Urungkan</button><button data-f="semula" data-act="semula">Susunan awal</button><button data-act="keluar">Batal</button></div></div>`;
}
function awalLagi() { tokoh(); $('start').hidden = false; $('app').classList.add('wide'); $('dock').hidden = $('hud').hidden = $('cams').hidden = true; preview(); G.setView('awal', true); }
const shake = b => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); tone(180, .2, .06); };
const ACT = {
  auto: () => begin('auto'), play: () => begin('play'), again: () => { $('rep').close(); begin(mode === 'play' ? 'play' : 'auto'); },
  geser: () => { if ($('cfg').open) $('cfg').close(); if ($('rep').open) $('rep').close(); bukaTata(); }, putar: () => geser.putarTerpilih(), nkursi: b => geser.kursi(+b.dataset.v), dorong: b => geser.dorong(b.dataset.x * .05, b.dataset.z * .05), urung: () => geser.urung(), semula: () => geser.semula(), keluar: () => { tutupTata(); awalLagi(); },
  dampak: async () => { hitung = 0; panel(true); const g = geser; await g.hitung(8, q => { hitung = q; }); hitung = null; if (geser === g) panel(true); },
  pakai: () => { const a = geser.isi.map(f => ({ ...f })), sama = JSON.stringify(a) === JSON.stringify(KT.SUSUNAN); if (sama) delete cfg.susun; else cfg.susun = a; try { sama ? localStorage.removeItem(KEYT) : localStorage.setItem(KEYT, JSON.stringify(a)); } catch (e) {} tutupTata(); awalLagi(); },
  aksi: b => kerjakan(b.dataset.id), lepas: () => { G.sim.lepas(); pos = brew = null; bukaPanel(false); tugas(G.sim); panel(true); }, tutup: () => { if (pos || brew) return ACT.lepas(); bukaPanel(false); }, daftar: () => { bukaPanel(!buka); panel(true); }, pandang: () => { jual.ganti(); dock(); }, jalan: b => { const w = G.sim.workers[0]; if (w.tuju && b && b.closest('#aksi')) w.otomatis = 1; else { jual.selalu = !jual.selalu; if (jual.selalu && w.q.length) w.otomatis = 2; } dock(); },
  tonton: () => { serahkan(); mode = 'auto'; alami = true; $('cams').hidden = false; G.setView('depan'); cams(); dock(); panel(true); }, ambil: () => { mode = 'play'; $('cams').hidden = true; ambilKendali(); dock(); panel(true); }, alami: () => { alami = true; G.paused = false; dock(); }, saya: b => { cfg.saya = b.dataset.v; simpanCfg(); tokoh(); if (!mode) preview(); }, set: settings, rep: report, skip,
  cam: b => { G.setView(b.dataset.k); cams(); }, pause: () => { G.paused = !G.paused; dock(); }, speed: b => { setSpeed(+b.dataset.v); G.paused = false; dock(); }, mute: () => { muted = !muted; dock(); },
  add: b => { pos.cart.push(b.dataset.k); pos.bad = ''; tone(700, .06, .03); panel(true); }, clr: () => { pos.cart = []; pos.given = 0; pos.bad = ''; panel(true); },
  ok: () => { const a = pos.cart.slice().sort().join(), g = pos.g; if (a !== g.order.slice().sort().join()) { pos.err++; pos.bad = 'Belum sama dengan pesanan. Cek jumlah dan menunya.'; return panel(true); } G.sim.playerOrder(); pos.st = g.qris ? 'qris' : 'cash'; pos.t = G.sim.t; pos.bad = ''; panel(true); },
  cash: b => { pos.given += +b.dataset.v; pos.bad = ''; tone(500, .06, .03); panel(true); },
  fin: () => { const g = pos.g, need = g.cash - G.sim.total(g); if (pos.st === 'cash' && pos.given !== need) { pos.err++; pos.bad = pos.given < need ? 'Kembaliannya kurang.' : 'Kembaliannya kelebihan.'; pos.given = 0; return panel(true); } const e = pos.err; pos = null; G.sim.playerPaid(e); bukaPanel(false); panel(true); },
  step: b => { if (+b.dataset.i !== brew.i) { brew.err++; shake(b); return panel(true); } brew.i++; tone(600 + brew.i * 90, .08, .03); if (brew.i === STEPS[brew.k].length) { const q = brew; brew = null; G.sim.playerStart(q.l, q.err); bukaPanel(false); } panel(true); },
  x: b => b.closest('dialog').close(), save: () => { if (!$('fcfg').reportValidity()) return; readCfg(); $('cfg').close(); G.refresh(); mode === 'play' || mode === 'auto' ? begin(mode) : preview(); }, reset: () => { Object.assign(cfg, structuredClone(KT.DEFAULTS)); fillCfg(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b); });
document.addEventListener('keydown', e => { if (e.code === 'Space' && mode && (e.target === document.body || e.target === $('c')) && !geser) { e.preventDefault(); ACT.pause(); } });

/* ---- laporan ---- */
function report() {
  const r = G.sim.report(), c = G.sim.cfg, mx = Math.max(r.rev, 1), bar = (n, v, m, h, t) => `<div class="bar ${h ? 'hot' : ''}"><span>${n}</span><div><u style="width:${Math.max(0, v / m * 100)}%"></u></div><b>${t ?? rp(v)}</b></div>`;
  const hm = Math.max(...r.hour, 1), items = Object.entries(r.items).sort((a, b) => b[1] - a[1]), im = items[0]?.[1] || 1, lost = Object.entries(r.lost).sort((a, b) => b[1] - a[1]), tips = [];
  if (r.peakMotor > 4) tips.push(`Motor terbanyak ${r.peakMotor} sekaligus, sedangkan petak Anda hanya 4. Sebanyak ${r.peakMotor - 4} motor memakai lahan depan kios sebelah, jadi perlu izin tetangga.`); else tips.push(`Motor terbanyak ${r.peakMotor} sekaligus, masih cukup di 4 petak depan kios Anda.`);
  tips.push(`Kursi paling ramai terisi ${r.peakSeat} dari ${r.kursi}.`); tips.push(`Anda dan karyawan berjalan total ${r.jalan < 995 ? Math.round(r.jalan) + ' meter' : (r.jalan / 1000).toFixed(1).replace('.', ',') + ' km'} hari ini. Coba ubah susunannya di Atur letak perabot.`); if (r.lost['Kursi penuh']) tips.push(`${r.lost['Kursi penuh']} orang batal karena kursi penuh. Menu bungkus bisa menampung sebagian dari mereka.`);
  const jp = r.panasJam.indexOf(Math.max(...r.panasJam)); if (r.panasJam[jp] >= 1) tips.push(`Paling panas pukul ${jam((6 + jp) * 3600)}–${jam((7 + jp) * 3600)}: rata-rata ${r.panasJam[jp].toFixed(0)} dari ${r.kursi} kursi kena matahari langsung${c.tirai ? ', walau tirai sudah turun' : '. Bandingkan dengan tirai gulung di Atur'}.`);
  if (r.bep) tips.push(`Dengan laba kotor rata-rata ${rp(r.perOrang)} per orang, biaya tetap harian tertutup setelah ${r.bep} pembeli.`);
  $('rep').innerHTML = `<div class="head"><p>Hasil hari ini, ${esc(c.nama)}</p><h2 id="repT">${r.bersih >= 0 ? 'Laba' : 'Rugi'} ${rp(Math.abs(r.bersih))}</h2><p>Dari ${r.cust} pembeli dan ${r.trx} transaksi. Belum termasuk upah Anda sendiri, modal awal, bahan terbuang, dan pajak.</p></div>
  <div class="body"><div><h3>Uang hari ini</h3>${bar('Omzet', r.rev, mx)}${bar('Modal bahan', r.hpp, mx, 1, '−' + rp(r.hpp))}${bar('Sewa kios', r.sewa, mx, 1, '−' + rp(r.sewa))}${bar(`Gaji ${c.staf} orang`, r.gaji, mx, 1, '−' + rp(r.gaji))}${bar('Listrik, gas, air', r.util, mx, 1, '−' + rp(r.util))}${bar(r.bersih >= 0 ? 'Laba' : 'Rugi', Math.abs(r.bersih), mx, r.bersih < 0)}</div>
  <div class="kpi"><div><b>${lama(r.wait)}</b><small>rata-rata antre sampai pesanan tiba</small></div><div><b>${r.rating.toFixed(1).replace('.', ',')}/5</b><small>kepuasan pembeli</small></div><div><b>${rp(r.cust ? r.rev / r.cust : 0)}</b><small>belanja per orang</small></div><div><b>${r.rev ? Math.round(r.qris / r.rev * 100) : 0}%</b><small>omzet lewat QRIS</small></div></div>
  <div class="two"><div><h3>Omzet per jam</h3>${r.hour.map((v, i) => bar(`${jam((6 + i) * 3600)}–${jam((7 + i) * 3600)}`, v, hm)).join('')}</div><div><h3>Menu terjual</h3>${items.map(([k, n]) => bar(M[k].s, n, im, 0, n + ' porsi')).join('') || '<p>Belum ada.</p>'}</div></div>
  <div><h3>Kursi yang kena matahari langsung, dari ${r.kursi}</h3>${r.panasJam.map((v, i) => bar(`${jam((6 + i) * 3600)}–${jam((7 + i) * 3600)}`, v, r.kursi, 1, v.toFixed(1).replace('.', ',') + ' kursi')).join('')}</div>
  <div class="two"><div><h3>Yang perlu diperhatikan</h3><ul class="list">${tips.map(t => `<li><span>${t}</span></li>`).join('')}</ul></div><div><h3>Pembeli yang batal: ${r.lostN} orang</h3>${lost.length ? `<ul class="list">${lost.map(([k, n]) => `<li><span>${k}</span><b>${n}</b></li>`).join('')}</ul>` : '<p class="soft">Semua yang datang terlayani.</p>'}</div></div>
  <p class="soft">Ini hasil simulasi satu hari, bukan ramalan. Jumlah pembeli dan pilihan menu adalah asumsi yang bisa Anda ganti di Atur.</p></div>
  <div class="foot"><button data-act="x">Kembali ke kedai</button><button data-act="set">Ubah angka</button><button class="main" data-act="again">Ulang hari baru</button></div>`;
  if (!$('rep').open) $('rep').showModal(); $('rep').scrollTop = 0;
}

/* ---- pengaturan ---- */
const F = [['nama', 'Nama kedai', 'text', 'Muncul di papan nama'], ['pelanggan', 'Calon pembeli per hari', 'number', 'Asumsi. Coba 20, 50, 120', 1, 200], ['staf', 'Karyawan selain Anda', 'number', '1 sampai 3', 1, 3], ['qris', 'Pembeli yang pakai QRIS (%)', 'number', 'Asumsi', 0, 100], ['sewa', 'Sewa kios per tahun (Rp)', 'number', 'Belum diketahui. Ini angka sementara', 0], ['gaji', 'Gaji per karyawan per bulan (Rp)', 'number', 'UMK Demak 2027', 0], ['hari', 'Hari buka per bulan', 'number', 'Asumsi', 1, 31], ['util', 'Listrik, gas, air per hari (Rp)', 'number', 'Asumsi', 0]];
function settings() {
  if ($('rep').open) $('rep').close(); G.paused = true; if (mode) dock();
  $('cfg').innerHTML = `<div class="head"><h2 id="cfgT">Atur kedai</h2><p>Ganti dengan angka nyata Anda supaya labanya mendekati keadaan sebenarnya.</p></div><form id="fcfg" class="body"><div class="fields">${F.map(([k, n, t, h, a, b]) => `<label for="f-${k}">${n}<input id="f-${k}" type="${t}" ${t === 'text' ? 'maxlength="26"' : `inputmode="numeric" step="1" min="${a}" ${b ? `max="${b}"` : ''}`} required><small>${h}</small></label>`).join('')}
  <label for="f-tirai">Peneduh teras pagi<select id="f-tirai"><option value="0">Payung saja</option><option value="1">Payung dan tirai gulung</option></select><small>Tirai di sisi depan dan tenggara teras</small></label><label for="f-bulan">Matahari bulan<select id="f-bulan"><option value="0">Hari ini</option><option value="3">Maret</option><option value="6">Juni</option><option value="9">September</option><option value="12">Desember</option></select><small>Arah matahari berubah sepanjang tahun</small></label><label for="f-spill">Parkir di depan kios sebelah<select id="f-spill"><option value="1">Boleh</option><option value="0">Tidak boleh</option></select><small>Petak Anda sendiri muat 4 motor</small></label></div>
  <table><thead><tr><th>Menu</th><th>Harga jual</th><th>Modal bahan</th></tr></thead><tbody>${Object.keys(M).map(k => `<tr><td>${M[k].s}</td><td><input id="f-p-${k}" aria-label="Harga jual ${M[k].s}" type="number" inputmode="numeric" min="0" step="1" required></td><td><input id="f-h-${k}" aria-label="Modal bahan ${M[k].s}" type="number" inputmode="numeric" min="0" step="1" required></td></tr>`).join('')}</tbody></table>
  <div><h3>Dari mana angka awalnya</h3><ul class="src"><li>Gaji: <a href="https://www.detik.com/jateng/bisnis/d-8770599/daftar-umk-2027-kota-semarang-dan-sekitarnya">UMK Demak 2027 Rp3.489.893 (detikJateng)</a>. UMK 2026 <a href="https://www.detik.com/jateng/bisnis/d-8276274/umk-demak-2026-naik-jadi-rp-3-1-juta">Rp3.122.805</a>.</li><li>Sewa: tarif kios di bekas Terminal Bintoro belum diketahui. Angka awal memakai iklan ruko termurah yang ditemukan di Kabupaten Demak, dari <a href="https://www.pinhome.id/sewa/jawa-tengah/kab-demak/durasi/tahunan/properti">Rp16 juta</a> sampai Rp125 juta per tahun.</li><li>Lokasi: terminal <a href="https://regional.kompas.com/read/2026/04/07/145259378/terminal-bus-bintoro-demak-tutup-permanen-pos-penjagaan-kini-dibongkar">tutup sejak 1 April 2026 (Kompas)</a>. Letak jalan dan panjang deretan sekitar 40 m diukur dari citra peta. Bentuk kios dan atap merah mengikuti foto, digambar dalam keadaan jadi. Penyewa kios lain, detail rumah, dan pohon hanya contoh.</li><li>Matahari dihitung untuk titik lokasi, dengan kios menghadap Jl. Diponegoro. Teduh dari pohon dan bangunan seberang tidak dihitung.</li><li>Cara seduh: <a href="https://www.fimela.com/food/read/6014627/resep-kopi-ala-kopitiam">2 sdm robusta, 200 ml air 90–95°C, 2–3 menit, saring kain, 2 sdm kental manis (Fimela)</a>.</li><li>Petak motor 0,75×2 m: <a href="https://eprints.upj.ac.id/id/eprint/14424/9/9.%20BAB%20II.pdf">pedoman Ditjen Perhubungan Darat, dikutip skripsi UPJ</a>.</li><li>QRIS: biaya 0% untuk usaha mikro sampai Rp500.000 per transaksi, <a href="https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-QRIS.aspx">Bank Indonesia</a>.</li><li>Harga jual, modal bahan, jumlah pembeli, jam ramai, lama duduk, dan pilihan menu adalah asumsi. Harga kedai di Demak belum ditemukan.</li><li>Lebar jalan paling sedikit 92 cm untuk kursi roda: <a href="https://dcktrp.jakarta.go.id/website-admin/storage/ppid/informasi_publik/Buku%20Saku%20Disabilitas%20Edisi%202%20-%20Ebook.pdf">buku saku Pemprov DKI Jakarta</a>.</li><li>Karakter dan rekaman gerak orang: <a href="https://github.com/microsoft/Microsoft-Rocketbox">Microsoft Rocketbox</a>, lisensi MIT. Wajah dan penampilannya hanya contoh.</li></ul></div></form>
  <div class="foot"><button data-act="reset">Kembalikan awal</button><button data-act="x">Batal</button><button class="main" data-act="save">Simpan dan mulai hari baru</button></div>`;
  fillCfg(); $('cfg').showModal(); $('cfg').scrollTop = 0;
}
$('cfg').addEventListener('close', () => { G.paused = false; tokoh(); if (mode && !geser) dock(); });
function fillCfg() { F.forEach(([k]) => $('f-' + k).value = cfg[k]); $('f-tirai').value = cfg.tirai; $('f-bulan').value = cfg.bulan; $('f-spill').value = cfg.spill; for (const k in M) { $('f-p-' + k).value = cfg.price[k]; $('f-h-' + k).value = cfg.hpp[k]; } }
function readCfg() { F.forEach(([k, , t]) => cfg[k] = t === 'text' ? $('f-' + k).value.trim() || KT.DEFAULTS.nama : +$('f-' + k).value); cfg.tirai = +$('f-tirai').value; cfg.bulan = +$('f-bulan').value; cfg.spill = +$('f-spill').value; for (const k in M) { cfg.price[k] = +$('f-p-' + k).value; cfg.hpp[k] = +$('f-h-' + k).value; } simpanCfg(); }
const simpanCfg = () => { const { susun, ...c } = cfg; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} };
const tokoh = () => { document.querySelectorAll('[data-act=saya]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cfg.saya)); $('susunan').hidden = !cfg.susun; };
$('cfg').addEventListener('submit', e => { e.preventDefault(); ACT.save(); });

/* ---- tuas jalan di layar sentuh ---- */
function tuasHP() {
  const t = $('tuas'), k = t.firstElementChild; let id = null; const set = e => { const r = t.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .72), y = (e.clientY - r.top - R) / (R * .72); const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } k.style.transform = `translate(${x * R * .62}px,${y * R * .62}px)`; if (jual) jual.tuas = [x, -y]; };
  t.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; t.setPointerCapture(id); set(e); }); t.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); }); const up = e => { if (e.pointerId !== id) return; id = null; k.style.transform = ''; if (jual) jual.tuas = [0, 0]; }; t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up); t.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---- halaman dimuat ulang karena ada versi baru: lanjut dari jam yang sama ---- */
const isian = () => [...document.querySelectorAll('#fcfg input, #fcfg select')].filter(e => e.id);
const keadaan = () => G ? { mode, benih: G.sim.benih, t: G.sim.t, alami, laju: G.speed, view: G.view, isi: geser ? geser.isi : null, draf: $('cfg').open ? isian().map(e => [e.id, e.value]) : null } : {};
function lanjutkan(d) {
  if (!d) return; try {
    if (d.mode === 'auto' || d.mode === 'play') { begin(d.mode, d); if (d.mode === 'auto') { G.setView(d.view, true); if (d.alami) ACT.alami(); else ACT.speed({ dataset: { v: d.laju } }); } if (G.sim.phase === 'done') events([{ type: 'done' }]); cams(); dock(); }
    else if (d.mode === 'geser' && Array.isArray(d.isi)) { bukaTata(); geser.isi = d.isi; geser.bangun(); }
    if (d.draf) { ACT.set(); const E = isian(); for (const [k, v] of d.draf) { const e = E.find(x => x.id === k); if (e) e.value = v; } }
  } catch (e) { console.error(e); }
}

/* ---- mulai ---- */
setTimeout(async () => {
  try { await Promise.race([Promise.all(['40px "Alfa Slab One"', '40px "Archivo Black"', '700 40px "Be Vietnam Pro"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  const N = KT.DAFTAR_ORANG, U = KT.ORANG_UTAMA; if ((await KT.muatOrang(N.slice(0, U), 'orang/', q => { $('loadmsg').textContent = `Memanggil karyawan dan pembeli… ${Math.round(q * 100)}%`; })).includes(false)) { $('loadmsg').textContent = 'Berkas orang gagal dimuat. Periksa koneksi, lalu muat ulang halaman ini.'; return; }
  try { G = KT.G = KT.start($('c'), cfg, { frame, events, laju }); } catch (e) { console.error(e); $('loadmsg').textContent = 'Perangkat ini tidak bisa menampilkan 3D (WebGL). Coba Chrome atau Safari versi terbaru.'; return; }
  $('bantu').innerHTML = sentuh ? 'Tuas kiri untuk berjalan. Geser layar untuk menoleh. Tombol di kanan untuk bekerja.' : '<b>W A S D</b> berjalan, <b>Shift</b> lari<br>Seret tetikus untuk menoleh<br><b>E</b> kerjakan, <b>V</b> ganti pandangan'; tokoh(); tuasHP(); preview(); G.go(); KT.muatOrang(N.slice(U), 'orang/').then(() => { for (const n of N) if (n !== 'gerak' && KT.orangSiap(n)) KT.siapkanOrang(n, G.M); }); $('load').hidden = true; $('start').hidden = false; document.fonts?.ready.then(() => G.refresh());
  const h = window.claude?.hot; h?.snapshot?.(keadaan); if (h?.ready) h.ready(lanjutkan); else lanjutkan(h?.data);
}, 30);
}
