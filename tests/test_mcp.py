"""Exercise the exact STD-012 candidate independently of the repository."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from mcp_candidate import build, FILES
from release_manifest import verify

DIGEST = 'b68502473d9c23e557f2f9e0baed3c29a6db4cd3a81564a9bc1fc451f03257f3'


class McpCandidate(unittest.TestCase):
    def test_exact_files(self):
        with tempfile.TemporaryDirectory() as work:
            snapshot = Path(work) / 'candidate'
            self.assertEqual(build(ROOT, snapshot), DIGEST)
            files = {p.relative_to(snapshot).as_posix() for p in snapshot.rglob('*') if p.is_file()}
            self.assertEqual(files, set(FILES) | {'release/manifest.tsv'})
            with self.assertRaises(FileExistsError):
                build(ROOT, snapshot)
            for name in sorted(files):
                with self.subTest(path=name):
                    target = snapshot / name
                    saved = target.read_bytes()
                    target.write_bytes(saved + b'!')
                    with self.assertRaises(ValueError):
                        verify(snapshot, tracked=False)
                    target.write_bytes(saved)
            self.assertEqual(verify(snapshot, tracked=False), DIGEST)

    @unittest.skipUnless(shutil.which('php'), 'PHP required')
    def test_isolated_tools(self):
        with tempfile.TemporaryDirectory() as work:
            snapshot = Path(work) / 'candidate'
            build(ROOT, snapshot)
            suite = snapshot / 'packages/mcp/tests/contract.php'
            suite.parent.mkdir()
            shutil.copyfile(ROOT / 'packages/mcp/tests/contract.php', suite)
            subprocess.run(['php', '-n', str(suite)], cwd=snapshot, check=True, timeout=15)
