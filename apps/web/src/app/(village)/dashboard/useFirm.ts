import { useEffect, useRef, useState } from 'react';
import type { Me } from '@/lib/desk/plans';
import type { Company, Unit } from '@/lib/desk/people';
import { tell } from './account';
import { unheard } from './again';
import { exampleFirm } from './mates';

export type Invite = { id: string; name: string; units: Unit[]; code: string };
/** One word to the company: nothing where it was done, and otherwise what went wrong. */
export type Order = (body: object) => Promise<string>;
type Said = { company?: Company | null; me?: Me; invite?: Omit<Invite, 'code'> };
/** The company they are in, asked for when the desk opens, when they come back to it, and with every word of their own to it (C152). */
export function useFirm(me: Me | null, sample: boolean, know: (me: Me) => void, called: () => void) {
  const [real, put] = useState<Company | null>(null), [invite, offer] = useState<Invite | null>(null), [made, make] = useState<Company | null>(null), last = useRef(0), [again, listening] = useState(''), tried = useRef(new Set<string>()), asks = useRef(0);
  const shown = useRef(0), sent = useRef({ body: '', key: '' });
  /** What was asked for before and is answered only now shows a company as it was, or one they have left since: it is not put over what is there (C169). */
  const take = (mine: number, d: Said, changed: boolean) => { if (mine < shown.current) return void (changed && order({ op: 'bak' })); shown.current = mine; if (d.company !== undefined) put(d.company); if (d.me) know(d.me); };
  const order: Order = async (body) => {
    // The same words sent again, because no answer came, are the same saying: it is told once.
    const { op } = body as { op?: string }, words = JSON.stringify(body); if (op === 'anlat' && sent.current.body !== words) sent.current = { body: words, key: Math.random().toString(36).slice(2, 14) + Date.now().toString(36) };
    const mine = ++asks.current, r = await tell<Said>(op === 'anlat' ? { ...body, key: sent.current.key } : body, '/sirket'); if (!r.ok) return r.error; if (op === 'anlat') sent.current = { body: '', key: '' }; take(mine, r.data, op !== 'bak'); return '';
  };
  const look = () => { if (!me?.company || Date.now() - last.current < 20_000) return; last.current = Date.now(); void order({ op: 'bak' }); };
  /** After something was told, a second listener is asked once more about that delivery (C165). What was said meanwhile is not written over by what comes back. */
  useEffect(() => {
    if (!real || !me || again) return; const id = unheard(real, me.id, Date.now(), tried.current); if (!id) return;
    tried.current.add(id); listening(id); const mine = ++asks.current;
    void tell<Said>({ op: 'dinle', id }, '/sirket').then((r) => { listening(''); if (r.ok) take(mine, r.data, true); });
  }, [real, again]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { make(exampleFirm(Date.now())); }, []);
  useEffect(() => {
    last.current = 0; look(); const back = () => document.visibilityState === 'visible' && look();
    document.addEventListener('visibilitychange', back); return () => document.removeEventListener('visibilitychange', back);
  }, [me?.id, me?.company]);
  useEffect(() => {
    const at = new URL(location.href), code = at.searchParams.get('davet'); if (!me || !code) return;
    at.searchParams.delete('davet'); history.replaceState(null, '', at.pathname + at.search + at.hash);
    void tell<Said>({ op: 'davet', code }, '/sirket').then((r) => { if (!r.ok || !r.data.invite) return; if (r.data.invite.id !== me.company) offer({ ...r.data.invite, code }); called(); });
  }, [me?.id]);
  return { again, firm: sample ? made : me?.company ? real : null, own: sample ? 'o-ben' : (me?.id ?? ''), invite: sample ? null : invite, order: async (body: object) => { const wrong = await order(body); if (!wrong && (body as { op?: string }).op === 'katil') offer(null); return wrong; }, decline: () => offer(null), look };
}
