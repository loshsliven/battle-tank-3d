// Host-Authoritative Online Co-op Network Adapter (Steam P2P + Datagram Relay Architecture)
// Uses BroadcastChannel in the browser so you can test real Host/Client lobbies across 2 tabs!
// For Steam PC launch (Electron/Tauri + steamworks.js), replace _send() with ISteamNetworkingSockets.

export class NetworkAdapter {
  constructor() {
    this.role = 'offline'; // 'offline' | 'host' | 'client'
    this.lobbyCode = '';
    this.channel = null;
    this.peers = [];
    this.remoteInput = { x: 0, z: 0, fire: false, alt: false, dash: false, emp: false, cycle: false };
    this.lastSnapshot = null;
    this.onStatusChange = null;
    this.onStartMatch = null;
    this.onSnapshot = null;
    this._snapshotTimer = 0;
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
    this.peers = ['YOU (HOST)'];
    this._openChannel(this.lobbyCode);
    this._emitStatus(`Lobby ${this.lobbyCode} open — waiting for Player 2`);
    this.stageIdx = stageIdx;
    return this.lobbyCode;
  }

  joinLobby(code) {
    const clean = String(code || '').trim().toUpperCase().slice(0, 6);
    if (!clean) return false;
    this.leave();
    this.role = 'client';
    this.lobbyCode = clean;
    this.peers = ['HOST', 'YOU (P2)'];
    this._openChannel(clean);
    this._send({ type: 'join', name: 'PLAYER 2' });
    this._emitStatus(`Joining lobby ${clean}...`);
    return true;
  }

  startMatch(stageIdx = 0, mode = 'campaign') {
    if (this.role !== 'host') return;
    this.stageIdx = stageIdx;
    this._send({ type: 'start', stageIdx, mode });
    if (this.onStartMatch) this.onStartMatch(stageIdx, mode);
  }

  leave() {
    if (this.channel) {
      this._send({ type: 'leave' });
      this.channel.close();
      this.channel = null;
    }
    this.role = 'offline';
    this.lobbyCode = '';
    this.peers = [];
    this.lastSnapshot = null;
    this._emitStatus('Offline');
  }

  sendClientInput(inputObj) {
    if (this.role !== 'client' || !this.channel) return;
    this._send({ type: 'input', input: inputObj });
  }

  sendHostSnapshot(snapshot) {
    if (this.role !== 'host' || !this.channel) return;
    this._send({ type: 'snapshot', data: snapshot });
  }

  _openChannel(code) {
    if (typeof BroadcastChannel === 'undefined') {
      this._emitStatus('BroadcastChannel unavailable in this browser.');
      return;
    }
    this.channel = new BroadcastChannel(`defense_budget_lobby_${code}`);
    this.channel.onmessage = (ev) => this._handleMessage(ev.data);
  }

  _send(msg) {
    if (this.channel) {
      try {
        this.channel.postMessage(msg);
      } catch {
        // ignore closed channel
      }
    }
  }

  _handleMessage(msg) {
    if (!msg || !msg.type) return;
    if (this.role === 'host') {
      if (msg.type === 'join') {
        if (!this.peers.includes('PLAYER 2')) this.peers.push('PLAYER 2');
        this._send({ type: 'ack', stageIdx: this.stageIdx });
        this._emitStatus(`Player 2 joined lobby ${this.lobbyCode}! Ready to deploy.`);
      } else if (msg.type === 'input' && msg.input) {
        this.remoteInput = msg.input;
      } else if (msg.type === 'leave') {
        this.peers = ['YOU (HOST)'];
        this._emitStatus(`Player 2 left lobby ${this.lobbyCode}.`);
      }
    } else if (this.role === 'client') {
      if (msg.type === 'ack') {
        this._emitStatus(`Connected to Host (Lobby ${this.lobbyCode}) — waiting for launch`);
      } else if (msg.type === 'start') {
        if (this.onStartMatch) this.onStartMatch(msg.stageIdx || 0, msg.mode || 'campaign');
      } else if (msg.type === 'snapshot' && msg.data) {
        this.lastSnapshot = msg.data;
        if (this.onSnapshot) this.onSnapshot(msg.data);
      } else if (msg.type === 'leave') {
        this._emitStatus('Host closed the lobby.');
      }
    }
  }

  _emitStatus(text) {
    if (this.onStatusChange) this.onStatusChange(text, this.role, this.lobbyCode, this.peers);
  }
}
