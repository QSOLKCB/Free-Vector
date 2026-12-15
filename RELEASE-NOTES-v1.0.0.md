# Free-Vector v1.0.0 · The Free Vector

**Release candidate for owner review** · QSOL-IMC · Generation I

Leave Courier Deck on a small freight job and decide what to do with the proceeds. Refit the Kestrel for mining, save up for a heavy hull or take a contract in another star system. You can open Corporate Sovereignty at a port or leave the case untouched for your entire career.

## Start flying

1. Verify `Free-Vector-v1.0.0-Offline.zip` against its separately supplied SHA-256, then extract it. Open `Free-Vector/index.html` in a desktop browser with WebGL 2. Keep graphics acceleration enabled. No account, network connection or installer is needed to play.
2. Choose **Training academy** to fly now or open **First flight guide**. Mouse or arrows steer, **W/S** change throttle, **A/D** roll, **Left Shift** boosts and **Space** fires. Use **V** to switch views, **M** for the chart and **Esc** to pause.
3. Want a peaceful first job? In **Independent Pilot**, choose Priority freight at Courier Deck. Keep four hold spaces free and fly through the service ring at Meridian. The contract pays when you dock.

## Included in Generation I

- **Flight and combat.** The original range, Classic Atmospheric handling, expeditions, Arcade, Story, Instant combat, mountain tunnels, guarded facilities and upper-atmosphere flight.
- **A persistent career.** Survey seven planetary surfaces, follow trade lanes, recover wrecks and trade across Reach, Lyra and Veil. Buy ships and equipment, keep other hulls at their recorded berths and choose when to risk a flight.
- **Industry and fleets.** Scan a seam, extract and collect finite material, refine it or manufacture goods. Lead a squadron, fly from a carrier or command a heavy vessel. Practise large-ship handling in Fleet Academy.
- **Corporate Sovereignty.** Six optional chapters and eighteen operations. Recover records, decide who receives them and live with the consequences. Three outcomes lead back to ordinary flying. Practice pays no second reward.
- **Presentation.** Four display profiles, a reduced-motion option, separate sound buses, adaptive music, a photo view and ten showcase flights. The offline Observatory compares fourteen flight plans with temporary pilots.

## What changed since v0.9.0

The optional guide follows remapped keys and is available from Training and ordinary pause. New captains get a first-job hint. The pause screen explains that leaving a flight restores the last dock and keeps a booked contract. The title menu now clears the feature tiles at compact desktop widths. Logbook instructions explain how to change browsers safely.

The release audit adds a continuous Grand Voyage, a separate Shrike deployment and return, independent profession checks, cross-profile imports and a stricter desktop hardware record. The same 120 Hz handling, collision, economic and campaign rules apply.

## Keep your captain

Before changing folders, game copies or browser profiles, dock and use **Logbook → Export save**. Keep the original file. In a fresh profile select **Import file**, then check your berth, credits, owned ships and cargo before continuing. Existing v1 and v2 readers can move eligible histories into v3. The game checks the journal and refuses conflicting replacements. A jump alone does not save a new berth. Quitting in flight restores your last durable checkpoint.

If file storage is restricted, serve the extracted folder on loopback with `python3 -m http.server 8000 --bind 127.0.0.1`, open `http://127.0.0.1:8000/` and import the backup. Use the same browser, address and port to keep that save available.

## Known limits and review status

- Rime and Ione have orbital service only. Heavy interstellar travel is restricted to Reach ↔ Lyra. Carrier recovery requires a stationary carrier and a valid crossing.
- Software-rendered High observations have missed 60 FPS. The 1920 × 1080 High target applies separately to each workload. Dedicated GPU measurements, physical controls, real-time endurance and a complete owner campaign playthrough are outstanding.
- The detached review identifies the exact source, tree, game ZIP and evidence. Candidate acceptance, permission to merge and permission to tag and publish remain separate owner decisions.

Free-Vector is distributed under Apache-2.0. The offline archive includes the licence, the local three.js MIT licence and the applicable notices in START-HERE.txt.
