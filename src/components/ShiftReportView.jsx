import { dateReceipt, fmtNum, fmtRp, timeOf } from '../utils/format';

export function ShiftReportView({ report, store = {}, paper = '58' }) {
  if (!report) return null;
  const now = report.closedAt || Date.now();
  const hasActual = report.actualCash !== null && report.actualCash !== undefined;
  const diff = hasActual
    ? Number(report.diffCash ?? (report.actualCash - (report.expectedCash || 0)))
    : 0;

  return (
    <div className={`receipt-paper paper-${paper || '58'}`}>
      <div className="rcpt">
        <div className="kt-head">
          <div className="kt-tag">Z-REPORT / REKAP KAS</div>
        </div>
        <div className="rcpt-store" style={{ marginTop: 4 }}>{store.name || 'Dapur Cilok'}</div>
        <div className="rcpt-rule-solid" />
        <div className="rcpt-meta">
          <span>Status</span>
          <strong>{report.status === 'closed' ? 'TUTUP SHIFT' : 'SEMENTARA'}</strong>
        </div>
        <div className="rcpt-meta">
          <span>Tanggal</span>
          <span>{dateReceipt(report.openedAt || now)}</span>
        </div>
        <div className="rcpt-meta">
          <span>Buka</span>
          <span>{timeOf(report.openedAt || now)} ({report.openedBy || '-'})</span>
        </div>
        {report.closedAt && (
          <div className="rcpt-meta">
            <span>Tutup</span>
            <span>{timeOf(report.closedAt)} ({report.closedBy || '-'})</span>
          </div>
        )}
        <div className="rcpt-rule" />
        <div className="rcpt-row">
          <span>Modal Awal</span>
          <span className="num">{fmtRp(report.openingCash || 0)}</span>
        </div>
        <div className="rcpt-row">
          <span>Penjualan Tunai</span>
          <span className="num">{fmtRp(report.salesTunai || 0)}</span>
        </div>
        <div className="rcpt-row">
          <span>Penjualan QRIS</span>
          <span className="num">{fmtRp(report.salesQris || 0)}</span>
        </div>
        <div className="rcpt-row" style={{ fontWeight: 700 }}>
          <span>Total Omzet</span>
          <span className="num">{fmtRp(report.salesTotal || 0)}</span>
        </div>
        <div className="rcpt-row">
          <span>Trx Aktif / Void</span>
          <span>{report.txnCount || 0} / {report.voidCount || 0}</span>
        </div>
        <div className="rcpt-rule" />
        <div className="rcpt-row">
          <span>Kas Keluar</span>
          <span className="num">-{fmtRp(report.cashOutTotal || 0)}</span>
        </div>
        {(report.cashInTotal || 0) > 0 && (
          <div className="rcpt-row">
            <span>Kas Masuk</span>
            <span className="num">+{fmtRp(report.cashInTotal || 0)}</span>
          </div>
        )}
        {Array.isArray(report.movements) && report.movements.length > 0 && (
          <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {report.movements.map((cm) => (
              <div key={cm.id} className="rcpt-row" style={{ fontSize: 10, color: '#444' }}>
                <span>{cm.category}{cm.note ? `: ${cm.note}` : ''}</span>
                <span className="num">{cm.type === 'in' ? '+' : '-'}{fmtNum(cm.amount || 0)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="rcpt-total-box">
          <div className="rcpt-row" style={{ fontWeight: 700 }}>
            <span>Est. Uang Laci</span>
            <span className="num">{fmtRp(report.expectedCash || 0)}</span>
          </div>
          {hasActual && (
            <>
              <div className="rcpt-row">
                <span>Uang Fisik</span>
                <span className="num">{fmtRp(report.actualCash)}</span>
              </div>
              <div className="rcpt-row" style={{ fontWeight: 700 }}>
                <span>Selisih</span>
                <span className="num">
                  {diff === 0 ? 'PAS (Rp 0)' : diff > 0 ? `+${fmtRp(diff)}` : `-${fmtRp(-diff)}`}
                </span>
              </div>
            </>
          )}
        </div>
        {report.note && (
          <div className="rcpt-addr" style={{ textAlign: 'left', marginBottom: 4 }}>
            Catatan: {report.note}
          </div>
        )}
        <div className="rcpt-footer">
          Dicetak: {dateReceipt(Date.now())} {timeOf(Date.now())}
        </div>
      </div>
    </div>
  );
}
