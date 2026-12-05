/* Crash & Crush — prototype. Three.js r128 (global THREE). */
(function () {
'use strict';
const TAU = Math.PI * 2;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const angLerp = (a, b, t) => { let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * t; };
function seeded(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hex = c => '#' + c.toString(16).padStart(6, '0');

if (!window.THREE) { $('#loading').textContent = 'The 3D engine did not load. Check the connection and reload.'; return; }

/* ---------------- save ---------------- */
const KEY = 'crash-crush-save-v1';
const save = (() => {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) return s; } catch (e) {}
  return { v: 1, coins: 0, owned: ['coupe'], char: 0, car: 'coupe', muted: false, map: 'scrap', rampBest: {} };
})();
if (!save.rampBest) save.rampBest = {}; if (!save.map) save.map = 'scrap';
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

/* ---------------- data ---------------- */
const CHARS = [
  { name: 'Rex',  skin: 0xF5C99B, shirt: 0xE8302A, pants: 0x2B4C9B, hat: 'cap',    hatC: 0x1B1F27 },
  { name: 'Juno', skin: 0x8D5A3B, shirt: 0x7B4DFF, pants: 0x1B1F27, hat: 'hair',   hatC: 0x2A1A10 },
  { name: 'Bolt', skin: 0xFFD9B3, shirt: 0xFFC41F, pants: 0x3A4150, hat: 'helmet', hatC: 0xFF5A1F },
  { name: 'Mags', skin: 0xC68B59, shirt: 0x38D46A, pants: 0x5B3A1E, hat: 'beanie', hatC: 0xE8302A },
  { name: 'Pip',  skin: 0xFFE0C2, shirt: 0x26C6DA, pants: 0xF0F0F0, hat: 'cone',   hatC: 0xFF77C8 },
  { name: 'Tank', skin: 0x6B4423, shirt: 0x555B66, pants: 0x2E7D32, hat: 'none',   hatC: 0 },
];
const CARS = [
  { id: 'coupe',   name: 'Pocket Coupe', price: 0,   color: 0xE8302A, accent: 0xFFFFFF, pattern: 'stripes', style: 'coupe',  len: 4.2, wid: 2.1, h: .8, clear: .35, wf: .5,  wr: .5,  speed: 30, accel: 20, grip: 2.3, hp: 100, mult: 1,   rim: 0xD9DDE3 },
  { id: 'rod',     name: 'Flame Rod',    price: 60,  color: 0x17171C, accent: 0xFF7A1A, pattern: 'flames',  style: 'rod',    len: 4.4, wid: 2.0, h: .7, clear: .3,  wf: .42, wr: .72, speed: 36, accel: 24, grip: 2.2, hp: 90,  mult: 1.4, rim: 0xF0F0F0 },
  { id: 'kart',    name: 'Shark Kart',   price: 120, color: 0x26C6DA, accent: 0xFFFFFF, pattern: 'stripes', style: 'kart',   len: 3.4, wid: 1.9, h: .45, clear: .25, wf: .42, wr: .48, speed: 40, accel: 30, grip: 2.9, hp: 60,  mult: 1.6, rim: 0xFFC41F },
  { id: 'stomper', name: 'Mud Stomper',  price: 150, color: 0x7BD23B, accent: 0x5B3A1E, pattern: 'mud',     style: 'truck',  len: 4.4, wid: 2.3, h: .9, clear: 1.05, wf: 1.0, wr: 1.0, speed: 29, accel: 22, grip: 2.0, hp: 180, mult: 1.8, rim: 0xFFC41F },
  { id: 'racer',   name: 'Zip Racer',    price: 260, color: 0x1F6FEB, accent: 0xFFFFFF, pattern: 'number',  style: 'racer',  len: 4.8, wid: 2.2, h: .5, clear: .25, wf: .5,  wr: .58, speed: 44, accel: 28, grip: 2.7, hp: 70,  mult: 2.2, rim: 0x222222 },
  { id: 'scoop',   name: 'Scoop Truck',  price: 340, color: 0xFF9ECF, accent: 0xFFFFFF, pattern: 'checks',  style: 'scoop',  len: 4.6, wid: 2.2, h: .8, clear: .4,  wf: .55, wr: .55, speed: 27, accel: 17, grip: 2.0, hp: 220, mult: 2.6, rim: 0xFFFFFF },
  { id: 'van',     name: 'Box Van',      price: 420, color: 0xFFC41F, accent: 0x1B1F27, pattern: 'checks',  style: 'van',    len: 4.6, wid: 2.2, h: .8, clear: .4,  wf: .55, wr: .55, speed: 26, accel: 16, grip: 1.9, hp: 240, mult: 3,   rim: 0xD9DDE3 },
  { id: 'limo',    name: 'Mega Limo',    price: 600, color: 0x6A2FBF, accent: 0xFFC41F, pattern: 'stripes', style: 'limo',   len: 6.4, wid: 2.2, h: .75, clear: .35, wf: .5, wr: .5,  speed: 38, accel: 22, grip: 2.1, hp: 200, mult: 3.5, rim: 0xFFC41F },
  { id: 'rocket',  name: 'Gold Rocket',  price: 800, color: 0xE9B949, accent: 0x2E9BFF, pattern: 'flames',  style: 'rocket', len: 4.7, wid: 2.0, h: .6, clear: .3,  wf: .5,  wr: .55, speed: 52, accel: 34, grip: 2.6, hp: 90,  mult: 4,   rim: 0xFFFFFF },
  { id: 'monster', name: 'Lava Monster', price: 1000, color: 0xD3261E, accent: 0x111111, pattern: 'flames', style: 'truck',  len: 4.6, wid: 2.4, h: .95, clear: 1.5, wf: 1.4, wr: 1.4, speed: 40, accel: 28, grip: 2.2, hp: 300, mult: 5,   rim: 0xFF8A1F },
  { id: 'police',  name: 'Police Cruiser', price: 1400, color: 0x1B1F27, accent: 0xFFFFFF, pattern: 'word', word: 'POLICE', wordC: '#1B1F27', style: 'police', len: 4.8, wid: 2.2, h: .8, clear: .35, wf: .52, wr: .52, speed: 46, accel: 30, grip: 2.6, hp: 220, mult: 6,  rim: 0xD9DDE3 },
  { id: 'ambulance', name: 'Ambulance', price: 1800, color: 0xF4F4F4, accent: 0xE8302A, pattern: 'word', word: 'RESCUE', wordC: '#FFFFFF', style: 'ambulance', len: 5.0, wid: 2.3, h: .85, clear: .45, wf: .58, wr: .58, speed: 38, accel: 22, grip: 2.1, hp: 320, mult: 7, rim: 0xD9DDE3 },
  { id: 'firetruck', name: 'Fire Truck', price: 2400, color: 0xD8261E, accent: 0xFFC41F, pattern: 'word', word: 'FIRE', wordC: '#D8261E', style: 'fire', len: 6.4, wid: 2.4, h: 1.0, clear: .5, wf: .66, wr: .66, speed: 36, accel: 20, grip: 2.0, hp: 420, mult: 8.5, rim: 0xFFC41F },
  { id: 'garbage', name: 'Garbage Truck', price: 3000, color: 0x2E9E4F, accent: 0xFFFFFF, pattern: 'word', word: 'TRASH', wordC: '#2E9E4F', style: 'garbage', len: 6.0, wid: 2.5, h: 1.0, clear: .55, wf: .7, wr: .7, speed: 32, accel: 18, grip: 1.9, hp: 520, mult: 10, rim: 0xD9DDE3 },
];
const carById = id => CARS.find(c => c.id === id) || CARS[0];

/* ---------------- renderer ---------------- */
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const stage = $('#stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: !isTouch || devicePixelRatio < 2, powerPreference: 'high-performance' }); }
catch (e) { $('#loading').textContent = 'This game needs WebGL, which is turned off in this browser.'; return; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const driveCam = new THREE.PerspectiveCamera(62, 1, .1, 900);
const rampCam = new THREE.PerspectiveCamera(58, 1, .1, 900);
const yardCam = new THREE.PerspectiveCamera(48, 1, .1, 600);
const showCam = new THREE.PerspectiveCamera(40, 1, .1, 300);

/* ---------------- helpers ---------------- */
const matCache = {};
function M(c, opts) { const k = c + (opts ? JSON.stringify(opts) : ''); return matCache[k] || (matCache[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, opts || {}))); }
const basicCache = {};
function MB(c) { return basicCache[c] || (basicCache[c] = new THREE.MeshBasicMaterial({ color: c })); }
const geoCache = {};
function box(w, h, d) { const k = 'b' + w + ',' + h + ',' + d; return geoCache[k] || (geoCache[k] = new THREE.BoxGeometry(w, h, d)); }
function cyl(r, len, seg) { const k = 'c' + r + ',' + len; return geoCache[k] || (geoCache[k] = new THREE.CylinderGeometry(r, r, len, seg || 14)); }
function cone(r, len) { const k = 'k' + r + ',' + len; return geoCache[k] || (geoCache[k] = new THREE.ConeGeometry(r, len, 12)); }
function wheelGeo(r, w) { const k = 'w' + r + ',' + w; if (!geoCache[k]) { const g = new THREE.CylinderGeometry(r, r, w, 18); g.rotateZ(Math.PI / 2); geoCache[k] = g; } return geoCache[k]; }
function mesh(g, m, x, y, z, parent) { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }

const GLASS = new THREE.MeshLambertMaterial({ color: 0xA8DCFF, transparent: true, opacity: .32 });
const LIGHT = MB(0xFFF4C2), TAIL = MB(0xFF3030), FLAME = MB(0xFF8A1F);
const SIR_A = new THREE.MeshBasicMaterial({ color: 0xFF2020 }), SIR_B = new THREE.MeshBasicMaterial({ color: 0x2060FF });
function sirenTick(now) { const on = Math.floor(now / 220) % 2; SIR_A.color.setHex(on ? 0xFF2020 : 0x5A1010); SIR_B.color.setHex(on ? 0x1A2A5A : 0x3A8CFF); }
const hazardTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#FFC41F'; x.fillRect(0, 0, w, h); x.fillStyle = '#16181D'; for (let i = -2; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 32, 0); x.lineTo(i * 64 + 160, h); x.lineTo(i * 64 + 128, h); x.closePath(); x.fill(); } });
hazardTex.wrapS = hazardTex.wrapT = THREE.RepeatWrapping;
const HAZ = new THREE.MeshLambertMaterial({ map: hazardTex });
const STEEL = M(0x59606E), DSTEEL = M(0x30353F), YEL = M(0xFFC41F), RED = M(0xE8302A);

function label(text, bg, fg) {
  const t = canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = bg; x.fillRect(6, 6, w - 12, h - 12);
    x.fillStyle = fg; x.font = '64px Bungee, "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(12, 3, 1); return s;
}

/* ---------------- characters ---------------- */
const faceCache = {};
function faceMat(skin) {
  if (faceCache[skin]) return faceCache[skin];
  const t = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = hex(skin); x.fillRect(0, 0, w, h); x.fillStyle = '#16181D';
    x.fillRect(36, 40, 14, 24); x.fillRect(78, 40, 14, 24);
    x.lineWidth = 8; x.strokeStyle = '#16181D'; x.lineCap = 'round'; x.beginPath(); x.arc(64, 70, 24, .2 * Math.PI, .8 * Math.PI); x.stroke();
  });
  return (faceCache[skin] = new THREE.MeshLambertMaterial({ map: t }));
}
function buildGuy(c) {
  const g = new THREE.Group();
  const skin = M(c.skin), shirt = M(c.shirt), pants = M(c.pants), hatM = M(c.hatC || 0x222222);
  const leg = s => { const p = new THREE.Group(); p.position.set(s * .26, 1.0, 0); mesh(box(.5, 1, .52), pants, 0, -.5, 0, p); g.add(p); return p; };
  const legL = leg(-1), legR = leg(1);
  mesh(box(1.06, 1.0, .54), shirt, 0, 1.5, 0, g);
  const arm = s => { const p = new THREE.Group(); p.position.set(s * .78, 1.95, 0); mesh(box(.46, .42, .46), shirt, 0, -.15, 0, p); mesh(box(.42, .62, .42), skin, 0, -.66, 0, p); g.add(p); return p; };
  const armL = arm(-1), armR = arm(1);
  const head = mesh(box(.8, .74, .74), [skin, skin, skin, skin, faceMat(c.skin), skin], 0, 2.37, 0, g);
  switch (c.hat) {
    case 'cap': mesh(box(.86, .24, .8), hatM, 0, 2.84, 0, g); mesh(box(.8, .07, .42), hatM, 0, 2.75, .54, g); break;
    case 'hair': mesh(box(.86, .22, .8), hatM, 0, 2.82, 0, g); mesh(box(.86, .56, .14), hatM, 0, 2.56, -.4, g); break;
    case 'helmet': { const h = mesh(new THREE.SphereGeometry(.56, 16, 8, 0, TAU, 0, Math.PI / 2), hatM, 0, 2.6, 0, g); h.scale.set(1, .85, 1); mesh(box(.9, .12, .1), M(0xFFFFFF), 0, 2.66, .43, g); break; }
    case 'beanie': mesh(box(.84, .3, .78), hatM, 0, 2.86, 0, g); mesh(new THREE.SphereGeometry(.14, 10, 8), M(0xFFFFFF), 0, 3.08, 0, g); break;
    case 'cone': mesh(cone(.3, .7), hatM, 0, 3.08, 0, g); mesh(new THREE.SphereGeometry(.11, 10, 8), M(0xFFFFFF), 0, 3.46, 0, g); break;
  }
  return { g, legL, legR, armL, armR, head };
}

/* ---------------- cars ---------------- */
const carMatCache = {};
function carMaterials(def) {
  if (carMatCache[def.id]) return carMatCache[def.id];
  const base = hex(def.color), acc = hex(def.accent);
  const side = flip => canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    if (flip) { x.translate(w, 0); x.scale(-1, 1); }
    switch (def.pattern) {
      case 'stripes': x.fillStyle = acc; x.fillRect(0, h * .42, w, h * .16); break;
      case 'flames':
        for (let i = 0; i < 4; i++) {
          const y0 = h * (.28 + .15 * i), len = w * (.42 + .12 * Math.sin(i * 2.1));
          x.fillStyle = acc; x.beginPath(); x.moveTo(0, y0 - 16); x.quadraticCurveTo(len * .7, y0 - 26, len, y0); x.quadraticCurveTo(len * .6, y0 + 14, 0, y0 + 16); x.fill();
          x.fillStyle = '#FFE14D'; x.beginPath(); x.moveTo(0, y0 - 7); x.quadraticCurveTo(len * .45, y0 - 12, len * .65, y0); x.quadraticCurveTo(len * .4, y0 + 6, 0, y0 + 7); x.fill();
        }
        break;
      case 'mud': { const r = seeded(7); x.fillStyle = acc; for (let i = 0; i < 30; i++) { x.beginPath(); x.arc(r() * w, h * .62 + r() * h * .4, 4 + r() * 13, 0, TAU); x.fill(); } break; }
      case 'checks': x.fillStyle = acc; for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) x.fillRect(i * 16, h * .38 + j * 16, 16, 16); break;
      case 'word':
        x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = acc; x.fillRect(w * .16, h * .3, w * .68, h * .42);
        x.fillStyle = def.wordC; x.font = 'bold 40px "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(def.word, w * .5, h * .53, w * .62); break;
      case 'number':
        x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = acc; x.beginPath(); x.arc(w * .5, h * .5, h * .36, 0, TAU); x.fill();
        x.fillStyle = base; x.font = 'bold 66px "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('7', w * .5, h * .53); break;
    }
  });
  const top = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    if (def.pattern !== 'mud') { x.fillStyle = acc; x.fillRect(w * .36, 0, w * .1, h); x.fillRect(w * .54, 0, w * .1, h); }
  });
  const sm = new THREE.MeshLambertMaterial({ map: side(false) }), sm2 = new THREE.MeshLambertMaterial({ map: side(true) }), tm = new THREE.MeshLambertMaterial({ map: top });
  return (carMatCache[def.id] = [sm, sm2, tm, M(def.color), tm, tm]);
}
function buildCar(def, ch) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const parts = [], wheels = [];
  const L = def.len, W = def.wid, H = def.h, cl = def.clear, top = cl + H;
  const mats = carMaterials(def), col = M(def.color), accM = M(def.accent), chrome = M(0xD9DDE3), dark = M(0x23262D);
  const chassis = mesh(box(W, H, L), mats, 0, cl + H / 2, 0, body);
  parts.push(mesh(box(W * 1.02, .26, .3), chrome, 0, cl + .2, L / 2 + .1, body));
  parts.push(mesh(box(W * 1.02, .26, .3), chrome, 0, cl + .2, -L / 2 - .1, body));
  [-1, 1].forEach(s => { parts.push(mesh(box(.42, .2, .06), LIGHT, s * W * .32, cl + H * .62, L / 2 + .01, body)); parts.push(mesh(box(.38, .18, .06), TAIL, s * W * .32, cl + H * .62, -L / 2 - .01, body)); });
  let seat = { z: -L * .06, y: top - .1 }, height = top + 1.1, flame = null;
  const glass = (w, h, d, x, y, z) => { const g = mesh(box(w, h, d), GLASS, x, y, z, body); g.castShadow = false; return g; };
  switch (def.style) {
    case 'coupe':
      glass(W * .84, .95, L * .44, 0, top + .47, -L * .06);
      parts.push(mesh(box(W * .88, .12, L * .46), col, 0, top + 1.0, -L * .06, body));
      parts.push(mesh(box(W * .9, .1, .5), accM, 0, top + .16, -L * .46, body));
      break;
    case 'rod':
      parts.push(mesh(box(W * .46, .55, L * .28), chrome, 0, top + .27, L * .28, body));
      parts.push(mesh(box(W * .3, .35, .5), accM, 0, top + .7, L * .28, body));
      [-1, 1].forEach(s => { const p = mesh(cyl(.13, 1.5), chrome, s * (W / 2 + .12), cl + .35, L * .05, body); p.rotation.x = Math.PI / 2; parts.push(p); });
      glass(W * .8, .45, .06, 0, top + .23, L * .08);
      seat = { z: -L * .17, y: top - .15 };
      break;
    case 'truck':
      glass(W * .9, 1.0, L * .36, 0, top + .5, L * .1);
      parts.push(mesh(box(W * .92, .12, L * .38), col, 0, top + 1.04, L * .1, body));
      [-1, 1].forEach(s => parts.push(mesh(box(.14, .55, L * .4), col, s * W * .45, top + .27, -L * .28, body)));
      parts.push(mesh(box(W * .9, .55, .14), col, 0, top + .27, -L * .48, body));
      parts.push(mesh(box(W * .7, .18, .22), LIGHT, 0, top + 1.18, L * .12, body));
      seat = { z: L * .1, y: top - .05 }; height = top + 1.25;
      break;
    case 'racer':
      parts.push(mesh(box(W * 1.15, .08, .7), accM, 0, cl + .12, L / 2 + .15, body));
      [-1, 1].forEach(s => parts.push(mesh(box(.1, .7, .3), dark, s * W * .35, top + .35, -L * .42, body)));
      parts.push(mesh(box(W * 1.05, .12, .8), accM, 0, top + .75, -L * .42, body));
      parts.push(mesh(box(.5, .5, 1), col, 0, top + .25, -L * .24, body));
      seat = { z: -L * .02, y: top - .2 }; height = top + 1.0;
      break;
    case 'van':
      parts.push(mesh(box(W, 1.45, L * .6), mats, 0, top + .72, -L * .2, body));
      glass(W * .9, 1.05, L * .36, 0, top + .52, L * .3);
      parts.push(mesh(box(W * .92, .12, L * .38), col, 0, top + 1.08, L * .3, body));
      seat = { z: L * .3, y: top - .05 }; height = top + 1.5;
      break;
    case 'kart':
      parts.push(mesh(box(W * .5, .7, .25), dark, 0, top + .35, -L * .22, body));
      parts.push(mesh(box(.12, .9, .9), accM, 0, top + .45, -L * .42, body));
      [-1, 1].forEach(s => { const p = mesh(cyl(.1, .8), chrome, s * .35, top + .1, -L / 2 - .2, body); p.rotation.x = Math.PI / 2; parts.push(p); });
      parts.push(mesh(box(W * 1.1, .14, .4), accM, 0, cl + .12, L / 2 + .15, body));
      seat = { z: -L * .06, y: top - .15 }; height = top + 1.05;
      break;
    case 'scoop': {
      parts.push(mesh(box(W, 1.45, L * .6), mats, 0, top + .72, -L * .2, body));
      glass(W * .9, 1.05, L * .36, 0, top + .52, L * .3);
      parts.push(mesh(box(W * .92, .12, L * .38), col, 0, top + 1.08, L * .3, body));
      const c = mesh(cone(.55, 1.3), M(0xE0A15A), 0, top + 2.1, -L * .2, body); c.rotation.x = Math.PI; parts.push(c);
      parts.push(mesh(new THREE.SphereGeometry(.68, 14, 10), M(0xFF77C8), 0, top + 2.85, -L * .2, body));
      parts.push(mesh(new THREE.SphereGeometry(.18, 8, 6), RED, 0, top + 3.55, -L * .2, body));
      seat = { z: L * .3, y: top - .05 }; height = top + 3.6;
      break;
    }
    case 'limo':
      glass(W * .84, .9, L * .62, 0, top + .45, -L * .04);
      parts.push(mesh(box(W * .88, .12, L * .64), col, 0, top + .95, -L * .04, body));
      parts.push(mesh(box(.5, .08, .5), chrome, 0, top + 1.03, -L * .3, body));
      seat = { z: L * .18, y: top - .1 }; height = top + 1.05;
      break;
    case 'police': {
      glass(W * .84, .9, L * .42, 0, top + .45, -L * .06);
      parts.push(mesh(box(W * .88, .12, L * .44), col, 0, top + .95, -L * .06, body));
      parts.push(mesh(box(W * .3, .16, .5), M(0x2B2F38), 0, top + 1.09, -L * .06, body));
      parts.push(mesh(box(W * .32, .2, .5), SIR_A, -W * .26, top + 1.11, -L * .06, body));
      parts.push(mesh(box(W * .32, .2, .5), SIR_B, W * .26, top + 1.11, -L * .06, body));
      parts.push(mesh(box(W * .9, .55, .18), dark, 0, cl + .45, L / 2 + .32, body));
      [-1, 1].forEach(s => parts.push(mesh(box(.12, .55, .45), dark, s * W * .3, cl + .45, L / 2 + .12, body)));
      parts.push(mesh(box(W * .9, .1, L * .2), M(0xFFFFFF), 0, top + .02, L * .36, body));
      height = top + 1.25;
      break;
    }
    case 'ambulance': {
      parts.push(mesh(box(W, 1.6, L * .62), mats, 0, top + .8, -L * .19, body));
      glass(W * .9, 1.0, L * .34, 0, top + .5, L * .31);
      parts.push(mesh(box(W * .92, .12, L * .36), col, 0, top + 1.04, L * .31, body));
      parts.push(mesh(box(.3, .22, .3), SIR_A, -W * .32, top + 1.72, L * .1, body));
      parts.push(mesh(box(.3, .22, .3), SIR_B, W * .32, top + 1.72, L * .1, body));
      parts.push(mesh(box(.3, .22, .3), SIR_B, -W * .32, top + 1.72, -L * .48, body));
      parts.push(mesh(box(.3, .22, .3), SIR_A, W * .32, top + 1.72, -L * .48, body));
      const rc = new THREE.Group(); rc.position.set(0, top + 1.62, -L * .19); body.add(rc);
      parts.push(mesh(box(1.1, .06, .34), RED, 0, 0, 0, rc)); parts.push(mesh(box(.34, .06, 1.1), RED, 0, 0, 0, rc));
      seat = { z: L * .31, y: top - .05 }; height = top + 1.85;
      break;
    }
    case 'fire': {
      glass(W * .9, .95, L * .2, 0, top + .48, L * .36);
      parts.push(mesh(box(W * .94, .14, L * .22), col, 0, top + 1.0, L * .36, body));
      parts.push(mesh(box(.5, .22, .3), SIR_A, -W * .25, top + 1.17, L * .4, body));
      parts.push(mesh(box(.5, .22, .3), SIR_B, W * .25, top + 1.17, L * .4, body));
      parts.push(mesh(box(W, .9, L * .58), mats, 0, top + .45, -L * .16, body));
      const lad = new THREE.Group(); lad.position.set(0, top + 1.2, -L * .12); lad.rotation.x = -.06; body.add(lad);
      const sil = M(0xD9DDE3);
      [-1, 1].forEach(s => parts.push(mesh(box(.12, .14, L * .8), sil, s * .55, 0, 0, lad)));
      for (let i = 0; i < 9; i++) parts.push(mesh(box(1.1, .08, .1), sil, 0, 0, -L * .38 + i * L * .095, lad));
      parts.push(mesh(box(.5, .5, .5), sil, 0, -.35, -L * .36, lad));
      const reel = mesh(cyl(.42, .5), YEL, W / 2 + .05, top + .45, -L * .1, body); reel.rotation.z = Math.PI / 2; parts.push(reel);
      seat = { z: L * .36, y: top - .05 }; height = top + 1.45;
      break;
    }
    case 'garbage': {
      glass(W * .9, .95, L * .2, 0, top + .48, L * .37);
      parts.push(mesh(box(W * .94, .14, L * .22), col, 0, top + 1.0, L * .37, body));
      parts.push(mesh(box(.5, .2, .3), M(0xFF8A1F), 0, top + 1.15, L * .4, body));
      parts.push(mesh(box(W, 2.1, L * .62), mats, 0, top + 1.05, -L * .16, body));
      parts.push(mesh(box(W * .94, .25, L * .62), M(0x23262D), 0, top + 2.2, -L * .16, body));
      const hop = mesh(box(W * .96, 1.6, .7), M(0x8A9099), 0, top + .75, -L / 2 - .2, body); hop.rotation.x = .25; parts.push(hop);
      const bin = mesh(box(.9, 1.1, .9), M(0x1F6FEB), W / 2 + .5, cl + .7, L * .12, body); parts.push(bin);
      seat = { z: L * .37, y: top - .05 }; height = top + 2.35;
      break;
    }
    case 'rocket': {
      const rk = mesh(cyl(.5, 1.8), chrome, 0, top + .45, -L * .36, body); rk.rotation.x = Math.PI / 2; parts.push(rk);
      const nz = mesh(cone(.45, .6), dark, 0, top + .45, -L * .36 - 1.1, body); nz.rotation.x = Math.PI / 2; parts.push(nz);
      flame = mesh(cone(.36, 1.4), FLAME, 0, top + .45, -L * .36 - 2.0, body); flame.rotation.x = -Math.PI / 2; flame.castShadow = false;
      parts.push(mesh(box(.08, .7, .6), accM, 0, top + .95, -L * .38, body));
      glass(W * .8, .4, .06, 0, top + .2, L * .14);
      seat = { z: L * .0, y: top - .15 };
      break;
    }
  }
  const tireM = M(0x1A1A1E), rimM = M(def.rim);
  [[-1, true], [1, true], [-1, false], [1, false]].forEach(([s, front]) => {
    const r = front ? def.wf : def.wr, w = r > .8 ? .75 : .46;
    const pivot = new THREE.Group(); pivot.position.set(s * (W / 2 + (r > .8 ? .28 : .04)), r, front ? L * .32 : -L * .3); root.add(pivot);
    const tire = mesh(wheelGeo(r, w), tireM, 0, 0, 0, pivot); mesh(wheelGeo(r * .55, w + .04), rimM, 0, 0, 0, tire);
    wheels.push({ pivot, tire, front, r });
  });
  let driver = null;
  if (ch) {
    driver = buildGuy(ch); const s = .54; driver.g.scale.setScalar(s);
    driver.legL.rotation.x = driver.legR.rotation.x = -Math.PI / 2; driver.armL.rotation.x = driver.armR.rotation.x = -1.0;
    driver.g.position.set(0, seat.y - s, seat.z); body.add(driver.g);
  }
  return { root, body, wheels, parts, def, driver, height, flame, chassis, mats };
}

/* ---------------- audio ---------------- */
let AC = null, master = null, noiseBuf = null, eng = null;
function audioInit() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = save.muted ? 0 : .55; master.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume();
}
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); }
function tone(type, f0, f1, peak, dec, delay) { if (!AC) return; const t = AC.currentTime + (delay || 0); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dec); env(g, t, .005, peak, dec); o.connect(g); g.connect(master); o.start(t); o.stop(t + dec + .05); }
function hiss(freq, q, peak, dec, type, delay) { if (!AC) return null; const t = AC.currentTime + (delay || 0); const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = AC.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q; const g = AC.createGain(); env(g, t, .005, peak, dec); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dec + .1); return { f, g }; }
const sfx = {
  coin() { tone('square', 988, 0, .1, .07); tone('square', 1319, 0, .1, .16, .07); },
  cash() { [784, 988, 1319, 1568].forEach((f, i) => tone('square', f, 0, .09, .12, i * .06)); },
  crunch(p) { p = p || 1; hiss(900, .7, .9 * p, .55); hiss(2600, 1, .35 * p, .25, 'bandpass'); tone('sine', 95, 40, .8 * p, .4); },
  clang() { tone('triangle', 420, 380, .35, .9); tone('triangle', 633, 600, .22, .7); },
  thud() { tone('sine', 120, 50, .5, .25); hiss(400, .7, .3, .15); },
  grind(d) { const n = hiss(1100, 3, .5, d, 'bandpass'); if (n) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 13; lg.gain.value = 500; l.connect(lg); lg.connect(n.f.frequency); l.start(); l.stop(AC.currentTime + d + .1); } tone('sawtooth', 70, 60, .2, d); },
  buy() { [523, 659, 784, 1047].forEach((f, i) => tone('square', f, 0, .1, .14, i * .08)); },
};
function engineStart() {
  if (!AC || eng) return;
  const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0;
  o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start(); eng = { o, o2, g };
}
function engineSet(sp, th) { if (!eng) return; const t = AC.currentTime; eng.o.frequency.setTargetAtTime(45 + sp * 110, t, .08); eng.o2.frequency.setTargetAtTime(22 + sp * 55, t, .08); eng.g.gain.setTargetAtTime(.035 + .05 * th, t, .1); }
function engineStop() { if (!eng) return; const e = eng; eng = null; e.g.gain.setTargetAtTime(0, AC.currentTime, .05); setTimeout(() => { try { e.o.stop(); e.o2.stop(); } catch (x) {} }, 300); }
document.addEventListener('pointerdown', audioInit, { capture: true });
document.addEventListener('keydown', audioInit, { capture: true });

/* ---------------- debris / fx ---------------- */
const debris = [];
function addDebris(o, v, av, life, opts) {
  opts = opts || {};
  debris.push({ o, v, av, life, max: life, floor: opts.floor != null ? opts.floor : .15, grav: opts.grav != null ? opts.grav : 26, grow: opts.grow || 0, s0: o.scale.clone(), bounce: opts.bounce != null ? opts.bounce : .3 });
  if (debris.length > 420) { const d = debris.shift(); if (d.o.parent) d.o.parent.remove(d.o); }
}
function updDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i], o = d.o; d.life -= dt;
    d.v.y -= d.grav * dt; o.position.addScaledVector(d.v, dt);
    o.rotation.x += d.av.x * dt; o.rotation.y += d.av.y * dt; o.rotation.z += d.av.z * dt;
    if (o.position.y < d.floor) { o.position.y = d.floor; if (d.v.y < 0) d.v.y *= -d.bounce; d.v.x *= .72; d.v.z *= .72; d.av.multiplyScalar(.6); }
    if (d.grow) o.scale.multiplyScalar(1 + d.grow * dt);
    else if (d.life < .6) { const k = Math.max(d.life / .6, .001); o.scale.set(d.s0.x * k, d.s0.y * k, d.s0.z * k); }
    if (d.life <= 0) { if (o.parent) o.parent.remove(o); debris.splice(i, 1); }
  }
}
const SPARK_MATS = [MB(0xFFE14D), MB(0xFF8A1F), MB(0xFFFFFF)];
function sparks(scene, p, n) {
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(box(.14, .14, .14), SPARK_MATS[i % 3]); m.position.copy(p); scene.add(m); addDebris(m, new THREE.Vector3(rand(-9, 9), rand(3, 12), rand(-9, 9)), new THREE.Vector3(), rand(.3, .7), { floor: .05 }); }
}
function chunks(scene, p, dir, colors, n, spread) {
  spread = spread || 4;
  for (let i = 0; i < n; i++) {
    const s = rand(.25, .65); const m = mesh(box(.5, .5, .5), M(colors[(Math.random() * colors.length) | 0]), p.x, p.y, p.z); m.scale.set(s, s * rand(.3, 1), s); scene.add(m);
    addDebris(m, new THREE.Vector3(dir.x + rand(-spread, spread), dir.y + rand(-1, 3), dir.z + rand(-spread, spread)), new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)), rand(2.5, 4));
  }
}
const FW_MATS = [0xFF4B4B, 0xFFC41F, 0x38D46A, 0x2E9BFF, 0xFF77C8, 0xFFFFFF].map(MB);
function fireworks(scene, p, n) {
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(box(.3, .3, .3), FW_MATS[i % FW_MATS.length]); m.position.copy(p); scene.add(m); const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(9, 17)); addDebris(m, v, new THREE.Vector3(3, 3, 0), rand(1.1, 1.8), { grav: 7, floor: -50 }); }
}
const COINGEO = (() => { const g = new THREE.CylinderGeometry(.9, .9, .2, 20); g.rotateX(Math.PI / 2); return g; })();
const COINMAT = new THREE.MeshLambertMaterial({ color: 0xFFC41F, emissive: 0x6A4A00 });
function coinBurst(scene, p, n) {
  for (let i = 0; i < Math.min(n, 14); i++) { const m = new THREE.Mesh(COINGEO, COINMAT); m.scale.setScalar(.6); m.position.copy(p); scene.add(m); addDebris(m, new THREE.Vector3(rand(-4, 4), rand(9, 15), rand(-4, 4)), new THREE.Vector3(0, rand(6, 12), 0), rand(1, 1.4), { floor: -5 }); }
}
const PUFF = new THREE.MeshLambertMaterial({ color: 0x55585F, transparent: true, opacity: .55 });
const PUFFGEO = new THREE.IcosahedronGeometry(.5, 0);
function puff(scene, p) { const m = new THREE.Mesh(PUFFGEO, PUFF); m.position.copy(p); scene.add(m); addDebris(m, new THREE.Vector3(rand(-.5, .5), 2.5, rand(-.5, .5)), new THREE.Vector3(1, 1, 0), 1.1, { grav: 0, grow: 1.4, floor: -9 }); }

function explodeCar(car, scene, power, bv) {
  bv = bv || { x: 0, z: 0 };
  car.root.updateMatrixWorld(true);
  const list = []; car.root.traverse(o => { if (o.isMesh) list.push(o); });
  list.forEach(m => { scene.attach(m); m.castShadow = true; addDebris(m, new THREE.Vector3(rand(-8, 8) * power + bv.x * .4, rand(5, 13) * power, rand(-8, 8) * power + bv.z * .4), new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), rand(3.5, 5)); });
  if (car.root.parent) car.root.parent.remove(car.root);
  const p = car.root.position.clone(); p.y += 1; sparks(scene, p, 24);
}
function ejectDriver(car, scene) {
  if (!car.driver) return;
  const d = car.driver; car.driver = null; scene.attach(d.g);
  d.legL.rotation.x = d.legR.rotation.x = 0; d.armL.rotation.x = d.armR.rotation.x = -2.8;
  d.g.rotation.x = d.g.rotation.z = 0;
  const a = rand(0, TAU);
  addDebris(d.g, new THREE.Vector3(Math.sin(a) * 5, 13, Math.cos(a) * 5), new THREE.Vector3(0, 7, 0), 3.2, { floor: 0, bounce: .2 });
}
function detachParts(car, scene, n, bv) {
  for (let k = 0; k < n; k++) {
    let pool = car.parts.filter(p => p.parent);
    if (!pool.length) pool = car.wheels.map(w => w.pivot).filter(p => p.parent);
    if (!pool.length) return;
    const p = pool[(Math.random() * pool.length) | 0]; scene.attach(p);
    addDebris(p, new THREE.Vector3(bv.x * .5 + rand(-5, 5), rand(5, 10), bv.z * .5 + rand(-5, 5)), new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)), rand(3, 4.5));
  }
}

/* ---------------- toast / coins ---------------- */
const toastEl = $('#toast');
function toast(t) { toastEl.textContent = t; toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show'); }
function refreshCoins() { $('#hudCoins').textContent = save.coins; $$('.js-coins').forEach(e => e.textContent = save.coins); }
function award(n, text, scene, pos) { save.coins += n; persist(); refreshCoins(); if (text) toast(text); if (scene && pos) coinBurst(scene, pos, n); sfx.cash(); }
let shake = 0;

/* ---------------- machines ---------------- */
class Machine {
  constructor(scene, x, z, rot) { this.S = scene; this.x = x; this.z = z; this.rot = rot || 0; this.g = new THREE.Group(); this.g.position.set(x, 0, z); this.g.rotation.y = this.rot; scene.add(this.g); this.state = 'idle'; this.t = 0; }
  local(px, pz) { const dx = px - this.x, dz = pz - this.z, c = Math.cos(this.rot), s = Math.sin(this.rot); return [dx * c - dz * s, dx * s + dz * c]; }
  world(lx, lz) { const c = Math.cos(this.rot), s = Math.sin(this.rot); return [this.x + lx * c + lz * s, this.z - lx * s + lz * c]; }
  aabb(lx0, lx1, lz0, lz1, top) {
    const pts = [[lx0, lz0], [lx1, lz0], [lx0, lz1], [lx1, lz1]].map(p => this.world(p[0], p[1]));
    return { kind: 'box', x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), z0: Math.min(...pts.map(p => p[1])), z1: Math.max(...pts.map(p => p[1])), top: top || 99, on: true };
  }
  go(s) { this.state = s; this.t = 0; }
}

class Crusher extends Machine {
  constructor(scene, x, z, rot) {
    super(scene, x, z, rot); const g = this.g;
    mesh(box(6.6, .3, 7.6), DSTEEL, 0, .15, 0, g);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => mesh(box(.9, 10.4, .9), YEL, a * 3.7, 5.2, b * 4.1, g));
    mesh(box(8.4, 1.2, 9.1), YEL, 0, 10.9, 0, g);
    this.head = new THREE.Group(); g.add(this.head);
    mesh(box(6.2, 1.4, 7.2), STEEL, 0, 0, 0, this.head); mesh(box(6.3, .45, 7.3), HAZ, 0, -.45, 0, this.head);
    this.rod = mesh(cyl(.45, 1), M(0xC9CED6), 0, 0, 0, g);
    this.headY = 8.6; this.setHead(8.6);
    const lb = label('CRUSHER', '#FFC41F', '#0E1117'); lb.position.set(0, 13.6, 0); g.add(lb);
    this.name = 'CRUSHED';
  }
  colliders() { return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => this.aabb(a * 3.7 - .5, a * 3.7 + .5, b * 4.1 - .5, b * 4.1 + .5)); }
  setHead(y) { this.headY = y; this.head.position.y = y; const top = 10.3, bot = y + .7; this.rod.scale.y = Math.max(.01, top - bot); this.rod.position.y = (top + bot) / 2; }
  inside(px, pz) { const [lx, lz] = this.local(px, pz); return Math.abs(lx) < 2.5 && Math.abs(lz) < 3.0; }
  load() { return { x: this.x, y: .3, z: this.z, r: this.rot }; }
  camView() { const [cx, cz] = this.world(11, 12); return { pos: new THREE.Vector3(cx, 8, cz), look: new THREE.Vector3(this.x, 3, this.z) }; }
  exit() { const [ex, ez] = this.world(0, 9); return { x: ex, z: ez }; }
  start(car, opts) {
    this.car = car; this.opts = opts || {}; this.go('grab');
    const r = car.root; this.from = { x: r.position.x, y: r.position.y, z: r.position.z, r: r.rotation.y };
    const a = this.rot, b = this.rot + Math.PI; const da = Math.abs(angLerp(r.rotation.y, a, 1) - r.rotation.y), db = Math.abs(angLerp(r.rotation.y, b, 1) - r.rotation.y);
    this.toR = da < db ? a : b; this.carTop = car.height + .3;
  }
  update(dt) {
    this.t += dt; const t = this.t, car = this.car;
    switch (this.state) {
      case 'grab': { const k = ease(Math.min(t / .45, 1)); const r = car.root; r.position.set(lerp(this.from.x, this.x, k), lerp(this.from.y, .3, k), lerp(this.from.z, this.z, k)); r.rotation.y = angLerp(this.from.r, this.toR, k); if (t >= .45) this.go('down'); break; }
      case 'down': this.setHead(lerp(8.6, this.carTop + .7, ease(Math.min(t / .7, 1)))); if (t >= .7) { this.go('slam'); sfx.crunch(1.2); shake = 1; sparks(this.S, new THREE.Vector3(this.x, 1.2, this.z), 30); detachParts(car, this.S, 3, { x: 0, z: 0 }); } break;
      case 'slam': { const k = Math.min(t / .15, 1); this.setHead(lerp(this.carTop + .7, 1.35, k)); car.root.scale.set(1 + .15 * k, 1 - .82 * k, 1 + .08 * k); if (t >= .15) { this.go('hold'); chunks(this.S, new THREE.Vector3(this.x, .8, this.z), new THREE.Vector3(0, 6, 0), [car.def.color, car.def.accent, 0x23262D], 14, 7); } break; }
      case 'hold': if (t >= .6) { this.go('up'); this.opts.onDone && this.opts.onDone(); } break;
      case 'up': this.setHead(lerp(1.35, 8.6, ease(Math.min(t / 1.1, 1)))); if (t >= 1.1) {
          const [fx, fz] = this.world(1, 0); const r = car.root;
          addDebris(r, new THREE.Vector3((fx - this.x) * 9, 9, (fz - this.z) * 9), new THREE.Vector3(rand(-3, 3), rand(-2, 2), 6), 3.5, { floor: .1 });
          this.car = null; this.go('cool'); sfx.thud();
        } break;
      case 'cool': if (t >= .4) this.go('idle'); break;
    }
  }
}

const beltTex = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#26292F'; x.fillRect(0, 0, w, h); x.fillStyle = '#4A4F59'; x.fillRect(0, 0, w, 10); x.fillRect(0, 32, w, 10); });
beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping; beltTex.repeat.set(1, 5);
class Shredder extends Machine {
  constructor(scene, x, z, rot) {
    super(scene, x, z, rot); const g = this.g;
    mesh(box(7.4, 6, 6), M(0x3B6E8F), 0, 3, 0, g);
    mesh(box(7.8, .7, 6.4), HAZ, 0, 6.2, 0, g);
    mesh(box(5, 3, .2), MB(0x050608), 0, 1.7, 3.0, g);
    this.rollers = [];
    [2.9, .45].forEach((y, i) => { const r = new THREE.Group(); r.position.set(0, y, 3.2); g.add(r); const c = mesh(cyl(.38, 4.8), M(0x9AA1AD), 0, 0, 0, r); c.rotation.z = Math.PI / 2; for (let k = 0; k < 12; k++) { const tooth = mesh(box(.3, .9, .3), M(0xC9CED6), -2.1 + (k % 6) * .84, 0, 0, r); tooth.rotation.x = (k < 6 ? 0 : Math.PI / 2); } r.userData.dir = i ? 1 : -1; this.rollers.push(r); });
    const ch = mesh(box(1.6, 1.6, 4.2), M(0x2E5670), 0, 7.4, -3.4, g); ch.rotation.x = -.55;
    this.belt = new THREE.MeshLambertMaterial({ map: beltTex });
    mesh(box(4.4, .3, 10), this.belt, 0, .15, 8.2, g);
    [-1, 1].forEach(s => mesh(box(.3, .6, 10), YEL, s * 2.35, .3, 8.2, g));
    const lb = label('SHREDDER', '#FF5A1F', '#FFFFFF'); lb.position.set(0, 10, 0); g.add(lb);
    this.spin = 1;
  }
  colliders() { return [this.aabb(-3.7, 3.7, -3, 3)]; }
  inside(px, pz) { const [lx, lz] = this.local(px, pz); return Math.abs(lx) < 2.2 && lz > 4.5 && lz < 12.8; }
  load() { const [wx, wz] = this.world(0, 11); return { x: wx, y: .3, z: wz, r: this.rot + Math.PI }; }
  camView() { const [cx, cz] = this.world(10, 17); const [lx, lz] = this.world(0, 5); return { pos: new THREE.Vector3(cx, 8, cz), look: new THREE.Vector3(lx, 2.5, lz) }; }
  exit() { const [ex, ez] = this.world(0, 18); return { x: ex, z: ez }; }
  start(car, opts) {
    this.car = car; this.opts = opts || {}; this.go('align');
    const r = car.root; const [lx, lz] = this.local(r.position.x, r.position.z);
    this.from = { lx, lz, y: r.position.y, r: r.rotation.y }; this.lz = Math.max(lz, 4.5); this.emit = 0;
  }
  place(lx, lz, y) { const [wx, wz] = this.world(lx, lz); this.car.root.position.set(wx, y, wz); }
  update(dt) {
    this.t += dt; const t = this.t, car = this.car;
    const fast = this.state === 'shred' || this.state === 'spit';
    this.spin = lerp(this.spin, fast ? 12 : 1.5, dt * 3);
    this.rollers.forEach(r => r.rotation.x += r.userData.dir * this.spin * dt);
    beltTex.offset.y += dt * (this.state === 'feed' || this.state === 'shred' ? 1.2 : .25);
    switch (this.state) {
      case 'align': { const k = ease(Math.min(t / .35, 1)); this.place(lerp(this.from.lx, 0, k), this.from.lz, lerp(this.from.y, .3, k)); car.root.rotation.y = angLerp(this.from.r, this.rot + Math.PI, k); if (t >= .35) { this.lz = this.from.lz; this.go('feed'); } break; }
      case 'feed': this.lz -= dt * 4; this.place(0, this.lz, .3); if (this.lz - car.def.len / 2 <= 3.3) { this.go('shred'); sfx.grind(2.4); } break;
      case 'shred': {
        this.lz -= dt * 2.6; this.place(rand(-.08, .08), this.lz, .3 + rand(0, .08));
        this.emit -= dt; if (this.emit <= 0) { this.emit = .05; this.spray([car.def.color, car.def.accent, 0x23262D, 0x777C86]); }
        if (t % .3 < dt) shake = Math.max(shake, .35);
        if (this.lz + car.def.len / 2 < 2.6) { if (car.root.parent) car.root.parent.remove(car.root); this.colors = [car.def.color, car.def.accent]; this.car = null; this.go('spit'); }
        break;
      }
      case 'spit': this.emit -= dt; if (this.emit <= 0) { this.emit = .06; this.spray(this.colors.concat([0x23262D])); } if (t >= .6) { this.go('cool'); this.opts.onDone && this.opts.onDone(); } break;
      case 'cool': if (t >= .6) this.go('idle'); break;
    }
  }
  spray(colors) {
    const [ex, ez] = this.world(0, -5.4); const [dx, dz] = this.world(0, -1);
    chunks(this.S, new THREE.Vector3(ex, 8.6, ez), new THREE.Vector3((dx - this.x) * 7, 5, (dz - this.z) * 7), colors, 2, 2);
  }
}

class DropTower extends Machine {
  constructor(scene, x, z) {
    super(scene, x, z, 0); const g = this.g;
    mesh(box(7.4, .5, 7.4), DSTEEL, 0, .25, 0, g);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) mesh(cone(.32, 1.3), M(0xB8BEC8), -2.6 + i * 1.3, 1.15, -2.6 + j * 1.3, g);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => mesh(box(.7, 16, .7), RED, a * 3.9, 8, b * 3.9, g));
    mesh(box(8.8, 1, 8.8), RED, 0, 16.3, 0, g);
    this.mag = new THREE.Group(); g.add(this.mag); this.mag.position.y = 13.6;
    mesh(cyl(1.5, .7, 20), M(0x2A2D33), 0, 0, 0, this.mag); mesh(cyl(1.52, .25, 20), RED, 0, 0, 0, this.mag);
    mesh(cyl(.08, 3), M(0x111111), 0, 1.6, 0, this.mag);
    const lb = label('DROP TOWER', '#E8302A', '#FFFFFF'); lb.position.set(0, 18.2, 0); g.add(lb);
  }
  load(car) { return { x: this.x, y: 13.2 - car.height, z: this.z, r: 0 }; }
  start(car, opts) { this.car = car; this.opts = opts || {}; this.go('hold'); this.v = 0; }
  update(dt) {
    this.t += dt; const t = this.t, car = this.car;
    switch (this.state) {
      case 'hold': car.root.position.set(this.x, 13.2 - car.height + Math.sin(t * 22) * .04, this.z); if (t >= .8) { this.go('fall'); sfx.clang(); } break;
      case 'fall': this.v += 34 * dt; car.root.position.y -= this.v * dt; car.root.rotation.x += dt * .5; if (car.root.position.y <= 1.2) {
          explodeCar(car, this.S, 1.4); sfx.crunch(1.3); sfx.clang(); shake = 1; this.car = null; this.go('cool'); this.opts.onDone && this.opts.onDone();
        } break;
      case 'cool': if (t >= 1.2) this.go('idle'); break;
    }
  }
}

class Hammer extends Machine {
  constructor(scene, x, z) {
    super(scene, x, z, 0); const g = this.g;
    mesh(box(6, .9, 6), DSTEEL, 0, .45, 0, g);
    mesh(box(1.6, 5.2, 1.6), M(0x2E7D32), 0, 2.6, -7.2, g);
    this.arm = new THREE.Group(); this.arm.position.set(0, 4.6, -7.2); g.add(this.arm);
    mesh(box(.7, .7, 7.6), M(0x8A5A2B), 0, 0, 3.6, this.arm);
    mesh(box(3.8, 2.6, 3.2), M(0x4A4F59), 0, -.6, 7.2, this.arm);
    mesh(box(3.9, .5, 3.3), HAZ, 0, -1.7, 7.2, this.arm);
    this.setA(-1.0);
    const lb = label('MEGA HAMMER', '#38D46A', '#0E1117'); lb.position.set(0, 12, 0); g.add(lb);
    this.name = 'BONKED';
  }
  setA(a) { this.arm.rotation.x = a; }
  load() { return { x: this.x, y: .9, z: this.z, r: Math.PI / 2 }; }
  start(car, opts) { this.car = car; this.opts = opts || {}; this.go('wind'); }
  update(dt) {
    this.t += dt; const t = this.t, car = this.car;
    switch (this.state) {
      case 'wind': this.setA(lerp(-1.0, -1.35, ease(Math.min(t / .5, 1)))); if (t >= .6) this.go('slam1'); break;
      case 'slam1': { const k = Math.min(t / .14, 1); this.setA(lerp(-1.35, .08, k * k)); if (k >= 1) { sfx.crunch(1); sfx.clang(); shake = .9; car.root.scale.set(1.12, clamp(1.2 / car.height, .25, 1), 1.05); sparks(this.S, new THREE.Vector3(this.x, 2, this.z), 24); detachParts(car, this.S, 2, { x: 0, z: 0 }); this.go('lift'); } break; }
      case 'lift': this.setA(lerp(.08, -1.1, ease(Math.min(t / .6, 1)))); if (t >= .7) this.go('slam2'); break;
      case 'slam2': { const k = Math.min(t / .12, 1); this.setA(lerp(-1.1, .24, k * k)); if (k >= 1) { explodeCar(car, this.S, 1.1); sfx.crunch(1.3); shake = 1.1; this.car = null; this.go('reset'); this.opts.onDone && this.opts.onDone(); } break; }
      case 'reset': if (t > .4) this.setA(lerp(.24, -1.0, ease(Math.min((t - .4) / .9, 1)))); if (t >= 1.4) this.go('idle'); break;
    }
  }
}

class Saw extends Machine {
  constructor(scene, x, z) {
    super(scene, x, z, 0); const g = this.g;
    mesh(box(6.4, .6, 7.4), DSTEEL, 0, .3, 0, g);
    [-1, 1].forEach(s => mesh(box(.8, 13, .8), M(0x1F6FEB), s * 3.8, 6.5, 0, g));
    mesh(box(8.4, 1, 1.4), M(0x1F6FEB), 0, 13.2, 0, g);
    this.holder = new THREE.Group(); g.add(this.holder); this.holder.position.y = 9.6;
    mesh(box(1.1, 1.2, 1.1), M(0x30353F), 0, 0, 0, this.holder);
    mesh(cyl(.22, 6), M(0xC9CED6), 0, 3, 0, this.holder);
    this.blade = new THREE.Group(); this.holder.add(this.blade);
    const disc = new THREE.CylinderGeometry(2.8, 2.8, .16, 36); disc.rotateX(Math.PI / 2);
    mesh(disc, M(0xC9CED6), 0, 0, 0, this.blade);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; const tth = mesh(box(.42, .42, .17), M(0x7A808C), Math.cos(a) * 2.85, Math.sin(a) * 2.85, 0, this.blade); tth.rotation.z = a + .5; }
    mesh(cyl(.5, .3), RED, 0, 0, 0, this.blade).rotation.x = Math.PI / 2;
    this.spin = 2;
    const lb = label('SPIN SAW', '#2E9BFF', '#FFFFFF'); lb.position.set(0, 16, 0); g.add(lb);
    this.name = 'SLICED';
  }
  load() { return { x: this.x, y: .6, z: this.z, r: 0 }; }
  start(car, opts) { this.car = car; this.opts = opts || {}; this.go('spinup'); }
  update(dt) {
    this.t += dt; const t = this.t, car = this.car;
    this.spin = lerp(this.spin, this.state === 'idle' || this.state === 'up' ? 2 : 26, dt * 3);
    this.blade.rotation.z -= this.spin * dt;
    switch (this.state) {
      case 'spinup': if (t >= .6) { this.go('cut'); sfx.grind(1.7); } break;
      case 'cut': {
        const y = lerp(9.6, 3.5, Math.min(t / 1.6, 1)); this.holder.position.y = y;
        const bottom = y - 2.9; if (bottom < .6 + car.height) { sparks(this.S, new THREE.Vector3(this.x, Math.max(bottom, .8), this.z + rand(-.3, .3)), 3); shake = Math.max(shake, .25); car.root.position.x = this.x + rand(-.05, .05); }
        if (t >= 1.6) { this.split(car); this.car = null; this.go('up'); this.opts.onDone && this.opts.onDone(); }
        break;
      }
      case 'up': this.holder.position.y = lerp(3.5, 9.6, ease(Math.min(t / 1.2, 1))); if (t >= 1.3) this.go('idle'); break;
    }
  }
  split(car) {
    const c = car.chassis;
    if (c && c.parent) {
      const p = c.parameters || c.geometry.parameters, half = p.depth / 2;
      [-1, 1].forEach(s => { const h = mesh(box(p.width, p.height, half), car.mats, c.position.x, c.position.y, c.position.z + s * half / 2, c.parent); });
      c.parent.remove(c);
    }
    car.root.updateMatrixWorld(true);
    const list = []; car.root.traverse(o => { if (o.isMesh) list.push(o); });
    const wp = new THREE.Vector3();
    list.forEach(m => { m.getWorldPosition(wp); const side = wp.z >= this.z ? 1 : -1; this.S.attach(m); addDebris(m, new THREE.Vector3(rand(-1.5, 1.5), rand(5, 8), side * rand(7, 11)), new THREE.Vector3(side * rand(2, 5), rand(-1, 1), rand(-1, 1)), rand(3.5, 4.5)); });
    if (car.root.parent) car.root.parent.remove(car.root);
    sparks(this.S, new THREE.Vector3(this.x, 1.5, this.z), 30); sfx.crunch(1.1); shake = 1;
  }
}

class RocketPad extends Machine {
  constructor(scene, x, z) {
    super(scene, x, z, 0); const g = this.g;
    mesh(cyl(3.6, 1, 24), DSTEEL, 0, .5, 0, g);
    const ring = mesh(new THREE.TorusGeometry(3.6, .18, 8, 32), YEL, 0, 1.0, 0, g); ring.rotation.x = Math.PI / 2;
    mesh(box(.6, 12, .6), M(0xF0F0F0), -5.2, 6, 0, g); [3, 6, 9, 12].forEach(y => mesh(box(2.2, .3, .3), RED, -4.2, y, 0, g));
    this.plat = new THREE.Group(); g.add(this.plat); this.plat.position.y = 1.0;
    mesh(box(4.6, .4, 5.6), RED, 0, .2, 0, this.plat);
    this.flames = [];
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
      mesh(cyl(.45, 1.0), M(0x30353F), sx * 1.4, -.3, sz * 1.8, this.plat);
      const f = mesh(cone(.42, 2.2), FLAME, sx * 1.4, -1.9, sz * 1.8, this.plat); f.rotation.x = Math.PI; f.castShadow = false; f.visible = false; this.flames.push(f);
    }));
    const lb = label('ROCKET LAUNCH', '#2E9BFF', '#FFFFFF'); lb.position.set(0, 15, 0); g.add(lb);
    this.name = 'KABOOM';
  }
  load() { return { x: this.x, y: 1.4, z: this.z, r: 0 }; }
  start(car, opts) { this.car = car; this.opts = opts || {}; this.go('count'); this.v = 0; this.pt = 0; }
  fl(on, big) { this.flames.forEach(f => { f.visible = on; if (on) f.scale.set(1, (big ? 1.2 : .5) + Math.random() * .6, 1); }); }
  smoke(dt) { this.pt -= dt; if (this.pt <= 0) { this.pt = .06; puff(this.S, new THREE.Vector3(this.x + rand(-2.5, 2.5), this.plat.position.y - 1.5, this.z + rand(-2.5, 2.5))); } }
  update(dt) {
    this.t += dt; const t = this.t, car = this.car;
    switch (this.state) {
      case 'count': this.smoke(dt); this.fl(t > .6, false); if (t >= 1.3) { this.go('rise'); hiss(260, .6, .6, 2.2); tone('sawtooth', 60, 200, .15, 2); } break;
      case 'rise': this.v += 16 * dt; this.plat.position.y += this.v * dt; car.root.position.y = this.plat.position.y + .4; this.fl(true, true); this.smoke(dt); shake = Math.max(shake, .2);
        if (this.plat.position.y >= 15) {
          const p = car.root.position.clone(); p.y += 1; explodeCar(car, this.S, 1.6); fireworks(this.S, p, 70); sfx.crunch(1.3); tone('sine', 70, 30, .9, .8); shake = 1;
          this.car = null; this.go('land'); this.opts.onDone && this.opts.onDone();
        } break;
      case 'land': this.plat.position.y = Math.max(1.0, this.plat.position.y - dt * 8); this.fl(true, false); if (this.plat.position.y <= 1.0) { this.fl(false); this.go('cool'); } break;
      case 'cool': if (t >= .5) this.go('idle'); break;
    }
  }
}

/* ================= DRIVE WORLD ================= */
let D = { built: false, colliders: [], coins: [], ramps: [] };
const MAPS = {};
const P = { obj: null, x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, h: 0, steer: 0, hp: 100, grounded: true, busy: false, respawnT: 0, smokeT: 0, focus: null, hitCd: 0, look: new THREE.Vector3() };
const RW = 7;
function trackSamples(ctrl) {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'catmullrom', .5);
  const N = 480, raw = curve.getSpacedPoints(N), T = [];
  for (let i = 0; i < N; i++) { const a = raw[(i - 1 + N) % N], b = raw[(i + 1) % N]; let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz); tx /= l; tz /= l; T.push({ x: raw[i].x, z: raw[i].z, tx, tz, nx: -tz, nz: tx }); }
  return T;
}
const MAP_DEFS = {
  scrap: {
    name: 'Scrapyard Loop', blurb: 'Junk piles, the crusher, the shredder, a wrecking ball and a brick wall.',
    sky: 0xA9DCF7, ground: '#CDB07A', speck: ['rgba(120,90,50,.2)', 'rgba(255,240,210,.2)'], road: 0x3B3F48, curb: [0xE8302A, 0xF4F4F4], dash: 0xFFD54A, wall: 0x9AA0A8,
    ctrl: [[0, -125], [70, -118], [125, -80], [135, -10], [110, 45], [135, 100], [80, 135], [10, 120], [-50, 140], [-115, 115], [-138, 40], [-120, -40], [-75, -105]],
    ramps: [60, 150, 255, 330, 420], big: [3],
    dots: [[45, -55, '#FFC41F', 'C'], [-60, 10, '#FF5A1F', 'S'], [22, 62, '#E8A07A', 'W'], [{ t: 205 }, null, '#C9CED6', 'B']],
    keepOut: [[45, -55, 16], [-60, 10, 20], [-45, 10, 12], [22, 62, 18], [22, 45, 10]],
    setup(S, T) {
      D.crusher = new Crusher(S, 45, -55, 0);
      D.shredder = new Shredder(S, -60, 10, Math.PI / 2);
      D.machines = [D.crusher, D.shredder];
      D.captors = [{ m: D.crusher, base: 25 }, { m: D.shredder, base: 30 }];
      const wall = new CrashWall(S, 22, 62), ball = new WreckBall(S, T[205]);
      D.extras = [wall, ball];
      D.colliders.push(...D.crusher.colliders(), ...D.shredder.colliders(), wall.collider, ...ball.colliders());
      for (let i = 0; i < 12; i++) addCoin(-35 + (i % 4) * 3, 1.3, 6 + ((i / 4) | 0) * 4, 1);
    },
    decor: 'junk',
  },
  canyon: {
    name: 'Red Rock Canyon', blurb: 'Big jumps, TNT barrels, a spinning smasher and tall red rocks.',
    sky: 0xF7C89B, ground: '#D9894E', speck: ['rgba(140,60,20,.22)', 'rgba(255,220,170,.22)'], road: 0x6B5040, curb: [0xFF7A1A, 0xFFF3DD], dash: 0xFFFFFF, wall: 0xB5653A,
    ctrl: [[0, -150], [90, -140], [150, -60], [100, 0], [150, 70], [110, 145], [20, 110], [-40, 150], [-120, 130], [-150, 40], [-90, -10], [-150, -80], [-90, -140]],
    ramps: [40, 110, 190, 270, 350, 430], big: [1, 4],
    dots: [[-30, 50, '#FFC41F', 'C'], [40, -60, '#FF5A1F', 'S'], [-35, -45, '#E8A07A', 'W'], [{ t: 150 }, null, '#FF4B4B', 'X'], [{ t: 300 }, null, '#C9CED6', 'B'], [0, 10, '#E8302A', 'T']],
    keepOut: [[-30, 50, 16], [40, -60, 20], [40, -72, 12], [-35, -45, 18], [-35, -62, 10], [0, 10, 16]],
    setup(S, T) {
      D.crusher = new Crusher(S, -30, 50, 0);
      D.shredder = new Shredder(S, 40, -60, Math.PI);
      D.machines = [D.crusher, D.shredder];
      D.captors = [{ m: D.crusher, base: 25 }, { m: D.shredder, base: 30 }];
      const wall = new CrashWall(S, -35, -45), ball = new WreckBall(S, T[300]), spin = new Spinner(S, T[150]);
      D.extras = [wall, ball, spin];
      D.colliders.push(...D.crusher.colliders(), ...D.shredder.colliders(), wall.collider, ...ball.colliders(), spin.collider);
      const tnt = (x, z) => { const b = new TNT(S, x, z); D.extras.push(b); D.colliders.push(b.col); };
      [30, 230, 395].forEach((i, k) => { const p = T[i], s = k % 2 ? 1 : -1; for (let j = 0; j < 3; j++) tnt(p.x + p.nx * s * (2.5 + j * .1) + p.tx * j * 2.2, p.z + p.nz * s * (2.5 + j * .1) + p.tz * j * 2.2); });
      for (let i = 0; i < 9; i++) tnt(-4 + (i % 3) * 4, 6 + ((i / 3) | 0) * 4);
      for (let i = 0; i < 10; i++) addCoin(-8 + i * 1.8, 1.3, -2, 1);
    },
    decor: 'canyon',
  },
};

function buildDrive(id) {
  const M_ = MAP_DEFS[id];
  D = { built: false, colliders: [], coins: [], ramps: [], id, def: M_, extras: [], machines: [], captors: [] }; MAPS[id] = D;
  const S = new THREE.Scene(); D.S = S;
  S.background = new THREE.Color(M_.sky); S.fog = new THREE.Fog(M_.sky, 150, 440);
  S.add(new THREE.HemisphereLight(0xEAF6FF, 0x9C7A4C, .85));
  const sun = new THREE.DirectionalLight(0xFFF3DD, .75); sun.castShadow = true; sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 }); S.add(sun); S.add(sun.target); D.sun = sun;

  const gtex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = M_.ground; x.fillRect(0, 0, w, h); const r = seeded(3); for (let i = 0; i < 1500; i++) { x.fillStyle = M_.speck[r() < .5 ? 0 : 1]; x.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); } });
  gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping; gtex.repeat.set(70, 70);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ map: gtex })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);

  // track
  const T = trackSamples(M_.ctrl), N = T.length; D.T = T;
  const pos = [], idx = [];
  T.forEach(p => pos.push(p.x + p.nx * RW, .04, p.z + p.nz * RW, p.x - p.nx * RW, .04, p.z - p.nz * RW));
  for (let i = 0; i < N; i++) { const a = i * 2, b = a + 1, c = ((i + 1) % N) * 2, d = c + 1; idx.push(a, c, b, b, c, d); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, M(M_.road)); road.receiveShadow = true; S.add(road);
  const dummy = new THREE.Object3D();
  const curbs = new THREE.InstancedMesh(box(1.1, .22, 2.1), new THREE.MeshLambertMaterial({ color: 0xFFFFFF }), N * 2);
  const cR = new THREE.Color(M_.curb[0]), cW = new THREE.Color(M_.curb[1]);
  T.forEach((p, i) => [1, -1].forEach((s, j) => { dummy.position.set(p.x + p.nx * (RW + .5) * s, .11, p.z + p.nz * (RW + .5) * s); dummy.rotation.set(0, Math.atan2(p.tx, p.tz), 0); dummy.updateMatrix(); curbs.setMatrixAt(i * 2 + j, dummy.matrix); curbs.setColorAt(i * 2 + j, (i >> 1) % 2 ? cR : cW); }));
  curbs.receiveShadow = true; S.add(curbs);
  const dash = new THREE.InstancedMesh(box(.35, .05, 2.2), MB(M_.dash), Math.ceil(N / 6)); let di = 0;
  for (let i = 0; i < N; i += 6) { const p = T[i]; dummy.position.set(p.x, .07, p.z); dummy.rotation.set(0, Math.atan2(p.tx, p.tz), 0); dummy.updateMatrix(); dash.setMatrixAt(di++, dummy.matrix); } dash.count = di; S.add(dash);
  const ck = canvasTex(128, 32, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); } });
  const start = mesh(box(RW * 2, .05, 2.4), new THREE.MeshLambertMaterial({ map: ck }), T[4].x, .08, T[4].z, S); start.rotation.y = Math.atan2(T[4].tx, T[4].tz);

  // ramps
  M_.ramps.forEach((i, n) => {
    const p = T[i], th = Math.atan2(p.tx, p.tz), big = M_.big.includes(n), L = big ? 11 : 9, W = 8, H = big ? 4.2 : 2.4;
    D.ramps.push({ ox: p.x, oz: p.z, s: Math.sin(th), c: Math.cos(th), L, W, H });
    const v = [-W / 2, 0, 0, W / 2, 0, 0, W / 2, H, L, -W / 2, 0, 0, W / 2, H, L, -W / 2, H, L,
      -W / 2, 0, L, -W / 2, H, L, W / 2, H, L, -W / 2, 0, L, W / 2, H, L, W / 2, 0, L,
      -W / 2, 0, 0, -W / 2, H, L, -W / 2, 0, L, W / 2, 0, 0, W / 2, 0, L, W / 2, H, L];
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gg.computeVertexNormals();
    const m = new THREE.Mesh(gg, M(0xFF5A1F, { side: THREE.DoubleSide })); m.position.set(p.x, 0, p.z); m.rotation.y = th; m.castShadow = m.receiveShadow = true; S.add(m);
    const st = mesh(box(W, .06, 1.2), HAZ, 0, 0, 0); st.position.set(p.x + p.tx * (L - .6), H + .04, p.z + p.tz * (L - .6)); st.rotation.set(Math.atan2(H, L), th, 0, 'YXZ'); S.add(st);
    for (let k = 0; k < 3; k++) addCoin(p.x + p.tx * (L + 7 + k * 4), H + 3.5 - k * .5, p.z + p.tz * (L + 7 + k * 4), 5);
  });
  const r = seeded(id === 'scrap' ? 11 : 23);
  for (let i = 10; i < N; i += 9) { const p = T[i]; if (D.ramps.some(rp => Math.hypot(rp.ox - p.x, rp.oz - p.z) < 14)) continue; const off = (r() - .5) * 8; addCoin(p.x + p.nx * off, 1.3, p.z + p.nz * off, 1); }

  M_.setup(S, T);

  // decor
  const distTrack = (x, z) => { let m = 1e9; for (const p of T) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(m); };
  const free = (x, z, rr) => distTrack(x, z) > RW + rr + 3 && M_.keepOut.every(k => Math.hypot(k[0] - x, k[1] - z) > k[2] + rr);
  if (M_.decor === 'junk') {
    const junkCols = [0xE8302A, 0x1F6FEB, 0x7BD23B, 0xFFC41F, 0x9C6ADE, 0xEE8833, 0x8A9099, 0x26C6DA];
    for (let n = 0, tries = 0; n < 34 && tries < 600; tries++) {
      const x = (r() - .5) * 440, z = (r() - .5) * 440; if (!free(x, z, 4)) continue; n++;
      const k = 2 + ((r() * 4) | 0);
      for (let j = 0; j < k; j++) { const m = mesh(box(4.2, .6, 2.1), M(junkCols[(r() * junkCols.length) | 0]), x + (r() - .5), .3 + j * .62, z + (r() - .5), S); m.rotation.y = r() * TAU; }
      D.colliders.push({ kind: 'circ', x, z, r: 2.6, top: k * .62 });
    }
    for (let n = 0, tries = 0; n < 26 && tries < 400; tries++) {
      const x = (r() - .5) * 440, z = (r() - .5) * 440; if (!free(x, z, 1.4)) continue; n++;
      const k = 2 + ((r() * 3) | 0); for (let j = 0; j < k; j++) mesh(cyl(1, .5), M(0x1A1A1E), x, .25 + j * .5, z, S);
      D.colliders.push({ kind: 'circ', x, z, r: 1.1, top: k * .5 });
    }
    for (let n = 0, tries = 0; n < 70 && tries < 800; tries++) {
      const x = (r() - .5) * 470, z = (r() - .5) * 470; if (Math.hypot(x, z) < 150 || !free(x, z, 2)) continue; n++;
      mesh(cyl(.4, 2.4), M(0x7A5230), x, 1.2, z, S); const c = mesh(cone(2.4, 5.5), M(0x3D8C40), x, 4.8, z, S); c.scale.setScalar(.8 + r() * .5);
      D.colliders.push({ kind: 'circ', x, z, r: .9, top: 99 });
    }
  } else {
    const rock = [M(0xB5532E), M(0xC9683A), M(0xA0462A)];
    for (let n = 0, tries = 0; n < 30 && tries < 700; tries++) {
      const sz = 5 + r() * 9, x = (r() - .5) * 450, z = (r() - .5) * 450; if (!free(x, z, sz * .6)) continue; n++;
      const hgt = 6 + r() * 16; let y = 0, w = sz;
      for (let j = 0; j < 3; j++) { const hh = hgt / 3; const m = mesh(box(w, hh, w * (.8 + r() * .4)), rock[(j + n) % 3], x, y + hh / 2, z, S); m.rotation.y = r() * TAU; y += hh; w *= .78; }
      D.colliders.push({ kind: 'circ', x, z, r: sz * .55, top: 99 });
    }
    const cac = M(0x3E8E41);
    for (let n = 0, tries = 0; n < 50 && tries < 700; tries++) {
      const x = (r() - .5) * 460, z = (r() - .5) * 460; if (!free(x, z, 1.5)) continue; n++;
      mesh(cyl(.55, 4.2), cac, x, 2.1, z, S);
      [-1, 1].forEach(sd => { if (r() < .7) { const hy = 1.5 + r() * 1.5; mesh(box(1.2, .7, .7), cac, x + sd * .9, hy, z, S); mesh(cyl(.4, 1.6), cac, x + sd * 1.4, hy + .8, z, S); } });
      D.colliders.push({ kind: 'circ', x, z, r: .8, top: 99 });
    }
  }
  const B = 240;
  [[0, -B, 2 * B, 2], [0, B, 2 * B, 2], [-B, 0, 2, 2 * B], [B, 0, 2, 2 * B]].forEach(([x, z, w, d]) => { mesh(box(w, 3, d), M(M_.wall), x, 1.5, z, S); D.colliders.push({ kind: 'box', x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: 99, on: true }); });

  const mm = document.createElement('canvas'); mm.width = mm.height = 280;
  drawMap(mm, M_, T, false);
  D.mmBase = mm; D.mmCtx = $('#minimap').getContext('2d'); D.toMap = (wx, wz) => [140 + wx * 280 / 500, 140 + wz * 280 / 500];
  D.built = true;
  return D;
}
const mapTracks = {};
function drawMap(cv, M_, T, preview) {
  const x = cv.getContext('2d'), W = cv.width, k = W / 500;
  const toMap = (wx, wz) => [W / 2 + wx * k, W / 2 + wz * k];
  if (preview) { x.fillStyle = M_.ground; x.fillRect(0, 0, W, W); x.fillStyle = hex(M_.sky); x.globalAlpha = .25; x.fillRect(0, 0, W, W); x.globalAlpha = 1; }
  x.lineWidth = 9 * W / 280; x.strokeStyle = preview ? hex(M_.road) : '#596071'; x.lineJoin = 'round'; x.beginPath(); T.forEach((p, i) => { const [a, b] = toMap(p.x, p.z); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke();
  const sz = 16 * W / 280;
  M_.dots.forEach(([dx, dz, c, t]) => {
    if (typeof dx === 'object') { const p = T[dx.t]; dx = p.x; dz = p.z; }
    const [a, b] = toMap(dx, dz); x.fillStyle = c; x.fillRect(a - sz / 2, b - sz / 2, sz, sz); x.fillStyle = '#000'; x.font = 'bold ' + Math.round(12 * W / 280) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a, b + 1);
  });
}
function addCoin(x, y, z, val) {
  const m = new THREE.Mesh(COINGEO, COINMAT); m.position.set(x, y, z); m.scale.setScalar(val > 1 ? 1.5 : 1); m.castShadow = true; D.S.add(m);
  D.coins.push({ m, x, y, z, val, t: 0, on: true });
}
function groundH(x, z) {
  let h = 0;
  for (const r of D.ramps) { const dx = x - r.ox, dz = z - r.oz, u = dx * r.s + dz * r.c, v = dx * r.c - dz * r.s; if (u > 0 && u < r.L && Math.abs(v) < r.W / 2) h = Math.max(h, u / r.L * r.H); }
  return h;
}
function nearestSample(x, z) { let best = 0, bd = 1e12; D.T.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }); return { i: best, d: Math.sqrt(bd) }; }

class CrashWall {
  constructor(S, x, z) {
    this.S = S; this.x = x; this.z = z; this.bricks = []; this.broken = 0;
    const bm = [M(0xB5523B), M(0xC9654B)];
    for (let row = 0; row < 5; row++) for (let i = 0; i < 7; i++) {
      const off = row % 2 ? 1 : 0; const bx = x - 7 + 1 + i * 2 + (off ? .5 : 0) - .25; const m = mesh(box(1.95, 1, 1.1), bm[(i + row) % 2], bx, .5 + row * 1.02, z, S);
      this.bricks.push({ m, p: m.position.clone(), v: new THREE.Vector3(), av: new THREE.Vector3(), live: false });
    }
    mesh(box(1, 6, 1.4), M(0x8A9099), x - 7.7, 3, z, S); mesh(box(1, 6, 1.4), M(0x8A9099), x + 7.7, 3, z, S);
    const lb = label('CRASH WALL', '#E8A07A', '#0E1117'); lb.position.set(x, 8.5, z); S.add(lb);
    const runway = mesh(box(10, .05, 26), HAZ, x, .03, z - 15, S); runway.receiveShadow = true; runway.castShadow = false;
    this.collider = { kind: 'box', x0: x - 7.2, x1: x + 7.2, z0: z - .6, z1: z + .6, top: 5, on: true, onHit: (imp, nx, nz) => this.hit(imp, nx, nz) };
  }
  hit(imp, nx, nz) {
    if (imp < 9) return false;
    this.collider.on = false; this.broken = 6;
    this.bricks.forEach(b => { b.live = true; const k = clamp(1.4 - Math.abs(b.m.position.x - P.x) / 8, .2, 1.4); b.v.set(-nx * imp * .6 * k + rand(-3, 3), rand(3, 9) * k, -nz * imp * .6 * k + rand(-3, 3)); b.av.set(rand(-6, 6), rand(-6, 6), rand(-6, 6)); });
    const n = Math.round(imp * .9 * P.obj.def.mult);
    award(n, 'BRICK BLAST! +' + n, D.S, new THREE.Vector3(P.x, 3, P.z)); sfx.crunch(1.2); shake = .9;
    damage(imp * .9, { x: P.vx, z: P.vz });
    return 'pass';
  }
  update(dt) {
    if (!this.broken) return;
    this.bricks.forEach(b => { if (!b.live) return; b.v.y -= 26 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.av.x * dt; b.m.rotation.z += b.av.z * dt; if (b.m.position.y < .5) { b.m.position.y = .5; b.v.multiplyScalar(.5); b.v.y = Math.abs(b.v.y) * .3; b.av.multiplyScalar(.5); } });
    this.broken -= dt;
    if (this.broken <= 0) {
      if (Math.abs(P.z - this.z) < 3 && Math.abs(P.x - this.x) < 9) { this.broken = .5; return; }
      this.broken = 0; this.collider.on = true; this.bricks.forEach(b => { b.live = false; b.m.position.copy(b.p); b.m.rotation.set(0, 0, 0); });
    }
  }
}
class WreckBall {
  constructor(S, p) {
    this.S = S; this.p = p; this.t = 0; this.cd = 0; const H = 19, Lc = 15.6; this.H = H; this.Lc = Lc;
    const th = Math.atan2(p.tx, p.tz);
    [1, -1].forEach(s => mesh(box(1, H + 1, 1), YEL, p.x + p.nx * 11 * s, (H + 1) / 2, p.z + p.nz * 11 * s, S));
    const beam = mesh(box(1.2, 1.2, 23), YEL, p.x, H + .6, p.z, S); beam.rotation.y = Math.atan2(p.nx, p.nz);
    this.pivot = new THREE.Group(); this.pivot.position.set(p.x, H, p.z); S.add(this.pivot);
    mesh(cyl(.12, Lc), M(0x2A2D33), 0, -Lc / 2, 0, this.pivot);
    this.ball = mesh(new THREE.SphereGeometry(2.2, 18, 14), M(0x2A2D33), 0, -Lc, 0, this.pivot);
    const lb = label('WRECKING BALL', '#C9CED6', '#0E1117'); lb.position.set(p.x, H + 4, p.z); S.add(lb);
    this.th = th;
  }
  colliders() { const p = this.p; return [1, -1].map(s => { const x = p.x + p.nx * 11 * s, z = p.z + p.nz * 11 * s; return { kind: 'box', x0: x - .6, x1: x + .6, z0: z - .6, z1: z + .6, top: 99, on: true }; }); }
  update(dt) {
    this.t += dt; this.cd -= dt; const a = 1.05 * Math.sin(this.t * 1.25), w = 1.05 * 1.25 * Math.cos(this.t * 1.25);
    const p = this.p; const off = Math.sin(a) * this.Lc, y = this.H - Math.cos(a) * this.Lc;
    const bx = p.x + p.nx * off, bz = p.z + p.nz * off;
    const dir = new THREE.Vector3(bx - p.x, y - this.H, bz - p.z).normalize();
    this.pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    if (P.obj && !P.busy && this.cd <= 0) {
      const d = Math.hypot(bx - P.x, y - (P.y + 1.1), bz - P.z);
      if (d < 3.9) {
        this.cd = 1.4; const sgn = Math.sign(w) || 1;
        P.vx = p.nx * sgn * 26 + P.vx * .3; P.vz = p.nz * sgn * 26 + P.vz * .3; P.vy = 12; P.grounded = false;
        sfx.clang(); sfx.crunch(.9); shake = 1; sparks(this.S, new THREE.Vector3(P.x, P.y + 1.5, P.z), 20);
        const n = Math.round(10 * P.obj.def.mult); award(n, 'SMACKED! +' + n, D.S, new THREE.Vector3(P.x, 3, P.z));
        damage(28, { x: P.vx, z: P.vz });
      }
    }
  }
}

class TNT {
  constructor(S, x, z) {
    this.S = S; this.x = x; this.z = z; this.t = 0;
    this.g = new THREE.Group(); this.g.position.set(x, 0, z); S.add(this.g);
    mesh(cyl(.9, 1.8), M(0xD8261E), 0, .9, 0, this.g); mesh(cyl(.93, .3), M(0xFFFFFF), 0, 1.15, 0, this.g); mesh(cyl(.93, .3), M(0xFFFFFF), 0, .55, 0, this.g);
    mesh(cyl(.15, .5), M(0x222222), 0, 2.0, 0, this.g);
    this.col = { kind: 'circ', x, z, r: 1.0, top: 1.8, on: true, onHit: () => this.boom() };
  }
  boom() {
    if (!this.col.on) return 'pass';
    this.col.on = false; this.g.visible = false; this.t = 18;
    const p = new THREE.Vector3(this.x, 1.2, this.z); fireworks(this.S, p, 26); sparks(this.S, p, 26); for (let i = 0; i < 6; i++) puff(this.S, p.clone().add(new THREE.Vector3(rand(-2, 2), rand(0, 2), rand(-2, 2))));
    sfx.crunch(1.3); tone('sine', 60, 30, .9, .7); shake = 1.2;
    const dx = P.x - this.x, dz = P.z - this.z, l = Math.hypot(dx, dz) || 1; P.vx += dx / l * 14; P.vz += dz / l * 14; P.vy = 15; P.grounded = false;
    const n = Math.round(8 * P.obj.def.mult); award(n, 'KABOOM! +' + n, null, null); damage(18, { x: P.vx, z: P.vz });
    return 'pass';
  }
  update(dt) { if (!this.col.on && (this.t -= dt) <= 0) { this.col.on = true; this.g.visible = true; } }
}
class Spinner {
  constructor(S, p) {
    this.S = S; this.x = p.x; this.z = p.z; this.a = 0; this.cd = 0;
    mesh(cyl(.8, 3.2), YEL, p.x, 1.6, p.z, S);
    this.arm = new THREE.Group(); this.arm.position.set(p.x, 1.5, p.z); S.add(this.arm);
    mesh(box(18, .9, .9), RED, 0, 0, 0, this.arm); [-1, 1].forEach(s => mesh(box(1.6, 1.4, 1.4), HAZ, s * 8.4, 0, 0, this.arm));
    const lb = label('SPINNER', '#FF4B4B', '#FFFFFF'); lb.position.set(p.x, 7, p.z); S.add(lb);
    this.collider = { kind: 'circ', x: p.x, z: p.z, r: 1, top: 99, on: true };
  }
  update(dt) {
    this.a += dt * 1.6; this.arm.rotation.y = this.a; this.cd -= dt;
    if (!P.obj || P.busy || this.cd > 0 || P.y > 2.6) return;
    const ax = Math.cos(this.a), az = -Math.sin(this.a), dx = P.x - this.x, dz = P.z - this.z;
    const t = clamp(dx * ax + dz * az, -9, 9), d = Math.hypot(P.x - (this.x + ax * t), P.z - (this.z + az * t));
    if (d < 1.9 && Math.abs(t) > 1.2) {
      this.cd = 1.2; const sg = Math.sign(t), tx = -Math.sin(this.a) * sg, tz = -Math.cos(this.a) * sg;
      P.vx = tx * 24; P.vz = tz * 24; P.vy = 9; P.grounded = false;
      sfx.clang(); sfx.crunch(.8); shake = .9; sparks(this.S, new THREE.Vector3(P.x, 1.5, P.z), 18);
      const n = Math.round(8 * P.obj.def.mult); award(n, 'SPUN OUT! +' + n, D.S, new THREE.Vector3(P.x, 3, P.z));
      damage(22, { x: P.vx, z: P.vz });
    }
  }
}

function spawnCar(i) {
  const p = D.T[i]; const def = carById(save.car);
  P.obj = buildCar(def, CHARS[save.char] || CHARS[0]); D.S.add(P.obj.root);
  P.x = p.x; P.z = p.z; P.y = 0; P.vy = 0; P.vx = P.vz = 0; P.h = Math.atan2(p.tx, p.tz); P.steer = 0; P.hp = def.hp; P.grounded = true; P.busy = false; P.focus = null;
  P.obj.root.position.set(P.x, 0, P.z); P.obj.root.rotation.y = P.h; P.look.set(P.x, 1.5, P.z);
  $('#hudCar').textContent = def.name; hpHud();
}
function respawnNear(x, z) { const n = nearestSample(x, z); spawnCar(n.i); }
function hpHud() { const f = P.obj ? clamp(P.hp / P.obj.def.hp, 0, 1) : 0; const e = $('#hudHp'); e.style.width = (f * 100) + '%'; e.style.background = f > .5 ? 'var(--good)' : f > .25 ? 'var(--hazard)' : 'var(--bad)'; }
function damage(d, bv) {
  if (!P.obj || P.busy || d <= 0) return;
  P.hp -= d; detachParts(P.obj, D.S, d > 30 ? 3 : d > 15 ? 2 : d > 6 ? 1 : 0, bv || { x: 0, z: 0 }); hpHud();
  if (P.hp <= 0) wreck();
}
function wreck() {
  const car = P.obj; P.obj = null; P.busy = true; P.focus = null;
  car.root.position.set(P.x, P.y, P.z);
  ejectDriver(car, D.S); explodeCar(car, D.S, 1, { x: P.vx, z: P.vz }); sfx.crunch(1.4); shake = 1.2;
  const n = Math.round(15 * car.def.mult); award(n, 'WRECKED! +' + n, D.S, new THREE.Vector3(P.x, 2, P.z));
  P.respawnT = 2.6; P.respawnAt = { x: P.x, z: P.z }; hpHud();
}
function capture(m, base) {
  const car = P.obj; P.obj = null; P.busy = true; P.focus = m;
  car.root.position.set(P.x, P.y, P.z); car.root.rotation.y = P.h;
  ejectDriver(car, D.S); sfx.thud();
  m.start(car, { onDone: () => { const n = Math.round(base * car.def.mult); award(n, m.name + '! +' + n, D.S, new THREE.Vector3(m.x, 4, m.z)); P.respawnT = m === D.crusher ? 2.2 : 1.6; P.respawnAt = m.exit(); } });
}

const keys = {}; const touchIn = { steer: 0, gas: false, back: false, drift: false };
function drivePhysics(dt) {
  const def = P.obj.def;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  const gas = keys.ArrowUp || keys.KeyW || touchIn.gas, back = keys.ArrowDown || keys.KeyS || touchIn.back, drift = keys.Space || touchIn.drift;
  let steerIn = (left ? 1 : 0) - (right ? 1 : 0); if (touchIn.steer) steerIn = touchIn.steer;
  P.steer = lerp(P.steer, steerIn, 1 - Math.exp(-dt * 10));
  const fx = Math.sin(P.h), fz = Math.cos(P.h);
  let vf = P.vx * fx + P.vz * fz, vl = P.vx * fz - P.vz * fx;
  const near = nearestSample(P.x, P.z); const onRoad = near.d < RW + 1;
  let throttle = 0;
  if (P.grounded) {
    if (gas) { vf += (vf < 0 ? def.accel * 2 : def.accel) * dt; throttle = 1; }
    else if (back) { if (vf > .5) vf -= 38 * dt; else vf -= def.accel * .6 * dt; throttle = .6; }
    else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 6 * dt);
    if (drift) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 5 * dt);
    const maxF = def.speed * (onRoad ? 1 : .72);
    if (vf > maxF) vf = lerp(vf, maxF, 1 - Math.exp(-dt * 3)); if (vf < -12) vf = -12;
    vl *= Math.exp(-dt * (drift ? 1.6 : def.grip * 4));
    const yaw = P.steer * def.grip * .95 * clamp(vf / 9, -1, 1) * (1 - .3 * clamp(Math.abs(vf) / def.speed, 0, 1)) * (drift ? 1.45 : 1);
    P.h += yaw * dt;
    if (drift && Math.abs(vf) > 12 && Math.abs(P.steer) > .3 && Math.random() < .5) puff(D.S, new THREE.Vector3(P.x - fx * 2, .4, P.z - fz * 2));
  }
  const nfx = Math.sin(P.h), nfz = Math.cos(P.h);
  P.vx = nfx * vf + nfz * vl; P.vz = nfz * vf - nfx * vl;
  const ox = P.x, oz = P.z;
  P.x += P.vx * dt; P.z += P.vz * dt;
  let gh = groundH(P.x, P.z);
  if (gh > P.y + .9) { P.x = ox; P.z = oz; P.vx *= -.3; P.vz *= -.3; gh = groundH(P.x, P.z); }
  // collisions
  const R = 1.4;
  P.hitCd -= dt;
  for (const c of D.colliders) {
    if (c.on === false || P.y > c.top) continue;
    let cx, cz;
    if (c.kind === 'box') { cx = clamp(P.x, c.x0, c.x1); cz = clamp(P.z, c.z0, c.z1); }
    else { const dx = P.x - c.x, dz = P.z - c.z, l = Math.hypot(dx, dz) || 1; cx = c.x + dx / l * Math.min(c.r, l); cz = c.z + dz / l * Math.min(c.r, l); }
    let dx = P.x - cx, dz = P.z - cz, d = Math.hypot(dx, dz);
    if (d >= R) continue;
    if (d < 1e-4) { dx = -nfx; dz = -nfz; d = 1; }
    const nx = dx / d, nz = dz / d; const vn = P.vx * nx + P.vz * nz; const imp = -vn;
    if (c.onHit && imp > 0) { const r = c.onHit(imp, nx, nz); if (!P.obj) return; if (r === 'pass') continue; }
    P.x += nx * (R - d); P.z += nz * (R - d);
    if (vn < 0) {
      P.vx -= 1.35 * vn * nx; P.vz -= 1.35 * vn * nz;
      if (imp > 6 && P.hitCd <= 0) {
        P.hitCd = .35; sfx.crunch(clamp(imp / 30, .3, 1)); shake = Math.max(shake, clamp(imp / 30, .2, .9));
        sparks(D.S, new THREE.Vector3(P.x - nx * R, P.y + 1, P.z - nz * R), Math.round(imp / 2));
        if (imp > 14) { const n = Math.round((imp - 10) / 3 * def.mult); award(n, imp > 24 ? 'BIG CRASH! +' + n : '', null, null); }
        damage((imp - 6) * 2.1, { x: -nx * 10, z: -nz * 10 });
        if (!P.obj) return;
      }
    }
  }
  // vertical
  if (P.grounded) {
    if (gh >= P.y - .35) { P.vy = (gh - P.y) / dt; P.y = gh; }
    else { P.grounded = false; P.vy = Math.min(P.vy, 14); }
  } else {
    P.vy -= 30 * dt; P.y += P.vy * dt;
    if (P.y <= gh) { const imp = -P.vy; P.y = gh; P.vy = 0; P.grounded = true; if (imp > 8) { sfx.thud(); P.obj.body.position.y = -.25; } if (imp > 22) damage((imp - 22) * 1.5, { x: 0, z: 0 }); }
  }
  if (P.grounded && P.vy > 0 && gh === 0) P.vy = 0;
  // triggers
  if (P.grounded && P.obj) {
    for (const c of D.captors) if (c.m.state === 'idle' && c.m.inside(P.x, P.z)) return capture(c.m, c.base);
  }
  // visuals
  const o = P.obj; o.root.position.set(P.x, P.y, P.z); o.root.rotation.y = P.h;
  o.body.position.y = lerp(o.body.position.y, 0, 1 - Math.exp(-dt * 8));
  o.body.rotation.z = lerp(o.body.rotation.z, -P.steer * clamp(vf / def.speed, -1, 1) * .07, .2);
  o.body.rotation.x = P.grounded ? lerp(o.body.rotation.x, gas ? -.03 : back ? .04 : 0, .1) : clamp(-P.vy * .015, -.3, .3);
  o.wheels.forEach(w => { w.tire.rotation.x += vf * dt / w.r; if (w.front) w.pivot.rotation.y = P.steer * .45; });
  if (o.flame) o.flame.scale.set(1, .6 + (gas ? .8 : .2) * Math.random() + (gas ? .4 : 0), 1);
  if (P.hp < def.hp * .35) { P.smokeT -= dt; if (P.smokeT <= 0) { P.smokeT = .12; puff(D.S, new THREE.Vector3(P.x + nfx * 1.5, P.y + 1.4, P.z + nfz * 1.5)); } }
  // coins
  for (const c of D.coins) {
    if (!c.on) continue;
    if ((c.x - P.x) ** 2 + (c.z - P.z) ** 2 < 6.5 && Math.abs(c.y - (P.y + 1)) < 2.6) { c.on = false; c.m.visible = false; c.t = 30; save.coins += c.val; persist(); refreshCoins(); sfx.coin(); }
  }
  engineSet(clamp(Math.abs(vf) / def.speed, 0, 1.2), throttle);
  $('#hudSpeed').textContent = Math.round(Math.abs(vf) * 2.6);
}

const tmpV = new THREE.Vector3();
function driveUpdate(dt) {
  if (!P.busy && P.obj) drivePhysics(dt);
  else if (P.respawnT > 0) { P.respawnT -= dt; if (P.respawnT <= 0) respawnNear(P.respawnAt.x, P.respawnAt.z); }
  for (const m of D.machines) if (m.state !== 'idle' || m instanceof Shredder) m.update(dt);
  for (const e of D.extras) e.update(dt);
  for (const c of D.coins) { if (c.on) { c.m.rotation.y += dt * 3; c.m.position.y = c.y + Math.sin(performance.now() / 300 + c.x) * .2; } else if ((c.t -= dt) <= 0) { c.on = true; c.m.visible = true; } }
  updDebris(dt);
  // camera
  const cam = driveCam;
  if (P.obj && !P.busy) {
    const fx = Math.sin(P.h), fz = Math.cos(P.h);
    const ch = Math.max(0, P.obj.height - 2); tmpV.set(P.x - fx * (11 + ch), P.y + 5.4 + ch * 1.3, P.z - fz * (11 + ch));
    cam.position.lerp(tmpV, 1 - Math.exp(-dt * 4.5));
    P.look.lerp(tmpV.set(P.x + fx * 4, P.y + 1.6, P.z + fz * 4), 1 - Math.exp(-dt * 8));
  } else if (P.focus && P.focus.camView) {
    const v = P.focus.camView(); cam.position.lerp(v.pos, 1 - Math.exp(-dt * 4)); P.look.lerp(v.look, 1 - Math.exp(-dt * 3));
  }
  cam.lookAt(P.look);
  if (shake > 0) { cam.position.x += rand(-1, 1) * shake * .5; cam.position.y += rand(-1, 1) * shake * .4; shake = Math.max(0, shake - dt * 2.5); }
  D.sun.position.set(P.look.x + 40, 80, P.look.z + 30); D.sun.target.position.set(P.look.x, 0, P.look.z);
  // minimap
  const x = D.mmCtx; x.clearRect(0, 0, 280, 280); x.drawImage(D.mmBase, 0, 0);
  const [mx, my] = D.toMap(P.x, P.z); x.save(); x.translate(mx, my); x.rotate(-P.h); x.fillStyle = '#FFF'; x.strokeStyle = '#000'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, 12); x.lineTo(8, -8); x.lineTo(-8, -8); x.closePath(); x.stroke(); x.fill(); x.restore();
}

/* ================= SMASH YARD ================= */
const Y = { built: false, drops: [], sel: 'coupe' };
function buildYard() {
  const S = new THREE.Scene(); Y.S = S;
  S.background = new THREE.Color(0xF2B880); S.fog = new THREE.Fog(0xF2B880, 130, 330);
  S.add(new THREE.HemisphereLight(0xFFF1DD, 0x6B5B4C, .85));
  const sun = new THREE.DirectionalLight(0xFFE2B8, .8); sun.position.set(-30, 50, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); S.add(sun);
  const ctex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#8E9097'; x.fillRect(0, 0, w, h); const r = seeded(5); for (let i = 0; i < 900; i++) { x.fillStyle = r() < .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.08)'; x.fillRect(r() * w, r() * h, 3, 3); } x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); });
  ctex.wrapS = ctex.wrapT = THREE.RepeatWrapping; ctex.repeat.set(20, 20);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ map: ctex })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; S.add(g);
  const r = seeded(21); const cols = [0xE8302A, 0x1F6FEB, 0x7BD23B, 0xFFC41F, 0x9C6ADE, 0x8A9099];
  for (let i = 0; i < 24; i++) { const x = -45 + i * 7 + r() * 3, z = -22 - r() * 8; const k = 3 + ((r() * 5) | 0); for (let j = 0; j < k; j++) { const m = mesh(box(4.2, .6, 2.1), M(cols[(r() * cols.length) | 0]), x + (r() - .5), .3 + j * .62, z, S); m.rotation.y = r() * TAU; } }
  for (let i = -7; i <= 16; i++) mesh(box(8.2, 5, .3), M(0x6E737C), i * 8.3, 2.5, -34, S);
  Y.crusher = new Crusher(S, -16, 0, 0); Y.crusher.name = 'CRUSHED';
  Y.shredder = new Shredder(S, 0, -4, 0); Y.shredder.name = 'SHREDDED';
  Y.tower = new DropTower(S, 16, 0);
  Y.hammer = new Hammer(S, 34, 0);
  Y.saw = new Saw(S, 51, 0);
  Y.rocket = new RocketPad(S, 68, 0);
  Y.M = { crusher: Y.crusher, shredder: Y.shredder, tower: Y.tower, hammer: Y.hammer, saw: Y.saw, rocket: Y.rocket };
  Y.camX = 0; Y.camT = 0; Y.panMax = 56;
  Y.cable = M(0x111111);
  Y.built = true;
}
const YARD_VAL = { crusher: 5, shredder: 6, tower: 8, hammer: 7, saw: 7, rocket: 9 };
function yardDrop(kind) {
  const m = Y.M[kind]; if (m.state !== 'idle' || Y.drops.some(d => d.kind === kind)) return;
  if (Math.abs(m.x - Y.camT) > Y.halfW - 8) Y.camT = m.x > 25 ? Y.panMax : 0;
  const def = carById(Y.sel); const car = buildCar(def, null);
  const tgt = m.load(car);
  car.root.position.set(tgt.x, tgt.y + 30, tgt.z); car.root.rotation.y = tgt.r; Y.S.add(car.root);
  const cable = mesh(cyl(.08, 1), Y.cable, tgt.x, 0, tgt.z, Y.S);
  Y.drops.push({ car, kind, tgt, t: 0, cable });
}
function yardUpdate(dt) {
  for (let i = Y.drops.length - 1; i >= 0; i--) {
    const d = Y.drops[i]; d.t += dt; const k = ease(Math.min(d.t / 1.1, 1)); const y = lerp(d.tgt.y + 30, d.tgt.y, k);
    d.car.root.position.y = y; const ct = y + d.car.height, len = 60; d.cable.scale.y = len; d.cable.position.y = ct + len / 2;
    if (k >= 1) {
      Y.S.remove(d.cable); Y.drops.splice(i, 1);
      const m = Y.M[d.kind], def = d.car.def;
      if (d.kind !== 'tower') sfx.thud();
      m.start(d.car, { onDone: () => { const n = Math.round(YARD_VAL[d.kind] * def.mult); award(n, (d.kind === 'tower' ? 'SMASHED' : m.name) + '! +' + n, Y.S, new THREE.Vector3(m.x, 5, m.z)); } });
    }
  }
  for (const k in Y.M) { const m = Y.M[k]; if (m.state !== 'idle' || k === 'shredder' || k === 'saw') m.update(dt); }
  updDebris(dt);
  $$('.machines .btn').forEach(b => { const k = b.dataset.m; b.disabled = Y.M[k].state !== 'idle' || Y.drops.some(d => d.kind === k); });
  Y.camX = lerp(Y.camX, Y.camT, 1 - Math.exp(-dt * 6));
  $('#panL').hidden = Y.camT < 2; $('#panR').hidden = Y.camT > Y.panMax - 2;
  const base = Y.basePos; yardCam.position.set(base.x + Y.camX, base.y, base.z); yardCam.lookAt(Y.camX, 6, 0); if (shake > 0) { yardCam.position.x += rand(-1, 1) * shake * .6; yardCam.position.y += rand(-1, 1) * shake * .5; shake = Math.max(0, shake - dt * 2.5); }
}
function layoutYard() {
  const a = innerWidth / innerHeight, vf = yardCam.fov * Math.PI / 180, hh = Math.atan(Math.tan(vf / 2) * a);
  const d = clamp(28 / Math.tan(hh), 58, 140);
  Y.basePos = new THREE.Vector3(0, 6 + d * .32, d); Y.halfW = d * Math.tan(hh);
  yardCam.position.set(Y.camX || 0, Y.basePos.y, d); yardCam.lookAt(Y.camX || 0, 6, 0);
  // push the machines up above the bottom tray
  const fullH = innerHeight * 1.32; yardCam.setViewOffset(innerWidth, fullH, 0, fullH - innerHeight, innerWidth, innerHeight);
}

/* ================= RAMP LAUNCH ================= */
const RL = { built: false, state: 'ready', target: 'boxes', objs: [], score: 0, S: null };
const RLin = { boost: false, left: false, right: false };
const RG = 24;
const RAMP_TARGETS = {
  boxes:    { name: 'Crate Towers', color: '#C98A4B' },
  pins:     { name: 'Giant Pins',   color: '#FFFFFF' },
  cars:     { name: 'Car Pyramid',  color: '#2E9BFF' },
  tnt:      { name: 'TNT Wall',     color: '#E8302A' },
  bullseye: { name: 'Bullseye',     color: '#FFC41F' },
  pool:     { name: 'Splash Pool',  color: '#26C6DA' },
};
const RAMP_PROF = [[-140, 46], [-124, 46], [-110, 42], [-40, 7], [-20, 3], [-8, 4.6], [0, 8.6]];
function rampPath() {
  const c = new THREE.SplineCurve(RAMP_PROF.map(p => new THREE.Vector2(p[0], p[1])));
  const pts = c.getSpacedPoints(90), seg = [];
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = a.distanceTo(b);
    seg.push({ s, l, z0: a.x, y0: a.y, z1: b.x, y1: b.y, ang: Math.atan2(b.y - a.y, b.x - a.x) }); s += l;
  }
  return { seg, len: s };
}
function pathAt(s) {
  const P_ = RL.path; s = clamp(s, 0, P_.len - 1e-4);
  let lo = 0, hi = P_.seg.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P_.seg[m].s <= s) lo = m; else hi = m - 1; }
  const g = P_.seg[lo], t = (s - g.s) / g.l;
  return { z: lerp(g.z0, g.z1, t), y: lerp(g.y0, g.y1, t), ang: g.ang };
}

function buildRamp() {
  const S = new THREE.Scene(); RL.S = S;
  S.background = new THREE.Color(0x8FD3FF); S.fog = new THREE.Fog(0x8FD3FF, 180, 420);
  S.add(new THREE.HemisphereLight(0xEAF6FF, 0x5C7A3C, .85));
  const sun = new THREE.DirectionalLight(0xFFF3DD, .75); sun.position.set(-40, 90, 30); sun.castShadow = true; sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 70, bottom: -60, near: 1, far: 260 }); sun.target.position.set(0, 0, 40); S.add(sun); S.add(sun.target);
  RL.path = rampPath();

  const gtex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7CC152'; x.fillRect(0, 0, w, h); const r = seeded(7); for (let i = 0; i < 1400; i++) { x.fillStyle = r() < .5 ? 'rgba(40,90,30,.22)' : 'rgba(220,255,180,.18)'; x.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); } });
  gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping; gtex.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ map: gtex })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  const dtex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#C9A26B'; x.fillRect(0, 0, w, h); const r = seeded(4); for (let i = 0; i < 500; i++) { x.fillStyle = r() < .5 ? 'rgba(100,70,30,.25)' : 'rgba(255,240,200,.2)'; x.fillRect(r() * w, r() * h, 3, 3); } });
  dtex.wrapS = dtex.wrapT = THREE.RepeatWrapping; dtex.repeat.set(4, 18);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(40, 180), new THREE.MeshLambertMaterial({ map: dtex })); strip.rotation.x = -Math.PI / 2; strip.position.set(0, .02, 80); strip.receiveShadow = true; S.add(strip);

  // ramp deck, rails, pillars
  const deckTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#E8E2D4'; x.fillRect(0, 0, w, h); x.fillStyle = '#FF5A1F'; x.fillRect(0, 0, 10, h); x.fillRect(w - 10, 0, 10, h); x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, h / 2 - 2, w, 4); });
  deckTex.wrapT = THREE.RepeatWrapping;
  const deckM = new THREE.MeshLambertMaterial({ map: deckTex }), railM = HAZ, legM = M(0x6E737C);
  RL.path.seg.forEach((g, i) => {
    const mz = (g.z0 + g.z1) / 2, my = (g.y0 + g.y1) / 2, nY = Math.cos(g.ang), nZ = -Math.sin(g.ang);
    const d = mesh(box(10, .6, g.l + .05), deckM, 0, my - nY * .3, mz - nZ * .3, S); d.rotation.x = -g.ang;
    [-1, 1].forEach(sd => { const r = mesh(box(.4, .9, g.l + .05), railM, sd * 5.2, my + nY * .45, mz + nZ * .45, S); r.rotation.x = -g.ang; });
    if (i % 6 === 3 && my > 2.5) [-1, 1].forEach(sd => mesh(box(.7, my, .7), legM, sd * 4, my / 2, mz, S));
  });
  // start gate
  [-1, 1].forEach(sd => mesh(box(.8, 8, .8), RED, sd * 6, 46 + 4, -122, S));
  const gl = label('RAMP LAUNCH', '#FFC41F', '#0E1117'); gl.position.set(0, 46 + 7.6, -122); gl.scale.set(11, 2.75, 1); S.add(gl); RL.gate = gl;
  // boost pads on the slope
  const padTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#38D46A'; x.fillRect(0, 0, w, h); x.fillStyle = '#FFFFFF'; for (let k = 0; k < 3; k++) { const y = 20 + k * 36; x.beginPath(); x.moveTo(w / 2, y); x.lineTo(w - 8, y + 24); x.lineTo(w / 2, y + 14); x.lineTo(8, y + 24); x.closePath(); x.fill(); } });
  const padM = new THREE.MeshBasicMaterial({ map: padTex });
  RL.pads = [{ s: 40, x: 2.4 }, { s: 66, x: -2.4 }, { s: 92, x: 2.4 }];
  RL.pads.forEach(p => { const q = pathAt(p.s + 2.5); const m = mesh(box(3, .08, 5), padM, p.x, q.y + .06, q.z, S); m.rotation.x = -q.ang; m.rotation.y = Math.PI; m.receiveShadow = false; m.castShadow = false; p.m = m; });
  // distance markers
  for (let z = 20; z <= 140; z += 20) {
    mesh(box(40, .05, .5), MB(0xFFFFFF), 0, .06, z, S);
    const l = label(z + ' m', '#FFFFFF', '#0E1117'); l.scale.set(6, 1.5, 1); l.position.set(-22, 1.6, z); S.add(l);
  }
  // decor: flags, trees, crowd stands
  const r = seeded(31), fc = [0xE8302A, 0xFFC41F, 0x2E9BFF, 0x38D46A];
  for (let i = 0; i < 14; i++) { const z = -100 + i * 18, sd = i % 2 ? 1 : -1; mesh(cyl(.15, 7), M(0xDDDDDD), sd * 24, 3.5, z, S); const f = mesh(box(.1, 1.6, 2.4), M(fc[i % 4]), sd * 24, 6.2, z + 1.2, S); f.castShadow = false; }
  for (let n = 0, t = 0; n < 60 && t < 400; t++) {
    const x = (r() - .5) * 360, z = -150 + r() * 330; if (Math.abs(x) < 34) continue; n++;
    mesh(cyl(.4, 2.4), M(0x7A5230), x, 1.2, z, S); const c = mesh(cone(2.4, 5.5), M(0x3D8C40), x, 4.8, z, S); c.scale.setScalar(.8 + r() * .6);
  }
  [-1, 1].forEach(sd => {
    for (let k = 0; k < 4; k++) mesh(box(4, 1 + k * 1.2, 60), M(k % 2 ? 0x59606E : 0x6E737C), sd * (30 + k * 3), (1 + k * 1.2) / 2, 60, S);
    for (let i = 0; i < 70; i++) { const k = (r() * 4) | 0, m = mesh(box(.9, 1.3, .9), M(fc[(r() * 4) | 0]), sd * (30 + k * 3) + (r() - .5) * 2, 1 + k * 1.2 + .65, 32 + r() * 56, S); m.castShadow = false; }
  });
  RL.tg = new THREE.Group(); S.add(RL.tg);
  RL.built = true;
}

/* ---- target objects ---- */
const crateTex = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#C98A4B'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7A4E22'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.lineWidth = 5; x.beginPath(); x.moveTo(4, 4); x.lineTo(w - 4, h - 4); x.moveTo(w - 4, 4); x.lineTo(4, h - 4); x.stroke(); });
const CRATE = new THREE.MeshLambertMaterial({ map: crateTex });
const ballTex = canvasTex(128, 64, (x, w, h) => { ['#FF4B4B', '#FFFFFF', '#2E9BFF', '#FFFFFF', '#FFC41F', '#FFFFFF'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * w / 6, 0, w / 6 + 1, h); }); });
const BALL = new THREE.MeshLambertMaterial({ map: ballTex });
function rObj(m, kind, pts, hh, rr, opts) {
  const o = Object.assign({ m, kind, pts, hh, r: rr, v: new THREE.Vector3(), av: new THREE.Vector3(), moving: false, hit: false, stack: null, lvl: 0, floor: hh }, opts || {});
  RL.tg.add(m); RL.objs.push(o); return o;
}
function toyCarBlock(col, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  mesh(box(2.2, .9, 4.2), M(col), 0, -.05, 0, g); mesh(box(1.9, .7, 2), M(col), 0, .7, -.2, g);
  const gl = mesh(box(1.95, .5, 1.6), GLASS, 0, .72, -.2, g); gl.castShadow = false;
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => mesh(wheelGeo(.45, .4), M(0x1A1A1E), sx * 1.1, -.5, sz * 1.35, g));
  return g;
}
function setTarget(id) {
  if (!RL.built) buildRamp();
  if (!RAMP_TARGETS[id]) id = 'boxes';
  RL.target = id;
  while (RL.tg.children.length) RL.tg.remove(RL.tg.children[0]);
  RL.objs = []; RL.pool = null; RL.eye = null;
  const cols = [0xE8302A, 0x1F6FEB, 0x7BD23B, 0xFFC41F, 0x9C6ADE, 0xEE8833, 0x26C6DA, 0xFF77C8];
  if (id === 'boxes') {
    [[-3, 44], [4, 56], [-2, 68], [3, 82]].forEach(([tx, tz], t) => {
      for (let lv = 0; lv < 6; lv++) for (let c = 0; c < 2; c++) {
        const m = mesh(box(2, 2, 2), CRATE, tx + (c - .5) * 2.05, 1 + lv * 2.02, tz); m.rotation.y = (Math.random() - .5) * .1;
        rObj(m, 'crate', 10, 1, 1.15, { stack: t, lvl: lv });
      }
    });
  } else if (id === 'pins') {
    const pinBody = new THREE.LatheGeometry([[0, 0], [.55, 0], [.75, .7], [.78, 1.3], [.5, 2.2], [.38, 2.7], [.5, 3.2], [.46, 3.6], [.2, 3.85], [0, 3.9]].map(p => new THREE.Vector2(p[0] * 1.3, p[1] * 1.3)), 16);
    pinBody.translate(0, -2.5, 0);
    const pinM = M(0xFAFAF5), band = M(0xE8302A);
    let k = 0;
    for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) {
      const g = new THREE.Group(); g.position.set((i - row / 2) * 3.4, 2.5, 54 + row * 3.6);
      mesh(pinBody, pinM, 0, 0, 0, g); mesh(cyl(.7, .25), band, 0, 1.25, 0, g); mesh(cyl(.66, .25), band, 0, .8, 0, g);
      rObj(g, 'pin', 30, 2.5, 1.3, { fallFloor: .9 }); k++;
    }
    const lane = mesh(box(18, .06, 34), M(0xE6C38F), 0, .04, 58, RL.tg); lane.castShadow = false;
  } else if (id === 'cars') {
    let n = 0;
    for (let lv = 0; lv < 5; lv++) for (let i = 0; i < 5 - lv; i++) {
      const g = toyCarBlock(cols[n++ % cols.length], (i - (4 - lv) / 2) * 2.6, .95 + lv * 1.75, 56); g.rotation.y = (Math.random() - .5) * .08;
      rObj(g, 'car', 25, .95, 1.5, { stack: 0, lvl: lv, fallFloor: .95 });
    }
  } else if (id === 'tnt') {
    for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 8; i++) {
      const g = new THREE.Group(); g.position.set((i - 3.5) * 2.1, .95 + lv * 1.92, 52);
      mesh(cyl(.95, 1.9), M(0xD8261E), 0, 0, 0, g); mesh(cyl(.98, .28), M(0xFFFFFF), 0, .35, 0, g); mesh(cyl(.98, .28), M(0xFFFFFF), 0, -.35, 0, g);
      rObj(g, 'tnt', 25, .95, 1.1, { stack: i, lvl: lv, fallFloor: .95 });
    }
    const sign = label('DANGER: TNT', '#E8302A', '#FFFFFF'); sign.position.set(0, 9, 56); sign.scale.set(10, 2.5, 1); RL.tg.add(sign);
  } else if (id === 'bullseye') {
    const cz = 58; RL.eye = { x: 0, z: cz, rings: [[3, 500], [7, 300], [11, 200], [15, 100]] };
    [[15, 0xFFFFFF], [11, 0x2E9BFF], [7, 0xFFFFFF], [3, 0xE8302A]].forEach(([rr, c], i) => { const d = mesh(new THREE.CircleGeometry(rr, 48), MB(c), 0, .05 + i * .02, cz, RL.tg); d.rotation.x = -Math.PI / 2; d.castShadow = false; });
    [[15, 0xE8302A], [11, 0xE8302A], [7, 0x2E9BFF]].forEach(([rr, c], i) => { const ring = mesh(new THREE.RingGeometry(rr - .5, rr, 48), MB(c), 0, .07 + i * .02, cz, RL.tg); ring.rotation.x = -Math.PI / 2; ring.castShadow = false; });
    for (let i = 0; i < 6; i++) { const m = mesh(box(2, 2, 2), CRATE, (i - 2.5) * 2.1, 1, cz + 20); rObj(m, 'crate', 10, 1, 1.15, { stack: 9 }); }
  } else if (id === 'pool') {
    const x0 = -12, x1 = 12, z0 = 36, z1 = 74; RL.pool = { x0, x1, z0, z1 };
    const w = mesh(box(x1 - x0, .1, z1 - z0), new THREE.MeshLambertMaterial({ color: 0x3EC6F0, transparent: true, opacity: .85 }), 0, .4, (z0 + z1) / 2, RL.tg); w.castShadow = false;
    mesh(box(x1 - x0 + 2, .2, z1 - z0 + 2), M(0x1F7FB0), 0, .1, (z0 + z1) / 2, RL.tg);
    [[0, z0 - .5, x1 - x0 + 2, 1], [0, z1 + .5, x1 - x0 + 2, 1], [x0 - .5, (z0 + z1) / 2, 1, z1 - z0], [x1 + .5, (z0 + z1) / 2, 1, z1 - z0]].forEach(([x, z, ww, dd]) => mesh(box(ww, .9, dd), M(0xF4F4F4), x, .45, z, RL.tg));
    const geo = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 9; i++) { const m = mesh(geo, BALL, -8 + (i % 3) * 8 + rand(-1.5, 1.5), 1.25, 48 + ((i / 3) | 0) * 9 + rand(-1.5, 1.5)); m.rotation.set(rand(0, 3), rand(0, 3), 0); rObj(m, 'ball', 15, 1.25, 1.1, { floatY: 1.25 }); }
    const sign = label('SPLASH ZONE', '#26C6DA', '#0E1117'); sign.position.set(0, 7, z1 + 3); sign.scale.set(10, 2.5, 1); RL.tg.add(sign);
  }
  $$('#rampPick .tpick').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === id));
  rampBestLbl();
}

/* ---- run lifecycle ---- */
function rampResetRun() {
  if (!RL.built) buildRamp();
  if (RL.car && RL.car.root.parent) RL.car.root.parent.remove(RL.car.root);
  for (let i = debris.length - 1; i >= 0; i--) { const o = debris[i].o; let p = o; while (p.parent) p = p.parent; if (p === RL.S) { if (o.parent) o.parent.remove(o); debris.splice(i, 1); } }
  const car = buildCar(carById(save.car), CHARS[save.char] || CHARS[0]); RL.car = car;
  const bf = mesh(cone(.45, 1.8), FLAME, 0, car.def.clear + car.def.h * .5, -car.def.len / 2 - .9, car.root); bf.rotation.x = -Math.PI / 2; bf.castShadow = false; bf.visible = false; RL.flame = bf;
  RL.S.add(car.root);
  Object.assign(RL, { state: 'ready', s: 6, sp: 0, x: 0, vx: 0, y: 0, z: 0, vy: 0, vz: 0, fuel: 1, air: 0, landed: false, alive: true, tOver: 0, tEnd: 0, tFly: 0, tntT: 0, tntCar: false, strike: false, orb: 0, score: 0, landZ: 0, hits: 0, bonus: 0, smash: 0, bonusTxt: [], padsHit: {}, spin: 0, look: new THREE.Vector3(0, 30, -60) });
  setTarget(RL.target); RL.gate.visible = true;
  rampPlace();
  rampCam.position.set(0, 53.5, -148); RL.look.set(0, 30, -96); rampCam.lookAt(RL.look);
  rampUi();
}
function startRamp() {
  if (!RL.built) buildRamp();
  mode = 'ramp'; screen('ramp'); $('#hud').hidden = true; $('#touch').hidden = true;
  rampResetRun(); refreshCoins(); rampTouchReset();
}
function rampLaunch() {
  if (RL.state !== 'ready') return;
  RL.state = 'roll'; RL.sp = 8; RL.gate.visible = false; engineStart(); sfx.buy(); rampUi();
}
function rampPlace() {
  const c = RL.car.root;
  if (RL.state === 'ready' || RL.state === 'roll') { const q = pathAt(RL.s); RL.y = q.y; RL.z = q.z; c.position.set(RL.x, q.y, q.z); c.rotation.set(-q.ang, 0, 0); }
  else c.position.set(RL.x, RL.y, RL.z);
}
function rampAddPts(n, why, big) { RL.score += n; if (why) { RL.bonusTxt.push(why + ' +' + n); toast(why + '! +' + n); } if (big) shake = Math.max(shake, .8); rampScoreHud(true); }

function wakeObj(o, v) {
  if (!o.moving) { o.moving = true; o.rest = 0; }
  if (v) o.v.copy(v);
  o.av.set(rand(-6, 6), rand(-4, 4), rand(-6, 6));
  if (o.stack != null) for (const q of RL.objs) if (q !== o && !q.moving && q.stack === o.stack && q.lvl > o.lvl && q.kind === o.kind) { q.moving = true; q.rest = 0; q.v.set(rand(-1.5, 1.5), 0, rand(-.5, 1.5)); q.av.set(rand(-2, 2), 0, rand(-2, 2)); }
}
function hitObj(o, v, byCar) {
  const first = !o.hit; o.hit = true; wakeObj(o, v);
  if (first) {
    RL.hits++; RL.smash += o.pts; rampAddPts(o.pts);
    if (o.kind === 'tnt') o.fuse = byCar ? .05 : rand(.12, .3);
    if (o.kind === 'crate') chunks(RL.S, o.m.position, new THREE.Vector3(v.x * .2, 3, v.z * .2), [0xC98A4B, 0x7A4E22], 3, 3);
    if (o.kind === 'pin') { tone('triangle', 700 + Math.random() * 300, 400, .25, .25); if (RL.objs.filter(q => q.kind === 'pin').every(q => q.hit) && !RL.strike) { RL.strike = true; rampAddPts(250, 'STRIKE', true); fireworks(RL.S, new THREE.Vector3(0, 8, 60), 40); } }
    else if (o.kind === 'ball') tone('sine', 300, 600, .3, .2);
    else sfx.thud();
  }
}
function tntBoom(o) {
  o.fuse = null; o.dead = true; o.m.visible = false; o.moving = false;
  const p = o.m.position.clone(); fireworks(RL.S, p, 16); sparks(RL.S, p, 14); puff(RL.S, p); puff(RL.S, p.clone().add(new THREE.Vector3(rand(-1, 1), 1, rand(-1, 1))));
  sfx.crunch(1.1); tone('sine', 60, 30, .8, .6); shake = Math.max(shake, 1.1);
  for (const q of RL.objs) {
    if (q === o || q.dead) continue; const d = q.m.position.distanceTo(p); if (d > 8) continue;
    const dir = q.m.position.clone().sub(p).normalize(), k = (8 - d) * 3;
    hitObj(q, new THREE.Vector3(dir.x * k, 6 + k * .8, dir.z * k), false);
  }
  if (RL.alive && RL.state !== 'ready') {
    const d = Math.hypot(RL.x - p.x, RL.y + 1 - p.y, RL.z - p.z);
    if (d < 9 && performance.now() - RL.tntT > 700) { RL.tntT = performance.now(); RL.vy = Math.max(RL.vy, 0) + 16; RL.vx += (RL.x - p.x) * 1.5; RL.state = 'fly'; RL.spin += rand(-6, 6); if (!RL.tntCar) { RL.tntCar = true; rampAddPts(100, 'KABOOM', true); } }
  }
}
function rampCrash(power, why) {
  if (!RL.alive) return;
  RL.alive = false; RL.flame.visible = false;
  RL.car.root.position.set(RL.x, RL.y, RL.z);
  ejectDriver(RL.car, RL.S);
  explodeCar(RL.car, RL.S, power, { x: RL.vx, z: RL.vz });
  fireworks(RL.S, new THREE.Vector3(RL.x, RL.y + 1.5, RL.z), 26);
  sfx.crunch(1.4); shake = 1.4; engineStop();
  rampAddPts(150, why || 'MEGA CRASH', true);
}

function rampUpdate(dt) {
  const st = RL.state, car = RL.car;
  const steer = (RLin.left || keys.ArrowLeft || keys.KeyA ? 1 : 0) - (RLin.right || keys.ArrowRight || keys.KeyD ? 1 : 0);
  const boosting = !!(RLin.boost || keys.ArrowUp || keys.KeyW || keys.Space) && RL.fuel > 0 && (st === 'roll');
  if (st === 'roll') {
    const q = pathAt(RL.s);
    RL.sp += (-RG * Math.sin(q.ang) - .0035 * RL.sp * RL.sp - 1) * dt;
    if (boosting) { RL.sp += (8 + RL.car.def.accel * .1) * dt; RL.fuel = Math.max(0, RL.fuel - .5 * dt); }
    RL.sp = Math.max(RL.sp, 4);
    RL.s += RL.sp * dt; RL.x = clamp(RL.x + steer * 5 * dt, -3.8, 3.8);
    for (const p of RL.pads) if (!RL.padsHit[p.s] && RL.s > p.s && RL.s < p.s + 6 && Math.abs(RL.x - p.x) < 1.9) { RL.padsHit[p.s] = 1; RL.sp += 5; toast('BOOST!'); tone('square', 400, 1200, .15, .3); }
    if (RL.s >= RL.path.len - .01) {
      const a = pathAt(RL.path.len - .01).ang; RL.state = 'fly'; RL.vz = RL.sp * Math.cos(a); RL.vy = RL.sp * Math.sin(a); RL.vx = steer * 2; RL.y = 8.6; RL.z = 0; RL.air = 0;
      sfx.clang(); RL.launchSp = RL.sp; rampUi();
    }
    rampPlace();
    engineSet(clamp(RL.sp / 50, 0, 1), boosting ? 1 : .3);
  } else if (st === 'fly' || st === 'slide') {
    if (st === 'fly') {
      if (!RL.landed) RL.air += dt; RL.vy -= RG * dt; RL.vx = lerp(RL.vx, steer * 7, 1 - Math.exp(-dt * 1.5));
      if (RL.alive) { const pitch = Math.atan2(RL.vy, Math.max(RL.vz, 1)); car.root.rotation.x = lerp(car.root.rotation.x, -pitch * .8, 1 - Math.exp(-dt * 3)); car.root.rotation.z += RL.spin * dt; car.root.rotation.y = lerp(car.root.rotation.y, -RL.vx * .03, .1); }
    } else {
      const sp = Math.hypot(RL.vx, RL.vz), f = Math.max(0, sp - 14 * dt) / (sp || 1); RL.vx *= f; RL.vz *= f; RL.vy -= RG * dt;
      if (RL.alive) { car.root.rotation.x = lerp(car.root.rotation.x, 0, .15); car.root.rotation.z = lerp(car.root.rotation.z, Math.round(car.root.rotation.z / Math.PI) * Math.PI, .1); }
    }
    RL.x += RL.vx * dt; RL.y += RL.vy * dt; RL.z += RL.vz * dt;
    const floor = RL.pool && RL.x > RL.pool.x0 && RL.x < RL.pool.x1 && RL.z > RL.pool.z0 && RL.z < RL.pool.z1 ? -1.4 : 0;
    if (RL.y <= floor + (floor < 0 ? 1.8 : 0) && RL.vy < 0) {
      const imp = -RL.vy;
      if (!RL.landed) {
        RL.landed = true; RL.landZ = Math.max(0, RL.z);
        const dist = Math.round(RL.landZ), airPts = Math.round(RL.air * 60);
        rampAddPts(dist * 3 + airPts);
        if (RL.eye) { const d = Math.hypot(RL.x - RL.eye.x, RL.z - RL.eye.z), ring = RL.eye.rings.find(rg => d <= rg[0]); if (ring) { rampAddPts(ring[1], ring[1] === 500 ? 'BULLSEYE' : 'TARGET HIT', true); fireworks(RL.S, new THREE.Vector3(RL.x, 2, RL.z), 30); } }
        if (floor < 0) { rampAddPts(400, 'SPLASH', true); rampSplash(); RL.state = 'sink'; RL.tEnd = 0; return rampCamUpdate(dt); }
      }
      if (floor < 0 && RL.state !== 'sink') { rampSplash(); RL.state = 'sink'; RL.tEnd = 0; return rampCamUpdate(dt); }
      if (RL.alive && imp > 28.8) rampCrash(1.2);
      else if (RL.alive && imp > 6) { detachParts(RL.car, RL.S, Math.min(3, (imp / 8) | 0), { x: RL.vx, z: RL.vz }); sfx.thud(); shake = Math.max(shake, .5); }
      RL.y = floor; RL.state = 'slide';
      if (imp > 4) { RL.vy = imp * .25; RL.vx *= .8; RL.vz *= .78; RL.spin *= .4; puff(RL.S, new THREE.Vector3(RL.x, .5, RL.z)); } else RL.vy = 0;
    }
    if (st === 'slide' && RL.y > floor + .05) RL.state = 'fly';
    if (RL.alive) {
      car.root.position.set(RL.x, Math.max(RL.y, floor), RL.z);
      // smash targets
      const cx = RL.x, cy = RL.y + 1.1, cz = RL.z, sp = Math.hypot(RL.vx, RL.vy, RL.vz);
      for (const o of RL.objs) {
        if (o.dead) continue; const p = o.m.position, dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, rr = o.r + 1.9;
        if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
        if (o.moving && o.v.lengthSq() > (RL.vx * RL.vx + RL.vz * RL.vz) * .8) continue;
        const l = Math.hypot(dx, dy, dz) || 1, k = .75 + Math.random() * .35;
        hitObj(o, new THREE.Vector3(RL.vx * k + dx / l * 4, Math.max(RL.vy, 0) * .5 + 4 + Math.random() * 5 + dy / l * 2, RL.vz * k + dz / l * 4), true);
        RL.vz *= .9; RL.vx *= .9;
        if (sp > 24 && Math.random() < .35) detachParts(RL.car, RL.S, 1, { x: RL.vx, z: RL.vz });
        if (o.kind === 'tnt' && RL.alive) { o.fuse = .01; }
      }
    }
    if (st === 'slide' && Math.hypot(RL.vx, RL.vz) < .8) { RL.tEnd += dt; if (RL.tEnd > 1.4) rampOver(); }
    if (!RL.alive) { RL.tEnd += dt; if (RL.tEnd > 2.4) rampOver(); }
    if ((RL.tFly = (RL.tFly || 0) + dt) > 12) rampOver();
    engineSet(clamp(Math.hypot(RL.vx, RL.vz) / 50, 0, 1), .2);
  } else if (st === 'sink') {
    RL.tEnd += dt; RL.y = lerp(RL.y, -2.2, 1 - Math.exp(-dt * 1.2)); RL.vx *= .95; RL.vz *= .95; RL.x += RL.vx * dt; RL.z += RL.vz * dt * .6;
    if (RL.alive) { car.root.position.set(RL.x, RL.y, RL.z); car.root.rotation.x = lerp(car.root.rotation.x, .25, .05); }
    if (RL.tEnd > 2.2) rampOver();
  }
  // flame
  RL.flame.visible = boosting && !!RL.alive; if (boosting) RL.flame.scale.set(1, .8 + Math.random() * .8, 1);
  // objects
  for (const o of RL.objs) {
    if (o.fuse != null && !o.dead) { o.fuse -= dt; if (o.fuse <= 0) tntBoom(o); }
    if (!o.moving || o.dead) continue;
    const p = o.m.position; o.v.y -= RG * dt; p.addScaledVector(o.v, dt);
    o.m.rotation.x += o.av.x * dt; o.m.rotation.y += o.av.y * dt; o.m.rotation.z += o.av.z * dt;
    const inPool = RL.pool && p.x > RL.pool.x0 && p.x < RL.pool.x1 && p.z > RL.pool.z0 && p.z < RL.pool.z1;
    const fl = o.floatY && inPool ? o.floatY : (o.hit && o.fallFloor ? o.fallFloor : o.hh);
    if (p.y < fl) { p.y = fl; if (o.v.y < 0) o.v.y *= o.kind === 'ball' ? -.6 : -.3; o.v.x *= .8; o.v.z *= .8; o.av.multiplyScalar(.75); }
    for (const q of RL.objs) {
      if (q === o || q.dead) continue; const qp = q.m.position, dx = qp.x - p.x, dy = qp.y - p.y, dz = qp.z - p.z, rr = o.r + q.r;
      const d2 = dx * dx + dy * dy + dz * dz; if (d2 > rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, rel = (o.v.x - q.v.x) * nx + (o.v.y - q.v.y) * ny + (o.v.z - q.v.z) * nz;
      if (rel > 3 && (!q.moving || q.v.lengthSq() < o.v.lengthSq())) {
        hitObj(q, new THREE.Vector3(q.v.x + nx * rel * .7 + o.v.x * .2, q.v.y + Math.max(1, ny * rel * .5) + 1.5, q.v.z + nz * rel * .7 + o.v.z * .2), false);
        o.v.multiplyScalar(.7);
      } else if (q.moving) { const push = (rr - d) * .5; qp.x += nx * push; qp.z += nz * push; p.x -= nx * push; p.z -= nz * push; }
    }
    if (o.v.lengthSq() < .3 && p.y <= fl + .05) { o.rest = (o.rest || 0) + dt; if (o.rest > .4) { o.moving = false; o.v.set(0, 0, 0); } } else o.rest = 0;
  }
  updDebris(dt);
  rampCamUpdate(dt);
  rampHud();
}
function rampSplash() {
  const p = new THREE.Vector3(RL.x, .6, RL.z);
  chunks(RL.S, p, new THREE.Vector3(0, 8, 0), [0x3EC6F0, 0xBDEFFF, 0xFFFFFF], 30, 6);
  for (const o of RL.objs) if (o.kind === 'ball' && o.m.position.distanceTo(p) < 12) { const dir = o.m.position.clone().sub(p).normalize(); hitObj(o, new THREE.Vector3(dir.x * 9, 12, dir.z * 9), false); }
  hiss(700, .6, .8, .9); tone('sine', 200, 60, .5, .5); shake = 1; RL.flame.visible = false; engineStop();
}
const rampTmp = new THREE.Vector3();
function rampCamUpdate(dt) {
  const st = RL.state, cam = rampCam, narrow = innerWidth / innerHeight < 1 ? 1.45 : 1;
  let pos, look, k = 3;
  if (st === 'ready') { pos = rampTmp.set(0, 51.5 + 2 * narrow, -144 - 4 * narrow); look = new THREE.Vector3(0, 30, -96); k = 2; }
  else if (st === 'roll') { const q = pathAt(RL.s), qb = pathAt(RL.s - 11 * narrow); const ch = Math.max(0, RL.car.height - 2); pos = rampTmp.set(RL.x * .6, Math.max(qb.y, q.y) + 4.2 * narrow + ch * 1.4, qb.z - ch); look = new THREE.Vector3(RL.x * .5, q.y + .6 + ch * .5, q.z + 16); k = 6; }
  else if (st === 'fly' || (st === 'slide' && RL.alive)) { pos = rampTmp.set(RL.x + 5 * narrow, Math.max(RL.y + 5, 4.5), RL.z - 15 * narrow); look = new THREE.Vector3(RL.x * .3, RL.y * .55 + 1, RL.z + 14); k = 3.5; }
  else { RL.orb = (RL.orb || 0) + dt * .35; const R = 22 * narrow; pos = rampTmp.set(RL.x + Math.sin(RL.orb + .8) * R, 10, RL.z + Math.cos(RL.orb + .8) * R - 6); look = new THREE.Vector3(RL.x, 1.5, RL.z + 4); k = 2; }
  cam.position.lerp(pos, 1 - Math.exp(-dt * k)); RL.look.lerp(look, 1 - Math.exp(-dt * k * 1.4)); cam.lookAt(RL.look);
  if (shake > 0) { cam.position.x += rand(-1, 1) * shake * .5; cam.position.y += rand(-1, 1) * shake * .4; shake = Math.max(0, shake - dt * 2.5); }
}
function rampOver() {
  if (RL.state === 'over') return;
  RL.state = 'over'; engineStop(); RL.flame.visible = false;
  const def = carById(save.car), coins = Math.max(1, Math.round(RL.score / 20 * def.mult));
  const prev = save.rampBest[RL.target] || 0, best = RL.score > prev; if (best) save.rampBest[RL.target] = RL.score;
  award(coins, null);
  const rows = [['Distance', Math.round(RL.landZ) + ' m'], ['Air time', RL.air.toFixed(1) + ' s'], ['Things smashed', RL.hits]];
  $('#rrRows').innerHTML = rows.map(r => '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('') + (RL.bonusTxt.length ? '<p class="rr-bonus">' + RL.bonusTxt.join(' · ') + '</p>' : '');
  $('#rrScore').textContent = RL.score; $('#rrCoins').textContent = '+' + coins;
  $('#rrBest').textContent = best ? 'New best!' : 'Best: ' + prev;
  $('#rrBest').classList.toggle('new', best);
  setTimeout(() => { if (mode === 'ramp' && RL.state === 'over') { rampUi(); if (best) fireworks(RL.S, new THREE.Vector3(RL.x, 6, RL.z), 30); } }, 600);
  rampUi(true);
}

/* ---- ramp UI ---- */
function rampBestLbl() { $$('#rampPick .tpick').forEach(b => { const v = save.rampBest[b.dataset.t]; b.querySelector('small').textContent = v ? 'Best ' + v : 'New!'; }); }
function rampScoreHud(bump) { const e = $('#rampScore'); e.textContent = RL.score; if (bump) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function rampHud() {
  $('#rampFuel').style.width = Math.round(RL.fuel * 100) + '%';
  const d = RL.state === 'ready' || RL.state === 'roll' ? 0 : Math.max(0, Math.round(RL.landed ? RL.landZ : RL.z));
  $('#rampDist').textContent = d + ' m';
  $('#rampSpeed').textContent = Math.round((RL.state === 'roll' ? RL.sp : Math.hypot(RL.vx, RL.vz)) * 2.2);
}
function rampUi(hideRes) {
  const st = RL.state;
  $('#rampPanel').hidden = st !== 'ready';
  $('#rampCtl').hidden = !(st === 'roll' || st === 'fly');
  $('#rampRes').hidden = st !== 'over' || !!hideRes;
  $('#rampBoostRow').hidden = st !== 'roll';
  $('#rampCarName').textContent = carById(save.car).name;
  rampScoreHud(false); rampHud();
}
function rampTouchReset() { RLin.boost = RLin.left = RLin.right = false; $$('#rampCtl [data-r]').forEach(b => b.classList.remove('on')); }
(function rampUiInit() {
  const pick = $('#rampPick');
  Object.keys(RAMP_TARGETS).forEach(id => {
    const t = RAMP_TARGETS[id], b = document.createElement('button'); b.type = 'button'; b.className = 'tpick'; b.dataset.t = id;
    b.innerHTML = '<i style="background:' + t.color + '"></i><b>' + t.name + '</b><small></small>';
    b.onclick = () => { if (RL.state === 'ready') setTarget(id); }; pick.appendChild(b);
  });
  $('#rampLaunch').onclick = rampLaunch;
  $('#rampAgain').onclick = () => { rampResetRun(); };
  $('#rampCar').onclick = () => goCar('ramp');
  $('#rampResCar').onclick = () => goCar('ramp');
  $('#rampMenu').onclick = goMenu; $('#rampResMenu').onclick = goMenu;
  $$('#rampCtl [data-r]').forEach(b => {
    const k = b.dataset.r;
    const on = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} RLin[k] = true; b.classList.add('on'); };
    const off = () => { RLin[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
})();

/* ================= SHOWROOM ================= */
const SH = { obj: null, kind: '', ang: 0 };
(function buildShow() {
  const S = new THREE.Scene(); SH.S = S; S.background = new THREE.Color(0x232833); S.fog = new THREE.Fog(0x232833, 30, 80);
  S.add(new THREE.HemisphereLight(0xDDE8FF, 0x3A3026, .7));
  const key = new THREE.DirectionalLight(0xFFF0D8, .9); key.position.set(8, 14, 10); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); S.add(key);
  const rim = new THREE.DirectionalLight(0x8FD3FF, .5); rim.position.set(-10, 6, -10); S.add(rim);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 48), M(0x2C3240)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl);
  SH.table = new THREE.Group(); S.add(SH.table);
  mesh(cyl(4.6, .4, 40), M(0x14171D), 0, .2, 0, SH.table);
  const ring = mesh(new THREE.TorusGeometry(4.6, .14, 8, 48), YEL, 0, .4, 0, SH.table); ring.rotation.x = Math.PI / 2;
  const r = seeded(9); const cols = [0x6E737C, 0x8A9099, 0x5A4A3C, 0x9C6ADE, 0x1F6FEB];
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * .3, R = 22 + r() * 6, x = Math.sin(a) * R, z = -Math.cos(a) * R; const k = 2 + ((r() * 5) | 0); for (let j = 0; j < k; j++) { const m = mesh(box(4.2, .6, 2.1), M(cols[(r() * cols.length) | 0]), x, .3 + j * .62, z, S); m.rotation.y = r() * TAU; } }
})();
function showSet(kind) {
  if (SH.obj) SH.table.remove(SH.obj);
  if (kind === 'char') { const gg = buildGuy(CHARS[save.char] || CHARS[0]).g; gg.position.y = .4; SH.obj = gg; }
  else { const id = kind === 'car' ? (UI.preview || save.car) : save.car; const c = buildCar(carById(id), CHARS[save.char] || CHARS[0]); c.root.position.y = .4; SH.obj = c.root; }
  SH.kind = kind; SH.table.add(SH.obj);
}
function showUpdate(dt) {
  SH.ang += dt * .25; SH.table.rotation.y += dt * .5;
  const ch = SH.kind === 'char', narrow = innerWidth / innerHeight < 1, R = (ch ? 8.5 : 13) * (narrow ? 1.45 : 1);
  showCam.position.set(Math.sin(.6) * R, ch ? 3.6 : 4.6, Math.cos(.6) * R); showCam.lookAt(0, ch ? 1.9 : 1.1, 0);
}
function layoutShow() {
  const w = innerWidth, h = innerHeight;
  if (w > 760 && w / h > 1) showCam.setViewOffset(w * 1.5, h, 0, 0, w, h);
  else showCam.setViewOffset(w, h * 1.7, 0, h * .55, w, h);
}

/* ================= UI ================= */
const UI = { preview: null, carMode: 'drive' };
let mode = 'menu';
const screens = { menu: $('#scrMenu'), char: $('#scrChar'), car: $('#scrCar'), yard: $('#scrYard'), map: $('#scrMap'), ramp: $('#scrRamp') };
function screen(n) { for (const k in screens) screens[k].hidden = k !== n; }
function goMenu() { mode = 'menu'; screen('menu'); $('#hud').hidden = true; $('#touch').hidden = true; engineStop(); showSet('menu'); refreshCoins(); resetTouch(); }
function goChar() { mode = 'menu'; screen('char'); renderChars(); showSet('char'); }
function goCar(m) { UI.carMode = m; UI.preview = save.car; mode = 'menu'; screen('car'); $('#carTitle').textContent = m === 'garage' ? 'Garage' : 'Pick your car'; renderCars(); showSet('car'); }
function goMap() { mode = 'menu'; screen('map'); renderMaps(); showSet('car'); }
function renderMaps() {
  const g = $('#mapGrid'); g.innerHTML = '';
  Object.keys(MAP_DEFS).forEach(id => {
    const M_ = MAP_DEFS[id]; const b = document.createElement('button'); b.type = 'button'; b.className = 'mapcard'; b.setAttribute('aria-pressed', id === save.map);
    const cv = document.createElement('canvas'); cv.width = cv.height = 240; drawMap(cv, M_, mapTracks[id] || (mapTracks[id] = trackSamples(M_.ctrl)), true);
    b.appendChild(cv); b.insertAdjacentHTML('beforeend', '<b>' + M_.name + '</b><span>' + M_.blurb + '</span>');
    b.onclick = () => { save.map = id; persist(); renderMaps(); }; g.appendChild(b);
  });
}
function startDrive() {
  D = MAPS[save.map] || buildDrive(save.map);
  mode = 'drive'; screen(null); const hud = $('#hud'); hud.hidden = false; hud.dataset.mode = 'drive'; $('#touch').hidden = !isTouch;
  if (P.obj && P.obj.root.parent) P.obj.root.parent.remove(P.obj.root);
  D.machines.forEach(m => { if (m.car && m.car.root.parent) m.car.root.parent.remove(m.car.root); m.car = null; m.state = 'idle'; if (m.setHead) m.setHead(8.6); });
  spawnCar(4); P.respawnT = 0;
  driveCam.position.set(P.x - Math.sin(P.h) * 11, 6, P.z - Math.cos(P.h) * 11);
  D.mmCtx = $('#minimap').getContext('2d');
  const hint = $('#hint'); hint.style.opacity = 1; hint.hidden = isTouch; setTimeout(() => hint.style.opacity = 0, 6000);
  engineStart(); refreshCoins();
}
function goYard() {
  if (!Y.built) buildYard();
  mode = 'yard'; screen('yard'); const hud = $('#hud'); hud.hidden = false; hud.dataset.mode = 'yard'; $('#touch').hidden = true; engineStop();
  if (!save.owned.includes(Y.sel)) Y.sel = save.car; renderTray(); layoutYard(); refreshCoins();
}
function swatches(c) { return '<span class="sw"><i style="background:' + hex(c.skin) + '"></i><i style="background:' + hex(c.shirt) + '"></i><i style="background:' + hex(c.pants) + '"></i></span>'; }
function renderChars() {
  const g = $('#charGrid'); g.innerHTML = '';
  CHARS.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.setAttribute('aria-pressed', i === save.char); b.innerHTML = '<img class="thumb face" alt="" src="' + (thumbs['char' + i] || '') + '"><b>' + c.name + '</b>'; b.onclick = () => { save.char = i; persist(); renderChars(); showSet('char'); }; g.appendChild(b); });
}
const thumbs = {};
function makeThumbs() {
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  r.setPixelRatio(1); r.setSize(320, 200); r.setClearColor(0x000000, 0);
  const S = new THREE.Scene(); S.add(new THREE.HemisphereLight(0xEAF2FF, 0x4A3E30, .95)); const k = new THREE.DirectionalLight(0xFFF3DD, .75); k.position.set(6, 10, 8); S.add(k);
  const cam = new THREE.PerspectiveCamera(30, 1.6, .1, 100); cam.position.set(5.3, 3.0, 6.8); cam.lookAt(0, 1.2, 0);
  CARS.forEach(def => {
    const c = buildCar(def, null); c.root.rotation.y = -.3; S.add(c.root);
    const ext = Math.max(1, def.len / 4.8, (c.height + .4) / 3.3);
    cam.position.set(5.3 * ext, 3.0 * ext, 6.8 * ext); cam.lookAt(0, Math.max(1.2, c.height * .45), 0);
    r.render(S, cam); thumbs[def.id] = r.domElement.toDataURL('image/png'); S.remove(c.root);
  });
  r.setSize(200, 200); cam.aspect = 1; cam.updateProjectionMatrix();
  cam.position.set(1.7, 2.75, 4.9); cam.lookAt(0, 2.05, 0);
  CHARS.forEach((ch, i) => { const g = buildGuy(ch).g; g.rotation.y = .25; S.add(g); r.render(S, cam); thumbs['char' + i] = r.domElement.toDataURL('image/png'); S.remove(g); });
  r.dispose(); try { r.forceContextLoss(); } catch (e) {}
}
const LOCK_SVG = '<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M3 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="1" y="7" width="12" height="9" rx="2" fill="currentColor"/></svg>';
const thumbImg = id => '<img class="thumb" alt="" src="' + (thumbs[id] || '') + '">';
const statRow = (n, v) => '<span>' + n + '</span><span class="bar"><i style="width:' + Math.round(v * 100) + '%"></i></span>';
function renderCars() {
  const list = $('#carList'); list.innerHTML = '';
  CARS.forEach(c => {
    const own = save.owned.includes(c.id), afford = save.coins >= c.price;
    const card = document.createElement('div'); card.className = 'carcard' + (own ? '' : ' locked') + (c.id === UI.preview ? ' sel' : '');
    const pick = document.createElement('button'); pick.type = 'button'; pick.className = 'cardpick'; pick.setAttribute('aria-pressed', c.id === UI.preview);
    pick.innerHTML = thumbImg(c.id) + (own ? '' : '<span class="lock">' + LOCK_SVG + 'Locked</span>') + '<b>' + c.name + '</b>';
    pick.onclick = () => { UI.preview = c.id; if (own) { save.car = c.id; persist(); } renderCars(); showSet('car'); };
    card.appendChild(pick);
    const foot = document.createElement('div'); foot.className = 'cardfoot';
    if (own) foot.innerHTML = '<span class="price own">' + (c.id === save.car ? '&#10003; Selected' : 'Owned') + '</span>';
    else { const bb = document.createElement('button'); bb.type = 'button'; bb.className = 'buy'; bb.disabled = !afford; bb.innerHTML = afford ? 'Buy <span class="coin-ico sm"></span>' + c.price : '<span class="coin-ico sm"></span>' + c.price + ' &middot; need ' + (c.price - save.coins) + ' more'; bb.onclick = () => buyCar(c.id); foot.appendChild(bb); }
    card.appendChild(foot); list.appendChild(card);
  });
  const p = carById(UI.preview), own = save.owned.includes(p.id), go = $('#carGo');
  $('#saName').textContent = p.name;
  if (own) { go.disabled = false; go.className = 'btn big'; go.innerHTML = (UI.carMode === 'drive' ? 'Next: pick a map' : UI.carMode === 'ramp' ? 'Go to the ramp' : 'Done') + ICON.go; $('#saSub').textContent = UI.carMode === 'garage' ? 'This is your car' : 'Ready to roll'; }
  else { const af = save.coins >= p.price; go.disabled = !af; go.className = 'btn big alt'; go.textContent = af ? 'Buy for ' + p.price + ' coins' : 'Locked'; $('#saSub').textContent = af ? 'You have enough coins!' : 'Earn ' + (p.price - save.coins) + ' more coins to unlock'; }
}
function buyCar(id) {
  const p = carById(id); if (save.owned.includes(id) || save.coins < p.price) return;
  save.coins -= p.price; save.owned.push(id); save.car = id; UI.preview = id; persist(); refreshCoins(); sfx.buy(); toast('UNLOCKED!'); renderCars(); showSet('car');
}
function renderTray() {
  const t = $('#yardTray'); t.innerHTML = '';
  CARS.filter(c => save.owned.includes(c.id)).forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.setAttribute('aria-pressed', c.id === Y.sel); b.innerHTML = thumbImg(c.id) + '<b class="nm">' + c.name + '</b>'; b.onclick = () => { Y.sel = c.id; renderTray(); }; t.appendChild(b); });
}
$('#btnDrive').onclick = goChar;
$('#btnYard').onclick = goYard;
$('#btnGarage').onclick = () => goCar('garage');
$('#charBack').onclick = goMenu;
$('#charNext').onclick = () => goCar('drive');
$('#carBack').onclick = () => UI.carMode === 'drive' ? goChar() : goMenu();
$('#btnRamp').onclick = () => goCar('ramp');
$('#mapBack').onclick = () => goCar('drive');
$('#mapGo').onclick = startDrive;
$('#carGo').onclick = () => {
  const p = carById(UI.preview);
  if (!save.owned.includes(p.id)) { buyCar(p.id); return; }
  save.car = p.id; persist(); UI.carMode === 'drive' ? goMap() : UI.carMode === 'ramp' ? startRamp() : goMenu();
};
$('#btnMenu').onclick = goMenu;
$$('.machines .btn').forEach(b => b.onclick = () => yardDrop(b.dataset.m));
$('#panL').onclick = () => { Y.camT = 0; };
$('#panR').onclick = () => { Y.camT = Y.panMax; };
let yDrag = null;
stage.addEventListener('pointerdown', e => { if (mode === 'yard') yDrag = { x: e.clientX, cam: Y.camT }; });
addEventListener('pointermove', e => { if (!yDrag || mode !== 'yard') return; Y.camT = clamp(yDrag.cam - (e.clientX - yDrag.x) * (2 * Y.halfW / innerWidth), 0, Y.panMax); });
addEventListener('pointerup', () => { yDrag = null; }); addEventListener('pointercancel', () => { yDrag = null; });
const ICON = {"sound": "<svg class=\"ico\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 9.5h4l5-4.5v14l-5-4.5H3z\" fill=\"currentColor\"/><path d=\"M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"/></svg>", "mute": "<svg class=\"ico\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 9.5h4l5-4.5v14l-5-4.5H3z\" fill=\"currentColor\"/><path d=\"M16 9l5 6M21 9l-5 6\" stroke=\"currentColor\" stroke-width=\"2.6\" stroke-linecap=\"round\"/></svg>", "go": "<svg class=\"ico\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 4.5v15l12-7.5z\" fill=\"currentColor\"/></svg>"};
function muteLabel() { const b = $('#btnMute'); b.innerHTML = ICON[save.muted ? 'mute' : 'sound'] + '<span>' + (save.muted ? 'Sound off' : 'Sound on') + '</span>'; b.setAttribute('aria-pressed', !save.muted); }
$('#btnMute').onclick = () => { save.muted = !save.muted; persist(); muteLabel(); if (master) master.gain.value = save.muted ? 0 : .55; };
muteLabel();

addEventListener('keydown', e => {
  if (mode === 'ramp') { keys[e.code] = true; if (['ArrowUp', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if ((e.code === 'Enter' || e.code === 'Space') && RL.state === 'ready' && !e.repeat) rampLaunch(); if (e.code === 'Escape') goMenu(); return; }
  if (mode !== 'drive') return;
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR' && P.obj && !P.busy) { D.S.remove(P.obj.root); respawnNear(P.x, P.z); }
  if (e.code === 'Escape') goMenu();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; resetTouch(); });

/* touch: steering stick + pedals */
const stick = $('#stick'), knob = $('#knob'); let stickId = null;
function stickMove(e) { const r = stick.getBoundingClientRect(); const dx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1); touchIn.steer = -dx; knob.style.transform = 'translateX(' + (dx * r.width * .32) + 'px)'; }
stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); stickMove(e); e.preventDefault(); });
stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) stickMove(e); });
const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; touchIn.steer = 0; knob.style.transform = ''; };
stick.addEventListener('pointerup', stickEnd); stick.addEventListener('pointercancel', stickEnd);
$$('.pedal').forEach(p => {
  const k = p.dataset.k;
  const on = e => { e.preventDefault(); p.setPointerCapture && p.setPointerCapture(e.pointerId); touchIn[k] = true; p.classList.add('on'); };
  const off = () => { touchIn[k] = false; p.classList.remove('on'); };
  p.addEventListener('pointerdown', on); p.addEventListener('pointerup', off); p.addEventListener('pointercancel', off); p.addEventListener('lostpointercapture', off);
  p.addEventListener('contextmenu', e => e.preventDefault());
});
function resetTouch() { touchIn.steer = 0; touchIn.gas = touchIn.back = touchIn.drift = false; knob.style.transform = ''; $$('.pedal').forEach(p => p.classList.remove('on')); }
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

/* ================= loop ================= */
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h);
  [driveCam, yardCam, showCam, rampCam].forEach(c => { c.aspect = w / h; c.updateProjectionMatrix(); });
  layoutShow(); if (Y.built) layoutYard();
}
addEventListener('resize', resize); resize();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  sirenTick(now);
  if (mode === 'drive') { driveUpdate(dt); renderer.render(D.S, driveCam); }
  else if (mode === 'yard') { yardUpdate(dt); renderer.render(Y.S, yardCam); }
  else if (mode === 'ramp') { rampUpdate(dt); renderer.render(RL.S, rampCam); }
  else { showUpdate(dt); renderer.render(SH.S, showCam); }
}
if (/\/games\/crash-crush\//.test(location.pathname)) $('#denLink').hidden = false;
makeThumbs();
$('#loading').remove();
goMenu();
requestAnimationFrame(frame);
window.__cc = { P, get D() { return D; }, RL, Y, save, startRamp, rampLaunch, setTarget, keys, touchIn, startDrive, goYard, yardDrop, capture, goMenu };
})();
