/**
 * The games page's evidence (C138) is the registered analysis's own result, to the person: every count it shows is read
 * back from research/deeds/runs/fingerprint-results.json, so a rerun that changes a number fails here first.
 */
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import facts from '../../src/components/games/evidence.json';
import Evidence from '../../src/components/games/Evidence';

interface Set_ {
  tasks: string[];
  A150: number;
  A522: number;
}
const results = JSON.parse(
  readFileSync(new URL('../../../../research/deeds/runs/fingerprint-results.json', import.meta.url), 'utf8'),
) as { n: { time1: number; retest: number }; sets: Record<string, Set_> };

describe('the evidence on /games', () => {
  it('counts the same people as the registered run', () => {
    expect(facts.people).toBe(results.n.retest);
    expect(facts.among).toBe(results.n.time1);
    for (const row of facts.rows) {
      const set = results.sets[row.set];
      expect(set, row.set).toBeDefined();
      expect(row.tasks).toBe(set.tasks.length);
      expect(row.found).toBe(Math.round(set.A150 * results.n.retest));
      expect(row.foundAmongAll).toBe(Math.round(set.A522 * results.n.retest));
    }
  });

  it('says in both languages that the numbers are the lab tasks’, not the games’', () => {
    const en = renderToStaticMarkup(createElement(Evidence, { lang: 'en' }));
    const tr = renderToStaticMarkup(createElement(Evidence, { lang: 'tr' }));
    expect(en).toContain('Not shown yet: that these two-minute games do the same.');
    expect(tr).toContain('Henüz gösterilmedi: iki dakikalık bu oyunların da aynısını yaptığı.');
    for (const html of [en, tr]) for (const r of facts.rows) expect(html).toContain(`<b>${r.found}</b>`);
  });
});
