/** Stored interface preference for the game. The opening page itself
 * uses its requested URL, so / stays English even with an old cookie. */
export type ServedLang = "en" | "tr";

/** The reader's own choice, as the server can see it. `setLang` writes it; the browser keeps its copy in storage too. */
export const LANG_COOKIE = "echo.lang";

/** The language the reader chose here, and English where they have chosen none. Anything else in the cookie is not a choice. */
export function langOf(cookie: string | undefined): ServedLang {
  return cookie === "tr" ? "tr" : "en";
}
