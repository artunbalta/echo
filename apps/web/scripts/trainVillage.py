"""Fit paired conditional log odds with random group masking on synthetic visits only."""

import sys, json
from pathlib import Path
import numpy as np
import torch as t
from torch import nn

t.manual_seed(184567)
t.set_num_threads(1)
data = t.from_numpy(np.fromfile(sys.argv[1], np.float32).reshape(-1, 27))
train, val = data[:-36000], data[-36000:]
model = nn.Sequential(
    nn.Linear(26, 32), nn.SiLU(), nn.Linear(32, 16), nn.SiLU(), nn.Linear(16, 1)
)
loss = nn.BCEWithLogitsLoss()
opt = t.optim.AdamW(model.parameters(), lr=0.005, weight_decay=0.012)
best = float("inf")
for epoch in range(14):
    if epoch == 10:
        opt.param_groups[0]["lr"] = 0.001
    for b in train[t.randperm(len(train))].split(4096):
        opt.zero_grad()
        l = loss(model(b[:, :-1])[:, 0], b[:, -1])
        l.backward()
        opt.step()
    with t.no_grad():
        metric = loss(model(val[:, :-1])[:, 0], val[:, -1]).item()
        print(epoch, metric, flush=True)
        if metric < best:
            best = metric
            weights = [
                dict(
                    w=m.weight.double().numpy().round(6).tolist(),
                    b=m.bias.double().numpy().round(6).tolist(),
                )
                for m in model
                if isinstance(m, nn.Linear)
            ]
            Path("src/lib/knowable/villageWeights.json").write_text(
                json.dumps(weights, separators=(",", ":")) + "\n"
            )
