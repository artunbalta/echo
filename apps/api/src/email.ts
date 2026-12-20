import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { iso, type Ctx } from './env.ts';
export type Lang = 'en' | 'tr';
/** a heading inside a sentence: "I" stays as it is, and the Turkish İ becomes a plain i */
const low = (x: string): string =>
  x.startsWith('I ') ? x : (x.startsWith('İ') ? 'i' : x.charAt(0).toLowerCase()) + x.slice(1);
/** What a letter is made of: a sentence, one thing to press, small print, a heading, a list whose lines may each have a small link, a table with its first row as the heading. */
export type Part =
  | string
  | { link: string; url: string }
  | { small: string }
  | { head: string }
  | { list: { text: string; link?: string; url?: string }[] }
  | { table: string[][] };
export interface Mail {
  kind: string;
  to: string;
  subject: string;
  lines: Part[];
}
const esc = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Words in `backticks` are set like a command. */
const rich = (s: string): string =>
  esc(s).replace(
    /`([^`]+)`/g,
    '<code style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em;letter-spacing:0">$1</code>',
  );
const LINE = 'border-bottom:1px solid #000;padding:11px 0;font-size:16px;line-height:1.4;vertical-align:top';
function asHtml(l: Part): string {
  if (typeof l === 'string')
    return `<p style="margin:0 0 18px;font-size:17px;line-height:1.5">${rich(l)}</p>`;
  if ('link' in l)
    return `<p style="margin:26px 0"><a href="${esc(l.url)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;padding:16px 24px;font-size:17px;font-weight:500">${esc(l.link)} &rarr;</a></p>`;
  if ('head' in l)
    return `<h2 style="margin:34px 0 12px;font-size:22px;font-weight:500;letter-spacing:-.04em;line-height:1.1">${esc(l.head)}</h2>`;
  if ('list' in l)
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;border-top:1px solid #000;margin:0 0 22px">${l.list.map((x) => `<tr><td style="${LINE}">${rich(x.text)}${x.url ? `<br><a href="${esc(x.url)}" style="color:#000;font-size:14px;text-underline-offset:3px">${esc(x.link ?? x.url)}</a>` : ''}</td></tr>`).join('')}</table>`;
  if ('table' in l) {
    const [head, ...rows] = l.table;
    const cell = (tag: 'td' | 'th', x: string, i: number, more: string) =>
      `<${tag} style="${LINE};font-weight:400;text-align:${i ? 'right' : 'left'};padding-left:${i ? 12 : 0}px;${more}">${esc(x)}</${tag}>`;
    return `<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;border-top:1px solid #000;margin:0 0 22px"><tr>${(head ?? []).map((x, i) => cell('th', x, i, 'font-size:13px;color:#444')).join('')}</tr>${rows.map((r) => `<tr>${r.map((x, i) => cell('td', x, i, '')).join('')}</tr>`).join('')}</table>`;
  }
  return `<p style="margin:0 0 14px;font-size:13px;line-height:1.5;color:#555">${esc(l.small)}</p>`;
}
function asText(l: Part): string {
  if (typeof l === 'string') return l;
  if ('link' in l) return `${l.link}:\n${l.url}`;
  if ('head' in l) return l.head;
  if ('list' in l)
    return l.list.map((x) => `- ${x.text}${x.url ? `\n  ${x.link}: ${x.url}` : ''}`).join('\n');
  if ('table' in l) {
    const [head, ...rows] = l.table;
    return rows
      .map(
        (r) =>
          `- ${r[0]}: ${r
            .slice(1)
            .map((x, i) => `${low(head![i + 1]!)} ${x}`)
            .join(', ')}`,
      )
      .join('\n');
  }
  return l.small;
}
/** Black on white, the way the site is. No pictures, no tracking. */
export function render(m: Mail): { html: string; body: string } {
  const body = m.lines.map(asText).join('\n\n') + '\n\nForenod\nIt nods before you do.\n';
  const p = m.lines.map(asHtml).join('');
  return {
    body,
    html: `<!doctype html><html><body style="margin:0;background:#fff;color:#000;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:-.01em"><div style="max-width:560px;margin:0 auto;padding:36px 24px"><div style="font-size:28px;font-weight:700;letter-spacing:-.07em;margin-bottom:36px">Forenod</div>${p}<div style="border-top:1px solid #000;margin-top:36px;padding-top:14px;font-size:13px">It nods before you do.</div></div></body></html>`,
  };
}
/** Every letter is kept in the outbox first. With a key it goes out through Resend; without one it stays there, readable on this computer. */
export async function post(c: Ctx, m: Mail): Promise<{ id: string; sent: boolean }> {
  const { html, body } = render(m);
  const id = newId('mail');
  await c.db.run(
    sql`insert into outbox (id, kind, recipient, subject, html, body, created_at) values (${id}, ${m.kind}, ${m.to}, ${m.subject}, ${html}, ${body}, ${iso(c.now())})`,
  );
  if (!c.env.resend) return { id, sent: false };
  try {
    const { Resend } = await import('resend');
    const r = await new Resend(c.env.resend).emails.send(
      { from: c.env.emailFrom, to: m.to, subject: m.subject, html, text: body },
      { idempotencyKey: id },
    );
    if (r.error) throw new Error(r.error.message);
    const open = m.kind === 'signin' || m.kind === 'invite';
    /* a link that opens something is not kept once it is on its way */ await c.db.run(
      open
        ? sql`update outbox set sent_at = now(), provider_id = ${r.data?.id ?? null}, html = '', body = '' where id = ${id}`
        : sql`update outbox set sent_at = now(), provider_id = ${r.data?.id ?? null} where id = ${id}`,
    );
    return { id, sent: true };
  } catch (e) {
    await c.db.run(
      sql`update outbox set error = ${String(e instanceof Error ? e.message : e).slice(0, 300)} where id = ${id}`,
    );
    return { id, sent: false };
  }
}
