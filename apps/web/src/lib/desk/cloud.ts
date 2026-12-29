import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { keyOf } from '@/lib/sealed';
import { useOf, type Use } from './spent';

/**
 * THE READER OF THE LIVE SITE (C151). On one's own computer a model beside the page reads; here there is none, so the same questions,
 * word for word, go to a small paid one. It is asked only for somebody who is signed in, and only after `turn` (`keep.ts`) has counted it.
 *
 * Neither what was told nor what was answered is written to a log.
 */
export const MODEL = 'claude-haiku-5-5';
/** For the one question a small model gets wrong: what somebody's coming months turn on (C174). Tried side by side; it costs twenty times as much for the same words and is counted so. */
export const HARD = 'claude-sonnet-5-6', DEARER = 20;
export const readerOn = (): boolean => !!keyOf('ANTHROPIC_API_KEY') || spare() !== null;
const spare = () => (process.env.NODE_ENV !== 'production' && process.env.FORENOD_DESKS === 'memory' && process.env.FORENOD_READER === 'local' ? true : null);

const KEEP = { cache_control: { type: 'ephemeral' as const } };
/** Where the page ends and what is asked of it this time begins. */
const ASKED = /\n\n(?=(?:Sorulan cümleler|Şimdiye kadar bulunanlar|İnsanlar): )/;
/**
 * A page is asked about twenty times over, and most of what is sent is the same each time: what is wanted, the examples, the page. Those are
 * kept where they were read for five minutes and cost a tenth there (C154). The words are the same, only where they are cut is not.
 */
export function messages(turns: string[]) {
  return turns.map((text, i) => {
    const role = i % 2 ? ('assistant' as const) : ('user' as const), last = i === turns.length - 1, at = last ? text.search(ASKED) : -1;
    if (at > 0) return { role, content: [{ type: 'text' as const, text: text.slice(0, at), ...KEEP }, { type: 'text' as const, text: text.slice(at) }] };
    return { role, content: [{ type: 'text' as const, text, ...(i === turns.length - 2 ? KEEP : {}) }] };
  });
}

/** `think`: what is weighed and not only found (which question matters, what is really a plan) is thought over first; `hard` goes to the better one. `cost` hears what each answer used. */
export async function askCloud(system: string, turns: string[], tokens: number, signal?: AbortSignal, think: boolean | 'hard' = false, cost?: (u: Use) => void): Promise<string> {
  // Trying it on one's own computer: the model beside the page answers in its place.
  if (spare()) return (await import('@/app/api/dashboard/server')).askMind(system, turns, tokens, signal ?? AbortSignal.timeout(300_000));
  const client = new Anthropic({ apiKey: keyOf('ANTHROPIC_API_KEY'), timeout: think === 'hard' ? 160_000 : 40_000, maxRetries: think === 'hard' ? 0 : 2 });
  const hard = think === 'hard', model = hard ? HARD : MODEL;
  const r = await client.messages.create(
    {
      model,
      // The numbers were set for a model that writes Turkish in fewer pieces.
      max_tokens: Math.max(600, tokens * 3) + (hard ? 6000 : think ? 4000 : 0),
      thinking: think ? { type: 'adaptive' } : { type: 'disabled' },
      output_config: { effort: 'low' },
      system: [{ type: 'text', text: system, ...(turns.length > 1 ? {} : KEEP) }],
      messages: messages(turns),
    },
    { signal },
  );
  cost?.(useOf(r.usage, hard ? DEARER : 1));
  // Declined is not "there is nothing in it": the page then keeps what the rules saw.
  if (r.stop_reason === 'refusal') throw Error('declined');
  return r.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
}
