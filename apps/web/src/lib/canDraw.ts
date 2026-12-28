/**
 * Whether this browser can draw the village (DECISIONS C115).
 *
 * Three needs WebGL 2. Some of the browsers inside phone apps, and phones with it blocked, do not have it,
 * and asking only once the village is being built means a visitor waits through a load to be told no. So it
 * is asked first, on a canvas that is thrown away.
 */
let answer: boolean | null = null;

/** `anew` asks the browser once more: what it could not do a moment ago it may do now, and the other way round. */
export function canDrawVillage(anew = false): boolean {
  if (answer !== null && !anew) return answer;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    answer = gl !== null;
    // A phone allows few of these at a time, so this one is given back at once.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    answer = false;
  }
  return answer;
}

/**
 * A village that takes the page down with it leaves nothing behind to say so: the browser reloads the page
 * and it happens again. So a load leaves a mark for the tab and takes it away when it is over, whichever
 * way it ends. A mark still there on the next load is a page that died.
 */
const MARK = "echo.village.loading";

export function diedLoading(): boolean {
  try {
    return sessionStorage.getItem(MARK) !== null;
  } catch {
    return false;
  }
}

export function markLoading(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(MARK, "1");
    else sessionStorage.removeItem(MARK);
  } catch {
    // a browser that keeps nothing cannot be asked
  }
}
