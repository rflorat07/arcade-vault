#!/usr/bin/env bash
# PostToolUse hook (Write|Edit): runs Prettier and ESLint --fix on the file
# that was just written, scoped to this project only.
#
# Reads the hook JSON payload from stdin, e.g.:
#   {"tool_name":"Edit","tool_input":{"file_path":"..."},"tool_response":{"filePath":"..."}}
#
# Never blocks the write: always exits 0. If ESLint leaves unfixable
# problems, they're surfaced back to Claude via additionalContext.

set -u

input="$(cat)"

# Extract the written file path: prefer tool_response.filePath, fall back to
# tool_input.file_path.
if command -v jq >/dev/null 2>&1; then
  f="$(printf '%s' "$input" | jq -r '.tool_response.filePath // .tool_input.file_path // empty')"
else
  f="$(printf '%s' "$input" | node -e '
    let d="";
    process.stdin.on("data",c=>d+=c);
    process.stdin.on("end",()=>{
      try {
        const j = JSON.parse(d);
        const p = (j.tool_response && j.tool_response.filePath) || (j.tool_input && j.tool_input.file_path) || "";
        process.stdout.write(p);
      } catch (e) {}
    });
  ')"
fi

[ -z "${f:-}" ] && exit 0
[ -f "$f" ] || exit 0

project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"

case "$f" in
  "$project_dir"/*) ;;
  *) exit 0 ;;
esac

case "$f" in
  */node_modules/*|*/.next/*|*/.git/*) exit 0 ;;
esac

cd "$project_dir" || exit 0

npx --no-install prettier --write --ignore-unknown "$f" >/dev/null 2>&1 || true

case "$f" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs)
    lint_output="$(npx --no-install eslint --fix "$f" 2>&1)"
    lint_status=$?
    if [ "$lint_status" -ne 0 ]; then
      rel="${f#"$project_dir"/}"
      node -e '
        const msg = process.argv[1];
        const out = process.argv[2];
        process.stdout.write(JSON.stringify({
          systemMessage: "ESLint: problemas sin autocorregir en " + msg,
          hookSpecificOutput: {
            hookEventName: "PostToolUse",
            additionalContext: out
          }
        }));
      ' "$rel" "$lint_output"
    fi
    ;;
esac

exit 0
