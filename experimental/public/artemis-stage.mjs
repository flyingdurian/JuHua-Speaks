/**
 * Slices 3 & 4 — Artemis's Moonlit Reading Sanctuary.
 *
 * Brings together:
 *  - Transition portal (bg_artemis_transition_gate.webp)
 *  - Artemis's moonlit terrace chamber (bg_artemis_reading_stage_main.webp)
 *  - Dynamic cross-fading Artemis expression portraits across all 16 assets
 *  - Sacred amethyst tabletop holding the exact 3 chosen RWS cards (plus
 *    optional 4th Guidance Seal) wearing the user's chosen Prism Hologram finish
 *  - Slice 3: Ceremonial card-by-card reading with elemental/arcana sigils &
 *    mirror questions
 *  - Slice 4: Grand Divination synthesis, interactive 5-card Guidance draw fan,
 *    and follow-up conversation with Artemis
 */
import {BY_ID,commonsThumbnailUrl} from '/src/deck.mjs';
import {getCardBackDataUrl,getFiligreeDataUrl} from '/prism-reveal.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const ARTEMIS_PORTRAITS=Object.freeze({
 warm_welcome:'/assets/artemis/artemis_warm_welcome.webp',
 welcoming_gesture:'/assets/artemis/artemis_welcoming_gesture.webp',
 reading:'/assets/artemis/artemis_reading.webp',
 explaining:'/assets/artemis/artemis_explaining.webp',
 thinking:'/assets/artemis/artemis_thinking.webp',
 reflective:'/assets/artemis/artemis_reflective.webp',
 reassuring:'/assets/artemis/artemis_reassuring.webp',
 intrigued:'/assets/artemis/artemis_intrigued.webp',
 invocation:'/assets/artemis/artemis_invocation.webp',
 presenting:'/assets/artemis/artemis_presenting.webp',
 confident:'/assets/artemis/artemis_confident.webp',
 acknowledgement:'/assets/artemis/artemis_acknowledgement.webp',
 surprised_soft:'/assets/artemis/artemis_surprised_soft.webp',
 focused:'/assets/artemis/artemis_focused.webp'
});

const SUIT_META=Object.freeze({
 major:{icon:'✦',en:'Major Arcana',zh:'大阿尔卡那'},
 wands:{icon:'🜂',en:'Fire · Wands',zh:'火 · 权杖'},
 cups:{icon:'🜄',en:'Water · Cups',zh:'水 · 圣杯'},
 swords:{icon:'🜁',en:'Air · Swords',zh:'风 · 宝剑'},
 pentacles:{icon:'🜃',en:'Earth · Pentacles',zh:'土 · 星币'}
});

export function pickPortraitForState({phase,chapter,picks,guidanceFanOpen,guidanceLoading,chatLoading,chatMood}){
 if(phase==='artemis_invoking')return 'invocation';
 if(phase==='artemis_reading'){
  if(chapter===-1)return 'warm_welcome';
  const pick=picks[chapter];
  const card=pick?BY_ID.get(pick.id):null;
  const rev=pick?.orientation==='reversed';
  if(chapter===0)return card?.suit==='major'?'intrigued':'reading';
  if(chapter===1)return rev?'thinking':'explaining';
  return rev?'reassuring':'reflective';
 }
 // Slice 4: Divination + Guidance + Follow-up
 if(guidanceFanOpen)return 'presenting';
 if(guidanceLoading||chatLoading)return 'thinking';
 if(chatMood&&ARTEMIS_PORTRAITS[chatMood])return chatMood;
 return 'confident';
}

export function inferReplyMood(text=''){
 const s=String(text).toLowerCase();
 if(/gentle|breathe|soften|kindness|never a bad omen|温柔|不必急|松一口气|绝不是凶兆/.test(s))return 'reassuring';
 if(/surpris|unexpected|turn|shift|转折|意外/.test(s))return 'surprised_soft';
 if(/step|action|choose|clarity|lantern|行动|清晰|一步/.test(s))return 'confident';
 if(/question|mirror|reflect|sit with|思考|明镜|觉察/.test(s))return 'reflective';
 return 'explaining';
}

function cardElementLabel(card,locale){
 const m=SUIT_META[card?.suit||'major']||SUIT_META.major;
 return `${m.icon} ${locale==='zh'?m.zh:m.en}`;
}

function spreadWeatherSummary(picks,locale){
 const cards=picks.map(p=>BY_ID.get(p.id)).filter(Boolean);
 const majors=cards.filter(c=>c.suit==='major').length;
 const revs=picks.filter(p=>p.orientation==='reversed').length;
 if(locale==='zh'){
  const bits=[];
  if(majors>0)bits.push(`${majors} 张大阿尔卡那`);
  if(revs>0)bits.push(`${revs} 张逆位牌`);
  if(!bits.length)bits.push('三张正位小阿尔卡那');
  return bits.join(' · ');
 }
 const bits=[];
 if(majors>0)bits.push(`${majors} Major Arcana`);
 if(revs>0)bits.push(`${revs} Reversed`);
 if(!bits.length)bits.push('All Upright · Minor Arcana');
 return bits.join(' · ');
}

function buildSuggestedFollowups({picks,guidance,locale}){
 const c0=BY_ID.get(picks[0].id),c1=BY_ID.get(picks[1].id),c2=BY_ID.get(picks[2].id);
 const revPick=picks.find(p=>p.orientation==='reversed');
 const revCard=revPick?BY_ID.get(revPick.id):null;
 const n=c=>locale==='zh'?c.zh:c.name;
 if(locale==='zh'){
  const list=[
   `把${n(c0)}和${n(c2)}连起来看，它们在告诉我什么？`,
   revCard?`为什么${n(revCard)}会以逆位出现？`:`这周我最该留意${n(c1)}的哪一个信号？`,
   guidance?`我该如何把指引牌${n(BY_ID.get(guidance.card.id))}落到日常行动里？`:`面对这个问题，我第一步可以做什么？`
  ];
  return list;
 }
 return [
  `How do ${n(c0)} and ${n(c2)} connect in my reading?`,
  revCard?`Why did ${n(revCard)} appear reversed here?`:`What sign of ${n(c1)} should I watch for this week?`,
  guidance?`How should I live into ${n(BY_ID.get(guidance.card.id))} as my guidance?`:`What is the wisest first step I can take this week?`
 ];
}

export function renderArtemisPortal({question,t}){
 return `<section class="artemis-portal" role="status" aria-live="polite">
  <img class="portal-bg" src="/assets/artemis/bg_artemis_transition_gate.webp" alt="" aria-hidden="true"/>
  <img class="portal-fx portal-sigils" src="/assets/artemis/fx_artemis_sigils_soft.webp" alt="" aria-hidden="true"/>
  <img class="portal-fx portal-particles" src="/assets/artemis/fx_artemis_particles_gold.webp" alt="" aria-hidden="true"/>
  <div class="portal-copy">
   <p class="eyebrow"><span aria-hidden="true">☾</span> ${esc(t('portalEyebrow'))} <span aria-hidden="true">☾</span></p>
   <h2 class="portal-title">${esc(t('portalTitle'))}</h2>
   <p class="portal-question">“${esc(question)}”</p>
  </div>
 </section>`;
}

export function renderArtemisChamber(ctx){
 const {
  phase,question,spread,options,locale,picks,prismStyle,
  reading,readingLoading,readingError,chapter,
  guidanceFanOpen,guidanceFanIds,guidanceLoading,guidance,
  chatHistory,chatLoading,chatMood,t
 }=ctx;

 const roles=spread==='crossroads'?['Path A','Path B','Guidance']:['Past','Present','Future'];
 const portraitKey=pickPortraitForState({phase,chapter,picks,guidanceFanOpen,guidanceLoading,chatLoading,chatMood});
 const portraitSrc=ARTEMIS_PORTRAITS[portraitKey]||ARTEMIS_PORTRAITS.warm_welcome;
 const isDivination=phase==='artemis_divination'||phase==='artemis_invoking';
 const isInvoking=phase==='artemis_invoking';

 /* ---------- Tabletop Cards (3 spread + optional 4th Guidance Seal) ---------- */
 const tableCards=picks.map((pick,i)=>{
  const card=BY_ID.get(pick.id);
  const rev=pick.orientation==='reversed';
  const focused=phase==='artemis_reading'&&chapter===i;
  const muted=phase==='artemis_reading'&&chapter>=0&&chapter!==i;
  const roleLabel=t('pos_'+roles[i]);
  const cardName=locale==='zh'?card.zh:card.name;
  return `<button type="button" class="table-card ${focused?'is-active':''} ${muted?'is-dimmed':''}"
   data-artemis-card="${i}" aria-pressed="${focused}"
   aria-label="${esc(roleLabel)}: ${esc(cardName)} (${esc(rev?t('reversed'):t('upright'))})">
   <span class="table-card-frame">
    <img class="prism-art ${rev?'is-reversed':''}" src="/assets/rws/${esc(card.id)}.jpg"
     data-fallback="${esc(commonsThumbnailUrl(card))}" alt="${esc(card.name)}"/>
    <span class="prism-holo-layer" aria-hidden="true"></span>
    <span class="prism-filigree" aria-hidden="true"></span>
    <span class="prism-glint" aria-hidden="true"></span>
   </span>
   <span class="table-card-tag">${esc(roleLabel)}</span>
   <span class="table-card-name">${esc(cardName)}</span>
  </button>`;
 }).join('');

 const guidanceTableCard=guidance?(()=>{
  const gc=BY_ID.get(guidance.card.id);
  const rev=guidance.card.orientation==='reversed';
  const gName=locale==='zh'?gc.zh:gc.name;
  return `<div class="table-card is-guidance is-active">
   <span class="table-card-frame">
    <img class="prism-art ${rev?'is-reversed':''}" src="/assets/rws/${esc(gc.id)}.jpg"
     data-fallback="${esc(commonsThumbnailUrl(gc))}" alt="${esc(gc.name)}"/>
    <span class="prism-holo-layer" aria-hidden="true"></span>
    <span class="prism-filigree" aria-hidden="true"></span>
    <span class="prism-glint" aria-hidden="true"></span>
   </span>
   <span class="table-card-tag">${esc(t('guidanceSealTag'))}</span>
   <span class="table-card-name">${esc(gName)}</span>
  </div>`;
 })():'';

 /* ---------- Optional 5-Card Interactive Guidance Draw Fan ---------- */
 const fanOverlay=guidanceFanOpen?`<div class="guidance-fan-overlay" role="dialog" aria-label="${esc(t('guidanceFanTitle'))}">
  <p class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('guidanceFanEyebrow'))} <span aria-hidden="true">✧</span></p>
  <h3 class="fan-title">${esc(t('guidanceFanTitle'))}</h3>
  <div class="guidance-fan">
   ${guidanceFanIds.map((id,idx)=>`<button type="button" class="fan-card" data-guidance-pick="${esc(id)}" aria-label="${esc(t('guidanceFanCard',{n:idx+1}))}">
    <span class="fan-card-back" aria-hidden="true"></span>
    <span class="fan-card-glow" aria-hidden="true"></span>
   </button>`).join('')}
  </div>
  <button type="button" class="dock-btn is-subtle" data-action="close-guidance-fan">${esc(t('cancel'))}</button>
 </div>`:'';

 /* ---------- Right Folio: Slice 3 (Card-by-Card) OR Slice 4 (Divination + Guidance + Chat) ---------- */
 let folioHtml='';
 if(readingLoading){
  folioHtml=`<div class="folio-loading">
   <span class="loading-moon" aria-hidden="true">☾</span>
   <h3>${esc(t('artemisContemplating'))}</h3>
   <p>${esc(t('artemisContemplatingSub'))}</p>
  </div>`;
 }else if(readingError){
  folioHtml=`<div class="folio-loading">
   <h3>${esc(t('readingErrorTitle'))}</h3>
   <p>${esc(readingError)}</p>
   <button type="button" class="cta-button" data-action="retry-reading">${esc(t('retry'))}</button>
  </div>`;
 }else if(isInvoking){
  folioHtml=`<div class="folio-loading is-invoking">
   <span class="loading-moon" aria-hidden="true">✧</span>
   <p class="eyebrow">${esc(t('weavingEyebrow'))}</p>
   <h3>${esc(t('weavingTitle'))}</h3>
   <p>${esc(t('weavingSub'))}</p>
  </div>`;
 }else if(!isDivination){
  /* ===== SLICE 3: Ceremonial Card-by-Card Reading ===== */
  const steps=[
   {ch:-1,label:t('chapterIntro')},
   {ch:0,label:'I · '+t('pos_'+roles[0])},
   {ch:1,label:'II · '+t('pos_'+roles[1])},
   {ch:2,label:'III · '+t('pos_'+roles[2])}
  ];
  const stepNav=`<nav class="chapter-rail" aria-label="${esc(t('readingChaptersLabel'))}">
   ${steps.map(s=>`<button type="button" class="ch-pill ${chapter===s.ch?'is-active':''} ${chapter>s.ch?'is-seen':''}" data-chapter="${s.ch}">${esc(s.label)}</button>`).join('')}
  </nav>`;

  if(chapter===-1){
   const weather=spreadWeatherSummary(picks,locale);
   const firstCard=BY_ID.get(picks[0].id);
   const firstName=locale==='zh'?firstCard.zh:firstCard.name;
   folioHtml=`${stepNav}
    <div class="folio-body is-intro">
     <p class="folio-kicker"><span aria-hidden="true">☾</span> ${esc(t('artemisReaderTag'))} · ${esc(weather)}</p>
     <h2 class="folio-title">${esc(t('artemisWelcomeTitle'))}</h2>
     <p class="folio-speech">${esc(t('artemisWelcomeBody',{question}))}</p>
     <div class="folio-whisper-box">
      <span class="whisper-label">${esc(t('spreadWeatherLabel'))}</span>
      <p>${esc(t('artemisWelcomeNote'))}</p>
     </div>
    </div>
    <div class="folio-footer">
     <button type="button" class="dock-btn is-subtle" data-action="back-to-prism">${esc(t('backToPrism'))}</button>
     <button type="button" class="cta-button" data-action="chapter-next">${esc(t('beginCardOne',{card:firstName}))} <span aria-hidden="true">✧</span></button>
    </div>`;
  }else{
   const pick=picks[chapter];
   const card=BY_ID.get(pick.id);
   const rev=pick.orientation==='reversed';
   const roleLabel=t('pos_'+roles[chapter]);
   const pathDetail=spread==='crossroads'&&chapter<2&&options[chapter]?` · ${options[chapter]}`:'';
   const cardName=locale==='zh'?card.zh:card.name;
   const cardReading=reading.cards[chapter];
   const nextLabel=chapter<2
    ?t('nextCardCta',{pos:t('pos_'+roles[chapter+1])})
    :t('weaveDivinationCta');

   folioHtml=`${stepNav}
    <div class="folio-body is-card">
     <div class="folio-badges">
      <span class="folio-pos-badge">0${chapter+1} · ${esc(roleLabel)}${esc(pathDetail)}</span>
      <span class="prism-orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span>
      <span class="folio-elem-badge">${esc(cardElementLabel(card,locale))}</span>
     </div>
     <h2 class="folio-title">${esc(cardName)}</h2>
     <p class="folio-speech">${esc(cardReading.interpretation)}</p>
     <div class="folio-whisper-box is-mirror">
      <span class="whisper-label"><span aria-hidden="true">☾</span> ${esc(t('mirrorQuestionLabel'))}</span>
      <p>${esc(cardReading.evidenceQuestion)}</p>
     </div>
    </div>
    <div class="folio-footer">
     <button type="button" class="dock-btn" data-action="chapter-prev">← ${esc(t('prevChapter'))}</button>
     <button type="button" class="cta-button" data-action="chapter-next">${esc(nextLabel)} <span aria-hidden="true">✧</span></button>
    </div>`;
  }
 }else{
  /* ===== SLICE 4: Grand Divination + 4th Guidance Seal + Follow-Up Dialogue ===== */
  const suggestions=buildSuggestedFollowups({picks,guidance,locale});
  const guidanceBlock=guidance
   ?(()=>{
     const gc=BY_ID.get(guidance.card.id);
     const rev=guidance.card.orientation==='reversed';
     const gName=locale==='zh'?gc.zh:gc.name;
     return `<div class="div-section is-guidance-revealed">
      <div class="div-sec-head">
       <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('guidanceRevealedEyebrow'))}</span>
       <span class="prism-orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span>
      </div>
      <div class="guidance-card-row">
       <div class="guidance-mini-card">
        <img class="prism-art ${rev?'is-reversed':''}" src="/assets/rws/${esc(gc.id)}.jpg" data-fallback="${esc(commonsThumbnailUrl(gc))}" alt="${esc(gc.name)}"/>
       </div>
       <div class="guidance-copy">
        <h3 class="guidance-name">${esc(gName)} <small>${esc(cardElementLabel(gc,locale))}</small></h3>
        <p class="div-text">${esc(guidance.message)}</p>
       </div>
      </div>
      <p class="guidance-blessing">“${esc(guidance.blessing)}”</p>
     </div>`;
    })()
   :guidanceLoading
   ?`<div class="div-section is-guidance-invite"><p class="div-text">${esc(t('guidanceWeaving'))}</p></div>`
   :`<div class="div-section is-guidance-invite">
     <div class="guidance-invite-copy">
      <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('guidanceInviteEyebrow'))}</span>
      <h3>${esc(t('guidanceInviteTitle'))}</h3>
      <p>${esc(t('guidanceInviteBody'))}</p>
     </div>
     <button type="button" class="cta-button" data-action="open-guidance-fan" ${guidanceFanOpen?'disabled':''}>${esc(t('drawGuidanceBtn'))} <span aria-hidden="true">✧</span></button>
    </div>`;

  const chatMessages=chatHistory.map(turn=>turn.role==='user'
   ?`<div class="chat-bubble is-user"><p>${esc(turn.text)}</p></div>`
   :`<div class="chat-bubble is-artemis">
      <img class="chat-avatar" src="${esc(ARTEMIS_PORTRAITS[turn.mood||'explaining'])}" alt="Artemis"/>
      <div class="chat-bubble-body">
       <span class="chat-speaker">Artemis</span>
       <p>${esc(turn.text)}</p>
      </div>
     </div>`
  ).join('');

  folioHtml=`<div class="divination-scroll">
   <div class="div-section is-synthesis">
    <span class="eyebrow"><span aria-hidden="true">☾</span> ${esc(t('divinationEyebrow'))}</span>
    <h2 class="folio-title">${esc(t('divinationTitle'))}</h2>
    <p class="folio-speech">${esc(reading.summary)}</p>
   </div>

   <div class="div-section is-mirror-panel">
    <span class="whisper-label"><span aria-hidden="true">✧</span> ${esc(t('artemisMirrorLabel'))}</span>
    <p class="div-mirror-text">${esc(reading.reflection)}</p>
    <ul class="ritual-steps">
     ${reading.nextSteps.map((s,idx)=>`<li><b>0${idx+1}</b><span>${esc(s)}</span></li>`).join('')}
    </ul>
   </div>

   ${guidanceBlock}

   <div class="div-section is-dialogue">
    <span class="eyebrow"><span aria-hidden="true">☾</span> ${esc(t('askArtemisEyebrow'))}</span>
    <p class="dialogue-lead">${esc(t('askArtemisLead'))}</p>
    ${chatHistory.length===0?`<div class="dialogue-chips">
     ${suggestions.map(q=>`<button type="button" class="prompt-chip" data-followup-prompt="${esc(q)}">${esc(q)}</button>`).join('')}
    </div>`:''}
    ${chatMessages?`<div class="dialogue-thread" id="dialogue-thread">${chatMessages}${chatLoading?`<div class="chat-bubble is-artemis is-typing"><img class="chat-avatar" src="${esc(ARTEMIS_PORTRAITS.thinking)}" alt=""/><div class="chat-bubble-body"><span class="chat-speaker">Artemis</span><p>${esc(t('artemisThinking'))}</p></div></div>`:''}</div>`:(chatLoading?`<div class="dialogue-thread"><div class="chat-bubble is-artemis is-typing"><img class="chat-avatar" src="${esc(ARTEMIS_PORTRAITS.thinking)}" alt=""/><div class="chat-bubble-body"><span class="chat-speaker">Artemis</span><p>${esc(t('artemisThinking'))}</p></div></div></div>`:'')}
    <form id="followup-form" class="followup-form">
     <label class="sr-only" for="followup-input">${esc(t('askArtemisPlaceholder'))}</label>
     <input id="followup-input" maxlength="500" autocomplete="off" placeholder="${esc(t('askArtemisPlaceholder'))}" ${chatLoading?'disabled':''}/>
     <button type="submit" class="dock-btn is-gold" ${chatLoading?'disabled':''}>${esc(t('send'))} ✧</button>
    </form>
   </div>
  </div>
  <div class="folio-footer">
   <button type="button" class="dock-btn is-subtle" data-action="revisit-cards">← ${esc(t('revisitCards'))}</button>
   <button type="button" class="dock-btn" data-action="new-reading">${esc(t('newReading'))} <span aria-hidden="true">✧</span></button>
  </div>`;
 }

 return `<section class="artemis-chamber ${isDivination?'is-divination':''}" data-prism="${esc(prismStyle)}" aria-label="${esc(t('artemisChamberLabel'))}">
  <img class="chamber-bg" src="/assets/artemis/bg_artemis_reading_stage_main.webp" alt="" aria-hidden="true"/>
  <img class="chamber-fx chamber-sigils" src="/assets/artemis/fx_artemis_sigils_soft.webp" alt="" aria-hidden="true"/>
  <img class="chamber-fx chamber-gold" src="/assets/artemis/fx_artemis_particles_gold.webp" alt="" aria-hidden="true"/>
  <img class="chamber-fx chamber-violet" src="/assets/artemis/fx_artemis_particles_violet.webp" alt="" aria-hidden="true"/>

  <div class="chamber-grid">
   <div class="chamber-stage">
    <div class="artemis-figure">
     <img class="artemis-halo" src="/assets/artemis/fx_artemis_halo_ring.webp" alt="" aria-hidden="true"/>
     <img class="artemis-glow" src="/assets/artemis/fx_reading_glow_base.webp" alt="" aria-hidden="true"/>
     <img class="artemis-portrait" src="${esc(portraitSrc)}" alt="Artemis" decoding="async"/>
    </div>
    <div class="amethyst-table">
     <img class="table-glow" src="/assets/artemis/fx_card_spread_glow.webp" alt="" aria-hidden="true"/>
     <div class="table-spread ${guidance?'has-four':''}">${tableCards}${guidanceTableCard}</div>
    </div>
    ${fanOverlay}
   </div>

   <aside class="chamber-folio" aria-live="polite">
    <div class="folio-question-bar">
     <span class="fq-label">${esc(t('yourQuestionLabel'))}</span>
     <p class="fq-text">“${esc(question)}”</p>
    </div>
    ${folioHtml}
   </aside>
  </div>
 </section>`;
}

export function hydrateArtemisAssets(container){
 const filigreeUrl=getFiligreeDataUrl();
 container.querySelectorAll('.prism-filigree').forEach(el=>{
  el.style.backgroundImage=`url("${filigreeUrl}")`;
 });
 const backUrl=getCardBackDataUrl();
 container.querySelectorAll('.fan-card-back').forEach(el=>{
  el.style.backgroundImage=`url("${backUrl}")`;
 });
}
