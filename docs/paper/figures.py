"""
The figures of the paper, black on white, drawn from what was measured and from nothing else.

    python3 docs/paper/figures.py

Reads numbers.json, and figures/matrix.json and figures/moment.json (packages/brain/scripts/figures.ts makes those two).
Writes figures/1.pdf, 2.pdf, 3.pdf for the page and .png beside them for looking at. Nobody in them is real.
"""
import json
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyArrowPatch, Rectangle, Wedge

HERE = Path(__file__).parent
OUT = HERE / "figures"
SIM = json.loads((HERE / "numbers.json").read_text())["sim"]
INK, GREY, FAINT = "#000000", "#6b6b6b", "#c9c9c9"

plt.rcParams.update({
    "font.family": ["Helvetica", "Arial", "DejaVu Sans"], "font.size": 7.5, "axes.linewidth": 0.5, "axes.edgecolor": INK,
    "xtick.major.width": 0.5, "ytick.major.width": 0.5, "xtick.major.size": 2.5, "ytick.major.size": 2.5,
    "axes.spines.top": False, "axes.spines.right": False, "pdf.fonttype": 42, "savefig.facecolor": "white",
})


def keep(fig, name):
    fig.savefig(OUT / f"{name}.pdf")
    fig.savefig(OUT / f"{name}.png", dpi=220)
    plt.close(fig)


def panel(ax, letter, title, x=-0.02):
    ax.text(x, 1.10, letter, transform=ax.transAxes, fontsize=9, fontweight="bold", ha="right", va="bottom")
    ax.text(x + 0.02, 1.10, title, transform=ax.transAxes, fontsize=7.5, ha="left", va="bottom")


# ── 1. one tick ─────────────────────────────────────────────────────────────────
def petals(ax, cx, cy, r, p, filled):
    """The chances of one second from now: sixteen ways to walk, straight ahead up, as petals whose area is the chance."""
    ax.add_patch(Circle((cx, cy), r, fc="none", ec=FAINT, lw=0.5))
    for k in range(16):
        chance = p[1 + k] + p[17 + k]
        if chance < 0.002:
            continue
        mid, half = 90 - k * 22.5, 9.6
        ax.add_patch(Wedge((cx, cy), r * math.sqrt(min(1, chance)), mid - half, mid + half, fc=INK if filled else "none", ec=INK, lw=0.7))
    ax.add_patch(Circle((cx, cy), 0.035, fc="white", ec=INK, lw=0.7))


def one_tick():
    m = json.loads((OUT / "moment.json").read_text())
    fig, ax = plt.subplots(figsize=(6.3, 2.35))
    fig.subplots_adjust(0.005, 0.01, 0.995, 0.99)
    ax.set_xlim(0, 12.6), ax.set_ylim(0, 4.7), ax.set_aspect("equal"), ax.axis("off")

    def box(x, y, w, h, title, below="", heavy=False):
        ax.add_patch(Rectangle((x, y), w, h, fc="white", ec=INK, lw=1.2 if heavy else 0.6))
        ax.text(x + w / 2, y + h / 2 + (0.16 if below else 0), title, ha="center", va="center", fontsize=7, linespacing=1.15)
        if below:
            ax.text(x + w / 2, y + h / 2 - 0.26, below, ha="center", va="center", fontsize=5.8, color=GREY, linespacing=1.15)

    def to(a, b, dashed=False, bend=0.0):
        ax.add_patch(FancyArrowPatch(a, b, arrowstyle="-|>,head_length=2.6,head_width=1.2", mutation_scale=1, lw=0.6, color=INK, ls=(0, (3, 2)) if dashed else "-", connectionstyle=f"arc3,rad={bend}", shrinkA=0, shrinkB=1))

    box(0.05, 2.45, 1.75, 1.15, "one tick", "body, eye, things,\nthe last 3.2 s")
    box(2.5, 2.45, 1.85, 1.15, "the shared network", "the same for all,\nfrozen while they play")
    ax.text(4.72, 3.16, "z, 64 numbers", fontsize=5.8, color=GREY, ha="left", va="bottom")
    to((1.8, 3.02), (2.5, 3.02)), to((4.35, 3.02), (6.35, 3.02))
    box(4.75, 0.5, 4.0, 1.15, "the point of one person", "b everywhere  +  h at moments like it\n+  Dc along the ways people differ", heavy=True)
    to((5.45, 3.02), (5.45, 1.65))
    petals(ax, 7.3, 3.05, 0.95, m["general"], False)
    ax.text(7.3, 4.22, "people in general", ha="center", fontsize=6.5)
    ax.text(8.62, 3.02, "+", ha="center", va="center", fontsize=11)
    to((8.62, 1.65), (8.62, 2.75))
    petals(ax, 10.05, 3.05, 0.95, m["me"], True)
    ax.text(10.05, 4.22, "this person", ha="center", fontsize=6.5)
    to((8.8, 3.02), (9.08, 3.02))
    # where they went, a second later
    d = (m["did"] - 1) % 16
    a = math.radians(90 - d * 22.5)
    for cx in (7.3, 10.05):
        ax.add_patch(Circle((cx + 0.95 * math.cos(a), 3.05 + 0.95 * math.sin(a)), 0.085, fc="white", ec=INK, lw=1.1))
    box(10.95, 0.5, 1.6, 1.15, "a second later", "what they did")
    to((11.0, 2.75), (11.6, 1.65))
    to((10.95, 1.07), (8.75, 1.07), dashed=True)
    ax.text(9.85, 1.17, "the surprise\nmoves it", ha="center", va="bottom", fontsize=5.8, color=GREY, linespacing=1.1)
    keep(fig, "1")


# ── 3. how much play it takes ───────────────────────────────────────────────────
def minutes_of_play():
    minutes = [1, 3, 6, 12]
    d = [SIM["minutesOfDayOne"][str(m)] for m in minutes]
    fig, (a, b) = plt.subplots(1, 2, figsize=(6.3, 2.35))
    fig.subplots_adjust(0.075, 0.17, 0.99, 0.82, wspace=0.28)
    for ax in (a, b):
        ax.set_xscale("log"), ax.set_xlim(0.85, 14.5), ax.set_xticks(minutes, [str(m) for m in minutes]), ax.minorticks_off()
        ax.set_xlabel("minutes of the first day")
    t = [x["t3"] for x in d]
    a.axhline(1, color=GREY, lw=0.6, ls=(0, (1, 2))), a.axhline(5, color=INK, lw=0.6, ls=(0, (4, 2)))
    a.text(14.4, 1.12, "by chance", ha="right", va="bottom", fontsize=6.5, color=GREY)
    a.text(14.4, 4.72, "the test asks for five", ha="right", va="top", fontsize=6.5)
    a.errorbar(minutes, [x["ofTen"] for x in t], yerr=[[x["ofTen"] - x["low"] for x in t], [x["high"] - x["ofTen"] for x in t]], color=INK, lw=1, marker="o", ms=4, elinewidth=0.6, capsize=0)
    for m, x in zip(minutes, t):
        a.annotate(f"{x['ofTen']:.1f}", (m, x["ofTen"]), xytext=(5, -9), textcoords="offset points", ha="left", fontsize=6.5)
    a.set_ylim(0, 10), a.set_yticks([0, 2, 4, 6, 8, 10])
    panel(a, "a", "second days given to the right one of ten")
    for key, mark, face, label in (("others", "o", INK, "than the mean of the other points"), ("t4", "o", "white", "than people in general")):
        y = [x[key] for x in d]
        b.errorbar(minutes, [v["mean"] for v in y], yerr=[[v["mean"] - v["low"] for v in y], [v["high"] - v["mean"] for v in y]], color=INK, lw=1, marker=mark, ms=4, mfc=face, elinewidth=0.6, capsize=0)
        b.text(1.0, {"others": 0.068, "t4": 0.0055}[key], label, fontsize=6.5, ha="left")
    b.axhline(0, color=GREY, lw=0.6, ls=(0, (1, 2))), b.set_ylim(-0.004, 0.09), b.set_yticks([0, 0.02, 0.04, 0.06, 0.08])
    panel(b, "b", "bits less surprised, where something changed")
    keep(fig, "3")


# ── 2. everybody's second day against everybody's point ─────────────────────────
def whose_day():
    m = json.loads((OUT / "matrix.json").read_text())["bits"]
    n = len(m)
    fig, (a, b) = plt.subplots(1, 2, figsize=(6.3, 3.0), gridspec_kw={"width_ratios": [1, 1.12]})
    fig.subplots_adjust(0.07, 0.13, 0.99, 0.87, wspace=0.34)
    top = 400
    im = a.imshow([[min(top, v) for v in r] for r in m], cmap="gray", vmin=0, vmax=top, interpolation="nearest")
    a.set_xlabel("whose point"), a.set_ylabel("whose second day")
    a.set_xticks([0, n // 2 - 1, n - 1], ["1", str(n // 2), str(n)]), a.set_yticks([0, n // 2 - 1, n - 1], ["1", str(n // 2), str(n)])
    for s in a.spines.values():
        s.set_visible(True)
    c = fig.colorbar(im, ax=a, fraction=0.046, pad=0.03, ticks=[0, 200, 400])
    c.ax.set_yticklabels(["0", "200", "400+"]), c.outline.set_linewidth(0.5), c.ax.tick_params(width=0.5, size=2)
    a.text(-0.02, 1.06, "a", transform=a.transAxes, fontsize=9, fontweight="bold", ha="right", va="bottom")
    a.text(0.0, 1.06, "bits more than the least surprised", transform=a.transAxes, fontsize=7.5, va="bottom")
    rank = [sum(v < r[i] for v in r) for i, r in enumerate(m)]
    count = [sum(k == j for k in rank) for j in range(n)]
    b.bar([j + 1 for j in range(n)], count, width=0.8, color=INK, lw=0)
    b.axhline(1, color=GREY, lw=0.6, ls=(0, (1, 2)))
    b.text(n, 1.25, "by chance", ha="right", va="bottom", fontsize=6.5, color=GREY)
    b.annotate(f"first: {count[0]} of {n}", (1.4, count[0]), xytext=(5, -3), textcoords="offset points", fontsize=6.5, va="center")
    b.text(6.5, 10.5, f"among the first five: {sum(count[:5])}", fontsize=6.5)
    b.set_xlim(0, n + 1), b.set_xticks([1, 10, 20, 30, 40, 50, 60][: 1 + n // 10]), b.set_xlabel("place of the own point among all")
    b.set_ylabel("second days")
    b.text(-0.02, 1.06, "b", transform=b.transAxes, fontsize=9, fontweight="bold", ha="right", va="bottom")
    b.text(0.0, 1.06, "where the own point stood", transform=b.transAxes, fontsize=7.5, va="bottom")
    keep(fig, "2")


if __name__ == "__main__":
    one_tick(), whose_day(), minutes_of_play()
    print("figures/1, 2, 3")
