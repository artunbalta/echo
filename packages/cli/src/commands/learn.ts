import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { hostname } from 'node:os';
import { redactText } from '@forenod/taxonomy';
import {
  REVIEW_RULES,
  forkOf,
  kindName,
  readReviews,
  worthKeeping,
  type Learnt,
  type ReadCounts,
  type ReviewIn,
} from '@forenod/taxonomy/reviews.ts';
import { Offline, call, signedIn, type Answer } from '../net.ts';
import { config, home } from '../store.ts';
import { bold, dim, interactive, lang, ok, say, t, table, warn, yes } from '../ui.ts';
import { needSetup } from './everyday.ts';
import type { Flags } from './index.ts';

/**
 * Learning from the past: somebody's own reviews on GitHub (docs/MODEL.md, “What is learnt from reviews”).
 *
 * It runs their own `gh` on their own computer, signed in as they are. Forenod never sees a key of GitHub's and never asks for one. Only
 * their own reviews are asked for, with the titles of what they were on: no code, no diff, nobody else's words. What a remark was about is
 * worked out here, by plain rules and no model. Then they see exactly what would go, and say yes to it or not.
 */
export type Gh = (args: string[]) => { ok: boolean; out: string; missing?: boolean };
export const theirGh: Gh = (args) => {
  const r = spawnSync('gh', args, {
    encoding: 'utf8',
    timeout: 90_000,
    maxBuffer: 64_000_000,
    env: { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', NO_COLOR: '1' },
  });
  return {
    ok: r.status === 0,
    out: r.stdout ?? '',
    ...((r.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT' ? { missing: true } : {}),
  };
};
/** One page of changes they reviewed. `diffHunk`, `path` and `comments` of others are left out on purpose: what is not asked for cannot leak. */
export const QUERY = `query($q: String!, $me: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 25, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest {
      number
      title
      repository { nameWithOwner }
      reviews(author: $me, first: 20) { totalCount nodes {
        id state body submittedAt
        comments(first: 50) { totalCount nodes { id body createdAt } }
      } }
    } }
  }
}`;
/** GitHub lists no more than a thousand for one search. */
export const PAGES = 40;
const DAY = 86_400_000;
const SPAN: Record<string, number> = { d: 1, w: 7, mo: 30.44, y: 365.25 };
/** `12mo`, `90d`, `2y`, `8w`, or a day. */
export function sinceOf(s: string | boolean | undefined, now: number): number | null {
  if (s === undefined || s === true || s === false) return now - 12 * SPAN.mo! * DAY;
  const m = /^(\d{1,4})\s*(d|w|mo|y)$/i.exec(s.trim());
  const at = m
    ? now - Number(m[1]) * SPAN[m[2]!.toLowerCase()]! * DAY
    : /^\d{4}-\d\d-\d\d$/.test(s)
      ? // the day as their own clock has it
        new Date(`${s}T00:00:00`).getTime()
      : NaN;
  return Number.isFinite(at) && at < now ? at : null;
}
const REPO = /^[\w.-]{1,100}\/[\w.-]{1,100}$/;

export interface Got {
  reviews: ReviewIn[];
  changes: number;
  /** how many changes GitHub knows of; more than it lists when it is above a thousand */ known: number;
  /** remarks and reviews past what one page holds */ unread: number;
  /** it stopped answering on the way */ cut: boolean;
}
export function read(
  gh: Gh,
  o: {
    me: string;
    repos: string[];
    since: number;
    /** less, where less is enough */ query?: string;
    /** what they said on those changes before that day as well */ whole?: boolean;
  },
  each: (n: number, of: number) => void = () => {},
): Got | null {
  const day = new Date(o.since).toISOString().slice(0, 10);
  const q = [
    'is:pr',
    `reviewed-by:${o.me}`,
    `-author:${o.me}`,
    `updated:>=${day}`,
    ...o.repos.map((r) => `repo:${r}`),
    'sort:updated-desc',
  ].join(' ');
  const got: Got = { reviews: [], changes: 0, known: 0, unread: 0, cut: false };
  for (let page = 0, after = ''; page < PAGES; page++) {
    const r = gh([
      'api',
      'graphql',
      '-f',
      `query=${o.query ?? QUERY}`,
      '-f',
      `q=${q}`,
      '-f',
      `me=${o.me}`,
      ...(after ? ['-f', `after=${after}`] : []),
    ]);
    let s: any;
    try {
      s = JSON.parse(r.out).data?.search;
    } catch {
      /* an error page */
    }
    if (!s) {
      if (!page) return null;
      got.cut = true;
      break;
    }
    got.known = s.issueCount ?? 0;
    for (const p of s.nodes ?? []) {
      if (!p?.repository) continue;
      got.changes++;
      got.unread += Math.max(0, (p.reviews?.totalCount ?? 0) - (p.reviews?.nodes?.length ?? 0));
      // what a review was before somebody, or a later push, dismissed it: only where that was asked for
      const was = new Map<string, ReviewIn['state']>(
        (p.timelineItems?.nodes ?? [])
          .filter((x: any) => x?.review?.id && x.previousReviewState)
          .map((x: any) => [String(x.review.id), x.previousReviewState]),
      );
      for (const v of p.reviews?.nodes ?? []) {
        if (!v?.submittedAt || (!o.whole && Date.parse(v.submittedAt) < o.since)) continue;
        got.unread += Math.max(0, (v.comments?.totalCount ?? 0) - (v.comments?.nodes?.length ?? 0));
        got.reviews.push({
          id: String(v.id),
          state: (v.state === 'DISMISSED' && was.get(String(v.id))) || v.state,
          body: String(v.body ?? ''),
          at: v.submittedAt,
          repo: String(p.repository.nameWithOwner),
          on: String(p.title ?? ''),
          change: `${p.repository.nameWithOwner}#${p.number ?? p.title}`,
          remarks: (v.comments?.nodes ?? []).map((c: any) => ({
            id: String(c.id),
            body: String(c.body ?? ''),
            at: c.createdAt ?? v.submittedAt,
          })),
        });
      }
    }
    each(got.changes, Math.min(got.known, PAGES * 25));
    if (!s.pageInfo?.hasNextPage || !s.pageInfo.endCursor) break;
    after = s.pageInfo.endCursor;
  }
  return got;
}
/** What goes over the wire for one choice, and nothing besides. */
export interface Sent {
  key: string;
  kind: string;
  way: 'a' | 'b';
  at: string;
  project: string;
  on?: string;
  because?: string;
}
const safe = (s: string): string =>
  redactText(s, { home: home(), host: hostname(), ...(process.env.USER ? { user: process.env.USER } : {}) });
/** The newest of each kind, as many as the point can use, and not one more: what is of no use is not sent. */
export function toSend(all: Learnt[], titles: boolean): Sent[] {
  return worthKeeping(all).map((x) => ({
    // GitHub's own number for it, made unreadable: the same remark is known again, and nobody can look it up
    key: createHash('sha256').update(`github:${x.from}`).digest('hex').slice(0, 24),
    kind: x.kind,
    way: x.way,
    at: new Date(x.at).toISOString(),
    project: safe(x.project).slice(0, 100),
    ...(titles && x.on ? { on: safe(x.on).slice(0, 160) } : {}),
    ...(x.because ? { because: safe(x.because).slice(0, 160) } : {}),
  }));
}
export const num = (n: number): string => n.toLocaleString(lang() === 'tr' ? 'tr-TR' : 'en-GB');
const dayOf = (at: string | number): string =>
  new Intl.DateTimeFormat(lang() === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(at));
const named = (kind: string, way: 'a' | 'b'): [string, string] => {
  const f = forkOf(kind, lang());
  return f ? [f.title, f.options[way === 'a' ? 0 : 1]!.label] : [kind, way];
};
/** What GitHub did not hand over, so that nobody takes a part for the whole. */
export function unread(got: Got): void {
  const more: string[] = [];
  if (got.unread)
    more.push(
      t(
        `${num(got.unread)} more were past what GitHub gives at a time, and were not read.`,
        `${num(got.unread)} tanesi GitHub’ın bir seferde verdiğinden fazlaydı, okunmadı.`,
      ),
    );
  if (got.cut)
    more.push(
      t(
        'GitHub stopped answering on the way, so this is only a part.',
        'GitHub yolda cevap vermeyi kesti, bu yalnız bir kısmı.',
      ),
    );
  else if (got.known > got.changes)
    more.push(
      t(
        `GitHub lists ${num(got.changes)} of your ${num(got.known)} changes at a time: the newest. For the rest, name a repository with --repo.`,
        `GitHub ${num(got.known)} değişikliğin yalnız en yeni ${num(got.changes)} tanesini gösteriyor. Kalanı için --repo ile depo adı ver.`,
      ),
    );
  for (const m of more) say(dim(`  ${m}`));
}
function tell(n: ReadCounts, got: Got, me: string, since: number): void {
  const L = n.left;
  const read = n.remarks;
  const asRemark = n.understood - n.verdicts;
  say(
    t(
      `Read here, with your own gh, signed in as ${bold(me)}. Nothing has left this computer.`,
      `Burada, kendi gh’nla, ${bold(me)} olarak okundu. Bu bilgisayardan hiçbir şey çıkmadı.`,
    ),
  );
  say();
  table([
    [
      bold(num(read)),
      t(
        `remarks of yours read, in ${num(n.reviews)} reviews on ${num(got.changes)} changes since ${dayOf(since)}`,
        `yazdığın not okundu: ${dayOf(since)} gününden beri ${num(got.changes)} değişiklikte ${num(n.reviews)} inceleme`,
      ),
    ],
    [
      bold(num(asRemark)),
      t(
        `understood as a choice${read ? ` (${Math.round((100 * asRemark) / read)} in 100)` : ''}`,
        `bir seçim olarak anlaşıldı${read ? ` (100’de ${Math.round((100 * asRemark) / read)})` : ''}`,
      ),
    ],
    [bold(num(read - asRemark)), t('left out:', 'dışarıda bırakıldı:')],
    ...(
      [
        [
          L.not_understood,
          'about something these rules do not know',
          'bu kuralların bilmediği bir şey hakkında',
        ],
        [L.no_words, 'only code, a suggestion or a quote', 'yalnız kod, öneri ya da alıntı'],
        [L.no_choice, 'thanks, agreement or an answer', 'teşekkür, onay ya da cevap'],
        [L.both_ways, 'asked for it and waved it through at once', 'hem istiyor hem vazgeçiyor'],
      ] as [number, string, string][]
    )
      .filter(([k]) => k)
      .map(([k, en, tr]) => ['', `${num(k)} ${dim(t(en, tr))}`]),
    ...(n.verdicts
      ? [
          [
            bold(num(n.verdicts)),
            t(
              'times you held a change, or let it in with something said',
              'kez bir değişikliği beklettin ya da bir not düşüp geçirdin',
            ),
          ],
        ]
      : []),
    ...(L.silent
      ? [
          [
            bold(num(L.silent)),
            t(
              'approvals without a remark. They do not say what else there was to choose, so nothing is read into them',
              'onayda söz yok. Başka ne seçilebileceğini söylemezler, onlardan bir şey çıkarılmadı',
            ),
          ],
        ]
      : []),
  ]);
  unread(got);
}
function kinds(all: Learnt[]): void {
  const by = new Map<string, { a: number; b: number }>();
  for (const x of all) {
    const k = by.get(x.kind) ?? { a: 0, b: 0 };
    k[x.way]++;
    by.set(x.kind, k);
  }
  say();
  table([
    [
      dim(t('what it was about', 'ne hakkındaydı')),
      dim(t('asked for it', 'istedin')),
      dim(t('let it go', 'geçtin')),
    ],
    ...[...by]
      .sort((x, y) => y[1].a + y[1].b - (x[1].a + x[1].b))
      .map(([k, v]) => [kindName(k, lang()), v.a ? num(v.a) : dim('0'), v.b ? num(v.b) : dim('0')]),
  ]);
}
/** Three of them, spread over the whole: the first three would all be of one afternoon. */
const three = <T>(xs: T[]): T[] =>
  xs.length <= 3 ? xs : [xs[0]!, xs[Math.floor(xs.length / 2)]!, xs[xs.length - 1]!];

export interface Ways {
  gh: Gh;
  ask: typeof yes;
  live: boolean;
  now: number;
}
export async function learn(f: Flags, words: string[] = [], o: Partial<Ways> = {}): Promise<number> {
  if (f.list) return list(f);
  if (f.forget) return forgetIt(f, o.ask ?? yes);
  if (f.add) return (await import('./pretest.ts')).add(words);
  const from = words[0];
  if (from !== 'github') {
    say(
      t(
        'forenod learn github reads your own past reviews, on this computer, and shows what it makes of them.',
        'forenod learn github geçmiş incelemelerini bu bilgisayarda okur, ne anladığını gösterir.',
      ),
    );
    say(
      dim(
        t(
          'Before anything goes out you see it and say yes. --list shows what was learnt, --forget deletes it. --test only tries it on your own past, and sends nothing.',
          'Bir şey gitmeden önce görür ve evet dersin. --list öğrenileni gösterir, --forget siler. --test yalnız kendi geçmişinde dener, bir şey göndermez.',
        ),
      ),
    );
    return from ? 1 : 0;
  }
  return github(f, o);
}
export const badSince = (): void =>
  warn(
    t(
      '--since takes 12mo, 90d, 2y or a day like 2026-01-31.',
      '--since şöyle yazılır: 12mo, 90d, 2y ya da 2026-01-31.',
    ),
  );
/** Which repositories were named, and who is signed in to `gh` here. Null when something is missing: then it has been said. */
export function asker(f: Flags, gh: Gh): { me: string; repos: string[] } | null {
  const repos =
    typeof f.repo === 'string'
      ? f.repo
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean)
      : [];
  const odd = repos.find((r) => !REPO.test(r));
  if (odd || f.repo === true) {
    warn(
      t(
        `A repository is written owner/name${odd ? `, not “${odd}”` : ''}.`,
        `Depo sahip/ad diye yazılır${odd ? `, “${odd}” değil` : ''}.`,
      ),
    );
    return null;
  }
  const who = gh(['api', 'user', '--jq', '.login']);
  const me = who.out.trim();
  if (who.missing || !who.ok || !/^[\w-]{1,60}$/.test(me)) {
    warn(
      who.missing
        ? t(
            'This uses GitHub’s own program, gh, which is not on this computer: https://cli.github.com',
            'Bu, GitHub’ın kendi programı gh ile çalışır, bu bilgisayarda yok: https://cli.github.com',
          )
        : t('gh is not signed in. Run: gh auth login', 'gh giriş yapmamış. Çalıştır: gh auth login'),
    );
    return null;
  }
  return { me, repos };
}
export const noAnswer = (): void =>
  warn(t('GitHub did not answer. Try again in a while.', 'GitHub cevap vermedi. Biraz sonra yine dene.'));
async function github(f: Flags, o: Partial<Ways>): Promise<number> {
  const gh = o.gh ?? theirGh;
  const ask = o.ask ?? yes;
  const live = o.live ?? interactive();
  const now = o.now ?? Date.now();
  const since = sinceOf(f.since, now);
  if (since === null) {
    badSince();
    return 1;
  }
  const who = asker(f, gh);
  if (!who) return 1;
  const { me, repos } = who;
  const tty = !!process.stdout.isTTY;
  const got = read(gh, { me, repos, since }, (n, of) => {
    if (tty) process.stdout.write(`\r${dim(`${num(n)} / ${num(of)}`)} `);
  });
  if (tty) process.stdout.write('\r\x1b[K');
  if (!got) {
    noAnswer();
    return 1;
  }
  const { learnt, counts } = readReviews(got.reviews);
  if (!counts.reviews) {
    say(
      t(
        `There are no reviews of yours since ${dayOf(since)}${repos.length ? ' there' : ''}. --since 3y looks further back.`,
        `${dayOf(since)} gününden beri${repos.length ? ' orada' : ''} incelemen yok. --since 3y daha geriye bakar.`,
      ),
    );
    return 0;
  }
  if (f.test || f.group) {
    const n = await (
      await import('./pretest.ts')
    ).test(
      { learnt, remarks: counts.remarks, since: dayOf(since) },
      {
        group: !!f.group,
        live,
        ask,
        each: (d, of) => {
          if (tty) process.stdout.write(`\r\x1b[K${dim(`${num(d)} / ${num(of)}`)} `);
        },
        done: () => {
          if (tty) process.stdout.write('\r\x1b[K');
        },
      },
    );
    unread(got);
    return n;
  }
  tell(counts, got, me, since);
  if (!learnt.length) return 0;
  kinds(learnt);

  const all = toSend(learnt, f.titles !== false);
  const bare = all.map(({ because: _, ...x }) => x);
  say();
  const some = all.length < learnt.length;
  say(
    t(
      `${bold(some ? `The newest ${num(all.length)} can be learnt from.` : `${num(all.length)} choices can be learnt from.`)}${some ? ' The older ones would add little.' : ''} Three of them, exactly as they would go:`,
      `${bold(some ? `En yeni ${num(all.length)} tanesinden öğrenilebilir.` : `${num(all.length)} seçimden öğrenilebilir.`)}${some ? ' Daha eskileri pek bir şey eklemez.' : ''} Üçü, aynen gideceği gibi:`,
    ),
  );
  for (const x of three(bare)) {
    const [about, chose] = named(x.kind, x.way);
    say();
    say(`  ${about}: ${bold(chose)}`);
    say(dim(`  ${JSON.stringify(x)}`));
  }
  say();
  say(
    dim(
      t(
        'key is a one-way digest, so that nothing is learnt twice. No code, no diff and no sentence of yours is in it. --no-titles leaves the titles here.',
        'key tek yönlü bir özettir, hiçbir şey iki kez öğrenilmesin diye. İçinde kod, fark ya da senin bir cümlen yok. --no-titles başlıkları burada bırakır.',
      ),
    ),
  );
  if (needSetup()) return 0;
  say();
  if (
    !(await ask(
      t(
        `Send these ${num(bare.length)} choices to your Forenod?`,
        `Bu ${num(bare.length)} seçim Forenod’una gitsin mi?`,
      ),
      { assume: !!f.yes },
    ))
  ) {
    say(
      live || f.yes
        ? t('Nothing was sent.', 'Hiçbir şey gönderilmedi.')
        : t(
            'Nothing was sent. Run it in a terminal and say yes, or add --yes.',
            'Hiçbir şey gönderilmedi. Terminalde çalıştırıp evet de ya da --yes ekle.',
          ),
    );
    return 0;
  }
  const sent = await send(bare);
  if (!sent) return 1;
  ok(
    t(
      `Learnt from ${num(sent.taken)}${sent.known ? `. ${num(sent.known)} were known already` : ''}. It bears on “which would they choose?” and never on what an agent may do without asking.`,
      `${num(sent.taken)} seçimden öğrenildi${sent.known ? `. ${num(sent.known)} tanesi zaten biliniyordu` : ''}. “Hangisini seçerdi?” sorusuna ışık tutar, bir ajanın sormadan yapabileceklerine asla.`,
    ),
  );
  // their own sentences are another matter, asked about on their own, and --yes does not answer for them
  const said = all.filter((x) => x.because);
  if (said.length) {
    say();
    say(
      t(
        `In ${num(said.length)} of them you also gave a reason. Those are still here. Three, exactly as they would go:`,
        `${num(said.length)} tanesinde bir de neden yazmışsın. Onlar hâlâ burada. Üçü, aynen gideceği gibi:`,
      ),
    );
    for (const x of three(said)) say(`  “${x.because}”`);
    if (!live)
      say(
        dim(
          t(
            'Your own words only go after a yes in a terminal, and --yes does not count as one.',
            'Kendi sözlerin yalnız terminalde evet dersen gider, --yes bunun yerine geçmez.',
          ),
        ),
      );
    else if (
      await ask(
        t(
          `Keep these ${num(said.length)} lines on your record as well? Only you can read them.`,
          `Bu ${num(said.length)} satır da kaydında dursun mu? Onları yalnız sen okursun.`,
        ),
        { dflt: false },
      )
    ) {
      if (await send(said)) ok(t('They are on your record.', 'Kaydında.'));
    } else say(t('They stay here.', 'Burada kalıyorlar.'));
  }
  say();
  say(
    dim(
      t(
        `See it or delete it: forenod learn --list, forenod learn --forget, or ${config()!.app}/me#past`,
        `Görmek ya da silmek için: forenod learn --list, forenod learn --forget ya da ${config()!.app}/me#past`,
      ),
    ),
  );
  return 0;
}
/** Signed in, or said why not. */
async function reach(path: string, o: { method?: string; body?: unknown } = {}): Promise<Answer | null> {
  try {
    const token = await signedIn();
    if (!token) {
      warn(
        t(
          'Signed out, or no answer from the server. Try forenod login.',
          'Çıkış yapılmış ya da sunucu cevap vermiyor. forenod login dene.',
        ),
      );
      return null;
    }
    const r = await call(path, { token, timeout: 30_000, ...o });
    if (r.status === 200) return r;
    warn(r.json?.message ?? t('That didn’t work. Try again in a while.', 'Olmadı. Biraz sonra yine dene.'));
  } catch (e) {
    if (!(e instanceof Offline)) throw e;
    warn(t('No answer from the server.', 'Sunucu cevap vermiyor.'));
  }
  return null;
}
async function send(rows: Sent[]): Promise<{ taken: number; known: number } | null> {
  const n = { taken: 0, known: 0 };
  for (let i = 0; i < rows.length; i += 400) {
    const r = await reach('/learn', {
      body: { source: 'github', v: REVIEW_RULES, choices: rows.slice(i, i + 400) },
    });
    if (!r) return null;
    n.taken += r.json.taken;
    n.known += r.json.known;
  }
  return n;
}
async function list(f: Flags): Promise<number> {
  if (needSetup()) return 1;
  const r = await reach(`/learn?lang=${lang()}`);
  if (!r) return 1;
  const l = r.json;
  if (!l.total) {
    say(
      t(
        'Nothing from your past was learnt. forenod learn github',
        'Geçmişinden öğrenilmiş bir şey yok. forenod learn github',
      ),
    );
    return 0;
  }
  say(
    t(
      `${bold(num(l.total))} choices read out of your past reviews. ${l.teaching < l.total ? `The newest ${num(l.teaching)} bear` : 'They bear'} on your echo.`,
      `Geçmiş incelemelerinden okunan ${bold(num(l.total))} seçim. ${l.teaching < l.total ? `En yeni ${num(l.teaching)} tanesi` : 'Hepsi'} yankına ışık tutuyor.`,
    ),
  );
  const rows = f.all ? l.rows : l.rows.slice(0, 20);
  for (const x of rows) {
    say();
    say(`  ${x.title}: ${bold(x.chose)}`);
    if (x.because) say(`  “${x.because}”`);
    say(dim(`  ${[dayOf(x.at), x.project, x.on, x.id].filter(Boolean).join(', ')}`));
  }
  say();
  if (l.rows.length > rows.length)
    say(
      dim(t(`${num(l.total - rows.length)} more: --all`, `${num(l.total - rows.length)} tane daha: --all`)),
    );
  say(
    dim(
      t(
        'Delete one: forenod learn --forget <id>. Only your words: --forget words. All of it: --forget.',
        'Birini sil: forenod learn --forget <id>. Yalnız sözlerini: --forget words. Hepsini: --forget.',
      ),
    ),
  );
  return 0;
}
async function forgetIt(f: Flags, ask: typeof yes): Promise<number> {
  if (needSetup()) return 1;
  const what = f.forget === true ? '' : String(f.forget);
  if (
    !what &&
    !(await ask(t('Delete everything learnt from your past?', 'Geçmişinden öğrenilen her şey silinsin mi?'), {
      assume: !!f.yes,
    }))
  ) {
    say(t('Nothing was deleted.', 'Hiçbir şey silinmedi.'));
    return 0;
  }
  const r = await reach(`/learn${what ? `/${encodeURIComponent(what)}` : ''}`, { method: 'DELETE' });
  if (!r) return 1;
  ok(
    what === 'words'
      ? t(
          `Your words are gone from ${num(r.json.gone)} of them.`,
          `${num(r.json.gone)} tanesinden sözlerin silindi.`,
        )
      : t(
          `Gone: ${num(r.json.gone)}. Your echo is worked out again without it.`,
          `Silindi: ${num(r.json.gone)}. Yankın onsuz yeniden hesaplanır.`,
        ),
  );
  return 0;
}
