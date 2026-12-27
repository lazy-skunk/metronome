import { useEffect, useRef, useState } from "react";

import {
  INITIAL_METRONOME_PLAYBACK_STATE,
  MetronomePlayback,
  type MetronomePlaybackState,
  TEMPO_BPM_RANGE,
} from "./MetronomePlayback";
export { TEMPO_BPM_RANGE };

export const useMetronome = () => {
  const [playbackState, setPlaybackState] = useState<MetronomePlaybackState>({
    ...INITIAL_METRONOME_PLAYBACK_STATE,
  });
  const [tempoInputValue, setTempoInputValue] = useState(
    String(INITIAL_METRONOME_PLAYBACK_STATE.tempoBpm),
  );
  const playback = useRef<MetronomePlayback | null>(null);

  useEffect(() => {
    const session = new MetronomePlayback(setPlaybackState);
    playback.current = session;
    const stop = () => session.stop();
    const stopWhenHidden = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      window.removeEventListener("pagehide", stop);
      playback.current = null;
      void session.dispose();
    };
  }, []);

  function setTempoBpm(value: number) {
    const tempo = playback.current?.setTempoBpm(value);
    if (tempo !== undefined) setTempoInputValue(String(tempo));
  }

  function updateTempoInputValue(nextTempoInputValue: string) {
    setTempoInputValue(nextTempoInputValue);
    if (nextTempoInputValue === "") {
      return;
    }

    const candidateTempoBpm = Number(nextTempoInputValue);
    if (Number.isNaN(candidateTempoBpm)) {
      return;
    }

    if (candidateTempoBpm < TEMPO_BPM_RANGE.min || candidateTempoBpm > TEMPO_BPM_RANGE.max) {
      return;
    }

    playback.current?.setTempoBpm(candidateTempoBpm);
  }

  function commitTempoInput() {
    if (tempoInputValue === "") {
      setTempoInputValue(String(playbackState.tempoBpm));
      return;
    }

    const candidateTempoBpm = Number(tempoInputValue);
    if (Number.isNaN(candidateTempoBpm)) {
      setTempoInputValue(String(playbackState.tempoBpm));
      return;
    }

    setTempoBpm(candidateTempoBpm);
  }

  return {
    playbackState,
    tempoInputValue,
    errorMessage: playbackState.errorMessage,
    setTempoBpm,
    setTempoInputValue: updateTempoInputValue,
    setBeatsPerBar: (count: number) => playback.current?.setBeatsPerBar(count),
    commitTempoInput,
    startPlayback: () => playback.current?.start() ?? Promise.resolve(false),
    stopPlayback: () => playback.current?.stop(),
  };
};
