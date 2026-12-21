import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  buildEscposPayloadAsync,
  bytesToBase64,
  escposShiftReportBytes,
  escposTestPrintBytes
} from './print';

const LAST_PRINTER_KEY = 'kasir.dapurcilok.nativePrinter';

const ThermalPrinter = registerPlugin('ThermalPrinter');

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
      localStorage.setItem(LAST_PRINTER_KEY, JSON.stringify({ address: printer.address, name: printer.name || printer.address }));
    } else {
      localStorage.removeItem(LAST_PRINTER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function listPairedNativePrinters() {
  if (!isNativeAndroid()) return [];
  const res = await ThermalPrinter.listPairedPrinters();
  return Array.isArray(res?.printers) ? res.printers : [];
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
  await ThermalPrinter.printRawBase64({ address: targetAddress, base64 });
  return saved?.name || targetAddress;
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
