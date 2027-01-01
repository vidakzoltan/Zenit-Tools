"""Az STD-006 jelöltjének ellenőrzése az aktív kiadási jegyzéktől függetlenül."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify_installed
from review_candidates import encode, packet

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'ffefc757caf82143b6bc0c17506e2744aafdf601'
DIGEST = '5160c99aeefc2aef4f1e80504cf6ac6710619ba1cf9d2946481f7e95ecb80af3'
FILES = ('json/standards/source-license.json', 'packages/authorization/composer.json',
         'packages/authorization/src/PermissionGate.php')


def review(root):
    """A közös ellenőrzés után csak a jogosultsági csomag adatait tartjuk meg."""
    inventory = json.loads(packet(root)['bom.json'])
    component, = [c for c in inventory['components'] if c['name'] == 'zenit-tools/authorization']
    identity = json.loads(safe_file(root, 'review/packages.json').read_bytes())['authorization']
    if identity != {'standard': 'STD-006', 'version': '0.1.0-rc.1', 'runtime': ['PermissionGate.php']}:
        raise ValueError('Unexpected STD-006 version or runtime')
    manifest = generate(root, FILES)
    if hashlib.sha256(manifest).hexdigest() != DIGEST:
        raise ValueError('STD-006 files differ from the pinned source')
    component['properties'].append({'name': 'source.commit', 'value': SOURCE})
    inventory['components'] = [component]
    inventory['properties'] = [{'name': 'manifest.sha256', 'value': DIGEST}]
    return {'manifest.tsv': manifest, 'manifest.sha256': (DIGEST + '  manifest.tsv\n').encode(),
            'bom.json': encode(inventory)}


def build(root, destination):
    """A fájlok csak a jegyzék és a leltár egyezése után kerülnek az új könyvtárba."""
    for name, data in review(root).items():
        if safe_file(root, 'review/authorization/' + name).read_bytes() != data:
            raise ValueError('STD-006 review mismatch: ' + name)
    destination.mkdir()
    for name in FILES:
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(safe_file(root, name).read_bytes())
    verify_installed(destination, root / 'review/authorization/manifest.tsv', DIGEST)
    return DIGEST


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        print('STD-006 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
