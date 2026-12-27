/* Drone generator: music logic and Web Audio engine.
   Pure helpers (notes, tunings, ranges, randomizing) run in Node for tests;
   DroneEngine needs a browser AudioContext. */
(function (root) {
  'use strict';

  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLATS = { DB: 'C#', EB: 'D#', GB: 'F#', AB: 'G#', BB: 'A#', CB: 'B', FB: 'E' };
  // 5-limit just ratios above the key note, by semitone
  const JI = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8];

  function pc(name) {
    let n = String(name || '').trim().toUpperCase().replace('♯', '#').replace('♭', 'B');
    if (n.length > 1 && n[1] === 'B' && FLATS[n.slice(0, 2)]) n = FLATS[n.slice(0, 2)];
    const i = NOTES.indexOf(n.replace(/[^A-G#]/g, ''));
    return i;
  }
  // "A3", "C#5", "Bb2" -> midi number, or null
  function parseNote(s) {
    const m = String(s || '').trim().match(/^([A-Ga-g])([#b♯♭]?)(-?\d)$/);
    if (!m) return null;
    const p = pc(m[1] + (m[2] === 'b' || m[2] === '♭' ? 'b' : m[2] ? '#' : ''));
    if (p < 0) return null;
    return p + 12 * (+m[3] + 1);
  }
  function noteName(midi) { return NOTES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1); }

  // Pitch in Hz. Just intonation is tuned to the key note, which sits on equal temperament from A.
  function hz(midi, g) {
    const ref = +(g && g.ref) || 440;
    if (!g || g.intonation === 'equal') return ref * Math.pow(2, (midi - 69) / 12);
    const k = Math.max(0, pc(g.key));
    const rel = (((midi - k) % 12) + 12) % 12;
    return ref * Math.pow(2, (midi - rel - 69) / 12) * JI[rel];
  }

  // Open strings, low to high
  const TUNINGS = [
    { id: 'GDAE', name: 'G D A E (standard)', strings: ['G3', 'D4', 'A4', 'E5'], key: 'D' },
    { id: 'AEAE', name: 'A E A E (cross A)', strings: ['A3', 'E4', 'A4', 'E5'], key: 'A' },
    { id: 'ADAE', name: 'A D A E (old-time A)', strings: ['A3', 'D4', 'A4', 'E5'], key: 'A' },
    { id: 'AEAC#', name: 'A E A C# (calico)', strings: ['A3', 'E4', 'A4', 'C#5'], key: 'A' },
    { id: 'GDGD', name: 'G D G D (cross G)', strings: ['G3', 'D4', 'G4', 'D5'], key: 'G' },
    { id: 'GDGB', name: 'G D G B', strings: ['G3', 'D4', 'G4', 'B4'], key: 'G' },
    { id: 'DDAD', name: 'D D A D (dead man\u2019s)', strings: ['D3', 'D4', 'A4', 'D5'], key: 'D' },
    { id: 'DADF#', name: 'D A D F#', strings: ['D3', 'A3', 'D4', 'F#4'], key: 'D' },
    { id: 'EBEB', name: 'E B E B (cross E)', strings: ['E3', 'B3', 'E4', 'B4'], key: 'E' },
    { id: 'CGDAE', name: 'C G D A E (5-string)', strings: ['C3', 'G3', 'D4', 'A4', 'E5'], key: 'G' },
    { id: 'DADAE', name: 'D A D A E (5-string cross)', strings: ['D3', 'A3', 'D4', 'A4', 'E5'], key: 'D' }
  ];

  // What each range control means
  const PARAMS = {
    level: { label: 'Level', min: 0, max: 1, step: 0.01, fmt: v => Math.round(v * 100) + '%' },
    pitch: { label: 'Pitch drift', min: -30, max: 30, step: 1, fmt: v => (v > 0 ? '+' : '') + Math.round(v) + '\u00a2' },
    tone: { label: 'Tone', min: 1, max: 24, step: 0.5, fmt: v => v < 4 ? 'dark' : v < 10 ? 'warm' : v < 17 ? 'bright' : 'edgy' },
    speed: { label: 'Change every', min: 0.5, max: 40, step: 0.5, fmt: v => (v < 10 ? v.toFixed(1) : Math.round(v)) + 's' },
    pan: { label: 'Left / right', min: -1, max: 1, step: 0.05, fmt: v => Math.abs(v) < 0.05 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100) },
    beat: { label: 'Beating', min: 0, max: 20, step: 0.5, fmt: v => v.toFixed(1) + '\u00a2' }
  };
  const PARAM_KEYS = Object.keys(PARAMS);

  const SOUNDS = {
    bowed: 'Bowed', reed: 'Reed (shruti)', organ: 'Organ', pure: 'Pure', choir: 'Choir', hum: 'Hum'
  };
  // Harmonic recipes for each sound (amplitude of harmonic n, n from 1)
  const RECIPES = {
    bowed: n => 1 / n * (n % 2 ? 1 : 0.8) * Math.exp(-n / 28),
    reed: n => (n % 2 ? 1 : 0.5) / Math.pow(n, 0.75),
    organ: n => ({ 1: 1, 2: 0.65, 3: 0.4, 4: 0.3, 6: 0.18, 8: 0.14 })[n] || 0,
    pure: n => n === 1 ? 1 : n === 2 ? 0.04 : 0,
    choir: n => 1 / n,
    hum: n => n === 1 ? 1 : n === 2 ? 0.35 : n === 3 ? 0.12 : 0
  };
  const HARMONICS = 40;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function sortRange(r) { return r[0] <= r[1] ? r : [r[1], r[0]]; }
  // Range shrunk around its middle by the global motion amount (0 = steady, 1 = full range)
  function effective(r, motion) {
    const [lo, hi] = sortRange(r);
    const m = clamp(motion == null ? 1 : motion, 0, 1);
    const mid = (lo + hi) / 2, half = (hi - lo) / 2 * m;
    return [mid - half, mid + half];
  }
  function pick(rng, r) { return r[0] + rng() * (r[1] - r[0]); }

  // The next place a voice moves to, inside its ranges
  function nextTargets(v, g, rng, state) {
    rng = rng || Math.random;
    state = state || {};
    const motion = g.motion == null ? 1 : g.motion;
    const t = {};
    for (const k of ['level', 'pitch', 'tone', 'pan', 'beat']) t[k] = pick(rng, effective(v[k], motion));
    const pace = clamp(+g.pace || 1, 0.1, 10);
    t.dur = Math.max(0.3, pick(rng, sortRange(v.speed)) * pace);
    // note moves
    const base = v.midi;
    const cur = state.midi == null ? base : state.midi;
    const alts = parseAlts(v.alts, base);
    let midi = cur;
    if (cur !== base && rng() < 0.5) midi = base;
    else if (cur === base && alts.length && rng() < clamp(+v.chance || 0, 0, 1) * Math.max(motion, 0.15)) midi = alts[Math.floor(rng() * alts.length)];
    t.midi = midi;
    return t;
  }
  // "G, E" -> nearest midi notes to the voice's own note
  function parseAlts(s, base) {
    const out = [];
    String(s || '').split(/[\s,;/]+/).forEach(x => {
      if (!x) return;
      const full = parseNote(x);
      if (full != null) { out.push(full); return; }
      const p = pc(x);
      if (p < 0) return;
      let d = (((p - base) % 12) + 12) % 12;
      if (d > 6) d -= 12;
      if (d !== 0) out.push(base + d);
    });
    return out.filter(m => m !== base);
  }

  let uid = 0;
  function makeVoice(midi, o) {
    o = o || {};
    uid += 1;
    return {
      id: o.id || 'v' + Date.now().toString(36) + uid,
      on: o.on !== false,
      midi: midi,
      sound: o.sound || 'bowed',
      level: o.level || [0.35, 0.7],
      pitch: o.pitch || [-4, 4],
      tone: o.tone || [4, 9],
      speed: o.speed || [4, 12],
      pan: o.pan || [-0.15, 0.15],
      beat: o.beat || [2, 6],
      alts: o.alts || '',
      chance: o.chance == null ? 0 : o.chance
    };
  }
  // One voice per open string; lower strings a little louder and darker, spread across the stereo field
  function voicesFromTuning(t) {
    const n = t.strings.length;
    return t.strings.map((s, i) => {
      const pos = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const low = 1 - i / Math.max(1, n - 1);
      return makeVoice(parseNote(s), {
        level: [round2(0.3 + 0.15 * low), round2(0.55 + 0.25 * low)],
        tone: [3 + i, 7 + i * 1.5],
        pan: [round2(pos * 0.5 - 0.1), round2(pos * 0.5 + 0.1)],
        speed: [4 + i * 2, 11 + i * 3],
        pitch: [-3 - i, 3 + i]
      });
    });
  }
  const round2 = x => Math.round(x * 100) / 100;

  // New random ranges inside sensible bounds; only the aspects switched on in `what`
  function shuffleVoice(v, what, rng) {
    rng = rng || Math.random;
    const r = (a, b) => a + rng() * (b - a);
    const out = JSON.parse(JSON.stringify(v));
    if (what.level) { const lo = r(0.05, 0.5); out.level = [round2(lo), round2(Math.min(1, lo + r(0.1, 0.5)))]; }
    if (what.pitch) { const w = Math.round(r(0, 12)); const c = Math.round(r(-2, 2)); out.pitch = [c - w, c + w]; }
    if (what.tone) { const lo = Math.round(r(2, 9) * 2) / 2; out.tone = [lo, Math.min(24, lo + Math.round(r(1, 10) * 2) / 2)]; }
    if (what.speed) { const lo = Math.round(r(1.5, 10) * 2) / 2; out.speed = [lo, Math.min(40, lo + Math.round(r(2, 22) * 2) / 2)]; }
    if (what.pan) { const c = r(-0.6, 0.6), w = r(0.05, 0.4); out.pan = [round2(clamp(c - w, -1, 1)), round2(clamp(c + w, -1, 1))]; }
    if (what.beat) { const lo = Math.round(r(0, 4) * 2) / 2; out.beat = [lo, Math.min(20, lo + Math.round(r(0, 8) * 2) / 2)]; }
    if (what.sound) { const ks = Object.keys(SOUNDS); out.sound = ks[Math.floor(rng() * ks.length)]; }
    return out;
  }

  // Bring saved or pasted settings into the current shape, dropping anything unknown
  function normalizeState(s) {
    const d = defaultState();
    if (!s || typeof s !== 'object') return d;
    const g = Object.assign({}, d.globals, s.globals || {});
    g.ref = clamp(+g.ref || 440, 400, 480);
    g.key = pc(g.key) >= 0 ? NOTES[pc(g.key)] : 'D';
    g.intonation = g.intonation === 'equal' ? 'equal' : 'just';
    for (const k of ['volume', 'motion', 'room']) g[k] = clamp(+g[k], 0, 1);
    g.pace = clamp(+g.pace || 1, 0.25, 4);
    if (!TUNINGS.some(t => t.id === g.tuning)) g.tuning = 'GDAE';
    const voices = Array.isArray(s.voices) ? s.voices.slice(0, 8).map(v => {
      const midi = Number.isFinite(+v.midi) ? clamp(Math.round(+v.midi), 24, 96) : 50;
      const nv = makeVoice(midi, { id: typeof v.id === 'string' ? v.id.slice(0, 40) : undefined, on: v.on, sound: SOUNDS[v.sound] ? v.sound : 'bowed', alts: typeof v.alts === 'string' ? v.alts.slice(0, 40) : '', chance: clamp(+v.chance || 0, 0, 1) });
      for (const k of PARAM_KEYS) {
        const p = PARAMS[k];
        if (Array.isArray(v[k]) && v[k].length === 2 && v[k].every(x => Number.isFinite(+x))) nv[k] = sortRange(v[k].map(x => clamp(+x, p.min, p.max)));
      }
      return nv;
    }) : d.voices;
    return { globals: g, voices };
  }

  function defaultState() {
    return {
      globals: { ref: 440, key: 'D', intonation: 'just', tuning: 'GDAE', volume: 0.6, motion: 0.8, pace: 1, room: 0.3 },
      voices: [
        makeVoice(50, { level: [0.45, 0.75], tone: [3, 6], pan: [-0.3, -0.1], speed: [6, 14], pitch: [-3, 3], beat: [1, 3] }),
        makeVoice(57, { level: [0.3, 0.6], tone: [4, 8], pan: [0.1, 0.3], speed: [5, 12], pitch: [-4, 4], beat: [2, 5], alts: 'G', chance: 0.15 }),
        makeVoice(62, { sound: 'reed', level: [0.1, 0.4], tone: [5, 11], pan: [-0.1, 0.1], speed: [8, 20], pitch: [-5, 5], beat: [3, 8], alts: 'E, A', chance: 0.2 })
      ]
    };
  }

  // Built-in starting points
  function builtinPresets() {
    const T = id => TUNINGS.find(t => t.id === id);
    const P = (name, g, voices) => ({ name, state: { globals: Object.assign({}, defaultState().globals, g), voices } });
    return [
      P('Fiddle tuning reference (still, pure fifths)', { key: 'D', tuning: 'GDAE', motion: 0, room: 0.1 },
        voicesFromTuning(T('GDAE')).map(v => Object.assign(v, { sound: 'pure', level: [0.5, 0.5], pitch: [0, 0], beat: [0, 0], pan: [0, 0] }))),
      P('Old-time A, cross tuned', { key: 'A', tuning: 'AEAE', motion: 0.8 }, voicesFromTuning(T('AEAE'))),
      P('Calico A (AEAC#)', { key: 'A', tuning: 'AEAC#', motion: 0.7 }, voicesFromTuning(T('AEAC#'))),
      P('Dead man\u2019s D (DDAD)', { key: 'D', tuning: 'DDAD', motion: 0.8 }, voicesFromTuning(T('DDAD'))),
      P('Shruti box in D', { key: 'D', tuning: 'GDAE', motion: 0.6, room: 0.35 }, [
        makeVoice(50, { sound: 'reed', level: [0.5, 0.7], tone: [5, 9], pan: [-0.2, 0], pitch: [-2, 2], beat: [2, 4] }),
        makeVoice(57, { sound: 'reed', level: [0.35, 0.55], tone: [6, 10], pan: [0, 0.2], pitch: [-2, 2], beat: [2, 5] }),
        makeVoice(62, { sound: 'reed', level: [0.25, 0.45], tone: [6, 12], pan: [-0.1, 0.1], pitch: [-3, 3], beat: [3, 6] })
      ]),
      P('Pipes in A (bass and tenors)', { key: 'A', tuning: 'ADAE', motion: 0.3, room: 0.25 }, [
        makeVoice(45, { sound: 'reed', level: [0.55, 0.65], tone: [10, 14], pan: [-0.1, 0.1], pitch: [-1, 1], beat: [1, 2] }),
        makeVoice(57, { sound: 'reed', level: [0.4, 0.5], tone: [11, 15], pan: [-0.4, -0.3], pitch: [-1, 1], beat: [1, 3] }),
        makeVoice(57, { sound: 'reed', level: [0.4, 0.5], tone: [11, 15], pan: [0.3, 0.4], pitch: [-1, 1], beat: [1, 3] })
      ]),
      P('Modal E (dorian colors)', { key: 'E', tuning: 'EBEB', motion: 0.9, room: 0.4 }, [
        makeVoice(40, { sound: 'bowed', level: [0.4, 0.7], tone: [3, 6], speed: [8, 18] }),
        makeVoice(47, { sound: 'bowed', level: [0.25, 0.55], tone: [4, 8], pan: [0.1, 0.4], alts: 'A', chance: 0.2 }),
        makeVoice(54, { sound: 'choir', level: [0, 0.4], tone: [5, 10], pan: [-0.4, -0.1], speed: [10, 25], alts: 'E, G', chance: 0.3 })
      ]),
      P('Choir in G', { key: 'G', tuning: 'GDGD', motion: 0.7, room: 0.6 }, [
        makeVoice(43, { sound: 'choir', level: [0.4, 0.6], tone: [4, 7], speed: [8, 16] }),
        makeVoice(50, { sound: 'choir', level: [0.3, 0.5], tone: [5, 9], pan: [0.2, 0.4], speed: [8, 18] }),
        makeVoice(55, { sound: 'choir', level: [0.15, 0.4], tone: [5, 10], pan: [-0.4, -0.2], speed: [10, 22], alts: 'A', chance: 0.15 })
      ]),
      P('Sleep in D (slow and dark)', { key: 'D', tuning: 'GDAE', motion: 1, pace: 2.5, room: 0.55, volume: 0.45 }, [
        makeVoice(38, { sound: 'hum', level: [0.35, 0.6], tone: [2, 3], speed: [10, 25], pitch: [-2, 2], beat: [0.5, 2] }),
        makeVoice(45, { sound: 'hum', level: [0.15, 0.4], tone: [2, 4], pan: [0.1, 0.4], speed: [12, 30], beat: [1, 3] }),
        makeVoice(50, { sound: 'organ', level: [0, 0.3], tone: [2, 4], pan: [-0.4, -0.1], speed: [15, 35], beat: [1, 4] })
      ])
    ];
  }

  /* ---------------- Web Audio engine ---------------- */

  class DroneEngine {
    constructor(getState, onTarget) {
      this.getState = getState;
      this.onTarget = onTarget || function () {};
      this.ctx = null;
      this.running = false;
      this.live = new Map(); // voice id -> nodes and state
      this.waves = {};
    }
    _bus() {
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -16; this.comp.ratio.value = 4; this.comp.attack.value = 0.05; this.comp.release.value = 0.4;
      this.dry = ctx.createGain();
      this.wet = ctx.createGain();
      this.verb = ctx.createConvolver();
      this.verb.buffer = this._impulse(3.2);
      this.master.connect(this.dry); this.master.connect(this.verb); this.verb.connect(this.wet);
      this.dry.connect(this.comp); this.wet.connect(this.comp); this.comp.connect(ctx.destination);
      this.master.gain.value = 0;
      this.applyGlobals(0.05);
    }
    _impulse(sec) {
      const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) { lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = lp * Math.pow(1 - i / len, 2.6); }
      }
      return buf;
    }
    _wave(sound) {
      if (this.waves[sound]) return this.waves[sound];
      const f = RECIPES[sound] || RECIPES.bowed;
      const re = new Float32Array(HARMONICS + 1), im = new Float32Array(HARMONICS + 1);
      for (let n = 1; n <= HARMONICS; n++) im[n] = f(n);
      return (this.waves[sound] = this.ctx.createPeriodicWave(re, im));
    }
    async start() {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) throw new Error('This browser has no Web Audio.');
      try { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
      if (!this.ctx) { try { this.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { this.ctx = new AC(); } this._bus(); }
      const p = this.ctx.resume();
      this.running = true;
      this.applyGlobals(0.6);
      this.sync();
      await p;
    }
    stop(fade) {
      if (!this.ctx) return;
      fade = fade == null ? 0.8 : fade;
      this.running = false;
      for (const id of [...this.live.keys()]) this._kill(id, fade);
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(0, t + fade);
    }
    applyGlobals(tc) {
      if (!this.ctx) return;
      const g = this.getState().globals, t = this.ctx.currentTime;
      if (this.running) this.master.gain.setTargetAtTime(Math.pow(g.volume, 2) * 0.9, t, tc || 0.05);
      this.dry.gain.setTargetAtTime(1 - g.room * 0.45, t, 0.05);
      this.wet.gain.setTargetAtTime(g.room * 0.9, t, 0.05);
    }
    // Make running audio match the voice list: start new or unmuted voices, stop removed ones, retune changed ones
    sync() {
      if (!this.ctx || !this.running) return;
      const s = this.getState(), want = new Set();
      for (const v of s.voices) {
        if (!v.on) continue;
        want.add(v.id);
        const L = this.live.get(v.id);
        if (!L) this._spawn(v);
        else {
          if (L.sound !== v.sound) { L.oscs.forEach(o => o.setPeriodicWave(this._wave(v.sound))); L.sound = v.sound; this._formant(L, v.sound); }
          if (L.base !== v.midi) { L.base = v.midi; L.midi = v.midi; this._step(v.id, true); }
          else this._retune(L, 0.08);
        }
      }
      for (const id of [...this.live.keys()]) if (!want.has(id)) this._kill(id, 0.6);
    }
    _formant(L, sound) {
      const on = sound === 'choir', t = this.ctx.currentTime;
      L.f1.gain.setTargetAtTime(on ? 10 : 0, t, 0.1);
      L.f2.gain.setTargetAtTime(on ? 8 : 0, t, 0.1);
    }
    _spawn(v) {
      const ctx = this.ctx;
      const L = { base: v.midi, midi: v.midi, sound: v.sound, cur: null };
      L.filter = ctx.createBiquadFilter(); L.filter.type = 'lowpass'; L.filter.Q.value = 0.6;
      L.f1 = ctx.createBiquadFilter(); L.f1.type = 'peaking'; L.f1.frequency.value = 730; L.f1.Q.value = 4; L.f1.gain.value = 0;
      L.f2 = ctx.createBiquadFilter(); L.f2.type = 'peaking'; L.f2.frequency.value = 1150; L.f2.Q.value = 5; L.f2.gain.value = 0;
      L.gain = ctx.createGain(); L.gain.gain.value = 0;
      L.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      L.oscs = [0, 1].map(() => { const o = ctx.createOscillator(); o.setPeriodicWave(this._wave(v.sound)); o.connect(L.filter); return o; });
      L.filter.connect(L.f1); L.f1.connect(L.f2); L.f2.connect(L.gain);
      if (L.pan) { L.gain.connect(L.pan); L.pan.connect(this.master); } else L.gain.connect(this.master);
      this._formant(L, v.sound);
      const f = hz(v.midi, this.getState().globals);
      L.oscs.forEach(o => { o.frequency.value = f; o.start(); });
      this.live.set(v.id, L);
      this._step(v.id, true);
    }
    _kill(id, fade) {
      const L = this.live.get(id);
      if (!L) return;
      clearTimeout(L.timer);
      this.live.delete(id);
      const t = this.ctx.currentTime;
      L.gain.gain.cancelScheduledValues(t);
      L.gain.gain.setValueAtTime(L.gain.gain.value, t);
      L.gain.gain.linearRampToValueAtTime(0, t + fade);
      L.oscs.forEach(o => { try { o.stop(t + fade + 0.05); } catch (e) { /* already stopped */ } });
      setTimeout(() => { try { (L.pan || L.gain).disconnect(); } catch (e) { /* gone */ } }, (fade + 0.2) * 1000);
      this.onTarget(id, null);
    }
    _retune(L, glide) {
      const g = this.getState().globals, f = hz(L.midi, g), t = this.ctx.currentTime;
      L.oscs.forEach(o => o.frequency.setTargetAtTime(f, t, glide));
      if (L.cur) L.filter.frequency.setTargetAtTime(Math.min(16000, f * L.cur.tone), t, glide);
    }
    _step(id, first) {
      const L = this.live.get(id);
      if (!L || !this.running) return;
      const s = this.getState(), v = s.voices.find(x => x.id === id);
      if (!v) return;
      clearTimeout(L.timer);
      const tg = nextTargets(v, s.globals, Math.random, { midi: first ? v.midi : L.midi });
      const t = this.ctx.currentTime;
      const tc = first ? 0.9 : tg.dur / 3; // time constant: about 95% of the way there by the next change
      const moved = tg.midi !== L.midi;
      L.midi = tg.midi;
      L.cur = tg;
      L.gain.gain.setTargetAtTime(Math.pow(tg.level, 2) * 0.32, t, tc);
      if (L.pan) L.pan.pan.setTargetAtTime(tg.pan, t, tc);
      L.oscs[0].detune.setTargetAtTime(tg.pitch - tg.beat / 2, t, tc);
      L.oscs[1].detune.setTargetAtTime(tg.pitch + tg.beat / 2, t, tc);
      this._retune(L, first ? 0.02 : moved ? Math.min(1.2, tg.dur / 4) : tc);
      this.onTarget(id, { level: tg.level, pitch: tg.pitch, tone: tg.tone, pan: tg.pan, beat: tg.beat, midi: tg.midi, dur: tg.dur, at: Date.now() });
      L.timer = setTimeout(() => this._step(id), (first ? 1.5 : tg.dur) * 1000);
    }
    // Fade everything out over `sec`, then stop
    fadeOut(sec, done) {
      if (!this.ctx || !this.running) return;
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(0, t + sec);
      setTimeout(() => { this.stop(0.05); if (done) done(); }, sec * 1000 + 100);
    }
  }

  const api = { NOTES, JI, TUNINGS, PARAMS, PARAM_KEYS, SOUNDS, RECIPES, pc, parseNote, noteName, hz, effective, nextTargets, parseAlts, makeVoice, voicesFromTuning, shuffleVoice, normalizeState, defaultState, builtinPresets, DroneEngine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Drone = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
