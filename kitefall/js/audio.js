// All sound is synthesised: wind, cables, impacts, and an original score that follows the action.
const N = m => 440 * 2 ** ((m - 69) / 12);
// 16 bars. Chords as [bass, tones]; the tune is Kite's theme, in bar/beat steps.
const CH = [[38, [62, 66, 69]], [37, [61, 64, 69]], [35, [59, 62, 66]], [43, [59, 62, 67]], [38, [62, 66, 69]], [42, [61, 66, 69]], [43, [62, 67, 71]], [45, [61, 64, 69]], [35, [59, 62, 66]], [42, [57, 61, 66]], [43, [59, 62, 67]], [38, [57, 62, 66]], [40, [59, 64, 67]], [43, [59, 62, 67]], [45, [62, 64, 69]], [45, [61, 64, 69]]];
const TUNE = [[0, 62, 3], [3, 69, 5], [8, 67, 2], [10, 66, 2], [12, 64, 4], [16, 66, 3], [19, 71, 5], [24, 69, 8], [32, 62, 3], [35, 69, 5], [40, 71, 2], [42, 73, 2], [44, 74, 4], [48, 71, 6], [54, 69, 2], [56, 69, 8], [64, 74, 3], [67, 73, 1], [68, 71, 4], [72, 69, 6], [78, 66, 2], [80, 67, 3], [83, 71, 5], [88, 69, 8], [96, 67, 3], [99, 71, 5], [104, 74, 4], [108, 76, 4], [112, 76, 6], [118, 74, 2], [120, 73, 8]];

export class Sound {
  constructor() { this.on = false; this.vol = { music: 0.6, sfx: 0.8 }; this.level = 0; this.want = 0; }
  start() {
    if (this.on) { this.c.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.on = true;
    const out = c.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(c.destination); this.out = out; this.loadVoices();
    this.music = c.createGain(); this.sfx = c.createGain(); this.music.gain.value = this.vol.music * 0.55; this.sfx.gain.value = this.vol.sfx; this.music.connect(out); this.sfx.connect(out);
    const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate); for (let h = 0; h < 2; h++) { const d = ir.getChannelData(h); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.music); this.revS = c.createGain(); this.revS.gain.value = 0.22; this.revS.connect(this.rev);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(); return { fl, g }; };
    this.wind = loop('bandpass', 400, 0.7); this.wind2 = loop('highpass', 2600, 0.4); this.city = loop('lowpass', 170, 0.6);
    this.lay = {}; for (const k of ['pad', 'bass', 'ost', 'drum', 'brass']) { const g = c.createGain(); g.gain.value = 0; g.connect(this.music); const s = c.createGain(); s.gain.value = k === 'bass' || k === 'drum' ? 0.12 : 0.55; g.connect(s); s.connect(this.rev); this.lay[k] = g; }
    this.step = 0; this.next = c.currentTime + 0.1; this.timer = setInterval(() => this.sched(), 60);
  }
  // spoken lines load after the game does; until then the subtitles carry on alone
  async loadVoices() { if (this.vo) return; try { this.vo = await import('./voices.js'); this.buf = {}; } catch { this.vo = null; } }
  async clip(id) { if (this.buf[id]) return this.buf[id]; const s = atob(this.vo.CLIPS[id]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return (this.buf[id] = await this.c.decodeAudioData(u.buffer)); }
  async speak(id, { v = 1, pan = 0, story = false } = {}) {
    if (!this.on || !this.vo?.CLIPS[id] || !(this.vol.voice > 0)) return; const turn = story ? (this.turn = (this.turn || 0) + 1) : 0;
    let b; try { b = await this.clip(id); } catch { return; } if (story && turn !== this.turn) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.(); s.buffer = b; g.gain.value = v * this.vol.voice * 1.5; s.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out); if (!story) g.connect(this.revS);
    if (story) { this.hush(); this.line = s; this.lineEnd = c.currentTime + b.duration; this.music.gain.setTargetAtTime(this.vol.music * 0.24, c.currentTime, 0.12); this.music.gain.setTargetAtTime(this.vol.music * 0.55, c.currentTime + b.duration, 0.5); } s.start(); this.said = (this.said || 0) + 1; return b.duration;
  }
  hush() { try { this.line?.stop(); } catch { /* already over */ } this.line = null; this.lineEnd = 0; }
  // a short shout, picked so the same one is not heard twice running; never over a story line
  shout(who, ev, o = {}) {
    if (!this.on || !this.vo) return; const t = this.c.currentTime, L = this.vo.BARKS[who]?.[ev]; if (!L || t < (this.lineEnd || 0) + 0.2 || t < (this.nextShout || 0)) return; this.heard ||= {}; const k = who + ev; let i = (Math.random() * L.length) | 0; if (L.length > 1 && i === this.heard[k]) i = (i + 1) % L.length; this.heard[k] = i; this.nextShout = t + (o.gap ?? 1.7); this.speak(L[i], o);
  }
  setVol(k, v) { this.vol[k] = v; if (this.on && this[k]) this[k].gain.setTargetAtTime(k === 'music' ? v * 0.55 : v, this.c.currentTime, 0.05); }
  frame(speed, alt, mode) { // mode: 0 calm, 1 flying, 2 fight
    if (!this.on) return; const t = this.c.currentTime, s = Math.min(1, speed / 62), g = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k);
    g(this.wind.g.gain, s * s * 0.55); g(this.wind.fl.frequency, 280 + s * 1150); g(this.wind2.g.gain, s ** 3 * 0.14); g(this.city.g.gain, 0.34 * Math.exp(-Math.max(0, alt) / 45) + 0.05);
    const L = this.lay; g(L.pad.gain, mode === 2 ? 0.3 : 0.52, 1); g(L.bass.gain, mode ? 0.6 : 0.2, 1); g(L.ost.gain, mode === 2 ? 0.55 : mode ? 0.42 : 0.1, 1); g(L.drum.gain, mode === 2 ? 0.95 : mode ? 0.55 : 0, 0.8); g(L.brass.gain, mode === 1 ? 0.62 : mode === 2 ? 0.4 : 0.14, 1);
  }
  duck(k) { if (this.on) this.c.destination && this.music.gain.setTargetAtTime(this.vol.music * 0.55 * k, this.c.currentTime, 0.1); }
  tone(dst, type, f, t, d, v, { a = 0.01, r = 0.1, lp = 0, det = 0, to = 0 } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + d - r)); g.gain.exponentialRampToValueAtTime(0.0008, t + d + r);
    if (lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(lp * 0.45, t); f2.frequency.linearRampToValueAtTime(lp, t + a * 1.5 + 0.02); o.connect(f2); f2.connect(g); } else o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + r + 0.05);
  }
  hiss(dst, t, d, v, type, f, q = 1, to = 0) { const c = this.c, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, Math.random()); s.stop(t + d + 0.02); }
  sched() {
    const c = this.c; if (c.state !== 'running') { this.next = c.currentTime + 0.1; return; } const S = 60 / 116 / 2; // eighth notes
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.22) {
      const n = this.step % 128, t = this.next, bar = (n / 8) | 0, b = n % 8, [bass, tn] = CH[bar], L = this.lay;
      if (b === 0) for (const m of tn) for (const d of [-7, 6]) this.tone(L.pad, 'sawtooth', N(m), t, S * 8, 0.035, { a: 0.5, r: 0.7, lp: 1100, det: d });
      if (b === 0) this.tone(L.pad, 'sine', N(tn[2] + 12), t, S * 8, 0.03, { a: 0.8, r: 0.8 });
      if ([0, 3, 6].includes(b)) this.tone(L.bass, 'triangle', N(bass), t, S * (b === 6 ? 1.6 : 2.6), 0.34, { a: 0.015, r: 0.12, lp: 700 });
      const pat = [0, 1, 2, 1, 0, 2, 1, 2], m = tn[pat[b]] + 12; this.tone(L.ost, 'sawtooth', N(m), t, S * 0.42, 0.075, { a: 0.008, r: 0.09, lp: 2600, det: -5 }); this.tone(L.ost, 'sawtooth', N(m - 12), t + S / 2, S * 0.36, 0.05, { a: 0.008, r: 0.08, lp: 1900, det: 5 });
      if (b === 0 || b === 5) { this.tone(L.drum, 'sine', 92, t, 0.24, 0.62, { a: 0.003, r: 0.16, to: 44 }); this.hiss(L.drum, t, 0.05, 0.14, 'lowpass', 900); }
      if (b === 2 || b === 6) this.hiss(L.drum, t, 0.16, 0.2, 'bandpass', 1500, 0.7); this.hiss(L.drum, t, 0.045, b % 2 ? 0.05 : 0.085, 'highpass', 7600); if (bar % 4 === 3 && b >= 6) for (const k of [0, 0.5]) this.tone(L.drum, 'sine', 130 - b * 5, t + S * k, 0.12, 0.35, { a: 0.003, to: 74 }); if (n === 0) this.hiss(L.drum, t, 1.7, 0.16, 'highpass', 5200);
      for (const [s, p, d] of TUNE) if (s === n) { for (const x of [-6, 5]) this.tone(L.brass, 'sawtooth', N(p), t, S * d * 0.93, 0.085, { a: 0.05, r: 0.14, lp: 1900, det: x }); this.tone(L.brass, 'triangle', N(p - 12), t, S * d * 0.93, 0.12, { a: 0.05, r: 0.14 }); }
      if (this.retro) { // tomorrow hums along on a wavering theremin, over vibraphone
        for (const [s, p, d] of TUNE) if (s === n) { const T = S * d * 0.95, o = c.createOscillator(), lf = c.createOscillator(), lg = c.createGain(), g = c.createGain(); o.frequency.setValueAtTime(this.lastF || N(p + 12), t); o.frequency.exponentialRampToValueAtTime(N(p + 12), t + 0.12); this.lastF = N(p + 12); lf.frequency.value = 5.6; lg.gain.value = 9; lf.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.075, t + 0.12); g.gain.setTargetAtTime(0, t + T, 0.08); o.connect(g); g.connect(L.pad); o.start(t); lf.start(t); o.stop(t + T + 0.5); lf.stop(t + T + 0.5); }
        if (b % 2 === 0) this.tone(L.pad, 'sine', N(tn[(n / 2 | 0) % 3] + 24), t, S * 0.3, 0.05, { a: 0.003, r: 0.5 });
      }
      this.step++; this.next += S;
    }
  }
  play(k, v = 1) {
    if (!this.on || this.c.state !== 'running') return; const t = this.c.currentTime, d = this.sfx, T = this.tone.bind(this, d), H = this.hiss.bind(this, d);
    ({
      boom: () => { H(t, 0.09, 1 * v, 'highpass', 1400, 0.7, 500); H(t, 1.9, 1.1 * v, 'lowpass', 2400, 0.6, 60); T('sine', 92, t, 0.95, 1.1 * v, { a: 0.001, to: 22 }); T('triangle', 48, t + 0.03, 1.3, 0.5 * v, { a: 0.01, to: 25 }); for (let i = 0; i < 9; i++) H(t + 0.35 + Math.random() * 1.1, 0.04, 0.2 * v, 'bandpass', 2600 + Math.random() * 3800, 6); },
      line: () => { H(t, 0.14, 0.4 * v, 'bandpass', 5200, 2.5, 1300); T('triangle', 1500, t, 0.09, 0.09, { a: 0.002, to: 420 }); T('sine', 190, t + 0.07, 0.12, 0.22, { a: 0.003, to: 120 }); },
      release: () => H(t, 0.22, 0.22 * v, 'bandpass', 900, 1.2, 2800), zip: () => { H(t, 0.3, 0.5, 'bandpass', 700, 1.4, 3600); T('sawtooth', 160, t, 0.16, 0.05, { lp: 1200, to: 520 }); },
      perfect: () => { T('sine', 1174, t, 0.09, 0.09); T('sine', 1760, t + 0.06, 0.2, 0.08); }, jump: () => H(t, 0.13, 0.2, 'bandpass', 600, 1, 1300), land: () => { H(t, 0.16, 0.35 * v, 'lowpass', 500); T('sine', 105, t, 0.1, 0.4 * v, { a: 0.002, to: 48 }); }, step: () => H(t, 0.05, 0.07 * v, 'bandpass', 900 + Math.random() * 500, 1.4),
      hit: () => { H(t, 0.1, 0.6, 'bandpass', 1300, 0.8, 380); T('sine', 170, t, 0.12, 0.65, { a: 0.001, to: 52 }); T('square', 85, t, 0.05, 0.12, { lp: 500 }); }, heavy: () => { H(t, 0.3, 0.75, 'lowpass', 1600, 0.8, 160); T('sine', 130, t, 0.32, 0.9, { a: 0.001, to: 34 }); },
      whiff: () => H(t, 0.13, 0.2, 'bandpass', 1100, 1.6, 2400), dodge: () => H(t, 0.22, 0.3, 'bandpass', 2100, 1.5, 500), slow: () => { T('sine', 420, t, 0.55, 0.13, { to: 95 }); H(t, 0.6, 0.18, 'lowpass', 2600, 0.7, 220); },
      crash: () => { H(t, 0.22, 0.8 * v, 'bandpass', 900, 0.7, 260); H(t + 0.02, 0.5, 0.4 * v, 'highpass', 3600, 0.8, 1800); T('square', 96, t, 0.09, 0.3 * v, { lp: 600, a: 0.001, to: 38 }); for (let i = 0; i < 5; i++) H(t + 0.08 + Math.random() * 0.35, 0.03, 0.25 * v, 'bandpass', 4200 + Math.random() * 3000, 7); },
      horn: () => { for (const f of this.retro ? [523, 659] : [392, 494]) T(this.retro ? 'triangle' : 'sawtooth', f, t, 0.32, 0.09 * v, { lp: 1800, a: 0.02 }); }, alarm: () => { T('square', 880, t, 0.16, 0.035 * v, { lp: 2600 }); T('square', 660, t + 0.26, 0.16, 0.035 * v, { lp: 2600 }); },
      rewrite: () => { H(t, 6, 0.6, 'bandpass', 180, 0.8, 5200); T('sine', 55, t, 6, 0.5, { a: 1.5, to: 220, r: 1.5 }); [50, 57, 62, 66, 69, 74, 78, 81].forEach((m, i) => { T('triangle', N(m), t + 1 + i * 0.55, 5.5 - i * 0.4, 0.07, { a: 0.4, r: 1.5 }); }); },
      sense: () => { T('sine', 1480, t, 0.07, 0.07); T('sine', 1976, t + 0.07, 0.09, 0.06); }, shot: () => { H(t, 0.15, 0.45, 'highpass', 900, 0.7); T('square', 240, t, 0.08, 0.14, { a: 0.001, to: 60 }); }, hurt: () => { T('sawtooth', 210, t, 0.16, 0.18, { lp: 800, to: 85 }); H(t, 0.12, 0.4, 'lowpass', 900); },
      pick: () => [74, 78, 81, 86].forEach((m, i) => T('triangle', N(m), t + i * 0.07, 0.16, 0.14)), done: () => [62, 66, 69, 74, 78].forEach((m, i) => { T('sawtooth', N(m), t + i * 0.09, 0.55, 0.06, { lp: 2300, a: 0.02 }); T('triangle', N(m + 12), t + i * 0.09, 0.5, 0.07); }), ring: () => { T('sine', 988, t, 0.1, 0.13); T('sine', 1480, t + 0.05, 0.18, 0.1); }, ui: () => T('sine', 660, t, 0.05, 0.09), radio: () => { H(t, 0.07, 0.12, 'bandpass', 2300, 4); T('square', 880, t, 0.035, 0.025, { lp: 2500 }); },
      charge: () => { T('sawtooth', 70, t, 0.34, 0.1, { lp: 1800, to: 520 }); H(t, 0.36, 0.22, 'highpass', 1800, 0.8, 6500); }, thunder: () => { for (let i = 0; i < 4; i++) H(t + i * 0.022, 0.05, 0.55, 'highpass', 1800 + Math.random() * 3000); H(t, 1.1, 0.8, 'lowpass', 1300, 0.7, 70); T('sine', 95, t, 0.6, 0.9, { a: 0.001, to: 26 }); }, surge: () => { [50, 57, 62, 69].forEach((m, i) => T('sawtooth', N(m), t + i * 0.05, 1.1, 0.07, { lp: 2600, a: 0.05, r: 0.5 })); H(t, 1.5, 0.7, 'lowpass', 2200, 0.7, 80); T('sine', 60, t, 0.9, 0.9, { a: 0.002, to: 28 }); },
      zap: () => { for (let i = 0; i < 5; i++) H(t + i * 0.035, 0.045, 0.4, 'highpass', 2400 + Math.random() * 2500); T('sawtooth', 120, t, 0.28, 0.16, { lp: 1500, to: 60 }); }, stomp: () => { T('sine', 78, t, 0.55, 1, { a: 0.001, to: 24 }); H(t, 0.5, 0.7, 'lowpass', 700, 0.7, 90); }, fail: () => [57, 53, 50].forEach((m, i) => T('triangle', N(m), t + i * 0.16, 0.3, 0.15)), heal: () => [69, 74, 78].forEach((m, i) => T('sine', N(m), t + i * 0.08, 0.35, 0.12)), splash: () => H(t, 0.8, 0.6, 'lowpass', 1800, 0.6, 200),
    })[k]?.();
  }
}
