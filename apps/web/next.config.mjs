import { join } from 'node:path';
import { VILLAGE } from './village.mjs';

const root = join(import.meta.dirname, '../..');
const dev = process.env.NODE_ENV === 'development';
/** Nothing of Forenod's may be framed, and nothing of it is loaded from anywhere else. */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (dev ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "media-src 'self'",
  "font-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');
/** The same for the village at the table, whose shapes unpack themselves and their pictures out of memory. */
const table = csp
  .replace("connect-src 'self'", "connect-src 'self' data: blob:")
  .replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'");
const year = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

/** @type {import('next').NextConfig} */
export default {
  /**
   * Strict mode runs every effect twice on a development server, now on the first page too. The village was written
   * before that, and things it says once (a save that ran out, a page that died) would never be seen. So it is
   * switched on for Forenod's half alone, in src/app/(site)/layout.tsx.
   */
  reactStrictMode: false,
  poweredByHeader: false,
  /**
   * A second server on the same folder must not share the build: each rewrites it, and the other then fails on files
   * that were just there. `NEXT_DIST_DIR=.next-check` keeps the second one to itself.
   */
  distDir: process.env.NEXT_DIST_DIR || '.next',
  transpilePackages: [
    '@echo/shared',
    '@forenod/api',
    '@forenod/db',
    '@forenod/game',
    '@forenod/mcp',
    '@forenod/model',
    '@forenod/record',
    '@forenod/taxonomy',
  ],
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'stripe', 'resend'],
  outputFileTracingRoot: root,
  turbopack: { root },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false, globalNotFound: true },
  async redirects() {
    return [
      // the four-choice ferry is the first evening of the long one now; a friend's old link still opens the old one (src/app/(site)/play)
      { source: '/first', destination: '/play', permanent: false },
      { source: '/tr', destination: '/?lang=tr', permanent: false },
      // ECHO's front page comes in two addresses, and each sets the language: whoever reads Turkish is taken to theirs
      {
        source: '/echo',
        has: [{ type: 'cookie', key: 'echo.lang', value: 'tr' }],
        destination: '/echo/tr',
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      // The village's rooms, voices and pictures come from elsewhere, so it has a looser rule, below.
      {
        source: `/:path((?!(?:${VILLAGE})(?:/|$)|duel$).*)`,
        headers: [
          { key: 'content-security-policy', value: csp },
          { key: 'permissions-policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'x-content-type-options', value: 'nosniff' },
          { key: 'referrer-policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/duel',
        headers: [
          {
            key: 'content-security-policy',
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
      {
        source: `/:path(${VILLAGE})/:rest*`,
        headers: [
          {
            key: 'content-security-policy',
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
      // What these two show is somebody's own, read in their browser: nothing on them comes from elsewhere or can go there.
      { source: '/:path(walk|which)', headers: [{ key: 'content-security-policy', value: csp }] },
      // The table ten friends sit at, on the owner's own computer (infra/table.mjs): the village too is the same for all of
      // them and tells nobody anything, so its page may speak with this computer alone. It comes last, since the last holds.
      {
        source: '/:path*',
        has: [{ type: 'host', value: '127.0.0.1' }],
        headers: [{ key: 'content-security-policy', value: table }],
      },
      // The village's heavy pictures are named by what is in them, so a browser may keep them for a year.
      {
        source:
          '/:path(echo-trailer\\.av1\\.mp4|echo-trailer\\.mp4|echo-trailer-poster\\.jpg|landing-back\\.png|title\\.png|logo\\.png)',
        headers: year,
      },
      { source: '/assets/:path*', headers: year },
    ];
  },
};
