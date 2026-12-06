/**
 * Organic, nebulous celestial clouds + subtle velocity-aligned stardust wisps
 * for the original 3D card corkscrew vortex.
 *
 * ZERO drawn geometric spiral lines or circles — purely procedural turbulent
 * deep-space nebula clouds (indigo, soft violet, starlight silver, faint gold
 * mist) drifting organically around the 3D card currents, plus fine light wisps
 * sampled directly from the moving 3D card trajectories.
 */
import {sampleVortexCard} from '/src/ritual-world/VortexRibbon.mjs';
import {sequenceOneEchoEnvelope,ACTIVE_ECHO_CARD_SLOTS,shouldEchoCard} from '/src/ritual-world/TemporalEcho.mjs';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};

function hash2(x,y,seed){
 let n=(Math.imul(x,374761393)+Math.imul(y,668265263)+seed)>>>0;
 n=Math.imul(n^n>>>13,1274126177);n^=n>>>16;
 return (n>>>0)/4294967295;
}
function vnoise(x,y,seed){
 const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,tx=smooth(fx),ty=smooth(fy);
 return lerp(
  lerp(hash2(xi,yi,seed),hash2(xi+1,yi,seed),tx),
  lerp(hash2(xi,yi+1,seed),hash2(xi+1,yi+1,seed),tx),
  ty
 );
}
function fbm(x,y,seed){
 let v=0,amp=.54,freq=1,sum=0;
 for(let i=0;i<5;i++){
  v+=vnoise(x*freq,y*freq,seed+i*19213)*amp;
  sum+=amp;freq*=2.04;amp*=.50;
 }
 return v/sum;
}

/** Pre-bakes one wispy, organic cosmic nebula cloud tile (no sharp circles or lines). */
function bakeNebulaCloud(seed,paletteA,paletteB){
 const W=320,H=240;
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d',{alpha:true});
 const img=ctx.createImageData(W,H),d=img.data;
 for(let y=0;y<H;y++){
  const ny=y/(H-1),dy=(ny-.5)*2;
  for(let x=0;x<W;x++){
   const nx=x/(W-1),dx=(nx-.5)*2;
   // Domain-warped organic cloud filaments
   const wx=fbm(nx*3.1,ny*3.1,seed+17)-.5;
   const wy=fbm(nx*3.1+4.2,ny*3.1+2.7,seed+73)-.5;
   const sx=nx+wx*.26,sy=ny+wy*.26;
   const n1=fbm(sx*4.6,sy*4.2,seed+211);
   const n2=fbm(sx*9.5+1.3,sy*8.8+2.1,seed+509);
   const r2=dx*dx*.82+dy*dy*.95;
   const radial=Math.exp(-r2*1.45);
   const wisp=smooth((n1*.74+n2*.26-.34)*2.65)*radial;
   const blend=smooth((n2-.28)*2.1);
   const i=(y*W+x)*4;
   d[i]=clamp(lerp(paletteA[0],paletteB[0],blend),0,255);
   d[i+1]=clamp(lerp(paletteA[1],paletteB[1],blend),0,255);
   d[i+2]=clamp(lerp(paletteA[2],paletteB[2],blend),0,255);
   d[i+3]=Math.round(clamp(wisp*.76)*255);
  }
 }
 ctx.putImageData(img,0,0);
 return c;
}

const FOCAL=428/(2*Math.tan(58*Math.PI/360));
const HISTORY=[0,.032,.074,.126,.195,.281,.348];
function project(point){
 const z=-point.position[2];
 if(z<=2||!Number.isFinite(z))return null;
 return {x:256+FOCAL*point.position[0]/z,y:214-FOCAL*point.position[1]/z,z};
}

export function initVortexAtmosphere({mount,seed=1,getState=()=>({intensity:0,canonAge:-1,nebula:0,burst:0}),reduceMotion=false}){
 if(!mount)throw new Error('VortexAtmosphere requires a mount');
 const canvas=document.createElement('canvas');
 canvas.className='vortex-canvas';
 canvas.setAttribute('aria-hidden','true');
 mount.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});

 // Two layered procedural deep-space nebula clouds baked once per visit:
 // Layer A: smoky astral indigo & luminous amethyst-violet cosmic gas
 // Layer B: ethereal starlight teal-silver & soft rose-gold nebula mist
 const cloudA=bakeNebulaCloud(seed^0x13a7,[86,78,176],[184,132,226]);
 const cloudB=bakeNebulaCloud(seed^0x6f2d,[118,166,214],[234,198,158]);

 let frame=0,disposed=false,wasVisible=false,tAnim=0,lastNow=0;
 function resize(){
  const r=mount.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,1.25);
  const w=Math.max(2,Math.round(r.width*dpr)),h=Math.max(2,Math.round(r.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 }

 function draw(now){
  if(disposed)return;
  frame=requestAnimationFrame(draw);
  if(document.hidden)return;
  const dt=Math.min(.06,(now-lastNow)/1000||0);lastNow=now;
  const st=getState();
  const active=(st.nebula>.004||st.burst>.004)&&!reduceMotion;
  if(!active){
   if(wasVisible){ctx.clearRect(0,0,canvas.width,canvas.height);wasVisible=false;}
   return;
  }
  wasVisible=true;
  tAnim+=dt;
  resize();
  const W=canvas.width,H=canvas.height,cx=W*.5,cy=H*.5;
  ctx.clearRect(0,0,W,H);
  ctx.save();
  ctx.globalCompositeOperation='screen';

  // 1. Lush drifting volumetric nebula clouds billowing organically behind the 3D cards
  if(st.nebula>.01){
   const n=st.nebula;
   const size=Math.max(W,H)*1.24;

   ctx.save();
   ctx.translate(cx+Math.sin(tAnim*.32)*W*.03,cy+Math.cos(tAnim*.27)*H*.025);
   ctx.rotate(tAnim*.14-.22);
   ctx.globalAlpha=.92*n;
   ctx.drawImage(cloudA,-size*.56,-size*.46,size*1.12,size*.92);
   ctx.restore();

   ctx.save();
   ctx.translate(cx-Math.cos(tAnim*.25)*W*.035,cy+Math.sin(tAnim*.31)*H*.03);
   ctx.rotate(-tAnim*.11+.48);
   ctx.globalAlpha=.72*n;
   ctx.drawImage(cloudB,-size*.50,-size*.42,size*1.00,size*.84);
   ctx.restore();

   // Third slow deep mist veil slightly off-center for organic asymmetry
   ctx.save();
   ctx.translate(cx+Math.cos(tAnim*.19)*W*.04,cy-Math.sin(tAnim*.22)*H*.03);
   ctx.rotate(tAnim*.07+1.15);
   ctx.globalAlpha=.54*n;
   ctx.drawImage(cloudA,-size*.44,-size*.36,size*.88,size*.72);
   ctx.restore();
  }

  // 2. Subtle velocity-aligned stardust wisps from the real 3D corkscrew cards
  if(st.canonAge>=1.10&&st.canonAge<5.45){
   const env=sequenceOneEchoEnvelope(st.canonAge);
   if(env>.008){
    const sx=W/512,sy=H/428;
    for(const k of ACTIVE_ECHO_CARD_SLOTS){
     if(!shouldEchoCard({orbitSlot:k},st.canonAge))continue;
     const trace=HISTORY.map(lag=>project(sampleVortexCard(k,seed,Math.max(1.10,st.canonAge-lag))));
     if(trace.some(v=>!v))continue;
     const [nowP,priorP]=trace;
     const speed=Math.hypot(nowP.x-priorP.x,nowP.y-priorP.y)/HISTORY[1];
     const strength=clamp((speed-14)/115)*env;
     if(strength<.07)continue;
     const close=clamp(26/nowP.z,.42,2.1);
     const isWarm=k%11===2||k%13===3;
     const col=isWarm?[228,210,178]:[160,176,222];
     for(let j=HISTORY.length-1;j>0;j--){
      const a=trace[j],b=trace[j-1];
      const len=Math.hypot(a.x-b.x,a.y-b.y);
      if(len>140||len<.25)continue;
      const w=Math.pow(1-j/HISTORY.length,1.25);
      ctx.beginPath();ctx.moveTo(a.x*sx,a.y*sy);ctx.lineTo(b.x*sx,b.y*sy);
      ctx.lineWidth=close*(.45+1.15*w)*(W/1100+.4);
      ctx.strokeStyle=`rgba(${col[0]},${col[1]},${col[2]},${strength*(.10+.36*w)})`;
      ctx.stroke();
     }
    }
   }
  }

  // 3. Soft ethereal mist bloom when the cards open into the rotating globe
  if(st.burst>.01){
   const bR=Math.max(W,H)*.42;
   const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,bR);
   bg.addColorStop(0,`rgba(246,232,198,${.24*st.burst})`);
   bg.addColorStop(.45,`rgba(156,144,212,${.14*st.burst})`);
   bg.addColorStop(1,'rgba(10,10,24,0)');
   ctx.fillStyle=bg;
   ctx.fillRect(0,0,W,H);
  }

  ctx.restore();
 }

 frame=requestAnimationFrame(draw);
 return {
  dispose(){disposed=true;cancelAnimationFrame(frame);canvas.remove();}
 };
}
