/** In JavaScript \b and \w know only the English letters, so "şifre" would have no edge to find. These know every letter. */
const L = '\\p{L}\\p{N}_';
const EDGE = `(?:(?<=[${L}])(?![${L}])|(?<![${L}])(?=[${L}]))`;
export const letters = (r: RegExp): RegExp =>
  new RegExp(
    r.source.replace(/\[[^\]]*\]|\\[bw]/g, (m) =>
      m === '\\b' ? EDGE : m === '\\w' ? `[${L}]` : m.replace(/\\w/g, L),
    ),
    'u',
  );

/** Words only an English sentence has. */
export const ENGLISH =
  /\b(?:the|to|of|for|with|my|your|our|them|their|from|and|is|are|into|every|all|that|this|which)\b/;
/** So that the "soup" of an English sentence is not taken for a Turkish "okuyup". */
export const isEnglish = (t: string): boolean => ENGLISH.test(t) && !/[çğıöşü]/.test(t);
