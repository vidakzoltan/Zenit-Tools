"""Build the standalone STD-012 proposal without touching the active release."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify
from review_candidates import encode, packet

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'd809611572a8dea4b25604e3c7aefd724a43133a'
RUNTIME = ['AccessGrant.php', 'ApprovalStore.php', 'OAuthResource.php', 'Protocol.php',
           'ScopeRequired.php', 'TokenVerifier.php', 'Tool.php', 'ToolServer.php']
FILES = ['json/standards/source-license.json', 'packages/mcp/composer.json']
FILES += ['packages/mcp/src/' + name for name in RUNTIME]


def review(root):
    """Reuse the aggregate license, inventory and dependency checks."""
    bom = json.loads(packet(root)['bom.json'])
    component, = [c for c in bom['components'] if c['name'] == 'zenit-tools/mcp']
    config = json.loads(safe_file(root, 'review/packages.json').read_bytes())['mcp']
    metadata = json.loads(safe_file(root, FILES[1]).read_bytes())
    if (config != {'standard': 'STD-012', 'version': '0.1.0-rc.1', 'runtime': RUNTIME}
            or metadata['require'] != {'php': '>=8.2', 'ext-json': '*'}
            or metadata['autoload'] != {'psr-4': {'ZenitTools\\Mcp\\': 'src/'}}):
        raise ValueError('Review the MCP runtime and dependencies')
    manifest = generate(root, FILES)
    digest = hashlib.sha256(manifest).hexdigest()
    component['properties'].append({'name': 'source.commit', 'value': SOURCE})
    bom['components'] = [component]
    bom['properties'] = [{'name': 'manifest.sha256', 'value': digest}]
    return {'manifest.tsv': manifest, 'manifest.sha256': (digest + '  manifest.tsv\n').encode(),
            'bom.json': encode(bom)}


def build(root, destination):
    """Check all three review files before copying the ten candidate files."""
    proposal = review(root)
    for name, data in proposal.items():
        if safe_file(root, 'review/mcp/' + name).read_bytes() != data:
            raise ValueError('STD-012 review mismatch: ' + name)
    destination.mkdir()
    for path in FILES:
        target = destination / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(safe_file(root, path).read_bytes())
    (destination / 'release').mkdir()
    (destination / 'release/manifest.tsv').write_bytes(proposal['manifest.tsv'])
    return verify(destination, tracked=False)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        print('STD-012 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
