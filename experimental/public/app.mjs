import {DECK,BY_ID,shuffleDeck,drawOrientation,localCardUrl,commonsThumbnailUrl} from '/src/deck.mjs';
import {STRINGS} from '/i18n.mjs';

const app=document.getElementById('app');
const live=document.getElementById('live');
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const savedLocale=(()=>{try{return localStorage.getItem('juhua.locale')}catch{return null}})();

const state={
 stage:'ask',locale:savedLocale==='zh'?'zh':'en',
 question:'',spread:'insight',lens:'western',options:['',''],formError:'',
 deck:[],picks:[],
 reading:null,notice:null,loading:false,readingError:'',
 chat:[],chatBusy:false,chatError:'',
 ai:null,timers:new Set()
};

const t=(key,vars={})=>String(STRINGS[state.locale][key]??STRINGS.en[key]??key).replace(/\{(\w+)\}/g,(_,k)=>vars[k]??'');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const positions=()=>state.spread==='crossroads'?['Path A','Path B','Guidance']:['Past','Present','Future'];
const cardName=card=>state.locale==='zh'?card.zh:card.name;
const announce=msg=>{live.textContent='';requestAnimationFrame(()=>{live.textContent=msg})};
function later(fn,ms){const id=setTimeout(()=>{state.timers.delete(id);fn()},ms);state.timers.add(id);return id}
function clearTimers(){for(const id of state.timers)clearTimeout(id);state.timers.clear()}

function go(stage){clearTimers();state.stage=stage;render();window.scrollTo({top:0,behavior:reduceMotion.matches?'auto':'smooth'})}

function renderChrome(){
 document.documentElement.lang=state.locale==='zh'?'zh-CN':'en';
 const toggle=document.getElementById('lang-toggle');
 toggle.textContent=t('langToggle');toggle.setAttribute('aria-label',t('langToggleLabel'));
 document.getElementById('footer-note').textContent=t('footer');
 const pill=document.getElementById('mode-pill');
 if(state.ai!==null){pill.hidden=false;pill.textContent=state.ai?t('modeAi'):t('modeLocal');pill.dataset.mode=state.ai?'ai':'local'}
}

function render(){
 renderChrome();
 app.dataset.stage=state.stage;
 const view={ask:viewAsk,shuffle:viewShuffle,pick:viewPick,reading:viewReading}[state.stage];
 app.innerHTML=view();
 after[state.stage]?.();
 app.querySelector('[data-focus]')?.focus({preventScroll:true});
}

/* ---------- Ask ---------- */
function viewAsk(){
 const spreadButton=(id,label)=>`<button type="button" class="seg ${state.spread===id?'is-active':''}" data-spread="${id}" aria-pressed="${state.spread===id}">${esc(label)}</button>`;
 const lensButton=(id,label)=>`<button type="button" class="chip ${state.lens===id?'is-active':''}" data-lens="${id}" aria-pressed="${state.lens===id}">${esc(label)}</button>`;
 return `<section class="panel ask" aria-labelledby="ask-title">
  <p class="eyebrow">${esc(t('askEyebrow'))}</p>
  <h1 id="ask-title" tabindex="-1" data-focus>${esc(t('askTitle'))}</h1>
  <p class="lead">${esc(t('askLead'))}</p>
  <form id="ask-form" novalidate>
   <label class="field-label" for="question">${esc(t('questionLabel'))}</label>
   <textarea id="question" rows="3" maxlength="600" placeholder="${esc(t('questionPlaceholder'))}">${esc(state.question)}</textarea>
   <div class="examples"><span>${esc(t('examples'))}</span>${[1,2,3].map(n=>`<button type="button" class="example" data-example="${n}">${esc(t('example'+n))}</button>`).join('')}</div>
   <div class="field-row">
    <div class="field"><span class="field-label" id="spread-label">${esc(t('spreadLabel'))}</span>
     <div class="segmented" role="group" aria-labelledby="spread-label">${spreadButton('insight',t('spreadInsight'))}${spreadButton('crossroads',t('spreadCrossroads'))}</div></div>
    <div class="field"><span class="field-label" id="lens-label">${esc(t('lensLabel'))}</span>
     <div class="chips" role="group" aria-labelledby="lens-label">${lensButton('western',t('lensWestern'))}${lensButton('chinese',t('lensChinese'))}${lensButton('universal',t('lensUniversal'))}</div></div>
   </div>
   ${state.spread==='crossroads'?`<div class="options">
    <label><span class="field-label">${esc(t('optionA'))}</span><input id="option-a" maxlength="160" value="${esc(state.options[0])}" placeholder="${esc(t('optionAPlaceholder'))}"/></label>
    <label><span class="field-label">${esc(t('optionB'))}</span><input id="option-b" maxlength="160" value="${esc(state.options[1])}" placeholder="${esc(t('optionBPlaceholder'))}"/></label>
   </div>`:''}
   ${state.formError?`<p class="form-error" role="alert">${esc(state.formError)}</p>`:''}
   <button type="submit" class="primary-button">${esc(t('begin'))} <span aria-hidden="true">✦</span></button>
  </form>
 </section>`;
}
function syncForm(){
 const q=app.querySelector('#question');if(q)state.question=q.value;
 const a=app.querySelector('#option-a'),b=app.querySelector('#option-b');
 if(a)state.options[0]=a.value;if(b)state.options[1]=b.value;
}
function submitAsk(){
 syncForm();
 const question=state.question.trim();
 if(question.length<3){state.formError=t('errQuestion');render();app.querySelector('#question')?.focus();return}
 if(state.spread==='crossroads'&&state.options.some(o=>!o.trim())){state.formError=t('errOptions');render();app.querySelector('#option-a')?.focus();return}
 state.formError='';state.question=question;state.dealt=false;
 state.deck=shuffleDeck(DECK);state.picks=[];state.reading=null;state.notice=null;state.readingError='';state.chat=[];state.chatError='';
 go('shuffle');
}

/* ---------- Shuffle ---------- */
function viewShuffle(){
 return `<section class="panel center shuffle" aria-labelledby="shuffle-title">
  <div class="shuffle-stack" aria-hidden="true">${Array.from({length:7},(_,i)=>`<span class="card-back shuffle-card" data-i="${i}"></span>`).join('')}</div>
  <h1 id="shuffle-title" tabindex="-1" data-focus>${esc(t('shuffleTitle'))}</h1>
  <p class="lead">${esc(t('shuffleLead'))}</p>
 </section>`;
}

/* ---------- Pick ---------- */
function viewPick(){
 const roles=positions();
 const slots=roles.map((role,i)=>{
  const pick=state.picks[i];
  return `<li class="slot ${pick?'is-filled':''}"><span class="slot-label">${esc(t('pos_'+role))}</span>
   <span class="slot-box">${pick?'<span class="card-back slot-card"></span>':''}</span></li>`;
 }).join('');
 const picked=new Set(state.picks.map(p=>p.id));
 const fan=state.deck.map((card,i)=>`<button type="button" class="fan-card card-back ${picked.has(card.id)?'is-picked':''}" data-index="${i}"
   aria-label="${esc(t('cardFaceDown',{n:i+1}))}" ${picked.has(card.id)||state.picks.length>=3?'disabled':''}></button>`).join('');
 const done=state.picks.length===3;
 return `<section class="panel pick" aria-labelledby="pick-title">
  <div class="pick-head">
   <h1 id="pick-title" tabindex="-1" data-focus>${esc(t('pickTitle'))}</h1>
   <p class="lead">${esc(t('pickLead'))}</p>
  </div>
  <ol class="slots" aria-label="${esc(t('pickedCount',{n:state.picks.length}))}">${slots}</ol>
  <div class="pick-actions">
   <span class="count">${esc(t('pickedCount',{n:state.picks.length}))}</span>
   ${state.picks.length?`<button type="button" class="ghost-button" data-action="undo">${esc(t('undo'))}</button>`:''}
   ${done?`<button type="button" class="primary-button" data-action="reveal">${esc(t('reveal'))} <span aria-hidden="true">✦</span></button>`
    :`<button type="button" class="ghost-button" data-action="pick-for-me">${esc(t('pickForMe'))}</button>`}
  </div>
  <div class="fan ${state.dealt?'is-dealt':''}" role="group" aria-label="${esc(t('pickTitle'))}">${fan}</div>
 </section>`;
}
function pickCard(index){
 if(state.picks.length>=3)return;
 const card=state.deck[index];
 if(!card||state.picks.some(p=>p.id===card.id))return;
 state.picks.push({id:card.id,orientation:drawOrientation()});
 state.dealt=true;
 announce(t('pickedCount',{n:state.picks.length}));
 const scrollX=app.querySelector('.fan')?.scrollLeft||0;
 render();
 const fan=app.querySelector('.fan');if(fan)fan.scrollLeft=scrollX;
 if(state.picks.length===3)app.querySelector('[data-action="reveal"]')?.focus({preventScroll:true});
}
function pickForMe(){
 const taken=new Set(state.picks.map(p=>p.id));
 const pool=state.deck.map((c,i)=>i).filter(i=>!taken.has(state.deck[i].id));
 const remaining=shuffleDeck(pool).slice(0,3-state.picks.length);
 for(const i of remaining)state.picks.push({id:state.deck[i].id,orientation:drawOrientation()});
 announce(t('pickedCount',{n:state.picks.length}));
 render();
 app.querySelector('[data-action="reveal"]')?.focus({preventScroll:true});
}

/* ---------- Reading ---------- */
function cardMarkup(pick,i){
 const card=BY_ID.get(pick.id);
 const reversed=pick.orientation==='reversed';
 return `<figure class="tarot ${reversed?'is-reversed':''}" data-card="${i}">
  <div class="tarot-inner">
   <div class="card-back tarot-back" aria-hidden="true"></div>
   <div class="tarot-face">
    <img src="${esc(localCardUrl(card))}" data-fallback="${esc(commonsThumbnailUrl(card))}" alt="${esc(card.name)}${reversed?', '+esc(t('reversed')):''}" loading="eager" decoding="async"/>
    <span class="art-missing" hidden>${esc(t('artUnavailable'))}</span>
   </div>
  </div>
  <figcaption><span class="pos">${esc(t('pos_'+positions()[i]))}</span><strong>${esc(cardName(card))}</strong>
   <span class="orient ${reversed?'is-rev':''}">${esc(reversed?t('reversed'):t('upright'))}</span></figcaption>
 </figure>`;
}
function readingBody(){
 return {question:state.question,options:state.spread==='crossroads'?state.options.map(o=>o.trim()):['',''],
  spread:state.spread,lens:state.lens,locale:state.locale,deckId:'rws',picks:state.picks.map(p=>({id:p.id,orientation:p.orientation}))};
}
function viewReadingMain(){
 const r=state.reading;
 const roles=positions();
 const noticeKey=state.notice==='ai-unavailable'?'noticeAiUnavailable':state.notice==='rate-limited'?'noticeRateLimited':(r&&r.mode==='local'&&state.ai===false?'noticeLocal':null);
 if(state.loading){
  return `<div class="loading" role="status"><span class="orb" aria-hidden="true"></span><p>${esc(t('loading'))}</p>
   <div class="skeleton"><i></i><i></i><i></i><i></i></div></div>`;
 }
 if(state.readingError){
  return `<div class="error-box" role="alert"><p>${esc(state.readingError)}</p><button type="button" class="primary-button" data-action="retry">${esc(t('retry'))}</button></div>`;
 }
 if(!r)return '';
 const settled=state.settled;state.settled=true;
 return `<article class="reading-body ${settled?'is-settled':''}">
   <div class="reading-meta"><span class="badge" data-mode="${r.mode}">${esc(r.mode==='ai'?t('readingAi'):t('readingLocal'))}</span>
    <button type="button" class="ghost-button small" data-action="copy">${esc(t('copy'))}</button></div>
   ${noticeKey?`<p class="notice">${esc(t(noticeKey))}</p>`:''}
   <section class="block summary"><h2>${esc(t('summaryTitle'))}</h2><p>${esc(r.summary)}</p></section>
   ${r.cards.map((c,i)=>{
    const card=BY_ID.get(c.id),pick=state.picks[i],rev=pick.orientation==='reversed';
    return `<section class="block card-block">
     <header><span class="pos">${esc(t('pos_'+roles[i]))}</span><h3>${esc(cardName(card))}</h3><span class="orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span></header>
     <p>${esc(c.interpretation)}</p>
     <p class="evidence"><span>${esc(t('reflect'))}</span>${esc(c.evidenceQuestion)}</p>
    </section>`;
   }).join('')}
   <section class="block"><h2>${esc(t('reflectionTitle'))}</h2><p>${esc(r.reflection)}</p></section>
   <section class="block"><h2>${esc(t('nextStepsTitle'))}</h2><ol class="steps">${r.nextSteps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></section>
   ${viewChat()}
  </article>`;
}
function viewReading(){
 return `<section class="reading" aria-labelledby="reading-title">
  <aside class="reading-side">
   <p class="eyebrow">${esc(t('readingEyebrow'))}</p>
   <h1 id="reading-title" tabindex="-1" data-focus class="question-recap"><span>${esc(t('readingQuestion'))}</span>${esc(state.question)}</h1>
   ${state.spread==='crossroads'?`<p class="paths"><span>A</span>${esc(state.options[0])}<span>B</span>${esc(state.options[1])}</p>`:''}
   <div class="spread">${state.picks.map(cardMarkup).join('')}</div>
   <div class="side-actions">
    <button type="button" class="ghost-button" data-action="new">${esc(t('newReading'))}</button>
   </div>
  </aside>
  <div class="reading-main">${viewReadingMain()}</div>
 </section>`;
}
function viewChat(){
 const turns=state.chat.map(m=>`<div class="bubble ${m.role}"><span class="who">${esc(m.role==='user'?t('you'):t('artemis'))}</span><p>${esc(m.text)}</p></div>`).join('');
 return `<section class="block chat" aria-labelledby="chat-title">
  <h2 id="chat-title">${esc(t('chatTitle'))}</h2><p class="muted">${esc(t('chatLead'))}</p>
  ${state.chat.length?'':`<div class="suggestions">${[1,2,3].map(n=>`<button type="button" class="chip" data-suggest="${n}">${esc(t('chatSuggest'+n))}</button>`).join('')}</div>`}
  <div class="chat-log" role="log" aria-live="polite">${turns}${state.chatBusy?`<div class="bubble assistant is-typing"><span class="who">${esc(t('artemis'))}</span><p>${esc(t('thinking'))}</p></div>`:''}</div>
  ${state.chatError?`<p class="form-error" role="alert">${esc(state.chatError)}</p>`:''}
  <form id="chat-form" class="chat-form">
   <label class="sr-only" for="chat-input">${esc(t('chatTitle'))}</label>
   <input id="chat-input" maxlength="500" autocomplete="off" placeholder="${esc(t('chatPlaceholder'))}" ${state.chatBusy||state.chat.length>=12?'disabled':''}/>
   <button type="submit" class="primary-button small" ${state.chatBusy||state.chat.length>=12?'disabled':''}>${esc(t('send'))}</button>
  </form>
 </section>`;
}

async function postJson(url,data){
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(body.error||'Request failed');
 return body;
}
function renderMain(){
 const main=app.querySelector('.reading-main');
 if(main)main.innerHTML=viewReadingMain();else render();
}
async function requestReading(){
 state.loading=true;state.readingError='';
 if(state.stage==='reading')renderMain();
 try{
  const data=await postJson('/api/reading',readingBody());
  if(state.stage!=='reading')return;
  state.reading=data.reading;state.notice=data.notice||null;
 }catch{
  state.readingError=t('errReading');
 }finally{
  state.loading=false;
  if(state.stage==='reading'){renderMain();announce(state.reading?t('summaryTitle'):t('errReading'))}
 }
}
async function sendChat(message){
 const text=message.trim();
 if(text.length<2||state.chatBusy||state.chat.length>=12)return;
 const history=state.chat.slice();
 state.chat.push({role:'user',text});state.chatBusy=true;state.chatError='';renderMain();scrollChat();
 try{
  const data=await postJson('/api/followup',{request:readingBody(),history,message:text});
  state.chat.push({role:'assistant',text:data.answer});
 }catch{
  state.chat.pop();state.chatError=t('errChat');
 }finally{
  state.chatBusy=false;renderMain();scrollChat();app.querySelector('#chat-input')?.focus({preventScroll:true});
 }
}
function scrollChat(){app.querySelector('.chat-form')?.scrollIntoView({block:'nearest',behavior:reduceMotion.matches?'auto':'smooth'})}
function copyReading(button){
 const r=state.reading;if(!r)return;
 const roles=positions();
 const lines=[`${t('readingQuestion')}: ${state.question}`,'',r.summary,'',
  ...r.cards.flatMap((c,i)=>{const card=BY_ID.get(c.id),rev=state.picks[i].orientation==='reversed';
   return [`${t('pos_'+roles[i])} — ${cardName(card)} (${rev?t('reversed'):t('upright')})`,c.interpretation,`${t('reflect')}: ${c.evidenceQuestion}`,''];}),
  r.reflection,'',...r.nextSteps.map((s,i)=>`${i+1}. ${s}`)];
 navigator.clipboard?.writeText(lines.join('\n')).then(()=>{button.textContent=t('copied');later(()=>{if(button.isConnected)button.textContent=t('copy')},1600)}).catch(()=>{});
}

/* ---------- Post-render hooks ---------- */
const after={
 shuffle(){later(()=>go('pick'),reduceMotion.matches?350:2100)},
 pick(){
  if(!state.dealt)later(()=>{state.dealt=true;app.querySelector('.fan')?.classList.add('is-dealt')},1400);
  const fan=app.querySelector('.fan');
  fan.style.setProperty('--n',state.deck.length);
  fan.querySelectorAll('.fan-card').forEach((el,i)=>el.style.setProperty('--i',i));
 },
 reading(){
  const cards=[...app.querySelectorAll('.tarot')];
  if(state.revealed||reduceMotion.matches){cards.forEach(c=>c.classList.add('is-revealed'));return}
  state.revealed=true;
  cards.forEach((c,i)=>later(()=>c.classList.add('is-revealed'),350+i*480));
 }
};

/* ---------- Events ---------- */
app.addEventListener('click',event=>{
 const el=event.target.closest('button');if(!el)return;
 if(el.dataset.spread){syncForm();state.spread=el.dataset.spread;state.formError='';render();return}
 if(el.dataset.lens){syncForm();state.lens=el.dataset.lens;render();return}
 if(el.dataset.example){state.question=t('example'+el.dataset.example);state.formError='';render();app.querySelector('#question')?.focus();return}
 if(el.dataset.index){pickCard(Number(el.dataset.index));return}
 if(el.dataset.suggest){sendChat(t('chatSuggest'+el.dataset.suggest));return}
 switch(el.dataset.action){
  case 'undo':state.picks.pop();state.dealt=true;render();break;
  case 'pick-for-me':state.dealt=true;pickForMe();break;
  case 'reveal':state.revealed=false;state.settled=false;state.loading=true;go('reading');requestReading();break;
  case 'retry':requestReading();break;
  case 'new':state.picks=[];state.reading=null;state.chat=[];go('ask');break;
  case 'copy':copyReading(el);break;
 }
});
app.addEventListener('submit',event=>{
 event.preventDefault();
 if(event.target.id==='ask-form')submitAsk();
 if(event.target.id==='chat-form'){const input=app.querySelector('#chat-input');const v=input?.value||'';if(input)input.value='';sendChat(v)}
});
app.addEventListener('keydown',event=>{
 if(event.target.id==='question'&&event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();submitAsk()}
});
app.addEventListener('error',event=>{
 const img=event.target;if(!(img instanceof HTMLImageElement))return;
 if(img.dataset.fallback&&!img.dataset.triedFallback){img.dataset.triedFallback='1';img.src=img.dataset.fallback;return}
 img.hidden=true;img.nextElementSibling?.removeAttribute('hidden');
},true);
document.getElementById('lang-toggle').addEventListener('click',()=>{
 syncForm();state.locale=state.locale==='en'?'zh':'en';
 try{localStorage.setItem('juhua.locale',state.locale)}catch{}
 render();
 if(state.stage==='reading'&&state.reading&&!state.loading){state.settled=false;requestReading()}
});

render();
fetch('/api/health').then(r=>r.json()).then(h=>{state.ai=Boolean(h.ai);renderChrome()}).catch(()=>{});
