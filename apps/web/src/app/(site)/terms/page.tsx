import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import { Paper } from '@/components/Site';
import { draft, legalDay, owner } from '@/lib/legal';
import { DESK, dollars } from '@/lib/desk/plans';
import p from '@/components/Paper.module.css';
import s from '@/components/check/Check.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Terms', 'Koşullar') };
}
export default async function Page() {
  const [{ lang, t }, env] = [await here(), await site()];
  const mail = <a href={`mailto:${env.support}`}>{env.support}</a>,
    { name, address } = owner();
  return (
    <Paper on="/terms">
      <div className={p.main}>
        <h1>{t('It guesses. You decide.', 'O tahmin eder. Sen karar verirsin.')}</h1>
        <p className={p.lead}>
          {t(
            'Forenod shows lives you might live. It does not know which one you will.',
            'Forenod yaşayabileceğin hayatları gösterir. Hangisini yaşayacağını bilmez.',
          )}
        </p>
        <div className={p.words}>
          <h2>{t('Your desk', 'Masan')}</h2>
          <p>
            {t(
              'You tell, and an AI writes your people, your calendar and your goals, and lives the months ahead of you in the ways they might go. It can mishear you and it can be wrong. Don’t take it for advice about your health, your money or the law, and don’t let it be the reason for a decision you can’t take back.',
              'Sen anlatırsın; bir yapay zekâ insanlarını, takvimini ve hedeflerini yazar, önündeki ayları gidebilecekleri yollardan yaşar. Seni yanlış duyabilir, yanılabilir. Onu sağlık, para ya da hukuk tavsiyesi sayma; geri alamayacağın bir kararın sebebi yapma.',
            )}
          </p>
          <p>
            {t(
              'Tell it about other people as you would want them to tell theirs about you. One account is for one person.',
              'Başkalarını, onların da seni anlatmasını isteyeceğin gibi anlat. Bir hesap bir kişi içindir.',
            )}
          </p>

          <h2>{t('For a coding agent', 'Kodlama ajanı için')}</h2>
          <p>
            {t(
              'It watches the questions your coding agent asks you, seals a guess before you answer, and shows you how often it was right. When it has been right often enough about one kind of action, it offers to answer that kind for you. Nothing is handed over unless you press the button on this site.',
              'Kodlama ajanının sana sorduğu soruları izler, sen cevap vermeden tahminini mühürler, ne sıklıkta bildiğini gösterir. Bir işlem türünde yeterince bildiyse, o türe senin yerine cevap vermeyi önerir. Sen bu sitedeki düğmeye basmadan hiçbir şey devredilmez.',
            )}
          </p>
          <p>
            {t(
              'There is a list of things it never answers for anybody: deleting, publishing, spending, secrets and the rest of ',
              'Kimse için asla cevap vermediği şeyler var: silmek, yayınlamak, para harcamak, sırlar ve ',
            )}
            <Link href="/agents#past">{t('the twelve rules', 'on iki kuralın devamı')}</Link>
            {t('. No setting changes that.', '. Hiçbir ayar bunu değiştirmez.')}
          </p>

          <h2>{t('What stays with you', 'Sende kalanlar')}</h2>
          <ul>
            <li>
              {t(
                'What your agent does on your computer is your decision, also when Forenod says the yes you allowed it to say. Keep backups and keep your work in git.',
                'Ajanının bilgisayarında yaptığı senin kararındır; Forenod senin izin verdiğin eveti söylediğinde de öyle. Yedek al, işini git’te tut.',
              )}
            </li>
            <li>
              {t(
                'You may stop it at any moment: pause everything, take one thing back, or remove it from your computer with one command.',
                'İstediğin an durdurabilirsin: her şeyi duraklat, tek bir izni geri al ya da tek komutla bilgisayarından kaldır.',
              )}
            </li>
            <li>
              {t(
                'If your employer manages your computer, its rules come first. There Forenod only watches.',
                'Bilgisayarını işverenin yönetiyorsa önce onun kuralları gelir. Orada Forenod yalnızca izler.',
              )}
            </li>
          </ul>

          <h2>{t('Your account', 'Hesabın')}</h2>
          <p>
            {t(
              'For people of 18 and over. One account for one person: a guess about two people at once is about nobody. Don’t use somebody else’s answers as your own, don’t try to get into other people’s records, and don’t overload the service.',
              '18 yaş ve üstü için. Bir hesap bir kişiye aittir: iki kişi hakkında birden yapılan tahmin kimse hakkında değildir. Başkasının cevaplarını kendininmiş gibi kullanma, başkalarının kayıtlarına girmeye çalışma, hizmeti aşırı yükleme.',
            )}
          </p>
          <p>
            {t(
              'Your record is yours. You can take all of it with you and delete it whenever you like.',
              'Kaydın senindir. Hepsini yanına alabilir, istediğin zaman silebilirsin.',
            )}
          </p>

          <h2 id="echo">{t('An echo lent to a team', 'Takıma ödünç verilen yankı')}</h2>
          <p>
            {t(
              'Somebody in a team may let the agents of their teammates ask their echo which way they would go. These hold for both sides:',
              'Takımdaki biri, arkadaşlarının ajanlarının “o hangisini seçerdi?” diye yankısına sormasına izin verebilir. İki taraf için de şunlar geçerlidir:',
            )}
          </p>
          <ul>
            <li>
              {t(
                'The echo belongs to the person it was learnt from. Only they can lend it. No admin and no employer can switch it on for them, or make it a condition of the job.',
                'Yankı, kimden öğrenildiyse onundur. Onu yalnız o kişi ödünç verebilir. Hiçbir yönetici, hiçbir işveren onun yerine açamaz, bunu işin şartı yapamaz.',
              )}
            </li>
            <li>
              {t(
                'They see every question it was asked. They can narrow it, pause it or end it at any moment, without giving a reason. It ends by itself when they leave the team.',
                'Sorulan her soruyu görür. İstediği an, sebep söylemeden daraltır, durdurur ya da bitirir. Takımdan ayrılınca kendiliğinden biter.',
              )}
            </li>
            <li>
              {t(
                'Neither the echo nor any number about it may be used to judge a person: not in a review of their work, not for pay, promotion or letting somebody go. Nobody may ask it about a person.',
                'Yankı da onunla ilgili hiçbir sayı da bir insanı değerlendirmek için kullanılamaz: performans, maaş, terfi ya da işten çıkarma için hiç. Kimse ona bir insan hakkında soru soramaz.',
              )}
            </li>
            <li>
              {t(
                'What it says is a guess. Whoever asks may not pass it off as that person’s word. It allows nothing: what an agent does with it is the decision of the one it works for.',
                'Söylediği bir tahmindir. Soran, bunu o kişinin sözüymüş gibi gösteremez. Hiçbir şeye izin vermez: ajanın bununla yaptığı, kimin için çalışıyorsa onun kararıdır.',
              )}
            </li>
          </ul>

          <h2 id="paying">{t('Paying for your desk', 'Masan için ödeme')}</h2>
          <ul>
            <li>
              {t(
                `Free is your first ${DESK.free.credits} tellings, without a card. Pro is ${dollars(DESK.pro.month)} a month and Ultra ${dollars(DESK.ultra.month)}, tax included. `,
                `Ücretsiz plan ilk ${DESK.free.credits} anlatışındır, kart istemez. Pro ayda ${dollars(DESK.pro.month)}, Ultra ${dollars(DESK.ultra.month)}; vergi içindedir. `,
              )}
              {t('What each one holds: ', 'Hangisinde ne var: ')}
              <Link href="/pricing">{t('the prices', 'fiyatlar')}</Link>.
            </li>
            <li>
              {t(
                'Stripe sells it to you, under the name Onelink, and takes care of the payment and the tax. The receipt comes from Onelink, and on your statement you see LINK.COM* and our name. Stripe may show the price in your own currency, at its own rate.',
                'Satışı Stripe, Onelink adıyla yapar; ödemeyi ve vergiyi o yürütür. Fişin Onelink’ten gelir, hesap özetinde LINK.COM* ve bizim adımız yazar. Stripe fiyatı kendi kuruyla, senin para biriminde gösterebilir.',
              )}
            </li>
            <li>
              {t(
                `A plan renews every month until you end it: Settings, “End the subscription”, and yes on Stripe’s page. You keep what you paid for to its last day. Then you are on Free, and nothing you told is deleted.`,
                `Plan, sen bitirene kadar her ay yenilenir: Ayarlar, “Aboneliği bitir”, sonra Stripe’ın sayfasında onay. Ödediğin sürenin son gününe kadar kullanırsın. Sonra ücretsiz plana geçersin; anlattığın hiçbir şey silinmez.`,
              )}
            </li>
            <li>
              {t(
                'Changed your mind in the first 14 days? Write to us and you get all of it back, also if you have used it.',
                'İlk 14 günde fikrin mi değişti? Bize yaz, kullanmış olsan da hepsini geri verelim.',
              )}
            </li>
            <li>
              {t(
                `It reads so many tellings a month: ${DESK.pro.credits} on Pro, ${DESK.ultra.credits!.toLocaleString('en-US')} on Ultra. What you say past that is kept, and read when the month is new. If you delete your account the plan ends with it, at once.`,
                `Ayda belli sayıda anlatış okur: Pro’da ${DESK.pro.credits}, Ultra’da ${DESK.ultra.credits!.toLocaleString('tr-TR')}. Üstüne söylediklerin saklanır, yeni ay gelince okunur. Hesabını silersen planın da o an biter.`,
              )}
            </li>
          </ul>

          <h2>{t('Paying for a coding agent', 'Kodlama ajanı için ödeme')}</h2>
          <ul>
            <li>
              {t(
                'Free stays free. These prices are in US dollars, before tax.',
                'Ücretsiz plan ücretsiz kalır. Bu fiyatlar ABD dolarıdır, vergi hariçtir.',
              )}
            </li>
            <li>
              {t(
                'Pro for 14 days comes on by itself at your second offer, without a card. Nothing is charged when it ends.',
                'İkinci teklifinde 14 günlük Pro kendiliğinden açılır, kart istemez. Bitince bir şey çekilmez.',
              )}
            </li>
            <li>
              {t(
                'A team pays for its size, not for each person. Growing past it cuts nobody off; we tell whoever runs the team. The 30 day trial is paid once and ends by itself. It comes off the first month you go on with, and only off that one.',
                'Takım kişi başına değil, büyüklüğüne göre öder. Büyüklüğü aşınca kimse dışarıda kalmaz; takımı yönetene söyleriz. 30 günlük deneme bir kez ödenir ve kendiliğinden biter. Sürdürdüğün ilk aydan düşülür, yalnız ondan.',
              )}
            </li>
            <li>
              {t(
                'A plan renews until you cancel, and you can cancel in two presses.',
                'Plan sen iptal edene kadar yenilenir; iptal iki basıştır.',
              )}
            </li>
            <li>
              {t(
                'After you cancel, you keep it to the end of what you paid for. Then you are on Free: one kind of action stays handed over, the others wait, nothing is deleted.',
                'İptal edince ödediğin sürenin sonuna kadar kullanırsın. Sonra ücretsiz plana geçersin: bir işlem türü devredilmiş kalır, diğerleri bekler, hiçbir şey silinmez.',
              )}
            </li>
            <li>
              {t(
                'The first 14 days hold here too: write to us and you get it back.',
                'İlk 14 gün burada da geçerli: bize yaz, geri al.',
              )}
            </li>
          </ul>

          <h2>{t('If something goes wrong', 'Bir şey ters giderse')}</h2>
          <p>
            {t(
              'We promise to run Forenod with care and to say plainly what went wrong when something does. We can’t promise that a guess is right: that is what a guess is. We are not responsible for what an agent does with a yes you allowed, or for lost profit or lost data. In any case, what we owe is limited to what you paid us in the last twelve months, or to £100 if that is more.',
              'Forenod’u özenle işletmeye ve bir şey ters gittiğinde bunu açıkça söylemeye söz veriyoruz. Bir tahminin doğru çıkacağına söz veremeyiz; adı üstünde, tahmin. İzin verdiğin bir evetle bir ajanın yaptıklarından, kaybedilen kârdan ya da veriden sorumlu değiliz. Her durumda borcumuz, son on iki ayda bize ödediğin tutarla, o 100 sterlinden azsa 100 sterlinle sınırlıdır.',
            )}
          </p>
          <p>
            {t(
              'Nothing here takes away what the law gives you as a consumer, or limits what can’t be limited, such as harm to a person or fraud.',
              'Burada yazan hiçbir şey, tüketici olarak kanunun sana verdiğini elinden almaz; bir insana zarar ya da dolandırıcılık gibi sınırlanamayacak şeyleri sınırlamaz.',
            )}
          </p>

          <h2>{t('Changes and the end', 'Değişiklik ve bitiş')}</h2>
          <p>
            {t(
              'If these terms change in a way that matters, we write to you 30 days before. You can leave whenever you want. We may close an account that breaks these terms, and we tell you why. If Forenod itself ends, you get your record and the rest of your money back.',
              'Bu koşullar önemli bir şekilde değişirse 30 gün önceden sana yazarız. İstediğin zaman ayrılabilirsin. Bu koşulları bozan bir hesabı kapatabiliriz, nedenini de söyleriz. Forenod’un kendisi biterse kaydını ve paranın kalanını alırsın.',
            )}
          </p>
          <p>
            {t(
              'The law of England and Wales applies. Where you live as a consumer, your own courts are open to you too. Questions: ',
              'İngiltere ve Galler hukuku uygulanır. Tüketici olarak yaşadığın yerin mahkemeleri de sana açıktır. Sorular: ',
            )}
            {mail}.
          </p>

          <h2 id="who">{t('Who runs it', 'Kim işletiyor')}</h2>
          <p>
            {name && t(`${name}, trading as Forenod`, `${name}, Forenod adıyla`)}
            {address && `, ${address}`}
            {(name || address) && '. '}
            {t('Write to ', 'Bize yaz: ')}
            {mail}.
          </p>
          <p className={draft() ? s.draft : undefined}>
            {draft()
              ? t(
                  'A draft: the name and address of whoever runs Forenod are not written here yet, and until they are nothing is sold.',
                  'Taslak: Forenod’u işletenin adı ve adresi henüz burada yazmıyor. Yazılana kadar bir şey satılmaz.',
                )
              : t(`In force since ${legalDay(lang)}.`, `${legalDay(lang)} tarihinden beri geçerli.`)}
          </p>
        </div>
      </div>
    </Paper>
  );
}
