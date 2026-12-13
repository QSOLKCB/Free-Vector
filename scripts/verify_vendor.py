"""Verify the three.js r180 subset against the reviewed FOUNDRY lock, offline."""

import hashlib
import json
from pathlib import Path

VENDOR = Path(__file__).resolve().parents[1] / "vendor" / "three"
LOCK_HASH = "7e76c480431e7ca4509f78c88b63050711c87f181ef69bed4a6b2248a8f382fa"


def verify(directory=VENDOR):
    """Accept exactly the pinned modules, MIT licence and manifest."""
    if directory.is_symlink() or directory.parent.is_symlink():
        raise ValueError("Unexpected vendor symlink")
    lock = directory / "lock.json"
    if lock.is_symlink() or not lock.is_file():
        raise ValueError("Expected a regular vendor lock")
    content = lock.read_bytes()
    if hashlib.sha256(content).hexdigest() != LOCK_HASH:
        raise ValueError("The three.js lock differs from the reviewed version")
    records = json.loads(content)["files"]
    expected = {Path(item["source"]).name for item in records}
    if {path.name for path in directory.iterdir()} != expected | {"lock.json"}:
        raise ValueError("Unexpected three.js inventory")
    for item in records:
        path = directory / Path(item["source"]).name
        if path.is_symlink() or not path.is_file() or path.stat().st_size != item["bytes"]:
            raise ValueError(f"Invalid file or length for {path.name}")
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != item["sha256"]:
            raise ValueError(f"SHA-256 mismatch for {path.name}")
        blob = f"blob {len(data)}\0".encode() + data
        if hashlib.sha1(blob, usedforsecurity=False).hexdigest() != item["gitBlobSha1"]:
            raise ValueError(f"Git blob mismatch for {path.name}")


if __name__ == "__main__":
    verify()
    print("PASS  three.js r180 modules and MIT licence")
