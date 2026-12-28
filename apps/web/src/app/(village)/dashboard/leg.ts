/**
 * One way of a journey, and when two sayings are of the same one (C177). "I fly back on the eleventh", and a few days later "tomorrow at
 * noon I am going back": the titles have hardly a word in common, and it is one return, on the day that was said last. Somebody who is
 * away comes back once, so two returns with no setting out between them are one; two settings out are one only on the same day.
 */
import { plainly, spot } from './atlas';

export type Leg = { back: boolean; from?: string; to?: string };
const BACK = /^(donus\w*|don(mek|me|uyor\w*|ecek|ecegi\w*)|geri)$/, ROAD = /^(ucus\w*|ucag\w*|ucak\w*|ucma\w*|yolcul\w*|yol|yola|tren\w*|otobus\w*|feribot\w*|vapur\w*|gidis\w*|git(mek|me)|kalkis\w*|cikis\w*|seyahat\w*|sefer\w*|bilet(i|im|in|iniz)?)$/;
/** Words that say nothing of which journey it is. */
const PLAIN = /^(ev|eve|evime|evine|ile|ve|icin|is|sabah|ogle|oglen|aksam|gece|tatil|gezi|bayram|memleket|memlekete|havaalani|havaalanina|havalimani|havalimanina|hizli|otomobil\w*|araba\w*)$/;
/** What a title says of a journey of one's own, or nothing: getting back to a customer, buying a ticket, somebody else's flight and going there and back in one are not a way. `who` are the ones along, `said` the sentence it was said with: "tomorrow at seven I have my bus, I am going back" may be titled only a bus ride. */
export function legOf(title: string, who: string[] = [], places: string[] = [], said = ''): Leg | undefined {
  const along = who.flatMap((w) => plainly(w).split(' ')), town = (w: string) => !!spot(w) || places.some((p) => plainly(p) === plainly(w)), leg: Leg = { back: false }, rest: string[] = []; let road = false, there = false, known = false;
  for (const raw of title.split(/[\s,./-]+/).filter(Boolean)) {
    const [name, end = ''] = raw.split(/['’]/), k = plainly(name), e = plainly(end); if (!k) continue;
    if (BACK.test(k)) { leg.back = true; continue; } if (ROAD.test(k)) { road = true; if (/^gidis/.test(k)) there = true; continue; } if (PLAIN.test(k) || along.some((a) => a.length > 1 && k.startsWith(a))) continue;
    if (town(name)) { if (/^n?[iu]n$/.test(e)) return; known = true; leg[/^n?[dt][ae]n/.test(e) || (!e && leg.from === undefined && /\bd[oö]n/iu.test(title)) ? 'from' : 'to'] = name; continue; }
    // "Annenlerden dönüş": from whose house does not say which journey it is, and a town nobody knows here is still one. Anything else in the name makes it another matter.
    const home = /\bd[oö]n/iu.test(title), own = /^\p{Lu}/u.test(name) && !!e; if (home && own && /^n?[dt][ae]n/.test(e)) { leg.from = name; continue; } if (home && /\w{3,}[dt][ae]n$/.test(k)) continue;
    if (!home && !known && (own ? /^[yn]?[ae]$/.test(e) : /\w{3,}[ae]$/.test(k))) { leg.to = name; continue; } if (/^n?[iu]n$/.test(e)) return; rest.push(k);
  }
  // "Ankara'ya imza gidişi": with the town said, what is left is what for; but not whose it is, nor something to be done about it.
  if (rest.length && (!known || rest.some((w) => /[mnr][iu]n$|^(al|alma|almak|ayirt\w*|rezerv\w*|iptal\w*|hazirl\w*|degis\w*|bak\w*|odeme\w*)$/.test(w)))) return;
  if (road && !leg.back && !leg.from && !leg.to && !there) { const t = plainly(said.replace(/['’]/g, '')); leg.back = /\b(don(uyor\w*|ecegi\w*|ecek|us\w*|er\w*|mem|memiz)|(fly|flying|head|heading|go|going|come|coming|drive|train|flight|bus) (back|home)|way (back|home))\b/.test(t) && !/\b(gid\w*|gitmek)\b/.test(t); }
  return (leg.back || road) && !(leg.back && there) ? leg : undefined;
}
/** Two names for where may be a town and its country. */
const one = (a: string, b: string) => { if (plainly(a) === plainly(b)) return true; const x = spot(a), y = spot(b); return !!x && !!y && x.land === y.land && (!x.city || !y.city || x.city === y.city); };
export function alongside(a: Leg, b: Leg): boolean {
  return a.back === b.back && !(a.from && b.from && !one(a.from, b.from)) && !(a.to && b.to && !one(a.to, b.to)) && !(a.from && b.to && one(a.from, b.to)) && !(a.to && b.from && one(a.to, b.from));
}
