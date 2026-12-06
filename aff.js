/* みえる予報: affiliate links (A8.net). Every link is labelled PR. */
(()=>{
const A8='https://px.a8.net/svt/ejp?a8mat=';
const M={jalan:'4BIK86+13ANH6+14CS+BW8O2',agoda:'4BIK86+10WX22+4X1W+BW8O2',kkday:'4BIK86+ZQ1UI+52F8+5YRHE',tokup:'4BIK86+XXR16+43U8+BX3J6',car:'4BIK86+YJ6MY+AD2+2TAOV6',ikyu:'4BIK86+12P7VE+1OK+5YRHE',agodaTop:'4BIK86+10WX22+4X1W+5YRHE'};
const deep=(m,url)=>A8+m+'&a8ejpredirect='+encodeURIComponent(url);
const P={"河口湖 大石公園":["%89%CD%8C%FB%8C%CE","fujikawaguchiko"],"新倉山浅間公園（忠霊塔）":["%95x%8Em%8Bg%93c","fujikawaguchiko"],"山中湖 パノラマ台":["%8ER%92%86%8C%CE","yamanakako"],"本栖湖 中ノ倉峠展望地":["%96%7B%90%B2%8C%CE","fujikawaguchiko"],"田貫湖":["%93c%8A%D1%8C%CE","fujinomiya"],"三保の松原":["%8EO%95%DB","shizuoka"],"十国峠":["%94M%8AC","atami"],"大観山（箱根）":["%94%A0%8D%AA","hakone"],"江の島":["%8D%5D%82%CC%93%87","kamakura"],"東京都庁 展望室":["%90V%8Fh","tokyo"],"城ヶ島（三浦半島）":["%8EO%89Y","miura"],"宮ヶ瀬湖":["%8B%7B%83%96%90%A3","sagamihara"],"ヤビツ峠（丹沢）":["%90%60%96%EC","hadano"],"奥多摩湖":["%89%9C%91%BD%96%80","okutama"],"都民の森（檜原村）":["%9Ew%8C%B4","okutama"],"堂平山（ときがわ町）":["%82%C6%82%AB%82%AA%82%ED","ogawa"],"美の山公園（秩父）":["%92%81%95%83","chichibu"],"九十九里浜":["%8B%E3%8F%5C%8B%E3%97%A2",null],"犬吠埼（銚子）":["%92%B6%8Eq","choshi"],"大山千枚田（鴨川）":["%8A%9B%90%EC","kamogawa"],"筑波山":["%92%7D%94g%8ER","tsukuba"],"奥久慈（大子町）":["%91%E5%8Eq","daigo"],"赤城山・大沼":["%90%D4%8F%E9","maebashi"],"榛名湖":["%90Y%96%BC","shibukawa"],"戦場ヶ原（日光）":["%89%9C%93%FA%8C%F5","nikko"],"那須高原":["%93%DF%90%7B","nasu"],"河口湖":["%89%CD%8C%FB%8C%CE","fujikawaguchiko"],"本栖湖":["%96%7B%90%B2%8C%CE","fujikawaguchiko"],"清里高原":["%90%B4%97%A2","hokuto"],"野辺山高原":["%96%EC%95%D3%8ER","minamimaki"],"達磨山（西伊豆）":["%90%BC%88%C9%93%A4","izu"],"石廊崎（南伊豆）":["%93%EC%88%C9%93%A4","shimoda"]};
const jalan=k=>deep(M.jalan,'https://www.jalan.net/uw/uwp2011/uww2011init.do?keyword='+k);
const agoda=s=>deep(M.agoda,'https://www.agoda.com/en-gb/city/'+s+'-jp.html');
function stay(name,lang){const p=P[name];if(!p)return null;if(lang==='ja'&&p[0])return jalan(p[0]);return p[1]?agoda(p[1]):null}
const T={
 ja:{note:'PR：当サイトはアフィリエイト広告（A8.net）を利用しています。宿・駐車場などのリンクから予約されると、運営費の支援になります。',h:'おでかけの準備に',tag:'PR',
  links:[['🏨','宿をさがす','じゃらんnet',A8+M.jalan.replace('BW8O2','64JTE')],['✨','特別な宿に泊まる','一休.com',A8+M.ikyu],['🅿️','現地の駐車場を予約','特P',A8+M.tokup],['🚗','レンタカーを比較','エアトリ',A8+M.car]]},
 en:{note:'PR: This site uses affiliate links (A8.net). Booking through them helps keep the forecasts free.',h:'Plan your trip',tag:'PR',
  links:[['🏨','Find a hotel','Agoda',A8+M.agodaTop],['🎟','Tours & activities in Japan','KKday',A8+M.kkday],['🚗','Compare rental cars (Japanese)','Airtrip',A8+M.car]]}
};
const css=`.aff-note{margin:0;padding:6px max(5vw,16px);font-size:12px;line-height:1.5;color:var(--sub);background:var(--card);border-bottom:1px solid var(--line)}
.aff-box{padding-block:32px}
.aff-box h2{font-size:clamp(20px,2.2vw,26px);margin:0 0 12px;display:flex;align-items:center;gap:10px}
.aff-tag{font-size:12px;font-weight:700;border:1px solid currentColor;border-radius:4px;padding:1px 6px;color:var(--sub)}
.aff-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.aff-grid a{display:flex;align-items:center;gap:12px;min-height:56px;padding:12px 16px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);text-decoration:none}
.aff-grid a:hover{border-color:currentColor}.aff-grid b{display:block;font-size:15px}.aff-grid small{color:var(--sub);font-size:13px}.aff-grid i{font-style:normal;font-size:24px}
.aff-px{position:absolute;width:1px;height:1px;opacity:0}`;
let st,note,box,cur;
function render(){
  const lang=document.documentElement.lang==='en'?'en':'ja',L=T[lang];
  if(lang===cur)return;cur=lang;
  if(!st){st=document.createElement('style');st.textContent=css;document.head.appendChild(st)}
  if(!note){note=document.createElement('p');note.className='aff-note';const h=document.querySelector('header');h&&!h.classList.contains('hero')?h.after(note):document.body.prepend(note)}
  note.textContent=L.note;
  if(!box){box=document.createElement('section');box.className='band aff-box';const f=document.querySelector('footer');f?f.before(box):document.body.append(box)}
  box.innerHTML=`<div class="wrap"><h2>${L.h}<span class="aff-tag">${L.tag}</span></h2><div class="aff-grid">${L.links.map(([i,t,s,h])=>`<a href="${h}" target="_blank" rel="nofollow sponsored noopener"><i aria-hidden="true">${i}</i><span><b>${t}</b><small>${s}</small></span></a>`).join('')}</div>
  ${L.links.map(x=>`<img class="aff-px" alt="" width="1" height="1" src="https://www13.a8.net/0.gif?a8mat=${x[3].split('a8mat=')[1]}">`).join('')}</div>`;
}
window.AFF={stay,render};
const go=()=>{render();new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();
})();
