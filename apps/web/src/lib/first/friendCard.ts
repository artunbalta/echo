import type { Lang } from "./story";
import type { DuelSeat } from "./friend";

export type PublicScore = { seat: DuelSeat; score: number };

export function seatLabel(seat: DuelSeat, lang: Lang, viewer: "player" | "other" = "player") {
  const tr = lang === "tr";
  if (seat === "echo") return "Echo";
  if (seat === "friend")
    return viewer === "player" ? (tr ? "Arkadaşın" : "Your friend") : tr ? "Arkadaşım" : "My friend";
  return viewer === "player" ? (tr ? "Sen" : "You") : tr ? "Ben" : "Me";
}

// A public scorecard is a self-reported souvenir. Its contents can be
// edited. Never import it as a reply or treat it as verified study data.
const order: DuelSeat[] = ["friend", "echo", "self"];
export function scoreLink(scores: readonly PublicScore[], lang: Lang) {
  if (
    (scores.length !== 2 && scores.length !== 3) ||
    !scores.every(({ seat, score }, i) => seat === order[i] && Number.isInteger(score) && score >= 0 && score <= 3)
  )
    throw new Error("Invalid scorecard");
  return "#scores.1." + lang + "." + scores.map(({ score }) => score).join("");
}
export function readScore(hash: string): { lang: Lang; scores: PublicScore[] } | null {
  const match = /^#scores\.1\.(en|tr)\.([0-3]{2,3})$/.exec(hash);
  if (!match) return null;
  return {
    lang: match[1] as Lang,
    scores: Array.from(match[2], (value, i) => ({ seat: order[i], score: Number(value) })),
  };
}

/**
 * Offline, score-only postcard. No real name, private links, host, choices,
 * timing, session identifier or remote images. Preview before saving.
 */
export function drawScores(
  canvas: HTMLCanvasElement,
  lang: Lang,
  scores: PublicScore[],
  picture?: HTMLImageElement,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const tr = lang === "tr",
    W = 1080,
    H = 1350;
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#000";
  const text = (label: string, x: number, y: number, size: number, weight = 400, serif = false, max = 924) => {
    ctx.font =
      weight +
      " " +
      size +
      "px " +
      (serif ? '"Times New Roman",Times,serif' : '"Helvetica Neue",Helvetica,Arial,sans-serif');
    ctx.letterSpacing = -size * (serif ? 0.055 : 0.036) + "px";
    ctx.fillText(label, x, y, max);
  };
  text("ECHO", 76, 118, 60, 700);
  ctx.textAlign = "right";
  text(tr ? "Son Vapur" : "The Last Ferry", 1002, 118, 36);
  ctx.textAlign = "left";
  ctx.fillRect(78, 155, 924, 3);
  if (picture) {
    ctx.textAlign = "center";
    text(tr ? "Beni kim daha iyi tanıyor?" : "Who knows me better?", W / 2, 287, 97, 400, true);
    ctx.drawImage(picture, 153, 305, 774, 299);
    ctx.textAlign = "left";
  } else {
    text(tr ? "Beni kim" : "Who knows", 72, 330, 128, 400, true);
    text(tr ? "daha iyi tanıyor?" : "me better?", 72, 445, 128, 400, true);
  }
  text(tr ? "Üç kararda doğru tahminler" : "Correct guesses in three decisions", 78, 643, 39);
  const gap = 518 / scores.length;
  scores.forEach(({ seat, score }, i) => {
    const y = 687 + gap * i;
    ctx.fillRect(78, y, 924, 2);
    text(seatLabel(seat, lang, "other"), 78, y + gap / 2 + 24, 74, 400, false, 580);
    ctx.textAlign = "right";
    text(score + " / 3", 1002, y + gap / 2 + 36, 113, 400, true, 325);
    ctx.textAlign = "left";
  });
  ctx.fillRect(78, 1205, 924, 3);
  text(tr ? "Şimdi senin sıran." : "Your turn.", 78, 1290, 45);
}
