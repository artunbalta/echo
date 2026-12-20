import type { MetadataRoute } from 'next';
import { site } from '@/server/api';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const env = await site();
  return [
    '',
    '/play',
    '/pricing',
    '/connect',
    '/verify',
    '/lookback',
    '/transparency',
    '/privacy',
    '/terms',
    '/status',
  ].map((p) => ({ url: `${env.app}${p}` }));
}
