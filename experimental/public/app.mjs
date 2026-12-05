import {DECK,shuffleDeck} from '/src/deck.mjs';
import {createVisualSeed} from '/src/ritual-world/OrbitalField.mjs';
import {RitualWorld} from '/src/ritual-world/RitualWorld.mjs';
import {CanvasOrbit} from '/src/ritual-world/CanvasOrbit.mjs';
import {toCanonicalAge} from '/src/ritual-world/ReferenceRitual.mjs';
import {initCelestialSky} from '/src/ritual-world/CelestialSky.mjs';
import {initFlowMist} from '/flow-mist.mjs';
import {STRINGS} from '/i18n.mjs';

const shell=document.getElementById('ritual-shell');
const stageUI=document.getElementById('stage-ui');
const live=document.getElementById('live');
const deckStatusEl=document.getElementById('deck-status');
const pauseBtn=document.getElementById('pause-world');
const replayBtn=document.getElementById('replay-entrance');
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const savedLocale=(()=>{try{return localStorage.getItem('juhua.locale')}catch{return null}})();

const visualSeed=createVisualSeed();
let entranceMode=visualSeed%2?'inside-out':'outside-in';

const state={
 phase:'landing', // 'landing' | 'shuffle_ritual' | 'deck_formed' | 'slice1_checkpoint'
 locale:savedLocale==='zh'?'zh':'en',
 question:'',
 spread:'insight',
 lens:'western',
 options:['',''],
 formError:'',
 deckOrder:null,
 paused:false,
 renderer:'webgl2',
 loadedCards:0,
 failedCards:0,
 ai:null,
 lastBeat:'',
 lastWorldPhase:'landing'
};

const t=(key,vars={})=>String(STRINGS[state.locale][key]??STRINGS.en[key]??key).replace(/\{(\w+)\}/g,(_,k)=>vars[k]??'');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const announce=msg=>{live.textContent='';requestAnimationFrame(()=>{live.textContent=msg})};

/* ---------- Persistent 3D Cosmos (CelestialSky + RitualWorld + FlowMist) ---------- */
initCelestialSky({
 mount:document.getElementById('space-background'),
 starCanvas:document.getElementById('star-canvas'),
 seed:visualSeed,
 reduceMotion:reduceMotion.matches
});

const faceAssetForId=id=>`/assets/rws/${id}.jpg`;
let world=null;
const onWorldStatus=evt=>{
 if(Number.isInteger(evt.loaded)&&evt.loaded!==state.loadedCards){
  state.loadedCards=evt.loaded;
  renderStatus();
 }
 if(Number.isInteger(evt.failed))state.failedCards=evt.failed;
};

try{
 world=new RitualWorld({
  mount:document.getElementById('world-root'),
  cards:DECK,
  faceAssetForId,
  visualSeed,
  entranceMode,
  onStatus:onWorldStatus
 });
}catch(err){
 console.warn('WebGL2 unavailable; falling back to Canvas2D perspective orbit:',err.message);
 state.renderer='canvas2d';
 try{
  world=new CanvasOrbit({
   mount:document.getElementById('world-root'),
   cards:DECK,
   faceAssetForId,
   visualSeed,
   entranceMode,
   onStatus:onWorldStatus
  });
 }catch(inner){
  console.error('3D card renderer unavailable:',inner);
 }
}

initFlowMist({
 mount:document.getElementById('ritual-vortex-glow'),
 seed:visualSeed,
 getAge:()=>world?.phase==='shuffle_ritual'&&world.shuffleStyle==='auto'?toCanonicalAge(world.getShuffleState().age):-1,
 reduceMotion:reduceMotion.matches
});

/* ---------- Chrome & Status ---------- */
function renderChrome(){
 document.documentElement.lang=state.locale==='zh'?'zh-CN':'en';
 const toggle=document.getElementById('lang-toggle');
 toggle.textContent=t('langToggle');
 toggle.setAttribute('aria-label',t('langToggleLabel'));
 for(let i=1;i<=4;i++){
  const el=document.getElementById(`step-label-${i}`);
  if(el)el.textContent=t(`step${i}`);
 }
 const pill=document.getElementById('mode-pill');
 if(state.ai!==null){
  pill.hidden=false;
  pill.textContent=state.ai?t('modeAi'):t('modeLocal');
  pill.dataset.mode=state.ai?'ai':'local';
 }
 pauseBtn.textContent=state.paused?t('resume'):t('pause');
 pauseBtn.setAttribute('aria-pressed',String(state.paused));
 replayBtn.textContent=t('replayEntrance');
 replayBtn.hidden=state.phase!=='landing';
 renderStatus();
}

function renderStatus(){
 const loaded=Math.min(78,state.loadedCards);
 const suffix=state.renderer==='canvas2d'?` · ${t('statusFallback')}`:'';
 deckStatusEl.textContent=t('statusLoaded',{n:loaded})+suffix;
 deckStatusEl.dataset.ready=loaded>=78?'true':'false';
}

/* ---------- Views ---------- */
function viewLanding(){
 const seg=(id,label)=>`<button type="button" class="seg ${state.spread===id?'is-active':''}" data-spread="${id}" aria-pressed="${state.spread===id}">${esc(label)}</button>`;
 const chip=(id,label)=>`<button type="button" class="chip ${state.lens===id?'is-active':''}" data-lens="${id}" aria-pressed="${state.lens===id}">${esc(label)}</button>`;
 return `<section class="sanctuary" aria-labelledby="ask-title">
  <p class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('askEyebrow'))} <span aria-hidden="true">✧</span></p>
  <h1 id="ask-title" class="sanctuary-title">${esc(t('askTitleLine1'))}<br/><em>${esc(t('askTitleLine2'))}</em></h1>
  <p class="sanctuary-lead">${esc(t('askLead'))}</p>
  <form id="ask-form" class="sanctuary-card" novalidate>
   <label class="sr-only" for="question">${esc(t('questionLabel'))}</label>
   <textarea id="question" rows="2" maxlength="600" placeholder="${esc(t('questionPlaceholder'))}">${esc(state.question)}</textarea>
   <div class="prompts">
    <span class="prompts-label">${esc(t('examples'))}</span>
    ${[1,2,3].map(n=>`<button type="button" class="prompt-chip" data-example="${n}">${esc(t('example'+n))}</button>`).join('')}
   </div>
   <div class="options-bar">
    <div class="opt-group">
     <span class="opt-label" id="spread-label">${esc(t('spreadLabel'))}</span>
     <div class="segmented" role="group" aria-labelledby="spread-label">
      ${seg('insight',t('spreadInsight'))}${seg('crossroads',t('spreadCrossroads'))}
     </div>
    </div>
    <div class="opt-group">
     <span class="opt-label" id="lens-label">${esc(t('lensLabel'))}</span>
     <div class="chips" role="group" aria-labelledby="lens-label">
      ${chip('western',t('lensWestern'))}${chip('chinese',t('lensChinese'))}${chip('universal',t('lensUniversal'))}
     </div>
    </div>
   </div>
   ${state.spread==='crossroads'?`<div class="paths-grid">
    <label><span class="opt-label">${esc(t('optionA'))}</span><input id="option-a" maxlength="160" value="${esc(state.options[0])}" placeholder="${esc(t('optionAPlaceholder'))}"/></label>
    <label><span class="opt-label">${esc(t('optionB'))}</span><input id="option-b" maxlength="160" value="${esc(state.options[1])}" placeholder="${esc(t('optionBPlaceholder'))}"/></label>
   </div>`:''}
   ${state.formError?`<p class="form-error" role="alert">${esc(state.formError)}</p>`:''}
   <div class="sanctuary-submit">
    <button type="submit" class="cta-button">${esc(t('begin'))} <span aria-hidden="true">✧</span></button>
   </div>
  </form>
 </section>`;
}

function viewShuffleRitual(){
 const beatKey=beatTranslationKey(state.lastBeat);
 return `<section class="ritual-hud" aria-live="polite">
  <div class="ritual-anchor">
   <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('meditateEyebrow'))} <span aria-hidden="true">✧</span></span>
   <p class="anchor-question">“${esc(state.question)}”</p>
  </div>
  <div class="ritual-caption">
   <p id="beat-caption" class="beat-caption">${esc(t(beatKey))}</p>
   <div class="beat-track" aria-hidden="true"><i id="beat-fill"></i></div>
   <button type="button" class="skip-link" data-action="skip-shuffle">${esc(t('skipShuffle'))}</button>
  </div>
 </section>`;
}

function viewDeckFormed(){
 return `<section class="deck-ready-hud" aria-live="polite">
  <div class="ritual-anchor">
   <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('deckReadyEyebrow'))} <span aria-hidden="true">✧</span></span>
   <h2 class="deck-ready-title">${esc(t('deckReadyTitle'))}</h2>
   <p class="anchor-question">“${esc(state.question)}”</p>
  </div>
  <div class="deck-dock">
   <button type="button" class="cta-button" data-action="enter-sphere">${esc(t('enterSphere'))} <span aria-hidden="true">✧</span></button>
   <div class="shuffle-strip" role="group" aria-label="${esc(t('shuffleAgain'))}">
    <span class="strip-label">${esc(t('shuffleAgain'))}</span>
    <div class="strip-buttons">
     <button type="button" class="dock-btn" data-shuffle-style="cosmic">${esc(t('styleCosmic'))}</button>
     <button type="button" class="dock-btn" data-shuffle-style="riffle">${esc(t('styleRiffle'))}</button>
     <button type="button" class="dock-btn" data-shuffle-style="wash">${esc(t('styleWash'))}</button>
     <button type="button" class="dock-btn is-subtle" data-action="edit-question">${esc(t('editQuestion'))}</button>
    </div>
   </div>
  </div>
 </section>`;
}

function viewSlice1Checkpoint(){
 const spreadLabel=state.spread==='crossroads'
  ?`${t('spreadCrossroads')} (${state.options[0]} · ${state.options[1]})`
  :t('spreadInsight');
 const lensLabel=t(state.lens==='chinese'?'lensChinese':state.lens==='universal'?'lensUniversal':'lensWestern');
 return `<section class="checkpoint-wrap" aria-labelledby="cp-title">
  <div class="checkpoint-card">
   <p class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('slice1Eyebrow'))} <span aria-hidden="true">✧</span></p>
   <h2 id="cp-title" class="checkpoint-title">${esc(t('slice1Title'))}</h2>
   <p class="checkpoint-body">${esc(t('slice1Body'))}</p>
   <dl class="checkpoint-meta">
    <div><dt>${esc(t('slice1LockedQuestion'))}</dt><dd>“${esc(state.question)}”</dd></div>
    <div><dt>${esc(t('slice1LockedSpread'))}</dt><dd>${esc(spreadLabel)}</dd></div>
    <div><dt>${esc(t('slice1LockedLens'))}</dt><dd>${esc(lensLabel)}</dd></div>
    <div><dt>${esc(t('slice1LockedDeck'))}</dt><dd>${esc(t('slice1DeckReady'))}</dd></div>
   </dl>
   <div class="checkpoint-actions">
    <button type="button" class="cta-button" data-action="back-to-deck">${esc(t('slice1BackDeck'))}</button>
    <button type="button" class="ghost-button" data-action="edit-question">${esc(t('slice1Restart'))}</button>
   </div>
  </div>
 </section>`;
}

function beatTranslationKey(beat){
 const known=['approach','vortex','implosion','suspension','detonation','globe','dispersal','three_piles','pile_shuffle','consolidation'];
 return known.includes(beat)?`beat_${beat}`:'beat_custom';
}

function render(){
 shell.dataset.phase=state.phase;
 shell.classList.toggle('in-ritual',state.phase==='shuffle_ritual'||state.phase==='deck_formed'||state.phase==='slice1_checkpoint');
 renderChrome();
 const view={
  landing:viewLanding,
  shuffle_ritual:viewShuffleRitual,
  deck_formed:viewDeckFormed,
  slice1_checkpoint:viewSlice1Checkpoint
 }[state.phase];
 stageUI.innerHTML=view();
}

/* ---------- Form & Ritual Actions ---------- */
function syncForm(){
 const q=stageUI.querySelector('#question');if(q)state.question=q.value;
 const a=stageUI.querySelector('#option-a'),b=stageUI.querySelector('#option-b');
 if(a)state.options[0]=a.value;if(b)state.options[1]=b.value;
}

function beginDivination(){
 syncForm();
 const question=state.question.trim();
 if(question.length<3){
  state.formError=t('errQuestion');render();stageUI.querySelector('#question')?.focus();return;
 }
 if(state.spread==='crossroads'&&state.options.some(o=>!o.trim())){
  state.formError=t('errOptions');render();stageUI.querySelector('#option-a')?.focus();return;
 }
 state.formError='';
 state.question=question;
 state.options=state.options.map(o=>o.trim());
 state.deckOrder=shuffleDeck(DECK).map(c=>c.id);
 if(state.paused){state.paused=false;world?.setPaused(false);}
 try{
  if(world&&world.phase==='landing')world.beginAutoShuffle();
 }catch(err){
  console.error('Shuffle preflight failed:',err);
 }
 state.lastBeat='approach';
 state.phase='shuffle_ritual';
 render();
 announce(t('beat_approach'));
}

function replayPhysicalShuffle(style){
 if(!world||world.phase!=='deck_formed')return;
 if(state.paused){state.paused=false;world.setPaused(false);}
 try{
  world.playShuffle(style);
  state.lastBeat='custom';
  state.phase='shuffle_ritual';
  render();
  announce(t('beat_custom'));
 }catch(err){
  console.error('Physical shuffle failed:',err);
 }
}

function skipToDeckFormed(){
 if(!world)return;
 world.setPhase('deck_formed');
 state.phase='deck_formed';
 shell.classList.remove('vacuum-active');
 render();
 announce(t('deckReadyTitle'));
}

function returnToLanding(){
 state.phase='landing';
 shell.classList.remove('vacuum-active');
 if(world){
  world.resetGateB();
  if(state.paused){state.paused=false;world.setPaused(false);}
 }
 render();
 stageUI.querySelector('#question')?.focus({preventScroll:true});
}

/* ---------- Live Sync with Persistent 3D World ---------- */
function syncWorldLoop(){
 if(world){
  const info=world.getShuffleState();
  const isVacuum=world.phase==='shuffle_ritual'&&world.shuffleStyle==='auto'&&['approach','vortex','implosion'].includes(info.beat);
  shell.classList.toggle('vacuum-active',isVacuum);

  if(state.phase==='shuffle_ritual'){
   if(world.phase==='deck_formed'){
    state.phase='deck_formed';
    render();
    announce(t('deckReadyTitle'));
   }else{
    const beat=world.shuffleStyle==='auto'?info.beat:'custom';
    if(beat!==state.lastBeat){
     state.lastBeat=beat;
     const cap=document.getElementById('beat-caption');
     if(cap)cap.textContent=t(beatTranslationKey(beat));
    }
    const fill=document.getElementById('beat-fill');
    if(fill&&info.duration>0){
     const pct=Math.max(0,Math.min(100,(info.age/info.duration)*100));
     fill.style.setProperty('--pct',pct.toFixed(2)+'%');
    }
   }
  }
  state.lastWorldPhase=world.phase;
 }
 requestAnimationFrame(syncWorldLoop);
}

/* ---------- Event Listeners ---------- */
stageUI.addEventListener('click',event=>{
 const el=event.target.closest('button');if(!el)return;
 if(el.dataset.spread){syncForm();state.spread=el.dataset.spread;state.formError='';render();return}
 if(el.dataset.lens){syncForm();state.lens=el.dataset.lens;render();return}
 if(el.dataset.example){syncForm();state.question=t('example'+el.dataset.example);state.formError='';render();stageUI.querySelector('#question')?.focus();return}
 if(el.dataset.shuffleStyle){replayPhysicalShuffle(el.dataset.shuffleStyle);return}
 switch(el.dataset.action){
  case 'skip-shuffle':skipToDeckFormed();break;
  case 'enter-sphere':state.phase='slice1_checkpoint';render();announce(t('slice1Title'));break;
  case 'back-to-deck':state.phase='deck_formed';render();break;
  case 'edit-question':returnToLanding();break;
 }
});

stageUI.addEventListener('submit',event=>{
 event.preventDefault();
 if(event.target.id==='ask-form')beginDivination();
});

stageUI.addEventListener('keydown',event=>{
 if(event.target.id==='question'&&event.key==='Enter'&&(event.metaKey||event.ctrlKey)){
  event.preventDefault();
  beginDivination();
 }
});

document.getElementById('lang-toggle').addEventListener('click',()=>{
 if(state.phase==='landing')syncForm();
 state.locale=state.locale==='en'?'zh':'en';
 try{localStorage.setItem('juhua.locale',state.locale)}catch{}
 render();
});

pauseBtn.addEventListener('click',()=>{
 state.paused=!state.paused;
 world?.setPaused(state.paused);
 renderChrome();
});

replayBtn.addEventListener('click',()=>{
 if(state.phase!=='landing'||!world)return;
 entranceMode=entranceMode==='inside-out'?'outside-in':'inside-out';
 if(state.paused){state.paused=false;world.setPaused(false);}
 world.restartEntrance(entranceMode);
 renderChrome();
});

render();
requestAnimationFrame(syncWorldLoop);
fetch('/api/health').then(r=>r.json()).then(h=>{state.ai=Boolean(h.ai);renderChrome()}).catch(()=>{});
