# Synthetic ZPF v1 examples / Szintetikus ZPF v1 példák

| Definition / Definíció | Fixture / Minta |
|---|---|
| [Task list / Feladatlista](task-list.definition.json) | `state/tasks.sqlite3`, `notes/welcome.txt`, profile/schema 1/1 |
| [Field log / Terepi napló](field-log.definition.json) | `observations.sqlite`, `readings/units.txt`, `media/sample.txt`, profile/schema 2/3 |

Run the [example test](../../../tests/test_zpf_examples.py) from the repository root with `python3 -m unittest discover -s tests -p test_zpf_examples.py -v`. It generates both archives in temporary directories using Python's standard SQLite, ZIP and SHA-256 support, reads the manifest and hash list, and queries the recovered synthetic SQLite data. The test exercises Stored and Deflate. It uses trusted fixtures for a round-trip check. A complete validator for imported archives and a browser runtime are future work.

A repó gyökeréből futtatható a fenti teszt. Két saját sémájú, eltérő mappaszerkezetű csomagot hoz létre ideiglenesen a Python standard könyvtárával, majd ellenőrzi a manifestet, a lenyomatokat és a visszaolvasott SQLite-rekordokat. Egy Stored és egy Deflate csomagot vizsgál. A teszt ellenőrzött szintetikus fájlok mentését és visszaolvasását mutatja be.

[English format draft](../../../docs/standards/STD-010/package-format.md) · [Magyar formátumtervezet](../../../docs/standards/STD-010/package-format.hu.md)
