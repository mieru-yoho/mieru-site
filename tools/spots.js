// Builds one static page per viewpoint (spot/*.html) and sitemap.xml from the
// committed forecast data, by running the forecast pages' own code.
// Usage: node tools/spots.js   (run from the repo root)
const fs = require('fs');
const SITE = 'https://mieru-yoho.pages.dev';

function runPage(file) {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const src = scripts[scripts.length - 1][1];
  const els = {};
  const el = () => ({ innerHTML: '', textContent: '', style: {}, value: '0', hidden: false, setAttribute() {}, addEventListener() {} });
  const doc = { documentElement: {}, querySelector: s => els[s] || (els[s] = el()), querySelectorAll: () => [] };
  const store = { getItem: () => null, setItem() {} };
  const fetchF = async u => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(u.replace(/^\.?\//, ''), 'utf8')) });
  const fn = new Function('document', 'localStorage', 'fetch', 'window', 'navigator', src + '\n;return window;');
  const win = fn(doc, store, fetchF, {}, { language: 'ja-JP' });
  return new Promise(res => setTimeout(() => res(win), 400));
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jst = (o = 0) => new Date(Date.now() + 9 * 3600e3 + o * 864e5);
const md = (o = 0) => { const j = jst(o); return `${j.getUTCMonth() + 1}月${j.getUTCDate()}日`; };
const WD = '日月火水木金土';
const dayLab = o => `${['今日', '明日', 'あさって'][o]}（${md(o)}・${WD[jst(o).getUTCDay()]}）`;
const num = r => r >= 10 ? String(Math.round(r)) : r >= 1 ? r.toFixed(1).replace(/\.0$/, '') : r >= .05 ? r.toFixed(1) : '0';
const hav = (a, b) => { const r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lng - a.lng) * r; const x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const driveMin = (o, p) => { const km = hav(o, p) * 1.35; return Math.round(km / (km < 25 ? 25 : km < 60 ? 40 : 55) * 60 + 10); };
const dur = m => m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + '分' : ''}`;
const TOKYO = { lat: 35.6812, lng: 139.7671 };
const route = p => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`;

const CSS = `:root{color-scheme:light dark;--bg:#eef5fb;--ink:#12223a;--sub:#4b5e76;--card:#fff;--line:#d5e2ee;--acc:#c93c22;--blue:#1c5ea8}
@media(prefers-color-scheme:dark){:root{--bg:#0b1623;--ink:#e9eff7;--sub:#9eb0c5;--card:#122236;--line:#22364e;--acc:#ff6c4e;--blue:#5aa0ec}}
.star{--bg:#0b1023;--ink:#eef2fb;--sub:#a9b6d3;--card:#141c3a;--line:#2c3d66;--blue:#ffd86b;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif}
header{display:flex;justify-content:space-between;align-items:center;padding:12px max(5vw,16px);background:var(--card);border-bottom:1px solid var(--line)}
header a{color:inherit;text-decoration:none;font-weight:800}main{max-width:860px;margin:0 auto;padding:24px max(5vw,16px) 40px}
.crumb{font-size:13px;color:var(--sub)}.crumb a{color:inherit}
h1{font-size:clamp(24px,4.4vw,34px);line-height:1.3;margin:6px 0 4px}h2{font-size:21px;margin:32px 0 10px}
.meta{color:var(--sub);margin:0 0 16px}
.days{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.day{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.day small{color:var(--sub)}.day b{display:block;font-size:44px;line-height:1.1;color:var(--blue);font-weight:900}.day b span{font-size:20px}
.day p{margin:4px 0 10px;font-size:14px}
.bars{display:flex;align-items:flex-end;gap:2px;height:46px}.bars i{flex:1;background:var(--blue);border-radius:3px 3px 0 0;min-height:2px}.bars i.past{background:var(--line)}
.lab{display:flex;justify-content:space-between;font-size:11px;color:var(--sub)}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0}.acts a{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid var(--line);color:var(--ink);text-decoration:none;background:var(--card)}
.acts a.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
ul.near{padding:0;list-style:none;display:grid;gap:8px}ul.near a{display:flex;justify-content:space-between;gap:10px;padding:12px 16px;background:var(--card);border:1px solid var(--line);border-radius:12px;color:var(--ink);text-decoration:none}
ul.near span{color:var(--sub);white-space:nowrap}
.box{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px}
.gem{border:2px solid var(--blue)}
footer{font-size:13px;color:var(--sub);max-width:860px;margin:0 auto;padding:0 max(5vw,16px) 40px}footer a{color:inherit}`;

function page({ title, desc, path, body, star }) {
  return `<!DOCTYPE html>
<html lang="ja"${star ? ' class="star"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${SITE}/${path}">
<meta property="og:image" content="${SITE}/social/out/${star ? 'meteor' : 'fuji'}.png">
<meta property="og:site_name" content="みえる予報">
<meta name="twitter:card" content="summary_large_image">
<style>${CSS}</style>
<script src="/aff.js"></script>
</head>
<body>
<header><a href="/">みえる予報</a><a href="/${star ? 'meteor' : 'fuji'}" style="font-weight:600;font-size:14px">${star ? '流れ星予報' : '富士山予報'}一覧 →</a></header>
<main>
${body}
</main>
<footer><p>天気データ：MET Norway（ノルウェー気象研究所、CC BY 4.0）。予報は目安で、実際の見え方を保証するものではありません。運転中のスマホ操作はおやめください。</p><p><a href="/">みえる予報 トップ</a> · <a href="/fuji">富士山</a> · <a href="/meteor">流れ星</a> · <a href="/niji">虹</a> · <a href="/spot/">スポット一覧</a></p></footer>
</body>
</html>
`;
}

const bars = (hrs, key, max) => `<div class="bars">${hrs.map(x => x[key] < 0 ? '<i class="past"></i>' : `<i style="height:${Math.max(4, Math.round(100 * x[key] / Math.max(1e-9, max)))}%" title="${x.h}時"></i>`).join('')}</div><div class="lab"><span>${hrs[0].h}時</span><span>${hrs[Math.floor(hrs.length / 2)].h}時</span><span>${hrs[hrs.length - 1].h}時</span></div>`;

function fujiPages(F) {
  const out = [], nowM = jst().getUTCMonth();
  for (const s of F.spots) {
    const [name, area, tip] = s.ja, path = `spot/fuji-${s.id}`;
    const vals = s.d.map(d => d.pct);
    const v0 = vals.find(v => v != null), i0 = vals.findIndex(v => v != null);
    const lead = v0 == null ? '' : `${dayLab(i0).replace(/（.*/, '')}の見える度は${v0}%`;
    const title = `${name}から富士山は見える？今日・明日の見える度予報｜みえる予報`;
    const desc = `${name}（${area}）から富士山が見えるかを1時間ごとに予報。${lead ? lead + '、' : ''}いちばん見えやすい時間や月別の見える確率も。毎日自動更新。`;
    const days = s.d.map((d, o) => `<div class="day"><small>${esc(dayLab(o))}</small><b>${d.pct ?? '–'}<span>%</span></b><p>${d.pct == null ? '見ごろの時間は終わりました' : `いちばん見えやすいのは${d.best.h}時ごろ`}</p>${bars(d.hrs, 's', 100)}</div>`).join('');
    const near = F.spots.filter(x => x !== s).map(x => ({ x, km: hav(s, x) })).sort((a, b) => a.km - b.km).slice(0, 4)
      .map(({ x, km }) => `<li><a href="/spot/fuji-${x.id}">${esc(x.ja[0])}<span>${Math.round(km)}km · 今日 ${x.d[0].pct ?? '–'}%</span></a></li>`).join('');
    const body = `<p class="crumb"><a href="/">みえる予報</a> › <a href="/fuji">富士山</a> › ${esc(name)}</p>
<h1>${esc(name)}から富士山は見える？</h1>
<p class="meta">${esc(area)} · 富士山まで約${Math.round(s.km)}km · 東京から車で約${dur(driveMin(TOKYO, s))}${F.updated ? ` · ${esc(F.updated)}更新` : ''}</p>
<p>${esc(tip)}</p>
<div class="days">${days}</div>
<div class="acts"><a class="pri" href="${route(s)}" target="_blank" rel="noopener">ルート案内</a><a id="stay" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('ホテル ' + name)}" target="_blank" rel="noopener">周辺の宿</a><a href="/fuji">ほかのスポットと比べる</a></div>
<script>try{var u=window.AFF&&AFF.stay(${JSON.stringify(name)},'ja');if(u){var a=document.getElementById('stay');a.href=u;a.rel='nofollow sponsored noopener';a.textContent='周辺の宿（PR）'}}catch(e){}</script>
<h2>${nowM + 1}月の富士山はどのくらい見える？</h2>
<div class="box"><p style="margin:0">富士市の毎朝8時の観測（2015〜2024年）では、${nowM + 1}月に富士山の全体が見えた日は平均${F.MF[nowM]}%、一部だけ見えた日も含めると${F.MF[nowM] + F.MP[nowM]}%です。空気が乾く冬の朝ほど見えやすく、夏は雲やかすみで見えにくくなります。</p></div>
<h2>見える度の出し方</h2>
<p>富士山頂付近の雲の量、${esc(name)}側の雲と雨、富士山までの距離と湿度から推定した「かすみ」を組み合わせて、1時間ごとの見える度を出しています。予報データは3時間ごとに更新されます。</p>
<h2>近くの展望スポット</h2>
<ul class="near">${near}</ul>`;
    out.push({ path, title, html: page({ title, desc, path, body }) });
  }
  return out;
}

function starPages(M) {
  const dark = lm => ['都会の空', '郊外の空', '暗い空', 'とても暗い空'][lm < 4 ? 0 : lm < 5.2 ? 1 : lm < 6 ? 2 : 3];
  const out = [];
  for (const p of M.spots) {
    const [name, area, memo] = p.ja, path = `spot/star-${p.slug}`, dm = driveMin(TOKYO, p);
    const t = p.d[0];
    const title = `${name}の星空・流れ星予報｜今夜は何個見える？｜みえる予報`;
    const desc = `${name}（${area}）で今夜、流れ星が1時間に何個見えるかを予報。雲・月明かり・空の暗さから計算し、見ごろの時間も表示。東京から車で約${dur(dm)}。毎日自動更新。`;
    const mx = Math.max(.1, ...p.d.flatMap(d => d.hrs.map(x => x.r)));
    const days = p.d.map((d, o) => `<div class="day"><small>${esc(dayLab(o).replace('今日', '今夜').replace('明日', '明日の夜').replace('あさって', 'あさっての夜'))}</small><b>${num(d.peak)}<span>個／時</span></b><p>${d.peak >= .05 ? `いちばん多いのは${d.best.h}時ごろ` : '雲や月明かりで厳しそう'}</p>${bars(d.hrs, 'r', mx)}</div>`).join('');
    const gem = p.g ? `<div class="box gem"><h2 style="margin:0 0 6px">ふたご座流星群2026（12月14日の夜〜15日明け方）</h2><p style="margin:0">${M.dG > 0 ? `極大まであと${M.dG}日。` : '今夜が極大です。'}${name}では${M.dG <= 2 ? '天気予報込みで' : '晴れれば'}1時間に約${num(p.g.peak)}個、いちばん多いのは${p.g.best.h}時ごろの見込みです。</p></div>` : '';
    const near = M.spots.filter(x => x !== p).map(x => ({ x, km: hav(p, x) })).sort((a, b) => a.km - b.km).slice(0, 4)
      .map(({ x, km }) => `<li><a href="/spot/star-${x.slug}">${esc(x.ja[0])}<span>${Math.round(km)}km · 今夜 ${num(x.d[0].peak)}個／時</span></a></li>`).join('');
    const body = `<p class="crumb"><a href="/">みえる予報</a> › <a href="/meteor">流れ星</a> › ${esc(name)}</p>
<h1>${esc(name)}の星空・流れ星予報</h1>
<p class="meta">${esc(area)} · ${dark(p.lm)} · 東京から車で約${dur(dm)}${M.updated ? ` · ${esc(M.updated)}更新` : ''}</p>
<p>${esc(memo)}。${t.peak >= .05 ? `今夜は1時間に約${num(t.peak)}個、${t.best.h}時ごろがいちばん多い予報です。` : '今夜は雲や月明かりで流れ星は見えにくそうです。'}${p.ice ? '冬は路面凍結やチェーン規制に注意してください。' : ''}</p>
${gem}
<div class="days" style="margin-top:14px">${days}</div>
<div class="acts"><a class="pri" href="${route(p)}" target="_blank" rel="noopener">ルート案内</a><a id="stay" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('ホテル ' + name)}" target="_blank" rel="noopener">周辺の宿</a><a href="/meteor">出発地を選んで比べる</a></div>
<script>try{var u=window.AFF&&AFF.stay(${JSON.stringify(name)},'ja');if(u){var a=document.getElementById('stay');a.href=u;a.rel='nofollow sponsored noopener';a.textContent='周辺の宿（PR）'}}catch(e){}</script>
<h2>流れ星の数の出し方</h2>
<p>その夜に活動している流星群の出現数に、放射点の高さ、月明かり、薄明、場所ごとの空の暗さ（見える星の限界等級）、雲の量を掛け合わせて、1時間に見える数を出しています。見る場所が暗いほど、目が暗さに慣れるほど数は増えます。</p>
<h2>近くの星空スポット</h2>
<ul class="near">${near}</ul>`;
    out.push({ path, title, html: page({ title, desc, path, body, star: true }) });
  }
  return out;
}

(async () => {
  const fw = await runPage('fuji.html'), mw = await runPage('meteor.html');
  const F = fw.__spots && fw.__spots(), M = mw.__spots && mw.__spots();
  if (!F || !M) throw new Error('pages did not expose spot data');
  if ((F.sample || M.sample) && !process.env.ALLOW_SAMPLE) throw new Error('forecast data missing (sample data)');
  const pages = [...fujiPages(F), ...starPages(M)];
  fs.mkdirSync('spot', { recursive: true });
  for (const p of pages) fs.writeFileSync(p.path + '.html', p.html);
  const list = (pre, arr) => arr.filter(p => p.path.startsWith('spot/' + pre)).map(p => `<li><a href="/${p.path}">${esc(p.title.split(/[のか]ら?富士山|の星空/)[0])}</a></li>`).join('');
  const idx = page({ title: 'スポット一覧｜富士山の展望地・星空スポットの予報｜みえる予報', desc: '富士山が見える展望スポットと、流れ星が見える関東周辺の星空スポットの一覧。スポットごとに今日・明日の予報を毎日更新。', path: 'spot/',
    body: `<p class="crumb"><a href="/">みえる予報</a> › スポット一覧</p><h1>スポット一覧</h1><h2>富士山が見える展望スポット</h2><ul class="near">${list('fuji-', pages)}</ul><h2>流れ星・星空スポット</h2><ul class="near">${list('star-', pages)}</ul>` });
  fs.writeFileSync('spot/index.html', idx);
  const urls = ['/', '/fuji', '/meteor', '/niji', '/fuji?lang=en', '/meteor?lang=en', '/niji?lang=en', '/spot/', ...pages.map(p => '/' + p.path)];
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>\n`);
  console.log(`wrote ${pages.length} spot pages`);
})().catch(e => { console.error(e); process.exit(1); });
