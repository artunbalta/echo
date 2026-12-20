import { label } from '@forenod/taxonomy';
import type { Decision } from './report.ts';
export interface Statement {
  key: string;
  en: string;
  tr: string;
  evidence: { n: number; yes?: number; types?: string[]; from: 'work' | 'game' | 'words' };
}
const low = (t: string, l: 'en' | 'tr') => {
  const s = label(t, l);
  return /^[A-ZÇĞİÖŞÜ][^A-ZÇĞİÖŞÜ]/.test(s)
    ? (l === 'tr' ? s[0]!.toLocaleLowerCase('tr') : s[0]!.toLowerCase()) + s.slice(1)
    : s;
};
/** A few plain sentences about how someone works, each resting on evidence they can open (spec 9.8). Work style only. */
export function statements(ds: Decision[]): Statement[] {
  const out: Statement[] = [];
  const real = ds.filter((d) => d.y !== null && !d.auto);
  const by = new Map<string, Decision[]>();
  for (const d of real) by.set(d.type, [...(by.get(d.type) ?? []), d]);
  const rate = (x: Decision[]) => x.filter((d) => d.y).length / x.length;
  for (const [t, x] of [...by].sort((a, b) => b[1].length - a[1].length)) {
    if (x.length < 8) continue;
    const r = rate(x);
    const yes = x.filter((d) => d.y).length;
    if (r >= 0.95)
      out.push({
        key: `yes:${t}`,
        en: `Says yes to this almost every time: ${low(t, 'en')}.`,
        tr: `Buna neredeyse her zaman evet der: ${low(t, 'tr')}.`,
        evidence: { n: x.length, yes, types: [t], from: 'work' },
      });
    else if (r <= 0.7)
      out.push({
        key: `no:${t}`,
        en: `Often says no to this, so ask first: ${low(t, 'en')}.`,
        tr: `Buna sık sık hayır der, önce sor: ${low(t, 'tr')}.`,
        evidence: { n: x.length, yes, types: [t], from: 'work' },
      });
  }
  const split = (key: string, test: (d: Decision) => boolean, en: string, tr: string, gap = 0.12) => {
    const a = real.filter(test),
      b = real.filter((d) => !test(d));
    if (a.length >= 10 && b.length >= 10 && rate(b) - rate(a) >= gap)
      out.push({ key, en, tr, evidence: { n: a.length, yes: a.filter((d) => d.y).length, from: 'work' } });
  };
  split(
    'new',
    (d) => d.f.novelty === 'first_in_repo',
    'Looks harder at anything that is new in a repo.',
    'Bir depoda ilk kez olan şeylere daha dikkatli bakar.',
  );
  split(
    'big',
    (d) => d.f.size === 'l' || d.f.size === 'xl',
    'Prefers small changes to big ones.',
    'Büyük değişiklik yerine küçük olanı tercih eder.',
  );
  split(
    'hard',
    (d) => d.f.reversibility === 'hard' || d.f.reversibility === 'irreversible',
    'Wants to be asked before anything that is hard to undo.',
    'Geri alması zor şeylerden önce sorulmasını ister.',
  );
  split(
    'streak',
    (d) => (d.f.prompt_streak ?? 0) >= 4,
    'Says no more often after several questions in a row, so group them.',
    'Arka arkaya sorulunca daha çok hayır der; soruları birleştir.',
    0.1,
  );
  return out.slice(0, 12);
}
