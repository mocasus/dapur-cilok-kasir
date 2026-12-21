import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ChefHat, Loader2, Printer, ReceiptText, RotateCw } from 'lucide-react';
import { padNo } from '../utils/format';
import { Modal } from './Modal';
import { ReceiptView } from './ReceiptView';

export function ReceiptModal({
  open,
  txn,
  paper,
  fromHistory,
  initialMode = 'customer',
  autoPrintStatus = null,
  onRetryAutoPrint,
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
      {autoPrintStatus && autoPrintStatus.state !== 'idle' && (
        <div
          className="print-help-box"
          style={{
            background:
              autoPrintStatus.state === 'ok'
                ? 'var(--green-soft)'
                : autoPrintStatus.state === 'error'
                  ? 'var(--danger-soft)'
                  : 'var(--brand-soft)',
            borderColor:
              autoPrintStatus.state === 'ok'
                ? '#bbf7d0'
                : autoPrintStatus.state === 'error'
                  ? '#fecaca'
                  : 'var(--brand-border)',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 12.5,
              fontWeight: 600,
              color:
                autoPrintStatus.state === 'ok'
                  ? 'var(--green)'
                  : autoPrintStatus.state === 'error'
                    ? 'var(--danger)'
                    : 'var(--brand)'
            }}
          >
            {autoPrintStatus.state === 'printing' && <Loader2 size={15} className="spin" />}
            {autoPrintStatus.state === 'ok' && <CheckCircle2 size={15} />}
            {autoPrintStatus.state === 'error' && <AlertCircle size={15} />}
            <span>{autoPrintStatus.message}</span>
          </span>
          {autoPrintStatus.state === 'error' && onRetryAutoPrint && (
            <button
              type="button"
              className="btn-secondary"
              style={{ height: 30, padding: '0 10px', fontSize: 12 }}
              onClick={onRetryAutoPrint}
            >
              <RotateCw size={12} /> Coba lagi
            </button>
          )}
        </div>
      )}

      {!fromHistory && !txn.voided && (
        <div className="rcpt-done-pill">
          <CheckCircle2 size={14} /> Pembayaran diterima
        </div>
      )}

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
