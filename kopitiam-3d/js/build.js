/* Alat bantu geometri, material, dan tekstur prosedural. */
(function () {
'use strict';
const T = THREE, KT = window.KT;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const R = (a, b) => a + (b - a) * rnd();
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
let ANI = 4;
function tex(c, rx = 1, ry = 1, srgb = true) { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = ANI; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }
function speckle(g, w, h, amt, n = 1) { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = (rnd() - .5) * amt; a[i] += v * n; a[i + 1] += v; a[i + 2] += v; } g.putImageData(d, 0, 0); }
function blotch(g, w, h, n, col, r0, r1, al) { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = R(r0, r1); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue; const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r); } } }
function normalMap(c, k) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data;
  return canvas(w, h, g => { const o = g.createImageData(w, h), H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; o.data[i] = (dx / l * .5 + .5) * 255; o.data[i + 1] = (dy / l * .5 + .5) * 255; o.data[i + 2] = (1 / l * .5 + .5) * 255; o.data[i + 3] = 255; }
    g.putImageData(o, 0, 0); });
}
const mix = (hex, a) => { const c = new T.Color(hex); c.offsetHSL(0, 0, a); return '#' + c.getHexString(); };

function tiles(S, nx, ny, base, grout, gw, vary, dirt) {
  const col = canvas(S, S, g => { g.fillStyle = grout; g.fillRect(0, 0, S, S); const w = S / nx, h = S / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { g.fillStyle = mix(base, R(-vary, vary)); g.fillRect(i * w + gw, j * h + gw, w - 2 * gw, h - 2 * gw); }
    if (dirt) blotch(g, S, S, 26, '60,50,40', 30, 130, dirt); speckle(g, S, S, 10); });
  const hi = canvas(S, S, g => { g.fillStyle = '#444'; g.fillRect(0, 0, S, S); const w = S / nx, h = S / ny; g.fillStyle = '#ddd'; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g.fillRect(i * w + gw, j * h + gw, w - 2 * gw, h - 2 * gw); });
  return [col, normalMap(hi, 1.6)];
}

function makeMaterials(low) {
  ANI = low ? 4 : 8; const S = low ? 512 : 1024, std = o => new T.MeshStandardMaterial(o), M = {};
  M.matte = std({ vertexColors: true, roughness: .88 });
  M.satin = std({ vertexColors: true, roughness: .5 });
  M.gloss = std({ vertexColors: true, roughness: .16, envMapIntensity: 1.1 });
  M.metal = std({ vertexColors: true, roughness: .42, metalness: .85 });
  M.cloth = std({ vertexColors: true, roughness: .95, side: T.DoubleSide });
  M.atap = std({ vertexColors: true, roughness: .5, side: T.DoubleSide });
  M.glass = new T.MeshStandardMaterial({ color: 0xdfeef0, roughness: .05, metalness: 0, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide });
  M.lampu = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 0 });
  // plester cat
  const plaster = canvas(S, S, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); blotch(g, S, S, 40, '120,110,95', 40, 200, .10); speckle(g, S, S, 16); });
  M.wall = std({ vertexColors: true, map: tex(plaster), roughness: .92 });
  const [ta, tb] = tiles(S, 5, 5, '#b9b4a9', '#7f7a70', 3, .025, .13);
  M.tile = std({ map: tex(ta), normalMap: tex(tb, 1, 1, false), roughness: .42 }); // 2 m per ulangan
  const [wa, wb] = tiles(S / 2, 5, 10, '#f2f1ec', '#b9bab6', 1.5, .012, .03);
  M.white = std({ map: tex(wa), normalMap: tex(wb, 1, 1, false), roughness: .18 }); // 1 m
  const paveH = canvas(S, S, g => { g.fillStyle = '#333'; g.fillRect(0, 0, S, S); const n = 10, w = S / n; for (let j = 0; j < n * 2; j++) for (let i = -1; i < n / 2 + 1; i++) { const v = 150 + rnd() * 80 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * w * 2 + (j % 2) * w + 2, j * w / 2 + 2, w * 2 - 4, w / 2 - 4); } });
  const pave = canvas(S, S, g => { g.fillStyle = '#6d675f'; g.fillRect(0, 0, S, S); const n = 10, w = S / n; for (let j = 0; j < n * 2; j++) for (let i = -1; i < n / 2 + 1; i++) { g.fillStyle = mix('#9c958a', R(-.05, .05)); g.fillRect(i * w * 2 + (j % 2) * w + 2, j * w / 2 + 2, w * 2 - 4, w / 2 - 4); } blotch(g, S, S, 22, '40,34,28', 40, 150, .2); speckle(g, S, S, 22); });
  M.pave = std({ map: tex(pave), normalMap: tex(normalMap(paveH, 1.5), 1, 1, false), roughness: .92 }); // 2 m
  const asp = canvas(S, S, g => { g.fillStyle = '#4b4b4d'; g.fillRect(0, 0, S, S); blotch(g, S, S, 30, '20,20,22', 40, 190, .18); blotch(g, S, S, 16, '130,122,110', 30, 160, .1); speckle(g, S, S, 58); });
  M.asphalt = std({ map: tex(asp), normalMap: tex(normalMap(asp, .9), 1, 1, false), roughness: .9 }); // 4 m
  const conc = canvas(S, S, g => { g.fillStyle = '#a39d92'; g.fillRect(0, 0, S, S); blotch(g, S, S, 50, '60,55,48', 30, 160, .13); speckle(g, S, S, 26); });
  M.concrete = std({ vertexColors: true, map: tex(conc), roughness: .94 });
  // galvanis: bunga seng (spangle)
  const zinc = canvas(S, S, g => { g.fillStyle = '#b9c0c4'; g.fillRect(0, 0, S, S); for (let i = 0; i < 1500; i++) { const x = rnd() * S, y = rnd() * S, r = R(6, 26), v = R(158, 214) | 0; g.fillStyle = `rgba(${v},${v + 4},${v + 8},.55)`; g.beginPath(); const n = 5; for (let k = 0; k < n; k++) { const a = k / n * 6.28 + rnd(); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } blotch(g, S, S, 12, '110,84,60', 20, 120, .16); });
  M.zinc = std({ map: tex(zinc), metalness: .78, roughness: .4, side: T.DoubleSide });
  const wood = (b) => canvas(S / 2, S / 2, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${rnd() < .5 ? '40,20,8' : '230,180,120'},${R(.04, .16)})`; g.lineWidth = R(.5, 2.4); const y = rnd() * h, a = R(1, 6), p = rnd() * 6; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * 6.283 + p) * a); g.stroke(); } speckle(g, w, h, 12); });
  M.wood = std({ map: tex(wood('#8a5a34')), roughness: .55 });
  const marble = canvas(S / 2, S / 2, (g, w, h) => { g.fillStyle = '#efeeea'; g.fillRect(0, 0, w, h); blotch(g, w, h, 20, '150,155,165', 20, 120, .16); for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(95,100,112,${R(.12, .4)})`; g.lineWidth = R(.6, 2); let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { x += R(2, 16); y += R(-9, 11); g.lineTo(x, y); } g.stroke(); } });
  M.marble = std({ map: tex(marble), roughness: .14 });
  const grass = canvas(S, S, g => { g.fillStyle = '#6f8a3a'; g.fillRect(0, 0, S, S); blotch(g, S, S, 60, '60,80,24', 20, 120, .3); blotch(g, S, S, 30, '150,140,80', 20, 90, .2); speckle(g, S, S, 46); });
  M.grass = std({ map: tex(grass), roughness: 1 });
  const slat = std({ vertexColors: true, roughness: .42, metalness: .45 }); M.slat = slat;
  M.genteng = std({ vertexColors: true, map: tex(canvas(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) { const q = g.createLinearGradient(0, j * 32, 0, j * 32 + 32); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.85, 'rgba(0,0,0,.18)'); q.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = q; g.fillRect(0, j * 32, w, 32); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(i * 32 + (j % 2) * 16, j * 32, 3, 32); } } })), roughness: .9 });
  return M;
}

/* ---------- geometri ---------- */
// kotak dengan UV berukuran meter
function box(w, h, d, uv = 1) {
  const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < u.count; i++) { const k = dims[i >> 2]; u.setXY(i, u.getX(i) * k[0] / uv, u.getY(i) * k[1] / uv); } return g;
}
// kotak bersudut tumpul
function rbox(w, h, d, r = .02) {
  const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r * .7), bevelEnabled: true, bevelSize: r * .5, bevelThickness: r * .7, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(d - 2 * r * .7) / 2); return g;
}
const cyl = (r0, r1, h, n = 18, open = false) => new T.CylinderGeometry(r0, r1, h, n, 1, open);
const lathe = (pts, n = 22) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n);
function tube(pts, r, n = 24, m = 8, closed = false) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), closed), n, r, m, closed); }
function extrude(pts, w, bev = .02, smooth = true) {
  const s = new T.Shape(); if (smooth) { s.moveTo(...pts[0]); s.splineThru([...pts.slice(1), pts[0]].map(p => new T.Vector2(...p))); } else pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p));
  const g = new T.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -(w - 2 * bev) / 2); return g;
}
const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));

// mengumpulkan banyak bagian lalu menggabungkannya per material (hemat draw call)
class Batch {
  constructor(M) { this.M = M; this.b = {}; }
  add(key, geo, color, m) { (this.b[key] ||= []).push([geo, new T.Color(color ?? 0xffffff), m || mat()]); return this; }
  build(opt = {}) {
    const grp = new T.Group(); const v = new T.Vector3(), nm = new T.Matrix3();
    for (const key in this.b) {
      const L = this.b[key]; let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let o = 0, q = 0;
      for (const [g, c, m] of L) {
        const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m); const flip = m.determinant() < 0;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (o + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3); c.toArray(C, (o + i) * 3); if (u) { U[(o + i) * 2] = u.getX(i); U[(o + i) * 2 + 1] = u.getY(i); } }
        const k = g.index ? g.index.count : p.count; for (let i = 0; i < k; i += 3) { const a = [0, 1, 2].map(j => o + (g.index ? g.index.getX(i + j) : i + j)); if (flip) a.reverse(); I.set(a, q); q += 3; } o += p.count;
      }
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(C, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(I, 1));
      const mesh = new T.Mesh(G, this.M[key]); const see = key === 'glass' || key === 'lampu'; mesh.castShadow = !see && opt.cast !== false; mesh.receiveShadow = !see; mesh.name = key; grp.add(mesh);
    }
    return grp;
  }
}
Object.assign(KT, { B: { rnd, R, canvas, tex, box, rbox, cyl, lathe, tube, extrude, mat, Batch, makeMaterials, speckle, blotch } });
})();
