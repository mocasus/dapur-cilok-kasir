import { useEffect, useState } from 'react';
import { Bluetooth, ChefHat, Copy, Printer, ReceiptText, Smartphone } from 'lucide-react';
import {
  rawbtSupported,
  subscribeBt
} from '../utils/print';
import { Modal } from './Modal';

export function PrintModal({
  open,
  paper,
  initialMode = 'customer',
  onClose,
  onPrintBrowser,
  onPrintBluetooth,
  onPrintRawbt
}) {
  const [mode, setMode] = useState(initialMode);
  const [btInfo, setBtInfo] = useState({ supported: false, connected: false, name: '' });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, open]);

  useEffect(() => subscribeBt(setBtInfo), []);

  const rawbtOk = rawbtSupported();
  const paperLabel = paper === 'a4' ? 'A4' : `${paper}mm`;

  return (
    <Modal
      open={open}
      title="Cetak struk"
      subtitle={`Kertas ${paperLabel} · pilih jenis & tujuan cetak.`}
      onClose={onClose}
      zIndex={80}
      size="sm"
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
          <span>
            <strong>Dialog cetak browser</strong>
            <span>Printer thermal lewat driver, printer biasa, atau Simpan PDF.</span>
          </span>
        </button>

        <button
          type="button"
          className="print-opt"
          disabled={!btInfo.supported}
          onClick={() => {
            onClose();
            onPrintBluetooth(mode);
          }}
        >
          <span className="print-opt-ic"><Bluetooth size={19} /></span>
          <span>
            <strong>Bluetooth langsung (ESC/POS)</strong>
            <span>
              {btInfo.supported
                ? btInfo.connected
                  ? `Terhubung: ${btInfo.name || 'Printer Bluetooth'}`
                  : 'Web Bluetooth Chrome/Edge. Printer thermal BLE.'
                : 'Tidak didukung di browser ini.'}
            </span>
          </span>
        </button>

        <button
          type="button"
          className="print-opt"
          disabled={!rawbtOk}
          onClick={() => {
            onClose();
            onPrintRawbt(mode);
          }}
        >
          <span className="print-opt-ic"><Smartphone size={19} /></span>
          <span>
            <strong>RawBT (Android)</strong>
            <span>
              {rawbtOk
                ? 'Kirim perintah ESC/POS langsung ke aplikasi RawBT.'
                : 'Hanya tersedia di Android dengan app RawBT.'}
            </span>
          </span>
        </button>
      </div>
    </Modal>
  );
}
