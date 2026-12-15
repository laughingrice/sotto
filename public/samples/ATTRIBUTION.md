# Instrument recording credits

Sotto includes selected, unmodified MP3 recordings from **tonejs-instruments**,
edited and assembled by **Nicholaus P. Brosowsky**:

- Project: https://github.com/nbrosowsky/tonejs-instruments
- Revision: `622c2f1c32c8cfce4158ddc3eb26e518ddef37e5`
- Sample license: **Creative Commons Attribution 3.0 Unported (CC BY 3.0)**
- License text: https://creativecommons.org/licenses/by/3.0/
- Upstream license notice: [UPSTREAM-LICENSE.md](UPSTREAM-LICENSE.md)
- Original source notes: [UPSTREAM-SOURCES.txt](UPSTREAM-SOURCES.txt)

The upstream library credits these original sources:

- Nylon guitar: **quartertone**, “ClassicalGuitar MultiSampled,” Freesound pack 11573:
  https://freesound.org/people/quartertone/packs/11573/
- Piano, violin and bowed upright bass: **VSCO / Versilian Studios Community Edition**:
  http://vis.versilstudios.net/vsco-community.html

Electric guitar and electric bass recordings are credited upstream to **Karoryfer Samples**.

Cello recordings are credited upstream to **flcellogrl**, “Real Cello Notes,”
Freesound pack 12408: https://freesound.org/people/flcellogrl/packs/12408/.

Sotto selected 77 melodic recordings and renamed their containing directories. The MP3
files are otherwise unchanged. During playback, Sotto adjusts gain, applies
attack/release envelopes, and repitches the nearest recording when necessary.
The selection, sizes, and SHA-256 hashes are listed in [manifest.json](manifest.json).
No endorsement by the recording creators is implied.

Refresh this subset using `python3 scripts/fetch-samples.py` from the repository.
The application serves its own bundled files and does not contact the upstream
sample host during playback.

## Acoustic drums

Sotto also includes 11 single-hit recordings from **Virtuosity Drums**, by
**Versilian Studios and Karoryfer Samples**, recorded at Virtuosity Musical
Instruments in Boston. The library is released under **CC0 1.0 Universal**.

- Project: https://github.com/sfzinstruments/virtuosity_drums
- Publisher: https://versilian-studios.com/virtuosity-drums/
- Revision: `9f04cf9a734527edfbb0a4eee1f674e45bbf71bc`
- License: [DRUMS-LICENSE.txt](DRUMS-LICENSE.txt)

Selected recordings cover kick, snare, sidestick, closed/open/pedal hi-hat,
high/low toms, crash, ride and ride bell. Sotto uses the mid microphone except
for the kick, which uses its close microphone. These FLAC originals were
converted to mono 44.1 kHz, 128 kbps MP3; no synthetic drum sounds are used.
Source paths, output sizes and SHA-256 hashes are recorded in `manifest.json`.
The deliberately small kit uses one velocity layer and one take per sound;
it does not reproduce the full library's articulations or round robins.
`ffmpeg` is required only when rebuilding the drum subset with the fetch script.

## Viola section

Sotto includes 13 sustained viola-section recordings from **VSCO 2 Community
Edition**, recorded by **Sam Gossner and Simon Dalzell**, with sample cutting by
**Elan Hickler / Soundemote**, released under **CC0 1.0 Universal**.

- Project: https://github.com/sgossner/VSCO-2-CE
- Revision: `440300901dfe9275fd84e0b7763af1f8443ae62e`
- Homepage: https://vis.versilstudios.net/vsco-community.html
- License: [VIOLA-LICENSE.txt](VIOLA-LICENSE.txt)
- Root-note mapping: [VIOLA-MAPPING.sfz](VIOLA-MAPPING.sfz), upstream SFZ revision
  `6dd651d55dde97fd4028699be9d4481f26917891`

The original WAVs (one sustained vibrato velocity layer, one take per note) were
converted to mono 44.1 kHz, 128 kbps MP3. This is a recorded section, not a solo
viola. Original filenames use octave labels one below Tone's; the bundled files
are named by their actual sounding pitch, verified against the upstream SFZ.
Playback uses the same gain balancing and envelopes as the other strings.
`ffmpeg` is needed to rebuild this subset; source paths and hashes are in the
manifest. The upright bass bank uses bowed recordings; electric bass remains a
separate sound. No additional instrument transposition is applied by the player.

## Steel-string acoustic guitar

Sotto includes 11 medium-velocity recordings from **Meta Steel Guitar**, part of
[Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound), under
**CC0 1.0 Universal**. This is explicitly a steel-string acoustic instrument.

- Pinned revision: `514c926efecdb3c7812bf00eedf8e5c8d61dd681`
- Source description: https://github.com/facebookincubator/Meta-open-sound/tree/main/systems/instruments/meta-steel-guitar
- License: [STEEL-GUITAR-LICENSE.txt](STEEL-GUITAR-LICENSE.txt)

Selected OGG originals were converted to mono 44.1 kHz, 128 kbps MP3 for broad
browser/iPad compatibility. One velocity layer and one recording per selected
pitch are included. Runtime repitching covers intermediate/out-of-range notes;
this subset does not select recordings by the score's physical string number.
Original paths and output hashes are in the manifest. The separately bundled
electric guitar uses the existing tonejs-instruments/Karoryfer source and CC BY
3.0 attribution above. Existing nylon guitar remains available with its stable
`guitar` preference ID.

## Warm-crunch electric guitar

Sotto includes 28 recordings from **Black and Green Guitars**, by **Karoryfer
Samples**, recorded by **Brian Wood**, under **CC0 1.0 Universal**. The green
instrument is a **Gretsch Anniversary**. This is not a Fender/Gibson emulation.

- Source: https://github.com/sfzinstruments/karoryfer.black-and-green-guitars
- Pinned revision: `b3b3249d37dc977a1a297bd2dc053e6d9b6b805c`
- License: [WARM-GUITAR-LICENSE.txt](WARM-GUITAR-LICENSE.txt)
- Original pitch mapping: [WARM-GUITAR-MAPPING.sfz](WARM-GUITAR-MAPPING.sfz)

Selected medium-velocity WAV originals were converted to mono 44.1 kHz,
128 kbps MP3. Fourteen pitches have two alternating takes each. The upstream
SFZ MIDI key centers determine pitch; its sample filenames use an octave
convention one higher than scientific pitch notation. Source paths, take
numbers, MIDI roots and output hashes are in the manifest. Sotto applies
runtime gain balancing, gentle saturation and cabinet-like filtering. The
separate clean electric bank retains the CC BY 3.0 attribution above.
