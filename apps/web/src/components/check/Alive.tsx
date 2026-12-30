'use client';

import { useCallback, useEffect, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import p from '@/components/Paper.module.css';
import s from './Check.module.css';

interface Part {
  id: string;
  ms: number | null;
  ok: boolean | null;
}
/** Asked from the reader's own browser, again and again while they look. */
export default function Alive({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const [desk, setDesk] = useState<Part>({id:'desk',ms:null,ok:null});
  const [hold, setHold] = useState(false);
  const [parts, setParts] = useState<Part[]>(
    ['health', 'keys', 'mcp'].map((id) => ({ id, ms: null, ok: null })),
  );
  const look = useCallback(async () => {
    const one = async (id: string, url: string, good: (r: Response) => boolean): Promise<Part> => {
      const a = performance.now();
      try {
        const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(7500) });
        return { id, ms: Math.round(performance.now() - a), ok: good(r) };
      } catch {
        return { id, ms: null, ok: false };
      }
    };
    void one('desk', '/api/health/desk', r => r.ok && r.headers.get('content-type')?.includes('application/json') === true).then(setDesk);
    setParts(
      await Promise.all([
        one('health', '/v1/health', (r) => {
          if (r.ok)
            void r
              .clone()
              .json()
              .then((j: { hold?: boolean }) => setHold(!!j.hold))
              .catch(() => {});
          return r.ok;
        }),
        one('keys', '/v1/keys', (r) => r.ok),
        one('mcp', '/.well-known/oauth-protected-resource/mcp', (r) => r.ok),
      ]),
    );
  }, []);
  useEffect(() => {
    void look();
    const i = setInterval(() => {
      if (!document.hidden) void look();
    }, 10_000);
    return () => clearInterval(i);
  }, [look]);
  const name: Record<string, [string, string]> = {
    health: [
      t('Guesses and the record', 'Tahminler ve kayıt'),
      t('The database answers.', 'Veritabanı cevap veriyor.'),
    ],
    keys: [
      t('Permissions', 'İzinler'),
      t(
        'Your computer can fetch the ones you gave, signed.',
        'Bilgisayarın, verdiğin izinleri imzalı olarak alabiliyor.',
      ),
    ],
    mcp: [
      t('Other agents, over MCP', 'Diğer ajanlar, MCP üzerinden'),
      t('They can ask what you would say.', 'Ne diyeceğini sorabilirler.'),
    ],
  };
  const all = parts.every((x) => x.ok),
    known = parts.every((x) => x.ok !== null);
  return (
    <>
      <h2>{t('Personal desk', 'Kişisel masa')}</h2>
      <p role="status" className={p.says}>{desk.ok === null ? t('Checking…', 'Kontrol ediliyor…') : desk.ok
        ? t('Storage and counters responded. A sample calendar was generated.', 'Depolama ve sayaçlar yanıt verdi. Örnek takvim oluşturuldu.')
        : t('The desk check did not complete.', 'Masa kontrolü tamamlanamadı.')} {desk.ms !== null && <small>{desk.ms} ms</small>}</p>
      <p className={p.note}>{t('This read-only check runs at most every 30 seconds per server. It does not test microphone access, account writes, mail delivery or payment.', 'Bu kontrol her sunucuda en sık 30 saniyede bir çalışır. Mikrofonu, hesaba yazmayı, e-posta teslimini veya ödemeyi sınamaz.')}</p>
      <h2 style={{marginTop:30}}>{t('Agent services', 'Ajan servisleri')}</h2>
      <p className={p.says} role="status" style={{ marginBottom: 26 }}>
        {!known
          ? t('Asking', 'Soruluyor')
          : all
            ? t('All three agent services responded.', 'Üç ajan servisi de yanıt verdi.')
            : t('At least one agent service did not respond successfully.', 'En az bir ajan servisinden başarılı yanıt alınamadı.')}
      </p>
      {hold && (
        <p className={p.lead} style={{ marginBottom: 26 }}>
          {t(
            'We have switched off automatic answers for everybody while we look into something. Your agents ask you everything.',
            'Bir şeye bakarken otomatik cevapları herkes için kapattık. Ajanların her şeyi sana soruyor.',
          )}
        </p>
      )}
      <div className={p.rows}>
        {parts.map((x) => (
          <div key={x.id}>
            <span>
              <i
                className={s.up}
                data-down={x.ok === false || undefined}
                style={x.ok === null ? { opacity: 0.2 } : undefined}
              />
              {name[x.id]![0]}
              <small>
                {x.ok === false ? t('No answer just now.', 'Şu anda cevap yok.') : name[x.id]![1]}
              </small>
            </span>
            <span className="num" style={{ flex: 'none' }}>
              {x.ms === null ? '' : `${x.ms} ms`}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
