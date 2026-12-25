/* Kendaraan, helm, dan peci. */
(function () {
'use strict';
const T = THREE, KT = window.KT, { rbox, cyl, lathe, tube, extrude, mat, Batch, box } = KT.B, PI = Math.PI;
/* ---------- yang dipakai di kepala: digambar pada sumbu pose awal, titik nol di pangkal kepala ---------- */
/* tinggi ubun-ubun dan lebar kepala tiap model, supaya peci menutup rambut */
const KEPALA = { kMA09: [.234, 1.1], kBM02: [.235, 1.06], kBM05: [.214, .98], kMA14: [.208, .98] };
KT.peci = (M, k) => { const [u, l] = KEPALA[k] || [.234, 1.08], b = new Batch(M), e = mat(0, Math.max(u - .072, .142), .013, -.09, 0, 0, l, 1, 1.27 * l); b.add('cloth', lathe([[.0845, 0], [.085, .008], [.0775, .08], [.073, .085], [.065, .081], [.0, .078]], 34), 0x15120f, e); b.add('satin', new T.TorusGeometry(.0848, .0018, 5, 40).rotateX(PI / 2), 0x2a2420, e); return b.build(); };
KT.helm = (M, col) => { const b = new Batch(M), S = (r, a, p0, p1, t0, t1) => new T.SphereGeometry(r, a, 16, p0, p1, t0, t1);
  b.add('gloss', S(.142, 30, 0, 2 * PI, 0, PI * .6), col, mat(0, .105, -.004, -.14, 0, 0, .94, 1.02, 1.1)); b.add('matte', new T.TorusGeometry(.135, .007, 6, 36).rotateX(PI / 2), 0x17181a, mat(0, .063, -.01, -.14, 0, 0, .94, 1, 1.1));
  b.add('glass', S(.149, 24, PI * .14, PI * .72, PI * .36, PI * .27), 0x20262c, mat(0, .105, 0, -.14, 0, 0, .94, 1.02, 1.1)); for (const s of [-1, 1]) { b.add('satin', cyl(.017, .017, .008, 14), 0x2a2c2f, mat(s * .137, .115, .015, 0, 0, PI / 2)); b.add('cloth', tube([[s * .118, .07, .02], [s * .096, .0, .045], [s * .05, -.052, .066], [0, -.062, .07]], .006, 10, 6), 0x1a1b1d); }
  b.add('satin', rbox(.05, .02, .006, .004), 0xe9e9e4, mat(0, .175, .132, -.75)); return b.build(); };

/* ---------- motor matic, menghadap +z ---------- */
const MCOL = [0xb3202a, 0x1c4f9c, 0xf2f2ef, 0x18191b, 0x7d858b, 0x2f8f86, 0xd9862a];
const mcache = {};
KT.motorMesh = (M, look) => {
  const ci = look % MCOL.length; if (!mcache[ci]) {
    const c = MCOL[ci], b = new Batch(M), side = mat(0, 0, 0, 0, -PI / 2, 0); // profil (z, y) → dunia
    const A = (key, pts, w, col, bev, sm) => b.add(key, extrude(pts, w, bev, sm), col, side);
    for (const z of [-.62, .63]) { b.add('matte', new T.TorusGeometry(.205, .048, 10, 30), 0x141414, mat(0, .25, z, 0, PI / 2)); b.add('metal', new T.TorusGeometry(.165, .012, 6, 26), 0x9ea4a7, mat(0, .25, z, 0, PI / 2)); b.add('metal', cyl(.035, .035, .11, 12), 0x6b7073, mat(0, .25, z, 0, 0, PI / 2)); for (let i = 0; i < 5; i++) b.add('metal', box(.022, .15, .03), 0x8b9194, mat(0, .25, z, i * 1.257).multiply(mat(0, .09, 0))); b.add('metal', cyl(.09, .09, .004, 20), 0xc4c9cb, mat(.045, .25, z, 0, 0, PI / 2)); }
    A('gloss', [[-.86, .72], [-.6, .74], [-.2, .68], [-.06, .55], [-.02, .36], [-.2, .34], [-.4, .42], [-.66, .56]], .27, c, .05); // bodi belakang
    A('matte', [[-.12, .3], [.36, .3], [.38, .35], [-.12, .35]], .3, 0x1d1f21, .015, false); // dek kaki
    A('gloss', [[.3, .34], [.42, .33], [.5, .6], [.44, .92], [.36, .94], [.36, .62]], .34, c, .05); // tameng depan
    A('matte', [[.27, .36], [.33, .36], [.37, .66], [.35, .9], [.29, .88], [.3, .6]], .3, 0x222426, .02);
    A('matte', [[-.74, .76], [-.45, .79], [-.2, .74], [-.0, .75], [.02, .7], [-.2, .68], [-.6, .7]], .25, 0x17181a, .035); // jok
    A('gloss', [[.4, .44], [.55, .5], [.72, .5], [.86, .4], [.88, .36], [.72, .45], [.55, .44]], .12, c, .02); // spakbor depan
    A('matte', [[-.62, .5], [-.82, .5], [-.95, .3], [-.92, .28], [-.76, .44]], .13, 0x191a1c, .01);
    b.add('metal', tube([[-.05, .62, .5], [-.055, .4, .58], [-.055, .25, .63]], .02, 8, 8), 0x8d9396); b.add('metal', tube([[.05, .62, .5], [.055, .4, .58], [.055, .25, .63]], .02, 8, 8), 0x8d9396);
    b.add('gloss', rbox(.3, .15, .2, .05), c, mat(0, 1.0, .33, -.35)); b.add('gloss', rbox(.2, .085, .04, .03), 0xf4f7f8, mat(0, .99, .43, -.35)); b.add('gloss', rbox(.16, .05, .04, .02), 0xf4f7f8, mat(0, .77, .495, -.1)); for (const s of [-1, 1]) { b.add('gloss', rbox(.07, .03, .05, .012), 0xf08a1c, mat(s * .13, .83, .46)); b.add('metal', cyl(.012, .012, .22, 8), 0x2a2c2e, mat(s * .22, 1.02, .27, 0, s * -.18, PI / 2)); b.add('matte', cyl(.018, .018, .12, 10), 0x111111, mat(s * .32, 1.015, .25, 0, s * -.18, PI / 2)); b.add('metal', tube([[s * .19, 1.04, .29], [s * .24, 1.16, .27], [s * .27, 1.22, .27]], .006, 6, 5), 0x222222); b.add('gloss', rbox(.1, .065, .014, .025), 0x202426, mat(s * .28, 1.25, .27)); }
    b.add('gloss', rbox(.2, .07, .05, .02), 0xb3121a, mat(0, .69, -.86)); b.add('matte', rbox(.24, .1, .008, .008), 0xf6f6f2, mat(0, .47, -.93, .35)); b.add('matte', box(.17, .034, .01), 0x111111, mat(0, .475, -.936, .35)); b.add('matte', rbox(.2, .085, .008, .008), 0xf6f6f2, mat(0, .63, .56, -.12));
    b.add('metal', tube([[.14, .3, -.2], [.16, .24, -.4], [.17, .3, -.55]], .018, 8, 8), 0x55595c); b.add('metal', cyl(.045, .052, .42, 14), 0x3a3d40, mat(.175, .34, -.7, PI / 2 - .16)); b.add('matte', rbox(.12, .2, .36, .04), 0x3a3d40, mat(-.08, .3, -.42)); b.add('metal', tube([[.1, .78, -.7], [.11, .84, -.9], [0, .85, -.95], [-.11, .84, -.9], [-.1, .78, -.7]], .011, 18, 6), 0x9aa0a3); b.add('metal', box(.02, .24, .02), 0x444444, mat(-.14, .12, -.15, 0, 0, -.4));
    mcache[ci] = b.build();
  } return mcache[ci].clone();
};
KT.helmetCol = look => [0xf4f4f0, 0x1b1c1e, 0xc0272d, 0x2a4f86, 0x6f7a7f][(look * 3) % 5];
/* mobil lewat, menghadap +z */
KT.carMesh = (M, kind, c) => {
  const b = new Batch(M), side = mat(0, 0, 0, 0, -PI / 2, 0), A = (k, p, w, col, bev, sm = false) => b.add(k, extrude(p, w, bev, sm), col, side);
  if (kind) { A('gloss', [[-2.1, .42], [2.1, .42], [2.12, .85], [1.95, 1.02], [1.3, 1.08], [.75, 1.72], [-.1, 1.74], [-.18, 1.02], [-2.1, 1.02]], 1.62, c, .05); A('gloss', [[1.2, 1.1], [.74, 1.62], [.05, 1.64], [.05, 1.1]], 1.7, 0x15191d, .01); for (const s of [-1, 1]) b.add('gloss', box(.05, .42, 1.95), c, mat(s * .8, 1.18, -1.12)); for (let i = 0; i < 5; i++) b.add('matte', rbox(.62, .46, .7, .08), [0xc9b48a, 0xb9a57c][i % 2], mat((i % 2 - .5) * .7, 1.3 + (i > 3 ? .4 : 0), -.55 - (i >> 1) * .62)); }
  else { A('gloss', [[-2.05, .4], [2.0, .4], [2.12, .72], [1.9, .98], [1.15, 1.08], [.45, 1.66], [-1.75, 1.7], [-2.05, 1.05]], 1.6, c, .07); A('gloss', [[.98, 1.12], [.42, 1.58], [-.2, 1.6], [-.2, 1.12]], 1.7, 0x14181c, .01); A('gloss', [[-.28, 1.12], [-.28, 1.6], [-1.65, 1.6], [-1.82, 1.12]], 1.7, 0x14181c, .01); b.add('gloss', box(1.4, .5, .02), 0x14181c, mat(0, 1.36, .84, -.92)); }
  for (const s of [-1, 1]) { for (const z of [-1.28, 1.3]) { b.add('matte', cyl(.31, .31, .2, 24), 0x141414, mat(s * .74, .31, z, 0, 0, PI / 2)); b.add('metal', cyl(.19, .19, .21, 16), 0xb4babd, mat(s * .745, .31, z, 0, 0, PI / 2)); } b.add('gloss', rbox(.32, .14, .06, .03), 0xf6f8f8, mat(s * .56, .8, 2.1)); b.add('gloss', rbox(.24, .2, .06, .03), 0xb3121a, mat(s * .62, .86, -2.12)); }
  b.add('matte', box(1.3, .14, .05), 0x1a1c1e, mat(0, .56, 2.13)); return b.build();
};
})();
