# Zenit Package Format (ZPF) v1

Candidate specification for review. [Magyar változat](package-format.hu.md).

MUST and MUST NOT describe v1 conformance. This document covers the portable container and the data an application supplies to recognize a compatible package.

## ZIP container

A package MUST be a single classic ZIP archive starting with the first local file header and ending with the end-of-central-directory record. A reader MUST support methods 0 (Stored) and 8 (Deflate). ZIP64, split archives, encryption, data descriptors, central-directory encryption, extra fields, comments, explicit directory records and entries marked as symlinks or special files are outside v1 and MUST be rejected. Paths use literal ASCII in both headers, with the ZIP UTF-8 flag either set or clear, and no alternate name encoding. Header names, flags, methods, CRCs and sizes MUST agree between local and central records. Each central entry MUST point to a distinct local record. Reject missing, unreferenced or overlapping entries and data outside the ZIP record sequence.

The only allowed general-purpose flag bits are bit 11 (UTF-8) and, for Deflate entries, bits 1 and 2 (compression options).

The archive root MUST contain `manifest.json` and `integrity.sha256`. All other entries are regular payload files. Parent directories are implicit. Entry order and timestamps carry no meaning.

| Limit | Inclusive maximum |
|---|---:|
| Archive bytes, including ZIP metadata | 512 MiB |
| Entries, including the two control files | 4,096 |
| Total uncompressed bytes | 1 GiB |
| Uncompressed bytes per payload | 256 MiB |
| Uncompressed `manifest.json` | 64 KiB |
| Uncompressed `integrity.sha256` | 2 MiB |

MiB and GiB are powers of 1024. Enforce limits on both declared and actual bytes. Bound decompression before allocating or writing output, and stop if a size differs from the declared size. ZIP CRC-32 and the package's SHA-256 digests MUST both verify.

## Portable paths

Paths are relative, at most 240 bytes, with slash-separated segments. Each segment is 1–64 characters, begins with a lowercase ASCII letter or digit and contains only lowercase ASCII letters, digits, periods, underscores and hyphens. It MUST NOT end in a period. A segment's name before the first period MUST NOT equal `con`, `prn`, `aux`, `nul`, `com1` through `com9`, or `lpt1` through `lpt9`. Leading or trailing slashes, empty segments, backslashes, absolute paths and dot segments are invalid. Readers MUST reject duplicate paths and file/parent-directory collisions, including collisions involving the control files. Compare raw names byte-for-byte, without URL decoding, case folding or automatic renaming.

## Manifest and integrity

`manifest.json` MUST be UTF-8 JSON without a BOM or duplicate object member names, and MUST satisfy the [v1 manifest schema](../../../json/schemas/package-format-v1-manifest.schema.json). Its format identifier is `zenit-package-format`; its format version is `1`. Identify the format from the archive and manifest. The filename extension, MIME type and ZIP signature alone cannot establish compatibility.

All numeric fields in the manifest and definition MUST be written as positive decimal integer tokens consisting of a digit from 1 to 9 followed by zero or more digits from 0 to 9. Fractions and exponents MUST be rejected even when a JSON parser rounds them to a supported integer. Check the original token and exact bounds before converting it to the runtime's number type.

The manifest records the application ID, profile ID and version, schema ID and version, database path, required capabilities, package UUID and revision. IDs use lowercase, dot-separated names and carry no network references. The format version describes the envelope. Profile and schema versions identify independent consumer contracts. The UUID is a lowercase RFC 9562 UUIDv4; create a new UUID and start at revision 1 when creating a distinct package. Successful replacement of the same logical package increments its revision by one. A revision MUST be a positive safe integer. A stale writer or an exhausted revision counter requires a distinct recovery decision before saving.

`integrity.sha256` MUST cover `manifest.json` and each payload file exactly once. It MUST exclude itself. Each line contains a 64-character lowercase hex SHA-256 digest, two ASCII spaces, the exact archive path, and one LF. Sort lines by ascending ASCII path. BOM, CR, blank lines, escapes, duplicate paths and trailing data are invalid. Hash the exact uncompressed entry bytes. Readers MUST compare the manifest of hashes to the complete archive inventory and reject missing, extra or mismatched entries. These hashes establish internal consistency; they provide neither origin authentication nor encryption.

## Application definition and SQLite snapshot

The application supplies a trusted [v1 definition](../../../json/schemas/package-format-v1-definition.schema.json) outside the archive, as UTF-8 JSON without a BOM or duplicate object member names. For opening as an application workspace, the manifest's format version, application ID, profile object, schema object, database path and required capabilities MUST exactly match a supported definition. The separate `definitionVersion` describes the definition file. The definition's `fileExtension` field gives the suggested extension for output. An imported package MUST NOT select code, fetch a schema or supply its own trusted definition. Reject unknown versions or capabilities without changing the existing workspace.

The database path MUST name a payload file even when validating without an application definition. Its first segment MUST be neither control name and MUST be outside all `attachmentRoots` in the definition. Each attachment root names a distinct top-level directory and MUST be a single valid segment other than the two control names. Each `requiredFiles` path MUST be canonical and descend from one of those roots. A required file MUST NOT be an ancestor path of another required file. Every required file MUST be present. All other payload entries MUST be strictly below a declared root. Empty attachment directories need no ZIP entries.

V1 requires the `sqlite3` capability. The database MUST be a self-contained SQLite 3 snapshot with file-header read and write versions equal to 1 (rollback-compatible format). Do not package WAL, SHM or journal sidecars beside the database. A writer MUST capture the committed database and attachments at the same logical revision. Use a consistent snapshot operation, and ensure the delivered database can open without sidecars. The database header's `application_id` MUST match the definition's `sqliteApplicationId`; `user_version` MUST match `schema.version`. The chosen ID and version are positive signed 32-bit integers.

Before workspace activation, a consumer MUST validate the supported schema using its trusted application rules in an isolated staging area. Run SQLite integrity and foreign-key checks, restrict available SQLite features and reject unsupported schema objects. Treat the archive and its database as untrusted input. Accept only after structural, content, integrity and application checks succeed; never partially replace the active workspace. A container inspector MUST check the SQLite signature and header read/write versions in the recorded database entry. It can then list verified entries without executing database SQL. Opening a workspace additionally requires application compatibility and the full database checks.

## Interoperability

The [synthetic examples](../../../packages/package-format/examples/README.md) use distinct definitions. Example rejection cases include a missing or extra hash, a mismatched digest, duplicate manifest keys, an unsupported version or capability, an incompatible SQLite ID/schema version, and a missing required file. JSON Schema validates individual documents. Archive bounds, canonical paths, exact matching, hash coverage and database checks also require logic outside the schemas.

References: [ZIP APPNOTE](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT), [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), [RFC 9562](https://www.rfc-editor.org/rfc/rfc9562), [JSON Schema 2020-12](https://json-schema.org/draft/2020-12), [SQLite File Format](https://www.sqlite.org/fileformat.html), [SQLite Backup API](https://www.sqlite.org/backup.html).
