---
name: pause
description: Stops Forenod for a while, two hours unless you say otherwise. Claude Code then asks you everything again.
argument-hint: "[30m | 2h | 1d]"
disable-model-invocation: true
allowed-tools: Bash(forenod pause *)
---

Forenod says:

!`forenod pause --for $ARGUMENTS`

Tell the person in one line until when it is paused, and that `forenod resume` in a terminal starts it again. Do not resume it yourself.
