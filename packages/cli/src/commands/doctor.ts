import { performance } from 'node:perf_hooks';
import { spawnSync } from 'node:child_process';
import { AGENTS, codexTrust, linked, wanted } from '../agents/index.ts';
import { managedBy } from '../managed.ts';
import { call, savedBundle, self, signedIn } from '../net.ts';
import { waitingFiles } from '../queue.ts';
import { at, base, config, readText, statSync, existsSync, tail } from '../store.ts';
import { bold, dim, say, t, moment } from '../ui.ts';

type Line = ['ok' | 'look' | 'bad', string, string?];
/** Every check says what it found and, when something is off, the one thing to do about it. */
export async function doctor(): Promise<number> {
  const out: Line[] = [];
  const c = config();
  const add = (...l: Line) => {
    out.push(l);
    say(
      `${l[0] === 'ok' ? '✓' : bold(l[0] === 'bad' ? '✗' : '!')} ${l[1]}${l[2] ? `\n    ${dim(l[2])}` : ''}`,
    );
  };
  say(bold(t('Looking at everything Forenod needs', 'Forenod’un ihtiyaç duyduğu her şeye bakılıyor')));
  say();
  const me = self()[0]!;
  const p = (process.env.PATH ?? '').split(':').some((d) => d && existsSync(`${d}/forenod`));
  add(
    p ? 'ok' : 'look',
    p
      ? t('`forenod` is on your PATH', '`forenod` PATH içinde')
      : t('`forenod` is not on your PATH', '`forenod` PATH içinde değil'),
    p
      ? undefined
      : t(
          `The hooks still work, because they use the whole path: ${me}`,
          `Kancalar yine de çalışır, çünkü tam yolu kullanıyorlar: ${me}`,
        ),
  );
  if (!c?.device) {
    add('bad', t('Not signed in', 'Giriş yapılmamış'), 'forenod init');
    return 1;
  }
  const mode = (statSync(base()).mode & 0o777).toString(8);
  add(
    mode === '700' ? 'ok' : 'look',
    t(`Its folder is closed to others (${mode})`, `Klasörü başkalarına kapalı (${mode})`),
    mode === '700' ? undefined : `chmod 700 ${base()}`,
  );
  const t0 = performance.now();
  const h = await call('/health', { timeout: 5000 }).catch(() => null);
  const ms = Math.round(performance.now() - t0);
  add(
    h?.status === 200 ? 'ok' : 'bad',
    h?.status === 200
      ? t(`${c.server} answers in ${ms} ms`, `${c.server} ${ms} ms içinde cevap veriyor`)
      : t(`No answer from ${c.server}`, `${c.server} cevap vermiyor`),
    h?.status === 200
      ? undefined
      : t(
          `Guesses are sealed on this computer until it is back. ${waitingFiles().length} waiting.`,
          `Geri gelene kadar tahminler bu bilgisayarda mühürlenir. ${waitingFiles().length} bekliyor.`,
        ),
  );
  const k = h ? await signedIn().catch(() => null) : null;
  if (h)
    add(
      k ? 'ok' : 'bad',
      k ? t('Your sign-in works', 'Girişin geçerli') : t('Your sign-in has ended', 'Girişinin süresi dolmuş'),
      k ? undefined : 'forenod login',
    );
  if (k) {
    const r = await call('/device/me', { token: k, body: {} }).catch(() => null);
    const d = Date.parse(r?.json?.now ?? '');
    if (d) {
      const off = Math.round((Date.now() - d) / 1000);
      add(
        Math.abs(off) < 120 ? 'ok' : 'look',
        t(
          `Clock is ${Math.abs(off) < 2 ? 'right' : `${off} s off`}`,
          `Saat ${Math.abs(off) < 2 ? 'doğru' : `${off} sn kaymış`}`,
        ),
        Math.abs(off) < 120
          ? undefined
          : t('A wrong clock makes grants expire early.', 'Yanlış saat izinlerin erken bitmesine yol açar.'),
      );
    }
  }
  const { b, raw } = savedBundle();
  add(
    b ? 'ok' : raw ? 'bad' : 'look',
    b
      ? t(
          `Grants are signed and good until ${moment(b.expires_at)}`,
          `İzinler imzalı, ${moment(b.expires_at)} tarihine kadar geçerli`,
        )
      : raw
        ? t(
            'The saved grants do not carry the right signature, so none of them count',
            'Kayıtlı izinlerin imzası doğru değil, hiçbiri sayılmıyor',
          )
        : t('No grants have been fetched yet', 'Henüz izin alınmadı'),
    b ? undefined : 'forenod sync',
  );
  for (const a of AGENTS) {
    const n = linked(a),
      of = wanted(a).length;
    if (!n && !a.found()) continue;
    if (!n) {
      add(
        'look',
        t(`${a.name} is here but not connected`, `${a.name} burada ama bağlı değil`),
        `forenod connect ${a.id.replace('_', '-')}`,
      );
      continue;
    }
    const plug = c.agents[a.id]?.via === 'plugin';
    if (plug) add('ok', t(`${a.name}: connected through the plugin`, `${a.name}: eklenti üzerinden bağlı`));
    else
      add(
        n >= of ? 'ok' : 'bad',
        t(`${a.name}: ${n} of ${of} hooks in place`, `${a.name}: ${of} kancanın ${n} tanesi yerinde`),
        n >= of ? undefined : `forenod connect ${a.id.replace('_', '-')}`,
      );
    const old = (readText(a.file()) ?? '').includes(self()[0]!);
    if (!old && !plug)
      add(
        'look',
        t(
          `${a.name} starts a forenod from another place`,
          `${a.name} başka yerdeki bir forenod’u çalıştırıyor`,
        ),
        `forenod connect ${a.id.replace('_', '-')}`,
      );
    const m = managedBy(a.id);
    if (m)
      add(
        'look',
        t(`${a.name} is managed on this computer: ${m}`, `${a.name} bu bilgisayarda yönetiliyor: ${m}`),
        t(
          'Forenod stays in shadow mode here. Only the organisation can change that.',
          'Forenod burada gölge modunda kalır. Bunu yalnız kurum değiştirebilir.',
        ),
      );
    if (a.id === 'codex') {
      const x = codexTrust();
      add(
        x.trusted >= x.of ? 'ok' : 'look',
        t(
          `Codex trusts ${x.trusted} of ${x.of} hooks`,
          `Codex ${x.of} kancanın ${x.trusted} tanesine güveniyor`,
        ),
        x.trusted >= x.of
          ? undefined
          : t(
              'Open Codex and choose "Trust all and continue", or run /hooks.',
              'Codex’i aç, "Trust all and continue" seç ya da /hooks yaz.',
            ),
      );
    }
    const mode = c.lastMode?.[a.id]?.mode;
    if (a.id === 'claude_code' && mode)
      add(
        mode === 'default' || mode === 'plan' ? 'ok' : 'look',
        t(
          `Claude Code was last in ${mode === 'default' ? 'manual' : mode} mode`,
          `Claude Code en son ${mode === 'default' ? 'manuel' : mode} moddaydı`,
        ),
        mode === 'auto'
          ? t(
              `It rarely asks there, so Forenod learns slowly. Shift+Tab for manual mode, or let Forenod ask now and then: ${c.app}/app/ask-first`,
              `Orada pek sormaz, Forenod da yavaş öğrenir. Shift+Tab ile manuel moda geç ya da Forenod arada bir sorsun: ${c.app}/app/ask-first`,
            )
          : undefined,
      );
    if (!plug) {
      const u = a.mcpUrl();
      const right = !!u && u === c.mcp;
      add(
        right ? 'ok' : 'look',
        right
          ? t(`${a.name} has Forenod’s MCP server`, `${a.name} içinde Forenod’un MCP sunucusu var`)
          : u
            ? t(
                `${a.name} looks for Forenod’s MCP server at ${u}`,
                `${a.name} Forenod’un MCP sunucusunu ${u} adresinde arıyor`,
              )
            : t(
                `${a.name} does not have Forenod’s MCP server`,
                `${a.name} içinde Forenod’un MCP sunucusu yok`,
              ),
        right
          ? undefined
          : u
            ? t(
                `This computer is connected to ${c.mcp}. forenod connect ${a.arg} moves it.`,
                `Bu bilgisayar ${c.mcp} adresine bağlı. forenod connect ${a.arg} taşır.`,
              )
            : t('Optional. forenod connect adds it.', 'İsteğe bağlı. forenod connect ekler.'),
      );
    }
  }
  const [cmd, ...args] = self();
  const lat: number[] = [];
  for (let i = 0; i < 12; i++) {
    const s = performance.now();
    spawnSync(cmd!, [...args, 'hook', 'claude', 'Notification'], {
      input: '{"session_id":"doctor"}',
      env: { ...process.env, FORENOD_NO_BACKGROUND: '1' },
    });
    lat.push(performance.now() - s);
  }
  lat.sort((x, y) => x - y);
  const p50 = Math.round(lat[6]!);
  add(
    p50 < 120 ? 'ok' : 'look',
    t(`A hook takes ${p50} ms here`, `Bir kanca burada ${p50} ms sürüyor`),
    p50 < 120
      ? undefined
      : t(
          'That is slow. A virus scanner may be looking at every start.',
          'Bu yavaş. Bir virüs tarayıcı her açılışa bakıyor olabilir.',
        ),
  );
  const err = tail(at.errors(), 2000)
    .split('\n')
    .filter(Boolean)
    .filter((l) => Date.now() - Date.parse(l.slice(0, 24)) < 86_400_000);
  if (err.length)
    add(
      'look',
      t(`${err.length} small problems in the last day`, `Son bir günde ${err.length} küçük sorun`),
      err.at(-1)!.slice(0, 160),
    );
  say();
  const bad = out.filter((l) => l[0] === 'bad').length;
  const eye = out.filter((l) => l[0] === 'look').length;
  say(
    bold(
      bad
        ? t(`${bad} thing${bad > 1 ? 's' : ''} to fix.`, `Düzeltilecek ${bad} şey var.`)
        : eye
          ? t(
              'Nothing is broken. The lines with ! are worth a look.',
              'Bozuk bir şey yok. Yanında ! olan satırlara bir bak.',
            )
          : t('All good.', 'Her şey yolunda.'),
    ),
  );
  return bad ? 1 : 0;
}
