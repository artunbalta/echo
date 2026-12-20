'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { agentName, nameOf, wantsTo } from '@/lib/work';
import { Right } from '@/components/landing/Past';
import s from './App.module.css';

export interface OfferRow {
  id: string;
  type: string;
  agent: string;
  level: 'act_and_tell' | 'act_quietly';
  rehearsal: boolean;
  evidence: { n?: number; yes?: number; days?: number; right?: number; of?: number; from?: string };
  repos?: { id: string; n: number; name: string | null }[];
}
export const title = (o: OfferRow, lang: Lang): string => {
  const en = wantsTo(o.type, 'en'),
    tr = nameOf(o.type, 'tr');
  return o.level === 'act_quietly'
    ? lang === 'tr'
      ? `${tr}: artık haber vermesin mi?`
      : `${en.charAt(0).toUpperCase()}${en.slice(1)} without telling you?`
    : lang === 'tr'
      ? `${tr}: sormadan yapsın mı?`
      : `${en.charAt(0).toUpperCase()}${en.slice(1)} without asking?`;
};
/** Some kinds run code, and whatever is in that code goes along with the kind. */
const inside = (type: string): [string, string] | null =>
  type === 'shell.test'
    ? [
        'Tests are code, and your agent may have just written them. Handing this over hands over whatever they do.',
        'Testler de koddur ve belki az önce ajanın yazdı. Bunu devredince, içlerinde ne varsa onu da devretmiş olursun.',
      ]
    : type === 'shell.install_deps'
      ? [
          'An install runs code other people wrote. Handing this over hands that over too.',
          'Kurulum, başkalarının yazdığı kodu çalıştırır. Bunu devredince onu da devretmiş olursun.',
        ]
      : /^shell\.(build|run_script)$/.test(type)
        ? [
            'This runs code from your project, and your agent may have just written it. Handing this over hands over whatever it does.',
            'Bu iş projendeki kodu çalıştırır ve o kodu belki az önce ajanın yazdı. Bunu devredince, içinde ne varsa onu da devretmiş olursun.',
          ]
        : null;
/** The one place where something is handed over. It takes a press here, by somebody who signed in a moment ago. */
export default function Offer({
  o,
  lang,
  fresh,
  big,
}: {
  o: OfferRow;
  lang: Lang;
  fresh: boolean;
  big?: boolean;
}) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const [done, setDone] = useState<'yes' | 'later' | 'never' | null>(null);
  const e = o.evidence;
  const right = e.right ?? 0,
    of = e.of ?? 0;
  const [where, setWhere] = useState('all');
  const [until, setUntil] = useState(0);
  const repos = o.repos ?? [];
  const act = async (what: 'accept' | 'decline', never = false) => {
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      await ask(
        `/offers/${o.id}/${what}`,
        what === 'accept'
          ? {
              ...(where === 'all' ? {} : { repos: where === 'seen' ? repos.map((r) => r.id) : [where] }),
              ...(until ? { days: until } : {}),
            }
          : never
            ? { never }
            : {},
      );
      setDone(what === 'accept' ? 'yes' : never ? 'never' : 'later');
      setTimeout(() => router.refresh(), 1800);
    } catch (x: any) {
      if (x.code === 'sign_in_again' || x.code === 'sign_in')
        return location.assign(`/signin?why=again&next=${encodeURIComponent(`/app/offers/${o.id}`)}`);
      if (x.code === 'plan') return location.assign('/pricing?why=plan');
      setBad(oops(x.code, lang, x.message));
    } finally {
      setBusy(false);
    }
  };
  const H = big ? 'h1' : 'h3';
  if (done) {
    const [h, w] =
      done === 'yes'
        ? [
            t('Then I’ll nod for you.', 'O zaman senin yerine baş sallarım.'),
            t(
              'It starts within a minute. Each time, you’ll see it here.',
              'Bir dakika içinde başlar. Her seferinde burada görürsün.',
            ),
          ]
        : done === 'never'
          ? [
              t('I won’t bring it up again.', 'Bir daha açmam.'),
              t('You can change that in Settings.', 'Bunu Ayarlar’dan değiştirebilirsin.'),
            ]
          : [
              t('Then I keep asking.', 'O zaman sormaya devam.'),
              t(
                'I’ll bring it up again when there is more to show.',
                'Gösterecek daha çok şey olunca yine sorarım.',
              ),
            ];
    return (
      <div className={s.offer} role="status">
        <div className="rise">
          <h3>{h}</h3>
          <p>{w}</p>
        </div>
      </div>
    );
  }
  return (
    <div className={s.offer} data-offer={o.type}>
      <div>
        <small>
          {agentName(o.agent)}
          {o.rehearsal ? t(' · practice folder only', ' · yalnız prova klasöründe') : ''}
        </small>
        <H style={big ? { fontSize: 'clamp(40px, 5vw, 76px)' } : undefined}>{title(o, lang)}</H>
        <p>
          {o.level === 'act_quietly'
            ? t(
                `It has done this ${e.n ?? ''} times on its own without one you called wrong. I’d stop telling you each time. It still shows in your record.`,
                `Bunu ${e.n ?? ''} kez kendi yaptı, hiçbirine yanlış demedin. Her seferinde haber vermeyi bırakırım. Kaydında yine görünür.`,
              )
            : e.from
              ? t(
                  `You allowed this in ${agentName(e.from)}, and in ${agentName(o.agent)} you said yes ${e.yes ?? e.n} of ${e.n} times. I’d let ${agentName(o.agent)} do it on its own too, and list every time it does. If one is ever wrong, I go back to asking.`,
                  `Buna ${agentName(e.from)} için izin verdin. ${agentName(o.agent)} içinde de ${e.n} sorunun ${e.yes ?? e.n} tanesine evet dedin. O da kendi yapsın, ben her seferini listeleyeyim. Bir kez bile yanlış olursa sormaya geri dönerim.`,
                )
              : t(
                  `You approved ${e.yes ?? e.n} of ${e.n} over ${e.days} day${e.days === 1 ? '' : 's'}. ${of ? `I predicted ${right} of ${of === e.n ? 'them' : `the ${of} I sealed`}. ` : ''}I’d let your agent do this on its own and list every time it does. If one is ever wrong, I go back to asking.`,
                  `${e.days} günde ${e.n} sorunun ${e.yes ?? e.n} tanesine evet dedin. ${of ? `${of === e.n ? '' : `Mühürlediğim ${of} tanesinden `}${right} tanesini bildim. ` : ''}Ajanın bunu kendi yapsın, ben her seferini listeleyeyim. Bir kez bile yanlış olursa sormaya geri dönerim.`,
                )}
        </p>
        {inside(o.type) && (
          <p>
            <small>{t(...inside(o.type)!)}</small>
          </p>
        )}
        <p>
          <small>
            {t(
              'A package, script or command I have not seen in that project, or one that changed, is still asked. Forenod decides like you would. It doesn’t make anything safer than your own yes.',
              'O projede görmediğim ya da değişmiş bir paket, betik ya da komut yine sorulur. Forenod senin gibi karar verir. Hiçbir şeyi senin evet’inden daha güvenli yapmaz.',
            )}
          </small>
        </p>
        {o.level === 'act_and_tell' && !o.rehearsal && (
          <div className={s.terms}>
            {repos.length > 0 && (
              <label>
                <span>{t('Where', 'Nerede')}</span>
                <select
                  value={where}
                  disabled={busy}
                  onChange={(x) => setWhere(x.target.value)}
                  data-where=""
                >
                  <option value="all">{t('In every project', 'Bütün projelerde')}</option>
                  {(repos.length > 1 || !repos[0]!.name) && (
                    <option value="seen">
                      {repos.length > 1
                        ? t(
                            `Only in the ${repos.length} I know from this`,
                            `Yalnız bunu gördüğüm ${repos.length} projede`,
                          )
                        : t('Only in the one I know from this', 'Yalnız bunu gördüğüm projede')}
                    </option>
                  )}
                  {repos
                    .filter((r) => r.name)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {t(`Only in ${r.name}`, `Yalnız ${r.name}`)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              <span>{t('Until', 'Ne zamana kadar')}</span>
              <select
                value={until}
                disabled={busy}
                onChange={(x) => setUntil(Number(x.target.value))}
                data-until=""
              >
                <option value={0}>{t('I take it back', 'Ben geri alana kadar')}</option>
                {[7, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    {n === 7 ? t('A week from now', 'Bir hafta') : t(`${n} days from now`, `${n} gün`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {bad && <p role="alert">{bad}</p>}
      </div>
      <div className={s.choices}>
        <button type="button" disabled={busy} onClick={() => act('accept')} data-accept="">
          {o.level === 'act_quietly'
            ? t('Allow, quietly', 'İzin ver, sessizce')
            : t('Allow, and tell me', 'İzin ver, bana da söyle')}{' '}
          <Right />
        </button>
        <button type="button" disabled={busy} onClick={() => act('decline')}>
          {t('Not yet', 'Şimdi değil')} <Right />
        </button>
        <button type="button" disabled={busy} onClick={() => act('decline', true)}>
          {t('Never offer this', 'Bunu bir daha önerme')} <Right />
        </button>
      </div>
      {!fresh && (
        <small style={{ gridColumn: '1 / -1' }}>
          {t('You’ll be asked to sign in once more first.', 'Önce bir kez daha giriş yapman istenecek.')}
        </small>
      )}
    </div>
  );
}
