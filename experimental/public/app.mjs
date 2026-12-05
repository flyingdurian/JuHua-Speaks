import {DECK,BY_ID,shuffleDeck} from '/src/deck.mjs';
import {createVisualSeed} from '/src/ritual-world/OrbitalField.mjs';
import {CanvasOrbit} from '/src/ritual-world/CanvasOrbit.mjs';
import {initCelestialSky} from '/src/ritual-world/CelestialSky.mjs';
import {ExperimentalRitualWorld} from '/ritual-engine-3d.mjs';
import {initVortexAtmosphere} from '/vortex-atmosphere.mjs';
import {mountCelestialSphere} from '/celestial-sphere.mjs';
import {renderPrismTableau,bindPrismTilt} from '/prism-reveal.mjs';
import {STRINGS} from '/i18n.mjs';

const shell=document.getElementById('ritual-shell');
const worldRoot=document.getElementById('world-root');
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
 phase:'landing', // 'landing' | 'shuffle_ritual' | 'deck_formed' | 'sphere_select' | 'prism_reveal' | 'slice2_checkpoint'
 locale:savedLocale==='zh'?'zh':'en',
 question:'',
 spread:'insight',
 lens:'western',
 options:['',''],
 formError:'',
 deckOrder:null,
 sphereInteractive:false,
 picks:[], // [{id, orientation}]
 revealed:[false,false,false],
 prismStyle:'prism-aurora',
 paused:false,
 renderer:'webgl2',
 loadedCards:0,
 failedCards:0,
 ai:null,
 lastBeat:'approach'
};

const t=(key,vars={})=>String(STRINGS[state.locale][key]??STRINGS.en[key]??key).replace(/\{(\w+)\}/g,(_,k)=>vars[k]??'');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const announce=msg=>{live.textContent='';requestAnimationFrame(()=>{live.textContent=msg})};
const spreadRoles=()=>state.spread==='crossroads'?['Path A','Path B','Guidance']:['Past','Present','Future'];

/* ---------- Persistent 3D Cosmos + Slice 1 World ---------- */
initCelestialSky({
 mount:document.getElementById('space-background'),
 starCanvas:document.getElementById('star-canvas'),
 seed:visualSeed,
 reduceMotion:reduceMotion.matches
});

const faceAssetForId=id=>`/assets/rws/${id}.jpg`;
let world=null;
let sphere=null;
const onWorldStatus=evt=>{
 if(Number.isInteger(evt.loaded)&&evt.loaded!==state.loadedCards){
  state.loadedCards=evt.loaded;
  renderStatus();
 }
 if(Number.isInteger(evt.failed))state.failedCards=evt.failed;
};

try{
 world=new ExperimentalRitualWorld({
  mount:worldRoot,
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
   mount:worldRoot,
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

initVortexAtmosphere({
 mount:document.getElementById('ritual-vortex-glow'),
 seed:visualSeed,
 getState:()=>state.phase==='shuffle_ritual'?(world?.getVortexAtmosphere?.()||{intensity:0,canonAge:-1,nebula:0,burst:0}):{intensity:0,canonAge:-1,nebula:0,burst:0},
 reduceMotion:reduceMotion.matches
});

/* ---------- Chrome, Slice Rail & Status ---------- */
function activeSliceNumber(){
 if(['landing','shuffle_ritual','deck_formed'].includes(state.phase))return 1;
 if(['sphere_select','prism_reveal','slice2_checkpoint'].includes(state.phase))return 2;
 return 1;
}

function renderChrome(){
 document.documentElement.lang=state.locale==='zh'?'zh-CN':'en';
 const toggle=document.getElementById('lang-toggle');
 toggle.textContent=t('langToggle');
 toggle.setAttribute('aria-label',t('langToggleLabel'));
 const sliceNum=activeSliceNumber();
 for(let i=1;i<=4;i++){
  const el=document.getElementById(`step-label-${i}`);
  if(el)el.textContent=t(`step${i}`);
  const pill=document.querySelector(`.slice-pill[data-slice="${i}"]`);
  if(pill){
   pill.classList.toggle('is-active',i===sliceNum);
   pill.classList.toggle('is-done',i<sliceNum);
  }
 }
 const pill=document.getElementById('mode-pill');
 if(state.ai!==null){
  pill.hidden=false;
  pill.textContent=state.ai?t('modeAi'):t('modeLocal');
  pill.dataset.mode=state.ai?'ai':'local';
 }
 const inSlice1=sliceNum===1;
 pauseBtn.hidden=!inSlice1;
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

/* ---------- Views: Slice 1 ---------- */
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
   <div class="dock-secondary">
    <button type="button" class="dock-btn" data-action="shuffle-again">${esc(t('shuffleAgainBtn'))} <span aria-hidden="true">↻</span></button>
    <button type="button" class="dock-btn is-subtle" data-action="edit-question">${esc(t('editQuestion'))}</button>
   </div>
  </div>
 </section>`;
}

/* ---------- Views: Slice 2 (Sphere HUD + Prism Reveal + Checkpoint) ---------- */
function viewSphereHud(){
 if(!state.sphereInteractive){
  return `<section class="sphere-hud is-flight" aria-live="polite">
   <div class="ritual-anchor">
    <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('sphereFlightEyebrow'))} <span aria-hidden="true">✧</span></span>
    <h2 class="deck-ready-title">${esc(t('sphereFlightTitle'))}</h2>
   </div>
   <div class="ritual-caption">
    <button type="button" class="skip-link" data-action="skip-flight">${esc(t('skipFlight'))}</button>
   </div>
  </section>`;
 }
 const roles=spreadRoles();
 const count=state.picks.length;
 const ready=count===3;
 const slots=roles.map((role,i)=>{
  const picked=state.picks[i];
  const label=t('pos_'+role);
  return `<div class="sphere-slot ${picked?'is-filled':''}">
   <span class="sphere-slot-box">${picked?'<span class="sphere-slot-seal" aria-hidden="true">✦</span>':`<span class="sphere-slot-num">0${i+1}</span>`}</span>
   <span class="sphere-slot-label">${esc(label)}</span>
   ${picked?`<button type="button" class="slot-remove" data-remove-pick="${i}" aria-label="${esc(t('removeCard'))} ${i+1}">×</button>`:''}
  </div>`;
 }).join('');

 return `<section class="sphere-hud is-interactive" aria-live="polite">
  <div class="ritual-anchor">
   <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('sphereEyebrow'))} <span aria-hidden="true">✧</span></span>
   <h2 class="deck-ready-title">${esc(t('sphereTitle'))}</h2>
   <p class="sphere-hint">${esc(ready?t('sphereReadyHint'):t('sphereHint',{n:count}))}</p>
  </div>
  <div class="sphere-dock">
   <div class="sphere-slots">${slots}</div>
   <div class="sphere-dock-actions">
    ${ready
     ?`<button type="button" class="cta-button" data-action="go-reveal">${esc(t('revealThree'))} <span aria-hidden="true">✧</span></button>`
     :`<button type="button" class="dock-btn" data-action="fate-choose">${esc(t('letFateChoose'))} <span aria-hidden="true">✦</span></button>`}
    <button type="button" class="dock-btn is-subtle" data-action="back-to-deck">${esc(t('backToDeck'))}</button>
   </div>
  </div>
 </section>`;
}

function viewSlice2Checkpoint(){
 const roles=spreadRoles();
 const styleLabel=t('prism_'+state.prismStyle.replace(/-([a-z])/g,(_,c)=>c.toUpperCase()));
 const summaryCards=state.picks.map((p,i)=>{
  const card=BY_ID.get(p.id);
  const rev=p.orientation==='reversed';
  const name=state.locale==='zh'?card.zh:card.name;
  return `<div class="cp-card-item">
   <img src="/assets/rws/${esc(card.id)}.jpg" class="${rev?'is-reversed':''}" alt="${esc(card.name)}"/>
   <span class="cp-role">${esc(t('pos_'+roles[i]))}</span>
   <strong>${esc(name)}</strong>
   <small class="${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</small>
  </div>`;
 }).join('');
 return `<section class="checkpoint-wrap" aria-labelledby="cp2-title">
  <div class="checkpoint-card is-wide">
   <p class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('slice2Eyebrow'))} <span aria-hidden="true">✧</span></p>
   <h2 id="cp2-title" class="checkpoint-title">${esc(t('slice2Title'))}</h2>
   <p class="checkpoint-body">${esc(t('slice2Body'))}</p>
   <div class="cp-cards">${summaryCards}</div>
   <p class="cp-finish-note">${esc(t('prismStyleLabel'))}: <strong>${esc(styleLabel)}</strong></p>
   <div class="checkpoint-actions">
    <button type="button" class="cta-button" data-action="back-to-reveal">${esc(t('slice2BackReveal'))}</button>
    <button type="button" class="ghost-button" data-action="redraw-sphere">${esc(t('slice2Redraw'))}</button>
   </div>
  </div>
 </section>`;
}

function beatTranslationKey(beat){
 const known=['approach','vortex','implosion','detonation','globe','three_piles','pile_shuffle','consolidation'];
 return known.includes(beat)?`beat_${beat}`:'beat_vortex';
}

function render(){
 shell.dataset.phase=state.phase;
 shell.classList.toggle('in-ritual',state.phase==='shuffle_ritual'||state.phase==='deck_formed');
 shell.classList.toggle('in-sphere',state.phase==='sphere_select');
 renderChrome();
 if(state.phase==='prism_reveal'){
  stageUI.innerHTML=renderPrismTableau({
   picks:state.picks,revealed:state.revealed,prismStyle:state.prismStyle,
   spread:state.spread,options:state.options,locale:state.locale,t
  });
  bindPrismTilt(stageUI,reduceMotion.matches);
  return;
 }
 const view={
  landing:viewLanding,
  shuffle_ritual:viewShuffleRitual,
  deck_formed:viewDeckFormed,
  sphere_select:viewSphereHud,
  slice2_checkpoint:viewSlice2Checkpoint
 }[state.phase];
 stageUI.innerHTML=view();
}

/* ---------- Transitions & Actions ---------- */
function syncForm(){
 const q=stageUI.querySelector('#question');if(q)state.question=q.value;
 const a=stageUI.querySelector('#option-a'),b=stageUI.querySelector('#option-b');
 if(a)state.options[0]=a.value;if(b)state.options[1]=b.value;
}

function setSlice1WorldVisible(visible){
 if(!world?.canvas)return;
 world.canvas.hidden=!visible;
 world.setPaused(!visible||state.paused);
}

function disposeSphere(){
 if(!sphere)return;
 sphere.dispose();sphere=null;
}

function beginDivination(){
 syncForm();
 const question=state.question.trim();
 if(question.length<3){state.formError=t('errQuestion');render();stageUI.querySelector('#question')?.focus();return;}
 if(state.spread==='crossroads'&&state.options.some(o=>!o.trim())){state.formError=t('errOptions');render();stageUI.querySelector('#option-a')?.focus();return;}
 state.formError='';
 state.question=question;
 state.options=state.options.map(o=>o.trim());
 state.deckOrder=shuffleDeck(DECK).map(c=>c.id);
 if(state.paused){state.paused=false;world?.setPaused(false);}
 setSlice1WorldVisible(true);
 try{if(world&&world.phase==='landing')world.beginAutoShuffle();}
 catch(err){console.error('Shuffle preflight failed:',err);}
 state.lastBeat='approach';
 state.phase='shuffle_ritual';
 render();
 announce(t('beat_approach'));
}

function triggerShuffleAgain(){
 if(!world||world.phase!=='deck_formed')return;
 if(state.paused){state.paused=false;world.setPaused(false);}
 state.deckOrder=shuffleDeck(DECK).map(c=>c.id);
 try{
  if(typeof world.shuffleAgain==='function')world.shuffleAgain();
  else world.playShuffle('cosmic');
  state.lastBeat='vortex';
  state.phase='shuffle_ritual';
  render();
  announce(t('beat_vortex'));
 }catch(err){console.error('Shuffle again failed:',err);}
}

function skipToDeckFormed(){
 if(!world)return;
 world.setPhase('deck_formed');
 state.phase='deck_formed';
 shell.classList.remove('vacuum-active');
 render();
 announce(t('deckReadyTitle'));
}

function enterCelestialSphere(){
 disposeSphere();
 if(!state.deckOrder)state.deckOrder=shuffleDeck(DECK).map(c=>c.id);
 setSlice1WorldVisible(false);
 shell.classList.remove('vacuum-active');
 state.picks=[];
 state.revealed=[false,false,false];
 state.sphereInteractive=reduceMotion.matches;
 state.phase='sphere_select';
 render();
 try{
  sphere=mountCelestialSphere({
   mount:worldRoot,
   deckIds:state.deckOrder,
   reduceMotion:reduceMotion.matches,
   onStateChange:info=>{
    const changed=info.interactive!==state.sphereInteractive||info.choices.length!==state.picks.length;
    state.sphereInteractive=info.interactive;
    state.picks=info.choices;
    if(changed&&state.phase==='sphere_select')render();
   }
  });
 }catch(err){
  console.error('Celestial sphere mount failed:',err);
  // Graceful fallback: draw 3 from deckOrder and open prism reveal directly
  state.picks=state.deckOrder.slice(0,3).map(id=>({id,orientation:Math.random()<.25?'reversed':'upright'}));
  enterPrismReveal();
 }
}

function backToFormedDeck(){
 disposeSphere();
 setSlice1WorldVisible(true);
 world?.setPhase('deck_formed');
 state.phase='deck_formed';
 render();
}

function enterPrismReveal(){
 if(state.picks.length!==3)return;
 disposeSphere();
 setSlice1WorldVisible(false);
 state.revealed=[false,false,false];
 state.phase='prism_reveal';
 render();
 announce(t('revealTitle'));
}

function revealSingleCard(index){
 if(state.phase!=='prism_reveal'||state.revealed[index])return;
 state.revealed[index]=true;
 const btn=stageUI.querySelector(`.prism-card-btn[data-reveal-index="${index}"]`);
 const slot=btn?.closest('.prism-slot');
 if(btn&&slot){
  btn.classList.add('is-revealed');
  btn.setAttribute('aria-pressed','true');
  slot.classList.add('is-open');
  slot.querySelector('.prism-meta')?.classList.add('is-visible');
 }
 if(state.revealed.every(Boolean)){
  const title=stageUI.querySelector('#prism-title');
  const sub=stageUI.querySelector('.prism-sub');
  if(title)title.textContent=t('revealDoneTitle');
  if(sub)sub.textContent=t('revealDoneSub');
  const revealAllBtn=stageUI.querySelector('[data-action="reveal-all"]');
  if(revealAllBtn){
   revealAllBtn.dataset.action='enter-artemis';
   revealAllBtn.innerHTML=`${esc(t('summonArtemis'))} <span aria-hidden="true">✧</span>`;
  }
  announce(t('revealDoneTitle'));
 }
}

function revealAllCards(){
 const remaining=[0,1,2].filter(i=>!state.revealed[i]);
 remaining.forEach((idx,step)=>{
  setTimeout(()=>revealSingleCard(idx),reduceMotion.matches?0:step*240);
 });
}

function setPrismStyle(style){
 state.prismStyle=style;
 const stage=stageUI.querySelector('.prism-stage');
 if(stage)stage.dataset.prism=style;
 stageUI.querySelectorAll('[data-prism-style]').forEach(btn=>{
  const active=btn.dataset.prismStyle===style;
  btn.classList.toggle('is-active',active);
  btn.setAttribute('aria-pressed',String(active));
 });
}

function returnToLanding(){
 disposeSphere();
 state.phase='landing';
 shell.classList.remove('vacuum-active');
 setSlice1WorldVisible(true);
 if(world){
  if(typeof world.resetToLanding==='function')world.resetToLanding();
  else world.resetGateB?.();
  if(state.paused){state.paused=false;world.setPaused(false);}
 }
 render();
 stageUI.querySelector('#question')?.focus({preventScroll:true});
}

/* ---------- Live Sync with Persistent 3D World ---------- */
function syncWorldLoop(){
 if(world&&state.phase==='shuffle_ritual'){
  const info=world.getShuffleState();
  const atm=world.getVortexAtmosphere?.()||{nebula:0,burst:0};
  shell.classList.toggle('vacuum-active',atm.nebula>.02||atm.burst>.02);
  if(world.phase==='deck_formed'){
   state.phase='deck_formed';
   shell.classList.remove('vacuum-active');
   render();
   announce(t('deckReadyTitle'));
  }else{
   const beat=info.beat;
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
 requestAnimationFrame(syncWorldLoop);
}

/* ---------- Event Delegation ---------- */
stageUI.addEventListener('click',event=>{
 const el=event.target.closest('button');if(!el)return;
 if(el.dataset.spread){syncForm();state.spread=el.dataset.spread;state.formError='';render();return}
 if(el.dataset.lens){syncForm();state.lens=el.dataset.lens;render();return}
 if(el.dataset.example){syncForm();state.question=t('example'+el.dataset.example);state.formError='';render();stageUI.querySelector('#question')?.focus();return}
 if(el.dataset.removePick!==undefined){sphere?.deselectAt(Number(el.dataset.removePick));return}
 if(el.dataset.revealIndex!==undefined){revealSingleCard(Number(el.dataset.revealIndex));return}
 if(el.dataset.prismStyle){setPrismStyle(el.dataset.prismStyle);return}
 switch(el.dataset.action){
  case 'skip-shuffle':skipToDeckFormed();break;
  case 'shuffle-again':triggerShuffleAgain();break;
  case 'enter-sphere':enterCelestialSphere();break;
  case 'skip-flight':sphere?.skipFlight();break;
  case 'fate-choose':sphere?.pickRemaining();break;
  case 'go-reveal':enterPrismReveal();break;
  case 'back-to-deck':backToFormedDeck();break;
  case 'reveal-all':revealAllCards();break;
  case 'redraw-sphere':enterCelestialSphere();break;
  case 'enter-artemis':state.phase='slice2_checkpoint';render();announce(t('slice2Title'));break;
  case 'back-to-reveal':state.phase='prism_reveal';render();break;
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

stageUI.addEventListener('error',event=>{
 const img=event.target;if(!(img instanceof HTMLImageElement))return;
 if(img.dataset.fallback&&!img.dataset.triedFallback){
  img.dataset.triedFallback='1';img.src=img.dataset.fallback;
 }
},true);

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
