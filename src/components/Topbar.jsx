import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BluetoothConnected,
  ClipboardList,
  Clock,
  Cloud,
  CloudOff,
  Database,
  Download,
  History,
  Printer,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
  User,
  Wallet
} from 'lucide-react';
import { timeOf } from '../utils/format';
import { isNativeAndroid } from '../utils/nativePrint';

export function Topbar({
  storeName,
  session,
  heldCount,
  shiftOpen,
  cloudStatus,
  pendingSyncCount = 0,
  printerStatus = null,
  showInstall,
  onInstall,
  onOpenHeld,
  onOpenShift,
  onOpenHistory,
  onOpenManage,
  onSwitchSession
}) {
  const [clock, setClock] = useState(() => timeOf(Date.now()));
  const nativeApp = isNativeAndroid();

  useEffect(() => {
    const id = setInterval(() => setClock(timeOf(Date.now())), 20000);
    return () => clearInterval(id);
  }, []);

  const cloudMeta =
    pendingSyncCount > 0
      ? { label: `Antri (${pendingSyncCount})`, cls: 'is-warn', Icon: UploadCloud }
      : cloudStatus === 'connected'
        ? { label: 'Online', cls: 'is-ok', Icon: Cloud }
        : cloudStatus === 'needs_schema'
          ? { label: 'Setup SQL', cls: 'is-warn', Icon: Database }
          : cloudStatus === 'connecting'
            ? { label: 'Sync...', cls: 'is-busy', Icon: RefreshCw }
            : { label: 'Offline', cls: 'is-muted', Icon: CloudOff };

  const CloudIcon = cloudMeta.Icon;
  const isOwner = session?.role === 'owner';
  const printerConnected = Boolean(printerStatus?.connected);

  return (
    <header className="topbar">
      <div className="topbar-main-row">
        <div className="brand">
          <img className="brand-logo" src="/assets/logo-dapur-cilok.webp" alt="Dapur Cilok" />
          <div className="brand-text">
            <h1 className="brand-title">{storeName || 'Dapur Cilok'}</h1>
            <div className="brand-meta">
              <span className="status-chip">
                <Clock size={11} />
                <span className="num">{clock}</span>
              </span>

              <span className={`status-chip ${cloudMeta.cls}`}>
                <CloudIcon size={11} className={cloudStatus === 'connecting' && pendingSyncCount === 0 ? 'spin' : ''} />
                <span>{cloudMeta.label}</span>
              </span>

              {nativeApp && (
                <button
                  type="button"
                  className={`status-chip status-chip-btn ${printerConnected ? 'is-ok' : 'is-muted'}`}
                  onClick={() => (isOwner ? onOpenManage?.() : onOpenShift?.())}
                  title={printerConnected ? `Printer terhubung: ${printerStatus?.name || ''}` : 'Printer belum terhubung'}
                >
                  {printerConnected ? <BluetoothConnected size={11} /> : <Printer size={11} />}
                  <span className="status-printer-txt">
                    {printerConnected ? (printerStatus?.name || 'Printer OK') : 'Printer'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="session-pill session-pill-mobile"
          onClick={onSwitchSession}
          aria-label="Ganti kasir"
          title="Ketuk untuk ganti kasir atau mode"
        >
          <span className={`session-avatar ${isOwner ? 'is-owner' : ''}`}>
            {isOwner ? <ShieldCheck size={14} /> : <User size={14} />}
          </span>
          <span className="session-copy">
            <strong>{session?.name}</strong>
            <span className="session-role-sub">{isOwner ? 'Owner' : 'Staf'}</span>
          </span>
          <ArrowLeftRight size={13} className="session-switch-ic" />
        </button>
      </div>

      <nav className="topbar-actions" aria-label="Menu kasir">
        <button
          type="button"
          className={`btn-top ${heldCount > 0 ? 'is-amber' : ''}`}
          onClick={onOpenHeld}
          aria-label="Antrian tersimpan"
        >
          <span className="btn-top-ic ic-amber">
            <ClipboardList size={15} />
          </span>
          <span className="btn-top-label">Antrian</span>
          {heldCount > 0 && <span className="top-badge">{heldCount}</span>}
        </button>

        <button
          type="button"
          className={`btn-top ${shiftOpen ? 'is-green' : ''}`}
          onClick={onOpenShift}
          aria-label="Shift dan kas laci"
        >
          <span className="btn-top-ic ic-green">
            <Wallet size={15} />
          </span>
          <span className="btn-top-label">Shift & Kas</span>
          {shiftOpen && <span className="top-live-dot" aria-label="Shift aktif" />}
        </button>

        <button
          type="button"
          className="btn-top"
          onClick={onOpenHistory}
          aria-label="Riwayat dan laporan"
        >
          <span className="btn-top-ic ic-blue">
            <History size={15} />
          </span>
          <span className="btn-top-label">{isOwner ? 'Laporan' : 'Riwayat'}</span>
        </button>

        {isOwner && (
          <button
            type="button"
            className="btn-top"
            onClick={onOpenManage}
            aria-label="Kelola menu dan toko"
          >
            <span className="btn-top-ic ic-brand">
              <SlidersHorizontal size={15} />
            </span>
            <span className="btn-top-label">Kelola</span>
          </button>
        )}

        {showInstall && (
          <button
            type="button"
            className="btn-top"
            onClick={onInstall}
            aria-label="Pasang aplikasi"
          >
            <span className="btn-top-ic ic-neutral">
              <Download size={15} />
            </span>
            <span className="btn-top-label">Pasang</span>
          </button>
        )}

        <button
          type="button"
          className="session-pill session-pill-desktop"
          onClick={onSwitchSession}
          aria-label="Ganti kasir"
          title="Klik untuk ganti kasir atau mode"
        >
          <span className={`session-avatar ${isOwner ? 'is-owner' : ''}`}>
            {isOwner ? <ShieldCheck size={15} /> : <User size={15} />}
          </span>
          <span className="session-copy">
            <strong>{session?.name}</strong>
            <span className="session-role-sub">{isOwner ? 'Owner' : 'Karyawan'}</span>
          </span>
          <ArrowLeftRight size={13} className="session-switch-ic" />
        </button>
      </nav>
    </header>
  );
}
