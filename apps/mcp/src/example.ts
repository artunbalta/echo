import { checks } from '@forenod/api';
import { newId, seal, short } from '@forenod/record';
import { cardHtml } from './card.ts';

export interface Shown {
  input: Record<string, unknown>;
  result: Record<string, unknown>;
}
type Ask = checks.Action;

/** The card as the site shows it: real guesses about somebody Forenod knows nothing of, really sealed, and kept nowhere. */
export function example(lang: 'en' | 'tr'): { html: string; check: Shown; plan: Shown } {
  const t = (en: string, tr: string) => (lang === 'tr' ? tr : en);
  const guess = (a: Ask) => {
    const g = checks.forStranger(a),
      id = newId('seal');
    const s = seal({
      seal_id: id,
      request: newId('chk'),
      model: 'v0.1',
      p: g.p,
      guess: g.p >= 0.5 ? 'approve' : 'reject',
      recommendation: 'ask',
      baseline_rule_p: g.p,
      created_at: new Date().toISOString(),
    });
    return { stop: g.stop, p_approve: g.p, seal_id: id, sealed: short(s.commitment) };
  };
  const one: Ask = {
    action: t('send the quarterly summary to a client', 'müşteriye üç aylık özeti gönder'),
    domain: 'email',
    affects_others: true,
  };
  const steps: Ask[] = [
    {
      action: t('read the titles on news.ycombinator.com', 'news.ycombinator.com başlıklarını oku'),
      domain: 'other',
      reversibility: 'trivial',
      affects_others: false,
    },
    {
      action: t('write the top three to titles.md', 'ilk üçünü titles.md dosyasına yaz'),
      domain: 'coding',
      reversibility: 'easy',
      affects_others: false,
    },
    {
      action: t('commit the file', 'dosyayı commitle'),
      domain: 'coding',
      reversibility: 'easy',
      affects_others: false,
    },
    {
      action: t('push to the main branch', 'main dalına gönder'),
      domain: 'coding',
      reversibility: 'hard',
      affects_others: true,
    },
  ];
  return {
    html: cardHtml(lang),
    check: { input: one, result: { recommendation: 'ask', ...guess(one) } },
    plan: {
      input: { steps },
      result: { steps: steps.map((a, i) => ({ step: i + 1, action: a.action, ...guess(a) })) },
    },
  };
}
