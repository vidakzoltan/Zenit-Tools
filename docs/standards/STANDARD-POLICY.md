# STANDARD-FIRST policy (proposed v1)

Before implementing an operation, inspect the registry by purpose, alias and compatibility. A compatible released standard must be reused. Candidate entries are not available packages. If no compatible standard exists, propose a common extension or a separately approved application-specific exception. Report an unavailable registry as a blocker.

A candidate becomes experimental or stable only after its owner, package, entry point, versioned contract, compatibility, documentation, tests, and publication review are established. Stable requires independent consumer validation. Never invent package paths, implementations, or consumer adoption.

Each application owns its business adapter, data, schema and migration decisions. Use explicit dependencies and pinned release identities, with regression and compatibility evidence. Do not copy private source history, internal infrastructure, credentials or real data. Only audited code and synthetic tests are suitable for publication.

Document exceptions with owner, reason, operation, scope, expiry date, and replacement issue. PR review must verify registry lookup, standard IDs or justified exception/N/A, test evidence, impact on consumers, and publication eligibility. A missing license decision blocks release, not standards design. The initial 31 entries in registry.json are candidates, not promises of implementation.

See [release contract](../release-contract.md).
