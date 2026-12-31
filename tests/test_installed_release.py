"""Verify standalone payloads against a pinned manifest outside the installation."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import release_manifest as contract
from bootstrap_candidate import FILES as BOOTSTRAP_FILES


class InstalledRelease(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.base = Path(work.name)
        self.root = self.base / "installed"
        self.path = self.root / "packages/sample/engine.php"
        self.path.parent.mkdir(parents=True)
        self.path.write_bytes(b"<?php exit(1);\n")
        self.manifest = self.base / "external.tsv"
        self.data = contract.generate(self.root, ["packages/sample/engine.php"])
        self.manifest.write_bytes(self.data)
        self.digest = hashlib.sha256(self.data).hexdigest()

    def check(self):
        return contract.verify_installed(self.root, self.manifest, self.digest)

    def test_pinned_bootstrap_cli_outside_git(self):
        manifest = ROOT / "review/bootstrap/manifest.tsv"
        digest = "44f72565962ab6fd635a8edc84d9498555013e492d74532462d35d0097144d09"
        payload = self.base / "bootstrap"
        for relative in BOOTSTRAP_FILES:
            target = payload / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes((ROOT / relative).read_bytes())
        cmd = [sys.executable, "-B", str(ROOT / "tools/release_manifest.py"),
               "--root", str(payload), "verify-installed",
               "--manifest", str(manifest), "--sha256", digest]
        result = subprocess.run(cmd, cwd=self.base, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f"INSTALLED_RELEASE_OK SHA256={digest} FILES=3", result.stdout)
        self.assertFalse((payload / "release").exists())
        (payload / "packages/bootstrap/src/StartupPlan.php").write_bytes(b"changed")
        blocked = subprocess.run(cmd, cwd=self.base, capture_output=True, text=True)
        self.assertEqual(blocked.returncode, 1)
        self.assertIn("SHA-256 mismatch", blocked.stderr)
        self.assertEqual(blocked.stdout, "")

    def test_read_only_without_git_or_runtime(self):
        with patch("subprocess.Popen", side_effect=AssertionError):
            self.assertEqual(self.check(), 1)
        self.assertEqual(self.manifest.read_bytes(), self.data)
        self.assertEqual(self.path.read_bytes(), b"<?php exit(1);\n")

    def test_missing_and_unlisted_entries(self):
        extra = self.root / ".extra"
        extra.write_bytes(b"unexpected")
        with self.assertRaises(ValueError):
            self.check()
        extra.unlink()
        extra.mkdir()
        with self.assertRaises(ValueError):
            self.check()
        extra.rmdir()
        self.path.unlink()
        with self.assertRaises(ValueError):
            self.check()

    def test_untrusted_or_invalid_manifest(self):
        for pin in (None, "", self.digest.upper(), self.digest[:-1], "0" * 64):
            with self.subTest(pin=pin), self.assertRaises(ValueError):
                contract.verify_installed(self.root, self.manifest, pin)
        self.manifest.write_bytes(self.data.rstrip(b"\n"))
        with self.assertRaisesRegex(ValueError, "digest"):
            self.check()
        for bad in (b"", self.data * 2, self.data.replace(b"\n", b"\r\n"),
                    self.data.replace(b"sample", b".."), b"x" * (contract.MAX_MANIFEST + 1)):
            with self.subTest(length=len(bad)), self.assertRaises(ValueError):
                self.manifest.write_bytes(bad)
                self.digest = hashlib.sha256(bad).hexdigest()
                self.check()

    def test_exact_case_and_size_limits(self):
        for limit in ("MAX_FILE", "MAX_TOTAL"):
            with patch.object(contract, limit, 1), self.assertRaises(ValueError):
                self.check()
        self.path.rename(self.path.with_name("Engine.php"))
        with self.assertRaises(ValueError):
            self.check()

    def test_linked_payload_files_rejected(self):
        try:
            os.link(self.path, self.base / "alias")
        except PermissionError:
            if os.name == "nt":
                self.skipTest("Hard links not permitted by this Windows environment")
            raise
        with self.assertRaises(ValueError):
            self.check()

    @unittest.skipIf(os.name == "nt", "Creating symlinks may require Windows privileges")
    def test_symlinks_are_not_followed(self):
        for original in (self.root, self.path.parent, self.path, self.manifest):
            with self.subTest(path=original):
                saved = self.base / "original"
                original.rename(saved)
                original.symlink_to(saved)
                with self.assertRaises(ValueError):
                    self.check()
                original.unlink()
                saved.rename(original)

    @unittest.skipUnless(hasattr(os, "mkfifo"), "FIFO requires POSIX")
    def test_fifo_rejected_before_read(self):
        self.path.unlink()
        os.mkfifo(self.path)
        with self.assertRaises(ValueError):
            self.check()
