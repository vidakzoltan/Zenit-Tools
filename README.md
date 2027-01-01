# Zenit-Tools

Zenit Webapp Tools – application-independent, versioned shared components for web applications.

Read the proposed [STANDARD-FIRST policy](docs/standards/STANDARD-POLICY.md), [bilingual standard catalog](docs/standards/STANDARD-CATALOG.md), [registry](json/standards/registry.json) and [release contract](docs/release-contract.md).

Five experimental releases are available. Pin the version, source commit and digest of the package you use.

| Package | Version | Requirements | Verified files |
| --- | --- | --- | --- |
| [STD-001 · Bootstrap](docs/standards/STD-001/README.md) | `0.1.0-rc.1` | PHP 7.1+ | [3 files](review/bootstrap/manifest.tsv) |
| [STD-002 · Database](docs/standards/STD-002/README.md) | `0.2.0-rc.1` | PHP 8.2+, PDO and the appropriate driver | [7 files](review/database/manifest.tsv) |
| [STD-003 · Configuration](docs/standards/STD-003/README.md) | `0.1.0-rc.1` | PHP 7.1+ | [3 files](review/configuration/manifest.tsv) |
| [STD-004 · Authentication](docs/standards/STD-004/README.md) | `0.1.0-rc.1` | PHP 7.1+ | [3 files](review/authentication/manifest.tsv) |
| [STD-005 · Session](docs/standards/STD-005/README.md) | `0.1.0-rc.1` | PHP 7.1+, ext-session | [3 files](review/session/manifest.tsv) |

The [current distribution](release/manifest.tsv) contains STD-005. The other 27 standards remain candidates.

The [review packet](review/README.md) lists exact candidate bytes, pre-release versions and dependencies. [Source coverage](docs/standards/SOURCE-STATUS.md) separates design entries from implemented candidates.

## Source layout

- [packages/](packages/README.md) lists the individual packages and their source directories.
- [assets/](assets/README.md): reviewed reusable static assets.
- [Repository layout](docs/architecture/repository-layout.md): naming rules, directory responsibilities and illustrative package structure.
- [STD-010](docs/standards/STD-010/README.md): public package format and local storage engine design.
- [Backend contract map](docs/architecture/non-ui-contracts.hu.md): application-neutral operations and boundaries, including the `.zkny` engine.
- [STD-001](docs/standards/STD-001/README.md): PHP startup preflight.
- [STD-006](docs/standards/STD-006/README.md) checks explicit role grants for actions on resources. This PHP package is a candidate.
- [STD-002](docs/standards/STD-002/README.md), [STD-007](docs/standards/STD-007/README.md) and [STD-011](docs/standards/STD-011/README.md): initial PHP database, request security and mutation receipt contracts.
- [STD-008](docs/standards/STD-008/README.md): provider-neutral PHP license entitlement gate.
- [STD-009](docs/standards/STD-009/README.md): PHP JSON error and diagnostic contract, plus a browser-side JSON response helper.
- [STD-032](docs/standards/STD-032/README.md) contains the chart standard and renderer contract.
- [Boost Software License 1.0](LICENSE) (SPDX `BSL-1.0`) covers the project’s own source and accompanying documentation. See [license scope and redistribution](docs/licensing/README.md).

Run `python3 -m unittest discover -s tests -v`, `node --test packages/local-storage-engine/tests/*.test.js` and `python3 tools/release_manifest.py verify` for baseline checks. The PHP candidate contract tests for database, security and audit receipts run in CI. These do not replace licensing, security or full release review.

Development is tracked in #1; the local storage engine in #2 and the chart and diagram engine in #6.

## Deployment

The root `.cpanel.yml` uses the standard `deployment.tasks` convention. The generic `DEPLOYPATH` points to the common webapps directory; `zenit-tools-release` is the fixed task dispatched by the managed merge-deployment worker. It is not a standalone shell command. The worker validates the descriptor and deploys only approved manifest-listed artifacts. Manual task execution and commit-only deployment are not supported. No account-specific paths, credentials or private deployment scripts are published. This is an optional hosting integration, not a package runtime dependency.
