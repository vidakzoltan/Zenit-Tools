"""Reproduce the candidate packet without writing to the deployment directory."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

from release_manifest import generate, safe_file

ROOT = Path(__file__).resolve().parents[1]
SECRET = re.compile(rb"-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|github_pat_[A-Za-z0-9_]{40,}|gh[pousr]_[A-Za-z0-9]{36,}")


def encode(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode()


def packet(root):
    packages = json.loads(safe_file(root, 'review/packages.json').read_bytes())
    catalog = json.loads(safe_file(root, 'json/standards/registry.json').read_bytes())
    rows = {row['id']: row for row in catalog['standards']}
    ids = {item['standard'] for item in packages.values()}
    if ids != {key for key, row in rows.items() if row['tests']}:
        raise ValueError('Coverage mismatch between registry and candidate set')
    for row in rows.values():
        for path in row['documentation'] + row['tests']:
            if not re.fullmatch(r'(?:docs|packages)/[A-Za-z0-9._/-]+', path) or '..' in path.split('/'):
                raise ValueError('Invalid registry reference')
            safe_file(root, path)
    files = []
    components = []
    for name, item in packages.items():
        if not re.fullmatch(r'[a-z][a-z0-9-]*', name):
            raise ValueError('Invalid package name')
        folder = 'packages/' + name + '/'
        expected = item['runtime']
        if not expected or any(not re.fullmatch(r'[\w-]+\.(?:js|php)', f) for f in expected):
            raise ValueError('Invalid source allowlist')
        paths = [folder + 'src/' + f for f in expected]
        metadata = folder + ('composer.json' if any(f.endswith('.php') for f in expected) else 'package.json')
        manifest = json.loads(safe_file(root, metadata).read_bytes())
        if manifest['license'] != 'BSL-1.0' or manifest['name'].lstrip('@') != 'zenit-tools/' + name:
            raise ValueError('Check license and name for ' + name)
        row = rows[item['standard']]
        if folder + 'README.md' not in row['documentation'] or not any(t.startswith(folder + 'tests/') for t in row['tests']):
            raise ValueError('Missing package contract or tests for ' + name)
        if manifest.get('dependencies') or any(k != 'php' and not k.startswith('ext-') for k in manifest.get('require', {})):
            raise ValueError('Review new third-party dependencies and notices')
        if not re.fullmatch(r'\d+\.\d+\.\d+-rc\.\d+', item['version']):
            raise ValueError('Invalid review version')
        files.extend(paths + [metadata])
        components.append({
            'type': 'library', 'name': manifest['name'], 'version': item['version'],
            'licenses': [{'license': {'id': manifest['license']}}],
            'properties': [{'name': 'standard', 'value': item['standard']},
                           {'name': 'platform', 'value': json.dumps(manifest.get('require', {'JavaScript': 'browser'}), sort_keys=True)}],
        })
    # The deployment contract permits JSON only for notices. Distribute the complete license.
    license_text = safe_file(root, 'LICENSE').read_text(encoding='utf-8')
    notice = 'json/standards/source-license.json'
    if json.loads(safe_file(root, notice).read_bytes()) != {'spdx': 'BSL-1.0', 'text': license_text}:
        raise ValueError('Missing or changed license')
    files.append(notice)
    data = generate(root, files)
    for path in files:
        if SECRET.search(safe_file(root, path).read_bytes()):
            raise ValueError('Possible sensitive material in ' + path)
    digest = hashlib.sha256(data).hexdigest()
    bom = {'bomFormat': 'CycloneDX', 'specVersion': '1.5', 'version': 1,
           'components': components, 'properties': [{'name': 'manifest.sha256', 'value': digest}]}
    return {'candidate.tsv': data, 'candidate.sha256': (digest + '  candidate.tsv\n').encode(), 'bom.json': encode(bom)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write-review', action='store_true', help='Refresh review files only')
    args = parser.parse_args()
    for name, data in packet(ROOT).items():
        target = ROOT / 'review' / name
        if args.write_review:
            if target.is_symlink() or target.parent.is_symlink():
                raise ValueError('Unsafe review path')
            target.write_bytes(data)
        elif safe_file(ROOT, 'review/' + name).read_bytes() != data:
            sys.exit('Stale review packet: ' + name)
    print((ROOT / 'review/candidate.sha256').read_text().strip())


if __name__ == '__main__':
    main()
