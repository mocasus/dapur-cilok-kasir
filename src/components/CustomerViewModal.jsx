import { useEffect, useState } from 'react';
import { CheckCircle2, EyeOff, QrCode, ShoppingBag, Utensils, X } from 'lucide-react';
import { fmtRp, getOrderTypeLabel } from '../utils/format';

export function CustomerViewModal({
  open,
  storeName,
  orderType,
  customerName,
  cartSummary,
  defaultShowQris = false,
  onClose,
  onConfirmQris
}) {
  const [showQris, setShowQris] = useState(defaultShowQris);

  useEffect(() => {
    if (open) setShowQris(defaultShowQris);
  }, [open, defaultShowQris]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const { lines = [], count = 0, subtotal = 0, discount = 0, total = 0 } = cartSummary || {};

  return (
    <div
      className="cv-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tampilan total untuk pelanggan"
    >
      <div className="cv-shell">
        <header className="cv-head">
          <div className="cv-brand">
            <img src="/assets/logo-dapur-cilok.webp" alt="Dapur Cilok" />
            <div>
              <strong>{storeName || 'Dapur Cilok'}</strong>
              <span>
                {orderType === 'takeaway' ? <ShoppingBag size={12} /> : <Utensils size={12} />}
                {getOrderTypeLabel(orderType)}
                {customerName ? ` · ${customerName}` : ''}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn cv-close"
            onClick={onClose}
            aria-label="Tutup layar pelanggan"
          >
            <X size={20} />
          </button>
        </header>

        <main className={`cv-body ${showQris ? 'with-qris' : ''}`}>
          <section className="cv-total-panel">
            <span className="cv-total-label">Total Pembayaran ({count} item)</span>
            <div className="cv-total-amount num">{fmtRp(total)}</div>

            {lines.length > 0 && (
              <div className="cv-items">
                {lines.map((l) => (
                  <div key={l.lineId} className="cv-item-row">
                    <div className="cv-item-left">
                      <strong>{l.qty}×</strong>
                      <span>
                        {l.product.name}
                        {l.formattedNote ? <small>{l.formattedNote}</small> : null}
                      </span>
                    </div>
                    <span className="num">{fmtRp(l.lineTotal)}</span>
                  </div>
                ))}
                {discount > 0 && (
                  <div className="cv-item-row cv-disc">
                    <span>Subtotal</span>
                    <span className="num">{fmtRp(subtotal)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="cv-item-row cv-disc">
                    <span>Diskon</span>
                    <span className="num">-{fmtRp(discount)}</span>
                  </div>
                )}
              </div>
            )}
          </section>

          {showQris && (
            <section className="cv-qris-panel">
              <div className="cv-qris-card">
                <img src="/assets/qris-dapur-cilok.jpg" alt="QRIS Dapur Cilok" />
                <span>NMID ID1024335917232 · Pastikan nominal <b>{fmtRp(total)}</b></span>
              </div>
            </section>
          )}
        </main>

        <footer className="cv-foot">
          <button
            type="button"
            className="btn-secondary cv-btn"
            onClick={() => setShowQris((v) => !v)}
          >
            {showQris ? <EyeOff size={17} /> : <QrCode size={17} />}
            {showQris ? 'Sembunyikan QRIS' : 'Tampilkan QRIS'}
          </button>

          {onConfirmQris ? (
            <button
              type="button"
              className="btn-primary cv-btn"
              onClick={onConfirmQris}
            >
              <CheckCircle2 size={17} /> Konfirmasi QRIS diterima
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary cv-btn"
              onClick={onClose}
            >
              Selesai
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
