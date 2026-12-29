/**
 * A life told in English, by the same few rules as in Turkish (C186): what a sentence is about, what they want, what weighs on them, and the
 * plain facts that stand in the open. Whoever reads the whole of it is the reader; this is for what has to be there at once, on the card and
 * while they are still talking. Used only on a desk that speaks English, so nothing told in Turkish is sorted by it.
 */
import { plain } from './life';
import type { Self } from './hear';
import type { Topic } from './past';

const flat = (s: string) => plain(s.replace(/['’]/g, ''));
const WANTS = /\b(i|we) (really |still |just |also |do |only )*(want|wanna|hope|plan|wish|intend|dream|aim)\b|\bid (really |still )?(like|love) to\b|\b(im|i am|ive been|were) (really |still |also |just )?(hoping|planning|trying|aiming|saving|training|looking forward) (to|for|on|up)\b|\b(my|our) (\w+ )?(goals?|dreams?|plans?|hopes?|aims?)\b/;
const WEIGHS = /\b(worry|worries|worried|worrying|afraid|scared|terrified|anxious|anxiety|nervous|stress|stressed|stressful|overwhelm\w*|exhaust\w*|burn(ed|t) out|lonely|struggl\w*|fed up|dread|regret|guilty|insomnia)\b|\bcant (sleep|focus|stop|keep up|cope|get out)\b|\bdont know (what|how) to\b|\b(tired|sick) of\b|\b(hard|difficult|rough|tough) (time|for me)\b/;
const NOT_NOW = /\b(not|no longer|never|isnt|wasnt|dont) (\w+ )?(worried|worry|afraid|scared|anxious|nervous|stressed)\b/;
const ABOUT: [Topic, RegExp][] = [
  ['kok', /\b(i was born|born and raised|grew up|(im|i am) from|i (live|lived|moved)|we (live|lived|moved)|years old|my name is|childhood|hometown|my (mom|mum|mother|dad|father|parents|grandma|grandmother|grandpa|grandfather|family))\b|^(hi |hello |hey )?(im|i am) \w+( \w+)?$|\b(im|i am) (\d\d|twenty|thirty|forty|fifty|sixty|seventy)\b/],
  ['kim', /\b(friends?|roommates?|flatmates?|housemates?|boyfriend|girlfriend|partner|husband|wife|fiance\w*|brothers?|sisters?|cousins?|seeing|dating|broke up|got married|kids|son|daughter)\b/],
  ['okul', /\b(school|college|university|uni|studied|studying|study|degree|major|minored|graduat\w*|phd|masters|class|classes|course|exams?|thesis|dissertation|scholarship|semester|program|programme)\b/],
  ['is', /\b(work|works|worked|working|job|jobs|boss|manager|company|startup|project|intern\w*|clients?|customers?|office|coworkers?|colleagues?|hired|salary|shift|business)\b/],
];
/** What a sentence of theirs is about; undefined where it says neither. */
export function aboutIn(sentence: string): Topic | undefined {
  const t = flat(sentence); return WEIGHS.test(t) && !NOT_NOW.test(t) ? 'zor' : WANTS.test(t) ? 'istek' : ABOUT.find(([, r]) => r.test(t))?.[0];
}
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70 }, ONES: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 }, TEENS: Record<string, number> = { sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const AGE = new RegExp(`\\b(?:im|i am|i just turned|i turned) (?:(\\d\\d)|(${Object.keys(TEENS).join('|')})|(${Object.keys(TENS).join('|')})(?: (${Object.keys(ONES).join('|')}))?)\\b(?! (?:weeks|months|minutes|hours|miles|percent|pounds|dollars|euros|days|meters|km)\\b)`);
export type InEnglish = { self: Self; job?: string; hard: string[]; heard: Partial<Record<Topic, boolean>> };
/** The plain facts, and which of the things a life is told by have been spoken of. */
export function factsIn(sentences: string[], year: number): InEnglish {
  const out: InEnglish = { self: {}, hard: [], heard: {} }, s = out.self;
  for (const raw of sentences) {
    const t = flat(raw), about = aboutIn(raw), age = AGE.exec(t); if (about) out.heard[about] = true; for (const [id, r] of ABOUT) if (r.test(t)) out.heard[id] = true;
    if (about === 'zor') out.hard.push(raw.trim().replace(/[.!?…]+$/, ''));
    if (age && !s.born) { const n = age[1] ? +age[1] : age[2] ? TEENS[age[2]] : TENS[age[3]] + (ONES[age[4]] ?? 0); if (n > 12 && n < 95) s.born = year - n; }
    // "I live in Columbus, Ohio, with": the town, and not what stands around it.
    const home = /\bI(?:[’']m living| live| moved| just moved) (?:in|to) ((?:New |San |Los |Las |St\. |Saint )?\p{Lu}[\p{L}’'-]+)/u.exec(raw); if (home && !/\b(used to|dont)\b/.test(t)) s.city = home[1];
    if (/\b(im|i am) (still )?(a |an |in )?(\w+ ){0,3}(student|freshman|sophomore|undergrad\w*)\b|\b(im|i am) (still )?studying\b|\bi study\b|\bin my (first|second|third|fourth|final|last|senior|junior) year\b|\b(im|i am) doing (a|my) (phd|masters|degree|mba)\b/.test(t)) s.studies = true;
    const as = /\b(?:I work|I[’']m working|I[’']ve been working|I started working|I got a job) as (?:a|an|the) ([a-z][a-z -]{2,40}?)(?= at\b| for\b| in\b| with\b| and\b|[,.;!?]|$)/.exec(raw); if (as) out.job ??= as[1];
    if (as || /\b(i work|im working|ive been working|i started working|my job|my boss)\b/.test(t)) s.works ??= true;
    if (/\b(im unemployed|im between jobs|i lost my job|i got laid off|im retired|i quit my job|im looking for (a job|work))\b/.test(t)) s.works = false;
    if (/\bmy (girlfriend|boyfriend|partner|fiance\w*)\b|\bive been (seeing|dating)\b/.test(t)) s.love = true; if (/\bmy (husband|wife)\b|\b(im|were) married\b/.test(t)) s.love = s.home = true;
    if (/\b(we broke up|i broke up|im single|we got divorced|im divorced)\b/.test(t)) s.love = s.home = false;
  }
  if (s.studies && s.works === undefined) s.works = false; if (s.love && s.home === undefined) s.home = false; return out;
}
/** Whether a page is in English: a title is given in the desk's own language, and the page may be in another. */
export const inEnglish = (s: string): boolean => ((' ' + s.toLowerCase().replace(/[^\p{L}']+/gu, ' ') + ' ').match(/ (?:the|a|an|and|to|of|is|are|was|i|i'm|i've|we|my|she|he|it|it's|with|for|at|on|in|you|that|this|have|has|had|be) /g)?.length ?? 0) >= 2;
/** Words that stand in every English sentence and so tell of none. */
const SMALL = /^(that|this|these|those|with|have|having|from|they|them|their|there|then|than|when|what|which|would|could|should|about|been|being|were|will|your|youre|just|really|some|more|much|very|into|over|after|before|because|going|gonna|want|wanted|wants|trying|think|thinking|thought|hope|hoping|like|still|also|even|only|every|year|years|week|weeks|month|months|time|next|last|know|make|made|take|took|good|back|well|keep|telling|said|says|does|doing|done|sure|maybe|finally|today|tomorrow|myself|cant|dont|didnt|wont)$/;
export const small = (w: string): boolean => SMALL.test(w);
