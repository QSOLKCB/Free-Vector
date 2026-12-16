#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Build a deterministic double-click edition, or verify its ZIP and sidecar."""

import argparse
import base64
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
import tempfile
from zipfile import ZIP_STORED, ZipFile, ZipInfo

from verify_vendor import verify as verify_vendor

ROOT = Path(__file__).resolve().parents[1]
ENTRY = '<script type="module" src="./src/main.js"></script>'
CSS = '<link rel="stylesheet" href="./style.css">'
LICENCES = ("LICENSE", "vendor/three/LICENSE")
MEMBERS = (*LICENCES, "index.html", "START-HERE.txt")
PREFIX = "Free-Vector/"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def manifest(files):
    return "".join(f"{sha(files[name])}  {name}\n" for name in sorted(files)).encode()


def game_page():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    style = (ROOT / "style.css").read_text(encoding="utf-8")
    if html.count(ENTRY) != 1 or html.count(CSS) != 1:
        raise ValueError("Expected one game entry and one stylesheet")
    with tempfile.TemporaryDirectory() as temp:
        output = Path(temp) / "flight.js"
        subprocess.run(["bun", "build", "./src/main.js", "--target=browser",
                        "--format=iife", "--outfile", str(output)], cwd=ROOT, check=True)
        script = output.read_text(encoding="utf-8")
    if "</script" in script.lower() or "</style" in style.lower():
        raise ValueError("Unsafe closing tag in inline content")
    digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    policy = (f"default-src 'none'; script-src 'sha256-{digest}'; style-src 'unsafe-inline'; "
              "img-src data: blob:; media-src data: blob:; font-src data:; "
              "base-uri 'none'; form-action 'none'")
    meta = f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
    page = html.replace(CSS, f"{meta}<style>{style}</style>")
    page = page.replace(ENTRY, f"<script>{script}</script>")
    return page.encode()


def instructions(version):
    return f"""FREE-VECTOR v{version}   /   THE LIVING FRONTIER   /   QSOL-IMC

Extract the whole ZIP, open Free-Vector and double-click index.html.
Use a desktop browser with WebGL 2 enabled. All game content runs locally.

YOUR FIRST FLIGHT
Choose Training academy > Take off. Click the flight view to steer with
the mouse, or use the arrow keys. Follow the amber arrow to the drones.
Hold Space or left click for three hits per drone. W/S adjust throttle,
A/D roll, Shift boosts, V changes view and Esc pauses. The optional
First flight guide in Training academy shows your current key bindings.
For a quiet flight choose Free flight and Peaceful.

YOUR FIRST PAID JOB
Choose Independent Pilot. At Courier Deck buy one unit of Machine Parts
in Market. Leave four spaces free for Priority freight in Contracts.
Book the job and choose Peaceful on the Concourse. Launch and hold W
on your starting heading. Fly through the lit ring at Meridian to dock
and collect payment. Sell the parts in Market. Check Outfitter for
upgrades and Shipyard for your next ship.

THE MERCHANT NETWORK   /   Optional freight
Back up your pilot in Independent Pilot. On the Concourse choose Join network
and Join for free. Select Traders > Join merchants > Activate.
Compare the destinations and check stock and reserved funds before departure.
Look for an assigned shipment number. Ambient traffic carries no consignment.
Commercial time advances with successful flights. Dock to save a delivery.
Use Logbook > Export Generation I to retrieve the pre-charter checkpoint.
Merchant progress needs v1.1.0. The original career still works in v1.0.0.

THE INDUSTRIAL EMPIRE   /   Optional enterprise
Back up your pilot. Join the Orbital Network and sign the free Industry
and Traders charters. Open Enterprise and confirm the new ledger.
Inspect Properties before buying or leasing. Fund operations in Accounts.
Bring ore to the right berth, move it to Warehouse and set a recipe in
Production. A paid shift advances industry only. Closing the game earns
nothing. Follow orbital consignments in Freight until the buyer settles.
Use Logbook > Export pre-enterprise to recover the earlier checkpoint.
Enterprise progress requires v1.2.0.
Fleet Command (v1.3.0) is under Enterprise. Buy another ship, assign
a captain, deposit credits and refuel. Check the day and the lane
before issuing freight orders. Logbook can export the earlier pilot.
Development (v1.4.0) uses one dock truss, funded labour and an owned
property. The installation shares the public port approach. Select its
property to see requirements, supply arrivals and available services.

Regions (v1.5.0) offers funded recovery and escort work. Choose a
named packet before departure. A recalled shipment earns no premium.
Flight plan in Enterprise brings all four desks together in v2.0.0.
Logbook names the older readers supported by each earlier checkpoint.
Keep Export save for the full career. All management is optional.

KEEP YOUR CAPTAIN
Confirmed port orders save locally. Dock to save flight progress.
Discarding a flight restores the last berth with your booking still open.
Use one window per captain. Before changing browser, location or game
version, use Independent Pilot > Logbook > Export save. Keep the JSON
somewhere safe. Use Import file to restore in a fresh browser profile.
Export original preserves a previous checkpoint after migration.

If the browser restricts local storage, export first. You can serve the
extracted Free-Vector folder on loopback with Python 3 if available.
Run python3 -m http.server 8000 --bind 127.0.0.1 in that folder, then
open http://127.0.0.1:8000/ and import the backup. Keep the same address
and port for future sessions. Stop the server with Ctrl+C.

THE SPECTACLE   /   Ten automated flights
Open Showcase and select a scene. V changes camera, H hides the overlay
and Esc pauses for restart, scene selection and settings. The recorder
plays real flight plans without opening your career. Display offers four
tiers, reduced motion, flash controls and optional hull shadows. Sound
has six level controls, positional sound and an adaptive score switch.
Start audio by clicking or pressing a key. All sound is made locally.

CORPORATE SOVEREIGNTY   /   Optional campaign
Open Independent Pilot. If you have a captain already, use Logbook to
export a backup first. At the station, open Campaign. New pilots start
at Courier Deck on Cinder Reach, close to the first job. Open the case,
read the briefing and take the assignment. You can trade, explore or
change ships between operations. Leave the case unopened to fly freely.

Use the Campaign desk to launch a sortie. Choose Peaceful to avoid
hostile encounters. J toggles guidance. Fly through the indicated
approach and slow to read or recover the objective. Follow the return
instructions and cross the service aperture to extract. Esc pauses the
sortie. Discarding it returns to the last saved checkpoint. Retry from
the briefing. Report back at the desk to review the evidence and make
decisions. Archive practice pays no credits.

Some assignments require a different berth. Use your normal flights
and the Atlas to travel there. The Reach to Lyra gate accepts heavy
ships. Switch to a regular ship for Veil. Rime and Ione offer orbital
service only. Keep the game and your exported career backups together.

THE JUMP GATE   /   First interstellar voyage
Back up your existing pilot under Independent Pilot / Logbook.
At Courier Deck join the Orbital Network and set First bearing to
Sawtooth Yards on Cinder Reach. Launch on Peaceful and hold W with
Left Shift to climb through the orbital ring. Buy Hull Alloys at the
Market. Open Atlas and sign the jump charter. Check the berth, load
and quoted fee. Choose Lyra, the Rime sounder and guidance, then launch.

Keep the controls neutral. Cross the lit jump gate and watch for the
arrival message. Press L or click the left stick to take over or resume
guidance. M / View opens the tactical chart. Esc pauses the passage.
A map order never moves the ship. Only a physical docking commits the
trip. Abandonment restores your last berth. After mooring, open Atlas
to sell your cargo or travel onward. The route home has no gate toll.
Use Display / Reduce motion and flashes for a quieter transition.

THE HELMSMAN   /   Capital ship practice
Select Fleet Academy and Peaceful. Try Knife range, Freight under fire and
Cross the bow. Use Q/E or left stick to yaw. For fine steering hold U or
both shoulders. Allow time to slow down. Press L or left stick click for
guidance. Leave the controls centred. Press again to cancel.

Follow the green ring. Heavy ships use the external slip. Fighters use
Dawn Ark unless diverted. Clear 400 m from launch before returning. Fly
in from the approach side, keep inside the marked allowance for your hull
and keep closing speed at or below 200 m/s with less sideways than inward
speed. Only an actual inward crossing counts. Check the approach panel
if refused. Academy exercises never spend or save career credits.

THE PROSPECTOR   /   Your first ore
In Independent Pilot join the Orbital Network and sign the Industry charter.
Install a field cutter in Outfitter. Leave room in the hold and fly
without a contract.
Mark a deposit on the chart (M), approach, brake with U and hold I to scan.
Hold K to extract and O to collect. Check free space before cutting. Loose
ore left at landing is lost. Dock through a gate to save the haul, then sell
or process it at Industry. Leaving a flight restores the previous checkpoint.
On a standard pad use R3 on the chart to cycle deposits. In mining flight,
hold R3 and use D-pad up to scan, right to extract, left to collect and LT
to brake. Release controls between screens. A tap of R3 still opens Photo.

FLEET COMMAND   /   Orbital exercises
Select Fleet Academy for immediate orbital exercises. Try Cut the drive
on Cadet. M opens tactical orders. T cycles targets, R selects subsystems,
J assists an approach and Space fires. Invite a wingman with G, collect
wreckage with Z and request a guided return with L. Use Settings for bindings.

In Independent Pilot, export before joining the Orbital Network or using the
Fleet desk. Visit the eastern commercial shipyard in orbit without an
active contract. Try escort duty in your fighter or buy a heavy vessel.
Board your stored fighter again to resume standard travel and trading.

CONTROLLERS   /   Settings > Controllers
Press a button on a standard gamepad, release and centre the sticks. Use D-pad to
move or adjust, A/Cross to choose, B/Circle to return, shoulders for tabs.
LS steers, RS rolls and changes throttle. Right trigger fires, left trigger
boosts. X/Square fires secondary, Y/Triangle changes view. L3 cycles service
gates. View/Select opens the chart. D-pad cycles weapons during flight.
In the chart move with LS, zoom with shoulders, confirm a mark or press
X/Square to clear. Start/Options pauses. Release buttons between screens.
For sticks, levers and pedals, stage each device and apply together. Check
each binding before flight. Physical support depends on the browser and OS.
Export profiles separately from logbooks. The local backup and restore
commands in Logbook work without the operating system file picker.

FLY INDEPENDENTLY   /   Seven worlds
Tour the frontier from Independent Pilot > System. Book a carrier to Iskra,
launch for Polar Array to scan the Ice lens station, then sell Machine
Parts and take Water Ice to Aurelia. Carriers take your active ship and
personal cargo. Finish or abandon local contracts before changing worlds.

Independent Pilot starts at Courier Deck. Fly without a contract to collect
bounties, salvage, survey readings and rare equipment. Look under Rumours
for local leads. Try the Reach Observatory bearing for a first discovery.
N cycles service gates. Cross any open ring to dock and claim earnings.

Compare trade-in with buying outright. Outright purchases park your old
craft here with its fittings and remaining ammunition. Keep enough space
on board for your cargo and courier freight. Stored hardware stays local.

MORE FLIGHTS   /   Practice and story
Choose The Underworld > Industrial Assault for a straight first pass. Hold
Space to break the shutter and its defenders. Keep level along the lights.
M opens the chart. Try free flight with Guided Training before a side shaft.
For the story, choose The Missing Manifest. Cleared chapters unlock the
next flight. Resume a saved story checkpoint from The Underworld.

Fly Expeditions > Cloudbreak for a guided ascent and dive. Choose Glasswing
Bore for the experimental enclosed route. Free Flight and Instant Combat >
Custom Battle can launch in the cloud deck or at 7,600 m. Fixed speeds are
the default. Choose Classic Atmospheric for faster valley runs. Turn back
before 12,000 m outside Ascension flights. FV-004 original keeps the previous 4 km airspace.

Try Instant Combat > Dogfight for a quick start, or Arcade for five scored
stages. Your best cleared stage score stays local when storage is available.
Story follows Petrel from distress call to safe arrival and the Reach assault.
Listen for short radio calls and read the full transmission at the bottom.
For an outbound and return training flight choose Free Flight > Ascension
practice. Hold W and boost, follow the beacon through the clouds and dock
at 18.5 km. Select Practise re-entry to fly home. In Independent Pilot choose
the orbital outpost as your first bearing without an active contract. The
last successful dock is your checkpoint. M opens the chart, N cycles gates.
For orbital trade, export a backup in Independent Pilot. From the launch
desk choose Join network and confirm the free charter. Try buying Machinery
on Cinder Reach at the starting pad. Select Beacon Nine, launch and fly
through its ring. Then choose Meridian Exchange and hold boost on approach
to the first lane markers. The lane drives you at 800 m/s. Brake or steer
to disengage. Fly the last 2.5 km yourself. Compare quotes before selling.
Look for the orbital chart, contracts and specialist dealers. Peaceful
removes pirates. Rocks and station structures remain solid. Slow to
500 m/s or less at a telescope signal. Dock to save your discoveries.
Free Flight starts on Frontier. Watch the radar for red patrols and blue cargo.
Select Peaceful on the launch screen for a quiet exploration flight.
Hostile and Warzone add more patrols. Watch your hull if your shields fail.
Choose Training Academy to practise all thirteen systems in the Weapons Laboratory.
Expeditions includes all original combat operations and exploration courses.
Steer with the mouse or arrows. W/S change throttle, A/D roll and Shift boosts.
Select primary with 1-7 or cycle beyond 7 with the wheel. Hold X and press 1-7 to set secondary.
Fire with left click or Space and right click or F. Hold a target in sight
for the Hunter lock. Fly through the coloured rings to collect supplies.
V changes camera. M opens the chart. Escape pauses and frees the mouse.
P freezes flight for a photo. Drag to orbit, +/- to zoom and H for a clean shot.

THE FLIGHT OBSERVATORY   /   Fourteen fixed plans
Use Observatory on the title screen. Select a flight, quality and length,
then Run flight. Export JSON saves your latest measurements locally.
Esc stops a run or leaves the desk. No pilot purchases or saves are made.
Short probes are diagnostic only. Hardware qualification uses the exact
package and the repository runner. The hardware guide lives in the source
repository at docs/OBSERVATORY-HARDWARE.md.

CREDITS AND CHECKSUMS
Free-Vector and the adapted work below use Apache-2.0. The local three.js
r180 renderer uses the MIT licence in vendor/three/LICENSE.
Keep both licences with the game. To check the extracted files on Linux,
run sha256sum -c SHA256SUMS in this folder.

The Independent Pilot adapts economic and station controls from
QSOLKCB/OFFLINE-GAMES at 2ccc87108316327ff19b622d62952114d555aee7.
Only the selected game logic is used. The following is the donor notice.

{(ROOT / "OFFLINE-GAMES-NOTICE.txt").read_text(encoding="utf-8")}""".encode()


def verify_archive(path):
    """Check byte identity, allowlisted names, regular files and member hashes."""
    payload = path.read_bytes()
    digest = sha(payload)
    sidecar = path.with_suffix(".zip.sha256")
    if sidecar.read_bytes() != f"{digest}  {path.name}\n".encode():
        raise ValueError("ZIP checksum mismatch")
    names = {PREFIX + name for name in (*MEMBERS, "SHA256SUMS")}
    with ZipFile(BytesIO(payload)) as archive:
        if len(archive.infolist()) != len(names) or set(archive.namelist()) != names:
            raise ValueError("Unexpected or duplicate archive member")
        for entry in archive.infolist():
            if (entry.orig_filename != entry.filename or entry.external_attr >> 16 != 0o100644
                    or entry.compress_type != ZIP_STORED):
                raise ValueError("Unexpected archive member type")
        files = {name: archive.read(PREFIX + name) for name in MEMBERS}
        if archive.read(PREFIX + "SHA256SUMS") != manifest(files):
            raise ValueError("ZIP member checksum mismatch")
    for name in LICENCES:
        if files[name] != (ROOT / name).read_bytes():
            raise ValueError(f"Licence mismatch for {name}")
    return digest


def build(directory):
    verify_vendor()
    version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Expected a numeric release version")
    files = {name: (ROOT / name).read_bytes() for name in LICENCES}
    files["index.html"] = game_page()
    files["START-HERE.txt"] = instructions(version)
    files["SHA256SUMS"] = manifest(files)
    directory.mkdir(exist_ok=True, parents=True)
    path = directory / f"Free-Vector-v{version}-Offline.zip"
    # Fixed timestamps, paths, permissions and stored bytes avoid clock and zlib variance.
    with ZipFile(path, "w") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(PREFIX + name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    path.with_suffix(".zip.sha256").write_bytes(manifest({path.name: path.read_bytes()}))
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--output", type=Path, default=ROOT / "dist", help="output directory")
    mode.add_argument("--verify", type=Path, metavar="ZIP", help="check an existing build")
    args = parser.parse_args()
    path = args.verify or build(args.output)
    print(f"PASS  {verify_archive(path)}  {path}")


if __name__ == "__main__":
    main()
