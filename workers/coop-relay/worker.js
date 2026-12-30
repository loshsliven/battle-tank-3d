// Cloudflare Worker + Durable Object WebSocket Relay for Defense Budget Online Co-op
// Routes /room/<CODE> to a per-lobby Durable Object that relays inputs, snapshots,
// Hangar live status, and Ready checks between Host (P1) and Guest (P2).

export class LobbyRoom {
  constructor(state) {
    this.state = state;
    this.peers = new Set();
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ ok: true, peers: this.peers.size }), {
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }
      });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    if (this.peers.size >= 2) {
      server.send(JSON.stringify({ type: 'full' }));
      server.close(1008, 'Room full');
      return new Response(null, { status: 101, webSocket: client });
    }

    this.peers.add(server);

    server.addEventListener('message', (ev) => {
      for (const peer of this.peers) {
        if (peer !== server) {
          try { peer.send(ev.data); } catch {}
        }
      }
    });

    const cleanup = () => {
      this.peers.delete(server);
      for (const peer of this.peers) {
        try { peer.send(JSON.stringify({ type: 'leave' })); } catch {}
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
      return new Response(JSON.stringify({ ok: true, service: 'battle-tank-coop-relay' }), {
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }
      });
    }
    const m = /^\/room\/([A-Za-z0-9_-]{2,12})/.exec(url.pathname);
    if (m) {
      const code = m[1].toUpperCase();
      const id = env.LOBBY_ROOM.idFromName(code);
      const stub = env.LOBBY_ROOM.get(id);
      return stub.fetch(request);
    }
    return new Response('Defense Budget Co-op Relay — connect via /room/<CODE>', {
      status: 200,
      headers: { 'access-control-allow-origin': '*' }
    });
  }
};
