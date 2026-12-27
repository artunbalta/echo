import type { MetadataRoute } from 'next';
import { site } from '@/server/api';
import { playable } from '@/lib/human';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const env = await site();
  return [
    '',
    OPEN_VILLAGE_PATH,
    ...(playable() ? ['/human'] : []),
    '/pricing',
    '/agents',
    '/connect',
    '/verify',
    '/lookback',
    '/transparency',
    '/privacy',
    '/terms',
    '/status',
  ].map((p) => ({ url: `${env.app}${p}` }));
}
