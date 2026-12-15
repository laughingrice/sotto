import * as Tone from 'tone';

/** Gentle symmetric saturation: rounded peaks without DC offset or a hard clip. */
export const warmGuitarCurve = (input: number) => Math.tanh(input * 1.5) / 1.5;

/** Recorded Gretsch, with alternating takes and a small amp/cabinet approximation. */
export class WarmElectricGuitar {
  private output: Tone.Volume;
  private highpass: Tone.Filter;
  private drive: Tone.Gain;
  private saturation: Tone.WaveShaper;
  private cabinet: Tone.Filter;
  private samplers: Tone.Sampler[];
  private takes = new Map<string, number>();
  readonly volume: Tone.Volume['volume'];

  constructor(buffers: Record<string, AudioBuffer>, destination: Tone.Gain) {
    this.output = new Tone.Volume().connect(destination); this.volume = this.output.volume;
    this.cabinet = new Tone.Filter({ frequency: 3800, type: 'lowpass', rolloff: -24, Q: .7 }).connect(this.output);
    this.saturation = new Tone.WaveShaper(warmGuitarCurve, 4096).connect(this.cabinet);
    this.saturation.oversample = '2x';
    this.drive = new Tone.Gain(2.5).connect(this.saturation);
    this.highpass = new Tone.Filter({ frequency: 75, type: 'highpass', Q: .7 }).connect(this.drive);
    this.samplers = [false, true].map(alternate => {
      const urls = Object.fromEntries(Object.entries(buffers)
        .filter(([note]) => note.endsWith('~2') === alternate)
        .map(([note, buffer]) => [note.replace('~2', ''), buffer]));
      return new Tone.Sampler({ urls, attack: .001, release: .14, curve: 'exponential' }).connect(this.highpass);
    });
  }

  triggerAttackRelease(note: string, duration: number, time: number, velocity = .72) {
    const take = this.takes.get(note) ?? 0;
    this.takes.set(note, 1 - take);
    this.samplers[take].triggerAttackRelease(note, duration, time, velocity);
  }
  releaseAll() { this.samplers.forEach(sampler => sampler.releaseAll()); }
  dispose() {
    this.samplers.forEach(sampler => sampler.dispose()); this.takes.clear();
    this.highpass.dispose(); this.drive.dispose(); this.saturation.dispose(); this.cabinet.dispose(); this.output.dispose();
  }
}
