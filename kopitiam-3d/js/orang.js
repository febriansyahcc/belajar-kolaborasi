/* Manusia. Model, tekstur, dan rekaman gerak dari Microsoft Rocketbox (MIT), dikemas ulang di folder orang/.
   Satu orang = kepala + badan yang dipasangkan pada rangka yang sama. Rangka dihitung sendiri dengan larik datar supaya ringan. */
(function () {
'use strict';
const T = THREE, KT = window.KT, PI = Math.PI, { sin, cos, min, max, abs, sqrt, atan2, acos, hypot } = Math;
const jepit = (v, a, b) => v < a ? a : v > b ? b : v, halus = t => { t = jepit(t, 0, 1); return t * t * (3 - 2 * t); }, putar = a => atan2(sin(a), cos(a));

/* ---------- muat aset ---------- */
const BAG = {}, G = { klip: {}, rk: {} };
const buf = s => { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a.buffer; };
KT.bagian = (I, geo, c, n, m) => { BAG[I.n] = { I, geo, gbr: [c, n, m] }; };
KT.gerakan = (I, b) => {
  const B = buf(b); G.nama = I.tul; G.par = I.par; G.id = Object.fromEntries(I.tul.map((n, i) => [n, i]));
  for (const g in I.rangka) { const n = I.par.length, t = new Float32Array(n * 3), q = new Float32Array(n * 4), wq = new Float32Array(n * 4), wp = new Float32Array(n * 3); I.rangka[g].forEach((r, i) => { for (let k = 0; k < 3; k++) t[i * 3 + k] = r[k] / 100; for (let k = 0; k < 4; k++) q[i * 4 + k] = r[3 + k]; }); const R = G.rk[g] = { t, q, wq, wp, p0: [t[0], t[1], t[2]] }; maju(R, q, R.p0, wq, wp); }
  for (const k in I.klip) { const c = I.klip[k]; G.klip[k] = { d: c.d, l: c.l, s: c.s, n: c.n, nf: c.nf, p: new Int16Array(B, c.p, c.n * 3), q: new Int16Array(B, c.q, c.n * 92), f: new Int16Array(B, c.f, c.nf * 120) }; }
};
const N = 58; // 0-22 badan, 23-37 jari kiri, 38-52 jari kanan, 53-57 mata, kelopak, rahang
KT.muatOrang = (nama, dir, lapor) => { let n = 0; const siap = k => k === 'gerak' ? G.par : BAG[k]; return Promise.all(nama.map(k => new Promise(ok => { const beres = () => { n++; if (lapor) lapor(n / nama.length); ok(!!siap(k)); }; if (siap(k)) return beres(); const s = document.createElement('script'); s.src = dir + k + '.js'; s.async = true; s.onload = beres; s.onerror = beres; document.head.appendChild(s); }))); };
KT.orangSiap = k => !!(BAG[k] && G.par);

/* ---------- kuaternion di larik datar ---------- */
function kali(o, i, a, j, b, k) { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = w * X + x * W + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W; o[i + 3] = w * W - x * X - y * Y - z * Z; }
function arah(o, i, q, j, x, y, z) { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx; }
function campur(o, i, a, j, w) { let x = a[j], y = a[j + 1], z = a[j + 2], v = a[j + 3]; const s = o[i] * x + o[i + 1] * y + o[i + 2] * z + o[i + 3] * v < 0 ? -w : w, u = 1 - w; x = o[i] * u + x * s; y = o[i + 1] * u + y * s; z = o[i + 2] * u + z * s; v = o[i + 3] * u + v * s; const l = 1 / (sqrt(x * x + y * y + z * z + v * v) || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = v * l; }
const tm = new Float32Array(8), tv = new Float32Array(3);
function maju(R, Q, P, WQ, WP, dari = 0, sampai = 53) { const par = G.par, t = R.t; for (let b = dari; b < sampai; b++) { const p = par[b], i = b * 4, j = b * 3; if (p < 0) { WQ[i] = Q[i]; WQ[i + 1] = Q[i + 1]; WQ[i + 2] = Q[i + 2]; WQ[i + 3] = Q[i + 3]; WP[j] = P[0]; WP[j + 1] = P[1]; WP[j + 2] = P[2]; } else { kali(WQ, i, WQ, p * 4, Q, i); arah(tv, 0, WQ, p * 4, t[j], t[j + 1], t[j + 2]); WP[j] = WP[p * 3] + tv[0]; WP[j + 1] = WP[p * 3 + 1] + tv[1]; WP[j + 2] = WP[p * 3 + 2] + tv[2]; } } }
// kuaternion dari sumbu x, y (z = x × y); masukan larik 3
function dariSumbu(o, i, X, Y) {
  const z0 = X[1] * Y[2] - X[2] * Y[1], z1 = X[2] * Y[0] - X[0] * Y[2], z2 = X[0] * Y[1] - X[1] * Y[0], m = X[0] + Y[1] + z2; let x, y, z, w;
  if (m > 0) { const s = .5 / sqrt(m + 1); w = .25 / s; x = (Y[2] - z1) * s; y = (z0 - X[2]) * s; z = (X[1] - Y[0]) * s; }
  else if (X[0] > Y[1] && X[0] > z2) { const s = 2 * sqrt(1 + X[0] - Y[1] - z2); w = (Y[2] - z1) / s; x = .25 * s; y = (Y[0] + X[1]) / s; z = (z0 + X[2]) / s; }
  else if (Y[1] > z2) { const s = 2 * sqrt(1 + Y[1] - X[0] - z2); w = (z0 - X[2]) / s; x = (Y[0] + X[1]) / s; y = .25 * s; z = (z1 + Y[2]) / s; }
  else { const s = 2 * sqrt(1 + z2 - X[0] - Y[1]); w = (X[1] - Y[0]) / s; x = (z0 + X[2]) / s; y = (z1 + Y[2]) / s; z = .25 * s; }
  o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w;
}
const norm = v => { const l = 1 / (hypot(v[0], v[1], v[2]) || 1); v[0] *= l; v[1] *= l; v[2] *= l; return v; };
// telapak: arah jari d, arah hadap telapak n
const tangan = (d, n) => { const X = norm(d.slice()), k = X[0] * n[0] + X[1] * n[1] + X[2] * n[2], Y = norm([n[0] - k * X[0], n[1] - k * X[1], n[2] - k * X[2]]), q = new Float32Array(4); dariSumbu(q, 0, X, Y); return q; };

/* ---------- membaca rekaman gerak (15 gambar per detik, jari 5) ---------- */
function contoh(k, t, Q, P) {
  const D = k.d; let u = k.l ? ((t % D) + D) % D : jepit(t, 0, D); const f = min(k.n - 1.0001, u * 15), i = f | 0, w = f - i, q = k.q, p = k.p, s = 1 / 32767, a = i * 92;
  const baca = (A, a, b, w, o) => { let x = A[a], y = A[a + 1], z = A[a + 2], v = A[a + 3]; const X = A[b], Y = A[b + 1], Z = A[b + 2], V = A[b + 3], u = 1 - w, r = x * X + y * Y + z * Z + v * V < 0 ? -w : w; x = x * u + X * r; y = y * u + Y * r; z = z * u + Z * r; v = v * u + V * r; const l = 1 / (sqrt(x * x + y * y + z * z + v * v) || 1); Q[o] = x * l; Q[o + 1] = y * l; Q[o + 2] = z * l; Q[o + 3] = v * l; };
  for (let j = 0; j < 92; j += 4) baca(q, a + j, a + 92 + j, w, j);
  const g = min(k.nf - 2, (i / 3) | 0), e = min(k.n - 1, (g + 1) * 3), r = jepit((f - g * 3) / (e - g * 3 || 1), 0, 1), c = g * 120; for (let j = 0; j < 120; j += 4) baca(k.f, c + j, c + 120 + j, r, 92 + j);
  for (let j = 0; j < 3; j++) P[j] = (p[i * 3 + j] * (1 - w) + p[i * 3 + 3 + j] * w) * 1e-4;
}
const akarZ = (k, t) => { const f = jepit(t, 0, k.d) * 15, i = min(k.n - 2, f | 0), w = min(1, f - i); return (k.p[i * 3 + 2] * (1 - w) + k.p[i * 3 + 5] * w) * 1e-4; };

/* ---------- bentuk dan bahan ---------- */
const RAPI = {}; // bagian yang sudah jadi geometri + tekstur
function siapkan(n, M) {
  if (RAPI[n]) return RAPI[n]; const { I, geo, gbr } = BAG[n], B = buf(geo), nv = I.nv, p = new Int16Array(B, 0, nv * 3), P = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { P[i * 3] = p[i * 3] / 32767; P[i * 3 + 1] = p[i * 3 + 1] / 32767 + .92; P[i * 3 + 2] = p[i * 3 + 2] / 32767; }
  const u8 = (o, k) => B.slice(o, o + k), at = { position: new T.BufferAttribute(P, 3), uv: new T.BufferAttribute(new Uint16Array(u8(nv * 6, nv * 4)), 2, true), normal: new T.BufferAttribute(new Int8Array(u8(nv * 10, nv * 4)), 4, true), skinIndex: new T.BufferAttribute(new Uint8Array(u8(nv * 14, nv * 4)), 4), skinWeight: new T.BufferAttribute(new Uint8Array(u8(nv * 18, nv * 4)), 4, true) };
  if (I.n[0] === 'b') { const a = new Uint8Array(B, nv * 10, nv * 4), t = new Uint8Array(nv); for (let i = 0; i < nv; i++) t[i] = a[i * 4 + 3] * 2; at.tutup = new T.BufferAttribute(t, 1, true); } // bagian baju yang tertutup kerudung
  let o = nv * 22; const G3 = I.lod.map(k => { const g = new T.BufferGeometry(); for (const a in at) g.setAttribute(a, at[a]); g.setIndex(new T.BufferAttribute(new Uint16Array(u8(o, k * 2)), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .95, 0), 1.3); g.boundingBox = new T.Box3(new T.Vector3(-1, -.1, -1), new T.Vector3(1, 2.2, 1)); o += k * 2; return g; });
  const tx = (s, srgb) => { if (!s) return null; const t = new T.Texture(); t.flipY = false; t.anisotropy = M.low ? 2 : 6; if (srgb) t.colorSpace = T.SRGBColorSpace; const im = new Image(); im.onload = () => { let g = im; if (M.low) { g = document.createElement('canvas'); g.width = im.width / 2; g.height = im.height / 2; g.getContext('2d').drawImage(im, 0, 0, g.width, g.height); } t.image = g; t.needsUpdate = true; r.kurang--; }; r.kurang++; im.src = 'data:image/webp;base64,' + s; return t; };
  const r = RAPI[n] = { I, geo: G3, kurang: 0 }; r.map = tx(gbr[0], true); r.nrm = M.low ? null : tx(gbr[1]); r.msk = tx(gbr[2]); BAG[n].gbr = BAG[n].geo = null; return r;
}
const PUTIH = new T.Color(1, 1, 1);
/* Satu program dipakai semua orang: warna baju (A), bawahan (B), kulit (K), dan motif batik diatur per orang. */
function bahan(r, w, kepala, sandar) {
  const m = new T.MeshStandardMaterial({ map: r.map, normalMap: r.nrm, roughness: 1, metalness: 0, side: T.DoubleSide, alphaTest: r.I.alfa ? .42 : 0 }); if (r.nrm) m.normalScale.set(kepala ? .8 : 1, kepala ? -.8 : -1);
  const c = (h, d) => h != null ? new T.Color(h) : d ? new T.Color().setRGB(d[0], d[1], d[2]) : PUTIH, U = m.userData.u = { uMsk: { value: r.msk }, uA: { value: c(w.A, r.I.A) }, uB: { value: c(w.B, r.I.B) }, uK: { value: w.K || PUTIH }, uM: { value: c(w.M) }, uTipe: { value: w.motif || 0 }, uSandar: { value: sandar }, uRapat: { value: w.rapat || 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vIkat; uniform vec4 uSandar;${kepala ? '' : ' attribute float tutup; uniform float uRapat;'}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vIkat = position;${kepala ? '' : ' transformed -= normal * (tutup * uRapat);'}`)
      // sandaran kursi menahan punggung dan kain: titik di belakang bidang sandaran ditarik ke depannya
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
{ float a = uSandar.x + uSandar.y * max(transformed.y, .65), h = clamp(.5 + .5 * (a - transformed.z) / .02, 0., 1.); transformed.z = mix(transformed.z, mix(transformed.z, a, h) + .02 * h * (1. - h), uSandar.z * (1. - smoothstep(uSandar.w, uSandar.w + .1, transformed.y))); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vIkat; uniform sampler2D uMsk; uniform vec3 uA, uB, uK, uM; uniform float uTipe; vec3 msk;
float batik(vec2 p){ float k=uTipe<1.5?21.:uTipe<2.5?15.:26.,b=1.-smoothstep(.22,.6,fwidth(p.x*k)+fwidth(p.y*k)),v; // memudar di kejauhan supaya tidak berkedip
 if(uTipe<1.5){ vec2 c=fract(p*k)-.5,a=abs(c); vec2 d=vec2(a.x+a.y,a.x-a.y)*.7071; float e=length((d-vec2(.354,0.))*vec2(1.,2.15)); v=smoothstep(.33,.24,e)-.7*smoothstep(.06,.02,abs(d.y))*step(.16,d.x)*step(d.x,.55)+smoothstep(.1,.05,length(c)); }
 else if(uTipe<2.5){ vec2 q=vec2(p.x+p.y,p.x-p.y)*k; float s=fract(q.x+.16*sin(q.y*6.283)); v=smoothstep(.1,.22,s)-smoothstep(.46,.58,s)+.8*(smoothstep(.7,.76,s)-smoothstep(.84,.9,s))*step(.4,fract(q.y*1.5)); }
 else { vec2 q=fract(p*k); v=max(smoothstep(.78,.84,q.x),smoothstep(.78,.84,q.y))*.8; } return mix(.42,clamp(v,0.,1.),b)*.85; }`)
      .replace('#include <map_fragment>', `vec4 tk=texture2D(map,vMapUv); msk=texture2D(uMsk,vMapUv).rgb; float gk=tk.g/.4; vec3 kA=uA; if(uTipe>.5) kA=mix(uA,uM,clamp(batik(vIkat.xy+vec2(0.,vIkat.z*.15)),0.,1.)); tk.rgb=mix(tk.rgb,kA*gk,msk.r); tk.rgb=mix(tk.rgb,uB*gk,msk.g); tk.rgb*=mix(vec3(1.),uK,msk.b); diffuseColor*=tk;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.9,.58,msk.b);');
    if (kepala) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); // helai rambut tidak dibalik
  };
  m.customProgramCacheKey = () => 'orang' + (kepala ? 'K' : 'B'); return m;
}

/* celemek kedai: kain terpisah yang ikut rangka; nama kedai dicetak di dada */
KT.celemek = (b, M) => { const n = 'c' + b.slice(1); if (!BAG[n] && !RAPI[n]) return null; return { geo: siapkan(n, M).geo[0], mat: KT.bahanCelemek(M) }; };
KT.bahanCelemek = (M, nama) => {
  if (M.celemek && (nama == null || nama === M.namaCelemek)) return M.celemek; nama = M.namaCelemek = nama ?? M.namaCelemek ?? 'Kopi Tiam'; const W = 512, H = 640, X = W * .5;
  const c = KT.B.canvas(W, H, g => { g.fillStyle = '#1d3f73'; g.fillRect(0, 0, W, H); KT.B.speckle(g, W, H, 16); for (let i = 0; i < H; i += 3) { g.fillStyle = `rgba(255,255,255,${i % 6 ? .02 : .045})`; g.fillRect(0, i, W, 1); } const jahit = () => { g.setLineDash([5, 4]); g.lineWidth = 1.6; g.strokeStyle = 'rgba(226,214,180,.75)'; g.stroke(); g.setLineDash([]); };
    g.beginPath(); g.moveTo(8, H - 12); g.lineTo(W - 8, H - 12); jahit(); const k = [X - 112, H * .47, 224, 112]; g.fillStyle = 'rgba(8,18,40,.22)'; g.fillRect(k[0] - 2, k[1] + 3, k[2] + 5, k[3] + 3); g.fillStyle = '#21467d'; g.fillRect(...k); KT.B.speckle(g, W, H, 7); g.beginPath(); g.rect(k[0] + 5, k[1] + 5, k[2] - 10, k[3] - 10); g.moveTo(X, k[1]); g.lineTo(X, k[1] + k[3]); jahit();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4e9cf'; const kata = nama.split(' '), t = kata.length > 2 ? [kata.slice(0, -1).join(' '), kata[kata.length - 1]] : kata; let u = 34; do { g.font = `${u}px "Alfa Slab One", Georgia, serif`; u -= 2; } while (Math.max(...t.map(x => g.measureText(x).width)) > 176 && u > 12); t.forEach((x, i) => g.fillText(x, X, H * .2 + (i - (t.length - 1) / 2) * (u + 10))); g.fillStyle = '#e2653a'; g.fillRect(X - 44, H * .2 + t.length * (u + 10) / 2 + 4, 88, 4); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 6; if (M.celemek) { M.celemek.map.dispose(); M.celemek.map = t; } else M.celemek = new T.MeshStandardMaterial({ map: t, roughness: .92, side: T.DoubleSide }); return M.celemek;
};

/* ---------- lemari pakaian ---------- */
const KULIT = [[1.14, 1.1, 1.04], [1, 1, 1], [1, 1, 1], [.9, .86, .82], [.8, .74, .7], [.68, .61, .57]];
const KEMEJA = [0xf1efe8, 0xb9cfe0, 0xe3d6b8, 0x9db39a, 0x7c2b2f, 0x24365a, 0xc9c5ba, 0x55707e], CELANA = [0x1d2028, 0x2b2f3a, 0x3b3530, 0x5e523f, 0x23303f], JEANS = [null, null, 0x2a3546, 0x1c222b, 0x54616e], KAUS = [0x2a2c31, 0xe9e6dd, 0x7a2529, 0xc48a2c, 0x245a5c, 0x3a4a7a, 0x59684a], KOKO = [0xeeebe2, 0xeeebe2, 0xd9d3c2, 0xb9c4b4, 0x3a4560, 0xc7d2d8];
const JAKET = [null, 0x7d2024, 0x1f4a3a, 0x24272c, 0xb8621f], BLAZER = [null, 0xcbb797, 0x2a3650, 0x26262a, 0x8fa08a, 0x8c4a55], GAMIS = [0x23242a, 0x2b3a58, 0xa9787a, 0x7d8f79, 0x8a6a50, 0x6b2c39, 0x4a5a5e, 0xb79c7e], TUNIK = [null, 0xb07f7f, 0x31415f, 0x6f2f3b, 0x859a80, 0x8d6d53, 0x5f5a86], KERUDUNG = [0xe8e2d6, 0xd9c3a4, 0xc98f8a, 0x34435f, 0x7e907b, 0x2b2b30, 0x8e5f6e, 0xb8925a, 0x6b88a0];
const BATIK = [[0x3a2417, 0xd9a55a], [0x1f2d4d, 0xd8cdb2], [0x5a1f1f, 0xe0b56a], [0x24443c, 0xd9c48a], [0x4a3021, 0xe9dcc0]];
/* Penampilan dari satu angka acak: orang yang sama selalu tampil sama. */
function rupa(look, staf) {
  let s = (look * 7919 + 13) % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647, p = a => a[(r() * a.length) | 0], c = q => r() < q; r(); r(); r();
  if (staf) { const f = staf === 'f'; return { g: staf, k: f ? 'kMF01' : 'kMA10', b: f ? 'bMF01' : 'bBM06', A: 0xf3efe4, B: 0x1b1f27, K: new T.Color(...KULIT[1]), t: f ? .925 : .935, l: 1, celemek: true, staf: true }; }
  const f = c(.42), d = { g: f ? 'f' : 'm', K: new T.Color(...p(KULIT)), t: f ? .87 + r() * .06 : .9 + r() * .07, l: .97 + r() * .1 };
  if (f) {
    if (c(.76)) { const x = r(); if (x < .3) { d.k = 'kFA10'; d.b = 'bFA10'; d.A = d.B = p(GAMIS); } else { d.k = 'kFA06'; d.kA = p(KERUDUNG); if (x < .62) { d.b = 'bFA06'; d.A = p(TUNIK); d.B = d.A == null || c(.4) ? d.A : p([0x23242a, 0xd9cfbc, 0x3a3a42]); } else if (x < .82) { d.b = 'bFA05'; d.A = p(BLAZER); d.B = p(JEANS); } else { d.b = 'bFA09'; d.A = p(TUNIK); d.B = p([null, 0x23242a, 0x3a3530]); } } }
    else { d.k = 'kBF01'; if (c(.55)) { d.b = 'bMF01'; d.A = p(BLAZER) ?? 0xc9a0a0; d.B = p(CELANA); } else if (c(.5)) { d.b = 'bFA05'; d.A = p(BLAZER); d.B = p(JEANS); } else { d.b = 'bFA09'; d.A = p(TUNIK); } }
    if (d.b === 'bMF01' && c(.5)) [d.A, d.M] = p(BATIK), d.motif = 1 + (r() * 2 | 0);
  } else {
    d.k = p(['kMA09', 'kBM02', 'kBM05', 'kMA14', 'kMA15', 'kWM01', 'kBM02', 'kMA09']); const x = r(); // wajah kMA10 dan kMF01 khusus staf
    if (d.k === 'kMA15' || (d.k === 'kMA14' && x < .6) || x < .1) { d.b = 'bMA15'; d.A = p(KOKO); d.B = c(.7) ? d.A : p([0x23252b, 0x3a3f4a]); if (d.k !== 'kMA15' && d.k !== 'kWM01') d.peci = true; }
    else if (x < .36) { d.b = 'bBM06'; d.B = p(CELANA); d.A = p(KEMEJA); if (c(.5)) { [d.A, d.M] = p(BATIK); d.motif = 1 + (r() * 2 | 0); } }
    else if (x < .54) { d.b = 'bMA09'; d.A = p(KAUS); d.B = p(JEANS); } else if (x < .7) { d.b = 'bMA17'; d.A = p(JAKET); } else if (x < .84) { d.b = 'bMA10'; d.A = p(JAKET); d.B = null; } else { d.b = 'bWM01'; d.A = p([null, 0x8a7a58, 0x5d6b4a, 0xb9b2a2, 0x7c3b38]); d.B = p(JEANS); }
    if (d.k === 'kWM01') d.kA = p([null, 0x23272e, 0x7a2529, 0x2b4a6b, 0x55604a]); if (d.k === 'kMA14' && !d.peci && c(.45)) d.peci = true;
  } return d;
}
const GANTI = { m: ['kMA09', 'bWM01'], f: ['kBF01', 'bFA09'] }; // dipakai selama berkas lain belum termuat
const DAFTAR = ['gerak', 'kMA10', 'bBM06', 'cBM06', 'kMF01', 'bMF01', 'cMF01', 'kMA09', 'bWM01', 'kBF01', 'bFA09', 'kFA06', 'bFA06', 'kBM02', 'bMA15', 'kMA15', 'bFA05', 'kFA10', 'bFA10', 'kWM01', 'bMA17', 'kMA14', 'bMA09', 'bMA10', 'kBM05'];
const UTAMA = 11; // berkas pertama yang harus ada sebelum simulasi dibuka

/* ---------- satu orang ---------- */
const JARI = { // lekuk: [pangkal, tengah, ujung] untuk telunjuk..kelingking, lalu jempol
  genggam: [[.62, .95, .6], [.78, 1.0, .6], [.88, 1.0, .6], [.95, 1.0, .6], .55], gelas: [[.42, .62, .45], [.5, .66, .45], [.55, .7, .45], [.6, .72, .5], .35], jepit: [[.55, .55, .3], [.7, .7, .4], [.9, .9, .5], [1.0, 1.0, .5], .6], buka: [[.1, .12, .1], [.12, .14, .1], [.15, .16, .1], [.18, .2, .1], .1], tekan: [[.06, .1, .06], [.7, .9, .5], [.85, 1, .5], [.95, 1, .5], .5]
};
const LAP = new Float32Array(N * 4), PL = new Float32Array(3), qs = new Float32Array(4), qi = new Float32Array([0, 0, 0, 1]), KUTUB = [[.55, -1, -.45], [-.55, -1, -.45]], C0 = [0, 0, 0], C1 = [0, 0, 0], C2 = [0, 0, 0], C3 = [0, 0, 0], MATA = new T.Vector3();
class Orang {
  constructor(M, look, staf, mulai) {
    const d = this.d = typeof look === 'object' ? look : rupa(look, staf); for (const [i, x] of ['k', 'b'].entries()) if (!KT.orangSiap(d[x])) { d[x] = GANTI[d.g][i]; if (x === 'k') d.kA = null; }
    if (d.k === 'kFA10' && d.b !== 'bFA10') d.k = 'kBF01'; if ((d.b === 'bFA10' && d.k !== 'kFA10') || (d.b === 'bFA06' && d.k !== 'kFA06')) d.b = 'bFA09';
    this.R = G.rk[d.g]; this.Q = new Float32Array(N * 4); this.P = new Float32Array(3); this.D = new Float32Array(N * 4); this.DP = new Float32Array(3); this.S = new Float32Array(N * 4); this.SP = new Float32Array(3); this.WQ = new Float32Array(N * 4); this.WP = new Float32Array(N * 3);
    this.arr = new Float32Array(1024); this.btex = new T.DataTexture(this.arr, 16, 16, T.RGBAFormat, T.FloatType); this.btex.needsUpdate = true; const sk = { boneTexture: this.btex, frame: -1, update() {}, dispose() {}, boneTextureSize: 16 };
    this.sandar = new T.Vector4(0, 0, 0, 1); this.tahan = 0; this.root = new T.Group(); this.root.scale.set(d.t * d.l, d.t, d.t * d.l); this.bagian = [];
    const pasang = (n, w, kepala) => { const r = siapkan(n, M), m = new T.SkinnedMesh(r.geo[0], bahan(r, w, kepala, this.sandar)); m.bindMode = 'detached'; m.skeleton = sk; m.boundingSphere = r.geo[0].boundingSphere; m.castShadow = m.receiveShadow = true; m.userData.r = r; this.root.add(m); this.bagian.push(m); return m; };
    pasang(d.k, { A: d.kA, K: d.K }, true); pasang(d.b, { A: d.A, B: d.B, K: d.K, M: d.M, motif: d.motif, rapat: d.k === 'kFA06' ? .03 : 0 }); if (d.celemek && KT.celemek) { const c = KT.celemek(d.b, M); if (c) { const m = new T.SkinnedMesh(c.geo, c.mat); m.bindMode = 'detached'; m.skeleton = sk; m.boundingSphere = RAPI[d.b].geo[0].boundingSphere; m.castShadow = m.receiveShadow = true; this.root.add(m); this.kain = m; } }
    this.muka = RAPI[d.k].I.muka; this.seed = mulai ?? Math.random() * 100; this.t = this.seed; this.klip = null; this.f = 0; this.fT = .3; this.kait = []; this.tg = [0, 1].map(() => ({ on: 0, w: 0, p: [0, 1, .3], q: null, kutub: null, jari: null, jw: 0, laju: 7 })); this.kaki = null; this.bungkuk = this.miring = this.toleh = this.tunduk = 0; this.mBungkuk = this.mPutar = this.condong = this.mCondong = 0; this.lihat = null; this.kedip = 2 + Math.random() * 3; this.bicara = 0; this.rahang = 0; this.tinggi = 0; this.jongkok = 0; this.lod = 0; this.x = this.z = this.h = 0; this.y = 0;
    this.gerak = null; if (d.peci) { this.peci = KT.peci(M, d.k); this.pasangkan(6, this.peci, true); }
  }
  /* benda yang ikut tulang; ikat = sumbu pose awal (untuk topi, helm), selain itu sumbu tulang (tangan) */
  pasangkan(b, o, ikat) { this.root.add(o); this.kait.push({ b, o, ikat }); return o; }
  lepas(o) { const i = this.kait.findIndex(k => k.o === o); if (i >= 0) { this.kait.splice(i, 1); this.root.remove(o); } }
  ganti(k, o = {}) { const K = G.klip[this.d.g + '_' + k]; if (!K || this.klip === K) return K; if (this.klip) { this.S.set(this.D); this.SP.set(this.DP); this.f = this.fT = o.f ?? .3; } this.klip = K; this.kn = k; this.t = o.t ?? 0; return K; }
  /* dunia -> ruang orang (meter tanpa skala) */
  kedalam(x, y, z, o = [0, 0, 0]) { const c = cos(this.h), s = sin(this.h), k = 1 / this.d.t, dx = x - this.x, dz = z - this.z; o[0] = (dx * c - dz * s) * k / this.d.l; o[1] = (y - this.y) * k; o[2] = (dx * s + dz * c) * k / this.d.l; return o; }
  keluar(x, y, z, v) { const c = cos(this.h), s = sin(this.h), k = this.d.t; x *= k * this.d.l; z *= k * this.d.l; return v.set(this.x + x * c + z * s, this.y + y * k, this.z - x * s + z * c); }
  /* sasaran tangan: s 0 kiri, 1 kanan; p = pergelangan di ruang orang; q = arah telapak */
  capai(s, p, q, jari, o = {}) { const t = this.tg[s]; t.on = 1; const z = t.w < .02 ? 1 : o.kp ?? .3; for (let i = 0; i < 3; i++) t.p[i] += (p[i] - t.p[i]) * z; if (q) { if (!t.q || t.w < .02) t.q = q.slice(); else campur(t.q, 0, q, 0, o.kq ?? .35); } else t.q = null; t.jari = jari || null; t.kutub = o.kutub || null; t.laju = o.laju ?? 7; }
  /* seberapa terentang lengan s menuju sasarannya; 1 berarti lurus */
  rentang(s) { const t = this.tg[s], u = s ? 36 : 24, W = this.WP; return t.on ? hypot(t.p[0] - W[u], t.p[1] - W[u + 1], t.p[2] - W[u + 2]) / (this.R.t[u + 3] + this.R.t[u + 6]) : 0; }
  /* titik di atas paha s, dalam ruang dunia */
  paha(s, k, v) { const W = this.WP, a = s ? 57 : 45; return this.keluar(W[a] + (W[a + 3] - W[a]) * k, W[a + 1] + (W[a + 4] - W[a + 1]) * k + .078, W[a + 2] + (W[a + 5] - W[a + 2]) * k, v); }
  /* posisi benda yang digenggam: maju sepanjang jari, menjauh ke arah telapak */
  digenggam(s, maju, dalam, sisi, v) { const h = s ? 14 : 10; arah(tv, 0, this.WQ, h * 4, maju, dalam, s ? sisi : -sisi); return this.keluar(this.WP[h * 3] + tv[0], this.WP[h * 3 + 1] + tv[1], this.WP[h * 3 + 2] + tv[2], v); }
  mulut(v) { arah(tv, 0, this.WQ, 24, .043, .105, 0); return this.keluar(this.WP[18] + tv[0], this.WP[19] + tv[1], this.WP[20] + tv[2], v); }
  mataPos(v) { arah(tv, 0, this.WQ, 24, .112, .07, 0); return this.keluar(this.WP[18] + tv[0], this.WP[19] + tv[1], this.WP[20] + tv[2], v); }
  tempat(x, y, z, h) { this.x = x; this.y = y; this.z = z; this.h = h; this.root.position.set(x, y, z); this.root.rotation.y = h; }
  /* dt nyata; kec = percepatan simulasi (dibatasi agar tidak kaku) */
  hitung(dt, penuh = true) {
    const K = this.klip || this.ganti('diam', { t: this.seed }), Q = this.Q, P = this.P, D = this.D, R = this.R; contoh(K, this.t, Q, P);
    if (this.f > 0) { this.f = max(0, this.f - dt); const w = halus(this.f / this.fT); if (w > 0) { for (let i = 0; i < 212; i += 4) campur(Q, i, this.S, i, w); for (let i = 0; i < 3; i++) P[i] += (this.SP[i] - P[i]) * w; } }
    D.set(Q); this.DP.set(P);
    if (this.lapis && this.lapis.w > .01) { const L = this.lapis; contoh(L.k, L.t, LAP, PL); for (let b = L.dari; b <= L.sampai; b++) campur(Q, b * 4, LAP, b * 4, L.w); if (L.jari) for (let b = 23; b < 53; b++) campur(Q, b * 4, LAP, b * 4, L.w); }
    P[0] += this.gx || 0; P[2] += this.gz || 0; P[1] += this.tinggi - this.jongkok;
    // punggung
    const e = 1 - Math.exp(-dt * 7); this.bungkuk += (this.mBungkuk - this.bungkuk) * e; this.miring += (this.mPutar - this.miring) * e; this.condong += (this.mCondong - this.condong) * e; if (abs(this.bungkuk) + abs(this.miring) + abs(this.condong) > .002) for (const b of [2, 3, 4]) { const z = this.bungkuk / 6 + (b === 2 ? this.condong / 2 : 0), // condong menekuk di pinggul, bungkuk merata di punggung
        x = this.miring / 6; qs[0] = sin(x); qs[1] = 0; qs[2] = sin(z); qs[3] = sqrt(max(0, 1 - qs[0] * qs[0] - qs[2] * qs[2])); kali(tm, 0, Q, b * 4, qs, 0); Q.set(tm.subarray(0, 4), b * 4); if (b === 2) for (const l of [15, 19]) { qs[0] = -qs[0]; qs[2] = -qs[2]; kali(tm, 4, qs, 0, Q, l * 4); Q.set(tm.subarray(4, 8), l * 4); qs[0] = -qs[0]; qs[2] = -qs[2]; } }
    maju(R, Q, P, this.WQ, this.WP); this.kepala(dt); for (const s of [0, 1]) this.lengan(s, dt); if (this.kaki) for (const s of [0, 1]) this.tungkai(s); else if (this.jongkok > .005) for (const s of [0, 1]) this.injak(s); this.wajah(dt); this.kirim();
  }
  kepala(dt) {
    let y = 0, p = this.mTunduk || 0; const WQ = this.WQ, WP = this.WP;
    if (this.lihat && isFinite(this.lihat[0] + this.lihat[1] + this.lihat[2])) { this.kedalam(this.lihat[0], this.lihat[1], this.lihat[2], C0); const dx = C0[0] - WP[18], dy = C0[1] - WP[19] - .11, dz = C0[2] - WP[20]; arah(tv, 0, WQ, 24, 0, 1, 0); const h0 = atan2(tv[0], tv[2]), p0 = Math.asin(jepit(tv[1], -1, 1)); y = jepit(putar(atan2(dx, dz) - h0), -1.15, 1.15); p += jepit(p0 - atan2(dy, hypot(dx, dz)), -.45, .75); if (dz < -.35 && abs(dx) < .6) y *= .3; }
    const k = 1 - Math.exp(-dt * (this.kLihat || 4)); this.toleh += (y - this.toleh) * k; this.tunduk += (p - this.tunduk) * k; if (abs(this.toleh) + abs(this.tunduk) < .004) return;
    for (const [b, w] of [[5, .38], [6, .62]]) { const Y = this.toleh * w / 2, X = this.tunduk * w / 2, sy = sin(Y), cy = cos(Y); arah(tv, 0, WQ, 24, 0, 1, 0); const hd = atan2(tv[0], tv[2]), ax = cos(hd), az = -sin(hd), sx = sin(X); tm[0] = ax * sx; tm[1] = 0; tm[2] = az * sx; tm[3] = cos(X); qs[0] = 0; qs[1] = sy; qs[2] = 0; qs[3] = cy; const q = [0, 0, 0, 0]; kali(q, 0, qs, 0, tm, 0); const o = b * 4; const w0 = [WQ[o], WQ[o + 1], WQ[o + 2], WQ[o + 3]]; kali(WQ, o, q, 0, w0, 0); if (b === 5) { const w6 = [WQ[24], WQ[25], WQ[26], WQ[27]]; kali(WQ, 24, q, 0, w6, 0); const t = this.R.t; arah(tv, 0, WQ, 20, t[18], t[19], t[20]); for (let i = 0; i < 3; i++) WP[18 + i] = WP[15 + i] + tv[i]; } }
  }
  /* dua ruas menuju sasaran; siku/lutut ke arah kutub */
  ruas(u, tx, ty, tz, px, py, pz) {
    const f = u + 1, h = u + 2, WP = this.WP, WQ = this.WQ, a = this.R.t[f * 3], b = this.R.t[h * 3], S = u * 3; let dx = tx - WP[S], dy = ty - WP[S + 1], dz = tz - WP[S + 2], L = hypot(dx, dy, dz) || 1e-4; dx /= L; dy /= L; dz /= L; L = jepit(L, .09, a + b - .003);
    const ca = jepit((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = sqrt(1 - ca * ca); let k = px * dx + py * dy + pz * dz; px -= k * dx; py -= k * dy; pz -= k * dz; k = 1 / (hypot(px, py, pz) || 1e-4); px *= k; py *= k; pz *= k;
    const X = C1, F = C2, Y = C3; X[0] = dx * ca + px * sa; X[1] = dy * ca + py * sa; X[2] = dz * ca + pz * sa; const E = f * 3, H = h * 3; for (let i = 0; i < 3; i++) WP[E + i] = WP[S + i] + X[i] * a; WP[H] = WP[S] + dx * L; WP[H + 1] = WP[S + 1] + dy * L; WP[H + 2] = WP[S + 2] + dz * L; for (let i = 0; i < 3; i++) F[i] = (WP[H + i] - WP[E + i]) / b;
    k = F[0] * X[0] + F[1] * X[1] + F[2] * X[2]; if (k > .9995) { Y[0] = px; Y[1] = py; Y[2] = pz; k = Y[0] * X[0] + Y[1] * X[1] + Y[2] * X[2]; for (let i = 0; i < 3; i++) Y[i] -= k * X[i]; } else for (let i = 0; i < 3; i++) Y[i] = k * X[i] - F[i]; norm(Y); dariSumbu(WQ, u * 4, X, Y);
    const z0 = X[1] * Y[2] - X[2] * Y[1], z1 = X[2] * Y[0] - X[0] * Y[2], z2 = X[0] * Y[1] - X[1] * Y[0]; Y[0] = z1 * F[2] - z2 * F[1]; Y[1] = z2 * F[0] - z0 * F[2]; Y[2] = z0 * F[1] - z1 * F[0]; dariSumbu(WQ, f * 4, F, Y);
  }
  lengan(s, dt) {
    const t = this.tg[s], u = s ? 12 : 8, f = u + 1, h = u + 2, WQ = this.WQ, WP = this.WP, Q = this.Q, e = 1 - Math.exp(-dt * t.laju); t.w += ((t.on ? 1 : 0) - t.w) * e; if (t.on && t.w > .995) t.w = 1; t.on = 0; const w = t.w; if (w < .01) { t.w = 0; t.jw = 0; return; }
    const x = WP[h * 3] + (t.p[0] - WP[h * 3]) * w, y = WP[h * 3 + 1] + (t.p[1] - WP[h * 3 + 1]) * w, z = WP[h * 3 + 2] + (t.p[2] - WP[h * 3 + 2]) * w, k = t.kutub || KUTUB[s]; let px = k[0], py = k[1], pz = k[2]; if (w < 1) { px = px * w + (WP[f * 3] - WP[u * 3]) * 3 * (1 - w); py = py * w + (WP[f * 3 + 1] - WP[u * 3 + 1]) * 3 * (1 - w); pz = pz * w + (WP[f * 3 + 2] - WP[u * 3 + 2]) * 3 * (1 - w); }
    const l0 = [Q[h * 4], Q[h * 4 + 1], Q[h * 4 + 2], Q[h * 4 + 3]]; this.ruas(u, x, y, z, px, py, pz); kali(WQ, h * 4, WQ, f * 4, l0, 0); if (t.q) { campur(WQ, h * 4, t.q, 0, w); // puntiran dibagi ke lengan bawah
      tm[0] = -WQ[f * 4]; tm[1] = -WQ[f * 4 + 1]; tm[2] = -WQ[f * 4 + 2]; tm[3] = WQ[f * 4 + 3]; kali(tm, 4, tm, 0, WQ, h * 4); const pu = putar(2 * atan2(tm[4], tm[7]) - (s ? 1.6 : -1.6)) * .5, r = [sin(pu / 2), 0, 0, cos(pu / 2)], b = [WQ[f * 4], WQ[f * 4 + 1], WQ[f * 4 + 2], WQ[f * 4 + 3]]; kali(WQ, f * 4, b, 0, r, 0); }
    // jari
    const J = t.jari && JARI[t.jari], o = s ? 38 : 23; if (J) t.jw += (1 - t.jw) * e; else t.jw *= 1 - e; if (J && t.jw > .01) { const m = s ? -1 : 1; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const a = J[j][i] / 2; qs[0] = 0; qs[1] = i ? 0 : m * (j - 1.2) * .02; qs[2] = sin(a); qs[3] = cos(a); campur(Q, (o + 3 + j * 3 + i) * 4, qs, 0, t.jw); } const g = J[4]; qs[0] = m * (.654 + .02 * g); qs[1] = m * (.367 + .16 * g); qs[2] = -.033 + .2 * g; qs[3] = .661 - .1 * g; const l = 1 / hypot(qs[0], qs[1], qs[2], qs[3]); for (let i = 0; i < 4; i++) qs[i] *= l; campur(Q, o * 4, qs, 0, t.jw); for (let i = 1; i < 3; i++) { qs[0] = qs[1] = 0; qs[2] = sin(g * .25); qs[3] = cos(g * .25); campur(Q, (o + i) * 4, qs, 0, t.jw); } }
    maju(this.R, Q, this.P, WQ, WP, o, o + 15);
  }
  /* kaki[s] = [x, y, z pergelangan, kutub lutut x, y, z, ujung kaki turun, belok] */
  tungkai(s) { const k = this.kaki[s], u = s ? 19 : 15, a = k[6] || 0, b = k[7] || 0; this.ruas(u, k[0], k[1], k[2], k[3] ?? 0, k[4] ?? .2, k[5] ?? 1); dariSumbu(this.WQ, (u + 2) * 4, [-sin(b) * sin(a), -cos(a), -cos(b) * sin(a)], [sin(b) * cos(a), -sin(a), cos(b) * cos(a)]); maju(this.R, this.Q, this.P, this.WQ, this.WP, u + 3, u + 4); }
  injak(s) { const u = s ? 19 : 15, h = u + 2, WQ = this.WQ, WP = this.WP, q = [WQ[h * 4], WQ[h * 4 + 1], WQ[h * 4 + 2], WQ[h * 4 + 3]]; this.ruas(u, WP[h * 3], WP[h * 3 + 1] + this.jongkok, WP[h * 3 + 2], (s ? -.25 : .25), 0, 1); WQ.set(q, h * 4); maju(this.R, this.Q, this.P, WQ, WP, u + 3, u + 4); }
  /* bola mata, kelopak, rahang: berputar pada porosnya di ruang kepala */
  wajah(dt) {
    if ((this.kedip -= dt) < -.16) this.kedip = 1.8 + Math.random() * 4.5; const tutup = this.kedip < 0 ? sin(jepit(-this.kedip / .16, 0, 1) * PI) : 0; this.rahang += ((this.bicara ? .035 + .05 * abs(sin(this.t * 9.1) * sin(this.t * 3.3 + 1)) : this.mRahang || 0) - this.rahang) * min(1, dt * 18); this.kd = tutup;
  }
  kirim() {
    const A = this.arr, WQ = this.WQ, WP = this.WP, BQ = this.R.wq, BP = this.R.wp;
    const tulis = (b, qx, qy, qz, qw, x, y, z) => { const o = b * 16, xx = qx * qx, yy = qy * qy, zz = qz * qz, xy = qx * qy, xz = qx * qz, yz = qy * qz, wx = qw * qx, wy = qw * qy, wz = qw * qz; A[o] = 1 - 2 * (yy + zz); A[o + 1] = 2 * (xy + wz); A[o + 2] = 2 * (xz - wy); A[o + 3] = 0; A[o + 4] = 2 * (xy - wz); A[o + 5] = 1 - 2 * (xx + zz); A[o + 6] = 2 * (yz + wx); A[o + 7] = 0; A[o + 8] = 2 * (xz + wy); A[o + 9] = 2 * (yz - wx); A[o + 10] = 1 - 2 * (xx + yy); A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; };
    for (let b = 0; b < 53; b++) { const i = b * 4, j = b * 3; qs[0] = -BQ[i]; qs[1] = -BQ[i + 1]; qs[2] = -BQ[i + 2]; qs[3] = BQ[i + 3]; kali(tm, 0, WQ, i, qs, 0); arah(tv, 0, tm, 0, BP[j], BP[j + 1], BP[j + 2]); tulis(b, tm[0], tm[1], tm[2], tm[3], WP[j] - tv[0], WP[j + 1] - tv[1], WP[j + 2] - tv[2]); if (b === 6) { this.kq = [tm[0], tm[1], tm[2], tm[3]]; } }
    // wajah: poros dalam pose awal (sumbu x orang), lalu ikut kepala
    const K = this.kq, m = this.muka, hb = [BP[18], BP[19], BP[20]], poros = (b, n, ax, ang) => { const c = m[n]; arah(C0, 0, BQ, 24, c[0] / 100, c[1] / 100, c[2] / 100); const px = C0[0] + hb[0], py = C0[1] + hb[1], pz = C0[2] + hb[2], s = sin(ang / 2); qs[0] = ax ? 0 : s; qs[1] = ax ? s : 0; qs[2] = 0; qs[3] = cos(ang / 2); arah(C1, 0, qs, 0, px, py, pz); const lx = px - C1[0], ly = py - C1[1], lz = pz - C1[2]; kali(tm, 0, K, 0, qs, 0); arah(tv, 0, K, 0, lx - hb[0], ly - hb[1], lz - hb[2]); tulis(b, tm[0], tm[1], tm[2], tm[3], WP[18] + tv[0], WP[19] + tv[1], WP[20] + tv[2]); };
    const lirik = jepit(this.toleh * .35, -.3, .3) + (this.lirik || 0); poros(53, 'REye', 1, lirik); poros(54, 'LEye', 1, lirik); const kd = (this.kd || 0) * .62 + .02; poros(55, 'REye', 0, kd); poros(56, 'LEye', 0, kd); poros(57, 'MJaw', 0, this.rahang);
    this.btex.needsUpdate = true;
    for (const k of this.kait) { const b = k.b; k.o.position.set(WP[b * 3], WP[b * 3 + 1], WP[b * 3 + 2]); if (k.ikat) k.o.quaternion.set(K[0], K[1], K[2], K[3]); else k.o.quaternion.set(WQ[b * 4], WQ[b * 4 + 1], WQ[b * 4 + 2], WQ[b * 4 + 3]); }
  }
  rinci(n) { if (n === this.lod) return; this.lod = n; for (const m of this.bagian) m.geometry = m.userData.r.geo[min(n, m.userData.r.geo.length - 1)]; if (this.kain) this.kain.visible = n < 2; for (const k of this.kait) if (k.jauh) k.o.visible = n < 2; }
  dispose() { this.btex.dispose(); for (const m of this.bagian) m.material.dispose(); }
}
Object.assign(KT, { Orang, rupa, tangan, akarZ, DAFTAR_ORANG: DAFTAR, ORANG_UTAMA: UTAMA, siapkanOrang: siapkan, klip: k => G.klip[k], RAPI });
})();
