"""Verify the standalone session release and a consumer outside the checkout."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from session_candidate import build
from release_manifest import verify, verify_installed

REVIEW = ROOT / 'review/session'
DIGEST = '692471c1b035d671fb2c49f763d1a468d4606a01ee3eee10ae1854d00fcf9905'
PAYLOAD = {'json/standards/source-license.json', 'packages/session/composer.json',
           'packages/session/src/SessionLifecycle.php'}


class SessionCandidate(unittest.TestCase):
    def test_active_session_release(self):
        self.assertEqual(verify(ROOT, tracked=False), DIGEST)
        self.assertEqual((ROOT / 'release/manifest.tsv').read_bytes(),
                         (REVIEW / 'manifest.tsv').read_bytes())

    def test_review_identity(self):
        bom = json.loads((REVIEW / 'bom.json').read_bytes())
        component, = bom['components']
        self.assertEqual((component['name'], component['version']),
                         ('zenit-tools/session', '0.1.0-rc.1'))
        self.assertEqual(component['licenses'], [{'license': {'id': 'BSL-1.0'}}])
        props = {p['name']: p['value'] for p in component['properties']}
        self.assertEqual(props['standard'], 'STD-005')
        self.assertEqual(props['source.commit'], '72bc5cfabbd9fdcb82d3afbb9525c63a197caf97')
        self.assertEqual(json.loads(props['platform']), {'php': '>=7.1', 'ext-session': '*'})
        self.assertEqual(bom['properties'], [{'name': 'manifest.sha256', 'value': DIGEST}])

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
            review_files = ['review/session/' + name
                            for name in ('manifest.tsv', 'manifest.sha256', 'bom.json')]
            for name in review_files + sorted(PAYLOAD) + ['review/packages.json']:
                with self.subTest(path=name):
                    path = checkout / name
                    saved = path.read_bytes()
                    if name == 'review/packages.json':
                        metadata = json.loads(saved)
                        metadata['session']['version'] = '0.1.0-rc.2'
                        path.write_bytes(json.dumps(metadata).encode())
                    else:
                        path.write_bytes(saved + b' ')
                    with self.assertRaises(ValueError):
                        build(checkout, checkout / 'candidate')
                    self.assertFalse((checkout / 'candidate').exists())
                    path.write_bytes(saved)

    @unittest.skipUnless(shutil.which('php'), 'PHP required')
    def test_independent_session_consumer(self):
        with tempfile.TemporaryDirectory() as work:
            target = Path(work) / 'example'
            build(ROOT, target)
            storage = Path(work) / 'sessions'
            storage.mkdir()
            subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', SMOKE, str(storage)],
                           cwd=target, check=True, timeout=15)
            self.assertEqual(verify_installed(target, REVIEW / 'manifest.tsv', DIGEST), 3)


SMOKE = r'''
namespace LibraryExample;
require 'packages/session/src/SessionLifecycle.php';
use ZenitTools\Session\SessionLifecycle as Session;
session_save_path($argv[1]);
session_name('example');
session_set_cookie_params(3600, '/library/');
if (Session::rotate() || Session::destroy() || !Session::start(true)) exit(2);
$cookie = session_get_cookie_params();
if (!$cookie['secure'] || !$cookie['httponly'] || $cookie['path'] !== '/library/'
    || $cookie['lifetime'] !== 3600 || session_name() !== 'example') exit(3);
if (!ini_get('session.use_only_cookies') || !ini_get('session.use_strict_mode')
    || ini_get('session.use_trans_sid')) exit(4);
if (PHP_VERSION_ID >= 70300 && $cookie['samesite'] !== 'Lax') exit(5);
$first = session_id();
$_SESSION['item'] = 'example';
if (!Session::rotate() || session_id() === $first || $_SESSION['item'] !== 'example') exit(6);
$next = session_id();
if (!session_write_close()) exit(7);
session_id($first);
if (!Session::start(true) || session_id() === $first || $_SESSION !== []) exit(8);
if (!Session::destroy()) exit(9);
session_id($next);
if (!Session::start(true) || ($_SESSION['item'] ?? null) !== 'example') exit(10);
if (!Session::validUntil(100, 99) || Session::validUntil(100, 100)
    || Session::validUntil(100, 101) || Session::validUntil(0, -1)) exit(11);
if (!Session::destroy() || $_SESSION !== []) exit(12);
session_id($next);
if (!Session::start(true) || session_id() === $next || $_SESSION !== []) exit(13);
if (!Session::destroy()) exit(14);
'''
