import { useEffect, useState } from 'react';
import {
  Bluetooth,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  Info,
  Printer,
  ReceiptText,
  Share2,
  Smartphone
} from 'lucide-react';
import { copyTextUniversal } from '../utils/clipboard';
import {
  buildRawbtUrls,
  downloadRawEscposFile,
  formatPlainReceiptText,
  launchRawbtUrl,
  rawbtSupported,
  subscribeBt
} from '../utils/print';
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
  const [mode, setMode] = useState(initialMode);
  const [btInfo, setBtInfo] = useState({
    supported: false,
    connected: false,
    name: '',
    huawei: false,
    ios: false,
    browserName: 'Browser ini'
  });
  const [helpPanel, setHelpPanel] = useState(null); // 'bt' | 'rawbt' | null
  const [rawbtBusy, setRawbtBusy] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    if (open) setHelpPanel(null);
  }, [initialMode, open]);

  useEffect(() => subscribeBt(setBtInfo), []);

  const rawbtOk = rawbtSupported();
  const paperLabel = paper === 'a4' ? 'A4' : `${paper}mm`;

  const handleBluetoothClick = () => {
    if (!btInfo.supported) {
      setHelpPanel((cur) => (cur === 'bt' ? null : 'bt'));
      return;
    }
    onClose();
    onPrintBluetooth(mode);
  };

  const handleRawbtClick = async (scheme = 'direct') => {
    if (!txn) return;
    if (!rawbtOk) {
      setHelpPanel('rawbt');
      return;
    }
    setRawbtBusy(true);
    try {
      const { directUrl, intentUrl } = await buildRawbtUrls(txn, mode, paper);
      launchRawbtUrl(scheme === 'intent' ? intentUrl : directUrl);
      setHelpPanel('rawbt');
      onToast?.('Membuka RawBT... Kalau belum terbuka, coba tombol alternatif di bawah.');
    } catch (err) {
      onToast?.(err?.message || 'Gagal menyiapkan data cetak RawBT');
    } finally {
      setRawbtBusy(false);
    }
  };

  const handleDownloadBin = async () => {
    if (!txn) return;
    try {
      const { bytes } = await buildRawbtUrls(txn, mode, paper);
      downloadRawEscposFile(bytes, `struk-${String(txn.no || 0).padStart(3, '0')}-${mode}.bin`);
      onToast?.('File cetak (.bin) diunduh. Buka lewat app printer / RawBT.');
    } catch {
      onToast?.('Gagal membuat file cetak.');
    }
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
        // user cancelled or share unavailable — fallback to clipboard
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
              <span className="opt-badge ok">Paling stabil</span>
            </strong>
            <span>Printer thermal via driver, printer biasa, atau Simpan PDF.</span>
          </span>
        </button>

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
                <li>Apple membatasi Web Bluetooth di <strong>semua browser iOS</strong> (termasuk Safari & Chrome iPhone).</li>
                <li>Jika printer mendukung <strong>AirPrint / Wi-Fi / LAN</strong>, langsung pilih <strong>Dialog cetak browser</strong>.</li>
                <li>Untuk printer thermal Bluetooth biasa di iPhone: ketuk <strong>Bagikan / salin teks struk</strong> (atau simpan PDF dari dialog cetak) lalu kirim ke aplikasi printer dari App Store (mis. Thermer / Bluetooth Print / Epson TM).</li>
              </ul>
            ) : (
              <ul>
                <li>Web Bluetooth saat ini hanya berjalan di <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> (bukan Huawei Browser / Safari / Firefox).</li>
                <li>Pastikan printer thermal sudah menyala dan Bluetooth HP/tablet aktif.</li>
                <li>Kalau di tablet Huawei belum ada Chrome, gunakan <strong>Dialog cetak browser</strong> atau aplikasi <strong>RawBT</strong> / printer bawaan.</li>
              </ul>
            )}
            <div className="print-help-actions">
              {!btInfo.ios && (
                <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={handleCopyUrl}>
                  <Copy size={14} /> Salin tautan untuk Chrome
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                style={{ height: 34, fontSize: 12.5 }}
                onClick={() => {
                  onClose();
                  onPrintBrowser(mode);
                }}
              >
                <Printer size={14} /> Pakai cetak browser
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ height: 34, fontSize: 12.5 }}
                onClick={handleShareOrCopyReceipt}
              >
                <Share2 size={14} /> Bagikan teks struk
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          className={`print-opt ${!rawbtOk ? 'needs-help' : ''}`}
          disabled={rawbtBusy}
          onClick={() => handleRawbtClick('direct')}
        >
          <span className="print-opt-ic"><Smartphone size={19} /></span>
          <span className="print-opt-copy">
            <strong>
              RawBT (Android / HarmonyOS)
              <span className={`opt-badge ${rawbtOk ? '' : 'warn'}`}>
                {rawbtOk ? 'Coba kirim' : btInfo.ios ? 'Bukan iOS' : 'Android'}
              </span>
            </strong>
            <span>
              {rawbtBusy
                ? 'Menyiapkan data cetak...'
                : btInfo.ios
                  ? 'Tidak tersedia di iPhone. Pakai Dialog cetak browser atau Bagikan teks struk.'
                  : 'Kirim perintah ESC/POS langsung ke aplikasi RawBT.'}
            </span>
          </span>
        </button>

        {helpPanel === 'rawbt' && (
          <div className="print-help-box">
            <div className="print-help-title">
              <Info size={15} /> {btInfo.ios ? 'RawBT tidak tersedia di iPhone / iPad' : 'RawBT tidak terbuka di Huawei Tab?'}
            </div>
            {btInfo.ios ? (
              <ul>
                <li>Aplikasi RawBT hanya ada untuk <strong>Android / HarmonyOS</strong>.</li>
                <li>Di iPhone, gunakan <strong>Dialog cetak browser</strong> (AirPrint / simpan PDF) atau <strong>Bagikan / salin teks struk</strong> ke aplikasi printer App Store.</li>
              </ul>
            ) : (
              <ul>
                <li>Pastikan aplikasi <strong>RawBT Print Service</strong> sudah terpasang & printer sudah dipilih di dalam RawBT.</li>
                <li>Sebagian browser Huawei memblokir tautan otomatis — coba metode <strong>Intent</strong> atau unduh file cetak <code>.bin</code> di bawah.</li>
              </ul>
            )}
            <div className="print-help-actions">
              {!btInfo.ios && (
                <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={() => handleRawbtClick('intent')}>
                  <ExternalLink size={14} /> Coba mode Intent
                </button>
              )}
              <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={handleDownloadBin}>
                <Download size={14} /> Unduh .bin
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          className="print-opt"
          onClick={handleShareOrCopyReceipt}
        >
          <span className="print-opt-ic"><Share2 size={19} /></span>
          <span className="print-opt-copy">
            <strong>Bagikan / salin teks struk</strong>
            <span>Kirim struk ke WhatsApp atau app printer lain tanpa kabel.</span>
          </span>
        </button>
      </div>
    </Modal>
  );
}
