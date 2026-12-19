const MIN_LEVEL = 0.04;

function bucketPeaks(buffer: AudioBuffer, start: number, end: number) {
  let peak = 0;

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);

    for (let i = start; i < end; i++) {
      const value = Math.abs(data[i]);

      if (value > peak) {
        peak = value;
      }
    }
  }

  return peak;
}

export function waveformLevels(buffers: AudioBuffer[], count: number) {
  const total = buffers.reduce((sum, buffer) => sum + buffer.duration, 0);

  if (total === 0) {
    return [];
  }

  const levels: number[] = [];

  for (let point = 0; point < count; point++) {
    const from = (point / count) * total;
    const to = ((point + 1) / count) * total;

    let offset = 0;
    let peak = 0;

    for (const buffer of buffers) {
      const start = Math.max(from, offset) - offset;
      const end = Math.min(to, offset + buffer.duration) - offset;

      if (end > start) {
        peak = Math.max(
          peak,
          bucketPeaks(
            buffer,
            Math.floor(start * buffer.sampleRate),
            Math.ceil(end * buffer.sampleRate),
          ),
        );
      }

      offset += buffer.duration;
    }

    levels.push(peak);
  }

  const loudest = Math.max(...levels);

  return levels.map((level) =>
    Math.max(MIN_LEVEL, loudest > 0 ? level / loudest : 0),
  );
}

export function waveformPath(levels: number[]) {
  const top = levels.map((level, idx) => `${idx},${(1 - level).toFixed(3)}`);

  const bottom = levels
    .map((level, idx) => `${idx},${(1 + level).toFixed(3)}`)
    .reverse();

  return `M${top.join("L")}L${bottom.join("L")}Z`;
}
