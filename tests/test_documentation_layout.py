import json
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class DocumentationLayout(unittest.TestCase):
    def test_catalog_matches_registry(self):
        registry = json.loads((ROOT / "json/standards/registry.json").read_text())
        catalog = (ROOT / "docs/standards/STANDARD-CATALOG.md").read_text()
        ids = re.findall(r"^\| (STD-\d{3}) \|", catalog, re.MULTILINE)
        self.assertEqual(ids, [item["id"] for item in registry["standards"]])

    def test_foundation_paths(self):
        for path in ("packages/README.md", "assets/README.md",
                     "docs/architecture/repository-layout.md",
                     "docs/standards/STD-010/README.md",
                     "docs/licensing/README.md"):
            with self.subTest(path=path):
                self.assertTrue((ROOT / path).is_file())

    def test_no_std_named_source_package(self):
        for path in (ROOT / "packages").iterdir():
            if path.is_dir():
                self.assertIsNone(re.fullmatch(r"std[-_]?\d+", path.name, re.I))

    def test_source_directories_present(self):
        expected = ["bootstrap","database","configuration","authentication","session","authorization","security","licensing","error-handling","package-format","local-storage-engine","audit","mcp","demo","maintenance-mode","file-transfer","document-engine","import-engine","export-engine","master-data","bulk-operations","backup-restore","theme","ui-components","lists-search","user-preferences","localization","error-reporting","workspace","schema-compatibility","data-quality","pwa-offline","chart-diagram-engine","password-management"]
        for name in expected:
            with self.subTest(package=name):
                path = ROOT / "packages" / name / "README.md"
                self.assertTrue(path.is_file())
                status = "experimental" if name in {"bootstrap", "database", "configuration", "authentication", "session"} else "candidate"
                self.assertIn(f"Status: {status}", path.read_text(encoding="utf-8"))
