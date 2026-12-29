import { useState } from 'react';
import type { World } from './lived';
import { asked, level, whatIf, type Grade, type What } from './whatif';
import type { Plan } from './worlds';
import { either } from './tongue';

const GRADE: Record<Grade, string> = { biliniyor: 'biliniyor', zayif: either('weak evidence', 'zayıf kanıt') };
/** A line of thirteen weeks between `lo` and `hi`. */
function Line({ of, at, lo, hi }: { of: number[]; at: number; lo: number; hi: number }) {
  const y = (v: number) => 19 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 18, x = (i: number) => 1 + (i / Math.max(1, of.length - 1)) * 118;
  return <svg viewBox="0 0 120 20" aria-hidden="true"><path d={'M' + of.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')} /><circle cx={x(at)} cy={y(of[at])} r="1.8" /></svg>;
}
/** How they are in the world that is looked at, week by week: against their own usual, never against anybody else. */
export function How({ world, week }: { world: World; week: number }) {
  const { mood, money, free, sleep } = world.how, i = Math.min(mood.length - 1, Math.max(0, week)), from = mood[0], purse = money[0];
  const rows: [string, number[], number, number, string][] = [[either('Mood', 'Moral'), mood, from - 1, from + 0.6, level(mood[i] - from, either('higher', 'yüksek'), either('lower', 'düşük'))], [either('Money', 'Para'), money, purse - 0.8, purse + 0.8, level(money[i] - purse, either('easier', 'rahat'), either('tighter', 'sıkışık'))], [either('Free time', 'Boş zaman'), free, 0, 60, either(`${free[i]} hours a week`, `haftada ${free[i]} saat`)], [either('Sleep', 'Uyku'), sleep, 5, 9, either(`${sleep[i]} hours a night`, `gecede ${String(sleep[i]).replace('.', ',')} saat`)]];
  return <section className="worldHow"><h3 className="nowHead">{either('How you are in this world', 'Bu dünyada nasılsın')}</h3><dl>{rows.map(([name, of, lo, hi, now]) => <div key={name}><dt>{name}</dt><dd><Line of={of} at={i} lo={lo} hi={hi} /><span>{now}</span></dd></div>)}</dl></section>;
}
/** Each choice that is theirs, lived with it done and with it not done. It is worked out when it is opened. */
export function Whatif({ plan, now }: { plan: Plan; now: number }) {
  const list = asked(plan.hinges); if (!list.length) return null;
  return <section className="worldIf"><h3 className="nowHead">{either('If you do it, if you do not', 'Yaparsan, yapmazsan')}</h3>{list.map((h) => <One key={h.id} ask={h.ask} work={() => whatIf(plan, now, h)} mark={plan} />)}</section>;
}
function One({ ask, work, mark }: { ask: string; work: () => What | null; mark: Plan }) {
  const [is, keep] = useState<{ of: Plan; w: What | null } | null>(null), w = is?.of === mark ? is.w : null;
  return (
    <details onToggle={(e) => { if (e.currentTarget.open && is?.of !== mark) keep({ of: mark, w: work() }); }}>
      <summary>{ask}</summary>
      {w && (
        <>
          {w.rows.length > 0 ? (
            <table><thead><tr><th /><th scope="col">{w.does}</th><th scope="col">{w.not}</th></tr></thead><tbody>{w.rows.map((r) => <tr key={r.id}><th scope="row">{r.name}<small>{GRADE[r.grade]}, {r.from}</small></th><td>{r.yes}</td><td>{r.no}</td></tr>)}</tbody></table>
          ) : <p>{w.note ?? either('No measurable difference was found between the two roads.', 'İki yol arasında ölçülebilen bir fark bulunmadı.')}</p>}
          {w.facts.map((f) => <p key={f.text}>{f.text} <small>{GRADE[f.grade]}, {f.url ? <a href={f.url} target="_blank" rel="noreferrer">{f.who}</a> : f.who}</small></p>)}
          {w.nobody.length > 0 && <p><b>{either('Nobody knows this:', 'Bunu kimse bilmiyor:')}</b> {w.nobody.map((x, i) => (i ? x.charAt(0).toLocaleLowerCase('tr') + x.slice(1) : x)).join(', ')}.</p>}
          <p><small>{either('The same life, the same luck, only this decision differs. The six months after it, the average of people.', 'Aynı hayat, aynı şans, yalnız bu karar başka. Sonraki altı ay, insanların ortalaması.')}</small></p>
        </>
      )}
    </details>
  );
}
