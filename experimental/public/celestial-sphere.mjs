/**
 * Slice 2 (Part 1) — Interactive 3D Celestial Sphere Selection.
 *
 * Continuous WebGL2 3D camera journey using the exact locked 78-card deck
 * order from Slice 1:
 *   sealed deck -> staggered unfold into rotating 3D sphere -> camera flies
 *   inside the sphere -> 360° interactive orbit & 3-card selection with
 *   prismatic golden rim shader.
 */
import {BY_ID,commonsThumbnailUrl,drawOrientation} from '/src/deck.mjs';
import {organicSheetOffset} from '/src/ritual-world/OrganicDeck.mjs';
import {paintCelestialBack} from '/src/ritual-world/EngravedBack.mjs';

const CARD_COUNT=78,W=174,H=288,COLS=10,ROWS=8,ATLAS_W=W*COLS,ATLAS_H=H*ROWS;
const FOV_DEG=82,CAMERA_NEAR=.07,CLIP_NEAR=.075,THICKNESS=.044;
const FLIGHT_DURATION=5.2; // crisp, continuous fly-in into the 360° sphere

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>{const x=clamp(n);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const mix3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const fract=n=>n-Math.floor(n);
const hash=n=>fract(Math.sin(n*127.1+23.17)*43758.5453);
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const rotY=(p,a)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)];
const rotX=(p,a)=>[p[0],p[1]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.sin(a)+p[2]*Math.cos(a)];
const focal=()=>1/Math.tan(FOV_DEG*Math.PI/360);

const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 a_position;
layout(location=1) in vec2 a_uv;
layout(location=2) in float a_slot;
layout(location=3) in float a_side;
layout(location=4) in float a_highlight;
layout(location=5) in float a_alpha;
uniform float u_focal;
uniform float u_aspect;
uniform float u_near;
uniform float u_far;
out vec2 v_uv;
flat out float v_slot;
flat out float v_side;
out float v_highlight;
out float v_alpha;
void main(){
 float z=a_position.z;
 gl_Position=vec4(u_focal*a_position.x/u_aspect,u_focal*a_position.y,
  (u_far+u_near)/(u_near-u_far)*z+(2.0*u_far*u_near)/(u_near-u_far),-z);
 v_uv=a_uv;v_slot=a_slot;v_side=a_side;v_highlight=a_highlight;v_alpha=a_alpha;
}`;

const FS=`#version 300 es
precision highp float;
in vec2 v_uv;
flat in float v_slot;
flat in float v_side;
in float v_highlight;
in float v_alpha;
uniform sampler2D u_atlas;
uniform float u_time;
out vec4 frag;
void main(){
 if(v_alpha<.006)discard;
 if(v_slot<-.5){
  float thread=sin(v_uv.y*47.)*.05;
  vec3 paper=mix(vec3(.82,.80,.78),vec3(.24,.32,.48),.34+thread);
  frag=vec4(paper,v_alpha);return;
 }
 float slot=mix(78.0,v_slot,v_side);
 float col=mod(slot,10.0),row=floor(slot/10.0);
 vec2 uv=vec2((col+mix(.012,.988,v_uv.x))/10.0,1.0-(row+mix(.012,.988,1.0-v_uv.y))/8.0);
 vec4 tex=texture(u_atlas,uv);
 float edge=min(min(v_uv.x,1.-v_uv.x),min(v_uv.y,1.-v_uv.y));
 // Selected (>0.5) gets refined champagne-gold rim + translucent iridescent aurora glaze so the astrolabe engraving shines through
 if(v_highlight>.01){
  float sel=smoothstep(.45,1.0,v_highlight);
  float hov=min(1.0,v_highlight*2.2);
  float rim=1.-smoothstep(.008,.075,edge);
  float diag=v_uv.x*.85+v_uv.y*.52;
  float sweep=exp(-pow(diag-fract(u_time*.24),2.)*42.);
  vec3 prism=.5+.5*cos(6.28318*(diag*.75+u_time*.18+vec3(0.08,0.36,0.68)));
  vec3 goldRim=vec3(.96,.82,.48)*rim*(.34*hov+.72*sel);
  vec3 holo=(prism*.18+vec3(.96,.88,.68)*sweep*.34)*sel;
  tex.rgb+=goldRim+holo;
 }
 frag=vec4(tex.rgb,v_alpha);
}`;

function compile(gl,type,src){
 const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('Sphere shader: '+gl.getShaderInfoLog(s));
 return s;
}
function makeProgram(gl){
 const p=gl.createProgram();
 const v=compile(gl,gl.VERTEX_SHADER,VS),f=compile(gl,gl.FRAGMENT_SHADER,FS);
 gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
 gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Sphere program: '+gl.getProgramInfoLog(p));
 return p;
}

function buildAtlas(gl,cards,alive){
 const canvas=document.createElement('canvas');canvas.width=ATLAS_W;canvas.height=ATLAS_H;
 const ctx=canvas.getContext('2d',{alpha:false});
 let dirty=true;
 ctx.fillStyle='#0c1428';ctx.fillRect(0,0,ATLAS_W,ATLAS_H);
 for(let i=0;i<cards.length;i++)paintCelestialBack(ctx,(i%COLS)*W,Math.floor(i/COLS)*H,W,H);
 paintCelestialBack(ctx,(78%COLS)*W,Math.floor(78/COLS)*H,W,H);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const upload=()=>{
  if(!dirty||!alive())return;
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  dirty=false;
 };
 const imgs=[];
 const load=(i,uri,fallback=false)=>{
  if(!alive())return;
  const img=new Image();img.decoding='async';img.crossOrigin='anonymous';imgs.push(img);
  img.onload=()=>{if(!alive())return;ctx.drawImage(img,(i%COLS)*W,Math.floor(i/COLS)*H,W,H);dirty=true};
  img.onerror=()=>{if(!fallback)load(i,commonsThumbnailUrl(cards[i]),true)};
  img.src=uri;
 };
 cards.forEach((c,i)=>load(i,`/assets/rws/${c.id}.jpg`));
 upload();
 return {tex,upload,dispose(){imgs.forEach(i=>{i.onload=null;i.onerror=null;i.src=''});gl.deleteTexture(tex)}};
}

/* ---------- Sphere Layout & Camera Flight ---------- */
function orbitAngle(t){
 const time=Math.max(0,t);
 if(time<.85)return time*.38;
 if(time<=3.15)return .32+4.1*(time-.85);
 const fade=Math.min(time-3.15,2.05);
 const a=.32+4.1*2.3+4.1*fade+(.055-4.1)*(fade*fade)/(2*2.05);
 return a+Math.max(0,time-FLIGHT_DURATION)*.055;
}

function cameraDistance(t){
 if(t<.85)return mix(9.2,11.8,smooth(t/.85));
 const u=clamp((t-.85)/(FLIGHT_DURATION-.85));
 return 11.8*(1-(.28*u+.72*smooth(u)));
}

function makeSpherePoints(){
 const centerLon=Math.PI-orbitAngle(FLIGHT_DURATION);
 const rows=3,perRow=26;
 const rowLats=[-21.5,0,21.5]; // clean, wide 3-tier amphitheater with zero overlap
 return Array.from({length:CARD_COUNT},(_,i)=>{
  const sRow=Math.floor(i/13),sCol=i%13;
  const lat=(-64+sRow*25.6+(hash(i+21)-.5)*5.5)*Math.PI/180;
  const lon=(sCol+(sRow%2)*.5+(hash(i+111)-.5)*.32)*Math.PI*2/13;
  const radius=5.65+(hash(i+303)-.5)*.36;

  // Inside the Celestial Sphere: spacious, uniform, non-overlapping horizontal gallery
  const inRow=Math.floor(i/perRow);
  const inCol=i%perRow;
  const inLat=rowLats[inRow]*Math.PI/180;
  const stagger=(inRow===1)?.5:0;
  const inLon=centerLon+((inCol+stagger)/perRow-.5)*Math.PI*2;
  const inRadius=8.55;
  return {
   i,radius,inRadius,roll:(hash(i+404)-.5)*.22,
   dir:[Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)],
   inDir:[Math.cos(inLat)*Math.sin(inLon),Math.sin(inLat),Math.cos(inLat)*Math.cos(inLon)]
  };
 });
}

function clipQuad(corners,uvs,camZ){
 const out=[];
 let prev={pos:corners[3],uv:uvs[3]};
 for(let i=0;i<4;i++){
  const cur={pos:corners[i],uv:uvs[i]};
  const d0=camZ-prev.pos[2],d1=camZ-cur.pos[2];
  const in0=d0>=CLIP_NEAR,in1=d1>=CLIP_NEAR;
  if(in0!==in1){
   const f=(CLIP_NEAR-d0)/(d1-d0);
   out.push({pos:mix3(prev.pos,cur.pos,f),uv:[mix(prev.uv[0],cur.uv[0],f),mix(prev.uv[1],cur.uv[1],f)]});
  }
  if(in1)out.push(cur);
  prev=cur;
 }
 return out;
}

function extrudeCard(corners,normal,camZ,slot,highlight,alpha){
 const n=norm(normal),verts=[];
 const shifted=sign=>corners.map(c=>[c[0]+n[0]*sign*THICKNESS*.5,c[1]+n[1]*sign*THICKNESS*.5,c[2]+n[2]*sign*THICKNESS*.5]);
 const push=(v,side,s=slot)=>{verts.push(v.pos[0],v.pos[1],v.pos[2]-camZ,v.uv[0],v.uv[1],s,side,highlight,alpha)};
 const uvs=[[0,0],[1,0],[1,1],[0,1]];
 for(const [sign,side] of [[-1,0],[1,1]]){
  const poly=clipQuad(shifted(sign),uvs,camZ);
  for(let i=1;i<poly.length-1;i++){push(poly[0],side);push(poly[i],side);push(poly[i+1],side);}
 }
 const outer=shifted(1),inner=shifted(-1);
 const edgeUv=[[0,0],[0,1],[1,1],[1,0]];
 for(let i=0;i<4;i++){
  const j=(i+1)%4;
  const poly=clipQuad([outer[i],inner[i],inner[j],outer[j]],edgeUv,camZ);
  for(let k=1;k<poly.length-1;k++){push(poly[0],0,-1);push(poly[k],0,-1);push(poly[k+1],0,-1);}
 }
 return verts;
}

function cardPose(pt,t,turn,yaw,selPct,hovPct){
 const s=smooth((t-.75)/1.85);
 const inside=smooth((t-3.3)/1.8);
 const d=norm(mix3(pt.dir,pt.inDir,inside));
 const o=organicSheetOffset(pt.i);
 const n0=[.52,-.10,-.84],r0=[.85,0,.52],u0=[-.05,.99,-.08];
 const centerZ=t<.65?mix(.1,-.65,smooth(t/.65)):-.65;
 const stack=[n0[0]*o.depth+r0[0]*o.x+u0[0]*o.y,-.14+n0[1]*o.depth+r0[1]*o.x+u0[1]*o.y,centerZ+n0[2]*o.depth+r0[2]*o.x+u0[2]*o.y];
 const wave=Math.sin(s*Math.PI)*(.20+.10*Math.sin(pt.i*.33));
 const baseRadius=mix(pt.radius,pt.inRadius,inside);
 const radius=baseRadius*(1-.085*selPct-.025*hovPct);
 const world=[
  mix(stack[0],d[0]*radius,s)+wave*Math.sin(pt.i*.73+t*3.4),
  mix(stack[1],d[1]*radius,s)+wave*Math.cos(pt.i*.91+t*2.9),
  mix(stack[2],d[2]*radius,s)
 ];
 const gyroFade=1-smooth((t-4.2)/1.0);
 const gPitch=(.11*Math.sin(t*1.35)+.09*Math.sin(t*.55+.4))*gyroFade;
 const gRoll=(.14*Math.sin(t*.92+.7))*gyroFade;
 // Horizontal-only orbit inside sphere (vertical pitch locked cleanly to 0)
 const p=rotX(rotY(world,turn+yaw),gPitch);
 p[1]+=smooth(selPct)*(.14+.025*Math.sin(t*1.5+pt.i*.47))+.04*hovPct;
 const normal=norm(mix3(n0,d,s));
 const n=rotX(rotY(normal,turn+yaw),gPitch);
 let right=norm(cross([0,1,0],n));if(Math.hypot(...right)<.3)right=[1,0,0];
 const up=norm(cross(n,right));
 const a=pt.roll*s*(1-inside)+gRoll+Math.sin(Math.PI*s)*.30*Math.sin(pt.i*.47+t*5);
 const rr=right.map((v,i)=>Math.cos(a)*v+Math.sin(a)*up[i]);
 const uu=up.map((v,i)=>Math.cos(a)*v-Math.sin(a)*right[i]);
 return {position:p,normal:n,right:rr,up:uu};
}

function projectPt(p,camZ,vw,vh){
 const z=camZ-p[2],f=vh*.5*focal();
 if(z<CLIP_NEAR)return null;
 return {x:vw*.5+p[0]*f/z,y:vh*.5-p[1]*f/z,z};
}
function inTri(x,y,a,b,c){
 const v0=[c.x-a.x,c.y-a.y],v1=[b.x-a.x,b.y-a.y],v2=[x-a.x,y-a.y];
 const d00=v0[0]*v0[0]+v0[1]*v0[1],d01=v0[0]*v1[0]+v0[1]*v1[1],d02=v0[0]*v2[0]+v0[1]*v2[1];
 const d11=v1[0]*v1[0]+v1[1]*v1[1],d12=v1[0]*v2[0]+v1[1]*v2[1];
 const den=d00*d11-d01*d01;if(Math.abs(den)<.001)return false;
 const v=(d11*d02-d01*d12)/den,w=(d00*d12-d01*d02)/den;
 return v>=0&&w>=0&&v+w<=1;
}
function hitsQuad(x,y,c){return inTri(x,y,c[0],c[1],c[2])||inTri(x,y,c[0],c[2],c[3])}

export function mountCelestialSphere({mount,deckIds,reduceMotion=false,onStateChange=()=>{}}){
 const cards=deckIds.map(id=>BY_ID.get(id)).filter(Boolean);
 if(cards.length!==CARD_COUNT)throw new Error('Celestial sphere requires 78 unique cards');
 const points=makeSpherePoints();

 const canvas=document.createElement('canvas');
 canvas.className='sphere-canvas';
 canvas.tabIndex=0;
 canvas.setAttribute('aria-label','Interactive 3D celestial sphere of 78 Tarot cards');
 mount.append(canvas);

 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'high-performance'});
 if(!gl){canvas.remove();throw new Error('WebGL2 unavailable for sphere');}

 const program=makeProgram(gl);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 const vbuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbuf);
 const STRIDE=9*4;
 for(const [loc,size,off] of [[0,3,0],[1,2,12],[2,1,20],[3,1,24],[4,1,28],[5,1,32]]){
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,STRIDE,off);
 }
 const uFocal=gl.getUniformLocation(program,'u_focal');
 const uAspect=gl.getUniformLocation(program,'u_aspect');
 const uNear=gl.getUniformLocation(program,'u_near');
 const uFar=gl.getUniformLocation(program,'u_far');
 const uAtlas=gl.getUniformLocation(program,'u_atlas');
 const uTime=gl.getUniformLocation(program,'u_time');

 let disposed=false,raf=0,elapsed=reduceMotion?FLIGHT_DURATION:0,lastNow=0;
 let yaw=0,velYaw=0;
 let interactive=reduceMotion;
 let choices=[]; // [{id, orientation}]
 const selectedAt=new Map();
 let hoveredId=null,lastHitList=[];
 let drag=null;

 const atlas=buildAtlas(gl,cards,()=>!disposed);

 function resize(){
  const r=mount.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,1.5);
  const w=Math.max(2,Math.round(r.width*dpr)),h=Math.max(2,Math.round(r.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
 }

 function notify(){
  onStateChange({interactive,choices:choices.map(c=>({...c})),hovered:Boolean(hoveredId),elapsed,duration:FLIGHT_DURATION});
 }

 function toggleCard(id){
  if(!interactive)return;
  const idx=choices.findIndex(c=>c.id===id);
  if(idx>=0){
   choices.splice(idx,1);selectedAt.delete(id);
  }else if(choices.length<3){
   choices.push({id,orientation:drawOrientation()});
   selectedAt.set(id,elapsed);
  }
  notify();
 }

 function deselectAt(index){
  if(index<0||index>=choices.length)return;
  const [removed]=choices.splice(index,1);
  selectedAt.delete(removed.id);
  notify();
 }

 function pickRemaining(){
  if(!interactive)elapsed=FLIGHT_DURATION,interactive=true;
  const taken=new Set(choices.map(c=>c.id));
  const pool=cards.filter(c=>!taken.has(c.id));
  while(choices.length<3&&pool.length){
   const idx=Math.floor(Math.random()*pool.length);
   const [c]=pool.splice(idx,1);
   choices.push({id:c.id,orientation:drawOrientation()});
   selectedAt.set(c.id,elapsed);
  }
  notify();
 }

 function skipFlight(){
  if(elapsed<FLIGHT_DURATION){
   elapsed=FLIGHT_DURATION;interactive=true;notify();
  }
 }

 function hitTest(clientX,clientY){
  if(!interactive)return null;
  const rect=canvas.getBoundingClientRect();
  const x=clientX-rect.left,y=clientY-rect.top;
  let best=null;
  for(const item of lastHitList){
   if(hitsQuad(x,y,item.corners)&&(!best||item.depth<best.depth))best=item;
  }
  return best?.id||null;
 }

 /* ---------- Pointer & Keyboard Controls ---------- */
 const onDown=e=>{
  if(!interactive)return;
  canvas.setPointerCapture?.(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false};
  velYaw=0;
 };
 const onMove=e=>{
  if(drag&&drag.id===e.pointerId){
   const dx=e.clientX-drag.x;
   if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>6)drag.moved=true;
   yaw-=dx*.0040;
   velYaw=-dx*.0015;
   drag.x=e.clientX;drag.y=e.clientY;
   return;
  }
  const hit=hitTest(e.clientX,e.clientY);
  if(hit!==hoveredId){
   hoveredId=hit;
   canvas.style.cursor=hit?'pointer':(interactive?'grab':'default');
  }
 };
 const onUp=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const wasClick=!drag.moved;
  drag=null;
  if(wasClick){
   const hit=hitTest(e.clientX,e.clientY);
   if(hit)toggleCard(hit);
  }
 };
 const onKey=e=>{
  if(!interactive)return;
  if(e.key==='ArrowLeft'){yaw-=.18;e.preventDefault();}
  else if(e.key==='ArrowRight'){yaw+=.18;e.preventDefault();}
  else if(e.key==='Enter'||e.key===' '){
   // Pick the card closest to viewport center
   const rect=canvas.getBoundingClientRect();
   const hit=hitTest(rect.left+rect.width*.5,rect.top+rect.height*.5);
   if(hit){toggleCard(hit);e.preventDefault();}
  }
 };

 canvas.addEventListener('pointerdown',onDown);
 canvas.addEventListener('pointermove',onMove);
 canvas.addEventListener('pointerup',onUp);
 canvas.addEventListener('pointercancel',()=>{drag=null});
 canvas.addEventListener('keydown',onKey);

 function tick(now){
  if(disposed)return;
  raf=requestAnimationFrame(tick);
  if(document.hidden){lastNow=now;return;}
  const dt=Math.min(.06,(now-lastNow)/1000||0);lastNow=now;
  elapsed+=dt;

  if(!interactive&&elapsed>=FLIGHT_DURATION){
   interactive=true;
   canvas.style.cursor='grab';
   notify();
  }
  if(!drag&&interactive){
   yaw+=velYaw;
   velYaw*=.92;
  }

  resize();
  atlas.upload();
  const glW=canvas.width,glH=canvas.height;
  const rect=canvas.getBoundingClientRect();
  const vw=rect.width||1,vh=rect.height||1;

  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);

  const camZ=cameraDistance(elapsed);
  const turn=orbitAngle(elapsed);
  const hw=.50,hh=.86;
  const verts=[];
  const hits=[];

  for(let i=0;i<cards.length;i++){
   const card=cards[i],pt=points[i];
   const selTime=selectedAt.get(card.id);
   const selPct=selTime!==undefined?smooth((elapsed-selTime)/.45):0;
   const hovPct=(hoveredId===card.id&&selPct<.1)?1:0;
   const p=cardPose(pt,elapsed,turn,yaw,selPct,hovPct);
   const c0=[p.position[0]-p.right[0]*hw+p.up[0]*hh,p.position[1]-p.right[1]*hw+p.up[1]*hh,p.position[2]-p.right[2]*hw+p.up[2]*hh];
   const c1=[p.position[0]+p.right[0]*hw+p.up[0]*hh,p.position[1]+p.right[1]*hw+p.up[1]*hh,p.position[2]+p.right[2]*hw+p.up[2]*hh];
   const c2=[p.position[0]+p.right[0]*hw-p.up[0]*hh,p.position[1]+p.right[1]*hw-p.up[1]*hh,p.position[2]+p.right[2]*hw-p.up[2]*hh];
   const c3=[p.position[0]-p.right[0]*hw-p.up[0]*hh,p.position[1]-p.right[1]*hw-p.up[1]*hh,p.position[2]-p.right[2]*hw-p.up[2]*hh];
   const corners=[c0,c1,c2,c3];
   const highlight=selPct>.01?(.5+.5*selPct):(hovPct*.38);
   const cardVerts=extrudeCard(corners,p.normal,camZ,i,highlight,1);
   for(let j=0;j<cardVerts.length;j++)verts.push(cardVerts[j]);

   if(interactive){
    const proj=corners.map(c=>projectPt(c,camZ,vw,vh));
    if(proj.every(Boolean)){
     const avgZ=(proj[0].z+proj[1].z+proj[2].z+proj[3].z)*.25;
     if(avgZ>CLIP_NEAR&&avgZ<14)hits.push({id:card.id,corners:proj,depth:avgZ});
    }
   }
  }
  lastHitList=hits;

  gl.useProgram(program);
  gl.bindVertexArray(vao);
  gl.uniform1f(uFocal,focal());
  gl.uniform1f(uAspect,glW/Math.max(1,glH));
  gl.uniform1f(uNear,CAMERA_NEAR);
  gl.uniform1f(uFar,65);
  gl.uniform1f(uTime,elapsed);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas.tex);gl.uniform1i(uAtlas,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbuf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
  gl.drawArrays(gl.TRIANGLES,0,verts.length/9);
 }

 notify();
 raf=requestAnimationFrame(tick);

 return {
  getChoices:()=>choices.map(c=>({...c})),
  isInteractive:()=>interactive,
  skipFlight,
  pickRemaining,
  deselectAt,
  dispose(){
   if(disposed)return;
   disposed=true;cancelAnimationFrame(raf);
   canvas.removeEventListener('pointerdown',onDown);
   canvas.removeEventListener('pointermove',onMove);
   canvas.removeEventListener('pointerup',onUp);
   canvas.removeEventListener('keydown',onKey);
   atlas.dispose();
   if(!gl.isContextLost()){gl.deleteBuffer(vbuf);gl.deleteVertexArray(vao);gl.deleteProgram(program);}
   canvas.remove();
  }
 };
}
