"""
Learning to get there without being stuck, and staying the person (section 11.4 of the owner's document).

The villages are played in TypeScript, by the same code a room runs (src/night/rooms.ts); this is the half that learns.
It is asked one line at a time on its standard input and answers with one line:

  {"do": "write", "to": "skill.json"}                           the skill as it is now
  {"do": "learn", "rows": ["a.f32", ...], "to": "skill.json"}   one round of PPO on what was just played
  {"do": "stop"}

THE LOSS. pi_psi = softmax(f_u + d_psi(x, goal, f_u, leash)): what the person would do, and a small correction that is the
same for everybody. L = (1 - leash) L_ppo + leash * KL(pi_u || pi_psi), each step with the leash its body was held by. The
correction starts at nothing, so on its first night the echo is exactly the person.

A STEP IS AS LONG AS A DRAW LASTED (took.ts): k half seconds, so the discount and the trace are raised to k.
"""
import argparse
import base64
import json
import sys
import time

import numpy as np
import torch
import torch.nn as nn

X, ASIDE, A, H = 113, 2, 33, 64
ROW = X + ASIDE + 2 * A + 5
GAMMA, TRACE, CLIP = 0.99, 0.95, 0.2
EPOCHS, BATCH = 4, 4096


class Skill(nn.Module):
    def __init__(self):
        super().__init__()
        self.l0, self.l1, self.l2 = nn.Linear(X, H), nn.Linear(H, H), nn.Linear(H, A)
        for l in (self.l0, self.l1):
            nn.init.orthogonal_(l.weight, 2**0.5)
            nn.init.zeros_(l.bias)
        nn.init.zeros_(self.l2.weight)
        nn.init.zeros_(self.l2.bias)

    def forward(self, x):
        return self.l2(torch.tanh(self.l1(torch.tanh(self.l0(x)))))


class Critic(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(X + ASIDE, 128), nn.Tanh(), nn.Linear(128, 128), nn.Tanh(), nn.Linear(128, 1))
        nn.init.zeros_(self.net[-1].weight)
        nn.init.zeros_(self.net[-1].bias)

    def forward(self, x):
        return self.net(x)[:, 0]


def weights(m):
    return {k: {"shape": list(v.shape), "data": base64.b64encode(v.detach().cpu().numpy().astype("<f4").tobytes()).decode()} for k, v in m.state_dict().items()}


def log_chances(base, shut, add):
    return torch.log_softmax((base + add).masked_fill(shut, -30.0), 1)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--net", required=True, help="version of the shared network these rows were played with")
    p.add_argument("--from", dest="made_from", required=True)
    p.add_argument("--start", help="a skill to go on from")
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--seed", type=int, default=0)
    args = p.parse_args()
    torch.manual_seed(args.seed)
    torch.set_num_threads(2)
    skill, critic = Skill(), Critic()
    if args.start:
        w = json.load(open(args.start))["mats"]
        skill.load_state_dict({k: torch.from_numpy(np.frombuffer(base64.b64decode(m["data"]), "<f4").reshape(m["shape"]).copy()) for k, m in w.items()})
    params = list(skill.parameters()) + list(critic.parameters())
    opt = torch.optim.Adam(params, lr=args.lr, eps=1e-5)
    print(json.dumps({"ready": True}), flush=True)
    rounds = 0

    def write(to):
        json.dump({"version": f"round-{rounds}", "from": args.made_from, "net": args.net, "leash": 0.2, "mats": weights(skill)}, open(to, "w"))

    for line in sys.stdin:
        ask = json.loads(line)
        if ask["do"] == "stop":
            return
        if ask["do"] == "write":
            write(ask["to"])
            print(json.dumps({"round": rounds}), flush=True)
            continue
        at = time.time()
        r = torch.from_numpy(np.concatenate([np.fromfile(f, "<f4").reshape(-1, ROW) for f in ask["rows"]]))
        x, aside = r[:, :X], r[:, X : X + ASIDE]
        base, shut = r[:, X + ASIDE : X + ASIDE + A], r[:, X + ASIDE + A : X + ASIDE + 2 * A] > 0.5
        a, was, gain, k, ends = r[:, -5].long(), r[:, -4], r[:, -3], r[:, -2], r[:, -1].long()
        leash = 10 ** x[:, -1] - 0.01
        with torch.no_grad():
            v = critic(torch.cat([x, aside], 1))
            g, step = torch.pow(torch.tensor(GAMMA), k), torch.pow(torch.tensor(GAMMA * TRACE), k)
            adv = torch.zeros(len(r))
            nxt, trace = 0.0, 0.0
            V, G, K, R, E = v.tolist(), g.tolist(), step.tolist(), gain.tolist(), ends.tolist()
            out = [0.0] * len(r)
            for i in range(len(r) - 1, -1, -1):
                if E[i] == 2:  # only where the last one had got to
                    nxt, trace = V[i], 0.0
                    continue
                if E[i] == 1:
                    nxt, trace = 0.0, 0.0
                d = R[i] + G[i] * nxt - V[i]
                trace = d + K[i] * trace if E[i] == 0 else d
                out[i] = trace
                nxt = V[i]
            adv = torch.tensor(out)
            back = adv + v
        use = (ends != 2).nonzero()[:, 0]
        # the person's own answer, through the same shut ways
        with torch.no_grad():
            own = log_chances(base, shut, torch.zeros_like(base))
        m, s = adv[use].mean(), adv[use].std() + 1e-6
        told = {"rows": len(use), "reward": float(gain[use].sum() / max(1, len(use))), "explained": 0.0}
        with torch.no_grad():
            told["explained"] = float(1 - (back[use] - v[use]).var() / (back[use].var() + 1e-8))
        stats = {"policy": 0.0, "value": 0.0, "kl_person": 0.0, "moved": 0.0, "clipped": 0.0}
        n = 0
        for _ in range(EPOCHS):
            for i in use[torch.randperm(len(use))].split(BATCH):
                lp = log_chances(base[i], shut[i], skill(x[i]))
                ratio = (lp.gather(1, a[i, None])[:, 0] - was[i]).clamp(-10, 10).exp()
                z = (adv[i] - m) / s
                ppo = -torch.min(ratio * z, ratio.clamp(1 - CLIP, 1 + CLIP) * z)
                kl = (own[i].exp() * (own[i] - lp)).sum(1)
                value = (critic(torch.cat([x[i], aside[i]], 1)) - back[i]) ** 2
                loss = ((1 - leash[i]) * ppo + leash[i] * kl).mean() + 0.5 * value.mean()
                opt.zero_grad()
                loss.backward()
                nn.utils.clip_grad_norm_(params, 0.5)
                opt.step()
                with torch.no_grad():
                    for key, val in (("policy", ppo.mean()), ("value", value.mean()), ("kl_person", kl.mean()), ("moved", (ratio - 1 - ratio.clamp_min(1e-8).log()).mean()), ("clipped", ((ratio - 1).abs() > CLIP).float().mean())):
                        stats[key] += float(val)
                n += 1
        rounds += 1
        write(ask["to"])
        print(json.dumps({"round": rounds, **told, **{k2: v2 / max(1, n) for k2, v2 in stats.items()}, "s": round(time.time() - at, 2)}), flush=True)


if __name__ == "__main__":
    main()
