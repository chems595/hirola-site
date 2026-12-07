// Briques de base : matériaux, animation déterministe, personnages et accessoires low-poly.
import * as THREE from 'three';

export const PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = (x) => Math.pow(clamp(x), 3);
export const backOut = (x) => { const c = 1.9; x = clamp(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const smooth = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };

// interpolation par images clés : keys = [[t, v], ...] (v nombre ou tableau)
export function kf(t, keys, fn = ease) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const u = fn((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((v, j) => v + (v1[j] - v) * u) : v0 + (v1 - v0) * u;
    }
  }
  return keys[keys.length - 1][1];
}

// bruit pseudo-aléatoire déterministe
export function rand(seed) { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export function noise1(t, seed = 0) {
  return Math.sin(t * 1.7 + seed) * 0.5 + Math.sin(t * 3.1 + seed * 2.3) * 0.3 + Math.sin(t * 5.3 + seed * 4.1) * 0.2;
}

const matCache = new Map();
export function mat(color, o = {}) {
  const key = JSON.stringify([color, o]);
  if (!o.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.r ?? 0.72, metalness: o.m ?? 0, flatShading: o.flat ?? false,
    emissive: o.em ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: o.op !== undefined, opacity: o.op ?? 1,
    map: o.map ?? null, side: o.side ?? THREE.FrontSide,
  });
  if (!o.unique) matCache.set(key, m);
  return m;
}

export function mesh(geo, m, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
  const x = new THREE.Mesh(geo, m);
  x.position.set(...pos); x.rotation.set(...rot);
  if (Array.isArray(scl)) x.scale.set(...scl); else x.scale.setScalar(scl);
  x.castShadow = true; x.receiveShadow = true;
  return x;
}
export function group(parent, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot);
  if (parent) parent.add(g);
  return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const sph = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
export const cyl = (rt, rb, h, s = 20) => new THREE.CylinderGeometry(rt, rb, h, s);
export const cap = (r, l, s = 12) => new THREE.CapsuleGeometry(r, l, 6, s);

// boîte aux arêtes arrondies (extrusion biseautée)
export function rbox(w, h, d, r = 0.04) {
  const s = new THREE.Shape(); const x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r;
  s.moveTo(x, y - r); s.lineTo(x + W, y - r); s.quadraticCurveTo(x + W + r, y - r, x + W + r, y);
  s.lineTo(x + W + r, y + H); s.quadraticCurveTo(x + W + r, y + H + r, x + W, y + H + r);
  s.lineTo(x, y + H + r); s.quadraticCurveTo(x - r, y + H + r, x - r, y + H); s.lineTo(x - r, y);
  s.quadraticCurveTo(x - r, y - r, x, y - r);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.999, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
}

// ---------- textures canvas ----------
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export function skyTex(top, bottom, mid) {
  return canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top); if (mid) gr.addColorStop(0.55, mid); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
export function labelTex(text, { w = 512, h = 128, bg = '#1d4ed8', fg = '#fff', size = 70, weight = 900, border } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
    g.fillStyle = fg; g.font = `${weight} ${size}px Mont, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

// ---------- éclairage standard ----------
export function lights(scene, { sun = [6, 10, 5], int = 2.4, hemi = 1.1, sky = 0xcfe8ff, ground = 0x9a8466, size = 6, target = [0, 0, 0], warm = 0xfff1dc } = {}) {
  const h = new THREE.HemisphereLight(sky, ground, hemi); scene.add(h);
  const d = new THREE.DirectionalLight(warm, int);
  d.position.set(...sun); d.target.position.set(...target); scene.add(d.target);
  d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  const c = d.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 0.5; c.far = 60;
  d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02; d.shadow.radius = 4;
  scene.add(d);
  const fill = new THREE.DirectionalLight(0xdbe8ff, 0.5); fill.position.set(-sun[0], sun[1] * 0.6, -sun[2] + 8); scene.add(fill);
  return d;
}

// ---------- personnage ----------
export function person(o = {}) {
  const skinC = o.skin ?? 0xf0c39b;
  const skin = mat(skinC), shirt = mat(o.shirt ?? 0x3b82f6), pants = mat(o.pants ?? 0x1e3a8a), shoe = mat(o.shoes ?? 0x2a2a2a, { r: 0.5 });
  const root = new THREE.Group();
  const body = group(root); // tout ce qui bouge avec la respiration / le saut
  const P = { root, body };
  // jambes
  for (const s of [1, -1]) {
    const hip = group(body, [0.105 * s, 0.93, 0]);
    hip.add(mesh(cap(0.078, 0.7), pants, [0, -0.43, 0]));
    hip.add(mesh(cap(0.068, 0.17), shoe, [0, -0.88, 0.06], [PI / 2, 0, 0], [1.15, 1, 0.8]));
    P[s > 0 ? 'hipL' : 'hipR'] = hip;
  }
  if (o.skirt) body.add(mesh(cyl(0.21, 0.33, 0.55, 24), mat(o.skirt), [0, 0.8, 0]));
  // torse
  const torso = mesh(cap(0.195, 0.42, 16), shirt, [0, 1.27, 0], [0, 0, 0], [1.12, 1, 0.74]);
  body.add(torso); P.torso = torso;
  body.add(mesh(cyl(0.2, 0.21, 0.1, 24), pants, [0, 0.99, 0], [0, 0, 0], [1.08, 1, 0.74])); // ceinture/hanches
  body.add(mesh(cyl(0.055, 0.06, 0.14), skin, [0, 1.58, 0]));
  if (o.collar) body.add(mesh(new THREE.TorusGeometry(0.075, 0.025, 8, 20), mat(o.collar), [0, 1.53, 0], [PI / 2, 0, 0]));
  if (o.pearls) for (let i = 0; i < 12; i++) { const a = -PI * 0.05 + (i / 11) * PI * 1.1; body.add(mesh(sph(0.016, 8, 6), mat(0xfaf7ee, { r: 0.2 }), [Math.cos(a) * 0.11, 1.5 - Math.sin(a) * 0.06, Math.sin(a) * 0.1 + 0.03])); }
  // bras
  for (const s of [1, -1]) {
    const sh = group(body, [0.255 * s, 1.47, 0]); sh.rotation.order = 'YXZ'; sh.rotation.z = 0.07 * s;
    sh.add(mesh(cap(0.06, 0.24), o.sleeves === 'short' ? shirt : shirt, [0, -0.15, 0]));
    const el = group(sh, [0, -0.31, 0]); el.rotation.order = 'YXZ';
    el.add(mesh(cap(0.052, 0.21), o.sleeves === 'short' ? skin : shirt, [0, -0.13, 0]));
    const hand = group(el, [0, -0.29, 0]);
    hand.add(mesh(sph(0.062, 16, 12), skin, [0, -0.02, 0], [0, 0, 0], [0.95, 1.15, 0.75]));
    const k = s > 0 ? 'L' : 'R';
    P['sh' + k] = sh; P['el' + k] = el; P['hand' + k] = hand;
  }
  // tête
  const head = group(body, [0, 1.73, 0]); P.head = head;
  head.add(mesh(sph(0.14, 32, 24), skin, [0, 0, 0], [0, 0, 0], [1, 1.14, 1.04]));
  for (const s of [1, -1]) head.add(mesh(sph(0.034, 12, 10), skin, [0.138 * s, -0.005, -0.01], [0, 0, 0], [0.6, 1, 1]));
  head.add(mesh(sph(0.026, 12, 10), mat(skinC - 0x0a1010), [0, -0.025, 0.145], [0, 0, 0], [0.9, 1.1, 1]));
  const eyeW = mat(0xffffff, { r: 0.3 }), eyeB = mat(0x1a1410, { r: 0.2 });
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = group(head, [0.05 * s, 0.03, 0.118]);
    e.add(mesh(sph(0.03, 16, 12), eyeW, [0, 0, 0], [0, 0, 0], [1, 1.15, 0.6]));
    const pu = mesh(sph(0.016, 12, 10), eyeB, [0, 0, 0.016]); e.add(pu); e.userData.pupil = pu;
    P.eyes.push(e);
    const brow = mesh(box(0.06, 0.013, 0.015), mat(o.browC ?? o.hairC ?? 0x2b1d14), [0.052 * s, 0.085, 0.13], [0, 0, -0.08 * s]);
    head.add(brow); P[s > 0 ? 'browL' : 'browR'] = brow;
  }
  const mouth = mesh(sph(0.03, 16, 10), mat(0x5b1f22, { r: 0.5 }), [0, -0.075, 0.128], [0, 0, 0], [1.25, 0.3, 0.5]);
  head.add(mouth); P.mouth = mouth;
  // cheveux
  const hairM = mat(o.hairC ?? 0x2b1d14, { r: 0.85 });
  if (o.hair === 'short' || o.hair === 'bun' || o.hair === 'curly') {
    const top = mesh(new THREE.SphereGeometry(0.152, 32, 16, 0, PI * 2, 0, PI * 0.52), hairM, [0, 0.025, -0.012], [-0.32, 0, 0], [1.02, 1.12, 1.06]);
    head.add(top);
  }
  if (o.hair === 'bun') head.add(mesh(sph(0.075, 16, 12), hairM, [0, 0.15, -0.1]));
  if (o.hair === 'curly') for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; head.add(mesh(sph(0.05, 10, 8), hairM, [Math.cos(a) * 0.13, 0.1 + Math.sin(i) * 0.02, Math.sin(a) * 0.12 - 0.03])); }
  if (o.cap) {
    const c = mat(o.cap);
    head.add(mesh(new THREE.SphereGeometry(0.155, 28, 12, 0, PI * 2, 0, PI * 0.5), c, [0, 0.035, 0], [-0.1, 0, 0], [1.02, 1.05, 1.06]));
    head.add(mesh(cyl(0.12, 0.12, 0.015, 24), c, [0, 0.05, 0.14], [0.15, 0, 0], [1, 1, 0.9]));
  }
  if (o.glasses) {
    const gm = mat(o.glasses, { r: 0.3, m: 0.4 });
    for (const s of [1, -1]) head.add(mesh(new THREE.TorusGeometry(0.036, 0.007, 8, 20), gm, [0.052 * s, 0.03, 0.15]));
    head.add(mesh(box(0.035, 0.007, 0.007), gm, [0, 0.035, 0.155]));
  }
  if (o.headband) {
    head.add(mesh(cyl(0.148, 0.148, 0.04, 28, true), mat(o.headband), [0, 0.08, 0], [-0.12, 0, 0], [1.02, 1, 1.06]));
  }
  return P;
}

// pose rapide : angles en radians
export function pose(P, p = {}) {
  const set = (o, r) => { if (o && r) { o.rotation.x = r[0] ?? 0; o.rotation.y = r[1] ?? 0; o.rotation.z = r[2] ?? 0; } };
  set(P.shL, p.shL); set(P.shR, p.shR); set(P.elL, p.elL); set(P.elR, p.elR);
  set(P.hipL, p.hipL); set(P.hipR, p.hipR); set(P.head, p.head);
}
export function idle(P, t, seed = 0, amp = 1) {
  const b = Math.sin(t * 2.2 + seed);
  P.torso.scale.y = 1 + b * 0.012 * amp;
  P.head.position.y = 1.73 + b * 0.004 * amp;
}
export function blink(P, t, period = 3.1, seed = 0) {
  const ph = ((t + seed) % period) / period;
  const s = ph > 0.94 ? 0.12 : 1;
  for (const e of P.eyes) e.scale.y = s;
}
export function look(P, x, y) { for (const e of P.eyes) { e.userData.pupil.position.x = x * 0.012; e.userData.pupil.position.y = y * 0.012; } }
export function walk(P, phase, amp = 0.45) {
  const s = Math.sin(phase);
  P.hipL.rotation.x = s * amp; P.hipR.rotation.x = -s * amp;
  P.body.position.y = Math.abs(Math.cos(phase)) * 0.03;
}

// ---------- pigeon (géant) ----------
export function pigeon(scale = 1) {
  const root = new THREE.Group(); const P = { root };
  const body = group(root); P.body = body;
  const grey = mat(0x9aa3b5), dark = mat(0x5d6577), light = mat(0xb7bfcd), irid = mat(0x4f8a73, { r: 0.35, m: 0.3 }), purple = mat(0x7a5a8c, { r: 0.35, m: 0.3 });
  body.add(mesh(sph(0.42, 32, 24), grey, [0, 1.0, 0], [0.25, 0, 0], [0.95, 1, 1.25]));
  body.add(mesh(sph(0.36, 28, 20), light, [0, 1.05, 0.18], [0.2, 0, 0], [0.9, 1, 0.9]));
  body.add(mesh(sph(0.2, 24, 16), irid, [0, 1.38, 0.2], [0, 0, 0], [1, 1.1, 1]));
  body.add(mesh(sph(0.17, 24, 16), purple, [0, 1.3, 0.28], [0, 0, 0], [1.05, 0.9, 0.8]));
  // queue
  body.add(mesh(box(0.34, 0.05, 0.55), dark, [0, 0.82, -0.55], [-0.5, 0, 0]));
  body.add(mesh(box(0.34, 0.02, 0.1), mat(0x2b2f38), [0, 0.68, -0.78], [-0.5, 0, 0]));
  // ailes (pivot à l'épaule)
  for (const s of [1, -1]) {
    const w = group(body, [0.36 * s, 1.18, 0.05]); w.rotation.order = 'YXZ';
    w.add(mesh(sph(0.3, 20, 14), grey, [0.02 * s, -0.12, -0.12], [0.3, 0, 0], [0.32, 0.75, 1.35]));
    w.add(mesh(box(0.05, 0.04, 0.38), mat(0x2b2f38), [0.07 * s, -0.12, -0.14], [0.3, 0, 0]));
    w.add(mesh(box(0.05, 0.04, 0.32), mat(0x2b2f38), [0.07 * s, -0.24, -0.2], [0.3, 0, 0]));
    const tip = group(w, [0.02 * s, 0.0, -0.5]); w.userData.tip = tip;
    P[s > 0 ? 'wingL' : 'wingR'] = w;
  }
  // cou + tête
  const neck = group(body, [0, 1.45, 0.25]); P.neck = neck;
  const head = group(neck, [0, 0.18, 0.05]); P.head = head;
  head.add(mesh(sph(0.17, 28, 20), grey, [0, 0, 0], [0, 0, 0], [0.95, 1, 1.1]));
  head.add(mesh(new THREE.ConeGeometry(0.045, 0.16, 12), mat(0x3a3a40, { r: 0.4 }), [0, -0.03, 0.22], [PI / 2, 0, 0]));
  head.add(mesh(sph(0.04, 12, 10), mat(0xe8e6e0), [0, 0.0, 0.16], [0, 0, 0], [1, 0.7, 1]));
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = group(head, [0.095 * s, 0.045, 0.09]);
    e.add(mesh(sph(0.045, 16, 12), mat(0xf08a24, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [0.7, 1, 1]));
    const pu = mesh(sph(0.024, 12, 10), mat(0x0b0b0b, { r: 0.1 }), [0.018 * s, 0, 0.012]); e.add(pu); e.userData.pupil = pu;
    e.add(mesh(sph(0.009, 8, 6), mat(0xffffff, { em: 0xffffff, ei: 0.6 }), [0.04 * s, 0.014, 0.022]));
    P.eyes.push(e);
  }
  // pattes
  for (const s of [1, -1]) {
    const leg = group(body, [0.13 * s, 0.62, 0.05]);
    leg.add(mesh(cyl(0.03, 0.03, 0.62, 10), mat(0xd9606b), [0, -0.31, 0]));
    for (const a of [-0.5, 0, 0.5]) leg.add(mesh(cap(0.02, 0.14, 6), mat(0xd9606b), [Math.sin(a) * 0.08, -0.62, Math.cos(a) * 0.08], [PI / 2, a, 0]));
    leg.add(mesh(sph(0.075, 14, 10), grey, [0, 0.0, 0], [0, 0, 0], [1, 1.3, 1]));
    P[s > 0 ? 'legL' : 'legR'] = leg;
  }
  root.scale.setScalar(scale);
  return P;
}

// ---------- accessoires ----------
export function scooter(color = 0x22c55e) {
  const g = new THREE.Group();
  const dark = mat(0x222428, { r: 0.5 }), col = mat(color, { r: 0.35, m: 0.2 }), wh = mat(0x111111, { r: 0.6 }), hub = mat(0xd4d4d8, { m: 0.6, r: 0.3 });
  g.add(mesh(rbox(0.13, 0.035, 0.58, 0.015), dark, [0, 0.08, 0]));
  for (const z of [-0.3, 0.3]) { g.add(mesh(cyl(0.065, 0.065, 0.035, 20), wh, [0, 0.065, z], [0, 0, PI / 2])); g.add(mesh(cyl(0.03, 0.03, 0.04, 12), hub, [0, 0.065, z], [0, 0, PI / 2])); }
  const stem = mesh(cyl(0.02, 0.02, 0.82, 12), col, [0, 0.47, 0.33], [-0.12, 0, 0]); g.add(stem);
  g.add(mesh(cyl(0.018, 0.018, 0.42, 12), col, [0, 0.87, 0.38], [0, 0, PI / 2]));
  for (const s of [1, -1]) g.add(mesh(cyl(0.024, 0.024, 0.09, 12), dark, [0.2 * s, 0.87, 0.38], [0, 0, PI / 2]));
  return g;
}

export function microwave() {
  const g = new THREE.Group(); const P = { g };
  const shell = mat(0xe9eaee, { r: 0.4, m: 0.1 });
  const W = 0.56, H = 0.34, D = 0.42;
  // coque creuse
  g.add(mesh(box(W, 0.02, D), shell, [0, 0.01, 0]));
  g.add(mesh(box(W, 0.02, D), shell, [0, H - 0.01, 0]));
  g.add(mesh(box(0.02, H, D), shell, [-W / 2 + 0.01, H / 2, 0]));
  g.add(mesh(box(0.02, H, D), shell, [W / 2 - 0.01, H / 2, 0]));
  g.add(mesh(box(W, H, 0.02), shell, [0, H / 2, -D / 2 + 0.01]));
  g.add(mesh(box(0.13, H - 0.04, 0.02), shell, [W / 2 - 0.075, H / 2, D / 2 - 0.01]));
  const inner = mesh(box(0.36, H - 0.05, D - 0.06), mat(0x2a2a2a, { unique: true, em: 0xffc85a, ei: 0, side: THREE.BackSide }), [-0.08, H / 2, 0]);
  g.add(inner); P.inner = inner;
  g.add(mesh(cyl(0.13, 0.13, 0.01, 24), mat(0xcfe7ef, { r: 0.1, op: 0.7 }), [-0.08, 0.03, 0]));
  // panneau de commande
  g.add(mesh(box(0.09, 0.05, 0.005), mat(0x0c1a12, { em: 0x2bff88, ei: 0.0, unique: true }), [W / 2 - 0.075, H - 0.06, D / 2 + 0.002]));
  P.display = g.children[g.children.length - 1];
  for (let i = 0; i < 6; i++) g.add(mesh(cyl(0.012, 0.012, 0.01, 12), mat(0x9ca3af), [W / 2 - 0.1 + (i % 2) * 0.05, H - 0.13 - Math.floor(i / 2) * 0.05, D / 2 + 0.004], [PI / 2, 0, 0]));
  // porte (charnière à gauche)
  const door = group(g, [-W / 2 + 0.01, H / 2, D / 2 + 0.005]); P.door = door;
  door.add(mesh(box(0.42, H - 0.02, 0.025), shell, [0.21, 0, 0]));
  door.add(mesh(box(0.3, H - 0.1, 0.008), mat(0x1b2530, { r: 0.15, m: 0.3 }), [0.19, 0, 0.014]));
  door.add(mesh(box(0.02, 0.18, 0.03), mat(0x9ca3af, { m: 0.5, r: 0.3 }), [0.39, 0, 0.03]));
  return P;
}

export function ironingBoard() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.65, -0.19); s.lineTo(0.35, -0.19); s.quadraticCurveTo(0.65, -0.17, 0.75, 0); s.quadraticCurveTo(0.65, 0.17, 0.35, 0.19); s.lineTo(-0.65, 0.19); s.lineTo(-0.65, -0.19);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  const cover = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#7dd3c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; for (let x = 0; x < w; x += 22) for (let y = 0; y < h; y += 22) { c.beginPath(); c.arc(x + ((y / 22) % 2) * 11, y, 4, 0, 7); c.fill(); } }, [3, 1]);
  const top = mesh(geo, mat(0xffffff, { map: cover }), [0, 0.9, 0], [-PI / 2, 0, 0]);
  g.add(top);
  const leg = mat(0xb6bcc6, { m: 0.6, r: 0.35 });
  g.add(mesh(box(0.03, 1.1, 0.03), leg, [-0.1, 0.45, 0], [0, 0, 0.62]));
  g.add(mesh(box(0.03, 1.1, 0.03), leg, [-0.1, 0.45, 0], [0, 0, -0.62]));
  g.add(mesh(box(0.03, 0.03, 0.36), leg, [-0.42, 0.01, 0]));
  g.add(mesh(box(0.03, 0.03, 0.36), leg, [0.22, 0.01, 0]));
  return g;
}
export function iron() {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(-0.12, -0.07); s.lineTo(0.06, -0.07); s.quadraticCurveTo(0.15, -0.04, 0.16, 0); s.quadraticCurveTo(0.15, 0.04, 0.06, 0.07); s.lineTo(-0.12, 0.07); s.lineTo(-0.12, -0.07);
  const base = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
  g.add(mesh(base, mat(0x0ea5b7, { r: 0.35 }), [0, 0.015, 0], [-PI / 2, 0, 0]));
  g.add(mesh(base, mat(0xd8dde3, { m: 0.8, r: 0.2 }), [0, 0.0, 0], [-PI / 2, 0, 0], [1.03, 1.03, 0.25]));
  g.add(mesh(cap(0.02, 0.15, 8), mat(0x0f172a), [-0.02, 0.14, 0], [0, 0, PI / 2]));
  g.add(mesh(box(0.025, 0.08, 0.03), mat(0x0f172a), [-0.1, 0.1, 0]));
  g.add(mesh(box(0.025, 0.06, 0.03), mat(0x0f172a), [0.06, 0.1, 0]));
  return g;
}
export function baguette(len = 0.62) {
  const g = new THREE.Group();
  g.add(mesh(cap(0.048, len, 14), mat(0xd99a4e, { r: 0.85 }), [0, 0, 0], [0, 0, PI / 2], [1, 1, 0.85]));
  for (let i = 0; i < 5; i++) g.add(mesh(cap(0.012, 0.07, 6), mat(0xf2d29b, { r: 0.9 }), [-len / 2 + 0.08 + i * (len - 0.1) / 4.5, 0.04, 0], [PI / 2, 0, 0.9], [1, 1, 0.5]));
  return g;
}
export function tie() {
  const g = new THREE.Group();
  const tex = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#d42a3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe08a'; for (let y = 6; y < h; y += 18) for (let x = 6; x < w; x += 18) { c.beginPath(); c.arc(x + ((y / 18) % 2) * 9, y, 3.2, 0, 7); c.fill(); } });
  const m = mat(0xffffff, { map: tex, r: 0.55 });
  const s = new THREE.Shape(); s.moveTo(-0.05, 0); s.lineTo(0.05, 0); s.lineTo(0.085, -0.4); s.lineTo(0, -0.5); s.lineTo(-0.085, -0.4); s.lineTo(-0.05, 0);
  g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), m, [0, -0.04, 0]));
  g.add(mesh(sph(0.05, 12, 10), m, [0, -0.02, 0.01], [0, 0, 0], [1, 1, 0.6]));
  return g;
}
export function fridge() {
  const P = { g: new THREE.Group() }; const g = P.g;
  const body = group(g); P.body = body;
  const white = mat(0xf4f6f8, { r: 0.35 });
  body.add(mesh(rbox(0.86, 1.95, 0.72, 0.06), white, [0, 0.975, 0]));
  body.add(mesh(box(0.84, 0.012, 0.01), mat(0xb8c0cc), [0, 1.38, 0.365]));
  for (const y of [1.6, 0.95]) body.add(mesh(cap(0.02, 0.22, 6), mat(0xb8c0cc, { m: 0.6, r: 0.3 }), [0.33, y, 0.4]));
  // visage
  const face = group(body, [0, 1.55, 0.37]); P.face = face;
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = group(face, [0.15 * s, 0.04, 0]);
    e.add(mesh(sph(0.09, 24, 16), mat(0xffffff, { r: 0.25 }), [0, 0, 0], [0, 0, 0], [1, 1.15, 0.35]));
    const pu = mesh(sph(0.045, 16, 12), mat(0x111111, { r: 0.1 }), [0, -0.01, 0.03]); e.add(pu); e.userData.pupil = pu;
    e.add(mesh(sph(0.014, 8, 6), mat(0xffffff, { em: 0xffffff, ei: 0.8 }), [0.02, 0.02, 0.06]));
    P.eyes.push(e);
  }
  P.browL = mesh(box(0.13, 0.025, 0.02), mat(0x334155), [0.15, 0.17, 0.01], [0, 0, -0.12]); face.add(P.browL);
  P.browR = mesh(box(0.13, 0.025, 0.02), mat(0x334155), [-0.15, 0.17, 0.01], [0, 0, 0.12]); face.add(P.browR);
  P.mouth = mesh(sph(0.1, 24, 12), mat(0x3b1219, { r: 0.4 }), [0, -0.17, 0], [0, 0, 0], [1, 0.25, 0.2]); face.add(P.mouth);
  P.tongue = mesh(sph(0.05, 16, 10), mat(0xe86a7c), [0, -0.19, 0.01], [0, 0, 0], [1, 0.3, 0.25]); face.add(P.tongue);
  // magnets
  const cols = [0xef4444, 0xfacc15, 0x3b82f6];
  cols.forEach((c, i) => body.add(mesh(cyl(0.03, 0.03, 0.02, 16), mat(c), [-0.25 + i * 0.09, 1.05 - (i % 2) * 0.12, 0.37], [PI / 2, 0, 0])));
  return P;
}

export function house(color = 0xf6e7c8, roof = 0xc2410c) {
  const g = new THREE.Group();
  g.add(mesh(box(3, 2.4, 2.6), mat(color, { flat: true }), [0, 1.2, 0]));
  const r = mesh(new THREE.ConeGeometry(2.3, 1.3, 4, 1), mat(roof, { flat: true }), [0, 3.05, 0], [0, PI / 4, 0], [1, 1, 0.82]); g.add(r);
  g.add(mesh(box(0.7, 1.3, 0.06), mat(0x7c4a2d), [0.6, 0.65, 1.31]));
  for (const x of [-0.8]) { g.add(mesh(box(0.7, 0.6, 0.06), mat(0x9fd3f0, { r: 0.1, m: 0.2 }), [x, 1.4, 1.31])); g.add(mesh(box(0.8, 0.07, 0.1), mat(0xffffff), [x, 1.08, 1.33])); }
  return g;
}
export function tree(s = 1, c = 0x4f9a3c) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.09, 0.13, 1.4, 8), mat(0x7a5233, { flat: true }), [0, 0.7, 0]));
  g.add(mesh(new THREE.IcosahedronGeometry(0.85, 1), mat(c, { flat: true }), [0, 1.9, 0]));
  g.add(mesh(new THREE.IcosahedronGeometry(0.6, 1), mat(c + 0x0a1404, { flat: true }), [0.35, 2.4, 0.1]));
  g.scale.setScalar(s);
  return g;
}
export function lamppost() {
  const g = new THREE.Group(); const m = mat(0x2f3a3a, { r: 0.4, m: 0.4 });
  g.add(mesh(cyl(0.05, 0.08, 3.6, 12), m, [0, 1.8, 0]));
  g.add(mesh(new THREE.TorusGeometry(0.35, 0.04, 8, 16, PI), m, [0.35, 3.6, 0]));
  g.add(mesh(cyl(0.1, 0.18, 0.18, 12), m, [0.7, 3.5, 0]));
  g.add(mesh(sph(0.1, 12, 8), mat(0xfff7d6, { em: 0xfff1b0, ei: 0.4 }), [0.7, 3.42, 0]));
  return g;
}

// fumée / particules : positions déterministes
export function puffs(n, m, seed = 1) {
  const g = new THREE.Group(); const items = [];
  for (let i = 0; i < n; i++) { const x = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), m); x.castShadow = false; g.add(x); items.push({ x, r: [rand(seed + i), rand(seed + i * 3.1), rand(seed + i * 7.7), rand(seed + i * 9.3)] }); }
  g.userData.items = items;
  return g;
}

export function truck() {
  const g = new THREE.Group(); const P = { g };
  const red = mat(0xe23b2e, { r: 0.4 }), glass = mat(0x1e3a5f, { r: 0.1, m: 0.3 }), blk = mat(0x161616, { r: 0.6 }), hub = mat(0xd4d4d8, { m: 0.6, r: 0.3 });
  g.add(mesh(rbox(0.9, 0.85, 0.75, 0.08), red, [0, 0.62, 0.75]));
  g.add(mesh(box(0.82, 0.38, 0.02), glass, [0, 0.8, 1.125]));
  for (const s of [1, -1]) g.add(mesh(box(0.02, 0.32, 0.4), glass, [0.452 * s, 0.82, 0.82]));
  g.add(mesh(box(0.92, 0.12, 0.05), mat(0x9ca3af, { m: 0.5, r: 0.3 }), [0, 0.3, 1.14]));
  for (const s of [1, -1]) g.add(mesh(sph(0.06, 12, 8), mat(0xfff3c4, { em: 0xfff3c4, ei: 0.5 }), [0.3 * s, 0.45, 1.13], [0, 0, 0], [1, 1, 0.5]));
  const box2 = labelTex('POIDS LOURD', { w: 1024, h: 256, bg: '#f8fafc', fg: '#1f2937', size: 130 });
  const tm = [mat(0xf8fafc), mat(0xf8fafc), mat(0xf8fafc), mat(0xf8fafc), mat(0xffffff, { map: box2 }), mat(0xf8fafc)];
  const trailer = new THREE.Mesh(box(0.92, 1.05, 1.6), tm); trailer.position.set(0, 0.78, -0.5); trailer.rotation.y = 0; trailer.castShadow = true; trailer.receiveShadow = true;
  // étiquettes latérales
  const side = mat(0xffffff, { map: box2 });
  g.add(trailer);
  for (const s of [1, -1]) { const p = mesh(new THREE.PlaneGeometry(1.5, 0.375), side, [0.465 * s, 0.8, -0.5], [0, PI / 2 * s, 0]); g.add(p); }
  g.add(mesh(box(0.9, 0.12, 2.5), mat(0x374151), [0, 0.22, 0.05]));
  for (const z of [0.85, -0.2, -0.9]) for (const s of [1, -1]) { g.add(mesh(cyl(0.17, 0.17, 0.14, 20), blk, [0.42 * s, 0.17, z], [0, 0, PI / 2])); g.add(mesh(cyl(0.08, 0.08, 0.15, 12), hub, [0.42 * s, 0.17, z], [0, 0, PI / 2])); }
  // panneau auto-école
  const ae = labelTex('AUTO-ÉCOLE', { w: 512, h: 128, bg: '#1d4ed8', fg: '#fff', size: 66 });
  const sign = new THREE.Mesh(box(0.6, 0.16, 0.14), [mat(0x1d4ed8), mat(0x1d4ed8), mat(0x1d4ed8), mat(0x1d4ed8), mat(0xffffff, { map: ae }), mat(0xffffff, { map: ae })]);
  sign.position.set(0, 1.13, 0.75); sign.castShadow = true; g.add(sign);
  P.cabin = group(g, [0, 0.62, 0.75]);
  return P;
}

export function rocket() {
  const g = new THREE.Group(); const P = { g };
  const pts = [];
  const prof = [[0, 0], [0.62, 0], [0.7, 0.3], [0.72, 2.6], [0.66, 3.4], [0.5, 4.0], [0.28, 4.45], [0.0, 4.7]];
  for (const [x, y] of prof) pts.push(new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 40), mat(0xf5f5f4, { r: 0.35 }), [0, 0.6, 0]));
  const red = mat(0xdc2626, { r: 0.35 });
  g.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0.505, 0), new THREE.Vector2(0.29, 0.45), new THREE.Vector2(0, 0.7)], 40), red, [0, 4.6, 0]));
  g.add(mesh(cyl(0.725, 0.725, 0.22, 40), red, [0, 2.6, 0]));
  g.add(mesh(cyl(0.45, 0.6, 0.45, 32), mat(0x3f3f46, { m: 0.6, r: 0.3 }), [0, 0.42, 0]));
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.75, -0.35); s.lineTo(0.75, -0.05); s.lineTo(0, 1.4); s.lineTo(0, 0);
    const f = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), red);
    const fg = group(g, [0, 0.75, 0], [0, (i * PI) / 2 + PI / 4, 0]); f.position.set(0.6, 0, -0.035); fg.add(f);
  }
  // hublot
  const win = group(g, [0, 3.2, 0.725]); P.win = win;
  win.add(mesh(new THREE.TorusGeometry(0.36, 0.06, 12, 32), mat(0x9ca3af, { m: 0.7, r: 0.25 })));
  win.add(mesh(new THREE.CircleGeometry(0.36, 32), mat(0x10243e, { r: 0.2 }), [0, 0, -0.005]));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 16, 0, PI * 2, 0, PI / 2), mat(0xcfe9ff, { op: 0.16, r: 0.05, m: 0.1 }));
  dome.rotation.x = PI / 2; dome.scale.set(1, 0.75, 1); win.add(dome); P.glass = dome;
  return P;
}

export function slide() {
  const g = new THREE.Group();
  const post = mat(0xf59e0b, { r: 0.5 }), chute = mat(0x22a6e3, { r: 0.35 }), deck = mat(0xef4444, { r: 0.5 });
  const H = 3.2;
  for (const x of [-0.75, 0.75]) for (const z of [-0.75, 0.75]) g.add(mesh(cyl(0.07, 0.07, H + 1.1, 12), post, [x, (H + 1.1) / 2, z]));
  g.add(mesh(box(1.7, 0.12, 1.7), deck, [0, H, 0]));
  g.add(mesh(new THREE.ConeGeometry(1.35, 0.9, 4), deck, [0, H + 1.5, 0], [0, PI / 4, 0]));
  for (const s of [1, -1]) g.add(mesh(box(0.06, 0.6, 1.5), post, [0.78 * s, H + 0.35, 0]));
  // échelle à l'arrière
  for (const s of [1, -1]) g.add(mesh(box(0.06, H + 0.4, 0.06), post, [0.4 * s, H / 2, -1.45], [-0.25, 0, 0]));
  for (let i = 0; i < 8; i++) g.add(mesh(cyl(0.03, 0.03, 0.8, 8), mat(0x9ca3af, { m: 0.5 }), [0, 0.3 + i * 0.4, -1.38 + i * 0.1], [0, 0, PI / 2]));
  // toboggan : pente vers +z
  const L = 6.4, ang = Math.atan2(H - 0.35, 5.6);
  const ch = group(g, [0, H - 0.05, 0.85], [ang, 0, 0]);
  ch.add(mesh(box(1.3, 0.06, L), chute, [0, 0, L / 2]));
  for (const s of [1, -1]) ch.add(mesh(box(0.08, 0.32, L), chute, [0.67 * s, 0.14, L / 2]));
  g.add(mesh(box(1.3, 0.06, 1.2), chute, [0, 0.33, 0.85 + Math.cos(ang) * L + 0.55]));
  g.userData = { H, L, ang, start: new THREE.Vector3(0, H - 0.02, 0.85) };
  return g;
}
