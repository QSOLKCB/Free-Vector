#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Derive a portable comparison table without rerunning a timed trial."""
import argparse
from pathlib import Path
from statistics import median

from observatory_contract import ARCHIVE, ROOT, TIERS, WORKLOADS, edition, load, require
from verify_capital import read

# Fixed decimal places are for human review only. Never compute a verdict
# from a rounded value. The original JSON retains the individual observations.
def fmt(value, digits=2):
    return '—' if value is None else f'{value:.{digits}f}'


def report(folder):
    lab = folder/'performance'
    run = load(lab/'run.json')
    fail = 'FAIL'
    host = run['host']
    require(run['complete'] and host['mode'] == 'swiftshader', 'Expected completed software run')
    protocol = edition(run['source'])
    historical = protocol is ARCHIVE
    matrix = load(lab/protocol.filenames['hardware'])
    pairs = load(lab/protocol.filenames['comparison'])
    require(pairs['baseline'] == protocol.reference and len(pairs['pairs']) == 6
            and len(pairs['rows']) == 12 and all(row['repetitions'] == 3 for row in pairs['aggregate']),
            'Summary requires three reference and three instrumentation pairs')
    require(len(matrix['rows']) == len(TIERS)*len(WORKLOADS)
            and all(row['status'] in ('PASS','FAIL','NOT RUN') and row['trial'] == 1
                    and row['seconds'] == 15 and row['warmup'] == 2 and row['detail'] == 'full'
                    and (row['quality'] != 'high' or row['metrics']) for row in matrix['rows']),
            'Summary requires one full High series and at most one full observation per other slot')
    rows = {(row['id'],row['quality']):row for row in matrix['rows']}
    previous = 'first-run' if historical else '../fv-009/first-run'
    lines = [f'# {protocol.builds[1]} · Measured software performance','',
             f"Measured source `{run['source']['commit']}`, tree `{run['source']['tree']}`. "
             f"Packaged SHA-256 `{run['source']['zipSha256']}`. "
             f"{host['os']}, {host['cpu']}, Chromium {host['browser']}, SwiftShader. "
             "Dedicated GPU, physical controls and all four endurance sessions remain **NOT RUN**.",'',
             'Each row comes from a fresh browser. The reference viewport is 1920 × 1080 at DPR 1. '
             'Each recording requests two seconds of warm-up followed by fifteen seconds of measurement. '
             'Every interval counts through the first callback at or beyond the cutoff. '
             'See [the reports and raw observations](performance/) for the full precision and per-trial SHA-256 values.', '',
             'Each non-legacy capture verifies the measured background voice limit for its tier. '
             f'See the [superseded series]({previous}/MEASUREMENTS.md) for the earlier mixer defect.', '',
             '## Three independent pairs per comparison','',
             '| Flight | Build | Instrumentation | Run 1 FPS | Run 2 | Run 3 | Mean | Median |',
             '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |']
    for row in pairs['aggregate']:
        values = [*row['individualFps'], row['meanFps'],row['medianFps']]
        lines.append(f"| {row['id']} | {row['build']} | {row['detail']} | " +
                     ' | '.join(fmt(v,3) for v in values) + ' |')
    lines.extend(['','| Change | Trial | Mean frame time change (ms) | FPS change |',
                  '| --- | ---: | ---: | ---: |'])
    for pair in pairs['pairs']:
        lines.append(f"| {pair['before']} → {pair['after']} | {pair['trial']} | "
                     f"{pair['deltaMeanMs']:+.2f} | {pair['deltaFps']:+.3f} |")
    lines.extend(['','## Four fixed tiers','',
                  'Mean FPS with the individual 60 FPS verdict. '
                  + ('There is one matrix observation per cell. ' if historical else
                     'Each measured cell represents one run. **NOT RUN** marks an unsampled tier. ') +
                  'Retro uses 568 × 320, Classic 1280 × 720, High and Ultra 1920 × 1080. '
                  'The separate paired series above uses High throughout.','',
                  '| Plan | Retro | Classic | High | Ultra |','| --- | ---: | ---: | ---: | ---: |'])
    for name in WORKLOADS:
        evidence = [rows[name,q] for q in TIERS]
        lines.append('| '+name+' | '+' | '.join(
            '**NOT RUN**' if r['status'] == 'NOT RUN' else
            f"[{r['metrics']['fps']:.3f} {r['status']}](performance/{r['path']})" for r in evidence)+' |')
    lines.extend(['','## High frame pacing','',
                  'Frame times and percentile ranks use milliseconds. The lows are FPS. '
                  'A flight can hit the wall-time cutoff before finishing its plan. '
                  'The last column counts completed plans including warm-up.','',
                  '| Plan | Frames | Mean | Median | P95 | P99 | Max | 1% low | 0.1% low | Ticks/s | Clamps | Plans |',
                  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'])
    for name in WORKLOADS:
        r = rows[name,'high']
        fields = ['meanMs','p50Ms','p95Ms','p99Ms','maxMs','low1Fps','low01Fps','ticksPerSecond']
        lines.append(f"| {name} | {r['frames']} | "+' | '.join(fmt(r['metrics'][k]) for k in fields)+
                     f" | {r['catchUps']} | {r['scriptsCompleted']} |")
    lines.extend(['','## High resource and submission observations','',
                  'Draws, triangles, geometries, textures, particles and active voices are measured maxima. '
                  'CPU stage and elapsed-query means use their own sample counts in milliseconds. '
                  'An unavailable or pending query is excluded. A dash denotes an unavailable value. '
                  'The memory columns show sampled JS heap and the largest single process RSS in MiB. '
                  'These are different quantities and neither represents total GPU memory.','',
                  '| Plan | Draws | Triangles | Geom. | Tex. | Particles | Voices | Tick | Audio | Draw stage | Query | n | JS | RSS |',
                  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'])
    for name in WORKLOADS:
        raw = load(lab/rows[name,'high']['path'])
        data = raw['data']
        stats = data['resources']['peak']
        peak = [str(stats[k]) if stats[k] is not None else '—' for k in
                ['calls','triangles','geometries','textures','particles','voices']]
        stage = [fmt(data['cpu'][k]['meanMs'],3) for k in ['simulation','audio','render']]
        js = [s['jsHeap']['usedSize'] for s in raw['samples'] if s['jsHeap']]
        rss = [p['rssBytes'] for s in raw['samples'] for p in s['processes'] if p['rssBytes']]
        mem = [fmt(max(a)/1048576,1) if a else '—' for a in (js,rss)]
        gpu = [fmt(data['gpu']['meanMs']),str(data['gpu']['sampleCount'])]
        lines.append('| '+' | '.join([name,*peak,*stage,*gpu,*mem])+' |')
    if historical or (folder/'render.json').is_file():
        lines.extend(controlled_frames(folder, protocol))
    else:
        lines.append('')
    observed = [r for r in rows.values() if r['status'] != 'NOT RUN']
    voyage = 'voyage.json' if historical else 'cycles.json'
    lines.extend(['## Scope of the results','',
                  f"{sum(r['status']==fail for r in observed)}/{len(observed)} fixed-tier observations "
                  f"and {sum(r['status']==fail for r in pairs['rows'])}/{len(pairs['rows'])} paired observations "
                  'missed the 60 FPS target. Every failure remains in the evidence. '
                  f'The [controlled voyage]({voyage}) independently exercises operations that late frames can miss. '
                  'See [interpretation and limitations](../../docs/PERFORMANCE.md).',''])
    return '\n'.join(lines)


def controlled_frames(folder, protocol):
    lines = []
    render = read(folder,'render')
    lines.extend(['','## Controlled High frame cost','',
                  'Each matched pair uses the same camera, commands, 49619 seed and simulation tick. '
                  'The externally controlled clock advances thirty simulation ticks per draw. '
                  'An additional full RGBA readback drains queued work. Each table entry is the median of three '
                  'independent browser repetitions. Serial elapsed time includes stepping, submission and readback. '
                  'Split query results are command stream measurements under SwiftShader. '
                  'They cannot be added to host timings or converted into a gameplay FPS claim.','',
                  '| Plan | Tick | Build | Serial ms | Before copy ms | Copy ms | After copy ms | Valid queries (sets) |',
                  '| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |'])
    hits = 0
    for i in range(6):
        for j in range(0,6,2):
            hits += int(render['runs'][j]['rows'][i]['rgba'] == render['runs'][j+1]['rows'][i]['rgba'])
        for build in protocol.builds:
            frames = [b['rows'][i] for b in render['runs'] if b['build']==build]
            sample = frames[0]
            costs = [row['splitMs'] for row in frames if row['splitMs'] is not None]
            cmd = ' | '.join(fmt(median(q[c] for q in costs) if costs else None,3) for c in range(3))
            lines.append(f"| {sample['id']} | {sample['tick']} | {build} | "
                         f"{median(r['serialMs'] for r in frames):.2f} | {cmd} | {len(costs)} |")
    lines.extend(['',f"**{hits}/18** paired colour buffers had identical SHA-256 values. "
                  'See [the individual readbacks and query results](render.json).',''])
    return lines


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', nargs='?', type=Path, default=ROOT/'evidence/fv-010')
    print(report(parser.parse_args().folder), end='')
