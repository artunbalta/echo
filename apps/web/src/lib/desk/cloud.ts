import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { keyOf } from '@/lib/sealed';

/**
 * THE READER OF THE LIVE SITE (C151). On one's own computer a model beside the page reads; here there is none, so the same questions,
 * word for word, go to a small paid one. It is asked only for somebody who is signed in, and only after `turn` (`keep.ts`) has counted it.
 *
 * Neither what was told nor what was answered is written to a log.
 */
export const MODEL = 'claude-haiku-5-5';
export const readerOn = (): boolean => !!keyOf('ANTHROPIC_API_KEY') || spare() !== null;
const spare = () => (process.env.NODE_ENV !== 'production' && process.env.FORENOD_DESKS === 'memory' && process.env.FORENOD_READER === 'local' ? true : null);

/** `think`: what is weighed and not only found (which question matters, what is really a plan) is thought over first. */
export async function askCloud(system: string, turns: string[], tokens: number, signal?: AbortSignal, think = false): Promise<string> {
  // Trying it on one's own computer: the model beside the page answers in its place.
  if (spare()) return (await import('@/app/api/dashboard/server')).askMind(system, turns, tokens, signal ?? AbortSignal.timeout(300_000));
  const client = new Anthropic({ apiKey: keyOf('ANTHROPIC_API_KEY'), timeout: 40_000, maxRetries: 2 });
  const r = await client.messages.create(
    {
      model: MODEL,
      // The numbers were set for a model that writes Turkish in fewer pieces.
      max_tokens: Math.max(600, tokens * 3) + (think ? 4000 : 0),
      thinking: think ? { type: 'adaptive' } : { type: 'disabled' },
      output_config: { effort: 'low' },
      system,
      messages: turns.map((content, i) => ({ role: i % 2 ? ('assistant' as const) : ('user' as const), content })),
    },
    { signal },
  );
  // Declined is not "there is nothing in it": the page then keeps what the rules saw.
  if (r.stop_reason === 'refusal') throw Error('declined');
  return r.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
}
