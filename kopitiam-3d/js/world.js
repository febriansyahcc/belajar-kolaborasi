/* Dunia: lima kios, isi kedai, jalan, sawah, langit. */
(function () {
'use strict';
const T = THREE, KT = window.KT, { rnd, R, canvas, tex, box, rbox, cyl, lathe, tube, extrude, mat, Batch } = KT.B;
const Y = .15, WALL = 0xe9e3d3, BIRU = 0x1c4f8f, PI = Math.PI;
const rupiah = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
KT.rupiah = rupiah;

function signTex(draw, w = 1024, h = 200) { const c = canvas(w, h, draw), t = tex(c); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return { c, t, draw }; }
function fit(g, s, font, max, size) { do { g.font = `${size}px ${font}`; size -= 4; } while (g.measureText(s).width > max && size > 20); }

function build(scene, M, cfg, low) {
  const W = { M, anim: [] };
  const S = new Batch(M), roofB = new Batch(M), own = new Batch(M);
  /* ---------- tanah ---------- */
  const flat = (key, x0, x1, z0, z1, y, uv) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-PI / 2); const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * (x1 - x0) / uv, u.getY(i) * (z1 - z0) / uv); S.add(key, g, 0xffffff, mat((x0 + x1) / 2, y, (z0 + z1) / 2)); };
  flat('grass', -70, 70, -50, 5, -.03, 4); flat('grass', -70, 70, 15.6, 90, -.12, 4);
  flat('pave', -22, 22, 5, 8.3, .0, 2); flat('asphalt', -70, 70, 8.3, 15, -.02, 4); flat('concrete', -70, 70, 15, 15.6, -.01, 2);
  flat('concrete', -70, -22, 5, 8.3, -.01, 3); flat('concrete', 22, 70, 5, 8.3, -.01, 3);
  for (let x = -68; x < 70; x += 5) S.add('matte', box(2.4, .004, .12), 0xe8e6dc, mat(x, -.017, 11.65));
  S.add('matte', box(140, .004, .1), 0xe0ddd2, mat(0, -.017, 8.6)); S.add('matte', box(140, .004, .1), 0xe0ddd2, mat(0, -.017, 14.7));
  // garis parkir motor
  for (let k = -2; k <= 2; k++) for (let i = 0; i <= 4; i++) S.add('matte', box(.05, .006, 2), 0xf3f0e4, mat(k * 4 - 1.975 + i * .75, .004, 6.25));
  // saluran + bibir teras
  S.add('concrete', box(20.3, Y, 10.2, 2), 0xffffff, mat(0, Y / 2 - .002, -.0));
  { const g = new T.PlaneGeometry(20, 10); g.rotateX(-PI / 2); const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 10, u.getY(i) * 5); S.add('tile', g, 0xffffff, mat(0, Y + .002, 0)); }

  /* ---------- lima kios ---------- */
  const NAMA = [['SEMBAKO BU YATI', '#7c1f24', '#fff3d6'], ['FOTOKOPI & ATK', '#f4c531', '#1b1b1b'], null, ['PULSA · TOKEN · AKSESORI', '#e4572e', '#ffffff'], ['LAUNDRY KILOAN', '#dfeef2', '#14508a']];
  const doorCol = [0x9aa3a5, 0x5b7f94, 0x2d6aa8, 0x8f979a, 0x6f8f84];
  const slatG = (() => { // profil bilah rolling door bergelombang
    const n = 34, H = 2.6, prof = []; for (let i = 0; i < n; i++) { const y = i / n * H, h = H / n; prof.push([y, .0], [y + h * .15, .018], [y + h * .5, .026], [y + h * .85, .018], [y + h * .98, 0]); }
    prof.push([H, 0]); const P = [], N = [], I = [], U = []; const w = 1.8;
    prof.forEach((p, i) => { P.push(-w, p[0], p[1], w, p[0], p[1]); const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1; N.push(0, -dz / l, dy / l, 0, -dz / l, dy / l); U.push(0, p[0], 1, p[0]); if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  })();
  M.slat.side = T.DoubleSide; M.slat.clippingPlanes = [new T.Plane(new T.Vector3(0, -1, 0), Y + 2.62)]; M.slat.clipShadows = true;
  W.doors = [];
  for (let k = 0; k < 5; k++) {
    const x = (k - 2) * 4, mine = k === 2, paint = [0xe4dcc6, 0xdfe3df, 0xf1ead8, 0xe6d9cf, 0xdbe4e6][k];
    if (k === 0) S.add('wall', box(.14, 3.3, 5, 2), paint, mat(x - 2, Y + 1.65, -2.5));
    S.add('wall', box(.14, 3.3, 5, 2), paint, mat(x + 2, Y + 1.65, -2.5));
    S.add('wall', box(4, 3.05, .14, 2), paint, mat(x, Y + 1.52, -5));
    S.add('wall', box(4, .62, .16, 2), paint, mat(x, Y + 2.93, 0)); // balok atas pintu
    for (const s of [-1, 1]) { S.add('wall', box(.2, 3.24, .24, 2), mine ? BIRU : paint, mat(x + s * 1.9, Y + 1.62, .02)); S.add('metal', box(.05, 2.62, .07), 0x8d9599, mat(x + s * 1.79, Y + 1.31, .06)); }
    S.add('metal', cyl(.15, .15, 3.62, 20), 0x9ba3a6, mat(x, Y + 2.72, -.12, 0, 0, PI / 2)); // gulungan pintu
    const dg = slatG.clone(), col = new T.Color(doorCol[k]), C = new Float32Array(dg.attributes.position.count * 3); for (let i = 0; i < C.length; i += 3) col.toArray(C, i); dg.setAttribute('color', new T.BufferAttribute(C, 3));
    const d = new T.Mesh(dg, M.slat); d.castShadow = d.receiveShadow = true; d.position.set(x, Y, .06); scene.add(d);
    const foot = new T.Mesh(box(3.6, .07, .06), new T.MeshStandardMaterial({ color: 0x6d7578, metalness: .8, roughness: .4 })); foot.position.set(0, .035, .01); d.add(foot); W.doors.push(d);
    if (!mine) { S.add('concrete', box(3.8, .02, 4.8, 2), 0xffffff, mat(x, Y + .01, -2.5)); shopGoods(S, k, x); }
    // papan nama
    const st = signTex((g, w, h) => {
      const [t, bg, fg] = mine ? [cfg.nama, '#14407a', '#fff'] : NAMA[k];
      g.fillStyle = bg; g.fillRect(0, 0, w, h); const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      if (mine) { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); // motif porselen
        g.fillStyle = '#ff6a2b'; for (const cx of [84, w - 84]) { for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(cx + Math.cos(i * PI / 4) * 24, h / 2 + Math.sin(i * PI / 4) * 24, 17, 9, i * PI / 4, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, h / 2, 10, 0, 7); g.fill(); g.fillStyle = '#ff6a2b'; } }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, t, mine ? '"Alfa Slab One", Georgia, serif' : '"Archivo Black", Arial, sans-serif', w - (mine ? 260 : 90), mine ? 104 : 88); g.fillText(t, w / 2, h / 2 + 4);
    });
    const sm = new T.Mesh(new T.BoxGeometry(3.7, .72, .1), [0, 0, 0, 0, 1, 0].map(f => f ? new T.MeshStandardMaterial({ map: st.t, roughness: .4 }) : new T.MeshStandardMaterial({ color: 0x777d80, metalness: .7, roughness: .4 })));
    sm.position.set(x, Y + 3.02, .42); sm.rotation.x = .06; sm.castShadow = true; scene.add(sm); if (mine) { W.sign = st; W.signMesh = sm; }
    for (const s of [-1.5, 1.5]) S.add('metal', box(.04, .04, .36), 0x7a8083, mat(x + s, Y + 3.02, .22));
  }
  /* ---------- atap galvanis: gelombang sungguhan 76 mm ---------- */
  const corr = (w, d, pitch = .076, amp = .012) => { const nx = Math.round(w / pitch) * (low ? 4 : 6), g = new T.PlaneGeometry(w, d, nx, 1); g.rotateX(-PI / 2); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = 2 * PI / pitch; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, Math.sin(x * k) * amp); const s = -Math.cos(x * k) * amp * k, l = Math.hypot(s, 1); n.setXYZ(i, s / l, 1 / l, 0); u.setXY(i, x / 1.4, p.getZ(i) / 1.4); } return g; };
  const roofPart = (x0, x1) => { const b = new Batch(M); b.add('zinc', corr(x1 - x0, 6.35), 0xffffff, mat((x0 + x1) / 2, Y + 3.54, -2.2, -.082)); for (const z of [-4.6, -3.1, -1.6, -.1, .8]) b.add('metal', box(x1 - x0, .07, .05), 0x8b9396, mat((x0 + x1) / 2, Y + 3.51 + (z + 2.2) * .082 - .055, z)); for (let x = x0 + .3; x < x1; x += .456) for (const z of [-3.1, -1.6, -.1]) b.add('metal', cyl(.012, .016, .02, 6), 0x5f6669, mat(x, Y + 3.555 + (z + 2.2) * .082, z)); return b.build(); };
  scene.add(roofPart(-10.2, -2), roofPart(2, 10.2)); W.roof = roofPart(-2, 2); scene.add(W.roof);
  S.add('metal', box(20.4, .1, .1), 0x9aa2a5, mat(0, Y + 3.72, 1.0)); // talang depan

  /* ---------- isi kedai ---------- */
  const inY = Y + .004;
  const plane = (key, w, h, uv, m) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w / uv, u.getY(i) * h / uv); own.add(key, g, 0xffffff, m); };
  plane('white', 5, 1.8, 1, mat(-1.925, inY + .9, -2.5, 0, PI / 2)); plane('white', 5, 1.8, 1, mat(1.925, inY + .9, -2.5, 0, -PI / 2));
  // sekat belakang bar + ubin
  own.add('wall', box(2.85, 2.7, .1, 2), 0xf1ead8, mat(-.5, inY + 1.35, -3.2)); plane('white', 2.85, 1.05, 1, mat(-.5, inY + 1.4, -3.145));
  // papan menu di atas bar
  W.menu = signTex((g, w, h) => {
    g.fillStyle = '#12305c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); g.textBaseline = 'middle';
    Object.keys(KT.MENU).forEach((k, i) => { const x = 46 + (i % 2) * (w / 2 - 14), y = 74 + (i / 2 | 0) * 84; g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 37px "Be Vietnam Pro", Arial'; g.fillText(KT.MENU[k].s, x, y); g.fillStyle = '#ffb48f'; g.textAlign = 'right'; g.fillText((cfg.price[k] / 1000).toLocaleString('id-ID') + 'K', x + w / 2 - 74, y); });
  }, 1024, 320);
  const mm = new T.Mesh(new T.PlaneGeometry(2.6, .81), new T.MeshStandardMaterial({ map: W.menu.t, roughness: .6, emissiveMap: W.menu.t, emissive: 0xffffff, emissiveIntensity: .12 })); mm.position.set(-.5, inY + 2.38, -3.14); scene.add(mm); W.menuMesh = mm;
  // meja kasir depan
  own.add('wood', box(2.45, .82, .5, .9), 0xffffff, mat(-.62, inY + .45, -1.12)); for (let i = 0; i < 12; i++) own.add('satin', box(.17, .7, .02), i % 2 ? 0x1c4f8f : 0xf4f1e8, mat(-1.74 + i * .204, inY + .46, -.86));
  own.add('marble', box(2.52, .05, .62, .8), 0xffffff, mat(-.62, inY + .9, -1.12));
  // bar belakang
  own.add('metal', box(2.75, .82, .55), 0xb8bec0, mat(-.52, inY + .43, -2.83)); own.add('metal', box(2.8, .04, .62), 0xc9cfd1, mat(-.52, inY + .87, -2.83));
  for (let i = 0; i < 4; i++) { own.add('metal', box(.62, .66, .02), 0xaab1b4, mat(-1.55 + i * .68, inY + .43, -2.545)); own.add('metal', box(.02, .2, .03), 0x6d7477, mat(-1.3 + i * .68, inY + .55, -2.525)); }
  // rak + kaleng + toples
  for (const y of [1.42, 1.78]) own.add('wood', box(2.7, .03, .2, .8), 0xffffff, mat(-.52, inY + y, -3.03));
  const kal = [0xd8402a, 0xf0c23a, 0x24589b, 0x2f7d5b, 0xf2efe6]; for (let i = 0; i < 15; i++) { const x = -1.76 + i * .17, c = kal[(i * 7) % 5]; own.add('satin', cyl(.052, .052, .15, 14), c, mat(x, inY + 1.87, -3.03)); own.add('metal', cyl(.053, .053, .012, 14), 0xc8cdd0, mat(x, inY + 1.95, -3.03)); own.add('matte', cyl(.0526, .0526, .05, 14), 0xf6f2e6, mat(x, inY + 1.87, -3.03)); }
  for (let i = 0; i < 6; i++) { const x = -1.7 + i * .21; own.add('matte', cyl(.055, .055, .11, 14), [0x2a1509, 0xf3efe2, 0x7a3d18][i % 3], mat(x, inY + 1.495, -3.03)); own.add('glass', cyl(.063, .063, .16, 16), 0, mat(x, inY + 1.515, -3.03)); own.add('metal', cyl(.065, .065, .02, 16), 0xb0b6b8, mat(x, inY + 1.6, -3.03)); }
  // kompor, panci telur, ceret
  own.add('metal', rbox(.78, .1, .42, .02), 0x3b3f42, mat(-1.4, inY + .94, -2.84)); for (const x of [-1.58, -1.22]) { own.add('metal', new T.TorusGeometry(.09, .012, 6, 20), 0x1c1e20, mat(x, inY + 1.0, -2.84, PI / 2)); own.add('matte', cyl(.03, .03, .03, 12), 0x18191a, mat(x, inY + .955, -2.62, PI / 2)); }
  const alu = 0xcdd3d6; own.add('metal', lathe([[0, 0], [.12, 0], [.13, .02], [.13, .17], [.137, .175], [.125, .175], [.122, .02], [0, .02]]), alu, mat(-1.58, inY + 1.015, -2.84)); own.add('gloss', cyl(.12, .12, .005, 20), 0xa9c3c9, mat(-1.58, inY + 1.15, -2.84));
  const ceret = (b, x, y, z, ry, c) => { const o = mat(x, y, z, 0, ry), a = (k, g, m) => b.add(k, g, c, o.clone().multiply(m || mat())); a('metal', lathe([[0, 0], [.1, 0], [.115, .03], [.11, .12], [.075, .2], [.05, .22], [.052, .235], [.02, .25], [.015, .265], [0, .27]])); a('metal', tube([[.1, .06, 0], [.17, .1, 0], [.2, .2, 0], [.24, .24, 0]], .014, 14, 8)); a('metal', tube([[-.08, .18, 0], [-.17, .2, 0], [-.17, .08, 0], [-.105, .05, 0]], .011, 16, 6)); };
  ceret(own, -1.22, inY + 1.015, -2.84, 1.2, alu); ceret(own, -.98, inY + .89, -2.78, 1.9, 0xe0b44a);
  // tiang saringan kain (kaus kopi)
  own.add('metal', cyl(.008, .008, .5, 8), 0x8b9194, mat(-.75, inY + 1.14, -2.98)); own.add('metal', box(.5, .012, .012), 0x8b9194, mat(-.62, inY + 1.36, -2.98));
  for (const x of [-.78, -.5]) { own.add('metal', new T.TorusGeometry(.062, .005, 6, 22), 0x8b9194, mat(x, inY + 1.33, -2.86, PI / 2)); own.add('metal', cyl(.005, .005, .12, 6), 0x8b9194, mat(x, inY + 1.335, -2.92, PI / 2)); own.add('cloth', lathe([[.062, 0], [.058, -.08], [.045, -.17], [.02, -.235], [0, -.245]], 16), 0x8a5b36, mat(x, inY + 1.33, -2.86)); own.add('metal', lathe([[0, 0], [.07, 0], [.075, .15], [.08, .155], [.07, .15], [.066, .01], [0, .01]]), alu, mat(x, inY + .89, -2.86)); }
  // pemanggang roti + kipas roti
  own.add('metal', rbox(.4, .2, .24, .04), 0xd7dcde, mat(.35, inY + .99, -2.85)); own.add('matte', box(.3, .01, .03), 0x201a16, mat(.35, inY + 1.093, -2.81)); own.add('matte', box(.3, .01, .03), 0x201a16, mat(.35, inY + 1.093, -2.89)); own.add('matte', rbox(.03, .05, .03, .008), 0x1c1c1c, mat(.35, inY + 1.0, -2.72)); own.add('satin', rbox(.34, .02, .24, .008), 0xc99657, mat(.02, inY + .9, -2.78));
  // area belakang: wastafel, kulkas, rak stok
  own.add('metal', box(1.5, .85, .5), 0xb3b9bc, mat(-1, inY + .43, -4.68)); own.add('metal', box(.5, .02, .36), 0x5d6467, mat(-.8, inY + .866, -4.68)); own.add('metal', tube([[-.8, .85, -4.88], [-.8, 1.2, -4.88], [-.8, 1.22, -4.74], [-.8, 1.12, -4.7]], .014), 0xd0d5d7, mat(0, inY));
  own.add('gloss', rbox(.62, 1.65, .6, .04), 0xe9ecec, mat(1.52, inY + .83, -4.6)); own.add('matte', box(.6, .01, .01), 0x8d9292, mat(1.52, inY + 1.15, -4.295)); own.add('metal', box(.025, .4, .03), 0x9aa0a3, mat(1.29, inY + .9, -4.28));
  for (const y of [.4, .9, 1.4]) { own.add('wood', box(1.2, .03, .36, .8), 0xffffff, mat(.45, inY + y, -4.75)); for (let i = 0; i < 4; i++) own.add('matte', rbox(.22, R(.18, .3), .26, .01), [0xb98d5c, 0xa87b4b, 0xd8d2c2, 0x3e6ea5][(i + y * 10 | 0) % 4], mat(.02 + i * .28, inY + y + .14, -4.75)); }
  // bangku tunggu, kalender, jam, stop kontak
  own.add('wood', box(.32, .04, .9, .8), 0xffffff, mat(1.74, inY + .45, -1.0)); for (const z of [-1.38, -.62]) own.add('metal', box(.28, .43, .03), 0x2c2f31, mat(1.74, inY + .215, z));
  own.add('satin', cyl(.17, .17, .03, 28), 0x1c4f8f, mat(1.9, inY + 2.25, -1.4, 0, 0, PI / 2)); own.add('matte', cyl(.15, .15, .034, 28), 0xffffff, mat(1.898, inY + 2.25, -1.4, 0, 0, PI / 2)); own.add('matte', box(.01, .1, .012), 0x111111, mat(1.878, inY + 2.29, -1.4)); own.add('matte', box(.01, .012, .08), 0x111111, mat(1.878, inY + 2.25, -1.36));
  // lampu TL
  for (const z of [-1.2, -2.6]) own.add('lampu', cyl(.018, .018, 1.2, 10), 0xffffff, mat(-.3, inY + 2.95, z, 0, 0, PI / 2)); own.add('matte', box(1.3, .04, .08), 0xf4f4f0, mat(-.3, inY + 2.985, -1.2)); own.add('matte', box(1.3, .04, .08), 0xf4f4f0, mat(-.3, inY + 2.985, -2.6));
  for (const x of [-1.1, 0, 1.1]) { own.add('lampu', new T.SphereGeometry(.05, 14, 10), 0xffffff, mat(x, Y + 2.52, .75)); own.add('matte', cyl(.02, .1, .08, 16, true), 0x1c4f8f, mat(x, Y + 2.58, .75)); own.add('matte', cyl(.004, .004, .75, 5), 0x222222, mat(x, Y + 2.98, .75)); }
  scene.add(own.build());
  W.lights = [new T.PointLight(0xffe2b4, 0, 9, 1.6), new T.PointLight(0xffd9a0, 0, 7, 1.7)]; W.lights[0].position.set(-.2, Y + 2.75, -1.75); W.lights[1].position.set(0, Y + 2.4, .95); W.lights.forEach(l => scene.add(l));

  /* ---------- benda yang muncul saat persiapan ---------- */
  const part = f => { const b = new Batch(M); f(b); const g = b.build(); scene.add(g); return g; };
  // etalase
  W.etalase = part(b => { const x = -1.42, y = inY + .925, z = -1.12; b.add('glass', box(.8, .46, .44), 0, mat(x, y + .25, z)); b.add('wood', box(.84, .03, .48, .8), 0, mat(x, y + .015, z)); b.add('metal', box(.78, .008, .4), 0xd5dadc, mat(x, y + .25, z)); for (const [a, c] of [[-.4, -.22], [.4, -.22], [-.4, .22], [.4, .22]]) b.add('metal', box(.015, .47, .015), 0xb9bfc2, mat(x + a, y + .25, z + c)); b.add('metal', box(.82, .015, .46), 0xb9bfc2, mat(x, y + .485, z)); });
  W.bread = part(b => { const x = -1.42, y = inY + .925, z = -1.12; for (let i = 0; i < 5; i++) { b.add('matte', rbox(.12, .11, .3, .035), 0xc98a45, mat(x - .3 + i * .148, y + .09, z)); b.add('matte', rbox(.1, .03, .28, .01), 0xf0d9a8, mat(x - .3 + i * .148, y + .036, z)); }
    for (let i = 0; i < 4; i++) { b.add('satin', cyl(.05, .046, .09, 16), i % 2 ? 0xb8a13a : 0xb06a24, mat(x - .27 + i * .18, y + .305, z + .05)); b.add('glass', cyl(.057, .055, .11, 16), 0, mat(x - .27 + i * .18, y + .31, z + .05)); b.add('cloth', cyl(.06, .06, .02, 16), 0xd8402a, mat(x - .27 + i * .18, y + .372, z + .05)); }
    for (let i = 0; i < 9; i++) b.add('matte', new T.SphereGeometry(.03, 12, 9), 0xc98f66, mat(x - .28 + (i % 5) * .066, y + .285, z - .12 + (i / 5 | 0) * .06, .4, 0, 0, 1, 1.25, 1)); });
  W.pos = part(b => { const y = inY + .925; b.add('matte', rbox(.34, .1, .32, .02), 0x2b2e31, mat(.32, y + .05, -1.12)); b.add('satin', rbox(.3, .2, .015, .008), 0x101418, mat(.32, y + .23, -1.08, .3 * -1)); b.add('metal', cyl(.012, .012, .14, 8), 0x888888, mat(.32, y + .15, -1.045)); b.add('satin', box(.19, .26, .012), 0xffffff, mat(-.2, y + .16, -.9, -.18)); });
  const lay = signTex((g, w, h) => { g.fillStyle = '#f6f8fc'; g.fillRect(0, 0, w, h); g.fillStyle = '#14407a'; g.fillRect(0, 0, w, 44); g.fillStyle = '#fff'; g.font = '700 26px Arial'; g.textBaseline = 'middle'; g.fillText('KASIR', 14, 23); ['Kopi O', 'Kopi susu', 'Es kopi susu', 'Teh tarik', 'Roti srikaya', 'Telur'].forEach((t, i) => { const x = 12 + (i % 3) * 126, y = 58 + (i / 3 | 0) * 92; g.fillStyle = i < 4 ? '#ffd9c7' : '#d5e4f8'; g.fillRect(x, y, 116, 80); g.fillStyle = '#10213f'; g.font = '700 17px Arial'; g.fillText(t, x + 7, y + 40); }); }, 392, 250);
  const lm = new T.Mesh(new T.PlaneGeometry(.275, .175), new T.MeshStandardMaterial({ map: lay.t, emissiveMap: lay.t, emissive: 0xffffff, emissiveIntensity: .45, roughness: .4 })); lm.position.set(.32, inY + .925 + .232, -1.0895); lm.rotation.set(.3, PI, 0, 'YXZ'); W.pos.add(lm);
  const qr = signTex((g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#c1121f'; g.fillRect(0, 0, w, 46); g.fillStyle = '#fff'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.fillText('QRIS', w / 2, 36); g.fillStyle = '#111'; const n = 21, c = (w - 40) / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const f = (a, b) => i >= a && i < a + 7 && j >= b && j < b + 7, inq = f(0, 0) || f(14, 0) || f(0, 14); let on = rnd() < .5; if (inq) { const a = i % 14, b = j % 14; on = a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5); } if (on) g.fillRect(20 + i * c, 62 + j * c, c + .5, c + .5); } g.font = '22px Arial'; g.fillText('contoh', w / 2, h - 12); }, 256, 320);
  const qm = new T.Mesh(new T.PlaneGeometry(.18, .225), new T.MeshStandardMaterial({ map: qr.t, roughness: .3 })); qm.position.set(-.2, inY + 1.088, -.892); qm.rotation.x = -.18; W.pos.add(qm);
  W.cups = part(b => { for (let i = 0; i < 12; i++) cup(b, .78 - (i % 4) * .095, inY + .89 + (i / 4 | 0) * .0, -2.95 + (i / 4 | 0) * .1); for (let i = 0; i < 8; i++) glassG(b, -.3 + (i % 4) * .085, inY + 1.435, -3.06 + (i / 4 | 0) * .08); });
  W.stand = part(b => { b.add('wood', box(.6, .95, .03, .9), 0, mat(1.72, .52, 5.32, -.16)); b.add('wood', box(.6, .95, .03, .9), 0, mat(1.72, .52, 5.04, .16)); });
  W.stand.children.forEach(c => c.castShadow = true);
  const ps = signTex((g, w, h) => { g.fillStyle = '#17191c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '62px "Alfa Slab One", Georgia'; g.fillText('BUKA', w / 2, 88); g.font = '700 34px "Be Vietnam Pro", Arial'; g.fillText('06.00 – 11.00', w / 2, 140); g.fillStyle = '#ffb48f'; ['o', 'susu', 'teh', 'roti', 'telur'].forEach((k, i) => { g.textAlign = 'left'; g.font = '600 29px "Be Vietnam Pro", Arial'; g.fillText(KT.MENU[k].s, 34, 214 + i * 60); g.textAlign = 'right'; g.fillText(cfg.price[k] / 1000 + 'K', w - 34, 214 + i * 60); }); }, 400, 540);
  const pm = new T.Mesh(new T.PlaneGeometry(.52, .74), new T.MeshStandardMaterial({ map: ps.t, roughness: .8 })); pm.position.set(1.72, .55, 5.343); pm.rotation.x = -.16; W.stand.add(pm); W.standTex = ps;

  /* ---------- meja, kursi, payung ---------- */
  const tableG = b => { b.add('marble', cyl(.3, .3, .025, 40), 0, mat(0, .725, 0)); b.add('metal', new T.TorusGeometry(.3, .013, 8, 48), 0x3a3f42, mat(0, .722, 0, PI / 2)); b.add('metal', cyl(.028, .028, .7, 14), 0x2b2f31, mat(0, .36, 0)); b.add('metal', lathe([[0, .05], [.05, .05], [.2, .02], [.22, 0], [0, 0]], 28), 0x2b2f31, mat()); for (const a of [0, 1, 2]) b.add('metal', box(.24, .012, .02), 0x2b2f31, mat(0, .7, 0, 0, a * 1.05)); };
  const chairG = (b, m, c) => { const a = (k, g, cl, l) => b.add(k, g, cl, m.clone().multiply(l)); // kursi teras rangka besi, dudukan bilah kayu; menghadap +z
    for (let i = 0; i < 6; i++) a('wood', box(.38, .018, .055, .8), 0, mat(0, .45, -.17 + i * .066)); for (let i = 0; i < 3; i++) a('wood', box(.36, .055, .016, .8), 0, mat(0, .62 + i * .085, -.215 - i * .018, -.2));
    for (const s of [-1, 1]) { a('metal', tube([[s * .19, 0, -.27], [s * .19, .44, -.19], [s * .185, .84, -.275]], .011, 14, 6), c, mat()); a('metal', tube([[s * .19, 0, .22], [s * .19, .3, .19], [s * .19, .44, .17]], .011, 10, 6), c, mat()); a('metal', cyl(.01, .01, .38, 6), c, mat(s * .19, .435, 0, PI / 2)); } a('metal', cyl(.009, .009, .37, 6), c, mat(0, .2, .2, 0, 0, PI / 2)); a('metal', cyl(.009, .009, .37, 6), c, mat(0, .84, -.275, 0, 0, PI / 2)); };
  W.furn = KT.TABLES.map((t, i) => {
    const f = {}; f.table = part(tableG);
    f.chairs = KT.SEATS.filter(s => s.t === i).map(s => { const g = part(b => chairG(b, mat(), 0x26292c)); g.userData = s; return g; });
    const u = new T.Group(); const pole = part(b => { b.add('wood', cyl(.02, .02, 2.42, 12), 0, mat(0, 1.21, 0)); b.add('concrete', lathe([[0, .09], [.03, .09], [.2, .06], [.23, 0], [0, 0]], 28), 0x9a9a98, mat()); b.add('metal', lathe([[0, .07], [.012, .05], [.02, 0]], 10), 0xc9b26a, mat(0, 2.42, 0)); }); u.add(pole);
    const N = 8, can = []; const Cv = [], Pp = [], Ii = [], rad = [[0, 0], [.35, -.085], [.7, -.2], [1.0, -.33], [1.0, -.45]], c1 = new T.Color(0xf25a22), c2 = new T.Color(0xfbf4e6);
    for (let s = 0; s < N; s++) { const c = s % 2 ? c2 : c1, sub = 4, base = Pp.length / 3; for (let r = 0; r < rad.length; r++) for (let q = 0; q <= sub; q++) { const a0 = s / N * 2 * PI, a1 = (s + 1) / N * 2 * PI, k = q / sub, x = rad[r][0] * (Math.cos(a0) * (1 - k) + Math.cos(a1) * k), z = rad[r][0] * (Math.sin(a0) * (1 - k) + Math.sin(a1) * k); Pp.push(x, 2.4 + rad[r][1] - (r > 1 && r < 4 ? .035 * r * Math.sin(k * PI) * .5 : 0) - (r === 4 ? .02 * Math.sin(k * PI) : 0), z); c.toArray(Cv, Cv.length); } for (let r = 0; r < rad.length - 1; r++) for (let q = 0; q < sub; q++) { const a = base + r * (sub + 1) + q, b = a + sub + 1; Ii.push(a, a + 1, b, a + 1, b + 1, b); } }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); cg.setAttribute('color', new T.Float32BufferAttribute(Cv, 3)); cg.setIndex(Ii); cg.computeVertexNormals();
    const canopy = new T.Mesh(cg, M.cloth); canopy.castShadow = canopy.receiveShadow = true;
    const ribs = part(b => { for (let s = 0; s < N; s++) { const a = s / N * 2 * PI; b.add('metal', tube([[0, 2.385, 0], [.7 * Math.cos(a), 2.185, .7 * Math.sin(a)], [.99 * Math.cos(a), 2.06, .99 * Math.sin(a)]], .006, 8, 5), 0xdcdcd6, mat()); b.add('metal', tube([[.02 * Math.cos(a), 1.95, .02 * Math.sin(a)], [.5 * Math.cos(a), 2.24, .5 * Math.sin(a)]], .005, 2, 4), 0xdcdcd6, mat()); } });
    const top = new T.Group(); top.add(canopy, ribs); u.add(top); scene.add(u); f.umb = u; f.top = top; return f;
  });

  /* ---------- lingkungan ---------- */
  scenery(S, scene, M, low, W);
  const st = S.build(); st.children.forEach(m => { if (['grass', 'pave', 'asphalt', 'tile'].includes(m.name)) m.castShadow = false; }); scene.add(st);
  sky(scene, W);

  W.refresh = c => { for (const s of [W.sign, W.menu, W.standTex]) { const g = s.c.getContext('2d'); s.draw(g, s.c.width, s.c.height); s.t.needsUpdate = true; } };
  W.chairG = chairG; return W;
}

function cup(b, x, y, z, fill) { b.add('gloss', lathe([[0, 0], [.022, 0], [.024, .006], [.036, .03], [.041, .062], [.038, .062], [.033, .03], [.02, .01], [0, .01]], 18), 0xf7f6f1, mat(x, y, z)); b.add('gloss', cyl(.0405, .0395, .008, 18, true), 0x1c4f8f, mat(x, y + .05, z)); b.add('gloss', new T.TorusGeometry(.017, .004, 6, 14), 0xf7f6f1, mat(x + .045, y + .034, z)); if (fill) b.add('gloss', cyl(.036, .036, .002, 18), fill, mat(x, y + .054, z)); }
function glassG(b, x, y, z, fill, ice) { if (fill) b.add('gloss', cyl(.034, .029, .1, 18), fill, mat(x, y + .055, z)); if (ice) for (let i = 0; i < 3; i++) b.add('glass', rbox(.02, .02, .02, .004), 0, mat(x + (i - 1) * .016, y + .108, z + (i % 2) * .012, i, i * 2, 0)); b.add('glass', cyl(.038, .032, .125, 18, true), 0, mat(x, y + .0625, z)); }
KT.itemBatch = (M, k) => { const b = new Batch(M);
  if (k === 'o') { b.add('gloss', cyl(.065, .045, .01, 22), 0xf7f6f1, mat(0, .005, 0)); cup(b, 0, .008, 0, 0x1a0b05); }
  if (k === 'susu') { b.add('gloss', cyl(.065, .045, .01, 22), 0xf7f6f1, mat(0, .005, 0)); cup(b, 0, .008, 0, 0x8a5630); }
  if (k === 'es') { glassG(b, 0, 0, 0, 0x9a6238, true); b.add('satin', cyl(.004, .004, .17, 6), 0xf25a22, mat(.012, .1, 0, 0, 0, -.18)); }
  if (k === 'teh') glassG(b, 0, 0, 0, 0xc07a42);
  if (k === 'roti') { b.add('gloss', lathe([[0, 0], [.07, 0], [.095, .012], [.092, .014], [.068, .005], [0, .005]], 26), 0xf4f3ee, mat()); for (const s of [-1, 1]) { b.add('matte', rbox(.085, .014, .1, .006), 0xb87431, mat(s * .044, .015, 0)); b.add('satin', rbox(.08, .007, .094, .003), 0xa9962f, mat(s * .044, .025, 0)); b.add('matte', rbox(.085, .014, .1, .006), 0xc88440, mat(s * .044, .035, 0)); } }
  if (k === 'telur') { b.add('gloss', lathe([[0, 0], [.035, 0], [.06, .03], [.057, .031], [.033, .006], [0, .006]], 24), 0xf4f3ee, mat()); b.add('gloss', cyl(.05, .04, .004, 22), 0xfbf6ea, mat(0, .022, 0)); for (const s of [-1, 1]) b.add('gloss', new T.SphereGeometry(.015, 12, 8), 0xf29a1f, mat(s * .018, .024, 0, 0, 0, 0, 1, .6, 1)); b.add('gloss', cyl(.016, .012, .002, 10), 0x2a1408, mat(.004, .026, .02)); }
  return b.build(); };

function shopGoods(b, k, x) { // isi kios tetangga, terlihat saat pintunya buka
  const C = [0xd8402a, 0xf0c23a, 0x2f7d5b, 0x24589b, 0xf2efe6, 0xe58a2e];
  for (const y of [.45, 1, 1.55, 2.05]) { b.add('wood', box(3.6, .03, .4, .8), 0, mat(x, Y + y, -1.9)); for (let i = 0; i < 13; i++) b.add('satin', rbox(R(.14, .24), R(.16, .36), .24, .01), C[(rnd() * 6) | 0], mat(x - 1.65 + i * .275, Y + y + .17, -1.9)); }
  b.add('wall', box(3.8, 3, .05, 2), 0xd9d6cc, mat(x, Y + 1.5, -2.2)); b.add('wood', box(2.2, .9, .45, .9), 0, mat(x - .6, Y + .45, -.8));
}

function scenery(S, scene, M, low, W) {
  // rumah di seberang dan samping
  const house = (x, z, w, d, c, rc, ry = 0) => { const o = mat(x, 0, z, 0, ry), a = (k, g, cl, m) => S.add(k, g, cl, o.clone().multiply(m)); a('wall', box(w, 3, d, 2), c, mat(0, 1.5, 0)); const g = new T.CylinderGeometry(.01, 1, 1.9, 4, 1); g.rotateY(PI / 4); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 8, u.getY(i) * 2.4); a('genteng', g, rc, mat(0, 3.9, 0, 0, 0, 0, w * .82, 1, d * .82)); a('matte', box(.95, 2.1, .06), 0x5d3b22, mat(0, 1.05, -d / 2 - .02)); for (const s of [-1, 1]) { a('satin', box(1.1, 1.05, .06), 0x33434c, mat(s * w * .29, 1.6, -d / 2 - .02)); a('matte', box(1.24, .07, .1), 0xf2efe6, mat(s * w * .29, 2.16, -d / 2 - .02)); a('matte', box(1.24, .07, .1), 0xf2efe6, mat(s * w * .29, 1.04, -d / 2 - .02)); } };
  house(-27, 23, 8, 7, 0xdfe6da, 0xa4532f); house(25, 24, 9, 7, 0xeadcc4, 0x9b4a2b); house(-40, 27, 9, 8, 0xd5dfe6, 0x8d4b33); house(40, 22, 8, 7, 0xf0e8da, 0xa85a35);
  house(-19, -1, 8, 8, 0xe4e6dc, 0x9b4a2b, PI); house(19.5, -2, 9, 8, 0xe9dcc8, 0xa4532f, PI); house(-33, -3, 9, 9, 0xe9e1cf, 0x8d4b33, PI); house(34, -2, 9, 8, 0xdae2e2, 0xa85a35, PI);
  // tiang listrik + kabel
  const poles = [-32, -11.5, 12.5, 33]; for (const x of poles) { S.add('concrete', cyl(.09, .15, 8, 10), 0xffffff, mat(x, 4, 15.9)); S.add('metal', box(.08, .08, 1.5), 0x777d80, mat(x, 7.4, 15.9)); }
  const wire = new Batch(M); for (let i = 0; i < 3; i++) for (const dz of [-.6, 0, .6]) { const a = poles[i], b = poles[i + 1]; wire.add('matte', tube([[a, 7.5, 15.9 + dz], [(a * 3 + b) / 4, 7.1, 15.9 + dz], [(a + b) / 2, 6.95, 15.9 + dz], [(a + 3 * b) / 4, 7.1, 15.9 + dz], [b, 7.5, 15.9 + dz]], .006, 16, 4), 0x1c1c1c); } scene.add(wire.build({ cast: false }));
  // pohon kelapa
  const palm = new Batch(M), tr = []; for (let i = 0; i <= 8; i++) tr.push([Math.sin(i / 8 * 1.2) * .9, i * .88, 0]); palm.add('matte', tube(tr, .11, 24, 8), 0x8b7a64);
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + R(-.15, .15), dr = i % 3 === 0 ? .3 : i % 3 === 1 ? -.15 : .75, P = [], I = [], n = 9; for (let k = 0; k <= n; k++) { const t = k / n, r = t * 2.7, y = 7.05 + Math.sin(t * 1.9) * (1 - dr) * .7 - t * t * (1.3 + dr), w = .34 * Math.sin(Math.min(1, t * 1.25 + .12) * PI) + .02; for (const s of [-1, 0, 1]) P.push(tr[8][0] + Math.cos(a) * r - Math.sin(a) * w * s, y - Math.abs(s) * w * .7, Math.sin(a) * r + Math.cos(a) * w * s); if (k) { const q = k * 3; for (const s of [0, 1]) I.push(q - 3 + s, q - 2 + s, q + s, q - 2 + s, q + 1 + s, q + s); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); palm.add('cloth', g, new T.Color(0x4f7a2c).offsetHSL(R(-.02, .02), 0, R(-.04, .05))); }
  for (let i = 0; i < 6; i++) palm.add('satin', new T.SphereGeometry(.13, 10, 8), 0x7d8f35, mat(tr[8][0] + Math.cos(i) * .2, 6.85 + (i % 2) * .12, Math.sin(i) * .2));
  const pg = palm.build(); [[-15, 18, 1], [16.5, 18.5, 1.1], [-22, 19, .9], [31, 18, 1.05], [-13.5, -7, 1.05], [13.4, -8, 1.15], [-5, -10, .95], [6, -9.5, 1.1], [47, 20, 1], [-50, 19, 1.1], [3, 40, 1], [-12, 46, 1.1], [20, 44, 1]].forEach(([x, z, s], i) => { const c = pg.clone(); c.position.set(x, -.1, z); c.rotation.y = i * 1.7; c.scale.setScalar(s); scene.add(c); });
  // pohon rindang
  const tree = new Batch(M); tree.add('matte', tube([[0, 0, 0], [.1, 1.2, 0], [0, 2.6, .1]], .15, 10, 8), 0x6d5842); for (let i = 0; i < 9; i++) { const g = new T.IcosahedronGeometry(1, low ? 4 : 7), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const a = p.getX(j), b = p.getY(j), c = p.getZ(j), n = 1 + .13 * Math.sin(a * 9 + i) * Math.sin(b * 8 + i * 2) + .1 * Math.sin(c * 13 + a * 7); p.setXYZ(j, a * n, b * n, c * n); g.attributes.normal.setXYZ(j, a + .5 * Math.sin(b * 21 + c * 9), b + .5 * Math.sin(c * 19 + a * 12), c + .5 * Math.sin(a * 23 + b * 11)); } const r = R(.75, 1.15); tree.add('matte', g, new T.Color(0x3f6a26).offsetHSL(0, 0, R(-.04, .05)), mat(R(-1.1, 1.1), 3.2 + R(-.5, 1.1), R(-1.1, 1.1), 0, 0, 0, r, r * .8, r)); }
  for (let i = 0; i < (low ? 350 : 900); i++) { const a = rnd() * 6.283, q = rnd() * 2 - 1, e = Math.sqrt(1 - q * q), l = R(.1, .2); tree.add('cloth', new T.PlaneGeometry(l, l * 1.7), new T.Color(0x4f7d2e).offsetHSL(R(-.02, .03), 0, R(-.07, .08)), mat(Math.cos(a) * e * R(1.6, 2.1), 3.5 + q * R(1.2, 1.6), Math.sin(a) * e * R(1.6, 2.1), rnd() * 3, rnd() * 6, rnd() * 3)); }
  const tg = tree.build(); [[-11.9, 5.2, .8], [12.2, 4.8, .85], [21.5, 17.6, 1.3], [-34, 18, 1.4], [9, -8, 1.3], [-9.5, -8.2, 1.4], [0, -9.5, 1.2]].forEach(([x, z, s], i) => { const c = tg.clone(); c.position.set(x, 0, z); c.rotation.y = i * 2.1; c.scale.setScalar(s); scene.add(c); });
  // sawah: air + rumpun padi
  const w = new T.Mesh(new T.PlaneGeometry(36, 26).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x59614a, roughness: .08, metalness: .1 })); w.position.set(-.5, -.1, 29.6); w.receiveShadow = true; scene.add(w);
  const P = [], I = [], C = [], c0 = new T.Color(0x47691f), c1 = new T.Color(0x9cc04c); for (let i = 0; i < 9; i++) { const a = i * 2.4, l = R(.36, .55), b = P.length / 3, lean = R(.05, .22), wd = .014; P.push(Math.cos(a + 1.57) * wd, 0, Math.sin(a + 1.57) * wd, -Math.cos(a + 1.57) * wd, 0, -Math.sin(a + 1.57) * wd, Math.cos(a) * lean, l, Math.sin(a) * lean); I.push(b, b + 1, b + 2); c0.toArray(C, C.length); c0.toArray(C, C.length); c1.toArray(C, C.length); }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); rg.setAttribute('color', new T.Float32BufferAttribute(C, 3)); rg.setIndex(I); rg.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const nx = low ? 90 : 150, nz = low ? 36 : 66, im = new T.InstancedMesh(rg, M.cloth, nx * nz); let q = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = -18 + i / nx * 35.5 + R(-.03, .03), z = 16.9 + j / nz * (low ? 14 : 25) + R(-.03, .03); im.setMatrixAt(q++, mat(x, -.1, z, 0, rnd() * 6.28, 0, R(.8, 1.2))); } im.receiveShadow = true; scene.add(im);
  for (const x of [-6.5, 6]) S.add('grass', box(.5, .16, 26, 1), 0, mat(x, -.06, 29.6)); S.add('grass', box(36, .16, .5, 1), 0, mat(-.5, -.06, 24)); S.add('grass', box(36, .2, .7, 1), 0, mat(-.5, -.05, 16.6));
  // siluet pepohonan jauh (Demak datar, tanpa gunung dekat)
  const far = new Batch(M); for (let i = 0; i < 130; i++) { const a = i / 130 * 6.283, r = R(74, 92), h = R(2.2, 4.2); far.add('matte', new T.IcosahedronGeometry(1, 1), new T.Color(0x5d7752).offsetHSL(0, -.05, R(-.03, .05)), mat(Math.cos(a) * r, h * .35, Math.sin(a) * r, 0, rnd() * 6, 0, R(4, 8), h, R(4, 8))); } scene.add(far.build({ cast: false }));
  const gd = new T.Mesh(new T.CircleGeometry(140, 48).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x6b8240, roughness: 1 })); gd.position.y = -.2; scene.add(gd);
}

/* ---------- langit & matahari nyata untuk Demak (6,89° LS, 110,64° BT) ---------- */
KT.sunPos = (date, sec) => { // jam WIB → tinggi & azimut (derajat)
  const n = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5), d2r = PI / 180;
  const B = 2 * PI * (n - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = 23.45 * d2r * Math.sin(2 * PI * (284 + n) / 365), lat = -6.89 * d2r;
  const solar = sec / 60 + eot + 4 * (110.64 - 105), H = (solar / 4 - 180) * d2r, sa = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(dec) - sa * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat))))); if (H > 0) az = 2 * PI - az; return { alt: alt / d2r, az: az / d2r };
};
function sky(scene, W) {
  const U = { sun: { value: new T.Vector3() }, zen: { value: new T.Color() }, hor: { value: new T.Color() }, glow: { value: new T.Color() }, day: { value: 0 } };
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=normalize(position);vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,zen,hor,glow;uniform float day;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fb(vec2 p){return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.13+n(p*8.7)*.07;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,zen,pow(y,.52));float s=max(dot(v,sun),0.);c+=glow*(pow(s,6.)*.55+pow(s,48.)*.7)*(1.-y*.6);
    if(v.y>.01){vec2 p=v.xz/(v.y+.18)*1.5;float k=smoothstep(.46,.78,fb(p));vec3 cl=mix(hor*1.05,vec3(1.)*day+glow*.5,.6);c=mix(c,cl,k*.75*smoothstep(.01,.2,v.y));}
    c+=vec3(1.,.93,.8)*smoothstep(.99955,.9998,s)*day*8.;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const mesh = new T.Mesh(new T.SphereGeometry(300, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = -1; scene.add(mesh); W.sky = mesh; W.U = U;
  W.sun = new T.DirectionalLight(0xffffff, 0); W.sun.castShadow = true; const c = W.sun.shadow.camera; c.left = -17; c.right = 17; c.top = 15; c.bottom = -13; c.near = 5; c.far = 90; W.sun.shadow.bias = -.0004; W.sun.shadow.normalBias = .025; scene.add(W.sun, W.sun.target);
  W.hemi = new T.HemisphereLight(0xffffff, 0x8a7d68, 1); scene.add(W.hemi); scene.fog = new T.Fog(0xffffff, 45, 165);
  const key = [ // tinggi matahari → warna
    [-12, 0x060b18, 0x141b2c, 0x20180f, 0x20304a, .05, 0], [-6, 0x16284a, 0x5a5a72, 0x9a4a22, 0x4a5f8a, .22, .02], [-1, 0x3a62a0, 0xe0a582, 0xff7a30, 0x8f9fc0, .5, .3], [4, 0x4f86c6, 0xf3cfa6, 0xffa050, 0xbccbe0, .7, .75], [15, 0x4a8bd6, 0xdce6ea, 0xffd9a0, 0xd3e2f2, .85, .95], [45, 0x3f86dc, 0xcfe2f0, 0xfff0d0, 0xdcebfa, .95, 1], [90, 0x3a80d8, 0xc8deef, 0xfff4e0, 0xdcebfa, 1, 1]].map(k => [k[0], ...k.slice(1, 5).map(c => new T.Color(c)), k[5], k[6]]);
  const lerpC = (o, a, b, t) => o.copy(a).lerp(b, t);
  W.setSun = (alt, az, facing) => {
    let i = 0; while (i < key.length - 2 && key[i + 1][0] < alt) i++; const a = key[i], b = key[i + 1], t = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
    lerpC(U.zen.value, a[1], b[1], t); lerpC(U.hor.value, a[2], b[2], t); lerpC(U.glow.value, a[3], b[3], t); lerpC(W.hemi.color, a[4], b[4], t); W.hemi.intensity = (a[5] + (b[5] - a[5]) * t) * .95; U.day.value = a[6] + (b[6] - a[6]) * t;
    const r = (az - facing) * PI / 180, e = alt * PI / 180, v = new T.Vector3(-Math.sin(r) * Math.cos(e), Math.sin(e), Math.cos(r) * Math.cos(e)); U.sun.value.copy(v);
    const L = v.clone(); L.y = Math.max(L.y, .05); L.normalize(); W.sun.position.copy(L).multiplyScalar(45); W.sun.target.position.set(0, 0, 3); W.sun.position.z += 3;
    const k = Math.max(0, Math.min(1, (alt + .5) / 14)); W.sun.intensity = Math.sqrt(k) * 3.3; W.sun.color.setRGB(1, .55 + .4 * Math.sqrt(k), .28 + .6 * k); scene.fog.color.copy(U.hor.value); return U.day.value;
  };
}
KT.buildWorld = build;
})();
