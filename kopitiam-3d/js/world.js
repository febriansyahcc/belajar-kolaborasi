/* Dunia: deretan 10 kios di bekas Terminal Bintoro, isi kedai, jalan sekitar, langit.
   Letak jalan, lapangan, dan pohon diperkirakan dari citra peta; bangunan sekitar disederhanakan. */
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
  flat('grass', -110, 110, -110, 110, -.09, 5);
  flat('asphalt', -60, 26, -48, 8.3, -.05, 6);            // lapangan bekas terminal
  flat('concrete', -23, 19, -8.4, -4.9, -.03, 3); flat('concrete', -60, 24, 5, 8.3, -.03, 3);
  flat('pave', -22.5, 18.8, 5, 8.3, .0, 2);
  flat('asphalt', -110, 27, 8.3, 25.5, -.02, 5);          // Jl. Diponegoro
  flat('asphalt', 26, 49, -110, 110, -.022, 5);           // Jl. Sultan Fatah
  flat('concrete', -110, 24, 25.5, 27.2, -.01, 2); flat('concrete', 49, 51.6, -110, 110, -.01, 2);
  const cat = (w, d, x, z, ry = 0, c = 0xe8e6dc) => S.add('matte', box(w, .004, d), c, mat(x, -.015, z, 0, ry));
  for (let x = -106; x < 18; x += 5) { cat(2.4, .12, x, 12.1); cat(2.4, .12, x, 21.4); }
  cat(134, .1, -44, 8.6); cat(132, .1, -44, 25.2);
  S.add('concrete', box(88, .22, .7, 2), 0xffffff, mat(-54, .06, 17)); for (let x = -96; x < -12; x += 4) S.add('matte', box(2, .1, .72), (x / 4) % 2 ? 0x1c1c1c : 0xf0efe8, mat(x, .13, 17)); // pembatas tengah
  for (let z = -104; z < 106; z += 1.25) cat(2.6, .34, 38, z, .7);          // marka serong di tengah Jl. Sultan Fatah
  cat(.12, 214, 36.5, 0); cat(.12, 214, 39.5, 0); for (let z = -100; z < 104; z += 5) { cat(.12, 2.4, 32.2, z); cat(.12, 2.4, 43.6, z); }
  for (let i = 0; i < 9; i++) cat(2.6, .45, 23.4, 9.4 + i * 1.0, 0);       // zebra cross
  // garis parkir motor
  for (const kx of KT.KIOS) for (let i = 0; i <= 4; i++) S.add('matte', box(.05, .006, 2), 0xf3f0e4, mat(kx - 1.975 + i * .75, .004, 6.25));
  // saluran + bibir teras
  S.add('concrete', box(40.4, Y, 10.2, 2), 0xffffff, mat(-2, Y / 2 - .002, 0));
  { const g = new T.PlaneGeometry(40, 10); g.rotateX(-PI / 2); const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 20, u.getY(i) * 5); S.add('tile', g, 0xffffff, mat(-2, Y + .002, 0)); }

  /* ---------- sepuluh kios; penyewa tetangga hanya contoh ---------- */
  const NAMA = [['KIOS KOSONG', '#d9d6cc', '#6b675d'], ['POTONG RAMBUT', '#1d2a33', '#ffffff'], ['SEMBAKO', '#7c1f24', '#fff3d6'], ['JUS BUAH', '#f0e23c', '#1f5b2c'], ['FOTOKOPI & ATK', '#f4c531', '#1b1b1b'], null, ['PULSA DAN TOKEN', '#e4572e', '#ffffff'], ['LAUNDRY KILOAN', '#dfeef2', '#14508a'], ['WARUNG NASI', '#2b6e49', '#ffffff'], ['KIOS KOSONG', '#d9d6cc', '#6b675d']];
  const doorCol = NAMA.map((n, i) => i === KT.MILIK ? 0x2d6aa8 : [0x9aa3a5, 0x8f979a, 0x99a3a0][i % 3]);
  const slatG = (() => { // profil bilah rolling door bergelombang
    const n = 34, H = 2.6, prof = []; for (let i = 0; i < n; i++) { const y = i / n * H, h = H / n; prof.push([y, .0], [y + h * .15, .018], [y + h * .5, .026], [y + h * .85, .018], [y + h * .98, 0]); }
    prof.push([H, 0]); const P = [], N = [], I = [], U = []; const w = 1.8;
    prof.forEach((p, i) => { P.push(-w, p[0], p[1], w, p[0], p[1]); const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1; N.push(0, -dz / l, dy / l, 0, -dz / l, dy / l); U.push(0, p[0], 1, p[0]); if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  })();
  M.slat.side = T.DoubleSide; M.slat.clippingPlanes = [new T.Plane(new T.Vector3(0, -1, 0), Y + 2.62)]; M.slat.clipShadows = true;
  W.doors = [];
  const HW = 3.86;
  for (let k = 0; k < KT.KIOS.length; k++) {
    const x = KT.KIOS[k], mine = k === KT.MILIK, paint = 0xe9e3d3;
    if (k === 0) S.add('wall', box(.14, HW, 5, 2), paint, mat(x - 2, Y + HW / 2, -2.5));
    S.add('wall', box(.14, HW, 5, 2), paint, mat(x + 2, Y + HW / 2, -2.5));
    S.add('wall', box(4, HW, .14, 2), paint, mat(x, Y + HW / 2, -5));
    S.add('wall', box(4, HW - 2.62, .16, 2), paint, mat(x, Y + (HW + 2.62) / 2, 0)); // balok atas pintu
    for (const s of [-1, 1]) { S.add('wall', box(.2, mine ? 2.62 : HW, .24, 2), mine ? BIRU : 0xd8d1be, mat(x + s * 1.9, Y + (mine ? 1.31 : HW / 2), .02)); S.add('metal', box(.05, 2.62, .07), 0x8d9599, mat(x + s * 1.79, Y + 1.31, .06)); }
    S.add('metal', cyl(.15, .15, 3.62, 20), 0x9ba3a6, mat(x, Y + 2.72, -.12, 0, 0, PI / 2)); // gulungan pintu
    const dg = slatG.clone(), col = new T.Color(doorCol[k]), C = new Float32Array(dg.attributes.position.count * 3); for (let i = 0; i < C.length; i += 3) col.toArray(C, i); dg.setAttribute('color', new T.BufferAttribute(C, 3));
    const d = new T.Mesh(dg, M.slat); d.castShadow = d.receiveShadow = true; d.position.set(x, Y, .06); scene.add(d);
    const foot = new T.Mesh(box(3.6, .07, .06), new T.MeshStandardMaterial({ color: 0x6d7578, metalness: .8, roughness: .4 })); foot.position.set(0, .035, .01); d.add(foot); W.doors.push(d);
    if (!mine) { S.add('concrete', box(3.8, .02, 4.8, 2), 0xffffff, mat(x, Y + .01, -2.5)); if (NAMA[k][0] !== 'KIOS KOSONG') shopGoods(S, k, x, low); }
    // papan nama
    const st = signTex((g, w, h) => {
      const [t, bg, fg] = mine ? [cfg.nama, '#14407a', '#fff'] : NAMA[k];
      g.fillStyle = bg; g.fillRect(0, 0, w, h); const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      if (mine) { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); // motif porselen
        g.fillStyle = '#ff6a2b'; for (const cx of [84, w - 84]) { for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(cx + Math.cos(i * PI / 4) * 24, h / 2 + Math.sin(i * PI / 4) * 24, 17, 9, i * PI / 4, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, h / 2, 10, 0, 7); g.fill(); g.fillStyle = '#ff6a2b'; } }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, t, mine ? '"Alfa Slab One", Georgia, serif' : '"Archivo Black", Arial, sans-serif', w - (mine ? 260 : 90), mine ? 104 : 88); g.fillText(t, w / 2, h / 2 + 4);
    }, 1024, 240);
    const sm = new T.Mesh(new T.BoxGeometry(3.6, .84, .07), [0, 0, 0, 0, 1, 0].map(f => f ? new T.MeshStandardMaterial({ map: st.t, roughness: .4 }) : new T.MeshStandardMaterial({ color: 0x777d80, metalness: .7, roughness: .4 })));
    sm.position.set(x, Y + 3.2, .125); sm.castShadow = true; scene.add(sm); if (mine) { W.sign = st; W.signMesh = sm; }
  }
  /* ---------- atap merah bermotif genteng, seperti di foto ---------- */
  const EZ = 1.1, EY = 3.62, RZ = -2.2, RY = 4.78, run = EZ - RZ, len = Math.hypot(run, RY - EY), ang = Math.atan2(RY - EY, run);
  const genteng = w => { const px = .2, sub = low ? 3 : 6, nx = Math.round(w / px) * sub, rows = Math.round(len / .35), rh = len / rows, P = [], I = []; for (let r = 0; r < rows; r++) for (const e of [0, 1]) for (let i = 0; i <= nx; i++) { const x = i / nx * w - w / 2; P.push(x, .012 + e * .028 + Math.pow(Math.abs(Math.sin(x / px * PI)), .7) * .034, -len / 2 + (r + e) * rh); } const n = nx + 1; for (let r = 0; r < rows * 2 - 1; r++) for (let i = 0; i < nx; i++) { const a = r * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const roofPart = (x0, x1, ceil) => { const b = new Batch(M), w = x1 - x0, c = (x0 + x1) / 2, g = genteng(w), my = Y + (RY + EY) / 2;
    b.add('atap', g, 0x9c2a1c, mat(c, my, (EZ + RZ) / 2, ang)); b.add('atap', g, 0x9c2a1c, mat(c, my, RZ - run / 2, 0, PI, 0).multiply(mat(0, 0, 0, ang)));
    b.add('atap', cyl(.13, .13, w, 14), 0x8f2619, mat(c, Y + RY + .0, RZ, 0, 0, PI / 2));
    b.add('satin', box(w, .17, .025), 0xf1eee6, mat(c, Y + EY - .05, EZ + .01)); b.add('metal', box(w, .1, .1), 0xc9ced0, mat(c, Y + EY - .02, EZ + .07)); // lisplang, talang
    b.add('matte', box(w, .02, 1.02), 0xf0ede4, mat(c, Y + EY - .02, .6)); // plafon tritisan
    if (ceil) b.add('matte', box(w - .14, .03, 4.86), 0xf5f3ec, mat(c, Y + 3.12, -2.5)); return b.build(); };
  scene.add(roofPart(-22.2, -1.8), roofPart(1.8, 18.2)); W.roof = roofPart(-2, 2, true); scene.add(W.roof);
  for (const x of [-22, 18]) { const g = extrude([[-5, HW], [.05, HW], [RZ, RY - .04]], .14, 0, false); S.add('wall', g, 0xe9e3d3, mat(x, Y, 0, 0, -PI / 2)); } // sopi-sopi

  /* ---------- isi kedai: dinding, papan menu, lampu, kipas; perabotnya dari perabot.js ---------- */
  const inY = Y + .004;
  const plane = (key, w, h, uv, m) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w / uv, u.getY(i) * h / uv); own.add(key, g, 0xffffff, m); };
  const part = f => { const b = new Batch(M); f(b); const g = b.build(); scene.add(g); return g; };
  // ubin putih setinggi 1,5 m, satu baris ubin peranakan, lalu lis kayu
  for (const [w, x, z, ry] of [[4.92, -1.927, -2.47, PI / 2], [4.92, 1.927, -2.47, -PI / 2], [3.86, 0, -4.927, 0]]) { plane('white', w, 1.4, 1, mat(x, inY + .7, z, 0, ry)); plane('nako', w, .2, .2, mat(x, inY + 1.5, z, 0, ry)); own.add('wood', box(w, .03, .018, .9), 0xffffff, mat(x, inY + 1.615, z, 0, ry)); }
  own.add('wood', box(3.86, .08, .012, .9), 0xffffff, mat(0, inY + .04, -4.922)); own.add('wood', box(4.9, .08, .012, .9), 0xffffff, mat(1.922, inY + .04, -2.47, 0, PI / 2));
  // papan menu di atas rak bar, menghadap tempat memesan
  W.menu = signTex((g, w, h) => {
    g.fillStyle = '#12305c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); g.textBaseline = 'middle';
    Object.keys(KT.MENU).forEach((k, i) => { const x = 46 + (i % 2) * (w / 2 - 14), y = 74 + (i / 2 | 0) * 84; g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 37px "Be Vietnam Pro", Arial'; g.fillText(KT.MENU[k].s, x, y); g.fillStyle = '#ffb48f'; g.textAlign = 'right'; g.fillText((cfg.price[k] / 1000).toLocaleString('id-ID') + 'K', x + w / 2 - 74, y); });
  }, 1024, 320);
  const mm = new T.Mesh(new T.PlaneGeometry(2.4, .75), new T.MeshStandardMaterial({ map: W.menu.t, roughness: .6, emissiveMap: W.menu.t, emissive: 0xffffff, emissiveIntensity: .12 })); mm.position.set(-1.893, inY + 2.58, -1.9); mm.rotation.y = PI / 2; scene.add(mm); W.menuMesh = mm; W.menuDi = [-1.89, Y + 2.5, -1.7];
  own.add('wood', box(2.48, .83, .03, .8), 0xffffff, mat(-1.912, inY + 2.58, -1.9, 0, PI / 2));
  // dinding kanan: gambar berbingkai, rak buku menu, jam
  const gambar = (z, y, w, h, f) => { const s = signTex(f, 360, Math.round(360 * h / w)); own.add('wood', box(w + .05, h + .05, .022, .7), 0xffffff, mat(1.916, inY + y, z, 0, PI / 2)); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: s.t, roughness: .35 })); m.position.set(1.903, inY + y, z); m.rotation.y = -PI / 2; scene.add(m); };
  const cangkirG = (g, x, y, r) => { g.fillStyle = '#fbf7ec'; g.beginPath(); g.moveTo(x - r, y - r * .5); g.quadraticCurveTo(x - r * .85, y + r * .7, x - r * .35, y + r * .75); g.lineTo(x + r * .35, y + r * .75); g.quadraticCurveTo(x + r * .85, y + r * .7, x + r, y - r * .5); g.fill(); g.lineWidth = r * .16; g.strokeStyle = '#fbf7ec'; g.beginPath(); g.ellipse(x + r * 1.05, y, r * .3, r * .34, 0, -1.5, 1.6); g.stroke(); g.fillStyle = '#2a1206'; g.beginPath(); g.ellipse(x, y - r * .5, r * .93, r * .2, 0, 0, 7); g.fill(); g.fillStyle = '#fbf7ec'; g.beginPath(); g.ellipse(x, y + r * .95, r * 1.45, r * .2, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(251,247,236,.8)'; g.lineWidth = r * .09; for (const d of [-.35, 0, .35]) { g.beginPath(); g.moveTo(x + d * r, y - r * .95); g.bezierCurveTo(x + (d - .3) * r, y - r * 1.3, x + (d + .3) * r, y - r * 1.5, x + d * r, y - r * 1.9); g.stroke(); } };
  gambar(-1.72, 1.98, .42, .56, (g, w, h) => { g.fillStyle = '#c8502a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,220,150,.16)'; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(w / 2, h * .56); g.arc(w / 2, h * .56, w * 1.2, i * PI / 12, i * PI / 12 + PI / 24); g.fill(); } cangkirG(g, w / 2 - 8, h * .56, w * .2); g.textAlign = 'center'; g.fillStyle = '#fbf7ec'; g.font = '58px "Alfa Slab One", Georgia'; g.fillText('KOPI O', w / 2, 74); g.font = '700 26px "Be Vietnam Pro", Arial'; g.fillText('hitam, manis, panas', w / 2, h - 34); });
  gambar(-2.36, 1.98, .42, .56, (g, w, h) => { g.fillStyle = '#1d4a5c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9b23c'; g.beginPath(); g.arc(w / 2, h * .54, w * .33, 0, 7); g.fill(); for (const [y, c] of [[.62, '#b5702f'], [.575, '#8c7a2c'], [.55, '#f6dc83'], [.48, '#c98a45']]) { g.fillStyle = c; g.beginPath(); g.roundRect ? g.roundRect(w * .27, h * y, w * .46, h * .062, 9) : g.rect(w * .27, h * y, w * .46, h * .062); g.fill(); } g.textAlign = 'center'; g.fillStyle = '#fbf7ec'; g.font = '44px "Alfa Slab One", Georgia'; g.fillText('ROTI', w / 2, 62); g.fillText('SRIKAYA', w / 2, h - 34); });
  own.add('satin', cyl(.17, .17, .03, 36), 0x1c4f8f, mat(1.9, inY + 2.45, -.75, 0, 0, PI / 2)); own.add('matte', cyl(.15, .15, .034, 36), 0xffffff, mat(1.898, inY + 2.45, -.75, 0, 0, PI / 2)); for (let i = 0; i < 12; i++) own.add('matte', box(.004, .022, .006), 0x222222, mat(1.88, inY + 2.45, -.75, i * PI / 6).multiply(mat(0, .128, 0)));
  W.jam = [[.1, .012], [.13, .008]].map(([l, w]) => { const m = new T.Mesh(new T.BoxGeometry(.004, l, w).translate(0, l * .42, 0), new T.MeshStandardMaterial({ color: 0x111111, roughness: .6 })); m.position.set(1.876, inY + 2.45, -.75); scene.add(m); return m; });
  // sakelar lampu di balik tiang kiri, stopkontak bar
  own.add('satin', rbox(.085, .085, .012, .008), 0xf6f6f2, mat(-1.92, Y + 1.32, -.2, 0, PI / 2)); own.add('satin', rbox(.04, .055, .012, .004), 0xffffff, mat(-1.912, Y + 1.32, -.2, 0, PI / 2));
  // lampu TL dan lampu teras; ikut disembunyikan bersama atap pada pandangan dari atas
  const lf = new Batch(M); for (const z of [-1.2, -3.1]) { lf.add('lampu', cyl(.018, .018, 1.2, 10), 0xffffff, mat(-.35, inY + 2.95, z, 0, 0, PI / 2)); lf.add('matte', box(1.3, .04, .08), 0xf4f4f0, mat(-.35, inY + 2.985, z)); }
  for (const x of [-1.1, 0, 1.1]) { lf.add('lampu', new T.SphereGeometry(.05, 14, 10), 0xffffff, mat(x, Y + 2.52, .75)); lf.add('matte', cyl(.02, .1, .08, 16, true), 0x1c4f8f, mat(x, Y + 2.58, .75)); lf.add('matte', cyl(.004, .004, 1.02, 5), 0x222222, mat(x, Y + 3.1, .75)); }
  scene.add(own.build());
  // kipas gantung
  W.kipas = part(b => { b.add('metal', cyl(.075, .06, .1, 20), 0x3a2a1c, mat(0, 0, 0)); b.add('metal', lathe([[0, -.09], [.04, -.085], [.055, -.05], [0, -.05]], 18), 0xc9b26a, mat()); for (let i = 0; i < 4; i++) b.add('wood', rbox(.11, .5, .008, .03).rotateX(PI / 2), 0, mat(0, 0, 0, 0, i * PI / 2).multiply(mat(0, -.01, .33, 0, 0, .14))); }); W.kipas.position.set(.62, Y + 2.78, -2.1);
  { const b = lf; b.add('metal', cyl(.011, .011, .3, 8), 0x3a2a1c, mat(.62, Y + 2.96, -2.1)); b.add('metal', cyl(.05, .06, .04, 16), 0x3a2a1c, mat(.62, Y + 3.09, -2.1)); } W.plafon = lf.build(); scene.add(W.plafon);
  W.lights = [new T.PointLight(0xffe2b4, 0, 9, 1.6), new T.PointLight(0xffd9a0, 0, 7, 1.7)]; W.lights[0].position.set(.1, Y + 2.7, -2.1); W.lights[1].position.set(0, Y + 2.4, .95); W.lights.forEach(l => scene.add(l));

  /* ---------- tirai gulung (pilihan) ---------- */
  { const Q = KT.TIRAI, bl = canvas(256, 256, (g, w, h) => { g.fillStyle = '#d9b77c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = `rgba(90,55,20,${R(.12, .4)})`; g.fillRect(0, y, w, 2); g.fillStyle = `rgba(255,235,190,${R(0, .25)})`; g.fillRect(0, y + 3, w, 3); } for (const x of [40, 128, 216]) { g.fillStyle = '#7a5226'; g.fillRect(x, 0, 4, h); } });
    const bt = tex(bl, 1.4, 1.5), bm = new T.MeshStandardMaterial({ map: bt, side: T.DoubleSide, roughness: .85 }), H = Q.atas - Q.bawah;
    const fr = part(b => { for (const [x, z] of [[Q.x0, Q.z], [Q.x1, Q.z], [Q.x0, Q.z0]]) b.add('metal', box(.05, Q.atas + .08, .05), 0x2b3034, mat(x, Y + Q.atas / 2, z)); b.add('metal', box(Q.x1 - Q.x0 + .05, .05, .05), 0x2b3034, mat((Q.x0 + Q.x1) / 2, Y + Q.atas + .06, Q.z)); b.add('metal', box(.05, .05, Q.z - Q.z0), 0x2b3034, mat(Q.x0, Y + Q.atas + .06, (Q.z + Q.z0) / 2)); });
    const mkB = (w, x, z, ry) => { const g = new T.Group(), g0 = new T.PlaneGeometry(w, H); g0.translate(0, -H / 2, 0); const m = new T.Mesh(g0, bm); m.castShadow = m.receiveShadow = true; const rl = new T.Mesh(cyl(.05, .05, w, 14), bm); rl.rotation.z = PI / 2; rl.castShadow = true; g.add(m, rl); g.position.set(x, Y + Q.atas, z); g.rotation.y = ry; scene.add(g); return { g, m, rl }; };
    W.tirai = { fr, b: [mkB(Q.x1 - Q.x0 - .08, (Q.x0 + Q.x1) / 2, Q.z, 0), mkB(Q.z - Q.z0 - .08, Q.x0, (Q.z + Q.z0) / 2, PI / 2)] };
    W.setTirai = (on, v) => { fr.visible = on; W.tirai.b.forEach((q, i) => { const k = Math.max(.02, Math.min(1, v * 2 - i)); q.g.visible = on; q.m.scale.y = k; q.rl.position.y = -H * k * .0; q.rl.scale.set(1 + (1 - k) * .9, 1, 1 + (1 - k) * .9); }); }; }

  /* ---------- lingkungan ---------- */
  scenery(S, scene, M, low, W);
  const st = S.build(); st.children.forEach(m => { if (['grass', 'pave', 'asphalt', 'tile'].includes(m.name)) m.castShadow = false; }); scene.add(st);
  sky(scene, W);

  W.refresh = c => { for (const s of [W.sign, W.menu, ...W.plang]) { const g = s.c.getContext('2d'); s.draw(g, s.c.width, s.c.height); s.t.needsUpdate = true; } };
  return W;
}

/* Isi kios tetangga, terlihat saat pintunya sudah dibuka. Jenis usahanya hanya contoh. */
function shopGoods(b, k, x, low) {
  const a = (key, g, c, px, py, pz, rx, ry, rz) => b.add(key, g, c, mat(x + px, Y + py, pz, rx, ry, rz)), C = [0xc8402c, 0xe0b437, 0x2f7d5b, 0x24589b, 0xefe9da, 0xd9762a], pilih = l => l[(rnd() * l.length) | 0];
  a('wall', box(3.8, 3, .04, 2), [0xe6dfcd, 0xdfe3dc, 0xe8dcc6][k % 3], 0, 1.5, -3.6);
  const rak = (w, px, pz, ys, d = .36) => { for (const y of ys) a('wood', box(w, .025, d, .8), 0, px, y, pz); for (const s of [-1, 1]) a('wood', box(.03, ys[ys.length - 1] + .35, d, .8), 0, px + s * w / 2, (ys[ys.length - 1] + .35) / 2, pz); };
  const kaleng = (px, py, pz, r, h, c) => { a('metal', cyl(r, r, h, low ? 9 : 14), 0xcfd5d8, px, py + h / 2, pz); a('satin', cyl(r * 1.02, r * 1.02, h * .8, low ? 9 : 14, true), c, px, py + h / 2, pz); }, dus = (px, py, pz, w, h, d, c) => { a('matte', rbox(w, h, d, .006), c, px, py + h / 2, pz); a('satin', box(w * .7, h * .34, .004), 0xf6f2e6, px, py + h * .56, pz + d / 2 + .003); };
  const botol = (px, py, pz, c, t = 0xc8402c) => { a('gloss', lathe([[0, 0], [.036, 0], [.038, .012], [.038, .13], [.014, .19], [.013, .22], [0, .22]], low ? 9 : 14), c, px, py, pz); a('satin', cyl(.015, .015, .02, 9), t, px, py + .225, pz); };
  const meja = (w, px, pz, h = .86, d = .55) => { a('wood', box(w, h, .03, .9), 0, px, h / 2, pz + d / 2); a('satin', box(w + .06, .035, d + .06), 0xf2efe6, px, h + .015, pz); for (const s of [-1, 1]) a('wood', box(.03, h, d, .9), 0, px + s * w / 2, h / 2, pz); };
  if (k === 1) { // tukang cukur: cermin, meja, dua kursi, handuk
    for (const s of [-1, 1]) { a('wood', box(1.1, 1.3, .03, .8), 0, s * .85, 1.55, -3.55); a('gloss', box(1, 1.2, .01), 0xaebfc6, s * .85, 1.55, -3.53); a('wood', box(1.1, .04, .36, .8), 0, s * .85, .82, -3.4); for (let i = 0; i < 5; i++) botol(s * .85 - .4 + i * .13, .84, -3.45, pilih([0x3a7fb0, 0xd9a441, 0x58936b, 0xe8e4d8]), 0x22262a);
      a('metal', cyl(.24, .26, .04, 22), 0x9aa1a5, s * .85, .02, -2.5); a('metal', cyl(.045, .045, .4, 12), 0xb8bec1, s * .85, .24, -2.5); a('satin', rbox(.52, .13, .5, .04), 0x7a1f22, s * .85, .5, -2.5); a('satin', rbox(.5, .56, .12, .04), 0x7a1f22, s * .85, .88, -2.27, .16); a('satin', rbox(.24, .15, .09, .03), 0x7a1f22, s * .85, 1.28, -2.2, .16); for (const q of [-1, 1]) a('metal', rbox(.05, .05, .42, .015), 0xb8bec1, s * .85 + q * .3, .72, -2.5); a('metal', box(.34, .03, .2), 0xb8bec1, s * .85, .22, -2.92); }
    a('wood', box(.36, .03, .3, .8), 0, -1.72, .86, -2.9); for (const q of [-.12, .12]) a('metal', box(.02, .16, .24), 0x9aa1a5, -1.76, .77, -2.9 + q, .5);
    for (let i = 0; i < 6; i++) a('cloth', rbox(.26, .05, .2, .02), pilih([0xf0ede2, 0x6fa3c9, 0xe9e3d1]), -1.7, .9 + i * .055, -2.9); for (let i = 0; i < 9; i++) a('satin', cyl(.06, .06, .05, 14), [0xc8202c, 0xf4f4f0, 0x24589b][i % 3], 1.62, 1.5 + i * .05, -.32); a('gloss', new T.SphereGeometry(.07, 14, 10), 0xf4f4f0, 1.62, 2.0, -.32); }
  if (k === 2) { // sembako: rak penuh, karung beras, telur, galon, renteng sachet
    rak(3.5, 0, -3.35, [.3, .72, 1.14, 1.56, 1.98]); for (const [j, y] of [.31, .73, 1.15, 1.57, 1.99].entries()) for (let i = 0; i < (low ? 14 : 20); i++) { const px = -1.65 + i * (3.3 / (low ? 13 : 19)), c = C[(i >> 1) * 3 % 6]; if (j === 0) dus(px, y, -3.35, .15, .3, .26, pilih(C)); else if (j === 1) botol(px, y, -3.3, i % 6 < 3 ? 0xd9a92a : 0x3a2413, i % 6 < 3 ? 0xe9e2cf : 0xc8402c); else if (j === 2) { kaleng(px, y, -3.28, .045, .11, c); kaleng(px, y + .112, -3.3, .045, .11, c); } else if (j === 3) dus(px, y, -3.33, .14, .22, .2, C[(i >> 2) % 6]); else kaleng(px, y, -3.3, .065, .16, C[(i >> 2) * 5 % 6]); }
    for (let i = 0; i < 5; i++) { a('cloth', rbox(.52, .17, .78, .07), i % 2 ? 0xf1ece0 : 0xe6dfcb, -1.35 + (i % 2) * .04, .1 + i * .155, -1.5, 0, (i % 3) * .05); a('satin', box(.22, .004, .3), i % 2 ? 0x2f7d5b : 0xc8402c, -1.35, .19 + i * .155, -1.5); }
    meja(1.7, .75, -1.35); for (let j = 0; j < 3; j++) { a('matte', rbox(.3, .035, .3, .01), 0xb9ac92, 1.25, .915 + j * .062, -1.35); for (let i = 0; i < (low ? 0 : 25); i++) if (j === 2) a('satin', new T.SphereGeometry(.021, 8, 6), 0xcf9a72, 1.25 - .11 + (i % 5) * .055, .945 + j * .062, -1.46 + (i / 5 | 0) * .055); } for (let i = 0; i < 4; i++) a('glass', cyl(.07, .07, .2, 14), 0, .2 + i * .19, .99, -1.32); for (let i = 0; i < 4; i++) a('matte', cyl(.062, .062, .13, 14), C[i], .2 + i * .19, .965, -1.32);
    for (let i = 0; i < 2; i++) { a('gloss', cyl(.135, .135, .34, 18), 0x5f9fd0, -.55 + i * .3, .2, -.9); a('gloss', cyl(.05, .11, .1, 16), 0x5f9fd0, -.55 + i * .3, .42, -.9); a('satin', cyl(.032, .032, .05, 12), 0xe9eff2, -.55 + i * .3, .49, -.9); }
    for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) a('satin', box(.065, .085, .008), C[(i * 5) % 6], -1.5 + i * .29, 2.42 - j * .092, -.45, 0, (i + j) % 3 * .08); a('metal', cyl(.008, .008, 3.5, 6), 0x9aa1a4, 0, 2.5, -.45, 0, 0, PI / 2); }
  if (k === 3) { // jus: meja, buah, dua blender, gelas plastik
    meja(2.9, 0, -.95, .92, .6); for (let i = 0; i < 6; i++) { const c = [0xe58a22, 0xc3262c, 0x4d6b2a, 0xe8b52c, 0xb5245c, 0x7fae3c][i], r = [.045, .042, .045, .05, .048, .04][i]; a('wood', box(.36, .09, .3, .5), 0, -1.12 + i * .4, .99, -.88, .22); for (let j = 0; j < 9; j++) a('satin', new T.SphereGeometry(r, low ? 8 : 14, low ? 6 : 10).scale(1, i === 2 || i === 3 ? 1.25 : 1, 1), c, -1.23 + i * .4 + (j % 3) * .108 + R(-.01, .01), 1.05 + (2 - (j / 3 | 0)) * .024, -.98 + (j / 3 | 0) * .1); }
    rak(3.3, 0, -3.35, [.9, 1.35, 1.8]); for (let i = 0; i < 2; i++) { a('satin', rbox(.17, .16, .17, .03), 0xe9ecee, -.6 + i * .5, .995, -3.3); a('glass', cyl(.075, .055, .22, 16), 0, -.6 + i * .5, 1.2, -3.3); a('gloss', cyl(.064, .055, .13, 16), i ? 0xe8952c : 0x9fbf4e, -.6 + i * .5, 1.16, -3.3); a('matte', cyl(.06, .06, .03, 14), 0x1d1f22, -.6 + i * .5, 1.33, -3.3); } for (let i = 0; i < 16; i++) a('glass', cyl(.045, .034, .42, 12), 0, -1.45 + i * .19, 1.58, -3.35); for (let i = 0; i < 12; i++) kaleng(-1.4 + i * .25, 1.815, -3.35, .06, .15, C[i % 6]); }
  if (k === 4) { // fotokopi: mesin besar, rim kertas, alat tulis
    a('satin', rbox(1.05, .92, .66, .03), 0xd9dcda, -1.05, .5, -2.2); a('matte', rbox(1.0, .1, .6, .02), 0x3a3f43, -1.05, 1.01, -2.2); a('satin', rbox(.98, .07, .5, .02), 0xe7e9e7, -1.05, 1.09, -2.24, -.05); a('gloss', box(.26, .1, .02), 0x5fa7c9, -.82, 1.05, -1.9, -.7); for (const y of [.26, .46, .66]) a('matte', box(.86, .012, .01), 0x8d9395, -1.05, y, -1.865); a('satin', box(.3, .02, .42), 0xc9cdcc, -.42, .8, -2.2, 0, 0, .18);
    rak(3.5, 0, -3.35, [.35, .8, 1.25, 1.7, 2.1]); for (let i = 0; i < 15; i++) { for (let j = 0; j < 4; j++) { a('matte', rbox(.2, .055, .29, .004), 0xf7f6f0, -1.6 + i * .228, .39 + j * .058, -3.33); } dus(-1.6 + i * .228, .815, -3.35, .19, .28, .2, C[(i >> 1) % 6]); } for (let i = 0; i < 34; i++) a('satin', box(.075, R(.24, .31), .22), C[(i * 5) % 6], -1.62 + i * .098, 1.41, -3.35, 0, 0, R(-.03, .03)); for (let i = 0; i < 9; i++) { a('glass', cyl(.05, .05, .12, 12), 0, -1.5 + i * .36, 1.78, -3.3); for (let j = 0; j < 6; j++) a('satin', cyl(.005, .005, .16, 5), C[j], -1.5 + i * .36 + Math.cos(j) * .025, 1.81, -3.3 + Math.sin(j) * .025, .12 * Math.sin(j), 0, .12 * Math.cos(j)); }
    meja(1.9, .75, -1.1, .9); a('glass', box(1.8, .22, .5), 0, .75, 1.04, -1.1); for (let i = 0; i < 22; i++) a('satin', rbox(.06, .02, .3, .005), C[(i * 7) % 6], -.05 + i * .076, .95, -1.1); }
  if (k === 6) { // pulsa dan token: etalase kaca, kotak ponsel, daftar harga
    for (const px of [-.9, .9]) { a('metal', box(1.6, .05, .5), 0xb8bec1, px, .1, -1); for (const y of [.38, .68]) a('glass', box(1.56, .008, .46), 0, px, y, -1); a('glass', box(1.6, .9, .5), 0, px, .55, -1); a('metal', box(1.62, .03, .52), 0xb8bec1, px, 1.01, -1); for (let i = 0; i < 9; i++) for (const y of [.13, .39, .69]) { const q = -.7 + i * .175; if (y < .2) dus(px + q, y, -1, .1, .19, .16, pilih([0xf4f4f0, 0x24589b, 0x1d1f22, 0xe9e2cf])); else { a('gloss', rbox(.072, .15, .009, .008), pilih([0x15171a, 0x2d3f66, 0xdfe3e5, 0x5b2f3f]), px + q, y + .085, -.95, -.35); a('lampu', rbox(.062, .134, .002, .005), 0x9fc3ee, px + q, y + .087, -.944, -.35); } } }
    a('satin', box(3.4, 1.7, .03), 0x1f4d8c, 0, 1.75, -3.56); for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) { a('satin', box(.26, .2, .012), C[(i * 3 + j) % 6], -1.45 + i * .322, 1.12 + j * .3, -3.535); a('matte', box(.18, .035, .004), 0xf8f6ee, -1.45 + i * .322, 1.1 + j * .3, -3.526); } a('satin', rbox(.5, .32, .03, .01), 0x17191c, .2, 1.24, -1.05, -.2); a('matte', box(.44, .26, .004), 0x6fb1e0, .2, 1.243, -1.032, -.2); }
  if (k === 7) { // laundry: mesin cuci, tumpukan baju, gantungan
    for (let i = 0; i < 3; i++) { const px = -1.25 + i * .72; a('gloss', rbox(.62, .86, .6, .03), 0xf1f3f3, px, .45, -3.1); a('metal', new T.TorusGeometry(.19, .026, 10, 30), 0xb8bec1, px, .47, -2.79); a('gloss', cyl(.17, .17, .02, 26).rotateX(PI / 2), 0x27333b, px, .47, -2.79); a('satin', box(.5, .09, .01), 0xd5dadc, px, .81, -2.795); a('matte', cyl(.028, .028, .02, 14).rotateX(PI / 2), 0x35393c, px + .18, .81, -2.785); }
    rak(3.5, 0, -3.35, [1.25, 1.65, 2.05]); for (let i = 0; i < 11; i++) for (const y of [1.27, 1.67]) for (let j = 0; j < 4; j++) a('cloth', rbox(.25, .055, .28, .022), pilih([0xf1ece0, 0x7f9fc0, 0xc9807a, 0x5d6f8a, 0xe3d3ad, 0x8fa98a, 0x3a4560]), -1.55 + i * .31, y + .03 + j * .057, -3.33); for (let i = 0; i < 6; i++) botol(-1.4 + i * .2, 2.065, -3.33, [0x3a7fb0, 0xc9508a][i % 2], 0xf4f4f0);
    meja(1.8, .7, -1.05); a('satin', cyl(.17, .13, .26, 20, true), 0x3f7fbf, .2, 1.03, -1.05); for (let i = 0; i < 3; i++) a('cloth', rbox(.36, .07, .3, .03), [0xf1ece0, 0x9fb7cf, 0xd8a79c][i], .95, .925 + i * .075, -1.05); a('metal', cyl(.012, .012, 1.5, 8), 0xb8bec1, -1.0, 1.75, -1.7, 0, 0, PI / 2); for (const s of [-1.72, -.28]) a('metal', cyl(.012, .012, 1.75, 8), 0xb8bec1, s, .875, -1.7); for (let i = 0; i < 9; i++) { a('cloth', rbox(.035, .72, .42, .016), pilih([0xf4f1e8, 0x6f8fb4, 0x3a4560, 0xb8605a, 0xd9c089, 0x72917a]), -1.6 + i * .15, 1.34, -1.7, 0, R(-.12, .12)); } }
  if (k === 8) { // warung nasi: etalase lauk, piring, meja dan bangku
    meja(1.9, -.75, -1.0, .88, .5); a('glass', box(1.84, .44, .48), 0, -.75, 1.13, -1.0); a('wood', box(1.88, .03, .52, .8), 0, -.75, 1.365, -1.0); for (let i = 0; i < 6; i++) { const px = -1.5 + i * .3; a('baja', lathe([[0, 0], [.1, 0], [.125, .045], [.121, .046], [.096, .006], [0, .006]], low ? 14 : 24), 0xffffff, px, .915, -.97); const c = [0x8c3a14, 0x4f7a2e, 0xc98a2c, 0x7a4a22, 0xc2481f, 0xd9b45a][i]; for (let j = 0; j < 11; j++) a('satin', new T.SphereGeometry(R(.018, .03), 8, 6).scale(1.2, .7, 1), new T.Color(c).offsetHSL(0, 0, R(-.05, .05)), px + Math.cos(j * 2.4) * .068 * Math.sqrt(j / 11), .945 + (j < 4 ? .016 : 0), -.97 + Math.sin(j * 2.4) * .068 * Math.sqrt(j / 11)); }
    for (let i = 0; i < 9; i++) a('gloss', lathe([[0, 0], [.06, 0], [.105, .016], [.103, .02], [.058, .006], [0, .006]], 20), 0xf4f2ea, .02, 1.385 + i * .009, -1.0); a('satin', cyl(.16, .15, .26, 22), 0xe9ecee, .05, 1.04, -3.2); a('satin', new T.SphereGeometry(.16, 20, 8, 0, 7, 0, PI / 2).scale(1, .45, 1), 0xdfe3e5, .05, 1.17, -3.2); rak(1.6, .1, -3.35, [.9, 1.4]); for (let i = 0; i < 8; i++) botol(-.5 + i * .16, 1.415, -3.35, i % 2 ? 0x3a1a0c : 0xb3261c, 0xe9e2cf);
    a('wood', box(1.0, .035, .6, .7), 0, 1.15, .74, -2.1); for (const [q, w] of [[-.42, -.24], [.42, -.24], [-.42, .24], [.42, .24]]) a('wood', box(.05, .72, .05, .7), 0, 1.15 + q, .36, -2.1 + w); for (const s of [-1, 1]) { a('wood', box(1.0, .035, .26, .7), 0, 1.15, .45, -2.1 + s * .55); for (const q of [-.42, .42]) a('wood', box(.05, .44, .2, .7), 0, 1.15 + q, .22, -2.1 + s * .55); } a('gloss', cyl(.035, .035, .12, 14), 0xc8402c, 1.05, .82, -2.1); a('gloss', cyl(.035, .035, .12, 14), 0x3a1a0c, 1.17, .82, -2.1); }
}

function scenery(S, scene, M, low, W) {
  const house = (x, z, w, d, c, rc, ry = 0, h = 3) => { const o = mat(x, 0, z, 0, ry), a = (k, g, cl, m) => S.add(k, g, cl, o.clone().multiply(m)); a('wall', box(w, h, d, 2), c, mat(0, h / 2, 0)); const g = new T.CylinderGeometry(.01, 1, 1.9, 4, 1); g.rotateY(PI / 4); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 8, u.getY(i) * 2.4); a('genteng', g, rc, mat(0, h + .9, 0, 0, 0, 0, w * .82, 1, d * .82)); a('matte', box(.95, 2.1, .06), 0x5d3b22, mat(0, 1.05, -d / 2 - .02)); for (const s of [-1, 1]) { a('satin', box(1.1, 1.05, .06), 0x33434c, mat(s * w * .29, 1.6, -d / 2 - .02)); a('matte', box(1.24, .07, .1), 0xf2efe6, mat(s * w * .29, 2.16, -d / 2 - .02)); a('matte', box(1.24, .07, .1), 0xf2efe6, mat(s * w * .29, 1.04, -d / 2 - .02)); } };
  const ruko = (x, z, w, d, c, ry = 0) => { const o = mat(x, 0, z, 0, ry), a = (k, g, cl, m) => S.add(k, g, cl, o.clone().multiply(m)); a('wall', box(w, 3.9, d, 2), c, mat(0, 1.95, 0)); a('metal', box(w + .8, .1, d + 1.2), 0xb4babc, mat(0, 4.0, -.4, .05)); const n = Math.round(w / 3.6); for (let i = 0; i < n; i++) { a('slat', box(3, 2.5, .05), 0x8f979a, mat(-w / 2 + (i + .5) * w / n, 1.27, -d / 2 - .02)); for (let y = .2; y < 2.4; y += .16) a('matte', box(3, .02, .02), 0x6b7376, mat(-w / 2 + (i + .5) * w / n, y, -d / 2 - .05)); } };
  // seberang Jl. Diponegoro
  ruko(-9, 33.5, 15, 8, 0xdcdfdc); house(-24, 34, 10, 9, 0xe9dcc8, 0x9b4a2b); house(-36.5, 33.5, 10, 8, 0xdfe6da, 0xa4532f); house(-49, 34, 10, 9, 0xeadcc4, 0x8d4b33); house(-62, 34, 10, 9, 0xd5dfe6, 0xa85a35); house(-20, 47, 12, 9, 0xe4e6dc, 0x9b4a2b); house(-5, 47, 12, 9, 0xe9e1cf, 0xa4532f);
  // ujung tenggara deretan dan sisi barat daya lapangan
  house(-31, .5, 9, 8, 0xe4dcc6, 0xa85a35, PI); house(-44, -40, 11, 9, 0xe9dcc8, 0x8d4b33, PI); house(-30, -46, 12, 8, 0xdae2e2, 0xa4532f, PI); house(-14, -47, 10, 8, 0xe4e6dc, 0x9b4a2b, PI); house(4, -47, 12, 8, 0xe9e1cf, 0xa85a35, PI); house(-62, 0, 9, 10, 0xe9e1cf, 0x9b4a2b, PI);
  // seberang Jl. Sultan Fatah
  for (const [z, c, r] of [[-44, 0xdfe6da, 0x9b4a2b], [-27, 0xeadcc4, 0xb0602f], [-9, 0xe4e6dc, 0x8d4b33], [28, 0xd5dfe6, 0xa4532f], [46, 0xe9dcc8, 0x9b4a2b]]) house(60, z, 12, 10, c, r, PI / 2, 3.4);
  for (let z = -60; z < 62; z += 3) { S.add('satin', box(.12, 1.3, .12), 0xf3f1ea, mat(52, .65, z)); S.add('satin', box(.05, .06, 3), 0xf3f1ea, mat(52, 1.1, z + 1.5)); S.add('satin', box(.05, .06, 3), 0xf3f1ea, mat(52, .55, z + 1.5)); }
  // tembok rendah lapangan di sisi Jl. Sultan Fatah, rangka hijau di ujung deretan (terlihat di foto)
  S.add('wall', box(.2, 1.4, 36, 2), 0xd9d2c0, mat(24.6, .7, -28)); for (const x of [20.2, 23.2]) for (const z of [-3.6, -.4]) S.add('satin', box(.1, 3.6, .1), 0x2f9a55, mat(x, 1.8, z)); for (let i = 0; i < 6; i++) S.add('satin', box(.06, .06, 3.3), 0x2f9a55, mat(20.2 + i * .6, 3.6, -2)); for (const z of [-3.6, -.4]) S.add('satin', box(3.1, .1, .1), 0x2f9a55, mat(21.7, 3.6, z));
  // tiang listrik + kabel sepanjang Jl. Diponegoro
  const poles = [-68, -44, -20, 6], pz = 26.4; for (const x of poles) { S.add('concrete', cyl(.09, .15, 8, 10), 0xffffff, mat(x, 4, pz)); S.add('metal', box(.08, .08, 1.5), 0x777d80, mat(x, 7.4, pz)); }
  const wire = new Batch(M); for (let i = 0; i < 3; i++) for (const dz of [-.6, 0, .6]) { const a = poles[i], b = poles[i + 1]; wire.add('matte', tube([[a, 7.5, pz + dz], [(a * 3 + b) / 4, 7.1, pz + dz], [(a + b) / 2, 6.95, pz + dz], [(a + 3 * b) / 4, 7.1, pz + dz], [b, 7.5, pz + dz]], .006, 16, 4), 0x1c1c1c); } scene.add(wire.build({ cast: false }));
  // papan nama jalan di simpang
  const plang = (t, x, z, ry) => { const q = signTex((g, w, h) => { g.fillStyle = '#0d6b3f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, t, '"Archivo Black", Arial, sans-serif', w - 70, 76); g.fillText(t, w / 2, h / 2 + 4); }, 768, 150); W.plang.push(q); const m = new T.Mesh(new T.PlaneGeometry(2.0, .39), new T.MeshStandardMaterial({ map: q.t, side: T.DoubleSide, roughness: .5 })); m.position.set(x, 2.75, z); m.rotation.y = ry; scene.add(m); };
  W.plang = []; S.add('metal', cyl(.04, .04, 3, 10), 0x8d9599, mat(21.6, 1.5, 7.9)); plang('Jl. Diponegoro', 21.6, 7.96, 0); plang('Jl. Sultan Fatah', 21.6, 7.9, PI / 2); W.plang.push();
  // tulisan di tanah, hanya tampil pada sudut "Peta lokasi"
  W.label = new T.Group(); scene.add(W.label); const tulis = (t, x, z, w, ry) => { const q = signTex((g, W2, h) => { g.clearRect(0, 0, W2, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; fit(g, t, '"Archivo Black", Arial, sans-serif', W2 - 60, 110); g.lineWidth = 22; g.strokeStyle = '#14407a'; g.strokeText(t, W2 / 2, h / 2); g.fillStyle = '#fff'; g.fillText(t, W2 / 2, h / 2); }, 1024, 160); W.plang.push(q); const m = new T.Mesh(new T.PlaneGeometry(w, w * 160 / 1024), new T.MeshBasicMaterial({ map: q.t, transparent: true, depthTest: false, fog: false, toneMapped: false })); m.rotation.set(-PI / 2, 0, ry); m.position.set(x, .3, z); m.renderOrder = 9; W.label.add(m); };
  tulis('Jl. Diponegoro', -6, 14.5, 26, 0); tulis('Jl. Sultan Fatah', 38, 2, 34, PI / 2); tulis('Bekas Terminal Bintoro', -14, -22, 34, 0); W.label.visible = false;
  // pohon rindang: versi dekat dan versi hemat untuk yang jauh
  const mk = (det, daun) => { const tree = new Batch(M); tree.add('matte', tube([[0, 0, 0], [.1, 1.2, 0], [0, 2.6, .1]], .15, 10, 8), 0x6d5842); for (let i = 0; i < 9; i++) { const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const a = p.getX(j), b = p.getY(j), c = p.getZ(j), n = 1 + .13 * Math.sin(a * 9 + i) * Math.sin(b * 8 + i * 2) + .1 * Math.sin(c * 13 + a * 7); p.setXYZ(j, a * n, b * n, c * n); g.attributes.normal.setXYZ(j, a + .5 * Math.sin(b * 21 + c * 9), b + .5 * Math.sin(c * 19 + a * 12), c + .5 * Math.sin(a * 23 + b * 11)); } const r = R(.75, 1.15); tree.add('matte', g, new T.Color(0x3f6a26).offsetHSL(0, 0, R(-.04, .05)), mat(R(-1.1, 1.1), 3.2 + R(-.5, 1.1), R(-1.1, 1.1), 0, 0, 0, r, r * .8, r)); }
    for (let i = 0; i < daun; i++) { const a = rnd() * 6.283, q = rnd() * 2 - 1, e = Math.sqrt(1 - q * q), l = R(.1, .2); tree.add('cloth', new T.PlaneGeometry(l, l * 1.7), new T.Color(0x4f7d2e).offsetHSL(R(-.02, .03), 0, R(-.07, .08)), mat(Math.cos(a) * e * R(1.6, 2.1), 3.5 + q * R(1.2, 1.6), Math.sin(a) * e * R(1.6, 2.1), rnd() * 3, rnd() * 6, rnd() * 3)); } return tree.build(); };
  const near = mk(low ? 3 : 6, low ? 300 : 900), farT = mk(low ? 1 : 2, low ? 60 : 260); let ti = 0; const pohon = (g, x, z, s) => { const c = g.clone(); c.position.set(x, -.05, z); c.rotation.y = ti++ * 2.1; c.scale.setScalar(s); scene.add(c); };
  pohon(near, 22.4, 3.4, 1.75); pohon(near, 20.8, -7.5, 1.2); pohon(near, -25.6, 4.6, 1.1); pohon(near, -14, 28.6, 1.05); pohon(near, -2, 28.8, .95);
  // taman segitiga di seberang, dekat simpang
  for (const [x, z, s] of [[5, 30, 1.2], [9, 30.5, 1.35], [13, 31, 1.5], [17, 31, 1.45], [21, 31.5, 1.5], [10, 35.5, 1.3], [15, 36.5, 1.5], [20, 37, 1.5], [16, 42, 1.4], [21, 43, 1.5], [21, 49, 1.4]]) pohon(farT, x, z, s);
  for (const x of [-29, -41.5, -55, -68, -80]) pohon(farT, x, 28.8, 1.1); for (let z = -56; z < 64; z += 8.5) pohon(farT, 50.4, z, 1.15);
  for (const [x, z, s] of [[-36, -7, 1.2], [-40, 4, 1.3], [-52, -14, 1.4], [-55, -28, 1.3], [-22, -36, .8], [21, -40, 1.2], [14, -42, 1.3], [-24, -20, .6]]) pohon(farT, x, z, s);
  S.add('grass', box(24, .14, 24, 3), 0xffffff, mat(13, .0, 39.5));
  // kejauhan: Demak datar
  const far = new Batch(M); for (let i = 0; i < 150; i++) { const a = i / 150 * 6.283, r = R(108, 128), h = R(3, 6); far.add('matte', new T.IcosahedronGeometry(1, 1), new T.Color(0x5d7752).offsetHSL(0, -.05, R(-.03, .05)), mat(Math.cos(a) * r, h * .35, Math.sin(a) * r, 0, rnd() * 6, 0, R(5, 9), h, R(5, 9))); } scene.add(far.build({ cast: false }));
  const gd = new T.Mesh(new T.CircleGeometry(190, 48).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x6b8240, roughness: 1 })); gd.position.y = -.25; scene.add(gd);
}

/* ---------- langit & matahari ---------- */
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
  W.hemi = new T.HemisphereLight(0xffffff, 0x8a7d68, 1); scene.add(W.hemi); scene.fog = new T.Fog(0xffffff, 70, 210);
  const key = [ // tinggi matahari → warna
    [-12, 0x060b18, 0x141b2c, 0x20180f, 0x20304a, .05, 0], [-6, 0x16284a, 0x5a5a72, 0x9a4a22, 0x4a5f8a, .22, .02], [-1, 0x3a62a0, 0xe0a582, 0xff7a30, 0x8f9fc0, .5, .3], [4, 0x4f86c6, 0xf3cfa6, 0xffa050, 0xbccbe0, .7, .75], [15, 0x4a8bd6, 0xdce6ea, 0xffd9a0, 0xd3e2f2, .85, .95], [45, 0x3f86dc, 0xcfe2f0, 0xfff0d0, 0xdcebfa, .95, 1], [90, 0x3a80d8, 0xc8deef, 0xfff4e0, 0xdcebfa, 1, 1]].map(k => [k[0], ...k.slice(1, 5).map(c => new T.Color(c)), k[5], k[6]]);
  const lerpC = (o, a, b, t) => o.copy(a).lerp(b, t);
  W.setShadow = r => { const k = r > 24 ? 2.1 : 1; if (k === W.sk) return; W.sk = k; c.left = -17 * k; c.right = 17 * k; c.top = 15 * k; c.bottom = -13 * k; c.updateProjectionMatrix(); };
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
