#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Historical verification runs with the actual archived reader and its source.
set -euo pipefail
base=93c2b8939e3be42958e03889e1b2180c3753c623
git diff --exit-code "$base" HEAD -- evidence
root=$(realpath -m "$1")
git worktree add --detach "$root" "$base"
trap 'git worktree remove "$root"' EXIT
(
  cd "$root"
  python3 scripts/package_offline.py
  python3 scripts/qualify_enterprise.py dist/*.zip | cmp - evidence/fv-012/qualification.json
  python3 scripts/qualify_enterprise.py dist/*.zip --reproduce dist/FV-012-Reproduction.json
  python3 scripts/verify_evidence.py dist/*.zip --extended --receipt dist/FV-012-Review.json
)
