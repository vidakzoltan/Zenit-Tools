# Security

**Status: candidate — initial PHP source, no approved release.**

Standard reference: STD-007. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

CSRF, input validation and context-aware escaping.

Magyarul: CSRF, bemenetvalidálás és kontextusfüggő escaping.

The initial PHP source implements session-backed CSRF token issue, verification
and rotation, and explicit HTML text/attribute escaping. It does not start a
session, read HTTP globals, emit responses or choose an application's fields.
See [the versioned candidate contract](../../docs/standards/STD-007/README.md).
Composer metadata identifies the [source license](../../LICENSE).
A distribution release still requires approval.
