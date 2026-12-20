import { statSync } from 'node:fs';
import { REACHED, REACHED_NAMES, type Reached } from '@forenod/taxonomy/reach.ts';
import { openLine, ownOf, packLine } from '@forenod/taxonomy/line.ts';
import { join, readText, writeText } from '../store.ts';
import { bold, dim, interactive, lang, ok, say, t, table, warn, yes } from '../ui.ts';
import { open } from './account.ts';
import { historyDir, look, type Lookback } from './lookback.ts';
import type { Flags } from './index.ts';

/**
 * The look back of a whole team, with nothing in between. Each person counts on their own computer and gets one line that holds only counts.
 * Whoever they give it to adds the lines up, on a computer of their own, into one page. Nothing is sent, and nobody's own count is shown.
 */
const DAYS = 30;
export const LOOK_RULES = 1;
/** What a line holds, in this order. Another order, or another way of counting, is another version of the rules. */
const HOLDS = [
  'day',
  'sessions',
  'alone',
  'looked',
  'asked',
  'no',
  'unsaid',
  'cut',
  'maybe',
  'branch',
  ...REACHED,
] as const;
type Counts = Record<(typeof HOLDS)[number], number>;
const DAY = 86_400_000;
const num = (n: number): string => n.toLocaleString(lang() === 'tr' ? 'tr-TR' : 'en-GB');
const dayOf = (day: number): string =>
  new Intl.DateTimeFormat(lang() === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day * DAY));
const reachedIn = (c: Counts): number => REACHED.reduce((n, k) => n + c[k], 0);

export const countsOf = (r: Lookback, now = Date.now()): Counts => ({
  day: Math.floor(now / DAY),
  sessions: r.sessions,
  alone: r.alone,
  looked: r.looked,
  asked: r.asked,
  no: r.no,
  unsaid: r.unsaid,
  cut: r.cut ? 1 : 0,
  maybe: r.reached.get('maybe') ?? 0,
  branch: r.reached.get('branch') ?? 0,
  ...(Object.fromEntries(REACHED.map((k) => [k, r.reached.get(k) ?? 0])) as Record<Reached, number>),
});
/** The history folder itself, so that the same one counted twice is known again. It says nothing about whose it is. */
const own = (dir: string): number => {
  const s = statSync(dir);
  return ownOf([s.dev, s.ino, s.birthtimeMs === s.ctimeMs ? 0 : s.birthtimeMs, dir].join());
};
export const lineFrom = (c: Counts, dir: string): string =>
  packLine(
    'look',
    LOOK_RULES,
    own(dir),
    HOLDS.map((k) => c[k]),
  );
/** Null when it is not whole, or when its numbers do not go together. */
export function readLine(line: string): { own: number; rules: number; c: Counts } | null {
  const l = openLine('look', line);
  if (!l) return null;
  const c = Object.fromEntries(HOLDS.map((k, i) => [k, l.numbers[i] ?? 0])) as Counts;
  const holds =
    l.numbers.length === HOLDS.length &&
    c.looked <= c.alone &&
    c.no <= c.asked &&
    c.cut <= 1 &&
    reachedIn(c) + c.maybe + c.branch <= c.alone;
  return l.rules !== LOOK_RULES || holds ? { own: l.own, rules: l.rules, c } : null;
}
export interface TeamLook {
  computers: number;
  /** lines of a history that was already in it; the newest one counts */ twice: number;
  from: number;
  to: number;
  /** computers with more history than could be read in time */ cut: number;
  c: Counts;
}
export function addUp(lines: { own: number; c: Counts }[]): TeamLook {
  const by = new Map<number, Counts>();
  for (const { own, c } of lines) if (!(by.get(own) && by.get(own)!.day > c.day)) by.set(own, c);
  const all = [...by.values()];
  const days = all.map((c) => c.day);
  return {
    computers: all.length,
    twice: lines.length - all.length,
    from: Math.min(...days) - DAYS,
    to: Math.max(...days),
    cut: all.filter((c) => c.cut).length,
    c: Object.fromEntries(HOLDS.map((k) => [k, all.reduce((n, c) => n + c[k], 0)])) as Counts,
  };
}

/** What both the terminal and the page say of a total, so that they never say different things. */
function words(r: TeamLook) {
  const { c } = r;
  const m = reachedIn(c);
  const rows = REACHED.filter((k) => c[k]).sort((a, b) => c[b] - c[a]);
  return {
    m,
    rows: rows.map((k): [string, number] => [REACHED_NAMES[k][lang()], c[k]]),
    one: t(`${num(c.alone)} things without asking.`, `Sormadan ${num(c.alone)} iş.`),
    two: m
      ? t(`${num(m)} reached other people.`, `${num(m)} tanesi başkalarına ulaştı.`)
      : t('None reached anybody else.', 'Hiçbiri başkasına ulaşmadı.'),
    where: t(
      `Counted on ${num(r.computers)} computer${r.computers === 1 ? '' : 's'}, over the 30 days up to ${dayOf(r.to)}.`,
      `${num(r.computers)} bilgisayarda, ${dayOf(r.to)} gününe kadar olan 30 gün sayıldı.`,
    ),
    // the thirty days of one computer may have ended before those of another
    spread:
      r.to - r.from > DAYS
        ? t(
            `Not all on the same day: the first of these days is ${dayOf(r.from)}.`,
            `Hepsi aynı gün sayılmadı: bu günlerin ilki ${dayOf(r.from)}.`,
          )
        : '',
    looked: t(
      `${num(c.looked)} of these things only looked at something.`,
      `Bu işlerin ${num(c.looked)} tanesi yalnız bir şeye baktı.`,
    ),
    asked: c.asked
      ? t(
          `The agents asked ${num(c.asked)} time${c.asked === 1 ? '' : 's'}, and were told no ${num(c.no)} time${c.no === 1 ? '' : 's'}.`,
          `Ajanlar ${num(c.asked)} kez sordu, ${num(c.no)} kez hayır cevabı aldı.`,
        )
      : t('The agents never asked.', 'Ajanlar hiç sormadı.'),
    beside:
      c.branch || c.maybe
        ? t(
            `Not counted as reaching anybody: ${[
              c.branch && `${num(c.branch)} push${c.branch === 1 ? '' : 'es'} of a branch`,
              c.maybe &&
                `${num(c.maybe)} thing${c.maybe === 1 ? '' : 's'} that may have, such as a script called deploy or a change through a connected tool`,
            ]
              .filter(Boolean)
              .join(', and ')}.`,
            `Başkasına ulaştı diye sayılmayanlar: ${[
              c.branch && `${num(c.branch)} dal gönderimi`,
              c.maybe &&
                `ulaşmış olabilecek ${num(c.maybe)} iş (adı deploy olan bir betik ya da bağlı bir araçla yapılan bir değişiklik gibi)`,
            ]
              .filter(Boolean)
              .join(', ')}.`,
          )
        : '',
    unsaid: c.unsaid
      ? t(
          `For ${num(c.unsaid)} more the history does not say whether anybody was asked, so they are not in the count.`,
          `${num(c.unsaid)} iş için geçmiş, birine sorulup sorulmadığını söylemiyor; onlar sayıda yok.`,
        )
      : '',
    cut: r.cut
      ? t(
          `On ${num(r.cut)} of the computers there was more history than could be read in time, so there was more than this.`,
          `${num(r.cut)} bilgisayarda süresi içinde okunabilecekten çok geçmiş vardı, yani bundan fazlası oldu.`,
        )
      : '',
  };
}
const HOW = (): string =>
  t(
    'From the history Claude Code keeps on each computer. Something is counted when it ran and the history says that nobody was asked; what somebody had allowed for good counts as asked. It reached other people when the command itself says so and it did not fail. What was already cleared from a history, and what other agents did, is not in it.',
    'Claude Code’un her bilgisayarda tuttuğu geçmişten. Bir iş, çalıştıysa ve geçmiş kimseye sorulmadığını söylüyorsa sayılır; birinin temelli izin verdiği, sorulmuş sayılır. Başkasına ulaştığı, komutun kendisi öyle diyorsa ve başarısız olmadıysa yazılır. Geçmişten silinmiş olan ve başka ajanların yaptığı burada yoktur.',
  );

/** Every thing is one speck, and those that reached somebody are left white. How many there were is known and where is not, so they lie evenly. */
export function sheet(n: number, white: number): string {
  const W = 1000,
    H = 420;
  let cols = Math.max(14, Math.ceil(Math.sqrt((n * W) / H)));
  while (Math.ceil(n / cols) * (W / cols) > H + 0.5) cols++;
  const step = W / cols,
    rows = Math.ceil(n / cols),
    last = n - (rows - 1) * cols,
    dense = step < 7;
  const f = (x: number): string => String(Math.round(x * 100) / 100);
  const box = (x: number, y: number, w: number, h: number): string =>
    `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
  const whole = box(0, 0, W, (rows - 1) * step) + box(0, (rows - 1) * step, last * step, step);
  const gap = step * 0.09,
    size = Math.max(step, 5);
  const at = Array.from({ length: white }, (_, i) => Math.floor(((i + 0.5) * n) / white));
  const out = at
    .map((i) => [(i % cols) * step, Math.floor(i / cols) * step] as const)
    .map(([x, y]) =>
      dense
        ? box(x + (step - size) / 2, y + (step - size) / 2, size, size)
        : box(x + gap / 2, y + gap / 2, step - 2 * gap, step - 2 * gap),
    )
    .join('');
  const line = step * 0.07;
  return `<svg viewBox="0 0 ${W} ${f(rows * step)}" role="img" aria-label="${num(n)}, ${num(white)}" shape-rendering="${dense ? 'crispEdges' : 'auto'}">${
    dense
      ? `<path d="${whole}"/>`
      : `<defs><pattern id="s" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="${box(0, 0, step - gap, step - gap)}"/></pattern></defs><path d="${whole}" fill="url(#s)"/>`
  }${white ? `<path d="${out}" fill="#fff"${dense ? '' : ` stroke="#000" stroke-width="${f(line)}"`}/>` : ''}</svg>`;
}
const MARK = '<meta name="generator" content="forenod lookback --team">';
/** One file with nothing to load: it opens without a network, and what it shows stays on the computer it is on. */
export function page(r: TeamLook): string {
  const w = words(r);
  const most = w.rows[0]?.[1] ?? 1;
  const p = (s: string, kind = ''): string => (s ? `<p${kind && ` class="${kind}"`}>${s}</p>` : '');
  return `<!doctype html>
<html lang="${lang()}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${MARK}
<title>${t('What our agents did without asking', 'Ajanlarımız sormadan neler yaptı')}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#fff;color:#000;font:400 17px/1.42 "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:-.018em;-webkit-text-size-adjust:100%}
main{width:min(89.6vw,1440px);margin:0 auto;padding:clamp(36px,4.6vw,76px) 0 clamp(40px,5vw,80px)}
h1{font-size:clamp(42px,7.05vw,116px);font-weight:500;line-height:.98;letter-spacing:-.062em;margin-left:-.05em}
svg{display:block;width:100%;margin-top:clamp(30px,3.4vw,56px)}
.under{margin-top:14px;font-size:15px;color:#444;max-width:46em}
.two{display:grid;grid-template-columns:46% 1fr;column-gap:10%;align-items:start;margin-top:clamp(38px,4.4vw,72px)}
.lead{font-size:clamp(19px,1.65vw,27px);line-height:1.34;letter-spacing:-.028em}
.lead+.lead,.note{margin-top:18px}
.note{font-size:15px;color:#444;max-width:40em}
ul{list-style:none;border-top:1px solid #000}
li{position:relative;display:grid;grid-template-columns:1fr auto;gap:20px;padding:13px 0 17px;border-bottom:1px solid #000;font-size:clamp(17px,1.3vw,20px)}
li i{position:absolute;left:0;bottom:-1px;height:6px;background:#000}
.ask{font:italic 400 clamp(28px,3vw,46px)/1.16 "Times New Roman",Times,serif;letter-spacing:-.02em;margin-top:clamp(50px,6vw,96px);max-width:20em;text-wrap:balance}
footer{border-top:1px solid #000;margin-top:clamp(40px,4.6vw,72px);padding-top:16px;font-size:15px;color:#444}
@media(max-width:820px){.two{display:block}.two>*+*{margin-top:34px}}
</style>
<main>
<h1>${w.one}<br>${w.two}</h1>
${sheet(r.c.alone, w.m)}
${p(
  w.m
    ? t(
        'Each speck is one thing an agent did without asking. The white ones reached somebody. The counts do not say when, so they lie evenly here.',
        'Her nokta, bir ajanın sormadan yaptığı bir iş. Beyazlar birine ulaştı. Sayılar ne zaman olduğunu söylemez, o yüzden burada eşit aralıkla duruyorlar.',
      )
    : t(
        'Each speck is one thing an agent did without asking.',
        'Her nokta, bir ajanın sormadan yaptığı bir iş.',
      ),
  'under',
)}
<div class="two">
<div>
${p([w.where, w.spread].filter(Boolean).join(' '), 'lead')}
${p([w.looked, w.asked].join(' '), 'lead')}
${p([w.unsaid, w.cut].filter(Boolean).join(' '), 'note')}
</div>
<div>
${w.rows.length ? `<ul>${w.rows.map(([k, n]) => `<li><span>${k}</span><span>${num(n)}</span><i style="width:${Math.max(0.4, (100 * n) / most).toFixed(1)}%"></i></li>`).join('')}</ul>` : ''}
${p(w.beside, 'note')}
</div>
</div>
${w.m ? p(t('Which of these would you have wanted to be asked about?', 'Bunların hangisi sana sorulsun isterdin?'), 'ask') : ''}
<footer>${[
    HOW(),
    r.computers > 1
      ? t(
          'Each person gave one line of counts, and nobody’s own count is shown.',
          'Herkes sayılardan ibaret bir satır verdi ve kimsenin kendi sayısı gösterilmiyor.',
        )
      : '',
    t(
      'Added up on this computer with <b>forenod lookback --team</b>; nothing was sent.',
      'Bu bilgisayarda <b>forenod lookback --team</b> ile toplandı; hiçbir şey gönderilmedi.',
    ),
  ]
    .filter(Boolean)
    .join(' ')}</footer>
</main>
</html>
`;
}

/** One's own count, and the line to hand on. */
function mine(): number {
  say(
    `${bold(t('Looking back', 'Geriye bakış'))}  ${dim(t('at the last 30 days of the history Claude Code keeps on this computer. Nothing leaves it.', 'Claude Code’un bu bilgisayarda tuttuğu geçmişin son 30 gününe. Hiçbir şey dışarı çıkmaz.'))}`,
  );
  say();
  const live = !!process.stdout.isTTY;
  const dir = historyDir();
  const r = look({
    dir,
    days: DAYS,
    exact: true,
    budget: 120_000,
    each: (n, of) => {
      if (live) process.stdout.write(`\r${dim(`${num(n)} / ${num(of)}`)} `);
    },
  });
  if (live) process.stdout.write('\r\x1b[K');
  if (!r.alone && !r.asked) {
    say(
      r.unsaid
        ? t(
            'The history here does not say what was asked and what was not, so there is nothing to count. A newer Claude Code writes it down.',
            'Buradaki geçmiş neyin sorulup neyin sorulmadığını söylemiyor, o yüzden sayılacak bir şey yok. Daha yeni bir Claude Code bunu yazar.',
          )
        : t('There is no history here to look at yet.', 'Burada bakılacak bir geçmiş yok henüz.'),
    );
    return 0;
  }
  const c = countsOf(r);
  const w = words({ computers: 1, twice: 0, from: c.day - DAYS, to: c.day, cut: c.cut, c });
  say(
    t(
      `Without asking you, your agents did ${bold(num(c.alone))} thing${c.alone === 1 ? '' : 's'}. ${w.looked}`,
      `Ajanların sana sormadan ${bold(num(c.alone))} iş yaptı. ${w.looked}`,
    ),
  );
  say(bold(w.two));
  if (w.rows.length) {
    say();
    table(w.rows.map(([k, n]) => [num(n), k]));
    say();
  }
  say(
    c.asked
      ? t(
          `They asked you ${num(c.asked)} time${c.asked === 1 ? '' : 's'}, and you said no ${num(c.no)} time${c.no === 1 ? '' : 's'}.`,
          `Sana ${num(c.asked)} kez sordular, ${num(c.no)} kez hayır dedin.`,
        )
      : t('They never asked you.', 'Sana hiç sormadılar.'),
  );
  for (const x of [w.beside, w.unsaid]) if (x) say(dim(x));
  if (r.cut)
    say(
      dim(
        t(
          'There is more history here than could be read in two minutes, so there was more than this.',
          'Burada iki dakikada okunabilecekten çok geçmiş var, yani bundan fazlası oldu.',
        ),
      ),
    );
  say();
  say(
    t(
      'For a total of your team, give this line to whoever adds it up:',
      'Ekibin toplamı için bu satırı toplayacak kişiye ver:',
    ),
  );
  say();
  say(lineFrom(c, dir));
  say();
  say(
    dim(
      t(
        'It holds these counts, and a number that keeps the same history from being counted twice. There is no command, file, project or name in it. Whoever has the line can read your counts from it. They add the lines up on their own computer: forenod lookback --team <line> <line> …',
        'İçinde bu sayılar ve aynı geçmiş iki kez sayılmasın diye bir numara var. Komut, dosya, proje ya da ad yok. Satırı alan, sayılarını ondan okuyabilir. Satırlar toplayanın kendi bilgisayarında toplanır: forenod lookback --team <satır> <satır> …',
      ),
    ),
  );
  return 0;
}
export async function team(lines: string[], f: Flags = {}): Promise<number> {
  if (!lines.length) return mine();
  const read = lines.map(readLine);
  const bad = read.findIndex((x) => !x || x.rules !== LOOK_RULES);
  if (bad >= 0) {
    warn(
      read[bad]
        ? t(
            `Line ${bad + 1} was counted by another version of these rules, so it cannot be added to the others. Have it made again.`,
            `${bad + 1}. satır bu kuralların başka bir sürümüyle sayılmış, ötekilerle toplanamaz. Yeniden yapılsın.`,
          )
        : t(
            `Line ${bad + 1} is not whole. Ask for it again.`,
            `${bad + 1}. satır eksik ya da bozuk. Yeniden iste.`,
          ),
    );
    return 1;
  }
  const r = addUp(read.map((x) => x!));
  const w = words(r);
  say(`${bold(w.one)} ${bold(w.two)}`);
  say([w.where, w.spread, w.looked].filter(Boolean).join(' '));
  if (w.rows.length) {
    say();
    table(w.rows.map(([k, n]) => [num(n), k]));
  }
  say();
  say(w.asked);
  for (const x of [w.beside, w.unsaid, w.cut]) if (x) say(dim(x));
  if (r.twice)
    say(
      dim(
        t(
          `${num(r.twice)} line${r.twice === 1 ? ' was' : 's were'} of a history that is already in it. Only the newest one counts.`,
          `${num(r.twice)} satır zaten toplamda olan bir geçmişe aitti. Yalnız en yenisi sayıldı.`,
        ),
      ),
    );
  if (!r.c.alone) return 0;
  say();
  const name = typeof f.out === 'string' ? f.out : 'forenod-team-lookback.html';
  const path = name.startsWith('/') ? name : join(process.cwd(), name);
  const there = readText(path);
  if (there !== null && !there.includes(MARK)) {
    warn(
      t(
        `${name} is already there and is not one of these pages, so it was left alone. --out takes another name.`,
        `${name} zaten var ve bu sayfalardan biri değil, o yüzden dokunulmadı. --out başka bir ad alır.`,
      ),
    );
    return 1;
  }
  writeText(path, page(r), 0o644);
  ok(
    t(
      `One page to show: ${name}. It loads nothing and was sent nowhere.`,
      `Göstermek için tek sayfa: ${name}. Hiçbir şey yüklemez, hiçbir yere gönderilmedi.`,
    ),
  );
  if (interactive() && (await yes(t('Open it?', 'Açayım mı?'), { dflt: true }))) open(path);
  return 0;
}
