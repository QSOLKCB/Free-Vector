# SPDX-License-Identifier: Apache-2.0
"""Exact arithmetic controls for Ascension. No network or runtime imports."""
import argparse
from fractions import Fraction as F
import hashlib
from itertools import product
import json
from pathlib import Path
import runpy


PIN = 'a7f19e1f9f1abea05912727d055a8cd84cb60abb'
BLOBS = {
    'invariants/inv014.py': '2675b59bfd9fc72496f92acef0ff3275995a87c5',
    'invariants/INV-014.md': '27d4d05d217681735a90e6e1fcd024f8960cd5d8',
    'tests/test_inv014.py': '84044009d4193c4e7460e0c6674d3612a1f362ad',
    'docs/FLIGHT-REPRESENTATION.md': '3fb49c472c63f57e028df2927625a31546801646',
    'LICENSE': '261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64',
}


def reference(root):
    for name, expected in BLOBS.items():
        contents = (root / name).read_bytes()
        header = f'blob {len(contents)}\0'.encode()
        if hashlib.sha1(header + contents).hexdigest() != expected:
            raise ValueError('Expected pinned INV-014 source for ' + name)
    return runpy.run_path(str(root / 'invariants/inv014.py'))['transform']


def require(a, b):
    if a != b:
        raise ArithmeticError((a, b))


def add(a, b, scale=1):
    return tuple(x + scale*y for x, y in zip(a, b, strict=True))


def planar(phase, v):
    # Exact complex multiplication of the horizontal pair.
    a, b = phase
    x, y, z = v
    return a*x-b*y, a*y+b*x, z


def check(transform=None):
    phases = [(1, 0), (0, 1), (F(3, 5), F(4, 5))]
    zero = (0, 0, 0)
    times = [-2, 0, F(1, 3)]
    cases = coast = 0

    def solve(pair, o, u, t, p, v):
        a, b = pair
        offset = add(o, u, t)
        pos = add(planar(pair, p), offset)
        vel = add(planar(pair, v), u)
        require(planar((a, -b), add(pos, offset, -1)), p)
        require(planar((a, -b), add(vel, u, -1)), v)
        if transform:
            rot = ((a, -b, 0), (b, a, 0), (0, 0, 1))
            require(transform(rot, o, u, t, p, v), (pos, vel))
            require(transform(rot, o, u, t, pos, vel, inverse=True), (p, v))
        return pos, vel

    for case in product(phases, [zero, (7, -9, 2)], [zero, (2, 3, -1)], times,
                        product((-1, 0, 1), repeat=3), [zero, (1, -2, 3)]):
        solve(*case)
        cases += 1

    for phase, time, h in product(phases, times, (0, F(1, 7), 3)):
        frame = (phase, (2, 3, 4), (1, -2, 3))
        p, v = (8, 5, -1), (4, 0, -2)
        x, w = solve(*frame, time, p, v)
        require(solve(*frame, time+h, add(p, v, h), v), (add(x, w, h), w))
        coast += 1

    require((cases, coast), (1944, 27))
    result = dict(status='PASS', source='QSOLKCB/INVARIANT', commit=PIN,
                  forwardAndInverse=cases, constantVelocity=coast,
                  scope='rational controls only', comparedPinnedReference=bool(transform))
    if transform:
        result['blobs'] = BLOBS
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, help='optional trusted local tree at ' + PIN)
    args = parser.parse_args()
    print(json.dumps(check(reference(args.reference) if args.reference else None), indent=2))
