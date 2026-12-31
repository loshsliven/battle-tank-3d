// Core simulation & 3D scene rendering for Defense Budget

import { mat4, clamp, lerp, lerpAngle, randRange } from './math.js?v=14';
import { GRID_W, GRID_H, STAGES, THEMES, ENEMY_SPECS, POWERUP_DEFS, POWERUP_IDS, WEAPONS, DEATHMATCH_MAPS, COOP_MUTATORS } from './levels.js?v=66';
import { PLAYER_COLORS, TANK_STYLES } from './net.js?v=67';
import { RADIO_BANTER, PROP_QUIPS, CHASSIS_KITS, TRACK_KITS, ARMOR_KITS, TURRET_KITS, BARREL_STYLES } from './garage.js?v=45';
import { pickQuip } from './characters.js?v=14';

const ELEV_H = 0; // Flat tactical arena (elevation removed for clean skill-based play!)
const GAME_SPEED = 0.75; // 25% slower tactical pace so players can make skill-based decisions!

const SUB_W = GRID_W * 2;
const SUB_H = GRID_H * 2;
const HALF_W = GRID_W * 0.5;
const HALF_H = GRID_H * 0.5;
const CENTER_X = Math.floor(GRID_W / 2); // 14
const CENTER_Z = Math.floor(GRID_H / 2); // 8

const SUB_EMPTY = 0;
const SUB_BRICK = 1;
const SUB_STEEL = 2;
const SUB_CONCRETE = 3; // 2-HP cracked concrete!

const HQ_RING_TILES = [
  [CENTER_X - 1, GRID_H - 2], [CENTER_X, GRID_H - 2], [CENTER_X + 1, GRID_H - 2],
  [CENTER_X - 1, GRID_H - 1], [CENTER_X + 1, GRID_H - 1]
];

export class BattleCityGame {
  constructor(renderer, audio, ui, garage = null, progress = null) {
    this.renderer = renderer;
    this.audio = audio;
    this.ui = ui;
    this.garage = garage;
    this.progress = progress;
    this.gameMode = 'campaign'; // 'campaign' | 'survival' | 'deathmatch'
    this.splitScreen = false;
    this.laserSightEnabled = false; // Optional subtle 3D barrel trace line (Settings toggle)
    this.survivalWave = 1;
    this.survivalTime = 0;
    this.dmTimer = 180;
    this.dmMapIndex = 0;
    this.dmVariant = 'ffa'; // 'ffa' | 'tdm' | 'koth'
    this.dmAiCap = 3;
    this.dmBotFill = true;
    this.kothZone = { x: 0, z: 0, r: 2.8, timer: 35, tick: 0 };
    this.dmChaosTimer = 42;
    this.dmRegenTimer = 24;
    this.dmChaosLabel = '';
    this.dmOvertime = false;
    this.onTileDelta = null;
    this.activeMutator = null;
    this.localPlayerSlot = 0;
    this.isRemoteClient = false;
    this.countdownTimer = 0;
    this.lobbyRoster = null;
    this.weaponDrops = []; // { x, z, weaponIdx, amt, life, bob, color, name }
    this.customStage = null;
    this.hangarActive = false;
    this.salvage = []; // magnetic { x, z, res: 'scrap'|'cells'|'cores', amt, life, bob }
    this.props = [];   // destructible yard crates { x, z, alive }
    this.blinkAiming = false;
    this.blinkTarget = [0, 0];
    this.blinkPlayer = null;
    this.blinkIgnoreClick = false;
    this.lastMouseGround = [0, 0];
    this.scenery = []; // outer biome diorama rocks & pines

    this.mode = 'title'; // 'title' | 'intro' | 'playing' | 'paused' | 'clear' | 'gameover'
    this.numPlayers = 1;
    this.stageIndex = 0;
    this.loopCount = 0;
    this.theme = THEMES.fortress;
    this.camMode = 1; // 0 = Classic Top-Down (NES), 1 = Tactical 3D, 2 = 3rd-Person Chase

    this.score = 0;
    this.highScore = Number(localStorage.getItem('db3d_high') || localStorage.getItem('bc3d_high') || 0);
    this.combo = 0;
    this.comboTimer = 0;
    this.stageKills = 0;
    this.stagePowerups = 0;

    this.time = 0;
    this.introTimer = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';

    // Grid data (29×17 full-screen widescreen arena)
    this.subGrid = new Uint8Array(SUB_W * SUB_H); // 0=empty, 1=brick, 2=steel, 3=concrete
    this.subHp = new Uint8Array(SUB_W * SUB_H);
    this.tileType = new Array(GRID_W * GRID_H).fill('.');
    this.portals = [];
    this.barrels = [];
    this.waterTiles = [];
    this.bridgeTiles = [];
    this.forestTiles = [];
    this.iceTiles = [];
    this.padTiles = [];
    this.frozenWater = []; // { x, z, c, r, timer }
    this.craters = [];     // { x, z, scale }
    this.mines = [];       // { x, z, team, owner, life, armTimer }
    this.arcs = [];        // { x1, z1, x2, z2, life, maxLife, color }
    this.lavaVents = [];   // { x, z, timer, active }
    this.eventTimer = 18;
    this.blackoutTimer = 0;
    this.convoySpawned = false;

    // Entities
    this.players = [];
    this.enemies = [];
    this.enemyQueue = [];
    this.spawnSparks = [];
    this.spawnTimer = 0;
    this.bullets = [];
    this.mortars = [];
    this.lasers = [];
    this.powerups = [];
    this.weaponDrops = [];
    this.drones = [];
    this.rings = [];
    this.debris = [];
    this.particles = [];
    this.floatPops = [];

    // Global buffs & Boss battle state
    this.freezeTimer = 0;
    this.fortressTimer = 0;
    this.hqAlive = true;
    this.hqPos = [0, 0, CENTER_Z];
    this.powerupDropTimer = 11;
    this.bossPhase = 'none'; // 'none' | 'intro' | 'fighting' | 'defeated'
    this.bossIntroTimer = 0;
    this.postBossLootTimer = 0;
    this.postBossLootAnnounced = false;
    this.stageBossSpec = null;

    // Camera state
    this.camPos = [0, 19, 16];
    this.camTarget = [0, 0, 0.8];
    this.camFov = 44;
    this.chaseYaw = Math.PI; // Smoothly damped yaw for jitter-free 3rd-person!

    // Reusable matrix
    this._m = mat4.create();
    this._m2 = mat4.create();
    this._proj = [0, 0, 0];

    // Load live stage for title screen background
    this.loadStage(0, true);
  }

  // ===== Stage Loading =====
  loadStage(index, isTitlePreview = false) {
    this.stageIndex = index % STAGES.length;
    if (index >= STAGES.length && !isTitlePreview) {
      this.loopCount = Math.floor(index / STAGES.length);
    }
    let spec;
    if (this.gameMode === 'deathmatch' && !isTitlePreview) {
      const dmSpec = DEATHMATCH_MAPS[this.dmMapIndex % DEATHMATCH_MAPS.length];
      spec = {
        name: dmSpec.name,
        theme: dmSpec.theme,
        shapeName: dmSpec.shapeName,
        grid: dmSpec.grid,
        enemies: [],
        boss: STAGES[(this.dmMapIndex * 2) % STAGES.length].boss
      };
    } else {
      spec = this.customStage || STAGES[this.stageIndex];
    }
    this.theme = THEMES[spec.theme] || THEMES.fortress;
    this.renderer.setTheme(this.theme);

    this.subGrid.fill(SUB_EMPTY);
    this.subHp.fill(0);
    this.tileType.fill('.');
    this.portals = [];
    this.barrels = [];
    this.waterTiles = [];
    this.bridgeTiles = [];
    this.forestTiles = [];
    this.iceTiles = [];
    this.padTiles = [];
    this.frozenWater = [];
    this.craters = [];
    this.mines = [];
    this.arcs = [];
    this.lavaVents = [];
    this.biomeHazards = [];
    this.fireZones = [];
    this.volcanoVentTimer = 14;
    this.eventTimer = 18;
    this.blackoutTimer = 0;
    this.convoySpawned = false;

    this.enemies = [];
    this.spawnSparks = [];
    this.bullets = [];
    this.mortars = [];
    this.lasers = [];
    this.powerups = [];
    this.weaponDrops = [];
    this.drones = [];
    this.rings = [];
    this.debris = [];
    this.particles = [];
    this.floatPops = [];

    this.freezeTimer = 0;
    this.fortressTimer = 0;
    this.hqAlive = true;
    this.stageKills = 0;
    this.stagePowerups = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.spawnTimer = 0.8;
    this.powerupDropTimer = 11;
    this.bossPhase = 'none';
    this.bossIntroTimer = 0;
    this.postBossLootTimer = 0;
    this.postBossLootAnnounced = false;
    this.stageBossSpec = spec.boss || null;
    this.salvage = [];
    this.weaponDrops = [];
    this.props = [];
    this.scenery = [];

    // Generate lush multi-ring Biome Diorama Surroundings (elliptical ring framing 29×17 widescreen arena!)
    const ringCount = 64;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2 + randRange(-0.05, 0.05);
      const ring = i % 3;
      const distX = ring === 0 ? randRange(17.5, 20.0) : ring === 1 ? randRange(21.5, 27.0) : randRange(29.5, 37.0);
      const distZ = ring === 0 ? randRange(11.4, 13.8) : ring === 1 ? randRange(15.2, 20.5) : randRange(23.5, 31.0);
      const sx = Math.cos(ang) * distX;
      const sz = Math.sin(ang) * distZ;
      let type = 'dioramaRock';
      if (this.theme === THEMES.fortress) {
        type = ring === 2 ? 'factoryOuter' : (i % 3 === 0 ? 'pineOuter' : i % 3 === 1 ? 'factoryOuter' : 'dioramaRock');
      } else if (this.theme === THEMES.desert) {
        type = ring === 2 ? 'dioramaRock' : (i % 2 === 0 ? 'biomeSpire' : 'dioramaRock');
      } else if (this.theme === THEMES.arctic) {
        type = ring === 2 ? 'biomeSpire' : (i % 2 === 0 ? 'biomeSpire' : 'pineOuter');
      } else if (this.theme === THEMES.jungle) {
        type = ring === 2 ? 'dioramaRock' : (i % 4 === 0 ? 'dioramaRock' : 'pineOuter');
      } else if (this.theme === THEMES.volcano) {
        type = i % 2 === 0 ? 'biomeSpire' : 'dioramaRock';
      } else {
        type = ring === 0 ? 'factoryOuter' : (i % 2 === 0 ? 'factoryOuter' : 'biomeSpire');
      }
      this.scenery.push({
        x: sx, z: sz,
        type,
        scale: ring === 2 ? randRange(1.55, 2.35) : ring === 1 ? randRange(1.05, 1.65) : randRange(0.75, 1.25),
        rot: randRange(0, Math.PI * 2),
        ring
      });
    }

    this.hasCutouts = false;
    this.hasElevation = false;
    this.floorTiles = [];
    this.rampTiles = [];
    this.elevGrid = null;
    this.brickLoot = new Map();
    // Parse 29×17 full-screen widescreen grid (flat arena, zero elevation, zero void cutouts!)
    for (let r = 0; r < GRID_H; r++) {
      const rowStr = spec.grid[r] || '.'.repeat(GRID_W);
      for (let c = 0; c < GRID_W; c++) {
        const ch = (rowStr[c] || '.') === '_' ? '.' : (rowStr[c] || '.');
        const wx = c - CENTER_X;
        const wz = r - CENTER_Z;
        this.tileType[r * GRID_W + c] = ch;
        this.floorTiles.push({ x: wx, z: wz, c, r, elev: '0' });

        if (ch === 'B' || ch === 'S' || ch === 'C') {
          const val = ch === 'B' ? SUB_BRICK : ch === 'S' ? SUB_STEEL : SUB_CONCRETE;
          const hpVal = ch === 'C' ? 2 : 1;
          for (let sr = 0; sr < 2; sr++) {
            for (let sc = 0; sc < 2; sc++) {
              const sIdx = (r * 2 + sr) * SUB_W + (c * 2 + sc);
              this.subGrid[sIdx] = val;
              this.subHp[sIdx] = hpVal;
            }
          }
          // Seed hidden supply packages inside ~16% of destructible brick walls (includes ? Mystery Crates!)
          if (ch === 'B' && Math.random() < 0.16) {
            const lr = Math.random();
            const lootKind = lr < 0.30 ? 'health' : lr < 0.60 ? 'armor' : lr < 0.76 ? 'mystery' : 'weapon';
            this.brickLoot.set(`${c},${r}`, lootKind);
          }
        } else if (ch === 'W') {
          this.waterTiles.push({ x: wx, z: wz, c, r });
        } else if (ch === 'H') {
          this.waterTiles.push({ x: wx, z: wz, c, r });
          this.bridgeTiles.push({ x: wx, z: wz, c, r, hp: 3, intact: true });
        } else if (ch === 'F') {
          this.forestTiles.push({ x: wx, z: wz, c, r, phase: randRange(0, Math.PI * 2), fade: 1, burnTimer: 0, burnt: false });
        } else if (ch === 'I') {
          this.iceTiles.push({ x: wx, z: wz, c, r, melted: false });
        } else if (ch === 'X') {
          this.barrels.push({ x: wx, z: wz, alive: true, hp: 1, flash: 0 });
        } else if (ch === '+') {
          this.padTiles.push({ x: wx, z: wz, c, r, type: '+' });
        } else if (ch === 'D') {
          this.props.push({ x: wx, z: wz, alive: true });
        } else if (ch === 'E') {
          this.hqPos = [wx, 0, wz];
        }
      }
    }

    // Living Biome Arena Signature Permanent Hazards!
    if (this.theme === THEMES.desert) {
      // Desert Oil Refinery: 2 Shootable Fuel Valves that ignite a 6s wall of fire down their pipeline lane!
      this.biomeHazards.push(
        { kind: 'valve', x: -5, z: 0, cd: 0, dir: -1 },
        { kind: 'valve', x: 5, z: 0, cd: 0, dir: 1 }
      );
    } else if (this.theme === THEMES.citadel) {
      // Citadel Tesla Grid: 2 Power Pylons that arc lightning between steel pillars every 15s (or immediately when shot!)
      this.biomeHazards.push(
        { kind: 'pylon', x: -5, z: -4, tx: 5, tz: -4, cd: 12 },
        { kind: 'pylon', x: 5, z: 4, tx: -5, tz: 4, cd: 15 }
      );
    }

    // Add 4 bonus destructible yard supply crates on wide flanks if none placed manually
    if (this.props.length === 0) {
      const candidates = [[-11, 4], [11, 4], [-7, 4], [7, 4], [0, -3], [-10, -2], [10, -2]];
      for (const [px, pz] of candidates) {
        if (this.props.length >= 4) break;
        const c = px + CENTER_X, r = pz + CENTER_Z;
        if (this.getTile(c, r) === '.') this.props.push({ x: px, z: pz, alive: true });
      }
    }

    // Build enemy queue (every 3rd/4th tank is red bonus carrier!)
    const baseList = spec.enemies.slice();
    if (this.loopCount > 0) {
      baseList.push('heavy', 'sniper');
    }
    this.enemyQueue = baseList.map((type, idx) => ({
      type,
      bonus: idx === 2 || idx === 5 || idx === 8 || idx === 11
    }));

    // Create / reset players
    if (isTitlePreview) {
      this.players = [this._createPlayer(0, -2, CENTER_Z)];
      this.players[0].yaw = Math.PI;
      this.players[0].targetYaw = Math.PI;
      this.players[0].shieldTimer = 0;
      this._spawnEnemyDirect('scout', -6, -4, false);
      this._spawnEnemyDirect('sniper', 6, -4, true);
      this._spawnEnemyDirect('fast', 0, -5, false);
      this._spawnPowerup('star', 0, 1);
      this._spawnPowerup('shield', -5, 3);
      this._spawnPowerup('laser', 5, 3);
    } else if (this.gameMode === 'deathmatch') {
      const DM_CORNERS = [[-12, -6], [12, -6], [-12, 6], [12, 6]];
      this.hqAlive = false; // Pure PvP + Rogue AI mayhem — no HQ base!
      this.players = [];
      const roster = Array.isArray(this.lobbyRoster) && this.lobbyRoster.length ? this.lobbyRoster : null;
      const humanCount = roster ? roster.length : clamp(this.numPlayers || 1, 1, 4);
      const isTdm = this.dmVariant === 'tdm';
      // In 2v2 Team DM, spawn ONLY real players (unless solo testing where 1v1/2v2 bots fill); Team Red on LEFT, Team Blue on RIGHT!
      const totalSlots = isTdm
        ? (humanCount >= 2 ? humanCount : 4)
        : ((this.dmBotFill || humanCount <= 1) ? 4 : humanCount);
      const TDM_LEFT = [[-12, -4], [-12, 4]];
      const TDM_RIGHT = [[12, -4], [12, 4]];
      const usedCols = new Set((roster || []).map(r => r.color));
      for (let i = 0; i < totalSlots; i++) {
        const teamId = isTdm ? (i % 2) : i;
        const [sx, sz] = isTdm
          ? (teamId === 0 ? TDM_LEFT[Math.floor(i / 2) % 2] : TDM_RIGHT[Math.floor(i / 2) % 2])
          : DM_CORNERS[i % 4];
        const isBot = i >= humanCount;
        const prof = roster && roster[i] ? roster[i] : null;
        let colId = prof?.color;
        if (isTdm) {
          colId = (teamId === 0) ? 'crimson' : 'cobalt';
        } else if (!colId) {
          const free = PLAYER_COLORS.find(c => !usedCols.has(c.id)) || PLAYER_COLORS[i % PLAYER_COLORS.length];
          colId = free.id;
          usedCols.add(colId);
        }
        const p = this._createPlayer(i, sx, sz, isBot, {
          name: prof?.name || (isBot ? `BOT-${i + 1}` : `P${i + 1}`),
          colorId: colId,
          tankStyle: prof?.tank || TANK_STYLES[i % TANK_STYLES.length].id
        });
        p.teamId = teamId;
        p.netSlot = prof && typeof prof.slot === 'number' ? prof.slot : i;
        p.yaw = isTdm ? (teamId === 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : Math.atan2(-sx, -sz);
        p.targetYaw = p.yaw;
        p.turretYaw = p.yaw;
        p.shieldTimer = 2.5;
        p.lives = 99;
        this.players.push(p);
      }
      this.chaseYaw = Math.PI;
    } else {
      const COOP_SPAWNS = [[-2, CENTER_Z], [2, CENTER_Z], [-5, CENTER_Z], [5, CENTER_Z]];
      const prev = this.players;
      this.players = [];
      const roster = Array.isArray(this.lobbyRoster) && this.lobbyRoster.length ? this.lobbyRoster : null;
      const count = roster ? roster.length : clamp(this.numPlayers || 1, 1, 4);
      for (let i = 0; i < count; i++) {
        const [sx, sz] = COOP_SPAWNS[i] || [0, CENTER_Z];
        const prof = roster && roster[i] ? roster[i] : null;
        const p = this._createPlayer(i, sx, sz, false, prof ? { name: prof.name, colorId: prof.color, tankStyle: prof.tank } : null);
        p.netSlot = prof && typeof prof.slot === 'number' ? prof.slot : i;
        if (prev[i] && prev[i].keepAcrossStages) {
          p.lives = Math.max(2, prev[i].lives);
          p.tier = prev[i].tier;
          p.maxHp = Math.max(prev[i].maxHp || 100, (2 + (p.tier >= 4 ? 3 : p.tier >= 3 ? 2 : 1)) * 25);
          p.hp = p.maxHp;
          p.empCharge = Math.max(0.5, prev[i].empCharge);
        }
        this.players.push(p);
      }
      if (this.activeMutator && this.activeMutator.id === 'barrels') {
        const extra = [[-9, -3], [9, -3], [-9, 3], [9, 3], [-4, -1], [4, -1], [0, -5]];
        for (const [bx, bz] of extra) {
          if (!this.isSolidForTank(bx, bz, 0.36, false, null)) {
            this.barrels.push({ x: bx, z: bz, alive: true, hp: 1, flash: 0 });
          }
        }
      }
      this.chaseYaw = Math.PI;
    }

    this.ui.syncHud(this);
  }

  _getStageBriefMeta() {
    const spec = this.customStage || STAGES[this.stageIndex];
    const counts = {};
    for (const t of (spec?.enemies || [])) counts[t] = (counts[t] || 0) + 1;
    return {
      code: this.customStage ? 'CUSTOM' : `OP-${String(this.stageIndex + 1).padStart(2, '0')}`,
      shapeName: spec?.shapeName || 'ARENA',
      bossName: spec?.boss?.name || null,
      bossPower: spec?.boss?.powerLabel || null,
      enemyCounts: counts,
      totalEnemies: (spec?.enemies || []).length
    };
  }

  playCustomStage(stageObj) {
    this.audio.unlock();
    this.customStage = stageObj;
    this.numPlayers = 1;
    this.score = 0;
    this.loopCount = 0;
    this.players = [];
    this.loadStage(0, false);
    this.mode = 'intro';
    this.introTimer = 2.1;
    this.ui.showCurtain('CUSTOM MAP', this.theme.name, { speaker: 'WORKSHOP', line: 'Testing your custom 17×17 fortress.' }, this._getStageBriefMeta());
    this.ui.setScreen('hud');
    this.audio.playIntroFanfare();
  }

  _getBanter() {
    if (this.customStage) return { speaker: 'WORKSHOP', line: 'Custom map deployed. Blow up your own walls!' };
    return RADIO_BANTER[this.stageIndex % RADIO_BANTER.length];
  }

  _createPlayer(id, x, z, isBot = false, profile = null) {
    const g = (id === 0 && !isBot && !profile && this.garage) ? this.garage.data : null;
    const u = g ? g.upgrades : { armor: 1, cannon: 1, engine: 1, arsenal: 1, hq: 0 };
    const gs = (id === 0 && !isBot && !profile && this.garage) ? this.garage.getComputedStats() : { hpBonus: 0, speedMult: 1, turnMult: 1, turretSpeed: 4.8, fireRateMult: 1, dmgMult: 1, dashRefillMult: 1, iceGrip: 0, ammoMult: 1, scrapMult: 1, stealthBonus: 0 };
    const colDef = (profile && PLAYER_COLORS.find(c => c.id === profile.colorId)) || PLAYER_COLORS[id % PLAYER_COLORS.length];
    const paint = (id === 0 && !isBot && !profile && this.garage) ? this.garage.getPaintSpec() : { rgb: colDef.rgb, trim: colDef.trim };
    const styleDef = (profile && TANK_STYLES.find(t => t.id === profile.tankStyle)) || TANK_STYLES[0];
    const startTier = this.gameMode === 'deathmatch' ? 2 : clamp(u.cannon || 1, 1, 4);
    const startMaxHp = this.gameMode === 'deathmatch' ? 120 : Math.max(75, (2 + Math.max(1, u.armor || 1) + (startTier >= 4 ? 1 : 0) + (gs.hpBonus || 0)) * 25);
    const ammoMult = (1 + ((u.arsenal || 1) - 1) * 0.25) * (gs.ammoMult || 1);
    const turboTax = (this.activeMutator && this.activeMutator.id === 'turbo_tax') ? 0.7 : 1.0;
    return {
      id,
      isBot: !!isBot,
      name: (profile && profile.name) || (isBot ? `BOT-${id + 1}` : (id === 0 ? (localStorage.getItem('db3d_player_name') || 'P1') : `P${id + 1}`)),
      colorHex: colDef.hex,
      tankStyle: styleDef.hull,
      x, z,
      vx: 0, vz: 0,
      yaw: Math.PI,
      targetYaw: Math.PI,
      turretYaw: Math.PI,
      spawnX: x,
      spawnZ: z,
      alive: true,
      respawnTimer: 0,
      downedTimer: 0,
      reviveProg: 0,
      lives: 3,
      pvpKills: 0,
      aiKills: 0,
      bossKills: 0,
      deaths: 0,
      revives: 0,
      flankCrits: 0,
      bricksBroken: 0,
      leaderBoostTimer: 0,
      teamId: id,
      streak: 0,
      dmScore: 0,
      botDirTimer: 0.8,
      botFireCd: 1.0,
      tier: startTier,
      hp: startMaxHp,
      maxHp: startMaxHp,
      armor: 0,
      maxArmor: 80,
      speedBonus: (1 + ((u.engine || 1) - 1) * 0.08) * (gs.speedMult || 1),
      turnMult: gs.turnMult || 1,
      turretSpeed: gs.turretSpeed || 4.8,
      aimLag: 0,
      mouseAimActive: false,
      fireRateMult: gs.fireRateMult || 1,
      dmgMult: gs.dmgMult || 1,
      iceGrip: gs.iceGrip || 0,
      scrapMult: (gs.scrapMult || 1) * (this.activeMutator && this.activeMutator.id === 'heavy_loot' ? 1.5 : 1.0),
      stealthBonus: gs.stealthBonus || 0,
      dashCdMax: Math.max(1.2, 2.6 - ((u.engine || 1) - 1) * 0.35) * turboTax,
      ammoRegenMult: ammoMult * (this.activeMutator && this.activeMutator.id === 'overclock' ? 1.45 : 1.0),
      topper: g ? g.topper : 'none',
      repairAccum: 0,
      weaponIdx: 0,
      // Special weapons are PICKUP-ONLY (start at 0 ammo; collect weapon parcels dropped by slain enemies!)
      ammo: WEAPONS.map(() => 0),
      ammoRegen: WEAPONS.map(() => 0),
      altCd: 0,
      fireCd: 0,
      aimX: x,
      aimZ: z - 2,
      recoil: 0,
      treadOffset: 0,
      pitch: 0,
      roll: 0,
      dashTimer: 0,
      dashCd: 0,
      dashCharges: 2,
      dashMaxCharges: 2,
      dashRecharge: 0,
      dashRechargeDur: (7.5 / (gs.dashRefillMult || 1)) * turboTax,
      powerCd: 0,
      powerCdDur: 16 * turboTax,
      cloakTimer: 0,
      aegisTimer: 0,
      blinkCd: 0,
      blinkCdDur: 5.0,
      heatStacks: 0,
      frostStacks: 0,
      empCharge: 1.0,
      shieldTimer: 4.0,
      iframeTimer: 0,
      tripleTimer: 0,
      laserTimer: 0,
      missileTimer: 0,
      turboTimer: 0,
      hoverTimer: 0,
      portalCd: 0,
      stunTimer: 0,
      parryTimer: 0,
      parryCd: 0,
      parryFlash: 0,
      laserCharge: 0,
      laserChargeStage: 0,
      laserMaxPopped: false,
      ambushTimer: 0,
      slowTimer: 0,
      jamTimer: 0,
      color: paint.rgb,
      trim: paint.trim,
      keepAcrossStages: false,
      turnVel: 0,
      chaseYaw: Math.PI,
      radius: 0.34
    };
  }

  setCameraMode(mode) {
    this.camMode = ((mode % 3) + 3) % 3;
    const names = ['CLASSIC TOP', 'TACTICAL 3D', '3RD-PERSON'];
    this.ui.setCameraLabel(names[this.camMode]);
  }

  _isWeaponAllowed(slotIdx) {
    // All 8 special weapon slots (1–8) unlocked!
    return slotIdx >= 0 && slotIdx < WEAPONS.length;
  }

  selectWeapon(playerIdx, slotIdx) {
    const p = this.players[playerIdx];
    if (!p) return;
    const next = clamp(slotIdx, 0, WEAPONS.length - 1);
    if (!this._isWeaponAllowed(next)) return;
    if (next !== p.weaponIdx) {
      p.weaponIdx = next;
      this.audio.playWeaponSwitch();
    }
    this.ui.syncHud(this);
  }

  cycleWeapon(playerIdx, dir = 1) {
    const p = this.players[playerIdx];
    if (!p) return;
    // Armed-only smart cycling: skip empty 0/X slots so mouse wheel & Q flip ONLY through available weapons!
    for (let step = 1; step <= WEAPONS.length; step++) {
      const cand = (p.weaponIdx + dir * step + WEAPONS.length * 2) % WEAPONS.length;
      if ((p.ammo[cand] || 0) > 0) {
        p.weaponIdx = cand;
        this.audio.playWeaponSwitch();
        this.ui.syncHud(this);
        return;
      }
    }
    // Fallback if all 8 slots are empty
    const cand = (p.weaponIdx + dir + WEAPONS.length * 2) % WEAPONS.length;
    p.weaponIdx = cand;
    this.audio.playWeaponSwitch();
    this.ui.syncHud(this);
  }

  _executeBlink(p, tx, tz) {
    const bx = clamp(tx, -HALF_W + 0.65, HALF_W - 0.65);
    const bz = clamp(tz, -HALF_H + 0.65, HALF_H - 0.65);
    if ((p.blinkCd || 0) > 0) {
      this.blinkAiming = false;
      this.blinkPlayer = null;
      return;
    }
    // Departure EMP puff
    this._spawnRing(p.x, 0.25, p.z, 2.2, [0.22, 0.91, 1.0], 0.35);
    p.x = bx;
    p.z = bz;
    // Never allow landing on water unless hover boots are active!
    this._depenetrateTank(p, 0.32, p.hoverTimer > 0);
    // Hard-reset ALL momentum, dash impulse & turn velocity so tank stops dead on arrival!
    p.vx = 0;
    p.vz = 0;
    p.dashTimer = 0;
    p.turnVel = 0;
    p.slowTimer = 0;
    p.blinkCd = 5.0;
    p.chaseYaw = p.yaw;
    p.iframeTimer = Math.max(p.iframeTimer, 0.45);
    p.ambushTimer = 1.1; // +50% crit damage & shield pierce right after Blink!
    // Clear enemy bullets right around arrival
    for (const b of this.bullets) {
      if (b.alive && b.team === 'enemy' && Math.hypot(b.x - p.x, b.z - p.z) < 2.2) {
        b.alive = false;
        this._addSpark(b.x, 0.45, b.z, [0.22, 0.91, 1.0], 0.2);
      }
    }
    this._spawnRing(p.x, 0.25, p.z, 2.6, [0.22, 0.91, 1.0], 0.45);
    this._addLocalPop(p, p.x, 1.15, p.z, 'BLINK! AMBUSH +50%', '#38e8ff', 15);
    this.audio.playTeleport(p.x, p.z);
    this.flashColor = '#38e8ff';
    this.flashAlpha = 0.22;
    this.blinkAiming = false;
    this.blinkPlayer = null;
  }

  screenToGround(clientX, clientY) {
    const rect = this.renderer.canvas.getBoundingClientRect();
    const cw = Math.max(1, rect.width);
    const ch = Math.max(1, rect.height);
    const ndcX = ((clientX - rect.left) / cw) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / ch) * 2;
    const aspect = cw / ch;
    const tanH = Math.tan((this.camFov * Math.PI) / 360);

    const cp = this.camPos, ct = this.camTarget;
    let fx = ct[0] - cp[0], fy = ct[1] - cp[1], fz = ct[2] - cp[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    const right = this.renderer.camRight;
    const up = this.renderer.camUp;
    const dx = fx + right[0] * ndcX * aspect * tanH + up[0] * ndcY * tanH;
    const dy = fy + right[1] * ndcX * aspect * tanH + up[1] * ndcY * tanH;
    const dz = fz + right[2] * ndcX * aspect * tanH + up[2] * ndcY * tanH;
    if (Math.abs(dy) < 0.001) return null;
    const t = -cp[1] / dy;
    if (t <= 0) return null;
    return [cp[0] + dx * t, cp[2] + dz * t];
  }

  startGame(numPlayers = 1, startStage = 0, mode = 'campaign', opts = {}) {
    this.customStage = null;
    const isPvpMode = mode === 'deathmatch' || mode === 'tdm' || mode === 'koth';
    this.gameMode = isPvpMode ? 'deathmatch' : mode;
    this.dmVariant = mode === 'tdm' ? 'tdm' : mode === 'koth' ? 'koth' : 'ffa';
    const settings = opts.settings || {};
    // In 2v2 Team DM, ZERO Rogue AI tanks — pure team vs team!
    this.dmAiCap = this.dmVariant === 'tdm' ? 0 : (typeof settings.aiCap === 'number' ? clamp(settings.aiCap, 0, 6) : 3);
    this.dmBotFill = this.dmVariant === 'tdm' ? false : (settings.botFill !== undefined ? !!settings.botFill : true);
    this.kothZone = { x: 0, z: 0, r: 2.8, timer: 35, tick: 0 };
    this.lobbyRoster = Array.isArray(opts.roster) ? opts.roster : null;
    this.localPlayerSlot = typeof opts.localSlot === 'number' ? opts.localSlot : 0;
    this.isRemoteClient = !!opts.isClient;
    this.countdownTimer = (isPvpMode || (this.lobbyRoster && this.lobbyRoster.length >= 2)) ? 2.4 : 0;
    this.survivalWave = 1;
    this.survivalTime = 0;
    this.dmTimer = typeof settings.dmTime === 'number' ? clamp(settings.dmTime, 60, 600) : 180;
    this.dmChaosTimer = 42;
    this.dmRegenTimer = 24;
    this.dmChaosLabel = '';
    this.dmOvertime = false;
    this.activeMutator = (this.gameMode === 'campaign' && numPlayers >= 2)
      ? COOP_MUTATORS[Math.floor(Math.random() * COOP_MUTATORS.length)]
      : null;
    if (this.gameMode === 'deathmatch') {
      this.dmMapIndex = typeof opts.dmMapIdx === 'number' ? opts.dmMapIdx : ((this.dmMapIndex + 1) % DEATHMATCH_MAPS.length);
    }
    this.audio.unlock();
    this.numPlayers = numPlayers;
    this.score = 0;
    this.loopCount = 0;
    this.players = [];
    this.loadStage(startStage, false);
    if (mode === 'survival') {
      this._buildSurvivalWave(1);
    }
    if (mode !== 'deathmatch' && this.garage && this.garage.data.upgrades.hq > 0) {
      this.fortressTimer = 10 + this.garage.data.upgrades.hq * 10;
      this._setHqFortress(true);
    }
    this.mode = 'intro';
    this.introTimer = 2.2;
    if (this.camMode === 0) {
      this.camPos = [0, 24.6, 1.5];
      this.camTarget = [0, 0, 0.35];
      this.camFov = 44;
    } else if (this.camMode === 1) {
      this.camPos = [0, 18.2, 11.8];
      this.camTarget = [0, 0, 0.35];
      this.camFov = 44;
    } else {
      this.chaseYaw = Math.PI;
    }
    if (mode === 'deathmatch') {
      const dm = DEATHMATCH_MAPS[this.dmMapIndex % DEATHMATCH_MAPS.length];
      this.ui.showCurtain(
        'CHAOS DEATHMATCH',
        dm.name,
        { speaker: 'ANNOUNCER', line: '4 Corners. Zero Bunkers. Rogue AI hates EVERYONE. Final 30s = DOUBLE POINTS!' },
        { code: '3:00 PVP', shapeName: dm.shapeName, bossName: 'ROGUE BOSS EVENTS', bossPower: 'BOUNTY ×2', enemyCounts: { scout: 4, fast: 4 }, totalEnemies: 99 }
      );
    } else if (mode === 'survival') {
      this.ui.showCurtain(
        'WAVE 01',
        this.theme.name,
        { speaker: 'HQ RADIO', line: 'Endless waves incoming. Hold the Eagle!' },
        { code: 'SURVIVAL', shapeName: 'FORTIFIED ARENA', bossName: 'EVERY 3 WAVES', bossPower: 'ESCALATING', enemyCounts: { scout: 6, fast: 2 }, totalEnemies: 8 }
      );
    } else {
      const banter = this.activeMutator
        ? { speaker: `DIRECTIVE: ${this.activeMutator.name}`, line: `${this.activeMutator.icon} ${this.activeMutator.desc}` }
        : this._getBanter();
      this.ui.showCurtain(
        `OP-${String(this.stageIndex + 1).padStart(2, '0')}${this.loopCount > 0 ? '+' : ''}`,
        this.theme.name,
        banter,
        this._getStageBriefMeta()
      );
    }
    this.ui.setScreen('hud');
    this.audio.playIntroFanfare(this.stageIndex);
    this.audio.setMusicState(true, 1, this.stageIndex);
    this._quipCooldown = {};
  }

  _sayQuip(eventKey, force = false, customBoss = null) {
    if (!this.ui || !this.ui.showRadio) return;
    if (!this._quipCooldown) this._quipCooldown = {};
    const now = this.time;
    if (!force && this._quipCooldown[eventKey] && now - this._quipCooldown[eventKey] < 12) return;
    this._quipCooldown[eventKey] = now;
    const q = pickQuip(eventKey, this.numPlayers === 2);
    if (!q) return;
    const hex = customBoss && customBoss.color
      ? '#' + customBoss.color.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')
      : '#e04f3e';
    const speaker = q.who === 'boss' && customBoss ? customBoss.name : null;
    this.ui.showRadio(q.who, q.mood, q.text, speaker, hex);
    this.audio.playRadioChirp();
  }

  _rebuildSurvivalArena(wave) {
    const blockedByUnit = (wx, wz, minD = 1.15) =>
      this.players.some(p => p.alive && Math.hypot(p.x - wx, p.z - wz) < minD) ||
      this.enemies.some(e => e.alive && Math.hypot(e.x - wx, e.z - wz) < minD);

    // 1. Rebuild missing HQ protective bricks (never over steel!)
    const hqC = Math.round(this.hqPos[0] + CENTER_X);
    const hqR = Math.round(this.hqPos[2] + CENTER_Z);
    for (let dr = -1; dr <= 0; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const c = hqC + dc, r = hqR + dr;
        const wx = c - CENTER_X, wz = r - CENTER_Z;
        if (blockedByUnit(wx, wz, 0.9)) continue;
        for (let sr = 0; sr < 2; sr++) for (let sc = 0; sc < 2; sc++) {
          if (this.getSub(c * 2 + sc, r * 2 + sr) === SUB_EMPTY) {
            this.setSub(c * 2 + sc, r * 2 + sr, SUB_BRICK);
          }
        }
      }
    }

    // 2. Restore fresh destructible brick cover clusters across open battlefield lanes
    const coverSpots = [
      [-5, -2], [5, -2], [-3, 1], [3, 1], [0, -4], [-6, 3], [6, 3],
      [-4, -4], [4, -4], [-2, 3], [2, 3], [0, 2]
    ];
    let restored = 0;
    for (let i = 0; i < coverSpots.length && restored < 4; i++) {
      const [cx, cz] = coverSpots[(i + wave * 3) % coverSpots.length];
      const c = cx + CENTER_X, r = cz + CENTER_Z;
      if (this.getTile(c, r) !== '.' && this.getTile(c, r) !== 'B') continue;
      if (blockedByUnit(cx, cz, 1.35)) continue;
      if (this.getSub(c * 2, r * 2) === SUB_EMPTY) {
        this.setTileSubs(c, r, wave % 3 === 0 ? SUB_CONCRETE : SUB_BRICK);
        this._spawnRing(cx, 0.15, cz, 1.25, [1.0, 0.78, 0.3], 0.4);
        restored++;
      }
    }

    // 3. Regrow burnt bushes so stealth stays viable!
    let regrown = 0;
    for (const f of this.forestTiles) {
      if ((f.burnt || f.burnTimer > 0) && regrown < 3) {
        f.burnt = false; f.burnTimer = 0; f.fade = 1; regrown++;
      }
    }

    // 4. Replenish explosive red barrels (target at least 4 live)
    const liveBarrels = this.barrels.filter(b => b.alive).length;
    const barrelSpots = [[-6, 0], [6, 0], [-3, -3], [3, -3], [-4, 4], [4, 4], [0, -1]];
    let needBarrels = Math.max(0, 4 - liveBarrels);
    for (const [bx, bz] of barrelSpots) {
      if (needBarrels <= 0) break;
      if (blockedByUnit(bx, bz, 1.4)) continue;
      if (this.barrels.some(b => b.alive && Math.hypot(b.x - bx, b.z - bz) < 1.8)) continue;
      this.barrels.push({ x: bx, z: bz, alive: true, hp: 1, flash: 0 });
      needBarrels--;
    }

    // 5. Drop 2 fresh destructible supply crates
    const liveProps = this.props.filter(pr => pr.alive).length;
    const propSpots = [[-7, 2], [7, 2], [-5, -5], [5, -5], [0, 3]];
    let needProps = Math.max(0, 2 - liveProps);
    for (const [px, pz] of propSpots) {
      if (needProps <= 0) break;
      if (blockedByUnit(px, pz, 1.4)) continue;
      this.props.push({ x: px, z: pz, alive: true });
      needProps--;
    }
  }

  _buildSurvivalWave(wave) {
    this.survivalWave = wave;
    const count = Math.min(20, 6 + wave * 2);
    const pool = wave <= 1
      ? ['scout', 'scout', 'fast']
      : wave === 2
        ? ['scout', 'fast', 'sniper', 'shielder']
        : wave <= 4
          ? ['fast', 'sniper', 'shielder', 'heavy', 'mortar', 'engineer']
          : ['sniper', 'shielder', 'heavy', 'mortar', 'engineer', 'fast'];
    this.enemyQueue = [];
    for (let i = 0; i < count; i++) {
      const type = pool[Math.floor(Math.random() * pool.length)];
      this.enemyQueue.push({ type, bonus: i % 4 === 2 });
    }
    // Every 3rd wave spawns a Mini-Boss Commander!
    if (wave % 3 === 0) {
      this.stageBossSpec = STAGES[(wave / 3 - 1) % STAGES.length].boss;
      this.bossPhase = 'none';
    } else {
      this.stageBossSpec = null;
      this.bossPhase = 'none';
    }
  }

  restartStage() {
    this.audio.unlock();
    for (const p of this.players) p.keepAcrossStages = false;
    this.loadStage(this.stageIndex, false);
    this.mode = 'intro';
    this.introTimer = 1.6;
    this.ui.showCurtain(`OP-${String(this.stageIndex + 1).padStart(2, '0')}`, this.theme.name, this._getBanter(), this._getStageBriefMeta());
    this.ui.setScreen('hud');
    this.audio.playIntroFanfare(this.stageIndex);
    this.audio.setMusicState(true, 1, this.stageIndex);
  }

  nextStage() {
    this.audio.unlock();
    for (const p of this.players) p.keepAcrossStages = true;
    const nextIdx = this.stageIndex + 1;
    if (nextIdx % STAGES.length === 0) this.loopCount++;
    this.loadStage(nextIdx, false);
    this.mode = 'intro';
    this.introTimer = 1.9;
    this.ui.showCurtain(
      `OP-${String(this.stageIndex + 1).padStart(2, '0')}${this.loopCount > 0 ? ` · L${this.loopCount + 1}` : ''}`,
      this.theme.name,
      this._getBanter(),
      this._getStageBriefMeta()
    );
    this.ui.setScreen('hud');
    this.audio.playIntroFanfare(this.stageIndex);
    this.audio.setMusicState(true, 1, this.stageIndex);
  }

  returnToTitle() {
    this.mode = 'title';
    this.audio.updateEngine(false);
    this.audio.setMusicState(false);
    this.loadStage(this.stageIndex, true);
    this.ui.setScreen('title');
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.audio.updateEngine(false);
      this.audio.setMusicState(false);
      this.ui.setScreen('pause');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.audio.setMusicState(true, this.bossPhase === 'fighting' ? 2 : 1, this.stageIndex);
      this.ui.setScreen('hud');
    }
  }

  cycleCamera() {
    this.setCameraMode((this.camMode + 1) % 3);
  }

  // ===== Grid Helpers =====
  getTile(c, r) {
    if (c < 0 || c >= GRID_W || r < 0 || r >= GRID_H) return 'S';
    return this.tileType[r * GRID_W + c];
  }

  worldToSub(wx, wz) {
    return [Math.floor((wx + HALF_W) * 2), Math.floor((wz + HALF_H) * 2)];
  }

  getSub(sc, sr) {
    if (sc < 0 || sc >= SUB_W || sr < 0 || sr >= SUB_H) return SUB_STEEL;
    return this.subGrid[sr * SUB_W + sc];
  }

  setSub(sc, sr, val, silentNet = false) {
    if (sc < 0 || sc >= SUB_W || sr < 0 || sr >= SUB_H) return;
    const idx = sr * SUB_W + sc;
    const prev = this.subGrid[idx];
    this.subGrid[idx] = val;
    this.subHp[idx] = val === SUB_CONCRETE ? 2 : val === SUB_EMPTY ? 0 : 1;
    if (!silentNet && prev !== val && !this.isRemoteClient && this.mode === 'playing' && this.onTileDelta) {
      this.onTileDelta(sc, sr, val);
    }
  }

  applyTileDelta(sc, sr, val) {
    this.setSub(sc, sr, val, true);
  }

  setTileSubs(c, r, val) {
    for (let sr = 0; sr < 2; sr++) {
      for (let sc = 0; sc < 2; sc++) {
        this.setSub(c * 2 + sc, r * 2 + sr, val);
      }
    }
  }

  _damageSubTile(sc, sr, dmg = 1, canBreakSteel = false) {
    const cell = this.getSub(sc, sr);
    if (cell === SUB_EMPTY) return false;
    if (cell === SUB_STEEL && !canBreakSteel) return false;
    const idx = sr * SUB_W + sc;
    if (cell === SUB_CONCRETE && dmg < 2 && this.subHp[idx] > 1) {
      this.subHp[idx]--;
      return true; // cracked further!
    }
    this.subGrid[idx] = SUB_EMPTY;
    this.subHp[idx] = 0;
    if (!this.isRemoteClient && this.mode === 'playing' && this.onTileDelta) {
      this.onTileDelta(sc, sr, SUB_EMPTY);
    }
    // Check if this destroyed brick tile hid a supply package!
    if (cell === SUB_BRICK && this.brickLoot && this.brickLoot.size > 0) {
      const tc = Math.floor(sc / 2), tr = Math.floor(sr / 2);
      const key = `${tc},${tr}`;
      if (this.brickLoot.has(key)) {
        const anyLeft = this.getSub(tc * 2, tr * 2) !== SUB_EMPTY
          || this.getSub(tc * 2 + 1, tr * 2) !== SUB_EMPTY
          || this.getSub(tc * 2, tr * 2 + 1) !== SUB_EMPTY
          || this.getSub(tc * 2 + 1, tr * 2 + 1) !== SUB_EMPTY;
        if (!anyLeft) {
          const lootKind = this.brickLoot.get(key);
          this.brickLoot.delete(key);
          const lx = tc - CENTER_X, lz = tr - CENTER_Z;
          this._spawnRing(lx, 0.2, lz, 1.45, [1.0, 0.85, 0.3], 0.45);
          if (this.gameMode !== 'deathmatch') this._addFloatPop(lx, 1.0, lz, '📦 HIDDEN PACKAGE!', '#ffd166', 14);
          if (lootKind === 'weapon') {
            this._spawnWeaponParcel(lx, lz, Math.random() < 0.35);
          } else if (lootKind === 'health' || lootKind === 'armor' || lootKind === 'mystery') {
            this._spawnPowerup(lootKind, lx, lz);
          } else {
            this._spawnPowerup(null, lx, lz);
          }
        }
      }
    }
    return true;
  }

  _isWaterBlocked(gc, gr) {
    const t = this.getTile(gc, gr);
    if (t === '_') return true; // Shaped island cliff edge!
    if (t === 'W') {
      // Check if frozen into an ice bridge by Cryo Cannon!
      return !this.frozenWater.some(fw => fw.c === gc && fw.r === gr && fw.timer > 0);
    }
    if (t === 'H') {
      const br = this.bridgeTiles.find(b => b.c === gc && b.r === gr);
      return br && !br.intact;
    }
    return false;
  }

  setTileSub(c, r, val) {
    for (let sr = 0; sr < 2; sr++) {
      for (let sc = 0; sc < 2; sc++) {
        this.setSub(c * 2 + sc, r * 2 + sr, val);
      }
    }
  }

  getElevCell() {
    return '0';
  }

  getElevAt() {
    return 0;
  }

  getSlopePitch() {
    return 0;
  }

  isSolidForTank(wx, wz, r, hover = false, ignoreId = null) {
    if (wx - r < -HALF_W + 0.02 || wx + r > HALF_W - 0.02 || wz - r < -HALF_H + 0.02 || wz + r > HALF_H - 0.02) {
      return true;
    }
    // Check sub-tile bricks & steel
    const minSC = Math.floor((wx - r + HALF_W) * 2);
    const maxSC = Math.floor((wx + r + HALF_W) * 2);
    const minSR = Math.floor((wz - r + HALF_H) * 2);
    const maxSR = Math.floor((wz + r + HALF_H) * 2);
    for (let sr = minSR; sr <= maxSR; sr++) {
      for (let sc = minSC; sc <= maxSC; sc++) {
        if (this.getSub(sc, sr) !== SUB_EMPTY) return true;
      }
    }
    // Check water & HQ
    const minC = Math.floor(wx - r + HALF_W);
    const maxC = Math.floor(wx + r + HALF_W);
    const minR = Math.floor(wz - r + HALF_H);
    const maxR = Math.floor(wz + r + HALF_H);
    for (let gr = minR; gr <= maxR; gr++) {
      for (let gc = minC; gc <= maxC; gc++) {
        const t = this.getTile(gc, gr);
        if (this._isWaterBlocked(gc, gr) && !hover) return true;
        if (t === 'E') return true;
      }
    }
    // Barrels
    for (const b of this.barrels) {
      if (!b.alive) continue;
      if (Math.abs(wx - b.x) < r + 0.28 && Math.abs(wz - b.z) < r + 0.28) return true;
    }
    // Other tanks (soft separation)
    for (const p of this.players) {
      if (!p.alive || p === ignoreId) continue;
      if (Math.hypot(wx - p.x, wz - p.z) < r + p.radius - 0.04) return true;
    }
    for (const e of this.enemies) {
      if (!e.alive || e === ignoreId) continue;
      if (Math.hypot(wx - e.x, wz - e.z) < r + e.radius - 0.04) return true;
    }
    return false;
  }

  _depenetrateTank(ent, r, hover = false) {
    const dirs = [
      [1,0],[-1,0],[0,1],[0,-1],
      [0.707,0.707],[-0.707,0.707],[0.707,-0.707],[-0.707,-0.707]
    ];
    for (const d of [0.06, 0.12, 0.2, 0.3, 0.45, 0.65]) {
      for (const [dx, dz] of dirs) {
        const tx = ent.x + dx * d;
        const tz = ent.z + dz * d;
        if (!this.isSolidForTank(tx, tz, r, hover, ent)) {
          ent.x = tx;
          ent.z = tz;
          return true;
        }
      }
    }
    return false;
  }

  getFloorTile(wx, wz) {
    const c = clamp(Math.floor(wx + HALF_W), 0, GRID_W - 1);
    const r = clamp(Math.floor(wz + HALF_H), 0, GRID_H - 1);
    return this.tileType[r * GRID_W + c];
  }

  // ===== Spawning =====
  _spawnEnemyDirect(type, x, z, bonus = false, bossOverride = null) {
    const base = ENEMY_SPECS[type];
    const stg = Math.max(0, this.stageIndex || 0);
    // Gradual stage & wave difficulty curve: clean 10× granular HP pools!
    const hpBonus = type === 'boss'
      ? Math.round(stg * 38) + 20 + this.loopCount * 120
      : (stg >= 3 ? Math.floor((stg - 1) / 2) * 10 : 0) + (this.gameMode === 'survival' ? Math.floor((this.survivalWave - 1) / 2) * 10 : 0) + this.loopCount * 20;
    const speedMult = 1 + Math.min(0.26, stg * 0.025 + (this.gameMode === 'survival' ? (this.survivalWave - 1) * 0.02 : 0));
    const cdMult = Math.max(0.68, 1 - stg * 0.032 - (this.gameMode === 'survival' ? (this.survivalWave - 1) * 0.022 : 0));
    const bSpeedMult = 1 + Math.min(0.32, stg * 0.03);

    const s = bossOverride ? {
      ...base,
      name: bossOverride.name,
      hp: Math.round(bossOverride.hp * 16), // Tougher, more formidable bosses!
      dmg: 22 + Math.min(16, Math.round(stg * 1.6)),
      speed: bossOverride.speed * speedMult,
      fireCd: Math.max(0.85, bossOverride.fireCd * cdMult),
      bulletSpeed: bossOverride.bulletSpeed * bSpeedMult,
      color: bossOverride.color,
      pts: bossOverride.pts,
      spread: bossOverride.spread || 3,
      power: bossOverride.power,
      powerLabel: bossOverride.powerLabel,
      kit: bossOverride.kit,
      trim: bossOverride.trim,
      mortar: !!bossOverride.mortar,
      unitType: bossOverride.unitType || 'artillery',
      unitLabel: bossOverride.unitLabel || 'HEAVY COMMAND TANK',
      mechType: bossOverride.mechType || 'titan',
      mechLabel: bossOverride.mechLabel || 'COMBAT MECH',
      mechPattern: bossOverride.mechPattern || 'siege_slam'
    } : {
      ...base,
      speed: base.speed * speedMult,
      fireCd: Math.max(0.95, base.fireCd * cdMult),
      bulletSpeed: base.bulletSpeed * bSpeedMult
    };
    const finalHp = s.hp + hpBonus;
    this.enemies.push({
      type,
      spec: s,
      bossName: bossOverride ? bossOverride.name : s.name,
      bonus,
      x, z,
      vx: 0, vz: 0,
      yaw: 0,
      targetYaw: 0,
      dirTimer: randRange(1.0, 2.0),
      fireCd: randRange(0.9, s.fireCd),
      recoil: 0,
      treadOffset: 0,
      hp: finalHp,
      maxHp: finalHp,
      hitFlash: 0,
      stunTimer: 0,
      stuckTime: 0,
      phase2: false,
      specialCd: 4.0,
      patternStep: 0,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      telegraphTimer: 0,
      telegraphYaw: 0,
      // Boss fits cleanly through 1-tile lanes (0.45 * 2 = 0.90 < 1.0) & bulldozes brick walls!
      radius: type === 'boss' ? 0.45 : 0.36,
      alive: true,
      portalCd: 0
    });
  }

  _findOpenBossSpawn() {
    const rBoss = 0.45;
    // Row 0 (north open lane) is open across all 10 widescreen stages!
    const candidates = [
      [0, -CENTER_Z], [-3, -CENTER_Z], [3, -CENTER_Z],
      [-7, -CENTER_Z], [7, -CENTER_Z], [-11, -CENTER_Z], [11, -CENTER_Z],
      [0, -CENTER_Z + 1], [-5, -CENTER_Z + 1], [5, -CENTER_Z + 1]
    ];
    for (const [cx, cz] of candidates) {
      if (!this.isSolidForTank(cx, cz, rBoss, false, null)) {
        const leftOpen = !this.isSolidForTank(cx - 0.8, cz, rBoss, false, null);
        const rightOpen = !this.isSolidForTank(cx + 0.8, cz, rBoss, false, null);
        const downOpen = !this.isSolidForTank(cx, cz + 0.8, rBoss, false, null);
        if (leftOpen || rightOpen || downOpen) return [cx, cz];
      }
    }
    for (let r = 0; r < 5; r++) {
      for (let c = 1; c < GRID_W - 1; c++) {
        const cx = c - CENTER_X, cz = r - CENTER_Z;
        if (!this.isSolidForTank(cx, cz, rBoss, false, null)) return [cx, cz];
      }
    }
    return [0, -CENTER_Z];
  }

  _queueSpawnSpark() {
    if (this.enemyQueue.length === 0) return;
    const validSlots = [];
    for (const c of [1, 5, 9, 14, 19, 23, 27]) {
      const wx = c - CENTER_X, wz = -CENTER_Z;
      if (!this.isSolidForTank(wx, wz, 0.36, false, null)) {
        validSlots.push([wx, wz]);
      }
    }
    const slots = validSlots.length ? validSlots : [[0, -CENTER_Z]];
    for (let attempt = 0; attempt < slots.length; attempt++) {
      const idx = Math.floor(Math.random() * slots.length);
      const [sx, sz] = slots[idx];
      const occupied = this.enemies.some(e => e.alive && Math.hypot(e.x - sx, e.z - sz) < 1.2) ||
                       this.spawnSparks.some(sp => Math.hypot(sp.x - sx, sp.z - sz) < 1.1) ||
                       this.players.some(p => p.alive && Math.hypot(p.x - sx, p.z - sz) < 2.2);
      if (!occupied) {
        const next = this.enemyQueue.shift();
        this.spawnSparks.push({ x: sx, z: sz, timer: 1.2, type: next.type, bonus: next.bonus });
        return;
      }
    }
  }

  _spawnPowerup(forceId = null, fx = null, fz = null) {
    if (this.powerups.length >= 4 && !forceId) return;
    let id = forceId;
    if (!id) {
      // Weighted pool with generous Health, Armor & ? Mystery Crates!
      const pool = this.gameMode === 'deathmatch'
        ? ['health', 'health', 'armor', 'armor', 'mystery', 'mystery', 'star', 'shield', 'turbo', 'drone', 'hover', 'freeze']
        : ['health', 'health', 'armor', 'armor', 'mystery', 'mystery', 'star', 'star', 'shield', 'triple', 'laser', 'missile', 'turbo', 'drone', 'hover', 'freeze', 'fortress', 'nuke', 'life'];
      id = pool[Math.floor(Math.random() * pool.length)];
    }
    let x = fx, z = fz;
    if (x === null || z === null) {
      for (let i = 0; i < 30; i++) {
        const c = 1 + Math.floor(Math.random() * (GRID_W - 2));
        const r = 1 + Math.floor(Math.random() * (GRID_H - 3));
        const t = this.getTile(c, r);
        if (t === '.' || t === 'F' || t === 'I') {
          if (this.getSub(c * 2, r * 2) === SUB_EMPTY && this.getSub(c * 2 + 1, r * 2 + 1) === SUB_EMPTY) {
            x = c - CENTER_X; z = r - CENTER_Z;
            break;
          }
        }
      }
    }
    if (x === null) return;
    this.powerups.push({
      id,
      def: POWERUP_DEFS[id],
      x, z,
      life: 18,
      bob: randRange(0, Math.PI * 2),
      spawnScale: 0.05
    });
    this._spawnRing(x, 0.08, z, 1.4, POWERUP_DEFS[id].rgb, 0.55);
    if (this.mode === 'playing') this.audio.playPowerupSpawn();
  }

  // ===== Main Tick =====
  update(rawDt, input) {
    const camDt = Math.min(rawDt, 0.05);
    const dt = camDt * GAME_SPEED; // 25% reduced game speed for crisp skill-based decisions!
    this.time += dt;

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.8);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);

    // Cinematic Post-Boss Victory Animation (5 distinct choreographed celebrations!)
    if (this.mode === 'victory_anim') {
      this.victoryTimer = (this.victoryTimer || 0) - dt;
      this.victoryElapsed = (this.victoryElapsed || 0) + dt;
      this.victoryBurstCd = (this.victoryBurstCd || 0) - dt;
      const style = this.victoryStyle || 0;
      const p1 = this.players[0];
      if (p1 && p1.alive) {
        p1.turretYaw += dt * (style === 3 ? 5.2 : 1.4);
      }
      if (this.victoryBurstCd <= 0) {
        if (style === 0) {
          // FIREWORKS SALUTE
          this.victoryBurstCd = 0.42;
          const cols = [[1.0, 0.85, 0.25], [1.0, 0.35, 0.35], [0.3, 0.92, 1.0], [0.4, 1.0, 0.5]];
          const c = cols[Math.floor(Math.random() * cols.length)];
          const fx = this.hqPos[0] + randRange(-5.5, 5.5), fz = this.hqPos[2] + randRange(-6.0, 2.0);
          for (let k = 0; k < 18; k++) {
            this.particles.push({ x: fx, y: randRange(1.6, 4.2), z: fz, vx: randRange(-3.2, 3.2), vy: randRange(0.8, 3.6), vz: randRange(-3.2, 3.2), size: randRange(0.28, 0.55), color: c, grav: -2.4, life: 0.75, maxLife: 0.75 });
          }
          this._spawnRing(fx, 0.25, fz, 2.8, c, 0.55);
          this.audio.playExplosion(false, fx, fz);
        } else if (style === 1) {
          // CANYON FLARE BARRAGE
          this.victoryBurstCd = 0.36;
          const ang = this.victoryElapsed * 3.1;
          const fx = Math.cos(ang) * 6.2, fz = Math.sin(ang) * 6.2;
          const c = Math.random() < 0.5 ? [1.0, 0.65, 0.16] : [0.25, 0.9, 1.0];
          this._spawnRing(fx, 0.3, fz, 2.4, c, 0.6);
          for (let k = 0; k < 14; k++) this.particles.push({ x: fx, y: 0.3, z: fz, vx: randRange(-0.8, 0.8), vy: randRange(2.2, 5.8), vz: randRange(-0.8, 0.8), size: 0.42, color: c, grav: -1.6, life: 0.85, maxLife: 0.85 });
        } else if (style === 2) {
          // ARCTIC AURORA PULSE
          this.victoryBurstCd = 0.48;
          const c = Math.random() < 0.5 ? [0.28, 0.92, 1.0] : [0.68, 0.48, 1.0];
          this._spawnRing(this.hqPos[0], 0.4 + Math.random() * 1.4, this.hqPos[2], 6.5, c, 0.85);
          for (let k = 0; k < 16; k++) this.particles.push({ x: randRange(-6, 6), y: randRange(0.2, 4.5), z: randRange(-6, 6), vx: 0, vy: randRange(1.2, 2.6), vz: 0, size: 0.38, color: c, grav: 0, life: 0.9, maxLife: 0.9 });
        } else if (style === 3 && p1) {
          // TANK SPIN PARADE
          this.victoryBurstCd = 0.28;
          const fx = p1.x + Math.sin(p1.turretYaw) * 1.0, fz = p1.z + Math.cos(p1.turretYaw) * 1.0;
          for (let k = 0; k < 10; k++) this.particles.push({ x: fx, y: 0.7, z: fz, vx: randRange(-2.5, 2.5), vy: randRange(1.5, 4.2), vz: randRange(-2.5, 2.5), size: 0.32, color: [1.0, 0.86, 0.22], grav: -3.2, life: 0.7, maxLife: 0.7 });
          this._spawnRing(p1.x, 0.16, p1.z, 2.4, [1.0, 0.84, 0.25], 0.45);
        } else {
          // OMEGA EMP NOVA
          this.victoryBurstCd = 0.6;
          this._spawnRing(0, 0.35, 0, 9.5, [1.0, 0.82, 0.24], 0.85);
          this._spawnRing(0, 0.65, 0, 7.0, [0.25, 0.92, 1.0], 0.75);
          for (let k = 0; k < 20; k++) this.particles.push({ x: randRange(-7, 7), y: 4.5, z: randRange(-7, 7), vx: randRange(-0.5, 0.5), vy: randRange(-2.8, -1.0), vz: randRange(-0.5, 0.5), size: 0.35, color: [1.0, 0.82, 0.25], grav: 0, life: 1.1, maxLife: 1.1 });
        }
      }
      this._updateParticles(dt);
      this._updateRings(dt);
      this._updateCamera(dt, input);
      if (this.victoryTimer <= 0 || (this.victoryElapsed > 0.65 && (input.keys.has('Space') || input.keys.has('Enter')))) {
        this._finishStageClear();
      }
      return;
    }

    // Gentle living diorama in title screen & live Hangar preview
    if (this.mode === 'title') {
      if (this.garage && this.players[0]) {
        const paint = this.garage.getPaintSpec();
        this.players[0].color = paint.rgb;
        this.players[0].trim = paint.trim;
        this.players[0].topper = this.garage.data.topper;
        this.players[0].tier = clamp(this.garage.data.upgrades.cannon || 1, 1, 4);
      }
      for (const e of this.enemies) {
        e.treadOffset += dt * 1.4;
        e.yaw = Math.sin(this.time * 0.5 + e.x) * 0.8 + Math.PI * 0.0;
      }
      for (const pu of this.powerups) {
        pu.bob += dt * 2.6;
        pu.spawnScale = lerp(pu.spawnScale, 1, dt * 6);
      }
      this._updateParticles(dt);
      this._updateRings(dt);
      this._updateCamera(dt, input);
      return;
    }

    if (this.mode === 'intro') {
      this.introTimer -= dt;
      this._updateCamera(dt, input);
      if (this.introTimer <= 0) {
        this.mode = 'playing';
        this.ui.hideCurtain();
        this._sayQuip('deploy', true);
      }
      return;
    }

    if (this.mode !== 'playing') {
      this._updateParticles(dt);
      this._updateDebris(dt);
      this._updateRings(dt);
      this._updateFloatPops(dt);
      this._updateCamera(dt, input);
      return;
    }

    // Crisp 3-2-1-FIGHT! synchronized match countdown before tanks can move
    if (this.countdownTimer > 0) {
      this.countdownTimer = Math.max(0, this.countdownTimer - camDt);
      if (this.ui.syncCountdown) this.ui.syncCountdown(this.countdownTimer);
      this._updateCamera(camDt, input);
      this.ui.syncHud(this);
      return;
    } else if (this.ui.syncCountdown) {
      this.ui.syncCountdown(0);
    }

    // Interactive Aimed Teleport (Blink) — LIVE IN REAL TIME! Everyone keeps moving!
    // Reads blink confirm/cancel directly WITHOUT double-consuming movement/combat inputs!
    if (this.blinkAiming && this.blinkPlayer) {
      const bp = this.blinkPlayer;
      if (input.mouseActive) {
        const hit = this.screenToGround(input.mouseX, input.mouseY);
        if (hit) {
          this.blinkTarget[0] = clamp(hit[0], -HALF_W + 0.65, HALF_W - 0.65);
          this.blinkTarget[1] = clamp(hit[1], -HALF_H + 0.65, HALF_H - 0.65);
        }
      } else {
        this.blinkTarget[0] = clamp(bp.x + Math.sin(bp.turretYaw) * 4.2, -HALF_W + 0.65, HALF_W - 0.65);
        this.blinkTarget[1] = clamp(bp.z + Math.cos(bp.turretYaw) * 4.2, -HALF_H + 0.65, HALF_H - 0.65);
      }
      if (Math.random() < 0.55) {
        this._spawnRing(this.blinkTarget[0], 0.14, this.blinkTarget[1], 1.15, [0.22, 0.91, 1.0], 0.16);
      }
      const wantsCancel = input.pendingCancel || input.keys.has('Escape');
      const wantsConfirm = input.mouseFire || input.pendingFire || input.keys.has('Space');
      if (wantsCancel) {
        input.pendingCancel = false;
        this.blinkAiming = false;
        this.blinkPlayer = null;
        this.ui.showToast('↩', 'BLINK CANCELLED', 'Charge preserved!', '#94a3b8');
      } else if (!this.blinkIgnoreClick && wantsConfirm) {
        input.pendingFire = false;
        input.mouseFire = false;
        this._executeBlink(bp, this.blinkTarget[0], this.blinkTarget[1]);
        // Clear any stray held-down movement key only if user wasn't actively steering? No—just keep crisp stop on landing!
      } else if (!wantsConfirm) {
        this.blinkIgnoreClick = false;
      }
      // NOTE: NO return! World, enemies, shells, and players keep running live!
    }

    // Impact hitstop micro-freeze for crunchy explosions
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this._updateCamera(dt, input);
      return;
    }

    // Global timers
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.fortressTimer > 0) {
      const prev = this.fortressTimer;
      this.fortressTimer = Math.max(0, this.fortressTimer - dt);
      if (prev > 0 && this.fortressTimer === 0) {
        this._setHqFortress(false);
      }
    }

    // Random bonus power-up supply drops to keep gameplay thrilling!
    this.powerupDropTimer -= dt;
    if (this.powerupDropTimer <= 0) {
      this.powerupDropTimer = randRange(12, 18);
      this._spawnPowerup();
    }

    // Survival elapsed clock & dynamic wave-speed scaling
    if (this.gameMode === 'survival') {
      this.survivalTime += dt;
    }

    // Spawn enemy waves (gradual ramp from calm tactical Stage 1 to intense late sectors!)
    const stageCap = this.stageIndex <= 0 ? 3 : this.stageIndex <= 3 ? 4 : this.stageIndex <= 6 ? 5 : 6;
    const maxActive = this.gameMode === 'survival'
      ? Math.min(9, 3 + Math.floor(this.survivalWave * 0.65))
      : stageCap + (this.numPlayers === 2 ? 1 : 0);
    if (this.enemyQueue.length > 0 && this.enemies.length + this.spawnSparks.length < maxActive) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = this.gameMode === 'survival'
          ? Math.max(1.3, 3.1 - this.survivalWave * 0.16)
          : Math.max(2.0, 3.8 - this.stageIndex * 0.18);
        this._queueSpawnSpark();
      }
    }

    // Update spawn telegraphs
    for (let i = this.spawnSparks.length - 1; i >= 0; i--) {
      const sp = this.spawnSparks[i];
      sp.timer -= dt;
      if (Math.random() < 0.45) {
        this._addSpark(sp.x + randRange(-0.4, 0.4), randRange(0.1, 0.9), sp.z + randRange(-0.4, 0.4), [1, 0.78, 0.3], 0.14);
      }
      if (sp.timer <= 0) {
        this._spawnEnemyDirect(sp.type, sp.x, sp.z, sp.bonus);
        this._spawnRing(sp.x, 0.08, sp.z, 1.3, [1, 0.55, 0.2], 0.4);
        this.spawnSparks.splice(i, 1);
      }
    }

    // Guest Client-Side Prediction: predict ONLY our own tank locally while Host snapshots drive world!
    if (this.isRemoteClient) {
      const c = input.getPlayerInput(0, 1);
      this._lastClientInput = c;
      const me = this.players[this.localPlayerSlot];
      if (me && me.alive) {
        const len = Math.hypot(c.x, c.z);
        if (len > 0.05) {
          const sp = 2.95 * (me.speedBonus || 1.0);
          const nx = me.x + (c.x / len) * sp * dt;
          const nz = me.z + (c.z / len) * sp * dt;
          if (!this.isSolidForTank(nx, me.z, 0.32, false, me)) me.x = nx;
          if (!this.isSolidForTank(me.x, nz, 0.32, false, me)) me.z = nz;
          me.yaw = lerpAngle(me.yaw, Math.atan2(c.x, c.z), 1 - Math.exp(-12 * dt));
        }
      }
      this._updateParticles(dt);
      this._updateRings(dt);
      this._updateFloatPops(dt);
      this._updateCamera(camDt, input);
      this.ui.syncHud(this);
      return;
    }

    // Update entities
    let anyMoving = false;
    let anyTurbo = false;
    let anyTurning = false;
    for (const p of this.players) {
      const prevYaw = p.yaw;
      const moved = this._updatePlayer(p, dt, input);
      if (moved) anyMoving = true;
      if (p.turboTimer > 0) anyTurbo = true;
      if (Math.abs(p.yaw - prevYaw) > 0.008) anyTurning = true;
    }
    if (this.players[0]) this.audio.setListenerPos(this.players[0].x, this.players[0].z);
    this.audio.updateEngine(anyMoving, anyTurbo, anyTurning, dt);

    this._updateEnemies(dt);
    this._updateDrones(dt);
    this._updateBullets(dt);
    this._updateMortars(dt);
    this._updateLasers(dt);
    this._updateMines(dt);
    this._updateArcs(dt);
    this._updateTerrainPhysics(dt);
    this._updateDynamicEvents(dt);
    this._updatePowerups(dt);
    this._updateWeaponDrops(dt);
    this._updateSalvage(dt);
    this._updateParticles(dt);
    this._updateDebris(dt);
    this._updateRings(dt);
    this._updateFloatPops(dt);
    this._updateForestFade(dt);
    this._updateCamera(dt, input);

    // ===== Chaos Deathmatch Loop (3:00 timer, Final 30s Overtime ×2, Mid-Match Chaos Events & Rogue AI!) =====
    if (this.gameMode === 'deathmatch') {
      this.dmTimer = Math.max(0, this.dmTimer - camDt);
      if (!this.dmOvertime && this.dmTimer <= 30 && this.dmTimer > 0) {
        this.dmOvertime = true;
        this.dmChaosLabel = '🔥 OVERTIME · DOUBLE POINTS ×2!';
        this.flashColor = '#ffd166';
        this.flashAlpha = 0.28;
        this.audio.playBossAlarm();
        this.ui.showToast('🔥', 'FINAL 30s · OVERTIME!', 'ALL PVP & AI KILLS WORTH DOUBLE POINTS (×2)!', '#ffd166');
      }
      // Mid-Match Chaos Events every 42s!
      this.dmChaosTimer -= camDt;
      if (this.dmChaosTimer <= 0 && this.dmTimer > 15) {
        this.dmChaosTimer = 42;
        const evRoll = Math.floor(Math.random() * 3);
        if (evRoll === 0) {
          const bSpec = STAGES[Math.floor(Math.random() * STAGES.length)].boss;
          this.stageBossSpec = bSpec;
          this._spawnEnemyDirect('boss', 0, 0, false, bSpec);
          this.dmChaosLabel = `⚠ ROGUE BOSS: ${bSpec.name} (+8 PTS!)`;
          this.audio.playBossAlarm();
          this.ui.showToast('⚠', `CHAOS EVENT: ${bSpec.name}!`, 'ROGUE ROBOT BOSS DROPPED IN CENTER — +8 PTS FOR KILLING BLOW!', '#ff6b6b');
        } else if (evRoll === 1) {
          for (let k = 0; k < 4; k++) this._spawnPowerup(null, randRange(-5, 5), randRange(-3, 3));
          this.dmChaosLabel = '📦 SUPPLY DROP!';
          this.audio.playPowerupSpawn();
        } else {
          // Bright Mega Arsenal Drop (replaces screen-darkening Power Outage for crystal-clear PvP!)
          this._spawnWeaponParcel(0, 0, true);
          this._spawnPowerup('armor', -1.4, 0);
          this._spawnPowerup('health', 1.4, 0);
          this.dmChaosLabel = '⚡ MEGA ARSENAL DROP!';
          this.audio.playPowerupSpawn();
        }
      }
      // Periodically air-drop chunky 2×1 brick/concrete cover barricades every 16s so cover refreshes cleanly!
      this.dmRegenTimer = (this.dmRegenTimer || 16) - camDt;
      if (this.dmRegenTimer <= 0 && this.dmTimer > 12) {
        this.dmRegenTimer = 16;
        const regenSpots = [
          [-9, -3], [8, -3], [-9, 3], [8, 3], [-5, 0], [4, 0],
          [-1, -4], [-1, 4], [-7, -5], [6, -5], [-7, 5], [6, 5]
        ];
        let rebuilt = 0;
        for (const [rx, rz] of regenSpots) {
          if (rebuilt >= 3) break;
          if (Math.random() > 0.5) continue;
          const busy = this.players.some(pl => pl.alive && Math.hypot(pl.x - rx, pl.z - rz) < 1.8) ||
                       this.enemies.some(en => en.alive && Math.hypot(en.x - rx, en.z - rz) < 1.8);
          if (busy) continue;
          const c = rx + CENTER_X, r = rz + CENTER_Z;
          const mat = Math.random() < 0.38 ? SUB_CONCRETE : SUB_BRICK;
          if (this.getSub(c * 2, r * 2) === SUB_EMPTY) {
            this.setTileSubs(c, r, mat);
            if (c + 1 < GRID_W - 1 && this.getSub((c + 1) * 2, r * 2) === SUB_EMPTY) {
              this.setTileSubs(c + 1, r, mat);
            }
            this._spawnRing(rx + 0.5, 0.15, rz, 1.4, [1.0, 0.82, 0.25], 0.45);
            rebuilt++;
          }
        }
        if (this.barrels.filter(b => b.alive).length < 5) {
          const bx = randRange(-9, 9), bz = randRange(-4, 4);
          if (!this.isSolidForTank(bx, bz, 0.4, false, null)) {
            this.barrels.push({ x: bx, z: bz, alive: true, hp: 1, flash: 0 });
            this._spawnRing(bx, 0.15, bz, 1.0, [1.0, 0.35, 0.2], 0.4);
          }
        }
      }
      // King of the Hill rotating Capture Zone!
      if (this.dmVariant === 'koth') {
        const kz = this.kothZone;
        kz.timer -= camDt;
        if (kz.timer <= 0) {
          kz.timer = 35;
          const spots = [[0, 0], [-7, -4], [7, -4], [-7, 4], [7, 4]];
          const pick = spots[Math.floor(Math.random() * spots.length)];
          kz.x = pick[0]; kz.z = pick[1];
          this.dmChaosLabel = '🏁 HILL MOVED! CAPTURE THE ZONE!';
          this._spawnRing(kz.x, 0.2, kz.z, kz.r * 1.2, [0.22, 0.96, 0.72], 0.6);
          this.ui.showToast('🏁', 'CAPTURE ZONE MOVED!', 'Hold the glowing hill for +1 PT/sec!', '#4ade80');
        }
        const holders = this.players.filter(pl => pl.alive && Math.hypot(pl.x - kz.x, pl.z - kz.z) <= kz.r);
        if (holders.length === 1) {
          kz.tick = (kz.tick || 0) + camDt;
          if (kz.tick >= 1.0) {
            kz.tick -= 1.0;
            const h = holders[0];
            h.dmScore = (h.dmScore || 0) + (this.dmOvertime ? 2 : 1);
            this._addLocalPop(h, h.x, 1.3, h.z, `+${this.dmOvertime ? 2 : 1} HILL`, '#4ade80', 13);
          }
        }
      }
      // Spawn neutral Rogue AI tanks from 4 mid-edge gates (respects Host Rogue AI cap — default 3, less cluttered!)
      const activeEnemies = this.enemies.filter(e => e.alive).length;
      if (this.dmAiCap > 0 && activeEnemies < this.dmAiCap) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnTimer = 5.5;
          const gates = [[0, -CENTER_Z + 0.6], [0, CENTER_Z - 0.6], [-CENTER_X + 0.6, 0], [CENTER_X - 0.6, 0]];
          const [gx, gz] = gates[Math.floor(Math.random() * gates.length)];
          const pool = ['scout', 'fast', 'sniper', 'mortar', 'shielder'];
          const t = pool[Math.floor(Math.random() * pool.length)];
          this._spawnEnemyDirect(t, gx, gz, Math.random() < 0.25);
          this._spawnRing(gx, 0.1, gz, 1.5, [1.0, 0.35, 0.25], 0.4);
        }
      }
      if (this.dmTimer <= 0) {
        // Match Complete! Award shared Scrap & Cells for Hangar + open Full Scoreboard!
        this.mode = 'dm_over';
        this.audio.updateEngine(false);
        this.audio.setMusicState(false);
        this.audio.playVictory();
        const p0 = this.players[0];
        const earnedScrap = Math.max(25, (p0 ? (p0.dmScore * 4 + p0.pvpKills * 8 + p0.aiKills * 3) : 25));
        const earnedCells = Math.max(1, Math.floor((p0?.pvpKills || 0) / 2) + (p0?.bossKills || 0));
        if (this.garage) {
          this.garage.addResource('scrap', earnedScrap);
          this.garage.addResource('cells', earnedCells);
        }
        if (this.ui.showDeathmatchEnd) this.ui.showDeathmatchEnd(this, earnedScrap, earnedCells);
        return;
      }
      this.ui.syncHud(this);
      return;
    }

    // Check victory / defeat (Campaign / Survival)
    if (!this.hqAlive) {
      this._triggerGameOver('HQ BASE DESTROYED');
      return;
    }
    if (this.players.every(p => !p.alive && p.lives <= 0)) {
      this._triggerGameOver('ALL TANKS LOST');
      return;
    }
    if (this.enemyQueue.length === 0 && this.spawnSparks.length === 0 && this.enemies.length === 0) {
      if (this.bossPhase === 'none' && this.stageBossSpec) {
        // Trigger dramatic End-of-Level Boss Introduction on a GUARANTEED OPEN northern tile!
        this.bossPhase = 'intro';
        this.bossIntroTimer = 2.6;
        const [bx, bz] = this._findOpenBossSpawn();
        this.bossSpawnPos = [bx, bz];
        this.audio.playBossAlarm();
        this.shake = 0.45;
        this.flashColor = '#ff4d4f';
        this.flashAlpha = 0.28;
        this.ui.showToast('⚠', `BOSS: ${this.stageBossSpec.name}`, 'DEFEAT THE STAGE COMMANDER TO CLEAR!', '#ff6b6b');
        this._sayQuip('bossIntro', true, this.stageBossSpec);
        this._spawnRing(bx, 0.2, bz, 3.6, [1.0, 0.25, 0.2], 2.4);
      } else if (this.bossPhase === 'intro') {
        this.bossIntroTimer -= dt;
        const [bx, bz] = this.bossSpawnPos || [0, -CENTER_Z];
        if (Math.random() < 0.5) {
          this._addSpark(bx + randRange(-1.1, 1.1), randRange(0.2, 1.8), bz + randRange(-0.6, 0.8), [1.0, 0.4, 0.2], 0.28);
        }
        if (this.bossIntroTimer <= 0) {
          this.bossPhase = 'fighting';
          // Clear any stray brick/concrete/barrel right under the boss landing zone!
          const [sc, sr] = this.worldToSub(bx, bz);
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const sub = this.getSub(sc + dc, sr + dr);
            if (sub === SUB_BRICK || sub === SUB_CONCRETE) this.setSub(sc + dc, sr + dr, SUB_EMPTY);
          }
          for (const bar of this.barrels) {
            if (bar.alive && Math.hypot(bar.x - bx, bar.z - bz) < 1.3) bar.alive = false;
          }
          this._spawnEnemyDirect('boss', bx, bz, false, this.stageBossSpec);
          this._spawnRing(bx, 0.15, bz, 3.4, [1.0, 0.35, 0.2], 0.65);
          this.audio.playExplosion(true, bx, bz);
          this.audio.setMusicState(true, 2, this.stageIndex);
          this.shake = 0.6;
        }
      } else if (this.gameMode === 'survival') {
        // Endless escalation: advance immediately to the next harder wave & REBUILD arena cover!
        const nextWave = this.survivalWave + 1;
        this._rebuildSurvivalArena(nextWave);
        this._buildSurvivalWave(nextWave);
        this.audio.playUpgradeFanfare(Math.min(4, nextWave));
        this.audio.setMusicState(true, nextWave >= 4 ? 2 : 1, (nextWave - 1) % STAGES.length);
        this.ui.showToast('🏗', `WAVE ${nextWave} · REINFORCED`, 'Fresh cover, barrels, crates & bushes air-dropped!', '#4ade80');
        for (const p of this.players) {
          if (p.alive) p.hp = Math.min(p.maxHp, p.hp + 1);
        }
        this._spawnPowerup();
        this.ui.showToast('⚔', `WAVE ${nextWave} INCOMING!`, 'Enemies growing tougher — +1 Armor restored!', '#ffd166');
      } else {
        // Post-Boss Reward Collection Grace Window (7s so players can collect all boss Salvage/Cores before Victory!)
        if (!this.postBossLootAnnounced) {
          this.postBossLootAnnounced = true;
          this.postBossLootTimer = 7.0;
          this.ui.showToast('💎', 'BOSS DEFEATED! COLLECT REWARDS', 'Grab Scrap & Cores (7s) · Press SPACE when ready!', '#4ade80');
        }
        if (this.postBossLootTimer > 0) {
          this.postBossLootTimer = Math.max(0, this.postBossLootTimer - dt);
          const hasLoot = this.salvage.length > 0 || this.powerups.length > 0;
          const skipNow = this.postBossLootTimer < 5.8 && (input.keys.has('Space') || input.keys.has('Enter'));
          if (hasLoot && !skipNow && this.postBossLootTimer > 0) {
            this.ui.syncHud(this);
            return;
          }
        }
        // Trigger 3.2s Choreographed Stage Victory Animation BEFORE showing Victory Screen!
        this.mode = 'victory_anim';
        this.victoryTimer = 3.2;
        this.victoryElapsed = 0;
        this.victoryBurstCd = 0.05;
        this.victoryStyle = this.stageIndex % 5;
        const styleNames = ['FIREWORKS SALUTE', 'CANYON FLARE BARRAGE', 'ARCTIC AURORA PULSE', 'TANK SPIN PARADE', 'OMEGA EMP NOVA'];
        this.audio.updateEngine(false);
        this.audio.setMusicState(false);
        this.audio.playVictory();
        this.flashColor = '#ffd166';
        this.flashAlpha = 0.42;
        this.shake = 0.5;
        this._sayQuip('victory', true);
        if (this.progress && !this.customStage) {
          this.progress.markStageCleared(this.stageIndex);
        }
        this.addScore(1000 + this.stageIndex * 300);
        this.ui.showToast('★', `SECTOR ${String(this.stageIndex + 1).padStart(2, '0')} SECURED!`, `${styleNames[this.victoryStyle]} · SPACE to continue`, '#ffd166');
        return;
      }
    }

    this.ui.syncHud(this);
  }

  _finishStageClear() {
    this.mode = 'clear';
    this.ui.showStageClear(this);
  }

  _updatePlayer(p, dt, input) {
    if (!p.alive) {
      // Co-op Heroic Teammate Revive: downed hull stays 12s; driving nearby for 2s revives for FREE!
      if (this.gameMode !== 'deathmatch' && p.downedTimer > 0) {
        p.downedTimer = Math.max(0, p.downedTimer - dt);
        const rescuer = this.players.find(ally => ally !== p && ally.alive && Math.hypot(ally.x - p.x, ally.z - p.z) < 1.85);
        if (rescuer) {
          p.reviveProg = (p.reviveProg || 0) + dt;
          if (Math.random() < 0.35) this._addSpark(p.x, 0.5, p.z, [0.3, 1.0, 0.55], 0.2);
          if (p.reviveProg >= 2.0) {
            p.alive = true;
            p.downedTimer = 0;
            p.reviveProg = 0;
            p.hp = Math.round(p.maxHp * 0.75);
            p.shieldTimer = 3.0;
            rescuer.revives = (rescuer.revives || 0) + 1;
            this.audio.playRepairPing();
            this._spawnRing(p.x, 0.2, p.z, 2.0, [0.3, 1.0, 0.55], 0.5);
            this._addFloatPop(p.x, 1.25, p.z, `REVIVED BY ${rescuer.name}!`, '#4ade80', 16);
          }
          return false;
        } else {
          p.reviveProg = Math.max(0, (p.reviveProg || 0) - dt * 0.6);
        }
        if (p.downedTimer > 0) return false;
      }
      if (p.lives > 0 || this.gameMode === 'deathmatch') {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.alive = true;
          if (this.gameMode === 'deathmatch') {
            if (this.dmVariant === 'tdm') {
              // 2v2 Team DM: Team Red always respawns on LEFT side, Team Blue on RIGHT side!
              const sideSpots = p.teamId === 0 ? [[-12, -4], [-12, 4]] : [[12, -4], [12, 4]];
              const pick = sideSpots[Math.floor(Math.random() * sideSpots.length)];
              p.x = pick[0]; p.z = pick[1];
              p.yaw = p.teamId === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
            } else {
              // Pick farthest open corner from rival players!
              const corners = [[-12, -6], [12, -6], [-12, 6], [12, 6]];
              let bestC = corners[p.id % 4], bestDist = -1;
              for (const [cx, cz] of corners) {
                let minD = 999;
                for (const op of this.players) {
                  if (op !== p && op.alive) minD = Math.min(minD, Math.hypot(op.x - cx, op.z - cz));
                }
                if (minD > bestDist) { bestDist = minD; bestC = [cx, cz]; }
              }
              p.x = bestC[0]; p.z = bestC[1];
              p.yaw = Math.atan2(-p.x, -p.z);
            }
            p.targetYaw = p.yaw;
            p.turretYaw = p.yaw;
            p.shieldTimer = 2.5;
          } else {
            p.x = p.spawnX;
            p.z = p.spawnZ;
            p.yaw = Math.PI;
            p.targetYaw = Math.PI;
            p.turretYaw = Math.PI;
            p.shieldTimer = 4.0;
          }
          p.vx = 0; p.vz = 0;
          p.hp = p.maxHp;
          p.armor = 0;
          p.blinkCd = 0; // Reset Blink immediately on respawn!
          p.leaderBoostTimer = 0;
          p.iframeTimer = 0;
          // Respawn Counter-Kit in Deathmatch: 5s Revenge Edge vs #1 Leader + 1 random tactical counter-weapon!
          if (this.gameMode === 'deathmatch') {
            p.revengeTimer = 5.0;
            const kitChoices = [['spread', 2], ['cryo', 1], ['mines', 1]];
            const [kw, ka] = kitChoices[Math.floor(Math.random() * kitChoices.length)];
            const kIdx = WEAPONS.findIndex(w => w.id === kw);
            if (kIdx >= 0) {
              p.ammo[kIdx] = Math.max(p.ammo[kIdx] || 0, ka);
              p.weaponIdx = kIdx;
            }
          }
          this._spawnRing(p.x, 0.08, p.z, 1.4, p.color, 0.45);
        }
      }
      return false;
    }

    // Tick timers
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.altCd > 0) p.altCd -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 5.2);
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.blinkCd > 0) {
      const prevBlink = p.blinkCd;
      p.blinkCd = Math.max(0, p.blinkCd - dt);
      if (prevBlink > 0 && p.blinkCd === 0) {
        this._addLocalPop(p, p.x, 1.1, p.z, 'BLINK READY!', '#38e8ff', 13);
      }
    }
    if (p.powerCd > 0) p.powerCd = Math.max(0, p.powerCd - dt);
    if (p.cloakTimer > 0) {
      p.cloakTimer = Math.max(0, p.cloakTimer - dt);
      p.stealth = true;
    }
    if (p.aegisTimer > 0) {
      p.aegisTimer = Math.max(0, p.aegisTimer - dt);
      p.parryTimer = Math.max(p.parryTimer || 0, 0.15);
    }
    // Dash 2-charge recharge: 7.5s per charge (15s full refill!)
    if (p.dashCharges === undefined) { p.dashCharges = 2; p.dashMaxCharges = 2; p.dashRecharge = 0; p.dashRechargeDur = 7.5; }
    if (p.dashCharges < p.dashMaxCharges) {
      p.dashRecharge += dt;
      if (p.dashRecharge >= p.dashRechargeDur) {
        p.dashRecharge = 0;
        p.dashCharges++;
        this._addLocalPop(p, p.x, 1.05, p.z, 'DASH +1', '#38e8ff', 12);
      }
    } else {
      p.dashRecharge = 0;
    }
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);
    if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.iframeTimer > 0) p.iframeTimer = Math.max(0, p.iframeTimer - dt);
    if (p.tripleTimer > 0) p.tripleTimer = Math.max(0, p.tripleTimer - dt);
    if (p.laserTimer > 0) p.laserTimer = Math.max(0, p.laserTimer - dt);
    if (p.missileTimer > 0) p.missileTimer = Math.max(0, p.missileTimer - dt);
    if (p.turboTimer > 0) p.turboTimer = Math.max(0, p.turboTimer - dt);
    if (p.hoverTimer > 0) p.hoverTimer = Math.max(0, p.hoverTimer - dt);
    if (p.portalCd > 0) p.portalCd = Math.max(0, p.portalCd - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
    if (p.parryCd > 0) p.parryCd = Math.max(0, p.parryCd - dt);
    if (p.parryFlash > 0) p.parryFlash = Math.max(0, p.parryFlash - dt);
    if (p.ambushTimer > 0) p.ambushTimer = Math.max(0, p.ambushTimer - dt);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
    if (p.jamTimer > 0) p.jamTimer = Math.max(0, p.jamTimer - dt);
    if (p.chillTimer > 0) p.chillTimer = Math.max(0, p.chillTimer - dt);
    if (p.shockTimer > 0) p.shockTimer = Math.max(0, p.shockTimer - dt);
    // Burning DoT on players (6 dmg/sec for 3.5s + rising fire embers!)
    if ((p.burnTimer || 0) > 0) {
      p.burnTimer = Math.max(0, p.burnTimer - dt);
      p.burnTick = (p.burnTick || 0) + dt;
      if (Math.random() < dt * 7) {
        this._addSpark(p.x + randRange(-0.28, 0.28), 0.55, p.z + randRange(-0.28, 0.28), [1.0, 0.45, 0.08], 0.24);
      }
      if (p.burnTick >= 0.5) {
        p.burnTick -= 0.5;
        this._damagePlayer(p, 3, 'burn', p.burnOwner || null);
      }
    }
    if (p.leaderBoostTimer > 0) p.leaderBoostTimer = Math.max(0, p.leaderBoostTimer - dt);
    if (p.revengeTimer > 0) p.revengeTimer = Math.max(0, p.revengeTimer - dt);

    // Ensure currently selected weapon is allowed by tactical loadout
    if (!this._isWeaponAllowed(p.weaponIdx)) {
      this.cycleWeapon(p.id, 1);
    }

    // Special weapons are PICKUP-ONLY (no passive ammo regen — collect Weapon Parcels dropped by slain units!)
    // Passive EMP recharge
    p.empCharge = Math.min(1, p.empCharge + dt * 0.06);

    let ctrl;
    if (p.isBot) {
      // Smart Tactical Deathmatch Rival Bot:
      // 1) Retreats to Health/Armor pack when < 45% HP
      // 2) Hunts nearby Weapon Parcels
      // 3) Hard Personal-Space Separation (< 3.4 tiles — NEVER hugs you!) + velocity shot-leading!
      let bestTgt = null, bestD = 999;
      for (const op of this.players) {
        if (op !== p && op.alive) {
          if (this.dmVariant === 'tdm' && op.teamId === p.teamId) continue;
          const d = Math.hypot(op.x - p.x, op.z - p.z);
          if (d < bestD) { bestD = d; bestTgt = op; }
        }
      }
      for (const en of this.enemies) {
        if (en.alive) {
          const d = Math.hypot(en.x - p.x, en.z - p.z) * 1.15;
          if (d < bestD) { bestD = d; bestTgt = en; }
        }
      }
      p.botDirTimer = (p.botDirTimer || 0) - dt;
      if (p.botDirTimer <= 0) {
        p.botDirTimer = randRange(0.9, 1.8);
        p.botStrafe = (Math.random() < 0.5 ? 1 : -1) * randRange(0.6, 1.0);
      }
      let mx = 0, mz = 0, wantFire = false;
      // Priority 1: Seek Health/Armor when wounded, or nearby Weapon Parcel!
      let seekPickup = null;
      if (p.hp < p.maxHp * 0.48) {
        let pd = 9.0;
        for (const pu of this.powerups) {
          if (pu.id === 'health' || pu.id === 'armor' || pu.id === 'shield') {
            const d = Math.hypot(pu.x - p.x, pu.z - p.z);
            if (d < pd) { pd = d; seekPickup = pu; }
          }
        }
      }
      if (!seekPickup) {
        let wdMin = 5.5;
        for (const wd of this.weaponDrops) {
          const d = Math.hypot(wd.x - p.x, wd.z - p.z);
          if (d < wdMin) { wdMin = d; seekPickup = wd; }
        }
      }
      if (bestTgt) {
        // Lead target slightly based on target velocity!
        const leadX = bestTgt.x + (bestTgt.vx || 0) * 0.22;
        const leadZ = bestTgt.z + (bestTgt.vz || 0) * 0.22;
        const dx = leadX - p.x, dz = leadZ - p.z;
        const dist = Math.hypot(bestTgt.x - p.x, bestTgt.z - p.z) || 1;
        const aimY = Math.atan2(dx, dz);
        p.turretYaw = lerpAngle(p.turretYaw, aimY, 1 - Math.exp(-7.0 * dt));
        p.aimX = leadX; p.aimZ = leadZ;
        if (seekPickup) {
          const spAng = Math.atan2(seekPickup.x - p.x, seekPickup.z - p.z);
          mx = Math.sin(spAng); mz = Math.cos(spAng);
        } else if (dist < 3.4) {
          // HARD Personal-Space Separation: back off + strafe instead of hugging!
          const backAng = aimY + Math.PI + (p.botStrafe || 0.7) * 0.65;
          mx = Math.sin(backAng); mz = Math.cos(backAng);
        } else if (dist > 7.2) {
          // Advance at a flanking angle
          const advAng = aimY + (p.botStrafe || 0.6) * 0.45;
          mx = Math.sin(advAng); mz = Math.cos(advAng);
        } else {
          // Optimal combat range (3.4..7.2): crisp orbit-strafe!
          const orbAng = aimY + (p.botStrafe >= 0 ? 1 : -1) * Math.PI * 0.5;
          mx = Math.sin(orbAng); mz = Math.cos(orbAng);
        }
        wantFire = dist < 13.5 && this._hasClearLOS(p.x, p.z, bestTgt.x, bestTgt.z);
      }
      ctrl = { x: mx, z: mz, fire: wantFire, alt: false, dash: false, emp: false, parry: false, blink: false, power: false, cycle: false };
    } else {
      ctrl = input.getPlayerInput(p.id, this.numPlayers, p.netSlot);
    }
    // Aimed Teleport Blink trigger (T key) — rechargeable tactical power!
    if (ctrl.blink) {
      if ((p.blinkCd || 0) > 0) {
        this._addLocalPop(p, p.x, 1.05, p.z, `BLINK ${Math.ceil(p.blinkCd)}s`, '#94a3b8', 13);
      } else {
        this.blinkAiming = true;
        this.blinkPlayer = p;
        this.blinkIgnoreClick = true;
        this.blinkTarget = [
          clamp(p.x + Math.sin(p.turretYaw) * 4.0, -HALF_W + 0.6, HALF_W - 0.6),
          clamp(p.z + Math.cos(p.turretYaw) * 4.0, -HALF_H + 0.6, HALF_H - 0.6)
        ];
        // Prevent held mouse/Space confirm click from shooting or drifting on the very frame Blink starts
        if (this.blinkPlayer) {
          this.blinkPlayer.vx *= 0.25;
          this.blinkPlayer.vz *= 0.25;
        }
        this.ui.showToast('✦', 'BLINK TARGETING', 'CLICK exact spot to teleport · RIGHT-CLICK/ESC cancels', '#38e8ff');
        this.audio.playRadioChirp();
        return false;
      }
    }
    // Reactive Parry Shield (V key) — reflects enemy shells for ×2 counter damage!
    if (ctrl.parry && p.parryCd <= 0) {
      p.parryTimer = 1.25;
      p.parryCd = 7.5;
      this.audio.playShieldPing(p.x, p.z);
      this._spawnRing(p.x, 0.35, p.z, 1.55, [0.22, 0.96, 1.0], 0.55);
      this._addLocalPop(p, p.x, 1.05, p.z, 'PARRY STANCE!', '#38e8ff', 14);
    }
    // Tank Signature Superpower (G key — unique per tank hull in Roster!)
    if (p.id === 0 && ctrl.power && (p.powerCd || 0) <= 0) {
      const cDef = this.garage ? CHASSIS_KITS.find(c => c.id === this.garage.data.chassis) : CHASSIS_KITS[0];
      const pid = (cDef && cDef.powerId) || 'invuln';
      p.powerCdDur = (cDef && cDef.powerCd) || 16;
      p.powerCd = p.powerCdDur;
      if (pid === 'invuln') {
        p.shieldTimer = Math.max(p.shieldTimer || 0, 2.8);
        this.audio.playShieldPing(p.x, p.z);
        this._spawnRing(p.x, 0.3, p.z, 2.2, [0.25, 0.94, 1.0], 0.55);
        this._addFloatPop(p.x, 1.25, p.z, 'OVERDRIVE SHIELD!', '#38e8ff', 16);
      } else if (pid === 'cloak') {
        p.cloakTimer = 4.0;
        p.ambushTimer = 4.0;
        this.audio.playTeleport();
        this._spawnRing(p.x, 0.25, p.z, 2.0, [0.68, 0.52, 1.0], 0.5);
        this._addFloatPop(p.x, 1.25, p.z, 'PHASE CLOAK!', '#c084fc', 16);
      } else if (pid === 'aegis') {
        p.aegisTimer = 3.5;
        this.shake = 0.45;
        this.audio.playShieldPing(p.x, p.z);
        this._spawnRing(p.x, 0.3, p.z, 3.4, [1.0, 0.78, 0.22], 0.65);
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) < 3.4) {
            this._damageEnemy(e, 38, p, 'mortar', p.x, p.z);
            e.stunTimer = Math.max(e.stunTimer || 0, 1.1);
          }
        }
        this._addFloatPop(p.x, 1.25, p.z, 'AEGIS SLAM!', '#ffd166', 16);
      } else if (pid === 'warp') {
        p.hoverTimer = Math.max(p.hoverTimer || 0, 4.0);
        const wx = clamp(p.x + Math.sin(p.turretYaw) * 3.2, -HALF_W + 0.7, HALF_W - 0.7);
        const wz = clamp(p.z + Math.cos(p.turretYaw) * 3.2, -HALF_H + 0.7, HALF_H - 0.7);
        this._spawnRing(p.x, 0.25, p.z, 1.6, [0.22, 0.92, 1.0], 0.4);
        p.x = wx; p.z = wz;
        this._depenetrateTank(p, 0.32, true);
        p.vx = 0; p.vz = 0; p.dashTimer = 0; p.ambushTimer = 1.4;
        this.audio.playTeleport();
        this._spawnRing(p.x, 0.25, p.z, 2.0, [0.22, 0.92, 1.0], 0.45);
        this._addFloatPop(p.x, 1.25, p.z, 'QUANTUM SURGE!', '#38e8ff', 16);
      } else if (pid === 'audit') {
        // Golden Orbital Audit airstrike hits nearest cluster + awards bonus Scrap!
        const tgt = this.enemies.find(e => e.alive && e.type === 'boss') || this.enemies.find(e => e.alive);
        const ax = tgt ? tgt.x : p.x + Math.sin(p.turretYaw) * 4;
        const az = tgt ? tgt.z : p.z + Math.cos(p.turretYaw) * 4;
        this.shake = 0.65;
        this.flashColor = '#ffd166'; this.flashAlpha = 0.28;
        this.audio.playExplosion(true, ax, az);
        this._spawnRing(ax, 0.3, az, 3.6, [1.0, 0.85, 0.22], 0.75);
        this._spawnExplosion(ax, az, true);
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x - ax, e.z - az) < 3.4) this._damageEnemy(e, e.type === 'boss' ? 90 : 999, p, 'laser', ax, az);
        }
        if (this.garage) this.garage.addResource('scrap', 15);
        this._addFloatPop(ax, 1.45, az, 'ORBITAL AUDIT! +15⚙', '#ffd166', 17);
      }
    }
    if (p.stunTimer > 0) return false;

    if (ctrl.cycle) {
      this.cycleWeapon(p.id, 1);
    }

    // Determine desired movement direction
    let ix = ctrl.x, iz = ctrl.z;
    let moving = Math.hypot(ix, iz) > 0.01;
    let moveDirX = 0, moveDirZ = 0;

    if (this.camMode >= 2 && (p.id === 0 || this.splitScreen)) {
      // Silky-smooth weighted tank steering: exponential damping, gentle turn rate, zero snapping!
      const maxTurn = 2.25 * (p.turnMult || 1.0);
      const desiredTurn = Math.abs(ix) > 0.08 ? -ix * maxTurn : 0;
      const turnAlpha = 1 - Math.exp(-(Math.abs(ix) > 0.08 ? 8.5 : 10.5) * dt);
      p.turnVel = lerp(p.turnVel || 0, desiredTurn, turnAlpha);
      if (Math.abs(p.turnVel) < 0.005) p.turnVel = 0;
      p.targetYaw += p.turnVel * dt;
      p.yaw = lerpAngle(p.yaw, p.targetYaw, 1 - Math.exp(-16 * dt));
      if (Math.abs(iz) > 0.08) {
        const fwd = -iz; // W (iz=-1) -> forward (+1), S (iz=+1) -> reverse (-1)
        moveDirX = Math.sin(p.yaw) * fwd;
        moveDirZ = Math.cos(p.yaw) * fwd;
        moving = true;
      } else {
        moving = false;
      }
      // Smooth per-player chase yaw for split-screen & main camera (frame-rate independent!)
      p.chaseYaw = lerpAngle(p.chaseYaw !== undefined ? p.chaseYaw : p.yaw, p.yaw, 1 - Math.exp(-6.2 * dt));
    } else {
      // Crisp, tight 360° driving in Top-Down & Tactical 3D — zero floaty wobble!
      if (moving) {
        const len = Math.hypot(ix, iz) || 1;
        moveDirX = ix / len;
        moveDirZ = iz / len;
        p.targetYaw = Math.atan2(moveDirX, moveDirZ);
        p.yaw = lerpAngle(p.yaw, p.targetYaw, 1 - Math.exp(-22.0 * dt));
      }
    }

    // Independent Mouse-Aimed Turret with true tank-specific angular traverse speed (rad/s)!
    if (p.id === 0 && input.useMouseAim && input.mouseActive && !this.splitScreen) {
      const hit = this.screenToGround(input.mouseX, input.mouseY);
      if (hit) {
        p.aimX = clamp(hit[0], -HALF_W, HALF_W);
        p.aimZ = clamp(hit[1], -HALF_H, HALF_H);
        const adx = p.aimX - p.x;
        const adz = p.aimZ - p.z;
        const adist = Math.hypot(adx, adz);
        if (adist > 0.28) {
          const wantYaw = Math.atan2(adx, adz);
          let diff = wantYaw - p.turretYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const shockSlow = (p.shockTimer || 0) > 0 ? 0.45 : 1.0;
          const maxStep = (p.turretSpeed || 4.8) * 1.65 * shockSlow * dt;
          if (Math.abs(diff) <= maxStep) p.turretYaw = wantYaw;
          else p.turretYaw += Math.sign(diff) * maxStep;
          p.aimLag = Math.abs(diff);
          p.mouseAimActive = true;
        }
      }
    } else {
      const maxStep = (p.turretSpeed || 4.8) * 1.45 * dt;
      let diff = p.yaw - p.turretYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= maxStep) p.turretYaw = p.yaw;
      else p.turretYaw += Math.sign(diff) * maxStep;
      p.aimLag = 0;
      p.mouseAimActive = false;
      p.aimX = clamp(p.x + Math.sin(p.yaw) * 4.0, -HALF_W, HALF_W);
      p.aimZ = clamp(p.z + Math.cos(p.yaw) * 4.0, -HALF_H, HALF_H);
    }

    // Floor modifiers
    const floor = this.getFloorTile(p.x, p.z);
    const onIce = floor === 'I' && p.hoverTimer <= 0;
    const onBoost = floor === '>' || floor === '<';
    const onRepair = floor === '+';
    if (onRepair) {
      p.empCharge = Math.min(1, p.empCharge + dt * 0.16);
      if (p.hp < p.maxHp) {
        p.repairAccum += dt;
        if (p.repairAccum >= 1.35) {
          p.repairAccum = 0;
          p.hp = Math.min(p.maxHp, p.hp + 25);
          this._addLocalPop(p, p.x, 1.0, p.z, '+25 HP', '#4ade80', 15);
          this._spawnRing(p.x, 0.12, p.z, 1.25, [0.3, 0.95, 0.55], 0.35);
          if (this._isLocalPlayer(p)) this.audio.playRepairPing();
        }
      }
      if (Math.random() < 0.28) {
        this._addSpark(p.x + randRange(-0.35, 0.35), 0.15, p.z + randRange(-0.35, 0.35), [0.3, 1, 0.55], 0.18);
      }
    } else {
      p.repairAccum = 0;
    }

    // Active Dash / Evasive Roll — 2 charges (7.5s refill each), grants brief dodge i-frames!
    if (ctrl.dash && p.dashCharges > 0 && p.dashCd <= 0) {
      p.dashCharges--;
      p.dashTimer = 0.28;
      p.dashCd = 0.35; // brief lock so holding Shift doesn't burn both charges at once!
      p.iframeTimer = Math.max(p.iframeTimer, 0.44);
      const dx = moving ? moveDirX : Math.sin(p.yaw);
      const dz = moving ? moveDirZ : Math.cos(p.yaw);
      p.vx = dx * 9.8;
      p.vz = dz * 9.8;
      this.audio.playDash();
      this._spawnRing(p.x, 0.12, p.z, 1.25, [0.22, 0.91, 1.0], 0.3);
      this.shake = Math.max(this.shake, 0.12);
    }

    // Active EMP Pulse
    if (ctrl.emp && p.empCharge >= 1) {
      this._triggerEMP(p);
    }

    // Velocity & acceleration (calm, readable tactical pace so decisions matter!)
    const inCrater = this.craters.some(cr => Math.hypot(p.x - cr.x, p.z - cr.z) < 0.72);
    const slowMult = p.slowTimer > 0 ? 0.5 : 1.0;
    const baseSpeed = 2.95 * slowMult * (p.speedBonus || 1.0) * (p.turboTimer > 0 ? 1.38 : 1.0) * (p.hoverTimer > 0 ? 1.1 : 1.0) * (inCrater && p.hoverTimer <= 0 ? 0.74 : 1.0);
    if (p.dashTimer <= 0) {
      // Crisp instant-response acceleration & braking on normal ground (drift ONLY on Arctic Ice!)
      const rate = onIce ? lerp(2.8, 8.8, p.iceGrip || 0) : (moving ? 26.0 : 28.0);
      const alpha = 1 - Math.exp(-rate * dt);
      const targetVx = moveDirX * baseSpeed;
      const targetVz = moveDirZ * baseSpeed;
      p.vx = lerp(p.vx, targetVx, alpha);
      p.vz = lerp(p.vz, targetVz, alpha);
      if (!moving && Math.hypot(p.vx, p.vz) < 0.08) { p.vx = 0; p.vz = 0; }
    } else {
      // Flaming dash afterburner trail
      this._addSpark(p.x - Math.sin(p.yaw) * 0.45, 0.22, p.z - Math.cos(p.yaw) * 0.45, [0.2, 0.9, 1.0], 0.24);
    }

    if (onBoost && Math.random() < 0.5) {
      const boostDir = floor === '>' ? 1 : -1;
      p.vx += boostDir * 5.0 * dt;
    }

    // Move with TRUE snag-free circle-sliding (never moves into an untested wall!) + auto-depenetration!
    const hover = p.hoverTimer > 0;
    const rad = Math.min(p.radius || 0.34, 0.32);
    // If somehow overlapping any solid tile/corner/tank, gently eject along the shortest open vector
    if (this.isSolidForTank(p.x, p.z, rad, hover, p)) {
      this._depenetrateTank(p, rad, hover);
    }

    const nx = p.x + p.vx * dt;
    const nz = p.z + p.vz * dt;
    if (!this.isSolidForTank(nx, p.z, rad, hover, p)) {
      p.x = nx;
    } else {
      // Only slide if the ACTUAL target position (nx, tryZ) is completely clear!
      const step = Math.max(0.04, Math.min(0.14, Math.abs(p.vx * dt) + 0.04));
      let slid = false;
      for (const sgn of [1, -1]) {
        const tryZ = p.z + sgn * step;
        if (!this.isSolidForTank(nx, tryZ, rad, hover, p)) {
          p.x = nx;
          p.z = tryZ;
          slid = true;
          break;
        }
      }
      if (!slid) p.vx = 0;
    }

    if (!this.isSolidForTank(p.x, nz, rad, hover, p)) {
      p.z = nz;
    } else {
      const step = Math.max(0.04, Math.min(0.14, Math.abs(p.vz * dt) + 0.04));
      let slid = false;
      for (const sgn of [1, -1]) {
        const tryX = p.x + sgn * step;
        if (!this.isSolidForTank(tryX, nz, rad, hover, p)) {
          p.x = tryX;
          p.z = nz;
          slid = true;
          break;
        }
      }
      if (!slid) p.vz = 0;
    }

    // Ram damage during dash or turbo!
    if (p.dashTimer > 0 || p.turboTimer > 0) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(p.x - e.x, p.z - e.z) < 0.92 && p.dashTimer > 0) {
          this._damageEnemy(e, 22, p);
          e.stunTimer = Math.max(e.stunTimer, 0.8);
        }
      }
    }

    // Teleport portals!
    if (p.portalCd <= 0 && this.portals.length >= 2) {
      for (let i = 0; i < this.portals.length; i++) {
        const pt = this.portals[i];
        if (Math.hypot(p.x - pt.x, p.z - pt.z) < 0.52) {
          const dest = this.portals[(i + 1) % this.portals.length];
          p.x = dest.x;
          p.z = dest.z;
          p.portalCd = 1.6;
          this._spawnRing(pt.x, 0.2, pt.z, 1.3, pt.color, 0.35);
          this._spawnRing(dest.x, 0.2, dest.z, 1.5, dest.color, 0.45);
          this.audio.playPortalWarp();
          break;
        }
      }
    }

    // Suspension tilt & tread scroll & dust trails (physically pitch nose UP/DOWN on sloped ramps!)
    const speed = Math.hypot(p.vx, p.vz);
    p.treadOffset += speed * dt * 1.4;
    const slopePitch = this.getSlopePitch(p.x, p.z, p.yaw);
    p.pitch = lerp(p.pitch, slopePitch + (this.camMode >= 2 ? 0 : (moving ? -0.04 : p.recoil * 0.12)), clamp(dt * 10, 0, 1));
    p.roll = 0;

    if (speed > 0.6 && Math.random() < (p.turboTimer > 0 ? 0.65 : 0.22)) {
      const bx = p.x - Math.sin(p.yaw) * 0.42 + randRange(-0.2, 0.2);
      const bz = p.z - Math.cos(p.yaw) * 0.42 + randRange(-0.2, 0.2);
      if (p.turboTimer > 0) {
        this._addSpark(bx, 0.18, bz, [1.0, 0.65, 0.15], 0.22);
      } else if (p.hoverTimer > 0) {
        this._addSpark(bx, 0.1, bz, [0.55, 0.65, 1.0], 0.18);
      } else {
        this._addSmoke(bx, 0.08, bz, 0.18, [0.75, 0.72, 0.66], 0.35);
      }
    }

    // Active Environment: Bush Stealth! Hiding in an unburnt bush breaks enemy LOS lock!
    const inBush = this.forestTiles.some(f => !f.burnt && f.burnTimer <= 0 && Math.hypot(p.x - f.x, p.z - f.z) < 0.78);
    if (p.lastShotAge === undefined) p.lastShotAge = 5;
    p.lastShotAge += dt;
    const wasStealth = !!p.stealth;
    p.stealth = inBush && p.lastShotAge > Math.max(0.45, 1.1 - (p.stealthBonus || 0) * 1.4);
    if (p.stealth && !wasStealth) {
      this._addFloatPop(p.x, 1.05, p.z, 'HIDDEN', '#4ade80', 12);
    }

    // Firing Primary & Secondary (with 3.5s Hold-to-Charge Rail Laser!)
    if (ctrl.fire && p.fireCd <= 0) {
      p.lastShotAge = 0;
      this._firePlayerWeapon(p);
    }
    const curW = WEAPONS[p.weaponIdx];
    const isLaserSel = curW && curW.id === 'laser';
    if (isLaserSel && p.ammo[p.weaponIdx] > 0 && p.altCd <= 0) {
      if (ctrl.alt) {
        // Snappier 2.5s Full Rail Charge (0s -> 0.8s -> 1.6s -> 2.5s MAX!)
        p.laserCharge = Math.min(2.5, (p.laserCharge || 0) + dt);
        const wantStage = p.laserCharge >= 1.6 ? 3 : p.laserCharge >= 0.8 ? 2 : 1;
        if ((p.laserChargeStage || 0) < wantStage) {
          p.laserChargeStage = wantStage;
          this.audio.playLaserChargeStage(wantStage, p.x, p.z);
        }
        if (Math.random() < 0.55) {
          const lfx = Math.sin(p.turretYaw), lfz = Math.cos(p.turretYaw);
          this._addSpark(p.x + lfx * 0.82, 0.56, p.z + lfz * 0.82, p.color || [0.91, 0.47, 0.98], 0.18);
        }
        if (p.laserCharge >= 2.42 && !p.laserMaxPopped) {
          p.laserMaxPopped = true;
          this.audio.playLaserChargeReady(p.x, p.z);
          this._spawnRing(p.x, 0.35, p.z, 1.85, p.color || [1.0, 0.86, 0.25], 0.42);
          this._addLocalPop(p, p.x, 1.25, p.z, '⚡ RAIL MAX CHARGE!', '#ffd166', 16);
        }
      } else if ((p.laserCharge || 0) > 0) {
        const chargeFrac = clamp((p.laserCharge || 0) / 2.5, 0, 1);
        p.laserCharge = 0;
        p.laserChargeStage = 0;
        p.laserMaxPopped = false;
        p.lastShotAge = 0;
        this._fireSecondaryWeapon(p, chargeFrac);
      }
    } else {
      if (!isLaserSel) { p.laserCharge = 0; p.laserChargeStage = 0; p.laserMaxPopped = false; }
      if (ctrl.alt && p.altCd <= 0) {
        p.lastShotAge = 0;
        this._fireSecondaryWeapon(p, 0);
      }
    }

    return speed > 0.3;
  }

  _fireSecondaryWeapon(p, chargeFrac = 0) {
    if (p.jamTimer > 0) {
      this._addFloatPop(p.x, 1.05, p.z, 'JAMMED!', '#f472b6', 14);
      if (p.fireCd <= 0) this._firePlayerWeapon(p);
      return;
    }
    const idx = p.weaponIdx;
    const w = WEAPONS[idx];
    if (!w) return;
    if (p.ammo[idx] <= 0) {
      // Keep LMB (regular cannon) and RMB (special weapon 1–4) strictly distinct!
      p.altCd = 0.45;
      if (p.id === (this.localPlayerSlot || 0)) {
        this.audio.playMenuMove();
        this._addFloatPop(p.x, 1.1, p.z, `NO ${w.name} · FIND PARCEL`, '#94a3b8', 13);
      }
      return;
    }
    p.ammo[idx]--;
    p.altCd = w.cd * (p.turboTimer > 0 ? 0.72 : 1.0);
    p.recoil = 1.0;
    // Auto-Switch on Empty: immediately switch to next armed special weapon if this slot hit 0!
    if (p.ammo[idx] <= 0) {
      for (let j = 0; j < WEAPONS.length; j++) {
        if (j !== idx && (p.ammo[j] || 0) > 0) { p.weaponIdx = j; break; }
      }
    }

    const yaw = p.turretYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const muzzleX = p.x + fx * 0.72;
    const muzzleZ = p.z + fz * 0.72;
    const pCol = p.color || [1.0, 0.8, 0.25]; // Player's chosen color tints all their weapons & ammo!
    this.shake = Math.max(this.shake, 0.16);

    if (w.id === 'spread') {
      this.audio.playShoot(3, false, muzzleX, muzzleZ);
      const speed = 11.4 + p.tier * 0.8;
      this._spawnRing(muzzleX, 0.42, muzzleZ, 0.9, pCol, 0.18);
      for (const ang of [-0.28, 0, 0.28]) {
        this._spawnBullet(muzzleX, muzzleZ, yaw + ang, speed, 12, 'player', p, {
          pierceSteel: p.tier >= 4, color: pCol, bounces: 2, dmgType: 'spread', spawnX: muzzleX, spawnZ: muzzleZ
        });
      }
      this._addSpark(muzzleX, 0.52, muzzleZ, pCol, 0.5);
    } else if (w.id === 'laser') {
      const blastStage = chargeFrac >= 0.92 ? 3 : chargeFrac >= 0.55 ? 2 : chargeFrac >= 0.15 ? 1 : 0;
      this.audio.playLaserBlast(blastStage, muzzleX, muzzleZ);
      this._fireLaser(p, muzzleX, muzzleZ, fx, fz, chargeFrac);
    } else if (w.id === 'missile') {
      this.audio.playMissile(muzzleX, muzzleZ);
      this._spawnRing(muzzleX, 0.45, muzzleZ, 0.85, pCol, 0.2);
      for (const ang of [-0.22, 0.22]) {
        this._spawnBullet(muzzleX, muzzleZ, yaw + ang, 9.8, 22, 'player', p, {
          missile: true, pierceSteel: p.tier >= 4, color: pCol, dmgType: 'missile'
        });
      }
    } else if (w.id === 'mortar') {
      this.audio.playMortarLaunch(muzzleX, muzzleZ);
      this._spawnRing(muzzleX, 0.45, muzzleZ, 1.1, pCol, 0.24);
      this.mortars.push({
        sx: muzzleX, sz: muzzleZ,
        tx: clamp(p.aimX, -HALF_W + 0.7, HALF_W - 0.7),
        tz: clamp(p.aimZ, -HALF_H + 0.7, HALF_H - 0.7),
        t: 0,
        dur: 0.95,
        team: 'player',
        owner: p,
        color: pCol
      });
    } else if (w.id === 'flame') {
      this.audio.playFlame(muzzleX, muzzleZ);
      // Upgraded Layered 3D Roaring Napalm Cone (13/hit + 6/s Burn DoT for 3.5s!)
      this._spawnRing(muzzleX, 0.42, muzzleZ, 0.95, [1.0, 0.62, 0.15], 0.18);
      for (let i = 1; i <= 7; i++) {
        const dist = 0.55 + i * 0.52;
        const spreadR = 0.18 + i * 0.08;
        const fxP = p.x + fx * dist + randRange(-spreadR, spreadR);
        const fzP = p.z + fz * dist + randRange(-spreadR, spreadR);
        const coreCol = i <= 2 ? [1.0, 0.94, 0.65] : (i <= 4 ? pCol : [1.0, 0.36, 0.06]);
        this.particles.push({
          x: fxP, y: randRange(0.24, 0.64), z: fzP,
          vx: fx * randRange(1.8, 3.6) + randRange(-0.5, 0.5),
          vy: randRange(0.5, 1.8),
          vz: fz * randRange(1.8, 3.6) + randRange(-0.5, 0.5),
          size: randRange(0.36, 0.74) * (0.7 + i * 0.08),
          color: coreCol,
          life: randRange(0.22, 0.42),
          maxLife: 0.42,
          grav: 0.4
        });
        this._igniteForestNear(fxP, fzP, 0.75);
        this._meltIceNear(fxP, fzP, 0.75);
        for (const bar of this.barrels) {
          if (bar.alive && Math.hypot(fxP - bar.x, fzP - bar.z) < 0.75) this._explodeBarrel(bar, p);
        }
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(fxP - e.x, fzP - e.z) < e.radius + 0.62) {
            e.burnTimer = 3.5; e.burnOwner = p;
            this._damageEnemy(e, 13, p, 'flame', muzzleX, muzzleZ);
          }
        }
        if (this.gameMode === 'deathmatch') {
          for (const op of this.players) {
            if (op !== p && op.alive && Math.hypot(fxP - op.x, fzP - op.z) < 0.78) {
              op.burnTimer = 3.5; op.burnOwner = p;
              this._damagePlayer(op, 12, 'flame', p);
            }
          }
        }
      }
    } else if (w.id === 'cryo') {
      this.audio.playCryo(muzzleX, muzzleZ);
      // Upgraded Cryo Shatter Stream (22 dmg + Brittle +25% Shatter + 3rd hit 1.4s Ice Crystal Freeze!)
      this._spawnRing(muzzleX, 0.42, muzzleZ, 0.9, [0.45, 0.96, 1.0], 0.2);
      let cx = muzzleX, cz = muzzleZ;
      for (let d = 0.4; d < 10.2; d += 0.42) {
        cx = p.x + fx * d;
        cz = p.z + fz * d;
        if (Math.abs(cx) > HALF_W || Math.abs(cz) > HALF_H) break;
        this._freezeWaterNear(cx, cz, 0.95);
        this._addSpark(cx, 0.45, cz, d % 0.84 < 0.42 ? [0.75, 0.98, 1.0] : pCol, 0.28);
        const [sc, sr] = this.worldToSub(cx, cz);
        if (this.getSub(sc, sr) !== SUB_EMPTY) {
          this._spawnRing(cx, 0.25, cz, 1.4, [0.55, 0.96, 1.0], 0.35);
          break;
        }
        let hitE = false;
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(cx - e.x, cz - e.z) < e.radius + 0.5) {
            e.cryoStacks = (e.cryoStacks || 0) + 1;
            e.chillTimer = 4.2;
            if (e.cryoStacks >= 3) {
              e.cryoStacks = 0;
              e.stunTimer = Math.max(e.stunTimer || 0, 1.4);
              this._addLocalPop(p, e.x, 1.35, e.z, '❄ FROZEN! 1.4s', '#38e8ff', 15);
              this._spawnRing(e.x, 0.35, e.z, 2.0, [0.45, 0.96, 1.0], 0.48);
            } else {
              this._spawnRing(e.x, 0.3, e.z, 1.3, [0.55, 0.96, 1.0], 0.3);
            }
            this._damageEnemy(e, 22, p, 'cryo', muzzleX, muzzleZ);
            hitE = true;
            break;
          }
        }
        if (!hitE && this.gameMode === 'deathmatch') {
          for (const op of this.players) {
            if (op !== p && op.alive && Math.hypot(cx - op.x, cz - op.z) < 0.78) {
              op.chillTimer = 4.0;
              op.slowTimer = Math.max(op.slowTimer || 0, 2.4);
              this._damagePlayer(op, 22, 'cryo', p);
              this._spawnRing(op.x, 0.3, op.z, 1.4, [0.55, 0.96, 1.0], 0.35);
              hitE = true;
              break;
            }
          }
        }
        if (hitE) break;
      }
    } else if (w.id === 'tesla') {
      this.audio.playTesla(muzzleX, muzzleZ);
      // Upgraded Multi-Segment Jagged Zig-Zag Lightning (26 base / 40 on water + Static Turret Slow!)
      const pushZigZag = (x1, z1, x2, z2, col) => {
        const segs = 4;
        let px = x1, pz = z1;
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        for (let k = 1; k <= segs; k++) {
          const t = k / segs;
          const jit = k < segs ? randRange(-0.42, 0.42) : 0;
          const qx = lerp(x1, x2, t) + nx * jit;
          const qz = lerp(z1, z2, t) + nz * jit;
          this.arcs.push({ x1: px, z1: pz, x2: qx, z2: qz, life: 0.32, maxLife: 0.32, color: col });
          px = qx; pz = qz;
        }
      };
      const hitSet = new Set();
      let ox = muzzleX, oz = muzzleZ;
      let chainLeft = 4;
      while (chainLeft > 0) {
        let best = null, bestD = 5.8, bestIsPlayer = false;
        for (const e of this.enemies) {
          if (!e.alive || hitSet.has(e)) continue;
          const d = Math.hypot(e.x - ox, e.z - oz);
          if (d < bestD) { bestD = d; best = e; bestIsPlayer = false; }
        }
        if (this.gameMode === 'deathmatch') {
          for (const op of this.players) {
            if (op === p || !op.alive || hitSet.has(op)) continue;
            if (this.dmVariant === 'tdm' && op.teamId === p.teamId) continue;
            const d = Math.hypot(op.x - ox, op.z - oz);
            if (d < bestD) { bestD = d; best = op; bestIsPlayer = true; }
          }
        }
        if (!best) break;
        hitSet.add(best);
        pushZigZag(ox, oz, best.x, best.z, pCol);
        this._spawnRing(best.x, 0.4, best.z, 1.15, pCol, 0.25);
        const inWater = this.getFloorTile(best.x, best.z) === 'W' || this.getFloorTile(best.x, best.z) === 'H';
        if (bestIsPlayer) {
          best.shockTimer = 1.8;
          this._damagePlayer(best, inWater ? 38 : 26, 'tesla', p);
        } else {
          this._damageEnemy(best, inWater ? 40 : 26, p, 'tesla', ox, oz);
          best.stunTimer = Math.max(best.stunTimer, best.type === 'boss' ? 0.35 : 0.75);
        }
        ox = best.x; oz = best.z;
        chainLeft--;
      }
      if (hitSet.size === 0) {
        pushZigZag(muzzleX, muzzleZ, muzzleX + fx * 4.5, muzzleZ + fz * 4.5, pCol);
      }
    } else if (w.id === 'mines') {
      this.audio.playMinePlace(p.x, p.z);
      if (this.mines.length >= 10) this.mines.shift();
      const bx = clamp(p.x - fx * 0.72, -HALF_W + 0.6, HALF_W - 0.6);
      const bz = clamp(p.z - fz * 0.72, -HALF_H + 0.6, HALF_H - 0.6);
      this.mines.push({ x: bx, z: bz, team: 'player', owner: p, life: 36, armTimer: 0.65, color: pCol });
      this._spawnRing(bx, 0.08, bz, 0.9, pCol, 0.25);
      this._spawnRing(bx, 0.08, bz, 0.85, [0.3, 0.95, 0.55], 0.35);
    }
  }

  // ===== Terrain Physics & Dynamic Event Helpers =====
  _addCrater(x, z, scale = 1.0) {
    if (this.craters.length >= 8) this.craters.shift();
    this.craters.push({ x, z, scale, life: 10.0 });
  }

  _igniteForestNear(x, z, rad = 0.85) {
    for (const f of this.forestTiles) {
      if (!f.burnt && f.burnTimer <= 0 && Math.hypot(f.x - x, f.z - z) < rad) {
        f.burnTimer = 4.6;
      }
    }
  }

  _freezeWaterNear(x, z, rad = 0.95) {
    for (const w of this.waterTiles) {
      if (Math.hypot(w.x - x, w.z - z) < rad) {
        const ex = this.frozenWater.find(fw => fw.c === w.c && fw.r === w.r);
        if (ex) ex.timer = 14;
        else {
          this.frozenWater.push({ x: w.x, z: w.z, c: w.c, r: w.r, timer: 14 });
          this._spawnRing(w.x, 0.06, w.z, 1.0, [0.5, 0.92, 1.0], 0.4);
        }
      }
    }
  }

  _meltIceNear(x, z, rad = 0.9) {
    for (let i = this.frozenWater.length - 1; i >= 0; i--) {
      const fw = this.frozenWater[i];
      if (Math.hypot(fw.x - x, fw.z - z) < rad) {
        this.frozenWater.splice(i, 1);
      }
    }
  }

  _collapseBridgeNear(x, z, rad = 1.1) {
    // Jungle Temple Ruins has 2 permanent indestructible stone temple bridges!
    if (this.theme === THEMES.jungle) return;
    for (const br of this.bridgeTiles) {
      if (br.intact && Math.hypot(br.x - x, br.z - z) < rad) {
        br.hp--;
        if (br.hp <= 0) {
          br.intact = false;
          this._spawnBlockDebris(br.x, br.z, false);
          this._addFloatPop(br.x, 0.8, br.z, 'BRIDGE OUT!', '#60a5fa', 14);
          // Active Environment: collapsing bridge drowns enemies standing on it!
          for (const e of this.enemies) {
            if (e.alive && Math.hypot(e.x - br.x, e.z - br.z) < 0.85) {
              this._addFloatPop(e.x, 1.25, e.z, 'SPLASHED!', '#38bdf8', 16);
              this._damageEnemy(e, e.type === 'boss' ? 95 : 999, null, 'mortar', br.x, br.z);
            }
          }
        }
      }
    }
  }

  _updateMines(dt) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      mn.life -= dt;
      if (mn.armTimer > 0) mn.armTimer -= dt;
      if (mn.life <= 0) {
        this.mines.splice(i, 1);
        continue;
      }
      if (mn.armTimer > 0) continue;
      if (mn.team === 'player') {
        const hit = this.enemies.find(e => e.alive && Math.hypot(e.x - mn.x, e.z - mn.z) < e.radius + 0.55);
        if (hit) {
          this._spawnExplosion(mn.x, mn.z, true);
          this._addCrater(mn.x, mn.z, 1.0);
          this.audio.playExplosion(true);
          this.shake = Math.max(this.shake, 0.4);
          for (const e of this.enemies) {
            if (e.alive && Math.hypot(e.x - mn.x, e.z - mn.z) < 2.15) {
              // MINES ARE HIGHEST SKILL TRAP DMG: 135!
              this._damageEnemy(e, 135, mn.owner, 'mine', mn.x, mn.z);
              this._addFloatPop(e.x, 1.4, e.z, 'MINE AMBUSH! -135', '#4ade80', 17);
            }
          }
          this.mines.splice(i, 1);
        }
      } else {
        const hit = this.players.find(p => p.alive && Math.hypot(p.x - mn.x, p.z - mn.z) < p.radius + 0.5);
        if (hit) {
          this._spawnExplosion(mn.x, mn.z, true);
          this.audio.playExplosion(false);
          this._damagePlayer(hit, 32, 'shell');
          this.mines.splice(i, 1);
        }
      }
    }
  }

  _updateArcs(dt) {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
  }

  _updateTerrainPhysics(dt) {
    // Burning forest spread & DoT
    for (const f of this.forestTiles) {
      if (f.burnTimer > 0) {
        f.burnTimer -= dt;
        if (Math.random() < 0.35) {
          this._addSpark(f.x + randRange(-0.35, 0.35), randRange(0.2, 0.9), f.z + randRange(-0.35, 0.35), [1.0, 0.52, 0.12], 0.28);
        }
        // Damage enemies standing inside burning forest
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x - f.x, e.z - f.z) < 0.72 && Math.random() < dt * 1.4) {
            this._damageEnemy(e, 6, null, 'flame', f.x, f.z);
          }
        }
        // Keep forest fire localized to the ignited tile (Jungle canopy regrows after 12s!)
        if (f.burnTimer <= 0) {
          f.burnt = true;
          if (this.theme === THEMES.jungle) f.regrowTimer = 12.0;
          this._addSmoke(f.x, 0.35, f.z, 0.45, [0.22, 0.2, 0.2], 0.65);
        }
      } else if (f.burnt && f.regrowTimer > 0) {
        f.regrowTimer -= dt;
        if (f.regrowTimer <= 0) {
          f.burnt = false;
          this._spawnRing(f.x, 0.15, f.z, 0.9, [0.22, 0.92, 0.38], 0.4);
        }
      }
    }
    // Living Biome Hazards update (Citadel Power Pylons, Desert Fuel Valves, Volcano Magma Vents!)
    for (const hz of this.biomeHazards) {
      if (hz.cd > 0) hz.cd = Math.max(0, hz.cd - dt);
      if (hz.kind === 'pylon' && hz.cd <= 0) {
        this._triggerBiomeHazard(hz, null);
      }
    }
    if (this.theme === THEMES.volcano && this.mode === 'playing') {
      this.volcanoVentTimer = (this.volcanoVentTimer ?? 14) - dt;
      if (this.volcanoVentTimer <= 0) {
        this.volcanoVentTimer = 18;
        for (const vx of [-2, 0, 2]) {
          this.fireZones.push({ x: vx, z: 0, r: 0.95, life: 8.0, tick: 0, color: [1.0, 0.38, 0.08], owner: null });
        }
      }
    }
    for (let fi = this.fireZones.length - 1; fi >= 0; fi--) {
      const fz = this.fireZones[fi];
      fz.life -= dt;
      if (fz.life <= 0) { this.fireZones.splice(fi, 1); continue; }
      if (Math.random() < dt * 9) {
        this._addSpark(fz.x + randRange(-0.4, 0.4), randRange(0.2, 0.7), fz.z + randRange(-0.4, 0.4), fz.color || [1.0, 0.45, 0.1], 0.32);
      }
      fz.tick = (fz.tick || 0) + dt;
      if (fz.tick >= 0.45) {
        fz.tick = 0;
        for (const pl of this.players) {
          if (pl.alive && Math.hypot(pl.x - fz.x, pl.z - fz.z) < fz.r) {
            pl.burnTimer = Math.max(pl.burnTimer || 0, 2.0);
            this._damagePlayer(pl, 8, 'flame', fz.owner || null);
          }
        }
        for (const en of this.enemies) {
          if (en.alive && Math.hypot(en.x - fz.x, en.z - fz.z) < fz.r) {
            this._damageEnemy(en, 10, fz.owner || null, 'flame');
          }
        }
      }
    }
    // Melting cryo ice bridges
    for (let i = this.frozenWater.length - 1; i >= 0; i--) {
      this.frozenWater[i].timer -= dt;
      if (this.frozenWater[i].timer <= 0) {
        this.frozenWater.splice(i, 1);
      }
    }
    // Volcanic Lava Vents
    for (let i = this.lavaVents.length - 1; i >= 0; i--) {
      const lv = this.lavaVents[i];
      lv.timer -= dt;
      if (lv.timer <= 0) {
        this._spawnExplosion(lv.x, lv.z, false);
        this._addCrater(lv.x, lv.z, 0.9);
        this._igniteForestNear(lv.x, lv.z, 1.3);
        this.audio.playExplosion(false);
        for (const p of this.players) {
          if (p.alive && Math.hypot(p.x - lv.x, p.z - lv.z) < 1.1) this._damagePlayer(p, 20, 'flame');
        }
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x - lv.x, e.z - lv.z) < 1.1) this._damageEnemy(e, 30, null, 'flame', lv.x, lv.z);
        }
        this.lavaVents.splice(i, 1);
      }
    }
  }

  _updateDynamicEvents(dt) {
    if (this.blackoutTimer > 0) this.blackoutTimer = Math.max(0, this.blackoutTimer - dt);
    if (this.gameMode === 'deathmatch') return; // Deathmatch has its own dedicated events (no distracting Campaign convoy popups!)
    this.eventTimer -= dt;
    if (this.eventTimer > 0) return;
    this.eventTimer = randRange(18, 25);

    const roll = Math.random();
    if (!this.convoySpawned && this.stageIndex >= 0 && roll < 0.45) {
      // Golden Supply Convoy crosses the upper battlefield!
      this.convoySpawned = true;
      this._spawnEnemyDirect('convoy', -HALF_W + 0.8, -CENTER_Z + 1.5, true);
      this.audio.playConvoyAlert();
      this.ui.showToast('🚚', 'GOLDEN CONVOY SPOTTED!', 'Destroy it for +1000 & bonus power-ups!', '#ffd166');
    } else if (this.theme === THEMES.volcano || roll < 0.72) {
      // Periodic Artillery Raid / Lava Vent eruption!
      const isLava = this.theme === THEMES.volcano;
      this.ui.showToast(isLava ? '🌋' : '💥', isLava ? 'LAVA ERUPTION!' : 'AIR RAID INCOMING!', 'Dodge the pulsing red blast zones!', '#ff6b6b');
      for (let k = 0; k < 3; k++) {
        this.lavaVents.push({
          x: randRange(-HALF_W + 2, HALF_W - 2),
          z: randRange(-HALF_H + 2, CENTER_Z - 2),
          timer: 2.2 + k * 0.4,
          isLava
        });
      }
    } else {
      // Dramatic short Night Blackout!
      this.blackoutTimer = 9.0;
      this.ui.showToast('🌑', 'POWER OUTAGE!', 'Rely on headlights & muzzle flashes!', '#818cf8');
    }
  }

  _firePlayerWeapon(p) {
    const yaw = p.turretYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const muzzleX = p.x + fx * 0.68;
    const muzzleZ = p.z + fz * 0.68;

    p.recoil = 1.0;
    const rateMult = (p.turboTimer > 0 ? 0.56 : 1.0) * (p.leaderBoostTimer > 0 ? 0.82 : 1.0);
    const tierCd = p.tier >= 3 ? 0.26 : p.tier === 2 ? 0.32 : 0.39;
    p.fireCd = (tierCd * rateMult) / (p.fireRateMult || 1.0);
    const pCol = p.color || [1.0, 0.85, 0.45];

    // Muzzle flash (matches player's chosen color!)
    this._addSpark(muzzleX, 0.52, muzzleZ, pCol, 0.42);
    this.shake = Math.max(this.shake, 0.07);

    // 1. LASER BEAM override!
    if (p.laserTimer > 0) {
      this.audio.playLaser(muzzleX, muzzleZ);
      this._fireLaser(p, muzzleX, muzzleZ, fx, fz);
      p.fireCd = 0.42 * rateMult;
      return;
    }

    // 2. HOMING MISSILES!
    if (p.missileTimer > 0) {
      this.audio.playMissile(muzzleX, muzzleZ);
      this._spawnBullet(muzzleX, muzzleZ, yaw, 9.2, 2 + (p.tier >= 4 ? 1 : 0), 'player', p, {
        missile: true, pierceSteel: p.tier >= 4, color: pCol
      });
      if (p.tripleTimer > 0) {
        this._spawnBullet(muzzleX, muzzleZ, yaw - 0.26, 8.8, 2, 'player', p, { missile: true, color: pCol });
        this._spawnBullet(muzzleX, muzzleZ, yaw + 0.26, 8.8, 2, 'player', p, { missile: true, color: pCol });
      }
      return;
    }

    // 3. Standard / Upgraded / Triple Volley (all tinted to player's chosen color!)
    this.audio.playShoot(p.tier, false, muzzleX, muzzleZ);
    const speed = 9.5 + p.tier * 1.4;
    const dmg = p.tier >= 4 ? 28 : p.tier >= 3 ? 22 : p.tier >= 2 ? 18 : 14;
    const pierceSteel = p.tier >= 4;
    const col = pCol;

    if (p.tripleTimer > 0) {
      for (const ang of [-0.24, 0, 0.24]) {
        this._spawnBullet(muzzleX, muzzleZ, yaw + ang, speed, dmg, 'player', p, {
          pierceSteel, color: col, bounces: 1
        });
      }
    } else if (p.tier >= 2) {
      // Twin-offset shells feel SO juicy!
      const rx = Math.cos(yaw) * 0.11;
      const rz = -Math.sin(yaw) * 0.11;
      this._spawnBullet(muzzleX + rx, muzzleZ + rz, yaw, speed, dmg, 'player', p, { pierceSteel, color: col });
      this._spawnBullet(muzzleX - rx, muzzleZ - rz, yaw, speed, dmg, 'player', p, { pierceSteel, color: col });
    } else {
      this._spawnBullet(muzzleX, muzzleZ, yaw, speed, dmg, 'player', p, { pierceSteel, color: col });
    }
  }

  _fireLaser(p, sx, sz, fx, fz, chargeFrac = 0) {
    let dist = 0;
    const step = 0.22;
    const isMax = chargeFrac >= 0.92;
    const isUncharged = chargeFrac < 0.14;
    // Pierces across the ENTIRE arena through walls, steel, enemies & rival players for multi-kills!
    const maxDist = 32.0;
    let endX = sx, endZ = sz;
    const hitEnemies = new Set();
    const hitPlayers = new Set();
    const lDmg = isMax ? 165 : isUncharged ? 18 : Math.round(28 + chargeFrac * 115);
    const beamHitPad = isMax ? 0.56 : 0.40;

    while (dist < maxDist) {
      dist += step;
      const cx = sx + fx * dist;
      const cz = sz + fz * dist;
      endX = cx; endZ = cz;
      if (Math.abs(cx) > HALF_W || Math.abs(cz) > HALF_H) break;

      // Pierce through EVERYTHING: shred bricks & concrete, pass straight through steel!
      const [sc, sr] = this.worldToSub(cx, cz);
      const cell = this.getSub(sc, sr);
      if (cell === SUB_BRICK || cell === SUB_CONCRETE || (cell === SUB_STEEL && chargeFrac >= 0.5)) {
        this._damageSubTile(sc, sr, 2, chargeFrac >= 0.5);
        this._spawnBlockDebris(cx, cz, cell === SUB_STEEL);
      }
      // Hit barrels
      for (const b of this.barrels) {
        if (b.alive && Math.hypot(cx - b.x, cz - b.z) < 0.48) {
          this._explodeBarrel(b, p);
        }
      }
      // Pierce ALL AI enemies along the beam!
      for (const e of this.enemies) {
        if (e.alive && !hitEnemies.has(e) && Math.hypot(cx - e.x, cz - e.z) < e.radius + beamHitPad) {
          hitEnemies.add(e);
          if (isMax) {
            this._addFloatPop(e.x, 1.5, e.z, `MAX RAIL! -${lDmg}`, '#ffd166', 18);
            this._spawnRing(e.x, 0.35, e.z, 2.6, p.color || [1.0, 0.86, 0.25], 0.5);
          }
          this._damageEnemy(e, lDmg, p, 'laser', sx, sz);
        }
      }
      // Pierce ALL rival Players / Bots in Deathmatch (respecting 2v2 friendly fire)!
      if (this.gameMode === 'deathmatch') {
        for (const op of this.players) {
          if (op === p || !op.alive || hitPlayers.has(op)) continue;
          if (this.dmVariant === 'tdm' && op.teamId === p.teamId) continue;
          if (Math.hypot(cx - op.x, cz - op.z) < 0.44 + beamHitPad) {
            hitPlayers.add(op);
            if (isMax) {
              this._addFloatPop(op.x, 1.5, op.z, `MAX RAIL! -${lDmg}`, '#ffd166', 18);
              this._spawnRing(op.x, 0.35, op.z, 2.4, p.color || [1.0, 0.86, 0.25], 0.5);
            }
            this._damagePlayer(op, lDmg, 'laser', p);
          }
        }
      }
    }

    const laserCol = p.color || (isMax ? [1.0, 0.88, 0.28] : [0.92, 0.38, 1.0]);
    this.lasers.push({
      x: sx, z: sz,
      yaw: Math.atan2(fx, fz),
      length: dist,
      life: isMax ? 0.55 : 0.24,
      maxLife: isMax ? 0.55 : 0.24,
      color: laserCol
    });
    this._addSpark(endX, 0.5, endZ, laserCol, isMax ? 1.0 : 0.45);
    if (isMax) {
      this.hitstop = 0.065;
      this.flashColor = '#fff4c2';
      this.flashAlpha = 0.32;
      this.shake = Math.max(this.shake, 0.68);
    } else {
      this.shake = Math.max(this.shake, 0.16);
    }
  }

  _triggerEMP(p) {
    p.empCharge = 0;
    this.audio.playEMP();
    this.shake = Math.max(this.shake, 0.45);
    this.flashColor = '#38e8ff';
    this.flashAlpha = 0.28;
    this._spawnRing(p.x, 0.25, p.z, 5.2, [0.22, 0.91, 1.0], 0.55);
    this._spawnRing(p.x, 0.45, p.z, 3.6, [0.68, 0.48, 1.0], 0.42);
    this._addFloatPop(p.x, 1.1, p.z, 'EMP BLAST!', '#38e8ff', 18);

    // Vaporize enemy bullets in radius
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.team === 'enemy' && Math.hypot(b.x - p.x, b.z - p.z) < 5.2) {
        this._addSpark(b.x, 0.5, b.z, [0.35, 0.92, 1.0], 0.35);
        this.bullets.splice(i, 1);
      }
    }
    // Stun & damage nearby enemies
    for (const e of this.enemies) {
      if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) < 4.6) {
        e.stunTimer = 4.0;
        this._damageEnemy(e, 26, p);
      }
    }
    // Trigger nearby barrels
    for (const b of this.barrels) {
      if (b.alive && Math.hypot(b.x - p.x, b.z - p.z) < 3.4) {
        this._explodeBarrel(b, p);
      }
    }
  }

  _spawnBullet(x, z, yaw, speed, dmg, team, owner, opts = {}) {
    this.bullets.push({
      x, z,
      vx: Math.sin(yaw) * speed,
      vz: Math.cos(yaw) * speed,
      yaw,
      speed,
      dmg,
      team,
      owner,
      missile: !!opts.missile,
      pierceSteel: !!opts.pierceSteel,
      bounces: opts.bounces || 0,
      dmgType: opts.dmgType || 'shell',
      noWallBreak: !!opts.noWallBreak,
      color: opts.color || (team === 'player' ? [1.0, 0.85, 0.4] : [1.0, 0.42, 0.32]),
      life: typeof opts.life === 'number' ? opts.life : (opts.missile ? 3.2 : 2.6),
      alive: true
    });
  }

  _updateEnemies(dt) {
    const frozen = this.freezeTimer > 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 4);
      if (e.portalCd > 0) e.portalCd -= dt;
      if (e.stunTimer > 0) e.stunTimer -= dt;
      if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTick = (e.burnTick || 0) + dt;
        if (Math.random() < dt * 6.5) this._addSpark(e.x + randRange(-0.25, 0.25), 0.55, e.z + randRange(-0.25, 0.25), [1.0, 0.45, 0.08], 0.24);
        if (e.burnTick >= 0.5) {
          e.burnTick -= 0.5;
          this._damageEnemy(e, 3, e.burnOwner || null, 'burn');
          if (!e.alive) continue;
        }
      }

      if (frozen || e.stunTimer > 0) continue;

      const s = e.spec;
      const chillMult = e.chillTimer > 0 ? 0.5 : 1.0;
      e.dirTimer -= dt;
      e.fireCd -= dt;

      // Enemy Dynamic Skills!
      // 1) Interceptor side-dash evade against incoming player shells
      if (e.type === 'fast') {
        e.dodgeCd = (e.dodgeCd || 0) - dt;
        if (e.dodgeCd <= 0) {
          const threat = this.bullets.find(b => b.alive && b.team === 'player' && Math.hypot(b.x - e.x, b.z - e.z) < 2.6);
          if (threat) {
            const perpX = -threat.vz, perpZ = threat.vx;
            const plen = Math.hypot(perpX, perpZ) || 1;
            const jx = e.x + (perpX / plen) * 1.1;
            const jz = e.z + (perpZ / plen) * 1.1;
            if (!this.isSolidForTank(jx, jz, e.radius, false, e)) {
              e.x = jx; e.z = jz;
              this._spawnRing(e.x, 0.2, e.z, 0.9, [1.0, 0.35, 0.45], 0.25);
              if (this.gameMode !== 'deathmatch') this._addFloatPop(e.x, 1.0, e.z, 'EVADE!', '#fb7185', 12);
              e.dodgeCd = 4.8;
            }
          }
        }
      }
      // 2) Juggernaut Overclock pulse below 50% HP
      if (e.type === 'heavy' && !e.overclocked && e.hp <= e.maxHp * 0.5) {
        e.overclocked = true;
        e.spec = { ...e.spec, speed: e.spec.speed * 1.32, fireCd: e.spec.fireCd * 0.78 };
        this._spawnRing(e.x, 0.25, e.z, 2.2, [1.0, 0.6, 0.2], 0.45);
        if (this.gameMode !== 'deathmatch') this._addFloatPop(e.x, 1.1, e.z, 'OVERCLOCK!', '#fb923c', 13);
      }
      // 3) Shieldbearer close-range bash pulse
      if (e.type === 'shielder') {
        e.bashCd = (e.bashCd || 0) - dt;
        const nearP = this._findNearestPlayer(e.x, e.z);
        if (e.bashCd <= 0 && nearP && Math.hypot(nearP.x - e.x, nearP.z - e.z) < 1.8) {
          e.bashCd = 4.5;
          this._spawnRing(e.x, 0.25, e.z, 2.1, [0.22, 0.91, 1.0], 0.35);
          nearP.slowTimer = Math.max(nearP.slowTimer || 0, 1.8);
          this._addLocalPop(nearP, e.x, 1.1, e.z, 'SHIELD BASH!', '#38e8ff', 13);
        }
      }

      // Convoy races steadily East across the arena every frame!
      if (e.type === 'convoy') {
        e.targetYaw = Math.PI * 0.5;
        e.yaw = Math.PI * 0.5;
        const cnx = e.x + s.speed * dt;
        if (!this.isSolidForTank(cnx, e.z, e.radius, false, e)) {
          e.x = cnx;
        } else {
          // Gently detour around walls instead of freezing!
          if (!this.isSolidForTank(e.x, e.z + s.speed * dt, e.radius, false, e)) e.z += s.speed * dt;
          else if (!this.isSolidForTank(e.x, e.z - s.speed * dt, e.radius, false, e)) e.z -= s.speed * dt;
          else e.x += s.speed * dt * 0.5;
        }
        e.treadOffset += s.speed * dt * 1.4;
        if (e.x > HALF_W - 0.5) e.alive = false;
        continue;
      }

      // Scared Scout backs up with a "NOPE!" when facing a towering APEX IV player tank!
      if (e.type === 'scout') {
        const scary = this.players.find(pl => pl.alive && pl.tier >= 4 && Math.hypot(pl.x - e.x, pl.z - e.z) < 4.0);
        if (scary) {
          e.targetYaw = Math.atan2(e.x - scary.x, e.z - scary.z);
          if (!e.scaredPing) {
            e.scaredPing = true;
            this._addFloatPop(e.x, 1.05, e.z, 'NOPE!', '#ff8a80', 14);
          }
        }
      }

      // Engineer repairs damaged nearby allies continuously with visible green tether arc!
      if (e.type === 'engineer') {
        e.healCd = (e.healCd || 0) - dt;
        if (e.healCd <= 0) {
          for (const ally of this.enemies) {
            if (ally !== e && ally.alive && ally.hp < ally.maxHp && Math.hypot(ally.x - e.x, ally.z - e.z) < 4.8) {
              ally.hp = Math.min(ally.maxHp, ally.hp + 18);
              this.arcs.push({ x1: e.x, z1: e.z, x2: ally.x, z2: ally.z, life: 0.45, maxLife: 0.45, color: [0.3, 1.0, 0.55] });
              this._addSpark(ally.x, 0.65, ally.z, [0.3, 1.0, 0.55], 0.35);
              e.healCd = 2.2;
              break;
            }
          }
        }
      }

      // Boss Phase 1 (Military Unit) -> Phase 2 (Transforming Robot Mech) with distinct weapons, behaviors & patterns!
      if (e.type === 'boss') {
        if (e.phase2 === undefined) { e.phase2 = false; e.specialCd = 3.8; }
        if (!e.phase2 && e.hp <= e.maxHp * 0.5) {
          e.phase2 = true;
          e.transformTimer = 1.25; // Dramatic Military Unit -> Combat Robot Mech transformation!
          e.spec.fireCd = Math.max(0.78, e.spec.fireCd * 0.78);
          e.spec.speed *= 1.16;
          e.patternStep = 0;
          e.telegraphTimer = 0;
          this.audio.playBossPhase2();
          this.shake = 0.95;
          this.flashColor = '#ffc857';
          this.flashAlpha = 0.48;
          this._spawnRing(e.x, 0.3, e.z, 5.4, [1.0, 0.82, 0.25], 0.8);
          this._spawnRing(e.x, 0.7, e.z, 3.8, [1.0, 0.28, 0.2], 0.7);
          for (let k = 0; k < 24; k++) {
            this.particles.push({ x: e.x, y: randRange(0.3, 1.5), z: e.z, vx: randRange(-3.8, 3.8), vy: randRange(1.5, 4.8), vz: randRange(-3.8, 3.8), size: randRange(0.28, 0.58), color: [1.0, 0.72, 0.18], grav: -3.2, life: 0.72, maxLife: 0.72 });
          }
          const fromLbl = e.spec.unitLabel || 'MILITARY UNIT';
          const toLbl = e.spec.mechLabel || 'COMBAT ROBOT';
          this.ui.showToast('⚡', `${e.bossName}: TRANSFORMING!`, `${fromLbl} → ${toLbl}!`, '#ffd166');
          this._addFloatPop(e.x, 1.65, e.z, `→ ${toLbl}!`, '#ffd166', 20);
          this._sayQuip('bossPhase2', true, e.spec);
        }
        if (e.transformTimer > 0) {
          e.transformTimer = Math.max(0, e.transformTimer - dt);
          continue; // Brief dramatic transformation pause!
        }
        // Rail-Destroyer / Samurai Mech telegraphed rail-beam fire!
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.yaw = lerpAngle(e.yaw, e.telegraphYaw, 1 - Math.exp(-12 * dt));
          if (e.telegraphTimer <= 0) {
            const angles = e.phase2 ? [-0.26, 0, 0.26] : [0];
            this.audio.playLaser(e.x, e.z);
            for (const off of angles) {
              const ly = e.telegraphYaw + off;
              const lfx = Math.sin(ly), lfz = Math.cos(ly);
              this.lasers.push({ x: e.x, z: e.z, yaw: ly, length: 16, life: 0.42, maxLife: 0.42, color: e.phase2 ? [0.22, 0.96, 1.0] : [0.45, 0.85, 1.0] });
              for (const pl of this.players) {
                if (!pl.alive) continue;
                const pdx = pl.x - e.x, pdz = pl.z - e.z;
                const proj = pdx * lfx + pdz * lfz;
                const perp = Math.abs(pdx * lfz - pdz * lfx);
                if (proj > 0 && proj < 16 && perp < 0.78) this._damagePlayer(pl, e.phase2 ? 32 : 26, 'shell');
              }
            }
          }
          continue;
        }
        e.specialCd -= dt;
        if (e.specialCd <= 0) {
          e.specialCd = e.phase2 ? 3.2 : 4.5;
          this._triggerBossPower(e);
        }
      }

      // Smart Enemy AI: maintain personal space (NEVER bumper-hug!) + archetype combat range!
      const nearP = this._findNearestPlayer(e.x, e.z);
      if (nearP && e.type !== 'convoy' && e.type !== 'boss') {
        const ndx = nearP.x - e.x, ndz = nearP.z - e.z;
        const ndist = Math.hypot(ndx, ndz);
        const minRange = e.type === 'sniper' ? 7.2 : e.type === 'mortar' ? 5.5 : 3.2;
        if (ndist < minRange) {
          const awayAng = Math.atan2(-ndx, -ndz) + (e.orbitDir || 1) * 0.55;
          e.targetYaw = awayAng;
          e.dirTimer = Math.max(e.dirTimer, 0.55);
        }
      }
      // Smarter Enemy AI: only lock LOS when no wall blocks the lane (stops staring into bricks!)
      const losTarget = this.players.find(pl => pl.alive && !pl.stealth && (Math.abs(pl.x - e.x) < 0.85 || Math.abs(pl.z - e.z) < 0.85) && this._hasClearLOS(e.x, e.z, pl.x, pl.z));
      if (losTarget && e.type !== 'convoy' && e.type !== 'mortar') {
        const dxL = losTarget.x - e.x, dzL = losTarget.z - e.z;
        e.targetYaw = Math.abs(dxL) > Math.abs(dzL) ? (dxL > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (dzL > 0 ? 0 : Math.PI);
        if (e.fireCd > 0.35) e.fireCd = Math.min(e.fireCd, 0.35);
      }

      // Smart path pick checking actually open lanes!
      if (e.dirTimer <= 0) {
        e.dirTimer = randRange(0.9, 1.9);
        this._pickEnemyDirection(e);
      }

      // Archetype-specific Boss Movement Behavior (Gunship & Valkyrie hover-orbit; Titan charges; Scorpion flanks!)
      const bossFlies = e.type === 'boss' && ((!e.phase2 && e.spec.unitType === 'gunship') || (e.phase2 && (e.spec.mechType === 'valkyrie' || e.spec.mechType === 'omega')));
      if (e.type === 'boss') {
        const tgtB = this._findNearestPlayer(e.x, e.z);
        if (tgtB) {
          const bdx = tgtB.x - e.x, bdz = tgtB.z - e.z;
          const bdist = Math.hypot(bdx, bdz) || 1;
          const toPlayerYaw = Math.atan2(bdx, bdz);
          if (bossFlies) {
            // Sweeping aerial orbit / strafe pass over the battlefield!
            const orbitYaw = toPlayerYaw + (e.orbitDir || 1) * (bdist > 7.5 ? 0.65 : bdist < 4.2 ? 2.1 : 1.32);
            e.targetYaw = orbitYaw;
            if (e.dirTimer <= 0) { e.dirTimer = randRange(2.4, 4.0); e.orbitDir = -(e.orbitDir || 1); }
          } else if (e.phase2 && e.spec.mechType === 'titan') {
            // Siege Titan Mech relentlessly pressures player!
            e.targetYaw = toPlayerYaw;
          } else if (e.phase2 && e.spec.mechType === 'scorpion') {
            // Scorpion Arachnid Mech scuttles diagonally to flank!
            e.targetYaw = toPlayerYaw + (e.orbitDir || 1) * 0.72;
            if (e.dirTimer <= 0) { e.dirTimer = randRange(1.4, 2.5); e.orbitDir = -(e.orbitDir || 1); }
          } else if (!e.phase2 && (e.spec.unitType === 'artillery' || e.spec.unitType === 'mlrs')) {
            // Artillery & MLRS keep mid-range standoff distance
            if (bdist < 5.5) e.targetYaw = toPlayerYaw + Math.PI;
            else if (bdist > 10.5) e.targetYaw = toPlayerYaw;
            else if (e.dirTimer <= 0) { e.dirTimer = randRange(1.6, 2.6); e.targetYaw = toPlayerYaw + (Math.random() < 0.5 ? 1.4 : -1.4); }
          }
        }
      }

      e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-10 * dt));
      const dx = Math.sin(e.targetYaw);
      const dz = Math.cos(e.targetYaw);
      const navR = e.radius * 0.84;
      const nx = e.x + dx * s.speed * chillMult * dt;
      const nz = e.z + dz * s.speed * chillMult * dt;

      if (bossFlies) {
        // Aerial Gunship / Valkyrie / Omega floats smoothly over obstacles inside the arena!
        e.x = clamp(nx, -HALF_W + 1.0, HALF_W - 1.0);
        e.z = clamp(nz, -HALF_H + 1.0, HALF_H - 1.0);
        e.stuckTime = 0;
        e.treadOffset += s.speed * dt * 1.3;
      } else if (!this.isSolidForTank(nx, nz, navR, false, e)) {
        e.x = nx;
        e.z = nz;
        e.stuckTime = 0;
        e.treadOffset += s.speed * dt * 1.3;
      } else {
        e.stuckTime = (e.stuckTime || 0) + dt;
        // Soft lane-center assist so enemies glide cleanly into 1-tile gaps instead of snagging!
        let slid = false;
        if (Math.abs(dx) > 0.5) {
          const tz = Math.round(e.z * 2) * 0.5;
          if (Math.abs(tz - e.z) < 0.48 && !this.isSolidForTank(nx, tz, navR, false, e)) {
            e.z = lerp(e.z, tz, 1 - Math.exp(-14 * dt));
            slid = true;
          }
        } else {
          const tx = Math.round(e.x * 2) * 0.5;
          if (Math.abs(tx - e.x) < 0.48 && !this.isSolidForTank(tx, nz, navR, false, e)) {
            e.x = lerp(e.x, tx, 1 - Math.exp(-14 * dt));
            slid = true;
          }
        }
        // Boss bulldozes right through brick walls when bumping into them!
        if (!slid && e.type === 'boss') {
          const [sc, sr] = this.worldToSub(e.x + dx * 0.55, e.z + dz * 0.55);
          let crushed = false;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const sub = this.getSub(sc + dc, sr + dr);
              if (sub === SUB_BRICK || sub === SUB_CONCRETE) {
                this._damageSubTile(sc + dc, sr + dr, 2, false);
                crushed = true;
              }
            }
          }
          if (crushed) {
            this.audio.playBrickHit(e.x, e.z);
            this.shake = Math.max(this.shake, 0.2);
            e.stuckTime = 0;
            slid = true;
          }
        }
        if (!slid) {
          // Aggressive unstuck: shoot blocking bricks, de-penetrate & re-pick an open lane fast!
          if (Math.random() < 0.65 && e.fireCd <= 0.4) e.fireCd = 0;
          if (e.stuckTime > 0.55) {
            this._depenetrateTank(e, navR, false);
            this._pickEnemyDirection(e, true);
            e.dirTimer = randRange(0.7, 1.3);
          }
          if (e.stuckTime > 1.35) {
            // Force perpendicular lane escape so NO enemy can ever freeze in place!
            const perp = (Math.random() < 0.5 ? 1 : -1) * Math.PI * 0.5;
            e.targetYaw = e.targetYaw + perp;
            const ex = e.x + Math.sin(e.targetYaw) * 0.28;
            const ez = e.z + Math.cos(e.targetYaw) * 0.28;
            if (!this.isSolidForTank(ex, ez, navR, false, e)) { e.x = ex; e.z = ez; }
            else this._depenetrateTank(e, navR, false);
            e.stuckTime = 0;
            e.dirTimer = 1.0;
          }
        }
      }

      // Damaged smoke trail
      if (e.hp < e.maxHp && e.maxHp >= 2 && Math.random() < 0.14) {
        this._addSmoke(e.x + randRange(-0.2, 0.2), 0.55, e.z + randRange(-0.2, 0.2), 0.24, [0.22, 0.22, 0.24], 0.48);
      }

      // Enemy firing!
      if (e.fireCd <= 0) {
        e.fireCd = s.fireCd * randRange(0.85, 1.25);
        e.recoil = 1.0;
        const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
        const mx = e.x + fx * (e.type === 'boss' ? 0.95 : 0.65);
        const mz = e.z + fz * (e.type === 'boss' ? 0.95 : 0.65);
        this.audio.playShoot(1, true, mx, mz);
        if (e.type === 'mortar') {
          // Lob an arcing mortar toward player or HQ with pulsing target ring!
          const target = this._findNearestPlayer(e.x, e.z);
          const tx = target ? target.x + randRange(-0.8, 0.8) : this.hqPos[0];
          const tz = target ? target.z + randRange(-0.8, 0.8) : this.hqPos[2];
          this.mortars.push({
            sx: mx, sz: mz,
            tx: clamp(tx, -HALF_W + 0.8, HALF_W - 0.8),
            tz: clamp(tz, -HALF_H + 0.8, HALF_H - 0.8),
            t: 0,
            dur: 1.75
          });
        } else if (e.type === 'boss') {
          // Smart Boss Aiming: leads shots ahead of moving player tanks!
          const target = this._findNearestPlayer(e.x, e.z);
          const leadX = target ? (target.x + (target.vx || 0) * 0.42) : this.hqPos[0];
          const leadZ = target ? (target.z + (target.vz || 0) * 0.42) : this.hqPos[2];
          const aimYaw = Math.atan2(leadX - e.x, leadZ - e.z);
          const uType = e.spec.unitType || 'artillery';
          const mType = e.spec.mechType || 'titan';
          if (!e.phase2) {
            // PHASE 1 MILITARY UNIT PRIMARY WEAPONS
            if (uType === 'artillery') {
              // Heavy Howitzer: arcing mortar shell + direct heavy cannonball
              this._spawnBullet(mx, mz, aimYaw, s.bulletSpeed * 0.92, (s.dmg || 22) + 6, 'enemy', e, { color: [1.0, 0.55, 0.18] });
              this.mortars.push({
                sx: mx, sz: mz,
                tx: clamp((target ? target.x : this.hqPos[0]) + randRange(-0.9, 0.9), -HALF_W + 0.8, HALF_W - 0.8),
                tz: clamp((target ? target.z : this.hqPos[2]) + randRange(-0.9, 0.9), -HALF_H + 0.8, HALF_H - 0.8),
                t: 0, dur: 1.85
              });
            } else if (uType === 'mlrs') {
              // MLRS Rocket Truck: twin homing rockets!
              for (const off of [-0.26, 0.26]) {
                this._spawnBullet(mx, mz, aimYaw + off, s.bulletSpeed * 0.82, s.dmg || 20, 'enemy', e, {
                  homing: true, color: [1.0, 0.38, 0.24]
                });
              }
            } else if (uType === 'gunship') {
              // Assault Gunship: 3-shot swept autocannon fan
              for (let k = -1; k <= 1; k++) {
                this._spawnBullet(mx, mz, aimYaw + k * 0.16, s.bulletSpeed * 1.05, Math.round((s.dmg || 20) * 0.8), 'enemy', e, {
                  color: [1.0, 0.82, 0.24]
                });
              }
            } else if (uType === 'rail') {
              // Rail-Destroyer: high-velocity twin cryo-bolts
              for (const off of [-0.08, 0.08]) {
                this._spawnBullet(mx, mz, aimYaw + off, s.bulletSpeed * 1.18, s.dmg || 22, 'enemy', e, {
                  color: [0.35, 0.92, 1.0], dmgType: 'cryo'
                });
              }
            } else {
              // EW Command Rig: 3-way electric plasma spread
              for (let k = -1; k <= 1; k++) {
                this._spawnBullet(mx, mz, aimYaw + k * 0.24, s.bulletSpeed, s.dmg || 22, 'enemy', e, {
                  color: [0.68, 0.48, 1.0]
                });
              }
            }
          } else {
            // PHASE 2 TRANSFORMED ROBOT PRIMARY WEAPONS
            if (mType === 'titan') {
              // Siege Titan Mech: twin arm siege cannons + mortar!
              for (const side of [-0.45, 0.45]) {
                const sx = e.x + Math.cos(aimYaw) * side, sz = e.z - Math.sin(aimYaw) * side;
                this._spawnBullet(sx, sz, aimYaw, s.bulletSpeed, s.dmg || 24, 'enemy', e, { color: [1.0, 0.32, 0.18] });
              }
              this._spawnBullet(mx, mz, aimYaw + 0.22, s.bulletSpeed * 0.9, s.dmg || 20, 'enemy', e, { color: [1.0, 0.62, 0.18] });
              this._spawnBullet(mx, mz, aimYaw - 0.22, s.bulletSpeed * 0.9, s.dmg || 20, 'enemy', e, { color: [1.0, 0.62, 0.18] });
            } else if (mType === 'scorpion') {
              // Scorpion Mech: 5-way venom fan + homing stinger!
              for (let k = -2; k <= 2; k++) {
                this._spawnBullet(mx, mz, aimYaw + k * 0.18, s.bulletSpeed * 0.95, Math.round((s.dmg || 20) * 0.85), 'enemy', e, {
                  color: [0.95, 0.78, 0.18]
                });
              }
            } else if (mType === 'valkyrie') {
              // Valkyrie Aero-Mech: rotating 6-way spiral burst!
              e.patternStep = (e.patternStep || 0) + 1;
              const baseAng = e.patternStep * 0.45;
              for (let a = 0; a < 6; a++) {
                this._spawnBullet(e.x, e.z, baseAng + (a / 6) * Math.PI * 2, s.bulletSpeed * 0.86, Math.round((s.dmg || 20) * 0.8), 'enemy', e, {
                  color: [1.0, 0.42, 0.18]
                });
              }
            } else if (mType === 'samurai') {
              // Rail-Blade Striker Mech: fast 3-bolt cryo-lance volley
              for (let k = -1; k <= 1; k++) {
                this._spawnBullet(mx, mz, aimYaw + k * 0.14, s.bulletSpeed * 1.15, s.dmg || 22, 'enemy', e, {
                  color: [0.28, 0.94, 1.0], dmgType: 'cryo'
                });
              }
            } else {
              // Omega Overlord Mech: quad plasma + homing orb
              for (let k = -2; k <= 2; k++) {
                this._spawnBullet(mx, mz, aimYaw + k * 0.20, s.bulletSpeed, s.dmg || 22, 'enemy', e, {
                  homing: k === 0, color: [1.0, 0.25, 0.48]
                });
              }
            }
          }
        } else if (e.type === 'sniper' && !e.aimCharge) {
          // 0.6s glowing Sniper Laser Telegraph before firing (dodge with Shift or Parry with V!)
          e.aimCharge = 0.6;
          e.fireCd = 0.62;
          this.audio.playRadioChirp();
          return;
        } else {
          e.aimCharge = 0;
          this._spawnBullet(mx, mz, e.yaw, s.bulletSpeed, s.dmg || 12, 'enemy', e, {
            color: e.type === 'sniper' ? [0.45, 0.85, 1.0] : [1.0, 0.52, 0.25]
          });
        }
      }
    }
  }

  _triggerBossPower(e) {
    const pw = e.spec.power || 'slam';
    const mType = e.spec.mechType || 'titan';
    const uType = e.spec.unitType || 'artillery';
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    const muzzleX = e.x + fx * 0.9, muzzleZ = e.z + fz * 0.9;
    const tgt = this._findNearestPlayer(e.x, e.z);
    const toTgtYaw = tgt ? Math.atan2(tgt.x - e.x, tgt.z - e.z) : e.yaw;

    // Phase 2 Robot-Specific Signature Patterns!
    if (e.phase2) {
      e.patternStep = (e.patternStep || 0) + 1;
      if (mType === 'scorpion' && e.patternStep % 2 === 0) {
        // Scorpion Mech: Tactical Blink Flank + Mine Drop!
        const [bx, bz] = this._findOpenBossSpawn();
        this._spawnRing(e.x, 0.25, e.z, 2.2, [1.0, 0.78, 0.2], 0.35);
        this.mines.push({ x: clamp(e.x, -HALF_W + 1, HALF_W - 1), z: clamp(e.z, -HALF_H + 1, HALF_H - 1), team: 'enemy', owner: e, life: 22, armTimer: 1.0 });
        e.x = bx; e.z = bz;
        this._spawnRing(e.x, 0.25, e.z, 2.6, [1.0, 0.78, 0.2], 0.45);
        this._addFloatPop(e.x, 1.3, e.z, 'SCORPION BLINK!', '#ffd166', 16);
        this.audio.playTeleport(e.x, e.z);
        return;
      }
      if (mType === 'samurai') {
        // Rail-Blade Striker Mech: Telegraphed 3-Beam Rail Fan!
        e.telegraphTimer = 0.78;
        e.telegraphYaw = toTgtYaw;
        this._addFloatPop(e.x, 1.4, e.z, 'RAIL FAN LOCK!', '#38e8ff', 16);
        this.audio.playRadioChirp();
        return;
      }
      if (mType === 'titan' && e.patternStep % 2 === 1) {
        // Siege Titan Mech: 3-Shell Meteor Carpet + Shockwave Ring!
        this.audio.playMortarLaunch(muzzleX, muzzleZ);
        this._spawnRing(e.x, 0.25, e.z, 3.6, [1.0, 0.42, 0.16], 0.55);
        for (let i = 0; i < 3; i++) {
          this.mortars.push({
            sx: e.x, sz: e.z,
            tx: clamp((tgt ? tgt.x : this.hqPos[0]) + randRange(-2.2, 2.2), -HALF_W + 1, HALF_W - 1),
            tz: clamp((tgt ? tgt.z : this.hqPos[2]) + randRange(-2.2, 2.2), -HALF_H + 1, HALF_H - 1),
            t: 0, dur: 1.65 + i * 0.28
          });
        }
        return;
      }
      if (mType === 'valkyrie') {
        // Valkyrie Aero-Mech: Dive-Bomb Napalm / Spiral Ring!
        this.audio.playFlame(muzzleX, muzzleZ);
        this._spawnRing(e.x, 0.3, e.z, 3.4, [1.0, 0.48, 0.12], 0.52);
        for (let a = 0; a < 10; a++) {
          const ang = (a / 10) * Math.PI * 2 + this.time;
          this._spawnBullet(e.x + Math.sin(ang) * 0.55, e.z + Math.cos(ang) * 0.55, ang, 4.6, 18, 'enemy', e, {
            color: [1.0, 0.45, 0.12], dmgType: 'flame', life: 0.72, noWallBreak: true
          });
        }
        if (pw === 'summon') {
          this._spawnEnemyDirect('fast', clamp(e.x - 1.5, -HALF_W + 1, HALF_W - 1), e.z, false);
        }
        return;
      }
      if (mType === 'omega') {
        // Omega Overlord Mech: Alternates between Rail Sweep, Storm Arc & Teleport Overdrive!
        if (e.patternStep % 3 === 0) {
          const [bx, bz] = this._findOpenBossSpawn();
          this._spawnRing(e.x, 0.3, e.z, 2.6, [0.95, 0.25, 0.55], 0.4);
          e.x = bx; e.z = bz;
          this._spawnRing(e.x, 0.3, e.z, 3.2, [0.95, 0.25, 0.55], 0.5);
          this._addFloatPop(e.x, 1.4, e.z, 'OMEGA WARP!', '#f472b6', 16);
          this.audio.playTeleport(e.x, e.z);
        } else if (e.patternStep % 3 === 1) {
          e.telegraphTimer = 0.75;
          e.telegraphYaw = toTgtYaw;
          this._addFloatPop(e.x, 1.4, e.z, 'OMEGA RAIL SWEEP!', '#e879f9', 16);
          this.audio.playRadioChirp();
          return;
        }
      }
    } else if (uType === 'rail') {
      // Phase 1 Rail-Destroyer: Telegraphed single sniper rail beam!
      e.telegraphTimer = 0.85;
      e.telegraphYaw = toTgtYaw;
      this._addFloatPop(e.x, 1.35, e.z, 'RAIL LOCK!', '#38e8ff', 15);
      this.audio.playRadioChirp();
      return;
    }

    if (pw === 'slam') {
      // Shockwave slam chips only immediate surrounding bricks & slows player!
      this.audio.playExplosion(true, e.x, e.z);
      this.shake = 0.5;
      this._spawnRing(e.x, 0.2, e.z, 2.8, [1.0, 0.45, 0.2], 0.5);
      const [sc, sr] = this.worldToSub(e.x, e.z);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) this._damageSubTile(sc + dc, sr + dr, 1, false);
      if (tgt && Math.hypot(tgt.x - e.x, tgt.z - e.z) < 2.8) {
        this._damagePlayer(tgt, 28, 'shell');
        tgt.slowTimer = Math.max(tgt.slowTimer || 0, 2.2);
        this._addFloatPop(tgt.x, 1.25, tgt.z, 'SLOWED!', '#facc15', 15);
      }
    } else if (pw === 'barrage' || pw === 'omega') {
      this.audio.playMortarLaunch(muzzleX, muzzleZ);
      for (let i = 0; i < (e.phase2 ? 3 : 2); i++) {
        this.mortars.push({
          sx: e.x, sz: e.z,
          tx: clamp((tgt ? tgt.x : this.hqPos[0]) + randRange(-1.8, 1.8), -HALF_W + 1, HALF_W - 1),
          tz: clamp((tgt ? tgt.z : this.hqPos[2]) + randRange(-1.8, 1.8), -HALF_H + 1, HALF_H - 1),
          t: 0, dur: 1.7 + i * 0.25
        });
      }
    } else if (pw === 'cryo') {
      this.audio.playCryo(muzzleX, muzzleZ);
      this._spawnRing(e.x, 0.25, e.z, 4.8, [0.4, 0.9, 1.0], 0.55);
      this._freezeWaterNear(e.x, e.z, 3.0);
      if (tgt && Math.hypot(tgt.x - e.x, tgt.z - e.z) < 5.2) {
        this._damagePlayer(tgt, 18, 'cryo');
      }
    } else if (pw === 'summon') {
      this.audio.playPowerupSpawn();
      this._spawnEnemyDirect('scout', clamp(e.x - 1.4, -HALF_W + 1, HALF_W - 1), e.z, false);
      if (e.phase2) this._spawnEnemyDirect('fast', clamp(e.x + 1.4, -HALF_W + 1, HALF_W - 1), e.z, false);
    } else if (pw === 'inferno') {
      // Short-range local napalm ring (~2.6 tiles max — ONLY affects immediate objects!)
      this.audio.playFlame(muzzleX, muzzleZ);
      this._spawnRing(e.x, 0.25, e.z, 2.8, [1.0, 0.42, 0.1], 0.48);
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        this._spawnBullet(e.x + Math.sin(ang) * 0.55, e.z + Math.cos(ang) * 0.55, ang, 4.4, 1, 'enemy', e, {
          color: [1.0, 0.45, 0.1],
          dmgType: 'flame',
          life: 0.48,
          noWallBreak: true
        });
      }
      this._igniteForestNear(e.x, e.z, 1.6);
    } else if (pw === 'tesla') {
      this.audio.playTesla(muzzleX, muzzleZ);
      if (tgt) {
        this.arcs.push({ x1: e.x, z1: e.z, x2: tgt.x, z2: tgt.z, life: 0.35, maxLife: 0.35, color: [0.4, 0.9, 1.0] });
        if (Math.hypot(tgt.x - e.x, tgt.z - e.z) < 8.5) {
          this._damagePlayer(tgt, 26, 'shell');
          tgt.jamTimer = 2.6;
          this._addFloatPop(tgt.x, 1.25, tgt.z, 'WEAPONS JAMMED!', '#e879f9', 15);
        }
      }
    } else if (pw === 'mines') {
      this.audio.playMinePlace(e.x, e.z);
      this.mines.push({ x: clamp(e.x - fx * 1.1, -HALF_W + 1, HALF_W - 1), z: clamp(e.z - fz * 1.1, -HALF_H + 1, HALF_H - 1), team: 'enemy', owner: e, life: 22, armTimer: 1.0 });
    } else if (pw === 'laser') {
      this.audio.playLaser(muzzleX, muzzleZ);
      this.lasers.push({ x: e.x, z: e.z, yaw: e.yaw, length: 14, life: 0.36, maxLife: 0.36, color: [0.35, 0.92, 1.0] });
      if (tgt) {
        const dx = tgt.x - e.x, dz = tgt.z - e.z;
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * fz - dz * fx);
        if (proj > 0 && proj < 14 && perp < 0.75) this._damagePlayer(tgt, 36, 'shell');
      }
    }
    if (pw === 'omega') {
      this.audio.playTesla(muzzleX, muzzleZ);
      if (tgt) { tgt.slowTimer = Math.max(tgt.slowTimer || 0, 2.2); tgt.jamTimer = Math.max(tgt.jamTimer || 0, 2.0); }
      for (let a = 0; a < 8; a++) {
        this._spawnBullet(e.x, e.z, e.yaw + (a / 8) * Math.PI * 2, 5.4, 18, 'enemy', e, { color: [1, 0.3, 0.4] });
      }
    }
  }

  _hasClearLOS(x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8) return true;
    const steps = Math.min(24, Math.ceil(dist / 0.45));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const [sc, sr] = this.worldToSub(x1 + dx * t, z1 + dz * t);
      if (this.getSub(sc, sr) !== SUB_EMPTY) return false;
    }
    return true;
  }

  _pickEnemyDirection(e, avoidCurrent = false) {
    const dirs = [0, Math.PI * 0.5, -Math.PI * 0.5, Math.PI];
    // Test which directions are actually navigable so enemies NEVER spin into walls!
    const open = dirs.filter(d => !this.isSolidForTank(e.x + Math.sin(d) * 0.45, e.z + Math.cos(d) * 0.45, e.radius, false, e));
    const pool = (avoidCurrent ? open.filter(d => Math.abs(d - e.targetYaw) > 0.1) : open);
    const candidates = pool.length ? pool : (open.length ? open : (avoidCurrent ? dirs.filter(d => Math.abs(d - e.targetYaw) > 0.1) : dirs));

    const target = (Math.random() < 0.55) ? { x: this.hqPos[0], z: this.hqPos[2] } : this._findNearestPlayer(e.x, e.z);
    if (target && Math.random() < 0.78) {
      // Score each navigable direction by how much it closes distance toward target!
      let best = candidates[0], bestScore = -1e9;
      const dx = target.x - e.x, dz = target.z - e.z;
      const len = Math.hypot(dx, dz) || 1;
      for (const d of candidates) {
        const score = (Math.sin(d) * dx + Math.cos(d) * dz) / len + randRange(-0.2, 0.2);
        if (score > bestScore) { bestScore = score; best = d; }
      }
      e.targetYaw = best;
      return;
    }
    e.targetYaw = candidates[Math.floor(Math.random() * candidates.length)];
  }

  _findNearestPlayer(x, z) {
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  _findNearestEnemy(x, z) {
    let best = null, bestD = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  _updateDrones(dt) {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.life -= dt;
      if (d.life <= 0 || !d.owner.alive) {
        this._spawnRing(d.x, 0.7, d.z, 0.6, [0.18, 0.83, 0.75], 0.3);
        this.drones.splice(i, 1);
        continue;
      }
      d.angle += dt * 2.2;
      const tx = d.owner.x + Math.cos(d.angle) * 1.15;
      const tz = d.owner.z + Math.sin(d.angle) * 1.15;
      d.x = lerp(d.x, tx, clamp(dt * 8, 0, 1));
      d.z = lerp(d.z, tz, clamp(dt * 8, 0, 1));
      d.fireCd -= dt;
      const target = this._findNearestEnemy(d.x, d.z);
      if (target) {
        d.yaw = Math.atan2(target.x - d.x, target.z - d.z);
        if (d.fireCd <= 0) {
          d.fireCd = 0.62;
          this._spawnBullet(d.x + Math.sin(d.yaw) * 0.3, d.z + Math.cos(d.yaw) * 0.3, d.yaw, 11, 1, 'player', d.owner, {
            color: [0.22, 0.94, 0.86]
          });
        }
      }
    }
  }

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0 || !b.alive) {
        this.bullets.splice(i, 1);
        continue;
      }
      if (this.freezeTimer > 0 && b.team === 'enemy') continue;

      // Homing missile tracking
      if (b.missile) {
        const tgt = this._findNearestEnemy(b.x, b.z);
        if (tgt) {
          const desired = Math.atan2(tgt.x - b.x, tgt.z - b.z);
          b.yaw = lerpAngle(b.yaw, desired, clamp(dt * 7.5, 0, 1));
          b.vx = Math.sin(b.yaw) * b.speed;
          b.vz = Math.cos(b.yaw) * b.speed;
        }
        if (Math.random() < 0.42) this._addSmoke(b.x, 0.48, b.z, 0.12, [0.9, 0.85, 0.8], 0.18);
      } else if (Math.random() < 0.18) {
        this._addSpark(b.x, 0.48, b.z, b.color, 0.085);
      }

      const nx = b.x + b.vx * dt;
      const nz = b.z + b.vz * dt;

      // Arena wall bounce / impact
      if (Math.abs(nx) >= HALF_W || Math.abs(nz) >= HALF_H) {
        if (b.bounces > 0) {
          b.bounces--;
          if (Math.abs(nx) >= HALF_W) b.vx = -b.vx;
          if (Math.abs(nz) >= HALF_H) b.vz = -b.vz;
          b.yaw = Math.atan2(b.vx, b.vz);
          this.audio.playRicochet();
        } else {
          this._addSpark(b.x, 0.48, b.z, b.color, 0.25);
          b.alive = false;
        }
        continue;
      }

      // Check Living Biome shootable hazards (Desert Fuel Valves & Citadel Power Pylons!)
      let hitHazard = false;
      for (const hz of this.biomeHazards) {
        if (hz.cd <= 0 && Math.hypot(nx - hz.x, nz - hz.z) < 0.58) {
          this._triggerBiomeHazard(hz, b.owner || null);
          b.alive = false;
          hitHazard = true;
          break;
        }
      }
      if (hitHazard) continue;

      // Check sub-tile brick / concrete (2-HP) / steel hit
      const [sc, sr] = this.worldToSub(nx, nz);
      const cell = this.getSub(sc, sr);
      if (cell !== SUB_EMPTY) {
        const hitSteel = cell === SUB_STEEL;
        if (b.noWallBreak) {
          this._addSpark(b.x, 0.45, b.z, b.color, 0.24);
          b.alive = false;
          continue;
        }
        if (!hitSteel || b.pierceSteel) {
          this._damageSubTile(sc, sr, b.dmg, b.pierceSteel);
          if (cell === SUB_BRICK) {
            if (Math.abs(b.vx) > Math.abs(b.vz)) {
              const altSR = (nz + HALF_H) * 2 - sr > 0.5 ? sr + 1 : sr - 1;
              if (this.getSub(sc, altSR) === SUB_BRICK && Math.random() < 0.65) {
                this._damageSubTile(sc, altSR, b.dmg, false);
              }
            } else {
              const altSC = (nx + HALF_W) * 2 - sc > 0.5 ? sc + 1 : sc - 1;
              if (this.getSub(altSC, sr) === SUB_BRICK && Math.random() < 0.65) {
                this._damageSubTile(altSC, sr, b.dmg, false);
              }
            }
          }
          this._spawnBlockDebris(nx, nz, hitSteel || cell === SUB_CONCRETE);
          this.audio.playBrickHit(nx, nz);
        } else {
          this.audio.playRicochet(nx, nz);
          if (b.bounces > 0) {
            b.bounces--;
            const [osc, osr] = this.worldToSub(b.x, b.z);
            if (osc !== sc) b.vx = -b.vx;
            else b.vz = -b.vz;
            b.yaw = Math.atan2(b.vx, b.vz);
            this._addSpark(b.x, 0.48, b.z, [0.9, 0.95, 1], 0.28);
            continue;
          }
          this._addSpark(nx, 0.48, nz, [1, 0.95, 0.7], 0.32);
        }
        b.alive = false;
        continue;
      }

      b.x = nx;
      b.z = nz;

      // Bullet vs Bullet clash!
      if (b.team === 'player') {
        for (const other of this.bullets) {
          if (other.alive && other.team === 'enemy' && Math.hypot(b.x - other.x, b.z - other.z) < 0.34) {
            b.alive = false;
            other.alive = false;
            this._addSpark(b.x, 0.5, b.z, [1, 0.95, 0.7], 0.32);
            break;
          }
        }
        if (!b.alive) continue;
      }

      // Destructible Yard Supply Crates -> burst bonus Scrap Bolts!
      for (const pr of this.props) {
        if (pr.alive && Math.hypot(b.x - pr.x, b.z - pr.z) < 0.48) {
          b.alive = false;
          pr.alive = false;
          this._spawnBlockDebris(pr.x, pr.z, false);
          this.audio.playBrickHit();
          this._spawnSalvage(pr.x, pr.z, 'scrap', 15);
          if (Math.random() < 0.35) this._spawnSalvage(pr.x + 0.3, pr.z, 'cells', 1);
          const q = PROP_QUIPS[Math.floor(Math.random() * PROP_QUIPS.length)];
          this._addFloatPop(pr.x, 1.0, pr.z, q, '#ffd166', 15);
          this._sayQuip('crate');
          break;
        }
      }
      if (!b.alive) continue;

      // Explosive Barrels (short-range flame tongues already dissipate at ~2.6 tiles!)
      for (const bar of this.barrels) {
        if (bar.alive && Math.hypot(b.x - bar.x, b.z - bar.z) < 0.38) {
          b.alive = false;
          this._explodeBarrel(bar, b.team === 'player' ? b.owner : null);
          break;
        }
      }
      if (!b.alive) continue;

      // Hit Eagle HQ (only enemy bullets destroy it!)
      if (this.hqAlive && Math.hypot(b.x - this.hqPos[0], b.z - this.hqPos[2]) < 0.52) {
        b.alive = false;
        if (b.team === 'enemy') {
          this.hqAlive = false;
          this._spawnExplosion(this.hqPos[0], this.hqPos[2], true);
          this.audio.playExplosion(true);
          this.shake = 0.95;
          this.flashColor = '#ff5252';
          this.flashAlpha = 0.55;
        } else {
          this.audio.playShieldPing();
          this._addSpark(b.x, 0.55, b.z, [1, 0.85, 0.3], 0.3);
        }
        continue;
      }

      // Player bullet hits Enemy
      if (b.team === 'player') {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (Math.hypot(b.x - e.x, b.z - e.z) < e.radius + 0.16) {
            b.alive = false;
            this._damageEnemy(e, b.dmg, b.owner, b.dmgType || 'shell', b.x - b.vx * 0.1, b.z - b.vz * 0.1);
            if (b.missile) this._spawnExplosion(b.x, b.z, false);
            break;
          }
        }
        // Deathmatch PvP: Player bullets hit rival Players!
        if (this.gameMode === 'deathmatch' && b.alive) {
          for (const op of this.players) {
            if (!op.alive || op === b.owner) continue;
            if (Math.hypot(b.x - op.x, b.z - op.z) < op.radius + 0.24) {
              if (op.parryTimer > 0) {
                b.owner = op;
                b.vx = -b.vx * 1.45;
                b.vz = -b.vz * 1.45;
                b.dmg = Math.round((b.dmg || 20) * 1.8);
                op.parryFlash = 0.45;
                this.audio.playShieldPing(op.x, op.z);
                this._addFloatPop(op.x, 1.2, op.z, 'PARRY! ×2', '#ffd166', 17);
                break;
              }
              b.alive = false;
              this._damagePlayer(op, b.dmg || 22, b.dmgType || 'shell', b.owner);
              break;
            }
          }
        }
        if (!b.alive) continue;
      } else {
        // Enemy bullet hits Player (check Reactive Parry first!)
        for (const p of this.players) {
          if (!p.alive) continue;
          if (Math.hypot(b.x - p.x, b.z - p.z) < p.radius + 0.22) {
            if (p.parryTimer > 0) {
              // PERFECT PARRY: reflect shell straight back at ×2 counter damage + golden flare animation!
              b.team = 'player';
              b.owner = p;
              b.vx = -b.vx * 1.45;
              b.vz = -b.vz * 1.45;
              b.dmg = Math.max(24, (b.dmg || 14) * 2);
              b.color = [0.22, 0.96, 1.0];
              p.parryFlash = 0.45;
              p.empCharge = Math.min(1, p.empCharge + 0.25);
              this.audio.playShieldPing(p.x, p.z);
              this._spawnRing(p.x, 0.4, p.z, 1.85, [1.0, 0.88, 0.3], 0.42);
              this._spawnRing(p.x, 0.4, p.z, 1.35, [0.22, 0.96, 1.0], 0.32);
              this._addFloatPop(p.x, 1.2, p.z, 'PARRY! ×2', '#ffd166', 18);
              this.shake = Math.max(this.shake, 0.22);
              break;
            }
            b.alive = false;
            this._damagePlayer(p, b.dmg || 14, b.dmgType || 'shell');
            break;
          }
        }
      }
    }
  }

  _updateMortars(dt) {
    for (let i = this.mortars.length - 1; i >= 0; i--) {
      const m = this.mortars[i];
      const isPlayer = m.team === 'player';
      if (isPlayer || this.freezeTimer <= 0) m.t += dt;
      if (m.t >= m.dur) {
        this._spawnExplosion(m.tx, m.tz, true);
        this._addCrater(m.tx, m.tz, isPlayer ? 1.15 : 0.9);
        this._collapseBridgeNear(m.tx, m.tz, 1.15);
        this._igniteForestNear(m.tx, m.tz, 1.25);
        this.audio.playExplosion(isPlayer);
        this.shake = Math.max(this.shake, isPlayer ? 0.52 : 0.35);
        // Chip nearby bricks
        const [sc, sr] = this.worldToSub(m.tx, m.tz);
        const rad = isPlayer ? 2 : 1;
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            if (Math.hypot(dc, dr) <= rad + 0.4) {
              const cell = this.getSub(sc + dc, sr + dr);
              if (cell === SUB_BRICK || (isPlayer && cell === SUB_STEEL && m.owner && m.owner.tier >= 4)) {
                this.setSub(sc + dc, sr + dr, SUB_EMPTY);
              }
            }
          }
        }
        if (isPlayer) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - m.tx, e.z - m.tz);
            if (d < 2.4) {
              // SKILL SIEGE MORTAR: 115 direct center hit, 75 outer splash!
              const mDmg = d < 1.15 ? 115 : 75;
              this._damageEnemy(e, mDmg, m.owner, 'mortar', m.tx, m.tz);
              if (d < 1.15) this._addFloatPop(e.x, 1.35, e.z, 'DIRECT HIT! -115', '#facc15', 16);
            }
          }
          for (const bar of this.barrels) {
            if (bar.alive && Math.hypot(bar.x - m.tx, bar.z - m.tz) < 2.0) {
              this._explodeBarrel(bar, m.owner);
            }
          }
        } else {
          for (const p of this.players) {
            if (p.alive && Math.hypot(p.x - m.tx, p.z - m.tz) < 1.1) {
              this._damagePlayer(p, 34, 'shell');
            }
          }
        }
        this.mortars.splice(i, 1);
      }
    }
  }

  _updateLasers(dt) {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      this.lasers[i].life -= dt;
      if (this.lasers[i].life <= 0) this.lasers.splice(i, 1);
    }
  }

  _updatePowerups(dt) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.bob += dt * 3.0;
      pu.spawnScale = lerp(pu.spawnScale, 1, clamp(dt * 8, 0, 1));
      pu.life -= dt;
      if (pu.life <= 0) {
        this.powerups.splice(i, 1);
        continue;
      }
      for (const p of this.players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - pu.x, p.z - pu.z) < 0.78) {
          this._applyPowerup(p, pu);
          this.powerups.splice(i, 1);
          break;
        }
      }
    }
  }

  _applyPowerup(p, pu) {
    const id = pu.id;
    const def = pu.def;
    this.stagePowerups++;
    this.addScore(250);
    p.empCharge = Math.min(1, p.empCharge + 0.35);
    this.audio.playPowerupPickup(id);
    this._spawnRing(pu.x, 0.25, pu.z, 2.2, def.rgb, 0.5);
    // Only display pickup messages to the player who picked it up (never clutter screen with bot/rival pickups!)
    if (this._isLocalPlayer(p)) {
      if (id !== 'health' && id !== 'armor') this._addFloatPop(pu.x, 1.0, pu.z, `${def.icon} ${def.short}`, def.color, 15);
      if (this.gameMode !== 'deathmatch') this.ui.showToast(def.icon, def.name, def.desc, def.color);
    }

    switch (id) {
      case 'health':
        p.hp = Math.min(p.maxHp, p.hp + 45);
        this._spawnRing(p.x, 0.3, p.z, 1.7, [0.29, 0.90, 0.48], 0.45);
        this._addLocalPop(p, p.x, 1.25, p.z, '+45 HP', '#4ade80', 16);
        break;
      case 'armor':
        p.armor = Math.min(p.maxArmor || 80, (p.armor || 0) + 45);
        this._spawnRing(p.x, 0.3, p.z, 1.7, [0.22, 0.74, 0.97], 0.45);
        this._addLocalPop(p, p.x, 1.25, p.z, `+45 ARMOR (${Math.round(p.armor)})`, '#38bdf8', 16);
        break;
      case 'mystery': {
        // Mystery ? Crate: rolls a surprise high-impact tactical bonus!
        const r = Math.random();
        let mTxt = '';
        if (r < 0.22) {
          p.shieldTimer = Math.max(p.shieldTimer, 10);
          mTxt = '❓ MYSTERY: SHIELD DOME!';
        } else if (r < 0.42) {
          p.turboTimer = Math.max(p.turboTimer, 10);
          mTxt = '❓ MYSTERY: TURBO OVERDRIVE!';
        } else if (r < 0.60) {
          p.armor = Math.min(p.maxArmor || 80, (p.armor || 0) + 50);
          mTxt = '❓ MYSTERY: +50 ARMOR!';
        } else if (r < 0.76) {
          p.hp = Math.min(p.maxHp, p.hp + 55);
          mTxt = '❓ MYSTERY: +55 HP SURGE!';
        } else {
          const rarePool = [['laser', 1], ['mortar', 2], ['mines', 2], ['tesla', 2]];
          const [rw, ra] = rarePool[Math.floor(Math.random() * rarePool.length)];
          const rIdx = WEAPONS.findIndex(w => w.id === rw);
          if (rIdx >= 0) {
            p.ammo[rIdx] = Math.min(WEAPONS[rIdx].maxAmmo * 2, (p.ammo[rIdx] || 0) + ra);
            if ((p.ammo[p.weaponIdx] || 0) <= 0) p.weaponIdx = rIdx;
            mTxt = `❓ MYSTERY: +${ra} ${WEAPONS[rIdx].name}!`;
          }
        }
        this._spawnRing(p.x, 0.35, p.z, 2.0, [0.98, 0.84, 0.24], 0.5);
        this._addLocalPop(p, p.x, 1.32, p.z, mTxt, '#fde047', 16);
        break;
      }
      case 'star':
        p.tier = Math.min(4, p.tier + 1);
        p.maxHp = Math.max(p.maxHp, (p.tier >= 4 ? 5 : p.tier >= 3 ? 4 : 3) * 25 + 25);
        p.hp = Math.min(p.maxHp, p.hp + 25);
        this.audio.playUpgradeFanfare(p.tier);
        this._sayQuip('upgrade');
        this._spawnRing(p.x, 0.3, p.z, 1.9, [1.0, 0.85, 0.25], 0.55);
        this._addLocalPop(p, p.x, 1.3, p.z, `MARK ${p.tier} TANK!`, '#ffe082', 17);
        break;
      case 'shield':
        p.shieldTimer = Math.max(p.shieldTimer, def.dur);
        p.hp = Math.min(p.maxHp, p.hp + 25);
        break;
      case 'freeze':
        this.freezeTimer = def.dur;
        this.flashColor = '#60a5fa';
        this.flashAlpha = 0.28;
        break;
      case 'fortress':
        this.fortressTimer = def.dur;
        this._setHqFortress(true);
        break;
      case 'nuke':
        this.flashColor = '#ff7b54';
        this.flashAlpha = 0.45;
        this.shake = 0.75;
        for (const e of this.enemies) {
          if (e.alive) this._damageEnemy(e, e.type === 'boss' ? 85 : 999, p);
        }
        break;
      case 'life':
        p.lives++;
        p.hp = p.maxHp;
        break;
      case 'triple':
        p.tripleTimer = def.dur;
        p.ammo[0] = WEAPONS[0].maxAmmo;
        p.weaponIdx = 0;
        break;
      case 'laser':
        p.laserTimer = def.dur;
        p.ammo[1] = WEAPONS[1].maxAmmo;
        p.weaponIdx = 1;
        break;
      case 'missile':
        p.missileTimer = def.dur;
        p.ammo[2] = WEAPONS[2].maxAmmo;
        p.weaponIdx = 2;
        break;
      case 'turbo':
        p.turboTimer = def.dur;
        break;
      case 'hover':
        p.hoverTimer = def.dur;
        break;
      case 'drone':
        this.drones.push({
          owner: p,
          x: p.x + 1,
          z: p.z,
          angle: Math.random() * Math.PI * 2,
          yaw: Math.PI,
          fireCd: 0.4,
          life: def.dur
        });
        break;
    }
  }

  _setHqFortress(active) {
    const val = active ? SUB_STEEL : SUB_BRICK;
    for (const [c, r] of HQ_RING_TILES) {
      this.setTileSub(c, r, val);
    }
  }

  _explodeBarrel(bar, owner) {
    if (!bar.alive) return;
    bar.alive = false;
    this._spawnExplosion(bar.x, bar.z, true);
    this.audio.playExplosion(true, bar.x, bar.z);
    this.shake = Math.max(this.shake, 0.55);
    this.hitstop = 0.03;

    // Damage enemies in radius (40 dmg!)
    for (const e of this.enemies) {
      if (e.alive && Math.hypot(e.x - bar.x, e.z - bar.z) < 2.2) {
        this._damageEnemy(e, 40, owner);
      }
    }
    // Chip bricks in radius
    const [sc, sr] = this.worldToSub(bar.x, bar.z);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        if (Math.hypot(dc, dr) <= 2.3 && this.getSub(sc + dc, sr + dr) === SUB_BRICK) {
          this.setSub(sc + dc, sr + dr, SUB_EMPTY);
        }
      }
    }
    // Chain reaction to neighboring barrels!
    for (const other of this.barrels) {
      if (other.alive && Math.hypot(other.x - bar.x, other.z - bar.z) < 2.1) {
        this._explodeBarrel(other, owner);
      }
    }
  }

  _damageEnemy(e, dmg, owner, dmgType = 'shell', fromX = null, fromZ = null) {
    if (!e.alive) return;
    const ambush = owner && owner.ambushTimer > 0;
    if (ambush) owner.ambushTimer = 0;

    // Shieldbearer blocks frontal normal shells unless Ambush Blink or Tesla/Laser/Flank!
    if (e.type === 'shielder' && dmgType === 'shell' && !ambush && fromX !== null && fromZ !== null && !e.shieldBroken) {
      const toAttX = fromX - e.x, toAttZ = fromZ - e.z;
      const len = Math.hypot(toAttX, toAttZ) || 1;
      const dot = (toAttX / len) * Math.sin(e.yaw) + (toAttZ / len) * Math.cos(e.yaw);
      if (dot > 0.42) {
        this.audio.playShieldPing(e.x, e.z);
        this._addSpark(e.x + Math.sin(e.yaw) * 0.55, 0.55, e.z + Math.cos(e.yaw) * 0.55, [0.35, 0.92, 1.0], 0.35);
        this._addLocalPop(owner, e.x, 1.0, e.z, 'BLOCKED!', '#60a5fa', 13);
        return;
      }
    }

    // Weapon-vs-Tank Counter Matrix (Weak ×2.0, Resist ×0.35) + Elemental Combos!
    const weakList = e.spec.weak || [];
    const resistList = e.spec.resist || [];
    let finalDmg = dmg * ((owner && owner.dmgMult) ? owner.dmgMult : 1.0);
    let isWeak = weakList.includes(dmgType);
    let isResist = !isWeak && resistList.includes(dmgType);
    let comboPop = null;

    if (dmgType === 'cryo') e.chillTimer = 3.5;
    if (dmgType === 'flame') e.burnTimer = 3.0;
    if (dmgType === 'tesla' && e.type === 'shielder') {
      e.shieldBroken = true;
      e.stunTimer = Math.max(e.stunTimer || 0, 1.1);
      comboPop = 'SHIELD CRACK!';
    }
    if (e.chillTimer > 0 && (dmgType === 'shell' || dmgType === 'laser' || dmgType === 'missile')) {
      finalDmg *= 2.2;
      e.chillTimer = 0;
      comboPop = 'SHATTER! ×2.2';
      isWeak = true;
    } else if (e.burnTimer > 0 && dmgType === 'cryo') {
      finalDmg *= 2.0;
      e.burnTimer = 0;
      comboPop = 'THERMAL SHOCK!';
      this._spawnRing(e.x, 0.25, e.z, 2.2, [0.9, 0.95, 1.0], 0.4);
      isWeak = true;
    } else if (isWeak) {
      finalDmg *= 1.8;
    } else if (isResist) {
      finalDmg = Math.max(0.4, dmg * 0.4);
    }
    if (e.type === 'boss' && e.phase2 && !isWeak) {
      finalDmg *= 0.8; // Armored Phase 2 — exploit weapon weaknesses & combos!
    }
    // Directional Armor / Weak-Spot Flanking Crits: hitting a tank or boss from the REAR or SIDES deals ×1.5 CRIT!
    let flankCrit = false;
    if (owner && fromX !== null && fromZ !== null && dmgType !== 'flame') {
      const toAttX = fromX - e.x, toAttZ = fromZ - e.z;
      const len = Math.hypot(toAttX, toAttZ) || 1;
      const dot = (toAttX / len) * Math.sin(e.yaw) + (toAttZ / len) * Math.cos(e.yaw);
      if (dot <= 0.45) {
        flankCrit = true;
        owner.flankCrits = (owner.flankCrits || 0) + 1;
        finalDmg *= 1.5;
        const lbl = dot < -0.45 ? 'REAR CRIT ×1.5!' : 'FLANK ×1.5!';
        if (!comboPop) comboPop = lbl;
        this._spawnRing(e.x, 0.32, e.z, 1.45, [1.0, 0.84, 0.22], 0.32);
        this._addSpark(e.x, 0.65, e.z, [1.0, 0.88, 0.28], 0.35);
      }
    }
    let highGround = false;
    if (false && this.hasElevation && owner && typeof owner.x === 'number') {
      const oY = this.getElevAt(owner.x, owner.z);
      const eY = this.getElevAt(e.x, e.z);
      if (oY > eY + 0.32) {
        finalDmg *= 1.2;
        highGround = true;
      }
    }
    if (ambush) {
      finalDmg *= 1.5;
      comboPop = comboPop || 'AMBUSH CRIT!';
    }

    // Brittle Frostbite (+25% bonus shatter damage on chilled targets!) + Hitmarker feedback!
    if ((e.chillTimer || 0) > 0 && dmgType !== 'cryo') {
      finalDmg *= 1.25;
    }
    if (this._isLocalPlayer(owner) && this.ui.flashHitmarker) {
      this.ui.flashHitmarker(isWeak || !!comboPop);
    }
    e.hp -= finalDmg;
    e.hitFlash = 1;
    const dmgTxt = `-${Math.round(finalDmg)}`;
    const ePopY = this.getElevAt(e.x, e.z);
    // Only show enemy damage/crit numbers when the LOCAL player dealt the hit!
    if (this._isLocalPlayer(owner)) {
      if (comboPop) {
        this._addFloatPop(e.x, ePopY + 1.25, e.z, `${comboPop} ${dmgTxt}`, '#38e8ff', 15);
      } else if (highGround) {
        this._addFloatPop(e.x, ePopY + 1.2, e.z, `HIGH +20% ${dmgTxt}`, '#fde047', 14);
      } else if (isWeak) {
        this._addFloatPop(e.x, ePopY + 1.1, e.z, `WEAK ${dmgTxt}`, '#ffc857', 14);
      } else if (isResist) {
        this._addFloatPop(e.x, ePopY + 1.05, e.z, `RESIST ${dmgTxt}`, '#94a3b8', 12);
        this.audio.playRicochet(e.x, e.z);
      } else {
        this._addFloatPop(e.x, ePopY + 1.05, e.z, dmgTxt, '#f8fafc', 13);
      }
    } else if (isResist) {
      this.audio.playRicochet(e.x, e.z);
    }

    if (e.hp > 0) {
      if (!isResist) this.audio.playArmorHit(e.x, e.z);
      this._addSpark(e.x, 0.55, e.z, isWeak ? [1, 0.85, 0.2] : [0.7, 0.78, 0.88], 0.35);
      return;
    }

    // Skill reward: refund +1 ammo to player's active weapon on weakness/combo kill!
    if (owner && (isWeak || comboPop || ambush)) {
      const wi = owner.weaponIdx;
      const w = WEAPONS[wi];
      if (w) {
        const maxA = Math.round(w.maxAmmo * (owner.ammoRegenMult || 1.0));
        if (owner.ammo[wi] < maxA) owner.ammo[wi]++;
      }
    }

    e.alive = false;
    this.stageKills++;
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 3.8;
    const pts = e.spec.pts * Math.max(1, this.combo);
    this.addScore(pts);
    if (owner) {
      owner.empCharge = Math.min(1, owner.empCharge + 0.16);
      owner.aiKills = (owner.aiKills || 0) + 1;
      if (e.type === 'boss') owner.bossKills = (owner.bossKills || 0) + 1;
      if (this.gameMode === 'deathmatch') {
        const otMult = this.dmOvertime ? 2 : 1;
        const dmAdd = (e.type === 'boss' ? 8 : 1) * otMult;
        owner.dmScore = (owner.dmScore || 0) + dmAdd;
        owner.streak = (owner.streak || 0) + 1;
        this._addLocalPop(owner, e.x, 1.35, e.z, `+${dmAdd} PTS${this.dmOvertime ? ' (×2 OT!)' : ''}`, '#ffd166', 16);
      }
    }

    const big = e.type === 'heavy' || e.type === 'boss';
    this._spawnExplosion(e.x, e.z, big);
    if (big) this._addCrater(e.x, e.z, e.type === 'boss' ? 1.6 : 1.0);
    this.audio.playExplosion(big, e.x, e.z);
    this.audio.playComboKill(this.combo);
    this.shake = Math.max(this.shake, big ? 0.55 : 0.25);
    this.hitstop = big ? 0.045 : 0.015;

    const label = this.combo > 1 ? `+${pts} ×${this.combo}` : `+${pts}`;
    if (this._isLocalPlayer(owner) && this.gameMode !== 'deathmatch') {
      this._addFloatPop(e.x, 0.95, e.z, label, e.bonus ? '#fff176' : '#ffd166', this.combo > 2 ? 18 : 15);
    }
    if (owner && this.ui.pushKillFeed && (e.type === 'boss' || this.gameMode === 'deathmatch')) {
      this.ui.pushKillFeed(owner.name || 'P1', e.type === 'boss' ? `👑 ${e.bossName}` : (e.spec?.name || 'AI'), e.type === 'boss' ? '💥' : '🎯');
    }
    if (this.combo >= 3) this._sayQuip('combo');

    if (e.type === 'convoy') {
      this._spawnPowerup(null, e.x - 0.5, e.z);
      this._spawnWeaponParcel(e.x + 0.5, e.z, true);
      this._spawnSalvage(e.x, e.z, 'cells', 3);
    } else if (e.type === 'boss') {
      this._spawnWeaponParcel(e.x - 0.6, e.z, true);
      this._spawnWeaponParcel(e.x + 0.6, e.z, true);
    } else if (e.bonus || Math.random() < 0.62) {
      // Slain enemies drop rarity-weighted Weapon Parcels (Laser is rarest!)
      this._spawnWeaponParcel(e.x, e.z, e.type === 'heavy');
      if (e.bonus) this._spawnPowerup(null, e.x + 0.5, e.z);
    }
    // Always award salvage resources for the Hangar Garage!
    if (this.garage) {
      this._spawnSalvage(e.x, e.z, 'scrap', Math.round((e.type === 'boss' ? 40 : e.type === 'heavy' ? 14 : 7) * (this.players[0]?.scrapMult || 1)));
      if (e.type === 'shielder' || e.type === 'engineer') {
        this._spawnSalvage(e.x + 0.3, e.z, 'cells', 1);
      } else if (e.type === 'boss') {
        this._spawnSalvage(e.x - 0.4, e.z, 'cores', 1);
        this._spawnSalvage(e.x + 0.4, e.z, 'cells', 2);
      }
    }
  }

  _spawnWeaponParcel(x, z, forceRare = false, forcedWId = null, forcedAmt = null, pickupDelay = 0) {
    if (this.weaponDrops.length >= 16) this.weaponDrops.shift();
    // Boosted rare weapon drop rates so Laser, Mortar, Mines & Tesla appear regularly every match!
    const r = Math.random();
    let wId = forcedWId || 'spread', amt = forcedAmt || 4;
    if (!forcedWId) {
      if (forceRare) {
        if (r < 0.32) { wId = 'laser'; amt = 1; }
        else if (r < 0.58) { wId = 'mortar'; amt = 2; }
        else if (r < 0.82) { wId = 'mines'; amt = 2; }
        else { wId = 'tesla'; amt = 3; }
      } else {
        if (r < 0.12) { wId = 'spread'; amt = 4; }
        else if (r < 0.24) { wId = 'flame'; amt = 6; }
        else if (r < 0.37) { wId = 'cryo'; amt = 4; }
        else if (r < 0.51) { wId = 'missile'; amt = 3; }
        else if (r < 0.64) { wId = 'tesla'; amt = 3; }
        else if (r < 0.77) { wId = 'mines'; amt = 2; }
        else if (r < 0.89) { wId = 'mortar'; amt = 2; }
        else { wId = 'laser'; amt = 1; } // 11% Rail Laser!
      }
    }
    const wIdx = WEAPONS.findIndex(w => w.id === wId);
    if (wIdx < 0) return;
    const w = WEAPONS[wIdx];
    const hex = w.color || '#ffd166';
    const rgb = [
      parseInt(hex.slice(1, 3), 16) / 255,
      parseInt(hex.slice(3, 5), 16) / 255,
      parseInt(hex.slice(5, 7), 16) / 255
    ];
    this.weaponDrops.push({
      x: clamp(x, -HALF_W + 0.8, HALF_W - 0.8),
      z: clamp(z, -HALF_H + 0.8, HALF_H - 0.8),
      weaponIdx: wIdx,
      wId,
      amt,
      name: w.name,
      icon: w.icon,
      colorHex: hex,
      rgb,
      life: 24,
      pickupDelay: pickupDelay || 0,
      bob: randRange(0, Math.PI * 2)
    });
    this._spawnRing(x, 0.12, z, 1.0, rgb, 0.38);
  }

  _triggerBiomeHazard(hz, owner) {
    if (hz.kind === 'valve') {
      hz.cd = 14.0;
      this.audio.playFlame(hz.x, hz.z);
      this._spawnRing(hz.x, 0.25, hz.z, 1.8, [1.0, 0.45, 0.1], 0.45);
      // Ignite a 6-second burning pipeline wall of fire across that lane!
      for (let k = 0; k < 5; k++) {
        const fx = clamp(hz.x + hz.dir * (k * 1.4), -HALF_W + 1, HALF_W - 1);
        this.fireZones.push({ x: fx, z: hz.z, r: 0.92, life: 6.0, tick: 0, color: [1.0, 0.48, 0.1], owner });
      }
    } else if (hz.kind === 'pylon') {
      hz.cd = 15.0;
      this.audio.playTesla(hz.x, hz.z);
      // Fire jagged high-voltage lightning between steel pillars!
      const segs = 6;
      let px = hz.x, pz = hz.z;
      for (let k = 1; k <= segs; k++) {
        const t = k / segs;
        const jit = k < segs ? randRange(-0.45, 0.45) : 0;
        const qx = lerp(hz.x, hz.tx, t);
        const qz = lerp(hz.z, hz.tz, t) + jit;
        this.arcs.push({ x1: px, z1: pz, x2: qx, z2: qz, life: 0.45, maxLife: 0.45, color: [0.28, 0.94, 1.0] });
        px = qx; pz = qz;
      }
      this._spawnRing(hz.x, 0.3, hz.z, 1.5, [0.28, 0.94, 1.0], 0.4);
      this._spawnRing(hz.tx, 0.3, hz.tz, 1.5, [0.28, 0.94, 1.0], 0.4);
      // Shock any tank caught along the beam!
      const minX = Math.min(hz.x, hz.tx) - 0.6, maxX = Math.max(hz.x, hz.tx) + 0.6;
      for (const pl of this.players) {
        if (pl.alive && pl.x >= minX && pl.x <= maxX && Math.abs(pl.z - hz.z) < 0.95) {
          pl.shockTimer = 1.6;
          this._damagePlayer(pl, 18, 'tesla', owner);
        }
      }
      for (const en of this.enemies) {
        if (en.alive && en.x >= minX && en.x <= maxX && Math.abs(en.z - hz.z) < 0.95) {
          en.stunTimer = Math.max(en.stunTimer || 0, 0.8);
          this._damageEnemy(en, 22, owner, 'tesla');
        }
      }
    }
  }

  _updateWeaponDrops(dt) {
    for (let i = this.weaponDrops.length - 1; i >= 0; i--) {
      const wd = this.weaponDrops[i];
      wd.bob += dt * 3.5;
      wd.life -= dt;
      if (wd.pickupDelay > 0) { wd.pickupDelay = Math.max(0, wd.pickupDelay - dt); continue; }
      if (wd.life <= 0) {
        this.weaponDrops.splice(i, 1);
        continue;
      }
      for (const p of this.players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - wd.x, p.z - wd.z) < 0.82) {
          const w = WEAPONS[wd.weaponIdx];
          const maxA = Math.round((w ? w.maxAmmo : 6) * 2); // Collecting same parcel stacks extra ammo!
          p.ammo[wd.weaponIdx] = Math.min(maxA, (p.ammo[wd.weaponIdx] || 0) + wd.amt);
          // Auto-equip if current weapon is empty
          if ((p.ammo[p.weaponIdx] || 0) <= 0) p.weaponIdx = wd.weaponIdx;
          if (this._isLocalPlayer(p)) {
            this.audio.playPowerupPickup();
            this._addFloatPop(wd.x, 1.15, wd.z, `+${wd.amt} ${wd.icon} ${wd.name} (${p.ammo[wd.weaponIdx]})`, wd.colorHex, 15);
          }
          this._spawnRing(wd.x, 0.2, wd.z, 1.2, wd.rgb, 0.35);
          this.weaponDrops.splice(i, 1);
          break;
        }
      }
    }
  }

  _spawnSalvage(x, z, res, amt) {
    if (this.gameMode === 'deathmatch') return; // Keep Deathmatch clean (no distracting Scrap/Gold popups!)
    this.salvage.push({ x, z, res, amt, life: 16, bob: randRange(0, Math.PI * 2) });
  }

  _updateSalvage(dt) {
    for (let i = this.salvage.length - 1; i >= 0; i--) {
      const sv = this.salvage[i];
      sv.bob += dt * 4.0;
      sv.life -= dt;
      if (sv.life <= 0) {
        this.salvage.splice(i, 1);
        continue;
      }
      const p = this._findNearestPlayer(sv.x, sv.z);
      if (p) {
        const d = Math.hypot(p.x - sv.x, p.z - sv.z);
        const pullRad = this.postBossLootTimer > 0 ? 7.5 : 3.6;
        if (d < pullRad) {
          const pull = (pullRad - d) * 3.8 + (this.postBossLootTimer > 0 ? 4.8 : 2.5);
          sv.x += ((p.x - sv.x) / (d || 1)) * pull * dt;
          sv.z += ((p.z - sv.z) / (d || 1)) * pull * dt;
        }
        if (d < 0.72) {
          if (this.garage) this.garage.addResource(sv.res, sv.amt);
          this.audio.playRepairPing();
          const col = sv.res === 'cores' ? '#ff6b6b' : sv.res === 'cells' ? '#38e8ff' : '#ffd166';
          const lbl = sv.res === 'cores' ? `+${sv.amt} CORE` : sv.res === 'cells' ? `+${sv.amt} CELL` : `+${sv.amt} SCRAP`;
          this._addFloatPop(sv.x, 0.9, sv.z, lbl, col, 13);
          this.salvage.splice(i, 1);
        }
      }
    }
  }

  _damagePlayer(p, dmgAmount = 14, dmgType = 'shell', attacker = null) {
    // Back-compat if a caller passed dmgType as 2nd arg
    if (typeof dmgAmount === 'string') { dmgType = dmgAmount; dmgAmount = dmgType === 'flame' ? 18 : dmgType === 'cryo' ? 16 : 14; }
    if (!p.alive) return;
    if (p.dashTimer > 0) {
      // Clean Dash dodge! Attack whiffs straight past!
      this._addLocalPop(p, p.x, 1.15, p.z, 'EVADED!', '#38e8ff', 14);
      this._spawnRing(p.x, 0.4, p.z, 1.0, [0.22, 0.96, 1.0], 0.22);
      return;
    }
    if (p.shieldTimer > 0 || p.iframeTimer > 0) {
      this.audio.playShieldPing();
      this._spawnRing(p.x, 0.45, p.z, 1.0, [0.22, 0.91, 1.0], 0.24);
      return;
    }
    // Enemy Fire & Ice attacks require 3 hits before dealing hull HP damage!
    if (dmgType === 'flame') {
      p.heatStacks = (p.heatStacks || 0) + 1;
      if (p.heatStacks < 3) {
        this._addSpark(p.x, 0.55, p.z, [1.0, 0.55, 0.12], 0.28);
        this._addFloatPop(p.x, 1.15, p.z, `HEAT ${p.heatStacks}/3`, '#fb923c', 13);
        this.audio.playArmorHit(p.x, p.z);
        return;
      }
      p.heatStacks = 0;
    } else if (dmgType === 'cryo') {
      p.frostStacks = (p.frostStacks || 0) + 1;
      p.slowTimer = Math.max(p.slowTimer || 0, 2.2);
      if (p.frostStacks < 3) {
        this._addSpark(p.x, 0.55, p.z, [0.45, 0.92, 1.0], 0.28);
        this._addFloatPop(p.x, 1.15, p.z, `FROST ${p.frostStacks}/3`, '#60a5fa', 13);
        this.audio.playShieldPing(p.x, p.z);
        return;
      }
      p.frostStacks = 0;
      p.stunTimer = Math.max(p.stunTimer || 0, 0.9);
      this._addFloatPop(p.x, 1.25, p.z, 'FROZEN! 0.9s', '#38e8ff', 15);
    }
    // Friendly-fire protection in 2v2 Team Deathmatch!
    if (this.gameMode === 'deathmatch' && this.dmVariant === 'tdm' && attacker && attacker !== p && attacker.teamId === p.teamId) {
      return;
    }
    // Check if victim is currently the #1 Crown Leader BEFORE updating scores!
    let topDmBefore = 0;
    for (const pl of this.players) if ((pl.dmScore || 0) > topDmBefore) topDmBefore = pl.dmScore || 0;
    const wasLeader = this.gameMode === 'deathmatch' && topDmBefore > 0 && (p.dmScore || 0) === topDmBefore;

    // True granular HP & Armor damage — Brittle Frostbite (+25%) + 5s Respawn Revenge vs #1 Leader (+20%)!
    const revMult = (wasLeader && attacker && (attacker.revengeTimer || 0) > 0) ? 1.2 : 1.0;
    let dmg = Math.max(1, Math.round(dmgAmount * revMult * ((p.chillTimer || 0) > 0 && dmgType !== 'cryo' ? 1.25 : 1.0)));
    if (this._isLocalPlayer(attacker) && this.ui.flashHitmarker) {
      this.ui.flashHitmarker(dmg >= 30);
    }
    if ((p.armor || 0) > 0) {
      const absorbed = Math.min(p.armor, dmg);
      p.armor = Math.max(0, p.armor - absorbed);
      dmg -= absorbed;
      this.audio.playShieldPing(p.x, p.z);
      this._spawnRing(p.x, 0.42, p.z, 1.2, [0.22, 0.74, 0.97], 0.28);
      if (this._isLocalPlayer(p) || this._isLocalPlayer(attacker)) {
        this._addFloatPop(p.x, 1.22, p.z, `-${Math.round(absorbed)} 🛡`, '#38bdf8', 14);
      }
      if (dmg <= 0) {
        p.iframeTimer = 0.45;
        this.shake = Math.max(this.shake, 0.16);
        return;
      }
    }
    p.hp = Math.max(0, p.hp - dmg);
    // Directional Red Edge Damage Flash for local player!
    if (p.id === (this.localPlayerSlot || 0) && attacker && typeof attacker.x === 'number' && this.ui.flashDamageDir) {
      const ddx = attacker.x - p.x, ddz = attacker.z - p.z;
      const dir = Math.abs(ddx) > Math.abs(ddz) ? (ddx > 0 ? 'right' : 'left') : (ddz > 0 ? 'bottom' : 'top');
      this.ui.flashDamageDir(dir);
    }
    if (p.hp > 0) {
      p.iframeTimer = 0.65;
      this.audio.playArmorHit();
      this._spawnRing(p.x, 0.4, p.z, 1.25, [1.0, 0.5, 0.2], 0.3);
      this._addSpark(p.x, 0.55, p.z, [1.0, 0.65, 0.25], 0.42);
      if (this._isLocalPlayer(p) || this._isLocalPlayer(attacker)) {
        this._addFloatPop(p.x, 1.05, p.z, `-${dmg} HP`, '#ff6b57', 15);
      }
      if (p.hp <= p.maxHp * 0.25) this._sayQuip('lowHp');
      this.shake = Math.max(this.shake, 0.28);
      this.flashColor = '#ff7849';
      this.flashAlpha = 0.16;
      return;
    }

    p.alive = false;
    p.deaths = (p.deaths || 0) + 1;
    if (this.gameMode === 'deathmatch') {
      const hadBounty = wasLeader || (p.streak || 0) >= 3;
      p.streak = 0;
      p.respawnTimer = 2.5;
      // Full Weapon Pinata on Kill: scatter ALL of the slain tank's carried weapons in a 2.2-tile ring (0.55s contest delay)!
      let droppedAny = false;
      const carried = [];
      for (let wi = 0; wi < WEAPONS.length; wi++) {
        if ((p.ammo[wi] || 0) > 0) {
          carried.push([WEAPONS[wi].id, Math.min(WEAPONS[wi].maxAmmo, p.ammo[wi])]);
          p.ammo[wi] = 0;
        }
      }
      carried.forEach(([wId, amt], idx) => {
        const ang = (idx / Math.max(1, carried.length)) * Math.PI * 2 + randRange(-0.25, 0.25);
        const rad = randRange(1.8, 2.5);
        this._spawnWeaponParcel(p.x + Math.cos(ang) * rad, p.z + Math.sin(ang) * rad, false, wId, amt, 0.55);
        droppedAny = true;
      });
      if (!droppedAny) this._spawnWeaponParcel(p.x - 0.5, p.z, hadBounty, null, null, 0.45);
      const dropRoll = Math.random();
      this._spawnPowerup(dropRoll < 0.34 ? 'health' : dropRoll < 0.68 ? 'armor' : 'mystery', p.x + 0.55, p.z);
      if (attacker && attacker !== p) {
        const otMult = this.dmOvertime ? 2 : 1;
        const pts = (hadBounty ? 6 : 3) * otMult;
        attacker.pvpKills = (attacker.pvpKills || 0) + 1;
        attacker.dmScore = (attacker.dmScore || 0) + pts;
        attacker.streak = (attacker.streak || 0) + 1;
        // Modest Killstreak Bounty perk (capped at +15% dmg so it never unfairly snowballs!)
        attacker.dmgMult = 1.0 + Math.min(0.15, attacker.streak * 0.05);
        // Regicide: killing the #1 Crown Leader grants a slight power-up (+25 HP, +20 Armor, 6s Overdrive)!
        if (wasLeader) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + 25);
          attacker.armor = Math.min(attacker.maxArmor || 80, (attacker.armor || 0) + 20);
          attacker.leaderBoostTimer = 6.0;
          this._spawnRing(attacker.x, 0.35, attacker.z, 2.0, [1.0, 0.88, 0.22], 0.55);
          this._addLocalPop(attacker, attacker.x, 1.55, attacker.z, '👑 LEADER SLAIN! +POWER UP', '#ffd166', 16);
        }
        this._addLocalPop(attacker, p.x, 1.4, p.z, `+${pts} PTS${hadBounty ? ' 👑 BOUNTY!' : ''}`, '#ffd166', 17);
        if (this.ui.pushKillFeed) {
          this.ui.pushKillFeed(attacker.name, p.name, hadBounty ? '👑' : '⚔');
        }
      } else {
        p.dmScore = Math.max(0, (p.dmScore || 0) - 1);
      }
    } else if (this.players.length >= 2 && this.players.some(ally => ally !== p && ally.alive)) {
      // Co-op Heroic Teammate Revive: 12s downed hull before consuming a life!
      p.downedTimer = 12.0;
      p.reviveProg = 0;
      p.lives--;
      p.respawnTimer = 1.4;
      this._addFloatPop(p.x, 1.35, p.z, 'DOWNED! DRIVE NEAR TO REVIVE!', '#4ade80', 16);
    } else {
      p.lives--;
      p.tier = Math.max(1, p.tier - 1);
      p.maxHp = Math.max(100, (p.tier >= 4 ? 5 : p.tier >= 3 ? 4 : 3) * 25);
      p.respawnTimer = 1.4;
    }
    this._spawnExplosion(p.x, p.z, true);
    this.audio.playExplosion(true);
    this.shake = 0.65;
    this.flashColor = '#ff5252';
    this.flashAlpha = 0.35;
  }

  addScore(pts) {
    this.score += pts;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('db3d_high', String(this.highScore));
    }
  }

  _triggerGameOver(reason) {
    this.mode = 'gameover';
    this.audio.updateEngine(false);
    this.audio.setMusicState(false);
    this.audio.playGameOver();
    if (this.progress && this.gameMode === 'survival') {
      this.progress.recordSurvival(this.survivalWave, this.survivalTime, this.stageKills);
    }
    this.ui.showGameOver(this, reason);
  }

  // ===== Visual FX =====
  _spawnExplosion(x, z, big = false) {
    const count = big ? 28 : 16;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = randRange(0.8, big ? 5.2 : 3.2);
      const col = Math.random() < 0.45 ? [1.0, 0.92, 0.4] : (Math.random() < 0.7 ? [1.0, 0.42, 0.1] : [0.95, 0.2, 0.1]);
      this.particles.push({
        x, y: randRange(0.2, 0.6), z,
        vx: Math.cos(a) * spd,
        vy: randRange(1.2, big ? 6.0 : 4.2),
        vz: Math.sin(a) * spd,
        size: randRange(big ? 0.45 : 0.28, big ? 0.95 : 0.55),
        color: col,
        life: randRange(0.28, big ? 0.72 : 0.48),
        maxLife: 0.65,
        grav: -5.5
      });
    }
    this._spawnRing(x, 0.14, z, big ? 2.6 : 1.5, [1.0, 0.62, 0.18], big ? 0.45 : 0.3);
    // Flying dark metal/brick debris chunks
    const dCount = big ? 12 : 6;
    for (let i = 0; i < dCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = randRange(1.8, 5.2);
      this.debris.push({
        x, y: 0.35, z,
        vx: Math.cos(a) * spd,
        vy: randRange(3.2, 6.8),
        vz: Math.sin(a) * spd,
        rx: 0, ry: 0,
        vrx: randRange(-10, 10),
        vry: randRange(-10, 10),
        scale: randRange(0.14, 0.24),
        color: i % 2 === 0 ? [0.25, 0.26, 0.28] : [0.95, 0.52, 0.18],
        life: randRange(0.6, 1.1)
      });
    }
  }

  _spawnBlockDebris(x, z, steel = false) {
    const col = steel ? [0.76, 0.82, 0.88] : [0.82, 0.36, 0.2];
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = randRange(1.2, 3.2);
      this.debris.push({
        x, y: randRange(0.2, 0.55), z,
        vx: Math.cos(a) * spd,
        vy: randRange(2.0, 4.2),
        vz: Math.sin(a) * spd,
        rx: 0, ry: 0,
        vrx: randRange(-10, 10),
        vry: randRange(-10, 10),
        scale: randRange(0.10, 0.16),
        color: col,
        life: randRange(0.26, 0.44)
      });
    }
    this._addSpark(x, 0.45, z, steel ? [0.9, 0.96, 1] : [1, 0.72, 0.45], 0.22);
  }

  _addSpark(x, y, z, color, size = 0.25) {
    this.particles.push({
      x, y, z,
      vx: randRange(-0.8, 0.8),
      vy: randRange(0.3, 1.5),
      vz: randRange(-0.8, 0.8),
      size,
      color,
      life: randRange(0.14, 0.28),
      maxLife: 0.26,
      grav: 0
    });
  }

  _addSmoke(x, y, z, size, color, life = 0.4) {
    this.particles.push({
      x, y, z,
      vx: randRange(-0.2, 0.2),
      vy: randRange(0.4, 1.0),
      vz: randRange(-0.2, 0.2),
      size,
      color,
      life,
      maxLife: life,
      grav: 0
    });
  }

  _spawnRing(x, y, z, maxScale, color, dur = 0.4) {
    this.rings.push({ x, y, z, scale: 0.2, maxScale, color, life: dur, maxLife: dur });
  }

  _isLocalPlayer(p) {
    return !!p && p.id === (this.localPlayerSlot || 0);
  }

  _addLocalPop(p, x, y, z, text, color, size = 15) {
    if (this._isLocalPlayer(p)) this._addFloatPop(x, y, z, text, color, size);
  }

  _addFloatPop(x, y, z, text, color, size = 16) {
    this.floatPops.push({ x, y, z, text, color, size, life: 1.05, maxLife: 1.05 });
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
    }
  }

  _updateDebris(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.debris.splice(i, 1);
        continue;
      }
      d.vy -= 14.0 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y < 0.08) {
        d.y = 0.08;
        d.vy = -d.vy * 0.4;
        d.vx *= 0.72;
        d.vz *= 0.72;
      }
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
    }
  }

  _updateRings(dt) {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.scale = lerp(0.25, r.maxScale, 1 - (1 - prog) * (1 - prog));
    }
  }

  _updateFloatPops(dt) {
    for (let i = this.floatPops.length - 1; i >= 0; i--) {
      const fp = this.floatPops[i];
      fp.life -= dt;
      fp.y += dt * 1.1;
      if (fp.life <= 0) this.floatPops.splice(i, 1);
    }
  }

  _updateForestFade(dt) {
    for (const f of this.forestTiles) {
      let tankUnder = false;
      for (const p of this.players) {
        if (p.alive && Math.hypot(p.x - f.x, p.z - f.z) < 0.95) tankUnder = true;
      }
      for (const e of this.enemies) {
        if (e.alive && Math.hypot(e.x - f.x, e.z - f.z) < 0.9) tankUnder = true;
      }
      f.fade = lerp(f.fade, tankUnder ? 0.36 : 0.94, clamp(dt * 8, 0, 1));
    }
  }

  // ===== Camera Rig =====
  _updateCamera(dt) {
    let wantPos, wantTarget, wantFov = 44;

    if (this.mode === 'victory_anim') {
      const p1 = this.players[0];
      const ang = (this.victoryElapsed || 0) * 0.95;
      const st = this.victoryStyle || 0;
      if (st === 1) {
        wantPos = [Math.sin(ang) * 14, 7.5, Math.cos(ang) * 14];
        wantTarget = [0, 0.7, 0];
        wantFov = 50;
      } else if (st === 2) {
        wantPos = [Math.sin(ang * 0.7) * 17, 13 + (this.victoryElapsed || 0) * 2.2, Math.cos(ang * 0.7) * 17];
        wantTarget = [0, 0.6, 0];
        wantFov = 48;
      } else if (st === 3 && p1) {
        wantPos = [p1.x + Math.sin(ang * 1.6) * 6.2, 4.2, p1.z + Math.cos(ang * 1.6) * 6.2];
        wantTarget = [p1.x, 0.6, p1.z];
        wantFov = 52;
      } else if (st === 4) {
        wantPos = [0, 21 + (this.victoryElapsed || 0) * 3.0, 12 + (this.victoryElapsed || 0) * 1.8];
        wantTarget = [0, 0, 0];
        wantFov = 46;
      } else {
        wantPos = [Math.sin(ang) * 13.5, 9.2, Math.cos(ang) * 13.5 + 2.0];
        wantTarget = [this.hqPos[0], 0.9, this.hqPos[2] - 1.2];
        wantFov = 48;
      }
    } else if (this.hangarActive && this.players[0]) {
      const p = this.players[0];
      const a = this.time * 0.55;
      wantPos = [p.x + Math.sin(a) * 3.3, 1.85, p.z + Math.cos(a) * 3.3];
      wantTarget = [p.x, 0.45, p.z];
      wantFov = 42;
    } else if (this.mode === 'title') {
      const a = this.time * 0.14;
      wantPos = [Math.sin(a) * 20.5, 13.8 + Math.sin(this.time * 0.28) * 0.7, Math.cos(a) * 20.5];
      wantTarget = [0, 0.2, 0.4];
      wantFov = 42;
    } else if (this.camMode === 0) {
      // Rock-steady overhead Top-Down view (camPos.z strictly SOUTH of camTarget.z so WASD never inverts & screen never rolls!)
      const aspect = (this.renderer.width || 1280) / Math.max(1, this.renderer.height || 720);
      const fit = Math.max(1.0, (GRID_W / GRID_H) / Math.max(0.85, aspect));
      wantPos = [0, 24.6 * fit, 1.5];
      wantTarget = [0, 0, 0.35];
      wantFov = 44;
    } else if (this.camMode === 2 && this.players[0] && this.players[0].alive) {
      // Tight, predictable, buttery-smooth 3rd-person chase camera!
      const p = this.players[0];
      const cy = p.chaseYaw !== undefined ? p.chaseYaw : p.yaw;
      this.chaseYaw = cy;
      const fx = Math.sin(cy), fz = Math.cos(cy);
      wantPos = [p.x - fx * 5.2, 3.85, p.z - fz * 5.2];
      wantTarget = [p.x + fx * 3.1, 0.42, p.z + fz * 3.1];
      wantFov = p.dashTimer > 0 || p.turboTimer > 0 ? 58 : 54;
    } else {
      // Full-screen Tactical 3D view — pulled back cleanly so single-row HUD sits outside the battlefield!
      const aspect = (this.renderer.width || 1280) / Math.max(1, this.renderer.height || 720);
      const fit = Math.max(1.0, (GRID_W / GRID_H) / Math.max(0.85, aspect));
      wantPos = [0, 21.2 * fit, 13.6 * fit];
      wantTarget = [0, 0, 0.55];
      wantFov = 44;
    }

    // Frame-rate-independent exponential camera smoothing (zero micro-jitter!)
    const camRate = this.camMode === 0 ? 10.0 : (this.camMode === 2 ? 5.6 : 6.5);
    const s = 1 - Math.exp(-camRate * dt);
    this.camPos[0] = lerp(this.camPos[0], wantPos[0], s);
    this.camPos[1] = lerp(this.camPos[1], wantPos[1], s);
    this.camPos[2] = lerp(this.camPos[2], wantPos[2], s);
    this.camTarget[0] = lerp(this.camTarget[0], wantTarget[0], s);
    this.camTarget[1] = lerp(this.camTarget[1], wantTarget[1], s);
    this.camTarget[2] = lerp(this.camTarget[2], wantTarget[2], s);
    this.camFov = lerp(this.camFov, wantFov, s);

    // Subtle, controlled micro screen shake (disabled in Top-Down view so it never rolls or bounces!)
    const sx = this.camMode === 0 ? 0 : Math.sin(this.time * 52) * this.shake * 0.24;
    const sy = this.camMode === 0 ? 0 : Math.cos(this.time * 61) * this.shake * 0.16;
    this.renderer.setCamera(
      [this.camPos[0] + sx, this.camPos[1] + sy, this.camPos[2]],
      [this.camTarget[0] + sx * 0.35, this.camTarget[1], this.camTarget[2]],
      this.camFov
    );
  }

  // ===== 3D Scene Rendering =====
  render() {
    const r = this.renderer;
    const tex = r.textures;
    const m = this._m;
    // Dramatic Power Outage dimming (headlights, lasers, fire & explosions glow bright!)
    if (this.blackoutTimer > 0) {
      r.theme.sunColor = [0.16, 0.2, 0.34];
      r.theme.hemiSky = [0.08, 0.12, 0.24];
      r.theme.hemiGround = [0.04, 0.05, 0.1];
    } else {
      r.theme.sunColor = this.theme.sunColor;
      r.theme.hemiSky = this.theme.hemiSky;
      r.theme.hemiGround = this.theme.hemiGround;
    }

    r.beginFrame();

    // Arena ground & raised pedestal slab (unique shaped floating islands + multi-level plateaus & sloped ramps!)
    if ((this.hasCutouts || this.hasElevation) && this.floorTiles && this.floorTiles.length) {
      const gTex = tex[this.theme.groundTex] || tex.ground_fortress;
      const gCol = this.theme.groundTint || [1.1, 1.1, 1.0];
      const hiCol = [Math.min(1.45, gCol[0] * 1.16), Math.min(1.45, gCol[1] * 1.16), Math.min(1.45, gCol[2] * 1.12)];
      const cliffTex = tex[this.theme.wallTex] || tex.slabSide;
      const cliffCol = this.theme.cliffTint || [0.72, 0.68, 0.62];
      for (const ft of this.floorTiles) {
        if (ft.elev === '1') {
          // Raised High-Ground Plateau!
          mat4.compose(m, ft.x, ELEV_H, ft.z, 0, 0, 0, 1.0, 1.0, 1.0);
          r.drawMesh('plane', m, { tex: gTex, uvScale: [0.22, 0.22], uvOffset: [ft.c * 0.22, ft.r * 0.22], color: hiCol, shininess: 22, spec: 0.22, rim: 0.14, castShadow: false });
          mat4.compose(m, ft.x, ELEV_H * 0.5 - 0.44, ft.z, 0, 0, 0, 1.0, ELEV_H + 0.88, 1.0);
          r.drawMesh('box', m, { tex: cliffTex, uvScale: [0.5, 0.7], color: cliffCol, shininess: 14, spec: 0.14, castShadow: true, receiveShadow: true });
        } else {
          // Ground tile (or base slab underneath ramp)
          mat4.compose(m, ft.x, 0, ft.z, 0, 0, 0, 1.0, 1.0, 1.0);
          r.drawMesh('plane', m, { tex: gTex, uvScale: [0.22, 0.22], uvOffset: [ft.c * 0.22, ft.r * 0.22], color: gCol, shininess: 18, spec: 0.18, rim: 0.06, castShadow: false });
          mat4.compose(m, ft.x, -0.45, ft.z, 0, 0, 0, 1.0, 0.88, 1.0);
          r.drawMesh('box', m, { tex: cliffTex, uvScale: [0.5, 0.5], color: cliffCol, shininess: 14, spec: 0.14, castShadow: false, receiveShadow: false });
        }
      }
      // Render crisp 3D Sloped Ramps with bright gold uphill grip chevrons!
      for (const rp of this.rampTiles) {
        const yaw = rp.dir === 'N' ? 0 : rp.dir === 'S' ? Math.PI : rp.dir === 'E' ? -Math.PI * 0.5 : Math.PI * 0.5;
        mat4.compose(m, rp.x, 0, rp.z, 0, yaw, 0, 1.0, ELEV_H, 1.0);
        r.drawMesh('rampWedge', m, { tex: cliffTex, uvScale: [0.6, 0.6], color: hiCol, shininess: 24, spec: 0.22, rim: 0.16, castShadow: true, receiveShadow: true });
        // 3 crisp golden grip slats showing exact uphill direction from any camera view!
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        for (const t of [0.22, 0.5, 0.78]) {
          const sx = rp.x + fx * (t - 0.5) * 0.85;
          const sz = rp.z + fz * (t - 0.5) * 0.85;
          const sy = t * ELEV_H + 0.025;
          mat4.compose(m, sx, sy, sz, -Math.atan2(ELEV_H, 1), yaw, 0, 0.62, 0.03, 0.08);
          r.drawMesh('box', m, { color: [1.0, 0.84, 0.25], emissive: [0.42, 0.30, 0.04], unlit: true, castShadow: false });
        }
      }
    } else {
      mat4.identity(m);
      r.drawMesh('arenaFloor', m, {
        tex: tex[this.theme.groundTex] || tex.ground_fortress,
        color: this.theme.groundTint || [1.1, 1.1, 1.0],
        shininess: 18,
        spec: 0.18,
        rim: 0.06,
        castShadow: false
      });
      r.drawMesh('arenaSlab', m, {
        tex: tex.slabSide,
        color: [0.95, 0.96, 1.0],
        shininess: 22,
        spec: 0.28,
        rim: 0.12,
        castShadow: false
      });
    }

    // Corner floodlight towers for diorama polish (29×17 full-screen perimeter)
    const corners = [[-HALF_W - 0.35, -HALF_H - 0.35], [HALF_W + 0.35, -HALF_H - 0.35], [-HALF_W - 0.35, HALF_H + 0.35], [HALF_W + 0.35, HALF_H + 0.35]];
    for (const [cx, cz] of corners) {
      const yaw = Math.atan2(-cx, -cz);
      mat4.compose(m, cx, 0, cz, 0, yaw, 0, 1, 1, 1);
      r.drawMesh('tower', m, { color: [0.28, 0.32, 0.38], shininess: 40, spec: 0.45 });
      mat4.compose(m, cx, 2.32, cz, 0, yaw, 0, 0.32, 0.18, 0.32);
      r.drawMesh('box', m, { color: this.theme.lampColor, emissive: this.theme.lampColor, unlit: true, castShadow: false });
    }

    // Special floor tiles: water, ice, boost/repair pads
    for (const w of this.waterTiles) {
      mat4.compose(m, w.x, 0.015, w.z, 0, 0, 0, 1, 1, 1);
      r.drawMesh('plane', m, {
        tex: tex.water,
        uvOffset: [this.time * 0.08, Math.sin(this.time * 0.5 + w.x) * 0.06],
        color: [0.88, 0.96, 1.0],
        shininess: 96,
        spec: 0.85,
        rim: 0.25,
        castShadow: false
      });
    }
    for (const ic of this.iceTiles) {
      mat4.compose(m, ic.x, 0.018, ic.z, 0, 0, 0, 0.99, 1, 0.99);
      r.drawMesh('plane', m, {
        tex: tex.ice,
        color: [0.95, 1, 1],
        shininess: 110,
        spec: 0.95,
        rim: 0.35,
        castShadow: false
      });
    }
    for (const pad of this.padTiles) {
      const isRepair = pad.type === '+';
      const yaw = pad.type === '>' ? -Math.PI * 0.5 : Math.PI * 0.5;
      mat4.compose(m, pad.x, this.getElevAt(pad.x, pad.z) + 0.022, pad.z, 0, isRepair ? 0 : yaw, 0, 0.96, 1, 0.96);
      r.drawMesh('plane', m, {
        tex: isRepair ? tex.repair : tex.boost,
        uvOffset: isRepair ? [0, 0] : [0, -this.time * 1.1],
        emissive: isRepair ? [0.06, 0.25, 0.1] : [0.04, 0.22, 0.28],
        shininess: 60,
        spec: 0.5,
        castShadow: false
      });
    }

    // Teleport Portals
    for (const pt of this.portals) {
      mat4.compose(m, pt.x, 0.12, pt.z, 0, this.time * 2.2, 0, 0.95, 1.4, 0.95);
      r.drawMesh('ring', m, { color: pt.color, emissive: pt.color, unlit: true, castShadow: false });
      mat4.compose(m, pt.x, 0.05, pt.z, 0, 0, 0, 0.72, 0.02, 0.72);
      r.drawMesh('sphere', m, { color: pt.color, emissive: pt.color, alpha: 0.48, unlit: true, castShadow: false });
      r.addPointLight(pt.x, 0.6, pt.z, 2.8, pt.color, 1.0);
    }

    // Sub-tile Brick, Concrete (2-HP) & Steel Walls (29×17 widescreen)
    const fortBlink = this.fortressTimer > 0 && this.fortressTimer < 3.2 && Math.floor(this.time * 8) % 2 === 0;
    for (let sr = 0; sr < SUB_H; sr++) {
      for (let sc = 0; sc < SUB_W; sc++) {
        const sIdx = sr * SUB_W + sc;
        const val = this.subGrid[sIdx];
        if (val === SUB_EMPTY) continue;
        const wx = -(HALF_W - 0.25) + sc * 0.5;
        const wz = -(HALF_H - 0.25) + sr * 0.5;
        mat4.compose(m, wx, this.getElevAt(wx, wz), wz, 0, 0, 0, 1, 1, 1);
        if (val === SUB_BRICK) {
          r.drawMesh('brickSub', m, {
            tex: tex[this.theme.wallTex] || tex.brick,
            uvScale: [0.55, 0.55],
            color: this.theme.brickTint,
            shininess: this.theme.wallTex === 'wall_ice' ? 76 : (this.theme.wallTex === 'wall_citadel' ? 58 : 22),
            spec: this.theme.wallTex === 'wall_ice' ? 0.78 : (this.theme.wallTex === 'wall_citadel' ? 0.55 : 0.18),
            rim: this.theme.wallTex === 'wall_ice' ? 0.36 : 0.16
          });
        } else if (val === SUB_CONCRETE) {
          const cracked = this.subHp[sIdx] <= 1;
          r.drawMesh('concreteSub', m, {
            tex: tex.concrete || tex.steel,
            color: cracked ? [0.68, 0.62, 0.56] : [0.88, 0.85, 0.80],
            shininess: 22,
            spec: 0.18,
            rim: 0.16
          });
        } else {
          r.drawMesh('steelSub', m, {
            tex: tex.steel,
            color: fortBlink ? [1.0, 0.85, 0.4] : [0.95, 0.98, 1.0],
            emissive: fortBlink ? [0.25, 0.18, 0.02] : [0, 0, 0],
            shininess: 72,
            spec: 0.72,
            rim: 0.28
          });
        }
      }
    }

    // Destructible Stone Bridges across water
    for (const br of this.bridgeTiles) {
      if (!br.intact) continue;
      mat4.compose(m, br.x, 0, br.z, 0, 0, 0, 1, 1, 1);
      r.drawMesh('bridge', m, {
        color: br.hp <= 1 ? [0.58, 0.44, 0.34] : [0.72, 0.64, 0.52],
        shininess: 18,
        spec: 0.15,
        rim: 0.12
      });
    }

    // Cryo-frozen Water -> Ice Bridges!
    for (const fw of this.frozenWater) {
      const blink = fw.timer < 3.0 && Math.floor(this.time * 8) % 2 === 0;
      mat4.compose(m, fw.x, 0.035, fw.z, 0, 0, 0, 0.98, 1, 0.98);
      r.drawMesh('plane', m, {
        tex: tex.ice,
        color: blink ? [0.6, 0.86, 1.0] : [0.88, 0.98, 1.0],
        emissive: [0.08, 0.25, 0.36],
        shininess: 110,
        spec: 0.95,
        castShadow: false
      });
    }

    // Scorched Blast Craters (capped to 8 & fade out after 10s so floor stays clean!)
    for (let ci = this.craters.length - 1; ci >= 0; ci--) {
      const cr = this.craters[ci];
      if (cr.life !== undefined) {
        cr.life -= 0.016;
        if (cr.life <= 0) { this.craters.splice(ci, 1); continue; }
      }
      const cAlpha = cr.life !== undefined ? clamp(cr.life / 2.5, 0, 0.72) : 0.72;
      mat4.compose(m, cr.x, 0.008, cr.z, 0, 0, 0, cr.scale * 0.85, 1, cr.scale * 0.85);
      r.drawMesh('crater', m, { color: [0.16, 0.13, 0.11], alpha: cAlpha, shininess: 6, spec: 0.05, castShadow: false });
    }

    // Volcanic Lava Vents / Air Raid Warning Zones
    for (const lv of this.lavaVents) {
      const pulse = 0.85 + Math.sin(this.time * 16) * 0.2;
      mat4.compose(m, lv.x, 0.05, lv.z, 0, this.time * 4, 0, pulse * 1.45, 0.5, pulse * 1.45);
      r.drawMesh('ring', m, { color: [1.0, 0.25, 0.12], emissive: [1.0, 0.2, 0.08], alpha: 0.85, unlit: true, castShadow: false });
    }

    // Proximity Landmines (tinted to owner player's chosen color + stealth pulsing tripwire ring!)
    for (const mn of this.mines) {
      const armed = mn.armTimer <= 0;
      const blink = armed && Math.floor(this.time * 6) % 2 === 0;
      const mCol = mn.color || (mn.team === 'player' ? [0.2, 0.95, 0.45] : [1.0, 0.2, 0.18]);
      mat4.compose(m, mn.x, 0, mn.z, 0, 0, 0, 1, 1, 1);
      r.drawMesh('mine', m, {
        color: [mCol[0] * 0.45, mCol[1] * 0.45, mCol[2] * 0.45],
        emissive: blink ? mCol : [mCol[0] * 0.18, mCol[1] * 0.18, mCol[2] * 0.18],
        shininess: 50
      });
      if (armed) {
        const pulse = 0.72 + Math.sin(this.time * 6) * 0.12;
        mat4.compose(m, mn.x, 0.04, mn.z, 0, this.time * 2.5, 0, pulse, 0.35, pulse);
        r.drawMesh('ring', m, { color: mCol, emissive: mCol, alpha: blink ? 0.52 : 0.22, unlit: true, castShadow: false });
      }
    }
    // King of the Hill Capture Zone Ring!
    if (this.gameMode === 'deathmatch' && this.dmVariant === 'koth' && this.kothZone) {
      const kz = this.kothZone;
      const pulse = kz.r * (0.95 + Math.sin(this.time * 4.5) * 0.05);
      mat4.compose(m, kz.x, 0.07, kz.z, 0, this.time * 1.4, 0, pulse, 0.5, pulse);
      r.drawMesh('ring', m, { color: [0.22, 0.96, 0.72], emissive: [0.16, 0.85, 0.58], alpha: 0.85, unlit: true, castShadow: false });
    }

    // Arc Tesla Lightning Bolts
    for (const arc of this.arcs) {
      const a = clamp(arc.life / arc.maxLife, 0, 1);
      const dx = arc.x2 - arc.x1, dz = arc.z2 - arc.z1;
      const len = Math.hypot(dx, dz) || 0.1;
      mat4.compose(m, arc.x1, 0.55, arc.z1, 0, Math.atan2(dx, dz), 0, 0.55 * a, 0.55 * a, len);
      r.drawMesh('beam', m, { color: [0.92, 0.88, 1.0], emissive: arc.color, alpha: a, unlit: true, castShadow: false });
    }

    // Explosive Fuel Barrels (uses sculpted CC0 Red Oil Drum GLB when loaded!)
    const hasGlbBarrel = r.hasMesh('glb_red_barrel');
    for (const bar of this.barrels) {
      if (!bar.alive) continue;
      const by = this.getElevAt(bar.x, bar.z);
      if (hasGlbBarrel) {
        mat4.compose(m, bar.x, by, bar.z, 0, 0.35, 0, 1.05, 1.05, 1.05);
        r.drawMesh('glb_red_barrel', m, {
          color: [1.0, 0.96, 0.94],
          emissive: [0.1, 0.02, 0.01],
          shininess: 60,
          spec: 0.65,
          rim: 0.36
        });
      } else {
        mat4.compose(m, bar.x, by, bar.z, 0, 0, 0, 1, 1, 1);
        r.drawMesh('barrel', m, {
          color: [0.88, 0.18, 0.16],
          emissive: [0.12, 0.02, 0.01],
          shininess: 64,
          spec: 0.65,
          rim: 0.32
        });
        mat4.compose(m, bar.x, by + 0.34, bar.z, 0, 0, 0, 0.55, 0.42, 0.55);
        r.drawMesh('ring', m, { color: [1.0, 0.84, 0.12], emissive: [0.18, 0.12, 0], shininess: 48 });
      }
    }

    // Vast surrounding Biome Ground & Moat (NO empty/gray void around the map!)
    const outerGroundTint = this.theme === THEMES.desert ? [0.92, 0.74, 0.5] :
                            this.theme === THEMES.arctic ? [0.76, 0.88, 1.0] :
                            this.theme === THEMES.jungle ? [0.36, 0.58, 0.34] :
                            this.theme === THEMES.volcano ? [0.32, 0.22, 0.2] :
                            this.theme === THEMES.citadel ? [0.32, 0.36, 0.44] :
                            [0.48, 0.64, 0.42];
    mat4.identity(m);
    r.drawMesh('outerGround', m, {
      tex: tex[this.theme.groundTex] || tex.ground_fortress,
      color: outerGroundTint,
      shininess: 8,
      spec: 0.06,
      rim: 0.02,
      castShadow: false,
      receiveShadow: false
    });

    // Biome moat framing the 17×17 island (molten lava / glacial ice / deep water!)
    const moatCol = this.theme === THEMES.volcano ? [1.0, 0.36, 0.08] :
                    this.theme === THEMES.arctic ? [0.36, 0.72, 0.98] :
                    this.theme === THEMES.citadel ? [0.14, 0.22, 0.34] :
                    [0.14, 0.48, 0.78];
    const moatEm = this.theme === THEMES.volcano
      ? [0.65 + Math.sin(this.time * 2.5) * 0.16, 0.18, 0.02]
      : (this.theme === THEMES.arctic ? [0.06, 0.2, 0.34] : [0, 0, 0]);
    r.drawMesh('outerMoat', m, {
      tex: tex.water,
      uvOffset: [this.time * 0.05, this.time * 0.03],
      color: moatCol,
      emissive: moatEm,
      shininess: 68,
      spec: 0.65,
      castShadow: false,
      receiveShadow: false
    });

    // Outer Biome Diorama Surroundings (mesas, pines, cacti, ice spires & industrial stacks!)
    const rockCol = this.theme === THEMES.desert ? [0.76, 0.5, 0.3] :
                    this.theme === THEMES.arctic ? [0.46, 0.58, 0.72] :
                    this.theme === THEMES.volcano ? [0.24, 0.18, 0.16] :
                    this.theme === THEMES.citadel ? [0.34, 0.38, 0.46] :
                    [0.36, 0.42, 0.38];
    const spireCol = this.theme === THEMES.desert ? [0.24, 0.58, 0.28] :
                     this.theme === THEMES.arctic ? [0.52, 0.86, 1.0] :
                     this.theme === THEMES.volcano ? [0.85, 0.28, 0.1] :
                     [0.4, 0.52, 0.62];
    for (let si = 0; si < this.scenery.length; si++) {
      const sc = this.scenery[si];
      let drawName = sc.type;
      let col = sc.type === 'pineOuter' ? this.theme.forestTint :
                sc.type === 'biomeSpire' ? spireCol :
                sc.type === 'factoryOuter' ? [0.36, 0.4, 0.48] : rockCol;
      let sy = -0.9;
      let scScale = sc.scale;
      if (sc.type === 'factoryOuter' && (si % 2 === 0 ? r.hasMesh('glb_bunker') : r.hasMesh('glb_turret'))) {
        drawName = si % 2 === 0 ? 'glb_bunker' : 'glb_turret';
        col = [1, 1, 1];
        sy = -0.1;
        scScale = Math.max(0.7, sc.scale * 0.65);
      } else if (sc.type === 'biomeSpire' && this.theme === THEMES.desert && r.hasMesh('glb_cactus')) {
        drawName = 'glb_cactus';
        col = [1, 1, 1];
        sy = -0.05;
        scScale = Math.max(0.8, sc.scale * 0.75);
      }
      mat4.compose(m, sc.x, sy, sc.z, 0, sc.rot, 0, scScale, scScale, scScale);
      r.drawMesh(drawName, m, {
        color: col,
        emissive: sc.type === 'biomeSpire' && this.theme === THEMES.volcano ? [0.25, 0.06, 0.01] : [0, 0, 0],
        shininess: sc.type === 'biomeSpire' && this.theme === THEMES.arctic ? 80 : 18,
        spec: sc.type === 'biomeSpire' && this.theme === THEMES.arctic ? 0.8 : 0.22,
        castShadow: false,
        receiveShadow: false
      });
    }

    // Eagle HQ Monument
    const hx = this.hqPos[0], hz = this.hqPos[2];
    if (this.hqAlive) {
      const pulse = 0.8 + Math.sin(this.time * 3.2) * 0.2;
      if (r.hasMesh('glb_eagle_hq')) {
        // Pedestal base under the sculpted Golden Eagle!
        mat4.compose(m, hx, 0.12, hz, 0, 0, 0, 0.92, 0.24, 0.92);
        r.drawMesh('box', m, { color: [0.22, 0.24, 0.28], shininess: 40, spec: 0.45 });
        mat4.compose(m, hx, 0.24, hz, 0, Math.sin(this.time * 0.6) * 0.1, 0, 1.0, 1.0, 1.0);
        r.drawMesh('glb_eagle_hq', m, {
          color: this.fortressTimer > 0 ? [0.65, 0.95, 1.0] : [1.0, 0.92, 0.65],
          emissive: this.fortressTimer > 0 ? [0.12, 0.32, 0.42] : [0.2 * pulse, 0.12 * pulse, 0.02],
          shininess: 90,
          spec: 0.92,
          rim: 0.5
        });
      } else {
        mat4.compose(m, hx, 0, hz, 0, Math.sin(this.time * 0.5) * 0.05, 0, 1, 1, 1);
        r.drawMesh('eagleHQ', m, {
          color: this.fortressTimer > 0 ? [0.7, 0.95, 1.0] : [1.0, 0.8, 0.22],
          emissive: this.fortressTimer > 0 ? [0.12, 0.32, 0.42] : [0.24 * pulse, 0.14 * pulse, 0.02],
          shininess: 86,
          spec: 0.9,
          rim: 0.45
        });
      }
      mat4.compose(m, hx, 0.25, hz, 0, this.time * 1.1, 0, 1.06, 0.5, 1.06);
      r.drawMesh('ring', m, {
        color: this.fortressTimer > 0 ? [0.35, 0.95, 1.0] : [1.0, 0.8, 0.25],
        emissive: this.fortressTimer > 0 ? [0.2, 0.7, 0.9] : [0.6, 0.4, 0.05],
        unlit: true,
        castShadow: false
      });
      r.addPointLight(hx, 1.1, hz, 3.6, this.fortressTimer > 0 ? [0.35, 0.95, 1] : [1.0, 0.78, 0.25], 1.1);
    } else {
      // Smoldering HQ crater
      mat4.compose(m, hx, 0.05, hz, 0.2, 0.5, 0.3, 0.9, 0.25, 0.9);
      r.drawMesh('box', m, { color: [0.18, 0.16, 0.16], shininess: 10 });
    }

    // Dramatic Boss Intro Beacon
    if (this.bossPhase === 'intro') {
      const bz = -CENTER_Z + 1.0;
      const pulse = 1.6 + Math.sin(this.time * 18) * 0.45;
      mat4.compose(m, 0, 0.14, bz, 0, this.time * 5, 0, pulse * 1.4, 0.9, pulse * 1.4);
      r.drawMesh('ring', m, { color: [1, 0.25, 0.22], emissive: [1, 0.18, 0.12], unlit: true, castShadow: false });
      mat4.compose(m, 0, 0.04, bz, 0, 0, 0, 1.35, 3.6, 1.35);
      r.drawMesh('beacon', m, { color: [1, 0.28, 0.22], emissive: [1, 0.15, 0.1], alpha: 0.3, unlit: true, noCull: true });
      r.addPointLight(0, 1.8, bz, 6.0, [1.0, 0.3, 0.2], 2.0);
    }

    // Enemy Spawn Telegraphs
    for (const sp of this.spawnSparks) {
      const s = 0.5 + Math.sin(this.time * 20) * 0.25;
      mat4.compose(m, sp.x, 0.08, sp.z, 0, this.time * 6, 0, s * 1.4, 0.8, s * 1.4);
      r.drawMesh('ring', m, { color: [1, 0.78, 0.22], emissive: [1, 0.65, 0.1], unlit: true, castShadow: false });
      mat4.compose(m, sp.x, 0.05, sp.z, 0, 0, 0, 0.55, 1.8, 0.55);
      r.drawMesh('beacon', m, { color: [1, 0.72, 0.2], emissive: [1, 0.5, 0.1], alpha: 0.28, unlit: true, noCull: true });
    }

    // Compute current Deathmatch #1 Leader so they ALWAYS wear a 3D Golden Crown!
    let dmLeaderId = -1;
    if (this.gameMode === 'deathmatch') {
      let bestSc = 0;
      for (const pl of this.players) {
        if ((pl.dmScore || 0) > bestSc) { bestSc = pl.dmScore; dmLeaderId = pl.id; }
      }
    }

    // Players (including Downed Co-op Hulls + Yellow Local Ring + #1 Leader 3D Crown!)
    for (const p of this.players) {
      if (!p.alive) {
        if (p.downedTimer > 0) {
          // Smoking downed hull + pulsing green Rescue Ring!
          const rPulse = 1.35 + Math.sin(this.time * 8) * 0.14;
          mat4.compose(m, p.x, 0.12, p.z, 0, this.time * 2.5, 0, rPulse, 0.5, rPulse);
          r.drawMesh('ring', m, { color: [0.3, 1.0, 0.55], emissive: [0.2, 0.9, 0.4], unlit: true, castShadow: false });
          mat4.compose(m, p.x, 0.25, p.z, 0, p.yaw, 0, 0.72, 0.4, 0.85);
          r.drawMesh('box', m, { color: [0.22, 0.24, 0.28], emissive: [0.18, 0.06, 0.02] });
        }
        continue;
      }
      // Bold Player-Colored Ground Ring under EVERY player so tank colors pop unmistakably!
      if (!this.hangarActive) {
        const pc = p.color || [1, 0.85, 0.25];
        mat4.compose(m, p.x, 0.05, p.z, 0, this.time * 1.4, 0, 1.06, 0.35, 1.06);
        r.drawMesh('ring', m, { color: pc, emissive: pc, alpha: 0.72, unlit: true, castShadow: false });
        // Bright Yellow Outer Ring EXCLUSIVELY under YOUR tank so you never lose yourself!
        if (p.id === (this.localPlayerSlot || 0)) {
          mat4.compose(m, p.x, 0.06, p.z, 0, -this.time * 1.8, 0, 1.30, 0.4, 1.30);
          r.drawMesh('ring', m, { color: [1.0, 0.92, 0.14], emissive: [0.95, 0.85, 0.10], unlit: true, castShadow: false });
        }
        // Visible 2.5s Rail Laser Charge Vortex Telegraph on barrel (gives rivals a Parry/Blink window!)
        if ((p.laserCharge || 0) > 0.05) {
          const cf = clamp(p.laserCharge / 2.5, 0, 1);
          const lfx = Math.sin(p.turretYaw), lfz = Math.cos(p.turretYaw);
          const vr = lerp(0.95, 0.28, cf);
          mat4.compose(m, p.x + lfx * 0.8, 0.52, p.z + lfz * 0.8, 0, this.time * 9, 0, vr, 0.5, vr);
          r.drawMesh('ring', m, { color: pc, emissive: cf > 0.9 ? [1, 0.95, 0.4] : pc, alpha: 0.85, unlit: true, castShadow: false });
        }
        // Translucent 3D Ice Crystal Shell on frozen players!
        if ((p.stunTimer || 0) > 0 && (p.chillTimer || 0) > 0) {
          mat4.compose(m, p.x, 0.48, p.z, 0, 0.4, 0, 1.05, 0.95, 1.05);
          r.drawMesh('box', m, { color: [0.55, 0.92, 1.0], emissive: [0.12, 0.38, 0.58], alpha: 0.38, unlit: true });
        }
      }
      // #1 Leader ALWAYS wears a floating 3D Golden Crown (no yellow ground ring so players never confuse bots with themselves!)
      if (this.gameMode === 'deathmatch' && p.id === dmLeaderId) {
        mat4.compose(m, p.x, 0.72 + Math.sin(this.time * 5.0) * 0.08, p.z, 0, this.time * 2.8, 0, 1.35, 1.35, 1.35);
        r.drawMesh('topperCrown', m, { color: [1.0, 0.88, 0.22], emissive: [0.65, 0.48, 0.05], shininess: 96, spec: 0.95 });
      }
      // Blink slightly during i-frames
      if (p.iframeTimer > 0 && Math.floor(this.time * 16) % 2 === 0) {
        // Still render tank but flash bright white-cyan rim so hits are unmistakable!
      }
      const chassisDef = (p.id === 0 && this.garage) ? CHASSIS_KITS.find(c => c.id === this.garage.data.chassis) : null;
      const trackDef   = (p.id === 0 && this.garage) ? TRACK_KITS.find(t => t.id === this.garage.data.tracks) : null;
      const armorDef   = (p.id === 0 && this.garage) ? ARMOR_KITS.find(a => a.id === this.garage.data.armorKit) : null;
      const turretDef  = (p.id === 0 && this.garage) ? TURRET_KITS.find(t => t.id === this.garage.data.turret) : null;
      const barrelDef  = (p.id === 0 && this.garage) ? BARREL_STYLES.find(b => b.id === this.garage.data.barrelStyle) : null;
      const sprayDef   = (p.id === 0 && this.garage) ? this.garage.getSpraySpec() : null;
      const wantsModular = p.id === 0 && chassisDef && chassisDef.isModular && r.hasMesh(chassisDef.mesh);
      const wantsGlb = p.id === 0 && chassisDef && chassisDef.isGLB && r.hasMesh(chassisDef.mesh);
      const tierHull = (p.tankStyle && !wantsModular && !wantsGlb) ? p.tankStyle
        : wantsModular ? chassisDef.mesh
        : wantsGlb ? chassisDef.mesh
        : (p.tier >= 4 ? 'tankHullRoyal' : 'tankHull');
      const tierBarrel = wantsModular ? (barrelDef && barrelDef.mesh && r.hasMesh(barrelDef.mesh) ? barrelDef.mesh : 'mod_barrel_single')
        : (p.tier >= 3 ? 'tankBarrelTwin' : (p.tier === 2 ? 'tankBarrelLong' : 'tankBarrel'));
      const tierScale = p.tier >= 4 ? 1.06 : p.tier === 3 ? 1.01 : p.tier === 2 ? 0.98 : 0.94;
      const hitBlink = !this.hangarActive && p.iframeTimer > 0 && Math.floor(this.time * 16) % 2 === 0;
      const baseCol = hitBlink
        ? [1.0, 0.95, 0.85]
        : (p.turboTimer > 0 ? [1.0, 0.92, 0.35] : p.color);
      const py = this.getElevAt(p.x, p.z);
      this._drawTank(p.x, p.z, p.yaw, this.hangarActive ? (p.yaw + Math.sin(this.time * 0.9) * 0.45) : p.turretYaw, (p.pitch || 0) * 0.22, (p.roll || 0) * 0.22, p.recoil, p.treadOffset, {
        y: py,
        hull: tierHull,
        isModular: wantsModular,
        isGLB: wantsGlb,
        cloaked: p.cloakTimer > 0,
        tracks: trackDef && trackDef.mesh ? trackDef.mesh : 'mod_tracks_std',
        armor: armorDef && armorDef.mesh ? armorDef.mesh : null,
        turret: turretDef && turretDef.mesh ? turretDef.mesh : 'mod_turret_std',
        barrel: tierBarrel,
        sprayTex: sprayDef ? r.textures[sprayDef.tex] || r.textures.steel : r.textures.steel,
        isGoldPrestige: this.garage && this.garage.data.paint === 'gold_apex',
        tier: p.tier,
        topper: p.topper,
        scale: tierScale,
        color: baseCol,
        glbTint: hitBlink ? [1.4, 1.35, 1.2] : (!this.garage || this.garage.data.paint === 'gold_apex' ? [1.08, 0.98, 0.72] : [Math.min(1.2, 0.52 + baseCol[0] * 0.72), Math.min(1.2, 0.52 + baseCol[1] * 0.72), Math.min(1.2, 0.52 + baseCol[2] * 0.72)]),
        trim: p.trim,
        emissive: hitBlink ? [0.45, 0.2, 0.1] : [baseCol[0] * 0.22, baseCol[1] * 0.22, baseCol[2] * 0.22],
        headlight: baseCol
      });
      // Golden apex aura ring under Lv4 tank!
      if (p.tier >= 4) {
        mat4.compose(m, p.x, 0.05, p.z, 0, -this.time * 2.0, 0, 1.15, 0.35, 1.15);
        r.drawMesh('ring', m, { color: [1.0, 0.84, 0.22], emissive: [0.65, 0.45, 0.04], unlit: true, castShadow: false });
      }
      // Subtle target reticle on ground when player aims Mortar or uses Mouse Aim
      if (p.id === 0 && this.mode === 'playing' && this.camMode !== 2 && WEAPONS[p.weaponIdx]?.id === 'mortar') {
        mat4.compose(m, p.aimX, 0.06, p.aimZ, 0, this.time * 3, 0, 1.35, 0.45, 1.35);
        r.drawMesh('ring', m, { color: [1.0, 0.82, 0.2], emissive: [0.85, 0.6, 0.08], alpha: 0.7, unlit: true, castShadow: false });
      }
      // Energy shield dome (hidden inside Hangar so showcase tank stays clean!)
      if (!this.hangarActive && p.shieldTimer > 0) {
        const blink = p.shieldTimer < 2.2 ? (Math.sin(this.time * 24) > 0 ? 0.26 : 0.06) : 0.18;
        mat4.compose(m, p.x, 0.04, p.z, 0, this.time * 2.5, 0, 1.08, 1.04, 1.08);
        r.drawMesh('shieldDome', m, {
          color: [0.18, 0.88, 1.0],
          emissive: [0.06, 0.32, 0.55],
          alpha: blink,
          unlit: true,
          noCull: true
        });
        r.addPointLight(p.x, 0.8, p.z, 2.6, [0.22, 0.91, 1.0], 0.55);
      }
      // Special Reactive Parry 3D Animation (counter-rotating cyan-gold deflector rings + pulsing energy stance!)
      if (!this.hangarActive && p.parryTimer > 0) {
        const pProg = 1 - Math.min(1, p.parryTimer / 1.25);
        const pPulse = 1.0 + Math.sin(this.time * 28) * 0.08 + (p.parryFlash > 0 ? 0.25 : 0);
        const pCol = p.parryFlash > 0 ? [1.0, 0.92, 0.35] : [0.22, 0.96, 1.0];
        mat4.compose(m, p.x, 0.42, p.z, 0.35, this.time * 9.0, 0.25, 1.25 * pPulse, 0.75, 1.25 * pPulse);
        r.drawMesh('ring', m, { color: pCol, emissive: pCol, unlit: true, castShadow: false });
        mat4.compose(m, p.x, 0.56, p.z, -0.35, -this.time * 11.0, -0.25, 1.08 * pPulse, 0.65, 1.08 * pPulse);
        r.drawMesh('ring', m, { color: [1.0, 0.84, 0.25], emissive: [0.95, 0.72, 0.15], unlit: true, castShadow: false });
        mat4.compose(m, p.x, 0.05, p.z, 0, p.turretYaw, 0, 1.18 * pPulse, 1.12, 1.18 * pPulse);
        r.drawMesh('shieldDome', m, { color: pCol, emissive: pCol, alpha: 0.24 + (1 - pProg) * 0.14, unlit: true, noCull: true });
        r.addPointLight(p.x, 0.95, p.z, 3.4, pCol, 1.1);
      }
      // Rail Laser 3.5s Charge Glow Orb at Barrel Tip!
      if (!this.hangarActive && p.laserCharge > 0) {
        const cf = clamp(p.laserCharge / 3.5, 0, 1);
        const lfx = Math.sin(p.turretYaw), lfz = Math.cos(p.turretYaw);
        const bx = p.x + lfx * 0.88, bz = p.z + lfz * 0.88;
        const cCol = cf >= 0.92 ? [1.0, 0.86, 0.25] : [0.92, 0.42, 1.0];
        const orbS = 0.14 + cf * 0.32 + Math.sin(this.time * 24) * 0.04;
        mat4.compose(m, bx, 0.56, bz, 0, this.time * 10, 0, orbS, orbS, orbS);
        r.drawMesh('sphere', m, { color: cCol, emissive: cCol, unlit: true, castShadow: false });
        mat4.compose(m, bx, 0.56, bz, 0, -this.time * 8, 0, (1.15 - cf * 0.65), 0.4, (1.15 - cf * 0.65));
        r.drawMesh('ring', m, { color: cCol, emissive: cCol, unlit: true, castShadow: false });
        r.addPointLight(bx, 0.7, bz, 2.5 + cf * 2.5, cCol, 0.8 + cf * 1.2);
      }
      // Hover glow ring under tank
      if (p.hoverTimer > 0) {
        mat4.compose(m, p.x, 0.08, p.z, 0, this.time * 4, 0, 1.05, 0.4, 1.05);
        r.drawMesh('ring', m, { color: [0.55, 0.62, 1.0], emissive: [0.4, 0.5, 1.0], unlit: true, castShadow: false });
      }
    }

    // Enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      let col = e.spec.color;
      if (e.bonus && Math.floor(this.time * 9) % 2 === 0) col = [1.0, 0.22, 0.25];
      else if (this.freezeTimer > 0 || e.stunTimer > 0) col = [0.52, 0.82, 1.0];
      else if (e.hitFlash > 0.15) col = [1.0, 0.96, 0.88];
      else if (e.type === 'heavy') {
        if (e.hp === 3) col = [0.76, 0.68, 0.34];
        else if (e.hp === 2) col = [0.52, 0.58, 0.64];
        else if (e.hp === 1) col = [0.85, 0.34, 0.28];
      }
      // Distinct Phase 1 Military Unit -> Phase 2 Transforming Robot Mech Rendering!
      if (e.type === 'boss') {
        const bossTransformed = e.phase2 && (!e.transformTimer || e.transformTimer < 0.55);
        const tfPop = e.transformTimer > 0 ? (1.0 + Math.sin(e.transformTimer * 20) * 0.20) : 1.0;
        const unitMeshMap = {
          artillery: 'bossUnitArtillery',
          mlrs: 'bossUnitMlrs',
          gunship: 'bossUnitGunship',
          rail: 'bossUnitRail',
          command: 'bossUnitCommand'
        };
        const mechMeshMap = {
          titan: 'bossMechTitan',
          scorpion: 'bossMechScorpion',
          valkyrie: 'bossMechValkyrie',
          samurai: 'bossMechSamurai',
          omega: 'bossMechOmega'
        };
        const bossMesh = bossTransformed
          ? (mechMeshMap[e.spec.mechType] || 'bossMechTitan')
          : (unitMeshMap[e.spec.unitType] || 'bossUnitArtillery');
        const hoverBob = ((!bossTransformed && e.spec.unitType === 'gunship') || (bossTransformed && (e.spec.mechType === 'valkyrie' || e.spec.mechType === 'omega')))
          ? (0.22 + Math.sin(this.time * 5.2) * 0.12) : 0;
        const bScale = (e.spec.scale || 1.42) * 0.92 * tfPop;
        const bColor = e.hitFlash > 0.15 ? [1.0, 0.96, 0.85]
          : (e.transformTimer > 0 ? [1.0, 0.88, 0.35]
          : (this.freezeTimer > 0 || e.stunTimer > 0 ? [0.52, 0.82, 1.0]
          : (bossTransformed ? (e.spec.trim || [1.0, 0.78, 0.25]) : (e.spec.color || [0.78, 0.2, 0.2]))));
        const bEmissive = e.transformTimer > 0 ? [0.65, 0.42, 0.1]
          : (e.hitFlash > 0.18 ? [0.45, 0.3, 0.1]
          : (bossTransformed ? [0.18, 0.06, 0.08] : [0.04, 0.04, 0.06]));
        mat4.compose(m, e.x, hoverBob, e.z, 0, e.yaw, 0, bScale, bScale, bScale);
        r.drawMesh(bossMesh, m, {
          color: bColor,
          emissive: bEmissive,
          shininess: bossTransformed ? 92 : 48,
          spec: bossTransformed ? 0.9 : 0.55,
          rim: bossTransformed ? 0.5 : 0.28
        });
        // Spinning Gunship Rotor Blades in Phase 1!
        if (!bossTransformed && e.spec.unitType === 'gunship') {
          mat4.compose(m, e.x, hoverBob + 1.28 * bScale, e.z, 0, this.time * 18.0, 0, bScale, bScale, bScale);
          r.drawMesh('gunshipRotor', m, { color: [0.18, 0.22, 0.28], shininess: 60, spec: 0.6 });
        }
        // Glowing Rail Telegraph Beam for Rail-Destroyer & Rail-Blade Striker Mech!
        if (e.telegraphTimer > 0) {
          const tAngles = e.phase2 ? [-0.26, 0, 0.26] : [0];
          for (const off of tAngles) {
            mat4.compose(m, e.x, 0.55, e.z, 0, e.telegraphYaw + off, 0, 0.18, 0.18, 16.0);
            r.drawMesh('beam', m, { color: [0.35, 0.95, 1.0], emissive: [0.25, 0.85, 1.0], alpha: 0.72, unlit: true, castShadow: false });
          }
        }
        if (e.transformTimer > 0) {
          mat4.compose(m, e.x, 1.6, e.z, 0, this.time * 9, 0, 1.7 * e.transformTimer, 4.2, 1.7 * e.transformTimer);
          r.drawMesh('beam', m, { color: [1.0, 0.92, 0.45], emissive: [1.0, 0.65, 0.15], alpha: 0.76, unlit: true, castShadow: false });
        }
        if (e.phase2) {
          mat4.compose(m, e.x, 0.08, e.z, 0, this.time * 3.5, 0, 1.95, 0.5, 1.95);
          r.drawMesh('ring', m, { color: e.spec.trim || [1.0, 0.28, 0.2], emissive: [1.0, 0.25, 0.12], unlit: true, castShadow: false });
        }
        // Frozen crystal block overlay
        if (this.freezeTimer > 0 || e.stunTimer > 0) {
          mat4.compose(m, e.x, 0.6, e.z, 0, 0.4, 0, 1.35, 1.25, 1.35);
          r.drawMesh('box', m, { color: [0.55, 0.88, 1.0], emissive: [0.1, 0.3, 0.5], alpha: 0.32, unlit: true });
        }
        continue;
      }

      const eGlbName = e.type === 'scout' ? (r.hasMesh('mod_enemy_scout') ? 'mod_enemy_scout' : 'glb_cartoon_tank')
        : e.type === 'mortar' ? (r.hasMesh('mod_enemy_mortar') ? 'mod_enemy_mortar' : 'glb_cartoon_tank')
        : e.type === 'engineer' ? (r.hasMesh('mod_enemy_engineer') ? 'mod_enemy_engineer' : 'glb_cartoon_tank')
        : e.type === 'convoy' ? (r.hasMesh('mod_enemy_convoy') ? 'mod_enemy_convoy' : 'glb_cartoon_tank')
        : e.type === 'sniper' ? (r.hasMesh('mod_enemy_sniper') ? 'mod_enemy_sniper' : 'glb_lowpoly_tank')
        : e.type === 'shielder' ? (r.hasMesh('mod_enemy_shielder') ? 'mod_enemy_shielder' : 'glb_hover_tank')
        : e.type === 'heavy' ? 'glb_ww_tank'
        : 'glb_hover_tank';
      const eUseGlb = r.hasMesh(eGlbName);
      const isBlenderEnemy = eGlbName.startsWith('mod_enemy_');
      // Distinct AI Enemy Contrast: crisp crimson hazard ground ring + dark tactical gunmetal tint so AI vs Players are unmistakable!
      mat4.compose(m, e.x, 0.05, e.z, 0, -this.time * 2.2, 0, 1.05, 0.35, 1.05);
      r.drawMesh('ring', m, { color: [1.0, 0.18, 0.22], emissive: [0.85, 0.12, 0.16], alpha: 0.78, unlit: true, castShadow: false });

      this._drawTank(e.x, e.z, e.yaw, e.yaw, 0, 0, e.recoil, e.treadOffset, {
        y: 0,
        hull: eUseGlb ? eGlbName : e.spec.hull,
        isGLB: eUseGlb,
        isBlenderEnemy,
        barrel: e.spec.barrel,
        scale: e.spec.scale,
        color: [col[0] * 0.62, col[1] * 0.56, col[2] * 0.56],
        glbTint: e.hitFlash > 0.15 ? [1.45, 1.38, 1.2]
          : (this.freezeTimer > 0 || e.stunTimer > 0 ? [0.58, 0.88, 1.25]
          : (e.bonus && Math.floor(this.time * 9) % 2 === 0 ? [1.35, 0.42, 0.42]
          : [0.52, 0.44, 0.46])),
        trim: [0.85, 0.18, 0.22],
        emissive: e.hitFlash > 0.2 ? [0.45, 0.3, 0.1] : (this.freezeTimer > 0 || e.stunTimer > 0 ? [0.06, 0.18, 0.35] : [0.10, 0.02, 0.02]),
        headlight: [1.0, 0.22, 0.22]
      });
      // Sniper Laser Sight Telegraph! (dodge with Shift or Parry with V!)
      if (e.type === 'sniper' && e.aimCharge > 0) {
        const len = 10.5;
        mat4.compose(m, e.x, 0.45, e.z, 0, e.yaw, 0, 0.14, 0.14, len);
        r.drawMesh('beam', m, { color: [1.0, 0.22, 0.28], emissive: [1.0, 0.18, 0.25], alpha: 0.72, unlit: true, castShadow: false });
      }
      // Shieldbearer directional front energy barrier!
      if (e.type === 'shielder') {
        mat4.compose(m, e.x, 0, e.z, 0, e.yaw, 0, e.spec.scale, e.spec.scale, e.spec.scale);
        r.drawMesh('frontShield', m, { color: [0.22, 0.9, 1.0], emissive: [0.15, 0.55, 0.85], alpha: 0.58, unlit: true, noCull: true });
      }
      // Frozen crystal block overlay
      if (this.freezeTimer > 0 || e.stunTimer > 0) {
        mat4.compose(m, e.x, 0.45, e.z, 0, 0.4, 0, 0.95, 0.92, 0.95);
        r.drawMesh('box', m, { color: [0.55, 0.88, 1.0], emissive: [0.1, 0.3, 0.5], alpha: 0.32, unlit: true });
      }
    }

    // Destructible Yard Supply Crates (uses CC0 Wooden / Sci-Fi Crate GLB when loaded!)
    const scifiTheme = this.theme === THEMES.arctic || this.theme === THEMES.volcano || this.theme === THEMES.citadel;
    const crateMesh = scifiTheme
      ? (r.hasMesh('glb_scifi_crate') ? 'glb_scifi_crate' : 'propCrate')
      : (r.hasMesh('glb_wooden_crate') ? 'glb_wooden_crate' : 'propCrate');
    for (const pr of this.props) {
      if (!pr.alive) continue;
      mat4.compose(m, pr.x, this.getElevAt(pr.x, pr.z), pr.z, 0, 0.25, 0, 1, 1, 1);
      r.drawMesh(crateMesh, m, { color: crateMesh === 'propCrate' ? [0.78, 0.56, 0.24] : [1, 1, 1], shininess: 28, spec: 0.3, rim: 0.22 });
    }

    // Living Biome Hazards (Desert Fuel Valves, Citadel Power Pylons & Active Fire/Magma Trenches!)
    for (const hz of this.biomeHazards) {
      const ready = hz.cd <= 0;
      if (hz.kind === 'valve') {
        const vc = ready ? [1.0, 0.48, 0.12] : [0.35, 0.25, 0.22];
        mat4.compose(m, hz.x, 0.32, hz.z, 0, this.time * (ready ? 2.2 : 0.3), 0, 0.52, 0.52, 0.52);
        r.drawMesh('box', m, { color: vc, emissive: ready ? [0.65, 0.22, 0.04] : [0, 0, 0], shininess: 70 });
        if (ready) {
          mat4.compose(m, hz.x, 0.07, hz.z, 0, -this.time * 2, 0, 0.92, 0.4, 0.92);
          r.drawMesh('ring', m, { color: [1.0, 0.48, 0.12], emissive: [1.0, 0.38, 0.08], alpha: 0.65, unlit: true, castShadow: false });
        }
      } else if (hz.kind === 'pylon') {
        const pc = ready ? [0.28, 0.94, 1.0] : [0.25, 0.42, 0.55];
        mat4.compose(m, hz.x, 0.55, hz.z, 0, this.time * 1.5, 0, 0.42, 1.1, 0.42);
        r.drawMesh('box', m, { color: pc, emissive: ready ? [0.2, 0.72, 0.85] : [0.04, 0.12, 0.18], shininess: 85 });
        const pr = 0.75 + (1 - clamp(hz.cd / 15, 0, 1)) * 0.4;
        mat4.compose(m, hz.x, 0.08, hz.z, 0, this.time * 3.5, 0, pr, 0.4, pr);
        r.drawMesh('ring', m, { color: [0.28, 0.94, 1.0], emissive: [0.22, 0.88, 1.0], alpha: 0.55, unlit: true, castShadow: false });
      }
    }
    for (const fz of this.fireZones) {
      const pulse = 0.82 + Math.sin(this.time * 12 + fz.x) * 0.14;
      mat4.compose(m, fz.x, 0.09, fz.z, 0, this.time * 3, 0, fz.r * pulse, 0.45, fz.r * pulse);
      r.drawMesh('ring', m, { color: [1.0, 0.45, 0.08], emissive: [1.0, 0.35, 0.05], alpha: 0.82, unlit: true, castShadow: false });
    }

    // 3D Floating Weapon-Icon Pickups (textured directly with our Nano Banana weapon artwork!)
    for (const wd of this.weaponDrops) {
      const y = 0.52 + Math.sin(wd.bob) * 0.1;
      const wTex = tex.weaponIcons ? tex.weaponIcons[wd.wId] : null;
      mat4.compose(m, wd.x, y, wd.z, 0.08 * Math.sin(wd.bob), wd.bob * 0.85, 0, 0.72, 0.72, 0.14);
      r.drawMesh('box', m, {
        tex: wTex,
        color: wTex ? [1, 1, 1] : wd.rgb,
        emissive: [wd.rgb[0] * 0.36, wd.rgb[1] * 0.36, wd.rgb[2] * 0.36],
        shininess: 90,
        spec: 0.85
      });
      mat4.compose(m, wd.x, 0.07, wd.z, 0, -wd.bob, 0, 0.70, 0.35, 0.70);
      r.drawMesh('ring', m, { color: wd.rgb, emissive: wd.rgb, alpha: 0.55, unlit: true, castShadow: false });
      if (wd.wId === 'laser') {
        mat4.compose(m, wd.x, 0.02, wd.z, 0, 0, 0, 0.55, 2.2, 0.55);
        r.drawMesh('beacon', m, { color: wd.rgb, emissive: wd.rgb, alpha: 0.22, unlit: true, noCull: true });
      }
    }

    // Magnetic Salvage Drops (Scrap Bolts, Power Cells, Boss Cores!)
    for (const sv of this.salvage) {
      const col = sv.res === 'cores' ? [1.0, 0.3, 0.28] : sv.res === 'cells' ? [0.25, 0.92, 1.0] : [1.0, 0.82, 0.22];
      const sc = sv.res === 'cores' ? 0.34 : 0.24;
      mat4.compose(m, sv.x, this.getElevAt(sv.x, sv.z) + 0.26 + Math.sin(sv.bob) * 0.08, sv.z, this.time * 2, this.time * 3, 0, sc, sc, sc);
      r.drawMesh('box', m, { color: col, emissive: col, unlit: true, castShadow: false });
    }

    // Hovering Drone Wingmen
    for (const d of this.drones) {
      const y = 0.95 + Math.sin(this.time * 5 + d.angle) * 0.08;
      mat4.compose(m, d.x, y, d.z, 0, d.yaw, 0, 1, 1, 1);
      r.drawMesh('drone', m, { color: [0.18, 0.88, 0.8], emissive: [0.06, 0.35, 0.32], shininess: 80, spec: 0.8 });
    }

    // Power-up Crates (clean compact halos — tall beacon ONLY on ultra-rare Laser/Nuke!)
    for (const pu of this.powerups) {
      const py = this.getElevAt(pu.x, pu.z);
      const bobY = py + 0.42 + Math.sin(pu.bob) * 0.08;
      const sc = 0.84 * pu.spawnScale;
      const blink = pu.life < 4 && Math.floor(this.time * 10) % 2 === 0;
      if (!blink) {
        mat4.compose(m, pu.x, bobY, pu.z, 0.18 * Math.sin(pu.bob), this.time * 1.8, 0, sc, sc, sc);
        r.drawMesh('crate', m, {
          tex: tex.crateIcons[pu.id],
          color: [1, 1, 1],
          emissive: [pu.def.rgb[0] * 0.28, pu.def.rgb[1] * 0.28, pu.def.rgb[2] * 0.28],
          shininess: 60,
          spec: 0.55,
          rim: 0.35
        });
      }
      mat4.compose(m, pu.x, py + 0.06, pu.z, 0, this.time * 2.5, 0, 0.68 * pu.spawnScale, 0.4, 0.68 * pu.spawnScale);
      r.drawMesh('ring', m, { color: pu.def.rgb, emissive: pu.def.rgb, alpha: 0.48, unlit: true, castShadow: false });
      if (pu.id === 'laser' || pu.id === 'nuke') {
        mat4.compose(m, pu.x, py + 0.02, pu.z, 0, 0, 0, 0.55 * pu.spawnScale, 2.0, 0.55 * pu.spawnScale);
        r.drawMesh('beacon', m, { color: pu.def.rgb, emissive: pu.def.rgb, alpha: 0.18, unlit: true, noCull: true });
      }
    }

    // Bullets & Homing Missiles
    for (const b of this.bullets) {
      if (b.missile) {
        mat4.compose(m, b.x, 0.5, b.z, 0, b.yaw, 0, 1.0, 1.0, 1.0);
        r.drawMesh('missile', m, { color: [0.95, 0.92, 0.9], emissive: [0.8, 0.25, 0.15], shininess: 60 });
      } else {
        mat4.compose(m, b.x, 0.5, b.z, 0, b.yaw, 0, 0.22, 0.22, 0.34);
        r.drawMesh('sphere', m, { color: b.color, emissive: b.color, unlit: true, castShadow: false });
      }
      r.addPointLight(b.x, 0.5, b.z, 1.8, b.color, 0.7);
    }

    // Lobbed Mortar Shells & Pulsing Target Reticles (tinted to firing player's chosen color!)
    for (const mo of this.mortars) {
      const p = clamp(mo.t / mo.dur, 0, 1);
      const x = lerp(mo.sx, mo.tx, p);
      const z = lerp(mo.sz, mo.tz, p);
      const y = 0.55 + Math.sin(p * Math.PI) * 4.4;
      const moCol = mo.color || [1.0, 0.45, 0.1];
      mat4.compose(m, x, y, z, p * 8, 0, 0, 0.36, 0.36, 0.36);
      r.drawMesh('sphere', m, { color: moCol, emissive: moCol, unlit: true });
      const ringS = 1.6 - p * 0.65;
      mat4.compose(m, mo.tx, 0.06, mo.tz, 0, this.time * 4, 0, ringS, 0.5, ringS);
      r.drawMesh('ring', m, { color: moCol, emissive: moCol, alpha: 0.75, unlit: true, castShadow: false });
    }

    // Rail Laser Beams
    for (const lz of this.lasers) {
      const a = lz.life / lz.maxLife;
      const thick = 0.45 + a * 1.1;
      mat4.compose(m, lz.x, 0.5, lz.z, 0, lz.yaw, 0, thick, thick, lz.length);
      r.drawMesh('beam', m, { color: [1, 0.85, 1], emissive: lz.color, alpha: a, unlit: true, castShadow: false });
      r.addPointLight(lz.x + Math.sin(lz.yaw) * lz.length * 0.5, 0.8, lz.z + Math.cos(lz.yaw) * lz.length * 0.5, 5.0, lz.color, 2.0 * a);
    }

    // Forest Canopies (sway, turn translucent when hiding tanks, BURN orange when ignited!)
    for (const f of this.forestTiles) {
      if (f.burnt) continue;
      const sway = Math.sin(this.time * 1.7 + f.phase) * 0.035;
      mat4.compose(m, f.x, this.getElevAt(f.x, f.z), f.z, sway, f.phase, sway * 0.7, 1.0, 1.0, 1.0);
      r.drawMesh('forest', m, {
        color: f.burnTimer > 0 ? [1.0, 0.42, 0.12] : this.theme.forestTint,
        emissive: f.burnTimer > 0 ? [0.6, 0.2, 0.02] : [0, 0, 0],
        alpha: f.fade,
        shininess: 10,
        spec: 0.08,
        rim: 0.22,
        castShadow: f.fade > 0.7
      });
    }

    // Tumbling 3D Debris
    for (const d of this.debris) {
      mat4.compose(m, d.x, d.y, d.z, d.rx, d.ry, d.rx * 0.5, d.scale, d.scale, d.scale);
      r.drawMesh('box', m, { color: d.color, shininess: 22, castShadow: false });
    }

    // Shockwave Rings
    for (const rg of this.rings) {
      const a = clamp(rg.life / rg.maxLife, 0, 1);
      mat4.compose(m, rg.x, rg.y, rg.z, 0, 0, 0, rg.scale, 0.65, rg.scale);
      r.drawMesh('ring', m, { color: rg.color, emissive: rg.color, alpha: a * 0.85, unlit: true, castShadow: false });
    }

    // Additive Glow Particles (defensive color check prevents any loop-killing crash!)
    for (const pt of this.particles) {
      if (!pt.color) continue;
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      r.addParticle(pt.x, pt.y, pt.z, pt.size * (0.65 + (1 - a) * 0.6), pt.color[0], pt.color[1], pt.color[2], a);
    }

    // Diegetic Ground-Only Aiming (zero DOM text clutter!) + Optional Laser Sight Toggle!
    this._lastAimRay = null;
    if (this.mode === 'playing' && this.players[0] && this.players[0].alive && !this.splitScreen) {
      const p0 = this.players[0];
      if (p0.mouseAimActive) {
        const ray = this._traceAimRay(p0, 18.0);
        this._lastAimRay = ray;
        const fx = Math.sin(p0.turretYaw), fz = Math.cos(p0.turretYaw);
        const locked = (p0.aimLag || 0) < 0.085;
        const ch = clamp((p0.laserCharge || 0) / 3.5, 0, 1);
        const isCharging = ch > 0;
        const onTarget = ray.hitType === 'enemy' || ray.hitType === 'barrel';

        // Color communicates state diegetically:
        // Tight Cyan = aligned | Tight Gold = enemy lined up | Pulsing Magenta -> Gold = laser charging!
        const sightCol = isCharging
          ? (ch >= 0.94 ? [1.0, 0.88, 0.25] : [0.95, 0.32, 1.0])
          : onTarget
            ? [1.0, 0.84, 0.22]
            : [0.22, 0.92, 1.0];

        // Optional Laser Sight Toggle (Settings -> Laser Sight)
        if (this.laserSightEnabled || isCharging) {
          const lineLen = Math.max(0.45, ray.dist - 0.55);
          const lineW = isCharging ? (0.04 + ch * 0.06) : 0.032;
          mat4.compose(m, p0.x + fx * (0.55 + lineLen * 0.5), 0.14, p0.z + fz * (0.55 + lineLen * 0.5), 0, p0.turretYaw, 0, lineW, 0.012, lineLen);
          r.drawMesh('box', m, { color: sightCol, emissive: sightCol, alpha: isCharging ? (0.45 + ch * 0.45) : (onTarget ? 0.52 : 0.32), unlit: true, castShadow: false });
        }

        // Diegetic Ground Ring: tightness shows turret alignment & laser charge!
        const baseR = isCharging
          ? (0.95 - ch * 0.55 + Math.sin(this.time * 24) * 0.04)
          : onTarget
            ? (0.48 + Math.sin(this.time * 10) * 0.03)
            : (locked ? 0.34 : 0.58);
        mat4.compose(m, ray.x, 0.08, ray.z, 0, this.time * (isCharging ? 6.5 : 2.2), 0, baseR, 0.04, baseR);
        r.drawMesh('ring', m, { color: sightCol, emissive: sightCol, alpha: (locked || onTarget || isCharging) ? 0.92 : 0.52, unlit: true, castShadow: false });

        // Second inner tightening ring while charging Rail Laser
        if (isCharging) {
          const innerR = Math.max(0.18, 0.52 - ch * 0.32);
          mat4.compose(m, ray.x, 0.10, ray.z, 0, -this.time * 9.0, 0, innerR, 0.04, innerR);
          r.drawMesh('ring', m, { color: [1.0, 0.88, 0.3], emissive: [1.0, 0.8, 0.2], alpha: 0.85, unlit: true, castShadow: false });
        }
      } else if (this.camMode === 2) {
        const fx = Math.sin(p0.turretYaw), fz = Math.cos(p0.turretYaw);
        mat4.compose(m, p0.x + fx * 1.4, 0.04, p0.z + fz * 1.4, 0, p0.turretYaw, 0, 0.12, 0.02, 2.0);
        r.drawMesh('box', m, { color: [1.0, 0.85, 0.3], emissive: [0.6, 0.45, 0.05], alpha: 0.45, unlit: true, castShadow: false });
      }
    }

    // Split-Screen 2P Dual Viewport Rendering (independent cameras per player!)
    if (this.splitScreen && this.numPlayers === 2 && (this.mode === 'playing' || this.mode === 'intro') && this.players[0] && this.players[1]) {
      const hw = Math.floor(r.width / 2);
      const aspect = hw / Math.max(1, r.height);
      const camFor = (p) => {
        const cy = p.chaseYaw !== undefined ? p.chaseYaw : p.yaw;
        const fx = Math.sin(cy), fz = Math.cos(cy);
        return [[p.x - fx * 5.2, 4.1, p.z - fz * 5.2], [p.x + fx * 2.8, 0.4, p.z + fz * 2.8], 56];
      };
      const [p1Eye, p1Tgt, p1Fov] = camFor(this.players[0]);
      r.setCamera(p1Eye, p1Tgt, p1Fov, aspect);
      r.render({ x: 0, y: 0, w: hw, h: r.height }, false);

      const [p2Eye, p2Tgt, p2Fov] = camFor(this.players[1]);
      r.setCamera(p2Eye, p2Tgt, p2Fov, aspect);
      r.render({ x: hw, y: 0, w: r.width - hw, h: r.height }, true);
    } else {
      r.render();
    }

    // Update projected HTML floating score/pickup popups
    this._syncFloatPopsDOM();
  }

  getSnapshot() {
    return {
      score: this.score,
      stage: this.stageIndex,
      mode: this.mode,
      gameMode: this.gameMode,
      dmVariant: this.dmVariant,
      dmTimer: Math.ceil(this.dmTimer || 0),
      dmOvertime: !!this.dmOvertime,
      dmChaosLabel: this.dmChaosLabel || '',
      koth: this.dmVariant === 'koth' ? { x: this.kothZone.x, z: this.kothZone.z } : null,
      wave: this.survivalWave,
      players: this.players.map(p => ({
        x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +p.yaw.toFixed(2), ty: +p.turretYaw.toFixed(2),
        hp: p.hp, mhp: p.maxHp, arm: Math.round(p.armor || 0), a: p.alive,
        wi: p.weaponIdx || 0, am: p.ammo.slice(), bc: +(p.blinkCd || 0).toFixed(1),
        sh: +(p.shieldTimer || 0).toFixed(1), lb: +(p.leaderBoostTimer || 0).toFixed(1),
        pr: +(p.parryTimer || 0).toFixed(2), lc: +(p.laserCharge || 0).toFixed(2),
        dn: +(p.downedTimer || 0).toFixed(1), sc: p.dmScore || 0, pk: p.pvpKills || 0, ak: p.aiKills || 0, dt: p.deaths || 0, st: p.streak || 0
      })),
      enemies: this.enemies.filter(e => e.alive).map(e => ({
        x: +e.x.toFixed(2), z: +e.z.toFixed(2), y: +e.yaw.toFixed(2), t: e.type, hp: e.hp, mhp: e.maxHp,
        p2: !!e.phase2, tf: +(e.transformTimer || 0).toFixed(2), bn: e.bossName || ''
      })),
      bullets: this.bullets.filter(b => b.alive).slice(0, 48).map(b => ({
        x: +b.x.toFixed(2), z: +b.z.toFixed(2), y: +b.yaw.toFixed(2), tm: b.team === 'player' ? 1 : 0, c: b.color
      })),
      powerups: this.powerups.slice(0, 12).map(pu => ({ x: +pu.x.toFixed(2), z: +pu.z.toFixed(2), id: pu.id })),
      wdrops: this.weaponDrops.slice(0, 12).map(wd => ({ x: +wd.x.toFixed(2), z: +wd.z.toFixed(2), wi: wd.weaponIdx, amt: wd.amt })),
      mines: this.mines.slice(0, 10).map(mn => ({ x: +mn.x.toFixed(2), z: +mn.z.toFixed(2), c: mn.color }))
    };
  }

  handlePeerDisconnect(slotId, name) {
    const p = this.players.find(pl => pl.netSlot === slotId) || this.players[slotId];
    if (p && !p.isBot) {
      p.isBot = true;
      p.origName = p.name;
      p.name = `${name || p.name} (BOT)`;
      this.ui.showToast('⚠', `${name || 'PLAYER'} DISCONNECTED`, 'AI Bot holding slot — they can reconnect anytime!', '#facc15');
    }
  }

  handlePeerReconnect(slotId, name) {
    const p = this.players.find(pl => pl.netSlot === slotId) || this.players[slotId];
    if (p) {
      p.isBot = false;
      p.name = name || p.origName || `P${slotId + 1}`;
      this.ui.showToast('🟢', `${p.name} RECONNECTED!`, 'Reclaimed their tank and score!', '#4ade80');
    }
  }

  applySnapshot(snap) {
    if (!snap) return;
    if (typeof snap.score === 'number') this.score = snap.score;
    if (typeof snap.dmTimer === 'number') this.dmTimer = snap.dmTimer;
    if (typeof snap.dmOvertime === 'boolean') this.dmOvertime = snap.dmOvertime;
    if (typeof snap.dmChaosLabel === 'string') this.dmChaosLabel = snap.dmChaosLabel;
    if (snap.koth && this.kothZone) { this.kothZone.x = snap.koth.x; this.kothZone.z = snap.koth.z; }
    if (Array.isArray(snap.players)) {
      snap.players.forEach((sp, i) => {
        const p = this.players[i];
        if (!p) return;
        const isMe = this.isRemoteClient && i === this.localPlayerSlot;
        const distErr = Math.hypot(sp.x - p.x, sp.z - p.z);
        // Gentle reconciliation on predicted local tank, smooth lerpAngle on remote tanks!
        const alpha = isMe ? (distErr > 1.4 ? 0.65 : 0.22) : 0.55;
        p.x = lerp(p.x, sp.x, alpha);
        p.z = lerp(p.z, sp.z, alpha);
        if (!isMe) p.yaw = lerpAngle(p.yaw, sp.y, 0.55);
        if (typeof sp.ty === 'number' && !isMe) p.turretYaw = lerpAngle(p.turretYaw, sp.ty, 0.65);
        p.hp = sp.hp;
        if (sp.mhp) p.maxHp = sp.mhp;
        if (typeof sp.arm === 'number') p.armor = sp.arm;
        if (Array.isArray(sp.am)) p.ammo = sp.am.slice();
        if (typeof sp.wi === 'number' && !isMe) p.weaponIdx = sp.wi;
        if (typeof sp.bc === 'number') p.blinkCd = sp.bc;
        if (typeof sp.sh === 'number') p.shieldTimer = sp.sh;
        if (typeof sp.lb === 'number') p.leaderBoostTimer = sp.lb;
        p.alive = !!sp.a;
        p.parryTimer = sp.pr || 0;
        p.laserCharge = sp.lc || 0;
        p.downedTimer = sp.dn || 0;
        p.dmScore = sp.sc || 0;
        p.pvpKills = sp.pk || 0;
        p.aiKills = sp.ak || 0;
        p.deaths = sp.dt || 0;
        p.streak = sp.st || 0;
      });
    }
    if (Array.isArray(snap.enemies)) {
      while (this.enemies.length < snap.enemies.length) {
        const se = snap.enemies[this.enemies.length];
        this._spawnEnemyDirect(se.t || 'scout', se.x, se.z, false, se.t === 'boss' ? this.stageBossSpec : null);
      }
      for (let i = 0; i < this.enemies.length; i++) {
        const se = snap.enemies[i];
        const e = this.enemies[i];
        if (!se) { e.alive = false; continue; }
        e.alive = true;
        e.x = lerp(e.x, se.x, 0.55);
        e.z = lerp(e.z, se.z, 0.55);
        e.yaw = lerpAngle(e.yaw, se.y, 0.55);
        e.hp = se.hp;
        if (se.mhp) e.maxHp = se.mhp;
        e.phase2 = !!se.p2;
        e.transformTimer = se.tf || 0;
      }
    }
    if (Array.isArray(snap.bullets)) {
      this.bullets = snap.bullets.map(sb => ({
        x: sb.x, z: sb.z, yaw: sb.y, vx: Math.sin(sb.y) * 9, vz: Math.cos(sb.y) * 9,
        alive: true, team: sb.tm ? 'player' : 'enemy', color: sb.c || [1, 0.85, 0.35],
        radius: 0.14, dmg: 12, trail: []
      }));
    }
    if (Array.isArray(snap.powerups)) {
      this.powerups = snap.powerups.filter(spu => POWERUP_DEFS[spu.id]).map(spu => ({
        id: spu.id, def: POWERUP_DEFS[spu.id], x: spu.x, z: spu.z, life: 10, bob: this.time * 3, spawnScale: 1
      }));
    }
    if (Array.isArray(snap.wdrops)) {
      this.weaponDrops = snap.wdrops.map(sw => {
        const w = WEAPONS[sw.wi] || WEAPONS[0];
        const hex = w.color || '#ffd166';
        return {
          x: sw.x, z: sw.z, weaponIdx: sw.wi, wId: w.id, amt: sw.amt, name: w.name, icon: w.icon, colorHex: hex,
          rgb: [parseInt(hex.slice(1,3),16)/255, parseInt(hex.slice(3,5),16)/255, parseInt(hex.slice(5,7),16)/255],
          life: 12, bob: this.time * 3.5
        };
      });
    }
    if (Array.isArray(snap.mines)) {
      this.mines = snap.mines.map(sm => ({ x: sm.x, z: sm.z, team: 'player', armTimer: 0, life: 20, color: sm.c }));
    }
    if (snap.mode === 'clear' && this.mode !== 'clear') {
      this._finishStageClear();
    } else if (snap.mode === 'dm_over' && this.mode !== 'dm_over') {
      this.mode = 'dm_over';
      this.audio.updateEngine(false);
      this.audio.playVictory();
      if (this.ui.showScoreboard) this.ui.showScoreboard(this, true);
    } else if (snap.mode === 'gameover' && this.mode !== 'gameover') {
      this._triggerGameOver('SQUAD ELIMINATED');
    }
  }

  _drawTank(x, z, yaw, turretYaw, pitch, roll, recoil, treadOffset, opts) {
    const r = this.renderer;
    const m = this._m;
    const s = opts.scale || 1;
    const by = opts.y || 0;
    const em = opts.emissive || [0, 0, 0];

    // Modular Multi-Part Blender 4.0.2 Hero Tank (Hull + Tracks + Armor + Independent Turret + Recoiling Barrel!)
    if (opts.isModular && opts.hull && r.hasMesh(opts.hull)) {
      const spTex = opts.sprayTex || r.textures.steel;
      const specVal = opts.isGoldPrestige ? 0.92 : 0.72;
      const shineVal = opts.isGoldPrestige ? 92 : 68;
      const cloakAlpha = opts.cloaked ? 0.38 : 1.0;
      const cloakEm = opts.cloaked ? [0.22, 0.14, 0.42] : em;
      // 1. Hull
      mat4.compose(m, x, by, z, pitch, yaw, roll, s, s, s);
      r.drawMesh(opts.hull, m, { tex: spTex, color: opts.color, emissive: cloakEm, alpha: cloakAlpha, shininess: shineVal, spec: specVal, rim: 0.44 });
      // 2. Tracks / Chains
      if (opts.tracks && r.hasMesh(opts.tracks)) {
        r.drawMesh(opts.tracks, m, { tex: r.textures.tread, uvOffset: [0, -treadOffset], color: [0.92, 0.94, 0.98], shininess: 22, spec: 0.22, rim: 0.16 });
      }
      // 3. Optional Side Armor Kit
      if (opts.armor && r.hasMesh(opts.armor)) {
        r.drawMesh(opts.armor, m, { tex: spTex, color: opts.trim || opts.color, emissive: em, shininess: shineVal * 0.9, spec: specVal * 0.9, rim: 0.36 });
      }
      // 4. Independent Rotating Turret
      mat4.compose(m, x, by, z, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
      if (opts.turret && r.hasMesh(opts.turret)) {
        r.drawMesh(opts.turret, m, { tex: spTex, color: opts.color, emissive: em, shininess: shineVal, spec: specVal, rim: 0.46 });
      }
      // 5. Independent Recoiling Barrel
      const bfx = Math.sin(turretYaw), bfz = Math.cos(turretYaw);
      const rec = recoil * 0.16 * s;
      mat4.compose(m, x - bfx * rec, by, z - bfz * rec, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
      if (opts.barrel && r.hasMesh(opts.barrel)) {
        r.drawMesh(opts.barrel, m, { tex: r.textures.steel, color: opts.isGoldPrestige ? [1.0, 0.86, 0.35] : [0.72, 0.76, 0.82], emissive: em, shininess: 82, spec: 0.85, rim: 0.40 });
      }
      // 6. Topper perched on turret hatch
      if (opts.topper && opts.topper !== 'none') {
        const useDuckGlb = opts.topper === 'duck' && r.hasMesh('glb_duck_topper');
        const tMesh = useDuckGlb ? 'glb_duck_topper' :
                      opts.topper === 'flag' ? 'topperFlag' :
                      opts.topper === 'duck' ? 'topperDuck' :
                      opts.topper === 'mug' ? 'topperMug' :
                      opts.topper === 'radar' ? 'topperRadar' :
                      opts.topper === 'beacon' ? 'topperBeacon' : 'topperCrown';
        const tCol = useDuckGlb ? [1, 1, 1] :
                     opts.topper === 'duck' ? [1.0, 0.9, 0.18] :
                     opts.topper === 'mug' ? [0.95, 0.94, 0.90] :
                     opts.topper === 'radar' ? [0.65, 0.78, 0.92] :
                     opts.topper === 'flag' ? [0.95, 0.24, 0.22] :
                     opts.topper === 'beacon' ? (Math.floor(this.time * 8) % 2 === 0 ? [1.0, 0.25, 0.18] : [0.22, 0.82, 1.0]) :
                     [1.0, 0.84, 0.22];
        mat4.compose(m, x, by + (useDuckGlb ? 0.66 * s : 0.04 * s), z, pitch * 0.5, (opts.topper === 'beacon' || opts.topper === 'radar') ? this.time * 4.5 : turretYaw, roll * 0.5, s, s, s);
        r.drawMesh(tMesh, m, { color: tCol, shininess: 76, spec: 0.78 });
      }
      return;
    }

    // Sculpted CC0 textured GLB tank mode — rotate with turretYaw so cannon ALWAYS faces shot direction!
    if (opts.isGLB && opts.hull && r.hasMesh(opts.hull)) {
      const aimAngle = (turretYaw !== undefined && turretYaw !== null) ? turretYaw : yaw;
      const rec = recoil * 0.09;
      const fx = Math.sin(aimAngle), fz = Math.cos(aimAngle);
      mat4.compose(m, x - fx * rec, by, z - fz * rec, pitch, aimAngle, roll, s, s, s);
      r.drawMesh(opts.hull, m, {
        tex: opts.isBlenderEnemy ? r.textures.steel : undefined,
        color: opts.glbTint || [1, 1, 1],
        emissive: em,
        shininess: opts.isBlenderEnemy ? 74 : 64,
        spec: opts.isBlenderEnemy ? 0.75 : 0.65,
        rim: 0.46
      });
      // Optional sculpted topper right on top of the GLB turret
      if (opts.topper && opts.topper !== 'none') {
        if (opts.topper === 'duck' && r.hasMesh('glb_duck_topper')) {
          mat4.compose(m, x - fx * rec, 0.62 * s, z - fz * rec, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
          r.drawMesh('glb_duck_topper', m, { color: [1, 1, 1], shininess: 72, spec: 0.72, rim: 0.35 });
        } else {
          const tMesh = opts.topper === 'flag' ? 'topperFlag' :
                        opts.topper === 'duck' ? 'topperDuck' :
                        opts.topper === 'mug' ? 'topperMug' :
                        opts.topper === 'radar' ? 'topperRadar' :
                        opts.topper === 'beacon' ? 'topperBeacon' : 'topperCrown';
          const tCol = opts.topper === 'duck' ? [1.0, 0.9, 0.18] :
                       opts.topper === 'mug' ? [0.95, 0.94, 0.90] :
                       opts.topper === 'radar' ? [0.65, 0.78, 0.92] :
                       opts.topper === 'flag' ? [0.95, 0.24, 0.22] :
                       opts.topper === 'beacon' ? (Math.floor(this.time * 8) % 2 === 0 ? [1.0, 0.25, 0.18] : [0.22, 0.82, 1.0]) :
                       [1.0, 0.84, 0.22];
          mat4.compose(m, x - fx * rec, 0.08 * s, z - fz * rec, pitch * 0.5, (opts.topper === 'beacon' || opts.topper === 'radar') ? this.time * 4.5 : turretYaw, roll * 0.5, s, s, s);
          r.drawMesh(tMesh, m, {
            color: tCol,
            emissive: opts.topper === 'beacon' || opts.topper === 'crown' ? [tCol[0] * 0.4, tCol[1] * 0.4, tCol[2] * 0.4] : [0, 0, 0],
            shininess: 72,
            spec: 0.75
          });
        }
      }
      return;
    }

    // Hull & tracks (subtle riveted painted-metal texture for rich tactile finish!)
    mat4.compose(m, x, 0, z, pitch, yaw, roll, s, s, s);
    r.drawMesh(opts.hull || 'tankHull', m, {
      tex: r.textures.steel,
      color: opts.color,
      emissive: em,
      shininess: 68,
      spec: 0.72,
      rim: 0.42
    });
    r.drawMesh('tankTracks', m, {
      tex: r.textures.tread,
      uvOffset: [0, -treadOffset],
      color: [0.92, 0.94, 0.98],
      shininess: 18,
      spec: 0.16,
      rim: 0.12
    });
    r.drawMesh('tankWheels', m, {
      color: opts.trim || [0.3, 0.32, 0.36],
      shininess: 40,
      spec: 0.45
    });

    // Subtle headlights
    if (opts.headlight) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      for (const side of [-0.22, 0.22]) {
        mat4.compose(m, x + fx * 0.44 * s + rx * side * s, 0.29 * s, z + fz * 0.44 * s + rz * side * s, 0, yaw, 0, 0.08 * s, 0.07 * s, 0.04 * s);
        r.drawMesh('box', m, { color: opts.headlight, emissive: opts.headlight, unlit: true, castShadow: false });
      }
    }

    // Turret (painted riveted steel texture + crisp specular!)
    mat4.compose(m, x, 0, z, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
    r.drawMesh('tankTurret', m, {
      tex: r.textures.steel,
      color: opts.color,
      emissive: em,
      shininess: 76,
      spec: 0.78,
      rim: 0.44
    });

    // Garage Silly Topper right on top of the turret!
    if (opts.topper && opts.topper !== 'none') {
      const tMesh = opts.topper === 'flag' ? 'topperFlag' :
                    opts.topper === 'duck' ? 'topperDuck' :
                    opts.topper === 'mug' ? 'topperMug' :
                    opts.topper === 'radar' ? 'topperRadar' :
                    opts.topper === 'beacon' ? 'topperBeacon' : 'topperCrown';
      const tCol = opts.topper === 'duck' ? [1.0, 0.9, 0.18] :
                   opts.topper === 'mug' ? [0.95, 0.94, 0.90] :
                   opts.topper === 'radar' ? [0.65, 0.78, 0.92] :
                   opts.topper === 'flag' ? [0.95, 0.24, 0.22] :
                   opts.topper === 'beacon' ? (Math.floor(this.time * 8) % 2 === 0 ? [1.0, 0.25, 0.18] : [0.22, 0.82, 1.0]) :
                   [1.0, 0.84, 0.22];
      mat4.compose(m, x, opts.topper === 'duck' && r.hasMesh('glb_duck_topper') ? 0.64 * s : 0, z, pitch * 0.5, (opts.topper === 'beacon' || opts.topper === 'radar') ? this.time * 4.5 : turretYaw, roll * 0.5, s, s, s);
      const duckMesh = opts.topper === 'duck' && r.hasMesh('glb_duck_topper') ? 'glb_duck_topper' : tMesh;
      r.drawMesh(duckMesh, m, {
        color: duckMesh === 'glb_duck_topper' ? [1, 1, 1] : tCol,
        emissive: opts.topper === 'beacon' || opts.topper === 'crown' ? [tCol[0] * 0.4, tCol[1] * 0.4, tCol[2] * 0.4] : [0, 0, 0],
        shininess: 72,
        spec: 0.75
      });
    }

    // Dramatic Visual Upgrade Armor Kits (Lv2, Lv3, Lv4)!
    const tier = opts.tier || 1;
    if (tier >= 2) {
      mat4.compose(m, x, 0, z, pitch, yaw, roll, s, s, s);
      r.drawMesh('upgradeLv2', m, { color: [0.28, 0.32, 0.38], shininess: 64, spec: 0.65, rim: 0.25 });
    }
    if (tier >= 3) {
      mat4.compose(m, x, 0, z, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
      r.drawMesh('upgradeLv3', m, { color: opts.trim || [0.35, 0.88, 1.0], shininess: 76, spec: 0.78, rim: 0.35 });
    }
    if (tier >= 4) {
      mat4.compose(m, x, 0, z, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
      r.drawMesh('upgradeLv4', m, { color: [1.0, 0.82, 0.22], emissive: [0.22, 0.14, 0.02], shininess: 92, spec: 0.92, rim: 0.45 });
      mat4.compose(m, x, 0, z, pitch, yaw, roll, s, s, s);
      r.drawMesh('upgradeGlow', m, { color: [0.32, 0.95, 1.0], emissive: [0.28, 0.88, 1.0], unlit: true, castShadow: false });
    }

    // Recoil barrel
    const rec = recoil * 0.14;
    const bfx = Math.sin(turretYaw), bfz = Math.cos(turretYaw);
    mat4.compose(m, x - bfx * rec, 0, z - bfz * rec, pitch * 0.5, turretYaw, roll * 0.5, s, s, s);
    r.drawMesh(opts.barrel || 'tankBarrel', m, {
      color: opts.trim || [0.38, 0.4, 0.45],
      emissive: em,
      shininess: 76,
      spec: 0.8,
      rim: 0.3
    });
  }

  _traceAimRay(p, maxDist = 15.0) {
    const fx = Math.sin(p.turretYaw), fz = Math.cos(p.turretYaw);
    const step = 0.25;
    let lastX = p.x + fx * 0.65, lastZ = p.z + fz * 0.65;
    for (let d = 0.65; d <= maxDist; d += step) {
      const rx = p.x + fx * d;
      const rz = p.z + fz * d;
      if (Math.abs(rx) >= HALF_W || Math.abs(rz) >= HALF_H) {
        return { x: lastX, z: lastZ, dist: d, hitType: 'wall', entity: null };
      }
      // Enemy hit check first (generous lock silhouette)
      for (const e of this.enemies) {
        if (e.alive && Math.hypot(rx - e.x, rz - e.z) < (e.radius || 0.42) + 0.22) {
          return { x: e.x, z: e.z, dist: d, hitType: 'enemy', entity: e };
        }
      }
      // Explosive red barrel hit check
      for (const bar of this.barrels) {
        if (bar.alive && Math.hypot(rx - bar.x, rz - bar.z) < 0.44) {
          return { x: bar.x, z: bar.z, dist: d, hitType: 'barrel', entity: bar };
        }
      }
      // Brick / Concrete / Steel wall stop
      const [sc, sr] = this.worldToSub(rx, rz);
      if (this.getSub(sc, sr) !== SUB_EMPTY) {
        return { x: lastX, z: lastZ, dist: d, hitType: 'wall', entity: null };
      }
      lastX = rx; lastZ = rz;
    }
    return { x: lastX, z: lastZ, dist: maxDist, hitType: 'none', entity: null };
  }

  _syncFloatPopsDOM() {
    const items = [];
    const bars = [];
    const cw = this.renderer.canvas.clientWidth;
    const ch = this.renderer.canvas.clientHeight;
    for (const fp of this.floatPops) {
      if (mat4.project(this._proj, fp.x, fp.y, fp.z, this.renderer.vpMat, cw, ch)) {
        items.push({
          x: this._proj[0],
          y: this._proj[1],
          text: fp.text,
          color: fp.color,
          size: fp.size,
          alpha: clamp(fp.life / fp.maxLife * 1.4, 0, 1)
        });
      }
    }
    // Floating crisp world-space HP bars + Player Nameplates (with 👑 on #1 Leader!)
    let topDmScore = 0;
    if (this.gameMode === 'deathmatch') {
      for (const pl of this.players) if ((pl.dmScore || 0) > topDmScore) topDmScore = pl.dmScore;
    }
    for (const p of this.players) {
      if (!p.alive) continue;
      if (mat4.project(this._proj, p.x, 1.48, p.z, this.renderer.vpMat, cw, ch)) {
        const isLeader = this.gameMode === 'deathmatch' && topDmScore > 0 && (p.dmScore || 0) === topDmScore;
        const crown = isLeader ? '👑 ' : '';
        items.push({
          x: this._proj[0],
          y: this._proj[1],
          text: `${crown}${p.name || 'P' + (p.id + 1)}`,
          color: isLeader ? '#ffd166' : (p.colorHex || '#ffd166'),
          size: p.isBot ? 10.5 : (isLeader ? 13 : 12),
          alpha: p.isBot ? 0.72 : 0.96
        });
      }
      if (p.hp < p.maxHp && mat4.project(this._proj, p.x, 1.08, p.z, this.renderer.vpMat, cw, ch)) {
        bars.push({ x: this._proj[0], y: this._proj[1], pct: p.hp / p.maxHp, color: '#4ade80', alpha: 1, cls: 'player' });
      }
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const yOff = this.getElevAt(e.x, e.z) + (e.type === 'boss' ? 1.62 : 1.08);
      if (mat4.project(this._proj, e.x, yOff, e.z, this.renderer.vpMat, cw, ch)) {
        const pct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
        const col = pct > 0.6 ? '#4ade80' : (pct > 0.3 ? '#facc15' : '#ff4d4d');
        const cls = e.type === 'boss' ? 'boss' : (e.frozenTimer > 0 ? 'frozen' : (e.type === 'shielder' ? 'shielded' : 'enemy'));
        bars.push({ x: this._proj[0], y: this._proj[1], pct, color: col, alpha: (e.hp < e.maxHp || e.type === 'boss') ? 1 : 0.72, cls });
      }
    }
    this.ui.renderFloatPops(items, bars);

    // Interactive Dual-Reticle SVG HUD projection (cursor vs barrel impact + weakness tag!)
    if (this.ui.renderAimReticle) {
      const p0 = this.players[0];
      if (this.mode === 'playing' && p0 && p0.alive && p0.mouseAimActive && !this.splitScreen && this._lastAimRay) {
        const ray = this._lastAimRay;
        const locked = (p0.aimLag || 0) < 0.085;
        let curOk = mat4.project(this._proj, p0.aimX, 0.25, p0.aimZ, this.renderer.vpMat, cw, ch);
        const cx = this._proj[0], cy = this._proj[1];
        let impOk = mat4.project(this._proj, ray.x, ray.hitType === 'enemy' ? 0.55 : 0.25, ray.z, this.renderer.vpMat, cw, ch);
        const ix = this._proj[0], iy = this._proj[1];
        let tag = locked ? 'LOCK' : 'SLEW';
        let tagColor = locked ? '#ffc857' : '#38e8ff';
        let state = locked ? 'locked' : 'slew';
        if (ray.hitType === 'enemy' && ray.entity) {
          const wId = WEAPONS[p0.weaponIdx]?.id || 'shell';
          const weak = (ray.entity.spec?.weak || []).includes(wId);
          const resist = !weak && (ray.entity.spec?.resist || []).includes(wId);
          state = 'enemy';
          if (weak) { tag = `WEAK ×1.8`; tagColor = '#facc15'; }
          else if (resist) { tag = `RESIST`; tagColor = '#94a3b8'; }
          else { tag = ray.entity.type === 'boss' ? 'BOSS LOCK' : 'TARGET'; tagColor = '#ff5c5c'; }
        } else if (ray.hitType === 'barrel') {
          state = 'barrel'; tag = 'BOOM!'; tagColor = '#fb923c';
        }
        this.ui.renderAimReticle(curOk && impOk ? {
          cx, cy, ix, iy, locked, state, tag, tagColor,
          recoil: Math.min(1, p0.recoil || 0),
          laserCharge: clamp((p0.laserCharge || 0) / 3.5, 0, 1),
          degLag: Math.round(((p0.aimLag || 0) * 180) / Math.PI)
        } : null);
      } else {
        this.ui.renderAimReticle(null);
      }
    }
  }
}
