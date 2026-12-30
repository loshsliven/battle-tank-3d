// Campaign Lore, Mission Briefings, Progression & Survival Records (Steam-ready structure!)

const PROGRESS_KEY = 'db3d_progress_v1';

export const CAMPAIGN_MISSIONS = [
  {
    idx: 0,
    code: 'OP-01',
    title: 'THE GOLDEN TOASTER INCIDENT',
    sector: 'Sunny Scrapyard Perimeter',
    briefing: 'Rogue AI "Commandant Brick" mistook the city’s last golden Eagle statue for an experimental super-weapon. Roll out in your garage-built tank, hold the courtyard, and teach General Iron Crusher why brick walls lose to cannon fire.',
    objective: 'Clear the Scrapyard vanguard & defeat IRON CRUSHER.',
    threat: 'Scouts, Shieldbearers & Explosive Barrels'
  },
  {
    idx: 1,
    code: 'OP-02',
    title: 'SANDCASTLE PROTOCOL',
    sector: 'Outpost Meridian — Desert Canyon',
    briefing: 'Commandant Brick moved its mobile sand-foundry south to cut off our supply line. General Sand Viper insists his dunes are indestructible—prove him wrong before his artillery barrages flatten the Eagle.',
    objective: 'Breach the canyon line & neutralize SAND VIPER.',
    threat: 'Fast Interceptors & Artillery Barrages'
  },
  {
    idx: 2,
    code: 'OP-03',
    title: 'ZERO-DEGREE EMBARGO',
    sector: 'Northern Listening Post — Arctic',
    briefing: 'Our radio operators are shivering because Frost Titan hijacked the municipal thermostat. Drift carefully across the ice lanes, freeze rivers with Cryo shots, and shatter the glacial dreadnought.',
    objective: 'Secure the ice sector & dismantle FROST TITAN.',
    threat: 'Drifting Ice, Snipers & Cryo Nova'
  },
  {
    idx: 3,
    code: 'OP-04',
    title: 'NOT THOSE BUSHES',
    sector: 'Verdant Basin — Emerald Jungle',
    briefing: 'Satellite imagery shows suspiciously angry pine trees. Jungle Hydra is ambushing convoys from dense canopy cover—flush them out with the Flamethrower and clear the river bridges.',
    objective: 'Break the jungle ambush & defeat JUNGLE HYDRA.',
    threat: 'Ambush Canopy, Engineers & Escort Summons'
  },
  {
    idx: 4,
    code: 'OP-05',
    title: 'FLOOR IS OCCASIONALLY LAVA',
    sector: 'Foundry District — Volcano',
    briefing: 'Welcome to the enemy’s totally OSHA-compliant magma smelter. Dodge erupting lava vents, blow up carelessly placed fuel barrels, and extinguish Magma Overlord before he melts the perimeter.',
    objective: 'Survive the foundry & topple MAGMA OVERLORD.',
    threat: 'Volcanic Vents, Mortars & Inferno Rings'
  },
  {
    idx: 5,
    code: 'OP-06',
    title: 'WARRANTY VOIDED',
    sector: 'Power Grid 06 — Iron Citadel',
    briefing: 'Commandant Brick’s chief electrician built a giant rolling Tesla coil. Stay out of standing water while his storm charges, hit him with Chain Lightning back, and cut power to the grid.',
    objective: 'Overload the substation & stop TESLA ARCHON.',
    threat: 'Shieldbearers, Lightning Storms & Blackouts'
  },
  {
    idx: 6,
    code: 'OP-07',
    title: 'TOO MANY MINES',
    sector: 'Golden Dunes Reserve',
    briefing: 'Someone fat-fingered an invoice for 600 proximity mines. Now Scorpion King is dumping them across every dune between here and the Eagle. Watch your treads and use Mortar strikes from afar.',
    objective: 'Navigate the minefield & crack SCORPION KING.',
    threat: 'Proximity Mines, Mortars & Fast Flankers'
  },
  {
    idx: 7,
    code: 'OP-08',
    title: 'BLUE LASER BUDGET',
    sector: 'Glacier Vault — Frozen Tundra',
    briefing: 'All remaining enemy R&D funding went into one unnecessarily dramatic sweeping rail laser. Watch the glowing telegraph beam, take cover behind steel pillars, and shatter Glacier Warden.',
    objective: 'Hold the bridges & destroy GLACIER WARDEN.',
    threat: 'Sweeping Rail Lasers, Ice Bridges & Heavies'
  },
  {
    idx: 8,
    code: 'OP-09',
    title: 'OSHA VIOLATION',
    sector: 'Ashen Caldera Approach',
    briefing: 'Only one fortified valley stands between us and the Omega Core. Pyrocolossus has wired the whole caldera with fuel drums and meteor launchers—trigger the chain reactions in your favor!',
    objective: 'Push through the caldera & defeat PYROCOLOSSUS.',
    threat: 'Meteor Inferno, Heavies & Destructible Bridges'
  },
  {
    idx: 9,
    code: 'OP-10',
    title: 'THE PARKING DISPUTE',
    sector: 'OMEGA CORE — Final Citadel',
    briefing: 'Logs recovered from the mainframe reveal Commandant Brick started this entire war over an unpaid parking ticket on a yellow tank. End the madness, destroy OMEGA CITADEL, and claim eternal garage rights!',
    objective: 'Defeat OMEGA CITADEL & protect the Defense Budget!',
    threat: 'Every Enemy Archetype & Omega Overdrive'
  }
];

export class ProgressManager {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return this._defaults();
      const p = JSON.parse(raw);
      return {
        unlockedStage: Math.max(1, Math.min(10, Number(p.unlockedStage) || 1)),
        completedStages: Array.isArray(p.completedStages) ? p.completedStages : [],
        survivalBestWave: Number(p.survivalBestWave) || 0,
        survivalBestTime: Number(p.survivalBestTime) || 0,
        survivalBestKills: Number(p.survivalBestKills) || 0
      };
    } catch {
      return this._defaults();
    }
  }

  _defaults() {
    return {
      unlockedStage: 1,
      completedStages: [],
      survivalBestWave: 0,
      survivalBestTime: 0,
      survivalBestKills: 0
    };
  }

  save() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.data));
    } catch {
      // ignore storage errors
    }
  }

  markStageCleared(stageIdx) {
    const num = stageIdx + 1;
    if (!this.data.completedStages.includes(num)) {
      this.data.completedStages.push(num);
    }
    this.data.unlockedStage = Math.min(10, Math.max(this.data.unlockedStage, num + 1));
    this.save();
  }

  recordSurvival(wave, elapsedSec, kills) {
    if (wave > this.data.survivalBestWave) this.data.survivalBestWave = wave;
    if (elapsedSec > this.data.survivalBestTime) this.data.survivalBestTime = Math.floor(elapsedSec);
    if (kills > this.data.survivalBestKills) this.data.survivalBestKills = kills;
    this.save();
  }
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
