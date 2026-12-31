#!/usr/bin/env python3
"""Verify/generate an explicit artifact allowlist without executing artifacts."""
import argparse
import hashlib
import pathlib
import re
import stat
import subprocess
import sys

PATH = re.compile(r"(packages|assets|json)/([A-Za-z0-9][A-Za-z0-9._-]*/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(php|js|mjs|css|json|wasm|svg|png|jpg|jpeg|webp|woff|woff2)", re.ASCII)
LINE = re.compile(r"([0-9a-f]{64})  (.+)", re.ASCII)
MAX_FILE = 32 * 1024**2
MAX_TOTAL = 128 * 1024**2
MAX_MANIFEST = 256 * 1024
MAX_COUNT = 2000

def safe_file(root, relative):
    current = root
    for part in relative.split("/"):
        current = current / part
        mode = current.lstat().st_mode
        if stat.S_ISLNK(mode):
            raise ValueError(f"Symlink: {relative}")
    if not stat.S_ISREG(mode):
        raise ValueError(f"Not a regular file: {relative}")
    return current

def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], stderr=subprocess.DEVNULL).decode("ascii").strip()

def exact_blob(root, relative):
    entry = git(root, "ls-files", "--stage", "--", relative)
    match = re.fullmatch(r"100644 ([0-9a-f]{40}) 0\t" + re.escape(relative), entry)
    if not match or git(root, "hash-object", "--no-filters", "--", relative) != match[1]:
        raise ValueError(f"Not an exact tracked regular blob: {relative}")

def validate_paths(paths):
    if not 1 <= len(paths) <= MAX_COUNT or len(set(paths)) != len(paths):
        raise ValueError("Empty, duplicate or oversized file list")
    for relative in paths:
        if not PATH.fullmatch(relative):
            raise ValueError(f"Invalid artifact path: {relative}")

def checked(root, paths, tracked=False):
    validate_paths(paths)
    total = 0
    result = []
    for relative in paths:
        path = safe_file(root, relative)
        size = path.stat().st_size
        total += size
        if size > MAX_FILE or total > MAX_TOTAL:
            raise ValueError("Artifact size limit exceeded")
        if tracked:
            exact_blob(root, relative)
        result.append((relative, hashlib.sha256(path.read_bytes()).hexdigest()))
    return result

def generate(root, paths):
    data = "".join(f"{digest}  {path}\n" for path, digest in checked(root, sorted(paths))).encode("ascii")
    if len(data) > MAX_MANIFEST:
        raise ValueError("Oversized manifest")
    return data

def plain_stat(path):
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError(f"Linked path: {path}")
    return info

def read_manifest(path, expected=None):
    info = plain_stat(path)
    if not stat.S_ISREG(info.st_mode):
        raise ValueError("Not a regular manifest")
    if info.st_size > MAX_MANIFEST:
        raise ValueError("Oversized manifest")
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if expected is not None and digest != expected:
        raise ValueError("Manifest digest mismatch")
    if not data or b"\r" in data or b"\0" in data:
        raise ValueError("Empty or invalid manifest")
    entries = []
    for line in data.decode("ascii").removesuffix("\n").split("\n"):
        match = LINE.fullmatch(line)
        if not match:
            raise ValueError("Invalid manifest line")
        entries.append((match[2], match[1]))
    return digest, entries

def verify(root, tracked=True, allow_missing=False):
    manifest = root / "release" / "manifest.tsv"
    if allow_missing and not manifest.exists() and not manifest.is_symlink() and not (root / "release").is_symlink():
        return None
    digest, entries = read_manifest(safe_file(root, "release/manifest.tsv"))
    if tracked:
        exact_blob(root, "release/manifest.tsv")
    if checked(root, [path for path, _ in entries], tracked) != entries:
        raise ValueError("Artifact SHA-256 mismatch")
    return digest

def verify_installed(root, manifest, expected):
    """Check a stationary, standalone payload without requiring Git or executing it."""
    if not isinstance(expected, str) or not re.fullmatch(r"[0-9a-f]{64}", expected):
        raise ValueError("Expected a pinned lowercase SHA-256 digest")
    _, entries = read_manifest(manifest, expected)
    paths = [name for name, _ in entries]
    validate_paths(paths)
    if not stat.S_ISDIR(plain_stat(root).st_mode):
        raise ValueError("Expected an installation directory")
    files = set(paths)
    # Walk only named directories. Compare case-sensitive spellings even on Windows.
    pending = [root]
    while pending:
        directory = pending.pop()
        for child in directory.iterdir():
            name = child.relative_to(root).as_posix()
            info = plain_stat(child)
            if stat.S_ISDIR(info.st_mode) and any(path.startswith(name + "/") for path in paths):
                pending.append(child)
            elif name in files and stat.S_ISREG(info.st_mode) and info.st_nlink == 1:
                files.remove(name)
            else:
                raise ValueError(f"Unexpected installation entry: {name}")
    if files:
        raise ValueError(f"Missing artifact: {min(files)}")
    if checked(root, paths) != entries:
        raise ValueError("Artifact SHA-256 mismatch")
    return len(paths)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=pathlib.Path, default=pathlib.Path("."))
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("generate", help="Write an explicit manifest to stdout only")
    create.add_argument("paths", nargs="+")
    check = sub.add_parser("verify")
    check.add_argument("--allow-missing", action="store_true")
    installed = sub.add_parser(
        "verify-installed", help="Check a standalone payload against a pinned external manifest",
        description="Use --root DIR before verify-installed. DIR must contain only the distributed "
                    "files and their directories. Check a static snapshot before installing dependencies.",
        epilog="Example: python3 tools/release_manifest.py --root ./snapshot verify-installed "
               "--manifest review/bootstrap/manifest.tsv --sha256 APPROVED_DIGEST")
    installed.add_argument("--manifest", type=pathlib.Path, required=True, help="External manifest file")
    installed.add_argument("--sha256", required=True, help="Independently approved manifest digest")
    args = parser.parse_args()
    try:
        if args.command == "verify-installed":
            count = verify_installed(args.root, args.manifest, args.sha256)
            print(f"INSTALLED_RELEASE_OK SHA256={args.sha256} FILES={count}")
            return 0
        root = args.root.resolve(strict=True)
        if args.command == "generate":
            sys.stdout.buffer.write(generate(root, args.paths))
        else:
            digest = verify(root, allow_missing=args.allow_missing)
            print("NO_RELEASE_MANIFEST" if digest is None else f"RELEASE_MANIFEST_OK SHA256={digest}")
    except (OSError, ValueError, UnicodeError, subprocess.CalledProcessError) as error:
        print(f"RELEASE_MANIFEST_BLOCKED: {error}", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
