"""Reproduce the three-file STD-004 proposal without writing to the release directory."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify_installed
from review_candidates import encode, packet

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'e210c164ee43d916a9264f6bf6b6c514c6b2da74'
DIGEST = '099aa553b3417c6ee32222bca3645de6fd004bfd9079689c7d59c1d987add18a'
FILES = ('json/standards/source-license.json', 'packages/authentication/composer.json',
         'packages/authentication/src/Authentication.php')


def review(root):
    """Reuse the aggregate license, dependency, registry and sensitive data checks."""
    inventory = json.loads(packet(root)['bom.json'])
    component, = [c for c in inventory['components'] if c['name'] == 'zenit-tools/authentication']
    identity = json.loads(safe_file(root, 'review/packages.json').read_bytes())['authentication']
    if identity != {'standard': 'STD-004', 'version': '0.1.0-rc.1', 'runtime': ['Authentication.php']}:
        raise ValueError('Unexpected STD-004 version or runtime')
    manifest = generate(root, FILES)
    if hashlib.sha256(manifest).hexdigest() != DIGEST:
        raise ValueError('STD-004 files differ from the pinned source')
    component['properties'].append({'name': 'source.commit', 'value': SOURCE})
    inventory['components'] = [component]
    inventory['properties'] = [{'name': 'manifest.sha256', 'value': DIGEST}]
    return {'manifest.tsv': manifest, 'manifest.sha256': (DIGEST + '  manifest.tsv\n').encode(),
            'bom.json': encode(inventory)}


def build(root, destination):
    """Check the review first, then verify the isolated payload against the external manifest."""
    for name, data in review(root).items():
        if safe_file(root, 'review/authentication/' + name).read_bytes() != data:
            raise ValueError('STD-004 review mismatch: ' + name)
    destination.mkdir()
    for name in FILES:
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(safe_file(root, name).read_bytes())
    verify_installed(destination, root / 'review/authentication/manifest.tsv', DIGEST)
    return DIGEST


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        print('STD-004 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
