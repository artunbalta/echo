'use client';

import { useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Life.module.css';

type Two = [en: string, tr: string];
/** Three things somebody might say, and what the reader of the live site made of each (27 December 2026). The person is invented; the readings are not. */
const SAID: { name: Two; text: Two; got: { where: Two; what: Two; thought?: boolean }[] }[] = [
  {
    name: ['Who you are', 'Kim olduğun'],
    text: ['“I grew up in Izmir and went to school there. Selin is from school, my closest friend. Now I’m doing a master’s at the University of Copenhagen. I met Can here, we’re in the same department.”', '“İzmir’de büyüdüm, liseyi orada okudum. Selin liseden, en yakın arkadaşım. Şimdi Kopenhag Üniversitesi’nde yüksek lisans yapıyorum. Can’ı burada tanıdım, aynı bölümdeyiz.”'],
    got: [
      { where: ['People', 'Kişiler'], what: ['Selin, your closest friend from school', 'Selin, liseden en yakın arkadaşın'] },
      { where: ['People', 'Kişiler'], what: ['Can, from your department', 'Can, aynı bölümden arkadaşın'] },
      { where: ['Places', 'Yerler'], what: ['Can lives in Copenhagen', 'Can Kopenhag’da yaşıyor'], thought: true },
      { where: ['Education', 'Eğitim'], what: ['University of Copenhagen, master’s', 'Kopenhag Üniversitesi, yüksek lisans'] },
    ],
  },
  {
    name: ['How today went', 'Bugün ne oldu'],
    text: ['“Selin called today, she got the internship, I was so happy. On Thursday at three I’m seeing my supervisor. I want to finish the thesis this year.”', '“Bugün Selin aradı, staja kabul almış, çok sevindim. Perşembe üçte danışmanımla görüşeceğim. Bu yıl tezi bitirmek istiyorum.”'],
    got: [
      { where: ['Calendar', 'Takvim'], what: ['Thursday 15:00, thesis meeting with your supervisor', 'Perşembe 15:00, danışmanınla tez görüşmesi'] },
      { where: ['Goals', 'Hedefler'], what: ['Finish the thesis, this year', 'Tezi bitirmek, bu yıl'] },
      { where: ['Selin', 'Selin'], what: ['Got the internship', 'Staja kabul aldı'] },
    ],
  },
  {
    name: ['What’s on your mind', 'Aklındaki'],
    text: ['“Can offered to make me a partner, he says let’s start a company. I’m also thinking of applying for a PhD. We’ll sit down and talk on Friday evening.”', '“Can bana ortaklık teklif etti, bir şirket kuralım diyor. Bir yandan doktoraya da başvurmayı düşünüyorum. Cuma akşamı oturup konuşacağız.”'],
    got: [
      { where: ['Calendar', 'Takvim'], what: ['Friday evening, partnership talk with Can', 'Cuma akşamı, Can’la ortaklık konuşması'] },
      { where: ['Your world', 'Dünyan'], what: ['With Can or without him: both ways lived, week by week', 'Can’la ya da onsuz: iki yol da hafta hafta yaşatılır'] },
      { where: ['It asks you', 'Sana sorar'], what: ['Will you take Can’s offer?', 'Can’ın şirket teklifini kabul edecek misin?'] },
    ],
  },
];
export default function Fills({ lang }: { lang: Lang }) {
  const t = sayIn(lang), [on, turn] = useState(1), of = (x: Two) => x[lang === 'tr' ? 1 : 0], now = SAID[on];
  return (
    <section className={s.part} id="writes">
      <h2>{t('You fill in nothing.', 'Hiçbir şey doldurmazsın.')}</h2>
      <div className={s.fills}>
        <div>
          <div className={s.pick} role="group" aria-label={t('Something said', 'Söylenen')}>
            {SAID.map((x, i) => <button type="button" key={i} aria-pressed={i === on} onClick={() => turn(i)}>{of(x.name)}</button>)}
          </div>
          <blockquote key={on} className="rise">{of(now.text)}</blockquote>
        </div>
        <dl key={'g' + on} aria-live="polite">
          {now.got.map((g, i) => <div key={i} style={{ animationDelay: 0.12 + i * 0.14 + 's' }}><dt>{of(g.where)}</dt><dd>{of(g.what)}{g.thought && <small> {t('you didn’t say it', 'bunu söylemedin')}</small>}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}
