import { CHARACTERS } from './config.js';
import { TIERS, rollsNeeded, rollValues, resolveRound } from './ladder.js';
import { createTable } from './table.js';
import { sfx } from './sound.js';

const canvas = document.getElementById('c');
const world = createTable(canvas);

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------
// "Who am I?"  In Foundry this will come from game.user.character.
// Here: ?char=mikela in the URL, or the portraits in the corner.
// ------------------------------------------------------------------
const params = new URLSearchParams(location.search);
let me = Math.max(0, CHARACTERS.findIndex((c) => c.key === params.get('char')));

   // keep the narrow view clear
const bar = $('chars');
CHARACTERS.forEach((ch, i) => {
  const b = document.createElement('button');
  b.className = 'char';
  b.innerHTML = `<img src="assets/chars/${ch.key}_portrait.png" alt=""><span>${ch.name}</span>`;
  b.onclick = () => pick(i);
  bar.append(b);
});

function pick(i) {
  if (state.phase !== 'bet') return;
  me = i;
  world.setPlayer(CHARACTERS[i].key);
  [...bar.children].forEach((b, k) => b.classList.toggle('on', k === i));
  $('who').textContent = `Playing as ${CHARACTERS[i].name} (${CHARACTERS[i].desc})`;
  newRound();
}

// ------------------------------------------------------------------
// Game state
// ------------------------------------------------------------------
const BET_MIN = 1, BET_STEP = 1, NPC_STEP = 5, START_BALANCE = 10;
const state = {
  phase: 'bet',          // 'bet' -> 'roll' -> 'done'
  balance: START_BALANCE,
  round: 0,
  tier: 0,               // 0 = not chosen yet; choosing a tier starts the round
  amount: 10,
  npc: [],               // [{ ch, tier, amount, slot }]
  force: null,           // test hook: force the dealer's faces
};

const cards = [...document.querySelectorAll('.tier')];
const cardOf = (t) => cards.find((c) => +c.dataset.tier === t);
const avatar = (ch) => `<img src="assets/chars/${ch.key}_portrait.png" alt="${ch.name}" title="${ch.name}">`;

function addLog(html) {
  const log = $('log'); if (!log) return;
  const li = document.createElement('li'); li.innerHTML = html; log.prepend(li);
  while (log.children.length > 6) log.lastChild.remove();
}
const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };

// ------------------------------------------------------------------
// Floating labels in screen space
// ------------------------------------------------------------------
const tagsEl = $('tags');
function floatAt(p, text, cls = '') {
  if (!tagsEl) return;
  const { x, y } = world.toScreen(p.x, p.y);
  const el = document.createElement('div');
  el.className = 'float ' + cls; el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  tagsEl.append(el); setTimeout(() => el.remove(), 1600);
}
function banner(text, cls = '') {
  if (!tagsEl) return;
  tagsEl.querySelectorAll('.banner').forEach((b) => b.remove());
  const el = document.createElement('div');
  el.className = 'banner ' + cls; el.textContent = text;
  tagsEl.append(el); setTimeout(() => el.remove(), 2000);
}
const dealerTag = Object.assign(document.createElement('div'), { className: 'tag', textContent: 'Dealer' });
tagsEl.append(dealerTag);
function placeTags() {
  const d = world.toScreen(world.anchors.dealerHead().x, world.anchors.dealerHead().y);
  Object.assign(dealerTag.style, { left: d.x + 'px', top: d.y + 'px' });
}

// ------------------------------------------------------------------
// Betting UI
// ------------------------------------------------------------------
function myBet() { return state.amount > 0 ? { tier: state.tier, amount: state.amount } : null; }

function refreshUI() {
  const betting = state.phase === 'bet';
  set('balance', state.balance);
  set('sRound', state.round);
  set('sBet', state.amount);
  set('sPot', state.amount && state.tier ? state.amount * (1 + TIERS[state.tier - 1].payout) : 0);
  const pr = $('prompt'); if (pr) pr.hidden = !(betting && !state.tier);
  document.body.classList.toggle('picking', betting && !state.tier);
  for (const c of cards) {
    const t = +c.dataset.tier;
    c.classList.toggle('selected', t === state.tier && state.phase !== 'done');
    const stake = c.querySelector('.stake'), who = c.querySelector('.who');
    if (stake) stake.textContent = t === state.tier ? state.amount : '';
    if (who) {
      who.innerHTML = (t === state.tier ? avatar(CHARACTERS[me]) : '') +
        state.npc.filter((n) => n.placed && n.tier === t).map((n) => avatar(n.ch)).join('');
    }
  }
  for (let t = 1; t <= 4; t++) {
    world.setStack(t, 0, t === state.tier ? state.amount : 0);
    if (state.phase !== 'roll' && state.phase !== 'done') world.setMark(t, t === state.tier ? 'selected' : 'idle');
  }
  for (const id of ['chipMinus', 'chipPlus', 'chipMax', 'chipClear']) { const b = $(id); if (b) b.disabled = !betting; }
  const next = $('chipNext'); if (next) next.hidden = state.phase !== 'done';
}

function setAmount(a) {
  if (state.phase !== 'bet') return;
  const before = state.amount;
  state.amount = Math.max(BET_MIN, Math.min(state.balance, a));
  state.amount === before ? sfx.deny() : sfx.stake();
  refreshUI();
}
// Picking a tier locks in the bet and starts the round: the computer seats fill in, then the dealer rolls.
function choose(t) {
  if (state.phase !== 'bet') return;
  if (state.amount <= 0) { sfx.deny(); return; }
  state.tier = t;
  state.phase = 'fill';
  state.balance -= state.amount;
  sfx.coin();
  refreshUI();
  return playRound();
}

cards.forEach((c) => { c.onclick = () => choose(+c.dataset.tier); });
$('chipMinus') && ($('chipMinus').onclick = () => setAmount(state.amount - BET_STEP));
$('chipPlus') && ($('chipPlus').onclick = () => setAmount(state.amount + BET_STEP));
$('chipMax') && ($('chipMax').onclick = () => setAmount(state.balance));
$('chipClear') && ($('chipClear').onclick = () => setAmount(BET_MIN));
$('chipNext') && ($('chipNext').onclick = () => { sfx.next(); newRound(); });
const muteBtn = $('mute');
const paintMute = () => { if (muteBtn) { muteBtn.textContent = sfx.muted ? '\u{1F507}' : '\u{1F50A}'; muteBtn.title = sfx.muted ? 'Sound off' : 'Sound on'; } };
if (muteBtn) muteBtn.onclick = () => { sfx.setMuted(!sfx.muted); paintMute(); sfx.click(); };
paintMute();
addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') muteBtn?.click();
  if (e.key >= '1' && e.key <= '4') choose(+e.key);
  if (e.key === '+' || e.key === '=') setAmount(state.amount + BET_STEP);
  if (e.key === '-') setAmount(state.amount - BET_STEP);
  if (e.code === 'Space') { e.preventDefault(); if (state.phase === 'done') { sfx.next(); newRound(); } }
});

// ------------------------------------------------------------------
// Round flow
// ------------------------------------------------------------------
function newRound() {
  world.clearDice(); world.clearStacks();
  for (const c of cards) c.classList.remove('rolling', 'won', 'burned');
  for (let t = 1; t <= 4; t++) world.setMark(t, 'idle');
  state.phase = 'bet'; state.round++; state.tier = 0;
  state.amount = Math.min(state.amount || 10, state.balance);
  if (state.amount < BET_MIN) state.amount = Math.min(10, state.balance);
  // The other four seats are decided now but only sit down after the player picks a tier.
  state.npc = CHARACTERS.filter((_, i) => i !== me).map((ch, k) => ({
    ch, slot: k + 1, placed: false,
    tier: 1 + Math.floor(Math.pow(Math.random(), 1.3) * 4),
    amount: NPC_STEP * (1 + Math.floor(Math.random() * 4)),
  }));
  refreshUI();
}

async function playRound() {
  if (state.phase !== 'fill' || !state.tier) return;
  const mine = myBet();
  addLog(`<b>You</b> bet ${mine.amount} on tier ${mine.tier}`);
  // the computer seats fill in one by one
  for (const n of state.npc) {
    await sleep(420);
    n.placed = true; world.setStack(n.tier, n.slot, n.amount); sfx.coin();
    addLog(`${n.ch.name} bets ${n.amount} on tier ${n.tier}`);
    refreshUI();
  }
  await sleep(500);
  state.phase = 'roll';
  refreshUI();

  const bets = [
    { who: CHARACTERS[me].name, me: true, ...mine },
    ...state.npc.map((n) => ({ who: n.ch.name, me: false, tier: n.tier, amount: n.amount })),
  ];
  const count = rollsNeeded(bets);
  const rolled = rollValues(count, Math.random);
  const values = state.force ? rolled.map((v, i) => state.force[i] ?? v) : rolled;
  state.force = null;
  const { burnedFrom, outcomes } = resolveRound(bets, values);
  addLog(`<b>Round ${state.round}</b>: the dealer starts the ladder…`);
  banner('THE DEALER ROLLS', 'start'); sfx.dealerStart();
  await sleep(700);

  const last = burnedFrom || count;
  for (let t = 1; t <= last; t++) {
    const tier = TIERS[t - 1], card = cardOf(t);
    card?.classList.add('rolling');
    sfx.rattle(2.1);
    const res = { value: await world.throwDie({ tier: t, value: values[t - 1], from: world.anchors.dealerHand(), to: world.anchors.roll(t) }) };
    card?.classList.remove('rolling'); sfx.land();
    const bad = tier.lose.includes(res.value);
    addLog(`Tier ${t} · ${tier.die} → <b>${res.value}</b> ${bad ? '— <b>burns!</b>' : '— holds'}`);
    await sleep(350);
    if (bad) {
      for (let b = t; b <= 4; b++) { cardOf(b)?.classList.add('burned'); world.setMark(b, 'burned'); world.burnStack(b); }
      sfx.burn();
      banner(t === 1 ? 'THE WHOLE LADDER BURNS!' : `TIER ${['I', 'II', 'III', 'IV'][t - 1]} BURNS — AND EVERYTHING ABOVE`, 'bad');
    } else {
      card?.classList.add('won'); sfx.hold(); world.setMark(t, 'won'); world.burst(t, 'hold');
      const a = world.anchors.roll(t); floatAt({ x: a.x, y: a.y - 14 }, 'holds', '');
    }
    await sleep(700);
  }

  // Pay out
  const mineOut = outcomes.find((o) => o.me);
  state.balance += mineOut.returned;
  const net = mineOut.returned - mineOut.amount;
  const pa = world.anchors.pad(mineOut.tier), at = { x: pa.x, y: pa.y - 22 };
  floatAt(at, mineOut.won ? `+${net} souls` : `−${mineOut.amount} souls`, mineOut.won ? '' : 'bad');
  if (!burnedFrom) banner('THE LADDER HOLDS!', 'good');
  mineOut.won ? (burnedFrom ? sfx.win() : sfx.fanfare()) : sfx.lose();
  if (mineOut.won && !burnedFrom) setTimeout(sfx.win, 500);
  set('sLast', mineOut.won ? `Won ${net}` : `Lost ${mineOut.amount}`);
  for (const o of outcomes.filter((o) => !o.me)) addLog(`${o.who} (tier ${o.tier}): ${o.won ? `<b>+${o.returned - o.amount}</b>` : `lost ${o.amount}`}`);
  addLog(`<b>You</b> (tier ${mineOut.tier}): ${mineOut.won ? `<b>+${net}</b> souls` : `lost ${mineOut.amount} souls`}`);

  const broke = state.balance <= 0;
  state.phase = broke ? 'over' : 'done';
  state.amount = Math.min(mineOut.amount, Math.max(state.balance, 0));
  refreshUI();
  set('balance', state.balance);
  if (broke) setTimeout(showGameOver, 1800);   // let the result and payout text land first
  return { values, burnedFrom, outcomes };
}

// ------------------------------------------------------------------
// Game over
// ------------------------------------------------------------------
const goEl = $('gameover');
function showGameOver() {
  if (state.phase !== 'over') return;
  set('goText', `You lost everything after ${state.round} round${state.round === 1 ? '' : 's'}.`);
  goEl.hidden = false;
  $('goAgain')?.focus();
}
$('goAgain') && ($('goAgain').onclick = () => {
  sfx.next();
  goEl.hidden = true;
  state.balance = START_BALANCE;
  state.round = 0;
  set('sLast', '\u2013');
  const log = $('log'); if (log) log.innerHTML = '';
  newRound();
});

// ------------------------------------------------------------------
// Canvas sizing and loop
// ------------------------------------------------------------------
// The stage is always 1280x720; scale it to whatever window it is in.
const stage = $('stage');
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `translate(-50%,-50%) scale(${s})`;
}
function resize() { fit(); world.resize(1280, 720); placeTags(); }
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  world.draw(now / 1000, dt);
  requestAnimationFrame(frame);
}

world.setDealer('assets/chars/dealer_front_upper.png');   // front view: he faces the camera
world.setPlayer(CHARACTERS[me].key);
[...bar.children].forEach((b, k) => b.classList.toggle('on', k === me));
set('who', `Playing as ${CHARACTERS[me].name} (${CHARACTERS[me].desc})`);
$('who') && ($('who').textContent = `Playing as ${CHARACTERS[me].name} (${CHARACTERS[me].desc})`);
newRound();
requestAnimationFrame(frame);
window.__game = { state, world, playRound, newRound, choose, setTier: choose, setAmount, pick, TIERS, sfx };
