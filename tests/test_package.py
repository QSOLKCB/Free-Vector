# SPDX-License-Identifier: Apache-2.0
"""Exercise the distribution CLI and inspect its ZIP with an independent reader."""

import base64
import hashlib
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
NAME = "Free-Vector-v1.2.0-Offline.zip"


class PackageTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.work = Path(work.name)

    def run_cli(self, root, *args, success=True):
        run = subprocess.run([sys.executable, root / "scripts/package_offline.py", *args],
                             cwd=self.work, capture_output=True, text=True)
        if success:
            self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        else:
            self.assertNotEqual(run.returncode, 0)
        return run.stderr

    def test_game_zip(self):
        dest = self.work / "portable build"
        self.run_cli(ROOT, "--output", dest)
        path = dest / NAME
        original = path.read_bytes()
        checksum = hashlib.sha256(original).hexdigest()
        self.assertEqual((dest / (NAME + ".sha256")).read_bytes(), f"{checksum}  {NAME}\n".encode())
        with ZipFile(path) as archive:
            self.assertIsNone(archive.testzip())
            names = ["LICENSE", "START-HERE.txt", "index.html", "vendor/three/LICENSE"]
            self.assertEqual(archive.namelist(),
                             sorted("Free-Vector/" + n for n in names + ["SHA256SUMS"]))
            hashes = archive.read("Free-Vector/SHA256SUMS").decode().splitlines()
            self.assertEqual(len(hashes), len(names))
            for name in names:
                data = archive.read("Free-Vector/" + name)
                self.assertIn(hashlib.sha256(data).hexdigest() + "  " + name, hashes)
                if name.endswith("LICENSE"):
                    self.assertEqual(data, (ROOT / name).read_bytes())
            self.assertIn(b"FREE-VECTOR v1.2.0   /   THE INDUSTRIAL EMPIRE",
                          archive.read("Free-Vector/START-HERE.txt"))
            self.assertIn(b"THE MERCHANT NETWORK", archive.read("Free-Vector/START-HERE.txt"))
            self.assertIn(b"THE JUMP GATE", archive.read("Free-Vector/START-HERE.txt"))
            self.assertIn(b"THE HELMSMAN", archive.read("Free-Vector/START-HERE.txt"))
            self.assertIn((ROOT / "OFFLINE-GAMES-NOTICE.txt").read_bytes(),
                          archive.read("Free-Vector/START-HERE.txt"))
            html = archive.read("Free-Vector/index.html").decode()
            self.assertNotIn('src="./src/main.js"', html)
            self.assertNotIn('href="./style.css"', html)
            self.assertIn((ROOT / "style.css").read_text(encoding="utf-8"), html)
            script, = re.findall(r"<script>(.*?)</script>", html, re.DOTALL)
            pin = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
            self.assertIn(f"script-src 'sha256-{pin}'", html)
        self.run_cli(ROOT, "--verify", path)
        self.run_cli(ROOT, "--output", self.work)
        self.assertEqual(original, (self.work / NAME).read_bytes())

    def test_rejects_tampering_and_path_escape(self):
        # This isolated fixture can exercise the packager before the game is built.
        repo = self.work / "fixture project"
        for directory in ("scripts", "src"):
            (repo / directory).mkdir(parents=True)
        for name in ("LICENSE", "OFFLINE-GAMES-NOTICE.txt", "scripts/package_offline.py", "scripts/verify_vendor.py"):
            shutil.copyfile(ROOT / name, repo / name)
        shutil.copytree(ROOT / "vendor/three", repo / "vendor/three")
        shutil.copyfile(ROOT / "package.json", repo / "package.json")
        (repo / "index.html").write_text(
            '<head><link rel="stylesheet" href="./style.css"></head>'
            '<script type="module" src="./src/main.js"></script>')
        (repo / "style.css").write_text("body{margin:0}")
        (repo / "src/main.js").write_text(
            'import { Scene } from "../vendor/three/three.module.min.js"; window.level=new Scene();')
        self.run_cli(repo)
        path = repo / "dist" / NAME
        original = path.read_bytes()
        path.write_bytes(original + b"x")
        self.assertIn("ZIP checksum mismatch", self.run_cli(repo, "--verify", path, success=False))
        path.write_bytes(original)
        with ZipFile(path) as archive:
            members = [(info, archive.read(info)) for info in archive.infolist()]
        with ZipFile(path, "w") as archive:
            for info, data in members:
                archive.writestr(info, data + b"x" if info.filename.endswith("index.html") else data)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        path.with_suffix(".zip.sha256").write_bytes(f"{digest}  {NAME}\n".encode())
        self.assertIn("member checksum mismatch", self.run_cli(repo, "--verify", path, success=False))
        path.write_bytes(original)
        with ZipFile(path, "a") as archive:
            archive.writestr("../escape.txt", "unexpected")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        path.with_suffix(".zip.sha256").write_bytes(f"{digest}  {NAME}\n".encode())
        self.assertIn("Unexpected or duplicate", self.run_cli(repo, "--verify", path, success=False))
        self.assertFalse((self.work / "escape.txt").exists())


if __name__ == "__main__":
    unittest.main()
