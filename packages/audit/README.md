# Audit

**Status: candidate — initial PHP receipt source, no approved release.**

Standard reference: STD-011. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Mutation records and transactional receipts.

Magyarul: Adatváltozások naplózása és tranzakciós nyugták.

The initial PHP implementation coordinates a request identifier, canonical
payload digest, one transactional ledger row and the consumer's business
mutation. The consumer provides its ledger table/column mapping and remains
responsible for its audit event schema and authorization. See
[the candidate receipt contract](../../docs/standards/STD-011/README.md).
The [source license](../../LICENSE) applies to this candidate. No package has been released.
