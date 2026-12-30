"""Rehearse the standalone STD-001 distribution in a fresh temporary directory."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify
from review_candidates import SECRET, encode

ROOT = Path(__file__).resolve().parents[1]
SOURCE = '091e72990ad042efd1c78450c6a926dd17e2ecf7'
FILES = ('json/standards/source-license.json', 'packages/bootstrap/composer.json',
         'packages/bootstrap/src/StartupPlan.php')


def review(root):
    package = json.loads(safe_file(root, FILES[1]).read_bytes())
    version = json.loads(safe_file(root, 'review/packages.json').read_bytes())['bootstrap']
    if (version != {'standard': 'STD-001', 'version': '0.1.0-rc.1', 'runtime': ['StartupPlan.php']}
            or package['name'] != 'zenit-tools/bootstrap' or package['license'] != 'BSL-1.0'
            or package['require'] != {'php': '>=7.1'}):
        raise ValueError('Review the package identity and dependencies')
    notice = json.loads(safe_file(root, FILES[0]).read_bytes())
    if notice != {'spdx': 'BSL-1.0', 'text': safe_file(root, 'LICENSE').read_text(encoding='utf-8')}:
        raise ValueError('License mismatch')
    manifest = generate(root, FILES)
    if any(SECRET.search(safe_file(root, path).read_bytes()) for path in FILES):
        raise ValueError('Review possible sensitive data')
    digest = hashlib.sha256(manifest).hexdigest()
    bom = {
        'bomFormat': 'CycloneDX', 'specVersion': '1.5', 'version': 1,
        'components': [{
            'type': 'library', 'name': package['name'], 'version': version['version'],
            'licenses': [{'license': {'id': package['license']}}],
            'properties': [
                {'name': 'standard', 'value': version['standard']},
                {'name': 'platform', 'value': 'PHP >=7.1'},
                {'name': 'entrypoint', 'value': r'ZenitTools\Bootstrap\StartupPlan::prepare'},
                {'name': 'source.commit', 'value': SOURCE},
            ],
        }],
        'properties': [{'name': 'manifest.sha256', 'value': digest}],
    }
    return {'manifest.tsv': manifest, 'manifest.sha256': (digest + '  manifest.tsv\n').encode(),
            'bom.json': encode(bom)}


def build(root, destination):
    """Check all review inputs before staging a new disposable snapshot."""
    packet = review(root)
    for name, data in packet.items():
        if safe_file(root, 'review/bootstrap/' + name).read_bytes() != data:
            raise ValueError('STD-001 review mismatch: ' + name)
    destination.mkdir()
    for path in FILES:
        target = destination / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(safe_file(root, path).read_bytes())
    (destination / 'release').mkdir()
    (destination / 'release/manifest.tsv').write_bytes(packet['manifest.tsv'])
    return verify(destination, tracked=False)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        print('STD-001 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
