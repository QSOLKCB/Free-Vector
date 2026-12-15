# Working on Free-Vector

Keep the game easy to start and the rules easy to inspect. Read [the roadmap](ROADMAP.md) before extending the scope. Trent approved FV-001, FV-002 and FV-003. Preserve the owner-approved 120 Hz handling contract. The [FV-004 baseline](evidence/fv-004b/baseline.json) is accepted for FV-004B. Keep Classic Atmospheric separately selectable. Trent approved the [exact FV-004B baseline](evidence/fv-005/baseline.json) for FV-005. Trent approved the [exact FV-005 candidate](evidence/fv-005b/baseline.json) for progression. Trent accepted [Independent Pilot with seven skies](evidence/fv-005c/baseline.json) for FV-005C. Trent approved [The Universal Pilot](evidence/fv-005d/baseline.json) for FV-005D. Trent approved [The Shipyard](evidence/fv-006/baseline.json) for FV-006. Trent approved [Alien Horizons](evidence/fv-006a/baseline.json) for FV-006A. Trent approved [Ascension](evidence/fv-006b/baseline.json) for FV-006B. Trent accepted [The Orbital Network](evidence/fv-006c/baseline.json) for FV-006C. Trent approved [The Capital Fleet](evidence/fv-006d/baseline.json) for implementation of FV-006D only. The Prospector requires its own exact-candidate review. Update [the checkpoint record](docs/PROSPECTOR-CHECKPOINTS.md) when resuming. Keep the canonical v1 reader and original catalogue intact. Version new settlement rules and test old and new receipts. Keep hardware qualification separate from synthetic input comparisons. Treat flight, port settlement and persistence as separate contracts. Keep donors read-only and preserve their source notices.

- Preserve Apache-2.0, all third-party notices and original work. Keep reference material out of the distribution.
- Maintain a static, offline-first game. Use browser modules, local WebGL 2, Web Audio, Bun tests and small Python utilities. Prefer uv for Python commands. Keep browser automation separate from runtime code.
- Keep simulation, input and presentation separate. Record rule changes with regression tests. Prove changes to speed, caches and resource reuse against the same tick inputs and seed.
- Check the vendor lock before building. New imports need an origin, exact version, licence, digest and offline verification path.
- Run the [local checks](GETTING_STARTED.md) including real browser tests of the exact ZIP. Preserve failures or unavailable measurements as such. Refresh the screenshots and receipts after a runtime change.
- Use a feature branch and organisation-approved actions pinned to full commits. All CI, pull request, build and test jobs must have read-only repository permissions. Do not persist checkout credentials. Review the GitHub rules visible to your account.
- Keep milestone decisions with the owner. Record the exact head, tree, package hash and scope of the owner's decision. Do not merge, tag or publish a release without authorisation.

## Authorised GitHub Pages deployment

The owner authorises one publication exception to the read-only rule. Only the `deploy` job in `.github/workflows/pages.yml` may request `pages: write` to publish the verified site and `id-token: write` for GitHub's deployment identity. These permissions must stay at job scope.

- Require a push to `main` or a manual dispatch from `refs/heads/main`, a successful read-only build in the same run and the protected `github-pages` environment restricted to `main`.
- Deploy only the verified Pages artifact through the pinned GitHub deployment action. Never check out or execute repository code in this job.
- Never grant these permissions to pull requests, builds or tests. Leave all other deployment permissions unset. This exception grants no permission to merge, tag or create releases.
