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
import {
  cloudOps,
  flushSyncQueue,
  pullOrSeedCloud,
  pushAllToCloud,
  subscribeRealtime,
  subscribeSyncQueue
} from '../utils/cloudSync';
import { feedbackAdd, feedbackPaySuccess } from '../utils/feedback';
import { createDefaultState, normalizeCategories, storageAdapter } from '../utils/storage';

export function usePosState() {
  const [state, setState] = useState(() => storageAdapter.load().state);
  const [session, setSession] = useState(null);
  const [toast, setToast] = useState(null);
  const [cloudStatus, setCloudStatus] = useState('connecting');
  const [cloudError, setCloudError] = useState('');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [shiftSchemaMissing, setShiftSchemaMissing] = useState(false);
  const toastTimer = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => subscribeSyncQueue(setPendingSyncCount), []);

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

  // Pull & seed Supabase cloud on boot + subscribe Realtime
  const syncFromCloud = useCallback(async (showFeedback = false) => {
    setCloudStatus('connecting');
    try {
      const res = await pullOrSeedCloud(stateRef.current);
      if (res.status === 'connected') {
        setCloudStatus('connected');
        setCloudError('');
        setShiftSchemaMissing(!!res.shiftSchemaMissing);
        updateState((prev) => {
          const nextProducts = res.products?.length ? res.products : prev.products;
          return {
            ...prev,
            store: { ...prev.store, ...res.store },
            categories: normalizeCategories(res.categories || prev.categories, nextProducts),
            ownerPin: res.ownerPin || prev.ownerPin,
            products: nextProducts,
            txns: res.txns || prev.txns,
            heldOrders: res.heldOrders || prev.heldOrders,
            shifts: res.shiftSchemaMissing ? prev.shifts : (res.shifts || prev.shifts),
            cashMovements: res.shiftSchemaMissing ? prev.cashMovements : (res.cashMovements || prev.cashMovements)
          };
        });
        if (showFeedback) {
          clearTimeout(toastTimer.current);
          setToast({ id: uid('toast'), message: 'Data tersinkron dengan Supabase', action: null });
          toastTimer.current = setTimeout(() => setToast(null), 2400);
        }
      } else {
        setCloudStatus(res.status || 'offline');
        setCloudError(res.error || '');
      }
    } catch (err) {
      setCloudStatus('offline');
      setCloudError(err?.message || 'Gagal terhubung ke cloud');
    }
  }, [updateState]);

  const forcePushCloud = useCallback(async () => {
    await pushAllToCloud(stateRef.current);
    setCloudStatus('connected');
    setCloudError('');
  }, []);

  // Only subscribe to Supabase Realtime once tables are confirmed connected!
  useEffect(() => {
    syncFromCloud(false);
  }, [syncFromCloud]);

  // Auto-retry offline sync queue when back online, focused, or periodically
  useEffect(() => {
    const tryFlush = () => {
      flushSyncQueue().then((res) => {
        if (res?.flushed > 0) {
          setCloudStatus('connected');
          setCloudError('');
        }
        if (res?.shiftSchemaMissing) setShiftSchemaMissing(true);
      }).catch(() => {});
    };
    window.addEventListener('online', tryFlush);
    window.addEventListener('focus', tryFlush);
    const id = setInterval(() => {
      if (navigator.onLine !== false) tryFlush();
    }, 30000);
    return () => {
      window.removeEventListener('online', tryFlush);
      window.removeEventListener('focus', tryFlush);
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (cloudStatus !== 'connected') return;
    const unsub = subscribeRealtime({
      includeShifts: !shiftSchemaMissing,
      onStore: (data) => {
        if (!data) return;
        updateState((prev) => ({
          ...prev,
          store: { ...prev.store, ...data.store },
          categories: data.categories ? normalizeCategories(data.categories, prev.products) : prev.categories,
          ownerPin: data.ownerPin || prev.ownerPin
        }));
      },
      onProduct: (eventType, product, oldId) => {
        updateState((prev) => {
          if (eventType === 'DELETE' && oldId) {
            return { ...prev, products: prev.products.filter((p) => p.id !== oldId) };
          }
          if (!product) return prev;
          const exists = prev.products.some((p) => p.id === product.id);
          return {
            ...prev,
            products: exists
              ? prev.products.map((p) => (p.id === product.id ? product : p))
              : [...prev.products, product]
          };
        });
      },
      onTxn: (eventType, txn, oldId) => {
        updateState((prev) => {
          if (eventType === 'DELETE' && oldId) {
            return { ...prev, txns: prev.txns.filter((t) => t.id !== oldId) };
          }
          if (!txn) return prev;
          const exists = prev.txns.some((t) => t.id === txn.id);
          return {
            ...prev,
            txns: exists
              ? prev.txns.map((t) => (t.id === txn.id ? txn : t))
              : [...prev.txns, txn]
          };
        });
      },
      onHeld: (eventType, held, oldId) => {
        updateState((prev) => {
          if (eventType === 'DELETE' && oldId) {
            return { ...prev, heldOrders: prev.heldOrders.filter((h) => h.id !== oldId) };
          }
          if (!held) return prev;
          const exists = prev.heldOrders.some((h) => h.id === held.id);
          return {
            ...prev,
            heldOrders: exists
              ? prev.heldOrders.map((h) => (h.id === held.id ? held : h))
              : [held, ...prev.heldOrders]
          };
        });
      },
      onShift: (eventType, shift, oldId) => {
        updateState((prev) => {
          if (eventType === 'DELETE' && oldId) {
            return { ...prev, shifts: prev.shifts.filter((s) => s.id !== oldId) };
          }
          if (!shift) return prev;
          const exists = prev.shifts.some((s) => s.id === shift.id);
          const next = exists
            ? prev.shifts.map((s) => (s.id === shift.id ? shift : s))
            : [shift, ...prev.shifts];
          return { ...prev, shifts: next.sort((a, b) => b.openedAt - a.openedAt) };
        });
      },
      onCash: (eventType, cash, oldId) => {
        updateState((prev) => {
          if (eventType === 'DELETE' && oldId) {
            return { ...prev, cashMovements: prev.cashMovements.filter((c) => c.id !== oldId) };
          }
          if (!cash) return prev;
          const exists = prev.cashMovements.some((c) => c.id === cash.id);
          const next = exists
            ? prev.cashMovements.map((c) => (c.id === cash.id ? cash : c))
            : [cash, ...prev.cashMovements];
          return { ...prev, cashMovements: next.sort((a, b) => b.at - a.at) };
        });
      }
    });
    return () => unsub();
  }, [cloudStatus, shiftSchemaMissing, updateState]);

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
      updateState((prev) => {
        const next = {
          ...prev,
          ownerPin: newPin ? newPin : prev.ownerPin,
          lastCashier: name,
          lastRole: role
        };
        if (newPin) cloudOps.saveStore(next.store, newPin, next.categories).catch(() => {});
        return next;
      });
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
      feedbackAdd(stateRef.current.store.soundFeedback !== false);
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
    cloudOps.upsertHeld(created).catch(() => {});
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
      cloudOps.deleteHeld(holdId).catch(() => {});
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

      cloudOps.upsertTxn(createdTxn).catch(() => {});
      feedbackPaySuccess(state.store.soundFeedback !== false);
      return createdTxn;
    },
    [state, cartSummary, session, updateState]
  );

  const toggleSoldOut = useCallback(
    (productId) => {
      const target = stateRef.current.products.find((p) => p.id === productId);
      if (!target) return;
      const updated = { ...target, soldOut: !target.soldOut };
      const idx = stateRef.current.products.findIndex((p) => p.id === productId);
      updateState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === productId ? updated : p))
      }));
      cloudOps.upsertProduct(updated, Math.max(0, idx)).catch(() => {});
      showToast(`${target.name} ditandai ${updated.soldOut ? 'habis' : 'tersedia'}`);
    },
    [updateState, showToast]
  );

  const saveProduct = useCallback(
    (productData, editingId = null) => {
      const products = stateRef.current.products;
      if (editingId) {
        const idx = products.findIndex((p) => p.id === editingId);
        const existing = products[idx];
        const merged = { ...existing, ...productData };
        updateState((prev) => ({
          ...prev,
          products: prev.products.map((p) => (p.id === editingId ? merged : p))
        }));
        cloudOps.upsertProduct(merged, Math.max(0, idx)).catch(() => {});
        showToast('Perubahan menu disimpan');
      } else {
        const created = {
          id: uid('p'),
          soldOut: false,
          image: '',
          bestSeller: false,
          customizable: false,
          ...productData
        };
        updateState((prev) => ({
          ...prev,
          products: [...prev.products, created]
        }));
        cloudOps.upsertProduct(created, products.length).catch(() => {});
        showToast(`Menu "${productData.name}" ditambahkan`);
      }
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
        cloudOps.deleteProduct(productId).catch(() => {});
        showToast(`"${removed.name}" dihapus`, {
          label: 'Urungkan',
          onClick: () => {
            updateState((cur) => {
              if (cur.products.some((p) => p.id === removed.id)) return cur;
              const arr = [...cur.products];
              arr.splice(Math.min(idx, arr.length), 0, removed);
              return { ...cur, products: arr };
            });
            cloudOps.upsertProduct(removed, idx).catch(() => {});
          }
        });
        return next;
      });
    },
    [persist, showToast, updateState]
  );

  const saveStore = useCallback(
    (storePatch) => {
      const merged = { ...stateRef.current.store, ...storePatch };
      updateState((prev) => ({ ...prev, store: merged }));
      cloudOps.saveStore(merged, stateRef.current.ownerPin, stateRef.current.categories).catch(() => {});
      showToast('Pengaturan toko disimpan');
    },
    [updateState, showToast]
  );

  const changeOwnerPin = useCallback(
    (newPin) => {
      updateState((prev) => ({ ...prev, ownerPin: newPin }));
      cloudOps.saveStore(stateRef.current.store, newPin, stateRef.current.categories).catch(() => {});
      showToast('PIN owner berhasil diperbarui');
    },
    [updateState, showToast]
  );

  const saveCategory = useCallback(
    (catData, oldName = null) => {
      const cleanName = String(catData?.name || '').trim().slice(0, 36);
      if (!cleanName) return false;
      const cleanShort = String(catData?.short || '').trim().slice(0, 16) || cleanName.split(/\s+/)[0].slice(0, 16);
      const entry = {
        name: cleanName,
        short: cleanShort,
        icon: catData.icon || 'tag',
        bg: catData.bg || '#f5f2ee',
        border: catData.border || '#dfd7cf',
        color: catData.color || '#574c43'
      };

      const curCats = stateRef.current.categories || [];
      const curProducts = stateRef.current.products || [];
      const renamed = !!oldName && oldName !== cleanName;

      const updatedCats = oldName
        ? curCats.map((c) => (c.name === oldName ? entry : c))
        : [...curCats, entry];
      const nextCats = normalizeCategories(updatedCats, renamed ? curProducts.map((p) => (p.cat === oldName ? { ...p, cat: cleanName } : p)) : curProducts);

      const changedProducts = [];
      const nextProducts = renamed
        ? curProducts.map((p, idx) => {
            if (p.cat !== oldName) return p;
            const upd = { ...p, cat: cleanName };
            changedProducts.push({ product: upd, sortOrder: idx });
            return upd;
          })
        : curProducts;

      updateState((prev) => ({
        ...prev,
        categories: nextCats,
        products: nextProducts
      }));

      cloudOps.saveStore(stateRef.current.store, stateRef.current.ownerPin, nextCats).catch(() => {});
      changedProducts.forEach(({ product, sortOrder }) => {
        cloudOps.upsertProduct(product, sortOrder).catch(() => {});
      });

      showToast(oldName ? `Kategori "${cleanName}" diperbarui` : `Kategori "${cleanName}" ditambahkan`);
      return true;
    },
    [updateState, showToast]
  );

  const deleteCategory = useCallback(
    (catName) => {
      if (!catName || catName.toLowerCase() === 'lainnya') {
        showToast('Kategori "Lainnya" tidak dapat dihapus');
        return;
      }
      const curCats = stateRef.current.categories || [];
      const curProducts = stateRef.current.products || [];
      const movedProducts = [];
      const nextProducts = curProducts.map((p, idx) => {
        if (p.cat !== catName) return p;
        const upd = { ...p, cat: 'Lainnya' };
        movedProducts.push({ product: upd, sortOrder: idx });
        return upd;
      });
      const nextCats = normalizeCategories(
        curCats.filter((c) => c.name !== catName),
        nextProducts
      );

      updateState((prev) => ({
        ...prev,
        categories: nextCats,
        products: nextProducts
      }));

      cloudOps.saveStore(stateRef.current.store, stateRef.current.ownerPin, nextCats).catch(() => {});
      movedProducts.forEach(({ product, sortOrder }) => {
        cloudOps.upsertProduct(product, sortOrder).catch(() => {});
      });

      showToast(
        movedProducts.length
          ? `Kategori dihapus (${movedProducts.length} menu pindah ke Lainnya)`
          : `Kategori "${catName}" dihapus`
      );
    },
    [updateState, showToast]
  );

  const moveCategory = useCallback(
    (catName, direction) => {
      const curCats = [...(stateRef.current.categories || [])];
      const idx = curCats.findIndex((c) => c.name === catName);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= curCats.length) return;
      const [item] = curCats.splice(idx, 1);
      curCats.splice(targetIdx, 0, item);
      updateState((prev) => ({ ...prev, categories: curCats }));
      cloudOps.saveStore(stateRef.current.store, stateRef.current.ownerPin, curCats).catch(() => {});
    },
    [updateState]
  );

  const voidTransaction = useCallback(
    (txnId, reason) => {
      const existing = stateRef.current.txns.find((t) => t.id === txnId);
      const updated = existing
        ? {
            ...existing,
            voided: true,
            voidReason: reason.trim() || 'Dibatalkan owner',
            voidAt: Date.now(),
            voidBy: session?.name || 'Owner'
          }
        : null;
      updateState((prev) => ({
        ...prev,
        txns: prev.txns.map((t) => (t.id === txnId && updated ? updated : t))
      }));
      if (updated) cloudOps.upsertTxn(updated).catch(() => {});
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

  const activeShift = useMemo(
    () => (state.shifts || []).find((s) => s.status === 'open') || null,
    [state.shifts]
  );

  const shiftSummary = useMemo(() => {
    const today = dayKey();
    const relevantTxns = activeShift
      ? state.txns.filter((t) => t.at >= activeShift.openedAt)
      : state.txns.filter((t) => dayKey(t.at) === today);
    const activeTxns = relevantTxns.filter((t) => !t.voided);
    const voidTxns = relevantTxns.filter((t) => t.voided);
    const salesTunai = activeTxns
      .filter((t) => t.method !== 'QRIS')
      .reduce((s, t) => s + t.total, 0);
    const salesQris = activeTxns
      .filter((t) => t.method === 'QRIS')
      .reduce((s, t) => s + t.total, 0);
    const salesTotal = salesTunai + salesQris;

    const movements = activeShift
      ? (state.cashMovements || []).filter(
          (cm) => cm.shiftId === activeShift.id || (!cm.shiftId && cm.at >= activeShift.openedAt)
        )
      : (state.cashMovements || []).filter((cm) => dayKey(cm.at) === today);

    const cashOutTotal = movements
      .filter((cm) => cm.type !== 'in')
      .reduce((s, cm) => s + cm.amount, 0);
    const cashInTotal = movements
      .filter((cm) => cm.type === 'in')
      .reduce((s, cm) => s + cm.amount, 0);

    const openingCash = activeShift ? activeShift.openingCash : 0;
    const expectedCash = openingCash + salesTunai + cashInTotal - cashOutTotal;

    return {
      status: activeShift ? 'open' : 'preview',
      openedAt: activeShift ? activeShift.openedAt : new Date().setHours(0, 0, 0, 0),
      openedBy: activeShift ? activeShift.openedBy : session?.name || 'Kasir',
      openingCash,
      salesTunai,
      salesQris,
      salesTotal,
      txnCount: activeTxns.length,
      voidCount: voidTxns.length,
      cashOutTotal,
      cashInTotal,
      expectedCash,
      movements
    };
  }, [activeShift, state.txns, state.cashMovements, session]);

  const openShift = useCallback(
    (openingCash, note = '') => {
      const now = Date.now();
      const created = {
        id: uid('sh'),
        openedAt: now,
        closedAt: null,
        queueDate: dayKey(now),
        openedBy: session?.name || 'Kasir',
        closedBy: '',
        openingCash: Math.max(0, Math.round(Number(openingCash) || 0)),
        expectedCash: null,
        actualCash: null,
        diffCash: null,
        salesTunai: 0,
        salesQris: 0,
        salesTotal: 0,
        txnCount: 0,
        voidCount: 0,
        cashOutTotal: 0,
        note: String(note || '').slice(0, 100),
        status: 'open'
      };
      updateState((prev) => ({
        ...prev,
        shifts: [created, ...(prev.shifts || [])]
      }));
      cloudOps.upsertShift(created).catch(() => {});
      showToast(`Shift dibuka dengan modal Rp ${Math.round(created.openingCash).toLocaleString('id-ID')}`);
      return created;
    },
    [session, updateState, showToast]
  );

  const closeShift = useCallback(
    (actualCash, note = '') => {
      if (!activeShift) return null;
      const actual = Math.max(0, Math.round(Number(actualCash) || 0));
      const diff = actual - shiftSummary.expectedCash;
      const closed = {
        ...activeShift,
        closedAt: Date.now(),
        closedBy: session?.name || 'Kasir',
        expectedCash: shiftSummary.expectedCash,
        actualCash: actual,
        diffCash: diff,
        salesTunai: shiftSummary.salesTunai,
        salesQris: shiftSummary.salesQris,
        salesTotal: shiftSummary.salesTotal,
        txnCount: shiftSummary.txnCount,
        voidCount: shiftSummary.voidCount,
        cashOutTotal: shiftSummary.cashOutTotal,
        note: String(note || activeShift.note || '').slice(0, 120),
        status: 'closed'
      };
      updateState((prev) => ({
        ...prev,
        shifts: (prev.shifts || []).map((s) => (s.id === closed.id ? closed : s))
      }));
      cloudOps.upsertShift(closed).catch(() => {});
      showToast('Shift ditutup — Z-Report siap dicetak');
      return { ...closed, movements: shiftSummary.movements, cashInTotal: shiftSummary.cashInTotal };
    },
    [activeShift, shiftSummary, session, updateState, showToast]
  );

  const addCashMovement = useCallback(
    ({ type = 'out', category = 'Lainnya', amount = 0, note = '' }) => {
      const cleanAmt = Math.max(0, Math.round(Number(amount) || 0));
      if (cleanAmt <= 0) return null;
      const now = Date.now();
      const created = {
        id: uid('cm'),
        shiftId: activeShift?.id || null,
        at: now,
        queueDate: dayKey(now),
        type: type === 'in' ? 'in' : 'out',
        category: category || 'Lainnya',
        amount: cleanAmt,
        note: String(note || '').slice(0, 100),
        cashier: session?.name || 'Kasir'
      };
      updateState((prev) => ({
        ...prev,
        cashMovements: [created, ...(prev.cashMovements || [])]
      }));
      cloudOps.upsertCash(created).catch(() => {});
      showToast(`${created.type === 'in' ? 'Kas masuk' : 'Kas keluar'} disimpan`);
      return created;
    },
    [activeShift, session, updateState, showToast]
  );

  const deleteCashMovement = useCallback(
    (id) => {
      updateState((prev) => ({
        ...prev,
        cashMovements: (prev.cashMovements || []).filter((cm) => cm.id !== id)
      }));
      cloudOps.deleteCash(id).catch(() => {});
      showToast('Catatan kas dihapus');
    },
    [updateState, showToast]
  );

  return {
    state,
    session,
    toast,
    cloudStatus,
    cloudError,
    pendingSyncCount,
    shiftSchemaMissing,
    activeShift,
    shiftSummary,
    openShift,
    closeShift,
    addCashMovement,
    deleteCashMovement,
    syncFromCloud,
    forcePushCloud,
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
    saveCategory,
    deleteCategory,
    moveCategory,
    voidTransaction,
    restoreState,
    resetToDemo
  };
}
