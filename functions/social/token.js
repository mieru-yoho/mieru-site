// Refresh-token swap for the posting workflow. The X client secret lives only here.
// Request and response bodies are AES-GCM encrypted with SHA-256(X_TOKEN_KEY), so only
// holders of X_TOKEN_KEY (the GitHub workflow) can use this endpoint or read its answer.
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));

async function key(env) {
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(env.X_TOKEN_KEY).trim()));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function seal(k, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(text)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64(out);
}

export async function onRequestPost({ request, env }) {
  if (!env.X_TOKEN_KEY || !env.X_CLIENT_ID || !env.X_CLIENT_SECRET) return new Response('not configured', { status: 500 });
  const k = await key(env);
  let rt;
  try {
    const raw = unb64(await request.text());
    rt = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, k, raw.slice(12)));
  } catch (e) {
    return new Response('forbidden', { status: 403 });
  }
  const r = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + btoa(env.X_CLIENT_ID + ':' + env.X_CLIENT_SECRET),
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: rt, client_id: env.X_CLIENT_ID }),
  });
  return new Response(await seal(k, await r.text()), { status: r.status, headers: { 'Content-Type': 'text/plain' } });
}
