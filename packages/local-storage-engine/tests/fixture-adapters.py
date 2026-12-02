"""Use standard ZIP and SQLite tooling for the engine's synthetic integration tests."""

import base64
import hashlib
import io
import json
import sqlite3
import sys
import tempfile
import zipfile
from contextlib import closing
from pathlib import Path


MANIFEST_FIELDS = (
    "formatVersion", "applicationId", "profile", "schema", "databasePath", "requiredCapabilities",
)
FIXTURES = {
    "example.task-list": ("tasks", "TEXT", "Initial task"),
    "example.field-log": ("observations", "REAL", 12.5),
}


def encode(data):
    return base64.b64encode(data).decode("ascii")


def write_zip(request, definition):
    manifest = {
        "format": "zenit-package-format",
        **{field: definition[field] for field in MANIFEST_FIELDS},
        "packageId": request["packageId"],
        "revision": request["revision"],
    }
    files = {path: base64.b64decode(value) for path, value in request["files"]}
    files["manifest.json"] = json.dumps(manifest).encode("utf-8")
    integrity = "".join(
        f"{hashlib.sha256(files[path]).hexdigest()}  {path}\n" for path in sorted(files)
    )
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED, allowZip64=False) as archive:
        for path, value in files.items():
            archive.writestr(path, value)
        archive.writestr("integrity.sha256", integrity.encode("ascii"))
    return encode(output.getvalue())


def read_zip(request, definition):
    with zipfile.ZipFile(io.BytesIO(base64.b64decode(request["archive"]))) as archive:
        files = {path: archive.read(path) for path in archive.namelist()}
    integrity = files.pop("integrity.sha256")
    expected = "".join(
        f"{hashlib.sha256(files[path]).hexdigest()}  {path}\n" for path in sorted(files)
    ).encode("ascii")
    if expected != integrity:
        raise ValueError("Invalid fixture archive integrity")
    manifest = json.loads(files.pop("manifest.json"))
    result = {"manifest": manifest, "integrityDigest": hashlib.sha256(integrity).hexdigest()}
    if definition is not None:
        database = files.pop(manifest["databasePath"])
        result.update(database=encode(database), attachments=[[path, encode(data)] for path, data in files.items()])
    return result


def use_sqlite(operation, request, definition):
    table, kind, initial = FIXTURES[definition["applicationId"]]
    with tempfile.TemporaryDirectory() as temporary:
        path = Path(temporary) / "fixture.sqlite"
        if operation != "create":
            path.write_bytes(base64.b64decode(request["database"]))
        uri = path.as_uri() + ("?mode=ro" if operation in ("verify", "read") else "")
        with closing(sqlite3.connect(uri, uri=True)) as database:
            if operation == "create":
                database.execute(f"PRAGMA application_id = {definition['sqliteApplicationId']}")
                database.execute(f"PRAGMA user_version = {definition['schema']['version']}")
                database.execute(f"CREATE TABLE {table} (value {kind} NOT NULL)")
                database.execute(f"INSERT INTO {table} VALUES (?)", (initial,))
            elif operation == "edit":
                database.execute(f"UPDATE {table} SET value = ?", (request["value"],))
            else:
                if operation == "verify":
                    assert database.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
                    assert database.execute("PRAGMA foreign_key_check").fetchall() == []
                    assert database.execute("PRAGMA application_id").fetchone() == (definition["sqliteApplicationId"],)
                    assert database.execute("PRAGMA user_version").fetchone() == (definition["schema"]["version"],)
                return database.execute(f"SELECT value FROM {table}").fetchone()[0]
            database.commit()
        return encode(path.read_bytes())


def main(request):
    operation = request["operation"]
    definition = request.get("definition")
    if operation == "write-zip":
        return write_zip(request, definition)
    if operation == "read-zip":
        return read_zip(request, definition)
    return use_sqlite(operation, request, definition)


if __name__ == "__main__":
    print(json.dumps(main(json.load(sys.stdin))))
