// Persistent Keybindings & Controls Settings for Defense Budget

const STORAGE_KEY = 'db3d_controls_v2';

export const ACTIONS = [
  { id: 'up',    label: 'Move Up / Forward',   group: 'Movement' },
  { id: 'down',  label: 'Move Down / Reverse', group: 'Movement' },
  { id: 'left',  label: 'Move Left / Steer L', group: 'Movement' },
  { id: 'right', label: 'Move Right / Steer R',group: 'Movement' },
  { id: 'fire',  label: 'Primary Fire',        group: 'Combat' },
  { id: 'alt',   label: 'Secondary Weapon',    group: 'Combat' },
  { id: 'cycle', label: 'Next Weapon',         group: 'Combat' },
  { id: 'dash',  label: 'Turbo Dash',          group: 'Combat' },
  { id: 'emp',   label: 'EMP Shockwave',       group: 'Combat' },
  { id: 'parry', label: 'Reactive Parry',      group: 'Combat' },
  { id: 'blink', label: 'Teleport Blink (Aim)',group: 'Combat' },
  { id: 'power', label: 'Tank Superpower',     group: 'Combat' }
];

export const GLOBAL_ACTIONS = [
  { id: 'camera', label: 'Switch Camera Mode' },
  { id: 'pause',  label: 'Pause / Resume' },
  { id: 'mute',   label: 'Mute / Unmute Audio' }
];

export const DEFAULT_BINDINGS = {
  p1: {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    fire: 'Space',
    alt: 'KeyF',
    cycle: 'KeyQ',
    dash: 'ShiftLeft',
    emp: 'KeyE',
    parry: 'KeyV',
    blink: 'KeyT',
    power: 'KeyG'
  },
  p2: {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    fire: 'Enter',
    alt: 'Quote',
    cycle: 'Semicolon',
    dash: 'ShiftRight',
    emp: 'Slash',
    parry: 'Period',
    blink: 'Backslash',
    power: 'KeyH'
  },
  global: {
    camera: 'KeyC',
    pause: 'KeyP',
    mute: 'KeyM'
  },
  options: {
    allowArrowsP1Solo: true,
    mouseFire: true,
    rightClickMode: 'secondary', // 'secondary' | 'emp' | 'cycle' | 'off'
    mouseAim: true, // Smooth independent turret aiming with mouse (uses each tank's turret traverse speed!)
    laserSight: false // Optional subtle 3D barrel trace line for precision sniping
  }
};

export function formatKeyCode(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  const map = {
    Space: 'SPACE',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Enter: 'ENTER',
    Escape: 'ESC',
    Tab: 'TAB',
    Backspace: 'BKSP',
    Slash: '/',
    Backslash: '\\',
    Period: '.',
    Comma: ',',
    Semicolon: ';',
    Quote: "'",
    BracketLeft: '[',
    BracketRight: ']',
    Minus: '-',
    Equal: '=',
    Backquote: '`'
  };
  return map[code] || code.toUpperCase();
}

export class KeybindManager {
  constructor() {
    this.data = this._load();
    this.listeners = new Set();
  }

  _cloneDefaults() {
    return {
      p1: { ...DEFAULT_BINDINGS.p1 },
      p2: { ...DEFAULT_BINDINGS.p2 },
      global: { ...DEFAULT_BINDINGS.global },
      options: { ...DEFAULT_BINDINGS.options }
    };
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this._cloneDefaults();
      const parsed = JSON.parse(raw);
      return {
        p1: { ...DEFAULT_BINDINGS.p1, ...(parsed.p1 || {}) },
        p2: { ...DEFAULT_BINDINGS.p2, ...(parsed.p2 || {}) },
        global: { ...DEFAULT_BINDINGS.global, ...(parsed.global || {}) },
        options: { ...DEFAULT_BINDINGS.options, ...(parsed.options || {}) }
      };
    } catch {
      return this._cloneDefaults();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota issues
    }
    for (const cb of this.listeners) cb(this.data);
  }

  onChange(cb) {
    this.listeners.add(cb);
  }

  reset() {
    this.data = this._cloneDefaults();
    this.save();
  }

  setOption(key, value) {
    this.data.options[key] = typeof value === 'string' ? value : !!value;
    this.save();
  }

  // Returns conflict description string if a key was swapped away from another slot
  bind(section, actionId, code) {
    const prevCode = this.data[section][actionId];
    let swappedNote = null;

    // Detect & swap any duplicate key across p1, p2, global
    for (const sec of ['p1', 'p2', 'global']) {
      for (const [aid, existing] of Object.entries(this.data[sec])) {
        if ((sec !== section || aid !== actionId) && existing === code) {
          this.data[sec][aid] = prevCode;
          const secLabel = sec === 'p1' ? 'P1' : sec === 'p2' ? 'P2' : 'Global';
          swappedNote = `Swapped with ${secLabel} "${aid.toUpperCase()}" (${formatKeyCode(prevCode)})`;
        }
      }
    }

    this.data[section][actionId] = code;
    this.save();
    return swappedNote;
  }
}
