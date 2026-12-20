# Scenes

Every answer in the game moves a person's point a little. These files say in which direction. How that is used: [docs/MODEL.md](../docs/MODEL.md).

One file per family: one scale, one kind of situation, told in several stories. Within a family two scenes tell the same story and differ in **one** feature (`pair`), because the difference between the two answers says more than either answer.

| File | What is in it |
|---|---|
| `p1-…` to `p15-…`, `crossing.yaml` | The ferry: 82 scenes |
| `work.yaml` | Fourteen days at work, for evenings on which an agent has asked nothing |
| `reasons.yaml` | What speaks for and against each answer, in the words of the book of reasons (`packages/game/src/reasons.ts`) |
| `twists.yaml` | One thing changed: your boss is watching, there is no way back, it is a friend. A scene that names one in `twists` can be asked again that way |

`evidence` is signed, per parameter. High means: P1 would rather be asked, P2 is careful with what can't be undone, P3 wants to hear before, P4 checks first, P5 polishes, P6 is careful with money, P7 is careful in front of others, P8 waits, P9 is careful when someone else pays, P10 bends a rule, P11 dares, P12 pushes back, P13 helps, P14 talks warmly, P15 says it straight. These are where Forenod starts, and not all there is: every reason is a direction too, and so is any word an agent brings along.

`talk: true` marks a scene about what to say. After it somebody may write how they would put it themselves.

`expected` is the author's guess of how people split. **None of these scenes has been calibrated yet** (`calibration: null`): that takes a panel of about 200 people per family. Until then the results are a sketch, and the product says so.

Rules for writing: at most 90 words; no right answer; each answer something a decent person could do; the cost is something you can feel; nothing about identity, health, politics or religion; no real people or brands; no violence. `npm test` checks what can be checked.
