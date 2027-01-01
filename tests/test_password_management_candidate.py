"""Verify the reviewed STD-033 files without an application, a database or autoloading."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "packages/password-management"


class PasswordManagementCandidate(unittest.TestCase):
    def test_isolated_contract(self):
        registry = json.loads((ROOT / "json/standards/registry.json").read_bytes())
        row = next(item for item in registry["standards"] if item["id"] == "STD-033")
        self.assertEqual(row["status"], "candidate")
        self.assertIsNone(row["version"])
        self.assertEqual(row["tests"], [f"{PACKAGE}/tests/contract.php"])
        manifest = (ROOT / "review/candidate.tsv").read_text(encoding="utf-8").splitlines()
        pinned = {entry[66:]: entry[:64] for entry in manifest if entry[66:].startswith(PACKAGE + "/")}
        self.assertEqual(set(pinned), {f"{PACKAGE}/src/PasswordManagement.php", f"{PACKAGE}/composer.json"})
        with tempfile.TemporaryDirectory() as path:
            target = Path(path)
            for name, digest in pinned.items():
                source = ROOT / name
                self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(), digest)
                dest = target / Path(name).relative_to(PACKAGE)
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, dest)
            shutil.copyfile(ROOT / "LICENSE", target / "LICENSE")
            (target / "tests").mkdir()
            shutil.copyfile(ROOT / row["tests"][0], target / "tests/contract.php")
            if not shutil.which("php"):
                self.skipTest("PHP required for standalone contract")
            subprocess.run(["php", "-n", "-d", "allow_url_fopen=0", "tests/contract.php"],
                           cwd=target, timeout=60, check=True)


if __name__ == "__main__":
    unittest.main()
