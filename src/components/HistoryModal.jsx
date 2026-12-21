import { useMemo, useState } from 'react';
import { BarChart3, Ban, Download, ListOrdered, Volume2 } from 'lucide-react';
import { dateLong, dayKey, fmtRp, getOrderTypeLabel, padNo, timeOf } from '../utils/format';
import { buildTransactionsCsv, downloadTextFile } from '../utils/storage';
import { Modal } from './Modal';

export function HistoryModal({
  open,
  txns,
  isOwner,
  ownerPin,
  onClose,
  onSelectTxn,
  onVoidTxn,
  onCallQueue
}) {
  const [tab, setTab] = useState('list');
  const [period, setPeriod] = useState('today');
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidPin, setVoidPin] = useState('');
  const [voidErr, setVoidErr] = useState('');

  const today = dayKey();
  const yesterday = dayKey(Date.now() - 86400000);
  const sevenDaysAgo = Date.now() - 6 * 86400000;

  const filteredTxns = useMemo(() => {
    return [...txns]
      .filter((t) => {
        if (period === 'today') return dayKey(t.at) === today;
        if (period === '7d') return t.at >= sevenDaysAgo;
        return true;
      })
      .sort((a, b) => b.at - a.at);
  }, [txns, period, today, sevenDaysAgo]);

  const stats = useMemo(() => {
    const active = filteredTxns.filter((t) => !t.voided);
    const voided = filteredTxns.filter((t) => t.voided);
    const total = active.reduce((s, t) => s + t.total, 0);
    const tunai = active.filter((t) => t.method !== 'QRIS').reduce((s, t) => s + t.total, 0);
    const qris = active.filter((t) => t.method === 'QRIS').reduce((s, t) => s + t.total, 0);

    const itemMap = new Map();
    active.forEach((t) => {
      t.items.forEach((i) => {
        const cur = itemMap.get(i.name) || { name: i.name, qty: 0, revenue: 0 };
        cur.qty += i.qty;
        cur.revenue += (Number(i.unitPrice ?? i.price) || 0) * i.qty;
        itemMap.set(i.name, cur);
      });
    });
    const topItems = [...itemMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 8);
    const maxQty = topItems[0]?.qty || 1;

    return { activeCount: active.length, voidCount: voided.length, total, tunai, qris, topItems, maxQty };
  }, [filteredTxns]);

  const groups = useMemo(() => {
    const map = new Map();
    filteredTxns.forEach((t) => {
      const k = dayKey(t.at);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    });
    return [...map.entries()];
  }, [filteredTxns]);

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(filteredTxns);
    downloadTextFile(`dapur-cilok-transaksi-${period}-${today}.csv`, csv, 'text/csv');
  };

  const submitVoid = (e) => {
    e.preventDefault();
    if (!voidTarget) return;
    if (ownerPin && voidPin !== ownerPin) {
      setVoidErr('PIN owner salah.');
      return;
    }
    if (!voidReason.trim()) {
      setVoidErr('Isi alasan pembatalan transaksi.');
      return;
    }
    onVoidTxn(voidTarget.id, voidReason.trim());
    setVoidTarget(null);
    setVoidReason('');
    setVoidPin('');
    setVoidErr('');
  };

  return (
    <>
      <Modal
        open={open}
        title={isOwner ? 'Riwayat & Laporan' : 'Riwayat Transaksi'}
        subtitle="Ketuk transaksi untuk cetak ulang struk pembeli atau dapur."
        onClose={onClose}
        size="wide"
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          {isOwner && (
            <div className="seg seg-brand" style={{ minWidth: 210 }} role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>
                <ListOrdered size={14} /> Riwayat
              </button>
              <button type="button" role="tab" aria-selected={tab === 'report'} onClick={() => setTab('report')}>
                <BarChart3 size={14} /> Laporan
              </button>
            </div>
          )}

          <div className="seg" style={{ minWidth: 210 }} role="group" aria-label="Filter periode">
            <button type="button" aria-pressed={period === 'today'} onClick={() => setPeriod('today')}>
              Hari ini
            </button>
            <button type="button" aria-pressed={period === '7d'} onClick={() => setPeriod('7d')}>
              7 hari
            </button>
            <button type="button" aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>
              Semua
            </button>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span>Transaksi</span>
            <strong>{stats.activeCount}</strong>
          </div>
          {isOwner ? (
            <>
              <div className="stat-card">
                <span>Omzet bersih</span>
                <strong style={{ color: 'var(--brand)' }}>{fmtRp(stats.total)}</strong>
              </div>
              <div className="stat-card">
                <span>Void / batal</span>
                <strong>{stats.voidCount}</strong>
              </div>
            </>
          ) : (
            <div className="stat-card">
              <span>Dibatalkan</span>
              <strong>{stats.voidCount}</strong>
            </div>
          )}
        </div>

        {isOwner && tab === 'report' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <div className="stat-card">
                <span>Tunai</span>
                <strong>{fmtRp(stats.tunai)}</strong>
              </div>
              <div className="stat-card">
                <span>QRIS</span>
                <strong>{fmtRp(stats.qris)}</strong>
              </div>
            </div>

            <div className="store-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>Menu terlaris</h3>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: 34, padding: '0 11px', fontSize: 12.5 }}
                  disabled={!filteredTxns.length}
                  onClick={handleExportCsv}
                >
                  <Download size={14} /> Export CSV
                </button>
              </div>
              {stats.topItems.length === 0 ? (
                <p className="hint">Belum ada transaksi aktif pada periode ini.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {stats.topItems.map((item) => (
                    <div key={item.name} className="bar-row">
                      <div className="bar-top">
                        <span>{item.name}</span>
                        <span className="num">{item.qty} terjual · {fmtRp(item.revenue)}</span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{ width: `${Math.round((item.qty / stats.maxQty) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : groups.length === 0 ? (
          <div className="empty-state" style={{ padding: '32px 12px' }}>
            <strong>Belum ada transaksi</strong>
            <span>Transaksi selesai pada periode ini akan muncul di sini.</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {isOwner && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: 34, padding: '0 11px', fontSize: 12.5 }}
                  onClick={handleExportCsv}
                >
                  <Download size={14} /> Export CSV
                </button>
              </div>
            )}
            {groups.map(([k, arr]) => {
              const label = k === today ? 'Hari ini' : k === yesterday ? 'Kemarin' : dateLong(arr[0].at);
              const daySum = arr.filter((x) => !x.voided).reduce((s, x) => s + x.total, 0);
              return (
                <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="hist-day">
                    <span>{label}</span>
                    {isOwner && <span className="num">{fmtRp(daySum)}</span>}
                  </div>
                  {arr.map((t) => (
                    <div
                      key={t.id}
                      style={{ display: 'flex', alignItems: 'stretch', gap: 6 }}
                    >
                      <button
                        type="button"
                        className={`hist-row ${t.voided ? 'voided' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => onSelectTxn(t)}
                      >
                        <div className="hist-top">
                          <span className="hist-no">#{padNo(t.no)}</span>
                          <span className="hist-time">{timeOf(t.at)}</span>
                          {t.voided && <span className="tag-pill void">VOID</span>}
                          <span className="hist-total">{fmtRp(t.total)}</span>
                        </div>
                        <div className="hist-bottom">
                          <span className={`tag-pill ${t.method === 'QRIS' ? 'qris' : ''}`}>{t.method}</span>
                          <span className={`tag-pill ${t.orderType === 'takeaway' ? 'takeaway' : ''}`}>
                            {getOrderTypeLabel(t.orderType)}
                          </span>
                          {t.customerName && <strong>{t.customerName}</strong>}
                          <span>· {t.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</span>
                          {t.cashier && <span>· {t.cashier}</span>}
                        </div>
                        {t.voided && t.voidReason && (
                          <div style={{ fontSize: 11.5, color: 'var(--danger)' }}>Alasan: {t.voidReason}</div>
                        )}
                      </button>

                      {!t.voided && dayKey(t.at) === today && onCallQueue && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ alignSelf: 'center', border: '1px solid var(--line)', borderRadius: 10 }}
                          title="Panggil nomor antrian dengan suara"
                          aria-label={`Panggil antrian #${padNo(t.no)}`}
                          onClick={() => onCallQueue({ no: t.no, customerName: t.customerName })}
                        >
                          <Volume2 size={16} />
                        </button>
                      )}

                      {isOwner && !t.voided && (
                        <button
                          type="button"
                          className="icon-btn danger"
                          style={{ alignSelf: 'center', border: '1px solid var(--line)', borderRadius: 10 }}
                          title="Batalkan (Void) transaksi"
                          aria-label={`Void transaksi #${padNo(t.no)}`}
                          onClick={() => {
                            setVoidTarget(t);
                            setVoidReason('');
                            setVoidPin('');
                            setVoidErr('');
                          }}
                        >
                          <Ban size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <Modal
        open={!!voidTarget}
        title={voidTarget ? `Void transaksi #${padNo(voidTarget.no)}` : 'Void transaksi'}
        subtitle="Transaksi tidak dihapus, hanya ditandai VOID dan dikeluarkan dari omzet."
        onClose={() => setVoidTarget(null)}
        zIndex={85}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setVoidTarget(null)}>
              Batal
            </button>
            <button type="button" className="btn-danger" onClick={submitVoid}>
              Konfirmasi VOID
            </button>
          </>
        }
      >
        <form onSubmit={submitVoid} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label htmlFor="voidReason">Alasan pembatalan <span className="req">*</span></label>
            <input
              id="voidReason"
              className="input"
              type="text"
              maxLength={100}
              placeholder="Contoh: salah input pesanan / pembeli batal"
              value={voidReason}
              onChange={(e) => {
                setVoidReason(e.target.value);
                setVoidErr('');
              }}
            />
          </div>
          {ownerPin && (
            <div className="field">
              <label htmlFor="voidPin">Konfirmasi PIN owner <span className="req">*</span></label>
              <input
                id="voidPin"
                className="input num"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••"
                value={voidPin}
                onChange={(e) => {
                  setVoidPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setVoidErr('');
                }}
              />
            </div>
          )}
          {voidErr && <p className="form-error">{voidErr}</p>}
        </form>
      </Modal>
    </>
  );
}
