"""Verify two local read-only checkouts and reproduce the FV-005B donor observations."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
LOCK = ROOT / "evidence/fv-005b/donor-lock.json"
GAMES = ("VAGRANT_STARS", "IRONWAKE")
GAME_FILES = """
NOTICE.md README.md js/app.js js/controller.js js/ui.js js/mod-api.js js/modding.js
js/sim/ai.js js/sim/data.js js/sim/encounters.js js/sim/missions.js js/sim/player.js js/sim/world.js
vendor/vanillajs/LICENSE vendor/vanillajs/NOTICE vendor/vanillajs/PROVENANCE.json
vendor/vanillajs/modules/math/index.js vendor/vanillajs/modules/input/index.js
""".split()
COLLECTION = """
LICENSE NOTICE README.md HOW_TO_MAKE_OFFLINE_GAMES.md MOD_GUIDE.md
VAGRANT_STARS/js/sim/hazards.js IRONWAKE/js/sim/campaign.js
shared/vendor/galaxy/LICENSE shared/vendor/galaxy/LICENSES/MPL-2.0.txt
shared/vendor/galaxy/NOTICE.md shared/vendor/galaxy/PROVENANCE.json
shared/vendor/galaxy/data/uff/NOTICE shared/vendor/galaxy/data/uff/provenance.json
""".split() + [f"{game}/{path}" for game in GAMES for path in GAME_FILES]


def inspect(repo, name, commit, tree, paths, scratch):
    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", *args], cwd=repo).decode().strip()

    if git("rev-parse", "HEAD", "HEAD^{tree}").splitlines() != [commit, tree]:
        raise SystemExit(f"{name}: expected {commit}, tree {tree}")
    files = {}
    for row in git("ls-tree", "-r", "--full-tree", commit, "--", *sorted(paths)).splitlines():
        mode, kind, blob, path = row.split(maxsplit=3)
        path_on_disk = repo / path
        if kind != "blob" or mode != "100644" or path_on_disk.is_symlink():
            raise SystemExit(f"{name}/{path}: expected regular file")
        data = path_on_disk.read_bytes()
        if hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() != blob:
            raise SystemExit(f"{name}/{path}: worktree differs from pinned Git blob")
        files[path] = {"blob": blob, "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data)}
        # Donor imports use checked copies only.
        if path.endswith(".js"):
            local = scratch / path
            local.parent.mkdir(parents=True, exist_ok=True)
            local.write_bytes(data)
    if set(files) != set(paths):
        raise SystemExit(f"{name}: unexpected file set {sorted(set(paths) ^ set(files))}")
    return {"commit": commit, "tree": tree, "files": files}


# Exercise low-level APIs. Replaying an old offer directly is a counterexample
# to unique settlement at this boundary, not a claim about UI reachability.
PROBE = """
import * as P from "./js/sim/player.js"
import * as M from "./js/sim/missions.js"
import * as D from "./js/sim/data.js"
import * as C from "./js/controller.js"
const p = P.newPlayer(1), home = p.station ?? p.base
const ports = D.STATIONS ?? D.BASES, catalog = JSON.stringify(ports)
const start = {home, credits:p.credits, free:P.cargoFree(p), worth:P.netWorth(p), level:P.levelOf(p)}
const bought = P.buyGood(p,home,"water",2)
const loaded = {ok:bought.ok, credits:p.credits, free:P.cargoFree(p), worth:P.netWorth(p),
                portsUnchanged:catalog === JSON.stringify(ports)}
const sold = P.sellGood(p,home,"water",2)
const unloaded = {ok:sold.ok, credits:p.credits, free:P.cargoFree(p)}
const job = M.jobsAt(p,home).find(j=>j.kind==="courier" || j.kind==="delivery")
const to = job.base ?? job.dest
const accepted = M.acceptJob(p,job).ok
const freight = {accepted,id:job.id,to,units:job.cargo,free:P.cargoFree(p),worth:P.netWorth(p)}
const first = M.missionOnDock(p,to), immediate = M.missionOnDock(p,to)
const again = M.acceptJob(p,job).ok, retry = M.missionOnDock(p,to)
const settlement = {first:first.reward,immediate,reaccepted:again,retry:retry?.reward ?? null,
                    count:p.stats.missions,portsUnchanged:catalog === JSON.stringify(ports)}
const events = D.marketEvent && Array.from({length:5},(_,day)=>{
    const event = D.marketEvent(1,home,day)
    return event && [event.good,Math.round(100*event.mult)]
})
const device = new (C.PilotGamepad ?? C.CaptainGamepad)()
const pad = {index:0,id:"test",mapping:"standard",buttons:Array(16).fill(null),axes:[0,0,0,0]}
const navigation = [0,10,20,419,420,569,570].map(ms=>{
    pad.buttons[13] = {pressed:ms!==10}
    return device.sample([pad],"dock",ms).nav
})
console.log(JSON.stringify({start,loaded,unloaded,freight,settlement,events,navigation}))
"""


# Exercise the receiving functions. Compare only properties with a common domain.
TRANSFER = """
import * as V from "./VAGRANT_STARS/js/sim/data.js"
import * as I from "./IRONWAKE/js/sim/data.js"
import * as P from "./VAGRANT_STARS/js/sim/player.js"
import { PilotGamepad } from "./VAGRANT_STARS/js/controller.js"
const src = process.argv[1]
const FV = await import(src+"/career-data.js")
const pilot = await import(src+"/career.js")
const port = await import(src+"/port-controls.js")
const {PORTS} = await import(src+"/ports.js")
const results = {}
function check(name,actual,expected) {
    if (actual !== expected) throw Error(name+": "+actual+" != "+expected)
    results[name] = (results[name] ?? 0) + 1
}
for (const [index,[id,item]] of Object.entries(V.GOODS).slice(0,7).entries()) {
    check("catalogue",Object.keys(FV.GOODS)[index]===id &&
        FV.GOODS[id].name===item.name && FV.GOODS[id].price===item.price,true)
    const a = P.newPlayer(), b = pilot.newPlayer()
    const startA = P.netWorth(a), startB = pilot.netWorth(b)
    const capacityA = P.cargoFree(a), capacityB = pilot.cargoFree(b)
    for (let n=0; n<=capacityB; n++) {
        for (let sealed=0; sealed<=capacityB-n; sealed++) {
            a.mission = sealed ? {kind:"courier",loaded:true,cargo:sealed} : null
            b.mission = sealed ? {kind:"courier",qty:sealed} : null
            a.cargo = b.cargo = n ? {[id]:n} : {}
            check("holdAndWealth",P.cargoUsed(a)===pilot.cargoUsed(b) &&
                capacityA-P.cargoFree(a)===capacityB-pilot.cargoFree(b) &&
                P.netWorth(a)-startA===pilot.netWorth(b)-startB,true)
        }
    }
}
for (let score=-100; score<=100; score++)
    check("standing",pilot.standing(score),P.standing(score/100))
const a = P.newPlayer(), b = pilot.newPlayer()
const baseA = P.netWorth(a)-a.credits, baseB = pilot.netWorth(b)-b.credits
while (P.nextLevelAt(a)!==null) {
    const threshold = P.nextLevelAt(a)
    for (const worth of [threshold-1,threshold,threshold+1]) {
        a.credits = worth-baseA
        b.credits = worth-baseB
        check("rank",P.levelOf(a)===pilot.levelOf(b) && P.nextLevelAt(a)===pilot.nextLevelAt(b),true)
    }
}
// 0.7 * 45 is represented just below 31.5. Use an exact, independent
// tenths reference for integer rounding and count the deliberate differences.
let roundingChanges = 0
for (let n=0; n<=20000; n++) {
    const price = FV.tradeIn(n)
    check("resale",price,Math.round((n*7)/10))
    if (price !== Math.round(n*V.RESALE)) roundingChanges++
}
results.resaleDifferencesFromFloat = roundingChanges
// Five common slot indices, independently named ports and commodity counts.
for (const [i,station] of I.SECTOR.stations.entries()) {
    for (const seed of [0,1,49619,0xffffffff]) for (let day=0; day<128; day++) {
        const event = I.marketEvent(seed,station.id,day)
        const local = FV.marketEvent(seed,Object.keys(PORTS)[i],day)
        check("eventPercent",local?.percent ?? null,event && Math.round(event.mult*100))
    }
}
const pad = {index:0,id:"test",mapping:"standard",buttons:Array(16).fill(null),axes:[0,0,0,0]}
const donor = new PilotGamepad(), local = new port.PilotGamepad()
for (let step=0; step<256; step++) {
    if (step === 128) pad.index++
    pad.buttons[13] = {pressed:step%64!==4 && step%64<41}
    pad.buttons[12] = {pressed:step%64>=42}
    pad.buttons[0] = {pressed:step%16<3}
    const a = donor.sample([pad],"dock",step*20), b = local.sample([pad],step*20)
    check("dPadAndAction",a.nav===b.nav && a.pressed.has("use")===b.pressed.has("use"),true)
}
// A synthetic leg tests the transaction boundary independently of flight.
const fresh = pilot.newPlayer(1)
const job = pilot.offers(fresh).find(j=>j.kind==="courier")
const accept = {type:"accept",id:job.id}
const booked = pilot.transact(fresh,accept).player
const leg = {type:"flight",to:job.to,ticks:3000,hp:booked.hp,ammo:booked.ammo,
             kills:0,proof:job.id,lost:false}
const paid = pilot.transact(booked,leg).player
const returned = pilot.transact(paid,{...leg,to:job.from,proof:null}).player
check("job",paid.stats.missions===1 && paid.credits===fresh.credits+job.reward,true)
check("job",pilot.transact(paid,leg).ok,false)
check("job",returned.station===job.from && !pilot.transact(returned,accept).ok,true)
console.log(JSON.stringify(results))
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("offline_games", type=Path)
    parser.add_argument("invariant", type=Path)
    parser.add_argument("--emit", action="store_true", help="print a candidate receipt for review")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        scratch = Path(tmp)
        games = inspect(args.offline_games, "OFFLINE-GAMES",
                        "2ccc87108316327ff19b622d62952114d555aee7",
                        "e3544b662557b9178989aeb1570866b515a21469", COLLECTION, scratch)
        invariant = inspect(args.invariant, "INVARIANT",
                            "47bec78c46485f98d6b247fa60fce4bb32fc8555",
                            "8b3043976ee4ba3ce55c866ee4526901e7019a53",
                            ["LICENSE", "invariants/INV-012.md"], scratch)
        notice = (ROOT / "OFFLINE-GAMES-NOTICE.txt").read_bytes()
        if hashlib.sha256(notice).hexdigest() != games["files"]["NOTICE"]["sha256"]:
            raise SystemExit("Free-Vector's OFFLINE-GAMES notice differs from the source")
        observations = {game: json.loads(subprocess.check_output(
            ["bun", "-e", PROBE], cwd=scratch / game)) for game in GAMES}
        comparisons = json.loads(subprocess.check_output(
            ["bun", "-e", TRANSFER, str(ROOT / "src")], cwd=scratch))
    report = {"QSOLKCB/OFFLINE-GAMES": games, "QSOLKCB/INVARIANT": invariant,
              "donorObservationsSeed1": observations, "freeVectorChecks": comparisons}
    if args.emit:
        print(json.dumps(report, sort_keys=True, indent=2))
    elif report != json.loads(LOCK.read_bytes()):
        raise SystemExit("Donor identity or observation mismatch. Compare --emit output with the lock.")
    else:
        print(f"PASS: {len(games['files']) + len(invariant['files'])} pinned files, "
              f"two donor observations reproduced, Free-Vector checks {comparisons}")


if __name__ == "__main__":
    main()
