import { mcp } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const go = (r: Request) => mcp().fetch(r);
export { go as GET, go as POST, go as DELETE, go as OPTIONS };
