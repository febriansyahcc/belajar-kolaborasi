/* Menyambungkan simulasi ke layar 3D: kamera, sinkronisasi, putaran gambar. */
(function () {
'use strict';
const T = THREE, KT = window.KT, { mat, Batch, box, cyl, rbox } = KT.B, PI = Math.PI, Y = .15;
const gy = z => z <= 5 ? Y : z >= 5.35 ? 0 : Y * (1 - (z - 5) / .35);

KT.start = function (canvas, cfg, hooks) {
  const low = Math.min(innerWidth, innerHeight) < 560 || (navigator.hardwareConcurrency || 8) <= 4;
  const ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.ACESFilmicToneMapping; ren.localClippingEnabled = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, .1, 520), M = KT.B.makeMaterials(low), W = KT.buildWorld(scene, M, cfg, low);
  /* mutu gambar turun sendiri kalau perangkat kewalahan */
  const TIER = [[2, 3072, 1], [1.5, 2048, 1], [1, 1536, 1], [.8, 1024, 2], [.5, 512, 4]]; let tier = low ? 1 : 0, slow = 0, seen = 0;
  const setTier = n => { tier = Math.max(0, Math.min(TIER.length - 1, n)); const m = TIER[tier][1]; W.sun.shadow.mapSize.set(m, m); if (W.sun.shadow.map) { W.sun.shadow.map.dispose(); W.sun.shadow.map = null; } ren.shadowMap.autoUpdate = false; seen = slow = 0; };
  setTier(tier);
  const pm = new T.PMREMGenerator(ren), envS = new T.Scene(), envSky = new T.Mesh(W.sky.geometry, W.sky.material); envSky.frustumCulled = false; envS.add(envSky);
  const envG = new T.Mesh(new T.CircleGeometry(200, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xa09a8c })); envG.position.y = -4; envS.add(envG); let envT = null, envAlt = 99;

  /* kamera orbit sederhana */
  const VIEW = {
    awal: [[-1.5, .95, 2.4], 8.6, .5, 1.3],
    depan: [[.1, 1.1, 1.6], 9.2, .42, 1.33], teras: [[-.1, .85, 2.7], 5.4, .62, 1.22], penjual: [[.12, 1.2, .1], 2.0, PI - .02, 1.4], dapur: [[-.45, 1.2, -2.4], 3.0, .5, 1.28],
    atas: [[0, 0, .8], 15, 0, .12], deret: [[-1, 1.4, 1.5], 27, -.5, 1.27], lokasi: [[5, 0, 4], 74, .0, .62], meja: [[.75, .85, 2.4], 2.7, 1.05, 1.18]
  };
  const o = { t: new T.Vector3(...VIEW.depan[0]), r: 9.2, th: .42, ph: 1.33 }, g = { t: o.t.clone(), r: o.r, th: o.th, ph: o.ph }; let auto = true, view = 'awal';
  const setView = (v, snap) => { view = v; const V = VIEW[v], a = cam.aspect; g.t.set(...V[0]); if (v === 'awal' && a < 1) g.t.set(.1, -.9, 2.2); g.r = V[1] * (a < 1 && v !== 'penjual' && v !== 'dapur' ? Math.min(1.75, 1 / a * .95) : 1); g.th = V[2] + Math.round((o.th - V[2]) / (2 * PI)) * 2 * PI; g.ph = V[3]; if (snap) { o.t.copy(g.t); o.r = g.r; o.th = g.th; o.ph = g.ph; } };
  const ptr = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); auto = false; pinch = 0; });
  canvas.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; const pan = (dx, dy) => { const k = g.r * .0013, s = Math.sin(g.th), c = Math.cos(g.th); g.t.x += (-c * dx - s * dy) * k; g.t.z += (s * dx - c * dy) * k; g.t.x = Math.max(-30, Math.min(40, g.t.x)); g.t.z = Math.max(-30, Math.min(35, g.t.z)); };
    if (ptr.size === 1) { if (e.buttons & 2 || e.shiftKey) pan(dx, dy); else { g.th -= dx * .0055; g.ph = Math.max(.08, Math.min(1.53, g.ph - dy * .0045)); } }
    else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) g.r = Math.max(1.2, Math.min(90, g.r * pinch / d)); pinch = d; pan(dx / 2, dy / 2); } });
  const up = e => { ptr.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); auto = false; g.r = Math.max(1.2, Math.min(90, g.r * Math.exp(e.deltaY * .001))); }, { passive: false });
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (k) { e.preventDefault(); g.th += k[0]; g.ph = Math.max(.08, Math.min(1.53, g.ph + k[1])); auto = false; } if (e.key === '+' || e.key === '=') g.r = Math.max(1.2, g.r * .9); if (e.key === '-') g.r = Math.min(90, g.r * 1.1); });
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; ren.setPixelRatio(Math.min(devicePixelRatio, TIER[tier][0])); ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!ptr.size) setView(view); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size(); setView('awal', true);

  /* benda bergerak */
  const actors = new Map(), motors = new Map(), itemProto = {}, pools = {};
  const proto = k => itemProto[k] ||= KT.itemBatch(M, k);
  const useItem = k => { const p = pools[k] ||= { n: 0, l: [] }; let m = p.l[p.n++]; if (!m) { m = proto(k).clone(); scene.add(m); p.l.push(m); } m.visible = true; m.rotation.set(0, 0, 0); m.scale.setScalar(1); return m; };
  const mk = f => { const b = new Batch(M); f(b); const x = b.build(); x.visible = false; scene.add(x); return x; };
  const trays = [0, 1, 2, 3].map(() => mk(b => { b.add('satin', cyl(.19, .185, .014, 30), 0xc4552c, mat(0, 0, 0)); b.add('satin', new T.TorusGeometry(.19, .009, 6, 34), 0xa8451f, mat(0, .008, 0, PI / 2)); }));
  const broom = mk(b => { b.add('wood', cyl(.013, .013, 1.25, 8), 0, mat(0, .72, 0)); b.add('cloth', cyl(.03, .16, .3, 14), 0xc9a45a, mat(0, .15, 0, 0, 0, 0, 1, 1, .4)); });
  const bags = []; const bag = () => { let m = bags.find(b => !b.used); if (!m) { m = mk(b => { b.add('cloth', rbox(.17, .2, .1, .02), 0xe9e1cf, mat(0, -.16, 0)); b.add('cloth', new T.TorusGeometry(.045, .005, 5, 16, PI), 0xb7a67f, mat(0, -.06, 0)); }); bags.push(m); } m.used = true; m.visible = true; return m; };
  const flame = mk(b => { for (const x of [-1.58, -1.22]) for (let i = 0; i < 10; i++) b.add('lampu', new T.ConeGeometry(.008, .03, 6), 0, mat(x + Math.cos(i * .628) * .07, Y + 1.0, -2.84 + Math.sin(i * .628) * .07)); }); flame.children.forEach(c => c.material = new T.MeshBasicMaterial({ color: 0x4f9dff }));
  // uap
  const sc = KT.B.canvas(64, 64, (c, w) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); }), sm = new T.SpriteMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false, opacity: .2 });
  const steam = []; for (let i = 0; i < (low ? 36 : 70); i++) { const s = new T.Sprite(sm); s.visible = false; scene.add(s); steam.push({ s, p: i / (low ? 36 : 70) * 1, k: i }); }
  // bayangan kontak lembut
  const bm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(KT.B.canvas(64, 64, (c, w) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(.5, 'rgba(0,0,0,.24)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); })), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), blobs = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), bm, 140); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs); let nb = 0; const bM = new T.Matrix4();
  const blob = (x, y, z, sx, sz, h = 0) => { if (nb < 140) blobs.setMatrixAt(nb++, bM.compose(new T.Vector3(x, y + .006, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), h), new T.Vector3(sx, 1, sz))); };
  // lalu lintas latar
  const traffic = []; const rider = (look, pose, z) => { const p = new KT.Person(M, look); p.set(pose, 9, 0, 0); p.helmet(M, true, KT.helmetCol(look)); p.root.position.set(0, 0, z); return p; };
  const RUTE = { // jalur kiri: masuk/keluar simpang Jl. Sultan Fatah tanpa berpotongan
    keluar: [[-105, 13.8], [20, 13.8], [25, 13], [28.6, 10.2], [30.4, 5], [30.6, -2], [30.6, -105]], masuk: [[31, 105], [31, 32], [29.8, 26], [27, 21.6], [22, 19.6], [14, 19.3], [-105, 19.3]], masuk2: [[31, 105], [31, 36], [29.4, 29], [26, 24.6], [20, 23], [-105, 23]],
    lurus: [[34.6, 105], [34.6, -105]], balik: [[41.4, -105], [41.4, 105]], balik2: [[45.6, -105], [45.6, 105]] }; for (const k in RUTE) RUTE[k] = KT.lintasan(RUTE[k]);
  const addT = (obj, rute, v, u) => { scene.add(obj); const p = RUTE[rute]; traffic.push({ obj, p, v, s: p.len * u, h: null }); }, motorT = (i, dua) => { const q = new T.Group(); q.add(KT.motorMesh(M, i + 2)); q.add(rider(100 + i * 31, 'ride', -.27).root); if (dua) q.add(rider(301 + i * 17, 'pillion', -.62).root); return q; };
  [['keluar', 8.2, .1], ['masuk', 7.6, .35], ['keluar', 8.2, .62], ['masuk2', 8.4, .8], ['balik', 9.5, .3], ['lurus', 9, .7]].slice(0, low ? 4 : 6).forEach(([r, v, u], i) => addT(motorT(i, i % 2), r, v, u));
  addT(KT.carMesh(M, 0, 0xe8e9ea), 'masuk', 7.6, .75); addT(KT.carMesh(M, 1, 0x2f3b4a), 'keluar', 8.2, .36); if (!low) { addT(KT.carMesh(M, 0, 0x8f1f28), 'balik2', 11, .15); addT(KT.carMesh(M, 0, 0x9aa3a8), 'lurus', 9, .25); addT(KT.carMesh(M, 1, 0xf0efe9), 'balik', 9.5, .75); }

  let sim = null, clock = 0, speed = 1, paused = false, last = performance.now(), fps = 60, day = 1; const V = new T.Vector3();
  const actor = (a, staff) => { let p = actors.get(a.id); if (!p) { p = new KT.Person(M, a.look, staff); actors.set(a.id, p); scene.add(p.root); p.h = a.h; p.x = a.x; p.z = a.z; } p.seen = clock; return p; };
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  function sync(dt) {
    const w = sim.w; nb = 0; for (const k in pools) { pools[k].n = 0; pools[k].l.forEach(m => m.visible = false); } bags.forEach(b => b.used = false); const hot = [];
    // kios
    W.doors.forEach((d, i) => { const v = i === KT.MILIK ? w.door : Math.max(0, Math.min(1, (sim.t - [99, 9, 7.2, 8.5, 8, 0, 8.6, 7.7, 6.6, 99][i] * 3600) / 60)); d.position.y = Y + v * 2.55; });
    const dark = 1 - Math.min(1, day * 1.15); M.lampu.emissiveIntensity = w.lamp ? 1.6 + dark * 1.4 : 0; W.lights[0].intensity = w.lamp * (3.2 + dark * 9); W.lights[1].intensity = w.lamp * dark * 5; W.menuMesh.material.emissiveIntensity = w.lamp * .35;
    W.bread.visible = w.roti > .15; W.bread.position.y = 0; W.etalase.visible = true; W.pos.visible = w.kas > .3; W.cups.visible = w.gelas > .2; W.stand.visible = !!w.sign; flame.visible = !!w.flame; if (w.flame) { flame.scale.y = 1; hot.push([-1.58, Y + 1.2, -2.84, 1.6], [-1.0, Y + 1.27, -2.8, 1]); }
    W.roof.visible = !(o.ph < .75 && o.r > 5 && o.r < 30); W.label.visible = o.ph < 1.05 && o.r > 40; W.setTirai(!!cfg.tirai, w.tirai); W.setShadow(o.r);
    // perabot
    sim.furn.forEach((f, i) => { const F = W.furn[i], t = KT.TABLES[i], s = KT.STORE(i);
      const at = (st, by, home, dst, y) => st === 'out' ? dst : st === 'in' ? home : [by.x + Math.sin(by.h) * .42, y, by.z + Math.cos(by.h) * .42];
      let p = at(f.table.st, f.table.by, [s.x + .28, 0, s.z - .1], [t.x, 0, t.z], .32); F.table.position.set(p[0], Y + p[1], p[2]); if (f.table.st === 'out') blob(t.x, Y, t.z, .95, .95);
      F.chairs.forEach((c, n) => { const S = c.userData; let q, h = S.h; if (f.chairs.st === 'out') { q = [S.x + Math.cos(S.ang) * .02, 0, S.z + Math.sin(S.ang) * .02]; blob(q[0], Y, q[2], .62, .62); } else { q = at(f.chairs.st, f.chairs.by, [1.62, 0, -3.1 - i * .5], null, .35).slice(); q[1] += n * .11; h = f.chairs.by ? f.chairs.by.h : -PI / 2; } const k = c.userData.k = Math.min(1, dt * 7); if (c.userData.st !== f.chairs.st && f.chairs.st !== 'out') c.userData.k = 1; V.set(q[0], Y + q[1], q[2]); c.position.lerp(V, f.chairs.st === 'out' && c.position.distanceTo(V) < 1.6 ? k : 1); c.rotation.y = turn(c.rotation.y, h, k); });
      p = at(f.umb.st, f.umb.by, [1.72, 0, -2.2 - i * .28], [t.x, 0, t.z], .28); F.umb.position.set(p[0], Y + p[1], p[2]); const c = .1 + .9 * f.umb.open; F.top.scale.set(c, 1 + (1 - f.umb.open) * .9, c); F.top.position.y = -(1 - f.umb.open) * 2.15; F.umb.rotation.z = f.umb.st === 'carry' ? .12 : 0; if (f.umb.st === 'out') blob(t.x, Y, t.z, .6, .6);
    });
    // staf
    trays.forEach(t => t.visible = false); broom.visible = false;
    sim.workers.forEach((a, i) => { const p = actor(a, true); let pose = a.pose; const moving = pose === 'walk'; if (a.carry) pose = 'carry'; place(p, a, pose, moving, dt);
      if (a.carry === 'tray') { const t = trays[i], f = .42; t.visible = true; t.position.set(p.x + Math.sin(p.h) * f, gy(p.z) + 1.08 * p.d.h, p.z + Math.cos(p.h) * f); (a.tray || []).slice(0, 7).forEach((k, n) => { const m = useItem(k), an = n * 2.4, r = n ? .115 : .02; m.position.set(t.position.x + Math.cos(an) * r, t.position.y + .01, t.position.z + Math.sin(an) * r); }); }
      if (pose === 'sweep') { broom.visible = true; const s = Math.sin((clock + p.seed) * 3.2) * .25; broom.position.set(p.x + Math.sin(p.h) * .5 + s, Y, p.z + Math.cos(p.h) * .5); broom.rotation.set(-.3, 0, s * .5); } });
    // pelanggan
    for (const a of sim.people) { if (a.ride) continue; const p = actor(a); let pose = a.pose; const seated = pose === 'sit'; let sip = false;
      if (seated && a.g.st === 'eat') { const c = (clock + p.seed * 3) % 9; sip = c < 2.6; if (sip) pose = 'drink'; p.sip = sip; } else p.sip = false; p.helmet(M, false);
      place(p, a, pose, a.pose === 'walk', dt); if (a.g.bag && a.i === 0) { const b = bag(); p.hand.getWorldPosition(V); b.position.copy(V); b.rotation.y = p.h; } }
    for (const m of sim.motors) { let q = motors.get(m.id); if (!q) { q = KT.motorMesh(M, m.look); motors.set(m.id, q); scene.add(q); } q.seen = clock; q.position.set(m.x, 0, m.z); q.rotation.set(0, m.h, m.st === 'park' ? .1 : 0); blob(m.x, 0, m.z, .7, 2.1, m.h);
      m.riders.forEach((a, i) => { if (!a.ride) return; const p = actor(a), z = i ? -.62 : -.27; p.root.position.set(m.x + Math.sin(m.h) * z, 0, m.z + Math.cos(m.h) * z); p.root.rotation.y = m.h; p.h = m.h; p.x = a.x = m.x; p.z = a.z = m.z; p.set(i ? 'pillion' : 'ride', dt, 0, clock); p.helmet(M, true, KT.helmetCol(a.look)); }); }
    for (const [, p] of actors) p.root.visible = Math.hypot(p.root.position.x - cam.position.x, p.root.position.z - cam.position.z) > .55;
    for (const [id, p] of actors) if (p.seen !== clock) { scene.remove(p.root); p.dispose(); actors.delete(id); }
    for (const [id, q] of motors) if (q.seen !== clock) { scene.remove(q); motors.delete(id); }
    bags.forEach(b => { if (!b.used) b.visible = false; });
    // hidangan di meja
    sim.seats.forEach(s => { const n = s.items.length; s.items.forEach((it, i) => { const m = useItem(it.k), side = (i - (n - 1) / 2) * .13, r = .4 + (i === 0 ? .02 : 0); let x = s.x - Math.cos(s.ang) * r - Math.sin(s.ang) * side, z = s.z - Math.sin(s.ang) * r + Math.cos(s.ang) * side, y = Y + .738;
        if (i === 0 && s.g && s.g.st === 'eat') { const pr = s.g.people[s.g.seats.indexOf(s)], p = pr && actors.get(pr.id); if (p && p.sip) { p.hand.getWorldPosition(V); x = V.x; y = V.y - .03; z = V.z; } if (it.k !== 'es' && it.left > .55) hot.push([x, y + .1, z, .45]); }
        m.position.set(x, y, z); m.rotation.y = -s.ang + PI / 2; if (['roti', 'telur'].includes(it.k)) { const K = Math.max(.001, it.left); m.children.forEach(c => { if (c.name !== 'gloss') c.scale.setScalar(it.left > .05 ? .35 + .65 * K : .001); }); } }); });
    // pesanan siap di meja kasir, dan yang sedang dibuat
    let c = 0, d = 0; for (const tk of sim.tickets) { if (tk.out) continue; for (const it of tk.items) { if (it.st === 'done' && c < 14) { const m = useItem(it.k); m.position.set(-.86 + (c % 7) * .15, Y + .93, -1.0 - (c / 7 | 0) * .18); if (it.k !== 'es' && it.k !== 'roti') hot.push([m.position.x, m.position.y + .1, m.position.z, .4]); c++; } else if (['wait', 'due', 'end'].includes(it.st) && KT.MENU[it.k].st === 'brew' && d < 5) { hot.push([-.78 + (d % 2) * .28, Y + 1.36, -2.86, .9]); d++; } } }
    blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
    // uap
    const per = Math.max(3, Math.floor(steam.length / Math.max(1, hot.length))); steam.forEach((s, i) => { const h = hot[(i / per) | 0]; if (!h) return s.s.visible = false; const p = (clock * .45 + i * .37) % 1; s.s.visible = true; s.s.position.set(h[0] + Math.sin(p * 5 + i) * .03 * h[3], h[1] + p * .3 * h[3], h[2] + Math.cos(p * 4 + i) * .02); s.s.scale.setScalar((.03 + p * .13) * h[3] * (p < .12 ? p / .12 : 1) * (p > .7 ? (1 - p) / .3 : 1) + .001); });
  }
  function place(p, a, pose, moving, dt) {
    const k = Math.min(1, dt * 10), dx = a.x - p.x, dz = a.z - p.z, jump = Math.hypot(dx, dz); if (jump > 3 || pose === 'walk' || moving) { p.x = a.x; p.z = a.z; } else { p.x += dx * k; p.z += dz * k; }
    p.h = turn(p.h, a.h, k); p.ph += Math.min(16, a.v * (paused ? 0 : speed) * 4.4) * dt * (moving ? 1 : 0); const y = gy(p.z);
    p.root.position.set(p.x, y, p.z); p.root.rotation.y = p.h; p.set(moving ? (pose === 'carry' ? 'carry' : 'walk') : pose, dt, p.ph, clock);
    if (moving && pose === 'carry') { const s = Math.sin(p.ph), c = Math.cos(p.ph), B = p.bones; B[7].rotation.x = -s * .5; B[8].rotation.x = s * .5; B[9].rotation.x = Math.max(0, c) * .95; B[10].rotation.x = Math.max(0, -c) * .95; }
    const sit = pose === 'sit' || pose === 'drink'; blob(p.x, y, p.z, sit ? .7 : .55, sit ? .7 : .55);
  }
  function light() { const s = KT.sunPos(sim.tgl, sim.t); day = W.setSun(s.alt, s.az, KT.LOK.arah); ren.toneMappingExposure = .8 + (1 - day) * .4; if (Math.abs(s.alt - envAlt) > (s.alt < 8 ? 1.2 : 5)) { envAlt = s.alt; const n = pm.fromScene(envS, 0, .1, 500); if (envT) envT.dispose(); envT = n; scene.environment = n.texture; } W.hemi.intensity *= .62; }
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(.1, raw); last = now; if (document.hidden) return; fps += ((1 / Math.max(.001, raw)) - fps) * .05;
    if (raw < 2 && ++seen > 12) { slow += raw; if (seen === 60) { if (slow / 48 > .04 && tier < TIER.length - 1) { setTier(tier + 1); size(); } else seen = slow = 0; } }
    if (seen % TIER[tier][2] === 0) ren.shadowMap.needsUpdate = true; clock += paused ? 0 : dt;
    if (!paused) sim.step(dt * speed); if (sim.ev.length) hooks.events(sim.ev.splice(0)); light(); sync(paused ? 0 : dt);
    traffic.forEach(v => { v.s = (v.s + v.v * dt * (paused ? 0 : Math.min(speed, 1.6))) % v.p.len; const a = KT.along(v.p, v.s); v.h = v.h == null || v.s < 3 ? a.h : turn(v.h, a.h, Math.min(1, dt * 5)); v.obj.position.set(a.x, 0, a.z); v.obj.rotation.y = v.h; });
    if (auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) g.th += Math.cos(clock * .12) * .00045;
    const k = 1 - Math.exp(-dt * 6); o.t.lerp(g.t, k); o.r += (g.r - o.r) * k; o.th += (g.th - o.th) * k; o.ph += (g.ph - o.ph) * k;
    cam.position.set(o.t.x + Math.sin(o.th) * Math.sin(o.ph) * o.r, Math.max(.25, o.t.y + Math.cos(o.ph) * o.r), o.t.z + Math.cos(o.th) * Math.sin(o.ph) * o.r); cam.lookAt(o.t); ren.render(scene, cam); hooks.frame(dt);
  }
  const api = {
    get sim() { return sim; }, set sim(s) { sim = s; envAlt = 99; for (const [id, p] of actors) { scene.remove(p.root); p.dispose(); } actors.clear(); for (const [, q] of motors) scene.remove(q); motors.clear(); }, setView: (v, snap) => { auto = false; setView(v, snap); }, get view() { return view; },
    set speed(v) { speed = v; }, get speed() { return speed; }, set paused(v) { paused = v; }, get paused() { return paused; }, get fps() { return fps; }, info: () => ren.info.render, get tier() { return tier; }, set tier(n) { setTier(n); size(); }, refresh: () => W.refresh(cfg), go() { last = performance.now(); requestAnimationFrame(frame); },
    project(x, y, z) { V.set(x, y, z).project(cam); return V.z > 1 ? null : [(V.x + 1) / 2 * canvas.clientWidth, (1 - V.y) / 2 * canvas.clientHeight]; }, headOf(id) { const p = actors.get(id); return p && [p.root.position.x, p.root.position.y + 1.95 * p.d.h + p.cur[0], p.root.position.z]; }, setSun() { envAlt = 99; }
  };
  return api;
};
})();
