# STD-010 — Local storage engine and package format / Helyi tárolómotor és csomagformátum

Status: candidate. Design tracked in #2.

Two related contracts: an implementation-independent public ZIP-based package format (working name ZPF), and a reference local storage engine. The first proposed application profile is .zkny. The public format must be independently implementable using documented ZIP/JSON/SQLite conventions without any Zenit account, service or runtime.

The format specification, manifest/profile schemas, integrity rules, compatibility, limits, negative examples and independent interoperability tests remain to be implemented. Application profile, database schema, format and engine versions are independent. The consumer owns its domain schema and UI.

Magyarul: a közös formátum és a motor külön dokumentálandó; a .zkny az első alkalmazásprofil. Nem kész formátum vagy működő csomag. A `package-format.md`, `engine-api.md` és a kompatibilitási leírás a normatív tervezési munkában készül, nem üres vázként.
