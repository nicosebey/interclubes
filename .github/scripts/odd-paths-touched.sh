#!/usr/bin/env bash
# Prints the files changed between the merge base of <base> and <head> that match one path list of
# .claude/hooks/odd-paths.json (humanOwned or highRisk). Same matching as .claude/hooks/odd-hook.mjs:
# case-insensitive, a trailing / means a folder, a rename counts as its old and its new path, and names are read
# verbatim (-z, NUL-separated), so non-ASCII characters, quotes, backslashes or tabs can't hide a path.
# Usage: odd-paths-touched.sh <humanOwned|highRisk> <base-sha> <head-sha>
# A missing or invalid list makes it exit non-zero, so the calling check fails closed.
set -euo pipefail
list=$1 base=$2 head=$3
patterns=$(jq -er --arg l "$list" '.[$l] | if type == "array" and length > 0 then .[] | ascii_downcase else error("no list") end' .claude/hooks/odd-paths.json)
merge_base=$(git merge-base "$base" "$head")
git diff -z --name-only --no-renames "$merge_base" "$head" | while IFS= read -r -d '' file; do
  lower=$(printf '%s' "$file" | tr '[:upper:]' '[:lower:]')
  while IFS= read -r p; do
    if [[ $p == */ && $lower == "$p"* ]] || [[ $lower == "$p" ]]; then
      printf '%s\n' "$file"
      break
    fi
  done <<<"$patterns"
done
