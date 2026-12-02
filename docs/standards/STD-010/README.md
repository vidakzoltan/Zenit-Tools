# STD-010 — Local storage engine and package format / Helyi tárolómotor és csomagformátum

Status: candidate. Design tracked in #2.

Two related contracts: an implementation-independent public ZIP-based package format (working name ZPF), and a reference local storage engine. The first proposed application profile is .zkny. The public format must be independently implementable using documented ZIP/JSON/SQLite conventions without any Zenit account, service or runtime.

The [English format draft](package-format.md) and [Hungarian format draft](package-format.hu.md) define the proposed ZIP envelope, manifest, trusted definition and integrity rules. The [architecture decision draft](../../architecture/zpf-v1-boundary.md) records the package and engine boundaries. The [synthetic examples](../../../packages/package-format/examples/README.md) exercise two different definitions with standard tools.

The [engine API draft](engine-api.md) specifies staged import, scoped edits, conditional save and recovery. The [first engine implementation](../../../packages/local-storage-engine/README.md) covers the lifecycle using pluggable format, database and save-target adapters. Application profile, database schema, format and engine versions are independent. The consumer owns its domain schema and UI. The production import validator and browser persistence adapters remain open in #2.

Magyarul a kétnyelvű formátumtervezethez manifest- és definíciós séma, motor-API-tervezet és két szintetikus példa tartozik. A .zkny az első tervezett alkalmazásprofil. A motor első implementációja cserélhető adapterekkel kezeli a munkaterületet. Az éles importvalidátor és a böngészős tartós tárolás a #2 nyitott feladata.
