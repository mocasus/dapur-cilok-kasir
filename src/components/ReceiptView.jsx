import { useMemo } from 'react';
import { dateReceipt, fmtNum, fmtRp, getOrderTypeLabel, padNo, timeOf } from '../utils/format';
import { generateQrDataUrl } from '../utils/qr';

export function CustomerReceipt({ txn, paper = '58' }) {
  const qrUrl = useMemo(() => (txn?.qrText ? generateQrDataUrl(txn.qrText, 8, 4) : ''), [txn?.qrText]);
  if (!txn) return null;
  const itemCount = txn.items.reduce((s, i) => s + i.qty, 0);
  const footer = txn.store?.footer || 'Terima kasih sudah mampir! Sampai jumpa lagi.';
  const showLogo = txn.store?.showLogoInReceipt !== false;

  return (
    <div className={`receipt-paper paper-${paper}`}>
      <div className="rcpt">
        {showLogo ? (
          <div className="rcpt-logo-wrap">
            <img
              src="/assets/logo-dapur-cilok.webp"
              alt={txn.store?.name || 'Dapur Cilok'}
              className="rcpt-logo"
            />
          </div>
        ) : (
          <div className="rcpt-store">{txn.store?.name || 'Dapur Cilok'}</div>
        )}
        {txn.store?.addr && <div className="rcpt-addr">{txn.store.addr}</div>}
        {txn.store?.phone && <div className="rcpt-addr">Telp. {txn.store.phone}</div>}
        <div className="rcpt-rule" />
        <div className="rcpt-meta">
          <span>Antrian #{padNo(txn.no)}</span>
          <span>{timeOf(txn.at)}</span>
        </div>
        <div className="rcpt-meta">
          <span>{dateReceipt(txn.at)}</span>
          <span>{txn.method || 'Tunai'}</span>
        </div>
        <div className="rcpt-meta">
          <span>Tipe</span>
          <span>{getOrderTypeLabel(txn.orderType)}</span>
        </div>
        {txn.customerName && (
          <div className="rcpt-meta">
            <span>Pemesan</span>
            <span>{txn.customerName}</span>
          </div>
        )}
        {txn.cashier && (
          <div className="rcpt-meta">
            <span>Kasir</span>
            <span>{txn.cashier}</span>
          </div>
        )}
        {txn.voided && (
          <div className="rcpt-void">
            DIBATALKAN (VOID)
            {txn.voidReason ? <div style={{ fontWeight: 400, fontSize: 10 }}>{txn.voidReason}</div> : null}
          </div>
        )}
        <div className="rcpt-rule" />
        <ul className="rcpt-items">
          {txn.items.map((it, idx) => {
            const unitPrice = Number(it.unitPrice ?? it.price) || 0;
            return (
              <li key={idx}>
                <div className="ri-row">
                  <span>{it.qty}× {it.name}</span>
                  <span>{fmtNum(unitPrice * it.qty)}</span>
                </div>
                {it.qty > 1 && <div className="ri-unit">{fmtNum(unitPrice)} × {it.qty}</div>}
                {it.note && <div className="ri-note">{it.note}</div>}
              </li>
            );
          })}
        </ul>
        <div className="rcpt-rule" />
        <div className="rcpt-row">
          <span>Subtotal ({itemCount} item)</span>
          <span>{fmtNum(txn.subtotal)}</span>
        </div>
        {txn.discount > 0 && (
          <div className="rcpt-row">
            <span>Diskon</span>
            <span>- {fmtNum(txn.discount)}</span>
          </div>
        )}
        <div className="rcpt-total-box">
          <div className="rcpt-row rcpt-total">
            <span>TOTAL</span>
            <span>{fmtRp(txn.total)}</span>
          </div>
        </div>
        <div className="rcpt-row">
          <span>{txn.method === 'QRIS' ? 'QRIS' : 'Tunai'}</span>
          <span>{fmtNum(txn.cash)}</span>
        </div>
        <div className="rcpt-row">
          <span>Kembali</span>
          <span>{txn.method === 'QRIS' ? '-' : fmtNum(txn.change)}</span>
        </div>
        <div className="rcpt-rule" />
        <div className="rcpt-footer">{footer}</div>
        {txn.wifiText && <div className="rcpt-wifi">{txn.wifiText}</div>}
        {qrUrl && (
          <>
            <div className="rcpt-qr">
              <img src={qrUrl} alt="Kode QR" />
            </div>
            <div className="rcpt-qr-cap">{txn.qrCaption || 'Scan untuk info'}</div>
          </>
        )}
      </div>
    </div>
  );
}

export function KitchenTicket({ txn, paper = '58' }) {
  if (!txn) return null;
  const totalQty = txn.items.reduce((s, i) => s + i.qty, 0);

  return (
    <div className={`receipt-paper paper-${paper}`}>
      <div className="rcpt">
        <div className="kt-head">
          <div className="kt-tag">STRUK DAPUR</div>
          <div className="kt-queue">#{padNo(txn.no || 0)}</div>
          <div className="kt-type">{getOrderTypeLabel(txn.orderType)}</div>
          {txn.customerName && <div className="kt-name">{txn.customerName}</div>}
        </div>
        <div className="rcpt-rule-solid" />
        <div className="rcpt-meta">
          <span>{dateReceipt(txn.at || Date.now())}</span>
          <span>{timeOf(txn.at || Date.now())}</span>
        </div>
        {txn.cashier && (
          <div className="rcpt-meta">
            <span>Kasir</span>
            <span>{txn.cashier}</span>
          </div>
        )}
        <div className="rcpt-rule" />
        <ul className="kt-items">
          {txn.items.map((it, idx) => (
            <li key={idx}>
              <div className="kt-item-title">{it.qty}× {it.name}</div>
              {it.note && <div className="kt-item-note">▸ {it.note}</div>}
            </li>
          ))}
        </ul>
        <div className="rcpt-rule-solid" />
        <div className="kt-foot">
          <span>Total Porsi</span>
          <span>{totalQty} item</span>
        </div>
      </div>
    </div>
  );
}

export function ReceiptView({ txn, mode = 'customer', paper = '58' }) {
  if (!txn) return null;
  if (mode === 'kitchen') return <KitchenTicket txn={txn} paper={paper} />;
  if (mode === 'both') {
    return (
      <>
        <CustomerReceipt txn={txn} paper={paper} />
        <div className="print-page-break" />
        <KitchenTicket txn={txn} paper={paper} />
      </>
    );
  }
  return <CustomerReceipt txn={txn} paper={paper} />;
}
