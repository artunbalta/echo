import { LIFETIME, RETURN_DELAY, type Voyage } from "./voyage";
import type { Lang } from "./story";

export function opensAt(v: Voyage) {
  return (v.tomorrow?.at ?? v.created) + RETURN_DELAY;
}
export function ticketTime(v: Voyage, lang: Lang) {
  return new Date(opensAt(v)).toLocaleString(lang === "tr" ? "tr-TR" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function recalled(v: Voyage, tr: boolean) {
  return v.choices[2] === 0
    ? tr
      ? "Yağmurda son kuru yeri ona vermiştin."
      : "You gave this passenger the last dry spot in the rain."
    : tr
      ? "Yağmurda saçakta kalmıştın. Yanındaki yolcu montunu sıkıyordu."
      : "You stayed under the awning. Beside you, a passenger wrung out a wet coat.";
}
export function returnStory(v: Voyage, tr: boolean) {
  const helped = v.choices[2] === 0,
    gave = v.revisit === 0;
  if (gave)
    return helped
      ? tr
        ? "Yolcu önce seni, sonra elindeki bileti tanıyor. “Dün yağmurda, bugün burada.” İki saat boyunca iskelede kalıyorsun."
        : "The passenger recognises you. “First the rain. Now this.” You watch the ferry pull away. Two hours until the next one."
      : tr
        ? "Bileti uzatıyorsun. Yolcu montunun kuru cebinden bir mandalina çıkarıp avucuna bırakıyor."
        : "You hold out the ticket. From a dry pocket, the passenger takes a tangerine and presses it into your palm.";
  return helped
    ? tr
      ? "“Dün için teşekkürler,” diyor. Gemi kalkarken iskeleden sana el sallıyor."
      : "“Thank you for yesterday,” the passenger says. You board. A hand rises on the pier as the boat pulls away."
    : tr
      ? "Bileti görevliye uzatıyorsun. Yolcu saatin altındaki sıraya oturuyor. Bir sonraki sefer iki saat sonra."
      : "You hand your ticket to the conductor. The passenger sits beneath the station clock. The next boat leaves in two hours.";
}
// A public route, never an answer, save ID, score, or report credential.
export function appointment(v: Voyage, tr: boolean, now = Date.now()) {
  const stamp = (n: number) =>
    new Date(n)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const at = opensAt(v);
  if (at >= v.created + LIFETIME) return null;
  const link = "https://echovirtualworld.com/first#ticket";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ECHO//The Last Ferry//EN",
    "BEGIN:VEVENT",
    "UID:echo-return-" + stamp(at) + "@echovirtualworld.com",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(at),
    "DTEND:" + stamp(at + 5 * 60000),
    "SUMMARY:ECHO - " + (tr ? "Dönüş bileti" : "The return ticket"),
    "DESCRIPTION:" + (tr ? "Aynı tarayıcıda aç." : "Open in the same browser.") + "\\n" + link,
    "URL:" + link,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:ECHO",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return lines.join("\r\n");
}
