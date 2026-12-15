export const INSTRUMENTS = [
  { id: 'bass-electric', name: 'Bass · electric · recorded' },
  { id: 'contrabass', name: 'Bass · upright (bowed) · recorded' },
  { id: 'cello', name: 'Cello · recorded' },
  { id: 'drums', name: 'Drums · acoustic · recorded' },
  { id: 'flute', name: 'Flute' },
  { id: 'guitar-acoustic', name: 'Guitar · acoustic (steel strings) · recorded' },
  { id: 'guitar-electric', name: 'Guitar · electric (clean) · recorded' },
  { id: 'guitar-electric-warm', name: 'Guitar · electric (warm crunch) · recorded' },
  { id: 'guitar', name: 'Guitar · nylon · recorded' },
  { id: 'marimba', name: 'Marimba' },
  { id: 'organ', name: 'Organ' },
  { id: 'piano', name: 'Piano · recorded' },
  { id: 'viola', name: 'Viola · section · recorded' },
  { id: 'violin', name: 'Violin · recorded' },
] as const;
export type InstrumentId = typeof INSTRUMENTS[number]['id'];
export type ClickMode = 'beat' | 'subdivision';

export function isInstrument(value: unknown): value is InstrumentId {
  return INSTRUMENTS.some(instrument => instrument.id === value);
}
export function clickStep(beatUnit: number, mode: ClickMode): number {
  if (mode === 'beat') return beatUnit;
  // Compound meters divide the dotted-quarter pulse into three eighths.
  return beatUnit === 1.5 ? .5 : beatUnit / 2;
}
export function clickAccent(beat: number, beatsPerBar: number, beatUnit: number): 'downbeat' | 'beat' | 'subdivision' {
  const nearMultiple = (value: number, divisor: number) => Math.abs(value / divisor - Math.round(value / divisor)) < .001;
  if (nearMultiple(beat, beatsPerBar)) return 'downbeat';
  return nearMultiple(beat, beatUnit) ? 'beat' : 'subdivision';
}

export function metronomePattern(measures: { start: number; end: number }[], beatUnit: number, mode: ClickMode) {
  return measures.flatMap(measure => {
    const clicks: { beat: number; accent: ReturnType<typeof clickAccent> }[] = [];
    for (let offset = 0; offset < measure.end - measure.start - 1e-6; offset += clickStep(beatUnit, mode)) {
      clicks.push({ beat: measure.start + offset, accent: clickAccent(offset, measure.end - measure.start, beatUnit) });
    }
    return clicks;
  });
}

/** A complete lead-in bar, using the local meter rather than the score's first meter. */
export function countInPattern(measure: { start: number; end: number; meter?: [number, number] } | undefined, beatsPerBar: number, beatUnit: number) {
  const meter = measure?.meter;
  const duration = meter ? meter[0] * 4 / meter[1] : measure ? measure.end - measure.start : beatsPerBar;
  const pulse = meter ? (meter[1] === 8 && meter[0] >= 6 && meter[0] % 3 === 0 ? 1.5 : 4 / meter[1]) : beatUnit;
  return { duration, clicks: metronomePattern([{ start: 0, end: duration }], pulse, 'beat') };
}

type NamedVoice = { id: string; name: string; percussion?: boolean; instrument?: string; midiInstrument?: string };
export function inferInstrument(voice: NamedVoice, context?: { title?: string; subtitle?: string; voices: NamedVoice[] }): InstrumentId | undefined {
  const normalize = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[_-]/g, ' ');
  const identify = (value: string): InstrumentId | undefined => {
    if (isInstrument(value)) return value;
    const name = normalize(value);
    if (/\b(drums?|drumset|drumkit|percussion|hihat|hi hat|snare|kick)\b/.test(name)) return 'drums';
    if (/\b(contrabass|double\s*bass|upright\s*bass|acoustic\s*bass)\b/.test(name)) return 'contrabass';
    if (/\b(violoncello|cello|vc)\b/.test(name)) return 'cello';
    if (/\b(viola|vla)\b/.test(name)) return 'viola';
    if (/\b(violin|violino|vln)/.test(name)) return 'violin';
    if (/\b(bass guitar|electric bass|slap bass|finger(?:ed)? bass)\b/.test(name)) return 'bass-electric';
    if (/\b(piano|keyboard)\b/.test(name)) return 'piano';
    if (/\bguitar\b/.test(name)) {
      if (/\b(nylon|classical)\b/.test(name)) return 'guitar';
      if (/\b(electric|overdriven|distortion|distorted|crunch)\b/.test(name)) return /\b(clean|jazz)\b/.test(name) ? 'guitar-electric' : 'guitar-electric-warm';
      if (/\b(acoustic|steel|metal strings?)\b/.test(name)) return 'guitar-acoustic';
      return 'guitar';
    }
    for (const item of ['marimba', 'organ', 'flute'] as const) if (name.includes(item)) return item;
    return undefined;
  };
  if (voice.percussion) return 'drums';
  // Source instrument metadata takes precedence over register/voice labels.
  for (const explicit of [voice.instrument, voice.midiInstrument]) {
    const identified = explicit && identify(explicit);
    if (identified) return identified;
  }
  const name = normalize(`${voice.id} ${voice.name}`);
  const identified = identify(`${voice.id} ${voice.name}`);
  if (identified) return identified;
  if (/\bbass\b/.test(name) && !/clarinet|bassoon/.test(name)) {
    const others = context?.voices.filter(item => item.id !== voice.id) ?? [];
    if (others.some(item => ['violin', 'viola', 'cello', 'contrabass'].includes(identify(`${item.instrument ?? ''} ${item.midiInstrument ?? ''} ${item.id} ${item.name}`) ?? ''))) return 'contrabass';
    if (others.some(item => item.percussion || identify(`${item.id} ${item.name}`) === 'drums') || /bass/i.test(`${context?.title ?? ''} ${context?.subtitle ?? ''}`)) return 'bass-electric';
  }
  return undefined;
}
export function voiceInstrument(voice: NamedVoice, fallback: InstrumentId, overrides: Record<string, InstrumentId>, context?: { title?: string; subtitle?: string; voices: NamedVoice[] }): InstrumentId {
  return (isInstrument(overrides[voice.id]) ? overrides[voice.id] : undefined) ?? inferInstrument(voice, context) ?? fallback;
}
