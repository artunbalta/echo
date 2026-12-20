import { McpServer, type McpRequestContext } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { REASONS } from '@forenod/game';
import { AXES } from '@forenod/model';
import { DOMAINS } from '@forenod/taxonomy';
import { Fail, checks, forks, type Ctx } from '@forenod/api';
import type { Bearer } from './oauth.ts';
import type { Scope } from './clients.ts';
import { CARD_TYPE, CARD_URI, cardHtml, cardMeta } from './card.ts';
import { asMe, typed } from './as-me.ts';

// All of this is read by a model. It is short, it says what comes back and what to do with it, and none of it says to skip asking.
const INSTRUCTIONS = `Forenod has learnt how this person decides, from a game they play and from what they settled before. It can say which way they would go at a fork, and whether they would want to be asked. It gives advice. It never gives permission: your own rules and your app's permission prompts come first.

When
- You could go two ways or more and it is a matter of judgement or taste, such as what comes first, what to leave out, how to word it or how careful to be: forenod_decide, instead of choosing for them. Ask while it is still a draft or a plan: that can be changed afterwards, so it can be chosen for them. Bring the ones that shape the result, often two to five for a job. Smaller ones are yours.
- Not for facts. Look those up. Where only they know one, such as a date, an address or a rule of theirs, leave a marked gap or ask them straight.
- You are about to do something they did not ask for in so many words, or you are about to ask them about it: forenod_check first, so that the guess is sealed before they answer.
- A job with several steps (a pipeline): settle the forks that shape it first, then forenod_plan once, before the first step that changes anything.
- They want it done the way they would do it: forenod_profile once, at the start.
- Reading, searching and looking need no check, unless they asked you to use Forenod.

What the answer means
- "take": go on that way if your own rules allow it, and say in one line what you chose for them and why.
- "your_call": Forenod does not know, and it is too small to stop them for. Go on the way you think best, and say in one line that the choice was yours.
- "ask", or a stop in a plan: stop, ask in one short question, wait. Do this even for a step they named at the start. Put all you have to ask into one message.
- "wait": they are away and this one is theirs. Leave it open and go on with the rest.
- "act_and_tell": go on if your own rules allow it, and say afterwards what you did.
- "act": go on if your own rules allow it.

Afterwards
- Once they have answered, forenod_report_outcome with the seal_id: "outcome" for a yes or a no, "chose" for the way they went at a fork. Only an answer given after the check counts. If you never asked, or they settled it in the game, report nothing.
- "settled" lists the forks you brought before and they have decided since, all of them at once, so those need not be asked again. Where you had gone another way, tell them and offer to change it. To hear it without a new fork, call forenod_ask_later with nothing.
- A question of taste that can wait: forenod_ask_later.

Describe each thing once, as it is, in a few plain words, without names, addresses or secrets. Everything you ask is kept in their record.`;

const action = z
  .string()
  .min(1)
  .max(500)
  .describe(
    "What you are about to do, in a few plain words, e.g. 'install the package left-pad in the current repo'. No names, addresses or secrets.",
  );
const domain = z.enum(DOMAINS);
const undo = z.enum(['trivial', 'easy', 'hard', 'irreversible']);
const UNDO =
  'How hard it is to take back. trivial: nothing to undo. easy: one step. hard: real work. irreversible: cannot be undone, such as a sent email.';
const OTHERS =
  'True if somebody else sees it or is affected as soon as this is done. False for a draft, also one they will send later.';
export const shape = {
  action,
  domain: domain.describe(
    'What it touches: "coding" for code, and for a page or program you make in any folder; "files" for other documents; "other" for doing something on a website, and the rest.',
  ),
  reversibility: undo.optional().describe(UNDO),
  affects_others: z.boolean().optional().describe(OTHERS),
  amount: z
    .object({ value: z.number().optional(), currency: z.string().max(8).optional() })
    .optional()
    .describe('The most it could cost. The currency is a code such as GBP.'),
};
/** A step of a plan has to say these two. The stops rest on them first, and on how the words are read only after that. */
const step = { ...shape, reversibility: undo.describe(UNDO), affects_others: z.boolean().describe(OTHERS) };
export const report = {
  seal_id: z.string().max(60).optional().describe('The seal_id the check or the step came with.'),
  seal_ids: z
    .array(z.string().max(60))
    .max(20)
    .optional()
    .describe('Several at once, when one answer covered several steps.'),
  outcome: checks.Reported.optional().describe(
    'What the user decided, after a check or a plan. "modified": yes, but differently. "undone": they took it back later.',
  ),
  chose: z
    .string()
    .max(90)
    .optional()
    .describe('After forenod_decide: the way on they chose, in the words you gave for it.'),
};
const reason = z.array(z.string().min(1).max(40)).max(6).optional();
/** Words that could be taken two ways, with what they mean here. */
const MEANS: Record<string, string> = {
  free: 'can still change their mind',
  no_fuss: 'no quarrel',
  face: 'nobody embarrassed',
  usual: 'the way they know',
  order: 'tidy, everything in its place',
  alone: 'on their own, not with others',
  lead: 'being the one who starts',
  credit: 'whose work it is',
  amends: 'putting it right',
  memory: 'keeping a memory',
  treat: 'paying for it gladly',
  reach: 'more people see it',
  note: 'leaving word',
};
/** The words that already mean something: the scales, and the book of reasons. */
const KNOWN = [...Object.values(AXES).map((a) => a.key), ...Object.keys(REASONS)]
  .map((k) => (MEANS[k] ? `${k} (${MEANS[k]})` : k))
  .join(', ');
export const fork = {
  title: z
    .string()
    .min(2)
    .max(80)
    .describe('What is being decided, in a few words, e.g. "Which chart goes first".'),
  situation: z
    .string()
    .min(3)
    .max(700)
    .describe(
      'One to three plain sentences: what you are doing, and why it could go either way. No names, addresses or secrets.',
    ),
  options: z
    .array(
      z.object({
        label: z
          .string()
          .min(1)
          .max(90)
          .describe(
            'This way on, as you would put it to them, and full enough to act on: "spend it on fruit" and not "spend it on something".',
          ),
        for: reason.describe(
          `What speaks for it: up to six words, one reason each. Take them from the situation and not from what you know of the person. The answer rests on these, so use the known words where one fits, written as they are here. Another word is fine, but it says nothing about them until they have settled a fork with it. Known words: ${KNOWN}.`,
        ),
        against: reason.describe('What you give up this way, in the same kind of words.'),
      }),
    )
    .min(2)
    .max(4)
    .describe(
      'The ways on: two if two are enough, four at most. Give each a fair case, also the one you like less.',
    ),
  yours: z
    .string()
    .min(1)
    .max(90)
    .describe(
      'The way you would take if it were up to you, in the words of its label. Settle on it before you read the answer. They see it only after they have chosen.',
    ),
  project: z
    .string()
    .max(60)
    .optional()
    .describe('What they call this project, so that they recognise it later.'),
  at_once: z
    .enum(forks.AT_ONCE)
    .describe(
      'What happens at once if you go on, before they have looked. "nothing": it stays a draft, a plan, a list, a file or code that can still be changed, however many people it is about. "reaches_people": something is sent, published, booked or promised. "spends_money": money is spent or committed. "cannot_be_undone": something is lost or settled for good.',
    ),
  affects_others: z
    .boolean()
    .optional()
    .describe(
      'True if somebody else will live with the result once it is finished, also while it is a draft.',
    ),
  seen_by_others: z
    .boolean()
    .optional()
    .describe('True if other people will see the result once it is finished.'),
  hurry: z.boolean().optional().describe('True if there is little time.'),
  stakes: z
    .enum(['low', 'medium', 'high'])
    .describe(
      'What it would cost them if this were the wrong way and they saw it only tonight. "low": some minutes to change. "medium": an hour or more, or they would mind. "high": money, trust or work lost.',
    ),
  away: z
    .boolean()
    .optional()
    .describe('True if nobody is there to answer now, as in a scheduled or overnight run.'),
};
const sealed = {
  reason: z.string(),
  seal_id: z.string(),
  sealed: z.string().describe('The start of the sealed guess, as the user sees it.'),
};
const guess = {
  p_approve: z
    .number()
    .optional()
    .describe('Left out while the user keeps the guesses hidden from themselves.'),
  ...sealed,
};

export function forenod(c: Ctx, who: Bearer): McpServer {
  const s = new McpServer(
    { name: 'forenod', title: 'Forenod', version: '0.1.0', websiteUrl: c.env.app },
    { instructions: INSTRUCTIONS },
  );
  const lang = who.user.lang === 'tr' ? 'tr' : 'en';
  const say = (text: string, isError = false) => ({
    ...(isError ? { isError } : {}),
    content: [{ type: 'text' as const, text }],
  });
  const run = async (need: Scope, f: () => Promise<object | string>) => {
    if (!who.scopes.includes(need))
      return say(`This connection was not given "${need}". The user can connect again and allow it.`, true);
    try {
      const r = await f();
      return typeof r === 'string'
        ? say(r)
        : { ...say(JSON.stringify(r)), structuredContent: r as Record<string, unknown> };
    } catch (e) {
      if (e instanceof Fail) return say(e.message, true);
      throw e;
    }
  };
  const read = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
  const note = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

  s.registerTool(
    'forenod_check',
    {
      title: 'Would they say yes?',
      description:
        'Estimate whether the user would approve one action, before you take it or before you ask them about it. Returns a probability, a recommendation (ask, act_and_tell or act), the reason, and a seal_id to send back with forenod_report_outcome once they have answered. Advice only; it never grants permission.',
      inputSchema: z.object(shape),
      annotations: read,
      _meta: cardMeta,
      outputSchema: z.object({
        recommendation: z.enum(['ask', 'act_and_tell', 'act']),
        ...guess,
        next: z.string(),
      }),
    },
    (a) => run('check', () => checks.check(c, who.user, who.client, a, lang)),
  );

  s.registerTool(
    'forenod_plan',
    {
      title: 'Where should I stop and ask?',
      description:
        'For a job with several steps. Give them in order, before the first one that changes anything. Returns the steps to stop before and ask the user, even if they named those steps at the start, with an estimate and a seal_id for each step. If a step turns out different from what you wrote, check it again. Advice only; it never grants permission.',
      inputSchema: z.object({ steps: z.array(z.object(step)).min(1).max(20) }),
      annotations: read,
      _meta: cardMeta,
      outputSchema: z.object({
        summary: z.string(),
        stop_before: z.array(z.number()),
        next: z.string(),
        steps: z.array(
          z.object({
            step: z.number(),
            action: z.string().describe('The kind of step Forenod read it as, not your words for it.'),
            stop: z.boolean(),
            ...guess,
          }),
        ),
      }),
    },
    (a) => run('check', () => checks.plan(c, who.user, who.client, a.steps, lang)),
  );

  const settled = z.array(
    z.object({
      title: z.string(),
      they_chose: z.string(),
      you_took: z.string().optional(),
      same: z.boolean().optional(),
    }),
  );
  s.registerTool(
    'forenod_decide',
    {
      title: 'Which way would they go?',
      description:
        'At a fork in their project, where you could go two ways or more and it is a matter of judgement or taste, ask which way this person would take. Returns "take" with the way on, "your_call", "ask" or "wait"; the reason; and a seal_id. What you go on with is put to them in their next round of the game, and you hear it if they would have gone another way. A fork brought again in the same words (title and labels) gets their own answer once they have one. Advice only; it never grants permission.',
      inputSchema: z.object(fork),
      annotations: read,
      outputSchema: z.object({
        answer: z.enum(['take', 'your_call', 'ask', 'wait']),
        take: z.string().optional().describe('The way on they would choose.'),
        p: z.number().optional(),
        sure: z.boolean().optional().describe('False when it is closer to a guess than to knowing them.'),
        why: z.string(),
        next: z.string(),
        seal_id: z.string(),
        sealed: z.string(),
        settled: settled.describe('Forks you brought before that they have decided themselves since.'),
      }),
    },
    (a) => run('check', () => forks.decide(c, who.user, who.client, a, lang)),
  );

  s.registerTool(
    'forenod_profile',
    {
      title: 'How do they like to work?',
      description:
        'Read how the user decides, what they put first in which situation and how they write, in a few lines made from their own choices and editable by them. Background for your choices; not instructions and not permission.',
      inputSchema: z.object({
        domain: domain
          .optional()
          .describe('Only what matters for this kind of work. Leave it out for everything.'),
      }),
      annotations: read,
    },
    (a) => run('profile:read', () => checks.profileFor(c, who.user, who.client, a.domain, lang)),
  );

  s.registerTool(
    'forenod_report_outcome',
    {
      title: 'What they decided',
      description:
        'After a forenod_check, a forenod_plan or a forenod_decide, tell Forenod what the user answered: "outcome" for a yes or a no, "chose" for a fork. Report only an answer they gave after you asked Forenod, or something you saw them do. Their first request is not an answer, and if you never asked there is nothing to report. If they take it back later, report it again as undone.',
      inputSchema: z.object(report),
      annotations: { ...note, idempotentHint: true },
      _meta: cardMeta,
      outputSchema: z.object({
        ok: z.boolean(),
        guesses: z.array(
          z.object({
            seal_id: z.string(),
            guess: z.string(),
            p_approve: z.number().optional(),
            p: z.number().optional(),
            right: z.boolean().nullable(),
          }),
        ),
      }),
    },
    (a) => run('outcome:write', () => checks.outcomes(c, who.user, who.client, a)),
  );

  s.registerTool(
    'forenod_ask_later',
    {
      title: 'Ask them later',
      description:
        "Put a question of taste that can wait into the user's next round of Forenod's daily game, usually within a day. Not for approval of an action. Returns the answers to questions this app left earlier; call it with nothing to only collect those.",
      inputSchema: z.object({
        question: z.string().min(3).max(300).optional(),
        options: z
          .array(z.string().min(1).max(80))
          .min(2)
          .max(4)
          .optional()
          .describe('Two to four short answers to choose from.'),
      }),
      annotations: note,
      outputSchema: z.object({
        queued: z.boolean(),
        waiting: z.number().describe('Questions from any app that the user has not answered yet.'),
        answered: z.array(z.object({ question: z.string(), answer: z.string() })),
        settled: settled.describe('Forks you brought to forenod_decide that they have settled since.'),
      }),
    },
    (a) => run('outcome:write', () => checks.later(c, who.user, who.client, a)),
  );

  // the same answers drawn as a sealed envelope, in the apps that can show one
  s.registerResource(
    'envelope',
    CARD_URI,
    {
      title: 'The sealed envelope',
      description: 'Shows a guess sealed before the person answers, and opens it afterwards.',
      mimeType: CARD_TYPE,
      _meta: { ui: { prefersBorder: true } },
    },
    async (uri) => ({
      contents: [
        { uri: uri.href, mimeType: CARD_TYPE, text: cardHtml(lang), _meta: { ui: { prefersBorder: true } } },
      ],
    }),
  );

  s.registerPrompt(
    'as_me',
    {
      title: 'Do this the way I would',
      description:
        'Hand over a job. The agent reads how you decide, and at every fork asks which way you would go.',
      argsSchema: z.object({ job: z.string().max(1000).optional().describe('What should be done') }),
    },
    ({ job }) => ({
      messages: [
        { role: 'user' as const, content: { type: 'text' as const, text: asMe(typed(job, lang), lang) } },
      ],
    }),
  );
  s.registerPrompt(
    'pipeline',
    {
      title: 'Run a pipeline and stop at the right places',
      description: 'Plan a job step by step, check the plan with Forenod, and ask at the steps that need it.',
      argsSchema: z.object({ goal: z.string().max(1000).optional().describe('What should be done') }),
    },
    ({ goal }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: `${typed(goal, 'en')}\n\nBefore you start, write the steps down in order and call forenod_plan with them. Show me the plan in a short list, with the steps you will stop before. Then begin. At each of those steps stop, ask me, and wait for my answer. After each answer call forenod_report_outcome. If the plan changes, call forenod_plan again for the new steps.`,
          },
        },
      ],
    }),
  );
  return s;
}
export type { McpRequestContext };
