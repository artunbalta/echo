'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MOST, UNPAID } from '@forenod/api/prices.ts';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { day, levelText, nameOf, outcomeText, when } from '@/lib/work';
import { Right } from '@/components/landing/Past';
import { Copy } from '@/components/Copy';
import p from '@/components/Paper.module.css';
import r from '@/components/app/Settings.module.css';
import s from './Money.module.css';

const here = (path: string) => `/signin?why=again&next=${encodeURIComponent(path)}`;
export function Found({ lang, domain }: { lang: Lang; domain: string | null }) {
  const t = sayIn(lang);
  const router = useRouter();
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const go = async (path: string, body: unknown) => {
    setBusy(true);
    setBad('');
    try {
      await ask(path, body);
      router.refresh();
    } catch (e: any) {
      if (e.code === 'sign_in_again') return location.assign(here('/app/team'));
      setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) void go('/team', { name, ...(open && domain ? { domain } : {}) });
      }}
    >
      <label className={p.field}>
        <span>{t('What is the team called?', 'Takımın adı ne?')}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      </label>
      {domain && (
        <label
          className={p.field}
          style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 18, fontSize: 16 }}
        >
          <input
            type="checkbox"
            className="tick"
            style={{ width: 26, minHeight: 26 }}
            checked={open}
            onChange={() => setOpen(!open)}
          />
          {t(
            `Anyone at ${domain} may join by themselves`,
            `${domain} adresi olan herkes kendisi katılabilir`,
          )}
        </label>
      )}
      <div className={p.actions}>
        <button className="btn" disabled={busy || !name.trim()}>
          {t('Make the team', 'Takımı kur')} <Right />
        </button>
        {domain && (
          <button type="button" className="link" disabled={busy} onClick={() => go('/team/join', {})}>
            {t('My team is already here', 'Takımım zaten burada')}
          </button>
        )}
      </div>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </form>
  );
}
export function Join({ lang, token, team }: { lang: Lang; token: string; team: string }) {
  const t = sayIn(lang);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  return (
    <div>
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setBad('');
          try {
            await ask('/team/join', { token });
            location.assign('/app/team');
          } catch (e: any) {
            setBusy(false);
            setBad(oops(e.code, lang, e.message));
          }
        }}
      >
        {t(`Join ${team}`, `${team} takımına katıl`)} <Right />
      </button>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
interface View {
  owner: string;
  id: string;
  name: string;
  domain: string | null;
  role: string;
  policy: { types?: string[]; never?: string[]; shadowOnly?: boolean; noQuiet?: boolean };
  members: {
    user_id: string;
    role: string;
    name: string | null;
    email?: string;
    joined_at: string;
    shares: boolean;
  }[];
  plan: any;
  stats: any;
  grants: any[];
  log: any[];
  invites: { email: string; role: string }[];
  looked: { at: string; name: string | null; email: string | null }[];
  echoes: {
    all: {
      user: string;
      handle: string;
      name: string;
      everyone: boolean;
      people: number;
      paused: boolean;
      quiet_until: string | null;
    }[];
    mine: {
      handle: string;
      name: string;
      projects: string[] | null;
      paused: boolean;
      quiet_until: string | null;
    }[];
  };
}
interface Row {
  at: string;
  agent: string;
  type: string;
  status: string;
  outcome: string | null;
  guess: string | null;
  right: boolean | null;
  auto: boolean;
}
const ACT: Record<string, [string, string]> = {
  'team.created': ['made the team', 'takımı kurdu'],
  'team.invited': ['invited people', 'birilerini davet etti'],
  'trial.begun': ['began the thirty days', 'otuz günlük denemeyi başlattı'],
  'policy.changed': ['changed the rules', 'kuralları değiştirdi'],
  'member.removed': ['removed someone', 'birini çıkardı'],
  'role.admin': ['made somebody an admin', 'birini yönetici yaptı'],
  'role.member': ['made somebody a member again', 'birini yeniden üye yaptı'],
  'owner.changed': ['handed the team over', 'takımı devretti'],
  'member.read': ['looked at a shared record', 'paylaşılan bir kayda baktı'],
};
export default function Team({
  lang,
  v,
  mine,
  tz,
  now,
  types,
}: {
  lang: Lang;
  v: View;
  mine: string;
  tz: string;
  now: string;
  types: { type: string; en: string; tr: string }[];
}) {
  const t = sayIn(lang);
  const i = lang === 'tr' ? 1 : 0;
  const router = useRouter();
  const admin = v.role === 'admin';
  const [pol, setPol] = useState(v.policy ?? {});
  const [emails, setEmails] = useState('');
  const [links, setLinks] = useState<string[]>([]);
  const [sent, setSent] = useState(0);
  const [will, setWill] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const me = v.members.find((m) => m.user_id === mine);
  const [give, setGive] = useState('');
  const [seen, setSeen] = useState<{ id: string; rows: Row[] } | null>(null);
  const look = async (id: string) => {
    if (seen?.id === id) return setSeen(null);
    setBad('');
    try {
      setSeen({ id, rows: (await ask(`/team/members/${id}/decisions`)).decisions });
    } catch (e: any) {
      setBad(oops(e.code, lang, e.message));
    }
  };
  const run = async (f: () => Promise<unknown>) => {
    setBad('');
    setBusy(true);
    try {
      await f();
      router.refresh();
    } catch (e: any) {
      if (e.code === 'sign_in_again') return location.assign(here('/app/team'));
      setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  const put = (q: View['policy']) => {
    const was = pol;
    setPol(q);
    void run(async () => {
      try {
        await ask('/team/policy', q, 'PUT');
      } catch (e) {
        setPol(was);
        throw e;
      }
    });
  };
  const may = (k: string) => !pol.never?.includes(k) && (!pol.types || pol.types.includes(k));
  const own = v.echoes.all.find((e) => e.user === mine);
  const first = v.echoes.mine.find((e) => !e.paused);
  const doing = (e: { paused: boolean; quiet_until: string | null }): string =>
    e.paused
      ? t('Resting', 'Dinleniyor')
      : e.quiet_until
        ? t(
            `Keeps score until ${day(e.quiet_until, 'en', tz)}`,
            `${day(e.quiet_until, 'tr', tz)} gününe kadar puan tutuyor`,
          )
        : t('Answers', 'Cevap veriyor');
  const size = v.plan.size as number | null;
  const all = v.members.length + v.invites.length;
  const left = (size ? MOST : UNPAID) - all;
  const over = size ? v.members.length - size : 0;
  const flip = (on: string, sub: string, val: boolean, go: () => void) => (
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
        checked={val}
        disabled={busy}
        onChange={go}
      />
    </li>
  );
  return (
    <div>
      {bad && (
        <p role="alert" className={p.bad} style={{ margin: '0 0 24px' }}>
          {bad}
        </p>
      )}
      <section className={r.set}>
        <div>
          <h2>{t('People', 'Kişiler')}</h2>
          <p>
            {admin
              ? size
                ? t(
                    `${v.members.length} ${v.members.length === 1 ? 'person' : 'people'}. Your size is for up to ${size}.`,
                    `${v.members.length} kişi. Büyüklüğün ${size} kişiye kadar.`,
                  )
                : t(
                    `${v.members.length} of the ${UNPAID} a team can be without a plan.`,
                    `Plansız bir takım ${UNPAID} kişi olabilir, ${v.members.length} kişi var.`,
                  )
              : t('Who is in the team.', 'Takımda kimler var.')}
          </p>
        </div>
        <div>
          <ul className={s.people}>
            {v.members.map((m) => (
              <li key={m.user_id}>
                <span>
                  {m.name ?? m.email?.split('@')[0]}
                  {m.user_id === mine ? t(' (you)', ' (sen)') : ''}
                  <small>
                    {m.user_id === v.owner
                      ? t('Owner', 'Sahibi')
                      : m.role === 'admin'
                        ? t('Admin', 'Yönetici')
                        : t('Member', 'Üye')}
                    {m.email ? ` · ${m.email}` : ''}
                    {m.shares ? t(' · shares their record', ' · kaydını paylaşıyor') : ''}
                  </small>
                </span>
                {admin && m.user_id !== mine && (
                  <span className={s.acts}>
                    {m.shares && (
                      <button
                        type="button"
                        aria-expanded={seen?.id === m.user_id}
                        onClick={() => look(m.user_id)}
                      >
                        {seen?.id === m.user_id ? t('Close', 'Kapat') : t('See decisions', 'Kararları gör')}
                      </button>
                    )}
                    {m.user_id !== v.owner && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          run(() =>
                            ask(
                              `/team/members/${m.user_id}`,
                              { role: m.role === 'admin' ? 'member' : 'admin' },
                              'PATCH',
                            ),
                          )
                        }
                      >
                        {m.role === 'admin' ? t('Make member', 'Üye yap') : t('Make admin', 'Yönetici yap')}
                      </button>
                    )}
                    {mine === v.owner &&
                      m.role === 'admin' &&
                      (give === m.user_id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setGive('');
                            void run(() => ask(`/team/members/${m.user_id}`, { owner: true }, 'PATCH'));
                          }}
                        >
                          {t('Yes, it’s theirs', 'Evet, artık onun')}
                        </button>
                      ) : (
                        <button type="button" disabled={busy} onClick={() => setGive(m.user_id)}>
                          {t('Hand the team over', 'Takımı devret')}
                        </button>
                      ))}
                    {m.user_id !== v.owner && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => ask(`/team/members/${m.user_id}`, undefined, 'DELETE'))}
                      >
                        {t('Remove', 'Çıkar')}
                      </button>
                    )}
                  </span>
                )}
                {m.user_id !== v.owner && m.user_id === mine && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => ask(`/team/members/${m.user_id}`, undefined, 'DELETE'))}
                  >
                    {t('Leave', 'Ayrıl')}
                  </button>
                )}
                {seen?.id === m.user_id && (
                  <ol className={`${s.shared} rise`}>
                    {seen.rows.map((d, k) => (
                      <li key={k}>
                        <time dateTime={d.at}>{when(d.at, now, lang, tz)}</time>
                        <span>{nameOf(d.type, lang)}</span>
                        <span>
                          {d.auto ? (
                            t('Nodded for them', 'Yerine baş sallandı')
                          ) : d.right === false ? (
                            <i>
                              {d.guess === 'approve'
                                ? t('Guessed yes', 'Evet denmişti')
                                : t('Guessed no', 'Hayır denmişti')}
                            </i>
                          ) : d.guess ? (
                            d.guess === 'approve' ? (
                              t('Guessed yes', 'Evet denmişti')
                            ) : (
                              t('Guessed no', 'Hayır denmişti')
                            )
                          ) : (
                            ''
                          )}
                        </span>
                        <span>{d.auto ? '' : outcomeText(d.outcome, lang)}</span>
                      </li>
                    ))}
                    {!seen.rows.length && (
                      <li>
                        <span>{t('Nothing yet.', 'Henüz bir şey yok.')}</span>
                      </li>
                    )}
                  </ol>
                )}
              </li>
            ))}
            {v.invites.map((m) => (
              <li key={m.email}>
                <span>
                  {m.email}
                  <small>{t('Invited', 'Davet edildi')}</small>
                </span>
              </li>
            ))}
          </ul>
          {admin && over > 0 && (
            <p className={p.note} style={{ marginTop: 16 }} role="status">
              {t(
                `You are ${over} over. Nobody is cut off.`,
                `${over} kişi fazlasınız. Kimse dışarıda kalmaz.`,
              )}{' '}
              <Link href="/app/billing#sizes">{t('Take the next size', 'Sonraki büyüklüğü al')}</Link>
            </p>
          )}
          {admin &&
            (left > 0 ? (
              <form
                className={r.add}
                onSubmit={(e) => {
                  e.preventDefault();
                  const list = emails.split(/[\s,;]+/).filter(Boolean);
                  if (list.length)
                    void run(async () => {
                      const x = await ask('/team/invites', { emails: list });
                      setLinks(x.links ?? []);
                      setSent(x.sent);
                      setWill(x.over);
                      setEmails('');
                    });
                }}
              >
                <label className="hush" htmlFor="emails">
                  {t('Email addresses', 'E-posta adresleri')}
                </label>
                <input
                  id="emails"
                  value={emails}
                  onChange={(e) => setEmails(e.target.value)}
                  placeholder={t(`Email addresses, up to ${left}`, `E-posta adresleri, en çok ${left}`)}
                />
                <button disabled={busy || !emails.trim()}>{t('Invite', 'Davet et')}</button>
              </form>
            ) : (
              <p className={p.note} style={{ marginTop: 16 }}>
                {size
                  ? t(
                      `A team is up to ${MOST} people here. For more, write to us.`,
                      `Burada bir takım en çok ${MOST} kişidir. Daha fazlası için bize yaz.`,
                    )
                  : t(`That is all ${UNPAID} without a plan.`, `Plansız ${UNPAID} kişi bu kadar.`)}{' '}
                {!size && <Link href="/app/billing#sizes">{t('Take a size', 'Bir büyüklük seç')}</Link>}
              </p>
            ))}
          {sent > 0 && (
            <div className={s.links} role="status">
              <p className={p.note}>
                {links.length
                  ? t(
                      'No mail service here, so these are for you to pass on:',
                      'Burada posta servisi yok, bunları sen ilet:',
                    )
                  : t(`${sent} sent.`, `${sent} davet gitti.`)}
                {will > 0 &&
                  t(
                    ` When they are all in you are ${will} over your size. Nobody is cut off for it.`,
                    ` Hepsi katılınca büyüklüğünden ${will} kişi fazla olursunuz. Bunun için kimse dışarıda kalmaz.`,
                  )}
              </p>
              {links.map((l) => (
                <code key={l} style={{ overflowWrap: 'anywhere' }}>
                  {l}
                </code>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className={r.set} id="echoes">
        <div>
          <h2>{t('Lent echoes', 'Ödünç verilen yankılar')}</h2>
          <p>
            {t(
              'Which way would they go? Your agents can ask, before the code is written.',
              'Onlar hangisini seçerdi? Ajanların, kod yazılmadan önce sorabilir.',
            )}
          </p>
        </div>
        <div>
          <ul>
            {v.echoes.all
              .filter((e) => e.user !== mine)
              .map((e) => (
                <li key={e.handle}>
                  <span>
                    {e.name}
                    <small>
                      {`@${e.handle}, `}
                      {e.everyone
                        ? t('for the whole team', 'bütün takım için')
                        : t(
                            e.people === 1 ? 'for one person' : `for ${e.people} people`,
                            `${e.people} kişi için`,
                          )}
                    </small>
                  </span>
                  <span>{doing(e)}</span>
                </li>
              ))}
            {v.echoes.mine
              .filter((e) => !v.echoes.all.some((x) => x.handle === e.handle))
              .map((e) => (
                <li key={e.handle}>
                  <span>
                    {e.name}
                    <small>
                      {`@${e.handle}, `}
                      {e.projects
                        ? t(`for ${e.projects.join(', ')}`, `${e.projects.join(', ')} için`)
                        : t('lent to you', 'sana ödünç verildi')}
                    </small>
                  </span>
                  <span>{doing(e)}</span>
                </li>
              ))}
            <li>
              <span>
                {own ? t('Yours', 'Seninki') : t('Yours isn’t lent', 'Seninki ödünç verilmedi')}
                <small>
                  {own
                    ? own.everyone
                      ? t(`@${own.handle}, for the whole team`, `@${own.handle}, bütün takım için`)
                      : t(
                          own.people === 1
                            ? `@${own.handle}, for one person`
                            : `@${own.handle}, for ${own.people} people`,
                          `@${own.handle}, ${own.people} kişi için`,
                        )
                    : t('Only you can lend it.', 'Onu yalnız sen ödünç verebilirsin.')}
                </small>
              </span>
              <Link href="/app/echo">{own ? t('Look after it', 'Yönet') : t('Lend it', 'Ödünç ver')}</Link>
            </li>
            {(v.echoes.all.length > 0 || v.echoes.mine.length > 0) && (
              <li>
                <span>
                  {t('The Friday page', 'Cuma sayfası')}
                  <small>
                    {t(
                      'How much they were asked, and how often they were right',
                      'Ne kadar soruldu, ne sıklıkta bildiler',
                    )}
                  </small>
                </span>
                <Link href="/app/team/friday">{t('Open', 'Aç')}</Link>
              </li>
            )}
          </ul>
          {first && (
            <div style={{ marginTop: 24 }}>
              <p className={p.note} style={{ marginBottom: 10 }}>
                {t(
                  'Put this in the project’s CLAUDE.md or AGENTS.md, and your agents will ask by themselves:',
                  'Bunu projenin CLAUDE.md ya da AGENTS.md dosyasına koy, ajanların kendiliğinden sorar:',
                )}
              </p>
              <Copy
                lang={lang}
                quiet
                text={`When a choice in this project could go two ways and a reviewer would have an opinion, ask forenod_decide with as: "${first.handle}" before you write the code. If it says wait, do not guess for them.`}
              />
            </div>
          )}
        </div>
      </section>

      {admin && (
        <section className={r.set}>
          <div>
            <h2>{t('The team’s month', 'Takımın ayı')}</h2>
            <p>
              {t(
                'Totals only. One person’s decisions are theirs.',
                'Yalnız toplamlar. Kişinin kararları kendinindir.',
              )}
            </p>
          </div>
          <div>
            <ul>
              {v.stats.hidden ? (
                <li>
                  <span>
                    {t(
                      'Totals appear when three people have worked here.',
                      'Toplamlar, burada üç kişi çalışınca görünür.',
                    )}
                    <small>{t(`${v.stats.active} so far`, `Şu ana kadar ${v.stats.active}`)}</small>
                  </span>
                </li>
              ) : (
                <>
                  <li>
                    <span>{t('Decisions', 'Kararlar')}</span>
                    <b className="num">{v.stats.decisions}</b>
                  </li>
                  <li>
                    <span>
                      {t('Guessed right', 'Doğru bilinen')}
                      <small>{t('Against a simple rule', 'Basit bir kurala karşı')}</small>
                    </span>
                    <b className="num">
                      {v.stats.accuracy === null
                        ? '–'
                        : `${(v.stats.accuracy * 100).toFixed(0)}% / ${(v.stats.baseline * 100).toFixed(0)}%`}
                    </b>
                  </li>
                  <li>
                    <span>{t('Nobody had to be asked', 'Kimseye sorulmadı')}</span>
                    <b className="num">{v.stats.saved}</b>
                  </li>
                </>
              )}
            </ul>
          </div>
        </section>
      )}

      {admin && (
        <section className={r.set}>
          <div>
            <h2>{t('The team’s rules', 'Takımın kuralları')}</h2>
            <p>
              {t(
                'They hold for everybody here, above their own settings.',
                'Buradaki herkes için geçerli, kendi ayarlarından önce gelir.',
              )}
            </p>
          </div>
          <div>
            <ul>
              {flip(
                t('Only watch', 'Yalnız izle'),
                t('Nothing is ever done without asking.', 'Hiçbir şey sormadan yapılmaz.'),
                !!pol.shadowOnly,
                () => put({ ...pol, shadowOnly: !pol.shadowOnly }),
              )}
              {flip(
                t('Always tell', 'Hep söyle'),
                t(
                  'Nobody can have things done without a word.',
                  'Kimse haber verilmeden bir şey yaptıramaz.',
                ),
                !!pol.noQuiet,
                () => put({ ...pol, noQuiet: !pol.noQuiet }),
              )}
            </ul>
            <details style={{ marginTop: 20 }}>
              <summary className="link" style={{ cursor: 'pointer' }}>
                {t('What may be handed over', 'Neler devredilebilir')}
              </summary>
              <div className={s.ticks} style={{ marginTop: 12 }}>
                {types.map((x) => (
                  <label key={x.type}>
                    {x[lang]}
                    <input
                      type="checkbox"
                      className="tick"
                      checked={may(x.type)}
                      disabled={busy}
                      onChange={() => {
                        const never = new Set(pol.never ?? []);
                        if (may(x.type)) never.add(x.type);
                        else never.delete(x.type);
                        const { types: _, ...rest } = pol;
                        put({ ...rest, never: [...never] });
                      }}
                    />
                  </label>
                ))}
              </div>
            </details>
          </div>
        </section>
      )}

      {me && !admin && (
        <section className={r.set}>
          <div>
            <h2>{t('Your record', 'Senin kaydın')}</h2>
          </div>
          <div>
            <ul>
              {flip(
                t('Let admins see my decisions', 'Yöneticiler kararlarımı görsün'),
                t(
                  'The kind and how it went, never the command. Off unless you turn it on.',
                  'Türünü ve sonucunu, komutu asla. Sen açmadıkça kapalı.',
                ),
                me.shares,
                () => run(() => ask('/team/shares', { on: !me.shares })),
              )}
              {v.looked.map((l, k) => (
                <li key={k}>
                  <span>
                    {l.name ?? l.email?.split('@')[0] ?? '–'} {t('looked at your record', 'kaydına baktı')}
                  </span>
                  <span>{day(l.at, lang, tz)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {admin && (
        <section className={r.set}>
          <div>
            <h2>{t('Handed over', 'Devredilenler')}</h2>
            <p>{t('By whom, and when.', 'Kim, ne zaman.')}</p>
          </div>
          <div>
            <ul>
              {v.grants.map((g, k) => (
                <li key={k}>
                  <span>
                    {nameOf(g.type, lang)}
                    <small>
                      {g.name ?? g.email?.split('@')[0]} · {day(g.created_at, lang, tz)}
                      {g.ended_at ? ` · ${t('ended', 'bitti')} ${day(g.ended_at, lang, tz)}` : ''}
                    </small>
                  </span>
                  <span>
                    {g.status === 'active'
                      ? levelText(g.level, lang)
                      : g.status === 'paused'
                        ? t('Paused', 'Durduruldu')
                        : t('Ended', 'Bitti')}
                  </span>
                </li>
              ))}
              {!v.grants.length && (
                <li>
                  <span>{t('Nothing has been handed over yet.', 'Henüz devredilen bir şey yok.')}</span>
                </li>
              )}
              {v.log.map((l, k) => (
                <li key={`l${k}`}>
                  <span>
                    {l.name ?? l.email?.split('@')[0] ?? '–'} {(ACT[l.action] ?? [l.action, l.action])[i]}
                  </span>
                  <span>{day(l.at, lang, tz)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
