#!/usr/bin/env python3
"""Vendor pinned CC-BY 3.0 melodic recordings and CC0 acoustic drum one-shots.

Run only when refreshing bundled samples. The app never fetches this external
repository: it loads the committed MP3s from Sotto's own deployment.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import re
import urllib.request
import subprocess
import tempfile
from urllib.parse import quote

REVISION = '622c2f1c32c8cfce4158ddc3eb26e518ddef37e5'
BASE = f'https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/{REVISION}/'
DESTINATION = Path(__file__).resolve().parent.parent / 'public' / 'samples'
CHOICES = {
    'guitar': ('guitar-nylon', ['D2', 'A2', 'D3', 'G3', 'B3', 'E4', 'A4', 'E5', 'A5']),
    'guitar-electric': ('guitar-electric', ['C#2', 'E2', 'A2', 'C3', 'D#3', 'F#3', 'A3', 'C4', 'D#4', 'F#4', 'A4', 'C5', 'F#5', 'A5', 'C6']),
    'piano': ('piano', ['C2', 'F#2', 'C3', 'F#3', 'C4', 'F#4', 'C5', 'F#5', 'C6']),
    'bass-electric': ('bass-electric', ['C#1', 'E1', 'G1', 'A#1', 'E2', 'G2', 'A#2', 'E3', 'E4']),
    'violin': ('violin', ['A3', 'C4', 'E4', 'G4', 'A4', 'C5', 'E5', 'G5', 'A5', 'C6', 'E6']),
    'contrabass': ('contrabass', ['F#1', 'A#1', 'C2', 'D2', 'E2', 'F#2', 'G#2', 'A2', 'C#3', 'E3', 'G#3', 'B3']),
    'cello': ('cello', ['C2', 'F2', 'G2', 'B2', 'D3', 'F3', 'A3', 'C4', 'E4', 'G4', 'B4', 'C5']),
}

WARM_REVISION = 'b3b3249d37dc977a1a297bd2dc053e6d9b6b805c'
WARM_BASE = f'https://raw.githubusercontent.com/sfzinstruments/karoryfer.black-and-green-guitars/{WARM_REVISION}/'
WARM_ROOTS = [40, 45, 48, 50, 52, 55, 59, 62, 67, 71, 76, 79, 83, 84]

STEEL_REVISION = '514c926efecdb3c7812bf00eedf8e5c8d61dd681'
STEEL_BASE = f'https://raw.githubusercontent.com/facebookincubator/Meta-open-sound/{STEEL_REVISION}/'
STEEL_NOTES = {'E2': 'LowE', 'A2': 'A', 'D3': 'D', 'G3': 'G', 'B3': 'B',
               'E4': 'HighE', 'A4': 'HighE', 'C5': 'HighE', 'E5': 'HighE', 'A5': 'HighE', 'C6': 'HighE'}

VIOLA_REVISION = '440300901dfe9275fd84e0b7763af1f8443ae62e'
VIOLA_BASE = f'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{VIOLA_REVISION}/'
# VSCO filenames use octave labels one below Tone's C4=MIDI 60. The authoritative
# ViolaEnsSusVib.sfz (SFZ revision below) maps filename C2 to MIDI 48 (C3).
VIOLA_MAPPING_REVISION = '6dd651d55dde97fd4028699be9d4481f26917891'
VIOLA_NOTES = ['C2', 'D2', 'E2', 'G2', 'B2', 'D3', 'F3', 'A3', 'C4', 'E4', 'G4', 'B4', 'D5']

DRUM_REVISION = '9f04cf9a734527edfbb0a4eee1f674e45bbf71bc'
DRUM_BASE = f'https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/{DRUM_REVISION}/'
DRUMS = {
    'kick': 'Samples/kickmic/kick/kickmic_kick_snon_vl4_rr1.flac',
    'snare': 'Samples/mid/snare/mid_snare_center_vl8.flac',
    'sidestick': 'Samples/mid/snare/mid_snare_crossstick_vl8.flac',
    'hihat-closed': 'Samples/mid/hh/mid_hh_closed_vl3_rr1.flac',
    'hihat-open': 'Samples/mid/hh/mid_hh_open_vl3_rr1.flac',
    'hihat-pedal': 'Samples/mid/hh/mid_hh_pedal_vl3_rr1.flac',
    'tom-high': 'Samples/mid/htom/mid_htom_center_vl8.flac',
    'tom-low': 'Samples/mid/ltom/mid_ltom_center_vl8.flac',
    'crash': 'Samples/mid/crash/mid_crash_crash_vl3_rr1.flac',
    'ride': 'Samples/mid/ride/mid_ride_ride_vl3_rr1.flac',
    'ride-bell': 'Samples/mid/ride/mid_ride_bell_vl3_rr1.flac',
}


def fetch(path):
    with urllib.request.urlopen(BASE + path, timeout=60) as response:
        return response.read()


if __name__ == '__main__':
    library = fetch('Tonejs-Instruments.js').decode()
    jobs, banks = [], {}
    for instrument, (source, notes) in CHOICES.items():
        block = re.search(r"    '" + re.escape(source) + r"': \{(.*?)\n    \}", library, re.S).group(1)
        available = dict(re.findall(r"'([^']+)': '([^']+)'", block))
        banks[instrument] = {}
        for note in notes:
            name = available[note].replace('.[mp3|ogg]', '.mp3')
            target = f'{instrument}/{name}'
            jobs.append((f'samples/{source}/{name}', target))
            banks[instrument][note] = target

    def download(job):
        source, target = job
        output = DESTINATION / target
        output.parent.mkdir(parents=True, exist_ok=True)
        data = output.read_bytes() if output.exists() else fetch(source)
        output.write_bytes(data)
        return {'path': target, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}

    with ThreadPoolExecutor(max_workers=6) as pool:
        files = sorted(pool.map(download, jobs), key=lambda item: item['path'])
    # Read pitch centers from the SFZ: its filename octave labels differ from Tone.
    with urllib.request.urlopen(WARM_BASE + 'Programs/modules/maps_green/ord.sfz', timeout=60) as response:
        mapping = response.read()
    (DESTINATION / 'WARM-GUITAR-MAPPING.sfz').write_bytes(mapping.rstrip() + b'\n')
    selected = {}
    for region in mapping.decode().split('<region>')[1:]:
        sample = re.search(r'sample=(\S+)', region)
        root = re.search(r'pitch_keycenter=(\d+)', region)
        if sample and root and int(root[1]) in WARM_ROOTS and sample[1].endswith(('_mf_rr1.wav', '_mf_rr2.wav')):
            selected[sample[1].removeprefix('../')] = int(root[1])
    assert len(selected) == len(WARM_ROOTS) * 2
    banks['guitar-electric-warm'] = {}
    def warm_download(item):
        source, midi = item
        note = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'][midi % 12] + str(midi // 12 - 1)
        take = 2 if source.endswith('_rr2.wav') else 1
        path = f'guitar-electric-warm/{note}-{take}.mp3'
        output = DESTINATION / path
        output.parent.mkdir(parents=True, exist_ok=True)
        if not output.exists():
            with urllib.request.urlopen(WARM_BASE + quote(source), timeout=60) as response:
                original = response.read()
            with tempfile.TemporaryDirectory(prefix='sotto-warm-') as temp:
                wav = Path(temp) / 'source.wav'; wav.write_bytes(original)
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k', str(output)], check=True)
        data = output.read_bytes()
        key = note.replace('s', '#') + ('~2' if take == 2 else '')
        return key, path, {'path': path, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'source': source, 'rootMidi': midi, 'take': take}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for key, path, entry in sorted(pool.map(warm_download, selected.items())):
            banks['guitar-electric-warm'][key] = path
            files.append(entry)
    with urllib.request.urlopen(WARM_BASE + 'LICENSE', timeout=60) as response:
        (DESTINATION / 'WARM-GUITAR-LICENSE.txt').write_bytes(response.read())
    banks['guitar-acoustic'] = {}
    for note, string in STEEL_NOTES.items():
        source = f'systems/instruments/meta-steel-guitar/ogg/INSGuitarSteel_String{string}_Vel02_{note}_01.ogg'
        path = f'guitar-acoustic/{note}.mp3'
        output = DESTINATION / path
        output.parent.mkdir(parents=True, exist_ok=True)
        if not output.exists():
            with urllib.request.urlopen(STEEL_BASE + source, timeout=60) as response:
                original = response.read()
            with tempfile.TemporaryDirectory(prefix='sotto-steel-') as temp:
                wav = Path(temp) / 'source.ogg'; wav.write_bytes(original)
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k', str(output)], check=True)
        data = output.read_bytes()
        files.append({'path': path, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'source': source})
        banks['guitar-acoustic'][note] = path
    with urllib.request.urlopen(STEEL_BASE + 'LICENSE', timeout=60) as response:
        (DESTINATION / 'STEEL-GUITAR-LICENSE.txt').write_bytes(response.read())
    banks['viola'] = {}
    for source_note in VIOLA_NOTES:
        note = source_note[0] + str(int(source_note[1:]) + 1)
        source = f'Strings/Viola Section/susvib/ViolaEns_susvib_{source_note}_v2_1.wav'
        path = f'viola/{note}.mp3'
        output = DESTINATION / path
        output.parent.mkdir(parents=True, exist_ok=True)
        if not output.exists():
            with urllib.request.urlopen(VIOLA_BASE + quote(source), timeout=60) as response:
                original = response.read()
            with tempfile.TemporaryDirectory(prefix='sotto-viola-') as temp:
                wav = Path(temp) / 'source.wav'; wav.write_bytes(original)
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k', str(output)], check=True)
        data = output.read_bytes()
        files.append({'path': path, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'source': source, 'rootMidi': 12 * (int(note[1:]) + 1) + dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)[note[0]]})
        banks['viola'][note] = path
    with urllib.request.urlopen(VIOLA_BASE + 'LICENSE', timeout=60) as response:
        (DESTINATION / 'VIOLA-LICENSE.txt').write_bytes(response.read())
    with urllib.request.urlopen(f'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{VIOLA_MAPPING_REVISION}/ViolaEnsSusVib.sfz', timeout=60) as response:
        (DESTINATION / 'VIOLA-MAPPING.sfz').write_bytes(response.read().rstrip() + b'\n')
    banks['drums'] = {}
    for name, source in DRUMS.items():
        path = f'drums/{name}.mp3'
        output = DESTINATION / path
        output.parent.mkdir(parents=True, exist_ok=True)
        if not output.exists():
            with urllib.request.urlopen(DRUM_BASE + source, timeout=60) as response:
                original = response.read()
            with tempfile.TemporaryDirectory(prefix='sotto-drums-') as temp:
                flac = Path(temp) / 'source.flac'; flac.write_bytes(original)
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(flac), '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k', str(output)], check=True)
        data = output.read_bytes()
        files.append({'path': path, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'source': source})
        banks['drums'][name] = path
    files.sort(key=lambda item: item['path'])
    with urllib.request.urlopen(DRUM_BASE + 'LICENSE', timeout=60) as response:
        (DESTINATION / 'DRUMS-LICENSE.txt').write_bytes(response.read())
    manifest = {'source': 'https://github.com/nbrosowsky/tonejs-instruments', 'revision': REVISION,
                'license': 'CC-BY-3.0', 'warmGuitarSource': {'url': 'https://github.com/sfzinstruments/karoryfer.black-and-green-guitars', 'revision': WARM_REVISION, 'license': 'CC0-1.0', 'instrument': 'Gretsch Anniversary', 'conversion': 'Medium velocity, two takes per pitch; mono 44.1 kHz 128 kbps MP3'}, 'steelGuitarSource': {'url': 'https://github.com/facebookincubator/Meta-open-sound', 'revision': STEEL_REVISION, 'license': 'CC0-1.0', 'conversion': 'Medium velocity OGG sources converted to mono 44.1 kHz 128 kbps MP3'}, 'violaSource': {'url': 'https://github.com/sgossner/VSCO-2-CE', 'revision': VIOLA_REVISION, 'mappingRevision': VIOLA_MAPPING_REVISION, 'license': 'CC0-1.0', 'conversion': 'Mono 44.1 kHz 128 kbps MP3; original sample root pitches retained'}, 'drumSource': {'url': 'https://github.com/sfzinstruments/virtuosity_drums', 'revision': DRUM_REVISION, 'license': 'CC0-1.0', 'conversion': 'Mono 44.1 kHz 128 kbps MP3'}, 'banks': banks, 'files': files}
    (DESTINATION / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    (DESTINATION / 'UPSTREAM-LICENSE.md').write_bytes(fetch('LICENSE.md'))
    (DESTINATION / 'UPSTREAM-SOURCES.txt').write_bytes(fetch('sample-source-info.txt'))
    print(f'Vendored {len(files)} bundled recordings, {sum(item["bytes"] for item in files):,} bytes.')
