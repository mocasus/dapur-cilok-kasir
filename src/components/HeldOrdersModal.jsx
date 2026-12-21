import { useEffect, useState } from 'react';
import { ChefHat, Play, Timer, Trash2, Volume2 } from 'lucide-react';
import { fmtRp, getOrderTypeLabel, padNo, timeOf } from '../utils/format';
import { formatElapsedTimer, getTimerTone } from '../utils/queueCall';
import { Modal } from './Modal';

export function HeldOrdersModal({
  open,
  heldOrders,
  store = {},
  onClose,
  onResume,
  onPrintKitchen,
  onCallQueue,
  onDelete
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [callingId, setCallingId] = useState(null);

  useEffect(() => {
    if (!open || heldOrders.length === 0) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open, heldOrders.length]);

  const handleCall = async (h) => {
    if (callingId) return;
    setCallingId(h.id);
    try {
      await onCallQueue?.({ no: h.no, customerName: h.customerName });
    } finally {
      setTimeout(() => setCallingId(null), 900);
    }
  };

  return (
    <Modal
      open={open}
      title="Antrian tersimpan"
      subtitle="Pesanan sementara (Hold) lengkap dengan timer masak & panggilan suara."
      onClose={onClose}
    >
      {heldOrders.length === 0 ? (
        <div className="empty-state" style={{ padding: '28px 12px' }}>
          <strong>Belum ada antrian</strong>
          <span>Gunakan tombol Hold di keranjang saat pembeli mau bayar nanti.</span>
        </div>
      ) : (
        heldOrders.map((h) => {
          const tone = getTimerTone(h.at, nowMs, store.timerWarnMin, store.timerDangerMin);
          const elapsed = formatElapsedTimer(h.at, nowMs);
          return (
            <div key={h.id} className="held-card">
              <div className="hist-top">
                <span className="hist-no">#{padNo(h.no)}</span>
                <span className="tag-pill takeaway">{getOrderTypeLabel(h.orderType)}</span>
                {h.customerName && <strong style={{ fontSize: 13 }}>{h.customerName}</strong>}
                <span className={`timer-pill is-${tone}`} style={{ marginLeft: 'auto' }}>
                  <Timer size={12} />
                  <span className="num">{elapsed}</span>
                </span>
                <span className="hist-time">{timeOf(h.at)}</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>
                {h.items.map((it, idx) => (
                  <div key={idx}>
                    <strong>{it.qty}×</strong> {it.name}
                    {it.note ? <span style={{ color: 'var(--brand)' }}> ({it.note})</span> : null}
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong className="num" style={{ fontFamily: 'var(--display)', fontSize: 15 }}>
                  {fmtRp(h.total)}
                </strong>
                <div className="held-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 10px', fontSize: 12.5 }}
                    disabled={callingId === h.id}
                    onClick={() => handleCall(h)}
                    title="Panggil nomor antrian dengan suara"
                  >
                    <Volume2 size={14} /> {callingId === h.id ? 'Panggil...' : 'Panggil'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 10px', fontSize: 12.5 }}
                    onClick={() => onPrintKitchen(h)}
                  >
                    <ChefHat size={14} /> Dapur
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                    onClick={() => {
                      onResume(h.id);
                      onClose();
                    }}
                  >
                    <Play size={13} /> Lanjut
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label="Hapus antrian"
                    onClick={() => onDelete(h.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })
      )}
    </Modal>
  );
}
