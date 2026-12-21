import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Cloud,
  Download,
  Edit3,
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
import { APP_VERSION, AUTO_PRINT_MODES, CATEGORY_META, CATS, PAPER_DESC, PAPERS } from '../data/defaults';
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
import { btConnect, subscribeBt } from '../utils/print';
import { downloadTextFile, storageAdapter } from '../utils/storage';
import { CategoryIcon } from './Icons';
import { Modal } from './Modal';
import { ProductEditorModal } from './ProductEditorModal';

export function ManageModal({
  open,
  products,
  store,
  ownerPin,
  fullState,
  cloudStatus,
  cloudError,
  pendingSyncCount = 0,
  shiftSchemaMissing = false,
  onSyncNow,
  onPushCloud,
  onClose,
  onSaveProduct,
  onDeleteProduct,
  onToggleSoldOut,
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
      if (saved && list.some((p) => p.address === saved.address)) {
        setSelectedPrinter(saved);
      } else if (!saved && list.length > 0) {
        const best = list.find((p) => p.isPrinterLikely) || list[0];
        setSelectedPrinter(best);
        saveNativePrinter(best);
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
          <button type="button" role="tab" aria-selected={tab === 'toko'} onClick={() => setTab('toko')}>
            <Store size={15} /> Toko & Sistem
          </button>
        </div>

        {tab === 'menu' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="manage-toolbar">
              <input
                type="text"
                className="input"
                style={{ flex: '1 1 180px', height: 38 }}
                placeholder="Cari menu..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <select
                className="select"
                style={{ flex: '0 1 180px', height: 38 }}
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="Semua">Semua kategori</option>
                {CATS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                className="btn-primary"
                style={{ height: 38, padding: '0 12px', fontSize: 13 }}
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
                const meta = CATEGORY_META[p.cat] || CATEGORY_META.Lainnya;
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
                        <CategoryIcon cat={p.cat} size={18} />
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
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                <div className="print-help-box" style={{ background: '#fcfaf7', borderColor: 'var(--line)', marginTop: 6 }}>
                  <div className="print-help-title" style={{ color: 'var(--ink)', justifyContent: 'space-between' }}>
                    <span>Printer Bluetooth Default</span>
                    <button
                      type="button"
                      className="btn-text"
                      onClick={refreshNativePrinters}
                      disabled={nativeLoading}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <RefreshCw size={12} /> {nativeLoading ? 'Muat...' : 'Segarkan'}
                    </button>
                  </div>
                  {nativeErr && <p className="form-error">{nativeErr}</p>}
                  {nativeErrLogs.length > 0 && (
                    <details style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Lihat log diagnostik ({nativeErrLogs.length})</summary>
                      <pre style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0', fontFamily: 'var(--mono)', fontSize: 10, maxHeight: 130, overflow: 'auto', background: '#f4eee6', padding: 6, borderRadius: 6 }}>
                        {nativeErrLogs.join('\n')}
                      </pre>
                    </details>
                  )}
                  {nativePrinters.length === 0 ? (
                    <span className="hint">
                      Belum ada printer ter-pair. Pair dulu di <strong>Pengaturan → Bluetooth</strong> tablet (PIN 0000 / 1234), lalu tekan <strong>Segarkan</strong>.
                    </span>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {nativePrinters.map((p) => {
                        const active = selectedPrinter?.address === p.address;
                        const isConn =
                          nativeStatus.connected &&
                          nativeStatus.address?.toUpperCase() === String(p.address || '').toUpperCase();
                        return (
                          <button
                            key={p.address}
                            type="button"
                            className="topping-btn"
                            aria-pressed={active}
                            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '9px 11px' }}
                            onClick={() => {
                              setSelectedPrinter(p);
                              saveNativePrinter(p);
                              setNativeErr('');
                              setNativeErrLogs([]);
                            }}
                          >
                            <span>
                              <strong>{p.name}</strong>
                              <span style={{ display: 'block', fontSize: 10.5, color: 'var(--muted)' }}>
                                {p.address}{p.type && p.type !== 'UNKNOWN' ? ` · ${p.type}` : ''}
                              </span>
                            </span>
                            <span className={`opt-badge ${isConn ? 'ok' : active ? 'warn' : ''}`}>
                              {isConn ? `Terhubung${nativeStatus.method ? ` · ${nativeStatus.method}` : ''}` : active ? 'Dipilih' : p.isPrinterLikely ? 'Printer' : 'Pilih'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={nativeConnecting || testPrintBusy || !selectedPrinter?.address}
                      onClick={handleNativeConnectToggle}
                    >
                      <Bluetooth size={14} />{' '}
                      {nativeConnecting
                        ? 'Menghubungkan...'
                        : nativeStatus.connected &&
                            selectedPrinter?.address &&
                            nativeStatus.address?.toUpperCase() === selectedPrinter.address.toUpperCase()
                          ? 'Putuskan'
                          : 'Sambungkan'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={testPrintBusy || nativeConnecting || !selectedPrinter?.address}
                      onClick={handleTestPrint}
                    >
                      <Printer size={14} /> {testPrintBusy ? 'Mencetak...' : 'Test Print'}
                    </button>
                  </div>
                </div>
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
              <h3>Versi & Update APK</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="opt-badge ok">Versi saat ini: v{installedVer}</span>
                {updateInfo?.hasUpdate && (
                  <span className="opt-badge warn">Tersedia: v{updateInfo.remoteVersion}</span>
                )}
                {updateInfo && !updateInfo.hasUpdate && (
                  <span className="opt-badge ok">
                    <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 3 }} />
                    Terbaru
                  </span>
                )}
              </div>
              {updateErr && <p className="form-error">{updateErr}</p>}
              <p className="hint">
                Cek rilis terbaru langsung dari GitHub publik <strong>mocasus/dapur-cilok-kasir</strong>.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={updateChecking}
                  onClick={handleCheckUpdate}
                >
                  <RefreshCw size={14} /> {updateChecking ? 'Memeriksa...' : 'Cek Update APK'}
                </button>
                {updateInfo?.downloadUrl && (
                  <button
                    type="button"
                    className={updateInfo.hasUpdate ? 'btn-primary' : 'btn-secondary'}
                    onClick={() => openApkDownload(updateInfo.downloadUrl).catch((err) => onToast(err?.message || 'Gagal membuka tautan'))}
                  >
                    <Download size={14} /> {updateInfo.hasUpdate ? `Unduh APK v${updateInfo.remoteVersion}` : 'Buka halaman APK'}
                  </button>
                )}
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
        onClose={() => setEditorOpen(false)}
        onSave={onSaveProduct}
      />
    </>
  );
}
