'use client';

import type { ReactNode } from 'react';
import type { Lang } from '@/lib/say';
import Plate from '../ink/Plate';
import { Envelope } from '../ink/Head';
import { Icon } from './Shell';
import s from './Game.module.css';

export interface Told {
  id: string;
  plate: string;
  title: string;
  text: string;
  options: { id: string; label: string }[];
  /** what was run, as far as it left the person's computer */ code?: string;
  /** the same question once more: all that is new is the one line */ again?: boolean;
}
/** A picture, a small story, and two or three things to say. What happened next takes the place of the story. */
export default function Scene({
  lang,
  scene,
  meta,
  after,
  picked,
  guessed,
  busy,
  pick,
  art,
  own,
  children,
}: {
  lang: Lang;
  scene: Told;
  meta: ReactNode;
  after?: string | null;
  picked: string | null;
  /** where the envelope said you would go */ guessed?: string | null;
  busy?: boolean;
  pick: (id: string) => void;
  /** another picture than the plate the scene names */ art?: ReactNode;
  /** one more line under the ways to answer */ own?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={s.scene} data-scene={scene.id}>
      <div className={s.art}>
        <div className={s.drawing}>{art ?? <Plate name={scene.plate} id={scene.id} lang={lang} />}</div>
      </div>
      <div className={s.prompt}>
        <div className={s.time}>{meta}</div>
        <h1 tabIndex={-1} id="question">
          {scene.title}
        </h1>
        {scene.code && <code className={s.ran}>{scene.code}</code>}
        <div className={s.story} data-again={scene.again || undefined}>
          <p
            key={scene.text}
            id="story"
            tabIndex={-1}
            className={s.body}
            data-gone={after ? '' : undefined}
            aria-hidden={after ? true : undefined}
          >
            {scene.text}
          </p>
          <p className={s.after} aria-live="polite">
            {after}
          </p>
        </div>
        <div className={s.choices} role="group" aria-labelledby="question">
          {scene.options.map((o, i) => (
            <button
              key={o.id}
              type="button"
              data-option={o.id}
              disabled={busy || !!picked}
              aria-pressed={picked ? picked === o.id : undefined}
              data-picked={picked === o.id || undefined}
              onClick={() => pick(o.id)}
            >
              <span>{'ABCD'[i]}</span>
              {o.label}
              {guessed === o.id ? (
                <i className={s.here}>
                  <Envelope open />
                </i>
              ) : (
                <Icon />
              )}
            </button>
          ))}
          {own}
        </div>
        {children}
      </div>
    </section>
  );
}
