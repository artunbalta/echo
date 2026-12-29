/**
 * Somebody's own meeting notes, asked of Granola with the key they gave (C183). Granola lets no browser ask it from another page, so the key
 * goes through here: it is used for this one question and written nowhere, nor is what came back. Only two things are ever asked: the names and
 * days of the last thirty notes, and what one of them comes to. What each of them said is left where it is, and who was there is
 * dropped here; of who wrote them, only how the one whose key it is is called goes on.
 */
const AT = 'https://public-api.granola.ai/v1/notes', MOST = 30;
const WHY: Record<number, string> = {
  401: 'Granola bu anahtarı tanımadı. Granola’da Connectors, Personal API keys sayfasından yenisini al.',
  403: 'Granola bu hesaba izin vermedi. Aboneliğin bitmiş ya da çalışma alanının yöneticisi bunu kapatmış olabilir.',
  404: 'Bu notun özeti yok.',
  429: 'Granola’ya çok hızlı soruldu. Bir dakika sonra yeniden dene.',
};
type Note = { owner?: { name?: unknown; email?: unknown } | null; id?: unknown; title?: unknown; created_at?: unknown; summary_text?: unknown; summary_markdown?: unknown; calendar_event?: { scheduled_start_time?: unknown } | null };
const said = (x: unknown) => (typeof x === 'string' ? x : '');
/** Whose key it is: whoever wrote most of what it opens. A meeting calls them by that name, which may be nothing like the one on their desk. */
function whose(notes: Note[]): string {
  const by = new Map<string, { n: number; name: string }>();
  for (const { owner } of notes) { const at = said(owner?.email) || said(owner?.name), o = by.get(at) ?? { n: 0, name: '' }; if (at) by.set(at, { n: o.n + 1, name: o.name || said(owner?.name).trim().slice(0, 48) }); }
  return [...by.values()].sort((a, b) => b.n - a.n)[0]?.name ?? '';
}
export async function askGranola(key: unknown, note: unknown, signal?: AbortSignal): Promise<{ status: number; data: { error: string } | { me: string; notes: { id: string; title: string; at: string }[] } | { summary: string; at: string } }> {
  if (typeof key !== 'string' || !/^[\x21-\x7e]{10,400}$/.test(key)) return { status: 400, data: { error: 'Granola kişisel API anahtarını kontrol et.' } };
  if (note !== undefined && note !== null && (typeof note !== 'string' || !/^not_\w{1,40}$/i.test(note))) return { status: 400, data: { error: 'Geçersiz not.' } };
  try {
    const late = AbortSignal.timeout(15_000), r = await fetch(AT + (note ? '/' + note : '?page_size=' + MOST), { headers: { Authorization: 'Bearer ' + key }, cache: 'no-store', redirect: 'error', signal: signal ? AbortSignal.any([signal, late]) : late });
    // A key Granola does not know is not somebody who is not signed in here: that has a number of its own.
    if (!r.ok) return { status: r.status === 401 ? 400 : WHY[r.status] ? r.status : 502, data: { error: WHY[r.status] ?? 'Granola şu an cevap vermiyor. Biraz sonra yeniden dene.' } };
    const d = (await r.json()) as Note & { notes?: Note[] };
    // The day it was held, where a calendar knew it; the note may have been opened on another.
    if (note) return { status: 200, data: { summary: (said(d.summary_text) || said(d.summary_markdown)).slice(0, 16_000), at: said(d.calendar_event?.scheduled_start_time) || said(d.created_at) } };
    const all = Array.isArray(d.notes) ? d.notes : [];
    return { status: 200, data: { me: whose(all), notes: all.filter((n) => said(n.id)).slice(0, MOST).map((n) => ({ id: said(n.id), title: said(n.title).slice(0, 200), at: said(n.created_at) })) } };
  } catch {
    return { status: 502, data: { error: 'Granola’ya ulaşılamadı. Biraz sonra yeniden dene.' } };
  }
}
