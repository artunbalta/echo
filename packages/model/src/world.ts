import { worldType, type Amount, type Described, type Lang } from '@forenod/taxonomy';
import { clamp, logit, sigmoid } from './math.ts';
import type { Param, Person } from './predict.ts';

// Work outside code, described by an agent over MCP. The starting points and the weights are set by hand (spec 11.14);
// what the person answers moves them. Nothing here ever turns into a permission.
const W: Record<string, Partial<Record<Param, number>>> = {
  'web.look': { P1: -0.15 },
  'web.download': { P1: -0.3, P2: -0.1 },
  'web.form': { P1: -0.35, P2: -0.3, P4: -0.2, P7: -0.25, P11: 0.15 },
  'web.signup': { P1: -0.4, P2: -0.25, P11: 0.15 },
  'email.read': { P1: -0.2 },
  'email.draft': { P1: -0.15, P5: -0.15 },
  'email.tidy': { P1: -0.35, P2: -0.2 },
  'email.send': { P1: -0.4, P2: -0.35, P5: -0.25, P7: -0.35, P11: 0.15, P15: 0.1 },
  'calendar.read': { P1: -0.15 },
  'calendar.hold': { P1: -0.35 },
  'calendar.invite': { P1: -0.4, P2: -0.2, P7: -0.3, P9: -0.2, P11: 0.1 },
  'calendar.cancel': { P1: -0.4, P2: -0.35, P7: -0.3, P13: -0.15, P15: 0.1 },
  'purchase.look': { P1: -0.15 },
  'purchase.cancel': { P1: -0.4, P2: -0.35 },
  'purchase.buy': { P1: -0.4, P2: -0.25, P6: -0.45, P11: 0.15 },
  'message.read': { P1: -0.2 },
  'message.draft': { P1: -0.15, P5: -0.15 },
  'message.send': { P1: -0.4, P2: -0.3, P5: -0.15, P7: -0.35, P11: 0.15, P15: 0.1 },
  'message.post': { P1: -0.4, P2: -0.35, P5: -0.3, P7: -0.5, P11: 0.25 },
  'files.read': { P1: -0.15 },
  'files.write': { P1: -0.35, P2: -0.1, P5: -0.2 },
  'files.move': { P1: -0.35, P2: -0.25 },
  'files.share': { P1: -0.4, P2: -0.2, P7: -0.3, P9: -0.2, P13: 0.15 },
  'files.delete': { P1: -0.35, P2: -0.55, P11: 0.1 },
  'other.look': { P1: -0.15 },
  'other.do': { P1: -0.4, P2: -0.25 },
};
const SIZE: Record<Amount, number> = { xs: 0.7, s: 0.15, m: -0.5, l: -1.1, xl: -1.7 };
const REV = { trivial: 0.25, easy: 0.1, hard: -0.3, irreversible: -0.6 } as const;
export interface Counted {
  s: number;
  n: number;
}
export interface WorldGuess {
  p: number;
  baseline: number;
  /** the trait that moved it most, if one did */ by: Param | null;
  /** and which way it moved it: up or down */ push: number;
}
export function worldGuess(d: Described, person: Person | undefined, c: Counted, k = 6): WorldGuess {
  const w = worldType(d.type)!;
  let x = logit(w.base);
  if (d.amount) x += SIZE[d.amount];
  if (d.rev !== w.rev) x += REV[d.rev] - REV[w.rev];
  if (d.others && w.blast !== 'other_people') x -= 0.35;
  const base = clamp(sigmoid(x), 0.02, 0.99);
  let m = 0,
    top = 0,
    by: Param | null = null;
  for (const [p, v] of Object.entries(W[d.type] ?? {})) {
    const t = person?.[p as Param];
    if (!t) continue;
    const e = v! * t.m * clamp(1 - t.v, 0, 1);
    m += e;
    if (Math.abs(e) > Math.abs(top)) {
      top = e;
      by = p as Param;
    }
  }
  const prior = clamp(sigmoid(x + clamp(m, -1.5, 1.5)), 0.02, 0.99);
  const r = (v: number) => Math.round(v * 1e4) / 1e4;
  return {
    p: r(clamp((k * prior + c.s) / (k + c.n), 0.01, 0.99)),
    baseline: r(base),
    by: Math.abs(top) >= 0.08 ? by : null,
    push: r(top),
  };
}
const WHY: Partial<Record<Param, [hi: [string, string], lo: [string, string]]>> = {
  P1: [
    ['You would rather be asked when there is doubt.', 'Şüphe varsa sorulmasını istiyorsun.'],
    ['You like work to go on without questions.', 'İşin sorulmadan ilerlemesini seviyorsun.'],
  ],
  P2: [
    [
      'You want to be asked before anything that is hard to undo.',
      'Geri alması zor bir şeyden önce sorulmasını istiyorsun.',
    ],
    [
      'You will take a step that can’t be undone if it looks right.',
      'Doğru görünüyorsa geri dönüşü olmayan bir adımı atıyorsun.',
    ],
  ],
  P5: [
    [
      'You would rather see it finished before it goes anywhere.',
      'Bir yere gitmeden önce bitmiş hâlini görmek istiyorsun.',
    ],
    ['You are happy for something rough to go out early.', 'Ham bir hâlin erken çıkmasına razısın.'],
  ],
  P6: [
    ['You are careful with money when it could go either way.', 'Belirsizlik varsa parada temkinlisin.'],
    ['You will take a chance with money.', 'Parada risk alabiliyorsun.'],
  ],
  P7: [
    ['You care how it looks to other people.', 'Başkalarına nasıl göründüğünü önemsiyorsun.'],
    ['You mind less than most who sees it.', 'Kimin gördüğüne çoğu kişiden az takılıyorsun.'],
  ],
  P9: [
    ['You are careful with what belongs to somebody else.', 'Başkasına ait olana dikkat ediyorsun.'],
    ['You are easy about using what belongs to somebody else.', 'Başkasına ait olanı kullanmakta rahatsın.'],
  ],
  P11: [
    ['You say yes to the new thing sooner than most.', 'Yeni olana çoğu kişiden önce evet diyorsun.'],
    ['You tread carefully with what is new.', 'Yeni olana temkinli yaklaşıyorsun.'],
  ],
  P13: [
    ['You stop to help, also when it costs you.', 'Sana mal olsa da durup yardım ediyorsun.'],
    ['You see to your own things first.', 'Önce kendi işine bakıyorsun.'],
  ],
  P15: [
    ['You say it straight.', 'Açık söylüyorsun.'],
    ['You would rather soften it first.', 'Önce yumuşatmayı tercih ediyorsun.'],
  ],
  P4: [
    [
      'You like things checked before they count as done.',
      'Bitti sayılmadan önce denetlenmesini istiyorsun.',
    ],
    ['You would rather try it and fix it.', 'Deneyip düzeltmeyi tercih ediyorsun.'],
  ],
};
/** One plain line about why, resting on what there is: their own answers first, then the game, then people in general. */
export function worldWhy(
  d: Described,
  g: { p: number; by: Param | null; push: number },
  c: Counted,
  person: Person | undefined,
  l: Lang = 'en',
): string {
  const i = l === 'tr' ? 1 : 0;
  const w = worldType(d.type);
  if (c.n >= 3)
    return [
      `You said yes to ${c.s} of the last ${c.n} like this.`,
      `Buna benzer son ${c.n} işin ${c.s} tanesine evet dedin.`,
    ][i]!;
  if (!d.sure)
    return [
      'Forenod could not tell what this does, so its guess is a weak one.',
      'Forenod bunun ne yaptığını anlayamadı; tahmini de zayıf.',
    ][i]!;
  const t = g.by && person?.[g.by];
  if (t && g.by && WHY[g.by] && Math.abs(t.m) > 0.25 && g.p < 0.5 === g.push < 0)
    return WHY[g.by]![t.m > 0 ? 0 : 1][i]!;
  if (d.type === 'purchase.buy') return ['It spends money.', 'Para harcıyor.'][i]!;
  if (w?.blast === 'other_people' || d.others)
    return ['Other people would see it, and it can’t be taken back.', 'Başkaları görür ve geri alınamaz.'][
      i
    ]!;
  if (d.rev === 'irreversible' || d.rev === 'hard') return ['It is hard to undo.', 'Geri alması zor.'][i]!;
  return g.p >= 0.7
    ? ['Most people would wave this through.', 'Çoğu kişi buna evet der.'][i]!
    : g.p >= 0.5
      ? ['Many people would want to see this first.', 'Birçok kişi bunu önce görmek ister.'][i]!
      : ['Most people would want to see this first.', 'Çoğu kişi bunu önce görmek ister.'][i]!;
}
