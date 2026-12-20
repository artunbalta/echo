import { mcp } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const go = (r: Request) => mcp().fetch(r);
export { go as POST, go as OPTIONS };
