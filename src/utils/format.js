import { SPICY_DEFAULT_CATS, SPICY_DEFAULT_IDS } from '../data/defaults';

export const fmtNum = (n) => new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0));
export const fmtRp = (n) => 'Rp ' + fmtNum(n);
export const padNo = (n) => String(Math.max(0, Number(n) || 0)).padStart(3, '0');

export const uid = (prefix = 'id') =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const dayKey = (ts = Date.now()) => {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const timeOf = (ts) =>
  new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':');

export const dateReceipt = (d) =>
  new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const dateLong = (d) =>
  new Date(d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const dateShort = (d) =>
  new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

export function asciiText(s) {
  let out = String(s == null ? '' : s);
  try {
    out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  } catch {
    // ignore environments without normalize
  }
  return out
    .replace(/×/g, 'x')
    .replace(/[—–−]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\x20-\x7E\n]/g, '?');
}

export function wrapText(text, width) {
  const w = Math.max(4, Math.floor(width));
  const words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let cur = '';
  for (const word of words) {
    let chunk = word;
    while (chunk.length > w) {
      if (cur) {
        lines.push(cur);
        cur = '';
      }
      lines.push(chunk.slice(0, w));
      chunk = chunk.slice(w);
    }
    if (!cur) cur = chunk;
    else if (cur.length + 1 + chunk.length <= w) cur += ' ' + chunk;
    else {
      lines.push(cur);
      cur = chunk;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function isProductCustomizable(product) {
  if (!product) return false;
  if (typeof product.customizable === 'boolean') return product.customizable;
  if (SPICY_DEFAULT_CATS.includes(product.cat)) return true;
  if (SPICY_DEFAULT_IDS.has(product.id)) return true;
  return /level|pedas|wonton|seblak|mie\b|njedir/i.test(product.name || '');
}

export function isMieProduct(product) {
  return !!product && (product.cat === 'Mie' || /\bmie\b/i.test(product.name || ''));
}

export function getToppingTotal(toppings = []) {
  return toppings.reduce((sum, t) => sum + (Number(t.price) || 0), 0);
}

export function buildVariantSignature({ productId, level, flavor, toppings = [], note = '' }) {
  const lvl = level === null || level === undefined ? '' : String(level);
  const flv = flavor || '';
  const tops = [...toppings]
    .map((t) => `${t.id || t.name}:${t.price}`)
    .sort()
    .join(',');
  const cleanNote = String(note || '').trim().toLowerCase();
  return `${productId}|L:${lvl}|F:${flv}|T:${tops}|N:${cleanNote}`;
}

export function formatOrderNote({ level, flavor, toppings = [], note = '' }) {
  const parts = [];
  if (level !== null && level !== undefined) parts.push(`Level ${level}`);
  if (flavor) parts.push(`Rasa ${flavor}`);
  if (toppings.length) {
    parts.push('+ ' + toppings.map((t) => t.name).join(', '));
  }
  const cleanNote = String(note || '').trim();
  if (cleanNote) parts.push(cleanNote);
  return parts.join(' · ');
}

export function getOrderTypeLabel(orderType) {
  return orderType === 'takeaway' ? 'Bungkus' : 'Makan di tempat';
}

export function quickAmounts(total) {
  const t = Math.max(0, Math.round(total));
  const set = new Set([t]);
  const r5 = Math.ceil(t / 5000) * 5000;
  if (r5 > t && r5 <= 999999999) set.add(r5);
  const r10 = Math.ceil(t / 10000) * 10000;
  if (r10 > t && r10 <= 999999999) set.add(r10);
  const r50 = (Math.floor(t / 50000) + 1) * 50000;
  if (r50 > t && r50 <= 999999999) set.add(r50);
  const r100 = (Math.floor(t / 100000) + 1) * 100000;
  if (r100 > t && r100 <= 999999999) set.add(r100);
  return [...set].sort((a, b) => a - b).slice(0, 4);
}
