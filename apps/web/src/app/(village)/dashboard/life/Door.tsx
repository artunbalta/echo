'use client';
import { useEffect, useState, type ComponentType } from 'react';
import type { Village } from '../stage';
import type { Tongue } from '../tongue';
import { keptTongue } from '../tongueOf';

/** The film in the language of the desk it was opened from, or of the site (C187). */
export default function Door({ site, place }: { site: Tongue; place: Village }) {
  const [Film, open] = useState<ComponentType<{ place: Village }> | null>(null);
  useEffect(() => {
    let gone = false; const t = keptTongue() ?? site; (globalThis as { deskTongue?: Tongue }).deskTongue = t; document.documentElement.lang = t; document.title = t === 'tr' ? 'Forenod · Beş yıl' : 'Forenod · Five years';
    void import('./LifeFilm').then((m) => { if (!gone) open(() => m.default); }).catch(() => { if (!gone) location.assign('/dashboard'); });
    return () => { gone = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return Film ? <Film place={place} /> : <main className="lifeFilm" aria-busy="true" />;
}
