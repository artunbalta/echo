import Link from 'next/link';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from './Past';
import b from './Sections.module.css';
import s from './Teams.module.css';

/** What a team pays for, in four steps and four prices. */
export default function Teams({ lang, command }: { lang: Lang; command: string }) {
  const t = sayIn(lang), month = t('a month', 'ayda');
  const steps = [
    [t('It learns from their reviews.', 'İncelemelerinden öğrenir.'), t('Your senior’s own past reviews, on their own computer. No code leaves it.', 'Kıdemlinin kendi geçmiş incelemeleri, kendi bilgisayarında. Kod dışarı çıkmaz.')],
    [t('An agent reaches a fork.', 'Bir ajan yol ayrımına gelir.'), t('A library or twenty lines. One change or two. It asks which way your senior would go.', 'Bir kütüphane mi, yirmi satır mı. Tek değişiklik mi, iki mi. Kıdemlin hangisini seçerdi diye sorar.')],
    [t('Sure, it says so. Unsure, it asks.', 'Eminse söyler. Değilse sorar.'), t('Either way the guess is sealed before your senior answers.', 'İki durumda da tahmin, kıdemlin cevap vermeden mühürlenir.')],
    [t('On Friday, one page.', 'Cuma günü, tek sayfa.'), t('How many forks, how many right, beside a model that only reads your rules. If we are not ahead of it, the page says so.', 'Kaç ayrım, kaçı doğru; yanında yalnız kurallarını okuyan bir model. Ondan ileride değilsek sayfa bunu yazar.')],
  ];
  const prices = [
    [t('Up to 10 people', '10 kişiye kadar'), '$490'],
    [t('Up to 25', '25 kişiye kadar'), '$990'],
    [t('Up to 75', '75 kişiye kadar'), '$2,500'],
  ];
  return (
    <section className={b.band} id="teams" aria-labelledby="teams-title">
      <div className={b.top}>
        <h2 id="teams-title">{t('Your senior, before the code is written.', 'Kıdemlin, daha kod yazılmadan.')}</h2>
        <p>
          {t(
            'Your team’s agents guess at every fork, and the wrong guesses land on one person’s desk. Let them guess what that person would choose.',
            'Ekibinin ajanları her yol ayrımında tahmin yürütür, yanlışları tek bir kişinin masasına düşer. Bırak, o kişinin ne seçeceğini tahmin etsinler.',
          )}
        </p>
      </div>
      <ol className={s.steps}>
        {steps.map(([head, body], i) => (
          <li key={head}>
            <span aria-hidden="true">{i + 1}</span>
            <h3>{head}</h3>
            <p>{body}</p>
          </li>
        ))}
      </ol>
      <div className={s.offer}>
        <div>
          <h3>{t('Thirty days, $500.', 'Otuz gün, 500 dolar.')}</h3>
          <p>
            {t(
              'It comes off your first month if you stay. Two tests are fixed before it starts: at least 10 points better than a model that only reads your rules, and at least 20% fewer questions and changes sent back. If it misses either, do not go on with it.',
              'Kalırsan ilk ayından düşülür. İki sınav baştan bellidir: yalnız kurallarını okuyan bir modelden en az 10 puan iyi, sorular ve geri dönen değişiklikler en az %20 az. Birini bile tutturamazsa devam etme.',
            )}
          </p>
          <p>
            {t(
              'Before any of that, for nothing: it guesses your own old reviews, on your own computer, and says how often it was right. It keeps nothing and sends nothing.',
              'Hepsinden önce, bedava: kendi eski incelemelerini kendi bilgisayarında tahmin eder ve kaçını bildiğini söyler. Hiçbir şey saklamaz, hiçbir şey göndermez.',
            )}
            <code>{command}</code>
          </p>
        </div>
        <div>
          <table>
            <tbody>
              {prices.map(([who, much]) => (
                <tr key={who}>
                  <th scope="row">{who}</th>
                  <td>
                    <b>{much}</b> {month}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={b.small}>{t('No seats to count. The echo belongs to your senior, not to the company.', 'Koltuk sayılmaz. Yankı şirketin değil, kıdemlinin.')}</p>
          <Link className={b.under} href="/pricing" prefetch={false}>
            {t('See the prices', 'Fiyatları gör')} <Right />
          </Link>
        </div>
      </div>
    </section>
  );
}
