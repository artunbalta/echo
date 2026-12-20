import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ctx } from '@forenod/api';
import { readRequest, type Asked } from '@forenod/mcp';
import { here } from '@/server/lang';
import { me, Paper } from '@/components/Site';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';

export const metadata: Metadata = {
  title: 'Allow an app',
  robots: { index: false },
  referrer: 'same-origin',
};
const CAN = {
  'profile:read': [
    'Read a few lines about how you decide and how you write. They stand on your page, and you can change each one',
    'Nasıl karar verdiğini ve nasıl yazdığını anlatan birkaç satırı okur. Onlar senin sayfanda durur, her birini değiştirebilirsin',
  ],
  check: [
    'Ask whether you would approve something or which way you would go, and leave a question for you',
    'Bir şeye evet der miydin, hangi yolu seçerdin diye sorar, sana soru bırakır',
  ],
  'outcome:write': [
    'Say how something it asked about turned out',
    'Sorduğu bir işin nasıl sonuçlandığını bildirir',
  ],
  echo: [
    'Send your echo into the village, call it back and hear what it did there. Only once you have switched that on yourself',
    'Yankını köye yollar, geri çağırır, orada ne yaptığını öğrenir. Ancak sen bunu kendin açtıysan',
  ],
} as const;
/** An app asks to read a little. The person sees what it will get and what it will never get. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ lang, t }, raw, who] = [await here(), await searchParams, await me()];
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(raw))
    for (const x of Array.isArray(v) ? v : [v]) if (x !== undefined) q.append(k, x);
  const request = q.toString();
  let a: Asked;
  try {
    a = await readRequest(await ctx(), q);
  } catch (e: any) {
    if (e?.url) redirect(e.url);
    return (
      <Paper>
        <div className={p.main} style={{ width: '100%' }}>
          <h1>{t('This app can’t be connected.', 'Bu uygulama bağlanamaz.')}</h1>
          <p className={p.lead}>
            {e?.status
              ? e.message
              : t(
                  'It did not say who it is in a way we could check.',
                  'Kim olduğunu denetleyebileceğimiz bir biçimde söylemedi.',
                )}
          </p>
        </div>
      </Paper>
    );
  }
  if (!who.user) redirect(`/signin?next=${encodeURIComponent(`/oauth/authorize?${request}`)}`);
  const name = a.client.name;
  const i = lang === 'tr' ? 1 : 0;
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1 style={{ overflowWrap: 'anywhere' }}>
            {t(`Let ${name} ask about you?`, `${name} seni sorabilsin mi?`)}
          </h1>
          <p className={p.lead}>
            {a.to === 'this computer'
              ? t(
                  'The answer goes to a program on this computer.',
                  'Cevap bu bilgisayardaki bir programa gider.',
                )
              : t(`The answer goes to ${a.to}.`, `Cevap ${a.to} adresine gider.`)}
          </p>
          <p className={p.note} style={{ marginTop: 18 }}>
            {t('Signed in as ', 'Giriş yapan: ')}
            {who.user.email}
          </p>
        </div>
        <form method="post" action="/oauth/decision">
          <input type="hidden" name="request" value={request} />
          <div className={p.rows}>
            {a.scopes.map((s) => (
              <label key={s} style={{ cursor: 'pointer' }}>
                <span>{CAN[s][i]}</span>
                <input type="checkbox" name="scope" value={s} defaultChecked className="tick" />
              </label>
            ))}
          </div>
          <p className={p.note} style={{ marginTop: 18 }}>
            {t(
              'It never sees your record, your code or the rest of what you answered, and it can’t approve anything or change what your agents may do. You can end this at any time in Settings.',
              'Kaydını, kodunu ve cevaplarının gerisini asla görmez; hiçbir şeye onay veremez, ajanlarının neye izni olduğunu değiştiremez. İstediğin an Ayarlar’dan bitirebilirsin.',
            )}
          </p>
          <div className={p.actions}>
            <button className="btn" name="answer" value="yes">
              {t('Allow', 'İzin ver')} <Right />
            </button>
            <button className="link" name="answer" value="no">
              {t('Don’t', 'Verme')}
            </button>
          </div>
        </form>
      </div>
    </Paper>
  );
}
