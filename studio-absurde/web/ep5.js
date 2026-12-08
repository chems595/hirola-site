// Épisode 5 — « allô doudou » : la baguette, le pigeon chiki brrr, Ronaldo, Macron et Poutine, la tour Eiffel.
// Rendu image par image, piloté par window.renderAt(t). Tout est fonction pure du temps.
import * as THREE from 'three';
import {
  PI, clamp, lerp, ease, easeOut, easeIn, backOut, smooth, rand, noise1, mat, mesh, group, box, sph, cyl, cap, rbox,
  canvasTex, skyTex, lights, person, idle, blink, look, walk, puffs, scooter, tree, pigeon, baguette, lamppost,
} from './lib.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);
await document.fonts.load('900 60px Mont');

const BUILD = new URLSearchParams(location.search).get('build') || 'build/ep5';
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

function tricolorTex() { return canvasTex(96, 64, (g, w, h) => { g.fillStyle = '#002395'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#fff'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#ed2939'; g.fillRect((2 * w) / 3, 0, w / 3, h); }); }
function makeMacron() { const P = person({ shirt: 0x1e2a44, pants: 0x1e2a44, hair: 'short', hairC: 0x5a4330, skin: 0xf2c6a2, collar: 0xffffff, shoes: 0x111111 }); necktie(P, 0x1e3a8a); P.body.add(mesh(box(0.035, 0.024, 0.01), mat(0xffffff, { map: tricolorTex() }), [0.12, 1.42, 0.15])); return P; }
function makePoutine() { const P = person({ shirt: 0x2b2f36, pants: 0x2b2f36, hair: 'short', hairC: 0xc9b38c, skin: 0xf3d2b4, collar: 0xffffff, shoes: 0x111111, browC: 0xb59a74 }); necktie(P, 0x7f1d1d); return P; }
function confetti(scene, n, spread, cz, t0) {
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 }), n);
  const cc = [0xffd34d, 0xe11d48, 0xf8fafc, 0x3b82f6, 0x22c55e]; for (let i = 0; i < n; i++) conf.setColorAt(i, new THREE.Color(cc[i % 5]));
  conf.castShadow = false; scene.add(conf); const d = new THREE.Object3D();
  return (t) => { for (let i = 0; i < n; i++) { const born = t0 + rand(i) * 1.2; const a = t - born; const y = 5.5 - a * (1.1 + rand(i + 5) * 0.6); d.position.set((rand(i + 10) - 0.5) * spread[0] + Math.sin(t * 2 + i) * 0.2, a > 0 ? Math.max(0.32, y) : 50, cz + (rand(i + 20) - 0.5) * spread[1]); d.rotation.set(t * (2 + rand(i) * 4), t * 3 + i, i); d.updateMatrix(); conf.setMatrixAt(i, d.matrix); } conf.instanceMatrix.needsUpdate = true; };
}
// prof assis au bureau, face à la classe
function seatProf(scene) { const P = person(PROF); P.root.position.set(0, 0, -3.12); sit(P, 0.5); scene.add(P.root); P.head.add(mesh(cap(0.012, 0.05, 6), mat(0x9ca3af), [0, -0.05, 0.14], [0, 0, PI / 2])); scene.add(mesh(box(0.5, 0.05, 0.45), mat(0x1f2937), [0, 0.48, -3.12])); return P; }
function profDesk(P, tag) { ik(P, 'L', V(0.22, 0.83, -2.85), [0.6, -0.5, -0.3], tag); ik(P, 'R', V(-0.22, 0.83, -2.85), [-0.6, -0.5, -0.3], tag); }


// ================= personnages =================
const HERO = { shirt: 0xf97316, pants: 0x27406b, hair: 'short', hairC: 0x3b2416, shoes: 0xf4f4f5, collar: 0xf97316 };
function makeRonaldo() {
  const P = person({ shirt: 0xc8102e, pants: 0x0f5132, hair: 'short', hairC: 0x15100c, skin: 0xd9a47c, shoes: 0xf4f4f5, collar: 0x0f5132, sleeves: 'short' });
  const num = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 110px Mont'; g.textAlign = 'center'; g.fillText('7', w / 2, 104); });
  const nm = mat(0xffffff, { map: num, unique: true }); nm.transparent = true; nm.alphaTest = 0.4;
  P.body.add(mesh(new THREE.PlaneGeometry(0.2, 0.2), nm, [0, 1.3, -0.152], [0, PI, 0]));
  P.body.add(mesh(new THREE.PlaneGeometry(0.1, 0.1), nm, [0.08, 1.38, 0.15], [0, 0, 0]));
  return P;
}
function blush(P) { const m = mat(0xff7a9a, { op: 0, unique: true }); for (const s of [1, -1]) P.head.add(mesh(sph(0.03, 12, 8), m, [0.085 * s, -0.025, 0.115], [0, 0, 0], [1, 0.6, 0.3])); return m; }
function heartGeo(s = 0.1) {
  const h = new THREE.Shape(); h.moveTo(0, -0.5 * s);
  h.bezierCurveTo(-0.15 * s, -0.3 * s, -0.55 * s, -0.1 * s, -0.5 * s, 0.2 * s); h.bezierCurveTo(-0.45 * s, 0.5 * s, -0.05 * s, 0.55 * s, 0, 0.25 * s);
  h.bezierCurveTo(0.05 * s, 0.55 * s, 0.45 * s, 0.5 * s, 0.5 * s, 0.2 * s); h.bezierCurveTo(0.55 * s, -0.1 * s, 0.15 * s, -0.3 * s, 0, -0.5 * s);
  const g = new THREE.ExtrudeGeometry(h, { depth: 0.04 * s * 4, bevelEnabled: true, bevelThickness: 0.02 * s * 4, bevelSize: 0.02 * s * 4, bevelSegments: 3 }); g.center(); return g;
}
function hearts(scene, n, seed) { const g = puffs(n, mat(0xff2d55, { r: 0.35, em: 0xff2d55, ei: 0.25 }), seed); g.userData.items.forEach((it) => { it.x.geometry = heartGeo(1); }); scene.add(g); return g; }
// baguette qui parle (visage sur le flanc)
function talkingBaguette(len = 0.62, upright = false) {
  const g = new THREE.Group(); const b = baguette(len); g.add(b); const P = { g, b };
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(g, upright ? [-len * 0.32, s * 0.03, 0.042] : [-len * 0.32 + s * 0.045, 0.02, 0.038]); e.add(mesh(sph(0.026, 14, 10), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.15, 0.6])); const pu = mesh(sph(0.013, 10, 8), mat(0x111111), [0, 0, 0.014]); e.add(pu); e.userData.pupil = pu; P.eyes.push(e); }
  P.mouth = mesh(sph(0.022, 14, 10), mat(0x5b1f22), upright ? [-len * 0.32 + 0.055, 0, 0.042] : [-len * 0.32, -0.022, 0.04], [0, 0, upright ? PI / 2 : 0], [1.3, 0.3, 0.5]); g.add(P.mouth);
  return P;
}
function phoneCard() {
  const t = canvasTex(400, 640, (g, w, h) => {
    g.fillStyle = '#111827'; g.beginPath(); g.roundRect(0, 0, w, h, 50); g.fill();
    g.fillStyle = '#d99a4e'; g.beginPath(); g.arc(w / 2, 170, 80, 0, 7); g.fill();
    g.fillStyle = '#f2d29b'; for (let i = 0; i < 3; i++) { g.save(); g.translate(w / 2 - 40 + i * 40, 170); g.rotate(0.9); g.fillRect(-6, -25, 12, 50); g.restore(); }
    g.fillStyle = '#fff'; g.font = '900 54px Mont'; g.textAlign = 'center'; g.fillText('Baguette', w / 2, 320);
    g.fillStyle = '#ff2d55'; g.beginPath(); const hx = w / 2, hy = 360; g.moveTo(hx, hy + 30); g.bezierCurveTo(hx - 40, hy + 5, hx - 35, hy - 25, hx, hy - 8); g.bezierCurveTo(hx + 35, hy - 25, hx + 40, hy + 5, hx, hy + 30); g.fill();
    g.fillStyle = '#9ca3af'; g.font = '800 34px Mont'; g.fillText('appel entrant…', w / 2, 440);
    g.fillStyle = '#ef4444'; g.beginPath(); g.arc(110, 545, 52, 0, 7); g.fill(); g.fillStyle = '#22c55e'; g.beginPath(); g.arc(290, 545, 52, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.arc(290, 545, 22, PI * 0.15, PI * 0.85); g.stroke(); g.beginPath(); g.arc(110, 560, 22, PI * 1.15, PI * 1.85); g.stroke();
  });
  const m = mat(0xffffff, { map: t, unique: true, r: 0.4 }); m.transparent = true; m.alphaTest = 0.3;
  const p = mesh(new THREE.PlaneGeometry(0.25, 0.4), m); p.castShadow = false; return p;
}

// ================= décors =================
function kitchen(scene) {
  scene.background = new THREE.Color(0xfdf3e1);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f1f5f9' : '#334155'; g.fillRect(x * 32, y * 32, 32, 32); } }, [8, 8]), r: 0.4 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const tiles = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e6f2ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#c6ddd6'; for (let i = 0; i <= 8; i++) { g.fillRect(i * 32, 0, 2, h); g.fillRect(0, i * 32, w, 2); } }, [10, 4]);
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), mat(0xffffff, { map: tiles, r: 0.5 }), [0, 2, -1.45]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), mat(0xf6d9a8), [-3, 2, 0], [0, PI / 2, 0]));
  const wood = mat(0x8b5a2b, { r: 0.6 }), top = mat(0xf5f5f4, { r: 0.35 });
  scene.add(mesh(box(4.4, 0.86, 0.62), mat(0x5aa69a, { r: 0.5 }), [0, 0.43, -1.1]));
  scene.add(mesh(box(4.5, 0.06, 0.68), top, [0, 0.89, -1.08]));
  for (let i = 0; i < 6; i++) scene.add(mesh(box(0.7, 0.7, 0.01), mat(0x6bb8aa), [-1.8 + i * 0.73, 0.43, -0.785]));
  for (let i = 0; i < 6; i++) scene.add(mesh(box(0.14, 0.02, 0.02), mat(0xd4d4d8, { m: 0.6 }), [-1.8 + i * 0.73, 0.72, -0.77]));
  // étagère + objets
  scene.add(mesh(box(1.6, 0.04, 0.25), wood, [0.6, 1.75, -1.32]));
  for (const [x, c, h] of [[0.0, 0xef4444, 0.22], [0.25, 0xfacc15, 0.16], [0.55, 0x3b82f6, 0.26], [0.95, 0x22c55e, 0.18], [1.2, 0xf97316, 0.2]]) scene.add(mesh(cyl(0.06, 0.06, h, 14), mat(c, { r: 0.4 }), [x, 1.77 + h / 2, -1.32]));
  // fenêtre
  const win = group(scene, [-1.5, 1.85, -1.44]); win.add(mesh(new THREE.PlaneGeometry(1.0, 0.8), mat(0xffffff, { map: skyTex('#6fb7ff', '#dff1ff'), em: 0xffffff, ei: 0.45 }))); for (const [x, y, w, h] of [[0, 0.42, 1.1, 0.05], [0, -0.42, 1.1, 0.07], [-0.52, 0, 0.05, 0.85], [0.52, 0, 0.05, 0.85], [0, 0, 0.04, 0.8]]) win.add(mesh(box(w, h, 0.04), mat(0xffffff), [x, y, 0.02]));
  // grille-pain, planche à découper
  scene.add(mesh(rbox(0.32, 0.2, 0.18, 0.04), mat(0xd4d4d8, { m: 0.7, r: 0.25 }), [1.25, 1.02, -1.15]));
  scene.add(mesh(box(0.6, 0.03, 0.34), wood, [0.1, 0.935, -1.05]));
  lights(scene, { sun: [-3, 5, 4], int: 2.0, hemi: 1.1, sky: 0xffffff, ground: 0xb3a28a, size: 4, target: [0, 0.8, -0.5] });
}
function facadeTex() {
  return canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = '#efe2c6'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,100,70,.18)'; for (let y = 0; y < h; y += 24) g.fillRect(0, y, w, 2);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const x = 40 + c * 165, y = 60 + r * 220;
      g.fillStyle = '#2c3e50'; g.fillRect(x, y, 90, 150); g.fillStyle = '#7fa7c9'; g.fillRect(x + 6, y + 6, 36, 138); g.fillRect(x + 48, y + 6, 36, 138);
      g.fillStyle = '#1f2937'; g.fillRect(x - 12, y + 120, 114, 8); for (let k = 0; k < 9; k++) g.fillRect(x - 10 + k * 13, y + 128, 3, 30); g.fillRect(x - 12, y + 156, 114, 5);
    }
    g.fillStyle = '#4b5563'; g.fillRect(0, h - 60, w, 60); g.fillStyle = '#9ca3af'; g.fillRect(0, 0, w, 30);
  });
}
function street(scene, { facade = true } = {}) {
  scene.background = skyTex('#59a8ff', '#e3f2ff');
  const road = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4b5058'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect((i * 37) % w, (i * 91) % h, 2, 2); } }, [16, 16]);
  scene.add(mesh(new THREE.PlaneGeometry(60, 40), mat(0xffffff, { map: road, r: 0.9 }), [0, 0, 0], [-PI / 2, 0, 0]));
  for (let i = -12; i < 12; i++) scene.add(mesh(box(1.2, 0.005, 0.12), mat(0xf8fafc), [i * 2.5, 0.003, 1.2]));
  scene.add(mesh(box(60, 0.14, 2.4), mat(0xbdb6a8, { r: 0.8 }), [0, 0.07, -2.6]));
  if (facade) { const f = facadeTex(); for (let i = -3; i <= 3; i++) { scene.add(mesh(box(7.6, 9, 0.3), mat(0xffffff, { map: f, r: 0.85 }), [i * 7.7, 4.5, -4.0])); scene.add(mesh(box(7.7, 0.3, 0.6), mat(0x6b7280), [i * 7.7, 9.1, -3.85])); } }
  for (let i = -4; i <= 4; i++) { const l = lamppost(); l.position.set(i * 4.2 + 1, 0.14, -1.7); scene.add(l); }
  lights(scene, { sun: [5, 10, 7], int: 2.3, hemi: 1.0, sky: 0xdff1ff, ground: 0x8a8070, size: 8 });
}
function garbageTruck() {
  const g = new THREE.Group(); const P = { g };
  const green = mat(0x2f9e44, { r: 0.45 }), white = mat(0xf8fafc, { r: 0.5 }), blk = mat(0x161616, { r: 0.6 }), glass = mat(0x1e3a5f, { r: 0.1, m: 0.3 }), hub = mat(0xd4d4d8, { m: 0.6, r: 0.3 });
  const lbl = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#2f9e44'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 120px Mont'; c.textAlign = 'center'; c.fillText('POUBELLES', w / 2, 170); });
  const body = group(g); P.body = body;
  body.add(mesh(rbox(2.3, 1.45, 1.3, 0.1), green, [-0.35, 1.15, 0]));
  for (const s of [1, -1]) body.add(mesh(new THREE.PlaneGeometry(2.0, 0.5), mat(0xffffff, { map: lbl }), [-0.35, 1.2, 0.652 * s], [0, s > 0 ? 0 : PI, 0]));
  body.add(mesh(rbox(0.95, 1.05, 1.25, 0.12), white, [1.3, 0.98, 0]));
  body.add(mesh(box(0.02, 0.42, 1.0), glass, [1.78, 1.2, 0]));
  for (const s of [1, -1]) body.add(mesh(box(0.5, 0.36, 0.02), glass, [1.38, 1.22, 0.628 * s]));
  body.add(mesh(box(0.5, 1.1, 1.32), mat(0x237a35, { r: 0.5 }), [-1.62, 1.05, 0]));
  body.add(mesh(box(3.5, 0.18, 1.1), mat(0x374151), [0, 0.38, 0]));
  for (const s of [1, -1]) body.add(mesh(sph(0.07, 12, 8), mat(0xfff3c4, { em: 0xfff3c4, ei: 0.6 }), [1.78, 0.68, 0.42 * s], [0, 0, 0], [0.5, 1, 1]));
  body.add(mesh(cyl(0.08, 0.08, 0.06, 12), mat(0xf59e0b, { em: 0xf59e0b, ei: 0.8 }), [1.3, 1.54, 0]));
  for (const x of [1.2, -0.4, -1.2]) for (const s of [1, -1]) { g.add(mesh(cyl(0.3, 0.3, 0.2, 22), blk, [x, 0.3, 0.55 * s], [PI / 2, 0, 0])); g.add(mesh(cyl(0.14, 0.14, 0.21, 12), hub, [x, 0.3, 0.55 * s], [PI / 2, 0, 0])); }
  P.top = 1.875;
  return P;
}
function eiffel() {
  const lat = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#6b4a2f'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); }, [4, 6]);
  const m = mat(0xffffff, { map: lat, r: 0.6, side: THREE.DoubleSide, unique: true }); m.transparent = true; m.alphaTest = 0.4;
  const solid = mat(0x6b4a2f, { r: 0.55 });
  const frustum = (hwB, hwT, h) => { const geo = new THREE.CylinderGeometry(hwT * Math.SQRT2, hwB * Math.SQRT2, h, 4, 1, true); geo.rotateY(PI / 4); const x = mesh(geo, m, [0, h / 2, 0]); return x; };
  const root = new THREE.Group(); const P = { root };
  const t1 = group(root); P.t1 = t1;
  t1.add(frustum(1.35, 0.62, 1.9));
  // arches du bas
  for (let i = 0; i < 4; i++) { const a = group(t1, [0, 0, 0], [0, (i * PI) / 2, 0]); a.add(mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 24, PI), solid, [0, 0.0, 1.0], [0, 0, 0], [1, 1.05, 1])); }
  t1.add(mesh(box(1.55, 0.14, 1.55), solid, [0, 1.95, 0]));
  const t2 = group(t1, [0, 2.02, 0]); P.t2 = t2;
  t2.add(frustum(0.6, 0.34, 1.75)); t2.add(mesh(box(0.85, 0.12, 0.85), solid, [0, 1.8, 0]));
  const t3 = group(t2, [0, 1.86, 0]); P.t3 = t3;
  t3.add(frustum(0.33, 0.06, 2.9)); t3.add(mesh(box(0.2, 0.18, 0.2), solid, [0, 2.95, 0])); t3.add(mesh(cyl(0.02, 0.03, 0.6, 8), solid, [0, 3.35, 0]));
  // lunettes de soleil
  const gm = mat(0x0b0b0f, { r: 0.15, m: 0.5 });
  for (const s of [1, -1]) t3.add(mesh(rbox(0.2, 0.12, 0.03, 0.03), gm, [0.12 * s, 1.85, 0.24]));
  t3.add(mesh(box(0.1, 0.025, 0.02), gm, [0, 1.88, 0.24]));
  P.mouth = mesh(sph(0.07, 16, 10), mat(0x3b0d12), [0, 1.55, 0.29], [0, 0, 0], [1.3, 0.5, 0.3]); t3.add(P.mouth);
  // bras qui dansent (au 2e étage)
  for (const s of [1, -1]) {
    const sh = group(t2, [0.5 * s, 1.75, 0]); sh.rotation.order = 'XYZ';
    sh.add(mesh(cyl(0.05, 0.05, 0.9, 8), solid, [0, 0.45, 0])); sh.add(mesh(sph(0.11, 14, 10), mat(0xffffff, { r: 0.5 }), [0, 0.95, 0]));
    P[s > 0 ? 'armL' : 'armR'] = sh;
  }
  return P;
}
function park(scene) {
  scene.background = skyTex('#4ea3ff', '#ffe9c7', '#bfe0ff');
  const grass = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5fae4a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)'; g.fillRect((i * 37) % w, (i * 91) % h, 2, 3); } }, [20, 20]);
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat(0xffffff, { map: grass, r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  for (const [x, z, s] of [[-4, -6, 1.3], [4.5, -5, 1.2], [-6, -1, 1.1], [6.5, 0, 1.3], [-3, -12, 1.5], [3, -13, 1.6]]) { const tr = tree(s, 0x3f8f3c); tr.position.set(x, 0, z); scene.add(tr); }
  lights(scene, { sun: [6, 12, 8], int: 2.4, hemi: 1.0, sky: 0xdff1ff, ground: 0x5fae4a, size: 9 });
}
function arch(scene, pos) {
  const g = group(scene, pos); const white = mat(0xf8fafc, { r: 0.5 });
  g.add(mesh(new THREE.TorusGeometry(1.05, 0.05, 8, 40, PI), white, [0, 1.4, 0]));
  for (const s of [1, -1]) g.add(mesh(cyl(0.05, 0.05, 1.4, 10), white, [1.05 * s, 0.7, 0]));
  const fc = [0xff7aa2, 0xffffff, 0xfacc15, 0xf472b6, 0xfb7185];
  for (let i = 0; i < 34; i++) { const a = (i / 33) * PI; const r = 1.05; g.add(mesh(sph(0.09 + rand(i) * 0.04, 10, 8), mat(fc[i % 5], { r: 0.6 }), [Math.cos(a) * r + (rand(i + 3) - 0.5) * 0.08, 1.4 + Math.sin(a) * r, (rand(i + 7) - 0.5) * 0.1])); }
  for (let i = 0; i < 10; i++) for (const s of [1, -1]) g.add(mesh(sph(0.08, 10, 8), mat(fc[(i + 2) % 5], { r: 0.6 }), [1.05 * s + (rand(i) - 0.5) * 0.1, 0.15 + i * 0.13, 0.04]));
  return g;
}
function rays(scene, pos, r = 6) {
  const t = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#ffb020' : '#ffe14d'; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, w, (i / 24) * PI * 2, ((i + 1) / 24) * PI * 2); g.fill(); } });
  const m = mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: t })); m.position.set(...pos); scene.add(m); return m;
}

// ================= scènes =================
const SCENES = [];
const tClip1 = T(29), tClip2 = T(71);

// A — la baguette t'appelle : « allô doudou »
SCENES.push({ from: 0, to: T(9), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const B = talkingBaguette(0.62); B.g.position.set(0.1, 0.99, -1.0); scene.add(B.g);
  const card = phoneCard(); scene.add(card);
  const P = person(HERO); P.root.position.set(-0.65, 0, -0.35); P.root.rotation.y = 0.75; scene.add(P.root);
  const H = hearts(scene, 8, 3);
  return { scene, cam: newCam(38), update(t, dur) {
    const vib = Math.sin(t * 2 * PI * 18) * (Math.sin(t * 2 * PI * 1.2) > -0.2 ? 1 : 0);
    B.g.position.x = 0.1 + vib * 0.006; B.g.rotation.z = vib * 0.03;
    const speak = t > T(7) - 0.05 && t < T(8) + 0.45;
    B.mouth.scale.set(1.3, speak ? 0.4 + talk(t) * 1.2 : 0.3, 0.5);
    for (const e of B.eyes) e.scale.y = speak ? 0.35 : 1;
    look({ eyes: B.eyes }, 0, 0.3);
    card.position.set(0.1, 1.32 + Math.sin(t * 3) * 0.02, -0.95); card.scale.setScalar(backOut(clamp((t - 0.15) / 0.3)) + 0.001);
    card.rotation.set(0, Math.sin(t * 2) * 0.08, Math.sin(t * 2.6) * 0.05);
    idle(P, t); blink(P, t, 2.7, 0.4); armsDown(P, 'A');
    const shock = smooth(T(7) - 0.1, T(7) + 0.1, t);
    P.head.rotation.set(0.1, 0.2, 0); look(P, 0.6, -0.3); faceSet(P, { brow: 0.025 * shock, mouthW: 0.7, mouthH: lerp(0.6, 2.2, shock) }); for (const e of P.eyes) e.scale.setScalar(lerp(1, 1.3, shock));
    H.userData.items.forEach(({ x: p, r }) => { const a = ((t * 0.7 + r[0]) % 1); p.visible = t > T(8) - 0.1; p.position.set(0.1 + (r[1] - 0.5) * 0.5, 1.0 + a * 0.6, -0.95 + (r[2] - 0.5) * 0.2); p.scale.setScalar(0.06 * Math.sin(a * PI)); p.rotation.set(0, 0, Math.sin(t * 4 + r[3] * 6) * 0.3); });
    const k = t / dur;
    aim(this.cam, [lerp(0.25, 0.15, k), lerp(1.2, 1.25, k), lerp(0.75, 1.05, ease(k))], [0.05, 1.08, -1.0]);
  } };
} });

// B — la plupart des gens vont décrocher (amoureux)
SCENES.push({ from: T(9), to: T(15), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const P = person(HERO); P.root.position.set(-0.1, 0, -0.25); P.root.rotation.y = 0.2; scene.add(P.root);
  const B = talkingBaguette(0.62); scene.add(B.g); const bl = blush(P);
  const H = hearts(scene, 12, 11);
  return { scene, cam: newCam(40), update(t, dur) {
    idle(P, t); blink(P, t, 2.6, 0.2);
    const up = smooth(0.0, 0.35, t);
    // la baguette contre l'oreille droite, à la verticale
    const ear = local(P, -0.2, lerp(1.1, 1.66, up), lerp(0.25, 0.06, up));
    P.root.updateMatrixWorld(true);
    B.g.position.copy(ear); B.g.quaternion.copy(P.root.quaternion); B.g.rotateZ(lerp(0.3, PI / 2 - 0.15, up)); B.g.rotateY(-0.5);
    ik(P, 'R', ear.clone().add(V(0, -0.1, 0)), [-1, -0.6, 0.2], 'B');
    ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'B');
    B.mouth.scale.set(1.3, 0.4 + talk(t, 2) * 0.9, 0.5);
    P.head.rotation.set(-0.05, 0, -0.18 * up + Math.sin(t * 2.5) * 0.04); look(P, -0.3, 0.4);
    faceSet(P, { brow: 0.012, browTilt: 0.18, mouthW: 1.4, mouthH: 0.9 }); for (const e of P.eyes) e.scale.y = 0.5 + 0.2 * Math.sin(t * 3);
    bl.opacity = 0.75 * up;
    P.body.rotation.z = Math.sin(t * 2.2) * 0.05;
    H.userData.items.forEach(({ x: p, r }) => { const a = ((t * 0.6 + r[0]) % 1); p.position.copy(local(P, (r[1] - 0.5) * 0.9, 1.4 + a * 0.9, 0.2 + (r[2] - 0.5) * 0.3)); p.scale.setScalar(0.07 * Math.sin(a * PI)); p.rotation.set(0, 0, Math.sin(t * 4 + r[3] * 6) * 0.3); });
    const k = t / dur;
    aim(this.cam, [lerp(0.5, 0.35, k), lerp(1.85, 1.8, k), lerp(2.2, 1.8, ease(k))], [-0.12, 1.62, -0.25]);
  } };
} });

// C — « C'est une erreur. »
SCENES.push({ from: T(15), to: T(18), build() {
  const scene = new THREE.Scene(); kitchen(scene);
  const P = person(HERO); P.root.position.set(-0.1, 0, -0.25); P.root.rotation.y = 0.2; scene.add(P.root);
  const B = talkingBaguette(0.62); scene.add(B.g); const bl = blush(P);
  return { scene, cam: newCam(36), update(t, dur) {
    idle(P, t);
    const down = smooth(0.05, 0.3, t);
    const ear = local(P, -0.2, lerp(1.66, 1.05, down), lerp(0.06, 0.22, down));
    B.g.position.copy(ear); B.g.quaternion.copy(P.root.quaternion); B.g.rotateZ(lerp(PI / 2 - 0.15, 0.2, down)); B.g.rotateY(-0.5);
    ik(P, 'R', ear.clone().add(V(0, -0.1, 0)), [-1, -0.6, 0.2], 'C'); ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'C');
    B.mouth.scale.set(1.3, 0.3, 0.5); for (const e of B.eyes) e.scale.y = 1;
    P.head.rotation.set(0, -0.2, 0); look(P, 0, 0); faceSet(P, { brow: -0.004, mouthW: 0.55, mouthH: 0.35 }); for (const e of P.eyes) e.scale.set(1, 0.7, 1);
    bl.opacity = 0;
    aim(this.cam, [lerp(0.25, 0.2, t / dur), 1.73, lerp(0.75, 0.55, t / dur)], [-0.1, 1.7, -0.25]);
  } };
} });

// D — passe-la à un pigeon
SCENES.push({ from: T(18), to: tClip1, build() {
  const scene = new THREE.Scene(); street(scene);
  const P = person(HERO); P.root.position.set(-0.85, 0, 0.2); P.root.rotation.y = PI / 2; scene.add(P.root);
  const G = pigeon(1.4); G.root.position.set(0.75, 0, 0.1); G.root.rotation.y = -PI / 2; scene.add(G.root);
  const beakTip = group(G.head, [0, -0.03, 0.27]);
  const B = talkingBaguette(0.62); scene.add(B.g);
  const tGive = T(21) - T(18) + 0.1, tSnap = T(24) - T(18) - 0.05;
  return { scene, cam: newCam(42), update(t, dur) {
    idle(P, t); blink(P, t, 3, 0.1);
    const reach = smooth(tGive - 0.3, tGive + 0.2, t);
    const hand = V(lerp(-0.7, -0.38, reach), lerp(1.0, 1.32, reach), 0.45);
    ik(P, 'R', hand, [-0.2, -0.8, 0.6], 'D'); ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'D');
    P.head.rotation.set(-0.1, 0, 0); look(P, 0.2, 0.4); faceSet(P, { brow: 0.01, mouthW: 1.1, mouthH: 0.8 });
    // le pigeon hoche la tête, puis happe la baguette
    const bob = Math.sin(t * 2 * PI * 1.6);
    G.neck.position.z = 0.25 + bob * 0.05; G.head.rotation.set(0.1 + bob * 0.08, 0, 0);
    G.root.updateMatrixWorld(true);
    const snap = smooth(tSnap, tSnap + 0.18, t);
    const inHand = hand.clone().add(V(0.28, 0.02, 0));
    const tip = wp(beakTip);
    B.g.position.copy(inHand.lerp(tip, snap));
    B.g.rotation.set(0, lerp(0, PI / 2, snap), 0);
    B.mouth.scale.set(1.3, snap > 0.5 ? 1.0 : 0.3, 0.5); for (const e of B.eyes) e.scale.setScalar(snap > 0.5 ? 1.3 : 1);
    for (const e of G.eyes) e.scale.setScalar(1 + 0.2 * snap);
    G.wingL.rotation.z = -0.1 * snap; G.wingR.rotation.z = 0.1 * snap;
    const k = t / dur;
    aim(this.cam, [lerp(0.5, 0.25, k), lerp(1.9, 1.95, k), lerp(6.0, 5.3, ease(k))], [-0.05, 1.7, 0]);
  } };
} });

// E — le pigeon crie « CHIKI BRRR ! »
SCENES.push({ from: tClip1, to: T(30), build() {
  const scene = new THREE.Scene(); street(scene, { facade: false });
  const R = rays(scene, [0, 2.2, -2.2], 7);
  const G = pigeon(1.3); scene.add(G.root);
  const lower = group(G.head, [0, -0.06, 0.13]); lower.add(mesh(new THREE.ConeGeometry(0.04, 0.15, 12), mat(0x3a3a40, { r: 0.4 }), [0, 0, 0.075], [PI / 2, 0, 0], [1, 1, 0.6]));
  lower.add(mesh(sph(0.05, 12, 8), mat(0xc2185b), [0, 0.01, 0.04], [0, 0, 0], [1, 0.4, 1]));
  const B = talkingBaguette(0.62); scene.add(B.g);
  const F = puffs(30, mat(0xb7bfcd, { r: 0.8 }), 21); scene.add(F);
  return { scene, cam: newCam(44), update(t, dur) {
    R.rotation.z = t * 1.2;
    const sc = Math.sin(t * 2 * PI * 4.4);
    G.body.scale.set(1 + 0.06 * Math.abs(sc), 1 + 0.08 * Math.abs(sc), 1);
    G.body.rotation.z = Math.sin(t * 2 * PI * 2.2) * 0.12;
    G.head.rotation.set(-0.35, 0, Math.sin(t * 22) * 0.06); lower.rotation.x = 0.55 + 0.15 * Math.abs(sc);
    G.wingL.rotation.set(0, 0, -0.9 - 0.5 * Math.abs(Math.sin(t * 2 * PI * 3))); G.wingR.rotation.set(0, 0, 0.9 + 0.5 * Math.abs(Math.sin(t * 2 * PI * 3 + 0.5)));
    for (const e of G.eyes) e.scale.setScalar(1.45);
    // la baguette lui échappe et tombe en tournant
    G.root.updateMatrixWorld(true);
    const a = clamp(t / 0.9);
    B.g.position.set(0.25 + a * 0.6, 2.0 + a * 0.8 - a * a * 2.6, 0.7); B.g.rotation.set(0, 0, t * 9);
    B.mouth.scale.set(1.3, 1.6, 0.5); for (const e of B.eyes) e.scale.setScalar(1.3);
    F.userData.items.forEach(({ x: p, r }) => { const age = ((t * 0.8 + r[0]) % 1); const ang = r[1] * PI * 2; p.position.set(Math.cos(ang) * (0.4 + age * 2.2), 1.5 + Math.sin(ang) * (0.4 + age * 1.8) - age * age * 0.6, 0.2 + r[2] * 0.6); p.scale.set(0.09, 0.03, 0.05); p.rotation.set(t * 3 + r[3] * 6, t * 2, r[0] * 6); });
    const k = t / dur;
    aim(this.cam, [0, lerp(1.9, 1.95, k), lerp(4.2, 3.6, k)], [0, 1.75, 0]);
    shake(this.cam, t, 0.07);
  } };
} });

// F — Ronaldo tombe du ciel sur un camion poubelle : « SIUUU »
SCENES.push({ from: T(30), to: T(44), build() {
  const scene = new THREE.Scene(); street(scene);
  const TR = garbageTruck(); TR.g.position.set(0.3, 0, 0); scene.add(TR.g);
  const R = makeRonaldo(); scene.add(R.root);
  const junk = puffs(14, mat(0x9ca3af, { r: 0.7 }), 5); scene.add(junk); const jc = [0xfacc15, 0x60a5fa, 0xef4444, 0x9ca3af, 0x22c55e];
  junk.userData.items.forEach((it, i) => { it.x.material = mat(jc[i % 5], { r: 0.6 }); it.x.geometry = box(1, 1, 1); });
  const tLand = T(35) - T(30) - 0.05, tJump = T(41) - T(30) + 0.05, tSiu = T(42) - T(30) - 0.06;
  const topY = TR.top, rx = -0.35 + 0.3;
  return { scene, cam: newCam(42), update(t, dur) {
    idle(R, t);
    let y, ry = PI - 0.3;
    for (const h of [R.hipL, R.hipR]) h.rotation.set(0, 0, 0);
    R.body.rotation.set(0, 0, 0);
    if (t < tLand) { // chute, bras en l'air
      const u = t / tLand; y = topY + (1 - u * u) * 7;
      R.shL.rotation.set(0, 0, 2.6 + Math.sin(t * 20) * 0.3); R.shR.rotation.set(0, 0, -2.6 - Math.sin(t * 20 + 1) * 0.3); R.elL.rotation.set(-0.3, 0, 0); R.elR.rotation.set(-0.3, 0, 0);
      R.hipL.rotation.x = Math.sin(t * 18) * 0.5; R.hipR.rotation.x = -Math.sin(t * 18) * 0.5;
      faceSet(R, { brow: 0.03, mouthW: 1.1, mouthH: 3 }); for (const e of R.eyes) e.scale.setScalar(1.3);
    } else if (t < tJump) { // atterrissage, petite flexion
      const s = Math.exp(-(t - tLand) * 8) * Math.sin((t - tLand) * 30);
      y = topY - Math.max(0, s) * 0.08; R.shL.rotation.set(0, 0, 0.5); R.shR.rotation.set(0, 0, -0.5); R.elL.rotation.set(0, 0, 0); R.elR.rotation.set(0, 0, 0);
      faceSet(R, { brow: -0.005, mouthW: 0.8, mouthH: 0.4 }); for (const e of R.eyes) e.scale.setScalar(1); blink(R, t, 2.5, 0.3);
    } else { // saut + demi-tour, réception jambes écartées, bras en arrière
      const u = clamp((t - tJump) / (tSiu - tJump));
      y = topY + Math.sin(u * PI) * 0.75; ry = PI - 0.3 - ease(u) * (PI - 0.3);
      const pose = smooth(tSiu - 0.12, tSiu, t);
      R.shL.rotation.set(lerp(0, 0.55, pose), 0, lerp(2.4, 0.5, pose)); R.shR.rotation.set(lerp(0, 0.55, pose), 0, lerp(-2.4, -0.5, pose));
      R.elL.rotation.set(0, 0, 0); R.elR.rotation.set(0, 0, 0);
      R.hipL.rotation.z = 0.32 * pose; R.hipR.rotation.z = -0.32 * pose; y -= 0.07 * pose;
      R.body.rotation.x = -0.18 * pose;
      R.head.rotation.set(-0.25 * pose, 0, 0);
      faceSet(R, { brow: 0.02, mouthW: 0.8, mouthH: lerp(1, 2.8, pose) }); for (const e of R.eyes) e.scale.setScalar(1);
    }
    R.root.position.set(rx, y, 0.05); R.root.rotation.y = ry; look(R, 0, 0);
    // le camion s'écrase un peu à l'impact
    const imp = t > tLand ? Math.exp(-(t - tLand) * 6) * Math.cos((t - tLand) * 25) : 0;
    TR.body.scale.y = 1 - imp * 0.08; TR.body.position.y = 0;
    const imp2 = t > tSiu ? Math.exp(-(t - tSiu) * 6) * Math.cos((t - tSiu) * 25) : 0;
    TR.body.scale.y -= imp2 * 0.05;
    junk.userData.items.forEach(({ x: p, r }) => { const a = t - tLand; p.visible = a > 0 && a < 2.2; const vx = (r[1] - 0.5) * 3, vy = 2.5 + r[2] * 2.5; p.position.set(-1.5 + vx * a, Math.max(0.1, 1.9 + vy * a - 4.9 * a * a), (r[3] - 0.5) * 1.2); p.scale.setScalar(0.08 + r[0] * 0.06); p.rotation.set(a * 6 * r[1], a * 5, 0); });
    // caméra : suit la chute, puis plan large du « siuuu »
    const follow = clamp(t / tLand);
    const ly = t < tLand ? Math.max(2.6, y + 0.6) : 2.6;
    aim(this.cam, [lerp(1.8, 1.2, clamp(t / dur)), Math.max(1.9, ly - 0.7), lerp(6.4, 5.4, clamp(t / dur))], [rx, ly, 0]);
    if (t > tSiu) { const z = smooth(tSiu, tSiu + 0.25, t); this.cam.position.lerp(V(rx + 0.5, 2.6, 3.4), z * 0.6); this.cam.lookAt(V(rx, 2.75, 0)); shake(this.cam, t, 0.04 * Math.exp(-(t - tSiu) * 4)); }
  } };
} });

// G — Macron et Poutine font « six seven » sur la même trottinette
SCENES.push({ from: T(44), to: T(54), build() {
  const scene = new THREE.Scene(); street(scene);
  const sc = scooter(0x1d4ed8); sc.scale.setScalar(1.45); sc.rotation.y = PI / 2; scene.add(sc);
  const M = makeMacron(); const Pu = makePoutine(); scene.add(M.root, Pu.root);
  return { scene, cam: newCam(40), update(t, dur) {
    const x = -2.2 + t * 0.55;
    sc.position.set(x, 0, 0.3);
    const deckY = 0.08 * 1.45 + 0.02;
    M.root.position.set(x + 0.2, deckY, 0.3); Pu.root.position.set(x - 0.24, deckY, 0.3);
    for (const [O, s, ph] of [[M, 1, 0], [Pu, -1, 0.9]]) {
      O.root.rotation.y = 0.45; idle(O, t, ph);
      const a = 0.13 * Math.sin(t * 2 * PI * 2.0 + ph);
      // « six seven » : paumes vers le ciel, les mains montent et descendent en alternance
      ik(O, 'L', local(O, 0.36, 1.27 + a, 0.3), [0.9, -0.5, -0.1], 'G'); ik(O, 'R', local(O, -0.36, 1.27 - a, 0.3), [-0.9, -0.5, -0.1], 'G');
      O.head.rotation.set(0, -0.25, Math.sin(t * 2 * PI * 1.0 + ph) * 0.12); look(O, -0.2, 0); faceSet(O, { brow: 0.004, mouthW: 0.7, mouthH: 0.45 }); blink(O, t, 2.9, ph * 3);
      O.body.rotation.z = Math.sin(t * 2 * PI * 1.0 + ph) * 0.04;
    }
    Pu.hipL.rotation.x = 0.0; M.hipR.rotation.x = 0.1;
    aim(this.cam, [x + lerp(1.3, 1.0, t / dur), lerp(1.6, 1.55, t / dur), lerp(4.3, 3.8, t / dur)], [x - 0.05, 1.25, 0.3]);
  } };
} });

// H — la tour Eiffel se met à danser
SCENES.push({ from: T(54), to: T(62), build() {
  const scene = new THREE.Scene(); park(scene);
  const E = eiffel(); E.root.position.set(0, 0, -2.5); scene.add(E.root);
  const notes = hearts(scene, 12, 31);
  return { scene, cam: newCam(42), update(t, dur) {
    const b = t * 2 * PI * 1.1;
    E.root.scale.set(1 + 0.04 * Math.sin(b * 2), 1 - 0.05 * Math.sin(b * 2), 1 + 0.04 * Math.sin(b * 2));
    E.t1.rotation.set(0, Math.sin(b * 0.5) * 0.15, Math.sin(b) * 0.06);
    E.t2.rotation.set(0, 0, Math.sin(b + 0.6) * 0.16);
    E.t3.rotation.set(0, 0, -Math.sin(b + 1.2) * 0.22);
    E.armL.rotation.set(0, 0, -0.9 + Math.sin(b * 2) * 0.6); E.armR.rotation.set(0, 0, 0.9 + Math.sin(b * 2 + PI) * 0.6);
    E.mouth.scale.set(1.3, 0.5 + 0.4 * Math.abs(Math.sin(b * 2)), 0.3);
    notes.userData.items.forEach(({ x: p, r }) => { const a = ((t * 0.5 + r[0]) % 1); p.position.set((r[1] - 0.5) * 5, 1 + a * 6, -1.5 + (r[2] - 0.5)); p.scale.setScalar(0.35 * Math.sin(a * PI)); p.rotation.set(0, t * 2 + r[3] * 6, 0); });
    const k = t / dur;
    aim(this.cam, [lerp(-1.2, 0.8, k), lerp(1.0, 1.4, k), lerp(9.8, 9.0, k)], [0, 3.9, -2.5]);
  } };
} });

// I — ta baguette se marie avec le pigeon
function weddingSet(scene) {
  park(scene); arch(scene, [0, 0, -1.0]);
  const B = talkingBaguette(0.62, true); B.g.scale.setScalar(1.6); scene.add(B.g);
  const veil = mesh(new THREE.ConeGeometry(0.16, 0.45, 20, 1, true), mat(0xffffff, { op: 0.75, side: THREE.DoubleSide, r: 0.4 }), [-0.5 * 0.62, 0.02, -0.02], [0, 0, PI / 2 + 0.2]); veil.castShadow = false; B.g.add(veil);
  B.g.add(mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 20), mat(0xfacc15, { m: 0.8, r: 0.2 }), [-0.46 * 0.62, 0.0, 0], [0, PI / 2, 0]));
  const G = pigeon(0.85); scene.add(G.root);
  G.head.add(mesh(cyl(0.11, 0.11, 0.22, 20), mat(0x111111, { r: 0.4 }), [0, 0.22, -0.02])); G.head.add(mesh(cyl(0.17, 0.17, 0.02, 24), mat(0x111111, { r: 0.4 }), [0, 0.12, -0.02]));
  const bow = group(G.body, [0, 1.22, 0.42]); for (const s of [1, -1]) bow.add(mesh(new THREE.ConeGeometry(0.06, 0.1, 4), mat(0x111111), [0.05 * s, 0, 0], [0, 0, (s * PI) / 2])); bow.add(mesh(sph(0.025, 8, 6), mat(0x111111)));
  const guests = [[makeRonaldo(), -1.05, 0.35, 0.6], [person(HERO), -1.45, -0.55, 0.6], [makeMacron(), 1.05, 0.35, -0.6], [makePoutine(), 1.45, -0.55, -0.6]];
  for (const [O, x, z, ry] of guests) { O.root.position.set(x, 0, z); O.root.rotation.y = ry; scene.add(O.root); }
  return { B, G, guests };
}
SCENES.push({ from: T(62), to: tClip2, build() {
  const scene = new THREE.Scene(); const S = weddingSet(scene);
  const H = hearts(scene, 10, 41);
  const tKiss = T(70) - T(62) - 0.05;
  return { scene, cam: newCam(42), update(t, dur) {
    const { B, G, guests } = S;
    const kiss = smooth(tKiss - 0.25, tKiss, t);
    B.g.position.set(-0.28 + 0.05 * kiss, 0.62, -0.9); B.g.rotation.set(0, 0, -PI / 2 - 0.12 * kiss);
    B.mouth.scale.set(1.3, 0.6 + 0.3 * kiss, 0.5); for (const e of B.eyes) e.scale.y = kiss > 0.5 ? 0.3 : 1; look({ eyes: B.eyes }, 0.5, 0);
    G.root.position.set(0.38, 0, -0.95); G.root.rotation.y = lerp(-0.3, -1.1, kiss);
    G.neck.rotation.x = 0.45 * kiss; G.head.rotation.set(0, 0, 0); G.body.rotation.y = Math.sin(t * 2) * 0.05;
    guests.forEach(([O], i) => {
      idle(O, t, i); O.root.updateMatrixWorld(true);
      const clap = 0.06 + 0.06 * Math.abs(Math.sin(t * 8.5 + i));
      ik(O, 'L', local(O, clap, 1.28, 0.33), [0.8, -0.5, -0.2], 'I'); ik(O, 'R', local(O, -clap, 1.28, 0.33), [-0.8, -0.5, -0.2], 'I');
      faceSet(O, { brow: 0.012, mouthW: 1.3, mouthH: 1.2 }); look(O, 0, 0); blink(O, t, 2.4, i);
    });
    H.userData.items.forEach(({ x: p, r }) => { const a = ((t * 0.5 + r[0]) % 1); p.position.set(0.05 + (r[1] - 0.5) * 1.4, 0.8 + a * 1.6, -0.8 + (r[2] - 0.5) * 0.4); p.scale.setScalar((kiss > 0.3 ? 0.11 : 0.06) * Math.sin(a * PI)); p.rotation.set(0, 0, Math.sin(t * 3 + r[3] * 6) * 0.3); });
    const k = t / dur;
    aim(this.cam, [lerp(0.4, 0.1, k), lerp(1.45, 1.2, k), lerp(5.6, 2.6, ease(k))], [0.05, lerp(1.0, 0.95, k), -0.9]);
  } };
} });

// J — « CHIKI BRRR ! » : tout le mariage saute, confettis
SCENES.push({ from: tClip2, to: END, build() {
  const scene = new THREE.Scene(); const S = weddingSet(scene);
  const conf = confetti(scene, 260, [5, 3], -0.5, -0.4);
  const H = hearts(scene, 18, 51);
  return { scene, cam: newCam(44), update(t, dur) {
    const { B, G, guests } = S; const beat = t * 2 * PI * 2.2;
    B.g.position.set(-0.25, 0.62 + Math.abs(Math.sin(beat / 2)) * 0.25, -0.9); B.g.rotation.set(0, 0, -PI / 2 + Math.sin(beat / 2) * 0.2);
    B.mouth.scale.set(1.3, 2.2, 0.5); for (const e of B.eyes) e.scale.setScalar(1.3);
    G.root.position.set(0.4, Math.abs(Math.sin(beat / 2 + 1)) * 0.22, -0.95); G.root.rotation.y = -0.3;
    G.wingL.rotation.set(0, 0, -0.8 - 0.5 * Math.abs(Math.sin(beat))); G.wingR.rotation.set(0, 0, 0.8 + 0.5 * Math.abs(Math.sin(beat + 0.5))); for (const e of G.eyes) e.scale.setScalar(1.35);
    guests.forEach(([O, x, z], i) => {
      O.root.position.y = Math.abs(Math.sin(beat / 2 + i)) * 0.18; idle(O, t, i);
      ik(O, 'L', local(O, 0.32, 1.9 + Math.sin(beat + i) * 0.05, 0.1), [0.8, 0.2, -0.3], 'J'); ik(O, 'R', local(O, -0.32, 1.9 + Math.sin(beat + i + 1) * 0.05, 0.1), [-0.8, 0.2, -0.3], 'J');
      O.head.rotation.set(-0.2, 0, Math.sin(beat / 2 + i) * 0.15); faceSet(O, { brow: 0.02, mouthW: 1.2, mouthH: 3 }); for (const e of O.eyes) e.scale.y = 0.6;
    });
    conf(t);
    H.userData.items.forEach(({ x: p, r }) => { const a = ((t * 0.7 + r[0]) % 1); p.position.set((r[1] - 0.5) * 3, 0.6 + a * 2.4, -0.6 + (r[2] - 0.5)); p.scale.setScalar(0.1 * Math.sin(a * PI)); p.rotation.set(0, t * 2, 0); });
    aim(this.cam, [0, lerp(1.6, 1.7, t / dur), lerp(5.4, 6.0, t / dur)], [0, 1.15, -0.5]);
    shake(this.cam, t, 0.05);
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['baguette', 'allô', 'doudou', 'décrocher', 'erreur', 'pigeon', 'ronaldo', 'ciel', 'camion', 'poubelle', 'siuuu !', 'macron', 'poutine', 'six', 'seven', 'trottinette', 'tour', 'eiffel', 'danser', 'marie']);
const SHOW = { siou: 'SIUUU !', six: 'SIX', seven: 'SEVEN' };
// sous-titres : un mot trop bref est fusionné avec le suivant (« Real Madrid »)
const CAPS = [];
for (let i = 0; i < WORDS.length; i++) {
  const w = WORDS[i];
  if (!w.clip && !/[\p{L}\d]/u.test(w.w)) continue; // ponctuation seule : on garde le mot précédent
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
  const w0 = C.w.replace(/[.,!?;:«»]/g, '').replace(/\s+$/, ''); const w = SHOW[w0.toLowerCase()] || w0;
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
