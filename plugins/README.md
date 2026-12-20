# Forenod for Claude Code

It nods before you do.

Claude Code asks, you answer. Forenod seals a guess before each answer and shows you how often it was right. When it has been right often enough about one kind of action, it offers to answer that kind for you. You say yes to that on your dashboard, never in the terminal, and take it back whenever you like.

It never answers for deleting, publishing, spending, secrets or anything else on [its list](https://forenod.com/#past).

## Start

```
npm i -g forenod
forenod login
claude plugin install forenod --marketplace forenod/plugins
```

Needs Claude Code 2.1.352 or newer. Forenod learns from the questions Claude Code asks you, so use manual mode (Shift+Tab), or choose on the dashboard what it must still ask in auto mode.

## In a session

| | |
|---|---|
| `/forenod:status` | how things stand |
| `/forenod:pause 2h` | stop for a while; everything is asked again |
| `/forenod:oops` | the last yes was wrong; take it back |

The plugin also connects Claude Code to Forenod's MCP server, so it can ask "would they approve this?" before it acts. The first time, sign in with `/mcp`.

## What it changes

Eight hooks, which call the `forenod` program on your computer. It adds no permission rules. If the program is missing or slow, Claude Code asks you as usual. If you have already run `forenod init`, those hooks do the work and the plugin's stay quiet, so nothing is counted twice.

Your code, your prompts and your files stay on your computer. [Privacy](https://forenod.com/privacy)
