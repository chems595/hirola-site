// Épisode 4 — « le QCM chiki brrr » → la trousse remporte la Ligue des champions.
// Rendu image par image, piloté par window.renderAt(t). Tout est fonction pure du temps.
import * as THREE from 'three';
import {
  PI, clamp, lerp, ease, easeOut, easeIn, backOut, smooth, rand, noise1, mat, mesh, group, box, sph, cyl, cap, rbox,
  canvasTex, skyTex, lights, person, idle, blink, look, walk, puffs, scooter, tree,
} from './lib.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);
await document.fonts.load('900 60px Mont');

const BUILD = new URLSearchParams(location.search).get('build') || 'build/ep4';
const TIMING = await fetch(`/${BUILD}/timing.json`).then((r) => r.json());
const WORDS = TIMING.words;
const T = (i) => WORDS[i].start;
const END = TIMING.duration + 1.3;

const newCam = (fov = 42) => new THREE.PerspectiveCamera(fov, W / H, 0.05, 300);
const aim = (cam, p, l) => { cam.position.set(...p); cam.lookAt(new THREE.Vector3(...l)); };
const V = (...a) => new THREE.Vector3(...a);
const wp = (o) => { o.updateWorldMatrix(true, false); return o.getWorldPosition(new THREE.Vector3()); };
function shake(cam, t, amt) { cam.position.x += noise1(t * 9, 1) * amt; cam.position.y += noise1(t * 9, 7) * amt; cam.rotation.z += noise1(t * 7, 3) * amt * 0.4; }

// --- IK deux segments + contrôle d'erreur ---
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
function necktie(P, c = 0xdc2626) {
  const s = new THREE.Shape(); s.moveTo(-0.025, 0); s.lineTo(0.025, 0); s.lineTo(0.04, -0.26); s.lineTo(0, -0.31); s.lineTo(-0.04, -0.26); s.lineTo(-0.025, 0);
  P.body.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }), mat(c), [0, 1.5, 0.14], [-0.08, 0, 0]));
  P.body.add(mesh(box(0.11, 0.5, 0.01), mat(0xf8fafc), [0, 1.33, 0.137], [-0.05, 0, 0]));
}
// assis : hanches à hauteur de chaise, jambes repliées vers l'avant (raccourcies sous la table)
function sit(P, seatY = 0.47) { P.root.position.y = seatY - 0.93; for (const h of [P.hipL, P.hipR]) { h.rotation.set(-1.35, 0, 0); h.scale.set(1, 0.62, 1); } }
function stand(P, y = 0) { P.root.position.y = y; for (const h of [P.hipL, P.hipR]) { h.rotation.set(0, 0, 0); h.scale.set(1, 1, 1); } }

// ================= personnages =================
const HERO = { shirt: 0xf97316, pants: 0x27406b, hair: 'short', hairC: 0x3b2416, shoes: 0xf4f4f5, collar: 0xf97316 };
const KIDS = [
  { shirt: 0x7c3aed, pants: 0x1f2937, hair: 'curly', hairC: 0x1c1410, skin: 0x8d5a3b },
  { shirt: 0x0ea5e9, pants: 0x3f3f46, skin: 0xe8b48c, hair: 'bun', hairC: 0xb45309 },
  { shirt: 0x22c55e, pants: 0x1e3a8a, skin: 0xf0c39b, hair: 'short', hairC: 0xd4a017 },
  { shirt: 0xe11d48, pants: 0x27272a, skin: 0xc68642, hair: 'short', hairC: 0x111111 },
  { shirt: 0xfacc15, pants: 0x1e3a8a, skin: 0xf3d2b4, hair: 'bun', hairC: 0x7c2d12 },
  { shirt: 0x14b8a6, pants: 0x374151, skin: 0x9a6a46, hair: 'curly', hairC: 0x111111 },
  { shirt: 0xa855f7, pants: 0x1f2937, skin: 0xf0c39b, hair: 'short', hairC: 0x6b4226 },
  { shirt: 0x3b82f6, pants: 0x52525b, skin: 0xe0ac69, hair: 'bun', hairC: 0x1c1410 },
];
const PROF = { shirt: 0x8b5e3c, pants: 0x4b5563, skin: 0xf2c6a2, collar: 0xffffff, glasses: 0x1f2937, shoes: 0x3f2a1d, browC: 0x9ca3af };
function tricolorTex() { return canvasTex(96, 64, (g, w, h) => { g.fillStyle = '#002395'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#fff'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#ed2939'; g.fillRect((2 * w) / 3, 0, w / 3, h); }); }
function makeMacron() { const P = person({ shirt: 0x1e2a44, pants: 0x1e2a44, hair: 'short', hairC: 0x5a4330, skin: 0xf2c6a2, collar: 0xffffff, shoes: 0x111111 }); necktie(P, 0x1e3a8a); P.body.add(mesh(box(0.035, 0.024, 0.01), mat(0xffffff, { map: tricolorTex() }), [0.12, 1.42, 0.15])); return P; }
function makePoutine() { const P = person({ shirt: 0x2b2f36, pants: 0x2b2f36, hair: 'short', hairC: 0xc9b38c, skin: 0xf3d2b4, collar: 0xffffff, shoes: 0x111111, browC: 0xb59a74 }); necktie(P, 0x7f1d1d); return P; }
function scarf(P, a, b) {
  const sc = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? a : b; g.fillRect(x, 0, 32, h); } }, [3, 1]);
  P.body.add(mesh(new THREE.TorusGeometry(0.115, 0.035, 8, 24), mat(0xffffff, { map: sc }), [0, 1.55, 0.0], [PI / 2, 0, 0]));
  for (const s of [1, -1]) P.body.add(mesh(box(0.07, 0.36, 0.025), mat(0xffffff, { map: sc }), [0.07 * s, 1.34, 0.16], [-0.12, 0, 0.05 * s]));
}
function makePSG() { const P = person({ shirt: 0x172033, pants: 0x172033, hair: 'short', hairC: 0x1a1412, skin: 0xb98058, collar: 0xffffff, shoes: 0x111111 }); necktie(P, 0x1d4ed8); scarf(P, '#d61f2c', '#16244d'); return P; }
function makeReal() { const P = person({ shirt: 0x2a2a35, pants: 0x2a2a35, hair: 'short', hairC: 0xd1d5db, skin: 0xf0c39b, collar: 0xffffff, shoes: 0x111111, glasses: 0x111111 }); necktie(P, 0x6d28d9); scarf(P, '#ffffff', '#6d28d9'); return P; }

// ---- QCM ----
function qcmTex(tickA = false, note = '') {
  return canvasTex(512, 700, (g, w, h) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c7d7f5'; for (let y = 120; y < h; y += 34) g.fillRect(0, y, w, 2);
    g.fillStyle = '#ef4444'; g.fillRect(52, 0, 3, h);
    g.fillStyle = '#111827'; g.font = '900 40px Mont'; g.textAlign = 'center'; g.fillText('CONTRÔLE — QCM', w / 2, 70);
    g.textAlign = 'left'; g.font = '800 30px Mont'; g.fillText('1) 2 + 2 = ?', 70, 160);
    const opts = ['A) 4', 'B) un pigeon', 'C) Mbappé', 'D) oui'];
    opts.forEach((o, i) => { const y = 225 + i * 92; g.strokeStyle = '#111827'; g.lineWidth = 5; g.strokeRect(80, y - 36, 50, 50); g.fillStyle = '#111827'; g.font = '800 36px Mont'; g.fillText(o, 160, y); });
    if (tickA) { g.strokeStyle = '#1d4ed8'; g.lineWidth = 9; g.beginPath(); g.moveTo(86, 207); g.lineTo(102, 228); g.lineTo(140, 172); g.stroke(); }
    if (note) { g.save(); g.translate(360, 600); g.rotate(-0.12); g.fillStyle = '#dc2626'; g.font = '900 96px Mont'; g.textAlign = 'center'; g.fillText(note, 0, 0); g.strokeStyle = '#dc2626'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, -30, 150, 72, 0, 0, 7); g.stroke(); g.restore(); }
  });
}
function sheet(tickA, note, s = 1) { const m = mesh(new THREE.PlaneGeometry(0.3 * s, 0.41 * s), mat(0xffffff, { map: qcmTex(tickA, note), r: 0.9, side: THREE.DoubleSide })); m.castShadow = false; return m; }
// feuille dont la note « 20/20 » s'écrit progressivement
function liveSheet(s = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 700; const base = qcmTex(true).image;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = mesh(new THREE.PlaneGeometry(0.3 * s, 0.41 * s), mat(0xffffff, { map: tex, r: 0.9, side: THREE.DoubleSide, unique: true })); m.castShadow = false;
  let last = -1;
  m.userData.set = (u) => {
    u = Math.round(clamp(u) * 60) / 60; if (u === last) return; last = u;
    const g = c.getContext('2d'); g.drawImage(base, 0, 0);
    g.save(); g.beginPath(); g.rect(0, 0, 160 + u * 380, 700); g.clip();
    g.translate(360, 600); g.rotate(-0.12); g.fillStyle = '#dc2626'; g.font = '900 96px Mont'; g.textAlign = 'center'; g.fillText('20/20', 0, 0); g.restore();
    if (u >= 1) { g.save(); g.translate(360, 600); g.rotate(-0.12); g.strokeStyle = '#dc2626'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, -30, 150, 72, 0, 0, 7); g.stroke(); g.restore(); }
    tex.needsUpdate = true;
  };
  m.userData.set(0);
  return m;
}
function pencil(len = 0.2, col = 0xfacc15) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.012, 0.012, len, 6), mat(col, { r: 0.5 }), [0, len / 2 + 0.03, 0]));
  g.add(mesh(new THREE.ConeGeometry(0.012, 0.03, 6), mat(0xf3d7a6), [0, 0.015, 0], [PI, 0, 0]));
  g.add(mesh(new THREE.ConeGeometry(0.004, 0.009, 6), mat(0x111111), [0, 0.0045, 0], [PI, 0, 0]));
  g.add(mesh(cyl(0.0125, 0.0125, 0.02, 10), mat(0xd4d4d8, { m: 0.6 }), [0, len + 0.04, 0]));
  g.add(mesh(cyl(0.012, 0.012, 0.025, 10), mat(0xf9a8d4), [0, len + 0.062, 0]));
  return g; // pointe à l'origine, corps vers +y
}
function eraser() { const g = new THREE.Group(); g.add(mesh(rbox(0.14, 0.05, 0.07, 0.012), mat(0xf9a8d4, { r: 0.8 }), [0, 0.025, 0])); g.add(mesh(box(0.1, 0.052, 0.072), mat(0x2563eb, { r: 0.6 }), [0.025, 0.025, 0])); return g; }
function marker(col = 0x111111) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.02, 0.02, 0.17, 12), mat(0xf4f4f5, { r: 0.4 }), [0, 0.13, 0]));
  g.add(mesh(cyl(0.021, 0.021, 0.05, 12), mat(col, { r: 0.4 }), [0, 0.235, 0]));
  g.add(mesh(new THREE.ConeGeometry(0.014, 0.04, 10), mat(col), [0, 0.025, 0], [PI, 0, 0]));
  g.add(mesh(cyl(0.016, 0.02, 0.012, 12), mat(col), [0, 0.048, 0]));
  return g;
}
// orienter un objet « pointe à l'origine, corps vers +y » : pointe en tip, corps vers dir
function pointAt(o, tip, dir) { o.position.copy(tip); o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); }

// ---- réveil sur la tête du prof ----
function bells(P) {
  const g = group(P.head, [0, 0.05, -0.01]); g.scale.setScalar(0.001);
  const gold = mat(0xe8b923, { m: 0.85, r: 0.25 }), red = mat(0xdc2626, { m: 0.3, r: 0.35 });
  const B = [];
  for (const s of [1, -1]) {
    const piv = group(g, [0.085 * s, 0.13, 0], [0, 0, -0.55 * s]);
    piv.add(mesh(cyl(0.006, 0.006, 0.06, 6), gold, [0, 0.03, 0]));
    piv.add(mesh(new THREE.SphereGeometry(0.075, 20, 12, 0, PI * 2, 0, PI / 2), red, [0, 0.055, 0]));
    piv.add(mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 24), gold, [0, 0.055, 0], [PI / 2, 0, 0]));
    piv.add(mesh(sph(0.012, 8, 6), gold, [0, 0.135, 0]));
    B.push(piv);
  }
  const hm = group(g, [0, 0.16, 0.01]); hm.add(mesh(cyl(0.005, 0.005, 0.12, 6), gold, [0, 0.06, 0])); hm.add(mesh(sph(0.02, 10, 8), gold, [0, 0.12, 0]));
  g.add(mesh(sph(0.018, 10, 8), gold, [0, 0.16, 0.01]));
  // petits pieds du réveil
  return { g, B, hm };
}
// la lettre A tracée sur le crâne : tubes qui suivent la surface de l'ellipsoïde de la tête
function headLetterA(P) {
  const ax = 0.14, ay = 0.16, az = 0.1456;
  const S = (a, e) => { const d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); const k = 1 / Math.sqrt((d.x / ax) ** 2 + (d.y / ay) ** 2 + (d.z / az) ** 2); return d.multiplyScalar(k + 0.004); };
  const strokes = [[[-0.42, 0.55], [0, 1.2]], [[0, 1.2], [0.42, 0.55]], [[-0.24, 0.8], [0.24, 0.8]]];
  const m = mat(0x111111, { r: 0.4 });
  return strokes.map(([p0, p1]) => {
    const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(S(lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u))); }
    const curve = new THREE.CatmullRomCurve3(pts); const geo = new THREE.TubeGeometry(curve, 24, 0.009, 6, false);
    const x = mesh(geo, m); x.castShadow = false; P.head.add(x);
    const n = geo.index.count;
    return { curve, set: (u) => { geo.setDrawRange(0, Math.floor(clamp(u) * n / 6) * 6); x.visible = u > 0.01; } };
  });
}

// ---- trousse vivante + coupe « grandes oreilles » ----
function trousse() {
  const root = new THREE.Group(); const P = { root };
  const body = group(root); P.body = body;
  body.add(mesh(cap(0.2, 0.5, 20), mat(0x2563eb, { r: 0.55 }), [0, 0.22, 0], [0, 0, PI / 2], [1, 1, 0.85]));
  body.add(mesh(box(0.72, 0.02, 0.02), mat(0xd4d4d8, { m: 0.6 }), [0, 0.42, 0]));
  body.add(mesh(box(0.03, 0.06, 0.012), mat(0xd4d4d8, { m: 0.6 }), [0.3, 0.39, 0.05]));
  for (let i = 0; i < 3; i++) { const p = pencil(0.16, [0xef4444, 0x22c55e, 0xfacc15][i]); p.position.set(-0.1 + i * 0.07, 0.33, -0.02); p.rotation.z = PI + (i - 1) * 0.2; p.scale.y = -1; body.add(p); }
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(body, [0.09 * s, 0.27, 0.17]); e.add(mesh(sph(0.06, 16, 12), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.15, 0.5])); const pu = mesh(sph(0.028, 12, 10), mat(0x111111), [0, 0, 0.025]); e.add(pu); e.userData.pupil = pu; P.eyes.push(e); }
  P.mouth = mesh(sph(0.05, 16, 10), mat(0x3b0d12), [0, 0.15, 0.17], [0, 0, 0], [1.3, 0.6, 0.35]); body.add(P.mouth);
  for (const s of [1, -1]) { const sh = group(body, [0.38 * s, 0.25, 0]); sh.rotation.order = 'YXZ'; sh.add(mesh(cyl(0.022, 0.022, 0.34, 8), mat(0x1d4ed8), [0, -0.17, 0])); const h = group(sh, [0, -0.35, 0]); h.add(mesh(sph(0.045, 12, 10), mat(0xf8fafc))); P[s > 0 ? 'armL' : 'armR'] = sh; P[s > 0 ? 'handL' : 'handR'] = h; }
  return P;
}
function bigEars() {
  const g = new THREE.Group(); const silver = mat(0xe8ebf0, { m: 0.35, r: 0.22, unique: true });
  const prof = [[0.0, 0], [0.13, 0], [0.13, 0.05], [0.05, 0.08], [0.035, 0.2], [0.05, 0.25], [0.16, 0.34], [0.2, 0.46], [0.19, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(prof, 32), silver));
  for (const s of [1, -1]) g.add(mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 24, PI * 1.25), silver, [0.21 * s, 0.33, 0], [0, 0, s > 0 ? -PI * 0.62 : PI * 0.38 + PI]));
  g.add(mesh(cyl(0.14, 0.15, 0.06, 24), mat(0x1c1917, { r: 0.4 }), [0, -0.03, 0]));
  g.userData.mat = silver; return g;
}

// ================= décors =================
function classroom(scene) {
  scene.background = new THREE.Color(0xf6efe0);
  const lino = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#c9d3dd' : '#bfcad6'; g.fillRect(x * 64, y * 64, 64, 64); } g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64, 0, 2, h); g.fillRect(0, i * 64, w, 2); } }, [10, 10]);
  scene.add(mesh(new THREE.PlaneGeometry(16, 16), mat(0xffffff, { map: lino, r: 0.4 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const wallM = mat(0xf3e3b5, { r: 0.9 }), low = mat(0x9cc5a1, { r: 0.8 });
  scene.add(mesh(new THREE.PlaneGeometry(12, 4.2), wallM, [0, 2.1, -3.7]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 1.0), low, [0, 0.5, -3.69]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 4.2), wallM, [-3.0, 2.1, 0], [0, PI / 2, 0]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 1.0), low, [-2.99, 0.5, 0], [0, PI / 2, 0]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 4.2), wallM, [3.0, 2.1, 0], [0, -PI / 2, 0]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 4.2), wallM, [0, 2.1, 4.0], [0, PI, 0]));
  // tableau noir
  const board = canvasTex(1024, 400, (g, w, h) => {
    g.fillStyle = '#24473a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % h, 120, 6);
    g.fillStyle = '#f5f5f4'; g.font = '800 64px Mont'; g.textAlign = 'center'; g.fillText('CONTRÔLE : QCM', w / 2, 110);
    g.font = '700 40px Mont'; g.fillText('Silence ! Téléphones éteints', w / 2, 200); g.fillText('Durée : 1 h', w / 2, 270);
    g.textAlign = 'right'; g.font = '700 34px Mont'; g.fillText('mardi 8 décembre', w - 40, 360);
  });
  scene.add(mesh(box(3.3, 1.35, 0.06), mat(0x7a5230, { r: 0.6 }), [0, 1.85, -3.66]));
  scene.add(mesh(new THREE.PlaneGeometry(3.15, 1.2), mat(0xffffff, { map: board, r: 0.95 }), [0, 1.85, -3.62]));
  scene.add(mesh(box(3.2, 0.05, 0.1), mat(0x7a5230), [0, 1.17, -3.6]));
  // horloge, carte de France (simplifiée)
  const clock = group(scene, [2.1, 2.75, -3.66]); clock.add(mesh(cyl(0.22, 0.22, 0.05, 32), mat(0xffffff), [0, 0, 0], [PI / 2, 0, 0])); clock.add(mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 32), mat(0x111111))); clock.add(mesh(box(0.02, 0.15, 0.01), mat(0x111111), [0, 0.06, 0.03])); clock.add(mesh(box(0.1, 0.02, 0.01), mat(0x111111), [0.04, 0, 0.03]));
  const map = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e0f2fe'; g.fillRect(0, 0, w, h); g.fillStyle = '#86efac'; g.beginPath(); [[128, 20], [200, 60], [230, 120], [200, 200], [140, 236], [70, 210], [30, 150], [50, 80]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.strokeStyle = '#166534'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#dc2626'; g.beginPath(); g.arc(140, 80, 7, 0, 7); g.fill(); });
  scene.add(mesh(box(0.8, 0.8, 0.03), mat(0xffffff, { map: map }), [-2.2, 2.05, -3.67]));
  // fenêtres à gauche
  for (const z of [-1.8, 0.4, 2.6]) { const w = group(scene, [-2.98, 1.85, z], [0, PI / 2, 0]); const sky = canvasTex(64, 64, (g, ww, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#7cc3ff'); gr.addColorStop(1, '#dff1ff'); g.fillStyle = gr; g.fillRect(0, 0, ww, hh); g.fillStyle = '#65a30d'; g.beginPath(); g.arc(20, 70, 30, 0, 7); g.fill(); }); w.add(mesh(new THREE.PlaneGeometry(1.4, 1.3), mat(0xffffff, { map: sky, em: 0xffffff, ei: 0.55 }))); for (const [x, y, ww, hh] of [[0, 0.68, 1.5, 0.06], [0, -0.68, 1.5, 0.08], [-0.72, 0, 0.06, 1.4], [0.72, 0, 0.06, 1.4], [0, 0, 0.04, 1.3]]) w.add(mesh(box(ww, hh, 0.05), mat(0xffffff), [x, y, 0.03])); }
  // bureau du prof
  const wood = mat(0x9a6b3f, { r: 0.6 });
  const td = group(scene, [0, 0, -2.75]); td.add(mesh(box(1.5, 0.05, 0.75), wood, [0, 0.76, 0])); td.add(mesh(box(1.5, 0.7, 0.04), wood, [0, 0.4, 0.36])); for (const s of [1, -1]) td.add(mesh(box(0.05, 0.74, 0.7), wood, [0.72 * s, 0.37, 0]));
  td.add(mesh(box(0.35, 0.06, 0.25), mat(0xf4f4f5), [-0.45, 0.81, 0])); td.add(mesh(cyl(0.05, 0.05, 0.12, 12), mat(0x2563eb), [0.55, 0.85, -0.1]));
  td.add(mesh(sph(0.07, 14, 10), mat(0xdc2626, { r: 0.3 }), [0.4, 0.85, 0.1]));
  // pupitres d'élèves (3 × 3)
  const desks = [];
  const tm = mat(0xd6b98c, { r: 0.6 }), metal = mat(0x64748b, { m: 0.5, r: 0.4 }), seatM = mat(0x2563eb, { r: 0.5 });
  for (const z of [-1.2, 0.25, 1.7]) for (const x of [-1.3, 0, 1.3]) {
    const d = group(scene, [x, 0, z]);
    d.add(mesh(box(0.8, 0.04, 0.5), tm, [0, 0.73, 0])); d.add(mesh(box(0.8, 0.36, 0.02), metal, [0, 0.5, -0.24]));
    for (const sx of [1, -1]) for (const sz of [1, -1]) d.add(mesh(cyl(0.015, 0.015, 0.72, 6), metal, [0.37 * sx, 0.36, 0.22 * sz]));
    // chaise derrière (côté +z)
    const c = group(d, [0, 0, 0.5]); c.add(mesh(box(0.4, 0.04, 0.38), seatM, [0, 0.45, 0])); c.add(mesh(box(0.4, 0.32, 0.03), seatM, [0, 0.72, 0.18])); for (const sx of [1, -1]) for (const sz of [1, -1]) c.add(mesh(cyl(0.012, 0.012, 0.45, 6), metal, [0.17 * sx, 0.225, 0.16 * sz]));
    desks.push({ x, z, g: d });
  }
  lights(scene, { sun: [-4, 6, 3], int: 1.9, hemi: 1.0, sky: 0xffffff, ground: 0x9aa6b2, size: 6, target: [0, 0.8, 0] });
  const ceil = new THREE.PointLight(0xfff6e0, 2.5, 9, 1.4); ceil.position.set(0.5, 3.6, 0); scene.add(ceil);
  return { desks };
}
// élèves assis (le héros au centre, rangée du milieu)
function seatKids(scene, R, heroAt = 4) {
  const kids = []; let k = 0;
  R.desks.forEach((d, i) => {
    const P = person(i === heroAt ? HERO : KIDS[k++ % KIDS.length]);
    P.root.position.set(d.x, 0, d.z + 0.45); P.root.rotation.y = PI; sit(P); scene.add(P.root);
    const s = sheet(i === heroAt ? false : rand(i * 4.1) > 0.5); s.rotation.set(-PI / 2, 0, PI + (rand(i) - 0.5) * 0.3); s.position.set(d.x, 0.755, d.z + 0.02); scene.add(s);
    kids.push({ P, d, s, i, seed: rand(i * 7.3) * 6 });
  });
  return kids;
}
function kidDesk(K, tag) { // mains posées sur la table
  const P = K.P; ik(P, 'L', V(K.d.x - 0.16, 0.79, K.d.z + 0.1), [0.6, -0.5, -0.3], tag); ik(P, 'R', V(K.d.x + 0.16, 0.79, K.d.z + 0.1), [-0.6, -0.5, -0.3], tag);
}
function courtyard(scene) {
  scene.background = skyTex('#5fb4ff', '#dff1ff');
  const asph = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6b7280'; g.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; g.fillRect((i * 37) % w, (i * 91) % h, 2, 2); } }, [12, 12]);
  scene.add(mesh(new THREE.PlaneGeometry(40, 40), mat(0xffffff, { map: asph, r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  // marelle + ligne de tir à la corde
  const lineM = mat(0xfafafa, { r: 0.7 });
  scene.add(mesh(box(0.06, 0.005, 3), mat(0xfacc15), [0, 0.003, 0]));
  for (let i = 0; i < 4; i++) scene.add(mesh(new THREE.RingGeometry(0.26, 0.3, 4, 1), lineM, [-2.2, 0.004, 1.4 - i * 0.6], [-PI / 2, 0, PI / 4]));
  // façade du collège
  const fac = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#f3dcb2'; g.fillRect(0, 0, w, h); for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) { const x = 40 + c * 124, y = 120 + r * 200; g.fillStyle = '#7fb6e6'; g.fillRect(x, y, 80, 110); g.fillStyle = '#fff'; g.fillRect(x + 38, y, 4, 110); g.fillRect(x, y + 52, 80, 4); } g.fillStyle = '#1e3a8a'; g.fillRect(w / 2 - 200, 20, 400, 70); g.fillStyle = '#fff'; g.font = '900 54px Mont'; g.textAlign = 'center'; g.fillText('COLLÈGE', w / 2, 74); });
  scene.add(mesh(box(14, 6, 0.4), mat(0xffffff, { map: fac, r: 0.9 }), [0, 3, -5.5]));
  scene.add(mesh(new THREE.ConeGeometry(9.6, 1.6, 4), mat(0xb45309, { flat: true }), [0, 6.8, -5.5], [0, PI / 4, 0], [1, 1, 0.08]));
  for (const [x, z, s] of [[-3.6, -3.2, 1.2], [3.8, -3.4, 1.3], [-4.5, 1.5, 1.1]]) { const tr = tree(s, 0x3f8f3c); tr.position.set(x, 0, z); scene.add(tr); }
  const hoop = group(scene, [3.0, 0, -2.6]); hoop.add(mesh(cyl(0.06, 0.06, 3, 10), mat(0x334155), [0, 1.5, 0])); hoop.add(mesh(box(1.0, 0.7, 0.05), mat(0xffffff), [0, 3.0, 0.1])); hoop.add(mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 20), mat(0xf97316), [0, 2.75, 0.35], [PI / 2, 0, 0]));
  lights(scene, { sun: [4, 9, 6], int: 2.3, hemi: 1.0, sky: 0xdff1ff, ground: 0x6b7280, size: 6 });
}
function galaStage(scene) {
  scene.background = new THREE.Color(0x07050f);
  scene.add(mesh(new THREE.PlaneGeometry(30, 30), mat(0x15111f, { r: 0.25, m: 0.4 }), [0, 0, 0], [-PI / 2, 0, 0]));
  scene.add(mesh(cyl(2.6, 2.7, 0.3, 48), mat(0x1e2a5a, { r: 0.35, m: 0.3 }), [0, 0.15, -0.6]));
  scene.add(mesh(new THREE.TorusGeometry(2.6, 0.03, 6, 64), mat(0xc7d2fe, { em: 0x93a5ff, ei: 1.2 }), [0, 0.3, -0.6], [PI / 2, 0, 0]));
  const back = canvasTex(1024, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 520); gr.addColorStop(0, '#1d3a8a'); gr.addColorStop(1, '#070b24'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; const x = w / 2 + Math.cos(a) * 300, y = h / 2 + Math.sin(a) * 180; g.beginPath(); for (let k = 0; k < 10; k++) { const b = (k / 10) * PI * 2 - PI / 2, r = k % 2 ? 7 : 17; g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } g.fill(); } });
  scene.add(mesh(new THREE.PlaneGeometry(14, 7), mat(0xffffff, { map: back, r: 0.6, em: 0xffffff, ei: 0.3 }), [0, 3.5, -3.5]));
  scene.add(mesh(cyl(0.6, 0.65, 0.35, 32), mat(0xf2f2f2, { r: 0.3 }), [0, 0.475, -0.6]));
  for (const [x, c] of [[-2.2, 0xfff1c2], [2.2, 0xc7d8ff], [0, 0xffffff]]) { const b = mesh(new THREE.ConeGeometry(1.1, 7, 32, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [x * 0.5, 3.5, -0.6], [0, 0, x * 0.1]); b.castShadow = false; b.receiveShadow = false; scene.add(b); }
  const spot = new THREE.SpotLight(0xffffff, 60, 14, 0.5, 0.5, 1.2); spot.position.set(0, 7.5, 1.5); spot.target.position.set(0, 1.0, -0.6); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  scene.add(new THREE.HemisphereLight(0x9c88ff, 0x1a1026, 0.8));
  const key = new THREE.DirectionalLight(0xffe6c2, 1.3); key.position.set(2, 4, 6); scene.add(key);
}
function confetti(scene, n, spread, cz, t0) {
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 }), n);
  const cc = [0xffd34d, 0xe11d48, 0xf8fafc, 0x3b82f6, 0x22c55e]; for (let i = 0; i < n; i++) conf.setColorAt(i, new THREE.Color(cc[i % 5]));
  conf.castShadow = false; scene.add(conf); const d = new THREE.Object3D();
  return (t) => { for (let i = 0; i < n; i++) { const born = t0 + rand(i) * 1.2; const a = t - born; const y = 5.5 - a * (1.1 + rand(i + 5) * 0.6); d.position.set((rand(i + 10) - 0.5) * spread[0] + Math.sin(t * 2 + i) * 0.2, a > 0 ? Math.max(0.32, y) : 50, cz + (rand(i + 20) - 0.5) * spread[1]); d.rotation.set(t * (2 + rand(i) * 4), t * 3 + i, i); d.updateMatrix(); conf.setMatrixAt(i, d.matrix); } conf.instanceMatrix.needsUpdate = true; };
}
// prof assis au bureau, face à la classe
function seatProf(scene) { const P = person(PROF); P.root.position.set(0, 0, -3.12); sit(P, 0.5); scene.add(P.root); P.head.add(mesh(cap(0.012, 0.05, 6), mat(0x9ca3af), [0, -0.05, 0.14], [0, 0, PI / 2])); scene.add(mesh(box(0.5, 0.05, 0.45), mat(0x1f2937), [0, 0.48, -3.12])); return P; }
function profDesk(P, tag) { ik(P, 'L', V(0.22, 0.83, -2.85), [0.6, -0.5, -0.3], tag); ik(P, 'R', V(-0.22, 0.83, -2.85), [-0.6, -0.5, -0.3], tag); }

// ================= scènes =================
const SCENES = [];
const tClip1 = T(15), tClip2 = T(47);
const CLIPDUR = WORDS[15].end - WORDS[15].start;

// A — pendant le QCM, il coche la réponse A
SCENES.push({ from: 0, to: T(9), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const Hk = kids[4]; Hk.s.visible = false; const prof = seatProf(scene);
  const S0 = sheet(false), S1 = sheet(true); for (const s of [S0, S1]) { s.rotation.set(-PI / 2, 0, PI); s.position.set(0, 0.756, 0.27); scene.add(s); }
  const pen = pencil(); scene.add(pen);
  // coche dessinée : tube le long du « V »
  const sheetPt = (u, v) => V(0 + (0.5 - u) * 0.3, 0.758, 0.27 + (0.5 - v) * 0.41); // (u,v) texture → monde (feuille tournée de PI)
  const tick = new THREE.CatmullRomCurve3([sheetPt(86 / 512, 207 / 700), sheetPt(102 / 512, 228 / 700), sheetPt(140 / 512, 172 / 700)], false, 'catmullrom', 0.1);
  const tickGeo = new THREE.TubeGeometry(tick, 30, 0.003, 5, false); const tickM = mesh(tickGeo, mat(0x1d4ed8)); tickM.castShadow = false; scene.add(tickM);
  const t0 = T(5) - 0.15, t1 = T(8) + 0.05;
  return { scene, cam: newCam(38), update(t, dur) {
    kids.forEach((K) => { if (K === Hk) return; idle(K.P, t + K.seed); blink(K.P, t, 2.8, K.seed); kidDesk(K, 'A'); K.P.head.rotation.set(0.45, Math.sin(t * 0.7 + K.seed) * 0.1, 0); faceSet(K.P, { brow: 0.004, mouthW: 0.8, mouthH: 0.5 }); look(K.P, 0, -0.6); });
    idle(prof, t); profDesk(prof, 'A'); prof.head.rotation.set(0.2, Math.sin(t * 0.8) * 0.4, 0); look(prof, Math.sin(t * 0.8) * 0.6, 0);
    const P = Hk.P; idle(P, t); blink(P, t, 3.3, 0.2);
    const u = smooth(t0, t1, t);
    const tip = u > 0 ? tick.getPoint(clamp(u)) : sheetPt(0.2, 0.25).add(V(0, 0.03, 0));
    tip.y += u > 0 && u < 1 ? 0 : 0.02;
    pointAt(pen, tip, V(0.35, 0.8, 0.45));
    ik(P, 'R', tip.clone().add(V(0.35, 0.8, 0.45).normalize().multiplyScalar(0.07)), [-0.7, -0.6, 0.2], 'A');
    ik(P, 'L', V(-0.2, 0.79, 0.35), [0.6, -0.5, -0.3], 'A');
    tickGeo.setDrawRange(0, Math.floor(u * tickGeo.index.count / 6) * 6); tickM.visible = u > 0.02;
    S0.visible = u < 1; S1.visible = u >= 1; tickM.visible = tickM.visible && u < 1;
    P.head.rotation.set(0.5, 0, 0); look(P, 0, -0.8); faceSet(P, { brow: 0.006, mouthW: 0.7, mouthH: 0.6 + 0.6 * smooth(t1, t1 + 0.1, t) });
    const k = t / dur;
    aim(cam(this), [lerp(0.42, 0.3, k), lerp(1.58, 1.5, ease(k)), lerp(-0.8, -0.62, ease(k))], [0, 1.02, 0.45]);
  } };
} });
// petite astuce : chaque scène garde sa caméra dans this.cam
function cam(s) { return s.cam; }

// A2 — toute la classe se retourne lentement vers lui
SCENES.push({ from: T(9), to: tClip1, build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const prof = seatProf(scene);
  return { scene, cam: newCam(44), update(t, dur) {
    const turn = smooth(0.1, dur - 0.2, t);
    kids.forEach((K) => {
      idle(K.P, t + K.seed); kidDesk(K, 'A2');
      if (K.i === 4) { K.P.head.rotation.set(0.1, 0, 0); faceSet(K.P, { brow: 0.02, mouthW: 0.6, mouthH: 0.4 }); for (const e of K.P.eyes) e.scale.setScalar(1.15); look(K.P, 0, 0); return; }
      // regarder vers le héros (au centre)
      const dx = 0 - K.d.x, dz = 0.7 - (K.d.z + 0.45); const ang = Math.atan2(dx, dz) - PI;
      let a = ((ang + PI * 3) % (PI * 2)) - PI; a = clamp(a, -1.3, 1.3);
      K.P.head.rotation.set(0.05, a * turn * 0.8, 0); K.P.body.rotation.y = a * turn * 0.25;
      for (const e of K.P.eyes) e.scale.y = 1;
      look(K.P, Math.sign(a) * 0.6 * turn, 0); faceSet(K.P, { brow: -0.006 * turn, browTilt: -0.15 * turn, mouthW: 0.8, mouthH: 0.5 });
    });
    idle(prof, t); profDesk(prof, 'A2'); prof.head.rotation.set(0.05, 0, 0); look(prof, 0, 0); faceSet(prof, { brow: 0.02 * turn, mouthW: 0.6, mouthH: 0.5 });
    const k = t / dur;
    aim(this.cam, [lerp(1.9, 1.6, k), lerp(2.7, 2.4, k), lerp(-3.2, -2.7, ease(k))], [lerp(-0.2, 0, k), 0.9, lerp(0.3, 0.6, k)]);
  } };
} });

// B — « CHIKI BRRR ! » : toute la classe debout sur les tables
SCENES.push({ from: tClip1, to: T(16), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const prof = seatProf(scene);
  kids.forEach((K) => { if (K.i !== 4) { stand(K.P, 0.75); K.P.root.position.set(K.d.x, 0.75, K.d.z); K.P.root.rotation.y = PI; } });
  const rings = [0, 1, 2].map(() => { const r = mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 48), mat(0xffffff, { em: 0xfff3a0, ei: 1.5, op: 0, unique: true })); r.castShadow = false; scene.add(r); return r; });
  return { scene, cam: newCam(46), update(t, dur) {
    const beat = t * 2 * PI * 2.2;
    kids.forEach((K) => {
      const P = K.P;
      if (K.i === 4) { idle(P, t); kidDesk(K, 'B'); P.head.rotation.set(0.1, 0, 0); faceSet(P, { brow: 0.025, mouthW: 0.6, mouthH: 0.5 }); for (const e of P.eyes) e.scale.setScalar(1.2); look(P, 0, 0); return; }
      const jump = Math.abs(Math.sin(beat / 2 + K.seed)) * 0.14;
      P.root.position.y = 0.75 + jump; P.root.rotation.y = PI + Math.sin(t * 3 + K.seed) * 0.3;
      ik(P, 'L', local(P, 0.32, 1.9 + Math.sin(beat + K.seed) * 0.05, 0.1), [0.8, 0.2, -0.3], 'B');
      ik(P, 'R', local(P, -0.32, 1.9 + Math.sin(beat + K.seed + 1) * 0.05, 0.1), [-0.8, 0.2, -0.3], 'B');
      P.head.rotation.set(-0.25, 0, Math.sin(beat / 2 + K.seed) * 0.15); faceSet(P, { brow: 0.02, browTilt: -0.1, mouthW: 1.2, mouthH: 3.2 + Math.sin(beat * 2) * 0.4 }); for (const e of P.eyes) e.scale.y = 0.6;
      P.hipL.rotation.z = 0.12; P.hipR.rotation.z = -0.12;
    });
    idle(prof, t); profDesk(prof, 'B'); faceSet(prof, { brow: 0.03, mouthW: 0.8, mouthH: 2.4 }); for (const e of prof.eyes) e.scale.setScalar(1.25);
    rings.forEach((r, i) => { const a = ((t * 1.6) + i / 3) % 1; r.position.set(0, 1.6, 0.6); r.scale.setScalar(0.5 + a * 4); r.material.opacity = (1 - a) * 0.6; r.rotation.set(0, 0, 0); });
    const k = t / dur;
    aim(this.cam, [lerp(2.3, 2.1, k), lerp(2.9, 3.0, k), lerp(-3.3, -3.4, k)], [-0.25, 1.25, 0.5]);
    shake(this.cam, t, 0.06);
  } };
} });

// C — la plupart des gens vont gommer leur réponse
SCENES.push({ from: T(16), to: T(24), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const Hk = kids[4]; Hk.s.visible = false;
  const S1 = sheet(true); S1.rotation.set(-PI / 2, 0, PI); S1.position.set(0, 0.756, 0.27); scene.add(S1);
  const E = eraser(); scene.add(E);
  const crumbs = puffs(24, mat(0xf9a8d4, { r: 0.9 }), 5); scene.add(crumbs);
  const drops = [0, 1].map(() => { const d = mesh(sph(0.025, 10, 8), mat(0x93c5fd, { r: 0.1, op: 0.85 }), [0, 0, 0], [0, 0, 0], [0.7, 1, 0.7]); d.castShadow = false; scene.add(d); return d; });
  return { scene, cam: newCam(40), update(t, dur) {
    kids.forEach((K) => { if (K === Hk) return; idle(K.P, t + K.seed); kidDesk(K, 'C'); K.P.head.rotation.set(0.05, (K.d.x > 0 ? 1 : K.d.x < 0 ? -1 : 0) * 0.5, 0); look(K.P, 0, 0); faceSet(K.P, { brow: -0.004, mouthW: 0.8, mouthH: 0.5 }); });
    const P = Hk.P; idle(P, t);
    const f = Math.sin(t * 2 * PI * 7);
    const ep = V(-0.08 + f * 0.06, 0.765, 0.3 + Math.sin(t * 2 * PI * 3.5) * 0.02);
    E.position.copy(ep); E.rotation.set(0, 0.3 + f * 0.1, 0);
    ik(P, 'R', ep.clone().add(V(0, 0.07, 0.03)), [-0.7, -0.6, 0.2], 'C');
    ik(P, 'L', V(-0.25, 0.79, 0.38), [0.6, -0.5, -0.3], 'C');
    P.head.rotation.set(0.5, 0, 0); look(P, 0, -0.8); faceSet(P, { brow: 0.015, browTilt: 0.2, mouthW: 0.9, mouthH: 1.3 + Math.sin(t * 30) * 0.3 });
    P.body.rotation.z = f * 0.03;
    crumbs.userData.items.forEach(({ x: p, r }) => { const per = 0.6, age = ((t + r[0] * per) % per) / per; p.position.set(-0.08 + (r[1] - 0.5) * 0.3, 0.77 + age * 0.15 - age * age * 0.2, 0.3 + (r[2] - 0.5) * 0.2 + age * 0.1); p.scale.setScalar(0.006 + r[3] * 0.006); });
    drops.forEach((d, i) => { const a = ((t * 1.3 + i * 0.5) % 1); const hp = local(P, (i ? -1 : 1) * 0.12, 1.83 - a * 0.25, 0.05); d.position.copy(hp); d.visible = a < 0.8; });
    const k = t / dur;
    aim(this.cam, [lerp(0.6, 0.5, k), lerp(1.7, 1.62, k), lerp(-1.05, -0.85, ease(k))], [0, 1.12, 0.45]);
  } };
} });

// D — « C'est une erreur. » : il se fige et regarde la caméra, la gomme s'émiette
SCENES.push({ from: T(24), to: T(27), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const Hk = kids[4]; Hk.s.visible = false;
  const S1 = sheet(true); S1.rotation.set(-PI / 2, 0, PI); S1.position.set(0, 0.756, 0.27); scene.add(S1);
  const E = eraser(); scene.add(E); const bits = puffs(16, mat(0xf9a8d4, { r: 0.9 }), 9); scene.add(bits);
  return { scene, cam: newCam(38), update(t, dur) {
    kids.forEach((K) => { if (K === Hk) return; idle(K.P, t + K.seed); kidDesk(K, 'D'); });
    const P = Hk.P; idle(P, t);
    const turn = smooth(0.15, 0.55, t), crumble = smooth(0.3, 0.45, t);
    const ep = V(-0.08, 0.765, 0.3); E.position.copy(ep); E.scale.setScalar(1 - crumble); E.visible = crumble < 0.98;
    ik(P, 'R', ep.clone().add(V(0, 0.07, 0.03)), [-0.7, -0.6, 0.2], 'D'); ik(P, 'L', V(-0.25, 0.79, 0.38), [0.6, -0.5, -0.3], 'D');
    bits.userData.items.forEach(({ x: p, r }) => { const a = Math.max(0, t - 0.35); p.visible = a > 0; p.position.set(-0.08 + (r[1] - 0.5) * 0.12 * (1 + a), Math.max(0.765, 0.79 + a * 0.4 * r[2] - 2 * a * a), 0.3 + (r[3] - 0.5) * 0.12 * (1 + a)); p.scale.setScalar(0.01); });
    P.head.rotation.set(lerp(0.5, -0.05, turn), lerp(0, 0.35, turn), 0); look(P, lerp(0, 0.4, turn), lerp(-0.8, 0, turn));
    faceSet(P, { brow: lerp(0.0, 0.02, turn), mouthW: lerp(0.9, 0.6, turn), mouthH: lerp(1.0, 0.45, turn) }); for (const e of P.eyes) e.scale.setScalar(lerp(1, 1.15, turn));
    aim(this.cam, [lerp(-0.75, -0.7, t / dur), 1.55, lerp(-0.55, -0.45, t / dur)], [0, 1.25, 0.6]);
  } };
} });

// E — à la place, écris la lettre A sur la tête de ton prof
const HERO_AT_PROF = [0.52, 0, -3.0];
SCENES.push({ from: T(27), to: T(40), build() {
  const scene = new THREE.Scene(); classroom(scene);
  const prof = seatProf(scene); const strokes = headLetterA(prof);
  const P = person(HERO); P.root.rotation.y = -PI / 2 - 0.2; scene.add(P.root);
  const mk = marker(); scene.add(mk);
  const tWalk = 0.0, tArr = T(30) - T(27) - 0.05, tA0 = T(32) - T(27) - 0.45, tA1 = T(39) - T(27) - 0.25;
  return { scene, cam: newCam(40), update(t, dur) {
    // le héros arrive à côté du bureau
    const w = smooth(tWalk, tArr, t);
    P.root.position.set(lerp(1.3, HERO_AT_PROF[0], w), 0, lerp(-2.2, HERO_AT_PROF[2], w));
    if (w > 0 && w < 1) walk(P, t * 11, 0.4); else { P.hipL.rotation.x = 0; P.hipR.rotation.x = 0; P.body.position.y = 0; }
    idle(P, t); blink(P, t, 3.0, 0.5);
    // le prof lit, imperturbable
    idle(prof, t); profDesk(prof, 'E'); prof.head.rotation.set(0.35, 0, 0); look(prof, 0, -0.7); faceSet(prof, { brow: 0, mouthW: 0.7, mouthH: 0.4 }); blink(prof, t, 3.4, 1);
    // tracé du A, trait par trait (pointe du feutre sur le crâne)
    const u = clamp((t - tA0) / (tA1 - tA0)) * 3; let tip;
    prof.root.updateMatrixWorld(true);
    strokes.forEach((s, i) => s.set(u - i));
    if (u <= 0) tip = prof.head.localToWorld(strokes[0].curve.getPoint(0).clone().multiplyScalar(1.25));
    else if (u >= 3) tip = prof.head.localToWorld(strokes[2].curve.getPoint(1).clone().multiplyScalar(1.6));
    else { const i = Math.min(2, Math.floor(u)), f = u - i; tip = prof.head.localToWorld(strokes[i].curve.getPoint(f).clone().multiplyScalar(f < 0.05 || f > 0.95 ? 1.08 : 1.0)); }
    const grip = smooth(tArr - 0.4, tA0, t);
    const dir = V(0.65, 0.55, 0.55).normalize();
    pointAt(mk, tip, dir);
    const handT = tip.clone().add(dir.clone().multiplyScalar(0.2));
    ik(P, 'L', local(P, 0.24, 0.98, 0.12).lerp(handT, grip), [0.4, -0.7, 0.4], 'E');
    ik(P, 'R', local(P, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], 'E');
    if (grip < 0.98) mk.position.copy(wp(P.handL).sub(dir.clone().multiplyScalar(0.2)));
    P.head.rotation.set(0.3 * grip, 0, 0); look(P, 0, -0.5); faceSet(P, { brow: 0.01, browTilt: -0.1, mouthW: 0.7, mouthH: 0.5 });
    const k = t / dur;
    aim(this.cam, [lerp(0.15, 0.25, k), lerp(1.75, 1.85, k), lerp(-1.3, -1.75, ease(k))], [0.1, lerp(1.2, 1.3, k), -3.0]);
  } };
} });

// F — jusqu'à ce qu'il sonne comme un réveil : des cloches lui poussent sur la tête
SCENES.push({ from: T(40), to: tClip2, build() {
  const scene = new THREE.Scene(); classroom(scene);
  const prof = seatProf(scene); const strokes = headLetterA(prof); strokes.forEach((s) => s.set(1));
  const Bl = bells(prof);
  const P = person(HERO); P.root.position.set(...HERO_AT_PROF); P.root.rotation.y = -PI / 2 - 0.2; scene.add(P.root);
  const tPop = T(43) - T(40) - 0.1;
  return { scene, cam: newCam(38), update(t, dur) {
    idle(prof, t); profDesk(prof, 'F');
    const pop = backOut(clamp((t - tPop) / 0.3)); Bl.g.scale.setScalar(Math.max(0.001, pop));
    const wake = smooth(tPop - 0.1, tPop + 0.15, t);
    prof.head.rotation.set(lerp(0.35, -0.05, wake), 0, 0); look(prof, 0, lerp(-0.7, 0.2, wake)); faceSet(prof, { brow: 0.03 * wake, mouthW: lerp(0.7, 0.9, wake), mouthH: lerp(0.4, 2.0, wake) }); for (const e of prof.eyes) e.scale.setScalar(lerp(1, 1.3, wake));
    idle(P, t); armsDown(P, 'F'); P.body.position.z = 0; P.head.rotation.set(0.1, 0, 0); faceSet(P, { brow: 0.02 * wake, mouthW: 0.8, mouthH: lerp(0.5, 1.6, wake) }); look(P, 0, -0.2);
    P.root.position.x = HERO_AT_PROF[0] + 0.25 * smooth(tPop, tPop + 0.3, t);
    const k = t / dur;
    aim(this.cam, [lerp(0.05, 0.0, k), lerp(1.55, 1.5, k), lerp(-1.6, -1.95, ease(k))], [0, 1.32, -3.1]);
  } };
} });

// G — « CHIKI BRRR ! » : la tête du prof sonne, la classe danse
SCENES.push({ from: tClip2, to: T(48), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const prof = seatProf(scene); headLetterA(prof).forEach((s) => s.set(1));
  const Bl = bells(prof); Bl.g.scale.setScalar(1);
  const waves = [0, 1, 2, 3].map(() => { const r = mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 40, PI * 0.9), mat(0xffffff, { em: 0xffe066, ei: 1.6, op: 0, unique: true })); r.castShadow = false; scene.add(r); return r; });
  return { scene, cam: newCam(42), update(t, dur) {
    profDesk(prof, 'G'); idle(prof, t);
    const ring = Math.sin(t * 2 * PI * 22);
    Bl.hm.rotation.z = ring * 0.6; Bl.B.forEach((b, i) => { b.rotation.z = (i ? 0.55 : -0.55) + ring * 0.06; });
    prof.head.rotation.set(-0.05, 0, ring * 0.06 + Math.sin(t * 9) * 0.08); prof.body.position.x = Math.sin(t * 40) * 0.01;
    faceSet(prof, { brow: 0.03, mouthW: 1.1, mouthH: 2.6 }); for (const e of prof.eyes) e.scale.set(1.3, 0.35 + 0.95 * Math.abs(Math.sin(t * 6)), 1.3); look(prof, 0, 0);
    prof.root.updateMatrixWorld(true); const hp = prof.head.localToWorld(V(0, 0.25, 0));
    waves.forEach((r, i) => { const a = ((t * 2) + i / 4) % 1; r.position.copy(hp); r.scale.setScalar(0.6 + a * 2.2); r.rotation.set(0, 0, PI * 0.05); r.material.opacity = (1 - a) * 0.8; });
    const beat = t * 2 * PI * 2.2;
    kids.forEach((K) => {
      idle(K.P, t + K.seed);
      const up = Math.sin(beat + K.seed) > 0;
      ik(K.P, 'L', local(K.P, 0.32, up ? 1.85 : 1.6, 0.15), [0.8, 0.2, -0.3], 'G');
      ik(K.P, 'R', local(K.P, -0.32, up ? 1.6 : 1.85, 0.15), [-0.8, 0.2, -0.3], 'G');
      K.P.head.rotation.set(-0.1, 0, Math.sin(beat / 2 + K.seed) * 0.25); K.P.body.rotation.z = Math.sin(beat / 2 + K.seed) * 0.08;
      faceSet(K.P, { brow: 0.015, mouthW: 1.2, mouthH: 2.2 }); look(K.P, 0, 0.2);
    });
    const k = t / dur;
    aim(this.cam, [lerp(0.4, 0.3, k), lerp(1.72, 1.68, k), lerp(-0.95, -1.3, k)], [0, 1.25, -3.05]);
    shake(this.cam, t, 0.03);
  } };
} });

// H — Macron arrive en trottinette pour ramasser les copies
SCENES.push({ from: T(48), to: T(57), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R);
  const sc = scooter(0x1d4ed8); sc.scale.setScalar(1.3); scene.add(sc);
  const basket = group(sc, [0, 0.62, 0.47]); basket.add(mesh(box(0.34, 0.02, 0.24), mat(0x9ca3af, { m: 0.6 }), [0, 0, 0])); for (const [x, z, w, d] of [[0, 0.12, 0.34, 0.01], [0, -0.12, 0.34, 0.01], [0.17, 0, 0.01, 0.24], [-0.17, 0, 0.01, 0.24]]) basket.add(mesh(box(w, 0.16, d), mat(0x9ca3af, { m: 0.6, op: 0.7 }), [x, 0.08, z]));
  const stack = group(basket, [0, 0.015, 0]); const piles = [];
  for (let i = 0; i < 8; i++) { const s = mesh(box(0.22, 0.006, 0.3), mat(0xfbfaf5), [0, 0.006 * i + 0.004, 0], [0, (rand(i) - 0.5) * 0.3, 0]); s.visible = false; stack.add(s); piles.push(s); }
  const M = makeMacron(); scene.add(M.root);
  const fly = kids.filter((K) => K.d.x !== 1.3 || true).slice(0, 8);
  const tIn = 0.0, tOut = T(57) - T(48);
  return { scene, cam: newCam(44), update(t, dur) {
    kids.forEach((K) => { idle(K.P, t + K.seed); kidDesk(K, 'H'); });
    // trajet : du fond de la classe vers le tableau, dans l'allée x = 0,65
    const u = clamp((t - tIn) / (tOut - tIn));
    const z = lerp(3.4, -2.4, u), x = 0.65;
    sc.position.set(x, 0, z); sc.rotation.y = PI;
    M.root.position.set(x, 0.125, z - 0.1); M.root.rotation.y = PI;
    M.body.rotation.x = 0.2;
    sc.updateMatrixWorld(true);
    ik(M, 'L', sc.localToWorld(V(0.2, 0.87, 0.38)), [0.6, -0.6, -0.2], 'H');
    ik(M, 'R', sc.localToWorld(V(-0.2, 0.87, 0.38)), [-0.6, -0.6, -0.2], 'H');
    M.head.rotation.set(-0.1, Math.sin(t * 2) * 0.2, 0); faceSet(M, { brow: 0.006, mouthW: 1.3, mouthH: 1.0 }); look(M, Math.sin(t * 2) * 0.4, 0);
    M.hipL.rotation.x = -0.1; M.hipR.rotation.x = 0.25;
    // les copies s'envolent des tables vers le panier quand il passe
    let n = 0;
    kids.forEach((K, i) => {
      const pass = (K.d.z + 0.25 - z) ; const a = clamp((0.6 - pass) / 0.6);
      if (a <= 0) { K.s.visible = true; return; }
      const tgt = basket.localToWorld(V(0, 0.05, 0));
      if (a < 1) { K.s.visible = true; const p = V(K.d.x, 0.755, K.d.z + 0.02).lerp(tgt, easeOut(a)); p.y += Math.sin(a * PI) * 0.45; K.s.position.copy(p); K.s.rotation.set(-PI / 2 + a * 6, a * 4, PI); }
      else { K.s.visible = false; n++; }
    });
    piles.forEach((s, i) => { s.visible = i < n; });
    kids.forEach((K) => { K.P.head.rotation.set(0.05, clamp((0.65 - K.d.x) * 0.6, -0.8, 0.8) * 0.6, 0); look(K.P, 0, 0); faceSet(K.P, { brow: 0.015, mouthW: 0.7, mouthH: 1.2 }); });
    aim(this.cam, [lerp(1.2, 0.9, u), lerp(1.9, 1.75, u), -2.6], [lerp(0.6, 0.65, u), 1.0, lerp(2.4, -0.4, u)]);
  } };
} });

// I — Poutine les corrige au stylo rouge : « 20/20 »
SCENES.push({ from: T(57), to: T(64), build() {
  const scene = new THREE.Scene(); classroom(scene);
  const P = makePoutine(); P.root.position.set(0, 0, -3.12); sit(P, 0.5); scene.add(P.root); scene.add(mesh(box(0.5, 0.05, 0.45), mat(0x1f2937), [0, 0.48, -3.12]));
  const S = liveSheet(1); S.rotation.set(-PI / 2, 0, 0); S.position.set(0.0, 0.79, -2.75); scene.add(S);
  for (let i = 0; i < 6; i++) scene.add(mesh(box(0.3, 0.006, 0.41), mat(0xfbfaf5), [-0.5, 0.79 + i * 0.007, -2.7], [0, (rand(i + 9) - 0.5) * 0.2, 0]));
  const pen = marker(0xdc2626); scene.add(pen);
  const tW0 = T(60) - T(57) - 0.1, tW1 = T(63) - T(57) + 0.15;
  // zone du « 20/20 » sur la feuille (texture u 0.31..1.05, v 0.8..0.9)
  const pt = (u, v) => V((u - 0.5) * 0.3, 0.792, -2.75 + (v - 0.5) * 0.41);
  return { scene, cam: newCam(40), update(t, dur) {
    const w = clamp((t - tW0) / (tW1 - tW0)); S.userData.set(w);
    idle(P, t); blink(P, t, 3.0, 0.3);
    const writing = w > 0 && w < 1;
    const u = lerp(0.36, 0.96, w), v = 0.83 + (writing ? Math.sin(t * 45) * 0.025 : -0.03);
    const tip = pt(u, v); if (!writing) tip.y += 0.03;
    const dir = V(-0.45, 0.85, -0.3).normalize();
    pointAt(pen, tip, dir);
    ik(P, 'R', tip.clone().add(dir.clone().multiplyScalar(0.19)), [-0.7, -0.6, 0.2], 'I');
    ik(P, 'L', V(0.35, 0.83, -2.85), [0.6, -0.5, -0.3], 'I');
    P.body.rotation.x = 0.08;
    P.head.rotation.set(0.45, 0, 0); look(P, 0, -0.8); faceSet(P, { brow: -0.004, mouthW: 0.8, mouthH: 0.4 });
    const k = t / dur;
    aim(this.cam, [lerp(0.5, 0.35, k), lerp(1.55, 1.5, k), lerp(-1.3, -1.5, ease(k))], [0.0, 1.04, -2.95]);
  } };
} });

// J1 — si tu as vingt sur vingt
SCENES.push({ from: T(64), to: T(70), build() {
  const scene = new THREE.Scene(); const R = classroom(scene);
  const kids = seatKids(scene, R); const Hk = kids[4]; Hk.s.visible = false;
  stand(Hk.P); Hk.P.root.position.set(0, 0, 0.75);
  const S = sheet(true, '20/20', 1.4); scene.add(S); kids[1].P.root.visible = false;
  const spark = puffs(14, mat(0xfff3a0, { em: 0xffe066, ei: 2 }), 13); scene.add(spark);
  return { scene, cam: newCam(42), update(t, dur) {
    kids.forEach((K) => { if (K === Hk) return; idle(K.P, t + K.seed); kidDesk(K, 'J1'); K.P.head.rotation.set(0.05, clamp(-K.d.x * 0.6, -0.8, 0.8), 0); faceSet(K.P, { brow: 0.02, mouthW: 0.8, mouthH: 1.8 }); look(K.P, 0, 0.2); });
    const P = Hk.P; idle(P, t);
    const up = backOut(clamp(t / 0.35));
    const c = local(P, 0, lerp(0.95, 1.22, up), 0.34);
    S.position.copy(c); S.rotation.set(0, PI, 0);
    ik(P, 'L', c.clone().add(V(-0.22, -0.05, 0.0)), [0.6, -0.5, 0.2], 'J1');
    ik(P, 'R', c.clone().add(V(0.22, -0.05, 0.0)), [-0.6, -0.5, 0.2], 'J1');
    P.head.rotation.set(-0.1, 0, 0); look(P, 0, 0.3); faceSet(P, { brow: 0.015, mouthW: 1.4, mouthH: 1.6 }); for (const e of P.eyes) e.scale.y = 0.5;
    spark.userData.items.forEach(({ x: p, r }) => { const per = 0.9, a = ((t + r[0] * per) % per) / per; p.position.copy(c).add(V((r[1] - 0.5) * 0.9, (r[2] - 0.5) * 0.8 + a * 0.2, -0.05)); p.scale.setScalar(0.02 * Math.sin(a * PI)); });
    const k = t / dur;
    aim(this.cam, [lerp(0.15, 0.05, k), lerp(1.6, 1.65, k), lerp(-1.25, -0.95, ease(k))], [0, 1.4, 0.75]);
  } };
} });

// J2 — le PSG et le Real Madrid se battent pour te recruter (tir à la corde)
SCENES.push({ from: T(70), to: T(82), build() {
  const scene = new THREE.Scene(); courtyard(scene);
  const P = person(HERO); scene.add(P.root);
  const A = makePSG(); scene.add(A.root); const B = makeReal(); scene.add(B.root);
  return { scene, cam: newCam(42), update(t, dur) {
    const sway = Math.sin(t * 2 * PI * 0.9) * 0.14 + Math.sin(t * 7) * 0.02;
    P.root.position.set(sway, 0, -0.4); P.root.rotation.y = 0;
    idle(P, t); blink(P, t, 2.6, 0.1);
    // bras écartés, le héros est tiraillé
    P.shL.rotation.set(0, 0, 1.3); P.elL.rotation.set(0, 0, 0); P.shR.rotation.set(0, 0, -1.3); P.elR.rotation.set(0, 0, 0);
    P.hipL.rotation.z = 0.25 + sway * 0.6; P.hipR.rotation.z = -0.25 + sway * 0.6; P.body.rotation.z = -sway * 0.5;
    P.head.rotation.set(0, 0, sway * 0.8); faceSet(P, { brow: 0.02, browTilt: -0.15, mouthW: 1.0, mouthH: 2.4 + Math.sin(t * 9) * 0.3 }); look(P, Math.sin(t * 3) * 0.7, 0);
    P.root.updateMatrixWorld(true);
    const hl = wp(P.handL), hr = wp(P.handR);
    // PSG à gauche de l'écran (côté main droite du héros), Real à droite
    for (const [O, h, s] of [[A, hr, -1], [B, hl, 1]]) {
      O.root.position.set(h.x + s * 0.31, 0, -0.4); O.root.rotation.y = -s * PI / 2;
      O.body.rotation.x = -0.12 - 0.05 * Math.abs(sway); idle(O, t);
      ik(O, 'L', h.clone().add(V(0, 0.0, 0.035)), [0.5, -0.8, 0.3], 'J2');
      ik(O, 'R', h.clone().add(V(0, 0.0, -0.035)), [-0.5, -0.8, 0.3], 'J2');
      O.hipL.rotation.x = 0.3; O.hipR.rotation.x = -0.25;
      O.head.rotation.set(-0.1, 0, 0); faceSet(O, { brow: 0.01, browTilt: -0.2, mouthW: 1.2, mouthH: 0.8 }); look(O, 0, 0);
    }
    const k = t / dur;
    aim(this.cam, [lerp(2.9, 2.5, k), lerp(1.9, 1.8, k), lerp(5.6, 4.9, ease(k))], [0, 1.15, -0.4]);
  } };
} });

// K — la trousse remporte la Ligue des champions
SCENES.push({ from: T(82), to: END, build() {
  const scene = new THREE.Scene(); galaStage(scene);
  const X = trousse(); X.root.position.set(0, 0.65, -0.6); X.root.scale.setScalar(1.25); scene.add(X.root);
  const cup = bigEars(); cup.scale.setScalar(1.1); scene.add(cup);
  const M = makeMacron(); M.root.position.set(-0.92, 0.3, -1.35); M.root.rotation.y = 0.35; scene.add(M.root);
  const Pu = makePoutine(); Pu.root.position.set(0.92, 0.3, -1.35); Pu.root.rotation.y = -0.35; scene.add(Pu.root);
  const conf = confetti(scene, 240, [5, 3], -0.6, T(87) - T(82) - 0.1);
  const tUp = T(87) - T(82) - 0.15;
  return { scene, cam: newCam(42), update(t, dur) {
    const lift = smooth(tUp - 0.3, tUp + 0.1, t);
    const b = Math.abs(Math.sin(t * 2 * PI * 1.1));
    X.body.position.y = b * 0.05; X.body.rotation.z = Math.sin(t * 2 * PI * 0.55) * 0.06;
    X.armL.rotation.set(0, 0, lerp(0.5, 2.75, lift)); X.armR.rotation.set(0, 0, -lerp(0.5, 2.75, lift));
    X.mouth.scale.set(1.3, lerp(0.6, 1.3, lift), 0.35); for (const e of X.eyes) e.scale.y = lift > 0.5 ? 0.4 : (((t + 0.3) % 2.4) > 2.28 ? 0.12 : 1);
    X.root.updateMatrixWorld(true);
    const mid = wp(X.handL).add(wp(X.handR)).multiplyScalar(0.5);
    const rest = V(0.55, 0.65, -0.05);
    cup.position.copy(rest.clone().lerp(mid.add(V(0, -0.05, 0)), smooth(tUp - 0.3, tUp, t)));
    cup.rotation.y = t * 0.8; cup.userData.mat.emissive = new THREE.Color(0x3a3a50); cup.userData.mat.emissiveIntensity = 0.4 + 0.4 * Math.max(0, Math.sin(t * 5));
    for (const O of [M, Pu]) {
      idle(O, t); O.root.updateMatrixWorld(true);
      const clap = 0.06 + 0.06 * Math.abs(Math.sin(t * 8.5)) * smooth(tUp - 0.2, tUp, t);
      ik(O, 'L', local(O, clap, 1.28, 0.33), [0.8, -0.5, -0.2], 'K'); ik(O, 'R', local(O, -clap, 1.28, 0.33), [-0.8, -0.5, -0.2], 'K');
      faceSet(O, { brow: 0.01, mouthW: 1.3, mouthH: 1.3 }); look(O, O === M ? 0.5 : -0.5, 0.1); blink(O, t, 2.5, O === M ? 0 : 1);
    }
    conf(t);
    const k = t / dur;
    aim(this.cam, [0, lerp(1.65, 1.75, k), lerp(4.8, 4.0, ease(k))], [0, lerp(1.2, 1.4, ease(k)), -0.6]);
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['qcm', 'a', 'classe', 'crier', 'gommer', 'erreur', 'lettre', 'tête', 'prof', 'réveil', 'macron', 'trottinette', 'copies', 'poutine', 'stylo', 'rouge', 'vingt', 'psg', 'real madrid', 'recruter', 'trousse', 'ligue', 'champions']);
// sous-titres : un mot trop bref est fusionné avec le suivant (« Real Madrid »)
const CAPS = [];
for (let i = 0; i < WORDS.length; i++) {
  const w = WORDS[i];
  if (w.clip) { CAPS.push({ w: w.w, start: w.start, end: w.end, clip: true }); continue; }
  const nx = WORDS[i + 1];
  if (nx && !nx.clip && nx.line === w.line && nx.start - w.start < 0.1) { CAPS.push({ w: `${w.w} ${nx.w}`, start: w.start, end: nx.end }); i++; continue; }
  CAPS.push({ w: w.w, start: w.start, end: w.end });
}
function caption(t) {
  let idx = -1;
  for (let i = 0; i < CAPS.length; i++) if (CAPS[i].start <= t + 0.02) idx = i;
  const last = CAPS[CAPS.length - 1];
  if (idx < 0 || t > last.end + 0.6) { capEl.textContent = ''; return; }
  const C = CAPS[idx];
  const w = C.w.replace(/[.,!?;:«»]+$/, '').replace(/\s+$/, '');
  if (!w) { capEl.textContent = ''; return; }
  capEl.textContent = C.clip ? C.w : w;
  capEl.className = C.clip || HL.has(w.toLowerCase()) ? 'hl' : '';
  const age = t - C.start;
  if (C.clip) { const s = 1.05 + 0.08 * Math.abs(Math.sin(age * 14)); capEl.style.transform = `scale(${s}) rotate(${Math.sin(age * 23) * 4}deg)`; return; }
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
