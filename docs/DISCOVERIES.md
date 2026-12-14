# Discoveries in Independent Pilot

The original 25 signals below retain their IDs. Independent Pilot v2 adds [ten more recoveries](FLEET-FLIGHT.md) along open routes, above the clouds and inside the five facilities. Fly without a booking and land to claim them.

## Your first survey

At **Courier Deck**, leave the contract board empty and set your first bearing to **Reach Observatory**. Choose Peaceful to practise navigation or bring the usual frontier patrols along. Take off and hold the original heading at 2,270 metres. Roughly four kilometres out, the Shelf wind shear survey crosses the flight path. Fly through the signal. Continue through Reach's docking ring to collect 1,100 credits from a funded port.

The return leg crosses the same airspace. A survey already in the pilot's log cannot pay a second time. Open **Rumours** for a new lead from any port.

## Finding your own route

Each region has two atmospheric readings, two pieces of lost equipment for salvage and a hidden equipment case. The leads identify landmarks and altitudes in metres above sea level. The closest unclaimed signal within 2.5 km appears locally. Use **M** to inspect it on the chart. Fly your spacecraft's centre through the field with clear sight to the source.

| Find | Collection radius | At the next dock |
| --- | ---: | --- |
| Survey | 180 m | Up to 1,100 credits |
| Lost equipment | 110 m | Up to 320 credits |
| Equipment cache | 90 m | A recovered kit, or its trade-in value if already owned |

A quick way to search an industrial site is to approach high, identify the landmark, then descend to the altitude in the rumour. Slow down before turning close to a mountainside. The equipment cases sit on the exterior approaches to the five underground facilities. A pilot flying towards a mouth can take the case and continue down the tunnel or turn away.

Use **N** to change your destination. Dock at any service ring, including your departure port after leaving its vicinity. The destination pays from its available treasury. If it cannot cover the full amount, the balance is forfeited and the site is still marked found. Fit a recovered kit once for free at any port with a compatible hull. An incompatible kit remains in storage.

The log accepts up to 64 events per open flight, including bounties and wreck salvage. A failed flight or return to the last save forfeits pending finds. Booked missions use their own objectives and rewards. Historical Free Flight and expedition discoveries stay separate from the captain's records.

<details>
<summary>Equipment locations and fitting requirements</summary>

| Region | Source of the lead | Approach at 560 m | Recovered kit |
| --- | --- | --- | --- |
| Iron Plateau | Transfer Yard | Helix Deepworks, north | Ion Blaster |
| Great Rift | Reach Observatory | Glasswing Network, west | Hunter Missile |
| Ashlands | Cinder Watch | Inferno Complex, south | Shockwave Torpedo |
| Glass Desert | Vacant Works | Blackglass Excavation, south | Singularity Cannon |
| Verdant Basin | Water Lab | Silent Reservoir, north | Plasma Accelerator |

The Kestrel can fit the Ion and Plasma kits. The Atlas adds the Hunter and Shockwave. The Swift can fit all five.

</details>

## Identity and verification

In [the catalogue](../src/discoveries.js), each site owns a stable subject such as `western-shelf`. Keep that subject when correcting a label or hint. A swept sphere test orders crossings along each simulation step. Flight checks obstructions before creating an event. The ledger validates the revision, kind and subject at docking. The subject remains spent even when the event ID changes on a later flight. Newly destroyed aircraft produce separate wreck events.

Run `bun test tests/discoveries.test.js` for the placement and flight checks. The test bounds each collection sphere with a box padded by 32 metres. Across six seeds it checks every terrain vertex needed to bound the underlying triangles and compares structure envelopes independently. A second check uses the standard seed 49619, starts a docked fixture at each rumour source and flies all 25 round trips through the simulation with ordinary control inputs. It verifies physical collection, a return through the departure ring and settlement. The direct Reach flight also checks that a second pass cannot duplicate the reward.

These are finite automated checks. The pilots fly peaceful airspace, and do not measure human difficulty, visual readability or performance under hostile fire.
