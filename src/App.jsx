import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Download, ShoppingBag, X } from 'lucide-react';
import { CartPanel } from './components/CartPanel';
import { Catalog } from './components/Catalog';
import { CustomerViewModal } from './components/CustomerViewModal';
import { HeldOrdersModal } from './components/HeldOrdersModal';
import { HistoryModal } from './components/HistoryModal';
import { InstallModal } from './components/InstallModal';
import { ManageModal } from './components/ManageModal';
import { PayModal } from './components/PayModal';
import { PrintModal } from './components/PrintModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ReceiptView } from './components/ReceiptView';
import { SessionGate } from './components/SessionGate';
import { ShiftModal } from './components/ShiftModal';
import { ShiftReportView } from './components/ShiftReportView';
import { Toast } from './components/Toast';
import { Topbar } from './components/Topbar';
import { VariantSheet } from './components/VariantSheet';
import { usePosState } from './hooks/usePosState';
import {
  checkForApkUpdate,
  downloadAndInstallNativeApk,
  openApkDownload,
  subscribeApkDownloadProgress
} from './utils/appUpdate';
import { fmtRp, isProductCustomizable, padNo } from './utils/format';
import { announceQueueOrder } from './utils/queueCall';
import {
  isNativeAndroid,
  printViaNativeBluetooth,
  subscribeNativePrinterStatus
} from './utils/nativePrint';
import {
  applyPrintPageSize,
  printViaBluetooth
} from './utils/print';

export function App() {
  const pos = usePosState();
  const { state, session, cartSummary, showToast } = pos;

  const [cartOpen, setCartOpen] = useState(false);
  const [variantState, setVariantState] = useState({ open: false, product: null, initialLine: null });
  const [payOpen, setPayOpen] = useState(false);
  const [customerViewState, setCustomerViewState] = useState({ open: false, showQris: false, fromPay: false });
  const [heldOpen, setHeldOpen] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [receiptState, setReceiptState] = useState({ open: false, txn: null, fromHistory: false, mode: 'customer' });
  const [autoPrintStatus, setAutoPrintStatus] = useState({ state: 'idle', message: '' });
  const [printState, setPrintState] = useState({ open: false, txn: null, mode: 'customer' });
  const [printJob, setPrintJob] = useState(null);
  const [shiftPrintReport, setShiftPrintReport] = useState(null);

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [apkUpdate, setApkUpdate] = useState(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(null); // { phase, percent, downloadedBytes, totalBytes }
  const [printerStatus, setPrinterStatus] = useState({ connected: false, name: '', address: '' });
  const searchRef = useRef(null);
  const measureRef = useRef(null);
  const scrimRef = useRef(null);

  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    const unsubBt = subscribeNativePrinterStatus((st) => setPrinterStatus(st));
    const unsubDl = subscribeApkDownloadProgress((p) => {
      if (p?.phase === 'error') setUpdateProgress(null);
      else setUpdateProgress(p);
    });
    return () => {
      unsubBt?.();
      unsubDl?.();
    };
  }, []);

  const handleInAppUpdate = useCallback(
    async (downloadUrl) => {
      const targetUrl =
        downloadUrl ||
        'https://github.com/mocasus/dapur-cilok-kasir/releases/download/android-latest/KasirDapurCilok.apk';
      if (!isNativeAndroid()) {
        openApkDownload(targetUrl).catch(() => {});
        return;
      }
      if (updateProgress?.phase === 'downloading') return;
      setUpdateProgress({ phase: 'downloading', percent: 0, downloadedBytes: 0, totalBytes: 0 });
      try {
        const res = await downloadAndInstallNativeApk(targetUrl);
        if (res?.needsPermission) {
          setUpdateProgress(null);
          pos.showToast(res.message || 'Aktifkan izin instal aplikasi dari sumber ini, lalu coba lagi.');
          return;
        }
        setUpdateProgress(null);
        pos.showToast('APK selesai diunduh — ketuk Update pada layar pemasang Android.');
      } catch (err) {
        setUpdateProgress(null);
        pos.showToast(err?.message || 'Gagal mengunduh update APK.');
      }
    },
    [updateProgress?.phase, pos]
  );

  // Silent background check for newer APK on GitHub Releases
  useEffect(() => {
    if (!isNativeAndroid()) return;
    let active = true;
    const timer = setTimeout(() => {
      checkForApkUpdate()
        .then((info) => {
          if (active && info?.hasUpdate) {
            setApkUpdate(info);
          }
        })
        .catch(() => {});
    }, 2500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  // PWA install prompt
  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      showToast('Aplikasi Dapur Cilok terpasang');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);
  const isIOS =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent || '');
  const showInstall = !isStandalone && (!!deferredPrompt || isIOS);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      } catch {
        // ignore cancel
      }
      setDeferredPrompt(null);
    } else {
      setInstallOpen(true);
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!session) return;
      const anyModal =
        variantState.open ||
        payOpen ||
        customerViewState.open ||
        heldOpen ||
        shiftOpen ||
        historyOpen ||
        manageOpen ||
        installOpen ||
        receiptState.open ||
        printState.open;
      const target = e.target;
      const editable =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === '/' && !editable && !anyModal) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === 'F4' && !anyModal && cartSummary.count > 0) {
        e.preventDefault();
        setCartOpen(false);
        setPayOpen(true);
      } else if (e.key === 'Escape' && cartOpen && !anyModal) {
        setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    session,
    variantState.open,
    payOpen,
    customerViewState.open,
    heldOpen,
    shiftOpen,
    historyOpen,
    manageOpen,
    installOpen,
    receiptState.open,
    printState.open,
    cartSummary.count,
    cartOpen
  ]);

  const handleSelectProduct = (product) => {
    if (isProductCustomizable(product)) {
      setVariantState({ open: true, product, initialLine: null });
    } else {
      pos.addCartLine({ productId: product.id, qty: 1 });
      pos.showToast(`+1 ${product.name}`);
    }
  };

  const handleConfirmVariant = (payload) => {
    if (variantState.initialLine) {
      pos.updateCartLine(variantState.initialLine.lineId, {
        qty: payload.qty,
        level: payload.level,
        flavor: payload.flavor,
        toppings: payload.toppings,
        note: payload.note
      });
      pos.showToast('Varian item diperbarui');
    } else {
      pos.addCartLine(payload);
      pos.showToast(`+${payload.qty} ${variantState.product.name}`);
    }
    setVariantState({ open: false, product: null, initialLine: null });
  };

  const runAutoPrint = useCallback(
    async (txn) => {
      const apMode = state.store.autoPrintMode || 'both';
      if (!txn || apMode === 'off' || !isNativeAndroid()) {
        setAutoPrintStatus({ state: 'idle', message: '' });
        return;
      }
      const modeLabel =
        apMode === 'both' ? 'Pembeli + Dapur' : apMode === 'kitchen' ? 'Dapur' : 'Pembeli';
      setAutoPrintStatus({ state: 'printing', message: `Mencetak otomatis (${modeLabel})...` });
      try {
        const printerName = await printViaNativeBluetooth(txn, apMode, state.store.paper || '58');
        setAutoPrintStatus({ state: 'ok', message: `Tercetak otomatis ke ${printerName} (${modeLabel})` });
      } catch (err) {
        setAutoPrintStatus({
          state: 'error',
          message: err?.message || 'Gagal auto-print. Pastikan printer nyala.'
        });
      }
    },
    [state.store.autoPrintMode, state.store.paper]
  );

  const handleConfirmPayment = ({ method, cash }) => {
    const txn = pos.completePayment({ method, cash });
    setPayOpen(false);
    setCartOpen(false);
    if (txn) {
      setAutoPrintStatus({ state: 'idle', message: '' });
      setReceiptState({ open: true, txn, fromHistory: false, mode: 'customer' });
      runAutoPrint(txn);
    }
  };

  const triggerBrowserPrint = useCallback(
    (txn, mode) => {
      setShiftPrintReport(null);
      setPrintJob({ txn, mode });
      setTimeout(() => {
        const px = measureRef.current?.getBoundingClientRect().height || 0;
        applyPrintPageSize(state.store.paper || '58', px);
        setTimeout(() => {
          window.print();
        }, 60);
      }, 60);
    },
    [state.store.paper]
  );

  const triggerShiftBrowserPrint = useCallback(
    (report) => {
      setPrintJob(null);
      setShiftPrintReport(report);
      setTimeout(() => {
        const px = measureRef.current?.getBoundingClientRect().height || 0;
        applyPrintPageSize(state.store.paper || '58', px);
        setTimeout(() => {
          window.print();
        }, 60);
      }, 60);
    },
    [state.store.paper]
  );

  const handlePrintBluetooth = async (txn, mode) => {
    try {
      const name = await printViaBluetooth(txn, mode, state.store.paper || '58');
      pos.showToast(`Struk dikirim ke ${name}`);
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        pos.showToast(err?.message || 'Gagal kirim ke printer Bluetooth');
      }
    }
  };

  const handleOpenPrintDialog = (txn, mode = 'customer') => {
    setPrintState({ open: true, txn, mode });
  };

  const handleCallQueue = useCallback(
    async ({ no, customerName }) => {
      try {
        const res = await announceQueueOrder({ no, customerName, store: state.store });
        if (res?.voiceReady === false) {
          pos.showToast(res.message || 'Lonceng diputar (paket suara Indonesia belum aktif)');
        } else {
          pos.showToast(`Memanggil antrian #${padNo(no)}${customerName ? ` · ${customerName}` : ''}`);
        }
      } catch (err) {
        pos.showToast(err?.message || 'Gagal memanggil antrian');
      }
    },
    [state.store, pos]
  );

  const handlePrintHeldKitchen = (held) => {
    const pseudoTxn = {
      ...held,
      store: state.store
    };
    handleOpenPrintDialog(pseudoTxn, 'kitchen');
  };

  const isOwner = session?.role === 'owner';

  return (
    <>
      {!session ? (
        <SessionGate
          storeName={state.store.name}
          lastCashier={state.lastCashier}
          ownerPin={state.ownerPin}
          onStart={pos.startSession}
        />
      ) : (
        <div className="app">
          <Topbar
            storeName={state.store.name}
            session={session}
            heldCount={state.heldOrders.length}
            shiftOpen={!!pos.activeShift}
            cloudStatus={pos.cloudStatus}
            pendingSyncCount={pos.pendingSyncCount}
            printerStatus={printerStatus}
            showInstall={showInstall}
            onInstall={handleInstallClick}
            onOpenHeld={() => setHeldOpen(true)}
            onOpenShift={() => setShiftOpen(true)}
            onOpenHistory={() => setHistoryOpen(true)}
            onOpenManage={() => setManageOpen(true)}
            onSwitchSession={() => {
              setCartOpen(false);
              setManageOpen(false);
              setHistoryOpen(false);
              setHeldOpen(false);
              setShiftOpen(false);
              pos.switchSession();
            }}
          />

          {apkUpdate?.hasUpdate && !updateBannerDismissed && (
            <div className="update-banner" role="status">
              <div className="update-banner-copy" style={{ flex: 1 }}>
                <Download size={15} color="var(--brand)" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minWidth: 0 }}>
                  <span>
                    {updateProgress?.phase === 'downloading'
                      ? `Mengunduh v${apkUpdate.remoteVersion}... ${updateProgress.percent >= 0 ? `${updateProgress.percent}%` : ''}`
                      : updateProgress?.phase === 'installing'
                        ? 'Membuka pemasang Android...'
                        : <>Update APK <strong>v{apkUpdate.remoteVersion}</strong> siap dipasang!</>}
                  </span>
                  {updateProgress?.phase === 'downloading' && (
                    <div className="bar-track" style={{ height: 5 }}>
                      <div
                        className="bar-fill"
                        style={{ width: `${Math.max(4, updateProgress.percent || 0)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div className="update-banner-actions">
                <button
                  type="button"
                  className="btn-primary"
                  style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                  disabled={updateProgress?.phase === 'downloading'}
                  onClick={() => handleInAppUpdate(apkUpdate.downloadUrl)}
                >
                  {updateProgress?.phase === 'downloading' ? 'Unduh...' : 'Update'}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 28, height: 28 }}
                  aria-label="Tutup pemberitahuan update"
                  onClick={() => setUpdateBannerDismissed(true)}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          <main className="workspace">
            <Catalog
              products={state.products}
              categories={state.categories}
              productQtyMap={pos.productQtyMap}
              searchRef={searchRef}
              onSelectProduct={handleSelectProduct}
              onToggleSoldOut={pos.toggleSoldOut}
            />

            <CartPanel
              open={cartOpen}
              scrimRef={scrimRef}
              onClose={() => setCartOpen(false)}
              orderType={state.orderType}
              customerName={state.customerName}
              cartSummary={cartSummary}
              onOrderTypeChange={pos.setOrderType}
              onCustomerNameChange={pos.setCustomerName}
              onUpdateQty={pos.updateCartQty}
              onEditLine={(line) =>
                setVariantState({ open: true, product: line.product, initialLine: line })
              }
              onDiscountChange={pos.setDiscount}
              onClear={pos.clearCart}
              onHold={() => {
                pos.holdCurrentOrder();
                setCartOpen(false);
              }}
              onPay={() => {
                setCartOpen(false);
                setPayOpen(true);
              }}
              onShowCustomerView={() =>
                setCustomerViewState({ open: true, showQris: false, fromPay: false })
              }
            />
          </main>

          {cartSummary.count > 0 && !cartOpen && (
            <button
              type="button"
              className="mobile-bar"
              onClick={() => setCartOpen(true)}
              aria-label="Buka keranjang"
            >
              <span className="mb-left">
                <span className="mb-count">{cartSummary.count} item</span>
                <span className="mb-total num">{fmtRp(cartSummary.total)}</span>
              </span>
              <span className="mb-right">
                <ShoppingBag size={17} /> Lihat keranjang <ChevronRight size={17} />
              </span>
            </button>
          )}

          <div
            ref={scrimRef}
            className={`scrim ${cartOpen ? 'show' : ''}`}
            onClick={() => setCartOpen(false)}
          />
        </div>
      )}

      {/* Modals & Sheets */}
      <VariantSheet
        key={variantState.initialLine?.lineId || variantState.product?.id || 'vs'}
        open={variantState.open}
        product={variantState.product}
        initialLine={variantState.initialLine}
        toppingProducts={pos.toppingProducts}
        onClose={() => setVariantState({ open: false, product: null, initialLine: null })}
        onConfirm={handleConfirmVariant}
      />

      <PayModal
        open={payOpen}
        total={cartSummary.total}
        itemCount={cartSummary.count}
        onClose={() => setPayOpen(false)}
        onConfirm={handleConfirmPayment}
        onShowCustomerView={(showQris) =>
          setCustomerViewState({ open: true, showQris, fromPay: true })
        }
      />

      <CustomerViewModal
        open={customerViewState.open}
        storeName={state.store.name}
        orderType={state.orderType}
        customerName={state.customerName}
        cartSummary={cartSummary}
        defaultShowQris={customerViewState.showQris}
        onClose={() => setCustomerViewState({ open: false, showQris: false, fromPay: false })}
        onConfirmQris={
          customerViewState.fromPay
            ? () => {
                setCustomerViewState({ open: false, showQris: false, fromPay: false });
                handleConfirmPayment({ method: 'qris', cash: cartSummary.total });
              }
            : null
        }
      />

      <ReceiptModal
        open={receiptState.open}
        txn={receiptState.txn}
        paper={state.store.paper}
        fromHistory={receiptState.fromHistory}
        initialMode={receiptState.mode}
        autoPrintStatus={receiptState.fromHistory ? null : autoPrintStatus}
        onRetryAutoPrint={() => runAutoPrint(receiptState.txn)}
        onClose={() => {
          const wasNew = !receiptState.fromHistory && receiptState.txn;
          setReceiptState({ open: false, txn: null, fromHistory: false, mode: 'customer' });
          setAutoPrintStatus({ state: 'idle', message: '' });
          if (wasNew) pos.showToast(`Transaksi #${padNo(wasNew.no)} selesai`);
        }}
        onOpenPrint={(txn, mode) => handleOpenPrintDialog(txn, mode)}
      />

      <PrintModal
        open={printState.open}
        txn={printState.txn}
        paper={state.store.paper}
        initialMode={printState.mode}
        onClose={() => setPrintState({ open: false, txn: null, mode: 'customer' })}
        onPrintBrowser={(mode) => triggerBrowserPrint(printState.txn, mode)}
        onPrintBluetooth={(mode) => handlePrintBluetooth(printState.txn, mode)}
        onToast={pos.showToast}
      />

      <HeldOrdersModal
        open={heldOpen}
        heldOrders={state.heldOrders}
        store={state.store}
        onClose={() => setHeldOpen(false)}
        onResume={pos.resumeHeldOrder}
        onPrintKitchen={handlePrintHeldKitchen}
        onCallQueue={handleCallQueue}
        onDelete={pos.deleteHeldOrder}
      />

      <ShiftModal
        open={shiftOpen}
        activeShift={pos.activeShift}
        summary={pos.shiftSummary}
        shifts={state.shifts}
        cashMovements={state.cashMovements}
        store={state.store}
        paper={state.store.paper}
        shiftSchemaMissing={pos.shiftSchemaMissing}
        onClose={() => setShiftOpen(false)}
        onOpenShift={pos.openShift}
        onCloseShift={pos.closeShift}
        onAddCashMovement={pos.addCashMovement}
        onDeleteCashMovement={pos.deleteCashMovement}
        onPrintReportBrowser={triggerShiftBrowserPrint}
        onToast={pos.showToast}
      />

      <HistoryModal
        open={historyOpen}
        txns={state.txns}
        isOwner={isOwner}
        ownerPin={state.ownerPin}
        onClose={() => setHistoryOpen(false)}
        onSelectTxn={(txn) => setReceiptState({ open: true, txn, fromHistory: true, mode: 'customer' })}
        onVoidTxn={pos.voidTransaction}
        onCallQueue={handleCallQueue}
      />

      <ManageModal
        open={manageOpen}
        products={state.products}
        categories={state.categories}
        store={state.store}
        ownerPin={state.ownerPin}
        fullState={state}
        cloudStatus={pos.cloudStatus}
        cloudError={pos.cloudError}
        pendingSyncCount={pos.pendingSyncCount}
        shiftSchemaMissing={pos.shiftSchemaMissing}
        updateProgress={updateProgress}
        onInstallUpdate={handleInAppUpdate}
        onSyncNow={() => pos.syncFromCloud(true)}
        onPushCloud={pos.forcePushCloud}
        onClose={() => setManageOpen(false)}
        onSaveProduct={pos.saveProduct}
        onDeleteProduct={pos.deleteProduct}
        onToggleSoldOut={pos.toggleSoldOut}
        onSaveCategory={pos.saveCategory}
        onDeleteCategory={pos.deleteCategory}
        onMoveCategory={pos.moveCategory}
        onSaveStore={pos.saveStore}
        onChangePin={pos.changeOwnerPin}
        onRestoreState={pos.restoreState}
        onResetDemo={pos.resetToDemo}
        onToast={pos.showToast}
      />

      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />

      <Toast toast={pos.toast} onDismiss={pos.dismissToast} />

      {/* Hidden Print & Measure Areas */}
      {printJob && (
        <>
          <div className="print-area">
            <ReceiptView txn={printJob.txn} mode={printJob.mode} paper={state.store.paper} />
          </div>
          <div className="measure-box" ref={measureRef} aria-hidden="true">
            <ReceiptView txn={printJob.txn} mode={printJob.mode} paper={state.store.paper} />
          </div>
        </>
      )}
      {shiftPrintReport && (
        <>
          <div className="print-area">
            <ShiftReportView report={shiftPrintReport} store={state.store} paper={state.store.paper} />
          </div>
          <div className="measure-box" ref={measureRef} aria-hidden="true">
            <ShiftReportView report={shiftPrintReport} store={state.store} paper={state.store.paper} />
          </div>
        </>
      )}
    </>
  );
}
export default App;
