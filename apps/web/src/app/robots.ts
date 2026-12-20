import type { MetadataRoute } from 'next';
import { site } from '@/server/api';

export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  const env = await site();
  if (env.local) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // the village says `noindex` itself, page by page; only what was never a page to read is closed here
      disallow: [
        ...['/app', '/v1/', '/mcp', '/device', '/oauth', '/signin', '/practice', '/outbox', '/team'],
        ...['/api/', '/pilot', '/moderation', '/dev/', '/you', '/account', '/dashboard'],
      ],
    },
    sitemap: `${env.app}/sitemap.xml`,
  };
}
