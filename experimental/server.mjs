/**
 * JuHua Speaks experimental app server. No npm dependencies.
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
import {normalizeReadingRequest,normalizeFollowUp,buildLocalReading,buildLocalFollowUp} from './reading-engine.mjs';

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

const SYSTEM_READING=`You are Artemis, the reader for JuHua Speaks, a thoughtful bilingual Tarot reflection app. Tarot is a reflective tool, not supernatural certainty. Address the EXACT question in the JSON, not generic dictionary definitions. Interpret the three cards in the given order: each card's position, orientation and archetype, and how it bears on the question. Then synthesize the connections and tensions between the cards. For a crossroads spread, compare the two named options without predicting a winner. For the Chinese lens, draw on Chinese cultural context only where relevant; never equate Tarot with the I Ching. For the universal lens, avoid supernatural claims. Do not invent facts about the person. Avoid deterministic predictions and any legal, medical or investment instructions; if there is an urgent safety risk, encourage qualified support. Write warmly and concretely. Use the requested language (en = English, zh = Simplified Chinese). Card IDs must match exactly. Return only the required JSON.`;
const SYSTEM_FOLLOWUP=`You are Artemis, the reader for JuHua Speaks. Continue a Tarot reflection conversation about the reading in the context message. Stay grounded in the person's original question and the three drawn cards. Be warm, specific and brief (under 170 words). Tarot is reflective, not predictive: no deterministic forecasts, no exact timing claims, and no legal, medical or investment instructions; if there is urgent safety risk, encourage qualified support. Answer in the reading's language (en = English, zh = Simplified Chinese).`;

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
  text:{format:{type:'json_schema',name:'juhua_tarot_reading',strict:true,schema:AI_RESPONSE_SCHEMA}}});
 return validateAiReading(JSON.parse(text),request);
}
async function aiFollowUp({request,message,history}){
 const context={question:request.question,spread:request.spread,options:request.options,lens:request.lens,locale:request.locale,
  cards:request.cards.map(c=>({position:c.position,name:c.name,orientation:c.orientation,meaning:c.meaning}))};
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
 if(path==='/api/followup'){
  let input;
  try{input=normalizeFollowUp(body)}catch(e){return json(res,400,{error:e.message})}
  if(aiEnabled()&&allow(clientIp(req)+':chat',30)){
   try{return json(res,200,{mode:'ai',answer:await aiFollowUp(input)})}
   catch(e){console.warn('AI follow-up failed, using local engine:',e.message)}
  }
  return json(res,200,{mode:'local',answer:buildLocalFollowUp(input.request,input.message)});
 }
 return json(res,404,{error:'Not found'});
}

function resolveStatic(path){
 if(path==='/'||path==='/index.html')return resolve(PUBLIC,'index.html');
 if(path==='/src/deck.mjs')return resolve(ROOT,'src/deck.mjs');
 if(/^\/src\/ritual-world\/[\w-]+\.mjs$/.test(path))return resolve(ROOT,'.'+path);
 if(/^\/assets\/rws\/[a-z]+-\d{2}\.jpg$/.test(path))return resolve(ROOT,'.'+path);
 if(/^\/assets\/artemis\/[\w-]+\.(?:webp|png)$/.test(path))return resolve(ROOT,'.'+path);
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
   const cache=path.startsWith('/assets/')?'public, max-age=86400':'no-cache';
   send(res,200,req.method==='HEAD'?undefined:body,{'Content-Type':TYPES[extname(file)]||'application/octet-stream','Cache-Control':cache});
  }catch(e){
   if(e?.code==='ENOENT')return send(res,404,'Not found');
   console.error(e);send(res,500,'Server error');
  }
 });
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 createAppServer().listen(PORT,HOST,()=>{
  console.log(`JuHua Speaks experimental: http://${HOST}:${PORT}`);
  console.log(aiEnabled()?`AI readings: on (${MODEL})`:'AI readings: off — set OPENAI_API_KEY to enable. Local readings are used.');
 });
}
