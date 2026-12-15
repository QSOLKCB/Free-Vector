#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Called with bash from a clean, exact checkout. No service or elevated rights.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [ "$#" != 1 ]; then echo "Usage: bash scripts/qualify-workstation.sh NEW_OUTPUT_DIRECTORY" >&2; exit 2; fi
candidate=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
baseline=76b28a68b0c6bb62738dfc26a977b7717ff7b161
test -z "$(git status --porcelain)" || { echo "Use a clean checkout" >&2; exit 2; }
test "$(git rev-parse "$baseline^{tree}")" = 5c2c3716eab14a6c41c7c22cfc60788336797c58
test "$(bun --version)" = 1.4.5 || { echo "Use the reviewed Bun 1.4.5 build" >&2; exit 2; }
browser=${CHROME:-$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)}
test -x "$browser" || { echo "Set CHROME to a desktop Chromium executable" >&2; exit 2; }
model=${GPU_NAME:-RTX 5060 Ti}
out=$(realpath -m -- "$1")
case "$out/" in "$PWD"/dist/*) ;; "$PWD"/*) echo "Use a new directory outside the checkout or under dist/" >&2; exit 2;; esac
mkdir -- "$out"
py=(uv run --no-project python)
pilot=(uv run --no-project --with playwright==1.62.0 python)
echo "INCOMPLETE" > "$out/STATUS"
printf '%s %s\n' "$candidate" "$tree" | tee "$out/source.txt"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
archive=Free-Vector-v1.0.0-Offline.zip
game="$out/$archive"
base="$tmp/dist/Free-Vector-v0.9.0-Offline.zip"
(
  "${py[@]}" scripts/verify_vendor.py
  bun test
  bun src/replay.js | cmp - evidence/replay.json
  "${py[@]}" -m unittest discover -s tests -p 'test_*.py'
  "${py[@]}" scripts/package_offline.py --output "$out"
  "${py[@]}" scripts/package_offline.py --verify "$game"
  cmp "evidence/fv-010/$archive.sha256" "$game.sha256"
  (cd "$out" && sha256sum -c "$archive.sha256")
  "${py[@]}" scripts/qualify_release.py "$game" --reproduce "$out/FV-010-Reproduction.json"
  "${py[@]}" scripts/verify_evidence.py "$game" --extended --receipt "$out/FV-010-Review.json"
  git archive "$baseline" -- src vendor/three scripts/package_offline.py scripts/verify_vendor.py \
    package.json index.html style.css LICENSE OFFLINE-GAMES-NOTICE.txt | tar -xf - -C "$tmp"
  (cd "$tmp" && "${py[@]}" scripts/package_offline.py)
  printf '8c31ae5ffaa435d0aee188bea00bb603fadcba733eeb6dcb3267345fa071ac05  %s\n' "$base" | sha256sum -c -
  "${pilot[@]}" scripts/smoke_observatory.py "$game" --out "$out/smoke" --chromium "$browser"
  "${pilot[@]}" scripts/smoke_observatory_voyage.py "$game" --out "$out/voyage.json" --chromium "$browser"
  test "$(git rev-parse HEAD)" = "$candidate"
  test -z "$(git status --porcelain)"
  "${pilot[@]}" scripts/observatory.py run "$game" --out "$out/measurements" \
    --chromium "$browser" --mode dedicated --expect-gpu "$model" --baseline "$base" --suite full
  "${py[@]}" scripts/verify_workstation.py "$out/measurements" --zip "$game" \
    --expect-gpu "$model" --out "$out/FV-010-Workstation.json"
  (cd "$out/measurements" && sha256sum -c SHA256SUMS)
  test "$(git rev-parse HEAD)" = "$candidate"
  test -z "$(git status --porcelain)"
) 2>&1 | tee "$out/qualification.log"
(
  cd "$out"
  # Publish COMPLETE only with a fully verified manifest. An interrupted
  # checksum pass must still leave the original INCOMPLETE marker.
  printf '%s\n' 'COMPLETE · Inspect each performance verdict and tail latency separately' > STATUS.new
  find . -type f ! -path ./SHA256SUMS ! -path ./STATUS ! -path ./STATUS.new -print0 | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS
  sha256sum -c SHA256SUMS
  printf '%s  ./STATUS\n' "$(sha256sum STATUS.new | cut -d' ' -f1)" >> SHA256SUMS
  mv STATUS.new STATUS
  sha256sum -c SHA256SUMS --quiet
  sha256sum SHA256SUMS
)
echo "Keep the complete folder. Return source.txt, STATUS, SHA256SUMS, qualification.log, receipts and measurements/."
