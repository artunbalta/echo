import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import { me, Paper } from '@/components/Site';
import DeskPlans from '@/components/landing/life/DeskPlans';
import Plans from '@/components/money/Plans';
import { sells } from '@/lib/desk/paid';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Pricing', 'Fiyat'),
    description: t(
      'Your first ten tellings are free. Pro is $15 a month, Ultra $49.',
      'İlk on anlatışın ücretsiz. Pro ayda 15, Ultra 49 dolar.',
    ),
  };
}
export default async function Page({ searchParams }: { searchParams: Promise<{ why?: string }> }) {
  const [{ lang, t }, q, who, env] = [await here(), await searchParams, await me(), await site()];
  const now = who.user ? await load('/billing') : null;
  const org = who.plan?.org, open = sells();
  return (
    <Paper on="/pricing">
      <div className={p.main} style={{ width: '100%' }}>
        <h1>{t('Start free.', 'Ücretsiz başla.')}</h1>
        <DeskPlans lang={lang} sells={open} title={false} />
        <section className={p.part}>
          <h2>{t('Good to know.', 'Bilmen gerekenler.')}</h2>
          <div className={p.rows} style={{ marginTop: 26 }}>
            <div>
              <span>
                {t('When your free tellings run out', 'Ücretsiz anlatışların bitince')}
                <small>
                  {t(
                    'You can go on writing, and everything is kept. It is read the day you move to Pro. The free tellings are given once.',
                    'Yazmaya devam edersin, hepsi saklanır. Pro’ya geçtiğin gün okunur. Ücretsiz anlatışlar bir kereye mahsustur.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('If you stop paying', 'Ödemeyi bırakırsan')}
                <small>
                  {t(
                    'You keep the plan to the end of the month you paid for. Nothing is deleted after it: you see your three likeliest lives again, and what you write waits to be read.',
                    'Ödediğin ayın sonuna kadar kullanırsın. Sonra da hiçbir şey silinmez: yine en olası üç hayatını görürsün, yazdıkların okunmayı bekler.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('What a company sees', 'Şirket neyi görür')}
                <small>
                  {t(
                    'Only what each person tells it by their own press. Not their desk, not even whoever runs the company.',
                    'Yalnız herkesin kendi basışıyla söylediğini. Kimsenin masasını görmez, şirketi yöneten de görmez.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Paying', 'Ödeme')}
                <small>
                  {open
                    ? t(
                        'Stripe sells it to you and takes care of tax, receipts and refunds; we never see your card. You end it yourself in Settings.',
                        'Satıcı Stripe’tır; vergi, makbuz ve iadeyle o ilgilenir, kartını biz hiç görmeyiz. Ayarlardan kendin bitirirsin.',
                      )
                    : t(
                        'Not open yet. Ask for Pro in Settings and you get a letter the day it opens.',
                        'Henüz açık değil. Ayarlardan Pro iste, açıldığı gün sana yazalım.',
                      )}
                </small>
              </span>
            </div>
          </div>
        </section>
        <section className={p.part} id="agents">
          <h2>{t('For coding agents.', 'Kodlama ajanları için.')}</h2>
          <p className={p.lead} style={{ marginBottom: 'clamp(34px, 4vw, 64px)' }}>
            {q.why === 'plan'
              ? t('One action is free. The rest is Pro.', 'Bir eylem ücretsiz. Gerisi Pro.')
              : t('A product of its own: it answers your coding agent the way you would.', 'Ayrı bir ürün: kodlama ajanına senin vereceğin cevabı verir.')}{' '}
            <Link href="/agents">{t('What it does', 'Ne yapar')}</Link>
          </p>
          <Plans lang={lang} now={now?.ok ? now.data : undefined} team={org?.role === 'admin'} />
          <div className={p.rows} style={{ marginTop: 26 }}>
            <div>
              <span>
                {t('A team tries it first', 'Takım önce dener')}
                <small>
                  {t(
                    'Thirty days for $500, once. It comes off your first month. Two tests are fixed before it starts: at least 10 points better than a model that reads only your rules, and at least 20% fewer questions and changes sent back. If it misses either, do not go on.',
                    'Otuz gün, bir kez 500 dolar. Kalırsan ilk ayından düşülür. İki sınav baştan bellidir: yalnız kurallarını okuyan bir modelden en az 10 puan iyi, sorular ve geri dönen değişiklikler en az %20 az. Birini bile tutturamazsa devam etme.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('If you stop paying', 'Ödemeyi bırakırsan')}
                <small>
                  {t(
                    'Nothing is deleted. You choose one action that stays on, and the others wait for you.',
                    'Hiçbir şey silinmez. Açık kalacak bir eylemi sen seçersin, ötekiler seni bekler.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('If a card fails', 'Kart geçmezse')}
                <small>
                  {t(
                    'Seven days in which nothing changes. You get a letter on the first.',
                    'Yedi gün boyunca hiçbir şey değişmez. İlk gün sana yazarız.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Who takes the money', 'Parayı kim alıyor')}
                <small>
                  {t(
                    'Stripe sells it to you and takes care of tax, receipts and refunds. Your statement will say LINK.COM* FORENOD.',
                    'Satıcı Stripe’tır; vergi, makbuz ve iadeyle o ilgilenir. Ekstrende LINK.COM* FORENOD yazar.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('The models', 'Modeller')}
                <small>
                  {t(
                    'Your agent keeps using yours. Forenod doesn’t need one to guess you.',
                    'Ajanın kendi modelini kullanmaya devam eder. Forenod’un seni tahmin etmek için modele ihtiyacı yok.',
                  )}
                </small>
              </span>
            </div>
          </div>
        </section>
        <section className={p.part} id="api">
          <h2>{t('Making agents for other people?', 'Başkaları için ajan mı yapıyorsun?')}</h2>
          <div className={p.rows} style={{ marginTop: 26 }}>
            <a href={`mailto:${env.support}?subject=Forenod%20API`}>
              <span>
                {t('Ask Forenod from your own product', 'Forenod’a kendi ürününden sor')}
                <small>
                  {t(
                    'Each of your users keeps their own record, and gives you leave to ask. From $500 a month.',
                    'Her kullanıcının kaydı kendinindir, sana sorma iznini o verir. Ayda 500 dolardan başlar.',
                  )}
                </small>
              </span>
              <span>{t('Write to us', 'Bize yaz')}</span>
            </a>
            <a href={`mailto:${env.support}?subject=Forenod%20audit`}>
              <span>
                {t(
                  'Find out if your agent picks what its users would',
                  'Ajanın, kullanıcıların seçeceğini mi seçiyor?',
                )}
                <small>
                  {t(
                    'A sealed study with your own users. From $8,000.',
                    'Kendi kullanıcılarınla mühürlü bir çalışma. 8.000 dolardan başlar.',
                  )}
                </small>
              </span>
              <span>{t('Write to us', 'Bize yaz')}</span>
            </a>
          </div>
        </section>
      </div>
    </Paper>
  );
}
