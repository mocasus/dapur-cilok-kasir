import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  buildEscposPayloadAsync,
  bytesToBase64,
  escposShiftReportBytes,
  escposTestPrintBytes
} from './print';

const LAST_PRINTER_KEY = 'kasir.dapurcilok.nativePrinter';

const ThermalPrinter = registerPlugin('ThermalPrinter');

const EMPTY_STATUS = {
  state: 'disconnected',
  connected: false,
  address: '',
  name: '',
  method: '',
  errorCode: '',
  errorMessage: '',
  logs: []
};

export function isNativeAndroid() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function getSavedNativePrinter() {
  try {
    const raw = localStorage.getItem(LAST_PRINTER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveNativePrinter(printer) {
  try {
    if (printer && printer.address) {
      localStorage.setItem(
        LAST_PRINTER_KEY,
        JSON.stringify({ address: printer.address, name: printer.name || printer.address })
      );
    } else {
      localStorage.removeItem(LAST_PRINTER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function normalizeNativeError(err) {
  const message = err?.message || String(err || 'Koneksi printer gagal.');
  const code = err?.code || err?.data?.code || '';
  const logs = Array.isArray(err?.data?.logs) ? err.data.logs : [];
  const enhanced = new Error(message);
  enhanced.code = code;
  enhanced.logs = logs;
  return enhanced;
}

export async function getNativePrinterStatus() {
  if (!isNativeAndroid()) return { ...EMPTY_STATUS };
  try {
    const res = await ThermalPrinter.getConnectionStatus();
    return { ...EMPTY_STATUS, ...(res || {}) };
  } catch {
    return { ...EMPTY_STATUS };
  }
}

export function subscribeNativePrinterStatus(callback) {
  if (!isNativeAndroid()) {
    callback?.({ ...EMPTY_STATUS });
    return () => {};
  }
  let handle = null;
  let active = true;

  getNativePrinterStatus().then((status) => {
    if (active) callback?.(status);
  });

  ThermalPrinter.addListener('connectionStateChanged', (status) => {
    if (active) callback?.({ ...EMPTY_STATUS, ...(status || {}) });
  })
    .then((listener) => {
      if (active) handle = listener;
      else listener?.remove?.();
    })
    .catch(() => {});

  return () => {
    active = false;
    handle?.remove?.();
  };
}

export async function listPairedNativePrinters() {
  if (!isNativeAndroid()) return { printers: [], status: { ...EMPTY_STATUS } };
  try {
    const res = await ThermalPrinter.listPairedPrinters();
    return {
      printers: Array.isArray(res?.printers) ? res.printers : [],
      status: res?.status ? { ...EMPTY_STATUS, ...res.status } : { ...EMPTY_STATUS }
    };
  } catch (err) {
    throw normalizeNativeError(err);
  }
}

export async function connectNativePrinter(address) {
  if (!isNativeAndroid()) {
    throw new Error('Fitur ini hanya tersedia di aplikasi Android Kasir Dapur Cilok.');
  }
  const target = address || getSavedNativePrinter()?.address;
  if (!target) {
    throw new Error('Pilih printer Bluetooth terlebih dahulu.');
  }
  try {
    return await ThermalPrinter.connectPrinter({ address: target });
  } catch (err) {
    throw normalizeNativeError(err);
  }
}

export async function disconnectNativePrinter() {
  if (!isNativeAndroid()) return { ok: true, status: { ...EMPTY_STATUS } };
  try {
    return await ThermalPrinter.disconnectPrinter();
  } catch (err) {
    throw normalizeNativeError(err);
  }
}

export async function printRawBytesViaNativeBluetooth(bytes, address = null) {
  if (!isNativeAndroid()) {
    throw new Error('Fitur ini hanya tersedia di aplikasi Android Kasir Dapur Cilok.');
  }
  const saved = getSavedNativePrinter();
  const targetAddress = address || saved?.address;
  if (!targetAddress) {
    throw new Error('Pilih printer Bluetooth default di Kelola -> Toko & Sistem.');
  }
  const base64 = bytesToBase64(bytes);
  try {
    const res = await ThermalPrinter.printRawBase64({ address: targetAddress, base64 });
    return res?.name || saved?.name || targetAddress;
  } catch (err) {
    throw normalizeNativeError(err);
  }
}

export async function printViaNativeBluetooth(txn, mode = 'customer', paper = '58', address = null) {
  const bytes = await buildEscposPayloadAsync(txn, mode, paper);
  return printRawBytesViaNativeBluetooth(bytes, address);
}

export async function printTestViaNativeBluetooth(store = {}, paper = '58', address = null) {
  const bytes = escposTestPrintBytes(store, paper);
  return printRawBytesViaNativeBluetooth(bytes, address);
}

export async function printShiftReportViaNativeBluetooth(report, store = {}, paper = '58', address = null) {
  const bytes = escposShiftReportBytes(report, store, paper);
  return printRawBytesViaNativeBluetooth(bytes, address);
}

export async function getNativeAppInfo() {
  if (!isNativeAndroid()) return null;
  try {
    return await ThermalPrinter.getAppInfo();
  } catch {
    return null;
  }
}

export async function nativeVibrate(durationMs = 30) {
  if (!isNativeAndroid()) return;
  try {
    await ThermalPrinter.vibrate({ durationMs });
  } catch {
    // ignore
  }
}

export async function openExternalUrl(url) {
  if (!isNativeAndroid()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  await ThermalPrinter.openUrl({ url });
}

export function subscribeApkDownloadProgress(callback) {
  if (!isNativeAndroid()) return () => {};
  let handle = null;
  let active = true;
  ThermalPrinter.addListener('apkDownloadProgress', (data) => {
    if (active) callback?.(data);
  })
    .then((listener) => {
      if (active) handle = listener;
      else listener?.remove?.();
    })
    .catch(() => {});
  return () => {
    active = false;
    handle?.remove?.();
  };
}

export async function downloadAndInstallNativeApk(url) {
  if (!isNativeAndroid()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return { ok: true, external: true };
  }
  return ThermalPrinter.downloadAndInstallApk({ url });
}

export async function speakQueueNative({ text, rate = 0.92, boostVolume = true, chime = true }) {
  if (!isNativeAndroid()) return { ok: false, fallback: true };
  return ThermalPrinter.speakQueue({ text, rate, boostVolume, chime });
}
