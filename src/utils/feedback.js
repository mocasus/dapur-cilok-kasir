import { getNativeAppInfo, isNativeAndroid, nativeVibrate } from './nativePrint';

let audioCtx = null;

function getAudioCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, startOffset, duration, gainPeak = 0.08, type = 'sine') {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore Web Audio restrictions
  }
}

export function vibrateLight(ms = 22) {
  if (isNativeAndroid()) {
    nativeVibrate(ms).catch(() => {});
    return;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore
  }
}

export function feedbackAdd(enabled = true) {
  if (!enabled) return;
  playTone(740, 0, 0.075, 0.045, 'triangle');
  vibrateLight(18);
}

export function feedbackPaySuccess(enabled = true) {
  if (!enabled) return;
  // Crisp cash-register two-note chime
  playTone(659.25, 0, 0.14, 0.075, 'triangle');
  playTone(987.77, 0.09, 0.24, 0.085, 'triangle');
  vibrateLight(45);
}

export function feedbackError(enabled = true) {
  if (!enabled) return;
  playTone(220, 0, 0.16, 0.06, 'sawtooth');
  vibrateLight(90);
}

export async function getCurrentAppVersion() {
  if (isNativeAndroid()) {
    const info = await getNativeAppInfo();
    if (info) return info;
  }
  return null;
}
