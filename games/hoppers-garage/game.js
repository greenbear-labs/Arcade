/* Hopper's Garage: a no-lose car fixing game for little mechanics. */
(function () {
  'use strict';

  var cv = document.getElementById('game');
  var ctx = cv.getContext('2d');
  var c = ctx; // current drawing context (swapped for offscreen drawing)
  var W = 0, H = 0, DPR = 1, VW = 1600, VH = 1000, S = 1, OX = 0, OY = 0;
  var L = 0, T = 0, R = 0, B = 0; // screen edges in stage units
  var INK = '#2d2442';
  var TAU = Math.PI * 2;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    VW = Math.max(1100, Math.min(1800, W / H * VH));
    S = Math.min(W / VW, H / VH);
    OX = (W - VW * S) / 2; OY = (H - VH * S) / 2;
    L = -OX / S; T = -OY / S; R = (W - OX) / S; B = (H - OY) / S;
  }
  window.addEventListener('resize', resize);
  resize();

  function withCtx(k, fn) { var o = c; c = k; try { fn(); } finally { c = o; } }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    var t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return dist(px, py, ax + dx * t, ay + dy * t);
  }

  // ---------------------------------------------------------------- shapes
  function line(w, col) { c.lineWidth = w || 6; c.strokeStyle = col || INK; c.lineJoin = 'round'; c.lineCap = 'round'; }
  function fs(fill, w) { c.fillStyle = fill; c.fill(); line(w); c.stroke(); }
  function rr(x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function circle(x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function ell(x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function roundPoly(p, r) {
    var n = p.length;
    c.beginPath();
    c.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
    for (var i = 0; i < n; i++) {
      var a = p[i], b = p[(i + 1) % n];
      c.arcTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r);
    }
    c.closePath();
  }
  function star(x, y, r1, r2, n, rot) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = (rot || -Math.PI / 2) + i * Math.PI / n, r = i % 2 ? r2 : r1;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }
  // a thick outlined noodle limb
  function noodle(pts, w, col) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    line(w + 10); c.stroke();
    line(w, col); c.stroke();
  }
  function text(str, x, y, size, fill, align) {
    c.font = '900 ' + size + 'px "Arial Rounded MT Bold", "Nunito", ui-rounded, "Trebuchet MS", system-ui, sans-serif';
    c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = size * 0.22; c.strokeStyle = INK;
    c.strokeText(str, x, y);
    c.fillStyle = fill; c.fillText(str, x, y);
  }

  // ---------------------------------------------------------------- sound
  var AC = null, master = null;
  var muted = false;
  try { muted = localStorage.getItem('hg-muted') === '1'; } catch (e) {}
  function audio() {
    if (!AC) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try { AC = new A(); master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination); } catch (e) { return null; }
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(f, d, type, v, f2, delay) {
    if (muted || !audio()) return;
    var t0 = AC.currentTime + (delay || 0);
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v || 0.3, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + d + 0.05);
  }
  var noiseBuf = null;
  function noise(d, v, freq, q, delay, type) {
    if (muted || !audio()) return;
    if (!noiseBuf) {
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    var t0 = AC.currentTime + (delay || 0);
    var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type || 'bandpass'; f.frequency.value = freq || 1000; f.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v || 0.2, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.05);
  }
  var lastNoise = {};
  function every(key, gap) {
    var n = performance.now();
    if (lastNoise[key] && n - lastNoise[key] < gap) return false;
    lastNoise[key] = n; return true;
  }
  var SFX = {
    tap: function () { tone(660, 0.08, 'triangle', 0.25, 880); },
    hop: function () { tone(300, 0.25, 'square', 0.12, 900); tone(500, 0.18, 'sine', 0.2, 1200, 0.05); },
    land: function () { tone(180, 0.12, 'sine', 0.3, 90); },
    boop: function () { tone(330, 0.15, 'sine', 0.3, 220); },
    pop: function () { tone(500, 0.1, 'sine', 0.35, 1400); },
    bonk: function () { tone(180, 0.12, 'triangle', 0.4, 120); noise(0.08, 0.2, 600, 2); },
    boing: function () { tone(220, 0.4, 'sine', 0.35, 660); tone(330, 0.3, 'triangle', 0.12, 990, 0.04); },
    zap: function () { noise(0.15, 0.25, 3000, 3); tone(900, 0.12, 'square', 0.1, 1800); },
    ding: function () { tone(1320, 0.4, 'sine', 0.25); tone(1760, 0.5, 'sine', 0.15, null, 0.08); },
    scrub: function () { if (every('scrub', 90)) noise(0.09, 0.12, 2600 + Math.random() * 800, 2); },
    sand: function () { if (every('sand', 80)) noise(0.08, 0.14, 1600 + Math.random() * 600, 1.5); },
    spray: function () { if (every('spray', 120)) noise(0.14, 0.12, 5000, 0.8, 0, 'highpass'); },
    vac: function () { if (every('vac', 110)) { noise(0.14, 0.12, 500, 0.8); tone(110, 0.14, 'sawtooth', 0.04); } },
    fwoop: function () { tone(300, 0.3, 'sine', 0.3, 1600); noise(0.2, 0.12, 2000, 1); },
    pump: function () { noise(0.25, 0.25, 1400, 0.7); tone(200, 0.2, 'sine', 0.15, 320); },
    glug: function () { if (every('glug', 160)) tone(140 + Math.random() * 60, 0.12, 'sine', 0.3, 90); },
    twist: function () { tone(400, 0.08, 'square', 0.08); tone(500, 0.08, 'square', 0.08, null, 0.09); tone(600, 0.08, 'square', 0.08, null, 0.18); },
    clunk: function () { tone(120, 0.15, 'triangle', 0.4, 70); noise(0.06, 0.15, 900, 2); },
    chime: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.22, null, i * 0.09); }); },
    win: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, 0.3, 'square', 0.1, null, i * 0.12); tone(f, 0.3, 'triangle', 0.2, null, i * 0.12); }); },
    vroom: function () { tone(70, 1.2, 'sawtooth', 0.12, 260); tone(90, 1.0, 'square', 0.06, 300, 0.1); },
    honk: function () { tone(392, 0.18, 'square', 0.12); tone(494, 0.18, 'square', 0.1); tone(392, 0.2, 'square', 0.12, null, 0.22); tone(494, 0.2, 'square', 0.1, null, 0.22); },
    beep: function () { tone(1200, 0.07, 'square', 0.08); tone(1600, 0.09, 'square', 0.08, null, 0.08); }
  };

  // ---------------------------------------------------------------- particles
  var fx = [];
  function burst(x, y, n, kind, col, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = (speed || 300) * (0.4 + Math.random() * 0.8);
      fx.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'confetti' ? 300 : 0),
        life: 0, max: kind === 'bubble' ? rand(0.6, 1.2) : rand(0.5, 1.1), kind: kind, col: col || '#fff',
        r: kind === 'bubble' ? rand(8, 22) : kind === 'confetti' ? rand(8, 14) : rand(10, 20), rot: Math.random() * TAU, vr: rand(-8, 8) });
    }
  }
  var CONFETTI = ['#ff5a6e', '#ffd23f', '#4fd1ff', '#7ee05a', '#b78bff', '#ff9a3c'];
  function confetti(x, y, n) { for (var i = 0; i < n; i++) burst(x, y, 1, 'confetti', CONFETTI[i % CONFETTI.length], 700); }
  function updFx(dt) {
    for (var i = fx.length - 1; i >= 0; i--) {
      var p = fx[i];
      p.life += dt;
      if (p.life > p.max) { fx.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.kind === 'confetti') { p.vy += 900 * dt; p.vx *= 0.98; p.max = 2.2; }
      else if (p.kind === 'bubble') { p.vy -= 200 * dt; p.vx *= 0.95; p.vy *= 0.95; }
      else if (p.kind === 'dust') { p.vy += 300 * dt; p.vx *= 0.94; }
      else { p.vx *= 0.92; p.vy *= 0.92; }
    }
  }
  function drawFx() {
    fx.forEach(function (p) {
      var k = p.life / p.max, a = 1 - k;
      c.save(); c.globalAlpha = clamp(a * 1.5, 0, 1);
      c.translate(p.x, p.y); c.rotate(p.rot);
      if (p.kind === 'bubble') {
        circle(0, 0, p.r * (0.6 + k * 0.6)); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); line(3, '#fff'); c.stroke();
        circle(-p.r * 0.3, -p.r * 0.3, p.r * 0.22); c.fillStyle = '#fff'; c.fill();
      } else if (p.kind === 'star') {
        star(0, 0, p.r, p.r * 0.45, 4); c.fillStyle = p.col; c.fill();
      } else if (p.kind === 'confetti') {
        c.fillStyle = p.col; c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      } else { // dust / puff
        circle(0, 0, p.r * (0.5 + k)); c.fillStyle = p.col; c.fill();
      }
      c.restore();
    });
  }

  // ---------------------------------------------------------------- Hopper the grasshopper
  // Origin at his feet. o: { t, face (1 right / -1 left), pose: idle|hop|cheer|point|wave, crouch 0..1 }
  var HOP_G = '#8be05a', HOP_D = '#5cb83c', HOP_BLUE = '#3f7fe0', HOP_CAP = '#ff5a4e';
  function drawHopper(x, y, s, o) {
    o = o || {};
    var t = o.t || 0, pose = o.pose || 'idle', cr = o.crouch || 0;
    var bob = pose === 'hop' ? 0 : Math.sin(t * 3) * 4;
    c.save(); c.translate(x, y); c.scale(s * (o.face || 1), s);
    var hipY = -120 + cr * 40 + bob * 0.5;

    // hind legs: knees poke up behind him, the grasshopper way
    function hindLeg(ox, col) {
      var hx = ox - 10, hy = hipY + 10, kx, ky, fx2, fy;
      if (pose === 'hop') { kx = hx - 50; ky = hy + 40; fx2 = hx - 110; fy = hy + 130; }
      else { kx = hx - 70 - cr * 15; ky = hy - 60 - cr * 25; fx2 = hx - 15; fy = 0; }
      // thigh (chunky drumstick)
      c.save(); c.translate((hx + kx) / 2, (hy + ky) / 2); c.rotate(Math.atan2(ky - hy, kx - hx));
      ell(0, 0, dist(hx, hy, kx, ky) / 2 + 18, 24); fs(col, 6);
      c.strokeStyle = 'rgba(45,36,66,.35)'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-14, -8); c.lineTo(-6, 8); c.moveTo(4, -10); c.lineTo(12, 8); c.stroke();
      c.restore();
      noodle([[kx, ky], [fx2, fy - 4]], 12, col);
      ell(fx2 + 12, fy - 6, 24, 11); fs(col, 5);
    }
    hindLeg(-14, HOP_D);
    hindLeg(18, HOP_G);

    // abdomen tail peeking out the back
    c.save(); c.translate(-48, hipY - 18); c.rotate(-0.35 + Math.sin(t * 2) * 0.04);
    ell(-24, 0, 52, 30); fs(HOP_G, 6);
    c.strokeStyle = 'rgba(45,36,66,.35)'; c.lineWidth = 4;
    for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(-30 + i * 18, 0, 26, -1.1, 1.1); c.stroke(); }
    c.restore();

    // arms
    var sx = 8, sy = hipY - 70;
    var farHand, nearHand;
    if (pose === 'cheer') { farHand = [-40, sy - 90 + Math.sin(t * 12) * 8]; nearHand = [60, sy - 95 + Math.cos(t * 12) * 8]; }
    else if (pose === 'hop') { farHand = [-50, sy - 60]; nearHand = [70, sy - 70]; }
    else if (pose === 'point') { farHand = [-20, sy + 40]; nearHand = [110, sy - 30]; }
    else if (pose === 'wave') { farHand = [-20, sy + 40]; nearHand = [80 + Math.sin(t * 9) * 18, sy - 90]; }
    else { farHand = [-26, sy + 48]; nearHand = [52, sy + 44 + Math.sin(t * 3) * 3]; }
    noodle([[sx - 14, sy], [farHand[0] - 10, (sy + farHand[1]) / 2 + 10], farHand], 11, HOP_D);
    circle(farHand[0], farHand[1], 14); fs(HOP_D, 5);

    // body in blue overalls
    rr(-44, hipY - 92, 88, 112, 40); fs(HOP_G, 6);
    c.save(); rr(-44, hipY - 92, 88, 112, 40); c.clip();
    c.fillStyle = HOP_BLUE; c.fillRect(-60, hipY - 50, 120, 120);
    c.fillRect(-26, hipY - 76, 52, 30);
    c.fillStyle = '#ffd23f'; circle(-18, hipY - 62, 6); c.fill(); circle(18, hipY - 62, 6); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)'; rr(-14, hipY - 36, 28, 20, 6); c.fill();
    c.restore();
    rr(-44, hipY - 92, 88, 112, 40); line(6); c.stroke();
    c.beginPath(); c.moveTo(-26, hipY - 46); c.lineTo(-26, hipY - 76); c.lineTo(26, hipY - 76); c.lineTo(26, hipY - 46); line(4); c.stroke();

    // head
    var hx = 18, hy = hipY - 150;
    c.save(); c.translate(hx, hy); c.rotate(pose === 'hop' ? -0.12 : Math.sin(t * 1.5) * 0.04);
    // antennae
    var aw = Math.sin(t * 4) * 6;
    noodle([[10, -50], [30, -120], [70 + aw, -128]], 4, HOP_D);
    noodle([[-10, -52], [-10, -130], [26 + aw, -150]], 4, HOP_D);
    circle(70 + aw, -128, 9); fs('#ffd23f', 4); circle(26 + aw, -150, 9); fs('#ffd23f', 4);
    // head shape: bean
    ell(0, 0, 70, 58, -0.1); fs(HOP_G, 7);
    // backwards cap
    c.save(); ell(0, 0, 70, 58, -0.1); c.clip();
    c.fillStyle = HOP_CAP; ell(-8, -48, 74, 40, -0.1); c.fill();
    c.restore();
    c.save(); ell(0, 0, 70, 58, -0.1); c.clip(); c.beginPath(); c.ellipse(-8, -48, 74, 40, -0.1, 0, Math.PI); line(5); c.stroke(); c.restore();
    rr(-104, -40, 52, 18, 9); fs(HOP_CAP, 5); // brim to the back
    circle(-6, -84, 8); fs('#ffd23f', 4);
    // eyes
    var blink = (t % 4.2) > 4.05 ? 0.15 : 1;
    var lookX = o.look || 0;
    ell(28, -2, 22, 28 * blink); fs('#fff', 5);
    ell(-10, -4, 19, 25 * blink); fs('#fff', 5);
    if (blink > 0.5) {
      c.fillStyle = INK;
      circle(34 + lookX * 6, 2, 10); c.fill(); circle(-4 + lookX * 6, 0, 9); c.fill();
      c.fillStyle = '#fff'; circle(38 + lookX * 6, -3, 3.5); c.fill(); circle(0 + lookX * 6, -5, 3); c.fill();
    }
    // smile + blush
    c.fillStyle = 'rgba(255,110,140,.55)'; ell(46, 30, 12, 7); c.fill();
    c.beginPath();
    if (pose === 'cheer' || pose === 'hop') { c.moveTo(8, 26); c.quadraticCurveTo(30, 58, 52, 24); c.closePath(); c.fillStyle = '#c0394f'; c.fill(); line(5); c.stroke(); }
    else { c.moveTo(12, 30); c.quadraticCurveTo(30, 46, 50, 28); line(5); c.stroke(); }
    c.restore();

    // near arm (holds a wrench when idle)
    noodle([[sx + 22, sy], [nearHand[0] - 4, (sy + nearHand[1]) / 2 + 14], nearHand], 11, HOP_G);
    if (pose === 'idle' || pose === 'point') {
      c.save(); c.translate(nearHand[0], nearHand[1]); c.rotate(pose === 'point' ? -0.2 : -0.9 + Math.sin(t * 3) * 0.05);
      rr(-6, -70, 14, 70, 6); fs('#c9d1e0', 5);
      c.beginPath(); c.arc(1, -78, 18, 0.9, TAU - 0.9 + Math.PI * 2 * 0); c.lineTo(1, -78); c.closePath();
      c.beginPath(); c.arc(1, -80, 18, Math.PI * 1.75, Math.PI * 3.25); c.lineTo(8, -96); c.lineTo(-6, -96); c.closePath(); fs('#c9d1e0', 5);
      c.restore();
    }
    circle(nearHand[0], nearHand[1], 15); fs(HOP_G, 5);
    c.restore();
  }

  // ---------------------------------------------------------------- Bolts the robot
  var BOT = '#ff9a3c', BOT_D = '#d9741a';
  function drawBolts(x, y, s, o) {
    o = o || {};
    var t = o.t || 0, mood = o.mood || 'happy';
    c.save(); c.translate(x, y + Math.sin(t * 2.6) * 10); c.scale(s * (o.face || 1), s);
    // thruster flame
    var fl = 30 + Math.sin(t * 30) * 8;
    c.beginPath(); c.moveTo(-20, 62); c.quadraticCurveTo(0, 62 + fl * 2, 20, 62); c.closePath(); c.fillStyle = '#ffd23f'; c.fill();
    c.beginPath(); c.moveTo(-10, 62); c.quadraticCurveTo(0, 62 + fl, 10, 62); c.closePath(); c.fillStyle = '#fff6c2'; c.fill();
    rr(-26, 48, 52, 20, 8); fs('#8d93a8', 5);
    // arms
    var wave = mood === 'cheer' ? Math.sin(t * 12) * 20 : 0;
    var la = mood === 'cheer' ? [-110, -60 + wave] : [-96, 30 + Math.sin(t * 2) * 6];
    var ra = mood === 'cheer' ? [110, -60 - wave] : mood === 'point' ? [130, -20] : [96, 30 - Math.sin(t * 2) * 6];
    noodle([[-56, 0], [la[0] + 10, la[1] - 20], la], 8, '#8d93a8');
    noodle([[56, 0], [ra[0] - 10, ra[1] - 20], ra], 8, '#8d93a8');
    function claw(px, py, a) {
      c.save(); c.translate(px, py); c.rotate(a);
      c.beginPath(); c.arc(0, 0, 16, -0.6, Math.PI + 0.6, true); line(13); c.stroke(); line(6, '#c9d1e0'); c.stroke();
      c.restore();
    }
    claw(la[0], la[1], mood === 'cheer' ? Math.PI : 0); claw(ra[0], ra[1], mood === 'cheer' ? Math.PI : mood === 'point' ? -Math.PI / 2 : 0);
    // body
    rr(-60, -20, 120, 76, 26); fs(BOT, 6);
    circle(0, 18, 16); fs('#fff', 5);
    circle(0, 18, 8); c.fillStyle = (t % 1 < 0.5) ? '#7ee05a' : '#4fd1ff'; c.fill();
    c.fillStyle = BOT_D; circle(-42, -2, 5); c.fill(); circle(42, -2, 5); c.fill(); circle(-42, 40, 5); c.fill(); circle(42, 40, 5); c.fill();
    // head (screen face)
    c.save(); c.rotate(Math.sin(t * 1.7) * 0.06);
    rr(-70, -112, 140, 92, 30); fs('#e8eef5', 6);
    rr(-54, -100, 108, 66, 20); fs('#263a4f', 4);
    var blink = (t % 3.3) > 3.18;
    c.fillStyle = '#5ff2ff'; c.strokeStyle = '#5ff2ff';
    if (mood === 'cheer' || blink) {
      c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.arc(-22, -62, 12, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      c.beginPath(); c.arc(22, -62, 12, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    } else {
      rr(-30, -84, 16, 26, 7); c.fill(); rr(14, -84, 16, 26, 7); c.fill();
    }
    c.lineWidth = 5; c.beginPath(); c.arc(0, -56, 16, 0.3, Math.PI - 0.3); c.stroke();
    c.fillStyle = 'rgba(255,110,140,.6)'; ell(-38, -50, 8, 5); c.fill(); ell(38, -50, 8, 5); c.fill();
    // antenna
    noodle([[0, -112], [6, -130], [0, -146]], 4, '#8d93a8');
    circle(0, -152, 10); fs((t % 0.8) < 0.4 ? '#ff5a6e' : '#ffd23f', 4);
    // ear bolts
    rr(-82, -78, 14, 28, 5); fs('#8d93a8', 4); rr(68, -78, 14, 28, 5); fs('#8d93a8', 4);
    c.restore();
    c.restore();
  }

  // pointing glove used for hints
  function drawHand(x, y, press) {
    c.save(); c.translate(x, y); c.rotate(-0.45); c.scale(press ? 0.9 : 1, press ? 0.9 : 1);
    c.globalAlpha *= 0.92;
    rr(-12, -4, 24, 60, 12); fs('#fff', 6);
    rr(-34, 34, 76, 70, 30); fs('#fff', 6);
    c.beginPath(); c.moveTo(-10, 44); c.lineTo(-10, 66); c.moveTo(10, 46); c.lineTo(10, 66); line(4); c.stroke();
    rr(-40, 96, 88, 22, 10); fs('#4fd1ff', 5);
    c.restore();
  }

  // ---------------------------------------------------------------- cars (side view, facing right)
  var TYPES = {
    mini: { pts: [[-235, -40], [-242, -125], [-205, -152], [-125, -162], [-88, -252], [58, -252], [118, -165], [222, -150], [246, -110], [240, -40]], wheels: [-150, 150],
      win: [[[-78, -236], [-14, -236], [-14, -172], [-104, -172]], [[0, -236], [52, -236], [100, -172], [0, -172]]], door: -8 },
    pickup: { pts: [[-290, -40], [-296, -150], [-40, -152], [-30, -262], [88, -262], [140, -162], [282, -146], [298, -100], [292, -40]], wheels: [-190, 190],
      win: [[[-14, -246], [80, -246], [120, -168], [-14, -168]]], door: -24 },
    racer: { pts: [[-292, -42], [-300, -128], [-120, -140], [-62, -198], [70, -198], [132, -142], [272, -112], [300, -72], [296, -42]], wheels: [-185, 185],
      win: [[[-46, -186], [62, -186], [108, -146], [-86, -146]]], door: 120 },
    taxi: { pts: [[-282, -40], [-288, -140], [-150, -152], [-100, -246], [90, -246], [150, -152], [272, -140], [292, -96], [286, -40]], wheels: [-180, 180],
      win: [[[-84, -232], [-6, -232], [-6, -162], [-130, -162]], [[6, -232], [80, -232], [126, -162], [6, -162]]], door: 0 },
    jeep: { pts: [[-270, -42], [-276, -172], [-62, -176], [-52, -272], [34, -272], [74, -176], [272, -166], [278, -42]], wheels: [-172, 172], R: 66,
      win: [[[-36, -258], [28, -258], [58, -186], [-36, -186]]], door: -50 },
    van: { pts: [[-282, -40], [-288, -292], [148, -292], [232, -182], [288, -160], [288, -40]], wheels: [-170, 180],
      win: [[[-240, -272], [-60, -272], [-60, -200], [-240, -200]], [[156, -274], [214, -188], [156, -188]]], door: 100 },
    tow: { pts: [[-298, -40], [-302, -122], [-24, -124], [-14, -270], [108, -270], [152, -168], [290, -150], [302, -100], [296, -40]], wheels: [-205, 190],
      win: [[[2, -254], [100, -254], [134, -176], [2, -176]]], door: -10 },
    camper: { pts: [[-292, -40], [-298, -238], [-262, -302], [214, -302], [276, -252], [296, -150], [296, -40]], wheels: [-185, 185], two: -185,
      win: [[[-246, -276], [-170, -276], [-170, -206], [-246, -206]], [[-140, -276], [-64, -276], [-64, -206], [-140, -206]], [[-34, -276], [42, -276], [42, -206], [-34, -206]], [[96, -280], [208, -280], [262, -212], [96, -212]]], door: 70 }
  };
  Object.keys(TYPES).forEach(function (k) {
    var g = TYPES[k]; g.R = g.R || 58;
    g.front = Math.max.apply(null, g.pts.map(function (p) { return p[0]; }));
    g.rear = Math.min.apply(null, g.pts.map(function (p) { return p[0]; }));
    g.top = Math.min.apply(null, g.pts.map(function (p) { return p[1]; }));
  });

  var CARS = [
    { id: 'bubbles', type: 'mini', body: '#ff7eb6', dark: '#d94f8d', trim: '#fff3a8' },
    { id: 'chug', type: 'pickup', body: '#ff5a4e', dark: '#c93a31', trim: '#ffd25e' },
    { id: 'dash', type: 'racer', body: '#3d8bff', dark: '#2462c7', trim: '#ffffff' },
    { id: 'pip', type: 'taxi', body: '#ffcc33', dark: '#d9a514', trim: '#2d2442' },
    { id: 'mossy', type: 'jeep', body: '#6cc24a', dark: '#4a9a2e', trim: '#f4e2b8' },
    { id: 'scoop', type: 'van', body: '#a98bff', dark: '#7a5ee0', trim: '#ffe9f4' },
    { id: 'hook', type: 'tow', body: '#ff9a3c', dark: '#d9741a', trim: '#ffe066' },
    { id: 'lulu', type: 'camper', body: '#35c9b8', dark: '#209a8b', trim: '#fff7e6' }
  ];

  function carPath(car) { roundPoly(TYPES[car.type].pts, 26); }

  function drawWheel(x, y, R, o) {
    o = o || {};
    c.save(); c.translate(x, y);
    if (o.flat) { c.translate(0, R * 0.22); c.scale(1.16, 0.78); }
    circle(0, 0, R); fs(o.bald ? '#5d5566' : '#3a3550', 6);
    if (o.bald) { c.beginPath(); c.moveTo(-R * 0.7, -R * 0.3); c.lineTo(-R * 0.5, -R * 0.1); c.lineTo(-R * 0.6, R * 0.2); line(3, '#2d2442'); c.stroke(); }
    circle(0, 0, R * 0.56); fs('#d9dee8', 5);
    c.rotate(o.spin || 0);
    c.fillStyle = '#9aa2b5';
    for (var i = 0; i < 5; i++) { c.rotate(TAU / 5); circle(R * 0.32, 0, R * 0.08); c.fill(); }
    circle(0, 0, R * 0.16); fs('#b8bfcd', 4);
    c.restore();
  }

  function mudBlob(x, y, r, col) {
    c.fillStyle = col || '#8a5a32';
    circle(x, y, r); c.fill();
    for (var i = 0; i < 6; i++) { var a = i * 1.1 + r; circle(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.8, r * 0.45); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.18)'; circle(x + r * 0.3, y + r * 0.2, r * 0.35); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; circle(x - r * 0.35, y - r * 0.35, r * 0.2); c.fill();
  }
  function rustBlob(x, y, r) {
    mudBlob(x, y, r, '#c8632b');
    c.fillStyle = '#8a3f1c';
    for (var i = 0; i < 8; i++) { circle(x + Math.cos(i * 2.3) * r * 0.7, y + Math.sin(i * 1.7) * r * 0.6, r * 0.1); c.fill(); }
    c.fillStyle = '#ec9a4e';
    for (var j = 0; j < 6; j++) { circle(x + Math.cos(j * 3.1) * r * 0.5, y + Math.sin(j * 2.2) * r * 0.5, r * 0.08); c.fill(); }
  }
  function leaf(x, y, s, rot, col) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(0, -36, 40, 0); c.quadraticCurveTo(0, 36, -40, 0); fs(col || '#7ee05a', 5);
    c.beginPath(); c.moveTo(-48, 0); c.lineTo(30, 0); line(4); c.stroke();
    c.restore();
  }

  // o: { t, flags:{mud,rust,dent,leaves,stuff,bald,flat,smoke}, bounce, spin, shine }
  function drawCarSide(car, x, y, s, o) {
    o = o || {};
    var G = TYPES[car.type], t = o.t || 0, f = o.flags || {}, Rw = G.R;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(45,36,66,.2)'; ell(0, 2, G.front * 1.02, 16); c.fill();
    c.translate(0, -(o.bounce || 0));

    // extras behind the body
    if (car.type === 'tow') {
      noodle([[-60, -124], [-250, -214]], 16, '#8d93a8');
      c.beginPath(); c.moveTo(-250, -214); c.lineTo(-256, -150); line(4); c.stroke();
      c.beginPath(); c.arc(-246, -140, 14, Math.PI * 0.9, Math.PI * 2.2, true); line(10); c.stroke(); line(5, '#c9d1e0'); c.stroke();
    }
    if (car.type === 'racer') {
      rr(-276, -170, 16, 40, 4); fs('#3a3550', 5);
      rr(-310, -192, 92, 26, 10); fs(car.trim, 6);
    }
    if (car.type === 'jeep') { circle(G.rear - 14, -122, 56); fs('#3a3550', 6); circle(G.rear - 14, -122, 26); fs(car.body, 5); }

    carPath(car); c.fillStyle = car.body; c.fill();
    c.save(); carPath(car); c.clip();
    if (G.two) { c.fillStyle = car.trim; c.fillRect(-400, -400, 800, 400 + G.two); c.fillStyle = car.dark; c.fillRect(-400, G.two - 6, 800, 12); }
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(-400, -82, 800, 82);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-400, G.top + 10, 800, 14);
    if (car.type === 'taxi') { for (var i = -14; i < 14; i++) { c.fillStyle = (i % 2 === 0) ? INK : '#fff'; c.fillRect(i * 22, -124, 22, 16); c.fillStyle = (i % 2 === 0) ? '#fff' : INK; c.fillRect(i * 22, -108, 22, 16); } }
    if (car.type === 'racer') { c.fillStyle = car.trim; c.fillRect(-400, -112, 800, 16); }
    if (car.type === 'pickup') { c.fillStyle = car.dark; c.fillRect(-300, -152, 260, 14); }
    if (car.type === 'van') { c.fillStyle = car.trim; c.fillRect(-400, -150, 800, 30); }
    // door seam + handle
    c.beginPath(); c.moveTo(G.door, -40); c.lineTo(G.door, -300); line(4, 'rgba(45,36,66,.55)'); c.stroke();
    rr(G.door + 18, -150, 40, 12, 6); fs('#e8eef5', 3);
    // wheel arches
    G.wheels.forEach(function (wx) { c.fillStyle = car.dark; circle(wx, -Rw, Rw + 12); c.fill(); });
    if (f.mud) { mudBlob(-120, -110, 32); mudBlob(60, -70, 26); mudBlob(200, -120, 22); mudBlob(-230, -70, 24); }
    if (f.rust) { rustBlob(G.wheels[0] + 70, -120, 30); rustBlob(G.wheels[0] - 60, -80, 20); }
    if (f.dent) {
      [[G.door + 60, -95], [G.door - 70, -110]].forEach(function (d) {
        c.fillStyle = 'rgba(0,0,0,.18)'; ell(d[0], d[1], 30, 20); c.fill();
        c.beginPath(); c.arc(d[0], d[1], 26, Math.PI * 1.1, Math.PI * 1.7); line(4, 'rgba(255,255,255,.7)'); c.stroke();
      });
    }
    c.restore();
    carPath(car); line(7); c.stroke();
    if (car.type === 'pickup') { c.beginPath(); c.moveTo(-40, -150); c.lineTo(-40, -42); line(5); c.stroke(); }

    // windows
    G.win.forEach(function (w, i) {
      roundPoly(w, 12); c.fillStyle = '#bfefff'; c.fill();
      c.save(); roundPoly(w, 12); c.clip();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 14;
      c.beginPath(); c.moveTo(w[0][0] + 10, w[0][1] + 70); c.lineTo(w[0][0] + 70, w[0][1] - 10); c.stroke();
      if (f.stuff && i === 0) {
        var cx = (w[0][0] + w[1][0]) / 2, cy = (w[0][1] + w[2][1]) / 2;
        rr(cx - 26, cy - 10, 18, 40, 6); fs('#ff5a6e', 3);
        circle(cx + 14, cy + 18, 14); fs('#ffd23f', 3);
      }
      c.restore();
      roundPoly(w, 12); line(5); c.stroke();
    });
    if (car.type === 'racer') { circle(-200, -94, 30); fs('#fff', 5); text('7', -200, -92, 38, car.body); }

    // lights + bumpers
    rr(G.front - 26, -128, 24, 26, 10); fs('#fff2a8', 5);
    rr(G.rear - 4, -142, 16, 32, 6); fs('#ff5a6e', 5);
    rr(G.front - 30, -74, 50, 28, 12); fs('#c9d1e0', 5);
    rr(G.rear - 18, -74, 46, 28, 12); fs('#c9d1e0', 5);
    if (car.type === 'taxi') { rr(-40, -278, 80, 32, 10); fs('#fff6c2', 5); text('TAXI', 0, -262, 20, car.body); }
    if (car.type === 'tow') { rr(20, -292, 70, 22, 8); fs((t % 0.6) < 0.3 ? '#ffd23f' : '#ff9a3c', 5); }
    if (car.type === 'jeep') { for (var g2 = 0; g2 < 3; g2++) { rr(G.front - 22, -160 + g2 * 22, 12, 16, 4); fs(car.dark, 3); } }

    // wheels
    G.wheels.forEach(function (wx, i) {
      drawWheel(wx, -Rw, Rw, { spin: o.spin || 0, flat: f.flat && i === 1, bald: f.bald && i === 0 });
    });

    if (f.leaves) {
      leaf(G.front + 10, -95, 0.7, -0.4, '#7ee05a'); leaf(G.front + 6, -62, 0.6, 0.5, '#ff9a3c');
      leaf(G.front - 2, -130, 0.5, -1, '#ffd23f');
    }
    if (f.smoke) {
      for (var k = 0; k < 3; k++) {
        var ph = (t * 0.6 + k / 3) % 1;
        c.globalAlpha = 1 - ph;
        circle(G.front * 0.55 + Math.sin(ph * 6 + k) * 16, G.top + 40 - ph * 140 - 30, 18 + ph * 26);
        c.fillStyle = '#c9cbd6'; c.fill(); line(4, 'rgba(45,36,66,.4)'); c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }
  function carAnchor(car, id) {
    var G = TYPES[car.type], wf = G.wheels[1], wr = G.wheels[0];
    switch (id) {
      case 'wash': return [-60, -110];
      case 'rust': return [wr + 60, -110];
      case 'dents': return [G.door + 40, -100];
      case 'radiator': return [G.front - 10, -100];
      case 'interior': return [(G.win[0][0][0] + G.win[0][1][0]) / 2, (G.win[0][0][1] + G.win[0][2][1]) / 2];
      case 'wheel': return [wr, -G.R];
      case 'pump': return [wf, -G.R];
      default: return [G.front * 0.55, G.top + 30];
    }
  }
  var TASK_FLAG = { wash: 'mud', rust: 'rust', dents: 'dent', radiator: 'leaves', interior: 'stuff', wheel: 'bald', pump: 'flat', parts: 'smoke', scrub: 'smoke', wires: 'smoke', oil: 'smoke' };

  // ---------------------------------------------------------------- tools + icons
  function drawSponge(x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    rr(-60, -38, 120, 76, 24); fs('#ffd23f', 6);
    rr(-60, 4, 120, 34, 16); fs('#7ee05a', 5);
    c.fillStyle = '#e0a800'; [[-30, -18], [0, -24], [26, -14], [-12, -8]].forEach(function (p) { circle(p[0], p[1], 6); c.fill(); });
    c.restore();
  }
  function drawSander(x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    rr(-62, 0, 124, 30, 8); fs('#d9a066', 5);
    rr(-54, -40, 108, 44, 18); fs('#4fd1ff', 6);
    rr(-30, -62, 60, 26, 12); fs('#3a3550', 5);
    c.restore();
  }
  function drawSpray(x, y, s, col, on) {
    c.save(); c.translate(x, y); c.scale(s, s);
    rr(-30, -20, 60, 110, 18); fs(col, 6);
    rr(-30, 20, 60, 34, 4); fs('#fff', 4);
    rr(-16, -46, 32, 30, 8); fs('#c9d1e0', 5);
    rr(-6, -60, 20, 16, 4); fs('#3a3550', 4);
    if (on) { c.fillStyle = col; c.globalAlpha = 0.5; circle(-30, -60, 18); c.fill(); circle(-52, -66, 12); c.fill(); }
    c.restore();
  }
  function drawMallet(x, y, s, swing) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(swing);
    rr(-8, -10, 18, 150, 8); fs('#d9a066', 5);
    rr(-60, -48, 120, 60, 22); fs('#ff5a6e', 6);
    rr(-60, -48, 26, 60, 10); fs('#d93a50', 5); rr(34, -48, 26, 60, 10); fs('#d93a50', 5);
    c.restore();
  }
  function drawNozzle(x, y, s, on, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.lineTo(34, 120); c.lineTo(-34, 120); c.closePath(); fs('#4fd1ff', 6);
    rr(-40, 110, 80, 40, 14); fs('#3f7fe0', 6);
    ell(0, 0, 26, 9); fs('#263a4f', 4);
    if (on) { for (var i = 0; i < 3; i++) { var k = ((t || 0) * 3 + i / 3) % 1; c.globalAlpha = k; circle(0, -60 * (1 - k), 36 * (1 - k) + 6); line(4, '#fff'); c.stroke(); } c.globalAlpha = 1; }
    c.restore();
  }
  function drawOilCan(x, y, s, tilt) {
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
    c.beginPath(); c.moveTo(-20, -70); c.lineTo(-140, -120); c.lineTo(-136, -132); c.lineTo(-16, -90); c.closePath(); fs('#c9d1e0', 5);
    rr(-70, -90, 140, 160, 30); fs('#ff5a6e', 7);
    rr(-48, -30, 96, 54, 14); fs('#ffd23f', 5);
    c.fillStyle = '#e0a800'; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(-18, 4, 0, 14); c.quadraticCurveTo(18, 4, 0, -20); c.fill();
    c.beginPath(); c.arc(0, -90, 44, Math.PI * 1.1, Math.PI * 1.9); line(14); c.stroke(); line(6, '#c9d1e0'); c.stroke();
    c.restore();
  }
  function drawGear(x, y, r, col, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.beginPath();
    for (var i = 0; i < 16; i++) { var a = i * TAU / 16, rr2 = (i % 2) ? r : r * 0.78; c.lineTo(Math.cos(a - 0.12) * rr2, Math.sin(a - 0.12) * rr2); c.lineTo(Math.cos(a + 0.12) * rr2, Math.sin(a + 0.12) * rr2); }
    c.closePath(); fs(col, 6);
    circle(0, 0, r * 0.32); fs('#fff', 5);
    c.restore();
  }
  function drawBattery(x, y, s, broken) {
    c.save(); c.translate(x, y); c.scale(s, s);
    rr(-80, -55, 160, 110, 14); fs(broken ? '#7c8574' : '#7ee05a', 6);
    rr(-80, -55, 160, 30, 12); fs(broken ? '#5d5566' : '#3a3550', 5);
    rr(-58, -76, 26, 22, 4); fs('#ff5a6e', 4); rr(32, -76, 26, 22, 4); fs('#c9d1e0', 4);
    c.fillStyle = '#fff'; c.fillRect(-14, 6, 28, 8); c.fillRect(-4, -4, 8, 28);
    if (broken) { c.beginPath(); c.moveTo(-40, -25); c.lineTo(-20, 0); c.lineTo(-34, 20); c.lineTo(-10, 50); line(5); c.stroke(); }
    c.restore();
  }
  function drawFilter(x, y, s, dirty) {
    c.save(); c.translate(x, y); c.scale(s, s);
    circle(0, 0, 80); fs(dirty ? '#8a7a66' : '#4fd1ff', 6);
    circle(0, 0, 56); fs(dirty ? '#5d4a36' : '#fff', 5);
    c.strokeStyle = dirty ? '#3a2a1c' : '#c9d1e0'; c.lineWidth = 4;
    for (var i = 0; i < 12; i++) { var a = i * TAU / 12; c.beginPath(); c.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); c.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); c.stroke(); }
    circle(0, 0, 20); fs('#3a3550', 4);
    c.restore();
  }
  function drawPlug(x, y, s, bent) {
    c.save(); c.translate(x, y); c.scale(s, s); if (bent) c.rotate(0.25);
    rr(-18, -90, 36, 50, 14); fs('#fff', 5);
    rr(-30, -44, 60, 34, 6); fs('#c9d1e0', 5);
    rr(-14, -12, 28, 70, 6); fs(bent ? '#5d5566' : '#d9dee8', 5);
    c.beginPath(); c.moveTo(0, 58); c.lineTo(bent ? 22 : 0, 82); line(7); c.stroke();
    c.restore();
  }
  function drawPump(x, y, s, press) {
    c.save(); c.translate(x, y); c.scale(s, s);
    var hy = -260 + press * 110;
    rr(-90, -20, 180, 30, 12); fs('#3f7fe0', 6);
    rr(-8, hy, 16, -hy - 140, 6); fs('#c9d1e0', 5);
    rr(-90, hy - 24, 180, 34, 16); fs('#ffd23f', 6);
    rr(-40, -170, 80, 160, 24); fs('#ff5a6e', 7);
    circle(0, -100, 30); fs('#fff', 5);
    c.restore();
  }

  function drawIcon(id, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    switch (id) {
      case 'wash': drawSponge(0, 6, 0.6, -0.2); burstIcon(); break;
      case 'rust': rustBlob(18, 18, 22); drawSander(-6, -8, 0.5, -0.3); break;
      case 'dents': drawMallet(6, -6, 0.45, 0.6); break;
      case 'radiator': leaf(20, 24, 0.5, -0.5, '#7ee05a'); drawNozzle(-12, -24, 0.4, false); break;
      case 'interior': rr(-30, -46, 50, 80, 16); fs('#ff7eb6', 5); rr(-40, 20, 80, 28, 12); fs('#ff7eb6', 5); circle(26, 30, 8); fs('#ffd23f', 3); break;
      case 'wheel': drawWheel(0, 0, 40, {}); c.beginPath(); c.moveTo(-36, -36); c.lineTo(36, 36); c.moveTo(36, -36); c.lineTo(-36, 36); line(12); c.stroke(); line(6, '#c9d1e0'); c.stroke(); break;
      case 'pump': drawPump(0, 40, 0.3, 0.2); break;
      case 'parts': drawBattery(0, 6, 0.38); break;
      case 'scrub': drawGear(0, 0, 34, '#c9d1e0', 0); c.fillStyle = 'rgba(255,255,255,.9)'; circle(30, -28, 10); c.fill(); circle(-32, 26, 8); c.fill(); break;
      case 'wires': noodle([[-40, 30], [-10, 40], [0, 0]], 8, '#ff5a6e'); rr(-14, -40, 28, 44, 8); fs('#ffd23f', 5); c.beginPath(); c.moveTo(-6, -40); c.lineTo(-6, -54); c.moveTo(6, -40); c.lineTo(6, -54); line(6); c.stroke(); break;
      case 'oil': drawOilCan(0, 10, 0.36, 0); break;
    }
    c.restore();
    function burstIcon() { c.fillStyle = 'rgba(255,255,255,.95)'; circle(30, -30, 12); c.fill(); line(3, '#4fd1ff'); c.stroke(); circle(-30, -34, 8); c.fill(); c.stroke(); }
  }

  // ---------------------------------------------------------------- rub layers (mud, rust, primer)
  function Rub(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h; this.k = 0.5;
    this.cv = document.createElement('canvas');
    this.cv.width = Math.ceil(w * this.k); this.cv.height = Math.ceil(h * this.k);
    this.g = this.cv.getContext('2d');
    this.pts = []; this.left = 0; this.total = 0; this.alpha = 1; this.fading = false;
  }
  Rub.prototype.paint = function (fn) {
    var g = this.g; g.save(); g.setTransform(this.k, 0, 0, this.k, -this.x * this.k, -this.y * this.k);
    withCtx(g, fn); g.restore();
  };
  Rub.prototype.sample = function (step) {
    var d = this.g.getImageData(0, 0, this.cv.width, this.cv.height).data, cw = this.cv.width;
    for (var gy = this.y + step / 2; gy < this.y + this.h; gy += step)
      for (var gx = this.x + step / 2; gx < this.x + this.w; gx += step) {
        var px = Math.floor((gx - this.x) * this.k), py = Math.floor((gy - this.y) * this.k);
        if (d[(py * cw + px) * 4 + 3] > 80) this.pts.push({ x: gx, y: gy, on: true });
      }
    this.total = this.left = this.pts.length;
  };
  Rub.prototype.erase = function (x0, y0, x1, y1, r) {
    var g = this.g;
    g.save(); g.setTransform(this.k, 0, 0, this.k, -this.x * this.k, -this.y * this.k);
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round'; g.lineWidth = r * 2;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.01, y1); g.stroke();
    g.restore();
    var hit = 0;
    for (var i = 0; i < this.pts.length; i++) {
      var p = this.pts[i];
      if (p.on && segDist(p.x, p.y, x0, y0, x1, y1) < r * 0.9) { p.on = false; this.left--; hit++; }
    }
    return hit;
  };
  Rub.prototype.progress = function () { return this.total ? 1 - this.left / this.total : 1; };
  Rub.prototype.nearest = function (x, y) {
    var best = null, bd = 1e9;
    this.pts.forEach(function (p) { if (p.on) { var d = dist(p.x, p.y, x, y); if (d < bd) { bd = d; best = p; } } });
    return best;
  };
  Rub.prototype.update = function (dt) { if (this.fading) this.alpha = Math.max(0, this.alpha - dt * 2.5); };
  Rub.prototype.draw = function () {
    if (this.alpha <= 0) return;
    c.save(); c.globalAlpha *= this.alpha; c.drawImage(this.cv, this.x, this.y, this.w, this.h); c.restore();
  };

  // Generic drag state shared by all minigames
  function pointerTool(rx, ry) { return { x: rx, y: ry, rx: rx, ry: ry, on: false, px: rx, py: ry }; }
  function restTool(tl, dt) { if (!tl.on) { tl.x = lerp(tl.x, tl.rx, 1 - Math.pow(0.001, dt)); tl.y = lerp(tl.y, tl.ry, 1 - Math.pow(0.001, dt)); } }

  function bodyPanel(car, withWindow) {
    rr(-480, -320, 960, 620, 70); c.fillStyle = car.body; c.fill();
    c.save(); rr(-480, -320, 960, 620, 70); c.clip();
    if (withWindow) {
      c.fillStyle = '#bfefff'; c.fillRect(-500, -340, 1000, 170);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 26; c.beginPath(); c.moveTo(-300, -150); c.lineTo(-200, -340); c.stroke();
      c.fillStyle = car.dark; c.fillRect(-500, -176, 1000, 18);
      rr(220, -110, 120, 30, 15); fs('#e8eef5', 5);
    }
    c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(-480, 120); c.lineTo(480, -40); c.lineTo(480, 20); c.lineTo(-480, 180); c.fill();
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(-500, 220, 1000, 100);
    c.restore();
    rr(-480, -320, 960, 620, 70); line(8); c.stroke();
  }

  var MINIS = {};

  // 1. Wash the mud off with a sponge
  MINIS.wash = function (car) {
    var m = { bg: '#8fd8ff' }, CS = 1.45, CY = 250;
    var mud = new Rub(-520, -360, 1040, 640);
    mud.paint(function () {
      c.save(); c.translate(0, CY); c.scale(CS, CS); carPath(car); c.restore(); c.clip();
      for (var i = 0; i < 10; i++) mudBlob(-330 + (i % 5) * 160 + rand(-30, 30), (i < 5 ? -40 : 140) + rand(-40, 40), rand(55, 85));
    });
    mud.sample(24);
    var tl = pointerTool(430, -260);
    m.down = function (x, y) { tl.on = true; tl.x = x; tl.y = y; tl.px = x; tl.py = y; };
    m.move = function (x, y) {
      if (!tl.on) return;
      if (mud.erase(tl.x, tl.y, x, y, 75)) { burst(x, y, 2, 'bubble'); SFX.scrub(); }
      else if (Math.random() < 0.2) burst(x, y, 1, 'bubble');
      tl.x = x; tl.y = y;
    };
    m.up = function () { tl.on = false; };
    m.update = function (dt) {
      restTool(tl, dt); mud.update(dt);
      if (!m.done && mud.progress() > 0.93) { mud.fading = true; m.done = true; for (var i = 0; i < 12; i++) burst(rand(-350, 350), rand(-50, 200), 1, 'star', '#fff'); }
    };
    m.draw = function (t) {
      c.fillStyle = 'rgba(255,255,255,.35)'; rr(-560, CY - 10, 1120, 60, 30); c.fill();
      drawCarSide(car, 0, CY, CS, { t: t });
      mud.draw();
      ell(450, -230, 90, 50); fs('#3f7fe0', 6); ell(450, -250, 70, 26); fs('#bfefff', 4);
      drawSponge(tl.x, tl.y, tl.on ? 1.1 : 1, tl.on ? Math.sin(t * 20) * 0.15 : -0.2);
    };
    m.hint = function () { var p = mud.nearest(0, 0); return p ? { kind: 'rub', x: p.x, y: p.y } : null; };
    return m;
  };

  // 2. Sand off rust, then spray fresh paint
  MINIS.rust = function (car) {
    var m = { bg: '#ffd9a8' }, phase = 0;
    var blobs = [[-250, -150, 90], [130, -110, 110], [-60, 120, 100], [300, 140, 80]];
    var primer = new Rub(-480, -320, 960, 620), rust = new Rub(-480, -320, 960, 620);
    primer.paint(function () { blobs.forEach(function (b) { mudBlob(b[0], b[1], b[2] * 1.05, '#b9bfcc'); }); });
    rust.paint(function () { blobs.forEach(function (b) { rustBlob(b[0], b[1], b[2]); }); });
    primer.sample(24); rust.sample(24);
    var tl = pointerTool(-560 + 120, 360);
    tl.rx = -430; tl.ry = 360;
    m.down = function (x, y) { tl.on = true; tl.x = x; tl.y = y; };
    m.move = function (x, y) {
      if (!tl.on) return;
      var layer = phase === 0 ? rust : primer;
      if (layer.erase(tl.x, tl.y, x, y, 70)) {
        if (phase === 0) { burst(x, y + 30, 2, 'dust', '#c8632b', 200); SFX.sand(); }
        else { burst(x - 40, y - 60, 2, 'dust', car.body, 160); SFX.spray(); }
      }
      tl.x = x; tl.y = y;
    };
    m.up = function () { tl.on = false; };
    m.update = function (dt) {
      restTool(tl, dt); rust.update(dt); primer.update(dt);
      if (phase === 0 && rust.progress() > 0.93) { rust.fading = true; phase = 1; SFX.ding(); }
      else if (phase === 1 && !m.done && primer.progress() > 0.93) { primer.fading = true; m.done = true; }
    };
    m.draw = function (t) {
      bodyPanel(car, false);
      c.save(); rr(-480, -320, 960, 620, 70); c.clip(); primer.draw(); rust.draw(); c.restore();
      if (phase === 0) drawSander(tl.x, tl.y, 1.1, tl.on ? Math.sin(t * 30) * 0.12 : 0);
      else drawSpray(tl.x + 40, tl.y + 60, 1.1, car.body, tl.on);
    };
    m.hint = function () { var p = (phase === 0 ? rust : primer).nearest(0, 0); return p ? { kind: 'rub', x: p.x, y: p.y } : null; };
    return m;
  };

  // 3. Bonk the dents out with a rubber mallet
  MINIS.dents = function (car) {
    var m = { bg: '#c8f2c0' };
    var dents = [{ x: -260, y: -30 }, { x: 60, y: 10 }, { x: 330, y: 70 }, { x: -110, y: 190 }].map(function (d) { d.d = 3; d.pop = 0; return d; });
    var mal = { x: 380, y: 240, sw: 0, t: 1 };
    m.down = function (x, y) {
      mal.x = x; mal.y = y; mal.t = 0;
      var best = null, bd = 140;
      dents.forEach(function (d) { var dd = dist(x, y, d.x, d.y); if (d.d > 0 && dd < bd) { bd = dd; best = d; } });
      if (best) {
        best.d--; best.pop = 1;
        burst(best.x, best.y, 5, 'star', '#ffd23f', 350);
        if (best.d === 0) { SFX.boing(); burst(best.x, best.y, 8, 'star', '#fff', 450); } else SFX.bonk();
      } else SFX.tap();
    };
    m.move = function () {}; m.up = function () {};
    m.update = function (dt) {
      mal.t = Math.min(1, mal.t + dt * 4);
      dents.forEach(function (d) { d.pop = Math.max(0, d.pop - dt * 4); });
      if (!m.done && mal.t >= 1 && dents.every(function (d) { return d.d === 0; })) m.done = true;
    };
    m.draw = function (t) {
      c.save(); var sh = dents.reduce(function (a, d) { return a + d.pop; }, 0); c.translate(Math.sin(t * 80) * sh * 5, 0);
      bodyPanel(car, true);
      dents.forEach(function (d) {
        if (d.d <= 0) return;
        var k = d.d / 3, sc = 1 + d.pop * 0.15;
        c.save(); c.translate(d.x, d.y); c.scale(sc, sc);
        c.fillStyle = 'rgba(45,36,66,.22)'; ell(0, 0, 40 + 60 * k, 26 + 34 * k); c.fill();
        c.fillStyle = 'rgba(45,36,66,.18)'; ell(8, 6, 24 + 34 * k, 14 + 20 * k); c.fill();
        c.beginPath(); c.ellipse(0, 0, 36 + 56 * k, 22 + 30 * k, 0, Math.PI * 1.05, Math.PI * 1.75); line(6, 'rgba(255,255,255,.75)'); c.stroke();
        c.beginPath(); c.moveTo(-30 * k, 10); c.lineTo(-8, -4); c.lineTo(20 * k, 12); line(4, 'rgba(45,36,66,.35)'); c.stroke();
        c.restore();
      });
      c.restore();
      var sw = mal.t < 1 ? Math.sin(mal.t * Math.PI) * -1.0 : 0;
      drawMallet(mal.x + 60, mal.y + 90, 1.1, -0.5 + sw);
    };
    m.hint = function () { var d = dents.filter(function (d) { return d.d > 0; })[0]; return d ? { kind: 'tap', x: d.x, y: d.y } : null; };
    return m;
  };

  // 4 & 11. Vacuum stuff out of the radiator / the seats
  function vacuumGame(car, inside) {
    var m = { bg: inside ? '#ffe0f0' : '#d6d0ff' };
    var kinds = inside ? ['crumbs', 'fry', 'crayon', 'popcorn', 'coin', 'crumbs'] : ['leafG', 'leafO', 'sock', 'feather', 'wrapper', 'ball'];
    var spots = shuffle([[-330, -170], [-90, -200], [180, -160], [-260, 60], [20, 30], [290, 60], [-120, 200], [160, 210]]).slice(0, 6);
    var items = kinds.map(function (k, i) { return { k: k, x: spots[i][0], y: spots[i][1], r: rand(-0.6, 0.6), h: 0, s: 0, gone: false, bx: spots[i][0], by: spots[i][1] }; });
    var tl = pointerTool(400, 170);
    m.down = function (x, y) { tl.on = true; tl.x = x; tl.y = y; };
    m.move = function (x, y) { if (tl.on) { tl.x = x; tl.y = y; } };
    m.up = function () { tl.on = false; };
    m.update = function (dt) {
      restTool(tl, dt);
      if (tl.on) SFX.vac();
      items.forEach(function (it) {
        if (it.gone) return;
        if (it.s > 0) {
          it.s += dt * 2.8;
          it.x = lerp(it.bx, tl.x, easeInOut(it.s)); it.y = lerp(it.by, tl.y, easeInOut(it.s));
          if (it.s >= 1) { it.gone = true; burst(tl.x, tl.y, 6, 'star', '#fff', 300); SFX.pop(); }
          return;
        }
        if (tl.on && dist(tl.x, tl.y, it.x, it.y) < 140) { it.h += dt; if (Math.random() < 0.3) burst(it.x, it.y, 1, 'dust', inside ? '#e8c88a' : '#9c8a6a', 120); }
        else it.h = Math.max(0, it.h - dt);
        if (it.h > 0.35) { it.s = 0.001; it.bx = it.x; it.by = it.y; SFX.fwoop(); }
      });
      if (!m.done && items.every(function (it) { return it.gone; })) m.done = true;
    };
    function drawItem(it, t) {
      var sc = it.s > 0 ? 1 - easeInOut(it.s) * 0.9 : 1, wig = it.h > 0 ? Math.sin(t * 50) * 0.2 : 0;
      c.save(); c.translate(it.x, it.y); c.rotate(it.r + wig); c.scale(sc, sc);
      switch (it.k) {
        case 'leafG': leaf(0, 0, 1.4, 0, '#7ee05a'); break;
        case 'leafO': leaf(0, 0, 1.4, 0, '#ff9a3c'); break;
        case 'sock': c.beginPath(); c.moveTo(-20, -60); c.lineTo(20, -60); c.lineTo(20, 20); c.quadraticCurveTo(20, 50, 50, 50); c.lineTo(50, 60); c.quadraticCurveTo(-20, 80, -20, 20); c.closePath(); fs('#fff', 6);
          c.fillStyle = '#ff5a6e'; c.fillRect(-18, -52, 36, 10); c.fillRect(-18, -32, 36, 10); break;
        case 'feather': c.beginPath(); c.moveTo(0, -70); c.quadraticCurveTo(40, -10, 0, 70); c.quadraticCurveTo(-40, -10, 0, -70); fs('#b78bff', 5); c.beginPath(); c.moveTo(0, -60); c.lineTo(0, 80); line(4); c.stroke(); break;
        case 'wrapper': c.beginPath(); c.moveTo(-60, -20); c.lineTo(-40, 0); c.lineTo(-60, 20); c.lineTo(60, 20); c.lineTo(40, 0); c.lineTo(60, -20); c.closePath(); fs('#ffd23f', 5); rr(-36, -22, 72, 44, 12); fs('#4fd1ff', 5); break;
        case 'ball': circle(0, 0, 40); fs('#ff5a6e', 6); c.beginPath(); c.arc(0, 0, 40, -0.4, 0.4); c.arc(0, 0, 40, Math.PI - 0.4, Math.PI + 0.4); c.closePath(); c.fillStyle = '#fff'; c.fill(); circle(0, 0, 40); line(6); c.stroke(); break;
        case 'crumbs': c.fillStyle = '#d9a066'; [[-30, -10, 14], [10, -20, 10], [24, 14, 16], [-10, 18, 12], [-40, 24, 8], [36, -10, 7]].forEach(function (p) { circle(p[0], p[1], p[2]); fs('#e8b878', 4); }); break;
        case 'fry': rr(-14, -60, 28, 120, 8); fs('#ffd23f', 5); break;
        case 'crayon': rr(-60, -16, 110, 32, 8); fs('#3f7fe0', 5); c.beginPath(); c.moveTo(50, -14); c.lineTo(76, 0); c.lineTo(50, 14); c.closePath(); fs('#3f7fe0', 5); c.fillStyle = '#fff'; c.fillRect(-30, -10, 40, 20); break;
        case 'popcorn': [[-14, -10], [14, -12], [0, 12], [-16, 14], [16, 14]].forEach(function (p) { circle(p[0], p[1], 20); fs('#fff6dc', 4); }); break;
        case 'coin': circle(0, 0, 34); fs('#ffd23f', 6); circle(0, 0, 20); line(4, '#e0a800'); c.stroke(); break;
      }
      c.restore();
    }
    m.draw = function (t) {
      if (inside) {
        rr(-500, -330, 1000, 640, 80); fs('#ff7eb6', 8);
        rr(-420, -260, 840, 300, 50); fs('#ff9ccb', 6);
        rr(-420, 60, 840, 200, 50); fs('#ff9ccb', 6);
        c.strokeStyle = 'rgba(45,36,66,.25)'; c.lineWidth = 5; [-140, 140].forEach(function (x) { c.beginPath(); c.moveTo(x, -250); c.lineTo(x, 30); c.moveTo(x, 70); c.lineTo(x, 250); c.stroke(); });
      } else {
        rr(-500, -330, 1000, 640, 60); fs(car.body, 8);
        rr(-440, -270, 880, 520, 30); fs('#4a4560', 6);
        c.strokeStyle = '#6b6684'; c.lineWidth = 8;
        for (var y = -240; y < 240; y += 34) { c.beginPath(); c.moveTo(-430, y); c.lineTo(430, y); c.stroke(); }
        c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 4;
        for (var x = -400; x < 440; x += 60) { c.beginPath(); c.moveTo(x, -262); c.lineTo(x, 242); c.stroke(); }
      }
      items.forEach(function (it) { if (!it.gone) drawItem(it, t); });
      // hose
      c.beginPath(); c.moveTo(R - VW / 2 + 40, 560); c.quadraticCurveTo(tl.x + 120, 500, tl.x, tl.y + 140); line(44); c.stroke(); line(30, '#3f7fe0'); c.stroke();
      drawNozzle(tl.x, tl.y, 1, tl.on, t);
    };
    m.hint = function () { var it = items.filter(function (i) { return !i.gone && i.s === 0; })[0]; return it ? { kind: 'drag', x1: tl.x, y1: tl.y, x2: it.x, y2: it.y } : null; };
    return m;
  }
  MINIS.radiator = function (car) { return vacuumGame(car, false); };
  MINIS.interior = function (car) { return vacuumGame(car, true); };

  // 5. Take off the old tire and put on a new one
  MINIS.wheel = function (car) {
    var m = { bg: '#ffe9a8' }, phase = 0, CX = 0, CY = 30;
    var nuts = [0, 1, 2, 3].map(function (i) { var a = Math.PI / 4 + i * Math.PI / 2; return { a: a, x: CX + Math.cos(a) * 78, y: CY + Math.sin(a) * 78, st: 0, t: 0 }; });
    var tray = { x: -400, y: 330 };
    var oldT = { x: CX, y: CY, drag: false, gone: 0 }, newT = { x: 400, y: 120, s: 0.5, drag: false, set: false };
    var grab = null, gx = 0, gy = 0;
    m.down = function (x, y) {
      if (phase === 0) {
        nuts.forEach(function (n) { if (n.st === 0 && dist(x, y, n.x, n.y) < 70) { n.st = 1; n.t = 0; SFX.twist(); } });
      } else if (phase === 1 && !oldT.gone && dist(x, y, oldT.x, oldT.y) < 260) { grab = oldT; gx = x - oldT.x; gy = y - oldT.y; }
      else if (phase === 2 && dist(x, y, newT.x, newT.y) < 230 * newT.s + 40) { grab = newT; gx = x - newT.x; gy = y - newT.y; }
      else if (phase === 3) {
        var best = null, bd = 120;
        nuts.forEach(function (n) { var d = dist(x, y, n.x, n.y); if (n.st === 3 && d < bd) { bd = d; best = n; } });
        if (!best) best = nuts.filter(function (n) { return n.st === 3; })[0];
        if (best) { best.st = 4; best.t = 0; SFX.twist(); }
      }
    };
    m.move = function (x, y) { if (grab) { grab.x = x - gx; grab.y = y - gy; } };
    m.up = function () {
      if (grab === oldT) {
        if (dist(oldT.x, oldT.y, CX, CY) > 200) { oldT.gone = 0.001; SFX.boing(); } else { SFX.boop(); }
      } else if (grab === newT) {
        if (dist(newT.x, newT.y, CX, CY) < 220) { newT.set = true; newT.x = CX; newT.y = CY; SFX.clunk(); phase = 3; nuts.forEach(function (n) { n.st = 3; }); }
        else SFX.boop();
      }
      grab = null;
    };
    m.update = function (dt) {
      nuts.forEach(function (n) {
        if (n.st === 1) { n.t += dt * 1.6; if (n.t >= 1) { n.st = 2; SFX.pop(); } }
        if (n.st === 4) { n.t += dt * 2; if (n.t >= 1) { n.st = 5; SFX.clunk(); burst(n.x, n.y, 5, 'star', '#ffd23f', 250); } }
      });
      if (phase === 0 && nuts.every(function (n) { return n.st === 2; })) phase = 1;
      if (oldT.gone) { oldT.gone += dt; oldT.x += 1400 * dt; oldT.y += Math.sin(oldT.gone * 12) * 4; if (oldT.gone > 0.8 && phase === 1) phase = 2; }
      if (grab !== oldT && phase === 1 && !oldT.gone) { oldT.x = lerp(oldT.x, CX, 1 - Math.pow(0.0001, dt)); oldT.y = lerp(oldT.y, CY, 1 - Math.pow(0.0001, dt)); }
      if (phase >= 2) newT.s = lerp(newT.s, grab === newT || newT.set ? 1 : 0.5, 1 - Math.pow(0.001, dt));
      if (phase === 2 && grab !== newT && !newT.set) { newT.x = lerp(newT.x, 400, 1 - Math.pow(0.01, dt)); newT.y = lerp(newT.y, 120, 1 - Math.pow(0.01, dt)); }
      if (!m.done && phase === 3 && nuts.every(function (n) { return n.st === 5; })) { m.done = true; }
    };
    function tire(x, y, s, old, spin) {
      c.save(); c.translate(x, y); c.scale(s, s); c.rotate(spin || 0);
      circle(0, 0, 230); fs(old ? '#5d5566' : '#3a3550', 8);
      c.strokeStyle = old ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.2)'; c.lineWidth = 8;
      if (!old) for (var i = 0; i < 18; i++) { c.save(); c.rotate(i * TAU / 18); c.beginPath(); c.moveTo(184, -10); c.lineTo(222, 10); c.stroke(); c.restore(); }
      else { c.beginPath(); c.moveTo(-180, -60); c.lineTo(-150, -30); c.lineTo(-170, 10); line(5, '#2d2442'); c.stroke(); c.beginPath(); c.moveTo(120, 140); c.lineTo(150, 110); line(5, '#2d2442'); c.stroke(); }
      circle(0, 0, 130); fs('#d9dee8', 7);
      circle(0, 0, 112); fs(old ? '#b0b4be' : '#eef2f8', 4);
      c.restore();
    }
    function nut(x, y, s, a) { c.save(); c.translate(x, y); c.scale(s, s); c.rotate(a); c.beginPath(); for (var i = 0; i < 6; i++) c.lineTo(Math.cos(i * TAU / 6) * 26, Math.sin(i * TAU / 6) * 26); c.closePath(); fs('#ffd23f', 5); circle(0, 0, 9); fs('#e0a800', 3); c.restore(); }
    m.draw = function (t) {
      // axle hub behind
      circle(CX, CY, 100); fs('#8d93a8', 7);
      nuts.forEach(function (n) { circle(n.x, n.y, 12); fs('#c9d1e0', 4); });
      circle(CX, CY, 36); fs('#c9d1e0', 5);
      if (!oldT.gone || oldT.gone < 0.8) tire(oldT.x, oldT.y, 1, true, oldT.gone ? oldT.gone * 8 : 0);
      if (phase >= 2) tire(newT.x, newT.y, newT.s, false, 0);
      if (phase >= 2 && newT.set) { circle(CX, CY, 36); fs('#c9d1e0', 5); }
      // tray
      rr(tray.x - 110, tray.y - 40, 220, 80, 30); fs('#3f7fe0', 6);
      nuts.forEach(function (n, i) {
        var tx = tray.x - 66 + i * 44, ty = tray.y - 10;
        if (n.st === 0) nut(n.x, n.y, 1, 0);
        else if (n.st === 1) nut(n.x, n.y - n.t * 20, 1 + n.t * 0.5, n.t * 12);
        else if (n.st === 2) nut(tx, ty, 0.9, 0);
        else if (n.st === 3) { nut(tx, ty, 0.9, 0); c.globalAlpha = 0.35 + Math.sin(t * 6) * 0.15; circle(n.x, n.y, 28); line(5, '#fff'); c.stroke(); c.globalAlpha = 1; }
        else if (n.st === 4) { var k = easeInOut(n.t); nut(lerp(tx, n.x, k), lerp(ty, n.y, k), 1.3 - k * 0.3, k * 12); }
        else nut(n.x, n.y, 1, 0);
      });
      // lug wrench in the corner
      c.save(); c.translate(420, -280); c.rotate(0.6);
      c.beginPath(); c.moveTo(-90, 0); c.lineTo(90, 0); c.moveTo(0, -90); c.lineTo(0, 90); line(26); c.stroke(); line(14, '#c9d1e0'); c.stroke();
      c.restore();
    };
    m.hint = function () {
      if (phase === 0) { var n = nuts.filter(function (n) { return n.st === 0; })[0]; return n ? { kind: 'tap', x: n.x, y: n.y } : null; }
      if (phase === 1) return { kind: 'drag', x1: CX + 150, y1: CY, x2: CX + 520, y2: CY };
      if (phase === 2) return { kind: 'drag', x1: newT.x, y1: newT.y, x2: CX, y2: CY };
      var n3 = nuts.filter(function (n) { return n.st === 3; })[0]; return n3 ? { kind: 'tap', x: n3.x, y: n3.y } : null;
    };
    return m;
  };

  // 6. Pump up the flat tire
  MINIS.pump = function (car) {
    var m = { bg: '#c8f0ff' }, air = 0, press = 0, pt = 1, happy = 0;
    m.down = function () {
      if (air >= 1) return;
      pt = 0; SFX.pump(); air = Math.min(1, air + 0.13);
      burst(-120, 40, 4, 'dust', '#fff', 200);
      if (air >= 1) { SFX.ding(); happy = 1; }
    };
    m.move = function () {}; m.up = function () {};
    m.update = function (dt) {
      pt = Math.min(1, pt + dt * 3.5); press = Math.sin(pt * Math.PI);
      happy = Math.max(0, happy - dt * 0.6);
      if (!m.done && air >= 1 && pt >= 1) m.done = true;
    };
    m.draw = function (t) {
      c.fillStyle = 'rgba(45,36,66,.15)'; ell(0, 300, 560, 30); c.fill();
      var k = 0.55 + air * 0.45, bob = happy * Math.abs(Math.sin(t * 14)) * 30;
      c.save(); c.translate(-170, 300 - bob);
      c.scale(1 + (1 - k) * 0.35, k);
      circle(0, -210, 210); fs('#3a3550', 8);
      c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 8; for (var i = 0; i < 16; i++) { c.save(); c.translate(0, -210); c.rotate(i * TAU / 16); c.beginPath(); c.moveTo(170, -8); c.lineTo(202, 8); c.stroke(); c.restore(); }
      circle(0, -210, 120); fs('#d9dee8', 7);
      circle(0, -210, 34); fs('#b8bfcd', 5);
      c.restore();
      // hose
      c.beginPath(); c.moveTo(310, 280); c.bezierCurveTo(220, 380, 60, 340, -50, 300 - 340 * k + 120); line(22); c.stroke(); line(12, '#3a3550'); c.stroke();
      drawPump(330, 300, 1.4, press);
      // gauge
      c.save(); c.translate(330, 300 - 140); c.scale(1.4, 1.4);
      c.beginPath(); c.arc(0, 0, 22, Math.PI, 0); line(5, '#7ee05a'); c.stroke();
      c.save(); c.rotate(-Math.PI / 2 + (air - 0.5) * Math.PI); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -22); line(4, '#ff5a6e'); c.stroke(); c.restore();
      c.restore();
    };
    m.hint = function () { return air < 1 ? { kind: 'tap', x: 330, y: 300 - 1.4 * 260 + press * 150 } : null; };
    return m;
  };

  function engineBay(car) {
    rr(-520, -340, 1040, 660, 70); fs(car.body, 8);
    rr(-470, -290, 940, 560, 40); fs('#4a4560', 6);
    rr(-150, -150, 300, 260, 30); fs('#8d93a8', 6);
    c.strokeStyle = 'rgba(45,36,66,.3)'; c.lineWidth = 6;
    for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-120, -110 + i * 56); c.lineTo(120, -110 + i * 56); c.stroke(); }
    noodle([[-150, 60], [-260, 180], [-420, 190]], 14, '#ff5a6e');
    noodle([[150, 60], [260, 200], [420, 180]], 14, '#3f7fe0');
  }

  // 7. Take out broken parts, put in new ones
  MINIS.parts = function (car) {
    var m = { bg: '#e2d6ff' };
    var slots = { battery: { x: -300, y: -120 }, filter: { x: 0, y: -40 }, plug: { x: 300, y: -110 } };
    var bin = { x: -400, y: 290 };
    var olds = ['battery', 'filter', 'plug'].map(function (k) { return { k: k, x: slots[k].x, y: slots[k].y, st: 0, t: 0 }; });
    var xs = shuffle([-120, 110, 340]);
    var news = ['battery', 'filter', 'plug'].map(function (k, i) { return { k: k, x: xs[i], y: 260, hx: xs[i], hy: 260, st: 0 }; });
    var grab = null, gx = 0, gy = 0, phase = 0;
    m.down = function (x, y) {
      var list = phase === 0 ? olds : news;
      list.forEach(function (p) { if (p.st === 0 && dist(x, y, p.x, p.y) < 110) { grab = p; gx = x - p.x; gy = y - p.y; } });
      if (grab) SFX.tap();
    };
    m.move = function (x, y) { if (grab) { grab.x = x - gx; grab.y = y - gy; } };
    m.up = function () {
      if (!grab) return;
      var p = grab; grab = null;
      if (phase === 0) {
        if (dist(p.x, p.y, slots[p.k].x, slots[p.k].y) > 120) { p.st = 1; p.t = 0; p.sx = p.x; p.sy = p.y; SFX.clunk(); }
        else { p.x = slots[p.k].x; p.y = slots[p.k].y; SFX.boop(); }
      } else {
        var s = slots[p.k];
        if (dist(p.x, p.y, s.x, s.y) < 150) { p.st = 1; p.x = s.x; p.y = s.y; SFX.clunk(); burst(s.x, s.y, 8, 'star', '#ffd23f', 350); }
        else { p.st = 0; SFX.boop(); p.back = true; }
      }
    };
    m.update = function (dt) {
      olds.forEach(function (p) { if (p.st === 1) { p.t += dt * 2.2; var k = easeInOut(p.t); p.x = lerp(p.sx, bin.x, k); p.y = lerp(p.sy, bin.y - 40, k) - Math.sin(k * Math.PI) * 120; if (p.t >= 1) { p.st = 2; SFX.pop(); } } });
      news.forEach(function (p) { if (p.st === 0 && p !== grab) { p.x = lerp(p.x, p.hx, 1 - Math.pow(0.002, dt)); p.y = lerp(p.y, p.hy, 1 - Math.pow(0.002, dt)); } });
      if (phase === 0 && olds.every(function (p) { return p.st === 2; })) { phase = 1; SFX.ding(); }
      if (!m.done && news.every(function (p) { return p.st === 1; })) { m.done = true; SFX.vroom(); }
    };
    function part(k, x, y, s, broken) { if (k === 'battery') drawBattery(x, y, s, broken); else if (k === 'filter') drawFilter(x, y, s * 0.95, broken); else drawPlug(x, y, s * 1.1, broken); }
    m.draw = function (t) {
      engineBay(car);
      Object.keys(slots).forEach(function (k) {
        var s = slots[k];
        c.save(); c.globalAlpha = 0.5; c.setLineDash([14, 12]);
        if (k === 'battery') rr(s.x - 90, s.y - 80, 180, 145, 16); else if (k === 'filter') circle(s.x, s.y, 86); else rr(s.x - 36, s.y - 100, 72, 190, 16);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fill(); line(5, '#fff'); c.stroke(); c.restore();
      });
      // bin
      rr(bin.x - 80, bin.y - 60, 160, 120, 20); fs('#8d93a8', 6); rr(bin.x - 92, bin.y - 74, 184, 26, 12); fs('#6b7385', 5);
      olds.forEach(function (p) { if (p.st < 2) { part(p.k, p.x, p.y, p.st === 1 ? 1 - easeInOut(p.t) * 0.6 : 1, true); if (p.st === 0 && p.k === 'filter') { c.globalAlpha = 0.5; circle(p.x + Math.sin(t * 3) * 10, p.y - 90 - (t * 40 % 60), 20); fs('#c9cbd6', 3); c.globalAlpha = 1; } } });
      if (phase === 1) {
        rr(-230, 200, 690, 120, 30); fs('#ffd23f', 6);
        news.forEach(function (p) { if (p !== grab) part(p.k, p.x, p.y, p.st ? 1 : 0.8, false); });
        if (grab) part(grab.k, grab.x, grab.y, 1, false);
      }
    };
    m.hint = function () {
      if (phase === 0) { var o = olds.filter(function (p) { return p.st === 0; })[0]; return o ? { kind: 'drag', x1: o.x, y1: o.y, x2: bin.x, y2: bin.y } : null; }
      var n = news.filter(function (p) { return p.st === 0; })[0]; return n ? { kind: 'drag', x1: n.hx, y1: n.hy, x2: slots[n.k].x, y2: slots[n.k].y } : null;
    };
    return m;
  };

  // 8. Scrub greasy parts in the bubble tub
  MINIS.scrub = function (car) {
    var m = { bg: '#c8f2e8' }, tub = { x: 0, y: 150, rx: 300, ry: 120 };
    var towel = [[250, -230], [380, -230], [500, -230]];
    var parts = [{ k: 'gear', x: -420, y: -230 }, { k: 'spring', x: -420, y: -40 }, { k: 'nut', x: -420, y: 150 }].map(function (p, i) { p.clean = 0; p.st = 0; p.hx = p.x; p.hy = p.y; p.i = i; return p; });
    var grab = null, gx = 0, gy = 0, lx = 0, ly = 0;
    function inTub(p) { var dx = (p.x - tub.x) / tub.rx, dy = (p.y - tub.y) / (tub.ry + 60); return dx * dx + dy * dy < 1; }
    m.down = function (x, y) { parts.forEach(function (p) { if (p.st === 0 && dist(x, y, p.x, p.y) < 110) { grab = p; gx = x - p.x; gy = y - p.y; lx = x; ly = y; } }); if (grab) SFX.tap(); };
    m.move = function (x, y) {
      if (!grab) return;
      grab.x = x - gx; grab.y = y - gy;
      if (inTub(grab)) {
        grab.clean += dist(x, y, lx, ly) / 1500;
        if (Math.random() < 0.5) burst(grab.x + rand(-40, 40), grab.y, 1, 'bubble'); SFX.scrub();
        if (grab.clean >= 1) { var p = grab; grab = null; p.st = 1; p.t = 0; p.sx = p.x; p.sy = p.y; SFX.chime(); burst(p.x, p.y, 10, 'star', '#fff', 400); }
      }
      lx = x; ly = y;
    };
    m.up = function () { if (grab && !inTub(grab)) { grab.hx = grab.x; grab.hy = grab.y; } else if (grab) { grab.hx = grab.x; grab.hy = grab.y; } grab = null; };
    m.update = function (dt) {
      var done = 0;
      parts.forEach(function (p) {
        if (p.st === 1) { p.t += dt * 1.8; var k = easeInOut(p.t), tw = towel[done]; p.x = lerp(p.sx, tw[0], k); p.y = lerp(p.sy, tw[1], k) - Math.sin(k * Math.PI) * 200; if (p.t >= 1) p.st = 2; }
        if (p.st > 0) done++;
      });
      if (!m.done && parts.every(function (p) { return p.st === 2; })) m.done = true;
    };
    function part(p, t) {
      var dirty = 1 - clamp(p.clean, 0, 1), wob = inTub(p) && p.st === 0 ? Math.sin(t * 5 + p.i) * 6 : 0;
      c.save(); c.translate(p.x, p.y + wob);
      if (p.k === 'gear') drawGear(0, 0, 80, '#c9d1e0', t * 0.2 * (1 - dirty));
      else if (p.k === 'spring') { for (var i = 0; i < 6; i++) { ell(0, -60 + i * 24, 50, 14); line(16); c.stroke(); line(8, '#ff9a3c'); c.stroke(); } }
      else { c.beginPath(); for (var j = 0; j < 6; j++) c.lineTo(Math.cos(j * TAU / 6) * 70, Math.sin(j * TAU / 6) * 70); c.closePath(); fs('#ffd23f', 6); circle(0, 0, 28); fs('#fff', 5); }
      if (dirty > 0.02) {
        c.globalAlpha = dirty * 0.95; c.fillStyle = '#2d2a26';
        [[-30, -20, 30], [24, 10, 34], [-10, 40, 22], [30, -40, 20]].forEach(function (b) { circle(b[0], b[1], b[2]); c.fill(); });
        c.globalAlpha = 1;
      } else if (p.st > 0) { c.fillStyle = '#fff'; star(50, -50, 16, 6, 4, t * 2); c.fill(); }
      c.restore();
    }
    m.draw = function (t) {
      c.fillStyle = '#d9a066'; rr(-560, 260, 1120, 140, 20); c.fill(); line(6); c.stroke();
      rr(170, -300, 400, 140, 30); fs('#ff7eb6', 6);
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 10; c.beginPath(); c.moveTo(180, -250); c.lineTo(560, -250); c.moveTo(180, -210); c.lineTo(560, -210); c.stroke();
      // tub back
      ell(tub.x, tub.y - 40, tub.rx, tub.ry * 0.5); fs('#3f7fe0', 6);
      ell(tub.x, tub.y - 40, tub.rx - 20, tub.ry * 0.42); c.fillStyle = '#9fe6ff'; c.fill();
      parts.forEach(function (p) { if (inTub(p) && p.st === 0 && p !== grab) part(p, t); });
      // tub front + suds
      c.beginPath(); c.moveTo(tub.x - tub.rx, tub.y - 40); c.lineTo(tub.x - tub.rx + 40, tub.y + 140); c.lineTo(tub.x + tub.rx - 40, tub.y + 140); c.lineTo(tub.x + tub.rx, tub.y - 40); c.ellipse(tub.x, tub.y - 40, tub.rx, tub.ry * 0.5, 0, 0, Math.PI); c.closePath(); fs('#4fd1ff', 6);
      for (var i = 0; i < 9; i++) { circle(tub.x - 240 + i * 60, tub.y - 40 + Math.sin(t * 3 + i) * 6, 34 + (i % 3) * 6); fs('#fff', 4); }
      parts.forEach(function (p) { if (!(inTub(p) && p.st === 0 && p !== grab)) part(p, t); });
    };
    m.hint = function () { var p = parts.filter(function (p) { return p.st === 0; })[0]; if (!p) return null; return inTub(p) ? { kind: 'rub', x: p.x, y: p.y } : { kind: 'drag', x1: p.x, y1: p.y, x2: tub.x, y2: tub.y }; };
    return m;
  };

  // 9. Plug each wire into its matching socket
  MINIS.wires = function (car) {
    var m = { bg: '#fff0b8' };
    var COLS = [['#ff5a6e', 'circle'], ['#3f7fe0', 'square'], ['#ffd23f', 'tri'], ['#7ee05a', 'star']];
    var ys = [-180, -50, 80, 210];
    var order = shuffle([0, 1, 2, 3]);
    var wires = COLS.map(function (cl, i) { return { col: cl[0], sh: cl[1], ay: ys[i], x: -320, y: ys[i], hx: -320, hy: ys[i], done: false, sock: order.indexOf(i) }; });
    var grab = null, gx = 0, gy = 0;
    function shape(sh, x, y, r, col) {
      if (sh === 'circle') circle(x, y, r); else if (sh === 'square') rr(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, 6);
      else if (sh === 'tri') { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); c.closePath(); }
      else star(x, y, r * 1.1, r * 0.5, 5);
      fs(col, 5);
    }
    m.down = function (x, y) { wires.forEach(function (w) { if (!w.done && dist(x, y, w.x, w.y) < 90) { grab = w; gx = x - w.x; gy = y - w.y; } }); if (grab) SFX.tap(); };
    m.move = function (x, y) { if (grab) { grab.x = x - gx; grab.y = y - gy; } };
    m.up = function () {
      if (!grab) return;
      var w = grab; grab = null;
      var best = -1, bd = 110;
      ys.forEach(function (sy, i) { var d = dist(w.x, w.y, 330, sy); if (d < bd) { bd = d; best = i; } });
      if (best === w.sock) { w.done = true; w.x = 330 - 40; w.y = ys[best]; SFX.zap(); burst(330, ys[best], 10, 'star', w.col, 400); }
      else SFX.boop();
    };
    m.update = function (dt) {
      wires.forEach(function (w) { if (!w.done && w !== grab) { w.x = lerp(w.x, w.hx, 1 - Math.pow(0.0005, dt)); w.y = lerp(w.y, w.hy, 1 - Math.pow(0.0005, dt)); } });
      if (!m.done && wires.every(function (w) { return w.done; })) { m.done = true; SFX.beep(); }
    };
    m.draw = function (t) {
      rr(-520, -330, 1040, 640, 50); fs('#8d93a8', 8);
      rr(-470, -280, 940, 540, 30); fs('#4a4560', 6);
      // lights at top
      var lit = wires.filter(function (w) { return w.done; }).length;
      for (var i = 0; i < 4; i++) { circle(-150 + i * 100, -300, 30); fs(i < lit ? COLS[i][0] : '#3a3550', 6); }
      // sockets
      ys.forEach(function (sy, i) {
        var w = wires.filter(function (w) { return w.sock === i; })[0];
        rr(310, sy - 60, 140, 120, 30); fs('#e8eef5', 6);
        shape(w.sh, 380, sy, 34, w.col);
        circle(330, sy, 18); fs('#2d2442', 4);
      });
      wires.forEach(function (w) {
        c.beginPath(); c.moveTo(-540, w.ay); c.bezierCurveTo(-440, w.ay + 40, w.x - 140, w.y + 30, w.x - 40, w.y); line(30); c.stroke(); line(18, w.col); c.stroke();
        c.save(); c.translate(w.x, w.y);
        rr(-60, -36, 80, 72, 20); fs(w.col, 6);
        rr(20, -14, 34, 28, 6); fs('#c9d1e0', 5);
        shape(w.sh, -20, 0, 18, '#fff');
        c.restore();
        if (w.done && Math.random() < 0.08) burst(w.x + 40, w.y, 1, 'star', '#ffd23f', 150);
      });
    };
    m.hint = function () { var w = wires.filter(function (w) { return !w.done; })[0]; return w ? { kind: 'drag', x1: w.hx, y1: w.hy, x2: 330, y2: ys[w.sock] } : null; };
    return m;
  };

  // 10. Open the cap, pour the oil, close the cap
  MINIS.oil = function (car) {
    var m = { bg: '#ffe0c8' }, phase = 0, level = 0, cap = { t: 0, x: -40, y: -170 }, pouring = false, tilt = 0;
    var FX0 = -40, FY0 = -170;
    m.down = function () {
      if (phase === 0 && cap.t === 0) { cap.t = 0.001; SFX.twist(); }
      else if (phase === 1) { pouring = true; }
      else if (phase === 2 && cap.t === 0) { cap.t = 0.001; SFX.twist(); }
    };
    m.move = function () {}; m.up = function () { pouring = false; };
    m.update = function (dt) {
      tilt = lerp(tilt, pouring && phase === 1 ? 1 : 0, 1 - Math.pow(0.0005, dt));
      if (phase === 0 && cap.t > 0) { cap.t += dt * 1.5; if (cap.t >= 1) { phase = 1; cap.t = 0; SFX.pop(); } }
      if (phase === 1 && tilt > 0.7) { level = Math.min(1, level + dt * 0.3); SFX.glug(); if (level >= 1) { phase = 2; pouring = false; SFX.ding(); } }
      if (phase === 2 && cap.t > 0) { cap.t += dt * 1.5; if (cap.t >= 1) { phase = 3; SFX.clunk(); } }
      if (!m.done && phase === 3) m.done = true;
    };
    m.draw = function (t) {
      engineBay(car);
      // filler neck
      rr(FX0 - 50, FY0 - 10, 100, 70, 16); fs('#6b7385', 6);
      ell(FX0, FY0 - 10, 50, 18); fs('#2d2442', 5);
      // gauge window
      rr(260, -230, 110, 380, 40); fs('#fff', 7);
      c.save(); rr(272, -218, 86, 356, 32); c.clip();
      c.fillStyle = '#ffc21f'; c.fillRect(272, 138 - 356 * level, 86, 356 * level);
      c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(286, 138 - 356 * level, 14, 356 * level);
      c.restore();
      c.beginPath(); c.moveTo(250, -190); c.lineTo(380, -190); line(6, '#7ee05a'); c.stroke();
      star(315, -260, 26, 11, 5); fs(level >= 1 ? '#ffd23f' : '#e8eef5', 5);
      // cap
      var cx, cy, rot = 0;
      if (phase === 0) { var k0 = cap.t; cx = FX0 + (k0 > 0.6 ? (k0 - 0.6) * 900 : 0); cy = FY0 - 30 - (k0 > 0.6 ? Math.sin((k0 - 0.6) * 4) * 300 : k0 * 40); rot = k0 * 10; }
      else if (phase === 1) { cx = -400; cy = 230; }
      else if (phase === 2) { var k2 = easeInOut(cap.t); cx = lerp(-400, FX0, k2); cy = lerp(230, FY0 - 30, k2) - Math.sin(k2 * Math.PI) * 200; rot = -k2 * 10; }
      else { cx = FX0; cy = FY0 - 30; }
      c.save(); c.translate(cx, cy); c.rotate(rot); rr(-56, -24, 112, 48, 20); fs('#ffd23f', 6); c.beginPath(); for (var i = -2; i <= 2; i++) { c.moveTo(i * 18, -16); c.lineTo(i * 18, 16); } line(4, '#e0a800'); c.stroke(); c.restore();
      // can + stream
      if (phase === 1 || tilt > 0.02) {
        var spoutX = FX0 + 20, spoutY = FY0 - 120;
        if (tilt > 0.6 && phase === 1) { c.beginPath(); c.moveTo(spoutX, spoutY); c.quadraticCurveTo(spoutX - 10, (spoutY + FY0) / 2, FX0, FY0 - 14); line(22, '#e0a800'); c.stroke(); line(12, '#ffc21f'); c.stroke(); }
        drawOilCan(FX0 + 170 + (1 - tilt) * 60, FY0 - 190 - (1 - tilt) * 40, 1.3, -tilt * 0.75);
      }
    };
    m.hint = function () {
      if (phase === 0 || phase === 2) return { kind: 'tap', x: phase === 0 ? FX0 : -400, y: phase === 0 ? FY0 - 30 : 230 };
      if (phase === 1) return { kind: 'hold', x: FX0 + 170, y: FY0 - 190 };
      return null;
    };
    return m;
  };

  var POOL = ['wash', 'rust', 'dents', 'radiator', 'interior', 'wheel', 'pump', 'parts', 'scrub', 'wires', 'oil'];

  // ---------------------------------------------------------------- saved progress
  var SAVE_KEY = 'hg-save-v1';
  function pickTasks() {
    var p = shuffle(POOL.slice()), out = [], flags = {};
    for (var i = 0; i < p.length && out.length < 3; i++) {
      var f = TASK_FLAG[p[i]];
      if (f === 'smoke' && flags.smoke) continue; // one engine job per car keeps the jobs varied
      flags[f] = 1; out.push({ id: p[i], done: false });
    }
    return out;
  }
  var save = null;
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
  if (!save || !save.bays || save.bays.length !== 3) {
    var order = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    save = { stars: 0, order: order, next: 3, at: 1, bays: [0, 1, 2].map(function (i) { return { car: order[i], tasks: pickTasks() }; }) };
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  function nextCar() {
    var inBays = save.bays.map(function (b) { return b.car; });
    for (var n = 0; n < 8; n++) {
      var id = save.order[save.next % 8]; save.next++;
      if (inBays.indexOf(id) < 0) return id;
    }
    return save.order[0];
  }
  function carFlags(bay) { var f = {}; bay.tasks.forEach(function (tk) { if (!tk.done) f[TASK_FLAG[tk.id]] = true; }); return f; }

  // ---------------------------------------------------------------- scene plumbing
  var scene = null, clock = 0, trans = null;
  function go(next, cx, cy) {
    if (trans) return;
    trans = { t: 0, next: next, cx: cx == null ? VW / 2 : cx, cy: cy == null ? VH / 2 : cy, swapped: false };
  }
  function drawIris() {
    if (!trans) return;
    var k = trans.t < 0.5 ? 1 - easeInOut(trans.t * 2) : easeInOut((trans.t - 0.5) * 2);
    var maxR = Math.max(dist(trans.cx, trans.cy, L, T), dist(trans.cx, trans.cy, R, B), dist(trans.cx, trans.cy, L, B), dist(trans.cx, trans.cy, R, T));
    c.beginPath(); c.rect(L - 10, T - 10, R - L + 20, B - T + 20);
    c.arc(trans.cx, trans.cy, Math.max(0.1, maxR * k), 0, TAU, true);
    c.fillStyle = INK; c.fill('evenodd');
  }

  // round UI buttons in screen corners
  function roundBtn(x, y, r, col, icon) {
    c.fillStyle = 'rgba(45,36,66,.25)'; circle(x, y + 8, r); c.fill();
    circle(x, y, r); fs(col, 6);
    c.save(); c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = '#fff';
    if (icon === 'home') { c.beginPath(); c.moveTo(0, -30); c.lineTo(32, -2); c.lineTo(22, -2); c.lineTo(22, 28); c.lineTo(-22, 28); c.lineTo(-22, -2); c.lineTo(-32, -2); c.closePath(); c.fill(); }
    else if (icon === 'back') { c.beginPath(); c.moveTo(10, -26); c.lineTo(-16, 0); c.lineTo(10, 26); c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
    else if (icon === 'sound') {
      c.beginPath(); c.moveTo(-28, -10); c.lineTo(-14, -10); c.lineTo(4, -26); c.lineTo(4, 26); c.lineTo(-14, 10); c.lineTo(-28, 10); c.closePath(); c.fill();
      c.lineWidth = 7; c.lineCap = 'round';
      if (muted) { c.beginPath(); c.moveTo(14, -12); c.lineTo(34, 12); c.moveTo(34, -12); c.lineTo(14, 12); c.stroke(); }
      else { c.beginPath(); c.arc(6, 0, 16, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(6, 0, 30, -0.8, 0.8); c.stroke(); }
    }
    c.restore();
  }
  function starCount(x, y) {
    rr(x - 90, y - 40, 180, 80, 40); fs('#fff', 6);
    star(x - 44, y, 32, 14, 5); fs('#ffd23f', 5);
    text(String(save.stars), x + 26, y + 3, 44, '#ff9a3c');
  }
  function soundBtn() { return { x: R - 90, y: T + 90, r: 58 }; }
  function homeBtn() { return { x: L + 90, y: T + 90, r: 58 }; }
  function hitBtn(b, p) { return dist(p.x, p.y, b.x, b.y) < b.r + 16; }

  // ---------------------------------------------------------------- garage background
  function drawWall(t) {
    c.fillStyle = '#4fb8b0'; c.fillRect(L, T, R - L, 780 - T);
    c.fillStyle = '#5cc6bd'; for (var y = 40; y < 780; y += 110) c.fillRect(L, y, R - L, 54);
    c.fillStyle = '#3c9a93'; c.fillRect(L, 740, R - L, 40);
    // floor
    c.fillStyle = '#f2c36b'; c.fillRect(L, 780, R - L, B - 780);
    c.fillStyle = '#e6ad4f'; for (var x = Math.floor(L / 200) * 200; x < R; x += 200) { c.beginPath(); c.moveTo(x, 780); c.lineTo(x - 120, B); c.lineTo(x - 80, B); c.lineTo(x + 30, 780); c.fill(); }
    c.beginPath(); c.moveTo(L, 780); c.lineTo(R, 780); line(6); c.stroke();
  }
  function pegboard(x, y, w, h) {
    rr(x, y, w, h, 20); fs('#d9a066', 5);
    c.fillStyle = 'rgba(45,36,66,.25)';
    for (var i = x + 25; i < x + w - 10; i += 40) for (var j = y + 25; j < y + h - 10; j += 40) { circle(i, j, 4); c.fill(); }
  }
  function wallTools(x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    pegboard(-110, -100, 220, 200);
    drawMallet(-50, -10, 0.45, 0.2);
    c.save(); c.translate(40, 0); c.rotate(0.3); rr(-8, -60, 16, 110, 6); fs('#c9d1e0', 4); circle(0, -66, 18); fs('#c9d1e0', 4); c.restore();
    drawGear(0, 60, 26, '#ffd23f', 0);
    c.restore();
  }
  function bayX(i) { return VW * (i * 2 + 1) / 6; }
  function bayW() { return Math.min(VW / 3 - 30, 560); }

  // ---------------------------------------------------------------- title
  function TitleScene() {
    var s = { t: 0, name: 'title' };
    s.update = function (dt) { s.t += dt; };
    s.draw = function () {
      drawWall(s.t);
      wallTools(L + 170, 330, 1); wallTools(R - 170, 330, 1);
      var bob = Math.sin(s.t * 2.4) * 10;
      c.save(); c.translate(VW / 2, 210 + bob); c.rotate(-0.03);
      text("HOPPER'S", 0, -60, 120, '#ffd23f');
      text('GARAGE', 0, 70, 150, '#ff5a6e');
      c.restore();
      drawCarSide(CARS[save.order[0]], VW / 2, 900, 0.75, { t: s.t });
      var jump = Math.max(0, Math.sin(s.t * 3)) * 60;
      drawHopper(VW / 2 - 420, 960 - jump, 1.15, { t: s.t, pose: jump > 5 ? 'hop' : 'wave' });
      drawBolts(VW / 2 + 430, 640, 1.1, { t: s.t, mood: 'cheer', face: -1 });
      var pr = 1 + Math.sin(s.t * 5) * 0.05;
      c.save(); c.translate(VW / 2, 520); c.scale(pr, pr);
      c.fillStyle = 'rgba(45,36,66,.25)'; circle(0, 12, 110); c.fill();
      circle(0, 0, 110); fs('#7ee05a', 8);
      c.beginPath(); c.moveTo(-30, -50); c.lineTo(55, 0); c.lineTo(-30, 50); c.closePath(); c.fillStyle = '#fff'; c.fill(); line(8, '#fff'); c.stroke();
      c.restore();
    };
    s.down = function () { SFX.hop(); go(GarageScene(), VW / 2, 520); };
    return s;
  }

  // ---------------------------------------------------------------- garage with 3 bays
  var hopper = { bay: 1, x: 0, hop: null };
  function hopperSpot(i) { return bayX(i) - bayW() * 0.36; }
  function GarageScene() {
    var s = { t: 0, name: 'garage' };
    hopper.x = hopperSpot(hopper.bay); hopper.hop = null;
    s.update = function (dt) {
      s.t += dt;
      if (hopper.hop) {
        var h = hopper.hop; h.t += dt / h.dur;
        hopper.x = lerp(h.x0, h.x1, easeInOut(h.t));
        if (h.t >= 1) { hopper.hop = null; hopper.x = h.x1; SFX.land(); burst(hopper.x, 960, 6, 'dust', '#e6ad4f', 200); if (h.then) h.then(); }
      }
    };
    s.draw = function () {
      drawWall(s.t);
      var bw = bayW();
      for (var i = 0; i < 3; i++) {
        var bx = bayX(i), bay = save.bays[i];
        // bay opening
        rr(bx - bw / 2, 170, bw, 610, 30); fs('#ffe7b3', 6);
        c.save(); rr(bx - bw / 2, 170, bw, 610, 30); c.clip();
        c.fillStyle = '#ffd88a'; c.fillRect(bx - bw / 2, 170, bw, 40);
        for (var k = 0; k < 4; k++) { c.fillStyle = 'rgba(45,36,66,.08)'; c.fillRect(bx - bw / 2, 210 + k * 22, bw, 6); }
        c.restore();
        // stripes at the bay floor
        c.save(); c.beginPath(); c.rect(bx - bw / 2, 790, bw, 30); c.clip();
        for (var sx = bx - bw / 2 - 40; sx < bx + bw / 2 + 40; sx += 40) { c.fillStyle = (Math.floor(sx / 40) % 2) ? '#ffd23f' : INK; c.beginPath(); c.moveTo(sx, 790); c.lineTo(sx + 20, 790); c.lineTo(sx + 0, 820); c.lineTo(sx - 20, 820); c.fill(); }
        c.restore();
        // number sign
        var col = ['#ff5a6e', '#3f7fe0', '#7ee05a'][i];
        circle(bx, 190, 52); fs(col, 7); text(String(i + 1), bx, 194, 64, '#fff');
        // lamp
        c.beginPath(); c.moveTo(bx, 242); c.lineTo(bx, 280); line(5); c.stroke();
        c.beginPath(); c.moveTo(bx - 50, 320); c.lineTo(bx - 26, 280); c.lineTo(bx + 26, 280); c.lineTo(bx + 50, 320); c.closePath(); fs('#ff9a3c', 5);
        c.fillStyle = 'rgba(255,246,194,.35)'; c.beginPath(); c.moveTo(bx - 50, 320); c.lineTo(bx - bw / 2 + 10, 780); c.lineTo(bx + bw / 2 - 10, 780); c.lineTo(bx + 50, 320); c.fill();
        // car
        var cs = Math.min(0.75, bw / 680);
        drawCarSide(CARS[bay.car], bx + 20, 800, cs, { t: s.t + i, flags: carFlags(bay), bounce: Math.abs(Math.sin(s.t * 2 + i)) * 3 });
        // task bubbles
        bay.tasks.forEach(function (tk, j) {
          var tx = bx + (j - 1) * 110, ty = 430 + Math.sin(s.t * 2.5 + j + i) * 6;
          circle(tx, ty, 46); fs(tk.done ? '#7ee05a' : '#fff', 5);
          if (tk.done) { c.beginPath(); c.moveTo(tx - 18, ty); c.lineTo(tx - 4, ty + 14); c.lineTo(tx + 20, ty - 14); line(9, '#fff'); c.stroke(); }
          else drawIcon(tk.id, tx, ty, 0.62);
        });
      }
      // Hopper + Bolts
      var h = hopper.hop, hy = 960, pose = 'idle', face = 1;
      if (h) { hy -= Math.sin(clamp(h.t, 0, 1) * Math.PI) * h.height; pose = 'hop'; face = h.x1 >= h.x0 ? 1 : -1; }
      drawBolts(hopper.x + 140, 870 + (h ? -60 : 0), 0.5, { t: s.t, mood: h ? 'cheer' : 'happy' });
      drawHopper(hopper.x, hy, 0.62, { t: s.t, pose: pose, face: face });
      drawFx();
      starCount(R - 260, T + 90);
      var sb = soundBtn(); roundBtn(sb.x, sb.y, sb.r, '#b78bff', 'sound');
      var hb = homeBtn(); roundBtn(hb.x, hb.y, hb.r, '#ff9a3c', 'home');
    };
    s.down = function (p) {
      if (hopper.hop) return;
      if (hitBtn(homeBtn(), p)) { SFX.tap(); go(TitleScene()); return; }
      if (p.y < 60) return;
      var i = clamp(Math.floor(p.x / (VW / 3)), 0, 2);
      var x1 = hopperSpot(i);
      SFX.hop();
      hopper.hop = { t: 0, x0: hopper.x, x1: x1, dur: hopper.bay === i ? 0.45 : 0.75, height: hopper.bay === i ? 120 : 260, then: function () { save.at = i; persist(); go(BayScene(i), bayX(i), 600); } };
      hopper.bay = i;
    };
    return s;
  }

  // ---------------------------------------------------------------- one bay close up
  function BayScene(i) {
    var s = { t: 0, cele: null, carX: 0, name: 'bay' };
    hopper.bay = i;
    var bay = save.bays[i];
    function carPos() { return { x: VW / 2 + 70, y: 830, s: Math.min(1.25, (VW - 420) / 660) }; }
    function bubblePos(j) { var cp = carPos(); return { x: cp.x + (j - 1) * 240, y: 210 }; }
    // all jobs already done (coming back from the last one): celebrate
    if (bay.tasks.every(function (tk) { return tk.done; })) s.cele = { t: 0, stage: 'cheer' };
    if (s.cele) { SFX.win(); }
    s.update = function (dt) {
      s.t += dt;
      var e = s.cele;
      if (!e) return;
      e.t += dt;
      if (e.stage === 'cheer') {
        if (e.t < 0.1 && !e.burst) { e.burst = 1; confetti(carPos().x, 500, 80); }
        if (e.t > 2.4) { e.stage = 'leave'; e.t = 0; SFX.vroom(); save.stars++; e.starFly = 0; }
      } else if (e.stage === 'leave') {
        s.carX = e.t * e.t * 1600;
        if (Math.random() < 0.5) burst(carPos().x + s.carX - 300, 810, 1, 'dust', '#fff', 120);
        if (e.t > 1.3) {
          bay.car = nextCar(); bay.tasks = pickTasks(); persist();
          e.stage = 'arrive'; e.t = 0; SFX.honk();
        }
      } else if (e.stage === 'arrive') {
        s.carX = -(1 - easeOut(e.t / 1.4)) * (VW + 400);
        if (e.t >= 1.4) { s.carX = 0; s.cele = null; }
      }
    };
    s.draw = function () {
      drawWall(s.t);
      pegboard(L + 30, 330, 200, 260);
      wallTools(R - 160, 360, 0.9);
      var cp = carPos();
      // lift
      rr(cp.x - 330 * cp.s, 830, 660 * cp.s, 30, 12); fs('#ffd23f', 5);
      rr(cp.x - 20, 860, 40, 80, 8); fs('#8d93a8', 5);
      var e = s.cele, spin = s.carX * 0.02;
      var bounce = e && e.stage === 'cheer' ? Math.abs(Math.sin(e.t * 9)) * 30 : 0;
      drawCarSide(CARS[bay.car], cp.x + s.carX, cp.y, cp.s, { t: s.t, flags: carFlags(bay), bounce: bounce, spin: spin });
      if (e && e.stage === 'cheer') for (var k = 0; k < 5; k++) { var a = s.t * 2 + k * 1.3; c.fillStyle = '#fff'; star(cp.x + Math.cos(a) * 300, cp.y - 180 + Math.sin(a * 1.3) * 120, 22, 8, 4, s.t * 3); c.fill(); }
      // task bubbles
      if (!e) bay.tasks.forEach(function (tk, j) {
        var b = bubblePos(j), an = carAnchor(CARS[bay.car], tk.id);
        var ax = cp.x + an[0] * cp.s, ay = cp.y + an[1] * cp.s;
        var by = b.y + Math.sin(s.t * 2.4 + j) * 8;
        c.save(); c.setLineDash([4, 18]); c.beginPath(); c.moveTo(b.x, by + 80); c.lineTo(ax, ay); line(10, 'rgba(255,255,255,.9)'); c.stroke(); c.restore();
        circle(ax, ay, 14 + Math.sin(s.t * 5 + j) * 3); fs(tk.done ? '#7ee05a' : '#ffd23f', 5);
        var pulse = tk.done ? 1 : 1 + Math.sin(s.t * 4 + j) * 0.04;
        c.save(); c.translate(b.x, by); c.scale(pulse, pulse);
        c.fillStyle = 'rgba(45,36,66,.25)'; circle(0, 10, 88); c.fill();
        circle(0, 0, 88); fs(tk.done ? '#7ee05a' : '#fff', 7);
        if (tk.done) { c.beginPath(); c.moveTo(-34, 0); c.lineTo(-8, 26); c.lineTo(38, -26); line(16, '#fff'); c.stroke(); }
        else drawIcon(tk.id, 0, 0, 1.15);
        c.restore();
      });
      drawFx();
      var celeb = !!e;
      drawHopper(Math.max(L + 150, 150), 960 - (celeb ? Math.abs(Math.sin(s.t * 6)) * 60 : 0), 0.85, { t: s.t, pose: celeb ? 'cheer' : 'point' });
      drawBolts(Math.min(R - 140, VW - 120), 500, 0.75, { t: s.t, mood: celeb ? 'cheer' : 'happy', face: -1 });
      starCount(R - 260, T + 90);
      var sb = soundBtn(); roundBtn(sb.x, sb.y, sb.r, '#b78bff', 'sound');
      var hb = homeBtn(); roundBtn(hb.x, hb.y, hb.r, '#ff9a3c', 'back');
    };
    s.down = function (p) {
      if (hitBtn(homeBtn(), p)) { SFX.tap(); go(GarageScene(), homeBtn().x, homeBtn().y); return; }
      if (s.cele) return;
      for (var j = 0; j < 3; j++) {
        var b = bubblePos(j), tk = bay.tasks[j];
        if (dist(p.x, p.y, b.x, b.y) < 110) {
          if (tk.done) { SFX.boop(); return; }
          SFX.pop(); burst(b.x, b.y, 8, 'star', '#ffd23f', 300);
          go(MiniScene(i, j), b.x, b.y); return;
        }
      }
      var cp = carPos();
      if (Math.abs(p.x - cp.x) < 330 * cp.s && p.y > cp.y - 300 * cp.s && p.y < cp.y) { SFX.honk(); burst(p.x, p.y, 5, 'star', '#fff', 250); }
    };
    return s;
  }

  // ---------------------------------------------------------------- minigame wrapper
  function MiniScene(bi, ti) {
    var bay = save.bays[bi], tk = bay.tasks[ti], car = CARS[bay.car];
    var g = MINIS[tk.id](car);
    var s = { t: 0, idle: 0, fin: 0, pressing: false, name: 'mini', g: g };
    function local(p) { return { x: p.x - VW / 2, y: p.y - 540 }; }
    s.update = function (dt) {
      s.t += dt;
      if (!s.pressing) s.idle += dt;
      g.update(dt);
      if (g.done) {
        if (s.fin === 0) { SFX.chime(); confetti(0, -100, 60); tk.done = true; persist(); }
        s.fin += dt;
        if (s.fin > 1.9 && !trans) go(BayScene(bi), VW / 2, 540);
      }
    };
    s.draw = function () {
      c.fillStyle = g.bg; c.fillRect(L, T, R - L, B - T);
      c.fillStyle = 'rgba(255,255,255,.25)';
      for (var y = Math.floor(T / 160) * 160; y < B; y += 160) for (var x = Math.floor(L / 160) * 160 + ((y / 160) % 2 ? 80 : 0); x < R; x += 160) { circle(x, y, 22); c.fill(); }
      c.save(); c.translate(VW / 2, 540);
      g.draw(s.t);
      // hint hand after a quiet moment
      var h = !g.done && s.idle > 3 && g.hint && g.hint();
      if (h) {
        var k = (s.idle - 3) % 1.6 / 1.6, hx, hy, pr = false;
        if (h.kind === 'tap') { hx = h.x; hy = h.y; pr = k > 0.4 && k < 0.6; if (pr) { circle(h.x, h.y, 50 * (k - 0.3) * 4); line(6, '#fff'); c.stroke(); } }
        else if (h.kind === 'hold') { hx = h.x; hy = h.y; pr = k > 0.2; }
        else if (h.kind === 'rub') { hx = h.x + Math.cos(k * TAU * 2) * 60; hy = h.y + Math.sin(k * TAU * 2) * 30; pr = true; }
        else { var e2 = easeInOut(clamp((k - 0.15) / 0.7, 0, 1)); hx = lerp(h.x1, h.x2, e2); hy = lerp(h.y1, h.y2, e2); pr = k > 0.1 && k < 0.9; }
        drawHand(hx, hy, pr);
      }
      drawFx();
      if (s.fin > 0) {
        var sk = easeOut(s.fin / 0.4) * (1 + Math.sin(s.fin * 6) * 0.04);
        c.save(); c.translate(0, -60); c.scale(sk, sk); c.rotate(Math.sin(s.fin * 3) * 0.1);
        star(0, 0, 200, 90, 5); fs('#ffd23f', 12);
        star(0, 0, 150, 66, 5); c.fillStyle = '#fff36b'; c.fill();
        c.beginPath(); c.moveTo(-50, 0); c.lineTo(-14, 36); c.lineTo(56, -40); line(26, '#fff'); c.stroke();
        c.restore();
      }
      c.restore();
      // helpers peek in
      var happy = s.fin > 0;
      drawBolts(R - 130, B - 190, 0.6, { t: s.t, mood: happy ? 'cheer' : (s.idle > 3 ? 'point' : 'happy'), face: -1 });
      if (happy) drawHopper(L + 130, B + 20 - easeOut(s.fin / 0.5) * 20, 0.7, { t: s.t, pose: 'cheer' });
      var sb = soundBtn(); roundBtn(sb.x, sb.y, sb.r, '#b78bff', 'sound');
      var hb = homeBtn(); roundBtn(hb.x, hb.y, hb.r, '#ff9a3c', 'back');
    };
    s.down = function (p) {
      if (hitBtn(homeBtn(), p)) { SFX.tap(); go(BayScene(bi), homeBtn().x, homeBtn().y); return; }
      if (g.done) return;
      s.pressing = true; s.idle = 0; var q = local(p); g.down(q.x, q.y);
    };
    s.move = function (p) { if (s.pressing && !g.done) { var q = local(p); g.move(q.x, q.y); } };
    s.up = function (p) { if (s.pressing) { s.pressing = false; s.idle = 0; var q = local(p); g.up(q.x, q.y); } };
    return s;
  }

  // ---------------------------------------------------------------- input + loop
  var activeId = null;
  function toStage(e) { return { x: (e.clientX - OX) / S, y: (e.clientY - OY) / S }; }
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    audio();
    if (activeId !== null) return;
    activeId = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    var p = toStage(e);
    if (trans) return;
    if (hitBtn(soundBtn(), p) && scene.name !== 'title') {
      muted = !muted; try { localStorage.setItem('hg-muted', muted ? '1' : '0'); } catch (er) {}
      if (!muted) SFX.tap();
      activeId = null; return;
    }
    if (scene.down) scene.down(p);
  });
  cv.addEventListener('pointermove', function (e) { if (e.pointerId !== activeId || trans) return; e.preventDefault(); if (scene.move) scene.move(toStage(e)); });
  function end(e) { if (e.pointerId !== activeId) return; activeId = null; if (scene.up) scene.up(toStage(e)); }
  cv.addEventListener('pointerup', end);
  window.addEventListener('touchend', function () { audio(); }, { passive: true });
  cv.addEventListener('pointercancel', end);
  document.addEventListener('visibilitychange', function () { activeId = null; if (scene && scene.up) scene.up({ x: 0, y: 0 }); });

  scene = TitleScene();
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (trans) {
      trans.t += dt / 0.9;
      if (trans.t >= 0.5 && !trans.swapped) { trans.swapped = true; fx.length = 0; scene = trans.next; }
      if (trans.t >= 1) trans = null;
    }
    scene.update(dt); updFx(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = INK; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);
    scene.draw();
    drawIris();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // hooks for tests and icon rendering
  window.__hg = {
    go: function (name, a, b) {
      fx.length = 0; trans = null;
      scene = name === 'garage' ? GarageScene() : name === 'bay' ? BayScene(a) : name === 'mini' ? MiniScene(a, b) : TitleScene();
    },
    setTask: function (bi, ti, id) { save.bays[bi].tasks[ti].id = id; save.bays[bi].tasks[ti].done = false; },
    finishBay: function (bi) { save.bays[bi].tasks.forEach(function (t) { t.done = true; }); },
    save: function () { return save; },
    view: function () { return { OX: OX, OY: OY, S: S, VW: VW }; },
    scene: function () { return scene; },
    icon: function (k, size, maskable) {
      withCtx(k, function () {
        c.save(); c.scale(size / 512, size / 512);
        c.fillStyle = '#4fb8b0'; c.fillRect(0, 0, 512, 512);
        c.fillStyle = '#f2c36b'; c.fillRect(0, 380, 512, 132);
        var sc = maskable ? 0.8 : 1; c.translate(256, 256); c.scale(sc, sc); c.translate(-256, -256);
        drawHopper(270, 480, 1.0, { t: 0.5, pose: 'idle' });
        c.restore();
      });
    }
  };
})();
