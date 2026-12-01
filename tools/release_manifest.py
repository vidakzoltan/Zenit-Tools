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

def checked(root, paths, tracked=False):
    if not 1 <= len(paths) <= MAX_COUNT or len(set(paths)) != len(paths):
        raise ValueError("Empty, duplicate or oversized file list")
    total = 0
    result = []
    for relative in paths:
        if not PATH.fullmatch(relative):
            raise ValueError(f"Invalid artifact path: {relative}")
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

def verify(root, tracked=True, allow_missing=False):
    manifest = root / "release" / "manifest.tsv"
    if allow_missing and not manifest.exists() and not manifest.is_symlink() and not (root / "release").is_symlink():
        return None
    path = safe_file(root, "release/manifest.tsv")
    if path.stat().st_size > MAX_MANIFEST:
        raise ValueError("Oversized manifest")
    data = path.read_bytes()
    if not data or b"\r" in data or b"\0" in data:
        raise ValueError("Empty or invalid manifest")
    entries = []
    for line in data.decode("ascii").removesuffix("\n").split("\n"):
        match = LINE.fullmatch(line)
        if not match:
            raise ValueError("Invalid manifest line")
        entries.append((match[2], match[1]))
    if tracked:
        exact_blob(root, "release/manifest.tsv")
    if checked(root, [path for path, _ in entries], tracked) != entries:
        raise ValueError("Artifact SHA-256 mismatch")
    return hashlib.sha256(data).hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=pathlib.Path, default=pathlib.Path("."))
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("generate", help="Write an explicit manifest to stdout only")
    create.add_argument("paths", nargs="+")
    check = sub.add_parser("verify")
    check.add_argument("--allow-missing", action="store_true")
    args = parser.parse_args()
    try:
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
