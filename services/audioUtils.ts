
export function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  const chunkSize = 0x8000;
  for (let i = 0; i < len; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, len));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const bytes = decode(base64);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768.0;
  }
  return out;
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const byteOffset = data.byteOffset;
  const byteLength = data.byteLength - (data.byteLength % 2);
  const frameCount = Math.floor(byteLength / (2 * numChannels));
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  const view = new DataView(data.buffer, byteOffset, byteLength);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      const sampleOffset = (i * numChannels + channel) * 2;
      channelData[i] = view.getInt16(sampleOffset, true) / 32768.0;
    }
  }
  return buffer;
}

export function createBlob(data: Float32Array, sampleRate = 16000): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    const clamped = Math.max(-1, Math.min(1, data[i]));
    int16[i] = clamped < 0 ? clamped * 32768 : clamped * 32767;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: `audio/pcm;rate=${sampleRate}`,
  };
}

/**
 * Downsamples arbitrary hardware AudioContext sample rate (e.g. 44.1kHz, 48kHz, 96kHz)
 * to 16kHz Int16 PCM base64 using linear interpolation and safe clipping, returning RMS level.
 */
export function downsampleFloat32ToInt16Base64(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): { data: string; mimeType: string; rms: number } {
  if (!input || input.length === 0) {
    return { data: '', mimeType: `audio/pcm;rate=${targetSampleRate}`, rms: 0 };
  }

  let samples = input;
  if (inputSampleRate > 0 && Math.abs(inputSampleRate - targetSampleRate) > 100) {
    const ratio = inputSampleRate / targetSampleRate;
    const newLength = Math.max(1, Math.floor(input.length / ratio));
    const resampled = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const srcPos = i * ratio;
      const idx0 = Math.floor(srcPos);
      const idx1 = Math.min(input.length - 1, idx0 + 1);
      const frac = srcPos - idx0;
      resampled[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
    }
    samples = resampled;
  }

  const int16 = new Int16Array(samples.length);
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    sumSq += clamped * clamped;
    int16[i] = clamped < 0 ? clamped * 32768 : clamped * 32767;
  }

  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: `audio/pcm;rate=${targetSampleRate}`,
    rms: Math.sqrt(sumSq / samples.length),
  };
}

