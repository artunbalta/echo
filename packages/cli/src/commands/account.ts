import { hostname, userInfo } from 'node:os';
import { spawn } from 'node:child_process';
import { AGENTS, linked, agentOf, codexTrust, installed, wanted, type Agent } from '../agents/index.ts';
import { change, undo } from '../agents/files.ts';
import { managedBy } from '../managed.ts';
import { Offline, call, forget, keep, signedIn } from '../net.ts';
import { sync } from '../sync.ts';
import {
  DEFAULT_SERVER,
  VERSION,
  at,
  base,
  config,
  existsSync,
  readText,
  rmSync,
  setConfig,
  type AgentId,
} from '../store.ts';
import { bold, diff, dim, interactive, lang, ok, pad, say, t, table, useLang, warn, yes } from '../ui.ts';
import type { Flags } from './index.ts';

export const open = (url: string): void => {
  if (process.env.FORENOD_NO_BROWSER || !interactive()) return;
  try {
    spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], {
      detached: true,
      stdio: 'ignore',
    }).unref();
  } catch {
    /* the address is on the screen anyway */
  }
};
const tilde = (p: string): string => p.replace(process.env.HOME ?? '\0', '~');

/** Sign this computer in with a short code, typed or pressed in the browser. */
export async function login(f: Flags): Promise<boolean> {
  const server = String(
    f.server || process.env.FORENOD_API_URL || config()?.server || DEFAULT_SERVER,
  ).replace(/\/+$/, '');
  let k;
  try {
    k = await call('/keys', { server, timeout: 8000 });
  } catch (e) {
    if (e instanceof Offline) {
      warn(t(`No answer from ${server}. Is the address right?`, `${server} cevap vermiyor. Adres doğru mu?`));
      return false;
    }
    throw e;
  }
  if (k.status !== 200 || !Array.isArray(k.json?.keys)) {
    warn(t(`${server} is not a Forenod server.`, `${server} bir Forenod sunucusu değil.`));
    return false;
  }
  const c0 = config();
  if (c0 && c0.server !== server) {
    forget();
    rmSync(at.grants(), { force: true });
  }
  setConfig((c) => {
    c.server = server;
    c.keys = k.json.keys;
    c.app = k.json.app ?? server;
    c.mcp = k.json.mcp ?? `${server}/mcp`;
  });
  const d = (
    await call('/device/code', {
      body: {
        name:
          hostname()
            .replace(/\.(local|lan|home)$/, '')
            .slice(0, 60) || 'Computer',
        os: process.platform,
        version: VERSION,
      },
    })
  ).json;
  say(
    `${t('Sign in: open', 'Giriş: şu adresi aç')} ${bold(d.verification_uri)} ${t('and enter', 've kodu gir:')} ${bold(d.user_code)}`,
  );
  open(d.verification_uri_complete ?? d.verification_uri);
  let wait = (d.interval ?? 2) * 1000;
  const end = Date.now() + d.expires_in * 1000;
  while (Date.now() < end) {
    await new Promise((r) => setTimeout(r, wait));
    const r = await call('/device/token', { body: { device_code: d.device_code } }).catch(() => null);
    if (!r) continue;
    if (r.status === 200) {
      const where = keep(r.json);
      const c = setConfig((x) => {
        x.device = r.json.device_id;
        x.email = r.json.user?.email ?? undefined;
        if (f.lang === 'tr' || (!x.lang && r.json.user?.lang === 'tr')) x.lang = 'tr';
      });
      ok(
        `${t('Signed in', 'Giriş yapıldı')}${c.email ? `${t(' as', ':')} ${hide(c.email)}` : ''} ${dim(where === 'keychain' ? t('(key kept in your keychain)', '(anahtar anahtarlıkta)') : t('(key kept in a file only you can read)', '(anahtar yalnız senin okuyabildiğin bir dosyada)'))}`,
      );
      return true;
    }
    const e = r.json?.error;
    if (e === 'slow_down') wait += 1000;
    else if (e !== 'authorization_pending') {
      warn(
        e === 'access_denied'
          ? t('You said no in the browser.', 'Tarayıcıda hayır dedin.')
          : t('The code has expired. Run it again.', 'Kodun süresi doldu. Yeniden çalıştır.'),
      );
      return false;
    }
  }
  warn(t('The code has expired. Run it again.', 'Kodun süresi doldu. Yeniden çalıştır.'));
  return false;
}
const hide = (e: string): string => e.replace(/^(.{2}).*@/, '$1…@');
export async function logout(quiet = false): Promise<number> {
  const k = await signedIn().catch(() => null);
  if (k) await call('/device/me', { method: 'DELETE', token: k }).catch(() => {});
  forget();
  rmSync(at.grants(), { force: true });
  setConfig((c) => {
    delete c.device;
    delete c.email;
  });
  if (!quiet)
    ok(
      t(
        'Signed out. The hooks stay, and do nothing until you sign in again.',
        'Çıkış yapıldı. Kancalar yerinde kalır, yeniden girene kadar hiçbir şey yapmaz.',
      ),
    );
  return 0;
}

/** Show every line before writing it. */
export async function connect(a: Agent, f: Flags): Promise<boolean> {
  const v = a.version();
  setConfig((c) => {
    if (v) (c.agents[a.id] ??= { since: new Date().toISOString() }).version = v;
  });
  const path = a.file();
  const now = readText(path);
  let next: string;
  try {
    next = a.plan(now ?? '');
  } catch (e) {
    warn((e as Error).message);
    return false;
  }
  const evs = wanted(a);
  say();
  if (now === next) ok(t(`${a.name} is already connected.`, `${a.name} zaten bağlı.`));
  else {
    say(
      t(
        `Forenod will add ${evs.length} hooks to ${tilde(path)}. Nothing else changes.`,
        `Forenod ${tilde(path)} dosyasına ${evs.length} kanca ekleyecek. Başka hiçbir şey değişmez.`,
      ),
    );
    const lines = diff(now ?? '', next);
    const all = (): void => {
      for (const l of lines) say(`  ${l.startsWith('+') || l.startsWith('-') ? l : dim(l)}`);
    };
    const short = !f.diff && !lines.some((l) => l.startsWith('-') && l.trim() !== '-' && /forenod/.test(l));
    if (short) for (const e of evs) say(`  + ${pad(e, 22)}${dim(`forenod hook ${a.arg} ${e}`)}`);
    else all();
    if (
      !(await yes(t('Write these changes?', 'Bu değişiklikler yazılsın mı?'), {
        assume: !!f.yes,
        ...(short
          ? { more: [t('d shows every line', 'd her satırı gösterir'), all] as [string, () => void] }
          : {}),
      }))
    ) {
      if (!interactive() && !f.yes)
        warn(
          t(
            'Nothing was written. Add --yes to write without asking.',
            'Hiçbir şey yazılmadı. Sormadan yazması için --yes ekle.',
          ),
        );
      return false;
    }
    change(a.id, path, next);
    ok(
      a.id === 'cursor'
        ? t(
            'Hooks added. In Cursor Forenod can only watch what ran.',
            'Kancalar eklendi. Cursor’da Forenod yalnızca olup biteni izleyebilir.',
          )
        : t(
            'Hooks added. Mode: shadow. Forenod watches and seals; it approves nothing.',
            'Kancalar eklendi. Gölge modunda: izler ve mühürler, hiçbir şeyi onaylamaz.',
          ),
    );
  }
  setConfig((c) => {
    delete (c.agents[a.id] ??= { since: new Date().toISOString() }).via;
  });
  if (a.id === 'codex') {
    const tr = codexTrust();
    if (tr.trusted < tr.of)
      warn(
        t(
          'Codex runs new hooks only after you trust them. Open Codex: it says "Hooks need review". Choose "Trust all and continue", or run /hooks.',
          'Codex yeni kancaları ancak sen güvenince çalıştırır. Codex’i aç: "Hooks need review" yazar. "Trust all and continue" seç ya da /hooks yaz.',
        ),
      );
  }
  const m = managedBy(a.id);
  if (m)
    warn(
      t(
        `This computer has ${m}. Forenod stays in shadow mode here.`,
        `Bu bilgisayarda ${m} var. Forenod burada gölge modunda kalır.`,
      ),
    );
  return true;
}
export async function connectMcp(a: Agent, f: Flags): Promise<void> {
  const url = config()?.mcp;
  if (!url || f.mcp === false) return;
  const there = a.mcpUrl();
  if (there === url) {
    ok(
      t(
        `Forenod’s MCP server is already in ${a.name}.`,
        `Forenod’un MCP sunucusu ${a.name} içinde zaten var.`,
      ),
    );
    return;
  }
  say();
  if (there) {
    if (
      !(await yes(
        t(
          `${a.name} has Forenod’s MCP server at ${there}. Point it to ${url}?`,
          `${a.name} içindeki Forenod MCP sunucusu ${there} adresinde. ${url} olsun mu?`,
        ),
        { assume: !!f.yes, dflt: true },
      ))
    )
      return;
  } else {
    say(
      t(
        `Also add Forenod’s MCP server to ${a.name}? It can then read how you`,
        `Forenod’un MCP sunucusu da ${a.name} uygulamasına eklensin mi? Nasıl karar`,
      ),
    );
    if (
      !(await yes(
        t(
          'decide, and ask which way you would go.',
          'verdiğini okuyabilir ve sen olsan ne yapardın diye sorabilir.',
        ),
        { assume: !!f.yes, dflt: true },
      ))
    )
      return;
  }
  const r = a.addMcp(url);
  const filed = a.id !== 'claude_code';
  if (!r.ok) {
    warn(t(`Could not add it by itself. Run: ${r.how}`, `Kendiliğinden eklenemedi. Şunu çalıştır: ${r.how}`));
    return;
  }
  ok(
    filed
      ? t(`Added to ${tilde(r.how)}`, `${tilde(r.how)} dosyasına eklendi`)
      : t(`Ran: ${r.how}`, `Çalıştırıldı: ${r.how}`),
  );
  setConfig((c) => {
    if (c.agents[a.id]) c.agents[a.id]!.mcp = filed ? 'file' : 'cli';
  });
  const b = a.binary();
  if (
    b &&
    a.id !== 'cursor' &&
    interactive() &&
    !f.yes &&
    (await yes(t('Sign in to it now, in the browser?', 'Şimdi tarayıcıda giriş yapılsın mı?'), {
      dflt: true,
    }))
  ) {
    const { spawnSync } = await import('node:child_process');
    spawnSync(b, ['mcp', 'login', 'forenod'], { stdio: 'inherit', timeout: 300_000 });
  } else if (a.id === 'claude_code')
    say(
      dim(
        t(
          '  Next: run /mcp inside Claude Code and sign in.',
          '  Sırada: Claude Code içinde /mcp yaz ve giriş yap.',
        ),
      ),
    );
  else if (r.next) say(dim(`  ${t('Next', 'Sırada')}: ${r.next}`));
}
export async function init(f: Flags): Promise<number> {
  if (f.lang === 'tr' || f.lang === 'en') {
    useLang(f.lang);
    setConfig((c) => {
      c.lang = f.lang as 'en' | 'tr';
    });
  }
  say(`${bold('Forenod')} ${VERSION}`);
  say(dim('It nods before you do.'));
  say();
  const server = f.server ? String(f.server).replace(/\/+$/, '') : null;
  if (!config()?.device || (server && server !== config()!.server) || !(await signedIn().catch(() => null))) {
    if (!(await login(f))) return 1;
  } else
    ok(
      t(
        `Signed in${config()!.email ? ` as ${hide(config()!.email!)}` : ''}`,
        `Giriş yapılmış${config()!.email ? `: ${hide(config()!.email!)}` : ''}`,
      ),
    );
  say();
  say(t('Found agents:', 'Bulunan ajanlar:'));
  table(AGENTS.map((a) => [a.name, a.found() ? tilde(a.file()) : dim(t('not found', 'yok'))]));
  const only = f.agent ? agentOf(String(f.agent)) : null;
  const list = (only ? [only] : AGENTS).filter((a) => a.found());
  if (!list.length) {
    warn(
      t(
        'No agent was found on this computer. Install Claude Code, Codex or Cursor, then run `forenod connect claude-code`.',
        'Bu bilgisayarda ajan bulunamadı. Claude Code, Codex ya da Cursor kur, sonra `forenod connect claude-code` çalıştır.',
      ),
    );
    return 1;
  }
  let n = 0;
  for (const a of list) {
    if (!only && a.id !== 'claude_code' && !f.yes && interactive()) {
      say();
      if (!(await yes(t(`Connect ${a.name} too?`, `${a.name} da bağlansın mı?`), { dflt: true }))) continue;
    }
    if (await connect(a, f)) {
      n++;
      await connectMcp(a, f);
    }
  }
  if (!n) return 1;
  say();
  process.stdout.write(t('Sending a test event... ', 'Deneme olayı gönderiliyor... '));
  const s = performance.now();
  const r = await hello();
  say(
    r
      ? `${bold('✓')} ${Math.round(performance.now() - s)} ms`
      : t('no answer; it will try again by itself', 'cevap yok; kendisi yeniden dener'),
  );
  await sync();
  const c = config()!;
  const mode = c.lastMode?.claude_code?.mode;
  say();
  say(bold(t('Done. Work as usual.', 'Bitti. Her zamanki gibi çalış.')));
  say(dim(t('  See it live      ', '  Canlı izle        ') + `${c.app}/app`));
  say(dim(t('  In the terminal  ', '  Terminalde        ') + 'forenod watch'));
  say(
    dim(
      t('  Try it in a minute, in a practice folder  ', '  Bir dakikada dene, prova klasöründe  ') +
        'forenod rehearse',
    ),
  );
  if (list.some((a) => a.id === 'claude_code'))
    say(
      dim(
        t('  What it did so far without asking  ', '  Şimdiye kadar sormadan yaptıkları  ') +
          'forenod lookback',
      ),
    );
  if (list.some((a) => a.id === 'claude_code'))
    say(
      dim(
        t(
          '  Forenod learns what you say yes to. What a command can reach is Claude Code’s own job: /sandbox',
          '  Forenod neye evet dediğini öğrenir. Bir komutun nereye erişebileceğini Claude Code sınırlar: /sandbox',
        ),
      ),
    );
  if (list.some((a) => a.id === 'claude_code') && mode !== 'default') {
    say();
    warn(
      t(
        'Claude Code starts in auto mode now, where it rarely asks. Forenod learns from what it asks.',
        'Claude Code artık otomatik modda açılıyor ve pek sormuyor. Forenod ise sorduklarından öğreniyor.',
      ),
    );
    say(
      t(
        '  Press Shift+Tab in Claude Code for manual mode, or let Forenod ask a few times a day:',
        '  Claude Code içinde Shift+Tab ile manuel moda geç ya da Forenod günde birkaç kez sorsun:',
      ),
    );
    say(`  ${c.app}/app/ask-first`);
  }
  return 0;
}
export async function hello(): Promise<boolean> {
  const k = await signedIn().catch(() => null);
  if (!k) return false;
  const c = config()!;
  try {
    const r = await call('/device/me', {
      token: k,
      body: {
        version: VERSION,
        agents: AGENTS.filter((a) => linked(a) > 0).map((a) => ({
          id: a.id,
          ...(c.agents[a.id]?.version ? { version: c.agents[a.id]!.version } : {}),
          ...(c.lastMode?.[a.id] ? { mode: c.lastMode[a.id]!.mode } : {}),
          managed: !!managedBy(a.id),
          ...(a.id === 'codex' ? { trusted: codexTrust() } : {}),
        })),
      },
    });
    return r.status === 200;
  } catch {
    return false;
  }
}
export async function disconnect(a: Agent): Promise<number> {
  const plug = config()?.agents[a.id]?.via === 'plugin';
  const r = undo(a.id, (x) => a.strip(x), a.file());
  const mcp = config()?.agents[a.id]?.mcp && a.removeMcp();
  setConfig((c) => {
    delete c.agents[a.id as AgentId];
    if (a.id === 'claude_code') c.statusline = false;
  });
  if (r === 'nothing')
    warn(
      t(
        `There was nothing of Forenod’s in ${tilde(a.file())}.`,
        `${tilde(a.file())} içinde Forenod’a ait bir şey yoktu.`,
      ),
    );
  else
    ok(
      r === 'restored'
        ? t(
            `${tilde(a.file())} is back as it was, byte for byte.`,
            `${tilde(a.file())} eski hâline döndü, baytı baytına.`,
          )
        : t(
            `Forenod’s hooks are out of ${tilde(a.file())}. The rest of the file stayed as it is.`,
            `Forenod’un kancaları ${tilde(a.file())} dosyasından çıktı. Dosyanın kalanına dokunulmadı.`,
          ),
    );
  if (plug)
    warn(
      t(
        'The plugin is still there. To take it out: claude plugin uninstall forenod',
        'Eklenti hâlâ duruyor. Çıkarmak için: claude plugin uninstall forenod',
      ),
    );
  if (mcp) ok(t(`Removed the MCP entry from ${a.name}.`, `${a.name} içindeki MCP kaydı silindi.`));
  await hello();
  return 0;
}
export async function uninstall(f: Flags): Promise<number> {
  if (
    !(await yes(
      t(
        'Remove every hook and MCP entry Forenod added, and its files on this computer?',
        'Forenod’un eklediği bütün kancalar, MCP kayıtları ve bu bilgisayardaki dosyaları silinsin mi?',
      ),
      { assume: !!f.yes },
    ))
  ) {
    if (!interactive() && !f.yes)
      warn(
        t(
          'Nothing was removed. Add --yes to go ahead.',
          'Hiçbir şey silinmedi. Devam etmek için --yes ekle.',
        ),
      );
    return 1;
  }
  useLang(lang()); // the choice of language is in one of the files that go
  await sync().catch(() => {});
  for (const a of AGENTS) if (installed(a) || config()?.agents[a.id]) await disconnect(a);
  (await import('./profile.ts')).removeAll();
  const c = config();
  const app = c?.app;
  await logout(true);
  const dir = base();
  for (const p of Object.values(at)) rmSync(p(), { recursive: true, force: true });
  for (const x of ['sync.lock', 'refresh.lock', 'feed.log.old']) rmSync(`${dir}/${x}`, { force: true });
  ok(
    app
      ? t(
          `Gone from this computer. Your record is still at ${app}.`,
          `Bu bilgisayardan silindi. Kaydın hâlâ ${app} adresinde.`,
        )
      : t('Gone from this computer.', 'Bu bilgisayardan silindi.'),
  );
  if (app)
    say(dim(t(`  To delete it too: ${app}/app/settings`, `  Onu da silmek için: ${app}/app/settings`)));
  if (existsSync(dir)) {
    try {
      const { rmdirSync } = await import('node:fs');
      rmdirSync(dir);
    } catch {
      /* something of the owner's is in it */
    }
  }
  return 0;
}
