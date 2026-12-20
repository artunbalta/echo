import { applyEdits, modify, parse, type FormattingOptions, type ParseError } from 'jsonc-parser';
import { chmodSync, realpathSync, statSync } from 'node:fs';
import { self } from '../net.ts';
import { at, existsSync, join, readJson, readText, rmSync, writeJson, writeText } from '../store.ts';
import { shaText } from '@forenod/record';

const quote = (s: string): string =>
  /^[\w@%+=:,./-]+$/.test(s) ? s : `"${s.replace(/(["\\$`])/g, '\\$1')}"`;
/** The whole path goes into the settings, so it works whatever PATH an agent starts with. */
export const commandLine = (rest: string): string => [...self().map(quote), rest].join(' ');
const OURS =
  /(?:forenod[^\s"']*|packages\/cli\/src\/main\.ts)["']?\s+(?:hook\s+(?:claude|codex|cursor)\b|statusline\b)/;
/** One of our lines in somebody's settings, by the program's name or by the way it would start itself now. Nothing else is ever touched. */
export const ours = (line: unknown): boolean =>
  typeof line === 'string' &&
  (OURS.test(line) || line.startsWith(commandLine('hook ')) || line.startsWith(commandLine('statusline')));
/** Keep the file looking the way its owner left it. */
function style(text: string): FormattingOptions {
  const m = /\n([ \t]+)"/.exec(text);
  const ind = m?.[1] ?? '  ';
  return {
    insertSpaces: !ind.startsWith('\t'),
    tabSize: ind.startsWith('\t') ? 1 : ind.length,
    eol: text.includes('\r\n') ? '\r\n' : '\n',
  };
}
export function readConfig(text: string, path: string): any {
  const errors: ParseError[] = [];
  const v = parse(text || '{}', errors, { allowTrailingComma: true });
  if (errors.length || v === null || typeof v !== 'object' || Array.isArray(v))
    throw new Error(`${path} is not valid JSON, so nothing was changed.`);
  return v;
}
export const set = (text: string, path: (string | number)[], value: unknown, insert = false): string =>
  applyEdits(
    text,
    modify(text, path, value, {
      formattingOptions: style(text),
      ...(insert ? { isArrayInsertion: true } : {}),
    }),
  );

export type HookGroup = { matcher?: string; hooks: { type: string; command: string; timeout: number }[] };
/** Add our hooks next to whatever is there, replacing only older ones of our own. */
export function withHooks(text: string, path: string, mine: Record<string, HookGroup>): string {
  let out = withoutHooks(text || '{}\n', path);
  for (const [ev, g] of Object.entries(mine)) {
    const now = readConfig(out, path).hooks?.[ev];
    if (now !== undefined && !Array.isArray(now))
      throw new Error(`"hooks.${ev}" in ${path} is not a list, so nothing was changed.`);
    out = now ? set(out, ['hooks', ev, now.length], g, true) : set(out, ['hooks', ev], [g]);
  }
  return out.endsWith('\n') ? out : out + '\n';
}
export function withoutHooks(text: string, path: string): string {
  let out = text;
  for (;;) {
    const h = readConfig(out, path).hooks;
    let hit: (string | number)[] | null = null;
    if (h && typeof h === 'object')
      for (const [ev, gs] of Object.entries<any>(h)) {
        if (!Array.isArray(gs)) continue;
        for (const [i, g] of gs.entries()) {
          const direct = ours(g?.command);
          const k = Array.isArray(g?.hooks) ? g.hooks.findIndex((x: any) => ours(x?.command)) : -1;
          if (direct || k >= 0) {
            hit =
              direct || g.hooks.length === 1
                ? gs.length === 1
                  ? ['hooks', ev]
                  : ['hooks', ev, i]
                : ['hooks', ev, i, 'hooks', k];
            break;
          }
        }
        if (hit) break;
      }
    if (!hit) break;
    out = set(out, hit, undefined);
  }
  const h = readConfig(out, path).hooks;
  if (h && typeof h === 'object' && !Object.keys(h).length && text !== out)
    out = set(out, ['hooks'], undefined);
  return out;
}

interface Backup {
  path: string;
  existed: boolean;
  before: string;
  after: string;
  at: string;
}
const file = (name: string): string => join(at.backups(), `${name}.json`);
/** Somebody else's file keeps its permissions, and a link to it stays a link. */
function put(path: string, text: string, fresh = 0o644): void {
  let p = path,
    mode: number | null = null;
  try {
    p = realpathSync(path);
    mode = statSync(p).mode & 0o777;
  } catch {
    /* a new file */
  }
  writeText(p, text, mode ?? fresh);
  if (mode !== null) chmodSync(p, mode);
}
/** Write, after keeping the original. If the file is still exactly as we left it last time, the older original stays the original. */
export function change(name: string, path: string, next: string, fresh?: number): void {
  const now = readText(path);
  const b = readJson<Backup>(file(name));
  const same = b && now !== null && b.path === path && shaText(now) === b.after;
  writeJson(file(name), {
    path,
    existed: same ? b.existed : now !== null,
    before: same ? b.before : (now ?? ''),
    after: shaText(next),
    at: new Date().toISOString(),
  } satisfies Backup);
  put(path, next, fresh);
}
/** Put the original back byte for byte when nobody has changed the file since; otherwise take out only what is ours. */
export function undo(
  name: string,
  remove: (text: string) => string,
  path: string,
): 'restored' | 'cleaned' | 'nothing' {
  const b = readJson<Backup>(file(name));
  const p = b?.path ?? path;
  const now = readText(p);
  if (now === null) {
    rmSync(file(name), { force: true });
    return 'nothing';
  }
  if (b && shaText(now) === b.after) {
    if (b.existed) put(p, b.before);
    else rmSync(p, { force: true });
    rmSync(file(name), { force: true });
    return 'restored';
  }
  const next = remove(now);
  if (next !== now) put(p, next);
  rmSync(file(name), { force: true });
  return next !== now ? 'cleaned' : 'nothing';
}
export { existsSync };
