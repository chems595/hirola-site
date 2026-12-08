// Épisode 6 — le voisin arrose des croissants → la boîte aux lettres gagne l'Eurovision.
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

const BUILD = new URLSearchParams(location.search).get('build') || 'build/ep6';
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


// ================= épisode 6 : personnages & objets =================
const VOISIN = { shirt: 0xc9a66b, pants: 0x4b5563, skin: 0xf2c6a2, collar: 0xffffff, glasses: 0x1f2937, shoes: 0x3f2a1d, browC: 0x9ca3af, hairC: 0x9ca3af };
function makeVoisin() {
  const P = person(VOISIN);
  P.head.add(mesh(sph(0.16, 24, 12), mat(0x111111, { r: 0.8 }), [0, 0.13, -0.01], [-0.15, 0, 0.12], [1.05, 0.3, 1.05])); // béret
  P.head.add(mesh(cyl(0.008, 0.008, 0.04, 6), mat(0x111111), [0.01, 0.18, -0.01]));
  P.head.add(mesh(cap(0.014, 0.07, 6), mat(0x9ca3af), [0, -0.05, 0.142], [0, 0, PI / 2])); // moustache
  return P;
}
function makeMbappe() {
  const P = person({ shirt: 0x1e3a8a, pants: 0xf8fafc, hair: 'short', hairC: 0x0b0b0b, skin: 0x6b4226, shoes: 0xf4f4f5, collar: 0x1e3a8a, sleeves: 'short', browC: 0x0b0b0b });
  const num = canvasTex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 110px Mont'; g.textAlign = 'center'; g.fillText('10', w / 2, 104); });
  const nm = mat(0xffffff, { map: num, unique: true }); nm.transparent = true; nm.alphaTest = 0.4;
  P.body.add(mesh(new THREE.PlaneGeometry(0.3, 0.15), nm, [0, 1.3, -0.152], [0, PI, 0]));
  P.body.add(mesh(new THREE.PlaneGeometry(0.11, 0.055), nm, [0.08, 1.4, 0.15]));
  return P;
}
function shades(parent, pos, s = 1) { // lunettes de soleil (objet libre)
  const g = group(parent, pos); const m = mat(0x0b0b0f, { r: 0.12, m: 0.6 });
  for (const k of [1, -1]) g.add(mesh(rbox(0.1 * s, 0.06 * s, 0.02 * s, 0.012 * s), m, [0.065 * s * k, 0, 0]));
  g.add(mesh(box(0.05 * s, 0.012 * s, 0.012 * s), m, [0, 0.015 * s, 0]));
  for (const k of [1, -1]) g.add(mesh(box(0.008 * s, 0.008 * s, 0.12 * s), m, [0.115 * s * k, 0.012 * s, -0.06 * s]));
  return g;
}
function croissant(s = 1) {
  const g = new THREE.Group(); const m = mat(0xd9913f, { r: 0.65 }), m2 = mat(0xb8702a, { r: 0.7 });
  for (let i = 0; i < 5; i++) { const a = -0.95 + i * 0.475; const r = i === 2 ? 0.07 : i % 4 === 0 ? 0.035 : 0.055; g.add(mesh(sph(r * s, 16, 12), i % 2 ? m2 : m, [Math.sin(a) * 0.11 * s, -Math.cos(a) * 0.11 * s + 0.11 * s, 0], [0, 0, a], [1.25, 0.9, 0.9])); }
  return g;
}
function wateringCan() {
  const g = new THREE.Group(); const m = mat(0x16a34a, { r: 0.4, m: 0.2 });
  g.add(mesh(cyl(0.11, 0.12, 0.22, 20), m, [0, 0.11, 0]));
  g.add(mesh(cyl(0.015, 0.025, 0.32, 10), m, [0.17, 0.2, 0], [0, 0, -1.0]));
  g.add(mesh(cyl(0.035, 0.02, 0.04, 12), m, [0.31, 0.29, 0], [0, 0, -1.0]));
  g.add(mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 16, PI), m, [-0.02, 0.22, 0], [0, 0, 0.2]));
  const spout = group(g, [0.33, 0.31, 0]); g.userData.spout = spout;
  return g;
}
function washer() {
  const g = new THREE.Group(); const P = { g };
  const white = mat(0xf8fafc, { r: 0.35 }), grey = mat(0x9ca3af, { m: 0.6, r: 0.3 });
  const shell = group(g); P.shell = shell;
  shell.add(mesh(rbox(0.66, 0.86, 0.62, 0.05), white, [0, 0.43, 0]));
  shell.add(mesh(box(0.6, 0.12, 0.02), mat(0xe5e7eb), [0, 0.78, 0.312]));
  shell.add(mesh(cyl(0.035, 0.035, 0.03, 16), grey, [-0.2, 0.78, 0.33], [PI / 2, 0, 0]));
  shell.add(mesh(box(0.14, 0.05, 0.01), mat(0x0f172a, { em: 0x22d3ee, ei: 0.5 }), [0.12, 0.78, 0.325]));
  shell.add(mesh(cyl(0.2, 0.2, 0.02, 32), mat(0x111827, { r: 0.6 }), [0, 0.38, 0.3], [PI / 2, 0, 0]));
  const drum = group(shell, [0, 0.38, 0.22]); P.drum = drum;
  const door = group(shell, [-0.23, 0.38, 0.33]); P.door = door; // charnière à gauche
  door.add(mesh(new THREE.TorusGeometry(0.21, 0.035, 12, 32), grey, [0.23, 0, 0]));
  const glass = mesh(cyl(0.19, 0.19, 0.02, 32), mat(0xbfe3ff, { op: 0.28, r: 0.05, m: 0.1 }), [0.23, 0, 0], [PI / 2, 0, 0]); glass.castShadow = false; door.add(glass);
  return P;
}
function sofa(color = 0xdc2626) {
  const g = new THREE.Group(); const m = mat(color, { r: 0.7 }), d = mat(0x7f1d1d, { r: 0.7 });
  g.add(mesh(rbox(1.4, 0.22, 0.65, 0.06), m, [0, 0.3, 0]));
  g.add(mesh(rbox(1.4, 0.5, 0.18, 0.06), m, [0, 0.6, -0.25]));
  for (const s of [1, -1]) g.add(mesh(rbox(0.16, 0.42, 0.65, 0.06), m, [0.7 * s, 0.38, 0]));
  for (const s of [1, -1]) g.add(mesh(rbox(0.62, 0.1, 0.5, 0.04), d, [0.32 * s, 0.45, 0.04]));
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(mesh(cyl(0.03, 0.02, 0.2, 8), mat(0x3f2a1d), [0.62 * sx, 0.1, 0.25 * sz]));
  return g;
}
function mailbox() {
  const g = new THREE.Group(); const P = { g };
  g.add(mesh(cyl(0.04, 0.04, 0.85, 10), mat(0x374151, { m: 0.4, r: 0.4 }), [0, 0.42, 0]));
  const body = group(g, [0, 0.85, 0]); P.body = body;
  const y = mat(0xfacc15, { r: 0.4 });
  body.add(mesh(rbox(0.42, 0.52, 0.32, 0.06), y, [0, 0.26, 0]));
  body.add(mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.32, 24, 1, false, 0, PI), y, [0, 0.52, 0], [PI / 2, PI / 2, 0], [1, 1, 0.55]));
  P.slot = mesh(rbox(0.24, 0.04, 0.02, 0.012), mat(0x111111), [0, 0.2, 0.162]); body.add(P.slot);
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(body, [0.08 * s, 0.4, 0.162]); e.add(mesh(sph(0.045, 16, 12), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.15, 0.5])); const pu = mesh(sph(0.022, 12, 10), mat(0x111111), [0, 0, 0.02]); e.add(pu); e.userData.pupil = pu; P.eyes.push(e); }
  P.glassAt = V(0, 0.41, 0.2); // position des lunettes dans le repère du corps
  return P;
}
function cow() {
  const root = new THREE.Group(); const P = { root };
  const spots = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (const [x, y, r] of [[60, 70, 40], [170, 50, 30], [200, 170, 45], [80, 190, 35], [140, 120, 22]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.75, x * 0.01, 0, 7); g.fill(); } });
  const hide = mat(0xffffff, { map: spots, r: 0.7 }), white = mat(0xf8fafc, { r: 0.7 }), pink = mat(0xf9a8c4, { r: 0.6 }), dark = mat(0x111111, { r: 0.6 });
  const body = group(root); P.body = body;
  body.add(mesh(cap(0.32, 0.7, 16), hide, [0, 0.95, 0], [PI / 2, 0, 0], [1, 1, 0.95]));
  body.add(mesh(sph(0.13, 14, 10), pink, [0, 0.66, -0.25], [0, 0, 0], [1, 0.6, 1]));
  P.legs = [];
  for (const [x, z] of [[0.2, 0.42], [-0.2, 0.42], [0.2, -0.42], [-0.2, -0.42]]) { const l = group(body, [x, 0.75, z]); l.add(mesh(cyl(0.065, 0.06, 0.7, 10), white, [0, -0.35, 0])); l.add(mesh(cyl(0.07, 0.07, 0.08, 10), dark, [0, -0.71, 0])); P.legs.push(l); }
  const tail = group(body, [0, 1.1, -0.62]); tail.add(mesh(cyl(0.015, 0.015, 0.5, 6), white, [0, -0.25, -0.05], [0.2, 0, 0])); tail.add(mesh(sph(0.04, 8, 6), dark, [0, -0.5, -0.1])); P.tail = tail;
  const neck = group(body, [0, 1.12, 0.55]); P.neck = neck;
  neck.add(mesh(cyl(0.17, 0.2, 0.35, 14), hide, [0, 0.05, 0.08], [0.9, 0, 0]));
  const head = group(neck, [0, 0.2, 0.25]); P.head = head;
  head.add(mesh(rbox(0.32, 0.36, 0.4, 0.1), white, [0, 0, 0]));
  head.add(mesh(rbox(0.36, 0.22, 0.16, 0.08), pink, [0, -0.1, 0.24]));
  for (const s of [1, -1]) head.add(mesh(sph(0.025, 8, 6), mat(0x7a2a45), [0.07 * s, -0.08, 0.325]));
  P.mouth = mesh(sph(0.05, 12, 8), mat(0x5b1f22), [0, -0.18, 0.3], [0, 0, 0], [1.4, 0.25, 0.4]); head.add(P.mouth);
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(head, [0.11 * s, 0.07, 0.2]); e.add(mesh(sph(0.05, 16, 12), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.1, 0.6])); const pu = mesh(sph(0.026, 12, 10), mat(0x111111), [0, 0, 0.026]); e.add(pu); e.userData.pupil = pu; P.eyes.push(e); }
  for (const s of [1, -1]) { head.add(mesh(new THREE.ConeGeometry(0.03, 0.14, 10), mat(0xf5ecd7, { r: 0.4 }), [0.12 * s, 0.22, -0.05], [0, 0, -0.5 * s])); head.add(mesh(sph(0.07, 12, 8), white, [0.2 * s, 0.1, -0.08], [0, 0, 0.5 * s], [1.4, 0.5, 0.8])); }
  P.cheek = group(head, [0, 0, 0]);
  return P;
}
function paddle(col = 0xdc2626) { const g = new THREE.Group(); g.add(mesh(cyl(0.085, 0.085, 0.015, 24), mat(col, { r: 0.6 }), [0, 0.1, 0], [PI / 2, 0, 0])); g.add(mesh(box(0.035, 0.1, 0.025), mat(0x9a6b3f), [0, 0, 0])); return g; }
function pingTable() {
  const g = new THREE.Group(); const top = canvasTex(512, 280, (c, w, h) => { c.fillStyle = '#1d4ed8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); c.lineWidth = 3; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  g.add(mesh(box(2.2, 0.04, 1.2), [mat(0x1d4ed8), mat(0x1d4ed8), mat(0xffffff, { map: top, r: 0.45 }), mat(0x1d4ed8), mat(0x1d4ed8), mat(0x1d4ed8)], [0, 0.76, 0], [0, PI / 2, 0]));
  g.add(mesh(box(1.3, 0.13, 0.01), mat(0xffffff, { op: 0.85 }), [0, 0.845, 0]));
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(mesh(cyl(0.03, 0.03, 0.74, 8), mat(0x374151), [0.5 * sx, 0.37, 0.95 * sz]));
  return g; // long côté selon z
}
function trampoline() {
  const g = new THREE.Group(); const P = { g };
  const mat_ = mesh(cyl(2.2, 2.2, 0.03, 48), mat(0x111111, { r: 0.8 }), [0, 0.6, 0]); g.add(mat_); P.mat = mat_;
  g.add(mesh(new THREE.TorusGeometry(2.3, 0.12, 12, 64), mat(0x0ea5e9, { r: 0.5 }), [0, 0.62, 0], [PI / 2, 0, 0]));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; g.add(mesh(cyl(0.04, 0.04, 0.62, 8), mat(0x9ca3af, { m: 0.6 }), [Math.cos(a) * 2.25, 0.31, Math.sin(a) * 2.25])); }
  return P;
}
function laundry(scene) {
  scene.background = new THREE.Color(0xe9f3fb);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e2e8f0' : '#cbd5e1'; g.fillRect(x * 32, y * 32, 32, 32); } }, [8, 8]), r: 0.4 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const tiles = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#dbeafe'; g.fillRect(0, 0, w, h); g.fillStyle = '#bfdbfe'; for (let i = 0; i <= 8; i++) { g.fillRect(i * 32, 0, 2, h); g.fillRect(0, i * 32, w, 2); } }, [10, 4]);
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), mat(0xffffff, { map: tiles, r: 0.5 }), [0, 2, -1.0]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), mat(0xf6e7c8), [-2.6, 2, 0], [0, PI / 2, 0]));
  scene.add(mesh(box(1.8, 0.04, 0.3), mat(0x8b5a2b), [0.6, 1.55, -0.85]));
  for (const [x, c] of [[0.0, 0x22d3ee], [0.3, 0xf472b6], [0.6, 0xfacc15], [1.1, 0xa3e635]]) scene.add(mesh(rbox(0.16, 0.26, 0.12, 0.04), mat(c, { r: 0.4 }), [x, 1.7, -0.85]));
  // panier à linge
  scene.add(mesh(cyl(0.22, 0.18, 0.4, 16, 1, true), mat(0xd6b98c, { r: 0.8, side: THREE.DoubleSide }), [-1.2, 0.2, -0.4]));
  lights(scene, { sun: [-3, 5, 4], int: 2.0, hemi: 1.1, sky: 0xffffff, ground: 0xb3a28a, size: 4, target: [0, 0.6, -0.4] });
}
function hall(scene) {
  scene.background = new THREE.Color(0xdbe4ee);
  scene.add(mesh(new THREE.PlaneGeometry(30, 30), mat(0xb45309, { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c2783a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 2, h); }, [10, 10]), r: 0.35 }), [0, 0, 0], [-PI / 2, 0, 0]));
  scene.add(mesh(new THREE.PlaneGeometry(30, 8), mat(0x93c5fd), [0, 4, -6]));
  const banner = canvasTex(1024, 200, (g, w, h) => { g.fillStyle = '#dc2626'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 110px Mont'; g.textAlign = 'center'; g.fillText('CLUB DE PING-PONG', w / 2, 140); });
  scene.add(mesh(new THREE.PlaneGeometry(6, 1.2), mat(0xffffff, { map: banner }), [0, 3.4, -5.95]));
  lights(scene, { sun: [3, 8, 6], int: 2.2, hemi: 1.1, sky: 0xffffff, ground: 0xc2783a, size: 6 });
}
function euroStage(scene) {
  scene.background = new THREE.Color(0x0a0418);
  scene.add(mesh(new THREE.PlaneGeometry(40, 40), mat(0x140a24, { r: 0.2, m: 0.5 }), [0, 0, 0], [-PI / 2, 0, 0]));
  scene.add(mesh(cyl(2.4, 2.5, 0.3, 48), mat(0x2a1450, { r: 0.3, m: 0.4 }), [0, 0.15, -0.8]));
  scene.add(mesh(new THREE.TorusGeometry(2.45, 0.035, 6, 64), mat(0xf0abfc, { em: 0xe879f9, ei: 1.5 }), [0, 0.3, -0.8], [PI / 2, 0, 0]));
  const led = document.createElement('canvas'); led.width = 1024; led.height = 640; const lt = new THREE.CanvasTexture(led); lt.colorSpace = THREE.SRGBColorSpace;
  const back = mesh(new THREE.PlaneGeometry(3.4, 2.125), new THREE.MeshBasicMaterial({ map: lt }), [0, 2.7, -3.3]); scene.add(back);
  let last = -1;
  const draw = (t) => {
    const f = Math.floor(t * 6); if (f === last) return; last = f; const g = led.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 1024, 640); gr.addColorStop(0, `hsl(${(f * 9) % 360},90%,45%)`); gr.addColorStop(1, `hsl(${(f * 9 + 120) % 360},90%,35%)`); g.fillStyle = gr; g.fillRect(0, 0, 1024, 640);
    g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 30; i++) { const x = (i * 137 + f * 23) % 1024, y = (i * 71) % 640; g.beginPath(); g.arc(x, y, 6 + (i % 4) * 4, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.font = '900 150px Mont'; g.textAlign = 'center'; g.fillText('12 POINTS', 512, 250); g.font = '900 80px Mont'; g.fillText('boîte aux lettres', 512, 400);
    lt.needsUpdate = true;
  };
  const beams = [];
  for (const [x, c] of [[-2.4, 0xff4fd8], [2.4, 0x4fc3ff], [-1.2, 0xffe14d], [1.2, 0x9b5cff]]) { const b = mesh(new THREE.ConeGeometry(0.9, 8, 32, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [x, 4, -0.8]); b.castShadow = false; scene.add(b); beams.push(b); }
  const spot = new THREE.SpotLight(0xffffff, 70, 14, 0.5, 0.5, 1.2); spot.position.set(0, 7.5, 2); spot.target.position.set(0, 1.0, -0.8); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  scene.add(new THREE.HemisphereLight(0xc4a8ff, 0x1a1026, 0.9));
  const key = new THREE.DirectionalLight(0xffe6f2, 1.3); key.position.set(2, 4, 6); scene.add(key);
  return (t) => { draw(t); beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 1.5 + i * 1.3) * 0.45; }); };
}

// ================= scènes =================
const SCENES = [];

// A — le voisin arrose des croissants sur son balcon
SCENES.push({ from: 0, to: T(11), build() {
  const scene = new THREE.Scene(); street(scene);
  const BY = 3.0; // dalle du balcon
  scene.add(mesh(box(3.2, 0.14, 0.9), mat(0xd6cdbd, { r: 0.8 }), [0, BY - 0.07, -3.4]));
  for (let i = 0; i <= 26; i++) scene.add(mesh(box(0.025, 0.85, 0.025), mat(0x1f2937), [-1.55 + i * 0.12, BY + 0.42, -2.97]));
  scene.add(mesh(box(3.2, 0.05, 0.05), mat(0x1f2937), [0, BY + 0.86, -2.97]));
  const V0 = makeVoisin(); V0.root.position.set(-0.75, BY, -3.4); scene.add(V0.root);
  const can = wateringCan(); scene.add(can);
  const plants = [];
  for (const x of [-0.15, 0.4, 0.95]) {
    scene.add(mesh(cyl(0.16, 0.12, 0.26, 18), mat(0xc2410c, { r: 0.7 }), [x, BY + 0.9 + 0.13, -2.97]));
    const st = group(scene, [x, BY + 1.16, -2.97]); st.add(mesh(cyl(0.012, 0.012, 0.3, 6), mat(0x15803d), [0, 0.15, 0])); st.add(mesh(sph(0.05, 8, 6), mat(0x22c55e), [0.04, 0.12, 0], [0, 0, 0.6], [1, 0.4, 0.6]));
    const c = croissant(1.2); c.position.y = 0.32; st.add(c); plants.push({ st, c, x });
  }
  const drops = puffs(26, mat(0x60a5fa, { r: 0.1, op: 0.85 }), 7); scene.add(drops);
  return { scene, cam: newCam(40), update(t, dur) {
    idle(V0, t); blink(V0, t, 3, 0.2);
    const sweep = Math.sin(t * 1.3 - 1.2) * 0.5 + 0.5; const tx = lerp(-0.15, 0.95, sweep);
    // l'arrosoir au-dessus des pots, le voisin le suit
    V0.root.position.x = tx - 0.55; V0.root.rotation.y = 0.15;
    const cp = V(tx - 0.3, BY + 1.38, -3.02);
    can.position.copy(cp); can.rotation.set(0, 0, -0.5);
    V0.root.updateMatrixWorld(true); can.updateMatrixWorld(true);
    ik(V0, 'L', can.localToWorld(V(-0.03, 0.31, 0)), [0.7, -0.5, -0.3], 'A'); ik(V0, 'R', can.localToWorld(V(-0.13, 0.13, 0)), [-0.4, -0.7, 0.2], 'A');
    V0.head.rotation.set(0.35, -0.2, 0); look(V0, 0.5, -0.6); faceSet(V0, { brow: 0.006, mouthW: 1.2, mouthH: 0.6 });
    can.updateMatrixWorld(true); const sp = wp(can.userData.spout);
    drops.userData.items.forEach(({ x: p, r }) => { const a = ((t * 2.2 + r[0]) % 1); p.position.set(sp.x + (r[1] - 0.5) * 0.08 + a * 0.12, sp.y - a * 0.42, sp.z + (r[2] - 0.5) * 0.08); p.scale.setScalar(0.012); });
    plants.forEach(({ c, x }, i) => { const g = 0.75 + 0.35 * smooth(0, 2.5, t) + 0.05 * Math.sin(t * 3 + i); c.scale.setScalar(g); c.rotation.set(0, Math.sin(t * 1.5 + i) * 0.3, Math.sin(t * 2 + i) * 0.1); });
    const k = t / dur;
    aim(this.cam, [lerp(0.9, 0.7, k), lerp(2.7, 3.0, k), lerp(0.9, 0.4, ease(k))], [0.2, BY + 1.05, -3.1]);
  } };
} });

// B — cacher son canapé dans la machine à laver
SCENES.push({ from: T(11), to: T(25), build() {
  const scene = new THREE.Scene(); laundry(scene);
  const Wm = washer(); Wm.g.position.set(0.15, 0, -0.62); scene.add(Wm.g);
  const S = sofa(); scene.add(S);
  const P = person(HERO); scene.add(P.root);
  const tIn0 = T(17) - T(11) - 0.2, tIn1 = T(23) - T(11), tClose = T(24) - T(11) + 0.1;
  return { scene, cam: newCam(42), update(t, dur) {
    Wm.g.updateMatrixWorld(true);
    const doorC = Wm.shell.localToWorld(V(0, 0.38, 0.34));
    const u = smooth(tIn0, tIn1, t);
    // le canapé rétrécit en entrant par le hublot
    const start = V(1.15, 0, 0.45);
    const sc = lerp(0.8, 0.11, easeIn(u));
    const pos = start.clone().lerp(doorC.clone().add(V(0, -0.04, 0.05)), ease(u)); if (u >= 1) pos.copy(Wm.drum.localToWorld(V(0, -0.03, 0)));
    S.position.copy(pos); S.scale.set(sc * (1 + 0.15 * Math.sin(u * PI * 6) * (1 - u)), sc, sc); S.rotation.set(0, lerp(-0.6, 0, u), u >= 1 ? 0 : 0);
    const spin = Math.max(0, t - tClose);
    if (u >= 1) { S.position.copy(Wm.drum.localToWorld(V(Math.cos(spin * 12) * 0.05, Math.sin(spin * 12) * 0.05 - 0.04, 0))); S.rotation.set(0, 0, spin * 12); }
    Wm.door.rotation.y = lerp(-1.9, 0, smooth(tClose - 0.25, tClose, t));
    Wm.shell.position.x = spin > 0 ? Math.sin(t * 50) * 0.006 : 0;
    // le héros pousse le canapé
    P.root.position.set(lerp(1.75, 0.95, ease(u)) + (u >= 1 ? 0.2 * smooth(tIn1, tIn1 + 0.4, t) : 0), 0, lerp(0.95, 0.55, ease(u)));
    P.root.rotation.y = -PI / 2 - 0.5;
    idle(P, t); blink(P, t, 3, 0.1);
    if (u > 0 && u < 1) { walk(P, t * 9, 0.35); P.body.rotation.x = 0.25; ik(P, 'L', local(P, 0.2, 1.05, 0.48), [0.4, -0.6, -0.3], 'B'); ik(P, 'R', local(P, -0.2, 1.05, 0.48), [-0.4, -0.6, -0.3], 'B'); }
    else { P.hipL.rotation.x = 0; P.hipR.rotation.x = 0; P.body.position.y = 0; P.body.rotation.x = 0; armsDown(P, 'B'); }
    P.head.rotation.set(0.1, 0, 0); look(P, 0, -0.2); faceSet(P, { brow: 0.012, browTilt: 0.15, mouthW: 0.9, mouthH: u > 0 && u < 1 ? 1.4 : 0.6 });
    const k = t / dur;
    aim(this.cam, [lerp(1.1, 0.9, k), lerp(1.95, 1.75, k), lerp(5.0, 4.4, ease(k))], [0.9, 0.85, -0.1]);
  } };
} });

// C — « C'est une erreur. » : la machine déborde de mousse
SCENES.push({ from: T(25), to: T(28), build() {
  const scene = new THREE.Scene(); laundry(scene);
  const Wm = washer(); Wm.g.position.set(0.15, 0, -0.62); scene.add(Wm.g);
  const S = sofa(); S.scale.setScalar(0.11); scene.add(S);
  const P = person(HERO); P.root.position.set(0.95, 0, 0.1); P.root.rotation.y = -0.35; scene.add(P.root);
  const foam = puffs(70, mat(0xffffff, { r: 0.35, em: 0xdbeafe, ei: 0.25 }), 17); scene.add(foam);
  return { scene, cam: newCam(38), update(t, dur) {
    Wm.g.updateMatrixWorld(true);
    Wm.shell.position.set(Math.sin(t * 60) * 0.02, Math.abs(Math.sin(t * 35)) * 0.02, 0); Wm.shell.rotation.z = Math.sin(t * 47) * 0.03;
    S.position.copy(Wm.drum.localToWorld(V(Math.cos(t * 20) * 0.05, Math.sin(t * 20) * 0.05 - 0.04, 0))); S.rotation.set(0, 0, t * 20);
    const out = smooth(0.15, 1.6, t);
    const dc = Wm.shell.localToWorld(V(0, 0.38, 0.34));
    foam.userData.items.forEach(({ x: p, r }, i) => { const a = clamp(out * 1.3 - r[0] * 0.3); p.visible = a > 0; const ang = r[1] * PI * 2; p.position.set(dc.x + Math.cos(ang) * a * (0.3 + r[2] * 0.9), Math.max(0.05, dc.y + Math.sin(ang) * a * 0.5 - a * a * 0.2 + r[3] * 0.4 * a), dc.z + a * (0.2 + r[3] * 0.9)); p.scale.setScalar((0.1 + r[3] * 0.16) * a); });
    idle(P, t); armsDown(P, 'C');
    P.head.rotation.set(0, 0.2, 0); look(P, 0, 0); faceSet(P, { brow: -0.004, mouthW: 0.55, mouthH: 0.35 }); for (const e of P.eyes) e.scale.set(1, 0.7, 1);
    aim(this.cam, [lerp(1.0, 0.95, t / dur), lerp(1.55, 1.5, t / dur), lerp(3.9, 3.6, t / dur)], [0.6, 1.0, -0.2]);
  } };
} });

// D — des lunettes de soleil pour la boîte aux lettres
SCENES.push({ from: T(28), to: T(41), build() {
  const scene = new THREE.Scene(); street(scene);
  const MB = mailbox(); MB.g.position.set(0.35, 0.14, -1.9); scene.add(MB.g);
  const P = person(HERO); P.root.position.set(0.0, 0.14, -1.45); P.root.rotation.y = 0.75; scene.add(P.root);
  const G = shades(scene, [0, 0, 0], 1.25);
  const tPut = T(36) - T(28);
  return { scene, cam: newCam(40), update(t, dur) {
    idle(P, t); blink(P, t, 3, 0.4);
    MB.g.updateMatrixWorld(true);
    const onFace = MB.body.localToWorld(MB.glassAt.clone());
    const put = smooth(tPut - 0.9, tPut, t);
    const held = local(P, -0.12, 1.42, 0.45);
    if (t < tPut) { G.position.copy(held.clone().lerp(onFace, ease(put))); G.quaternion.copy(P.root.quaternion).slerp(MB.body.getWorldQuaternion(new THREE.Quaternion()), ease(put)); }
    else { G.position.copy(onFace); G.quaternion.copy(MB.body.getWorldQuaternion(new THREE.Quaternion())); }
    const after = smooth(tPut + 0.2, tPut + 0.6, t);
    const hand = G.position.clone().add(V(-0.13, -0.02, 0.05));
    if (after < 1) ik(P, 'R', hand.lerp(local(P, -0.24, 0.98, 0.12), after), [-0.6, -0.6, 0.2], 'D'); else ik(P, 'R', local(P, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], 'D');
    ik(P, 'L', local(P, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'D');
    P.head.rotation.set(0.05, 0, 0); look(P, 0.4, 0); faceSet(P, { brow: 0.01, mouthW: 1.2, mouthH: 0.7 });
    // une fois les lunettes posées, la boîte aux lettres devient « cool » et danse
    const cool = smooth(tPut, tPut + 0.3, t);
    MB.body.rotation.set(0, 0, Math.sin(t * 2 * PI * 1.2) * 0.12 * cool); MB.body.position.y = 0.85 + Math.abs(Math.sin(t * 2 * PI * 1.2)) * 0.05 * cool;
    MB.slot.scale.set(1, 1 + 1.5 * cool, 1); for (const e of MB.eyes) e.visible = cool < 0.5;
    look(MB, -0.4, 0.2);
    const k = t / dur;
    aim(this.cam, [lerp(1.0, 0.8, k), lerp(1.65, 1.6, k), lerp(2.2, 1.7, ease(k))], [0.12, 1.3, -1.7]);
  } };
} });

// E — fais la bise à la première vache que tu croises
SCENES.push({ from: T(41), to: T(52), build() {
  const scene = new THREE.Scene(); street(scene);
  for (let i = 0; i < 7; i++) scene.add(mesh(box(0.35, 0.006, 2.2), mat(0xf8fafc), [-1.6 + i * 0.6, 0.004, 0.6]));
  const C = cow(); C.root.scale.setScalar(1.15); scene.add(C.root);
  const P = person(HERO); scene.add(P.root);
  const tB1 = T(44) - T(41) + 0.05, tWalk = T(47) - T(41);
  return { scene, cam: newCam(42), update(t, dur) {
    // la vache traverse sur le passage piéton, s'arrête pour la bise
    const stop = smooth(0, 0.7, t);
    const cx = lerp(2.6, 1.0, stop) - 0.9 * smooth(tWalk, dur, t);
    C.root.position.set(cx, 0, 0.6); C.root.rotation.y = -PI / 2;
    const moving = stop < 1 || t > tWalk;
    C.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 9 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 0.35 : 0; });
    C.tail.rotation.z = Math.sin(t * 4) * 0.4;
    P.root.position.set(-0.72, 0, 0.6); P.root.rotation.y = PI / 2; idle(P, t); armsDown(P, 'E');
    // deux bises (joue gauche, joue droite)
    const b1 = Math.max(0, 1 - Math.abs(t - tB1) / 0.22), b2 = Math.max(0, 1 - Math.abs(t - tB1 - 0.5) / 0.22);
    const lean = Math.max(b1, b2);
    P.body.rotation.x = 0.28 * lean; P.head.rotation.set(0.1 * lean, (b1 > b2 ? 0.35 : -0.35) * lean, 0);
    faceSet(P, { brow: 0.005, mouthW: lean > 0.3 ? 0.5 : 0.8, mouthH: lean > 0.3 ? 1.3 : 0.5 });
    C.neck.rotation.x = -0.15; C.head.rotation.set(0, 0, 0);
    const shock = smooth(tB1, tB1 + 0.15, t);
    for (const e of C.eyes) e.scale.setScalar(1 + 0.4 * shock); look(C, 0.3, 0); C.mouth.scale.set(1.4, 0.25 + 1.4 * shock, 0.4);
    look(P, 0, 0); blink(P, t, 3, 1);
    const k = t / dur;
    aim(this.cam, [lerp(-0.6, -0.9, k), lerp(1.6, 1.55, k), lerp(6.0, 5.2, ease(k))], [0.05, 1.15, 0.6]);
  } };
} });

// F — si elle te rend la bise…
SCENES.push({ from: T(52), to: T(58), build() {
  const scene = new THREE.Scene(); street(scene);
  for (let i = 0; i < 7; i++) scene.add(mesh(box(0.35, 0.006, 2.2), mat(0xf8fafc), [-1.6 + i * 0.6, 0.004, 0.6]));
  const C = cow(); C.root.scale.setScalar(1.15); C.root.position.set(1.0, 0, 0.6); C.root.rotation.y = -PI / 2; scene.add(C.root);
  const P = person(HERO); P.root.position.set(-0.72, 0, 0.6); P.root.rotation.y = PI / 2; scene.add(P.root); const bl = blush(P);
  const H = hearts(scene, 10, 61);
  const tB = T(57) - T(52) - 0.1;
  return { scene, cam: newCam(38), update(t, dur) {
    const b1 = Math.max(0, 1 - Math.abs(t - tB) / 0.25), b2 = Math.max(0, 1 - Math.abs(t - tB - 0.5) / 0.25);
    const lean = Math.max(b1, b2);
    C.neck.rotation.set(-0.15 + 0.35 * lean, 0, (b1 > b2 ? 0.25 : -0.25) * lean); C.head.rotation.set(0, 0, 0);
    for (const e of C.eyes) e.scale.y = lean > 0.3 ? 0.2 : 1; C.mouth.scale.set(0.8, lean > 0.3 ? 0.8 : 0.3, 0.4); look(C, 0.3, 0);
    C.tail.rotation.z = Math.sin(t * 6) * 0.5;
    idle(P, t); armsDown(P, 'F');
    const sh = smooth(tB, tB + 0.2, t);
    P.head.rotation.set(-0.05, 0.25 * sh, 0); look(P, 0.6 * sh, 0); faceSet(P, { brow: 0.025 * sh, mouthW: 0.7, mouthH: lerp(0.5, 1.8, sh) }); for (const e of P.eyes) e.scale.setScalar(lerp(1, 1.3, sh));
    bl.opacity = 0.8 * sh;
    H.userData.items.forEach(({ x: p, r }) => { const a = ((t * 0.7 + r[0]) % 1); p.visible = t > tB; p.position.set(0.0 + (r[1] - 0.5) * 1.2, 1.4 + a * 1.0, 0.6 + (r[2] - 0.5) * 0.4); p.scale.setScalar(0.08 * Math.sin(a * PI)); p.rotation.set(0, 0, Math.sin(t * 4 + r[3] * 6) * 0.3); });
    const k = t / dur;
    aim(this.cam, [lerp(-0.7, -0.9, k), lerp(1.7, 1.65, k), lerp(4.4, 3.8, ease(k))], [-0.15, 1.4, 0.6]);
  } };
} });

// G — tu es désormais son coach de ping-pong
SCENES.push({ from: T(58), to: T(65), build() {
  const scene = new THREE.Scene(); hall(scene);
  const Tb = pingTable(); scene.add(Tb);
  const C = cow(); C.root.position.set(0, 0, -2.15); C.root.rotation.y = 0; scene.add(C.root);
  const pd = paddle(); C.head.add(pd); pd.position.set(0, -0.2, 0.36); pd.rotation.set(PI / 2, 0, 0);
  const V0 = makeVoisin(); V0.root.position.set(0.05, 0, 1.55); V0.root.rotation.y = PI; scene.add(V0.root); const pd2 = paddle(0x111111); scene.add(pd2);
  const P = person({ ...HERO, cap: 0xdc2626 }); P.root.position.set(-1.15, 0, -0.9); P.root.rotation.y = 0.75; scene.add(P.root);
  const whistle = mesh(cyl(0.02, 0.02, 0.06, 10), mat(0xd4d4d8, { m: 0.8, r: 0.2 }), [0, 0, 0], [0, 0, PI / 2]); scene.add(whistle);
  const ball = mesh(sph(0.025, 12, 8), mat(0xffffff, { em: 0xffffff, ei: 0.2 })); scene.add(ball);
  return { scene, cam: newCam(42), update(t, dur) {
    // échange : la vache tient la raquette dans la bouche
    const per = 0.9, ph = (t % per) / per, dirFwd = Math.floor(t / per) % 2 === 0;
    const za = -1.25, zb = 1.25; const u = dirFwd ? ph : 1 - ph;
    ball.position.set(Math.sin(t * 2) * 0.25, 0.78 + Math.abs(Math.sin(u * PI * 2)) * 0.35, lerp(za, zb, u));
    C.head.rotation.set(0, (ball.position.x) * 0.8, Math.sin(t * 7) * 0.05); C.neck.rotation.x = -0.05; look(C, 0, -0.3);
    C.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 12 + i) * 0.15; });
    idle(V0, t); V0.root.updateMatrixWorld(true);
    const pp = local(V0, -0.28 + ball.position.x * 0.3, 1.08, 0.36); pd2.position.copy(pp); pd2.quaternion.copy(V0.root.quaternion); pd2.rotateX(PI / 2 - 0.4);
    ik(V0, 'R', pp.clone().add(V(0, -0.02, -0.03)), [-0.7, -0.5, 0.2], 'G'); ik(V0, 'L', local(V0, 0.24, 0.98, 0.12), [0.5, -0.4, -1], 'G');
    look(V0, 0, -0.3); faceSet(V0, { brow: 0.01, mouthW: 0.8, mouthH: 0.8 });
    // le coach : sifflet à la bouche, casquette
    idle(P, t); P.root.updateMatrixWorld(true);
    const wpos = P.head.localToWorld(V(0, -0.075, 0.16)); whistle.position.copy(wpos); whistle.quaternion.copy(P.root.quaternion);
    ik(P, 'R', wpos.clone().add(V(0, -0.06, 0)).add(V(0, 0, 0)), [-0.8, -0.6, 0], 'G'); ik(P, 'L', local(P, 0.32, 1.1, 0.35), [0.8, -0.4, 0], 'G');
    P.head.rotation.set(0, 0, 0); faceSet(P, { brow: -0.008, browTilt: -0.2, mouthW: 0.5, mouthH: 0.6 }); look(P, 0.2, 0);
    const k = t / dur;
    aim(this.cam, [lerp(1.6, 1.3, k), lerp(2.9, 2.7, k), lerp(5.0, 4.5, ease(k))], [-0.2, 0.9, -0.6]);
  } };
} });

// H — contre Kylian Mbappé sur un trampoline
SCENES.push({ from: T(65), to: T(73), build() {
  const scene = new THREE.Scene(); park(scene);
  const Tr = trampoline(); scene.add(Tr.g);
  const top = group(scene); // tout ce qui rebondit
  const Tb = pingTable(); top.add(Tb);
  const C = cow(); C.root.scale.setScalar(0.9); C.root.position.set(0, 0, -1.6); C.root.rotation.y = 0; top.add(C.root);
  const pd = paddle(); C.head.add(pd); pd.position.set(0, -0.2, 0.36); pd.rotation.set(PI / 2, 0, 0);
  const Mb = makeMbappe(); Mb.root.position.set(0.55, 0, 1.45); Mb.root.rotation.y = PI; top.add(Mb.root);
  const pd2 = paddle(0x111111); scene.add(pd2);
  const ball = mesh(sph(0.03, 12, 8), mat(0xffffff, { em: 0xffffff, ei: 0.2 })); scene.add(ball);
  const tCel = T(72) - T(65) - 0.2;
  return { scene, cam: newCam(44), update(t, dur) {
    const bounce = Math.abs(Math.sin(t * 2 * PI * 0.9));
    top.position.y = 0.62 + bounce * 0.55;
    Tr.mat.scale.set(1, 1, 1); Tr.mat.position.y = 0.6 - (1 - Math.min(1, bounce * 4)) * 0.12;
    const per = 0.75, ph = (t % per) / per, fwd = Math.floor(t / per) % 2 === 0; const u = fwd ? ph : 1 - ph;
    ball.position.set(Math.sin(t * 3) * 0.2, top.position.y + 0.8 + Math.sin(u * PI) * 0.5, lerp(-1.15, 1.15, u));
    C.legs.forEach((l, i) => { l.rotation.x = (1 - bounce) * 0.3 * (i % 2 ? 1 : -1); }); C.head.rotation.set(0, 0, Math.sin(t * 6) * 0.08); look(C, 0, 0); for (const e of C.eyes) e.scale.setScalar(1.25);
    C.mouth.scale.set(1.4, 0.3, 0.4); C.tail.rotation.z = Math.sin(t * 9) * 0.6;
    idle(Mb, t); top.updateMatrixWorld(true);
    const cel = smooth(tCel, tCel + 0.25, t);
    if (cel < 0.01) {
      const pp = local(Mb, -0.3, 1.08 + Math.sin(t * 8) * 0.06, 0.36); pd2.visible = true; pd2.position.copy(pp); pd2.quaternion.copy(Mb.root.getWorldQuaternion(new THREE.Quaternion())); pd2.rotateX(PI / 2 - 0.4);
      ik(Mb, 'R', pp.clone().add(V(0, -0.03, 0)), [-0.7, -0.5, 0.2], 'H'); ik(Mb, 'L', local(Mb, 0.26, 1.0, 0.2), [0.6, -0.5, -0.3], 'H');
      Mb.head.rotation.set(0, 0, 0); faceSet(Mb, { brow: 0.004, mouthW: 0.8, mouthH: 0.6 }); look(Mb, 0, 0);
    } else {
      // célébration : bras croisés, menton levé
      pd2.visible = false;
      ik(Mb, 'L', local(Mb, -0.13, 1.3, 0.16), [0.7, -0.6, 0.4], 'H'); ik(Mb, 'R', local(Mb, 0.13, 1.34, 0.19), [-0.7, -0.6, 0.4], 'H');
      Mb.head.rotation.set(-0.2 * cel, 0.5 * cel, 0); faceSet(Mb, { brow: -0.004, mouthW: 0.7, mouthH: 0.4 }); look(Mb, 0.4, 0);
      Mb.root.rotation.y = PI - (PI - 0.35) * cel;
    }
    const k = t / dur;
    aim(this.cam, [lerp(2.9, 2.5, k), lerp(3.3, 3.1, k), lerp(5.8, 5.1, ease(k))], [0, 1.5, -0.3]);
  } };
} });

// I — ta boîte aux lettres gagne l'Eurovision
SCENES.push({ from: T(73), to: END, build() {
  const scene = new THREE.Scene(); const stage = euroStage(scene);
  const MB = mailbox(); MB.g.position.set(0, 0.3, -0.8); MB.g.scale.setScalar(1.3); scene.add(MB.g);
  shades(MB.body, [MB.glassAt.x, MB.glassAt.y, MB.glassAt.z], 1.25);
  for (const e of MB.eyes) e.visible = false;
  const mic = group(scene, [0, 0.3, -0.25]); mic.add(mesh(cyl(0.015, 0.015, 1.2, 8), mat(0x9ca3af, { m: 0.7 }), [0, 0.6, 0])); mic.add(mesh(cyl(0.15, 0.15, 0.02, 16), mat(0x111111), [0, 0.01, 0])); mic.add(mesh(sph(0.05, 12, 10), mat(0x111111, { r: 0.4 }), [0, 1.25, 0.03]));
  const fans = [[makeVoisin(), -1.35, 1.0], [person(HERO), -0.6, 1.25], [cow(), 0.8, 1.4], [makeMbappe(), 1.45, 0.95]];
  fans.forEach(([O, x, z]) => { O.root.position.set(x, 0, z); O.root.rotation.y = PI; scene.add(O.root); });
  fans[2][0].root.rotation.y = PI + 0.5; fans[2][0].root.scale.setScalar(0.8);
  const conf = confetti(scene, 260, [5, 3], -0.5, T(80) - T(73) - 0.2);
  const tWin = T(80) - T(73) - 0.2;
  return { scene, cam: newCam(42), update(t, dur) {
    stage(t);
    const beat = t * 2 * PI * 1.1;
    MB.body.rotation.set(0, 0, Math.sin(beat) * 0.1); MB.body.position.y = 0.85 + Math.abs(Math.sin(beat)) * 0.04;
    MB.slot.scale.set(1, 1 + 3 * talk(t, 1), 1);
    fans.forEach(([O], i) => {
      O.root.position.y = Math.abs(Math.sin(beat + i)) * 0.12 * smooth(tWin - 0.3, tWin, t);
      if (O.shL) { idle(O, t, i); ik(O, 'L', local(O, 0.32, 1.9 + Math.sin(beat * 2 + i) * 0.05, 0.1), [0.8, 0.2, -0.3], 'I'); ik(O, 'R', local(O, -0.32, 1.9 + Math.sin(beat * 2 + i + 1) * 0.05, 0.1), [-0.8, 0.2, -0.3], 'I'); }
      else { O.tail.rotation.z = Math.sin(t * 8) * 0.6; O.neck.rotation.x = -0.3; }
    });
    conf(t);
    const k = t / dur;
    aim(this.cam, [lerp(0.4, 0.0, k), lerp(2.5, 2.3, k), lerp(5.8, 4.8, ease(k))], [0, 1.45, -0.9]);
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['voisin', 'croissants', 'balcon', 'canapé', 'machine', 'laver', 'erreur', 'lunettes', 'soleil', 'boîte', 'lettres', 'bise', 'vache', 'coach', 'ping-pong', 'kylian', 'mbappé', 'trampoline', "l'eurovision"]);
const SHOW = {};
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
