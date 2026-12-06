/**
 * Moonlit Lantern (月下灯) — Slices 3 & 4 Divination Table & Reading Console.
 *
 * Full-width moonlit divination table with sleek, high-resolution laid Tarot
 * cards (left · center · right, expanding to 4 with the Guidance Seal), paired
 * with a clean, scannable, non-bloated interactive reading console featuring:
 *  - Artemis as a clear fixed face portrait; chat expressions change only while asking
 *  - Slice 3: Traditional Tarot card lore + 3 keyword chips per card on click
 *  - Slice 4: Interactive tabbed Divination Console (The Weaving | Guidance Seal | Ask Artemis)
 *  - Built-in Speak-to-Me narration control
 */
import {BY_ID,commonsThumbnailUrl} from '/src/deck.mjs';
import {getCardBackDataUrl,getFiligreeDataUrl} from '/prism-reveal.mjs';
import {highlightReading} from '/reading-highlight.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* 512px face crops. The sanctuary badge stays on warm_welcome.
   Ask Artemis swaps these while a question is in flight or just answered. */
const ARTEMIS_FACES=Object.freeze({
 warm_welcome:'/artemis-faces/artemis-face-warm-welcome.webp',
 reading:'/artemis-faces/artemis-face-reading.webp',
 explaining:'/artemis-faces/artemis-face-explaining.webp',
 thinking:'/artemis-faces/artemis-face-thinking.webp',
 reflective:'/artemis-faces/artemis-face-reflective.webp',
 reassuring:'/artemis-faces/artemis-face-reassuring.webp',
 intrigued:'/artemis-faces/artemis-face-intrigued.webp',
 invocation:'/artemis-faces/artemis-face-invocation.webp',
 presenting:'/artemis-faces/artemis-face-presenting.webp',
 confident:'/artemis-faces/artemis-face-confident.webp',
 acknowledgement:'/artemis-faces/artemis-face-acknowledgement.webp',
 surprised_soft:'/artemis-faces/artemis-face-surprised-soft.webp'
});
const FIXED_FACE='warm_welcome';

function faceImg(key,extra=''){
 const src=ARTEMIS_FACES[key]||ARTEMIS_FACES[FIXED_FACE];
 return `<img class="artemis-face ${extra}" src="${esc(src)}" alt="Artemis" width="512" height="512" decoding="async"/>`;
}

const SUIT_META=Object.freeze({
 major:{icon:'✦',en:'Major Arcana',zh:'大阿尔卡那',elemEn:'Spirit · Archetype',elemZh:'灵魂原型'},
 wands:{icon:'🜂',en:'Fire · Wands',zh:'火 · 权杖',elemEn:'Will & Spark',elemZh:'意志与火花'},
 cups:{icon:'🜄',en:'Water · Cups',zh:'水 · 圣杯',elemEn:'Heart & Intuition',elemZh:'情感与直觉'},
 swords:{icon:'🜁',en:'Air · Swords',zh:'风 · 宝剑',elemEn:'Clarity & Truth',elemZh:'思辨与真相'},
 pentacles:{icon:'🜃',en:'Earth · Pentacles',zh:'土 · 星币',elemEn:'Craft & Ground',elemZh:'现实与耕耘'}
});

/* General traditional Tarot archetypes (shown on the Divination Table BEFORE weaving the question) */
const TRADITIONAL_MAJOR=Object.freeze({
 'major-00':{en:['New Leap','Open Curiosity','Unwritten Road'],zh:['轻装起程','赤子好奇','未知新路']},
 'major-01':{en:['Focused Will','Skill in Hand','Manifestation'],zh:['专注意志','四元素齐备','主动显化']},
 'major-02':{en:['Quiet Intuition','Veiled Knowing','Still Water'],zh:['静默直觉','帷幕之秘','深水洞察']},
 'major-03':{en:['Abundance','Creative Bloom','Tenderness'],zh:['丰盛滋养','创造绽放','温柔生长']},
 'major-04':{en:['Clear Structure','Steady Authority','Boundaries'],zh:['稳固格局','清醒边界','秩序担当']},
 'major-05':{en:['Shared Wisdom','Trusted Counsel','Tradition'],zh:['共鸣信念','师承指引','内在准则']},
 'major-06':{en:['Heart Alignment','True Choice','Devotion'],zh:['心意契合','真诚抉择','双向奔赴']},
 'major-07':{en:['Directed Momentum','Self-Mastery','Victory'],zh:['坚定前行','驾驭张力','破局推进']},
 'major-08':{en:['Gentle Courage','Inner Composure','Resilience'],zh:['以柔克刚','沉稳定力','温柔坚韧']},
 'major-09':{en:['Lantern Solitude','Inner Counsel','Honest Pause'],zh:['独处孤灯','向内求索','静观真相']},
 'major-10':{en:['Turning Cycle','Shifting Timing','Destiny'],zh:['周期轮转','时势更迭','命运契机']},
 'major-11':{en:['Clear Balance','Fair Truth','Accountability'],zh:['明镜天平','公正因果','坦诚担当']},
 'major-12':{en:['Fresh Perspective','Willing Pause','Release'],zh:['倒转视角','主动停顿','放下执拗']},
 'major-13':{en:['Clean Threshold','Natural Ending','Renewal'],zh:['旧章落幕','清澄蜕变','破旧迎新']},
 'major-14':{en:['Alchemical Balance','Patient Blending','Harmony'],zh:['从容调和','中道节律','内在平衡']},
 'major-15':{en:['Shadow Mirror','Temptation','Reclaiming Freedom'],zh:['照见执念','松开锁链','重掌自由']},
 'major-16':{en:['Sudden Clarity','Clearing Falsehood','Awakening'],zh:['破壁闪电','清除虚妄','骤然觉醒']},
 'major-17':{en:['Quiet Hope','Starlight Repair','Guiding Vision'],zh:['暗夜星光','温柔疗愈','长远愿景']},
 'major-18':{en:['Moonlit Mystery','Deep Feeling','Unseen Tides'],zh:['月影潜流','深层情绪','穿透迷雾']},
 'major-19':{en:['Radiant Clarity','Warm Vitality','Open Joy'],zh:['晨光朗照','蓬勃生机','坦荡喜悦']},
 'major-20':{en:['Inner Calling','Honest Awakening','Rising'],zh:['灵魂召唤','告别旧我','清醒跃升']},
 'major-21':{en:['Completion','Integration','Wider Horizon'],zh:['圆满合拢','融会贯通','更阔天地']}
});

const RANK_TAGS_EN={
 1:['Fresh Seed','Pure Potential'],2:['Poised Choice','Balance'],3:['Early Bloom','Collaboration'],
 4:['Steady Shelter','Pause'],5:['Honest Friction','Threshold'],6:['Warm Flow','Renewal'],
 7:['Inner Test','Resolve'],8:['Gathering Pace','Craft'],9:['Near Completion','Resilience'],
 10:['Cycle Crest','Culmination'],11:['Curious Signal','New Spark'],12:['Swift Pursuit','Motion'],
 13:['Calm Mastery','Depth'],14:['Commanding Vision','Stewardship']
};
const RANK_TAGS_ZH={
 1:['新生种子','纯粹起点'],2:['平衡抉择','双极对照'],3:['初展生机','携手推进'],
 4:['稳固停泊','蓄力定心'],5:['张力考验','直面真相'],6:['流动承接','温润转机'],
 7:['信念试炼','清醒辨别'],8:['节律加速','专注打磨'],9:['坚韧临门','守成时刻'],
 10:['周期顶点','圆满承重'],11:['新鲜讯息','好奇探索'],12:['热忱奔赴','果敢行动'],
 13:['沉静驾驭','内在成熟'],14:['统领格局','从容担当']
};

export function traditionalCardLore(card,orientation,locale){
 const rev=orientation==='reversed';
 const suit=SUIT_META[card.suit]||SUIT_META.major;
 const majorTags=TRADITIONAL_MAJOR[card.id];
 const keywords=majorTags
  ?(locale==='zh'?majorTags.zh:majorTags.en)
  :[...(locale==='zh'?RANK_TAGS_ZH[card.number]:RANK_TAGS_EN[card.number]),locale==='zh'?suit.elemZh:suit.elemEn];
 const meaning=card[orientation];
 if(locale==='zh'){
  const text=rev
   ?`${card.zh}属于${suit.zh}。在传统塔罗释义中，当它以逆位呈现时，牌面力量并非消失，而是转向内在整理与沉淀——通常指向「${meaning}」，提醒观牌者先觉察潜藏的阻滞或未说出口的心意。`
   :`${card.zh}属于${suit.zh}。在传统塔罗释义中，它正位时清晰展现「${meaning}」的象征力量，代表这股原型能量正处于自然流动、明朗可见的状态。`;
  return {element:`${suit.icon} ${suit.zh}`,keywords,text};
 }
 const text=rev
  ?`In traditional Tarot, ${card.name} (${suit.en}) carries its current inward when reversed — pointing generally to ${meaning}. Rather than a negative omen, a reversal invites quiet reflection on where that energy is paused, delayed, or ready to be loosened.`
  :`In traditional Tarot, ${card.name} (${suit.en}) stands openly upright to symbolize ${meaning}. Its archetype flows directly into view, marking a clear, active theme in this position of the spread.`;
 return {element:`${suit.icon} ${suit.en}`,keywords,text};
}

export function pickAvatarForState({phase,selectedCard,divTab,divFocus,guidanceFanOpen,guidanceLoading,chatLoading,chatMood,picks}){
 if(phase==='artemis_invoking')return 'invocation';
 if(phase==='artemis_reading'){
  const pick=picks[selectedCard];
  if(!pick)return 'warm_welcome';
  return pick.orientation==='reversed'?'reflective':'reading';
 }
 if(guidanceFanOpen)return 'presenting';
 if(guidanceLoading||chatLoading)return 'thinking';
 if(divTab==='ask'&&chatMood&&ARTEMIS_FACES[chatMood])return chatMood;
 if(divTab==='guidance')return 'acknowledgement';
 if(divFocus!=='synthesis'){
  const p=picks[Number(divFocus)];
  return p?.orientation==='reversed'?'reassuring':'explaining';
 }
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

function buildSuggestedFollowups({picks,guidance,locale}){
 const c0=BY_ID.get(picks[0].id),c1=BY_ID.get(picks[1].id),c2=BY_ID.get(picks[2].id);
 const revPick=picks.find(p=>p.orientation==='reversed');
 const revCard=revPick?BY_ID.get(revPick.id):null;
 const n=c=>locale==='zh'?c.zh:c.name;
 if(locale==='zh'){
  return [
   `把${n(c0)}和${n(c2)}连起来看，它们在告诉我什么？`,
   revCard?`为什么${n(revCard)}会以逆位出现？`:`这周我最该留意${n(c1)}的哪一个信号？`,
   guidance?`我该如何把指引牌${n(BY_ID.get(guidance.card.id))}落到日常行动里？`:`面对这个问题，我第一步可以做什么？`
  ];
 }
 return [
  `How do ${n(c0)} and ${n(c2)} connect in my reading?`,
  revCard?`Why did ${n(revCard)} appear reversed here?`:`What sign of ${n(c1)} should I watch for this week?`,
  guidance?`How should I live into ${n(BY_ID.get(guidance.card.id))} as my guidance?`:`What is the wisest first step I can take this week?`
 ];
}

/** Builds clean spoken narration text for the Speak-to-Me button based on current view. */
export function buildNarrationText(ctx){
 const {phase,selectedCard,divTab,divFocus,picks,reading,guidance,locale,spread,t}=ctx;
 const roles=spread==='crossroads'?['Path A','Path B','Guidance']:['Past','Present','Future'];
 if(phase==='artemis_reading'){
  const p=picks[selectedCard];if(!p)return '';
  const card=BY_ID.get(p.id);
  const lore=traditionalCardLore(card,p.orientation,locale);
  const name=locale==='zh'?card.zh:card.name;
  const pos=t('pos_'+roles[selectedCard]);
  const orient=p.orientation==='reversed'?t('reversed'):t('upright');
  return locale==='zh'?`${pos}，${name}，${orient}。${lore.text}`:`${pos}: ${name}, ${orient}. ${lore.text}`;
 }
 if(phase==='artemis_divination'&&reading){
  if(divTab==='guidance'&&guidance){
   const gc=BY_ID.get(guidance.card.id);
   const name=locale==='zh'?gc.zh:gc.name;
   return `${name}. ${guidance.message} ${guidance.blessing}`;
  }
  if(divTab==='weaving'){
   if(divFocus==='synthesis'){
    return `${reading.summary} ${reading.reflection}`;
   }
   const idx=Number(divFocus);
   const card=BY_ID.get(picks[idx].id);
   const name=locale==='zh'?card.zh:card.name;
   const cRead=reading.cards[idx];
   return `${name}. ${cRead.interpretation} ${cRead.evidenceQuestion}`;
  }
 }
 return '';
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
  reading,readingLoading,readingError,selectedCard,
  divTab,divFocus,speaking,speechSupported,
  guidanceFanOpen,guidanceFanIds,guidanceLoading,guidance,
  chatHistory,chatLoading,chatMood,t
 }=ctx;

 const roles=spread==='crossroads'?['Path A','Path B','Guidance']:['Past','Present','Future'];
 const isDivination=phase==='artemis_divination'||phase==='artemis_invoking';
 const isInvoking=phase==='artemis_invoking';
 const readingFocus=phase==='artemis_divination'&&!!reading&&!readingLoading&&!readingError;

 const grail=[];
 const markKeys=[];
 for(const pick of picks){
  const card=BY_ID.get(pick.id);
  if(!card)continue;
  grail.push(card.name,card.zh,card[pick.orientation]);
  markKeys.push(...traditionalCardLore(card,pick.orientation,locale).keywords);
 }
 if(guidance?.card){
  const gc=BY_ID.get(guidance.card.id);
  if(gc)grail.push(gc.name,gc.zh,guidance.card.meaning||gc[guidance.card.orientation]);
 }
 markKeys.push(...(locale==='zh'
  ?['大阿尔卡那','逆位','正位','火','水','风','土']
  :['Major Arcana','reversed','upright','Fire','Water','Air','Earth','clarity','threshold']));
 const hi=text=>highlightReading(text,{
  question,
  phrases:spread==='crossroads'?options:[],
  grail,
  keys:markKeys
 });

 const activeTableIndex=phase==='artemis_reading'
  ?selectedCard
  :(divTab==='weaving'&&divFocus!=='synthesis'?Number(divFocus):-1);

 /* ---------- Full-Width Laid Divination Table (Sleek High-Res Cards) ---------- */
 const tableCards=picks.map((pick,i)=>{
  const card=BY_ID.get(pick.id);
  const rev=pick.orientation==='reversed';
  const focused=activeTableIndex===i;
  const roleLabel=t('pos_'+roles[i]);
  const pathNote=spread==='crossroads'&&i<2&&options[i]?options[i]:'';
  const cardName=locale==='zh'?card.zh:card.name;
  return `<button type="button" class="slab-card ${focused?'is-focused':''}"
   data-table-card="${i}" aria-pressed="${focused}"
   aria-label="${esc(roleLabel)}: ${esc(cardName)} (${esc(rev?t('reversed'):t('upright'))})">
   <span class="slab-position"><b>0${i+1}</b> ${esc(roleLabel)}${pathNote?` · ${esc(pathNote)}`:''}</span>
   <span class="slab-surface">
    <span class="slab-frame">
     <img class="prism-art ${rev?'is-reversed':''}" src="/assets/rws/${esc(card.id)}.jpg"
      data-fallback="${esc(commonsThumbnailUrl(card))}" alt="${esc(card.name)}"/>
     <span class="prism-holo-layer" aria-hidden="true"></span>
     <span class="prism-filigree" aria-hidden="true"></span>
     <span class="prism-glint" aria-hidden="true"></span>
    </span>
    <span class="slab-shadow" aria-hidden="true"></span>
   </span>
   <span class="slab-caption">
    <strong>${esc(cardName)}</strong>
    <em class="${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</em>
   </span>
  </button>`;
 }).join('');

 const guidanceSlab=guidance?(()=>{
  const gc=BY_ID.get(guidance.card.id);
  const rev=guidance.card.orientation==='reversed';
  const gName=locale==='zh'?gc.zh:gc.name;
  const focused=isDivination&&divTab==='guidance';
  return `<button type="button" class="slab-card is-guidance ${focused?'is-focused':''}" data-div-tab="guidance" aria-pressed="${focused}">
   <span class="slab-position"><b>04</b> ${esc(t('guidanceSealTag'))}</span>
   <span class="slab-surface">
    <span class="slab-frame">
     <img class="prism-art ${rev?'is-reversed':''}" src="/assets/rws/${esc(gc.id)}.jpg"
      data-fallback="${esc(commonsThumbnailUrl(gc))}" alt="${esc(gc.name)}"/>
     <span class="prism-holo-layer" aria-hidden="true"></span>
     <span class="prism-filigree" aria-hidden="true"></span>
     <span class="prism-glint" aria-hidden="true"></span>
    </span>
    <span class="slab-shadow" aria-hidden="true"></span>
   </span>
   <span class="slab-caption">
    <strong>${esc(gName)}</strong>
    <em class="${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</em>
   </span>
  </button>`;
 })():'';

 /* ---------- Optional 5-Card Interactive Guidance Fan Directly Over the Table ---------- */
 const fanOverlay=guidanceFanOpen?`<div class="guidance-fan-overlay is-table-overlay" role="dialog" aria-label="${esc(t('guidanceFanTitle'))}">
  <p class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('guidanceFanEyebrow'))} <span aria-hidden="true">✧</span></p>
  <h3 class="fan-title">${esc(t('guidanceFanTitle'))}</h3>
  <div class="guidance-fan">
   ${guidanceFanIds.map((id,idx)=>`<button type="button" class="fan-card" data-guidance-pick="${esc(id)}" aria-label="${esc(t('guidanceFanCard',{n:idx+1}))}">
    <span class="fan-card-back" aria-hidden="true"></span>
   </button>`).join('')}
  </div>
  <button type="button" class="dock-btn is-subtle" data-action="close-guidance-fan">${esc(t('cancel'))}</button>
 </div>`:'';

 /* ---------- Speak-to-Me Control ---------- */
 const speakBtn=speechSupported
  ?`<button type="button" class="speak-btn ${speaking?'is-speaking':''}" data-action="toggle-speak" aria-pressed="${speaking}">
     <span class="speak-bars" aria-hidden="true"><i></i><i></i><i></i></span>
     <span>${esc(speaking?t('stopListening'):t('listenAloud'))}</span>
    </button>`
  :'';

 /* ---------- Bottom Reading Console: Slice 3 (Card Lore) OR Slice 4 (Tabbed Divination) ---------- */
 let consoleHtml='';

 if(isInvoking){
  consoleHtml=`<div class="console-invoking">
   ${faceImg('invocation','is-live')}
   <div class="invoking-copy">
    <p class="eyebrow">${esc(t('weavingEyebrow'))}</p>
    <h3>${esc(t('weavingTitle'))}</h3>
    <p>${esc(t('weavingSub'))}</p>
   </div>
  </div>`;
 }else if(!isDivination){
  /* ===== SLICE 3: Traditional Card Lore Inspector + Weave Divination CTA ===== */
  const idx=Math.max(0,Math.min(2,selectedCard));
  const pick=picks[idx];
  const card=BY_ID.get(pick.id);
  const rev=pick.orientation==='reversed';
  const lore=traditionalCardLore(card,pick.orientation,locale);
  const roleLabel=t('pos_'+roles[idx]);
  const cardName=locale==='zh'?card.zh:card.name;

  consoleHtml=`<div class="lore-console">
   <div class="lore-top-row">
    <div class="speaker-head">
     ${faceImg(FIXED_FACE,'is-fixed')}
     <div>
      <div class="lore-badges">
       <span class="folio-pos-badge">0${idx+1} · ${esc(roleLabel)}</span>
       <span class="prism-orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span>
       <span class="folio-elem-badge">${esc(lore.element)}</span>
      </div>
      <h2 class="console-card-title">${esc(cardName)}</h2>
     </div>
    </div>
    <div class="lore-top-actions">
     ${speakBtn}
    </div>
   </div>

   <div class="lore-keywords">
    ${lore.keywords.map(k=>`<span class="kw-pill">${esc(k)}</span>`).join('')}
   </div>

   <p class="lore-text">${hi(lore.text)}</p>

   <div class="console-footer">
    <div class="console-footer-left">
     <button type="button" class="dock-btn is-subtle" data-action="back-to-prism">← ${esc(t('backToPrism'))}</button>
     <span class="table-tip">${esc(t('tableInspectTip'))}</span>
    </div>
    <button type="button" class="cta-button" data-action="weave-divination">${esc(t('weaveDivinationCta'))} <span aria-hidden="true">✧</span></button>
   </div>
  </div>`;
 }else if(readingLoading){
  consoleHtml=`<div class="console-invoking">
   ${faceImg('thinking','is-live')}
   <div class="invoking-copy">
    <h3>${esc(t('artemisContemplating'))}</h3>
    <p>${esc(t('artemisContemplatingSub'))}</p>
   </div>
  </div>`;
 }else if(readingError||!reading){
  consoleHtml=`<div class="console-invoking">
   <div class="invoking-copy">
    <h3>${esc(t('readingErrorTitle'))}</h3>
    <p>${esc(readingError||'Unable to weave reading.')}</p>
    <button type="button" class="cta-button" data-action="retry-reading">${esc(t('retry'))}</button>
   </div>
  </div>`;
 }else{
  /* ===== SLICE 4: Bite-Sized Interactive Divination Console ===== */
  let tabBody='';

  if(divTab==='weaving'){
   const focusPills=`<div class="focus-pills" role="tablist" aria-label="${esc(t('focusViewLabel'))}">
    <button type="button" class="focus-pill ${divFocus==='synthesis'?'is-active':''}" data-div-focus="synthesis">${esc(t('redThreadPill'))}</button>
    ${picks.map((p,i)=>{
     const c=BY_ID.get(p.id);
     const nm=locale==='zh'?c.zh:c.name;
     return `<button type="button" class="focus-pill ${divFocus===String(i)?'is-active':''}" data-div-focus="${i}">0${i+1} · ${esc(nm)}</button>`;
    }).join('')}
   </div>`;

   if(divFocus==='synthesis'){
    tabBody=`${focusPills}
     <div class="weaving-grid">
      <div class="weaving-main">
       <p class="weaving-lead">${hi(reading.summary)}</p>
       <p class="weaving-mirror">“${hi(reading.reflection)}”</p>
      </div>
      <div class="weaving-lanterns">
       <span class="whisper-label"><span aria-hidden="true">✧</span> ${esc(t('ritualLanternsLabel'))}</span>
       <ul class="ritual-steps">
        ${reading.nextSteps.map((s,idx)=>`<li><b>0${idx+1}</b><span>${hi(s)}</span></li>`).join('')}
       </ul>
      </div>
     </div>`;
   }else{
    const idx=Number(divFocus);
    const p=picks[idx];
    const c=BY_ID.get(p.id);
    const rev=p.orientation==='reversed';
    const cRead=reading.cards[idx];
    const name=locale==='zh'?c.zh:c.name;
    tabBody=`${focusPills}
     <div class="weaving-grid">
      <div class="weaving-main">
       <div class="lore-badges">
        <span class="folio-pos-badge">0${idx+1} · ${esc(t('pos_'+roles[idx]))}</span>
        <span class="prism-orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span>
        <strong class="inline-card-name">${esc(name)}</strong>
       </div>
       <p class="weaving-lead">${hi(cRead.interpretation)}</p>
      </div>
      <div class="weaving-lanterns is-mirror-card">
       <span class="whisper-label"><span aria-hidden="true">☾</span> ${esc(t('mirrorQuestionLabel'))}</span>
       <p class="weaving-mirror">${hi(cRead.evidenceQuestion)}</p>
       <div class="card-step-mini">
        ${idx<2
         ?`<button type="button" class="dock-btn" data-div-focus="${idx+1}">${esc(t('nextCardCta',{pos:t('pos_'+roles[idx+1])}))} →</button>`
         :`<button type="button" class="dock-btn is-gold" data-div-tab="guidance">${esc(t('drawGuidanceBtn'))} ✧</button>`}
       </div>
      </div>
     </div>`;
   }
  }else if(divTab==='guidance'){
   if(guidance){
    const gc=BY_ID.get(guidance.card.id);
    const rev=guidance.card.orientation==='reversed';
    const gName=locale==='zh'?gc.zh:gc.name;
    tabBody=`<div class="guidance-panel is-drawn">
     <div class="guidance-head-line">
      <span class="folio-pos-badge">04 · ${esc(t('guidanceSealTag'))}</span>
      <span class="prism-orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span>
      <strong class="inline-card-name">${esc(gName)}</strong>
     </div>
     <p class="weaving-lead">${hi(guidance.message)}</p>
     <p class="guidance-blessing">“${hi(guidance.blessing)}”</p>
    </div>`;
   }else if(guidanceLoading){
    tabBody=`<div class="guidance-panel"><p class="weaving-lead">${esc(t('guidanceWeaving'))}</p></div>`;
   }else{
    tabBody=`<div class="guidance-panel is-invite">
     <div>
      <h3 class="guidance-invite-h">${esc(t('guidanceInviteTitle'))}</h3>
      <p class="guidance-invite-p">${esc(t('guidanceInviteBody'))}</p>
     </div>
     <button type="button" class="cta-button" data-action="open-guidance-fan" ${guidanceFanOpen?'disabled':''}>${esc(t('drawGuidanceBtn'))} <span aria-hidden="true">✧</span></button>
    </div>`;
   }
  }else{
   /* Ask Artemis Tab */
   const suggestions=buildSuggestedFollowups({picks,guidance,locale});
   const liveMood=chatLoading
    ?'thinking'
    :(chatHistory.findLast?.(turn=>turn.role!=='user')?.mood
      ||[...chatHistory].reverse().find(turn=>turn.role!=='user')?.mood
      ||'intrigued');
   const chatMessages=chatHistory.map(turn=>turn.role==='user'
    ?`<div class="chat-bubble is-user"><p>${esc(turn.text)}</p></div>`
    :`<div class="chat-bubble is-artemis">
       ${faceImg(turn.mood||'explaining','is-chat')}
       <div class="chat-bubble-body">
        <span class="chat-speaker">Artemis</span>
        <p>${hi(turn.text)}</p>
       </div>
      </div>`
   ).join('');
   tabBody=`<div class="ask-panel">
    <div class="ask-live">
     ${faceImg(liveMood,'is-live')}
     <div>
      <span class="speaker-mini-name">Artemis</span>
      <p class="ask-live-note">${esc(t('askLiveNote'))}</p>
     </div>
    </div>
    ${chatHistory.length===0?`<div class="dialogue-chips">
     ${suggestions.map(q=>`<button type="button" class="prompt-chip" data-followup-prompt="${esc(q)}">${esc(q)}</button>`).join('')}
    </div>`:''}
    ${chatMessages||chatLoading?`<div class="dialogue-thread" id="dialogue-thread">${chatMessages}${chatLoading?`<div class="chat-bubble is-artemis is-typing">${faceImg('thinking','is-chat')}<div class="chat-bubble-body"><span class="chat-speaker">Artemis</span><p>${esc(t('artemisThinking'))}</p></div></div>`:''}</div>`:''}
    <form id="followup-form" class="followup-form">
     <label class="sr-only" for="followup-input">${esc(t('askArtemisPlaceholder'))}</label>
     <input id="followup-input" maxlength="500" autocomplete="off" placeholder="${esc(t('askArtemisPlaceholder'))}" ${chatLoading?'disabled':''}/>
     <button type="submit" class="dock-btn is-gold" ${chatLoading?'disabled':''}>${esc(t('send'))} ✧</button>
    </form>
   </div>`;
  }

  consoleHtml=`<div class="div-console">
   <div class="div-console-bar">
    <div class="speaker-mini">
     ${faceImg(FIXED_FACE,'is-fixed')}
     <span class="speaker-mini-name">Artemis</span>
    </div>
    <nav class="div-tabs" role="tablist" aria-label="${esc(t('divinationTabsLabel'))}">
     <button type="button" class="div-tab ${divTab==='weaving'?'is-active':''}" data-div-tab="weaving">✧ ${esc(t('tabWeaving'))}</button>
     <button type="button" class="div-tab ${divTab==='guidance'?'is-active':''} ${!guidance?'has-pulse':''}" data-div-tab="guidance">✦ ${esc(t('tabGuidance'))}</button>
     <button type="button" class="div-tab ${divTab==='ask'?'is-active':''}" data-div-tab="ask">☾ ${esc(t('tabAsk'))}</button>
    </nav>
    <div class="div-bar-right">
     ${divTab!=='ask'?speakBtn:''}
    </div>
   </div>

   <div class="div-console-body">${tabBody}</div>

   <div class="console-footer">
    <button type="button" class="dock-btn is-subtle" data-action="revisit-cards">← ${esc(t('revisitTableLore'))}</button>
    <button type="button" class="dock-btn" data-action="new-reading">${esc(t('newReading'))} <span aria-hidden="true">✧</span></button>
   </div>
  </div>`;
 }

 return `<section class="divination-sanctuary ${isDivination?'is-divination':''}" data-prism="${esc(prismStyle)}" aria-label="${esc(t('artemisChamberLabel'))}">
  <img class="chamber-bg" src="/assets/artemis/bg_artemis_reading_stage_main.webp" alt="" aria-hidden="true"/>
  <img class="chamber-fx chamber-gold" src="/assets/artemis/fx_artemis_particles_gold.webp" alt="" aria-hidden="true"/>
  <img class="chamber-fx chamber-violet" src="/assets/artemis/fx_artemis_particles_violet.webp" alt="" aria-hidden="true"/>

  <div class="sanctuary-layout ${readingFocus?'is-scroll-reading':''}">
   ${readingFocus?'<div class="table-chapter">':''}
   <header class="focus-question-head">
    <span class="eyebrow"><span aria-hidden="true">✧</span> ${esc(isDivination?t('divinationEyebrow'):t('tableEyebrow'))} <span aria-hidden="true">✧</span></span>
    <h1 class="focus-question-title">“${esc(question)}”</h1>
   </header>

   <div class="divination-table-stage">
    <div class="table-altar-cloth" aria-hidden="true">
     <img class="table-altar-glow" src="/assets/artemis/fx_card_spread_glow.webp" alt=""/>
    </div>
    <div class="laid-spread ${guidance?'has-four':''}">${tableCards}${guidanceSlab}</div>
    ${fanOverlay}
   </div>
   ${readingFocus?`<button type="button" class="scroll-reading-cue" data-action="focus-reading"><span>${esc(t('scrollForReading'))}</span><i aria-hidden="true"></i></button></div>`:''}

   <section class="reading-console ${readingFocus?'is-chapter':''}" aria-live="polite">
    ${consoleHtml}
   </section>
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
