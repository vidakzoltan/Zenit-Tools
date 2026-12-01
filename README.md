# Zenit-Tools

Zenit Webapp Tools – application-independent, versioned shared components for web applications.

Read the proposed [STANDARD-FIRST policy](docs/standards/STANDARD-POLICY.md), [candidate registry](json/standards/registry.json) and [release contract](docs/release-contract.md). All 31 entries are candidates, not implemented packages. A published package must pass its licensing, security and compatibility checks. Consumers pin exact release and artifact hashes. No package is released yet.

Run `python3 -m unittest discover -s tests -v` and `python3 tools/release_manifest.py verify --allow-missing` for baseline checks. These do not replace licensing, security or full release review.

Development is tracked in #1; the local storage engine in #2.
