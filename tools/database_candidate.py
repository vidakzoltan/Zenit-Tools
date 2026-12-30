"""Verify the standalone STD-002 review without changing the current release."""
import hashlib
import json
from pathlib import Path
import tempfile

from release_manifest import generate, safe_file, verify
from review_candidates import encode, packet

ROOT = Path(__file__).resolve().parents[1]
SOURCE = '08bc9296aad0531f23e88a10a030b7a5fadf7a0b'
RUNTIME = ['ConnectionFactory.php', 'ParameterBindings.php', 'PreparedExecution.php',
           'Queries.php', 'Transactions.php']
FILES = ['json/standards/source-license.json', 'packages/database/composer.json']
FILES += ['packages/database/src/' + name for name in RUNTIME]


def review(root):
    # Reuse the aggregate license, package boundary and sensitive data checks.
    aggregate = json.loads(packet(root)['bom.json'])
    component, = [c for c in aggregate['components'] if c['name'] == 'zenit-tools/database']
    metadata = json.loads(safe_file(root, FILES[1]).read_bytes())
    version = json.loads(safe_file(root, 'review/packages.json').read_bytes())['database']
    if (version != {'standard': 'STD-002', 'version': '0.2.0-rc.1', 'runtime': RUNTIME}
            or metadata['require'] != {'php': '>=8.2', 'ext-pdo': '*'}
            or metadata['autoload'] != {'psr-4': {'ZenitTools\\Database\\': 'src/'}}):
        raise ValueError('Review the database package and runtime requirements')
    data = generate(root, FILES)
    digest = hashlib.sha256(data).hexdigest()
    component['properties'].extend([
        {'name': 'source.commit', 'value': SOURCE},
        {'name': 'mysql.driver', 'value': 'ext-pdo_mysql'},
    ])
    aggregate['components'] = [component]
    aggregate['properties'] = [{'name': 'manifest.sha256', 'value': digest}]
    return {'manifest.tsv': data, 'manifest.sha256': (digest + '  manifest.tsv\n').encode(),
            'bom.json': encode(aggregate)}


def build(root, destination):
    """Stage only the reviewed files in a new directory and check the result."""
    proposal = review(root)
    for name, data in proposal.items():
        if safe_file(root, 'review/database/' + name).read_bytes() != data:
            raise ValueError('STD-002 review mismatch: ' + name)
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
        print('STD-002 candidate SHA-256', build(ROOT, Path(work) / 'candidate'))
