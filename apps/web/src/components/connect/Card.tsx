'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Connect.module.css';

interface Shown {
  input: Record<string, unknown>;
  result: Record<string, unknown>;
}
/** The card an agent's app would show, in a frame of its own. This page plays the app: it hands the question over and passes the answer on. Nothing is sent anywhere. */
export default function Card({
  lang,
  html,
  check,
  plan,
}: {
  lang: Lang;
  html: string;
  check: Shown;
  plan: Shown;
}) {
  const t = sayIn(lang);
  const [which, setWhich] = useState<'check' | 'plan'>('check');
  const [near, setNear] = useState(false);
  const [tall, setTall] = useState(204);
  const [said, setSaid] = useState('');
  const [round, setRound] = useState(0);
  const place = useRef<HTMLDivElement>(null),
    frame = useRef<HTMLIFrameElement>(null);
  const now = which === 'check' ? check : plan;
  useEffect(() => {
    const el = place.current;
    if (!el) return;
    const o = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) {
          setNear(true);
          o.disconnect();
        }
      },
      { rootMargin: '0px 0px -80px 0px' },
    );
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    let later: ReturnType<typeof setTimeout>;
    const hear = (e: MessageEvent) => {
      const w = frame.current?.contentWindow,
        m = e.data;
      if (!w || e.source !== w || m?.jsonrpc !== '2.0') return;
      const tell = (x: object) => w.postMessage({ jsonrpc: '2.0', ...x }, '*');
      const reply = (result: object) => tell({ id: m.id, result });
      if (m.method === 'ui/initialize')
        reply({
          protocolVersion: '2026-01-26',
          hostInfo: { name: 'forenod.com', version: '1' },
          hostCapabilities: { serverTools: {}, message: { text: {} } },
          hostContext: { theme: 'light', locale: lang, displayMode: 'inline' },
        });
      else if (m.method === 'ui/notifications/initialized') {
        tell({ method: 'ui/notifications/tool-input', params: { arguments: now.input } });
        later = setTimeout(
          () =>
            tell({
              method: 'ui/notifications/tool-result',
              params: { content: [], structuredContent: now.result },
            }),
          1100,
        );
      } else if (m.method === 'ui/notifications/size-changed')
        setTall(Math.min(900, Math.max(80, Number(m.params?.height) || 0)));
      else if (m.method === 'tools/call') {
        const p = Number(now.result.p_approve),
          yes = m.params?.arguments?.outcome === 'approved';
        reply({
          structuredContent: {
            ok: true,
            guesses: [
              {
                seal_id: now.result.seal_id,
                guess: p >= 0.5 ? 'approve' : 'reject',
                p_approve: p,
                right: p >= 0.5 === yes,
              },
            ],
          },
        });
      } else if (m.method === 'ui/message') {
        setSaid(String(m.params?.content?.[0]?.text ?? ''));
        reply({});
      } else if (m.id !== undefined) reply({});
    };
    window.addEventListener('message', hear);
    return () => {
      window.removeEventListener('message', hear);
      clearTimeout(later);
    };
  }, [now, lang]);
  const show = (x: 'check' | 'plan') => {
    setSaid('');
    setWhich(x);
    setRound((n) => n + 1);
  };
  return (
    <div className={s.card} ref={place}>
      <div className={s.cardTop}>
        <span>{t('In an app that can show it. Try it.', 'Bunu gösterebilen bir uygulamada. Dene.')}</span>
        <span>
          {(['check', 'plan'] as const).map((x) => (
            <button key={x} type="button" aria-pressed={which === x} onClick={() => show(x)}>
              {x === 'check' ? t('One action', 'Tek iş') : t('A pipeline', 'İş zinciri')}
            </button>
          ))}
        </span>
      </div>
      <div className={s.cardBox} style={{ height: tall + 2 }}>
        {near && (
          <iframe
            key={`${which}${round}`}
            ref={frame}
            sandbox="allow-scripts"
            srcDoc={html}
            title={t('The answer as a card', 'Kart olarak cevap')}
          />
        )}
      </div>
      <p className={s.cardSaid} aria-live="polite">
        {said ? (
          <>
            {t('Your agent hears: ', 'Ajanın duyduğu: ')}
            <i>“{said}”</i>
          </>
        ) : (
          t('An example. Nothing here is kept.', 'Bir örnek. Buradaki hiçbir şey saklanmaz.')
        )}
      </p>
    </div>
  );
}
