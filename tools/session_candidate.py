"""Reproduce the three-file STD-005 proposal without writing to the release directory."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify_installed
from review_candidates import encode, packet

ROOT = Path(__file__).resolve().parents[1]
SOURCE = '72bc5cfabbd9fdcb82d3afbb9525c63a197caf97'
DIGEST = '692471c1b035d671fb2c49f763d1a468d4606a01ee3eee10ae1854d00fcf9905'
FILES = ('json/standards/source-license.json', 'packages/session/composer.json',
         'packages/session/src/SessionLifecycle.php')


def review(root):
    """Reuse the aggregate license, dependency, registry and sensitive data checks."""
    inventory = json.loads(packet(root)['bom.json'])
    component, = [c for c in inventory['components'] if c['name'] == 'zenit-tools/session']
    identity = json.loads(safe_file(root, 'review/packages.json').read_bytes())['session']
    if identity != {'standard': 'STD-005', 'version': '0.1.0-rc.1', 'runtime': ['SessionLifecycle.php']}:
        raise ValueError('Unexpected STD-005 version or runtime')
    descriptor = json.loads(safe_file(root, 'packages/session/composer.json').read_bytes())
    if descriptor.get('require') != {'php': '>=7.1', 'ext-session': '*'}:
        raise ValueError('Unexpected STD-005 platform requirements')
    manifest = generate(root, FILES)
    if hashlib.sha256(manifest).hexdigest() != DIGEST:
        raise ValueError('STD-005 files differ from the pinned source')
    component['properties'].append({'name': 'source.commit', 'value': SOURCE})
    inventory['components'] = [component]
    inventory['properties'] = [{'name': 'manifest.sha256', 'value': DIGEST}]
    return {'manifest.tsv': manifest, 'manifest.sha256': (DIGEST + '  manifest.tsv\n').encode(),
            'bom.json': encode(inventory)}


def build(root, destination):
    """Check the review first, then verify the isolated payload against the external manifest."""
    for name, data in review(root).items():
        if safe_file(root, 'review/session/' + name).read_bytes() != data:
            raise ValueError('STD-005 review mismatch: ' + name)
    destination.mkdir()
    for name in FILES:
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(safe_file(root, name).read_bytes())
    verify_installed(destination, root / 'review/session/manifest.tsv', DIGEST)
    return DIGEST


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        print('STD-005 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
