/**
 * Moonlit Lantern (月下灯) experimental app server. No npm dependencies.
 *   OPENAI_API_KEY  optional; without it every reading is the local engine.
 *   OPENAI_MODEL    optional; defaults to gpt-4.1-mini.
 *   PORT / HOST     default 4190 / 127.0.0.1.
 * The key never reaches the browser. Card meanings are always re-derived
 * server-side from the card IDs, never trusted from the client.
 */
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateAiReading,AI_RESPONSE_SCHEMA} from '../src/reading-contract.mjs';
import {normalizeReadingRequest,normalizeFollowUp,normalizeGuidanceRequest,buildLocalReading,buildLocalFollowUp,buildLocalGuidance} from './reading-engine.mjs';

const ROOT=resolve(fileURLToPath(new URL('..',import.meta.url)));
const PUBLIC=resolve(ROOT,'experimental/public');
const PORT=Number(process.env.PORT||4190);
const HOST=process.env.HOST||'127.0.0.1';
const UPSTREAM='https://api.openai.com/v1/responses';
const MODEL=process.env.OPENAI_MODEL||'gpt-4.1-mini';
const MAX_BODY=16000;

const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
 '.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const SECURITY={
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
 'Content-Security-Policy':"default-src 'self'; img-src 'self' data: https://commons.wikimedia.org https://upload.wikimedia.org; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};

const SYSTEM_READING=`You are Artemis, a warm, poetic, deeply knowledgeable Tarot reader for Moonlit Lantern (月下灯). Speak like a gifted reader across a moonlit sanctuary table — evocative, soulful, grounded, and unmistakably Tarot-literate (weaving card archetypes, elemental resonances of Fire/Water/Air/Earth, upright vs. reversed inward alchemy, and how the three cards converse with one another). Address the EXACT question in the JSON — never generic textbook definitions. Interpret the three cards in order, then synthesize their living red thread. For a crossroads spread, illuminate both named paths honestly without dictating a winner. For the Chinese lens, honor Chinese cultural context of timing and harmony without equating Tarot with the I Ching. For the universal lens, keep the imagery grounded in observable lived clarity. Tarot is reflective, not deterministic prediction: never invent facts about the person, and avoid legal, medical, or investment advice; if there is urgent safety risk, encourage qualified support. Use the requested language (en = English, zh = Simplified Chinese). Card IDs must match exactly. Return only the required JSON.`;
const SYSTEM_GUIDANCE=`You are Artemis, the Tarot reader for Moonlit Lantern (月下灯). The seeker has just drawn a 4th Guidance Card from the remaining 75 arcana to seal their 3-card reading. Weave this exact 4th card (its orientation, archetype, and element) into their original question and 3-card spread as a warm, lyrical, grounded closing counsel (100–170 words) plus a one-sentence poetic talisman blessing. Return strict JSON: {"message":"...","blessing":"..."}. Use the reading's language (en or zh).`;
const SYSTEM_FOLLOWUP=`You are Artemis, the Tarot reader for Moonlit Lantern (月下灯). Continue an intimate, warm Tarot reflection across the table grounded in the seeker's exact question, their three drawn cards, and any 4th Guidance Card they drew. Be vivid, specific, and concise (under 170 words). Tarot is reflective, not deterministic prediction: no fixed calendar forecasts, no legal/medical/investment instructions. Answer in the reading's language (en = English, zh = Simplified Chinese).`;

const buckets=new Map();
function allow(ip,limit=12,windowMs=10*60*1000){
 const now=Date.now(),entry=buckets.get(ip);
 if(!entry||entry.reset<now){buckets.set(ip,{count:1,reset:now+windowMs});return true}
 entry.count++;return entry.count<=limit;
}
setInterval(()=>{const now=Date.now();for(const [k,v] of buckets)if(v.reset<now)buckets.delete(k)},60000).unref();

function send(res,status,body,headers={}){
 res.writeHead(status,{...SECURITY,'Cache-Control':'no-store',...headers});
 res.end(body);
}
const json=(res,status,data)=>send(res,status,JSON.stringify(data),{'Content-Type':'application/json; charset=utf-8'});

async function readJson(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw Object.assign(new Error('JSON required'),{status:415});
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)throw Object.assign(new Error('Request is too large'),{status:413});chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
 catch{throw Object.assign(new Error('Invalid JSON'),{status:400})}
}

function outputText(body){
 const parts=[];
 for(const item of body?.output||[])if(item.type==='message')for(const part of item.content||[])
  if(part.type==='output_text'&&typeof part.text==='string')parts.push(part.text);
 return parts.join('');
}
async function callModel(payload){
 const res=await fetch(UPSTREAM,{method:'POST',signal:AbortSignal.timeout(40000),
  headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},
  body:JSON.stringify({model:MODEL,store:false,...payload})});
 if(!res.ok)throw new Error(res.status===429?'provider busy':'provider error '+res.status);
 const data=await res.json();
 if(data.status&&data.status!=='completed')throw new Error('incomplete response');
 return outputText(data);
}
async function aiReading(request){
 const text=await callModel({max_output_tokens:1800,
  input:[{role:'system',content:SYSTEM_READING},{role:'user',content:JSON.stringify(request)}],
  text:{format:{type:'json_schema',name:'moonlit_lantern_reading',strict:true,schema:AI_RESPONSE_SCHEMA}}});
 return validateAiReading(JSON.parse(text),request);
}
async function aiGuidance({request,guidance}){
 const context={question:request.question,spread:request.spread,options:request.options,lens:request.lens,locale:request.locale,
  cards:request.cards.map(c=>({position:c.position,name:c.name,orientation:c.orientation,meaning:c.meaning})),
  guidanceCard:{name:guidance.name,orientation:guidance.orientation,meaning:guidance.meaning}};
 const text=await callModel({max_output_tokens:500,input:[
  {role:'system',content:SYSTEM_GUIDANCE},
  {role:'user',content:JSON.stringify(context)}
 ],text:{format:{type:'json_schema',name:'moonlit_lantern_guidance',strict:true,schema:{
  type:'object',properties:{message:{type:'string'},blessing:{type:'string'}},required:['message','blessing'],additionalProperties:false
 }}}});
 const parsed=JSON.parse(text);
 if(typeof parsed.message!=='string'||parsed.message.length<20||typeof parsed.blessing!=='string')throw new Error('Malformed guidance');
 return {mode:'ai',card:guidance,message:parsed.message.slice(0,2200),blessing:parsed.blessing.slice(0,500)};
}
async function aiFollowUp({request,message,history,guidance}){
 const context={question:request.question,spread:request.spread,options:request.options,lens:request.lens,locale:request.locale,
  cards:request.cards.map(c=>({position:c.position,name:c.name,orientation:c.orientation,meaning:c.meaning})),
  ...(guidance?{guidanceCard:{name:guidance.name,orientation:guidance.orientation,meaning:guidance.meaning}}:{})};
 const text=await callModel({max_output_tokens:500,input:[
  {role:'system',content:SYSTEM_FOLLOWUP},
  {role:'user',content:'Reading context: '+JSON.stringify(context)},
  ...history.map(t=>({role:t.role,content:t.text})),
  {role:'user',content:message}
 ]});
 const answer=text.trim();
 if(answer.length<10)throw new Error('empty answer');
 return answer.slice(0,2500);
}

const aiEnabled=()=>Boolean(process.env.OPENAI_API_KEY);
function clientIp(req){return req.socket.remoteAddress||'local'}
function sameOrigin(req){
 const origin=req.headers.origin;
 return !origin||origin===`http://${req.headers.host}`;
}

async function handleApi(req,res,path){
 if(!sameOrigin(req))return json(res,403,{error:'Cross-origin requests are not allowed'});
 if(path==='/api/health'&&req.method==='GET')return json(res,200,{ok:true,ai:aiEnabled(),model:aiEnabled()?MODEL:null});
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 let body;
 try{body=await readJson(req)}catch(e){return json(res,e.status||400,{error:e.message})}
 if(path==='/api/reading'){
  let request;
  try{request=normalizeReadingRequest(body)}catch(e){return json(res,400,{error:e.message})}
  if(aiEnabled()){
   if(!allow(clientIp(req)))return json(res,200,{reading:buildLocalReading(request),notice:'rate-limited'});
   try{return json(res,200,{reading:await aiReading(request)})}
   catch(e){console.warn('AI reading failed, using local engine:',e.message);
    return json(res,200,{reading:buildLocalReading(request),notice:'ai-unavailable'})}
  }
  return json(res,200,{reading:buildLocalReading(request)});
 }
 if(path==='/api/guidance'){
  let input;
  try{input=normalizeGuidanceRequest(body)}catch(e){return json(res,400,{error:e.message})}
  if(aiEnabled()&&allow(clientIp(req)+':guidance',15)){
   try{return json(res,200,await aiGuidance(input))}
   catch(e){console.warn('AI guidance failed, using local engine:',e.message)}
  }
  return json(res,200,buildLocalGuidance(input));
 }
 if(path==='/api/followup'){
  let input;
  try{input=normalizeFollowUp(body)}catch(e){return json(res,400,{error:e.message})}
  if(aiEnabled()&&allow(clientIp(req)+':chat',30)){
   try{return json(res,200,{mode:'ai',answer:await aiFollowUp(input)})}
   catch(e){console.warn('AI follow-up failed, using local engine:',e.message)}
  }
  return json(res,200,{mode:'local',answer:buildLocalFollowUp(input.request,input.message,input.guidance)});
 }
 return json(res,404,{error:'Not found'});
}

function resolveStatic(path){
 if(path==='/'||path==='/index.html')return resolve(PUBLIC,'index.html');
 if(path==='/src/deck.mjs')return resolve(ROOT,'src/deck.mjs');
 if(/^\/src\/ritual-world\/[\w-]+\.mjs$/.test(path))return resolve(ROOT,'.'+path);
 if(/^\/assets\/rws\/[a-z]+-\d{2}\.jpg$/.test(path))return resolve(ROOT,'.'+path);
 if(/^\/assets\/artemis\/[\w-]+\.(?:webp|png)$/.test(path))return resolve(ROOT,'.'+path);
 if(/^\/artemis-faces\/artemis-face-[\w-]+\.webp$/.test(path))return resolve(PUBLIC,'.'+path);
 if(/^\/[\w-]+\.(?:css|mjs|svg)$/.test(path))return resolve(PUBLIC,'.'+path);
 return null;
}

export function createAppServer(){
 return createServer(async(req,res)=>{
  try{
   const path=decodeURIComponent(new URL(req.url||'/','http://local').pathname);
   if(path.startsWith('/api/'))return await handleApi(req,res,path);
   if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'Method Not Allowed');
   const file=resolveStatic(path);
   if(!file||!(file.startsWith(PUBLIC+sep)||file.startsWith(ROOT+sep)))return send(res,404,'Not found');
   const info=await stat(file);if(!info.isFile())return send(res,404,'Not found');
   const body=await readFile(file);
   const cache=path.startsWith('/assets/')||path.startsWith('/artemis-faces/')?'public, max-age=86400':'no-cache';
   send(res,200,req.method==='HEAD'?undefined:body,{'Content-Type':TYPES[extname(file)]||'application/octet-stream','Cache-Control':cache});
  }catch(e){
   if(e?.code==='ENOENT')return send(res,404,'Not found');
   console.error(e);send(res,500,'Server error');
  }
 });
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 createAppServer().listen(PORT,HOST,()=>{
  console.log(`Moonlit Lantern (月下灯) experimental: http://${HOST}:${PORT}`);
  console.log(aiEnabled()?`AI readings: on (${MODEL})`:'AI readings: off — set OPENAI_API_KEY to enable. Local readings are used.');
 });
}
