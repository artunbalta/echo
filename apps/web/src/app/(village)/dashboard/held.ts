import { useEffect, useRef, useState } from 'react';

/** Something small that opens on a press and shuts on Escape or a press anywhere else. */
export function useHeld<T extends HTMLElement>() {
  const [held, hold] = useState(false), at = useRef<T>(null);
  useEffect(() => {
    if (!held) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !at.current?.contains(e.target as Node)) hold(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', away);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', away); };
  }, [held]);
  return { held, hold, at };
}
