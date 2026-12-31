# Zenit-Tools release contract (proposed v1)

## Package boundaries

- `packages/`: application-independent PHP and JS/TS/WASM packages.
- `assets/`: distributable common UI resources.
- `json/`: public registries and schemas.
- Documentation, source/build tooling and tests are not runtime deployment inputs unless explicitly included as an allowed runtime artifact.

## Distribution manifest

A release candidate contains `release/manifest.tsv` (ASCII-compatible UTF-8, no BOM). Despite the filename, each line follows the GNU `sha256sum` text convention: 64 lowercase hexadecimal SHA-256 characters, two ASCII spaces, then a repository-relative path. No header, blank lines, duplicate paths or absolute paths. Generate the manifest from the exact distributed bytes in a clean reproducible build. Only explicitly listed regular Git blobs are distributed; symlinks, submodules, hidden paths and traversal are forbidden.

Supported roots are `packages/`, `assets/` and `json/`; each path segment starts with an ASCII letter or digit and contains only letters, digits, dot, underscore or hyphen. Runtime extensions currently allowed: php, js, mjs, css, json, wasm, svg, png, jpg, jpeg, webp, woff, woff2. Limits: 2,000 files, 32 MiB per file, 128 MiB total, 256 KiB manifest. Other types require a reviewed contract change. Source `.ts` files must be built to distributable JavaScript before inclusion.

The manifest digest is the SHA-256 of its exact bytes. It identifies the candidate's file list and content; a digest alone is not a signature, license approval or proof of provenance. Before release, the maintainer must separately approve the manifest digest after license/third-party notices and SBOM review, secret scan, reproducible build, regression and compatibility checks. The release identity records the source commit, package versions, manifest digest and dependency lock. These controls are not yet a completed STANDARD-FIRST registry or release pipeline.

## Consumer contract

- Use a pinned release identity and verified manifest digest. A new release must not replace the bytes of an existing release or switch consumers automatically.
- PHP libraries are loaded by a consumer's server-side integration, not invoked through a shared HTTP endpoint.
- Browser bundles are delivered on the consumer's own origin; separate origins use a verified pinned artifact, not a mutable central URL. No central service is required by the local storage engine.
- Consumers keep business rules, app definitions, database schemas, configuration and private data outside the shared generic packages.
- No production credentials, private deployment configuration, logs or real customer data are permitted in this repository. Only synthetic examples and audited source are eligible for release.

The [distribution manifest](../release/manifest.tsv) selects the three reviewed files of [session 0.1.0-rc.1](standards/STD-005/README.md). Each package keeps its own manifest and CycloneDX inventory. Use that package's digest when verifying a pinned copy.

| Package | Manifest | Inventory |
| --- | --- | --- |
| `zenit-tools/bootstrap` `0.1.0-rc.1` | [Three files](../review/bootstrap/manifest.tsv) | [Bootstrap](../review/bootstrap/bom.json) |
| `zenit-tools/database` `0.2.0-rc.1` | [Seven files](../review/database/manifest.tsv) | [Database](../review/database/bom.json) |
| `zenit-tools/configuration` `0.1.0-rc.1` | [Three files](../review/configuration/manifest.tsv) | [Configuration](../review/configuration/bom.json) |
| `zenit-tools/authentication` `0.1.0-rc.1` | [Three files](../review/authentication/manifest.tsv) | [Authentication](../review/authentication/bom.json) |
| `zenit-tools/session` `0.1.0-rc.1` | [Three files](../review/session/manifest.tsv) | [Session](../review/session/bom.json) |

These packages have no external library dependencies. Publication and consumer rollout require separate approvals.

## Developer tooling

Python 3.9+ required. Run `python3 tools/release_manifest.py generate packages/example/library.php` (illustrative path only). Select explicit built artifact paths, review stdout, save it as release/manifest.tsv, stage it and the listed files, then run `python3 tools/release_manifest.py verify`. Verification checks exact staged regular blobs, SHA-256, path and size limits. `--allow-missing` is for pre-release documentation/baseline only; it does not declare or approve a release. CI does not deploy or execute the listed artifacts.

### Verify a distributed snapshot

Run `verify-installed` from the source checkout before installing dependencies
or adding files to the distribution. Supply the package manifest from outside
the distribution root and the separately approved digest. This example
verifies `zenit-tools/bootstrap` `0.1.0-rc.1`.

```sh
python3 tools/release_manifest.py --root ./snapshot verify-installed \
  --manifest review/bootstrap/manifest.tsv \
  --sha256 44f72565962ab6fd635a8edc84d9498555013e492d74532462d35d0097144d09
```

The command verifies the manifest digest and the complete distribution tree.
It returns a nonzero exit status for missing, modified, or unexpected files.

### Verify an STD-004 authentication snapshot

For `zenit-tools/authentication` `0.1.0-rc.1`, use the [package manifest](../review/authentication/manifest.tsv)
from the reviewed source checkout. Run this command from the checkout root.
Replace `./authentication-snapshot` with the directory that contains the
installed `json/` and `packages/` directories.

```sh
python3 tools/release_manifest.py --root ./authentication-snapshot verify-installed \
  --manifest review/authentication/manifest.tsv \
  --sha256 099aa553b3417c6ee32222bca3645de6fd004bfd9079689c7d59c1d987add18a
```

Expect exit status `0` and `INSTALLED_RELEASE_OK` with the approved SHA-256
digest and `FILES=3`. The three files are the license, `composer.json` and
`Authentication.php`. If verification fails, stop before enabling the adapter.
Test sign-in and session handling separately in the consuming application.

### Verify an STD-005 session snapshot

For `zenit-tools/session` `0.1.0-rc.1`, run this check from the reviewed checkout.
Point `--root` at the installed snapshot containing `json/` and `packages/`.
Keep the [reviewed manifest](../review/session/manifest.tsv) outside that snapshot.

```sh
python3 tools/release_manifest.py --root ./session-snapshot verify-installed \
  --manifest review/session/manifest.tsv \
  --sha256 692471c1b035d671fb2c49f763d1a468d4606a01ee3eee10ae1854d00fcf9905
```

Require exit status `0`, `INSTALLED_RELEASE_OK`, the approved SHA-256 digest
and `FILES=3`. These files are the license, `composer.json` and `SessionLifecycle.php`.
Before enabling a consumer, test its storage handler, cookie scope, expiry,
session rotation and logout on PHP 7.1 or later with `ext-session`.
