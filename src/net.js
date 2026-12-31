// Host-Authoritative 1–4 Player Online Matchmaking Adapter (Cloudflare Durable Object WebSocket Relay!)
// Supports: Player Names, Cosmetic Tank Styles, Exclusive Color Locking, Host Map/Mode Picker, & All-Ready Gate!

const RELAY_HOST = 'battle-tank-coop.loshkotel.workers.dev';
const RELAY_WS_BASE = `wss://${RELAY_HOST}/room/`;
const RELAY_PRESENCE_WS = `wss://${RELAY_HOST}/presence`;
const RELAY_REGISTER_URL = `https://${RELAY_HOST}/register`;

export const PLAYER_COLORS = [
  { id: 'gold',    name: 'GOLD',    hex: '#ffd166', rgb: [1.0, 0.80, 0.22], trim: [0.85, 0.56, 0.08] },
  { id: 'cyan',    name: 'CYAN',    hex: '#38e8ff', rgb: [0.22, 0.88, 0.96], trim: [0.06, 0.55, 0.78] },
  { id: 'emerald', name: 'EMERALD', hex: '#4ade80', rgb: [0.28, 0.92, 0.48], trim: [0.10, 0.62, 0.28] },
  { id: 'magenta', name: 'MAGENTA', hex: '#f472b6', rgb: [0.95, 0.36, 0.86], trim: [0.68, 0.14, 0.60] },
  { id: 'orange',  name: 'ORANGE',  hex: '#fb923c', rgb: [0.98, 0.56, 0.18], trim: [0.76, 0.34, 0.06] },
  { id: 'cobalt',  name: 'COBALT',  hex: '#60a5fa', rgb: [0.32, 0.62, 1.0],  trim: [0.14, 0.36, 0.82] },
  { id: 'crimson', name: 'CRIMSON', hex: '#f87171', rgb: [0.95, 0.28, 0.32], trim: [0.68, 0.12, 0.16] },
  { id: 'lime',    name: 'LIME',    hex: '#a3e635', rgb: [0.64, 0.90, 0.20], trim: [0.42, 0.65, 0.08] }
];

export const TANK_STYLES = [
  { id: 'std',     name: 'Vanguard',   hull: 'tankHull',      desc: 'Classic balanced armored silhouette' },
  { id: 'fast',    name: 'Interceptor',hull: 'tankHullFast',  desc: 'Sleek aero wedge chassis' },
  { id: 'heavy',   name: 'Juggernaut', hull: 'tankHullHeavy', desc: 'Wide heavy brawler chassis' },
  { id: 'royal',   name: 'Sovereign',  hull: 'tankHullRoyal', desc: 'Over-budget gilded fortress chassis' }
];

const EMPTY_INPUT = () => ({ x: 0, z: 0, fire: false, alt: false, dash: false, emp: false, parry: false, blink: false, power: false, cycle: false, selWep: -1 });

export class NetworkAdapter {
  constructor() {
    this.role = 'offline'; // 'offline' | 'host' | 'client'
    this.slotId = 0;
    this.lobbyCode = '';
    this.hostToken = '';
    this.ws = null;
    this.channel = null;
    this.stageIdx = 0;
    this.dmMapIdx = 0;
    this.matchMode = 'deathmatch'; // 'deathmatch' | 'tdm' | 'koth' | 'campaign'
    this.matchSettings = { dmTime: 180, aiCap: 3, botFill: true };
    this.localName = localStorage.getItem('db3d_player_name') || 'PLAYER 1';
    this.localColor = PLAYER_COLORS[0].id;
    this.localTank = TANK_STYLES[0].id;
    this.roster = {}; // slotId -> { slot, name, color, tank, activity, ready }
    this.remoteInputs = { 1: EMPTY_INPUT(), 2: EMPTY_INPUT(), 3: EMPTY_INPUT() };
    this.remoteInput = this.remoteInputs[1];
    this.localActivity = 'In Lobby';
    this.localReady = false;
    this.lastSnapshot = null;
    this.pingMs = null;
    this._pingTimer = null;
    this._reconnectTimer = null;
    this._joinTimeout = null;
    this._manualLeave = false;
    this.presenceWs = null;
    this.onlineTotal = 1;
    this.openRooms = [];
    this.onStatusChange = null;
    this.onStartMatch = null;
    this.onReturnLobby = null;
    this.onSnapshot = null;
    this.onTileDelta = null;
    this.onNetEvent = null;
    this.onHostLeft = null;
    this.onPresenceChange = null;
    this.onDirectoryChange = null;
    this.onPingChange = null;
    this.onPeerDisconnect = null;
    this.onPeerReconnect = null;
    this.connectPresence();
  }

  connectPresence() {
    if (this.presenceWs) return;
    try {
      const ws = new WebSocket(RELAY_PRESENCE_WS);
      this.presenceWs = ws;
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'directory') {
            this.onlineTotal = Math.max(1, Number(msg.online) || 1);
            this.openRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
            if (this.onDirectoryChange) this.onDirectoryChange(this.onlineTotal, this.openRooms);
          }
        } catch {}
      };
      ws.onclose = () => {
        this.presenceWs = null;
        setTimeout(() => this.connectPresence(), 5000);
      };
    } catch {}
  }

  _registerRoom(remove = false, mapName = '') {
    if (this.role !== 'host' || !this.lobbyCode) return;
    fetch(RELAY_REGISTER_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        code: this.lobbyCode,
        hostName: this.localName,
        mode: this.matchMode,
        mapName: mapName || (this.matchMode !== 'campaign' ? `DM Map ${this.dmMapIdx + 1}` : `OP-${this.stageIdx + 1}`),
        count: remove ? 0 : this.playerCount,
        remove
      })
    }).catch(() => {});
  }

  returnToLobby() {
    if (this.role === 'host') {
      for (const p of Object.values(this.roster)) p.ready = false;
      this.localReady = false;
      this._send({ type: 'return_lobby' });
      this._broadcastRoster();
      this._registerRoom(false);
    }
    if (this.onReturnLobby) this.onReturnLobby();
  }

  get peers() {
    return Object.values(this.roster).sort((a, b) => a.slot - b.slot).map(p => p.name);
  }

  get playerCount() {
    return Math.max(1, Object.keys(this.roster).length);
  }

  isOnlineCoop() {
    return (this.role === 'host' || this.role === 'client') && this.playerCount >= 2;
  }

  isInLobby() {
    return this.role === 'host' || this.role === 'client';
  }

  _ensureHostRoster() {
    if (this.role !== 'host') return;
    this.slotId = 0;
    if (!this.roster[0]) {
      this.roster[0] = {
        slot: 0,
        name: this.localName,
        color: this.localColor,
        tank: this.localTank,
        activity: this.localActivity || 'In Lobby',
        ready: !!this.localReady
      };
    } else {
      this.roster[0].slot = 0;
      this.roster[0].name = this.localName;
      this.roster[0].color = this.localColor;
      this.roster[0].tank = this.localTank;
    }
  }

  allReady() {
    const members = Object.values(this.roster);
    return members.length >= 1 && members.every(m => !!m.ready);
  }

  allGuestsReady() {
    const guests = Object.values(this.roster).filter(m => m.slot !== 0);
    return guests.every(m => !!m.ready);
  }

  canStartMatch() {
    return this.role === 'host' && Object.keys(this.roster).length >= 1 && this.allGuestsReady();
  }

  getTakenColors(exceptSlot = null) {
    const set = new Set();
    for (const m of Object.values(this.roster)) {
      if (m.slot !== exceptSlot && m.color) set.add(m.color);
    }
    return set;
  }

  _pickFreeColor(preferred = null) {
    const taken = this.getTakenColors(this.slotId);
    if (preferred && !taken.has(preferred)) return preferred;
    for (const c of PLAYER_COLORS) {
      if (!taken.has(c.id)) return c.id;
    }
    return PLAYER_COLORS[0].id;
  }

  _genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  setLocalProfile({ name, color, tank } = {}) {
    if (typeof name === 'string') {
      const clean = name.trim().slice(0, 18) || `P${this.slotId + 1}`;
      this.localName = clean;
      try { localStorage.setItem('db3d_player_name', clean); } catch {}
    }
    if (color) {
      const taken = this.getTakenColors(this.slotId);
      if (!taken.has(color)) this.localColor = color;
    }
    if (tank) this.localTank = tank;
    if (this.role === 'host') this._ensureHostRoster();
    if (this.roster[this.slotId]) {
      this.roster[this.slotId].name = this.localName;
      this.roster[this.slotId].color = this.localColor;
      this.roster[this.slotId].tank = this.localTank;
    }
    if (this.role !== 'offline') {
      this._send({ type: 'profile', slot: this.slotId, name: this.localName, color: this.localColor, tank: this.localTank });
      if (this.role === 'host') this._broadcastRoster();
      this._emitPresence();
    }
  }

  setMatchConfig(mode, mapIdx, settings = null) {
    const valid = ['deathmatch', 'tdm', 'koth', 'campaign'];
    if (mode && valid.includes(mode)) this.matchMode = mode;
    if (typeof mapIdx === 'number') {
      if (this.matchMode === 'campaign') this.stageIdx = mapIdx;
      else this.dmMapIdx = mapIdx;
    }
    if (settings && typeof settings === 'object') {
      this.matchSettings = { ...this.matchSettings, ...settings };
    }
    if (this.role === 'host') {
      this._broadcastRoster();
      this._registerRoom(false);
      this._emitPresence();
    }
  }

  createLobby(mode = 'deathmatch', mapIdx = 0, name = null) {
    this.leave();
    this._manualLeave = false;
    this.role = 'host';
    this.slotId = 0;
    this.lobbyCode = this._genCode();
    this.hostToken = Math.random().toString(36).slice(2, 12);
    const valid = ['deathmatch', 'tdm', 'koth', 'campaign'];
    this.matchMode = valid.includes(mode) ? mode : 'deathmatch';
    if (this.matchMode === 'campaign') this.stageIdx = mapIdx;
    else this.dmMapIdx = mapIdx;
    if (name) this.localName = name.trim().slice(0, 18) || 'HOST';
    this.localColor = PLAYER_COLORS[0].id;
    this.localActivity = 'In Lobby';
    this.localReady = false;
    this.roster = {
      0: { slot: 0, name: this.localName, color: this.localColor, tank: this.localTank, activity: 'In Lobby', ready: false }
    };
    this._openSocket(this.lobbyCode);
    this._registerRoom(false);
    this._emitStatus(`Room ${this.lobbyCode} created! Share the code or Invite Link.`);
    this._emitPresence();
    return this.lobbyCode;
  }

  joinLobby(code, name = null) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean) {
      this._emitStatus('Enter a valid 4-letter Room Code to join.');
      return false;
    }
    this.leave();
    this._manualLeave = false;
    this.role = 'client';
    this.slotId = 1;
    this.lobbyCode = clean;
    if (name) this.localName = name.trim().slice(0, 18) || 'PLAYER';
    this.localActivity = 'In Lobby';
    this.localReady = false;
    this.roster = {};
    // Wait for server's authoritative 'slot' message before sending 'join' (avoids duplicate joins & wrong slot IDs)
    this._openSocket(clean);
    this._joinTimeout = setTimeout(() => {
      if (this.role === 'client' && Object.keys(this.roster).length === 0) {
        this._send({ type: 'request_sync' });
        this._emitStatus(`Still syncing Room ${clean}... waiting for host response.`);
      }
    }, 4000);
    this._emitStatus(`Connecting to Room ${clean}...`);
    this._emitPresence();
    return true;
  }

  startMatch(force = false) {
    if (this.role !== 'host') return false;
    this._ensureHostRoster();
    if (!force && !this.allGuestsReady()) {
      this._emitStatus('Waiting for all players to press READY!');
      return false;
    }
    this.localReady = false;
    for (const p of Object.values(this.roster)) p.ready = false;
    const rosterList = Object.values(this.roster).sort((a, b) => a.slot - b.slot);
    this._send({
      type: 'start',
      stageIdx: this.stageIdx,
      dmMapIdx: this.dmMapIdx,
      mode: this.matchMode,
      settings: this.matchSettings,
      roster: rosterList
    });
    this._emitPresence();
    if (this.onStartMatch) this.onStartMatch(this.stageIdx, this.matchMode, rosterList, this.dmMapIdx, this.matchSettings);
    return true;
  }

  sendActivity(text) {
    this.localActivity = text;
    if (this.role === 'host') this._ensureHostRoster();
    if (this.roster[this.slotId]) this.roster[this.slotId].activity = text;
    if (this.role !== 'offline') {
      this._send({ type: 'activity', slot: this.slotId, text });
      if (this.role === 'host') this._broadcastRoster();
      this._emitPresence();
    }
  }

  setReady(ready) {
    if (this.role === 'offline') return;
    this.localReady = !!ready;
    if (this.role === 'host') {
      this._ensureHostRoster();
      this.roster[0].ready = this.localReady;
      this._broadcastRoster();
    } else {
      if (this.roster[this.slotId]) this.roster[this.slotId].ready = this.localReady;
      this._send({ type: 'ready', slot: this.slotId, ready: this.localReady });
    }
    this._emitPresence();
  }

  _abortJoin(message) {
    this._manualLeave = true;
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
    if (this._joinTimeout) { clearTimeout(this._joinTimeout); this._joinTimeout = null; }
    if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; }
    if (this.ws) { try { this.ws.close(); } catch {} this.ws = null; }
    if (this.channel) { try { this.channel.close(); } catch {} this.channel = null; }
    this.role = 'offline';
    this.slotId = 0;
    this.lobbyCode = '';
    this.roster = {};
    this.localReady = false;
    this.localActivity = 'Offline';
    this.pingMs = null;
    if (this.onPingChange) this.onPingChange(null);
    this._emitStatus(message);
    this._emitPresence();
  }

  leave() {
    this._manualLeave = true;
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
    if (this._joinTimeout) { clearTimeout(this._joinTimeout); this._joinTimeout = null; }
    if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; }
    this._registerRoom(true);
    this.pingMs = null;
    if (this.onPingChange) this.onPingChange(null);
    if (this.ws) {
      try { this._send({ type: 'leave', slot: this.slotId }); this.ws.close(); } catch {}
      this.ws = null;
    }
    if (this.channel) {
      try { this._send({ type: 'leave', slot: this.slotId }); this.channel.close(); } catch {}
      this.channel = null;
    }
    this.role = 'offline';
    this.slotId = 0;
    this.lobbyCode = '';
    this.hostToken = '';
    this.roster = {};
    this.localReady = false;
    this.localActivity = 'Offline';
    this.lastSnapshot = null;
    this._emitStatus('Offline');
    this._emitPresence();
  }

  sendClientInput(inputObj) {
    if (this.role !== 'client') return;
    this._send({ type: 'input', slot: this.slotId, input: inputObj });
  }

  sendHostSnapshot(snapshot) {
    if (this.role !== 'host') return;
    this._send({ type: 'snapshot', data: snapshot });
  }

  sendTileDelta(sc, sr, val) {
    if (this.role !== 'host') return;
    this._send({ type: 'tile_delta', sc, sr, val });
  }

  sendNetEvent(evt) {
    if (this.role === 'offline') return;
    this._send({ type: 'net_event', evt });
  }

  _broadcastRoster() {
    if (this.role !== 'host') return;
    this._send({
      type: 'roster_sync',
      roster: this.roster,
      stageIdx: this.stageIdx,
      dmMapIdx: this.dmMapIdx,
      mode: this.matchMode,
      settings: this.matchSettings
    });
  }

  _openSocket(code, onOpenCb = null, reclaimSlot = null) {
    try {
      const params = new URLSearchParams();
      if (this.role === 'host') {
        params.set('role', 'host');
        if (this.hostToken) params.set('token', this.hostToken);
      } else if (this.role === 'client') {
        params.set('role', 'client');
        if (typeof reclaimSlot === 'number' && reclaimSlot >= 1) params.set('reclaim', String(reclaimSlot));
      }
      const qs = params.toString() ? `?${params.toString()}` : '';
      const ws = new WebSocket(`${RELAY_WS_BASE}${encodeURIComponent(code)}${qs}`);
      this.ws = ws;
      ws.onopen = () => {
        if (this.ws !== ws) return;
        if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
        if (this.role === 'host') {
          this._ensureHostRoster();
          this._emitStatus(`Room ${code} LIVE · Waiting for players to join & ready up`);
          this._registerRoom(false);
        } else {
          this._emitStatus(`Connected to Room ${code} · Syncing lobby...`);
        }
        if (this._pingTimer) clearInterval(this._pingTimer);
        this._pingTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this._send({ type: 'ping', t: Date.now() });
            if (this.role === 'host') this._registerRoom(false);
          }
        }, 3000);
        this._send({ type: 'ping', t: Date.now() });
        if (onOpenCb) onOpenCb();
      };
      ws.onmessage = (ev) => {
        if (this.ws !== ws) return;
        try { this._handleMessage(JSON.parse(ev.data)); } catch {}
      };
      ws.onerror = () => {
        if (this.ws !== ws) return;
        this._emitStatus('Relay connection hiccup — attempting reconnect...');
      };
      ws.onclose = (ev) => {
        if (this.ws !== ws) return;
        this.ws = null;
        // Do not auto-reconnect if manually left or server explicitly rejected (4004 no_host / 1008 full)
        if (ev && (ev.code === 4004 || ev.code === 1008)) return;
        if (!this._manualLeave && this.role !== 'offline' && this.lobbyCode) {
          this._emitStatus(`Reconnecting to Room ${this.lobbyCode}...`);
          this._reconnectTimer = setTimeout(() => {
            if (!this._manualLeave && this.role !== 'offline' && this.lobbyCode) {
              this._openSocket(this.lobbyCode, null, this.role === 'client' ? this.slotId : 0);
            }
          }, 1800);
        }
      };
    } catch {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(`defense_budget_lobby_${code}`);
        this.channel.onmessage = (ev) => this._handleMessage(ev.data);
        if (onOpenCb) onOpenCb();
      }
    }
  }

  _send(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send(JSON.stringify(msg)); } catch {}
    } else if (this.channel) {
      try { this.channel.postMessage(msg); } catch {}
    }
  }

  _handleMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'pong' && typeof msg.t === 'number') {
      this.pingMs = Math.max(1, Math.min(999, Date.now() - msg.t));
      if (this.onPingChange) this.onPingChange(this.pingMs);
      return;
    }
    if (msg.type === 'return_lobby') {
      this.localReady = false;
      if (this.onReturnLobby) this.onReturnLobby();
      return;
    }
    if (msg.type === 'no_host') {
      const code = this.lobbyCode;
      this._abortJoin(`Room ${code} not found or the host has already left.`);
      return;
    }
    if (msg.type === 'full') {
      const code = this.lobbyCode;
      this._abortJoin(`Room ${code} is full (4/4).`);
      return;
    }
    if (msg.type === 'room_exists' && this.role === 'host') {
      // Extremely rare 4-char code collision: silently generate a new code and reconnect
      this.lobbyCode = this._genCode();
      this._openSocket(this.lobbyCode);
      this._registerRoom(false);
      this._emitPresence();
      return;
    }
    if (msg.type === 'slot') {
      if (this.role === 'host') {
        // Host is ALWAYS slot 0; never let a relay slot message overwrite host's slotId!
        this.slotId = 0;
        this._ensureHostRoster();
        this._broadcastRoster();
        this._emitPresence();
      } else if (this.role === 'client') {
        this.slotId = typeof msg.slot === 'number' && msg.slot >= 1 ? msg.slot : 1;
        this._send({
          type: 'join',
          slot: this.slotId,
          name: this.localName,
          color: this.localColor,
          tank: this.localTank,
          ready: this.localReady,
          reclaimed: !!msg.reclaimed
        });
      }
      return;
    }
    if (msg.type === 'host_left') {
      this._emitStatus(`Host left Room ${this.lobbyCode}.`);
      if (this.onHostLeft) this.onHostLeft();
      return;
    }
    if (msg.type === 'tile_delta' && this.role === 'client') {
      if (this.onTileDelta) this.onTileDelta(msg.sc, msg.sr, msg.val);
      return;
    }
    if (msg.type === 'net_event' && msg.evt) {
      if (this.onNetEvent) this.onNetEvent(msg.evt, msg.fromSlot);
      return;
    }
    if (msg.type === 'leave') {
      const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : msg.slot;
      const departedName = this.roster[sl]?.name || `P${sl + 1}`;
      delete this.roster[sl];
      if (this.remoteInputs[sl]) this.remoteInputs[sl] = EMPTY_INPUT();
      if (this.role === 'host') {
        this._broadcastRoster();
        this._registerRoom(false);
      }
      if (this.onPeerDisconnect) this.onPeerDisconnect(sl, departedName);
      this._emitStatus(`${departedName} left Room ${this.lobbyCode} (${this.playerCount}/4).`);
      this._emitPresence();
      return;
    }

    if (this.role === 'host') {
      if (msg.type === 'request_sync') {
        this._ensureHostRoster();
        this._broadcastRoster();
        return;
      }
      const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : (msg.slot || 1);
      // Never allow any remote message to overwrite Host's slot 0!
      if (sl === 0) return;
      if (msg.type === 'join') {
        const existing = this.roster[sl];
        const freeCol = this._pickFreeColor(msg.color);
        this.roster[sl] = {
          slot: sl,
          name: String(msg.name || `P${sl + 1}`).trim().slice(0, 18),
          color: freeCol,
          tank: msg.tank || TANK_STYLES[0].id,
          activity: 'In Lobby',
          ready: msg.reclaimed ? !!(msg.ready ?? existing?.ready) : !!msg.ready
        };
        if (msg.reclaimed && this.onPeerReconnect) this.onPeerReconnect(sl, this.roster[sl].name);
        this._broadcastRoster();
        this._registerRoom(false);
        this._emitStatus(`${this.roster[sl].name} ${msg.reclaimed ? 'reconnected to' : 'joined'} Room ${this.lobbyCode} (${this.playerCount}/4)!`);
        this._emitPresence();
      } else if (msg.type === 'profile' && this.roster[sl]) {
        const taken = this.getTakenColors(sl);
        if (msg.name) this.roster[sl].name = String(msg.name).trim().slice(0, 18);
        if (msg.color && !taken.has(msg.color)) this.roster[sl].color = msg.color;
        if (msg.tank) this.roster[sl].tank = msg.tank;
        this._broadcastRoster();
        this._emitPresence();
      } else if (msg.type === 'ready') {
        if (!this.roster[sl]) {
          this.roster[sl] = {
            slot: sl,
            name: `P${sl + 1}`,
            color: this._pickFreeColor(null),
            tank: TANK_STYLES[0].id,
            activity: 'In Lobby',
            ready: !!msg.ready
          };
        } else {
          this.roster[sl].ready = !!msg.ready;
        }
        this._broadcastRoster();
        this._emitPresence();
      } else if (msg.type === 'activity' && this.roster[sl]) {
        this.roster[sl].activity = msg.text || 'Active';
        this._broadcastRoster();
        this._emitPresence();
      } else if (msg.type === 'input' && msg.input) {
        this.remoteInputs[sl] = msg.input;
        if (sl === 1) this.remoteInput = msg.input;
      }
    } else if (this.role === 'client') {
      if (msg.type === 'roster_sync' && msg.roster) {
        if (this._joinTimeout) { clearTimeout(this._joinTimeout); this._joinTimeout = null; }
        this.roster = msg.roster;
        if (this.roster[this.slotId]) {
          this.localColor = this.roster[this.slotId].color;
          this.localTank = this.roster[this.slotId].tank;
          this.localReady = !!this.roster[this.slotId].ready;
        }
        if (typeof msg.stageIdx === 'number') this.stageIdx = msg.stageIdx;
        if (typeof msg.dmMapIdx === 'number') this.dmMapIdx = msg.dmMapIdx;
        if (msg.mode) this.matchMode = msg.mode;
        if (msg.settings) this.matchSettings = { ...this.matchSettings, ...msg.settings };
        this._emitStatus(`Connected to Room ${this.lobbyCode} (${this.playerCount}/4) — Pick tank, color & press READY!`);
        this._emitPresence();
      } else if (msg.type === 'start') {
        this.localReady = false;
        const rosterList = Array.isArray(msg.roster) ? msg.roster : Object.values(this.roster);
        this.stageIdx = msg.stageIdx || 0;
        this.dmMapIdx = msg.dmMapIdx || 0;
        this.matchMode = msg.mode || 'deathmatch';
        if (msg.settings) this.matchSettings = { ...this.matchSettings, ...msg.settings };
        this._emitPresence();
        if (this.onStartMatch) this.onStartMatch(this.stageIdx, this.matchMode, rosterList, this.dmMapIdx, this.matchSettings);
      } else if (msg.type === 'snapshot' && msg.data) {
        this.lastSnapshot = msg.data;
        if (this.onSnapshot) this.onSnapshot(msg.data);
      }
    }
  }

  _emitStatus(text) {
    if (this.onStatusChange) this.onStatusChange(text, this.role, this.lobbyCode, this.peers);
  }

  _emitPresence() {
    if (this.onPresenceChange) {
      const sortedRoster = Object.values(this.roster).sort((a, b) => a.slot - b.slot);
      const guests = sortedRoster.filter(m => m.slot !== 0);
      this.onPresenceChange({
        inLobby: this.isInLobby(),
        online: this.isOnlineCoop(),
        role: this.role,
        slotId: this.slotId,
        code: this.lobbyCode,
        mode: this.matchMode,
        settings: this.matchSettings,
        stageIdx: this.stageIdx,
        dmMapIdx: this.dmMapIdx,
        roster: sortedRoster,
        localReady: this.localReady,
        allReady: this.allReady(),
        allGuestsReady: this.allGuestsReady(),
        canStart: this.canStartMatch(),
        guestCount: guests.length,
        guestReadyCount: guests.filter(m => !!m.ready).length
      });
    }
  }
}
