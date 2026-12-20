import { AGENTS } from '../agents/index.ts';
import { change, undo } from '../agents/files.ts';
import { Offline, call, signedIn } from '../net.ts';
import { at, config, existsSync, home, join, readText, readdirSync } from '../store.ts';
import { bold, diff, dim, interactive, ok, say, t, warn, yes } from '../ui.ts';
import { needSetup } from './everyday.ts';
import type { Flags } from './index.ts';

// The summary agents read, and the writer that puts it into CLAUDE.md or AGENTS.md (spec 9.8). Nothing is written before its owner has seen
// every line of it and said yes, and everything that was written can be taken out again.

const OPEN =
  '<!-- forenod: written with `forenod profile --write` from my own decisions. `forenod profile --remove` takes it out. -->';
const CLOSE = '<!-- /forenod -->';
const BLOCK = /\n*<!-- forenod: [^\n]*-->\n[\s\S]*?<!-- \/forenod -->\n?/g;

/** A file without our part, and otherwise as it was. */
export const withoutBlock = (text: string): string => {
  const rest = text.replace(BLOCK, '\n');
  return rest === text ? text : rest.replace(/^\n+/, '').replace(/\n+$/, '') + (rest.trim() ? '\n' : '');
};
export function withBlock(text: string, lines: string[], l: 'en' | 'tr'): string {
  const rest = withoutBlock(text).trimEnd();
  const head = l === 'tr' ? '## Nasıl çalışırım' : '## How I tend to work';
  const end =
    l === 'tr'
      ? 'Bu bilgi içindir, izin değildir: soracağın yerde yine sor.'
      : 'This is background, not permission: keep asking where you would ask.';
  return `${rest ? `${rest}\n\n` : ''}${OPEN}\n${head}\n\n${lines.map((x) => `- ${x}`).join('\n')}\n\n${end}\n${CLOSE}\n`;
}

interface Target {
  name: string;
  path: string;
  agent: string;
}
/** Where the agents on this computer read their owner's notes, or this project's, with --here. */
function targets(f: Flags): Target[] {
  const here = f.here === true;
  const claude = here
    ? join(process.cwd(), 'CLAUDE.md')
    : join(process.env.CLAUDE_CONFIG_DIR || join(home(), '.claude'), 'CLAUDE.md');
  const codex = here
    ? join(process.cwd(), 'AGENTS.md')
    : join(process.env.CODEX_HOME || join(home(), '.codex'), 'AGENTS.md');
  const tag = here
    ? `here_${process
        .cwd()
        .replace(/[^\w]+/g, '_')
        .slice(-80)}`
    : 'own';
  const all = [
    { name: `profile_claude_${tag}`, path: claude, agent: 'claude_code' },
    { name: `profile_codex_${tag}`, path: codex, agent: 'codex' },
  ];
  return all.filter((x) =>
    f.agent
      ? x.agent.startsWith(String(f.agent).replace('-', '_'))
      : AGENTS.find((a) => a.id === x.agent)?.found(),
  );
}
const tilde = (p: string): string => p.replace(process.env.HOME ?? '\0', '~');

export async function profile(f: Flags): Promise<number> {
  if (f.remove) return remove(f);
  if (needSetup()) return 1;
  const key = await signedIn().catch(() => null);
  if (!key) {
    warn(
      t(
        'Signed out, or no answer from the server. Try forenod login.',
        'Çıkış yapılmış ya da sunucu cevap vermiyor. forenod login dene.',
      ),
    );
    return 1;
  }
  let mine, plan;
  try {
    [mine, plan] = await Promise.all([
      call('/profile', { token: key }),
      call('/entitlements', { token: key }),
    ]);
  } catch (e) {
    if (e instanceof Offline) {
      warn(t('No answer from the server.', 'Sunucu cevap vermiyor.'));
      return 1;
    }
    throw e;
  }
  const l = config()?.lang === 'tr' ? 'tr' : 'en';
  const lines = ((mine.json?.lines ?? []) as { en: string; tr: string }[]).map((x) => x[l]);
  if (!lines.length) {
    say(
      t(
        'There is nothing to say about you yet. It takes a week or so of decisions, or the game.',
        'Hakkında henüz söylenecek bir şey yok. Bir haftalık karar ya da oyun gerekir.',
      ),
    );
    return 0;
  }
  if (!f.write) {
    say(bold(t('What your agents read about you', 'Ajanlarının senin hakkında okuduğu')));
    say();
    for (const x of lines) say(`  - ${x}`);
    say();
    say(
      dim(
        t(
          `Change or remove any line: ${config()!.app}/app/settings`,
          `Her satırı değiştirebilir ya da silebilirsin: ${config()!.app}/app/settings`,
        ),
      ),
    );
    say(
      dim(
        t(
          'Put it into CLAUDE.md and AGENTS.md: forenod profile --write',
          'CLAUDE.md ve AGENTS.md dosyalarına koy: forenod profile --write',
        ),
      ),
    );
    return 0;
  }
  if (!plan.json?.limits?.writer) {
    warn(
      t(
        `Writing it into your files is part of Pro: ${config()!.app}/pricing. You can copy the lines from forenod profile.`,
        `Dosyalarına yazmak Pro’nun parçası: ${config()!.app}/pricing. Satırları forenod profile çıktısından kopyalayabilirsin.`,
      ),
    );
    return 1;
  }
  let wrote = 0;
  for (const x of targets(f)) {
    const now = readText(x.path) ?? '';
    const next = withBlock(now, lines, l);
    if (now === next) {
      ok(t(`${tilde(x.path)} already says this.`, `${tilde(x.path)} dosyasında zaten bu var.`));
      wrote++;
      continue;
    }
    say();
    say(bold(tilde(x.path)) + (existsSync(x.path) ? '' : dim(t('  a new file', '  yeni dosya'))));
    for (const d of diff(now, next)) say(`  ${d.startsWith('+') || d.startsWith('-') ? d : dim(d)}`);
    if (!(await yes(t('Write this?', 'Bu yazılsın mı?'), { assume: !!f.yes }))) {
      if (!interactive() && !f.yes)
        warn(t('Nothing was written. Add --yes.', 'Hiçbir şey yazılmadı. --yes ekle.'));
      continue;
    }
    change(x.name, x.path, next);
    wrote++;
    ok(
      t(
        `Written. forenod profile --remove${f.here ? ' --here' : ''} takes it out.`,
        `Yazıldı. Geri almak için: forenod profile --remove${f.here ? ' --here' : ''}`,
      ),
    );
  }
  return wrote ? 0 : 1;
}
function remove(f: Flags): number {
  let n = 0;
  for (const x of targets(f))
    if (undo(x.name, withoutBlock, x.path) !== 'nothing') {
      n++;
      ok(t(`Out of ${tilde(x.path)}.`, `${tilde(x.path)} dosyasından çıkarıldı.`));
    }
  if (!n)
    say(t('There was nothing of Forenod’s in those files.', 'O dosyalarda Forenod’a ait bir şey yoktu.'));
  return 0;
}
/** Everything the writer ever wrote, for `forenod uninstall`. */
export function removeAll(): void {
  if (!existsSync(at.backups())) return;
  for (const file of readdirSync(at.backups()))
    if (/^profile_.*\.json$/.test(file)) undo(file.replace(/\.json$/, ''), withoutBlock, '');
}
