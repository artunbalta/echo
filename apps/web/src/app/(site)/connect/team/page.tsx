import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { Paper } from '@/components/Site';
import File from '@/components/ops/File';
import claude from '../../../../../../../infra/managed/claude-code.managed-settings.json';
import codex from '../../../../../../../infra/managed/codex.hooks.json';
import p from '@/components/Paper.module.css';
import c from '@/components/connect/Connect.module.css';
import s from '@/components/ops/Ops.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('For a whole team', 'Bütün bir takım için'),
    description: t(
      'One settings file puts Forenod into everybody’s Claude Code.',
      'Tek bir ayar dosyası Forenod’u herkesin Claude Code’una koyar.',
    ),
  };
}
/** For whoever looks after the computers of a team. The long version is docs/TEAMS.md. */
export default async function Page() {
  const { lang, t } = await here();
  return (
    <Paper on="/connect">
      <div className={p.main}>
        <h1>{t('For a whole team.', 'Bütün bir takım için.')}</h1>
        <p className={p.lead}>
          {t(
            'One file puts Forenod into everybody’s Claude Code. What to hand over is still each person’s own choice.',
            'Tek bir dosya Forenod’u herkesin Claude Code’una koyar. Neyi devredeceğini yine herkes kendi seçer.',
          )}
        </p>

        <section className={`${p.part} ${c.pair}`}>
          <div>
            <h2>{t('The file.', 'Dosya.')}</h2>
            <p className={p.lead}>
              {t(
                'Already have managed settings? Save this one as 20-forenod.json in the folder managed-settings.d beside them.',
                'Yönetilen ayarların zaten var mı? Bunu yanlarındaki managed-settings.d klasörüne 20-forenod.json adıyla koy.',
              )}
            </p>
          </div>
          <div>
            <File lang={lang} name="managed-settings.json" text={JSON.stringify(claude, null, 2)} />
            <dl className={s.paths} style={{ marginTop: 24 }}>
              <div>
                <dt>Mac</dt>
                <dd>
                  <code>/Library/Application Support/ClaudeCode/</code>
                </dd>
              </div>
              <div>
                <dt>Linux</dt>
                <dd>
                  <code>/etc/claude-code/</code>
                </dd>
              </div>
              <div>
                <dt>Windows</dt>
                <dd>
                  {t(
                    'Not yet. Forenod runs on Mac and Linux.',
                    'Henüz yok. Forenod Mac’te ve Linux’ta çalışır.',
                  )}
                </dd>
              </div>
              <div>
                <dt>claude.ai</dt>
                <dd>
                  {t(
                    'Organization settings, Claude Code, Managed settings. Then no computer needs the file.',
                    'Organization settings, Claude Code, Managed settings. O zaman dosyayı bilgisayarlara koymak gerekmez.',
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className={`${p.part} ${c.pair}`}>
          <div>
            <h2>{t('On each computer.', 'Her bilgisayarda.')}</h2>
            <p className={p.lead}>
              {t(
                'The file brings the plugin. The plugin needs the program, and the program needs to know whose it is.',
                'Dosya eklentiyi getirir. Eklenti programı ister, program da kimin olduğunu bilmek ister.',
              )}
            </p>
          </div>
          <div className={p.rows}>
            <div>
              <span>
                <code>npm i -g forenod</code>
                <small>
                  {t(
                    'Whatever installs your team’s software can do this for everybody.',
                    'Takımın programlarını kuran araç bunu herkes için yapabilir.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                <code>forenod login</code>
                <small>
                  {t(
                    'Once, by each person. It opens a page here, where they let their computer in.',
                    'Herkes bir kez yapar. Burada bir sayfa açar; kişi bilgisayarını oradan içeri alır.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                <code>/status</code>
                <small>
                  {t(
                    'In Claude Code. It names the managed file. Under /plugin Forenod is on, and can’t be switched off.',
                    'Claude Code’un içinde. Yönetilen dosyanın adını söyler. /plugin altında Forenod açıktır ve kapatılamaz.',
                  )}
                </small>
              </span>
            </div>
          </div>
        </section>

        <section className={`${p.part} ${c.pair}`}>
          <div>
            <h2>{t('What stays with the person.', 'Kişide kalanlar.')}</h2>
          </div>
          <div className={p.rows}>
            <div>
              <span>
                {t('Every permission', 'Her izin')}
                <small>
                  {t(
                    'The file hands nothing over. Each person does, on their own dashboard.',
                    'Dosya hiçbir şeyi devretmez. Bunu herkes kendi panelinde yapar.',
                  )}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Stopping it', 'Durdurmak')}
                <small>
                  <code>forenod pause</code> {t('works as always.', 'her zamanki gibi çalışır.')}
                </small>
              </span>
            </div>
            <div>
              <span>
                {t('Their record', 'Kaydı')}
                <small>
                  {t(
                    'Admins see totals, and what was handed over. One person’s decisions are seen only if that person says so.',
                    'Yöneticiler toplamları ve neyin devredildiğini görür. Bir kişinin kararları ancak o izin verirse görünür.',
                  )}
                </small>
              </span>
            </div>
            <Link href="/app/team">
              <span>
                {t('What the team decides', 'Takımın kararı')}
                <small>
                  {t(
                    'Which kinds of action may be handed over at all.',
                    'Hangi tür işlerin devredilebileceği.',
                  )}
                </small>
              </span>
              <svg width="22" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </Link>
          </div>
        </section>

        <section className={`${p.part} ${c.pair}`}>
          <div>
            <h2>{t('If your rules are strict.', 'Kuralların sıkıysa.')}</h2>
          </div>
          <div>
            <p className={p.lead}>
              {t(
                'Where managed settings allow only your own hooks, or only listed plugin stores, Forenod sees it in the file and only watches. It guesses, and answers nothing. If you set such rules on claude.ai, it can’t see them: switch on “Only watch” for the team yourself.',
                'Yönetilen ayarlar yalnız kendi kancalarına ya da listedeki eklenti kaynaklarına izin veriyorsa, Forenod bunu dosyada görür ve yalnız izler. Tahmin eder, hiçbir şeye cevap vermez. Bu kuralları claude.ai’da koyduysan göremez: takım için “Yalnız izle”yi sen aç.',
              )}
            </p>
            <details className={s.more}>
              <summary>Codex</summary>
              <div>
                <p className={p.note} style={{ marginBottom: 8 }}>
                  {t(
                    'For everybody on a computer: /etc/codex/hooks.json. We wrote this from the Codex documentation and haven’t tried it on a real team yet.',
                    'Bir bilgisayardaki herkes için: /etc/codex/hooks.json. Bunu Codex belgelerinden yazdık, gerçek bir takımda daha denemedik.',
                  )}
                </p>
                <File lang={lang} name="hooks.json" text={JSON.stringify(codex, null, 2)} />
              </div>
            </details>
          </div>
        </section>
      </div>
    </Paper>
  );
}
