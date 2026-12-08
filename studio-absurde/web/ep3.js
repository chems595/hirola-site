// Épisode 3 — « le chat en équilibre chinois » → Premier ministre.
// Rendu image par image, piloté par window.renderAt(t). Tout est fonction pure du temps.
import * as THREE from 'three';
import {
  PI, clamp, lerp, ease, easeOut, easeIn, backOut, smooth, rand, noise1, mat, mesh, group, box, sph, cyl, cap, rbox,
  canvasTex, skyTex, lights, person, idle, blink, look, walk, puffs, pigeon, microwave, baguette, lamppost,
} from './lib.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);
await document.fonts.load('900 60px Mont');

const BUILD = new URLSearchParams(location.search).get('build') || 'build/ep3';
const TIMING = await fetch(`/${BUILD}/timing.json`).then((r) => r.json());
const WORDS = TIMING.words;
const T = (i) => WORDS[i].start;
const END = TIMING.duration + 1.3;

const newCam = (fov = 42) => new THREE.PerspectiveCamera(fov, W / H, 0.05, 300);
const aim = (cam, p, l) => { cam.position.set(...p); cam.lookAt(new THREE.Vector3(...l)); };
const V = (...a) => new THREE.Vector3(...a);
const wp = (o) => { o.updateWorldMatrix(true, false); return o.getWorldPosition(new THREE.Vector3()); };

// --- IK deux segments (main → cible monde, coude orienté vers pole) + contrôle d'erreur ---
const WARN = (window.__warn = []);
const _m = new THREE.Matrix4();
function ik(P, side, target, pole = [0, -0.4, -1], tag = '') {
  const sh = P['sh' + side], el = P['el' + side];
  P.root.updateMatrixWorld(true);
  const parent = sh.parent;
  const tw = target.isVector3 ? target.clone() : V(...target);
  const tgt = parent.worldToLocal(tw.clone());
  const poleL = V(...pole).transformDirection(_m.copy(parent.matrixWorld).invert());
  const S = sh.position.clone();
  const d = tgt.sub(S); const a = 0.31, b = 0.31;
  const dist = clamp(d.length(), 0.08, (a + b) * 0.999); const dn = d.clone().normalize();
  const cosA = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), alpha = Math.acos(cosA);
  const cosG = clamp((a * a + b * b - dist * dist) / (2 * a * b), -1, 1), bend = PI - Math.acos(cosG);
  const h = poleL.clone().sub(dn.clone().multiplyScalar(poleL.dot(dn))).normalize();
  const u = dn.clone().multiplyScalar(Math.cos(alpha)).add(h.clone().multiplyScalar(Math.sin(alpha))).normalize();
  const fore = dn.clone().multiplyScalar(dist).sub(u.clone().multiplyScalar(a));
  const Y = u.clone().negate();
  const Z = fore.clone().sub(u.clone().multiplyScalar(fore.dot(u))).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  _m.makeBasis(X, Y, Z); sh.quaternion.setFromRotationMatrix(_m);
  el.rotation.set(-bend, 0, 0);
  const err = wp(P['hand' + side]).distanceTo(tw);
  if (err > 0.025) WARN.push(`${tag} main ${side} à ${(err * 100).toFixed(1)} cm de sa cible`);
}
const local = (P, x, y, z) => { P.root.updateMatrixWorld(true); return P.root.localToWorld(V(x, y, z)); };
const armsDown = (P, tag) => { ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], tag); ik(P, 'R', local(P, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], tag); };

function faceSet(P, { brow = 0, mouthW = 1, mouthH = 1, browTilt = 0 }) {
  P.browL.position.y = 0.085 + brow; P.browR.position.y = 0.085 + brow;
  P.browL.rotation.z = -0.08 - browTilt; P.browR.rotation.z = 0.08 + browTilt;
  P.mouth.scale.set(1.25 * mouthW, 0.3 * mouthH, 0.5);
}
const talk = (t, seed = 0) => Math.max(0, Math.sin(t * 17 + seed) * 0.6 + Math.sin(t * 29 + seed * 2) * 0.4);
function sunglasses(P) {
  const m = mat(0x0b0b0f, { r: 0.15, m: 0.5 });
  for (const s of [1, -1]) P.head.add(mesh(rbox(0.075, 0.045, 0.02, 0.008), m, [0.052 * s, 0.035, 0.152]));
  P.head.add(mesh(box(0.04, 0.01, 0.01), m, [0, 0.045, 0.155]));
}
function necktie(P, c = 0xdc2626) {
  const s = new THREE.Shape(); s.moveTo(-0.025, 0); s.lineTo(0.025, 0); s.lineTo(0.04, -0.26); s.lineTo(0, -0.31); s.lineTo(-0.04, -0.26); s.lineTo(-0.025, 0);
  P.body.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }), mat(c), [0, 1.5, 0.14], [-0.08, 0, 0]));
  P.body.add(mesh(box(0.11, 0.5, 0.01), mat(0xf8fafc), [0, 1.33, 0.137], [-0.05, 0, 0]));
}
// barre entre deux points
function rod(parent, a, b, r, m, seg = 8) {
  const d = b.clone().sub(a); const x = mesh(cyl(r, r, d.length(), seg), m);
  x.position.copy(a).add(b).multiplyScalar(0.5); x.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); parent.add(x); return x;
}

// ================= personnages =================
const HERO = { shirt: 0xf97316, pants: 0x27406b, hair: 'short', hairC: 0x3b2416, shoes: 0xf4f4f5, collar: 0xf97316 };
const MACRON = { shirt: 0x1e2a44, pants: 0x1e2a44, hair: 'short', hairC: 0x5a4330, skin: 0xf2c6a2, collar: 0xffffff, shoes: 0x111111 };
const POUTINE = { shirt: 0x2b2f36, pants: 0x2b2f36, hair: 'short', hairC: 0xc9b38c, skin: 0xf3d2b4, collar: 0xffffff, shoes: 0x111111, browC: 0xb59a74 };
const PRESIDENT = { shirt: 0x172033, pants: 0x172033, hair: 'short', hairC: 0x1a1412, skin: 0xb98058, collar: 0xffffff, shoes: 0x111111 };
const JUL = { shirt: 0x111827, pants: 0x111827, hair: 'short', hairC: 0x1c1410, skin: 0xe0b08a, shoes: 0xfafafa, cap: 0x111827 };
function makeMacron() { const P = person(MACRON); necktie(P, 0x1e3a8a); P.body.add(mesh(box(0.035, 0.024, 0.01), mat(0xffffff, { map: tricolorTex() }), [0.12, 1.42, 0.15])); return P; }
function makePoutine() { const P = person(POUTINE); necktie(P, 0x7f1d1d); return P; }
function makePresident() {
  const P = person(PRESIDENT); necktie(P, 0x1d4ed8);
  // écharpe de supporter bleu/rouge
  const sc = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#d61f2c' : '#16244d'; g.fillRect(x, 0, 32, h); } }, [3, 1]);
  P.body.add(mesh(new THREE.TorusGeometry(0.115, 0.035, 8, 24), mat(0xffffff, { map: sc }), [0, 1.55, 0.0], [PI / 2, 0, 0]));
  for (const s of [1, -1]) P.body.add(mesh(box(0.07, 0.36, 0.025), mat(0xffffff, { map: sc }), [0.07 * s, 1.34, 0.16], [-0.12, 0, 0.05 * s]));
  // barbe courte
  P.head.add(mesh(new THREE.SphereGeometry(0.143, 28, 12, PI * 0.15, PI * 0.7, PI * 0.58, PI * 0.3), mat(0x1a1412, { r: 0.9 }), [0, -0.005, 0.0], [0, 0, 0], [1, 1.14, 1.06]));
  return P;
}
function makeJul() {
  const P = person(JUL); sunglasses(P);
  const wh = mat(0xffffff, { r: 0.6 });
  for (const s of [1, -1]) {
    P['sh' + (s > 0 ? 'L' : 'R')].add(mesh(box(0.02, 0.3, 0.02), wh, [0.061 * s, -0.15, 0]));
    P['el' + (s > 0 ? 'L' : 'R')].add(mesh(box(0.02, 0.26, 0.02), wh, [0.053 * s, -0.13, 0]));
    P['hip' + (s > 0 ? 'L' : 'R')].add(mesh(box(0.02, 0.62, 0.02), wh, [0.079 * s, -0.43, 0]));
  }
  P.body.add(mesh(new THREE.TorusGeometry(0.105, 0.014, 8, 28), mat(0xffcf40, { m: 0.9, r: 0.25 }), [0, 1.5, 0.045], [PI / 2 - 0.35, 0, 0]));
  P.body.add(mesh(box(0.012, 0.36, 0.012), mat(0xd1d5db, { m: 0.7, r: 0.3 }), [0, 1.3, 0.148])); // fermeture éclair
  return P;
}

// ---- le chat ----
function cat(o = {}) {
  const root = new THREE.Group(); const P = { root };
  const body = group(root); P.body = body;
  const fur = mat(0xf2994a, { r: 0.8 }), cream = mat(0xfff1dc, { r: 0.85 }), dark = mat(0xc4661c, { r: 0.8 }), pink = mat(0xf7a1b5, { r: 0.6 });
  for (const s of [1, -1]) {
    const hip = group(body, [0.09 * s, 0.245, 0]);
    hip.add(mesh(cap(0.06, 0.12), fur, [0, -0.11, 0]));
    hip.add(mesh(sph(0.065, 14, 10), cream, [0, -0.205, 0.04], [0, 0, 0], [1, 0.55, 1.35]));
    P[s > 0 ? 'legL' : 'legR'] = hip;
  }
  body.add(mesh(sph(0.2, 28, 20), fur, [0, 0.5, 0], [0, 0, 0], [0.95, 1.25, 0.85]));
  body.add(mesh(sph(0.17, 24, 16), cream, [0, 0.47, 0.075], [0, 0, 0], [0.8, 1.1, 0.62]));
  for (let i = 0; i < 3; i++) body.add(mesh(sph(0.06, 10, 8), dark, [0, 0.62 - i * 0.12, -0.15], [0, 0, 0], [2.4, 0.35, 0.6]));
  if (o.sash) {
    const tx = canvasTex(32, 96, (g, w, h) => { g.fillStyle = '#002395'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#fff'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#ed2939'; g.fillRect((2 * w) / 3, 0, w / 3, h); });
    body.add(mesh(box(0.08, 0.46, 0.02), mat(0xffffff, { map: tx }), [0, 0.5, 0.185], [0.05, 0, 0.62]));
  }
  // bras
  for (const s of [1, -1]) {
    const sh = group(body, [0.175 * s, 0.66, 0.02]); sh.rotation.order = 'YXZ';
    sh.add(mesh(cap(0.045, 0.16), fur, [0, -0.1, 0]));
    const paw = group(sh, [0, -0.22, 0]);
    paw.add(mesh(sph(0.055, 14, 10), cream));
    if (o.gloves) { paw.add(mesh(sph(0.085, 16, 12), mat(0xf8fafc, { r: 0.5 }), [0, -0.02, 0.01], [0, 0, 0], [1, 1.1, 0.8])); paw.add(mesh(cyl(0.07, 0.07, 0.05, 16), mat(0x22c55e, { r: 0.5 }), [0, 0.06, 0])); }
    P[s > 0 ? 'armL' : 'armR'] = sh; P[s > 0 ? 'pawL' : 'pawR'] = paw;
  }
  // queue
  P.tail = []; let par = group(body, [0, 0.32, -0.15]);
  for (let i = 0; i < 7; i++) { const seg = group(par, i ? [0, 0.065, -0.01] : [0, 0, 0]); seg.add(mesh(sph(0.042 - i * 0.002, 10, 8), i > 4 ? dark : fur, [0, 0.03, 0], [0, 0, 0], [1, 1.3, 1])); P.tail.push(seg); par = seg; }
  // tête
  const head = group(body, [0, 0.86, 0.02]); P.head = head;
  head.add(mesh(sph(0.19, 32, 24), fur, [0, 0, 0], [0, 0, 0], [1.12, 0.95, 1]));
  for (let i = 0; i < 3; i++) head.add(mesh(box(0.025, 0.012, 0.08), dark, [-0.04 + i * 0.04, 0.175, 0.04], [0.3, 0, 0]));
  for (const s of [1, -1]) {
    head.add(mesh(sph(0.065, 14, 10), cream, [0.048 * s, -0.065, 0.14], [0, 0, 0], [1, 0.8, 0.8]));
    head.add(mesh(new THREE.ConeGeometry(0.08, 0.15, 4), fur, [0.125 * s, 0.16, -0.01], [0, PI / 4, -0.35 * s]));
    head.add(mesh(new THREE.ConeGeometry(0.05, 0.1, 4), pink, [0.122 * s, 0.15, 0.02], [0, PI / 4, -0.35 * s]));
    for (let k = 0; k < 3; k++) head.add(mesh(cyl(0.003, 0.003, 0.17, 4), mat(0xfaf5ef), [0.15 * s, -0.06 + (k - 1) * 0.022, 0.14], [0, 0, PI / 2 + s * (k - 1) * 0.14]));
  }
  head.add(mesh(sph(0.026, 12, 10), pink, [0, -0.03, 0.195], [0, 0, 0], [1.25, 0.8, 0.8]));
  P.mouth = mesh(sph(0.03, 14, 10), mat(0x5b1f22, { r: 0.5 }), [0, -0.105, 0.165], [0, 0, 0], [1, 0.35, 0.5]); head.add(P.mouth);
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = group(head, [0.075 * s, 0.035, 0.15]);
    e.add(mesh(sph(0.052, 16, 12), mat(0xa3e635, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.12, 0.5]));
    const pu = mesh(sph(0.022, 12, 10), mat(0x0b0b0b, { r: 0.1 }), [0, 0, 0.02], [0, 0, 0], [0.55, 1.5, 0.5]); e.add(pu); e.userData.pupil = pu;
    e.add(mesh(sph(0.009, 8, 6), mat(0xffffff, { em: 0xffffff, ei: 1 }), [0.014, 0.018, 0.028]));
    P.eyes.push(e);
  }
  return P;
}
function catLife(C, t, seed = 0) {
  C.tail.forEach((s, i) => { s.rotation.x = -0.25 + Math.sin(t * 2.2 + i * 0.5 + seed) * 0.08; s.rotation.z = Math.sin(t * 1.7 - i * 0.6 + seed) * 0.16; });
  for (const e of C.eyes) e.scale.y = ((t + seed) % 2.7) > 2.58 ? 0.12 : 1;
}
const catPawMid = (C) => wp(C.pawL).add(wp(C.pawR)).multiplyScalar(0.5);

// ---- escabeau ----
function ladder(h = 1.2) {
  const g = new THREE.Group();
  const al = mat(0xc9ced6, { m: 0.6, r: 0.35 }), dark = mat(0x374151, { r: 0.6 }), top = mat(0xf97316, { r: 0.5 });
  for (const x of [0.22, -0.22]) for (const f of [1, -1]) {
    const a = V(x, 0, 0.32 * f), b = V(x * 0.92, h, 0.07 * f);
    rod(g, a, b, 0.022, al);
    g.add(mesh(sph(0.03, 10, 8), dark, [x, 0.02, 0.32 * f], [0, 0, 0], [1, 0.7, 1.4]));
  }
  for (let k = 1; k <= 3; k++) { const y = (k * h) / 4, z = lerp(0.32, 0.07, y / h); g.add(mesh(box(0.42 - 0.03 * k, 0.03, 0.09), al, [0, y, z], [-0.2, 0, 0])); }
  rod(g, V(-0.2, h * 0.45, -0.18), V(0.2, h * 0.45, -0.18), 0.012, al);
  g.add(mesh(rbox(0.5, 0.05, 0.26, 0.015), top, [0, h + 0.025, 0]));
  g.userData.top = h + 0.05;
  return g;
}
// escabeau en « équilibre chinois » : il bascule sur deux pieds (pivot au bord)
function tippyLadder(parent, pos, h = 1.2, side = 1) {
  const pivot = group(parent, [pos[0] - 0.22 * side, pos[1], pos[2]]);
  const L = ladder(h); L.position.set(0.22 * side, 0, 0); pivot.add(L);
  return { pivot, L, top: L.userData.top };
}

// ---- carte « +4 » ----
function plus4() {
  const face = canvasTex(256, 384, (g, w, h) => {
    const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.fill(); };
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; rr(14, 14, w - 28, h - 28, 22);
    g.save(); g.translate(w / 2, h / 2); g.rotate(0.45); g.beginPath(); g.ellipse(0, 0, 88, 142, 0, 0, 7); g.clip();
    const q = ['#e11d2a', '#1d63e1', '#f5c518', '#22a447']; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], i) => { g.fillStyle = q[i]; g.fillRect(sx < 0 ? -100 : 0, sy < 0 ? -160 : 0, 100, 160); });
    g.restore();
    g.font = '900 132px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 18; g.strokeStyle = '#111'; g.lineJoin = 'round';
    g.strokeText('+4', w / 2, h / 2 + 6); g.fillStyle = '#fff'; g.fillText('+4', w / 2, h / 2 + 6);
    g.font = '900 40px Mont'; g.fillText('+4', 46, 46); g.save(); g.translate(w - 46, h - 46); g.rotate(PI); g.fillText('+4', 0, 0); g.restore();
  });
  const back = canvasTex(128, 192, (g, w, h) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#e11d2a'; g.save(); g.translate(w / 2, h / 2); g.rotate(0.45); g.beginPath(); g.ellipse(0, 0, 40, 70, 0, 0, 7); g.fill(); g.restore(); });
  const side = mat(0xf4f4f5);
  const m = new THREE.Mesh(box(0.26, 0.39, 0.012), [side, side, side, side, mat(0xffffff, { map: face, r: 0.4 }), mat(0xffffff, { map: back, r: 0.4 })]);
  m.castShadow = true; const g = new THREE.Group(); g.add(m); g.userData.w = 0.26; g.userData.h = 0.39; return g;
}

// ---- frigo à porte ----
function bigFridge() {
  const P = { g: new THREE.Group() }; const g = P.g;
  const white = mat(0xf4f6f8, { r: 0.35 }), inner = mat(0xe8f4ff, { r: 0.5, em: 0xbfe6ff, ei: 0.0, unique: true });
  const Wd = 0.86, Hd = 2.1, D = 0.72;
  g.add(mesh(box(Wd, Hd, 0.04), white, [0, Hd / 2, -D / 2 + 0.02]));
  for (const s of [1, -1]) g.add(mesh(box(0.04, Hd, D), white, [s * (Wd / 2 - 0.02), Hd / 2, 0]));
  g.add(mesh(box(Wd, 0.04, D), white, [0, Hd - 0.02, 0]));
  g.add(mesh(box(Wd, 0.08, D), white, [0, 0.04, 0]));
  const back = mesh(new THREE.PlaneGeometry(Wd - 0.08, Hd - 0.12), inner, [0, Hd / 2, -D / 2 + 0.045]); g.add(back); P.inner = inner;
  P.light = new THREE.PointLight(0xcfeaff, 0, 3.5, 1.5); P.light.position.set(0, 1.6, 0.1); g.add(P.light);
  const hinge = group(g, [Wd / 2, Hd / 2, D / 2]); P.door = hinge;
  hinge.add(mesh(rbox(Wd, Hd, 0.07, 0.03), white, [-Wd / 2, 0, 0.035]));
  hinge.add(mesh(box(Wd - 0.04, 0.012, 0.01), mat(0xb8c0cc), [-Wd / 2, 0.45, 0.072]));
  hinge.add(mesh(cap(0.02, 0.3, 6), mat(0xb8c0cc, { m: 0.6, r: 0.3 }), [-Wd + 0.08, 0.2, 0.1]));
  // aimants et dessin d'enfant
  [0xef4444, 0xfacc15, 0x3b82f6].forEach((c, i) => hinge.add(mesh(cyl(0.03, 0.03, 0.02, 16), mat(c), [-0.6 + i * 0.1, 0.65 - (i % 2) * 0.1, 0.075], [PI / 2, 0, 0])));
  // balconnets côté intérieur
  const bot = [0x16a34a, 0xf59e0b, 0xdc2626, 0xf8fafc];
  for (const y of [-0.55, 0.05]) {
    hinge.add(mesh(box(Wd - 0.16, 0.02, 0.1), mat(0xdbeafe, { op: 0.8 }), [-Wd / 2, y, -0.05]));
    for (let k = 0; k < 4; k++) hinge.add(mesh(cyl(0.03, 0.03, 0.2, 10), mat(bot[k], { r: 0.3 }), [-Wd + 0.18 + k * 0.15, y + 0.11, -0.05]));
  }
  return P;
}

// ---- drapeaux ----
function tricolorTex() { return canvasTex(96, 64, (g, w, h) => { g.fillStyle = '#002395'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#fff'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#ed2939'; g.fillRect((2 * w) / 3, 0, w / 3, h); }); }
function euTex() { return canvasTex(192, 128, (g, w, h) => { g.fillStyle = '#003399'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcc00'; for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; const x = w / 2 + Math.cos(a) * 38, y = h / 2 + Math.sin(a) * 38; g.beginPath(); for (let k = 0; k < 10; k++) { const b = (k / 10) * PI * 2 - PI / 2, r = k % 2 ? 2.6 : 6.5; g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } g.fill(); } }); }
function flag(parent, pos, tex, fw = 0.7, fh = 0.47, hgt = 2.3) {
  const g = group(parent, pos); const gold = mat(0xd4a62a, { m: 0.8, r: 0.3 });
  g.add(mesh(cyl(0.018, 0.022, hgt, 10), gold, [0, hgt / 2, 0])); g.add(mesh(sph(0.04, 12, 8), gold, [0, hgt + 0.03, 0]));
  g.add(mesh(cyl(0.16, 0.2, 0.06, 16), mat(0x3f3f46), [0, 0.03, 0]));
  const geo = new THREE.PlaneGeometry(fw, fh, 14, 6); geo.translate(fw / 2, 0, 0);
  const base = geo.attributes.position.array.slice();
  const f = mesh(geo, mat(0xffffff, { map: tex, side: THREE.DoubleSide, r: 0.8 }), [0.02, hgt - fh / 2 - 0.05, 0]); g.add(f);
  return (t) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 7 - t * 4.5) * 0.035 * (x / fw) + Math.sin(x * 3 - t * 2) * 0.02 * (x / fw)); p.setY(i, base[i * 3 + 1] - 0.03 * (x / fw) ** 2); } p.needsUpdate = true; geo.computeVertexNormals(); };
}

// ================= décors =================
function woodTex(rep = 5) { return canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b07a45' : '#a36f3d'; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, i * 64, w, 2); for (let k = 0; k < 3; k++) g.fillRect((i * 197 + k * 151) % 512, i * 64, 2, 64); } }, [rep, rep]); }
function salon(scene) {
  scene.background = new THREE.Color(0xbfe3ff);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: woodTex(), r: 0.45 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const paint = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9fd8cf'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h); }, [8, 2.4]);
  const wallM = mat(0xffffff, { map: paint, r: 0.9 });
  scene.add(mesh(new THREE.PlaneGeometry(14, 4.2), wallM, [0, 2.1, -2.2]));
  scene.add(mesh(new THREE.PlaneGeometry(8, 4.2), wallM, [-3.4, 2.1, 1.8], [0, PI / 2, 0]));
  scene.add(mesh(box(14, 0.14, 0.04), mat(0xfaf5ec), [0, 0.07, -2.18]));
  // grande fenêtre de jour
  const win = group(scene, [1.25, 1.75, -2.18]);
  const view = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fb4ff'); gr.addColorStop(1, '#cde9ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const [x, y, r] of [[60, 50, 22], [85, 45, 28], [110, 52, 20], [190, 80, 18], [210, 74, 24]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } const b = ['#7c8db5', '#94a3c4', '#6b7aa1', '#a3b1cf']; for (let i = 0; i < 9; i++) { g.fillStyle = b[i % 4]; const bw = 22 + (i * 13) % 20, bh = 60 + (i * 37) % 90; g.fillRect(i * 30 - 6, h - bh, bw, bh); g.fillStyle = 'rgba(255,255,230,.7)'; for (let y = h - bh + 8; y < h - 6; y += 14) g.fillRect(i * 30, y, 4, 6); } });
  win.add(mesh(new THREE.PlaneGeometry(1.5, 1.3), mat(0xffffff, { map: view, em: 0xffffff, ei: 0.55 }), [0, 0, 0.005]));
  const fr = mat(0xfaf5ec, { r: 0.4 });
  for (const [x, y, w, h] of [[0, 0.67, 1.62, 0.06], [0, -0.67, 1.7, 0.08], [-0.78, 0, 0.06, 1.4], [0.78, 0, 0.06, 1.4], [0, 0, 0.03, 1.3]]) win.add(mesh(box(w, h, 0.05), fr, [x, y, 0.03]));
  // canapé moutarde
  const sofa = group(scene, [-1.75, 0, -1.6]); const sc = mat(0xe0a526, { r: 0.85 });
  sofa.add(mesh(rbox(1.9, 0.42, 0.85, 0.08), sc, [0, 0.3, 0])); sofa.add(mesh(rbox(1.9, 0.55, 0.22, 0.08), sc, [0, 0.7, -0.33]));
  for (const s of [1, -1]) sofa.add(mesh(rbox(0.2, 0.62, 0.85, 0.08), sc, [0.95 * s, 0.4, 0]));
  sofa.add(mesh(rbox(0.38, 0.3, 0.12, 0.05), mat(0x2f6f73), [-0.5, 0.65, -0.2], [0.2, 0, 0.1]));
  // plante
  const pl = group(scene, [2.35, 0, -1.75]); pl.add(mesh(cyl(0.2, 0.15, 0.4, 16), mat(0xf5f5f4, { r: 0.4 }), [0, 0.2, 0]));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; pl.add(mesh(sph(0.16, 10, 8), mat(0x2f9e5a, { flat: true }), [Math.cos(a) * 0.13, 0.55 + (i % 3) * 0.16, Math.sin(a) * 0.13], [a, 0, 0.4], [0.5, 1.6, 0.3])); }
  // tapis + cadre
  scene.add(mesh(cyl(1.5, 1.5, 0.015, 48), mat(0xe76f51, { r: 1 }), [0.1, 0.008, -0.6]));
  scene.add(mesh(new THREE.TorusGeometry(1.35, 0.03, 6, 64), mat(0xfaf5ec, { r: 1 }), [0.1, 0.017, -0.6], [PI / 2, 0, 0]));
  scene.add(mesh(box(0.62, 0.48, 0.04), mat(0x1f2937), [-1.3, 2.0, -2.17]));
  scene.add(mesh(new THREE.PlaneGeometry(0.52, 0.38), mat(0xffffff, { map: canvasTex(128, 96, (g, w, h) => { g.fillStyle = '#fde68a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ef4444'; g.beginPath(); g.arc(48, 52, 26, 0, 7); g.fill(); g.fillStyle = '#2563eb'; g.fillRect(70, 20, 40, 56); }) }), [-1.3, 2.0, -2.145]));
  lights(scene, { sun: [3, 6, 5], int: 2.0, hemi: 1.0, sky: 0xe6f4ff, ground: 0x8a6a4a, size: 4.5, target: [0, 0.8, -1] });
}
function elysee(scene) {
  scene.background = new THREE.Color(0x1b2433);
  const parq = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#7a4a24'; g.fillRect(0, 0, w, h); for (let y = -64; y < h + 64; y += 32) for (let x = 0; x < w; x += 64) { g.save(); g.translate(x + ((y / 32) % 2) * 32, y); g.rotate(((y / 32) % 2 ? 1 : -1) * PI / 4); g.fillStyle = ['#8a5a2e', '#9b6634', '#83542a'][(x + y) % 3 === 0 ? 0 : ((x + y) / 32) % 2 ? 1 : 2]; g.fillRect(-30, -9, 60, 18); g.restore(); } }, [4, 4]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: parq, r: 0.35 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const wall = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#e8edf2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a24a'; g.lineWidth = 4; for (let x = 16; x < w; x += 128) { g.strokeRect(x, 40, 96, 150); g.strokeRect(x + 10, 50, 76, 130); } g.fillStyle = '#c9a24a'; g.fillRect(0, 214, w, 6); g.fillRect(0, 14, w, 4); }, [3, 1]);
  scene.add(mesh(new THREE.PlaneGeometry(12, 4.2), mat(0xffffff, { map: wall, r: 0.7 }), [0, 2.1, -2.2]));
  // fenêtre + rideaux bleus
  const sky = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8cc8ff'); gr.addColorStop(1, '#e0f0ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#6aa84f'; g.fillRect(0, h - 26, w, 26); });
  scene.add(mesh(new THREE.PlaneGeometry(0.9, 1.9), mat(0xffffff, { map: sky, em: 0xffffff, ei: 0.5 }), [-1.55, 1.75, -2.19]));
  for (const x of [-2.1, -1.0]) scene.add(mesh(rbox(0.32, 2.5, 0.12, 0.04), mat(0x1e3a8a, { r: 0.9 }), [x, 1.6, -2.1]));
  for (const x of [-2.1, -1.0]) scene.add(mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 16), mat(0xd4a62a, { m: 0.7, r: 0.3 }), [x, 1.2, -2.03]));
  const waves = [flag(scene, [0.65, 0, -1.75], tricolorTex()), flag(scene, [1.25, 0, -1.85], euTex())];
  // bureau
  const desk = group(scene, [0, 0, -0.55]); const wood = mat(0x4a2c17, { r: 0.4 }), gold = mat(0xd4a62a, { m: 0.8, r: 0.3 });
  desk.add(mesh(box(1.8, 0.06, 0.82), wood, [0, 0.77, 0]));
  desk.add(mesh(box(1.76, 0.66, 0.04), wood, [0, 0.42, 0.38]));
  for (const s of [1, -1]) desk.add(mesh(box(0.06, 0.74, 0.78), wood, [0.86 * s, 0.37, 0]));
  desk.add(mesh(box(1.82, 0.02, 0.84), gold, [0, 0.8, 0]));
  for (const x of [-0.55, 0, 0.55]) desk.add(mesh(box(0.4, 0.4, 0.01), gold, [x, 0.42, 0.401], [0, 0, 0], [1, 1, 1]));
  for (const x of [-0.55, 0, 0.55]) desk.add(mesh(box(0.36, 0.36, 0.012), wood, [x, 0.42, 0.403]));
  // sur le bureau : vieux téléphone, papiers, porte-stylos
  desk.add(mesh(rbox(0.22, 0.08, 0.16, 0.02), mat(0x111111, { r: 0.3 }), [0.6, 0.84, 0.05]));
  desk.add(mesh(cap(0.025, 0.16, 8), mat(0x111111, { r: 0.3 }), [0.6, 0.905, 0.05], [0, 0, PI / 2]));
  for (let i = 0; i < 3; i++) desk.add(mesh(box(0.3, 0.008, 0.4), mat(0xfafafa), [-0.5, 0.808 + i * 0.008, 0.08], [0, 0.1 * i, 0]));
  desk.add(mesh(cyl(0.04, 0.04, 0.12, 12), gold, [-0.15, 0.86, -0.2]));
  lights(scene, { sun: [2, 6, 5], int: 2.0, hemi: 0.9, sky: 0xfff3e0, ground: 0x5a3a20, size: 4, target: [0, 1, -1] });
  const cl = new THREE.PointLight(0xffe2a8, 3, 6, 1.5); cl.position.set(0, 3.2, -0.5); scene.add(cl);
  return { waves };
}
function kitchen(scene) {
  scene.background = new THREE.Color(0xf3efe6);
  const tiles = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#ecebe6' : '#2d3748'; g.fillRect(x * 32, y * 32, 32, 32); } }, [7, 7]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: tiles, r: 0.3 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const metro = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8dee4'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 32; x < w; x += 64) { g.fillStyle = '#f7f9fb'; g.fillRect(x + 2, y + 2, 60, 28); } }, [10, 3]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 4.2), mat(0xffffff, { map: metro, r: 0.35 }), [0, 2.1, -2.2]));
  scene.add(mesh(new THREE.PlaneGeometry(8, 4.2), mat(0xf1e4c8, { r: 0.9 }), [-2.6, 2.1, 1.8], [0, PI / 2, 0]));
  // plan de travail + meubles
  const cab = mat(0x2f855a, { r: 0.5 }), top = mat(0xe7e5e4, { r: 0.3 });
  scene.add(mesh(box(3.0, 0.86, 0.6), cab, [-1.0, 0.43, -1.88])); scene.add(mesh(box(3.06, 0.05, 0.64), top, [-1.0, 0.885, -1.86]));
  for (let i = 0; i < 5; i++) { scene.add(mesh(box(0.56, 0.74, 0.01), mat(0x38a169, { r: 0.45 }), [-2.2 + i * 0.6, 0.45, -1.575])); scene.add(mesh(box(0.14, 0.02, 0.02), mat(0xd4d4d8, { m: 0.7 }), [-2.2 + i * 0.6, 0.72, -1.565])); }
  scene.add(mesh(box(3.0, 0.7, 0.35), cab, [-1.0, 2.35, -2.02]));
  // étagère murale (pour le micro-ondes)
  scene.add(mesh(box(0.8, 0.04, 0.45), mat(0x8b5a2b, { r: 0.5 }), [-0.75, 1.3, -1.98]));
  for (const x of [-1.05, -0.45]) scene.add(mesh(box(0.03, 0.18, 0.3), mat(0x52525b), [x, 1.2, -2.05]));
  // fenêtre
  const view = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc3ff'); gr.addColorStop(1, '#dff1ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.add(mesh(new THREE.PlaneGeometry(0.9, 0.7), mat(0xffffff, { map: view, em: 0xffffff, ei: 0.5 }), [-2.0, 1.5, -2.19]));
  for (const [x, y, w, h] of [[-2.0, 1.86, 1.0, 0.05], [-2.0, 1.14, 1.0, 0.05], [-2.48, 1.5, 0.05, 0.76], [-1.52, 1.5, 0.05, 0.76]]) scene.add(mesh(box(w, h, 0.05), mat(0xffffff), [x, y, -2.17]));
  // bocaux, bouilloire
  for (let i = 0; i < 3; i++) scene.add(mesh(cyl(0.07, 0.07, 0.18 + i * 0.03, 14), mat([0xfbbf24, 0xf87171, 0x60a5fa][i], { r: 0.3, op: 0.85 }), [-2.3 + i * 0.18, 0.99 + i * 0.015, -1.95]));
  scene.add(mesh(sph(0.12, 16, 12), mat(0xef4444, { r: 0.3, m: 0.2 }), [-1.55, 1.0, -1.9], [0, 0, 0], [1, 0.9, 1]));
  lights(scene, { sun: [2.5, 6, 5], int: 2.0, hemi: 1.0, sky: 0xffffff, ground: 0x8a8a8a, size: 4.5, target: [0, 0.8, -1] });
}
function moscou(scene) {
  scene.background = skyTex('#1c2b5e', '#f0b8a0', '#6a6fb0');
  scene.fog = new THREE.Fog(0x8f86b0, 14, 38);
  scene.add(mesh(new THREE.PlaneGeometry(120, 120), mat(0xeef3fb, { r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  // pavés enneigés
  const cob = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9ced8'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 24) for (let x = -((y / 24) % 2) * 16; x < w; x += 32) { g.fillStyle = ['#d8dde6', '#cfd5df', '#e3e7ee'][(x + y) % 3 === 0 ? 0 : 1]; g.fillRect(x + 2, y + 2, 28, 20); } }, [10, 10]);
  scene.add(mesh(new THREE.PlaneGeometry(30, 12), mat(0xffffff, { map: cob, r: 0.9 }), [0, 0.005, -2], [-PI / 2, 0, 0]));
  // mur rouge crénelé
  const brick = mat(0xa8322d, { r: 0.85 });
  scene.add(mesh(box(40, 2.6, 0.8), brick, [0, 1.3, -10]));
  for (let x = -20; x < 20; x += 0.9) scene.add(mesh(box(0.45, 0.5, 0.8), brick, [x, 2.85, -10]));
  scene.add(mesh(box(40, 0.08, 0.84), mat(0xffffff), [0, 2.62, -10]));
  // tour à flèche verte
  const tw = group(scene, [-2.3, 0, -10.6]); tw.add(mesh(box(1.6, 6, 1.6), brick, [0, 3, 0])); tw.add(mesh(box(1.2, 1.4, 1.2), brick, [0, 6.7, 0]));
  tw.add(mesh(new THREE.ConeGeometry(0.95, 3, 4), mat(0x2f6b4a, { r: 0.5, flat: true }), [0, 8.9, 0], [0, PI / 4, 0])); tw.add(mesh(sph(0.15, 12, 8), mat(0xffcf40, { m: 0.8, r: 0.3 }), [0, 10.5, 0]));
  tw.add(mesh(cyl(0.55, 0.55, 0.06, 24), mat(0xf8fafc, { em: 0xfff7e0, ei: 0.4 }), [0, 4.8, 0.81], [PI / 2, 0, 0]));
  // bulbes colorés
  const stripes = (a, b, diag = 1) => canvasTex(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 12, 0); g.lineTo(i * 24 + 12 + diag * 60, h); g.lineTo(i * 24 + diag * 60, h); g.fill(); } });
  const prof = (r, h) => [[0.001, 0], [r * 0.85, 0.06 * h], [r, 0.25 * h], [r * 0.9, 0.45 * h], [r * 0.55, 0.7 * h], [r * 0.18, 0.88 * h], [0.04, h]].map(([x, y]) => new THREE.Vector2(x, y));
  const domes = [[0.2, -13, 1.0, 5.2, '#d9342b', '#f3f0e8'], [1.6, -13.6, 0.85, 6.6, '#2f8f5b', '#f6d34a'], [3.0, -13.1, 0.9, 4.8, '#2563eb', '#f3f0e8'], [1.5, -12.2, 0.65, 4.0, '#f59e0b', '#16a34a']];
  for (const [x, z, r, hh, a, b] of domes) {
    const d = group(scene, [x, 0, z]);
    d.add(mesh(cyl(r * 0.72, r * 0.8, hh, 16), mat([0xe7c9a0, 0xd9a273, 0xf1e1c6][Math.round(x) % 3], { r: 0.8 }), [0, hh / 2, 0]));
    d.add(mesh(cyl(r * 0.78, r * 0.78, 0.15, 16), mat(0xf8fafc), [0, hh, 0]));
    d.add(mesh(new THREE.LatheGeometry(prof(r, r * 2.2), 24), mat(0xffffff, { map: stripes(a, b, x > 1 ? 1 : -1), r: 0.45 }), [0, hh + 0.05, 0]));
    d.add(mesh(sph(0.07, 10, 8), mat(0xffcf40, { m: 0.8, r: 0.3 }), [0, hh + r * 2.25, 0]));
  }
  for (const x of [-2.6, 2.4]) { const lp = lamppost(); lp.position.set(x, 0, -3.2); lp.rotation.y = x > 0 ? PI : 0; scene.add(lp); }
  // tas de neige
  for (const [x, z, s] of [[-2.2, -1.6, 0.5], [2.1, -1.4, 0.6], [-3.0, -0.4, 0.4]]) scene.add(mesh(sph(s, 14, 10), mat(0xffffff, { r: 0.95 }), [x, 0, z], [0, 0, 0], [1.4, 0.55, 1]));
  lights(scene, { sun: [-4, 8, 6], int: 1.8, hemi: 1.0, sky: 0xc7c4ff, ground: 0xd7dceb, size: 5, warm: 0xffe3cf });
}
function snow(scene, n = 220, area = [9, 6, 7], center = [0, 0, 0]) {
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 0), mat(0xffffff, { em: 0xffffff, ei: 0.5, flat: true }), n);
  im.castShadow = false; scene.add(im); const d = new THREE.Object3D();
  return (t) => {
    for (let i = 0; i < n; i++) {
      const x = center[0] + (rand(i) - 0.5) * area[0] + Math.sin(t * 0.8 + i) * 0.15;
      const y = ((rand(i + 50) * area[1] - t * (0.5 + rand(i + 9) * 0.4)) % area[1] + area[1]) % area[1];
      const z = center[2] + (rand(i + 99) - 0.5) * area[2];
      d.position.set(x, y, z); d.scale.setScalar(0.7 + rand(i + 3) * 0.9); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  };
}
function stadium(scene) {
  scene.background = skyTex('#060b1f', '#1e2b5a', '#101a3d');
  const grass = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2f8f3a' : '#37a043'; g.fillRect(0, i * 64, w, 64); } }, [6, 6]);
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat(0xffffff, { map: grass, r: 0.9 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const crowd = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#141b33'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = ['#d61f2c', '#1d4ed8', '#f8fafc', '#facc15'][i % 4]; g.fillRect((i * 37) % w, ((i * 53) % h), 4, 5); } }, [4, 1]);
  scene.add(mesh(box(60, 6, 0.5), mat(0xffffff, { map: crowd, em: 0xffffff, ei: 0.25 }), [0, 3, -16], [-0.35, 0, 0]));
  for (const x of [-9, 9]) { const pole = group(scene, [x, 0, -13]); pole.add(mesh(cyl(0.12, 0.15, 12, 10), mat(0x52525b), [0, 6, 0])); const panel = mesh(box(2.2, 1.2, 0.2), mat(0xffffff, { em: 0xffffff, ei: 3 }), [0, 12.4, 0.1], [0.3, -x * 0.03, 0]); panel.castShadow = false; pole.add(panel); }
  lights(scene, { sun: [4, 12, 8], int: 2.6, hemi: 0.75, sky: 0x9fb4ff, ground: 0x2f6b3a, size: 6, warm: 0xffffff });
}
function goal(parent, pos, w = 4.4, h = 2.44) {
  const g = group(parent, pos); const gm = mat(0xffffff, { r: 0.3 });
  for (const x of [-w / 2, w / 2]) g.add(mesh(cyl(0.06, 0.06, h, 10), gm, [x, h / 2, 0]));
  g.add(mesh(cyl(0.06, 0.06, w + 0.12, 10), gm, [0, h, 0], [0, 0, PI / 2]));
  const net = canvasTex(256, 256, (c, ww, hh) => { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; for (let i = 0; i <= ww; i += 21) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, hh); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(ww, i); c.stroke(); } }, [4, 2]);
  const nm = mat(0xffffff, { map: net, op: 0.9, side: THREE.DoubleSide, r: 1 }); nm.alphaTest = 0.3; nm.map.format = THREE.RGBAFormat;
  g.add(mesh(new THREE.PlaneGeometry(w, h), nm, [0, h / 2, -1.0]));
  for (const x of [-w / 2, w / 2]) g.add(mesh(new THREE.PlaneGeometry(1.0, h), nm, [x, h / 2, -0.5], [0, PI / 2, 0]));
  g.add(mesh(new THREE.PlaneGeometry(w, 1.0), nm, [0, h, -0.5], [PI / 2, 0, 0]));
  g.add(mesh(box(w + 4, 0.012, 0.08), mat(0xffffff, { r: 0.6 }), [0, 0.006, 0]));
  return g;
}
function pmStage(scene) {
  scene.background = new THREE.Color(0x070b1c);
  scene.add(mesh(new THREE.PlaneGeometry(30, 30), mat(0x1b2a5a, { r: 0.9 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const bd = canvasTex(1024, 910, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#13265e'); gr.addColorStop(1, '#0b163d'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.font = '800 30px Mont'; g.fillStyle = 'rgba(255,255,255,.35)'; g.textAlign = 'center'; for (let y = 330; y < h; y += 80) for (let x = 40; x < w; x += 170) g.fillText('★', x + ((y / 80) % 2) * 85, y);
    g.fillStyle = '#ffffff'; g.font = '900 104px Mont'; g.fillText('PREMIER', w / 2, 140); g.fillText('MINISTRE', w / 2, 250);
    g.fillStyle = '#002395'; g.fillRect(w / 2 - 150, 280, 100, 14); g.fillStyle = '#fff'; g.fillRect(w / 2 - 50, 280, 100, 14); g.fillStyle = '#ed2939'; g.fillRect(w / 2 + 50, 280, 100, 14);
  });
  scene.add(mesh(new THREE.PlaneGeometry(4.5, 4), mat(0xffffff, { map: bd, r: 0.8, em: 0xffffff, ei: 0.08 }), [0, 2.0, -2.0]));
  scene.add(mesh(new THREE.PlaneGeometry(14, 5), mat(0x0b163d, { r: 0.9 }), [0, 2.4, -2.05]));
  const waves = [flag(scene, [-1.55, 0, -1.6], tricolorTex(), 0.75, 0.5, 2.5), flag(scene, [1.25, 0, -1.6], tricolorTex(), 0.75, 0.5, 2.5)];
  // pupitre
  const lec = group(scene, [0, 0, -0.15]); const navy = mat(0x172554, { r: 0.5 });
  lec.add(mesh(box(0.78, 1.1, 0.42), navy, [0, 0.55, 0]));
  lec.add(mesh(box(0.86, 0.06, 0.5), mat(0x0f172a, { r: 0.4 }), [0, 1.13, 0], [0.18, 0, 0]));
  const plate = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#002395'; g.fillRect(0, 0, w / 3, 18); g.fillStyle = '#ed2939'; g.fillRect((2 * w) / 3, 0, w / 3, 18); g.fillStyle = '#0f172a'; g.font = '900 30px Mont'; g.textAlign = 'center'; g.fillText('PREMIER', w / 2, 66); g.fillText('MINISTRE', w / 2, 104); });
  lec.add(mesh(new THREE.PlaneGeometry(0.6, 0.3), mat(0xffffff, { map: plate, r: 0.5 }), [0, 0.78, 0.212]));
  lec.add(mesh(cyl(0.008, 0.008, 0.3, 6), mat(0x111111), [0.12, 1.28, 0.05], [0.5, 0, 0])); lec.add(mesh(sph(0.03, 10, 8), mat(0x222222), [0.12, 1.41, 0.12]));
  const spot = new THREE.SpotLight(0xffffff, 55, 14, 0.5, 0.5, 1.2); spot.position.set(0.5, 6.5, 3); spot.target.position.set(0, 1.4, -0.5); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x1b2a5a, 0.9));
  const key = new THREE.DirectionalLight(0xfff0dc, 1.3); key.position.set(-2, 4, 6); scene.add(key);
  return { waves };
}
function confetti(scene, n = 220, spread = [5, 3], cz = -0.6, t0 = 0.4) {
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 }), n);
  const cc = [0x002395, 0xffffff, 0xed2939, 0xffd34d]; for (let i = 0; i < n; i++) conf.setColorAt(i, new THREE.Color(cc[i % 4]));
  conf.castShadow = false; scene.add(conf); const d = new THREE.Object3D();
  return (t) => {
    for (let i = 0; i < n; i++) {
      const born = t0 + rand(i) * 1.2; const a = t - born; const y = 5 - a * (1.1 + rand(i + 5) * 0.6);
      d.position.set((rand(i + 10) - 0.5) * spread[0] + Math.sin(t * 2 + i) * 0.2, a > 0 ? Math.max(0.02, y) : 50, cz + (rand(i + 20) - 0.5) * spread[1]);
      d.rotation.set(t * (2 + rand(i) * 4), t * 3 + i, i); d.updateMatrix(); conf.setMatrixAt(i, d.matrix);
    }
    conf.instanceMatrix.needsUpdate = true;
  };
}

// ================= scènes =================
const SCENES = [];
// position de l'escabeau du salon (vue large)
const LAD = [1.35, 0, -1.2];

// A — le chat fait l'équilibre chinois sur un escabeau
SCENES.push({ from: 0, to: T(12), build() {
  const scene = new THREE.Scene(); salon(scene);
  const cam = newCam(42);
  const S = tippyLadder(scene, [0.25, 0, -0.9], 1.2, 1);
  const C = cat(); C.root.position.set(0, S.top, 0); S.L.add(C.root);
  const tRev = T(8) - 0.15;
  return { scene, cam, update(t, dur) {
    const tilt = 0.17 + 0.06 * Math.sin(t * 2.3) + 0.025 * Math.sin(t * 5.3);
    S.pivot.rotation.z = tilt;
    C.root.rotation.z = -tilt * 1.15 + 0.06 * Math.sin(t * 2.3 + 1.2);
    C.root.rotation.y = 0.15 * Math.sin(t * 0.9);
    C.armL.rotation.set(0, 0, PI / 2 - 0.15 + 0.3 * Math.sin(t * 3.1 + 0.5));
    C.armR.rotation.set(0, 0, -PI / 2 + 0.15 + 0.3 * Math.sin(t * 3.1 + 2.0));
    C.legR.rotation.set(-0.3, 0, -0.75 + 0.1 * Math.sin(t * 2.3));
    C.legL.rotation.set(0, 0, 0.05);
    C.head.rotation.set(0.05, 0, 0.12 * Math.sin(t * 2.3 + 1));
    catLife(C, t); C.mouth.scale.set(0.8, 0.25, 0.5);
    for (const e of C.eyes) e.userData.pupil.position.x = 0.006 * Math.sin(t * 2.3);
    const r = smooth(tRev - 0.6, tRev + 0.5, t);
    const tp = wp(C.body).add(V(0, 0.55, 0));
    const close = [tp.x + 0.25, tp.y + 0.15, 1.35], far = [0.55, 1.45, 3.9];
    const lc = [tp.x, tp.y - 0.25, -0.9], lf = [0.2, 1.05, -0.9];
    aim(cam, close.map((v, i) => lerp(v, far[i], ease(r))), lc.map((v, i) => lerp(v, lf[i], ease(r))));
  } };
} });

// B1 — tout le monde appelle avec une baguette
SCENES.push({ from: T(12), to: T(18), build() {
  const scene = new THREE.Scene(); salon(scene);
  const cam = newCam(44);
  const S = tippyLadder(scene, LAD, 1.2, 1);
  const C = cat(); C.root.position.set(0, S.top, 0); S.L.add(C.root);
  const crew = [
    { x: -0.72, z: -0.05, ry: 0.22, o: { shirt: 0x7c3aed, pants: 0x1f2937, hair: 'curly', hairC: 0x1c1410, skin: 0x8d5a3b, collar: 0x7c3aed }, off: 1.1 },
    { x: 0.0, z: 0.25, ry: 0.0, o: HERO, off: 0 },
    { x: 0.72, z: -0.05, ry: -0.22, o: { shirt: 0x0ea5e9, pants: 0x3f3f46, skin: 0xe8b48c, hair: 'bun', hairC: 0xb45309, collar: 0x0ea5e9, skirt: 0x334155 }, off: 2.3 },
  ].map((c) => {
    const P = person(c.o); P.root.position.set(c.x, 0, c.z); P.root.rotation.y = c.ry; scene.add(P.root);
    const B = baguette(0.42); P.head.add(B); B.position.set(-0.175, -0.07, 0.05); B.rotation.set(0.0, 0.15, PI / 2 - 0.25);
    return { ...c, P, B };
  });
  return { scene, cam, update(t, dur) {
    const tilt = 0.17 + 0.06 * Math.sin((t + 3.8) * 2.3);
    S.pivot.rotation.z = tilt; C.root.rotation.z = -tilt * 1.15;
    C.armL.rotation.set(0, 0, PI / 2 - 0.15 + 0.3 * Math.sin(t * 3.1)); C.armR.rotation.set(0, 0, -PI / 2 + 0.15 + 0.3 * Math.sin(t * 3.1 + 1.5));
    C.legR.rotation.set(-0.3, 0, -0.75); catLife(C, t);
    for (const c of crew) {
      const P = c.P, lt = t + c.off;
      idle(P, lt); blink(P, lt, 2.6, c.off);
      P.head.rotation.set(0.04, Math.sin(lt * 0.9) * 0.08, -0.1);
      P.root.updateMatrixWorld(true);
      ik(P, 'R', c.B.localToWorld(V(-0.11, 0, 0.0)), [-0.5, -1, 0.3], 'B1');
      ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'B1');
      faceSet(P, { brow: 0.004, browTilt: 0.12, mouthW: 0.9, mouthH: 0.7 + talk(lt, c.off * 3) * 1.6 });
      look(P, 0, 0);
    }
    const u = t / dur;
    aim(cam, [lerp(-0.05, 0.15, ease(u)), lerp(1.55, 1.5, u), lerp(4.8, 4.2, ease(u))], [0.12, 1.3, -0.4]);
  } };
} });

// B2 — Emmanuel Macron décroche… la baguette
SCENES.push({ from: T(18), to: T(23), build() {
  const scene = new THREE.Scene(); const el = elysee(scene);
  const cam = newCam(40);
  const P = makeMacron(); P.root.position.set(0, 0, -1.15); scene.add(P.root);
  const B = baguette(0.42); P.head.add(B); B.position.set(-0.175, -0.07, 0.05); B.rotation.set(0.0, 0.15, PI / 2 - 0.25);
  const tUp = 0.35;
  return { scene, cam, update(t, dur) {
    el.waves.forEach((w) => w(t));
    idle(P, t); blink(P, t, 2.4, 0.7);
    P.root.updateMatrixWorld(true);
    ik(P, 'R', B.localToWorld(V(-0.11, 0, 0)), [-0.5, -1, 0.3], 'B2');
    // main gauche posée sur le bureau
    ik(P, 'L', local(P, 0.3, 1.18 + Math.sin(t * 3) * 0.03, 0.3), [0.7, -0.6, -0.2], 'B2');
    const s = smooth(0, tUp, t);
    P.head.rotation.set(0.03, -0.08 + Math.sin(t * 1.3) * 0.05, -0.1);
    faceSet(P, { brow: lerp(0.0, 0.012, s), browTilt: 0.06, mouthW: 0.95, mouthH: 0.6 + talk(t, 4) * 1.5 });
    look(P, 0, 0);
    const u = t / dur;
    aim(cam, [lerp(0.35, 0.1, ease(u)), lerp(1.55, 1.6, u), lerp(2.9, 2.3, ease(u))], [0, 1.28, -1.1]);
  } };
} });

// C — « C'est une erreur. » : la baguette se casse
SCENES.push({ from: T(23), to: T(26), build() {
  const scene = new THREE.Scene(); salon(scene);
  const cam = newCam(40);
  const P = person(HERO); P.root.position.set(0, 0, 0.25); scene.add(P.root);
  // deux demi-baguettes alignées : le haut tombe, le bas reste dans la main
  const holder = group(P.head, [-0.175, -0.07, 0.05], [0.0, 0.15, PI / 2 - 0.25]);
  const lo = baguette(0.2); lo.position.set(-0.105, 0, 0); holder.add(lo);
  const hi = baguette(0.2); scene.add(hi);
  const crumbs = puffs(14, mat(0xe0b073, { r: 0.9 }), 3); scene.add(crumbs);
  const tSnap = 0.28;
  return { scene, cam, update(t, dur) {
    idle(P, t);
    P.root.updateMatrixWorld(true);
    ik(P, 'R', holder.localToWorld(V(-0.11, 0, 0)), [-0.5, -1, 0.3], 'C');
    ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'C');
    const attach = holder.localToWorld(V(0.105, 0, 0));
    const q = holder.getWorldQuaternion(new THREE.Quaternion());
    const a = Math.max(0, t - tSnap);
    hi.position.copy(attach).add(V(0.0 - a * 0.25, -4.9 * a * a, a * 0.35));
    hi.quaternion.copy(q); hi.rotateZ(-a * 7);
    crumbs.userData.items.forEach(({ x: p, r }) => {
      const k = a > 0 ? 1 : 0; const sp = a * (0.6 + r[1] * 0.8);
      p.visible = a > 0 && a < 0.8;
      p.position.set(attach.x + (r[0] - 0.5) * sp, attach.y + sp * 0.6 * (r[2] - 0.2) - 4 * a * a * k, attach.z + (r[3] - 0.3) * sp);
      p.scale.setScalar(0.008 + r[2] * 0.01);
    });
    const turn = smooth(0.35, 0.75, t);
    P.head.rotation.set(0.02, 0, -0.1 * (1 - turn));
    look(P, 0, 0);
    faceSet(P, { brow: lerp(0.0, 0.02, turn), mouthW: lerp(0.9, 0.6, turn), mouthH: lerp(1.0, 0.45, turn) });
    for (const e of P.eyes) e.scale.setScalar(lerp(1, 1.15, turn));
    aim(cam, [lerp(-0.62, -0.55, t / dur), 1.72, lerp(2.15, 1.95, t / dur)], [-0.1, 1.5, 0.25]);
  } };
} });

// D — crie « tchiki brrr » dans le micro-ondes
const MW = [-0.75, 1.32, -1.95];
SCENES.push({ from: T(26), to: T(35), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const cam = newCam(42);
  const M = microwave(); M.g.position.set(...MW); scene.add(M.g);
  const P = person(HERO); P.root.position.set(MW[0], 0, -1.08); P.root.rotation.y = PI; scene.add(P.root);
  const rings = [0, 1, 2, 3].map(() => { const r = mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 40), mat(0xffffff, { em: 0xfff3a0, ei: 1.5, op: 0, unique: true })); r.castShadow = false; scene.add(r); return r; });
  const tCry = T(29) - T(26), tBr = T(31) - T(26), tEnd = T(32) - T(26) + 0.5;
  return { scene, cam, update(t, dur) {
    const open = smooth(0, 0.3, t); M.door.rotation.y = -1.9 * open;
    const lean = smooth(tCry - 0.6, tCry - 0.1, t);
    P.body.rotation.x = 0.17 * lean;
    idle(P, t); blink(P, t, 2.8, 0.2);
    // le micro-ondes vibre pendant le « brrr »
    const br = smooth(tBr - 0.05, tBr + 0.05, t) * (1 - smooth(tEnd - 0.2, tEnd, t));
    M.g.position.set(MW[0] + Math.sin(t * 95) * 0.012 * br, MW[1] + Math.abs(Math.sin(t * 70)) * 0.012 * br, MW[2]);
    M.g.rotation.z = Math.sin(t * 83) * 0.03 * br;
    M.inner.material.emissiveIntensity = 0.15 + 1.4 * br; M.display.material.emissiveIntensity = 0.3 + 2 * br;
    P.root.updateMatrixWorld(true); M.g.updateMatrixWorld(true);
    const grip = smooth(tCry - 0.6, tCry - 0.1, t);
    ik(P, 'L', local(P, 0.24, 0.98, 0.12).lerp(M.g.localToWorld(V(-0.29, 0.13, 0.08)), grip), [0.6, -0.6, 0.3], 'D');
    ik(P, 'R', local(P, -0.24, 0.98, 0.12).lerp(M.g.localToWorld(V(0.29, 0.13, 0.08)), grip), [-0.6, -0.6, 0.3], 'D');
    P.head.rotation.set(0.3 * lean, 0, 0);
    const shout = smooth(tCry - 0.1, tCry + 0.05, t);
    faceSet(P, { brow: 0.015 * shout, browTilt: -0.15 * shout, mouthW: lerp(1.0, 1.2, shout), mouthH: lerp(0.8, 3.0 + Math.sin(t * 30) * 0.4, shout) });
    look(P, 0, -0.4);
    rings.forEach((r, i) => {
      const a = ((t - tBr) * 1.6 + i * 0.25) % 1; const on = t > tBr && t < tEnd;
      r.position.set(MW[0] + 0.15 + a * 0.75, MW[1] + 0.17, MW[2] + 0.02); r.rotation.set(0, PI / 2, 0); r.scale.setScalar(0.7 + a * 0.6);
      r.material.opacity = on ? (1 - a) * 0.8 * br : 0;
    });
    const u = t / dur;
    aim(cam, [lerp(2.1, 1.8, ease(u)), lerp(1.62, 1.6, u), lerp(-1.2, -1.32, ease(u))], [-0.72, 1.38, -1.64]);
  } };
} });

// E — Jul sort du frigo
const FR = [0.85, 0, -1.55];
SCENES.push({ from: T(35), to: T(42), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const cam = newCam(44);
  const F = bigFridge(); F.g.position.set(...FR); scene.add(F.g);
  const M = microwave(); M.g.position.set(...MW); scene.add(M.g);
  const J = makeJul(); scene.add(J.root);
  const P = person(HERO); P.root.position.set(-0.75, 0, -0.55); P.root.rotation.y = PI / 2 - 0.45; scene.add(P.root);
  const fog = puffs(16, mat(0xffffff, { op: 0.45, r: 1, em: 0xdff4ff, ei: 0.4 }), 11); scene.add(fog);
  const tOpen = T(37) - T(35) - 0.15, tOut = T(39) - T(35) - 0.05, tStop = tOut + 0.95;
  return { scene, cam, update(t, dur) {
    // le frigo tremble puis la porte s'ouvre en grand
    const rumble = 1 - smooth(tOpen - 0.05, tOpen + 0.05, t);
    F.g.position.set(FR[0] + Math.sin(t * 60) * 0.008 * rumble, 0, FR[2]);
    const op = backOut(clamp((t - tOpen) / 0.35));
    F.door.rotation.y = 1.85 * op;
    F.light.intensity = 6 * clamp(op); F.inner.emissiveIntensity = 0.9 * clamp(op);
    // Jul : immobile dedans, puis il sort (d'abord vers l'avant, puis de côté)
    const w = smooth(tOut, tStop, t);
    const zz = lerp(-0.05, 1.1, w), xx = lerp(0, -0.4, smooth(0.45, 1, w));
    J.root.position.set(FR[0] + xx, zz > 0.3 ? 0 : 0.08, FR[2] + zz);
    J.root.rotation.y = -0.25 * smooth(0.4, 1, w);
    if (w > 0 && w < 1) walk(J, (t - tOut) * 10, 0.4); else { J.hipL.rotation.x = 0; J.hipR.rotation.x = 0; J.body.position.y = 0; }
    idle(J, t); armsDown(J, 'E');
    J.head.rotation.set(0.05, 0, 0); faceSet(J, { brow: -0.003, mouthW: 1.1, mouthH: 0.55 });
    for (const e of J.eyes) e.scale.y = 1;
    // le héros, bouche bée
    idle(P, t); blink(P, t, 2.9, 0.3); armsDown(P, 'E');
    const wow = smooth(tOpen, tOpen + 0.3, t);
    faceSet(P, { brow: 0.02 * wow, mouthW: lerp(1, 0.8, wow), mouthH: lerp(0.8, 3.2, wow) });
    for (const e of P.eyes) e.scale.setScalar(lerp(1, 1.2, wow));
    P.head.rotation.set(0.05, 0.25 * wow, 0); look(P, 0.6, 0);
    fog.userData.items.forEach(({ x: p, r }) => {
      const per = 1.4, age = ((t + r[0] * per) % per) / per;
      p.visible = t > tOpen + 0.05;
      p.position.set(FR[0] + (r[1] - 0.5) * 0.8, 0.12 + r[3] * 0.25 + age * 0.15, FR[2] + 0.4 + age * 0.7 * (0.5 + r[2]));
      p.scale.setScalar((0.06 + age * 0.14) * clamp(op));
    });
    const u = t / dur;
    aim(cam, [lerp(-0.1, 0.0, ease(u)), lerp(1.5, 1.45, u), lerp(3.6, 3.2, ease(u))], [0.25, 1.2, -1.0]);
  } };
} });

// E2 — « S'il te fait le signe »
SCENES.push({ from: T(42), to: T(47), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const cam = newCam(38);
  const F = bigFridge(); F.g.position.set(...FR); F.door.rotation.y = 1.85; F.light.intensity = 6; F.inner.emissiveIntensity = 0.9; scene.add(F.g);
  const J = makeJul(); J.root.position.set(FR[0] - 0.4, 0, FR[2] + 1.1); J.root.rotation.y = -0.25; scene.add(J.root);
  const fog = puffs(14, mat(0xffffff, { op: 0.4, r: 1, em: 0xdff4ff, ei: 0.4 }), 21); scene.add(fog);
  const tSign = T(46) - T(42) - 0.25;
  return { scene, cam, update(t, dur) {
    idle(J, t);
    const s = smooth(tSign - 0.18, tSign + 0.05, t);
    // bras croisés → le signe (main droite à la tempe, main gauche pointée vers la caméra)
    const crossR = local(J, 0.12, 1.25, 0.24), crossL = local(J, -0.12, 1.3, 0.25);
    const signR = local(J, -0.17, 1.78, 0.2), signL = local(J, 0.24, 1.42, 0.52);
    ik(J, 'R', crossR.lerp(signR, s), [-0.7, -0.5, -0.2], 'E2');
    ik(J, 'L', crossL.lerp(signL, s), [0.8, -0.5, -0.1], 'E2');
    const nod = Math.sin(t * 2 * PI * 2.07);
    J.head.rotation.set(0.06 + nod * 0.06 * (1 - s) - 0.08 * s, -0.12 * s, 0.1 * s);
    faceSet(J, { brow: -0.004, mouthW: lerp(1.1, 1.3, s), mouthH: lerp(0.55, 0.9, s) });
    fog.userData.items.forEach(({ x: p, r }) => { const per = 1.4, age = ((t + 3 + r[0] * per) % per) / per; p.position.set(FR[0] + (r[1] - 0.5) * 0.8, 0.12 + r[3] * 0.25 + age * 0.15, FR[2] + 0.4 + age * 0.7 * (0.5 + r[2])); p.scale.setScalar(0.06 + age * 0.14); });
    const u = t / dur;
    aim(cam, [lerp(0.1, 0.25, ease(u)), 1.6, lerp(2.0, 1.75, ease(u))], [0.42, 1.38, -0.45]);
  } };
} });

// F — Poutine t'envoie un +4 par pigeon voyageur
SCENES.push({ from: T(47), to: T(55), build() {
  const scene = new THREE.Scene(); moscou(scene);
  const flakes = snow(scene, 240, [9, 6, 7], [0, 0, -1]);
  const cam = newCam(42);
  const P = makePoutine(); P.root.position.set(-0.35, 0, -0.45); P.root.rotation.y = 0.45; scene.add(P.root);
  P.body.add(mesh(cap(0.2, 0.62, 16), mat(0x1f2328, { r: 0.8 }), [0, 1.12, -0.02], [0, 0, 0], [1.2, 1, 0.82])); // manteau
  const G = pigeon(0.62); G.root.position.set(0.5, 0, -0.55); G.root.rotation.y = -1.15; scene.add(G.root);
  const card = plus4(); scene.add(card);
  const tToss = T(49) - T(47) - 0.15, tLand = tToss + 0.32, tFly = T(53) - T(47) - 0.1;
  return { scene, cam, update(t, dur) {
    flakes(t + 30);
    idle(P, t); blink(P, t, 2.7, 0.4);
    // pigeon : attrape, puis s'envole vers la caméra
    const fly = clamp((t - tFly) / (dur - tFly));
    const fl = easeIn(fly) * 0.6 + fly * 0.4;
    G.root.position.set(lerp(0.5, 1.7, fl), lerp(0, 2.6, fl) + Math.sin(t * 18) * 0.03 * (fly > 0 ? 1 : 0), lerp(-0.55, 1.6, fl));
    G.root.rotation.set(-0.25 * (fly > 0 ? 1 : 0), lerp(-1.15, 0.6, smooth(tFly, tFly + 0.3, t)), 0);
    const flap = fly > 0 ? 0.5 + 0.5 * Math.sin(t * 34) : 0;
    G.wingL.rotation.set(0, 0, 0.15 + flap * 1.3); G.wingR.rotation.set(0, 0, -0.15 - flap * 1.3);
    G.neck.rotation.x = t < tLand ? -0.25 * smooth(tToss - 0.2, tToss, t) : 0;
    P.root.updateMatrixWorld(true); G.root.updateMatrixWorld(true);
    const hold = local(P, -0.02, 1.2, 0.42);
    // bec du pigeon (monde) : la carte pend sous le bec
    const beak = G.head.localToWorld(V(0, -0.05, 0.27));
    const hang = beak.clone().add(V(0, -card.userData.h / 2 + 0.02, 0));
    let cp;
    if (t < tToss) { cp = hold; card.rotation.set(0, P.root.rotation.y, 0); }
    else if (t < tLand) { const u = (t - tToss) / (tLand - tToss); cp = hold.clone().lerp(hang, easeOut(u)); cp.y += Math.sin(u * PI) * 0.25; card.rotation.set(0, P.root.rotation.y + u * PI * 2, 0); }
    else { cp = hang; card.rotation.set(0, lerp(0.3, 0.0, smooth(tFly, tFly + 0.4, t)), Math.sin(t * 9) * 0.06 * smooth(tFly, tFly + 0.3, t)); }
    card.position.copy(cp);
    // Poutine : tient la carte (main droite au bord), lance, puis bras le long du corps
    const relax = smooth(tToss, tToss + 0.35, t);
    const holdHand = hold.clone().add(V(-card.userData.w / 2 - 0.02, 0, 0).applyAxisAngle(V(0, 1, 0), P.root.rotation.y));
    ik(P, 'R', t < tToss ? holdHand : holdHand.lerp(local(P, -0.24, 0.98, 0.12), relax), [-0.6, -0.6, -0.4], 'F');
    ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'F');
    P.head.rotation.set(0.02, 0.3 * smooth(tToss - 0.2, tToss + 0.2, t), 0); look(P, 0.6 * smooth(tToss - 0.2, tToss + 0.2, t), 0);
    faceSet(P, { brow: -0.004, mouthW: 1.0, mouthH: 0.45 });
    for (const e of G.eyes) e.scale.y = ((t + 0.4) % 2.3) > 2.18 ? 0.12 : 1;
    const u = t / dur;
    aim(cam, [lerp(0.25, 0.45, ease(u)), lerp(1.35, 1.5, u), lerp(3.5, 3.9, ease(u))], [lerp(0.05, 0.35, ease(u)), lerp(1.0, 1.3, ease(u)), -0.5]);
  } };
} });

// G — pose-le sur la tête du président du PSG (perché sur un petit escabeau)
SCENES.push({ from: T(55), to: T(63), build() {
  const scene = new THREE.Scene(); stadium(scene);
  const cam = newCam(42);
  const L = ladder(0.7); L.position.set(-0.22, 0, -0.42); scene.add(L);
  const P = person(HERO); P.root.position.set(-0.22, L.userData.top, -0.42); P.root.rotation.y = PI / 2 - 0.25; scene.add(P.root);
  const D = makePresident(); D.root.position.set(0.42, 0, -0.5); D.root.rotation.y = -0.15; scene.add(D.root);
  const card = plus4(); scene.add(card);
  const tPlace = T(58) - T(55), tRel = T(60) - T(55) - 0.05, tYay = T(62) - T(55) - 0.1;
  return { scene, cam, update(t, dur) {
    idle(P, t); blink(P, t, 2.5, 0.8); idle(D, t + 1); blink(D, t, 2.3, 0.2);
    D.root.updateMatrixWorld(true); P.root.updateMatrixWorld(true);
    const top = D.head.localToWorld(V(0, 0.16, 0));
    const onHead = top.clone().add(V(0, card.userData.h / 2, 0));
    const start = local(P, -0.08, 1.2, 0.42);
    const go = smooth(tPlace - 0.55, tRel - 0.08, t);
    let cp = start.clone().lerp(onHead, go); cp.y += Math.sin(go * PI) * 0.12;
    if (t >= tRel) { cp = onHead.clone(); cp.y += Math.max(0, Math.sin(clamp((t - tRel) / 0.25) * PI)) * 0.03; }
    card.position.copy(cp); card.rotation.set(0, lerp(P.root.rotation.y, -0.15, go), 0);
    P.body.rotation.x = 0.1 * go * (1 - smooth(tRel + 0.1, tRel + 0.5, t));
    const back = smooth(tRel + 0.05, tRel + 0.45, t);
    const hand = card.localToWorld(V(-card.userData.w / 2 - 0.025, 0, 0));
    if (t < tRel) ik(P, 'R', hand, [-0.6, -0.6, -0.3], 'G'); else ik(P, 'R', hand.lerp(local(P, -0.24, 0.98, 0.12), back), [-0.6, -0.6, -0.3], 'G');
    // bras gauche tendu : il garde l'équilibre
    P.shL.rotation.set(0, 0, 1.25 + 0.15 * Math.sin(t * 3.3)); P.elL.rotation.set(-0.2, 0, 0);
    P.head.rotation.set(0.25 * go, 0, 0); look(P, 0, -0.5);
    faceSet(P, { brow: 0.008, mouthW: 1.0, mouthH: 0.7 });
    // le président : yeux vers le haut, puis bras levés à « PSG »
    const yay = smooth(tYay - 0.15, tYay + 0.15, t);
    if (yay > 0) { ik(D, 'L', local(D, 0.38, 1.95, 0.12).lerp(local(D, 0.24, 0.98, 0.12), 1 - yay), [0.8, 0.2, -0.3], 'G'); ik(D, 'R', local(D, -0.38, 1.95, 0.12).lerp(local(D, -0.24, 0.98, 0.12), 1 - yay), [-0.8, 0.2, -0.3], 'G'); }
    else armsDown(D, 'G');
    look(D, 0, lerp(0, 0.9, smooth(tRel - 0.2, tRel + 0.1, t) * (1 - yay * 0.7)));
    faceSet(D, { brow: 0.012 * smooth(tRel - 0.2, tRel, t), mouthW: lerp(1.0, 1.5, yay), mouthH: lerp(0.6, 2.2, yay) });
    D.head.rotation.set(-0.05, 0, 0); D.body.position.y = yay * Math.max(0, Math.sin((t - tYay) * 12)) * 0.05;
    const u = t / dur;
    aim(cam, [lerp(0.25, 0.1, ease(u)), lerp(1.75, 1.8, u), lerp(4.5, 4.1, ease(u))], [0.08, 1.5, -0.45]);
  } };
} });

// H — il recrute ton chat comme gardien
SCENES.push({ from: T(63), to: T(70), build() {
  const scene = new THREE.Scene(); stadium(scene);
  const cam = newCam(42);
  goal(scene, [0, 0, -2.6]);
  const S = tippyLadder(scene, [0, 0, -2.25], 1.2, -1);
  const C = cat({ gloves: true }); C.root.position.set(0, S.top, 0); S.L.add(C.root);
  const ballT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let i = 0; i < 12; i++) { const x = (i % 6) * 44 + (Math.floor(i / 6) % 2) * 22 + 10, y = Math.floor(i / 6) * 64 + 30; g.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); } g.fill(); } });
  const ball = mesh(sph(0.11, 24, 16), mat(0xffffff, { map: ballT, r: 0.4 })); scene.add(ball);
  const tKick = 0.2, tCatch = T(69) - T(63) - 0.05;
  const kick = V(0.35, 0.11, 2.2);
  return { scene, cam, update(t, dur) {
    // le chat plonge : l'escabeau bascule sur ses deux pieds droits
    const dive = smooth(tCatch - 0.45, tCatch, t);
    S.pivot.rotation.z = -(0.05 + 0.04 * Math.sin(t * 2.4)) * (1 - dive) - 0.3 * dive;
    C.root.rotation.z = 0.08 * (1 - dive) + 0.15 * dive;
    C.root.rotation.y = 0;
    const ready = 1 - dive;
    C.armL.rotation.set(-0.3 * ready - 0.2 * dive, 0, lerp(0.9 + 0.15 * Math.sin(t * 6), 2.75, dive));
    C.armR.rotation.set(-0.3 * ready - 0.2 * dive, 0, lerp(-0.9 - 0.15 * Math.sin(t * 6 + 1), 2.0, dive));
    C.legL.rotation.set(0, 0, 0.15 * dive); C.legR.rotation.set(0, 0, -0.1);
    C.head.rotation.set(0.05, 0, -0.2 * dive); catLife(C, t, 1); C.mouth.scale.set(1, lerp(0.3, 0.9, dive), 0.5);
    for (const e of C.eyes) e.userData.pupil.position.x = 0.008 * dive;
    // ballon : tir vers la lucarne, capté entre les gants
    C.root.updateMatrixWorld(true);
    const grab = catPawMid(C).add(V(0, 0.0, 0.17));
    if (t < tKick) ball.position.copy(kick);
    else if (t < tCatch) { const u = (t - tKick) / (tCatch - tKick); ball.position.copy(kick.clone().lerp(grab, u)); ball.position.y += Math.sin(u * PI) * 0.8; ball.rotation.set(t * 14, t * 5, 0); }
    else { ball.position.copy(grab); }
    const u = t / dur;
    aim(cam, [lerp(0.45, 0.25, ease(u)), lerp(1.35, 1.55, u), lerp(3.6, 1.9, ease(u))], [lerp(-0.1, 0.2, u), lerp(1.45, 1.7, u), -2.3]);
  } };
} });

// I — ton chat devient Premier ministre
SCENES.push({ from: T(70), to: END, build() {
  const scene = new THREE.Scene(); const st = pmStage(scene);
  const cam = newCam(42);
  const L = ladder(1.2); L.position.set(0, 0, -0.85); scene.add(L);
  const C = cat({ sash: true }); C.root.position.set(0, L.userData.top, -0.85); scene.add(C.root);
  const M = makeMacron(); M.root.position.set(0.95, 0, -0.55); M.root.rotation.y = -0.35; scene.add(M.root);
  const conf = confetti(scene, 240, [5, 3], -0.6, T(75) - T(70) - 0.1);
  const flash = mesh(sph(0.25, 12, 8), mat(0xffffff, { em: 0xffffff, ei: 4, op: 1, unique: true })); flash.castShadow = false; scene.add(flash);
  const tPM = T(75) - T(70);
  return { scene, cam, update(t, dur) {
    st.waves.forEach((w) => w(t));
    const pm = smooth(tPM - 0.15, tPM + 0.2, t);
    C.armL.rotation.set(0, 0, lerp(0.35 + 0.25 * Math.sin(t * 5), 2.7 + 0.1 * Math.sin(t * 8), pm));
    C.armR.rotation.set(0, 0, lerp(-0.35, -2.7 - 0.1 * Math.sin(t * 8 + 1), pm));
    C.body.position.y = pm * Math.max(0, Math.sin((t - tPM) * 9)) * 0.04;
    C.head.rotation.set(0.02, 0, 0.08 * Math.sin(t * 2)); catLife(C, t, 2);
    C.mouth.scale.set(lerp(0.9, 1.3, pm), lerp(0.35, 1.0, pm), 0.5);
    for (const e of C.eyes) e.scale.y = pm > 0.5 ? 0.35 : e.scale.y; // yeux plissés de bonheur
    // Macron applaudit
    idle(M, t); blink(M, t, 2.4, 0.3); M.root.updateMatrixWorld(true);
    const clap = 0.06 + 0.06 * Math.abs(Math.sin(t * 8.5));
    ik(M, 'L', local(M, clap, 1.28, 0.33), [0.8, -0.5, -0.2], 'I'); ik(M, 'R', local(M, -clap, 1.28, 0.33), [-0.8, -0.5, -0.2], 'I');
    M.head.rotation.set(0.0, -0.45, 0); look(M, -0.5, 0.2); faceSet(M, { brow: 0.008, mouthW: 1.3, mouthH: 1.2 });
    conf(t);
    const fl = [tPM, tPM + 0.45, tPM + 0.9, tPM + 1.6].map((f) => Math.max(0, 1 - Math.abs(t - f) / 0.06)).reduce((a, b) => Math.max(a, b), 0);
    flash.visible = fl > 0; flash.position.set(Math.sin(t * 13) * 1.3, 1.7, 1.6); flash.material.opacity = fl;
    const u = t / dur;
    aim(cam, [lerp(0.15, 0.1, u), lerp(1.9, 1.85, u), lerp(5.2, 3.9, ease(u))], [0.1, lerp(1.6, 1.75, ease(u)), -0.6]);
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['chat', "l'équilibre", 'chinois', 'escabeau', 'emmanuel', 'macron', 'baguette', 'erreur', 'tchiki', 'brrr', 'micro-ondes', 'jul', 'frigo', 'signe', 'poutine', 'plus', 'quatre', 'pigeon', 'voyageur', 'président', 'psg', 'gardien', 'premier', 'ministre']);
function caption(t) {
  let idx = -1;
  for (let i = 0; i < WORDS.length; i++) if (WORDS[i].start <= t + 0.02) idx = i;
  const last = WORDS[WORDS.length - 1];
  if (idx < 0 || t > last.end + 0.6) { capEl.textContent = ''; return; }
  const w = WORDS[idx].w.replace(/[.,!?;:«»]+$/, '');
  capEl.textContent = w;
  capEl.className = HL.has(w.toLowerCase()) ? 'hl' : '';
  const age = t - WORDS[idx].start;
  const s = lerp(0.72, 1, backOut(clamp(age / 0.13)));
  capEl.style.transform = `scale(${s}) rotate(${(idx % 2 ? 1 : -1) * 1.2}deg)`;
}
window.renderAt = (t) => {
  const s = built.find((x) => t >= x.from && t < x.to) || built[built.length - 1];
  WARN.length = 0;
  s.update(t - s.from, s.to - s.from);
  const k = clamp((t - s.from) / 0.16);
  s.cam.zoom = s.from > 0 ? 1.07 - 0.07 * easeOut(k) : 1; s.cam.updateProjectionMatrix();
  renderer.render(s.scene, s.cam);
  caption(t);
  return WARN.slice();
};
window.END = END;
window.ready = true;
