/**
 * Experimental Slice 1 — cohesive 3D card choreography.
 *
 * Key upgrades over legacy Gate B:
 * 1. True 3D swirling spiral funnel vortex on Begin Divination.
 * 2. Exact C1-continuous settle from 3-pile consolidation into the resting deck
 *    (fixes the negative-denominator bug and 103-degree orientation snap).
 * 3. Seamless "Shuffle Again" loop starting directly from the live resting pose.
 */
import {sampleLandingPose,landingAttitude} from '/src/ritual-world/OrbitalField.mjs';
import {positionOrganicSheet} from '/src/ritual-world/OrganicDeck.mjs';

const N=78,TAU=Math.PI*2,GOLDEN=Math.PI*(3-Math.sqrt(5));
export const PHYSICAL_CARD=Object.freeze({width:1.28,height:2.12,thickness:.0095});

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const smoother=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)};
const mix=(a,b,t)=>a+(b-a)*t;
const vmix=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mag=a=>Math.hypot(a[0],a[1],a[2]);
const norm=a=>{const d=mag(a)||1;return [a[0]/d,a[1]/d,a[2]/d]};
const cross=(a,b)=>[
 a[1]*b[2]-a[2]*b[1],
 a[2]*b[0]-a[0]*b[2],
 a[0]*b[1]-a[1]*b[0]
];
const hash=(i,s=0)=>{
 let x=(Math.imul((i+1)>>>0,0x9e3779b9)^(s>>>0))>>>0;
 x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;
 x=Math.imul(x,0x846ca68b);x^=x>>>16;
 return (x>>>0)/4294967296;
};

function orientedFrom(normal,rightHint=[1,0,0]){
 const n=norm(normal);
 const d=dot(n,rightHint);
 let r=[rightHint[0]-d*n[0],rightHint[1]-d*n[1],rightHint[2]-d*n[2]];
 if(mag(r)<.0002)r=cross([0,1,0],n);
 if(mag(r)<.0002)r=cross([1,0,0],n);
 r=norm(r);
 return {normal:n,right:r,up:norm(cross(n,r)),frontFacingCamera:n[2]>0};
}

function facing(yaw=0,pitch=0,roll=0){
 const n=norm([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]);
 let r=norm(cross([0,1,0],n)),u=norm(cross(n,r));
 if(roll){
  const c=Math.cos(roll),s=Math.sin(roll),a=r,b=u;
  r=norm([a[0]*c+b[0]*s,a[1]*c+b[1]*s,a[2]*c+b[2]*s]);
  u=norm([b[0]*c-a[0]*s,b[1]*c-a[1]*s,b[2]*c-a[2]*s]);
 }
 return {normal:n,right:r,up:u,frontFacingCamera:n[2]>0};
}

function slerp(a,b,t){
 const d=clamp(dot(a,b),-1,1);
 if(d>.9995)return norm(vmix(a,b,t));
 if(d<-.9995){
  let o=cross(a,[0,1,0]);
  if(mag(o)<.01)o=cross(a,[1,0,0]);
  o=norm(o);
  return norm([a[0]*Math.cos(t*Math.PI)+o[0]*Math.sin(t*Math.PI),a[1]*Math.cos(t*Math.PI)+o[1]*Math.sin(t*Math.PI),a[2]*Math.cos(t*Math.PI)+o[2]*Math.sin(t*Math.PI)]);
 }
 const theta=Math.acos(d),ss=Math.sin(theta);
 const w1=Math.sin((1-t)*theta)/ss,w2=Math.sin(t*theta)/ss;
 return norm([a[0]*w1+b[0]*w2,a[1]*w1+b[1]*w2,a[2]*w1+b[2]*w2]);
}

function pose(position,attitude,scale=1){return {position,attitude,scale,visible:true}}

function blend(a,b,t){
 const w=smoother(t);
 return pose(
  vmix(a.position,b.position,w),
  orientedFrom(slerp(a.attitude.normal,b.attitude.normal,w),vmix(a.attitude.right,b.attitude.right,w)),
  mix(a.scale,b.scale,w)
 );
}

/* ---------- Timeline Contracts ---------- */
export const INITIAL_DURATION=10.4;
export const RESHUFFLE_DURATION=5.2;

export const INITIAL_BEATS=Object.freeze([
 {id:'approach',start:0,end:.75},
 {id:'vortex',start:.75,end:4.10},
 {id:'implosion',start:4.10,end:4.85},
 {id:'detonation',start:4.85,end:5.60},
 {id:'globe',start:5.60,end:7.45},
 {id:'three_piles',start:7.45,end:8.35},
 {id:'pile_shuffle',start:8.35,end:9.50},
 {id:'consolidation',start:9.50,end:INITIAL_DURATION}
]);

export const RESHUFFLE_BEATS=Object.freeze([
 {id:'vortex',start:0,end:2.35},
 {id:'three_piles',start:2.35,end:3.15},
 {id:'pile_shuffle',start:3.15,end:4.35},
 {id:'consolidation',start:4.35,end:RESHUFFLE_DURATION}
]);

export function shuffleDuration(style='auto'){
 return style==='again'?RESHUFFLE_DURATION:INITIAL_DURATION;
}

export function shuffleBeat(style,age){
 const list=style==='again'?RESHUFFLE_BEATS:INITIAL_BEATS;
 for(const b of list)if(age<b.end)return b.id;
 return 'deck_formed';
}

/* ---------- Cohesive Resting Deck Pose (Zero-Snap Anchor) ---------- */
const REST_YAW=.56;
const REST_PITCH=-.10;
const REST_CENTER=[0,-.06,-15.5];
const REST_SCALE=1.14;

/**
 * Single source of truth for the formed, resting 78-card deck.
 * At idleAge === 0, sway === 0 so consolidation blends bit-for-bit seamlessly
 * into the exact resting position, orientation, and scale.
 */
export function restingDeckPose(card,idleAge=0){
 const t=Math.max(0,idleAge);
 const sway=1-Math.exp(-t*1.35);
 const yaw=REST_YAW+sway*.095*Math.sin(t*.46);
 const pitch=REST_PITCH+sway*.038*Math.sin(t*.31);
 const roll=sway*.026*Math.sin(t*.39);
 const bobY=sway*.09*Math.sin(t*.72);
 const basis=facing(yaw,pitch,roll);
 const center=[REST_CENTER[0],REST_CENTER[1]+bobY,REST_CENTER[2]];
 return pose(positionOrganicSheet(center,basis,card.orbitSlot),basis,REST_SCALE);
}

/* ---------- True 3D Swirling Cosmic Vortex ---------- */
/**
 * Evaluates a real 3D logarithmic spiral whirlpool pulling all 78 cards
 * inward along 3 sweeping arms toward a glowing central throat.
 */
export function sampleCosmicVortex(card,u,time){
 const k=card.orbitSlot,seed=card.visualSeed>>>0;
 const rnd=n=>hash(k+n,seed);
 const arm=k%3;
 const slotInArm=Math.floor(k/3)/26; // 0..1 along arm
 // Cards continuously travel inward along the spiral arm as u progresses.
 const pull=smoother(clamp(u));
 const sBase=clamp(1-slotInArm*.84-.22*pull+.06*Math.sin(time*1.3+k*.37),.08,1.06);
 const funnelTighten=1-.58*smoother((u-.45)/.55);
 const radius=(1.05+7.85*Math.pow(sBase,.88))*funnelTighten;

 // Accelerating angular spin: inner cards orbit faster (Keplerian whirlpool feel).
 const angularBase=1.4*u+4.6*u*u;
 const kepler=1+(1-sBase)*.85;
 const spiralTwist=sBase*TAU*1.65;
 const theta=arm*(TAU/3)+spiralTwist-angularBase*TAU*.52*kepler+(rnd(7)-.5)*.22;

 // Funnel depth: outer rim closer to camera, inner throat plunges deeper into space.
 const localX=radius*Math.cos(theta);
 const localY=radius*.82*Math.sin(theta);
 const localZ=-10.2-(1-sBase)*13.8-1.4*Math.sin(theta*2+time);

 // Gentle 3D camera tilt so the funnel's depth & spiral arms read unmistakably.
 const tiltX=.28+.06*Math.sin(u*Math.PI);
 const tiltY=-.16*Math.sin(u*Math.PI);
 const pivotZ=localZ+17.2;
 const cy=Math.cos(tiltY),sy=Math.sin(tiltY);
 const rx=localX*cy+pivotZ*sy,rz1=-localX*sy+pivotZ*cy;
 const cx=Math.cos(tiltX),sx=Math.sin(tiltX);
 const ry=localY*cx-rz1*sx,rz=localY*sx+rz1*cx-17.2;

 // Featured cards briefly face the camera as they whip across the foreground arc.
 const featured=(k%5===1);
 const frontSweep=featured?Math.max(0,Math.sin(theta+.4))*smoother(clamp(u/.35))*(1-smoother((u-.78)/.22)):0;
 const yaw=(featured?Math.PI:0)+.32*Math.sin(theta)+.24*Math.cos(time*2.2+k*.21);
 const pitch=.26*Math.cos(theta)+.18*(1-sBase);
 const roll=theta+Math.PI*.5+.18*Math.sin(k*.6);
 let attitude=facing(yaw,pitch,roll);
 if(frontSweep>.05){
  attitude=orientedFrom(slerp(attitude.normal,[0,0,1],frontSweep*.78),attitude.right);
 }

 const scale=mix(.86,.56,1-sBase)*mix(1,.82,smoother((u-.62)/.38))+(featured?.08:0);
 return pose([rx,ry,rz],attitude,scale);
}

/** Envelope (0..1) driving the synchronized Canvas2D luminous vortex ribbons & core glow. */
export function vortexAtmosphereState(style,age){
 if(style==='again'){
  if(age<0||age>2.8)return {intensity:0,progress:0,pulse:0,burst:0};
  const u=clamp(age/2.35);
  const fadeIn=ease(age/.45);
  const fadeOut=1-ease((age-2.15)/.55);
  return {intensity:fadeIn*fadeOut*.92,progress:u,pulse:smoother((u-.55)/.45),burst:0};
 }
 if(age<0||age>5.7)return {intensity:0,progress:0,pulse:0,burst:0};
 const u=clamp((age-.35)/4.3);
 const fadeIn=ease((age-.20)/.85);
 const fadeOut=1-ease((age-4.65)/.70);
 const pulse=smoother((age-3.85)/.95)*(1-ease((age-4.85)/.55));
 const burst=Math.sin(Math.PI*clamp((age-4.75)/.80));
 return {intensity:fadeIn*fadeOut,progress:u,pulse,burst:Math.max(0,burst)};
}

/* ---------- Core, Globe, Three Piles & Cohesive Settle ---------- */
function corePocketPose(card,t){
 const basis=facing(REST_YAW+.06*Math.sin(t*.6),REST_PITCH,.02*Math.sin(t));
 return pose(positionOrganicSheet([0,-.06,-16.0],basis,card.orbitSlot),basis,1.04);
}

function globePose(card,t){
 const k=card.orbitSlot,seed=card.visualSeed>>>0;
 const rnd=n=>hash(k+n,seed);
 const time=t-4.85;
 const active=ease((t-5.3)/.55)*(1-ease((t-7.1)/.35));
 const stream=k%3,band=Math.floor(k/3);
 const lat=clamp(1-2*(k+.5)/N+active*(.19*Math.sin(time*4.2+stream*TAU/3+band*.21)+.05*Math.sin(time*7.8+k*.31)),-.96,.96);
 const ring=Math.sqrt(Math.max(0,1-lat*lat));
 const phi=k*GOLDEN+.20*(rnd(14)-.5)+active*(.48*Math.sin(time*3.4+stream*TAU/3+band*.12)+.16*Math.cos(time*5.8+k*.22));
 const p=[ring*Math.cos(phi),lat,ring*Math.sin(phi)];
 const spin=time*1.38,cs=Math.cos(spin),ss=Math.sin(spin);
 const x=p[0]*cs+p[2]*ss,zz=-p[0]*ss+p[2]*cs;
 const bank=.20+.11*Math.sin(time*.7);
 const cb=Math.cos(bank),sb=Math.sin(bank);
 const y=p[1]*cb-zz*sb,z=p[1]*sb+zz*cb;
 const R=(k<66?5.45:4.45)+.30*Math.sin(k*.74+time*1.5);
 const pos=[R*x,R*y,-14.1+R*z];
 let normal=norm([x+.11*Math.sin(time*2+k),y+.09*Math.sin(time*1.7+k*.6),z+.13*Math.sin(time*2.4+k*.4)]);
 if(k%8===0)normal=norm([normal[0],normal[1],-Math.abs(normal[2])]);
 const roll=.72*Math.sin(time*2.1+k*.5)+.24*Math.cos(k*.37);
 return pose(pos,orientedFrom(normal,[Math.cos(roll),Math.sin(roll),.06]),.78+.11*rnd(37));
}

function detonationPose(card,t){
 const k=card.orbitSlot,seed=card.visualSeed>>>0;
 const firstWave=k%7===0;
 const delay=firstWave?0:(k%13)*.022+.018*hash(k+29,seed);
 const u=clamp((t-4.85-delay)/(.75-delay));
 const p=Math.pow(u,firstWave?.5:.76);
 const res=blend(corePocketPose(card,t),globePose(card,t),p);
 const arc=.44*Math.sin(Math.PI*p);
 const theta=k*GOLDEN+t*4.4;
 res.position[0]+=arc*Math.cos(theta);
 res.position[1]+=arc*Math.sin(theta);
 return res;
}

function subdeckPose(card){
 const k=card.orbitSlot,g=k%3,slot=Math.floor(k/3);
 const centerX=[-3.45,0,3.45][g],centerZ=[-14.6,-14.35,-14.85][g];
 // Same right-angled orientation family as REST_YAW (0.56) so piles never flip backward!
 const basis=facing(REST_YAW+(g-1)*.11,REST_PITCH,.028*(g-1));
 return pose(positionOrganicSheet([centerX,-.06,centerZ],basis,slot,{count:26,group:g+1}),basis,1.06);
}

function interlacePose(card,localT,dur){
 const k=card.orbitSlot,g=k%3,slot=Math.floor(k/3);
 const from=subdeckPose(card);
 const to=restingDeckPose(card,0);
 const delay=(g===1?0:.04)+(slot/25)*(dur*.52)+(g===2?.06:0);
 const span=Math.max(.26,dur*.38);
 const p=clamp((localT-delay)/span);
 const res=blend(from,to,p);
 const arch=Math.sin(Math.PI*ease(p));
 res.position[1]+=arch*(g===1?.14:.62);
 res.position[2]-=arch*(g===1?.08:.28);
 return res;
}

/* ---------- Master Sampler ---------- */
export function sampleChoreography(card,{style='auto',age=0,landingAt=0,entranceMode='inside-out',startPose=null}={}){
 if(style==='again'){
  const base=startPose||restingDeckPose(card,0);
  if(age<.65){
   const v=sampleCosmicVortex(card,clamp(age/2.35),age);
   return blend(base,v,age/.65);
  }
  if(age<2.35)return sampleCosmicVortex(card,clamp(age/2.35),age);
  if(age<3.15){
   const delay=(card.orbitSlot%6)*.014;
   const p=clamp((age-2.35-delay)/(.80-delay));
   const res=blend(sampleCosmicVortex(card,1,age),subdeckPose(card),p);
   res.position[1]+=.30*Math.sin(Math.PI*ease(p));
   return res;
  }
  if(age<4.35)return interlacePose(card,age-3.15,1.20);
  if(age<RESHUFFLE_DURATION){
   const p=clamp((age-4.35)/(RESHUFFLE_DURATION-4.35));
   return blend(interlacePose(card,1.20,1.20),restingDeckPose(card,0),p);
  }
  return restingDeckPose(card,0);
 }

 // Initial continuous sequence: Landing -> Swirling Vortex -> Implosion -> Globe -> 3 Piles -> Interlace -> Resting Deck
 if(age<.75){
  const landingPos=sampleLandingPose(card,landingAt,entranceMode);
  const from=pose(landingPos,landingAttitude(card,landingPos,landingAt),1);
  const to=sampleCosmicVortex(card,clamp((age)/.75*.14),age);
  return blend(from,to,age/.75);
 }
 if(age<4.10){
  const u=clamp(.14+((age-.75)/(4.10-.75))*.86);
  return sampleCosmicVortex(card,u,age);
 }
 if(age<4.85){
  const delay=(card.orbitSlot%6)*.015;
  const p=clamp((age-4.10-delay)/(.75-delay));
  const res=blend(sampleCosmicVortex(card,1,age),corePocketPose(card,age),p);
  const swirl=.46*Math.sin(Math.PI*ease(p))*(1-p);
  const phi=card.orbitSlot*GOLDEN-9.2*age;
  res.position[0]+=swirl*Math.cos(phi);
  res.position[1]+=swirl*Math.sin(phi);
  return res;
 }
 if(age<5.60)return detonationPose(card,age);
 if(age<7.45)return globePose(card,age);
 if(age<8.35){
  const delay=(card.orbitSlot%7)*.012;
  const p=clamp((age-7.45-delay)/(.90-delay));
  const res=blend(globePose(card,age),subdeckPose(card),p);
  res.position[1]+=.34*Math.sin(Math.PI*ease(p));
  return res;
 }
 if(age<9.50)return interlacePose(card,age-8.35,1.15);
 if(age<INITIAL_DURATION){
  // Strictly positive denominator -> smooth C1 arrival into exact restingDeckPose(card, 0)
  const p=clamp((age-9.50)/(INITIAL_DURATION-9.50));
  return blend(interlacePose(card,1.15,1.15),restingDeckPose(card,0),p);
 }
 return restingDeckPose(card,0);
}
