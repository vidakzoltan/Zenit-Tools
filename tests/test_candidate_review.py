"""Check reviewed bytes and install each candidate in a fresh, unrelated consumer."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from review_candidates import packet
from authentication_candidate import build as build_authentication
from authorization_candidate import build as build_authorization
from bootstrap_candidate import build
from configuration_candidate import build as build_configuration
from database_candidate import FILES as DATABASE_FILES, build as build_database
from release_manifest import verify
from session_candidate import build as build_session


class CandidateReview(unittest.TestCase):
    def test_database_release(self):
        with tempfile.TemporaryDirectory() as work:
            snapshot = Path(work) / 'candidate'
            digest = build_database(ROOT, snapshot)
            self.assertEqual(digest, '077abc1359cbbbff48084b1e359885b2f930307a9332d8d91a95743a771afcba')
            self.assertEqual(verify(snapshot, tracked=False), digest)
            self.assertEqual((snapshot / 'release/manifest.tsv').read_bytes(),
                             (ROOT / 'review/database/manifest.tsv').read_bytes())
            self.assertEqual({p.relative_to(snapshot).as_posix() for p in snapshot.rglob('*') if p.is_file()},
                             set(DATABASE_FILES) | {'release/manifest.tsv'})
            with self.assertRaises(FileExistsError):
                build_database(ROOT, snapshot)
            for name in DATABASE_FILES + ['release/manifest.tsv']:
                with self.subTest(path=name):
                    target = snapshot / name
                    saved = target.read_bytes()
                    target.write_bytes(saved + b'!')
                    with self.assertRaises(ValueError):
                        verify(snapshot, tracked=False)
                    target.write_bytes(saved)
            self.assertEqual(verify(snapshot, tracked=False), digest)

    def test_bootstrap_release(self):
        with tempfile.TemporaryDirectory() as work:
            snapshot = Path(work) / 'candidate'
            digest = build(ROOT, snapshot)
            self.assertEqual(digest, '44f72565962ab6fd635a8edc84d9498555013e492d74532462d35d0097144d09')
            self.assertEqual(verify(snapshot, tracked=False), digest)
            self.assertEqual((snapshot / 'release/manifest.tsv').read_bytes(),
                             (ROOT / 'review/bootstrap/manifest.tsv').read_bytes())
            self.assertFalse((snapshot / 'packages/database').exists())
            with self.assertRaises(FileExistsError):
                build(ROOT, snapshot)
            source = snapshot / 'packages/bootstrap/src/StartupPlan.php'
            source.write_bytes(b'changed')
            with self.assertRaises(ValueError):
                verify(snapshot, tracked=False)

    @unittest.skipUnless(shutil.which('php'), 'PHP required')
    def test_standalone_bootstrap(self):
        with tempfile.TemporaryDirectory() as work:
            snapshot = Path(work) / 'standalone'
            build(ROOT, snapshot)
            subprocess.run(['php', '-n', '-r', STANDALONE_SMOKE], cwd=snapshot, check=True, timeout=15)

    def test_exact_packet(self):
        for name, expected in packet(ROOT).items():
            self.assertEqual((ROOT / 'review' / name).read_bytes(), expected, name)
        packages = json.loads((ROOT / 'review/packages.json').read_bytes())
        sources = {f'packages/{name}/src/{file}' for name, pkg in packages.items() for file in pkg['runtime']}
        available = {p.relative_to(ROOT).as_posix() for p in (ROOT / 'packages').glob('*/src/**/*') if p.is_file()}
        self.assertEqual(available, sources)
        with tempfile.TemporaryDirectory() as work:
            checkout = Path(work)
            for path in ['LICENSE', 'json', 'review', 'docs', 'packages']:
                dest = checkout / path
                if path == 'LICENSE':
                    shutil.copy(ROOT / path, dest)
                else:
                    shutil.copytree(ROOT / path, dest, ignore=shutil.ignore_patterns('node_modules', 'vendor'))
            (checkout / 'packages/bootstrap/src/StartupPlan.php').write_bytes(b'changed')
            self.assertNotEqual(packet(checkout)['candidate.tsv'], packet(ROOT)['candidate.tsv'])
            (checkout / 'json/standards/source-license.json').write_bytes(b'{}')
            with self.assertRaises(ValueError):
                packet(checkout)

    @unittest.skipUnless(shutil.which('node'), 'Node is required')
    def test_browser_consumers(self):
        subprocess.run(['node', '--test', 'packages/user-preferences/tests/preference.test.js',
                        'packages/error-handling/tests/browser-json-response.test.js',
                        'packages/chart-diagram-engine/tests/chart-engine.test.js'], cwd=ROOT, check=True)
        for descriptor in sorted((ROOT / 'packages').glob('*/package.json')):
            with self.subTest(package=descriptor.parent.name), tempfile.TemporaryDirectory() as work:
                name = json.loads(descriptor.read_bytes())['name']
                dest = Path(work) / 'node_modules' / name
                shutil.copytree(descriptor.parent / 'src', dest / 'src')
                shutil.copy(descriptor, dest)
                shutil.copy(ROOT / 'LICENSE', dest)
                test = 'const api = await import(' + json.dumps(name) + '); if (!Object.keys(api).length) process.exit(1);'
                subprocess.run(['node', '--input-type=module', '-e', test], cwd=work, check=True)

    @unittest.skipUnless(shutil.which('composer') and shutil.which('php'), 'Composer and PHP required')
    def test_composer_consumers(self):
        packages = json.loads((ROOT / 'review/packages.json').read_bytes())
        standalone = {'bootstrap': build, 'database': build_database,
                      'configuration': build_configuration, 'authentication': build_authentication,
                      'session': build_session, 'authorization': build_authorization}
        for descriptor in sorted((ROOT / 'packages').glob('*/composer.json')):
            with self.subTest(package=descriptor.parent.name), tempfile.TemporaryDirectory() as work:
                manifest = json.loads(descriptor.read_bytes())
                name = manifest['name']
                config = packages[descriptor.parent.name]
                dest = Path(work) / 'source'
                if descriptor.parent.name in standalone:
                    snapshot = Path(work) / 'candidate'
                    standalone[descriptor.parent.name](ROOT, snapshot)
                    shutil.copytree(snapshot / 'packages' / descriptor.parent.name, dest)
                    notice = json.loads((snapshot / 'json/standards/source-license.json').read_bytes())
                    (dest / 'LICENSE').write_bytes(notice['text'].encode('utf-8'))
                    shutil.rmtree(snapshot)
                else:
                    shutil.copytree(descriptor.parent / 'src', dest / 'src')
                    shutil.copy(descriptor, dest)
                    shutil.copy(ROOT / 'LICENSE', dest)
                consumer = {
                    'name': 'example/consumer',
                    'repositories': [{'type': 'path', 'url': 'source', 'options': {
                        'symlink': False, 'versions': {name: config['version']}}}, {'packagist.org': False}],
                    'require': {name: config['version']},
                }
                (Path(work) / 'composer.json').write_text(json.dumps(consumer), encoding='utf-8')
                subprocess.run(['composer', 'install', '--no-plugins', '--no-scripts', '--no-interaction',
                                '--no-progress', '--quiet'], cwd=work, check=True, timeout=60,
                               env=dict(os.environ, COMPOSER_DISABLE_NETWORK='1'))
                prefix = next(iter(manifest['autoload']['psr-4']))
                classes = [prefix + Path(f).stem for f in config['runtime'] if f.endswith('.php')]
                shutil.rmtree(dest)
                subprocess.run(['php', '-r',
                                'require "vendor/autoload.php"; foreach (array_slice($argv,1) as $c) '
                                '{if (!class_exists($c) && !interface_exists($c)) exit(2);}', '--', *classes],
                               cwd=work, check=True)
                if descriptor.parent.name == 'bootstrap':
                    subprocess.run(['php', '-r', BOOTSTRAP_SMOKE], cwd=work, check=True)
                if descriptor.parent.name == 'database':
                    subprocess.run(['php', '-r', DATABASE_SMOKE], cwd=work, check=True)
                if descriptor.parent.name == 'configuration':
                    subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', CONFIGURATION_SMOKE],
                                   cwd=work, check=True, timeout=15)
                if descriptor.parent.name == 'authentication':
                    subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', AUTHENTICATION_SMOKE],
                                   cwd=work, check=True, timeout=15)
                if descriptor.parent.name == 'session':
                    subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', SESSION_SMOKE],
                                   cwd=work, check=True, timeout=15)
                if descriptor.parent.name == 'authorization':
                    subprocess.run(['php', '-n', '-d', 'allow_url_fopen=0', '-r', AUTHORIZATION_SMOKE],
                                   cwd=work, check=True, timeout=15)


AUTHORIZATION_SMOKE = r'''
namespace GalleryExample;
require 'vendor/autoload.php';
use ZenitTools\Authorization\PermissionGate;
$grants = ['gallery' => ['open' => ['guide'], 'edit' => ['curator']]];
if (!PermissionGate::can('guide', 'open', 'gallery', $grants)
    || PermissionGate::can('guide', 'edit', 'gallery', $grants)
    || PermissionGate::can('guide', 'open', 'studio', $grants)) exit(2);
'''


SESSION_SMOKE = r'''
require 'vendor/autoload.php';
use ZenitTools\Session\SessionLifecycle as Session;
session_save_path(getcwd());
session_name('example');
if (!Session::start(true, true) || session_cache_limiter() !== '') exit(2);
$_SESSION['item'] = 'example';
$before = session_id();
if (!Session::rotate() || session_id() === $before || $_SESSION['item'] !== 'example') exit(3);
if (!Session::validUntil(100, 99) || Session::validUntil(100, 100)) exit(4);
if (!Session::destroy() || $_SESSION !== []) exit(5);
'''


AUTHENTICATION_SMOKE = r'''
namespace MuseumExample;
require 'vendor/autoload.php';
use ZenitTools\Authentication\Authentication;
$verify = static function () {
    return ['issuer' => 'museum', 'subject' => 'reader', 'active' => true, 'expiresAt' => 101];
};
if (Authentication::authenticate('museum', $verify, 100) !==
    ['issuer' => 'museum', 'subject' => 'reader', 'expiresAt' => 101]) exit(2);
if (Authentication::authenticate('museum', $verify, 101) !== null) exit(3);
if (Authentication::logout(static function () { return 1; }) !== false) exit(4);
'''


CONFIGURATION_SMOKE = r'''
namespace CatalogExample;
require "vendor/autoload.php";
use ZenitTools\Configuration\EnvironmentSettings;
putenv('CATALOG_TITLE=  Spring  ');
putenv('CATALOG_PREVIEW= 1 ');
if (EnvironmentSettings::text('CATALOG_TITLE') !== 'Spring'
    || EnvironmentSettings::enabled('CATALOG_PREVIEW')) exit(2);
putenv('CATALOG_PREVIEW=1');
if (!EnvironmentSettings::enabled('CATALOG_PREVIEW')) exit(3);
'''


STANDALONE_SMOKE = r'''
namespace ArchiveExample;
use ZenitTools\Bootstrap\StartupPlan;
require 'packages/bootstrap/src/StartupPlan.php';
$root = sys_get_temp_dir() . '/catalog-' . bin2hex(random_bytes(6));
if (!mkdir($root, 0700)) exit(2);
try {
    file_put_contents($root . '/settings.php', '<?php return ["limit" => 12];');
    $inputs = ['settings' => ['settings.php'], 'plugins' => []];
    $plan = StartupPlan::prepare($root, $inputs, ['standard']);
    $config = require $plan['settings'][0];
    if ($config['limit'] !== 12 || $plan['plugins'] !== []) throw new \LogicException('Invalid settings');
    try {
        StartupPlan::prepare($root, $inputs, ['absent_example_extension']);
        throw new \LogicException('Missing extension accepted');
    } catch (\RuntimeException $error) {
        if ($error->getMessage() !== 'BOOTSTRAP_EXTENSION_UNAVAILABLE') throw $error;
    }
} finally {
    unlink($root . '/settings.php');
    rmdir($root);
}
'''


BOOTSTRAP_SMOKE = r'''
namespace ShopExample;
use RuntimeException;
require "vendor/autoload.php";
use ZenitTools\Bootstrap\StartupPlan;
$steps = ['entry' => ['first.php'], 'core' => ['last.php']];
$history = [];
file_put_contents('first.php', '<?php $history[] = "first";');
try {
    StartupPlan::prepare(getcwd(), $steps);
    exit(6);
} catch (RuntimeException $error) {
    if ($error->getMessage() !== 'BOOTSTRAP_FILE_UNAVAILABLE' || $history !== []) exit(7);
}
file_put_contents('last.php', '<?php $history[] = "last";');
$plan = StartupPlan::prepare(getcwd(), $steps, ['standard']);
if ($history !== []) exit(8);
require $plan['entry'][0];
$history[] = 'caller';
require $plan['core'][0];
if ($history !== ['first', 'caller', 'last']) exit(9);
'''


DATABASE_SMOKE = r'''
require "vendor/autoload.php";
use ZenitTools\Database\ConnectionFactory;
use ZenitTools\Database\Queries;
use ZenitTools\Database\Transactions;
if (ConnectionFactory::mysqlDsn(['host'=>'db.test', 'name'=>'items']) !==
    'mysql:host=db.test;port=3306;dbname=items;charset=utf8mb4') exit(3);
$db = new PDO('sqlite::memory:');
$db->exec('CREATE TABLE items (id INT PRIMARY KEY)');
$q = new Queries($db);
Transactions::run($db, fn() => $q->affected('INSERT INTO items VALUES (?)', [1]));
try {
    Transactions::run($db, function () use ($q) {
        $q->affected('INSERT INTO items VALUES (?)', [2]);
        throw new RuntimeException('fixture');
    });
    exit(4);
} catch (RuntimeException $e) {
    if ($e->getMessage() !== 'fixture') throw $e;
}
if ($db->inTransaction() || $q->all('SELECT id FROM items') !== [['id' => 1]]) exit(5);
'''
