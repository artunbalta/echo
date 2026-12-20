import { NextResponse, type NextRequest } from 'next/server';
import { parked } from '../village.mjs';

const YEAR = 365 * 86_400;
/**
 * Two things an address can carry. `?lang=tr` is a link meant to be read in Turkish: the choice is kept, as if the reader had pressed
 * the button, and the address is made plain again. `?ref=` says where somebody came from: the first one wins and is kept for thirty
 * days, as the privacy page says, and a browser that asks not to be tracked gets no cookie.
 */
export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const secure = url.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const lang = url.searchParams.get('lang');
  let res = NextResponse.next();
  if ((lang === 'tr' || lang === 'en') && !parked(url.pathname)) {
    url.searchParams.delete('lang');
    res = NextResponse.redirect(url);
    for (const k of ['lang', 'echo.lang'])
      res.cookies.set(k, lang, { path: '/', maxAge: YEAR, sameSite: 'lax', secure });
  }
  const ref = url.searchParams.get('ref') ?? '';
  if (
    /^[\w.-]{1,40}$/.test(ref) &&
    !req.cookies.has('ref') &&
    req.headers.get('dnt') !== '1' &&
    req.headers.get('sec-gpc') !== '1'
  )
    res.cookies.set('ref', ref, { path: '/', maxAge: 30 * 86_400, sameSite: 'lax', httpOnly: true, secure });
  return res;
}
export const config = {
  matcher: [
    {
      source: '/((?!_next/|api/|v1/|mcp|oauth/|film/|\\.well-known/).*)',
      has: [{ type: 'query', key: 'ref' }],
    },
    {
      source: '/((?!_next/|api/|v1/|mcp|oauth/|film/|\\.well-known/).*)',
      has: [{ type: 'query', key: 'lang' }],
    },
  ],
};
