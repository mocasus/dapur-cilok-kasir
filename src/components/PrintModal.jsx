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
  Share2,
  Smartphone
} from 'lucide-react';
import { copyTextUniversal } from '../utils/clipboard';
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
  const [rawbtLinks, setRawbtLinks] = useState({ directUrl: '', intentUrl: '', bytes: null });
  const [pngBusy, setPngBusy] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    if (open) setHelpPanel(null);
  }, [initialMode, open]);

  useEffect(() => subscribeBt(setBtInfo), []);

  // Pre-build rawbt: & intent: URLs so tapping <a href> preserves genuine user gesture on Huawei / Android!
  useEffect(() => {
    let active = true;
    if (!open || !txn) return;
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
  }, [open, txn, mode, paper]);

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
          // fallback to download below if cancelled or unsupported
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
      onToast?.('Gambar struk PNG tersimpan! Buka dari aplikasi printer (Thermer/Bluetooth Print/RawBT/Galeri).');
    } catch (err) {
      onToast?.(err?.message || 'Gagal membuat gambar struk.');
    } finally {
      setPngBusy(false);
    }
  };

  const handleDownloadBin = () => {
    if (!rawbtLinks.bytes || !txn) return;
    downloadRawEscposFile(rawbtLinks.bytes, `struk-${String(txn.no || 0).padStart(3, '0')}-${mode}.bin`);
    onToast?.('File cetak (.bin) diunduh. Buka lewat app printer / RawBT.');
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
              <span className="opt-badge ok">Semua HP/Tab</span>
            </strong>
            <span>
              {pngBusy
                ? 'Membuat gambar struk...'
                : 'Simpan/bagikan PNG hitam-putih ke app printer Bluetooth (Thermer, FunPrint, WalkPrint, Bluetooth Print, RawBT).'}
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
                <li>Web Bluetooth hanya jalan di <strong>Google Chrome</strong> / <strong>Microsoft Edge</strong>.</li>
                <li>Di tablet Huawei: paling mulus pakai <strong>Gambar Struk (PNG)</strong> di atas lalu cetak lewat aplikasi printer Bluetooth di AppGallery/Play Store (mis. <strong>Thermer</strong>, <strong>FunPrint</strong>, <strong>Bluetooth Print</strong>, atau <strong>RawBT</strong>).</li>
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
              onToast?.('Membuka RawBT... Kalau belum terbuka, coba mode Intent atau Unduh PNG.');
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
                <li>Pastikan app <strong>RawBT Print Service</strong> terpasang & printer sudah dipilih di dalamnya.</li>
                <li>Kalau browser Huawei memblokir link <code>rawbt:</code>, coba <strong>Mode Intent</strong>, <strong>Unduh .bin</strong>, atau pakai <strong>Gambar Struk (PNG)</strong> yang selalu jalan.</li>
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
              <button type="button" className="btn-secondary" style={{ height: 34, fontSize: 12.5 }} onClick={() => handleExportPng(false)}>
                <ImageIcon size={14} /> Unduh PNG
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
            <span>Kirim teks struk ke WhatsApp atau app printer teks.</span>
          </span>
        </button>
      </div>
    </Modal>
  );
}
