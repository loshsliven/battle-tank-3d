// 10 handcrafted 29×17 full-screen widescreen Defense Budget stages (flat tactical arena, zero elevation!)
// Terrain: .=open, B=brick, C=concrete(2HP), S=steel, F=forest, W=water, H=bridge, I=ice, X=barrel, +=repair, E=HQ
// Every stage culminates in a UNIQUE Military Unit Boss that transforms into a distinct Combat Robot!

export const GRID_W = 29;
export const GRID_H = 17;
export const GRID_SIZE = GRID_H; // Legacy alias for vertical rows (17)

export const POWERUP_DEFS = {
  health:   { id: 'health',   name: 'HEALTH PACK',    short: '+45 HP',   icon: '✚',  color: '#4ade80', rgb: [0.29, 0.90, 0.48], dur: 0,  desc: 'Field medkit — restores +45 Hull HP immediately!' },
  armor:    { id: 'armor',    name: 'ARMOR PACK',     short: '+45 ARMOR',icon: '🛡️', color: '#38bdf8', rgb: [0.22, 0.74, 0.97], dur: 0,  desc: 'Reactive Armor Plating (+45 Shield) — absorbs incoming damage before HP!' },
  mystery:  { id: 'mystery',  name: 'MYSTERY CRATE',  short: '? BONUS',  icon: '❓', color: '#fde047', rgb: [0.98, 0.84, 0.24], dur: 0,  desc: 'Mystery ? Crate — rolls a random high-impact tactical bonus or rare weapon!' },
  star:     { id: 'star',     name: 'STAR UPGRADE',   short: 'UPGRADE',  icon: '⭐', color: '#ffd166', rgb: [1.0, 0.82, 0.4],  dur: 0,  desc: 'Visual tank upgrade (Lv1→4), +armor & cannon power' },
  shield:   { id: 'shield',   name: 'ENERGY SHIELD',  short: 'SHIELD',   icon: '🛡️', color: '#38e8ff', rgb: [0.22, 0.91, 1.0], dur: 12, desc: 'Invulnerable dome shield + restores 1 armor' },
  freeze:   { id: 'freeze',   name: 'TIME FREEZE',    short: 'FREEZE',   icon: '❄️', color: '#60a5fa', rgb: [0.38, 0.65, 1.0], dur: 4.5, desc: 'Briefly freezes enemies & shells (4.5s)' },
  fortress: { id: 'fortress', name: 'STEEL FORTRESS', short: 'FORTRESS', icon: '🏗️', color: '#cbd5e1', rgb: [0.8, 0.84, 0.9],  dur: 18, desc: 'Reinforces HQ with steel walls' },
  nuke:     { id: 'nuke',     name: 'ORBITAL NUKE',   short: 'NUKE',     icon: '💣', color: '#ff5252', rgb: [1.0, 0.32, 0.32], dur: 0,  desc: 'Destroys all normal enemies (heavily damages boss!)' },
  life:     { id: 'life',     name: 'REPAIR & +1 UP', short: '+ARMOR',   icon: '💚', color: '#4ade80', rgb: [0.29, 0.87, 0.5], dur: 0,  desc: 'Full armor repair + 1 extra reserve tank' },
  triple:   { id: 'triple',   name: 'TRIPLE VOLLEY',  short: 'TRIPLE',   icon: '🔱', color: '#fb923c', rgb: [0.98, 0.57, 0.24],dur: 14, desc: 'Refills Scatter ammo & overcharges triple shot' },
  laser:    { id: 'laser',    name: 'RAIL LASER',     short: 'LASER',    icon: '⚡', color: '#e879f9', rgb: [0.91, 0.47, 0.98],dur: 11, desc: 'Refills Laser ammo & fires piercing rail beam' },
  missile:  { id: 'missile',  name: 'HOMING ROCKETS', short: 'MISSILES', icon: '🚀', color: '#f87171', rgb: [0.97, 0.44, 0.44],dur: 14, desc: 'Refills Rockets & fires auto-tracking missiles' },
  turbo:    { id: 'turbo',    name: 'TURBO DRIVE',    short: 'TURBO',    icon: '🔥', color: '#facc15', rgb: [0.98, 0.8, 0.08], dur: 12, desc: 'Speed boost, rapid fire & ram damage' },
  drone:    { id: 'drone',    name: 'DRONE WINGMAN',  short: 'DRONE',    icon: '🛸', color: '#2dd4bf', rgb: [0.18, 0.83, 0.75],dur: 22, desc: 'Orbiting ally auto-turret' },
  hover:    { id: 'hover',    name: 'HOVER BOOTS',    short: 'HOVER',    icon: '💨', color: '#818cf8', rgb: [0.51, 0.55, 0.97],dur: 18, desc: 'Glide over water & ignore ice' }
};

export const WEAPONS = [
  { id: 'spread',  slot: 1, name: 'SCATTER',  icon: '🔱', color: '#fb923c', maxAmmo: 10, regenSec: 3.4,  cd: 0.42, dmgLabel: '10×3 (×1.5 Close)', trait: 'POINT-BLANK + RICOCHET', desc: '3-pellet ricochet volley (×1.5 point-blank bonus within 4 tiles, bounces twice!)' },
  { id: 'laser',   slot: 2, name: 'LASER',    icon: '⚡', color: '#e879f9', maxAmmo: 3,  regenSec: 16.0, cd: 0.65, dmgLabel: '18→165',            trait: '2.5s MAX CHARGE',        desc: 'HIGHEST DMG (165)! HOLD RMB for 2.5s for a piercing rail blast through EVERYTHING!' },
  { id: 'missile', slot: 3, name: 'ROCKETS',  icon: '🚀', color: '#f87171', maxAmmo: 6,  regenSec: 4.8,  cd: 0.55, dmgLabel: '22×2',              trait: 'AUTO-TRACK',             desc: 'Twin homing rockets (22 dmg each — locks onto fast Interceptors & rivals!)' },
  { id: 'mortar',  slot: 4, name: 'MORTAR',   icon: '💣', color: '#facc15', maxAmmo: 4,  regenSec: 6.5,  cd: 0.85, dmgLabel: '115 AoE',           trait: 'HEAVY SIEGE',            desc: 'SKILL SIEGE (115 center / 75 splash)! Arcs over steel walls & shatters bricks!' },
  { id: 'flame',   slot: 5, name: 'FLAME',    icon: '🔥', color: '#ff6b35', maxAmmo: 14, regenSec: 1.8,  cd: 0.18, dmgLabel: '13 + BURN',         trait: 'CLOSE BURN DoT',         desc: 'Roaring napalm cone (13/hit + 6/s burn for 3.5s) — melts ice & burns ambush bushes!' },
  { id: 'cryo',    slot: 6, name: 'CRYO',     icon: '❄️', color: '#38e8ff', maxAmmo: 8,  regenSec: 3.8,  cd: 0.45, dmgLabel: '22 + SHATTER',      trait: 'BRITTLE + FREEZE',       desc: '22 dmg + Brittle (+25% shatter dmg); 3rd hit freezes solid for 1.4s in an ice crystal!' },
  { id: 'tesla',   slot: 7, name: 'TESLA',    icon: '🌩️', color: '#a78bfa', maxAmmo: 5,  regenSec: 4.8,  cd: 0.58, dmgLabel: '26 (40 Water)',     trait: 'CHAIN + SHOCK',          desc: 'Jagged lightning chains 4 targets (40 on water), cracks shields & jolts turrets!' },
  { id: 'mines',   slot: 8, name: 'MINES',    icon: '🎯', color: '#4ade80', maxAmmo: 5,  regenSec: 5.5,  cd: 0.50, dmgLabel: '135 + SLOW',        trait: 'MAX DMG TRAP',           desc: 'HIGHEST TRAP DMG (135) + 2s concussion slow — stealth tripwire ambush!' }
];

export const POWERUP_IDS = Object.keys(POWERUP_DEFS);

export const THEMES = {
  fortress: {
    name: 'SUNNY FORTRESS', groundTex: 'ground_fortress', wallTex: 'wall_stone', cliffTint: [0.68, 0.62, 0.50],
    skyTop: '#2c68ad', skyHorizon: '#ffca7a', skyBottom: '#6a5640',
    sunDir: [0.64, 0.56, 0.52], sunColor: [1.46, 1.16, 0.78],
    hemiSky: [0.60, 0.68, 0.84], hemiGround: [0.38, 0.28, 0.16],
    fogColor: '#e2bd8c', fogNear: 36, fogFar: 86,
    brickTint: [1.08, 1.04, 0.96], forestTint: [0.30, 0.64, 0.22], lampColor: [1.0, 0.84, 0.42],
    groundTint: [1.22, 1.08, 0.84], moatColor: [0.22, 0.54, 0.68]
  },
  desert: {
    name: 'DESERT CANYON', groundTex: 'ground_desert', wallTex: 'wall_sandstone', cliffTint: [0.84, 0.52, 0.30],
    skyTop: '#1e66b8', skyHorizon: '#ffb864', skyBottom: '#96582a',
    sunDir: [0.72, 0.62, 0.30], sunColor: [1.44, 1.08, 0.68],
    hemiSky: [0.70, 0.72, 0.82], hemiGround: [0.46, 0.28, 0.14],
    fogColor: '#f0b16c', fogNear: 34, fogFar: 84,
    brickTint: [1.14, 1.02, 0.90], forestTint: [0.44, 0.66, 0.20], lampColor: [1.0, 0.78, 0.34],
    groundTint: [1.34, 1.04, 0.68], moatColor: [0.22, 0.66, 0.72]
  },
  arctic: {
    name: 'ARCTIC NIGHTFALL', groundTex: 'ground_arctic', wallTex: 'wall_ice', cliffTint: [0.38, 0.58, 0.82],
    skyTop: '#0d2654', skyHorizon: '#3886c4', skyBottom: '#1a3558',
    sunDir: [-0.45, 0.65, 0.55], sunColor: [0.92, 1.08, 1.32],
    hemiSky: [0.46, 0.66, 0.96], hemiGround: [0.20, 0.30, 0.46],
    fogColor: '#366494', fogNear: 34, fogFar: 84,
    brickTint: [1.02, 1.08, 1.16], forestTint: [0.22, 0.68, 0.62], lampColor: [0.45, 0.94, 1.0],
    groundTint: [0.92, 1.08, 1.28], moatColor: [0.16, 0.58, 0.95]
  },
  jungle: {
    name: 'EMERALD JUNGLE', groundTex: 'ground_jungle', wallTex: 'wall_temple', cliffTint: [0.36, 0.52, 0.32],
    skyTop: '#166e78', skyHorizon: '#9be0b4', skyBottom: '#244a32',
    sunDir: [0.4, 0.88, 0.32], sunColor: [1.18, 1.22, 0.92],
    hemiSky: [0.52, 0.82, 0.68], hemiGround: [0.22, 0.38, 0.18],
    fogColor: '#66ad8e', fogNear: 34, fogFar: 84,
    brickTint: [1.04, 1.10, 0.96], forestTint: [0.22, 0.84, 0.32], lampColor: [0.55, 1.0, 0.62],
    groundTint: [0.92, 1.28, 0.86], moatColor: [0.14, 0.68, 0.64]
  },
  volcano: {
    name: 'VOLCANIC FOUNDRY', groundTex: 'ground_volcano', wallTex: 'wall_obsidian', cliffTint: [0.34, 0.20, 0.18],
    skyTop: '#33141c', skyHorizon: '#cc4822', skyBottom: '#4a1b12',
    sunDir: [0.55, 0.6, -0.45], sunColor: [1.36, 0.84, 0.48],
    hemiSky: [0.62, 0.34, 0.28], hemiGround: [0.48, 0.18, 0.08],
    fogColor: '#7a2f1e', fogNear: 34, fogFar: 82,
    brickTint: [1.12, 1.02, 0.98], forestTint: [0.62, 0.42, 0.18], lampColor: [1.0, 0.52, 0.16],
    groundTint: [1.18, 0.86, 0.72], moatColor: [0.96, 0.34, 0.08]
  },
  citadel: {
    name: 'IRON CITADEL', groundTex: 'ground_citadel', wallTex: 'wall_citadel', cliffTint: [0.30, 0.38, 0.52],
    skyTop: '#1a2f5c', skyHorizon: '#5b7eb5', skyBottom: '#232e42',
    sunDir: [0.6, 0.72, 0.42], sunColor: [1.16, 1.20, 1.32],
    hemiSky: [0.54, 0.68, 0.94], hemiGround: [0.28, 0.32, 0.42],
    fogColor: '#486088', fogNear: 36, fogFar: 88,
    brickTint: [1.02, 1.08, 1.18], forestTint: [0.34, 0.68, 0.44], lampColor: [0.68, 0.90, 1.0],
    groundTint: [0.96, 1.06, 1.24], moatColor: [0.22, 0.52, 0.86]
  }
};

// Legend (17 × 17 — '_' = void cutout shaping each stage island!):
// .=empty, _=void/chasm, B=brick, C=concrete(2HP), S=steel, F=forest, W=water, H=bridge, I=ice, X=barrel, +=repair, E=HQ
export const STAGES = [
  {
    name: 'STAGE 1', theme: 'fortress', shapeName: 'GOLDEN RAMPARTS',
    boss: {
      name: 'IRON CRUSHER', kit: 'shoulders', power: 'slam', powerLabel: 'SHOCKWAVE SLAM',
      unitType: 'artillery', unitLabel: 'SELF-PROPELLED HOWITZER',
      mechType: 'titan', mechLabel: 'SIEGE TITAN MECH', mechPattern: 'siege_slam',
      hp: 16, speed: 0.96, fireCd: 2.05, bulletSpeed: 5.4, color: [0.78, 0.18, 0.22], trim: [0.96, 0.72, 0.22], spread: 3, pts: 2500, weak: ['laser','mortar','mine'], resist: ['spread','flame']
    },
    grid: [
      '__.............__',
      '_..B..BB...BB..B_',
      '..BB..BB...BB..B.',
      '.B...B.CCC.B...B.',
      '.....B..X..B.....',
      '.FF..B..F..B..FF.',
      '.BB..BB.+.BB..BB.',
      '.WH...F...F...HW.',
      '....BB.SSS.BB....',
      '.BB.B...X...B.BB.',
      '.BB.B..F.F..B.BB.',
      '.F...B.BBB.B...F.',
      '.BB..B.....B..BB.',
      '_BB.X..BBB..X.BB_',
      '__.....BBB.....__',
      '__.....BBB.....__',
      '__.....BEB.....__'
    ],
    // Strict progressive onboarding: Stage 1 = easy Scouts ONLY!
    enemies: ['scout', 'scout', 'scout', 'scout', 'scout', 'scout', 'scout', 'scout', 'scout', 'scout']
  },
  {
    name: 'STAGE 2', theme: 'desert', shapeName: 'CROSS CANYON',
    boss: {
      name: 'SAND VIPER', kit: 'shoulders', power: 'barrage', powerLabel: 'ARTILLERY BARRAGE',
      unitType: 'mlrs', unitLabel: 'MLRS ROCKET TRUCK',
      mechType: 'scorpion', mechLabel: 'SCORPION ARACHNID MECH', mechPattern: 'venom_barrage',
      hp: 22, speed: 1.24, fireCd: 1.6, bulletSpeed: 6.7, color: [0.88, 0.56, 0.14], trim: [0.98, 0.88, 0.4], spread: 3, pts: 2800, weak: ['cryo','missile','laser'], resist: ['mortar','flame']
    },
    grid: [
      '___...........___',
      '___..B..SS..B.___',
      '___..B..CC..B.___',
      '......B.X.B......',
      '.B.F..B...B..F.B.',
      '.WHW..BB.BB..WHW.',
      '.B.B..F.+.F..B.B.',
      '.B.S..B...B..S.B.',
      '.B.C..SCCCS..C.B.',
      '.F.X..B...B..X.F.',
      '.B.B..B.F.B..B.B.',
      '......B.B.B......',
      '___..B.BBB.B..___',
      '___..X.BBB.X..___',
      '___....BBB....___',
      '___....BBB....___',
      '___....BEB....___'
    ],
    // Introduces fast Interceptors alongside Scouts!
    enemies: ['scout', 'scout', 'fast', 'scout', 'scout', 'fast', 'scout', 'fast', 'scout', 'fast', 'scout']
  },
  {
    name: 'STAGE 3', theme: 'arctic', shapeName: 'DIAMOND GLACIER',
    boss: {
      name: 'FROST TITAN', kit: 'spikes', power: 'cryo', powerLabel: 'CRYO NOVA',
      unitType: 'rail', unitLabel: 'CRYO RAIL-DESTROYER',
      mechType: 'samurai', mechLabel: 'GLACIAL STRIKER MECH', mechPattern: 'cryo_rail',
      hp: 25, speed: 1.02, fireCd: 1.6, bulletSpeed: 6.7, color: [0.22, 0.62, 0.94], trim: [0.76, 0.94, 1.0], spread: 3, pts: 3400, weak: ['flame','laser','mortar'], resist: ['cryo']
    },
    grid: [
      '____.........____',
      '___...F.BBB.F.___',
      '__...I..IXI..I.__',
      '_...II..SSS..II._',
      '..F.I...I.I...I..',
      '.CC.I...I+I...ICC',
      '.WH.I...I.I...IHW',
      '.BB.I...CCC...IBB',
      '....I...F.F...I..',
      '.I.B.B...X...B.I.',
      '_I.S.B..BBB..B.I_',
      '__I..B.......B.__',
      '___..B..BBB..B___',
      '____.X..BBB..____',
      '____....BBB..____',
      '____....BBB..____',
      '____....BEB..____'
    ],
    // Introduces telegraphed Rail Snipers!
    enemies: ['scout', 'fast', 'sniper', 'scout', 'fast', 'sniper', 'scout', 'fast', 'sniper', 'fast', 'sniper', 'scout']
  },
  {
    name: 'STAGE 4', theme: 'jungle', shapeName: 'TWIN ISLANDS',
    boss: {
      name: 'JUNGLE HYDRA', kit: 'wings', power: 'summon', powerLabel: 'ESCORT SUMMON',
      unitType: 'gunship', unitLabel: 'ASSAULT GUNSHIP',
      mechType: 'valkyrie', mechLabel: 'VALKYRIE AERO-MECH', mechPattern: 'aero_swarm',
      hp: 24, speed: 1.08, fireCd: 1.5, bulletSpeed: 7.0, color: [0.16, 0.68, 0.36], trim: [0.68, 0.98, 0.42], spread: 5, pts: 3500
    },
    grid: [
      '.................',
      '.FF..B.B.B.B..FF.',
      '.F..B.FXFXF.B..F.',
      '.WH.F..SSS..F.HW.',
      '.F..B..F+F..B..F.',
      '_B..F.C...C.F..B_',
      '__..B.B.F.B.B..__',
      '__H.F.B...B.F.H__',
      '__..S..SSS..S..__',
      '_B..F.B.X.B.F..B_',
      '.B.B..B...B..B.B.',
      '.F.B..BB.BB..B.F.',
      '.B....F...F....B.',
      '.B..X..BBB..X..B.',
      '.......BBB.......',
      '.......BBB.......',
      '.......BEB.......'
    ],
    // Introduces arcing Demo Mortars!
    enemies: ['scout', 'fast', 'mortar', 'sniper', 'scout', 'mortar', 'fast', 'sniper', 'mortar', 'fast', 'scout', 'mortar']
  },
  {
    name: 'STAGE 5', theme: 'volcano', shapeName: 'OCTAGON CALDERA',
    boss: {
      name: 'MAGMA OVERLORD', kit: 'wings', power: 'inferno', powerLabel: 'INFERNO RING',
      unitType: 'gunship', unitLabel: 'NAPALM GUNSHIP',
      mechType: 'valkyrie', mechLabel: 'INFERNO VALKYRIE MECH', mechPattern: 'inferno_spiral',
      hp: 27, speed: 1.04, fireCd: 1.45, bulletSpeed: 7.2, color: [0.92, 0.3, 0.1], trim: [1.0, 0.78, 0.2], spread: 5, pts: 4000
    },
    grid: [
      '___...........___',
      '__..X..BBB..X..__',
      '_...S..F.F..S..._',
      '.B..C...X...C..B.',
      '....W..SSS..W....',
      '.X..H.B.+.B.H..X.',
      '.S..B.B...B.B..S.',
      '.B..B..X.X..B..B.',
      '.B..W..CCC..W..B.',
      '.F..H.F...F.H..F.',
      '.B..S.B.B.B.S..B.',
      '.B..X.B...B.X..B.',
      '_B....BB.BB....B_',
      '__..X..BBB..X..__',
      '___....BBB....___',
      '___....BBB....___',
      '___....BEB....___'
    ],
    // Introduces Front-Barrier Shieldbearers!
    enemies: ['fast', 'shielder', 'mortar', 'sniper', 'scout', 'shielder', 'mortar', 'fast', 'sniper', 'shielder', 'mortar', 'fast', 'shielder']
  },
  {
    name: 'STAGE 6', theme: 'citadel', shapeName: 'H-FORTRESS',
    boss: {
      name: 'TESLA ARCHON', kit: 'coil', power: 'tesla', powerLabel: 'LIGHTNING STORM',
      unitType: 'command', unitLabel: 'EW RADAR COMMAND RIG',
      mechType: 'omega', mechLabel: 'TESLA ARCHON MECH', mechPattern: 'storm_beam',
      hp: 30, speed: 1.02, fireCd: 1.4, bulletSpeed: 7.3, color: [0.46, 0.32, 0.88], trim: [0.38, 0.94, 1.0], spread: 3, pts: 4500
    },
    grid: [
      '.................',
      '.SS..C.SSS.C..SS.',
      '.B..X..I+I..X..B.',
      '.B..S..FFF..S..B.',
      '.W..B.B...B.B..W.',
      '___...B.SS.B..___',
      '___...I.XX.I..___',
      '___...B.FF.B..___',
      '___...C.SS.C..___',
      '___...I.BB.I..___',
      '.S..S..BBB..S..S.',
      '.B..X.B...B.X..B.',
      '.BB...BB.BB...BB.',
      '....X..BBB..X....',
      '.......BBB.......',
      '.......BBB.......',
      '.......BEB.......'
    ],
    // Introduces Heavy Juggernauts!
    enemies: ['heavy', 'shielder', 'sniper', 'mortar', 'fast', 'heavy', 'sniper', 'mortar', 'shielder', 'heavy', 'fast', 'sniper', 'heavy']
  },
  {
    name: 'STAGE 7', theme: 'desert', shapeName: 'ARROWHEAD PASS',
    boss: {
      name: 'SCORPION KING', kit: 'wings', power: 'mines', powerLabel: 'MINEFIELD DROP',
      unitType: 'mlrs', unitLabel: 'HEAVY MLRS CARRIER',
      mechType: 'scorpion', mechLabel: 'DUNE SCORPION MECH', mechPattern: 'mine_ambush',
      hp: 32, speed: 1.15, fireCd: 1.38, bulletSpeed: 7.4, color: [0.78, 0.42, 0.12], trim: [1.0, 0.85, 0.28], spread: 5, pts: 5000
    },
    grid: [
      '____.........____',
      '____.B..X..B.____',
      '___..B.SSS.B..___',
      '__...X..F..X...__',
      '__..C.B...B.C..__',
      '_...B..B+B..B..._',
      '_.WH...FFF...HW._',
      '.BB..C..X..C..BB.',
      '....BB.SSS.BB....',
      '.CC.B...X...B.CC.',
      '.B..B.F...F.B..B.',
      '.B.X..B.B.B..X.B.',
      '.BB..C.BBB.C..BB.',
      '.......BBB.......',
      '.......BBB.......',
      '.......BBB.......',
      '.......BEB.......'
    ],
    // Introduces Healer Engineers!
    enemies: ['fast', 'engineer', 'shielder', 'mortar', 'sniper', 'heavy', 'engineer', 'mortar', 'shielder', 'heavy', 'sniper', 'engineer', 'heavy', 'mortar']
  },
  {
    name: 'STAGE 8', theme: 'arctic', shapeName: 'STEPPED ZIGGURAT',
    boss: {
      name: 'GLACIER WARDEN', kit: 'spikes', power: 'laser', powerLabel: 'RAIL BEAM SWEEP',
      unitType: 'rail', unitLabel: 'MOBILE RAIL-SAM UNIT',
      mechType: 'samurai', mechLabel: 'RAIL-BLADE MECH', mechPattern: 'rail_sweep',
      hp: 34, speed: 0.96, fireCd: 1.35, bulletSpeed: 7.5, color: [0.18, 0.48, 0.88], trim: [0.85, 0.96, 1.0], spread: 3, pts: 5500
    },
    grid: [
      '___...........___',
      '___..I.CCC.I..___',
      '__...I.FXF.I...__',
      '_...WW.HHH.WW..._',
      '_...I...X...I..._',
      '..B.I..S+S..I.B..',
      '.I..I...I...I..I.',
      '.SS.WW.HHH.WW.SS.',
      '.F..I..CCC..I..F.',
      '.I.B.I..X..I.B.I.',
      '_I.C.B.SSS.B.C.I_',
      '__...B.F.F.B...__',
      '__B..B.BBB.B..B__',
      '___X...BBB...X___',
      '___....BBB....___',
      '___....BBB....___',
      '___....BEB....___'
    ],
    // Introduces Golden Loot Convoys!
    enemies: ['sniper', 'convoy', 'shielder', 'heavy', 'engineer', 'fast', 'mortar', 'sniper', 'heavy', 'convoy', 'shielder', 'mortar', 'engineer', 'heavy']
  },
  {
    name: 'STAGE 9', theme: 'volcano', shapeName: 'MAGMA CRUCIBLE',
    boss: {
      name: 'PYROCOLOSSUS', kit: 'shoulders', power: 'inferno', powerLabel: 'METEOR INFERNO',
      unitType: 'artillery', unitLabel: 'SIEGE MORTAR HOWITZER',
      mechType: 'titan', mechLabel: 'PYRO TITAN MECH', mechPattern: 'meteor_slam',
      hp: 38, speed: 1.02, fireCd: 1.28, bulletSpeed: 7.6, color: [0.95, 0.2, 0.14], trim: [1.0, 0.86, 0.24], spread: 5, pts: 6000, weak: ['cryo','laser','missile'], resist: ['flame']
    },
    grid: [
      '__.............__',
      '_..S.F..X..F.S.._',
      '_..C.B.SS.SS.B.._',
      '...B.X..F.F..X...',
      '.F..W..CCC..W..F.',
      '.B..H.B.+.B.H..B.',
      '__..W..X.X..W..__',
      '__..B.SSSSS.B..__',
      '__..B...X...B..__',
      '.B..C.B.F.B.C..B.',
      '.BB.X.B...B.X.BB.',
      '.F..B..CCC..B..F.',
      '_BB...BB.BB...BB_',
      '__..X..BBB..X..__',
      '__.....BBB.....__',
      '__.....BBB.....__',
      '__.....BEB.....__'
    ],
    enemies: ['heavy', 'mortar', 'shielder', 'engineer', 'fast', 'sniper', 'convoy', 'heavy', 'mortar', 'shielder', 'fast', 'heavy', 'engineer', 'mortar', 'heavy']
  },
  {
    name: 'STAGE 10', theme: 'citadel', shapeName: 'OMEGA CROWN',
    boss: {
      name: 'OMEGA CITADEL', kit: 'coil', power: 'omega', powerLabel: 'OMEGA OVERDRIVE',
      unitType: 'command', unitLabel: 'OMEGA COMMAND FORTRESS',
      mechType: 'omega', mechLabel: 'OMEGA OVERLORD MECH', mechPattern: 'omega_protocol',
      hp: 44, speed: 1.06, fireCd: 1.18, bulletSpeed: 7.8, color: [0.76, 0.12, 0.28], trim: [1.0, 0.88, 0.3], spread: 5, pts: 10000, weak: ['laser','tesla','mine'], resist: ['spread','shell']
    },
    grid: [
      '___...........___',
      '__...C.SSS.C...__',
      '_..X...F+F...X.._',
      '..B.S..CCC..S.B..',
      '.WH.C.B...B.C.HW.',
      '.S..B..SSS..B..S.',
      '.C..F..X.X..F..C.',
      '.WH.C.S...S.C.HW.',
      '.S..B..CCC..B..S.',
      '.C..X.B...B.X..C.',
      '_SS.S..BBB..S.SS_',
      '_B..F.B...B.F..B_',
      '__B..C.BBB.C..B__',
      '__..X..BBB..X..__',
      '___....BBB....___',
      '___....BBB....___',
      '___....BEB....___'
    ],
    enemies: ['heavy', 'shielder', 'sniper', 'engineer', 'mortar', 'fast', 'convoy', 'heavy', 'shielder', 'sniper', 'engineer', 'mortar', 'heavy', 'fast', 'sniper']
  }
];

// Expand all 10 stage grids into full-screen 29×17 widescreen arenas with dense tactical brick/cover flanks!
function expandGridToWidescreen(grid17, theme) {
  const flankCover = theme === 'arctic' ? 'C' : theme === 'jungle' ? 'F' : theme === 'citadel' ? 'C' : 'B';
  const leftWings = [
    '......',
    '.BBB..',
    '.B..B.',
    '.' + flankCover + 'BBX.',
    '..B.B.',
    '.FFBB.',
    '.B..B.',
    '.B.CB.',
    '.BB.F.',
    '.B.XB.',
    '.B..B.',
    '.' + flankCover + 'BBF.',
    '..B.B.',
    '.BBB..',
    '.B..B.',
    '..BB..',
    '......'
  ];
  return grid17.map((row, r) => {
    const cleanCore = row.replace(/_/g, '.');
    const L = leftWings[r] || '......';
    const R = L.split('').reverse().join('');
    return L + cleanCore + R;
  });
}

for (const st of STAGES) {
  if (st.grid && st.grid[0] && st.grid[0].length < GRID_W) {
    st.grid = expandGridToWidescreen(st.grid, st.theme);
  }
}

export const ENEMY_SPECS = {
  scout:    { name: 'SCOUT',        hp: 40,  dmg: 12, speed: 1.46, fireCd: 2.65, bulletSpeed: 4.4, pts: 120,  color: [0.84, 0.72, 0.44], hull: 'tankHull',      barrel: 'tankBarrel',       scale: 0.92, weak: ['shell','spread','flame'],   resist: [] },
  fast:     { name: 'INTERCEPTOR',  hp: 36,  dmg: 10, speed: 2.15, fireCd: 2.35, bulletSpeed: 5.0, pts: 220,  color: [0.92, 0.32, 0.42], hull: 'tankHullFast',  barrel: 'tankBarrel',       scale: 0.92, weak: ['cryo','missile','mine'],    resist: ['mortar'] },
  sniper:   { name: 'SNIPER',       hp: 55,  dmg: 28, speed: 1.52, fireCd: 2.45, bulletSpeed: 6.8, pts: 340,  color: [0.34, 0.68, 0.96], hull: 'tankHull',      barrel: 'tankBarrelLong',   scale: 0.94, weak: ['laser','mine','flame'],     resist: ['spread'] },
  mortar:   { name: 'DEMO MORTAR',  hp: 60,  dmg: 34, speed: 1.24, fireCd: 3.8,  bulletSpeed: 4.4, pts: 380,  color: [0.98, 0.56, 0.16], hull: 'tankHullHeavy', barrel: 'tankBarrelMortar', scale: 0.96, weak: ['missile','shell','flame'],  resist: ['mine'] },
  heavy:    { name: 'JUGGERNAUT',   hp: 110, dmg: 24, speed: 1.15, fireCd: 2.55, bulletSpeed: 5.0, pts: 550,  color: [0.34, 0.56, 0.40], hull: 'tankHullHeavy', barrel: 'tankBarrelTwin',   scale: 1.02, weak: ['laser','mortar','mine'],    resist: ['spread','flame'] },
  shielder: { name: 'SHIELDBEARER', hp: 85,  dmg: 16, speed: 1.2,  fireCd: 2.65, bulletSpeed: 4.7, pts: 480,  color: [0.22, 0.74, 0.86], hull: 'tankHullHeavy', barrel: 'tankBarrel',       scale: 0.98, weak: ['tesla','laser','mine'],     resist: ['spread'] },
  engineer: { name: 'ENGINEER',     hp: 55,  dmg: 10, speed: 1.38, fireCd: 3.15, bulletSpeed: 4.3, pts: 440,  color: [0.28, 0.82, 0.46], hull: 'tankHull',      barrel: 'tankBarrel',       scale: 0.93, weak: ['flame','spread','tesla'],   resist: ['cryo'] },
  convoy:   { name: 'LOOT CONVOY',  hp: 80,  dmg: 0,  speed: 1.95, fireCd: 99,   bulletSpeed: 0,   pts: 1200, color: [1.0, 0.84, 0.18],  hull: 'tankHullFast',  barrel: 'tankBarrel',       scale: 1.06, weak: ['cryo','mine','missile'],    resist: ['flame'] },
  boss:     { name: 'BOSS',         hp: 260, dmg: 24, speed: 0.98, fireCd: 1.85, bulletSpeed: 5.8, pts: 3000, color: [0.76, 0.16, 0.22], hull: 'tankHullHeavy', barrel: 'tankBarrelTwin',   scale: 1.46, weak: ['laser','tesla'],            resist: ['spread'] }
};

// ===== 6 Rotating Dense Tactical 29×17 Chaos Deathmatch Biomes (Large Permanent Steel Bunkers + Living Biome Hazards!) =====
export const DEATHMATCH_MAPS = [
  {
    name: 'SCRAPYARD FUEL PIT',
    theme: 'fortress',
    shapeName: 'CHAOS ARENA · STEEL BUNKERS',
    grid: [
      '.....B.................B.....',
      '.....BX..BBB.....BBB..XB.....',
      '.....B...BSS..B..SSB...B.....',
      '.BBB.F...S...X.X...S...F.BBB.',
      '...B.....BB.......BB.....B...',
      '..BB.SS...X.BB.BB.X...SS.BB..',
      '.....S....F.SS.SS.F....S.....',
      '..CB...X..B..B.B..B..X...BC..',
      '....F..SS.....+.....SS..F....',
      '..CB...X..B..B.B..B..X...BC..',
      '.....S....F.SS.SS.F....S.....',
      '..BB.SS...X.BB.BB.X...SS.BB..',
      '...B.....BB.......BB.....B...',
      '.BBB.F...S...X.X...S...F.BBB.',
      '.....B...BSS..B..SSB...B.....',
      '.....BX..BBB.....BBB..XB.....',
      '.....B.................B.....'
    ]
  },
  {
    name: 'ARCTIC DRIFT BASIN',
    theme: 'arctic',
    shapeName: 'CHAOS ARENA · FROZEN FORTRESS',
    grid: [
      '.....B.................B.....',
      '.....B.II..BB...BB..II.B.....',
      '.....B...SSB..B..BSS...B.....',
      '.BBB.I...S.II.X.II.S...I.BBB.',
      '...B..SS..I..BBB..I..SS..B...',
      '..BB.II...I.BF.FB.I...II.BB..',
      '.....S.X..I.SS.SS.I..X.S.....',
      '..CB..BB..I..III..I..BB..BC..',
      '....F..SS.I..I+I..I.SS..F....',
      '..CB..BB..I..III..I..BB..BC..',
      '.....S.X..I.SS.SS.I..X.S.....',
      '..BB.II...I.BF.FB.I...II.BB..',
      '...B..SS..I..BBB..I..SS..B...',
      '.BBB.I...S.II.X.II.S...I.BBB.',
      '.....B...SSB..B..BSS...B.....',
      '.....B.II..BB...BB..II.B.....',
      '.....B.................B.....'
    ]
  },
  {
    name: 'VOLCANO CRUCIBLE',
    theme: 'volcano',
    shapeName: 'LIVING BIOME · MAGMA VENTS',
    grid: [
      '.....B.................B.....',
      '.....BX..BBB.....BBB..XB.....',
      '.....B..SSB..BBB..BSS..B.....',
      '.BBB....S...X.B.X...S....BBB.',
      '...B.SS..B.........B..SS.B...',
      '..BB...S..X.SS.SS.X..S...BB..',
      '.....F.B..B.......B..B.F.....',
      '..CB..BX..B..S.S..B..XB..BC..',
      '....F..SS...C.+.C...SS..F....',
      '..CB..BX..B..S.S..B..XB..BC..',
      '.....F.B..B.......B..B.F.....',
      '..BB...S..X.SS.SS.X..S...BB..',
      '...B.SS..B.........B..SS.B...',
      '.BBB....S...X.B.X...S....BBB.',
      '.....B..SSB..BBB..BSS..B.....',
      '.....BX..BBB.....BBB..XB.....',
      '.....B.................B.....'
    ]
  },
  {
    name: 'CITADEL TESLA GRID',
    theme: 'citadel',
    shapeName: 'LIVING BIOME · POWER PYLONS',
    grid: [
      '.....B.................B.....',
      '.....B...BBB.....BBB...B.....',
      '.....B..SSB..BBB..BSS..B.....',
      '.BBB..WWHWW..S.S..WWHWW..BBB.',
      '...B..B.....F.S.F.....B..B...',
      '..BB.SS.B..X..BB..X..B.SS.BB.',
      '.....S....W.B...B.W....S.....',
      '..CB..BX..H.......H..XB..BC..',
      '....F..SS.W...+...W.SS..F....',
      '..CB..BX..H.......H..XB..BC..',
      '.....S....W.B...B.W....S.....',
      '..BB.SS.B..X..BB..X..B.SS.BB.',
      '...B..B.....F.S.F.....B..B...',
      '.BBB..WWHWW..S.S..WWHWW..BBB.',
      '.....B..SSB..BBB..BSS..B.....',
      '.....B...BBB.....BBB...B.....',
      '.....B.................B.....'
    ]
  },
  {
    name: 'JUNGLE TEMPLE RUINS',
    theme: 'jungle',
    shapeName: 'LIVING BIOME · REGROWING CANOPY',
    grid: [
      '.....B.................B.....',
      '.....BF..BBB.....BBB..FB.....',
      '.....B..SSB..CSC..BSS..B.....',
      '.BBB.F..S...W.H.W...S..F.BBB.',
      '...B..BB.F.........F.BB..B...',
      '..BB.F..SS.X.BBB.X.SS..F.BB..',
      '.....B..F..S..F..S..F..B.....',
      '..CB..BX..FF..S..FF..XB..BC..',
      '....F..SS....F+F....SS..F....',
      '..CB..BX..FF..S..FF..XB..BC..',
      '.....B..F..S..F..S..F..B.....',
      '..BB.F..SS.X.BBB.X.SS..F.BB..',
      '...B..BB.F.........F.BB..B...',
      '.BBB.F..S...W.H.W...S..F.BBB.',
      '.....B..SSB..CSC..BSS..B.....',
      '.....BF..BBB.....BBB..FB.....',
      '.....B.................B.....'
    ]
  },
  {
    name: 'DESERT OIL REFINERY',
    theme: 'desert',
    shapeName: 'LIVING BIOME · FUEL VALVES',
    grid: [
      '.....B.................B.....',
      '.....BX..SSC.....CSS..XB.....',
      '.....B..XSB..BBB..BSX..B.....',
      '.BBB....B..X..S..X..B....BBB.',
      '...B.SS..B...BBB...B..SS.B...',
      '..BB...S..X.B.X.B.X..S...BB..',
      '.....X.B..SS.....SS..B.X.....',
      '..CB..BX..B..CXC..B..XB..BC..',
      '....F..SS....X+X....SS..F....',
      '..CB..BX..B..CXC..B..XB..BC..',
      '.....X.B..SS.....SS..B.X.....',
      '..BB...S..X.B.X.B.X..S...BB..',
      '...B.SS..B...BBB...B..SS.B...',
      '.BBB....B..X..S..X..B....BBB.',
      '.....B..XSB..BBB..BSX..B.....',
      '.....BX..SSC.....CSS..XB.....',
      '.....B.................B.....'
    ]
  }
];

// ===== Co-op Random Mission Mutators ("Budget Directives") =====
export const COOP_MUTATORS = [
  { id: 'barrels',    icon: '🛢️', name: 'BARREL SURPLUS',  desc: '2× Explosive Fuel Barrels scattered across the arena!' },
  { id: 'turbo_tax',  icon: '⚡', name: 'TURBO TAX CUT',   desc: 'Ability & Blink cooldowns recharge 30% faster!' },
  { id: 'heavy_loot', icon: '💎', name: 'HEAVY APPROPRIATION', desc: 'Enemies & Bosses drop +50% extra Scrap & Cores!' },
  { id: 'overclock',  icon: '🔋', name: 'OVERCLOCKED RAIL', desc: 'Secondary ammo regenerates 45% faster for the whole squad!' }
];
