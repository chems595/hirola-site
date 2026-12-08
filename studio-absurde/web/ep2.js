// Épisode 2 — « le sapin qui danse Allô doudou » → Ballon d'Or.
// Rendu image par image, piloté par window.renderAt(t). Tout est fonction pure du temps.
import * as THREE from 'three';
import {
  PI, clamp, lerp, ease, easeOut, easeIn, backOut, smooth, rand, noise1, mat, mesh, group, box, sph, cyl, cap, rbox,
  canvasTex, skyTex, labelTex, lights, person, pose, idle, blink, look, puffs, house, tree, lamppost,
} from './lib.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);
await document.fonts.load('900 60px Mont');

const BUILD = new URLSearchParams(location.search).get('build') || 'build/ep2';
const TIMING = await fetch(`/${BUILD}/timing.json`).then((r) => r.json());
const WORDS = TIMING.words;
const T = (i) => WORDS[i].start;
const END = TIMING.duration + 1.3;

const newCam = (fov = 42) => new THREE.PerspectiveCamera(fov, W / H, 0.05, 300);
const aim = (cam, p, l) => { cam.position.set(...p); cam.lookAt(new THREE.Vector3(...l)); };
function shake(cam, t, amt) { cam.position.x += noise1(t * 9, 1) * amt; cam.position.y += noise1(t * 9, 7) * amt; cam.rotation.z += noise1(t * 7, 3) * amt * 0.3; }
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
const handPos = (P, side) => wp(P['hand' + side]).add(V(0, -0.03, 0));
const local = (P, x, y, z) => { P.root.updateMatrixWorld(true); return P.root.localToWorld(V(x, y, z)); };

function faceSet(P, { brow = 0, mouthW = 1, mouthH = 1, browTilt = 0 }) {
  P.browL.position.y = 0.085 + brow; P.browR.position.y = 0.085 + brow;
  P.browL.rotation.z = -0.08 - browTilt; P.browR.rotation.z = 0.08 + browTilt;
  P.mouth.scale.set(1.25 * mouthW, 0.3 * mouthH, 0.5);
}
// bouche qui parle (pseudo-syllabes)
const talk = (t, seed = 0) => Math.max(0, Math.sin(t * 17 + seed) * 0.6 + Math.sin(t * 29 + seed * 2) * 0.4);

// ================= personnages =================
const HERO = { shirt: 0xf97316, pants: 0x27406b, hair: 'short', hairC: 0x3b2416, shoes: 0xf4f4f5, collar: 0xf97316 };
const AGENT = { shirt: 0x1f2937, pants: 0x1f2937, hair: 'short', hairC: 0x3b2416, shoes: 0x111111, collar: 0xffffff };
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

// ---- sapin vivant ----
function xmasTree() {
  const root = new THREE.Group(); const P = { root };
  const body = group(root); P.body = body;
  const cones = [[0.55, 0.78, 0.95], [1.06, 0.62, 0.85], [1.5, 0.46, 0.72], [1.88, 0.3, 0.6]];
  const greens = [0x1f7a45, 0x238a4d, 0x2a9a56, 0x31a85e];
  cones.forEach(([y, r, h], i) => body.add(mesh(new THREE.ConeGeometry(r, h, 10, 2), mat(greens[i], { flat: true, r: 0.8 }), [0, y, 0])));
  const coneR = (y) => Math.max(0, ...cones.map(([cy, r, h]) => (y >= cy - h / 2 && y <= cy + h / 2 ? (r * (cy + h / 2 - y)) / h : 0)));
  root.add(mesh(cyl(0.22, 0.18, 0.28, 20), mat(0xc0392b, { r: 0.5 }), [0, 0.0, 0])); // pot (ne danse pas)
  body.add(mesh(cyl(0.07, 0.08, 0.25, 10), mat(0x6b4226), [0, 0.12, 0]));
  root.children[root.children.length - 1].position.y = 0.0;
  // étoile
  const st = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + PI / 2, r = i % 2 ? 0.07 : 0.16; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  P.star = mesh(new THREE.ExtrudeGeometry(st, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2 }), mat(0xffd34d, { em: 0xffb800, ei: 0.8, r: 0.3, m: 0.4, unique: true }), [0, 2.3, -0.02]);
  body.add(P.star);
  // boules (évite la zone du visage, devant)
  const cols = [0xe11d48, 0xfacc15, 0x3b82f6, 0xf8fafc, 0xa855f7];
  let n = 0;
  for (let i = 0; i < 40 && n < 22; i++) {
    const y = 0.25 + rand(i * 3.3) * 1.75, a = rand(i * 7.1) * PI * 2;
    if (Math.cos(a - PI / 2) > 0.55 && y > 0.62 && y < 1.2) continue; // visage
    const r = coneR(y) * 0.92; if (r < 0.08) continue;
    body.add(mesh(sph(0.045, 14, 10), mat(cols[n % 5], { r: 0.2, m: 0.3 }), [Math.cos(a) * r, y - 0.05, Math.sin(a) * r])); n++;
  }
  // guirlande lumineuse en spirale
  P.lights = [];
  for (let i = 0; i < 46; i++) {
    const u = i / 46, y = 0.2 + u * 1.85, a = u * PI * 7;
    if (Math.sin(a) > 0.5 && y > 0.62 && y < 1.2) continue;
    const r = coneR(y) * 0.98; if (r < 0.05) continue;
    const l = mesh(sph(0.022, 8, 6), mat([0xfff1a8, 0xff6b6b, 0x7dd3fc][i % 3], { em: [0xffe066, 0xff3b3b, 0x38bdf8][i % 3], ei: 1.5, unique: true }), [Math.cos(a) * r, y, Math.sin(a) * r]);
    l.castShadow = false; body.add(l); P.lights.push(l);
  }
  // visage
  const face = group(body, [0, 0.95, 0]); P.face = face;
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = group(face, [0.12 * s, 0.08, coneR(1.03) + 0.01]);
    e.add(mesh(sph(0.085, 20, 14), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.15, 0.5]));
    const pu = mesh(sph(0.036, 14, 10), mat(0x111111, { r: 0.1 }), [0, -0.005, 0.03]); e.add(pu); e.userData.pupil = pu;
    e.add(mesh(sph(0.011, 8, 6), mat(0xffffff, { em: 0xffffff, ei: 1 }), [0.015, 0.02, 0.045]));
    P.eyes.push(e);
  }
  P.mouth = mesh(sph(0.07, 20, 12), mat(0x3b0d12, { r: 0.4 }), [0, -0.1, coneR(0.85) + 0.015], [0, 0, 0], [1.2, 0.5, 0.35]); face.add(P.mouth);
  // bras-branches
  for (const s of [1, -1]) {
    const sh = group(body, [0.45 * s, 0.95, 0.05]); sh.rotation.order = 'YXZ';
    sh.add(mesh(cyl(0.028, 0.034, 0.42, 8), mat(0x6b4226), [0, -0.21, 0]));
    sh.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 7), mat(0x2a9a56, { flat: true }), [0.05 * s, -0.2, 0], [0, 0, 2.0 * s]));
    const hand = group(sh, [0, -0.44, 0]);
    hand.add(mesh(new THREE.IcosahedronGeometry(0.075, 1), mat(0x31a85e, { flat: true })));
    P[s > 0 ? 'armL' : 'armR'] = sh; P[s > 0 ? 'handL' : 'handR'] = hand;
  }
  return P;
}
// pose de danse « Allô doudou » : appel imaginaire puis « paw paw »
function treeDance(P, t, mode = 'groove') {
  const beat = t * 2 * PI * 2.05;
  const bounce = Math.abs(Math.sin(beat / 2));
  P.body.position.y = bounce * 0.07;
  P.body.scale.set(1 + (1 - bounce) * 0.04, 1 - (1 - bounce) * 0.05, 1 + (1 - bounce) * 0.04);
  P.body.rotation.z = Math.sin(beat / 2) * 0.07;
  P.star.rotation.y = t * 2.5;
  P.lights.forEach((l, i) => { l.material.emissiveIntensity = 0.7 + 1.1 * (0.5 + 0.5 * Math.sin(t * 6 + i * 1.7)); });
  for (const e of P.eyes) e.scale.y = ((t + 0.3) % 2.4) > 2.28 ? 0.12 : 1;
  if (mode === 'groove') {
    P.armL.rotation.set(Math.sin(beat / 2) * 0.5, 0, 0.5 + Math.sin(beat) * 0.15);
    P.armR.rotation.set(-Math.sin(beat / 2) * 0.5, 0, -0.5 - Math.sin(beat) * 0.15);
    P.mouth.scale.set(1.2, 0.5, 0.35);
  } else if (mode === 'allo') {
    P.armR.rotation.set(-0.3, 0, -2.75); // main à « l'oreille »
    P.armL.rotation.set(0, 0, 0.45 + Math.sin(beat) * 0.1);
    P.body.rotation.z = -0.1;
    P.mouth.scale.set(0.9, 0.9 + talk(t) * 0.6, 0.35);
  } else if (mode === 'paw') {
    const k = Math.sin(beat);
    P.armL.rotation.set(-1.1 - Math.max(0, k) * 0.6, 0, 0.35);
    P.armR.rotation.set(-1.1 - Math.max(0, -k) * 0.6, 0, -0.35);
    P.mouth.scale.set(1.3, 0.9, 0.35);
  } else if (mode === 'trophy') {
    P.armL.rotation.set(0, 0, 2.55); P.armR.rotation.set(0, 0, -2.55);
    P.mouth.scale.set(1.35, 1.1, 0.35);
  }
}

// ---- banane (téléphone) ----
function banana() {
  const g = new THREE.Group(); const P = { g };
  const curve = new THREE.QuadraticBezierCurve3(V(0, 0.11, 0), V(0.045, 0, 0), V(0, -0.11, 0));
  const yel = mat(0xf7d038, { r: 0.55 });
  const tube = new THREE.TubeGeometry(curve, 24, 0.026, 12, false);
  // effilé : on resserre les extrémités
  const pos = tube.attributes.position; const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const v = V(pos.getX(i), pos.getY(i), pos.getZ(i)); const u = clamp((0.11 - v.y) / 0.22);
    curve.getPoint(u, c); const k = 0.55 + 0.45 * Math.sin(u * PI);
    v.sub(c).multiplyScalar(k).add(c); pos.setXYZ(i, v.x, v.y, v.z);
  }
  tube.computeVertexNormals();
  P.skin = mesh(tube, yel); g.add(P.skin);
  g.add(mesh(cyl(0.008, 0.012, 0.035, 8), mat(0x6b4f1d), [-0.002, 0.125, 0]));
  g.add(mesh(sph(0.01, 8, 6), mat(0x3b2a10), [0, -0.112, 0]));
  return P;
}
// banane qui s'épluche : 3 pétales de peau autour d'un fruit crème
function peelBanana() {
  const g = new THREE.Group(); const P = { g, petals: [] };
  g.add(mesh(cap(0.022, 0.17, 10), mat(0xf6ecc4, { r: 0.7 }), [0, 0.0, 0]));
  g.add(mesh(cyl(0.026, 0.024, 0.08, 12), mat(0xf7d038, { r: 0.55 }), [0, -0.09, 0]));
  for (let i = 0; i < 3; i++) {
    const piv = group(g, [0, -0.05, 0], [0, (i / 3) * PI * 2, 0]);
    const petal = mesh(new THREE.CylinderGeometry(0.027, 0.026, 0.2, 10, 1, true, -PI / 3, (PI * 2) / 3), mat(0xf7d038, { r: 0.55, side: THREE.DoubleSide }), [0, 0.1, 0]);
    piv.add(petal); P.petals.push(piv);
  }
  g.add(mesh(cyl(0.008, 0.012, 0.03, 8), mat(0x6b4f1d), [0, 0.16, 0]));
  return P;
}

function santaHat() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.ConeGeometry(0.13, 0.3, 20), mat(0xd61f2c, { r: 0.7 }), [0, 0.17, 0], [0, 0, -0.25]));
  g.add(mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 24), mat(0xfafafa, { r: 1 }), [0, 0.03, 0], [PI / 2, 0, 0]));
  g.add(mesh(sph(0.045, 12, 10), mat(0xfafafa, { r: 1 }), [0.08, 0.3, 0]));
  return g;
}
function radiator() {
  const P = { g: new THREE.Group() }; const g = P.g;
  const m = mat(0xf1f5f9, { r: 0.35 });
  for (let i = 0; i < 9; i++) g.add(mesh(rbox(0.075, 0.7, 0.1, 0.03), m, [-0.36 + i * 0.09, 0.5, 0]));
  g.add(mesh(cyl(0.02, 0.02, 0.86, 10), m, [0, 0.82, 0], [0, 0, PI / 2]));
  g.add(mesh(cyl(0.02, 0.02, 0.86, 10), m, [0, 0.18, 0], [0, 0, PI / 2]));
  g.add(mesh(cyl(0.03, 0.03, 0.06, 12), mat(0xcbd5e1, { m: 0.6, r: 0.3 }), [0.46, 0.25, 0], [0, 0, PI / 2]));
  const face = group(g, [0, 0.58, 0.055]); P.face = face;
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(face, [0.12 * s, 0.05, 0]); e.add(mesh(sph(0.032, 14, 10), mat(0x111111, { r: 0.2 }), [0, 0, 0], [0, 0, 0], [1, 1.2, 0.4])); e.add(mesh(sph(0.009, 8, 6), mat(0xffffff, { em: 0xffffff, ei: 1 }), [0.008, 0.012, 0.012])); P.eyes.push(e); }
  P.smile = mesh(new THREE.TorusGeometry(0.05, 0.011, 8, 20, PI), mat(0x111111), [0, -0.04, 0.012], [0, 0, PI]); face.add(P.smile);
  P.cheeks = [1, -1].map((s) => { const c = mesh(sph(0.03, 10, 8), mat(0xff7aa2, { op: 0, unique: true }), [0.19 * s, -0.02, 0.008], [0, 0, 0], [1, 0.6, 0.3]); face.add(c); return c; });
  return P;
}
function adventCalendar() {
  const tex = canvasTex(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b91c1c'); gr.addColorStop(1, '#7f1d1d'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fde68a'; g.font = '900 44px Mont'; g.textAlign = 'center'; g.fillText('CALENDRIER', w / 2, 62); g.font = '800 30px Mont'; g.fillText("DE L'AVENT", w / 2, 98);
    const nums = [7, 19, 3, 24, 11, 15, 1, 22, 9, 14, 5, 20, 17, 2, 12, 23, 8, 18, 4, 13, 21, 6, 16, 10];
    for (let i = 0; i < 24; i++) { const x = 30 + (i % 4) * 116, y = 120 + Math.floor(i / 4) * 84; g.fillStyle = i % 3 ? '#fef3c7' : '#dcfce7'; g.fillRect(x, y, 104, 72); g.strokeStyle = '#78350f'; g.lineWidth = 3; g.strokeRect(x, y, 104, 72); g.fillStyle = '#7f1d1d'; g.font = '900 38px Mont'; g.fillText(String(nums[i]), x + 52, y + 50); }
  });
  const side = mat(0x991b1b);
  const m = new THREE.Mesh(box(0.34, 0.42, 0.045), [side, side, side, side, mat(0xffffff, { map: tex, r: 0.6 }), side]);
  m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}

// ---- pingouin ----
function penguin(o = {}) {
  const root = new THREE.Group(); const P = { root };
  const body = group(root); P.body = body;
  const black = mat(0x1e2533, { r: 0.45 }), white = mat(0xf8fafc, { r: 0.6 }), orange = mat(0xf59e0b, { r: 0.4 });
  body.add(mesh(sph(0.36, 32, 24), black, [0, 0.62, 0], [0, 0, 0], [1, 1.45, 0.92]));
  P.belly = mesh(sph(0.33, 32, 24), white, [0, 0.58, 0.075], [0, 0, 0], [0.9, 1.35, 0.85]); body.add(P.belly);
  const head = group(body, [0, 1.13, 0.02]); P.head = head;
  head.add(mesh(sph(0.2, 28, 20), black, [0, 0, 0], [0, 0, 0], [1, 0.95, 0.95]));
  for (const s of [1, -1]) head.add(mesh(sph(0.07, 14, 10), mat(0xfbbf24, { r: 0.5 }), [0.15 * s, -0.07, 0.03], [0, 0, 0], [0.5, 1, 1]));
  head.add(mesh(new THREE.ConeGeometry(0.045, 0.15, 14), orange, [0, -0.03, 0.24], [PI / 2, 0, 0], [1, 1, 0.8]));
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = group(head, [0.075 * s, 0.045, 0.155]);
    e.add(mesh(sph(0.05, 16, 12), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.1, 0.55]));
    const pu = mesh(sph(0.026, 12, 10), mat(0x0b0b0b, { r: 0.1 }), [0, 0, 0.022]); e.add(pu); e.userData.pupil = pu;
    e.add(mesh(sph(0.008, 8, 6), mat(0xffffff, { em: 0xffffff, ei: 1 }), [0.01, 0.012, 0.034]));
    P.eyes.push(e);
  }
  for (const s of [1, -1]) {
    const f = group(body, [0.31 * s, 0.86, 0.0]); f.rotation.order = 'YXZ'; f.rotation.z = 0.15 * s;
    f.add(mesh(sph(0.2, 18, 12), black, [0.02 * s, -0.22, 0], [0, 0, 0], [0.22, 1.25, 0.5]));
    P[s > 0 ? 'flipL' : 'flipR'] = f; P[s > 0 ? 'tipL' : 'tipR'] = group(f, [0.02 * s, -0.42, 0]);
  }
  for (const s of [1, -1]) { const ft = mesh(sph(0.09, 14, 10), orange, [0.12 * s, 0.035, 0.1], [0, 0, 0], [0.75, 0.35, 1.3]); root.add(ft); P[s > 0 ? 'footL' : 'footR'] = ft; }
  if (o.jersey) {
    const tex = canvasTex(1024, 512, (g, w, h) => {
      g.fillStyle = '#16244d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d61f2c'; g.fillRect(200, 0, 112, h); g.fillStyle = '#ffffff'; g.fillRect(192, 0, 8, h); g.fillRect(312, 0, 8, h);
      g.fillStyle = '#ffffff'; g.font = '900 120px Mont'; g.textAlign = 'center'; g.fillText('67', 768, 300);
    });
    const shell = mesh(sph(0.37, 40, 28), mat(0xffffff, { map: tex, r: 0.6 }), [0, 0.6, 0.02], [0, 0, 0], [1.02, 1.25, 0.98]);
    body.add(shell); P.belly.visible = false;
    body.add(mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24), white, [0, 0.98, 0.04], [PI / 2 + 0.2, 0, 0]));
  }
  return P;
}
function waddle(P, t, moving) {
  const ph = t * 9;
  P.body.rotation.z = moving ? Math.sin(ph) * 0.12 : 0;
  P.footL.position.y = 0.035 + (moving ? Math.max(0, Math.sin(ph)) * 0.05 : 0);
  P.footR.position.y = 0.035 + (moving ? Math.max(0, -Math.sin(ph)) * 0.05 : 0);
}

// ================= décors =================
function livingRoom(scene) {
  scene.background = new THREE.Color(0x2a1d2e);
  const wood = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a8713f' : '#9c6838'; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, i * 64, w, 2); for (let k = 0; k < 3; k++) g.fillRect((i * 197 + k * 151) % 512, i * 64, 2, 64); } }, [5, 5]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: wood, r: 0.45 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const paper = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f3e2c7'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9d3b0'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 26, h); g.fillStyle = '#c9a46b'; for (let x = 13; x < w; x += 64) for (let y = 16; y < h; y += 64) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }, [8, 2.4]);
  const wallM = mat(0xffffff, { map: paper, r: 0.9 });
  scene.add(mesh(new THREE.PlaneGeometry(14, 4.2), wallM, [0, 2.1, -2.2]));
  scene.add(mesh(new THREE.PlaneGeometry(8, 4.2), wallM, [-3.8, 2.1, 1.8], [0, PI / 2, 0]));
  scene.add(mesh(box(14, 0.14, 0.04), mat(0xfaf5ec), [0, 0.07, -2.18]));
  // tapis
  scene.add(mesh(cyl(1.6, 1.6, 0.015, 48), mat(0x9f2d3a, { r: 1 }), [0.3, 0.008, -0.3]));
  scene.add(mesh(new THREE.TorusGeometry(1.45, 0.03, 6, 64), mat(0xf2c66d, { r: 1 }), [0.3, 0.017, -0.3], [PI / 2, 0, 0]));
  // cheminée
  const fp = group(scene, [-1.9, 0, -2.0]);
  const brick = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e9e3d7'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 32; x < w; x += 64) { g.fillStyle = ['#b4533d', '#a8473a', '#bf5f45'][(x + y) % 3 === 0 ? 0 : (x + y) % 2]; g.fillRect(x + 3, y + 3, 58, 26); } }, [2, 2]);
  fp.add(mesh(box(1.5, 1.15, 0.36), mat(0xffffff, { map: brick, r: 0.9 }), [0, 0.575, 0]));
  fp.add(mesh(box(1.75, 0.08, 0.46), mat(0xf5efe6, { r: 0.5 }), [0, 1.19, 0.03]));
  fp.add(mesh(box(0.8, 0.6, 0.05), mat(0x140c08), [0, 0.38, 0.17]));
  const fire = group(fp, [0, 0.12, 0.12]); fp.userData.fire = fire;
  for (let i = 0; i < 5; i++) { const f = mesh(new THREE.ConeGeometry(0.08 + rand(i) * 0.05, 0.3 + rand(i + 3) * 0.15, 8), mat(i % 2 ? 0xffb020 : 0xff6a00, { em: i % 2 ? 0xffa000 : 0xff4a00, ei: 2, unique: true }), [-0.2 + i * 0.1, 0.15, 0]); f.castShadow = false; fire.add(f); }
  for (let i = 0; i < 3; i++) { const st = group(fp, [-0.5 + i * 0.5, 1.12, 0.22]); st.add(mesh(rbox(0.16, 0.3, 0.06, 0.02), mat([0xd61f2c, 0x15803d, 0xd61f2c][i]), [0, -0.17, 0])); st.add(mesh(box(0.2, 0.07, 0.07), mat(0xfafafa, { r: 1 }), [0, -0.01, 0])); st.add(mesh(rbox(0.15, 0.08, 0.06, 0.02), mat([0xd61f2c, 0x15803d, 0xd61f2c][i]), [0.06, -0.31, 0])); }
  const fl = new THREE.PointLight(0xff8a3d, 6, 6, 1.6); fl.position.set(-1.9, 0.5, -1.5); scene.add(fl); fp.userData.light = fl;
  // fenêtre de nuit enneigée
  const win = group(scene, [0.1, 1.85, -2.18]);
  const night = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0f1f4a'); gr.addColorStop(1, '#3b4f8f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#e8f0ff'; g.beginPath(); g.ellipse(128, 270, 200, 70, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc((i * 73) % w, (i * 151) % h, 1.5 + (i % 3), 0, 7); g.fill(); } g.fillStyle = '#fef3c7'; g.beginPath(); g.arc(200, 50, 18, 0, 7); g.fill(); });
  win.add(mesh(new THREE.PlaneGeometry(1.1, 1.0), mat(0xffffff, { map: night, em: 0xffffff, ei: 0.5 }), [0, 0, 0.005]));
  const fr = mat(0xfaf5ec, { r: 0.4 });
  for (const [x, y, w, h] of [[0, 0.52, 1.22, 0.06], [0, -0.52, 1.28, 0.08], [-0.58, 0, 0.06, 1.1], [0.58, 0, 0.06, 1.1], [0, 0, 0.03, 1.0], [0, 0, 1.1, 0.03]]) win.add(mesh(box(w, h, 0.05), fr, [x, y, 0.03]));
  // guirlande au-dessus de la fenêtre
  for (let i = 0; i < 14; i++) { const x = -0.75 + i * (1.5 / 13); const l = mesh(sph(0.025, 8, 6), mat([0xfff1a8, 0xff6b6b, 0x86efac][i % 3], { em: [0xffe066, 0xff3b3b, 0x4ade80][i % 3], ei: 1.6 }), [0.1 + x, 2.5 - Math.sin((i / 13) * PI) * 0.12, -2.15]); l.castShadow = false; scene.add(l); }
  // cadre
  scene.add(mesh(box(0.6, 0.45, 0.04), mat(0x6b4226), [-1.9, 2.0, -2.17]));
  scene.add(mesh(new THREE.PlaneGeometry(0.5, 0.35), mat(0xffffff, { map: canvasTex(128, 96, (g, w, h) => { g.fillStyle = '#7dd3fc'; g.fillRect(0, 0, w, h); g.fillStyle = '#16a34a'; g.beginPath(); g.moveTo(0, h); g.lineTo(40, 40); g.lineTo(80, h); g.fill(); g.fillStyle = '#15803d'; g.beginPath(); g.moveTo(50, h); g.lineTo(95, 30); g.lineTo(128, h); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 50); g.lineTo(40, 40); g.lineTo(48, 50); g.fill(); }) }), [-1.9, 2.0, -2.145]));
  // canapé
  const sofa = group(scene, [-2.9, 0, 0.2], [0, PI / 2, 0]); const sc = mat(0x2f6f73, { r: 0.85 });
  sofa.add(mesh(rbox(1.9, 0.42, 0.85, 0.08), sc, [0, 0.3, 0])); sofa.add(mesh(rbox(1.9, 0.55, 0.22, 0.08), sc, [0, 0.7, -0.33]));
  for (const s of [1, -1]) sofa.add(mesh(rbox(0.2, 0.62, 0.85, 0.08), sc, [0.95 * s, 0.4, 0]));
  sofa.add(mesh(rbox(0.38, 0.3, 0.12, 0.05), mat(0xf2c66d), [-0.5, 0.65, -0.2], [0.2, 0, 0.1]));
  // cadeaux
  const gifts = [[0.55, -1.05, 0.34, 0x2563eb, 0xfacc15], [1.4, -1.0, 0.28, 0xdb2777, 0xffffff], [1.72, -1.55, 0.42, 0x16a34a, 0xef4444], [0.4, -1.6, 0.26, 0xf59e0b, 0x7c3aed]];
  for (const [x, z, s, c, r] of gifts) { const g = group(scene, [x, 0, z], [0, x * 1.3, 0]); g.add(mesh(box(s, s * 0.8, s), mat(c, { r: 0.5 }), [0, s * 0.4, 0])); g.add(mesh(box(s + 0.01, s * 0.8 + 0.01, 0.05), mat(r), [0, s * 0.4, 0])); g.add(mesh(box(0.05, s * 0.8 + 0.01, s + 0.01), mat(r), [0, s * 0.4, 0])); g.add(mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12), mat(r), [0.03, s * 0.8 + 0.03, 0], [0, 0.5, 0])); g.add(mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12), mat(r), [-0.03, s * 0.8 + 0.03, 0], [0, -0.5, 0])); }
  const sun = lights(scene, { sun: [2.2, 5.5, 4.5], int: 1.7, hemi: 0.85, sky: 0xffe9cf, ground: 0x6b4a3a, size: 4.5, target: [0, 0.8, -1], warm: 0xffe2bd });
  const tl = new THREE.PointLight(0xffc970, 1.6, 5, 1.6); tl.position.set(1.0, 2.6, 0.4); scene.add(tl);
  return { fp };
}
function snowyStreet(scene) {
  scene.background = skyTex('#0e1a45', '#c58fb3', '#3c4f96');
  scene.fog = new THREE.Fog(0x55608f, 16, 42);
  scene.add(mesh(new THREE.PlaneGeometry(120, 120), mat(0xeaf1fb, { r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  scene.add(mesh(box(60, 0.02, 2.6), mat(0x9aa6b8, { r: 0.9 }), [0, 0.006, -3.6]));
  scene.add(mesh(box(60, 0.1, 2.4), mat(0xd7e0ec, { r: 0.85 }), [0, 0.05, -0.9]));
  for (let x = -30; x < 30; x += 1.2) scene.add(mesh(box(0.012, 0.105, 2.4), mat(0xbfcadb), [x, 0.052, -0.9]));
  const cols = [[0xf6e7c8, 0x7f1d1d], [0xd9ecff, 0x1e3a8a], [0xffe0e0, 0x9f1239], [0xe3f4d7, 0x14532d], [0xfff1c2, 0x7c2d12]];
  for (let i = -4; i <= 4; i++) {
    const [c, r] = cols[(i + 10) % 5]; const h = house(c, r); h.position.set(i * 4.2, 0, -8.2); scene.add(h);
    h.add(mesh(new THREE.ConeGeometry(2.31, 0.3, 4, 1, true), mat(0xffffff, { r: 1 }), [0, 3.62, 0], [0, PI / 4, 0], [1, 1, 0.82]));
    for (const x of [-0.8]) h.add(mesh(box(0.66, 0.56, 0.02), mat(0xffd48a, { em: 0xffb347, ei: 1.1 }), [x, 1.4, 1.35]));
    for (let k = 0; k < 9; k++) { const l = mesh(sph(0.04, 8, 6), mat([0xff4d4d, 0xffe066, 0x4ade80, 0x60a5fa][k % 4], { em: [0xff2a2a, 0xffd000, 0x22c55e, 0x3b82f6][k % 4], ei: 2 }), [-1.4 + k * 0.35, 2.33 - Math.sin((k / 8) * PI) * 0.12, 1.34]); l.castShadow = false; h.add(l); }
  }
  for (const [x, z, s] of [[-3.2, -5.9, 1.1], [2.6, -6.1, 1.2], [6.8, -5.8, 1], [-7.5, -6, 1.15], [9, 2, 1.3], [-6, 1.5, 1.2]]) { const tr = tree(s, 0x2c6e49); tr.position.set(x, 0, z); scene.add(tr); tr.add(mesh(new THREE.IcosahedronGeometry(0.62, 1), mat(0xffffff, { flat: true }), [0, 2.25, 0], [0, 0, 0], [1, 0.45, 1])); }
  const lp = lamppost(); lp.position.set(-2.3, 0.1, -2.0); scene.add(lp);
  const ll = new THREE.PointLight(0xffd08a, 8, 7, 1.5); ll.position.set(-1.6, 3.2, -2.0); scene.add(ll);
  // bonhomme de neige
  const sm = group(scene, [2.6, 0.1, -1.6]); const sw = mat(0xffffff, { r: 0.9 });
  sm.add(mesh(sph(0.36, 20, 14), sw, [0, 0.33, 0])); sm.add(mesh(sph(0.26, 20, 14), sw, [0, 0.85, 0])); sm.add(mesh(sph(0.18, 20, 14), sw, [0, 1.25, 0]));
  sm.add(mesh(new THREE.ConeGeometry(0.035, 0.18, 10), mat(0xf97316), [0, 1.25, 0.24], [PI / 2, 0, 0]));
  for (const s of [1, -1]) sm.add(mesh(sph(0.025, 8, 6), mat(0x111111), [0.06 * s, 1.31, 0.16]));
  sm.add(mesh(cyl(0.13, 0.13, 0.2, 16), mat(0x111111), [0, 1.48, 0])); sm.add(mesh(cyl(0.2, 0.2, 0.02, 16), mat(0x111111), [0, 1.38, 0]));
  sm.add(mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20), mat(0xd61f2c), [0, 1.07, 0], [PI / 2, 0, 0]));
  lights(scene, { sun: [-5, 9, 6], int: 1.6, hemi: 1.05, sky: 0x9fb4ff, ground: 0xb7c3dd, size: 6, warm: 0xd6e0ff });
}
// flocons (InstancedMesh, positions déterministes)
function snow(scene, n = 260, area = [10, 7, 8], center = [0, 0, 0]) {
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

// ================= scènes =================
const SCENES = [];
const TREE_POS = [1.05, 0, -1.35];

// A — le sapin danse « Allô doudou »
SCENES.push({ from: 0, to: T(15), build() {
  const scene = new THREE.Scene(); const room = livingRoom(scene);
  const cam = newCam(42);
  const X = xmasTree(); X.root.position.set(...TREE_POS); X.root.rotation.y = -0.15; scene.add(X.root);
  const tA = T(10), tP = T(11) + 0.12;
  return { scene, cam, update(t, dur) {
    treeDance(X, t, t < tA - 0.05 ? 'groove' : t < tP ? 'allo' : 'paw');
    room.fp.userData.fire.children.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 13 + i * 2) * 0.18; });
    for (const e of X.eyes) e.userData.pupil.position.x = t > tA - 0.05 && t < tP ? 0.015 : 0;
    const u = t / dur;
    aim(cam, [lerp(0.55, 0.85, ease(u)), lerp(1.3, 1.35, u), lerp(3.9, 3.0, ease(u))], [1.0, lerp(0.95, 1.05, u), -1.35]);
  } };
} });

// B — tout le monde appelle les pompiers avec une banane
SCENES.push({ from: T(15), to: T(27), build() {
  const scene = new THREE.Scene(); livingRoom(scene);
  const cam = newCam(44);
  const X = xmasTree(); X.root.position.set(...TREE_POS); X.root.rotation.y = -0.4; scene.add(X.root);
  const crew = [
    { x: -0.72, z: -0.05, ry: 0.22, o: { shirt: 0x7c3aed, pants: 0x1f2937, hair: 'curly', hairC: 0x1c1410, skin: 0x8d5a3b, collar: 0x7c3aed }, off: 1.1 },
    { x: 0.0, z: 0.25, ry: 0.0, o: HERO, off: 0 },
    { x: 0.72, z: -0.05, ry: -0.22, o: { shirt: 0x0ea5e9, pants: 0x3f3f46, skin: 0xe8b48c, hair: 'bun', hairC: 0xb45309, collar: 0x0ea5e9, skirt: 0x334155 }, off: 2.3 },
  ].map((c) => {
    const P = person(c.o); P.root.position.set(c.x, 0, c.z); P.root.rotation.y = c.ry; scene.add(P.root);
    const B = banana(); P.head.add(B.g); B.g.position.set(-0.165, -0.03, 0.03); B.g.rotation.set(0.25, 0.1, -0.15);
    return { ...c, P, B };
  });
  return { scene, cam, update(t, dur) {
    treeDance(X, t + 4, Math.floor((t + 4) * 1.025) % 2 ? 'paw' : 'groove');
    for (const c of crew) {
      const P = c.P, lt = t + c.off;
      idle(P, lt); blink(P, lt, 2.6, c.off);
      P.head.rotation.set(0.04, Math.sin(lt * 0.9) * 0.08, -0.12);
      // main droite sous la banane (cible = bas de la banane, monde)
      P.root.updateMatrixWorld(true);
      const bot = c.B.g.localToWorld(V(0.005, -0.06, 0.0));
      ik(P, 'R', bot, [-1, -0.6, -0.2], 'B');
      ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'B');
      faceSet(P, { brow: 0.004, browTilt: 0.12, mouthW: 0.9, mouthH: 0.7 + talk(lt, c.off * 3) * 1.6 });
      look(P, 0, 0);
    }
    const u = t / dur;
    aim(cam, [lerp(-0.25, 0.05, ease(u)), lerp(1.5, 1.45, u), lerp(4.6, 3.9, ease(u))], [0.12, 1.25, -0.2]);
  } };
} });

// C — « C'est une erreur. » : la banane s'épluche toute seule
SCENES.push({ from: T(27), to: T(30), build() {
  const scene = new THREE.Scene(); livingRoom(scene);
  const cam = newCam(40);
  const X = xmasTree(); X.root.position.set(...TREE_POS); scene.add(X.root);
  const P = person(HERO); P.root.position.set(0, 0, 0.25); scene.add(P.root);
  const B = peelBanana(); P.head.add(B.g); B.g.position.set(-0.19, -0.03, 0.05); B.g.rotation.set(0.25, 0.1, -0.15); B.g.scale.setScalar(1.5);
  const tPeel = 0.18;
  return { scene, cam, update(t, dur) {
    treeDance(X, t + 9, 'groove');
    idle(P, t);
    const pe = easeOut(clamp((t - tPeel) / 0.35));
    B.petals.forEach((p, i) => { p.rotation.x = 0; p.rotation.z = 0; p.children[0].position.y = 0.1; p.rotation.set(0, (i / 3) * PI * 2, 0); p.rotateX(pe * 2.75); });
    P.root.updateMatrixWorld(true);
    ik(P, 'R', B.g.localToWorld(V(0, -0.105, 0.0)), [-1, -0.6, -0.2], 'C');
    ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'C');
    // il se fige, puis regarde lentement la caméra
    const turn = smooth(0.25, 0.75, t);
    P.head.rotation.set(0.02, 0, -0.12 * (1 - turn));
    for (const e of P.eyes) { e.scale.y = 1; e.scale.x = 1; }
    look(P, 0, 0);
    faceSet(P, { brow: lerp(0.0, 0.02, turn), mouthW: lerp(0.9, 0.6, turn), mouthH: lerp(1.0, 0.45, turn) });
    for (const e of P.eyes) e.scale.setScalar(lerp(1, 1.15, turn));
    aim(cam, [lerp(-0.62, -0.55, t / dur), 1.72, lerp(2.15, 1.95, t / dur)], [-0.1, 1.5, 0.25]);
  } };
} });

// D — mets un bonnet de Noël au radiateur
SCENES.push({ from: T(30), to: T(40), build() {
  const scene = new THREE.Scene(); livingRoom(scene);
  const cam = newCam(42);
  const R = radiator(); R.g.position.set(0.1, 0.12, -2.09); scene.add(R.g);
  const hat = santaHat(); scene.add(hat);
  const P = person(HERO); P.root.position.set(-0.3, 0, -1.76); P.root.rotation.y = PI / 2 + 0.35; scene.add(P.root);
  const steam = puffs(10, mat(0xffffff, { op: 0.35, r: 1, em: 0xffffff, ei: 0.3 }), 5); scene.add(steam);
  const hatFinal = V(0.02, 1.0, -2.09);
  const tRel = T(39) - T(30) - 0.02, tGo = T(35) - T(30) - 0.2;
  return { scene, cam, update(t, dur) {
    idle(P, t); blink(P, t, 2.3, 0.4);
    P.root.updateMatrixWorld(true);
    const hold = local(P, 0.16, 1.16, 0.33);
    const place = hatFinal.clone().add(V(0, -0.045, 0));
    const go = smooth(tGo, tRel, t), back = smooth(tRel + 0.12, tRel + 0.55, t);
    const tgt = hold.clone().lerp(place, go).lerp(local(P, 0.22, 0.98, 0.15), back);
    tgt.y += Math.sin(go * PI) * 0.05;
    P.body.rotation.x = 0.13 * go * (1 - back);
    ik(P, 'L', tgt, [0.6, -0.5, -0.6], 'D');
    ik(P, 'R', local(P, -0.24, 0.98, 0.1), [-0.6, -0.4, -1], 'D');
    if (t < tRel) { hat.position.copy(handPos(P, 'L')).add(V(0, 0.075, 0)); hat.rotation.set(0, 0, 0.15 * (1 - go)); }
    else { hat.position.copy(hatFinal).add(V(0, 0.03, 0)); hat.position.y += Math.max(0, Math.sin(clamp((t - tRel) / 0.25) * PI)) * 0.03; hat.rotation.set(0, 0, 0); }
    P.head.rotation.set(0.15 + go * 0.25 * (1 - back), 0.1, 0);
    look(P, 0.2, -0.4);
    faceSet(P, { brow: 0.005, mouthW: 1.1, mouthH: 0.9 });
    // le radiateur se réveille, content
    const wake = smooth(tRel + 0.1, tRel + 0.35, t);
    R.eyes.forEach((e) => { e.scale.y = lerp(0.12, 1, wake) * (((t + 1) % 2.1) > 1.97 ? 0.15 : 1); });
    R.smile.scale.set(1, lerp(0.3, 1, wake), 1); R.cheeks.forEach((c) => { c.material.opacity = wake * 0.8; });
    R.g.position.y = 0.12 + Math.max(0, Math.sin(clamp((t - tRel - 0.1) / 0.3) * PI)) * 0.03;
    steam.userData.items.forEach(({ x: p, r }) => {
      const per = 1.1, age = ((t + r[0] * per) % per) / per;
      p.visible = t > tRel + 0.2;
      p.position.set(0.1 + (r[1] - 0.5) * 0.7, 0.98 + age * 0.5, -2.06 + (r[2] - 0.5) * 0.08);
      p.scale.setScalar(0.03 + age * 0.06);
    });
    const u = t / dur;
    aim(cam, [lerp(1.3, 1.1, ease(u)), lerp(1.4, 1.35, u), lerp(1.75, 1.35, ease(u))], [-0.1, 0.78, -1.95]);
  } };
} });

// E — offre ton calendrier de l'Avent au premier pingouin
SCENES.push({ from: T(40), to: T(52), build() {
  const scene = new THREE.Scene(); snowyStreet(scene);
  const flakes = snow(scene, 260, [9, 6, 7], [0, 0, 0]);
  const cam = newCam(42);
  const P = person({ ...HERO, cap: 0xd61f2c }); P.root.position.set(-0.6, 0.1, -0.7); P.root.rotation.y = PI / 2 - 0.35; scene.add(P.root);
  P.body.add(mesh(new THREE.TorusGeometry(0.1, 0.045, 8, 20), mat(0x16a34a, { r: 1 }), [0, 1.55, 0.0], [PI / 2, 0, 0])); // écharpe
  const G = penguin(); G.root.rotation.y = -PI / 2 + 0.35; scene.add(G.root);
  const cal = adventCalendar(); scene.add(cal);
  const arrive = 1.9, tGive = T(48) - T(40);
  return { scene, cam, update(t, dur) {
    flakes(t + 20);
    const gx = lerp(3.2, 0.44, easeOut(clamp(t / arrive)));
    G.root.position.set(gx, 0.1, -0.62);
    waddle(G, t, t < arrive);
    G.head.rotation.set(0, 0, t > arrive ? 0.25 * smooth(arrive, arrive + 0.3, t) : 0);
    for (const e of G.eyes) e.scale.y = ((t + 0.6) % 2.2) > 2.08 ? 0.12 : 1;
    // le héros tend le calendrier des deux mains
    idle(P, t); blink(P, t, 2.5, 1);
    const reach = smooth(0.2, 0.9, t);
    const give = smooth(tGive - 0.25, tGive + 0.15, t);
    // petit pas en avant pour tendre le calendrier
    const step = smooth(tGive - 0.6, tGive - 0.1, t);
    P.root.position.x = -0.6 + 0.3 * step;
    P.hipL.rotation.x = -Math.sin(step * PI) * 0.35; P.hipR.rotation.x = Math.sin(step * PI) * 0.2;
    P.body.position.y = -Math.sin(step * PI) * 0.015;
    const calPos = local(P, 0, lerp(1.05, 1.15, reach), lerp(0.25, 0.42, reach)).lerp(V(gx - 0.47, 1.1, -0.58), give);
    if (t < tGive + 0.15) {
      cal.position.copy(calPos); cal.rotation.set(-0.15, P.root.rotation.y, 0);
      ik(P, 'L', calPos.clone().add(V(-0.04, -0.03, -0.17).applyAxisAngle(V(0, 1, 0), P.root.rotation.y - PI / 2)), [0.6, -0.5, -0.5], 'E');
      ik(P, 'R', calPos.clone().add(V(-0.04, -0.03, 0.17).applyAxisAngle(V(0, 1, 0), P.root.rotation.y - PI / 2)), [-0.6, -0.5, -0.5], 'E');
    } else {
      const h = smooth(tGive + 0.15, tGive + 0.5, t);
      cal.position.set(gx - 0.47, 1.1 + Math.sin(h * PI) * 0.05, -0.58); cal.rotation.set(lerp(-0.15, -0.05, h), lerp(P.root.rotation.y, 0.25, h), 0);
      ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'E'); ik(P, 'R', local(P, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], 'E');
    }
    // le pingouin attrape avec ses ailerons
    const grab = smooth(tGive - 0.3, tGive, t);
    G.flipL.rotation.set(-1.25 * grab, 0, 0.15 + 0.2 * grab); G.flipR.rotation.set(-1.25 * grab, 0, -0.15 - 0.2 * grab);
    G.body.position.y = t > tGive + 0.2 ? Math.max(0, Math.sin(clamp((t - tGive - 0.2) / 0.35) * PI)) * 0.08 : 0;
    P.head.rotation.set(0.12, 0.1, 0); look(P, 0.3, -0.3);
    faceSet(P, { brow: 0.01, mouthW: 1.2, mouthH: 0.9 + give * 0.6 });
    const u = t / dur;
    aim(cam, [lerp(0.55, 0.15, ease(u)), lerp(1.3, 1.25, u), lerp(4.8, 4.0, ease(u))], [lerp(0.35, 0.05, u), 0.8, -0.6]);
  } };
} });

// F1 — « six seven »
SCENES.push({ from: T(52), to: T(57), build() {
  const scene = new THREE.Scene(); snowyStreet(scene);
  const flakes = snow(scene, 200, [6, 5, 5], [0, 0, 0]);
  const cam = newCam(38);
  const P = person({ ...HERO, cap: 0xd61f2c }); P.root.position.set(-0.6, 0.1, -0.7); P.root.rotation.y = PI / 2 - 0.35; scene.add(P.root);
  P.body.add(mesh(new THREE.TorusGeometry(0.1, 0.045, 8, 20), mat(0x16a34a, { r: 1 }), [0, 1.55, 0.0], [PI / 2, 0, 0]));
  const G = penguin(); G.root.position.set(0.42, 0.1, -0.62); G.root.rotation.y = -0.55; scene.add(G.root);
  const cal = adventCalendar(); cal.position.set(0.78, 0.33, -0.8); cal.rotation.set(-0.35, -0.7, 0.05); scene.add(cal);
  const t67 = T(55) - T(52) - 0.1;
  return { scene, cam, update(t, dur) {
    flakes(t + 40);
    idle(P, t); blink(P, t, 2.5, 1);
    ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'F1'); ik(P, 'R', local(P, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], 'F1');
    P.head.rotation.set(0.12, 0.1, 0); look(P, 0.3, -0.3);
    const go = smooth(t67 - 0.15, t67, t);
    const k = Math.sin((t - t67) * 2 * PI * 2.6) * go;
    // ailerons paumes vers le haut, en alternance (le geste « six seven »)
    G.flipL.rotation.set(-1.3 * go - k * 0.45, 0, 0.35 * go + 0.15);
    G.flipR.rotation.set(-1.3 * go + k * 0.45, 0, -0.35 * go - 0.15);
    G.body.rotation.z = k * 0.05; G.head.rotation.set(-0.05 * go, 0, k * 0.08);
    for (const e of G.eyes) { e.scale.y = lerp(1, 0.55, go); e.userData.pupil.position.set(0, 0, 0.022); }
    faceSet(P, { brow: lerp(0.0, 0.025, go), mouthW: lerp(1.1, 0.7, go), mouthH: lerp(0.9, 2.4, go) });
    const u = t / dur;
    aim(cam, [lerp(0.5, 0.4, u), 1.2, lerp(3.4, 3.1, ease(u))], [0.05, 0.8, -0.6]);
  } };
} });

// F2 — son agent de footballeur
SCENES.push({ from: T(57), to: T(64), build() {
  const scene = new THREE.Scene();
  scene.background = skyTex('#060b1f', '#1e2b5a', '#101a3d');
  const grass = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2f8f3a' : '#37a043'; g.fillRect(0, i * 64, w, 64); } }, [6, 6]);
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat(0xffffff, { map: grass, r: 0.9 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const lineM = mat(0xffffff, { r: 0.6 });
  scene.add(mesh(box(30, 0.01, 0.08), lineM, [0, 0.005, -4.0]));
  scene.add(mesh(new THREE.RingGeometry(2.0, 2.08, 48), lineM, [0, 0.006, -4.0], [-PI / 2, 0, 0]));
  // but
  const goal = group(scene, [-2.6, 0, -6.5], [0, 0.35, 0]); const gm = mat(0xffffff, { r: 0.3 });
  for (const x of [-1.6, 1.6]) goal.add(mesh(cyl(0.05, 0.05, 2.0, 10), gm, [x, 1.0, 0]));
  goal.add(mesh(cyl(0.05, 0.05, 3.25, 10), gm, [0, 2.0, 0], [0, 0, PI / 2]));
  goal.add(mesh(new THREE.PlaneGeometry(3.2, 2.0), mat(0xffffff, { op: 0.18, side: THREE.DoubleSide }), [0, 1.0, -0.6]));
  // tribunes + projecteurs
  const crowd = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#141b33'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = ['#d61f2c', '#1d4ed8', '#f8fafc', '#facc15'][i % 4]; g.fillRect((i * 37) % w, ((i * 53) % h), 4, 5); } }, [4, 1]);
  scene.add(mesh(box(60, 6, 0.5), mat(0xffffff, { map: crowd, em: 0xffffff, ei: 0.25 }), [0, 3, -16], [-0.35, 0, 0]));
  for (const x of [-9, 9]) { const pole = group(scene, [x, 0, -13]); pole.add(mesh(cyl(0.12, 0.15, 12, 10), mat(0x52525b), [0, 6, 0])); const panel = mesh(box(2.2, 1.2, 0.2), mat(0xffffff, { em: 0xffffff, ei: 3 }), [0, 12.4, 0.1], [0.3, -x * 0.03, 0]); panel.castShadow = false; pole.add(panel); }
  lights(scene, { sun: [4, 12, 8], int: 2.6, hemi: 0.7, sky: 0x9fb4ff, ground: 0x2f6b3a, size: 6, warm: 0xffffff });
  const cam = newCam(44);
  const G = penguin({ jersey: true }); G.root.position.set(0.55, 0, -0.6); G.root.rotation.y = -0.25; scene.add(G.root);
  const ballT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let i = 0; i < 12; i++) { const x = (i % 6) * 44 + (Math.floor(i / 6) % 2) * 22 + 10, y = Math.floor(i / 6) * 64 + 30; g.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); } g.fill(); } });
  const ball = mesh(sph(0.11, 24, 16), mat(0xffffff, { map: ballT, r: 0.4 })); scene.add(ball);
  const P = person(AGENT); P.root.position.set(-0.55, 0, -0.35); P.root.rotation.y = 0.35; scene.add(P.root);
  sunglasses(P); necktie(P);
  const B = banana(); P.head.add(B.g); B.g.position.set(-0.165, -0.03, 0.03); B.g.rotation.set(0.25, 0.1, -0.15);
  return { scene, cam, update(t, dur) {
    // jongle de la tête
    const per = 0.52, ph = (t % per) / per;
    G.root.updateMatrixWorld(true);
    const top = G.head.localToWorld(V(0, 0.2, 0.02));
    ball.position.set(top.x, top.y + 0.11 + 4 * ph * (1 - ph) * 0.55, top.z); ball.rotation.x = t * 6;
    const hit = ph < 0.12 ? 1 - ph / 0.12 : 0;
    G.head.rotation.set(-0.15 - hit * 0.15, 0, 0); G.body.position.y = hit * 0.04;
    G.flipL.rotation.set(0, 0, 0.6); G.flipR.rotation.set(0, 0, -0.6);
    for (const e of G.eyes) { e.userData.pupil.position.set(0, 0.012, 0.022); e.scale.y = 1; }
    // l'agent au téléphone-banane, pouce levé
    idle(P, t); blink(P, t, 2.4, 0.2);
    P.root.updateMatrixWorld(true);
    ik(P, 'R', B.g.localToWorld(V(0.005, -0.06, 0)), [-1, -0.6, -0.2], 'F2');
    ik(P, 'L', local(P, 0.3, 1.32, 0.28), [0.6, -0.8, -0.2], 'F2');
    P.head.rotation.set(0.02, -0.1, -0.12);
    faceSet(P, { brow: 0.006, mouthW: 1.2, mouthH: 0.8 + talk(t, 2) * 1.5 });
    const u = t / dur;
    aim(cam, [lerp(0.25, 0.05, ease(u)), lerp(1.0, 1.1, u), lerp(3.9, 3.4, ease(u))], [0.0, 0.9, -0.5]);
  } };
} });

// G — signer au PSG en échange d'une raclette
SCENES.push({ from: T(64), to: T(72), build() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1430);
  scene.add(mesh(new THREE.PlaneGeometry(20, 20), mat(0x3a3f4a, { r: 0.6 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const back = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#16244d'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d61f2c'; g.fillRect(w / 2 - 90, 0, 180, h); g.fillStyle = '#fff'; g.fillRect(w / 2 - 98, 0, 8, h); g.fillRect(w / 2 + 90, 0, 8, h);
    g.font = '900 34px Mont'; g.textAlign = 'center';
    for (let y = 60; y < h; y += 110) for (let x = 0; x < w; x += 340) { const xx = x + ((y / 110) % 2) * 170 + 80; if (Math.abs(xx - w / 2) < 140) continue; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('CONFÉRENCE', xx, y); g.font = '800 22px Mont'; g.fillText('★  DE PRESSE  ★', xx, y + 30); g.font = '900 34px Mont'; }
  });
  scene.add(mesh(new THREE.PlaneGeometry(8, 4), mat(0xffffff, { map: back, r: 0.8 }), [0, 2, -1.6]));
  // table
  const cloth = mat(0xf8fafc, { r: 0.8 });
  scene.add(mesh(box(2.6, 0.06, 0.9), cloth, [0, 0.78, 0.15]));
  scene.add(mesh(box(2.6, 0.75, 0.02), mat(0x16244d, { r: 0.7 }), [0, 0.4, 0.6]));
  for (const x of [-1.2, 1.2]) scene.add(mesh(box(0.06, 0.75, 0.8), mat(0x16244d), [x, 0.38, 0.15]));
  // micros
  for (const x of [-0.75, 0.1, 0.85]) { const m = group(scene, [x, 0.81, 0.35]); m.add(mesh(cyl(0.05, 0.06, 0.02, 12), mat(0x111111))); m.add(mesh(cyl(0.008, 0.008, 0.22, 6), mat(0x111111), [0, 0.11, -0.02], [-0.35, 0, 0])); m.add(mesh(sph(0.03, 10, 8), mat(0x222222), [0, 0.21, -0.06])); }
  // contrat + stylo
  const doc = canvasTex(256, 340, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '900 30px Mont'; g.textAlign = 'center'; g.fillText('CONTRAT', w / 2, 46); g.fillStyle = '#9ca3af'; for (let y = 80; y < 280; y += 18) g.fillRect(24, y, w - 48 - (y % 36 ? 30 : 0), 6); g.fillStyle = '#111'; g.fillRect(140, 305, 90, 3); });
  const paper = mesh(new THREE.PlaneGeometry(0.3, 0.4), mat(0xffffff, { map: doc, r: 0.9 }), [0.02, 0.812, 0.18], [-PI / 2, 0, 0.15]); scene.add(paper);
  const sig = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.02, 0.012, 0), V(0.035, -0.01, 0), V(0.05, 0.01, 0), V(0.07, -0.005, 0)]), 30, 0.002, 4), mat(0x1d4ed8)); scene.add(sig);
  sig.position.set(0.05, 0.815, 0.31); sig.rotation.set(-PI / 2, 0, 0.15);
  const pen = group(scene); pen.add(mesh(cyl(0.008, 0.006, 0.14, 8), mat(0x111111, { m: 0.5, r: 0.3 }), [0, 0.07, 0])); pen.add(mesh(new THREE.ConeGeometry(0.006, 0.02, 8), mat(0xd4d4d8, { m: 0.8 }), [0, -0.005, 0], [PI, 0, 0]));
  // raclette : demi-meule sous la résistance
  const rac = group(scene, [-0.72, 0.81, 0.15], [0, 0.5, 0]);
  rac.add(mesh(box(0.42, 0.03, 0.3), mat(0x8b5a2b), [0, 0.015, 0]));
  const wheel = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 32, 1, false, 0, PI), mat(0xf6c453, { r: 0.6 }), [0, 0.18, -0.02], [PI / 2 - 0.5, 0, PI / 2]);
  rac.add(wheel);
  rac.add(mesh(box(0.3, 0.02, 0.24), mat(0x52525b, { m: 0.6, r: 0.3 }), [0, 0.37, -0.04], [-0.45, 0, 0]));
  const heat = mesh(box(0.26, 0.005, 0.2), mat(0xff5a1f, { em: 0xff3d00, ei: 1.6, unique: true }), [0, 0.355, -0.03], [-0.45, 0, 0]); rac.add(heat);
  for (const x of [-0.13, 0.13]) rac.add(mesh(cyl(0.012, 0.012, 0.36, 8), mat(0x52525b, { m: 0.6 }), [x, 0.2, -0.14]));
  const drip = mesh(cap(0.03, 0.1, 10), mat(0xf9d26a, { r: 0.3 }), [0, 0.1, 0.12]); rac.add(drip);
  const plate = group(rac, [0, 0.03, 0.2]); plate.add(mesh(cyl(0.12, 0.1, 0.02, 24), mat(0xffffff, { r: 0.3 })));
  for (let i = 0; i < 4; i++) plate.add(mesh(sph(0.035, 10, 8), mat(0xd9b26a, { r: 0.8 }), [Math.cos(i * 1.7) * 0.06, 0.03, Math.sin(i * 1.7) * 0.05], [0, 0, 0], [1, 0.8, 1]));
  const steam = puffs(8, mat(0xffffff, { op: 0.3, r: 1 }), 8); scene.add(steam);
  lights(scene, { sun: [1.5, 5, 5], int: 2.2, hemi: 0.9, sky: 0xdfe8ff, ground: 0x3a3f4a, size: 4, target: [0, 1, 0] });
  const cam = newCam(44);
  const G = penguin({ jersey: true }); G.root.position.set(0.05, 0.4, -0.4); scene.add(G.root);
  // dirigeant du club (ravi par la raclette)
  const D = person({ shirt: 0x334155, pants: 0x334155, hair: 'short', hairC: 0x9ca3af, skin: 0xe8b48c, collar: 0xffffff, glasses: 0x111111, shoes: 0x111111 }); D.root.position.set(-0.85, 0, -0.42); D.root.rotation.y = 0.2; scene.add(D.root);
  necktie(D, 0x1d4ed8);
  // l'agent derrière, bras croisés, lunettes de soleil
  const A = person(AGENT); A.root.position.set(0.95, 0, -0.75); A.root.rotation.y = -0.25; scene.add(A.root); sunglasses(A); necktie(A);
  const flash = mesh(sph(0.25, 12, 8), mat(0xffffff, { em: 0xffffff, ei: 4, op: 1, unique: true })); flash.castShadow = false; scene.add(flash);
  const tSign = T(65) - T(64);
  return { scene, cam, update(t, dur) {
    // signature : le stylo suit l'aileron droit du pingouin
    const s = smooth(tSign - 0.1, tSign + 0.7, t);
    G.flipR.rotation.set(-1.15 + Math.sin(t * 24) * 0.05 * (s > 0 && s < 1 ? 1 : 0), 0.35, -0.15);
    G.flipL.rotation.set(-0.5, 0, 0.3);
    G.root.updateMatrixWorld(true);
    const tip = wp(G.tipR);
    pen.position.copy(tip).add(V(0, -0.02, 0)); pen.rotation.set(0.3, 0, -0.2);
    sig.scale.x = s; sig.visible = s > 0.02;
    G.head.rotation.set(0.35 - 0.3 * smooth(tSign + 0.8, tSign + 1.1, t), 0, 0);
    for (const e of G.eyes) e.scale.y = ((t + 0.2) % 2.0) > 1.88 ? 0.12 : 1;
    // dirigeant : couteau vers la raclette, sourire
    idle(D, t); blink(D, t, 2.2, 0.5);
    const want = smooth(T(71) - T(64) - 0.3, T(71) - T(64) + 0.1, t);
    D.root.updateMatrixWorld(true);
    ik(D, 'L', V(lerp(-0.66, -0.64, want), lerp(1.02, 1.06, want), lerp(-0.12, -0.02, want)), [0.6, -0.5, -0.6], 'G');
    ik(D, 'R', local(D, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], 'G');
    D.head.rotation.set(0.35, 0.25 * want, 0); look(D, 0.3, -0.6);
    faceSet(D, { brow: 0.012 * want, mouthW: lerp(1.0, 1.5, want), mouthH: lerp(0.7, 2.2, want) });
    // agent
    idle(A, t + 1); blink(A, t, 2.6, 1.4);
    ik(A, 'L', local(A, -0.12, 1.25, 0.22), [0.6, -0.6, 0.2], 'G'); ik(A, 'R', local(A, 0.12, 1.2, 0.24), [-0.6, -0.6, 0.2], 'G');
    A.head.rotation.set(0.05, 0, 0); faceSet(A, { brow: -0.004, mouthW: 1.1, mouthH: 0.6 });
    // fromage qui fond
    drip.scale.set(1, 0.6 + 0.4 * Math.sin(t * 3) ** 2, 1);
    heat.material.emissiveIntensity = 1.4 + Math.sin(t * 7) * 0.2;
    steam.userData.items.forEach(({ x: p, r }) => { const per = 1.2, age = ((t + r[0] * per) % per) / per; p.position.set(-0.68 + (r[1] - 0.5) * 0.15, 0.95 + age * 0.4, 0.3 + (r[2] - 0.5) * 0.1); p.scale.setScalar(0.02 + age * 0.04); });
    // flashs photo
    const fl = [0.25, 1.05, 1.6, 2.3].map((f) => Math.max(0, 1 - Math.abs(t - f) / 0.06)).reduce((a, b) => Math.max(a, b), 0);
    flash.visible = fl > 0; flash.position.set(Math.sin(t * 13) * 1.2, 1.6, 1.3); flash.material.opacity = fl;
    const u = t / dur;
    aim(cam, [lerp(0.15, 0.05, ease(u)), lerp(1.7, 1.6, u), lerp(4.1, 3.6, ease(u))], [0.0, 0.95, -0.2]);
  } };
} });

// H — le sapin remporte le Ballon d'Or
SCENES.push({ from: T(72), to: END, build() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07050f);
  scene.add(mesh(new THREE.PlaneGeometry(30, 30), mat(0x15111f, { r: 0.25, m: 0.4 }), [0, 0, 0], [-PI / 2, 0, 0]));
  scene.add(mesh(cyl(2.6, 2.7, 0.3, 48), mat(0x2a2140, { r: 0.35, m: 0.3 }), [0, 0.15, -0.6]));
  scene.add(mesh(new THREE.TorusGeometry(2.6, 0.03, 6, 64), mat(0xffd34d, { em: 0xffb800, ei: 1.2 }), [0, 0.3, -0.6], [PI / 2, 0, 0]));
  const curtain = canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#5a3d06'); gr.addColorStop(0.5, '#d9a52b'); gr.addColorStop(1, '#5a3d06'); g.fillStyle = gr; g.fillRect(x, 0, 16, h); } }, [6, 1]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 7), mat(0xffffff, { map: curtain, r: 0.6, em: 0x3a2604, ei: 0.4 }), [0, 3.5, -3.5]));
  const podium = group(scene, [0, 0.3, -0.6]); podium.add(mesh(cyl(0.6, 0.65, 0.35, 32), mat(0xf2f2f2, { r: 0.3 }), [0, 0.175, 0]));
  // faisceaux de projecteurs
  for (const [x, c] of [[-2.2, 0xfff1c2], [2.2, 0xc7d8ff], [0, 0xffffff]]) {
    const b = mesh(new THREE.ConeGeometry(1.1, 7, 32, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [x * 0.5, 3.5, -0.6], [0, 0, x * 0.1]);
    b.castShadow = false; b.receiveShadow = false; scene.add(b);
  }
  const spot = new THREE.SpotLight(0xffffff, 60, 14, 0.45, 0.5, 1.2); spot.position.set(0, 7.5, 1.5); spot.target.position.set(0, 1.2, -0.6); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  scene.add(new THREE.HemisphereLight(0x9c88ff, 0x1a1026, 0.7));
  const key = new THREE.DirectionalLight(0xffe6c2, 1.2); key.position.set(2, 4, 6); scene.add(key);
  const cam = newCam(42);
  const X = xmasTree(); X.root.position.set(0, 0.65, -0.6); scene.add(X.root);
  // trophée : ballon doré sur socle
  const tro = group(scene);
  const gold = mat(0xffcf40, { m: 0.9, r: 0.22, em: 0x5a3a00, ei: 0.6, unique: true });
  const ballG = mesh(new THREE.IcosahedronGeometry(0.2, 2), gold, [0, 0.27, 0]); tro.add(ballG);
  tro.add(mesh(cyl(0.06, 0.1, 0.1, 20), gold, [0, 0.05, 0])); tro.add(mesh(cyl(0.12, 0.12, 0.05, 24), mat(0x1c1917, { r: 0.4 }), [0, -0.01, 0]));
  // confettis
  const nC = 220; const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 }), nC);
  const cc = [0xffd34d, 0xe11d48, 0xf8fafc, 0x3b82f6, 0x22c55e]; for (let i = 0; i < nC; i++) conf.setColorAt(i, new THREE.Color(cc[i % 5]));
  conf.castShadow = false; scene.add(conf); const d = new THREE.Object3D();
  const tUp = T(78) - T(72) - 0.15;
  return { scene, cam, update(t, dur) {
    const lift = smooth(tUp - 0.25, tUp + 0.15, t);
    treeDance(X, t, lift > 0.5 ? 'trophy' : 'groove');
    if (lift > 0 && lift <= 0.5) { X.armL.rotation.set(0, 0, lerp(0.5, 2.55, lift * 2)); X.armR.rotation.set(0, 0, -lerp(0.5, 2.55, lift * 2)); }
    X.root.updateMatrixWorld(true);
    const hL = wp(X.handL), hR = wp(X.handR);
    const mid = hL.clone().add(hR).multiplyScalar(0.5);
    // avant de le soulever, le trophée attend sur le podium devant le sapin
    const rest = V(0.42, 0.66, -0.12);
    tro.position.copy(rest.clone().lerp(mid.add(V(0, 0.02, 0)), smooth(tUp - 0.25, tUp + 0.05, t)));
    tro.scale.setScalar(1.25);
    ballG.rotation.y = t * 1.5; gold.emissiveIntensity = 0.6 + 0.5 * Math.max(0, Math.sin(t * 5));
    for (let i = 0; i < nC; i++) {
      const born = 0.4 + rand(i) * 1.5; const a = t - born;
      const y = 6 - a * (1.1 + rand(i + 5) * 0.6);
      d.position.set((rand(i + 10) - 0.5) * 5 + Math.sin(t * 2 + i) * 0.2, a > 0 ? Math.max(0.32, y) : 50, -0.6 + (rand(i + 20) - 0.5) * 3);
      d.rotation.set(t * (2 + rand(i) * 4), t * 3 + i, i); d.updateMatrix(); conf.setMatrixAt(i, d.matrix);
    }
    conf.instanceMatrix.needsUpdate = true;
    const u = t / dur;
    aim(cam, [lerp(0.0, 0.0, u), lerp(1.9, 1.85, u), lerp(5.8, 4.2, ease(u))], [0, lerp(1.7, 1.95, ease(u)), -0.6]);
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['sapin', 'noël', 'allô', 'doudou', 'pompiers', 'banane', 'erreur', 'bonnet', 'radiateur', 'calendrier', "l'avent", 'pingouin', 'six', 'seven', 'agent', 'footballeur', 'psg', 'raclette', 'ballon', "d'or"]);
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
  // petit « zoom punch » à chaque coupe
  const k = clamp((t - s.from) / 0.16);
  s.cam.zoom = s.from > 0 ? 1.07 - 0.07 * easeOut(k) : 1; s.cam.updateProjectionMatrix();
  renderer.render(s.scene, s.cam);
  caption(t);
  return WARN.slice();
};
window.END = END;
window.ready = true;
