'use client';

import { useEffect, useRef, useState } from 'react';
import { verifyExport, type PublishedRoot, type Report } from '@forenod/record';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { count, longDay, percent } from '@/lib/work';
import { Right } from '@/components/landing/Past';
import s from '@/components/app/App.module.css';
import r from '@/components/app/Record.module.css';

/** What everybody can see: our keys, and the root we published each day. If the log cannot be reached a file is still checked, and the result says what was left out. */
export async function published(): Promise<{ keys: string[]; roots?: PublishedRoot[] }> {
  const [k, log] = await Promise.all([
    ask<{ keys: string[] }>('/keys'),
    ask<{ roots: PublishedRoot[] }>('/transparency/roots').catch(() => null),
  ]);
  return { keys: k.keys, roots: log?.roots };
}
/** The whole file is fetched and checked here, in the browser, against the published keys and roots. */
export default function Check({ lang, pilot }: { lang: Lang; pilot?: boolean }) {
  const t = sayIn(lang);
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<Report | null>(null);
  const [bad, setBad] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (got) box.current?.focus({ preventScroll: true });
  }, [got]);
  const run = async () => {
    setBusy(true);
    setBad('');
    try {
      const [x, pub] = await Promise.all([
        fetch('/v1/record/export', { credentials: 'same-origin' }),
        published(),
      ]);
      if (!x.ok) throw { code: x.status === 429 ? 'slow_down' : 'server' };
      const text = await x.text();
      await new Promise((f) => setTimeout(f, 30));
      setGot(verifyExport(text, pub.keys, pub.roots));
    } catch (e: any) {
      setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div ref={box} tabIndex={-1} style={{ outline: 'none' }}>
      {got ? (
        <Result got={got} lang={lang} pilot={pilot} />
      ) : (
        <button type="button" className="btn" disabled={busy} onClick={run} data-verify="">
          {busy ? t('Checking', 'Denetleniyor') : t('Verify my record', 'Kaydımı doğrula')} <Right />
        </button>
      )}
      {bad && (
        <p role="alert" className={s.quiet} style={{ marginTop: 12 }}>
          {bad}
        </p>
      )}
    </div>
  );
}
/** What the check found, one finding to a line. It says what was compared with what, and what could not be. */
export function Result({ got, lang, pilot }: { got: Report; lang: Lang; pilot?: boolean }) {
  const t = sayIn(lang);
  const n = (x: number) => count(x, lang),
    bits = (x: number) =>
      x.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  const k = got.seals,
    g = got.roots,
    log = g.log,
    c = got.score;
  const off = log ? log.differ.length + log.missing.length : 0;
  const last = g.last ? longDay(`${g.last}T12:00:00Z`, lang, 'UTC') : '';
  const older = log ? g.checked - log.compared - log.missing.length : 0;
  return (
    <div className="rise" role="status" data-ok={got.ok}>
      <p className={r.verdict}>
        {got.ok
          ? t('Whole. Nothing was changed.', 'Eksiksiz. Hiçbir şey değiştirilmemiş.')
          : t('Something in this file was changed.', 'Bu dosyada bir şey değiştirilmiş.')}
      </p>
      <ul className={r.found}>
        <li>
          {got.chain.ok
            ? t(
                `${n(got.events)} lines, each tied to the one before.`,
                `${n(got.events)} satır, her biri bir öncekine bağlı.`,
              )
            : t(
                `The chain breaks at line ${n(got.chain.faults[0]!.index + 1)}.`,
                `Zincir ${n(got.chain.faults[0]!.index + 1)}. satırda kopuyor.`,
              )}
        </li>
        <li>
          {k.bad.length || k.late.length
            ? t(
                `${n(k.bad.length)} seals do not match, ${n(k.late.length)} were made too late.`,
                `${n(k.bad.length)} mühür tutmuyor, ${n(k.late.length)} mühür geç yapılmış.`,
              )
            : t(
                `${n(k.opened)} envelopes opened. Each guess was sealed before its answer.`,
                `${n(k.opened)} zarf açılmış. Her tahmin cevabından önce mühürlenmiş.`,
              )}
          {k.waiting ? t(` ${n(k.waiting)} still closed.`, ` ${n(k.waiting)} tanesi hâlâ kapalı.`) : ''}
        </li>
        <li data-roots={log ? log.compared : ''}>
          {!g.checked
            ? t('No daily root covers it yet.', 'Henüz onu kapsayan bir günlük kök yok.')
            : g.bad.length
              ? t(
                  `${n(g.bad.length)} of ${n(g.checked)} daily roots do not match.`,
                  `${n(g.checked)} günlük kökün ${n(g.bad.length)} tanesi tutmuyor.`,
                )
              : off
                ? t(
                    `${n(off)} of its ${n(g.checked)} daily roots are not the ones we published.`,
                    `${n(g.checked)} günlük kökünden ${n(off)} tanesi yayımladıklarımız değil.`,
                  )
                : !log
                  ? t(
                      `${n(g.checked)} daily roots, signed by us. The published log could not be reached, so they were not compared with it.`,
                      `${n(g.checked)} günlük kök, bizim imzamızla. Açık kayda ulaşılamadı, onunla karşılaştırılmadı.`,
                    )
                  : log.compared === 1
                    ? t(
                        `Its one daily root is the one we published for everybody, for ${last}.`,
                        `Tek günlük kökü, herkese yayımladığımızla aynı: ${last}.`,
                      )
                    : t(
                        `Its ${n(log.compared)} daily roots are the ones we published for everybody, the last for ${last}.`,
                        `${n(log.compared)} günlük kökü, herkese yayımladıklarımızla aynı. Sonuncusu ${last}.`,
                      )}
          {older > 0 && !g.bad.length && !off
            ? t(
                ` ${n(older)} older than that log were checked by their signature only.`,
                ` O kayıttan eski ${n(older)} tanesinin yalnız imzasına bakıldı.`,
              )
            : ''}
        </li>
        {pilot || got.blind ? (
          <li>
            {t(
              'The score is left out while a sealed pilot is running.',
              'Mühürlü pilot sürerken puan gösterilmez.',
            )}
          </li>
        ) : (
          <>
            {c.n > 0 && (
              <li>
                {t(
                  `Counted again from the file: ${n(c.right)} of ${n(c.n)} called right, ${percent(c.right / c.n, 'en')}. The situation alone, ${percent(c.baselineRight / c.n, 'en')}.`,
                  `Dosyadan yeniden sayıldı: ${n(c.n)} karardan ${n(c.right)} tanesi doğru, ${percent(c.right / c.n, 'tr')}. Yalnız durum ${percent(c.baselineRight / c.n, 'tr')}.`,
                )}
              </li>
            )}
            {c.n > 0 && (
              <li>
                {t(
                  `${bits(c.lossBits)} bits of surprise in each answer. The situation alone, ${bits(c.baselineLossBits)}. Less is better.`,
                  `Her cevapta ${bits(c.lossBits)} bitlik şaşırma. Yalnız durum ${bits(c.baselineLossBits)}. Az olan iyi.`,
                )}
              </li>
            )}
            {c.local.n > 0 && (
              <li>
                {t(
                  `${n(c.local.n)} more ${c.local.n === 1 ? 'guess was' : 'guesses were'} sealed on the computer itself. Nobody else saw when, so ${c.local.n === 1 ? 'it is' : 'they are'} not counted here.`,
                  `${n(c.local.n)} tahmin de bilgisayarın kendisinde mühürlenmiş. Ne zaman olduğunu başkası görmedi, o yüzden burada sayılmadı.`,
                )}
              </li>
            )}
          </>
        )}
      </ul>
    </div>
  );
}
