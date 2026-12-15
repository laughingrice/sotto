import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isRecordedInstrument } from './recordings';

const manifest = JSON.parse(readFileSync(new URL('../public/samples/manifest.json', import.meta.url), 'utf8'));
describe('bundled real instrument recordings', () => {
  it('keeps guitar, piano, and violin banks separate and covers the low guitar D', () => {
    expect(Object.keys(manifest.banks).sort()).toEqual(['bass-electric', 'cello', 'contrabass', 'drums', 'guitar', 'guitar-acoustic', 'guitar-electric', 'guitar-electric-warm', 'piano', 'viola', 'violin']);
    expect(manifest.banks.guitar.D2).toBe('guitar/D2.mp3');
    expect(manifest.banks['guitar-acoustic'].E2).toBe('guitar-acoustic/E2.mp3');
    expect(manifest.banks['guitar-electric'].E2).toBe('guitar-electric/E2.mp3');
    expect(isRecordedInstrument('guitar-acoustic')).toBe(true);
    expect(isRecordedInstrument('guitar-electric')).toBe(true);
    expect(manifest.steelGuitarSource.license).toBe('CC0-1.0');
    expect(manifest.banks.violin.A4).toBe('violin/A4.mp3');
    expect(isRecordedInstrument('violin')).toBe(true);
    expect(isRecordedInstrument('bass-electric')).toBe(true); expect(isRecordedInstrument('drums')).toBe(true);
    for (const id of ['contrabass', 'cello', 'viola']) expect(isRecordedInstrument(id)).toBe(true);
    expect(manifest.banks.contrabass['F#1']).toBe('contrabass/Fs1.mp3');
    expect(manifest.banks.cello.C2).toBe('cello/C2.mp3');
    expect(manifest.banks.viola.C3).toBe('viola/C3.mp3');
    expect(manifest.banks.drums.kick).toBe('drums/kick.mp3'); expect(manifest.banks['bass-electric'].E1).toBe('bass-electric/E1.mp3');
    expect(manifest.drumSource.license).toBe('CC0-1.0');
    expect(isRecordedInstrument('flute')).toBe(false);
    const fingerprints = new Set(manifest.files.map((file: { sha256: string }) => file.sha256));
    expect(fingerprints.size).toBe(manifest.files.length);
  });
  it('includes each original MP3 with its pinned hash and attribution', () => {
    expect(manifest.files).toHaveLength(140);
    for (const file of manifest.files) {
      const data = readFileSync(new URL(`../public/samples/${file.path}`, import.meta.url));
      expect(data.length).toBe(file.bytes);
      expect(createHash('sha256').update(data).digest('hex')).toBe(file.sha256);
    }
    expect(manifest.license).toBe('CC-BY-3.0');
    const credits = readFileSync(new URL('../public/samples/ATTRIBUTION.md', import.meta.url), 'utf8');
    expect(credits).toContain('Nicholaus P. Brosowsky');
    expect(credits).toContain('quartertone');
  });
  it('uses the original viola SFZ root pitches instead of guessing from filenames', () => {
    const sfz = readFileSync(new URL('../public/samples/VIOLA-MAPPING.sfz', import.meta.url), 'utf8');
    for (const file of manifest.files.filter((file: { path: string }) => file.path.startsWith('viola/'))) {
      const filename = file.source.split('/').at(-1);
      const region = sfz.split('<region>').find((region: string) => region.includes(`sample=${filename}`));
      expect(region).toBeDefined();
      expect(Number(region!.match(/pitch_keycenter=(\d+)/)![1])).toBe(file.rootMidi);
    }
    expect(manifest.violaSource.license).toBe('CC0-1.0');
  });
});

it('keeps two distinct recorded takes at verified SFZ pitches for warm electric guitar', () => {
  const sfz = readFileSync(new URL('../public/samples/WARM-GUITAR-MAPPING.sfz', import.meta.url), 'utf8');
  const files = manifest.files.filter((file: { path: string }) => file.path.startsWith('guitar-electric-warm/'));
  expect(files).toHaveLength(28);
  expect(manifest.warmGuitarSource.license).toBe('CC0-1.0');
  for (const file of files) {
    const region = sfz.split('<region>').find((region: string) => region.includes(`sample=../${file.source}`));
    expect(region).toBeDefined();
    expect(Number(region!.match(/pitch_keycenter=(\d+)/)![1])).toBe(file.rootMidi);
    const partner = files.find((other: typeof file) => other.rootMidi === file.rootMidi && other.take !== file.take);
    expect(partner).toBeDefined(); expect(partner!.sha256).not.toBe(file.sha256);
  }
});
