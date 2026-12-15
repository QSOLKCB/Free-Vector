# SPDX-License-Identifier: Apache-2.0
"""Check the published source inventory and citations against four read-only local clones."""
from hashlib import sha256
from pathlib import Path
import argparse, json, re, subprocess

parser = argparse.ArgumentParser(description=__doc__)
for name in ('Free-Vector', 'CorpoWars', 'CorpoWars3d', 'OFFLINE-GAMES'):
    parser.add_argument('--'+name, dest=name, type=Path, required=True)
repos = vars(parser.parse_args())
here = Path(__file__).resolve().parent
inventory = json.loads((here.parent/'continuity-sources.json').read_bytes())
text = (here.parents[2]/'docs/CORPORATE-SOVEREIGNTY-CONTINUITY.md').read_text(encoding='utf-8')
files = {}
for revision in inventory['sources']:
    repo, commit = revision['repository'], revision['commit']
    if not repo.startswith('QSOLKCB/') or not re.fullmatch('[0-9a-f]{40}', commit):
        raise ValueError('repository or commit')
    root = repos[repo.split('/')[1]]
    for path, recorded in revision['files'].items():
        ref = commit + ':' + path
        blob = subprocess.check_output(['git','rev-parse',ref], cwd=root).decode().strip()
        data = subprocess.check_output(['git','cat-file','blob',ref], cwd=root)
        observed = dict(blob=blob, sha256=sha256(data).hexdigest(), bytes=len(data))
        if observed != recorded:
            raise ValueError((repo, ref, observed))
        files[repo+'/blob/'+commit+'/'+path] = len(data.splitlines())
links = re.findall(r'\(https://github\.com/(QSOLKCB/[^)]+)\)', text)
for url in links:
    path, _, fragment = url.partition('#')
    if path not in files:
        raise ValueError('unrecorded source ' + url)
    if fragment:
        match = re.fullmatch(r'L(\d+)(?:-L(\d+))?', fragment)
        if not match or not 1 <= int(match[1]) <= int(match[2] or match[1]) <= files[path]:
            raise ValueError('invalid line reference ' + url)
print(f'PASS  {len(files)} files at {len(inventory["sources"])} revisions, {len(links)} citations')
