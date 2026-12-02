import hashlib
import json
import sqlite3
import tempfile
import unittest
import uuid
import zipfile
from contextlib import closing
from pathlib import Path

EXAMPLES = Path(__file__).resolve().parents[1] / "packages/package-format/examples"
MANIFEST_FIELDS = (
    "formatVersion", "applicationId", "profile", "schema", "databasePath", "requiredCapabilities",
)


def build_example_archive(directory, definition, table, column_type, value, attachments, method):
    database = directory / "source.sqlite"
    with closing(sqlite3.connect(database)) as connection:
        connection.execute("PRAGMA journal_mode = DELETE")
        connection.execute(f"PRAGMA application_id = {definition['sqliteApplicationId']}")
        connection.execute(f"PRAGMA user_version = {definition['schema']['version']}")
        connection.execute(f"CREATE TABLE {table} (value {column_type} NOT NULL)")
        connection.execute(f"INSERT INTO {table} VALUES (?)", (value,))
        connection.commit()

    manifest = {
        "format": "zenit-package-format",
        **{field: definition[field] for field in MANIFEST_FIELDS},
        "packageId": str(uuid.uuid4()),
        "revision": 1,
    }
    files = {
        "manifest.json": json.dumps(manifest).encode("utf-8"),
        definition["databasePath"]: database.read_bytes(),
        **attachments,
    }
    hashes = [
        f"{hashlib.sha256(files[path]).hexdigest()}  {path}\n"
        for path in sorted(files)
    ]
    archive_path = directory / ("example" + definition["fileExtension"])
    with zipfile.ZipFile(archive_path, "w", compression=method, allowZip64=False) as archive:
        for path, data in files.items():
            archive.writestr(path, data)
        archive.writestr("integrity.sha256", "".join(hashes).encode("ascii"))
    return archive_path


class PackageFormatExamples(unittest.TestCase):
    def assert_round_trip(self, name, table, column_type, value, attachments, method):
        definition = json.loads((EXAMPLES / (name + ".definition.json")).read_text(encoding="utf-8"))
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            archive_path = build_example_archive(
                directory, definition, table, column_type, value, attachments, method,
            )
            with zipfile.ZipFile(archive_path) as archive:
                self.assertIsNone(archive.testzip())
                names = archive.namelist()
                database_path = definition["databasePath"]
                self.assertCountEqual(
                    names, ["manifest.json", "integrity.sha256", database_path, *attachments],
                )
                self.assertEqual({entry.compress_type for entry in archive.infolist()}, {method})
                self.assertLessEqual(set(definition["requiredFiles"]), set(names))
                manifest = json.loads(archive.read("manifest.json"))
                self.assertEqual(manifest["format"], "zenit-package-format")
                package_id = uuid.UUID(manifest["packageId"])
                self.assertEqual(package_id.version, 4)
                self.assertEqual(str(package_id), manifest["packageId"])
                self.assertEqual(manifest["revision"], 1)
                for field in MANIFEST_FIELDS:
                    self.assertEqual(manifest[field], definition[field], field)

                entries = archive.read("integrity.sha256").decode("ascii").splitlines(keepends=True)
                self.assertEqual(
                    [entry[66:-1] for entry in entries],
                    sorted(set(names) - {"integrity.sha256"}),
                )
                for entry in entries:
                    self.assertEqual(entry[64:66], "  ")
                    self.assertTrue(entry.endswith("\n"))
                    self.assertEqual(hashlib.sha256(archive.read(entry[66:-1])).hexdigest(), entry[:64])
                for path, data in attachments.items():
                    self.assertEqual(archive.read(path), data)
                snapshot = archive.read(database_path)

            self.assertEqual(snapshot[:16], b"SQLite format 3\x00")
            self.assertEqual(snapshot[18:20], b"\x01\x01")
            restored = directory / "restored.sqlite"
            restored.write_bytes(snapshot)
            with closing(sqlite3.connect(restored.as_uri() + "?mode=ro", uri=True)) as connection:
                self.assertEqual(connection.execute("PRAGMA integrity_check").fetchall(), [("ok",)])
                self.assertEqual(connection.execute("PRAGMA foreign_key_check").fetchall(), [])
                self.assertEqual(
                    connection.execute("PRAGMA application_id").fetchone(),
                    (definition["sqliteApplicationId"],),
                )
                self.assertEqual(
                    connection.execute("PRAGMA user_version").fetchone(),
                    (definition["schema"]["version"],),
                )
                self.assertEqual(connection.execute(f"SELECT value FROM {table}").fetchall(), [(value,)])

    def test_task_list_stored(self):
        self.assert_round_trip(
            "task-list", "tasks", "TEXT", "Próba", {"notes/welcome.txt": b"Task notes\n"},
            zipfile.ZIP_STORED,
        )

    def test_field_log_deflated(self):
        self.assert_round_trip(
            "field-log", "observations", "REAL", 12.5,
            {"readings/units.txt": b"degrees Celsius\n", "media/sample.txt": b"Sensor location\n"},
            zipfile.ZIP_DEFLATED,
        )
