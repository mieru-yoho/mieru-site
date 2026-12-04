// GET /social/callback : X sends the user back here. The code is exchanged at once
// (it expires in 30 s), and the refresh token is shown only in encrypted form.
// Needs Pages env vars: X_CLIENT_ID, X_CLIENT_SECRET, X_TOKEN_KEY
const page = (title, body) => new Response(`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 16px;color:#16202f}textarea{width:100%;height:140px;font:13px monospace}button{font:inherit;min-height:44px;padding:0 18px;border-radius:999px;border:0;background:#16202f;color:#fff;cursor:pointer}</style></head><body>${body}</body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': 'xo=; Path=/social; Max-Age=0; HttpOnly; Secure; SameSite=Lax' } });

async function encrypt(text, pass) {
  const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass)), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  const all = new Uint8Array(iv.length + ct.length); all.set(iv); all.set(ct, iv.length);
  return btoa(String.fromCharCode(...all));
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code'), state = url.searchParams.get('state');
  const ck = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)xo=([^.;]+)\.([^;]+)/);
  if (url.searchParams.get('error')) return page('中止', '<h1>連携が中止されました</h1><p>もう一度 /social/xlogin からやり直してください。</p>');
  if (!code || !ck || ck[1] !== state) return page('エラー', '<h1>確認に失敗しました</h1><p>時間が経ちすぎたか、別のブラウザで開いた可能性があります。/social/xlogin からやり直してください。</p>');
  if (!env.X_CLIENT_ID || !env.X_CLIENT_SECRET || !env.X_TOKEN_KEY) return page('設定不足', '<h1>Cloudflareの環境変数が足りません</h1><p>X_CLIENT_ID、X_CLIENT_SECRET、X_TOKEN_KEY を設定してください。</p>');
  const res = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + btoa(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`) },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: new URL('/social/callback', request.url).toString(), code_verifier: ck[2], client_id: env.X_CLIENT_ID }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.refresh_token) return page('エラー', `<h1>トークンを取得できませんでした</h1><p>X の応答: ${res.status} ${String(j.error || j.title || '').replace(/[<>&]/g, '')}</p>`);
  const blob = await encrypt(j.refresh_token, env.X_TOKEN_KEY);
  return page('連携できました', `<h1>Xとの連携ができました</h1>
<p>下の文字列は暗号化されたもので、これだけでは使えません。コピーして、GitHub の「Connect X」ワークフローに貼り付けてください。</p>
<textarea id="t" readonly>${blob}</textarea><p><button onclick="navigator.clipboard.writeText(document.getElementById('t').value).then(()=>this.textContent='コピーしました')">コピー</button></p>`);
}
