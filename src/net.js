// Host-Authoritative 1–4 Player Online Network Adapter (Cloudflare Durable Object WebSocket Relay!)
// Supports: 1–4P Co-op Campaign & 1–4P Chaos Deathmatch, Live Shared Hangar Status, and All-Ready Check!

const RELAY_WS_BASE = 'wss://battle-tank-coop.loshkotel.workers.dev/room/';

const EMPTY_INPUT = () => ({ x: 0, z: 0, fire: false, alt: false, dash: false, emp: false, parry: false, blink: false, power: false, cycle: false });

export class NetworkAdapter {
  constructor() {
    this.role = 'offline'; // 'offline' | 'host' | 'client'
    this.slotId = 0; // 0 = HOST, 1..3 = GUESTS
    this.lobbyCode = '';
    this.ws = null;
    this.channel = null;
    this.stageIdx = 0;
    this.matchMode = 'campaign'; // 'campaign' | 'deathmatch'
    this.roster = {}; // slotId -> { slot, label, activity, ready }
    this.remoteInputs = { 1: EMPTY_INPUT(), 2: EMPTY_INPUT(), 3: EMPTY_INPUT() };
    this.remoteInput = this.remoteInputs[1]; // legacy alias for P2
    this.localActivity = 'In Lobby';
    this.localReady = false;
    this.lastSnapshot = null;
    this.onStatusChange = null;
    this.onStartMatch = null;
    this.onSnapshot = null;
    this.onPresenceChange = null;
    this.onBothReady = null;
  }

  get peers() {
    return Object.values(this.roster)
      .sort((a, b) => a.slot - b.slot)
      .map(p => p.label);
  }

  get playerCount() {
    return Math.max(1, Object.keys(this.roster).length);
  }

  isOnlineCoop() {
    return (this.role === 'host' || this.role === 'client') && this.playerCount >= 2;
  }

  _genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  setMatchMode(mode) {
    this.matchMode = mode === 'deathmatch' ? 'deathmatch' : 'campaign';
    if (this.role === 'host') {
      this._send({ type: 'mode', mode: this.matchMode });
      this._emitPresence();
    }
  }

  createLobby(stageIdx = 0, mode = 'campaign') {
    this.leave();
    this.role = 'host';
    this.slotId = 0;
    this.lobbyCode = this._genCode();
    this.stageIdx = stageIdx;
    this.matchMode = mode === 'deathmatch' ? 'deathmatch' : 'campaign';
    this.localActivity = 'In Lobby';
    this.localReady = false;
    this.roster = {
      0: { slot: 0, label: 'P1 (HOST)', activity: 'In Lobby', ready: false }
    };
    this._openSocket(this.lobbyCode);
    this._emitStatus(`Lobby ${this.lobbyCode} open (1/4) — share code with up to 3 friends!`);
    this._emitPresence();
    return this.lobbyCode;
  }

  joinLobby(code) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean) return false;
    this.leave();
    this.role = 'client';
    this.slotId = 1;
    this.lobbyCode = clean;
    this.localActivity = 'In Lobby';
    this.localReady = false;
    this.roster = {
      0: { slot: 0, label: 'P1 (HOST)', activity: 'Connecting...', ready: false }
    };
    this._openSocket(clean, () => {
      this._send({ type: 'join' });
    });
    this._emitStatus(`Connecting to Lobby ${clean}...`);
    this._emitPresence();
    return true;
  }

  startMatch(stageIdx = 0, mode = null) {
    if (this.role !== 'host') return;
    this.stageIdx = stageIdx;
    const finalMode = mode || this.matchMode || 'campaign';
    this.matchMode = finalMode;
    this.localReady = false;
    for (const p of Object.values(this.roster)) p.ready = false;
    this.localActivity = finalMode === 'deathmatch' ? 'In Chaos Deathmatch' : `In OP-${String(stageIdx + 1).padStart(2, '0')}`;
    if (this.roster[0]) this.roster[0].activity = this.localActivity;
    const count = this.playerCount;
    this._send({ type: 'start', stageIdx, mode: finalMode, numPlayers: count, roster: this.roster });
    this._emitPresence();
    if (this.onStartMatch) this.onStartMatch(stageIdx, finalMode, count);
  }

  sendActivity(text) {
    this.localActivity = text;
    if (this.roster[this.slotId]) this.roster[this.slotId].activity = text;
    if (this.role !== 'offline') {
      this._send({ type: 'activity', slot: this.slotId, text });
      this._emitPresence();
    }
  }

  setReady(ready, nextStageIdx = null) {
    if (this.role === 'offline') return;
    this.localReady = !!ready;
    if (typeof nextStageIdx === 'number') this.stageIdx = nextStageIdx;
    if (this.roster[this.slotId]) this.roster[this.slotId].ready = this.localReady;
    this._send({ type: 'ready', slot: this.slotId, ready: this.localReady, stageIdx: this.stageIdx });
    this._emitPresence();
    this._checkAllReady();
  }

  leave() {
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

  _openSocket(code, onOpenCb = null) {
    try {
      const ws = new WebSocket(`${RELAY_WS_BASE}${encodeURIComponent(code)}`);
      this.ws = ws;
      ws.onopen = () => {
        if (this.role === 'host') {
          this._emitStatus(`4P Relay Online · Lobby ${code} open (1/4) — waiting for squad`);
        } else {
          this._emitStatus(`Connected to 4P Relay · Joining Lobby ${code}...`);
        }
        if (onOpenCb) onOpenCb();
      };
      ws.onmessage = (ev) => {
        try { this._handleMessage(JSON.parse(ev.data)); } catch {}
      };
      ws.onerror = () => {
        this._emitStatus('Relay connection error — check internet or try again.');
      };
      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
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

  _checkAllReady() {
    const members = Object.values(this.roster);
    if (members.length >= 2 && members.every(m => m.ready)) {
      if (this.onBothReady) this.onBothReady(this.stageIdx, this.matchMode);
    }
  }

  _handleMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'full') {
      this._emitStatus(`Lobby ${this.lobbyCode} is full (4/4 players).`);
      return;
    }
    if (msg.type === 'slot') {
      this.slotId = msg.slot || 0;
      const lbl = this.slotId === 0 ? 'P1 (HOST)' : `P${this.slotId + 1}`;
      this.roster[this.slotId] = { slot: this.slotId, label: lbl, activity: this.localActivity, ready: this.localReady };
      if (this.role === 'client') {
        this._send({ type: 'join', slot: this.slotId, label: lbl });
      }
      this._emitPresence();
      return;
    }
    if (msg.type === 'mode' && msg.mode) {
      this.matchMode = msg.mode;
      this._emitPresence();
      return;
    }
    if (msg.type === 'activity') {
      const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : msg.slot;
      if (this.roster[sl]) {
        this.roster[sl].activity = msg.text || 'Active';
        this._emitPresence();
      }
      return;
    }
    if (msg.type === 'ready') {
      const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : msg.slot;
      if (this.roster[sl]) {
        this.roster[sl].ready = !!msg.ready;
        this._emitPresence();
        this._checkAllReady();
      }
      return;
    }
    if (msg.type === 'leave') {
      const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : msg.slot;
      delete this.roster[sl];
      if (this.remoteInputs[sl]) this.remoteInputs[sl] = EMPTY_INPUT();
      this._emitStatus(`Player ${sl + 1} left Lobby ${this.lobbyCode} (${this.playerCount}/4).`);
      this._emitPresence();
      return;
    }

    if (this.role === 'host') {
      if (msg.type === 'join') {
        const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : (msg.slot || 1);
        this.roster[sl] = { slot: sl, label: `P${sl + 1}`, activity: 'In Lobby', ready: false };
        this._send({ type: 'roster_sync', roster: this.roster, stageIdx: this.stageIdx, mode: this.matchMode });
        this._emitStatus(`P${sl + 1} joined Lobby ${this.lobbyCode} (${this.playerCount}/4)! Customize in Hangar or press READY.`);
        this._emitPresence();
      } else if (msg.type === 'input' && msg.input) {
        const sl = typeof msg.fromSlot === 'number' ? msg.fromSlot : (msg.slot || 1);
        this.remoteInputs[sl] = msg.input;
        if (sl === 1) this.remoteInput = msg.input;
      }
    } else if (this.role === 'client') {
      if (msg.type === 'roster_sync' && msg.roster) {
        this.roster = msg.roster;
        if (typeof msg.stageIdx === 'number') this.stageIdx = msg.stageIdx;
        if (msg.mode) this.matchMode = msg.mode;
        this._emitStatus(`Connected to Lobby ${this.lobbyCode} (${this.playerCount}/4) — Hangar or press READY!`);
        this._emitPresence();
      } else if (msg.type === 'start') {
        this.localReady = false;
        if (msg.roster) this.roster = msg.roster;
        for (const p of Object.values(this.roster)) p.ready = false;
        this.stageIdx = msg.stageIdx || 0;
        this.matchMode = msg.mode || 'campaign';
        this._emitPresence();
        if (this.onStartMatch) this.onStartMatch(this.stageIdx, this.matchMode, msg.numPlayers || this.playerCount);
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
      this.onPresenceChange({
        online: this.isOnlineCoop(),
        role: this.role,
        slotId: this.slotId,
        code: this.lobbyCode,
        mode: this.matchMode,
        roster: Object.values(this.roster).sort((a, b) => a.slot - b.slot),
        localReady: this.localReady
      });
    }
  }
}
