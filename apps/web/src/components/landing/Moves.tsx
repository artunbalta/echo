'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { sayIn, type Lang } from '@/lib/say';
import { H, LINE, W, mineAt, round, signs, type Spot } from '../game/map';
import p from '../game/Point.module.css';
import type { Moves as All } from './ferry';
import { Right } from './Past';
import s from './Sections.module.css';

/** Three answers on the ferry move a point, and a letter at work changes with it. */
export default function Moves({ lang, all }: { lang: Lang; all: All }) {
  const t = sayIn(lang);
  const [did, setDid] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const n = did.length;
  const ask = all.asks[n];
  const way = Array.from({ length: n + 1 }, (_, i) => all.at[did.slice(0, i).join('/')]!);
  const here = way.at(-1)!;
  const far = Object.values(all.at);
  const k = Math.min(
    150 / Math.max(...far.map((a) => Math.abs(a.x))),
    112 / Math.max(...far.map((a) => Math.abs(a.y))),
  );
  const pts = way.map((a): Spot => [round(W / 2 + a.x * k), round(H / 2 - a.y * k)]);
  const gone = pts.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1]), 0);
  const everybody = t('everybody', 'herkes');
  const { start, ends } = signs(pts, all.across, all.up, everybody);
  const mine = mineAt(pts, n);
  const [x, y] = pts[n]!;
  const go = (to: string[]) => {
    setDid(to);
    box.current?.focus({ preventScroll: true });
  };
  return (
    <section className={s.band} id="point" aria-labelledby="point-title">
      <div className={s.top}>
        <h2 id="point-title">{t('You are a point.', 'Sen bir noktasın.')}</h2>
        <p>
          {t(
            'Everybody starts in the middle. Each choice moves you a little, its own way.',
            'Herkes ortadan başlar. Her seçim seni biraz kaydırır, kendi yönüne.',
          )}
        </p>
      </div>
      <div className={s.moves}>
        <div className={s.ferry} ref={box} tabIndex={-1} data-answered={n}>
          <p className={s.small}>
            <span>{t('On the ferry', 'Vapurda')}</span>
            <span className="num">{ask ? `${n + 1} / ${all.asks.length}` : ''}</span>
          </p>
          {ask ? (
            <div key={ask.id} className={n ? 'rise' : undefined}>
              <h3>{ask.title}</h3>
              <p>{ask.text}</p>
              <div className={s.rows}>
                {ask.options.map((o) => (
                  <button key={o.id} type="button" data-option={o.id} onClick={() => go([...did, o.id])}>
                    {o.label} <Right />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div key="done" className="rise">
              <h3>{t('Three answers.', 'Üç cevap.')}</h3>
              <p>
                {t(
                  'The more you play, the further from everybody you get, and the surer your agent is.',
                  'Oynadıkça herkesten uzaklaşır, kendin olursun. Ajanın da daha emin olur.',
                )}
              </p>
              <div className={s.rows}>
                <Link href="/play">
                  {t('Play The Last Ferry', 'Son Vapur’u oyna')} <Right />
                </Link>
                <button type="button" onClick={() => go([])}>
                  {t('Start over', 'Baştan al')} <Right />
                </button>
              </div>
            </div>
          )}
        </div>
        <figure className={`${p.point} ${s.sheet}`}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={t(
              `Your point after ${n} answers. Across: ${all.across.lo} to ${all.across.hi}. Up: ${all.up.lo} to ${all.up.hi}.`,
              `${n} cevaptan sonra noktan. Yana: ${all.across.lo}, ${all.across.hi}. Yukarı: ${all.up.lo}, ${all.up.hi}.`,
            )}
          >
            <path className={p.axis} d={`M0 ${H / 2}H${W}M${W / 2} 0V${H}`} />
            <g className={p.ends}>
              {ends.map((g) => (
                <text key={g.text.join(' ')} textAnchor={g.side}>
                  {g.text.map((line, j) => (
                    <tspan key={j} x={g.x} y={g.y + j * LINE}>
                      {line}
                    </tspan>
                  ))}
                </text>
              ))}
            </g>
            <path
              className={p.gone}
              d={`M${pts.map((q) => q.join(' ')).join('L')}`}
              style={{ strokeDasharray: `${gone.toFixed(1)} 4000` }}
            />
            {pts.slice(1, -1).map((q, j) => (
              <circle key={j} cx={q[0]} cy={q[1]} r={2.4} className={p.stop} />
            ))}
            <path className={p.cross} d={`M${W / 2 - 6} ${H / 2}h12M${W / 2} ${H / 2 - 6}v12`} />
            {n > 0 && (
              <text className={p.name} x={start.x} y={start.y} textAnchor={start.side}>
                {everybody}
              </text>
            )}
            <g className={p.you} style={{ transform: `translate(${x}px, ${y}px)` }}>
              <circle r="7.500" />
              <text x={round(mine.x - x)} y={round(mine.y - y)} textAnchor={mine.side}>
                {t('you', 'sen')}
              </text>
            </g>
          </svg>
          <figcaption>
            {t(
              'Two of your directions. There is no last one.',
              'Yönlerinden ikisi. Sonuncusu diye bir şey yok.',
            )}
          </figcaption>
        </figure>
      </div>
      <div className={s.mail}>
        <div>
          <p className={s.small}>{t('At work', 'İş yerinde')}</p>
          <p>
            {t(
              'A supplier sends the wrong boxes for the second time. Your agent writes back.',
              'Bir tedarikçi ikinci kez yanlış kutuları gönderdi. Ajanın cevap yazıyor.',
            )}
          </p>
        </div>
        <div aria-live="polite" data-letter="">
          <p className={s.verdict} key={n ? here.says : 'none'}>
            {n ? `“${here.says}”` : t('It can’t know yet what you would say.', 'Ne derdin, henüz bilemez.')}
          </p>
          <p className={s.small}>
            {n
              ? t(
                  `${Math.round(here.p * 100)}% sure. A blind guess is ${Math.round(all.luck * 100)}%.`,
                  `%${Math.round(here.p * 100)} emin. Körlemesine tahmin: %${Math.round(all.luck * 100)}.`,
                )
              : t('Answer, and it begins to.', 'Cevapla, öğrenmeye başlasın.')}
          </p>
        </div>
      </div>
    </section>
  );
}
