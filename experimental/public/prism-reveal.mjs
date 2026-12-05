/**
 * Slice 2 (Part 2) — Interactive 3-Card Reveal Tableau with Prism Hologram Overlay.
 *
 * Renders the 3 chosen cards from the Celestial Sphere face-down with the
 * engraved celestial back. Flipping each card unveils the authentic 1909
 * Rider–Waite–Smith illustration crowned with a tilt- and pointer-reactive
 * multi-layer Prism Hologram + Celestial Filigree finish.
 */
import {BY_ID,commonsThumbnailUrl} from '/src/deck.mjs';
import {paintCelestialBack} from '/src/ritual-world/EngravedBack.mjs';

export const PRISM_STYLES=Object.freeze([
 'prism-aurora',
 'chroma-holo',
 'celestial-gold',
 'moonlit-opal'
]);

let cachedBackUrl=null;
let cachedFiligreeUrl=null;

export function getCardBackDataUrl(){
 if(cachedBackUrl)return cachedBackUrl;
 const c=document.createElement('canvas');c.width=256;c.height=448;
 paintCelestialBack(c.getContext('2d'),0,0,256,448);
 cachedBackUrl=c.toDataURL('image/png');
 return cachedBackUrl;
}

/**
 * Generates a delicate transparent sacred-geometry & starlight micro-engraving
 * tile layered over the prismatic refraction so the authentic 1909 artwork
 * remains crisp underneath while catching shifting holographic light.
 */
export function getFiligreeDataUrl(){
 if(cachedFiligreeUrl)return cachedFiligreeUrl;
 const W=256,H=448,TAU=Math.PI*2;
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d');
 ctx.clearRect(0,0,W,H);

 // Subtle sacred hexagonal lattice
 ctx.strokeStyle='rgba(255,244,214,0.22)';
 ctx.lineWidth=.9;
 const side=52,rowH=side*Math.sqrt(3)/2;
 for(let r=-1;r<=10;r++){
  const y=r*rowH;
  for(let col=-1;col<=6;col++){
   const x=col*side+(r%2?side/2:0);
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+side/2,y+rowH);ctx.lineTo(x+side,y);ctx.stroke();
  }
 }
 // Fine concentric celestial rings at card center
 ctx.strokeStyle='rgba(255,236,190,0.28)';
 ctx.lineWidth=1.0;
 for(const rad of [34,58,86]){ctx.beginPath();ctx.arc(W/2,H/2,rad,0,TAU);ctx.stroke();}

 // Delicate diamond star glints
 ctx.fillStyle='rgba(255,250,235,0.65)';
 for(let i=0;i<22;i++){
  const x=20+(i*67+i*i*19)%216,y=24+(i*83+i*i*11)%400;
  const r=i%4===0?2.1:1.1;
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  if(i%4===0){
   ctx.strokeStyle='rgba(255,248,225,0.45)';ctx.lineWidth=.8;
   ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);ctx.stroke();
  }
 }
 cachedFiligreeUrl=c.toDataURL('image/png');
 return cachedFiligreeUrl;
}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function briefMeaning(card,orientation){
 const raw=orientation==='reversed'?card.reversed:card.upright;
 const clean=String(raw).replace(/\s+/g,' ').trim();
 return clean[0].toUpperCase()+clean.slice(1).replace(/[. ]*$/,'')+'.';
}

/**
 * Installs pointer-reactive 3D tilt & live prismatic light angle updates on
 * every revealed card inside the tableau container (100% CSSOM, CSP-safe).
 */
export function bindPrismTilt(container,reduceMotion=false){
 const backUrl=getCardBackDataUrl();
 const filigreeUrl=getFiligreeDataUrl();
 container.querySelectorAll('.prism-back').forEach(el=>{
  el.style.backgroundImage=`url("${backUrl}")`;
 });
 container.querySelectorAll('.prism-filigree').forEach(el=>{
  el.style.backgroundImage=`url("${filigreeUrl}")`;
 });
 if(reduceMotion)return;
 container.querySelectorAll('.prism-card-btn').forEach(btn=>{
  btn.addEventListener('pointermove',e=>{
   if(!btn.classList.contains('is-revealed'))return;
   const r=btn.getBoundingClientRect();
   const px=Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width)));
   const py=Math.max(0,Math.min(1,(e.clientY-r.top)/Math.max(1,r.height)));
   const rx=((.5-py)*15).toFixed(2)+'deg';
   const ry=((px-.5)*17).toFixed(2)+'deg';
   const angle=(105+(px-.5)*64+(py-.5)*28).toFixed(1)+'deg';
   btn.style.setProperty('--rx',rx);
   btn.style.setProperty('--ry',ry);
   btn.style.setProperty('--mx',(px*100).toFixed(1)+'%');
   btn.style.setProperty('--my',(py*100).toFixed(1)+'%');
   btn.style.setProperty('--angle',angle);
   btn.classList.add('is-tilting');
  });
  btn.addEventListener('pointerleave',()=>{
   btn.style.setProperty('--rx','0deg');
   btn.style.setProperty('--ry','0deg');
   btn.style.setProperty('--mx','50%');
   btn.style.setProperty('--my','35%');
   btn.style.setProperty('--angle','124deg');
   btn.classList.remove('is-tilting');
  });
 });
}

export function renderPrismTableau({picks,revealed,prismStyle,spread,options,locale,t}){
 const roles=spread==='crossroads'?['Path A','Path B','Guidance']:['Past','Present','Future'];
 const allRevealed=revealed.every(Boolean);
 const styleLabel=id=>t('prism_'+id.replace(/-([a-z])/g,(_,c)=>c.toUpperCase()));

 const cardsHtml=picks.map((pick,i)=>{
  const card=BY_ID.get(pick.id);
  const rev=pick.orientation==='reversed';
  const isOpen=revealed[i];
  const roleLabel=t('pos_'+roles[i]);
  const pathSub=spread==='crossroads'&&i<2&&options[i]?options[i]:'';
  const name=locale==='zh'?card.zh:card.name;
  return `<div class="prism-slot ${isOpen?'is-open':''}">
   <div class="prism-role">
    <span class="prism-role-num">0${i+1}</span>
    <span class="prism-role-name">${esc(roleLabel)}</span>
    ${pathSub?`<small class="prism-role-sub">${esc(pathSub)}</small>`:''}
   </div>
   <button type="button" class="prism-card-btn ${isOpen?'is-revealed':''}" data-reveal-index="${i}"
    aria-label="${esc(isOpen?`${roleLabel}: ${name} (${rev?t('reversed'):t('upright')})`:`${t('tapToReveal')} · ${roleLabel}`)}"
    aria-pressed="${isOpen}">
    <span class="prism-card-tilt">
     <span class="prism-card-inner">
      <span class="prism-side prism-back" aria-hidden="true"></span>
      <span class="prism-side prism-front">
       <img class="prism-art ${rev?'is-reversed':''}" src="/assets/rws/${esc(card.id)}.jpg"
        data-fallback="${esc(commonsThumbnailUrl(card))}"
        alt="${esc(card.name)}${rev?', '+esc(t('reversed')):''}" decoding="async"/>
       <span class="prism-holo-layer" aria-hidden="true"></span>
       <span class="prism-filigree" aria-hidden="true"></span>
       <span class="prism-glint" aria-hidden="true"></span>
      </span>
     </span>
    </span>
   </button>
   <div class="prism-meta ${isOpen?'is-visible':''}">
    <strong class="prism-card-name">${esc(name)}</strong>
    <span class="prism-orient ${rev?'is-rev':''}">${esc(rev?t('reversed'):t('upright'))}</span>
    <p class="prism-brief">${esc(briefMeaning(card,pick.orientation))}</p>
   </div>
  </div>`;
 }).join('');

 return `<section class="prism-stage" data-prism="${esc(prismStyle)}" aria-labelledby="prism-title">
  <header class="prism-header">
   <p class="eyebrow"><span aria-hidden="true">✧</span> ${esc(t('revealEyebrow'))} <span aria-hidden="true">✧</span></p>
   <h2 id="prism-title" class="prism-title">${esc(allRevealed?t('revealDoneTitle'):t('revealTitle'))}</h2>
   <p class="prism-sub">${esc(allRevealed?t('revealDoneSub'):t('revealSub'))}</p>
  </header>

  <div class="prism-spread">${cardsHtml}</div>

  <div class="prism-controls">
   <div class="prism-styles" role="group" aria-label="${esc(t('prismStyleLabel'))}">
    <span class="prism-styles-label">${esc(t('prismStyleLabel'))}</span>
    ${PRISM_STYLES.map(id=>`<button type="button" class="prism-chip ${prismStyle===id?'is-active':''}" data-prism-style="${id}" aria-pressed="${prismStyle===id}">${esc(styleLabel(id))}</button>`).join('')}
   </div>
   <div class="prism-actions">
    ${allRevealed
     ?`<button type="button" class="cta-button" data-action="enter-artemis">${esc(t('summonArtemis'))} <span aria-hidden="true">✧</span></button>`
     :`<button type="button" class="cta-button" data-action="reveal-all">${esc(t('revealAll'))} <span aria-hidden="true">✧</span></button>`}
    <button type="button" class="dock-btn is-subtle" data-action="redraw-sphere">${esc(t('redrawCards'))}</button>
   </div>
  </div>
 </section>`;
}
