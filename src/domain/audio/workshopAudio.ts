export type WorkshopCueId =
  | 'VACUUM_SEAL'
  | 'RELAY_CLUNK'
  | 'H2_ALARM'
  | 'PASS_CHIME'
  | 'ESTOP_TRIP';

interface WebAudioWindowLike {
  AudioContext?: new () => AudioContext;
  webkitAudioContext?: new () => AudioContext;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as WebAudioWindowLike;
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Narrates FORGE-01 instructor guidance via Web Speech API when available and unmuted.
 * Safely no-ops in Node / Vitest / unsupported browsers.
 */
export function speakForgeGuidance(text: string, muted = false): boolean {
  if (muted || !text.trim()) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  if (typeof SpeechSynthesisUtterance === 'undefined') return false;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.04;
    utterance.pitch = 1.0;
    utterance.volume = 0.85;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopForgeGuidance(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

function scheduleTone(
  ctx: AudioContext,
  freqHz: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

/**
 * Synthesizes subtle workshop sound feedback using Web Audio API (no external audio assets).
 * Safely no-ops in Node / Vitest or when muted.
 */
export function playWorkshopCue(cue: WorkshopCueId, muted = false): boolean {
  if (muted) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    switch (cue) {
      case 'VACUUM_SEAL':
        scheduleTone(ctx, 140, 0, 0.14, 'triangle', 0.08);
        scheduleTone(ctx, 210, 0.07, 0.12, 'sine', 0.06);
        return true;
      case 'RELAY_CLUNK':
        scheduleTone(ctx, 110, 0, 0.045, 'square', 0.07);
        scheduleTone(ctx, 320, 0.02, 0.05, 'triangle', 0.05);
        return true;
      case 'H2_ALARM':
        scheduleTone(ctx, 880, 0, 0.11, 'sawtooth', 0.07);
        scheduleTone(ctx, 880, 0.14, 0.11, 'sawtooth', 0.07);
        return true;
      case 'ESTOP_TRIP':
        scheduleTone(ctx, 240, 0, 0.09, 'sawtooth', 0.09);
        scheduleTone(ctx, 130, 0.08, 0.16, 'square', 0.08);
        return true;
      case 'PASS_CHIME':
        scheduleTone(ctx, 523.25, 0, 0.12, 'sine', 0.07);
        scheduleTone(ctx, 659.25, 0.09, 0.14, 'sine', 0.07);
        scheduleTone(ctx, 783.99, 0.18, 0.22, 'sine', 0.08);
        return true;
      default:
        return false;
    }
  } catch {
    return false;
  }
}
