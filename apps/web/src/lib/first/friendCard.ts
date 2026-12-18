import type { Lang } from "./story";
import type { DuelSeat } from "./friend";

export type PublicScore = { seat: DuelSeat; score: number };

export function seatLabel(seat: DuelSeat, lang: Lang, viewer: "player" | "other" = "player") {
  const tr = lang === "tr";
  if (seat === "echo") return "ECHO";
  if (seat === "friend") return viewer === "player" ? (tr ? "Arkadaşın" : "Your friend") : tr ? "Arkadaşım" : "My friend";
  return viewer === "player" ? (tr ? "Sen" : "You") : tr ? "Ben" : "Me";
}

/**
 * An offline, score-only postcard. No real name, invitation, host, choices, timing,
 * session identifier or remote images. The owner previews it before saving or sharing.
 */
export function drawScores(canvas: HTMLCanvasElement, lang: Lang, scores: PublicScore[]) {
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
  const text = (label: string, x: number, y: number, size: number, weight = 400) => {
    ctx.font = weight + " " + size + "px Helvetica Neue, Helvetica, Arial, sans-serif";
    ctx.letterSpacing = -size * 0.044 + "px";
    ctx.fillText(label, x, y, W - 160);
  };
  text("ECHO", 80, 122, 56, 700);
  text(tr ? "Son Vapur" : "The Last Ferry", 80, 285, 42);
  text(tr ? "Beni kim tanıyor?" : "Who knows me best?", 80, 400, 98, 500);
  text(tr ? "Doğru tahminler" : "Correct predictions", 80, 589, 35);
  for (let i = 0; i < scores.length; i++) {
    const y = 645 + i * 144;
    ctx.fillRect(80, y, 920, 2);
    text(seatLabel(scores[i].seat, lang, "other"), 80, y + 92, 58);
    ctx.textAlign = "right";
    text(scores[i].score + " / 3", 1000, y + 92, 62);
    ctx.textAlign = "left";
  }
  ctx.fillRect(80, 645 + scores.length * 144, 920, 2);
  text(tr ? "Sıra sende." : "Your turn.", 80, 1260, 44);
}
