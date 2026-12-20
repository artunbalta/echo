import { wantsTo } from '@forenod/taxonomy';
import { AGENTS } from '../agents/index.ts';
import { at, existsSync, lines, openAt, recentFeed, statSync, type Feed } from '../store.ts';
import { bold, clock, dim, lang, rule, say, t } from '../ui.ts';

const who = (id: string): string => AGENTS.find((a) => a.id === id)?.name ?? id;
const pct = (p: number): string => `${Math.round((p >= 0.5 ? p : 1 - p) * 100)}%`;
/** One thing that happened, in words. The guess is shown only after the answer, the way the envelope works. */
export function tell(f: Feed): string[] {
  const l = lang();
  const what = wantsTo(f.type, l);
  const head = `${dim(clock(f.t))}  `;
  const sub = '       ';
  const p = f.rehearsal ? dim(t('  practice', '  prova')) : '';
  if (f.k === 'sealed')
    return [
      `${head}${t(`${who(f.agent)} wants to ${bold(what)}`, `${who(f.agent)} ${bold(what)} istiyor`)}${p}`,
      sub +
        (f.short
          ? `${t('My guess is sealed.', 'Tahminim mühürlendi.')} ${f.short}${f.local ? dim(t('  locked on this computer', '  bu bilgisayarda kilitlendi')) : ''}`
          : dim(
              f.why === 'month'
                ? t('This month’s free guesses are used up.', 'Bu ayın ücretsiz tahminleri bitti.')
                : t('The free plan guesses for one tool.', 'Ücretsiz plan tek araç için tahmin eder.'),
            )),
    ];
  if (f.k === 'opened') {
    const yes = f.outcome === 'approved' || f.outcome === 'approved_always';
    const no = f.outcome === 'rejected';
    const said = yes
      ? f.outcome === 'approved_always'
        ? t('You said yes, and don’t ask again.', 'Evet dedin, bir daha sorma dedin.')
        : t('You said yes.', 'Evet dedin.')
      : no
        ? t('You said no.', 'Hayır dedin.')
        : t('You left it.', 'Yarım bıraktın.');
    const hit = f.guess && (yes || no) ? (f.guess === 'approve') === yes : null;
    return [
      `${head}${said} ${hit === null ? '' : `${hit ? bold(t('I had guessed that', 'Bunu tahmin etmiştim')) : bold(t('I had guessed the other one', 'Öbürünü tahmin etmiştim'))}${f.p !== undefined ? `, ${pct(f.p)}` : ''}.`} ${dim(f.short ?? '')}`,
    ];
  }
  if (f.k === 'auto')
    return [
      `${head}${bold(t('Forenod said yes for you', 'Forenod senin yerine evet dedi'))}: ${what}${p}`,
      sub + dim(`${f.shape ?? ''}   ${t('wrong? forenod oops', 'yanlış mı? forenod oops')}`),
    ];
  if (f.k === 'guard')
    return [
      `${head}${t(`Forenod asked you first: ${who(f.agent)} wants to ${bold(what)}`, `Forenod önce sana sordu: ${who(f.agent)} ${bold(what)} istiyor`)}`,
    ];
  return [];
}
export async function watch(): Promise<number> {
  say(
    `${bold('Forenod')}  ${t('watching. Every guess is locked before you answer.', 'izliyor. Her tahmin sen cevap vermeden kilitleniyor.')}  ${dim('Ctrl+C')}`,
  );
  rule();
  for (const f of recentFeed()
    .filter((x) => Date.now() - x.t < 3_600_000)
    .slice(-6))
    for (const l of tell(f)) say(l);
  let pos = existsSync(at.feed()) ? statSync(at.feed()).size : 0;
  let rest = '';
  for (;;) {
    await new Promise((r) => setTimeout(r, 200));
    const size = existsSync(at.feed()) ? statSync(at.feed()).size : 0;
    if (size < pos) pos = 0;
    if (size === pos) continue;
    const chunk = rest + openAt(at.feed(), pos, size - pos);
    pos = size;
    const cut = chunk.lastIndexOf('\n') + 1;
    rest = chunk.slice(cut);
    for (const f of lines<Feed>(chunk.slice(0, cut))) for (const l of tell(f)) say(l);
  }
}
