import { useEffect, useState } from 'react';
import { Clock, Download, History, Settings, User, Wallet } from 'lucide-react';
import { timeOf } from '../utils/format';

export function Topbar({
  storeName,
  session,
  heldCount,
  shiftOpen,
  cloudStatus,
  pendingSyncCount = 0,
  showInstall,
  onInstall,
  onOpenHeld,
  onOpenShift,
  onOpenHistory,
  onOpenManage,
  onSwitchSession
}) {
  const [clock, setClock] = useState(() => timeOf(Date.now()));

  useEffect(() => {
    const id = setInterval(() => setClock(timeOf(Date.now())), 20000);
    return () => clearInterval(id);
  }, []);

  const cloudLabel =
    pendingSyncCount > 0
      ? `Antri (${pendingSyncCount})`
      : cloudStatus === 'connected'
        ? 'Cloud'
        : cloudStatus === 'needs_schema'
          ? 'Setup SQL'
          : cloudStatus === 'connecting'
            ? 'Sync...'
            : 'Lokal';

  return (
    <header className="topbar">
      <div className="brand">
        <img className="brand-logo" src="/assets/logo-dapur-cilok.webp" alt="Dapur Cilok" />
        <div className="brand-text">
          <h1 className="brand-title">{storeName || 'Dapur Cilok'}</h1>
          <p className="brand-sub">
            Kasir · {clock} ·{' '}
            <span className={`cloud-dot-label ${cloudStatus === 'connected' ? 'on' : ''}`}>
              {cloudLabel}
            </span>
          </p>
        </div>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="btn-top btn-top-outline"
          onClick={onOpenHeld}
          aria-label="Antrian tersimpan"
        >
          <Clock size={16} />
          <span className="btn-top-label">Antrian</span>
          {heldCount > 0 && <span className="top-badge">{heldCount}</span>}
        </button>

        {showInstall && (
          <button
            type="button"
            className="btn-top btn-top-outline"
            onClick={onInstall}
            aria-label="Pasang aplikasi"
          >
            <Download size={16} />
            <span className="btn-top-label">Pasang</span>
          </button>
        )}

        <button
          type="button"
          className="btn-top btn-top-outline"
          onClick={onOpenShift}
          aria-label="Shift dan kas laci"
        >
          <Wallet size={16} />
          <span className="btn-top-label">Shift</span>
          {shiftOpen && (
            <span
              className="top-badge"
              style={{ background: 'var(--green)', minWidth: 8, width: 8, height: 8, padding: 0 }}
              aria-label="Shift aktif"
            />
          )}
        </button>

        <button
          type="button"
          className="btn-top"
          onClick={onOpenHistory}
          aria-label="Riwayat & laporan"
        >
          <History size={16} />
          <span className="btn-top-label">Riwayat</span>
        </button>

        {session?.role === 'owner' && (
          <button
            type="button"
            className="btn-top"
            onClick={onOpenManage}
            aria-label="Kelola menu dan toko"
          >
            <Settings size={16} />
            <span className="btn-top-label">Kelola</span>
          </button>
        )}

        <button
          type="button"
          className="session-pill"
          onClick={onSwitchSession}
          aria-label="Ganti kasir"
          title="Klik untuk ganti kasir atau mode"
        >
          <User size={15} />
          <span className="session-name-txt"><strong>{session?.name}</strong></span>
          <span className={`role-chip ${session?.role === 'owner' ? 'owner' : ''}`}>
            {session?.role === 'owner' ? 'Owner' : 'Staf'}
          </span>
        </button>
      </div>
    </header>
  );
}
