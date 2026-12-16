#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Inspect a v1 offline ZIP without executing it. Emit one deterministic JSON report."""
import argparse
from base64 import b64encode
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile

from package_offline import PREFIX, ROOT, instructions, manifest, sha, verify_archive
from verify_vendor import LOCK_HASH, verify as verify_vendor

VERSION = '1.3.0'
ARCHIVE = f'Free-Vector-v{VERSION}-Offline.zip'
NOTICES = {
    'LICENSE': 'c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4',
    'vendor/three/LICENSE': 'bfe119ea4fd413f5f7ca3fcd63adb0c4a073ed39daa2fe7d3e6b769e21272601',
    'OFFLINE-GAMES-NOTICE.txt': '7f250e9ec867345f08c68dd47bf7f997bd1d49e09e1d1701297f9dfbe75b1de8',
}
GLOBALS = {
    '__THREE__', 'spectacleSound', 'flightObservatory', 'jumpDebrief', 'jumpReport',
    'fleetDebrief', 'fleetReport', 'campaignDebrief', 'campaignReport', 'showcaseReport', 'flightReport'
}
# Static indicators complement the independent offline browser flight. A match
# must never print the contents of a possible secret or personal logbook.
FORBIDDEN = {
    'network API': r'\b(?:fetch|import|importScripts|sendBeacon)\s*\(|\b(?:XMLHttpRequest|WebSocket|'
                   r'WebTransport|EventSource|SharedWorker|Worker|serviceWorker|RTCPeerConnection)\b',
    'nonlocal URL': r'\b(?:file|wss?|https?)://(?!www\.w3\.org/(?:2000/svg|1999/xhtml)[\'"])',
    'development code': r'\b(?:eval|Function)\s*\(|\bdebugger\s*;|sourceMappingURL\s*=|__fvBenchmark\b',
    'credential marker': r'-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|github_pat_|gh[pousr]_\w{30,}|'
                         r'AKIA[A-Z0-9]{16}|\bBearer\s+[\w.+/-]{12,}|'
                         r'(?i:\b(?:api[_-]?key|password|secret|access_token)["\']?\s*[:=]\s*["\'][^"\']+)',
    'saved pilot': r'["\']format["\']\s*:\s*["\']fv\.independent\.v\d+["\']',
    'private path': r'/(?:workspace/scratch|home/[^/\s]+|Users/[^/\s]+)/|[a-zA-Z]:\\Users\\',
}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


class Entry(HTMLParser):
    """Only allow the embedded icon, one inline style and the pinned programme."""
    def __init__(self):
        super().__init__()
        self.tags = []

    def handle_starttag(self, tag, attrs):
        require(tag not in {'object', 'base', 'iframe', 'embed', 'form'}, 'unexpected active element')
        require(len(dict(attrs)) == len(attrs), 'duplicate attribute')
        for name, value in attrs:
            require(not name.startswith('on'), 'script event attribute')
            if name in {'href', 'xlink:href', 'src', 'srcset', 'poster', 'data', 'action', 'ping'}:
                icon = (tag == 'link' and name == 'href' and dict(attrs).get('rel') == 'icon'
                        and (value or '').startswith('data:image/svg+xml,'))
                local = tag == 'use' and name == 'href' and re.fullmatch(r'#[\w-]+', value or '')
                require(icon or local, 'unexpected resource reference')
        if tag in {'style', 'script'}:
            require(not attrs, 'external or altered script/style')
            self.tags.append(tag)
        if tag == 'meta' and 'http-equiv' in dict(attrs):
            require(dict(attrs)['http-equiv'] == 'Content-Security-Policy', 'unexpected HTTP directive')
            self.tags.append(dict(attrs).get('content'))


def check_text(text):
    for label, pattern in FORBIDDEN.items():
        require(not re.search(pattern, text), label)


def inspect_page(page, sources):
    parsed = Entry()
    parsed.feed(page)
    parsed.close()
    scripts = re.findall(r'<script>(.*?)</script>', page, re.DOTALL)
    require(len(scripts) == 1, 'expected one inline programme')
    script = scripts[0]
    pin = b64encode(sha256(script.encode()).digest()).decode()
    csp = (f"default-src 'none'; script-src 'sha256-{pin}'; style-src 'unsafe-inline'; "
           "img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'")
    require(parsed.tags == [csp, 'style', 'script'], 'CSP, script digest or style order')
    require(f'<i>v{VERSION}</i>' in page and 'FV-013' in page, 'incorrect game version')
    css = (ROOT / 'style.css').read_text(encoding='utf-8')
    require(f'<style>{css}</style>' in page and not re.search(r'@import\b|url\s*\(', css, re.I),
            'unexpected stylesheet')
    check_text(page)
    exports = re.findall(r'\b(?:window|globalThis)\.([\w$]+)\s*=(?!=)', script)
    require(sorted(exports) == sorted(GLOBALS), 'unexpected browser globals')
    # Bun 1.4.5 labels each bundled module. The command-line replay remains in
    # source control, outside the game, as do scripts, evidence and fixtures.
    modules = re.findall(r'(?m)^[ \t]*// (\S+\.[jt]s)$', script)
    expected = set(sources) - {'style.css', 'index.html', 'src/replay.js'}
    require(sorted(modules) == sorted(expected), 'bundled module inventory')
    return dict(scriptSha256=sha(script.encode()), styleSha256=sha(css.encode()),
                globals=sorted(exports), modules=sorted(modules))


def audit(path):
    path = Path(path)
    require(path.name == ARCHIVE, 'wrong release filename')
    require(path.stat().st_size <= 16 * 1024 * 1024, 'oversized ZIP')
    verify_vendor()
    digest = verify_archive(path)
    with ZipFile(path) as z:
        members = {name: z.read(name) for name in z.namelist()}
    for name, pinned in NOTICES.items():
        require(sha((ROOT / name).read_bytes()) == pinned, 'changed licence or notice')
    guide = members[PREFIX + 'START-HERE.txt']
    notice = (ROOT / 'OFFLINE-GAMES-NOTICE.txt').read_bytes()
    require(guide.endswith(notice) and guide.count(notice) == 1 and guide == instructions(VERSION),
            'altered guide or missing donor notice')
    check_text(guide.decode().replace('http://127.0.0.1:8000/', ''))
    inputs = [ROOT/'index.html', ROOT/'style.css', *ROOT.glob('src/*.js'), *ROOT.glob('vendor/three/*.js')]
    sources = {p.relative_to(ROOT).as_posix(): p.read_bytes() for p in inputs}
    details = inspect_page(members[PREFIX + 'index.html'].decode(), sources)
    # Bind even an internally self-consistent repack to the source under review.
    # The clean-checkout reproduction separately binds that source to Git.
    bun = subprocess.check_output(['bun', '--version'], cwd=ROOT, text=True).strip()
    require(bun == '1.4.5', 'unexpected Bun version')
    with TemporaryDirectory() as folder:
        subprocess.run([sys.executable, str(ROOT/'scripts/package_offline.py'), '--output', folder],
                       check=True, cwd=ROOT, stdout=subprocess.PIPE)
        require(sha((Path(folder) / ARCHIVE).read_bytes()) == digest, 'source rebuild mismatch')
    return dict(format='free-vector.release-audit.v1', status='PASS', scope='static and local rebuild',
                archive=ARCHIVE, zipSha256=digest, bun=bun, vendorLockSha256=LOCK_HASH,
                runtimeSource=sha(manifest(sources)), notices=NOTICES,
                members={key: sha(value) for key, value in members.items()},
                checks=['ZIP and member hashes', 'notices', 'CSP', 'resources', 'modules', 'globals',
                        *FORBIDDEN, 'byte-identical local build'], **details)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    try:
        print(json.dumps(audit(parser.parse_args().zip), sort_keys=True, indent=2))
    except (BadZipFile, ValueError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(f'Release audit failed · {error}')
