# SPDX-License-Identifier: Apache-2.0
"""Synthetic controls for receipt checking. No test in this file is a hardware measurement."""
from argparse import Namespace
from contextlib import redirect_stdout
from copy import deepcopy
import hashlib
import io
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import observatory
from observatory_contract import (ENDURANCE, REPORTS, SEED, SIZE, TIERS, WORKLOADS, aggregates,
                                  case, check_host, check_job, check_renderer, config, dimensions,
                                  encode, metrics, schedule, sha, verify_trial, write)
from observatory_contract import (ARCHIVE, BASELINE, FREE_VECTOR, MERCHANT, GENERATION_I, OBSERVATORY, RELEASE, ROOT, SPECTACLE, TAPES, edition, input_hash,
                                  verify_legacy, verify_trace)
from observatory_controller import supports

SOURCE = dict(commit="a" * 40, tree="b" * 40, runtimeSource="c" * 64, zipSha256="d" * 64, development=False)
SOFTWARE = dict(mode="swiftshader", expectGpu="", browser="test-browser", gpu=[])
GPU = "NVIDIA GeForce RTX 5060 Ti"
DEVICE = dict(mode="dedicated", expectGpu="RTX 5060 Ti", browser="test-browser",
              gpu=[dict(name=GPU, driver="test-driver", vramMiB=16384)])


def plan(name, ticks):
    return dict(id=name, seed=SEED, version=1, tick=ticks, status="flying", ruleset=5,
                trace=deepcopy(TAPES[name]["trace"]), done=ticks == TAPES[name]["limit"], hash=input_hash(name, ticks))


def fixture(job, host=SOFTWARE):
    intervals = [20] * (job["seconds"] * 50)
    ticks = job["seconds"] * 120
    device = GPU if host["mode"] == "dedicated" else "ANGLE (SwiftShader)"
    settings = config(job)
    tier = job["quality"]
    level = list(TIERS).index(tier)
    settings.update(hz=120, audioRequested=True, effective=dict(
        quality=tier, level=level, height=TIERS[tier], resolution=100, size=1, exposure=1,
        effects=True, detail=level > 0, lights=True, particles=True, weather=level > 0, sound=dict(master=72),
        bloom=level >= 2, grade=level >= 2, shadows=False, fov=62, adaptiveResolution=False))
    name = job["ids"][0]
    data = dict(schema="free-vector.observatory.telemetry.v1", config=settings, phase="complete",
                status="FAIL", elapsedMs=job["seconds"] * 1000, warmupMs=job["warmup"] * 1000,
                frames=len(intervals), ticks=ticks, catchUps=0, intervalsMs=intervals, errors=[],
                renderer=dict(device=device, masked=False, viewport=SIZE[:], dpr=1, buffer=dimensions(job["quality"])),
                warmupTicks=0, transitions=[], transitionCount=0,
                workload=plan(name, ticks), metrics=metrics(intervals, ticks))
    return dict(capture="PASS", errors=[], job=deepcopy(job), data=data, chromium=host["browser"],
                contextLosses=0, device=device, backgroundLimit=[6,10,13,16][level],
                wallMs=(job["seconds"] + job["warmup"]) * 1000, zipSha256=SOURCE["zipSha256"],
                hostSha256=hashlib.sha256(encode(host)).hexdigest())


class ObservatoryTest(unittest.TestCase):
    def test_all_reference_input_tapes_and_transition_order(self):
        hashes = "9cffb265 124cc395 b25b1671 07d064ed 395b9665 9d2aa4e2 67539f2b 314006ee " \
                 "09962dec 2384e1e5 be38f545 b50da7fc eb0ab8a0 87ebb5f0"
        self.assertEqual([input_hash(name, TAPES[name]["limit"]) for name in WORKLOADS], hashes.split())
        transitions = [dict(summary=plan("carrier", 2217), id="station")]
        data = dict(transitions=transitions, workload=plan("station", 180), transitionCount=1,
                    ticks=2200, warmupTicks=197)
        verify_trace(data, ["carrier", "station"])
        with self.assertRaises(ValueError):
            verify_trace(data, ["carrier", "mining"])
        with self.assertRaises(ValueError):
            verify_trace(dict(data, warmupTicks=200), ["carrier", "station"])

    def test_schedule_preserves_protocol_and_counterbalances_pairs(self):
        args = Namespace(suite="full", qualities=TIERS, repetitions=3, detail="full",
                         seconds=15, warmup=2, workloads=WORKLOADS, probe_other_tiers=None)
        old = schedule(args, ARCHIVE)
        self.assertEqual([j["build"] for j in old[:8] if j["id"] == "living"],
                         ["FV-008", "FV-009", "FV-009", "FV-008"])
        previous_jobs = schedule(args, GENERATION_I)
        self.assertEqual([j["build"] for j in previous_jobs[:8] if j["id"] == "living"],
                         ["FV-009", "FV-010", "FV-010", "FV-009"])
        traders = schedule(args, MERCHANT)
        jobs = schedule(args)
        self.assertEqual(len(jobs), 56 * 3 + 4 * 3 + 4)
        self.assertEqual([j["build"] for j in traders[:8] if j["id"] == "living"],
                         ["FV-010", "FV-011", "FV-011", "FV-010"])
        for prior, current in zip(traders, jobs, strict=True):
            check_job(prior, DEVICE, MERCHANT)
            self.assertEqual(dict(prior, build=current["build"]), current)
        self.assertEqual([j["build"] for j in jobs[:8] if j["id"] == "living"],
                         ["FV-011", "FV-012", "FV-012", "FV-011"])
        for previous, prior, current in zip(old, previous_jobs, jobs, strict=True):
            check_job(prior, DEVICE, GENERATION_I)
            self.assertEqual(dict(prior, build=current["build"]), current)
            check_job(previous, DEVICE, ARCHIVE)
            self.assertEqual(dict(previous, build=current["build"]), current)
        self.assertEqual([j["seconds"] for j in jobs[-4:]], [1200, 1800, 1800, 3600])
        for job in jobs:
            check_job(job, DEVICE)
            if job["group"] != "endurance":
                self.assertEqual((job["seconds"], job["warmup"]), (15, 2))
        args.suite, args.probe_other_tiers = "software", 1
        jobs = schedule(args)
        self.assertEqual(len(jobs), 56 + 12)
        self.assertEqual(sum(j["seconds"] == 1 for j in jobs), 42)

    def test_wrong_generation_or_candidate_cannot_relabel_a_trial(self):
        records = ROOT / "evidence/fv-009/performance"
        run = observatory.load(records / "run.json")
        old = run["source"]
        self.assertEqual(old["zipSha256"], OBSERVATORY["zipSha256"])
        self.assertIs(edition(old), ARCHIVE)
        self.assertIs(edition(SOURCE), RELEASE)
        # FV-009 appears as both a previous candidate and the new reference.
        # Only the reference flight may carry that build in a new series.
        host = run["host"]
        sample = observatory.load(records / "trials/0001.json")
        reference = case("comparison", "living", detail="legacy", build="FV-009")
        self.assertEqual(sample["job"], reference)
        self.assertIs(edition(FREE_VECTOR), GENERATION_I)
        self.assertEqual(verify_trial(reference, sample, host, FREE_VECTOR)["status"], "FAIL")
        with self.assertRaises(ValueError):
            verify_trial(reference, sample, host, SOURCE)
        records = ROOT / "evidence/fv-010/performance"
        host = observatory.load(records / "run.json")["host"]
        sample = observatory.load(records / "trials/0001.json")
        reference = case("comparison", "living", detail="legacy", build="FV-010")
        self.assertEqual(sample["job"], reference)
        self.assertIs(edition(BASELINE), MERCHANT)
        self.assertEqual(verify_trial(reference, sample, host, BASELINE)["status"], "FAIL")
        with self.assertRaises(ValueError):
            verify_trial(reference, sample, host, SOURCE)
        records = ROOT / "evidence/fv-011/performance"
        host = observatory.load(records / "run.json")["host"]
        sample = observatory.load(records / "trials/0001.json")
        reference = case("comparison", "living", detail="legacy", build="FV-011")
        self.assertEqual(sample["job"], reference)
        self.assertEqual(verify_trial(reference, sample, host, SOURCE)["status"], "FAIL")
        with self.assertRaises(ValueError):
            check_job(case("hardware", "fleet", build="FV-011"), host)
        with self.assertRaisesRegex(ValueError, "binding"):
            verify_trial(reference, dict(sample, zipSha256=SOURCE["zipSha256"]), host, SOURCE)
        with self.assertRaises(ValueError):
            check_job(dict(reference, build="FV-008"), host)
        with self.assertRaises(ValueError):
            check_job(case("hardware", "fleet", build="FV-009"), host)
        with self.assertRaises(ValueError):
            check_job(case("hardware", "fleet", build="FV-010"), host)
        with self.assertRaises(ValueError):
            check_job(case("hardware", "fleet"), host, ARCHIVE)

    def test_shortened_reference_or_soak_rejected(self):
        for original in (case("comparison", "living", detail="legacy"),
                         *(case("endurance", name) for name in ENDURANCE)):
            for mutation in (dict(seconds=1), dict(warmup=1), dict(quality="classic"), dict(seed=43)):
                with self.subTest(job=original, mutation=mutation), self.assertRaises(ValueError):
                    check_job(dict(original, **mutation), DEVICE)
        with self.assertRaises(ValueError):
            check_job(case("endurance", "soak"), SOFTWARE)

    def test_physical_identity_and_fallback(self):
        check_renderer(DEVICE, "ANGLE (NVIDIA, " + GPU + "/PCIe/SSE2)")
        for label in ("SwiftShader", "llvmpipe", "WARP", "software", "lavapipe", "softpipe"):
            with self.subTest(label=label), self.assertRaises(ValueError):
                check_renderer(DEVICE, GPU + " " + label)
        for host in (dict(DEVICE, expectGpu="NVIDIA"), dict(DEVICE, expectGpu="RTX 4060"),
                     dict(DEVICE, gpu=[]), dict(DEVICE, gpu=DEVICE["gpu"] * 2),
                     dict(DEVICE, gpu=[dict(DEVICE["gpu"][0], driver="UNAVAILABLE")])):
            with self.assertRaises(ValueError):
                check_host(host)
        with self.assertRaises(ValueError):
            check_renderer(SOFTWARE, GPU)
        with self.assertRaises(ValueError):
            check_renderer(DEVICE, "NVIDIA GeForce GTX 1060")

    def test_archived_spectacle_observer_and_failure_remain_comparable(self):
        archived = ROOT / "evidence/fv-008/performance/candidate-1080.json"
        data = json.loads(archived.read_bytes())
        host = dict(SOFTWARE, browser=data["chromium"], cpu=data["cpu"], kernel=data["os"])
        verify_legacy(data, host, SPECTACLE)
        profile = metrics(data["intervalsMs"], data["ticks"])
        self.assertAlmostEqual(profile["fps"], data["fps"])
        self.assertEqual(round(profile["fps"], 3), .476)
        self.assertEqual(data["mean60Fps"], "FAIL")
        for mutation in (dict(warmupMs=0), dict(requestedSeconds=1), dict(zipSha256="0" * 64),
                         dict(drawingBuffer=[1280, 720]), dict(last=dict(data["last"], speed=100))):
            with self.assertRaises(ValueError):
                verify_legacy(dict(data, **mutation), host, SPECTACLE)

    def test_interruption_cannot_promote_partial_checkpoint(self):
        job = case("endurance", "stream")
        partial = dict(job=job, zipSha256=SOURCE["zipSha256"], capture="INCOMPLETE",
                       reason="Browser interrupted", progress=dict(elapsedMs=850000, frames=51000),
                       hostSha256=hashlib.sha256(encode(DEVICE)).hexdigest())
        observed = verify_trial(job, partial, DEVICE, SOURCE)
        self.assertEqual(observed["status"], "INCOMPLETE")
        self.assertEqual(aggregates([observed]), [])
        with self.assertRaises(ValueError):
            verify_trial(job, dict(partial, reason=""), DEVICE, SOURCE)

    def test_low_fps_is_inverse_mean_of_worst_frame_times(self):
        result = metrics([10] * 998 + [30, 70], 1200)
        self.assertEqual(result["p99Ms"], 10)
        self.assertAlmostEqual(result["low01Fps"], 1000 / 70)
        self.assertAlmostEqual(result["low1Fps"], 10000 / 180)
        self.assertEqual(metrics([250], 30)["low01Fps"], 4)
        for times, ticks in (([], 2), ([1, 0], 1), ([float("nan")], 1), ([100], 31), ([100], 0)):
            with self.assertRaises(ValueError):
                metrics(times, ticks)

    def test_reference_failure_survives_successful_capture(self):
        for tier in TIERS:
            job = case("hardware", "atmosphere", quality=tier)
            summary = verify_trial(job, fixture(job), SOFTWARE, SOURCE)
            self.assertEqual(summary["status"], "FAIL")
            self.assertEqual(summary["metrics"]["fps"], 50)
            self.assertEqual(summary["simulationSeconds"], 15)
        job = case("hardware", "jump", seconds=1, warmup=0)
        summary = verify_trial(job, fixture(job), SOFTWARE, SOURCE)
        self.assertEqual(summary["status"], "INCOMPLETE")
        self.assertEqual(aggregates([summary]), [])

    def test_invalid_interval_is_rejected_before_summing_the_report(self):
        job = case("hardware", "atmosphere")
        sample = fixture(job)
        sample["data"]["intervalsMs"][0] = None
        with self.assertRaisesRegex(ValueError, "Invalid intervals"):
            verify_trial(job, sample, SOFTWARE, SOURCE)

    def test_recording_mixer_must_match_the_tier(self):
        for tier in TIERS:
            job = case("hardware", "atmosphere", quality=tier)
            sample = fixture(job)
            verify_trial(job, sample, SOFTWARE, SOURCE)
            for bad in (None, 6 if tier != "retro" else 16):
                with self.assertRaisesRegex(ValueError, "Mixer"):
                    verify_trial(job, dict(sample, backgroundLimit=bad), SOFTWARE, SOURCE)

    def test_invalid_capture_negative_controls(self):
        job = case("hardware", "atmosphere")
        for path, value in [
            ("hostSha256", ""), ("zipSha256", "0" * 64), ("wallMs", 500),
            ("data.renderer.device", GPU), ("data.renderer.buffer", [1280, 720]),
            ("data.renderer.masked", True), ("data.renderer.dpr", 2),
            ("data.config.id", "fleet"), ("data.config.audio", False),
            ("data.config.effective.bloom", False), ("data.config.effective.adaptiveResolution", True),
            ("data.config.hz", 60), ("data.workload.hash", "ffffffff"), ("data.workload.trace", []),
            ("data.config.particles", False), ("data.config.quality", "retro"),
            ("data.metrics.fps", 61), ("data.metrics.p95Ms", 10), ("data.ticks", 2),
            ("data.frames", 749), ("data.warmupMs", 0), ("data.elapsedMs", 14999),
            ("data.phase", "stopped"), ("data.status", "PASS"), ("data.errors", ["loss"]),
            ("data.workload.seed", 8), ("data.workload.id", "station"), ("data.catchUps", 1),
        ]:
            raw = fixture(job)
            cursor, keys = raw, path.split(".")
            for k in keys[:-1]:
                cursor = cursor[k]
            cursor[keys[-1]] = value
            with self.subTest(field=path), self.assertRaises(ValueError):
                verify_trial(job, raw, SOFTWARE, SOURCE)

    def test_sealed_reports_recomputed_and_tampering_rejected(self):
        job = case("hardware", "atmosphere")
        run = dict(schema=observatory.SCHEMA, host=SOFTWARE, source=SOURCE, jobs=[job], complete=True)
        with TemporaryDirectory() as tmp, patch.object(observatory, "verify_archive", return_value=SOURCE["zipSha256"]):
            root = Path(tmp)
            (root / "trials").mkdir()
            write(root / observatory.result_path(0), fixture(job))
            with redirect_stdout(io.StringIO()):
                observatory.seal(root, run)
            digest = sha(root / "SHA256SUMS")
            self.assertEqual(observatory.verify(root, None, digest, pinned=SOURCE, historical=True), run)
            with self.assertRaises(ValueError):
                observatory.verify(root, None, digest, pinned=dict(SOURCE, tree="f" * 40), historical=True)
            page = root / REPORTS["hardware"]
            page.write_bytes(page.read_bytes().replace(b'"status":"FAIL"', b'"status":"PASS"'))
            with self.assertRaisesRegex(ValueError, "checksum"):
                observatory.verify(root, None, digest, pinned=SOURCE, historical=True)
            (root / "SHA256SUMS").write_bytes(observatory.manifest(root))
            with self.assertRaisesRegex(ValueError, "manifest checksum"):
                observatory.verify(root, None, digest, pinned=SOURCE, historical=True)
            with self.assertRaisesRegex(ValueError, "differs from trial"):
                observatory.verify(root, None, sha(root / "SHA256SUMS"), pinned=SOURCE, historical=True)

    def test_controller_observations_require_real_activity(self):
        observed = dict(events={}, devices={})
        for rig in ("keyboard-mouse", "gamepad", "throttle", "pedals", "stick", "mixed"):
            self.assertFalse(supports(rig, observed))
        observed["devices"]["pad"] = dict(mapping="standard", pressedSamples=0, axes=[dict(min=.01, max=.02)])
        self.assertFalse(supports("gamepad", observed))
        observed["devices"]["pad"]["pressedSamples"] = 1
        self.assertTrue(supports("gamepad", observed))
        self.assertFalse(supports("mixed", observed))
        observed["events"] = dict(keydown=5, mousemove=2)
        self.assertTrue(supports("mixed", observed))

    def test_dashboard_does_not_interpret_device_names_as_markup(self):
        html = observatory.dashboard({"example": dict(model="</script><b>device")})
        self.assertNotIn(b"</script><b>device", html)


if __name__ == "__main__":
    unittest.main()
