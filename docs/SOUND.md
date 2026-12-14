# Cinder Reach on the radio · FV-004

The first menu interaction starts a local Web Audio context. The title brings up the original 144 BPM *Redshift Relay* with a higher chord line. Music and effects have separate levels under Settings. Radio uses the effects level. The full text of the current call appears on the flight display even when muted.

## The score follows the encounter

The [synthesiser](../src/audio.js) builds three eight-bar loops from the same pattern instruments and chord changes as the original 32-bar arrangement. All four start on one audio-clock downbeat. Gain changes keep the rhythm intact across camera changes and slow frames. The pilot can hear the change of pace before checking the radar.

| State | What changes |
| --- | --- |
| Exploration | The high chords and delayed bell melody move forward. Drums recede. |
| Tension | Short syncopated bass notes and offbeat hats enter. |
| Combat | A four-beat kick and clipped answering lead reinforce the original breakbeat. |
| Recovery | The sustained chords take over while the rhythm falls away. |

The game supplies a music state. Playback, volume and the audio clock have no effect on game ticks or replay. Returning to a historical activity fades to the original mix. The existing rising victory and descending defeat cues play over the result screen.

## Voices and identification

Mara, Kite and Vale have hand-scored radio calls. A local synthetic voice uses three moving resonances, a pitch contour, filtered noise for consonants, a carrier tone and a short squelch tail. The voices speak short cues, including “Mayday”, “On station” and “Signal found”. Read the subtitles for the complete dialogue. There is no speech service, installed voice requirement, model or sampled performance. The music ducks during a call and returns when it ends. A new call replaces the previous transmission.

Listen for a clean Union pulse and a rougher descending Dominion burst. Impacts between other craft use a separate static sound to keep [pilot damage confirmation](COMBAT-AUDIO.md) distinct. A friendly flyby has a rounded turbine note. Hostile engines have a modulated rasp. Large craft sound lower. Pitch responds to the craft's radial motion. The pan follows the Kestrel through a roll.

## Resource limits and checks

One context holds fourteen loops. These comprise the four music parts, six regional beds, the Kestrel turbine and wind, and one passing engine per side. The nearest active airframe per side within 1,160 m drives a fixed gain and panner. Timetabled freight competes for the Union channel. Three regional panners bring the total to five fixed panners. Crossing a region or changing music state creates no new nodes.

At most 24 one-shot voices play at once. Each positional voice uses one additional gain and panner. Routine background exchanges stop starting new voices at 16. Routine pilot sounds stop at 20, direct incoming launches at 22, and radio, destruction, pickups and shield impacts at 23. The result cue can use the last slot. Saturation can drop an audio cue. It cannot drop an objective or change a score. Pause stops one-shot voices and fades the mix. The page closes the context on exit.

```sh
bun test tests/sound.test.js tests/lab.test.js
CHROME="$(command -v chromium || command -v google-chrome)"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_audio.py --chromium "$CHROME"
```

The [offline Chromium probe](../scripts/smoke_audio.py) checks real signal levels, panning, radio clips, switching score parts, return to the menu, node counts through 1,000 transitions, voice saturation, pause and disposal. The source hash identifies the exact synthesiser under test. **OWNER VALIDATION REQUIRED** for intelligibility, the perceived mix and listening comfort during flight.
