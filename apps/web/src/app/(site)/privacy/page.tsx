import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import { me, Paper } from '@/components/Site';
import { LEGAL, legalDay } from '@/lib/legal';
import Blackout from '@/components/check/Blackout';
import p from '@/components/Paper.module.css';
import s from '@/components/check/Check.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Privacy', 'Gizlilik') };
}
/** The privacy notice. What it says is what the code does; if one changes, change the other. */
export default async function Page() {
  const [{ lang, t }, env, who] = [await here(), await site(), await me()];
  const mail = <a href={`mailto:${env.support}`}>{env.support}</a>;
  const settings = (text: string, at = '') =>
    who.user ? <Link href={`/app/settings${at}`}>{text}</Link> : <>{text}</>;
  const helpers: [string, string, boolean][] = [
    [
      t('Hosting and database', 'Barındırma ve veritabanı'),
      t(
        'Keep the service running. In the UK or the EU.',
        'Hizmeti ayakta tutar. Birleşik Krallık’ta ya da AB’de.',
      ),
      !env.local,
    ],
    [
      'Resend',
      t(
        'Sends our letters. Sees your address and the letter.',
        'Mektuplarımızı yollar. Adresini ve mektubu görür.',
      ),
      !!env.resend,
    ],
    [
      'Stripe',
      t(
        'Sells the plans and takes the payment. We never see your card.',
        'Planları satar, ödemeyi alır. Kartını biz hiç görmeyiz.',
      ),
      !!env.stripe.key,
    ],
    [
      'GitHub',
      t(
        'Only if you sign in with it: your user name and address.',
        'Yalnız onunla girersen: kullanıcı adın ve adresin.',
      ),
      !!env.github,
    ],
    [
      'PostHog',
      t(
        'Counts pages and presses, in the EU, with no content. You can switch it off.',
        'Sayfaları ve basışları AB’de sayar, içerik yok. Kapatabilirsin.',
      ),
      !!env.posthog,
    ],
    [
      'Anthropic',
      t(
        'Only if you switch on “Compare me with Claude”: the same few words, and nothing about you.',
        'Yalnız “Beni Claude’la karşılaştır”ı açarsan: aynı birkaç söz, senin hakkında hiçbir şey.',
      ),
      !!env.anthropic,
    ],
  ];
  return (
    <Paper on="/privacy">
      <div className={p.main}>
        <h1>{t('Your work stays with you.', 'İşin sende kalır.')}</h1>
        <p className={p.lead}>
          {t(
            'Forenod learns from what you choose. Type a command and see what would leave your computer.',
            'Forenod seçtiklerinden öğrenir. Bir komut yaz, bilgisayarından ne çıkacağını gör.',
          )}
        </p>
        <Blackout lang={lang} />

        <div className={s.three}>
          <section>
            <h2>{t('Goes', 'Gider')}</h2>
            <ul>
              <li>
                {t(
                  'The kind of action, and the command with its names and words taken out',
                  'İşlemin türü ve komutun, adları ve sözleri çıkarılmış hâli',
                )}
              </li>
              <li>
                {t(
                  'The situation: can it be undone, how far it reaches, whether it’s new here, the time of day',
                  'Durum: geri alınır mı, nereye uzanır, burada yeni mi, günün hangi saati',
                )}
              </li>
              <li>{t('Your answer, and how long it took', 'Cevabın ve ne kadar sürdüğü')}</li>
              <li>
                {t(
                  'Your choices in the game, and a line in your own words if you write one',
                  'Oyundaki seçimlerin ve yazarsan kendi sözünle bir satır',
                )}
              </li>
              <li>
                {t(
                  'The name of your computer and the versions of the tools on it, so you can tell your computers apart',
                  'Bilgisayarının adı ve üstündeki araçların sürümleri, bilgisayarlarını ayırt edebilmen için',
                )}
              </li>
            </ul>
          </section>
          <section>
            <h2>{t('Goes only if you switch it on', 'Yalnız sen açarsan gider')}</h2>
            <ul>
              <li>
                {t(
                  'Project names. Until then a project is a short code',
                  'Proje adları. O zamana kadar proje kısa bir koddur',
                )}
              </li>
              <li>
                {t(
                  'The whole command, with secrets and addresses taken out',
                  'Komutun tamamı, sırları ve adresleri çıkarılmış olarak',
                )}
              </li>
              <li>
                {t(
                  'That you took something back. Never the words you used',
                  'Bir şeyi geri aldığın. Yazdığın sözler asla',
                )}
              </li>
              <li>
                {t(
                  'When your agent asks which way you would go: the question and the ways on, in the agent’s words, with secrets and addresses taken out',
                  'Ajanın “hangisini seçerdi?” diye sorunca: soru ve seçenekler, ajanın kendi sözüyle, sırları ve adresleri çıkarılmış olarak',
                )}
              </li>
            </ul>
          </section>
          <section>
            <h2>{t('Never goes', 'Asla gitmez')}</h2>
            <ul>
              <li>{t('Your code and your files', 'Kodun ve dosyaların')}</li>
              <li>{t('What you and your agent say to each other', 'Ajanınla konuştukların')}</li>
              <li>{t('Keys, passwords and secrets', 'Anahtarlar, parolalar, sırlar')}</li>
              <li>{t('Anything outside the project', 'Projenin dışındaki hiçbir şey')}</li>
            </ul>
          </section>
        </div>

        <div className={p.words}>
          <h2>{t('It guesses about you', 'Senin hakkında tahmin yürütür')}</h2>
          <p>
            {t(
              'That is the whole product: from how you answered before, Forenod works out what you are likely to answer next. The law calls this profiling. You see every guess in your record, with what it was based on.',
              'Ürünün kendisi bu: önceki cevaplarından, bir sonrakine ne diyeceğini çıkarır. Hukuk buna profil çıkarma der. Her tahmini, neye dayandığıyla birlikte kaydında görürsün.',
            )}
          </p>
          <p>
            {t(
              'A guess only ever answers your own agents, about your own work, for the kinds of action you handed over yourself. It decides nothing about you for anybody else, and we don’t sell it or show it to anyone.',
              'Bir tahmin yalnız senin ajanlarına, senin işin hakkında, kendi elinle devrettiğin işlemler için cevap verir. Senin hakkında başkası adına hiçbir karar vermez. Onu satmayız, kimseye göstermeyiz.',
            )}
          </p>
          <p>
            {t(
              'If you join a team, its administrators see which kinds of action you handed over, and totals for the whole team once three people have been active. They see your single answers only if you switch that on. Your record stays yours when you leave.',
              'Bir takıma katılırsan yöneticileri hangi işlemleri devrettiğini ve en az üç kişi etkinse takımın toplamlarını görür. Tek tek cevaplarını yalnız sen açarsan görürler. Ayrılınca kaydın seninle kalır.',
            )}
          </p>

          <h2>{t('Who helps us', 'Bize kim yardım ediyor')}</h2>
          {env.local ? (
            <p>
              {t(
                'This copy of Forenod runs on your own computer. What it keeps stays in one folder here, and none of the companies below are sent anything unless you put their key in.',
                'Bu Forenod senin bilgisayarında çalışıyor. Tuttukları buradaki tek bir klasörde kalır. Anahtarını sen koymadıkça aşağıdaki şirketlere bir şey gitmez.',
              )}
            </p>
          ) : (
            <p>
              {t(
                'These companies work for us and see only what is written here. Some are in the United States; the transfer is covered by the UK–US data bridge or by the standard contract terms.',
                'Bu şirketler bizim için çalışır ve yalnız burada yazanı görür. Bazıları ABD’de; aktarım UK–US veri köprüsü ya da standart sözleşme hükümleriyle yapılır.',
              )}
            </p>
          )}
          <table className={s.who} style={{ marginTop: 20 }}>
            <thead>
              <tr>
                <th>{t('Company', 'Şirket')}</th>
                <th>{t('What for', 'Ne için')}</th>
                <th>{t('Here', 'Burada')}</th>
              </tr>
            </thead>
            <tbody>
              {helpers.map(([name, what, on]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{what}</td>
                  <td>{on ? t('in use', 'kullanılıyor') : t('off', 'kapalı')}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>{t('Why we may', 'Neye dayanarak')}</h2>
          <ul>
            <li>
              {t(
                'To do what you signed up for: your record, the guesses, the letters about your week, the plans. That is our contract with you.',
                'Kaydolduğun şeyi yapmak için: kaydın, tahminler, haftanı anlatan mektuplar, planlar. Bu, seninle sözleşmemiz.',
              )}
            </li>
            <li>
              {t(
                'To let an app ask about you, to remind you of the ferry, to send more than the few words: only as long as you say yes.',
                'Bir uygulamanın seni sorması, vapuru hatırlatmak, birkaç sözden fazlasını göndermek için: yalnız sen evet dedikçe.',
              )}
            </li>
            <li>
              {t(
                'To keep the service safe and to count how it is used: sign-ins, limits, pages and presses. That is our legitimate interest. You can switch the counting off.',
                'Hizmeti güvende tutmak ve nasıl kullanıldığını saymak için: girişler, sınırlar, sayfalar, basışlar. Bu bizim meşru menfaatimiz. Saymayı kapatabilirsin.',
              )}
            </li>
            <li>
              {t(
                'For research: only people who join a study, with a page of its own to say yes on.',
                'Araştırma için: yalnız bir çalışmaya katılanlar, kendi sayfasında evet diyerek.',
              )}
            </li>
          </ul>

          <h2>{t('How long', 'Ne kadar süre')}</h2>
          <ul>
            <li>{t('Your record: as long as you have an account.', 'Kaydın: hesabın olduğu sürece.')}</li>
            <li>
              {t(
                'What you wrote in your own words, and what your agents asked: until you delete it on your own page, or the whole account.',
                'Kendi sözünle yazdıkların ve ajanlarının sordukları: sen onları kendi sayfanda silene ya da hesabını silene kadar.',
              )}
            </li>
            <li>
              {t(
                'When you delete the account: gone at once from the service, and within 35 days from the backups.',
                'Hesabını silince: hizmetten hemen, yedeklerden 35 gün içinde gider.',
              )}
            </li>
            <li>
              {t(
                'If you only played the game and never signed in: 30 days.',
                'Yalnız oyunu oynayıp hiç giriş yapmadıysan: 30 gün.',
              )}
            </li>
            <li>
              {t(
                'Letters we sent you: 90 days. Counts of pages and presses: 13 months.',
                'Sana yolladığımız mektuplar: 90 gün. Sayfa ve basış sayıları: 13 ay.',
              )}
            </li>
            <li>
              {t(
                'The public log keeps one number a day for everybody together. Nobody can be found in it.',
                'Açık kayıt, herkes için günde tek bir sayı tutar. İçinden kimse bulunamaz.',
              )}
            </li>
          </ul>

          <h2>{t('What you can do', 'Neler yapabilirsin')}</h2>
          <ul>
            <li>
              {who.user ? (
                <Link href="/app/record">{t('See and take everything', 'Her şeyi gör ve al')}</Link>
              ) : (
                t('See and take everything', 'Her şeyi gör ve al')
              )}
              {t(', as a file you can check yourself.', '; kendin denetleyebileceğin bir dosya olarak.')}
            </li>
            <li>
              {settings(
                t('Change or remove a line about you', 'Hakkındaki bir satırı değiştir ya da çıkar'),
                '#you',
              )}
              {t('. Forenod stops using it.', '. Forenod onu kullanmayı bırakır.')}
            </li>
            <li>
              {t(
                'Pause everything, or take one thing back, with one press.',
                'Her şeyi durdur ya da tek bir izni geri al. Tek basış.',
              )}
            </li>
            <li>
              {settings(t('Delete the account', 'Hesabı sil'))}
              {t('. No letter to write, no reason to give.', '. Mektup yazmadan, sebep söylemeden.')}
            </li>
            <li>
              {t('Write to ', 'Bize yaz: ')}
              {mail}
              {t(
                '. If our answer isn’t good enough you can go to the Information Commissioner’s Office in the UK, or to the authority where you live.',
                '. Cevabımız yetmezse Birleşik Krallık’ta Information Commissioner’s Office’e ya da yaşadığın yerdeki kuruma gidebilirsin.',
              )}
            </li>
          </ul>

          <h2>{t('Cookies', 'Çerezler')}</h2>
          <p>
            {t(
              'Three, all ours: one keeps you signed in, one remembers your language, one remembers who sent you. There are no others, so there is no banner.',
              'Üç tane, hepsi bizim: biri girişini, biri dilini, biri seni kimin yolladığını tutar. Başkası yok; o yüzden uyarı da yok.',
            )}
          </p>

          <h2>{t('Who we are', 'Biz kimiz')}</h2>
          <p>
            {LEGAL.company}
            {LEGAL.address ? `, ${LEGAL.address}` : ''}.{' '}
            {t(
              'We are the controller of this data under UK law. Forenod is for people of 18 and over. We never ask about health, belief, politics or sexuality, and the game stays away from them.',
              'Birleşik Krallık hukukuna göre bu verinin sorumlusu biziz. Forenod 18 yaş ve üstü içindir. Sağlık, inanç, siyaset ya da cinsellik sormayız; oyun da bunlardan uzak durur.',
            )}
          </p>
          {LEGAL.draft && (
            <p className={s.draft}>
              {t(
                `A draft of ${legalDay(lang)}. It describes what the program does today. A lawyer has not read it yet.`,
                `${legalDay(lang)} tarihli taslak. Programın bugün ne yaptığını anlatır. Henüz bir avukat okumadı.`,
              )}
            </p>
          )}
        </div>
      </div>
    </Paper>
  );
}
