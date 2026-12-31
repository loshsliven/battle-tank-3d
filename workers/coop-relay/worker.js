// Cloudflare Worker + Durable Objects for Defense Budget (1–4P Co-op & Chaos Deathmatch!)
// 1. LobbyRoom DO (/room/<CODE>): 4-player WebSocket relay with ping/pong RTT & disconnect notifications
// 2. LobbyDirectory DO (/presence & /directory): tracks live online player count & open public rooms!

const CORS = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8' };

export class LobbyDirectory {
  constructor(state) {
    this.state = state;
    this.visitors = new Set(); // active presence sockets
    this.rooms = new Map();    // code -> { code, hostName, mode, mapName, count, max, updatedAt }
  }

  _pruneRooms() {
    const now = Date.now();
    for (const [k, r] of this.rooms) {
      if (now - r.updatedAt > 25000 || r.count <= 0) this.rooms.delete(k);
    }
  }

  _snapshot() {
    this._pruneRooms();
    return {
      online: this.visitors.size,
      rooms: Array.from(this.rooms.values()).sort((a, b) => b.updatedAt - a.updatedAt)
    };
  }

  _broadcast() {
    const payload = JSON.stringify({ type: 'directory', ...this._snapshot() });
    for (const ws of this.visitors) {
      try { ws.send(payload); } catch {}
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();
      this.visitors.add(server);
      this._broadcast();
      server.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'ping') server.send(JSON.stringify({ type: 'pong', t: msg.t }));
        } catch {}
      });
      const bye = () => {
        this.visitors.delete(server);
        this._broadcast();
      };
      server.addEventListener('close', bye);
      server.addEventListener('error', bye);
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === 'POST' && url.pathname === '/register') {
      try {
        const body = await request.json();
        const code = String(body.code || '').toUpperCase().slice(0, 8);
        if (code) {
          if (body.remove || (body.count !== undefined && body.count <= 0)) {
            this.rooms.delete(code);
          } else {
            const validModes = ['deathmatch', 'tdm', 'koth', 'campaign'];
            this.rooms.set(code, {
              code,
              hostName: String(body.hostName || 'HOST').slice(0, 18),
              mode: validModes.includes(body.mode) ? body.mode : 'deathmatch',
              mapName: String(body.mapName || 'ARENA').slice(0, 32),
              count: Math.max(1, Math.min(4, Number(body.count) || 1)),
              max: 4,
              updatedAt: Date.now()
            });
          }
          this._broadcast();
        }
      } catch {}
      return new Response(JSON.stringify({ ok: true }), { headers: CORS });
    }

    return new Response(JSON.stringify({ ok: true, ...this._snapshot() }), { headers: CORS });
  }
}

export class LobbyRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.slots = new Map();
    this.hostToken = null;
    this.roomCode = '';
  }

  _nextFreeSlot(startSlot = 0) {
    for (let i = startSlot; i < 4; i++) {
      if (!this.slots.has(i)) return i;
    }
    return -1;
  }

  _broadcast(data, exceptWs = null) {
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    for (const [, ws] of this.slots) {
      if (ws !== exceptWs) {
        try { ws.send(payload); } catch {}
      }
    }
  }

  _unregisterRoomFromDirectory() {
    if (!this.env || !this.env.LOBBY_DIRECTORY || !this.roomCode) return;
    try {
      const id = this.env.LOBBY_DIRECTORY.idFromName('global');
      const stub = this.env.LOBBY_DIRECTORY.get(id);
      stub.fetch('https://internal/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: this.roomCode, remove: true, count: 0 })
      }).catch(() => {});
    } catch {}
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ ok: true, players: this.slots.size, max: 4, hasHost: this.slots.has(0) }), { headers: CORS });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const reqUrl = new URL(request.url);
    const codeMatch = /^\/room\/([A-Za-z0-9_-]{2,12})/.exec(reqUrl.pathname);
    if (codeMatch) this.roomCode = codeMatch[1].toUpperCase();

    const role = reqUrl.searchParams.get('role'); // 'host' | 'client' | null (legacy)
    const token = reqUrl.searchParams.get('token') || '';
    const reqReclaim = reqUrl.searchParams.get('reclaim');
    let slot = -1;
    let reclaimed = false;

    if (role === 'host') {
      if (this.slots.has(0)) {
        if (token && this.hostToken && token === this.hostToken) {
          // Same host reconnecting — evict stale socket cleanly without firing host_left
          const oldWs = this.slots.get(0);
          slot = 0;
          reclaimed = true;
          this.slots.set(0, server);
          try { oldWs.close(1000, 'Host reconnected'); } catch {}
        } else {
          server.send(JSON.stringify({ type: 'room_exists' }));
          server.close(1008, 'Room code already active');
          return new Response(null, { status: 101, webSocket: client });
        }
      } else {
        slot = 0;
        this.hostToken = token || null;
        this.slots.set(0, server);
      }
    } else if (role === 'client') {
      if (!this.slots.has(0)) {
        server.send(JSON.stringify({ type: 'no_host' }));
        server.close(4004, 'Room not found or host offline');
        return new Response(null, { status: 101, webSocket: client });
      }
      if (reqReclaim !== null && /^\d+$/.test(reqReclaim)) {
        const want = Number(reqReclaim);
        if (want >= 1 && want < 4 && !this.slots.has(want)) {
          slot = want;
          reclaimed = true;
        }
      }
      if (slot < 0) slot = this._nextFreeSlot(1);
      if (slot < 0) {
        server.send(JSON.stringify({ type: 'full', max: 4 }));
        server.close(1008, 'Room full (4/4)');
        return new Response(null, { status: 101, webSocket: client });
      }
      this.slots.set(slot, server);
    } else {
      // Legacy fallback for older clients without ?role=
      if (reqReclaim !== null && /^\d+$/.test(reqReclaim)) {
        const want = Number(reqReclaim);
        if (want >= 0 && want < 4 && !this.slots.has(want)) {
          slot = want;
          reclaimed = true;
        }
      }
      if (slot < 0) slot = this._nextFreeSlot(0);
      if (slot < 0) {
        server.send(JSON.stringify({ type: 'full', max: 4 }));
        server.close(1008, 'Room full (4/4)');
        return new Response(null, { status: 101, webSocket: client });
      }
      this.slots.set(slot, server);
    }

    server.send(JSON.stringify({ type: 'slot', slot, count: this.slots.size, reclaimed }));

    server.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'ping') {
          server.send(JSON.stringify({ type: 'pong', t: msg.t }));
          return;
        }
        msg.fromSlot = slot;
        if (msg.type === 'input') {
          const hostWs = this.slots.get(0);
          if (hostWs && hostWs !== server) {
            try { hostWs.send(JSON.stringify(msg)); } catch {}
          }
        } else {
          this._broadcast(msg, server);
        }
      } catch {
        this._broadcast(ev.data, server);
      }
    });

    const cleanup = () => {
      if (this.slots.get(slot) === server) {
        this.slots.delete(slot);
        if (slot === 0) {
          this.hostToken = null;
          this._unregisterRoomFromDirectory();
          this._broadcast({ type: 'host_left', fromSlot: 0, count: this.slots.size });
        } else {
          this._broadcast({ type: 'leave', fromSlot: slot, count: this.slots.size });
        }
      }
    };

    server.addEventListener('close', cleanup);
    server.addEventListener('error', cleanup);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type'
        }
      });
    }
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'battle-tank-coop-relay', maxPlayers: 4, presence: true, reclaim: true, roleIsolation: true }), { headers: CORS });
    }
    if (url.pathname === '/presence' || url.pathname === '/directory' || url.pathname === '/register') {
      const id = env.LOBBY_DIRECTORY.idFromName('global');
      return env.LOBBY_DIRECTORY.get(id).fetch(request);
    }
    const m = /^\/room\/([A-Za-z0-9_-]{2,12})/.exec(url.pathname);
    if (m) {
      const code = m[1].toUpperCase();
      const id = env.LOBBY_ROOM.idFromName(code);
      return env.LOBBY_ROOM.get(id).fetch(request);
    }
    return new Response('Defense Budget 4P Relay + Presence', { status: 200, headers: { 'access-control-allow-origin': '*' } });
  }
};
