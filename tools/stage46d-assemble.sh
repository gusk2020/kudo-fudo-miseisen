#!/usr/bin/env bash
# Stage 46d trial: assemble ONE site from nine builds and refuse unless EVERY file live now (Stage 41 root, /stage42/–/stage46/, /stage46b/, /stage46c/) is reproduced byte for byte.
# usage: tools/stage46d-assemble.sh <stage41 dist> <stage42 dist> <stage43 dist> <stage44 dist> <stage45 dist> <stage46 dist> <stage46b dist> <stage46c dist> <stage46d dist> <out dir>
#  - the live site's whole-site record is /stage46c/deployed-sha256.txt (written by the Stage 46b publication); the live site is first checked against it (read-only GET);
#  - nothing outside /stage46d/ may be added or changed (the record files are kept as they are live); the Stage 46d bundle carries stage46dtrial names and no bare or older ones.
set -euo pipefail
S41=$1; S42=$2; S43=$3; S44=$4; S45=$5; S46=$6; S46B=$7; S46C=$8; S46D=$9; OUT=${10}; LIVE=https://gusk2020.github.io/kudo-fudo-miseisen
REC="deployed-sha256.txt deployed-note.txt stage43/deployed-sha256.txt stage43/deployed-note.txt stage44/deployed-sha256.txt stage44/deployed-note.txt stage45/deployed-sha256.txt stage45/deployed-note.txt stage46/deployed-sha256.txt stage46/deployed-note.txt stage46b/deployed-sha256.txt stage46b/deployed-note.txt stage46c/deployed-sha256.txt stage46c/deployed-note.txt"
rm -rf "$OUT"; mkdir -p "$OUT/stage42" "$OUT/stage43" "$OUT/stage44" "$OUT/stage45" "$OUT/stage46" "$OUT/stage46b" "$OUT/stage46c" "$OUT/stage46d"; tmp=$(mktemp -d)
curl -fsS --max-time 60 -o "$tmp/live.txt" "$LIVE/stage46c/deployed-sha256.txt"
for f in $REC; do mkdir -p "$tmp/rec/$(dirname "$f")"; curl -fsS --max-time 60 -o "$tmp/rec/$f" "$LIVE/$f"; done
bad=0; n=0; while read -r h f; do f=${f#./}; l=$(curl -fsS --max-time 60 "$LIVE/$f" | sha256sum | cut -d' ' -f1) || l=none; n=$((n+1)); [ "$l" = "$h" ] || { echo "::error::live differs from its record: $f"; bad=$((bad+1)); }; done < "$tmp/live.txt"
echo "live vs its record: $n files, $bad different"; test "$bad" -eq 0
cp -a "$S41/." "$OUT/"; cp -a "$S42/." "$OUT/stage42/"; cp -a "$S43/." "$OUT/stage43/"; cp -a "$S44/." "$OUT/stage44/"; cp -a "$S45/." "$OUT/stage45/"; cp -a "$S46/." "$OUT/stage46/"; cp -a "$S46B/." "$OUT/stage46b/"; cp -a "$S46C/." "$OUT/stage46c/"; cp -a "$S46D/." "$OUT/stage46d/"
for f in $REC; do cp "$tmp/rec/$f" "$OUT/$f"; done
bad=0; while read -r h f; do m=$(sha256sum "$OUT/${f#./}" 2>/dev/null | cut -d' ' -f1) || m=none; [ "$m" = "$h" ] || { echo "::error::rebuilt file differs from live: $f"; bad=$((bad+1)); }; done < "$tmp/live.txt"
expected=$( (sed 's|^[0-9a-f]*  \./||' "$tmp/live.txt"; printf '%s\n' $REC) | sort -u)
actual=$(cd "$OUT" && find . -type f -not -path './stage46d/*' | sed 's|^\./||' | sort)
if [ "$expected" != "$actual" ]; then echo "::error::files outside /stage46d/ differ from the live list"; diff <(echo "$expected") <(echo "$actual") || true; bad=$((bad+1)); fi
echo "Stage 41 + /stage42/ – /stage46/ + /stage46b/ vs live: $bad problems"; test "$bad" -eq 0
if grep -q '/kudo-fudo-miseisen/stage46d/' "$OUT/index.html" "$OUT/stage42/index.html" "$OUT/stage43/index.html" "$OUT/stage44/index.html" "$OUT/stage45/index.html" "$OUT/stage46/index.html" "$OUT/stage46b/index.html" "$OUT/stage46c/index.html"; then echo "::error::an older index.html refers to /stage46d/"; exit 1; fi
grep -q '/kudo-fudo-miseisen/stage46d/' "$OUT/stage46d/index.html"; grep -rlq 'stage46dtrial' "$OUT/stage46d/assets/" || { echo "::error::Stage 46d storage names missing"; exit 1; }
if grep -rEq 'localStorage\.(get|set|remove)Item\("kfm' "$OUT/stage46d/assets"; then echo "::error::a bare storage key in Stage 46d"; exit 1; fi
if grep -rEq 'indexedDB\.open\("kfm-stage1"' "$OUT/stage46d/assets"; then echo "::error::the real game's database name in Stage 46d"; exit 1; fi
if grep -rlqE 'stage4[2-6]trial|stage46[bc]trial' "$OUT/stage46d/assets/"; then echo "::error::Stage 46d would share an older trial's storage"; exit 1; fi
(cd "$OUT" && find . -type f -not -name 'deployed-*.txt' -print0 | sort -z | xargs -0 sha256sum) > "$OUT/stage46d/deployed-sha256.txt"
echo "Stage 46d trial source: ${STAGE46D_SHA:-unknown}; Stage 46c: cdd1fe6f752580799670d319797066ed6dbf600c; Stage 46b: 84323bdece98f41575be0eb4526ab5b22fcb132a; Stage 46: 39b7b73bbce368b57c9a9113485cea07019df9f4; Stage 45: a7249759f6441247d08d244f832883d3488c56b9; Stage 44: 4043f2850387553dae6d593cc9d51f001b9ad8d4; Stage 43: f53218bf5ee8dbf3b2fb399f0e7fee231ed6465e; Stage 42: 2fc9922dc4297238efa32f79dce4247aeedae466; Stage 41 root: 9e0a8c805f29af18e8cf018254832d79573aa5c7" > "$OUT/stage46d/deployed-note.txt"
echo "assembled OK: $(cd "$OUT" && find . -type f | wc -l) files"
