import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildVariantSignature,
  dayKey,
  formatOrderNote,
  getToppingTotal,
  uid
} from '../utils/format';
import { buildQrPayload } from '../utils/qr';
import { applyPrintPageSize } from '../utils/print';
import { createDefaultState, storageAdapter } from '../utils/storage';

export function usePosState() {
  const [state, setState] = useState(() => storageAdapter.load().state);
  const [session, setSession] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const persist = useCallback((next) => {
    storageAdapter.save(next);
  }, []);

  const updateState = useCallback(
    (updater) => {
      setState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persist(next);
        return next;
      });
    },
    [persist]
  );

  useEffect(() => {
    document.documentElement.dataset.paper = state.store.paper || '58';
    applyPrintPageSize(state.store.paper || '58');
  }, [state.store.paper]);

  const showToast = useCallback((message, action = null) => {
    clearTimeout(toastTimer.current);
    setToast({ id: uid('toast'), message, action });
    toastTimer.current = setTimeout(() => setToast(null), action ? 5200 : 2500);
  }, []);

  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const productMap = useMemo(() => {
    const map = new Map();
    state.products.forEach((p) => map.set(p.id, p));
    return map;
  }, [state.products]);

  const toppingProducts = useMemo(
    () =>
      state.products.filter(
        (p) => p.cat === 'Topping Tambahan' || p.cat === 'Topping Kering'
      ),
    [state.products]
  );

  const cartSummary = useMemo(() => {
    const lines = [];
    let count = 0;
    let subtotal = 0;
    for (const line of state.cartLines) {
      const product = productMap.get(line.productId);
      if (!product) continue;
      const toppingSum = getToppingTotal(line.toppings);
      const unitPrice = product.price + toppingSum;
      const lineTotal = unitPrice * line.qty;
      const formattedNote = formatOrderNote({
        level: line.level,
        flavor: line.flavor,
        toppings: line.toppings,
        note: line.note
      });
      count += line.qty;
      subtotal += lineTotal;
      lines.push({
        ...line,
        product,
        unitPrice,
        lineTotal,
        formattedNote
      });
    }
    const discount = Math.min(subtotal, Math.max(0, state.discount || 0));
    const total = Math.max(0, subtotal - discount);
    return { lines, count, subtotal, discount, total };
  }, [state.cartLines, state.discount, productMap]);

  const productQtyMap = useMemo(() => {
    const map = new Map();
    for (const l of state.cartLines) {
      map.set(l.productId, (map.get(l.productId) || 0) + l.qty);
    }
    return map;
  }, [state.cartLines]);

  const startSession = useCallback(
    (name, role, newPin = null) => {
      updateState((prev) => ({
        ...prev,
        ownerPin: newPin ? newPin : prev.ownerPin,
        lastCashier: name,
        lastRole: role
      }));
      setSession({ name, role, startAt: Date.now() });
      showToast(`Sesi dimulai: ${name}`);
    },
    [updateState, showToast]
  );

  const switchSession = useCallback(() => {
    setSession(null);
  }, []);

  const addCartLine = useCallback(
    ({ productId, qty = 1, level = null, flavor = '', toppings = [], note = '' }) => {
      const product = productMap.get(productId);
      if (!product) return;
      if (product.soldOut) {
        showToast(`${product.name} sedang habis`);
        return;
      }
      const sig = buildVariantSignature({ productId, level, flavor, toppings, note });
      updateState((prev) => {
        const idx = prev.cartLines.findIndex(
          (l) => buildVariantSignature(l) === sig
        );
        let nextLines;
        if (idx >= 0) {
          nextLines = prev.cartLines.map((l, i) =>
            i === idx ? { ...l, qty: Math.min(99, l.qty + qty) } : l
          );
        } else {
          nextLines = [
            ...prev.cartLines,
            {
              lineId: uid('l'),
              productId,
              qty: Math.min(99, Math.max(1, qty)),
              level,
              flavor,
              toppings,
              note
            }
          ];
        }
        return { ...prev, cartLines: nextLines };
      });
    },
    [productMap, updateState, showToast]
  );

  const updateCartLine = useCallback(
    (lineId, patch) => {
      updateState((prev) => ({
        ...prev,
        cartLines: prev.cartLines.map((l) =>
          l.lineId === lineId ? { ...l, ...patch } : l
        )
      }));
    },
    [updateState]
  );

  const updateCartQty = useCallback(
    (lineId, delta) => {
      updateState((prev) => {
        const nextLines = prev.cartLines
          .map((l) =>
            l.lineId === lineId ? { ...l, qty: Math.min(99, l.qty + delta) } : l
          )
          .filter((l) => l.qty > 0);
        return { ...prev, cartLines: nextLines };
      });
    },
    [updateState]
  );

  const clearCart = useCallback(() => {
    setState((prev) => {
      if (!prev.cartLines.length) return prev;
      const backup = {
        cartLines: prev.cartLines,
        discount: prev.discount,
        customerName: prev.customerName,
        orderType: prev.orderType
      };
      const next = { ...prev, cartLines: [], discount: 0, customerName: '' };
      persist(next);
      showToast('Keranjang dikosongkan', {
        label: 'Urungkan',
        onClick: () => {
          updateState((cur) => ({
            ...cur,
            cartLines: backup.cartLines,
            discount: backup.discount,
            customerName: backup.customerName,
            orderType: backup.orderType
          }));
        }
      });
      return next;
    });
  }, [persist, showToast, updateState]);

  const setOrderType = useCallback(
    (orderType) => {
      updateState((prev) => ({
        ...prev,
        orderType: orderType === 'takeaway' ? 'takeaway' : 'dine_in'
      }));
    },
    [updateState]
  );

  const setCustomerName = useCallback(
    (customerName) => {
      updateState((prev) => ({ ...prev, customerName: customerName.slice(0, 40) }));
    },
    [updateState]
  );

  const setDiscount = useCallback(
    (value) => {
      updateState((prev) => ({
        ...prev,
        discount: Math.max(0, Math.min(cartSummary.subtotal, Math.round(Number(value) || 0)))
      }));
    },
    [updateState, cartSummary.subtotal]
  );

  const holdCurrentOrder = useCallback(() => {
    if (!cartSummary.count) return null;
    const today = dayKey();
    const seq = state.queueDate === today ? state.queueSeq + 1 : 1;
    const created = {
      id: uid('hold'),
      no: seq,
      at: Date.now(),
      orderType: state.orderType,
      customerName: state.customerName.trim(),
      discount: state.discount,
      cashier: session?.name || 'Kasir',
      lines: state.cartLines,
      items: cartSummary.lines.map((l) => ({
        name: l.product.name,
        price: l.product.price,
        unitPrice: l.unitPrice,
        qty: l.qty,
        cat: l.product.cat,
        note: l.formattedNote
      })),
      subtotal: cartSummary.subtotal,
      total: cartSummary.total
    };
    updateState((prev) => ({
      ...prev,
      queueDate: today,
      queueSeq: seq,
      heldOrders: [created, ...prev.heldOrders],
      cartLines: [],
      discount: 0,
      customerName: ''
    }));
    showToast(`Antrian #${String(created.no).padStart(3, '0')} disimpan`);
    return created;
  }, [state, cartSummary, updateState, session, showToast]);

  const resumeHeldOrder = useCallback(
    (holdId) => {
      let resumed = false;
      updateState((prev) => {
        const target = prev.heldOrders.find((h) => h.id === holdId);
        if (!target) return prev;
        let nextHeld = prev.heldOrders.filter((h) => h.id !== holdId);
        // If current cart is non-empty, swap it into held orders safely
        if (prev.cartLines.length > 0) {
          const today = dayKey();
          const swapSeq = prev.queueDate === today ? prev.queueSeq + 1 : 1;
          nextHeld = [
            {
              id: uid('hold'),
              no: swapSeq,
              at: Date.now(),
              orderType: prev.orderType,
              customerName: prev.customerName.trim(),
              discount: prev.discount,
              cashier: session?.name || 'Kasir',
              lines: prev.cartLines,
              items: cartSummary.lines.map((l) => ({
                name: l.product.name,
                price: l.product.price,
                unitPrice: l.unitPrice,
                qty: l.qty,
                cat: l.product.cat,
                note: l.formattedNote
              })),
              subtotal: cartSummary.subtotal,
              total: cartSummary.total
            },
            ...nextHeld
          ];
          resumed = true;
          return {
            ...prev,
            queueDate: today,
            queueSeq: swapSeq,
            heldOrders: nextHeld,
            cartLines: target.lines,
            orderType: target.orderType || 'dine_in',
            customerName: target.customerName || '',
            discount: target.discount || 0
          };
        }
        resumed = true;
        return {
          ...prev,
          heldOrders: nextHeld,
          cartLines: target.lines,
          orderType: target.orderType || 'dine_in',
          customerName: target.customerName || '',
          discount: target.discount || 0
        };
      });
      if (resumed) showToast('Antrian dilanjutkan ke keranjang');
    },
    [updateState, session, cartSummary, showToast]
  );

  const deleteHeldOrder = useCallback(
    (holdId) => {
      updateState((prev) => ({
        ...prev,
        heldOrders: prev.heldOrders.filter((h) => h.id !== holdId)
      }));
      showToast('Antrian dihapus');
    },
    [updateState, showToast]
  );

  const completePayment = useCallback(
    ({ method, cash }) => {
      if (!cartSummary.count) return null;
      const isQris = method === 'qris';
      const now = Date.now();
      const today = dayKey(now);
      const nextNo = state.queueDate === today ? state.queueSeq + 1 : 1;
      const qrPayload = buildQrPayload(state.store);
      const createdTxn = {
        id: uid('t'),
        no: nextNo,
        at: now,
        orderType: state.orderType,
        customerName: state.customerName.trim(),
        cashier: session?.name || 'Kasir',
        role: session?.role || 'karyawan',
        store: {
          name: state.store.name,
          addr: state.store.addr,
          phone: state.store.phone,
          footer: state.store.footer,
          showLogoInReceipt: state.store.showLogoInReceipt !== false
        },
        wifiText: (state.store.wifiText || '').trim(),
        qrText: qrPayload ? qrPayload.text : '',
        qrCaption: qrPayload ? qrPayload.caption : '',
        items: cartSummary.lines.map((l) => ({
          name: l.product.name,
          price: l.product.price,
          unitPrice: l.unitPrice,
          qty: l.qty,
          cat: l.product.cat,
          note: l.formattedNote
        })),
        subtotal: cartSummary.subtotal,
        discount: cartSummary.discount,
        total: cartSummary.total,
        method: isQris ? 'QRIS' : 'Tunai',
        cash: isQris ? cartSummary.total : cash,
        change: isQris ? 0 : Math.max(0, cash - cartSummary.total),
        voided: false,
        voidReason: '',
        voidAt: null,
        voidBy: ''
      };

      updateState((prev) => ({
        ...prev,
        queueDate: today,
        queueSeq: nextNo,
        txns: [...prev.txns, createdTxn],
        cartLines: [],
        discount: 0,
        customerName: ''
      }));

      return createdTxn;
    },
    [state, cartSummary, session, updateState]
  );

  const toggleSoldOut = useCallback(
    (productId) => {
      let nextLabel = '';
      updateState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== productId) return p;
          const soldOut = !p.soldOut;
          nextLabel = `${p.name} ditandai ${soldOut ? 'habis' : 'tersedia'}`;
          return { ...p, soldOut };
        })
      }));
      if (nextLabel) showToast(nextLabel);
    },
    [updateState, showToast]
  );

  const saveProduct = useCallback(
    (productData, editingId = null) => {
      updateState((prev) => {
        if (editingId) {
          return {
            ...prev,
            products: prev.products.map((p) =>
              p.id === editingId ? { ...p, ...productData } : p
            )
          };
        }
        return {
          ...prev,
          products: [
            ...prev.products,
            {
              id: uid('p'),
              soldOut: false,
              image: '',
              bestSeller: false,
              customizable: false,
              ...productData
            }
          ]
        };
      });
      showToast(editingId ? 'Perubahan menu disimpan' : `Menu "${productData.name}" ditambahkan`);
    },
    [updateState, showToast]
  );

  const deleteProduct = useCallback(
    (productId) => {
      setState((prev) => {
        const idx = prev.products.findIndex((p) => p.id === productId);
        if (idx < 0) return prev;
        const removed = prev.products[idx];
        const next = {
          ...prev,
          products: prev.products.filter((p) => p.id !== productId),
          cartLines: prev.cartLines.filter((l) => l.productId !== productId)
        };
        persist(next);
        showToast(`"${removed.name}" dihapus`, {
          label: 'Urungkan',
          onClick: () => {
            updateState((cur) => {
              if (cur.products.some((p) => p.id === removed.id)) return cur;
              const arr = [...cur.products];
              arr.splice(Math.min(idx, arr.length), 0, removed);
              return { ...cur, products: arr };
            });
          }
        });
        return next;
      });
    },
    [persist, showToast, updateState]
  );

  const saveStore = useCallback(
    (storePatch) => {
      updateState((prev) => ({ ...prev, store: { ...prev.store, ...storePatch } }));
      showToast('Pengaturan toko disimpan');
    },
    [updateState, showToast]
  );

  const changeOwnerPin = useCallback(
    (newPin) => {
      updateState((prev) => ({ ...prev, ownerPin: newPin }));
      showToast('PIN owner berhasil diperbarui');
    },
    [updateState, showToast]
  );

  const voidTransaction = useCallback(
    (txnId, reason) => {
      updateState((prev) => ({
        ...prev,
        txns: prev.txns.map((t) =>
          t.id === txnId
            ? {
                ...t,
                voided: true,
                voidReason: reason.trim() || 'Dibatalkan owner',
                voidAt: Date.now(),
                voidBy: session?.name || 'Owner'
              }
            : t
        )
      }));
      showToast('Transaksi ditandai VOID');
    },
    [updateState, session, showToast]
  );

  const restoreState = useCallback(
    (newState) => {
      updateState(newState);
      showToast('Data backup berhasil dipulihkan');
    },
    [updateState, showToast]
  );

  const resetToDemo = useCallback(() => {
    updateState(createDefaultState());
    showToast('Data demo dipulihkan');
  }, [updateState, showToast]);

  return {
    state,
    session,
    toast,
    dismissToast,
    showToast,
    productMap,
    toppingProducts,
    cartSummary,
    productQtyMap,
    startSession,
    switchSession,
    addCartLine,
    updateCartLine,
    updateCartQty,
    clearCart,
    setOrderType,
    setCustomerName,
    setDiscount,
    holdCurrentOrder,
    resumeHeldOrder,
    deleteHeldOrder,
    completePayment,
    toggleSoldOut,
    saveProduct,
    deleteProduct,
    saveStore,
    changeOwnerPin,
    voidTransaction,
    restoreState,
    resetToDemo
  };
}
