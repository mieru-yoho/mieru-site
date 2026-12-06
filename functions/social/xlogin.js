// GET /social/xlogin : start the one-time X (Twitter) OAuth 2.0 connection.
// Needs Pages env vars: X_CLIENT_ID
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function onRequestGet({ request, env }) {
  if (!env.X_CLIENT_ID) return new Response('X_CLIENT_ID is not set in Cloudflare Pages settings.', { status: 500 });
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const redirect = new URL('/social/callback', request.url).toString();
  const u = new URL('https://x.com/i/oauth2/authorize');
  u.search = new URLSearchParams({
    response_type: 'code', client_id: env.X_CLIENT_ID, redirect_uri: redirect,
    scope: 'tweet.read tweet.write users.read media.write offline.access', state,
    code_challenge: challenge, code_challenge_method: 'S256',
  }).toString();
  const cookie = `xo=${state}.${verifier}; Path=/social; Max-Age=600; HttpOnly; Secure; SameSite=Lax`;
  return new Response(null, { status: 302, headers: { Location: u.toString(), 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } });
}
