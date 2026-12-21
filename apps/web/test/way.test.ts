import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Yours from '../src/components/app/Yours';
import Agent from '../src/components/landing/Agent';
import Teams from '../src/components/landing/Teams';
import Loss, { type LossCurve } from '../src/components/live/Loss';
import Inside from '../src/components/street/Inside';
import KnowsYou, { KNOWS_AT, knowsLine, knowsStep } from '../src/components/world/KnowsYou';
import type { Reading } from '../src/components/live/reading';
import PreviewGate from '../src/components/world/PreviewGate';
import type { Where } from '../src/components/Connect';

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const draw = (type: any, props: object) => renderToStaticMarkup(createElement(type, props));
const NONE: LossCurve = { me: new Float32Array(0), general: new Float32Array(0), n: new Uint16Array(0) };
const PUBLIC: Where = { install: 'npm i -g forenod', server: '', mcp: 'https://mcp.forenod.com/mcp' };

describe('how wrong it was', () => {
  it('is drawn at once on the landing: before the network has said anything, there is a chart, never a hole', () => {
    for (const lang of ['en', 'tr'] as const) {
      const html = draw(Inside, { lang });
      const col = html.slice(html.indexOf(lang === 'en' ? 'How wrong it was' : 'Ne kadar yanıldı'));
      expect(col).toMatch(/^[^]*?data-loss-frame=""[^]*?<svg/);
    }
    expect(src('components/street/Inside.tsx')).not.toMatch(/s\.wait\b/);
  });
  it('draws an empty chart with what it waits for in it, when asked to; the old line otherwise', () => {
    const frame = draw(Loss, { curve: NONE, lang: 'en', frame: 'Waking up.' });
    expect(frame).toContain('data-loss-frame');
    expect(frame).toContain('<svg');
    expect(frame).toContain('Waking up.');
    expect(draw(Loss, { curve: NONE, lang: 'en' })).not.toContain('<svg');
  });
});

describe('the landing leads', () => {
  it('says the way in steps one can take: play, thirty seconds, connect, keep playing', () => {
    const html = draw(Agent, { lang: 'en', where: PUBLIC });
    const steps = html.match(/<li[^>]*>[^]*?<\/li>/g)?.map((l) => l.replace(/<[^>]+>/g, '')) ?? [];
    expect(steps.slice(0, 4).map((l) => l.split('.')[0])).toEqual([
      'Play',
      'Thirty seconds',
      'Connect your agent',
      'Keep playing',
    ]);
    expect(html).toContain('href="/games"');
  });
  it('has no price table in the team band: the sizes are on /pricing', () => {
    for (const lang of ['en', 'tr'] as const) {
      const html = draw(Teams, { lang, command: 'npx forenod learn github --test' });
      expect(html).not.toContain('<table');
      expect(html).not.toContain('href="/pricing"');
    }
  });
});

describe('the card in the world', () => {
  it('comes after thirty seconds of play, again after five minutes only if the corner may say more, never once put away', () => {
    expect(KNOWS_AT).toEqual([30, 300]);
    expect(knowsStep(0, 0)).toBe(0);
    expect(knowsStep(29.9, 0)).toBe(0);
    expect(knowsStep(30, 0, 'new')).toBe(1);
    expect(knowsStep(299, 0, 'better')).toBe(1);
    // five minutes are not enough by themselves: the clock never says it knows anybody
    expect(knowsStep(300, 0, 'new')).toBe(1);
    expect(knowsStep(300, 0, 'same')).toBe(1);
    expect(knowsStep(900, 1, 'same')).toBe(0);
    expect(knowsStep(300, 0, 'better')).toBe(2);
    expect(knowsStep(300, 1, 'knows')).toBe(2);
    expect(knowsStep(120, 1, 'better')).toBe(0);
    expect(knowsStep(900, 2, 'knows')).toBe(0);
  });
  it('says no more than the corner: learning at first, then the measured share or what it knows by the rule', () => {
    const r = (stage: Reading['stage'], share = 0, knows: Reading['knows'] = []): Reading => ({
      stage,
      share,
      knows,
      seconds: 400,
    });
    expect(knowsLine(1, r('new'), 'en')).toBe('It is learning you.');
    expect(knowsLine(1, r('new'), 'tr')).toBe('Seni öğreniyor.');
    expect(knowsLine(2, r('better', 0.12), 'en')).toBe(
      'It is 12% less surprised by you than by people in general.',
    );
    expect(knowsLine(2, r('better', 0.12), 'tr')).toBe(
      'Sana, genel olarak insanlara göre %12 daha az şaşırıyor.',
    );
    expect(knowsLine(2, r('knows', 0.2, ['body']), 'en')).toBe('Knows how you walk.');
    expect(knowsLine(2, r('knows', 0.2, ['body']), 'tr')).toBe('Nasıl yürüdüğünü biliyor.');
    for (const f of [
      'components/world/KnowsYou.tsx',
      'components/landing/Agent.tsx',
      'app/(site)/app/page.tsx',
    ])
      expect(src(f)).not.toMatch(/knows you (a little|better now)|biraz tanı|daha iyi tanıyor/i);
  });
  it('shows nothing before this browser is read, so a card put away never flashes', () => {
    expect(draw(KnowsYou, { lang: 'en', report: { seconds: 400 } })).toBe('');
  });
  it('is mounted in one line, in the corner that hides with the panels and the consent question', () => {
    expect(src('components/world/Learning.tsx').match(/<KnowsYou /g)).toHaveLength(1);
  });
});

describe('/app', () => {
  const page = src('app/(site)/app/page.tsx');
  it('is one column in the order of the way through, with no card beside it', () => {
    expect(page).toContain('data-one-column');
    expect(page).not.toMatch(/<Desk\b|<Curve\b/);
    const at = (x: string) => page.indexOf(x);
    expect(at('id="echo"')).toBeGreaterThan(0);
    expect(at('id="echo"')).toBeLessThan(at('id="agent"'));
    expect(at('id="agent"')).toBeLessThan(at('/app/settings'));
  });
  it('has no bar at the top when signed in', () => {
    expect(src('components/Site.tsx')).toMatch(/\{!app && \(\s*<nav aria-label=\{t\('Main'/);
  });
  it('keeps every page it had, one press from it: the record, the settings, the bill, and taking back', () => {
    for (const r of [
      '',
      'ask-first',
      'billing',
      'echo',
      'health',
      'offers/[id]',
      'record',
      'settings',
      'team',
      'team/friday',
      'week',
    ])
      expect(
        existsSync(new URL(`../src/app/(site)/app/${r}${r ? '/' : ''}page.tsx`, import.meta.url)),
        r,
      ).toBe(true);
    for (const href of [
      '/app/record',
      '/app/settings',
      '/app/billing',
      '/app/week',
      '/app/ask-first',
      '/app/echo',
      '/me',
    ])
      expect(page, href).toContain(`href="${href}"`);
    // what was handed over is taken back from the map of it, and everything stops from one button
    expect(page).toMatch(/<Map\b/);
    expect(page).toMatch(/<Pause\b/);
  });
  it('shows your echo first, drawn as the landing draws it, with one way to go on', () => {
    for (const lang of ['en', 'tr'] as const) {
      const html = draw(Yours, { lang, arrow: null });
      expect(html).toContain('data-loss-frame');
      expect(html).toContain(lang === 'en' ? 'Where your point is' : 'Noktan nerede');
      expect(html).toMatch(/class="btn" href="\/parcel\//);
      expect(html).toContain('href="/games"');
    }
  });
});

describe('play', () => {
  it('leads into the world or to a game, and never into the sixteen questions', () => {
    const root = new URL('../src/', import.meta.url);
    const ferry = /["'`]\/play(\?more=1)?["'`]/;
    const found = (readdirSync(root, { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f) && !f.startsWith('app/(site)/play/'))
      .filter((f) => ferry.test(readFileSync(new URL(f, root), 'utf8')));
    // nothing leads there any more, not the ferry's own result and not the owner of a duel (2026-12-21)
    expect(found).toEqual([]);
    expect(src('components/game/Duel.tsx')).toContain('href={OPEN_VILLAGE_PATH}');
    for (const f of [
      'components/landing/Hero.tsx',
      'app/(site)/c/[id]/page.tsx',
      'app/(site)/me/page.tsx',
      'components/world/VillageLoad.tsx',
      'components/world/PreviewGate.tsx',
    ])
      expect(src(f), f).not.toMatch(/Last Ferry|Son Vapur/);
  });
  it('asks nobody the sixteen: the address goes on to the games, five more go there too, a friend’s old link to where it was written', () => {
    const page = src('app/(site)/play/page.tsx');
    expect(page).toContain("if (kind === 'more') redirect('/games');");
    expect(page).toContain("if (kind === 'onboarding' && !past?.ok) return <Away />;");
    expect(page).toContain("'/echo/first'+location.hash:'/games'");
  });
  it('never sends the world to the old ferry: not the card after a look, not meeting your echo, not leaving', () => {
    const gate = draw(PreviewGate, { why: 'ended', cell: '84dcee5ffffffff', onEnter: () => {} });
    expect(gate).toContain('href="/games"');
    expect(gate).toContain('>Forenod</a>');
    expect(gate).not.toMatch(/href="\/echo/);
    expect(gate).toContain('data-try-echo');
    expect(draw(PreviewGate, { why: 'unavailable', cell: '84dcee5ffffffff', onEnter: () => {} })).toContain(
      'data-gate-games',
    );
    expect(src('components/world/MeetYourEcho.tsx')).not.toContain('/echo/first');
    expect(src('components/planet/ParcelCanvas.tsx')).not.toMatch(/assign\("\/echo"\)/);
  });
  it('has the games one press away: in the bar after the world, on the page about you, under a shared number, and when the village will not open', () => {
    expect(src('components/Site.tsx')).toMatch(
      /to\(OPEN_VILLAGE_PATH, t\('World', 'Dünya'\)\)\}\s*\{to\('\/games', t\('Games', 'Oyunlar'\)\)/,
    );
    for (const f of [
      'app/(site)/me/page.tsx',
      'app/(site)/c/[id]/page.tsx',
      'components/world/VillageLoad.tsx',
    ])
      expect(src(f), f).toContain('href="/games"');
  });
});

describe('the games tab in the world', () => {
  it('is never there in a night, a study, a preview or a demo: a guest of a night stays in the night, and nothing there is learned', () => {
    const page = src('components/planet/ParcelCanvas.tsx');
    expect(page.match(/<GamesRail\b/g)).toHaveLength(1);
    const mounted = page.slice(page.lastIndexOf('{', page.indexOf('<GamesRail')), page.indexOf('<GamesRail'));
    for (const not of ['pilot', 'preview', 'demo', 'night'])
      expect(mounted, not).toMatch(new RegExp(`\\b${not}\\b`));
  });
});
