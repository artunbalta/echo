'use client';
import { useEffect, useState, type ComponentType } from 'react';
import type { DeskProps } from './Dashboard';
import { tongueOf } from './tongueOf';
import type { Tongue } from './tongue';

/** The desk in its own language (C186). What it says is made when it is loaded, so the language is found first and the desk is loaded after. */
export default function Door({ site, ...desk }: DeskProps & { site: Tongue }) {
  const [Desk, open] = useState<ComponentType<DeskProps> | null>(null), [shut, setShut] = useState(false);
  useEffect(() => {
    let gone = false; const own = ['localhost', '127.0.0.1'].includes(location.hostname), ask = () => (own ? fetch('/api/dashboard?source=hesap', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forenod': 'local' }, cache: 'no-store', body: '{"op":"oku"}' }) : fetch('/api/masa/defter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: '{"op":"oku"}' }));
    void (async () => {
      const t = await tongueOf(desk.guest ? null : (desk.me?.id ?? 'bura'), site, ask); if (gone) return;
      (globalThis as { deskTongue?: Tongue }).deskTongue = t; document.documentElement.lang = t; document.title = t === 'tr' ? 'Forenod · Kişisel dünya' : 'Forenod · Your desk';
      const { default: Loaded } = await import('./Dashboard'); if (!gone) open(() => Loaded);
    })().catch(() => { if (!gone) setShut(true); });
    return () => { gone = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (Desk) return <Desk {...desk} />;
  // A file of the desk that did not come, on a train or right after a new version. Loading the page again is theirs to press: by itself it could go round for ever.
  return shut
    ? <div className="forenodDesk"><p className="limit" role="alert" style={{ padding: 24 }}>{site === 'tr' ? 'Masa açılamadı.' : 'The desk did not open.'} <button className="soft" onClick={() => location.reload()}>{site === 'tr' ? 'Yeniden dene' : 'Try again'}</button></p></div>
    : <div className="forenodDesk" aria-busy="true" />;
}
