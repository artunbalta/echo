/** The sentence that hands a job over. The site shows the same one, to be copied into any agent. */
export const asMe = (job: string, lang: 'en' | 'tr'): string =>
  lang === 'tr'
    ? `${job}\n\nBunu benim yapacağım gibi yap. Önce forenod_profile ile beni oku. İki yoldan birini seçmen gereken her yerde kendin karar verme, forenod_decide ile bana göre hangisi olduğunu sor ve cevabına uy. Bir şeyi değiştirecek ilk adımdan önce planı forenod_plan’a sor. Sor derse dur, bana sor. Bitince neyi benim yerime, neyi kendin seçtiğini ve nedenini kısaca yaz.`
    : `${job}\n\nDo this the way I would. First read me with forenod_profile. Wherever you could go more than one way, do not choose for me: ask forenod_decide which way I would go, and follow its answer. Before the first step that changes anything, put the plan to forenod_plan. Where they say ask, stop and ask me. When you are done, write down in a few lines what you decided for me, what you chose yourself, and why.`;

/**
 * What was typed after a ready-made command. An app with a form hands it over whole. Claude Code cuts it at the first space and
 * passes on one word, but the agent sees the whole line right beside this, so it is sent there.
 */
export const typed = (what: string | undefined, lang: 'en' | 'tr'): string => {
  const w = (what ?? '').trim();
  if (/\s/.test(w)) return w;
  return lang === 'tr'
    ? `İş, bu komutun yanına yazdığım şey${w ? ` (“${w}” diye başlıyor)` : ''}. Orada bir şey yazmıyorsa ne yapacağını bana sor.`
    : `The job is what I typed next to this command${w ? ` (it starts with “${w}”)` : ''}. If nothing is there, ask me what to do.`;
};
