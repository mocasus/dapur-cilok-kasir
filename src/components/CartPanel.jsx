import { useRef } from 'react';
import { Clock, Edit3, Monitor, ShoppingBag, Trash2, Utensils, X } from 'lucide-react';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';
import { fmtNum, fmtRp } from '../utils/format';

export function CartPanel({
  open,
  scrimRef,
  onClose,
  orderType,
  customerName,
  cartSummary,
  onOrderTypeChange,
  onCustomerNameChange,
  onUpdateQty,
  onEditLine,
  onDiscountChange,
  onClear,
  onHold,
  onPay,
  onShowCustomerView
}) {
  const { lines, count, subtotal, discount, total } = cartSummary;
  const cartRef = useRef(null);

  useSwipeDismiss({
    axis: 'x',
    enabled: true,
    isOpen: open,
    onDismiss: onClose,
    containerRef: cartRef,
    backdropRef: scrimRef,
    thresholdRatio: 0.32,
    velocityThreshold: 0.5
  });

  return (
    <aside ref={cartRef} className={`cart ${open ? 'open' : ''}`} aria-label="Keranjang pesanan">
      <div className="cart-head">
        <div className="cart-title-row">
          <h2>
            Keranjang <span className="cart-count-pill num">{count}</span>
          </h2>
          <div className="cart-head-actions">
            <button
              type="button"
              className="icon-btn"
              disabled={!count}
              onClick={onShowCustomerView}
              aria-label="Tunjukkan total ke pelanggan"
              title="Tunjukkan total ke pelanggan"
            >
              <Monitor size={16} />
            </button>
            <button
              type="button"
              className="icon-btn danger"
              disabled={!count}
              onClick={onClear}
              aria-label="Kosongkan keranjang"
              title="Kosongkan keranjang"
            >
              <Trash2 size={16} />
            </button>
            <button
              type="button"
              className="icon-btn cart-close"
              onClick={onClose}
              aria-label="Tutup keranjang"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="cart-order-meta">
          <div className="seg seg-brand" role="group" aria-label="Tipe pesanan">
            <button
              type="button"
              aria-pressed={orderType === 'dine_in'}
              onClick={() => onOrderTypeChange('dine_in')}
            >
              <Utensils size={14} /> Makan di tempat
            </button>
            <button
              type="button"
              aria-pressed={orderType === 'takeaway'}
              onClick={() => onOrderTypeChange('takeaway')}
            >
              <ShoppingBag size={14} /> Bungkus
            </button>
          </div>
          <input
            type="text"
            className="customer-input"
            placeholder="Nama pemesan / no. meja (opsional)"
            maxLength={40}
            value={customerName}
            onChange={(e) => onCustomerNameChange(e.target.value)}
          />
        </div>
      </div>

      {lines.length === 0 ? (
        <div className="cart-empty">
          <div className="cart-empty-ic">
            <ShoppingBag size={24} />
          </div>
          <strong>Keranjang masih kosong</strong>
          <span>Ketuk menu di sebelah kiri untuk mulai mencatat pesanan.</span>
        </div>
      ) : (
        <ul className="cart-items">
          {lines.map((line) => (
            <li key={line.lineId} className="cart-item">
              <div className="ci-top">
                <div className="ci-name">{line.product.name}</div>
                <div className="ci-price">{fmtRp(line.lineTotal)}</div>
              </div>
              {line.formattedNote && (
                <div className="ci-note">{line.formattedNote}</div>
              )}
              <div className="ci-controls">
                <button
                  type="button"
                  className="ci-edit-btn"
                  onClick={() => onEditLine(line)}
                >
                  <Edit3 size={13} /> {line.formattedNote ? 'Ubah varian' : 'Level / catatan'}
                </button>

                <div className="stepper">
                  <button
                    type="button"
                    aria-label={`Kurangi ${line.product.name}`}
                    onClick={() => onUpdateQty(line.lineId, -1)}
                  >
                    −
                  </button>
                  <span>{line.qty}</span>
                  <button
                    type="button"
                    aria-label={`Tambah ${line.product.name}`}
                    onClick={() => onUpdateQty(line.lineId, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {lines.length > 0 && (
        <footer className="cart-foot">
          <div className="sum-row">
            <span>Subtotal ({count} item)</span>
            <span className="num">{fmtRp(subtotal)}</span>
          </div>
          <div className="disc-row">
            <label htmlFor="discountInput">Diskon</label>
            <span className="disc-box">
              <span>Rp</span>
              <input
                id="discountInput"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={discount > 0 ? fmtNum(discount) : ''}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                  onDiscountChange(parseInt(digits || '0', 10));
                }}
              />
            </span>
          </div>
          <div className="total-row">
            <span>Total</span>
            <strong>{fmtRp(total)}</strong>
          </div>
          <div className="cart-cta-row">
            <button
              type="button"
              className="btn-hold"
              onClick={onHold}
              title="Simpan pesanan sementara ke Antrian"
            >
              <Clock size={16} /> Hold
            </button>
            <button type="button" className="btn-pay" onClick={onPay}>
              <span>Bayar</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="num">{fmtRp(total)}</span>
                <kbd aria-hidden="true">F4</kbd>
              </span>
            </button>
          </div>
        </footer>
      )}
    </aside>
  );
}
