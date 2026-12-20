/**
 * The sizes a team can take, as the billing page draws them (components/money/Sizes.tsx).
 *
 * A team may take its size while its thirty days are still running. Its first month begins that day and the days that were left
 * are gone, which nobody can see from the prices. So it is said where the size is chosen, before anything is pressed, and only then.
 *
 * Run:  cd apps/web && node --import tsx --test tests/sizes.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

(globalThis as unknown as { React: typeof React }).React = React;
const require = createRequire(import.meta.url);
// A style sheet is a name for each of its classes here, and nothing more.
require.extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};
const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime") as { AppRouterContext: React.Context<unknown> };
const loaded = (await import("../src/components/money/Sizes")).default as unknown as { default?: unknown };
const Sizes = (loaded.default ?? loaded) as React.FunctionComponent<Record<string, unknown>>;

const team = { people: 4, coming: 0, size: 25, over: 0, next: null, credit: 50_000, trial: false };
const draw = (lang: "en" | "tr", trying: boolean): string =>
  renderToStaticMarkup(
    createElement(AppRouterContext.Provider, { value: {} }, createElement(Sizes, { lang, team, trying, running: false, pro: false, open: true })),
  );
const SAID = {
  en: "If you take one now, its first month begins today, and the days left of the trial are not carried over.",
  tr: "Şimdi birini alırsan ilk ayı bugün başlar, denemeden kalan günler aktarılmaz.",
};

for (const lang of ["en", "tr"] as const)
  test(`a team that is trying it reads that the days left are gone, before it takes a size (${lang})`, () => {
    const html = draw(lang, true);
    assert.ok(html.includes(SAID[lang]), html);
    assert.ok(html.indexOf(SAID[lang]) < html.indexOf("<button"), "it is said after the first thing to press");
    assert.equal((html.match(/<button/g) ?? []).length, 3);
    assert.ok(!draw(lang, false).includes(SAID[lang]), "somebody who tries nothing is told of days they do not have");
  });
