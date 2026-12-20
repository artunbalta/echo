'use client';

import { useEffect } from 'react';
import { tell } from '@/lib/tell';

/** Counts that a page was opened. */
export default function Seen({ name }: { name: Parameters<typeof tell>[0] }) {
  useEffect(() => tell(name), [name]);
  return null;
}
