"""Verify the standalone authentication release and a consumer outside the checkout."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from authentication_candidate import build
from release_manifest import verify, verify_installed

REVIEW = ROOT / 'review/authentication'
DIGEST = '099aa553b3417c6ee32222bca3645de6fd004bfd9079689c7d59c1d987add18a'
PAYLOAD = {'json/standards/source-license.json', 'packages/authentication/composer.json',
           'packages/authentication/src/Authentication.php'}


class AuthenticationCandidate(unittest.TestCase):
    def test_active_authentication_release(self):
        self.assertEqual(verify(ROOT, tracked=False), DIGEST)
        self.assertEqual((ROOT / 'release/manifest.tsv').read_bytes(),
                         (REVIEW / 'manifest.tsv').read_bytes())

    def test_exact_standalone_payload(self):
        active = (ROOT / 'release/manifest.tsv').read_bytes()
        with tempfile.TemporaryDirectory() as work:
            target = Path(work) / 'candidate'
            self.assertEqual(build(ROOT, target), DIGEST)
            self.assertEqual({p.relative_to(target).as_posix() for p in target.rglob('*') if p.is_file()},
                             PAYLOAD)
            self.assertEqual(verify_installed(target, REVIEW / 'manifest.tsv', DIGEST), 3)
            self.assertEqual((ROOT / 'release/manifest.tsv').read_bytes(), active)
            with self.assertRaises(FileExistsError):
                build(ROOT, target)
            for name in sorted(PAYLOAD):
                with self.subTest(path=name):
                    path = target / name
                    saved = path.read_bytes()
                    path.write_bytes(saved + b'!')
                    with self.assertRaises(ValueError):
                        verify_installed(target, REVIEW / 'manifest.tsv', DIGEST)
                    path.write_bytes(saved)
            (target / 'unexpected.php').write_bytes(b'<?php')
            with self.assertRaises(ValueError):
                verify_installed(target, REVIEW / 'manifest.tsv', DIGEST)

    def test_changed_inputs_rejected_before_staging(self):
        with tempfile.TemporaryDirectory() as work:
            checkout = Path(work) / 'checkout'
            checkout.mkdir()
            shutil.copy(ROOT / 'LICENSE', checkout)
            for folder in ('review', 'json', 'docs', 'packages'):
                shutil.copytree(ROOT / folder, checkout / folder,
                                ignore=shutil.ignore_patterns('node_modules', 'vendor'))
            review_files = ['review/authentication/' + name
                            for name in ('manifest.tsv', 'manifest.sha256', 'bom.json')]
            for name in review_files + sorted(PAYLOAD) + ['review/packages.json']:
                with self.subTest(path=name):
                    path = checkout / name
                    saved = path.read_bytes()
                    if name == 'review/packages.json':
                        metadata = json.loads(saved)
                        metadata['authentication']['version'] = '0.1.0-rc.2'
                        path.write_bytes(json.dumps(metadata).encode())
                    else:
                        path.write_bytes(saved + b' ')
                    with self.assertRaises(ValueError):
                        build(checkout, checkout / 'candidate')
                    self.assertFalse((checkout / 'candidate').exists())
                    path.write_bytes(saved)

    @unittest.skipUnless(shutil.which('php'), 'PHP required')
    def test_independent_authentication_consumer(self):
        with tempfile.TemporaryDirectory() as work:
            target = Path(work) / 'example'
            build(ROOT, target)
            subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', SMOKE],
                           cwd=target, check=True, timeout=15)


SMOKE = r'''
namespace LibraryExample;
require 'packages/authentication/src/Authentication.php';
use ZenitTools\Authentication\Authentication;
$verify = static function () {
    return ['issuer' => 'library', 'subject' => '0', 'active' => true,
            'expiresAt' => 101, 'extra' => 'not part of the identity'];
};
$identity = Authentication::authenticate('library', $verify, 100);
if ($identity !== ['issuer' => 'library', 'subject' => '0', 'expiresAt' => 101]) exit(2);
if (Authentication::authenticate('library', $verify, 101) !== null) exit(3);
if (Authentication::authenticate('museum', $verify, 100) !== null) exit(4);
$unavailable = static function () { throw new \RuntimeException('unavailable'); };
if (Authentication::authenticate('library', $unavailable, 100) !== null) exit(5);
if (Authentication::logout($unavailable) !== false) exit(6);
if (!Authentication::logout(static function () { return true; })) exit(7);
'''
