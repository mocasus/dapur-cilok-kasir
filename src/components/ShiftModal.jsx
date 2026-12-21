import { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Printer,
  Share2,
  Trash2,
  Wallet
} from 'lucide-react';
import { CASH_OUT_CATEGORIES } from '../data/defaults';
import { copyTextUniversal } from '../utils/clipboard';
import { dateLong, fmtNum, fmtRp, timeOf } from '../utils/format';
import { isNativeAndroid, printShiftReportViaNativeBluetooth } from '../utils/nativePrint';
import { formatPlainShiftText } from '../utils/print';
import { Modal } from './Modal';
import { ShiftReportView } from './ShiftReportView';

export function ShiftModal({
  open,
  activeShift,
  summary,
  shifts,
  store,
  paper,
  cashMovements,
  shiftSchemaMissing,
  onClose,
  onOpenShift,
  onCloseShift,
  onAddCashMovement,
  onDeleteCashMovement,
  onPrintReportBrowser,
  onToast
}) {
  const nativeApp = isNativeAndroid();
  const [tab, setTab] = useState('kas'); // 'kas' | 'riwayat' | 'preview'
  const [openingInput, setOpeningInput] = useState('');
  const [openNote, setOpenNote] = useState('');

  const [outCategory, setOutCategory] = useState(CASH_OUT_CATEGORIES[0]);
  const [outAmount, setOutAmount] = useState('');
  const [outNote, setOutNote] = useState('');

  const [closingMode, setClosingMode] = useState(false);
  const [actualInput, setActualInput] = useState('');
  const [closeNote, setCloseNote] = useState('');
  const [printing, setPrinting] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const reportToPrint = selectedReport || summary;
  const parsedOpening = parseInt(String(openingInput).replace(/\D/g, '') || '0', 10);
  const parsedOutAmount = parseInt(String(outAmount).replace(/\D/g, '') || '0', 10);
  const parsedActual = parseInt(String(actualInput).replace(/\D/g, '') || '0', 10);
  const liveDiff = parsedActual - (summary?.expectedCash || 0);

  const closedShifts = useMemo(
    () => (shifts || []).filter((s) => s.status === 'closed').slice(0, 30),
    [shifts]
  );

  const handleOpenSubmit = (e) => {
    e.preventDefault();
    onOpenShift(parsedOpening, openNote.trim());
    setOpeningInput('');
    setOpenNote('');
  };

  const handleCashOutSubmit = (e) => {
    e.preventDefault();
    if (parsedOutAmount <= 0) {
      onToast?.('Masukkan nominal kas keluar lebih dari Rp 0');
      return;
    }
    onAddCashMovement({
      type: 'out',
      category: outCategory,
      amount: parsedOutAmount,
      note: outNote.trim()
    });
    setOutAmount('');
    setOutNote('');
  };

  const handleCloseSubmit = (e) => {
    e.preventDefault();
    const closed = onCloseShift(parsedActual, closeNote.trim());
    setClosingMode(false);
    setActualInput('');
    setCloseNote('');
    if (closed) {
      setSelectedReport(closed);
      setTab('preview');
    }
  };

  const handlePrintZReport = async (rep) => {
    if (!rep || printing) return;
    if (nativeApp) {
      setPrinting(true);
      try {
        const name = await printShiftReportViaNativeBluetooth(rep, store, paper);
        onToast?.(`Z-Report dicetak ke ${name}`);
      } catch (err) {
        onToast?.(err?.message || 'Gagal cetak Z-Report ke printer Bluetooth.');
      } finally {
        setPrinting(false);
      }
      return;
    }
    onPrintReportBrowser?.(rep);
  };

  const handleShareZReport = async (rep) => {
    if (!rep) return;
    const text = formatPlainShiftText(rep, store);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Rekap Shift / Z-Report Dapur Cilok', text });
        return;
      } catch {
        // fallback copy
      }
    }
    const ok = await copyTextUniversal(text);
    onToast?.(ok ? 'Rekap shift disalin ke clipboard' : 'Gagal menyalin rekap shift');
  };

  return (
    <Modal
      open={open}
      title="Shift & Kas Laci"
      subtitle={
        activeShift
          ? `Shift aktif sejak ${timeOf(activeShift.openedAt)} · ${activeShift.openedBy || 'Kasir'}`
          : 'Rekap hari ini (opsional: buka shift untuk hitung modal & selisih laci).'
      }
      onClose={() => {
        setClosingMode(false);
        setSelectedReport(null);
        setTab('kas');
        onClose();
      }}
      size="wide"
    >
      {shiftSchemaMissing && (
        <div className="print-help-box" style={{ background: 'var(--amber-soft)', borderColor: '#f5dcb0' }}>
          <span className="hint" style={{ color: 'var(--amber)' }}>
            Data shift tersimpan lokal di perangkat ini. Untuk sync antar HP/tablet, jalankan ulang <strong>supabase/schema.sql</strong> terbaru di SQL Editor Supabase.
          </span>
        </div>
      )}

      <div className="seg seg-brand" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'kas'} onClick={() => { setSelectedReport(null); setTab('kas'); }}>
          <Wallet size={14} /> Kas {activeShift ? 'Aktif' : 'Hari Ini'}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>
          <Printer size={14} /> Z-Report
        </button>
        <button type="button" role="tab" aria-selected={tab === 'riwayat'} onClick={() => setTab('riwayat')}>
          <Clock size={14} /> Riwayat ({closedShifts.length})
        </button>
      </div>

      {tab === 'kas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <div className="stat-card">
              <span>Modal awal</span>
              <strong className="num">{fmtRp(summary.openingCash)}</strong>
            </div>
            <div className="stat-card">
              <span>Estimasi uang laci</span>
              <strong className="num" style={{ color: 'var(--brand)' }}>{fmtRp(summary.expectedCash)}</strong>
            </div>
            <div className="stat-card">
              <span>Penjualan Tunai</span>
              <strong className="num">{fmtRp(summary.salesTunai)}</strong>
            </div>
            <div className="stat-card">
              <span>Penjualan QRIS</span>
              <strong className="num">{fmtRp(summary.salesQris)}</strong>
            </div>
            <div className="stat-card">
              <span>Total Omzet ({summary.txnCount} trx)</span>
              <strong className="num">{fmtRp(summary.salesTotal)}</strong>
            </div>
            <div className="stat-card">
              <span>Kas Keluar</span>
              <strong className="num" style={{ color: summary.cashOutTotal > 0 ? 'var(--danger)' : undefined }}>
                {summary.cashOutTotal > 0 ? `-${fmtRp(summary.cashOutTotal)}` : fmtRp(0)}
              </strong>
            </div>
          </div>

          {!activeShift ? (
            <form className="store-card" onSubmit={handleOpenSubmit}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={15} color="var(--green)" /> Buka Shift (Opsional)
              </h3>
              <p className="hint">Isi modal awal uang receh di laci supaya nanti saat tutup shift selisihnya terhitung otomatis.</p>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="openCashInput">Modal awal (Rp)</label>
                  <input
                    id="openCashInput"
                    className="input num"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={parsedOpening > 0 ? fmtNum(parsedOpening) : ''}
                    onChange={(e) => setOpeningInput(e.target.value.replace(/\D/g, '').slice(0, 9))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="openNoteInput">Catatan (opsional)</label>
                  <input
                    id="openNoteInput"
                    className="input"
                    type="text"
                    maxLength={80}
                    placeholder="Mis. Shift pagi"
                    value={openNote}
                    onChange={(e) => setOpenNote(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="btn-primary">
                  <Plus size={15} /> Buka Shift
                </button>
              </div>
            </form>
          ) : !closingMode ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setActualInput(String(summary.expectedCash || 0));
                  setClosingMode(true);
                }}
              >
                <Lock size={15} /> Tutup Shift & Hitung Laci
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={printing}
                onClick={() => handlePrintZReport(summary)}
              >
                <Printer size={15} /> {printing ? 'Mencetak...' : 'Cetak Z-Report'}
              </button>
            </div>
          ) : (
            <form className="store-card" style={{ borderColor: 'var(--brand)', background: 'var(--brand-soft)' }} onSubmit={handleCloseSubmit}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Lock size={15} /> Tutup Shift
              </h3>
              <p className="hint">Hitung uang tunai fisik di laci. Estimasi sistem: <strong className="num">{fmtRp(summary.expectedCash)}</strong></p>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="actualCashInput">Uang fisik di laci (Rp)</label>
                  <input
                    id="actualCashInput"
                    className="input num"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    placeholder="0"
                    value={parsedActual > 0 ? fmtNum(parsedActual) : ''}
                    onChange={(e) => setActualInput(e.target.value.replace(/\D/g, '').slice(0, 9))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="closeNoteInput">Catatan penutupan</label>
                  <input
                    id="closeNoteInput"
                    className="input"
                    type="text"
                    maxLength={100}
                    placeholder="Mis. Uang pas / kurang receh"
                    value={closeNote}
                    onChange={(e) => setCloseNote(e.target.value)}
                  />
                </div>
              </div>
              <div className={`change-banner ${liveDiff === 0 ? 'ok' : liveDiff < 0 ? 'bad' : 'muted'}`}>
                {liveDiff === 0
                  ? 'Uang laci PAS (Rp 0)'
                  : liveDiff > 0
                    ? `Lebih +${fmtRp(liveDiff)}`
                    : `Kurang -${fmtRp(-liveDiff)}`}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="btn-primary">
                  <CheckCircle2 size={15} /> Simpan & Tutup Shift
                </button>
                <button type="button" className="btn-secondary" onClick={() => setClosingMode(false)}>
                  Batal
                </button>
              </div>
            </form>
          )}

          <form className="store-card" onSubmit={handleCashOutSubmit}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ArrowDownCircle size={15} color="var(--danger)" /> Catat Kas Keluar
            </h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {CASH_OUT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="chip"
                  aria-pressed={outCategory === cat}
                  onClick={() => setOutCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="outAmtInput">Nominal (Rp)</label>
                <input
                  id="outAmtInput"
                  className="input num"
                  type="text"
                  inputMode="numeric"
                  placeholder="Contoh: 25.000"
                  value={parsedOutAmount > 0 ? fmtNum(parsedOutAmount) : ''}
                  onChange={(e) => setOutAmount(e.target.value.replace(/\D/g, '').slice(0, 9))}
                />
              </div>
              <div className="field">
                <label htmlFor="outNoteInput">Keterangan</label>
                <input
                  id="outNoteInput"
                  className="input"
                  type="text"
                  maxLength={80}
                  placeholder="Mis. Beli gas 3kg / cabai"
                  value={outNote}
                  onChange={(e) => setOutNote(e.target.value)}
                />
              </div>
            </div>
            <div>
              <button type="submit" className="btn-secondary">
                <Plus size={14} /> Simpan Kas Keluar
              </button>
            </div>

            {summary.movements.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                <div className="sheet-section-title"><span>Catatan kas ({summary.movements.length})</span></div>
                {summary.movements.map((cm) => (
                  <div key={cm.id} className="pm-row" style={{ padding: '8px 10px' }}>
                    <div className="pm-info">
                      <div className="pm-name" style={{ fontSize: 13 }}>
                        {cm.category}{cm.note ? ` · ${cm.note}` : ''}
                      </div>
                      <div className="pm-meta">
                        <span>{timeOf(cm.at)}</span>
                        {cm.cashier && <span>· {cm.cashier}</span>}
                      </div>
                    </div>
                    <strong className="num" style={{ color: cm.type === 'in' ? 'var(--green)' : 'var(--danger)', fontSize: 13 }}>
                      {cm.type === 'in' ? '+' : '-'}{fmtRp(cm.amount)}
                    </strong>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label="Hapus catatan kas"
                      onClick={() => onDeleteCashMovement(cm.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      )}

      {tab === 'preview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-primary"
              disabled={printing}
              onClick={() => handlePrintZReport(reportToPrint)}
            >
              <Printer size={15} /> {printing ? 'Mencetak...' : nativeApp ? 'Cetak Thermal (1-Tap)' : 'Cetak / PDF'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => handleShareZReport(reportToPrint)}
            >
              <Share2 size={15} /> Salin / Bagikan Teks
            </button>
          </div>
          <div>
            <ShiftReportView report={reportToPrint} store={store} paper={paper} />
          </div>
        </div>
      )}

      {tab === 'riwayat' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {closedShifts.length === 0 ? (
            <div className="empty-state" style={{ padding: '28px 12px' }}>
              <strong>Belum ada shift tertutup</strong>
              <span>Setelah tutup shift, riwayat & Z-Report akan tersimpan di sini.</span>
            </div>
          ) : (
            closedShifts.map((sh) => {
              const diff = Number(sh.diffCash || 0);
              return (
                <button
                  key={sh.id}
                  type="button"
                  className="hist-row"
                  onClick={() => {
                    const movs = (cashMovements || []).filter((cm) => cm.shiftId === sh.id);
                    setSelectedReport({ ...sh, movements: movs });
                    setTab('preview');
                  }}
                >
                  <div className="hist-top">
                    <span className="hist-no">{dateLong(sh.openedAt)}</span>
                    <span className="hist-time">{timeOf(sh.openedAt)}–{sh.closedAt ? timeOf(sh.closedAt) : '?'}</span>
                    <span className="hist-total">{fmtRp(sh.salesTotal)}</span>
                  </div>
                  <div className="hist-bottom">
                    <span>Modal {fmtRp(sh.openingCash)}</span>
                    <span>· Kas keluar {fmtRp(sh.cashOutTotal)}</span>
                    <span className={`tag-pill ${diff === 0 ? '' : diff < 0 ? 'void' : 'qris'}`}>
                      Selisih {diff === 0 ? 'PAS' : diff > 0 ? `+${fmtRp(diff)}` : `-${fmtRp(-diff)}`}
                    </span>
                    {sh.closedBy && <span>· {sh.closedBy}</span>}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </Modal>
  );
}
