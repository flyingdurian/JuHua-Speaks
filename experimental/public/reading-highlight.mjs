/**
 * Marks a divination passage so the reading is scannable:
 *  - the seeker's question (and named paths) as a moonlit question mark
 *  - card names and their core meanings as grail highlights
 *  - supporting keywords as a lighter key highlight
 * Longer, higher-priority phrases win when two matches overlap.
 * Every non-mark character is escaped.
 */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const RANK={question:3,grail:2,key:1};

function usable(phrase){
 const p=String(phrase??'').trim();
 if(!p)return '';
 if(p.length>=3)return p;
 if(p.length>=1&&/[\u3400-\u9fff]/.test(p))return p;
 return '';
}

export function highlightReading(text,{question='',phrases=[],grail=[],keys=[]}={}){
 const src=String(text??'');
 if(!src)return '';
 const spans=[];
 const push=(phrase,kind)=>{
  const needle=usable(phrase);
  if(!needle)return;
  const hay=src.toLowerCase();
  const find=needle.toLowerCase();
  let from=0;
  while(from<src.length){
   const at=hay.indexOf(find,from);
   if(at<0)break;
   spans.push({start:at,end:at+needle.length,kind});
   from=at+needle.length;
  }
 };
 push(question,'question');
 for(const phrase of phrases)push(phrase,'question');
 for(const phrase of grail)push(phrase,'grail');
 for(const phrase of keys)push(phrase,'key');

 spans.sort((a,b)=>a.start-b.start||(b.end-b.start)-(a.end-a.start)||RANK[b.kind]-RANK[a.kind]);
 const chosen=[];
 let cursor=0;
 for(const span of spans){
  if(span.start<cursor)continue;
  chosen.push(span);
  cursor=span.end;
 }

 let html='';
 let i=0;
 for(const span of chosen){
  html+=esc(src.slice(i,span.start));
  html+=`<mark class="hl hl-${span.kind}">${esc(src.slice(span.start,span.end))}</mark>`;
  i=span.end;
 }
 html+=esc(src.slice(i));
 return html;
}
