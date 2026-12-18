# Sotto v0.5

A local web practice player, starting with a public-domain Carcassi guitar study and ten ready-to-play openly licensed samples. React + TypeScript + Vite, Tone.js/Web Audio, and LilyPond SVG engraving. Local scores work without an account; optional Dropbox or OneDrive Personal sign-in reads scores directly from your cloud folder. Sotto never uploads scores or microphone audio; optional Dropbox sync uploads only favorites and per-song practice settings. The bundled instrument recordings, synthesized timbres, and metronome work offline.

**New piece? Start with [Prepare a new score](#prepare-a-new-score).**

For the player’s features and step-by-step practice workflows, choose **? Help** in the top bar or open the [Sotto practice guide](https://laughingrice.github.io/sotto/#help). The searchable guide covers playback, per-part instruments, loops, metronome/count-in, screen space, folder libraries, backups, microphone rhythm feedback, score preparation and troubleshooting. It works offline after the app has cached and uses a topic selector on smaller screens. Each topic explains where to find its controls and how to use them.

## Guitar and bass tablature

The `v0.5` tag remains the reference point before tablature work. **Library → Tab prototypes** opens the original four-bar guitar and bass examples. These now use the general exporter and natural pagination: both systems fit on one page in Notes, Tabs and Both. The **Show** selector switches views without resetting playback, loops, timing/pitch feedback or faded attempts. Tap a notehead or tab number to seek. One musical performance drives every rendering.

Tab generation is opt-in. Give each physical part a **named Staff** and its layers globally unique, named Voices; put a native string number on every pitched note/chord tone in a selected part. Keep one canonical music source. Do not manually duplicate it into TabStaff or add event IDs: the exporter assigns semantic identities before making display copies. A separate MIDI score, if present, defines playback order; visual duplication never duplicates audio. Existing notation-only exports are unchanged.

```sh
# Named Staff = "guitar", standard six-string tuning:
python3 scripts/export_score.py path/to/piece.ly --tab-part guitar=guitar-6

# Bass plus drums: drums remain conventional notation in all views.
python3 scripts/export_score.py path/to/piece.ly --tab-part bass=bass-4

# Several parts; a five-string bass profile is available too.
python3 scripts/export_score.py path/to/piece.ly \
  --tab-part guitar=guitar-6 --tab-part bass=bass-5

# Drop D: pitches are LOW TO HIGH, with explicit scientific octaves.
python3 scripts/export_score.py path/to/piece.ly \
  --tab-part guitar=guitar-6 --tab-tuning guitar=D2,A2,D3,G3,B3,E4

# Optional capo and view selection (all three views are the default).
python3 scripts/export_score.py path/to/piece.ly \
  --tab-part guitar=guitar-6 --tab-capo guitar=2 --views notation,tabs,both
```

Profiles are `guitar-6`, `bass-4`, and `bass-5` (ordinary frets 0–24). A capo records the physical instrument; it does **not** transpose source pitches. Supply sounding pitches, retaining any correct LilyPond `\transposition` or explicit exporter `--transpose` correction exactly once. For instance, low E is MIDI 40 for guitar and 28 for bass. The playback sound selector is independent of the physical tab profile. The exporter rejects missing strings, impossible frets, string collisions, string changes across ties, and disagreements between views rather than silently inventing fingering. Source tabs must still be proofread against generated string/fret choices.

By default, tab exports relax forced page turns and fixed page counts and let LilyPond paginate naturally, retaining explicit system breaks. If LilyPond compresses a tab page below its minimum spacing, the exporter retries with fewer systems per page. Use `--keep-page-breaks` for deliberate source page turns. Each view may have different spacing/page breaks; synchronization uses musical positions, not page numbers. Source includes, parsed timing, pickups, meter changes, grace notes and structured repeats are retained. Unselected parts stay in conventional notation.

For a source-labelled harmonic, `\tweak details.sotto-touch-fret #7` before the note records its touched fret separately from its pitch and displays it in angle brackets in tabs. This explicit override does not calculate a harmonic's sounding pitch or an artificial harmonic's stopped base; verify those against the source. Notes retains the source LH finger digits; the tab copy uses fret numbers without passing those digits to LilyPond's automatic string allocator.

When the printed harmonic is written an octave below its sound (for example, a local `8va` indication), add `\tweak details.sotto-sounding-octaves #1` before that note. Both ordinary and tab exports apply the sounding correction once while keeping the printed pitch. `minimumFret` and `restrainOpenStrings` guide LilyPond's automatic tablature; they do not supply the explicit per-note strings required by Sotto's exporter.

Octave artificial harmonics can additionally specify `\tweak details.sotto-base-fret #10` with `\tweak details.sotto-touch-fret #22`. Tabs shows `10<22>`: stop at 10 and touch at 22. The exporter checks the octave relationship and sounding pitch. Natural harmonics continue to show just the bracketed touch fret. Tagged fingering events (`sotto-guide-up` / `sotto-guide-down`) retain short approach-slide strokes as `/fret` or `\fret` in tabs; they add no sounding notes and do not assert a starting pitch.

For tablature exports, native `\deadNote` string attacks retain their X heads in Notes, Tabs and Both. Sotto plays a short unpitched noise tap, includes the attack in rhythm feedback, and skips pitch grading for it. A dead note's internal pitch/fret is only an engraving/string anchor, not a pitch to play. Standalone LilyPond MIDI may still realize these cross heads as short pitched notes; Sotto uses the explicit `dead` metadata instead.

The local `pdf-to-lilypond` skill has a guitar/bass tablature reference covering source evidence, string/fret verification, tuning/capo, canonical Staff/Voice structure, exact export commands and multi-view review. The exporter uses only Python's standard library and LilyPond 2.26. Violin fingering and continuous slide playback remain deferred. Complex bends and artificial harmonics still require separate review.

The optional `renderings` field extends version-1 bundles; `pages` remains the notation fallback for older players. Exported StaffSymbol/system and BarLine anchors support four/six tab lines, paired staves and silent measures. The player retains its existing one-song resume cache.

Rebuild the original CC0 examples through the same general exporter:

```sh
python3 scripts/build_tab_prototypes.py --instrument guitar --instrument bass
```

Canonical sources are in `scores/tab-prototypes/`; distributable sources, bundles and their catalog are in `public/scores/prototypes/`. Verify export and playback with:

```sh
python3 -m unittest discover -s scripts -p 'test_tab_export.py' -v
BASE_URL=http://localhost:4179/sotto/ node scripts/tab-prototype-test.mjs
```

## Deploy to GitHub Pages

The repository includes a workflow that tests, builds, and publishes the static app. No LilyPond installation or server is needed for deployment: the compiled example score is already included.

1. Open [repository Settings → Pages](https://github.com/laughingrice/sotto/settings/pages).
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Open [Actions → Deploy Sotto to GitHub Pages](https://github.com/laughingrice/sotto/actions/workflows/pages.yml), select **Run workflow**, choose **main**, and run it.
4. Once the deployment finishes, visit **https://laughingrice.github.io/sotto/**.

Subsequent pushes to `main` test and deploy automatically. Before Pages is enabled, the workflow still builds and tests successfully and skips publication. The `v0.1` tag records the first release; `v0.2` includes full-bar highlighting, expanded score/zoom controls, an accented standalone metronome, and recorded nylon-guitar, piano and violin playback. The `v0.3` release adds a persistent file/folder library, improved repeat and meter handling, microphone rhythm feedback with baseline learning and loop history, compact practice controls, a one-bar count-in, and Off/Playback/Continuous metronome modes.

The `v0.4` release adds last-song and per-song settings persistence with portable backups, nested folder libraries, per-part bass/drum playback, a searchable help page and ten openly licensed sample scores with online catalogs. It also aligns visual timing with audible output, introduces compressed `.sotto` bundles and lossless SVG optimization, and reads LilyPond headers and starting tempos automatically. Extracted titles include subtitles to distinguish passages from the same book.

To preview the same `/sotto/` deployment path locally:

```sh
npm run build:pages
npm run preview -- --base=/sotto/ --port 4174
```

Open `http://localhost:4174/sotto/`. Asset URLs, the example score, web app manifest, and offline service worker all support the repository subdirectory.

On iPad, open the deployed HTTPS site in Safari and use **Share → Add to Home Screen** for a standalone view. Let it load online once before using it offline.

## Run

Requires Node.js 22.12+ (or a supported newer version).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. On a tablet on the same Wi-Fi, open Vite's **Network** URL. Your computer must remain on and the server must keep running. Actual iPad/Safari hardware has not yet been tested.

For an optimized build:

```sh
npm run build
npm run preview -- --port 4173
```

The production build includes a service worker that caches the app, built-in score, and synthesizer code for offline use on a secure origin (HTTPS or localhost). A plain HTTP LAN address works for online playback but does not enable service workers or microphone access. Deploy the `dist/` folder to an HTTPS static host for installable, offline tablet use.

## Parts, accompaniment and a less crowded score

Use **Parts & practice** beside the score, or the always-visible **Parts** button in the score toolbar when the main controls are hidden.

- Check **Practice** on one or more parts to choose microphone rhythm/pitch targets. This replaces the practice-voice selector and practice-mute button previously buried under microphone calibration.
- **Play → All parts** clears manual mute/solo overrides and plays the complete score. **Accompaniment** omits every checked practice part. Speaker and Solo controls allow individual playback changes; practice notes stay highlighted even when their sound is muted.
- Use the **eye** to hide a staff without muting its sound. **Show practice parts** keeps only the checked practice parts on the page, and **Show all parts** restores the original layout. Voices sharing a staff hide together; the UI keeps at least one staff visible.
- Expand **Sound & volume** inside a part for instrument choice and volume. These controls no longer fill every card by default.

For Spring’s two violins, check Violin I, choose Accompaniment, and hide Violin II: you see your part while hearing the second violin. Staff removal closes vertical space while retaining the original line/page breaks and horizontal note positions. Notes, Tabs and Both use the same performance, and visible bar highlights, seeking and score-aligned microphone traces are rebuilt for the compacted layout. The original score bundle is unchanged. Legacy LilyPond bundles use staff-line/note geometry; newer bundles can supply staff anchors. Cross-staff or unidentifiable engraving can limit automatic staff separation.

Practice parts, hidden parts and playback mode are stored per song, included in backups and Dropbox sync. Displaying fewer staves does not change which notes are played or assessed unless you also change Play or Practice.

## Included

- Actual LilyPond SVG pages with individual notehead IDs and voice membership.
- Playback with a full-bar highlight, simultaneous active-note highlighting, and automatic scrolling. Bar highlights also work with existing score bundles.
- Click-to-seek, pause/resume, restart, previous/next bar, and scrubber.
- Score highlights and metronome flashes follow the estimated audible output clock, compensating for scheduling look-ahead and device output latency when reported by the browser. Audio scheduling and microphone timing use their original clocks.
- Tempo control uses the exported pulse, including dotted-quarter and half-note beats.
- Piece details in the settings panel; Open and Save score together in the top bar.
- Hide/show all practice controls to give the score the full viewport, with compact restart, previous/next bar, play/pause and listening buttons. The ear button starts/stops the microphone directly; the microphone icon still shows/hides the feedback strip. The setting is remembered and playback continues while controls are hidden.
- The score panel fills the available browser width. Zoom ranges from 50–250%; click the percentage to fit the page to the available width again. Enlarged pages can be panned horizontally, and Follow score keeps the current bar in view in both directions.
- Central Parts & practice controls: multiple practice targets, All parts/Accompaniment, staff visibility, mute, solo and expandable sound/volume.
- Tempo controls reach 220 BPM; imported scores with a faster saved/original tempo remain supported.
- Phrase loops and an accented metronome with beat/subdivision choice and independent click volume. It can click while the score is paused or follow playback.
- Structured repeats, alternate endings and explicitly encoded D.S./D.C./coda playback order.
- Guitar transposition to sounding pitch; percussion keeps its drum keys.
- Instrument selection: recorded nylon and steel-string acoustic guitars, electric guitar, piano, violin, upright bass (bowed), cello, viola section, electric bass and acoustic drums, plus synthesized marimba, organ and flute. The recordings are bundled with the app, balanced in level, and cached for offline use.
- Save/open portable, losslessly gzip-compressed `.sotto` bundles. Legacy uncompressed `.sotto.json` files still open. Imported SVG is sanitized before rendering.
- Meter changes use exported bar timing for playback, navigation, highlights, and metronome accents.
- A persistent library of file/folder bookmarks, favorites, and a portable settings backup; the last opened song alone is cached for resuming. Granted folder handles are refreshed when Library opens, with separate Refresh and Reconnect actions.
- Microphone feedback preview: a volume trace, expected/detected attack markers, take/loop timing reviews, optional single-note pitch checks, input offset and speaker calibration. No microphone audio is recorded or uploaded.

Keyboard: **Space** play/pause, **←/→** previous/next bar, **R** restart, **M** metronome, **C** hide/show controls. Space and Left/Right remain transport keys after clicking buttons, checkboxes, sliders or score controls. Holding Space does not repeatedly toggle playback. Text-entry fields and open dialogs keep their normal keyboard behavior; modified browser shortcuts are left alone.

## Prepare a new score

You need **LilyPond 2.26 (including `musicxml2ly`) and Python 3** on the computer preparing the score. Node.js is only needed to run/build Sotto itself. Preparation is local; GitHub Pages does not run LilyPond.

### 1. Get editable notation

- **LilyPond (`.ly`):** use it directly.
- **MusicXML (`.musicxml`, `.xml`, or `.mxl`):** convert it first:

  ```sh
  musicxml2ly --output=my-score.ly my-score.musicxml
  ```

- **PDF:** first transcribe or recognize it into LilyPond/MusicXML and proofread it. The app does not recognize PDF sheet music yet.

The LilyPond file needs a single engraved score (a separate MIDI score is fine), named voices for useful voice controls, and an explicit `\layout { }` block. Start by compiling the `.ly` file normally to catch notation errors.

### 2. Export the player bundle

From this repository’s root, the usual command is:

```sh
python3 scripts/export_score.py my-score.ly
```

This creates `my-score.sotto` beside the source. Title, composer and subtitle come from the parsed LilyPond headers, including includes, variables, markup and score/book header overrides. The extracted title is `Title -- Subtitle` when a nonblank subtitle is defined, otherwise just `Title`; this distinguishes passages sharing a book title. An explicit `--title` overrides the whole combined title. The starting tempo uses an opening numeric `\tempo` marking (including dotted-note units and range midpoints), or an explicit numeric tempo in the MIDI block. Text-only tempo markings use the midpoint of an approximate range: Adagio 71, Andante 92, Moderato 114, Allegro 144 and Presto 184 BPM. These are practice defaults based on [Skoove’s tempo ranges](https://www.skoove.com/blog/wp-content/uploads/2021/04/Italian-tempo-markings.pdf), not exact performance prescriptions. Finite fallback ranges for the open-ended Larghissimo and Prestissimo markings are 15–24 and 200–240.

Without a numeric pulse, the meter supplies the beat unit: for example, a quarter note in 4/4 and a dotted quarter in 6/8, 9/8 or 12/8. Unrecognized/missing opening tempos fall back to 80 BPM (the legacy Julia export uses 44). The exporter prints the chosen starting tempo and its source. It currently exports one starting tempo; later tempo changes remain visible in the notation but do not change playback speed.

To override the source metadata and use a **quarter-note pulse**:

```sh
python3 scripts/export_score.py my-score.ly \
  --title "My score" --composer "Composer" \
  --beat-unit 1 --bpm 80 \
  --output my-score.sotto
```

Always pass the `.ly` source path for a custom piece. With no arguments, the exporter rebuilds the public sample library; custom titles or output paths without a source are rejected. Renaming a bundle does not change its engraved pages, notes or parts. Named voices on separate staves (for example, Violin I and Violin II) export as independent parts, in score order, with separate colors and mute/solo/volume controls.

For an explicit **6/8 guitar** practice tempo, with a dotted-quarter pulse:

```sh
python3 scripts/export_score.py my-score.ly \
  --title "My score" --composer "Composer" \
  --beat-unit 1.5 --bpm 44 \
  --output my-score.sotto
```

| Option | Meaning |
| --- | --- |
| `--title`, `--composer` | Override the parsed LilyPond header values. Omit these to use the source metadata. |
| `--beats-per-bar` | Deprecated and ignored. Actual bar starts, durations, and time signatures come from LilyPond’s Timing context, including meter changes and pickups. |
| `--beat-unit` | Override the tempo pulse in quarter-note units: 1 for a quarter, 1.5 for a dotted quarter. This also sets the metronome beat. When only the pulse is overridden, a numeric source tempo is converted to preserve playback speed. |
| `--bpm` | Override the number of selected pulses per minute. Otherwise use the opening source tempo or tempo-word midpoint. |
| `--transpose` | Additional semitone offset **after** LilyPond’s `\transpose` and `\transposition` instrument metadata. Percussion is never shifted. Defaults to 0 for imported pieces. Use -12 only when the exported pitches are still in the written guitar octave. |

The export contains SVG score pages, notehead identities, note timings, voices, ties, bar numbers, and playback metadata in one portable file. No separate PDF, MIDI, or audio file is needed. Playback instrument selection changes the timbre. Sound settings also offer a temporary playback-octave adjustment for older bundles.

**Capricho Árabe:** this source already wraps its music in `\transpose c c,`, lowering it once. Export it with **`--transpose 0`** (or omit that option); -12 would lower it twice. A guitar clef alone does not establish whether the source pitches have already been transposed. The exporter reads compiled pitches rather than guessing from the instrument name. Meter changes are automatic: the opening eight bars are 3/4, bar 9 starts 4/4, and the final cadenza retains its actual five-quarter duration. Re-export older bundles to obtain the new timing metadata; changing the player alone cannot recover missing boundaries reliably.

### 3. Open it on any device

The exporter writes gzip-compressed JSON, preserving SVG drawing precision and score metadata. SVG optimization runs automatically: repeated glyph paths become shared definitions, formatting whitespace is removed and plain transform wrappers are collapsed without changing transform order. Text spacing, note IDs and voice attributes are retained. The exporter compares actual gzip sizes and keeps the original if optimization would make the bundle larger. Use `--no-optimize-svg` to export the original LilyPond SVG for comparison. An explicit output name ending in `.json` produces legacy uncompressed JSON: if an older command still uses `--output my-score.sotto.json`, change it to `--output my-score.sotto` to enable compression. The exporter reports the format and byte count after writing. Save score and the single-song resume cache also use compression. Existing `.sotto.json` files remain supported; open one and choose **Save score** to get a compressed copy. Library/settings backups remain ordinary JSON.

You can also optimize an existing bundle without recompiling its LilyPond source:

```sh
python3 scripts/svg_optimize.py old-score.sotto --output optimized-score.sotto
# Uncompressed .sotto.json inputs are also accepted.
```

SVG optimization is performed by these Python tools. Browser **Save score** compresses the SVG already in the opened file; re-export or run the command above to optimize an older score. The ten public samples total 675,092 bytes after SVG optimization, down from 845,334 with gzip alone (20.1% less) and 11,163,861 before compression. Browser comparisons verified identical pixels on all 41 pages, including active and muted note styling.

Transfer `my-score.sotto` to the tablet using Files, AirDrop, or a file-sharing service, open Sotto, and choose **Open score**. Select the bundle. This reads it locally; it does not upload the file. You can also use **Save score** to download a copy.

When reopening an existing bookmark, Sotto keeps your saved practice BPM. Click the percentage button below the tempo slider (**Reset to score tempo**) to use the newly exported score tempo.

The last song is cached for resuming across reloads; **Library** remembers the other score bookmarks and favorites. See the library workflow below.

### Rebuild the public samples

The source editions and credits are under `scores/samples/`. Rebuild all ten with LilyPond 2.26, `convert-ly` and Python 3:

```sh
python3 scripts/build_samples.py
# equivalent: npm run export:score
```

This preserves the original sources, updates working copies for current LilyPond syntax, prepares independent practice parts and writes `.sotto` bundles, downloadable source archives and `catalog.json` under `public/scores/samples/`. Carcassi’s Étude Op. 60 No. 1 is the default. Most sample editions are designated public domain by Mutopia; solo Adelita is CC BY-SA 2.5 and Recuerdos de la Alhambra is CC BY-SA 3.0. Adapted editions retain those licenses; original credits remain in the engraving, source archives and catalog. See `scores/samples/README.md` for provenance and adaptation details.

Julia Florida is no longer served by the app. Its existing regression fixture lives outside `public/`; locally opened scores and saved settings continue to work. The legacy LilyPond source can still be exported explicitly for personal use, with output beside the source by default.

### Where scores are stored, and what “Open” means

The public sample library uses:

- `scores/samples/`: unchanged original LilyPond editions.
- `scripts/build_samples.py`: reproducible adaptations and exports.
- `public/scores/samples/catalog.json`: lightweight titles, instruments, source/license credits and relative bundle URLs.
- `public/scores/samples/*.sotto`: rendered notation, timing and playback order.

Only the small default Carcassi score is precached with the app for offline startup. Connecting a catalog downloads its metadata, not all its scores. Opening a piece downloads that bundle and replaces the one-song resume cache. Service-worker Cache Storage does not accumulate other score bundles or source archives. Catalog metadata, favorites and per-song settings are included in library backups; score files are not.

**Open score** still reads local `.sotto` files without uploading them. Keep personal/copyrighted editions outside `public/`: Vite publishes everything in that directory. **Save score** downloads a separate copy.

### Connect Dropbox on iPad, iPhone or desktop

This connection browses an existing private Dropbox score folder inside Sotto, without selecting each file again. No Azure subscription, credit card, server or client secret is required. Only a normal Dropbox account and one app registration for Sotto are needed. API access is free ([Dropbox FAQ](https://www.dropbox.com/developers/support)).

### One-time publisher setup

1. Sign in to the [Dropbox App Console](https://www.dropbox.com/developers/apps/create). Create an app with **Scoped access → Full Dropbox**. Choose a unique app name (for example, Sotto Music Practice).
2. Under **Permissions**, enable only **account_info.read**, **files.metadata.read** and **files.content.read**, then submit/save. For optional settings sync, also enable **files.content.write**. Score browsing alone requests only the three read scopes.
3. Under **Settings → OAuth 2**, add the exact redirect URI **https://laughingrice.github.io/sotto/dropbox-redirect.html**. Enable **Allow public clients (Implicit Grant & PKCE)** if that setting is shown. Sotto uses authorization code + PKCE S256, never implicit grant or an App secret.
4. Copy the public **App key**. For the shared deployment, set GitHub repository **Settings → Secrets and variables → Actions → Variables → DROPBOX_APP_KEY**, then deploy again. For local development, put `VITE_DROPBOX_APP_KEY=your_app_key` in `.env.local` and register the exact local callback URL shown in the app. Do not put an App secret or generated access token into either location.
5. Alternatively enter the App key in **Library → Connect Dropbox → Dropbox app setup** on an individual device. This override stays on that browser and is excluded from backups.

An app in development initially allows its owner's account. Use Dropbox's additional-user/production controls before opening the integration to a larger audience. Other users need only a Dropbox account and Sotto's Connect button, not their own developer registration. A real Dropbox login and physical iPad test are still needed after supplying the App key; automated tests simulate Dropbox responses.

### Connect and practice

1. Choose **Library → Connect Dropbox → Sign in to Dropbox**, and approve the read permissions.
2. Choose **Browse Dropbox folders**, navigate to your existing score folder, and choose **Connect this Dropbox folder**. All nested subfolders are included, with no fixed depth limit.
3. If replacing an existing local-folder library, choose its name under **Reuse existing bookmarks** before connecting. Matching relative paths retain favorites and per-song settings. Other cloud providers cannot be migrated by this option.
4. Browse or search the library, and open a score. Scans fetch metadata only; title/composer are learned when opened. Only the last opened score is cached; other downloads are not retained in the library or service-worker cache.
5. Use **Refresh** beside the connected folder to discover changes and remove bookmarks for deleted files. Complete scans preserve IDs, favorites and settings across renames or moves inside the connected folder. Failed/cancelled scans keep the previous index.
6. Export a library backup to transfer folder references, favorites and practice settings. Import on another device and sign in to the same Dropbox account. Tokens, account email and score contents are excluded. Enable the optional settings sync below for automatic favorites and per-song practice sync.

**Full Dropbox** is required to choose an arbitrary existing folder; read scopes authorize reading across the account. Sotto lists folders you browse and scans the folder you connect, and never modifies score files. Optional settings sync writes its dedicated JSON file only. Access tokens and a renewal token stay in this browser's app storage. Renewal is automatic while Dropbox permits it; clearing site data or revoking authorization requires sign-in again. **Disconnect sign-in** removes Sotto's local credentials and retains bookmarks; revoke the app in Dropbox's connected-app settings to revoke its grant. Public sharing URLs and Dropbox team spaces are not supported by this first connection. Ordinary personal-account folders, including mounted shared folders the user can access, use their normal account paths.

### Optional favorites and per-song practice sync

1. In the existing [Dropbox App Console](https://www.dropbox.com/developers/apps), enable **files.content.write** under Permissions and save. No new app, key or redirect URI is required.
2. On **each device**, sign in to the same Dropbox account and connect the score folder. Choose **Library → Connect Dropbox → Enable settings sync**, then approve the extra permission. The existing score-only connection continues to use read scopes until you opt in.
3. Wait for **Favorites and practice settings are up to date**. Changes sync after a short delay, every 30 seconds while Sotto is open, and when it regains focus or reconnects. **Sync settings now** runs a check immediately. Closing/backgrounding the iPad app can suspend networking; wait for an up-to-date status before switching devices when possible.

Sotto writes only **/Apps/Sotto/practice-settings-v1.json** for a Full Dropbox app. Dropbox's authorization itself permits writing across the account; Sotto restricts its upload code to that fixed path. No score bundle, SVG, microphone recording, token or account email is included. The file contains the Dropbox account ID, stable score file IDs, favorites, per-field change stamps and practice settings. App Folder registrations can use the equivalent root-relative file with `VITE_DROPBOX_ACCESS_TYPE=app_folder`; configuring one requires a new App Folder key and moving scores into its scope. The existing deployment continues with Full Dropbox access.

Synced practice settings include tempo, repeat/loop choices and bounds, muted/solo voices, per-voice volumes and instruments, octave correction and practice voice. Playhead position, screen/zoom preferences, general metronome settings and microphone device/calibration remain local. Incoming practice changes wait until the current score is paused; favorites and settings for other scores can update immediately. Sync does not reopen the score or change its Notes/Tabs/Both selection. Changes to tempo or practice voice use the player’s usual feedback reset behavior.

Each favorite and practice field merges separately. Unfavoriting is an explicit change. Two devices editing different fields keep both changes; the newer change stamp wins for the same field, with a deterministic device tie-break. Conditional revision updates detect simultaneous cloud writes and re-read/merge before retrying. Offline edits are retained in a small local journal and retried on reconnection. Incomplete, corrupt, foreign-account or unavailable cloud files do not replace local settings or get overwritten automatically.

The first sync uses existing cloud values for fields already present and fills missing fields from saved local settings. A newly connected device's defaults cannot erase existing cloud choices. Settings match by Dropbox file ID, even when devices connect different parent folders or use different local bookmark IDs. Moving/renaming a file retains its settings; deleting it and uploading a new copy with a new Dropbox ID creates a new identity. This does not automatically add library folders to another device—connect the folder there once. Manual library backups remain available for transferring all bookmarks and general preferences.

**Disable settings sync** stops automatic synchronization while retaining local settings, cloud data and folder access. It does not revoke the Dropbox grant. Re-enable to merge again, or revoke the app in Dropbox's connected-app settings to remove authorization.

The browser flow follows [Dropbox's OAuth guide](https://docs.dropboxapi.com/dropbox-api/docs/oauth); folder browsing uses the [file access API](https://docs.dropboxapi.com/dropbox-api/docs/file-access).

## Connect OneDrive Personal on iPad or another browser

Open **Library → Connect OneDrive Personal → Sign in to OneDrive**. Choose **Browse OneDrive folders**, navigate to your score folder, then **Connect this OneDrive folder**. Subfolders at any depth are included. If this folder is already bookmarked through the local picker, choose it under **Reuse existing bookmarks** before connecting to preserve favorites and per-song settings by relative path. Browsing/refreshing requests file metadata only; score contents are downloaded only when opened. Titles/composers are learned from the opened score. Only the last opened score has an offline resume copy; the entire library is never downloaded into browser storage.

Use **Refresh** beside the connected folder to reconcile added/removed files. Stable OneDrive item IDs preserve favorites, learned titles and practice settings through renames and moves within the connected tree. A failed, cancelled, incomplete or throttled scan keeps the existing listing. You can cancel a refresh. No OneDrive files are created, modified or deleted. This first connection supports folders owned by the signed-in OneDrive Personal account; shared-folder shortcuts, business accounts, Dropbox and pasting public sharing links are outside its scope.

Folder/file references and favorites transfer through the existing **Export backup / Import backup** workflow. After importing on another device, sign in to the same Microsoft account; local filesystem permissions are not needed for OneDrive entries. Sign-in may need renewal, but folder bookmarks remain. Settings/favorites remain per-browser until a backup is imported; this is not automatic cloud settings synchronization. **Disconnect sign-in** clears Sotto's authentication cache while keeping bookmarks. Microsoft authentication artifacts and short-lived download URLs are excluded from backups; OneDrive file bytes are excluded from the library index and service-worker cache.

One-time publisher setup (Microsoft requires an application registration):

The developer needs access to an existing Microsoft Entra directory; a personal OneDrive account alone is insufficient for registration. Dropbox avoids this prerequisite. Sotto does not need Azure hosting or an Azure trial.

1. In Microsoft Entra **App registrations → New registration**, create Sotto with supported account types including **personal Microsoft accounts**.
2. Add a **Single-page application** redirect URI: `https://laughingrice.github.io/sotto/redirect.html`. For local development, optionally also register `http://localhost:4174/redirect.html` (matching the actual Vite port).
3. Add **Microsoft Graph → Delegated permissions → Files.Read**. No client secret, write permission or server is needed. Microsoft consent covers read access to the user's files; Sotto only browses the requested locations and scans the connected folder.
4. Copy the public **Application (client) ID**. Set the GitHub repository **Actions variable** `ONEDRIVE_CLIENT_ID`; the Pages workflow supplies it as `VITE_ONEDRIVE_CLIENT_ID`. Rebuild/deploy. For local builds, set `VITE_ONEDRIVE_CLIENT_ID` in the environment. A browser-specific client-ID override is available under **OneDrive app setup**, so setup can be tested before configuring the publisher variable. The override is not exported in library backups.

Authentication uses Microsoft's official MSAL browser library, authorization code/PKCE, the consumer-account authority and its managed local-storage token cache. The dedicated `redirect.html` bridge must be deployed with the app and must not receive a Cross-Origin-Opener-Policy header. The service worker bypasses the callback page so authentication responses are never cached. Microsoft may require reauthentication after browser/session changes. Live Microsoft consent and Safari/Home Screen behavior require an actual registered client ID and device test; browser integration tests mock Microsoft authentication and Graph responses.

References: [app registration](https://learn.microsoft.com/en-us/graph/auth-register-app-v2), [SPA authentication](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow), [redirect bridge](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/redirect-bridge), [folder metadata permissions](https://learn.microsoft.com/en-us/graph/api/driveitem-list-children?view=graph-rest-1.0), [browser file downloads](https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/working-with-cors?view=odsp-graph-online).

### Host an online library

For a small public collection, keep sources and generated bundles in Git and serve the catalog/bundles through the existing GitHub Pages deployment. The starter collection is small enough to host alongside the app; no extra service or account is needed. A larger independently updated library can live in its own Pages repository or an HTTPS object-storage bucket. For another origin, configure CORS to allow `GET` from Sotto’s origin (or `*` for a public library). Serve JSON directly, without authentication or a sharing-page wrapper. OneDrive remains useful for the personal local/synced-folder workflow; its public sharing pages are not a static catalog host.

Open **Library → Sample scores** for the included collection, or **Connect an online library** and paste a catalog URL. Online catalog connections persist and transfer in backups. Refresh re-reads a catalog while preserving favorites and practice settings for stable entry IDs. A catalog controls which entries it lists; removing one from the catalog removes that bookmark on refresh.

Example `catalog.json` (relative paths resolve against the catalog URL):

```json
{
  "format": "sotto-catalog",
  "version": 1,
  "title": "My public library",
  "scores": [{
    "id": "study-1",
    "title": "Study No. 1",
    "composer": "Composer",
    "instruments": "Guitar",
    "file": "study-1.sotto",
    "license": "Public Domain",
    "credit": "Edition/typesetter credit",
    "source": "https://example.org/original-edition",
    "sourceFile": "study-1-source.zip",
    "description": "Optional notes about the edition or adaptation"
  }]
}
```

Use stable alphanumeric IDs (`-` and `_` allowed), check redistribution rights for each edition, and preserve its attribution/license requirements. Sotto validates the catalog structure and links; it cannot verify a host’s legal claims. Public catalogs do not use credentials. The separate OneDrive connection uses Microsoft sign-in.

The exporter requires a single engraved score, an explicit `\layout { }` block, and named voices for meaningful part controls. It reads actual measure timing from LilyPond, including changing meters, silent measures, pickups, and a final cadenza. The exporter unfolds structured repeats (including nested repeats and alternate endings). If there is a MIDI score, it uses that score’s music for playback order; otherwise it unfolds the engraved score. Printed and MIDI versions must share named voices and underlying measure definitions so source locations can link them reliably. Ambiguous mappings fail explicitly. Tempo maps still need a more general importer. Instrument `\transposition` metadata is applied to exported sounding pitches. Drum noteheads use LilyPond’s General MIDI drum mapping (or a custom `drumPitchTable`), retain a separate voice, and play through the bundled recorded acoustic drum kit. Per-voice instrument selectors can override automatic name/metadata detection; octave changes apply to pitched notes without changing percussion keys. Julia Florida retains its existing explicit navigation map. Export only LilyPond files you trust, since the compiler executes Scheme.

### Repeats, D.S. and coda

Use LilyPond’s structured repeats (`\repeat volta` and `\alternative`) for repeated sections. The exporter unfolds them automatically. For D.S./D.C./coda navigation, encode the return in the music performed by LilyPond; a text-only `\markup` does not define a jump. A separate MIDI score is supported, with music assembled from the **same measure variables and named voices** as the printed score:

```lilypond
printedMusic = { \intro \mainSection \development \codaMusic }
playbackMusic = { \intro \mainSection \development \returnToSegno \codaMusic }
\score { \new Staff { \printedMusic } \layout { } }
\score { \unfoldRepeats \new Staff { \playbackMusic } \midi { } }
```

The named voices live inside those shared section/measure variables. `returnToSegno` should reuse the intended original measures and stop at the intended To Coda point; do not re-enter a separate copy of their notes. Capricho Árabe already defines this explicitly: its 45 written measures yield 73 playback measures, including the repeated introduction, both alternate endings, D.S. return and coda. Re-export older bundles and reopen the regenerated file. Keep **Follow repeats & jumps** checked to use that sequence; unchecking it plays each written measure once. The sequence controls playback, highlighting, looping and bar navigation together.

## Library and last-song resume

1. Keep `.sotto` files in your preferred folder, such as a locally synced **OneDrive/Scores** folder.
2. Open **Library → Connect folder**, choose that folder, and open a score from the list. Subfolders appear as expandable directories with no fixed nesting limit, for example `Violin/Vivaldi/Book 1/Pieces/Spring/`. **Open score / Add score** can bookmark individual files instead.
3. Use the star to mark pieces you are working on; **Favorites** filters the list. Search matches filenames, known titles/composers and full folder paths. Search and Favorites reveal matching scores throughout the folder tree. Recently opened scores appear first within each favorites group.
4. Library automatically scans remembered folder handles when it opens if read permission is already granted. A successful folder refresh also removes bookmarks whose files are no longer present, including when the folder becomes empty; failed or incomplete scans leave the index intact. This removes references only, keeps metadata/favorites for surviving paths and leaves practice settings, the open score and original files untouched. Connect, Reconnect and Refresh enumerate directory names and relative file paths only; they do not open or parse score files. Unopened scores use their filenames. Title/composer metadata is learned when a score is opened and preserved on later scans. This avoids requesting every cloud-hosted score just to browse the library. Native folder handles permit directory-only enumeration; fallback file pickers are controlled by the browser/cloud provider. **Refresh** rescans that same handle; it requests permission only when necessary and does not reopen a folder picker. **Reconnect** explicitly chooses a folder again. Opening a linked score reads its current contents from disk, including changes made outside Sotto. Browsers without directory handles still require reselection; the browser may label its local picker “Upload”, but Sotto does not upload the selected files.
5. Choose **Export backup** and save `sotto-library.json` in OneDrive. This small JSON file preserves folder labels, relative paths, favorites, recents, general preferences and each bookmarked song’s practice settings. On another computer, choose **Library → Import backup**, then reconnect the score files or folders. Existing bookmarks merge by ID; imported settings replace saved values for matching songs, while other songs stay intact. Preferences apply immediately, with playback/microphone stopped. Older metadata-only library indexes remain importable. Export/import is manual, not live synchronization.

Desktop Chrome/Edge can store read-only file/directory handles in IndexedDB; permissions may need granting again. A OneDrive folder must be available through the local file picker (and the selected files downloaded by OneDrive when needed). This local-picker workflow does not require OneDrive sign-in; the direct cloud connection above avoids picker reselection. Safari/iPad and other browsers without these pickers can resume the last cached song; other pieces require reselection or reconnecting their folder. On iPad, select OneDrive through the Files picker; folder selection depends on the browser/provider. Bookmark metadata is local to this browser and site address; export the index for backup or transfer. Clearing browser storage removes the index/handles but never deletes the original files. Bookmarks and permissions are not a backup of the score files themselves.

If a selected file becomes unreadable, Library displays an error beside its bookmark with a **Reconnect file/folder** action. Stalled score reads time out after 20 seconds. Picker cancellation stays quiet; a file-provider read failure does not. In browsers using temporary file selections, a page reload loses those selections. The last cached song can still resume, but opening a demo replaces that one-song cache; returning to another local piece then requires reconnecting its source. Use **Connect Dropbox** or **Connect OneDrive Personal** for direct cloud access; ordinary sharing links are not online catalog URLs.

Only **one imported song** is cached in IndexedDB, in a single replaceable slot. Opening another song replaces that copy; the library index remains metadata and references, with no growing collection of cached scores. On startup, Sotto reads the last linked file afresh when read permission is already granted, otherwise it uses the cached copy without a permission prompt. This works offline and on browsers that cannot retain file access. To load edits when access is unavailable, reopen/reconnect the original file. The app, example and instrument assets also remain available through the service-worker cache. Removing a library bookmark leaves the original file untouched.

Sotto remembers general preferences (instrument, zoom, follow score, control visibility, feedback-panel visibility, count-in, metronome mode/pulse/volume, and microphone input/filter/timing/display choices). Each song separately remembers tempo, bar position, repeat order, loop range and enablement, mute/solo/voice volumes, practice voice and playback octave. Settings are checked against the current score when reopening, so shortened scores or changed voice IDs do not leave invalid controls. Playback and microphone input always reopen paused; a saved Continuous metronome mode starts after Play or a metronome click. Rhythm results and microphone audio are not persisted.

These settings and the one-song resume copy are local to this browser and site address. The portable backup includes practice settings and common preferences, but excludes the cached score, file-access permissions, microphone device ID and device-specific input-delay calibration. Keep the source score files in OneDrive or another backed-up folder; reconnecting their imported bookmarks restores the associated practice settings. Clearing site storage removes them, but never changes files in OneDrive or another source folder. Browser account sync does not provide application-level synchronization of this site storage. Optional Dropbox sync shares favorites and per-song settings through a dedicated small file; it does not copy the score library. General preferences and other library references still transfer through manual backups.

## Instruments, metronome, and SoundFonts

Open **Sound and metronome settings** (the sliders icon above the score) to select an instrument or configure the click.

- Fourteen choices work offline: **recorded nylon and steel-string acoustic guitars, electric guitar, piano, violin, upright bass (bowed), cello, viola section, electric bass and acoustic drums**, plus **synthesized marimba, organ and flute**. Menus are alphabetical by instrument family, then variation. Guitar choices are acoustic (steel strings), electric (clean), electric (warm crunch), and nylon. Warm crunch uses recorded Gretsch notes, alternating takes, gentle overdrive and a treble roll-off. Auto selects it for electric/overdriven guitar names; explicit clean or jazz guitar names select clean. Existing saved clean-electric choices stay clean. Each voice has a **Sound** selector. **Auto** recognizes instrument names/IDs and optional `instrument`/`midiInstrument` metadata; a bass part alongside drums is treated as bass guitar, orchestral Bass/Double Bass uses the bowed upright bass bank, and Julia Florida’s bass register keeps the default guitar sound. Source instrument metadata wins over voice labels; manual choices win over Auto. The global instrument is the fallback for unrecognized parts. Explicit per-part choices, mute/solo and volume are saved per song and included in portable backups. Switching waits for recordings to finish loading and keeps the previous sound available until then. The pitches stay unchanged; notes outside a recording bank’s range use pitch-shifted samples.
- Toggle the **Metronome** button, or use **M**. It cycles **Off → Playback → Continuous**. Playback clicks only with the score; Continuous also clicks while paused. Clicks share the notes’ audio clock. The same mode button remains visible with controls hidden. Enable the separate **One-bar count-in** option to count before each Play, even with continuous clicks off.
- The first click of each bar is stronger/higher. **Beat** gives two dotted-quarter clicks per bar in 6/8; **Subdivision** gives six eighth-note clicks. In 4/4, these give four/eight clicks respectively.
- **Click volume** is independent of voice volumes and muting. A visible pulse follows the click.

The melodic recorded choices use Tone.js samplers. Acoustic drums use recorded one-shots mapped to General MIDI keys, with no repitching, duration truncation or octave shift, plus open-hi-hat choking. The kit covers kick, snare/sidestick, hi-hats, toms, crash and ride/bell; unsupported percussion keys are silent. Choose **Electric bass** for the bass part and **Acoustic drums** for the accompanying part, then mute the bass to practice with the drums. There is currently **no `.sf2`/`.sf3` SoundFont loader or SoundFont selection menu**. Those files require a SoundFont engine rather than just changing the synthesizer preset. A General MIDI SoundFont would allow its available instrument programs (typically the 128 GM programs and percussion), subject to what the font includes. Candidate engine: [SpessaSynth](https://github.com/spessasus/spessasynth_lib). Imported SoundFonts would remain on-device; network sample libraries would need explicit download/cache behavior.

## Microphone rhythm feedback (preview)

1. Open the **microphone icon** above the score, then choose **Enable mic**. Permission is requested only after that click. This requires HTTPS (the deployed site) or localhost; ordinary HTTP on your Wi-Fi address cannot access the microphone.
2. Use headphones, open **Parts**, and check the parts you are practicing. Choose **Play → Accompaniment** to omit them while the other parts play, or **All parts** to hear the complete score. Individual speaker/Solo controls remain beside each part; microphone listening is independent. Otherwise speakers, metronome clicks and other voices may be detected as your playing. An input selector is populated after microphone permission is granted.
3. **One-bar count-in** in **Sound & metronome** is on by default; an explicit off choice is remembered. Each Play counts a complete bar at the starting meter and tempo, even when the metronome is off; Pause cancels it. The count-in preference is saved. Opening pickups are labeled bar 0, followed by the first full bar 1; older bundles with duplicate opening 1 labels are also displayed correctly. The metronome cycles **Off → Playback → Continuous**: Playback clicks only with the score, Continuous also clicks while paused. Its mode button stays visible with controls hidden, alongside restart, previous/next bar, play/pause and listening. Start the score. **Space** starts/pauses it and **Left/Right** jump bars even when a practice button retains focus. The default **Feedback → Under score** view inserts a volume/peak trace below each engraved system and aligns it to notehead spacing in **Notes, Tabs and Both**. Switching notation views preserves the feedback and loop history. A dark position line follows captured input and freezes when paused. Detected attacks stay at their played positions; stable pitch judgments remain as ✓ (matching) or × (different) beneath notes. **Previous attempts** defaults to one faded prior visit per written bar and supports None through five; this covers notated repeats, loops and restarts. Pause freezes the traces. **Clear feedback**, another score/voice or a detection-setting change clears them. Only bounded level/attack/pitch summaries are held in memory; these results are not stored in backups. Choose **Feedback → Timeline** for the original scrolling graph. Its plot defaults to a **24-second window**, one quarter of the original scroll speed. Choose 6, 12, 24 or 48 seconds using **Plot window**. Filled volume and a stronger peak outline preserve short attacks even when several audio windows share one pixel. **Adaptive trace range** is on by default under **Input, timing & calibration**. It gives the first loud transient immediate headroom and recovers slowly for quiet passages, even after a long silence; silence does not raise the gain. This is display normalization, independent of microphone gain, learned background and the attack/pitch gates. Disable it to use the earlier fixed scale. **Trace boost** defaults to +12 dB and changes only drawing height, not audio, the attack gate or timing results. Choose **Look ahead** independently of **Plot window**. The default is **24 seconds total with 4 seconds ahead** (20 seconds of history). A shorter window limits the visible look-ahead to reserve at least two seconds of history; expanding it restores the saved preference. Red metronome lines follow **Pulse** in Sound & metronome: in 6/8, **Beat** shows two lines on the first and fourth eighths; **Subdivision** shows all six. Each bar’s first beat is solid red and the other beats are dashed red; green dashed lines show the selected voice’s expected attacks. These beat references are visible during score playback even with the click muted. Dots show detected attacks: green on time, amber early, blue late. Gray dots are unmatched. The timing readout gives an estimated signed error in milliseconds, with a default ±80 ms on-time tolerance.
4. Adjust **Input offset** to move delayed input earlier (positive values). For an optional automatic estimate, play **Calibrate speakers** through speakers in a quiet room; the app pauses playback/metronome, emits six clicks and estimates their round-trip delay through the microphone. Inconsistent or insufficient detections are rejected. Changing to headphones, Bluetooth, another microphone or a different audio route can change the delay; adjust for the route you actually practice with. Calibration is an alignment estimate, not a measurement of human timing accuracy.
5. The analysis path defaults to a **4 kHz low-pass**; select Off, 2, 4 or 8 kHz as needed. An optional high-pass (Off, 20, 40, 80 or 150 Hz) can remove rumble and starts **off**. These filters affect both the graph and detector and changing them begins a new take. They cannot separate in-band background noise or recover sound already suppressed by the microphone. If quiet plucks are missed, lower **Attack gate**; raise it if room noise produces detections. Lower the hardware input gain if clipping is shown. The timing tolerance is adjustable from 25–150 ms. A chord is one expected attack; tied continuations and grace ornaments are excluded from the initial target list.
6. The first two seconds of microphone input learn the background level; keep the instrument quiet for that initial sample. The plot then crops most of that baseline away and expands the activity above it; this is a **display-only** adjustment. Use **Learn baseline** with the instrument quiet to measure it again (playback and metronome pause for this), and use **Hide learned background** in settings to compare against the absolute-level plot. Relearn after the room/background changes. Baselines are learned afresh for a new microphone session or filter setting and are not persisted. Attack gates and timing scores are unchanged by baseline cropping.
7. Pausing freezes the last take’s graph while the input meter remains live. Loop wraps preserve the volume trace, attack dots and reference grid for the recent passes (up to about 50 seconds in memory); timing totals accumulate across the loop session. Pause after a wrap to inspect how the previous pass went. A new playback run, manual seek, voice/tempo change or timing-setting change starts a fresh take. The rhythm footer combines stats, centered plot controls and the legend. Gaps between frames are compact, and instrument/keyboard hints live inside the playback controls. Hide the strip to give more room to the score; its microphone icon stays highlighted while input is active. **Stop mic** releases the microphone tracks. Backgrounding Sotto stops input and requires re-enabling it on return.

Audio is processed locally in an AudioWorklet using 10 ms level windows and audio-clock timestamps. If pitch checking or legato rhythm detection is enabled, short pitch windows (4096 samples at 44.1/48 kHz, scaled for the device sample rate), with a double-length fallback for unclear low notes are analyzed in a separate local worker, using [Pitchy’s McLeod pitch detector](https://github.com/ianprime0509/pitchy). Longer estimates retain their actual analysis time and window length, so transitions still remain unscored. Clear notes keep the short-window response. These brief processing buffers are never saved or uploaded; only note-level pitch summaries are retained for review. The detector handles 30–4000 Hz with A4 = 440 Hz; actual usable range depends on the microphone and signal. Worker code is precached for first use offline, and disabling both pitch checking and legato detection, or stopping the microphone, terminates that worker. Up to about 50 seconds of level/onset summaries are kept in memory; raw audio is never recorded, persisted or uploaded. Input gate, tolerance, offset, filters and plot display preferences are remembered locally. The worklet is included in the offline app cache; the browser still controls microphone permission.

The app requests browser echo cancellation, noise suppression and automatic gain control off and shows the values the browser reports (or “not reported”). This does not establish that AirPods/OS processing is off. Apple’s system Mic Mode is not exposed as a browser control: if available, choose **Standard** or **Wide Spectrum** in Control Center instead of Voice Isolation. Availability depends on the device, OS and app. Another useful comparison is selecting the built-in device microphone in Sotto while keeping AirPods for playback. [Apple’s microphone modes](https://support.apple.com/101993), [browser capture settings](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getSettings).

**Take review** appears below the plot after there are assessed attacks and opens when you pause. It shows matched versus assessed score attacks and an on-time percentage: on-time detections divided by matched + missed + unmatched attacks. Future notes beyond a pause do not count as missed. After at least four matches, it also shows average signed offset (early/late), timing spread (standard deviation around that average) and average absolute error. These separate a consistent delay from uneven timing; device latency may contribute to the offset, so calibrate before interpreting it. Loop totals retain a bounded timing summary across every pass, and **Last loop** reports the most recently completed pass separately. Clear feedback, a new playback run, a seek or a timing-setting change resets the review.

Matching stays in score order. A repeated detection closest to an already consumed note is unmatched rather than stealing the next note. The detector’s cooldown adapts to nearby expected attacks (35–85 ms) instead of always suppressing every attack within 85 ms. Generated-audio browser tests exercise sixteenths at 220 BPM, known input delays, paused summaries and repeated loops. These are controlled tests; they do not establish accuracy for a particular instrument or room.

**Legato rhythm detection** is enabled by default under **Input, timing & calibration → Detect legato (pitch changes)**. It works independently of the Pitch ✓/× switch. Clear, stable pitch changes provide attacks for hammer-ons and pull-offs even when volume stays constant. Outlined timing dots identify these attacks in Notes, Tabs, Both and Timeline. An audio-time merge buffer combines energy and pitch evidence from the same pluck; inferred timing is backdated to the estimated pitch transition instead of the confirmation callback. Feedback may settle for about 0.3 seconds after pause/loop boundaries, and delayed results stay with their original attempt. The detector does not use expected score pitches to invent attacks. Vibrato, brief glitches, silence and ambiguous octave/overtone jumps are suppressed. Same-pitch legato, octave hammer-ons, very fast notes, continuous slides and polyphonic ringing remain limitations; ordinary energy attacks still apply. Disable the option for energy-only rhythm analysis. The preference is remembered and included in settings backups. Microphone audio is never saved or uploaded.

For **single-note pitch feedback**, enable **Pitch ✓/×** beside the microphone button in the Rhythm feedback header (off by default). Select one practice voice for a strict comparison, or **All voices** to compare a single heard pitch with any currently sounding score pitch. All voices ignores percussion and does not verify complete chords. Use headphones and mute the part you are playing. The compact readout shows the estimated note, expected sounding note, matching/different note and cents offset. Playback-octave adjustment is included. Counts require two consistent estimates with at least 0.9 clarity, above the Attack gate and 6 dB above the learned background. Keep the instrument quiet during the initial two-second baseline capture; pitch scoring waits until it finishes. Baseline cropping itself remains display-only. Green checks and red crosses have a light backing and are drawn above the waveform and position line in Notes, Tabs and Both. Pitch checks count each assessed score target once and accumulate across loops; pause freezes the results. These counts cover only stable, assessed targets, not every note: silence, clipping, noise, chords, percussion, transitions and notes too short to isolate stay unscored. Before starting a take and after pausing or finishing, the input readout keeps checking held notes without changing judgments. Clear pitches below the scoring gate stay visible with a status message; the estimate does not depend on the expected note. The option is remembered and included in settings backups. Dependency license notices ship in `public/THIRD-PARTY-LICENSES.txt`.

Rhythm still uses an energy-based attack detector and fixed-tempo reference; there is no automatic score following. It is best suited to one clear practice voice. Sustained notes, legato, quiet attacks over ringing strings, strumming, dense passages and room noise can cause missing/extra detections. “Missed” means an expected attack had no matching detection, not proof that a note was omitted. Actual guitar/microphone combinations and physical iPad/Safari behavior still need testing. The browser regression tests use generated input with a known delay and do not open a physical microphone.

## Validation

```sh
npm test
python3 scripts/test_export_score.py # also requires LilyPond
python3 scripts/test_svg_optimize.py
# Compare candidate SVGs with original bundles, including pixels and bar/note geometry:
node scripts/svg-test.mjs --original-dir /path/to/originals --optimized-dir /path/to/candidates
npm run build
node scripts/browser-test.mjs
# Against a running production preview, including offline reload/playback:
node scripts/browser-test.mjs --production
# Ultrawide sizing, zoom, panning, and fit-to-width regression checks:
node scripts/layout-test.mjs
# Zoomed line-end loops stay within the selected bars:
node scripts/loop-scroll-test.mjs
# Score-positioned traces, faded repeat history, multi-staff spacing, pitch markers and tablet layout:
node scripts/score-feedback-test.mjs
# Constant-volume hammer-ons/pull-offs, merged attacks, loop history and opt-out:
node scripts/legato-test.mjs
# Part visibility, multi-part practice, accompaniment, compacted feedback and portrait access:
node scripts/parts-test.mjs
# Optionally verify a local Spring bundle without publishing it:
node scripts/parts-test.mjs --score path/to/spring.sotto
# Notes/Tabs/Both geometry, ledger notes, reversible layout and tablet widths:
node scripts/feedback-layout-test.mjs
# Actual click scheduling, accents, subdivisions, instruments and offline audio:
node scripts/sound-test.mjs
# Compare rendered instrument/click attacks and output-aligned highlights at 100 BPM:
node scripts/timing-test.mjs --instrument bass-electric --check-visual
# Optionally use a local 4/4, quarter-pulse piece with attacks on the opening beats:
node scripts/timing-test.mjs --instrument bass-electric --score path/to/piece.sotto.json --check-visual
# Sorted instrument menus, guitar variations and offline playback:
node scripts/guitar-instruments-test.mjs
# Recorded string ensembles, automatic selection and offline playback:
node scripts/string-instruments-test.mjs
# Or check a local ensemble bundle:
node scripts/string-instruments-test.mjs --score path/to/ensemble.sotto
# Bass/drum identification, per-part recordings, muting, backups and offline playback:
node scripts/part-instruments-test.mjs --score path/to/bass-and-drums.sotto.json
# File/folder bookmarks, fresh reads, favorites, backup/import, and fallback:
node scripts/library-test.mjs
# Arbitrary folder depth, filename-only scans, nested search and opening one file:
node scripts/library-folders-test.mjs
# Compressed/legacy imports, Save/Open and compressed offline resume:
node scripts/compression-test.mjs
# Two browser profiles: favorites/settings sync, optional write consent, offline retry and conflicts:
node scripts/dropbox-sync-test.mjs
# Dropbox PKCE callbacks, token renewal, metadata-only folders, phone picker and portable backups:
node scripts/dropbox-test.mjs
# Production /sotto/ callback entries and service-worker exclusion of authorization codes:
node scripts/cloud-callback-test.mjs
# OneDrive metadata-only folders, on-demand reads, refresh failures and cross-device backups:
node scripts/onedrive-test.mjs
# On-demand public catalog, licensing and old online bookmark compatibility:
node scripts/catalog-test.mjs
# Last-song caching, saved settings, fresh linked reads and offline resume:
node scripts/session-test.mjs
# Export/restore settings and library references into a separate browser profile:
node scripts/backup-test.mjs
# Verify an exported ensemble bundle, its independent parts and violin playback:
node scripts/score-load-test.mjs --score path/to/piece.sotto.json
# Focused-control shortcuts, generated microphone input, timing and calibration:
node scripts/rhythm-test.mjs
# Single-note pitch: worker pipeline, wrong notes, chords/percussion, loops and first use offline:
node scripts/pitch-test.mjs
```

The browser checks use Playwright Chromium (`npx playwright install chromium`); optionally set `CHROME_PATH` to an existing Chromium executable and `BASE_URL` to a preview/deployed URL. `node scripts/browser-test.mjs --pages` tests the `/sotto/` preview including offline playback. They exercise real audio-buffer scheduling, note highlighting, seek/pause, mute/solo, tempo, loop wrapping, repeats, invalid imports, SVG sanitization and responsive layouts. Captures go in `test-results/`.

## Roadmap and current limits

Next work, in practical order:

1. **Library refinements:** direct Dropbox/OneDrive browsing and optional Dropbox favorites/practice sync are implemented. Full library-reference and general-preference sync remain future work; portable backups are available now.
2. **SoundFonts and richer kits:** load an SF2/SF3 font locally and select its presets; expand drum articulations/velocity layers. Per-voice recorded instruments are implemented. Retain the bundled recordings and lightweight synths.
3. **More general import:** derive tempo and instrument transposition automatically, support tempo changes, and simplify preparation. Measure timing, meter changes, structured repeats and explicit LilyPond MIDI playback order are already derived during export; Julia Florida retains its explicit jump map.
4. **Improve microphone rhythm feedback:** validate the preview on actual guitar and iPad/Safari hardware, improve detection of overlapping/legato attacks, and refine device-specific latency calibration. The level trace, ordered onset matching, adaptive cooldown, take/loop summaries, manual offset and speaker alignment are implemented. Optional confidence-gated single-note pitch checking is implemented; next validate it with real instruments and investigate legato and polyphonic/chord feedback.
5. **Pitch feedback and following:** start with single-note melody/bass practice, then overlapping guitar notes/chords and following a freely varying tempo.

Current limits: fixed tempo and pulse unit for imported scores; grace notes use a short fixed interpretation; harmonic-specific sounding pitches and expressive tempo changes are not modelled; notation zooms/scrolls but does not reflow; direct browser MusicXML/LilyPond compilation, raw MIDI import, PDF recognition and microphone pitch assessment are not implemented. Rhythm feedback is an initial energy-based estimate that needs physical-device validation. Export only LilyPond files you trust, since the compiler executes Scheme.

## Recording credits and maintenance

The tonejs-instruments melodic banks contain 77 original MP3 recordings from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), assembled/edited by Nicholaus P. Brosowsky and distributed under **CC BY 3.0**. Upstream credits quartertone/Freesound for nylon guitar, Karoryfer for electric guitar and bass, and VSCO/Versilian Studios for piano, violin and upright bass, and flcellogrl/Freesound for cello. Thirteen viola-section recordings from VSCO 2 Community Edition use **CC0 1.0**, converted from WAV to mono MP3. Another 11 acoustic drum hits come from [Virtuosity Drums](https://versilian-studios.com/virtuosity-drums/) under **CC0 1.0**; these FLAC recordings were converted to mono MP3. Eleven steel-string acoustic guitar recordings come from Meta Open Sound under **CC0 1.0**, converted from OGG to MP3 for consistent browser playback. Another 28 recordings (14 pitches with two takes each) come from Karoryfer Black and Green Guitars: Brian Wood’s Gretsch Anniversary, under **CC0 1.0**, converted to mono MP3 for the warm-crunch electric option. All 140 bundled files total about 21.8 MB. Full attribution, source revision, original notices, and file hashes are under [public/samples](public/samples/ATTRIBUTION.md); credits are also linked from the sound settings. The app serves these files from its own deployment, with no third-party sample requests during playback.

Refresh the pinned sample subsets only when needed (`ffmpeg` is required to rebuild the converted drum, viola and steel-string guitar files):

```sh
python3 scripts/fetch-samples.py
```

A normal checkout/build already includes them. The service worker precaches all eleven banks so an instrument first selected offline can still load. Runtime gain matching balances the sampled instruments; attack/release envelopes and pitch interpolation are applied during playback.

The `v0.5` reference release records score-aligned microphone feedback, faded previous attempts, persistent single-note pitch marks, adaptive trace scaling, and explicit library reconnection errors. It precedes the notation/tablature switching prototype.
