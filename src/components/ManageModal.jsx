import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bluetooth,
  CheckCircle2,
  Cloud,
  Download,
  Edit3,
  FolderKanban,
  KeyRound,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  Volume2
} from 'lucide-react';
import { APP_VERSION, AUTO_PRINT_MODES, DEFAULT_CATEGORIES, getCategoryMeta, PAPER_DESC, PAPERS } from '../data/defaults';
import { checkForApkUpdate, getInstalledVersion, openApkDownload } from '../utils/appUpdate';
import { dayKey, fmtRp } from '../utils/format';
import {
  connectNativePrinter,
  disconnectNativePrinter,
  getSavedNativePrinter,
  isNativeAndroid,
  listPairedNativePrinters,
  printTestViaNativeBluetooth,
  saveNativePrinter,
  subscribeNativePrinterStatus
} from '../utils/nativePrint';
import { announceQueueOrder } from '../utils/queueCall';
import { btConnect, subscribeBt } from '../utils/print';
import { downloadTextFile, storageAdapter } from '../utils/storage';
import { CategoryEditorModal } from './CategoryEditorModal';
import { CustomSelect } from './CustomSelect';
import { CategoryIcon } from './Icons';
import { Modal } from './Modal';
import { NativePrinterPanel } from './NativePrinterPanel';
import { ProductEditorModal } from './ProductEditorModal';

export function ManageModal({
  open,
  products,
  categories = DEFAULT_CATEGORIES,
  store,
  ownerPin,
  fullState,
  cloudStatus,
  cloudError,
  pendingSyncCount = 0,
  shiftSchemaMissing = false,
  updateProgress = null,
  onInstallUpdate,
  onSyncNow,
  onPushCloud,
  onClose,
  onSaveProduct,
  onDeleteProduct,
  onToggleSoldOut,
  onSaveCategory,
  onDeleteCategory,
  onMoveCategory,
  onSaveStore,
  onChangePin,
  onRestoreState,
  onResetDemo,
  onToast
}) {
  const [tab, setTab] = useState('menu');
  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('Semua');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [confirmDelId, setConfirmDelId] = useState(null);
  const [catEditorOpen, setCatEditorOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [confirmDelCat, setConfirmDelCat] = useState(null);
  const [newCatForProduct, setNewCatForProduct] = useState(null);
  const [selectNewCatInEditor, setSelectNewCatInEditor] = useState(false);

  // Store form
  const [form, setForm] = useState(store);
  const [storeDirty, setStoreDirty] = useState(false);
  const [btInfo, setBtInfo] = useState({ supported: false, connected: false, name: '' });
  const [btBusy, setBtBusy] = useState(false);

  // Native Android printer & update checker state
  const nativeApp = isNativeAndroid();
  const [nativePrinters, setNativePrinters] = useState([]);
  const [selectedPrinter, setSelectedPrinter] = useState(() => getSavedNativePrinter());
  const [nativeStatus, setNativeStatus] = useState({ state: 'disconnected', connected: false, address: '', method: '', logs: [] });
  const [nativeLoading, setNativeLoading] = useState(false);
  const [nativeConnecting, setNativeConnecting] = useState(false);
  const [nativeErr, setNativeErr] = useState('');
  const [nativeErrLogs, setNativeErrLogs] = useState([]);
  const [testPrintBusy, setTestPrintBusy] = useState(false);
  const [installedVer, setInstalledVer] = useState(APP_VERSION);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateErr, setUpdateErr] = useState('');

  // Change PIN form
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPin2, setNewPin2] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinIsErr, setPinIsErr] = useState(false);

  // Reset demo confirm
  const [resetArmed, setResetArmed] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const resetTimer = useRef(null);
  const restoreInputRef = useRef(null);

  useEffect(() => subscribeBt(setBtInfo), []);
  useEffect(() => {
    if (!nativeApp) return undefined;
    return subscribeNativePrinterStatus((st) => setNativeStatus(st));
  }, [nativeApp]);

  useEffect(() => {
    if (open) {
      setForm(store);
      setStoreDirty(false);
      setConfirmDelId(null);
      setConfirmDelCat(null);
      setResetArmed(false);
      setOldPin('');
      setNewPin('');
      setNewPin2('');
      setPinMsg('');
      setUpdateErr('');
      getInstalledVersion().then((v) => setInstalledVer(v.versionName)).catch(() => {});
      if (nativeApp) {
        refreshNativePrinters();
      }
    }
    return () => clearTimeout(resetTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, store]);

  const refreshNativePrinters = async () => {
    if (!nativeApp) return;
    setNativeLoading(true);
    setNativeErr('');
    try {
      const { printers: list, status } = await listPairedNativePrinters();
      setNativePrinters(list);
      if (status) setNativeStatus(status);
      const saved = getSavedNativePrinter();
      const thermalOnly = list.filter((p) => p.isPrinterLikely);
      if (saved && list.some((p) => p.address === saved.address)) {
        setSelectedPrinter(saved);
      } else if (thermalOnly.length > 0) {
        setSelectedPrinter(thermalOnly[0]);
        saveNativePrinter(thermalOnly[0]);
      } else {
        setSelectedPrinter(null);
      }
    } catch (err) {
      setNativeErr(err?.message || 'Gagal membaca daftar printer Bluetooth.');
      setNativeErrLogs(Array.isArray(err?.logs) ? err.logs : []);
    } finally {
      setNativeLoading(false);
    }
  };

  const handleNativeConnectToggle = async () => {
    if (!selectedPrinter?.address || nativeConnecting) return;
    const isConn =
      nativeStatus.connected &&
      nativeStatus.address?.toUpperCase() === selectedPrinter.address.toUpperCase();
    setNativeConnecting(true);
    setNativeErr('');
    setNativeErrLogs([]);
    try {
      if (isConn) {
        await disconnectNativePrinter();
        onToast('Koneksi printer diputus.');
      } else {
        const res = await connectNativePrinter(selectedPrinter.address);
        onToast(`Terhubung ke ${res?.name || selectedPrinter.name} (${res?.method || 'SPP'})`);
      }
    } catch (err) {
      const msg = err?.message || 'Gagal menghubungkan ke printer Bluetooth.';
      setNativeErr(msg);
      setNativeErrLogs(Array.isArray(err?.logs) ? err.logs : []);
      onToast(msg);
    } finally {
      setNativeConnecting(false);
    }
  };

  const handleTestPrint = async () => {
    if (!selectedPrinter?.address) {
      onToast('Pilih printer Bluetooth terlebih dahulu.');
      return;
    }
    setTestPrintBusy(true);
    setNativeErr('');
    setNativeErrLogs([]);
    try {
      const name = await printTestViaNativeBluetooth(form, form.paper || '58', selectedPrinter.address);
      onToast(`Test print berhasil ke ${name}`);
    } catch (err) {
      const msg = err?.message || 'Test print gagal. Cek koneksi printer.';
      setNativeErr(msg);
      setNativeErrLogs(Array.isArray(err?.logs) ? err.logs : []);
      onToast(msg);
    } finally {
      setTestPrintBusy(false);
    }
  };

  const handleCheckUpdate = async () => {
    setUpdateChecking(true);
    setUpdateErr('');
    try {
      const info = await checkForApkUpdate();
      setUpdateInfo(info);
      onToast(
        info.hasUpdate
          ? `Tersedia APK baru v${info.remoteVersion}!`
          : `Sudah versi terbaru (v${info.installedVersion})`
      );
    } catch (err) {
      setUpdateErr(err?.message || 'Gagal memeriksa update APK.');
    } finally {
      setUpdateChecking(false);
    }
  };

  const catCountMap = useMemo(() => {
    const map = new Map();
    products.forEach((p) => map.set(p.cat, (map.get(p.cat) || 0) + 1));
    return map;
  }, [products]);

  const catFilterOptions = useMemo(
    () => [
      {
        value: 'Semua',
        label: 'Semua kategori',
        count: products.length,
        icon: 'layers',
        bg: 'var(--surface-2)',
        border: 'var(--line)',
        color: 'var(--ink-soft)'
      },
      ...categories.map((c) => ({
        value: c.name,
        label: c.name,
        count: catCountMap.get(c.name) || 0,
        icon: c.icon,
        bg: c.bg,
        border: c.border,
        color: c.color
      }))
    ],
    [categories, catCountMap, products.length]
  );

  useEffect(() => {
    if (catFilter !== 'Semua' && !categories.some((c) => c.name === catFilter)) {
      setCatFilter('Semua');
    }
  }, [catFilter, categories]);

  const filteredProducts = useMemo(() => {
    const query = q.trim().toLowerCase();
    return products.filter((p) => {
      const okCat = catFilter === 'Semua' || p.cat === catFilter;
      const okQ = !query || p.name.toLowerCase().includes(query) || p.cat.toLowerCase().includes(query);
      return okCat && okQ;
    });
  }, [products, q, catFilter]);

  const patchForm = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setStoreDirty(true);
  };

  const handleSaveStore = () => {
    if (!form.name.trim()) {
      onToast('Nama toko wajib diisi');
      return;
    }
    if (form.qrMode === 'wifi' && !form.qrSsid.trim()) {
      onToast('Nama WiFi wajib diisi untuk QR WiFi');
      return;
    }
    if (form.qrMode === 'link' && !form.qrUrl.trim()) {
      onToast('URL tautan wajib diisi untuk QR link');
      return;
    }
    onSaveStore({
      ...form,
      name: form.name.trim(),
      addr: form.addr.trim(),
      phone: form.phone.trim(),
      footer: form.footer.trim(),
      wifiText: form.wifiText.trim(),
      qrSsid: form.qrSsid.trim(),
      qrUrl: form.qrUrl.trim()
    });
    setStoreDirty(false);
  };

  const handleBtConnect = async () => {
    setBtBusy(true);
    try {
      const name = await btConnect();
      onToast(`Printer terhubung: ${name}`);
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        onToast(err?.message || 'Gagal menghubungkan printer Bluetooth');
      }
    } finally {
      setBtBusy(false);
    }
  };

  const handleChangePin = (e) => {
    e.preventDefault();
    if (ownerPin && oldPin !== ownerPin) {
      setPinIsErr(true);
      setPinMsg('PIN lama tidak sesuai.');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinIsErr(true);
      setPinMsg('PIN baru harus 4 sampai 6 angka.');
      return;
    }
    if (newPin !== newPin2) {
      setPinIsErr(true);
      setPinMsg('Ulangi PIN baru tidak sama.');
      return;
    }
    onChangePin(newPin);
    setOldPin('');
    setNewPin('');
    setNewPin2('');
    setPinIsErr(false);
    setPinMsg('PIN owner berhasil diganti.');
  };

  const handleExportBackup = () => {
    const json = storageAdapter.exportBackupJson(fullState);
    downloadTextFile(`dapur-cilok-backup-${dayKey()}.json`, json, 'application/json');
    onToast('Backup JSON berhasil diunduh');
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = storageAdapter.parseBackupJson(text);
      onRestoreState(restored);
    } catch (err) {
      onToast(err.message || 'Gagal membaca file backup');
    }
    e.target.value = '';
  };

  const handleReset = () => {
    if (!resetArmed) {
      setResetArmed(true);
      clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setResetArmed(false), 3500);
      return;
    }
    setResetArmed(false);
    onResetDemo();
  };

  return (
    <>
      <Modal
        open={open}
        title="Kelola Dapur Cilok"
        subtitle="Khusus owner: atur menu, identitas toko, printer, PIN, & backup data."
        onClose={onClose}
        size="wide"
        footer={
          tab === 'toko' ? (
            <>
              {storeDirty && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setForm(store);
                    setStoreDirty(false);
                  }}
                >
                  Batalkan
                </button>
              )}
              <button type="button" className="btn-primary" onClick={handleSaveStore}>
                Simpan pengaturan
              </button>
            </>
          ) : null
        }
      >
        <div className="seg seg-brand" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'menu'} onClick={() => setTab('menu')}>
            <UtensilsCrossed size={15} /> Menu ({products.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'kategori'} onClick={() => setTab('kategori')}>
            <FolderKanban size={15} /> Kategori ({categories.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'toko'} onClick={() => setTab('toko')}>
            <Store size={15} /> Toko
          </button>
        </div>

        {tab === 'menu' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="manage-toolbar">
              <input
                type="text"
                className="input"
                style={{ flex: '1 1 170px', height: 40 }}
                placeholder="Cari menu..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <CustomSelect
                value={catFilter}
                options={catFilterOptions}
                onChange={setCatFilter}
                compact
                ariaLabel="Filter kategori menu"
                style={{ flex: '1 1 180px', minWidth: 165, maxWidth: 240 }}
                footerAction={{
                  label: 'Kelola / tambah kategori',
                  onClick: () => {
                    setEditingCat(null);
                    setSelectNewCatInEditor(false);
                    setCatEditorOpen(true);
                  }
                }}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ height: 40, padding: '0 13px', fontSize: 13 }}
                onClick={() => {
                  setEditingProd(null);
                  setEditorOpen(true);
                }}
              >
                <Plus size={15} /> Tambah
              </button>
            </div>

            <div className="pm-list">
              {filteredProducts.map((p) => {
                const meta = getCategoryMeta(p.cat, categories);
                if (confirmDelId === p.id) {
                  return (
                    <div
                      key={p.id}
                      className="pm-row"
                      style={{ background: 'var(--danger-soft)', borderColor: '#f3bcbc' }}
                    >
                      <span style={{ flex: 1, fontSize: 13 }}>
                        Hapus <strong>{p.name}</strong>?
                      </span>
                      <button
                        type="button"
                        className="btn-danger"
                        style={{ height: 32, padding: '0 11px', fontSize: 12.5 }}
                        onClick={() => {
                          onDeleteProduct(p.id);
                          setConfirmDelId(null);
                        }}
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: 32, padding: '0 11px', fontSize: 12.5 }}
                        onClick={() => setConfirmDelId(null)}
                      >
                        Batal
                      </button>
                    </div>
                  );
                }

                return (
                  <div key={p.id} className="pm-row" style={{ opacity: p.soldOut ? 0.65 : 1 }}>
                    <div
                      className="pm-thumb"
                      style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.border}` }}
                    >
                      {p.image ? (
                        <img src={p.image} alt={p.name} />
                      ) : (
                        <CategoryIcon cat={p.cat} categories={categories} size={18} />
                      )}
                    </div>
                    <div className="pm-info">
                      <div className="pm-name">{p.name}</div>
                      <div className="pm-meta">
                        <span>{p.cat}</span>
                        {p.soldOut && <span className="tag-pill void">Habis</span>}
                        {p.bestSeller && <span className="tag-pill takeaway">Best</span>}
                      </div>
                    </div>
                    <div className="pm-price">{fmtRp(p.price)}</div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ height: 30, padding: '0 8px', fontSize: 11.5 }}
                      onClick={() => onToggleSoldOut(p.id)}
                    >
                      {p.soldOut ? 'Aktif' : 'Habis'}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Ubah ${p.name}`}
                      onClick={() => {
                        setEditingProd(p);
                        setEditorOpen(true);
                      }}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Hapus ${p.name}`}
                      onClick={() => setConfirmDelId(p.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
              {filteredProducts.length === 0 && (
                <div className="empty-state" style={{ padding: 24 }}>
                  <strong>Menu tidak ditemukan</strong>
                </div>
              )}
            </div>
          </div>
        ) : tab === 'kategori' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="cat-tab-head">
              <p className="hint" style={{ flex: 1, minWidth: 200 }}>
                Atur urutan, nama, warna, dan ikon kategori (30 pilihan ikon tersedia). Perubahan langsung tampil di katalog & dropdown.
              </p>
              <button
                type="button"
                className="btn-primary"
                style={{ height: 38, padding: '0 13px', fontSize: 13 }}
                onClick={() => {
                  setEditingCat(null);
                  setSelectNewCatInEditor(false);
                  setCatEditorOpen(true);
                }}
              >
                <Plus size={15} /> Tambah kategori
              </button>
            </div>

            <div className="pm-list">
              {categories.map((c, idx) => {
                const count = catCountMap.get(c.name) || 0;
                const isLocked = c.name.toLowerCase() === 'lainnya';

                if (confirmDelCat === c.name) {
                  return (
                    <div
                      key={c.name}
                      className="pm-row"
                      style={{ background: 'var(--danger-soft)', borderColor: '#f3bcbc', flexWrap: 'wrap' }}
                    >
                      <span style={{ flex: 1, fontSize: 13, minWidth: 170 }}>
                        Hapus <strong>{c.name}</strong>?
                        {count > 0 ? ` ${count} menu akan dipindah ke Lainnya.` : ''}
                      </span>
                      <button
                        type="button"
                        className="btn-danger"
                        style={{ height: 32, padding: '0 11px', fontSize: 12.5 }}
                        onClick={() => {
                          onDeleteCategory?.(c.name);
                          setConfirmDelCat(null);
                        }}
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: 32, padding: '0 11px', fontSize: 12.5 }}
                        onClick={() => setConfirmDelCat(null)}
                      >
                        Batal
                      </button>
                    </div>
                  );
                }

                return (
                  <div key={c.name} className="pm-row cat-manage-row">
                    <div
                      className="pm-thumb"
                      style={{ background: c.bg, color: c.color, border: `1px solid ${c.border}` }}
                    >
                      <CategoryIcon icon={c.icon} size={19} strokeWidth={2} />
                    </div>
                    <div className="pm-info">
                      <div className="pm-name">{c.name}</div>
                      <div className="pm-meta">
                        <span>Chip: <strong>{c.short}</strong></span>
                        <span className="cat-count-pill num">{count} menu</span>
                        {isLocked && <span className="tag-pill takeaway">Default</span>}
                      </div>
                    </div>
                    <div className="cat-order-btns">
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32 }}
                        disabled={idx === 0}
                        aria-label={`Geser ${c.name} ke atas`}
                        onClick={() => onMoveCategory?.(c.name, -1)}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32 }}
                        disabled={idx === categories.length - 1}
                        aria-label={`Geser ${c.name} ke bawah`}
                        onClick={() => onMoveCategory?.(c.name, 1)}
                      >
                        <ArrowDown size={14} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Atur kategori ${c.name}`}
                      onClick={() => {
                        setEditingCat(c);
                        setSelectNewCatInEditor(false);
                        setCatEditorOpen(true);
                      }}
                    >
                      <Edit3 size={15} />
                    </button>
                    {!isLocked && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label={`Hapus kategori ${c.name}`}
                        onClick={() => setConfirmDelCat(c.name)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="store-card" style={{ borderColor: updateInfo?.hasUpdate ? 'var(--brand)' : undefined, background: updateInfo?.hasUpdate ? 'var(--brand-soft)' : undefined }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0 }}>Versi & Update APK</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="opt-badge ok">v{installedVer}</span>
                  {updateInfo?.hasUpdate && (
                    <span className="opt-badge warn">Baru: v{updateInfo.remoteVersion}</span>
                  )}
                  {updateInfo && !updateInfo.hasUpdate && (
                    <span className="opt-badge ok">
                      <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 3 }} />
                      Terbaru
                    </span>
                  )}
                </div>
              </div>
              {updateErr && <p className="form-error">{updateErr}</p>}
              {updateProgress?.phase === 'downloading' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: 'var(--brand)' }}>
                    <span>Mengunduh APK langsung di dalam app...</span>
                    <span className="num">{updateProgress.percent >= 0 ? `${updateProgress.percent}%` : '...'}</span>
                  </div>
                  <div className="bar-track" style={{ height: 6 }}>
                    <div
                      className="bar-fill"
                      style={{ width: `${Math.max(4, updateProgress.percent || 0)}%` }}
                    />
                  </div>
                </div>
              )}
              <p className="hint">
                {updateInfo?.hasUpdate
                  ? `Tersedia update Kasir Dapur Cilok v${updateInfo.remoteVersion} — ketuk Update Sekarang untuk unduh & pasang langsung tanpa buka browser.`
                  : 'Cek & pasang rilis terbaru langsung dari dalam aplikasi (tanpa buka GitHub manual).'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={updateChecking || updateProgress?.phase === 'downloading'}
                  onClick={handleCheckUpdate}
                >
                  <RefreshCw size={14} className={updateChecking ? 'spin' : ''} /> {updateChecking ? 'Memeriksa...' : 'Cek Update APK'}
                </button>
                <button
                  type="button"
                  className={updateInfo?.hasUpdate ? 'btn-primary' : 'btn-secondary'}
                  disabled={updateProgress?.phase === 'downloading'}
                  onClick={() => {
                    const url =
                      updateInfo?.downloadUrl ||
                      'https://github.com/mocasus/dapur-cilok-kasir/releases/download/android-latest/KasirDapurCilok.apk';
                    if (nativeApp && onInstallUpdate) {
                      onInstallUpdate(url);
                    } else {
                      openApkDownload(url).catch((err) => onToast(err?.message || 'Gagal membuka tautan'));
                    }
                  }}
                >
                  <Download size={14} />{' '}
                  {updateProgress?.phase === 'downloading'
                    ? `Mengunduh ${updateProgress.percent >= 0 ? `${updateProgress.percent}%` : '...'}`
                    : updateInfo?.hasUpdate
                      ? `Update Sekarang (v${updateInfo.remoteVersion})`
                      : nativeApp
                        ? 'Pasang Ulang APK Terbaru'
                        : 'Unduh APK Terbaru'}
                </button>
                {nativeApp && (
                  <button
                    type="button"
                    className="btn-text"
                    onClick={() =>
                      openApkDownload(
                        updateInfo?.downloadUrl ||
                          'https://github.com/mocasus/dapur-cilok-kasir/releases/download/android-latest/KasirDapurCilok.apk'
                      ).catch((err) => onToast(err?.message || 'Gagal membuka tautan'))
                    }
                  >
                    Via browser
                  </button>
                )}
              </div>
            </div>

            <div className="store-card">
              <h3>Identitas Toko</h3>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="stName">Nama toko <span className="req">*</span></label>
                  <input id="stName" className="input" value={form.name} onChange={(e) => patchForm({ name: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="stPhone">No. telepon</label>
                  <input id="stPhone" className="input" value={form.phone} onChange={(e) => patchForm({ phone: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="stAddr">Alamat</label>
                <input id="stAddr" className="input" value={form.addr} onChange={(e) => patchForm({ addr: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="stFooter">Catatan kaki struk</label>
                <input id="stFooter" className="input" value={form.footer} onChange={(e) => patchForm({ footer: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="stWifi">Teks WiFi di struk</label>
                <input id="stWifi" className="input" value={form.wifiText} onChange={(e) => patchForm({ wifiText: e.target.value })} />
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={form.showLogoInReceipt !== false}
                  onChange={(e) => patchForm({ showLogoInReceipt: e.target.checked })}
                />
                Tampilkan logo Dapur Cilok di bagian atas struk pembeli
              </label>
            </div>

            <div className="store-card">
              <h3>Kode QR di Struk</h3>
              <div className="seg seg-brand" role="group">
                <button
                  type="button"
                  aria-pressed={form.qrMode !== 'link'}
                  onClick={() => patchForm({ qrMode: 'wifi' })}
                >
                  QR WiFi Toko
                </button>
                <button
                  type="button"
                  aria-pressed={form.qrMode === 'link'}
                  onClick={() => patchForm({ qrMode: 'link' })}
                >
                  QR Tautan URL
                </button>
              </div>
              {form.qrMode === 'link' ? (
                <div className="field">
                  <label htmlFor="stQrUrl">URL tautan</label>
                  <input
                    id="stQrUrl"
                    className="input"
                    placeholder="https://..."
                    value={form.qrUrl}
                    onChange={(e) => patchForm({ qrUrl: e.target.value })}
                  />
                </div>
              ) : (
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="stSsid">Nama WiFi (SSID)</label>
                    <input id="stSsid" className="input" value={form.qrSsid} onChange={(e) => patchForm({ qrSsid: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="stPass">Password WiFi</label>
                    <input id="stPass" className="input" value={form.qrPass} onChange={(e) => patchForm({ qrPass: e.target.value })} />
                  </div>
                </div>
              )}
            </div>

            <div className="store-card">
              <h3>Kertas, Auto-Print & Printer Thermal</h3>
              <div className="paper-chips">
                {PAPERS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={form.paper === p}
                    onClick={() => patchForm({ paper: p })}
                  >
                    {p === 'a4' ? 'A4' : `${p}mm`}
                  </button>
                ))}
              </div>
              <p className="hint">{PAPER_DESC[form.paper] || PAPER_DESC['58']}</p>

              <div className="field" style={{ marginTop: 4 }}>
                <label>Auto-Print setelah bayar (APK Android)</label>
                <div className="seg seg-brand" role="group" aria-label="Mode auto-print">
                  {AUTO_PRINT_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={(form.autoPrintMode || 'both') === m.id}
                      onClick={() => patchForm({ autoPrintMode: m.id })}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <span className="hint">
                  Saat pembayaran dikonfirmasi di APK, struk otomatis tercetak ke printer default (Pembeli → Dapur).
                </span>
              </div>

              <label className="check-row" style={{ marginTop: 4 }}>
                <input
                  type="checkbox"
                  checked={form.soundFeedback !== false}
                  onChange={(e) => patchForm({ soundFeedback: e.target.checked })}
                />
                <Volume2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                Nada & getar konfirmasi saat tambah menu / bayar selesai
              </label>

              {nativeApp ? (
                <NativePrinterPanel
                  printers={nativePrinters}
                  selectedPrinter={selectedPrinter}
                  status={nativeStatus}
                  loading={nativeLoading}
                  connecting={nativeConnecting}
                  printing={false}
                  error={nativeErr}
                  errorLogs={nativeErrLogs}
                  showTestPrint
                  testPrintBusy={testPrintBusy}
                  onSelectPrinter={(p) => {
                    setSelectedPrinter(p);
                    saveNativePrinter(p);
                    setNativeErr('');
                    setNativeErrLogs([]);
                  }}
                  onRefresh={refreshNativePrinters}
                  onConnectToggle={handleNativeConnectToggle}
                  onTestPrint={handleTestPrint}
                  onToast={onToast}
                />
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`bt-status ${btInfo.connected ? 'on' : ''}`}>
                    {!btInfo.supported
                      ? 'Browser ini belum mendukung Web Bluetooth'
                      : btInfo.connected
                        ? `Terhubung: ${btInfo.name || 'Printer Bluetooth'}`
                        : 'Bluetooth belum terhubung'}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={!btInfo.supported || btBusy}
                    onClick={handleBtConnect}
                  >
                    <Bluetooth size={15} /> {btBusy ? 'Mencari...' : btInfo.connected ? 'Ganti printer' : 'Hubungkan Bluetooth'}
                  </button>
                </div>
              )}
            </div>

            <div className="store-card">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Volume2 size={15} /> Panggil Antrian Suara (TTS) & Timer Masak
              </h3>
              <div className="field">
                <label htmlFor="ttsTpl">Template kalimat panggilan</label>
                <input
                  id="ttsTpl"
                  className="input"
                  maxLength={180}
                  value={form.ttsTemplate || ''}
                  onChange={(e) => patchForm({ ttsTemplate: e.target.value })}
                />
                <span className="hint">Gunakan <code>{'{no}'}</code> untuk nomor antrian dan <code>{'{nama}'}</code> untuk nama pemesan.</span>
              </div>
              <div className="field">
                <label>Kecepatan bicara</label>
                <div className="seg seg-brand" role="group">
                  {[
                    { label: 'Lambat', rate: 0.8 },
                    { label: 'Normal', rate: 0.92 },
                    { label: 'Cepat', rate: 1.05 }
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={Math.abs((Number(form.ttsRate) || 0.92) - opt.rate) < 0.05}
                      onClick={() => patchForm({ ttsRate: opt.rate })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={form.ttsBoostVolume !== false}
                  onChange={(e) => patchForm({ ttsBoostVolume: e.target.checked })}
                />
                Otomatis naikkan volume Media ke 100% saat memanggil (kembali otomatis sesudahnya)
              </label>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="timerWarn">Timer kuning (menit)</label>
                  <input
                    id="timerWarn"
                    className="input num"
                    type="number"
                    min={1}
                    max={120}
                    value={form.timerWarnMin ?? 10}
                    onChange={(e) => patchForm({ timerWarnMin: Math.max(1, Number(e.target.value) || 10) })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="timerDanger">Timer merah (menit)</label>
                  <input
                    id="timerDanger"
                    className="input num"
                    type="number"
                    min={2}
                    max={180}
                    value={form.timerDangerMin ?? 15}
                    onChange={(e) => patchForm({ timerDangerMin: Math.max(2, Number(e.target.value) || 15) })}
                  />
                </div>
              </div>
              <div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    announceQueueOrder({ no: 7, customerName: 'Budi', store: form })
                      .then((res) => {
                        if (res?.voiceReady === false) {
                          onToast(res.message || 'Suara Indonesia belum terpasang — lonceng diputar.');
                        } else {
                          onToast('Memutar tes suara panggilan #007...');
                        }
                      })
                      .catch((err) => onToast(err?.message || 'Gagal memutar tes suara'));
                  }}
                >
                  <Volume2 size={14} /> Tes Suara (#007 · Budi)
                </button>
              </div>
            </div>

            <form className="store-card" onSubmit={handleChangePin}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <KeyRound size={15} /> Ganti PIN Owner
              </h3>
              <div className="form-grid-2">
                {ownerPin && (
                  <div className="field">
                    <label htmlFor="oldPin">PIN lama</label>
                    <input
                      id="oldPin"
                      className="input num"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={oldPin}
                      onChange={(e) => { setOldPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setPinMsg(''); }}
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="newPin">PIN baru (4–6 angka)</label>
                  <input
                    id="newPin"
                    className="input num"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => { setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setPinMsg(''); }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="newPin2">Ulangi PIN baru</label>
                  <input
                    id="newPin2"
                    className="input num"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin2}
                    onChange={(e) => { setNewPin2(e.target.value.replace(/\D/g, '').slice(0, 6)); setPinMsg(''); }}
                  />
                </div>
              </div>
              {pinMsg && (
                <p className={pinIsErr ? 'form-error' : 'hint'} style={!pinIsErr ? { color: 'var(--green)', fontWeight: 700 } : undefined}>
                  {pinMsg}
                </p>
              )}
              <div>
                <button type="submit" className="btn-secondary">Simpan PIN baru</button>
              </div>
            </form>

            <div className="store-card">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Cloud size={15} /> Sinkronisasi Cloud (Supabase)
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className={`opt-badge ${cloudStatus === 'connected' ? 'ok' : 'warn'}`}>
                  {cloudStatus === 'connected'
                    ? 'Terhubung & Realtime'
                    : cloudStatus === 'needs_schema'
                      ? 'Perlu jalankan SQL schema'
                      : cloudStatus === 'connecting'
                        ? 'Menghubungkan...'
                        : 'Mode lokal / offline'}
                </span>
                {pendingSyncCount > 0 && (
                  <span className="opt-badge warn">
                    {pendingSyncCount} data antri dikirim
                  </span>
                )}
              </div>
              {shiftSchemaMissing && (
                <p className="hint" style={{ color: 'var(--amber)' }}>
                  Tabel <strong>shifts</strong> / <strong>cash_movements</strong> belum ada di Supabase — jalankan ulang <strong>supabase/schema.sql</strong> agar data shift ikut tersinkron antar perangkat.
                </p>
              )}
              {cloudError ? (
                <p className="hint" style={{ color: 'var(--amber)' }}>{cloudError}</p>
              ) : (
                <p className="hint">
                  Perubahan menu, harga, stok habis, foto, dan transaksi otomatis tersinkron ke semua HP/tablet/laptop. Tetap jalan offline lewat cache lokal.
                </p>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    try {
                      await onSyncNow?.();
                    } finally {
                      setSyncBusy(false);
                    }
                  }}
                >
                  <RefreshCw size={14} /> {syncBusy ? 'Menyinkron...' : 'Tarik / Sync sekarang'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    try {
                      await onPushCloud?.();
                      onToast('Semua data lokal berhasil dikirim ke Supabase');
                    } catch (err) {
                      onToast(err?.message || 'Gagal kirim ke Supabase — pastikan schema.sql sudah dijalankan');
                    } finally {
                      setSyncBusy(false);
                    }
                  }}
                >
                  <Upload size={14} /> Kirim data lokal ke Cloud
                </button>
              </div>
            </div>

            <div className="store-card">
              <h3>Backup, Restore & Reset Data</h3>
              <p className="hint">Simpan cadangan menu, pengaturan, PIN, dan seluruh transaksi ke file JSON sebelum ganti perangkat atau hapus cache browser.</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn-secondary" onClick={handleExportBackup}>
                  <Download size={15} /> Backup JSON
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => restoreInputRef.current?.click()}
                >
                  <Upload size={15} /> Restore JSON
                </button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={handleImportBackup}
                />
                <button
                  type="button"
                  className={`btn-danger-outline ${resetArmed ? 'armed' : ''}`}
                  onClick={handleReset}
                >
                  <RotateCcw size={15} />
                  {resetArmed ? 'Tekan lagi untuk reset!' : 'Reset ke data demo'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ProductEditorModal
        open={editorOpen}
        product={editingProd}
        categories={categories}
        selectedCategoryOverride={newCatForProduct}
        onClearCategoryOverride={() => setNewCatForProduct(null)}
        onRequestAddCategory={() => {
          setEditingCat(null);
          setSelectNewCatInEditor(true);
          setCatEditorOpen(true);
        }}
        onClose={() => setEditorOpen(false)}
        onSave={onSaveProduct}
      />

      <CategoryEditorModal
        open={catEditorOpen}
        category={editingCat}
        existingCategories={categories}
        onClose={() => {
          setCatEditorOpen(false);
          setSelectNewCatInEditor(false);
        }}
        onSave={(catData, oldName) => {
          const ok = onSaveCategory?.(catData, oldName);
          if (ok && selectNewCatInEditor) {
            setNewCatForProduct(catData.name);
          }
          setSelectNewCatInEditor(false);
        }}
      />
    </>
  );
}
