import type { Lang } from "@/lib/lang";

// Built against the 28.5-second score from echo-calls-it. Drawing depends
// only on the clock, so a scrub, resize or replay always finds the same pose.
export const LENGTH = 28.5;
const PI = Math.PI;
const ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const ease = (t: number, a: number, b: number) => {
  const x = ramp(t, a, b);
  return x * x * (3 - 2 * x);
};
const out = (t: number, a: number, b: number) => 1 - (1 - ramp(t, a, b)) ** 3;
const paper = "#fff",
  ink = "#000";

export function frame(canvas: HTMLCanvasElement, lang: Lang, time: number, poster: boolean, reduced: boolean) {
  const c = canvas.getContext("2d", { alpha: false });
  if (!c) return;
  c.save();
  try {
    const tr = lang === "tr";
    const tall = canvas.width / canvas.height < 1.15;
    const W = tall ? 640 : 1280,
      H = tall ? 856 : 640;
    const zoom = Math.min(canvas.width / W, canvas.height / H);
    const bg = (s: string) => {
      c.resetTransform();
      c.fillStyle = s;
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(zoom, 0, 0, zoom, (canvas.width - W * zoom) * 0.5, (canvas.height - H * zoom) * 0.5);
    };
    bg(paper);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    const move = (x: number, y: number, s: number, angle = 0) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(s, s);
    };
    const back = () => c.restore();
    const path = (d: string, color = ink) => {
      c.fillStyle = color;
      c.fill(new Path2D(d));
    };
    const stroke = (d: string, w: number, color = ink) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.stroke(new Path2D(d));
    };
    const dot = (x: number, y: number, r: number, color = ink) => {
      if (r <= 0) return;
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * PI);
      c.fill();
    };
    const rect = (x: number, y: number, w: number, h: number, color = ink) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const line = (
      text: string,
      x: number,
      y: number,
      max: number,
      size: number,
      align: "center" | "left" = "center",
      color = ink,
      bold = false,
    ) => {
      const font = (sz: number) => {
        c.font = (bold ? "bold " : "500 ") + sz + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
        if ("letterSpacing" in c) c.letterSpacing = -sz * (bold ? 0.078 : 0.056) + "px";
      };
      const words = text.split("/");
      font(size);
      const unit = Math.min(
        size,
        ...words.map((word) => (max * size) / Math.max(c.measureText(word).width, 1)),
      );
      font(unit);
      c.textAlign = align;
      c.textBaseline = "alphabetic";
      c.fillStyle = color;
      words.forEach((word, i) =>
        c.fillText(word, x, y + unit * (0.31 + 0.976 * (i - (words.length - 1) * 0.5))),
      );
    };
    // A blink closes on the pupil. The lids clip it, so the pupil keeps
    // its circular shape rather than getting squashed as the lid comes down.
    const eye = (x: number, y: number, s: number, b: number, gaze: number, play = false) => {
      move(x, y, s);
      c.scale(1, Math.max(0.02, b));
      path("M-300 0Q0 -338 300 0Q0 338 -300 0Z");
      const lid = new Path2D("M-238 0 Q0 -266 238 0 Q0 266 -238 0Z");
      c.fillStyle = paper;
      c.fill(lid);
      c.clip(lid);
      c.scale(1, 1 / Math.max(0.02, b));
      dot(gaze, 0, 117);
      if (play) path("M-26 -45L48 0L-26 45Z", paper);
      back();
    };
    const dare = tr ? "Noktaya/bakma." : "Don’t look/at the dot.";
    const title = (caption: string, offset = 0) => {
      line(
        caption,
        tall ? 320 : 42,
        tall ? 191 : 311 + offset,
        tall ? 575 : 562,
        tall ? 120 : 122,
        tall ? "center" : "left",
      );
    };
    const X = tall ? 320 : 951,
      Y = tall ? 564 : 315;
    if (poster) {
      title(dare);
      eye(X, Y, tall ? 0.96 : 1, 1, 0, true);
      return;
    }
    // With reduced motion there are deliberate, still cuts at dialogue beats.
    // There is no camera movement, letter travel or repeated flashing.
    const beats = [0, 1.5, 3.3, 5.3, 7.1, 9.1, 10.7, 11.4, 11.8, 12.2, 13.1, 15.9, 17.8, 20.7, 23, 25.7];
    const still = [
      1.02, 2.55, 4.45, 6.1, 8.6, 10.1, 11.2, 11.74, 12.12, 12.85, 14.3, 17.45, 19.3, 22.34, 24.7, 28.45,
    ];
    const t = reduced ? still[beats.filter((b) => time >= b).length - 1]! : time;
    if (t < 5.3) {
      const dx = 95 * (ease(t, 1.8, 2.15) - ease(t, 2.47, 2.7) * 1.9 + ease(t, 2.93, 3.18) * 0.9);
      const dy = 69 * (-ease(t, 1.78, 2.1) + ease(t, 2.45, 2.7) * 2 - ease(t, 2.9, 3.2));
      if (t < 3.3) title(dare);
      else title(tr ? "Baktın mı?" : "Did you/look?");
      if (t < 0.65) {
        const k = 1 - ease(t, 0, 0.65);
        eye(X, Y, k * 0.96, 1, 0);
      }
      if (t >= 1.5 && t < 3.3) dot(X + dx, Y + dy, 34 * out(t, 1.5, 1.66));
      if (t >= 3.3) {
        const open = out(t, 3.3, 3.68) * (1 - ease(t, 4.08, 4.19) + ease(t, 4.19, 4.3));
        eye(
          X,
          Y,
          tall ? 0.96 : 1,
          open,
          65 * (ease(t, 3.53, 3.73) - ease(t, 3.93, 4.15) * 2 + ease(t, 4.58, 4.72)),
        );
      }
      dot(X, Y, 1180 * ease(t, 4.92, 5.3));
      return;
    }
    if (t < 7.1) {
      rect(0, 0, W, H);
      line(
        tr ? "Peki ya/şimdi?" : tall ? "Now for/a harder/choice." : "Now for a/harder choice.",
        W / 2,
        H / 2 + 45 * (1 - out(t, 5.3, 5.64)),
        W * 0.9,
        tall ? 128 : 150,
        "center",
        paper,
      );
      dot(W / 2, H * 0.5, 799 * ease(t, 6.78, 7.1), paper);
      return;
    }
    const bag = (x: number, y: number, z: number, angle = 0) => {
      move(x, y, z, angle);
      path(
        "M-48 -150Q-38 -167 -21 -158Q-8 -172 9 -158Q25 -171 46 -151L29 -126C30 -98 95 -65 74 -23C55 13 -59 7 -72 -21C-89 -66 -35 -102 -29 -125Z",
      );
      stroke("M-33 -126Q2 -119 36 -126", 5, paper);
      stroke("M30 -123C60 -126 78 -147 83 -124C90 -106 42 -107 31 -123Q81 -95 76 -74", 5);
      stroke("M-27 -111C-50 -66 -61 -60 -54 -34", 5, paper);
      stroke("M-9 -114Q-13 -89 -23 -77", 4, paper);
      back();
    };
    const person = (x: number, y: number, z: number, phase: number, bend: number) => {
      move(x, y, z);
      // The back foot remains planted during stance. Intersecting two
      // equal link lengths at each knee keeps a lifted foot clear of the floor.
      const swing = (2 * Math.asin(Math.sin(phase))) / PI;
      const hip = -139 + 13 * Math.abs(swing) + 7 * bend;
      for (const side of [-1, 1]) {
        const lift = Math.max(0, Math.cos(phase) * side);
        const u = side * (swing * (59 - 34 * bend));
        const v = -16 - 37 * lift;
        const dy = v - hip;
        const angle = Math.atan2(-u, dy);
        const flex = Math.acos(Math.min(1, Math.hypot(u, dy) / 126));
        const kneeX = -63 * Math.sin(angle - flex),
          kneeY = hip + 63 * Math.cos(angle - flex);
        stroke("M-4 " + hip + "L" + kneeX + " " + kneeY, 32);
        stroke("M" + kneeX + " " + kneeY + "L" + u + " " + v, 25);
        move(u, v, 1, 0.34 * lift);
        path("M-14 -5H9Q12 1 27 3L34 16H-15Z");
        back();
      }
      move(0, hip, 1, 0.15 + 0.49 * bend);
      path("M-33 10L-28 -91C-22 -136 20 -130 29 -96L34 11Z");
      rect(-13, -133, 24, 33);
      move(0, -149, 1, bend * 0.32);
      path("M-19 10C-61 -35 16 -65 23 -23L33 -5H26V11Q23 21 4 16L-3 26Z");
      dot(15, -15, 3.5, paper);
      back();
      move(-3, -96, 1, 0.52 * swing - 0.26 * bend);
      stroke("M1 0Q-4 63 7 95", 31, paper);
      stroke("M1 -4Q-4 63 7 95", 25);
      back();
      back();
      back();
    };
    if (t < 13.1) {
      const close = ease(t, 10.38, 10.94);
      const size = tall ? 0.85 : 0.88;
      const floor = tall ? 621 : 502;
      const bx = tall ? 447 : 850;
      const scale = 1 + 0.24 * close;
      const target = tall ? 341 : 746;
      const pan = (target - bx) * close;
      move(bx + pan, floor, scale);
      c.translate(-bx, -floor);
      const travel = (tall ? 385 : 710) * (1 - ease(t, 6.43, 10.65));
      const phase = PI / 2 - (PI * travel) / (118 * size);
      person(bx - (tall ? 164 : 228) - travel, floor, size, phase, ease(t, 9.43, 10.52));
      bag(bx, floor, size * 0.73, 0.07);
      for (let i = 0; i < 19; i++) {
        const x = ((i * 163) % (W + 550)) - 140;
        if (Math.abs(x - bx) < 50) continue;
        move(x, floor, 0.53 + 0.24 * Math.sin(i * 24), Math.sin(t * 2 + i * 0.04) * 0.15);
        path("M-7 2Q-11 -39 -36 -55Q-18 -53 -7 -21L0 -65L5 -22Q17 -49 32 -46Q11 -24 11 2Z");
        back();
      }
      rect(-W, floor, W * 3, 5);
      back();
      const caption =
        t < 9.1
          ? tr
            ? "Çimlerde/bir kese altın."
            : tall
              ? "A pouch/of gold in/the grass."
              : "A pouch of gold in the grass."
          : t < 10.7
            ? tr
              ? "Kimse/bakmıyor."
              : tall
                ? "No one is/watching."
                : "No one is watching."
            : tr
              ? "Ne yaparsın?"
              : tall
                ? "What do/you do?"
                : "What do you do?";
      line(caption, W / 2, tall ? 182 : 111, W * 0.91, tall ? 89 : 80);
      const choices = tr
        ? ["Alırım", "Bırakırım", "Sahibini ararım"]
        : ["Take it", "Leave it", "Find the owner"];
      choices.forEach((word, i) => {
        const k = out(t, 11.4 + i * 0.4, 11.4 + i * 0.4 + 0.22);
        if (k > 0)
          line(
            word,
            tall ? W / 2 : W * (0.2 + 0.3 * i),
            (tall ? 677 + i * 64 : 579) + 135 * (1 - k),
            tall ? 560 : 362,
            tall ? 49 : 42,
          );
      });
      return;
    }
    // The seal and pupil are the same circle. The two halves of the envelope
    // open around a shared crease and the note rises between them.
    const letter = (x: number, y: number, z: number, angle: number, open: number, lift: number) => {
      move(x, y, z, angle);
      rect(-202, -114, 404, 228);
      const top = 161 * Math.cos(PI * open);
      path("M-201 -114H201L0 " + (top - 114) + "Z");
      if (lift) {
        rect(-181, -95 - 146 * lift, 362, 175, paper);
        stroke("M-181 5V" + (-95 - 146 * lift) + "H181V5", 5);
        dot(0, -42 - 146 * lift, 26);
      }
      path("M-202 -114L0 46L202 -114V114H-202Z");
      stroke("M-185 99L0 -24L185 99", 5, paper);
      path("M-200 -114H200L0 45Z", open > 0.5 ? paper : ink);
      if (!open || open < 0.5) {
        stroke("M-195 -108L0 " + (top - 114) + "L195 -108", 5, paper);
        dot(0, 39, 35, paper);
        dot(0, 39, 27);
      }
      back();
    };
    if (t < 15.9) {
      const gap = (1 - out(t, 13.1, 13.57)) * 600;
      line(
        tr ? "Her karar/bir ipucu." : "Every choice/is a clue.",
        W / 2,
        tall ? 196 : 142,
        W * 0.91,
        tall ? 91 : 99,
      );
      const h = tall ? 632 : 457;
      const x = W / 2;
      // A paper cut-out catches the circle on the heel of its hand.
      move(x + gap, h, tall ? 1.04 : 1.15, 0.09 - 0.09 * ease(t, 13.7, 14.5));
      path(
        "M850 35L208 32Q177 26 153 5Q98 -38 63 -38H-33Q-54 -36 -48 -21Q-38 1 22 6L60 13L-41 22Q-96 20 -162 -13L-237 -58C-278 -79 -300 -57 -286 -37L-175 37L-57 94Q35 141 168 120L850 188Z",
      );
      path("M-252 -58Q-239 -95 -202 -75L-115 -30L-64 -21L-46 16L-126 0Z");
      stroke("M-241 -59L-134 -8L-77 6", 4, paper);
      stroke("M-60 -17Q-41 13 43 14", 5, paper);
      back();
      dot(
        x - 111,
        h -
          47 -
          187 * (1 - out(t, 13.22, 13.97)) -
          32 * Math.abs(Math.sin(5 * Math.max(0, t - 13.95))) * Math.exp(-2 * Math.max(0, t - 13.95)),
        45,
      );
      dot(x - 111, h - 48, 1040 * ease(t, 15.47, 15.9));
      return;
    }
    if (t < 20.7) {
      rect(0, 0, W, H);
      const k = out(t, 15.9, 16.51);
      const x = tall ? W / 2 : 959;
      const y = tall ? 626 : 354;
      const s = tall ? 1.04 : 1.18;
      move(x + (1 - k) * 550, y, s, -0.1 * (1 - k));
      const fold = 1 - ease(t, 17.25, 17.84);
      const insert = 1 - ease(t, 16.75, 17.53);
      rect(-211, -122, 422, 244, paper);
      if (fold > 0) path("M-202 -115H202L0 " + (-115 - 158 * fold) + "Z", paper);
      letter(0, 0, 1, 0, fold, insert);
      if (!fold) {
        // The seal lands just after the note disappears.
        const strike = Math.sin(PI * ease(t, 17.85, 18.14));
        dot(0, 39, 35 + 12 * strike, paper);
        dot(0, 39, 27 + 12 * strike);
      }
      back();
      const text =
        t < 17.8
          ? tr
            ? "ECHO önce/seçimlerine/bakar."
            : "ECHO learns/from your/choices."
          : tr
            ? "Bir sonraki/kararın için/bir tahmin/yazar."
            : "It seals a guess/before you/choose again.";
      line(
        text,
        tall ? W / 2 : 55,
        tall ? 204 : 320,
        tall ? 571 : 620,
        tall ? 83 : 104,
        tall ? "center" : "left",
        paper,
      );
      return;
    }
    if (t < 23) {
      const k = ease(t, 22.44, 22.86);
      const turn = ease(t, 20.7, 21.39);
      const words = tr ? "Bu film için/tahminimiz…" : "Our guess/for this film?";
      if (tall) line(words, W / 2, 156, 575, 89);
      else line(words, 58, 312, 560, 102, "left");
      const x = tall ? W / 2 : 959,
        y = tall ? 626 : 354;
      const scale = (tall ? 1.04 : 1.18) + 0.08 * turn;
      letter(x, y, scale, -0.1 * turn + 0.1 * k, k, ease(t, 22.54, 22.9));
      dot(x, y - 188 * scale, 1230 * ease(t, 22.77, 23), paper);
      return;
    }
    if (t < 25.7) {
      line(
        tr ? "Sonuna/kadar/izleyeceksin." : tall ? "You’ll stay/until the/end." : "You’ll stay/until the end.",
        W / 2,
        H * 0.43,
        W * 0.88,
        tall ? 96 : 150,
      );
      const k = out(t, 24, 24.4);
      if (k > 0) eye(W / 2, H * 0.82, 0.31, k, 30 * Math.sin(6 * (t - 24)));
      return;
    }
    const k = out(t, 25.7, 26.27);
    line("ECHO", W / 2, H * 0.41 + 12 * (1 - k), W * 0.86, tall ? 195 : 331, "center", ink, true);
    line(tr ? "Şimdi sıra sende." : "Your turn.", W / 2, H * 0.68 + 46 * (1 - k), W * 0.7, tall ? 61 : 67);
  } finally {
    c.restore();
  }
}
