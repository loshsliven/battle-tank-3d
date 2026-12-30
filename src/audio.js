// Hollywood-Grade Procedural Foley & Spatial Audio Engine for DEFENSE BUDGET
// Architecture:
//   Voices -> [StereoPanner + Distance Lowpass] -> Dry Bus / Canyon Convolution Reverb Send
//          -> Sub Cleanup HPF -> Warm Tape Saturation -> Master Compressor -> Output
// Supports 3 custom sound packs ('modern' | 'nes' | 'scifi'), per-category ON/OFF toggles,
// master volume, dynamic engine/tread/turret servo Foley, adaptive combat music,
// AND drop-in external WAV/OGG/MP3 overrides via loadExternalSample(name, url)!

const AUDIO_STORAGE_KEY = 'db3d_audio_v1';

export const SOUND_PACKS = [
  { id: 'modern', name: 'HOLLYWOOD 3D',  desc: 'Layered sub-booms, canyon reverb, brass casings & V12 diesel' },
  { id: 'nes',    name: '8-BIT RETRO',   desc: 'Crunchy square-wave arcade chiptune SFX' },
  { id: 'scifi',  name: 'SCI-FI PLASMA', desc: 'Harmonic synth zaps & glassy energy shields' }
];

export const SFX_CATEGORIES = [
  { id: 'weapons',    label: 'Weapons & Fire',      desc: 'Multi-layer cannons, shell casings, lasers, mortars, cryo, flame' },
  { id: 'explosions', label: 'Explosions & World',  desc: 'Brick cascades, ricochets, barrel fireballs, bridge splash, ice' },
  { id: 'engine',     label: 'Diesel Engine & Servo',desc: 'V12 rumble, metallic tread clanks & turret hydraulic whine' },
  { id: 'powerups',   label: 'Music, Boss & Alerts',desc: 'War-horn BRAAAMs, fanfare, salvage clinks, adaptive combat beat' },
  { id: 'ui',         label: 'UI & Radio Chirps',   desc: 'Tactile switches, weapon clicks, radio intercom static' }
];

const DEFAULT_PREFS = {
  muted: false,
  volume: 0.88,
  pack: 'modern',
  categories: {
    weapons: true,
    explosions: true,
    engine: true,
    powerups: true,
    ui: true
  }
};

// ===== AAA Anti-Chaos Mix Engineering Policy =====
// Rule 1: Per-key cooldown (ms) prevents simultaneous frame-stacking mud
// Rule 2: Per-key & global polyphony caps (MAX_GLOBAL_VOICES = 14)
// Rule 3: 3-tier Player-First gain hierarchy (Hero > Threat > Background)
// Rule 4: Background combat routes through duckable bgBus + air-absorption lowpass
const MAX_GLOBAL_VOICES = 14;
const MIX_POLICY = {
  // Tier 1 — HERO & CRITICAL ALERTS (never ducked, highest priority)
  cannon:        { gain: 1.00, cooldownMs: 65,  maxVoices: 3, bg: false, priority: 3 },
  laser:         { gain: 0.92, cooldownMs: 85,  maxVoices: 2, bg: false, priority: 3 },
  dash:          { gain: 0.88, cooldownMs: 160, maxVoices: 1, bg: false, priority: 3 },
  emp:           { gain: 1.00, cooldownMs: 260, maxVoices: 1, bg: false, priority: 3, duck: [0.5, 0.7] },
  teleport:      { gain: 1.00, cooldownMs: 180, maxVoices: 1, bg: false, priority: 3, duck: [0.55, 0.5] },
  armor_hit:     { gain: 0.95, cooldownMs: 110, maxVoices: 2, bg: false, priority: 3 },
  boss_alarm:    { gain: 1.00, cooldownMs: 600, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.1] },
  boss_phase2:   { gain: 1.00, cooldownMs: 500, maxVoices: 1, bg: false, priority: 3, duck: [0.48, 0.9] },
  intro_01:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_02:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_03:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_04:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_05:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_06:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_07:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_08:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_09:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_10:      { gain: 0.95, cooldownMs: 700, maxVoices: 1, bg: false, priority: 3, duck: [0.42, 1.4] },
  intro_fanfare: { gain: 0.95, cooldownMs: 800, maxVoices: 1, bg: false, priority: 3, duck: [0.45, 1.4] },
  victory:       { gain: 1.00, cooldownMs: 800, maxVoices: 1, bg: false, priority: 3, duck: [0.40, 1.4] },
  defeat:        { gain: 1.00, cooldownMs: 800, maxVoices: 1, bg: false, priority: 3, duck: [0.40, 1.4] },
  powerup_spawn: { gain: 0.72, cooldownMs: 180, maxVoices: 1, bg: false, priority: 2 },
  powerup_pickup:{ gain: 0.85, cooldownMs: 120, maxVoices: 2, bg: false, priority: 2 },
  upgrade:       { gain: 0.92, cooldownMs: 180, maxVoices: 1, bg: false, priority: 3 },
  convoy_alert:  { gain: 0.82, cooldownMs: 600, maxVoices: 1, bg: false, priority: 2 },
  combo_kill:    { gain: 0.75, cooldownMs: 120, maxVoices: 2, bg: false, priority: 2 },
  menu_move:     { gain: 0.48, cooldownMs: 45,  maxVoices: 1, bg: false, priority: 1 },
  menu_confirm:  { gain: 0.72, cooldownMs: 80,  maxVoices: 1, bg: false, priority: 2 },
  weapon_switch: { gain: 0.65, cooldownMs: 60,  maxVoices: 1, bg: false, priority: 2 },
  repair_ping:   { gain: 0.72, cooldownMs: 120, maxVoices: 2, bg: false, priority: 2 },
  radio_chirp:   { gain: 0.65, cooldownMs: 180, maxVoices: 1, bg: false, priority: 2 },

  // Tier 2 — THREATS & HEAVY WORLD EVENTS
  explosion_big: { gain: 0.90, cooldownMs: 120, maxVoices: 2, bg: false, priority: 2, duck: [0.62, 0.55] },
  missile:       { gain: 0.78, cooldownMs: 95,  maxVoices: 2, bg: false, priority: 2 },
  mortar:        { gain: 0.82, cooldownMs: 120, maxVoices: 2, bg: false, priority: 2 },
  cryo:          { gain: 0.76, cooldownMs: 110, maxVoices: 2, bg: false, priority: 2 },
  tesla:         { gain: 0.74, cooldownMs: 100, maxVoices: 2, bg: false, priority: 2 },
  shield_ping:   { gain: 0.66, cooldownMs: 100, maxVoices: 2, bg: false, priority: 2 },

  // Tier 3 — BACKGROUND COMBAT (auto-ducked, darker air-absorption, tightly capped)
  enemy_fire:    { gain: 0.42, cooldownMs: 130, maxVoices: 2, bg: true,  priority: 1 },
  explosion:     { gain: 0.68, cooldownMs: 85,  maxVoices: 3, bg: true,  priority: 1 },
  brick:         { gain: 0.48, cooldownMs: 95,  maxVoices: 2, bg: true,  priority: 1 },
  ricochet:      { gain: 0.44, cooldownMs: 110, maxVoices: 2, bg: true,  priority: 1 },
  flame:         { gain: 0.46, cooldownMs: 115, maxVoices: 2, bg: true,  priority: 1 },
  mine:          { gain: 0.52, cooldownMs: 140, maxVoices: 2, bg: true,  priority: 1 }
};

export class SoundEngine {
  constructor() {
    this.prefs = this._loadPrefs();
    this.ctx = null;
    this.master = null;
    this.dryBus = null;
    this.reverbSend = null;
    this.noiseBuffer = null;
    this.externalBuffers = new Map(); // key -> AudioBuffer[] (round-robin studio WAV/OGG/MP3 overrides)
    this._rrIndex = new Map();
    this.musicStemUrls = new Map();   // key -> url for available Lyria music stems
    this.voiceUrls = new Map();       // key -> url for available TTS voice lines
    this._musicEl = null;
    this._musicKey = null;
    this._voiceAudio = null;
    this._manifestLoaded = false;
    this._manifestPromise = null;
    this._lastPlayedAt = new Map();   // key -> performance.now() for cooldown gating
    this._activePerKey = new Map();   // key -> count of active WAV voices
    this._activeTotal = 0;            // global active WAV voice count
    this._duckLevel = 1.0;            // current music/bg duck multiplier
    this._duckTimer = null;
    this.bgBus = null;                // duckable background combat SFX bus
    this.listenerX = 0;
    this.listenerZ = 0;
    this.engineReady = false;
    this.listeners = new Set();
    this._beatTimer = null;
    this._beatStep = 0;
    this._musicActive = false;
    this._musicIntensity = 1;
    this._musicStage = 0;
    this._treadTimer = 0;
    this._servoOsc = null;
    this._servoGain = null;
  }

  _loadPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return this._cloneDefaults();
      const p = JSON.parse(raw);
      return {
        muted: !!p.muted,
        volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 0.88,
        pack: SOUND_PACKS.some(sp => sp.id === p.pack) ? p.pack : 'modern',
        categories: { ...DEFAULT_PREFS.categories, ...(p.categories || {}) }
      };
    } catch {
      return this._cloneDefaults();
    }
  }

  _cloneDefaults() {
    return {
      muted: DEFAULT_PREFS.muted,
      volume: DEFAULT_PREFS.volume,
      pack: DEFAULT_PREFS.pack,
      categories: { ...DEFAULT_PREFS.categories }
    };
  }

  _save() {
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      // ignore storage errors
    }
    this._applyMasterGain();
    for (const cb of this.listeners) cb(this.prefs);
  }

  onChange(cb) { this.listeners.add(cb); }
  get muted() { return this.prefs.muted; }

  setListenerPos(x, z) {
    this.listenerX = x;
    this.listenerZ = z;
  }

  // Optional studio WAV/OGG/MP3 override loader for production audio assets
  // Supports calling multiple times on the same key to register round-robin variations!
  async loadExternalSample(key, url, replace = false) {
    this.unlock();
    if (!this.ctx) return false;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      if (replace || !this.externalBuffers.has(key)) this.externalBuffers.set(key, [buf]);
      else this.externalBuffers.get(key).push(buf);
      return true;
    } catch {
      return false;
    }
  }

  // Auto-load available SFX variations, music stems, and voice lines from manifest.json.
  // Missing files silently fall back to procedural DSP synth.
  async loadManifest(url = './assets/audio/manifest.json') {
    if (this._manifestPromise) return this._manifestPromise;
    this._manifestPromise = (async () => {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) return false;
        const m = await res.json();
        const jobs = [];

        if (m.sfx) {
          for (const [key, entry] of Object.entries(m.sfx)) {
            const files = Array.isArray(entry.files) ? entry.files : (entry.file ? [entry.file] : []);
            for (const f of files) {
              jobs.push(this._probeAndLoadSfx(key, f));
            }
          }
        }
        if (m.music) {
          for (const [key, entry] of Object.entries(m.music)) {
            if (entry.file) jobs.push(this._probeUrl(entry.file).then(ok => { if (ok) this.musicStemUrls.set(key, entry.file); }));
          }
        }
        if (m.voice) {
          for (const [key, entry] of Object.entries(m.voice)) {
            if (entry.file) jobs.push(this._probeUrl(entry.file).then(ok => { if (ok) this.voiceUrls.set(key, entry.file); }));
          }
        }
        await Promise.all(jobs);
        this._manifestLoaded = true;
        return true;
      } catch {
        return false;
      }
    })();
    return this._manifestPromise;
  }

  async _probeUrl(url) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      return res.ok;
    } catch {
      return false;
    }
  }

  async _probeAndLoadSfx(key, url) {
    if (!(await this._probeUrl(url))) return false;
    if (!this.ctx) return false;
    return this.loadExternalSample(key, url);
  }

  getAssetStatus() {
    return {
      manifestLoaded: this._manifestLoaded,
      sfxKeysLoaded: Array.from(this.externalBuffers.keys()),
      musicStemsLoaded: Array.from(this.musicStemUrls.keys()),
      voiceLinesLoaded: Array.from(this.voiceUrls.keys())
    };
  }

  // Play a real spoken TTS voice line filtered through a vintage tank-helmet radio bandpass
  playVoiceLine(key, vol = 0.95) {
    if (!this._canPlay('ui')) return false;
    const url = this.voiceUrls.get(key);
    if (!url || !this.ctx) return false;
    try {
      if (this._voiceAudio) { this._voiceAudio.pause(); this._voiceAudio = null; }
      const audio = new Audio(url);
      audio.volume = 1.0;
      const src = this.ctx.createMediaElementSource(audio);
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 360;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2850;
      const g = this.ctx.createGain(); g.gain.value = vol;
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.dryBus);
      // Light radio static hiss bed
      this._noiseTo(0.28, 3200, 1800, 0.03, 'bandpass', 0, this.dryBus, 2.0);
      this._duck(0.55, 1.4);
      audio.play().catch(() => {});
      this._voiceAudio = audio;
      return true;
    } catch {
      return false;
    }
  }

  // Play/crossfade a real Lyria music stem if present on disk
  playMusicStem(key, loop = true) {
    const url = this.musicStemUrls.get(key);
    if (!url) return false;
    const targetVol = (this.prefs.muted || !this.prefs.categories.powerups) ? 0 : Math.min(1, this.prefs.volume * 0.28 * this._duckLevel);
    if (this._musicKey === key && this._musicEl) {
      this._musicEl.volume = targetVol;
      if (this._musicEl.paused) this._musicEl.play().catch(() => {});
      return true;
    }
    this.stopMusicStem();
    try {
      const el = new Audio(url);
      el.loop = loop;
      el.volume = targetVol;
      el.play().catch(() => {});
      this._musicEl = el;
      this._musicKey = key;
      return true;
    } catch {
      return false;
    }
  }

  stopMusicStem() {
    if (this._musicEl) {
      try { this._musicEl.pause(); this._musicEl.currentTime = 0; } catch {}
      this._musicEl = null;
      this._musicKey = null;
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();

      // Master Cinema Bus: HPF -> Warm Saturator -> Compressor -> Master Gain -> Out
      const hpf = this.ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.value = 28;

      const sat = this.ctx.createWaveShaper();
      sat.curve = this._makeSaturationCurve(2.2);
      sat.oversample = '2x';

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -13;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 5;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.16;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.prefs.muted ? 0 : this.prefs.volume * 1.2;

      hpf.connect(sat);
      sat.connect(this.compressor);
      this.compressor.connect(this.master);
      this.master.connect(this.ctx.destination);

      // Dry bus (Hero / UI / Alerts)
      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.92;
      this.dryBus.connect(hpf);

      // Duckable Background Combat bus (enemy fire, brick debris, ricochets, small booms)
      this.bgBus = this.ctx.createGain();
      this.bgBus.gain.value = 1.0;
      this.bgBus.connect(this.dryBus);

      // Outdoor Canyon / Courtyard Convolution Reverb send
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      try {
        const conv = this.ctx.createConvolver();
        conv.buffer = this._createOutdoorIR(1.6, 2.8);
        const revLp = this.ctx.createBiquadFilter();
        revLp.type = 'lowpass';
        revLp.frequency.value = 2600;
        this.reverbSend.connect(conv);
        conv.connect(revLp);
        revLp.connect(hpf);
      } catch {
        this.reverbSend.connect(hpf);
      }

      this.noiseBuffer = this._createNoiseBuffer();
      this._initEngine();
      this.loadManifest();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running';
  }

  _makeSaturationCurve(amount = 2.0) {
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  _createOutdoorIR(dur = 1.6, decay = 2.8) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * dur);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Subtle early courtyard slaps + smooth decaying exterior tail
        let env = Math.pow(1 - t, decay);
        if (i === Math.floor(sr * 0.09) || i === Math.floor(sr * 0.19)) env += 0.45;
        data[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    return ir;
  }

  isRunning() { return !!(this.ctx && this.ctx.state === 'running' && !this.prefs.muted); }

  _applyMasterGain() {
    if (this._musicEl) {
      this._musicEl.volume = (this.prefs.muted || !this.prefs.categories.powerups) ? 0 : Math.min(1, this.prefs.volume * 0.28 * this._duckLevel);
    }
    if (!this.master || !this.ctx) return;
    const g = this.prefs.muted ? 0 : this.prefs.volume * 1.2;
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.02);
  }

  // Briefly duck background combat SFX & music so priority cues cut cleanly through
  _duck(targetLevel = 0.55, holdSec = 0.65) {
    if (!this.ctx || !this.bgBus) return;
    const t = this.ctx.currentTime;
    this._duckLevel = Math.min(this._duckLevel, targetLevel);
    this.bgBus.gain.setTargetAtTime(this._duckLevel, t, 0.02);
    if (this._musicEl) {
      this._musicEl.volume = (this.prefs.muted || !this.prefs.categories.powerups) ? 0 : Math.min(1, this.prefs.volume * 0.28 * this._duckLevel);
    }
    clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => {
      this._duckLevel = 1.0;
      if (this.ctx && this.bgBus) this.bgBus.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.14);
      if (this._musicEl) {
        this._musicEl.volume = (this.prefs.muted || !this.prefs.categories.powerups) ? 0 : Math.min(1, this.prefs.volume * 0.28);
      }
    }, Math.round(holdSec * 1000));
  }

  setMuted(muted) {
    this.prefs.muted = !!muted;
    if (this.prefs.muted) this.updateEngine(false);
    this._save();
  }
  toggleMute() { this.setMuted(!this.prefs.muted); return this.prefs.muted; }
  setVolume(vol) { this.prefs.volume = Math.max(0, Math.min(1, Number(vol))); this._save(); }
  setPack(packId) {
    if (!SOUND_PACKS.some(p => p.id === packId)) return;
    this.prefs.pack = packId;
    this._save();
  }
  setCategory(catId, enabled) {
    if (!(catId in this.prefs.categories)) return;
    this.prefs.categories[catId] = !!enabled;
    if (catId === 'engine' && !enabled) this.updateEngine(false);
    this._save();
  }
  resetPrefs() { this.prefs = this._cloneDefaults(); this._save(); }

  _canPlay(cat) {
    if (this.prefs.muted || this.prefs.volume <= 0.001 || !this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.prefs.categories[cat] !== false;
  }

  // Create a spatial output node (stereo pan + distance attenuation + air-absorption LPF + reverb send)
  _spatial(worldX = null, worldZ = null, wet = 0.25, isBg = false) {
    const gain = this.ctx.createGain();
    let panVal = 0;
    let att = 1.0;
    let lpfFreq = 16000;
    if (worldX !== null && worldZ !== null) {
      const dx = worldX - this.listenerX;
      const dz = worldZ - this.listenerZ;
      const dist = Math.hypot(dx, dz);
      panVal = Math.max(-0.85, Math.min(0.85, dx / 9.5));
      att = Math.max(0.24, 1.0 - dist / 22.0);
      // Distance Air Absorption: distant sounds lose sharp highs so hero stays crisp!
      lpfFreq = Math.max(1400, 12500 - dist * 580);
    }
    gain.gain.value = att;

    const targetBus = (isBg && this.bgBus) ? this.bgBus : this.dryBus;
    let tail = gain;
    if (lpfFreq < 12000 && this.ctx.createBiquadFilter) {
      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = lpfFreq;
      lpf.Q.value = 0.7;
      gain.connect(lpf);
      tail = lpf;
    }

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = panVal;
      tail.connect(panner);
      panner.connect(targetBus);
      if (wet > 0 && this.reverbSend) {
        const wg = this.ctx.createGain();
        wg.gain.value = isBg ? wet * 0.6 : wet;
        panner.connect(wg);
        wg.connect(this.reverbSend);
      }
    } else {
      tail.connect(targetBus);
    }
    return gain;
  }

  _playExternal(key, dest, vol = 1.0, jitter = 0.06) {
    const val = this.externalBuffers.get(key);
    if (!val) return false;
    const list = Array.isArray(val) ? val : [val];
    if (!list.length) return false;

    const pol = MIX_POLICY[key] || { gain: 1.0, cooldownMs: 60, maxVoices: 3, bg: false, priority: 2 };
    const now = performance.now();
    const last = this._lastPlayedAt.get(key) || 0;
    // Rule 1: Per-key cooldown debounce (returns true to suppress noisy synth fallback too!)
    if (now - last < pol.cooldownMs) return true;

    const curKeyCount = this._activePerKey.get(key) || 0;
    // Rule 2: Per-key & global polyphony voice budget
    if (curKeyCount >= pol.maxVoices) return true;
    if (this._activeTotal >= MAX_GLOBAL_VOICES && pol.priority < 3) return true;

    this._lastPlayedAt.set(key, now);
    this._activePerKey.set(key, curKeyCount + 1);
    this._activeTotal++;

    if (pol.duck) this._duck(pol.duck[0], pol.duck[1]);

    const idx = (this._rrIndex.get(key) || 0) % list.length;
    this._rrIndex.set(key, idx + 1);
    const src = this.ctx.createBufferSource();
    src.buffer = list[idx];
    if (jitter > 0) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
    const g = this.ctx.createGain();
    g.gain.value = vol * pol.gain;
    src.connect(g);
    g.connect(dest);
    src.onended = () => {
      const c = this._activePerKey.get(key) || 1;
      this._activePerKey.set(key, Math.max(0, c - 1));
      this._activeTotal = Math.max(0, this._activeTotal - 1);
    };
    src.start();
    return true;
  }

  _createNoiseBuffer() {
    const len = this.ctx.sampleRate * 2.0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ===== Dual-Oscillator V12 Diesel Engine + Hydraulic Turret Servo =====
  _initEngine() {
    // Zero unsettling continuous oscillator drone — clean silence when parked, soft tread ticks when rolling!
    this.eng1 = null; this.eng2 = null; this.engFlt = null; this.engineGain = null;
    this._servoOsc = null; this._servoGain = null;
    this.engineReady = true;
  }

  updateEngine(moving, turbo = false, turning = false, dt = 0.016) {
    if (!this.ctx || !this._canPlay('engine')) return;
    if (this.prefs.pack === 'nes') return;
    // Soft, crisp steel tank-tread clanks only while actively driving!
    if (moving) {
      this._treadTimer -= dt;
      if (this._treadTimer <= 0) {
        this._treadTimer = turbo ? 0.14 : 0.22;
        this._noiseTo(0.028, 980 + Math.random() * 220, 420, 0.032, 'bandpass', 0, this.dryBus);
      }
    }
  }

  _toneTo(freq, endFreq, dur, type, vol, delay, dest) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, freq), t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  _noiseTo(dur, filterFreq, endFilterFreq, vol, type, delay, dest, q = 1.0) {
    if (!this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(40, filterFreq), t);
    if (endFilterFreq && endFilterFreq !== filterFreq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFilterFreq), t + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(t); src.stop(t + dur + 0.04);
  }

  // Convenience shorthands routing to default spatial bus
  _tone(f, ef, d, type = 'square', vol = 0.2, delay = 0) {
    if (this.ctx && this.dryBus) this._toneTo(f, ef, d, type, vol, delay, this.dryBus);
  }
  _noise(d, ff, eff, vol = 0.22, type = 'lowpass', delay = 0) {
    if (this.ctx && this.dryBus) this._noiseTo(d, ff, eff, vol, type, delay, this.dryBus);
  }

  // ===== Adaptive Stage Background Music & Per-Level Tracks =====
  setMusicState(active, intensity = 1, stageIndex = null) {
    this._musicActive = !!active;
    this._musicIntensity = intensity;
    if (typeof stageIndex === 'number' && stageIndex >= 0) this._musicStage = stageIndex;
    if (!active) {
      if (this._beatTimer) { clearInterval(this._beatTimer); this._beatTimer = null; }
      this.stopMusicStem();
      return;
    }
    const stageKey = `stage_${String((this._musicStage % 10) + 1).padStart(2, '0')}`;
    const stemKey = intensity >= 3 ? 'boss' : stageKey;
    if (this.playMusicStem(stemKey, true) || (stemKey !== stageKey && this.playMusicStem(stageKey, true)) || this.playMusicStem('combat_calm', true)) {
      if (this._beatTimer) { clearInterval(this._beatTimer); this._beatTimer = null; }
      return;
    }
    // Wait once for manifest if first deploy beat manifest loading
    if (!this._manifestLoaded && this._manifestPromise) {
      this._manifestPromise.then(() => {
        if (this._musicActive) this.setMusicState(true, this._musicIntensity, this._musicStage);
      });
    }
  }

  _tickBeat() {
    if (!this._musicActive || !this._canPlay('powerups')) return;
    const step = this._beatStep++ % 16;
    const intense = this._musicIntensity >= 2;
    const bassNotes = intense
      ? [73.4, 73.4, 87.3, 73.4, 98.0, 98.0, 87.3, 82.4]
      : [65.4, 65.4, 77.8, 65.4, 87.3, 87.3, 77.8, 73.4];
    if (step % 2 === 0) {
      const f = bassNotes[(step / 2) % bassNotes.length];
      this._toneTo(f, f * 0.96, 0.14, this.prefs.pack === 'nes' ? 'triangle' : 'sawtooth', intense ? 0.095 : 0.068, 0, this.dryBus);
    }
    if (step % 4 === 0) this._toneTo(126, 40, 0.11, 'sine', intense ? 0.16 : 0.11, 0, this.dryBus);
    else if (intense && step % 2 === 1) this._noiseTo(0.04, 5200, 1800, 0.055, 'highpass', 0, this.dryBus);
  }

  // ===== Live Category Preview Button =====
  previewCategory(catId) {
    this.unlock();
    if (catId === 'weapons') this.playShoot(3, false);
    else if (catId === 'explosions') this.playExplosion(true);
    else if (catId === 'engine') {
      if (!this._canPlay('engine')) return;
      this._toneTo(34, 78, 0.34, 'sawtooth', 0.2, 0, this.dryBus);
      this._noiseTo(0.05, 1100, 400, 0.12, 'bandpass', 0.08, this.dryBus);
      this._noiseTo(0.05, 1100, 400, 0.12, 'bandpass', 0.22, this.dryBus);
    } else if (catId === 'powerups') this.playBossAlarm();
    else if (catId === 'ui') this.playRadioChirp();
  }

  // ===== Hollywood Multi-Layer Weapons =====
  playShoot(tier = 1, isEnemy = false, wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, isEnemy ? 0.18 : 0.36, isEnemy);
    if (this._playExternal(isEnemy ? 'enemy_fire' : 'cannon', dest, isEnemy ? 0.9 : 1.0)) return;
    const p = this.prefs.pack;

    if (p === 'nes') {
      this._toneTo(isEnemy ? 185 : 320 + tier * 35, 62, 0.11, 'square', isEnemy ? 0.11 : 0.19, 0, dest);
      return;
    }
    if (p === 'scifi') {
      this._toneTo(isEnemy ? 580 : 940 + tier * 90, 190, 0.14, 'sawtooth', isEnemy ? 0.1 : 0.17, 0, dest);
      this._toneTo(1420, 420, 0.09, 'sine', isEnemy ? 0.06 : 0.13, 0, dest);
      return;
    }
    // HOLLYWOOD 3D: 4-Layer Cannon (sub-punch + breech snap + powder blast + brass shell clink!)
    const big = isEnemy ? 0.58 : (0.85 + tier * 0.12);
    this._toneTo(isEnemy ? 98 : 118 + tier * 10, 26, 0.24, 'sine', 0.36 * big, 0, dest);
    this._noiseTo(0.035, 3200, 900, 0.26 * big, 'bandpass', 0, dest, 1.8);
    this._noiseTo(0.28, isEnemy ? 1100 : 1450, 140, 0.28 * big, 'lowpass', 0.008, dest);
    if (!isEnemy) {
      // Bouncing brass shell casing clinks on stone floor!
      this._toneTo(3420, 3180, 0.045, 'triangle', 0.042, 0.27, dest);
      this._toneTo(3680, 3440, 0.035, 'triangle', 0.028, 0.39, dest);
    }
  }

  playLaser(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.45);
    if (this._playExternal('laser', dest, 1.0)) return;
    // Capacitor snap + plasma harmonic tear + shimmering tail
    this._noiseTo(0.04, 4800, 1400, 0.26, 'bandpass', 0, dest, 2.5);
    this._toneTo(1920, 160, 0.34, 'sawtooth', 0.24, 0.01, dest);
    this._toneTo(960, 95, 0.32, 'square', 0.14, 0.01, dest);
    this._toneTo(2860, 620, 0.26, 'sine', 0.15, 0.03, dest);
  }

  // Multi-Stage Rail Laser Charge SFX (Stage 1: Ignition, Stage 2: Harmonic Lock, Stage 3: Overcharge Whine)
  playLaserChargeStage(stage = 1, wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.35);
    if (stage === 1) {
      // Stage 1 (0.0s - 1.15s): Deep capacitor spool-up + mechanical relay click
      this._noiseTo(0.025, 3200, 1200, 0.12, 'bandpass', 0, dest, 3.0);
      this._toneTo(68, 155, 0.95, 'sine', 0.20, 0.01, dest);
      this._toneTo(136, 260, 0.90, 'triangle', 0.10, 0.02, dest);
    } else if (stage === 2) {
      // Stage 2 (1.15s - 2.3s): Dual-detuned magnetic rail harmonic rise + crisp lock pulse
      this._toneTo(185, 410, 0.95, 'sawtooth', 0.14, 0, dest);
      this._toneTo(189, 418, 0.95, 'sawtooth', 0.12, 0, dest);
      this._toneTo(540, 920, 0.85, 'triangle', 0.10, 0.04, dest);
      this._noiseTo(0.04, 4200, 2200, 0.14, 'bandpass', 0, dest, 2.8);
    } else {
      // Stage 3 (2.3s - 3.5s): High-tension plasma overcharge turbine whine + sub rumble
      this._toneTo(420, 1240, 1.05, 'sawtooth', 0.16, 0, dest);
      this._toneTo(426, 1255, 1.05, 'triangle', 0.13, 0, dest);
      this._toneTo(95, 175, 1.0, 'sine', 0.24, 0, dest);
      this._noiseTo(0.85, 1800, 5200, 0.13, 'bandpass', 0.05, dest, 2.2);
    }
  }

  // Stage 4 (3.5s MAX READY): Iconic AAA sci-fi crystalline harmonic lock-on chord + bass thump
  playLaserChargeReady(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.30);
    this._toneTo(118, 44, 0.24, 'sine', 0.34, 0, dest);
    this._toneTo(880, 880, 0.38, 'sine', 0.18, 0, dest);
    this._toneTo(1318.5, 1318.5, 0.42, 'triangle', 0.15, 0.02, dest);
    this._toneTo(1760, 1760, 0.48, 'sine', 0.14, 0.04, dest);
    this._noiseTo(0.05, 5800, 2600, 0.16, 'highpass', 0, dest);
  }

  // Stage-Scaled Rail Laser Discharge (Stage 0 weak zap -> Stage 3 MASSIVE AAA Movie Orbital Railcannon!)
  playLaserBlast(stage = 0, wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.42);
    if (stage <= 0) {
      // Uncharged quick tap: weak thin zap
      this._toneTo(1150, 340, 0.13, 'triangle', 0.14, 0, dest);
      this._noiseTo(0.03, 3600, 1200, 0.10, 'bandpass', 0, dest, 2.5);
    } else if (stage === 1) {
      // Low charge: crisp tactical pulse
      this._toneTo(1480, 210, 0.24, 'sawtooth', 0.20, 0, dest);
      this._toneTo(130, 52, 0.18, 'sine', 0.22, 0, dest);
      this._noiseTo(0.06, 4200, 1100, 0.18, 'bandpass', 0, dest, 2.0);
    } else if (stage === 2) {
      // High charge: heavy rail bolt
      this._toneTo(1960, 125, 0.38, 'sawtooth', 0.26, 0, dest);
      this._toneTo(980, 78, 0.36, 'square', 0.16, 0.01, dest);
      this._toneTo(150, 36, 0.34, 'sine', 0.34, 0, dest);
      this._noiseTo(0.18, 3800, 520, 0.26, 'bandpass', 0, dest, 1.6);
    } else {
      // STAGE 3 (3.5s FULL CHARGE): PROMINENT AAA / MOVIE ORBITAL RAILCANNON DISCHARGE!
      // 1. Razor-sharp hyper-metallic rail-crack transient
      this._noiseTo(0.055, 6800, 1800, 0.44, 'bandpass', 0, dest, 2.4);
      this._toneTo(3600, 520, 0.14, 'square', 0.24, 0, dest);
      // 2. Seismic sub-bass drop (movie theater chest-thump!)
      this._toneTo(160, 24, 0.95, 'sine', 0.56, 0.005, dest);
      this._toneTo(92, 20, 0.85, 'triangle', 0.38, 0.01, dest);
      // 3. Dual-detuned roaring plasma rail scream + wide filtered shockwave
      this._toneTo(1040, 68, 0.68, 'sawtooth', 0.30, 0.01, dest);
      this._toneTo(1058, 72, 0.68, 'sawtooth', 0.26, 0.015, dest);
      this._noiseTo(0.88, 2600, 150, 0.42, 'lowpass', 0.01, dest);
      // 4. Shimmering sci-fi harmonic tail decay
      this._toneTo(2640, 480, 1.05, 'sine', 0.18, 0.05, dest);
      this._toneTo(1760, 310, 1.15, 'triangle', 0.14, 0.07, dest);
    }
  }

  playMissile(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.38);
    if (this._playExternal('missile', dest, 1.0)) return;
    // Ignition thump + screaming Doppler rocket whoosh
    this._toneTo(140, 48, 0.16, 'sine', 0.28, 0, dest);
    this._noiseTo(0.42, 950, 4200, 0.24, 'bandpass', 0.02, dest, 2.2);
    this._toneTo(360, 740, 0.24, 'triangle', 0.12, 0.03, dest);
  }

  playMortarLaunch(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.48);
    if (this._playExternal('mortar', dest, 1.0)) return;
    // Deep hollow tube "THOOMP" + descending falling whistle!
    this._toneTo(165, 42, 0.22, 'triangle', 0.32, 0, dest);
    this._noiseTo(0.16, 620, 180, 0.26, 'lowpass', 0, dest);
    this._toneTo(1180, 310, 0.68, 'sine', 0.095, 0.14, dest);
  }

  playFlame(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.18, true);
    if (this._playExternal('flame', dest, 0.9)) return;
    this._noiseTo(0.24, 1550, 340, 0.24, 'bandpass', 0, dest, 1.2);
    this._toneTo(125, 68, 0.18, 'sawtooth', 0.11, 0, dest);
    this._noiseTo(0.06, 3600, 1200, 0.11, 'highpass', 0.08, dest);
  }

  playCryo(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.4);
    if (this._playExternal('cryo', dest, 1.0)) return;
    this._noiseTo(0.26, 4200, 1400, 0.16, 'highpass', 0, dest);
    this._toneTo(2120, 1280, 0.22, 'sine', 0.18, 0, dest);
    this._toneTo(3180, 1960, 0.24, 'triangle', 0.12, 0.04, dest);
    this._toneTo(4240, 2640, 0.18, 'sine', 0.08, 0.09, dest);
  }

  playTesla(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.35);
    if (this._playExternal('tesla', dest, 1.0)) return;
    for (let i = 0; i < 3; i++) {
      this._toneTo(1800 - i * 320, 180, 0.09, 'sawtooth', 0.18, i * 0.045, dest);
      this._noiseTo(0.05, 5200, 900, 0.2, 'bandpass', i * 0.045, dest, 3.0);
    }
  }

  playMinePlace(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.15, true);
    if (this._playExternal('mine', dest, 0.85)) return;
    this._toneTo(140, 62, 0.08, 'triangle', 0.2, 0, dest);
    this._toneTo(620, 980, 0.07, 'sine', 0.15, 0.06, dest);
  }

  playDash() {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(null, null, 0.25);
    if (this._playExternal('dash', dest, 0.95)) return;
    this._noiseTo(0.26, 420, 2800, 0.26, 'bandpass', 0, dest, 1.6);
    this._toneTo(95, 340, 0.18, 'sawtooth', 0.16, 0, dest);
  }

  playEMP(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.65);
    if (this._playExternal('emp', dest, 1.0)) return;
    this._toneTo(520, 32, 0.65, 'sawtooth', 0.34, 0, dest);
    this._toneTo(1420, 140, 0.5, 'sine', 0.22, 0, dest);
    this._noiseTo(0.45, 2800, 120, 0.28, 'bandpass', 0.02, dest);
  }

  // ===== Hollywood World Interactions & Explosions =====
  playBrickHit(wx = null, wz = null) {
    if (!this._canPlay('explosions')) return;
    const dest = this._spatial(wx, wz, 0.2, true);
    if (this._playExternal('brick', dest, 0.9)) return;
    // Staggered terracotta crumble cascade!
    this._noiseTo(0.08, 1250, 320, 0.22, 'bandpass', 0, dest, 1.2);
    this._noiseTo(0.11, 880, 210, 0.18, 'lowpass', 0.04, dest);
    this._toneTo(155, 58, 0.09, 'triangle', 0.2, 0, dest);
  }

  playRicochet(wx = null, wz = null) {
    if (!this._canPlay('explosions')) return;
    const dest = this._spatial(wx, wz, 0.28, true);
    if (this._playExternal('ricochet', dest, 0.95)) return;
    // Authentic high-Q steel "ZING!"
    this._toneTo(1180 + Math.random() * 240, 2480, 0.09, 'triangle', 0.17, 0, dest);
    this._toneTo(2480, 680, 0.18, 'sine', 0.14, 0.05, dest);
  }

  playArmorHit(wx = null, wz = null) {
    if (!this._canPlay('explosions')) return;
    const dest = this._spatial(wx, wz, 0.3);
    if (this._playExternal('armor_hit', dest, 0.95)) return;
    this._toneTo(480, 110, 0.13, 'square', 0.2, 0, dest);
    this._noiseTo(0.09, 2400, 480, 0.22, 'bandpass', 0, dest, 1.8);
  }

  playShieldPing(wx = null, wz = null) {
    if (!this._canPlay('explosions')) return;
    const dest = this._spatial(wx, wz, 0.42);
    if (this._playExternal('shield_ping', dest, 0.9)) return;
    this._toneTo(940, 1480, 0.12, 'sine', 0.19, 0, dest);
    this._toneTo(1480, 2220, 0.16, 'triangle', 0.14, 0.03, dest);
  }

  playExplosion(big = false, wx = null, wz = null) {
    if (!this._canPlay('explosions')) return;
    const dest = this._spatial(wx, wz, big ? 0.58 : 0.34, !big);
    if (this._playExternal(big ? 'explosion_big' : 'explosion', dest, 1.0)) return;
    const p = this.prefs.pack;
    const d = big ? 0.92 : 0.48;
    if (p === 'nes') {
      this._noiseTo(d * 0.75, 650, 80, big ? 0.32 : 0.24, 'lowpass', 0, dest);
      this._toneTo(big ? 110 : 140, 32, d * 0.6, 'square', big ? 0.2 : 0.15, 0, dest);
      return;
    }
    // HOLLYWOOD FIREBALL: sub-bass shock + crisp detonation crack + roaring low-end tail + debris rain!
    this._toneTo(big ? 96 : 132, 22, d * 0.95, 'sine', big ? 0.48 : 0.32, 0, dest);
    this._noiseTo(0.06, 3400, 800, big ? 0.36 : 0.24, 'bandpass', 0, dest, 1.4);
    this._noiseTo(d, big ? 920 : 1240, 62, big ? 0.44 : 0.3, 'lowpass', 0.015, dest);
    if (big) {
      this._noiseTo(0.55, 460, 52, 0.32, 'lowpass', 0.12, dest);
      this._noiseTo(0.18, 2600, 700, 0.14, 'highpass', 0.22, dest);
    }
  }

  // ===== UI, Alerts, War Horns & Salvage =====
  playMenuMove() {
    if (!this._canPlay('ui')) return;
    if (this._playExternal('menu_move', this.dryBus, 0.7, 0.03)) return;
    this._toneTo(540, 680, 0.04, 'triangle', 0.14, 0, this.dryBus);
  }
  playMenuConfirm() {
    if (!this._canPlay('ui')) return;
    if (this._playExternal('menu_confirm', this.dryBus, 0.85, 0.02)) return;
    this._toneTo(523, 784, 0.08, 'triangle', 0.16, 0, this.dryBus);
    this._toneTo(784, 1046, 0.12, 'sine', 0.15, 0.055, this.dryBus);
  }
  playWeaponSwitch() {
    if (!this._canPlay('ui')) return;
    if (this._playExternal('weapon_switch', this.dryBus, 0.8, 0.04)) return;
    this._noiseTo(0.032, 2800, 1200, 0.14, 'bandpass', 0, this.dryBus, 2.2);
    this._toneTo(380, 560, 0.05, 'triangle', 0.16, 0, this.dryBus);
  }
  playRadioChirp() {
    if (!this._canPlay('ui')) return;
    if (this._playExternal('radio_chirp', this.dryBus, 0.8, 0.03)) return;
    this._toneTo(1320, 1580, 0.035, 'square', 0.1, 0, this.dryBus);
    this._toneTo(1760, 1180, 0.045, 'sine', 0.12, 0.04, this.dryBus);
    this._noiseTo(0.04, 3400, 1800, 0.06, 'bandpass', 0, this.dryBus);
  }

  playIntroFanfare(stageIndex = null) {
    if (!this._canPlay('powerups')) return;
    const idx = typeof stageIndex === 'number' ? ((stageIndex % 10) + 1) : ((this._musicStage % 10) + 1);
    const key = `intro_${String(idx).padStart(2, '0')}`;
    const dest = this._spatial(null, null, 0.35);
    if (this._playExternal(key, dest, 1.0, 0.0)) return;
    if (this._playExternal('intro_fanfare', dest, 1.0, 0.0)) return;
    // Wait once for manifest if first click launched the game before WAVs decoded!
    if (!this._manifestLoaded && this._manifestPromise) {
      this._manifestPromise.then(() => {
        if (!this._canPlay('powerups')) return;
        const d = this._spatial(null, null, 0.35);
        if (!this._playExternal(key, d, 1.0, 0.0)) this._playExternal('intro_fanfare', d, 1.0, 0.0);
      });
      return;
    }
    const lead = this.prefs.pack === 'scifi' ? 'sawtooth' : 'square';
    const motif = [
      [146.8, 0.12, 0.00], [146.8, 0.08, 0.14], [174.6, 0.12, 0.24], [220.0, 0.24, 0.38],
      [207.6, 0.12, 0.66], [220.0, 0.12, 0.80], [293.7, 0.30, 0.94],
      [261.6, 0.12, 1.30], [293.7, 0.12, 1.44], [349.2, 0.42, 1.58]
    ];
    for (const [f, d, at] of motif) {
      this._toneTo(f, f * 1.005, d, lead, 0.13, at, dest);
      this._toneTo(f * 0.5, f * 0.5, d, 'triangle', 0.18, at, dest);
    }
    [0.0, 0.24, 0.66, 0.94, 1.30, 1.58].forEach(at => this._noiseTo(0.055, 2800, 1200, 0.14, 'bandpass', at, dest));
  }

  playBossAlarm() {
    if (!this._canPlay('powerups')) return;
    const dest = this._spatial(null, null, 0.65);
    if (this._playExternal('boss_alarm', dest, 1.0, 0.02)) return;
    // Deep Hollywood BRAAAM war-horn!
    this._toneTo(55, 49, 1.15, 'sawtooth', 0.28, 0, dest);
    this._toneTo(110, 98, 1.15, 'sawtooth', 0.18, 0, dest);
    this._toneTo(164.8, 146.8, 1.05, 'triangle', 0.14, 0.04, dest);
    this._noiseTo(1.1, 480, 95, 0.22, 'lowpass', 0.05, dest);
  }

  playBossPhase2() {
    if (!this._canPlay('powerups')) return;
    const dest = this._spatial(null, null, 0.6);
    if (this._playExternal('boss_phase2', dest, 1.0, 0.02)) return;
    this._toneTo(65, 36, 0.85, 'sawtooth', 0.3, 0, dest);
    this._toneTo(320, 740, 0.42, 'square', 0.14, 0.08, dest);
    this._noiseTo(0.6, 980, 120, 0.28, 'lowpass', 0, dest);
  }

  playPowerupSpawn() {
    if (!this._canPlay('powerups')) return;
    if (this._playExternal('powerup_spawn', this.dryBus, 0.85, 0.03)) return;
    [523, 659, 784, 1046].forEach((n, i) => this._toneTo(n, n, 0.08, 'triangle', 0.16, i * 0.055, this.dryBus));
  }

  playPowerupPickup(type = 'star') {
    if (!this._canPlay('powerups')) return;
    if (type === 'nuke') { this.playExplosion(true); return; }
    if (type === 'freeze') {
      if (this._playExternal('cryo', this.dryBus, 0.9, 0.04)) return;
      [1480, 1244, 1046, 1760].forEach((n, i) => this._toneTo(n, n * 0.98, 0.14, 'sine', 0.18, i * 0.05, this.dryBus));
      return;
    }
    if (this._playExternal('powerup_pickup', this.dryBus, 0.9, 0.03)) return;
    const wave = this.prefs.pack === 'nes' ? 'square' : 'triangle';
    [440, 554, 659, 880, 1108].forEach((n, i) => this._toneTo(n, n * 1.01, 0.1, wave, 0.17, i * 0.05, this.dryBus));
  }

  playUpgradeFanfare(tier) {
    if (!this._canPlay('powerups')) return;
    if (this._playExternal('upgrade', this.dryBus, 0.95, 0.02)) return;
    const root = 392 + tier * 55;
    [1, 1.25, 1.5, 2].forEach((m, i) => {
      this._toneTo(root * m, root * m * 1.02, i === 3 ? 0.3 : 0.11, 'triangle', 0.19, i * 0.06, this.dryBus);
      this._toneTo(root * m * 0.5, root * m * 0.5, 0.12, 'square', 0.1, i * 0.06, this.dryBus);
    });
  }

  playRepairPing() {
    if (!this._canPlay('powerups')) return;
    if (this._playExternal('repair_ping', this.dryBus, 0.85)) return;
    // Crisp metallic salvage wrench-clink
    this._toneTo(1480, 2120, 0.07, 'triangle', 0.16, 0, this.dryBus);
    this._toneTo(880, 1174, 0.12, 'sine', 0.14, 0.05, this.dryBus);
  }

  playPortalWarp() {
    if (!this._canPlay('powerups')) return;
    if (this._playExternal('teleport', this.dryBus, 1.0, 0.04)) return;
    this._toneTo(240, 1280, 0.22, 'sine', 0.16, 0, this.dryBus);
  }

  playTeleport(wx = null, wz = null) {
    if (!this._canPlay('weapons')) return;
    const dest = this._spatial(wx, wz, 0.45);
    if (this._playExternal('teleport', dest, 1.0, 0.04)) return;
    this._toneTo(180, 1480, 0.18, 'sawtooth', 0.22, 0, dest);
    this._toneTo(960, 120, 0.24, 'sine', 0.18, 0.04, dest);
  }

  playConvoyAlert() {
    if (!this._canPlay('powerups')) return;
    if (this._playExternal('convoy_alert', this.dryBus, 0.9, 0.02)) return;
    [659, 880, 1046, 1318].forEach((f, i) => this._toneTo(f, f, 0.09, 'triangle', 0.16, i * 0.06, this.dryBus));
  }

  playComboKill(combo = 1) {
    if (!this._canPlay('powerups')) return;
    if (this._playExternal('combo_kill', this.dryBus, 0.85, Math.min(0.18, combo * 0.025))) return;
    const mult = Math.min(8, combo);
    const root = 330 * Math.pow(1.09, mult - 1);
    this._toneTo(root, root * 1.25, 0.1, 'triangle', 0.18, 0, this.dryBus);
    this._toneTo(root * 1.5, root * 1.5, 0.12, 'sine', 0.13, 0.045, this.dryBus);
  }

  playVictory() {
    if (!this._canPlay('powerups')) return;
    const dest = this._spatial(null, null, 0.45);
    if (this._playExternal('victory', dest, 1.0, 0.0)) return;
    const seq = [392, 523, 659, 784, 659, 1046];
    const times = [0, 0.11, 0.22, 0.33, 0.47, 0.58];
    seq.forEach((f, i) => {
      this._toneTo(f, f, i === seq.length - 1 ? 0.65 : 0.14, 'square', 0.15, times[i], dest);
      this._toneTo(f * 0.5, f * 0.5, i === seq.length - 1 ? 0.65 : 0.14, 'triangle', 0.19, times[i], dest);
    });
  }

  playGameOver() {
    if (!this._canPlay('powerups')) return;
    const dest = this._spatial(null, null, 0.55);
    if (this._playExternal('defeat', dest, 1.0, 0.0)) return;
    const seq = [392, 349, 311, 262, 196];
    seq.forEach((f, i) => this._toneTo(f, f * 0.96, i === 4 ? 0.72 : 0.22, 'sawtooth', 0.2, i * 0.2, dest));
  }
}
