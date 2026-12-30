// Persistent Garage Economy, Modular Tank Customization, Spray Finishes, Stat Bonuses & Radio Banter

const GARAGE_KEY = 'db3d_garage_v2'; // clean progression schema (MK I starter -> Golden Apex Prestige!)

export const PAINT_JOBS = [
  { id: 'olive',     name: 'Field Olive',    cost: 0,   res: 'scrap', rgb: [0.46, 0.60, 0.34], trim: [0.24, 0.30, 0.18], bonus: 'Starter',        stats: {} },
  { id: 'camo',      name: 'Stealth Slate',  cost: 40,  res: 'scrap', rgb: [0.34, 0.38, 0.42], trim: [0.58, 0.66, 0.72], bonus: '+10% Stealth',   stats: { stealthBonus: 0.10 } },
  { id: 'desert',    name: 'Dune Viper',     cost: 55,  res: 'scrap', rgb: [0.90, 0.72, 0.44], trim: [0.54, 0.34, 0.16], bonus: '+6% Speed',      stats: { speedMult: 0.06 } },
  { id: 'arctic',    name: 'Arctic Cobalt',  cost: 65,  res: 'scrap', rgb: [0.28, 0.68, 0.96], trim: [0.82, 0.92, 1.0],  bonus: '+25% Ice Grip',  stats: { iceGrip: 0.25 } },
  { id: 'bronze',    name: 'Royal Bronze',   cost: 95,  res: 'scrap', rgb: [0.78, 0.56, 0.28], trim: [0.98, 0.82, 0.38], bonus: '+10% Scrap',     stats: { scrapMult: 0.10 } },
  { id: 'hazard',    name: 'Hazard Yellow',  cost: 3,   res: 'cells', rgb: [0.98, 0.82, 0.12], trim: [0.14, 0.15, 0.18], bonus: '+10% Reload',    stats: { fireRateMult: 0.10 } },
  { id: 'crimson',   name: 'Crimson Ace',    cost: 4,   res: 'cells', rgb: [0.92, 0.22, 0.26], trim: [1.0, 0.82, 0.28],  bonus: '+12% Damage',    stats: { dmgMult: 0.12 } },
  { id: 'neon',      name: 'Cyber Obsidian', cost: 1,   res: 'cores', rgb: [0.18, 0.20, 0.28], trim: [0.25, 0.96, 1.0],  bonus: '+15% Dash',      stats: { dashRefillMult: 0.15 } },
  { id: 'gold_apex', name: 'Apex Gold',      cost: 2,   res: 'cores', rgb: [1.0, 0.82, 0.24],  trim: [1.0, 0.94, 0.58],  bonus: '+15% Scrap/+HP', stats: { scrapMult: 0.15, hpBonus: 1 }, prestige: true }
];

export const SPRAY_PATTERNS = [
  { id: 'solid',   name: 'Factory Matte', cost: 0,  res: 'scrap', tex: 'steel',         bonus: 'Clean Steel',   stats: {} },
  { id: 'camo',    name: 'Woodland Camo', cost: 45, res: 'scrap', tex: 'spray_camo',    bonus: '+12% Stealth',  stats: { stealthBonus: 0.12 } },
  { id: 'stripes', name: 'Hazard Stripe', cost: 60, res: 'scrap', tex: 'spray_stripes', bonus: '+6% Dash',      stats: { dashRefillMult: 0.06 } },
  { id: 'digital', name: 'Digital Spec',  cost: 3,  res: 'cells', tex: 'spray_digital', bonus: '+10% Ammo',     stats: { ammoMult: 0.10 } },
  { id: 'gilded',  name: 'Royal Filigree',cost: 2,  res: 'cores', tex: 'spray_gilded',  bonus: '+15% Scrap',    stats: { scrapMult: 0.15 }, prestige: true }
];

export const CHASSIS_KITS = [
  { id: 'surplus',     name: 'MK I Vanguard',   cost: 0,   res: 'scrap', mesh: 'mod_hull_surplus', isModular: true,
    turretSpeed: 4.8,
    powerId: 'invuln', powerName: 'OVERDRIVE SHIELD', powerKey: 'G', powerCd: 16, powerDesc: '2.8s Invulnerability dome!',
    bonus: 'Shield Power · Balanced', drawback: 'None (All-rounder)', stats: {} },
  { id: 'wedge',       name: 'Ghost Scout',     cost: 70,  res: 'scrap', mesh: 'mod_hull_wedge',   isModular: true,
    turretSpeed: 7.4,
    powerId: 'cloak', powerName: 'PHASE CLOAK', powerKey: 'G', powerCd: 15, powerDesc: '4.0s Invisibility +40% ambush crit!',
    bonus: 'Invisibility · Fast Turret', drawback: '-1 Max Armor HP', stats: { speedMult: 0.14, turnMult: 0.18, dashRefillMult: 0.10, hpBonus: -1 } },
  { id: 'heavy',       name: 'Bastion Brawler', cost: 95,  res: 'scrap', mesh: 'mod_hull_heavy',   isModular: true,
    turretSpeed: 2.5,
    powerId: 'aegis', powerName: 'AEGIS FORTRESS', powerKey: 'G', powerCd: 18, powerDesc: '3.5s Reflect barrier + radial slam!',
    bonus: 'Reflect Slam · +3 HP', drawback: '-12% Spd · Slow Turret', stats: { hpBonus: 3, speedMult: -0.12, turnMult: -0.22 } },
  { id: 'royal',       name: 'Golden Tycoon ★', cost: 250, res: 'scrap', mesh: 'mod_hull_royal',   isModular: true, prestige: true,
    turretSpeed: 4.2,
    powerId: 'audit', powerName: 'ORBITAL AUDIT', powerKey: 'G', powerCd: 20, powerDesc: 'Golden airstrike beam + bonus Scrap!',
    bonus: 'Airstrike · +2 HP/+15% ⚙', drawback: '-10% Dash Refill', stats: { hpBonus: 2, speedMult: 0.08, scrapMult: 0.15, dashRefillMult: -0.10 } },
  { id: 'glb_hover',   name: 'Quantum Warper',  cost: 0,   res: 'scrap', mesh: 'glb_hover_tank',   isGLB: true,
    turretSpeed: 6.4,
    powerId: 'warp', powerName: 'QUANTUM SURGE', powerKey: 'G', powerCd: 13, powerDesc: 'Free short Blink + 4s Hover!',
    bonus: 'Free Blink · Agile Turret', drawback: '-10% Primary DMG', stats: { speedMult: 0.12, turnMult: 0.12, iceGrip: 0.40, dmgMult: -0.10 } },
  { id: 'glb_ww',      name: 'CC0 WW Tank',     cost: 0,   res: 'scrap', mesh: 'glb_ww_tank',      isGLB: true,
    turretSpeed: 3.4,
    powerId: 'invuln', powerName: 'OVERDRIVE SHIELD', powerKey: 'G', powerCd: 16, powerDesc: '2.8s Invulnerability dome!',
    bonus: '+1 HP (Static Mesh)', drawback: '-4% Spd · Heavy Turret', stats: { hpBonus: 1, speedMult: -0.04, turnMult: -0.12 } },
  { id: 'glb_cartoon', name: 'CC0 Toy Tank',    cost: 0,   res: 'scrap', mesh: 'glb_cartoon_tank', isGLB: true,
    turretSpeed: 5.8,
    powerId: 'cloak', powerName: 'PHASE CLOAK', powerKey: 'G', powerCd: 15, powerDesc: '4.0s Invisibility!',
    bonus: '+6% Spd (Static Mesh)', drawback: 'Static fused turret', stats: { speedMult: 0.06 } },
  { id: 'glb_lowpoly', name: 'CC0 Modern MBT',  cost: 0,   res: 'scrap', mesh: 'glb_lowpoly_tank', isGLB: true,
    turretSpeed: 4.5,
    powerId: 'aegis', powerName: 'AEGIS FORTRESS', powerKey: 'G', powerCd: 18, powerDesc: '3.5s Reflect barrier + slam!',
    bonus: '+8% Dmg (Static Mesh)', drawback: 'Static fused turret', stats: { dmgMult: 0.08 } }
];

export const TRACK_KITS = [
  { id: 'std',    name: 'Standard Links', cost: 0,  res: 'scrap', mesh: 'mod_tracks_std',    bonus: 'Starter Grip',         stats: {} },
  { id: 'wide',   name: 'Wide Tundra',    cost: 55, res: 'scrap', mesh: 'mod_tracks_wide',   bonus: '+50% Ice Grip / +1HP', stats: { iceGrip: 0.50, hpBonus: 1, speedMult: -0.03 } },
  { id: 'fast',   name: 'Sprint Rollers', cost: 75, res: 'scrap', mesh: 'mod_tracks_fast',   bonus: '+12% Spd / +12% Dash', stats: { speedMult: 0.12, dashRefillMult: 0.12 } },
  { id: 'spiked', name: 'Spiked Siege',   cost: 3,  res: 'cells', mesh: 'mod_tracks_spiked', bonus: '+1 HP / +15% Dmg',     stats: { hpBonus: 1, dmgMult: 0.15, speedMult: -0.04 } }
];

export const ARMOR_KITS = [
  { id: 'none',     name: 'Bare Fenders',  cost: 0,   res: 'scrap', mesh: null,                  bonus: 'Lightest (+4% Spd)', stats: { speedMult: 0.04 } },
  { id: 'sandbags', name: 'Sandbags',      cost: 40,  res: 'scrap', mesh: 'mod_armor_sandbags',  bonus: '+1 HP',              stats: { hpBonus: 1 } },
  { id: 'era',      name: 'ERA Bricks',    cost: 80,  res: 'scrap', mesh: 'mod_armor_era',       bonus: '+2 HP / -5% Spd',    stats: { hpBonus: 2, speedMult: -0.05 } },
  { id: 'skirts',   name: 'Brass Skirts',  cost: 140, res: 'scrap', mesh: 'mod_armor_skirts',    bonus: '+2 HP / +10% Scrap', stats: { hpBonus: 2, scrapMult: 0.10 }, prestige: true }
];

export const TURRET_KITS = [
  { id: 'std',   name: 'Cast Dome',       cost: 0,   res: 'scrap', mesh: 'mod_turret_std',   bonus: 'Balanced',             stats: {} },
  { id: 'scout', name: 'Optics Wedge',    cost: 65,  res: 'scrap', mesh: 'mod_turret_scout', bonus: '+18% Turn / +10% Rate',stats: { turnMult: 0.18, fireRateMult: 0.10 } },
  { id: 'siege', name: 'Siege Bustle',    cost: 90,  res: 'scrap', mesh: 'mod_turret_siege', bonus: '+1 HP / +25% Ammo',    stats: { hpBonus: 1, ammoMult: 0.25, turnMult: -0.08 } },
  { id: 'royal', name: 'Apex Royal ★',    cost: 180, res: 'scrap', mesh: 'mod_turret_royal', bonus: '+1 HP / +15% Rate',    stats: { hpBonus: 1, fireRateMult: 0.15, turnMult: 0.12 }, prestige: true }
];

export const BARREL_STYLES = [
  { id: 'single', name: 'Classic 75mm',  cost: 0,   res: 'scrap', mesh: 'mod_barrel_single', bonus: 'Balanced',            stats: {} },
  { id: 'long',   name: 'Rail Sniper',   cost: 75,  res: 'scrap', mesh: 'mod_barrel_long',   bonus: '+20% Dmg / -5% Rate', stats: { dmgMult: 0.20, fireRateMult: -0.05 } },
  { id: 'mortar', name: 'Siege Mortar',  cost: 85,  res: 'scrap', mesh: 'mod_barrel_mortar', bonus: '+30% Dmg / -10% Rate',stats: { dmgMult: 0.30, fireRateMult: -0.10 } },
  { id: 'twin',   name: 'Twin Heavy ★',  cost: 130, res: 'scrap', mesh: 'mod_barrel_twin',   bonus: '+22% Rate / +15% Dmg',stats: { fireRateMult: 0.22, dmgMult: 0.15 }, prestige: true }
];

export const TOPPERS = [
  { id: 'none',   name: 'Standard Hatch', cost: 0,  res: 'scrap', icon: '—',  bonus: '—',            stats: {} },
  { id: 'flag',   name: 'Victory Pennant',cost: 30, res: 'scrap', icon: '🚩', bonus: '+5% Scrap',    stats: { scrapMult: 0.05 } },
  { id: 'mug',    name: 'Coffee Mug',     cost: 45, res: 'scrap', icon: '☕', bonus: '+8% Reload',   stats: { fireRateMult: 0.08 } },
  { id: 'duck',   name: 'Tactical Duck',  cost: 60, res: 'scrap', icon: '🦆', bonus: '+10% Scrap',   stats: { scrapMult: 0.10 } },
  { id: 'radar',  name: 'Radar Dish',     cost: 3,  res: 'cells', icon: '📡', bonus: '+12% Turn',    stats: { turnMult: 0.12 } },
  { id: 'beacon', name: 'Hazard Siren',   cost: 4,  res: 'cells', icon: '🚨', bonus: '+10% Dash',    stats: { dashRefillMult: 0.10 } },
  { id: 'crown',  name: 'Apex Crown ★',   cost: 1,  res: 'cores', icon: '👑', bonus: '+20% Scrap',   stats: { scrapMult: 0.20, hpBonus: 1 }, prestige: true }
];

export const UPGRADE_DEFS = [
  { id: 'armor',   name: 'Hull Plating',   max: 4, baseCost: 25, step: 25, res: 'scrap', desc: '+1 Max Armor HP per level' },
  { id: 'cannon',  name: 'Cannon Tier',    max: 4, baseCost: 40, step: 45, res: 'scrap', desc: 'Start stages at higher MK visual tier' },
  { id: 'engine',  name: 'Turbo Treads',   max: 4, baseCost: 30, step: 30, res: 'scrap', desc: '+8% Speed & faster Dash cooldown' },
  { id: 'arsenal', name: 'Ammo Reserves',  max: 4, baseCost: 2,  step: 2,  res: 'cells', desc: '+25% Max ammo & faster regen' },
  { id: 'hq',      name: 'Eagle Bastion',  max: 3, baseCost: 1,  step: 1,  res: 'cores', desc: 'Start every stage with Steel HQ shield' }
];

export const RADIO_BANTER = [
  { speaker: 'HQ RADIO',        line: 'AI Commandant Brick mistook our golden Eagle statue for a nuclear toaster. Defend it!' },
  { speaker: 'SAND VIPER',      line: 'My desert fortresses are 100% sand. Please do not bring a leaf blower.' },
  { speaker: 'FROST TITAN',     line: 'I set the thermostat to -40°. Nobody touches my icy lawn.' },
  { speaker: 'JUNGLE HYDRA',    line: 'We hid three tanks in those bushes. No, not those bushes. The other ones.' },
  { speaker: 'MAGMA OVERLORD',  line: 'Caution: floor is occasionally lava. Management accepts zero liability.' },
  { speaker: 'TESLA ARCHON',    line: 'Warning: driving through puddles while I charge my coil voids your warranty.' },
  { speaker: 'SCORPION KING',   line: 'I ordered 600 proximity mines by mistake. Help yourself!' },
  { speaker: 'GLACIER WARDEN',  line: 'Our budget went entirely into dramatic blue laser lights.' },
  { speaker: 'PYROCOLOSSUS',    line: 'Who keeps leaving red fuel barrels next to my brick walls?!' },
  { speaker: 'OMEGA CITADEL',   line: 'Final Boss Protocol: pretend this wasn’t started over a parking dispute.' }
];

export const PROP_QUIPS = ['SCRAP JACKPOT!', 'FREE BOLTS!', 'BUDGET CUT!', 'SALVAGED!', 'RECYCLED!'];

export const BLINK_COST = 25;
export const MAX_BLINK_CHARGES = 3;
export const DEFAULT_LOADOUT = ['spread', 'laser', 'mortar', 'tesla'];

// Players start in a humble MK I Surplus Olive tank and EARN the Golden Apex Prestige build!
const DEFAULT_GARAGE = {
  scrap: 65,
  cells: 2,
  cores: 0,
  blinkCharges: 2,
  loadout: [...DEFAULT_LOADOUT],
  chassis: 'surplus',
  tracks: 'std',
  armorKit: 'none',
  turret: 'std',
  barrelStyle: 'single',
  paint: 'olive',
  spray: 'solid',
  topper: 'none',
  ownedChassis: ['surplus', 'glb_ww', 'glb_cartoon', 'glb_lowpoly', 'glb_hover'],
  ownedTracks: ['std'],
  ownedArmor: ['none'],
  ownedTurrets: ['std'],
  ownedBarrels: ['single'],
  ownedPaints: ['olive'],
  ownedSprays: ['solid'],
  ownedToppers: ['none'],
  upgrades: {
    armor: 1,
    cannon: 1,
    engine: 1,
    arsenal: 1,
    hq: 0
  }
};

export class GarageManager {
  constructor() {
    this.data = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      // Carry forward existing player's currency & upgrades from v1 save seamlessly!
      const raw = localStorage.getItem(GARAGE_KEY) || localStorage.getItem('db3d_garage_v1');
      if (!raw) return this._clone();
      const p = JSON.parse(raw);
      const merge = (arr, def) => Array.from(new Set([...(Array.isArray(arr) ? arr : []), ...def]));
      return {
        scrap: Number(p.scrap) || 0,
        cells: Number(p.cells) || 0,
        cores: Number(p.cores) || 0,
        blinkCharges: typeof p.blinkCharges === 'number' ? Math.max(0, Math.min(MAX_BLINK_CHARGES, p.blinkCharges)) : 2,
        loadout: Array.isArray(p.loadout) && p.loadout.length >= 1 ? p.loadout.slice(0, 4) : [...DEFAULT_LOADOUT],
        chassis: CHASSIS_KITS.some(x => x.id === p.chassis) ? p.chassis : 'surplus',
        tracks: TRACK_KITS.some(x => x.id === p.tracks) ? p.tracks : 'std',
        armorKit: ARMOR_KITS.some(x => x.id === p.armorKit) ? p.armorKit : 'none',
        turret: TURRET_KITS.some(x => x.id === p.turret) ? p.turret : 'std',
        barrelStyle: BARREL_STYLES.some(x => x.id === p.barrelStyle) ? p.barrelStyle : 'single',
        paint: PAINT_JOBS.some(x => x.id === p.paint) ? p.paint : 'olive',
        spray: SPRAY_PATTERNS.some(x => x.id === p.spray) ? p.spray : 'solid',
        topper: TOPPERS.some(x => x.id === p.topper) ? p.topper : 'none',
        ownedChassis: merge(p.ownedChassis, DEFAULT_GARAGE.ownedChassis),
        ownedTracks: merge(p.ownedTracks, DEFAULT_GARAGE.ownedTracks),
        ownedArmor: merge(p.ownedArmor, DEFAULT_GARAGE.ownedArmor),
        ownedTurrets: merge(p.ownedTurrets, DEFAULT_GARAGE.ownedTurrets),
        ownedBarrels: merge(p.ownedBarrels, DEFAULT_GARAGE.ownedBarrels),
        ownedPaints: merge(p.ownedPaints, DEFAULT_GARAGE.ownedPaints),
        ownedSprays: merge(p.ownedSprays, DEFAULT_GARAGE.ownedSprays),
        ownedToppers: merge(p.ownedToppers, DEFAULT_GARAGE.ownedToppers),
        upgrades: { ...DEFAULT_GARAGE.upgrades, ...(p.upgrades || {}) }
      };
    } catch {
      return this._clone();
    }
  }

  _clone() {
    return {
      ...DEFAULT_GARAGE,
      loadout: [...DEFAULT_LOADOUT],
      ownedChassis: [...DEFAULT_GARAGE.ownedChassis],
      ownedTracks: [...DEFAULT_GARAGE.ownedTracks],
      ownedArmor: [...DEFAULT_GARAGE.ownedArmor],
      ownedTurrets: [...DEFAULT_GARAGE.ownedTurrets],
      ownedBarrels: [...DEFAULT_GARAGE.ownedBarrels],
      ownedPaints: [...DEFAULT_GARAGE.ownedPaints],
      ownedSprays: [...DEFAULT_GARAGE.ownedSprays],
      ownedToppers: [...DEFAULT_GARAGE.ownedToppers],
      upgrades: { ...DEFAULT_GARAGE.upgrades }
    };
  }

  _selectOrBuy(list, ownedKey, selKey, id) {
    const item = list.find(x => x.id === id);
    if (!item) return false;
    if (!Array.isArray(this.data[ownedKey])) this.data[ownedKey] = [];
    if (this.data[ownedKey].includes(id)) {
      this.data[selKey] = id;
      this.save();
      return true;
    }
    if ((this.data[item.res] || 0) < item.cost) return false;
    this.data[item.res] -= item.cost;
    this.data[ownedKey].push(id);
    this.data[selKey] = id;
    this.save();
    return true;
  }

  selectOrBuyChassis(id) { return this._selectOrBuy(CHASSIS_KITS,   'ownedChassis', 'chassis',     id); }
  selectOrBuyTracks(id)  { return this._selectOrBuy(TRACK_KITS,     'ownedTracks',  'tracks',      id); }
  selectOrBuyArmor(id)   { return this._selectOrBuy(ARMOR_KITS,     'ownedArmor',   'armorKit',    id); }
  selectOrBuyTurret(id)  { return this._selectOrBuy(TURRET_KITS,    'ownedTurrets', 'turret',      id); }
  selectOrBuyBarrel(id)  { return this._selectOrBuy(BARREL_STYLES,  'ownedBarrels', 'barrelStyle', id); }
  selectOrBuyPaint(id)   { return this._selectOrBuy(PAINT_JOBS,     'ownedPaints',  'paint',       id); }
  selectOrBuySpray(id)   { return this._selectOrBuy(SPRAY_PATTERNS, 'ownedSprays',  'spray',       id); }
  selectOrBuyTopper(id)  { return this._selectOrBuy(TOPPERS,        'ownedToppers', 'topper',      id); }

  // Aggregate live gameplay bonuses across EVERY customizable slot!
  getComputedStats() {
    const d = this.data;
    const picked = [
      CHASSIS_KITS.find(x => x.id === d.chassis),
      TRACK_KITS.find(x => x.id === d.tracks),
      ARMOR_KITS.find(x => x.id === d.armorKit),
      TURRET_KITS.find(x => x.id === d.turret),
      BARREL_STYLES.find(x => x.id === d.barrelStyle),
      PAINT_JOBS.find(x => x.id === d.paint),
      SPRAY_PATTERNS.find(x => x.id === d.spray),
      TOPPERS.find(x => x.id === d.topper)
    ];
    const out = {
      hpBonus: 0,
      speedMult: 1.0,
      turnMult: 1.0,
      fireRateMult: 1.0,
      dmgMult: 1.0,
      dashRefillMult: 1.0,
      iceGrip: 0,
      ammoMult: 1.0,
      scrapMult: 1.0,
      stealthBonus: 0
    };
    for (const item of picked) {
      if (!item || !item.stats) continue;
      for (const [k, v] of Object.entries(item.stats)) {
        if (k === 'hpBonus' || k === 'iceGrip' || k === 'stealthBonus') out[k] += v;
        else out[k] += v;
      }
    }
    out.speedMult = Math.max(0.75, Math.min(1.65, out.speedMult));
    out.turnMult = Math.max(0.55, Math.min(1.85, out.turnMult));
    out.fireRateMult = Math.max(0.75, Math.min(1.75, out.fireRateMult));
    out.dmgMult = Math.max(0.8, Math.min(1.85, out.dmgMult));
    out.dashRefillMult = Math.max(0.8, Math.min(1.85, out.dashRefillMult));
    out.iceGrip = Math.max(0, Math.min(0.9, out.iceGrip));
    const chassis = CHASSIS_KITS.find(x => x.id === d.chassis) || CHASSIS_KITS[0];
    out.baseTurretSpeed = chassis.turretSpeed || 4.6;
    out.turretSpeed = +(out.baseTurretSpeed * out.turnMult).toFixed(2);
    return out;
  }

  getPaintSpec() {
    return PAINT_JOBS.find(x => x.id === this.data.paint) || PAINT_JOBS[0];
  }
  getSpraySpec() {
    return SPRAY_PATTERNS.find(x => x.id === this.data.spray) || SPRAY_PATTERNS[0];
  }

  buyBlinkCharge() {
    if ((this.data.blinkCharges || 0) >= MAX_BLINK_CHARGES) return false;
    if ((this.data.scrap || 0) < BLINK_COST) return false;
    this.data.scrap -= BLINK_COST;
    this.data.blinkCharges = (this.data.blinkCharges || 0) + 1;
    this.save();
    return true;
  }

  consumeBlinkCharge() {
    if ((this.data.blinkCharges || 0) <= 0) return false;
    this.data.blinkCharges--;
    this.save();
    return true;
  }

  toggleLoadoutWeapon(id) {
    const cur = Array.isArray(this.data.loadout) ? [...this.data.loadout] : [...DEFAULT_LOADOUT];
    const idx = cur.indexOf(id);
    if (idx >= 0) {
      if (cur.length <= 1) return false;
      cur.splice(idx, 1);
    } else {
      if (cur.length >= 4) cur.shift();
      cur.push(id);
    }
    this.data.loadout = cur;
    this.save();
    return true;
  }

  save() {
    try { localStorage.setItem(GARAGE_KEY, JSON.stringify(this.data)); } catch { /* ignore */ }
    for (const cb of this.listeners) cb(this.data);
  }

  onChange(cb) { this.listeners.add(cb); }

  addResource(res, amount) {
    if (res === 'scrap') this.data.scrap += amount;
    else if (res === 'cells') this.data.cells += amount;
    else if (res === 'cores') this.data.cores += amount;
    this.save();
  }

  getUpgradeCost(id) {
    const def = UPGRADE_DEFS.find(u => u.id === id);
    if (!def) return null;
    const lv = this.data.upgrades[id] || 0;
    if (lv >= def.max) return null;
    return { res: def.res, cost: def.baseCost + (lv - (id === 'hq' ? 0 : 1)) * def.step };
  }

  buyUpgrade(id) {
    const info = this.getUpgradeCost(id);
    if (!info || (this.data[info.res] || 0) < info.cost) return false;
    this.data[info.res] -= info.cost;
    this.data.upgrades[id] = (this.data.upgrades[id] || 0) + 1;
    this.save();
    return true;
  }
}
