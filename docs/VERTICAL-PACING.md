# Combat from the Rift to the upper atmosphere

The [vertical trial](../scripts/vertical-observatory.js) measures how often a pilot can return fire during Free Flight. It uses the same nominal range, central cone, terrain checks and three-second separation between encounters as the [FV-004 trial](PACING.md). The [receipt](../evidence/fv-004b/vertical.json) separates first contact, quiet intervals, attacks, player hits and losses.

## What the pilot encountered

Each of the 105 flights presented a nominal Pulse opportunity within ten seconds and drew fire aimed at the player. All reached 45 seconds. The percentages below describe geometric opportunities over 6,750 samples per group. The interval columns measure quiet time between forward encounters. Hits count actual player damage events against aircraft.

| Flight | Forward samples | Median gap | Longest gap | Hits |
| --- | ---: | ---: | ---: | ---: |
| Historical FV-004 | 35.97% | 8.15 s | 19.4 s | 470 |
| FV-004 handling, surface | 36.30% | 6.20 s | 16.6 s | 557 |
| FV-004 handling, cloud | 26.74% | 5.45 s | 18.1 s | 453 |
| FV-004 handling, upper | 33.56% | 6.80 s | 10.6 s | 540 |
| Classic Atmospheric, surface | 31.84% | 5.50 s | 11.5 s | 563 |
| Classic Atmospheric, cloud | 27.67% | 5.50 s | 9.5 s | 481 |
| Classic Atmospheric, upper | 32.89% | 6.70 s | 12.7 s | 595 |

Classic Atmospheric surface runs had a smaller share of samples with aircraft ahead and more frequent returns to contact than historical FV-004. The cloud and upper flights use level paths. Comparing them with the surface runs combines the effects of altitude, path and encounter behaviour.

During the ten-minute vertical trial the pilot lost a hull on the first attempt. The second sortie completed eleven climbs and descents, reaching 10,233 m. The first successful round trip on that flight reached the upper band on tick 1,187 and returned below the deck on tick 5,696. The observed peaks included 11 live Dominion craft, eight active Union craft, 32 NPC shots and 11 player shots. These are individual maxima.

## Reproduce the measurements

Run from the repository root on Linux x64 with Bun 1.4.5. The checks are deterministic on that runtime. The script sends its report to standard output and does not change game settings.

```sh
bun test tests/vertical-observatory.test.js
bun scripts/vertical-observatory.js > /tmp/vertical.json
cmp /tmp/vertical.json evidence/fv-004b/vertical.json
```

For individual routes, the following example prints the Classic Atmospheric surface departures. Substitute `'cloud'` or `'upper'` for a level trial and `'fv004'` for the reference handling profile. Call `lanes()` with no arguments to reproduce the historical ruleset 4 pilot.

```sh
bun -e "import {lanes} from './scripts/vertical-observatory.js'
for (const r of lanes('classic-v1','surface').routes)
  console.log(r.start, r.density, r.outcome, r.aim, r.forward, r.fire)"
```

## Seven groups of fifteen flights

Each group uses seed 49619, five departures and three combat densities. The pilot holds Pulse and full throttle heading north and engages the burner between four and nine seconds. Each flight lasts 45 simulated seconds or ends at pilot loss. The script retains every loss. Surface departures pitch up 0.52 rad during the boost and then level out, following the original FV-004 manoeuvre. Some flights reach the cloud deck. For cloud and upper departures the pilot stays level throughout to isolate sustained activity in those bands.

| Receipt field | Ruleset | Handling | Departure |
| --- | --- | --- | --- |
| `accepted` | 4 | FV-004 | Regional start |
| `reference` | 5 | FV-004 | Regional start |
| `referenceCloud` | 5 | FV-004 | 2,900 m |
| `referenceUpper` | 5 | FV-004 | 7,600 m |
| `surface` | 5 | Classic Atmospheric v1 | Regional start |
| `cloud` | 5 | Classic Atmospheric v1 | 2,900 m |
| `upper` | 5 | Classic Atmospheric v1 | 7,600 m |

The historical comparison covers the [accepted merge](https://github.com/QSOLKCB/Free-Vector/commit/22f44d5f0c05e579b1d35471a111dd627fc08370). Its SHA-256 is the digest of the JSON emitted by `compare(api,'living')`, independently run on that checkout. The script checks the retained ruleset 4 against that digest. Each atmospheric group must match the original 15/15 early opportunities, receive fire on every route and include both hostile fire from within the player's altitude band and confirmed player hits on aircraft. The measured shares and gaps can still change.

- Divide time fields by 120 for simulated seconds. `nearByTen` counts routes with a live enemy centre inside the 8° assist cone and 1,500 m nominal Pulse range by 10 s. `forwardSamples / samples` measures how often a hostile centre is ahead within 30° and 2,300 m, sampled ten times per second. Solid geometry blocks both. Cloud opacity, display resolution, lead and pilot reaction can affect a real shot.
- `forward` groups geometric opportunities. `directed` groups actual hostile shots aimed at the pilot. Both report delay to first contact, intervals between episodes and the remaining quiet tail separately. The median pools gaps across routes. A flight with no observation has no onset and contributes its full length to the tail.
- `hostileShots` includes attacks on the player from structures and aircraft. `airShots` counts only aircraft, and `sameBandShots` further restricts the shooter's position to the player's altitude band at launch. `unionShots` and `crossfire` distinguish ally launches and hostile fire directed elsewhere. `playerAirHits` counts confirmed player hits on aircraft. A kill before the enemy can open fire can raise `airKills` without raising `playerWins`.

## Vertical endurance

For 72,000 ticks the Classic Atmospheric pilot takes off from the surface in Warzone, holds Pulse and full throttle, and requests five seconds of boost in each 20-second window. After two seconds the pilot pitches up to 1.44 radians. The pilot reverses pitch above 10,000 m and below 1,950 m using at most 0.016 rad per tick. The pilot uses ordinary inputs throughout.

Each round trip must reach the upper atmosphere and return below the cloud base within one live sortie. A loss restarts from the next region with no crossing credit carried forward. The report includes starts, losses, longest run, the first return and activity by altitude. Every tick checks displacement against speed, the flight envelope, distinct ship identities and the [FV-004 resource bounds](PACING.md). The event digest covers all nonempty event ticks. The path digest covers tick, position, orientation, speed, shield and hull sampled at 10 Hz.

These measurements cover simulated combat and bounded collections. Rendering performance, cloud readability, flight feel and enjoyment need separate browser and owner checks.
