import { sayIn, type Lang } from '@/lib/say';
import Drawn from './Drawn';
import { FIVE, SURE, TWENTY } from './figures';
import s from './Life.module.css';


const W = 520;
/** One measure, two ways of knowing: ink for the desk, a hollow mark for what it is held against. */
function Twenty({ lang }: { lang: Lang }) {
  const t = sayIn(lang), x = (v: number) => 118 + (v / 100) * (W - 118 - 46), n = (v: number) => (lang === 'tr' ? '%' + Math.round(v) : Math.round(v) + '%');
  return (
    <svg viewBox={`0 0 ${W} 232`} role="img" aria-label={t('How often the life somebody really lived ten years on was among the ones shown. First only: 14 in 100. First three: 34. First five: 46. All twenty: 87. Showing everybody the same twenty: 12, 27, 39 and 81.', 'On yıl sonra gerçekten yaşanan hayatın gösterilenler arasında olma payı. Yalnız ilki: %14. İlk üç: %34. İlk beş: %46. Yirmisi: %87. Herkese aynı yirmi gösterilseydi: %12, %27, %39 ve %81.')}>
      {TWENTY.map((r, i) => <g key={r.of} transform={`translate(0 ${10 + i * 56})`}>
        <text x="0" y="22">{r.of === 1 ? t('the first', 'ilki') : r.of === 20 ? t('all twenty', 'yirmisi') : t('first ' + (r.of === 3 ? 'three' : 'five'), 'ilk ' + (r.of === 3 ? 'üç' : 'beş'))}</text>
        <rect x={x(0)} y="6" height="24" width={x(r.ours) - x(0)} className={s.bar} style={{ transformOrigin: `${x(0)}px 0`, transitionDelay: i * 0.12 + 's' }} />
        <line x1={x(r.all)} x2={x(r.all)} y1="0" y2="36" stroke="#fff" strokeWidth="5" /><line x1={x(r.all)} x2={x(r.all)} y1="0" y2="36" stroke="#000" strokeWidth="1.5" strokeDasharray="3 3" />
        <text x={x(r.ours) + 9} y="24" className={s.figure}>{n(r.ours)}</text>
      </g>)}
    </svg>
  );
}
function Sure({ lang }: { lang: Lang }) {
  const t = sayIn(lang), x = (v: number) => 74 + ((v - 40) / 50) * (W - 74 - 30), n = (v: number) => (lang === 'tr' ? '%' + v : v + '%');
  return (
    <svg viewBox={`0 0 ${W} 232`} role="img" aria-label={t('When it says it is 80% sure, how often it was right. Income: 81 in 100; a language model asked the same, 50. Mood: 82; the language model, 62.', '%80 eminim dediğinde ne kadar tuttu. Gelir: %81; aynı soru sorulan bir dil modeli %50. Keyif: %82; dil modeli %62.')}>
      <line x1={x(80)} x2={x(80)} y1="26" y2="196" stroke="#000" strokeDasharray="3 4" /><text x={x(80)} y="14" textAnchor="middle">{t('said: 80%', 'söylenen: %80')}</text>
      {SURE.map((r, i) => <g key={r.ours} transform={`translate(0 ${74 + i * 84})`}>
        <text x="0" y="6">{r.what[lang === 'tr' ? 1 : 0]}</text><line x1={x(40)} x2={x(90)} y1="0" y2="0" stroke="#bbb" />
        <line x1={x(r.model)} x2={x(80)} y1="0" y2="0" stroke="#000" strokeWidth="1.5" className={s.reach} />
        <circle cx={x(r.model)} cy="0" r="7.5" fill="#fff" stroke="#000" strokeWidth="1.8" /><text x={x(r.model)} y="-17" textAnchor="middle" className={s.figure}>{n(r.model)}</text>
        <circle cx={x(r.ours)} cy="0" r="8.5" /><text x={x(r.ours) + 8} y="30" textAnchor="middle" className={s.figure}>{n(r.ours)}</text>
      </g>)}
      <g transform="translate(74 222)"><circle cx="8" cy="-5" r="6" /><text x="22" y="0">Forenod</text><circle cx="124" cy="-5" r="6" fill="#fff" stroke="#000" strokeWidth="1.6" /><text x="138" y="0">{t('a language model', 'bir dil modeli')}</text></g>
    </svg>
  );
}
function Five({ lang }: { lang: Lang }) {
  const t = sayIn(lang), R = 150, x = (i: number) => 14 + (i / 4) * (W - R - 14), y = (v: number) => 196 - (v / 90) * 180, path = (v: readonly number[]) => v.map((q, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(q)).join(' '), n = (v: number) => (lang === 'tr' ? '%' + v : v + '%');
  return (
    <svg viewBox={`0 0 ${W} 232`} role="img" aria-label={t('How many of its suggestions fit the person, year by year. Hearing every day: 76, 76, 75, 72, 73 in 100. Only the first day: 33 falling to 17. The same advice for everybody: 26 falling to 22.', 'Önerilerin kişiye uyma payı, yıl yıl. Her günü duyunca: %76, 76, 75, 72, 73. Yalnız ilk günü duyunca: %33’ten %17’ye. Herkese aynı öğüt: %26’dan %22’ye.')}>
      <line x1="14" x2={W - R} y1={y(0)} y2={y(0)} stroke="#000" />
      {[0, 1, 2, 3, 4].map((i) => <text key={i} x={x(i)} y="222" textAnchor={i ? 'middle' : 'start'}>{i === 0 ? t('year 1', '1. yıl') : i + 1}</text>)}
      <path d={path(FIVE.all)} pathLength="1" className={s.stroke} strokeWidth="3.5" /><path d={path(FIVE.same)} className={s.faint} strokeWidth="1.5" /><path d={path(FIVE.first)} className={s.faint} strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx={x(4)} cy={y(73)} r="5" />
      <text x={x(4) + 13} y={y(73) + 5} className={s.figure}>{n(73)}</text><text x={x(4) + 13} y={y(73) + 25}>{t('hears your days', 'günlerini duyan')}</text>
      <text x={x(4) + 13} y={y(22) - 5}>{t('same for all, ', 'herkese aynı, ')}{n(22)}</text><text x={x(4) + 13} y={y(17) + 14}>{t('first day only, ', 'yalnız ilk gün, ')}{n(17)}</text>
    </svg>
  );
}
export default function Evidence({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  return (
    <section className={s.part} id="evidence">
      <h2>{t('Checked against lives already lived.', 'Yaşanmış hayatlarla sınandı.')}</h2>
      <div className={s.charts}>
        <figure>
          <figcaption><h3>{t('The life they lived was among the twenty.', 'Yaşadıkları hayat yirminin içindeydi.')}</h3><p>{t('855 real people, ten years later. The broken line is the same twenty shown to everybody.', '855 gerçek kişi, on yıl sonra. Kesik çizgi, herkese aynı yirmi gösterilseydi.')}</p></figcaption>
          <Drawn><Twenty lang={lang} /></Drawn>
        </figure>
        <figure>
          <figcaption><h3>{t('80% sure means 80%.', '%80 eminim derse %80 tutar.')}</h3><p>{t('Five years ahead, the same people put to a small language model.', 'Beş yıl sonrası. Aynı insanlar küçük bir dil modeline de soruldu.')}</p></figcaption>
          <Drawn><Sure lang={lang} /></Drawn>
        </figure>
        <figure>
          <figcaption><h3>{t('It’s worth telling it your days.', 'Gününü anlatmaya değer.')}</h3><p>{t('Suggestions that fit the person, over five years. A hundred invented lives.', 'Beş yıl boyunca kişiye uyan öneriler. Yüz uydurma hayat.')}</p></figcaption>
          <Drawn><Five lang={lang} /></Drawn>
        </figure>
      </div>
      <p className={s.cannot}><b>{t('What it can’t know, it says so.', 'Bilemediğini söyler.')}</b> {t('Who finishes a PhD and whose company lasts could not be told in advance. There it gives only how many do.', 'Kimin doktorayı bitireceği, kimin şirketinin tutacağı önceden bilinemedi. Orada yalnız kaç kişinin bitirdiğini söyler.')}</p>
      <p className="note">{t('The people are American graduates born 1980 to 1984, from a public survey. How each count was made is written in the ', 'İnsanlar, 1980 ile 1984 arasında doğmuş Amerikalı mezunlar; halka açık bir araştırmadan. Her sayımın nasıl yapıldığı ')}<a href="https://github.com/artunbalta/echo/tree/main/research">{t('research folder', 'araştırma klasöründe')}</a>{t('.', ' yazıyor.')}</p>
    </section>
  );
}
