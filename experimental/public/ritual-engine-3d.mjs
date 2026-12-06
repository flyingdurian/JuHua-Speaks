/**
 * Unified WebGL2 3D card renderer for the experimental Tarot ritual.
 * Renders Landing -> Swirling Vortex -> Globe -> Three Piles -> Resting Deck
 * through ONE persistent shader, camera, and lighting pipeline so the formed
 * deck never snaps, rotates abruptly, or changes appearance at settlement.
 */
import {makeLandingCardEntities,sampleLandingPose,entranceScale,landingAttitude,landingVisible,createVisualSeed} from '/src/ritual-world/OrbitalField.mjs';
import {appendPremiumCard} from '/src/ritual-world/CardSurface.mjs';
import {paintCelestialBack} from '/src/ritual-world/EngravedBack.mjs';
import {PHYSICAL_CARD,sampleChoreography,restingDeckPose,shuffleDuration,shuffleBeat,vortexAtmosphereState} from '/vortex-choreography.mjs';

const ATLAS_COLS=9,ATLAS_ROWS=9,TILE_W=256,TILE_H=448,ATLAS_W=ATLAS_COLS*TILE_W,ATLAS_H=ATLAS_ROWS*TILE_H;
const BACK_SLOT=78,EDGE_SLOT=79;
const slotUv=(slot,u,v)=>[(slot%ATLAS_COLS+2/TILE_W+u*(1-4/TILE_W))/ATLAS_COLS,(Math.floor(slot/ATLAS_COLS)+2/TILE_H+v*(1-4/TILE_H))/ATLAS_ROWS];

const perspective=(aspect,fov=58)=>{
 const q=1/Math.tan(fov*Math.PI/360),n=.08,f=160;
 return new Float32Array([q/aspect,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,2*n*f/(n-f),0]);
};

function compile(gl,type,src){
 const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
 return s;
}

function makeProgram(gl){
 const vert=compile(gl,gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 layout(location=0) in vec3 pos;
 layout(location=1) in vec2 uv;
 layout(location=2) in float brightness;
 uniform mat4 projection;
 out vec2 vUv;
 out float vLight;
 void main(){
  gl_Position=projection*vec4(pos,1.0);
  vUv=uv;
  vLight=brightness;
 }`);
 const frag=compile(gl,gl.FRAGMENT_SHADER,`#version 300 es
 precision mediump float;
 in vec2 vUv;
 in float vLight;
 uniform sampler2D atlas;
 uniform float passAlpha;
 uniform float echoTone;
 out vec4 color;
 void main(){
  vec4 base=texture(atlas,vUv);
  float shade=.72+.30*clamp(vLight,0.0,1.0);
  vec3 lit=base.rgb*shade;
  vec3 tinted=mix(lit,lit*.88+vec3(.16,.13,.22),echoTone);
  color=vec4(tinted,passAlpha);
 }`);
 const p=gl.createProgram();gl.attachShader(p,vert);gl.attachShader(p,frag);gl.linkProgram(p);
 gl.deleteShader(vert);gl.deleteShader(frag);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 return p;
}

function makeAtlas(){
 const canvas=document.createElement('canvas');canvas.width=ATLAS_W;canvas.height=ATLAS_H;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw new Error('2D atlas unavailable');
 ctx.fillStyle='#090f20';ctx.fillRect(0,0,ATLAS_W,ATLAS_H);
 for(let i=0;i<78;i++)paintCelestialBack(ctx,(i%ATLAS_COLS)*TILE_W,Math.floor(i/ATLAS_COLS)*TILE_H,TILE_W,TILE_H);
 paintCelestialBack(ctx,(BACK_SLOT%ATLAS_COLS)*TILE_W,Math.floor(BACK_SLOT/ATLAS_COLS)*TILE_H,TILE_W,TILE_H);
 // Warm champagne-ivory matte cardstock edge
 const ex=(EDGE_SLOT%ATLAS_COLS)*TILE_W,ey=Math.floor(EDGE_SLOT/ATLAS_COLS)*TILE_H;
 ctx.fillStyle='#e2dfd8';ctx.fillRect(ex,ey,TILE_W,TILE_H);
 return {canvas,ctx};
}

export class ExperimentalRitualWorld{
 constructor({mount,cards,faceAssetForId,visualSeed=createVisualSeed(),entranceMode='inside-out',onStatus=()=>{}}){
  if(!mount)throw new Error('ExperimentalRitualWorld requires mount');
  this.mount=mount;this.visualSeed=visualSeed;this.entranceMode=entranceMode;
  this.cards=makeLandingCardEntities(cards,visualSeed);
  this.faceAssetForId=faceAssetForId;this.onStatus=onStatus;
  this.phase='landing';this.shuffleStyle='auto';
  this.elapsed=0;this.last=0;this.lastRendered=0;
  this.shuffleStartedAt=0;this.shuffleLandingAt=0;this.deckFormedAt=0;
  this.startPoses=null;this.paused=false;this.disposed=false;this.contextLost=false;
  this.loadedCount=0;this.failedAssets=[];this.images=[];this.frame=0;

  this.atlas=makeAtlas();
  this.canvas=document.createElement('canvas');
  this.canvas.className='ritual-world-canvas';
  this.canvas.setAttribute('aria-hidden','true');
  mount.append(this.canvas);

  const gl=this.canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'high-performance'});
  if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<Math.max(ATLAS_W,ATLAS_H)){
   this.canvas.remove();throw new Error('WebGL2 unavailable');
  }
  this.gl=gl;this.program=makeProgram(gl);
  this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
  this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  for(const [loc,size,offset] of [[0,3,0],[1,2,12],[2,1,20]]){
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,24,offset);
  }
  this.texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  this.uploadAtlas();
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);

  this.locProj=gl.getUniformLocation(this.program,'projection');
  this.locAtlas=gl.getUniformLocation(this.program,'atlas');
  this.locPassAlpha=gl.getUniformLocation(this.program,'passAlpha');
  this.locEchoTone=gl.getUniformLocation(this.program,'echoTone');

  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.contextLost=true;this.paused=true;onStatus({state:'context-lost'})},{once:true});
  this.loadCardFaces();
  this.resizeObserver=new ResizeObserver(()=>this.resize());
  this.resizeObserver.observe(mount);
  this.tick=this.tick.bind(this);
  this.frame=requestAnimationFrame(this.tick);
 }

 uploadAtlas(){
  const gl=this.gl;if(this.disposed||gl.isContextLost())return;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.atlas.canvas);
 }

 uploadTile(index,image){
  const gl=this.gl;if(this.disposed||gl.isContextLost())return;
  const small=document.createElement('canvas');small.width=TILE_W;small.height=TILE_H;
  small.getContext('2d').drawImage(image,2,2,TILE_W-4,TILE_H-4);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texSubImage2D(gl.TEXTURE_2D,0,(index%ATLAS_COLS)*TILE_W,Math.floor(index/ATLAS_COLS)*TILE_H,gl.RGBA,gl.UNSIGNED_BYTE,small);
 }

 loadCardFaces(){
  const queue=[...this.cards].sort((a,b)=>(Number(b.featured)-Number(a.featured))||a.orbitSlot-b.orbitSlot);
  let i=0;
  for(let w=0;w<4;w++){
   const next=()=>{
    if(this.disposed||i>=queue.length)return;
    const card=queue[i++],img=new Image();img.decoding='async';this.images.push(img);
    img.onload=()=>{
     if(this.disposed)return;
     const x=(card.index%ATLAS_COLS)*TILE_W,y=Math.floor(card.index/ATLAS_COLS)*TILE_H;
     this.atlas.ctx.drawImage(img,x+2,y+2,TILE_W-4,TILE_H-4);
     this.loadedCount++;this.uploadTile(card.index,img);
     if(this.loadedCount===78){
      const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.texture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     }
     img.onload=null;img.onerror=null;this.images.splice(this.images.indexOf(img),1);
     this.onStatus({state:this.phase,loaded:this.loadedCount,cards:78});next();
    };
    img.onerror=()=>{
     if(this.disposed)return;
     this.failedAssets.push(card.id);this.images.splice(this.images.indexOf(img),1);
     this.onStatus({state:this.phase,failed:this.failedAssets.length});next();
    };
    img.src=this.faceAssetForId(card.id);
   };next();
  }
 }

 setPhase(next){
  if(next==='deck_formed'&&this.phase!=='deck_formed')this.deckFormedAt=this.elapsed;
  this.phase=next;
  this.onStatus({state:next,cards:this.cards.length});
 }

 beginAutoShuffle(){
  this.shuffleStyle='auto';
  this.shuffleLandingAt=this.elapsed;
  this.shuffleStartedAt=this.elapsed;
  this.startPoses=null;
  this.setPhase('shuffle_ritual');
 }

 shuffleAgain(){
  const idleAge=Math.max(0,this.elapsed-this.deckFormedAt);
  this.startPoses=this.cards.map(c=>restingDeckPose(c,idleAge));
  this.shuffleStyle='again';
  this.shuffleStartedAt=this.elapsed;
  this.setPhase('shuffle_ritual');
 }

 resetToLanding(){
  this.shuffleStyle='auto';this.shuffleStartedAt=0;this.startPoses=null;
  this.elapsed=0;this.last=0;this.lastRendered=0;
  this.setPhase('landing');
 }

 restartEntrance(mode){
  this.entranceMode=mode;this.elapsed=0;this.last=0;this.lastRendered=0;
 }

 setPaused(v){this.paused=Boolean(v)}

 getShuffleState(){
  const age=Math.max(0,this.elapsed-this.shuffleStartedAt);
  const duration=shuffleDuration(this.shuffleStyle);
  return {
   phase:this.phase,
   style:this.shuffleStyle,
   age,
   duration,
   beat:this.phase==='shuffle_ritual'?shuffleBeat(this.shuffleStyle,age):this.phase
  };
 }

 getVortexAtmosphere(){
  if(this.phase!=='shuffle_ritual')return {intensity:0,progress:0,pulse:0,burst:0};
  return vortexAtmosphereState(this.shuffleStyle,this.elapsed-this.shuffleStartedAt);
 }

 resize(){
  if(this.disposed)return;
  const r=this.mount.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,1.5);
  const w=Math.max(2,Math.round(r.width*dpr)),h=Math.max(2,Math.round(r.height*dpr));
  if(w!==this.canvas.width||h!==this.canvas.height){
   this.canvas.width=w;this.canvas.height=h;
   this.gl.viewport(0,0,w,h);
  }
 }

 tick(now){
  if(this.disposed||this.contextLost)return;
  this.frame=requestAnimationFrame(this.tick);
  if(document.hidden||this.paused)return;
  const dt=Math.min(64,now-this.last||0);this.last=now;this.elapsed+=dt/1000;

  if(this.phase==='shuffle_ritual'){
   const age=this.elapsed-this.shuffleStartedAt;
   if(age>=shuffleDuration(this.shuffleStyle))this.setPhase('deck_formed');
  }
  if(now-this.lastRendered<20)return;
  this.lastRendered=now;

  this.resize();
  const gl=this.gl;
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(this.program);
  gl.bindVertexArray(this.vao);
  gl.uniformMatrix4fv(this.locProj,false,perspective(this.canvas.width/Math.max(1,this.canvas.height)));
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.uniform1i(this.locAtlas,0);

  // Motion echoes during peak vortex spin for luminous speed-trails
  const vAtm=this.getVortexAtmosphere();
  if(this.phase==='shuffle_ritual'&&vAtm.intensity>.25){
   const age=this.elapsed-this.shuffleStartedAt;
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.depthMask(false);gl.uniform1f(this.locEchoTone,.72);
   for(const [lag,alpha] of [[.045,.20],[.095,.10]]){
    const gVerts=[];
    for(let i=0;i<this.cards.length;i++){
     if(i%3!==0)continue;
     const card=this.cards[i];
     const sample=sampleChoreography(card,{
      style:this.shuffleStyle,age:Math.max(0,age-lag),
      landingAt:this.shuffleLandingAt,entranceMode:this.entranceMode,
      startPose:this.startPoses?.[i]||null
     });
     appendPremiumCard(gVerts,{...card,...PHYSICAL_CARD},sample.position,sample.attitude,sample.scale,card.light,slotUv,{backSlot:BACK_SLOT,edgeSlot:EDGE_SLOT});
    }
    if(gVerts.length){
     gl.uniform1f(this.locPassAlpha,alpha*vAtm.intensity);
     gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(gVerts),gl.DYNAMIC_DRAW);
     gl.drawArrays(gl.TRIANGLES,0,gVerts.length/6);
    }
   }
   gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform1f(this.locEchoTone,0);
  }

  // Primary opaque 78-card pass — identical shader across landing, shuffle, AND formed deck!
  gl.uniform1f(this.locPassAlpha,1);gl.uniform1f(this.locEchoTone,0);
  const vertices=[];
  const idleAge=Math.max(0,this.elapsed-this.deckFormedAt);
  const age=this.elapsed-this.shuffleStartedAt;

  for(let i=0;i<this.cards.length;i++){
   const card=this.cards[i];
   if(this.phase==='landing'){
    if(!landingVisible(card,this.elapsed,this.entranceMode))continue;
    const pos=sampleLandingPose(card,this.elapsed,this.entranceMode);
    appendPremiumCard(vertices,card,pos,landingAttitude(card,pos,this.elapsed),entranceScale(card,this.elapsed,this.entranceMode),card.light,slotUv,{backSlot:BACK_SLOT,edgeSlot:EDGE_SLOT});
   }else if(this.phase==='shuffle_ritual'){
    const sample=sampleChoreography(card,{
     style:this.shuffleStyle,age,landingAt:this.shuffleLandingAt,
     entranceMode:this.entranceMode,startPose:this.startPoses?.[i]||null
    });
    appendPremiumCard(vertices,{...card,...PHYSICAL_CARD},sample.position,sample.attitude,sample.scale,card.light,slotUv,{backSlot:BACK_SLOT,edgeSlot:EDGE_SLOT});
   }else{
    const sample=restingDeckPose(card,idleAge);
    appendPremiumCard(vertices,{...card,...PHYSICAL_CARD},sample.position,sample.attitude,sample.scale,card.light,slotUv,{backSlot:BACK_SLOT,edgeSlot:EDGE_SLOT});
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
  gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
 }

 dispose(){
  if(this.disposed)return;
  this.disposed=true;cancelAnimationFrame(this.frame);
  this.resizeObserver?.disconnect();
  for(const img of this.images){img.onload=null;img.onerror=null}
  const gl=this.gl;
  if(!gl.isContextLost()){
   gl.deleteTexture(this.texture);gl.deleteBuffer(this.buffer);
   gl.deleteVertexArray(this.vao);gl.deleteProgram(this.program);
  }
  this.canvas.remove();
 }
}
