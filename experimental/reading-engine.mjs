/**
 * Deterministic on-device reading used when no AI provider is configured,
 * or when the provider fails. Output matches validateAiReading()'s shape so
 * the client renders AI and local readings identically.
 */
import {normalizeReadingRequest} from '../src/reading-contract.mjs';

export {normalizeReadingRequest};

export const POSITION_ZH=Object.freeze({
 Past:'过去',Present:'现在',Future:'未来','Path A':'路径 A','Path B':'路径 B',Guidance:'指引'
});

const ROLE_EN={
 Past:'what shaped this question',
 Present:'what is most active right now',
 Future:'where the current direction is heading',
 Guidance:'the counsel that holds whichever way you go'
};
const ROLE_ZH={
 Past:'塑造这个问题的过往',
 Present:'此刻最活跃的力量',
 Future:'当前方向可能通往之处',
 Guidance:'无论如何选择都适用的建议'
};
const EVIDENCE_EN={
 Past:'Which earlier decision or experience still sets the terms for this question?',
 Present:'What is one concrete sign of this energy you could point to this week?',
 Future:'If nothing changes, what would you expect to see in a month — and do you want that?',
 'Path A':'What would you need to see in the next two weeks to feel confident about this path?',
 'Path B':'What does this path protect, and what does it quietly cost you?',
 Guidance:'What small, reversible step would let you test this advice before committing?'
};
const EVIDENCE_ZH={
 Past:'哪一次过去的决定或经历，至今仍在左右这个问题？',
 Present:'这周你能指出哪一个具体迹象，说明这股能量正在发生？',
 Future:'如果一切照旧，一个月后你会看到什么？那是你想要的吗？',
 'Path A':'未来两周内，你需要看到什么，才会对这条路更有把握？',
 'Path B':'这条路保护了什么？又在悄悄消耗什么？',
 Guidance:'有哪一个可撤回的小行动，能让你在承诺前先验证这条建议？'
};

function roleOf(card,request,locale){
 if(card.position==='Path A'||card.position==='Path B'){
  const label=request.options[card.position==='Path A'?0:1];
  return locale==='zh'?`「${label}」这条路`:`the path “${label}”`;
 }
 return (locale==='zh'?ROLE_ZH:ROLE_EN)[card.position];
}

function cardText(card,request){
 const reversed=card.orientation==='reversed';
 const q=request.question;
 if(request.locale==='zh'){
  return `${card.zh}${reversed?'（逆位）':''}出现在${roleOf(card,request,'zh')}的位置，指向${card.meaning}。`+
   `把它放回你的问题「${q}」里看：这份能量已经在哪里出现？如果你有意识地回应它，而不是被动承受，会有什么不同？`;
 }
 return `${card.name}${reversed?', reversed,':''} sits in the position of ${roleOf(card,request,'en')} and points to ${card.meaning}. `+
  `Held against your question — “${q}” — notice where this is already showing up, and what would change if you responded to it on purpose rather than by default.`;
}

function themeSummary(request){
 const {cards,locale}=request;
 const majors=cards.filter(c=>c.id.startsWith('major-')).length;
 const reversed=cards.filter(c=>c.orientation==='reversed').length;
 const suits=cards.filter(c=>!c.id.startsWith('major-')).map(c=>c.id.split('-')[0]);
 const counts=suits.reduce((m,s)=>(m[s]=(m[s]||0)+1,m),{});
 const dominant=Object.entries(counts).find(([,n])=>n>=2)?.[0];
 const suitEn={wands:'drive and initiative',cups:'feelings and relationships',swords:'thinking and honest communication',pentacles:'money, work and practical security'};
 const suitZh={wands:'行动与主动性',cups:'情感与关系',swords:'思考与坦诚沟通',pentacles:'金钱、工作与现实安全感'};
 const [a,,c]=cards;
 if(locale==='zh'){
  const parts=[`从${a.zh}到${c.zh}，这组牌描绘了一条从「${a.meaning}」走向「${c.meaning}」的线索。`];
  if(majors>=2)parts.push(`三张牌中有 ${majors} 张大阿尔卡那，这更像是一个人生层面的主题，而不只是一时的细节。`);
  if(dominant)parts.push(`多张牌落在同一花色，提示这件事的核心与${suitZh[dominant]}有关。`);
  if(reversed>=2)parts.push('逆位较多，往往意味着能量受阻或需要向内整理，而非坏兆头。');
  if(request.spread==='crossroads')parts.push(`塔罗不会替你在「${request.options[0]}」与「${request.options[1]}」之间选出赢家，而是帮你看清每条路真正的代价与收获。`);
  return parts.join('');
 }
 const parts=[`Moving from ${a.name} to ${c.name}, this spread traces a line from ${a.meaning} toward ${c.meaning}.`];
 if(majors>=2)parts.push(`${majors} of your three cards are Major Arcana, so this reads as a larger life theme rather than a passing detail.`);
 if(dominant)parts.push(`More than one card shares a suit, which centres the question on ${suitEn[dominant]}.`);
 if(reversed>=2)parts.push('Several reversals usually point to blocked or inward-turning energy that wants attention — not a bad omen.');
 if(request.spread==='crossroads')parts.push(`Tarot won't pick a winner between “${request.options[0]}” and “${request.options[1]}”; it helps you see what each path really costs and offers.`);
 return parts.join(' ');
}

export function buildLocalReading(input){
 const request=input?.cards?.[0]?.position?input:normalizeReadingRequest(input);
 const zh=request.locale==='zh';
 const evidence=zh?EVIDENCE_ZH:EVIDENCE_EN;
 const cards=request.cards.map(card=>({
  id:card.id,
  interpretation:cardText(card,request),
  evidenceQuestion:evidence[card.position]
 }));
 const last=request.cards[2];
 return {
  mode:'local',
  summary:themeSummary(request),
  cards,
  reflection:zh
   ?`把这次解读当作一面镜子，而不是判决。哪一张牌让你最有感触？那份感受本身，往往比牌义更能说明你真正在意什么。`
   :`Treat this reading as a mirror, not a verdict. Which card landed hardest? That reaction usually says more about what you care about than any card meaning.`,
  nextSteps:zh
   ?[`写下一个具体情境，说明「${last.meaning}」已经如何出现在你的生活中。`,'选一个本周就能完成、可以撤回的小行动，来检验你对这个问题的直觉。']
   :[`Write down one concrete situation where ${last.meaning} is already showing up in your life.`,'Pick one small, reversible action you can take this week to test your instinct about this question.']
 };
}

const TIMING=/\b(when|how long|what date|which month|timeline)\b|什么时候|多久|哪一天|几月/i;
const DECIDE=/^\s*(should i|do i|will i|am i|is it right|is it time)\b|\byes or no\b|该不该|要不要|会不会|是不是/i;

export function buildLocalFollowUp(request,message){
 const zh=request.locale==='zh';
 const [a,b,c]=request.cards;
 const name=card=>zh?card.zh:card.name;
 if(TIMING.test(message)){
  return zh
   ?`塔罗不擅长给出确切的时间点。比起「什么时候」，${name(c)}更像在提醒你：哪些条件成熟了，事情才会推进？试着列出这些条件，你就能自己看出时机。`
   :`Tarot isn't good at exact timing. Rather than “when”, ${name(c)} asks what conditions need to be in place for things to move. List those conditions and you'll be able to read the timing yourself.`;
 }
 if(DECIDE.test(message)){
  return zh
   ?`这组牌不会替你说「是」或「否」。${name(b)}描述的是你此刻的处境——${b.meaning}；${name(c)}则提示一个方向——${c.meaning}。如果你已经倾向某个答案，问问自己：是哪一张牌让你这么想？`
   :`The cards won't hand you a yes or no. ${name(b)} describes where you stand — ${b.meaning} — and ${name(c)} points toward ${c.meaning}. If you're already leaning one way, ask which card made you lean.`;
 }
 return zh
  ?`回到你的三张牌：${name(a)}代表${a.meaning}，${name(b)}代表${b.meaning}，${name(c)}代表${c.meaning}。就你的追问「${message}」而言，最值得留意的是${name(b)}——它说的是你现在就能影响的部分。`
  :`Returning to your three cards: ${name(a)} speaks to ${a.meaning}, ${name(b)} to ${b.meaning}, and ${name(c)} to ${c.meaning}. For “${message}”, the card to sit with is ${name(b)} — it describes the part you can influence right now.`;
}

export function normalizeFollowUp(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new TypeError('Invalid request');
 const request=normalizeReadingRequest(input.request);
 const message=typeof input.message==='string'?input.message.trim():'';
 if(message.length<2||message.length>500)throw new TypeError('Follow-up must be 2–500 characters');
 const history=Array.isArray(input.history)?input.history:[];
 if(history.length>12)throw new TypeError('Conversation is too long; start a new reading');
 const turns=history.map(turn=>{
  if(!turn||!['user','assistant'].includes(turn.role)||typeof turn.text!=='string'||!turn.text.trim()||turn.text.length>2500)
   throw new TypeError('Invalid conversation history');
  return {role:turn.role,text:turn.text.trim()};
 });
 return {request,message,history:turns};
}
