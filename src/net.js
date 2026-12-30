// Host-Authoritative Online Co-op Network Adapter (Cloudflare Durable Object WebSocket Relay!)
// Connects two real players anywhere on the internet via wss://battle-tank-coop.loshkotel.workers.dev/room/<CODE>
// Supports: 4-letter Lobby Codes, Live Shared Hangar Status ("Upgrading Armor", etc.), Ready Check, and 20Hz Sync!

const RELAY_WS_BASE = 'wss://battle-tank-coop.loshkotel.workers.dev/room/';

export class NetworkAdapter {
  constructor() {
    this.role = 'offline'; // 'offline' | 'host' | 'client'
    this.lobbyCode = '';
    this.ws = null;
    this.channel = null; // fallback for local offline same-browser test
    this.peers = [];
    this.stageIdx = 0;
    this.localActivity = 'In Lobby';
    this.remoteActivity = 'Waiting...';
    this.localReady = false;
    this.remoteReady = false;
    this.remoteInput = { x: 0, z: 0, fire: false, alt: false, dash: false, emp: false, parry: false, blink: false, power: false, cycle: false };
    this.lastSnapshot = null;
    this.onStatusChange = null;
    this.onStartMatch = null;
    this.onSnapshot = null;
    this.onPresenceChange = null;
    this.onBothReady = null;
  }

  isOnlineCoop() {
    return (this.role === 'host' || this.role === 'client') && this.peers.length >= 2;
  }

  _genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  createLobby(stageIdx = 0) {
    this.leave();
    this.role = 'host';
    this.lobbyCode = this._genCode();
    this.stageIdx = stageIdx;
    this.peers = ['YOU (HOST)'];
    this.localActivity = 'In Lobby';
    this.remoteActivity = 'Waiting for Player 2...';
    this.localReady = false;
    this.remoteReady = false;
    this._openSocket(this.lobbyCode);
    this._emitStatus(`Lobby ${this.lobbyCode} open — share this code with Player 2!`);
    this._emitPresence();
    return this.lobbyCode;
  }

  joinLobby(code) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean) return false;
    this.leave();
    this.role = 'client';
    this.lobbyCode = clean;
    this.peers = ['HOST', 'YOU (P2)'];
    this.localActivity = 'In Lobby';
    this.remoteActivity = 'Connecting to Host...';
    this.localReady = false;
    this.remoteReady = false;
    this._openSocket(clean, () => {
      this._send({ type: 'join', name: 'PLAYER 2' });
    });
    this._emitStatus(`Connecting to Lobby ${clean}...`);
    this._emitPresence();
    return true;
  }

  startMatch(stageIdx = 0, mode = 'campaign') {
    if (this.role !== 'host') return;
    this.stageIdx = stageIdx;
    this.localReady = false;
    this.remoteReady = false;
    this.localActivity = `In Mission OP-${String(stageIdx + 1).padStart(2, '0')}`;
    this._send({ type: 'start', stageIdx, mode });
    this._emitPresence();
    if (this.onStartMatch) this.onStartMatch(stageIdx, mode);
  }

  sendActivity(text) {
    this.localActivity = text;
    if (this.role !== 'offline') {
      this._send({ type: 'activity', text });
      this._emitPresence();
    }
  }

  setReady(ready, nextStageIdx = null) {
    if (this.role === 'offline') return;
    this.localReady = !!ready;
    if (typeof nextStageIdx === 'number') this.stageIdx = nextStageIdx;
    this._send({ type: 'ready', ready: this.localReady, stageIdx: this.stageIdx });
    this._emitPresence();
    this._checkBothReady();
  }

  resetReady() {
    this.localReady = false;
    this.remoteReady = false;
    this._emitPresence();
  }

  leave() {
    if (this.ws) {
      try {
        this._send({ type: 'leave' });
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    if (this.channel) {
      try {
        this._send({ type: 'leave' });
        this.channel.close();
      } catch {}
      this.channel = null;
    }
    this.role = 'offline';
    this.lobbyCode = '';
    this.peers = [];
    this.localReady = false;
    this.remoteReady = false;
    this.localActivity = 'Offline';
    this.remoteActivity = 'Offline';
    this.lastSnapshot = null;
    this._emitStatus('Offline');
    this._emitPresence();
  }

  sendClientInput(inputObj) {
    if (this.role !== 'client') return;
    this._send({ type: 'input', input: inputObj });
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
          this._emitStatus(`Online Relay connected · Lobby ${code} open — waiting for Player 2`);
        } else {
          this._emitStatus(`Connected to relay · Joining Lobby ${code}...`);
        }
        if (onOpenCb) onOpenCb();
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this._handleMessage(msg);
        } catch {}
      };
      ws.onerror = () => {
        this._emitStatus('Relay connection error — check internet or try again.');
      };
      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
      };
    } catch {
      // Fallback to BroadcastChannel if WebSocket unavailable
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

  _checkBothReady() {
    if (this.isOnlineCoop() && this.localReady && this.remoteReady) {
      if (this.onBothReady) this.onBothReady(this.stageIdx);
    }
  }

  _handleMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'full') {
      this._emitStatus(`Lobby ${this.lobbyCode} is already full (2/2 players).`);
      return;
    }
    if (msg.type === 'activity') {
      this.remoteActivity = msg.text || 'Active';
      this._emitPresence();
      return;
    }
    if (msg.type === 'ready') {
      this.remoteReady = !!msg.ready;
      if (typeof msg.stageIdx === 'number' && this.role === 'client') {
        this.stageIdx = msg.stageIdx;
      }
      this._emitPresence();
      this._checkBothReady();
      return;
    }

    if (this.role === 'host') {
      if (msg.type === 'join') {
        if (!this.peers.includes('PLAYER 2')) this.peers.push('PLAYER 2');
        this.remoteActivity = 'In Lobby';
        this.remoteReady = false;
        this._send({ type: 'ack', stageIdx: this.stageIdx, activity: this.localActivity, ready: this.localReady });
        this._emitStatus(`Player 2 joined Lobby ${this.lobbyCode}! Both players can shop in Hangar or press READY.`);
        this._emitPresence();
      } else if (msg.type === 'input' && msg.input) {
        this.remoteInput = msg.input;
      } else if (msg.type === 'leave') {
        this.peers = ['YOU (HOST)'];
        this.remoteReady = false;
        this.remoteActivity = 'Disconnected';
        this._emitStatus(`Player 2 left Lobby ${this.lobbyCode}.`);
        this._emitPresence();
      }
    } else if (this.role === 'client') {
      if (msg.type === 'ack') {
        this.stageIdx = msg.stageIdx || 0;
        this.remoteActivity = msg.activity || 'In Lobby';
        this.remoteReady = !!msg.ready;
        this._emitStatus(`Connected to Host (Lobby ${this.lobbyCode}) — customize in Hangar or press READY!`);
        this._emitPresence();
      } else if (msg.type === 'start') {
        this.localReady = false;
        this.remoteReady = false;
        this.stageIdx = msg.stageIdx || 0;
        this._emitPresence();
        if (this.onStartMatch) this.onStartMatch(msg.stageIdx || 0, msg.mode || 'campaign');
      } else if (msg.type === 'snapshot' && msg.data) {
        this.lastSnapshot = msg.data;
        if (this.onSnapshot) this.onSnapshot(msg.data);
      } else if (msg.type === 'leave') {
        this.remoteReady = false;
        this.remoteActivity = 'Host left';
        this._emitStatus('Host closed the lobby.');
        this._emitPresence();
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
        code: this.lobbyCode,
        localActivity: this.localActivity,
        remoteActivity: this.remoteActivity,
        localReady: this.localReady,
        remoteReady: this.remoteReady
      });
    }
  }
}
