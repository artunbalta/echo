import { nameOf } from '@forenod/taxonomy';
import { verifyExport, type Report } from '@forenod/record';
import { AGENTS, codexTrust, linked, wanted } from '../agents/index.ts';
import { change, commandLine, ours, readConfig, set } from '../agents/files.ts';
import { isPaused } from '../hook.ts';
import { managedBy } from '../managed.ts';
import { Offline, call, isDown, savedBundle, signedIn, trusted } from '../net.ts';
import { enqueue, event, waitingFiles } from '../queue.ts';
import { grantsAge, sync } from '../sync.ts';
import {
  config,
  counts,
  home,
  join,
  readText,
  recentFeed,
  revokeHere,
  revokedHere,
  setConfig,
  writeText,
} from '../store.ts';
import { ago, bold, dim, interactive, lang, ok, say, t, table, warn, yes } from '../ui.ts';
import type { Flags } from './index.ts';

const name = (type: string): string => nameOf(type, lang());
const agentName = (id: string): string => AGENTS.find((a) => a.id === id)?.name ?? id;
export const needSetup = (): boolean => {
  if (config()?.device) return false;
  warn(t('Not set up yet. Run: forenod init', 'Henüz kurulmadı. Çalıştır: forenod init'));
  return true;
};
const MODES: Record<string, [string, string]> = {
  auto: [
    'auto mode: Claude Code rarely asks, so there is little to learn from. Shift+Tab switches to manual',
    'otomatik mod: Claude Code pek sormaz, öğrenecek az şey olur. Shift+Tab ile manuele geç',
  ],
  bypassPermissions: ['asks nothing at all', 'hiçbir şey sormaz'],
  dontAsk: ['refuses instead of asking', 'sormak yerine reddeder'],
  acceptEdits: ['edits run without asking', 'düzenlemeler sormadan çalışır'],
  plan: ['plan mode', 'plan modu'],
  default: ['manual mode: it asks', 'manuel mod: sorar'],
};

export async function status(): Promise<number> {
  if (needSetup()) return 1;
  const r = await sync();
  const c = config()!;
  const { b } = savedBundle();
  const n = counts();
  const now = Date.now();
  const paused = isPaused(c, now) || b?.mode === 'paused';
  const ours = (b?.grants ?? []).filter((g) => !revokedHere().includes(g.id));
  const live = ours.filter((g) => !g.rehearsal),
    practice = ours.filter((g) => g.rehearsal);
  say(
    `${bold('Forenod')}  ${paused ? t('paused', 'durakladı') : live.length ? t('active', 'etkin') : t(`shadow mode, day ${b?.stats.day || 1}`, `gölge modu, ${b?.stats.day || 1}. gün`)}${b?.pilot ? dim(t('  sealed study: no numbers until it ends', '  mühürlü çalışma: bitene kadar sayı yok')) : ''}`,
  );
  say();
  table(
    AGENTS.map((a) => {
      const k = linked(a),
        of = wanted(a).length;
      const m = c.lastMode?.[a.id];
      const what = !k
        ? a.found()
          ? dim(
              t(
                `not connected: forenod connect ${a.id.replace('_', '-')}`,
                `bağlı değil: forenod connect ${a.id.replace('_', '-')}`,
              ),
            )
          : dim(t('not on this computer', 'bu bilgisayarda yok'))
        : k < of
          ? t(
              `${k} of ${of} hooks. Run forenod connect ${a.id.replace('_', '-')} again`,
              `${of} kancanın ${k} tanesi var. forenod connect ${a.id.replace('_', '-')} komutunu yeniden çalıştır`,
            )
          : a.id === 'codex' && codexTrust().trusted < of
            ? t(
                `hooks are in, waiting for your trust: run /hooks in Codex`,
                `kancalar hazır, güvenmeni bekliyor: Codex içinde /hooks`,
              )
            : managedBy(a.id)
              ? t(
                  'connected, watching only: this computer is managed',
                  'bağlı, yalnız izliyor: bu bilgisayar yönetiliyor',
                )
              : a.id === 'cursor'
                ? t('connected, watching only', 'bağlı, yalnız izliyor')
                : `${t('connected', 'bağlı')}, ${((k2) => (paused ? t('paused', 'durakladı') : k2 ? t(`${k2} handed over`, `${k2} iş devredildi`) : t('shadow', 'gölge')))(live.filter((g) => g.agent === a.id).length)}` +
                  (m ? dim(`, ${MODES[m.mode]?.[lang() === 'tr' ? 1 : 0] ?? m.mode}`) : '');
      return [a.name, what];
    }),
  );
  say();
  table([
    [
      t('Today', 'Bugün'),
      `${n.sealed ?? 0} ${t('sealed', 'mühürlü')} · ${n.auto ?? 0} ${t('nodded through', 'senin yerine evet')} · ${n.ran ?? 0} ${t('ran without asking', 'sormadan çalıştı')}`,
    ],
    [
      t('So far', 'Toplam'),
      `${b?.stats.sealed ?? 0} ${t('sealed', 'mühürlü')}${c.rehearsal ? dim(t(', practice not counted', ', prova sayılmaz')) : ''}`,
    ],
    [
      t('Handed over', 'Devredilen'),
      live.length ? live.map((g) => name(g.type)).join(', ') : t('nothing yet', 'henüz yok'),
    ],
    ...(practice.length
      ? [
          [
            t('In practice', 'Provada'),
            `${practice.map((g) => name(g.type)).join(', ')} ${dim(t('(only in that folder)', '(yalnız o klasörde)'))}`,
          ],
        ]
      : []),
    ...(b?.stats.offers && !b.pilot ? [[t('Offers', 'Teklif'), `${b.stats.offers}  ${c.app}/app`]] : []),
    [
      t('Server', 'Sunucu'),
      r.why === 'offline' || isDown()
        ? t(
            `no answer, ${waitingFiles().length} waiting to be sent`,
            `cevap yok, ${waitingFiles().length} kayıt bekliyor`,
          )
        : r.why === 'signed out'
          ? t('signed out. Run forenod login', 'çıkış yapılmış. forenod login çalıştır')
          : `${t('in step', 'güncel')}${r.waiting ? `, ${r.waiting} ${t('waiting', 'bekliyor')}` : ''}, ${ago(now - Math.min(grantsAge(), 8.64e8))}`,
    ],
    [t('Dashboard', 'Panel'), `${c.app}/app`],
  ]);
  const mode = c.lastMode?.claude_code?.mode;
  if ((mode === 'auto' || mode === 'bypassPermissions') && linked(AGENTS[0]!)) {
    say();
    say(
      dim(
        (mode === 'auto'
          ? t('Claude Code is in auto mode. ', 'Claude Code otomatik modda. ')
          : t('Claude Code asks nothing now. ', 'Claude Code şu an hiçbir şey sormuyor. ')) +
          t(
            `To be asked about some things anyway: ${c.app}/app/ask-first`,
            `Yine de bazı şeyler sana sorulsun istersen: ${c.app}/app/ask-first`,
          ),
      ),
    );
    if (n.ran)
      say(
        dim(
          t(
            `To go over what it did without asking: ${c.app}/play?back=1`,
            `Sormadan yaptıklarına bakmak için: ${c.app}/play?back=1`,
          ),
        ),
      );
  }
  return 0;
}
export async function grants(): Promise<number> {
  if (needSetup()) return 1;
  await sync();
  const { b } = savedBundle();
  const gone = revokedHere();
  const g = (b?.grants ?? []).filter((x) => !gone.includes(x.id));
  if (!g.length) {
    say(
      t(
        'Nothing is handed over. Forenod asks about everything, the way your agents always did.',
        'Devredilen bir şey yok. Her şey, ajanların hep yaptığı gibi sana soruluyor.',
      ),
    );
    return 0;
  }
  table(
    g.map((x) => [
      bold(name(x.type)),
      agentName(x.agent),
      x.level === 'act_quietly' ? t('quietly', 'sessizce') : t('and tells you', 've haber verir'),
      x.scope === '*'
        ? t('every repo', 'bütün depolar')
        : t(`${x.scope.length} repos`, `${x.scope.length} depo`),
      `${t('since', 'başlangıç')} ${x.granted_at.slice(0, 10)}${x.expires_at && !x.rehearsal ? ` ${t('until', 'bitiş')} ${x.expires_at.slice(0, 10)}` : ''}`,
      ...(x.rehearsal ? [dim(t('practice folder only', 'yalnız prova klasöründe'))] : []),
      dim(`forenod revoke ${x.type}`),
    ]),
  );
  return 0;
}
/** Taking back works at once and without the network. */
export async function revoke(what: string | undefined): Promise<number> {
  if (needSetup()) return 1;
  const { b } = savedBundle();
  const all = (b?.grants ?? []).filter((g) => !revokedHere().includes(g.id));
  if (!what) {
    warn(
      t(
        'Which one? For example: forenod revoke shell.test, or: forenod revoke all',
        'Hangisi? Örneğin: forenod revoke shell.test ya da: forenod revoke all',
      ),
    );
    return 1;
  }
  const hit = what === 'all' ? all : all.filter((g) => g.type === what);
  if (!hit.length) {
    warn(t(`Nothing called "${what}" is handed over.`, `"${what}" diye devredilmiş bir şey yok.`));
    return 1;
  }
  revokeHere(hit.map((g) => g.id));
  enqueue([...new Set(hit.map((g) => g.type))].map((type) => event('grant.revoked', { type })));
  ok(
    t(
      `Back to asking: ${hit.map((g) => name(g.type)).join(', ')}.`,
      `Yeniden soracak: ${hit.map((g) => name(g.type)).join(', ')}.`,
    ),
  );
  const r = await sync();
  if (r.why)
    say(
      dim(
        t(
          'The server will hear about it later. Here it already counts.',
          'Sunucu sonra öğrenir. Burada şimdiden geçerli.',
        ),
      ),
    );
  return 0;
}
const span = (s: string): number | null => {
  const m = /^(\d+(?:\.\d+)?)\s*(m|min|h|d|sa|dk|g)$/i.exec(s.trim());
  return m
    ? Number(m[1]) *
        { m: 60_000, min: 60_000, dk: 60_000, h: 3_600_000, sa: 3_600_000, d: 86_400_000, g: 86_400_000 }[
          m[2]!.toLowerCase() as 'm'
        ]!
    : null;
};
export async function pause(f: Flags): Promise<number> {
  if (needSetup()) return 1;
  const ms = typeof f.for === 'string' ? span(f.for) : f.for === true ? 7_200_000 : null;
  if (f.for !== undefined && !ms) {
    warn(
      t(
        'Say how long like this: --for 2h, --for 30m, --for 1d',
        'Süreyi şöyle yaz: --for 2h, --for 30m, --for 1d',
      ),
    );
    return 1;
  }
  const until = ms ? new Date(Date.now() + ms).toISOString() : null;
  const record = f.record !== false;
  setConfig((c) => {
    c.paused = { until, record };
  });
  enqueue([event('mode.changed', { paused: true, until, record })]);
  ok(
    `${t('Paused', 'Durakladı')}${until ? ` ${t('until', 'şu saate kadar:')} ${new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}. ${t('Your agents ask as usual.', 'Ajanların her zamanki gibi sorar.')} ${record ? t('Guesses are still sealed and learnt from.', 'Tahminler mühürlenmeye ve öğrenmeye devam eder.') : t('Nothing is recorded.', 'Hiçbir şey kaydedilmez.')}`,
  );
  await sync();
  return 0;
}
export async function resume(): Promise<number> {
  if (needSetup()) return 1;
  await sync();
  const { b } = savedBundle();
  if (b?.mode === 'paused' && b.pause_why === 'breaker') {
    setConfig((c) => {
      c.paused = null;
    });
    warn(
      t(
        'Two things went wrong within a week, so Forenod stopped by itself. Have a look at them, and start it again there:',
        'Bir hafta içinde iki şey yanlış gitti, bu yüzden Forenod kendini durdurdu. Önce onlara bak, sonra oradan yeniden başlat:',
      ),
    );
    say(`  ${config()!.app}/app`);
    return 1;
  }
  setConfig((c) => {
    c.paused = null;
  });
  enqueue([event('mode.changed', { paused: false })]);
  await sync();
  ok(t('Going again.', 'Devam ediyor.'));
  return 0;
}
/** "The last thing you allowed was wrong." */
export async function oops(): Promise<number> {
  if (needSetup()) return 1;
  const f = recentFeed();
  const a = [...f].reverse().find((x) => x.k === 'auto');
  if (!a) {
    say(
      t(
        'Forenod has not said yes to anything for you lately, so there is nothing to take back.',
        'Forenod son zamanda senin yerine hiçbir şeye evet demedi; geri alınacak bir şey yok.',
      ),
    );
    return 0;
  }
  revokeHere(a.grants ?? []);
  enqueue([event('auto.feedback', { request: a.id, verdict: 'wrong' }, { agent: a.agent })]);
  ok(
    t(
      `Taken back: ${name(a.type)}. From now on it asks again.`,
      `Geri alındı: ${name(a.type)}. Bundan sonra yine soracak.`,
    ),
  );
  say(
    dim(
      t(
        '  I’ll offer it again after 15 yeses in a row.',
        '  Üst üste 15 evetten sonra yeniden teklif ederim.',
      ),
    ),
  );
  say(dim(`  ${a.shape ?? ''}  ${ago(a.t)}`));
  say(
    dim(
      t(
        '  What already ran has run. Forenod can’t undo it for you.',
        '  Çalışan çalıştı. Forenod onu senin yerine geri alamaz.',
      ),
    ),
  );
  await sync();
  return 0;
}
export function printReport(r: Report, blind = r.blind || !!savedBundle().b?.pilot): void {
  table([
    [t('Events', 'Kayıt'), `${r.events}`],
    [
      t('Chain', 'Zincir'),
      r.chain.ok
        ? t('whole', 'sağlam')
        : t(
            `broken at ${r.chain.faults
              .map((x) => x.index + 1)
              .slice(0, 3)
              .join(', ')}`,
            `şurada kopuk: ${r.chain.faults
              .map((x) => x.index + 1)
              .slice(0, 3)
              .join(', ')}`,
          ),
    ],
    [
      t('Envelopes', 'Zarf'),
      t(
        `${r.seals.made} sealed, ${r.seals.opened} opened, ${r.seals.waiting} waiting, ${r.seals.bad.length} wrong`,
        `${r.seals.made} mühürlü, ${r.seals.opened} açık, ${r.seals.waiting} bekliyor, ${r.seals.bad.length} hatalı`,
      ),
    ],
    [
      t('Daily roots', 'Günlük kök'),
      r.roots.checked
        ? t(
            `${r.roots.checked} checked, ${r.roots.bad.length} wrong`,
            `${r.roots.checked} denetlendi, ${r.roots.bad.length} hatalı`,
          )
        : t('none yet', 'henüz yok'),
    ],
    ...(blind
      ? [
          [
            t('Guesses', 'Tahmin'),
            t('not shown until your sealed study ends', 'mühürlü çalışman bitene kadar gösterilmez'),
          ],
        ]
      : r.score.n
        ? [
            [
              t('Guesses', 'Tahmin'),
              t(
                `right about ${r.score.right} of ${r.score.n}. Looking only at the situation: ${r.score.baselineRight}`,
                `${r.score.n} tanenin ${r.score.right} tanesi doğru. Yalnız duruma bakınca: ${r.score.baselineRight}`,
              ),
            ],
          ]
        : []),
    ...(r.score.game.n && !blind
      ? [
          [
            t('In the game', 'Oyunda'),
            t(
              `right about ${r.score.game.right} of ${r.score.game.n}`,
              `${r.score.game.n} tanenin ${r.score.game.right} tanesi doğru`,
            ),
          ],
        ]
      : []),
  ]);
  say();
  if (r.ok) ok(t('Everything in this file holds together.', 'Bu dosyadaki her şey tutarlı.'));
  else warn(t('This file does not hold together.', 'Bu dosya tutarlı değil.'));
  for (const n of r.notes) say(dim(`  ${n}`));
}
export async function exportRecord(f: Flags, to?: string): Promise<number> {
  if (needSetup()) return 1;
  await sync();
  const k = await signedIn();
  if (!k) {
    warn(t('Signed out. Run forenod login.', 'Çıkış yapılmış. forenod login çalıştır.'));
    return 1;
  }
  let r;
  try {
    r = await call('/record/export', { token: k, timeout: 60_000 });
  } catch (e) {
    if (e instanceof Offline) {
      warn(t('No answer from the server.', 'Sunucu cevap vermiyor.'));
      return 1;
    }
    throw e;
  }
  if (r.status !== 200) {
    warn(r.json?.message ?? `${r.status}`);
    return 1;
  }
  const c = config()!;
  const d = new Date().toISOString().slice(0, 10);
  const path = to || (typeof f.out === 'string' ? f.out : `forenod-record-${d}.jsonl`);
  writeText(path.startsWith('/') ? path : join(process.cwd(), path), r.text);
  ok(`${t('Saved', 'Kaydedildi')}: ${path}`);
  say();
  const rep = verifyExport(r.text, trusted(c));
  printReport(rep);
  return rep.ok ? 0 : 2;
}
export async function verify(path: string | undefined): Promise<number> {
  const text = path ? readText(path) : null;
  if (!text) {
    warn(
      t(
        'Which file? forenod verify forenod-record-2027-01-08.jsonl',
        'Hangi dosya? forenod verify forenod-record-2027-01-08.jsonl',
      ),
    );
    return 1;
  }
  try {
    const c = config();
    const r = verifyExport(text, c ? trusted(c) : undefined);
    printReport(r);
    return r.ok ? 0 : 2;
  } catch (e) {
    warn((e as Error).message);
    return 1;
  }
}
export async function syncCommand(f: Flags): Promise<number> {
  const r = await sync();
  const cc = config(); // the plugin connects without a command, so the first quiet sync after it tells the server
  if (cc?.agents.claude_code?.via === 'plugin' && !cc.agents.claude_code.version && !r.why) {
    const v = AGENTS[0]!.version() ?? 'unknown';
    setConfig((c) => {
      if (c.agents.claude_code) c.agents.claude_code.version = v;
    });
    await (await import('./account.ts')).hello();
  }
  if (f.quiet) return 0;
  if (r.why === 'offline') {
    warn(
      t(
        `No answer from the server. ${r.waiting} waiting; they are safe here.`,
        `Sunucu cevap vermiyor. ${r.waiting} kayıt bekliyor, burada güvende.`,
      ),
    );
    return 1;
  }
  if (r.why) {
    warn(
      r.why === 'busy'
        ? t('Already sending.', 'Zaten gönderiliyor.')
        : t('Signed out. Run forenod login.', 'Çıkış yapılmış. forenod login çalıştır.'),
    );
    return 1;
  }
  ok(
    t(
      `Sent ${r.sent}. Grants ${r.grants === 'new' ? 'updated' : 'unchanged'}.`,
      `${r.sent} kayıt gönderildi. İzinler ${r.grants === 'new' ? 'yenilendi' : 'aynı'}.`,
    ),
  );
  return 0;
}

/** One line for Claude Code's status bar. Claude Code runs this itself, many times, so it only reads small local files. */
export function statusText(mode?: string): string {
  const c = config();
  if (!c?.device) return t('forenod · not set up', 'forenod · kurulmadı');
  const { b } = savedBundle();
  const n = counts();
  const paused = isPaused(c, Date.now()) || b?.mode === 'paused';
  const live = (b?.grants ?? []).filter((g) => !g.rehearsal && !revokedHere().includes(g.id)).length;
  const bits = [
    paused
      ? t('paused', 'durakladı')
      : live
        ? t(`${live} handed over`, `${live} iş devredildi`)
        : t(`shadow day ${b?.stats.day || 1}`, `gölge ${b?.stats.day || 1}. gün`),
    t(`${n.sealed ?? 0} sealed`, `${n.sealed ?? 0} mühürlü`),
    t(`${n.auto ?? 0} auto`, `${n.auto ?? 0} kendiliğinden`),
  ];
  if (mode === 'auto' || (n.ran ?? 0) > 20)
    bits.push(t(`${n.ran ?? 0} ran unasked`, `${n.ran ?? 0} iş sormadan`));
  const f = recentFeed(4000).at(-1);
  if (f?.k === 'sealed' && f.short && Date.now() - f.t < 120_000)
    bits.push(t(`my guess is sealed ${f.short}`, `tahminim mühürlü ${f.short}`));
  return `forenod · ${bits.join(' · ')}`;
}
export async function statusline(f: Flags, piped: string | null): Promise<number> {
  if (piped !== null) {
    let m: string | undefined;
    try {
      const i = JSON.parse(piped || '{}');
      m = i.permission_mode ?? config()?.lastMode?.claude_code?.mode;
    } catch {
      /* a line is better than none */
    }
    process.stdout.write(statusText(m) + '\n');
    return 0;
  }
  const a = AGENTS[0]!;
  const p = a.file();
  const now = readText(p) ?? '{}\n';
  const cur = readConfig(now, p).statusLine;
  const mine = ours(cur?.command);
  if (f.off) {
    if (mine) {
      change('claude_code', p, set(now, ['statusLine'], undefined));
      setConfig((c) => {
        c.statusline = false;
      });
      ok(t('The status line is off.', 'Durum satırı kapandı.'));
    } else say(t('It was not on.', 'Zaten açık değildi.'));
    return 0;
  }
  if (mine) {
    ok(t('It is already on.', 'Zaten açık.'));
    say(`  ${statusText()}`);
    return 0;
  }
  if (cur) {
    warn(
      t(
        'You already have a status line, and it stays. To add Forenod to it, print this inside your own:',
        'Zaten bir durum satırın var, ona dokunulmadı. Forenod’u eklemek için kendi satırına şunu koy:',
      ),
    );
    say(`  ${commandLine('statusline')} < /dev/null`);
    return 0;
  }
  say(t('This goes under your prompt in Claude Code:', 'Claude Code’da yazı alanının altında şu görünür:'));
  say(`  ${bold(statusText())}`);
  if (!(await yes(t('Turn it on?', 'Açılsın mı?'), { assume: !!f.yes, dflt: true }))) {
    if (!interactive() && !f.yes)
      warn(t('Nothing was written. Add --yes.', 'Hiçbir şey yazılmadı. --yes ekle.'));
    return 1;
  }
  change(
    'claude_code',
    p,
    set(now, ['statusLine'], {
      type: 'command',
      command: commandLine('statusline'),
      padding: 0,
      refreshInterval: 5,
    }),
  );
  setConfig((c) => {
    c.statusline = true;
  });
  ok(t('On from the next session.', 'Bir sonraki oturumdan itibaren açık.'));
  return 0;
}
export { home };
