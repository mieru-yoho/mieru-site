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
details{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:8px 0}summary{font-weight:700;cursor:pointer}details p{margin:8px 0 0}
table{width:100%;border-collapse:collapse;background:var(--card);border-radius:12px;overflow:hidden}td,th{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left;font-size:15px}th{font-size:13px;color:var(--sub)}td a{color:var(--ink)}td.n{font-weight:800;color:var(--blue);white-space:nowrap}
footer{font-size:13px;color:var(--sub);max-width:860px;margin:0 auto;padding:0 max(5vw,16px) 40px}footer a{color:inherit}`;

function page({ title, desc, path, body, star, ld }) {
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
${(ld || []).map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\' + 'u003c')}</script>`).join('\n')}
<style>${CSS}</style>
<script src="/aff.js"></script>
</head>
<body>
<header><a href="/">みえる予報</a><a href="/${star ? 'meteor' : 'fuji'}" style="font-weight:600;font-size:14px">${star ? '流れ星予報' : '富士山予報'}一覧 →</a></header>
<main>
${body}
</main>
<footer><p>天気データ：MET Norway（ノルウェー気象研究所、CC BY 4.0）。予報は目安で、実際の見え方を保証するものではありません。運転中のスマホ操作はおやめください。</p><p><a href="/">みえる予報 トップ</a> · <a href="/fuji">富士山</a> · <a href="/meteor">流れ星</a> · <a href="/quadrantids">しぶんぎ座流星群</a> · <a href="/geminids">ふたご座流星群</a> · <a href="/niji">虹</a> · <a href="/spot/">スポット一覧</a></p></footer>
</body>
</html>
`;
}

const faq = qa => ({ html: `<h2>よくある質問</h2>${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}`, ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } });
const crumbLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) });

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
    const d0 = s.d.find(d => d.pct != null);
    const best = Math.max(...F.MF), bestM = F.MF.indexOf(best) + 1, worst = Math.min(...F.MF), worstM = F.MF.indexOf(worst) + 1;
    const fq = faq([
      [`${name}から富士山が見えやすい時間は？`, `一般に、空気が冷えて澄んでいる早朝から午前中が見えやすく、昼に向けて雲やかすみが出やすくなります（日によって変わります）。${d0 ? `この予報では${dayLab(s.d.indexOf(d0)).replace(/（.*/, '')}は${d0.best.h}時ごろがいちばん見えやすい見込みです。` : ''}`],
      ['富士山が見えやすい季節はいつ？', `冬です。富士市の毎朝8時の観測（2015〜2024年）では、全体が見えた日は${bestM}月が平均${best}%でいちばん多く、${worstM}月は${worst}%でいちばん少なくなっています。`],
      [`${name}へのアクセスは？`, `${area}にあり、東京駅から車で約${dur(driveMin(TOKYO, s))}が目安です（渋滞や休憩は含みません）。`],
      ['予報はいつ更新されますか？', 'ノルウェー気象研究所（MET Norway）の予報データをもとに、3時間ごとに自動で更新しています。']
    ]);
    const body = `<p class="crumb"><a href="/">みえる予報</a> › <a href="/fuji">富士山</a> › ${esc(name)}</p>
<h1>${esc(name)}から富士山は見える？</h1>
<p class="meta">${esc(area)} · 富士山まで約${Math.round(s.km)}km · 東京から車で約${dur(driveMin(TOKYO, s))}${F.updated ? ` · ${esc(F.updated)}更新` : ''}</p>
<p>${esc(tip)}</p>
<div class="days">${days}</div>
<div class="acts"><a class="pri" href="${route(s)}" target="_blank" rel="noopener">ルート案内</a><a id="stay" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('ホテル ' + name)}" target="_blank" rel="noopener">周辺の宿</a><a href="/fuji-best">見える場所ランキング</a></div>
<script>try{var u=window.AFF&&AFF.stay(${JSON.stringify(name)},'ja');if(u){var a=document.getElementById('stay');a.href=u;a.rel='nofollow sponsored noopener';a.textContent='周辺の宿（PR）'}}catch(e){}</script>
<h2>${nowM + 1}月の富士山はどのくらい見える？</h2>
<div class="box"><p style="margin:0">富士市の毎朝8時の観測（2015〜2024年）では、${nowM + 1}月に富士山の全体が見えた日は平均${F.MF[nowM]}%、一部だけ見えた日も含めると${F.MF[nowM] + F.MP[nowM]}%です。空気が乾く冬の朝ほど見えやすく、夏は雲やかすみで見えにくくなります。</p></div>
<h2>見える度の出し方</h2>
<p>富士山頂付近の雲の量、${esc(name)}側の雲と雨、富士山までの距離と湿度から推定した「かすみ」を組み合わせて、1時間ごとの見える度を出しています。予報データは3時間ごとに更新されます。</p>
<h2>近くの展望スポット</h2>
<ul class="near">${near}</ul>
${fq.html}`;
    out.push({ path, title, html: page({ title, desc, path, body, ld: [fq.ld, crumbLd([['みえる予報', '/'], ['富士山', '/fuji'], [name, '/' + path]])] }) });
  }
  return out;
}

function starPages(M) {
  const dark = lm => ['都会の空', '郊外の空', '暗い空', 'とても暗い空'][lm < 4 ? 0 : lm < 5.2 ? 1 : lm < 6 ? 2 : 3];
  const out = [];
  for (const p of M.spots) {
    const [name, area, memo] = p.ja, path = `spot/star-${p.slug}`, dm = driveMin(TOKYO, p);
    const t = p.d[0];
    const title = `${name}で流れ星は見える？今夜の星空・流れ星予報｜みえる予報`;
    const desc = `${name}（${area}）で今夜、流れ星が1時間に何個見えるかを予報。雲・月明かり・空の暗さから計算し、見ごろの時間も表示。東京から車で約${dur(dm)}。毎日自動更新。`;
    const mx = Math.max(.1, ...p.d.flatMap(d => d.hrs.map(x => x.r)));
    const days = p.d.map((d, o) => `<div class="day"><small>${esc(dayLab(o).replace('今日', '今夜').replace('明日', '明日の夜').replace('あさって', 'あさっての夜'))}</small><b>${num(d.peak)}<span>個／時</span></b><p>${d.peak >= .05 ? `いちばん多いのは${d.best.h}時ごろ` : '雲や月明かりで厳しそう'}</p>${bars(d.hrs, 'r', mx)}</div>`).join('');
    const gem = p.g ? `<div class="box gem"><h2 style="margin:0 0 6px">ふたご座流星群2026（12月14日の夜〜15日明け方）</h2><p style="margin:0">${M.dG > 0 ? `極大まであと${M.dG}日。` : '今夜が極大です。'}${name}では${M.dG <= 2 ? '天気予報込みで' : '晴れれば'}1時間に約${num(p.g.peak)}個、いちばん多いのは${p.g.best.h}時ごろの見込みです。<a href="/geminids">ふたご座流星群のおすすめ観測地ランキング →</a></p></div>` : '';
    const near = M.spots.filter(x => x !== p).map(x => ({ x, km: hav(p, x) })).sort((a, b) => a.km - b.km).slice(0, 4)
      .map(({ x, km }) => `<li><a href="/spot/star-${x.slug}">${esc(x.ja[0])}<span>${Math.round(km)}km · 今夜 ${num(x.d[0].peak)}個／時</span></a></li>`).join('');
    const fq = faq([
      [`${name}で流れ星がいちばん多く見える時間は？`, `${t.peak >= .05 ? `今夜は${t.best.h}時ごろがいちばん多い予報です。` : ''}一般に、流れ星は夜が更けるほど増え、真夜中から明け方にかけてが見ごろです。月が出ている時間は見える数が減ります。`],
      [`${name}の空の暗さは？`, `${dark(p.lm)}で、肉眼で見える星の限界はおよそ${p.lm.toFixed(1)}等級です。数字が大きいほど暗い星まで見え、流れ星も多く見えます。`],
      ['流れ星をたくさん見るコツは？', '街明かりの少ない場所で、スマホの画面を見ずに目を15分ほど暗さに慣らします。寝転ぶかリクライニングできるいすで、空の広い範囲をぼんやり眺めるのがコツです。冬は真冬の服装で、カイロや温かい飲み物を用意しましょう。'],
      [`東京から${name}までどのくらい？`, `${area}にあり、東京駅から車で約${dur(dm)}が目安です（渋滞や休憩は含みません）。${p.ice ? '冬は路面凍結やチェーン規制に注意してください。' : ''}`]
    ]);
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
<ul class="near">${near}</ul>
${fq.html}`;
    out.push({ path, title, html: page({ title, desc, path, body, star: true, ld: [fq.ld, crumbLd([['みえる予報', '/'], ['流れ星', '/meteor'], [name, '/' + path]])] }) });
  }
  return out;
}

function geminidsPage(M) {
  const path = 'geminids';
  const live = M.gemOn && M.spots.some(p => p.g);
  const cmp = p => /^比較用/.test(p.ja[2]);
  const city = M.spots.find(p => p.ja[0].startsWith('東京'));
  const rank = live ? M.spots.filter(p => p.g && !cmp(p)).map(p => ({ p, dm: driveMin(TOKYO, p) })).sort((a, b) => b.p.g.peak - a.p.g.peak).slice(0, 12) : [];
  const fc = live && M.dG <= 2;
  const status = !live ? '2026年の極大は終わりました。次の極大は2027年12月14日ごろです。下の見方やコツは毎年使えます。'
    : M.dG > 0 ? `極大まであと${M.dG}日。${fc ? '天気予報も反映した' : '晴れた場合の'}見込みで、いちばんのおすすめは${rank[0].p.ja[0]}（1時間に約${num(rank[0].p.g.peak)}個）です。`
    : `今夜が極大です。${rank[0] ? `天気予報込みのおすすめは${rank[0].p.ja[0]}（1時間に約${num(rank[0].p.g.peak)}個）。` : ''}`;
  const rows = rank.map(({ p, dm }, i) => `<tr><td>${i + 1}</td><td><a href="/spot/star-${p.slug}">${esc(p.ja[0])}</a><br><small style="color:var(--sub)">${esc(p.ja[1])} · 東京から約${dur(dm)}</small></td><td class="n">${num(p.g.peak)}個/時</td><td>${p.g.peak >= .05 ? p.g.best.h + '時ごろ' : '–'}</td></tr>`).join('');
  const qa = [
    ['ふたご座流星群2026はいつ見える？', '2026年の極大は12月14日の夜から15日の明け方です。前後の12月13日〜15日の夜も、いつもより多くの流れ星が見られます。'],
    ['何時ごろがいちばん見える？', `21時ごろから見え始め、放射点が高く昇る真夜中から明け方にかけてがいちばん多くなります。${rank[0] && rank[0].p.g.peak >= .05 ? `この予報では、${rank[0].p.ja[0]}は${rank[0].p.g.best.h}時ごろがピークの見込みです。` : ''}`],
    ['どの方角を見ればいい？', '流れ星は空のどこにでも流れるので、方角にこだわらず空の広い範囲を見るのがいちばんです。放射点のふたご座は、21時ごろは東の空、真夜中ごろは南の高い空にあります。'],
    ['1時間に何個くらい見える？', `暗い空で条件がよければ1時間に数十個見えることもあります。街明かりの多い都心では明るい流れ星だけになり、${city && city.g ? `この予報では約${num(city.g.peak)}個です` : '数は大きく減ります'}。`],
    ['2026年の月明かりは？', '2026年の極大のころは細い月が宵のうちに沈むため、月明かりの影響が少ない好条件です。'],
    ['見るときに気をつけることは？', '12月の夜は氷点下になる場所も多いので、真冬の服装とカイロ、温かい飲み物を用意しましょう。山道は路面凍結やチェーン規制に注意し、私有地や駐車禁止の場所には入らないでください。']
  ];
  const fq = faq(qa);
  const event = { '@context': 'https://schema.org', '@type': 'Event', name: 'ふたご座流星群 2026（極大）', startDate: '2026-12-14T18:00:00+09:00', endDate: '2026-12-15T06:00:00+09:00',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled', isAccessibleForFree: true,
    location: { '@type': 'Place', name: '日本全国（関東周辺のおすすめ観測地はページ内のランキング）', address: { '@type': 'PostalAddress', addressCountry: 'JP' } },
    description: '三大流星群のひとつ、ふたご座流星群の極大。暗い空では1時間に数十個の流れ星が見られることもあります。', image: [`${SITE}/social/out/gem.png`],
    organizer: { '@type': 'Organization', name: 'みえる予報', url: SITE + '/' } };
  const title = 'ふたご座流星群2026はどこで見れる？時間・方角・おすすめ観測地ランキング｜みえる予報';
  const desc = `ふたご座流星群2026（12月14日夜〜15日明け方が極大）の見える時間・方角と、関東周辺の観測地ごとに1時間に何個見えるかの予報ランキング。${live ? status : ''}3時間ごとに自動更新。`;
  const body = `<p class="crumb"><a href="/">みえる予報</a> › <a href="/meteor">流れ星</a> › ふたご座流星群2026</p>
<h1>ふたご座流星群2026はどこで見れる？</h1>
<p class="meta">極大：2026年12月14日（月）の夜〜15日（火）の明け方${M.updated ? ` · ${esc(M.updated)}更新` : ''}</p>
<div class="box gem"><p style="margin:0;font-size:18px"><b style="font-size:inherit;color:var(--blue)">${live ? (M.dG > 0 ? `あと${M.dG}日` : '今夜が極大') : '2026年は終了'}</b> ${esc(status)}</p></div>
${live ? `<h2>おすすめ観測地ランキング（${fc ? '天気予報込み' : '晴れた場合'}）</h2>
<table><tr><th>#</th><th>場所</th><th>極大の夜</th><th>ピーク</th></tr>${rows}</table>
<p class="meta" style="margin-top:8px">${fc ? '雲の予報も反映しています。' : '極大の3日前から天気予報を反映します。'}${city && city.g ? `比較：東京の都心は1時間に約${num(city.g.peak)}個。` : ''}出発地を選んで比べたいときは<a href="/meteor" style="color:inherit">流れ星予報</a>へ。</p>` : ''}
<div class="acts"><a class="pri" href="/meteor">出発地を選んで今夜の予報を見る</a><a href="/spot/">星空スポット一覧</a></div>
<h2>見ごろの時間と方角</h2>
<p>ふたご座流星群は、夜の早い時間から見え始めるのが特徴です。21時ごろから流れ始め、放射点（ふたご座のカストル付近）が高く昇る真夜中から明け方にかけて数が増えます。流れ星は放射点から四方に飛び出すように流れるので、放射点だけを見つめる必要はありません。空の広い範囲をぼんやり眺めるのがいちばんたくさん見つけるコツです。</p>
<h2>たくさん見るためのコツ</h2>
<p>街明かりから離れた暗い場所を選び、スマホの画面を見ずに目を15分ほど暗さに慣らしましょう。寝転ぶかリクライニングできるいすを使うと首が疲れません。12月の夜は冷え込むので、真冬の服装・手袋・カイロ・温かい飲み物を用意してください。</p>
<h2>予報の出し方</h2>
<p>流星群ごとの出現数（ZHR）に、放射点の高さ、月明かり、薄明、場所ごとの空の暗さ、雲の量（極大の3日前から）を掛け合わせて、1時間に見える数を出しています。予報データは3時間ごとに更新されます。</p>
${fq.html}`;
  return { path, title, html: page({ title, desc, path, body, star: true, ld: [event, fq.ld, crumbLd([['みえる予報', '/'], ['流れ星', '/meteor'], ['ふたご座流星群2026', '/geminids']])] }) };
}

function quadrantidsPage(M) {
  const path = 'quadrantids';
  const live = M.quaOn && M.spots.some(p => p.q);
  const cmp = p => /^比較用/.test(p.ja[2]);
  const city = M.spots.find(p => p.ja[0].startsWith('東京'));
  const rank = live ? M.spots.filter(p => p.q && !cmp(p)).map(p => ({ p, dm: driveMin(TOKYO, p) })).sort((a, b) => b.p.q.peak - a.p.q.peak).slice(0, 12) : [];
  const fc = live && M.dQ <= 2;
  const status = !live ? '2027年の見ごろは終わりました。次は2028年1月初めです。下の見方やコツは毎年使えます。'
    : M.dQ > 0 ? `見ごろの夜（1月3日の夜〜4日の未明）まであと${M.dQ}日。${fc ? '天気予報も反映した' : '晴れた場合の'}見込みで、いちばんのおすすめは${rank[0].p.ja[0]}（1時間に約${num(rank[0].p.q.peak)}個）です。`
    : `今夜が見ごろです。${rank[0] ? `天気予報込みのおすすめは${rank[0].p.ja[0]}（1時間に約${num(rank[0].p.q.peak)}個）。` : ''}`;
  const rows = rank.map(({ p, dm }, i) => `<tr><td>${i + 1}</td><td><a href="/spot/star-${p.slug}">${esc(p.ja[0])}</a><br><small style="color:var(--sub)">${esc(p.ja[1])} · 東京から約${dur(dm)}</small></td><td class="n">${num(p.q.peak)}個/時</td><td>${p.q.peak >= .05 ? p.q.best.h + '時ごろ' : '–'}</td></tr>`).join('');
  const qa = [
    ['しぶんぎ座流星群2027はいつ見える？', '国立天文台によると、2027年の極大は1月4日12時ごろで昼間にあたります。いちばん見やすいのはその前の夜、1月3日の夜から4日の未明（空が白み始める6時ごろまで）です。'],
    ['何時ごろがいちばん見える？', `放射点がまだ低い夜の早い時間は少なく、放射点が高く昇る真夜中すぎから明け方にかけて増えます。${rank[0] && rank[0].p.q.peak >= .05 ? `この予報では、${rank[0].p.ja[0]}は${rank[0].p.q.best.h}時ごろがピークの見込みです。` : ''}`],
    ['どの方角を見ればいい？', '放射点はうしかい座とりゅう座の境界付近で、明け方には北東の空の高いところにあります。流れ星は空のどこにでも流れるので、方角にこだわらず空の広い範囲を見るのがいちばんです。'],
    ['1時間に何個くらい見える？', `国立天文台の2027年の目安は、空の暗い場所で1時間に15〜20個程度です。しぶんぎ座流星群は年によって数のムラが大きく、予想が難しい流星群です。${city && city.q ? `都心では明るい流れ星だけになり、この予報では約${num(city.q.peak)}個です。` : ''}`],
    ['2027年の月明かりは？', '見ごろの夜は月齢26ごろの細い月で、東京では午前3時50分ごろに月が出ます。それまでは月明かりのない暗い空で、国立天文台も「月の条件は良い」としています。'],
    ['見るときに気をつけることは？', '1月の未明は1年でいちばん冷え込む時間帯で、山や高原は氷点下10度近くになることもあります。真冬の服装とカイロ、温かい飲み物を用意し、山道は路面凍結やチェーン規制に注意してください。私有地や駐車禁止の場所には入らないでください。']
  ];
  const fq = faq(qa);
  const event = { '@context': 'https://schema.org', '@type': 'Event', name: 'しぶんぎ座流星群 2027（見ごろの夜）', startDate: '2027-01-03T22:00:00+09:00', endDate: '2027-01-04T06:00:00+09:00',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled', isAccessibleForFree: true,
    location: { '@type': 'Place', name: '日本全国（関東周辺のおすすめ観測地はページ内のランキング）', address: { '@type': 'PostalAddress', addressCountry: 'JP' } },
    description: '三大流星群のひとつ、しぶんぎ座流星群。2027年は極大が1月4日の昼のため、3日の夜から4日の未明が見ごろです。', image: [`${SITE}/social/out/meteor.png`],
    organizer: { '@type': 'Organization', name: 'みえる予報', url: SITE + '/' } };
  const title = 'しぶんぎ座流星群2027はどこで見れる？時間・方角・おすすめ観測地ランキング｜みえる予報';
  const desc = `しぶんぎ座流星群2027（見ごろは1月3日夜〜4日未明）の見える時間・方角と、関東周辺の観測地ごとに1時間に何個見えるかの予報ランキング。${live ? status : ''}3時間ごとに自動更新。`;
  const body = `<p class="crumb"><a href="/">みえる予報</a> › <a href="/meteor">流れ星</a> › しぶんぎ座流星群2027</p>
<h1>しぶんぎ座流星群2027はどこで見れる？</h1>
<p class="meta">見ごろ：2027年1月3日（日）の夜〜4日（月）の未明（極大は4日12時ごろ・国立天文台）${M.updated ? ` · ${esc(M.updated)}更新` : ''}</p>
<div class="box gem"><p style="margin:0;font-size:18px"><b style="font-size:inherit;color:var(--blue)">${live ? (M.dQ > 0 ? `あと${M.dQ}日` : '今夜が見ごろ') : '2027年は終了'}</b> ${esc(status)}</p></div>
${live ? `<h2>おすすめ観測地ランキング（${fc ? '天気予報込み' : '晴れた場合'}）</h2>
<table><tr><th>#</th><th>場所</th><th>見ごろの夜</th><th>ピーク</th></tr>${rows}</table>
<p class="meta" style="margin-top:8px">${fc ? '雲の予報も反映しています。' : '見ごろの夜の2日前から天気予報を反映します。'}${city && city.q ? `比較：東京の都心は1時間に約${num(city.q.peak)}個。` : ''}出発地を選んで比べたいときは<a href="/meteor" style="color:inherit">流れ星予報</a>へ。</p>` : ''}
<div class="acts"><a class="pri" href="/meteor">出発地を選んで今夜の予報を見る</a><a href="/spot/">星空スポット一覧</a></div>
<h2>見ごろの時間と方角</h2>
<p>しぶんぎ座流星群は、ペルセウス座流星群・ふたご座流星群と並ぶ三大流星群のひとつで、1年の最初に見られる流星群です。活動が活発な時間が数時間と短いのが特徴で、2027年は極大が昼間にあたるため、その前の夜の明け方がねらい目です。放射点（うしかい座とりゅう座の境界付近）は夜半すぎに北東の空から高く昇り、明け方に向けて流れ星が増えます。</p>
<h2>たくさん見るためのコツ</h2>
<p>街明かりから離れた、北東の空が開けた暗い場所を選びましょう。スマホの画面を見ずに目を15分ほど暗さに慣らし、寝転ぶかリクライニングできるいすを使うと首が疲れません。1月の未明はとても冷えるので、真冬の服装・手袋・カイロ・温かい飲み物を用意してください。午前3時50分ごろに月が出たら、月を視界に入れないようにします。</p>
<h2>予報の出し方</h2>
<p>流星群ごとの出現数（ZHR）に、放射点の高さ、月明かり、薄明、場所ごとの空の暗さ、雲の量（見ごろの夜の2日前から）を掛け合わせて、1時間に見える数を出しています。極大の日時は国立天文台の発表に合わせています。この予報の数にはしぶんぎ座流星群以外の流れ星（散在流星）も含むため、国立天文台の目安（1時間に15〜20個程度）より多めになります。予報データは3時間ごとに更新されます。</p>
${fq.html}`;
  return { path, title, html: page({ title, desc, path, body, star: true, ld: [event, fq.ld, crumbLd([['みえる予報', '/'], ['流れ星', '/meteor'], ['しぶんぎ座流星群2027', '/quadrantids']])] }) };
}

function fujiBestPage(F) {
  const path = 'fuji-best', nowM = jst().getUTCMonth();
  const day = o => F.spots.map(s => ({ s, d: s.d[o] })).filter(x => x.d.pct != null).sort((a, b) => b.d.pct - a.d.pct);
  const top = [0, 1, 2].map(day);
  const t0 = top[0][0], t1 = top[1][0];
  const lead = t0 && t0.d.pct >= 30 ? `${dayLab(0).replace(/（.*/, '')}いちばん見えやすいのは${t0.s.ja[0]}（見える度${t0.d.pct}%・${t0.d.best.h}時ごろ）`
    : t1 && t1.d.pct >= 30 ? `${t0 ? '今日はどこも見えにくそうです。' : ''}明日いちばん見えやすいのは${t1.s.ja[0]}（見える度${t1.d.pct}%・${t1.d.best.h}時ごろ）`
    : t0 || t1 ? '今日・明日はどこも見えにくそうです。雲が切れる時間をねらうなら、下のランキングの上位から' : '';
  const table = o => top[o].length ? `<h2>${esc(dayLab(o))}のランキング</h2><table><tr><th>#</th><th>場所</th><th>見える度</th><th>見ごろ</th></tr>${top[o].map(({ s, d }, i) => `<tr><td>${i + 1}</td><td><a href="/spot/fuji-${s.id}">${esc(s.ja[0])}</a><br><small style="color:var(--sub)">${esc(s.ja[1])} · 東京から約${dur(driveMin(TOKYO, s))}</small></td><td class="n">${d.pct}%</td><td>${d.best.h}時ごろ</td></tr>`).join('')}</table>` : '';
  const mx = Math.max(...F.MF.map((v, i) => v + F.MP[i]));
  const months = `<div class="box"><div style="display:flex;align-items:flex-end;gap:6px;height:140px">${F.MF.map((v, i) => `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%" title="${i + 1}月 全体${v}%・一部${F.MP[i]}%"><div style="height:${Math.round(100 * F.MP[i] / mx)}%;background:var(--line);border-radius:3px 3px 0 0"></div><div style="height:${Math.round(100 * v / mx)}%;background:var(--blue)"></div></div>`).join('')}</div><div style="display:flex;gap:6px;font-size:11px;color:var(--sub)">${F.MF.map((_, i) => `<span style="flex:1;text-align:center${i === nowM ? ';font-weight:800;color:var(--ink)' : ''}">${i + 1}</span>`).join('')}</div><p class="meta" style="margin:8px 0 0">濃い色＝全体が見えた日、薄い色＝一部だけ見えた日（富士市・毎朝8時の観測、2015〜2024年の平均）。</p></div>`;
  const best = Math.max(...F.MF), bestM = F.MF.indexOf(best) + 1;
  const fq = faq([
    ['富士山がいちばん見える季節は？', `冬です。全体が見えた日は${bestM}月が平均${best}%でいちばん多く、12〜2月は空気が乾いて澄んだ日が続きます。夏は雲やかすみで見えにくくなります。`],
    ['何時ごろが見えやすい？', '空気が冷えて澄む早朝から午前中が見えやすく、昼に向けて雲が出やすくなります。夕方に雲が切れて、夕焼けの富士山が見えることもあります。'],
    ['東京から見える？', '冬の晴れた朝は、東京都内の高台や高層の展望台からも見えることがあります。くっきり見たいなら、山中湖・河口湖・箱根などの展望スポットがおすすめです。'],
    ['見える度はどうやって出している？', '富士山頂付近の雲、展望スポット側の雲と雨、富士山までの距離と湿度から推定した「かすみ」を組み合わせて、1時間ごとに計算しています。予報データはノルウェー気象研究所（MET Norway）のもので、3時間ごとに更新します。']
  ]);
  const title = '今日・明日、富士山がいちばん見える場所ランキング｜見える度予報｜みえる予報';
  const desc = `富士山の展望スポット${F.spots.length}か所を、今日・明日・あさっての「見える度」で毎日ランキング。${lead ? lead + '。' : ''}月別の見える確率も。3時間ごとに自動更新。`;
  const body = `<p class="crumb"><a href="/">みえる予報</a> › <a href="/fuji">富士山</a> › 見える場所ランキング</p>
<h1>今日、富士山がいちばん見える場所は？</h1>
<p class="meta">${F.spots.length}か所の展望スポットを毎日比較${F.updated ? ` · ${esc(F.updated)}更新` : ''}</p>
${lead ? `<div class="box gem"><p style="margin:0;font-size:18px">${esc(lead)}。</p></div>` : ''}
${table(0)}${table(1)}${table(2)}
<div class="acts"><a class="pri" href="/fuji">現在地から近い順に見る</a><a href="/spot/">展望スポット一覧</a></div>
<h2>月別の見える確率</h2>
${months}
${fq.html}`;
  return { path, title, html: page({ title, desc, path, body, ld: [fq.ld, crumbLd([['みえる予報', '/'], ['富士山', '/fuji'], ['見える場所ランキング', '/fuji-best']])] }) };
}

(async () => {
  const fw = await runPage('fuji.html'), mw = await runPage('meteor.html');
  const F = fw.__spots && fw.__spots(), M = mw.__spots && mw.__spots();
  if (!F || !M) throw new Error('pages did not expose spot data');
  if ((F.sample || M.sample) && !process.env.ALLOW_SAMPLE) throw new Error('forecast data missing (sample data)');
  const pages = [...fujiPages(F), ...starPages(M)];
  fs.mkdirSync('spot', { recursive: true });
  for (const p of pages) fs.writeFileSync(p.path + '.html', p.html);
  const list = (pre, arr) => arr.filter(p => p.path.startsWith('spot/' + pre)).map(p => `<li><a href="/${p.path}">${esc(p.title.split(/から富士山|で流れ星/)[0])}</a></li>`).join('');
  const idx = page({ title: 'スポット一覧｜富士山の展望地・星空スポットの予報｜みえる予報', desc: '富士山が見える展望スポットと、流れ星が見える関東周辺の星空スポットの一覧。スポットごとに今日・明日の予報を毎日更新。', path: 'spot/',
    body: `<p class="crumb"><a href="/">みえる予報</a> › スポット一覧</p><h1>スポット一覧</h1><h2>富士山が見える展望スポット</h2><ul class="near">${list('fuji-', pages)}</ul><h2>流れ星・星空スポット</h2><ul class="near">${list('star-', pages)}</ul>` });
  fs.writeFileSync('spot/index.html', idx);
  const gp = geminidsPage(M);
  fs.writeFileSync('geminids.html', gp.html);
  fs.writeFileSync('quadrantids.html', quadrantidsPage(M).html);
  fs.writeFileSync('fuji-best.html', fujiBestPage(F).html);
  const urls = ['/', '/fuji', '/fuji-best', '/meteor', '/quadrantids', '/geminids', '/niji', '/fuji?lang=en', '/meteor?lang=en', '/niji?lang=en', '/spot/', ...pages.map(p => '/' + p.path)];
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>\n`);
  console.log(`wrote ${pages.length} spot pages`);
})().catch(e => { console.error(e); process.exit(1); });
