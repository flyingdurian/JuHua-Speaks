/**
 * Lush synchronized Canvas2D cosmic vortex atmosphere behind the 3D cards.
 * Draws multi-arm logarithmic golden-violet vortex energy currents, swirling
 * stardust motes, and a gravitational core pulse locked to the 3D funnel phase.
 */
const TAU=Math.PI*2;

function rng(seed){
 let s=(seed>>>0)||1;
 return ()=>{
  s+=0x6D2B79F5;let t=s;
  t=Math.imul(t^t>>>15,t|1);
  t^=t+Math.imul(t^t>>>7,t|61);
  return ((t^t>>>14)>>>0)/4294967296;
 };
}

export function initVortexAtmosphere({mount,seed=1,getState=()=>({intensity:0,progress:0,pulse:0,burst:0}),reduceMotion=false}){
 if(!mount)throw new Error('VortexAtmosphere requires a mount');
 const canvas=document.createElement('canvas');
 canvas.className='vortex-canvas';
 canvas.setAttribute('aria-hidden','true');
 mount.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});

 const rand=rng(seed^0x5a3c9e);
 const motes=Array.from({length:120},(_,i)=>({
  arm:i%3,
  s:.08+rand()*.92,
  offset:(rand()-.5)*.45,
  speed:.72+rand()*.65,
  size:.9+rand()*2.1,
  gold:rand()>.44,
  alpha:.35+rand()*.65
 }));

 let frame=0,disposed=false,wasVisible=false;
 function resize(){
  const r=mount.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,1.35);
  const w=Math.max(2,Math.round(r.width*dpr)),h=Math.max(2,Math.round(r.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 }

 function draw(){
  if(disposed)return;
  frame=requestAnimationFrame(draw);
  if(document.hidden)return;
  const st=getState();
  const active=(st.intensity>.004||st.burst>.004)&&!reduceMotion;
  if(!active){
   if(wasVisible){ctx.clearRect(0,0,canvas.width,canvas.height);wasVisible=false;}
   return;
  }
  wasVisible=true;
  resize();
  const W=canvas.width,H=canvas.height,cx=W*.5,cy=H*.5;
  const maxR=Math.hypot(W,H)*.52;
  ctx.clearRect(0,0,W,H);
  ctx.save();
  ctx.globalCompositeOperation='screen';

  const u=st.progress;
  const intensity=st.intensity;
  const spin=(1.4*u+4.6*u*u)*TAU*.52;
  const tight=1-.48*Math.max(0,(u-.42)/.58);

  // 1. Deep astral-violet & champagne-gold gravitational core glow
  if(intensity>.01){
   const coreR=maxR*(.28+.18*st.pulse)*tight;
   const g=ctx.createRadialGradient(cx,cy,0,cx,cy,coreR);
   g.addColorStop(0,`rgba(255,240,200,${(.34+.36*st.pulse)*intensity})`);
   g.addColorStop(.22,`rgba(231,196,126,${(.22+.18*st.pulse)*intensity})`);
   g.addColorStop(.55,`rgba(128,108,214,${.17*intensity})`);
   g.addColorStop(1,'rgba(12,10,30,0)');
   ctx.fillStyle=g;
   ctx.fillRect(0,0,W,H);

   // 2. Six sweeping logarithmic spiral ribbons (3 golden, 3 astral-violet)
   const ribbons=6;
   for(let r=0;r<ribbons;r++){
    const isGold=r%2===0;
    const armOffset=(r/ribbons)*TAU;
    const steps=54;
    ctx.beginPath();
    for(let i=0;i<=steps;i++){
     const frac=i/steps; // 0 = eye, 1 = outer rim
     const rad=(maxR*.03+maxR*.96*Math.pow(frac,1.12))*tight;
     const theta=armOffset+frac*TAU*1.68-spin*(1.05+(1-frac)*.55);
     const x=cx+rad*Math.cos(theta);
     const y=cy+rad*.80*Math.sin(theta);
     if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    const grad=ctx.createRadialGradient(cx,cy,maxR*.04,cx,cy,maxR*tight);
    if(isGold){
     grad.addColorStop(0,`rgba(252,232,184,${.42*intensity})`);
     grad.addColorStop(.45,`rgba(228,188,118,${.22*intensity})`);
     grad.addColorStop(1,'rgba(228,188,118,0)');
    }else{
     grad.addColorStop(0,`rgba(186,170,255,${.34*intensity})`);
     grad.addColorStop(.5,`rgba(126,112,216,${.18*intensity})`);
     grad.addColorStop(1,'rgba(90,82,180,0)');
    }
    ctx.strokeStyle=grad;
    ctx.lineWidth=(isGold?2.6:4.2)*(W/1200+0.45);
    ctx.stroke();
   }

   // 3. Swirling velocity-stretched stardust motes spiraling inward
   for(const m of motes){
    const s=((m.s-u*.75*m.speed)%1+1)%1;
    const rad=(maxR*.035+maxR*.92*Math.pow(s,1.02))*tight;
    const kepler=1+(1-s)*.95;
    const theta0=m.arm*(TAU/3)+m.offset+s*TAU*1.65-spin*kepler;
    const trailAngle=.11+.18*(1-s);
    const x0=cx+rad*Math.cos(theta0),y0=cy+rad*.80*Math.sin(theta0);
    const x1=cx+(rad*1.04)*Math.cos(theta0+trailAngle),y1=cy+(rad*1.04)*.80*Math.sin(theta0+trailAngle);
    const edgeFade=Math.sin(Math.PI*s);
    const alpha=m.alpha*edgeFade*intensity*.88;
    if(alpha<.02)continue;
    ctx.strokeStyle=m.gold?`rgba(250,228,176,${alpha})`:`rgba(188,200,252,${alpha})`;
    ctx.lineWidth=m.size*(W/1280+.45);
    ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x0,y0);ctx.stroke();
   }
  }

  // 4. Golden starburst pulse as cards bloom outward into the celestial globe
  if(st.burst>.01){
   const bR=maxR*(.18+.52*(1-st.burst*.4));
   const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,bR);
   bg.addColorStop(0,`rgba(255,244,210,${.44*st.burst})`);
   bg.addColorStop(.32,`rgba(231,196,126,${.22*st.burst})`);
   bg.addColorStop(1,'rgba(231,196,126,0)');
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
