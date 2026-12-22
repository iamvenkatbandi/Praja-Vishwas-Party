/* Sound work for the Video studio: trims and levels each line, and lays the lines on one track. */

export const RATE = 48000;

/** Reads any audio the browser can play and returns clean mono speech: no silence at the ends, even loudness. */
export async function cleanSpeech(blob: Blob): Promise<Float32Array<ArrayBuffer>> {
  const ctx = new OfflineAudioContext(1, 1, RATE);
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const x = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) x[i] += d[i] / buf.numberOfChannels;
  }
  // Loudness of each 10 ms piece; speech is whatever is near the loud parts.
  const hop = RATE / 100;
  const rms: number[] = [];
  for (let i = 0; i + hop <= x.length; i += hop) {
    let e = 0;
    for (let j = i; j < i + hop; j++) e += x[j] * x[j];
    rms.push(Math.sqrt(e / hop));
  }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.9)] || 0;
  if (loud < 0.0005) throw new Error("There is no speech in this recording.");
  const speaking = (v: number) => v > loud * 0.06;
  const first = Math.max(0, rms.findIndex(speaking) - 5);
  const last = Math.min(rms.length, rms.findLastIndex(speaking) + 12);
  const y = x.slice(first * hop, last * hop);
  let energy = 0;
  let count = 0;
  for (let k = first; k < last; k++) {
    if (rms[k] < loud * 0.25) continue;
    energy += rms[k] * rms[k];
    count++;
  }
  const gain = 0.13 / Math.sqrt(energy / Math.max(1, count));
  const fade = Math.min(hop, y.length >> 1);
  for (let i = 0; i < y.length; i++) {
    const v = y[i] * gain;
    // Soft limit, so a loud word does not crackle.
    y[i] = Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.25 * Math.tanh((Math.abs(v) - 0.7) / 0.25));
    if (i < fade) y[i] *= i / fade;
    if (i >= y.length - fade) y[i] *= (y.length - 1 - i) / fade;
  }
  return y;
}

/** A WAV file from mono sound. */
export function wav(x: Float32Array, rate = RATE): Blob {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2));
  const text = (at: number, t: string) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + x.length * 2, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([v.buffer], { type: "audio/wav" });
}

/** All lines on one stereo track, each at its start time (seconds). */
export function mixTrack(parts: { at: number; sound: Float32Array }[], seconds: number): AudioBuffer {
  const out = new AudioBuffer({ length: Math.ceil(seconds * RATE), numberOfChannels: 2, sampleRate: RATE });
  const mono = new Float32Array(out.length);
  for (const p of parts) mono.set(p.sound.subarray(0, Math.max(0, out.length - Math.round(p.at * RATE))), Math.round(p.at * RATE));
  out.copyToChannel(mono, 0);
  out.copyToChannel(mono, 1);
  return out;
}
