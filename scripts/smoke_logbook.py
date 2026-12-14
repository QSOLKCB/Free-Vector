# SPDX-License-Identifier: Apache-2.0
"""Round-trip actual file downloads with the port's native file picker."""
from hashlib import sha256
from pathlib import Path
import json

from smoke_explore import require, wait
from smoke_living import enter


def accept_order(page, verb):
    # close() clears [open] immediately, but removes the old DOM node in a
    # later close event. Require exactly one live modal and the intended verb.
    modal = page.locator("dialog#pilot-confirm[open]")
    modal.wait_for(state="visible")
    button = modal.get_by_role("button", name=verb, exact=True)
    button.wait_for(state="visible")
    require(button.get_attribute("id") == "pilot-accept", "Unexpected confirmation control")
    button.press("Enter")


def check_dialog_overlap(context):
    # Deterministic copy of the DOM overlap seen in Actions run 49327652915.
    # Keep it off the game page and do not rely on a particular frame rate.
    fixture = context.new_page()
    try:
        fixture.set_content("""
            <dialog id="pilot-confirm"><button id="pilot-accept">New pilot</button></dialog>
            <dialog id="pilot-confirm" open><button id="pilot-cancel">Cancel</button>
              <button id="pilot-accept">Restore</button></dialog>
            <script>document.onclick=e=>document.body.dataset.clicked=e.target.textContent</script>
        """)
        require(fixture.locator("#pilot-accept").count() == 2, "Expected a pending close")
        accept_order(fixture, "Restore")
        require(fixture.locator("body").get_attribute("data-clicked") == "Restore", "Wrong dialog")
    finally:
        fixture.close()


def check_backup(page, report):
    def load(payload):
        with page.expect_file_chooser() as chooser:
            enter(page, "#port-import")
        chooser.value.set_files(dict(name="pilot.json", mimeType="application/json", buffer=payload))
        accept_order(page, "Restore")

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
    enter(page, "#port-reset")
    accept_order(page, "New pilot")
    wait(page, "flightReport().player.rev===0")
    enter(page, "#port-tab-log")
    load(original)
    wait(page, "flightReport().player.rev===1")
    require(page.evaluate("flightReport().player") == pilot, "Different captain after restore")
    enter(page, "#port-tab-log")
    require(export() == original, "Round-trip changed receipt identities")
    with page.context.browser.new_context(offline=True) as isolated:
        check_dialog_overlap(isolated)
    report["backup"] = dict(closedDialogIgnored=True, tamperedBalance="rejected", reset=True, identicalRestore=True,
                            sha256=sha256(original).hexdigest(), revisions=pilot["rev"])
