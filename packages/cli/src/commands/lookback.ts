import { readdirSync, statSync } from 'node:fs';
import {
  classifyTool,
  isNever,
  nameOf,
  packLook,
  type Classified,
  type Host,
  type Look,
} from '@forenod/taxonomy';
import { realHost, repoRoot } from '../host.ts';
import { eachLine } from '../lines.ts';
import { config, existsSync, home, join } from '../store.ts';
import { bold, dim, interactive, lang, rule, say, t, table, yes } from '../ui.ts';
import { open } from './account.ts';
import type { Flags } from './index.ts';

export interface Lookback {
  sessions: number;
  of: number;
  calls: number;
  asked: number;
  no: number;
  first: number;
  last: number;
  modes: Record<string, number>;
  types: Map<string, { n: number; asked: number; no: number }>;
  never: number;
  /** where the questions were among everything that was done, in order of time */ at: number[];
  ms: number;
}
/** The same folders come up thousands of times in a history, so each one is looked at once. */
function remembering(h: Host): Host {
  const once = <T>(f: (p: string) => T): ((p: string) => T) => {
    const seen = new Map<string, T>();
    return (p) => {
      if (!seen.has(p)) seen.set(p, f(p));
      return seen.get(p)!;
    };
  };
  const read = once((p) => h.read(p));
  const open = once((p) => h.hides!(p, true));
  const shut = once((p) => h.hides!(p, false));
  const remotes = new Map<string, boolean>();
  return {
    ...h,
    real: once((p) => h.real(p)),
    kind: once((p) => h.kind(p)),
    hides: (p, hidden) => (hidden ? open : shut)(p),
    pushesPlainly: once((p) => h.pushesPlainly!(p)),
    list: once((p) => h.list!(p)),
    isRemote: (root, name) => {
      const k = `${root}\n${name}`;
      if (!remotes.has(k)) remotes.set(k, h.isRemote!(root, name));
      return remotes.get(k)!;
    },
    read: (p, max = 512_000) => {
      const t = read(p);
      return t !== null && t.length <= max ? t : null;
    },
  };
}
/**
 * Claude Code keeps its own history on this computer. This reads it, here, and counts: what ran, what was asked, what was refused.
 * Nothing is sent, nothing is kept, and nothing in it can unlock anything, because none of it was sealed beforehand.
 */
export function look(
  dir = join(process.env.CLAUDE_CONFIG_DIR || join(home(), '.claude'), 'projects'),
  budget = 20_000,
  days = 60,
  each: (done: number, of: number) => void = () => {},
): Lookback {
  const t0 = Date.now();
  const host = remembering(realHost());
  const out: Lookback = {
    sessions: 0,
    of: 0,
    calls: 0,
    asked: 0,
    no: 0,
    first: Infinity,
    last: 0,
    modes: {},
    types: new Map(),
    never: 0,
    at: [],
    ms: 0,
  };
  const when: number[] = [];
  const asked = new Set<number>();
  if (!existsSync(dir)) return out;
  const files = readdirSync(dir)
    .flatMap((d) => {
      const p = join(dir, d);
      try {
        return statSync(p).isDirectory()
          ? readdirSync(p)
              .filter((f) => f.endsWith('.jsonl'))
              .map((f) => ({ p: join(p, f), m: statSync(join(p, f)).mtimeMs }))
          : [];
      } catch {
        return [];
      }
    })
    .filter((f) => t0 - f.m < days * 86_400_000)
    .sort((a, b) => b.m - a.m);
  out.of = files.length;
  const roots = new Map<string, ReturnType<typeof repoRoot>>();
  for (const f of files) {
    if (Date.now() - t0 > budget) break;
    each(out.sessions, files.length);
    out.sessions++;
    const calls = new Map<string, { c: Classified; i: number }>();
    eachLine(f.p, ['"tool_use"', '"permissionDecision"', '"toolDenialKind"', '"permissionMode"'], (l) => {
      if (Date.now() - t0 > budget) return false;
      let y: any;
      try {
        y = JSON.parse(l);
      } catch {
        return;
      }
      if (typeof y.permissionMode === 'string')
        out.modes[y.permissionMode] = (out.modes[y.permissionMode] ?? 0) + 1;
      const ct = y.message?.content;
      if (!Array.isArray(ct)) return;
      const at = Date.parse(y.timestamp ?? '');
      if (at) {
        out.first = Math.min(out.first, at);
        out.last = Math.max(out.last, at);
      }
      for (const b of ct) {
        if (b.type === 'tool_use') {
          const cwd = y.cwd ?? home();
          let r = roots.get(cwd);
          if (!r) roots.set(cwd, (r = repoRoot(cwd)));
          let c: Classified | null = null;
          try {
            c = classifyTool({
              tool: b.name,
              input: b.input ?? {},
              place: { cwd, root: r.root, home: home(), git: r.git },
              host,
            });
          } catch {
            /* not worth stopping for */
          }
          if (!c) continue;
          calls.set(b.id, { c, i: out.calls });
          when.push(at || 0);
          out.calls++;
          if (isNever(c.type)) out.never++;
          const x = out.types.get(c.type) ?? { n: 0, asked: 0, no: 0 };
          x.n++;
          out.types.set(c.type, x);
        } else if (b.type === 'tool_result') {
          const s = String(y.permissionDecision?.source ?? '');
          const no = s === 'user_reject' || y.toolDenialKind === 'user-rejected';
          if (!/^user/.test(s) && !no) continue;
          // a question the agent had for you (which colour, which plan) is answered the same way, but it asks no permission
          const hit = calls.get(b.tool_use_id);
          if (!hit || asked.has(hit.i)) continue;
          asked.add(hit.i);
          out.asked++;
          if (no) out.no++;
          const x = out.types.get(hit.c.type)!;
          x.asked++;
          if (no) x.no++;
        }
      }
    });
  }
  // sessions overlap, so everything is put in one row by its time
  const order = when.map((_, i) => i).sort((a, b) => when[a]! - when[b]! || a - b);
  order.forEach((i, place) => {
    if (asked.has(i)) out.at.push(place);
  });
  out.ms = Date.now() - t0;
  return out;
}
/** Only numbers and names of kinds: what goes into the picture. */
export const pictured = (r: Lookback): Look => ({
  calls: r.calls,
  asked: r.asked,
  no: r.no,
  days: Math.max(1, Math.round((r.last - r.first) / 86_400_000)),
  sessions: r.sessions,
  never: r.never,
  auto: autoShare(r) > 0.5,
  kinds: [...r.types].map(([type, v]) => ({ type, n: v.n, asked: v.asked })),
  at: r.at,
});
const autoShare = (r: Lookback): number =>
  (r.modes.auto ?? 0) /
  Math.max(
    1,
    Object.values(r.modes).reduce((a, n) => a + n, 0),
  );
const num = (n: number): string => n.toLocaleString(lang() === 'tr' ? 'tr-TR' : 'en-GB');
export async function lookback(f: Flags = {}): Promise<number> {
  say(
    `${bold(t('Looking back', 'Geriye bakış'))}  ${dim(t('at the history Claude Code keeps on this computer. Nothing leaves it.', 'Claude Code’un bu bilgisayarda tuttuğu geçmiş. Hiçbir şey dışarı çıkmaz.'))}`,
  );
  say();
  // a long history takes a few seconds, so say how far it is
  const live = !!process.stdout.isTTY;
  const r = look(undefined, undefined, undefined, (n, of) => {
    if (live) process.stdout.write(`\r${dim(`${num(n)} / ${num(of)}`)} `);
  });
  if (live) process.stdout.write('\r\x1b[K');
  if (!r.calls) {
    say(t('There is no history here to look at yet.', 'Burada bakılacak bir geçmiş yok henüz.'));
    return 0;
  }
  const span = pictured(r).days;
  const no = r.no
    ? t(`You said no ${bold(num(r.no))} time${r.no === 1 ? '' : 's'}.`, `${bold(num(r.no))} kez hayır dedin.`)
    : t('You never said no.', 'Hiç hayır demedin.');
  say(
    t(
      `In ${num(span)} day${span === 1 ? '' : 's'} your agent did ${bold(num(r.calls))} thing${r.calls === 1 ? '' : 's'}. ${r.asked ? `It asked you ${bold(r.asked === 1 ? 'once' : `${num(r.asked)} times`)}. ${no}` : 'It never asked you.'}`,
      `${num(span)} günde ajanın ${bold(num(r.calls))} iş yaptı. ${r.asked ? `Bunların ${bold(num(r.asked))} tanesini sana sordu. ${no}` : 'Hiçbirini sana sormadı.'}`,
    ),
  );
  say();
  const top = [...r.types].sort((a, b) => b[1].n - a[1].n).slice(0, 10);
  const max = top[0]![1].n;
  table(
    top.map(([k, v]) => [
      nameOf(k, lang()),
      num(v.n),
      '█'.repeat(Math.max(1, Math.round((v.n / max) * 24))),
      v.asked
        ? t(
            `asked ${num(v.asked)}${v.no ? `, no ${num(v.no)}` : ''}`,
            `sordu ${num(v.asked)}${v.no ? `, hayır ${num(v.no)}` : ''}`,
          )
        : dim(t('never asked', 'hiç sormadı')),
    ]),
  );
  say();
  rule();
  if (r.never)
    say(
      t(
        `${num(r.never)} of them were of a kind Forenod would always ask about: deleting, leaving the repo, sending, or something it can’t read.`,
        `${num(r.never)} tanesi Forenod’un her zaman soracağı türdendi: silme, deponun dışına çıkma, gönderme ya da okuyamadığı bir şey.`,
      ),
    );
  if (autoShare(r) > 0.5)
    say(
      t(
        'Most of this ran in auto mode. There Forenod works the other way round: it can stop and ask where you’d want it to.',
        'Çoğu otomatik modda çalıştı. Orada Forenod ters yönde çalışır: istediğin yerde durup sorabilir.',
      ),
    );
  say(
    dim(
      t(
        `Read ${r.sessions} of ${r.of} sessions in ${(r.ms / 1000).toFixed(1)} s. This is only a look: nothing here was sealed beforehand, so it earns nothing.`,
        `${r.of} oturumun ${r.sessions} tanesi ${(r.ms / 1000).toFixed(1)} saniyede okundu. Bu yalnızca bir bakış: hiçbiri önceden mühürlenmedi, o yüzden hiçbir izin kazandırmaz.`,
      ),
    ),
  );
  // behind the # the browser keeps it to itself: the picture is drawn on this computer too
  const url = `${String(f.server || config()?.app || 'https://forenod.com').replace(/\/+$/, '')}/lookback#${packLook(pictured(r))}`;
  if (f.link) say(url);
  else if (interactive()) {
    say();
    if (await yes(t('See it as one picture?', 'Tek bir resim olarak göstereyim mi?'), { dflt: true }))
      open(url);
  }
  return 0;
}
