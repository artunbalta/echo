import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import { me, Paper } from '@/components/Site';
import { readerOn } from '@/lib/desk/cloud';
import { earOn } from '@/lib/desk/hearing';
import { draft, legalDay, owner } from '@/lib/legal';
import { sells } from '@/lib/desk/paid';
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
  const mail = <a href={`mailto:${env.support}`}>{env.support}</a>,
    { name, address } = owner();
  const settings = (text: string, at = '') =>
    who.user ? <Link href={`/app/settings${at}`}>{text}</Link> : <>{text}</>;
  const helpers: [string, string, boolean][] = [
    [
      'Vercel',
      t(
        'Runs the site and its server, in the United States. Like any host it sees your IP address.',
        'Siteyi ve sunucusunu çalıştırır, ABD’de. Her barındırıcı gibi IP adresini görür.',
      ),
      !env.local,
    ],
    [
      'Supabase',
      t('Keeps the accounts, the desks and the village.', 'Hesapları, masaları ve köyü saklar.'),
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
        'Sells the plans, under the name Onelink, takes the payment and sends the receipt. It gets your address and your card from you, and keeps its own books of the sale. We never see your card; we keep which plan you have and to when it is paid.',
        'Planları Onelink adıyla satar, ödemeyi alır, fişi yollar. Adresini ve kartını senden alır, satışın kaydını kendisi tutar. Kartını biz hiç görmeyiz; hangi planda olduğunu ve ne zamana kadar ödendiğini tutarız.',
      ),
      !!env.stripe.key || sells(),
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
        'Reads what you tell your desk. Writes the villagers’ answers when you speak to them, from what you said and what that villager knows. And, only if you switch on “Compare me with Claude”, sees the same few words, with nothing about you.',
        'Masana anlattığını okur. Köylülerle konuşunca cevabı yazar: söylediğini ve o köylünün bildiklerini görür. “Beni Claude’la karşılaştır”ı açarsan aynı birkaç sözü de görür, senin hakkında hiçbir şey olmadan.',
      ),
      !!env.anthropic || readerOn(),
    ],
    [
      'Groq',
      t(
        'Writes down what you say aloud at your desk, from the recording and the names of the people and places on it. Only if you say yes.',
        'Masanda sesli söylediğini yazıya çevirir; kaydı ve masandaki kişi ve yer adlarını görür. Yalnız evet dersen.',
      ),
      earOn(),
    ],
    [
      'ElevenLabs',
      t(
        'Only if you say yes to hearing the villagers: the words they say, and your voice when you speak instead of typing.',
        'Yalnız köylüleri sesli duymak istersen: söyledikleri sözler; yazmak yerine konuşursan senin sesin.',
      ),
      !!process.env.ELEVENLABS_API_KEY,
    ],
  ];
  return (
    <Paper on="/privacy">
      <div className={p.main}>
        <h1>{t('What you tell stays yours.', 'Anlattığın senin kalır.')}</h1>
        <p className={p.lead}>
          {t(
            'Your desk is behind your password. Nobody else’s account can open it.',
            'Masan şifrenin arkasında durur. Başka hiçbir hesap onu açamaz.',
          )}
        </p>
        <div className={p.words} id="desk">
          <h2>{t('Your desk', 'Masan')}</h2>
          <p>
            {t(
              'We keep your name, your address, what you told in writing, what was understood from it, how many tellings you used and what reading and hearing them cost us. Your password is kept only as a scramble nobody can read back. A copy of your desk is also in the browser you use; signing out takes it away.',
              'Adını, adresini, anlattıklarının yazısını, onlardan anlaşılanı, kaç anlatış kullandığını ve bunları okuyup dinlemenin bize ne tuttuğunu tutarız. Şifren kimsenin geri okuyamayacağı bir karışım olarak durur. Masanın bir kopyası kullandığın tarayıcıdadır; çıkış yapınca oradan gider.',
            )}
          </p>
          <p>
            {t(
              'To be understood, what you tell and the questions you ask it are sent to Anthropic, whose model reads them and sends back what is in them. By its terms for businesses it does not learn from what we send. The same model also reads all of it together, to find what is still open in your life, to write the months ahead of you and to answer what you ask. The map, how likely each world is and the suggestions are worked out in your own browser.',
              'Anlaşılması için anlattığın ve sorduğun soru Anthropic’e gönderilir; modeli okur ve içindekini geri yollar. Şirketlere verdiği koşullara göre gönderdiklerimizden öğrenmez. Aynı model, hayatında neyin ucunun açık kaldığını bulmak, önündeki ayları yazmak ve sorduğunu cevaplamak için hepsini bir arada da okur. Harita, dünyalarının ne kadar olası olduğu ve öneriler kendi tarayıcında hesaplanır.',
            )}
          </p>
          <p id="yes">
            {t(
              'What you tell may hold your health, your beliefs, your politics, your love life or where your family is from. The law guards these most, so nothing is read before you have said yes to exactly this. You can take that back in Settings, as easily as you gave it. From then on nothing you tell is read; what is already there stays until you delete it, one press further down.',
              'Anlattıklarında sağlığın, inancın, siyasi görüşün, aşk hayatın ya da ailenin kökeni olabilir. Kanun en çok bunları korur; bu yüzden sen tam olarak buna evet demeden hiçbir şey okunmaz. Evetini Ayarlar’dan verdiğin kadar kolay geri alırsın. O andan sonra anlattığın hiçbir şey okunmaz; önceden yazılanlar sen silene kadar durur, silme düğmesi hemen altındadır.',
            )}
          </p>
          <p id="voice">
            {earOn()
              ? t(
                  'When you speak, the recording goes through our server to Groq in the United States, whose model turns it into words. The names of the people and places on your desk go with it, so that they are spelled right. We keep the words, never the recording. By its own terms Groq does not learn from it and does not keep it, except for up to 30 days if it has to look into a fault or misuse. On a computer, in Chrome or Edge, the words you see while you speak come from whoever made the browser, or from your own device where it can. If Groq has no room, your browser does all of it. You are asked first, and in Settings you can leave it to your browser alone.',
                  'Konuştuğunda kaydın sunucumuzdan geçip ABD’deki Groq’a gider, modeli onu yazıya çevirir. Adlar doğru yazılsın diye masandaki kişi ve yer adları da birlikte gider. Biz yazısını tutarız, kaydı hiç tutmayız. Groq kendi koşullarına göre ondan öğrenmez ve onu saklamaz; yalnız bir arızayı ya da kötüye kullanımı incelemesi gerekirse en çok 30 gün tutabilir. Bilgisayarda Chrome ya da Edge ile konuşurken gördüğün sözler tarayıcıyı yapan şirketten gelir, yapabiliyorsa kendi cihazından. Groq’ta yer yoksa hepsini tarayıcın yapar. Önce sana sorulur; Ayarlar’dan yalnız tarayıcına bırakabilirsin.',
                )
              : t(
                  'We never get your voice. Your browser turns it into words, on your own device where it can. Where it can’t, it asks you first and then uses the service of whoever made the browser.',
                  'Sesin bize hiç gelmez. Onu yazıya tarayıcın çevirir; yapabiliyorsa cihazının içinde. Yapamıyorsa önce sana sorar, sonra tarayıcıyı yapan şirketin hizmetini kullanır.',
                )}
          </p>
          <p id="brought">
            {t(
              'If you bring a calendar, the file is read in your browser. Of the entries you tick, the name and the times are kept on your desk; who was invited, where it is and what is written in it are dropped before anything is saved. What you keep of it is read by Anthropic together with what you told, so that the days are right. A file of your sleep or of where you were is read in your browser as well, each only after you say yes to it. A few numbers are left of it: the hours of each night, or the days and hours at work, the way there and the nights away. They stay in that browser, go to nobody, and are gone when you sign out. Each of the three can be deleted on its own, with what was worked out from it.',
              'Takvimini getirirsen dosya tarayıcında okunur. İşaretlediğin kayıtların adı ve saatleri masanda kalır; kimlerin davetli olduğu, yeri ve içine yazılanlar hiçbir şey kaydedilmeden atılır. Masanda kalanı Anthropic anlattıklarınla birlikte okur, günler doğru olsun diye. Uykunun ya da nerede olduğunun dosyası da tarayıcında okunur, her biri ancak sen izin verince. Ondan birkaç sayı kalır: gecelerin kaçar saat sürdüğü ya da işte geçen gün ve saatler, yolun süresi ve evde olmadığın geceler. Bunlar o tarayıcıda durur, kimseye gitmez, çıkış yapınca silinir. Üçü de ayrı ayrı, ondan çıkarılanla birlikte silinebilir.',
            )}
          </p>
          <p id="meetings">
            {t(
              'If you bring your meetings from Granola, your key passes through our server to Granola and is used for nothing else. We don’t keep it. We ask for the names and days of your last thirty notes, how you are called there, and the summary of each one you tick. The recording and the transcript are not asked for. With a summary Granola also sends who was there and the notes you typed beside it; both are dropped on our server and never saved. The summaries stay on your desk and are read by Anthropic, like what you tell. They hold what other people said too, so bring only the ones you may.',
              'Görüşmelerini Granola’dan getirirsen anahtarın sunucumuzdan geçip Granola’ya gider, başka hiçbir işe kullanılmaz. Onu saklamayız. Son otuz notunun adı ve günü, orada adının nasıl geçtiği ve işaretlediğin her birinin özeti istenir. Ses kaydı ve konuşmanın dökümü istenmez. Granola özetle birlikte kimlerin katıldığını ve senin yanına yazdıklarını da gönderir; ikisi de sunucumuzda atılır, kaydedilmez. Özetler masanda durur ve anlattıkların gibi Anthropic tarafından okunur. İçlerinde başkalarının söyledikleri de olur, yalnız getirmeye hakkın olanları getir.',
            )}
          </p>
          <p id="closed">
            {t(
              'If you ask for a letter in the morning, those of the next two weeks are written ahead: your name and address, and the name and hour of what is on your days. They wait at Resend for their morning, and are taken back when your days change, when you stop them or when you close your account. If you connect your calendar, your phone asks for your days at an address made for you alone. Whoever has it can read the names, days and hours there and nothing else, and turning it off in Settings ends it for good. A calendar of Google’s or Apple’s shows them to Google or Apple too.',
              'Sabah mektubu istersen önündeki iki haftanın mektupları önceden yazılır: adın, adresin ve günlerindeki işlerin adıyla saati. Kendi sabahlarına kadar Resend’de beklerler; günlerin değişince, mektupları kapatınca ya da hesabını silince geri alınırlar. Takvimini bağlarsan telefonun günlerini yalnız senin için açılmış bir adresten sorar. O adresi bilen oradaki adları, günleri ve saatleri okur, başka hiçbir şeyi; Ayarlar’dan kapatınca adres bir daha çalışmaz. Takvimin Google’ın ya da Apple’ınsa bunları onlar da görür.',
            )}
          </p>
          <p>
            {t(
              'A desk is about other people too: your friends, your family. What you say of them stays in your desk and is read only to understand your own life. They are not told, not looked up, and not joined to anybody else’s desk. If you think you are spoken of on somebody’s desk and mind it, write to us; every such letter is answered.',
              'Bir masada başkaları da vardır: arkadaşların, ailen. Onlar için söylediğin senin masanda kalır, yalnız senin hayatını anlamak için okunur. Onlara haber verilmez, haklarında araştırma yapılmaz, başkasının masasıyla birleştirilmez. Birinin masasında senden söz edildiğini düşünüyor ve istemiyorsan bize yaz; böyle her mektup cevaplanır.',
            )}
          </p>
          <p id="company">
            {t(
              'If you join a company, it sees your name, your unit, what you do there and what you told it by your own press. It never sees your desk, and neither does whoever runs it. What you told a unit is heard by that unit, by those inside it and by those it is part of. You can take any of it back; leaving takes all of it back. When you speak of a colleague, their name, unit and work go to be read with your words, so that the right one is understood. What is told to the company itself is read only if whoever runs it turns that on: each thing told then goes to Anthropic as it is told, with the few things said just before it, and once more with what else was told of the same delivery, so that deliveries can be worked out and what was misheard is caught. Everybody in the company sees that it is on.',
              'Bir şirkete katılırsan adını, birimini, orada ne yaptığını ve kendi basışınla söylediklerini görür. Masanı ne şirket görür ne de onu yöneten. Birimine söylediğini o birim, onun içindekiler ve bağlı olduğu birimler duyar. Söylediğini geri alabilirsin; ayrılınca hepsi silinir. Bir iş arkadaşından söz edince adı, birimi ve işi de sözlerinle birlikte okunmaya gider, doğru kişi anlaşılsın diye. Şirkete söylenenler ise yalnız şirketi yöneten açarsa okunur: her söz söylendiği an, hemen öncesindeki birkaç sözle birlikte Anthropic’e gider, teslimler hesaplanabilsin diye; yanlış duyulan yakalansın diye aynı teslim için söylenenlerle bir kez daha gider. Açık olduğunu şirketteki herkes görür.',
            )}
          </p>
          <p>
            {t(
              'It is not locked against us: whoever runs the server could open it. We do so only if you ask us to, or if the law makes us. We don’t sell it and we don’t show you ads by it.',
              'Bize karşı kilitli değildir: sunucuyu yöneten kişi açabilir. Bunu yalnız sen istersen ya da kanun zorunlu tutarsa yaparız. Satmayız, ona göre reklam göstermeyiz.',
            )}
          </p>
          <p>
            {t(
              'You can correct or delete any one thing where it stands on your desk. In Settings you can take all of it as a file, delete what you told, or close the account. Closing it deletes the desk at once.',
              'Masandaki her şeyi durduğu yerde düzeltebilir ya da silebilirsin. Ayarlardan hepsini dosya olarak alabilir, anlattıklarını silebilir ya da hesabını kapatabilirsin. Kapatınca masan o an silinir.',
            )}
          </p>
        </div>

        <h2 id="agents" style={{ marginTop: 'clamp(50px, 6vw, 96px)' }}>
          {t('If you connect a coding agent', 'Kodlama ajanı bağlarsan')}
        </h2>
        <p className={p.lead}>
          {t(
            'It learns from what you choose. Type a command and see what would leave your computer.',
            'Seçtiklerinden öğrenir. Bir komut yaz, bilgisayarından ne çıkacağını gör.',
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
              <li>
                {t(
                  'What you decided in your own past reviews. A sentence of yours only if you say yes to exactly that',
                  'Geçmişteki kendi incelemelerinde neye karar verdiğin. Senin bir cümlen, ancak tam olarak ona evet dersen',
                )}
              </li>
              <li>
                {t(
                  'To your teammates’ agents, once you lend them your echo: which way you would probably go',
                  'Yankını ödünç verirsen takım arkadaşlarının ajanlarına: büyük olasılıkla hangisini seçeceğin',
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
              <li>
                {t(
                  'When you stop your agent and what you change by hand. Noted only if you say yes, and only on your computer',
                  'Ajanını ne zaman durdurduğun, neyi elle düzelttiğin. Ancak evet dersen yazılır, o da yalnız bilgisayarına',
                )}
              </li>
              <li>{t('Anything outside the project', 'Projenin dışındaki hiçbir şey')}</li>
            </ul>
          </section>
        </div>

        <div className={p.words} id="village">
          <h2>{t('In the village', 'Köyde')}</h2>
          <p>
            {t(
              'If you say yes at the door, this browser writes down ten times a second how you walk, where you stop, what you look at and what you do with whom. A small neural network in this page turns that into one point, and the point is what your echo plays by. Without your yes nothing is written down at all.',
              'Kapıda evet dersen bu tarayıcı saniyede on kez nasıl yürüdüğünü, nerede durduğunu, neye baktığını, kiminle ne yaptığını yazar. Sayfadaki küçük bir sinir ağı bunu tek bir noktaya çevirir; yankın o noktayla oynar. Evet demezsen hiçbir şey yazılmaz.',
            )}
          </p>
          <p>
            {t(
              'The record and the point stay in this browser. There is no name in them, no place on the planet, no word anybody said; other people are only a distance and a direction. If you let your echo keep your place in a room, a copy of the point, never the record, goes to that room for as long as it plays. The way somebody moves can give them away like a fingerprint, so we treat it as one.',
              'Kayıt da nokta da bu tarayıcıda kalır. İçlerinde ad yok, gezegendeki yerin yok, kimsenin söylediği bir söz yok; başkaları yalnız bir uzaklık ve bir yön. Yankına odada yerini tutması için izin verirsen kaydın değil, noktanın bir kopyası oynadığı sürece o odaya gider. İnsanın hareketi parmak izi gibi ele verebilir; biz de ona öyle davranırız.',
            )}
          </p>
          <p>
            {t(
              'How you write is asked about separately, under the first line you type to somebody: how soon you began, how fast, where you stopped and how much you took back, and never a letter of it. Say yes and your echo takes as long over an answer as you do; six numbers about it then go to the room with the copy. Say no, or take it back later, and nothing of it is kept.',
              'Nasıl yazdığın ayrıca sorulur, birine yazdığın ilk satırın altında: ne kadar sonra başladığın, hızın, nerede durduğun, ne kadar sildiğin; tek harfi bile değil. Evet dersen yankın da bir cevaba senin kadar zaman ayırır; o zaman bununla ilgili altı sayı kopyayla birlikte odaya gider. Hayır dersen ya da sonra geri alırsan bundan hiçbir şey saklanmaz.',
            )}
          </p>
          <p>
            {t(
              'The village itself is a place on our server, so some of what you do there is told to it, under a random number and with no name: what you chose, and while you walk six numbers about how, such as how straight it was and how often you turned back. That is kept for ninety days. What you say to a villager goes to a language model so that they can answer, and they keep a short note of what they know of you.',
              'Köyün kendisi sunucumuzda bir yer, o yüzden orada yaptığının bir kısmı ona söylenir; adınla değil, rastgele bir numarayla: ne seçtiğin ve yürürken nasıl yürüdüğünü anlatan altı sayı, ne kadar düz gittiğin ve ne sıklıkta geri döndüğün gibi. Bunlar doksan gün tutulur. Bir köylüye söylediğin söz, cevap verebilsin diye bir dil modeline gider; köylü de seninle ilgili bildiğini kısa bir notta tutar.',
            )}
          </p>
          <p>
            {t(
              'One thing about work leaves too, and only if you switch it on in Settings: 64 numbers about how your echo plays, once a day at most. With them we ask whether play says anything about work. Nobody is shown what comes out for you, and switching it off deletes them.',
              'İşle ilgili bir şey daha çıkar, o da yalnız Ayarlar’dan sen açarsan: yankının nasıl oynadığını anlatan 64 sayı, günde en çok bir kez. Onlarla oyunun iş hakkında bir şey söyleyip söylemediğine bakarız. Senin için ne çıktığını kimse görmez; kapatınca sayılar silinir.',
            )}
          </p>
          <p>
            {t(
              'Turning it off stops it at once. Erasing takes the record, the point and every copy, and what the server was told.',
              'Kapatınca o an durur. Silince kayıt, nokta, bütün kopyaları ve sunucuya söylenenler gider.',
            )}
          </p>

          <p>
            {t(
              '“Who’s human?” is apart from all of this. Your browser and your friends’ tell each other where your bodies stand while you play, under the name you typed. Nothing is learned from it, and the name is gone when the game is over. All we write down is that a game was played and how many were in it. If you buy a pass, Stripe knows who paid; we keep no list.',
              '“Kim insan?” bunların hepsinden ayrıdır. Oynarken tarayıcın ve arkadaşlarınınki, bedenlerinizin nerede durduğunu birbirine söyler; yazdığın adla. Bundan hiçbir şey öğrenilmez, oyun bitince ad da gider. Tek yazdığımız, bir oyun oynandığı ve kaç kişi olduğu. Geçiş alırsan kimin ödediğini Stripe bilir; biz liste tutmayız.',
            )}
          </p>

          <h2>{t('It guesses about you', 'Senin hakkında tahmin yürütür')}</h2>
          <p>
            {t(
              'That is the whole product, and the law calls it profiling. Your desk works out, from what you told, what is still open in your life and how the months ahead might go. Those are guesses, shown as guesses, to you alone; nothing is decided about you by them.',
              'Ürünün kendisi bu; hukuk buna profil çıkarma der. Masan, anlattıklarından hayatında neyin ucunun açık olduğunu ve önündeki ayların nasıl gidebileceğini çıkarır. Bunlar tahmindir, tahmin olarak ve yalnız sana gösterilir; senin hakkında bunlarla hiçbir karar verilmez.',
            )}
          </p>
          <p>
            {t(
              'With a coding agent it works out, from how you answered before, what you are likely to answer next. You see every guess in your record, with what it was based on.',
              'Kodlama ajanında, önceki cevaplarından bir sonrakine ne diyeceğini çıkarır. Her tahmini, neye dayandığıyla birlikte kaydında görürsün.',
            )}
          </p>
          <p>
            {t(
              'A guess says yes only to your own agents, about your own work, for the kinds of action you handed over yourself. It decides nothing about you for anybody else, and we don’t sell it.',
              'Bir tahmin yalnız senin ajanlarına, senin işin hakkında, kendi elinle devrettiğin işlemler için evet der. Senin hakkında başkası adına hiçbir karar vermez. Onu satmayız.',
            )}
          </p>
          <p>
            {t(
              'There is one way another person’s agent hears a guess about you: you lend your echo to teammates you name. Then their agents can ask which way you would go at a fork in their work. It answers only where it is sure, every question stays in front of you, and you can end it at any moment. It is never used to judge you: ',
              'Başka birinin ajanının senin hakkında bir tahmin duymasının tek yolu var: yankını adını verdiğin takım arkadaşlarına ödünç vermen. O zaman ajanları, işlerinde iki yoldan birini seçerken senin hangisini seçeceğini sorabilir. Yalnız emin olduğunda cevap verir, her soru gözünün önünde kalır, istediğin an bitirirsin. Seni değerlendirmek için asla kullanılmaz: ',
            )}
            <Link href="/terms#echo">
              {t('the rules of a lent echo', 'ödünç verilen yankının kuralları')}
            </Link>
            .
          </p>
          <p>
            {t(
              'If you join a team, its administrators see which kinds of action you handed over, and totals for the whole team once three people have been active. If you lend your echo, the team also sees every Friday how much it was asked and how often it was right. Single answers they see only if you switch that on. Your record stays yours when you leave.',
              'Bir takıma katılırsan yöneticileri hangi işlemleri devrettiğini ve en az üç kişi etkinse takımın toplamlarını görür. Yankını ödünç verirsen takım her cuma ona ne kadar sorulduğunu ve ne sıklıkta bildiğini de görür. Tek tek cevaplarını yalnız sen açarsan görürler. Ayrılınca kaydın seninle kalır.',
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
                'These companies see only what is written here, and only for that. Most are in the United States. What goes there is covered by the standard contract terms approved for the UK, or by the UK–US data bridge where the company has joined it. Write to us if you want to read them.',
                'Bu şirketler yalnız burada yazanı, yalnız onun için görür. Çoğu ABD’de. Oraya giden, Birleşik Krallık için onaylanmış standart sözleşme hükümleriyle ya da şirket katıldıysa UK–US veri köprüsüyle korunur. Okumak istersen bize yaz.',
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
                'To do what you signed up for: your desk, your record, the guesses, the letters, the plan you pay for. That is our contract with you.',
                'Kaydolduğun şeyi yapmak için: masan, kaydın, tahminler, mektuplar, ödediğin plan. Bu, seninle sözleşmemiz.',
              )}
            </li>
            <li>
              {t(
                'To keep and read what is most your own, such as health, belief, politics and love life: only because you said yes to exactly that, and only as long as you do.',
                'Sağlık, inanç, siyaset, aşk hayatı gibi en özel olanı saklamak ve okumak için: yalnız tam olarak buna evet dediğin için ve evet dedikçe.',
              )}
            </li>
            <li>
              {t(
                'To hold what you say of other people: you can’t tell your own life without them. That is a legitimate interest, yours and ours.',
                'Başkaları hakkında söylediklerini tutmak için: kendi hayatını onlarsız anlatamazsın. Bu, senin ve bizim meşru menfaatimiz.',
              )}
            </li>
            <li>
              {t(
                'To write down your voice at Groq, to bring your calendar, your sleep or your meetings, to let an app ask about you, to lend your echo to teammates, to learn from your past reviews, to remind you of the evening minute, to send more than the few words: only as long as you say yes.',
                'Sesini Groq’ta yazıya çevirmek, takvimini, uykunu ya da görüşmelerini getirmek, bir uygulamanın seni sorması, yankını takım arkadaşlarına ödünç vermek, geçmiş incelemelerinden öğrenmek, akşam dakikasını hatırlatmak, birkaç sözden fazlasını göndermek için: yalnız sen evet dedikçe.',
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

          <h2 id="object">{t('You can object', 'İtiraz edebilirsin')}</h2>
          <p>
            {t(
              'Where we go by a legitimate interest, you may object at any time, for reasons of your own. Write to us. We stop, unless we have a reason that weighs more, and then we tell you which. We send no advertising; if we ever did, one word would end it.',
              'Meşru menfaate dayandığımız her yerde, kendi durumundan gelen bir sebeple istediğin an itiraz edebilirsin. Bize yaz. Dururuz; daha ağır basan bir sebebimiz varsa onu sana söyleriz. Reklam göndermeyiz; bir gün göndersek tek sözün yeter.',
            )}
          </p>

          <h2>{t('How long', 'Ne kadar süre')}</h2>
          <ul>
            <li>
              {t(
                'Your desk and your record: as long as you have an account.',
                'Masan ve kaydın: hesabın olduğu sürece.',
              )}
            </li>
            <li>
              {t(
                'What you wrote in your own words, what agents asked your echo, and what was learnt from your past reviews: until you delete it on your own page, or the whole account.',
                'Kendi sözünle yazdıkların, ajanların yankına sordukları ve geçmiş incelemelerinden öğrenilenler: sen onları kendi sayfanda silene ya da hesabını silene kadar.',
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
                'What was paid and when: as long as tax law asks us to keep it, with nothing in it of what you told.',
                'Ne zaman ne ödendiği: vergi hukuku ne kadar saklamamızı isterse o kadar; içinde anlattıklarından hiçbir şey olmaz.',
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
              <Link href="/dashboard">{t('On your desk', 'Masanda')}</Link>
              {t(
                ': correct any one thing, take everything as a file, take your yes back, delete what you told, close the account.',
                ': tek bir şeyi düzelt, hepsini dosya olarak al, evetini geri al, anlattıklarını sil, hesabını kapat.',
              )}
            </li>
            <li>
              {t('With a coding agent: ', 'Kodlama ajanında: ')}
              {who.user ? (
                <Link href="/app/record">{t('see and take everything', 'her şeyi gör ve al')}</Link>
              ) : (
                t('see and take everything', 'her şeyi gör ve al')
              )}
              {t(', as a file you can check yourself.', ', kendin denetleyebileceğin bir dosya olarak.')}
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
                ' for anything else: to see, correct, delete, hold still or hand over what we have of you. You get an answer within a month. If it isn’t good enough you can go to the ',
                '. Senden ne tuttuğumuzu görmek, düzelttirmek, sildirmek, durdurmak ya da devralmak için. Bir ay içinde cevap alırsın. Cevabımız yetmezse ',
              )}
              <a href="https://ico.org.uk/make-a-complaint/">Information Commissioner’s Office</a>
              {t(
                ' in the UK, or to the authority where you live.',
                '’e (Birleşik Krallık) ya da yaşadığın yerdeki kuruma gidebilirsin.',
              )}
            </li>
          </ul>

          <h2>{t('Cookies', 'Çerezler')}</h2>
          <p>
            {t(
              'All of them are ours, and each does one thing. Your sign-in, for 90 days or until you sign out. Your language, for a year. Who sent you, if you came by a link that says so, for 30 days; not if your browser asks not to be followed. A code you came in with, for a year. If you play “Who’s human?”, your way into the game for twelve hours, and the pass if you have one. If you join a first night, your place in it, until it is over. None of them follows you anywhere else.',
              'Hepsi bizim ve her biri tek bir iş görür. Girişin: 90 gün ya da çıkış yapana kadar. Dilin: bir yıl. Seni kimin yolladığı, bunu söyleyen bir bağlantıyla geldiysen: 30 gün; tarayıcın izlenmek istemediğini söylüyorsa hiç. Girdiğin davet kodu: bir yıl. “Kim insan?” oynarsan oyuna girişin on iki saat, bir de varsa geçişin. Bir ilk geceye katılırsan oradaki yerin, gece bitene kadar. Hiçbiri seni başka yerde izlemez.',
            )}
          </p>
          <p>
            {t(
              'Your browser itself also keeps a copy of your desk and what you did in the village and the games. Signing out empties the desk; the village has an erase of its own.',
              'Tarayıcının kendisi masanın bir kopyasını, köyde ve oyunlarda yaptıklarını da tutar. Çıkış yapınca masa boşalır; köyün kendi silme düğmesi vardır.',
            )}
          </p>

          <h2>{t('Who we are', 'Biz kimiz')}</h2>
          <p>
            {name && t(`${name}, trading as Forenod`, `${name}, Forenod adıyla`)}
            {address && `, ${address}`}
            {(name || address) && '. '}
            {t(
              'Forenod is run by one person, not a company. That person is the controller of this data under UK law. Forenod is for people of 18 and over. We never ask about belief, politics or sexuality, and the game stays away from them and from health; what you tell of them by yourself is under the yes you gave. The desk asks about health in one place: once a season, behind a press of its own, whether something hard happened. You can pass it by.',
              'Forenod’u bir şirket değil, tek bir kişi işletir; Birleşik Krallık hukukuna göre bu verinin sorumlusu odur. Forenod 18 yaş ve üstü içindir. İnanç, siyaset ya da cinsellik sormayız; oyun bunlardan ve sağlıktan uzak durur; kendiliğinden anlattıkların verdiğin evetin içindedir. Masa sağlığı tek bir yerde sorar: mevsimde bir, ayrı bir düğmenin ardında, zor bir şey olup olmadığını. Geçebilirsin.',
            )}
          </p>
          <p className={draft() ? s.draft : undefined}>
            {draft()
              ? t(
                  'A draft: it describes what the program does today, but the name and address of whoever runs Forenod are not written here yet.',
                  'Taslak: programın bugün ne yaptığını anlatır, ama Forenod’u işletenin adı ve adresi henüz burada yazmıyor.',
                )
              : t(`Last changed on ${legalDay(lang)}.`, `Son değişiklik: ${legalDay(lang)}.`)}
          </p>
        </div>
      </div>
    </Paper>
  );
}
