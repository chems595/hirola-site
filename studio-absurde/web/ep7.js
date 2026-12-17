// Épisode 7 — le bonhomme de neige fait des abdos → il devient président de la République.
// Rendu image par image, piloté par window.renderAt(t). Tout est fonction pure du temps.
import * as THREE from 'three';
import {
  PI, clamp, lerp, ease, easeOut, easeIn, backOut, smooth, rand, noise1, mat, mesh, group, box, sph, cyl, cap, rbox,
  canvasTex, skyTex, lights, person, idle, blink, look, walk, puffs, scooter, tree, pigeon, baguette, lamppost, house,
} from './lib.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);
await document.fonts.load('900 60px Mont');

const BUILD = new URLSearchParams(location.search).get('build') || 'build/ep7';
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
function scarf(P, a, b) {
  const sc = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? a : b; g.fillRect(x, 0, 32, h); } }, [3, 1]);
  P.body.add(mesh(new THREE.TorusGeometry(0.115, 0.035, 8, 24), mat(0xffffff, { map: sc }), [0, 1.55, 0.0], [PI / 2, 0, 0]));
  for (const s of [1, -1]) P.body.add(mesh(box(0.07, 0.36, 0.025), mat(0xffffff, { map: sc }), [0.07 * s, 1.34, 0.16], [-0.12, 0, 0.05 * s]));
}
function makeReal() { const P = person({ shirt: 0x2a2a35, pants: 0x2a2a35, hair: 'short', hairC: 0xd1d5db, skin: 0xf0c39b, collar: 0xffffff, shoes: 0x111111, glasses: 0x111111 }); necktie(P, 0x6d28d9); scarf(P, '#ffffff', '#6d28d9'); return P; }
function santaHat() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.ConeGeometry(0.13, 0.3, 20), mat(0xd61f2c, { r: 0.7 }), [0, 0.17, 0], [0, 0, -0.25]));
  g.add(mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 24), mat(0xfafafa, { r: 1 }), [0, 0.03, 0], [PI / 2, 0, 0]));
  g.add(mesh(sph(0.045, 12, 10), mat(0xfafafa, { r: 1 }), [0.08, 0.3, 0]));
  return g;
}

// ---- décors de l'épisode 2 ----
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


// ================= épisode 7 : personnages & objets =================
function makeSanta(frozen = false) {
  const P = person({ shirt: 0xc81e2a, pants: 0xc81e2a, hair: 'short', hairC: 0xf8fafc, skin: frozen ? 0xa9d8f5 : 0xf6cfb4, collar: 0xffffff, shoes: 0x111111, browC: 0xf8fafc });
  const w = mat(frozen ? 0xe6f6ff : 0xfafafa, { r: 1 });
  P.head.add(mesh(sph(0.135, 22, 16), w, [0, -0.115, 0.045], [0, 0, 0], [1.08, 1.2, 0.85])); // barbe
  for (const s of [1, -1]) P.head.add(mesh(sph(0.045, 12, 10), w, [0.045 * s, -0.06, 0.15], [0, 0, 0.5 * s], [1.6, 0.8, 0.7])); // moustache
  P.mouth.position.z += 0.02; P.mouth.position.y -= 0.01;
  const hat = santaHat(); hat.position.set(0, 0.1, -0.01); hat.scale.setScalar(1.3); P.head.add(hat);
  P.body.add(mesh(cyl(0.235, 0.235, 0.075, 28), mat(0x111111, { r: 0.5 }), [0, 1.1, 0], [0, 0, 0], [1.05, 1, 0.78])); // ceinture
  P.body.add(mesh(box(0.1, 0.085, 0.02), mat(0xfacc15, { m: 0.8, r: 0.25 }), [0, 1.1, 0.185]));
  P.body.add(mesh(cyl(0.24, 0.24, 0.06, 28), mat(0xfafafa, { r: 1 }), [0, 0.99, 0], [0, 0, 0], [1.08, 1, 0.8])); // fourrure
  P.body.add(mesh(box(0.05, 0.42, 0.02), mat(0xfafafa, { r: 1 }), [0, 1.3, 0.15]));
  if (frozen) for (let i = 0; i < 6; i++) P.head.add(mesh(new THREE.ConeGeometry(0.012, 0.07 + rand(i) * 0.05, 6), mat(0xcfefff, { r: 0.1, m: 0.2 }), [-0.08 + i * 0.032, -0.27, 0.09], [PI, 0, 0]));
  return P;
}
function snowman(o = {}) {
  const root = new THREE.Group(); const P = { root };
  const sw = mat(0xffffff, { r: 0.85 }), coal = mat(0x151515, { r: 0.6 });
  root.add(mesh(sph(0.42, 28, 20), sw, [0, 0.38, 0], [0, 0, 0], [1, 0.92, 1]));
  const upper = group(root, [0, 0.66, 0]); P.upper = upper;
  upper.add(mesh(sph(0.31, 28, 20), sw, [0, 0.24, 0]));
  for (const [y, z] of [[0.1, 0.277], [0.24, 0.31], [0.38, 0.277]]) upper.add(mesh(sph(0.032, 10, 8), coal, [0, y, z]));
  const head = group(upper, [0, 0.66, 0]); P.head = head;
  head.add(mesh(sph(0.22, 28, 20), sw));
  head.add(mesh(new THREE.ConeGeometry(0.04, 0.2, 12), mat(0xf97316, { r: 0.5 }), [0, -0.01, 0.3], [PI / 2, 0, 0]));
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(head, [0.075 * s, 0.07, 0.19]); const pu = mesh(sph(0.03, 12, 10), coal); e.add(pu); e.userData.pupil = pu; P.eyes.push(e); }
  P.brows = [];
  for (const s of [1, -1]) { const b = mesh(box(0.07, 0.014, 0.014), coal, [0.075 * s, 0.13, 0.19], [0, 0, -0.15 * s]); head.add(b); P.brows.push(b); }
  for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3; head.add(mesh(sph(0.017, 8, 6), coal, [Math.sin(a) * 0.1, -0.08 - Math.cos(a) * 0.03 + 0.03, 0.2])); }
  P.mouth = mesh(sph(0.05, 14, 10), mat(0x3b0d12), [0, -0.085, 0.2], [0, 0, 0], [1.3, 0.05, 0.4]); head.add(P.mouth);
  if (o.hat !== false) { head.add(mesh(cyl(0.24, 0.24, 0.025, 28), coal, [0, 0.17, 0], [-0.12, 0, 0])); head.add(mesh(cyl(0.15, 0.15, 0.26, 28), coal, [0, 0.3, -0.015], [-0.12, 0, 0])); head.add(mesh(cyl(0.152, 0.152, 0.05, 28), mat(o.band ?? 0xd61f2c), [0, 0.21, -0.005], [-0.12, 0, 0])); }
  if (o.headband) head.add(mesh(new THREE.TorusGeometry(0.215, 0.03, 10, 32), mat(0xec4899, { r: 0.8 }), [0, 0.08, 0], [PI / 2 - 0.12, 0, 0]));
  if (o.scarf !== false) { upper.add(mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 28), mat(0x16a34a, { r: 0.9 }), [0, 0.5, 0], [PI / 2, 0, 0])); upper.add(mesh(box(0.1, 0.3, 0.04), mat(0x16a34a, { r: 0.9 }), [0.11, 0.36, 0.23], [-0.25, 0, 0.15])); }
  const stick = mat(0x6b4226, { r: 0.9 });
  for (const s of [1, -1]) {
    const a = group(upper, [0.27 * s, 0.32, 0]); a.rotation.order = 'XYZ';
    a.add(mesh(cyl(0.018, 0.012, 0.55, 6), stick, [0.27 * s, 0, 0], [0, 0, PI / 2]));
    a.add(mesh(cyl(0.01, 0.008, 0.14, 5), stick, [0.5 * s, 0.05, 0], [0, 0, (PI / 2 - 0.7) * s]));
    a.add(mesh(cyl(0.01, 0.008, 0.12, 5), stick, [0.48 * s, -0.04, 0], [0, 0, (PI / 2 + 0.7) * s]));
    P[s > 0 ? 'armL' : 'armR'] = a;
  }
  return P;
}
function reindeer() {
  const root = new THREE.Group(); const P = { root };
  const fur = mat(0x8b5a3c, { r: 0.85 }), light = mat(0xd9b48a, { r: 0.85 }), dark = mat(0x2a1a12, { r: 0.6 }), horn = mat(0xe8d5b0, { r: 0.6 });
  const rear = group(root, [0, 0, -0.42]); P.rear = rear;
  const body = group(rear, [0, 0, 0.42]); P.body = body;
  body.add(mesh(cap(0.27, 0.62, 16), fur, [0, 0.95, 0], [PI / 2, 0, 0], [1, 1, 0.95]));
  body.add(mesh(cap(0.2, 0.5, 12), light, [0, 0.82, 0.02], [PI / 2, 0, 0], [1.05, 0.7, 0.95]));
  P.legs = []; P.hooves = [];
  for (const [x, z] of [[0.17, 0.36], [-0.17, 0.36], [0.17, -0.36], [-0.17, -0.36]]) { const l = group(body, [x, 0.8, z]); l.add(mesh(cyl(0.055, 0.045, 0.74, 10), fur, [0, -0.37, 0])); l.add(mesh(cyl(0.06, 0.06, 0.08, 10), dark, [0, -0.76, 0])); const hv = group(l, [0, -0.8, 0]); P.hooves.push(hv); P.legs.push(l); }
  const tail = group(body, [0, 1.08, -0.58]); tail.add(mesh(sph(0.08, 10, 8), mat(0xfafafa, { r: 1 }), [0, -0.03, -0.03], [0, 0, 0], [1, 1.3, 0.8])); P.tail = tail;
  const neck = group(body, [0, 1.1, 0.5]); P.neck = neck;
  neck.add(mesh(cyl(0.13, 0.16, 0.42, 14), fur, [0, 0.1, 0.06], [0.6, 0, 0]));
  neck.add(mesh(sph(0.15, 14, 10), mat(0xf3ead9, { r: 1 }), [0, 0.0, 0.1], [0, 0, 0], [1, 1.2, 0.9])); // collerette
  // écharpe rouge + grelot
  neck.add(mesh(new THREE.TorusGeometry(0.15, 0.045, 10, 24), mat(0xd61f2c, { r: 0.85 }), [0, 0.12, 0.07], [PI / 2 - 0.6, 0, 0]));
  neck.add(mesh(sph(0.045, 14, 10), mat(0xfacc15, { m: 0.9, r: 0.2 }), [0, 0.02, 0.24]));
  const head = group(neck, [0, 0.34, 0.2]); P.head = head;
  head.add(mesh(rbox(0.27, 0.27, 0.32, 0.1), fur, [0, 0, 0]));
  head.add(mesh(rbox(0.22, 0.17, 0.16, 0.07), light, [0, -0.07, 0.2]));
  P.nose = mesh(sph(0.05, 14, 10), dark, [0, -0.03, 0.29], [0, 0, 0], [1.2, 0.9, 0.9]); head.add(P.nose);
  P.mouth = mesh(sph(0.04, 12, 8), mat(0x3b0d12), [0, -0.13, 0.27], [0, 0, 0], [1.4, 0.25, 0.4]); head.add(P.mouth);
  P.eyes = [];
  for (const s of [1, -1]) { const e = group(head, [0.09 * s, 0.05, 0.15]); e.add(mesh(sph(0.045, 16, 12), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.1, 0.6])); const pu = mesh(sph(0.024, 12, 10), mat(0x111111), [0, 0, 0.024]); e.add(pu); e.userData.pupil = pu; P.eyes.push(e); }
  for (const s of [1, -1]) {
    head.add(mesh(sph(0.06, 10, 8), fur, [0.15 * s, 0.08, -0.06], [0, 0, 0.6 * s], [1.6, 0.45, 0.7])); // oreilles
    const a = group(head, [0.07 * s, 0.13, -0.05], [-0.2, 0, -0.35 * s]);
    a.add(mesh(cyl(0.018, 0.024, 0.32, 8), horn, [0, 0.16, 0]));
    a.add(mesh(cyl(0.014, 0.018, 0.17, 8), horn, [0.06 * s, 0.24, 0.03], [0.3, 0, -0.9 * s]));
    a.add(mesh(cyl(0.013, 0.017, 0.15, 8), horn, [-0.02 * s, 0.33, 0.06], [0.7, 0, 0.3 * s]));
    a.add(mesh(cyl(0.012, 0.015, 0.13, 8), horn, [0.05 * s, 0.12, 0.05], [0.9, 0, -0.4 * s]));
  }
  return P;
}
function turkey() {
  const g = new THREE.Group(); const P = { g };
  const skin = mat(0xb5651d, { r: 0.35, m: 0.05 }), paper = mat(0xffffff, { r: 0.9 });
  g.add(mesh(cyl(0.36, 0.3, 0.035, 32), mat(0xf8fafc, { r: 0.2, m: 0.2 }), [0, 0.018, 0])); // plat
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; g.add(mesh(sph(0.035, 10, 8), mat([0x16a34a, 0xef4444][i % 2], { r: 0.6 }), [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3])); }
  const body = group(g, [0, 0.13, 0]); P.body = body;
  body.add(mesh(sph(0.2, 28, 20), skin, [0, 0, 0], [0, 0, 0], [1.15, 0.75, 1]));
  body.add(mesh(sph(0.12, 20, 14), skin, [0, 0.06, 0.02], [0, 0, 0], [1.3, 0.6, 1.2]));
  P.legs = [];
  for (const s of [1, -1]) {
    const l = group(body, [0.15 * s, 0.02, 0.06], [0.5, 0, -0.5 * s]);
    l.add(mesh(sph(0.075, 14, 10), skin, [0, 0.07, 0], [0, 0, 0], [1, 1.5, 1]));
    l.add(mesh(cyl(0.02, 0.022, 0.12, 8), mat(0xe8d5b0), [0, 0.2, 0]));
    l.add(mesh(cyl(0.035, 0.022, 0.06, 10), paper, [0, 0.27, 0]));
    P.legs.push(l);
  }
  P.front = V(0, 0.15, 0.19); // devant (repère g)
  return P;
}
function skiGoggles() {
  const g = new THREE.Group();
  const lens = canvasTex(256, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff7a18'); gr.addColorStop(0.5, '#ff3d77'); gr.addColorStop(1, '#7a5cff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(70, 40, 50, 12, -0.3, 0, 7); c.fill(); });
  g.add(mesh(rbox(0.36, 0.15, 0.035, 0.03), mat(0x111111, { r: 0.4 }), [0, 0, 0]));
  g.add(mesh(new THREE.PlaneGeometry(0.33, 0.125), new THREE.MeshBasicMaterial({ map: lens }), [0, 0, 0.019]));
  for (const s of [1, -1]) g.add(mesh(box(0.025, 0.05, 0.2), mat(0x22d3ee, { r: 0.7 }), [0.19 * s, 0, -0.09])); // sangle
  return g;
}
function glitter(scene, n, seed = 3) {
  const im = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.022, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
  const cc = [0xffd34d, 0xff4fd8, 0x4fc3ff, 0xf8fafc, 0xa3e635];
  for (let i = 0; i < n; i++) im.setColorAt(i, new THREE.Color(cc[i % 5]));
  im.castShadow = false; im.frustumCulled = false; scene.add(im); return im;
}
function skates(R) { for (const h of R.hooves) { h.add(mesh(box(0.025, 0.04, 0.22), mat(0xe5e7eb, { m: 0.9, r: 0.15 }), [0, -0.01, 0.02])); h.add(mesh(box(0.1, 0.06, 0.12), mat(0xffffff, { r: 0.5 }), [0, 0.05, 0])); } }
function tutu(R) { const m = mat(0xf9a8d4, { r: 0.8, side: THREE.DoubleSide }); for (let i = 0; i < 2; i++) R.body.add(mesh(new THREE.ConeGeometry(0.5 - i * 0.06, 0.2, 24, 1, true), m, [0, 0.84 + i * 0.07, 0.05], [PI, 0, 0], [1, 1, 1.5])); }
function jersey(R, num = '7') {
  const nt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.fillStyle = '#d4af37'; g.fillRect(0, 0, w, 18); g.fillStyle = '#4c1d95'; g.font = '900 150px Mont'; g.textAlign = 'center'; g.fillText(num, w / 2, 190); });
  R.body.add(mesh(cap(0.285, 0.5, 16), mat(0xffffff, { map: nt, r: 0.6 }), [0, 0.97, 0.05], [PI / 2, 0, 0], [1.02, 1.02, 0.95]));
}
function makeMbappeReal() {
  const P = person({ shirt: 0xf8fafc, pants: 0xf8fafc, hair: 'short', hairC: 0x0b0b0b, skin: 0x6b4226, shoes: 0x111111, collar: 0x4c1d95, sleeves: 'short', browC: 0x0b0b0b });
  const num = canvasTex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#4c1d95'; g.font = '900 110px Mont'; g.textAlign = 'center'; g.fillText('10', w / 2, 104); });
  const nm = mat(0xffffff, { map: num, unique: true }); nm.transparent = true; nm.alphaTest = 0.4;
  P.body.add(mesh(new THREE.PlaneGeometry(0.3, 0.15), nm, [0, 1.3, -0.152], [0, PI, 0]));
  P.body.add(mesh(new THREE.PlaneGeometry(0.11, 0.055), nm, [0.08, 1.4, 0.15]));
  return P;
}
function cardboard() {
  const g = new THREE.Group(); const c = mat(0xc89b63, { r: 0.9 });
  g.add(mesh(box(0.42, 0.26, 0.3), c, [0, 0, 0]));
  g.add(mesh(box(0.2, 0.2, 0.02), mat(0xfacc15, { m: 0.8, r: 0.2 }), [-0.05, 0.18, -0.02], [0, 0.2, 0.1])); // trophée (plaque)
  g.add(mesh(cyl(0.03, 0.05, 0.16, 10), mat(0xfacc15, { m: 0.9, r: 0.2 }), [0.12, 0.2, 0.02]));
  g.add(mesh(sph(0.06, 12, 8), mat(0xfacc15, { m: 0.9, r: 0.2 }), [0.12, 0.31, 0.02]));
  g.add(mesh(box(0.08, 0.16, 0.06), mat(0x22c55e), [-0.14, 0.18, 0.06]));
  return g;
}
function bigFridge() {
  const g = new THREE.Group(); const P = { g };
  const Wd = 1.1, Hd = 2.32, Dd = 0.8, th = 0.05;
  const white = mat(0xeef2f6, { r: 0.3, m: 0.1 }), inner = mat(0xe3f4ff, { em: 0xcfefff, ei: 0.35, r: 0.4 });
  g.add(mesh(box(Wd, Hd, th), white, [0, Hd / 2, -Dd / 2 + th / 2]));
  g.add(mesh(new THREE.PlaneGeometry(Wd - 2 * th, Hd - 0.17), inner, [0, Hd / 2 + 0.035, -Dd / 2 + th + 0.002]));
  for (const s of [1, -1]) { g.add(mesh(box(th, Hd, Dd), white, [s * (Wd / 2 - th / 2), Hd / 2, 0])); g.add(mesh(new THREE.PlaneGeometry(Dd - th, Hd - 0.17), inner, [s * (Wd / 2 - th - 0.002), Hd / 2 + 0.035, 0], [0, -s * PI / 2, 0])); }
  g.add(mesh(box(Wd, th, Dd), white, [0, Hd - th / 2, 0])); g.add(mesh(box(Wd, 0.12, Dd), white, [0, 0.06, 0]));
  g.add(mesh(box(Wd - 0.1, 0.01, Dd - 0.1), mat(0xbfe3ff, { op: 0.5 }), [0, 0.125, 0]));
  const l = new THREE.PointLight(0xdff3ff, 3, 2.6, 1.5); l.position.set(0, Hd - 0.25, 0); g.add(l); P.light = l;
  const door = group(g, [-Wd / 2, 0, Dd / 2]); P.door = door;
  door.add(mesh(rbox(Wd, Hd, 0.07, 0.03), white, [Wd / 2, Hd / 2, 0.035]));
  door.add(mesh(cap(0.022, 0.7, 8), mat(0xb8c0cc, { m: 0.7, r: 0.25 }), [Wd - 0.1, 1.25, 0.11]));
  const note = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fde68a'; c.fillRect(0, 0, w, h); c.fillStyle = '#b91c1c'; c.font = '900 52px Mont'; c.textAlign = 'center'; c.fillText('NE PAS', w / 2, 100); c.fillText('OUVRIR', w / 2, 170); });
  door.add(mesh(new THREE.PlaneGeometry(0.24, 0.24), mat(0xffffff, { map: note }), [Wd / 2 - 0.1, 1.55, 0.072], [0, 0, 0.08]));
  for (const [x, y, c] of [[0.35, 1.85, 0xef4444], [0.62, 1.95, 0x3b82f6], [0.5, 1.2, 0x22c55e]]) door.add(mesh(cyl(0.035, 0.035, 0.02, 14), mat(c), [x, y, 0.08], [PI / 2, 0, 0]));
  for (const y of [0.55, 1.1, 1.65]) { door.add(mesh(box(Wd - 0.2, 0.025, 0.12), mat(0xf8fafc, { op: 0.8 }), [Wd / 2, y, -0.06])); for (let i = 0; i < 4; i++) door.add(mesh(cyl(0.04, 0.04, 0.22, 12), mat([0x16a34a, 0xfacc15, 0xef4444, 0xf8fafc][(i + y * 10) % 4 | 0], { r: 0.3 }), [0.22 + i * 0.22, y + 0.12, -0.07])); }
  return P;
}
function xKitchen(scene) {
  scene.background = new THREE.Color(0xfdf3e1);
  scene.add(mesh(new THREE.PlaneGeometry(14, 14), mat(0xffffff, { map: canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f1f5f9' : '#334155'; g.fillRect(x * 32, y * 32, 32, 32); } }, [8, 8]), r: 0.4 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const tiles = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e6f2ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#c6ddd6'; for (let i = 0; i <= 8; i++) { g.fillRect(i * 32, 0, 2, h); g.fillRect(0, i * 32, w, 2); } }, [10, 4]);
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), mat(0xffffff, { map: tiles, r: 0.5 }), [0, 2, -1.6]));
  scene.add(mesh(new THREE.PlaneGeometry(12, 4), mat(0xf6d9a8), [-3.2, 2, 0], [0, PI / 2, 0]));
  scene.add(mesh(box(2.4, 0.86, 0.62), mat(0x5aa69a, { r: 0.5 }), [-2.0, 0.43, -1.25]));
  scene.add(mesh(box(2.5, 0.06, 0.68), mat(0xf5f5f4, { r: 0.35 }), [-2.0, 0.89, -1.23]));
  for (let i = 0; i < 3; i++) scene.add(mesh(box(0.7, 0.7, 0.01), mat(0x6bb8aa), [-2.8 + i * 0.75, 0.43, -0.935]));
  // guirlande de Noël
  for (let i = 0; i < 20; i++) { const x = -2.6 + i * 0.27; const l = mesh(sph(0.03, 8, 6), mat([0xfff1a8, 0xff6b6b, 0x86efac][i % 3], { em: [0xffe066, 0xff3b3b, 0x4ade80][i % 3], ei: 1.6 }), [x, 2.75 - Math.sin(((i % 7) / 6) * PI) * 0.15, -1.57]); l.castShadow = false; scene.add(l); }
  const win = group(scene, [-1.9, 1.85, -1.59]); win.add(mesh(new THREE.PlaneGeometry(1.0, 0.8), mat(0xffffff, { map: skyTex('#2a3f7a', '#9fb7e8'), em: 0xffffff, ei: 0.45 }))); for (const [x, y, w, h] of [[0, 0.42, 1.1, 0.05], [0, -0.42, 1.1, 0.07], [-0.52, 0, 0.05, 0.85], [0.52, 0, 0.05, 0.85], [0, 0, 0.04, 0.8]]) win.add(mesh(box(w, h, 0.04), mat(0xffffff), [x, y, 0.02]));
  lights(scene, { sun: [-3, 5, 4], int: 2.0, hemi: 1.1, sky: 0xffffff, ground: 0xb3a28a, size: 4, target: [0, 0.8, -0.5] });
}
function garden(scene) {
  scene.background = skyTex('#7fb6ff', '#eef6ff');
  scene.fog = new THREE.Fog(0xdce8f8, 14, 40);
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat(0xf3f7fc, { r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  for (let i = 0; i < 14; i++) scene.add(mesh(sph(0.5 + rand(i) * 0.6, 14, 10), mat(0xf3f7fc, { r: 0.95 }), [(rand(i + 4) - 0.5) * 16, 0, -3 - rand(i + 9) * 6], [0, 0, 0], [1.6, 0.35, 1.2]));
  const wood = mat(0x9a6b3f, { r: 0.8 }), snowM = mat(0xffffff, { r: 0.9 });
  for (let x = -6; x <= 6; x += 0.32) { scene.add(mesh(box(0.12, 0.9, 0.04), wood, [x, 0.45, -2.6])); scene.add(mesh(new THREE.ConeGeometry(0.085, 0.1, 4), snowM, [x, 0.95, -2.6], [0, PI / 4, 0])); }
  for (const y of [0.3, 0.7]) scene.add(mesh(box(12.4, 0.07, 0.03), wood, [0, y, -2.63]));
  const h = house(0xf6e7c8, 0x7f1d1d); h.position.set(-1.4, 0, -6.5); h.scale.setScalar(1.3); scene.add(h);
  h.add(mesh(new THREE.ConeGeometry(2.31, 0.3, 4, 1, true), mat(0xffffff, { r: 1 }), [0, 3.62, 0], [0, PI / 4, 0], [1, 1, 0.82]));
  for (let k = 0; k < 9; k++) { const l = mesh(sph(0.04, 8, 6), mat([0xff4d4d, 0xffe066, 0x4ade80, 0x60a5fa][k % 4], { em: [0xff2a2a, 0xffd000, 0x22c55e, 0x3b82f6][k % 4], ei: 2 }), [-1.4 + k * 0.35, 2.33 - Math.sin((k / 8) * PI) * 0.12, 1.34]); l.castShadow = false; h.add(l); }
  for (const [x, z, s] of [[3.2, -4.5, 1.2], [-4.6, -3.8, 1.1], [5.5, -7, 1.4], [1.8, -9, 1.3]]) { const tr = tree(s, 0x2c6e49); tr.position.set(x, 0, z); scene.add(tr); tr.add(mesh(new THREE.IcosahedronGeometry(0.62, 1), mat(0xffffff, { flat: true }), [0, 2.25, 0], [0, 0, 0], [1, 0.45, 1])); }
  lights(scene, { sun: [4, 9, 6], int: 2.1, hemi: 1.05, sky: 0xdbe8ff, ground: 0xd9e2ef, size: 6 });
}
function rink(scene) {
  scene.background = skyTex('#0b1638', '#6b5ca8', '#1d2b5e');
  scene.fog = new THREE.Fog(0x2a2f63, 12, 34);
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat(0xe8eef8, { r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const ice = canvasTex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 260); gr.addColorStop(0, '#d9f1ff'); gr.addColorStop(1, '#9fd2f0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { g.beginPath(); const x = (i * 97) % w, y = (i * 61) % h; g.ellipse(x, y, 30 + (i % 5) * 14, 10 + (i % 3) * 6, i, 0, 4); g.stroke(); } });
  scene.add(mesh(new THREE.CircleGeometry(4.2, 64), mat(0xffffff, { map: ice, r: 0.08, m: 0.2 }), [0, 0.012, 0], [-PI / 2, 0, 0]));
  scene.add(mesh(new THREE.TorusGeometry(4.25, 0.12, 10, 80), mat(0xf8fafc, { r: 0.6 }), [0, 0.06, 0], [PI / 2, 0, 0]));
  for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; const p = [Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6]; if (p[2] > 1.5) continue; scene.add(mesh(cyl(0.035, 0.035, 2.2, 6), mat(0x3f3f46), [p[0], 1.1, p[2]])); }
  for (let i = 0; i < 46; i++) { const a = (i / 46) * PI * 2; const p = [Math.cos(a) * 4.6, 2.1 - Math.abs(Math.sin(i * 0.68)) * 0.15, Math.sin(a) * 4.6]; if (p[2] > 1.5) continue; const l = mesh(sph(0.045, 8, 6), mat([0xfff1a8, 0xff6b6b, 0x86efac, 0x93c5fd][i % 4], { em: [0xffe066, 0xff3b3b, 0x4ade80, 0x60a5fa][i % 4], ei: 2.2 }), p); l.castShadow = false; scene.add(l); }
  for (const [x, z, s] of [[-6, -4, 1.3], [6.5, -3, 1.2], [-3, -8, 1.5], [3.5, -8.5, 1.4], [-8, 0, 1.2], [8, 1, 1.3]]) { const tr = tree(s, 0x2c6e49); tr.position.set(x, 0, z); scene.add(tr); tr.add(mesh(new THREE.IcosahedronGeometry(0.62, 1), mat(0xffffff, { flat: true }), [0, 2.25, 0], [0, 0, 0], [1, 0.45, 1])); }
  lights(scene, { sun: [-4, 9, 6], int: 1.7, hemi: 1.1, sky: 0xa5b4ff, ground: 0xb7c3dd, size: 7, warm: 0xd6e0ff });
  const pl = new THREE.PointLight(0xffd08a, 10, 9, 1.4); pl.position.set(0, 3.2, 0); scene.add(pl);
}
function pressRoom(scene) {
  scene.background = new THREE.Color(0x111827);
  scene.add(mesh(new THREE.PlaneGeometry(30, 30), mat(0x1f2937, { r: 0.5 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const wall = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.font = '900 38px Mont'; g.textAlign = 'center'; for (let r = 0; r < 7; r++) for (let c = -1; c < 4; c++) { const x = 170 + c * 341 + (r % 2) * 170, y = 60 + r * 72; g.fillStyle = (r + c) % 2 ? '#4c1d95' : '#b8860b'; g.fillText((r + c) % 2 ? 'REAL MADRID' : 'HALA MADRID', x, y); } });
  scene.add(mesh(new THREE.PlaneGeometry(7, 3.5), mat(0xffffff, { map: wall, r: 0.7 }), [0, 1.75, -1.8]));
  const tbl = group(scene, [0, 0, -0.1]);
  tbl.add(mesh(box(2.0, 0.06, 0.8), mat(0xf8fafc, { r: 0.4 }), [0, 0.76, 0]));
  tbl.add(mesh(box(2.0, 0.7, 0.03), mat(0x4c1d95, { r: 0.6 }), [0, 0.38, 0.39]));
  const ct = canvasTex(256, 340, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '900 30px Mont'; g.textAlign = 'center'; g.fillText('CONTRAT', w / 2, 46); g.fillStyle = '#9ca3af'; for (let y = 80; y < 280; y += 22) g.fillRect(24, y, w - 48 - (y % 3) * 20, 6); });
  const ctr = mesh(new THREE.PlaneGeometry(0.3, 0.4), mat(0xffffff, { map: ct, r: 0.8 }), [0.1, 0.792, 0.1], [-PI / 2, 0, 0.15]); scene.add(ctr);
  for (const x of [-0.7, 0.75]) { const mic = group(scene, [x, 0.79, 0.05]); mic.add(mesh(cyl(0.05, 0.06, 0.02, 12), mat(0x111111))); mic.add(mesh(cyl(0.008, 0.008, 0.22, 6), mat(0x9ca3af, { m: 0.7 }), [0, 0.11, -0.03], [-0.4, 0, 0])); mic.add(mesh(sph(0.03, 10, 8), mat(0x111111), [0, 0.21, -0.08])); }
  lights(scene, { sun: [2, 6, 6], int: 2.2, hemi: 1.0, sky: 0xffffff, ground: 0x374151, size: 5, target: [0, 1, -0.5] });
  return ctr;
}
function elysee(scene) {
  scene.background = skyTex('#2563eb', '#dbeafe');
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat(0xd6d3cc, { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d6d3cc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 600; i++) g.fillRect((i * 37) % w, (i * 91) % h, 3, 3); }, [20, 20]), r: 0.95 }), [0, 0, 0], [-PI / 2, 0, 0]));
  const fac = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#efe7d6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,100,70,.14)'; for (let y = 0; y < h; y += 22) g.fillRect(0, y, w, 2); for (let c = 0; c < 9; c++) { const x = 40 + c * 112; g.fillStyle = '#3b4a5e'; g.fillRect(x, 150, 60, 140); g.fillStyle = '#9ec0dd'; g.fillRect(x + 5, 155, 23, 130); g.fillRect(x + 32, 155, 23, 130); g.fillStyle = '#3b4a5e'; g.fillRect(x, 340, 60, 120); g.fillStyle = '#9ec0dd'; g.fillRect(x + 5, 345, 23, 110); g.fillRect(x + 32, 345, 23, 110); } g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, w, 40); g.fillRect(0, 300, w, 14); });
  scene.add(mesh(box(14, 6, 0.4), mat(0xffffff, { map: fac, r: 0.85 }), [0, 3, -5]));
  scene.add(mesh(box(14.4, 0.4, 0.8), mat(0xe4dccb), [0, 6.1, -4.9]));
  // portique à colonnes
  for (const x of [-1.5, -0.5, 0.5, 1.5]) scene.add(mesh(cyl(0.16, 0.18, 3.6, 16), mat(0xf5efe2, { r: 0.6 }), [x, 1.8, -3.9]));
  scene.add(mesh(box(4.0, 0.35, 0.9), mat(0xf0e9da), [0, 3.75, -3.95]));
  scene.add(mesh(new THREE.CylinderGeometry(0.01, 2.1, 0.8, 3, 1), mat(0xf0e9da), [0, 4.32, -3.95], [PI / 2, 0, 0], [1, 1, 0.5]));
  // drapeaux
  const tri = tricolorTex(); const flags = [];
  for (const x of [-1.9, 1.35]) { scene.add(mesh(cyl(0.03, 0.03, 3.4, 8), mat(0xd4d4d8, { m: 0.8 }), [x, 1.7, -3.0])); const f = mesh(new THREE.PlaneGeometry(0.85, 0.56, 12, 1), mat(0xffffff, { map: tri, side: THREE.DoubleSide, unique: true }), [x + 0.44, 3.1, -3.0]); scene.add(f); flags.push(f); }
  // tapis rouge
  scene.add(mesh(box(1.6, 0.02, 6), mat(0xb91c1c, { r: 0.9 }), [0, 0.01, -1]));
  lights(scene, { sun: [4, 9, 7], int: 2.3, hemi: 1.0, sky: 0xdbeafe, ground: 0xb8b0a0, size: 7 });
  return flags;
}
function lectern() {
  const g = new THREE.Group();
  g.add(mesh(box(0.7, 0.72, 0.4), mat(0x1e3a8a, { r: 0.4 }), [0, 0.36, 0]));
  g.add(mesh(box(0.78, 0.05, 0.5), mat(0x1e293b), [0, 0.74, -0.02], [0.2, 0, 0]));
  const em = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1e3a8a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#facc15'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h / 2, 90, 0, 7); c.stroke(); c.fillStyle = '#facc15'; c.font = '900 64px Mont'; c.textAlign = 'center'; c.fillText('RF', w / 2, h / 2 + 22); });
  g.add(mesh(new THREE.PlaneGeometry(0.36, 0.36), mat(0xffffff, { map: em }), [0, 0.38, 0.202]));
  for (const s of [1, -1]) { g.add(mesh(cyl(0.006, 0.006, 0.3, 6), mat(0x9ca3af, { m: 0.8 }), [0.1 * s, 0.89, 0.12], [0.5, 0, 0])); g.add(mesh(cap(0.02, 0.05, 8), mat(0x111111), [0.1 * s, 1.02, 0.2], [0.5, 0, 0])); }
  return g;
}
function sash(S) { // écharpe tricolore en bandoulière sur le bonhomme de neige
  const tri = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#002395'; g.fillRect(0, 0, w, h / 3); g.fillStyle = '#fff'; g.fillRect(0, h / 3, w, h / 3); g.fillStyle = '#ed2939'; g.fillRect(0, (2 * h) / 3, w, h / 3); }, [3, 1]);
  S.upper.add(mesh(new THREE.TorusGeometry(0.31, 0.05, 8, 40), mat(0xffffff, { map: tri, r: 0.7 }), [0, 0.24, 0], [0, 0, 0.75], [1, 1, 1.03]));
}

// ================= scènes =================
const SCENES = [];

// A — si ton bonhomme de neige commence à faire des abdos dans le jardin
SCENES.push({ from: 0, to: T(13), build() {
  const scene = new THREE.Scene(); garden(scene);
  const S = snowman({ headband: true, hat: false }); S.root.position.set(0, 0.04, 0); scene.add(S.root);
  scene.add(mesh(rbox(0.9, 0.04, 1.7, 0.02), mat(0xec4899, { r: 0.7 }), [0, 0.02, -0.25]));
  const cnt = document.createElement('canvas'); cnt.width = 256; cnt.height = 128; const ct = new THREE.CanvasTexture(cnt); ct.colorSpace = THREE.SRGBColorSpace;
  const badge = mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: ct, transparent: true }), [0.75, 1.75, 0]); scene.add(badge);
  let last = -1;
  const sn = snow(scene, 160, [7, 5, 5], [0, 0, 0]);
  return { scene, cam: newCam(40), update(t, dur) {
    const per = 0.85; const reps = t / per; const ph = reps % 1;
    const down = 0.5 - 0.5 * Math.cos(ph * 2 * PI); // 0 assis, 1 allongé
    S.upper.rotation.x = -1.25 * down;
    S.armL.rotation.set(-0.35, 0, 1.25); S.armR.rotation.set(-0.35, 0, -1.25);
    S.head.rotation.x = 0.35 * down;
    for (const b of S.brows) b.position.y = 0.13 - 0.02 * (1 - down);
    S.mouth.scale.set(1.3, 0.05 + 0.5 * (1 - down), 0.4);
    look(S, 0, 0);
    const n = 46 + Math.floor(reps);
    if (n !== last) { last = n; const g = cnt.getContext('2d'); g.clearRect(0, 0, 256, 128); g.fillStyle = '#111827'; g.beginPath(); g.roundRect(8, 8, 240, 112, 30); g.fill(); g.fillStyle = '#facc15'; g.font = '900 78px Mont'; g.textAlign = 'center'; g.fillText('x' + n, 128, 92); ct.needsUpdate = true; }
    const pop = clamp((reps % 1) / 0.2);
    badge.scale.setScalar(lerp(1.3, 1, backOut(pop)));
    sn(t);
    const k = t / dur;
    aim(this.cam, [lerp(3.4, 2.7, ease(k)), lerp(1.3, 1.15, k), lerp(3.2, 2.4, ease(k))], [0, 0.8, -0.25]);
    badge.lookAt(this.cam.position);
  } };
} });

// B — la plupart des gens vont immédiatement cacher le Père Noël dans le frigo
SCENES.push({ from: T(13), to: T(26), build() {
  const scene = new THREE.Scene(); xKitchen(scene);
  const F = bigFridge(); F.g.position.set(0.3, 0, -1.15); scene.add(F.g);
  const S = makeSanta(); S.root.scale.setScalar(0.9); scene.add(S.root);
  const P = person(HERO); scene.add(P.root);
  const t0 = T(18) - T(13), t1 = T(21) - T(13) + 0.1, tShut = T(25) - T(13) + 0.25;
  return { scene, cam: newCam(42), update(t, dur) {
    const push = smooth(t0, t1, t);
    const sz = lerp(0.35, -1.12, push);
    S.root.position.set(0.3, 0, sz); S.root.rotation.y = 0;
    idle(S, t, 2); walk(S, t * 9, 0.3 * (push > 0 && push < 1 ? 1 : 0));
    // le Père Noël panique : bras en l'air
    const panic = smooth(t0 - 0.3, t0, t);
    ik(S, 'L', local(S, 0.36, lerp(1.0, 1.95, panic) + Math.sin(t * 13) * 0.05 * panic, 0.15), [0.7, -0.2, -0.6], 'B');
    ik(S, 'R', local(S, -0.36, lerp(1.0, 1.95, panic) + Math.sin(t * 13 + 1) * 0.05 * panic, 0.15), [-0.7, -0.2, -0.6], 'B');
    faceSet(S, { brow: 0.02 * panic, mouthW: 0.7, mouthH: 0.6 + 1.4 * panic }); for (const e of S.eyes) e.scale.setScalar(1 + 0.3 * panic); look(S, 0, 0);
    // le héros pousse
    const back = smooth(t1, t1 + 0.4, t); const hz = sz + 0.52 + 1.0 * back;
    P.root.position.set(0.12, 0, hz); P.root.rotation.y = PI; idle(P, t);
    const tw = smooth(t0 - 0.4, t0, t) * (1 - smooth(t1, t1 + 0.35, t));
    walk(P, t * 9, 0.3 * ((push > 0.02 && push < 0.98) || (back > 0.02 && back < 0.98) ? 1 : 0));
    const dl = local(P, 0.24, 0.98, 0.12), dr = local(P, -0.24, 0.98, 0.12);
    S.root.updateMatrixWorld(true);
    const bl = S.root.localToWorld(V(0.2, 1.25, 0.17)), br = S.root.localToWorld(V(-0.2, 1.25, 0.17));
    ik(P, 'L', dl.lerp(br, tw), [0.5, -0.4, -1], 'B'); ik(P, 'R', dr.lerp(bl, tw), [-0.5, -0.4, -1], 'B');
    P.body.rotation.x = 0.12 * tw;
    faceSet(P, { brow: -0.006, browTilt: -0.15, mouthW: 0.6, mouthH: 0.5 }); look(P, 0, 0); blink(P, t, 2.7);
    // porte : ouverte, puis claquée
    const shut = easeIn(clamp((t - tShut + 0.18) / 0.18));
    F.door.rotation.y = lerp(-1.95, 0, shut);
    const bump = t > tShut ? Math.exp(-(t - tShut) * 6) : 0;
    F.g.position.x = 0.3 + Math.sin(t * 60) * 0.02 * bump; F.g.rotation.z = Math.sin(t * 47) * 0.012 * bump;
    const k = t / dur;
    aim(this.cam, [lerp(2.9, 2.6, k), lerp(1.7, 1.6, k), lerp(3.0, 2.6, ease(k))], [0.25, 1.2, -0.55]);
    if (t > tShut) shake(this.cam, t, 0.03 * bump);
  } };
} });

// C — c'est une erreur
SCENES.push({ from: T(26), to: T(29), build() {
  const scene = new THREE.Scene(); xKitchen(scene);
  const F = bigFridge(); F.g.position.set(0.3, 0, -1.15); scene.add(F.g); F.door.rotation.y = -0.75;
  const S = makeSanta(true); S.root.scale.setScalar(0.9); S.root.position.set(0.45, 0, -0.95); S.root.rotation.y = 0.35; scene.add(S.root);
  const P = person(HERO); P.root.position.set(1.55, 0, -0.55); P.root.rotation.y = -0.35; scene.add(P.root);
  return { scene, cam: newCam(40), update(t, dur) {
    S.root.position.x = 0.45 + Math.sin(t * 70) * 0.006; S.body.rotation.z = -0.22;
    idle(S, t); armsDown(S, 'C'); S.head.rotation.set(0, 0.25, 0.1);
    faceSet(S, { brow: 0.015, mouthW: 0.6, mouthH: 0.5 + Math.abs(Math.sin(t * 40)) * 0.4 }); look(S, 0.2, 0);
    F.g.rotation.z = Math.sin(t * 50) * 0.006;
    idle(P, t); armsDown(P, 'C'); P.head.rotation.set(0, 0.2, 0);
    faceSet(P, { brow: -0.004, browTilt: 0.1, mouthW: 0.7, mouthH: 0.3 }); look(P, 0.3, 0); blink(P, t, 5, 2);
    const k = t / dur;
    aim(this.cam, [lerp(1.35, 1.25, k), lerp(1.7, 1.65, k), lerp(2.6, 2.3, k)], [0.95, 1.5, -0.75]);
    shake(this.cam, t, 0.006);
  } };
} });

// D — à la place, mets des lunettes de ski à ta dinde
SCENES.push({ from: T(29), to: T(40), build() {
  const scene = new THREE.Scene(); livingRoom(scene);
  const tbl = group(scene, [0.2, 0, -0.1]);
  tbl.add(mesh(box(1.5, 0.05, 0.9), mat(0x7a4a2a, { r: 0.5 }), [0, 0.74, 0]));
  tbl.add(mesh(box(1.56, 0.02, 0.96), mat(0xb91c1c, { r: 0.85 }), [0, 0.775, 0]));
  for (const s of [1, -1]) for (const z of [1, -1]) tbl.add(mesh(cyl(0.03, 0.025, 0.74, 8), mat(0x5b3720), [0.65 * s, 0.37, 0.38 * z]));
  tbl.add(mesh(cyl(0.12, 0.16, 0.18, 20), mat(0xf8fafc, { r: 0.3 }), [0, 0.87, 0]));
  for (const x of [-0.55, 0.55]) { tbl.add(mesh(cyl(0.025, 0.025, 0.22, 10), mat(0xfefce8), [x, 0.9, -0.15])); const fl = mesh(sph(0.025, 8, 6), mat(0xffb020, { em: 0xffa000, ei: 2 }), [x, 1.03, -0.15], [0, 0, 0], [0.7, 1.4, 0.7]); fl.castShadow = false; tbl.add(fl); }
  const D = turkey(); D.g.position.set(0.2, 0.96, -0.1); scene.add(D.g);
  const G = skiGoggles(); scene.add(G);
  const P = person(HERO); P.root.position.set(-0.05, 0, 0.52); P.root.rotation.y = 2.83; scene.add(P.root);
  const tPut = T(36) - T(29) + 0.15, tOn = T(39) - T(29) + 0.05;
  return { scene, cam: newCam(40), update(t, dur) {
    D.g.updateMatrixWorld(true);
    const onFace = D.g.localToWorld(D.front.clone().add(V(0, 0.0, 0.03)));
    const P0 = local(P, 0, 1.2, 0.38);
    const u = ease(clamp((t - tPut) / (tOn - tPut)));
    G.position.copy(P0.clone().lerp(onFace, u));
    G.rotation.set(0, lerp(P.root.rotation.y - PI, 0, u), 0);
    G.scale.setScalar(lerp(0.9, 0.85, u));
    idle(P, t);
    const hold = 1 - smooth(tOn, tOn + 0.3, t);
    const e1 = G.localToWorld(V(0.19, 0, 0)), e2 = G.localToWorld(V(-0.19, 0, 0));
    const dl = local(P, 0.24, 0.98, 0.12), dr = local(P, -0.24, 0.98, 0.12);
    const lT = e2, rT = e1;
    ik(P, 'L', dl.lerp(lT, hold), [0.6, -0.5, -0.5], 'D'); ik(P, 'R', dr.lerp(rT, hold), [-0.6, -0.5, -0.5], 'D');
    P.body.rotation.x = 0.14 * u * hold;
    faceSet(P, { brow: 0.004, mouthW: 0.7, mouthH: 0.5 }); look(P, 0.2, -0.3); blink(P, t, 3.3);
    // la dinde prend vie
    const live = smooth(tOn, tOn + 0.2, t);
    D.body.position.y = 0.13 + Math.abs(Math.sin((t - tOn) * 9)) * 0.04 * live;
    D.legs.forEach((l, i) => { l.rotation.z = (i ? 0.5 : -0.5) + Math.sin(t * 12 + i * PI) * 0.35 * live; });
    if (u >= 1) G.position.y += D.body.position.y - 0.13;
    const k = t / dur;
    aim(this.cam, [lerp(2.3, 1.4, ease(k)), lerp(1.6, 1.3, k), lerp(2.6, 1.7, ease(k))], [lerp(0.0, 0.2, k), lerp(1.15, 1.05, k), -0.05]);
  } };
} });

// E — et fais un check au premier renne que tu croises
SCENES.push({ from: T(40), to: T(50), build() {
  const scene = new THREE.Scene(); snowyStreet(scene);
  const R = reindeer(); R.root.rotation.y = -PI / 2; scene.add(R.root);
  const P = person(HERO); P.root.position.set(-0.55, 0, 0.9); P.root.rotation.y = PI / 2; scene.add(P.root);
  const sn = snow(scene, 200, [8, 5, 6], [0, 0, 0.5]);
  const burst = puffs(14, mat(0xffe066, { em: 0xffd000, ei: 1.5 }), 71); scene.add(burst);
  const tC = T(43) - T(40) + 0.2;
  R.root.position.set(0.95, 0, 0.9); R.rear.rotation.x = -0.62; R.legs[1].rotation.x = -0.95; R.root.updateMatrixWorld(true);
  const hp = wp(R.hooves[1]); P.root.position.set(hp.x - 0.5, 0, 0.9); R.rear.rotation.x = 0; R.legs[1].rotation.x = 0;
  return { scene, cam: newCam(40), update(t, dur) {
    const arrive = smooth(0, 0.45, t);
    R.root.position.set(lerp(2.4, 0.95, arrive), 0, 0.9);
    const moving = arrive < 1;
    R.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 11 + (i % 2 ? PI : 0) + (i > 1 ? PI / 2 : 0)) * 0.4 : 0; });
    const rear = smooth(tC - 0.5, tC - 0.15, t) * (1 - smooth(tC + 0.9, tC + 1.25, t));
    R.rear.rotation.x = -0.62 * rear;
    R.legs[2].rotation.x = R.legs[3].rotation.x = moving ? R.legs[2].rotation.x : 0.62 * rear;
    R.legs[1].rotation.x = moving ? R.legs[1].rotation.x : -0.95 * rear; R.legs[0].rotation.x = moving ? R.legs[0].rotation.x : -0.6 * rear;
    R.neck.rotation.x = 0.35 * rear; R.tail.rotation.z = Math.sin(t * 7) * 0.5; look(R, 0.0, 0);
    const hit = Math.max(0, 1 - Math.abs(t - tC) / 0.25);
    for (const e of R.eyes) e.scale.setScalar(1 + 0.25 * hit);
    R.mouth.scale.set(1.4, 0.25 + 1.0 * smooth(tC, tC + 0.15, t), 0.4);
    // le héros tend la main vers le sabot
    idle(P, t);
    R.root.updateMatrixWorld(true);
    const hoof = wp(R.hooves[1]);
    const reach = smooth(tC - 0.15, tC, t) * (1 - smooth(tC + 0.75, tC + 0.9, t));
    ik(P, 'L', local(P, 0.24, 0.98, 0.12).lerp(hoof.clone().add(V(-0.06, 0.03, 0)), reach), [0.4, -0.6, -0.6], 'E');
    ik(P, 'R', local(P, -0.24, 0.98, 0.12), [-0.5, -0.4, -1], 'E');
    faceSet(P, { brow: 0.01 * hit, mouthW: 0.9, mouthH: 0.4 + 0.8 * hit }); look(P, 0.2, 0.1); blink(P, t, 3);
    burst.userData.items.forEach(({ x: p, r }) => { const a = clamp((t - tC) / 0.5); p.visible = a > 0 && a < 1; const ang = r[0] * PI * 2; p.position.copy(hoof).add(V(0, Math.cos(ang) * a * 0.45, Math.sin(ang) * a * 0.45)); p.scale.setScalar(0.03 * Math.sin(a * PI)); });
    sn(t);
    const k = t / dur;
    aim(this.cam, [lerp(-1.6, -1.3, k), lerp(1.65, 1.55, k), lerp(4.8, 4.2, ease(k))], [0.55, 1.2, 0.85]);
    if (hit > 0) shake(this.cam, t, 0.02 * hit);
  } };
} });

// F — s'il éternue des paillettes
SCENES.push({ from: T(50), to: T(54), build() {
  const scene = new THREE.Scene(); snowyStreet(scene);
  const R = reindeer(); R.root.position.set(0.95, 0, 0.9); R.root.rotation.y = -PI / 2; scene.add(R.root);
  const P = person(HERO); P.root.position.set(-0.35, 0, 0.9); P.root.rotation.y = PI / 2; scene.add(P.root);
  const N = 260; const GL = glitter(scene, N, 5); const d = new THREE.Object3D();
  const tS = T(53) - T(50) - 0.05;
  return { scene, cam: newCam(38), update(t, dur) {
    const pre = smooth(0.1, tS - 0.05, t), snap = smooth(tS - 0.05, tS + 0.05, t);
    R.neck.rotation.x = -0.45 * pre * (1 - snap) + 0.35 * snap * Math.exp(-(t - tS) * 3 * (t > tS)); R.head.rotation.x = -0.2 * pre * (1 - snap);
    for (const e of R.eyes) e.scale.y = pre > 0.5 && snap < 0.5 ? 0.25 : 1;
    R.mouth.scale.set(1.4, 0.25 + 1.4 * pre * (1 - snap) + 0.5 * snap, 0.4); R.nose.scale.setScalar(1 + 0.4 * pre * (1 - snap));
    R.legs.forEach((l) => { l.rotation.x = 0; }); R.tail.rotation.z = Math.sin(t * 6) * 0.4;
    R.root.updateMatrixWorld(true);
    const nose = wp(R.nose);
    for (let i = 0; i < N; i++) {
      const a = t - tS - rand(i) * 0.12; let x = 0, y = 0, z = 0, s = 0;
      if (a > 0) {
        const tgt = V(-0.32 + (rand(i + 7) - 0.5) * 0.35, 0.95 + rand(i + 11) * 0.95, 0.9 + (rand(i + 3) - 0.5) * 0.4);
        const u = easeOut(clamp(a / 0.35));
        const p = nose.clone().lerp(tgt, u); p.y += Math.sin(u * PI) * 0.15 * (rand(i + 5) - 0.3);
        if (rand(i + 21) > 0.55) { p.x -= u * 0.6; p.y -= clamp(a - 0.35) * 1.2; }
        x = p.x; y = Math.max(0.02, p.y); z = p.z; s = 1;
      }
      d.position.set(x, s ? y : -10, z); d.rotation.set(t * 5 + i, t * 3 + i * 2, 0); d.scale.setScalar(0.8 + rand(i + 13) * 0.9); d.updateMatrix(); GL.setMatrixAt(i, d.matrix);
    }
    GL.instanceMatrix.needsUpdate = true;
    idle(P, t); armsDown(P, 'F');
    const hit = smooth(tS + 0.15, tS + 0.3, t);
    faceSet(P, { brow: 0.02 * hit, mouthW: 0.6, mouthH: 0.5 + 1.2 * hit }); for (const e of P.eyes) e.scale.y = hit > 0.5 ? 0.15 : 1; look(P, 0.3, 0);
    P.head.rotation.set(0, 0, 0.08 * hit);
    const k = t / dur;
    aim(this.cam, [lerp(0.05, 0.0, k), lerp(1.55, 1.5, k), lerp(3.6, 3.2, ease(k))], [0.0, 1.35, 0.9]);
    if (t > tS && t < tS + 0.3) shake(this.cam, t, 0.03);
  } };
} });

// G — tu es désormais son coach de patinage
SCENES.push({ from: T(54), to: T(61), build() {
  const scene = new THREE.Scene(); rink(scene);
  const R = reindeer(); skates(R); tutu(R); scene.add(R.root);
  const P = person({ ...HERO, cap: 0xdc2626 }); P.root.position.set(-0.8, 0, 1.6); P.root.rotation.y = 1.9; scene.add(P.root);
  const whistle = mesh(cyl(0.02, 0.02, 0.06, 10), mat(0xd4d4d8, { m: 0.8, r: 0.2 }), [0, 0, 0], [0, 0, PI / 2]); scene.add(whistle);
  const clip = group(scene); clip.add(mesh(box(0.22, 0.3, 0.015), mat(0x9a6b3f))); clip.add(mesh(box(0.18, 0.24, 0.005), mat(0xffffff), [0, -0.01, 0.01])); clip.add(mesh(box(0.08, 0.03, 0.02), mat(0x9ca3af, { m: 0.7 }), [0, 0.14, 0.01]));
  const sn = snow(scene, 200, [9, 5, 8], [0, 0, 0]);
  const tSpin = T(60) - T(54) - 0.1;
  return { scene, cam: newCam(42), update(t, dur) {
    const ang = 0.4 + t * 1.25; const rad = 1.0;
    const spin = smooth(tSpin, tSpin + 0.3, t);
    const a2 = lerp(ang, 0.4 + tSpin * 1.25, spin);
    R.root.position.set(0.3 + Math.cos(a2) * rad, 0.02, Math.sin(a2) * rad - 0.6);
    R.root.rotation.y = -a2 + PI + (t - tSpin) * 14 * spin;
    R.root.rotation.z = 0;
    R.body.rotation.z = -0.15 * (1 - spin);
    const g = Math.sin(t * 5);
    R.legs[0].rotation.x = 0.25 * g; R.legs[1].rotation.x = -0.25 * g; R.legs[2].rotation.x = -0.35 * g; R.legs[3].rotation.x = 0.35 * g;
    R.neck.rotation.x = -0.15; look(R, 0, 0); R.mouth.scale.set(1.4, 0.6, 0.4); R.tail.rotation.z = Math.sin(t * 8) * 0.5;
    idle(P, t); P.root.updateMatrixWorld(true);
    const wpos = P.head.localToWorld(V(0, -0.075, 0.16)); whistle.position.copy(wpos); whistle.quaternion.copy(P.root.quaternion);
    ik(P, 'R', wpos.clone().add(V(0, -0.06, 0)), [-0.8, -0.6, 0], 'G');
    const cp = local(P, 0.22, 1.1, 0.3); clip.position.copy(cp); clip.quaternion.copy(P.root.quaternion); clip.rotateX(-0.9);
    ik(P, 'L', cp.clone().add(V(0, -0.02, 0)), [0.8, -0.4, 0], 'G');
    P.head.rotation.set(0, 0, 0); faceSet(P, { brow: -0.008, browTilt: -0.2, mouthW: 0.5, mouthH: 0.6 }); look(P, 0.4, 0);
    sn(t);
    const k = t / dur;
    aim(this.cam, [lerp(0.3, 0.15, k), lerp(2.1, 1.95, k), lerp(6.6, 6.0, ease(k))], [-0.1, 0.95, 0.4]);
  } };
} });

// H — fais-le signer au Real Madrid à la place de Mbappé
SCENES.push({ from: T(61), to: T(71), build() {
  const scene = new THREE.Scene(); pressRoom(scene);
  const R = reindeer(); jersey(R, '9'); R.root.position.set(0.0, 0, -0.95); R.root.scale.setScalar(0.95); scene.add(R.root);
  const pen = group(scene); pen.add(mesh(cyl(0.008, 0.008, 0.16, 8), mat(0x111111, { m: 0.5 }), [0, 0, 0], [PI / 2, 0, 0]));
  const O = makeReal(); O.root.position.set(-0.72, 0, -0.8); O.root.rotation.y = 0.35; scene.add(O.root);
  const Mb = makeMbappeReal(); scene.add(Mb.root); const box_ = cardboard(); scene.add(box_);
  const flashes = []; for (let i = 0; i < 5; i++) { const f = new THREE.PointLight(0xffffff, 0, 6, 1.5); f.position.set(-2 + i, 1.6, 2.5); scene.add(f); flashes.push(f); }
  const tSign = T(62) - T(61), tReal = T(64) - T(61), tMb = T(66) - T(61);
  return { scene, cam: newCam(42), update(t, dur) {
    // le renne signe, stylo dans la bouche
    R.neck.rotation.x = 0.55 + Math.sin(t * 14) * 0.08 * smooth(tSign, tSign + 0.1, t) * (1 - smooth(tReal, tReal + 0.2, t)) - 0.4 * smooth(tReal, tReal + 0.25, t);
    R.head.rotation.set(0, Math.sin(t * 9) * 0.15 * (1 - smooth(tReal, tReal + 0.2, t)), 0);
    R.root.updateMatrixWorld(true);
    pen.position.copy(R.head.localToWorld(V(0, -0.13, 0.33))); pen.quaternion.copy(R.head.getWorldQuaternion(new THREE.Quaternion())); pen.rotateX(0.9);
    look(R, 0, -0.2 * (1 - smooth(tReal, tReal + 0.2, t))); R.mouth.scale.set(1.0, 0.3, 0.4); R.tail.rotation.z = Math.sin(t * 8) * 0.5;
    // le dirigeant applaudit
    idle(O, t); const cl = Math.abs(Math.sin(t * 9)) * smooth(tReal - 0.2, tReal, t);
    ik(O, 'L', local(O, 0.04 + 0.07 * cl, 1.25, 0.32), [0.7, -0.5, -0.3], 'H'); ik(O, 'R', local(O, -0.04 - 0.07 * cl, 1.25, 0.32), [-0.7, -0.5, -0.3], 'H');
    faceSet(O, { brow: 0.006, mouthW: 1.1, mouthH: 0.9 }); look(O, 0.4, 0);
    flashes.forEach((f, i) => { const ph = (t * 3 + rand(i) * 7) % 1; f.intensity = t > tReal && ph < 0.06 ? 30 : 0; });
    // Mbappé s'en va avec son carton
    const leave = smooth(tMb - 0.2, dur, t);
    Mb.root.position.set(lerp(1.35, 2.3, leave), 0, 0.55); Mb.root.rotation.y = lerp(-0.3, PI / 2, smooth(tMb - 0.2, tMb + 0.3, t));
    idle(Mb, t); walk(Mb, t * 7, 0.3 * (leave > 0.01 ? 1 : 0));
    const bx = local(Mb, 0, 1.08, 0.3); box_.position.copy(bx); box_.quaternion.copy(Mb.root.quaternion);
    ik(Mb, 'L', local(Mb, 0.2, 1.02, 0.3), [0.7, -0.5, -0.3], 'H'); ik(Mb, 'R', local(Mb, -0.2, 1.02, 0.3), [-0.7, -0.5, -0.3], 'H');
    faceSet(Mb, { brow: 0.012, browTilt: 0.25, mouthW: 0.6, mouthH: 0.3 }); look(Mb, 0, -0.3); Mb.head.rotation.set(0.15, -0.75 * smooth(tMb, tMb + 0.4, t), 0);
    const k = t / dur; const pan = smooth(tMb - 0.4, tMb + 0.3, t);
    aim(this.cam, [lerp(-0.1, 1.2, pan), 1.55, lerp(3.7, 4.0, pan)], [lerp(-0.3, 1.75, pan), 1.25, lerp(-0.6, 0.45, pan)]);
  } };
} });

// I — et normalement, ton bonhomme de neige devient président de la République
SCENES.push({ from: T(71), to: END, build() {
  const scene = new THREE.Scene(); const flags = elysee(scene);
  const L = lectern(); L.position.set(0, 0, -1.6); scene.add(L);
  const S = snowman({ band: 0x1e3a8a }); S.root.position.set(0, 0, -2.05); S.root.scale.setScalar(1.05); sash(S); scene.add(S.root);
  const M = makeMacron(); M.root.position.set(-0.78, 0, -1.55); M.root.rotation.y = 0.5; scene.add(M.root);
  const R = reindeer(); R.root.position.set(1.25, 0, -2.3); R.root.rotation.y = -0.4; R.root.scale.setScalar(0.85); scene.add(R.root);
  const P = person(HERO); P.root.position.set(0.78, 0, -1.3); P.root.rotation.y = -0.4; scene.add(P.root);
  const conf = confetti(scene, 260, [5, 3], -1.2, T(78) - T(71) - 1.3);
  const sn = snow(scene, 200, [8, 6, 6], [0, 0, -1]);
  const tPres = T(78) - T(71);
  return { scene, cam: newCam(42), update(t, dur) {
    const speak = smooth(0.2, 0.4, t);
    S.mouth.scale.set(1.3, 0.05 + 0.6 * talk(t, 1) * speak, 0.4); S.head.rotation.set(0, Math.sin(t * 1.5) * 0.15, 0);
    S.armL.rotation.set(0, 0, -0.35 + Math.sin(t * 3) * 0.2); S.armR.rotation.set(0, 0, 0.35);
    const win = smooth(tPres, tPres + 0.3, t);
    S.armL.rotation.z = lerp(S.armL.rotation.z, 1.0, win); S.armR.rotation.z = lerp(0.35, -1.0, win);
    look(S, 0, 0);
    idle(M, t); const cl = Math.abs(Math.sin(t * 9));
    ik(M, 'L', local(M, 0.04 + 0.07 * cl, 1.25, 0.32), [0.7, -0.5, -0.3], 'I'); ik(M, 'R', local(M, -0.04 - 0.07 * cl, 1.25, 0.32), [-0.7, -0.5, -0.3], 'I');
    faceSet(M, { brow: 0.008, mouthW: 1.1, mouthH: 0.8 }); look(M, 0.5, 0);
    idle(P, t, 1); const up = smooth(tPres, tPres + 0.25, t);
    ik(P, 'L', local(P, 0.24, 0.98, 0.12).lerp(local(P, 0.32, 1.9 + Math.sin(t * 10) * 0.04, 0.1), up), [0.8, 0.2, -0.3], 'I');
    ik(P, 'R', local(P, -0.24, 0.98, 0.12).lerp(local(P, -0.32, 1.9 + Math.sin(t * 10 + 1) * 0.04, 0.1), up), [-0.8, 0.2, -0.3], 'I');
    faceSet(P, { brow: 0.01 * up, mouthW: 1, mouthH: 0.5 + 1.0 * up }); look(P, -0.3, 0);
    P.root.position.y = Math.abs(Math.sin(t * 7)) * 0.1 * up;
    R.root.position.y = Math.abs(Math.sin(t * 7 + 1)) * 0.12 * up; R.tail.rotation.z = Math.sin(t * 9) * 0.6; R.neck.rotation.x = -0.2; look(R, -0.4, 0);
    flags.forEach((f, i) => { const p = f.geometry.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j) + 0.43; p.setZ(j, Math.sin(x * 5 - t * 6 + i) * 0.06 * x); } p.needsUpdate = true; });
    conf(t); sn(t);
    const k = t / dur;
    aim(this.cam, [lerp(0.3, 0.1, k), lerp(1.9, 1.7, k), lerp(4.4, 3.1, ease(k))], [0, 1.3, -1.7]);
  } };
} });

// ================= orchestration =================
const built = SCENES.map((s) => ({ ...s, ...s.build() }));
const capEl = document.getElementById('cap');
const HL = new Set(['bonhomme', 'neige', 'abdos', 'jardin', 'père', 'noël', 'frigo', 'erreur', 'lunettes', 'ski', 'dinde', 'check', 'un check', 'renne', 'éternue', 'paillettes', 'coach', 'patinage', 'real', 'madrid', 'mbappé', 'président', 'république']);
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
