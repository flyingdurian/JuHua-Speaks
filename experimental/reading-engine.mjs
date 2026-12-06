/**
 * Authentic, richly crafted Tarot reading engine for Artemis (Moonlit Lantern · 月下灯).
 * Used when no AI provider is configured, or when the provider fails.
 * Output strictly satisfies validateAiReading() so AI and on-device readings
 * share one seamless ceremonial experience.
 */
import {BY_ID} from '../src/deck.mjs';
import {normalizeReadingRequest} from '../src/reading-contract.mjs';

export {normalizeReadingRequest};

export const POSITION_ZH=Object.freeze({
 Past:'过去',Present:'现在',Future:'未来','Path A':'路径 A','Path B':'路径 B',Guidance:'指引'
});

const MAJOR_LORE=Object.freeze({
 'major-00':{
  en:'the sunlit cliff edge where curiosity outweighs certainty',
  zh:'站在悬崖边缘却依然怀抱好奇的起程瞬间'
 },
 'major-01':{
  en:'all four elements laid upon the altar before a single deliberate gesture',
  zh:'四元素皆已齐备于牌桌之上，只待你清醒落手的一刻'
 },
 'major-02':{
  en:'the quiet lunar veil between what is spoken and what you already know beneath the surface',
  zh:'月光帷幕之后，那些尚未说出口却早已被直觉察觉的深意'
 },
 'major-03':{
  en:'fertile ground where patience, tenderness and creative abundance bloom without force',
  zh:'无需强求，以滋养与丰盛自然生长的沃土'
 },
 'major-04':{
  en:'carved stone authority — clear borders, steady stewardship and the courage to hold the frame',
  zh:'磐石般的秩序与边界——稳住格局、为自己立下清醒的尺度'
 },
 'major-05':{
  en:'living wisdom handed down through shared values, craft and trusted counsel',
  zh:'经由信念、师承与共同价值沉淀下来的定力'
 },
 'major-06':{
  en:'the sacred crossroads of the heart where devotion asks for an undivided yes',
  zh:'心灵的交汇处，真正的选择意味着让行动与内心彼此对齐'
 },
 'major-07':{
  en:'two opposing forces yoked by focused will, turning tension into forward motion',
  zh:'驾驭两股相反的张力，以坚定意志将拉扯化为前行的推力'
 },
 'major-08':{
  en:'quiet, unhurried courage — the lion tamed not by force, but by calm presence',
  zh:'以柔克刚的定力——不是强行压制，而是以沉稳之心驯服内心的风暴'
 },
 'major-09':{
  en:'a single lantern held high in solitude, illuminating just the next honest step',
  zh:'在静默与独处中点亮一盏孤灯，只照见脚下最诚实的那一步'
 },
 'major-10':{
  en:'the turning of a larger wheel where seasons shift and timing rearranges the board',
  zh:'命运之轮缓缓转动，时势与周期正在悄然重写局面'
 },
 'major-11':{
  en:'scales poised in clear daylight, weighing cause, truth and fair exchange without illusion',
  zh:'明镜与天平并举，在毫不回避事实的前提下衡量因果与公平'
 },
 'major-12':{
  en:'a deliberate suspension in mid-air so the world can be seen upside down and newly understood',
  zh:'主动悬置脚步，在倒转的视角里看见原本被忽略的真相'
 },
 'major-13':{
  en:'the clean seasonal threshold where what has finished its work clears room for sunrise',
  zh:'旧章节彻底落幕的清澄关口，为黎明腾出真正的空间'
 },
 'major-14':{
  en:'alchemical pouring between two vessels — blending extremes until the right measure appears',
  zh:'在两只圣杯之间从容调和，将看似对立的力量融成恰如其分的节律'
 },
 'major-15':{
  en:'the shadow lantern revealing which chains are truly locked and which ones you can simply lift off',
  zh:'照见执念与束缚的暗影之镜——分清哪些锁链其实早已松动'
 },
 'major-16':{
  en:'sudden lightning striking a brittle crown so nothing false has to be carried forward',
  zh:'一道清冽闪电劈开摇摇欲坠的旧墙，让你不必再背负虚假的结构'
 },
 'major-17':{
  en:'starlight poured freely over dark water — quiet restoration after a long crossing',
  zh:'暗夜之后倾泻而下的星光与清泉，温柔修复疲惫的信念'
 },
 'major-18':{
  en:'the moonlit path between wild shadows where feelings run deeper than surface facts',
  zh:'月影婆娑的曲径，潜意识与情绪的暗流比表面信息更值得细听'
 },
 'major-19':{
  en:'unmistakable morning warmth — clarity, vitality and truth standing openly in the light',
  zh:'毫无遮掩的晨光与生机——明朗、坦荡，一切都在阳光下清晰可见'
 },
 'major-20':{
  en:'an unmistakable inner summons asking you to rise out of an old skin and answer what is calling',
  zh:'从沉睡中苏醒的号角，召唤你告别旧我、回应内心真正的召唤'
 },
 'major-21':{
  en:'the laurel wreath closing a complete spiral, inviting you across the threshold into a wider chapter',
  zh:'一段完整旅程的圆满合拢，也预示着更广阔的天地正待展开'
 }
});

const SUIT_LORE=Object.freeze({
 wands:{
  elementEn:'Fire',elementZh:'火元素',
  domainEn:'will, creative spark and living momentum',
  domainZh:'意志、创造火花与行动力'
 },
 cups:{
  elementEn:'Water',elementZh:'水元素',
  domainEn:'feeling, intimacy and the tides of the heart',
  domainZh:'情感、联结与内心潮汐'
 },
 swords:{
  elementEn:'Air',elementZh:'风元素',
  domainEn:'clarity, spoken truth and the cutting edge of thought',
  domainZh:'清明思辨、坦诚沟通与决断'
 },
 pentacles:{
  elementEn:'Earth',elementZh:'土元素',
  domainEn:'craft, livelihood and what endures in the tangible world',
  domainZh:'现实根基、耕耘与可触碰的积累'
 }
});

const RANK_WHISPER_EN={
 1:'an unspent seed of new energy',
 2:'a poised balance between two poles',
 3:'early growth beginning to take shape',
 4:'a shelter built for steadiness',
 5:'a friction point that asks for honesty',
 6:'a moment of reciprocal grace and movement',
 7:'a quiet test of resolve and discernment',
 8:'steady motion gathering rhythm',
 9:'the penultimate stretch of hard-won resilience',
 10:'the full weight and culmination of a cycle',
 11:'a messenger carrying fresh curiosity',
 12:'an ardent rider moving swiftly toward its aim',
 13:'inward mastery held with calm maturity',
 14:'commanding stewardship over this whole realm'
};
const RANK_WHISPER_ZH={
 1:'一颗尚未展开却充满潜力的新种子',
 2:'在两股力量之间寻找平衡的节点',
 3:'初具雏形、开始向外延展的生机',
 4:'为了稳固而筑起的停泊与秩序',
 5:'一段带来张力、却逼出真诚的考验',
 6:'流动、回应与彼此承接的转机',
 7:'考验信念与判断力的静默关口',
 8:'持续投入后逐渐加速的节律',
 9:'历经磨砺后临近圆满的坚韧时刻',
 10:'一个周期抵达顶点与满载的回响',
 11:'带着新鲜讯息与好奇心前来的信使',
 12:'怀抱热忱、迅疾奔赴目标的骑士',
 13:'沉静而成熟的内在驾驭力',
 14:'从容掌舵、兼具格局与担当的统领之力'
};

const ROLE_EN={
 Past:'the ground behind you — what shaped this question',
 Present:'the living hearth of the present — what is most active right now',
 Future:'the horizon ahead — where the current current is carrying you',
 Guidance:'the quiet lantern of counsel that holds whichever path you take'
};
const ROLE_ZH={
 Past:'过往的土壤——塑造这个问题的来处',
 Present:'当下的中心——此刻最活跃的能量',
 Future:'前方的地平线——顺着当下流势正在展开的方向',
 Guidance:'跨越选择的明灯——无论走向哪边都值得握紧的指引'
};

const EVIDENCE_EN={
 Past:'Which earlier decision or unspoken habit still quietly sets the terms of this question?',
 Present:'What is one concrete sign of this energy you could point to in your week right now?',
 Future:'If you keep walking at your current pace, what will this look like a month from now — and does your heart want that?',
 'Path A':'What real-world sign over the next two weeks would make you feel genuinely at ease choosing this path?',
 'Path B':'What does this path faithfully protect for you — and what quiet cost does it ask in return?',
 Guidance:'What one small, reversible step would let you live into this counsel before committing everything?'
};
const EVIDENCE_ZH={
 Past:'过去哪一次决定或习惯，至今仍在悄悄决定这个问题的底色？',
 Present:'就在这周里，你能指出哪一个具体的生活片段，印证这股能量正在发生？',
 Future:'如果一切按现在的节奏推进，一个月后你会站在怎样的光景里？那是你内心真正渴望的吗？',
 'Path A':'未来两周内，你需要看见哪一个具体迹象，才会对这条路真正安心？',
 'Path B':'这条路为你守住了什么？又在暗中向你索取怎样的代价？',
 Guidance:'有没有一个当下就能尝试、且可撤回的小行动，能让你先亲身验证这份指引？'
};

function cardArchetypePhrase(card,locale){
 if(MAJOR_LORE[card.id])return MAJOR_LORE[card.id][locale];
 const raw=BY_ID.get(card.id);
 const suit=SUIT_LORE[raw?.suit||'wands'];
 const rank=locale==='zh'?RANK_WHISPER_ZH[raw?.number||1]:RANK_WHISPER_EN[raw?.number||1];
 return locale==='zh'
  ?`${suit.elementZh}（${suit.domainZh}）中的${rank}`
  :`${rank} in the realm of ${suit.elementEn} (${suit.domainEn})`;
}

function roleOf(card,request,locale){
 if(card.position==='Path A'||card.position==='Path B'){
  const label=request.options[card.position==='Path A'?0:1];
  return locale==='zh'?`「${label}」这条路径`:`the path “${label}”`;
 }
 return (locale==='zh'?ROLE_ZH:ROLE_EN)[card.position];
}

function lensNote(lens,locale){
 if(lens==='chinese'){
  return locale==='zh'
   ?'从东方语境里的「势」与人情分寸来看，顺势调心往往胜过硬碰硬。'
   :'Seen through a Chinese relational lens of timing and continuity, tending the underlying balance of relationships and momentum matters more than forcing an abrupt outcome.';
 }
 if(lens==='universal'){
  return locale==='zh'
   ?'剥去神秘外衣，它其实在邀请你观察最真实、可验证的现实线索。'
   :'Stripped of mystique, this card simply asks you to look cleanly at the observable facts and real trade-offs already in front of you.';
 }
 return '';
}

function cardText(card,index,request){
 const reversed=card.orientation==='reversed';
 const q=request.question;
 const zh=request.locale==='zh';
 const lore=cardArchetypePhrase(card,request.locale);
 const prev=index>0?request.cards[index-1]:null;

 if(zh){
  const open=reversed
   ?`${card.zh}以逆位落在「${roleOf(card,request,'zh')}」的位置。它原本承载着${lore}，而当牌面翻转时，这股能量并未消失，而是转向内在——指向「${card.meaning}」。`
   :`${card.zh}正位落在「${roleOf(card,request,'zh')}」的位置，带来${lore}，在此刻清晰映照出「${card.meaning}」。`;
  const bridge=prev
   ?`承接上一张${prev.zh}留下的脉络，${card.zh}像是在回应那股余波，提醒你留意局势如何在这里转弯。`
   :`它为整副牌定下了第一道基调，让你先看清自己正站在怎样的土地上。`;
  const questionTie=`放回你的问题「${q}」里细看：这份能量早已在细节里向你示意——如果你不再被动随波逐流，而是清醒地回应它，局面立刻会松动出新的可能。`;
  const extra=index===1?lensNote(request.lens,'zh'):'';
  return [open,bridge,questionTie,extra].filter(Boolean).join('');
 }

 const open=reversed
  ?`${card.name} arrives reversed in ${roleOf(card,request,'en')}. At its heart, this card carries ${lore}; turned upside down, that current turns inward rather than vanishing — surfacing here as ${card.meaning}.`
  :`${card.name} stands upright in ${roleOf(card,request,'en')}. It evokes ${lore}, illuminating ${card.meaning} right at the center of this place in your spread.`;
 const bridge=prev
  ?`Answering the tone set by ${prev.name} before it, ${card.name} shows how that earlier current shifts as it meets your lived reality.`
  :`As the opening voice of the spread, it names the emotional and practical soil from which the rest of your reading grows.`;
 const questionTie=`Held directly against your question — “${q}” — notice where this archetype is already tapping at the glass, and how differently the scene breathes the moment you meet it deliberately instead of by habit.`;
 const extra=index===1?lensNote(request.lens,'en'):'';
 return [open,bridge,questionTie,extra].filter(Boolean).join(' ');
}

function elementalWeather(cards,locale){
 const suits=cards.map(c=>BY_ID.get(c.id)?.suit).filter(s=>s&&s!=='major');
 const counts=suits.reduce((m,s)=>(m[s]=(m[s]||0)+1,m),{});
 const dominant=Object.entries(counts).find(([,n])=>n>=2)?.[0];
 if(dominant){
  const s=SUIT_LORE[dominant];
  return locale==='zh'
   ?`牌阵中多次出现${s.elementZh}，说明整件事的脉搏紧扣着${s.domainZh}。`
   :`${s.elementEn} returns more than once across your table, centering the heartbeat of this question on ${s.domainEn}.`;
 }
 const uniq=new Set(suits);
 if(uniq.has('wands')&&uniq.has('cups')){
  return locale==='zh'
   ?'火与水同席，意味着渴望行动的冲动正与内心深处的感受对话——既要倾听心意，也别让犹豫熄灭火花。'
   :'Fire and Water share your table, staging a tender dialogue between desire for action and the deeper truth of the heart.';
 }
 if(uniq.has('swords')&&uniq.has('pentacles')){
  return locale==='zh'
   ?'风与土并立，提醒你在清醒思考之外，也要让每一个想法落回现实的节奏与根基。'
   :'Air and Earth meet here, pairing sharp discernment with the patience of tangible, real-world craft.';
 }
 return '';
}

function themeSummary(request){
 const {cards,locale}=request;
 const majors=cards.filter(c=>c.id.startsWith('major-')).length;
 const reversed=cards.filter(c=>c.orientation==='reversed').length;
 const [a,b,c]=cards;
 const weather=elementalWeather(cards,locale);

 if(locale==='zh'){
  const parts=[
   `把三张牌连成一道星轨来看：从${a.zh}的「${a.meaning}」起步，经过${b.zh}此刻的「${b.meaning}」，最终指向${c.zh}所映照的「${c.meaning}」。`
  ];
  if(majors>=2)parts.push(`三张牌中有 ${majors} 张大阿尔卡那，说明这不是一阵短暂的风，而是真正触动人生转折与内在成长的深层课题。`);
  if(weather)parts.push(weather);
  if(reversed>=2)parts.push('多张牌呈逆位，并不是坏兆头，而是牌面在温柔提醒：眼下更需要向内梳理与松绑，而非急于向外冲刺。');
  if(request.spread==='crossroads')parts.push(`塔罗不会替你在「${request.options[0]}」与「${request.options[1]}」之间宣判赢家，而是像月光下的明镜，照清每条路真正的馈赠与隐秘代价。`);
  else parts.push(`回到你心中的发问「${request.question}」：命运并非写在石头上的剧本，而是你此刻觉察之后亲手落下的下一笔。`);
  const ln=lensNote(request.lens,'zh');
  if(ln)parts.push(ln);
  return parts.join('');
 }

 const parts=[
  `Read together as one living arc, your table moves from ${a.name} (${a.meaning}), through the active threshold of ${b.name} (${b.meaning}), and opens toward ${c.name} (${c.meaning}).`
 ];
 if(majors>=2)parts.push(`${majors} of your three cards are Major Arcana — a reader's unmistakable sign that this question touches a larger turning of your life rather than a passing detail.`);
 if(weather)parts.push(weather);
 if(reversed>=2)parts.push('Several reversals gather on the cloth; in Tarot that is never a curse, but a quiet invitation to tend what has been held inward or delayed before pushing forward.');
 if(request.spread==='crossroads')parts.push(`Tarot will not pick a winner between “${request.options[0]}” and “${request.options[1]}”; instead it lays both roads beside one another in clear moonlight so you can see what each one protects and what it asks of you.`);
 else parts.push(`Brought back to your question — “${request.question}” — the cards do not lock your future in stone; they hand you the lantern so your next move is chosen with open eyes.`);
 const ln=lensNote(request.lens,'en');
 if(ln)parts.push(ln);
 return parts.join(' ');
}

export function buildLocalReading(input){
 const request=input?.cards?.[0]?.position?input:normalizeReadingRequest(input);
 const zh=request.locale==='zh';
 const evidence=zh?EVIDENCE_ZH:EVIDENCE_EN;
 const cards=request.cards.map((card,i)=>({
  id:card.id,
  interpretation:cardText(card,i,request),
  evidenceQuestion:evidence[card.position]
 }));
 const last=request.cards[2];
 return {
  mode:'local',
  summary:themeSummary(request),
  cards,
  reflection:zh
   ?`把这三张牌当作月光下的明镜，而不是命运的判决。哪一张牌在翻开的瞬间让你心头微微一震？那份最先涌起的感受，往往比任何书本牌义都更接近你的真心。`
   :`Hold this spread like a moonlit mirror, not a verdict. Which of the three cards stirred something quiet in your chest the moment it turned? That first unmistakable reaction often tells you more truth than any book of meanings.`,
  nextSteps:zh
   ?[
     `今晚花三分钟写下一个真实片段：看看「${last.meaning}」其实已经如何悄悄出现在你的近况里。`,
     `挑一件本周内就能完成、且可随时撤回的小行动，用亲身体验来回应${last.zh}的邀请。`
    ]
   :[
     `Take three quiet minutes tonight to name one real moment where ${last.meaning} is already showing up around your question.`,
     `Choose one small, reversible action this week to test the invitation of ${last.name} in the real world.`
    ]
 };
}

/* ---------- 4th Guidance Card Weaving ---------- */
export function normalizeGuidanceRequest(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new TypeError('Invalid guidance request');
 const request=normalizeReadingRequest(input.request);
 const pick=input.guidancePick;
 if(!pick||typeof pick.id!=='string'||!['upright','reversed'].includes(pick.orientation)||!BY_ID.has(pick.id))
  throw new TypeError('Invalid guidance card');
 if(request.cards.some(c=>c.id===pick.id))throw new TypeError('Guidance card must be drawn from the remaining 75 cards');
 const raw=BY_ID.get(pick.id);
 return {
  request,
  guidance:{id:raw.id,orientation:pick.orientation,name:raw.name,zh:raw.zh,meaning:raw[pick.orientation]}
 };
}

export function buildLocalGuidance({request,guidance}){
 const zh=request.locale==='zh';
 const [a,b,c]=request.cards;
 const rev=guidance.orientation==='reversed';
 const lore=cardArchetypePhrase(guidance,request.locale);
 if(zh){
  return {
   mode:'local',
   card:guidance,
   message:`作为封缄整场占卜的第四张指引牌，${guidance.zh}${rev?'（逆位）':'（正位）'}缓缓落在牌桌边缘。它带来${lore}，在此刻化作「${guidance.meaning}」的温润药引。`+
    `回望你刚刚走过的三张牌——从${a.zh}到${b.zh}，再到${c.zh}——这张指引牌并不推翻任何讯息，而是为你补上最关键的一念定心：面对「${request.question}」，先稳住这份力量，答案自然会水落石出。`,
   blessing:`愿${guidance.zh}的微光随你步出月光圣殿：不必急于看尽全程，只需走好眼前最真诚的一步。`
  };
 }
 return {
  mode:'local',
  card:guidance,
  message:`Drawn from the remaining seventy-five arcana to seal your spread, ${guidance.name}${rev?' (reversed)':' (upright)'} settles beside your three cards. Carrying ${lore}, it offers ${guidance.meaning} as the quiet medicine for this whole reading. `+
   `Placed beside ${a.name}, ${b.name}, and ${c.name}, it does not overwrite what the spread already spoke — it gives you the exact posture to hold as you walk back into “${request.question}”.`,
  blessing:`Carry the lantern of ${guidance.name} with you as you leave the table: you do not need to force the whole horizon at once, only honor the single honest step in front of you.`
 };
}

/* ---------- Follow-Up Dialogue ---------- */
const TIMING=/\b(when|how long|what date|which month|timeline)\b|什么时候|多久|哪一天|几月/i;
const DECIDE=/^\s*(should i|do i|will i|am i|is it right|is it time)\b|\byes or no\b|该不该|要不要|会不会|是不是/i;
const REVERSED_Q=/\brevers(ed|al)\b|逆位|倒过来/i;
const CONNECT_Q=/\b(connect|together|relationship between|link|thread)\b|联系|关系|串起来|共同/i;

export function buildLocalFollowUp(request,message,guidance=null){
 const zh=request.locale==='zh';
 const [a,b,c]=request.cards;
 const name=card=>zh?card.zh:card.name;
 const allCards=guidance?[...request.cards,guidance]:request.cards;

 // Prioritize holistic connection / reversal / timing / decision queries before single-card lookup
 if(CONNECT_Q.test(message)){
  return zh
   ?`把牌面连起来看：${name(a)}是起笔的伏线（${a.meaning}），${name(b)}是此刻正在交锋的转折（${b.meaning}），而${name(c)}则是两者交汇后长出的回响（${c.meaning}）。${guidance?`最后落下的${name(guidance)}像一枚印章，把三股力量稳稳收束在「${guidance.meaning}」之上。`:''}`
   :`Look at the conversation across the cloth: ${name(a)} lays down the root (${a.meaning}), ${name(b)} brings that energy into the living tension of today (${b.meaning}), and ${name(c)} shows what blooms when you meet it (${c.meaning}).${guidance?` And ${name(guidance)} seals the arc by grounding all three in ${guidance.meaning}.`:''}`;
 }

 // Check if seeker named a specific card from their spread
 const mentioned=allCards.find(card=>{
  const low=message.toLowerCase();
  return low.includes(card.name.toLowerCase())||message.includes(card.zh);
 });
 if(mentioned&&!TIMING.test(message)&&!DECIDE.test(message)){
  const rev=mentioned.orientation==='reversed';
  const lore=cardArchetypePhrase(mentioned,request.locale);
  return zh
   ?`你特别提到了${mentioned.zh}${rev?'（逆位）':''}——它承载着${lore}，在这里指向「${mentioned.meaning}」。在你的问题「${request.question}」中，这张牌最想让你留意的，是你在哪一刻最容易忽略自己真实的感受。试着顺着它给的提示，迈出一个温和而清晰的动作。`
   :`You asked closely about ${mentioned.name}${rev?' (reversed)':''} — carrying ${lore}, it speaks here of ${mentioned.meaning}. Within “${request.question}”, this is the card asking you not to rush past what you already sense underneath. Sit with it for a breath and notice what shifts when you honor that thread openly.`;
 }

 if(TIMING.test(message)){
  return zh
   ?`塔罗从不擅长给出写死的日历与确切的时间点。比起追问「什么时候」，${name(c)}更像在轻轻提示你：当哪些现实条件成熟、当你准备好看清「${c.meaning}」时，节奏便会自然推进。留意那几个信号，你就能读出真正的时机。`
   :`Tarot isn't good at exact timing or fixed calendar dates. Rather than “when”, ${name(c)} asks which living conditions need to ripen around ${c.meaning} before the door swings smoothly. Watch for those concrete signals — they will tell you the true timing far more faithfully than a date.`;
 }
 if(DECIDE.test(message)){
  return zh
   ?`牌面不会替你草率说出「是」或「否」——决定权永远握在你自己手里。${name(b)}映照的是此刻的立足点（${b.meaning}），而${name(c)}展开的是顺势而行的方向（${c.meaning}）。${guidance?`再加上指引牌${name(guidance)}（${guidance.meaning}）的托底，`:''}如果你心里已经悄悄偏向某个答案，不妨问自己：是哪一张牌让你最松了一口气？`
   :`The cards won't hand you a flat yes or no — the authorship stays in your hands. ${name(b)} mirrors where your feet rest right now (${b.meaning}), while ${name(c)} traces where that momentum leads (${c.meaning}).${guidance?` Your Guidance card, ${name(guidance)}, adds ${guidance.meaning} as a compass.`:''} If part of you is already leaning one way, ask yourself which card on this table made your shoulders soften.`;
 }
 if(REVERSED_Q.test(message)){
  const revs=allCards.filter(x=>x.orientation==='reversed');
  if(revs.length){
   const r=revs[0];
   return zh
    ?`在牌桌上，逆位绝不是凶兆。以${r.zh}的逆位为例，它意味着「${r.meaning}」的能量正处于向内发酵、蓄力或等待松绑的状态。先温柔觉察内在的卡点，往往比勉强推进更快迎来转机。`
    :`On a Tarot table, a reversal is never a bad omen. With ${r.name} reversed, the energy of ${r.meaning} is simply turning inward — asking for honesty, pacing, or a gentle release before it flows outward again.`;
  }
 }
 return zh
  ?`回到桌上的牌阵：${name(a)}诉说着${a.meaning}，${name(b)}映照着${b.meaning}，${name(c)}指向${c.meaning}。${guidance?`而你的指引牌${name(guidance)}提醒你记住${guidance.meaning}。`:''}就你的追问「${message}」而言，最值得你此刻握在手里的，是${name(b)}那股当下就能亲手改变的力量。`
  :`Returning to the cards before us: ${name(a)} speaks of ${a.meaning}, ${name(b)} mirrors ${b.meaning}, and ${name(c)} opens toward ${c.meaning}.${guidance?` Your Guidance card, ${name(guidance)}, crowns the table with ${guidance.meaning}.`:''} For “${message}”, the place where your hands hold the most leverage right now is ${name(b)} — the living center of your spread.`;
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
 let guidance=null;
 if(input.guidancePick){
  guidance=normalizeGuidanceRequest({request:input.request,guidancePick:input.guidancePick}).guidance;
 }
 return {request,message,history:turns,guidance};
}
