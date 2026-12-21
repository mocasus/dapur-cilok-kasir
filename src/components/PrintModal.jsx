import { useEffect, useState } from 'react';
import {
  Bluetooth,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Printer,
  ReceiptText,
  RefreshCw,
  Share2,
  Smartphone
} from 'lucide-react';
import { copyTextUniversal } from '../utils/clipboard';
import {
  connectNativePrinter,
  disconnectNativePrinter,
  getSavedNativePrinter,
  isNativeAndroid,
  listPairedNativePrinters,
  printViaNativeBluetooth,
  saveNativePrinter,
  subscribeNativePrinterStatus
} from '../utils/nativePrint';
import {
  buildRawbtUrls,
  downloadRawEscposFile,
  formatPlainReceiptText,
  rawbtSupported,
  subscribeBt
} from '../utils/print';
import { renderReceiptPngBlob } from '../utils/receiptImage';
import { Modal } from './Modal';

export function PrintModal({
  open,
  txn,
  paper,
  initialMode = 'customer',
  onClose,
  onPrintBrowser,
  onPrintBluetooth,
  onToast
}) {
  const nativeApp = isNativeAndroid();
  const [mode, setMode] = useState(initialMode);
  const [btInfo, setBtInfo] = useState({
    supported: false,
    connected: false,
    name: '',
    huawei: false,
    ios: false,
    browserName: 'Browser ini'
  });
  const [helpPanel, setHelpPanel] = useState(null); // 'bt' | 'rawbt' | 'native' | null
  const [rawbtLinks, setRawbtLinks] = useState({ directUrl: '', intentUrl: '', bytes: null });
  const [pngBusy, setPngBusy] = useState(false);

  // Native Android Bluetooth SPP printer state
  const [nativePrinters, setNativePrinters] = useState([]);
  const [selectedPrinter, setSelectedPrinter] = useState(() => getSavedNativePrinter());
  const [nativeStatus, setNativeStatus] = useState({ state: 'disconnected', connected: false, address: '', method: '', logs: [] });
  const [nativeLoading, setNativeLoading] = useState(false);
  const [nativeConnecting, setNativeConnecting] = useState(false);
  const [nativePrinting, setNativePrinting] = useState(false);
  const [nativeErr, setNativeErr] = useState('');
  const [nativeErrLogs, setNativeErrLogs] = useState([]);

  useEffect(() => {
    setMode(initialMode);
    if (open) {
      setHelpPanel(null);
      setNativeErr('');
      setNativeErrLogs([]);
    }
  }, [initialMode, open]);

  useEffect(() => subscribeBt(setBtInfo), []);
  useEffect(() => {
    if (!nativeApp) return undefined;
    return subscribeNativePrinterStatus((st) => setNativeStatus(st));
  }, [nativeApp]);

  // Load paired Bluetooth printers automatically when inside Android APK
  const refreshNativePrinters = async () => {
    if (!nativeApp) return;
    setNativeLoading(true);
    setNativeErr('');
    try {
      const { printers: list, status } = await listPairedNativePrinters();
      setNativePrinters(list);
      if (status) setNativeStatus(status);
      const saved = getSavedNativePrinter();
      if (saved && list.some((p) => p.address === saved.address)) {
        setSelectedPrinter(saved);
      } else if (!saved && list.length > 0) {
        const best = list.find((p) => p.isPrinterLikely) || list[0];
        setSelectedPrinter(best);
        saveNativePrinter(best);
      }
    } catch (err) {
      setNativeErr(err?.message || 'Gagal membaca daftar printer Bluetooth.');
      setNativeErrLogs(Array.isArray(err?.logs) ? err.logs : []);
    } finally {
      setNativeLoading(false);
    }
  };

  const handleNativeConnectToggle = async (targetPrinter = null) => {
    const target = targetPrinter || selectedPrinter;
    if (!target?.address || nativeConnecting) return;
    const isTargetConnected =
      nativeStatus.connected &&
      nativeStatus.address?.toUpperCase() === target.address.toUpperCase();

    setNativeConnecting(true);
    setNativeErr('');
    setNativeErrLogs([]);
    try {
      if (isTargetConnected) {
        await disconnectNativePrinter();
        onToast?.('Koneksi printer diputus.');
      } else {
        saveNativePrinter(target);
        setSelectedPrinter(target);
        const res = await connectNativePrinter(target.address);
        onToast?.(`Terhubung ke ${res?.name || target.name} (${res?.method || 'SPP'})`);
      }
    } catch (err) {
      const msg = err?.message || 'Gagal menghubungkan ke printer Bluetooth.';
      setNativeErr(msg);
      setNativeErrLogs(Array.isArray(err?.logs) ? err.logs : []);
      onToast?.(msg);
    } finally {
      setNativeConnecting(false);
    }
  };

  useEffect(() => {
    if (open && nativeApp) {
      refreshNativePrinters();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, nativeApp]);

  // Pre-build rawbt: & intent: URLs so tapping <a href> preserves genuine user gesture
  useEffect(() => {
    let active = true;
    if (!open || !txn || nativeApp) return;
    buildRawbtUrls(txn, mode, paper)
      .then((res) => {
        if (active) setRawbtLinks(res);
      })
      .catch(() => {
        if (active) setRawbtLinks({ directUrl: '', intentUrl: '', bytes: null });
      });
    return () => {
      active = false;
    };
  }, [open, txn, mode, paper, nativeApp]);

  const rawbtOk = rawbtSupported();
  const paperLabel = paper === 'a4' ? 'A4' : `${paper}mm`;

  const handleNativePrint = async (overridePrinter = null) => {
    if (!txn || nativePrinting) return;
    const target = overridePrinter || selectedPrinter;
    if (!target || !target.address) {
      setHelpPanel('native');
      refreshNativePrinters();
      return;
    }
    setNativePrinting(true);
    setNativeErr('');
    setNativeErrLogs([]);
    try {
      saveNativePrinter(target);
      setSelectedPrinter(target);
      const name = await printViaNativeBluetooth(txn, mode, paper, target.address);
      onToast?.(`Struk berhasil dicetak ke ${name}`);
      onClose();
    } catch (err) {
      const msg = err?.message || 'Gagal mencetak ke printer Bluetooth.';
      setNativeErr(msg);
      setNativeErrLogs(Array.isArray(err?.logs) ? err.logs : []);
      setHelpPanel('native');
      onToast?.(msg);
    } finally {
      setNativePrinting(false);
    }
  };

  const handleBluetoothClick = () => {
    if (!btInfo.supported) {
      setHelpPanel((cur) => (cur === 'bt' ? null : 'bt'));
      return;
    }
    onClose();
    onPrintBluetooth(mode);
  };

  const handleExportPng = async (preferShare = true) => {
    if (!txn || pngBusy) return;
    setPngBusy(true);
    try {
      const targetMode = mode === 'kitchen' ? 'kitchen' : 'customer';
      const blob = await renderReceiptPngBlob(txn, targetMode, paper);
      const filename = `struk-dapur-cilok-${String(txn.no || 0).padStart(3, '0')}-${targetMode}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (preferShare && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Struk Dapur Cilok' });
          return;
        } catch {
          // fallback to download
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 600);
      onToast?.('Gambar struk PNG tersimpan! Buka dari aplikasi printer / Galeri.');
    } catch (err) {
      onToast?.(err?.message || 'Gagal membuat gambar struk.');
    } finally {
      setPngBusy(false);
    }
  };

  const handleDownloadBin = () => {
    if (!rawbtLinks.bytes || !txn) return;
    downloadRawEscposFile(rawbtLinks.bytes, `struk-${String(txn.no || 0).padStart(3, '0')}-${mode}.bin`);
    onToast?.('File cetak (.bin) diunduh.');
  };

  const handleCopyUrl = async () => {
    const ok = await copyTextUniversal(window.location.href);
    onToast?.(
      ok
        ? 'Tautan aplikasi disalin. Tempel di Google Chrome / Edge.'
        : 'Salin URL manual dari address bar browser.'
    );
  };

  const handleShareOrCopyReceipt = async () => {
    if (!txn) return;
    const text = formatPlainReceiptText(txn, mode === 'kitchen' ? 'kitchen' : 'customer');
    if (navigator.share) {
      try {
        await navigator.share({ title: `Struk Dapur Cilok #${String(txn.no || 0).padStart(3, '0')}`, text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    const ok = await copyTextUniversal(text);
    onToast?.(ok ? 'Teks struk disalin ke clipboard' : 'Tidak dapat menyalin struk di browser ini');
  };

  return (
    <Modal
      open={open}
      title="Cetak struk"
      subtitle={`Kertas ${paperLabel} · pilih jenis & tujuan cetak.`}
      onClose={onClose}
      zIndex={80}
    >
      <div>
        <div className="sheet-section-title"><span>Jenis struk</span></div>
        <div className="seg seg-brand" role="tablist" aria-label="Jenis struk yang dicetak">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'customer'}
            onClick={() => setMode('customer')}
          >
            <ReceiptText size={14} /> Pembeli
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'kitchen'}
            onClick={() => setMode('kitchen')}
          >
            <ChefHat size={14} /> Dapur
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'both'}
            onClick={() => setMode('both')}
          >
            <Copy size={14} /> Keduanya
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="sheet-section-title"><span>Tujuan cetak</span></div>

        {nativeApp && (
          <>
            <button
              type="button"
              className="print-opt"
              style={{ borderColor: 'var(--brand)', background: 'var(--brand-soft)' }}
              disabled={nativePrinting}
              onClick={() => handleNativePrint()}
            >
              <span className="print-opt-ic" style={{ background: 'var(--brand)', color: '#fff' }}>
                <Bluetooth size={19} />
              </span>
              <span className="print-opt-copy">
                <strong>
                  Printer Bluetooth (App)
                  <span
                    className={`opt-badge ${
                      nativeStatus.connected &&
                      selectedPrinter?.address &&
                      nativeStatus.address?.toUpperCase() === selectedPrinter.address.toUpperCase()
                        ? 'ok'
                        : ''
                    }`}
                  >
                    {nativeStatus.connected &&
                    selectedPrinter?.address &&
                    nativeStatus.address?.toUpperCase() === selectedPrinter.address.toUpperCase()
                      ? `Terhubung${nativeStatus.method ? ` · ${nativeStatus.method}` : ''}`
                      : nativeStatus.state === 'connecting' || nativeConnecting
                        ? 'Menghubungkan...'
                        : '1-Tap Cetak'}
                  </span>
                </strong>
                <span>
                  {nativePrinting
                    ? 'Mengirim struk ke printer...'
                    : selectedPrinter
                      ? nativeStatus.connected &&
                        nativeStatus.address?.toUpperCase() === selectedPrinter.address.toUpperCase()
                        ? `Siap cetak ke: ${selectedPrinter.name}`
                        : `Dipilih (belum terhubung): ${selectedPrinter.name}`
                      : 'Pilih printer Bluetooth yang sudah di-pair di bawah.'}
                </span>
              </span>
            </button>

            <div className="print-help-box" style={{ background: '#fcfaf7', borderColor: 'var(--line)' }}>
              <div className="print-help-title" style={{ color: 'var(--ink)', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>Daftar printer Bluetooth (paired)</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  {selectedPrinter?.address && (
                    <button
                      type="button"
                      className="btn-text"
                      disabled={nativeConnecting || nativePrinting}
                      onClick={() => handleNativeConnectToggle()}
                    >
                      {nativeConnecting
                        ? 'Proses...'
                        : nativeStatus.connected &&
                            nativeStatus.address?.toUpperCase() === selectedPrinter.address.toUpperCase()
                          ? 'Putuskan'
                          : 'Sambungkan'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-text"
                    onClick={refreshNativePrinters}
                    disabled={nativeLoading}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <RefreshCw size={12} /> {nativeLoading ? 'Muat...' : 'Segarkan'}
                  </button>
                </div>
              </div>
              {nativeErr && <p className="form-error">{nativeErr}</p>}
              {nativeErrLogs.length > 0 && (
                <details style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Lihat log diagnostik ({nativeErrLogs.length})</summary>
                  <pre style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0', fontFamily: 'var(--mono)', fontSize: 10, maxHeight: 130, overflow: 'auto', background: '#f4eee6', padding: 6, borderRadius: 6 }}>
                    {nativeErrLogs.join('\n')}
                  </pre>
                </details>
              )}
              {nativePrinters.length === 0 ? (
                <span className="hint">
                  Belum ada printer ter-pair. Buka <strong>Pengaturan → Bluetooth</strong> di tablet Huawei, hubungkan printer thermal (PIN biasanya 0000 / 1234), lalu tekan <strong>Segarkan</strong>.
                </span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {nativePrinters.map((p) => {
                    const active = selectedPrinter?.address === p.address;
                    const isConn =
                      nativeStatus.connected &&
                      nativeStatus.address?.toUpperCase() === String(p.address || '').toUpperCase();
                    return (
                      <button
                        key={p.address}
                        type="button"
                        className="topping-btn"
                        aria-pressed={active}
                        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '9px 11px' }}
                        onClick={() => {
                          setSelectedPrinter(p);
                          saveNativePrinter(p);
                          setNativeErr('');
                          setNativeErrLogs([]);
                        }}
                      >
                        <span>
                          <strong>{p.name}</strong>
                          <span style={{ display: 'block', fontSize: 10.5, color: 'var(--muted)' }}>
                            {p.address}{p.type && p.type !== 'UNKNOWN' ? ` · ${p.type}` : ''}
                          </span>
                        </span>
                        <span className={`opt-badge ${isConn ? 'ok' : active ? 'warn' : ''}`}>
                          {isConn ? 'Terhubung' : active ? 'Dipilih' : p.isPrinterLikely ? 'Printer' : 'Pilih'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        <button
          type="button"
          className="print-opt"
          disabled={pngBusy}
          onClick={() => handleExportPng(true)}
        >
          <span className="print-opt-ic"><ImageIcon size={19} /></span>
          <span className="print-opt-copy">
            <strong>
              Gambar Struk (PNG) — Thermal
              <span className={`opt-badge ${nativeApp ? '' : 'ok'}`}>Semua HP/Tab</span>
            </strong>
            <span>
              {pngBusy
                ? 'Membuat gambar struk...'
                : 'Simpan/bagikan PNG hitam-putih ke app printer Bluetooth (Thermer, FunPrint, WalkPrint, RawBT).'}
            </span>
          </span>
        </button>

        <button
          type="button"
          className="print-opt"
          onClick={() => {
            onClose();
            onPrintBrowser(mode);
          }}
        >
          <span className="print-opt-ic"><Printer size={19} /></span>
          <span className="print-opt-copy">
            <strong>
              Dialog cetak browser
              <span className="opt-badge">Wi-Fi / PDF</span>
            </strong>
            <span>Printer AirPrint / Wi-Fi / USB, atau Simpan sebagai PDF.</span>
          </span>
        </button>

        {!nativeApp && (
          <>
            <button
              type="button"
              className={`print-opt ${!btInfo.supported ? 'needs-help' : ''}`}
              onClick={handleBluetoothClick}
            >
              <span className="print-opt-ic"><Bluetooth size={19} /></span>
              <span className="print-opt-copy">
                <strong>
                  Bluetooth langsung (ESC/POS)
                  <span className={`opt-badge ${btInfo.supported ? (btInfo.connected ? 'ok' : '') : 'warn'}`}>
                    {btInfo.supported
                      ? btInfo.connected ? 'Terhubung' : 'Siap'
                      : btInfo.ios ? 'Panduan iOS' : 'Perlu Chrome'}
                  </span>
                </strong>
                <span>
                  {btInfo.supported
                    ? btInfo.connected
                      ? `Terhubung ke ${btInfo.name || 'Printer Bluetooth'}.`
                      : 'Hubungkan printer thermal BLE dari Chrome / Edge.'
                    : btInfo.ios
                      ? 'Semua browser iPhone belum mendukung Web Bluetooth. Ketuk untuk panduan.'
                      : `${btInfo.browserName} belum mendukung Web Bluetooth. Ketuk untuk panduan.`}
                </span>
              </span>
            </button>

            {helpPanel === 'bt' && (
              <div className="print-help-box">
                <div className="print-help-title">
                  <Info size={15} /> Cara cetak thermal di {btInfo.ios ? 'iPhone / iPad (iOS)' : btInfo.huawei ? 'Huawei Tab / HarmonyOS' : 'perangkat ini'}
                </div>
                {btInfo.ios ? (
                  <ul>
                    <li>Apple membatasi Web Bluetooth di <strong>semua browser iOS</strong>.</li>
                    <li>Paling gampang: pakai <strong>Gambar Struk (PNG)</strong> di atas lalu bagikan ke aplikasi printer Bluetooth dari App Store (mis. <strong>Thermer</strong> / <strong>Bluetooth Print</strong> / <strong>Epson TM</strong>).</li>
                  </ul>
                ) : (
                  <ul>
                    <li>Untuk tablet Huawei, install <strong>KasirDapurCilok.apk</strong> supaya cetak Bluetooth jalan <strong>1-tap langsung</strong>!</li>
                    <li>Alternatif di browser: pakai <strong>Gambar Struk (PNG)</strong> di atas.</li>
                  </ul>
                )}
                <div className="print-help-actions">
                  {!btInfo.ios && (
                    <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={handleCopyUrl}>
                      <Copy size={14} /> Salin tautan untuk Chrome
                    </button>
                  )}
                  <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={() => handleExportPng(false)}>
                    <Download size={14} /> Unduh PNG
                  </button>
                </div>
              </div>
            )}

            {rawbtOk && rawbtLinks.directUrl ? (
              <a
                href={rawbtLinks.directUrl}
                className="print-opt"
                style={{ textDecoration: 'none', color: 'inherit' }}
                onClick={() => {
                  setHelpPanel('rawbt');
                  onToast?.('Membuka RawBT...');
                }}
              >
                <span className="print-opt-ic"><Smartphone size={19} /></span>
                <span className="print-opt-copy">
                  <strong>
                    RawBT (Android / HarmonyOS)
                    <span className="opt-badge">ESC/POS</span>
                  </strong>
                  <span>Tap langsung untuk mengirim perintah thermal ke aplikasi RawBT.</span>
                </span>
              </a>
            ) : (
              <button
                type="button"
                className="print-opt needs-help"
                onClick={() => setHelpPanel((cur) => (cur === 'rawbt' ? null : 'rawbt'))}
              >
                <span className="print-opt-ic"><Smartphone size={19} /></span>
                <span className="print-opt-copy">
                  <strong>
                    RawBT (Android / HarmonyOS)
                    <span className="opt-badge warn">{btInfo.ios ? 'Bukan iOS' : 'Siap'}</span>
                  </strong>
                  <span>
                    {btInfo.ios
                      ? 'Tidak tersedia di iPhone. Gunakan Gambar Struk (PNG) di atas.'
                      : 'Menyiapkan tautan RawBT...'}
                  </span>
                </span>
              </button>
            )}

            {helpPanel === 'rawbt' && (
              <div className="print-help-box">
                <div className="print-help-title">
                  <Info size={15} /> {btInfo.ios ? 'RawBT tidak tersedia di iPhone / iPad' : 'RawBT tidak terbuka di Huawei Tab?'}
                </div>
                {btInfo.ios ? (
                  <ul>
                    <li>RawBT hanya untuk <strong>Android / HarmonyOS</strong>. Gunakan <strong>Gambar Struk (PNG)</strong> di atas untuk app printer iOS.</li>
                  </ul>
                ) : (
                  <ul>
                    <li>Install <strong>KasirDapurCilok.apk</strong> untuk cetak langsung tanpa RawBT, atau coba tombol alternatif di bawah.</li>
                  </ul>
                )}
                <div className="print-help-actions">
                  {!btInfo.ios && rawbtLinks.intentUrl && (
                    <a
                      href={rawbtLinks.intentUrl}
                      className="btn-secondary"
                      style={{ height: 34, fontSize: 12.5, textDecoration: 'none' }}
                    >
                      <ExternalLink size={14} /> Mode Intent
                    </a>
                  )}
                  {rawbtLinks.bytes && (
                    <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={handleDownloadBin}>
                      <Download size={14} /> Unduh .bin
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        <button
          type="button"
          className="print-opt"
          onClick={handleShareOrCopyReceipt}
        >
          <span className="print-opt-ic"><Share2 size={19} /></span>
          <span className="print-opt-copy">
            <strong>Bagikan / salin teks struk</strong>
            <span>Kirim teks struk ke WhatsApp atau app printer teks.</span>
          </span>
        </button>
      </div>
    </Modal>
  );
}
