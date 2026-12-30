// Flat, top-down pixel table in the Pitboss layout: green felt, red stitched rail, dealer on the
// top-left, you opposite (bottom-right). Drawn on a small canvas that is scaled up with
// nearest-neighbour filtering, so every pixel shows.
import { TIERS } from './ladder.js';

const INK = '#120a09', GOLD = '#d9b25c', GOLD_HI = '#f0cf86', CREAM = '#fff1cf';
const RED = '#8f2a2c', FELT = '#1f6b4a', TEAL = '#9dffd9', TEAL2 = '#1f9c7a', GREEN_HI = '#7fd96a';
const TAU = Math.PI * 2;

// 3x5 pixel digits
const FONT = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'],
};
const STACK_OFFSETS = [[0, 6], [-15, 2], [15, 2], [-15, -4], [15, -4]];

function dieShape(type, R) {
  switch (type) {
    case 'd4': return [[0, -R], [R * 0.95, R * 0.7], [-R * 0.95, R * 0.7]];
    case 'd8': return [[0, -R], [R, 0], [0, R], [-R, 0]];
    case 'd10': return [[0, -R], [R * 0.92, -R * 0.25], [R * 0.6, R * 0.85], [-R * 0.6, R * 0.85], [-R * 0.92, -R * 0.25]];
    case 'd20': return Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU - Math.PI / 2; return [Math.cos(a) * R, Math.sin(a) * R]; });
    default: return [[-R, -R], [R, -R], [R, R], [-R, R]];   // d6
  }
}

export function createTable(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  let W = 432, H = 270, vw = 1280, vh = 800, base = null, time = 0, ROLL_Y = 0, PAD_Y = 0;
  const imgs = { dealer: null, player: null };
  const marks = { 1: 'idle', 2: 'idle', 3: 'idle', 4: 'idle' };   // idle | selected | won | burned
  const stacks = new Map();   // "tier:slot" -> { tier, slot, amount, grow, state, t }
  const dice = [];
  const parts = [];

  // ---------- layout (design pixels) ----------
  const cx0 = () => W * 0.5;
  const sp = () => Math.min(W * 0.1, 48);
  const colX = (tier) => cx0() + (tier - 2.5) * sp();
  const DEALER = { x: () => W * 0.245, get bottom() { return H * 0.5; }, get h() { return H * 0.34; } };
  const PLAYER = { x: () => W * 0.755, get bottom() { return H * 1.02; }, get h() { return H * 0.42; } };
  const anchors = {
    pad: (t) => ({ x: colX(t), y: PAD_Y }),
    roll: (t) => ({ x: colX(t), y: ROLL_Y }),
    dealerHand: () => ({ x: DEALER.x() + 22, y: DEALER.bottom - DEALER.h * 0.4 }),
    dealerHead: () => ({ x: DEALER.x(), y: DEALER.bottom + H * 0.035 }),
    playerHead: () => ({ x: PLAYER.x(), y: PLAYER.bottom - PLAYER.h + PLAYER.h * 0.12 }),
  };

  // ---------- static background, built once per size ----------
  function ellipsePath(g, cx, cy, rx, ry) { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); }

  function buildBase() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const cx = W / 2, cy = H / 2, rx = W * 0.485, ry = H * 0.49;

    // dark wood floor
    g.fillStyle = '#1b1014'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 9) { g.fillStyle = '#2a1820'; g.fillRect(0, y, W, 1); }

    // red rail with gold stitches
    ellipsePath(g, cx, cy, rx, ry); g.fillStyle = RED; g.fill();
    g.fillStyle = '#6e1d22';
    for (let i = 0; i < 200; i++) {
      const a = (i / 200) * TAU;
      g.fillRect(Math.round(cx + Math.cos(a) * (rx - 1.5)), Math.round(cy + Math.sin(a) * (ry - 1.5)), 1, 1);
    }
    for (let i = 0; i < 110; i++) {
      const a = (i / 110) * TAU;
      g.fillStyle = GOLD;
      g.fillRect(Math.round(cx + Math.cos(a) * (rx - 3.5)) - 1, Math.round(cy + Math.sin(a) * (ry - 3.5)), 3, 1);
    }

    // felt
    const frx = rx - 6, fry = ry - 6;
    ellipsePath(g, cx, cy, frx, fry); g.fillStyle = FELT; g.fill();
    g.save();
    ellipsePath(g, cx, cy, frx, fry); g.clip();
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = 20 + Math.random() * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, Math.random() < 0.5 ? 'rgba(120,210,160,0.13)' : 'rgba(0,25,12,0.16)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < W * H * 0.12; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      g.fillRect(Math.floor(Math.random() * W), Math.floor(Math.random() * H), 1, 1);
    }
    // gold table lines (as in Pitboss)
    g.strokeStyle = GOLD; g.lineWidth = 1;
    g.beginPath(); g.ellipse(cx, cy, frx * 0.84, fry * 0.84, 0, Math.PI * 0.98, Math.PI * 1.32); g.stroke();
    g.beginPath(); g.ellipse(cx, cy, frx * 0.9, fry * 0.9, 0, Math.PI * 1.7, Math.PI * 2.02); g.stroke();
    g.beginPath(); g.ellipse(cx, cy, frx * 0.9, fry * 0.9, 0, Math.PI * 0.4, Math.PI * 0.62); g.stroke();
    g.restore();

    // ladder rails and dealer roll spots
    const x1 = colX(1) - sp() * 0.5, x2 = colX(4) + sp() * 0.5;
    g.strokeStyle = 'rgba(217,178,92,0.5)'; g.lineWidth = 1; g.setLineDash([2, 2]);
    for (const y of [ROLL_Y, PAD_Y]) { g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke(); }
    for (let t = 1; t <= 4; t++) { g.beginPath(); g.moveTo(colX(t), ROLL_Y + 22); g.lineTo(colX(t), PAD_Y - 24); g.stroke(); }
    g.strokeStyle = 'rgba(217,178,92,0.8)';
    for (let t = 1; t <= 4; t++) { g.beginPath(); g.arc(colX(t), ROLL_Y, 20, 0, TAU); g.stroke(); }
    g.setLineDash([]);
    return c;
  }

  // ---------- drawing helpers ----------
  function px(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  function digits(str, cx, cy, color, k = 1) {
    str = String(str).replace(/[^0-9]/g, '') || '0';
    const w = (str.length * 3 + (str.length - 1)) * k;
    const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - 2.5 * k);
    const draw = (ox, oy, col) => {
      [...str].forEach((ch, i) => FONT[ch].forEach((row, y) => {
        for (let x = 0; x < 3; x++) if (row[x] === '1') px(x0 + (i * 4 + x) * k + ox * k, y0 + y * k + oy * k, k, k, col);
      }));
    };
    draw(-1, 0, INK); draw(1, 0, INK); draw(0, -1, INK); draw(0, 1, INK);
    draw(0, 0, color);
  }

  function drawPad(tier, x, y) {
    const T = TIERS[tier - 1], m = marks[tier];
    const w = 40, h = 25;
    ctx.save();
    ctx.globalAlpha = m === 'burned' ? 0.5 : 1;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
    ctx.fillStyle = m === 'burned' ? '#2b2326' : T.color; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4, 2);
    ctx.strokeStyle = 'rgba(217,178,92,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    digits(String(tier), x, y, m === 'burned' ? '#8d8585' : CREAM, 2);

    if (m === 'selected') {
      ctx.save();
      ctx.setLineDash([2, 2]); ctx.lineDashOffset = -time * 8;
      ctx.beginPath(); ctx.roundRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 4);
      ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
    if (m === 'won') {
      ctx.save(); ctx.beginPath(); ctx.roundRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 4);
      ctx.strokeStyle = GREEN_HI; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    }
  }

  function drawStack(s) {
    const p = anchors.pad(s.tier);
    const n = Math.min(9, Math.max(1, Math.ceil(s.amount / 5)));
    const shown = Math.ceil(n * Math.min(1, s.grow));
    if (shown <= 0) return;
    const [ox, oy] = STACK_OFFSETS[s.slot % STACK_OFFSETS.length];
    ctx.save();
    if (s.state === 'burn') ctx.globalAlpha = Math.max(0, 1 - s.t);
    const bx = Math.round(p.x + ox);
    for (let k = 0; k < shown; k++) {
      const y = Math.round(p.y + oy - k * 3);
      px(bx - 9, y - 4, 18, 6, INK);
      px(bx - 8, y - 4, 16, 5, GOLD);
      px(bx - 6, y - 4, 5, 2, GOLD_HI);
    }
    // soul-coin on top: teal core
    const top = Math.round(p.y + oy - (shown - 1) * 3) - 4;
    px(bx - 3, top, 6, 3, TEAL2); px(bx - 2, top, 3, 2, TEAL);
    ctx.restore();
  }

  function standee(img, x, bottom, h) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, bottom - 1, w * 0.36, 3, 0, 0, TAU); ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x - w / 2, bottom - h, w, h);
    ctx.restore();
  }

  function drawDie(d, x, y, shown, rot, sq) {
    const R = d.type === 'd6' ? 15 : 17;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + R * 0.85, R * 0.9, R * 0.3, 0, 0, TAU); ctx.fill();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, sq);
    ctx.beginPath();
    dieShape(d.type, R).forEach(([px_, py_], i) => (i ? ctx.lineTo(px_, py_) : ctx.moveTo(px_, py_)));
    ctx.closePath();
    ctx.fillStyle = d.color; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // every die shows its number
    ctx.save(); ctx.translate(x, y + (d.type === 'd4' ? 4 : 0)); ctx.rotate(rot); ctx.scale(1, sq);
    digits(String(shown), 0, 0, CREAM, 2);
    ctx.restore();
  }

  function spawn(x, y, vx, vy, life, color) { parts.push({ x, y, vx, vy, life, max: life, color }); }
  function burstDust(x, y, color, n) {
    for (let i = 0; i < n; i++) spawn(x, y, (Math.random() - 0.5) * 30, -(Math.random() * 25), 0.5 + Math.random() * 0.5, color);
  }

  // ---------- public API ----------
  const api = {
    anchors,

    resize(w, h) {
      vw = w; vh = h;
      const scale = h / 270;
      W = Math.round(w / scale); H = Math.round(h / scale);
      ROLL_Y = H * 0.38; PAD_Y = H * 0.64;
      canvas.width = W; canvas.height = H;
      base = buildBase();
      return W;
    },
    toScreen(x, y) { return { x: (x * vw) / W, y: (y * vh) / H }; },
    get size() { return { W, H }; },

    setDealer(url) { const img = new Image(); img.src = url; imgs.dealer = img; },
    setPlayer(key) { const img = new Image(); img.src = `assets/chars/${key}_front_upper.png`; imgs.player = img; },

    setMark(tier, mark) { marks[tier] = mark; },

    // Soul coins on a tier's pad. Slot 0 is you, 1-4 are the other players.
    setStack(tier, slot, amount) {
      const key = `${tier}:${slot}`, s = stacks.get(key);
      if (amount <= 0) { if (s && s.state !== 'burn') s.state = 'fade'; return; }
      if (s && s.state !== 'burn') { s.amount = amount; s.state = 'grow'; return; }
      stacks.set(key, { tier, slot, amount, grow: 0, state: 'grow', t: 0 });
    },
    clearStacks() { for (const s of stacks.values()) if (s.state !== 'burn') s.state = 'fade'; },
    burnStack(tier) {
      for (const s of stacks.values()) if (s.tier === tier && s.state !== 'burn') { s.state = 'burn'; s.t = 0; }
      const p = anchors.pad(tier);
      burstDust(p.x, p.y - 4, TEAL, 22);
    },
    burst(tier, kind) {
      const p = anchors.pad(tier);
      if (kind === 'hold') burstDust(p.x, p.y - 4, GOLD_HI, 16);
    },

    // Throw one die: it flicks through faces, then settles on `value`. Resolves with the value.
    throwDie({ tier, value, from, to }) {
      const T = TIERS[tier - 1];
      return new Promise((resolve) => {
        dice.push({
          type: T.die, sides: T.sides, color: T.color, value, shown: 1, flick: 0,
          sx: from.x, sy: from.y, tx: to.x, ty: to.y, x: from.x, y: from.y,
          t: 0, dur: 1.9 + Math.random() * 0.35, rot: 0, spin: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 5),
          sq: 1, done: false, resolve,
        });
      });
    },
    clearDice() { dice.length = 0; },

    draw(t, dt) {
      time = t;
      if (!base) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(base, 0, 0);

      for (let tier = 1; tier <= 4; tier++) drawPad(tier, colX(tier), PAD_Y);

      for (const [key, s] of stacks) {
        if (s.state === 'grow') s.grow = Math.min(1, s.grow + dt * 4);
        else if (s.state === 'fade') { s.grow -= dt * 4; if (s.grow <= 0) { stacks.delete(key); continue; } }
        else if (s.state === 'burn') { s.t += dt; if (s.t >= 1) { stacks.delete(key); continue; } }
        drawStack(s);
      }

      // Burned pads smoulder, won pads sparkle
      for (let tier = 1; tier <= 4; tier++) {
        const p = anchors.pad(tier);
        if (marks[tier] === 'burned' && Math.random() < 0.3) spawn(p.x + (Math.random() - 0.5) * 16, p.y - 5, (Math.random() - 0.5) * 4, -(8 + Math.random() * 8), 0.9 + Math.random() * 0.6, TEAL);
        if (marks[tier] === 'won' && Math.random() < 0.05) spawn(p.x + (Math.random() - 0.5) * 20, p.y + (Math.random() - 0.5) * 12, 0, -4, 0.8, GOLD_HI);
      }

      standee(imgs.dealer, DEALER.x(), DEALER.bottom, DEALER.h);
      standee(imgs.player, PLAYER.x(), PLAYER.bottom, PLAYER.h);

      // dice
      for (let i = dice.length - 1; i >= 0; i--) {
        const d = dice[i];
        if (!d.done) {
          d.t += dt;
          const p = Math.min(1, d.t / d.dur), e = 1 - (1 - p) * (1 - p);
          d.x = d.sx + (d.tx - d.sx) * e;
          d.y = d.sy + (d.ty - d.sy) * e - Math.sin(p * Math.PI) * H * 0.3;
          d.rot = d.spin * (1 - p) * (1 - p);
          d.flick -= dt;
          // Faces keep changing for the whole flight, slowing down as the die lands
          if (p < 0.97 && d.flick <= 0) { d.shown = 1 + Math.floor(Math.random() * d.sides); d.flick = 0.05 + 0.16 * p * p; }
          if (p >= 1) {
            d.done = true; d.x = d.tx; d.y = d.ty; d.shown = d.value; d.rot = 0; d.sq = 0.6;
            burstDust(d.tx, d.ty + 4, GOLD_HI, 8);
            d.resolve(d.value);
          }
        } else {
          d.sq += (1 - d.sq) * Math.min(1, dt * 12);
        }
        drawDie(d, d.x, d.y, d.shown, d.rot, d.sq);
      }

      // particles
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        q.life -= dt;
        if (q.life <= 0) { parts.splice(i, 1); continue; }
        q.x += q.vx * dt; q.y += q.vy * dt;
        ctx.globalAlpha = Math.max(0, q.life / q.max);
        px(q.x, q.y, 1, 1, q.color);
      }
      ctx.globalAlpha = 1;
    },
  };
  return api;
}
