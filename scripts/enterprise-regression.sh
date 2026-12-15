#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Full local receipt. Use a clean, non-shallow checkout and a new output path.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if (( $# > 1 )); then echo "Usage: bash scripts/enterprise-regression.sh [NEW_DIRECTORY]" >&2; exit 2; fi
test -z "$(git status --porcelain)"
test "$(git rev-parse --is-shallow-repository)" = false
test "$(bun --version)" = 1.4.5
head=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
baseline=2617af28484f8a6a73a80a2b8b9ed545a4e366e3
merged=189d292dbcdfa6ad4ada344ce2bdf38f63e74d97
test "$(git rev-parse "$merged^2")" = "$baseline"
test "$(git rev-parse "$merged^1")" = e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af
test "$(git rev-parse "$baseline^{tree}")" = 30921f11210af6b6bb630f29c49df51186254a66
test "$(git rev-parse "$merged^{tree}")" = "$(git rev-parse "$baseline^{tree}")"
git merge-base --is-ancestor "$merged" "$head"
git diff --check "$baseline" "$head"
git diff --exit-code "$baseline" "$head" -- evidence ':!evidence/fv-012'

game=Free-Vector-v1.2.0-Offline.zip
ev="$PWD/evidence/fv-012"
zip_sha=$(cut -d' ' -f1 "$ev/$game.sha256")
out=$(realpath -m -- "${1:-dist/enterprise-review}")
case "$out/" in
  "$PWD"/dist/*) ;;
  "$PWD"/*) echo "Use dist/ or a directory outside this checkout" >&2; exit 2 ;;
esac
mkdir -p -- "$(dirname "$out")"
mkdir -- "$out"
py=(uv run --no-project python -B)
stamp() { printf 'FV-012 %s %s %s %s\n' "$head" "$tree" "$zip_sha" "$1"; }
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
  "${py[@]}" scripts/qualify_enterprise.py "$out/$game" > "$out/qualification.json"
  cmp "$out/qualification.json" "$ev/qualification.json"
  "${py[@]}" scripts/qualify_enterprise.py "$out/$game" --reproduce "$out/FV-012-Reproduction.json"
  echo "PASS  Git history, audit and clean archive $zip_sha"
) 2>&1 | tee "$out/rebuild.log"
(
  stamp reference
  bun scripts/enterprise-voyage.js > "$out/enterprise-voyage.json"
  cmp "$out/enterprise-voyage.json" "$ev/enterprise-voyage.json"
  echo "PASS  Industrial voyage matched"
  bun src/replay.js > "$out/replay.json"
  cmp "$out/replay.json" evidence/replay.json
  echo "PASS  Original replay matched"
  bun scripts/release-professions.js > "$out/professions.json"
  cmp "$out/professions.json" evidence/fv-010/professions.json
  echo "PASS  Independent career reports matched"
  bun scripts/enterprise-voyage.js --pilot > "$out/Enterprise-review-pilot.json"
  (cd "$out" && echo 'cd9875e9598b74036d10b7c931c41e5658373f4cf0b8a22ed6cda5f47605fa8b  Enterprise-review-pilot.json' | sha256sum -c -)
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
  "${py[@]}" scripts/verify_evidence.py "$out/$game" --extended --receipt "$out/FV-012-Review.json"
) 2>&1 | tee "$out/extended.log"
test -z "$(git status --porcelain)"
test "$(git rev-parse HEAD)" = "$head"
(cd "$out" && sha256sum "$game" "$game.sha256" FV-012-Review.json FV-012-Reproduction.json \
  Enterprise-review-pilot.json history-git.json history.json professions.json replay.json \
  audit.json qualification.json enterprise-voyage.json *.log > LOCAL-SHA256SUMS && sha256sum -c LOCAL-SHA256SUMS)
echo "Local evidence in $out. Hosted jobs, physical controls and owner review are separate."
