#!/usr/bin/env bash
# Stage 47 trial: read-only checks of the LIVE site (run before publishing, to take the record, and after, to compare). Never changes anything.
# usage: tools/stage47-post-verify.sh before <dir>   -- saves the live record of Stage 41 + /stage42/ – /stage46d/ and each file's hash
#        tools/stage47-post-verify.sh after  <dir>   -- requires every one of those files to be byte-identical now, /stage47/ to answer 200,
#                                                      and every file listed in /stage47/deployed-sha256.txt to match the live file
set -euo pipefail
MODE=$1; DIR=$2; LIVE=https://gusk2020.github.io/kudo-fudo-miseisen; mkdir -p "$DIR"
get() { curl -fsS --retry 5 --retry-all-errors --retry-delay 3 --max-time 60 -H 'Cache-Control: no-cache' "$LIVE/$1"; }
REC="deployed-sha256.txt deployed-note.txt stage43/deployed-sha256.txt stage43/deployed-note.txt stage44/deployed-sha256.txt stage44/deployed-note.txt stage45/deployed-sha256.txt stage45/deployed-note.txt stage46/deployed-sha256.txt stage46/deployed-note.txt stage46b/deployed-sha256.txt stage46b/deployed-note.txt stage46c/deployed-sha256.txt stage46c/deployed-note.txt stage46d/deployed-sha256.txt stage46d/deployed-note.txt"
if [ "$MODE" = before ]; then
  get stage46d/deployed-sha256.txt > "$DIR/record_live.txt"
  : > "$DIR/before.txt"; while read -r h f; do f=${f#./}; echo "$(get "$f" | sha256sum | cut -d' ' -f1)  $f" >> "$DIR/before.txt"; done < "$DIR/record_live.txt"
  for f in $REC; do echo "$(get "$f" | sha256sum | cut -d' ' -f1)  $f" >> "$DIR/before.txt"; done
  bad=$(paste -d' ' <(awk '{print $1}' "$DIR/record_live.txt") <(head -n "$(wc -l < "$DIR/record_live.txt")" "$DIR/before.txt" | awk '{print $1}') | awk '$1 != $2' | wc -l)
  echo "before: $(wc -l < "$DIR/before.txt") files recorded; live vs its own record: $bad different"; test "$bad" -eq 0; exit 0
fi
test "$MODE" = after; test -s "$DIR/before.txt"
bad=0; while read -r h f; do n=$(get "$f" | sha256sum | cut -d' ' -f1) || n=none; [ "$n" = "$h" ] || { echo "::error::changed by the publication: $f"; bad=$((bad+1)); }; done < "$DIR/before.txt"
echo "Stage 41 + /stage42/ – /stage46/ + /stage46b/ + /stage46c/ + /stage46d/ (and their records): $(wc -l < "$DIR/before.txt") files, $bad changed"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "$LIVE/stage47/"); echo "/stage47/ answers $code"; [ "$code" = 200 ] || bad=$((bad+1))
get stage47/deployed-sha256.txt > "$DIR/record47.txt"; n47=0; while read -r h f; do f=${f#./}; n=$(get "$f" | sha256sum | cut -d' ' -f1) || n=none; [ "$n" = "$h" ] || { echo "::error::live differs from the Stage 47 record: $f"; bad=$((bad+1)); }; n47=$((n47+1)); done < "$DIR/record47.txt"
echo "whole site vs /stage47/deployed-sha256.txt: $n47 files"; echo "problems: $bad"; test "$bad" -eq 0
