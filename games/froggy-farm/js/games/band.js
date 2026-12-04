/* The animal band: five animal musicians wait on the grass. Drag one onto the stage and it
 * joins the song right on the beat; every animal plays its own part (drums, tuba, xylophone,
 * guitar, trumpet, maracas or singing), so each one you add layers the music up. Drag it off
 * the stage and it stops. Tap a musician on stage for a solo. Tap the lion bandleader to make
 * the beat faster, then slow and sleepy, then just right again.
 * Secrets: the whole band on stage starts a party (disco ball, light beams, confetti and
 * sunglasses for everyone), the string lights play notes when you tap or swipe them, the
 * curtains do a drum roll, and every fourth tap on the lion's mane is a big roar.
 * Five of the seven animals show up on each visit. Nothing can go wrong. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const svg = $('#band');
  const layer = { fx: $('#bd-fx'), bubbles: $('#bd-bubbles') };
  const K = Kit(svg, layer);
  const { el, anim, toSvg, tween, sparkles, rings, talk, rand, pick, clamp, lerp, visibleBox } = K;

  const lion = $('#bd-lion'), lionAnim = lion.querySelector('.bd-lion-anim'), lionHead = lion.querySelector('.bd-lhead');
  const lionArm = lion.querySelector('.bd-arm'), lionMane = lion.querySelector('.bd-mane'), plume = lion.querySelector('.bd-plume');
  const bandG = $('#bd-band'), spotsG = $('#bd-spots'), conesG = $('#bd-cones'), lightsG = $('#bd-lights');
  const disco = $('#bd-disco'), beams = $('#bd-beams');

  const SAY = { x: 315, y: 250 };
  const SPOTS = [610, 770, 930, 1090, 1250].map(x => ({ x, y: 592, m: null }));
  const SEATS = [560, 740, 920, 1100, 1280].map(x => ({ x, y: 800 }));
  const STAGE_SCALE = 0.8, SEAT_SCALE = 0.62;
  const RAINBOW = ['#ff4b4b', '#ff9f1c', '#ffd93b', '#5cc84a', '#3fa9f5', '#9b6bff'];

  /* ---------- the song: 4 bars of 16 steps over C, A minor, F and G ---------- */
  const _ = null;
  const CHORDS = [
    { root: 48, fifth: 55, tri: [60, 64, 67] },
    { root: 45, fifth: 52, tri: [57, 60, 64] },
    { root: 41, fifth: 48, tri: [57, 60, 65] },
    { root: 43, fifth: 50, tri: [55, 59, 62] },
  ];
  const XYLO = [
    76, _, 79, _, 84, _, 79, _, 76, _, 79, _, 81, _, 79, _,
    76, _, 72, _, 69, _, 72, _, 76, _, _, _, 74, _, 72, _,
    77, _, 81, _, 84, _, 81, _, 77, _, 76, _, 74, _, _, _,
    74, _, 79, _, 83, _, 79, _, 74, _, 76, _, 77, _, 79, _,
  ];
  const TRUMPET = { 12: [67, 1], 14: [72, 3], 28: [64, 1], 30: [69, 3], 44: [65, 1], 46: [69, 3], 56: [67, 1], 58: [69, 1], 60: [71, 1], 62: [74, 3] };
  const SING = { 0: 79, 8: 76, 16: 76, 24: 72, 32: 77, 40: 81, 48: 79, 56: 74 };
  const TEMPOS = { normal: 112, fast: 150, slow: 76 };
  let tempo = 'normal';
  const stepDur = () => 60 / TEMPOS[tempo] / 4;

  /* ---------- the animals (drawn with their feet at 0,0, about 260 tall) ---------- */
  const eyes = (dx = 20, y = -6, c = '#2a2230') => `<g class="bd-eyes">
      <g class="eye" transform="translate(${-dx},${y})"><ellipse rx="9" ry="12" fill="${c}"/><circle cx="-2.5" cy="-5" r="3.5" fill="#fff"/></g>
      <g class="eye" transform="translate(${dx},${y})"><ellipse rx="9" ry="12" fill="${c}"/><circle cx="-2.5" cy="-5" r="3.5" fill="#fff"/></g></g>
    <g class="shades" transform="translate(0,${y})"><path d="M${-dx - 20} -10 H-4 V-3 Q-6 13 ${-dx} 13 Q${-dx - 18} 13 ${-dx - 20} -3Z M4 -10 H${dx + 20} V-3 Q${dx + 18} 13 ${dx} 13 Q6 13 4 -3Z" fill="#1d1d2b"/><path d="M-6 -7 H6" stroke="#1d1d2b" stroke-width="4"/><path d="M${-dx - 12} -5 H${-dx - 4}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/></g>`;
  const cheeks = (dx = 36, y = 14) => `<circle cx="${-dx}" cy="${y}" r="9" fill="#ff8fa8" opacity=".55"/><circle cx="${dx}" cy="${y}" r="9" fill="#ff8fa8" opacity=".55"/>`;
  const mouth = (y = 28, w = 12) => `<g class="m-closed"><path d="M${-w} ${y} Q0 ${y + 11} ${w} ${y}" stroke="#2a2230" stroke-width="4.5" fill="none" stroke-linecap="round"/></g>
    <g class="m-open"><ellipse cy="${y + 6}" rx="${w}" ry="${w * 0.9}" fill="#7a1d33"/><ellipse cy="${y + 11}" rx="${w * 0.55}" ry="${w * 0.35}" fill="#ff7a96"/></g>`;
  const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="15" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>`;
  const STICK = 'stroke="#c48a3c" stroke-width="7" stroke-linecap="round"';
  const GOLD = 'fill="#ffd34d" stroke="#c9a000" stroke-width="4" stroke-linejoin="round"';

  const ANIMALS = {
    pig: {
      word: 'Boom boom!', main: '#ffb6c8', dark: '#e0849f', light: '#ffd9e3',
      ears: `<path d="M-50 -30 L-62 -80 L-16 -52Z M50 -30 L62 -80 L16 -52Z" fill="var(--main)" stroke="var(--dark)" stroke-width="4" stroke-linejoin="round"/>`,
      face: () => `${eyes(22, -12)}${cheeks(38, 10)}<ellipse cy="12" rx="22" ry="15" fill="#ff9ab4" stroke="var(--dark)" stroke-width="4"/>
        <ellipse cx="-7" cy="12" rx="4" ry="6" fill="#b25a74"/><ellipse cx="7" cy="12" rx="4" ry="6" fill="#b25a74"/>${mouth(32, 11)}`,
      hands: [[-58, -112], [58, -112]],
      inst: () => `<path d="M84 0 V-128" stroke="#8a96a0" stroke-width="5"/>
        <g transform="translate(84,-132)"><g class="p-cym"><ellipse rx="38" ry="9" fill="#ffd34d" stroke="#c9a000" stroke-width="3"/><circle cy="-4" r="5" fill="#c9a000"/></g></g>
        <path d="M-96 0 L-82 -66 M-64 0 L-78 -66" stroke="#8a96a0" stroke-width="4"/>
        <g transform="translate(-80,-90)"><g class="p-snare"><rect x="-30" y="0" width="60" height="24" rx="4" fill="#e8eef5" stroke="#8a96a0" stroke-width="4"/><ellipse rx="30" ry="9" fill="#fff" stroke="#8a96a0" stroke-width="4"/></g></g>
        <g transform="translate(0,-58)"><g class="p-drum"><circle r="56" fill="#fff" stroke="#e63b4b" stroke-width="12"/><circle r="40" fill="#fff4d6"/>
          <path d="${K.starPath(28, 12)}" fill="#ffd34d" stroke="#e0a800" stroke-width="3"/></g></g>
        <g transform="translate(-58,-112)"><g class="p-l"><path d="M0 0 L-34 26" ${STICK}/>${hand(0, 0)}</g></g>
        <g transform="translate(58,-112)"><g class="p-r"><path d="M0 0 L36 -14" ${STICK}/>${hand(0, 0)}</g></g>`,
    },
    bear: {
      word: 'Oom pah!', main: '#c08a5a', dark: '#8a5a32', light: '#ecc9a0',
      ears: `<circle cx="-44" cy="-44" r="22" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/><circle cx="44" cy="-44" r="22" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>
        <circle cx="-44" cy="-44" r="11" fill="var(--light)"/><circle cx="44" cy="-44" r="11" fill="var(--light)"/>`,
      face: () => `${eyes(22, -12)}${cheeks(40, 10)}<ellipse cy="18" rx="28" ry="22" fill="var(--light)"/><ellipse cy="8" rx="11" ry="8" fill="#3a2410"/>${mouth(28, 10)}`,
      hands: [[-40, -76], [40, -96]],
      inst: () => `<g transform="translate(0,-86)"><g class="p-tuba">
          <path d="M-28 -24 Q-62 -80 -60 -120" stroke="#e0a800" stroke-width="24" fill="none" stroke-linecap="round"/>
          <path d="M-28 -24 Q-62 -80 -60 -120" stroke="#ffd34d" stroke-width="16" fill="none" stroke-linecap="round"/>
          <circle r="42" fill="none" stroke="#e0a800" stroke-width="22"/><circle r="42" fill="none" stroke="#ffd34d" stroke-width="15"/>
          <g fill="#c9a000"><rect x="12" y="-20" width="10" height="22" rx="3"/><rect x="26" y="-16" width="10" height="22" rx="3"/></g>
          <g transform="translate(-62,-128)"><g class="p-bell"><path d="M-46 -12 Q0 -36 46 -12 L16 22 L-16 22Z" ${GOLD}/><ellipse cy="-12" rx="46" ry="12" fill="#fff0a6" stroke="#c9a000" stroke-width="4"/></g></g>
        </g></g>${hand(-40, -76)}${hand(40, -96)}`,
    },
    cat: {
      word: 'Ding ding!', main: '#ffb04a', dark: '#d9822b', light: '#ffe0b0',
      ears: `<path d="M-54 -16 L-48 -78 L-10 -50Z M54 -16 L48 -78 L10 -50Z" fill="var(--main)" stroke="var(--dark)" stroke-width="4" stroke-linejoin="round"/>
        <path d="M-44 -30 L-42 -62 L-22 -48Z M44 -30 L42 -62 L22 -48Z" fill="#ffb8c8"/>`,
      face: () => `<path d="M-14 -50 Q0 -44 14 -50 M-20 -36 Q0 -30 20 -36" stroke="var(--dark)" stroke-width="5" fill="none" stroke-linecap="round"/>
        ${eyes(22, -8, '#2f5a1a')}${cheeks(38, 14)}<path d="M-7 8 H7 L0 16Z" fill="#ff7a96"/>
        <g stroke="var(--dark)" stroke-width="3" stroke-linecap="round"><path d="M-24 16 L-62 8 M-24 22 L-62 26 M24 16 L62 8 M24 22 L62 26"/></g>${mouth(24, 10)}`,
      hands: [[-46, -100], [46, -100]],
      tail: `<path d="M50 -40 Q110 -40 96 -120" stroke="var(--main)" stroke-width="16" fill="none" stroke-linecap="round"/>`,
      inst: () => `<g transform="translate(0,-44)">
          <path d="M-80 0 L-92 44 M80 0 L92 44" stroke="#8a5a32" stroke-width="7" stroke-linecap="round"/>
          <rect x="-100" y="-4" width="200" height="14" rx="6" fill="#c48a3c" stroke="#8a5a32" stroke-width="3"/>
          ${RAINBOW.map((c, i) => { const h = 56 - i * 6; return `<g transform="translate(${-80 + i * 32},-4)"><g class="p-bar${i}"><rect x="-13" y="${-h / 2}" width="26" height="${h}" rx="5" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width="3"/><circle cy="${-h / 2 + 7}" r="3" fill="#fff" opacity=".7"/></g></g>`; }).join('')}
        </g>
        <g transform="translate(-46,-100)"><g class="p-l"><path d="M0 0 L-4 46" stroke="#8a5a32" stroke-width="6" stroke-linecap="round"/><circle cx="-4" cy="50" r="10" fill="#ff5c8a"/>${hand(0, 0)}</g></g>
        <g transform="translate(46,-100)"><g class="p-r"><path d="M0 0 L4 46" stroke="#8a5a32" stroke-width="6" stroke-linecap="round"/><circle cx="4" cy="50" r="10" fill="#5cb3ff"/>${hand(0, 0)}</g></g>`,
    },
    sheep: {
      word: 'Strum strum!', main: '#6b6b7d', dark: '#4a4a5a', light: '#ffffff', wool: true,
      ears: `<ellipse cx="-62" cy="-4" rx="24" ry="11" fill="var(--main)" stroke="var(--dark)" stroke-width="4" transform="rotate(20 -62 -4)"/>
        <ellipse cx="62" cy="-4" rx="24" ry="11" fill="var(--main)" stroke="var(--dark)" stroke-width="4" transform="rotate(-20 62 -4)"/>`,
      face: () => `${eyes(20, -4)}${cheeks(32, 20)}<g fill="#3a3a48"><ellipse cx="-7" cy="18" rx="4" ry="3"/><ellipse cx="7" cy="18" rx="4" ry="3"/></g>${mouth(28, 10)}
        <g fill="#fff" stroke="#dcdce8" stroke-width="3"><circle cx="-30" cy="-46" r="20"/><circle cx="0" cy="-56" r="22"/><circle cx="30" cy="-46" r="20"/></g>`,
      hands: [[-12, -80], [84, -150]],
      inst: () => `<g transform="translate(-8,-82) rotate(-30)"><g class="p-gtr">
          <rect x="28" y="-9" width="112" height="18" rx="4" fill="#8a5a32" stroke="#5e3a1a" stroke-width="3"/>
          <rect x="134" y="-14" width="28" height="28" rx="6" fill="#5e3a1a"/>
          <circle cx="-16" r="40" fill="#ff7a3c" stroke="#c4501c" stroke-width="5"/><circle cx="24" r="28" fill="#ff7a3c" stroke="#c4501c" stroke-width="5"/>
          <rect x="-26" y="-30" width="58" height="60" fill="#ff7a3c"/>
          <circle cx="12" r="12" fill="#5e3a1a"/>
          <g stroke="#fff6d8" stroke-width="2"><path d="M-30 -5 H150 M-30 0 H150 M-30 5 H150"/></g>
        </g></g>
        <g transform="translate(-12,-80)"><g class="p-strum">${hand(0, 0)}</g></g>${hand(84, -150)}`,
    },
    duck: {
      word: 'Toot toot!', main: '#ffe14d', dark: '#e0b000', light: '#fff3a6', noEars: true,
      ears: `<path d="M-6 -56 Q-14 -84 4 -86 Q0 -70 10 -58Z" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>`,
      face: () => `${eyes(24, -14)}${cheeks(40, 6)}
        <g class="m-closed"><ellipse cy="18" rx="32" ry="13" fill="#ff9f1c" stroke="#d97a00" stroke-width="4"/><path d="M-26 18 Q0 24 26 18" stroke="#d97a00" stroke-width="3" fill="none"/></g>
        <g class="m-open"><path d="M-32 12 Q0 -2 32 12 Q0 20 -32 12Z" fill="#ff9f1c" stroke="#d97a00" stroke-width="4"/><path d="M-28 24 Q0 44 28 24 Q0 30 -28 24Z" fill="#ff9f1c" stroke="#d97a00" stroke-width="4"/></g>`,
      hands: [[44, -150], [-48, -120]],
      inst: () => `<g transform="translate(28,-160) rotate(-14)"><g class="p-tpt">
          <rect x="0" y="-7" width="86" height="14" rx="5" ${GOLD}/>
          <path d="M18 7 Q18 26 40 26 H62 Q76 26 76 7" stroke="#c9a000" stroke-width="12" fill="none"/><path d="M18 7 Q18 26 40 26 H62 Q76 26 76 7" stroke="#ffd34d" stroke-width="7" fill="none"/>
          <g fill="#ffd34d" stroke="#c9a000" stroke-width="3"><rect x="28" y="-24" width="9" height="18" rx="2"/><rect x="42" y="-24" width="9" height="18" rx="2"/><rect x="56" y="-24" width="9" height="18" rx="2"/></g>
          <g transform="translate(84,0)"><g class="p-bell"><path d="M0 -8 L38 -32 L38 32 L0 8Z" ${GOLD}/><ellipse cx="38" rx="9" ry="32" fill="#fff0a6" stroke="#c9a000" stroke-width="4"/></g></g>
        </g></g>${hand(44, -150)}${hand(-48, -120)}`,
    },
    monkey: {
      word: 'Shake shake!', main: '#a8703f', dark: '#774b24', light: '#f0cfa0',
      ears: `<circle cx="-60" cy="0" r="24" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/><circle cx="60" cy="0" r="24" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>
        <circle cx="-60" cy="0" r="13" fill="var(--light)"/><circle cx="60" cy="0" r="13" fill="var(--light)"/>`,
      face: () => `<path d="M0 -24 Q-14 -40 -30 -30 Q-50 -16 -42 10 Q-34 44 0 46 Q34 44 42 10 Q50 -16 30 -30 Q14 -40 0 -24Z" fill="var(--light)"/>
        ${eyes(18, -10)}${cheeks(36, 16)}<g fill="#5e3a1a"><circle cx="-5" cy="10" r="3.5"/><circle cx="5" cy="10" r="3.5"/></g>${mouth(24, 13)}`,
      hands: [[-70, -130], [70, -130]],
      tail: `<path d="M-50 -40 Q-120 -30 -110 -100 Q-104 -130 -84 -120" stroke="var(--main)" stroke-width="13" fill="none" stroke-linecap="round"/>`,
      inst: () => [[-70, '#ff5c8a', '#ffe14d', -1], [70, '#5cb3ff', '#7ee06a', 1]].map(([x, c1, c2, sd], i) => `<g transform="translate(${x},-130)"><g class="p-${i ? 'r' : 'l'}">
          <path d="M0 0 L${sd * 8} -40" stroke="#8a5a32" stroke-width="7" stroke-linecap="round"/>
          <ellipse cx="${sd * 12}" cy="-62" rx="20" ry="24" fill="${c1}" stroke="rgba(0,0,0,.25)" stroke-width="3"/>
          <path d="M${sd * 12 - 18} -66 Q${sd * 12} -54 ${sd * 12 + 18} -66" stroke="${c2}" stroke-width="6" fill="none"/>
          <circle cx="${sd * 12 - 6}" cy="-74" r="4" fill="#fff" opacity=".7"/>${hand(0, 0)}</g></g>`).join(''),
    },
    mouse: {
      word: 'La la la!', main: '#c9c6d9', dark: '#8f8aa8', light: '#efeaf7',
      ears: `<circle cx="-46" cy="-48" r="32" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/><circle cx="46" cy="-48" r="32" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>
        <circle cx="-46" cy="-48" r="19" fill="#ffb8c8"/><circle cx="46" cy="-48" r="19" fill="#ffb8c8"/>`,
      face: () => `${eyes(20, -6)}${cheeks(36, 16)}<circle cy="12" r="8" fill="#ff7a96"/>
        <g stroke="var(--dark)" stroke-width="3" stroke-linecap="round"><path d="M-14 14 L-56 6 M-14 20 L-56 24 M14 14 L56 6 M14 20 L56 24"/></g>${mouth(26, 11)}`,
      hands: [[40, -128], [-72, -150]],
      tail: `<path d="M48 -30 Q120 -20 112 -80 Q106 -110 130 -118" stroke="#ffb8c8" stroke-width="7" fill="none" stroke-linecap="round"/>`,
      inst: () => `<g transform="translate(40,-128)"><g class="p-mic"><path d="M0 0 L-6 -30" stroke="#3a3a48" stroke-width="10" stroke-linecap="round"/>
          <circle cx="-8" cy="-40" r="14" fill="#b9c4d6" stroke="#6b7680" stroke-width="4"/><path d="M-18 -44 H2 M-18 -36 H2" stroke="#6b7680" stroke-width="2"/>${hand(0, 0)}</g></g>
        <g transform="translate(-72,-150)"><g class="p-l">${hand(0, 0)}</g></g>`,
    },
  };
  const TYPES = Object.keys(ANIMALS);

  function animalArt(type) {
    const A = ANIMALS[type];
    const shoulders = [[-46, -120], [46, -120]];
    const arms = A.hands.map(([hx, hy], i) => `<path d="M${shoulders[i][0]} ${shoulders[i][1]} L${hx} ${hy}" stroke="var(--dark)" stroke-width="22" stroke-linecap="round"/><path d="M${shoulders[i][0]} ${shoulders[i][1]} L${hx} ${hy}" stroke="var(--main)" stroke-width="15" stroke-linecap="round"/>`).join('');
    const bodyFill = A.wool ? '#ffffff' : 'var(--main)', bodyStroke = A.wool ? '#dcdce8' : 'var(--dark)';
    const wool = A.wool ? [[-54, -110], [-62, -70], [-50, -30], [54, -110], [62, -70], [50, -30], [0, -146], [-30, -140], [30, -140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="24" fill="#fff" stroke="#dcdce8" stroke-width="4"/>`).join('') : '';
    return `<ellipse cy="4" rx="80" ry="14" fill="#000" opacity=".14"/>
      ${A.tail || ''}
      <ellipse cx="-30" cy="-12" rx="26" ry="16" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>
      <ellipse cx="30" cy="-12" rx="26" ry="16" fill="var(--main)" stroke="var(--dark)" stroke-width="4"/>
      ${wool}<ellipse cy="-82" rx="64" ry="72" fill="${bodyFill}" stroke="${bodyStroke}" stroke-width="5"/>
      ${A.wool ? '' : '<ellipse cy="-70" rx="40" ry="46" fill="var(--light)" opacity=".8"/>'}
      ${arms}
      <g transform="translate(0,-182)"><g class="bd-head">${A.ears}<circle r="60" fill="var(--main)" stroke="var(--dark)" stroke-width="5"/>${A.face()}</g></g>
      <g class="bd-inst">${A.inst()}</g>`;
  }

  /* ---------- musicians: each is a draggable animal that sits on a seat or a stage spot ---------- */
  const musicians = [];
  function setPos(m) { m.el.setAttribute('transform', `translate(${m.x.toFixed(1)},${m.y.toFixed(1)}) scale(${m.scale.toFixed(3)})`); }
  function makeMusician(type, seat) {
    const A = ANIMALS[type];
    const g = el('g', { class: `bd-mus bd-${type} tap`, 'data-act': 'musician' }, bandG);
    g.style.setProperty('--main', A.main); g.style.setProperty('--dark', A.dark); g.style.setProperty('--light', A.light);
    const bob = el('g', { class: 'bd-bob' }, g);
    const a = el('g', { class: 'anim' }, bob);
    a.innerHTML = animalArt(type);
    const m = { type, el: g, bob, anim: a, seat, spot: -1, x: SEATS[seat].x, y: SEATS[seat].y, scale: SEAT_SCALE, held: false, locked: false, flip: 0, taps: 0 };
    m.part = cls => a.querySelector('.' + cls);
    g.__m = m;
    musicians.push(m);
    setPos(m);
    return m;
  }
  function sortBand() {
    [...musicians].sort((a, b) => a.y - b.y).forEach(m => { if (!m.held) bandG.appendChild(m.el); });
    musicians.filter(m => m.held).forEach(m => bandG.appendChild(m.el));
  }
  function shuffleLineup() {
    musicians.splice(0).forEach(m => m.el.remove());
    const pool = [...TYPES].sort(() => Math.random() - 0.5).slice(0, SEATS.length);
    pool.forEach((t, i) => makeMusician(t, i));
    sortBand();
  }
  const onStage = () => musicians.filter(m => m.spot >= 0 && !m.held);

  /* spots on the stage: a glowing ring when empty, a colored spotlight when someone plays */
  SPOTS.forEach((S, i) => {
    S.ring = el('g', { transform: `translate(${S.x},${S.y})`, class: 'bd-spot' }, spotsG);
    S.ringIn = el('g', {}, S.ring);
    el('ellipse', { rx: 66, ry: 18, fill: '#fff6c2', opacity: 0.55 }, S.ringIn);
    el('ellipse', { rx: 66, ry: 18, fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-dasharray': '10 8' }, S.ringIn);
    S.cone = el('path', { d: `M${S.x - 22} 150 L${S.x + 22} 150 L${S.x + 86} ${S.y} L${S.x - 86} ${S.y}Z`, fill: '#fff', opacity: 0 }, conesG);
  });
  function lightSpot(S, color) {
    S.cone.setAttribute('fill', '#fff6c2');
    S.cone.style.transition = 'opacity .4s';
    S.cone.style.opacity = color ? '0.5' : '0';
    S.ring.style.opacity = color ? '0' : '1';
  }

  /* string lights: each bulb is a note, tap or swipe across them */
  const BULB_NOTES = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
  const BULB_COLORS = ['#ff5c6c', '#ffa53b', '#ffe14d', '#7ee06a', '#5cb3ff', '#b98bff'];
  const bulbs = [];
  {
    const wireY = x => 82 + 50 * (1 - Math.pow((x - 800) / 700, 2));
    el('path', { d: `M100 ${wireY(100)} Q800 ${2 * wireY(800) - wireY(100)} 1500 ${wireY(1500)}`, stroke: '#3a2f5a', 'stroke-width': 4, fill: 'none' }, lightsG);
    BULB_NOTES.forEach((n, i) => {
      const x = 200 + i * 120, y = wireY(x) + 18;
      const g = el('g', { transform: `translate(${x},${y})`, class: 'tap bd-bulb', 'data-act': 'bulb', 'data-i': i }, lightsG);
      const inner = el('g', {}, g);
      el('circle', { r: 46, fill: 'transparent' }, inner);
      el('rect', { x: -8, y: -20, width: 16, height: 12, rx: 3, fill: '#3a2f5a' }, inner);
      const glow = el('circle', { cy: 6, r: 26, fill: BULB_COLORS[i % 6], opacity: 0.3, class: 'bd-bglow' }, inner);
      const bulb = el('path', { d: 'M0 -10 Q16 -6 14 10 Q12 24 0 26 Q-12 24 -14 10 Q-16 -6 0 -10Z', fill: BULB_COLORS[i % 6], stroke: 'rgba(0,0,0,.25)', 'stroke-width': 3 }, inner);
      bulbs.push({ x, y, g, inner, glow, bulb, c: i % 6, i });
    });
  }
  function ringBulb(B) {
    const t = Sound.time();
    if (t != null) Sound.inst('xylo', t + 0.01, BULB_NOTES[B.i], 0.9);
    B.c = (B.c + 1) % 6;
    B.bulb.setAttribute('fill', BULB_COLORS[B.c]); B.glow.setAttribute('fill', BULB_COLORS[B.c]);
    anim(B.inner, [{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(1.35) rotate(-12deg)' }, { transform: 'scale(1) rotate(6deg)' }, { transform: 'scale(1) rotate(0)' }], 450);
    anim(B.glow, [{ opacity: 1, transform: 'scale(1.6)' }, { opacity: 0.3, transform: 'scale(1)' }], 600);
    if (Math.random() < 0.5) noteFx(B.x, B.y + 30, BULB_COLORS[B.c]);
  }

  /* ---------- little effects ---------- */
  const NOTE_D = ['M-8 6 a9 7 -20 1 0 0.1 0 M0 4 V-30 Q10 -24 16 -14 Q10 -20 2 -20', 'M-16 8 a8 6 -20 1 0 0.1 0 M16 2 a8 6 -20 1 0 0.1 0 M-8 6 V-26 L24 -32 V0 M-8 -18 L24 -24'];
  function noteFx(x, y, color) {
    const g = el('g', { transform: `translate(${x},${y})` }, layer.fx);
    const p = el('path', { d: pick(NOTE_D), fill: color, stroke: color, 'stroke-width': 4, 'stroke-linejoin': 'round' }, g);
    const dx = rand(-50, 50);
    const a = anim(p, [
      { transform: 'translate(0,0) scale(.4)', opacity: 0 },
      { transform: `translate(${dx * 0.4}px,-40px) scale(1.1) rotate(-10deg)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${dx}px,-150px) scale(1) rotate(12deg)`, opacity: 0 },
    ], 1300, { easing: 'ease-out' });
    if (a) a.onfinish = () => g.remove(); else setTimeout(() => g.remove(), 1300);
  }
  const at = (t, fn) => { const now = Sound.time(); setTimeout(fn, Math.max(0, ((t - (now == null ? t : now)) * 1000))); };
  const pulse = (n, s = 1.15, d = 180) => anim(n, [{ transform: 'scale(1)' }, { transform: `scale(${s})` }, { transform: 'scale(1)' }], d);
  const swing = (n, deg, d = 160) => anim(n, [{ transform: 'rotate(0)' }, { transform: `rotate(${deg}deg)` }, { transform: 'rotate(0)' }], d);
  function mouthOpen(m, ms) {
    m.anim.classList.add('open');
    clearTimeout(m.mouthT);
    m.mouthT = setTimeout(() => m.anim.classList.remove('open'), ms);
  }
  function headPos(m) { return { x: m.x, y: m.y - 182 * m.scale }; }

  /* what each animal plays on each step, and how it moves when it plays */
  const PARTS = {
    pig(s, t, m) {
      const p = s % 16, bar = s >> 4;
      if (s === 0) { Sound.inst('crash', t); at(t, () => swing(m.part('p-cym'), 14, 300)); }
      if (p === 0 || p === 8 || (bar === 2 && p === 10)) { Sound.inst('kick', t); at(t, () => { pulse(m.part('p-drum'), 1.1); swing(m.part('p-r'), 16); }); }
      if (bar === 3 && p >= 12) { Sound.inst('snare', t, 0.5 + (p - 12) * 0.15); at(t, () => swing(m.part(p % 2 ? 'p-r' : 'p-l'), p % 2 ? 22 : -28, 120)); }
      else if (p === 4 || p === 12) { Sound.inst('snare', t); at(t, () => { swing(m.part('p-l'), -30); pulse(m.part('p-snare'), 1.12); noteFx(m.x - 50, m.y - 200 * m.scale, '#ff5c8a'); }); }
      if (p % 2 === 0) Sound.inst('hat', t, p % 4 === 0 ? 1 : 0.6);
    },
    bear(s, t, m) {
      const p = s % 16, C = CHORDS[s >> 4];
      const n = p === 0 ? C.root : p === 8 ? C.fifth : p === 12 ? C.root : p === 6 && (s >> 4) % 2 ? C.root + 12 : null;
      if (n == null) return;
      Sound.inst('tuba', t, n, stepDur() * (p === 0 ? 3 : 2));
      at(t, () => { pulse(m.part('p-bell'), 1.22, 220); pulse(m.part('p-tuba'), 1.04, 220); if (p === 0) noteFx(m.x - 50 * m.scale, m.y - 300 * m.scale, '#ffd34d'); });
    },
    cat(s, t, m) {
      const n = XYLO[s];
      if (n == null) return;
      Sound.inst('xylo', t, n);
      const bar = clamp(Math.round((n - 69) / 3), 0, 5), side = bar < 3 ? 'p-l' : 'p-r';
      at(t, () => { swing(m.part(side), side === 'p-l' ? 18 : -18, 140); anim(m.part('p-bar' + bar), [{ transform: 'translateY(0)' }, { transform: 'translateY(5px)' }, { transform: 'translateY(0)' }], 160); if (s % 4 === 0) noteFx(m.x, m.y - 150 * m.scale, RAINBOW[bar]); });
    },
    sheep(s, t, m) {
      const p = s % 16, C = CHORDS[s >> 4];
      if (p !== 4 && p !== 12 && p !== 10 && p !== 0) return;
      Sound.inst('strum', t, p === 0 ? [C.root + 12].concat(C.tri) : C.tri, p === 10 ? 0.55 : 1);
      at(t, () => { swing(m.part('p-strum'), 28, 200); anim(m.part('p-gtr'), [{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(0)' }], 200); if (p === 4) noteFx(m.x + 40, m.y - 160 * m.scale, '#ff7a3c'); });
    },
    duck(s, t, m) {
      const n = TRUMPET[s];
      if (!n) return;
      Sound.inst('trumpet', t, n[0], stepDur() * n[1] * 0.9);
      at(t, () => { pulse(m.part('p-bell'), 1.3, 200); mouthOpen(m, stepDur() * n[1] * 1000); if (n[1] > 1) noteFx(m.x + 120 * m.scale, m.y - 190 * m.scale, '#ffd34d'); });
    },
    monkey(s, t, m) {
      const p = s % 16;
      if (p % 2 && p < 14) return;
      Sound.inst('shaker', t, p % 4 === 2 ? 1 : 0.55);
      if (p % 4 === 2 || p >= 14) at(t, () => { const r = (p >> 1) % 2 ? 'p-r' : 'p-l'; swing(m.part(r), r === 'p-r' ? 20 : -20, 150); });
    },
    mouse(s, t, m) {
      const n = SING[s];
      if (n == null) return;
      const d = stepDur() * 6;
      Sound.inst('sing', t, n, d);
      at(t, () => { mouthOpen(m, d * 1000); anim(m.part('bd-head'), [{ transform: 'rotate(0)' }, { transform: `rotate(${s % 16 ? 8 : -8}deg)` }, { transform: 'rotate(0)' }], d * 1000, { easing: 'ease-in-out' }); noteFx(m.x + 10, m.y - 260 * m.scale, '#b98bff'); });
    },
  };

  /* solos: tap a musician on the stage */
  const SOLO = {
    pig(t, m) {
      [55, 52, 48, 43].forEach((n, i) => { Sound.inst('tom', t + i * 0.09, n); at(t + i * 0.09, () => swing(m.part(i % 2 ? 'p-r' : 'p-l'), i % 2 ? 26 : -30, 100)); });
      Sound.inst('kick', t + 0.36); Sound.inst('crash', t + 0.36); at(t + 0.36, () => { swing(m.part('p-cym'), 20, 400); pulse(m.part('p-drum'), 1.18, 260); });
    },
    bear(t, m) { Sound.inst('tuba', t, 36, 0.8); Sound.inst('tuba', t, 48, 0.8); at(t, () => { pulse(m.part('p-bell'), 1.5, 600); const b = headPos(m); rings(b.x - 50 * m.scale, b.y - 60 * m.scale, ['#ffd34d', '#fff0a6'], { scale: 5 }); }); },
    cat(t, m) { [72, 74, 76, 79, 81, 84, 86, 88, 91, 96].forEach((n, i) => { Sound.inst('xylo', t + i * 0.05, n, 0.8); at(t + i * 0.05, () => anim(m.part('p-bar' + Math.min(5, i >> 1)), [{ transform: 'translateY(0)' }, { transform: 'translateY(6px)' }, { transform: 'translateY(0)' }], 140)); }); },
    sheep(t, m) { const C = CHORDS[curStep >> 4]; [0, 0.12, 0.24, 0.36].forEach((d, i) => { Sound.inst('strum', t + d, i === 3 ? [C.root + 12, ...C.tri, C.tri[0] + 12] : C.tri, 1); at(t + d, () => swing(m.part('p-strum'), 30, 110)); }); },
    duck(t, m) { [[67, 0.12], [72, 0.12], [76, 0.12], [79, 0.5]].forEach(([n, d], i) => { Sound.inst('trumpet', t + i * 0.13, n, d); at(t + i * 0.13, () => { pulse(m.part('p-bell'), 1.35, 150); mouthOpen(m, 200); }); }); },
    monkey(t, m) { for (let i = 0; i < 12; i++) { Sound.inst('shaker', t + i * 0.055, 1); at(t + i * 0.055, () => swing(m.part(i % 2 ? 'p-r' : 'p-l'), i % 2 ? 24 : -24, 70)); } },
    mouse(t, m) { Sound.inst('sing', t, 84, 0.9); Sound.inst('sing', t + 0.02, 79, 0.9); at(t, () => mouthOpen(m, 1000)); },
  };

  /* ---------- the beat clock: notes are scheduled a little ahead on the audio clock ---------- */
  let curStep = 0, curStepSched = 0, nextT = 0, party = false;
  function playStep(s, t) {
    const band = onStage();
    band.forEach(m => { try { PARTS[m.type](s, t, m); } catch (e) { console.error(e); } });
    if (s % 4 === 0) {
      const big = party ? 26 : tempo === 'fast' ? 18 : 10;
      at(t, () => {
        curStep = s;
        if (band.length) {
          band.forEach(m => anim(m.bob, [{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${-big}px) rotate(${tempo === 'slow' ? (s % 8 ? 4 : -4) : 0}deg)` }, { transform: 'translateY(0) rotate(0)' }], stepDur() * 3500, { easing: 'ease-out' }));
          musicians.filter(m => m.spot < 0 && !m.held && !m.locked).forEach(m => anim(m.part('bd-head'), [{ transform: 'rotate(0)' }, { transform: `rotate(${s % 8 ? 6 : -6}deg)` }, { transform: 'rotate(0)' }], stepDur() * 3500));
          anim(lionArm, [{ transform: 'rotate(0)' }, { transform: `rotate(${s % 8 ? 22 : -18}deg)` }, { transform: 'rotate(0)' }], stepDur() * 3800, { easing: 'ease-in-out' });
          if (party) anim(lionAnim, [{ transform: 'translateY(0)' }, { transform: 'translateY(-22px) scale(1.03,.97)' }, { transform: 'translateY(0)' }], stepDur() * 3500);
        }
      });
    }
    if (party && s % 16 === 0) at(t, () => {
      const vb = visibleBox(40);
      for (let i = 0; i < 3; i++) sparkles(rand(vb.x0 + 100, vb.x1 - 100), rand(vb.y0 + 40, 260), { n: 10, colors: RAINBOW, shape: 'bit', spread: 160, size: 14, dur: 1500 });
      if (s === 32) anim(lionAnim, [{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg) translateY(-30px)' }, { transform: 'rotate(8deg) translateY(-10px)' }, { transform: 'rotate(0)' }], 700);
    });
  }
  setInterval(() => {
    if (App.current !== 'band') return;
    const now = Sound.time();
    if (now == null) return;
    if (nextT < now) nextT = now + 0.06;
    while (nextT < now + 0.16) {
      playStep(curStepSched, nextT);
      nextT += stepDur();
      curStepSched = (curStepSched + 1) % 64;
    }
  }, 30);

  /* ---------- joining and leaving the stage ---------- */
  const LINES = {
    first: ['Yay! Let\'s make music!', 'One musician! Who\'s next?'],
    more: ['Sounds great!', 'Rock and roll!', 'More friends!', 'What a band!'],
    party: ['Everybody dance!', 'The whole band! Party time!'],
  };
  let lastLine = 0;
  function sayLion(lines, force) {
    if (!force && performance.now() - lastLine < 2500) return;
    lastLine = performance.now();
    talk('lion', SAY.x, SAY.y, Array.isArray(lines) ? pick(lines) : lines, { pitch: 1.2, rate: 1.05 });
    lionTalk(900);
  }
  function lionTalk(ms) {
    lion.classList.add('open');
    clearTimeout(lionTalk.t);
    lionTalk.t = setTimeout(() => lion.classList.remove('open'), ms);
  }
  async function moveTo(m, x, y, scale, hop = 120) {
    m.locked = true;
    const x0 = m.x, y0 = m.y, s0 = m.scale;
    await tween(420, t => { m.x = lerp(x0, x, t); m.y = lerp(y0, y, t) - Math.sin(Math.PI * t) * hop; m.scale = lerp(s0, scale, t); setPos(m); });
    m.locked = false;
    sortBand();
    anim(m.anim, [{ transform: 'scale(1,1)' }, { transform: 'scale(1.15,.85)' }, { transform: 'scale(.95,1.05)' }, { transform: 'scale(1,1)' }], 320);
  }
  function joinStage(m, i) {
    const S = SPOTS[i];
    if (m.spot >= 0 && SPOTS[m.spot].m === m) { SPOTS[m.spot].m = null; lightSpot(SPOTS[m.spot], null); }
    S.m = m; m.spot = i;
    const n = SPOTS.filter(s => s.m).length;
    Sound.play('hop');
    moveTo(m, S.x, S.y, STAGE_SCALE, 90).then(() => {
      lightSpot(S, ANIMALS[m.type].main);
      sparkles(S.x, S.y - 100, { n: 10, colors: [ANIMALS[m.type].main, '#fff', '#ffe14d'], spread: 110 });
      Sound.play('sparkle');
      checkParty();
    });
    if (n === 1) sayLion(LINES.first, true);
    else if (n < SPOTS.length) sayLion(LINES.more);
  }
  function leaveStage(m, hop) {
    if (m.spot >= 0 && SPOTS[m.spot].m === m) { lightSpot(SPOTS[m.spot], null); SPOTS[m.spot].m = null; }
    m.spot = -1;
    m.anim.classList.remove('open');
    checkParty();
    return moveTo(m, SEATS[m.seat].x, SEATS[m.seat].y, SEAT_SCALE, hop == null ? 100 : hop);
  }
  function checkParty() {
    const full = SPOTS.every(S => S.m && !S.m.held);
    if (full === party) return;
    party = full;
    svg.classList.toggle('party', party);
    musicians.forEach(m => m.anim.classList.toggle('cool', party));
    const y0 = party ? -160 : 190, y1 = party ? 190 : -160;
    tween(900, t => disco.setAttribute('transform', `translate(930,${lerp(y0, y1, 1 - Math.pow(1 - t, 3)).toFixed(1)})`));
    if (party) {
      Sound.play('crowd'); Sound.play('cheer');
      sayLion(LINES.party, true);
      lion.classList.add('giggle');
      setTimeout(() => lion.classList.remove('giggle'), 2500);
    }
  }

  /* ---------- the lion: tap to change the beat, tap his mane to roar ---------- */
  let maneTaps = 0;
  function setTempo(t) {
    tempo = t;
    svg.classList.toggle('sleepy', t === 'slow');
    svg.classList.toggle('fast', t === 'fast');
    lion.classList.toggle('sleepy', t === 'slow');
  }
  function tapLion() {
    if (!onStage().length) {
      Sound.play('roar');
      anim(lionAnim, [{ transform: 'translateY(0)' }, { transform: 'translateY(-26px)' }, { transform: 'translateY(0)' }], 400);
      sayLion(['Drag a friend onto the stage!', 'Who wants to play?'], true);
      hintShow();
      return;
    }
    const next = { normal: 'fast', fast: 'slow', slow: 'normal' }[tempo];
    setTempo(next);
    Sound.play(next === 'slow' ? 'night' : next === 'fast' ? 'whirr' : 'day');
    anim(lionArm, [{ transform: 'rotate(0)' }, { transform: 'rotate(-200deg)' }, { transform: 'rotate(-360deg)' }], 600, { easing: 'ease-in-out' });
    sayLion(next === 'fast' ? ['Faster!', 'Super fast!'] : next === 'slow' ? ['Nice and slow...', 'Sleepy song...'] : ['Just right!', 'Back to the beat!'], true);
    onStage().forEach((m, i) => setTimeout(() => anim(m.anim, [{ transform: 'translateY(0)' }, { transform: 'translateY(-40px) rotate(-6deg)' }, { transform: 'translateY(0)' }], 400), i * 70));
  }
  function tapMane() {
    maneTaps++;
    const big = maneTaps % 4 === 0;
    Sound.play(big ? 'bigroar' : 'roar');
    lionTalk(big ? 1000 : 500);
    anim(lionMane, [{ transform: 'scale(1) rotate(0)' }, { transform: `scale(${big ? 1.3 : 1.12}) rotate(${big ? 20 : 8}deg)` }, { transform: 'scale(1) rotate(0)' }], big ? 900 : 450);
    anim(lionHead, [{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], 500);
    if (big) {
      rings(SAY.x, 800 - 318 * 0.8, ['#ff9a2e', '#ffd34d', '#fff'], { scale: 8 });
      musicians.forEach((m, i) => setTimeout(() => {
        anim(m.anim, [{ transform: 'translateY(0)' }, { transform: 'translateY(-70px) scale(1.05,.95)' }, { transform: 'translateY(0)' }], 500);
        mouthOpen(m, 400);
      }, 120 + i * 60));
      setTimeout(() => Sound.play('squeak', 3), 300);
    }
  }

  /* curtains: a drum roll and a big ta-da */
  async function tapCurtain() {
    if (tapCurtain.busy) return;
    tapCurtain.busy = true;
    Sound.play('drumroll');
    ['#bd-curtL', '#bd-curtR'].forEach((id, i) => anim($(id + ' .anim'), [{ transform: 'scaleX(1)' }, { transform: 'scaleX(.55)' }, { transform: 'scaleX(1.08)' }, { transform: 'scaleX(1)' }], 1100, { easing: 'ease-in-out' }));
    musicians.forEach(m => anim(m.anim, [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ transform: `translateX(${k % 2 ? 3 : -3}px)` })), 800));
    await K.wait(860);
    const vb = visibleBox(60);
    sparkles((vb.x0 + vb.x1) / 2 + 130, 300, { n: 24, colors: RAINBOW, shape: 'bit', spread: 380, size: 16, dur: 1400 });
    musicians.forEach((m, i) => setTimeout(() => anim(m.anim, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-50px) rotate(-10deg)' }, { transform: 'translateY(0) rotate(0)' }], 450), i * 60));
    if (Math.random() < 0.6) sayLion(['Ta-da!', 'Hooray!'], true);
    tapCurtain.busy = false;
  }

  /* seated animals: a tap shows off their sound and a see-through copy shows where to go */
  function tapSeated(m) {
    const A = ANIMALS[m.type], t = Sound.time();
    if (t != null) SOLO[m.type](t + 0.02, m);
    anim(m.anim, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-40px) rotate(-8deg)' }, { transform: 'translateY(0) rotate(6deg)' }, { transform: 'translateY(0) rotate(0)' }], 550);
    mouthOpen(m, 500);
    const h = headPos(m);
    talk('mus', h.x, h.y - 70, A.word, { pitch: 1.6 });
    const free = SPOTS.map((S, i) => [S, i]).filter(([S]) => !S.m);
    if (free.length) setTimeout(() => ghostTo(m, pick(free)[0]), 600);
  }
  function ghostTo(m, S) {
    const g = m.el.cloneNode(true);
    g.removeAttribute('data-act'); g.setAttribute('pointer-events', 'none'); g.setAttribute('opacity', '0');
    layer.fx.appendChild(g);
    const x0 = m.x, y0 = m.y;
    pulse(S.ringIn, 1.3, 500);
    return tween(1100, t => {
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      g.setAttribute('transform', `translate(${lerp(x0, S.x, e).toFixed(1)},${(lerp(y0, S.y, e) - Math.sin(Math.PI * e) * 80).toFixed(1)}) scale(${lerp(SEAT_SCALE, STAGE_SCALE, e).toFixed(3)})`);
      g.setAttribute('opacity', (Math.sin(Math.PI * t) * 0.5).toFixed(2));
    }).then(() => g.remove());
  }
  function tapOnStage(m) {
    m.taps++;
    const t = Sound.time();
    if (t != null) SOLO[m.type](t + 0.02, m);
    const S = SPOTS[m.spot];
    anim(m.anim, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-60px) rotate(-12deg) scale(1.05)' }, { transform: 'translateY(-60px) rotate(12deg) scale(1.05)' }, { transform: 'translateY(0) rotate(0)' }], 650);
    sparkles(S.x, S.y - 220, { n: 8, colors: [ANIMALS[m.type].main, '#fff', '#ffe14d'], spread: 100 });
    for (let i = 0; i < 3; i++) setTimeout(() => noteFx(S.x + rand(-40, 40), S.y - 200, pick(RAINBOW)), i * 120);
    anim(S.cone, [{ opacity: 0.5 }, { opacity: 0.9 }, { opacity: 0.5 }], 600);
  }

  /* ---------- input ---------- */
  let drag = null, lastInput = performance.now(), hints = 0;
  const capture = e => { try { svg.setPointerCapture(e.pointerId); } catch (err) {} };
  const bulbAt = p => bulbs.find(B => Math.hypot(B.x - p.x, B.y + 6 - p.y) < 50);

  svg.addEventListener('pointerdown', e => {
    lastInput = performance.now(); hints = 0;
    if (drag && e.isPrimary && drag.id !== e.pointerId) endDrag({ pointerId: drag.id, cancel: true });
    if (drag) return;
    const hit = e.target.closest('[data-act]');
    if (!hit) return;
    const act = hit.dataset.act;
    const p = toSvg(e.clientX, e.clientY);
    if (act === 'musician') {
      const m = hit.__m;
      if (!m || m.locked || m.held) return;
      e.preventDefault(); capture(e);
      drag = { kind: 'mus', id: e.pointerId, m, ox: p.x - m.x, oy: p.y - m.y, cx: e.clientX, cy: e.clientY, moved: false };
      return;
    }
    if (act === 'bulb') {
      capture(e);
      const B = bulbs[+hit.dataset.i];
      ringBulb(B);
      drag = { kind: 'bulbs', id: e.pointerId, last: B };
      return;
    }
    if (act === 'lion-head') tapMane();
    else if (act === 'lion') tapLion();
    else if (act === 'curtain') tapCurtain();
  });

  svg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    lastInput = performance.now();
    const p = toSvg(e.clientX, e.clientY);
    if (drag.kind === 'bulbs') {
      const B = bulbAt(p);
      if (B && B !== drag.last) ringBulb(B);
      drag.last = B || drag.last;
      return;
    }
    const m = drag.m;
    if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) > 12) {
      drag.moved = true;
      m.held = true;
      m.el.classList.add('held');
      if (m.spot >= 0) { lightSpot(SPOTS[m.spot], null); SPOTS[m.spot].m = null; m.spot = -1; m.anim.classList.remove('open'); checkParty(); }
      sortBand();
      Sound.play('pop');
      svg.classList.add('dragging');
    }
    if (!drag.moved) return;
    const vb = visibleBox(30);
    m.x = clamp(p.x - drag.ox, vb.x0 + 40, vb.x1 - 40);
    m.y = clamp(p.y - drag.oy, vb.y0 + 200, vb.y1 + 10);
    m.scale = lerp(m.scale, 0.86, 0.3);
    setPos(m);
    const S = spotFor(m);
    SPOTS.forEach(o => o.ring.classList.toggle('bd-target', o === S));
  });

  // where a dropped musician lands: any spot it's over, or the nearest free one if it's on the stage
  function spotFor(m) {
    if (m.y > 700 || m.x < 430 || m.x > 1430) return null;
    let best = null, bd = 1e9;
    SPOTS.forEach(S => {
      const d = Math.abs(S.x - m.x) + (S.m ? 140 : 0);
      if (d < bd) { bd = d; best = S; }
    });
    return best;
  }

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.kind === 'bulbs') return;
    const m = d.m;
    svg.classList.remove('dragging');
    SPOTS.forEach(o => o.ring.classList.remove('bd-target'));
    if (!d.moved) {
      if (e.cancel) return;
      if (m.spot >= 0) tapOnStage(m); else tapSeated(m);
      return;
    }
    m.held = false;
    m.el.classList.remove('held');
    const S = e.cancel ? null : spotFor(m);
    if (!S) { leaveStage(m, 60).then(() => Sound.play('land')); return; }
    const i = SPOTS.indexOf(S);
    if (S.m && S.m !== m) {
      // swap: whoever was there goes back to their seat
      const other = S.m;
      lightSpot(S, null); S.m = null; other.spot = -1;
      Sound.play('boing');
      leaveStage(other, 140);
    }
    joinStage(m, i);
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', e => endDrag({ pointerId: e.pointerId, cancel: true }));

  /* ---------- gentle hints when nothing happens ---------- */
  function hintShow() {
    const seated = musicians.filter(m => m.spot < 0 && !m.locked && !m.held);
    const free = SPOTS.filter(S => !S.m);
    if (!seated.length || !free.length) return false;
    const m = pick(seated);
    anim(m.anim, [{ transform: 'translateY(0)' }, { transform: 'translateY(-36px) rotate(-8deg)' }, { transform: 'translateY(0)' }, { transform: 'translateY(-18px)' }, { transform: 'translateY(0)' }], 700);
    Sound.play('boing');
    free.forEach(S => pulse(S.ringIn, 1.25, 700));
    setTimeout(() => ghostTo(m, free[0]), 500);
    return true;
  }
  setInterval(() => {
    if (App.current !== 'band') return;
    // blinking
    const m = pick(musicians);
    if (m && Math.random() < 0.5) m.el.querySelectorAll('.eye').forEach(e => anim(e, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)' }, { transform: 'scaleY(1)' }], 220));
    if (Math.random() < 0.3) lion.querySelectorAll('.eye').forEach(e => anim(e, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)' }, { transform: 'scaleY(1)' }], 220));
  }, 1700);
  setInterval(() => {
    if (App.current !== 'band' || performance.now() - lastInput < 10000 || hints >= 3 || drag) return;
    lastInput = performance.now(); hints++;
    if (!hintShow()) {
      Sound.play('roar');
      anim(lionArm, [{ transform: 'rotate(0)' }, { transform: 'rotate(-40deg)' }, { transform: 'rotate(20deg)' }, { transform: 'rotate(0)' }], 800);
      if (!party) return;
      const pm = pick(onStage());
      if (pm) tapOnStage(pm);
    }
  }, 1000);

  shuffleLineup();

  App.register({
    id: 'band',
    screen: svg,
    enter() {
      lastInput = performance.now(); hints = 0;
      Sound.setMood('band');
      nextT = 0;
      if (!onStage().length) shuffleLineup();
      setTimeout(() => sayLion(onStage().length ? ['Welcome back to the show!', 'The band is playing!'] : ['Hello! Drag a friend onto the stage!', 'Let\'s start a band!'], true), 500);
    },
    leave() { if (drag) endDrag({ pointerId: drag.id, cancel: true }); },
    clear() {
      musicians.forEach(m => { if (m.spot >= 0) leaveStage(m); });
      setTempo('normal');
    },
  });

  // a tiny hook so automated play-tests can drive the game
  window.__band = { musicians, SPOTS, joinStage, leaveStage, tapLion, tapMane, tapCurtain, tapOnStage, tapSeated, ringBulb, bulbs, shuffleLineup, get party() { return party; }, get tempo() { return tempo; } };
})();
