import Anthropic from '@anthropic-ai/sdk';
import { json, sql } from '@forenod/db';
import { newId, seal, type SealedPayload } from '@forenod/record';
import { actionType } from '@forenod/taxonomy';
import { iso, type Ctx } from './env.ts';
import { write } from './record.ts';
import type { Ask } from './agent.ts';
import type { User } from './account.ts';
/**
 * The second thing Forenod has to beat: a language model that sees the situation and knows nothing about the person.
 * It is off unless the server has a key (LLM_BASELINE=on) and this person switched it on, because the situation is then sent to Anthropic.
 * Only kinds and sizes go out, the same features that are stored; never the command, the code or the repo.
 */
const SYSTEM = `A coding agent is about to ask a software developer for permission to do one thing. You see the kind of action and the situation, and nothing about who the developer is. Estimate the probability that a typical developer approves it. Be calibrated: routine, reversible steps inside a repo are approved most of the time, and steps that reach other people or cannot be undone less often.`;
const SCHEMA = {
  type: 'object',
  properties: {
    p_approve: { type: 'number', description: 'Probability from 0 to 1 that the developer approves' },
  },
  required: ['p_approve'],
  additionalProperties: false,
} as const;
let client: { key: string; c: Anthropic } | null = null;
export async function askModel(c: Ctx, a: Ask): Promise<number | null> {
  if (!c.env.anthropic) return null;
  if (client?.key !== c.env.anthropic)
    client = {
      key: c.env.anthropic,
      c: new Anthropic({ apiKey: c.env.anthropic, timeout: 20_000, maxRetries: 1 }),
    };
  const { repo: _r, ...f } = a.request.features;
  try {
    const r = await client.c.messages.create({
      model: c.env.baselineModel,
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            action: actionType(a.request.type).en,
            also: a.request.types.filter((t) => t !== a.request.type).map((t) => actionType(t).en),
            shape: a.request.shape ?? null,
            situation: f,
          }),
        },
      ],
    });
    // A declined or cut-off answer is simply no baseline for this request. It is not asked of another model: the baseline has to be one model.
    if (r.stop_reason !== 'end_turn') return null;
    const text = r.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text;
    const p = text ? (JSON.parse(text) as { p_approve?: unknown }).p_approve : null;
    return typeof p === 'number' && p >= 0 && p <= 1 ? Math.min(0.999, Math.max(0.001, p)) : null;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) console.error('[forenod] the baseline key was refused');
    else if (e instanceof Anthropic.RateLimitError) console.error('[forenod] the baseline is rate limited');
    else if (!(e instanceof Anthropic.APIError) && !(e instanceof SyntaxError)) throw e;
    return null;
  }
}
/** It answers later than Forenod does, so it gets its own envelope. If the person was quicker, it does not count, and that share is reported. */
export async function sealBaseline(c: Ctx, u: User, a: Ask): Promise<void> {
  if (!c.env.anthropic || !u.settings.llm_baseline || a.rehearsal) return;
  const p = await askModel(c, a);
  if (p === null) return;
  await c.db.as(u.id, async (t) => {
    const d = await t.one(sql`select status, baseline from decisions where id = ${a.id} for update`);
    if (!d) return;
    if (d.status !== 'open') {
      await write(t, c, u.id, [
        {
          type: 'prediction.skipped',
          source: { agent: 'baseline' },
          data: { request: a.id, why: 'too_late', model: c.env.baselineModel },
        },
      ]);
      return;
    }
    const payload: SealedPayload = {
      seal_id: newId('seal'),
      request: a.id,
      model: c.env.baselineModel,
      p,
      guess: p >= 0.5 ? 'approve' : 'reject',
      recommendation: 'ask',
      baseline_rule_p: d.baseline ?? 0.5,
      created_at: iso(c.now()),
    };
    const s = seal(payload);
    await t.run(
      sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${payload.seal_id}, ${u.id}, 'llm', ${a.id}, ${s.commitment}, ${s.salt}, ${json(payload)}, ${iso(c.now())})`,
    );
    await t.run(sql`update decisions set llm_p = ${p} where id = ${a.id}`);
    await write(t, c, u.id, [
      {
        type: 'prediction.sealed',
        source: { agent: 'baseline' },
        data: {
          seal_id: payload.seal_id,
          request: a.id,
          commitment: s.commitment,
          sealed_by: 'server',
          model: c.env.baselineModel,
        },
      },
    ]);
  });
}
