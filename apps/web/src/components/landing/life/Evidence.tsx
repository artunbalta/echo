import { sayIn, type Lang } from '@/lib/say';
import Drawn from './Drawn';
import { FIVE, SURE } from './figures';
import s from './Life.module.css';

const W = 520;
/** One measure, two ways of knowing: ink for the desk, a hollow mark for what it is held against. */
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
      <h2>{t('What has been checked, and what hasn’t.', 'Neyi sınadık, neyi sınamadık.')}</h2>
      <div className={s.charts}>
        <figure>
          <figcaption><h3>{t('80% sure means 80%.', '%80 eminim derse %80 tutar.')}</h3><p>{t('What real people on the same roads earned and felt, five years on. They were put to a small language model too.', 'Aynı yolları seçmiş gerçek insanların beş yıl sonraki geliri ve keyfi. Aynı insanlar küçük bir dil modeline de soruldu.')}</p></figcaption>
          <Drawn><Sure lang={lang} /></Drawn>
        </figure>
        <figure>
          <figcaption><h3>{t('It’s worth telling it your days.', 'Gününü anlatmaya değer.')}</h3><p>{t('Suggestions that fit the person, over five years. A hundred invented lives.', 'Beş yıl boyunca kişiye uyan öneriler. Yüz uydurma hayat.')}</p></figcaption>
          <Drawn><Five lang={lang} /></Drawn>
        </figure>
      </div>
      <p className={s.cannot}><b>{t('Your months ahead are not proven yet.', 'Önündeki aylar henüz sınanmadı.')}</b> {t('They are made of what you told and of how often things happen to people. Nine of those, a new job, a move, moving in with somebody among them, were held against the lives of 4,226 Americans in their twenties: each came as often as it did, within about one in a hundred. The others are from published counts. Whether it happens to you has not been checked. As things are settled, your desk counts how many it had right and shows you.', 'Onlar anlattıklarından ve böyle şeylerin insanların başına ne sıklıkta geldiğinden kurulur. Bunların dokuzunu (yeni iş, taşınma, biriyle yaşamaya başlama gibi) yirmili yaşlarında 4.226 Amerikalının hayatıyla sınadık: gerçekte olduğu kadar çıktı, fark yüzde bir kadar. Ötekiler yayınlanmış sayılardan. Senin başına gelip gelmeyeceği ise sınanmadı. Bir şey belli oldukça masan kaçını önceden bildiğini sayar, sana gösterir.')}</p>
      <p className={s.cannot}><b>{t('What it can’t know, it says so.', 'Bilemediğini söyler.')}</b> {t('Who finishes a PhD and whose company lasts could not be told in advance. There it gives only how many do.', 'Kimin doktorayı bitireceği, kimin şirketinin tutacağı önceden bilinemedi. Orada yalnız kaç kişinin bitirdiğini söyler.')}</p>
      <p className="note">{t('The people are American graduates born 1980 to 1984, from a public survey. How each count was made is written in the ', 'İnsanlar, 1980 ile 1984 arasında doğmuş Amerikalı mezunlar; halka açık bir araştırmadan. Her sayımın nasıl yapıldığı ')}<a href="https://github.com/artunbalta/echo/tree/main/research">{t('research folder', 'araştırma klasöründe')}</a>{t('.', ' yazıyor.')}</p>
    </section>
  );
}
