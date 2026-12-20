'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startRegistration } from '@simplewebauthn/browser';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { agentName, clock, day, nameOf, when } from '@/lib/work';
import Leaves from './Leaves';
import Wire, { type Sent } from './Wire';
import s from './App.module.css';
import r from './Settings.module.css';

interface Props {
  lang: Lang;
  now: string;
  user: { id: string; email: string; tz: string };
  settings: any;
  fresh: boolean;
  baseline: boolean;
  blankMail: boolean;
  devices: {
    id: string;
    name: string;
    os: string;
    agents: { id: string; mode: string | null; managed: boolean; version: string | null }[];
    cli_version: string | null;
    seen_at: string | null;
  }[];
  connections: { family: string; client_name: string; since: string; used: string | null; scope: string }[];
  passkeys: { id: string; name: string | null; created_at: string }[];
  profile: {
    lines: {
      key: string;
      en: string;
      tr: string;
      evidence?: { n?: number; yes?: number; types?: string[]; from?: string };
      edited?: boolean;
    }[];
    removed: string[];
  };
  wire: Sent[];
  /** where their echo has been in the village, sent there by their agents */ walks: {
    id: string;
    out: boolean;
    place: string;
    room: string;
    watch: string;
    since: string;
    until: string;
    seen: {
      met: { way: string | null; done: boolean }[];
      said: string[];
      story?: { metres: number; went: { what: string }[]; with: { what: string }[] };
    } | null;
  }[];
}
const MODE: Record<string, [string, string]> = {
  default: ['manual mode', 'manuel mod'],
  acceptEdits: ['accepts edits by itself', 'düzenlemeleri kendi kabul ediyor'],
  auto: ['auto mode: it rarely asks', 'otomatik mod: çok az soruyor'],
  plan: ['plan mode', 'plan modu'],
  bypassPermissions: ['asks nothing', 'hiç sormuyor'],
  dontAsk: ['asks nothing', 'hiç sormuyor'],
};
/** What to call this device in a list: "Mac, Chrome". */
function thisDevice(): string {
  const ua = navigator.userAgent,
    is = (xs: [RegExp, string][]) => xs.find(([re]) => re.test(ua))?.[1];
  const on = is([
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Mac/, navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac'],
    [/Windows/, 'Windows'],
    [/Linux|CrOS/, 'Linux'],
  ]);
  return (
    [
      on,
      is([
        [/Edg/, 'Edge'],
        [/Firefox|FxiOS/, 'Firefox'],
        [/Chrome|CriOS/, 'Chrome'],
        [/Safari/, 'Safari'],
      ]),
    ]
      .filter(Boolean)
      .join(', ') || 'Passkey'
  );
}

export default function Settings(x: Props) {
  const { lang } = x;
  const t = sayIn(lang);
  const i = lang === 'tr' ? 1 : 0;
  const router = useRouter();
  const [set, setSet] = useState(x.settings ?? {});
  const [bad, setBad] = useState('');
  const [line, setLine] = useState('');
  const [sure, setSure] = useState('');
  const [busy, setBusy] = useState(false);
  const [mend, setMend] = useState<{ key: string; text: string } | null>(null);
  const run = async (f: () => Promise<unknown>, again = true) => {
    setBad('');
    setBusy(true);
    try {
      await f();
      if (again) router.refresh();
    } catch (e: any) {
      if (e.code === 'sign_in_again')
        return location.assign(`/signin?why=again&next=${encodeURIComponent('/app/settings')}`);
      if (e?.name !== 'NotAllowedError') setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  const put = (patch: any) => {
    const was = set;
    setSet({ ...set, ...patch });
    void run(async () => {
      try {
        await ask('/me/settings', { settings: patch }, 'PATCH');
      } catch (e) {
        setSet(was);
        throw e;
      }
    }, false);
  };
  const flip = (k: string, on: string, sub: string, inv = false) => (
    <li>
      <span>
        {on}
        <small>{sub}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label={on}
        checked={inv ? set[k] !== false : !!set[k]}
        onChange={() => put({ [k]: inv ? set[k] === false : !set[k] })}
      />
    </li>
  );
  return (
    <div>
      {bad && (
        <p role="alert" className={s.quiet} style={{ padding: '0 0 20px' }}>
          {bad}
        </p>
      )}
      <section className={r.set}>
        <div>
          <h2>{t('Computers', 'Bilgisayarlar')}</h2>
          <p>{t('Where your agents work.', 'Ajanlarının çalıştığı yerler.')}</p>
        </div>
        <div>
          <ul>
            {x.devices.map((d) => (
              <li key={d.id}>
                <span>
                  {d.name}
                  <small>
                    {d.agents
                      .map(
                        (a) =>
                          `${agentName(a.id)}${a.mode && MODE[a.mode] ? `, ${MODE[a.mode]![i]}` : ''}${a.managed ? t(', managed by your organisation', ', kurumun yönetiyor') : ''}`,
                      )
                      .join(' · ') || t('No agent yet', 'Henüz ajan yok')}
                    {d.seen_at ? ` · ${t('seen', 'görüldü')} ${when(d.seen_at, x.now, lang, x.user.tz)}` : ''}
                  </small>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => ask(`/devices/${d.id}`, undefined, 'DELETE'))}
                >
                  {t('Disconnect', 'Bağlantıyı kes')}
                </button>
              </li>
            ))}
            <li>
              <Link href="/connect">{t('Connect another', 'Yenisini bağla')}</Link>
            </li>
          </ul>
        </div>
      </section>

      <section className={r.set} id="asking">
        <div>
          <h2>{t('Asking', 'Sormak')}</h2>
          <p>
            {t('What stays with you, whatever the numbers say.', 'Sayılar ne derse desin sende kalanlar.')}
          </p>
        </div>
        <div>
          <ul>
            <li>
              <span>
                {t('Ask me first', 'Önce bana sor')}
                <small>
                  {set.guard?.always?.length
                    ? set.guard.always.map((k: string) => nameOf(k, lang)).join(', ')
                    : t('For agents in auto mode', 'Otomatik moddaki ajanlar için')}
                </small>
              </span>
              <Link href="/app/ask-first">{t('Choose', 'Seç')}</Link>
            </li>
            <li>
              <span>
                {t('How sure I have to be', 'Ne kadar emin olmalıyım')}
                <small>
                  {t(
                    'Below this I ask, even for something you allowed.',
                    'Bunun altında, izin verdiğin bir şeyde bile sorarım.',
                  )}
                </small>
              </span>
              <select
                aria-label={t('How sure I have to be', 'Ne kadar emin olmalıyım')}
                value={set.min_p ?? 0.9}
                onChange={(e) => put({ min_p: Number(e.target.value) })}
              >
                {[0.9, 0.93, 0.95, 0.97, 0.99].map((v) => (
                  <option key={v} value={v}>
                    {lang === 'tr' ? `%${Math.round(v * 100)}` : `${Math.round(v * 100)}%`}
                  </option>
                ))}
              </select>
            </li>
            {(set.never_offer ?? []).map((k: string) => (
              <li key={k}>
                <span>
                  {nameOf(k, lang)}
                  <small>{t('You asked me not to offer this.', 'Bunu önermememi istedin.')}</small>
                </span>
                <button
                  type="button"
                  onClick={() => put({ never_offer: set.never_offer.filter((y: string) => y !== k) })}
                >
                  {t('You may offer it', 'Önerebilirsin')}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={r.set} id="leaves">
        <div>
          <h2>{t('What leaves your computer', 'Bilgisayarından ne çıkıyor')}</h2>
          <p>
            {t(
              'The last ten messages from your computers, put together again from what we kept of them.',
              'Bilgisayarlarından gelen son on mesaj, onlardan sakladıklarımızdan yeniden kuruldu.',
            )}
          </p>
        </div>
        <div>
          <Wire rows={x.wire} now={x.now} lang={lang} tz={x.user.tz} />
          <p className={r.say}>
            {t(
              'Or type a command, and see what would go. This runs here, in your browser.',
              'Ya da bir komut yaz, ne gideceğini gör. Bu, tarayıcında çalışıyor.',
            )}
          </p>
          <Leaves lang={lang} full={!!set.full_commands} />
          <ul style={{ marginTop: 22 }}>
            {flip(
              'full_commands',
              t('Send the command too', 'Komutu da gönder'),
              t(
                'With secrets taken out, so your record is easier to read back.',
                'Sırlar çıkarılmış olarak. Kaydını sonradan okumak kolaylaşır.',
              ),
            )}
            {flip(
              'repo_names',
              t('Send project names', 'Proje adlarını gönder'),
              t(
                'Otherwise a project is a short code only you can match.',
                'Yoksa proje, yalnız senin eşleyebileceğin kısa bir koddur.',
              ),
            )}
            {flip(
              'corrections',
              t('Learn when I take something back', 'Geri aldığımda öğren'),
              t(
                'If you write “undo that” right after I nodded, I count it as wrong. Your words stay on your computer.',
                'Ben baş salladıktan hemen sonra “geri al” yazarsan yanlış sayarım. Yazdığın bilgisayarında kalır.',
              ),
            )}
            {flip(
              'analytics',
              t('Count my presses', 'Basışlarımı say'),
              t(
                'Which page and which button, never what is on them. It tells us what to mend.',
                'Hangi sayfa, hangi düğme; üzerinde ne yazdığı asla. Neyi düzelteceğimizi söyler.',
              ),
              true,
            )}
            {x.baseline &&
              flip(
                'llm_baseline',
                t('Compare me with Claude', 'Beni Claude’la karşılaştır'),
                t(
                  'Claude sees the same few words and guesses too. It is told nothing about you.',
                  'Claude aynı birkaç sözü görür ve o da tahmin eder. Ona seninle ilgili hiçbir şey söylenmez.',
                ),
              )}
          </ul>
        </div>
      </section>

      <section className={r.set} id="you">
        <div>
          <h2>{t('How you decide', 'Nasıl karar veriyorsun')}</h2>
          <p>
            {t(
              'The summary an app may read if you let it. Change, take out or add what you like.',
              'İzin verirsen bir uygulamanın okuyabileceği özet. İstediğini değiştir, çıkar, ekle.',
            )}
          </p>
        </div>
        <div>
          <ul>
            {x.profile.lines.map((p) =>
              mend?.key === p.key ? (
                <li key={p.key}>
                  <form
                    className={r.mend}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (mend.text.trim())
                        void run(async () => {
                          if (mend.text.trim() !== p[lang])
                            await ask('/profile', { key: p.key, text: mend.text });
                          setMend(null);
                        });
                    }}
                  >
                    <label className="hush" htmlFor={`m${p.key}`}>
                      {t('This line, in your words', 'Bu satır, senin sözünle')}
                    </label>
                    <textarea
                      id={`m${p.key}`}
                      autoFocus
                      rows={2}
                      maxLength={200}
                      value={mend.text}
                      onChange={(e) => setMend({ key: p.key, text: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setMend(null);
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }
                      }}
                    />
                    <div>
                      <button disabled={busy || !mend.text.trim()}>{t('Keep it', 'Kaydet')}</button>
                      <button type="button" onClick={() => setMend(null)}>
                        {t('Leave it as it was', 'Olduğu gibi kalsın')}
                      </button>
                      {p.edited && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await ask('/profile', { key: p.key, restore: true });
                              setMend(null);
                            })
                          }
                        >
                          {t('Back to the first wording', 'İlk haline dön')}
                        </button>
                      )}
                    </div>
                  </form>
                </li>
              ) : (
                <li key={p.key}>
                  <span>
                    {p[lang]}
                    <small>
                      {p.key.startsWith('own_') ? (
                        t('Your words', 'Senin sözün')
                      ) : p.evidence?.from === 'game' ? (
                        <Link href="/me">
                          {t(`From ${p.evidence.n} choices`, `${p.evidence.n} seçimden`)}
                        </Link>
                      ) : p.evidence?.from === 'words' ? (
                        <Link href="/me#said">
                          {t(
                            p.evidence.n === 1
                              ? 'From a line you wrote'
                              : `From ${p.evidence.n} lines you wrote`,
                            `Yazdığın ${p.evidence.n} satırdan`,
                          )}
                        </Link>
                      ) : p.evidence?.types?.length ? (
                        <Link href={`/app/record?type=${p.evidence.types.join(',')}`}>
                          {t(`From ${p.evidence.n} decisions`, `${p.evidence.n} karardan`)}
                        </Link>
                      ) : (
                        t(`From ${p.evidence?.n ?? 0} decisions`, `${p.evidence?.n ?? 0} karardan`)
                      )}
                      {p.edited ? t(', in your words', ', senin sözünle') : ''}
                    </small>
                  </span>
                  <span className={r.two}>
                    <button type="button" onClick={() => setMend({ key: p.key, text: p[lang] })}>
                      {t('Change', 'Değiştir')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => ask('/profile', { key: p.key, remove: true }))}
                    >
                      {t('Take out', 'Çıkar')}
                    </button>
                  </span>
                </li>
              ),
            )}
            {!x.profile.lines.length && (
              <li>
                <span>
                  {t(
                    'Nothing yet. Play a little, or work a few days.',
                    'Henüz yok. Biraz oyna ya da birkaç gün çalış.',
                  )}
                </span>
              </li>
            )}
          </ul>
          <form
            className={r.add}
            onSubmit={(e) => {
              e.preventDefault();
              if (line.trim())
                void run(async () => {
                  await ask('/profile', { text: line });
                  setLine('');
                });
            }}
          >
            <label className="hush" htmlFor="own">
              {t('Add a line', 'Bir satır ekle')}
            </label>
            <input
              id="own"
              value={line}
              onChange={(e) => setLine(e.target.value)}
              maxLength={200}
              placeholder={t('I never want to be asked on Fridays…', 'Cuma günleri hiç uğraşmak istemem…')}
            />
            <button disabled={busy || !line.trim()}>{t('Add', 'Ekle')}</button>
          </form>
          {x.profile.removed.length > 0 && (
            <button
              type="button"
              className="link"
              onClick={() =>
                run(async () => {
                  for (const k of x.profile.removed) await ask('/profile', { key: k, restore: true });
                })
              }
            >
              {t(
                `Bring back ${x.profile.removed.length} you took out`,
                `Çıkardığın ${x.profile.removed.length} satırı geri getir`,
              )}
            </button>
          )}
        </div>
      </section>

      <section className={r.set} id="apps">
        <div>
          <h2>{t('Apps that may ask about you', 'Seni sorabilen uygulamalar')}</h2>
          <p>
            {t(
              'They can ask, and read the summary above. None can approve anything.',
              'Sorabilir ve yukarıdaki özeti okuyabilirler. Hiçbiri bir şeye onay veremez.',
            )}
          </p>
        </div>
        <div>
          <ul>
            {x.connections.map((c) => (
              <li key={c.family}>
                <span>
                  {c.client_name}
                  <small>
                    {t('since', 'başlangıç')} {day(c.since, lang, x.user.tz)}
                    {c.used
                      ? ` · ${t('last asked', 'son soru')} ${when(c.used, x.now, lang, x.user.tz)}`
                      : ''}
                  </small>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => ask(`/connections/${c.family}`, undefined, 'DELETE'))}
                >
                  {t('End it', 'Bitir')}
                </button>
              </li>
            ))}
            {!x.connections.length && (
              <li>
                <span>{t('None.', 'Yok.')}</span>
                <Link href="/connect#chat">{t('How to add one', 'Nasıl eklenir')}</Link>
              </li>
            )}
          </ul>
        </div>
      </section>

      <section className={r.set} id="village">
        <div>
          <h2>{t('Your echo in the village', 'Köydeki yankın')}</h2>
          <p>{t('It can walk around there while you are out.', 'Sen dışarıdayken orada gezebilir.')}</p>
        </div>
        <div>
          <ul>
            {flip(
              'echo_out',
              t('My agents may send it for a walk', 'Ajanlarım onu gezmeye yollayabilir'),
              t(
                'When you ask for it. Leave the village open in a tab: what it has learned of you is in that browser and not with us.',
                'Sen istediğinde. Köyü bir sekmede açık bırak: seni öğrendiği her şey o tarayıcıda durur, bizde değil.',
              ),
            )}
            {x.walks.map((w) => {
              const met = w.seen?.met ?? [];
              const did = met.filter((m) => m.done).length;
              const held = met.filter((m) => !m.done && m.way).length;
              const story = w.seen?.story;
              const names = (of: { what: string }[]) => of.map((l) => l.what).join(', ');
              const of = (n: number, en: string, tr: string) => (n ? `, ${t(en, tr)}` : '');
              const lines = w.seen?.said.length ?? 0;
              const what = [
                story && t(`Walked ${story.metres} m.`, `${story.metres} m yürüdü.`),
                story?.went.length &&
                  t(`Stopped at: ${names(story.went)}.`, `Uğradığı yerler: ${names(story.went)}.`),
                story?.with.length && t(`With: ${names(story.with)}.`, `Yanındakiler: ${names(story.with)}.`),
                met.length
                  ? t(
                      `Met ${met.length} thing${met.length === 1 ? '' : 's'}`,
                      `${met.length} şeyle karşılaştı`,
                    ) +
                    of(did, `did something about ${did}`, `${did} tanesinde bir şey yaptı`) +
                    of(held, `held back at ${held}`, `${held} tanesinde geri durdu`) +
                    '.'
                  : !story && t('Met nothing.', 'Hiçbir şeyle karşılaşmadı.'),
                lines && t(`Said ${lines} line${lines === 1 ? '' : 's'}.`, `${lines} cümle söyledi.`),
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <li key={w.id}>
                  <span>
                    {w.place}, {day(w.since, lang, x.user.tz)}, {clock(w.since, lang, x.user.tz)}
                    <small>
                      {w.out
                        ? t(
                            `It is there now. Back by ${clock(w.until, lang, x.user.tz)} at the latest.`,
                            `Şu an orada. En geç ${clock(w.until, lang, x.user.tz)} gibi döner.`,
                          )
                        : !w.seen
                          ? t('What it did is kept in the village.', 'Ne yaptığı köyde duruyor.')
                          : what}
                    </small>
                  </span>
                  {w.out && <a href={w.watch}>{t('Watch it', 'İzle')}</a>}
                </li>
              );
            })}
            {x.walks.some((w) => !w.out) && (
              <li>
                <span>{t('These walks', 'Bu yürüyüşler')}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => ask('/walks', undefined, 'DELETE'))}
                >
                  {t('Forget them', 'Unut')}
                </button>
              </li>
            )}
          </ul>
          <ul style={{ marginTop: 22 }}>
            {flip(
              'shadow',
              t(
                'Ask whether my play says anything about my work',
                'Oyunum işim hakkında bir şey söylüyor mu, bakılsın',
              ),
              t(
                'Nobody knows if it does. With your yes, 64 numbers about how your echo plays leave your browser once a day, and a second guess is sealed beside each real one. Nobody is shown it, not even you, and nothing is done with it. Off deletes all of it.',
                'Kimse bilmiyor. Evet dersen yankının nasıl oynadığını anlatan 64 sayı günde bir tarayıcından çıkar, her gerçek tahminin yanına da ikinci bir tahmin mühürlenir. Onu kimse görmez, sen de görmezsin, onunla hiçbir şey yapılmaz. Kapatınca hepsi silinir.',
              ),
            )}
          </ul>
          <p className={r.say} style={{ marginTop: 22 }}>
            {t(
              'What it may do there it has earned there, and no agent can change that. Nothing it does there lets an agent do more here.',
              'Orada ne yapabileceğini orada kazandı, hiçbir ajan bunu değiştiremez. Orada yaptığı hiçbir şey de burada bir ajana daha fazla izin vermez.',
            )}
          </p>
        </div>
      </section>

      <section className={r.set} id="letters">
        <div>
          <h2>{t('Letters', 'Mektuplar')}</h2>
          {x.blankMail && (
            <p>
              {t(
                'On this computer letters are kept in the outbox, not sent.',
                'Bu bilgisayarda mektuplar gönderilmez, giden kutusunda durur.',
              )}{' '}
              <Link href="/outbox">{t('Open it', 'Aç')}</Link>
            </p>
          )}
        </div>
        <div>
          <ul>
            <li>
              <span>{t('Tell me what I nodded through', 'Neye baş salladığımı yaz')}</span>
              <select
                aria-label={t('Tell me what I nodded through', 'Neye baş salladığımı yaz')}
                value={set.digest ?? 'daily'}
                onChange={(e) => put({ digest: e.target.value })}
              >
                <option value="daily">{t('Each evening', 'Her akşam')}</option>
                <option value="weekly">{t('Once a week', 'Haftada bir')}</option>
                <option value="off">{t('Never', 'Hiç')}</option>
              </select>
            </li>
            {flip(
              'reminders',
              t('Remind me of the evening minute', 'Akşam dakikasını hatırlat'),
              t('Three scenes, about a minute.', 'Üç sahne, bir dakika kadar.'),
            )}
          </ul>
        </div>
      </section>

      <section className={r.set} id="pilot">
        <div>
          <h2>{t('A sealed pilot', 'Mühürlü pilot')}</h2>
          <p>{t('For an honest test of yourself.', 'Kendini dürüstçe sınamak için.')}</p>
        </div>
        <div>
          <ul>
            {flip(
              'pilot',
              t('Hide every score until I turn this off', 'Ben kapatana kadar bütün puanları gizle'),
              t(
                'Guesses are still sealed. You see no score and no offer, and Forenod answers nothing for you, so it can’t change how you answer.',
                'Tahminler yine mühürlenir. Puan ve teklif görmezsin, Forenod senin yerine cevap vermez; böylece cevaplarını değiştiremez.',
              ),
            )}
          </ul>
        </div>
      </section>

      <section className={r.set} id="signin">
        <div>
          <h2>{t('Signing in', 'Giriş')}</h2>
          <p>{x.user.email}</p>
        </div>
        <div>
          <ul>
            {x.passkeys.map((k) => (
              <li key={k.id}>
                <span>
                  {k.name ?? t('A passkey', 'Geçiş anahtarı')}
                  <small>
                    {t('added', 'eklendi')} {day(k.created_at, lang, x.user.tz)}
                  </small>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(() => ask(`/auth/passkey/${encodeURIComponent(k.id)}`, undefined, 'DELETE'))
                  }
                >
                  {t('Remove', 'Kaldır')}
                </button>
              </li>
            ))}
            <li>
              <span>
                {t('Sign in with this device next time', 'Sonraki sefer bu cihazla gir')}
                <small>{t('A fingerprint, a face or a PIN.', 'Parmak izi, yüz ya da PIN.')}</small>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const a = await ask('/auth/passkey/new', {});
                    const response = await startRegistration({ optionsJSON: a.options });
                    await ask('/auth/passkey/save', { challenge: a.challenge, response, name: thisDevice() });
                  })
                }
              >
                {t('Add a passkey', 'Anahtar ekle')}
              </button>
            </li>
            <li>
              <span>{t('On this browser', 'Bu tarayıcıda')}</span>
              <button
                type="button"
                onClick={() =>
                  run(async () => {
                    await ask('/auth/signout', {});
                    location.assign('/');
                  }, false)
                }
              >
                {t('Sign out', 'Çıkış yap')}
              </button>
            </li>
          </ul>
        </div>
      </section>

      <section className={r.set} id="leave">
        <div>
          <h2>{t('Leave', 'Ayrıl')}</h2>
          <p>
            {t(
              'The record is yours. Take it with you, or have all of it deleted.',
              'Kayıt senin. Yanında götür ya da tamamını sildir.',
            )}
          </p>
        </div>
        <div>
          <ul>
            <li>
              <span>{t('Export everything', 'Her şeyi dışa aktar')}</span>
              <a href="/v1/record/export" download>
                {t('Download', 'İndir')}
              </a>
            </li>
            <li>
              <span>{t('Plan and payments', 'Plan ve ödemeler')}</span>
              <Link href="/app/billing">{t('Open', 'Aç')}</Link>
            </li>
            <li>
              <span>{t('Team', 'Takım')}</span>
              <Link href="/app/team">{t('Open', 'Aç')}</Link>
            </li>
            <li>
              <span>{t('Your echo at work', 'Yankın takımda')}</span>
              <Link href="/app/echo">{t('Open', 'Aç')}</Link>
            </li>
          </ul>
          <form
            className={r.add}
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await ask('/me', { sure: 'delete everything' }, 'DELETE');
                location.assign('/?gone');
              }, false);
            }}
          >
            <label className="hush" htmlFor="sure">
              {t('Type: delete everything', 'Şunu yaz: her şeyi sil')}
            </label>
            <input
              id="sure"
              value={sure}
              onChange={(e) => setSure(e.target.value)}
              autoComplete="off"
              placeholder={t('Type “delete everything”', '“her şeyi sil” yaz')}
            />
            <button
              disabled={
                busy || sure.trim().toLocaleLowerCase(lang) !== t('delete everything', 'her şeyi sil')
              }
            >
              {t('Delete', 'Sil')}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
