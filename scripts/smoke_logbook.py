# SPDX-License-Identifier: Apache-2.0
"""Round-trip actual file downloads with the port's native file picker."""
from hashlib import sha256
from pathlib import Path
import json

from smoke_explore import require, wait
from smoke_living import enter


def check_backup(page, report):
    def load(payload):
        with page.expect_file_chooser() as chooser:
            enter(page, "#port-import")
        page.once("dialog", lambda dialog: dialog.accept())
        chooser.value.set_files(dict(name="pilot.json", mimeType="application/json", buffer=payload))

    def export():
        with page.expect_download() as dl:
            enter(page, "#port-export")
        return Path(dl.value.path()).read_bytes()

    enter(page, "#career")
    enter(page, "#port-tab-market")
    enter(page, "#port-buy-machinery")
    wait(page, "flightReport().player?.rev===1")
    pilot = page.evaluate("flightReport().player")
    enter(page, "#port-tab-log")
    original = export()
    bad = json.loads(original)
    require(bad["player"] == pilot, "Export differs from dock")
    bad["player"]["credits"] += 1
    load(json.dumps(bad, ensure_ascii=False, separators=(",", ":")).encode())
    wait(page, "document.querySelector('#port-message').innerText.includes('verification failed')")
    require(export() == original, "Invalid checkpoint changed the save")
    page.once("dialog", lambda dialog: dialog.accept())
    enter(page, "#port-reset")
    wait(page, "flightReport().player.rev===0")
    enter(page, "#port-tab-log")
    load(original)
    wait(page, "flightReport().player.rev===1")
    require(page.evaluate("flightReport().player") == pilot, "Different captain after restore")
    enter(page, "#port-tab-log")
    require(export() == original, "Round-trip changed receipt identities")
    report["backup"] = dict(tamperedBalance="rejected", reset=True, identicalRestore=True,
                            sha256=sha256(original).hexdigest(), revisions=pilot["rev"])
