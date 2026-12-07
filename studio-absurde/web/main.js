// Rendu image par image, piloté par window.renderAt(t). Tout est fonction pure du temps.
import * as THREE from 'three';
import {
  PI, clamp, lerp, ease, easeOut, easeIn, backOut, smooth, kf, rand, noise1, mat, mesh, group, box, sph, cyl, cap, rbox,
  canvasTex, skyTex, labelTex, lights, person, pose, idle, blink, look, walk, pigeon, scooter, microwave, ironingBoard,
  iron, baguette, tie, fridge, house, tree, lamppost, puffs, truck, rocket, slide,
} from './lib.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);
await document.fonts.load('900 60px Mont');

const TIMING = await fetch('/build/timing.json').then((r) => r.json());
const WORDS = TIMING.words;
const T = (i) => WORDS[i].start;
const END = TIMING.duration + 1.3;

const newCam = (fov = 42) => new THREE.PerspectiveCamera(fov, W / H, 0.05, 200);
const aim = (cam, p, l) => { cam.position.set(...p); cam.lookAt(new THREE.Vector3(...l)); };
function shake(cam, t, amt) { cam.position.x += noise1(t * 9, 1) * amt; cam.position.y += noise1(t * 9, 7) * amt; cam.rotation.z += noise1(t * 7, 3) * amt * 0.3; }

// --- IK deux segments : amène la main au point cible (monde), coude orienté vers pole (monde, direction) ---
const _v = new THREE.Vector3(), _m = new THREE.Matrix4();
function ik(P, side, target, pole = [0, -0.4, -1]) {
  const sh = P['sh' + side], el = P['el' + side];
  P.root.updateMatrixWorld(true);
  const parent = sh.parent;
  const tgt = parent.worldToLocal(new THREE.Vector3(...target));
  const poleL = new THREE.Vector3(...pole).transformDirection(_m.copy(parent.matrixWorld).invert());
  const S = sh.position.clone();
  const d = tgt.sub(S); const a = 0.31, b = 0.31;
  const dist = clamp(d.length(), 0.08, (a + b) * 0.999); const dn = d.clone().normalize();
  const cosA = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), alpha = Math.acos(cosA);
  const cosG = clamp((a * a + b * b - dist * dist) / (2 * a * b), -1, 1), bend = PI - Math.acos(cosG);
  const h = poleL.clone().sub(dn.clone().multiplyScalar(poleL.dot(dn))).normalize();
  const u = dn.clone().multiplyScalar(Math.cos(alpha)).add(h.clone().multiplyScalar(Math.sin(alpha))).normalize();
  const elbow = u.clone().multiplyScalar(a);
  const fore = dn.clone().multiplyScalar(dist).sub(elbow);
  const Y = u.clone().negate();
  const Z = fore.clone().sub(u.clone().multiplyScalar(fore.dot(u))).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  _m.makeBasis(X, Y, Z); sh.quaternion.setFromRotationMatrix(_m);
  el.rotation.set(-bend, 0, 0);
}
const lw = (P, side) => { P.root.updateMatrixWorld(true); return P['hand' + side].getWorldPosition(new THREE.Vector3()); };

// ================= décors =================
function kitchen(scene, { gap = null, sideR = true } = {}) {
  scene.background = new THREE.Color(0xf3e3c6);
  const floorT = canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#e7dccb' : '#c9b9a0'; g.fillRect(i * 64, j * 64, 64, 64); } }, [6, 6]);
  scene.add(mesh(new THREE.PlaneGeometry(12, 12), mat(0xffffff, { map: floorT, r: 0.55 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const wallM = mat(0xf6e8cf, { r: 0.9 });
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), wallM, [0, 2, -2.2]));
  scene.add(mesh(new THREE.PlaneGeometry(8, 4), wallM, [-3.6, 2, 1.8], [0, PI / 2, 0]));
  if (sideR) scene.add(mesh(new THREE.PlaneGeometry(8, 4), wallM, [3.6, 2, 1.8], [0, -PI / 2, 0]));
  const tiles = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#9ed8cf'; for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) g.fillRect(x + 2, y + 2, 28, 28); }, [10, 1.2]);
  scene.add(mesh(new THREE.PlaneGeometry(7.2, 0.7), mat(0xffffff, { map: tiles, r: 0.3 }), [0, 1.3, -2.19]));
  // plans de travail
  const segs = gap ? [[-3.6, gap[0]], [gap[1], 3.6]] : [[-3.6, 3.6]];
  const cab = mat(0x6fa8bf, { r: 0.6 }), top = mat(0xf2f0ec, { r: 0.35 }), handle = mat(0xd6d3cc, { m: 0.6, r: 0.3 });
  for (const [a, b] of segs) {
    const w = b - a, cx = (a + b) / 2;
    scene.add(mesh(box(w, 0.88, 0.62), cab, [cx, 0.44, -1.88]));
    scene.add(mesh(box(w + 0.04, 0.05, 0.68), top, [cx, 0.905, -1.86]));
    for (let x = a + 0.3; x < b - 0.1; x += 0.6) { scene.add(mesh(box(0.012, 0.8, 0.01), mat(0x5b8ea3), [x + 0.3, 0.44, -1.565])); scene.add(mesh(box(0.14, 0.025, 0.03), handle, [x, 0.78, -1.55])); }
    scene.add(mesh(box(w, 0.7, 0.36), mat(0x7fb6cb, { r: 0.6 }), [cx, 2.35, -2.02]));
  }
  // fenêtre
  const win = group(scene, [-1.6, 1.95, -2.18]);
  const view = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fb7ff'); gr.addColorStop(1, '#d9f0ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#7cc46a'; g.beginPath(); g.ellipse(80, 250, 140, 60, 0, 0, 7); g.fill(); g.fillStyle = '#5fae55'; g.beginPath(); g.ellipse(210, 260, 120, 70, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(70, 70, 40, 16, 0, 0, 7); g.ellipse(100, 62, 30, 18, 0, 0, 7); g.fill(); });
  win.add(mesh(new THREE.PlaneGeometry(1.0, 0.9), mat(0xffffff, { map: view, em: 0xffffff, ei: 0.35 }), [0, 0, 0.005]));
  const fr = mat(0xffffff, { r: 0.4 });
  for (const [x, y, w, h] of [[0, 0.47, 1.1, 0.06], [0, -0.47, 1.15, 0.08], [-0.52, 0, 0.06, 1], [0.52, 0, 0.06, 1], [0, 0, 0.03, 0.9], [0, 0, 1, 0.03]]) win.add(mesh(box(w, h, 0.05), fr, [x, y, 0.03]));
  const curt = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(220,50,60,.75)'; for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 8, h); g.fillRect(0, i, w, 8); } }, [3, 3]);
  for (const s of [-1, 1]) win.add(mesh(box(0.28, 1.05, 0.04), mat(0xffffff, { map: curt }), [0.62 * s, 0.03, 0.08]));
  // lampe suspendue
  scene.add(mesh(cyl(0.006, 0.006, 0.9, 6), mat(0x222222), [0.4, 3.55, -0.6]));
  scene.add(mesh(new THREE.ConeGeometry(0.22, 0.2, 24, 1, true), mat(0xe1a23b, { side: THREE.DoubleSide }), [0.4, 3.05, -0.6]));
  scene.add(mesh(sph(0.06, 12, 8), mat(0xfff6d8, { em: 0xfff1c0, ei: 1.2 }), [0.4, 2.97, -0.6]));
  // déco plan de travail
  scene.add(mesh(cyl(0.08, 0.06, 0.14, 16), mat(0xc2703d), [-2.6, 1.0, -1.9]));
  scene.add(mesh(new THREE.IcosahedronGeometry(0.14, 1), mat(0x4f9a3c, { flat: true }), [-2.6, 1.17, -1.9]));
  scene.add(mesh(cyl(0.12, 0.12, 0.16, 20), mat(0xe25b4c, { r: 0.4 }), [2.7, 1.01, -1.9]));
  const l = lights(scene, { sun: [2.5, 6, 5], int: 2.3, hemi: 1.15, sky: 0xfff4e2, ground: 0xb89f80, size: 4.5, target: [0, 0.8, -1] });
  return l;
}

function outdoors(scene, { ground = 0x7cc46a } = {}) {
  scene.background = skyTex('#4aa3ff', '#d8efff', '#8cc8ff');
  scene.fog = new THREE.Fog(0xcfe9ff, 18, 45);
  scene.add(mesh(new THREE.PlaneGeometry(120, 120), mat(ground, { r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
}
function clouds(scene, list) {
  const m = mat(0xffffff, { r: 1, em: 0xffffff, ei: 0.25, flat: true });
  for (const [x, y, z, s] of list) {
    const g = group(scene, [x, y, z]);
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.9 * s * (1 - i * 0.12), 1), m, [(i - 1.5) * 0.9 * s, (i % 2) * 0.3 * s, 0]));
  }
}

// ================= personnages récurrents =================
const HERO = { shirt: 0xf97316, pants: 0x27406b, hair: 'short', hairC: 0x3b2416, shoes: 0xf4f4f5, collar: 0xf97316 };
const MAMIE = { skin: 0xf3cfb3, shirt: 0x9b5fc0, pants: 0x6b4c7a, skirt: 0x6b4c7a, hair: 'bun', hairC: 0xd9d9de, browC: 0xb8b8c0, glasses: 0x8a5a2b, pearls: true, shoes: 0x5a3a2a };

function faceSet(P, { brow = 0, mouthW = 1, mouthH = 1, browTilt = 0 }) {
  P.browL.position.y = 0.085 + brow; P.browR.position.y = 0.085 + brow;
  P.browL.rotation.z = -0.08 - browTilt; P.browR.rotation.z = 0.08 + browTilt;
  P.mouth.scale.set(1.25 * mouthW, 0.3 * mouthH, 0.5);
}

// ================= scènes =================
const SCENES = [];

// A — mamie repasse des baguettes
SCENES.push({ from: 0, to: T(11), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const cam = newCam(40);
  const board = ironingBoard(); scene.add(board);
  const bag = baguette(0.62); bag.position.set(0, 0.99, 0); scene.add(bag);
  // pile de baguettes
  for (let i = 0; i < 4; i++) { const b = baguette(0.6); b.position.set(-2.2 + i * 0.03, 0.98 + i * 0.07, -1.85 + (i % 2) * 0.1); b.rotation.y = 0.15 * i; scene.add(b); }
  const done = baguette(0.62); done.position.set(-0.55, 0.96, 0.02); done.scale.set(1, 0.25, 1.6); scene.add(done);
  const ir = iron(); scene.add(ir);
  const M = person(MAMIE); M.root.position.set(0.05, 0, -0.62); M.root.rotation.y = 0.12; scene.add(M.root);
  const steam = puffs(14, mat(0xffffff, { op: 0.32, r: 1, em: 0xffffff, ei: 0.3 }), 4); scene.add(steam);
  const ironX = (t) => Math.sin(t * 5.2) * 0.2;
  return { scene, cam, update(t, dur) {
    const sq = clamp(t / 3.2);
    bag.scale.set(1, lerp(1, 0.35, ease(sq)), lerp(1, 1.5, ease(sq)));
    const x = ironX(t);
    ir.position.set(x, 0.985 + 0.083 * bag.scale.y, 0.0); ir.rotation.y = Math.sin(t * 5.2 + 0.4) * 0.06;
    idle(M, t); blink(M, t, 2.7);
    pose(M, { head: [0.38 - (t > 2.7 ? 0.3 * smooth(2.7, 3.0, t) : 0), -0.1, 0] });
    M.body.rotation.x = 0.12;
    ik(M, 'R', [x - 0.02, ir.position.y + 0.15, 0.0], [-0.6, -0.4, -1]);
    ik(M, 'L', [0.36, 1.02, 0.0], [0.6, -0.3, -1]);
    look(M, 0, t > 2.7 ? 0.4 : -0.8);
    faceSet(M, { brow: -0.008, mouthW: 0.8, mouthH: t > 2.8 ? 1.6 : 1 });
    // vapeur
    steam.userData.items.forEach(({ x: p, r }, i) => {
      const per = 0.9, age = ((t + r[0] * per) % per) / per, born = t - age * per;
      const bx = ironX(born);
      p.position.set(bx + (r[1] - 0.5) * 0.1 + age * 0.05, 1.1 + age * 0.35, 0.05 + (r[2] - 0.5) * 0.12);
      p.scale.setScalar(0.015 + age * 0.03);
      p.visible = age < 0.95;
    });
    const u = t / dur;
    aim(cam, [lerp(0.95, 0.5, ease(u)), lerp(1.5, 1.42, u), lerp(2.75, 2.0, ease(u))], [0.02, lerp(1.08, 1.15, u), -0.3]);
  } };
} });

// B — tout le monde met sa trottinette au micro-ondes
SCENES.push({ from: T(11), to: T(23), build() {
  const scene = new THREE.Scene(); kitchen(scene, { sideR: false });
  const cam = newCam(40);
  const crew = [
    { x: 0, o: { shirt: 0xec4899, pants: 0x1f2937, hair: 'curly', hairC: 0x1c1410, skin: 0x8d5a3b, collar: 0xec4899 }, sc: 0xfacc15, off: 0.4 },
    { x: 1.5, o: HERO, sc: 0x22c55e, off: 0 },
    { x: -1.5, o: { shirt: 0x10b981, pants: 0x3f3f46, cap: 0xef4444, skin: 0xe8b48c, hair: 'short', hairC: 0x5a3a22, collar: 0x10b981 }, sc: 0x38bdf8, off: 0.8 },
  ].map((c) => {
    const mw = microwave(); mw.g.position.set(c.x, 0.93, -1.85); scene.add(mw.g);
    const sc = scooter(c.sc); scene.add(sc);
    const P = person(c.o); P.root.rotation.y = PI; scene.add(P.root);
    return { ...c, mw, sc, P };
  });
  return { scene, cam, update(t, dur) {
    for (const c of crew) {
      const lt = t + c.off;
      // poussées saccadées
      const push = clamp(lt / 3.4) * 0.38 + Math.max(0, Math.sin(lt * 7)) * 0.05 * (lt > 0.4 ? 1 : 0);
      const sz = -0.92 - push;
      c.sc.position.set(c.x - 0.08, 0.97, sz); c.sc.rotation.x = Math.sin(lt * 7) * 0.02;
      c.mw.door.rotation.y = -1.9;
      c.mw.g.rotation.z = Math.max(0, Math.sin(lt * 7)) * 0.015;
      const pz = sz + 0.95;
      c.P.root.position.set(c.x - 0.08, 0, pz);
      c.P.body.rotation.x = 0.18;
      idle(c.P, lt); blink(c.P, lt, 2.4, c.off * 3);
      const stem = [c.x - 0.08, 1.38, sz + 0.37];
      ik(c.P, 'L', [stem[0] - 0.05, stem[1] + 0.02, stem[2]], [0.8, -0.5, 0.5]);
      ik(c.P, 'R', [stem[0] + 0.05, stem[1] - 0.12, stem[2]], [-0.8, -0.5, 0.5]);
      c.P.hipL.rotation.x = -0.25; c.P.hipR.rotation.x = 0.2;
      faceSet(c.P, { brow: -0.01, browTilt: 0.15, mouthW: 1.2, mouthH: 0.6 });
      // regard caméra du héros sur "immédiatement"
      const g = c.x === 1.5 ? smooth(T(16) - T(11) - 0.05, T(16) - T(11) + 0.2, t) * (1 - smooth(T(18) - T(11), T(18) - T(11) + 0.25, t)) : 0;
      c.P.head.rotation.set(0.1, lerp(0, -1.15, g), 0);
      look(c.P, g * -0.6, 0);
    }
    const u = t / dur;
    aim(cam, [lerp(5.6, 5.0, ease(u)), lerp(1.6, 1.5, u), lerp(1.0, 0.75, ease(u))], [lerp(0.6, 0.8, u), 1.05, -1.15]);
  } };
} });

// C — "C'est une erreur." : le micro-ondes explose
SCENES.push({ from: T(23), to: T(26), build() {
  const scene = new THREE.Scene(); kitchen(scene, { sideR: false });
  const cam = newCam(44);
  const mw = microwave(); mw.g.position.set(0, 0.93, -1.85); scene.add(mw.g);
  const sc = scooter(0x22c55e); sc.position.set(-0.08, 0.97, -1.3); scene.add(sc);
  const P = person(HERO); P.root.position.set(-0.08, 0, -0.42); P.root.rotation.y = PI; scene.add(P.root);
  // cheveux ébouriffés + suie (apparaissent après l'explosion)
  const spikes = group(P.head); for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; const s = mesh(new THREE.ConeGeometry(0.035, 0.16, 6), mat(0x1a1a1a), [Math.cos(a) * 0.09, 0.15, Math.sin(a) * 0.09], [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]); spikes.add(s); }
  const soot = group(P.head); for (let i = 0; i < 6; i++) soot.add(mesh(sph(0.03, 8, 6), mat(0x2a2a2a, { r: 1 }), [(rand(i) - 0.5) * 0.2, (rand(i + 9) - 0.5) * 0.18, 0.135], [0, 0, 0], [1, 1, 0.3]));
  const smoke = puffs(22, mat(0x545b66, { op: 0.85, r: 1, flat: true, unique: true }), 11); scene.add(smoke);
  const fire = puffs(8, mat(0xffa320, { em: 0xff7a00, ei: 2, op: 0.9, unique: true, flat: true }), 3); scene.add(fire);
  const tB = 0.3;
  return { scene, cam, update(t) {
    const boom = t > tB;
    mw.door.rotation.y = boom ? -lerp(0.2, 2.6, easeOut((t - tB) / 0.25)) : -0.25;
    mw.inner.material.emissiveIntensity = boom ? 0 : 0.9; mw.display.material.emissiveIntensity = 1;
    mw.g.position.y = 0.93 + (boom ? Math.max(0, Math.sin((t - tB) * 18)) * 0.04 * Math.exp(-(t - tB) * 5) : 0);
    spikes.visible = boom; soot.visible = boom;
    P.root.position.z = -0.42 + (boom ? easeOut((t - tB) / 0.25) * 0.12 : 0);
    P.body.rotation.x = boom ? -0.12 : 0.15;
    idle(P, t);
    pose(P, { head: boom ? [0, -1.25 * easeOut((t - tB) / 0.2), 0] : [0.2, 0, 0], hipL: [-0.2], hipR: [0.15] });
    const raise = boom ? easeOut((t - tB) / 0.2) : 0;
    ik(P, 'L', [0.25, lerp(1.32, 1.6, raise), lerp(-0.93, -0.45, raise)], [1, -0.3, 0]);
    ik(P, 'R', [-0.38, lerp(1.32, 1.62, raise), lerp(-0.93, -0.45, raise)], [-1, -0.3, 0]);
    for (const e of P.eyes) { e.scale.setScalar(boom ? 1.35 : 1); }
    look(P, boom ? -0.3 : 0, boom ? 0.1 : -0.5);
    faceSet(P, boom ? { brow: 0.03, mouthW: 0.7, mouthH: 3.6 } : { brow: -0.008, mouthW: 1, mouthH: 0.6 });
    smoke.userData.items.forEach(({ x: p, r }) => {
      const a = clamp((t - tB - r[3] * 0.08) / 0.9);
      p.visible = boom && a > 0;
      const dir = new THREE.Vector3(r[0] - 0.5, r[1] * 0.8 + 0.2, r[2] * 0.9 + 0.2).normalize();
      p.position.set(-0.08 + dir.x * easeOut(a) * 0.7, 1.15 + dir.y * easeOut(a) * 0.9, -1.75 + dir.z * easeOut(a) * 0.35);
      p.scale.setScalar(0.05 + easeOut(a) * (0.09 + r[1] * 0.08));
    });
    fire.userData.items.forEach(({ x: p, r }) => {
      const a = clamp((t - tB) / 0.25);
      p.visible = boom && a < 1;
      p.position.set(-0.08 + (r[0] - 0.5) * 0.5 * a, 1.1 + r[1] * 0.4 * a, -1.6 + r[2] * 0.4 * a);
      p.scale.setScalar(0.1 + a * 0.25);
    });
    aim(cam, [2.4, 1.55, 1.9], [-0.65, 1.25, -1.2]);
    if (boom) shake(cam, t, 0.06 * Math.exp(-(t - tB) * 4));
  } };
} });

// D — offrir une cravate au frigo
SCENES.push({ from: T(26), to: T(34), build() {
  const scene = new THREE.Scene(); kitchen(scene, { gap: [-0.55, 0.55] });
  const cam = newCam(44);
  const F = fridge(); F.g.position.set(0, 0, -1.78); scene.add(F.g);
  const cheeks = []; for (const s of [1, -1]) { const c = mesh(sph(0.05, 12, 8), mat(0xff7aa2, { op: 0.75, unique: true }), [0.27 * s, -0.08, 0.005], [0, 0, 0], [1, 0.6, 0.2]); F.face.add(c); cheeks.push(c); }
  const P = person(HERO); P.root.position.set(0.92, 0, -1.15); P.root.rotation.y = -PI / 2 + 0.4; scene.add(P.root);
  const T1 = tie(); scene.add(T1);
  const tTie = T(31) - T(26) + 0.1;
  return { scene, cam, update(t, dur) {
    idle(P, t); blink(P, t, 2.6, 1);
    const reach = smooth(0.1, 0.6, t) * (1 - smooth(tTie + 0.2, tTie + 0.6, t));
    const hand = [lerp(0.68, 0.4, reach), lerp(1.1, 1.36, reach), lerp(-1.05, -1.25, reach)];
    ik(P, 'R', hand, [0, -0.5, 0.8]);
    ik(P, 'L', [0.97, 0.97, -0.92], [0, 0, -1]);
    pose(P, { head: [0.05, -0.25, 0] }); look(P, 0.3, 0.3);
    faceSet(P, { brow: 0.01, mouthW: 1.1, mouthH: 1 });
    // la cravate saute de la main au frigo
    const hop = smooth(tTie, tTie + 0.3, t);
    if (hop <= 0) { const h = lw(P, 'R'); T1.position.set(h.x - 0.02, h.y + 0.05, h.z); T1.rotation.set(0, -0.6, 0.25); }
    else { const h0 = new THREE.Vector3(...hand); const dst = new THREE.Vector3(0, 1.2, -1.4); const p = h0.lerp(dst, hop); p.y += Math.sin(hop * PI) * 0.25; T1.position.copy(p); T1.rotation.set(0, lerp(-0.6, 0, hop), lerp(0.25, 0, hop) + Math.sin(t * 9) * 0.05 * hop); }
    // réaction du frigo
    const joy = smooth(tTie + 0.15, tTie + 0.4, t);
    const sq = Math.sin(clamp((t - tTie - 0.15) / 0.5) * PI);
    F.body.scale.set(1 + sq * 0.04, 1 - sq * 0.05 + joy * 0.0, 1);
    F.body.position.y = Math.max(0, Math.sin(clamp((t - tTie - 0.3) / 0.35) * PI)) * 0.12;
    F.mouth.scale.set(lerp(0.9, 1.25, joy), lerp(0.18, 0.9, joy), 0.2); F.tongue.visible = joy > 0.3;
    F.browL.position.y = F.browR.position.y = 0.17 + joy * 0.04;
    cheeks.forEach((c) => { c.material.opacity = joy * 0.75; });
    for (const e of F.eyes) { e.scale.y = (((t + 0.4) % 2.2) > 2.08 ? 0.1 : 1) * (1 + joy * 0.1); e.userData.pupil.position.x = lerp(0.03, 0, joy); e.userData.pupil.position.y = lerp(-0.01, 0.0, joy); }
    const u = t / dur;
    aim(cam, [lerp(0.35, 0.3, ease(u)), lerp(1.55, 1.5, u), lerp(3.5, 3.0, ease(u))], [0.4, 1.2, -1.4]);
  } };
} });

// décor rue (E, F1)
function street(scene) {
  outdoors(scene);
  scene.add(mesh(box(60, 0.02, 3.2), mat(0x3d4148, { r: 0.9 }), [0, 0.005, -4.2]));
  for (let x = -30; x < 30; x += 2.2) scene.add(mesh(box(1.1, 0.025, 0.14), mat(0xf5f5f5), [x, 0.012, -4.2]));
  scene.add(mesh(box(60, 0.12, 3.2), mat(0xc9c6bf, { r: 0.85 }), [0, 0.06, -1.0]));
  for (let x = -30; x < 30; x += 1) scene.add(mesh(box(0.015, 0.125, 3.2), mat(0xb3afa7), [x, 0.065, -1.0]));
  scene.add(mesh(box(60, 0.16, 0.2), mat(0xe6e3dc), [0, 0.08, -2.6]));
  const cols = [[0xf6e7c8, 0xc2410c], [0xd9ecff, 0x334155], [0xffe0e0, 0x9f1239], [0xe3f4d7, 0x92400e], [0xfff1c2, 0x1e40af]];
  for (let i = -4; i <= 4; i++) { const [c, r] = cols[(i + 10) % 5]; const h = house(c, r); h.position.set(i * 4.2, 0, -8.5); h.rotation.y = 0; scene.add(h); }
  for (const [x, z, s] of [[-3.2, -6.2, 1.1], [2.6, -6.4, 1.2], [6.8, -6.1, 1], [-7.5, -6.3, 1.15], [9, 2, 1.3], [-6, 1.5, 1.2]]) { const tr = tree(s); tr.position.set(x, 0, z); scene.add(tr); }
  const lp = lamppost(); lp.position.set(-2.4, 0.12, -2.2); scene.add(lp);
  // banc
  const bench = group(scene, [3.4, 0.12, -2.1]);
  for (let i = 0; i < 3; i++) bench.add(mesh(box(1.4, 0.05, 0.12), mat(0x9a6a3a), [0, 0.45, -0.15 + i * 0.14]));
  for (let i = 0; i < 2; i++) bench.add(mesh(box(1.4, 0.12, 0.04), mat(0x9a6a3a), [0, 0.7 + i * 0.16, -0.25]));
  for (const x of [-0.6, 0.6]) bench.add(mesh(box(0.06, 0.45, 0.4), mat(0x333333), [x, 0.22, 0]));
  clouds(scene, [[-6, 9, -20, 1.6], [5, 11, -24, 2], [12, 8, -18, 1.3], [-14, 12, -28, 2.2]]);
  lights(scene, { sun: [5, 9, 6], int: 2.6, hemi: 1.0, size: 7 });
}

// E — fais un check au premier pigeon
SCENES.push({ from: T(34), to: T(44), build() {
  const scene = new THREE.Scene(); street(scene);
  const cam = newCam(44);
  const P = person(HERO); P.root.position.set(-0.6, 0.12, -0.6); P.root.rotation.y = PI / 2 - 0.3; scene.add(P.root);
  const G = pigeon(1); G.root.rotation.y = -PI / 2 + 0.3; scene.add(G.root);
  const tCheck = T(37) - T(34);
  return { scene, cam, update(t, dur) {
    // le pigeon arrive en marchant (tête qui fait des allers-retours)
    const arrive = 1.75;
    const wx = lerp(3.4, 0.55, easeOut(clamp(t / arrive) ** 0.9));
    G.root.position.set(wx, 0.12, -0.45);
    const walking = t < arrive;
    const ph = t * 11;
    G.legL.rotation.x = walking ? Math.sin(ph) * 0.45 : 0; G.legR.rotation.x = walking ? -Math.sin(ph) * 0.45 : 0;
    G.body.position.y = walking ? Math.abs(Math.cos(ph)) * 0.04 : 0;
    const bob = walking ? ((ph / (2 * PI)) % 1) : 0;
    G.neck.position.z = 0.25 + (walking ? (bob < 0.5 ? lerp(-0.06, 0.14, bob * 2) : 0.14) : 0.06);
    const tilt = smooth(arrive, arrive + 0.3, t);
    G.head.rotation.set(0.15 * tilt, 0, 0.35 * tilt);
    for (const e of G.eyes) e.userData.pupil.position.y = -0.008 * tilt;
    G.wingL.rotation.set(0, 0, 0); G.wingR.rotation.set(0, 0, 0);
    // le héros tend le poing
    idle(P, t); blink(P, t, 2.5, 2);
    const f = smooth(tCheck - 0.15, tCheck + 0.15, t);
    ik(P, 'R', [lerp(-0.5, -0.08, f), lerp(0.9, 1.3, f), lerp(-0.4, -0.3, f)], [-0.2, -0.6, -1]);
    ik(P, 'L', [-0.8, 0.93, -0.8], [0, 0, -1]);
    pose(P, { head: [0.05, 0.05 + 0.25 * (1 - f), 0] });
    look(P, 0.3, 0.6); faceSet(P, { brow: 0.012, mouthW: 1.2, mouthH: 0.9 });
    const u = t / dur;
    aim(cam, [lerp(0.5, 0.2, ease(u)), lerp(1.4, 1.35, u), lerp(5.6, 4.9, ease(u))], [lerp(0.3, 0.1, u), 1.0, -0.5]);
  } };
} });

// F1 — il te rend le check
SCENES.push({ from: T(44), to: T(49), build() {
  const scene = new THREE.Scene(); street(scene);
  const cam = newCam(40);
  const P = person(HERO); P.root.position.set(-0.6, 0.12, -0.6); P.root.rotation.y = PI / 2 - 0.3; scene.add(P.root);
  const G = pigeon(1); G.root.position.set(0.55, 0.12, -0.45); G.root.rotation.y = -PI / 2 + 0.3; scene.add(G.root);
  // aile « bras » qui sort du corps pour le check
  const wa = group(G.body, [0.33, 1.2, 0.22]); wa.rotation.order = 'YXZ';
  wa.add(mesh(sph(0.16, 20, 14), mat(0x9aa3b5), [0.02, 0, 0.22], [0, 0, 0], [0.55, 0.6, 1.6]));
  wa.add(mesh(box(0.05, 0.035, 0.34), mat(0x2b2f38), [0.07, 0.03, 0.2]));
  for (let i = 0; i < 4; i++) wa.add(mesh(cap(0.03, 0.09, 6), mat(0x5d6577), [0.0 + (i - 1.5) * 0.012, (i - 1.5) * 0.035, 0.47], [PI / 2, 0, 0]));
  const waTip = group(wa, [0, 0, 0.5]);
  const ring = mesh(new THREE.TorusGeometry(1, 0.06, 8, 40), mat(0xffe14d, { em: 0xffd000, ei: 1.5, op: 1, unique: true })); scene.add(ring);
  const stars = puffs(10, mat(0xfff3a0, { em: 0xffe14d, ei: 2, unique: true, flat: true }), 21); scene.add(stars);
  const tHit = T(48) - T(44) + 0.05;
  return { scene, cam, update(t) {
    idle(P, t); blink(P, t, 2.5, 2);
    const w = smooth(0.05, tHit, t);
    // aile gauche du pigeon (côté caméra) se tend vers l'avant
    G.wingL.visible = w < 0.05; wa.visible = !G.wingL.visible;
    wa.rotation.set(lerp(0.9, -0.12, easeOut(w)), lerp(0, -0.25, w), 0);
    G.wingR.rotation.set(0, 0, 0);
    G.root.updateMatrixWorld(true);
    const tip = waTip.getWorldPosition(new THREE.Vector3());
    const meet = new THREE.Vector3(tip.x - 0.07, tip.y, tip.z);
    G.head.rotation.set(0.1, 0.25 * w, 0.15);
    const hitK = t > tHit ? Math.exp(-(t - tHit) * 9) : 0;
    const reach = smooth(0.0, tHit - 0.1, t);
    ik(P, 'R', [lerp(-0.45, meet.x - 0.04, reach) - hitK * 0.06, lerp(1.0, meet.y, reach), lerp(-0.35, meet.z, reach)], [-0.2, -0.6, -1]);
    ik(P, 'L', [-0.8, 0.93, -0.8], [0, 0, -1]);
    pose(P, { head: [0.05, 0.05, 0] });
    const joy = smooth(tHit, tHit + 0.2, t);
    look(P, 0.3, 0.6); faceSet(P, { brow: 0.012 + joy * 0.015, mouthW: 1.2 + joy * 0.4, mouthH: 0.9 + joy * 2 });
    for (const e of G.eyes) e.scale.y = 1 - joy * 0.5;
    ring.visible = t > tHit && t < tHit + 0.45;
    const ra = clamp((t - tHit) / 0.45);
    ring.position.copy(meet).add(new THREE.Vector3(0.12, 0, 0)); ring.rotation.set(0, PI / 2 - 0.3, 0); ring.scale.setScalar(0.05 + easeOut(ra) * 0.45); ring.material.opacity = 1 - ra;
    stars.userData.items.forEach(({ x: p, r }) => {
      const a = clamp((t - tHit) / 0.5); p.visible = t > tHit && a < 1;
      const ang = r[0] * PI * 2;
      p.position.set(meet.x + 0.1 + Math.cos(ang) * 0.1 * a * 4 * 0.3, meet.y + Math.sin(ang) * a * 0.5, meet.z + (r[1] - 0.5) * 0.4 * a + 0.1);
      p.scale.setScalar(0.035 * (1 - a));
    });
    const punch = t > tHit ? Math.exp(-(t - tHit) * 6) : 0;
    aim(cam, [0.15, 1.42, lerp(4.4, 4.0, t / 1.3) - punch * 0.35], [0.05, 1.1, -0.5]);
    if (t > tHit) shake(cam, t, 0.012 * punch);
  } };
} });

// F2 — tu es son coach de karaté
SCENES.push({ from: T(49), to: T(56), build() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9dcc4);
  const wood = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#c9935a' : '#bd8650'; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, i * 64, w, 2); for (let k = 0; k < 3; k++) g.fillRect(((i * 197 + k * 151) % 512), i * 64, 2, 64); } }, [4, 4]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: wood, r: 0.5 }), [0, 0, 0], [-PI / 2, 0, 0]));
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
    const tm = mesh(box(0.98, 0.04, 1.96), mat(j === 0 && i === 0 ? 0xb54b3a : 0xb9c58a, { r: 0.9 }), [i * 1.0, 0.02, j * 2.0 - 0.6]); scene.add(tm);
  }
  const shoji = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6b4a2b'; g.lineWidth = 10; for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [4, 1.2]);
  scene.add(mesh(new THREE.PlaneGeometry(14, 4.5), mat(0xffffff, { map: shoji, em: 0xfff1d8, ei: 0.15 }), [0, 2.25, -3.2]));
  scene.add(mesh(box(14, 0.3, 0.1), mat(0x6b4a2b), [0, 0.15, -3.15]));
  // bannière
  const ban = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#d61f2c'; g.beginPath(); g.arc(w / 2, 190, 80, 0, 7); g.fill(); g.fillStyle = '#1b1b1b'; g.font = '900 58px Mont'; g.textAlign = 'center'; g.fillText('DOJO', w / 2, 380); g.font = '800 34px Mont'; g.fillText('DU PIGEON', w / 2, 430); });
  scene.add(mesh(box(1.0, 2.0, 0.03), mat(0xffffff, { map: ban }), [0, 2.4, -3.1]));
  scene.add(mesh(cyl(0.03, 0.03, 1.2, 8), mat(0x6b4a2b), [0, 3.42, -3.08], [0, 0, PI / 2]));
  // sac de frappe
  scene.add(mesh(cap(0.25, 0.9, 12), mat(0x9f1d1d, { r: 0.5 }), [-2.0, 1.4, -1.8]));
  scene.add(mesh(cyl(0.01, 0.01, 1.4, 6), mat(0x333333), [-2.0, 2.9, -1.8]));
  // plante
  scene.add(mesh(cyl(0.18, 0.14, 0.3, 16), mat(0x3b3b3b), [2.2, 0.15, -2.6]));
  scene.add(mesh(new THREE.IcosahedronGeometry(0.4, 1), mat(0x3f8f3a, { flat: true }), [2.2, 0.65, -2.6]));
  lights(scene, { sun: [3, 7, 6], int: 2.2, hemi: 1.25, sky: 0xfff5e6, ground: 0xb38457, size: 5 });
  const cam = newCam(46);
  // pigeon en kimono
  const G = pigeon(1); G.root.position.set(-0.05, 0.04, -0.6); G.root.rotation.y = 0.25; scene.add(G.root);
  const gi = mat(0xfafafa, { r: 0.85 });
  G.body.add(mesh(sph(0.44, 32, 24), gi, [0, 0.98, 0.02], [0.25, 0, 0], [0.98, 0.92, 1.24]));
  G.body.add(mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 32), mat(0x111111), [0, 0.86, 0.04], [PI / 2 + 0.25, 0, 0], [1.02, 1.28, 1]));
  for (const s of [1, -1]) G.body.add(mesh(cap(0.03, 0.22, 6), mat(0x111111), [0.12 * s, 0.68, 0.48], [0.3, 0, 0.3 * s]));
  G.head.add(mesh(new THREE.TorusGeometry(0.165, 0.025, 8, 30), mat(0xdc2626), [0, 0.06, -0.01], [PI / 2 - 0.15, 0, 0], [1, 1.1, 1]));
  for (const s of [1, -1]) G.head.add(mesh(box(0.03, 0.18, 0.04), mat(0xdc2626), [0.03 * s, -0.02, -0.19], [0.5, 0, 0.3 * s]));
  // coach
  const P = person({ ...HERO, shirt: 0x1e3a8a, pants: 0x1e3a8a, collar: 0xffffff, cap: 0xf97316, hair: 'short' }); P.root.position.set(0.98, 0.04, -0.1); P.root.rotation.y = -0.65; scene.add(P.root);
  const whistle = group(P.body, [0, 1.42, 0.17]); whistle.add(mesh(cyl(0.025, 0.025, 0.06, 12), mat(0xfacc15, { m: 0.4, r: 0.3 }), [0, 0, 0], [PI / 2, 0, 0]));
  P.body.add(mesh(new THREE.TorusGeometry(0.11, 0.006, 6, 20), mat(0xfacc15), [0, 1.5, 0.04], [PI / 2 + 0.35, 0, 0]));
  const board = group(scene); board.add(mesh(box(0.24, 0.32, 0.015), mat(0x9a6a3a))); board.add(mesh(box(0.2, 0.26, 0.005), mat(0xffffff), [0, -0.01, 0.01]));
  return { scene, cam, update(t, dur) {
    // enchaînement de coups d'aile
    const beat = t * 3.2; const k = Math.floor(beat), f = beat - k;
    const hit = Math.sin(clamp(f / 0.45) * PI);
    const side = k % 2 ? 'wingL' : 'wingR', other = k % 2 ? 'wingR' : 'wingL';
    G[side].rotation.set(-2.2 * hit, 0, (k % 2 ? 1 : -1) * 0.25 * hit); G[other].rotation.set(-0.5, 0, 0);
    G.body.position.y = Math.abs(Math.sin(beat * PI)) * 0.04;
    G.body.rotation.y = (k % 2 ? 0.12 : -0.12) * hit;
    G.legL.rotation.x = 0.25; G.legR.rotation.x = -0.25;
    G.head.rotation.set(-0.1, 0, 0); G.neck.position.z = 0.25 + hit * 0.06;
    for (const e of G.eyes) e.scale.y = 0.65;
    // coach : bras croisés puis note
    idle(P, t); blink(P, t, 2.2, 0.5);
    const nod = Math.sin(t * 6.4) * 0.08;
    pose(P, { head: [0.08 + nod, 0.3, 0] });
    ik(P, 'L', [1.0, 1.15, 0.12], [1, -0.5, 0]);
    const hp = lw(P, 'L'); board.position.set(hp.x - 0.05, hp.y + 0.1, hp.z + 0.05); board.rotation.set(-0.5, -0.65, 0);
    ik(P, 'R', [hp.x - 0.02 + Math.sin(t * 14) * 0.03, hp.y + 0.13, hp.z + 0.08], [-1, -0.5, 0]);
    look(P, -0.5, -0.4); faceSet(P, { brow: -0.005, mouthW: 0.9, mouthH: 0.7 });
    const u = t / dur;
    const a = lerp(-0.1, 0.15, ease(u));
    aim(cam, [Math.sin(a) * 4.9 + 0.35, lerp(1.35, 1.45, u), Math.cos(a) * 4.9 - 0.4], [0.4, 1.0, -0.4]);
  } };
} });

// G — le permis poids lourd sur un toboggan
SCENES.push({ from: T(56), to: T(65), build() {
  const scene = new THREE.Scene(); outdoors(scene);
  scene.add(mesh(cyl(4.5, 4.5, 0.03, 40), mat(0xe8cf98, { r: 1 }), [0.5, 0.015, 3.2]));
  const S = slide(); scene.add(S);
  for (const [x, z, s] of [[-5, -4, 1.3], [4.5, -5, 1.2], [-6, 4, 1.1], [7, 2, 1.4], [0, -9, 1.6]]) { const tr = tree(s); tr.position.set(x, 0, z); scene.add(tr); }
  // balançoire
  const sw = group(scene, [-3.6, 0, 1]); const red = mat(0xef4444);
  for (const s of [1, -1]) { sw.add(mesh(cyl(0.05, 0.05, 2.6, 8), red, [s * 1.1, 1.2, 0.5], [0.35, 0, 0])); sw.add(mesh(cyl(0.05, 0.05, 2.6, 8), red, [s * 1.1, 1.2, -0.5], [-0.35, 0, 0])); }
  sw.add(mesh(cyl(0.05, 0.05, 2.4, 8), red, [0, 2.42, 0], [0, 0, PI / 2]));
  for (const x of [-0.5, 0.5]) { sw.add(mesh(cyl(0.01, 0.01, 1.8, 4), mat(0x666666), [x, 1.5, 0])); sw.add(mesh(box(0.45, 0.04, 0.18), mat(0x1d4ed8), [x, 0.6, 0])); }
  // cônes
  for (let i = 0; i < 4; i++) { scene.add(mesh(new THREE.ConeGeometry(0.14, 0.4, 16), mat(0xf97316), [1.0 + i * 0.0, 0.2, 7.2 + i * 0.9])); scene.add(mesh(cyl(0.11, 0.11, 0.06, 16, true), mat(0xffffff), [1.0, 0.22, 7.2 + i * 0.9])); }
  clouds(scene, [[-8, 10, -20, 1.8], [6, 12, -22, 2.2], [15, 9, -15, 1.4]]);
  lights(scene, { sun: [7, 11, 8], int: 2.6, hemi: 1.0, size: 9, target: [0, 1, 3] });
  const cam = newCam(44);
  const Tk = truck(); Tk.g.scale.setScalar(0.8); scene.add(Tk.g);
  Tk.g.traverse((o) => { if (o.material && o.material.color && o.material.color.getHex() === 0x1e3a5f) { o.material = mat(0x1e3a5f, { op: 0.35, r: 0.1, unique: true }); } });
  const pg = pigeon(0.42); pg.root.position.set(0, -0.62 + 0.35, -0.1); pg.root.rotation.y = 0; Tk.cabin.add(pg.root);
  pg.legL.visible = pg.legR.visible = false;
  // examinateur
  const P = person({ shirt: 0xf8fafc, pants: 0x334155, hair: 'short', hairC: 0x6b6b6b, skin: 0xe2a77f, glasses: 0x111111, collar: 0x1d4ed8, shoes: 0x111111 }); P.root.position.set(1.55, 0, 8.6); P.root.rotation.y = -0.93; scene.add(P.root);
  const clip = group(scene); clip.add(mesh(box(0.24, 0.32, 0.015), mat(0x9a6a3a))); clip.add(mesh(box(0.2, 0.26, 0.005), mat(0xffffff), [0, -0.01, 0.01]));
  const { H: SH, L, ang, start } = S.userData;
  return { scene, cam, update(t, dur) {
    const t0 = 0.35, t1 = 1.55;
    const u = clamp((t - t0) / (t1 - t0));
    const along = easeIn(u) * L;
    let pos, pitch;
    if (t < t0) { pos = new THREE.Vector3(0, SH + 0.05, lerp(-0.2, 0.4, t / t0)); pitch = 0; }
    else if (u < 1) { pos = new THREE.Vector3(0, start.y - Math.sin(ang) * along + 0.06, start.z + Math.cos(ang) * along); pitch = ang; }
    else { const r = t - t1; const ex = easeOut(clamp(r / 0.6)) * 0.9; pos = new THREE.Vector3(0, 0.38 + Math.abs(Math.sin(clamp(r / 0.35) * PI)) * 0.15 * Math.exp(-r * 3), start.z + Math.cos(ang) * L + ex); pitch = ang * Math.exp(-r * 10); }
    Tk.g.position.copy(pos); Tk.g.rotation.set(pitch, 0, 0);
    pg.head.rotation.set(0, Math.sin(t * 3) * 0.2, 0); for (const e of pg.eyes) e.scale.setScalar(1 + (u > 0 && u < 1 ? 0.3 : 0));
    pg.wingL.rotation.set(-1.2, 0, 0.3); pg.wingR.rotation.set(-1.2, 0, -0.3);
    // examinateur : coche sur le bloc-notes à l'arrivée
    idle(P, t); blink(P, t, 2.4, 1.3);
    P.root.updateMatrixWorld(true); const cp = P.root.localToWorld(new THREE.Vector3(0.12, 1.12, 0.25));
    ik(P, 'L', cp.toArray(), [1, -0.5, 0.5]);
    const hp = lw(P, 'L'); clip.position.set(hp.x - 0.06, hp.y + 0.1, hp.z - 0.02); clip.rotation.set(-0.6, -0.93, 0);
    const tick = t > t1 + 0.3 ? Math.sin((t - t1 - 0.3) * 22) * 0.04 * (t < t1 + 0.9 ? 1 : 0) : 0;
    ik(P, 'R', [hp.x - 0.05 + tick, hp.y + 0.15, hp.z + 0.12 + tick], [-1, -0.5, 0]);
    const follow = clamp((pos.z - 1) / 6);
    pose(P, { head: [lerp(-0.25, 0.25, follow), lerp(0.4, 0.0, follow), 0] }); look(P, 0, 0.2);
    faceSet(P, { brow: t > t1 + 0.2 ? 0.02 : -0.005, mouthW: 0.8, mouthH: t > t1 + 0.2 ? 1.5 : 0.6 });
    const v = t / dur;
    aim(cam, [lerp(-1.6, -1.1, ease(v)), lerp(1.7, 1.45, v), lerp(13.2, 12.6, v)], [0.15, lerp(2.3, 1.2, ease(v)), lerp(3.5, 6.5, ease(v))]);
  } };
} });

// H — mamie devient pilote de fusée
SCENES.push({ from: T(65), to: END, build() {
  const scene = new THREE.Scene(); outdoors(scene, { ground: 0xe0b27a });
  scene.background = skyTex('#2f7fe0', '#ffe2b8', '#86c0ff');
  scene.fog = new THREE.Fog(0xf3d9b4, 25, 80);
  for (const [x, z, s, c] of [[-18, -30, 6, 0xc9814f], [10, -38, 8, 0xb9714a], [28, -26, 5, 0xd08e5a], [-34, -20, 5, 0xc27a4c]]) { scene.add(mesh(cyl(s * 0.8, s, s * 0.7, 7), mat(c, { flat: true }), [x, s * 0.35, z])); }
  for (const [x, z] of [[-4, 3], [5.5, 2], [-7, -3], [8, -6]]) { const c = group(scene, [x, 0, z]); c.add(mesh(cap(0.18, 1.2, 8), mat(0x3f9a4a, { flat: true }), [0, 0.8, 0])); c.add(mesh(cap(0.1, 0.4, 8), mat(0x3f9a4a, { flat: true }), [0.25, 1.0, 0], [0, 0, -0.9])); }
  scene.add(mesh(cyl(2.2, 2.4, 0.35, 32), mat(0xbdbab3, { r: 0.9 }), [0, 0.175, 0]));
  // tour de lancement
  const tw = group(scene, [-1.9, 0.35, -0.4]); const tm = mat(0xd94b2b, { r: 0.5, m: 0.3 });
  for (const x of [-0.35, 0.35]) for (const z of [-0.35, 0.35]) tw.add(mesh(box(0.08, 6.6, 0.08), tm, [x, 3.3, z]));
  for (let y = 0.4; y < 6.6; y += 0.55) { tw.add(mesh(box(0.78, 0.05, 0.05), tm, [0, y, 0.35])); tw.add(mesh(box(0.78, 0.05, 0.05), tm, [0, y, -0.35])); tw.add(mesh(box(0.05, 0.05, 0.78), tm, [0.35, y, 0])); tw.add(mesh(box(0.05, 0.05, 0.78), tm, [-0.35, y, 0])); tw.add(mesh(box(0.05, 0.75, 0.05), tm, [0, y + 0.27, 0.35], [0, 0, 0.9])); }
  const arm = group(tw, [0.35, 4.2, 0]); arm.add(mesh(box(1.0, 0.12, 0.3), tm, [0.5, 0, 0]));
  clouds(scene, [[-10, 14, -30, 2], [9, 17, -34, 2.4], [-2, 22, -40, 2.8]]);
  lights(scene, { sun: [6, 14, 9], int: 2.8, hemi: 0.95, sky: 0xd7ecff, ground: 0xd0a070, size: 8, target: [0, 3, 0] });
  const cam = newCam(42);
  const R = rocket(); R.g.position.set(0, 0.35, 0); scene.add(R.g);
  const M = person(MAMIE);
  const head = M.head; head.removeFromParent(); R.win.add(head); head.position.set(0, -0.05, 0.02); head.scale.setScalar(1.35); head.rotation.set(0, 0, 0);
  // lunettes d'aviatrice
  const gog = group(head, [0, 0.11, 0.06]);
  gog.add(mesh(cyl(0.155, 0.155, 0.04, 28, true), mat(0x6b3f1f, { side: THREE.DoubleSide }), [0, 0, -0.06], [-0.25, 0, 0], [1, 1, 1.1]));
  for (const s of [1, -1]) { gog.add(mesh(cyl(0.045, 0.045, 0.04, 16), mat(0xb08d57, { m: 0.6, r: 0.3 }), [0.055 * s, 0.01, 0.07], [PI / 2 - 0.3, 0, 0])); gog.add(mesh(cyl(0.036, 0.036, 0.045, 16), mat(0x7cc7ff, { r: 0.05, m: 0.3 }), [0.055 * s, 0.01, 0.075], [PI / 2 - 0.3, 0, 0])); }
  const flames = group(R.g, [0, 0.2, 0]);
  const fl1 = mesh(new THREE.ConeGeometry(0.42, 1.6, 20, 1, true), mat(0xffb020, { em: 0xff8a00, ei: 2.2, op: 0.95, unique: true }), [0, -0.8, 0], [PI, 0, 0]); fl1.castShadow = false; flames.add(fl1);
  const fl2 = mesh(new THREE.ConeGeometry(0.25, 1.0, 16, 1, true), mat(0xfff6c0, { em: 0xffffff, ei: 2.5, unique: true }), [0, -0.5, 0], [PI, 0, 0]); fl2.castShadow = false; flames.add(fl2);
  const smoke = puffs(46, mat(0xf2efe9, { r: 1, flat: true, op: 0.95, unique: true }), 31); scene.add(smoke);
  const glow = new THREE.PointLight(0xffa040, 0, 12, 1.5); glow.position.set(0, 0.4, 1.0); scene.add(glow);
  const tIgn = T(67) - T(65) + 0.1, tLift = T(70) - T(65);
  return { scene, cam, update(t, dur) {
    blink(M, t, 2.3, 0.7);
    const ign = t > tIgn;
    const rise = t > tLift ? 0.9 * Math.pow(t - tLift, 2.3) + 0.4 * (t - tLift) : 0;
    const rumble = ign ? 0.012 * smooth(tIgn, tIgn + 0.4, t) : 0;
    R.g.position.set(noise1(t * 30, 2) * rumble, 0.35 + rise, noise1(t * 30, 5) * rumble);
    flames.visible = ign;
    const fk = 1 + Math.sin(t * 47) * 0.12 + Math.sin(t * 31) * 0.08;
    flames.scale.set(1, (ign ? smooth(tIgn, tIgn + 0.3, t) : 0) * fk * (1 + rise * 0.15), 1);
    glow.intensity = ign ? 30 * fk : 0;
    smoke.userData.items.forEach(({ x: p, r }, i) => {
      const birth = tIgn + r[0] * 2.6;
      const a = (t - birth) / 1.6;
      p.visible = a > 0 && a < 1;
      const ang = r[1] * PI * 2, spread = easeOut(clamp(a)) * (1.6 + r[2] * 2.2);
      const by = birth > tLift ? 0.35 + (0.9 * Math.pow(birth - tLift, 2.3) + 0.4 * (birth - tLift)) : 0.3;
      p.position.set(Math.cos(ang) * spread, by + 0.3 + r[3] * 0.8 * a, Math.sin(ang) * spread * 0.7 + 0.3);
      p.scale.setScalar(0.3 + easeOut(clamp(a)) * (0.7 + r[2] * 0.6));
    });
    // mamie : sérieuse puis grand sourire au décollage
    const happy = smooth(tLift - 0.1, tLift + 0.2, t);
    faceSet(M, { brow: lerp(-0.012, 0.02, happy), browTilt: lerp(0.2, 0, happy), mouthW: lerp(0.8, 1.5, happy), mouthH: lerp(0.7, 3.2, happy) });
    look(M, 0, 0); head.rotation.set(0, Math.sin(t * 2) * 0.05, 0);
    // caméra : gros plan hublot → plan large → suit la fusée
    const winY = 0.35 + rise + 3.2;
    const back = ease(smooth(0.75, 1.9, t));
    const pos = [lerp(0.4, 4.6, back), lerp(winY - 0.05, 2.6 + rise * 0.55, back), lerp(1.95, 10.5, back)];
    const tgt = [lerp(0, 0, back), lerp(winY, 3.2 + rise * 0.8, back), lerp(0.7, 0, back)];
    aim(cam, pos, tgt);
    if (ign) shake(cam, t, 0.02 * smooth(tIgn, tIgn + 0.5, t));
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['grand-mère', 'baguettes', 'trottinette', 'micro-ondes', 'erreur', 'cravate', 'frigo', 'pigeon', 'check', 'karaté', 'toboggan', 'fusée', 'poids', 'lourd', 'pilote']);
function caption(t) {
  let idx = -1;
  for (let i = 0; i < WORDS.length; i++) if (WORDS[i].start <= t + 0.02) idx = i;
  const last = WORDS[WORDS.length - 1];
  if (idx < 0 || t > last.end + 0.6) { capEl.textContent = ''; return; }
  const w = WORDS[idx].w.replace(/[.,!?;:]+$/, '');
  capEl.textContent = w;
  capEl.className = HL.has(w.toLowerCase()) ? 'hl' : '';
  const age = t - WORDS[idx].start;
  const s = lerp(0.72, 1, backOut(clamp(age / 0.13)));
  capEl.style.transform = `scale(${s}) rotate(${(idx % 2 ? 1 : -1) * 1.2}deg)`;
}
window.renderAt = (t) => {
  const s = built.find((x) => t >= x.from && t < x.to) || built[built.length - 1];
  s.update(t - s.from, s.to - s.from);
  renderer.render(s.scene, s.cam);
  caption(t);
  return true;
};
window.END = END;
window.ready = true;
