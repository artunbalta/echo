/**
 * The village of ECHO, at the addresses it always had (src/app/(village)). It is out of the product's way and still works:
 * it keeps its own frame, its own rules about what a page may load, and its own choice of language.
 * `/human` is the site's; `/human/<code>` is a game, in the village (C140).
 */
export const VILLAGE =
  'account|api|audit|bench|claim|dashboard|demo|dev|echo|flow1|flow4|flow5|guess|human/[^/]+|in|island|mobile-test|moderation|onboard|parcel|pilot|playtest|raft|story|town|venue|village|walk|watch|which|world|you';
const at = new RegExp(`^/(?:${VILLAGE})(?:/|$)`);
/** `/duel` alone is the village's; `/duel/<id>` is the dare of the new ferry. */
export const parked = (path) => at.test(path) || path === '/duel';
