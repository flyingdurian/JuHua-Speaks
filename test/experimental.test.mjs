import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateAiReading} from '../src/reading-contract.mjs';
import {normalizeReadingRequest,buildLocalReading,buildLocalFollowUp,normalizeFollowUp} from '../experimental/reading-engine.mjs';
import {STRINGS} from '../experimental/public/i18n.mjs';
import {highlightReading} from '../experimental/public/reading-highlight.mjs';

delete process.env.OPENAI_API_KEY;
const {createAppServer}=await import('../experimental/server.mjs');

const base={question:'How should I approach the new job offer?',options:['',''],spread:'insight',lens:'western',locale:'en',deckId:'rws',
 picks:[{id:'major-00',orientation:'upright'},{id:'cups-02',orientation:'reversed'},{id:'major-17',orientation:'upright'}]};

test('local reading satisfies the AI reading contract in both languages',()=>{
 for(const locale of ['en','zh']){
  const request=normalizeReadingRequest({...base,locale});
  const reading=buildLocalReading(request);
  assert.equal(reading.mode,'local');
  const validated=validateAiReading(reading,request);
  assert.deepEqual(validated.cards.map(c=>c.id),['major-00','cups-02','major-17']);
  assert.match(reading.cards[0].interpretation,locale==='zh'?/问题/:/new job offer/);
 }
});

test('local reading reflects spread themes and crossroads options',()=>{
 const reading=buildLocalReading({...base,spread:'crossroads',options:['Accept the offer','Stay put']});
 assert.match(reading.summary,/Major Arcana/);
 assert.match(reading.summary,/Accept the offer/);
 assert.match(reading.cards[0].interpretation,/Accept the offer/);
 assert.match(reading.cards[2].evidenceQuestion,/reversible step/);
});

test('local follow-up handles timing, decisions and open questions',()=>{
 const request=normalizeReadingRequest(base);
 assert.match(buildLocalFollowUp(request,'When will this happen?'),/exact timing/);
 assert.match(buildLocalFollowUp(request,'Should I take it?'),/yes or no/);
 assert.match(buildLocalFollowUp(request,'Tell me more'),/Tell me more/);
 assert.doesNotMatch(buildLocalFollowUp(request,'What should I do first?'),/yes or no/);
 const zh=normalizeReadingRequest({...base,locale:'zh'});
 assert.match(buildLocalFollowUp(zh,'什么时候会有结果？'),/时间/);
});

test('follow-up input is validated',()=>{
 assert.throws(()=>normalizeFollowUp({request:base,message:'x'}),/2–500/);
 assert.throws(()=>normalizeFollowUp({request:base,message:'ok?',history:[{role:'system',text:'hi'}]}),/history/);
 assert.throws(()=>normalizeFollowUp({request:base,message:'ok?',history:Array(13).fill({role:'user',text:'hi'})}),/too long/);
 const ok=normalizeFollowUp({request:base,message:'  What next?  ',history:[{role:'user',text:' a '},{role:'assistant',text:'b'}]});
 assert.equal(ok.message,'What next?');
 assert.equal(ok.history[0].text,'a');
});

test('English and Chinese string tables have identical keys',()=>{
 assert.deepEqual(Object.keys(STRINGS.zh).sort(),Object.keys(STRINGS.en).sort());
});

test('every translation key used by the client exists',async()=>{
 const appSrc=await readFile(new URL('../experimental/public/app.mjs',import.meta.url),'utf8');
 const prismSrc=await readFile(new URL('../experimental/public/prism-reveal.mjs',import.meta.url),'utf8');
 const artemisSrc=await readFile(new URL('../experimental/public/artemis-stage.mjs',import.meta.url),'utf8');
 const used=new Set([...(appSrc+prismSrc+artemisSrc).matchAll(/\bt\('([A-Za-z0-9_]+)'[,)]/g)].map(m=>m[1]));
 for(const n of [1,2,3])used.add('example'+n);
 for(const n of [1,2,3,4])used.add('step'+n);
 for(const b of ['approach','vortex','implosion','detonation','globe','three_piles','pile_shuffle','consolidation'])used.add('beat_'+b);
 for(const p of ['Past','Present','Future','Path A','Path B','Guidance'])used.add('pos_'+p);
 for(const s of ['prismAurora','chromaHolo','celestialGold','moonlitOpal'])used.add('prism_'+s);
 for(const key of used)assert.ok(key in STRINGS.en,`missing string: ${key}`);
});

let server,origin;
before(async()=>{
 server=createAppServer();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 origin=`http://127.0.0.1:${server.address().port}`;
});
after(()=>new Promise(r=>server.close(r)));
const post=(path,body,headers={})=>fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});

test('server reports health and serves the app shell with a strict CSP',async()=>{
 const health=await (await fetch(origin+'/api/health')).json();
 assert.deepEqual(health,{ok:true,ai:false,model:null});
 const page=await fetch(origin+'/');
 assert.equal(page.status,200);
 assert.match(page.headers.get('content-security-policy'),/script-src 'self'/);
 assert.match(await page.text(),/app\.mjs/);
 assert.equal((await fetch(origin+'/src/deck.mjs')).status,200);
 assert.equal((await fetch(origin+'/ritual-engine-3d.mjs')).status,200);
 assert.equal((await fetch(origin+'/vortex-choreography.mjs')).status,200);
 assert.equal((await fetch(origin+'/vortex-atmosphere.mjs')).status,200);
 assert.equal((await fetch(origin+'/celestial-sphere.mjs')).status,200);
 assert.equal((await fetch(origin+'/prism-reveal.mjs')).status,200);
 assert.equal((await fetch(origin+'/artemis-stage.mjs')).status,200);
 assert.equal((await fetch(origin+'/logo-moonlit-lantern.svg')).status,200);
 assert.equal((await fetch(origin+'/assets/artemis/artemis_warm_welcome.webp')).status,200);
 assert.equal((await fetch(origin+'/artemis-faces/artemis-face-warm-welcome.webp')).status,200);
 assert.equal((await fetch(origin+'/artemis-faces/artemis-face-thinking.webp')).headers.get('content-type'),'image/webp');
});

test('divination highlights the question, grail phrases, and keywords without leaking markup',()=>{
 const html=highlightReading('The Star illuminates hope beside “How should I approach the new job offer?”. <script>',{
  question:'How should I approach the new job offer?',
  grail:['The Star'],
  keys:['hope','Star']
 });
 assert.match(html,/<mark class="hl hl-question">How should I approach the new job offer\?<\/mark>/);
 assert.match(html,/<mark class="hl hl-grail">The Star<\/mark>/);
 assert.match(html,/<mark class="hl hl-key">hope<\/mark>/);
 assert.doesNotMatch(html,/hl-key">Star</);
 assert.match(html,/&lt;script&gt;/);
});

test('server only serves allowlisted static files',async()=>{
 for(const path of ['/package.json','/..%2fpackage.json','/src/reading-contract.mjs','/experimental/server.mjs','/assets/rws/../../package.json'])
  assert.equal((await fetch(origin+path)).status,404,path);
});

test('reading endpoint falls back to the local engine without a key',async()=>{
 const res=await post('/api/reading',base);
 assert.equal(res.status,200);
 const {reading,notice}=await res.json();
 assert.equal(reading.mode,'local');
 assert.equal(notice,undefined);
 assert.equal(reading.cards.length,3);
});

test('reading endpoint rejects invalid, cross-origin and oversized requests',async()=>{
 assert.equal((await post('/api/reading',{...base,picks:base.picks.slice(0,2)})).status,400);
 assert.equal((await post('/api/reading',{...base,picks:[base.picks[0],base.picks[0],base.picks[1]]})).status,400);
 assert.equal((await post('/api/reading',base,{Origin:'https://evil.example'})).status,403);
 assert.equal((await post('/api/reading',{...base,question:'x'.repeat(20000)})).status,413);
 const text=await fetch(origin+'/api/reading',{method:'POST',headers:{'Content-Type':'text/plain'},body:'{}'});
 assert.equal(text.status,415);
});

test('follow-up endpoint answers locally',async()=>{
 const res=await post('/api/followup',{request:base,history:[],message:'Should I accept?'});
 assert.equal(res.status,200);
 const body=await res.json();
 assert.equal(body.mode,'local');
 assert.match(body.answer,/yes or no/);
});

test('guidance endpoint weaves a 4th card and rejects duplicates',async()=>{
 const ok=await post('/api/guidance',{request:base,guidancePick:{id:'major-19',orientation:'upright'}});
 assert.equal(ok.status,200);
 const data=await ok.json();
 assert.equal(data.card.id,'major-19');
 assert.match(data.message,/The Sun/);
 assert.ok(data.blessing.length>20);
 const dup=await post('/api/guidance',{request:base,guidancePick:{id:'major-00',orientation:'upright'}});
 assert.equal(dup.status,400);
});
