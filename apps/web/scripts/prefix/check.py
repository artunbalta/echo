"""Compare V2, V6, the shipped network, the offline challenger and controls.

Run from the training scratch directory after regenerating weights.
Pass the output of a second inputs.mts run that used V7 instead of V6.
"""

import json
from pathlib import Path
import sys
import numpy as np
from fit import risk, gain, S, Y, v2, v6, data

live = json.loads(Path(sys.argv[1]).read_text())
new = np.array([r["p"] for r in live])
challenger = np.load("robust-pred.npy")
off = np.array([r["off"] for r in data])
assert all(abs(a["off"] - b["off"]) < 1e-12 for a, b in zip(data, live))
assert np.max(abs(new - np.load("launch-pred.npy"))) < 1e-5
assert v2[0] == v6[0] == new[0] == challenger[0] == off[0] == 0.5
previous = gain(v6).reshape(2, 29)
current = gain(new).reshape(2, 29)
# Compare the output of the deployed implementation, not the training target.
assert np.all(current[previous < 0] > previous[previous < 0])
assert np.all(current[previous > 0] > 0)
assert np.all(current[:, 28] > previous[:, 28])
assert np.all(
    risk(new).reshape(2, 29)[:, :28].mean(1) < risk(v6).reshape(2, 29)[:, :28].mean(1)
)
assert np.all(gain(challenger) > 0)
reference = Y / np.maximum(S, 1e-20)
reference[:, 0] = 0.5
metrics = {
    name: risk(p).reshape(2, 29).T.tolist()
    for name, p in [
        ("v2", v2),
        ("v6", v6),
        ("v7", new),
        ("offline", challenger),
        ("off", off),
        ("matchedReference", reference),
    ]
}
Path("expected.json").write_text(json.dumps(metrics, allow_nan=False))
print("Profiles beating V2, out of 28", (current[:, :28] > 0).sum(1))
print(
    "Mixed reduction against neural ablation",
    100 * (1 - risk(new)[[28, 57]] / risk(off)[[28, 57]]),
)
