import { api } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const go = (r: Request) => api().fetch(r);
export { go as GET, go as POST, go as PUT, go as PATCH, go as DELETE, go as OPTIONS };
