#!/usr/bin/env bash
# Stage 44 trial: read-only checks of the LIVE site (run before publishing, to take the record, and after, to compare). Never changes anything.
# usage: tools/stage44-post-verify.sh before <dir>   -- saves the live 39-file record of Stage 41 + /stage42/ + /stage43/ and each file's hash
#        tools/stage44-post-verify.sh after  <dir>   -- requires every one of those files to be byte-identical now, /stage44/ to answer 200,
#                                                      and every file listed in /stage44/deployed-sha256.txt to match the live file
set -euo pipefail
MODE=$1; DIR=$2; LIVE=https://gusk2020.github.io/kudo-fudo-miseisen; mkdir -p "$DIR"
get() { curl -fsS --max-time 60 -H 'Cache-Control: no-cache' "$LIVE/$1"; }
if [ "$MODE" = before ]; then
  get stage43/deployed-sha256.txt > "$DIR/record43.txt"
  : > "$DIR/before.txt"; while read -r h f; do f=${f#./}; echo "$(get "$f" | sha256sum | cut -d' ' -f1)  $f" >> "$DIR/before.txt"; done < "$DIR/record43.txt"
  for f in deployed-sha256.txt deployed-note.txt stage43/deployed-sha256.txt stage43/deployed-note.txt; do echo "$(get "$f" | sha256sum | cut -d' ' -f1)  $f" >> "$DIR/before.txt"; done
  bad=$(paste -d' ' <(awk '{print $1}' "$DIR/record43.txt") <(head -n "$(wc -l < "$DIR/record43.txt")" "$DIR/before.txt" | awk '{print $1}') | awk '$1 != $2' | wc -l)
  echo "before: $(wc -l < "$DIR/before.txt") files recorded; live vs its own record: $bad different"; test "$bad" -eq 0; exit 0
fi
test "$MODE" = after; test -s "$DIR/before.txt"
bad=0; while read -r h f; do n=$(get "$f" | sha256sum | cut -d' ' -f1) || n=none; [ "$n" = "$h" ] || { echo "::error::changed by the publication: $f"; bad=$((bad+1)); }; done < "$DIR/before.txt"
echo "Stage 41 + /stage42/ + /stage43/ (and their records): $(wc -l < "$DIR/before.txt") files, $bad changed"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "$LIVE/stage44/"); echo "/stage44/ answers $code"; [ "$code" = 200 ] || bad=$((bad+1))
get stage44/deployed-sha256.txt > "$DIR/record44.txt"; n44=0; while read -r h f; do f=${f#./}; n=$(get "$f" | sha256sum | cut -d' ' -f1) || n=none; [ "$n" = "$h" ] || { echo "::error::live differs from the Stage 44 record: $f"; bad=$((bad+1)); }; n44=$((n44+1)); done < "$DIR/record44.txt"
echo "whole site vs /stage44/deployed-sha256.txt: $n44 files"; echo "problems: $bad"; test "$bad" -eq 0
