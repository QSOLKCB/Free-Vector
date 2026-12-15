#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Full local receipt. Use a clean, non-shallow checkout and a new output path.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if (( $# > 1 )); then echo "Usage: bash scripts/merchant-regression.sh [NEW_DIRECTORY]" >&2; exit 2; fi
test -z "$(git status --porcelain)"
test "$(git rev-parse --is-shallow-repository)" = false
test "$(bun --version)" = 1.4.5
head=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
baseline=2c226188683303fa7d86080ca02f98daf197af2c
merged=e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af
test "$(git rev-parse "$merged^2")" = "$baseline"
test "$(git rev-parse "$baseline^{tree}")" = da6140f86050fb8b841da8fa79d35d38532e934a
test "$(git rev-parse "$merged^{tree}")" = "$(git rev-parse "$baseline^{tree}")"
git merge-base --is-ancestor "$merged" "$head"
git diff --check "$baseline" "$head"
git diff --exit-code "$baseline" "$head" -- evidence ':!evidence/fv-011'

game=Free-Vector-v1.1.0-Offline.zip
ev="$PWD/evidence/fv-011"
zip_sha=$(cut -d' ' -f1 "$ev/$game.sha256")
out=$(realpath -m -- "${1:-dist/merchant-review}")
case "$out/" in
  "$PWD"/dist/*) ;;
  "$PWD"/*) echo "Use dist/ or a directory outside this checkout" >&2; exit 2 ;;
esac
mkdir -p -- "$(dirname "$out")"
mkdir -- "$out"
py=(uv run --no-project python -B)
stamp() { printf 'FV-011 %s %s %s %s\n' "$head" "$tree" "$zip_sha" "$1"; }
{
  stamp versions
  bun --version
  uv --version
  "${py[@]}" --version
  git --version
} 2>&1 | tee "$out/versions.log"
(
  stamp rebuild
  "${py[@]}" scripts/verify_vendor.py
  "${py[@]}" scripts/generation_history.py > "$out/history.json"
  cmp "$out/history.json" evidence/fv-010/history.json
  "${py[@]}" scripts/generation_history.py --git > "$out/history-git.json"
  "${py[@]}" scripts/package_offline.py --output "$out"
  "${py[@]}" scripts/package_offline.py --verify "$out/$game"
  (cd "$out" && sha256sum -c "$ev/$game.sha256" && sha256sum -c "$game.sha256")
  "${py[@]}" scripts/release_audit.py "$out/$game" > "$out/audit.json"
  cmp "$out/audit.json" "$ev/audit.json"
  "${py[@]}" scripts/qualify_merchant.py "$out/$game" > "$out/qualification.json"
  cmp "$out/qualification.json" "$ev/qualification.json"
  "${py[@]}" scripts/qualify_merchant.py "$out/$game" --reproduce "$out/FV-011-Reproduction.json"
  echo "PASS  Git history, audit and clean archive $zip_sha"
) 2>&1 | tee "$out/rebuild.log"
(
  stamp reference
  bun src/replay.js > "$out/replay.json"
  cmp "$out/replay.json" evidence/replay.json
  echo "PASS  Original replay matched"
  bun scripts/release-professions.js > "$out/professions.json"
  cmp "$out/professions.json" evidence/fv-010/professions.json
  echo "PASS  Independent career reports matched"
  bun scripts/merchant-voyage.js --pilot > "$out/Meridian-review-pilot.json"
  (cd "$out" && echo 'd79bb6b23e76670dfdd6f4e11798514c70040ffc3f2e3a1b8c647865415148b8  Meridian-review-pilot.json' | sha256sum -c -)
) 2>&1 | tee "$out/reference.log"
stamp bun > "$out/bun.log"
if ! bun test >> "$out/bun.log" 2>&1; then tail -40 "$out/bun.log"; exit 1; fi
tail -6 "$out/bun.log"
stamp python > "$out/python.log"
if ! "${py[@]}" -m unittest discover -v -s tests -p 'test_*.py' >> "$out/python.log" 2>&1; then
  tail -40 "$out/python.log"
  exit 1
fi
tail -6 "$out/python.log"
(
  stamp extended
  "${py[@]}" scripts/verify_evidence.py "$out/$game" --extended --receipt "$out/FV-011-Review.json"
) 2>&1 | tee "$out/extended.log"
test -z "$(git status --porcelain)"
test "$(git rev-parse HEAD)" = "$head"
(cd "$out" && sha256sum "$game" "$game.sha256" FV-011-Review.json FV-011-Reproduction.json \
  Meridian-review-pilot.json history-git.json history.json professions.json replay.json \
  audit.json qualification.json *.log > LOCAL-SHA256SUMS && sha256sum -c LOCAL-SHA256SUMS)
echo "Local evidence in $out. Add the completed FV-011-Hosted.json before assembling the review."
printf 'uv run --no-project python scripts/review_merchant.py assemble %q\n' "$out"
