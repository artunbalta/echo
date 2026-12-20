import type { Choice, Item, Text } from './types.ts';

/** Something they wrote in their own words after a scene that was about talking. */
export interface Said {
  text: string;
  ts: number;
}
const EMOJI = /\p{Extended_Pictographic}/u;
const HELLO =
  /^(hi|hey|hello|dear|good (morning|evening)|selam|merhaba|günaydın|iyi (akşamlar|günler)|canım|sevgili)\b/iu;
const THANKS = /(thank|cheers|grateful|teşekkür|sağ ol|sağol|eyvallah|eline sağlık|ellerine sağlık)/iu;
const KIND =
  /(please|sorry|love|lovely|hope|lütfen|rica|özür|kusura|sevgiler|güzel|umarım|öptüm|geçmiş olsun)/iu;
const count = (t: string): number => t.trim().split(/\s+/).filter(Boolean).length;
const warm = (t: string): number =>
  +HELLO.test(t) +
  +THANKS.test(t) +
  +KIND.test(t) +
  +EMOJI.test(t) +
  +/!/.test(t) +
  +(/\?\s*$/.test(t) && count(t) > 4);

/** Their own words count for how they talk, a little less than a choice does, because it is a machine that reads them. */
const VOICE: Item = {
  id: 'said.voice',
  options: [
    { id: 'a', evidence: { P14: 0.9 } },
    { id: 'b', evidence: { P14: -0.9 } },
  ],
  expected: { a: 0.5, b: 0.5 },
  calibration: null,
};
export function heard(said: Said[]): Choice[] {
  return said.flatMap((s) => {
    const w = warm(s.text),
      n = count(s.text);
    const option = w >= 2 || (w === 1 && n > 5) ? 'a' : w === 0 && n <= 8 ? 'b' : null;
    return option
      ? [{ scene: VOICE.id, option, item: { ...VOICE, name: s.text.trim() }, ts: s.ts, weight: 0.6 }]
      : [];
  });
}
/** How they write, in a few plain facts, once there are three lines to go by. Nothing is said that a person could not count themselves. */
export function voice(said: Said[]): ({ key: string } & Text)[] {
  const t = said.map((s) => s.text.trim()).filter(Boolean);
  if (t.length < 3) return [];
  const share = (f: (x: string) => boolean): number => t.filter(f).length / t.length;
  const n = [...t.map(count)].sort((a, b) => a - b)[Math.floor(t.length / 2)]!;
  const out: ({ key: string } & Text)[] = [];
  const add = (is: boolean, key: string, en: string, tr: string): void => {
    if (is) out.push({ key: `v:${key}`, en, tr });
  };
  add(n <= 6, 'short', 'Writes very short lines.', 'Çok kısa yazar.');
  add(n >= 16, 'long', 'Writes long, full sentences.', 'Uzun uzun, tam cümlelerle yazar.');
  add(
    share((x) => /^\p{Ll}/u.test(x)) >= 0.6,
    'lower',
    'Starts without a capital letter.',
    'Küçük harfle başlar.',
  );
  add(share((x) => !/[.!?…]$/.test(x)) >= 0.6, 'open', 'Leaves the full stop off.', 'Sona nokta koymaz.');
  add(share((x) => EMOJI.test(x)) >= 0.4, 'emoji', 'Uses emoji.', 'Emoji kullanır.');
  add(share((x) => /!/.test(x)) >= 0.5, 'loud', 'Uses exclamation marks.', 'Ünlem kullanır.');
  add(share((x) => HELLO.test(x)) >= 0.4, 'hello', 'Opens with a greeting.', 'Selamla başlar.');
  add(share((x) => THANKS.test(x)) >= 0.4, 'thanks', 'Says thank you often.', 'Sık teşekkür eder.');
  return out.slice(0, 4);
}
/** A few of their lines as they wrote them, the newest first, for an agent that writes in their name. */
export const samples = (said: Said[], n = 3): string[] =>
  [...said]
    .sort((a, b) => b.ts - a.ts)
    .map((s) => s.text.trim())
    .filter((x, i, a) => x && a.indexOf(x) === i)
    .slice(0, n);
