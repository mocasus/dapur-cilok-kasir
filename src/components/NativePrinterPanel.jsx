import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bluetooth,
  BluetoothConnected,
  Check,
  ChevronDown,
  Copy,
  Printer,
  RefreshCw,
  Unplug
} from 'lucide-react';
import { copyTextUniversal } from '../utils/clipboard';

export function NativePrinterPanel({
  printers,
  selectedPrinter,
  status,
  loading,
  connecting,
  printing,
  error,
  errorLogs = [],
  showTestPrint = false,
  testPrintBusy = false,
  onSelectPrinter,
  onRefresh,
  onConnectToggle,
  onTestPrint,
  onToast
}) {
  const [showAllDevices, setShowAllDevices] = useState(false);

  const { thermalPrinters, otherDevices } = useMemo(() => {
    const thermal = [];
    const others = [];
    (printers || []).forEach((p) => {
      const isSelected = selectedPrinter?.address?.toUpperCase() === String(p.address || '').toUpperCase();
      const isConnected = status?.connected && status?.address?.toUpperCase() === String(p.address || '').toUpperCase();
      if (p.isPrinterLikely || isSelected || isConnected) {
        thermal.push(p);
      } else {
        others.push(p);
      }
    });
    return { thermalPrinters: thermal, otherDevices: others };
  }, [printers, selectedPrinter, status]);

  const visibleList = showAllDevices ? [...thermalPrinters, ...otherDevices] : thermalPrinters;

  const isSelectedConnected = Boolean(
    status?.connected &&
      selectedPrinter?.address &&
      status?.address?.toUpperCase() === selectedPrinter.address.toUpperCase()
  );
  const isBusyConnecting = connecting || status?.state === 'connecting';

  const handleCopyLogs = async () => {
    if (!errorLogs.length) return;
    const text = `[${selectedPrinter?.name || 'Printer'} ${selectedPrinter?.address || ''}]\n${error}\n\n${errorLogs.join('\n')}`;
    const ok = await copyTextUniversal(text);
    onToast?.(ok ? 'Log diagnostik disalin' : 'Gagal menyalin log');
  };

  return (
    <div className="printer-card">
      <div className="printer-hero">
        <div
          className={`printer-hero-ic ${
            isSelectedConnected ? 'is-connected' : isBusyConnecting ? 'is-busy' : ''
          }`}
        >
          {isSelectedConnected ? <BluetoothConnected size={20} /> : <Printer size={20} />}
        </div>

        <div className="printer-hero-info">
          <div className="printer-hero-top">
            <strong className="printer-hero-name">
              {selectedPrinter?.name || 'Belum ada printer thermal'}
            </strong>
            <span
              className={`printer-state-pill ${
                isSelectedConnected ? 'on' : isBusyConnecting ? 'busy' : selectedPrinter ? 'ready' : ''
              }`}
            >
              <span className="printer-state-dot" />
              {isSelectedConnected
                ? 'Terhubung'
                : isBusyConnecting
                  ? 'Menghubungkan...'
                  : selectedPrinter
                    ? 'Siap'
                    : 'Belum dipilih'}
            </span>
          </div>
          <div className="printer-hero-sub">
            {selectedPrinter ? (
              <>
                <span className="num">{selectedPrinter.address}</span>
                {isSelectedConnected && status?.method ? (
                  <> · {status.method}</>
                ) : null}
              </>
            ) : (
              'Otomatis mencari printer thermal yang sudah ter-pair.'
            )}
          </div>
        </div>

        <button
          type="button"
          className="icon-btn printer-refresh-btn"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Deteksi ulang printer thermal"
          title="Deteksi ulang"
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {selectedPrinter?.address && (
        <div className="printer-actions">
          <button
            type="button"
            className={isSelectedConnected ? 'btn-secondary printer-act-btn' : 'btn-primary printer-act-btn'}
            disabled={isBusyConnecting || printing || testPrintBusy}
            onClick={onConnectToggle}
          >
            {isSelectedConnected ? <Unplug size={15} /> : <Bluetooth size={15} />}
            {isBusyConnecting
              ? 'Menghubungkan...'
              : isSelectedConnected
                ? 'Putuskan'
                : 'Sambungkan'}
          </button>

          {showTestPrint && (
            <button
              type="button"
              className="btn-secondary printer-act-btn"
              disabled={testPrintBusy || isBusyConnecting || printing}
              onClick={onTestPrint}
            >
              <Printer size={15} />
              {testPrintBusy ? 'Mencetak...' : 'Test Print'}
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="printer-error-card" role="alert">
          <div className="printer-error-head">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
          {errorLogs.length > 0 && (
            <details className="printer-log-details">
              <summary>
                <span>Log teknis ({errorLogs.length})</span>
                <ChevronDown size={13} />
              </summary>
              <pre className="printer-log-pre">{errorLogs.join('\n')}</pre>
              <button type="button" className="btn-text printer-copy-log" onClick={handleCopyLogs}>
                <Copy size={12} /> Salin log
              </button>
            </details>
          )}
        </div>
      )}

      <div className="printer-list-wrap">
        <div className="printer-list-head">
          <span>Printer thermal terdeteksi ({thermalPrinters.length})</span>
          {otherDevices.length > 0 && (
            <button
              type="button"
              className="btn-text"
              onClick={() => setShowAllDevices((v) => !v)}
            >
              {showAllDevices ? 'Sembunyikan non-printer' : `Lainnya (+${otherDevices.length})`}
            </button>
          )}
        </div>

        {visibleList.length === 0 ? (
          <div className="printer-empty">
            <strong>Tidak ada printer thermal terdeteksi</strong>
            <span>
              Nyalakan printer lalu pair di <b>Pengaturan → Bluetooth</b> tablet (PIN biasanya 0000 / 1234), kemudian tekan tombol segarkan.
            </span>
          </div>
        ) : (
          <div className="printer-list">
            {visibleList.map((p) => {
              const isActive = selectedPrinter?.address?.toUpperCase() === String(p.address || '').toUpperCase();
              const isConn = status?.connected && status?.address?.toUpperCase() === String(p.address || '').toUpperCase();
              return (
                <button
                  key={p.address}
                  type="button"
                  className={`printer-row ${isActive ? 'is-selected' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => onSelectPrinter(p)}
                >
                  <div className="printer-row-ic">
                    {isConn ? <BluetoothConnected size={15} /> : <Printer size={15} />}
                  </div>
                  <div className="printer-row-copy">
                    <strong>{p.name}</strong>
                    <span className="num">
                      {p.address}
                      {p.type && p.type !== 'UNKNOWN' ? ` · ${p.type}` : ''}
                      {!p.isPrinterLikely ? ' · Perangkat lain' : ''}
                    </span>
                  </div>
                  <span className={`printer-row-check ${isConn ? 'on' : isActive ? 'selected' : ''}`}>
                    {isConn ? (
                      <>
                        <Check size={12} /> Aktif
                      </>
                    ) : isActive ? (
                      'Dipilih'
                    ) : (
                      'Pilih'
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
