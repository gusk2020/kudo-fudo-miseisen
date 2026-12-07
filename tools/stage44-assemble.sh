#!/usr/bin/env bash
# Stage 44 trial (prepared, NOT run): assemble ONE site from four builds and refuse unless EVERY file live now (Stage 41 root, /stage42/, /stage43/) is reproduced byte for byte.
# usage: tools/stage44-assemble.sh <stage41 dist> <stage42 dist> <stage43 dist> <stage44 dist> <out dir>
#  - the live site's whole-site record is /stage43/deployed-sha256.txt (written by the Stage 43 publication: 39 files); the live site is first checked against it (read-only GET);
#  - nothing outside /stage44/ may be added or changed (the root and /stage43/ record files are kept as they are live); the Stage 44 bundle carries stage44trial names and no bare ones.
set -euo pipefail
S41=$1; S42=$2; S43=$3; S44=$4; OUT=$5; LIVE=https://gusk2020.github.io/kudo-fudo-miseisen
rm -rf "$OUT"; mkdir -p "$OUT/stage42" "$OUT/stage43" "$OUT/stage44"; tmp=$(mktemp -d)
curl -fsS --max-time 60 -o "$tmp/live.txt" "$LIVE/stage43/deployed-sha256.txt"
for f in deployed-sha256.txt deployed-note.txt stage43/deployed-sha256.txt stage43/deployed-note.txt; do mkdir -p "$tmp/rec/$(dirname "$f")"; curl -fsS --max-time 60 -o "$tmp/rec/$f" "$LIVE/$f"; done
bad=0; n=0; while read -r h f; do f=${f#./}; l=$(curl -fsS --max-time 60 "$LIVE/$f" | sha256sum | cut -d' ' -f1) || l=none; n=$((n+1)); [ "$l" = "$h" ] || { echo "::error::live differs from its record: $f"; bad=$((bad+1)); }; done < "$tmp/live.txt"
echo "live vs its record: $n files, $bad different"; test "$bad" -eq 0
cp -a "$S41/." "$OUT/"; cp -a "$S42/." "$OUT/stage42/"; cp -a "$S43/." "$OUT/stage43/"; cp -a "$S44/." "$OUT/stage44/"
for f in deployed-sha256.txt deployed-note.txt stage43/deployed-sha256.txt stage43/deployed-note.txt; do cp "$tmp/rec/$f" "$OUT/$f"; done
bad=0; while read -r h f; do m=$(sha256sum "$OUT/${f#./}" 2>/dev/null | cut -d' ' -f1) || m=none; [ "$m" = "$h" ] || { echo "::error::rebuilt file differs from live: $f"; bad=$((bad+1)); }; done < "$tmp/live.txt"
expected=$( (sed 's|^[0-9a-f]*  \./||' "$tmp/live.txt"; printf '%s\n' deployed-sha256.txt deployed-note.txt stage43/deployed-sha256.txt stage43/deployed-note.txt) | sort -u)
actual=$(cd "$OUT" && find . -type f -not -path './stage44/*' | sed 's|^\./||' | sort)
if [ "$expected" != "$actual" ]; then echo "::error::files outside /stage44/ differ from the live list"; diff <(echo "$expected") <(echo "$actual") || true; bad=$((bad+1)); fi
echo "Stage 41 + /stage42/ + /stage43/ vs live: $bad problems"; test "$bad" -eq 0
if grep -q '/kudo-fudo-miseisen/stage44/' "$OUT/index.html" "$OUT/stage42/index.html" "$OUT/stage43/index.html"; then echo "::error::an older index.html refers to /stage44/"; exit 1; fi
grep -q '/kudo-fudo-miseisen/stage44/' "$OUT/stage44/index.html"; grep -rlq 'stage44trial' "$OUT/stage44/assets/" || { echo "::error::Stage 44 storage names missing"; exit 1; }
if grep -rEq 'localStorage\.(get|set|remove)Item\("kfm' "$OUT/stage44/assets"; then echo "::error::a bare storage key in Stage 44"; exit 1; fi
if grep -rEq 'indexedDB\.open\("kfm-stage1"' "$OUT/stage44/assets"; then echo "::error::the real game's database name in Stage 44"; exit 1; fi
(cd "$OUT" && find . -type f -not -name 'deployed-*.txt' -print0 | sort -z | xargs -0 sha256sum) > "$OUT/stage44/deployed-sha256.txt"
echo "Stage 44 trial source: ${STAGE44_SHA:-unknown}; Stage 43: f53218bf5ee8dbf3b2fb399f0e7fee231ed6465e; Stage 42: 2fc9922dc4297238efa32f79dce4247aeedae466; Stage 41 root: 9e0a8c805f29af18e8cf018254832d79573aa5c7" > "$OUT/stage44/deployed-note.txt"
echo "assembled OK: $(cd "$OUT" && find . -type f | wc -l) files"
