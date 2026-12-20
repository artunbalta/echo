import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { where } from '@/server/where';
import { me, Paper } from '@/components/Site';
import Connect from '@/components/Connect';
import { Copy } from '@/components/Copy';
import { asMe, example } from '@forenod/mcp';
import AsYou from '@/components/connect/AsYou';
import Card from '@/components/connect/Card';
import Knock from '@/components/connect/Knock';
import Tries from '@/components/connect/Tries';
import Door from '@/components/ink/Door';
import p from '@/components/Paper.module.css';
import s from '@/components/connect/Connect.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Connect your agent', 'Ajanını bağla'),
    description: t(
      'Two commands for Claude Code, Codex or Cursor. It shows every change before it makes one.',
      'Claude Code, Codex ya da Cursor için iki komut. Her değişikliği yapmadan önce gösterir.',
    ),
  };
}
export default async function Page() {
  const [{ lang, t }, w, who] = [await here(), await where(), await me()];
  const devices: any[] = who.user ? ((await load<any>('/overview')).data?.devices ?? []) : [];
  return (
    <Paper on="/connect">
      <div className={p.main}>
        <div className={p.door} style={{ width: '100%', padding: 0 }}>
          <div>
            <h1>{t('Connect your agent.', 'Ajanını bağla.')}</h1>
            {who.user ? (
              <Knock
                lang={lang}
                linked={devices.map((d) => ({
                  name: d.name,
                  agents: (d.agents ?? []).map((a: any) => a.id ?? a),
                }))}
              />
            ) : (
              <div className={s.knock}>
                <Door />
                <div>
                  <p className={p.says}>{t('Nobody has knocked yet.', 'Kapıyı henüz çalan yok.')}</p>
                  <p className={p.note}>
                    {t(
                      'The second command opens a page here to sign in.',
                      'İkinci komut burada giriş yapacağın bir sayfa açar.',
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>
          <div>
            <Connect lang={lang} where={w} />
          </div>
        </div>

        <section className={`${p.part} ${s.pair}`} id="as-you">
          <div>
            <h2>{t('Then give it a job, your way.', 'Sonra bir iş ver, senin gibi yapsın.')}</h2>
            <p className={p.lead}>
              {t(
                'It reads you first. Where it could go two ways it asks me: “Which one would they take?”',
                'Önce seni okur. Yol ikiye ayrılınca bana sorar: “Burada hangisini seçerdi?”',
              )}
            </p>
            <dl className={s.fork}>
              <div>
                <dt>{t('I know you here', 'Seni burada tanıyorum')}</dt>
                <dd>
                  {t(
                    'It does what you would, and shows you in the evening.',
                    'Senin yapacağını yapar, akşam sana gösterir.',
                  )}
                </dd>
              </div>
              <div>
                <dt>{t('I don’t yet, and it is small', 'Henüz tanımıyorum, ama küçük bir iş')}</dt>
                <dd>
                  {t('It chooses itself, and asks you in the evening.', 'Kendi seçer, akşam sana sorar.')}
                </dd>
              </div>
              <div>
                <dt>{t('A lot hangs on it, or there is no way back', 'Önemli ya da geri dönüşü yok')}</dt>
                <dd>{t('It stops and asks you.', 'Durur, sana sorar.')}</dd>
              </div>
            </dl>
            <p className={p.note}>
              <Link href="/play?turn=1">
                {t('Play a day at work first', 'Önce oyunda bir iş günü geçir')}
              </Link>
            </p>
          </div>
          <AsYou
            lang={lang}
            job={t(
              'Put the volunteer list in order and draft the invitation',
              'Gönüllü listesini düzene sok, davetin taslağını yaz',
            )}
            rest={asMe('', lang).trim()}
          />
        </section>

        <section className={`${p.part} ${s.pair}`} id="past">
          <div>
            <h2>{t('It need not start from nothing.', 'Sıfırdan başlamak zorunda değil.')}</h2>
            <p className={p.lead}>
              {t(
                'Your reviews already say how you choose. One command reads them, here.',
                'İncelemelerin nasıl seçtiğini zaten söylüyor. Tek komut onları burada okur.',
              )}
            </p>
            <div style={{ borderTop: '1px solid #000', marginTop: 24 }}>
              <Copy lang={lang} text="forenod learn github" />
            </div>
          </div>
          <div className={p.rows}>
            <div>
              <span>
                {t('With your own gh', 'Kendi gh’nla')}
                <small>
                  {t(
                    'GitHub’s program on your computer, signed in as you. I never see a key.',
                    'Bilgisayarındaki GitHub programı, senin girişinle. Ben anahtar görmem.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Only what you wrote yourself', 'Yalnız kendi yazdıkların')}
                <small>
                  {t(
                    'Your remarks and approvals. No code, nobody else’s words.',
                    'Yorumların ve onayların. Kod yok, başkasının sözü yok.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('You see what goes before it goes', 'Ne gideceğini gitmeden görürsün')}
                <small>
                  {t(
                    'Only choices like “asked for a test first”. Your sentences stay here.',
                    'Yalnız “önce test istedi” gibi seçimler. Cümlelerin burada kalır.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('It says how little it understood', 'Ne kadar azını anladığını söyler')}
                <small>
                  {t(
                    'Plain rules, no model. It understands about one remark in five.',
                    'Düz kurallar, model yok. Beş yorumdan aşağı yukarı birini anlar.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('You can try it first', 'Önce deneyebilirsin')}
                <small>
                  {t(
                    'With --test it guesses your newer reviews from the older ones. Nothing is kept.',
                    '--test ile eski incelemelerinden yenilerini tahmin eder. Hiçbir şey saklanmaz.',
                  )}
                </small>
              </span>
            </div>
          </div>
        </section>

        <section className={`${p.part} ${s.pair}`} id="never-asks">
          <div>
            <h2>{t('Does it ever ask you?', 'Sana hiç soruyor mu?')}</h2>
            <p className={p.lead}>
              {t(
                'In auto mode Claude Code hardly ever asks, so there is nothing to guess.',
                'Otomatik modda Claude Code neredeyse hiç sormaz; tahmin edecek bir şey kalmaz.',
              )}
            </p>
          </div>
          <div className={p.rows}>
            <div>
              <span>
                {t(
                  'Press Shift + Tab until it says “manual mode”.',
                  '“Manual mode” yazana kadar Shift + Tab’a bas.',
                )}
                <small>
                  {t('It asks, you answer, I learn.', 'O sorar, sen cevaplarsın, ben öğrenirim.')}
                </small>
              </span>
            </div>
            <Link href="/app/ask-first">
              <span>
                {t(
                  'Or keep auto mode and choose what it must still ask.',
                  'Ya da otomatik modda kal, yine de sorması gerekenleri seç.',
                )}
                <small>
                  {t('Forenod steps in only for those.', 'Forenod yalnız onlar için araya girer.')}
                </small>
              </span>
              <svg width="22" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </Link>
            <div>
              <span>
                {t('Fewer questions without me: ', 'Bensiz de daha az soru: ')}
                <code>/sandbox</code>
                <small>
                  {t(
                    'Commands then stay inside your project and run without asking. I guess the rest.',
                    'Komutlar projenin içinde kalır ve sormadan çalışır. Gerisini ben tahmin ederim.',
                  )}
                </small>
              </span>
            </div>
          </div>
        </section>

        <section className={`${p.part} ${s.pair}`} id="chat">
          <div>
            <h2>{t('Let it ask me first.', 'Önce bana sorsun.')}</h2>
            <p className={p.lead}>
              {t(
                'Any MCP agent can ask “would they approve this?” before it acts. I never approve for it.',
                'MCP konuşan her ajan, bir şey yapmadan önce “buna evet der mi?” diye sorabilir. Onun yerine hiçbir şeye evet demem.',
              )}
            </p>
            <Card lang={lang} {...example(lang)} />
          </div>
          <div>
            <p className={p.note} style={{ marginBottom: 14 }}>
              <code>forenod init</code>{' '}
              {t(
                'asks about this too, and finds Claude Code even when it only lives in VS Code. By hand:',
                'bunu da sorar; Claude Code yalnız VS Code’un içindeyse bile bulur. Elle yapmak istersen:',
              )}
            </p>
            <div style={{ borderTop: '1px solid #000' }}>
              <Copy lang={lang} text={`claude mcp add --transport http forenod --scope user ${w.mcp}`} />
              <Copy lang={lang} text="claude mcp login forenod" />
            </div>
            <p className={p.note} style={{ marginTop: 14 }}>
              {t('In Codex: ', 'Codex’te: ')}
              <code>
                codex mcp add forenod <span style={{ whiteSpace: 'nowrap' }}>--url</span> {w.mcp}
              </code>
              . {t('It opens the browser by itself.', 'Tarayıcıyı kendisi açar.')}
            </p>
            <Tries
              lang={lang}
              items={[
                {
                  say: t(
                    'Open example.com and tell me in one line what it is for. Check with Forenod before anything you would normally ask me about.',
                    'example.com’u aç ve ne işe yaradığını bir satırda söyle. Normalde bana soracağın her şeyden önce Forenod’a danış.',
                  ),
                  why: t('One small visit', 'Küçük bir ziyaret'),
                },
                {
                  say: t(
                    'Plan this with Forenod, then do it: read the titles on news.ycombinator.com, write the top three to titles.md, and commit it.',
                    'Bunu Forenod’la planla, sonra yap: news.ycombinator.com’daki başlıkları oku, ilk üçünü titles.md dosyasına yaz ve commit’le.',
                  ),
                  why: t(
                    'A pipeline, with a guess for every step',
                    'Her adımı için tahmin olan bir iş zinciri',
                  ),
                },
                {
                  say: t(
                    'Ask me later, through Forenod, whether I prefer short or long commit messages.',
                    'Kısa mı uzun mu commit mesajı sevdiğimi bana sonra, Forenod üzerinden sor.',
                  ),
                  why: t('Waits for your evening minute', 'Akşamki dakikanı bekler'),
                },
              ]}
            />
          </div>
        </section>

        <section className={`${p.part} ${s.pair}`} id="changes">
          <div>
            <h2>{t('What changes on your computer.', 'Bilgisayarında ne değişir.')}</h2>
            <p className={p.lead}>
              {t(
                'You see each change and say yes to it. One command takes all of it back.',
                'Her değişikliği görür, ona evet dersin. Tek bir komut hepsini geri alır.',
              )}
            </p>
          </div>
          <div className={p.rows}>
            <div>
              <span>
                <code>~/.claude/settings.json</code>
                <small>
                  {t(
                    'A hook line for each thing it listens to. Your file is kept.',
                    'Dinlediği her şey için bir hook satırı. Eski dosyan saklanır.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                <code>~/.config/forenod</code>
                <small>
                  {t(
                    'Its own folder: what waits to be sent, and the permissions you gave.',
                    'Kendi klasörü: gönderilmeyi bekleyenler ve verdiğin izinler.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('One key in your keychain', 'Anahtar zincirinde bir anahtar')}
                <small>
                  {t(
                    'Only for this computer. End it any time in Settings.',
                    'Yalnız bu bilgisayar için. Ayarlar’dan istediğin an bitirirsin.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Nothing else', 'Başka hiçbir şey')}
                <small>
                  {t(
                    'No permission rules, nothing running, nothing I send can run here.',
                    'İzin kuralı yok, arkada çalışan bir şey yok, gönderdiğim hiçbir şey burada çalışamaz.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                <code>forenod uninstall</code>
                <small>{t('Puts everything back the way it was.', 'Her şeyi eski hâline getirir.')}</small>
              </span>
            </div>
            <Link href="/connect/team">
              <span>
                {t('For a whole team', 'Bütün bir takım için')}
                <small>
                  {t(
                    'One settings file instead of a setup on every computer.',
                    'Her bilgisayarda kurulum yerine tek bir ayar dosyası.',
                  )}
                </small>
              </span>
              <svg width="22" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </Link>
          </div>
        </section>

        <section className={`${p.part} ${s.pair}`} id="leaves">
          <div>
            <h2>{t('What leaves it.', 'Dışarı ne çıkar.')}</h2>
            <p className={p.lead}>
              {t(
                'The kind of thing that was asked, never the thing itself.',
                'Sorulan şeyin türü; kendisi asla.',
              )}
            </p>
            {who.user && (
              <p className={p.note} style={{ marginTop: 16 }}>
                <Link href="/app/settings#leaves">
                  {t(
                    'See your last ten, exactly as they were sent',
                    'Son onunu, gönderildikleri hâliyle gör',
                  )}
                </Link>
              </p>
            )}
          </div>
          <div className={p.rows}>
            <div>
              <span>
                {t('Sent', 'Gönderilir')}
                <small>
                  {t(
                    'The kind of action and its size, and a command with everything private taken out: ',
                    'İşin türü ve büyüklüğü, bir de özel her şeyi çıkarılmış komut: ',
                  )}
                  <code>git commit -m &lt;str&gt;</code>
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Only if you switch it on', 'Yalnız sen açarsan')}
                <small>
                  {t(
                    'Repository names. Whole commands, with secrets removed.',
                    'Depo adları. Sırları çıkarılmış tam komutlar.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Never', 'Asla')}
                <small>
                  {t(
                    'Your files, your changes, your prompts, the agent’s replies, keys, passwords.',
                    'Dosyaların, değişikliklerin, isteklerin, ajanın cevapları, anahtarlar, parolalar.',
                  )}
                </small>
              </span>
            </div>
          </div>
        </section>
      </div>
    </Paper>
  );
}
