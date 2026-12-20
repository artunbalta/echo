import { spawnSync } from 'node:child_process';
import { userInfo } from 'node:os';
import { existsSync, home, join, readJson, readdirSync, readText } from './store.ts';

// An organisation's rules for this computer can be in three places: a file, a device profile (macOS), or the
// settings Claude Code keeps from its website. When they touch hooks, plugins or permissions, Forenod only watches.

/** Rules that say an administrator wants to decide this themselves (spec 6.3). */
const THEIRS = [
  'allowManagedHooksOnly',
  'disableAllHooks',
  'allowManagedPermissionRulesOnly',
  'strictKnownMarketplaces',
  'blockedMarketplaces',
];
const UNREADABLE = 'the managed settings could not be read';
const root = (): string | undefined => process.env.FORENOD_MANAGED_DIR;

/** The files a device profile leaves on a Mac, for everybody and for this person. */
function profiles(domain: string): string[] {
  const name = `${domain}.plist`;
  if (root()) return [join(root()!, name)].filter(existsSync);
  if (process.platform !== 'darwin') return [];
  const dir = '/Library/Managed Preferences';
  return [join(dir, name), join(dir, userInfo().username, name)].filter(existsSync);
}
function readProfile(path: string): Record<string, any> | null {
  const r = spawnSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', path], {
    encoding: 'utf8',
    timeout: 1500,
  });
  try {
    return JSON.parse(r.stdout) as Record<string, any>;
  } catch {
    return null;
  }
}

function claude(): string | null {
  const dir =
    root() ??
    (process.platform === 'darwin' ? '/Library/Application Support/ClaudeCode' : '/etc/claude-code');
  const more = join(dir, 'managed-settings.d');
  const files = [
    join(dir, 'managed-settings.json'),
    ...(existsSync(more)
      ? readdirSync(more)
          .filter((f) => f.endsWith('.json'))
          .map((f) => join(more, f))
      : []),
    join(process.env.CLAUDE_CONFIG_DIR || join(home(), '.claude'), 'remote-settings.json'),
  ].filter(existsSync);
  const all = [
    ...files.map((f) => readJson<Record<string, any>>(f)),
    ...profiles('com.anthropic.claudecode').map(readProfile),
  ];
  for (const s of all) {
    if (!s) return UNREADABLE;
    const k = THEIRS.find((x) => s[x]);
    if (k) return `managed settings (${k})`;
    if (s.permissions?.disableBypassPermissionsMode && s.permissions?.ask)
      return 'managed settings (permissions)';
  }
  return null;
}
function codex(): string | null {
  const says = (t: string | null): boolean => !!t && /hooks|approval/i.test(t);
  if (says(readText(join(root() ?? '/etc/codex', 'requirements.toml')))) return 'managed requirements';
  for (const p of profiles('com.openai.codex')) {
    const s = readProfile(p);
    if (!s) return UNREADABLE;
    if (says(Buffer.from(String(s.requirements_toml_base64 ?? ''), 'base64').toString('utf8')))
      return 'managed requirements';
  }
  return null;
}
/** What manages this agent here, in a few words, or null. */
export const managedBy = (agent: string): string | null =>
  agent === 'claude_code' ? claude() : agent === 'codex' ? codex() : null;
