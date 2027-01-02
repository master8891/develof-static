// 손님의 홈페이지 시안. 바깥 화면이 틀 안에 넣고 render(값, 보여 줄 칸)을 직접 호출, 칸의 단추는 바깥의 change(칸, 동작) 호출
// FILES 는 파일 이름별 해시 붙은 주소, TRADES 는 업종별 보기 내용 (sample.trade.*), UI 는 화면 문구 (sample.ui)
const {files:FILES,trades:TRADES,ui:UI,lang:LANG}=JSON.parse(document.getElementById('data').textContent);
const P=n=>FILES[`${n}.webp`];
const CONCEPTS=['wide','calm','bold','night'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
// 가게 이름으로 만든 글자 로고 셋(굵은 글자, 첫 글자 도장, 테두리). 바깥 화면의 고르는 칸도 같은 함수 사용, 모르는 모양은 이름 글자
function logoSvg(name,kind){
  const size={bold:30,seal:23,line:20}[kind];
  if(!size||!name) return esc(name);
  const wide=Array.from(name).reduce((n,c)=>n+(c>'\u2e7f'?1:c===' '?.3:.64),0)*size;
  const word=(x,weight)=>`<text x="${x}" y="${20+size*.36}" font-size="${size}" font-weight="${weight}" textLength="${wide}" lengthAdjust="spacingAndGlyphs">${esc(name)}</text>`;
  const [w,body]=kind==='bold'?[wide,word(0,900)]
    :kind==='seal'?[wide+50,`<rect class="seal" width="40" height="40" rx="11"/><text class="mark" x="20" y="28" font-size="23" font-weight="800" text-anchor="middle">${esc(Array.from(name)[0])}</text>${word(50,700)}`]
    :[wide+34,`<rect x="1" y="1" width="${wide+32}" height="38" fill="none" stroke="currentColor" stroke-width="1.5"/>${word(17,400)}`];
  return `<svg class="logo" viewBox="0 0 ${w} 40" width="${w}" height="40" role="img" aria-label="${esc(name)}" fill="currentColor">${body}</svg>`;
}
const img=(n,own)=>{const [f,at]=n.split('@'), src=own?esc(own):P(f);return src?`<img src="${src}" alt=""${at?` style="object-position:${at}"`:''}>`:''}; // 없는 사진은 빈 칸
const day=(at,as)=>at.toLocaleDateString(LANG,{...as,calendar:'gregory'});
// 눌러서 고치는 글. 이름은 title, sub, about, faq0~3, price00, goods00 모양이고 바깥의 typed(이름, 값, 보기 글)로 전달
const MAX=200;
let cur={}, typing=false;
// plaintext-only 를 모르는 브라우저는 일반 편집. 붙여 넣기는 어느 쪽이든 직접 글자로 넣음
const MODE=(()=>{const e=document.createElement?.('div');if(!e)return 'true';e.setAttribute('contenteditable','plaintext-only');return e.contentEditable==='plaintext-only'?'plaintext-only':'true'})();
const W=(k,html)=>typing?`<span data-t="${k}" contenteditable="${MODE}" spellcheck="false">${html}</span>`:html;
const goodsOf=t=>t.goods||t.price.map((p,i)=>[t.pics[i%3],p[0],p[2]]);
function basic(trade,k){
  const t=TRADES[trade], m=/^(faq|price|goods)(\d)(\d?)$/.exec(k);
  if(!m) return k==='title'?t.title.join('\n'):t[k];
  return m[1]==='faq'?t.faq.split('|')[m[2]]:m[1]==='price'?t.price[m[2]][m[3]]:goodsOf(t)[m[2]][+m[3]+1];
}
function month(){
  const d=new Date(), a=new Date(d.getFullYear(),d.getMonth()+1,1), n=new Date(a.getFullYear(),a.getMonth()+1,0).getDate();
  // 2023년 1월 1일부터 일요일
  let h=`<b>${day(a,{month:'long'})}</b>`+[1,2,3,4,5,6,7].map(i=>`<i>${day(new Date(2023,0,i),{weekday:'narrow'})}</i>`).join('')+'<span></span>'.repeat(a.getDay());
  for(let i=1;i<=n;i++) h+=`<span class="${[4,5,11,18,19].includes(i)?'off':i===13||i===14?'on':''}">${i}</span>`;
  return h;
}
const B={
  about:(t,s)=>`<div class="w"><div><h2>${esc(s.name)}</h2><p>${W('about',t.about)}</p></div><div class="pic">${img(t.pics[1])}</div></div>`,
  photos:t=>`<div class="w"><h2>${UI.photos}</h2><div class="g">${t.pics.map(p=>`<div>${img(p)}</div>`).join('')}</div></div>`,
  price:t=>`<div class="w"><h2>${UI.price}</h2><ul style="list-style:none">${t.price.map(([a,b,c],i)=>`<li><h3>${W(`price${i}0`,a)}</h3><small>${W(`price${i}1`,b)}</small><em>${W(`price${i}2`,c)}</em></li>`).join('')}</ul></div>`,
  // 안내 영상에는 한국어 글자가 새겨져 있어 다른 언어는 사진
  three:(t,s)=>`<div class="w"><h2>${s.three==='walk'?UI.walk_h:UI.render_h}</h2><div class="stage">${s.three==='walk'&&s.trade==='pension'&&s.edit&&LANG==='ko'?`<video muted loop ${still()?'':'autoplay '}playsinline poster="${FILES['guide.webp']}" src="${FILES['guide.mp4']}"></video>`:img(t.three)}</div><div class="d"><span>${s.three==='walk'?UI.walk_p:UI.render_p}</span>${s.three==='walk'?`<span class="go">${UI.walk_btn}</span>`:''}</div></div>`,
  book:(t,s)=>`<div class="w"><div><h2>${UI.book}</h2><p>${UI.book_p}</p><div class="times">${(/pension|hanok/.test(s.trade)?UI.stay:UI.times).map((x,i)=>`<span${i===(/pension|hanok/.test(s.trade)?0:1)?' class="on"':''}>${x}</span>`).join('')}</div><span class="go">${UI.book_btn}</span></div><div class="cal">${month()}</div></div>`,
  goods:(t,s)=>`<div class="w"><h2>${UI.goods}</h2><div class="g">${t.goods.map(([p,a,b],i)=>`<div><div>${img(p)}</div><h3>${W(`goods${i}0`,a)}</h3><em>${W(`goods${i}1`,b)}</em></div>`).join('')}</div><p class="payline">${s.pay==='card'?UI.pay_card:UI.pay_bank}</p></div>`,
  map:(t,s)=>{const m=s.map||{}, v=(mine,shown)=>mine?esc(mine):shown;return `<div class="w"><div><h2>${UI.map}</h2><dl><div><dt>${UI.addr}</dt><dd>${v(m.addr,UI.addr_v)}</dd></div><div><dt>${UI.tel}</dt><dd>${v(m.tel,UI.tel_v)}</dd></div><div><dt>${UI.hours}</dt><dd>${v(m.hours,UI.hours_v)}</dd></div></dl></div><div class="pic">${img(t.pics[2])}</div></div>`},
  // 고치는 화면은 접는 칸 대신 펼친 칸 - summary 안에서는 띄어쓰기가 안 됨
  faq:t=>`<div class="w"><h2>${UI.faq}</h2>${[0,2].map(i=>{const q=W('faq'+i,t.faq[i]), a=W('faq'+(i+1),t.faq[i+1]);return typing?`<div class="q"><b>${q}</b><p>${a}</p></div>`:`<details${i?'':' open'}><summary>${q}</summary><p>${a}</p></details>`}).join('')}</div>`,
  news:()=>`<div class="w"><h2>${UI.news}</h2>${[[0,2,UI.news1],[11,20,UI.news2]].map(([m,d,text])=>`<p><time>${day(new Date(2023,m,d),{month:'long',day:'numeric'})}</time>${text}</p>`).join('')}</div>`,
};
const LOCK=['book','goods'];
let had=null;
function render(given,focus){
  // 받은 값은 아는 것만 사용. 사진은 이 화면 안의 임시 주소만
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const s={...given,
    trade:own(TRADES,given.trade)?given.trade:'pension',
    concept:CONCEPTS.includes(given.concept)?given.concept:'wide',
    color:/^#[0-9a-f]{6}$/i.test(String(given.color))?String(given.color):'#0F6B4A',
    blocks:Array.from(given.blocks||[]).filter(x=>own(B,x)),
    photo:String(given.photo||'').startsWith('blob:')?String(given.photo):'',
    name:given.name??''};
  cur=s;
  // 글을 치는 동안은 색과 비율만 바꿈 - 다시 만들면 커서와 휴대폰 자판이 사라짐
  const busy=!!document.activeElement?.dataset?.t&&document.hasFocus();
  typing=!!s.edit&&typeof parent.typed==='function';
  // 신청 화면에서 고친 글 - 태그는 글자로
  const t={...TRADES[s.trade]}, words=s.text||{};
  const mine=(k,x)=>words[k]?esc(words[k]).replace(/\n/g,'<br>'):x;
  t.title=words.title?esc(words.title).split('\n'):t.title;
  t.sub=mine('sub',t.sub); t.about=mine('about',t.about);
  t.price=t.price.map((row,i)=>row.map((x,j)=>mine(`price${i}${j}`,x)));
  t.goods=goodsOf(t).map(([p,a,b],i)=>[p,mine(`goods${i}0`,a),mine(`goods${i}1`,b)]);
  t.faq=t.faq.split('|').map((x,i)=>mine('faq'+i,x));
  const r=document.documentElement.style, [R,G,Bl]=[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  r.setProperty('--pt',s.color); r.setProperty('--on',.2126*R+.7152*G+.0722*Bl>.36?'#1C211F':'#fff'); r.setProperty('--z',Number(s.z)||1);
  const b=document.body; b.dataset.c=s.concept; b.classList.toggle('edit',!!s.edit);
  const ctl=(id,i)=>`<div class="ctl"><button data-m="up"${i?'':' disabled'}>${UI.up}</button><button data-m="down"${i===s.blocks.length-1?' disabled':''}>${UI.down}</button>${LOCK.includes(id)?'':`<button class="x" data-m="off">${UI.off}</button>`}</div>`;
  if(busy) return false;
  // '큼직하게'의 고치는 화면은 두 줄 제목을 그대로 둠 - 한 줄로 이으면 줄바꿈이 사라짐
  const head=()=>W('title',t.title.join('<br>'));
  const hero=`<div class="pic">${img(t.hero,s.photo)}</div>`, txt=(extra='')=>`<h1>${s.concept==='bold'?esc(s.name):head()}</h1><p>${s.concept!=='bold'?W('sub',t.sub):typing?head():t.title.join(' ')}</p>${extra}`, go=`<span class="go">${t.act}</span>`;
  const top={wide:`${hero}<div class="t w"><div>${txt()}</div>${go}</div>`,calm:`<div class="w"><div class="t">${txt(go)}</div>${hero}</div>`,bold:`<div class="w"><div class="t">${txt(go)}</div>${hero}</div>`,night:`${hero}<div class="w"><div>${txt(go)}</div></div>`}[s.concept];
  const nav=[...s.blocks.filter(x=>x!=='about').slice(0,4).map(x=>UI[x]),...Array.from({length:Math.min(Number(s.page)||0,2)},(_,i)=>UI.page+' '+(i+1))];
  // 맨 아래의 가게 정보와 손님 연락 단추 - 신청 화면의 큰 시안에만
  const info=(s.foot||[]).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const call=s.edit?(s.call||[]).map(x=>`<span>${esc(x)}</span>`).join(''):'';
  b.classList.toggle('has-fab',!!call);
  const y=scrollY; b.querySelector('#site')?.remove();
  b.insertAdjacentHTML('beforeend',`<div id="site"><header><div class="w"><b>${logoSvg(s.name,s.logo)}</b>${nav.map(n=>`<span>${n}</span>`).join('')}</div></header><section class="hero" data-b="hero">${top}</section>${s.blocks.map((id,i)=>`<section class="${id}${had&&!had.includes(id)?' new':''}" data-b="${id}">${B[id](t,s)}${s.edit?ctl(id,i):''}</section>`).join('')}<footer><div class="w"><b>${esc(s.name)}</b>${info?`<dl>${info}</dl>`:`<br>${UI.foot}`}</div></footer>${call?`<div class="fab">${call}</div>`:''}</div>`);
  scrollTo({top:y,behavior:'instant'});
  had=s.edit?[...s.blocks]:null;
  // 바깥 화면은 두고 시안만 움직임
  const to=focus==='foot'?document.querySelector('footer'):(focus==='hero'||s.blocks.includes(focus))&&document.querySelector(`[data-b="${focus}"]`);
  if(to) scrollTo({top:focus==='hero'?0:to.offsetTop-Math.max(0,(innerHeight-to.offsetHeight)/2),behavior:still()?'instant':'smooth'});
}
addEventListener('click',e=>{
  const s=e.target.closest('[data-b]'), m=e.target.closest('[data-m]');
  document.querySelectorAll('.sel').forEach(x=>x!==s&&x.classList.remove('sel')); s?.classList.add('sel');
  // 단추를 눌러도 글 칸의 커서가 남는 브라우저가 있어 먼저 내려놓음 - 남아 있으면 다시 만들지 않음
  if(m){document.activeElement?.blur?.(); parent.change?.(s.dataset.b,m.dataset.m)}
});
const field=e=>e.target.closest?.('[data-t]');
const lines=k=>k==='title'||k==='about';  // 왼쪽 칸이 여러 줄인 글
const cut=(s,n)=>Array.from(s).slice(0,Math.max(0,n)).join('');
// 붙여 넣기는 글자만, 남은 글자 수까지
addEventListener('paste',e=>{
  const el=field(e); if(!el) return;
  e.preventDefault();
  let text=e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n');
  if(!lines(el.dataset.t)) text=text.replace(/\n+/g,' ');
  text=cut(text,MAX-Array.from(el.innerText).length+Array.from(String(getSelection())).length);
  if(text) document.execCommand('insertText',false,text);
});
// 끌어다 놓기와 굵게 같은 꾸밈은 막음
addEventListener('drop',e=>{if(field(e)) e.preventDefault()});
addEventListener('beforeinput',e=>{if(field(e)&&e.inputType.startsWith('format')) e.preventDefault()});
addEventListener('keydown',e=>{const el=field(e); if(el&&e.key==='Enter'&&!lines(el.dataset.t)) e.preventDefault()});
function sendWord(e){
  const el=field(e); if(!el) return;
  let text=el.innerText.replace(/\u00a0/g,' ').trimEnd();
  if(Array.from(text).length>MAX){
    text=cut(text,MAX);
    // 한글을 조합하는 중에는 화면의 글을 바꾸지 않음
    if(!e.isComposing){el.textContent=text; getSelection().selectAllChildren(el); getSelection().collapseToEnd()}
  }
  parent.typed?.(el.dataset.t,text,basic(cur.trade,el.dataset.t));
}
// 다 지우고 나가면 보기 글을 다시 표시
addEventListener('focusout',e=>{const el=field(e); if(el&&!el.innerText.trim()) el.textContent=basic(cur.trade,el.dataset.t)});
addEventListener('input',sendWord);
addEventListener('compositionend',sendWord);
