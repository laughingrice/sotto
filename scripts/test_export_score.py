"""Integration checks for the LilyPond timing exporter. Requires LilyPond."""
from contextlib import redirect_stdout
from io import StringIO
import gzip
import json
import tempfile
import subprocess
import sys
import unittest
from pathlib import Path
from export_score import compile_score, write_bundle, tempo_word, read_measures


class ExportTests(unittest.TestCase):
    def test_grouped_multimeasure_rests_keep_internal_bars(self):
        bundle = self.export(r'''
\score { \new Voice = "melody" { \time 4/4
  R1*4 | c'1 | R1*2 | d'1 | R1*3 \time 3/4 R2.*2 | e'2.
} \layout { } }
''')
        self.assertEqual([bar['start'] for bar in bundle['bars']], list(range(0, 44, 4)) + [44, 47, 50])
        self.assertEqual([bar['label'] for bar in bundle['bars']], [str(n) for n in range(1, 15)])
        self.assertEqual([bar['duration'] for bar in bundle['bars']], [4] * 11 + [3] * 3)
        self.assertEqual(bundle['sequence'], list(range(14)))
        self.assertEqual([note['measure'] for note in bundle['notes']], [4, 7, 13])

    def test_skipped_bar_inference_requires_counter_duration_and_normal_timing(self):
        for timing, label, end in [('0', '5', 16), ('1', '2', 16), ('1', '5', 15)]:
            rows = f'0\t0\t4\t1\t4\t4\t{timing}\n{end}\t0\t4\t{label}\t4\t4\t1'
            self.assertEqual(len(read_measures(rows)), 1)

    def export(self, music, title='Fixture', composer='', **options):
        with tempfile.TemporaryDirectory(prefix='sotto-navigation-') as temp:
            source = Path(temp) / 'fixture.ly'
            source.write_text('\\version "2.26.0"\n' + music)
            return compile_score(source, title, composer, Path(temp) / 'out.json', False, **options)

    def test_compressed_output_is_lossless_and_legacy_json_remains_supported(self):
        bundle = {'pages': ['<svg>é</svg>'], 'notes': [1, 2], 'provenance': {'credit': 'Author'}}
        with tempfile.TemporaryDirectory() as temp:
            compressed, legacy = Path(temp) / 'score.sotto', Path(temp) / 'score.sotto.json'
            log = StringIO()
            with redirect_stdout(log):
                write_bundle(compressed, bundle)
                write_bundle(legacy, bundle)
            self.assertIn('Gzip compressed:', log.getvalue())
            self.assertIn('Uncompressed JSON:', log.getvalue())
            self.assertIn(f'--output "{compressed}"', log.getvalue())
            self.assertEqual(gzip.decompress(compressed.read_bytes()), legacy.read_bytes())
            self.assertEqual(json.loads(gzip.decompress(compressed.read_bytes())), bundle)
            previous = compressed.read_bytes()
            write_bundle(compressed, bundle)
            self.assertEqual(compressed.read_bytes(), previous)

    def test_cli_default_writes_compressed_sotto_beside_the_source(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp) / 'piece.ly'
            (Path(temp) / 'metadata.ily').write_text(r'''\header { title = "Included title" composer = "Included composer" }''')
            source.write_text(r'''\version "2.26.0" \include "metadata.ily" \score { \new Voice = "melody" { \tempo 4 = 101 c'1 } \layout { } }''')
            result = subprocess.run([sys.executable, str(Path(__file__).with_name('export_score.py')), str(source)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            output = source.with_suffix('.sotto')
            self.assertIn('Gzip compressed:', result.stdout)
            score = json.loads(gzip.decompress(output.read_bytes()))
            self.assertEqual(len(score['notes']), 1)
            self.assertEqual((score['title'], score['composer'], score['bpm']), ('Included title', 'Included composer', 101))
            self.assertFalse(source.with_suffix('.sotto.json').exists())

    def test_reads_parsed_headers_variables_markup_and_numeric_tempo(self):
        bundle = self.export(r'''
pieceTitle = "Étude \"No. 1\""
\header { title = \pieceTitle composer = \markup { \italic "A. Composer" } subtitle = "For two violins" }
\score { \new Voice = "melody" { \time 6/8 \tempo "Andante" 4. = 60 - 72 c'2. }
  \layout { } }
''', title=None, composer=None)
        self.assertEqual(bundle['title'], 'Étude "No. 1" -- For two violins')
        self.assertEqual(bundle['composer'], 'A. Composer')
        self.assertEqual(bundle['subtitle'], 'For two violins')
        self.assertEqual((bundle['beatUnit'], bundle['bpm']), (1.5, 66))

    def test_score_header_overrides_book_and_global_headers(self):
        bundle = self.export(r'''
\header { title = "Global title" composer = "Global composer" }
\book { \header { title = "Book title" composer = "Book composer" }
  \score { \new Voice = "melody" { c'1 }
    \header { title = "Score title" } \layout { } } }
''', title=None, composer=None)
        self.assertEqual(bundle['title'], 'Score title')
        self.assertEqual(bundle['composer'], 'Book composer')

    def test_blank_subtitle_does_not_add_a_separator(self):
        bundle = self.export(r'''
\header { title = "Study book" subtitle = "   " }
\score { \new Voice = "melody" { c'1 } \layout { } }
''', title=None)
        self.assertEqual(bundle['title'], 'Study book')

    def test_tempo_words_use_midpoints_and_keep_compound_pulse(self):
        bundle = self.export(r'''
\score { \new Voice = "melody" { \time 6/8 \tempo \markup { \bold "Allegro con brio" } c'2. | \tempo 4 = 90 d'2. }
  \layout { } }
''')
        self.assertEqual((bundle['beatUnit'], bundle['bpm']), (1.5, 144))
        self.assertEqual(tempo_word('Allegro moderato')[0], 118)
        self.assertEqual(tempo_word('Allegretto')[0], 116)
        self.assertEqual(tempo_word('Andante cantabile')[0], 92)
        self.assertIsNone(tempo_word('a tempo'))

    def test_explicit_metadata_and_tempo_override_score(self):
        bundle = self.export(r'''
\header { title = "Source title" subtitle = "Source passage" composer = "Source composer" }
\score { \new Voice = "melody" { \tempo 4. = 60 c'1 } \layout { } }
''', title='Custom title', composer='', bpm=99, beat_unit=1)
        self.assertEqual((bundle['title'], bundle['composer']), ('Custom title', ''))
        self.assertEqual((bundle['beatUnit'], bundle['bpm']), (1, 99))

    def test_pulse_override_preserves_numeric_score_speed(self):
        bundle = self.export(r'''
\score { \new Voice = "melody" { \tempo 4. = 60 c'1 } \layout { } }
''', beat_unit=1)
        self.assertEqual((bundle['beatUnit'], bundle['bpm']), (1, 90))

    def test_midi_block_numeric_tempo_beats_text_only_marking(self):
        bundle = self.export(r'''
\score { \new Voice = "melody" { \time 6/8 \tempo "Andante" c'2. }
  \layout { } \midi { \tempo 4. = 68 } }
''')
        self.assertEqual((bundle['beatUnit'], bundle['bpm']), (1.5, 68))

    def test_separate_midi_music_supplies_an_opening_numeric_tempo(self):
        bundle = self.export(r'''
notes = \new Voice = "melody" { c'1 }
\score { << { \tempo "Andante" s1 } \notes >> \layout { } }
\score { << { \tempo 4 = 102 s1 } \notes >> \midi { } }
''')
        self.assertEqual((bundle['beatUnit'], bundle['bpm']), (1, 102))

    def test_empty_midi_block_does_not_replace_text_tempo_with_lilypond_default(self):
        bundle = self.export(r'''
\score { \new Voice = "melody" { \tempo "Allegro" c'1 }
  \layout { } \midi { } }
''')
        self.assertEqual(bundle['bpm'], 144)

    def test_bookpart_inherits_outer_book_metadata(self):
        bundle = self.export(r'''
\header { title = "Global title" composer = "Global composer" }
\book { \header { title = "Study book" composer = "Book composer" }
  \bookpart { \header { subtitle = \markup { \italic "Passage 2" } }
    \score { \new Voice = "melody" { c'1 } \layout { } } } }
''', title=None, composer=None)
        self.assertEqual((bundle['title'], bundle['composer']), ('Study book -- Passage 2', 'Book composer'))

    def test_source_named_score_ly_does_not_shadow_instrumented_temporary_input(self):
        with tempfile.TemporaryDirectory(prefix='sotto-named-score-') as temp:
            source = Path(temp) / 'score.ly'
            source.write_text(r'''\version "2.26.0"
\score { \new Voice = "melody" { c'1 } \layout { } }''')
            bundle = compile_score(source, 'Fixture', '', Path(temp) / 'out.json', False)
            self.assertEqual(len(bundle['notes']), 1)

    def test_anonymous_polyphonic_voices_on_different_staves_are_distinct(self):
        bundle = self.export(r'''
\score { \new PianoStaff <<
  \new Staff = "right" << { c''1 } \\ { e'1 } >>
  \new Staff = "left" << { c'1 } \\ { e1 } >>
>> \layout { } }''')
        self.assertEqual({voice['id'] for voice in bundle['voices']}, {'right:1', 'right:2', 'left:1', 'left:2'})

    def test_custom_export_requires_a_source_instead_of_relabeling_julia(self):
        result = subprocess.run([sys.executable, str(Path(__file__).with_name('export_score.py')), '--title', 'Spring', '--output', 'spring.sotto.json'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn('Provide the .ly source path', result.stderr)

    def test_two_named_violin_parts_export_separately_in_score_order(self):
        bundle = self.export(r'''
\score { \new StaffGroup <<
  \new Staff { \new Voice = "violinIvoice" { \time 4/4 \partial 8 e''8 | \repeat volta 2 { gis''1 | a''1 | } } }
  \new Staff { \new Voice = "violinIIvoice" { \time 4/4 \partial 8 e''8 | \repeat volta 2 { e''1 | fis''1 | } } }
>> \layout { } }
''')
        self.assertEqual([voice['name'] for voice in bundle['voices']], ['Violin I', 'Violin II'])
        self.assertEqual([voice['id'] for voice in bundle['voices']], ['violinIvoice', 'violinIIvoice'])
        self.assertEqual(len({voice['color'] for voice in bundle['voices']}), 2)
        self.assertEqual(len(bundle['notes']), 6)
        self.assertEqual(bundle['sequence'], [0, 1, 2, 1, 2])
        self.assertEqual(bundle['bars'][0]['duration'], .5)
        self.assertEqual([bar['label'] for bar in bundle['bars']], ['0', '1', '2'])
        self.assertEqual(bundle['notes'][0]['midi'], 76)  # E5, with no guitar octave shift.
        self.assertTrue(all(note['id'] in ''.join(bundle['pages']) for note in bundle['notes']))

    def test_bass_transposition_and_native_drum_voice_export_together(self):
        bundle = self.export(r'''
\score { \new StaffGroup <<
  \new Staff { \clef bass \transposition c
    \new Voice = "bass" { \repeat volta 2 { e4 e'4 d4 d'4 | } } }
  \new DrumStaff { \new DrumVoice = "drums" \drummode {
    \repeat volta 2 { <bd hh>8 hh sn hh bd hh sn hho | } } }
>> \layout { } \midi { } }
''')
        bass = [note for note in bundle['notes'] if note['voice'] == 'bass']
        drums = [note for note in bundle['notes'] if note['voice'] == 'drums']
        self.assertEqual([note['midi'] for note in bass], [40, 52, 38, 50])
        self.assertEqual([note['midi'] for note in drums], [36, 42, 42, 38, 42, 36, 42, 38, 46])
        self.assertTrue(all(note.get('percussion') is True for note in drums))
        self.assertTrue(all('percussion' not in note for note in bass))
        self.assertEqual(bundle['voices'][1]['percussion'], True)
        self.assertEqual(bundle['sequence'], [0, 0])
        self.assertTrue(all(note['id'] in ''.join(bundle['pages']) for note in drums))

    def test_custom_drum_mapping_and_global_transpose_leave_percussion_unshifted(self):
        with tempfile.TemporaryDirectory(prefix='sotto-drums-') as temp:
            source = Path(temp) / 'fixture.ly'
            source.write_text(r'''\version "2.26.0"
\score { \new StaffGroup <<
  \new Staff { \new Voice = "melody" { c'1 } }
  \new DrumStaff \with {
    drumPitchTable = #(alist->hash-table `((bassdrum . ,(ly:make-pitch -3 6 0))))
  } { \new DrumVoice = "drums" \drummode { bd1 } }
>> \layout { } }
''')
            bundle = compile_score(source, 'Fixture', '', Path(temp) / 'out.json', False, transpose=-12)
            self.assertEqual({note['voice']: note['midi'] for note in bundle['notes']}, {'melody': 48, 'drums': 35})

    def test_repeats_alternate_endings_and_silent_measures_without_midi_block(self):
        bundle = self.export(r'''
\score {
  \new Voice = "melody" {
    \time 3/4
    \repeat volta 2 { c'2. | R2. | }
    \alternative { { d'2. | } { e'2. | } }
    \time 4/4 f'1 | }
  \layout { }
}''')
        self.assertEqual(bundle['sequence'], [0, 1, 2, 0, 1, 3, 4])
        self.assertEqual([bar['duration'] for bar in bundle['bars']], [3, 3, 3, 3, 4])

    def test_explicit_midi_ds_return_and_coda_map_to_the_original_identical_pitches(self):
        bundle = self.export(r'''
first = { c'1 | }
segno = { c'1 | }
toCoda = { c'1 | }
middle = { c'1 | }
codaMusic = { c'1 | }
\score { \new Voice = "melody" {
  \first \segno \toCoda \middle \codaMusic
} \layout { } }
\score { \new Voice = "melody" {
  \first \segno \toCoda \middle \segno \toCoda \codaMusic
} \midi { } }''')
        self.assertEqual(bundle['sequence'], [0, 1, 2, 3, 1, 2, 4])
        self.assertEqual(len(bundle['notes']), 5)

    def test_nested_repeats_and_long_silent_rest(self):
        bundle = self.export(r'''
\book { \score { \new Voice = "melody" {
  \repeat volta 2 { c'1 | \repeat volta 2 { d'1 | } R1*2 | }
} \layout { } } }''')
        self.assertEqual(bundle['sequence'], [0, 1, 1, 2, 3, 0, 1, 1, 2, 3])

    def test_ambiguous_shared_printed_measures_fail_instead_of_silently_guessing(self):
        with self.assertRaisesRegex(ValueError, 'Cannot uniquely map playback bar'):
            self.export(r'''
riff = { c'1 | }
\score { \new Voice = "melody" { \riff \riff } \layout { } }''')

    def test_pickup_meter_change_silence_transpose_tuplet_and_cadenza(self):
        with tempfile.TemporaryDirectory(prefix='sotto-check-') as temp:
            source = Path(temp) / 'fixture.ly'
            source.write_text(r'''\version "2.26.0"
\score {
  \new Staff \transpose c c, \new Voice = "melody" {
    \time 3/4 \partial 4 c'4 | d'2. | R2. |
    \time 4/4 \tuplet 3/2 { e'4 f' g' } a'2 |
    \cadenzaOn c'2. d'2 \bar "|."
  }
  \layout { }
}''')
            bundle = compile_score(source, 'Fixture', '', Path(temp) / 'out.json', False)
            self.assertEqual([bar['start'] for bar in bundle['bars']], [0, 1, 4, 7, 11])
            self.assertEqual([bar['duration'] for bar in bundle['bars']], [1, 3, 3, 4, 5])
            self.assertEqual([bar['meter'] for bar in bundle['bars']], [[3, 4]] * 3 + [[4, 4]] * 2)
            self.assertEqual(bundle['notes'][0]['midi'], 48)  # c' lowered by LilyPond once.
            self.assertEqual({note['measure'] for note in bundle['notes']}, {0, 1, 3, 4})
            self.assertAlmostEqual(bundle['notes'][2]['duration'], 2 / 3, places=5)


if __name__ == '__main__':
    unittest.main()
