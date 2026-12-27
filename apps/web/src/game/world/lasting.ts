/**
 * What outlives every world: a form built once and drawn by each world after it. Three hangs a listener on a form for
 * every renderer that has drawn it, and that listener holds the renderer, its canvas and the whole world drawn on it;
 * so a renderer that goes has to let go of these too (C169). A renderer still drawing takes the form up again by itself.
 */
const held = new Set<{ dispose(): void }>();
export const lasting = <T extends { dispose(): void }>(x: T): T => { held.add(x); return x; };
export const letGo = () => { for (const x of held) x.dispose(); };
