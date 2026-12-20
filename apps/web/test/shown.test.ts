import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Connect, { TOOLS, type Where } from '../src/components/Connect';

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
// what the site tells anybody to run, as server/where.ts gives it on a laptop
const PUBLIC: Where = { install: 'npm i -g forenod', server: '', mcp: 'https://mcp.forenod.com/mcp' };

describe('the commands on the site', () => {
  const html = renderToStaticMarkup(createElement(Connect, { lang: 'en', where: PUBLIC }));
  it('are the ones anybody runs on their own computer, never this one’s paths and ports', () => {
    for (const w of ['npm i -g forenod', 'forenod init', 'https://mcp.forenod.com/mcp'])
      expect(html).toContain(w);
    for (const p of [
      'server/where.ts',
      'components/Connect.tsx',
      'components/landing/Agent.tsx',
      'components/landing/Teams.tsx',
      'components/look/LookBack.tsx',
      'app/(site)/page.tsx',
      'app/(site)/connect/page.tsx',
    ])
      expect(src(p), p).not.toMatch(/localhost|127\.0\.0\.1|\.tgz|homedir|Desktop\//);
    expect(src('server/where.ts')).toMatch(/if \(env\.local\) return PUBLIC;/);
  });
  it('sit in one place whichever agent is chosen: every pane is drawn, one is seen, the rest cannot be reached', () => {
    const panes = html.match(/<div[^>]*class="[^"]*pane_[^"]*"[^>]*>/g) ?? []; // `pane_`, not the panel around them
    expect(panes).toHaveLength(TOOLS.length);
    expect(panes.filter((d) => d.includes('data-on'))).toHaveLength(1);
    expect(panes.filter((d) => /\sinert(=""|\s|>)/.test(d))).toHaveLength(TOOLS.length - 1);
  });
});

describe('the prices', () => {
  it('say what each plan is for: Pro, your own echo; Team, your senior’s echo for everybody', () => {
    const s = src('components/money/Plans.tsx');
    expect(s).toMatch(/Your agent asks your echo\./);
    expect(s).toMatch(/Everybody’s agent asks your senior’s echo\./);
  });
  it('come from the one list the bills come from; the sizes are listed on the pricing page only', () => {
    expect(src('components/money/Plans.tsx')).toMatch(/SIZES\.map\(/);
    expect(src('components/landing/Teams.tsx')).not.toMatch(/SIZES/);
    // no figure typed by hand, in either language
    for (const p of ['components/landing/Teams.tsx', 'components/money/Plans.tsx'])
      expect(src(p), p).not.toMatch(/\$\d|\d \$|\d+ dolar/);
  });
});
