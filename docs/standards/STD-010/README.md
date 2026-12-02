# STD-010 — Local storage engine and package format / Helyi tárolómotor és csomagformátum

Status: candidate. Design tracked in #2.

Two related contracts: an implementation-independent public ZIP-based package format (working name ZPF), and a reference local storage engine. The first proposed application profile is .zkny. The public format must be independently implementable using documented ZIP/JSON/SQLite conventions without any Zenit account, service or runtime.

The [English format draft](package-format.md) and [Hungarian format draft](package-format.hu.md) define the proposed ZIP envelope, manifest, trusted definition and integrity rules. The [architecture decision draft](../../architecture/zpf-v1-boundary.md) records the package and engine boundaries. The [synthetic examples](../../../packages/package-format/examples/README.md) exercise two different definitions with standard tools.

Application profile, database schema, format and engine versions are independent. The consumer owns its domain schema and UI. The engine API, import validator and browser runtime are still open in #2.

Magyarul: a két nyelvű formátumtervezethez manifest- és definíciós séma, valamint két szintetikus példa készült. A .zkny az első tervezett alkalmazásprofil. A motor API-ja, az importvalidátor és a böngészős motor a #2 nyitott feladata.
