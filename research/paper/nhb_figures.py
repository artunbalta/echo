"""The journal version's figures, drawn for readers who do not know the field: `python3 research/paper/nhb_figures.py`.

Each figure makes one point, in plain words, with the same three colours throughout:
- blue: the echo (a person's earlier answers read against the crowd);
- orange: the person's own earlier answer, copied;
- aqua: everything built from the persona (language-model twins, regressions, self-reports).
The crowd and the ceilings are drawn in ink and grey. The three colours pass the dataviz validator against
white, all pairs (aqua is below 3:1 contrast, so every aqua mark is labelled in ink).

Reads only research/deeds/runs (the committed result files) and writes PNG and PDF to nhb/figures/.
"""
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.gridspec import GridSpec  # noqa: E402

HERE = Path(__file__).resolve().parent
RUNS = HERE.parent / "deeds" / "runs"
OUT = HERE / "nhb" / "figures"

BLUE, ORANGE, AQUA = "#2a78d6", "#eb6834", "#1baf7a"
INK, INK2, MUTED = "#0b0b0b", "#52514e", "#898781"
GRID, AXIS, PALE = "#e1e0d9", "#c3c2b7", "#e9e8e3"
WIDE = 7.09  # inches: a two-column figure at 180 mm

plt.rcParams.update({
    "font.family": "Arial", "font.size": 7.5, "axes.titlesize": 8, "axes.labelsize": 7.5,
    "axes.edgecolor": AXIS, "axes.linewidth": 0.6, "axes.labelcolor": INK2,
    "xtick.color": INK2, "ytick.color": INK2, "xtick.labelsize": 7, "ytick.labelsize": 7,
    "xtick.major.width": 0.6, "ytick.major.width": 0.6, "xtick.major.size": 2.5, "ytick.major.size": 2.5,
    "axes.spines.top": False, "axes.spines.right": False, "legend.frameon": False, "legend.fontsize": 7,
    "savefig.dpi": 400, "pdf.fonttype": 42, "lines.solid_capstyle": "round",
})


def load(name: str) -> dict:
    return json.loads((RUNS / name).read_text())


def grid(ax, axis: str = "y") -> None:
    ax.grid(axis=axis, color=GRID, linewidth=0.5)
    ax.set_axisbelow(True)


def panel(ax, letter: str, title: str) -> None:
    ax.set_title(f"$\\bf{{{letter}}}$   {title}", loc="left", color=INK, pad=8)


def dot(ax, x, y, color, size=5.5, hollow=False, z=4, **kw):
    ax.plot(x, y, "o", ms=size, color=color, mfc="white" if hollow else color, mec=color if hollow else "white",
            mew=1.1 if hollow else 0.9, zorder=z, **kw)


def save(fig, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / f"{name}.png", bbox_inches="tight", facecolor="white")
    fig.savefig(OUT / f"{name}.pdf", bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print(f"{name}.png")


def fig1_theory() -> None:
    """The idea: what one choice is made of, and what each source of information can know."""
    rho, pi = 0.6, 0.04
    fig = plt.figure(figsize=(WIDE, 2.55))
    gs = GridSpec(1, 2, width_ratios=[1, 1.25], wspace=0.28, figure=fig)

    ax = fig.add_subplot(gs[0])
    panel(ax, "a", "What one choice is made of")
    parts = [(pi, AQUA, "persona"), (rho - pi, BLUE, "own steady way"), (1 - rho, PALE, "the moment")]
    left, y, h = 0.0, 0.45, 0.22
    for w, c, _ in parts:
        ax.barh(y, w - 0.008, left=left + 0.004, height=h, color=c, edgecolor="none")
        left += w
    ax.text(pi + (rho - pi) / 2, y, "their own steady way\nwith this situation", ha="center", va="center", color="white", fontsize=6.8, fontweight="bold")
    ax.text(rho + (1 - rho) / 2, y, "the moment", ha="center", va="center", color=INK2, fontsize=7, fontweight="bold")
    ax.annotate("what their persona predicts\n(self-descriptions, choices elsewhere)", xy=(pi / 2, y - h / 2), xytext=(0.0, 0.05),
                ha="left", va="center", color=INK2, fontsize=6.6, arrowprops=dict(arrowstyle="-", color=MUTED, lw=0.6))
    for x0, x1, label in ((0, rho, "can be known: ρ"), (rho, 1, "chance: 1 − ρ")):
        ax.plot([x0 + 0.005, x0 + 0.005, x1 - 0.005, x1 - 0.005], [0.66, 0.70, 0.70, 0.66], color=INK2, lw=0.7)
        ax.text((x0 + x1) / 2, 0.75, label, ha="center", va="bottom", color=INK, fontsize=7)
    ax.text(0, 0.99, "How people's answers differ from the\ncrowd's average answer (all of it = 100%)", ha="left", va="top",
            color=INK2, fontsize=6.6, transform=ax.transAxes)
    ax.set_xlim(0, 1)
    ax.set_ylim(-0.05, 1.0)
    ax.axis("off")

    ax = fig.add_subplot(gs[1])
    panel(ax, "b", "What each source of information can know")
    n = np.arange(0, 11)
    echo = pi + n * (rho - pi) ** 2 / (n * (rho - pi) + 1 - rho)
    grid(ax)
    ax.axhline(rho, color=MUTED, lw=1, ls=(0, (4, 3)))
    ax.text(10.2, rho + 0.012, "ceiling: knowing the person,\nnot the moment (ρ)", ha="right", va="bottom", color=INK2, fontsize=6.8)
    ax.plot(n, echo, color=BLUE, lw=2)
    for k in (1, 3, 10):
        dot(ax, k, echo[k], BLUE, size=5)
    ax.text(3.3, echo[3] - 0.05, "echo: earlier answers read\nagainst the crowd", ha="left", va="top", color=INK, fontsize=6.8)
    ax.plot([0, 10], [pi, pi], color=AQUA, lw=2)
    ax.text(10.2, pi + 0.015, "persona model, however clever: at most π", ha="right", va="bottom", color=INK, fontsize=6.8)
    dot(ax, 1, 2 * rho - 1, ORANGE, size=5.5)
    ax.annotate("copying the last answer: 2ρ − 1", xy=(1, 2 * rho - 1), xytext=(1.6, 0.19), ha="left", va="center",
                color=INK, fontsize=6.8, arrowprops=dict(arrowstyle="-", color=MUTED, lw=0.6))
    ax.axhline(0, color=INK, lw=0.7)
    ax.text(10.2, -0.012, "the crowd: 0", ha="right", va="top", color=INK2, fontsize=6.8)
    ax.set_xlim(-0.3, 10.3)
    ax.set_ylim(-0.08, 0.7)
    ax.set_xticks([0, 1, 2, 3, 5, 10])
    ax.set_xlabel("earlier observations of the person in this situation")
    ax.set_ylabel("skill at predicting the next choice")
    save(fig, "fig1_theory")


def fig2_twins() -> None:
    """Accuracy on the benchmark: every twin below the crowd; the person's earlier answer above it."""
    w = load("twin2k-results.json")["forward"]["witnesses"]
    fair = load("twin2k-llm-on-covered.json")["forward"]["specs"]
    ceil = load("twin2k-ceiling.json")["overall"]
    twins = sorted(v["acc_llm"] for v in fair.values())
    crowd = w["base"]["accuracy"]
    rows = [
        ("Random guessing (the benchmark's usual baseline)", [0.5917], MUTED, False),
        ("13 language-model twins", twins, AQUA, False),
        ("Best statistical model of the same persona", [w["persona_hgb"]["accuracy"]], AQUA, False),
        ("The crowd: the population's median answer", [crowd], INK, False),
        ("The person's own earlier answer, copied", [w["again"]["accuracy"]], ORANGE, False),
        ("Echo: that earlier answer read against the crowd", [w["echo"]["accuracy"]], BLUE, False),
        ("Echo after 3 and 8 earlier answers (model)", [ceil["looks_3"], ceil["looks_8"]], BLUE, True),
    ]
    fig, ax = plt.subplots(figsize=(WIDE, 2.75))
    ys = np.arange(len(rows))[::-1]
    ax.axvline(crowd, color=INK, lw=0.7, zorder=1)
    ax.axvline(ceil["ceiling"], color=MUTED, lw=1, ls=(0, (4, 3)), zorder=1)
    ax.text(ceil["ceiling"] + 0.002, ys[0] + 0.55, f"knowable ceiling {ceil['ceiling']:.3f}", ha="left", va="center", color=INK2, fontsize=6.8)
    ax.text(crowd + 0.002, ys[0] + 0.55, f"the crowd {crowd:.3f}", ha="left", va="center", color=INK2, fontsize=6.8)
    for y, (label, vals, color, hollow) in zip(ys, rows):
        if len(vals) > 2:
            ax.plot([min(vals), max(vals)], [y, y], color=color, lw=5, alpha=0.18, solid_capstyle="round", zorder=2)
        for v in vals:
            dot(ax, v, y, color, size=5.5, hollow=hollow)
        shown = max(vals)
        tag = f"best {shown:.3f}" if len(vals) > 2 else " · ".join(f"{v:.3f}" for v in vals)
        ax.text(0.905, y, tag, ha="left", va="center", color=INK2, fontsize=6.8)
    ax.annotate("all 13 twins fall\nbelow the crowd", xy=(max(twins) + 0.004, ys[1]), xytext=(0.6, ys[1] - 0.05),
                ha="left", va="center", color=INK, fontsize=6.8)
    ax.set_yticks(ys)
    ax.set_yticklabels([r[0] for r in rows], color=INK, fontsize=7)
    ax.tick_params(axis="y", length=0)
    ax.spines["left"].set_visible(False)
    ax.set_xlim(0.58, 0.9)
    ax.set_ylim(-0.6, len(rows) - 0.1)
    grid(ax, "x")
    ax.set_xlabel("accuracy on the benchmark's own measure (1 = every answer exactly right)")
    save(fig, "fig2_twins")


def fig3_individuals() -> None:
    """Telling individuals apart: everything in the persona against one earlier answer."""
    w = load("twin2k-results.json")["forward"]["witnesses"]
    fair = load("twin2k-llm-on-covered.json")["forward"]["specs"]
    best_twin = max(v["r_llm"] for k, v in fair.items() if not k.startswith("Demographics"))
    rows = [
        ("Best language-model twin", best_twin, AQUA),
        ("Average of the 13 twins", w["llm_mean"]["r"], AQUA),
        ("Regression on demographics", w["facts"]["r"], AQUA),
        ("Regression on self-descriptions", w["self"]["r"], AQUA),
        ("Regression on economic choices", w["choices"]["r"], AQUA),
        ("Regression on cognitive tests", w["tests"]["r"], AQUA),
        ("Regression on the whole persona", w["persona"]["r"], AQUA),
        ("… plus their answers to the 16 other tasks", w["persona+others"]["r"], AQUA),
        ("Their own earlier answer to the same question", w["again"]["r"], ORANGE),
    ]
    fig, ax = plt.subplots(figsize=(WIDE, 2.6))
    ys = np.arange(len(rows))[::-1]
    for y, (label, v, color) in zip(ys, rows):
        ax.barh(y, v, height=0.52, color=color, edgecolor="none")
        ax.text(v + 0.006, y, f"{v:.3f}", ha="left", va="center", color=INK, fontsize=7)
    persona_max = max(v for _, v, c in rows if c == AQUA)
    ax.plot([persona_max + 0.04] * 2, [ys[-2] - 0.3, ys[0] + 0.3], color=INK2, lw=0.7)
    ax.text(persona_max + 0.05, (ys[-2] + ys[0]) / 2, "everything built from a\n500-question persona:\nr of 0.15 or less", ha="left", va="center", color=INK, fontsize=6.8)
    ax.set_yticks(ys)
    ax.set_yticklabels([r[0] for r in rows], color=INK, fontsize=7)
    ax.tick_params(axis="y", length=0)
    ax.spines["left"].set_visible(False)
    ax.set_xlim(0, 0.55)
    grid(ax, "x")
    ax.set_xlabel("how well the prediction tells people apart (correlation across people, r)")
    save(fig, "fig3_individuals")


def fig4_looks() -> None:
    """The share of what can be known about a person, against the number of earlier answers seen."""
    f = load("facts.json")
    ceil = load("twin2k-ceiling.json")["overall"]
    base, top = ceil["base"], ceil["ceiling"]
    ns = [0, 1, 2, 3, 5, 8, 13, 20]
    share = [100 * (ceil[f"looks_{n}"] - base) / (top - base) for n in ns]
    fig, ax = plt.subplots(figsize=(WIDE * 0.72, 2.9))
    ax.set_xscale("function", functions=(lambda x: np.sign(x) * np.sqrt(np.abs(x)), lambda x: np.sign(x) * np.square(x)))
    grid(ax)
    ax.axhline(100, color=MUTED, lw=1, ls=(0, (4, 3)))
    ax.text(20, 102, "the knowable ceiling: 100%", ha="right", va="bottom", color=INK2, fontsize=6.8)
    ax.axhline(0, color=INK, lw=0.7)
    ax.text(20, -2, "the crowd (population median): 0%", ha="right", va="top", color=INK2, fontsize=6.8)
    ax.plot(ns, share, color=BLUE, lw=2, zorder=3)
    for n, s in zip(ns[1:], share[1:]):
        dot(ax, n, s, BLUE, size=4.5, z=4)
    for n in (3, 8):
        s = share[ns.index(n)]
        ax.text(n, s - 6, f"{s:.0f}%", ha="center", va="top", color=INK, fontsize=6.8)

    def point(x, key, color, hollow, label, dx, dy, ha="left"):
        v, lo, hi = (100 * f[f"t1.know.{key}{s}"] for s in ("", ".lo", ".hi"))
        ax.plot([x, x], [lo, hi], color=color, lw=1.2, zorder=4)
        dot(ax, x, v, color, size=5.5, hollow=hollow, z=5)
        ax.annotate(label, xy=(x, v), xytext=(x + dx, v + dy), ha=ha, va="center", color=INK, fontsize=6.6,
                    arrowprops=dict(arrowstyle="-", color=MUTED, lw=0.5))

    pc = lambda key: f"{100 * f[f't1.know.{key}']:.0f}%".replace("-", "−")  # noqa: E731
    point(0.0, "llm_headline", AQUA, False, f"headline language-model twin: {pc('llm_headline')}, below the crowd", 0.35, 6)
    point(0.92, "again", ORANGE, False, f"their earlier answer, copied: {pc('again')}", 0.68, -16)
    point(1.0, "echo", BLUE, False, f"echo, planned: {pc('echo')}", 0.75, -8.5)
    point(1.08, "echo_transition", BLUE, True, f"echo, exploratory: {pc('echo_transition')}", 0.82, 0.3)
    ax.set_xticks(ns)
    ax.set_xticklabels([str(n) for n in ns])
    ax.set_xlim(-0.12, 21)
    ax.set_ylim(-45, 112)
    ax.set_xlabel("earlier answers to the same question that the predictor has seen")
    ax.set_ylabel("share of what can be known (%)")
    save(fig, "fig4_looks")


def fig5_laws() -> None:
    """Copying and the echo against stability: with money at stake, and across 138 measures."""
    bbrs = load("bbrs-results.json")["tasks"]
    sro = load("sro-results.json")["summary"]["deeds"]["points"]
    fig, axes = plt.subplots(1, 2, figsize=(WIDE, 2.75), gridspec_kw={"wspace": 0.25})
    for ax, letter, title, lim in ((axes[0], "a", "Seven incentivized risk tasks (Basel–Berlin)", (0, 0.75)),
                                   (axes[1], "b", "138 behavioural measures (Self-Regulation Ontology)", (-0.1, 1.0))):
        panel(ax, letter, title)
        grid(ax)
        r = np.linspace(max(lim[0], 0), lim[1], 100)
        ax.plot(r, 2 * r - 1, color=ORANGE, lw=1, ls=(0, (4, 3)), zorder=2)
        ax.plot(r, r ** 2, color=BLUE, lw=1, ls=(0, (4, 3)), zorder=2)
        ax.axhline(0, color=INK, lw=0.7, zorder=1)
        ax.axvline(0.5, color=AXIS, lw=0.6, zorder=1)
        ax.set_xlim(*lim)
        ax.set_xlabel("how stable the behaviour is (retest correlation, ρ)")
    ax = axes[0]
    for t in bbrs.values():
        ax.plot([t["rho"]] * 2, [t["skill"]["copy"], t["skill"]["echo"]], color=AXIS, lw=0.6, zorder=2)
        dot(ax, t["rho"], t["skill"]["copy"], ORANGE, size=5.5)
        dot(ax, t["rho"], t["skill"]["echo"], BLUE, size=5.5)
    ax.set_ylim(-1.15, 0.7)
    ax.set_ylabel("skill at predicting the retest (0 = the crowd)")
    ax.text(0.01, -0.06, "below 0: worse than the crowd", ha="left", va="top", color=INK2, fontsize=6.6, style="italic")
    ax.text(0.505, -1.08, "ρ = ½", ha="left", va="bottom", color=INK2, fontsize=6.6)
    ax = axes[1]
    for p in sro:
        dot(ax, p["rho"], p["copy"], ORANGE, size=3.4)
    for p in sro:
        dot(ax, p["rho"], p["echo"], BLUE, size=3.4)
    ax.set_ylim(-1.65, 0.95)
    ax.text(0.505, -1.6, "ρ = ½", ha="left", va="bottom", color=INK2, fontsize=6.6)
    handles = [
        plt.Line2D([], [], marker="o", ls="", ms=5.5, color=ORANGE, mec="white", label="copying the earlier answer"),
        plt.Line2D([], [], color=ORANGE, lw=1, ls=(0, (4, 3)), label="theory for copying: 2ρ − 1"),
        plt.Line2D([], [], marker="o", ls="", ms=5.5, color=BLUE, mec="white", label="echo: the same answer read against the crowd"),
        plt.Line2D([], [], color=BLUE, lw=1, ls=(0, (4, 3)), label="theory for the echo: ρ²"),
    ]
    fig.legend(handles=handles, loc="lower center", ncol=2, bbox_to_anchor=(0.5, -0.2), handletextpad=0.5, columnspacing=2.4)
    save(fig, "fig5_laws")


def fig6_moral_machine() -> None:
    """How fast a person becomes knowable: measured on new visits, predicted from pairs of visits alone."""
    m = load("mm-exploratory-k6.json")["M1"]
    names = [("Utilitarian", "more lives"), ("Gender", "men over women"), ("Fitness", "fit over large"),
             ("Age", "young over old"), ("Social Status", "high status over low")]
    fig = plt.figure(figsize=(WIDE, 4.0))
    gs = GridSpec(2, 5, height_ratios=[1.35, 1], hspace=0.62, wspace=0.55, figure=fig)

    def draw(ax, c, size, small=False):
        n = np.array(c["n"])
        ax.plot(n, c["predicted"], color=INK2, lw=1.1, ls=(0, (4, 3)), zorder=2)
        for x, v, lo, hi in zip(n, c["observed"], c["lo"], c["hi"]):
            ax.plot([x, x], [lo, hi], color=BLUE, lw=1.1, zorder=3)
            dot(ax, x, v, BLUE, size=size, z=4)
        ax.set_xticks(n)
        grid(ax)
        ax.set_xlim(0.6, 6.4)
        top = max(max(c["hi"]), max(c["predicted"]))
        ax.set_ylim(min(0, min(c["lo"])) * 1.1, top * 1.15)
        if small:
            ax.yaxis.set_major_locator(matplotlib.ticker.MaxNLocator(3))

    ax = fig.add_subplot(gs[0, 0:3])
    panel(ax, "a", "Humans over pets, the choice where people differ most")
    draw(ax, m["Species"], 5.5)
    ax.set_xlabel("earlier visits seen")
    ax.set_ylabel("skill on a new visit")

    ax = fig.add_subplot(gs[0, 3:5])
    ax.axis("off")
    ax.plot([0.02, 0.16], [0.83, 0.83], color=INK2, lw=1.1, ls=(0, (4, 3)), transform=ax.transAxes)
    ax.text(0.2, 0.83, "predicted from pairs of\nvisits alone, before\nlooking at longer histories", va="center", color=INK, fontsize=6.8, transform=ax.transAxes)
    ax.plot([0.09, 0.09], [0.47, 0.63], color=BLUE, lw=1.1, transform=ax.transAxes)
    dot(ax, 0.09, 0.55, BLUE, size=5.5, transform=ax.transAxes)
    ax.text(0.2, 0.55, "measured on held-out\nvisits, with 95% intervals", va="center", color=INK, fontsize=6.8, transform=ax.transAxes)
    ax.text(0.02, 0.22, "Everyone with more than six\nvisits on a choice.", va="center", color=INK2, fontsize=6.6, transform=ax.transAxes)

    for i, (key, label) in enumerate(names):
        ax = fig.add_subplot(gs[1, i])
        draw(ax, m[key], 4, small=True)
        ax.set_title(label, loc="left", color=INK, fontsize=7, pad=4)
        if i == 0:
            panel(ax, "b", "")
            ax.set_title(f"$\\bf{{b}}$   {label}", loc="left", color=INK, fontsize=7, pad=4)
            ax.set_ylabel("skill")
        ax.set_xlabel("earlier visits", fontsize=6.6)
    save(fig, "fig6_moral_machine")


def sfig1_exchange() -> None:
    """How many persona questions it takes to match one earlier answer: none do."""
    exch = load("twin2k-exchange.json")
    again = load("twin2k-results.json")["forward"]["witnesses"]["again"]["r"]
    labels = {"self": "self-descriptions", "others": "answers to the other tasks", "tests": "cognitive tests",
              "facts": "demographics", "choices": "economic choices"}
    fig, ax = plt.subplots(figsize=(WIDE * 0.72, 2.7))
    ax.set_xscale("log", base=2)
    grid(ax)
    ax.axhline(again, color=ORANGE, lw=1.5)
    ax.text(1, again + 0.012, f"one earlier answer to the same question: r = {again:.2f}", ha="left", va="bottom", color=INK, fontsize=6.8)
    ends = []
    for pool, label in labels.items():
        ks = sorted(int(k) for k in exch[pool])
        vs = [exch[pool][str(k)]["mean"] for k in ks]
        ax.plot(ks, vs, color=AQUA, lw=1.4, zorder=3)
        for k, v in zip(ks, vs):
            dot(ax, k, v, AQUA, size=3.5, z=4)
        ends.append((ks[-1], vs[-1], label))
    column = {"self-descriptions": 0.165, "answers to the other tasks": 0.125, "cognitive tests": 0.098, "economic choices": 0.062}
    for k, v, label in ends:
        if label in column:
            ax.plot([k * 1.06, 300], [v, column[label]], color=MUTED, lw=0.5)
            ax.text(320, column[label], f"{label} ({k} questions)", ha="left", va="center", color=INK, fontsize=6.6)
        else:
            ax.text(k, v + 0.02, f"{label} ({k})", ha="center", va="bottom", color=INK, fontsize=6.6)
    ax.set_xlim(0.9, 2600)
    ax.set_ylim(-0.03, 0.55)
    ax.set_xticks([1, 2, 4, 8, 16, 32, 64, 128, 256])
    ax.set_xticklabels(["1", "2", "4", "8", "16", "32", "64", "128", "256"])
    ax.set_xlabel("persona questions drawn at random")
    ax.set_ylabel("how well people are told apart (r)")
    save(fig, "sfig1_exchange")


def main() -> int:
    for draw in (fig1_theory, fig2_twins, fig3_individuals, fig4_looks, fig5_laws, fig6_moral_machine, sfig1_exchange):
        draw()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
