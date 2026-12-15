import hashlib
import json
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]


class SourceLicense(unittest.TestCase):
    def test_boost_license_text(self):
        # https://www.boost.org/LICENSE_1_0.txt with LF line endings
        license_text = (ROOT / "LICENSE").read_bytes().replace(b"\r\n", b"\n")
        self.assertEqual(
            hashlib.sha256(license_text).hexdigest(),
            "c9bff75738922193e67fa726fa225535870d2aa1059f91452c411736284ad566",
        )

    def test_package_spdx_metadata(self):
        for manifest in ("composer.json", "package.json"):
            paths = sorted((ROOT / "packages").glob(f"*/{manifest}"))
            self.assertTrue(paths, manifest)
            for path in paths:
                with self.subTest(package=path.relative_to(ROOT)):
                    metadata = json.loads(path.read_text(encoding="utf-8"))
                    self.assertEqual(metadata.get("license"), "BSL-1.0")
