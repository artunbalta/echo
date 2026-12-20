# What the agents really do (checked on the real binaries)

19 December 2026. Claude Code 2.1.352 and 2.1.319 and Codex CLI 0.179.0-alpha.5.1, each in an isolated home with a mock model, driven through a pseudo-terminal, and Claude Code also the way VS Code starts it. Cursor was not installed, so its part comes from its documentation only.

## Claude Code

| Question (spec 22.2) | Answer |
|---|---|
| Which events fire on a rejection? | Esc or "No": `Interrupt` with `reason: "permission_denied"` (`via: "terminal"`, or `"client"` in VS Code). "No, and say what to do instead": **no event at all**; the turn goes on, and the transcript marks the call `toolDenialKind: "user-rejected"`. |
| How reliable is the transcript? | Every tool result carries `permissionDecision` with `decision` and `source`: `user_temporary`, `user_permanent` (don't ask again), `user_reject`, `hook`, `config`. |
| Interactive or not? | The environment variable `CLAUDE_CODE_SESSION_ATTENDED` is `1` in the terminal and in VS Code, `0` under `-p`. `CLAUDE_CODE_ENTRYPOINT` is `cli`, `claude-vscode` or `sdk-cli`. |
| Which events can show a line? | `systemMessage` is shown for `SessionStart`, `PostToolUse` and `Stop`. It is not shown for `PermissionRequest`; there Claude Code itself prints "Allowed by PermissionRequest hook". |
| Does the prompt wait for the hook? | No. It opens at once and closes when the hook answers `allow`. So the grant path must answer from local data, without the network, or the prompt flashes. |
| Parallel calls | Prompts come one at a time, each with its own `PreToolUse` just before it. |
| "Don't ask again" | Writes an allow rule to `<project>/.claude/settings.local.json` before the call runs. |
| What auto mode refuses by itself | The event `PermissionDenied`, with `tool_name`, `tool_input`, `tool_use_id` and `reason`. An answer could ask Claude Code to try again; Forenod never sends one, it only counts. |
| A change of mode in the middle of a session | Every event carries `permission_mode`. `default` is what the screen calls manual mode. |
| **Auto mode** | It is now the **default**. Claude Code then asks almost nothing, so `PermissionRequest` is rare. A `PreToolUse` answer of `ask` does open a real prompt in auto mode, with a `PermissionRequest` event after it. |

### Which hooks are written, by version

| Claude Code | Hooks | Difference |
|---|---|---|
| 2.1.352 and newer | 9 | All of them |
| 2.1.319 to 2.1.351 | 8 | No `Interrupt`. A "No" is read from the transcript at the next event |
| Older | 7 | No `PermissionDenied` either |

`packages/cli/src/agents/index.ts` holds the table (`SINCE`). An unknown event name in the settings file makes an older Claude Code complain, so a hook is only written where it is known.

### VS Code

The extension starts its own copy of the program with `--input-format stream-json --output-format stream-json --permission-prompt-tool=stdio`, and sets `CLAUDE_CODE_ENTRYPOINT=claude-vscode` and `CLAUDE_CODE_SESSION_ATTENDED=1`. User, project and local settings are all read, so the same hooks run. When a `PermissionRequest` hook answers `allow`, the question is taken back with `control_cancel_request`, about 28 ms after it appeared. A refusal in the window arrives as `Interrupt` with `via: "client"`.

Consequences: grants answer locally; unresolved requests are settled from the transcript; nothing is ever allowed unless `CLAUDE_CODE_SESSION_ATTENDED` is exactly `1`; and in auto mode Forenod works the other way round, as a guard that only ever adds a question.

## Codex

| Question | Answer |
|---|---|
| Trust | On the first start after a change Codex shows "Hooks need review" with "Trust all and continue". The answer is stored in `config.toml` under `[hooks.state."<file>:<event>:0:0"]`, so `forenod doctor` can read it. |
| Rejection | "No" is Esc: the `Interrupt` event, without a reason. A pending request followed by `Interrupt` is a rejection. |
| Interactive or not? | No environment marker. The first line of the transcript (`session_meta`) has `originator: "codex-tui"` in the terminal and `codex_exec`, `source: "exec"`, under `codex exec`. |
| Input shapes | `PermissionRequest.tool_input` has `description` and `sandbox_permissions` that `PreToolUse` lacks, so the two are matched on the command alone. |

## The MCP server, as these programs see it

| Question | Answer |
|---|---|
| Adding it to Claude Code | `claude mcp add --transport http forenod --scope user <address>`, then `claude mcp login forenod`. Signing in needs a terminal somebody sits at. |
| Adding it to Codex | `codex mcp add forenod --url <address>` opens the browser by itself and waits. |
| Cards (MCP Apps) | Claude Code lists no `ui://` resource and shows the words of the answer. The card in `apps/mcp/src/card.ts` is for chat apps that can show one. It was tried with the official bridge (`@modelcontextprotocol/ext-apps` 2.2.0) in a window of our own, never in a chat app. |

## Cursor (documentation only, not run)

`before*` hooks run before every execution and block on an invalid answer; what an empty answer does is not documented. The `after*` hooks have no permission output at all. So Forenod's Cursor hooks only use `after*` events: they can watch, and they cannot change what Cursor does.
