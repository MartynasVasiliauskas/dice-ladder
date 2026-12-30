// Synthesised game sounds (Web Audio, no files). Browsers only allow audio after a click or key
// press, so the context is created on the first gesture; calls before that are silently ignored.
let ctx = null, master = null, noiseBuf = null;
let muted = localStorage.getItem('ladder-muted') === '1';

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, ensure, { passive: true });

// one oscillator note with a quick envelope
function tone(freq, { at = 0, dur = 0.15, type = 'square', vol = 0.18, to = null } = {}) {
  if (!ensure() || muted) return;
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

// filtered noise burst
function noise({ at = 0, dur = 0.1, vol = 0.2, freq = 2000, q = 1, type = 'bandpass', to = null } = {}) {
  if (!ensure() || muted) return;
  const t0 = ctx.currentTime + at;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
}

export const sfx = {
  get muted() { return muted; },
  setMuted(m) {
    muted = m; localStorage.setItem('ladder-muted', m ? '1' : '0');
    if (master) master.gain.value = m ? 0 : 0.5;
  },
  unlock: ensure,

  click() { tone(520, { dur: 0.05, vol: 0.1 }); },
  deny() { tone(150, { dur: 0.12, vol: 0.12 }); },
  stake() { tone(880, { dur: 0.06, vol: 0.1 }); tone(1320, { at: 0.05, dur: 0.1, vol: 0.1 }); },

  // soul coins landing on a pad
  coin() {
    tone(1568 + Math.random() * 120, { dur: 0.09, type: 'triangle', vol: 0.16 });
    tone(2349, { at: 0.04, dur: 0.18, type: 'triangle', vol: 0.1 });
    noise({ dur: 0.03, vol: 0.05, freq: 6000 });
  },
  dealerStart() {
    tone(110, { dur: 0.35, type: 'sine', vol: 0.4, to: 55 });
    noise({ dur: 0.3, vol: 0.15, freq: 300, type: 'lowpass' });
  },
  // tumbling die: a rattle of clicks that thin out, then a thump
  rattle(dur = 1) {
    const n = Math.round(dur * 16);
    for (let i = 0; i < n; i++) {
      const p = i / n, at = dur * 0.8 * (p * p * 0.6 + p * 0.4);
      noise({ at, dur: 0.035, vol: 0.2 * (1 - p * 0.5), freq: 1500 + Math.random() * 2500, q: 3 });
    }
  },
  land() {
    tone(95, { dur: 0.14, type: 'sine', vol: 0.4, to: 55 });
    noise({ dur: 0.06, vol: 0.25, freq: 900, q: 2 });
  },
  hold() {
    tone(659, { dur: 0.12, type: 'triangle', vol: 0.2 });
    tone(988, { at: 0.1, dur: 0.25, type: 'triangle', vol: 0.2 });
  },
  burn() {
    noise({ dur: 0.9, vol: 0.3, freq: 3500, to: 200, q: 0.8 });
    tone(330, { dur: 0.7, type: 'sawtooth', vol: 0.12, to: 70 });
    tone(165, { dur: 0.9, type: 'square', vol: 0.1, to: 40 });
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.22, type: 'square', vol: 0.14 }));
    for (let i = 0; i < 6; i++) tone(1800 + Math.random() * 900, { at: 0.2 + i * 0.07, dur: 0.1, type: 'triangle', vol: 0.09 });
  },
  lose() {
    [392, 311, 247, 185].forEach((f, i) => tone(f, { at: i * 0.17, dur: 0.3, type: 'sawtooth', vol: 0.12 }));
  },
  fanfare() {
    [392, 523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.14, type: 'square', vol: 0.12 }));
    tone(1047, { at: 0.34, dur: 0.5, type: 'triangle', vol: 0.18 });
  },
  next() { tone(440, { dur: 0.07, vol: 0.1 }); tone(660, { at: 0.07, dur: 0.1, vol: 0.1 }); },
};
