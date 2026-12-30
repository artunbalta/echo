import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, FlaskConical, Plus } from 'lucide-react';
import type { Profile } from './memory';
import { either as t, percent } from './tongue';
import { duration, labelTime, type Decision, type Draft } from './decision';
import { challenge, MIN_HISTORY, stress, type Conditions } from './personalWeek';
import {
  enrollment,
  joinStudy,
  stopStudy,
  extraFits,
  offerEvent,
  offerText,
  type Mode,
  type Opportunity,
} from './weekStudy';
import { extract, bounds, armStats, scoreboard, progress, type File, type Guess, type Offer } from './weekScores';

type Change = (f: (p: Profile) => Profile | undefined) => boolean;
const pct = (p: number) => percent(Math.round(p * 100));
const points = (p: number) => (Math.round(100 * p) > 0 ? '+' : '') + Math.round(100 * p) + t(' pp', ' puan');
const score = (x: number | null) => (x === null ? '—' : x.toFixed(3));
const names = () => ({
  self: t('You', 'Sen'),
  model: 'Forenod',
  adaptive: t('Adaptive mix', 'Uyarlanmış tahmin'),
  base: t('Time + past rate', 'Vakit + geçmiş oran'),
  calendar: t('Time alone', 'Sadece vakit'),
  rate: t('Past rate', 'Geçmiş oran'),
});

export function CompareOdds({
  profile,
  now,
  draft,
  pair,
  except,
  hide,
  revealed,
  reveal,
}: {
  profile: Profile;
  now: number;
  draft: Draft;
  pair: Conditions;
  except?: string;
  hide: boolean;
  revealed: boolean;
  reveal: () => void;
}) {
  const [loss, setLoss] = useState(60),
    [over, setOver] = useState(25);
  const result = stress(pair, loss, over);
  const key = JSON.stringify(pair);
  const model = useMemo(() => challenge(profile, pair, now, except), [profile, key, now, except]);
  const timeGap = model.paths[0].calendar - model.paths[1].calendar;
  const cold = model.days < MIN_HISTORY;
  const useOdds = !hide && !cold;
  const usable = useOdds && model.paths.every((x) => x.similar >= 3);
  return (
    <section className="weekResearch scenarios">
      <h3>{t('What if the week gets harder?', 'Hafta planladığından zor geçerse?')}</h3>
      <div className="weekGrid">
        <label>
          {t('Unexpected time lost', 'Beklenmedik zaman kaybı')} · {duration(loss)}
          <input
            aria-label={t('Lost minutes', 'Kaybedilen dakika')}
            type="range"
            min="0"
            max="240"
            step="15"
            value={loss}
            onChange={(e) => setLoss(+e.target.value)}
          />
        </label>
        <label>
          {t('Extra work', 'Ek iş yükü')} · {pct(over / 100)}
          <input
            aria-label={t('Extra workload', 'Ek iş oranı')}
            type="range"
            min="0"
            max="100"
            step="5"
            value={over}
            onChange={(e) => setOver(+e.target.value)}
          />
        </label>
      </div>
      <div className="scenarioPair" aria-live="polite">
        {result.map((r, i) => (
          <div key={i}>
            <strong>{draft.ways[i].name}</strong>
            <span className={r.fits ? 'surplus' : 'shortfall'}>
              {r.fits ? duration(r.margin) + t(' spare', ' pay') : duration(r.gap) + t(' short', ' eksik')}
            </span>
            <span>
              {duration(r.free)} / {duration(r.need)} {t('needed', 'gereken')}
            </span>
            <div className="weekTrack" aria-hidden>
              <i style={{ width: Math.min(100, (r.free / r.need) * 100) + '%' }} />
            </div>
          </div>
        ))}
      </div>
      <p>
        {t(
          'Both options get the same shock. Drag to test a different assumption. Your calendar stays unchanged.',
          'İki yola da aynı koşulu uyguladım. Kaydırarak farklı süreleri dene. Takvimin değişmez.',
        )}
      </p>
      <h3>{t('On-time completion under the original plan', 'İlk plana göre zamanında bitirme')}</h3>
      {hide ? (
        <p>
          {t(
            'While you take part, this comparison hides the model’s probabilities.',
            'Deney sürerken bu karşılaştırmadaki model olasılıkları gizlenir.',
          )}
        </p>
      ) : cold ? (
        <p>
          {t('Confirmed planning days', 'Sonucu bilinen plan günleri')} · {model.days}/{MIN_HISTORY}.{' '}
          {t(
            'I’ll show personal estimates once enough days are recorded.',
            'Yeterli gün kaydedildiğinde kişisel tahminlerini göstereceğim.',
          )}
        </p>
      ) : !revealed ? (
        <button className="subtle" onClick={reveal}>
          {t('Show my personal estimates', 'Kişisel tahminlerimi göster')}
        </button>
      ) : (
        <>
          <div className="scenarioPair">
            {model.paths.map((s, i) => (
              <div key={i}>
                <strong>{draft.ways[i].name}</strong>
                {s.similar >= 3 ? (
                  <>
                    <b>{pct(s.p)}</b>
                    <span>
                      {t('90% model range', '%90 model aralığı')} · {pct(s.low)} – {pct(s.high)}
                    </span>
                    <span>
                      {t('Time alone', 'Sadece süreyle')} · {pct(s.calendar)}
                    </span>
                    {model.tested > 0 && (
                      <span>
                        {t('Adaptive mix', 'Uyarlanmış tahmin')} · {pct(s.adaptive)}
                      </span>
                    )}
                  </>
                ) : (
                  <span>{t('Too few matching plans', 'Benzer plan sayısı yetersiz')}</span>
                )}
                <span>
                  {s.finished}/{s.similar}{' '}
                  {pair[i].travel
                    ? t('travel plans finished', 'seyahatli plan tamamlandı')
                    : t('plans without travel finished', 'seyahatsiz plan tamamlandı')}
                </span>
              </div>
            ))}
          </div>
          {usable && (
            <p>
              {t('A minus B with time alone', 'Yalnız süreye göre A eksi B')} · {points(timeGap)}
              <br />
              {t('With your history', 'Geçmişin de hesaba katıldığında')} · {points(model.delta.mean)} (
              {points(model.delta.low)} … {points(model.delta.high)}).{' '}
              {model.delta.low <= 0 && model.delta.high >= 0
                ? t('The ordering is uncertain.', 'Hangisinin daha iyi olduğu belirsiz.')
                : t(
                    'This is a model comparison, not an observed effect.',
                    'Bu fark modelden geliyor. Gerçek etkisini bilmiyoruz.',
                  )}
              {pair[0].travel !== pair[1].travel && (
                <>
                  {' '}
                  {t(
                    'If you travel on busier weeks, the model may attribute that workload to travel. Cancelling a trip may not recover this difference.',
                    'Yoğun haftalarda seyahat ediyorsan model o yoğunluğu seyahate bağlayabilir. Seyahati iptal edince bu farkın kapanacağını söyleyemeyiz.',
                  )}
                </>
              )}
            </p>
          )}
          <details>
            <summary>{t('Where do these numbers come from?', 'Bu sayıları nasıl hesapladın?')}</summary>
            {model.tested > 0 && (
              <p>
                {t(
                  'The additional estimate combines personal and calendar predictions. Weight on the personal model',
                  'Ek tahmin, kişisel ve takvim tahminlerini birleştirir. Kişisel modelin ağırlığı',
                )}{' '}
                · {pct(model.personalWeight)} · {model.tested} {t('previously scored plans', 'önceden puanlanmış plan')}.
              </p>
            )}
            <p>
              {model.count} {t('prior results across', 'geçmiş sonuç ·')} {model.days}{' '}
              {t(
                'days. The model learns from travel, workload, deadline, free time and uninterrupted blocks. Recent days weigh more.',
                'gün. Model seyahati, iş yükünü, son tarihi, boş zamanı ve kesintisiz blokları kullanır. Yakın tarihlere daha çok ağırlık verir.',
              )}
            </p>
            <p>
              {t(
                'The ranges reflect uncertainty in model parameters. You only live one path. Travel can coincide with harder weeks, so the difference cannot isolate its effect.',
                'Aralıklar model parametrelerindeki belirsizliği gösterir. Yalnızca bir yolu yaşarsın. Seyahatler yoğun haftalara denk gelebilir, dolayısıyla farkın sebebini buradan çıkaramayız.',
              )}
            </p>
          </details>
        </>
      )}
    </section>
  );
}

function download(file: File) {
  const href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'forenod-' + file.mode + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 15000);
}
function Scorecard({ file }: { file: File }) {
  if (file.mode === 'both' && file.rows.length) {
    const forecasts = file.rows.filter((r): r is Guess => r.mode === 'forecast');
    const change = progress(forecasts);
    const offers = file.rows.filter((r): r is Offer => r.mode === 'offer');
    return (
      <>
        <p>
          {t('Predictions', 'Tahminler')} · {forecasts.length} · {t('Messages', 'Mesajlar')} · {offers.length}
        </p>
        {!!forecasts.length && <Scorecard file={{ ...file, mode: 'forecast', rows: forecasts }} />}
        <details>
          <summary>{t('Does more history help?', 'Geçmişin arttıkça daha faydalı mı?')}</summary>
          <p>
            {t('Matured forecast results, weeks 1–4 and 5–8', 'Yanıt süresi dolan tahminler, 1–4 ve 5–8. haftalar')} ·{' '}
            {change.early.paired} → {change.late.paired}
          </p>
          {change.vsTime === null ? (
            <p>
              {t(
                'Compare after at least three scored predictions in each period and more history in the second.',
                'Her dönemde en az üç sonuç ve ikinci dönemde daha fazla geçmiş biriktiğinde karşılaştıracağız.',
              )}
            </p>
          ) : (
            <>
              <p>
                {t('Change in Brier advantage over time alone', 'Süre hesabına göre Brier avantajındaki değişim')} ·{' '}
                {score(change.vsTime)}
              </p>
              <p>
                {t('Change in advantage over your forecast', 'Senin tahminine göre avantajdaki değişim')} ·{' '}
                {score(change.vsSelf)}
              </p>
              {change.helpful !== null && (
                <p>
                  {t('Change in share of helpful comparisons', 'Faydalı bulduğun karşılaştırmaların oranındaki değişim')} ·{' '}
                  {points(change.helpful)}
                </p>
              )}
              <p>
                {t(
                  'Positive means improvement. The work itself can change between periods.',
                  'Pozitif değer iyileşme gösterir. İki dönemde işlerin zorluğu da değişmiş olabilir.',
                )}
              </p>
            </>
          )}
        </details>
        {!!offers.length && <Scorecard file={{ ...file, mode: 'offer', rows: offers }} />}
      </>
    );
  }
  if (!file.rows.length)
    return (
      <p>
        {t(
          'Include your next eligible plan at the save step.',
          'Bir sonraki uygun planını kaydederken deneye dahil edebilirsin.',
        )}
      </p>
    );
  if (file.mode === 'offer') {
    const rows = file.rows as Offer[],
      range = bounds(rows);
    return (
      <>
        <h3>{t('All assignments', 'Tüm atamalar')}</h3>
        <div className="scenarioPair">
          {([0, 1] as const).map((arm) => {
            const x = armStats(rows, arm);
            return (
              <div key={arm}>
                <strong>{arm ? t('Personalised', 'Kişisel') : t('Standard', 'Standart')}</strong>
                <span>
                  {x.assigned} {t('assigned', 'atama')} · {x.shown} {t('shown', 'gösterim')}
                </span>
                <span>
                  {x.used} {t('second blocks added', 'eklenen ikinci blok')}
                </span>
                <span>
                  {x.yes}/{x.answered} {t('on time among replies', 'yanıtta zamanında')}
                </span>
                <span>
                  {x.waiting} {t('pending', 'bekliyor')} · {x.missing} {t('unknown', 'bilinmiyor')}
                </span>
              </div>
            );
          })}
        </div>
        {range && (
          <p>
            {t('Possible difference if missing outcomes go either way', 'Bilinmeyenler iki uçta sonuçlanırsa olası fark')} ·{' '}
            {points(range.low)} … {points(range.high)}
          </p>
        )}
        <p>
          {t(
            'These are counts from your plans. They cannot establish whether the suggestion worked.',
            'Bu sayımlar kendi planlarına ait. Önerinin etkili olup olmadığını tek başına gösteremez.',
          )}
        </p>
      </>
    );
  }
  const s = scoreboard(file.rows as Guess[]);
  return (
    <>
      <h3>{t('Who was closer?', 'Kim daha yakın tahmin etti?')}</h3>
      <p>
        {s.paired} {t('paired outcomes', 'ortak sonuç')} · {s.waiting} {t('pending', 'bekliyor')} · {s.missing}{' '}
        {t('unknown', 'bilinmiyor')}
      </p>
      {s.paired > 0 && (
        <>
          {s.calibration && s.paired >= 5 && (
            <div className="scenarioPair">
              <div>
                <strong>{t('Your average prediction', 'Ortalama tahminin')}</strong>
                <b>{pct(s.calibration.self)}</b>
                <span>Forenod · {pct(s.calibration.model)}</span>
              </div>
              <div>
                <strong>{t('Actually on time', 'Zamanında tamamladığın')}</strong>
                <b>{pct(s.calibration.actual)}</b>
                <span>
                  {t('Your estimate minus actual', 'Tahminin eksi gerçekleşen')} ·{' '}
                  {points(s.calibration.self - s.calibration.actual)}
                </span>
              </div>
            </div>
          )}
          <p>
            {t('Brier error · 0 is perfect. Lower is better.', 'Brier hatası · Sıfır kusursuzdur. Düşük değer daha iyidir.')}
          </p>
          {(['self', 'model', 'adaptive', 'base', 'calendar', 'rate'] as const).map((k) => (
            <div key={k} className="scoreRow">
              <span>{names()[k]}</span>
              <div className="weekTrack">
                <i style={{ width: (s.scores[k] ?? 0) * 100 + '%' }} />
              </div>
              <strong>{score(s.scores[k])}</strong>
            </div>
          ))}
          <p>
            {s.experienced}/{s.paired}{' '}
            {t(
              'predictions had five days of history. The rest include the initial assumptions.',
              'tahminde en az beş günlük geçmiş vardı. Diğerleri başlangıç varsayımlarını da içerir.',
            )}
          </p>
          <details>
            <summary>
              {t('How often did each probability come true?', 'Söylenen olasılıklar ne sıklıkta gerçekleşti?')}
            </summary>
            {s.bands
              .filter((b) => b.n)
              .map((b) => (
                <p key={b.lo}>
                  {t('Predicted', 'Tahmin')} {pct(b.said!)} → {t('actual', 'gerçekleşen')} {pct(b.observed!)} · n={b.n}
                </p>
              ))}
            <p>
              {t(
                'Observed differences can change with new plans and missing replies.',
                'Yeni planlar ve eksik yanıtlar bu farkları değiştirebilir.',
              )}
            </p>
          </details>
        </>
      )}
    </>
  );
}
export function ResearchPanel({ profile, now, change }: { profile: Profile; now: number; change: Change }) {
  const [mode, setMode] = useState<Mode>('forecast'),
    [confirm, ask] = useState(false),
    [consent, agree] = useState(false),
    [error, fail] = useState(false);
  const active = enrollment(profile),
    file = extract(profile, now);
  const ready = file?.rows.filter((r) => r.mode !== 'forecast' || r.state !== 'waiting') ?? [];
  return (
    <details className="weekResearch labPanel">
      <summary>
        <FlaskConical />
        {active
          ? active.mode === 'both'
            ? t('My pilot', 'Pilotum')
            : active.mode === 'forecast'
              ? t('My forecasts', 'Tahminlerim')
              : t('My suggestion experiment', 'Öneri deneyim')
          : t('Test Forenod on your plans · optional', 'Forenod’u kendi planlarında sına · isteğe bağlı')}
      </summary>
      {active && file ? (
        <>
          <Scorecard file={file} />
          <details>
            <summary>{t('Manage participation and data', 'Katılımı ve veriyi yönet')}</summary>
            <p>
              {t(
                'A coded file includes relative days, outcomes and study metrics. It excludes your text, account, names and exact dates. Only you choose whether to share it.',
                'Kodlu dosya göreli günleri, sonuçları ve deney ölçümlerini içerir. Metinler, hesap bilgileri, isimler ve kesin tarihler dışarıda kalır. Paylaşım sana bağlıdır.',
              )}
            </p>
            <div className="weekRow">
              <button className="subtle" disabled={!ready.length} onClick={() => download({ ...file, rows: ready })}>
                <Download />
                {t('Save my data', 'Verimi indir')}
              </button>
              {ready.length < file.rows.length && (
                <p>
                  {t(
                    'Pending forecasts are excluded until answered or expired.',
                    'Bekleyen tahminler yanıtlanana veya süreleri dolana kadar dosyaya girmez.',
                  )}
                </p>
              )}
              <button className="subtle" onClick={() => ask(!confirm)}>
                {t('End participation', 'Katılımı bitir')}
              </button>
            </div>
            {confirm && (
              <>
                <p>
                  {t(
                    'This removes the study records from your desk after sync. Calendar blocks, ordinary results and your downloaded copies remain.',
                    'Eşitleme tamamlanınca deney kayıtların masandan silinir. Takvim blokların, normal sonuçların ve indirdiğin dosyalar kalır.',
                  )}
                </p>
                <button
                  className="subtle"
                  onClick={() => {
                    const ok = change((p) => stopStudy(p, Date.now()));
                    fail(!ok);
                    if (ok) {
                      ask(false);
                      agree(false);
                    }
                  }}
                >
                  {t('Stop and erase study data', 'Durdur ve deney verisini sil')}
                </button>
              </>
            )}
          </details>
        </>
      ) : (
        <>
          <div className="weekRow">
            {(['forecast', 'offer', 'both'] as const).map((m) => (
              <button
                className="subtle"
                key={m}
                onClick={() => {
                  setMode(m);
                  agree(false);
                }}
                aria-pressed={m === mode}
              >
                {m === 'both'
                  ? t('Both on separate plans', 'İkisi de, farklı planlarda')
                  : m === 'forecast'
                    ? t('Me vs Forenod', 'Ben ve Forenod')
                    : t('Test suggestions', 'Önerileri sına')}
              </button>
            ))}
          </div>
          <p>
            {mode === 'both'
              ? t(
                  'Pick one test per plan. For predictions, enter your estimate before seeing ours. For messages, a fair draw selects a standard or personal explanation of the same second block. We also track how helpful you found the comparison over time.',
                  'Her planda bir deney seç. Tahminde önce kendi yüzdeni gir. Mesaj deneyinde aynı ikinci blok için standart veya kişisel açıklama eşit olasılıkla seçilir. Karşılaştırmayı faydalı bulup bulmadığın da zaman içinde ölçülür.',
                )
              : mode === 'forecast'
                ? t(
                    'Give your probability of finishing before you see mine. After each result we compare both forecasts against the same deadline.',
                    'Son tarihe yetişme ihtimalini benim tahminimi görmeden yaz. Sonucu kaydettiğinde ikimizin tahminini aynı hedef üzerinden karşılaştıracağız.',
                  )
                : t(
                    'For each eligible plan a fair draw selects a standard or a personalised message. Both offer the same second work block. Only you can add it.',
                    'Her uygun planda eşit olasılıkla standart veya kişisel bir mesaj seçilir. Her iki mesaj da aynı ek çalışma bloğunu sunar. Takvime eklemek sana bağlıdır.',
                  )}
          </p>
          <p>
            {t(
              'Join only for ordinary work, not health, money or safety decisions. You choose each plan. The first answer within 14 days of its deadline is used. Your data stays in your desk and syncs with your account as usual. No automatic research upload or charge.',
              'Yalnızca sıradan çalışma hedeflerini dahil et. Sağlık, para ve güvenlikle ilgili kararları dışarıda bırak. Her plan için sen seçersin. Son tarihten sonraki 14 günde verdiğin ilk yanıt kullanılır. Veriler masanda saklanır ve hesabınla normal şekilde eşitlenir. Araştırmacılara otomatik aktarım ve ek ücret yok.',
            )}
          </p>
          <label className="weekCheck">
            <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />
            {t(
              'I agree to this optional experiment and can stop and erase its data here.',
              'Bu gönüllü deneye katılmayı kabul ediyorum. Buradan ayrılıp deney verilerimi silebilirim.',
            )}
          </label>
          <button
            className="solid"
            disabled={!consent}
            onClick={() => {
              const ok = change((p) => joinStudy(p, mode, Date.now()));
              fail(!ok);
              if (ok) agree(false);
            }}
          >
            {t('Enable for new plans', 'Yeni planlar için aç')}
          </button>
        </>
      )}
      {error && <p role="alert">{t('Could not save your choice.', 'Tercihin kaydedilemedi.')}</p>}
    </details>
  );
}

export function StudyChoice({
  offer,
  include,
  toggle,
  self,
  type,
}: {
  offer: Opportunity;
  include: boolean;
  toggle: (v: boolean) => void;
  self: string;
  type: (v: string) => void;
}) {
  if ('reason' in offer) {
    const notes = {
      off: '',
      revision: t('The original assignment stays fixed when a plan changes.', 'Plan değiştiğinde ilk atama korunur.'),
      window: t(
        'Choose a deadline 1 hour to 7 days away and review within the following week.',
        'Deneye katılmak için 1 saat ile 7 gün arası bir hedef ve sonrasında en geç 7 gün içinde bir sonuç zamanı seç.',
      ),
      repeat: t('Already included this task.', 'Bu iş zaten deneye girdi.'),
      today: t('One draw per day at most.', 'Günde en fazla bir çekiliş yapılır.'),
      overlap: t('Another trial is still in progress.', 'Başka bir planın deneyi sürüyor.'),
      noRoom: t(
        'The first block must leave at least 30 minutes of work and a free slot after a 15-minute break.',
        'İlk bloktan sonra en az 30 dakika iş kalmalı ve 15 dakikalık aranın ardından takviminde en az 30 dakika boşluk olmalı.',
      ),
      notReady: t('Finish your plan to check eligibility.', 'Uygunluğu kontrol etmek için planını tamamla.'),
    };
    return notes[offer.reason] ? <p>{notes[offer.reason]}</p> : null;
  }
  return (
    <div className="weekResearch">
      <label className="weekCheck">
        <input type="checkbox" checked={include} onChange={(e) => toggle(e.target.checked)} />
        {t(
          'This is a low-risk, flexible task. Include this plan in my experiment.',
          'Bu düşük riskli, değiştirilebilir bir iş. Bu planı deneyime dahil et.',
        )}
      </label>
      {include && offer.mode === 'forecast' && (
        <label>
          {t('Your probability of finishing this goal on time (%)', 'Bu hedefi zamanında bitirme ihtimalin (%)')}
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            placeholder="0–100"
            value={self}
            onChange={(e) => type(e.target.value)}
          />
          {t(
            'The clock and calendar are visible to both of us. I will reveal my forecast after you answer.',
            'Saat ve takvim ikimize de açık. Sonucu yazdığında tahminimi göstereceğim.',
          )}
        </label>
      )}
      {include && offer.mode === 'offer' && (
        <p>
          {t(
            'Your message is drawn after saving. Your deadline stays fixed for scoring.',
            'Kaydettikten sonra mesajın seçilecek. Değerlendirmede ilk son tarih geçerli.',
          )}
        </p>
      )}
    </div>
  );
}

export function AfterPlan({
  profile,
  id,
  d,
  minutes,
  now,
  change,
}: {
  profile: Profile;
  id: string;
  d: Decision;
  minutes: number;
  now: number;
  change: Change;
}) {
  const x = d.study;
  const ref = useRef<HTMLElement>(null),
    [error, fail] = useState(false);
  const available = !!x && x.mode === 'offer' && extraFits(profile, id, now);
  useEffect(() => {
    const el = ref.current;
    if (!el || !available || x?.mode !== 'offer' || x.shown !== undefined || typeof IntersectionObserver === 'undefined')
      return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && document.visibilityState === 'visible') {
          io.disconnect();
          change((p) => offerEvent(p, id, x.event, Date.now(), 'shown'));
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [available, id, x, change]);
  if (!x || x.token !== enrollment(profile)?.token) return null;
  if (x.mode === 'forecast') {
    const f = x.pair.paths[x.pick];
    return (
      <section className="weekResearch">
        <h3>{t('Saved before the outcome', 'Sonuçtan önce kaydedildi')}</h3>
        <p>
          {x.goal} · {labelTime(x.due)}
        </p>
        {x.label ? (
          <>
            <p>
              {t('Your prediction', 'Senin tahminin')} {pct(x.self)} · Forenod {pct(f.p)} ·{' '}
              {x.label.onTime ? t('On time', 'Zamanında') : t('Missed', 'Yetişmedi')}
            </p>
            <p>
              {t('Training days', 'Geçmiş gün sayısı')} · {x.pair.days}
              {x.pair.days < MIN_HISTORY ? t(' · mostly initial assumptions', ' · başlangıç varsayımları ağırlıklı') : ''}
            </p>
          </>
        ) : (
          <p>
            {now > x.due + 14 * 86400000
              ? t(
                  'No answer in the study window. Excluded from paired scores.',
                  'Yanıt süresi geçti. Ortak puanlara katılmadı.',
                )
              : t('Prediction hidden until the first result.', 'İlk sonuca kadar tahminler kapalı.')}
          </p>
        )}
      </section>
    );
  }
  if (x.used && !profile.items.some((n) => n.extraFor === id))
    return <p>{t('The second session was added and later removed.', 'İkinci blok eklendikten sonra kaldırıldı.')}</p>;
  if (x.used)
    return (
      <p className="weekSuccess">
        <Check />
        {t('Second session added', 'İkinci blok eklendi')} · {labelTime(x.extra.start)}
      </p>
    );
  if (!available)
    return (
      <p>
        {t(
          'The second session is no longer available. The first assignment stays recorded.',
          'İkinci blok artık uygun değil. İlk ataman kayıtlı kalır.',
        )}
      </p>
    );
  return (
    <section ref={ref} className="weekResearch">
      <h3>{t('Another work session?', 'Bir çalışma bloğu daha?')}</h3>
      <p>{offerText(d, minutes)}</p>
      <button className="solid" onClick={() => fail(!change((p) => offerEvent(p, id, x.event, Date.now(), 'use')))}>
        <Plus />
        {labelTime(x.extra.start)} · {duration(x.extra.minutes)} {t('Add', 'Ekle')}
      </button>
      {error && <p role="alert">{t('Check availability and try again.', 'Boş zamanı kontrol edip tekrar dene.')}</p>}
    </section>
  );
}
