import { useEffect, useRef, useState } from "react";
import { waveformLevels } from "@/app/[locale]/students/[id]/_lib/waveform";
import { useLobbyVolume } from "@/hooks/use-lobby-volume";
import { LobbyAudio, loadAudio } from "@/lib/memorial-lobby/audio";

// Gives the scheduled sources a moment, so the first one doesn't start late.
const START_DELAY = 0.05;

const WAVEFORM_POINTS = 160;

type PlayerState = {
  key: string;
  loading: boolean;
};

type Playback = {
  sources: AudioBufferSourceNode[];
  startTime: number;
  duration: number;
};

function schedule(audio: LobbyAudio, buffers: AudioBuffer[]) {
  const startTime = audio.context.currentTime + START_DELAY;
  let offset = 0;

  const sources = buffers.map((buffer) => {
    const source = audio.context.createBufferSource();

    source.buffer = buffer;
    source.connect(audio.output);
    source.start(startTime + offset);

    offset += buffer.duration;

    return source;
  });

  const last = sources[sources.length - 1];

  const ended = new Promise<void>((resolve) => {
    if (last) {
      last.onended = () => resolve();
    } else {
      resolve();
    }
  });

  return {
    playback: {
      sources,
      startTime,
      duration: offset,
    },
    ended,
  };
}

export function waveformKey(urls: string[]) {
  return urls.join("\n");
}

export function useVoiceLinePlayer() {
  const volume = useLobbyVolume();

  const [state, setState] = useState<PlayerState | null>(null);
  const [waveforms, setWaveforms] = useState<Record<string, number[]>>({});

  const audioRef = useRef<LobbyAudio | null>(null);
  const playbackRef = useRef<Playback | null>(null);
  const generationRef = useRef(0);

  useEffect(() => {
    audioRef.current?.setVolume(volume.volume);
  }, [
    volume.volume,
  ]);

  useEffect(() => {
    return () => {
      generationRef.current += 1;

      for (const source of playbackRef.current?.sources ?? []) {
        source.stop();
      }

      audioRef.current?.destroy();
    };
  }, []);

  function stopSources() {
    generationRef.current += 1;

    for (const source of playbackRef.current?.sources ?? []) {
      source.stop();
    }

    playbackRef.current = null;
  }

  function stop() {
    stopSources();
    setState(null);
  }

  function progress() {
    const playback = playbackRef.current;
    const context = audioRef.current?.context;

    if (!playback || !context || playback.duration === 0) {
      return 0;
    }

    const elapsed = context.currentTime - playback.startTime;

    return Math.min(1, Math.max(0, elapsed / playback.duration));
  }

  async function play(key: string, urls: string[]) {
    stopSources();

    audioRef.current ??= new LobbyAudio(volume.volume);

    const audio = audioRef.current;
    const generation = generationRef.current;

    audio.resume();

    setState({
      key,
      loading: true,
    });

    try {
      const buffers = await Promise.all(
        urls.map((url) => loadAudio(audio.context, url)),
      );

      if (generation !== generationRef.current) {
        return;
      }

      const id = waveformKey(urls);

      if (!waveforms[id]) {
        const levels = waveformLevels(buffers, WAVEFORM_POINTS);

        setWaveforms((known) => ({
          ...known,
          [id]: levels,
        }));
      }

      const { playback, ended } = schedule(audio, buffers);

      playbackRef.current = playback;

      setState({
        key,
        loading: false,
      });

      await ended;
    } finally {
      if (generation === generationRef.current) {
        playbackRef.current = null;
        setState(null);
      }
    }
  }

  return {
    playingKey: state?.key ?? null,
    loading: state?.loading ?? false,
    play,
    stop,
    progress,
    waveforms,
    volume,
  };
}
