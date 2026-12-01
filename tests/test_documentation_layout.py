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
