/**
 * Experimental Slice 1 — cohesive 3D card choreography.
 *
 * - Restores the authentic 3D corkscrew card ribbon (VortexRibbon.mjs) for the
 *   opening vortex, enhanced with volumetric nebula clouds in vortex-atmosphere.mjs.
 * - Preserves exact C1-continuous settlement from the 3-pile consolidation into
 *   the resting deck (0.000 snap/orientation jump).
 * - Seamless "Shuffle again" loop starting directly from the live resting pose.
 */
import {sampleLandingPose,landingAttitude} from '/src/ritual-world/OrbitalField.mjs';
import {sampleVortexCard,vortexCamera,rotateVortexBasis} from '/src/ritual-world/VortexRibbon.mjs';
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
export const INITIAL_DURATION=10.6;
export const RESHUFFLE_DURATION=5.2;

export const INITIAL_BEATS=Object.freeze([
 {id:'approach',start:0,end:.70},
 {id:'vortex',start:.70,end:3.65},
 {id:'implosion',start:3.65,end:4.35},
 {id:'detonation',start:4.35,end:5.15},
 {id:'globe',start:5.15,end:7.35},
 {id:'three_piles',start:7.35,end:8.30},
 {id:'pile_shuffle',start:8.30,end:9.55},
 {id:'consolidation',start:9.55,end:INITIAL_DURATION}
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
 * At idleAge === 0, sway === 0 so consolidation arrives with 0.000 delta.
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

/* ---------- Original 3D Corkscrew Ribbon Vortex (from VortexRibbon.mjs) ---------- */
function originalCorkscrewPose(card,canonT){
 const k=card.orbitSlot,seed=card.visualSeed>>>0;
 const rnd=n=>hash(k+n,seed);
 const v=sampleVortexCard(k,seed,canonT);
 const theta=v.theta,stream=v.lane;
 const illustrated=(k%11===2||k%17===6||k%13===3);
 const yaw=(illustrated?Math.PI:0)+.23*Math.sin(theta*.75+k*.17)+.20*Math.sin(canonT*2.4+k*.31);
 const pitch=.29*Math.sin(theta*.52+k*.47)+.10*Math.sin(canonT*3+k*.23);
 const localRoll=theta+.20*Math.sin(k*.73)+[0,.16,-.12][stream];
 const localAtt=facing(yaw,pitch,localRoll);
 let attitude=orientedFrom(rotateVortexBasis(localAtt.normal,canonT),rotateVortexBasis(localAtt.right,canonT));
 if(v.gust>0&&illustrated){
  attitude=orientedFrom(slerp(attitude.normal,[0,0,1],v.gust*.66),attitude.right);
 }
 const align=smoother((v.neck-.38)/.62)*.90;
 if(align>.001){
  const target=facing(REST_YAW,REST_PITCH,0);
  attitude=orientedFrom(slerp(attitude.normal,target.normal,align),vmix(attitude.right,target.right,align));
 }
 const backGain=1+.78*smoother((canonT-3.05)/.69)+.16*smoother((canonT-4.23)/.50);
 const scale=((illustrated?.78:(.29+.10*rnd(39))*backGain)+.025*Math.sin(canonT*1.35+k*.24))*vortexCamera(canonT).cardGain;
 return pose(v.position,attitude,scale);
}

/** Envelope (0..1) driving the synchronized nebulous celestial cloud bloom + velocity wisps. */
export function vortexAtmosphereState(style,age){
 if(style==='again'){
  if(age<0||age>2.9)return {intensity:0,canonAge:-1,nebula:0,burst:0};
  const canonAge=mix(1.35,5.25,clamp(age/2.35));
  const fadeIn=ease(age/.50);
  const fadeOut=1-ease((age-2.10)/.75);
  return {intensity:fadeIn*fadeOut,canonAge,nebula:fadeIn*fadeOut,burst:0};
 }
 if(age<0||age>5.5)return {intensity:0,canonAge:-1,nebula:0,burst:0};
 const canonAge=mix(1.10,5.45,clamp((age-.70)/(3.65-.70)));
 const fadeIn=ease((age-.15)/.80);
 const fadeOut=1-ease((age-4.25)/.95);
 const burst=Math.sin(Math.PI*clamp((age-4.25)/.85));
 return {intensity:fadeIn*fadeOut,canonAge:age>=.70&&age<=4.35?canonAge:-1,nebula:fadeIn*fadeOut,burst:Math.max(0,burst)};
}

/* ---------- Core, Globe, Three Piles & Cohesive Settle ---------- */
function corePocketPose(card,t){
 const basis=facing(REST_YAW+.05*Math.sin(t*.4),REST_PITCH,.018*Math.sin(t*.6));
 return pose(positionOrganicSheet([0,-.06,-16.0],basis,card.orbitSlot),basis,1.05);
}

function globePose(card,t){
 const k=card.orbitSlot,seed=card.visualSeed>>>0;
 const rnd=n=>hash(k+n,seed);
 const time=t-4.35;
 const active=ease((t-4.8)/.55)*(1-ease((t-6.95)/.35));
 const stream=k%3,band=Math.floor(k/3);
 const lat=clamp(1-2*(k+.5)/N+active*(.20*Math.sin(time*4.4+stream*TAU/3+band*.21)+.05*Math.sin(time*8.0+k*.31)),-.96,.96);
 const ring=Math.sqrt(Math.max(0,1-lat*lat));
 const phi=k*GOLDEN+.21*(rnd(14)-.5)+active*(.50*Math.sin(time*3.5+stream*TAU/3+band*.12)+.17*Math.cos(time*6.0+k*.22));
 const p=[ring*Math.cos(phi),lat,ring*Math.sin(phi)];
 const spin=time*1.35,cs=Math.cos(spin),ss=Math.sin(spin);
 const x=p[0]*cs+p[2]*ss,zz=-p[0]*ss+p[2]*cs;
 const bank=.20+.12*Math.sin(time*.67);
 const cb=Math.cos(bank),sb=Math.sin(bank);
 const y=p[1]*cb-zz*sb,z=p[1]*sb+zz*cb;
 const R=(k<66?5.55:4.50)+.32*Math.sin(k*.74+time*1.5);
 const pos=[R*x,R*y,-14.0+R*z];
 let normal=norm([x+.12*Math.sin(time*2.1+k),y+.09*Math.sin(time*1.8+k*.6),z+.14*Math.sin(time*2.5+k*.4)]);
 if(k%8===0)normal=norm([normal[0],normal[1],-Math.abs(normal[2])]);
 const roll=.75*Math.sin(time*2.2+k*.5)+.25*Math.cos(k*.37);
 return pose(pos,orientedFrom(normal,[Math.cos(roll),Math.sin(roll),.06]),.78+.12*rnd(37));
}

function detonationPose(card,t){
 const k=card.orbitSlot,seed=card.visualSeed>>>0;
 const firstWave=k%7===0;
 const delay=firstWave?0:(k%13)*.024+.020*hash(k+29,seed);
 const u=clamp((t-4.35-delay)/(.80-delay));
 const p=Math.pow(u,firstWave?.48:.74);
 const res=blend(corePocketPose(card,t),globePose(card,t),p);
 const arc=.46*Math.sin(Math.PI*p);
 const theta=k*GOLDEN+t*4.5;
 res.position[0]+=arc*Math.cos(theta);
 res.position[1]+=arc*Math.sin(theta);
 return res;
}

function subdeckPose(card){
 const k=card.orbitSlot,g=k%3,slot=Math.floor(k/3);
 const centerX=[-3.50,0,3.50][g],centerZ=[-14.55,-14.30,-14.80][g];
 const basis=facing(REST_YAW+(g-1)*.10,REST_PITCH,.026*(g-1));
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
 res.position[1]+=arch*(g===1?.14:.60);
 res.position[2]-=arch*(g===1?.08:.28);
 return res;
}

/* ---------- Master Sampler ---------- */
export function sampleChoreography(card,{style='auto',age=0,landingAt=0,entranceMode='inside-out',startPose=null}={}){
 if(style==='again'){
  const base=startPose||restingDeckPose(card,0);
  if(age<.65){
   const v=originalCorkscrewPose(card,mix(1.35,2.20,age/.65));
   return blend(base,v,age/.65);
  }
  if(age<2.35){
   const canonT=mix(2.20,5.25,(age-.65)/(2.35-.65));
   return originalCorkscrewPose(card,canonT);
  }
  if(age<3.15){
   const delay=(card.orbitSlot%6)*.014;
   const p=clamp((age-2.35-delay)/(.80-delay));
   const res=blend(originalCorkscrewPose(card,5.25),subdeckPose(card),p);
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

 // Initial continuous sequence: Landing -> Original 3D Corkscrew + Nebula -> Implosion -> Globe -> 3 Piles -> Cohesive Settle
 if(age<.70){
  const landingPos=sampleLandingPose(card,landingAt,entranceMode);
  const from=pose(landingPos,landingAttitude(card,landingPos,landingAt),1);
  const to=originalCorkscrewPose(card,1.10);
  return blend(from,to,age/.70);
 }
 if(age<3.65){
  const canonT=mix(1.10,5.45,(age-.70)/(3.65-.70));
  return originalCorkscrewPose(card,canonT);
 }
 if(age<4.35){
  const delay=(card.orbitSlot%6)*.015;
  const p=clamp((age-3.65-delay)/(.70-delay));
  const res=blend(originalCorkscrewPose(card,5.45),corePocketPose(card,age),p);
  const swirl=.42*Math.sin(Math.PI*ease(p))*(1-p);
  const phi=card.orbitSlot*GOLDEN+8.6*age;
  res.position[0]+=swirl*Math.cos(phi);
  res.position[1]+=swirl*Math.sin(phi);
  return res;
 }
 if(age<5.15)return detonationPose(card,age);
 if(age<7.35)return globePose(card,age);
 if(age<8.30){
  const delay=(card.orbitSlot%7)*.012;
  const p=clamp((age-7.35-delay)/(.95-delay));
  const res=blend(globePose(card,age),subdeckPose(card),p);
  res.position[1]+=.34*Math.sin(Math.PI*ease(p));
  return res;
 }
 if(age<9.55)return interlacePose(card,age-8.30,1.25);
 if(age<INITIAL_DURATION){
  const p=clamp((age-9.55)/(INITIAL_DURATION-9.55));
  return blend(interlacePose(card,1.25,1.25),restingDeckPose(card,0),p);
 }
 return restingDeckPose(card,0);
}
