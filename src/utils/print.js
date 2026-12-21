import { PAPER_COLS, PAPERS } from '../data/defaults';
import { asciiText, dateReceipt, fmtNum, fmtRp, getOrderTypeLabel, padNo, timeOf, wrapText } from './format';

const BT_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2'
];

const BT_PREF_CHARS = [
  '00002af1-0000-1000-8000-00805f9b34fb',
  '0000ff02-0000-1000-8000-00805f9b34fb',
  '0000ffe1-0000-1000-8000-00805f9b34fb',
  '0000fff2-0000-1000-8000-00805f9b34fb',
  '0000ae01-0000-1000-8000-00805f9b34fb',
  '49535343-8841-43f4-a8d4-ecbe34729bb3',
  '6e400002-b5a3-f393-e0a9-e50e24dcca9e'
];

let btDevice = null;
let btChar = null;
let btName = '';
const btHooked = new WeakSet();
const statusListeners = new Set();

function notifyBt() {
  const info = getBtInfo();
  statusListeners.forEach((fn) => fn(info));
}

export function subscribeBt(fn) {
  statusListeners.add(fn);
  fn(getBtInfo());
  return () => statusListeners.delete(fn);
}

export function btSupported() {
  return (
    typeof navigator !== 'undefined' &&
    'bluetooth' in navigator &&
    !!navigator.bluetooth &&
    typeof navigator.bluetooth.requestDevice === 'function'
  );
}

export function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isHuaweiDevice() {
  if (typeof navigator === 'undefined') return false;
  return /Huawei|HarmonyOS|OpenHarmony|HMSCore|HONOR|HiBrowser/i.test(navigator.userAgent || '');
}

export function rawbtSupported() {
  if (typeof navigator === 'undefined' || isIOSDevice()) return false;
  const ua = navigator.userAgent || '';
  const platform = navigator.userAgentData?.platform || '';
  return /Android|HarmonyOS|OpenHarmony|Huawei|HMSCore|HONOR|Linux/i.test(ua) || /Android/i.test(platform);
}

export function getBrowserHint() {
  if (typeof navigator === 'undefined') return 'Browser tidak diketahui';
  const ua = navigator.userAgent || '';
  if (/HiBrowser|HuaweiBrowser/i.test(ua)) return 'Huawei Browser';
  if (/Edg\//i.test(ua)) return 'Microsoft Edge';
  if (/Chrome\//i.test(ua) && !/OPR|SamsungBrowser|HiBrowser|HuaweiBrowser/i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) return 'Safari';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  return 'Browser ini';
}

export function btConnected() {
  return !!(btChar && btDevice && btDevice.gatt && btDevice.gatt.connected);
}

export function getBtInfo() {
  return {
    supported: btSupported(),
    connected: btConnected(),
    name: btName,
    huawei: isHuaweiDevice(),
    ios: isIOSDevice(),
    browserName: getBrowserHint()
  };
}

export async function btConnect() {
  if (!btSupported()) {
    throw new Error(`${getBrowserHint()} belum mendukung Web Bluetooth. Buka di Google Chrome/Edge atau pakai Dialog cetak browser.`);
  }
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BT_SERVICES
  });
  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();
  const chars = [];
  for (const svc of services) {
    try {
      const list = await svc.getCharacteristics();
      list.forEach((ch) => chars.push(ch));
    } catch {
      // skip unreadable services
    }
  }
  let chosen = chars.find((ch) => BT_PREF_CHARS.includes(String(ch.uuid).toLowerCase()));
  if (!chosen) {
    chosen = chars.find((ch) => ch.properties && (ch.properties.write || ch.properties.writeWithoutResponse));
  }
  if (!chosen) {
    throw new Error('Printer tidak punya jalur tulis, coba RawBT atau dialog cetak browser.');
  }
  btDevice = device;
  btChar = chosen;
  btName = device.name || 'Printer Bluetooth';
  if (!btHooked.has(device)) {
    btHooked.add(device);
    device.addEventListener('gattserverdisconnected', () => {
      if (btDevice === device) {
        btChar = null;
        notifyBt();
      }
    });
  }
  notifyBt();
  return btName;
}

async function btSend(bytes) {
  if (!btChar) throw new Error('Printer belum terhubung');
  const ch = btChar;
  for (let i = 0; i < bytes.length; i += 20) {
    const chunk = bytes.slice(i, i + 20);
    if (ch.properties && ch.properties.writeWithoutResponse && typeof ch.writeValueWithoutResponse === 'function') {
      await ch.writeValueWithoutResponse(chunk);
    } else if (typeof ch.writeValue === 'function') {
      await ch.writeValue(chunk);
    } else if (typeof ch.writeValueWithoutResponse === 'function') {
      await ch.writeValueWithoutResponse(chunk);
    } else {
      throw new Error('Karakteristik printer tidak bisa ditulis');
    }
    await new Promise((resolve) => setTimeout(resolve, 18));
  }
}

/* Convert logo image to monochrome ESC/POS GS v 0 raster bytes */
const logoCache = new Map();

export function loadLogoEscposBytes(paper = '58') {
  const safePaper = PAPERS.includes(paper) ? paper : '58';
  const targetWidth = safePaper === '58' ? 192 : 256; // multiple of 8
  if (logoCache.has(targetWidth)) {
    return Promise.resolve(logoCache.get(targetWidth));
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = targetWidth / img.width;
        const w = targetWidth;
        const h = Math.max(8, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        // Build grayscale luminance buffer + slight brightness lift so red/orange logo doesn't crush to solid black
        const gray = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
          const idx = i * 4;
          const a = data[idx + 3] / 255;
          const r = data[idx] * a + 255 * (1 - a);
          const g = data[idx + 1] * a + 255 * (1 - a);
          const bl = data[idx + 2] * a + 255 * (1 - a);
          // Slight gamma lift keeps cilok bowl & flames readable on monochrome thermal paper
          const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
          gray[i] = Math.min(255, Math.pow(lum / 255, 0.72) * 255);
        }
        // Floyd-Steinberg dithering to crisp 1-bit monochrome
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const p = y * w + x;
            const old = gray[p];
            const val = old < 165 ? 0 : 255;
            const err = old - val;
            gray[p] = val;
            if (x + 1 < w) gray[p + 1] += (err * 7) / 16;
            if (y + 1 < h) {
              if (x > 0) gray[p + w - 1] += (err * 3) / 16;
              gray[p + w] += (err * 5) / 16;
              if (x + 1 < w) gray[p + w + 1] += (err * 1) / 16;
            }
          }
        }
        const widthBytes = w / 8;
        const out = [0x1d, 0x76, 0x30, 0x00, widthBytes & 0xff, (widthBytes >> 8) & 0xff, h & 0xff, (h >> 8) & 0xff];
        for (let y = 0; y < h; y++) {
          for (let xb = 0; xb < widthBytes; xb++) {
            let b = 0;
            for (let bit = 0; bit < 8; bit++) {
              const x = xb * 8 + bit;
              if (gray[y * w + x] < 128) b |= 1 << (7 - bit);
            }
            out.push(b);
          }
        }
        const arr = new Uint8Array(out);
        logoCache.set(targetWidth, arr);
        resolve(arr);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/assets/logo-dapur-cilok.webp';
  });
}

function createWriter(cols) {
  const bytes = [];
  const push = (arr) => {
    for (let i = 0; i < arr.length; i++) bytes.push(arr[i] & 0xff);
  };
  const text = (s) => {
    const enc = new TextEncoder().encode(asciiText(s));
    for (let i = 0; i < enc.length; i++) bytes.push(enc[i]);
  };
  const line = (s) => {
    text(s == null ? '' : s);
    bytes.push(10);
  };
  const rule = (ch = '-') => line(String(ch).repeat(cols));
  const center = (s) => {
    const ls = wrapText(asciiText(s), cols);
    for (let i = 0; i < ls.length; i++) line(ls[i]);
  };
  const row = (left, right) => {
    const r = String(right == null ? '' : right);
    const maxLeft = Math.max(1, cols - r.length - 1);
    const ls = wrapText(asciiText(left), maxLeft);
    for (let i = 0; i < ls.length; i++) {
      if (i < ls.length - 1) line(ls[i]);
      else line(ls[i] + ' '.repeat(Math.max(1, cols - ls[i].length - r.length)) + r);
    }
  };
  const printQr = (data) => {
    const enc = new TextEncoder().encode(String(data));
    const len = enc.length + 3;
    push([0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]);
    push([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, cols >= 48 ? 8 : 6]);
    push([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]);
    push([0x1d, 0x28, 0x6b, len & 0xff, (len >> 8) & 0xff, 0x31, 0x50, 0x30]);
    for (let i = 0; i < enc.length; i++) bytes.push(enc[i]);
    push([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]);
  };
  return { bytes, push, line, rule, center, row, printQr };
}

export function escposCustomerBytes(txn, paper = '58', logoBytes = null) {
  const safePaper = PAPERS.includes(paper) ? paper : '58';
  const cols = PAPER_COLS[safePaper] || 32;
  const w = createWriter(cols);
  const itemCount = txn.items.reduce((s, i) => s + i.qty, 0);

  w.push([0x1b, 0x40]);
  w.push([0x1b, 0x61, 1]);
  if (logoBytes && logoBytes.length > 0 && txn.store?.showLogoInReceipt !== false) {
    w.push(logoBytes);
    w.bytes.push(10);
  } else {
    w.push([0x1d, 0x21, 0x11, 0x1b, 0x45, 1]);
    w.line((txn.store?.name || 'Dapur Cilok').toUpperCase().slice(0, Math.max(8, Math.floor(cols / 2))));
    w.push([0x1d, 0x21, 0x00, 0x1b, 0x45, 0]);
  }
  if (txn.store?.addr) w.center(txn.store.addr);
  if (txn.store?.phone) w.line('Telp. ' + txn.store.phone);
  w.push([0x1b, 0x61, 0]);
  w.rule('-');
  w.row('Antrian #' + padNo(txn.no), timeOf(txn.at));
  w.row(dateReceipt(txn.at), txn.method || 'Tunai');
  w.row('Tipe', getOrderTypeLabel(txn.orderType));
  if (txn.customerName) w.row('Pemesan', txn.customerName);
  if (txn.cashier) w.row('Kasir', txn.cashier);
  if (txn.voided) {
    w.rule('*');
    w.push([0x1b, 0x61, 1, 0x1b, 0x45, 1]);
    w.line('TRANSAKSI DIBATALKAN (VOID)');
    w.push([0x1b, 0x45, 0, 0x1b, 0x61, 0]);
    if (txn.voidReason) w.center('Alasan: ' + txn.voidReason);
  }
  w.rule('-');
  txn.items.forEach((it) => {
    const unitTotal = (Number(it.unitPrice ?? it.price) || 0) * it.qty;
    w.row(`${it.qty}x ${it.name}`, fmtNum(unitTotal));
    if (it.qty > 1) w.line(`   ${fmtNum(it.unitPrice ?? it.price)} x ${it.qty}`);
    if (it.note) {
      wrapText(asciiText('Catatan: ' + it.note), cols - 3).forEach((ln) => w.line('   ' + ln));
    }
  });
  w.rule('-');
  w.row(`Subtotal (${itemCount} item)`, fmtNum(txn.subtotal));
  if (txn.discount > 0) w.row('Diskon', '-' + fmtNum(txn.discount));
  w.rule('=');
  w.push([0x1b, 0x45, 1, 0x1d, 0x21, 0x01]);
  w.row('TOTAL', fmtRp(txn.total));
  w.push([0x1d, 0x21, 0x00, 0x1b, 0x45, 0]);
  w.rule('=');
  w.row(txn.method === 'QRIS' ? 'QRIS' : 'Tunai', fmtNum(txn.cash));
  w.row('Kembali', txn.method === 'QRIS' ? '-' : fmtNum(txn.change));
  w.bytes.push(10);
  w.rule('-');
  w.push([0x1b, 0x61, 1]);
  if (txn.store?.footer) w.center(txn.store.footer);
  if (txn.wifiText) w.center(txn.wifiText);
  if (txn.qrText) {
    w.bytes.push(10);
    w.printQr(txn.qrText);
    w.bytes.push(10);
    if (txn.qrCaption) w.center(txn.qrCaption);
  }
  w.push([0x1b, 0x61, 0, 0x1b, 0x64, 4, 0x1d, 0x56, 0x42, 0x00]);
  return new Uint8Array(w.bytes);
}

export function escposKitchenBytes(txn, paper = '58') {
  const safePaper = PAPERS.includes(paper) ? paper : '58';
  const cols = PAPER_COLS[safePaper] || 32;
  const w = createWriter(cols);

  w.push([0x1b, 0x40]);
  w.push([0x1b, 0x61, 1, 0x1b, 0x45, 1]);
  w.line('*** DAPUR ***');
  w.push([0x1d, 0x21, 0x11]);
  w.line('#' + padNo(txn.no || 0));
  w.push([0x1d, 0x21, 0x00]);
  w.line(getOrderTypeLabel(txn.orderType).toUpperCase());
  if (txn.customerName) w.line(txn.customerName.toUpperCase());
  w.push([0x1b, 0x45, 0, 0x1b, 0x61, 0]);
  w.rule('=');
  w.row(dateReceipt(txn.at || Date.now()), timeOf(txn.at || Date.now()));
  if (txn.cashier) w.row('Kasir', txn.cashier);
  w.rule('-');
  txn.items.forEach((it) => {
    w.push([0x1b, 0x45, 1, 0x1d, 0x21, 0x01]);
    wrapText(asciiText(`${it.qty}x ${it.name}`), cols).forEach((ln) => w.line(ln));
    w.push([0x1d, 0x21, 0x00, 0x1b, 0x45, 0]);
    if (it.note) {
      wrapText(asciiText('  > ' + it.note), cols).forEach((ln) => w.line(ln));
    }
    w.bytes.push(10);
  });
  w.rule('=');
  const totalQty = txn.items.reduce((s, i) => s + i.qty, 0);
  w.line(`Total item: ${totalQty}`);
  w.push([0x1b, 0x64, 4, 0x1d, 0x56, 0x42, 0x00]);
  return new Uint8Array(w.bytes);
}

export function escposTestPrintBytes(store = {}, paper = '58') {
  const safePaper = PAPERS.includes(paper) ? paper : '58';
  const cols = PAPER_COLS[safePaper] || 32;
  const w = createWriter(cols);
  const now = Date.now();

  w.push([0x1b, 0x40]);
  w.push([0x1b, 0x61, 1, 0x1b, 0x45, 1]);
  w.line('TEST PRINT OK');
  w.push([0x1b, 0x45, 0]);
  w.line((store.name || 'Dapur Cilok').toUpperCase());
  w.push([0x1b, 0x61, 0]);
  w.rule('=');
  w.row('Tanggal', dateReceipt(now));
  w.row('Jam', timeOf(now));
  w.row('Kertas', safePaper === 'a4' ? 'A4' : `${safePaper}mm (${cols} col)`);
  w.row('Auto-Print', store.autoPrintMode || 'both');
  w.rule('-');
  w.center('Koneksi printer thermal siap');
  w.center('dipakai untuk Kasir Dapur Cilok');
  w.rule('=');
  w.push([0x1b, 0x64, 4, 0x1d, 0x56, 0x42, 0x00]);
  return new Uint8Array(w.bytes);
}

export function escposShiftReportBytes(report, store = {}, paper = '58') {
  const safePaper = PAPERS.includes(paper) ? paper : '58';
  const cols = PAPER_COLS[safePaper] || 32;
  const w = createWriter(cols);
  const now = report.closedAt || Date.now();

  w.push([0x1b, 0x40]);
  w.push([0x1b, 0x61, 1, 0x1b, 0x45, 1]);
  w.line('*** Z-REPORT / REKAP KAS ***');
  w.line((store.name || 'Dapur Cilok').toUpperCase());
  w.push([0x1b, 0x45, 0, 0x1b, 0x61, 0]);
  w.rule('=');
  w.row('Status', report.status === 'closed' ? 'TUTUP SHIFT' : 'SEMENTARA');
  w.row('Tanggal', dateReceipt(report.openedAt || now));
  w.row('Buka', `${timeOf(report.openedAt || now)} (${report.openedBy || '-'})`);
  if (report.closedAt) {
    w.row('Tutup', `${timeOf(report.closedAt)} (${report.closedBy || '-'})`);
  }
  w.rule('-');
  w.row('Modal Awal', fmtRp(report.openingCash || 0));
  w.row('Penjualan Tunai', fmtRp(report.salesTunai || 0));
  w.row('Penjualan QRIS', fmtRp(report.salesQris || 0));
  w.push([0x1b, 0x45, 1]);
  w.row('Total Omzet', fmtRp(report.salesTotal || 0));
  w.push([0x1b, 0x45, 0]);
  w.row('Trx Aktif / Void', `${report.txnCount || 0} / ${report.voidCount || 0}`);
  w.rule('-');
  w.row('Kas Keluar', '-' + fmtRp(report.cashOutTotal || 0));
  if (Array.isArray(report.movements) && report.movements.length > 0) {
    report.movements.forEach((cm) => {
      const sign = cm.type === 'in' ? '+' : '-';
      const label = `${cm.category || 'Lainnya'}${cm.note ? ': ' + cm.note : ''}`;
      w.row(`  ${label}`, `${sign}${fmtNum(cm.amount || 0)}`);
    });
  }
  w.rule('=');
  w.push([0x1b, 0x45, 1]);
  w.row('Est. Uang Laci', fmtRp(report.expectedCash || 0));
  w.push([0x1b, 0x45, 0]);
  if (report.actualCash !== null && report.actualCash !== undefined) {
    w.row('Uang Fisik', fmtRp(report.actualCash));
    const diff = Number(report.diffCash ?? (report.actualCash - (report.expectedCash || 0)));
    const diffTxt = diff === 0 ? 'PAS (Rp 0)' : diff > 0 ? `+${fmtRp(diff)}` : `-${fmtRp(-diff)}`;
    w.push([0x1b, 0x45, 1]);
    w.row('Selisih', diffTxt);
    w.push([0x1b, 0x45, 0]);
  }
  if (report.note) {
    w.rule('-');
    wrapText(asciiText('Catatan: ' + report.note), cols).forEach((ln) => w.line(ln));
  }
  w.rule('-');
  w.push([0x1b, 0x61, 1]);
  w.line(`Dicetak: ${dateReceipt(Date.now())} ${timeOf(Date.now())}`);
  w.push([0x1b, 0x61, 0, 0x1b, 0x64, 4, 0x1d, 0x56, 0x42, 0x00]);
  return new Uint8Array(w.bytes);
}

export function formatPlainShiftText(report, store = {}) {
  const lines = [];
  lines.push(`=== REKAP SHIFT / Z-REPORT ===`);
  lines.push((store.name || 'Dapur Cilok').toUpperCase());
  lines.push(`Status: ${report.status === 'closed' ? 'TUTUP SHIFT' : 'SEMENTARA'}`);
  lines.push(`Tanggal: ${dateReceipt(report.openedAt || Date.now())}`);
  lines.push(`Buka: ${timeOf(report.openedAt || Date.now())} (${report.openedBy || '-'})`);
  if (report.closedAt) lines.push(`Tutup: ${timeOf(report.closedAt)} (${report.closedBy || '-'})`);
  lines.push('-------------------');
  lines.push(`Modal Awal: ${fmtRp(report.openingCash || 0)}`);
  lines.push(`Penjualan Tunai: ${fmtRp(report.salesTunai || 0)}`);
  lines.push(`Penjualan QRIS: ${fmtRp(report.salesQris || 0)}`);
  lines.push(`Total Omzet: ${fmtRp(report.salesTotal || 0)}`);
  lines.push(`Transaksi: ${report.txnCount || 0} aktif, ${report.voidCount || 0} void`);
  lines.push(`Kas Keluar: -${fmtRp(report.cashOutTotal || 0)}`);
  if (Array.isArray(report.movements) && report.movements.length > 0) {
    report.movements.forEach((cm) => {
      const sign = cm.type === 'in' ? '+' : '-';
      lines.push(`  • ${cm.category}${cm.note ? ` (${cm.note})` : ''}: ${sign}${fmtRp(cm.amount || 0)}`);
    });
  }
  lines.push('-------------------');
  lines.push(`Estimasi Uang Laci: ${fmtRp(report.expectedCash || 0)}`);
  if (report.actualCash !== null && report.actualCash !== undefined) {
    const diff = Number(report.diffCash ?? (report.actualCash - (report.expectedCash || 0)));
    const diffTxt = diff === 0 ? 'PAS' : diff > 0 ? `+${fmtRp(diff)}` : `-${fmtRp(-diff)}`;
    lines.push(`Uang Fisik: ${fmtRp(report.actualCash)}`);
    lines.push(`Selisih: ${diffTxt}`);
  }
  if (report.note) lines.push(`Catatan: ${report.note}`);
  return lines.join('\n');
}

export function concatBytes(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

export async function buildEscposPayloadAsync(txn, mode = 'customer', paper = '58') {
  const needLogo = (mode === 'customer' || mode === 'both') && txn.store?.showLogoInReceipt !== false;
  const logoBytes = needLogo ? await loadLogoEscposBytes(paper) : null;
  if (mode === 'kitchen') return escposKitchenBytes(txn, paper);
  if (mode === 'both') return concatBytes(escposCustomerBytes(txn, paper, logoBytes), escposKitchenBytes(txn, paper));
  return escposCustomerBytes(txn, paper, logoBytes);
}

export function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function formatPlainReceiptText(txn, mode = 'customer') {
  if (!txn) return '';
  const lines = [];
  if (mode === 'kitchen') {
    lines.push('=== STRUK DAPUR ===');
    lines.push(`ANTRIAN #${padNo(txn.no || 0)} · ${getOrderTypeLabel(txn.orderType).toUpperCase()}`);
    if (txn.customerName) lines.push(`Pemesan: ${txn.customerName}`);
    lines.push(`${dateReceipt(txn.at || Date.now())} ${timeOf(txn.at || Date.now())}`);
    lines.push('-------------------');
    txn.items.forEach((it) => {
      lines.push(`${it.qty}x ${it.name}`);
      if (it.note) lines.push(`  > ${it.note}`);
    });
    lines.push('-------------------');
    lines.push(`Total: ${txn.items.reduce((s, i) => s + i.qty, 0)} item`);
    return lines.join('\n');
  }
  lines.push((txn.store?.name || 'Dapur Cilok').toUpperCase());
  if (txn.store?.addr) lines.push(txn.store.addr);
  if (txn.store?.phone) lines.push(`Telp. ${txn.store.phone}`);
  lines.push('-------------------');
  lines.push(`Antrian #${padNo(txn.no)} · ${timeOf(txn.at)}`);
  lines.push(`${dateReceipt(txn.at)} · ${txn.method || 'Tunai'}`);
  lines.push(`Tipe: ${getOrderTypeLabel(txn.orderType)}`);
  if (txn.customerName) lines.push(`Pemesan: ${txn.customerName}`);
  if (txn.cashier) lines.push(`Kasir: ${txn.cashier}`);
  lines.push('-------------------');
  txn.items.forEach((it) => {
    const unit = Number(it.unitPrice ?? it.price) || 0;
    lines.push(`${it.qty}x ${it.name} — ${fmtRp(unit * it.qty)}`);
    if (it.note) lines.push(`  (${it.note})`);
  });
  lines.push('-------------------');
  if (txn.discount > 0) lines.push(`Diskon: -${fmtRp(txn.discount)}`);
  lines.push(`TOTAL: ${fmtRp(txn.total)}`);
  lines.push(`${txn.method === 'QRIS' ? 'QRIS' : 'Tunai'}: ${fmtRp(txn.cash)}`);
  if (txn.method !== 'QRIS') lines.push(`Kembali: ${fmtRp(txn.change)}`);
  if (txn.store?.footer) lines.push('', txn.store.footer);
  if (txn.wifiText) lines.push(txn.wifiText);
  return lines.join('\n');
}

export async function printViaBluetooth(txn, mode = 'customer', paper = '58') {
  if (!btSupported()) {
    throw new Error(`${getBrowserHint()} belum mendukung Bluetooth langsung.`);
  }
  if (!btConnected()) {
    await btConnect();
  }
  try {
    const bytes = await buildEscposPayloadAsync(txn, mode, paper);
    await btSend(bytes);
    return btName || 'Printer Bluetooth';
  } catch (err) {
    if (!btConnected()) {
      btChar = null;
      notifyBt();
    }
    throw err;
  }
}

export async function buildRawbtUrls(txn, mode = 'customer', paper = '58') {
  const bytes = await buildEscposPayloadAsync(txn, mode, paper);
  const b64 = bytesToBase64(bytes);
  return {
    bytes,
    directUrl: 'rawbt:base64,' + b64,
    intentUrl:
      'intent:base64,' + b64 + '#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;'
  };
}

export function launchRawbtUrl(url) {
  try {
    window.location.href = url;
  } catch {
    const a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 600);
  }
}

export function downloadRawEscposFile(bytes, filename = 'struk-dapur-cilok.bin') {
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 500);
}

export function applyPrintPageSize(paper = '58', measuredPx = 0) {
  const safePaper = PAPERS.includes(paper) ? paper : '58';
  let page;
  if (safePaper === 'a4') {
    page = '@page{margin:10mm}';
  } else {
    const paperW = Number(safePaper);
    if (measuredPx > 0) {
      const mmH = Math.min(420, Math.max(60, Math.ceil((measuredPx * 25.4) / 96) + 14));
      page = `@page{size:${paperW}mm ${mmH}mm; margin:3mm}`;
    } else {
      page = `@page{size:${paperW}mm 202mm; margin:3mm}`;
    }
  }
  let styleEl = document.getElementById('printPageStyle');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'printPageStyle';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = page;
}
