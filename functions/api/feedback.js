// Cloudflare Pages Function: /api/feedback
// Stores and lists structured beta tester reviews (full UTF-8 English & Bulgarian Cyrillic) in Cloudflare KV.

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store'
};

export async function onRequestGet({ env }) {
  try {
    if (!env.FEEDBACK_KV) {
      return new Response(JSON.stringify({ ok: false, error: 'FEEDBACK_KV binding not configured', items: [] }), {
        status: 503,
        headers: JSON_HEADERS
      });
    }
    const list = await env.FEEDBACK_KV.list({ prefix: 'fb:', limit: 500 });
    const items = [];
    for (const k of list.keys) {
      const raw = await env.FEEDBACK_KV.get(k.name);
      if (raw) {
        try {
          items.push({ key: k.name, ...JSON.parse(raw) });
        } catch {}
      }
    }
    items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return new Response(JSON.stringify({ ok: true, count: items.length, items }), {
      status: 200,
      headers: JSON_HEADERS
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: JSON_HEADERS
    });
  }
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.FEEDBACK_KV) {
      return new Response(JSON.stringify({ ok: false, error: 'FEEDBACK_KV binding not configured' }), {
        status: 503,
        headers: JSON_HEADERS
      });
    }
    const body = await request.json();
    const message = String(body.message || '').trim().slice(0, 3000);
    const liked = String(body.liked || '').trim().slice(0, 800);
    if (!message && !liked) {
      return new Response(JSON.stringify({ ok: false, error: 'Please write a short review' }), {
        status: 400,
        headers: JSON_HEADERS
      });
    }
    const name = String(body.name || '').trim().slice(0, 60) || 'Anonymous';
    const category = String(body.category || 'general').trim().slice(0, 32);
    const tags = Array.isArray(body.tags) ? body.tags.map(t => String(t).slice(0, 32)).slice(0, 12) : [];
    const pacing = String(body.pacing || '').trim().slice(0, 24);
    const difficulty = String(body.difficulty || '').trim().slice(0, 24);
    const lang = body.lang === 'bg' ? 'bg' : 'en';
    const rating = Math.max(1, Math.min(5, Number(body.rating) || 5));
    const stage = String(body.stage || '').trim().slice(0, 40);
    const viewport = String(body.viewport || '').trim().slice(0, 32);
    const build = String(body.build || 'v52').trim().slice(0, 16);

    const now = new Date();
    const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
    const key = `fb:${id}`;
    const entry = {
      id,
      name,
      rating,
      category,
      tags,
      pacing,
      difficulty,
      liked,
      message,
      lang,
      stage,
      viewport,
      build,
      createdAt: now.toISOString()
    };

    await env.FEEDBACK_KV.put(key, JSON.stringify(entry));
    return new Response(JSON.stringify({ ok: true, id, entry }), {
      status: 201,
      headers: JSON_HEADERS
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: JSON_HEADERS
    });
  }
}
