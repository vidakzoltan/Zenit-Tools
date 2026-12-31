"""Reproduce the three-file STD-003 proposal without writing to the release directory."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify_installed
from review_candidates import encode, packet

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'db659f01538fd5c0ba7a907a47be1fac93fc820d'
DIGEST = '234d09968989de85152287d8e9eb070cbf77e1ab9d140b78171f3ca16a2b6b10'
FILES = ('json/standards/source-license.json', 'packages/configuration/composer.json',
         'packages/configuration/src/EnvironmentSettings.php')


def review(root):
    """Reuse the aggregate license, dependency, registry and sensitive data checks."""
    inventory = json.loads(packet(root)['bom.json'])
    component, = [c for c in inventory['components'] if c['name'] == 'zenit-tools/configuration']
    identity = json.loads(safe_file(root, 'review/packages.json').read_bytes())['configuration']
    if identity != {'standard': 'STD-003', 'version': '0.1.0-rc.1', 'runtime': ['EnvironmentSettings.php']}:
        raise ValueError('Unexpected STD-003 version or runtime')
    manifest = generate(root, FILES)
    if hashlib.sha256(manifest).hexdigest() != DIGEST:
        raise ValueError('STD-003 files differ from the pinned source')
    component['properties'].append({'name': 'source.commit', 'value': SOURCE})
    inventory['components'] = [component]
    inventory['properties'] = [{'name': 'manifest.sha256', 'value': DIGEST}]
    return {'manifest.tsv': manifest, 'manifest.sha256': (DIGEST + '  manifest.tsv\n').encode(),
            'bom.json': encode(inventory)}


def build(root, destination):
    """Check the review first, then verify the isolated payload against the external manifest."""
    for name, data in review(root).items():
        if safe_file(root, 'review/configuration/' + name).read_bytes() != data:
            raise ValueError('STD-003 review mismatch: ' + name)
    destination.mkdir()
    for name in FILES:
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(safe_file(root, name).read_bytes())
    verify_installed(destination, root / 'review/configuration/manifest.tsv', DIGEST)
    return DIGEST


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        print('STD-003 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
