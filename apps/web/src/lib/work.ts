import { isNever, mayI, nameOf, wantsTo } from '@forenod/taxonomy';
import { sayIn, type Lang } from './say';

export const AGENT: Record<string, string> = {
  claude_code: 'Claude Code',
  codex: 'Codex',
  cursor: 'Cursor',
  mcp: 'MCP',
};
export const agentName = (a: string | null | undefined): string => (a ? (AGENT[a] ?? a) : 'Claude Code');
export { isNever, mayI, nameOf, wantsTo };

const HOUR = new Map<string, Intl.DateTimeFormat>();
const fmt = (lang: Lang, tz: string | undefined, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
  const k = `${lang}|${tz}|${JSON.stringify(o)}`;
  let f = HOUR.get(k);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', { ...o, timeZone: tz });
    } catch {
      f = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', o);
    }
    HOUR.set(k, f);
  }
  return f;
};
export const clock = (at: string | number | Date, lang: Lang, tz?: string): string =>
  fmt(lang, tz, { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(at));
export const day = (at: string | number | Date, lang: Lang, tz?: string): string =>
  fmt(lang, tz, { day: 'numeric', month: 'short' }).format(new Date(at));
export const longDay = (at: string | number | Date, lang: Lang, tz?: string): string =>
  fmt(lang, tz, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(at));
/** 14:02 for today, 12 Jan for the rest */
export const when = (at: string, now: string | number, lang: Lang, tz?: string): string =>
  day(at, lang, tz) === day(now, lang, tz) ? clock(at, lang, tz) : day(at, lang, tz);
export const percent = (x: number, lang: Lang): string =>
  lang === 'tr' ? `%${Math.round(x * 100)}` : `${Math.round(x * 100)}%`;
export const count = (n: number, lang: Lang): string => n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB');
export const s = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** ‹file› and the like stand where a name used to be; the name never left the computer. */
export const shapeText = (shape: string | null | undefined): string => shape ?? '';

export interface Need {
  kind: 'decisions' | 'approvals' | 'days' | 'accuracy' | 'sealed' | 'sure' | 'shadow_days' | 'shadow_n';
  left: number;
}
/** What stands between this action and an offer, the nearest thing first. */
export function needText(
  needs: Need[],
  next: string | null,
  lang: Lang,
  seen?: { n: number; yes: number },
): string {
  const t = sayIn(lang);
  if (!next) return ''; // nothing to earn here, or a sealed pilot, where what is missing would give the score away
  if (seen && next !== 'act_quietly' && seen.n >= 10 && seen.yes / seen.n < 0.8)
    return t('You say no to this too often for me to nod', 'Buna sık hayır diyorsun, o yüzden sormaya devam');
  const by = Object.fromEntries(needs.map((n) => [n.kind, n.left])) as Partial<Record<Need['kind'], number>>;
  if (next === 'act_quietly')
    return by.decisions
      ? t(
          `${by.decisions} more without a miss, and it can stop telling you`,
          `${by.decisions} kez daha yanılmazsa sana söylemeyi de bırakabilir`,
        )
      : t('Could go quiet', 'Sessizleşebilir');
  if (by.decisions)
    return by.days && by.days > 0
      ? t(
          `${s(by.decisions, 'more decision')}, on ${s(by.days, 'more day')} at least`,
          `en az ${by.days} ayrı günde ${by.decisions} karar daha`,
        )
      : t(
          by.decisions === 1 ? 'One more decision to an offer' : `${by.decisions} more decisions to an offer`,
          `Teklife ${by.decisions} karar kaldı`,
        );
  if (by.approvals)
    return t(
      `You said no lately. ${s(by.approvals, 'more yes', 'more yeses')} in a row`,
      `Geçenlerde hayır dedin. Üst üste ${by.approvals} evet daha`,
    );
  if (by.sealed)
    return t(
      `${by.sealed} more, with my guess sealed first`,
      `Tahminim önceden mühürlü ${by.sealed} karar daha`,
    );
  if (by.accuracy) return t('I still guess this one wrong too often', 'Bunu hâlâ sık yanlış biliyorum');
  if (by.sure)
    return t(
      `I’m not sure enough yet. About ${by.sure} more`,
      `Henüz yeterince emin değilim. ${by.sure} kadar daha`,
    );
  if (by.days) return t(`On ${s(by.days, 'more day')}`, `${by.days} ayrı gün daha`);
  if (by.shadow_days)
    return t(`Watching for ${s(by.shadow_days, 'more day')}`, `${by.shadow_days} gün daha izliyorum`);
  if (by.shadow_n)
    return t(`${by.shadow_n} more decisions of any kind`, `Herhangi bir konuda ${by.shadow_n} karar daha`);
  return t('Ready', 'Hazır');
}
export const LEVEL: Record<string, [string, string]> = {
  ask: ['Asks you', 'Sana sorar'],
  act_and_tell: ['Does it, and tells you', 'Yapar, sana söyler'],
  act_quietly: ['Does it quietly', 'Sessizce yapar'],
  paused: ['Paused', 'Durduruldu'],
};
export const levelText = (l: string, lang: Lang): string => (LEVEL[l] ?? LEVEL.ask!)[lang === 'tr' ? 1 : 0];
export const OUTCOME: Record<string, [string, string]> = {
  approved: ['You said yes', 'Evet dedin'],
  approved_always: ['You said always', 'Her zaman dedin'],
  rejected: ['You said no', 'Hayır dedin'],
  interrupted: ['You stopped it', 'Durdurdun'],
  modified: ['You changed it', 'Değiştirdin'],
  undone: ['You undid it', 'Geri aldın'],
  unknown: ['Not seen', 'Görülmedi'],
};
export const outcomeText = (o: string | null | undefined, lang: Lang): string =>
  o ? (OUTCOME[o] ?? OUTCOME.unknown!)[lang === 'tr' ? 1 : 0] : '';

const EN = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
  TR = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
/** Small numbers are words, the rest are digits. */
export const word = (n: number, lang: Lang): string => (lang === 'tr' ? TR : EN)[n] ?? String(n);

/** What was decided for them so far, and how much of what they have looked at they would have done the same way. */
export function agreed(a: { taken: number; settled: number; same: number }, lang: Lang): string {
  const w = (n: number): string => word(n, lang);
  const all = a.same === a.settled;
  if (lang === 'tr') {
    const made = `Senin yerine ${w(a.taken)} karar verdi.`;
    if (a.taken === 1) return `${made} ${all ? 'Sen de öyle yapardın.' : 'Sen başka yoldan giderdin.'}`;
    if (a.settled === 1)
      return `${made} Birine baktın, orada ${all ? 'sen de öyle yapardın' : 'sen başka yoldan giderdin'}.`;
    if (all) return `${made} Baktığın ${w(a.settled)} kararın hepsini sen de öyle verirdin.`;
    if (!a.same) return `${made} Baktığın ${w(a.settled)} kararda sen başka yoldan giderdin.`;
    return `${made} Baktığın ${w(a.settled)} kararın ${w(a.same)} tanesini sen de öyle verirdin.`;
  }
  const made = `It has decided ${w(a.taken)} ${a.taken === 1 ? 'thing' : 'things'} for you.`;
  if (a.taken === 1) return `${made} You would have ${all ? 'done the same' : 'gone another way'}.`;
  if (a.settled === 1)
    return `${made} You have looked at one, and would have ${all ? 'done the same' : 'gone another way'}.`;
  if (all) return `${made} You have looked at ${w(a.settled)}, and would have done the same every time.`;
  if (!a.same)
    return `${made} You have looked at ${w(a.settled)}, and would have gone another way each time.`;
  return `${made} Of the ${w(a.settled)} you have looked at, ${w(a.same)} ${a.same === 1 ? 'was' : 'were'} what you would have done.`;
}
