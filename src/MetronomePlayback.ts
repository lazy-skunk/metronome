import { MetronomeAudioEngine } from "./MetronomeAudioEngine";
import { MetronomeBeatScheduler } from "./MetronomeBeatScheduler";
import { MetronomeVisualScheduler } from "./MetronomeVisualScheduler";

export const TEMPO_BPM_RANGE = {
  min: 30,
  max: 300,
} as const;

const MIN_BEATS_PER_BAR = 1;
export const INITIAL_METRONOME_PLAYBACK_STATE = {
  tempoBpm: 120,
  beatsPerBar: 4,
  errorMessage: null,
  status: "idle",
  activeBeatIndex: 0,
} as const satisfies MetronomePlaybackState;

export type MetronomePlaybackState = {
  errorMessage: string | null;
  tempoBpm: number;
  beatsPerBar: number;
  status: "idle" | "starting" | "running";
  activeBeatIndex: number;
};

export class MetronomePlayback {
  private readonly audio = new MetronomeAudioEngine();
  private readonly visual: MetronomeVisualScheduler;
  private readonly beats: MetronomeBeatScheduler;
  private readonly notify: (state: MetronomePlaybackState) => void;
  private state: MetronomePlaybackState = INITIAL_METRONOME_PLAYBACK_STATE;
  private generation = 0;
  private disposed = false;

  constructor(notify: (state: MetronomePlaybackState) => void) {
    this.notify = notify;
    this.visual = new MetronomeVisualScheduler({
      onBeatActivated: (activeBeatIndex) => this.update({ activeBeatIndex }),
    });
    this.beats = new MetronomeBeatScheduler({
      tempoBpm: this.state.tempoBpm,
      beatsPerBar: this.state.beatsPerBar,
      clock: {
        getCurrentTimeSeconds: () => this.audio.getAudioContext()?.currentTime ?? null,
        getTargetPerformanceTimeMilliseconds: (time) =>
          this.audio.getTargetPerformanceTimeMilliseconds(time),
      },
      onClockUnavailable: () => this.finish("Playback stopped unexpectedly. Please start again."),
      onBeatScheduled: (index, time, target) => {
        this.audio.scheduleClickSound(time, index);
        this.visual.scheduleBeat(index, target);
      },
    });
  }

  private update(change: Partial<MetronomePlaybackState>) {
    this.state = { ...this.state, ...change };
    this.notify(this.state);
  }

  setTempoBpm(value: number) {
    const tempoBpm = Math.min(TEMPO_BPM_RANGE.max, Math.max(TEMPO_BPM_RANGE.min, value));
    if (Number.isNaN(tempoBpm)) return;
    this.beats.setTempoBpm(tempoBpm);
    this.update({ tempoBpm });
    return tempoBpm;
  }

  setBeatsPerBar(beatsPerBar: number) {
    if (!Number.isInteger(beatsPerBar) || beatsPerBar < MIN_BEATS_PER_BAR) return;
    this.visual.clear();
    this.beats.setBeatsPerBar(beatsPerBar);
    this.update({ beatsPerBar, activeBeatIndex: 0 });
  }

  async start() {
    if (this.disposed || this.state.status === "starting") return false;
    if (this.state.status === "running") return true;
    const generation = ++this.generation;
    this.update({ status: "starting", errorMessage: null });
    let started: boolean;
    try {
      const context = await this.audio.prepare();
      if (generation !== this.generation) return false;
      started = context ? this.beats.start(context.currentTime) : false;
    } catch {
      started = false;
    }
    if (generation !== this.generation) return false;
    if (started) this.update({ status: "running" });
    else this.finish("Audio output is unavailable. Please try again.");
    return started;
  }

  private cancel() {
    this.generation++;
    this.beats.stop();
    this.visual.clear();
  }

  private finish(errorMessage: string | null) {
    this.cancel();
    this.audio.stop();
    this.update({ status: "idle", activeBeatIndex: 0, errorMessage });
  }

  stop() {
    this.finish(null);
  }

  dispose() {
    this.disposed = true;
    this.cancel();
    return this.audio.dispose();
  }
}
