/* Menyambungkan simulasi ke layar 3D: kamera, sinkronisasi, lalu lintas, putaran gambar. */
(function () {
'use strict';
const T = THREE, KT = window.KT, PI = Math.PI, Y = .15, gy = KT.gy, tegak = KT.tegak, { sin, cos, min, max, abs, hypot, atan2, exp, floor } = Math;
const belok = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k, SY = new T.Vector3(0, 1, 0);
const bulat = (stops) => new T.CanvasTexture(KT.B.canvas(64, 64, (c, w) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([p, s]) => q.addColorStop(p, s)); c.fillStyle = q; c.fillRect(0, 0, w, w); }));

/* Laju "alami": pelan saat ada orang yang bergerak atau dilayani, cepat saat kedai sepi. */
const TAMU = new Set(['tarikKursi', 'dorongKursi', 'turun', 'naik', 'geser', 'turunMotor', 'naikMotor', 'helmLepas', 'helmPakai', 'terimaBungkus', 'diMotor']);
const ANGKUT = new Set(['pintu', 'payung', 'angkat', 'turunkan', 'atur', 'tirai', 'saklar', 'ambilCeret']);
KT.lajuAlami = s => {
  const w = s.workers, sibuk = a => a.q.length && !a.santai;
  if (s.phase === 'setup' || s.phase === 'pack') return !w.some(sibuk) ? 40 : w.some(a => a.carry || ANGKUT.has(a.pose)) ? 3 : 12;
  if (s.phase === 'done') return 1;
  if ((s.queue[0] && s.queue[0].stage) || s.motors.some(m => m.st !== 'park') || s.people.some(p => !p.ride && (p.path.length || TAMU.has(p.pose))) || w.some(a => a.carry === 'nampan' || a.pose === 'saji' || a.pose === 'bungkus')) return 2;
  return w.some(sibuk) ? 5 : 25;
};

KT.start = function (canvas, cfg, hooks) {
  const low = min(innerWidth, innerHeight) < 560 || (navigator.hardwareConcurrency || 8) <= 4;
  const ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.ACESFilmicToneMapping; ren.localClippingEnabled = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, .08, 520), M = KT.B.makeMaterials(low), W = KT.buildWorld(scene, M, cfg, low), P = new KT.Panggung(scene, M, cfg);
  KT.bahanCelemek(M, cfg.nama); P.menuDi = W.menuDi;
  /* mutu gambar turun sendiri kalau perangkat kewalahan */
  const TIER = [[2, 3072, 1], [1.5, 2048, 1], [1, 1536, 1], [.8, 1024, 2], [.5, 512, 4]]; let tier = low ? 1 : 0, slow = 0, seen = 0;
  const setTier = n => { tier = max(0, min(TIER.length - 1, n)); const m = TIER[tier][1]; W.sun.shadow.mapSize.set(m, m); if (W.sun.shadow.map) { W.sun.shadow.map.dispose(); W.sun.shadow.map = null; } ren.shadowMap.autoUpdate = false; seen = slow = 0; };
  setTier(tier);
  const pm = new T.PMREMGenerator(ren), envS = new T.Scene(), envSky = new T.Mesh(W.sky.geometry, W.sky.material); envSky.frustumCulled = false; envS.add(envSky);
  const envG = new T.Mesh(new T.CircleGeometry(200, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xa09a8c })); envG.position.y = -4; envS.add(envG); let envT = null, envAlt = 99;

  /* ---------- kamera orbit ---------- */
  const VIEW = {
    awal: [[-1.5, .95, 2.4], 8.6, .5, 1.3], depan: [[.1, 1.1, 1.6], 9.2, .42, 1.33], teras: [[-.1, .85, 2.5], 5.4, .62, 1.22], meja: [[1.05, .95, 2.5], 2.6, 1.0, 1.2],
    dalam: [[1.35, 1.0, -2.0], 2.9, -.62, 1.22], penjual: [[.35, 1.32, -1.35], 1.2, -PI / 2, 1.4], dapur: [[-1.35, 1.2, -2.05], 2.75, 1.2, 1.17], atas: [[0, 0, -.1], 14, 0, .1], deret: [[-1, 1.4, 1.5], 27, -.5, 1.27], lokasi: [[5, 0, 4], 74, 0, .62]
  }, DEKAT = new Set(['penjual', 'dapur', 'dalam', 'meja']);
  const o = { t: new T.Vector3(...VIEW.depan[0]), r: 9.2, th: .42, ph: 1.33 }, g = { t: o.t.clone(), r: o.r, th: o.th, ph: o.ph }; let auto = true, view = 'awal', kontrol = null;
  const setView = (v, snap) => { view = v; const V = VIEW[v], a = cam.aspect; g.t.set(...V[0]); if (v === 'awal' && a < 1) g.t.set(.1, -.9, 2.2); g.r = V[1] * (a < 1 && !DEKAT.has(v) ? min(1.75, 1 / a * .95) : 1); g.th = V[2] + Math.round((o.th - V[2]) / (2 * PI)) * 2 * PI; g.ph = V[3]; if (snap) { o.t.copy(g.t); o.r = g.r; o.th = g.th; o.ph = g.ph; } };
  const ptr = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { if (kontrol && kontrol.turun && kontrol.turun(e)) return; canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); auto = false; pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    if (kontrol && kontrol.gerakPtr && kontrol.gerakPtr(e)) return; const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (kontrol && kontrol.putar && ptr.size === 1) return kontrol.putar(dx, dy);
    const pan = (dx, dy) => { const k = g.r * .0013, s = sin(g.th), c = cos(g.th); g.t.x += (-c * dx - s * dy) * k; g.t.z += (s * dx - c * dy) * k; g.t.x = max(-30, min(40, g.t.x)); g.t.z = max(-30, min(35, g.t.z)); };
    if (ptr.size === 1) { if (e.buttons & 2 || e.shiftKey) pan(dx, dy); else { g.th -= dx * .0055; g.ph = max(.08, min(1.53, g.ph - dy * .0045)); } }
    else { const [a, b] = [...ptr.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zum(pinch / d); pinch = d; if (!(kontrol && kontrol.putar)) pan(dx / 2, dy / 2); } });
  const zum = k => { if (kontrol && kontrol.zum) kontrol.zum(k); else g.r = max(1.0, min(90, g.r * k)); };
  const up = e => { if (kontrol && kontrol.naik) kontrol.naik(e); ptr.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); auto = false; zum(exp(e.deltaY * .001)); }, { passive: false });
  canvas.addEventListener('keydown', e => { if (kontrol) return; const k = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (k) { e.preventDefault(); g.th += k[0]; g.ph = max(.08, min(1.53, g.ph + k[1])); auto = false; } if (e.key === '+' || e.key === '=') zum(.9); if (e.key === '-') zum(1.1); });
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; ren.setPixelRatio(min(devicePixelRatio, TIER[tier][0])); ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!ptr.size && !kontrol) setView(view); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size(); setView('awal', true);
  const orbit = dt => { if (auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) g.th += cos(clock * .12) * .00045; const k = 1 - exp(-dt * 6); o.t.lerp(g.t, k); o.r += (g.r - o.r) * k; o.th += (g.th - o.th) * k; o.ph += (g.ph - o.ph) * k; cam.position.set(o.t.x + sin(o.th) * sin(o.ph) * o.r, max(.25, o.t.y + cos(o.ph) * o.r), o.t.z + cos(o.th) * sin(o.ph) * o.r); cam.up.set(0, 1, 0); cam.lookAt(o.t); };

  /* ---------- uap dan bayangan kontak ---------- */
  const sm = new T.SpriteMaterial({ map: bulat([[0, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, opacity: .2 }), steam = [], NU = low ? 40 : 84; for (let i = 0; i < NU; i++) { const s = new T.Sprite(sm); s.visible = false; scene.add(s); steam.push(s); }
  const bm = new T.MeshBasicMaterial({ map: bulat([[0, 'rgba(0,0,0,.5)'], [.5, 'rgba(0,0,0,.24)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), blobs = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), bm, 160); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);
  let nb = 0; const bM = new T.Matrix4(), bV = new T.Vector3(), bQ = new T.Quaternion(), bS = new T.Vector3(), blob = (x, y, z, sx, sz, h = 0) => { if (nb < 160) blobs.setMatrixAt(nb++, bM.compose(bV.set(x, y + .006, z), bQ.setFromAxisAngle(SY, h), bS.set(sx, 1, sz))); };

  /* ---------- lalu lintas latar ---------- */
  const traffic = [], RUTE = { // jalur kiri: masuk/keluar simpang Jl. Sultan Fatah tanpa berpotongan
    keluar: [[-105, 13.8], [20, 13.8], [25, 13], [28.6, 10.2], [30.4, 5], [30.6, -2], [30.6, -105]], masuk: [[31, 105], [31, 32], [29.8, 26], [27, 21.6], [22, 19.6], [14, 19.3], [-105, 19.3]], masuk2: [[31, 105], [31, 36], [29.4, 29], [26, 24.6], [20, 23], [-105, 23]],
    lurus: [[34.6, 105], [34.6, -105]], balik: [[41.4, -105], [41.4, 105]], balik2: [[45.6, -105], [45.6, 105]] }; for (const k in RUTE) RUTE[k] = KT.lintasan(RUTE[k]);
  /* pengendara latar: posenya dihitung sekali, lalu ikut motornya */
  const pengendara = (look, i) => { const l = new KT.Lakon(P, { id: 'x' + look, look, i, duduk: i, x: 0, z: i ? -.62 : -.27, h: 0, pose: 'ride', helm: true, d: {}, path: [], q: [] }); for (let k = 0; k < 9; k++) l.gambar(.2, 1); l.o.root.position.y = 0; l.o.rinci(2); return l; };
  const addT = (obj, rute, v, u, naik = []) => { scene.add(obj); const p = RUTE[rute]; traffic.push({ obj, p, v, s: p.len * u, h: null, naik }); }, motorT = (i, dua) => { const q = new T.Group(), n = [pengendara(100 + i * 31, 0)]; q.add(KT.motorMesh(M, i + 2)); if (dua) n.push(pengendara(301 + i * 17, 1)); n.forEach(l => q.add(l.o.root)); return [q, n]; };
  P.mulai(.02); [['keluar', 8.2, .1], ['masuk', 7.6, .35], ['keluar', 8.2, .62], ['masuk2', 8.4, .8], ['balik', 9.5, .3], ['lurus', 9, .7]].slice(0, low ? 4 : 6).forEach(([r, v, u], i) => { const [q, n] = motorT(i, i % 2); addT(q, r, v, u, n); });
  addT(KT.carMesh(M, 0, 0xe8e9ea), 'masuk', 7.6, .75); addT(KT.carMesh(M, 1, 0x2f3b4a), 'keluar', 8.2, .36); if (!low) { addT(KT.carMesh(M, 0, 0x8f1f28), 'balik2', 11, .15); addT(KT.carMesh(M, 0, 0x9aa3a8), 'lurus', 9, .25); addT(KT.carMesh(M, 1, 0xf0efe9), 'balik', 9.5, .75); }
  const lalin = dt => { for (const v of traffic) { v.s = (v.s + v.v * dt * min(kec, 1.6)) % v.p.len; const a = KT.along(v.p, v.s); v.h = v.h == null || v.s < 3 ? a.h : belok(v.h, a.h, min(1, dt * 5)); v.obj.position.set(a.x, 0, a.z); v.obj.rotation.y = v.h; if (v.naik.length) { const d = hypot(a.x - cam.position.x, a.z - cam.position.z); v.naik.forEach(l => l.o.rinci(d < 16 ? 1 : 2)); } } };

  /* ---------- pemain simulasi ---------- */
  let sim = null, clock = 0, speed = 1, kec = 1, paused = false, last = performance.now(), fps = 60, day = 1, nomor = 0; const V = new T.Vector3(), AK = new Map(), motors = new Map(), Q = new T.Quaternion(); P.orang = AK;
  const bersih = () => { for (const [, l] of AK) l.buang(); AK.clear(); for (const [, q] of motors) scene.remove(q); motors.clear(); };
  const lakon = a => { let l = AK.get(a.id); if (!l) { l = new KT.Lakon(P, a); AK.set(a.id, l); } l.no = nomor; return l; };
  const pasangSim = s => { sim = s; P.sim = s; envAlt = 99; bersih(); if (P.L !== s.L) { P.pasang(s.L); jejak.clear(); } const B = s.barang; B.meja.forEach((b, i) => b.m = P.meja[i]); B.kursi.forEach((b, i) => b.m = P.kursi[i]); B.payung.forEach((b, i) => { b.m = P.payung[i].g; b.top = P.payung[i].top; }); B.papan.m = P.f.papan.g; tulisPapan(); };
  const tulisPapan = () => { const t = P.f.papan && P.f.papan.tanda; if (t) { t.draw(t.c.getContext('2d'), t.c.width, t.c.height); t.t.needsUpdate = true; } };
  /* benda berpindah dengan halus ke tempat barunya */
  const jejak = new Set(), menuju = (m, x, y, z, h, dt) => { V.set(x, y, z); Q.setFromAxisAngle(SY, h); if (!jejak.has(m) || m.position.distanceToSquared(V) > 6) { jejak.add(m); m.position.copy(V); m.quaternion.copy(Q); return; } const e = 1 - exp(-dt * 11 * max(1, min(6, kec))); m.position.lerp(V, e); m.quaternion.slerp(Q, e); };
  /* sebagian isi grup digambar: gelas dan roti bertambah selama ditata */
  const sebagian = (gr, f) => { gr.visible = f > .02; for (const m of gr.children) { const n = m.geometry.index.count; m.geometry.setDrawRange(0, f >= .995 ? Infinity : floor(n * f / 3) * 3); } };
  const LEPAS = new Set(['walk', 'stand', 'tunggu']);
  /* orang yang berpapasan saling memberi jalan sedikit; dua penjual yang bekerja di tempat yang sama berdiri berjajar */
  const hindar = dt => {
    const L = []; for (const [, l] of AK) if (!l.a.ride && !l.a.seat) L.push(l); const e = min(1, dt * 7), batas = v => max(-.24, min(.24, v));
    for (const a of L) {
      const p = a.a, bebas = LEPAS.has(p.pose); let x = 0, z = 0;
      if (bebas && !p.kendali) { for (const b of L) { if (a === b) continue; const dx = a.x - b.x, dz = a.z - b.z, d = hypot(dx, dz); if (d < .5 && d > 1e-3) { const k = (.5 - d) * (LEPAS.has(b.a.pose) ? .6 : 1); x += dx / d * k; z += dz / d * k; } } x += a.ox * .8; z += a.oz * .8; }
      else if (!bebas && p.staff) for (const q of sim.workers) { if (q === p || LEPAS.has(q.pose) || cos(q.h - p.h) < .6) continue; const sx = -cos(p.h), sz = sin(p.h), dx = p.x - q.x, dz = p.z - q.z, t = dx * sx + dz * sz; if (hypot(dx, dz) < .5 && abs(t) < .48) { const k = (abs(t) > .03 ? Math.sign(t) : p.i > q.i ? 1 : -1) * (.48 - abs(t)) / 2; x += sx * k; z += sz * k; } }
      a.ox += (batas(x) - a.ox) * e; a.oz += (batas(z) - a.oz) * e;
    }
  };

  function sync(dt) {
    const w = sim.w, L = sim.L, B = sim.barang, bar = KT.TITIK.bar; nb = 0; nomor++; P.mulai(dt);
    // kios
    W.doors.forEach((d, i) => { const v = i === KT.MILIK ? w.door : max(0, min(1, (sim.t - [99, 9, 7.2, 8.5, 8, 0, 8.6, 7.7, 6.6, 99][i] * 3600) / 60)); d.position.y = Y + v * 2.55; });
    const dark = 1 - min(1, day * 1.15); M.lampu.emissiveIntensity = w.lamp ? 1.6 + dark * 1.4 : 0; W.lights[0].intensity = w.lamp * (4.2 + dark * 9); W.lights[1].intensity = w.lamp * dark * 5; W.menuMesh.material.emissiveIntensity = w.lamp * .35;
    const f = P.f; sebagian(f.bar.gelas, max(0, w.gelas)); f.bar.api.visible = !!w.flame; if (w.flame) f.bar.api.scale.y = 1 + .12 * sin(clock * 19); sebagian(f.layan.roti, max(0, w.roti)); f.layan.pos.visible = w.kas > .3;
    if (w.lamp && sim.phase !== 'setup') W.kipas.rotation.y += dt * 9; W.jam[0].rotation.x = sim.t / 43200 * 2 * PI; W.jam[1].rotation.x = sim.t / 3600 * 2 * PI;
    const dariAtas = kontrol ? kontrol.atas : o.ph < .75 && o.r > 5 && o.r < 30; W.roof.visible = W.kipas.visible = W.plafon.visible = !dariAtas; W.label.visible = !kontrol && o.ph < 1.05 && o.r > 40; W.setTirai(!!cfg.tirai, w.tirai); W.setShadow(kontrol ? 5 : o.r);
    // perabot teras: tersimpan, sedang dibawa (digambar pembawanya), atau terpasang
    B.meja.forEach((b, i) => { const t = L.meja[i], s = L.simpan.meja[i]; if (b.st === 'bawa') return jejak.add(b.m); b.st === 'out' ? menuju(b.m, t.x, Y, t.z, 0, dt) : menuju(b.m, s[0], Y, s[1], 0, dt); blob(b.m.position.x, Y, b.m.position.z, .95, .95); });
    P.kursi.forEach((m, i) => { const k = L.kursi[i], b = B.kursi[i], st = b ? b.st : 'out'; if (st === 'bawa') return jejak.add(m); if (st === 'in') { const s = L.simpan.kursi[i]; return menuju(m, s[0], Y + s[2] * .1, s[1] - s[2] * .012, 0, dt); } const t = L.meja[k.t], r = .64 + sim.seats[i].geser * k.tarik; menuju(m, t.x + cos(k.ang) * r, Y, t.z + sin(k.ang) * r, k.h, dt); blob(m.position.x, Y, m.position.z, .62, .62); });
    B.payung.forEach((b, i) => { const t = L.meja[i], s = L.simpan.payung[i], c = .1 + .9 * b.buka; b.top.scale.set(c, 1 + (1 - b.buka) * .9, c); b.top.position.y = -(1 - b.buka) * 2.15; if (b.st === 'bawa') return jejak.add(b.m); b.st === 'out' ? menuju(b.m, t.x, Y, t.z, 0, dt) : menuju(b.m, s[0], Y, s[1], 0, dt); });
    { const b = B.papan, p = L.f.papan, s = L.simpan.papan; if (b.st === 'bawa') jejak.add(b.m); else if (b.st === 'out') { menuju(b.m, p.x, Y, p.z, L.hadap(p), dt); blob(p.x, Y, p.z, .8, .6, L.hadap(p)); } else menuju(b.m, s[0], Y, s[1], 0, dt); }
    // motor
    for (const m of sim.motors) { let q = motors.get(m.id); if (!q) { q = KT.motorMesh(M, m.look); motors.set(m.id, q); scene.add(q); q.miring = m.st === 'park' ? .1 : 0; } q.no = nomor; q.miring += ((m.st === 'park' && !m.riders.some(p => p.ride || p.pose === 'diMotor' || p.pose === 'turunMotor') ? .1 : 0) - q.miring) * min(1, dt * 5); q.position.set(m.x, 0, m.z); q.rotation.set(0, m.h, q.miring); blob(m.x, 0, m.z, .7, 2.1, m.h); }
    for (const [id, q] of motors) if (q.no !== nomor) { scene.remove(q); motors.delete(id); }
    // orang
    for (const a of sim.workers) lakon(a);
    for (const a of sim.people) { if (a.ride) { const m = a.m, z = a.duduk ? -.62 : -.27; a.x = m.x + sin(m.h) * z; a.z = m.z + cos(m.h) * z; a.h = m.h; a.pose = 'ride'; a.d = { m }; } lakon(a); }
    for (const [id, l] of AK) if (l.no !== nomor) { l.buang(); AK.delete(id); }
    hindar(dt); const cx = cam.position.x, cy = cam.position.y - 1.9, cz = cam.position.z, jauh = low ? [4, 9] : [6, 14];
    for (const [, l] of AK) { l.barangku = false; const d = hypot(l.x - cx, max(0, cy - l.y), l.z - cz); l.o.rinci(d < jauh[0] ? 0 : d < jauh[1] ? 1 : 2); l.gambar(dt, l.a.kendali && l.a.jalan ? 1 : kec); l.o.root.visible = kontrol && kontrol.aku === l.a ? kontrol.tampak : d > .5; if (!l.a.ride) { const s = l.a.seat ? .72 : .56; blob(l.x, l.y, l.z, s, s); } }
    // helm yang ditinggal di motor
    for (const a of sim.people) if (a.m && !a.helm && !a.ride && a.pose !== 'helmLepas' && a.pose !== 'helmPakai') { const s = P.helmJok(a.m, a.duduk); tegak(P.helm(a.look), s[0], s[1], s[2], PI); }
    // hidangan di meja (yang sedang disantap digambar orangnya)
    const h = L.hadap(L.f.layan); sim.seats.forEach(s => { if (!s.items.length) return; const p = s.g && s.g.people.find(q => q.seat === s), l = p && AK.get(p.id); if (l && l.barangku) { s.items.forEach((i, j) => { if (i.left > .6 && i.k !== 'es' && KT.DRINKS.includes(i.k)) { const z = P.diMeja(s, j, s.items.length); P.uap.push([z[0], z[1] + .09, z[2], .35]); } }); return; } if (s.by && s.by.pose === 'kumpul') return; s.items.forEach((i, j) => { const z = P.diMeja(s, j, s.items.length); tegak(P.hidang(i.k, i.left), z[0], z[1], z[2], s.h, 0, 0, PI); }); });
    // pesanan yang sudah jadi di meja layan, dan yang masih diseduh atau dipanggang
    let nS = 0, nR = 0; for (const tk of sim.tickets) { const by = tk.by, dipegang = by && (by.pose === 'siap' || by.pose === 'bungkus') && by.d && by.d.tk === tk;
      for (const i of tk.items) { const st = KT.MENU[i.k].st; if (i.st === 'done') { if (tk.out || dipegang) continue; const z = P.siap(i.tempat || 0); tegak(P.hidang(i.k), z[0], z[1], z[2], h, 0, 0, PI); if (st === 'brew' && i.k !== 'es') P.uap.push([z[0], z[1] + .09, z[2], .35]); }
        else if (i.st === 'wait' || i.st === 'due') { if (st === 'brew' && nS < 2) { const c = bar.saring[nS++], z = P.dunia('bar', [c[0], 1.3, c[2]]); P.uap.push([...z, .8]); if (i.st === 'wait' && sim.t - i.t0 < 60) P.alir(P.dunia('bar', [c[0], 1.09, c[2]]), P.dunia('bar', [c[0], .97, c[2]]), 0x2a1509, .0022); } else if (st === 'toast' && nR < 1) { nR++; for (const s of [-.04, .04]) { const z = P.dunia('bar', [bar.bakar[0], i.st === 'due' ? 1.075 : 1.035, bar.bakar[2] + s]); tegak(P.pinjam('iris'), z[0], z[1], z[2], P.hb, PI / 2); } } } } }
    for (let i = 0; i < min(8, sim.gelas); i++) { const z = P.dunia('cuci', [.08 + (i % 4) * .085, .875, -.04 + (i >> 2) * .1]); tegak(P.hidang(i % 3 ? 'o' : 'es', 0), z[0], z[1], z[2], i); }
    if (w.flame) { P.uap.push([...P.dunia('bar', [bar.panci[0], 1.2, bar.panci[2]]), 1.2]); if (w.water > 70) P.uap.push([...P.dunia('bar', [bar.ceret[0] - .23, 1.24, bar.ceret[2]]), 1]); }
    P.selesai(dt); blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
    const hot = P.uap.length > 14 ? P.uap.slice().sort((a, b) => hypot(a[0] - cx, a[2] - cz) - hypot(b[0] - cx, b[2] - cz)).slice(0, 14) : P.uap, per = max(3, floor(NU / max(1, hot.length)));
    steam.forEach((s, i) => { const H = hot[(i / per) | 0]; if (!H) return s.visible = false; const p = (clock * .45 + i * .37) % 1; s.visible = true; s.position.set(H[0] + sin(p * 5 + i) * .03 * H[3], H[1] + p * .3 * H[3], H[2] + cos(p * 4 + i) * .02); s.scale.setScalar((.03 + p * .13) * H[3] * (p < .12 ? p / .12 : 1) * (p > .7 ? (1 - p) / .3 : 1) + .001); });
  }
  function light() { const s = KT.sunPos(sim.tgl, sim.t); day = W.setSun(s.alt, s.az, KT.LOK.arah); ren.toneMappingExposure = .8 + (1 - day) * .4; if (abs(s.alt - envAlt) > (s.alt < 8 ? 1.2 : 5)) { envAlt = s.alt; const n = pm.fromScene(envS, 0, .1, 500); if (envT) envT.dispose(); envT = n; scene.environment = n.texture; } W.hemi.intensity *= .62; }
  /* berkas orang yang baru termuat dikirim ke kartu grafis satu per satu supaya gambar tidak tersendat */
  const antreTx = [], cicil = () => { if (nomor % 3) return; if (!antreTx.length) { for (const n in KT.RAPI) { const r = KT.RAPI[n]; if (!r.unggah && !r.kurang) { r.unggah = 1; for (const t of [r.map, r.nrm, r.msk]) if (t) antreTx.push(t); } } return; } ren.initTexture(antreTx.shift()); };
  function langkah(dt) {
    const j = paused ? 0 : dt, tj = hooks.laju ? hooks.laju(sim) : 0; clock += j; if (tj) kec += (tj - kec) * (1 - exp(-dt * (tj < kec ? 8 : 1.6))); else kec = speed; if (kontrol && kontrol.gerak && !paused) kontrol.gerak(dt);
    if (j) sim.step(j * kec); if (sim.ev.length) hooks.events(sim.ev.splice(0)); light(); lalin(j); sync(j); cicil(); if (kontrol && kontrol.kamera) kontrol.kamera(dt); else orbit(dt);
  }
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = min(.1, raw); last = now; if (document.hidden) return; fps += ((1 / max(.001, raw)) - fps) * .05;
    if (raw < 2 && ++seen > 12) { slow += raw; if (seen === 60) { if (slow / 48 > .04 && tier < TIER.length - 1) { setTier(tier + 1); size(); } else seen = slow = 0; } }
    if (seen % TIER[tier][2] === 0) ren.shadowMap.needsUpdate = true; langkah(dt); ren.render(scene, cam); hooks.frame(dt);
  }
  const api = {
    get sim() { return sim; }, set sim(s) { pasangSim(s); }, setView: (v, snap) => { auto = false; setView(v, snap); }, get view() { return view; }, get kec() { return kec; }, orang: AK, P, W, M, scene, cam, canvas, low, orbit: { o, g },
    /* kendali lain (jadi penjual, geser perabot) mengambil alih kamera dan sentuhan */
    get kontrol() { return kontrol; }, set kontrol(k) { kontrol = k; ptr.clear(); if (!k) { o.t.set(cam.position.x, 1.1, cam.position.z); size(); } },
    set speed(v) { speed = v; }, get speed() { return speed; }, set paused(v) { paused = v; }, get paused() { return paused; }, get fps() { return fps; }, info: () => ren.info.render, get tier() { return tier; }, set tier(n) { setTier(n); size(); }, refresh: () => { W.refresh(cfg); KT.bahanCelemek(M, cfg.nama); if (sim) tulisPapan(); }, go() { last = performance.now(); requestAnimationFrame(frame); },
    project(x, y, z) { V.set(x, y, z).project(cam); return V.z > 1 ? null : [(V.x + 1) / 2 * canvas.clientWidth, (1 - V.y) / 2 * canvas.clientHeight]; }, headOf(id) { const l = AK.get(id); if (!l) return null; const p = l.o.mataPos(V); return [p.x, p.y + .26, p.z]; }, setSun() { envAlt = 99; },
    /* untuk uji: memajukan gambar tanpa menunggu waktu nyata */
    langkah(dt, n = 1, gambar = true) { for (let i = 0; i < n; i++) { langkah(dt); hooks.frame(dt); } if (gambar) { ren.shadowMap.needsUpdate = true; ren.render(scene, cam); } }
  };
  return api;
};
})();
