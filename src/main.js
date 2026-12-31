// Main entry point: wires WebGL2 renderer, audio, input, UI & RAF game loop

import { createTextures } from './textures.js?v=66';
import { Renderer3D } from './renderer.js?v=66';
import { registerAllModels } from './models.js?v=47';
import { preloadCC0Models } from './gltf.js?v=38';
import { SoundEngine, SOUND_PACKS, SFX_CATEGORIES } from './audio.js?v=50';
import { STAGES, POWERUP_DEFS, ENEMY_SPECS, WEAPONS, DEATHMATCH_MAPS } from './levels.js?v=66';
import { BattleCityGame } from './game.js?v=67';
import { KeybindManager, ACTIONS, GLOBAL_ACTIONS, formatKeyCode } from './keybinds.js?v=50';
import { GarageManager, PAINT_JOBS, SPRAY_PATTERNS, TOPPERS, CHASSIS_KITS, TRACK_KITS, ARMOR_KITS, TURRET_KITS, BARREL_STYLES, UPGRADE_DEFS, BLINK_COST, MAX_BLINK_CHARGES } from './garage.js?v=45';
import { getWeaponSvg } from './weaponIcons.js?v=39';
import { CAMPAIGN_MISSIONS, ProgressManager, formatTime } from './campaign.js?v=14';
import { NetworkAdapter, PLAYER_COLORS, TANK_STYLES } from './net.js?v=67';
import { CHARACTERS, getPortraitSvg } from './characters.js?v=14';

class InputManager {
  constructor(canvas, keybinds) {
    this.keybinds = keybinds;
    this.keys = new Set();
    this.mouseFire = false;
    this.mouseRight = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseActive = false;
    this.useMouseAim = !!keybinds.data.options.mouseAim;
    this.touchDir = { up: false, down: false, left: false, right: false };
    this.touchFire = false;
    this.touchDash = false;
    this.touchEmp = false;
    this.pendingCycle = false;
    this.pendingFire = false;
    this.pendingAlt = false;
    this.pendingDash = false;
    this.pendingEmp = false;
    this.pendingParry = false;
    this.pendingBlink = false;
    this.pendingPower = false;
    this.pendingCancel = false;
    this.captureCallback = null;
    this.onRightClickCycle = null;

    window.addEventListener('keydown', (e) => {
      if (this.captureCallback) {
        e.preventDefault();
        e.stopPropagation();
        this.captureCallback(e.code);
        return;
      }
      // Allow typing freely (English & Bulgarian Cyrillic!) inside inputs/textareas/selects
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const p1 = this.keybinds.data.p1;
      if (!this.keys.has(e.code)) {
        if (e.code === p1.cycle) this.pendingCycle = true;
        if (e.code === p1.fire) this.pendingFire = true;
        if (e.code === p1.alt) this.pendingAlt = true;
        if (e.code === p1.dash) this.pendingDash = true;
        if (e.code === p1.emp) this.pendingEmp = true;
        if (e.code === p1.parry) this.pendingParry = true;
        if (e.code === p1.blink) this.pendingBlink = true;
        if (e.code === (p1.power || 'KeyG')) this.pendingPower = true;
        if (e.code === 'Escape') this.pendingCancel = true;
      }
      this.keys.add(e.code);
      if (this.onKeyDown) this.onKeyDown(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseFire = false;
      this.mouseRight = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseActive = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseActive = true;
      if (e.button === 0 && this.keybinds.data.options.mouseFire) {
        this.mouseFire = true;
        this.pendingFire = true;
      }
      if (e.button === 2) {
        this.pendingCancel = true;
        const mode = this.keybinds.data.options.rightClickMode || 'secondary';
        if (mode === 'cycle') {
          if (this.onRightClickCycle) this.onRightClickCycle();
        } else if (mode === 'emp') {
          this.mouseRight = true;
          this.pendingEmp = true;
        } else if (mode === 'secondary') {
          this.mouseRight = true;
          this.pendingAlt = true;
        }
      } else if (e.button === 3 && this.onWheelCycle) {
        e.preventDefault();
        this.onWheelCycle(-1);
      } else if (e.button === 4 && this.onWheelCycle) {
        e.preventDefault();
        this.onWheelCycle(1);
      } else if (e.button === 1 && this.onRadialToggle) {
        e.preventDefault();
        this.onRadialToggle(true, e.clientX, e.clientY);
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
      if (e.button === 2) this.mouseRight = false;
      if (e.button === 1 && this.onRadialToggle) this.onRadialToggle(false, e.clientX, e.clientY);
    });
    canvas.addEventListener('wheel', (e) => {
      if (this.onWheelCycle) {
        this.onWheelCycle(e.deltaY > 0 ? 1 : -1);
      }
    }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  getPlayerInput(id, numPlayers, netSlot = null) {
    const k = this.keys;
    const cfg = this.keybinds.data;
    const rMode = cfg.options.rightClickMode || 'secondary';
    if (id === 0) {
      const b = cfg.p1;
      const useArrows = numPlayers === 1 && cfg.options.allowArrowsP1Solo;
      const up    = k.has(b.up) || (useArrows && k.has('ArrowUp')) || this.touchDir.up;
      const down  = k.has(b.down) || (useArrows && k.has('ArrowDown')) || this.touchDir.down;
      const left  = k.has(b.left) || (useArrows && k.has('ArrowLeft')) || this.touchDir.left;
      const right = k.has(b.right) || (useArrows && k.has('ArrowRight')) || this.touchDir.right;
      const fire  = k.has(b.fire) || (cfg.options.mouseFire && this.mouseFire) || this.touchFire || this.pendingFire;
      const alt   = k.has(b.alt) || (rMode === 'secondary' && this.mouseRight) || this.pendingAlt;
      const dash  = k.has(b.dash) || this.touchDash || this.pendingDash;
      const emp   = k.has(b.emp) || (rMode === 'emp' && this.mouseRight) || this.touchEmp || this.pendingEmp;
      const parry = k.has(b.parry) || this.pendingParry;
      const blink = this.pendingBlink;
      const power = this.pendingPower;
      const cancel = this.pendingCancel;
      const confirmBlink = this.pendingFire || this.mouseFire;
      let cycle = this.pendingCycle;
      let mx = (right ? 1 : 0) - (left ? 1 : 0);
      let mz = (down ? 1 : 0) - (up ? 1 : 0);
      let gFire = false, gAlt = false, gDash = false, gEmp = false;

      // Full HTML5 Gamepad API support (Left Stick / D-Pad, A/RT Fire, X/LT Alt, B Dash, Y EMP, LB/RB Cycle!)
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads && pads[0];
      if (pad) {
        const ax = Math.abs(pad.axes[0] || 0) > 0.25 ? pad.axes[0] : 0;
        const az = Math.abs(pad.axes[1] || 0) > 0.25 ? pad.axes[1] : 0;
        if (Math.abs(ax) > 0 || Math.abs(az) > 0) { mx = ax; mz = az; }
        if (pad.buttons[12]?.pressed) mz = -1;
        if (pad.buttons[13]?.pressed) mz = 1;
        if (pad.buttons[14]?.pressed) mx = -1;
        if (pad.buttons[15]?.pressed) mx = 1;
        gFire = !!(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
        gAlt  = !!(pad.buttons[2]?.pressed || pad.buttons[6]?.pressed);
        gDash = !!(pad.buttons[1]?.pressed);
        gEmp  = !!(pad.buttons[3]?.pressed);
        if ((pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) && !this._padCycleHeld) {
          cycle = true;
          this._padCycleHeld = true;
        } else if (!pad.buttons[4]?.pressed && !pad.buttons[5]?.pressed) {
          this._padCycleHeld = false;
        }
      }

      this.pendingCycle = false;
      this.pendingFire = false;
      this.pendingAlt = false;
      this.pendingDash = false;
      this.pendingEmp = false;
      this.pendingParry = false;
      this.pendingBlink = false;
      this.pendingPower = false;
      this.pendingCancel = false;
      return { x: mx, z: mz, fire: fire || gFire, alt: alt || gAlt, dash: dash || gDash, emp: emp || gEmp, parry, blink, power, cancel, confirmBlink, cycle };
    }
    // Player 2 (local co-op / split-screen + Gamepad 2 + optional Online P2!)
    const b = cfg.p2;
    let mx = (k.has(b.right) ? 1 : 0) - (k.has(b.left) ? 1 : 0);
    let mz = (k.has(b.down) ? 1 : 0) - (k.has(b.up) ? 1 : 0);
    let fire = k.has(b.fire);
    let alt = k.has(b.alt);
    let dash = k.has(b.dash);
    let emp = k.has(b.emp);
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad2 = pads && pads[1];
    if (pad2) {
      const ax = Math.abs(pad2.axes[0] || 0) > 0.2 ? pad2.axes[0] : 0;
      const az = Math.abs(pad2.axes[1] || 0) > 0.2 ? pad2.axes[1] : 0;
      if (Math.abs(ax) > 0 || Math.abs(az) > 0) { mx = ax; mz = az; }
      if (pad2.buttons[12]?.pressed) mz = -1;
      if (pad2.buttons[13]?.pressed) mz = 1;
      if (pad2.buttons[14]?.pressed) mx = -1;
      if (pad2.buttons[15]?.pressed) mx = 1;
      if (pad2.buttons[0]?.pressed || pad2.buttons[7]?.pressed) fire = true;
      if (pad2.buttons[2]?.pressed || pad2.buttons[6]?.pressed) alt = true;
      if (pad2.buttons[1]?.pressed) dash = true;
      if (pad2.buttons[3]?.pressed) emp = true;
    }
    if (this.net && this.net.role === 'host' && this.net.isInLobby()) {
      const slotKey = typeof netSlot === 'number' ? netSlot : id;
      const ri = (this.net.remoteInputs && this.net.remoteInputs[slotKey]) || (slotKey === 1 ? this.net.remoteInput : null);
      if (ri) {
        const out = {
          x: ri.x || 0, z: ri.z || 0,
          fire: !!ri.fire, alt: !!ri.alt,
          dash: !!ri.dash, emp: !!ri.emp,
          parry: !!ri.parry, blink: !!ri.blink,
          power: !!ri.power, cancel: !!ri.cancel,
          confirmBlink: !!ri.confirmBlink, cycle: !!ri.cycle
        };
        // Consume one-shot triggers on host so a single guest press doesn't repeat across frames
        ri.dash = false; ri.emp = false; ri.parry = false; ri.blink = false;
        ri.power = false; ri.cancel = false; ri.confirmBlink = false; ri.cycle = false;
        return out;
      }
      return { x: 0, z: 0, fire: false, alt: false, dash: false, emp: false, parry: false, blink: false, power: false, cancel: false, confirmBlink: false, cycle: false };
    }
    return { x: mx, z: mz, fire, alt, dash, emp, parry: false, blink: false, power: false, cycle: false };
  }
}

class UIController {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      title: document.getElementById('title-overlay'),
      pause: document.getElementById('pause-overlay'),
      clear: document.getElementById('clear-overlay'),
      gameover: document.getElementById('gameover-overlay'),
      curtain: document.getElementById('stage-curtain'),
      curtainTitle: document.getElementById('curtain-title'),
      curtainTheme: document.getElementById('curtain-theme'),
      score: document.getElementById('hud-score'),
      high: document.getElementById('hud-high'),
      combo: document.getElementById('hud-combo'),
      stageLabel: document.getElementById('hud-stage-label'),
      themeLabel: document.getElementById('hud-theme-label'),
      camLabel: document.getElementById('cam-label'),
      muteIcon: document.getElementById('mute-icon'),
      roster: document.getElementById('enemy-roster'),
      p1Lives: document.getElementById('hud-p1-lives'),
      p1Hp: document.getElementById('hud-p1-hp'),
      p1Mark: document.getElementById('hud-p1-mark'),
      p1Tier: document.getElementById('hud-p1-tier'),
      p2Card: document.getElementById('p2-card'),
      p2Lives: document.getElementById('hud-p2-lives'),
      p2Hp: document.getElementById('hud-p2-hp'),
      p2Tier: document.getElementById('hud-p2-tier'),
      arsenalDock: document.getElementById('arsenal-dock'),
      nesP1Score: document.getElementById('nes-p1-score'),
      nesHighScore: document.getElementById('nes-high-score'),
      nesViewVal: document.getElementById('nes-view-val'),
      nesStageVal: document.getElementById('nes-stage-val'),
      dashFill: document.getElementById('dash-fill'),
      empFill: document.getElementById('emp-fill'),
      chipDash: document.getElementById('chip-dash'),
      chipEmp: document.getElementById('chip-emp'),
      puStrip: document.getElementById('powerup-strip'),
      hqStatus: document.getElementById('hq-status'),
      hqText: document.getElementById('hq-status-text'),
      bossWrap: document.getElementById('boss-bar-wrap'),
      bossFill: document.getElementById('boss-fill'),
      banner: document.getElementById('event-banner'),
      bIcon: document.getElementById('event-icon'),
      bTitle: document.getElementById('event-title'),
      bSub: document.getElementById('event-sub'),
      flash: document.getElementById('screen-flash'),
      floatLayer: document.getElementById('floating-layer'),
      clearNum: document.getElementById('clear-stage-num'),
      clearStats: document.getElementById('clear-stats'),
      goReason: document.getElementById('go-reason'),
      goStats: document.getElementById('go-stats'),
      dashKey: document.getElementById('hud-dash-key'),
      empKey: document.getElementById('hud-emp-key'),
      titleSummary: document.getElementById('title-controls-summary'),
      pauseSummary: document.getElementById('pause-controls-summary'),
      guideCamKey: document.getElementById('guide-cam-key'),
      helpOverlay: document.getElementById('help-overlay'),
      rebindBanner: document.getElementById('rebind-banner'),
      rebindTarget: document.getElementById('rebind-target'),
      rebindFeedback: document.getElementById('rebind-feedback')
    };
    this.toastTimer = 0;
    this.radioTimer = 0;
    this.lastRosterSig = '';
    this.lastArsenalSig = '';
    this.floatPool = [];
    this.hpBarPool = [];
  }

  setScreen(name) {
    this.el.title.classList.toggle('hidden', name !== 'title');
    this.el.pause.classList.toggle('hidden', name !== 'pause');
    this.el.clear.classList.toggle('hidden', name !== 'clear');
    this.el.gameover.classList.toggle('hidden', name !== 'gameover');
    this.el.hud.classList.toggle('hidden', name === 'title');
  }

  showRadio(who, mood, text, speakerOverride = null, bossHex = '#e04f3e') {
    const wrap = document.getElementById('radio-intercom');
    if (!wrap) return;
    const ch = CHARACTERS[who] || { name: speakerOverride || 'BOSS', accent: '#ff6b57' };
    wrap.style.setProperty('--ri-accent', who === 'boss' ? bossHex : ch.accent);
    document.getElementById('ri-portrait').innerHTML = getPortraitSvg(who, mood, bossHex);
    document.getElementById('ri-name').textContent = speakerOverride || ch.name;
    document.getElementById('ri-text').textContent = `"${text}"`;
    wrap.classList.remove('hidden');
    clearTimeout(this.radioTimer);
    this.radioTimer = setTimeout(() => wrap.classList.add('hidden'), 3600);
  }

  showCurtain(title, theme, banter = null, meta = null) {
    this.el.curtainTitle.textContent = title;
    this.el.curtainTheme.textContent = theme;
    const codeEl = document.getElementById('curtain-code');
    const shapeEl = document.getElementById('curtain-shape');
    const intelEl = document.getElementById('curtain-intel');
    if (codeEl) codeEl.textContent = meta?.code || title;
    if (shapeEl) shapeEl.textContent = meta?.shapeName || theme;
    if (intelEl) {
      if (meta && meta.enemyCounts) {
        const badges = Object.entries(meta.enemyCounts).map(([t, n]) => {
          const spec = ENEMY_SPECS[t];
          const hex = spec ? `rgb(${spec.color.map(c => Math.round(c * 255)).join(',')})` : '#ffc857';
          return `<span class="op-intel-chip"><i style="background:${hex}"></i><strong>${n}×</strong> ${t.toUpperCase()}</span>`;
        }).join('');
        const bossHtml = meta.bossName ? `<span class="op-intel-chip boss">👑 ${meta.bossName}</span>` : '';
        intelEl.innerHTML = badges + bossHtml;
      } else {
        intelEl.innerHTML = '';
      }
    }
    const bWrap = document.getElementById('curtain-banter');
    if (bWrap) {
      if (banter && banter.line) {
        const bp = document.getElementById('banter-portrait');
        if (bp) {
          const isHq = !banter.speaker || banter.speaker.includes('HQ') || banter.speaker.includes('WORKSHOP');
          bp.innerHTML = getPortraitSvg(isHq ? 'pip' : 'boss', isHq ? 'smug' : 'neutral', '#c0392b');
        }
        document.getElementById('banter-speaker').textContent = banter.speaker || 'CMDR. PIP';
        document.getElementById('banter-line').textContent = `"${banter.line}"`;
        bWrap.classList.remove('hidden');
      } else {
        bWrap.classList.add('hidden');
      }
    }
    this.el.curtain.classList.remove('hidden');
  }

  hideCurtain() {
    this.el.curtain.classList.add('hidden');
  }

  setCameraLabel(label) {
    this.el.camLabel.textContent = label;
  }

  setMuteIcon(muted) {
    this.el.muteIcon.innerHTML = muted
      ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
      : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  }

  showToast(icon, title, sub, color) {
    this.el.bIcon.textContent = icon;
    this.el.bTitle.textContent = title;
    this.el.bTitle.style.color = color || '#ffd166';
    this.el.bSub.textContent = sub;
    this.el.banner.style.borderColor = color || '#ffd166';
    this.el.banner.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.banner.classList.add('hidden'), 2400);
  }

  showStageClear(game) {
    const p1 = game.players[0];
    this.el.clearNum.textContent = String(game.stageIndex + 1).padStart(2, '0');
    const portEl = document.getElementById('clear-portrait');
    if (portEl) portEl.innerHTML = `<img src="./assets/portraits/pip_cheering.png" alt="CMDR. PIP" style="width:68px;height:68px;border-radius:6px;object-fit:cover;border:1px solid rgba(255,200,87,0.6);" onerror="this.style.display='none'" />`;
    const qEl = document.getElementById('clear-quote');
    const lines = [
      'Invoices stamped! Eagle is safe and the auditors are mildly impressed.',
      'Sector cleared under budget. (Barely. Do not check the missile receipt.)',
      'Tell Commandant Brick his leased paint job is non-refundable!',
      'Zero paperwork lost. Maximum tactical spending achieved!'
    ];
    if (qEl) qEl.textContent = lines[game.stageIndex % lines.length];

    const zeroLoss = p1 && p1.lives >= 3;
    const highKills = game.stageKills >= 12;
    const medalsEl = document.getElementById('clear-medals');
    if (medalsEl) {
      medalsEl.innerHTML = `
        <div class="vic-medal on"><span class="m-ico">★</span><div><strong>SECTOR CLEARED</strong><span>Eagle intact</span></div></div>
        <div class="vic-medal${zeroLoss ? ' on' : ''}"><span class="m-ico">🛡</span><div><strong>ZERO LOSS</strong><span>${zeroLoss ? 'Earned!' : 'Keep all lives'}</span></div></div>
        <div class="vic-medal${highKills ? ' on' : ''}"><span class="m-ico">🎯</span><div><strong>TANK ACE</strong><span>${game.stageKills} kills</span></div></div>
      `;
    }
    const g = game.garage ? game.garage.data : null;
    this.el.clearStats.innerHTML = `
      <div class="vic-stat"><div class="s-label">TOTAL SCORE</div><div class="s-val gold">${game.score.toLocaleString()}</div></div>
      <div class="vic-stat"><div class="s-label">HIGH SCORE</div><div class="s-val">${game.highScore.toLocaleString()}</div></div>
      <div class="vic-stat"><div class="s-label">HOSTILES DOWN</div><div class="s-val">${game.stageKills}</div></div>
      <div class="vic-stat"><div class="s-label">CRATES SECURED</div><div class="s-val">${game.stagePowerups}</div></div>
      ${g ? `<div class="vic-stat wide"><div class="s-label">WAR CHEST BALANCE</div><div class="s-val cyan">⚙ ${g.scrap} &nbsp; ⚡ ${g.cells} &nbsp; ◆ ${g.cores}</div></div>` : ''}
    `;
    this.setScreen('clear');
  }

  showGameOver(game, reason) {
    this.el.goReason.textContent = reason;
    this.el.goStats.innerHTML = `
      <div class="stat-box"><div class="s-label">FINAL SCORE</div><div class="s-val">${game.score.toLocaleString()}</div></div>
      <div class="stat-box"><div class="s-label">HIGH SCORE</div><div class="s-val">${game.highScore.toLocaleString()}</div></div>
      <div class="stat-box"><div class="s-label">STAGE REACHED</div><div class="s-val">${game.stageIndex + 1}</div></div>
      <div class="stat-box"><div class="s-label">DESTROYED</div><div class="s-val">${game.stageKills}</div></div>
    `;
    this.setScreen('gameover');
  }

  syncHud(game) {
    this.el.score.textContent = String(game.score).padStart(6, '0');
    this.el.high.textContent = String(game.highScore).padStart(6, '0');
    if (this.el.nesP1Score) this.el.nesP1Score.textContent = String(game.score).padStart(6, '0');
    if (this.el.nesHighScore) this.el.nesHighScore.textContent = String(game.highScore).padStart(6, '0');
    if (game.gameMode === 'survival') {
      this.el.stageLabel.textContent = `WAVE ${game.survivalWave}`;
      this.el.themeLabel.textContent = formatTime(game.survivalTime);
    } else {
      this.el.stageLabel.textContent = `OP-${String(game.stageIndex + 1).padStart(2, '0')}`;
      this.el.themeLabel.textContent = game.theme.name;
    }
    const leftCount = game.enemies.filter(e => e.alive).length + game.spawnSparks.length + game.enemyQueue.length;
    const ecEl = document.getElementById('hud-enemies-left');
    if (ecEl) ecEl.textContent = String(leftCount);

    if (game.combo > 1) {
      this.el.combo.textContent = `×${game.combo}`;
      this.el.combo.classList.remove('hidden');
    } else {
      this.el.combo.classList.add('hidden');
    }

    // Screen flash
    this.el.flash.style.background = game.flashColor;
    this.el.flash.style.opacity = String(game.flashAlpha);

    // P1 & P2 status
    const p1 = game.players[0];
    if (p1) {
      this.el.p1Lives.textContent = String(Math.max(0, p1.lives));
      const stars = this.el.p1Tier.querySelectorAll('.star');
      stars.forEach((s, idx) => s.classList.toggle('on', idx < p1.tier));
      const marks = ['MK I', 'MK II', 'MK III', 'APEX IV'];
      if (this.el.p1Mark) this.el.p1Mark.textContent = marks[Math.min(3, Math.max(0, p1.tier - 1))];
      if (this.el.p1Hp) {
        const pct = Math.max(0, Math.min(100, (p1.hp / Math.max(1, p1.maxHp)) * 100));
        const col = pct > 60 ? '#4ade80' : (pct > 30 ? '#facc15' : '#ff4d4d');
        const arm = Math.round(p1.armor || 0);
        const armHtml = arm > 0 ? `<span class="hud-armor-badge" title="Armor Plating absorbs damage before HP">🛡${arm}</span>` : '';
        this.el.p1Hp.innerHTML = `<div class="hud-hp-bar"><div class="hud-hp-fill" style="width:${pct}%;background:${col}"></div><span class="hud-hp-txt">${Math.round(p1.hp)}/${Math.round(p1.maxHp)}</span></div>${armHtml}`;
      }

      const dCharges = p1.dashCharges !== undefined ? p1.dashCharges : 2;
      const dMax = p1.dashMaxCharges || 2;
      const dashPct = dCharges >= dMax ? 100 : Math.max(0, Math.min(1, (p1.dashRecharge || 0) / (p1.dashRechargeDur || 7.5))) * 100;
      const dashCount = document.getElementById('hud-dash-count');
      if (dashCount) dashCount.textContent = `${dCharges}/${dMax}`;
      this.el.dashFill.style.width = `${dashPct}%`;
      this.el.chipDash.classList.toggle('ready', dCharges > 0);

      const empPct = Math.round(p1.empCharge * 100);
      this.el.empFill.style.width = `${empPct}%`;
      this.el.chipEmp.classList.toggle('ready', empPct >= 100);

      const parryFill = document.getElementById('parry-fill');
      const chipParry = document.getElementById('chip-parry');
      const parryPct = Math.max(0, Math.min(1, 1 - (p1.parryCd || 0) / 7.5)) * 100;
      if (parryFill) parryFill.style.width = `${parryPct}%`;
      if (chipParry) chipParry.classList.toggle('ready', parryPct >= 99);

      const pwrFill = document.getElementById('power-fill');
      const chipPwr = document.getElementById('chip-power');
      const pwrPct = Math.max(0, Math.min(1, 1 - (p1.powerCd || 0) / (p1.powerCdDur || 16))) * 100;
      if (pwrFill) pwrFill.style.width = `${pwrPct}%`;
      if (chipPwr) chipPwr.classList.toggle('ready', pwrPct >= 99);

      const blinkCount = document.getElementById('hud-blink-count');
      const blinkFill = document.getElementById('blink-fill');
      const chipBlink = document.getElementById('chip-blink');
      const bCd = p1.blinkCd || 0;
      const bDur = p1.blinkCdDur || 12.0;
      const bPct = Math.max(0, Math.min(1, 1 - bCd / bDur)) * 100;
      if (blinkCount) blinkCount.textContent = bCd > 0 ? `${Math.ceil(bCd)}s` : 'RDY';
      if (blinkFill) blinkFill.style.width = `${bPct}%`;
      if (chipBlink) chipBlink.classList.toggle('ready', bCd <= 0);

      const pauseObj = document.getElementById('pause-objective');
      if (pauseObj) {
        pauseObj.textContent = game.gameMode === 'survival'
          ? `SURVIVAL · WAVE ${game.survivalWave} · ${formatTime(game.survivalTime)}`
          : `OP-${String(game.stageIndex + 1).padStart(2, '0')} · ${game.theme.name} · DEFEND EAGLE HQ`;
      }

      // Update Secondary Arsenal Dock — ALL 8 Special Weapons (1–8) unlocked + Clear LMB vs RMB badges!
      const aSig = `${p1.weaponIdx}:${p1.ammo.join(',')}`;
      if (aSig !== this.lastArsenalSig && this.el.arsenalDock) {
        this.lastArsenalSig = aSig;
        const svgLmb = `<svg width="13" height="16" viewBox="0 0 14 18" fill="none"><rect x="1" y="1" width="12" height="16" rx="6" stroke="#94a3b8" stroke-width="1.4"/><path d="M1.5 7V6A4.5 4.5 0 0 1 6.5 1.5H7V7H1.5Z" fill="#ffd166"/><line x1="7" y1="1.5" x2="7" y2="7.5" stroke="#94a3b8" stroke-width="1.1"/><line x1="1.5" y1="7.5" x2="12.5" y2="7.5" stroke="#94a3b8" stroke-width="1.1"/></svg>`;
        const svgRmb = `<svg width="13" height="16" viewBox="0 0 14 18" fill="none"><rect x="1" y="1" width="12" height="16" rx="6" stroke="#94a3b8" stroke-width="1.4"/><path d="M7 1.5H7.5A4.5 4.5 0 0 1 12.5 6V7H7V1.5Z" fill="#38e8ff"/><line x1="7" y1="1.5" x2="7" y2="7.5" stroke="#94a3b8" stroke-width="1.1"/><line x1="1.5" y1="7.5" x2="12.5" y2="7.5" stroke="#94a3b8" stroke-width="1.1"/></svg>`;
        this.el.arsenalDock.innerHTML = `
          <div class="mouse-btn-badge lmb" title="Left-Click: Always fires your regular Main Cannon (Unlimited Ammo)">
            ${svgLmb}<div>LMB<span>CANNON ∞</span></div>
          </div>
          <div class="mouse-btn-badge rmb" title="Right-Click: Fires selected Special Weapon · Scroll Wheel or Hold Q for Radial Wheel">
            ${svgRmb}<div>RMB<span>Q / WHEEL</span></div>
          </div>
          ${WEAPONS.map((w, i) => {
            const ammoVal = p1.ammo[i] || 0;
            const isSel = i === p1.weaponIdx;
            const isCompact = !isSel && ammoVal <= 0;
            const rmbTag = isSel ? `<span class="w-rmb-tag">${w.id === 'laser' ? 'HOLD 2.5s' : 'RMB'}</span>` : '';
            return `
            <button class="weapon-slot${isSel ? ' active' : ''}${ammoVal <= 0 ? ' empty' : ''}${isCompact ? ' compact' : ''}" data-slot="${i}" style="--wc:${w.color}" title="${w.name} [${w.dmgLabel} · ${w.trait}] — Key ${i + 1}, Scroll, or Hold Q: ${w.desc}">
              <span class="w-key">${i + 1}</span>
              <span class="w-icon"><img class="w-art-icon" src="./assets/icons/weapons/${w.id}.png" alt="${w.name}" onerror="this.style.display='none'" /></span>
              ${isCompact ? '' : `<span class="w-meta"><span class="w-name">${w.name} ${rmbTag}</span><span class="w-ammo">${ammoVal}/${Math.round(w.maxAmmo * (p1.ammoRegenMult || 1))}</span></span>`}
            </button>`;
          }).join('')}
        `;
        this.el.arsenalDock.querySelectorAll('.weapon-slot').forEach(btn => {
          btn.addEventListener('click', () => game.selectWeapon(game.localPlayerSlot || 0, Number(btn.dataset.slot)));
        });
      }
    }

    const p2 = game.players[1];
    if (p2) {
      this.el.p2Card.classList.remove('hidden');
      this.el.p2Lives.textContent = String(Math.max(0, p2.lives));
      const stars = this.el.p2Tier.querySelectorAll('.star');
      stars.forEach((s, idx) => s.classList.toggle('on', idx < p2.tier));
      if (this.el.p2Hp) {
        const pct = Math.max(0, Math.min(100, (p2.hp / Math.max(1, p2.maxHp)) * 100));
        const col = pct > 60 ? '#4ade80' : (pct > 30 ? '#facc15' : '#ff4d4d');
        this.el.p2Hp.innerHTML = `<div class="hud-hp-bar"><div class="hud-hp-fill" style="width:${pct}%;background:${col}"></div><span class="hud-hp-txt">${Math.round(p2.hp)}/${Math.round(p2.maxHp)}</span></div>`;
      }
    } else {
      this.el.p2Card.classList.add('hidden');
    }

    // Enemy roster pips (remaining queue + active enemies)
    const remaining = [
      ...game.enemies.filter(e => e.alive).map(e => ({ type: e.type, bonus: e.bonus })),
      ...game.spawnSparks.map(s => ({ type: s.type, bonus: s.bonus })),
      ...game.enemyQueue
    ];
    const sig = remaining.map(r => `${r.type[0]}${r.bonus ? 1 : 0}`).join('');
    if (sig !== this.lastRosterSig) {
      this.lastRosterSig = sig;
      this.el.roster.innerHTML = remaining
        .map(r => `<span class="enemy-pip ${r.type}${r.bonus ? ' bonus' : ''}"></span>`)
        .join('');
    }

    // Boss HP bar with stage commander's Military Unit / Transformed Robot form!
    const boss = game.enemies.find(e => e.alive && e.type === 'boss');
    if (boss) {
      this.el.bossWrap.classList.remove('hidden');
      const formLabel = boss.phase2 ? (boss.spec.mechLabel || 'COMBAT ROBOT') : (boss.spec.unitLabel || 'MILITARY UNIT');
      this.el.bossWrap.querySelector('.boss-title').textContent = `⚠ ${boss.bossName || 'STAGE BOSS'} · ${formLabel}`;
      this.el.bossFill.style.width = `${Math.max(0, boss.hp / boss.maxHp) * 100}%`;
    } else if (game.bossPhase === 'intro' && game.stageBossSpec) {
      this.el.bossWrap.classList.remove('hidden');
      const unitLbl = game.stageBossSpec.unitLabel ? ` · ${game.stageBossSpec.unitLabel}` : '';
      this.el.bossWrap.querySelector('.boss-title').textContent = `⚠ BOSS INCOMING: ${game.stageBossSpec.name}${unitLbl}`;
      this.el.bossFill.style.width = '100%';
    } else {
      this.el.bossWrap.classList.add('hidden');
    }

    // Live Chaos Deathmatch Mini-Scoreboard Strip — hide Campaign clutter from Top Bar in Deathmatch!
    const dmBar = document.getElementById('dm-live-bar');
    const isDm = game.gameMode === 'deathmatch' && game.mode === 'playing';
    const stagePill = document.querySelector('.hud-stage-pill');
    if (stagePill) stagePill.classList.toggle('hidden', isDm);
    document.querySelector('.hud-chip-group')?.classList.toggle('hidden', isDm);
    if (this.el.p1Lives) this.el.p1Lives.classList.toggle('hidden', isDm);
    if (this.el.p1Mark) this.el.p1Mark.classList.toggle('hidden', isDm);
    if (this.el.p2Card && isDm) this.el.p2Card.classList.add('hidden');
    if (this.el.hqStatus) this.el.hqStatus.classList.toggle('hidden', isDm);
    const radioEl = document.getElementById('radio-intercom');
    if (radioEl && isDm) radioEl.classList.add('hidden');
    if (dmBar) {
      dmBar.classList.toggle('hidden', !isDm);
      if (isDm) {
        const tEl = document.getElementById('dm-timer');
        if (tEl) {
          tEl.textContent = `⏱ ${formatTime(game.dmTimer || 0)} · TAB`;
          tEl.classList.toggle('overtime', !!game.dmOvertime);
        }
        const sorted = [...game.players].sort((a, b) => (b.dmScore || 0) - (a.dmScore || 0));
        const topScore = sorted[0]?.dmScore || 0;
        const pillsEl = document.getElementById('dm-pills');
        if (pillsEl) {
          pillsEl.innerHTML = sorted.map((pl) => {
            const isLead = topScore > 0 && (pl.dmScore || 0) === topScore;
            const bty = isLead ? '👑 ' : '';
            return `<span class="dm-pill${isLead ? ' leader' : ''}" style="border-left-color:${pl.colorHex || '#ffd166'}"><span>${bty}${pl.name}</span><strong>${pl.dmScore || 0}</strong></span>`;
          }).join('');
        }
        const evEl = document.getElementById('dm-event-pill');
        if (evEl) {
          evEl.textContent = game.dmChaosLabel || '';
          evEl.classList.toggle('hidden', !game.dmChaosLabel);
        }
      }
    }

    // HQ pill (hidden in Chaos Deathmatch — no bunker in PVP!)
    if (!isDm) {
      if (!game.hqAlive) {
        this.el.hqStatus.className = 'hq-pill danger';
        this.el.hqText.textContent = 'BASE LOST';
      } else if (game.fortressTimer > 0) {
        this.el.hqStatus.className = 'hq-pill fortified';
        this.el.hqText.textContent = `STEEL ${Math.ceil(game.fortressTimer)}S`;
      } else {
        const threat = game.enemies.some(e => e.alive && Math.hypot(e.x, e.z - 6) < 3.6);
        this.el.hqStatus.className = threat ? 'hq-pill danger' : 'hq-pill';
        this.el.hqText.textContent = threat ? 'HQ UNDER FIRE' : 'BASE SECURE';
      }
    }

    // Active Power-ups Strip
    const active = [];
    if (p1) {
      const check = (id, timer) => {
        if (timer > 0) active.push({ def: POWERUP_DEFS[id], t: timer, max: POWERUP_DEFS[id].dur });
      };
      check('shield', p1.shieldTimer);
      check('triple', p1.tripleTimer);
      check('laser', p1.laserTimer);
      check('missile', p1.missileTimer);
      check('turbo', p1.turboTimer);
      check('hover', p1.hoverTimer);
    }
    if (game.freezeTimer > 0) active.push({ def: POWERUP_DEFS.freeze, t: game.freezeTimer, max: POWERUP_DEFS.freeze.dur });
    if (game.fortressTimer > 0) active.push({ def: POWERUP_DEFS.fortress, t: game.fortressTimer, max: POWERUP_DEFS.fortress.dur });
    const p1Drone = game.drones.find(d => d.owner === p1);
    if (p1Drone) active.push({ def: POWERUP_DEFS.drone, t: p1Drone.life, max: POWERUP_DEFS.drone.dur });

    this.el.puStrip.innerHTML = active.map(a => `
      <div class="pu-chip" style="--accent:${a.def.color}">
        <span class="pu-chip-icon">${a.def.icon}</span>
        <div class="pu-chip-body">
          <div class="pu-chip-name">${a.def.short} ${Math.ceil(a.t)}s</div>
          <div class="pu-chip-bar"><div class="pu-chip-fill" style="width:${Math.min(100, (a.t / a.max) * 100)}%"></div></div>
        </div>
      </div>
    `).join('');
  }

  renderFloatPops(items, bars = []) {
    while (this.floatPool.length < items.length) {
      const div = document.createElement('div');
      div.className = 'float-pop';
      this.el.floatLayer.appendChild(div);
      this.floatPool.push(div);
    }
    for (let i = 0; i < this.floatPool.length; i++) {
      const el = this.floatPool[i];
      if (i < items.length) {
        const it = items[i];
        el.style.display = 'block';
        el.style.left = `${it.x}px`;
        el.style.top = `${it.y}px`;
        el.style.color = it.color;
        el.style.fontSize = `${it.size}px`;
        el.style.opacity = String(it.alpha);
        el.textContent = it.text;
      } else {
        el.style.display = 'none';
      }
    }

    // World-space Armor / Enemy HP bars
    while (this.hpBarPool.length < bars.length) {
      const wrap = document.createElement('div');
      wrap.className = 'world-hp-bar';
      const fill = document.createElement('div');
      fill.className = 'world-hp-fill';
      wrap.appendChild(fill);
      this.el.floatLayer.appendChild(wrap);
      this.hpBarPool.push({ wrap, fill });
    }
    for (let i = 0; i < this.hpBarPool.length; i++) {
      const slot = this.hpBarPool[i];
      if (i < bars.length) {
        const b = bars[i];
        slot.wrap.className = `world-hp-bar ${b.cls || 'enemy'}`;
        slot.wrap.style.display = 'block';
        slot.wrap.style.left = `${b.x}px`;
        slot.wrap.style.top = `${b.y}px`;
        slot.wrap.style.opacity = String(b.alpha !== undefined ? b.alpha : 1);
        slot.fill.style.width = `${Math.max(4, Math.min(100, b.pct * 100))}%`;
        slot.fill.style.background = b.color;
      } else {
        slot.wrap.style.display = 'none';
      }
    }
  }

  renderScoreboard(game, isFinal = false, earnedScrap = 0, earnedCells = 0) {
    const ov = document.getElementById('scoreboard-overlay');
    const tbl = document.getElementById('sb-table');
    const mvpsEl = document.getElementById('sb-mvps');
    const rewEl = document.getElementById('sb-rewards');
    const actEl = document.getElementById('sb-actions');
    const kEl = document.getElementById('sb-kicker');
    const tEl = document.getElementById('sb-title');
    if (!ov || !tbl) return;

    const sorted = [...game.players].sort((a, b) => (b.dmScore || 0) - (a.dmScore || 0));
    if (kEl) kEl.textContent = isFinal ? 'MATCH COMPLETE · FINAL STANDINGS' : (game.gameMode === 'deathmatch' ? 'CHAOS DEATHMATCH · LIVE STANDINGS' : 'SQUAD PERFORMANCE · LIVE');
    if (tEl) tEl.textContent = isFinal ? `🏆 WINNER: ${sorted[0]?.name || 'P1'}!` : 'MATCH SCOREBOARD';

    tbl.innerHTML = `
      <div class="sb-row hdr"><span>#</span><span>PLAYER</span><span>PVP</span><span>AI</span><span>DEATHS</span><span>SCORE</span></div>
      ${sorted.map((p, i) => `
        <div class="sb-row${i === 0 ? ' first' : ''}">
          <span>${i === 0 ? '👑' : i + 1}</span>
          <span>${p.name}${(p.streak || 0) >= 3 ? ' 🔥' : ''}</span>
          <span>${p.pvpKills || 0}</span>
          <span>${p.aiKills || 0}</span>
          <span>${p.deaths || 0}</span>
          <strong style="color:#ffd166">${p.dmScore || 0}</strong>
        </div>
      `).join('')}
    `;

    // Satirical End-of-Match MVP Awards!
    const badges = [];
    const topFlank = [...game.players].sort((a, b) => (b.flankCrits || 0) - (a.flankCrits || 0))[0];
    if (topFlank && topFlank.flankCrits > 0) badges.push(`🎯 FLANK MASTER: ${topFlank.name} (${topFlank.flankCrits})`);
    const topRev = [...game.players].sort((a, b) => (b.revives || 0) - (a.revives || 0))[0];
    if (topRev && topRev.revives > 0) badges.push(`🚑 FIELD MEDIC: ${topRev.name} (${topRev.revives})`);
    const topBoss = [...game.players].sort((a, b) => (b.bossKills || 0) - (a.bossKills || 0))[0];
    if (topBoss && topBoss.bossKills > 0) badges.push(`👑 BOSS SLAYER: ${topBoss.name}`);
    const topPvp = [...game.players].sort((a, b) => (b.pvpKills || 0) - (a.pvpKills || 0))[0];
    if (topPvp && topPvp.pvpKills > 0) badges.push(`💣 CHAOS GREMLIN: ${topPvp.name} (${topPvp.pvpKills} PvP)`);
    if (mvpsEl) mvpsEl.innerHTML = badges.map(b => `<span class="sb-mvp-badge">${b}</span>`).join('');

    const isDmMode = game.gameMode === 'deathmatch';
    if (rewEl) {
      rewEl.classList.toggle('hidden', !isFinal || isDmMode);
      if (isFinal && !isDmMode) rewEl.textContent = `⚙ HANGAR REWARDS EARNED: +${earnedScrap} SCRAP · +${earnedCells} CELLS`;
    }
    const sbHangarBtn = document.getElementById('btn-sb-hangar');
    if (sbHangarBtn) sbHangarBtn.classList.toggle('hidden', isDmMode);
    if (actEl) actEl.classList.toggle('hidden', !isFinal);
    ov.classList.remove('hidden');
  }

  showDeathmatchEnd(game, earnedScrap, earnedCells) {
    this.renderScoreboard(game, true, earnedScrap, earnedCells);
  }

  syncCountdown(sec) {
    const el = document.getElementById('match-countdown');
    if (!el) return;
    if (sec <= 0) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.textContent = sec > 1.6 ? '3' : sec > 0.9 ? '2' : sec > 0.35 ? '1' : 'FIGHT!';
  }

  pushKillFeed(killer, victim, icon = '⚔') {
    const feed = document.getElementById('kill-feed');
    if (!feed) return;
    const row = document.createElement('div');
    row.className = 'kf-row';
    row.textContent = `${killer} ${icon} ${victim}`;
    feed.prepend(row);
    while (feed.children.length > 2) feed.lastChild.remove();
    setTimeout(() => row.remove(), 3000);
  }

  flashDamageDir(dir) {
    const el = document.getElementById('dmg-edge-flash');
    if (!el) return;
    el.className = `dmg-edge-flash ${dir}`;
    clearTimeout(this._dmgDirTid);
    this._dmgDirTid = setTimeout(() => { el.className = 'dmg-edge-flash'; }, 280);
  }

  flashHitmarker(isCrit = false) {
    const cur = document.getElementById('aim-cursor');
    if (!cur) return;
    cur.classList.remove('hit', 'hit-crit');
    cur.classList.add(isCrit ? 'hit-crit' : 'hit');
    clearTimeout(this._hitTid);
    this._hitTid = setTimeout(() => cur.classList.remove('hit', 'hit-crit'), 130);
  }

  renderAimReticle(aim) {
    const layer = document.getElementById('aim-reticle-layer');
    if (!layer) return;
    if (!aim) {
      layer.classList.add('hidden');
      return;
    }
    layer.classList.remove('hidden');
    const cur = document.getElementById('aim-cursor');
    const imp = document.getElementById('aim-impact');
    const tag = document.getElementById('aim-tag');
    const svg = document.getElementById('aim-svg');
    const line = document.getElementById('aim-slew-line');
    const cw = window.innerWidth || 1, ch = window.innerHeight || 1;
    if (svg) svg.setAttribute('viewBox', `0 0 ${cw} ${ch}`);
    const spread = 1 + (aim.recoil || 0) * 0.42;
    // Diegetic Ground-Only Aiming: keep ZERO floating DOM text on enemies!
    // Only show a tiny unobtrusive cursor dot; the 3D ground ring communicates alignment, lock & laser charge.
    if (cur) {
      cur.className = `aim-cursor minimal ${aim.state}`;
      cur.style.left = `${aim.cx}px`;
      cur.style.top = `${aim.cy}px`;
      cur.style.transform = `translate(-50%, -50%)`;
    }
    if (imp) imp.style.display = 'none';
    if (tag) tag.style.display = 'none';
    if (line) line.setAttribute('opacity', '0');
  }
}

function boot() {
  const canvas = document.getElementById('game-canvas');
  let renderer;
  try {
    const textures = createTextures();
    renderer = new Renderer3D(canvas, textures);
    registerAllModels(renderer);
    renderer.preloadRealTextures();
    preloadCC0Models(renderer);
  } catch (err) {
    console.error('WebGL2 init failed:', err);
    document.getElementById('title-overlay').classList.add('hidden');
    document.getElementById('webgl-error').classList.remove('hidden');
    return;
  }

  const keybinds = new KeybindManager();
  const garage = new GarageManager();
  const progress = new ProgressManager();
  const net = new NetworkAdapter();
  const audio = new SoundEngine();
  const ui = new UIController();
  ui.setMuteIcon(false);
  const input = new InputManager(canvas, keybinds);
  input.net = net;
  const game = new BattleCityGame(renderer, audio, ui, garage, progress);

  // Live Gamepad Connected badge
  const syncPadBadge = () => {
    const el = document.getElementById('pad-indicator');
    if (!el || !navigator.getGamepads) return;
    const pads = Array.from(navigator.getGamepads()).filter(Boolean);
    if (pads.length > 0) {
      el.textContent = `🎮 ${pads.length} PAD${pads.length > 1 ? 'S' : ''} READY`;
      el.classList.remove('pad-off');
      el.classList.add('pad-on');
    } else {
      el.textContent = '🎮 NO PAD';
      el.classList.add('pad-off');
      el.classList.remove('pad-on');
    }
  };
  window.addEventListener('gamepadconnected', syncPadBadge);
  window.addEventListener('gamepaddisconnected', syncPadBadge);
  syncPadBadge();

  // ===== Unified 1–4P Online Matchmaking Lobby (Host/Join -> Waiting Room -> Tank, Exclusive Color, Map & Ready!) =====
  const onlineOverlay = document.getElementById('online-overlay');
  const netStatusEl = document.getElementById('net-status');
  const hostCodeEl = document.getElementById('net-host-code');
  const netStartBtn = document.getElementById('btn-net-start');
  const lobbyStepEntry = document.getElementById('lobby-step-entry');
  const lobbyStepRoom = document.getElementById('lobby-step-room');
  const lobbyNameInput = document.getElementById('net-player-name');
  const lobbyMapSelect = document.getElementById('net-map-select');
  const lobbyHostCtrls = document.getElementById('lobby-host-controls');
  const lobbyGuestMap = document.getElementById('lobby-guest-map');
  const lobbyRosterList = document.getElementById('lobby-roster-list');
  const lobbyCountEl = document.getElementById('lobby-count');
  const lobbyTankPicker = document.getElementById('lobby-tank-picker');
  const lobbyColorPicker = document.getElementById('lobby-color-picker');
  const lobbyReadyBtn = document.getElementById('btn-lobby-ready');
  const coopBar = document.getElementById('coop-presence-bar');
  const coopReadyBtn = document.getElementById('btn-coop-ready');

  if (lobbyNameInput) lobbyNameInput.value = net.localName || 'PLAYER 1';
  let lobbyMode = 'deathmatch';

  function populateMapSelect(mode, curIdx = 0) {
    if (!lobbyMapSelect) return;
    const modeKey = mode === 'campaign' ? 'campaign' : 'pvp';
    if (lobbyMapSelect.dataset.modeKey !== modeKey) {
      lobbyMapSelect.dataset.modeKey = modeKey;
      if (modeKey === 'pvp') {
        lobbyMapSelect.innerHTML = DEATHMATCH_MAPS.map((m, i) => `<option value="${i}">${m.name} (${m.theme.toUpperCase()})</option>`).join('');
      } else {
        lobbyMapSelect.innerHTML = STAGES.map((s, i) => `<option value="${i}">OP-${String(i + 1).padStart(2, '0')} · ${s.shapeName} (${s.theme.toUpperCase()})</option>`).join('');
      }
    }
    lobbyMapSelect.value = String(curIdx || 0);
  }

  function renderLobbyRoom(pr) {
    const inRoom = !!(pr && pr.inLobby);
    lobbyStepEntry?.classList.toggle('hidden', inRoom);
    lobbyStepRoom?.classList.toggle('hidden', !inRoom);
    if (!inRoom) return;

    if (hostCodeEl) hostCodeEl.textContent = pr.code || '----';
    const isHost = pr.role === 'host';
    lobbyHostCtrls?.classList.toggle('hidden', !isHost);
    lobbyGuestMap?.classList.toggle('hidden', isHost);
    const isPvp = pr.mode !== 'campaign';
    const mapIdx = isPvp ? (pr.dmMapIdx || 0) : (pr.stageIdx || 0);
    // Hide Hangar button in Deathmatch / 2v2 / KOTH (Hangar is Campaign/Co-op only!)
    document.getElementById('btn-net-hangar')?.classList.toggle('hidden', isPvp);
    const modeSel = document.getElementById('net-mode-select');
    if (modeSel && pr.mode) modeSel.value = pr.mode;
    const isTdmOrCoop = pr.mode === 'tdm' || pr.mode === 'campaign';
    document.getElementById('net-ai-select')?.classList.toggle('hidden', isTdmOrCoop);
    document.getElementById('net-botfill-select')?.classList.toggle('hidden', isTdmOrCoop);
    document.getElementById('net-time-select')?.classList.toggle('hidden', pr.mode === 'campaign');
    if (isHost) {
      populateMapSelect(pr.mode, mapIdx);
      if (pr.settings) {
        const timeSel = document.getElementById('net-time-select');
        const aiSel = document.getElementById('net-ai-select');
        const bfSel = document.getElementById('net-botfill-select');
        if (timeSel && pr.settings.dmTime != null) timeSel.value = String(pr.settings.dmTime);
        if (aiSel && pr.settings.aiCap != null) aiSel.value = String(pr.settings.aiCap);
        if (bfSel && pr.settings.botFill != null) bfSel.value = pr.settings.botFill ? '1' : '0';
      }
    } else if (lobbyGuestMap) {
      const modeLbl = pr.mode === 'tdm' ? '⚔ 2v2 TEAM DM' : pr.mode === 'koth' ? '🏁 KING OF THE HILL' : pr.mode === 'campaign' ? '🛡 CO-OP' : '🔥 DEATHMATCH';
      const mName = isPvp
        ? (DEATHMATCH_MAPS[mapIdx % DEATHMATCH_MAPS.length]?.name || 'ARENA')
        : `OP-${String(mapIdx + 1).padStart(2, '0')} · ${STAGES[mapIdx % STAGES.length]?.shapeName || ''}`;
      lobbyGuestMap.textContent = `${modeLbl} · ${mName}`;
    }

    const roster = pr.roster || [];
    if (lobbyCountEl) lobbyCountEl.textContent = String(roster.length);
    if (lobbyRosterList) {
      lobbyRosterList.innerHTML = roster.map(m => {
        const col = PLAYER_COLORS.find(c => c.id === m.color) || PLAYER_COLORS[0];
        const tk = TANK_STYLES.find(t => t.id === m.tank) || TANK_STYLES[0];
        return `
          <div class="lobby-roster-row">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="lobby-color-dot" style="background:${col.hex}"></span>
              <span>${m.name}${m.slot === 0 ? ' (HOST)' : ''}</span>
              <span style="font-size:10px;color:#94a3b8;">· ${tk.name}</span>
            </div>
            <span class="coop-rdy ${m.ready ? 'on' : ''}">${m.ready ? '✓ READY' : 'WAITING'}</span>
          </div>
        `;
      }).join('');
    }

    // Cosmetic Tank Visual Preview SVG helper (shows exact silhouette painted in player's chosen color!)
    const tankSvg = (id, hex, sz = 54) => {
      if (id === 'fast') {
        return `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64"><rect x="10" y="14" width="10" height="38" rx="4" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/><rect x="44" y="14" width="10" height="38" rx="4" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/><polygon points="32,8 46,24 44,52 20,52 18,24" fill="${hex}" stroke="#0f172a" stroke-width="2"/><polygon points="32,18 40,34 32,42 24,34" fill="#0f172a" opacity="0.35"/><rect x="29" y="2" width="6" height="24" rx="2" fill="${hex}" stroke="#0f172a" stroke-width="1.5"/><circle cx="32" cy="34" r="8" fill="${hex}" stroke="#fff" stroke-width="1.6"/></svg>`;
      }
      if (id === 'heavy') {
        return `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64"><rect x="5" y="10" width="13" height="44" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="1.8"/><rect x="46" y="10" width="13" height="44" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="1.8"/><rect x="16" y="13" width="32" height="38" rx="5" fill="${hex}" stroke="#0f172a" stroke-width="2.2"/><rect x="25" y="2" width="5" height="22" rx="1.5" fill="${hex}" stroke="#0f172a" stroke-width="1.3"/><rect x="34" y="2" width="5" height="22" rx="1.5" fill="${hex}" stroke="#0f172a" stroke-width="1.3"/><rect x="21" y="21" width="22" height="22" rx="5" fill="${hex}" stroke="#fff" stroke-width="1.8"/></svg>`;
      }
      if (id === 'royal') {
        return `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64"><rect x="8" y="11" width="11" height="42" rx="4" fill="#1e293b" stroke="#ffd166" stroke-width="1.6"/><rect x="45" y="11" width="11" height="42" rx="4" fill="#1e293b" stroke="#ffd166" stroke-width="1.6"/><polygon points="22,12 42,12 47,20 47,46 42,52 22,52 17,46 17,20" fill="${hex}" stroke="#ffd166" stroke-width="2"/><rect x="28.5" y="1" width="7" height="24" rx="2" fill="#ffd166" stroke="#0f172a" stroke-width="1.4"/><polygon points="32,20 42,28 38,41 26,41 22,28" fill="${hex}" stroke="#ffd166" stroke-width="2"/></svg>`;
      }
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64"><rect x="9" y="12" width="10" height="40" rx="3" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/><rect x="45" y="12" width="10" height="40" rx="3" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/><rect x="18" y="14" width="28" height="36" rx="6" fill="${hex}" stroke="#0f172a" stroke-width="2"/><rect x="29" y="3" width="6" height="23" rx="2" fill="${hex}" stroke="#0f172a" stroke-width="1.5"/><circle cx="32" cy="33" r="10" fill="${hex}" stroke="#fff" stroke-width="1.7"/></svg>`;
    };
    const myColObj = PLAYER_COLORS.find(c => c.id === net.localColor) || PLAYER_COLORS[0];
    const myTankObj = TANK_STYLES.find(t => t.id === net.localTank) || TANK_STYLES[0];
    const prevEl = document.getElementById('lobby-tank-preview');
    if (prevEl) {
      prevEl.innerHTML = `
        ${tankSvg(myTankObj.id, myColObj.hex, 58)}
        <div>
          <div style="font-size:13px;font-weight:900;color:${myColObj.hex};">${myTankObj.name.toUpperCase()} · ${myColObj.name}</div>
          <div style="font-size:11px;color:#94a3b8;">${myTankObj.desc} · All weapons match ${myColObj.name}!</div>
        </div>
      `;
    }
    // Cosmetic Tank Picker with mini SVG silhouettes
    if (lobbyTankPicker) {
      lobbyTankPicker.innerHTML = TANK_STYLES.map(t => `
        <button type="button" class="fb-tag-chip${net.localTank === t.id ? ' on' : ''}" data-ltank="${t.id}" title="${t.desc}" style="display:inline-flex;align-items:center;gap:5px;">
          ${tankSvg(t.id, myColObj.hex, 20)}<span>${t.name}</span>
        </button>
      `).join('');
      lobbyTankPicker.querySelectorAll('[data-ltank]').forEach(b => {
        b.onclick = () => net.setLocalProfile({ tank: b.dataset.ltank });
      });
    }

    // Exclusive Color Picker (taken colors locked for other players!)
    const taken = net.getTakenColors(net.slotId);
    if (lobbyColorPicker) {
      lobbyColorPicker.innerHTML = PLAYER_COLORS.map(c => {
        const isMine = net.localColor === c.id;
        const isTaken = taken.has(c.id);
        return `<button type="button" class="lobby-swatch${isMine ? ' active' : ''}" data-lcol="${c.id}" style="background:${c.hex}" ${isTaken ? 'disabled title="Taken by another player"' : `title="${c.name}"`}>${isTaken ? '🔒' : ''}</button>`;
      }).join('');
      lobbyColorPicker.querySelectorAll('[data-lcol]').forEach(b => {
        b.onclick = () => { if (!b.disabled) net.setLocalProfile({ color: b.dataset.lcol }); };
      });
    }

    if (lobbyReadyBtn) {
      lobbyReadyBtn.textContent = pr.localReady ? '✓ READY (CLICK TO CANCEL)' : '✓ PRESS READY';
      lobbyReadyBtn.classList.toggle('is-ready', !!pr.localReady);
    }
    if (netStartBtn) {
      const canStart = pr.canStart !== undefined ? !!pr.canStart : !!pr.allReady;
      netStartBtn.classList.toggle('hidden', !isHost);
      netStartBtn.disabled = !canStart;
      if (canStart) {
        netStartBtn.textContent = '▶ START MATCH';
      } else if (pr.guestCount > 0) {
        netStartBtn.textContent = `WAITING FOR PLAYERS (${pr.guestReadyCount || 0}/${pr.guestCount} READY)...`;
      } else {
        netStartBtn.textContent = 'WAITING FOR ALL READY...';
      }
    }
  }

  function openMatchmakingLobby(defaultMode = 'deathmatch') {
    lobbyMode = ['deathmatch', 'tdm', 'koth', 'campaign'].includes(defaultMode) ? defaultMode : 'deathmatch';
    document.querySelectorAll('[data-netmode]').forEach(b => b.classList.toggle('active', b.dataset.netmode === lobbyMode));
    const titleEl = document.getElementById('lobby-title');
    if (titleEl) titleEl.textContent = lobbyMode === 'deathmatch' ? 'CHAOS DEATHMATCH LOBBY' : 'ONLINE 1–4P LOBBY';
    ui.el.title.classList.add('hidden');
    onlineOverlay.classList.remove('hidden');
    if (net.isInLobby()) {
      net._emitPresence();
    } else {
      renderLobbyRoom({ inLobby: false });
    }
  }

  net.onStatusChange = (text) => {
    if (netStatusEl) netStatusEl.textContent = text;
  };
  net.onPresenceChange = (pr) => {
    renderLobbyRoom(pr);
    if (!coopBar) return;
    const show = pr.online && game.mode !== 'playing' && onlineOverlay.classList.contains('hidden');
    coopBar.classList.toggle('hidden', !show);
    if (!pr.online) return;
    const statusListEl = coopBar.querySelector('.coop-status-list');
    if (statusListEl) {
      statusListEl.innerHTML = (pr.roster || []).map(m =>
        `<div class="coop-peer-line"><strong>${m.name}</strong> · ${m.activity || 'In Lobby'} <span class="coop-rdy ${m.ready ? 'on' : ''}">${m.ready ? '✓ READY' : 'PREPARING'}</span></div>`
      ).join('');
    }
    if (coopReadyBtn) {
      coopReadyBtn.textContent = pr.localReady ? '✓ READY! (WAITING...)' : '▶ PRESS READY';
      coopReadyBtn.classList.toggle('is-ready', !!pr.localReady);
    }
  };
  net.onStartMatch = (stageIdx, mode, rosterList, dmMapIdx = 0, settings = null) => {
    onlineOverlay.classList.add('hidden');
    document.getElementById('garage-overlay')?.classList.add('hidden');
    document.getElementById('scoreboard-overlay')?.classList.add('hidden');
    game.hangarActive = false;
    coopBar?.classList.add('hidden');
    game.splitScreen = false;
    const count = Array.isArray(rosterList) && rosterList.length ? rosterList.length : net.playerCount;
    const localIdx = Array.isArray(rosterList) && rosterList.length
      ? Math.max(0, rosterList.findIndex(r => r.slot === net.slotId))
      : 0;
    document.getElementById('btn-sb-lobby')?.classList.toggle('hidden', !net.isInLobby());
    document.getElementById('btn-sb-rematch')?.classList.toggle('hidden', net.role === 'client');
    game.startGame(count, stageIdx, mode || 'deathmatch', {
      roster: rosterList,
      localSlot: localIdx,
      dmMapIdx,
      settings: settings || net.matchSettings,
      isClient: net.role === 'client'
    });
  };
  net.onReturnLobby = () => {
    document.getElementById('scoreboard-overlay')?.classList.add('hidden');
    game.returnToTitle();
    openMatchmakingLobby(net.matchMode);
  };
  net.onPeerDisconnect = (slotId, name) => {
    if (game.mode === 'playing') game.handlePeerDisconnect(slotId, name);
  };
  net.onPeerReconnect = (slotId, name) => {
    if (game.mode === 'playing') game.handlePeerReconnect(slotId, name);
  };
  net.onTileDelta = (sc, sr, val) => {
    if (net.role === 'client') game.applyTileDelta(sc, sr, val);
  };
  net.onHostLeft = () => {
    ui.showToast('⚠', 'HOST LEFT THE ROOM', 'Returning to Multiplayer Lobby...', '#ff6b6b');
    net.leave();
    game.returnToTitle();
    openMatchmakingLobby('deathmatch');
  };
  game.onTileDelta = (sc, sr, val) => {
    if (net.role === 'host') net.sendTileDelta(sc, sr, val);
  };
  net.onPingChange = (ms) => {
    const el = document.getElementById('hud-ping');
    if (!el) return;
    if (ms === null || !net.isInLobby()) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const dot = ms < 65 ? '🟢' : ms < 130 ? '🟡' : '🔴';
    el.textContent = `${dot} ${ms}ms`;
    el.style.color = ms < 65 ? '#4ade80' : ms < 130 ? '#facc15' : '#ff6b6b';
  };
  net.onDirectoryChange = (onlineTotal, rooms) => {
    const pill = document.getElementById('online-count-pill');
    if (pill) pill.textContent = `🟢 ${onlineTotal} ONLINE`;
    const badge = document.getElementById('lobby-online-badge');
    if (badge) badge.textContent = `🟢 ${onlineTotal} ONLINE`;
    const listEl = document.getElementById('lobby-open-rooms');
    if (!listEl) return;
    if (!rooms || !rooms.length) {
      listEl.innerHTML = `<div style="font-size:11px;color:#64748b;margin-top:4px;">No open rooms yet — click ★ HOST MATCH!</div>`;
      return;
    }
    listEl.innerHTML = rooms.map(r => {
      const mBadge = r.mode === 'tdm' ? '⚔ 2v2 TDM' : r.mode === 'koth' ? '🏁 KOTH' : r.mode === 'campaign' ? '🛡 CO-OP' : '🔥 FFA';
      return `
      <div class="lobby-open-row">
        <span><strong>${r.code}</strong> · ${r.hostName} · ${mBadge} (${r.count}/${r.max})</span>
        <button type="button" class="btn-secondary small" data-quickjoin="${r.code}" style="padding:2px 8px;font-size:10px;">JOIN</button>
      </div>
    `;
    }).join('');
    listEl.querySelectorAll('[data-quickjoin]').forEach(btn => {
      btn.onclick = () => {
        audio.unlock(); audio.playMenuConfirm();
        const nm = (lobbyNameInput?.value || '').trim() || 'PLAYER';
        net.setLocalProfile({ name: nm });
        net.joinLobby(btn.dataset.quickjoin, nm);
      };
    });
  };
  net.onSnapshot = (snap) => {
    if (net.role === 'client') {
      game.applySnapshot(snap);
      if (snap && snap.mode === 'clear') net.sendActivity('Victory Debrief');
    }
  };
  document.getElementById('btn-online-close')?.addEventListener('click', () => {
    onlineOverlay.classList.add('hidden');
    ui.setScreen('title');
  });
  document.querySelectorAll('[data-netmode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.netmode;
      lobbyMode = ['deathmatch', 'tdm', 'koth', 'campaign'].includes(m) ? m : 'deathmatch';
      document.querySelectorAll('[data-netmode]').forEach(b => b.classList.toggle('active', b === btn));
      net.setMatchConfig(lobbyMode);
    });
  });
  document.getElementById('btn-net-host')?.addEventListener('click', () => {
    audio.unlock(); audio.playMenuConfirm();
    const nm = (lobbyNameInput?.value || '').trim() || 'HOST';
    net.setLocalProfile({ name: nm });
    net.createLobby(lobbyMode, 0, nm);
  });
  document.getElementById('btn-net-solo-dm')?.addEventListener('click', () => {
    audio.unlock(); audio.playMenuConfirm();
    const nm = (lobbyNameInput?.value || '').trim() || 'P1';
    net.setLocalProfile({ name: nm });
    onlineOverlay.classList.add('hidden');
    game.splitScreen = false;
    game.startGame(1, 0, 'deathmatch', { roster: [{ slot: 0, name: nm, color: net.localColor, tank: net.localTank }], localSlot: 0 });
  });
  document.getElementById('btn-net-join')?.addEventListener('click', () => {
    audio.unlock(); audio.playMenuConfirm();
    const nm = (lobbyNameInput?.value || '').trim() || 'PLAYER';
    net.setLocalProfile({ name: nm });
    net.joinLobby(document.getElementById('net-join-input').value, nm);
  });
  document.getElementById('net-join-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-net-join')?.click();
    }
  });
  document.getElementById('btn-net-copy')?.addEventListener('click', () => {
    if (net.lobbyCode && navigator.clipboard) {
      navigator.clipboard.writeText(net.lobbyCode).catch(() => {});
      if (netStatusEl) netStatusEl.textContent = `Copied room code "${net.lobbyCode}" to clipboard!`;
    }
  });
  document.getElementById('btn-net-copy-link')?.addEventListener('click', () => {
    if (net.lobbyCode) {
      const inviteUrl = `${window.location.origin}${window.location.pathname}?join=${net.lobbyCode}`;
      if (navigator.clipboard) navigator.clipboard.writeText(inviteUrl).catch(() => {});
      if (netStatusEl) netStatusEl.textContent = `Copied 1-click invite link: ${inviteUrl}`;
    }
  });
  document.getElementById('btn-sb-lobby')?.addEventListener('click', () => {
    net.returnToLobby();
  });

  // Auto-open Join Lobby when arriving via 1-Click Invite Link (?join=ABCD)!
  const urlJoinCode = new URLSearchParams(window.location.search).get('join');
  if (urlJoinCode) {
    const cleanJoin = urlJoinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleanJoin) {
      setTimeout(() => {
        openMatchmakingLobby('deathmatch');
        const joinIn = document.getElementById('net-join-input');
        if (joinIn) joinIn.value = cleanJoin;
        if (netStatusEl) netStatusEl.textContent = `Invite link detected for Room ${cleanJoin} — enter your name and click → JOIN!`;
        lobbyNameInput?.focus();
      }, 150);
    }
  }
  document.getElementById('net-mode-select')?.addEventListener('change', (e) => {
    const m = e.target.value;
    lobbyMode = ['deathmatch', 'tdm', 'koth', 'campaign'].includes(m) ? m : 'deathmatch';
    net.setMatchConfig(lobbyMode, 0);
  });
  lobbyMapSelect?.addEventListener('change', (e) => {
    net.setMatchConfig(net.matchMode, Number(e.target.value) || 0);
  });
  document.getElementById('net-time-select')?.addEventListener('change', (e) => {
    net.setMatchConfig(null, undefined, { dmTime: Number(e.target.value) || 180 });
  });
  document.getElementById('net-ai-select')?.addEventListener('change', (e) => {
    net.setMatchConfig(null, undefined, { aiCap: Number(e.target.value) });
  });
  document.getElementById('net-botfill-select')?.addEventListener('change', (e) => {
    net.setMatchConfig(null, undefined, { botFill: e.target.value === '1' });
  });
  document.getElementById('btn-net-leave')?.addEventListener('click', () => {
    net.leave();
    renderLobbyRoom({ inLobby: false });
  });
  document.getElementById('btn-net-hangar')?.addEventListener('click', () => {
    audio.unlock();
    onlineOverlay.classList.add('hidden');
    openGarage('title');
    net.sendActivity('In Hangar · Customizing');
  });
  lobbyReadyBtn?.addEventListener('click', () => {
    audio.unlock(); audio.playMenuConfirm();
    net.setReady(!net.localReady);
  });
  netStartBtn?.addEventListener('click', () => {
    audio.unlock(); audio.playMenuConfirm();
    net.startMatch();
  });
  coopReadyBtn?.addEventListener('click', () => {
    audio.unlock(); audio.playMenuConfirm();
    net.setReady(!net.localReady);
  });

  // Full Scoreboard Overlay Buttons (Rematch / Hangar / Title) + Hold TAB in-match to peek!
  document.getElementById('btn-sb-rematch')?.addEventListener('click', () => {
    document.getElementById('scoreboard-overlay')?.classList.add('hidden');
    if (net.isInLobby() && net.role === 'host') {
      if (net.matchMode !== 'campaign') {
        net.dmMapIdx = (net.dmMapIdx + 1) % DEATHMATCH_MAPS.length;
      }
      net.startMatch(true);
    } else if (net.role === 'client') {
      net.returnToLobby();
    } else {
      const mode = game.dmVariant === 'tdm' ? 'tdm' : game.dmVariant === 'koth' ? 'koth' : 'deathmatch';
      game.startGame(1, 0, mode);
    }
  });
  document.getElementById('btn-sb-hangar')?.addEventListener('click', () => {
    document.getElementById('scoreboard-overlay')?.classList.add('hidden');
    openGarage('title');
  });
  document.getElementById('btn-sb-menu')?.addEventListener('click', () => {
    document.getElementById('scoreboard-overlay')?.classList.add('hidden');
    game.returnToTitle();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab' && game.mode === 'playing') {
      e.preventDefault();
      ui.renderScoreboard(game, false);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Tab' && game.mode === 'playing') {
      document.getElementById('scoreboard-overlay')?.classList.add('hidden');
    }
  });

  // Global first-gesture audio auto-unlock so sound ALWAYS plays immediately!
  const unlockOnce = () => {
    audio.unlock();
    const st = document.getElementById('aaa-audio-state');
    if (st) st.textContent = audio.muted ? 'MUTED' : 'SOUND ON';
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  // Sync live wallet counters (HUD + Hangar Garage)
  const syncWallet = () => {
    const d = garage.data;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    set('hud-scrap', d.scrap);
    set('hud-cells', d.cells);
    set('hud-cores', d.cores);
    set('gar-scrap', d.scrap);
    set('gar-cells', d.cells);
    set('gar-cores', d.cores);
  };

  // ===== Visual Tabbed Armory / Tank Hangar Shop (v38) =====
  const garageOverlay = document.getElementById('garage-overlay');
  const resSym = (r) => r === 'cores' ? '◆' : r === 'cells' ? '⚡' : '⚙';
  let activeGarTab = 'chassis';
  let inspectedId = null;

  const ARMORY_TABS = [
    { id: 'chassis',  ico: '🛡', label: 'HULL',    list: () => CHASSIS_KITS,   owned: (d) => d.ownedChassis, cur: (d) => d.chassis,     buy: (id) => garage.selectOrBuyChassis(id), desc: 'Shapes your tank frame, armor capacity & top speed.' },
    { id: 'tracks',   ico: '⛓', label: 'TRACKS',  list: () => TRACK_KITS,     owned: (d) => d.ownedTracks,  cur: (d) => d.tracks,      buy: (id) => garage.selectOrBuyTracks(id),  desc: 'Controls ice traction, dash recharge & siege toughness.' },
    { id: 'armor',    ico: '🧱', label: 'ARMOR',   list: () => ARMOR_KITS,     owned: (d) => d.ownedArmor,   cur: (d) => d.armorKit,    buy: (id) => garage.selectOrBuyArmor(id),   desc: 'Bolts extra flank protection onto your fenders.' },
    { id: 'turret',   ico: '🔭', label: 'TURRET',  list: () => TURRET_KITS,    owned: (d) => d.ownedTurrets, cur: (d) => d.turret,      buy: (id) => garage.selectOrBuyTurret(id),  desc: 'Determines turret rotation agility, reload & ammo rack.' },
    { id: 'barrel',   ico: '🔫', label: 'BARREL',  list: () => BARREL_STYLES,  owned: (d) => d.ownedBarrels, cur: (d) => d.barrelStyle, buy: (id) => garage.selectOrBuyBarrel(id),  desc: 'Sets main gun punch, cadence & silhouette.' },
    { id: 'paint',    ico: '🎨', label: 'PAINT',   list: () => PAINT_JOBS,     owned: (d) => d.ownedPaints,  cur: (d) => d.paint,       buy: (id) => garage.selectOrBuyPaint(id),   desc: 'Custom armor coat with subtle field perks.' },
    { id: 'spray',    ico: '🖌', label: 'SPRAY',   list: () => SPRAY_PATTERNS, owned: (d) => d.ownedSprays,  cur: (d) => d.spray,       buy: (id) => garage.selectOrBuySpray(id),   desc: 'Real 3D texture pattern sprayed across hull & turret.' },
    { id: 'topper',   ico: '🦆', label: 'TOPPER',  list: () => TOPPERS,        owned: (d) => d.ownedToppers, cur: (d) => d.topper,      buy: (id) => garage.selectOrBuyTopper(id),  desc: 'Turret-hatch flair with handy tactical bonuses.' },
    { id: 'upgrades', ico: '⬆', label: 'UPGRADE', special: 'upgrades' },
    { id: 'loadout',  ico: '🎒', label: 'LOADOUT', special: 'loadout' }
  ];

  const STAT_LABELS = {
    hpBonus: ['ARMOR HP', (v) => `${v > 0 ? '+' : ''}${v}`],
    speedMult: ['SPEED', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    turnMult: ['TURN', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    fireRateMult: ['FIRE RATE', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    dmgMult: ['FIRE DMG', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    dashRefillMult: ['DASH', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    iceGrip: ['ICE GRIP', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    ammoMult: ['AMMO', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    scrapMult: ['SCRAP', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`],
    stealthBonus: ['STEALTH', (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`]
  };

  const sprayBg = (id) => id === 'camo' ? 'repeating-linear-gradient(45deg,#646e5a 0 6px,#8c9882 6px 12px,#505648 12px 18px)'
    : id === 'stripes' ? 'repeating-linear-gradient(-45deg,#ffc857 0 6px,#1c2128 6px 12px)'
    : id === 'digital' ? 'conic-gradient(#525e6e 0 90deg,#adb9c8 90deg 180deg,#8d99a8 180deg 270deg,#d8dde6 270deg)'
    : id === 'gilded' ? 'linear-gradient(135deg,#fff0a6,#d4a024,#fff2b2)'
    : 'linear-gradient(135deg,#7a8694,#4e5864)';

  const itemVisual = (tabId, it) => {
    if (tabId === 'paint' && it.rgb) {
      const hex = '#' + it.rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
      return `<span style="width:28px;height:28px;background:${hex};border:1px solid rgba(255,255,255,0.4);display:block;"></span>`;
    }
    if (tabId === 'spray') return `<span style="width:28px;height:28px;background:${sprayBg(it.id)};border:1px solid rgba(255,255,255,0.35);display:block;"></span>`;
    if (tabId === 'topper' && it.icon) return it.icon;
    const t = ARMORY_TABS.find(x => x.id === tabId);
    return t ? t.ico : '⚙';
  };

  function renderGarage() {
    syncWallet();
    const d = garage.data;
    const stWrap = document.getElementById('gar-stats');
    if (stWrap) {
      const gs = garage.getComputedStats();
      const baseHp = 2 + Math.max(1, d.upgrades.armor || 1) + ((d.upgrades.cannon || 1) >= 4 ? 1 : 0) + (gs.hpBonus || 0);
      const rows = [
        ['ARMOR HP', `${baseHp}`, Math.min(100, (baseHp / 12) * 100)],
        ['SPEED',    `${Math.round(gs.speedMult * 100)}%`, Math.min(100, (gs.speedMult / 1.5) * 100)],
        ['TURRET',   `${gs.turretSpeed.toFixed(1)} r/s`, Math.min(100, (gs.turretSpeed / 9.5) * 100)],
        ['FIRE DMG', `${Math.round(gs.dmgMult * 100)}%`, Math.min(100, (gs.dmgMult / 1.7) * 100)],
        ['ICE GRIP', `${Math.round(gs.iceGrip * 100)}%`, Math.min(100, gs.iceGrip * 100)],
        ['SCRAP',    `${Math.round(gs.scrapMult * 100)}%`, Math.min(100, (gs.scrapMult / 1.7) * 100)]
      ];
      stWrap.innerHTML = rows.map(([lbl, val, pct]) => `
        <div class="gar-stat-row">
          <div class="gar-stat-top"><span>${lbl}</span><strong>${val}</strong></div>
          <div class="gar-stat-track"><div class="gar-stat-fill" style="width:${Math.max(8, pct)}%"></div></div>
        </div>
      `).join('');
    }

    const tabsEl = document.getElementById('gar-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = ARMORY_TABS.map(t => `
        <button type="button" class="arm-tab${t.id === activeGarTab ? ' active' : ''}" data-tab="${t.id}">
          <span class="at-ico">${t.ico}</span><span>${t.label}</span>
        </button>
      `).join('');
      tabsEl.querySelectorAll('.arm-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.unlock(); audio.playMenuMove();
          activeGarTab = btn.dataset.tab;
          inspectedId = null;
          const tObj = ARMORY_TABS.find(x => x.id === activeGarTab);
          if (net && net.isOnlineCoop()) net.sendActivity(`In Hangar · ${tObj ? tObj.label : activeGarTab}`);
          renderGarage();
        });
      });
    }

    const gridEl = document.getElementById('gar-grid');
    const inspEl = document.getElementById('gar-inspector');
    const tab = ARMORY_TABS.find(t => t.id === activeGarTab) || ARMORY_TABS[0];

    if (tab.special === 'upgrades') {
      gridEl.style.gridTemplateColumns = '1fr';
      gridEl.innerHTML = `
        <div class="gar-row" style="border:1px solid rgba(56,232,255,0.45);background:rgba(56,232,255,0.06);">
          <div>
            <div class="gar-name" style="color:#38e8ff;">⚡ Teleport Blink Power <span class="gar-lv">RECHARGEABLE</span></div>
            <div class="gar-desc">Press <strong>T</strong> in battle to teleport anywhere &amp; trigger Ambush Crit (+50%). Recharges automatically — upgrade <strong>Engine</strong> to recharge faster!</div>
          </div>
          <span class="gar-buy-btn" style="opacity:0.9;cursor:default;">ACTIVE</span>
        </div>
      ` + UPGRADE_DEFS.map(def => {
        const lv = d.upgrades[def.id] || 0;
        const cost = garage.getUpgradeCost(def.id);
        const canBuy = cost && (d[cost.res] || 0) >= cost.cost;
        return `
          <div class="gar-row">
            <div>
              <div class="gar-name">${def.name} <span class="gar-lv">LV ${lv}/${def.max}</span></div>
              <div class="gar-desc">${def.desc}</div>
            </div>
            <button type="button" class="gar-buy-btn" data-up="${def.id}" ${canBuy ? '' : 'disabled'}>
              ${cost ? `${resSym(cost.res)} ${cost.cost}` : 'MAXED'}
            </button>
          </div>
        `;
      }).join('');
      inspEl.innerHTML = `<div class="insp-desc"><strong>PERMANENT UPGRADES:</strong> These carry across every campaign mission, Survival wave, and tank chassis. Spend <strong>⚙ Scrap</strong>, <strong>⚡ Cells</strong>, and <strong>◆ Cores</strong> earned on the battlefield!</div>`;
      gridEl.querySelectorAll('.gar-buy-btn[data-up]').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.unlock();
          if (garage.buyUpgrade(btn.dataset.up)) audio.playUpgradeFanfare(garage.data.upgrades[btn.dataset.up] || 1);
        });
      });
      const blinkBtn = document.getElementById('btn-buy-blink');
      if (blinkBtn) blinkBtn.addEventListener('click', () => {
        audio.unlock();
        if (garage.buyBlinkCharge()) audio.playUpgradeFanfare(2);
      });
      return;
    }

    if (tab.special === 'loadout') {
      gridEl.style.gridTemplateColumns = 'repeat(2, 1fr)';
      gridEl.innerHTML = WEAPONS.map(w => {
        const on = (d.loadout || []).includes(w.id);
        return `
          <button type="button" class="arm-card${on ? ' equipped' : ''}" data-loadout="${w.id}">
            <div class="arm-ico-box" style="border-color:${w.color}">${getWeaponSvg(w.id, 26)}</div>
            <div class="arm-meta">
              <div class="arm-name">${w.name}</div>
              <div class="arm-bonus" style="color:${w.color}">${w.dmgLabel} · ${w.trait}</div>
              <div class="arm-pill${on ? ' eq' : ''}">${on ? '✓ EQUIPPED' : 'CLICK TO EQUIP'}</div>
            </div>
          </button>
        `;
      }).join('');
      inspEl.innerHTML = `<div class="insp-desc"><strong>4-SLOT ARSENAL (${(d.loadout || []).length}/4):</strong> Pick your 4 active secondary weapons. Switch in battle with <strong>1–4</strong>, Mouse Wheel, or <strong>Q</strong>; fire with <strong>Right-Click</strong>.</div>`;
      gridEl.querySelectorAll('[data-loadout]').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.unlock();
          if (garage.toggleLoadoutWeapon(btn.dataset.loadout)) audio.playWeaponSwitch();
        });
      });
      return;
    }

    const list = tab.list();
    const ownedArr = tab.owned(d) || [];
    const curId = tab.cur(d);
    if (!inspectedId || !list.some(x => x.id === inspectedId)) inspectedId = curId || list[0].id;
    gridEl.style.gridTemplateColumns = 'repeat(2, 1fr)';

    gridEl.innerHTML = list.map(it => {
      const owned = ownedArr.includes(it.id);
      const eq = curId === it.id;
      const sel = inspectedId === it.id;
      return `
        <button type="button" class="arm-card${eq ? ' equipped' : (sel ? ' selected' : '')}${it.prestige ? ' prestige' : ''}" data-id="${it.id}">
          <div class="arm-ico-box">${itemVisual(tab.id, it)}</div>
          <div class="arm-meta">
            <div class="arm-name">${it.name}</div>
            <div class="arm-bonus">${it.bonus || 'Standard'}</div>
            <div class="arm-pill${eq ? ' eq' : owned ? ' own' : ''}">${eq ? '✓ EQUIPPED' : owned ? 'OWNED' : `${resSym(it.res)} ${it.cost}`}</div>
          </div>
        </button>
      `;
    }).join('');

    gridEl.querySelectorAll('.arm-card').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const id = btn.dataset.id;
        if (inspectedId === id && ownedArr.includes(id) && curId !== id) {
          if (tab.buy(id)) audio.playMenuConfirm();
          return;
        }
        inspectedId = id;
        audio.playMenuMove();
        renderGarage();
      });
    });

    const item = list.find(x => x.id === inspectedId) || list[0];
    const owned = ownedArr.includes(item.id);
    const eq = curId === item.id;
    const have = d[item.res] || 0;
    const afford = have >= (item.cost || 0);
    const deltas = Object.entries(item.stats || {}).map(([k, v]) => {
      const def = STAT_LABELS[k];
      if (!def) return '';
      return `<span class="delta-chip${v < 0 ? ' neg' : ''}">${def[0]} ${def[1](v)}</span>`;
    }).join('');

    inspEl.innerHTML = `
      <div class="insp-top">
        <div class="insp-ico">${itemVisual(tab.id, item)}</div>
        <div>
          <div class="insp-tier${item.prestige ? ' prestige' : ''}">${item.prestige ? '★ PRESTIGE TIER' : item.cost === 0 ? 'STARTER ISSUE' : 'TACTICAL UPGRADE'}</div>
          <div class="insp-name">${item.name}</div>
        </div>
      </div>
      <div class="insp-desc">${tab.desc} ${item.powerName ? `<br/><strong style="color:#38e8ff;">SUPERPOWER [G]: ${item.powerName}</strong> — ${item.powerDesc}` : ''} ${item.drawback ? `<br/><span style="color:#fca5a5;">⚠ Tradeoff: ${item.drawback}</span>` : ''} ${item.isGLB ? '<em>(Static sculpted CC0 mesh)</em>' : ''}</div>
      <div class="insp-deltas">${deltas || '<span class="delta-chip">BALANCED BASELINE</span>'}</div>
      <div class="insp-action">
        <span class="insp-hint">${eq ? 'Active on your live 3D tank!' : owned ? 'Owned — click to mount immediately.' : (afford ? `Balance after buy: ${resSym(item.res)} ${have - item.cost}` : `Need ${item.cost - have} more ${resSym(item.res)}!`)}</span>
        <button type="button" id="btn-insp-act" class="insp-btn${eq ? ' done' : (owned ? ' equip' : '')}" ${eq || (!owned && !afford) ? 'disabled' : ''}>
          ${eq ? '✓ EQUIPPED' : owned ? 'EQUIP' : `BUY · ${resSym(item.res)} ${item.cost}`}
        </button>
      </div>
    `;
    const actBtn = document.getElementById('btn-insp-act');
    if (actBtn && !actBtn.disabled) {
      actBtn.addEventListener('click', () => {
        audio.unlock();
        if (tab.buy(item.id)) {
          if (owned) audio.playMenuConfirm();
          else audio.playUpgradeFanfare(item.prestige ? 4 : 2);
        }
      });
    }
  }

  let returnFromGarageTo = null;
  function openGarage(from = 'title') {
    returnFromGarageTo = from;
    game.hangarActive = true;
    ui.el.title.classList.add('hidden');
    ui.el.clear.classList.add('hidden');
    garageOverlay.classList.remove('hidden');
    if (net && net.isInLobby()) {
      const tObj = ARMORY_TABS.find(x => x.id === activeGarTab);
      net.sendActivity(`In Hangar · ${tObj ? tObj.label : 'Customizing'}`);
    }
    renderGarage();
  }
  function closeGarage() {
    game.hangarActive = false;
    garageOverlay.classList.add('hidden');
    if (returnFromGarageTo === 'clear') {
      ui.setScreen('clear');
      if (net && net.isInLobby()) net.sendActivity('Victory Debrief');
    } else if (net && net.isInLobby()) {
      onlineOverlay.classList.remove('hidden');
      net.sendActivity('In Lobby');
    } else {
      ui.setScreen('title');
    }
  }
  garage.onChange(() => renderGarage());
  document.getElementById('btn-garage-close').addEventListener('click', closeGarage);
  document.getElementById('btn-garage-done').addEventListener('click', closeGarage);
  document.getElementById('btn-clear-garage').addEventListener('click', () => openGarage('clear'));
  syncWallet();

  // ===== Controls & How-to-Play Modal Logic =====
  let helpOpen = false;
  let resumeAfterHelp = false;
  let activeCapture = null; // { section, actionId, label, btn }

  function renderSummaries() {
    const p1 = keybinds.data.p1;
    const p2 = keybinds.data.p2;
    const g = keybinds.data.global;
    const opt = keybinds.data.options;
    const k = (c) => `<kbd>${formatKeyCode(c)}</kbd>`;

    ui.el.dashKey.textContent = formatKeyCode(p1.dash);
    ui.el.empKey.textContent = formatKeyCode(p1.emp);
    ui.el.guideCamKey.textContent = formatKeyCode(g.camera);

    const driveStr = `${k(p1.up)}${k(p1.left)}${k(p1.down)}${k(p1.right)}`;
    const rMode = opt.rightClickMode || 'secondary';
    const rLabel = rMode === 'secondary' ? 'R-CLICK' : rMode === 'emp' ? 'EMP' : rMode === 'cycle' ? 'NEXT WEP' : '';
    ui.el.titleSummary.innerHTML = `
      <div class="ctrl-item">${driveStr}${opt.allowArrowsP1Solo ? ' / <kbd>↑←↓→</kbd>' : ''} Drive</div>
      <div class="ctrl-item">${k(p1.fire)}${opt.mouseFire ? ' / <kbd>L-CLICK</kbd>' : ''} Primary</div>
      <div class="ctrl-item">${k(p1.alt)}${rMode === 'secondary' ? ' / <kbd>R-CLICK</kbd>' : ''} Arsenal</div>
      <div class="ctrl-item">${k(p1.dash)} Dash · ${k(p1.emp)} EMP</div>
      <div class="ctrl-item"><kbd>1-4</kbd> / ${k(p1.cycle)} Weapons</div>
      <div class="ctrl-item">${k(g.camera)} View${rLabel && rMode !== 'secondary' ? ` · R-CLICK ${rLabel}` : ''}</div>
    `;
    ui.el.pauseSummary.innerHTML = `
      <div class="ctrl-item">${driveStr} Drive</div>
      <div class="ctrl-item">${k(p1.fire)} Fire</div>
      <div class="ctrl-item">${k(p1.dash)} Dash</div>
      <div class="ctrl-item">${k(p1.emp)} EMP</div>
      <div class="ctrl-item">${k(g.camera)} Camera</div>
      <div class="ctrl-item"><strong>2P:</strong> ${k(p2.up)}${k(p2.left)}${k(p2.down)}${k(p2.right)} · ${k(p2.fire)}</div>
    `;

    // Update top-right icon button tooltips
    document.getElementById('btn-camera').title = `Switch Camera (${formatKeyCode(g.camera)})`;
    document.getElementById('btn-mute').title = `Mute Audio (${formatKeyCode(g.mute)})`;
    document.getElementById('btn-pause').title = `Pause (${formatKeyCode(g.pause)} / Esc)`;
  }

  function renderKeybindLists() {
    const buildRows = (containerId, section, list) => {
      const container = document.getElementById(containerId);
      container.innerHTML = '';
      for (const act of list) {
        const row = document.createElement('div');
        row.className = 'kb-row';
        const label = document.createElement('span');
        label.textContent = act.label;
        const btn = document.createElement('button');
        btn.className = 'kb-btn';
        btn.type = 'button';
        btn.textContent = formatKeyCode(keybinds.data[section][act.id]);
        if (activeCapture && activeCapture.section === section && activeCapture.actionId === act.id) {
          btn.classList.add('listening');
          btn.textContent = '...';
        }
        btn.addEventListener('click', () => startCapture(section, act.id, act.label));
        row.appendChild(label);
        row.appendChild(btn);
        container.appendChild(row);
      }
    };
    buildRows('kb-p1-list', 'p1', ACTIONS);
    buildRows('kb-p2-list', 'p2', ACTIONS);
    buildRows('kb-global-list', 'global', GLOBAL_ACTIONS);

    document.getElementById('opt-arrows-solo').checked = keybinds.data.options.allowArrowsP1Solo;
    document.getElementById('opt-mouse-fire').checked = keybinds.data.options.mouseFire;
    document.getElementById('opt-mouse-aim').checked = !!keybinds.data.options.mouseAim;
    const lsEl = document.getElementById('opt-laser-sight');
    if (lsEl) lsEl.checked = !!keybinds.data.options.laserSight;
    game.laserSightEnabled = !!keybinds.data.options.laserSight;
    document.getElementById('opt-rclick-mode').value = keybinds.data.options.rightClickMode || 'secondary';
  }

  function renderCodex() {
    const puWrap = document.getElementById('codex-powerups');
    puWrap.innerHTML = Object.values(POWERUP_DEFS).map(d => `
      <div class="codex-item" style="--accent:${d.color}">
        <span class="codex-icon">${d.icon}</span>
        <div>
          <div class="codex-name" style="color:${d.color}">${d.name}${d.dur ? ` (${d.dur}s)` : ''}</div>
          <div class="codex-desc">${d.desc}</div>
        </div>
      </div>
    `).join('');

    const enemyMeta = {
      scout:    'Balanced patrol tank. 1 HP · 100 pts.',
      fast:     'Fast flanking wedge tank. 1 HP · 200 pts.',
      sniper:   'Long rail cannon, high-speed shells. 2 HP · 300 pts.',
      mortar:   'Lobs arcing shells with red warning rings! 2 HP · 350 pts.',
      heavy:    'Armored tank; changes color as damaged. 4 HP · 500 pts.',
      shielder: 'Front energy shield blocks normal shells! Flank or use Laser/Cryo/Tesla.',
      engineer: 'Support tank that repairs nearby damaged enemies & bosses!',
      convoy:   'Fast golden loot carrier! Destroy it for +1000 & 2 power-ups.',
      boss:     'Unique Stage Commander on all 10 stages with Phase 2 overdrive!'
    };
    const enWrap = document.getElementById('codex-enemies');
    enWrap.innerHTML = Object.entries(ENEMY_SPECS).map(([id, s]) => {
      const rgb = s.color.map(c => Math.round(c * 255)).join(',');
      return `
        <div class="codex-item" style="--accent:rgb(${rgb})">
          <span class="codex-swatch" style="background:rgb(${rgb})"></span>
          <div>
            <div class="codex-name">${s.name}</div>
            <div class="codex-desc">${enemyMeta[id] || ''}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function setHelpTab(tabName) {
    cancelCapture();
    document.querySelectorAll('.help-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.getElementById('tab-howto').classList.toggle('hidden', tabName !== 'howto');
    document.getElementById('tab-keys').classList.toggle('hidden', tabName !== 'keys');
    document.getElementById('tab-audio').classList.toggle('hidden', tabName !== 'audio');
    document.getElementById('tab-codex').classList.toggle('hidden', tabName !== 'codex');
  }

  function renderAudioSettings() {
    const prefs = audio.prefs;
    const masterBtn = document.getElementById('btn-audio-master');
    masterBtn.textContent = prefs.muted ? 'OFF' : 'ON';
    masterBtn.classList.toggle('on', !prefs.muted);
    ui.setMuteIcon(prefs.muted);

    const slider = document.getElementById('audio-vol-slider');
    const pct = Math.round(prefs.volume * 100);
    slider.value = String(pct);
    document.getElementById('audio-vol-label').textContent = `${pct}%`;

    const packGrid = document.getElementById('audio-pack-grid');
    packGrid.innerHTML = SOUND_PACKS.map(sp => `
      <button type="button" class="pack-card${prefs.pack === sp.id ? ' active' : ''}" data-pack="${sp.id}">
        <div class="pack-name">${sp.name}</div>
        <div class="pack-desc">${sp.desc}</div>
      </button>
    `).join('');
    packGrid.querySelectorAll('.pack-card').forEach(card => {
      card.addEventListener('click', () => {
        audio.unlock();
        audio.setPack(card.dataset.pack);
        audio.playShoot(2, false);
      });
    });

    const catList = document.getElementById('audio-cat-list');
    catList.innerHTML = SFX_CATEGORIES.map(c => {
      const on = prefs.categories[c.id] !== false;
      return `
        <div class="cat-row">
          <div class="cat-meta">
            <div class="cat-name">${c.label}</div>
            <div class="cat-desc">${c.desc}</div>
          </div>
          <div class="cat-actions">
            <button type="button" class="test-sfx-btn" data-test="${c.id}">♪ TEST</button>
            <button type="button" class="toggle-pill${on ? ' on' : ''}" data-cat="${c.id}">${on ? 'ON' : 'OFF'}</button>
          </div>
        </div>
      `;
    }).join('');

    catList.querySelectorAll('.test-sfx-btn').forEach(btn => {
      btn.addEventListener('click', () => audio.previewCategory(btn.dataset.test));
    });
    catList.querySelectorAll('.toggle-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const cid = btn.dataset.cat;
        const next = !(audio.prefs.categories[cid] !== false);
        audio.setCategory(cid, next);
        if (next) audio.previewCategory(cid);
      });
    });
  }

  function startCapture(section, actionId, label) {
    activeCapture = { section, actionId, label };
    const who = section === 'p1' ? 'P1 ' : section === 'p2' ? 'P2 ' : '';
    ui.el.rebindTarget.textContent = `${who}${label.toUpperCase()}`;
    ui.el.rebindBanner.classList.remove('hidden');
    ui.el.rebindFeedback.textContent = 'Waiting for keypress...';
    ui.el.rebindFeedback.classList.remove('note');
    renderKeybindLists();

    input.captureCallback = (code) => {
      if (code === 'Escape') {
        cancelCapture('Rebind cancelled.');
        return;
      }
      const swapped = keybinds.bind(section, actionId, code);
      activeCapture = null;
      input.captureCallback = null;
      ui.el.rebindBanner.classList.add('hidden');
      const msg = swapped
        ? `Bound to ${formatKeyCode(code)} — ${swapped}`
        : `Bound ${who}${label} to ${formatKeyCode(code)}!`;
      ui.el.rebindFeedback.textContent = msg;
      ui.el.rebindFeedback.classList.add('note');
      renderKeybindLists();
    };
  }

  function cancelCapture(feedbackMsg = null) {
    activeCapture = null;
    input.captureCallback = null;
    ui.el.rebindBanner.classList.add('hidden');
    if (feedbackMsg) {
      ui.el.rebindFeedback.textContent = feedbackMsg;
      ui.el.rebindFeedback.classList.remove('note');
    }
    renderKeybindLists();
  }

  function openHelp(initialTab = 'howto') {
    if (helpOpen) return;
    helpOpen = true;
    resumeAfterHelp = false;
    if (game.mode === 'playing') {
      game.mode = 'paused';
      audio.updateEngine(false);
      resumeAfterHelp = true;
    }
    setHelpTab(initialTab);
    renderKeybindLists();
    syncCameraPickers();
    ui.el.helpOverlay.classList.remove('hidden');
  }

  function closeHelp() {
    if (!helpOpen) return;
    cancelCapture();
    helpOpen = false;
    ui.el.helpOverlay.classList.add('hidden');
    if (resumeAfterHelp && game.mode === 'paused') {
      game.mode = 'playing';
      ui.setScreen('hud');
    }
    resumeAfterHelp = false;
  }

  keybinds.onChange(() => {
    renderSummaries();
    renderKeybindLists();
  });
  audio.onChange(() => renderAudioSettings());

  document.getElementById('btn-audio-master').addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
  });
  document.getElementById('audio-vol-slider').addEventListener('input', (e) => {
    audio.unlock();
    audio.setVolume(Number(e.target.value) / 100);
  });

  // Wire Help Modal Tabs & Options
  document.querySelectorAll('.help-tab').forEach(btn => {
    btn.addEventListener('click', () => setHelpTab(btn.dataset.tab));
  });
  document.getElementById('btn-help-close').addEventListener('click', closeHelp);
  document.getElementById('btn-help-done').addEventListener('click', closeHelp);
  document.getElementById('btn-reset-keys').addEventListener('click', () => {
    cancelCapture();
    keybinds.reset();
    ui.el.rebindFeedback.textContent = 'All keys reset to defaults.';
    ui.el.rebindFeedback.classList.add('note');
  });
  document.getElementById('opt-arrows-solo').addEventListener('change', (e) => {
    keybinds.setOption('allowArrowsP1Solo', e.target.checked);
  });
  document.getElementById('opt-mouse-fire').addEventListener('change', (e) => {
    keybinds.setOption('mouseFire', e.target.checked);
  });
  document.getElementById('opt-mouse-aim').addEventListener('change', (e) => {
    keybinds.setOption('mouseAim', e.target.checked);
    input.useMouseAim = e.target.checked;
  });
  document.getElementById('opt-laser-sight')?.addEventListener('change', (e) => {
    keybinds.setOption('laserSight', e.target.checked);
    game.laserSightEnabled = !!e.target.checked;
  });
  document.getElementById('opt-rclick-mode').addEventListener('change', (e) => {
    keybinds.setOption('rightClickMode', e.target.value);
  });
  document.getElementById('btn-pause-help').addEventListener('click', () => openHelp('keys'));
  document.getElementById('btn-hud-help').addEventListener('click', () => openHelp('howto'));

  renderCodex();
  renderSummaries();
  renderKeybindLists();
  renderAudioSettings();

  // ===== Defense Budget Title Menu =====
  let selectedStage = 0;
  let menuIdx = 0;
  const camNames = ['CLASSIC TOP', 'TACTICAL 3D', '3RD-PERSON'];
  const nesItems = Array.from(document.querySelectorAll('#nes-menu .nes-item'));

  const syncCameraPickers = () => {
    document.querySelectorAll('.cam-pill[data-cam]').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.cam) === game.camMode);
    });
  };

  document.querySelectorAll('.cam-pill[data-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playMenuConfirm();
      game.setCameraMode(Number(btn.dataset.cam));
      syncNesMenu();
    });
  });

  const syncNesMenu = () => {
    nesItems.forEach((el, idx) => el.classList.toggle('active', idx === menuIdx));
    ui.el.nesViewVal.textContent = camNames[game.camMode];
    ui.el.nesStageVal.textContent = String(selectedStage + 1).padStart(2, '0');
    ui.setCameraLabel(camNames[game.camMode]);
    syncCameraPickers();
  };
  syncNesMenu();

  // ===== Campaign Mission Briefing / Lore Selector =====
  const campOverlay = document.getElementById('campaign-overlay');
  let campSelectedIdx = 0;

  function renderCampaignModal() {
    const p = progress.data;
    const listEl = document.getElementById('camp-list');
    listEl.innerHTML = CAMPAIGN_MISSIONS.map((m, i) => {
      const cleared = p.completedStages.includes(i + 1);
      return `
        <button type="button" class="camp-item${i === campSelectedIdx ? ' active' : ''}${cleared ? ' cleared' : ''}" data-midx="${i}">
          <span>${m.code} · ${m.title}</span>
          <span class="camp-check">${cleared ? '✓' : '○'}</span>
        </button>
      `;
    }).join('');
    listEl.querySelectorAll('.camp-item').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.unlock();
        audio.playMenuMove();
        campSelectedIdx = Number(btn.dataset.midx);
        selectedStage = campSelectedIdx;
        game.loadStage(campSelectedIdx, true);
        renderCampaignModal();
      });
    });

    const m = CAMPAIGN_MISSIONS[campSelectedIdx];
    const boss = STAGES[campSelectedIdx]?.boss;
    document.getElementById('camp-code').textContent = m.code;
    document.getElementById('camp-title').textContent = m.title;
    document.getElementById('camp-sector').textContent = m.sector;
    document.getElementById('camp-story').textContent = m.briefing;
    document.getElementById('camp-obj').textContent = m.objective;
    document.getElementById('camp-threat').textContent = m.threat;
    document.getElementById('camp-boss').textContent = boss ? `${boss.name} (${boss.powerLabel})` : '—';

    const survBest = document.getElementById('aaa-surv-best');
    if (survBest) {
      survBest.textContent = p.survivalBestWave > 0
        ? `BEST WAVE ${p.survivalBestWave} · ${formatTime(p.survivalBestTime)}`
        : 'ENDLESS WAVES';
    }
  }

  function openCampaign() {
    campSelectedIdx = selectedStage;
    renderCampaignModal();
    ui.el.title.classList.add('hidden');
    campOverlay.classList.remove('hidden');
  }
  function closeCampaign() {
    campOverlay.classList.add('hidden');
    ui.setScreen('title');
  }
  document.getElementById('btn-camp-close').addEventListener('click', closeCampaign);
  document.getElementById('btn-camp-deploy').addEventListener('click', () => {
    campOverlay.classList.add('hidden');
    audio.unlock();
    audio.playMenuConfirm();
    game.startGame(1, campSelectedIdx, 'campaign');
  });
  renderCampaignModal();

  const activateNesItem = (action) => {
    audio.unlock();
    if (action === 'campaign') openCampaign();
    else if (action === 'survival') {
      game.splitScreen = false;
      game.startGame(1, selectedStage, 'survival');
    } else if (action === 'deathmatch') {
      openMatchmakingLobby('deathmatch');
    } else if (action === '1p') {
      game.splitScreen = false;
      game.startGame(1, selectedStage, 'campaign');
    } else if (action === 'online') {
      openMatchmakingLobby('campaign');
    } else if (action === 'garage') openGarage('title');
    else if (action === 'view') {
      game.cycleCamera();
      syncNesMenu();
    } else if (action === 'stage') {
      selectedStage = (selectedStage + 1) % STAGES.length;
      game.loadStage(selectedStage, true);
      syncNesMenu();
    } else if (action === 'controls') {
      openHelp('howto');
    }
  };

  document.getElementById('aaa-view-btn').addEventListener('click', () => {
    audio.unlock();
    audio.playMenuMove();
    game.cycleCamera();
    syncNesMenu();
  });
  document.getElementById('aaa-audio-btn').addEventListener('click', () => {
    audio.unlock();
    const muted = audio.toggleMute();
    ui.setMuteIcon(muted);
    document.getElementById('aaa-audio-state').textContent = muted ? 'MUTED' : 'SOUND ON';
    if (!muted) audio.playMenuConfirm();
  });

  nesItems.forEach((el, idx) => {
    el.addEventListener('mouseenter', () => {
      if (menuIdx !== idx) {
        menuIdx = idx;
        syncNesMenu();
        audio.playMenuMove();
      }
    });
    el.addEventListener('click', () => {
      audio.unlock();
      audio.playMenuConfirm();
      menuIdx = idx;
      activateNesItem(el.dataset.action);
    });
  });

  // Weapon cycling callbacks for wheel, Mouse4/5 & Hold-Q / Middle-Click Radial Weapon Wheel (armed weapons only!)
  input.onWheelCycle = (dir) => {
    if (game.mode === 'playing') game.cycleWeapon(game.localPlayerSlot || 0, dir);
  };
  input.onRightClickCycle = () => {
    if (game.mode === 'playing') game.cycleWeapon(game.localPlayerSlot || 0, 1);
  };

  const radialEl = document.getElementById('weapon-radial');
  let radialOpen = false, radialHoverSlot = -1, radialHoldTid = null, radialOpenedByQ = false;
  let lastMouseClientX = window.innerWidth * 0.5, lastMouseClientY = window.innerHeight * 0.5;
  window.addEventListener('mousemove', (e) => {
    lastMouseClientX = e.clientX;
    lastMouseClientY = e.clientY;
  });

  function openWeaponRadial(cx, cy) {
    if (!radialEl || game.mode !== 'playing') return;
    const p = game.players[game.localPlayerSlot || 0];
    if (!p) return;
    const armed = WEAPONS.map((w, i) => ({ w, i, ammo: p.ammo[i] || 0 })).filter(x => x.ammo > 0);
    radialOpen = true;
    radialHoverSlot = p.weaponIdx;
    const rx = Math.max(125, Math.min(window.innerWidth - 125, cx || window.innerWidth * 0.5));
    const ry = Math.max(125, Math.min(window.innerHeight - 125, cy || window.innerHeight * 0.5));
    radialEl.style.left = `${rx}px`;
    radialEl.style.top = `${ry}px`;
    if (armed.length === 0) {
      radialEl.innerHTML = `<div class="weapon-radial-center">NO SPECIAL<br/>AMMO YET<br/><span style="color:#ffd166">COLLECT PARCELS</span></div>`;
    } else {
      const rad = 76;
      radialEl.innerHTML = `
        <div class="weapon-radial-center">AVAILABLE<br/>(${armed.length})</div>
        ${armed.map((item, idx) => {
          const ang = (idx / armed.length) * Math.PI * 2 - Math.PI * 0.5;
          const ix = 110 + Math.cos(ang) * rad;
          const iy = 110 + Math.sin(ang) * rad;
          const isCur = item.i === p.weaponIdx;
          return `
            <button type="button" class="weapon-radial-item${isCur ? ' active' : ''}" data-rslot="${item.i}" style="left:${ix}px;top:${iy}px;--wc:${item.w.color}">
              <img src="./assets/icons/weapons/${item.w.id}.png" alt="${item.w.name}" />
              <span>${item.w.name} (${item.ammo})</span>
            </button>
          `;
        }).join('')}
      `;
      radialEl.querySelectorAll('[data-rslot]').forEach(btn => {
        btn.addEventListener('mouseenter', () => {
          radialHoverSlot = Number(btn.dataset.rslot);
          radialEl.querySelectorAll('[data-rslot]').forEach(b => b.classList.toggle('active', b === btn));
        });
        btn.addEventListener('mousedown', (ev) => {
          ev.stopPropagation();
          radialHoverSlot = Number(btn.dataset.rslot);
          closeWeaponRadial(true);
        });
      });
    }
    radialEl.classList.remove('hidden');
  }

  function closeWeaponRadial(commit = true) {
    if (!radialOpen) return;
    radialOpen = false;
    radialEl?.classList.add('hidden');
    if (commit && radialHoverSlot >= 0 && game.mode === 'playing') {
      game.selectWeapon(game.localPlayerSlot || 0, radialHoverSlot);
      ui.lastArsenalSig = '';
    }
  }

  input.onRadialToggle = (down, cx, cy) => {
    if (down) openWeaponRadial(cx, cy);
    else closeWeaponRadial(true);
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyQ' && !e.repeat && game.mode === 'playing' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      radialOpenedByQ = false;
      clearTimeout(radialHoldTid);
      radialHoldTid = setTimeout(() => {
        radialOpenedByQ = true;
        openWeaponRadial(lastMouseClientX, lastMouseClientY);
      }, 130);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyQ') {
      clearTimeout(radialHoldTid);
      if (radialOpenedByQ) {
        radialOpenedByQ = false;
        closeWeaponRadial(true);
      }
    }
  });

  // Buttons
  document.getElementById('btn-camera').addEventListener('click', () => {
    game.cycleCamera();
    syncNesMenu();
  });
  document.getElementById('btn-mute').addEventListener('click', () => {
    audio.unlock();
    ui.setMuteIcon(audio.toggleMute());
  });
  document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
  document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
  document.getElementById('btn-restart-stage').addEventListener('click', () => game.restartStage());
  document.getElementById('btn-quit').addEventListener('click', () => {
    game.returnToTitle();
    syncNesMenu();
  });
  document.getElementById('btn-next-stage').addEventListener('click', () => game.nextStage());
  document.getElementById('btn-retry').addEventListener('click', () => game.restartStage());
  document.getElementById('btn-go-menu').addEventListener('click', () => {
    game.returnToTitle();
    syncNesMenu();
  });

  input.onKeyDown = (code) => {
    const g = keybinds.data.global;
    if (helpOpen) {
      if (code === 'Escape') closeHelp();
      return;
    }
    // Title menu keyboard navigation!
    if (game.mode === 'title') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        audio.unlock();
        menuIdx = (menuIdx - 1 + nesItems.length) % nesItems.length;
        syncNesMenu();
        audio.playMenuMove();
        return;
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        audio.unlock();
        menuIdx = (menuIdx + 1) % nesItems.length;
        syncNesMenu();
        audio.playMenuMove();
        return;
      }
      if (code === 'ArrowLeft' || code === 'ArrowRight') {
        const cur = nesItems[menuIdx]?.dataset.action;
        const delta = code === 'ArrowRight' ? 1 : -1;
        if (cur === 'stage') {
          selectedStage = (selectedStage + delta + STAGES.length) % STAGES.length;
          game.loadStage(selectedStage, true);
          syncNesMenu();
          return;
        }
        if (cur === 'view') {
          game.setCameraMode(game.camMode + delta);
          syncNesMenu();
          return;
        }
      }
      if (code === 'Enter' || code === 'Space') {
        activateNesItem(nesItems[menuIdx].dataset.action);
        return;
      }
    }

    if (code === 'Escape' && game.blinkAiming) {
      game.blinkAiming = false;
      game.blinkPlayer = null;
      ui.showToast('↩', 'BLINK CANCELLED', 'Charge preserved!', '#94a3b8');
      return;
    }
    if (code === g.pause || code === 'Escape') game.togglePause();
    if (code === g.camera) {
      game.cycleCamera();
      syncNesMenu();
    }
    if (code === g.mute) {
      audio.unlock();
      ui.setMuteIcon(audio.toggleMute());
    }
    // Quick Restart (R) for instant zero-latency arcade retries!
    if (code === 'KeyR' && (game.mode === 'playing' || game.mode === 'gameover')) {
      game.restartStage();
      return;
    }

    // Direct 8-slot Arsenal hotkeys 1–8 (ALL 8 weapons unlocked!)
    if (game.mode === 'playing') {
      const m = /^Digit([1-8])$/.exec(code);
      if (m) {
        const wIdx = Number(m[1]) - 1;
        if (wIdx >= 0 && wIdx < WEAPONS.length) {
          game.selectWeapon(game.localPlayerSlot || 0, wIdx);
          ui.lastArsenalSig = ''; // force immediate highlight refresh!
        }
      }
    }
  };

  // Show touch controls only on coarse pointer / touch screens
  if (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) {
    document.getElementById('touch-controls').classList.remove('hidden');
    document.querySelectorAll('.dpad-btn').forEach(btn => {
      const dir = btn.dataset.dir;
      const set = (v) => { input.touchDir[dir] = v; };
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); set(true); });
      btn.addEventListener('touchend', () => set(false));
      btn.addEventListener('touchcancel', () => set(false));
    });
    const bindTouch = (id, key) => {
      const el = document.getElementById(id);
      el.addEventListener('touchstart', (e) => { e.preventDefault(); input[key] = true; });
      el.addEventListener('touchend', () => { input[key] = false; });
      el.addEventListener('touchcancel', () => { input[key] = false; });
    };
    bindTouch('touch-fire', 'touchFire');
    bindTouch('touch-dash', 'touchDash');
    bindTouch('touch-emp', 'touchEmp');
  }

  // ===== Fullscreen Mode Toggle (Title, HUD & Pause) =====
  const syncFullscreenLabels = () => {
    const isFs = !!document.fullscreenElement;
    document.querySelectorAll('.js-fs-label').forEach(el => {
      el.textContent = isFs ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
    });
    renderer.resize();
  };
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        // Lock Escape key in Chromium so Escape opens Pause/Exit menu instead of leaving Fullscreen!
        if (navigator.keyboard && navigator.keyboard.lock) {
          navigator.keyboard.lock(['Escape']).catch(() => {});
        }
      } else {
        if (navigator.keyboard && navigator.keyboard.unlock) {
          try { navigator.keyboard.unlock(); } catch {}
        }
        await document.exitFullscreen();
      }
    } catch {}
  };
  document.querySelectorAll('.js-toggle-fullscreen').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFullscreen();
    });
  });
  document.addEventListener('fullscreenchange', syncFullscreenLabels);

  // ===== Structured Bilingual (EN / БГ Cyrillic) Beta Review Modal =====
  const fbOverlay = document.getElementById('feedback-overlay');
  const fbForm = document.getElementById('feedback-form');
  const fbStatus = document.getElementById('fb-status');
  const fbTagGrid = document.getElementById('fb-tag-grid');
  let fbLang = localStorage.getItem('db3d_fb_lang') === 'bg' ? 'bg' : 'en';
  let fbRating = 5;
  let fbPacing = 'good';
  let fbDiff = 'balanced';
  const fbSelectedTags = new Set();
  let fbWasPlaying = false;

  const FB_ELEMENTS = [
    { id: 'aiming',      en: '🎯 Aiming & Controls',     bg: '🎯 Прицелване и управление' },
    { id: 'speed',       en: '⏱ Game Speed & Pacing',    bg: '⏱ Скорост и темпо' },
    { id: 'bosses',      en: '🤖 Bosses & Transforms',   bg: '🤖 Босове и трансформации' },
    { id: 'weapons',     en: '⚡ Weapons & 3.5s Laser',  bg: '⚡ Оръжия и 3.5s Лазер' },
    { id: 'abilities',   en: '🛡️ Parry & Teleport Blink',bg: '🛡️ Париране и Телепорт' },
    { id: 'map',         en: '🗺️ Arena & Environment',   bg: '🗺️ Карта и среда' },
    { id: 'audio',       en: '🔊 Sound & Laser SFX',     bg: '🔊 Звук и ефекти' },
    { id: 'multiplayer', en: '🤝 Co-op & Deathmatch',    bg: '🤝 Кооп и Deathmatch' },
    { id: 'visuals',     en: '🎨 Visuals & HUD',         bg: '🎨 Визия и интерфейс' },
    { id: 'hangar',      en: '🛠 Hangar & Upgrades',     bg: '🛠 Хангар и ъпгрейди' }
  ];

  const FB_COPY = {
    en: {
      title: 'LEAVE FEEDBACK',
      sub: 'Pick the game elements you want to review, tap quick ratings, and share your thoughts in English or Bulgarian (Кирилица)!',
      tagsLbl: 'GAME ELEMENTS & ARTIFACTS (SELECT ANY)',
      pacingLbl: 'GAME SPEED / PACING',
      diffLbl: 'DIFFICULTY',
      paceOpts: { slow: 'Too Slow', good: 'Just Right', fast: 'Too Fast' },
      diffOpts: { easy: 'Too Easy', balanced: 'Balanced', hard: 'Too Hard' },
      nameLbl: 'YOUR NAME / NICKNAME (OPTIONAL)',
      namePh: 'e.g. Alex',
      ratingLbl: 'OVERALL RATING',
      likedLbl: 'WHAT WORKED BEST? (OPTIONAL)',
      likedPh: 'Favorite weapon, boss transform, laser sound, or moment...',
      msgLbl: 'WHAT SHOULD BE IMPROVED OR FIXED?',
      msgPh: 'Write your constructive thoughts, bugs, or ideas here...',
      submit: '✉ SUBMIT REVIEW',
      sending: 'Sending...',
      sent: '✓ Thank you! Your review was saved.',
      sentLocal: '✓ Saved locally (cloud review storage active on live site).',
      errEmpty: 'Please write a short note or highlight what worked best.',
      review: 'View All Reviews ↗'
    },
    bg: {
      title: 'ОСТАВИ ОТЗИВ',
      sub: 'Избери елементите на играта, които оценяваш, дай бърза оценка и сподели мнението си на български (кирилица) или английски!',
      tagsLbl: 'ЕЛЕМЕНТИ И МЕХАНИКИ (ИЗБЕРИ КОИТО ИСКАШ)',
      pacingLbl: 'СКОРОСТ / ТЕМПО НА ИГРАТА',
      diffLbl: 'ТРУДНОСТ',
      paceOpts: { slow: 'Бавна', good: 'Точно', fast: 'Бърза' },
      diffOpts: { easy: 'Лесно', balanced: 'Балансирано', hard: 'Трудно' },
      nameLbl: 'ИМЕ / ПРЯКОР (ПО ЖЕЛАНИЕ)',
      namePh: 'напр. Иван',
      ratingLbl: 'ОБЩА ОЦЕНКА',
      likedLbl: 'КАКВО ТИ ХАРЕСА НАЙ-МНОГО? (ПО ЖЕЛАНИЕ)',
      likedPh: 'Любимо оръжие, трансформация на бос, звук или момент...',
      msgLbl: 'КАКВО ТРЯБВА ДА СЕ ПОДОБРИ ИЛИ ОПРАВИ?',
      msgPh: 'Напиши градивни бележки, бъгове или идеи тук...',
      submit: '✉ ИЗПРАТИ ОТЗИВ',
      sending: 'Изпращане...',
      sent: '✓ Благодарим! Отзивът ти беше записан успешно.',
      sentLocal: '✓ Записано локално (облачният запис работи на онлайн страницата).',
      errEmpty: 'Моля, напиши кратък отзив или какво ти е харесало.',
      review: 'Преглед на всички отзиви ↗'
    }
  };

  function renderFbTags() {
    if (!fbTagGrid) return;
    fbTagGrid.innerHTML = FB_ELEMENTS.map(el => `
      <button type="button" class="fb-tag-chip${fbSelectedTags.has(el.id) ? ' on' : ''}" data-fbtag="${el.id}">
        ${fbLang === 'bg' ? el.bg : el.en}
      </button>
    `).join('');
    fbTagGrid.querySelectorAll('.fb-tag-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.fbtag;
        if (fbSelectedTags.has(id)) fbSelectedTags.delete(id);
        else fbSelectedTags.add(id);
        btn.classList.toggle('on', fbSelectedTags.has(id));
      });
    });
  }

  function applyFbLang(lang) {
    fbLang = lang === 'bg' ? 'bg' : 'en';
    try { localStorage.setItem('db3d_fb_lang', fbLang); } catch {}
    const c = FB_COPY[fbLang];
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('fb-title', c.title);
    setT('fb-subtitle', c.sub);
    setT('fb-lbl-tags', c.tagsLbl);
    setT('fb-lbl-pacing', c.pacingLbl);
    setT('fb-lbl-diff', c.diffLbl);
    setT('fb-lbl-name', c.nameLbl);
    setT('fb-lbl-rating', c.ratingLbl);
    setT('fb-lbl-liked', c.likedLbl);
    setT('fb-lbl-msg', c.msgLbl);
    setT('fb-submit-btn', c.submit);
    setT('fb-review-link', c.review);
    const nameIn = document.getElementById('fb-name');
    const likedIn = document.getElementById('fb-liked');
    const msgIn = document.getElementById('fb-msg');
    if (nameIn) nameIn.placeholder = c.namePh;
    if (likedIn) likedIn.placeholder = c.likedPh;
    if (msgIn) msgIn.placeholder = c.msgPh;
    document.querySelectorAll('#fb-pacing-row .fb-pulse-btn').forEach(b => {
      b.textContent = c.paceOpts[b.dataset.pace] || b.dataset.pace;
      b.classList.toggle('active', b.dataset.pace === fbPacing);
    });
    document.querySelectorAll('#fb-diff-row .fb-pulse-btn').forEach(b => {
      b.textContent = c.diffOpts[b.dataset.diff] || b.dataset.diff;
      b.classList.toggle('active', b.dataset.diff === fbDiff);
    });
    document.querySelectorAll('.fb-lang-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.fblang === fbLang);
    });
    renderFbTags();
  }

  function openFeedbackModal() {
    if (!fbOverlay) return;
    fbWasPlaying = game.mode === 'playing';
    if (fbWasPlaying) game.togglePause(true);
    applyFbLang(fbLang);
    if (fbStatus) { fbStatus.textContent = ''; fbStatus.className = 'fb-status'; }
    fbOverlay.classList.remove('hidden');
  }

  function closeFeedbackModal() {
    if (!fbOverlay) return;
    fbOverlay.classList.add('hidden');
    if (fbWasPlaying && game.mode === 'paused') {
      game.togglePause(false);
    }
    fbWasPlaying = false;
  }

  document.querySelectorAll('.js-open-feedback').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFeedbackModal();
    });
  });
  document.getElementById('btn-fb-close')?.addEventListener('click', closeFeedbackModal);
  fbOverlay?.addEventListener('click', (e) => {
    if (e.target === fbOverlay) closeFeedbackModal();
  });
  document.querySelectorAll('.fb-lang-btn').forEach(btn => {
    btn.addEventListener('click', () => applyFbLang(btn.dataset.fblang));
  });
  document.querySelectorAll('#fb-pacing-row .fb-pulse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      fbPacing = btn.dataset.pace;
      document.querySelectorAll('#fb-pacing-row .fb-pulse-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  document.querySelectorAll('#fb-diff-row .fb-pulse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      fbDiff = btn.dataset.diff;
      document.querySelectorAll('#fb-diff-row .fb-pulse-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  document.querySelectorAll('#fb-stars .fb-star').forEach(btn => {
    btn.addEventListener('click', () => {
      fbRating = Number(btn.dataset.val) || 5;
      document.querySelectorAll('#fb-stars .fb-star').forEach(s => {
        s.classList.toggle('on', Number(s.dataset.val) <= fbRating);
      });
    });
  });
  fbForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = FB_COPY[fbLang];
    const msgEl = document.getElementById('fb-msg');
    const likedEl = document.getElementById('fb-liked');
    const nameEl = document.getElementById('fb-name');
    const submitBtn = document.getElementById('fb-submit-btn');
    const message = (msgEl?.value || '').trim();
    const liked = (likedEl?.value || '').trim();
    if (!message && !liked) {
      if (fbStatus) { fbStatus.textContent = c.errEmpty; fbStatus.className = 'fb-status err'; }
      return;
    }
    const payload = {
      name: (nameEl?.value || '').trim() || (fbLang === 'bg' ? 'Анонимен' : 'Anonymous'),
      rating: fbRating,
      tags: Array.from(fbSelectedTags),
      pacing: fbPacing,
      difficulty: fbDiff,
      liked,
      message,
      lang: fbLang,
      stage: `OP-${String((game.stageIndex || 0) + 1).padStart(2, '0')} (${game.gameMode}/${game.mode})`,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      build: 'v52',
      createdAt: new Date().toISOString()
    };
    if (submitBtn) submitBtn.disabled = true;
    if (fbStatus) { fbStatus.textContent = c.sending; fbStatus.className = 'fb-status'; }
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (msgEl) msgEl.value = '';
      if (likedEl) likedEl.value = '';
      fbSelectedTags.clear();
      renderFbTags();
      if (fbStatus) { fbStatus.textContent = c.sent; fbStatus.className = 'fb-status ok'; }
    } catch {
      try {
        const arr = JSON.parse(localStorage.getItem('db3d_local_feedback') || '[]');
        arr.unshift(payload);
        localStorage.setItem('db3d_local_feedback', JSON.stringify(arr.slice(0, 200)));
      } catch {}
      if (msgEl) msgEl.value = '';
      if (likedEl) likedEl.value = '';
      if (fbStatus) { fbStatus.textContent = c.sentLocal; fbStatus.className = 'fb-status ok'; }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Responsive resizing
  const onResize = () => renderer.resize();
  window.addEventListener('resize', onResize);
  onResize();

  // Main smooth animation loop
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    renderer.resize();
    game.update(dt, input);
    game.render();
    // Toggle Split-Screen divider overlay cleanly
    const sdEl = document.getElementById('split-divider');
    if (sdEl) sdEl.classList.toggle('hidden', !(game.splitScreen && game.numPlayers === 2 && (game.mode === 'playing' || game.mode === 'intro')));
    // Broadcast online co-op snapshots / client inputs
    if (net.role === 'client' && game.mode === 'playing') {
      const ci = game._lastClientInput || input.getPlayerInput(0, 1);
      game._lastClientInput = null;
      if (ci) {
        if (ci.dash) queuedClientTriggers.dash = true;
        if (ci.emp) queuedClientTriggers.emp = true;
        if (ci.parry) queuedClientTriggers.parry = true;
        if (ci.blink) queuedClientTriggers.blink = true;
        if (ci.power) queuedClientTriggers.power = true;
        if (ci.cancel) queuedClientTriggers.cancel = true;
        if (ci.confirmBlink) queuedClientTriggers.confirmBlink = true;
        if (ci.cycle) queuedClientTriggers.cycle = true;
        const hasTrigger = queuedClientTriggers.dash || queuedClientTriggers.emp || queuedClientTriggers.parry ||
          queuedClientTriggers.blink || queuedClientTriggers.power || queuedClientTriggers.cancel ||
          queuedClientTriggers.confirmBlink || queuedClientTriggers.cycle;
        const inputTick = Math.floor(now / 33);
        if (hasTrigger || inputTick !== lastInputTick) {
          lastInputTick = inputTick;
          net.sendClientInput({
            ...ci,
            dash: ci.dash || queuedClientTriggers.dash,
            emp: ci.emp || queuedClientTriggers.emp,
            parry: ci.parry || queuedClientTriggers.parry,
            blink: ci.blink || queuedClientTriggers.blink,
            power: ci.power || queuedClientTriggers.power,
            cancel: ci.cancel || queuedClientTriggers.cancel,
            confirmBlink: ci.confirmBlink || queuedClientTriggers.confirmBlink,
            cycle: ci.cycle || queuedClientTriggers.cycle
          });
          queuedClientTriggers.dash = false; queuedClientTriggers.emp = false;
          queuedClientTriggers.parry = false; queuedClientTriggers.blink = false;
          queuedClientTriggers.power = false; queuedClientTriggers.cancel = false;
          queuedClientTriggers.confirmBlink = false; queuedClientTriggers.cycle = false;
        }
      }
    } else if (net.role === 'host' && game.mode === 'playing' && Math.floor(now / 50) !== lastSnapTick) {
      lastSnapTick = Math.floor(now / 50);
      net.sendHostSnapshot(game.getSnapshot());
    }
    requestAnimationFrame(frame);
  }
  let lastSnapTick = 0;
  let lastInputTick = 0;
  const queuedClientTriggers = { dash: false, emp: false, parry: false, blink: false, power: false, cancel: false, confirmBlink: false, cycle: false };
  requestAnimationFrame(frame);
}

boot();
