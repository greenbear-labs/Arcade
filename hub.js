// The Bear's Den: builds a cabinet per game, runs little attract-mode loops on
// their screens, and drops a coin before sending you into a game.
(function () {
  const W = 240, H = 180;
  // Newest games first. Reversing before the (stable) sort puts same-day games newest first too.
  const games = window.ARCADE_GAMES.slice().reverse()
    .sort((a, b) => (b.added || "").localeCompare(a.added || ""));
  const grid = document.getElementById("cabinets");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  function cabinet(game) {
    const soon = !game;
    const a = el(soon ? "div" : "a", soon ? "cab soon" : "cab");
    if (!soon) {
      a.href = game.url || `games/${game.slug}/index.html`;
      a.style.setProperty("--c", game.color);
      a.setAttribute("aria-label", `Play ${game.title}. ${game.tagline}`);
    } else {
      a.setAttribute("aria-label", "Coming soon: a new cabinet is on the way");
    }

    a.append(el("div", "cab-marquee", soon ? "Coming Soon" : game.title));

    const body = el("div", "cab-body");
    const screen = el("div", "cab-screen");
    const canvas = document.createElement("canvas");
    screen.append(canvas, el("div", "insert", soon ? "NEXT GAME LOADING" : "INSERT COIN"));
    body.append(screen, el("p", "cab-tag", soon ? "The bear is wiring up another cabinet. Check back soon." : game.tagline));
    a.append(body);

    const deck = el("div", "cab-deck");
    const btns = el("div", "btns");
    btns.append(el("i"), el("i"));
    deck.append(el("div", "stick"), btns);
    a.append(deck);

    const base = el("div", "cab-base");
    const door = el("div", "coin-door");
    door.append(el("span", "slot"), el("span", "slot"));
    const meta = el("div", "meta");
    if (!soon) {
      if (game.meta) {
        meta.innerHTML = `${game.controls.toUpperCase()}<br><b></b>`;
        meta.querySelector("b").textContent = game.meta;
      } else {
        meta.innerHTML = `${game.controls.toUpperCase()}<br>BEST <b></b>`;
        meta.querySelector("b").textContent = Arcade.best(game.slug);
      }
    } else {
      meta.textContent = "OUT OF ORDER";
    }
    base.append(door, meta);
    a.append(base);

    if (!soon) a.addEventListener("click", (e) => insertCoin(e, a, door));
    return { node: a, canvas, slug: soon ? "soon" : game.slug };
  }

  // Coin drop, then navigate. Modified clicks (new tab etc.) go straight through.
  function insertCoin(e, cab, door) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const tokens = Arcade.store.get("gba:tokens", 0) + 1;
    Arcade.store.set("gba:tokens", tokens);
    Arcade.sfx("coin");
    const coin = el("span", "coin");
    const slot = door.querySelector(".slot");
    coin.style.left = `${slot.offsetLeft + 2}px`;
    coin.style.top = `${door.parentElement.offsetTop + slot.offsetTop + 4}px`;
    cab.append(coin);
    setTimeout(() => { window.location.href = cab.href; }, reduceMotion ? 0 : 480);
  }

  // ---- attract-mode loops, one per game ----
  const attract = {
    "honey-dash"(ctx, t) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1c2b3f"); sky.addColorStop(1, "#f08a3c");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#2f6a1c"; ctx.fillRect(0, 140, W, 40);
      ctx.fillStyle = "#6cc63a"; ctx.fillRect(0, 140, W, 6);
      const speed = 70, period = 150;
      const off = (t * speed) % period;
      // hives
      for (let i = 0; i < 3; i++) {
        const x = i * period - off + 120;
        drawHive(ctx, x, 140, 16);
      }
      // bear hops over each hive
      const phase = ((t * speed) % period) / period;
      const jump = Math.max(0, Math.sin(phase * Math.PI * 2 - .9));
      Arcade.drawBear(ctx, 60, 118 - jump * 52, 18, { mouth: jump > .2 ? "open" : "grin" });
      // honey jar
      const hx = W - ((t * speed + 60) % (W + 40)) + 20;
      drawHoney(ctx, hx, 60);
    },
    "whack-a-raccoon"(ctx, t) {
      ctx.fillStyle = "#16210f"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1d2b14";
      for (let i = 0; i < 12; i++) ctx.fillRect((i * 37) % W, (i * 53) % H, 18, 3);
      const holes = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) holes.push([45 + c * 75, 45 + r * 52]);
      const active = Math.floor(t * 1.6) % 9;
      const order = [4, 0, 8, 2, 6, 1, 7, 3, 5];
      holes.forEach(([x, y], i) => {
        const up = order[active] === i ? Math.sin(((t * 1.6) % 1) * Math.PI) : 0;
        drawCan(ctx, x, y, 18, up, false);
      });
    },
    "berry-snake"(ctx, t) {
      ctx.fillStyle = "#0e1a0b"; ctx.fillRect(0, 0, W, H);
      const cell = 12;
      ctx.fillStyle = "#132310";
      for (let x = 0; x < W; x += cell) for (let y = 0; y < H; y += cell) if (((x + y) / cell) % 2 === 0) ctx.fillRect(x, y, cell, cell);
      // a snake looping around a rectangle path
      const path = [];
      for (let x = 2; x < 17; x++) path.push([x, 3]);
      for (let y = 3; y < 12; y++) path.push([17, y]);
      for (let x = 17; x > 2; x--) path.push([x, 12]);
      for (let y = 12; y > 3; y--) path.push([2, y]);
      const head = Math.floor(t * 9) % path.length;
      const len = 10 + (Math.floor(t / 4) % 6);
      for (let i = len; i >= 0; i--) {
        const [x, y] = path[(head - i + path.length * 4) % path.length];
        ctx.fillStyle = i === 0 ? "#a4ec6a" : i % 2 ? "#6cc63a" : "#58b02c";
        Arcade.roundRect(ctx, x * cell + 1, y * cell + 1, cell - 2, cell - 2, 3); ctx.fill();
      }
      const [hx, hy] = path[head];
      ctx.fillStyle = "#e63b2e"; ctx.fillRect(hx * cell + 1, hy * cell + 2, cell - 2, 3);
      for (const [bx, by] of [[9, 7], [13, 9], [6, 9]]) drawBerry(ctx, bx * cell + cell / 2, by * cell + cell / 2, 5);
    },
    "chow-pow"(ctx, t) {
      // Spicy Punch jabs a Ravioli ghost down a night street; every third punch knocks it back.
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1b1030"); sky.addColorStop(1, "#4a1d3f");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff3c4"; ctx.beginPath(); ctx.arc(196, 30, 13, 0, Math.PI * 2); ctx.fill();
      const pan = (t * 18) % 60;
      ctx.fillStyle = "#24163a";
      for (let i = -1; i < 6; i++) ctx.fillRect(i * 60 - pan, 62 + (i * 29 % 3) * 10, 50, 90);
      ctx.fillStyle = "#3a2a20"; ctx.fillRect(0, 138, W, 42);
      ctx.fillStyle = "#5a4030"; ctx.fillRect(0, 138, W, 4);
      for (let i = 0; i < 6; i++) ctx.fillRect(i * 48 - (t * 30 % 48), 158, 24, 3);

      const beat = t * 1.8, k = beat % 1, hit = Math.floor(beat) % 3 === 2;
      const jab = Math.max(0, Math.sin(Math.min(k / .35, 1) * Math.PI));
      const knock = hit && k > .15 ? Math.min((k - .15) * 4, 1) : 0;
      drawTaco(ctx, 64 + jab * 6, 112 + Math.sin(t * 6) * 1.5, 30, jab);
      drawRavioli(ctx, 168 + knock * 26, 92 + Math.sin(t * 3) * 5 - knock * 10, 22, knock);
      if (jab > .7) {
        ctx.save(); ctx.translate(138, 106); ctx.rotate(t * 4);
        ctx.fillStyle = hit ? "#ffd23f" : "#fff";
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 10; ctx.lineTo(Math.cos(i * Math.PI / 5) * r, Math.sin(i * Math.PI / 5) * r); }
        ctx.fill(); ctx.restore();
      }
      if (hit && k > .2 && k < .8) {
        ctx.font = "16px Bungee, sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "#e63b2e"; ctx.fillText("POW!", 152, 54);
        ctx.fillStyle = "#ffd23f"; ctx.fillText("POW!", 150, 52);
      }
    },
    "chow-pow-rock"(ctx, t) {
      // A four-lane note highway under stage lights; notes land on the strike line in time with the beat.
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#2a0f3d"); bg.addColorStop(1, "#5a1650");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const beat = t * 2, pulse = 1 - (beat % 1);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = `rgba(255, 220, 255, ${0.06 + 0.08 * pulse})`;
        ctx.beginPath(); ctx.moveTo(30 + i * 60, 0); ctx.lineTo(10 + i * 60, H); ctx.lineTo(50 + i * 60, H); ctx.fill();
      }
      const top = 18, strike = 150, cx = W / 2;
      const proj = (lane, u) => { const s = 1 / (1 + 2.3 * u); return [cx + (lane - 1.5) * 34 * s, strike - (strike - top) * (1 - s) / (1 - 1 / 3.3)]; };
      ctx.fillStyle = "#16101e"; ctx.strokeStyle = "#ff3fa4"; ctx.lineWidth = 2;
      const [l0x] = proj(-0.5, 1), [r0x] = proj(3.5, 1), [l1x] = proj(-0.5, 0), [r1x] = proj(3.5, 0);
      ctx.beginPath(); ctx.moveTo(l0x, top); ctx.lineTo(r0x, top); ctx.lineTo(r1x + 6, H); ctx.lineTo(l1x - 6, H); ctx.closePath(); ctx.fill(); ctx.stroke();
      const colors = ["#7bd93a", "#e8263f", "#ffd23f", "#3cc3ee"];
      const pattern = [0, 2, 1, 3, 2, 0, 3, 1];
      for (let n = 0; n < 8; n++) {
        const due = n - (beat % 1);
        const u = due / 4;
        if (u < -0.05 || u > 1) continue;
        const lane = pattern[(Math.floor(beat) + n) % 8];
        const [x, y] = proj(lane, u), s = 1 / (1 + 2.3 * u);
        ctx.fillStyle = colors[lane]; ctx.strokeStyle = "#0b0d0a";
        ctx.beginPath(); ctx.ellipse(x, y, 13 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      for (let lane = 0; lane < 4; lane++) {
        const [x, y] = proj(lane, 0);
        const hit = pattern[Math.floor(beat) % 8] === lane && beat % 1 < 0.25;
        ctx.strokeStyle = colors[lane]; ctx.lineWidth = hit ? 5 : 3;
        ctx.beginPath(); ctx.ellipse(x, y, 14, 9, 0, 0, Math.PI * 2); ctx.stroke();
        if (hit) { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fill(); }
      }
      if (Math.floor(beat) % 4 === 3) {
        ctx.font = "15px Bungee, sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "#e8263f"; ctx.fillText("PERFECT!", cx + 2, 52);
        ctx.fillStyle = "#ffd23f"; ctx.fillText("PERFECT!", cx, 50);
      }
    },
    "chow-pow-pirates"(ctx, t) {
      // Burgers fly in from the Burger ship; the cutlass sweeps through and cuts one in half.
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#2f6fd0"); sky.addColorStop(1, "#ffd9a0");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff3c4"; ctx.beginPath(); ctx.arc(44, 34, 12, 0, Math.PI * 2); ctx.fill();
      const sea = ctx.createLinearGradient(0, 108, 0, H);
      sea.addColorStop(0, "#3fa6d8"); sea.addColorStop(1, "#0b3a6a");
      ctx.fillStyle = sea; ctx.fillRect(0, 108, W, H - 108);
      ctx.fillStyle = "rgba(255,255,255,.35)";
      for (let i = 0; i < 7; i++) ctx.fillRect((i * 38 + Math.sin(t + i) * 8 + W) % W, 118 + (i % 3) * 9, 16, 2);

      // the Burger longship on the horizon, with its striped sail
      const rock = Math.sin(t * .9) * .05;
      ctx.save(); ctx.translate(196, 112); ctx.rotate(rock);
      ctx.fillStyle = "#f4e4c4"; ctx.fillRect(-20, -52, 40, 32);
      ctx.fillStyle = "#e8302a"; ctx.fillRect(-20, -52, 13, 32);
      ctx.fillStyle = "#f2c21a"; ctx.fillRect(7, -52, 13, 32);
      ctx.fillStyle = "#5e3a1e"; ctx.fillRect(-2, -56, 3, 56);
      ctx.fillStyle = "#8a5a32"; ctx.beginPath(); ctx.ellipse(0, -4, 34, 11, 0, 0, Math.PI); ctx.fill();
      ctx.restore();

      // food on an arc toward your deck, cut at the midpoint of each cycle
      const cycle = (t * .8) % 1;
      const fx = 196 - cycle * 190, fy = 74 - Math.sin(cycle * Math.PI) * 44 + cycle * cycle * 30;
      const cut = cycle > .52;
      const drawBurger = (x, y, half, spin) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
        ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 1.5;
        if (half !== "bottom") {
          ctx.fillStyle = "#e0a050"; ctx.beginPath(); ctx.ellipse(0, -4, 11, 7, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#5fd65f"; ctx.fillRect(-12, -1, 24, 3);
        }
        if (half !== "top") {
          ctx.fillStyle = "#6b3a1e"; Arcade.roundRect(ctx, -11, 2, 22, 5, 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#e0a050"; ctx.beginPath(); ctx.ellipse(0, 8, 10, 5, 0, 0, Math.PI); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      };
      if (!cut) drawBurger(fx, fy, "whole", cycle * 6);
      else {
        const k = (cycle - .52) * 3;
        drawBurger(fx - k * 14, fy - k * 10 + k * k * 26, "top", 1 + k * 3);
        drawBurger(fx + k * 12, fy + k * 4 + k * k * 30, "bottom", -1 - k * 3);
        ctx.fillStyle = "#d8241c";
        for (let i = 0; i < 6; i++) {
          const a = i * 1.1 + 1;
          ctx.beginPath(); ctx.arc(fx + Math.cos(a) * k * 34, fy + Math.sin(a) * k * 30 + k * k * 20, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // the cutlass stroke, a bright arc that fades right after the cut
      const swipe = Math.max(0, 1 - Math.abs(cycle - .52) * 7);
      if (swipe > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${swipe})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(fx - 46, fy + 26); ctx.quadraticCurveTo(fx, fy - 6, fx + 42, fy - 30); ctx.stroke();
        ctx.strokeStyle = `rgba(150,215,255,${swipe * .5})`; ctx.lineWidth = 8;
        ctx.stroke();
      }

      // your deck and the pizza cannon in the foreground
      ctx.fillStyle = "#8a5a32"; ctx.fillRect(0, 150, W, 30);
      ctx.fillStyle = "#b07a48"; ctx.fillRect(0, 148, W, 4);
      ctx.fillStyle = "#5e3a1e"; for (let i = 0; i < 5; i++) ctx.fillRect(0, 158 + i * 5, W, 1);
      ctx.save(); ctx.translate(34, 146); ctx.rotate(-.35);
      ctx.fillStyle = "#2b2b33"; Arcade.roundRect(ctx, 0, -5, 30, 10, 4); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#c47a32"; ctx.beginPath(); ctx.arc(20, 158, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffcf4a"; ctx.beginPath(); ctx.arc(20, 158, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d63a2a";
      for (const [px, py] of [[17, 156], [23, 159], [20, 161]]) { ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill(); }
      if (cut && cycle < .72) {
        ctx.font = "15px Bungee, sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "#0b3a6a"; ctx.fillText("SLASH!", 122, 44);
        ctx.fillStyle = "#ffcf4a"; ctx.fillText("SLASH!", 120, 42);
      }
    },
    "chow-pow-cereal"(ctx, t) {
      // A war-table map: a column of cereal troops marches from the bowl and takes the gray town.
      ctx.fillStyle = "#13303a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#efe0bb"; Arcade.roundRect(ctx, 10, 12, W - 20, H - 24, 6); ctx.fill();
      ctx.strokeStyle = "rgba(115,80,45,.15)"; ctx.lineWidth = 1;
      for (let x = 30; x < W - 10; x += 30) { ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, H - 12); ctx.stroke(); }
      for (let y = 32; y < H - 12; y += 30) { ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(W - 10, y); ctx.stroke(); }

      const cycle = (t * .28) % 1;            // one attack per cycle
      const taken = cycle > .62;
      const bowl = [52, 108], town = [124, 84], dome = [196, 64];
      const glow = (x, y, c) => { const g = ctx.createRadialGradient(x, y, 2, x, y, 34); g.addColorStop(0, c); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(x - 34, y - 34, 68, 68); };
      glow(...bowl, "rgba(242,182,50,.55)"); glow(...dome, "rgba(255,122,31,.55)");
      glow(...town, taken ? "rgba(242,182,50,.55)" : "rgba(120,120,130,.3)");

      // the cereal bowl HQ
      ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 1.5;
      ctx.fillStyle = "#c9d3d8"; ctx.fillRect(bowl[0] + 4, bowl[1] - 28, 3, 22);
      ctx.fillStyle = "#fff6e4"; ctx.beginPath(); ctx.ellipse(bowl[0], bowl[1] - 4, 17, 13, 0, 0, Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1f6f6a"; ctx.fillRect(bowl[0] - 14, bowl[1] + 2, 28, 3);
      ctx.fillStyle = "#f4f1ea"; ctx.beginPath(); ctx.ellipse(bowl[0], bowl[1] - 4, 17, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#f2b632"; ctx.lineWidth = 2;
      for (const dx of [-9, -2, 6]) { ctx.beginPath(); ctx.arc(bowl[0] + dx, bowl[1] - 6, 2.6, 0, Math.PI * 2); ctx.stroke(); }

      // the Citrus Cyborg dome
      ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 1.5;
      ctx.fillStyle = "#ff7a1f"; ctx.beginPath(); ctx.ellipse(dome[0], dome[1], 17, 15, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffb35c"; ctx.beginPath(); ctx.ellipse(dome[0], dome[1], 12, 10, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#5d6aa8"; Arcade.roundRect(ctx, dome[0] - 19, dome[1], 38, 6, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = Math.sin(t * 6) > 0 ? "#ff3355" : "#7a1020"; ctx.beginPath(); ctx.arc(dome[0], dome[1] - 22, 3, 0, Math.PI * 2); ctx.fill();

      // the town in the middle: gray, then gold once taken
      const pop = taken ? 1 + Math.max(0, .12 - (cycle - .62)) * 2 : 1;
      ctx.save(); ctx.translate(...town); ctx.scale(pop, pop);
      ctx.fillStyle = taken ? "#f2b632" : "#a9a9b2"; Arcade.roundRect(ctx, -12, -8, 24, 14, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = taken ? "#1f6f6a" : "#5e5e6a"; ctx.beginPath(); ctx.ellipse(0, -8, 14, 8, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.restore();

      // the marching column of cereal loops
      const march = Math.min(1, cycle / .62);
      if (!taken) {
        ctx.strokeStyle = "#f2b632"; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const k = march - i * .08;
          if (k <= 0 || k >= 1) continue;
          const x = bowl[0] + (town[0] - bowl[0]) * k, y = bowl[1] - 6 + (town[1] - bowl[1] + 6) * k - Math.abs(Math.sin(t * 12 + i)) * 2;
          ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // troop badges
      const badge = (x, y, n, c) => {
        ctx.fillStyle = c; Arcade.roundRect(ctx, x - 11, y, 22, 13, 4); ctx.fill();
        ctx.font = "10px Bungee, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.fillText(String(n), x, y + 10.5);
      };
      badge(bowl[0], bowl[1] + 8, Math.round(30 - 15 * Math.min(1, cycle * 6) + cycle * 10), "#d39a1a");
      badge(town[0], town[1] + 9, taken ? Math.round(3 + (cycle - .62) * 12) : Math.max(1, 12 - Math.round(Math.max(0, march - .75) * 40)), taken ? "#d39a1a" : "#5e5e6a");
      badge(dome[0], dome[1] + 9, 24 + Math.round(cycle * 6), "#e0661a");
      if (taken && cycle < .85) {
        ctx.font = "15px Bungee, sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "#13303a"; ctx.fillText("TAKEN!", town[0] + 2, town[1] - 26);
        ctx.fillStyle = "#f2b632"; ctx.fillText("TAKEN!", town[0], town[1] - 28);
      }
    },
    "chow-pow-castle"(ctx, t) {
      // The ice cream castle on the left; an arrow arcs over the snow and pops a burger marching on the gate.
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#9fd8f0"); sky.addColorStop(1, "#ffe3f0");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      const gy = 140;
      ctx.fillStyle = "#f2fbff"; ctx.fillRect(0, gy, 120, H - gy);
      ctx.fillStyle = "#8a5a32"; ctx.fillRect(120, gy, W - 120, H - gy);
      ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 1.5;
      // tower, wall and gate
      ctx.fillStyle = "#ffb3cf"; ctx.fillRect(14, 62, 30, gy - 62); ctx.strokeRect(14, 62, 30, gy - 62);
      ctx.fillStyle = "#fff1d0"; ctx.beginPath(); ctx.ellipse(29, 62, 18, 8, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff1d0"; ctx.fillRect(44, 100, 46, gy - 100); ctx.strokeRect(44, 100, 46, gy - 100);
      ctx.fillStyle = "#5a3220"; Arcade.roundRect(ctx, 70, 114, 18, gy - 114, 4); ctx.fill(); ctx.stroke();
      // Madame Mint Chip on top, and her flag
      ctx.fillStyle = "#8fe3c8"; ctx.beginPath(); ctx.arc(29, 44, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e0a454"; ctx.beginPath(); ctx.moveTo(23, 40); ctx.lineTo(35, 40); ctx.lineTo(29, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff9fbf"; ctx.fillRect(25, 51, 9, 11);

      const cycle = (t * .45) % 1;
      // a burger marching on the gate
      const bx = 220 - cycle * 70, hit = cycle > .7;
      if (!hit || cycle < .78) {
        const by = gy - 12 - (hit ? 0 : Math.abs(Math.sin(t * 9)) * 2);
        ctx.fillStyle = "#d99a4e"; ctx.beginPath(); ctx.ellipse(bx, by - 4, 11, 7, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#6b3a1e"; ctx.fillRect(bx - 11, by - 4, 22, 5);
        ctx.fillStyle = "#d99a4e"; ctx.fillRect(bx - 10, by + 1, 20, 5); ctx.strokeRect(bx - 10, by + 1, 20, 5);
        ctx.fillStyle = "#c9d2e0"; ctx.beginPath(); ctx.moveTo(bx - 8, by - 9); ctx.lineTo(bx - 13, by - 17); ctx.lineTo(bx - 4, by - 10); ctx.fill();
      }
      // the arrow's arc from the bow to the burger
      const k = Math.min(1, cycle / .7);
      if (!hit) {
        const sx = 36, sy = 40, ex = 220 - .7 * 70, ey = gy - 16;
        const x = sx + (ex - sx) * k, y = sy + (ey - sy) * k - Math.sin(k * Math.PI) * 50;
        const nx = sx + (ex - sx) * (k + .02), ny = sy + (ey - sy) * (k + .02) - Math.sin((k + .02) * Math.PI) * 50;
        const a = Math.atan2(ny - y, nx - x);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.strokeStyle = "#f0d8a8"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(6, 0); ctx.stroke();
        ctx.fillStyle = "#8fe3c8"; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -3); ctx.lineTo(4, 3); ctx.fill();
        ctx.restore();
      } else if (cycle < .9) {
        ctx.font = "14px Bungee, sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "#13303a"; ctx.fillText("BRAIN FREEZE!", 150, 72);
        ctx.fillStyle = "#8fe3c8"; ctx.fillText("BRAIN FREEZE!", 149, 70);
      }
      // snow
      ctx.fillStyle = "rgba(255,255,255,.85)";
      for (let i = 0; i < 14; i++) ctx.fillRect((i * 37 + Math.sin(t + i) * 6) % W, (i * 23 + t * 22) % gy, 2, 2);
    },
    "mythica-sanctuary"(ctx, t) {
      // Slow pan over the game's title art, with drifting fireflies.
      ctx.fillStyle = "#14202c"; ctx.fillRect(0, 0, W, H);
      if (sanctuaryArt.complete && sanctuaryArt.naturalWidth) {
        const iw = sanctuaryArt.naturalWidth, ih = sanctuaryArt.naturalHeight;
        const scale = W / iw * 1.12;
        const pan = (Math.sin(t * 0.25) + 1) / 2;
        ctx.drawImage(sanctuaryArt, -(iw * scale - W) * pan, -(ih * scale - H) * (1 - pan), iw * scale, ih * scale);
      }
      for (let i = 0; i < 9; i++) {
        const x = (i * 53 + Math.sin(t * 0.7 + i) * 14 + 400) % W;
        const y = 40 + ((i * 37) % 120) + Math.cos(t * 0.9 + i * 2) * 8;
        const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2 + i * 1.7));
        ctx.fillStyle = `rgba(255, 236, 140, ${a})`;
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    },
    "singing-mythica"(ctx, t) {
      // A little island chorus: creatures in the six magic colours bounce on the beat.
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1b2c4a"); sky.addColorStop(1, "#4f86b8");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#2d5f8c"; ctx.fillRect(0, 128, W, H - 128);
      ctx.fillStyle = "#e9d79c"; ctx.beginPath(); ctx.ellipse(W / 2, 140, 114, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5fa043"; ctx.beginPath(); ctx.ellipse(W / 2, 136, 104, 23, 0, 0, Math.PI * 2); ctx.fill();
      const colors = ["#f25a26", "#3380f2", "#73b340", "#8cd9f2", "#ffed8c", "#6a4a8c"];
      const beat = t * 100 / 60;   // the game's tempo
      colors.forEach((c, i) => {
        const x = W / 2 - 85 + i * 34, base = 134 + (i % 2) * 6;
        const hit = (Math.floor(beat * 2) + i) % 3 === 0 ? 1 - (beat * 2 % 1) : 0;
        const h = 22 + hit * 7, w = 22 - hit * 3;
        ctx.fillStyle = c; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, base - h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0b0d0a";
        ctx.fillRect(x - 5, base - h + 7, 3, 3); ctx.fillRect(x + 2, base - h + 7, 3, 3);
        ctx.beginPath(); ctx.ellipse(x, base - h + 14, 3, 1 + hit * 3, 0, 0, Math.PI * 2); ctx.fill();
      });
      // Notes drifting up from the island.
      ctx.font = "16px Rubik, sans-serif"; ctx.textAlign = "center";
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.35 + i / 5) % 1;
        ctx.fillStyle = `rgba(255, 245, 200, ${1 - k})`;
        ctx.fillText(i % 2 ? "♪" : "♫", W / 2 - 90 + i * 45 + Math.sin(t * 2 + i) * 8, 100 - k * 80);
      }
    },
    "mythica-farmer"(ctx, t) {
      // The farm from the game: the farmer strolls the path while the crops sway.
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#5fae47"; ctx.fillRect(0, 0, W, H);
      if (farmArt.complete && farmArt.naturalWidth) ctx.drawImage(farmArt, 0, 0, W, H);
      if (farmerArt.complete && farmerArt.naturalWidth) {
        const speed = 34, span = W + 40;
        const walk = (t * speed) % (span * 2);
        const right = walk < span;                       // there and back again
        const x = right ? walk - 20 : span * 2 - walk - 20;
        const frame = Math.floor(t * 8) % 4, row = right ? 3 : 2;
        ctx.drawImage(farmerArt, frame * 16, row * 24, 16, 24, Math.round(x - 16), 82, 32, 48);
      }
      // A coin hopping out of the field now and then.
      const k = (t * 0.6) % 1;
      if (k < 0.5) {
        const y = 40 - Math.sin(k * 2 * Math.PI) * 18;
        ctx.fillStyle = "#ffd84a"; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(150, y, 5 * Math.abs(Math.cos(t * 8)) + 1, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    },
    "dwarves-vs-orcs"(ctx, t) {
      // The dwarf hall from the game; a dwarf axeman and an orc march in, clash, and start over.
      ctx.fillStyle = "#3d5a2a"; ctx.fillRect(0, 0, W, H);
      if (dvoArt.complete && dvoArt.naturalWidth) ctx.drawImage(dvoArt, 0, 0, W, H);
      if (!(dvoUnits.complete && dvoUnits.naturalWidth)) return;
      const k = (t * 0.22) % 1;                               // one march-and-clash every ~4.5 s
      const meet = W / 2, reach = Math.min(1, k / 0.6);
      const dx = 10 + (meet - 22 - 10) * reach, ox = W - 10 - (W - 10 - (meet + 22)) * reach;
      const y = 128, fighting = k >= 0.6;
      const step = Math.floor(t * 6) % 2, swing = Math.floor(t * 4) % 2;
      const frame = (i, x) => ctx.drawImage(dvoUnits, i * 48, 0, 48, 54, Math.round(x - 24), y - 46, 48, 54);
      frame(fighting ? (swing ? 4 : 0) : step, dx);            // dwarf faces right
      ctx.save(); ctx.translate(ox, 0); ctx.scale(-1, 1);       // orc walks left
      frame(fighting ? (swing ? 1 + 4 : 2) : 2 + step, 0);
      ctx.restore();
      if (fighting && swing) {                                 // sparks where the blades meet
        ctx.fillStyle = "#ffe070";
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + t * 9; ctx.fillRect(meet + Math.cos(a) * 8, y - 26 + Math.sin(a) * 6, 2, 2); }
      }
    },
    leukocyte(ctx, t) {
      // Inside an artery: a white blood cell holds the middle and zaps germs drifting in with the flow.
      const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, "#7a1020"); g.addColorStop(1, "#2a0509");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // red blood cells streaming past
      for (let i = 0; i < 9; i++) {
        const x = ((i * 53 + t * (28 + (i % 3) * 9)) % (W + 30)) - 15;
        const y = 18 + ((i * 37) % (H - 36));
        ctx.fillStyle = "#b51e2c"; ctx.beginPath(); ctx.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#8c1220"; ctx.beginPath(); ctx.ellipse(x, y, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
      }
      // the trooper: a bumpy white cell with a lobed nucleus and a cyan visor
      const cx = 64, cy = H / 2 + Math.sin(t * 2) * 4;
      ctx.fillStyle = "#e8f0ff"; ctx.beginPath();
      for (let k = 0; k <= 36; k++) { const a = k / 36 * Math.PI * 2, r = 24 * (1 + 0.06 * Math.sin(a * 9 + t * 3)); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.fill();
      ctx.fillStyle = "#7a5ac8";
      for (const [ox, oy, r] of [[-7, -3, 6], [0, -8, 5.5], [7, -2, 6], [1, 6, 5.5]]) { ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#66f2ff"; ctx.fillRect(cx + 10, cy - 2, 16, 4);
      // germs on a loop: each drifts in from the right and pops when the bolt reaches it
      const period = 1.6;
      for (let i = 0; i < 3; i++) {
        const k = ((t + i * period / 3) % period) / period;
        const gx = W + 20 - k * (W - 70), gy = 34 + i * 48 + Math.sin(t * 3 + i) * 6;
        const popped = k > 0.82;
        if (!popped) {
          ctx.fillStyle = i === 1 ? "#9a4fe0" : "#62d93a";
          ctx.beginPath(); ctx.arc(gx, gy, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 2;
          for (let s = 0; s < 8; s++) { const a = s / 8 * Math.PI * 2 + t; ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * 9, gy + Math.sin(a) * 9); ctx.lineTo(gx + Math.cos(a) * 14, gy + Math.sin(a) * 14); ctx.stroke(); }
          ctx.fillStyle = "#3a0a10"; ctx.fillRect(gx - 5, gy - 2, 3, 3); ctx.fillRect(gx + 2, gy - 2, 3, 3);
        } else {
          ctx.fillStyle = "#b8ff7a";
          for (let s = 0; s < 6; s++) { const a = s * 1.05, d = (k - 0.82) * 120; ctx.fillRect(gx + Math.cos(a) * d, gy + Math.sin(a) * d, 3, 3); }
        }
        if (k > 0.7 && k <= 0.82) {
          ctx.strokeStyle = "#66f2ff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(cx + 26, cy); ctx.lineTo(gx - 10, gy); ctx.stroke();
        }
      }
    },
    "froggy-farm"(ctx, t) {
      // The frog on his lily pad, spitting out a ladybug that arcs off and comes back.
      ctx.fillStyle = "#8fd3ff"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#7fd05e"; ctx.fillRect(0, 112, W, H - 112);
      ctx.fillStyle = "#4cb8e6"; ctx.beginPath(); ctx.ellipse(120, 156, 92, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4fae3c"; ctx.beginPath(); ctx.ellipse(120, 150, 58, 12, 0, 0, Math.PI * 2); ctx.fill();
      const hop = Math.max(0, Math.sin(t * 3)) * 6, fy = 146 - hop;
      const green = "#5cc84a", dark = "#3e9b32";
      ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(96, fy - 8, 18, 10, 0, 0, Math.PI * 2); ctx.ellipse(144, fy - 8, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = green; ctx.beginPath(); ctx.ellipse(120, fy - 24, 36, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f4f6b4"; ctx.beginPath(); ctx.ellipse(120, fy - 20, 23, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = green; ctx.beginPath(); ctx.ellipse(120, fy - 50, 34, 21, 0, 0, Math.PI * 2); ctx.fill();
      for (const ex of [101, 139]) {
        ctx.fillStyle = green; ctx.beginPath(); ctx.arc(ex, fy - 66, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex, fy - 66, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1d2b1a"; ctx.beginPath(); ctx.arc(ex + 2, fy - 65, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      const k = (t * 0.6) % 1, open = k < 0.12;
      ctx.strokeStyle = "#24521a"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(101, fy - 48); ctx.quadraticCurveTo(120, open ? fy - 30 : fy - 36, 139, fy - 48); ctx.stroke();
      // the ladybug: out of his mouth, up in an arc, and down on the grass
      const bx = 120 + k * 90, by = fy - 40 - Math.sin(Math.PI * Math.min(1, k * 1.6)) * 60 + (k > 0.62 ? 0 : 0);
      ctx.fillStyle = "#ff4b4b"; ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#2a2a2a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx, by - 7); ctx.lineTo(bx, by + 7); ctx.stroke();
      ctx.fillStyle = "#2a2a2a"; ctx.beginPath(); ctx.arc(bx, by - 7, 3.5, 0, Math.PI * 2); ctx.fill();
      // twinkles from the magic wand
      for (let i = 0; i < 5; i++) {
        const a = Math.max(0, Math.sin(t * 2.5 + i * 1.3));
        ctx.fillStyle = `rgba(255, 217, 59, ${a})`;
        ctx.beginPath(); ctx.arc(30 + i * 44, 24 + (i % 2) * 18, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    },
    "upgrade-island"(ctx, t) {
      // Kai on the beach under a palm while a coconut drops, with the plane's tail sticking out of the sand.
      ctx.fillStyle = "#9fd8ef"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#3fb2c9"; ctx.fillRect(0, 108, W, H - 108);
      for (let i = 0; i < 6; i++) {
        const x = ((i * 48 + t * 18) % (W + 40)) - 20;
        ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillRect(x, 118 + (i % 2) * 22, 18, 2);
      }
      ctx.fillStyle = "#f3dfae"; ctx.beginPath(); ctx.ellipse(120, 150, 118, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7cc46a"; ctx.beginPath(); ctx.ellipse(104, 142, 62, 14, 0, 0, Math.PI * 2); ctx.fill();
      // plane tail
      ctx.fillStyle = "#f4f3ee"; ctx.beginPath(); ctx.moveTo(176, 150); ctx.lineTo(214, 150); ctx.lineTo(206, 132); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2f6fb0"; ctx.beginPath(); ctx.moveTo(196, 136); ctx.lineTo(210, 136); ctx.lineTo(214, 104); ctx.lineTo(204, 104); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f08a3c"; ctx.fillRect(203, 100, 12, 6);
      // palm
      ctx.strokeStyle = "#b98b5e"; ctx.lineWidth = 9; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(70, 146); ctx.quadraticCurveTo(66, 96, 84, 52); ctx.stroke();
      ctx.fillStyle = "#4fa45a";
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.62 + Math.sin(t * 1.5 + i) * 0.05;
        ctx.save(); ctx.translate(84, 52); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(26, 0, 28, 6, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      // a coconut falls every couple of seconds
      const k = (t * 0.45) % 1, ny = 58 + Math.min(1, k * 2.2) ** 2 * 82;
      ctx.fillStyle = "#7a5232"; ctx.beginPath(); ctx.arc(92, ny, 5, 0, Math.PI * 2); ctx.fill();
      // Kai walks back and forth on the sand
      const kx = 130 + Math.sin(t * 0.8) * 22, step = Math.sin(t * 7) * 3, ky = 148;
      ctx.fillStyle = "#3a4a63"; ctx.fillRect(kx - 6 + step, ky - 12, 4, 12); ctx.fillRect(kx + 2 - step, ky - 12, 4, 12);
      ctx.fillStyle = "#eae3d2"; Arcade.roundRect(ctx, kx - 9, ky - 30, 18, 19, 5); ctx.fill();
      ctx.fillStyle = "#f2c9a0"; ctx.beginPath(); ctx.arc(kx, ky - 40, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b2622"; ctx.beginPath(); ctx.arc(kx, ky - 44, 11.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#1d1d1d"; ctx.beginPath(); ctx.arc(kx - 4, ky - 39, 2, 0, Math.PI * 2); ctx.arc(kx + 4, ky - 39, 2, 0, Math.PI * 2); ctx.fill();
    },
    "fossil-fury"(ctx, t) {
      // A cave room from the game: the caveman kid strafes and lobs rocks at the tyrant lizard, which flashes when hit.
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#2a241e"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#5e5446"; ctx.fillRect(6, 6, W - 12, H - 12);
      ctx.fillStyle = "#5b4a35"; ctx.fillRect(18, 18, W - 36, H - 36);
      for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? "#4a3b2a" : "#6c5a42"; ctx.fillRect(24 + (i * 47) % 180, 26 + (i * 31) % 120, 10 + (i % 3) * 6, 3); }
      ctx.fillStyle = "#7a7266"; ctx.fillRect(30, 30, 12, 10); ctx.fillRect(196, 136, 14, 10);
      ctx.fillStyle = "#5c9a34"; ctx.fillRect(32, 28, 8, 3);
      const kid = ffSpr.kid[Math.floor(t * 6) % 2], boss = ffSpr.boss[Math.floor(t * 3) % 2];
      const ky = 70 + Math.sin(t * 1.3) * 36, kx = 30;
      const by = 56 + Math.sin(t * 0.9 + 1) * 24, bx = 132;
      // rocks: one every 0.6 s, flying right from the kid toward the beast
      let hit = false;
      for (let i = 0; i < 3; i++) {
        const k = ((t + i * 0.6) % 1.8) / 1.8;
        const born = t - k * 1.8, y0 = 70 + Math.sin(born * 1.3) * 36 + 22;
        const rx = kx + 40 + k * 108, ry = y0 + (by + 40 - y0) * k;
        if (k > 0.9) { hit = true; continue; }
        ctx.fillStyle = "#140c0a"; ctx.fillRect(rx - 4, ry - 4, 8, 8);
        ctx.fillStyle = "#a8a090"; ctx.fillRect(rx - 3, ry - 3, 6, 6);
      }
      ctx.drawImage(hit ? ffSpr.bossHit : boss, bx, by, ffSpr.bw * 2.5, ffSpr.bh * 2.5);
      ctx.drawImage(kid, kx, ky, ffSpr.kw * 3, ffSpr.kh * 3);
      // three bone hearts in the corner
      ctx.fillStyle = "#e05a4a";
      for (let i = 0; i < 3; i++) { ctx.fillRect(24 + i * 12, 22, 8, 6); ctx.fillRect(26 + i * 12, 28, 4, 2); }
    },
    "full-moon-drive-thru"(ctx, t) {
      // A werewolf chases a crew kid around the booths of the Mega Moonburger; the kid ducks through a swinging door.
      ctx.fillStyle = "#0a0a1c"; ctx.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 20) for (let y = 30; y < H; y += 20) {
        ctx.fillStyle = (x + y) / 20 % 2 ? "#3a1714" : "#4a3a30";
        ctx.fillRect(x, y, 20, 20);
      }
      ctx.fillStyle = "#7a2b25"; ctx.fillRect(0, 22, W, 10);
      ctx.fillStyle = "#ffcf3a"; ctx.fillRect(0, 22, W, 2);
      ctx.fillStyle = "#fff6c8"; ctx.beginPath(); ctx.arc(208, 11, 8, 0, 7); ctx.fill();
      ctx.fillStyle = "#0a0a1c"; ctx.beginPath(); ctx.arc(212, 8, 7, 0, 7); ctx.fill();
      for (const [bx, by] of [[60, 70], [140, 70], [60, 130], [140, 130]]) {
        ctx.fillStyle = "#c8302a"; ctx.fillRect(bx, by, 36, 26);
        ctx.fillStyle = "#e85a4a"; ctx.fillRect(bx + 4, by + 4, 28, 18);
      }
      const loopPos = (u) => { // rounded rectangle path around the booths
        const a = u * Math.PI * 2;
        return [118 + Math.cos(a) * 92, 105 + Math.sin(a) * 52];
      };
      const u = (t * 0.16) % 1;
      const [kx, ky] = loopPos(u);
      const [wx, wy] = loopPos(u - 0.11);
      // night light around the kid
      const g = ctx.createRadialGradient(kx, ky, 10, kx, ky, 90);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(6,6,24,.7)");
      ctx.fillStyle = g; ctx.fillRect(0, 30, W, H);
      const face = Math.cos(u * Math.PI * 2 + Math.PI / 2) < 0 ? 1 : -1;
      // crew kid
      ctx.fillStyle = "#4ec3ff"; ctx.beginPath(); ctx.arc(kx, ky, 9, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(kx - 7, ky - 11, 14, 4);
      ctx.fillStyle = "#e63b2e"; ctx.fillRect(kx - 7, ky - 8, 14, 2);
      ctx.fillStyle = "#14161b"; ctx.fillRect(kx + face * 2 - 3, ky - 2, 2, 3); ctx.fillRect(kx + face * 2 + 2, ky - 2, 2, 3);
      // werewolf
      ctx.fillStyle = "#4b425a";
      ctx.beginPath(); ctx.moveTo(wx - 9, wy - 5); ctx.lineTo(wx - 6, wy - 17); ctx.lineTo(wx - 1, wy - 8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(wx + 9, wy - 5); ctx.lineTo(wx + 6, wy - 17); ctx.lineTo(wx + 1, wy - 8); ctx.fill();
      ctx.beginPath(); ctx.arc(wx, wy, 12, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffe03a"; ctx.fillRect(wx - 6, wy - 4, 4, 3); ctx.fillRect(wx + 2, wy - 4, 4, 3);
      ctx.fillStyle = "#fff"; ctx.fillRect(wx - 3, wy + 5, 2, 3); ctx.fillRect(wx + 1, wy + 5, 2, 3);
      ctx.font = "9px 'Press Start 2P', monospace"; ctx.textAlign = "center";
      ctx.fillStyle = "#ffcf3a"; ctx.fillText("MEGA MOONBURGER", 100, 14);
      ctx.textAlign = "start";
    },
    "lane-racer"(ctx, t) {
      // A top-down three-lane road scrolling past; the race car hops lanes to grab coins and slips around a cone.
      ctx.fillStyle = "#5cc84a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#4a4f5c"; ctx.fillRect(48, 0, 144, H);
      const scroll = (t * 140) % 40;
      for (let y = -40; y < H + 40; y += 40) {
        ctx.fillStyle = "#e63b2e"; ctx.fillRect(42, y + scroll, 6, 20); ctx.fillRect(192, y + scroll, 6, 20);
        ctx.fillStyle = "#fff"; ctx.fillRect(42, y + scroll + 20, 6, 20); ctx.fillRect(192, y + scroll + 20, 6, 20);
        ctx.fillRect(94, y + scroll + 8, 4, 22); ctx.fillRect(142, y + scroll + 8, 4, 22);
      }
      for (let i = 0; i < 4; i++) { // bushes on the grass
        const by = ((i * 52 + t * 140) % (H + 40)) - 20;
        ctx.fillStyle = "#3e9b32"; ctx.beginPath(); ctx.arc(i % 2 ? 222 : 20, by, 13, 0, Math.PI * 2); ctx.fill();
      }
      const lanes = [72, 120, 168], k = (t * 0.5) % 3, seg = Math.floor(k), f = k - seg;
      const from = lanes[[1, 0, 2][seg]], to = lanes[[0, 2, 1][seg]];
      const ease = f < 0.7 ? 0 : (1 - Math.cos((f - 0.7) / 0.3 * Math.PI)) / 2;
      const cx = from + (to - from) * ease, cy = 140;
      // coins and a cone rolling down toward the car
      for (let i = 0; i < 3; i++) {
        const y = ((t * 140 + i * 70) % (H + 60)) - 30, lx = lanes[(i * 2 + Math.floor((t * 140 + i * 70) / (H + 60))) % 3];
        if (i === 2) {
          ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.moveTo(lx, y - 12); ctx.lineTo(lx + 9, y + 8); ctx.lineTo(lx - 9, y + 8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.fillRect(lx - 5, y - 2, 10, 3);
        } else if (Math.abs(y - cy) > 18 || Math.abs(lx - cx) > 20) {
          ctx.fillStyle = "#ffc21a"; ctx.beginPath(); ctx.ellipse(lx, y, 7 * Math.abs(Math.cos(t * 4 + i)) + 2, 9, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // the car
      ctx.fillStyle = "#1d1d26"; ctx.fillRect(cx - 17, cy - 12, 6, 12); ctx.fillRect(cx + 11, cy - 12, 6, 12); ctx.fillRect(cx - 17, cy + 10, 6, 12); ctx.fillRect(cx + 11, cy + 10, 6, 12);
      ctx.fillStyle = "#8a3cf0"; ctx.beginPath(); ctx.moveTo(cx, cy - 26); ctx.quadraticCurveTo(cx + 15, cy - 16, cx + 14, cy + 26); ctx.lineTo(cx - 14, cy + 26); ctx.quadraticCurveTo(cx - 15, cy - 16, cx, cy - 26); ctx.fill();
      ctx.fillStyle = "#9fe6ff"; ctx.fillRect(cx - 9, cy - 8, 18, 6);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy + 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(cx - 6, cy - 20, 2.5, 0, Math.PI * 2); ctx.arc(cx + 6, cy - 20, 2.5, 0, Math.PI * 2); ctx.fill();
    },
    "crash-crush"(ctx, t) {
      // A toy car rolls into the scrapyard crusher; the press slams, the car flattens, sparks fly, then a fresh car rolls in.
      ctx.fillStyle = "#cdb07a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#3b3f48"; ctx.fillRect(0, 150, W, 40);
      const cyc = t % 3, x0 = 120;
      // crusher frame
      ctx.fillStyle = "#ffc41f"; ctx.fillRect(70, 30, 10, 140); ctx.fillRect(160, 30, 10, 140); ctx.fillRect(64, 24, 112, 14);
      const slam = cyc < 1.2 ? 0 : cyc < 1.35 ? (cyc - 1.2) / 0.15 : cyc < 2.1 ? 1 : Math.max(0, 1 - (cyc - 2.1) / 0.6);
      const headY = 44 + slam * 82;
      ctx.fillStyle = "#c9ced6"; ctx.fillRect(114, 38, 12, headY - 38);
      ctx.fillStyle = "#59606e"; ctx.fillRect(82, headY, 76, 18);
      for (let i = 0; i < 76; i += 12) { ctx.fillStyle = "#16181d"; ctx.fillRect(82 + i, headY + 14, 6, 4); ctx.fillStyle = "#ffc41f"; ctx.fillRect(88 + i, headY + 14, 6, 4); }
      // the car: drives in, gets flattened, then disappears
      const cx = cyc < 1 ? -40 + (x0 + 40) * Math.min(1, cyc / 0.9) : x0;
      const flat = cyc >= 1.35 && cyc < 2.6;
      if (cyc < 2.6) {
        const ch = flat ? 8 : 22, cy = 170 - ch - 6;
        ctx.fillStyle = "#e8302a"; ctx.fillRect(cx - 26, cy, 52, ch);
        ctx.fillStyle = "#fff"; ctx.fillRect(cx - 26, cy + ch / 2 - 2, 52, 4);
        if (!flat) { ctx.fillStyle = "rgba(168,220,255,.8)"; ctx.fillRect(cx - 14, cy - 12, 26, 12); ctx.fillStyle = "#e8302a"; ctx.fillRect(cx - 15, cy - 14, 28, 3); }
        ctx.fillStyle = "#1a1a1e"; ctx.beginPath(); ctx.arc(cx - 16, 166, flat ? 4 : 7, 0, 7); ctx.arc(cx + 16, 166, flat ? 4 : 7, 0, 7); ctx.fill();
      }
      if (cyc >= 1.35 && cyc < 1.8) { // sparks and coins
        const k = (cyc - 1.35) / 0.45;
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ctx.fillStyle = i % 2 ? "#ffe14d" : "#ff8a1f"; ctx.fillRect(x0 + Math.cos(a) * 60 * k, 150 + Math.sin(a) * 30 * k - 20 * k, 4, 4); }
        ctx.fillStyle = "#ffc41f"; ctx.beginPath(); ctx.arc(x0, 120 - k * 70, 7, 0, 7); ctx.fill();
      }
      ctx.font = "9px 'Press Start 2P', monospace"; ctx.textAlign = "center";
      ctx.fillStyle = "#1b1f27"; ctx.fillText(cyc >= 1.35 && cyc < 2.6 ? "CRUSHED! +25" : "CRASH & CRUSH", 120, 14);
      ctx.textAlign = "start";
    },
    "hoppers-garage"(ctx, t) {
      // A garage bay: a green grasshopper mechanic hops beside a car while a little robot floats by; sparkles when the car is fixed.
      ctx.fillStyle = "#4fb8b0"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#5cc6bd"; for (let y = 8; y < 130; y += 22) ctx.fillRect(0, y, W, 10);
      ctx.fillStyle = "#f2c36b"; ctx.fillRect(0, 130, W, H - 130);
      ctx.fillStyle = "#2d2442"; ctx.fillRect(0, 128, W, 3);
      const cyc = t % 4, fixed = cyc > 2.6;
      // car (side view)
      const cx = 150, cy = 132;
      ctx.fillStyle = "#2d2442"; ctx.beginPath(); ctx.moveTo(cx - 62, cy - 10); ctx.lineTo(cx - 62, cy - 34); ctx.lineTo(cx - 30, cy - 36); ctx.lineTo(cx - 18, cy - 58); ctx.lineTo(cx + 20, cy - 58); ctx.lineTo(cx + 34, cy - 36); ctx.lineTo(cx + 62, cy - 32); ctx.lineTo(cx + 64, cy - 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ff7eb6"; ctx.beginPath(); ctx.moveTo(cx - 59, cy - 12); ctx.lineTo(cx - 59, cy - 32); ctx.lineTo(cx - 28, cy - 34); ctx.lineTo(cx - 16, cy - 55); ctx.lineTo(cx + 18, cy - 55); ctx.lineTo(cx + 32, cy - 34); ctx.lineTo(cx + 59, cy - 30); ctx.lineTo(cx + 61, cy - 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#bfefff"; ctx.fillRect(cx - 12, cy - 51, 12, 15); ctx.fillRect(cx + 3, cy - 51, 13, 15);
      if (!fixed) { ctx.fillStyle = "#8a5a32"; [[-36, -24, 7], [8, -20, 6], [36, -24, 5]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(cx + x, cy + y, r, 0, 7); ctx.fill(); }); }
      [cx - 36, cx + 36].forEach((wx) => { ctx.fillStyle = "#2d2442"; ctx.beginPath(); ctx.arc(wx, cy - 10, 13, 0, 7); ctx.fill(); ctx.fillStyle = "#d9dee8"; ctx.beginPath(); ctx.arc(wx, cy - 10, 6, 0, 7); ctx.fill(); });
      if (fixed) { ctx.fillStyle = "#fff"; for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.6, sx = cx + Math.cos(a) * 60, sy = cy - 40 + Math.sin(a) * 22; ctx.fillRect(sx - 1, sy - 6, 3, 13); ctx.fillRect(sx - 6, sy - 1, 13, 3); } }
      // grasshopper hopping
      const hop = Math.abs(Math.sin(t * 3)) * 26, gx = 52, gy = 140 - hop;
      ctx.fillStyle = "#5cb83c"; ctx.beginPath(); ctx.moveTo(gx - 6, gy - 22); ctx.lineTo(gx - 22, gy - 38 + hop * 0.4); ctx.lineTo(gx - 6, gy); ctx.lineWidth = 4; ctx.strokeStyle = "#5cb83c"; ctx.stroke();
      ctx.fillStyle = "#3f7fe0"; ctx.fillRect(gx - 9, gy - 34, 18, 22);
      ctx.fillStyle = "#8be05a"; ctx.beginPath(); ctx.ellipse(gx + 3, gy - 46, 14, 12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#ff5a4e"; ctx.fillRect(gx - 12, gy - 58, 22, 6);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(gx + 8, gy - 47, 5, 0, 7); ctx.fill();
      ctx.fillStyle = "#2d2442"; ctx.beginPath(); ctx.arc(gx + 9, gy - 46, 2.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "#5cb83c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx + 4, gy - 57); ctx.quadraticCurveTo(gx + 8, gy - 74, gx + 18, gy - 72); ctx.stroke();
      // robot helper
      const ry = 52 + Math.sin(t * 2.5) * 6, rx = 112;
      ctx.fillStyle = "#ffd23f"; ctx.fillRect(rx - 3, ry + 16, 6, 6 + Math.sin(t * 30) * 2);
      ctx.fillStyle = "#ff9a3c"; ctx.fillRect(rx - 11, ry, 22, 16);
      ctx.fillStyle = "#e8eef5"; ctx.fillRect(rx - 13, ry - 18, 26, 18);
      ctx.fillStyle = "#263a4f"; ctx.fillRect(rx - 10, ry - 15, 20, 12);
      ctx.fillStyle = "#5ff2ff"; ctx.fillRect(rx - 6, ry - 12, 3, 5); ctx.fillRect(rx + 3, ry - 12, 3, 5);
      ctx.font = "9px 'Press Start 2P', monospace"; ctx.textAlign = "center";
      ctx.fillStyle = "#2d2442"; ctx.fillText(fixed ? "ALL FIXED!" : "HOPPER'S GARAGE", 120, 14);
      ctx.textAlign = "start";
    },
    soon(ctx) {
      const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 120; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      ctx.putImageData(img, 0, 0);
    },
  };

  const sanctuaryArt = new Image();
  sanctuaryArt.onload = () => { const c = cabs.find((x) => x.slug === "mythica-sanctuary"); if (c && c.ctx) attract[c.slug](c.ctx, 1.3); };
  sanctuaryArt.src = "assets/sanctuary.jpg";
  const farmArt = new Image(), farmerArt = new Image();
  const redrawFarm = () => { const c = cabs.find((x) => x.slug === "mythica-farmer"); if (c && c.ctx) attract[c.slug](c.ctx, 1.3); };
  farmArt.onload = farmerArt.onload = redrawFarm;
  farmArt.src = "assets/mythica-farmer.png";
  farmerArt.src = "assets/mythica-farmer-farmer.png";

  const dvoArt = new Image(), dvoUnits = new Image();
  const redrawDvo = () => { const c = cabs.find((x) => x.slug === "dwarves-vs-orcs"); if (c && c.ctx) attract[c.slug](c.ctx, 1.3); };
  dvoArt.onload = dvoUnits.onload = redrawDvo;
  dvoArt.src = "assets/dwarves-vs-orcs.jpg";
  dvoUnits.src = "assets/dwarves-vs-orcs-units.png";

  // Fossil Fury's sprites, from the same pixel maps the game draws itself.
  const ffSpr = (() => {
    const make = (rows, pal, white) => {
      const h = rows.length, w = Math.max(...rows.map((r) => r.length));
      const c = document.createElement("canvas"); c.width = w + 2; c.height = h + 2;
      const g = c.getContext("2d"), on = new Uint8Array((w + 2) * (h + 2)), ww = w + 2;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const col = pal[rows[y][x]]; if (!col) continue;
        g.fillStyle = white ? "#fff" : col; g.fillRect(x + 1, y + 1, 1, 1); on[(y + 1) * ww + x + 1] = 1;
      }
      g.fillStyle = "#140c0a";
      for (let y = 0; y < h + 2; y++) for (let x = 0; x < ww; x++) {
        if (on[y * ww + x]) continue;
        if ((x > 0 && on[y * ww + x - 1]) || (x < ww - 1 && on[y * ww + x + 1]) || (y > 0 && on[(y - 1) * ww + x]) || (y < h + 1 && on[(y + 1) * ww + x])) g.fillRect(x, y, 1, 1);
      }
      return c;
    };
    const flip = (c) => { const n = document.createElement("canvas"); n.width = c.width; n.height = c.height; const g = n.getContext("2d"); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return n; };
    const kidPal = { h: "#4a2a14", s: "#e8a878", S: "#b87850", k: "#1b1210", f: "#c08a3c", F: "#6e4620" };
    const top = ["...hhhhhh...", "..hhhhhhhh..", ".hhsssssshh.", ".hskssssksh.", ".hsssSSsssh.", "..hssssssh..", "...SssssS...", ".sffFffFffs.", "sSfffFffffSs", "..sffffffs..", "...FfFfFf..."];
    const leg1 = ["...ss..ss...", "...ss..ss...", "..SSS..SSS.."], leg2 = ["...ss...ss..", "..ss....ss..", "..SSS...SSS."];
    const bossPal = { R: "#6a9a3a", r: "#46702a", Y: "#d8c870", w: "#f4ead0", m: "#8a1a1a", k: "#f0e040" };
    const body = [
      "....................RRRRRRRR....", "...................RRRRRRRRRRR..", "..................RRRRkRRRRRRRR.", "..................RRRRRRRRRRRRRR",
      "..................RRRRRRRwwwwwww", "..................RRRRRRmmmmmmm.", ".................RRRRRRRwwwwww..", "................RRRRRRRRRRRR....",
      "..............RRRRRRRRRR........", "...........RRRRRrRRRRRRR........", "........RRrRRRrRRRrRRRRRRR......", "......RRRrRRRRrRRRRrRRRRRRRR....",
      "....RRRRRRRRRRRRRRYYYYYRRR.R....", "...RRRRRRRRRRRRRRYYYYYYRR.RR....", "..RRRRRRRRRRRRRRRYYYYYYRR.......", ".RRRRRRrRRRRRRRRRYYYYYRR........",
      "RRRR.....RRRRRRRRRYYYRR.........", "RR.......RRRRRRRRRRRRRR.........", "R........RRRRRRRRRRRRR.........."];
    const bl1 = [".........RRRRR....RRRR..........", ".........RRRR.....RRRR..........", "..........RRR......RRR..........", "..........RRR......RRR..........", ".........RRRR.....RRRR..........", "........wRwRw....wRwRw.........."];
    const bl2 = ["..........RRRR...RRRR...........", "........RRRR.......RRR..........", ".......RRR..........RRR.........", ".......RRR..........RRR.........", "......RRRR.........RRRR.........", ".....wRwRw.........wRwRw........"];
    const kid = [make(top.concat(leg1), kidPal), make(top.concat(leg2), kidPal)];
    const boss = [flip(make(body.concat(bl1), bossPal)), flip(make(body.concat(bl2), bossPal))];
    return { kid, boss, bossHit: flip(make(body.concat(bl1), bossPal, true)), kw: kid[0].width, kh: kid[0].height, bw: boss[0].width, bh: boss[0].height };
  })();

  // Sprites shared with the games live in each game; these are small preview versions.
  function drawHive(ctx, x, ground, s) {
    ctx.fillStyle = "#f7b52c"; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const w = s * (1.1 - i * .25);
      ctx.beginPath(); ctx.ellipse(x, ground - s * .35 - i * s * .55, w, s * .35, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#0b0d0a"; ctx.beginPath(); ctx.arc(x, ground - s * .45, s * .18, 0, Math.PI * 2); ctx.fill();
  }
  function drawHoney(ctx, x, y) {
    ctx.fillStyle = "#f7b52c"; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
    Arcade.roundRect(ctx, x - 8, y - 8, 16, 18, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e63b2e"; ctx.fillRect(x - 9, y - 11, 18, 5);
  }
  function drawBerry(ctx, x, y, r) {
    ctx.fillStyle = "#e63b2e"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9b90"; ctx.beginPath(); ctx.arc(x - r * .35, y - r * .35, r * .3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6cc63a"; ctx.fillRect(x - 1, y - r - 3, 2, 4);
  }
  function drawCan(ctx, x, y, s, up) {
    // raccoon peeking out
    if (up > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x - s * 2, y - s * 3, s * 4, s * 3); ctx.clip();
      const ry = y - up * s * 1.4;
      ctx.fillStyle = "#8a8f96"; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sx * s * .55, ry - s * .6, s * .28, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(x, ry, s * .8, s * .7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1a1c1f"; ctx.beginPath(); ctx.ellipse(x, ry - s * .1, s * .7, s * .22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sx * s * .3, ry - s * .1, s * .09, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    ctx.fillStyle = "#5d6656"; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, s * 1.1, s * .35, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .85, s * .22, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawTaco(ctx, x, y, s, jab) {
    ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
    // filling peeking out of the shell
    ctx.fillStyle = "#6cc63a"; ctx.beginPath(); ctx.ellipse(x, y - s * .55, s * .95, s * .3, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#e63b2e"; for (const dx of [-.5, 0, .5]) { ctx.beginPath(); ctx.arc(x + dx * s, y - s * .62, s * .14, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#f2c14e"; ctx.beginPath(); ctx.ellipse(x, y - s * .5, s, s * .9, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e63b2e"; ctx.fillRect(x - s * .9, y - s * .3, s * 1.8, s * .16); // bandana
    ctx.fillStyle = "#fff"; for (const dx of [-.25, .2]) { ctx.beginPath(); ctx.arc(x + dx * s, y - s * .02, s * .13, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#000"; for (const dx of [-.2, .25]) { ctx.beginPath(); ctx.arc(x + dx * s, y, s * .06, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#c81e1e"; // boxing gloves
    ctx.beginPath(); ctx.arc(x + s * (1.1 + jab * 1.3), y - s * .1, s * .3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + s * .9, y + s * .3, s * .28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  function drawRavioli(ctx, x, y, s, knock) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(knock * .5);
    ctx.globalAlpha = .9;
    ctx.fillStyle = "#f6a6c8"; ctx.strokeStyle = "#0b0d0a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, -s); ctx.lineTo(s, s * .6);
    for (let i = 4; i >= 0; i--) ctx.quadraticCurveTo(-s + (i + .5) * s * .4, s * (i % 2 ? .6 : 1.1), -s + i * s * .4, s * .6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = "#1b1030";
    if (knock > .2) { ctx.font = `${s * .6}px sans-serif`; ctx.textAlign = "center"; ctx.fillText("x  x", 0, -s * .1); }
    else for (const dx of [-.4, .4]) { ctx.beginPath(); ctx.ellipse(dx * s, -s * .25, s * .14, s * .22, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, s * .25, s * .2, s * (.12 + knock * .1), 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---- build the floor ----
  const cabs = [...games.map(cabinet), cabinet(null)];
  cabs.forEach((c) => grid.append(c.node));

  const live = new Set();
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => entries.forEach((en) => {
        const c = cabs.find((x) => x.canvas === en.target);
        if (en.isIntersecting) live.add(c); else live.delete(c);
      }))
    : null;

  cabs.forEach((c) => {
    c.ctx = Arcade.setupCanvas(c.canvas, W, H);
    c.canvas.style.aspectRatio = "4 / 3";
    attract[c.slug](c.ctx, 1.3);
    if (io) io.observe(c.canvas); else live.add(c);
  });

  if (!reduceMotion) {
    let last = 0;
    const loop = (now) => {
      const t = now / 1000;
      // the static screen only needs ~12fps to look right
      const noiseTick = now - last > 80;
      for (const c of live) {
        if (c.slug === "soon") { if (noiseTick) attract.soon(c.ctx); continue; }
        attract[c.slug](c.ctx, t);
      }
      if (noiseTick) last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---- hero extras ----
  document.getElementById("random").addEventListener("click", () => {
    const g = games[Math.floor(Math.random() * games.length)];
    const c = cabs.find((x) => x.slug === g.slug);
    c.node.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    c.node.focus({ preventScroll: true });
  });

  const tokens = Arcade.store.get("gba:tokens", 0);
  if (tokens > 0) {
    const t = document.getElementById("tokens");
    t.textContent = `🪙 ${tokens} token${tokens === 1 ? "" : "s"} played`;
    t.hidden = false;
  }
})();
