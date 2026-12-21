import { useEffect, useState } from 'react';
import { ChefHat, Printer, ReceiptText } from 'lucide-react';
import { padNo } from '../utils/format';
import { Modal } from './Modal';
import { ReceiptView } from './ReceiptView';

export function ReceiptModal({
  open,
  txn,
  paper,
  fromHistory,
  initialMode = 'customer',
  onClose,
  onOpenPrint
}) {
  const [previewMode, setPreviewMode] = useState(initialMode);

  useEffect(() => {
    if (open) setPreviewMode(initialMode);
  }, [open, txn?.id, initialMode]);

  if (!txn) return null;

  return (
    <Modal
      open={open}
      title={fromHistory ? `Struk #${padNo(txn.no)}` : `Transaksi #${padNo(txn.no)} selesai`}
      subtitle={txn.voided ? 'Transaksi ini sudah dibatalkan (VOID).' : 'Pilih tampilan struk pembeli atau dapur.'}
      onClose={onClose}
      footer={
        <div style={{ width: '100%', display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={() => onOpenPrint(txn, previewMode)}
          >
            <Printer size={16} /> Cetak struk
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={onClose}
          >
            {fromHistory ? 'Tutup' : 'Transaksi baru'}
          </button>
        </div>
      }
    >
      <div className="seg seg-brand" role="tablist" aria-label="Jenis struk">
        <button
          type="button"
          role="tab"
          aria-selected={previewMode === 'customer'}
          onClick={() => setPreviewMode('customer')}
        >
          <ReceiptText size={15} /> Pembeli
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={previewMode === 'kitchen'}
          onClick={() => setPreviewMode('kitchen')}
        >
          <ChefHat size={15} /> Dapur
        </button>
      </div>

      <ReceiptView txn={txn} mode={previewMode} paper={paper} />
    </Modal>
  );
}
