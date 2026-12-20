#!/bin/sh
# Hands the event to the forenod program. If it is not on this computer, Claude Code goes on exactly as it would without this plugin.
for f in "$FORENOD_BIN" "$(command -v forenod 2>/dev/null)" "$HOME/.npm-global/bin/forenod" "$HOME/.local/bin/forenod" /opt/homebrew/bin/forenod /usr/local/bin/forenod; do
  if [ -n "$f" ] && [ -x "$f" ]; then FORENOD_FROM=plugin exec "$f" hook claude "$1"; fi
done
if [ "$1" = SessionStart ]; then printf '%s' '{"systemMessage":"Forenod needs its own program, once. In a terminal: npm i -g forenod && forenod login"}'; fi
exit 0
