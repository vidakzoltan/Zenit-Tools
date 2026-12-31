import hashlib
import pathlib
import tempfile
import unittest
import sys
import subprocess
import json

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from release_manifest import generate, verify

class ManifestContract(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        (self.root / "packages" / "sample").mkdir(parents=True)
        (self.root / "release").mkdir()
        self.rel = "packages/sample/engine.php"
        self.path = self.root / self.rel
        self.path.write_bytes(b"<?php return 1;\n")
        self.manifest = self.root / "release" / "manifest.tsv"

    def test_round_trip(self):
        data = generate(self.root, [self.rel])
        self.manifest.write_bytes(data)
        self.assertEqual(verify(self.root, tracked=False), hashlib.sha256(data).hexdigest())
        self.path.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            verify(self.root, tracked=False)

    def test_path_and_duplicate_rejected(self):
        for paths in [[self.rel, self.rel], ["packages/../secret.php"], ["/tmp/secret.php"], ["packages/sample/.secret.php"], ["packages/sample/test.sh"]]:
            with self.subTest(paths=paths), self.assertRaises(ValueError):
                generate(self.root, paths)

    def test_symlink_rejected(self):
        self.path.unlink()
        self.path.symlink_to("../../release/manifest.tsv")
        with self.assertRaises(ValueError):
            generate(self.root, [self.rel])

    def test_missing_and_invalid(self):
        self.assertIsNone(verify(self.root, tracked=False, allow_missing=True))
        self.manifest.write_bytes(b"\n")
        with self.assertRaises(ValueError):
            verify(self.root, tracked=False, allow_missing=True)

    def test_exact_git_index(self):
        def git(*args):
            subprocess.run(["git", "-C", str(self.root), *args], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        git("init", "-q")
        self.manifest.write_bytes(generate(self.root, [self.rel]))
        git("add", ".")
        self.assertIsNotNone(verify(self.root))
        git("update-index", "--chmod=+x", self.rel)
        with self.assertRaises(ValueError):
            verify(self.root)

class RegistryBaseline(unittest.TestCase):
    def test_registry(self):
        data = json.loads((ROOT / "json/standards/registry.json").read_text())
        schema = json.loads((ROOT / "json/schemas/standards-registry.schema.json").read_text())
        rows = data["standards"]
        self.assertEqual(data["schemaVersion"], 1)
        self.assertEqual([x["id"] for x in rows], [f"STD-{i:03d}" for i in range(1,33)])
        required = set(schema["properties"]["standards"]["items"]["required"])
        aliases = set()
        for row in rows:
            self.assertEqual(set(row), required)
            self.assertTrue(row["operations"])
            if row["id"] == "STD-001":
                self.assertEqual(row["status"], "experimental")
                self.assertEqual(row["owner"], "vidakzoltan")
                self.assertEqual(row["package"], "zenit-tools/bootstrap")
                self.assertEqual(row["version"], "0.1.0-rc.1")
                self.assertEqual(row["entrypoint"], r"ZenitTools\Bootstrap\StartupPlan::prepare")
                self.assertEqual(row["compatibility"], ["PHP >=7.1"])
                self.assertEqual(row["contract"], "docs/standards/STD-001/README.md")
                self.assertIn(row["contract"], row["documentation"])
                self.assertIn(row["version"], (ROOT / row["contract"]).read_text(encoding="utf-8"))
            elif row["id"] == "STD-002":
                self.assertEqual(row["status"], "experimental")
                self.assertEqual(row["owner"], "vidakzoltan")
                self.assertEqual(row["package"], "zenit-tools/database")
                self.assertEqual(row["version"], "0.2.0-rc.1")
                self.assertEqual(row["entrypoint"], r"ZenitTools\Database\PreparedExecution::run")
                self.assertEqual(row["compatibility"], ["PHP >=8.2", "ext-pdo", "ext-pdo_mysql for MySQL/MariaDB"])
                self.assertEqual(row["contract"], "docs/standards/STD-002/README.md")
                self.assertIn(row["contract"], row["documentation"])
                self.assertIn(row["version"], (ROOT / row["contract"]).read_text(encoding="utf-8"))
            elif row["id"] == "STD-003":
                self.assertEqual(row["status"], "experimental")
                self.assertEqual(row["owner"], "vidakzoltan")
                self.assertEqual(row["package"], "zenit-tools/configuration")
                self.assertEqual(row["version"], "0.1.0-rc.1")
                self.assertEqual(row["entrypoint"], r"ZenitTools\Configuration\EnvironmentSettings::text")
                self.assertEqual(row["compatibility"], ["PHP >=7.1"])
                self.assertEqual(row["contract"], "docs/standards/STD-003/README.md")
                self.assertIn(row["contract"], row["documentation"])
                self.assertIn(row["version"], (ROOT / row["contract"]).read_text(encoding="utf-8"))
            elif row["id"] == "STD-004":
                self.assertEqual(row["status"], "experimental")
                self.assertEqual(row["owner"], "vidakzoltan")
                self.assertEqual(row["package"], "zenit-tools/authentication")
                self.assertEqual(row["version"], "0.1.0-rc.1")
                self.assertEqual(row["entrypoint"], r"ZenitTools\Authentication\Authentication::authenticate")
                self.assertEqual(row["compatibility"], ["PHP >=7.1"])
                self.assertEqual(row["contract"], "docs/standards/STD-004/README.md")
                self.assertIn(row["contract"], row["documentation"])
                self.assertIn(row["version"], (ROOT / row["contract"]).read_text(encoding="utf-8"))
            elif row["id"] == "STD-005":
                self.assertEqual(row["status"], "experimental")
                self.assertEqual(row["owner"], "vidakzoltan")
                self.assertEqual(row["package"], "zenit-tools/session")
                self.assertEqual(row["version"], "0.1.0-rc.1")
                self.assertEqual(row["entrypoint"], r"ZenitTools\Session\SessionLifecycle::start")
                self.assertEqual(row["compatibility"], ["PHP >=7.1", "ext-session"])
                self.assertEqual(row["contract"], "docs/standards/STD-005/README.md")
                self.assertIn(row["contract"], row["documentation"])
                self.assertIn(row["version"], (ROOT / row["contract"]).read_text(encoding="utf-8"))
            else:
                self.assertEqual(row["status"], "candidate")
                for field in ("owner", "package", "entrypoint", "contract", "version"):
                    self.assertIsNone(row[field])
            self.assertEqual(row["consumers"], [])
            for alias in row["aliases"]:
                self.assertNotIn(alias, aliases)
                aliases.add(alias)

if __name__ == "__main__":
    unittest.main()
