import type { Metadata } from 'next';
import { here } from '@/server/lang';
import { where } from '@/server/where';
import { Paper } from '@/components/Site';
import { Copy } from '@/components/Copy';
import Verify from '@/components/check/Verify';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Check a record', 'Kayıt denetle'),
    description: t(
      'Check any Forenod record on your own device, without trusting us.',
      'Herhangi bir Forenod kaydını kendi cihazında, bize güvenmeden denetle.',
    ),
  };
}
export default async function Page() {
  const [{ lang, t }, w] = [await here(), await where()];
  return (
    <Paper on="/verify">
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{t('Don’t take our word for it.', 'Sözümüze güvenme.')}</h1>
          <p className={p.lead}>
            {t(
              'Every record can be checked by anyone: that no line was changed, that each guess was sealed before its answer, and that it matches what we published that day.',
              'Her kaydı herkes denetleyebilir: hiçbir satırın değişmediğini, her tahminin cevabından önce mühürlendiğini ve o gün yayımladığımızla tuttuğunu.',
            )}
          </p>
        </div>
        <div>
          <Verify lang={lang} />
          <p className={p.note} style={{ margin: '34px 0 14px' }}>
            {t(
              'It is read here, on your device. Nothing is sent. The same check without this page:',
              'Dosya burada, cihazında okunur. Hiçbir şey gönderilmez. Aynı denetim, bu sayfa olmadan:',
            )}
          </p>
          <div style={{ borderTop: '1px solid #000' }}>
            <Copy lang={lang} text={w.install} />
            <Copy lang={lang} text="forenod verify forenod-record.jsonl" />
          </div>
        </div>
      </div>
    </Paper>
  );
}
