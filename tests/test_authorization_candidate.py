"""Az STD-006 háromfájlos jelöltje és telepítése külön alkalmazásba."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from authorization_candidate import build
from release_manifest import verify_installed

REVIEW = ROOT / 'review/authorization'
DIGEST = '5160c99aeefc2aef4f1e80504cf6ac6710619ba1cf9d2946481f7e95ecb80af3'
PAYLOAD = {'json/standards/source-license.json', 'packages/authorization/composer.json',
           'packages/authorization/src/PermissionGate.php'}


class AuthorizationCandidate(unittest.TestCase):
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

    def test_review_identity(self):
        bom = json.loads((REVIEW / 'bom.json').read_bytes())
        component, = bom['components']
        self.assertEqual((component['name'], component['version']),
                         ('zenit-tools/authorization', '0.1.0-rc.1'))
        self.assertEqual(component['licenses'], [{'license': {'id': 'BSL-1.0'}}])
        props = {p['name']: p['value'] for p in component['properties']}
        self.assertEqual(props['standard'], 'STD-006')
        self.assertEqual(props['source.commit'], 'ffefc757caf82143b6bc0c17506e2744aafdf601')
        self.assertEqual(json.loads(props['platform']), {'php': '>=7.1'})
        self.assertEqual(bom['properties'], [{'name': 'manifest.sha256', 'value': DIGEST}])

    def test_altered_inputs_rejected_before_staging(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work) / 'checkout'
            root.mkdir()
            shutil.copy(ROOT / 'LICENSE', root)
            for folder in ('review', 'json', 'docs', 'packages'):
                shutil.copytree(ROOT / folder, root / folder,
                                ignore=shutil.ignore_patterns('node_modules', 'vendor'))
            files = sorted(PAYLOAD) + ['review/authorization/' + name for name in
                                       ('manifest.tsv', 'manifest.sha256', 'bom.json')]
            for name in files + ['review/packages.json']:
                with self.subTest(path=name):
                    path = root / name
                    saved = path.read_bytes()
                    if name == 'review/packages.json':
                        packages = json.loads(saved)
                        packages['authorization']['version'] = '0.1.0-rc.2'
                        path.write_bytes(json.dumps(packages).encode())
                    else:
                        path.write_bytes(saved + b' ')
                    with self.assertRaises(ValueError):
                        build(root, root / 'candidate')
                    self.assertFalse((root / 'candidate').exists())
                    path.write_bytes(saved)

    @unittest.skipUnless(shutil.which('php'), 'PHP required')
    def test_in_isolated_consumer(self):
        with tempfile.TemporaryDirectory() as work:
            target = Path(work) / 'consumer'
            build(ROOT, target)
            # Az ellenőrzött csomagot futtatjuk, a forrásfa osztályát nem töltjük be.
            test = Path(work) / 'tests/contract.php'
            test.parent.mkdir()
            shutil.copy(ROOT / 'packages/authorization/tests/contract.php', test)
            shutil.copytree(target / 'packages/authorization/src', Path(work) / 'src')
            subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', str(test)],
                           cwd=work, check=True, timeout=15)
            self.assertEqual(verify_installed(target, REVIEW / 'manifest.tsv', DIGEST), 3)
