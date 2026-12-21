import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Delete, Monitor, QrCode, X } from 'lucide-react';
import { fmtNum, fmtRp, quickAmounts } from '../utils/format';
import { Modal } from './Modal';

export function PayModal({ open, total, itemCount, onClose, onConfirm, onShowCustomerView }) {
  const [method, setMethod] = useState('tunai');
  const [cash, setCash] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setMethod('tunai');
      setCash(0);
      setZoomOpen(false);
    }
  }, [open, total]);

  const amounts = quickAmounts(total);
  const diff = cash - total;
  const canConfirm = method === 'qris' || cash >= total;

  const tapKey = (k) => {
    setCash((prev) => {
      if (k === 'back') return Math.floor(prev / 10);
      if (k === '000') {
        const next = prev * 1000;
        return next <= 999999999 ? next : prev;
      }
      const d = Number(k);
      if (prev === 0 && d === 0) return 0;
      const next = prev * 10 + d;
      return next <= 999999999 ? next : prev;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canConfirm) return;
    onConfirm({ method, cash: method === 'qris' ? total : cash });
  };

  return (
    <>
      <Modal
        open={open}
        title={fmtRp(total)}
        subtitle={`${itemCount} item · ${method === 'tunai' ? 'Tunai' : 'QRIS'}`}
        onClose={onClose}
        footer={
          <div style={{ display: 'flex', gap: 8, width: '100%' }}>
            {onShowCustomerView && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onShowCustomerView(method === 'qris')}
                title="Tunjukkan total & QRIS layar penuh"
                aria-label="Tunjukkan layar pelanggan"
              >
                <Monitor size={17} />
              </button>
            )}
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1 }}
              disabled={!canConfirm}
              onClick={handleSubmit}
            >
              <CheckCircle2 size={18} />
              {method === 'tunai' ? 'Terima pembayaran' : 'Konfirmasi QRIS diterima'}
            </button>
          </div>
        }
      >
        <div className="seg seg-brand" role="tablist" aria-label="Metode pembayaran">
          <button
            type="button"
            role="tab"
            aria-selected={method === 'tunai'}
            onClick={() => setMethod('tunai')}
          >
            <Banknote size={16} /> Tunai
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={method === 'qris'}
            onClick={() => setMethod('qris')}
          >
            <QrCode size={16} /> QRIS
          </button>
        </div>

        {method === 'tunai' ? (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="cash-box">
              <span>Rp</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                autoFocus
                value={cash > 0 ? fmtNum(cash) : ''}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                  setCash(parseInt(digits || '0', 10));
                }}
              />
            </div>

            <div className="quick-grid">
              {amounts.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={cash === a}
                  onClick={() => setCash(a)}
                >
                  {a === total ? 'Uang pas' : fmtNum(a)}
                </button>
              ))}
            </div>

            <div
              className={`change-banner ${
                cash <= 0 ? 'muted' : diff < 0 ? 'bad' : 'ok'
              }`}
            >
              {cash <= 0
                ? 'Masukkan uang yang diterima'
                : diff < 0
                  ? `Kurang ${fmtRp(-diff)}`
                  : diff === 0
                    ? 'Uang pas'
                    : `Kembalian ${fmtRp(diff)}`}
            </div>

            <div className="keypad" aria-label="Keypad nominal">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'].map((k) => (
                <button key={k} type="button" onClick={() => tapKey(k)} aria-label={k === 'back' ? 'Hapus angka' : k}>
                  {k === 'back' ? <Delete size={18} style={{ margin: '0 auto' }} /> : k}
                </button>
              ))}
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="qris-card"
              onClick={() => setZoomOpen(true)}
              title="Ketuk untuk perbesar QRIS"
            >
              <img src="/assets/qris-dapur-cilok.jpg" alt="QRIS Dapur Cilok" />
              <span className="hint">Ketuk gambar untuk memperbesar · NMID ID1024335917232</span>
            </button>
            <p className="hint" style={{ textAlign: 'center' }}>
              Pastikan dana masuk sebesar <strong className="num">{fmtRp(total)}</strong> sebelum menekan konfirmasi.
            </p>
          </div>
        )}
      </Modal>

      {zoomOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 95, background: 'rgba(20,15,12,0.88)' }}
          onClick={() => setZoomOpen(false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              padding: 18,
              maxWidth: 380,
              width: '92vw',
              textAlign: 'center',
              position: 'relative',
              animation: 'dialogIn 0.2s var(--ease-out)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="icon-btn"
              style={{ position: 'absolute', top: 10, right: 10 }}
              onClick={() => setZoomOpen(false)}
              aria-label="Tutup QRIS"
            >
              <X size={20} />
            </button>
            <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: 20, marginBottom: 10 }}>
              {fmtRp(total)}
            </div>
            <img
              src="/assets/qris-dapur-cilok.jpg"
              alt="QRIS Dapur Cilok diperbesar"
              style={{ width: '100%', borderRadius: 12, display: 'block' }}
            />
          </div>
        </div>
      )}
    </>
  );
}
