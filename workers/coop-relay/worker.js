// Cloudflare Worker + Durable Object WebSocket Relay for Defense Budget (1–4P Co-op & Chaos Deathmatch!)
// Routes /room/<CODE> to a per-lobby Durable Object supporting up to 4 players (slotId 0=HOST, 1..3=GUESTS).

export class LobbyRoom {
  constructor(state) {
    this.state = state;
    this.slots = new Map(); // slotId (0..3) -> WebSocket
  }

  _nextFreeSlot() {
    for (let i = 0; i < 4; i++) {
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

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ ok: true, players: this.slots.size, max: 4 }), {
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }
      });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const slot = this._nextFreeSlot();
    if (slot < 0) {
      server.send(JSON.stringify({ type: 'full', max: 4 }));
      server.close(1008, 'Room full (4/4)');
      return new Response(null, { status: 101, webSocket: client });
    }

    this.slots.set(slot, server);
    // Tell this peer its assigned slot (0 = Host, 1..3 = Guest)
    server.send(JSON.stringify({ type: 'slot', slot, count: this.slots.size }));

    server.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        msg.fromSlot = slot;
        // Inputs go straight to Host (slot 0) for efficiency; everything else broadcasts to all peers!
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
        this._broadcast({ type: 'leave', fromSlot: slot, count: this.slots.size });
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
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'battle-tank-coop-relay', maxPlayers: 4 }), {
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }
      });
    }
    const m = /^\/room\/([A-Za-z0-9_-]{2,12})/.exec(url.pathname);
    if (m) {
      const code = m[1].toUpperCase();
      const id = env.LOBBY_ROOM.idFromName(code);
      return env.LOBBY_ROOM.get(id).fetch(request);
    }
    return new Response('Defense Budget 4P Relay — connect via /room/<CODE>', {
      status: 200,
      headers: { 'access-control-allow-origin': '*' }
    });
  }
};
