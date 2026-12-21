import { DEFAULT_STORE } from '../data/defaults';
import { isNativeAndroid, speakQueueNative } from './nativePrint';

export function formatCallMessage({ no, customerName = '', template = '' }) {
  const cleanTpl = String(template || DEFAULT_STORE.ttsTemplate).trim();
  const numSpoken = String(Math.max(0, Number(no) || 0));
  const cleanName = String(customerName || '').trim();

  let msg = cleanTpl.replace(/\{no\}/gi, numSpoken);
  if (cleanName) {
    msg = msg.replace(/\{nama\}/gi, cleanName);
  } else {
    msg = msg
      .replace(/,?\s*atas nama\s*\{nama\}\s*,?/gi, ', ')
      .replace(/\{nama\}/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/,\s*,/g, ', ')
      .trim();
  }
  return msg;
}

function playWebChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [
      { f: 1318.51, t: 0, d: 0.22 },
      { f: 1046.5, t: 0.25, d: 0.34 }
    ];
    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime + t);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + d + 0.03);
    });
  } catch {
    // ignore Web Audio blocks
  }
}

export async function announceQueueOrder({ no, customerName = '', store = {} }) {
  const text = formatCallMessage({
    no,
    customerName,
    template: store.ttsTemplate || DEFAULT_STORE.ttsTemplate
  });
  const rate = Math.max(0.6, Math.min(1.4, Number(store.ttsRate) || 0.92));
  const boostVolume = store.ttsBoostVolume !== false;

  if (isNativeAndroid()) {
    return speakQueueNative({ text, rate, boostVolume, chime: true });
  }

  playWebChime();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    setTimeout(() => {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'id-ID';
        utter.rate = rate;
        utter.volume = 1;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore browser speech errors
      }
    }, 450);
  }
  return { ok: true, web: true };
}

export function formatElapsedTimer(startedAtMs, nowMs = Date.now()) {
  const sec = Math.max(0, Math.floor((nowMs - (Number(startedAtMs) || nowMs)) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getTimerTone(startedAtMs, nowMs, warnMin = 10, dangerMin = 15) {
  const mins = Math.max(0, (nowMs - (Number(startedAtMs) || nowMs)) / 60000);
  if (mins >= (Number(dangerMin) || 15)) return 'danger';
  if (mins >= (Number(warnMin) || 10)) return 'warn';
  return 'ok';
}
