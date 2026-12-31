"""Verify the standalone configuration release and a consumer outside the checkout."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from configuration_candidate import build
from release_manifest import verify, verify_installed

REVIEW = ROOT / 'review/configuration'
DIGEST = '234d09968989de85152287d8e9eb070cbf77e1ab9d140b78171f3ca16a2b6b10'
PAYLOAD = {'json/standards/source-license.json', 'packages/configuration/composer.json',
           'packages/configuration/src/EnvironmentSettings.php'}


class ConfigurationCandidate(unittest.TestCase):
    def test_active_configuration_release(self):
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
            with self.assertRaises(FileExistsError):
                build(ROOT, target)
            self.assertEqual((ROOT / 'release/manifest.tsv').read_bytes(), active)
            for name in sorted(PAYLOAD):
                with self.subTest(path=name):
                    path = target / name
                    saved = path.read_bytes()
                    path.write_bytes(saved + b'!')
                    with self.assertRaises(ValueError):
                        verify_installed(target, REVIEW / 'manifest.tsv', DIGEST)
                    path.write_bytes(saved)

    def test_changed_inputs_rejected_before_staging(self):
        with tempfile.TemporaryDirectory() as work:
            checkout = Path(work) / 'checkout'
            checkout.mkdir()
            shutil.copy(ROOT / 'LICENSE', checkout)
            for folder in ('review', 'json', 'docs', 'packages'):
                shutil.copytree(ROOT / folder, checkout / folder,
                                ignore=shutil.ignore_patterns('node_modules', 'vendor'))
            review_files = ['review/configuration/' + name
                            for name in ('manifest.tsv', 'manifest.sha256', 'bom.json')]
            for name in review_files + sorted(PAYLOAD):
                with self.subTest(name=name):
                    path = checkout / name
                    saved = path.read_bytes()
                    path.write_bytes(saved + b' ')
                    with self.assertRaises(ValueError):
                        build(checkout, checkout / 'candidate')
                    self.assertFalse((checkout / 'candidate').exists())
                    path.write_bytes(saved)

    @unittest.skipUnless(shutil.which('php'), 'PHP required')
    def test_independent_configuration_consumer(self):
        with tempfile.TemporaryDirectory() as work:
            target = Path(work) / 'example'
            build(ROOT, target)
            subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', SMOKE],
                           cwd=target, check=True, timeout=15)


SMOKE = r'''
namespace WarehouseExample;
require 'packages/configuration/src/EnvironmentSettings.php';
use UnexpectedValueException;
use ZenitTools\Configuration\EnvironmentSettings as Settings;
$values = ['LABEL' => '  Example ', 'NOTE' => '', 'SYNC' => '1', 'DEBUG' => ' 1 '];
$read = static function ($key) use ($values) { return $values[$key] ?? false; };
if (Settings::text('LABEL', '', $read) !== 'Example'
    || Settings::text('NOTE', 'fallback', $read) !== ''
    || Settings::text('MISSING', ' default ', $read) !== ' default '
    || !Settings::enabled('SYNC', $read) || Settings::enabled('DEBUG', $read)) exit(2);
try {
    Settings::text('LABEL', '', static function () { return 123; });
    exit(3);
} catch (UnexpectedValueException $e) {
    if ($e->getMessage() !== 'CONFIGURATION_SOURCE_INVALID') exit(4);
}
'''
