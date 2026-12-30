import { useState, useRef } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronDown, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { AfterPlan, CompareOdds, ResearchPanel, StudyChoice } from './WeekResearch';
import { conditions } from './personalWeek';
import { enrollment, opportunity, savePlan, targetChanged, type PlanInput } from './weekStudy';
import { uid, type Profile } from './memory';
import { withoutItem } from './journal';
import { either as t } from './tongue';
import {
  alternative as variant,
  impact,
  blank,
  clock,
  duration,
  fits,
  fromText,
  history,
  labelTime,
  plusDay,
  records,
  report,
  reviewTime,
  simulate,
  stamp,
  suggest,
  valid,
  type Answer,
  type Block,
  type Branch,
  type Draft,
  type Idea,
  type Way,
} from './decision';

type Change = (f: (p: Profile) => Profile | undefined) => boolean;
type Row = ReturnType<typeof records>[number];
type Props = {
  profile: Profile;
  now: number;
  sample: boolean;
  options: Idea[];
  initial?: Idea;
  focus?: string;
  change: Change;
  calendar: () => void;
};
const ways = [0, 1] as const;
const hours = (min?: number) => (min === undefined || !Number.isFinite(min) ? '' : +(min / 60).toFixed(3));
const minutes = (h: string) => (h ? Math.round(Number(h) * 60) : NaN);
const optional = (s: string) => (s === '' ? undefined : Number(s));
const local = (at: number) => (Number.isFinite(at) ? stamp(at) : '');
const time = (at: number) => (Number.isFinite(at) ? labelTime(at) : '—');
const howLong = (min: number) => (Number.isFinite(min) && min >= 0 ? duration(min) : '—');

function Past({
  profile,
  trip,
  draft,
  apply,
}: {
  profile: Profile;
  trip: boolean;
  draft: Draft;
  apply: (n: number) => void;
}) {
  const data = history(profile, trip),
    other = history(profile, !trip);
  if (!data.n && !other.n)
    return (
      <p>
        {t(
          'After three completed plans with logged hours in this group, you can use your own pace here.',
          'Bu grupta tamamladığın üç planın süresini girince kendi hızına göre hesap yapabilirsin.',
        )}
      </p>
    );
  const adjusted = data.median && Math.round((draft.estimate ?? draft.need) * data.median);
  const line = (travel: boolean, x: typeof data) => (
    <span>
      {travel ? t('With travel', 'Seyahatli') : t('Without travel', 'Seyahatsiz')} · {x.done}/{x.n}{' '}
      {t('on time', 'zamanında')}
    </span>
  );
  return (
    <section className="weekNote">
      <h3>{t('What happened in your past plans?', 'Önceki planlarında ne oldu?')}</h3>
      <div className="weekRow">
        {!!data.n && line(trip, data)}
        {!!other.n && line(!trip, other)}
      </div>
      {data.misses > 0 && (
        <p>
          {t(
            'Even with enough space on your calendar, you missed the deadline on ',
            'Takvimde yer olduğu halde son tarihi kaçırdığın plan sayısı ',
          )}
          {data.misses}.
        </p>
      )}
      {adjusted && adjusted !== draft.need && adjusted <= 31 * 1440 ? (
        <button className="subtle" onClick={() => apply(adjusted)}>
          {t('Use your median over ', 'Kendi süreni uygula · ')}
          {data.measured}
          {t(' finished plans', ' tamamlanmış planın ortanca oranı')} ×{data.median!.toFixed(2)} → {duration(adjusted)}
        </button>
      ) : null}
      <details>
        <summary>{t('See outcomes', 'Sonuçları gör')}</summary>
        <p>
          {t(
            'These are your reports. The difference alone cannot tell us why.',
            'Bunlar kaydettiğin sonuçlar. Farkın nedenini tek başına bu sayılardan bilemeyiz.',
          )}
        </p>
        {[...data.list, ...other.list].map(({ id, title, decision: x }) => (
          <p key={id}>
            {title} · {x.draft.ways[x.outcome!.actual as Branch].name} ·{' '}
            {x.outcome!.finished ? t('On time', 'Zamanında') : t('Missed', 'Yetişmedi')} ·{' '}
            {duration(x.draft.estimate ?? x.draft.need)} → {howLong(x.outcome!.minutes ?? NaN)}
          </p>
        ))}
      </details>
    </section>
  );
}

function Review({
  profile,
  item,
  now,
  change,
  calendar,
  revise,
}: {
  profile: Profile;
  item: Row;
  now: number;
  change: Change;
  calendar: () => void;
  revise: () => void;
}) {
  const { draft: d, outcome: a, pick, review, available } = item.decision;
  const [edit, editing] = useState(!a),
    [confirm, confirming] = useState(false),
    [error, fail] = useState(false);
  const [actual, chose] = useState<Answer['actual'] | ''>(a?.actual ?? ''),
    [finished, done] = useState(a?.finished);
  const [original, originalDone] = useState(a?.original),
    [regret, regretted] = useState(a?.regret),
    [displaced, disturbed] = useState(a?.displaced);
  const experiment = item.decision.study;
  const changedTarget = targetChanged(item.decision);
  const [changed, revised] = useState(a?.changed);
  const [worked, spent] = useState(a?.minutes),
    [met, count] = useState(a?.meetings),
    [note, wrote] = useState(a?.note ?? ''),
    [useful, helped] = useState(a?.useful);
  const due = review <= now;
  function submit() {
    if (actual === '' || finished === undefined) return;
    const ok = change((p) =>
      report(p, item.id, {
        at: Date.now(),
        actual,
        finished,
        minutes: worked,
        meetings: met,
        note: note.trim(),
        useful,
        changed,
        ...(experiment ? { original, regret, displaced } : {}),
      }),
    );
    fail(!ok);
    if (ok) editing(false);
  }
  const yesNo = (title: string, value: boolean | undefined, set: (v: boolean) => void) => (
    <div className="weekRow">
      <span>{title}</span>
      {[true, false].map((v) => (
        <button key={String(v)} className="subtle" aria-pressed={value === v} onClick={() => set(v)}>
          {v ? t('Yes', 'Evet') : t('No', 'Hayır')}
        </button>
      ))}
    </div>
  );
  return (
    <article className="weekCard">
      <small>
        {a
          ? t('Reviewed', 'Sonucu kaydedildi')
          : due
            ? t('How did it go?', 'Nasıl geçti?')
            : t('In your Forenod calendar', 'Forenod takviminde')}
      </small>
      <h2>{item.title}</h2>
      <AfterPlan profile={profile} d={item.decision} id={item.id} minutes={item.long!} now={now} change={change} />
      <p>
        {d.ways[pick].name} · {time(Date.parse(item.at))} · {duration(item.long!)}
      </p>
      <details>
        <summary>{t('Original comparison', 'Karar anındaki hesap')}</summary>
        <p>
          {duration(d.need)} · {time(d.due)}
        </p>
        {ways.map((i) => (
          <p key={i}>
            {d.ways[i].name} · {duration(available[i])} {t('available', 'boş')} · {d.ways[i].meetings ?? '—'}{' '}
            {t('meetings', 'görüşme')}
          </p>
        ))}
      </details>
      {!due ? (
        <p>
          {t('I’ll ask for the result here on ', 'Sonucu burada soracağım · ')}
          {time(review)}
        </p>
      ) : edit ? (
        <>
          <h3>{t('What did you actually do?', 'Gerçekte hangi yolu seçtin?')}</h3>
          <div className="weekRow">
            {([...ways, 'other'] as const).map((i) => (
              <button key={i} className="subtle" aria-pressed={actual === i} onClick={() => chose(i)}>
                {i === 'other' ? t('Something else', 'Başka bir yol') : d.ways[i].name}
              </button>
            ))}
          </div>
          {yesNo(t('Did you finish by ', 'Zamanında bitirdin mi? · ') + time(d.due) + t('?', ''), finished, done)}
          <div className="weekGrid">
            <label>
              {t('Actual hours', 'Gerçek çalışma süresi (sa)')}
              <input
                type="number"
                min="0"
                step="any"
                value={hours(worked)}
                onChange={(e) => spent(e.target.value ? minutes(e.target.value) : undefined)}
              />
            </label>
            <label>
              {t('Meetings held', 'Gerçekleşen görüşme')}
              <input type="number" min="0" max="999" value={met ?? ''} onChange={(e) => count(optional(e.target.value))} />
            </label>
          </div>
          <textarea
            value={note}
            maxLength={1200}
            placeholder={t('What came of it? What changed?', 'Görüşmelerden ne çıktı? Neler değişti?')}
            onChange={(e) => wrote(e.target.value)}
          />
          {experiment &&
            !experiment.label &&
            changedTarget &&
            yesNo(
              t('Did you meet the original target? ', 'İlk hedefe yetiştin mi? ') +
                experiment.goal +
                ' · ' +
                time(experiment.due),
              original,
              originalDone,
            )}
          {experiment?.mode === 'offer' && !experiment.label && (
            <>
              {yesNo(t('Would you undo this decision?', 'Bu kararı geri almak ister miydin?'), regret, regretted)}
              {yesNo(t('Did another task suffer?', 'Başka bir iş aksadı mı?'), displaced, disturbed)}
            </>
          )}
          {experiment?.label && (
            <p>
              {t(
                'Corrections update planning history. The experiment keeps the first answer.',
                'Düzeltme planlama geçmişini günceller. Deneyde ilk yanıt saklanır.',
              )}
            </p>
          )}
          {yesNo(t('Did this change what you did?', 'Bu karşılaştırma yaptığın planı değiştirdi mi?'), changed, revised)}
          {yesNo(t('Did the comparison help you decide?', 'Karşılaştırma karar almana yardımcı oldu mu?'), useful, helped)}
          <button className="solid" disabled={actual === '' || finished === undefined} onClick={submit}>
            <Check />
            {t('Save outcome', 'Sonucu kaydet')}
          </button>
          {error && (
            <p role="alert">
              {t(
                'Check the hours and meeting count, then try again.',
                'Süreyi ve görüşme sayısını kontrol edip tekrar dene.',
              )}
            </p>
          )}
        </>
      ) : (
        a && (
          <>
            <p role="status">
              {a.actual === 'other' ? t('Another path', 'Başka bir yol') : d.ways[a.actual].name} ·{' '}
              {a.finished ? t('Finished on time', 'Zamanında bitti') : t('Missed deadline', 'Yetişmedi')}
              {a.minutes !== undefined && ' · ' + duration(a.minutes)}
              {a.meetings !== undefined && ' · ' + a.meetings + t(' meetings', ' görüşme')}
            </p>
            {a.actual !== 'other' && a.minutes !== undefined && (
              <p>
                {t('Work hours planned and actual', 'Öngördüğün ve çalıştığın süre')} · {duration(d.need)} →{' '}
                {duration(a.minutes)}
              </p>
            )}
            {a.actual !== 'other' && d.ways[a.actual].meetings !== undefined && a.meetings !== undefined && (
              <p>
                {t('Meetings expected and held', 'Beklenen ve yapılan görüşmeler')} · {d.ways[a.actual].meetings} →{' '}
                {a.meetings}
              </p>
            )}
            {a.note && <p>{a.note}</p>}
            <button className="subtle" onClick={() => editing(true)}>
              {t('Correct outcome', 'Sonucu düzelt')}
            </button>
          </>
        )
      )}
      <div className="weekRow">
        <button className="subtle" onClick={calendar}>
          <CalendarDays />
          {t('Calendar', 'Takvim')}
        </button>
        {!due && (
          <button className="subtle" onClick={revise}>
            {t('Change plan', 'Planı değiştir')}
          </button>
        )}
        {confirm ? (
          <>
            <button className="subtle" onClick={() => change((p) => withoutItem(p, item.id))}>
              {t('Delete block and outcome', 'Bloğu ve sonucu sil')}
            </button>
            <button className="subtle" onClick={() => confirming(false)}>
              {t('Cancel', 'Vazgeç')}
            </button>
          </>
        ) : (
          <button className="subtle" aria-label={t('Delete plan', 'Planı sil')} onClick={() => confirming(true)}>
            <Trash2 />
          </button>
        )}
      </div>
    </article>
  );
}

function Planner({
  profile,
  sample,
  now,
  idea,
  existing,
  change,
  saved,
}: Pick<Props, 'profile' | 'now' | 'change' | 'sample'> & { idea?: Idea; existing?: Row; saved: (id: string) => void }) {
  const [d, set] = useState<Draft>(() => idea?.draft ?? blank(now)),
    [pick, choose] = useState<Branch>(idea?.pick ?? 0);
  const [original, undo] = useState<Draft>(),
    [block, move] = useState<Block | undefined>(
      () => existing && { start: Date.parse(existing.at), minutes: existing.long! },
    );
  const [error, fail] = useState(false),
    [adjust, show] = useState(!idea),
    [more, alternatives] = useState(false);
  const [confirmed, confirm] = useState(false);
  const [accepted, allow] = useState(''),
    [self, guess] = useState(''),
    [revealed, reveal] = useState(false);
  const study = sample ? undefined : enrollment(profile);
  const [trial, selectTrial] = useState<'forecast' | 'offer'>('forecast');
  const chosenTrial = study?.mode === 'both' ? trial : study?.mode;
  const [review, ask] = useState<number | undefined>(existing?.decision.review);
  const check = review ?? reviewTime(d);
  const patch = (fields: Partial<Draft>) => {
    set({ ...d, ...fields });
    move(undefined);
    fail(false);
    confirm(false);
    undo(undefined);
  };
  const update = (i: Branch, fields: Partial<Way>) => {
    const next: Draft['ways'] = [...d.ways];
    next[i] = { ...next[i], ...fields };
    patch({ ways: next });
  };
  const model = simulate(profile, d, now, existing?.id),
    path = d.ways[pick],
    result = model.results[pick];
  const validData = valid(d, now),
    other = model.results[1 - pick],
    extra = result.available - other.available;
  const amount = Math.min(240, d.need, result.available);
  const proposed = suggest(result.slots, amount, path.minutes ? path.start : Infinity) ?? suggest(result.slots, amount);
  const selected = block ?? proposed;
  const needsConfirmation = d.suggested || d.ways.some((w) => w.estimated);
  const candidate: PlanInput | undefined = selected && {
    draft: d,
    pick,
    block: selected,
    id: existing?.id ?? '',
    review: check,
    existing: existing?.decision,
  };
  const offer = study && candidate ? opportunity(profile, candidate, Math.max(now, study.at), chosenTrial) : undefined;
  const locked = !!study && revealed;
  const planKey = JSON.stringify([study?.token, chosenTrial, d, pick, selected, check]);
  const include = (v: boolean) => {
    allow(v ? planKey : '');
    guess('');
  };
  const measuring = !!(accepted === planKey && !locked && offer && 'mode' in offer);
  const selfOK = !!self.trim() && Number.isInteger(+self) && +self >= 0 && +self <= 100;
  const canSave =
    (!measuring || chosenTrial !== 'forecast' || selfOK) &&
    (!existing?.decision.study || check >= existing.decision.study.due) &&
    (!needsConfirmation || confirmed) &&
    validData &&
    !!selected &&
    fits(result.slots, selected) &&
    selected.minutes <= result.available &&
    check >= d.due &&
    d.goal.trim() &&
    d.ways.every((w) => w.name.trim());
  function alternative(remote: boolean) {
    if (!original) undo(d);
    set(variant(original ?? d, remote));
    move(undefined);
    confirm(false);
    fail(false);
    choose(0);
  }
  const preview = (remote: boolean) => {
    if (!validData) return '';
    const r = simulate(profile, variant(original ?? d, remote), now, existing?.id).results[0];
    return ' · ' + (r.gap ? duration(r.gap) + t(' short', ' eksik') : duration(r.spare) + t(' spare', ' pay'));
  };
  function commit() {
    if (!canSave || !candidate) return;
    const id = existing?.id ?? uid();
    const ok = change((current) =>
      savePlan(
        current,
        { ...candidate, id },
        Date.now(),
        measuring && study
          ? {
              token: study.token,
              lowRisk: true,
              mode: chosenTrial,
              ...(chosenTrial === 'forecast' ? { self: Number(self) / 100 } : {}),
            }
          : undefined,
      ),
    );
    if (ok) saved(id);
    else fail(true);
  }
  return (
    <article className="weekCard">
      {d.basis && <blockquote>“{d.basis}”</blockquote>}
      <label>
        {t('What needs to get done?', 'Neyi yetiştirmek istiyorsun?')}
        <input
          className="weekGoal"
          maxLength={240}
          placeholder={t('Finish my experiments', 'Deneyleri tamamla')}
          value={d.goal}
          onChange={(e) => set({ ...d, goal: e.target.value })}
        />
      </label>
      <div className="weekGrid">
        <label>
          {t('Hours needed', 'Gereken süre (sa)')}
          {d.suggested && t(' · estimate', ' · varsayım')}
          <input
            type="number"
            step="any"
            value={hours(d.need)}
            min="0"
            onChange={(e) => patch({ need: minutes(e.target.value), estimate: undefined, suggested: false })}
          />
        </label>
        <label>
          {t('Deadline', 'Son tarih')}
          <input
            type="datetime-local"
            value={local(d.due)}
            onChange={(e) => {
              patch({ due: Date.parse(e.target.value) });
              ask(undefined);
            }}
          />
        </label>
      </div>
      {d.work.length > 0 && (
        <p>
          {t('Also in your note', 'Notundaki diğer işler')} · {d.work.join(' · ')}.{' '}
          {t('Set time for unscheduled work in the assumptions.', 'Takviminde olmayan işler için varsayımlardan süre ayır.')}
        </p>
      )}
      <div className="weekGrid comparePaths">
        {ways.map((i) => {
          const r = model.results[i],
            w = d.ways[i];
          return (
            <button
              key={i}
              aria-pressed={pick === i}
              onClick={() => {
                choose(i);
                move(undefined);
                fail(false);
              }}
            >
              <strong>
                {w.name || (i ? 'B' : 'A')}
                {pick === i && <Check />}
              </strong>
              <span>
                {w.minutes
                  ? time(w.start) + ' · ' + howLong(w.minutes) + (w.estimated ? t(' assumed', ' varsayıldı') : '')
                  : t('No time blocked', 'Blok yok')}
              </span>
              <b>{validData ? duration(r.available) : '—'}</b>
              <span>{t('Available for this goal', 'Hedefe ayırabileceğin süre')}</span>
              {validData && (
                <span className={r.gap ? 'shortfall' : 'surplus'}>
                  {r.gap ? duration(r.gap) + t(' short', ' eksik') : duration(r.spare) + t(' to spare', ' artıyor')}
                </span>
              )}
              <span>
                {w.meetings ?? '—'} {t('potential meetings', 'olası görüşme')}
              </span>
              {!!r.conflicts.length && (
                <span className="shortfall">
                  {t('Overlaps', 'Çakışma')} · {r.conflicts.map((n) => n.title).join(', ')}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p>
        {t('Check these assumptions', 'Varsayımları kontrol et')} · {d.begin}–{d.end}{' '}
        {d.weekends ? t('every day', 'her gün') : t('weekdays', 'hafta içi')} ·{' '}
        {Intl.DateTimeFormat().resolvedOptions().timeZone} ·{' '}
        {model.calendar.length
          ? model.calendar.length + t(' calendar entries', ' takvim kaydı')
          : t('no calendar entries in this interval', 'bu aralıkta takvim kaydı yok')}
        .
      </p>
      <p>
        {t('Free time after calendar events', 'Takvimden kalan')} {duration(model.before)} ·{' '}
        {t('Budget before each option', 'Karar öncesi bütçe')} {duration(model.baseline)} ·{' '}
        {t('Selected option uses', 'Seçili yolun aldığı')} {duration(result.cost)}.
      </p>
      <div className="weekRow">
        <button className="subtle" aria-expanded={adjust} onClick={() => show(!adjust)}>
          {t('Edit assumptions', 'Varsayımları düzelt')} <ChevronDown />
        </button>
        <button className="subtle" aria-expanded={more} onClick={() => alternatives(!more)}>
          {t('Simulate an alternative', 'Alternatifi simüle et')} <ChevronDown />
        </button>
      </div>
      {more && (
        <div className="weekNote">
          <div className="weekRow">
            <button className="subtle" disabled={!validData} onClick={() => alternative(false)}>
              {(original ?? d).trip
                ? t('Leave a day later', 'Bir gün geç git')
                : t('Move it one day later', 'Bir gün ertele')}
              {preview(false)}
            </button>
            <button className="subtle" disabled={!validData} onClick={() => alternative(true)}>
              {t('Meet online · 45 min each', 'Çevrimiçi görüş · görüşme başına 45 dk')}
              {preview(true)}
            </button>
            {original && (
              <button
                className="subtle"
                onClick={() => {
                  set(original);
                  undo(undefined);
                  move(undefined);
                  confirm(false);
                }}
              >
                <RotateCcw />
                {t('Restore comparison', 'İlk karşılaştırmaya dön')}
              </button>
            )}
          </div>
          {original && (
            <p>
              {t('First path now leaves ', 'İlk yoldaki süre değişimi · ')}
              {duration(simulate(profile, original, now, existing?.id).results[0].available)} →{' '}
              {duration(model.results[0].available)}
            </p>
          )}
        </div>
      )}
      {adjust && (
        <div className="weekNote">
          <div className="weekGrid">
            {ways.map((i) => (
              <div className="wayEdit" key={i}>
                <label>
                  {i ? 'B' : 'A'} · {t('Option', 'Seçenek')}
                  <input maxLength={180} value={d.ways[i].name} onChange={(e) => update(i, { name: e.target.value })} />
                </label>
                <label>
                  {t('Starts', 'Başlangıç')}
                  <input
                    type="datetime-local"
                    value={local(d.ways[i].start)}
                    onChange={(e) => update(i, { start: Date.parse(e.target.value) })}
                  />
                </label>
                <label>
                  {t('Elapsed hours away', 'Meşgul süre (sa)')}
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={hours(d.ways[i].minutes)}
                    onChange={(e) => update(i, { minutes: minutes(e.target.value), estimated: false })}
                  />
                </label>
                <label>
                  {t('Potential meetings', 'Olası görüşme')}
                  <input
                    type="number"
                    min="0"
                    max="999"
                    placeholder="—"
                    value={d.ways[i].meetings ?? ''}
                    onChange={(e) => update(i, { meetings: optional(e.target.value) })}
                  />
                </label>
              </div>
            ))}
          </div>
          <p>
            {t(
              'Use elapsed time including travel and meetings. Only overlap with open work hours reduces your budget. Meeting counts alone do not reserve time.',
              'Yol ve görüşmeler dahil toplam süreyi gir. Bütçeden yalnızca boş çalışma saatlerine denk gelen kısmı düşer. Tek başına görüşme sayısı zaman ayırmaz.',
            )}
          </p>
          <div className="weekGrid">
            <label>
              {t('Daily start hour', 'Mesai başlangıcı')}
              <input
                type="number"
                min="0"
                max="23"
                value={Number.isFinite(d.begin) ? d.begin : ''}
                onChange={(e) => patch({ begin: e.target.valueAsNumber })}
              />
            </label>
            <label>
              {t('End hour', 'Bitiş saati')}
              <input
                type="number"
                min="1"
                max="24"
                value={Number.isFinite(d.end) ? d.end : ''}
                onChange={(e) => patch({ end: e.target.valueAsNumber })}
              />
            </label>
            <label>
              {t('Time budget before options (h)', 'Karar öncesi boş vaktin (sa)')}
              <input
                type="number"
                min="0"
                step="any"
                placeholder={String(hours(model.before))}
                value={hours(d.cap)}
                onChange={(e) => patch({ cap: e.target.value ? minutes(e.target.value) : undefined })}
              />
            </label>
            <label>
              {t('Other work off calendar (h)', 'Takvim dışı diğer işler (sa)')}
              <input
                type="number"
                step="any"
                min="0"
                value={hours(d.reserved)}
                placeholder="0"
                onChange={(e) => patch({ reserved: e.target.value ? minutes(e.target.value) : undefined })}
              />
            </label>
          </div>
          <label className="weekCheck">
            <input type="checkbox" checked={d.weekends} onChange={(e) => patch({ weekends: e.target.checked })} />
            {t('Include weekends', 'Hafta sonunu dahil et')}
          </label>
          <label className="weekCheck">
            <input type="checkbox" checked={d.trip} onChange={(e) => patch({ trip: e.target.checked })} />
            {t('Option A involves travel', 'A seçeneğinde seyahat var')}
          </label>
          {!!model.calendar.length && (
            <details>
              <summary>{t('Calendar used', 'Hesaba katılan takvim')}</summary>
              {model.calendar.map((n, i) => (
                <p key={i}>
                  {time(n.start)} – {time(n.end)} · {n.title}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      {!validData ? (
        <p role="alert">
          {t(
            'Check work hours and durations. Pick a future deadline within 31 days.',
            'Çalışma saatlerini ve süreleri kontrol et. Önümüzdeki 31 gün içinde bir son tarih seç.',
          )}
        </p>
      ) : (
        <>
          <CompareOdds
            profile={profile}
            now={now}
            draft={d}
            pair={conditions(d, model.results, now)}
            except={existing?.id}
            hide={!!study}
            revealed={revealed}
            reveal={() => reveal(true)}
          />
          <Past
            profile={profile}
            trip={d.trip && pick === 0}
            draft={d}
            apply={(n) => patch({ need: n, estimate: d.estimate ?? d.need, suggested: false })}
          />
          <section className="weekAction" aria-live="polite">
            <small>{path.name}</small>
            <h2>
              {result.gap
                ? t('Still missing ', 'Eksik süre · ') + duration(result.gap)
                : t('Your goal fits the available hours.', 'Hedefin boş saatlerine sığıyor.')}
            </h2>
            {extra !== 0 && (
              <p>
                {t(
                  duration(Math.abs(extra)) + (extra > 0 ? ' more time than ' : ' less time than ') + d.ways[1 - pick].name,
                  '“' +
                    d.ways[1 - pick].name +
                    '” seçeneğine göre ' +
                    duration(Math.abs(extra)) +
                    (extra > 0 ? ' daha fazla zaman kalıyor.' : ' daha az zaman kalıyor.'),
                )}
              </p>
            )}
            {result.gap > 0 && other.gap < result.gap && (
              <button
                className="subtle"
                onClick={() => {
                  choose(pick ? 0 : 1);
                  move(undefined);
                }}
              >
                {t('Reduce the gap by ', 'Açığı azalt · ')}
                {duration(result.gap - other.gap)} <ArrowRight /> {d.ways[1 - pick].name}
              </button>
            )}
            {path.minutes > 0 && result.cost === 0 && (
              <p>
                {t(
                  'This block overlaps no free working hours before the deadline.',
                  'Bu blok son tarihe kadar boş çalışma saatlerinden yer almıyor.',
                )}
              </p>
            )}
            {selected ? (
              <>
                <h3>
                  {t('Protect this block', 'Bu zamanı ayır')} · {time(selected.start)} –{' '}
                  {Number.isFinite(selected.start + selected.minutes * 60000)
                    ? clock(selected.start + selected.minutes * 60000)
                    : '—'}
                </h3>
                <p>
                  {t('Work still to schedule afterwards', 'Bu bloktan sonra planlanacak iş')} ·{' '}
                  {howLong(Math.max(0, d.need - selected.minutes))}
                </p>
                <div className="weekGrid">
                  <label>
                    {t('Work starts', 'Çalışma başlangıcı')}
                    <input
                      type="datetime-local"
                      value={local(selected.start)}
                      onChange={(e) => move({ ...selected, start: Date.parse(e.target.value) })}
                    />
                  </label>
                  <label>
                    {t('Block (minutes)', 'Blok (dakika)')}
                    <input
                      type="number"
                      min="1"
                      value={Number.isFinite(selected.minutes) ? selected.minutes : ''}
                      onChange={(e) => move({ ...selected, minutes: e.target.valueAsNumber })}
                    />
                  </label>
                </div>
                {block && (
                  <button className="subtle" onClick={() => move(undefined)}>
                    <RotateCcw />
                    {t('Use suggested time', 'Önerilen saati kullan')}
                  </button>
                )}
                {(!fits(result.slots, selected) || selected.minutes > result.available) && (
                  <p role="alert">
                    {t('Outside your available time. Choose another block.', 'Boş zamanına sığmadı. Başka bir blok seç.')}
                  </p>
                )}
                <label>
                  {t('Ask me how it went', 'Sonucu sor')}
                  <input
                    type="datetime-local"
                    min={local(d.due)}
                    value={local(check)}
                    onChange={(e) => ask(Date.parse(e.target.value))}
                  />
                </label>
                {!(check >= d.due) && (
                  <p role="alert">{t('Choose a review after the deadline.', 'Son tarihten sonraki bir zamanı seç.')}</p>
                )}
                <p>
                  {t(
                    'Only the work block is added to Forenod. The review appears here, and in morning mail if enabled.',
                    'Forenod takvimine yalnızca çalışma bloğu eklenir. Sonuç sorusu burada, sabah e-postaları açıksa orada da görünür.',
                  )}
                </p>
                {needsConfirmation && (
                  <label className="weekCheck">
                    <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
                    {t(
                      'Use the estimated hours shown for this comparison.',
                      'Bu hesapta gösterilen tahmini süreleri kullan.',
                    )}
                  </label>
                )}
                {study?.mode === 'both' && !existing && (
                  <div className="weekResearch">
                    <h3>{t('Choose one test for this plan', 'Bu plan için tek bir deney seç')}</h3>
                    <div className="weekRow">
                      {(['forecast', 'offer'] as const).map((m) => (
                        <button
                          key={m}
                          className="subtle"
                          aria-pressed={trial === m}
                          onClick={() => {
                            selectTrial(m);
                            include(false);
                          }}
                        >
                          {m === 'forecast'
                            ? t('Compare forecasts', 'Tahminleri karşılaştır')
                            : t('Test the message', 'Mesajı sına')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {offer &&
                  (locked ? (
                    <p>
                      {t(
                        'This prediction was already visible. Start with a new plan to compare forecasts.',
                        'Bu tahmin zaten görüldü. Karşılaştırma için yeni bir planla başla.',
                      )}
                    </p>
                  ) : (
                    <StudyChoice offer={offer} include={measuring} toggle={include} self={self} type={guess} />
                  ))}
                {existing?.decision.study && check > existing.decision.study.due + 14 * 86400000 && (
                  <p role="status">
                    {t(
                      'This review falls outside the study window. The result will only update your own history.',
                      'Sonuç zamanı deney süresini aşıyor. Yanıtın yalnız kendi geçmişini güncelleyecek.',
                    )}
                  </p>
                )}
                {existing?.decision.study && check < existing.decision.study.due && (
                  <p role="alert">
                    {t('Keep the review after the original deadline.', 'Sonuç zamanını ilk son tarihten sonra tut.')}
                  </p>
                )}
                {!d.goal.trim() && <p>{t('Add a goal above before saving.', 'Kaydetmek için yukarıya bir hedef yaz.')}</p>}
                <button className="solid" disabled={!canSave} onClick={commit}>
                  <CalendarDays />
                  {existing ? t('Update calendar', 'Takvimi güncelle') : t('Add to my calendar', 'Takvimime ekle')}
                </button>
                {error && (
                  <p role="alert">
                    {t(
                      'Could not save. Check your calendar and source note.',
                      'Kaydedilemedi. Takvimini ve kaynak notu kontrol et.',
                    )}
                  </p>
                )}
              </>
            ) : (
              <p>
                {t(
                  'No open block. Try the other path or change your work hours.',
                  'Boş blok kalmadı. Diğer yolu dene veya çalışma saatlerini değiştir.',
                )}
              </p>
            )}
          </section>
        </>
      )}
    </article>
  );
}

export function Decide({ profile, now, sample, options, initial, focus, change, calendar }: Props) {
  const plans = records(profile);
  const due = plans.filter((n) => !n.decision.outcome && n.decision.review <= now);
  const [selected, select] = useState(focus ?? ((!initial && due[0]?.id) || ''));
  const [writing, type] = useState(''),
    [lastSaved, saved] = useState('');
  const [view, show] = useState<{ idea?: Idea; existing?: Row; version: number }>(() => ({
    idea: initial ?? options[0],
    version: 0,
  }));
  const [planning, plan] = useState(!selected && (!!initial || !!options.length || !plans.length));
  const head = useRef<HTMLDivElement>(null);
  const top = () => head.current?.scrollIntoView({ block: 'start' });
  const start = (idea?: Idea, existing?: Row) => {
    saved('');
    select('');
    plan(true);
    show({ idea, existing, version: view.version + 1 });
    top();
  };
  const current = plans.find((n) => n.id === selected);
  const score = impact(profile);
  const complete = plans.filter((n) => n.decision.outcome);
  const ratings = complete.filter((n) => n.decision.outcome?.useful !== undefined);
  const visit = (id: string) => {
    select(id);
    plan(false);
    top();
  };
  const parse = () => {
    const text = writing.trim();
    if (!text) return;
    const idea = fromText(text, now, profile.hinges?.ground.city);
    start(
      idea ?? {
        key: 'typed',
        draft: { ...blank(now), goal: text.slice(0, 240), basis: text.slice(0, 360) },
        pick: 0,
        question: t('Compare your options', 'Seçeneklerini karşılaştır'),
      },
    );
  };
  return (
    <div className="weekDesk" ref={head}>
      <div className="weekHeading">
        <small>
          {sample
            ? t('Example · changes stay in this demo', 'Örnek · değişiklikler demoda kalır')
            : t('This week', 'Bu hafta')}
        </small>
        <h1>
          {planning
            ? (view.idea?.question ?? t('How will you make time?', 'Nasıl zaman açabilirsin?'))
            : t('Your decisions', 'Kararların')}
        </h1>
        <p>
          {t(
            'Compare your options, make space on your calendar and check what happened.',
            'İki yolu karşılaştır, takviminde yer aç ve ne olduğunu kaydet.',
          )}
        </p>
      </div>
      {!sample && <ResearchPanel profile={profile} now={now} change={change} />}
      {due
        .filter((n) => n.id !== selected)
        .map((n) => (
          <button className="weekPrompt" key={n.id} onClick={() => visit(n.id)}>
            <Check />
            {t('How did it go?', 'Nasıl geçti?')} · {n.title}
          </button>
        ))}
      {planning ? (
        <>
          <details key={'input-' + view.version} className="weekInput" open={!view.idea}>
            <summary>{t('Describe a decision', 'Kararını anlat')}</summary>
            <textarea
              value={writing}
              maxLength={4000}
              onChange={(e) => type(e.target.value)}
              placeholder={t(
                'I need 15 hours to finish my experiments. I might fly to Doha on Thursday.',
                'Deneyleri bitirmek için 15 saat lazım. Perşembe Doha’ya gitmeyi düşünüyorum.',
              )}
            />
            <button className="solid" disabled={!writing.trim()} onClick={parse}>
              {t('Compare', 'Karşılaştır')}
              <ArrowRight />
            </button>
            <p>{t('You can also record a voice note in your diary.', 'Günlüğüne sesli not da bırakabilirsin.')}</p>
          </details>
          {options.length > 0 && (
            <div className="weekRow">
              {options.slice(0, 5).map((x) => (
                <button key={x.key} className="subtle" aria-pressed={view.idea?.key === x.key} onClick={() => start(x)}>
                  {x.draft.ways[0].name}
                </button>
              ))}
              <button className="subtle" onClick={() => start()}>
                <Plus />
                {t('New', 'Yeni')}
              </button>
            </div>
          )}
          {view.existing && (
            <button className="subtle" onClick={() => visit(view.existing!.id)}>
              {t('Cancel changes', 'Değişikliklerden vazgeç')}
            </button>
          )}
          <Planner
            key={'planner-' + view.version}
            sample={sample}
            profile={profile}
            now={now}
            idea={view.idea}
            existing={view.existing}
            change={change}
            saved={(id) => {
              saved(id);
              visit(id);
            }}
          />
        </>
      ) : (
        <>
          {current && lastSaved === current.id && (
            <p className="weekSuccess" role="status">
              <Check />
              {t('Work block saved. We’ll revisit this plan on ', 'Çalışma bloğu kaydedildi. Planına döneceğimiz tarih · ')}
              {time(current.decision.review)}
            </p>
          )}
          {current && (
            <Review
              key={current.id}
              item={current}
              profile={profile}
              now={now}
              change={change}
              calendar={calendar}
              revise={() =>
                start(
                  {
                    key: current.id,
                    draft: current.decision.draft,
                    pick: current.decision.pick,
                    question: t('Change plan', 'Planı değiştir'),
                  },
                  current,
                )
              }
            />
          )}
          <button className="solid" onClick={() => start(options[0])}>
            <Plus />
            {t('Compare another decision', 'Yeni karar karşılaştır')}
          </button>
        </>
      )}
      {plans.length > 0 && (
        <section className="weekList">
          <h2>{t('Your plans', 'Planların')}</h2>
          <p>
            {complete.length}/{plans.length} {t('reviewed', 'sonuç kaydedildi')}
            {!!ratings.length &&
              ' · ' +
                ratings.filter((n) => n.decision.outcome?.useful).length +
                '/' +
                ratings.length +
                t(' helped you decide', ' kararda fayda sağladı')}
          </p>
          {score.answered > 0 && (
            <p>
              {t('You changed a plan in ', 'Planını değiştirdiğin hafta sayısı · ')}
              {score.weeks}
              {t(' distinct weeks', '')} · {score.changed}/{score.answered}{' '}
              {t('decisions with feedback', 'yanıtladığın karar')}
            </p>
          )}
          {score.measured > 0 && (
            <p>
              {t(
                'Average time estimate error, original → adjusted',
                'Ortalama süre tahmin hatası, ilk tahmin → düzeltilmiş tahmin',
              )}{' '}
              · {duration(score.before)} → {duration(score.after)} · {score.measured}{' '}
              {t('completed plans with adjustments', 'süresini düzelttiğin tamamlanmış plan')}
            </p>
          )}
          {plans.map((n) => (
            <button className="weekPrompt" key={n.id} aria-pressed={n.id === selected} onClick={() => visit(n.id)}>
              <span>
                <strong>{n.title}</strong>
                {n.decision.draft.ways[n.decision.pick].name} ·{' '}
                {n.decision.outcome
                  ? n.decision.outcome.finished
                    ? t('On time', 'Zamanında')
                    : t('Missed', 'Yetişmedi')
                  : time(n.decision.review)}
              </span>
              <ArrowRight />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
