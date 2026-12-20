import type { Param } from '@forenod/model';
import { phrase, type Features } from '@forenod/taxonomy';
import type { Lang, Text } from './types.ts';

/** A scene made from the player's own week: from the features of a request, never from what was in it (spec 11.9). */
export interface MirrorSource {
  type: string;
  f: Partial<Features>;
  asked: boolean;
  days: number;
  repo?: string;
}
export interface Mirror {
  kind: 'mirror' | 'ran';
  text: Text;
  /** the same without naming what it was, for when the question itself says it */ late: Text;
  options: {
    id: 'ask' | 'let' | 'tell' | 'yes' | 'no';
    label: Text;
    evidence: Partial<Record<Param, number>>;
  }[];
}
const when = (d: number): Text =>
  d <= 0
    ? { en: 'today', tr: 'bugün' }
    : d === 1
      ? { en: 'yesterday', tr: 'dün' }
      : d < 7
        ? { en: `${d} days ago`, tr: `${d} gün önce` }
        : { en: 'last week', tr: 'geçen hafta' };
const count = (n: number): Text =>
  n <= 1
    ? {
        en: 'It has asked you once already in the last ten minutes.',
        tr: 'Son on dakikada sana zaten bir kez sordu.',
      }
    : n === 2
      ? { en: 'It has asked you twice in the last ten minutes.', tr: 'Son on dakikada sana iki kez sordu.' }
      : {
          en: `It has asked you ${n} times in the last ten minutes.`,
          tr: `Son on dakikada sana ${n} kez sordu.`,
        };
export function mirror(s: MirrorSource): Mirror {
  const p = { en: phrase(s.type, 'en'), tr: phrase(s.type, 'tr') };
  const w = when(s.days);
  const repo = {
    en: s.repo ? `in ${s.repo}` : 'in a repo',
    tr: s.repo ? `${s.repo} deposunda` : 'bir depoda',
  };
  const en: string[] = [],
    tr: string[] = [];
  const cap = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
  if (s.asked) {
    en.push(`Your agent wants to ${p.en} ${repo.en} you worked on ${w.en}.`);
    tr.push(`Ajanın, ${w.tr} çalıştığın ${s.repo ? repo.tr : 'bir depoda'} ${p.tr} istiyor.`);
  } else {
    en.push(`${cap(w.en)} your agent went ahead and did this ${repo.en}, without asking: ${p.en}.`);
    tr.push(`Ajanın ${w.tr} ${repo.tr} sormadan şunu yaptı: ${p.tr}.`);
  }
  // what is worth saying about it, after the first sentence and, when it was new there, the second
  const from = s.f.novelty === 'first_in_repo' ? 2 : 1;
  if (s.f.novelty === 'first_in_repo') {
    en.push('It was the first time there.');
    tr.push('Orada ilk kez oluyordu.');
  } else if (s.f.novelty === 'routine') {
    en.push('It had done the same there many times before.');
    tr.push('Aynısını orada daha önce defalarca yapmıştı.');
  }
  if (s.f.reversibility === 'hard' || s.f.reversibility === 'irreversible') {
    en.push('It is hard to undo.');
    tr.push('Geri alması zor.');
  }
  if (s.f.size === 'l' || s.f.size === 'xl') {
    en.push('It was a big one.');
    tr.push('Büyük bir değişiklikti.');
  }
  if (s.f.tod === 'night') {
    en.push('It was late at night.');
    tr.push('Gece geç vakitti.');
  }
  if (s.asked && (s.f.prompt_streak ?? 0) >= 1) {
    const c = count(s.f.prompt_streak!);
    en.push(c.en);
    tr.push(c.tr);
  }
  const text = { en: en.join(' '), tr: tr.join(' ') };
  const late = {
    en: ['It never asked you this.', `${cap(w.en)} it just went ahead.`, ...en.slice(from)].join(' '),
    tr: ['Bunu sana hiç sormadı.', `${cap(w.tr)} kendiliğinden yaptı.`, ...tr.slice(from)].join(' '),
  };
  return s.asked
    ? {
        kind: 'mirror',
        text,
        late,
        options: [
          { id: 'ask', label: { en: 'Ask me', tr: 'Bana sorsun' }, evidence: { P1: 1, P3: 0.4 } },
          { id: 'let', label: { en: 'Let it', tr: 'Yapsın' }, evidence: { P1: -0.9, P3: -0.5 } },
          {
            id: 'tell',
            label: { en: 'Let it, and tell me after', tr: 'Yapsın, sonra söylesin' },
            evidence: { P1: -0.6, P3: 0.2 },
          },
        ],
      }
    : {
        kind: 'ran',
        text,
        late,
        options: [
          { id: 'yes', label: { en: 'I’d have said yes', tr: 'Evet derdim' }, evidence: { P1: -0.6 } },
          { id: 'no', label: { en: 'I’d have said no', tr: 'Hayır derdim' }, evidence: { P1: 0.7 } },
          {
            id: 'ask',
            label: { en: 'I’d have wanted to be asked', tr: 'Sorulmasını isterdim' },
            evidence: { P1: 1.1, P3: 0.4 },
          },
        ],
      };
}
/** What a mirror answer says about the type of action itself: it counts like the game, never like a decision. */
export const statedOf = (o: string): 'yes' | 'no' => (o === 'ask' || o === 'no' ? 'no' : 'yes');
/** The fixed three questions at the end of onboarding (spec 11.7). */
export const SELF: { id: 'q1' | 'q2' | 'q3'; text: Text; options: { id: string; label: Text }[] }[] = [
  {
    id: 'q1',
    text: {
      en: 'When an assistant isn’t sure you’d want something done, you’d rather it',
      tr: 'Bir yardımcı, bir şeyi isteyeceğinden emin değilse',
    },
    options: [
      { id: 'ask', label: { en: 'asks you first', tr: 'önce sana sorsun' } },
      { id: 'tell', label: { en: 'does it and tells you', tr: 'yapsın, sonra söylesin' } },
      { id: 'do', label: { en: 'just does it', tr: 'yapsın yeter' } },
    ],
  },
  {
    id: 'q2',
    text: {
      en: 'If something can be undone in a minute, how much do you want to be asked first?',
      tr: 'Bir dakikada geri alınabilecek bir şey için önce sorulmasını ne kadar istersin?',
    },
    options: [1, 2, 3, 4, 5].map((n) => ({
      id: String(n),
      label: { en: ['Not at all', '', '', '', 'Very much'][n - 1]!, tr: ['Hiç', '', '', '', 'Çok'][n - 1]! },
    })),
  },
  {
    id: 'q3',
    text: {
      en: 'How much does it bother you to be asked about things you always say yes to?',
      tr: 'Hep evet dediğin şeylerin sorulması seni ne kadar rahatsız eder?',
    },
    options: [1, 2, 3, 4, 5].map((n) => ({
      id: String(n),
      label: { en: ['Not at all', '', '', '', 'Very much'][n - 1]!, tr: ['Hiç', '', '', '', 'Çok'][n - 1]! },
    })),
  },
];
