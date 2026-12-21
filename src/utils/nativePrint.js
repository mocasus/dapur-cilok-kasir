import { Capacitor, registerPlugin } from '@capacitor/core';
import { buildEscposPayloadAsync, bytesToBase64 } from './print';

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

export async function printViaNativeBluetooth(txn, mode = 'customer', paper = '58', address = null) {
  if (!isNativeAndroid()) {
    throw new Error('Fitur ini hanya tersedia di aplikasi Android Kasir Dapur Cilok.');
  }
  const saved = getSavedNativePrinter();
  const targetAddress = address || saved?.address;
  if (!targetAddress) {
    throw new Error('Pilih printer Bluetooth terlebih dahulu.');
  }
  const bytes = await buildEscposPayloadAsync(txn, mode, paper);
  const base64 = bytesToBase64(bytes);
  await ThermalPrinter.printRawBase64({ address: targetAddress, base64 });
  return saved?.name || targetAddress;
}
