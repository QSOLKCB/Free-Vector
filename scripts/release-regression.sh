#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Run in a clean, full clone with the reviewed local tools. Never overwrite a receipt.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
test -z "$(git status --porcelain)"
test "$(bun --version)" = 1.4.5
head=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
game=Free-Vector-v1.0.0-Offline.zip
zip_sha=$(cut -d' ' -f1 "evidence/fv-010/$game.sha256")
baseline=abf92a86c5c7c47817291d512cdc473445f75891
measured=0d7e450c41de560b8fa43332f33d7f508ad024f8
git diff --check "$baseline"
git diff --exit-code "$baseline" -- evidence ':!evidence/fv-010'
git diff --exit-code "$measured" -- src vendor index.html style.css package.json scripts/package_offline.py scripts/verify_vendor.py LICENSE OFFLINE-GAMES-NOTICE.txt
out=dist/generation-I
mkdir -p dist
mkdir "$out"
py=(uv run --no-project python)
stamp() { printf 'FV-010 %s %s %s %s\n' "$head" "$tree" "$zip_sha" "$1"; }
{
  stamp versions
  bun --version
  uv --version
  "${py[@]}" --version
  git --version
} > "$out/versions.log" 2>&1
cat "$out/versions.log"
(
  stamp rebuild
  "${py[@]}" scripts/verify_vendor.py
  "${py[@]}" scripts/generation_history.py > "$out/history.json"
  cmp "$out/history.json" evidence/fv-010/history.json
  "${py[@]}" scripts/generation_history.py --git > "$out/history-git.json"
  "${py[@]}" scripts/package_offline.py --output "$out"
  "${py[@]}" scripts/package_offline.py --verify "$out/$game"
  (cd "$out" && sha256sum -c "../../evidence/fv-010/$game.sha256" && sha256sum -c "$game.sha256")
  "${py[@]}" scripts/release_audit.py "$out/$game" > "$out/audit.json"
  cmp "$out/audit.json" evidence/fv-010/audit.json
  "${py[@]}" scripts/qualify_release.py "$out/$game" > "$out/qualification.json"
  cmp "$out/qualification.json" evidence/fv-010/qualification.json
  "${py[@]}" scripts/qualify_release.py "$out/$game" --reproduce "$out/FV-010-Reproduction.json"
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
  "${py[@]}" scripts/verify_evidence.py "$out/$game" --extended --receipt "$out/FV-010-Review.json"
) 2>&1 | tee "$out/extended.log"
test -z "$(git status --porcelain)"
test "$(git rev-parse HEAD)" = "$head"
sha256sum "$out/$game" "$out"/FV-010-*.json
