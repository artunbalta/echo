"""
The shared network, trained (section 9.2 of the owner's document).

    python3 train/train.py --data <folder from scripts/export.ts> --test <the same, of other people> \
        --version v1 --from "invented walkers ..." --out weights/v1.json --parity tests/fixtures/parity.bin.gz

What people in general do next, from records of people who are NOT the ones it is measured on: the split is by
person, never by moment. Every answer is scored as a chance (log loss), and a moment in which nothing changed counts
0.6 of one in which something did, with the same weights put into the guess itself, so that what is learned is the
true chances and not chances bent by the weights (docs/MATH.md, 4; src/guess.ts does the same).

In one moment out of five the recent movement is taken out of the input (8.3): otherwise the easiest lesson is "what
they were doing goes on", and everything else is learned late or never.

HOW PEOPLE DIFFER is learned in the same run and from the same people (src/ways.ts): each of them, on each of their
days, has a place for each of the four questions, and how a place leans is one small network for all. The lesson for
that network is always somebody else's day to itself: how they were on one day has to foretell the other. What only one
day of somebody shows is chance, and teaches nothing about how people differ. What people in general do is never taught
by this (its scores are held still), so it stays right for somebody of whom nothing is known.

WHO THEY ARE AND HOW THEY ARE TODAY are told apart once the lessons are over (`apart`): from everybody's two days, how far
people lie apart for good and how far anybody lies from themselves from one day to another. How much of the first to
believe is one number a question, chosen on people kept apart and told on others who were kept apart from that as well.

The numbers go out as JSON with every layer under its own name; src/net.ts reads them, and tests/parity.test.ts
holds the two to 1e-5 of each other on 1000 inputs.
"""
import argparse, base64, glob, gzip, json, math, os, struct, time
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

BODY, PLACE, THINGS, NUM = 104, 20, 24, 16
A, B, SECTORS, E, PSI, TOK, Z, GOAL, EMB = 33, 45, 17, 28, 32, 32, 64, 5, 8
E_AT, E_N = [0, 8, 16, 26], [8, 8, 10, 2]
SAME_W, DT = 0.6, 0.1
L = THINGS + 1  # where the answers begin in a row of y
OF = 1024  # an act is written with its thing: act + OF * thing (scripts/export.ts)
CHI = 30  # what a thing is described to the point by (src/heads.ts)
# where each question's leanings begin in a row of them (src/point.ts)
AT = {"a": 0, "jump": A, "b": A + 1, "look.none": A + 1 + B, "look": A + 2 + B, "rate": A + 2 + B + CHI, "act": A + 3 + B + CHI}
AT["place"] = AT["act"] + PSI
AT["goal"] = AT["place"] + SECTORS
AT["e"] = AT["goal"] + CHI
OUT = AT["e"] + E
# the four questions, each with a place of its own: which answers they are, and which leanings (src/row.ts, PART)
PARTS = (("a", "jump", "b", "look"), ("act",), ("goal",), ("people",))
ROWS = ((0, AT["rate"]), (AT["rate"], AT["place"]), (AT["place"], AT["e"]), (AT["e"], OUT))
PN = len(PARTS)
# how much of a look at somebody one row of each question is (src/ways.ts, LOOK)
LOOK = {"a": 0.1, "jump": 0.1, "b": 0.1, "look": 0.1, "act": 1.0, "goal": 1 / 30, "people": 1.0}
CUR_MOVE = list(range(0, 12)) + list(range(16, 22)) + list(range(32, BODY))


class Brain(nn.Module):
    """The same layers as src/net.ts, under the same names (a dot is written as __)."""

    def __init__(self, group_of, act_psi, names=None, name=8):
        super().__init__()
        lin = lambda i, o: nn.Linear(i, o)
        self.l = nn.ModuleDict({k.replace(".", "__"): m for k, m in {
            "body.0": lin(BODY, 96), "body.2": lin(96, 64), "place.0": lin(PLACE, 32), "place.2": lin(32, 16),
            "thing.0": lin(14 + EMB + NUM, 48), "thing.2": lin(48, TOK), "ask": lin(64, 2 * TOK),
            "trunk.0": lin(64 + 16 + 2 * TOK, 128), "trunk.2": lin(128, Z),
            "a": lin(Z, A), "jump": lin(Z, 1), "b": lin(Z, B), "e": lin(Z, E),
            "look.none": lin(Z, 1), "look.0": lin(Z + TOK, 32), "look.2": lin(32, 1),
            "goal.place": lin(Z, SECTORS), "goal.0": lin(Z + TOK, 32), "goal.2": lin(32, 1),
            "act.0": lin(Z + TOK + PSI, 48), "act.2": lin(48, 1),
            "bend.0": lin(Z + GOAL, 48), "bend.2": lin(48, A),
        }.items()})
        self.kind = nn.Embedding(256, EMB)
        nn.init.normal_(self.kind.weight, 0, 0.3)
        g = torch.tensor(group_of)
        self.register_buffer("group", F.one_hot(g.clamp(min=0), 14).float() * (g >= 0)[:, None])
        self.register_buffer("psi", torch.tensor(act_psi))
        known = torch.zeros(256, name) if names is None else torch.tensor(names, dtype=torch.float32).view(-1, name)
        self.register_buffer("names", torch.cat([known, torch.zeros(256, name)])[:256])
        # an act is rare: begin where rates are small, so the first steps are not spent finding that out
        with torch.no_grad():
            self.l["act__2"].bias.fill_(-3.0)
            self.l["jump"].bias.fill_(-4.0)
            self.l["bend__2"].weight.mul_(0.1)

    def f(self, k, x):
        return self.l[k.replace(".", "__")](x)

    def moment(self, body, place, things, kinds, n):
        h = F.silu(self.f("body.2", F.silu(self.f("body.0", body))))
        p = F.silu(self.f("place.2", F.silu(self.f("place.0", place))))
        tin = torch.cat([self.group[kinds], self.kind(kinds), things], -1)
        tok = F.silu(self.f("thing.2", F.silu(self.f("thing.0", tin))))
        here = torch.arange(THINGS, device=n.device)[None] < n[:, None]
        tok = tok * here[..., None]
        q = self.f("ask", h).view(-1, 2, TOK)
        att = torch.einsum("bad,btd->bat", q, tok) / math.sqrt(TOK)
        att = att.masked_fill(~here[:, None], -1e9).softmax(-1) * (n > 0)[:, None, None]
        seen = torch.einsum("bat,btd->bad", att, tok).flatten(1)
        z = torch.tanh(self.f("trunk.2", F.silu(self.f("trunk.0", torch.cat([h, p, seen], -1)))))
        return z, tok, here

    def pointer(self, name, z, tok, here):
        x = torch.cat([z[:, None].expand(-1, THINGS, -1), tok], -1)
        return self.f(name + ".2", F.silu(self.f(name + ".0", x)))[..., 0].masked_fill(~here, -1e9)

    def rates(self, z, tok, offered):
        """Log rates of up to six acts, each at its own thing; 0 where there is none."""
        t = torch.gather(tok, 1, (offered // OF)[..., None].expand(-1, -1, TOK))
        x = torch.cat([z[:, None].expand(-1, offered.shape[1], -1), t, self.psi[offered % OF]], -1)
        return self.f("act.2", F.silu(self.f("act.0", x)))[..., 0]

    def bend(self, z, bearing, dist):
        g = torch.stack([bearing.sin(), bearing.cos(), (-dist / 3).exp(), (-dist / 15).exp(), torch.ones_like(dist)], -1)
        return self.f("bend.2", F.silu(self.f("bend.0", torch.cat([z, g], -1))))


class Ways(nn.Module):
    """
    What people differ in, as src/ways.ts has it: D(z) c = M ((V c) * tanh(Q z)) + M0 c, with a V and a place c of its
    own for each question, so that nothing learned of one is turned into a guess about another.
    """

    def __init__(self, places, k, turns, leave=0.0):
        super().__init__()
        self.k, self.leave = k, leave  # `leave`: this many of the turns are left out of each lesson, so that none of it rests on one
        self.q = nn.Linear(Z, turns)
        self.who = nn.Parameter(torch.randn(PN, turns, k) / math.sqrt(turns))
        self.out, self.every = nn.Parameter(0.1 * torch.randn(OUT, turns)), nn.Parameter(0.02 * torch.randn(OUT, k))
        self.place = nn.Embedding(places, PN * k)
        with torch.no_grad():
            self.place.weight.normal_(0, 0.3)

    def taught(self):
        return [p for k, p in self.named_parameters() if not k.startswith("place")]

    def forward(self, z, c, still=False):
        """`still`: what people differ in is held as it is, and only the place is asked to move."""
        hold = (lambda v: v.detach()) if still else (lambda v: v)
        who, out, every = hold(self.who), hold(self.out), hold(self.every)
        h = torch.tanh(F.linear(z, hold(self.q.weight), hold(self.q.bias)))
        c = c.view(-1, PN, self.k)
        v = torch.einsum("prk,bpk->bpr", who, c) * h[:, None]
        if not still:
            v = F.dropout(v, self.leave, self.training)
        return torch.cat([v[:, p] @ out[i:j].T + c[:, p] @ every[i:j].T for p, (i, j) in enumerate(ROWS)], 1)


def told(logits, y, cur, w):
    """Log loss with the weights of 8.3 in the guess as well: its smallest place is the true distribution."""
    adj = logits
    if cur is not None:
        adj = logits + math.log(SAME_W) * F.one_hot(cur.clamp(min=0), logits.shape[1]) * (cur >= 0)[:, None]
        w = w * torch.where(y == cur, SAME_W, 1.0)
    return (F.cross_entropy(adj, y, reduction="none") * w).sum()


def scores(net, z, tok, here, y):
    """What people in general would do at each moment: a score for every answer to every question."""
    acts = y[:, L + 10:L + 16].clamp(min=0)
    return {"a": net.f("a", z), "jump": net.f("jump", z)[:, 0], "b": net.f("b", z),
            "look": torch.cat([net.f("look.none", z), net.pointer("look", z, tok, here)], 1),
            "act": net.rates(z, tok, acts),
            "goal": torch.cat([net.f("goal.place", z), net.pointer("goal", z, tok, here)], 1), "people": net.f("e", z)}


def leant(net, h, g, x, y, here):
    """The same with somebody's leanings added, as src/guess.ts adds them. The scores themselves are held still."""
    h = {k: v.detach() for k, v in h.items()}
    kinds, acts = y[:, :THINGS], y[:, L + 10:L + 16].clamp(min=0) % OF
    t = x[:, BODY + PLACE:].view(-1, THINGS, NUM)
    chi = torch.cat([net.group[kinds], t[..., [4, 5, 12, 8, 15, 13, 10, 1]], net.names[kinds] * 0.7], -1)
    on = lambda k, n: g[:, AT[k]:AT[k] + n]
    over = lambda k: torch.einsum("btc,bc->bt", chi, on(k, CHI)).masked_fill(~here, 0)
    return {"a": h["a"] + on("a", A), "jump": h["jump"] + g[:, AT["jump"]], "b": h["b"] + on("b", B),
            "look": h["look"] + torch.cat([on("look.none", 1), over("look")], 1),
            "act": h["act"] + on("rate", 1) + torch.einsum("bkp,bp->bk", net.psi[acts], on("act", PSI)),
            "goal": h["goal"] + torch.cat([on("place", SECTORS), over("goal")], 1), "people": h["people"] + on("e", E)}


def answers(h, y, t, plain=False):
    """Every question over every row, with weight 0 where a row does not answer it: no row is picked out, so nothing waits for the device."""
    w = t[:, 2]
    a, jump, b, look, cur_a, cur_b, cur_look = (y[:, L + i] for i in range(7))
    out = {}
    cut = (lambda c: None) if plain else (lambda c: c)
    out["a"] = told(h["a"], a, cut(cur_a), w), w.sum()
    out["jump"] = (F.binary_cross_entropy_with_logits(h["jump"], jump.float(), reduction="none") * w).sum(), w.sum()
    out["b"] = told(h["b"], b, cut(cur_b), w), w.sum()
    out["look"] = told(h["look"], look, cut(cur_look), w), w.sum()

    act = y[:, L + 9]
    wk = w * (act >= 0)
    r = h["act"].clamp(max=3).masked_fill(y[:, L + 10:L + 16] <= 0, -30.0)
    total = r.exp().sum(1) + 1e-9
    begun = -torch.log(-torch.expm1(-DT * total) + 1e-12) - torch.gather(r, 1, (act - 1).clamp(min=0)[:, None])[:, 0] + torch.log(total)
    out["act"] = (torch.where(act > 0, begun, DT * total) * wk).sum(), wk.sum()

    goal = y[:, L + 16]
    out["goal"] = told(h["goal"], goal.clamp(min=0), None, w * (goal >= 0)), (w * (goal >= 0)).sum()
    people, many = 0, 0
    for i in range(4):
        v = y[:, L + 17 + i]
        wk = w * (v >= 0)
        people = people + told(h["people"][:, E_AT[i]:E_AT[i] + E_N[i]], v.clamp(min=0), None, wk)
        many = many + wk.sum()
    out["people"] = people, many
    return out


def see(net, x, y, drop=0.0):
    body, place, things = x[:, :BODY], x[:, BODY:BODY + PLACE], x[:, BODY + PLACE:].view(-1, THINGS, NUM)
    if drop:
        gone = (torch.rand(len(x), 1, device=x.device) < drop).float()
        m = torch.zeros(BODY, device=x.device)
        m[CUR_MOVE] = 1
        body = body * (1 - gone * m)
    return net.moment(body, place, things, y[:, :THINGS], y[:, THINGS])


def losses(net, x, y, t, drop=0.0, plain=False):
    z, tok, here = see(net, x, y, drop)
    h = scores(net, z, tok, here, y)
    out = answers(h, y, t, plain)
    # a second read-out over what is already there: it must not change what a moment is
    wk = t[:, 2] * (t[:, 1] >= 0)
    out["bend"] = told(h["a"].detach() + net.bend(z.detach(), t[:, 0], t[:, 1].clamp(min=0)), y[:, L], None if plain else y[:, L + 4], wk), wk.sum()
    return out, z, h, here


def load(folders):
    """One folder from scripts/export.ts, or several with a comma between them."""
    X, Y, T = [], [], []
    for folder in folders.split(","):
        for p in sorted(glob.glob(os.path.join(folder, "part-*.json")), key=lambda p: int(p.split("-")[-1][:-5])):
            i = p.split("-")[-1][:-5]
            m = json.load(open(p))
            X.append(np.fromfile(os.path.join(folder, f"x-{i}.f16"), np.float16).reshape(-1, m["floats"]))
            Y.append(np.fromfile(os.path.join(folder, f"y-{i}.i16"), np.int16).reshape(-1, m["ints"]))
            T.append(np.fromfile(os.path.join(folder, f"t-{i}.f32"), np.float32).reshape(-1, m["tail"]))
    X, Y, T = np.concatenate(X), np.concatenate(Y), np.concatenate(T)
    assert np.isfinite(X).all() and np.isfinite(T).all()
    return X, Y, T


def batches(D, size, shuffle, rows=None):
    """
    D is (x as half numbers, y as short whole numbers, t, and whatever else goes row by row), already where they are
    worked on. `rows`: only these. They are picked a batch at a time: millions of rows picked in one go are more than
    one array may hold there, and the program is ended without a word.
    """
    X, Y, T, *more = D
    dev = X.device
    order = torch.randperm(len(X), device=dev) if shuffle else torch.arange(len(X), device=dev) if rows is None else rows
    n = len(order)
    for j, s in enumerate(range(0, n - size + 1 if shuffle else n, size)):
        if j % 16 == 15 and dev.type == "mps":  # work is only queued there, and the queue holds on to everything it will need
            torch.mps.synchronize()
        i = order[s:s + size]
        yield X[i].float(), Y[i].long(), T[i], *(m[i] for m in more)


def slopes(ways, z, p):
    """How the leanings of one question move with its place, at every moment: M diag(tanh(Q z)) V + M0 (src/ways.ts)."""
    i, j = ROWS[p]
    return (ways.out[i:j] * torch.tanh(ways.q(z))[:, None]) @ ways.who[p] + ways.every[i:j]


def curved(net, ways, h, z, x, y, t, here, per):
    """
    For each question and every row: a few rows of slopes whose products with themselves add up to how curved the loss is
    in that question's place. It is the curvature of the guess itself, over every answer there could have been, and not
    the slopes of what came: where nearly always nothing comes (no act is begun) those say a hundredth of it, and a place
    is then thrown far out by a day without any. One answer drawn from the guess (src/guess.ts) is right on average, which
    does for somebody's thousands of moments; for the three times they came upon a person it leaves ways in which nothing
    is known to hold them, so here it is the whole sum. The scores are linear in the place, so this is also the true
    second derivative, and the loss has one lowest point.
    """
    w, n, out = t[:, 2] * per, len(x), []

    def soft(logits, d, w, cur=None):
        if cur is not None:
            same = F.one_hot(cur.clamp(min=0), logits.shape[1]) * (cur >= 0)[:, None]
            w = w * (1 - (1 - SAME_W) * (logits.softmax(1) * same).sum(1))
            logits = logits + math.log(SAME_W) * same
        q = logits.softmax(1)
        return (q * w[:, None]).sqrt()[..., None] * (d - q[:, None] @ d)

    kinds, acts = y[:, :THINGS], y[:, L + 10:L + 16].clamp(min=0) % OF
    things = x[:, BODY + PLACE:].view(-1, THINGS, NUM)
    chi = torch.cat([net.group[kinds], things[..., [4, 5, 12, 8, 15, 13, 10, 1]], net.names[kinds] * 0.7], -1) * here[..., None]
    _, _, _, _, cur_a, cur_b, cur_look = (y[:, L + i] for i in range(7))

    d = slopes(ways, z, 0)
    look = AT["look"]
    jump = h["jump"].sigmoid()
    out.append(math.sqrt(LOOK["a"]) * torch.cat([
        soft(h["a"], d[:, :A], w, cur_a),
        (w * jump * (1 - jump)).sqrt()[:, None, None] * d[:, AT["jump"]:AT["jump"] + 1],
        soft(h["b"], d[:, AT["b"]:AT["b"] + B], w, cur_b),
        soft(h["look"], torch.cat([d[:, look - 1:look], chi @ d[:, look:look + CHI]], 1), w, cur_look)], 1))

    d = slopes(ways, z, 1)
    r = h["act"].clamp(max=3).masked_fill(y[:, L + 10:L + 16] <= 0, -30.0)
    out.append(math.sqrt(LOOK["act"]) * (r.exp() * (w * (y[:, L + 9] >= 0) * DT)[:, None]).sqrt()[..., None] * (d[:, :1] + net.psi[acts] @ d[:, 1:]))

    d = slopes(ways, z, 2)
    out.append(math.sqrt(LOOK["goal"]) * soft(h["goal"], torch.cat([d[:, :SECTORS], chi @ d[:, SECTORS:]], 1), w * (y[:, L + 16] >= 0)))

    d = slopes(ways, z, 3)
    out.append(math.sqrt(LOOK["people"]) * torch.cat([soft(h["people"][:, i:i + m], d[:, i:i + m], w * (y[:, L + 17 + q] >= 0)) for q, (i, m) in enumerate(zip(E_AT, E_N))], 1))
    return out


def surprises(net, ways, x, y, t, c, per):
    """For every row: the push on each question's place, and how curved the loss is there (`curved`)."""
    with torch.no_grad():
        z, tok, here = see(net, x, y)
        h = scores(net, z, tok, here, y)
    c = c.detach().requires_grad_(True)
    h = leant(net, h, ways(z, c, True), x, y, here)
    # each question's answers hang on its own place alone, so one way back finds the push on all of them
    g = torch.autograd.grad(sum(LOOK[k] * per * v for k, (v, _) in answers(h, y, t).items()), c)[0]
    with torch.no_grad():
        return g.view(-1, PN, ways.k), curved(net, ways, {k: v.detach() for k, v in h.items()}, z, x, y, t, here, per)


def settle(net, ways, D, at, n, c, prior, per, rows=None, size=4096):
    """What the rows say of each of `n` places: the push on it, and, question by question, the inverse of its spread (`prior` is that of nobody seen)."""
    k, dev = ways.k, c.device
    push, sure = torch.zeros(n, PN, k, device=dev), [torch.zeros(n, k * k, device=dev) for _ in PARTS]
    for x, y, t, u in batches((*D, at), size, False, rows):
        g, v = surprises(net, ways, x, y, t, c[u], per)
        push.index_add_(0, u, g)
        for p in range(PN):
            sure[p].index_add_(0, u, (v[p].transpose(1, 2) @ v[p]).flatten(1))
    return push.cpu().double(), torch.stack([a.cpu().double().view(n, k, k) for a in sure], 1) + prior


def stand(net, ways, D, at, n, prior, per, rows=None, c=None, rounds=5):
    """Where the rows put each of `n` places, beginning where people in general are, with `prior` how far from there anybody lies. Newton's steps: the loss has one lowest point."""
    c, inv = torch.zeros(n, PN, ways.k, device=D[0].device) if c is None else c, torch.linalg.inv(prior)
    for _ in range(rounds):
        push, sure = settle(net, ways, D, at, n, c.flatten(1), 0, per, rows)
        step = torch.linalg.solve(sure + inv, (push + torch.einsum("npj,pjk->npk", c.cpu().double(), inv))[..., None])[..., 0]
        c = c - step.float().to(c.device)
    return c, push, sure


def apart(net, ways, D, at, per, rows, rounds=60):
    """
    How far people lie apart for good, S, and how far anybody lies from themselves from one day to another, E: the place of
    a day is c = s + e, and both are found by expectation and maximisation from everybody the network learned from, on both
    of their days (`at`: whose, twice, and which day), each day counting by how sure it makes of its place (docs/MATH.md).
    """
    eye = torch.eye(ways.k, dtype=torch.float64)
    c, push, sure = stand(net, ways, D, at, int(at.max()) + 1, eye.expand(PN, -1, -1), per, rows, rounds=4)
    # what a day says by itself: exp(-(c - m)' L (c - m) / 2) with h = L m
    h_all = torch.einsum("npjk,npk->npj", sure, c.cpu().double()) - push
    out = []
    for q in range(PN):
        L_, h_ = sure[:, q].view(-1, 2, ways.k, ways.k), h_all[:, q].view(-1, 2, ways.k)
        S, E_ = eye.clone(), eye.clone() * 0.5
        for _ in range(rounds):
            Ei, Si = torch.linalg.inv(E_), torch.linalg.inv(S)
            V = torch.linalg.inv(L_ + Ei)
            M = eye - L_ @ V
            J = M @ L_
            J, h = 0.5 * (J + J.transpose(-1, -2)), (M @ h_[..., None])[..., 0]
            P = torch.linalg.inv(Si + J.sum(1))  # how unsure who they are still is, and who they are
            m = (P @ h.sum(1)[..., None])[..., 0]
            G = V @ Ei - eye
            e = (V @ h_[..., None])[..., 0] + torch.einsum("ndij,nj->ndi", G, m)
            S = (P + m[:, :, None] * m[:, None, :]).mean(0)
            E_ = (V + G @ P[:, None] @ G.transpose(-1, -2) + e[..., :, None] * e[..., None, :]).mean((0, 1))
            S, E_ = 0.5 * (S + S.T), 0.5 * (E_ + E_.T)
        out.append((S, E_))
    return torch.stack([s for s, _ in out]), torch.stack([e for _, e in out])


LEANS = (1.0, 0.5, 0.25, 0.1, 0.03)


def foretold(net, ways, D, day, S, E_, per, told_on):
    """
    People it has never seen: their place from their first day alone, then their second day, in bits, without it and with
    what stays of it, S (S + E)^-1 c. How much of S to believe is one number a question, the only thing chosen here: it is
    chosen on those of them who are not in `told_on`, and the bits that are written down are those of the ones who are.
    """
    X, Y, T = D
    ids, u = torch.unique(T[:, 3], return_inverse=True)
    one, two = torch.nonzero(day == 0)[:, 0], torch.nonzero(day == 1)[:, 0]
    telling = torch.tensor([float(i) in told_on for i in ids.tolist()], device=X.device)
    c, places = None, []
    for f in LEANS:
        c, _, _ = stand(net, ways, D, u, len(ids), f * S + E_, per, one, c, 5 if c is None else 2)
        places.append(torch.einsum("pij,npj->npi", f * S @ torch.linalg.inv(f * S + E_), c.cpu().double()).float().to(X.device))
    s = {}
    with torch.no_grad():
        for x, y, t, w in batches((X, Y, T, u), 8192, False, two):
            z, tok, here = see(net, x, y)
            h = scores(net, z, tok, here, y)
            for j, v in enumerate([h] + [leant(net, h, ways(z, q[w].flatten(1)), x, y, here) for q in places]):
                for g in (0, 1):
                    tt = t.clone()
                    tt[:, 2] = tt[:, 2] * (telling[w] == bool(g))
                    for k, (a, b) in answers(v, y, tt, True).items():
                        q = s.setdefault((g, k), [0.0] * (len(places) + 2))
                        q[j] = q[j] + a
                        if j == 0:
                            q[-1] = q[-1] + b
    bits = {k: [float(a) / max(float(v[-1]), 1e-9) / math.log(2) for a in v[:-1]] for k, v in s.items()}
    best = [min(range(len(LEANS)), key=lambda j: sum(bits[0, k][1 + j] for k in part)) for part in PARTS]
    told = {k: [bits[1, k][0], bits[1, k][1 + best[p]]] for p, part in enumerate(PARTS) for k in part}
    return torch.tensor([LEANS[j] for j in best], dtype=torch.float64), told, torch.stack([places[j][:, p] for p, j in enumerate(best)], 1)


@torch.no_grad()
def measure(net, D, plain):
    net.eval()
    s = {}
    for x, y, t in batches(D, 16384, False):
        for k, (v, w) in losses(net, x, y, t, 0, plain)[0].items():
            a = s.setdefault(k, [0.0, 0.0])
            a[0], a[1] = a[0] + v, a[1] + w
    net.train()
    return {k: float(v) / max(float(w), 1e-9) / math.log(2) for k, (v, w) in s.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--test", required=True)
    ap.add_argument("--version", default="v1")
    ap.add_argument("--from", dest="source", required=True)
    ap.add_argument("--made", default=time.strftime("%Y-%m-%d"))
    ap.add_argument("--out", required=True)
    ap.add_argument("--parity")
    ap.add_argument("--steps", type=int, default=6000)
    ap.add_argument("--every", type=int, default=500)
    ap.add_argument("--batch", type=int, default=8192)
    ap.add_argument("--lr", type=float, default=2e-3)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--hyper", default="")
    ap.add_argument("--ways", type=int, default=48, help="how many ways people differ in, at most; 0: none are learned")
    ap.add_argument("--turns", type=int, default=96)
    ap.add_argument("--leave", type=float, default=0.1, help="how many of those a lesson does without")
    ap.add_argument("--across", type=int, default=1, help="1: a day has to foretell the other day; 0: both days at once")
    ap.add_argument("--resume", action="store_true", help="take up what <out>.pt has kept, and only do what comes after the last lesson")
    ap.add_argument("--device", default="mps" if torch.backends.mps.is_available() else "cpu")
    o = ap.parse_args()
    torch.manual_seed(o.seed)
    np.random.seed(o.seed)
    table = json.load(open(os.path.join(o.data.split(",")[0], "table.json")))
    X, Y, T = load(o.data)
    Xt, Yt, Tt = load(o.test)
    assert not set(np.unique(T[:, 3])) & set(np.unique(Tt[:, 3])), "the same person on both sides"
    # weights of rows grow with how seldom they were kept; brought to mean 1, each then being `per` ticks
    per = float(T[:, 2].mean())
    T[:, 2] /= per
    Tt[:, 2] /= per
    print(f"{len(X)} moments of {len(np.unique(T[:, 3]))} people; tested on {len(Xt)} of {len(np.unique(Tt[:, 3]))} others; {o.device}", flush=True)
    put = lambda x, y, t: (torch.from_numpy(x).to(o.device), torch.from_numpy(y).to(o.device), torch.from_numpy(t).to(o.device))
    D, Dt = put(X, Y, T), put(Xt, Yt, Tt)
    net = Brain(table["group"], np.array(table["psi"], np.float32).reshape(-1, PSI), table.get("names"), table.get("name", 8)).to(o.device)
    ids, who = np.unique(T[:, 3], return_inverse=True)
    days, day = np.unique(T[:, 4], return_inverse=True)
    assert not o.ways or not o.across or len(days) == 2, "a day to learn from and a day to foretell"
    at = who * 2 + day if o.across else who  # whose place, on which day
    ways = Ways(len(ids) * 2, o.ways, o.turns, o.leave).to(o.device) if o.ways else None
    places = torch.from_numpy(at.astype(np.int64)).to(o.device)
    seen = torch.zeros(len(ids) * 2, device=o.device).index_add_(0, places, D[2][:, 2]).clamp(min=1)
    groups = [{"params": list(net.parameters()) + (ways.taught() if ways else []), "weight_decay": 1e-4}]
    if ways:
        groups.append({"params": [ways.place.weight], "weight_decay": 0.0})
    opt = torch.optim.AdamW(groups, lr=o.lr, betas=(0.9, 0.98))
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=[o.lr, o.lr * 10][:len(groups)], total_steps=o.steps, pct_start=0.1, final_div_factor=50)
    both = nn.ModuleDict({"net": net, **({"ways": ways} if ways else {})})
    ema = {k: v.detach().clone() for k, v in both.state_dict().items()}
    now, mean_of = [p.data for _, p in both.named_parameters()], [ema[k] for k, _ in both.named_parameters()]
    share = {"a": 1.0, "jump": 1.0, "b": 0.6, "look": 0.8, "act": 4.0, "goal": 0.5, "people": 0.5, "bend": 0.5}
    step, t0 = 0, time.time()
    if o.resume:
        kept = torch.load(o.out + ".pt", map_location=o.device)
        ema, step = kept["ema"], o.steps
    while step < o.steps:
        for x, y, t, u in batches((*D, places), o.batch, True):
            out, z, h, here = losses(net, x, y, t, 0.2)
            loss = sum(share[k] * v / len(x) for k, (v, _) in out.items())
            if ways:
                # how they lean, by where they were on their other day: teaches what people differ in
                g = ways(z, ways.place(u ^ 1 if o.across else u).detach())
                loss = loss + sum(share[k] * v / len(x) for k, (v, _) in answers(leant(net, h, g, x, y, here), y, t).items())
                # where they are today, with what people differ in as it stands
                c = ways.place(u)
                fit = answers(leant(net, h, ways(z.detach(), c, True), x, y, here), y, t)
                loss = loss + (sum(LOOK[k] * per * v for k, (v, _) in fit.items()) + 0.5 * ((c ** 2).sum(1) * t[:, 2] / seen[u]).sum()) * 10 / len(x)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(groups[0]["params"], 1.0)
            opt.step()
            sched.step()
            step += 1
            d = min(0.999, (1 + step) / (10 + step))
            with torch.no_grad():
                torch._foreach_lerp_(mean_of, now, 1 - d)
            if step % o.every == 0 or step == o.steps:
                if o.device == "mps":  # what it keeps for later is not given back by itself
                    torch.mps.empty_cache()
                was = {k: v.clone() for k, v in both.state_dict().items()}
                both.load_state_dict(ema)
                m = measure(net, Dt, True)
                both.load_state_dict(was)
                print(f"{step:6d} {time.time() - t0:6.0f}s  " + "  ".join(f"{k} {v:.4f}" for k, v in m.items()), flush=True)
                torch.save({"ema": ema, "step": step, "args": vars(o)}, o.out + ".pt")
            if step >= o.steps:
                break
    both.load_state_dict(ema)

    # the moment made even: mean 0, spread 1, over everyone trained on, each moment counted as often as it happens
    both.eval()
    s0 = s1 = s2 = 0
    with torch.no_grad():
        for x, y, t in batches(D, 16384, False):
            z = see(net, x, y)[0]
            w = t[:, 2:3]
            s0, s1, s2 = s0 + w.sum(), s1 + (w * z).sum(0), s2 + (w * z * z).sum(0)
    mean = (s1 / s0).cpu().numpy()
    sd = np.sqrt(np.maximum((s2 / s0).cpu().numpy() - mean ** 2, 1e-6))

    spread, daily, told_of = None, None, None
    if ways:
        net.requires_grad_(False)
        ways.requires_grad_(False)
        some = torch.randperm(len(X), device=o.device)[:len(X) // 4].sort()[0]
        spread, daily = apart(net, ways, D, places, per, some)
        print("how far people lie apart for good, and from themselves from one day to another: " + ", ".join(f"{PARTS[p][0] if p else 'body'} {float(torch.trace(spread[p])):.1f} and {float(torch.trace(daily[p])):.1f}" for p in range(PN)), flush=True)
        # told on the people of the first folder, chosen on those of the others; with one folder, on every second one of them
        first = set(np.unique(load(o.test.split(",")[0])[2][:, 3]).tolist())
        if len(first) == len(np.unique(Tt[:, 3])):
            first = set(sorted(first)[::2])
        believed, told_of, found = foretold(net, ways, Dt, torch.from_numpy(np.unique(Tt[:, 4], return_inverse=True)[1]).to(o.device), spread, daily, per, first)
        spread = spread * believed[:, None, None]
        print("how much of it to believe: " + ", ".join(f"{PARTS[p][0] if p else 'body'} {float(believed[p])}" for p in range(PN)), flush=True)
        print(f"the first day of {len(first)} others known, their second in bits: " + "  ".join(f"{k} {a:.4f} {100 * (b / a - 1):+.1f}%" for k, (a, b) in told_of.items()), flush=True)

    enc = lambda a: base64.b64encode(np.ascontiguousarray(a, np.float32).tobytes()).decode()
    mats = {}
    for k, m in net.l.items():
        name = k.replace("__", ".")
        mats[name + ".weight"] = {"shape": list(m.weight.shape), "data": enc(m.weight.detach().cpu().numpy())}
        mats[name + ".bias"] = {"shape": list(m.bias.shape), "data": enc(m.bias.detach().cpu().numpy())}
    mats["kind.weight"] = {"shape": [256, EMB], "data": enc(net.kind.weight.detach().cpu().numpy())}
    mats["z.mean"] = {"shape": [Z], "data": enc(mean)}
    mats["z.sd"] = {"shape": [Z], "data": enc(sd)}
    if ways:
        # it sees the moment made even, as everything in the point does
        q = ways.q.weight.detach().cpu().numpy()
        for k, a in {"ways.q.weight": q * sd, "ways.q.bias": ways.q.bias.detach().cpu().numpy() + q @ mean, "ways.who.weight": ways.who.detach().cpu().numpy(),
                     "ways.out.weight": ways.out.detach().cpu().numpy(), "ways.every.weight": ways.every.detach().cpu().numpy(), "ways.spread": spread.numpy(), "ways.day": daily.numpy()}.items():
            mats[k] = {"shape": list(a.shape), "data": enc(a)}
    hyper = json.loads(o.hyper) if o.hyper else {"l2": 40, "s2": 1, "slow": 0.002, "fast": 0.004, "every": 0.00008, "act": 10, "goal": 0.3333, "people": 10}
    final = measure(net, Dt, True)
    json.dump({
        "version": o.version, "from": o.source, "made": o.made, "hyper": hyper,
        "measured": {"moments": int(len(X)), "people": int(len(np.unique(T[:, 3]))), "testPeople": int(len(np.unique(Tt[:, 3]))), "bits": {k: round(v, 4) for k, v in final.items()},
                     **({"foretold": {k: [round(a, 4), round(b, 4)] for k, (a, b) in told_of.items()}} if told_of else {})},
        "mats": mats,
    }, open(o.out, "w"))
    print("written", o.out, os.path.getsize(o.out) // 1024, "KB", flush=True)

    if o.parity:
        # 1000 moments of the people it was not trained on, answered here in double precision
        i = np.sort(np.random.default_rng(7).choice(len(Xt), min(1000, len(Xt)), replace=False))
        x, y, t = torch.from_numpy(Xt[i].astype(np.float64)), torch.from_numpy(Yt[i].astype(np.int64)), torch.from_numpy(Tt[i].astype(np.float64))
        d = net.cpu().double()
        somebody = ways.place.weight[:1].detach().cpu().double() if ways else torch.zeros(1, 0, dtype=torch.float64)
        d.l.load_state_dict({k: v.double() for k, v in d.l.state_dict().items()})
        with torch.no_grad():
            z, tok, here = d.moment(x[:, :BODY], x[:, BODY:BODY + PLACE], x[:, BODY + PLACE:].view(-1, THINGS, NUM), y[:, :THINGS], y[:, THINGS])
            dist = t[:, 1].clamp(min=0)
            acts = y[:, L + 10:L + 16].clamp(min=0)
            zero = lambda v: torch.where(v < -1e8, torch.zeros_like(v), v)
            res = torch.cat([z, d.f("a", z), d.f("jump", z), d.f("b", z), d.f("look.none", z), zero(d.pointer("look", z, tok, here)),
                             d.f("goal.place", z), zero(d.pointer("goal", z, tok, here)), d.f("e", z), d.rates(z, tok, acts) * (acts > 0), d.bend(z, t[:, 0], dist), *([ways.cpu().double()(z, somebody.expand(len(z), -1))] if ways else [])], 1).numpy()
        with gzip.GzipFile(o.parity, "wb", mtime=0) as f:
            f.write(struct.pack("<5I", len(i), Xt.shape[1], Yt.shape[1], res.shape[1], somebody.shape[1]))
            f.write(somebody.float().numpy().tobytes())
            f.write(Xt[i].astype(np.float16).tobytes())
            f.write(Yt[i].astype(np.int16).tobytes())
            f.write(np.stack([Tt[i][:, 0], np.maximum(0, Tt[i][:, 1])], 1).astype(np.float32).tobytes())
            f.write(res.astype(np.float64).tobytes())
        print("parity", o.parity, os.path.getsize(o.parity) // 1024, "KB", flush=True)


if __name__ == "__main__":
    main()
