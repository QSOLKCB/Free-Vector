# Working on Free-Vector

Keep the game easy to start and the rules easy to inspect. Read [the roadmap](ROADMAP.md) before extending the scope. Trent approved FV-001. FV-002 requires its own owner review.

- Preserve Apache-2.0, all third-party notices and original work. Keep reference material out of the distribution.
- Maintain a static, offline-first game. Use browser modules, local WebGL 2, Web Audio, Bun tests and small Python utilities. Prefer uv for Python commands. Keep browser automation separate from runtime code.
- Keep simulation, input and presentation separate. Record rule changes with regression tests. Prove changes to speed, caches and resource reuse against the same tick inputs and seed.
- Check the vendor lock before building. New imports need an origin, exact version, licence, digest and offline verification path.
- Run the [local checks](GETTING_STARTED.md) including real browser tests of the exact ZIP. Preserve failures or unavailable measurements as such. Refresh the screenshots and receipts after a runtime change.
- Use a feature branch, read-only CI permissions and organisation-approved actions pinned to full commits. Do not persist checkout credentials. Review the GitHub rules visible to your account.
- Keep milestone decisions with the owner. Record the exact head, tree, package hash and scope of the owner's decision. Do not merge, tag or publish a release without authorisation.
