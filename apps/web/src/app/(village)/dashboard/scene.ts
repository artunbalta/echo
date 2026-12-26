import { decide, type Axis, type Forecast } from './forecast';
import type { Item } from './memory';
import { askNearby } from './nearby';

export type Turn = {
  question: string;
  lines: string[];
  outcomes: string[];
  tip: string;
  axis: Axis;
  hint?: number;
  evidence?: string;
  choice: number;
  exploratory: boolean;
  p: number[];
};

type SceneResponse = {
  kaynak: string;
  yon: string;
  eksen: Axis;
  soru: string;
  ustlen: string;
  bekle: string;
  birlikte: string;
  sonuc1: string;
  sonuc2: string;
  sonuc3: string;
  onerim: string;
};
export function readScene(raw: SceneResponse, f: Forecast, n: Item) {
  const axis = raw.eksen === 'risk' ? 'risk' : 'katki';
  const index = Number(raw.kaynak) - 1;
  const source = index === 0 ? n.title : f.context[index - 1]?.title;
  const option = ['ustlen', 'bekle', 'birlikte'].indexOf(raw.yon);
  const kind = index === 0 ? n.kind : f.context[index - 1]?.kind;
  const hint =
    source &&
    kind &&
    !['skills', 'education', 'career', 'people', 'places', 'groups'].includes(kind) &&
    option !== -1
      ? option
      : undefined;
  return {
    question: raw.soru,
    lines: [raw.ustlen, raw.bekle, raw.birlikte],
    outcomes: [raw.sonuc1, raw.sonuc2, raw.sonuc3],
    tip: raw.onerim,
    axis,
    hint,
    evidence: hint === undefined ? undefined : source,
    ...decide(f, axis, hint),
  } satisfies Turn;
}

export async function nextTurn(
  model: Forecast,
  n: Item,
  name: string,
  person: string,
  place: string,
  history: Turn[],
  signal: AbortSignal,
) {
  const current = [n.title, n.text, n.result].filter(Boolean).join(' · ');
  const first = current.length > 920 ? current.slice(0, 650) + ' … ' + current.slice(-250) : current;
  const last = history.at(-1);
  const records = [last ? n.title : first, ...model.context.map((c) => c.title + ' — ' + c.excerpt)];
  const common = {
    oyuncu: name.split(' ')[0].slice(0, 40),
    konuşan: person.slice(0, 45),
    yer: place.slice(0, 60),
  };
  const body = last
    ? {
        ...common,
        konu: n.title,
        kesinleşenKararlar: history.map((t) => t.lines[t.choice].slice(0, 160)),
        şuAn: last.outcomes[last.choice].slice(0, 280),
        tur:
          history.length === 1
            ? 'Üzerinden birkaç dakika geçti. Yeni bir engel çıktı. Bu engeli somutlaştır, nasıl çözeceğimizi sor.'
            : 'Ertesi gün oldu. Şimdi sonucun ardından ortaya çıkan yeni bir mesele hakkında son kararı sor.',
        talimat:
          'Geçmiş seçimler kesinleşti. Onları tekrar sorma. Soruyu yeni olayla başlat. Önceki turlar kurgu olduğu için kaynak 0, yon belirsiz.',
      }
    : { ...common, olay: '1 numaralı kayıt', kayıtlar: records.map((s, i) => i + 1 + '. ' + s) };
  for (let i = 0; i < 2; i++) {
    const res = await askNearby('scene', {
      signal,
      cache: 'no-store',
      headers: { 'x-forenod': 'local', 'Content-Type': 'application/json' },
      body: JSON.stringify(
        i
          ? {
              ...body,
              tekrar:
                'Farklı bir soru ve üç farklı yanıt yaz. Şu soruları tekrarlama: ' +
                history.map((t) => t.question.slice(0, 110)).join(' '),
            }
          : body,
      ),
    });
    if (!res.ok) throw Error('scene');
    const row = await res.json();
    if (last) row.kaynak = '0';
    const turn = readScene(row, model, n);
    const clean = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[^\p{L}0-9]/gu, '');
    if (
      new Set(turn.lines.map(clean)).size === 3 &&
      !history.some((t) => clean(t.question) === clean(turn.question))
    )
      return turn;
  }
  throw Error('repeat');
}
