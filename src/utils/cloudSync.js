import { AUTO_PRINT_MODES } from '../data/defaults';
import { dayKey } from './format';
import { normalizeCategories } from './storage';
import { supabase } from './supabase';

const SYNC_QUEUE_KEY = 'kasir.dapurcilok.syncQueue.v1';
const queueListeners = new Set();
let isFlushing = false;

function readQueue() {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items) {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
  const count = items.length;
  queueListeners.forEach((fn) => fn(count));
}

export function getSyncQueueCount() {
  return readQueue().length;
}

export function subscribeSyncQueue(fn) {
  queueListeners.add(fn);
  fn(readQueue().length);
  return () => queueListeners.delete(fn);
}

function enqueueOp(dedupeKey, op, payload) {
  const queue = readQueue().filter((item) => item.key !== dedupeKey);
  queue.push({
    key: dedupeKey,
    op,
    payload,
    createdAt: Date.now(),
    attempts: 0
  });
  // Cap queue defensively so localStorage cannot grow unbounded
  writeQueue(queue.slice(-300));
}

function isMissingTableError(error) {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return error.code === '42P01' || error.code === 'PGRST205' || msg.includes('could not find the table');
}

function isMissingColumnError(error) {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return error.code === '42703' || error.code === 'PGRST204' || (msg.includes('column') && msg.includes('does not exist'));
}

/* Mapping helpers between app camelCase and Postgres snake_case */
export function storeToRow(store, ownerPin = '', includeNewCols = true, categories = undefined) {
  const base = {
    id: 'default',
    name: store.name || 'Dapur Cilok',
    addr: store.addr || '',
    phone: store.phone || '',
    footer: store.footer || '',
    wifi_text: store.wifiText || '',
    qr_mode: store.qrMode === 'link' ? 'link' : 'wifi',
    qr_ssid: store.qrSsid || '',
    qr_pass: store.qrPass || '',
    qr_url: store.qrUrl || '',
    paper: store.paper || '58',
    show_logo_in_receipt: store.showLogoInReceipt !== false,
    owner_pin: ownerPin || '',
    updated_at: new Date().toISOString()
  };
  if (includeNewCols) {
    base.auto_print_mode = AUTO_PRINT_MODES.some((m) => m.id === store.autoPrintMode)
      ? store.autoPrintMode
      : 'both';
    base.sound_feedback = store.soundFeedback !== false;
    if (Array.isArray(categories) && categories.length) {
      base.categories = categories;
    }
  }
  return base;
}

export function rowToStore(row) {
  if (!row) return null;
  const hasCategories = Array.isArray(row.categories) && row.categories.length > 0;
  return {
    store: {
      name: row.name || 'Dapur Cilok',
      addr: row.addr || '',
      phone: row.phone || '',
      footer: row.footer || '',
      wifiText: row.wifi_text || '',
      qrMode: row.qr_mode === 'link' ? 'link' : 'wifi',
      qrSsid: row.qr_ssid || '',
      qrPass: row.qr_pass || '',
      qrUrl: row.qr_url || '',
      paper: row.paper || '58',
      showLogoInReceipt: row.show_logo_in_receipt !== false,
      autoPrintMode: AUTO_PRINT_MODES.some((m) => m.id === row.auto_print_mode)
        ? row.auto_print_mode
        : 'both',
      soundFeedback: typeof row.sound_feedback === 'boolean' ? row.sound_feedback : true
    },
    categories: hasCategories ? normalizeCategories(row.categories) : null,
    ownerPin: typeof row.owner_pin === 'string' && /^\d{4,6}$/.test(row.owner_pin) ? row.owner_pin : ''
  };
}

export function productToRow(p, sortOrder = 0) {
  return {
    id: p.id,
    cat: p.cat || 'Lainnya',
    name: p.name,
    price: Math.max(0, Math.round(Number(p.price) || 0)),
    desc: p.desc || '',
    image: p.image || '',
    best_seller: !!p.bestSeller,
    customizable: !!p.customizable,
    sold_out: !!p.soldOut,
    sort_order: sortOrder,
    updated_at: new Date().toISOString()
  };
}

export function rowToProduct(row) {
  return {
    id: row.id,
    cat: row.cat || 'Lainnya',
    name: row.name,
    price: Math.max(0, Math.round(Number(row.price) || 0)),
    desc: row.desc || '',
    image: row.image || '',
    bestSeller: !!row.best_seller,
    customizable: !!row.customizable,
    soldOut: !!row.sold_out
  };
}

export function txnToRow(t) {
  return {
    id: t.id,
    no: Number(t.no) || 0,
    at_ms: Number(t.at) || Date.now(),
    queue_date: dayKey(t.at || Date.now()),
    order_type: t.orderType === 'takeaway' ? 'takeaway' : 'dine_in',
    customer_name: t.customerName || '',
    cashier: t.cashier || '',
    role: t.role || 'karyawan',
    store_snapshot: t.store || {},
    wifi_text: t.wifiText || '',
    qr_text: t.qrText || '',
    qr_caption: t.qrCaption || '',
    items: Array.isArray(t.items) ? t.items : [],
    subtotal: Math.round(Number(t.subtotal) || 0),
    discount: Math.round(Number(t.discount) || 0),
    total: Math.round(Number(t.total) || 0),
    method: t.method || 'Tunai',
    cash: Math.round(Number(t.cash) || 0),
    change_amt: Math.round(Number(t.change) || 0),
    voided: !!t.voided,
    void_reason: t.voidReason || '',
    void_at_ms: t.voidAt ? Number(t.voidAt) : null,
    void_by: t.voidBy || ''
  };
}

export function rowToTxn(row) {
  return {
    id: row.id,
    no: Number(row.no) || 0,
    at: Number(row.at_ms) || Date.now(),
    orderType: row.order_type === 'takeaway' ? 'takeaway' : 'dine_in',
    customerName: row.customer_name || '',
    cashier: row.cashier || '',
    role: row.role || 'karyawan',
    store: row.store_snapshot || {},
    wifiText: row.wifi_text || '',
    qrText: row.qr_text || '',
    qrCaption: row.qr_caption || '',
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Math.round(Number(row.subtotal) || 0),
    discount: Math.round(Number(row.discount) || 0),
    total: Math.round(Number(row.total) || 0),
    method: row.method || 'Tunai',
    cash: Math.round(Number(row.cash) || 0),
    change: Math.round(Number(row.change_amt) || 0),
    voided: !!row.voided,
    voidReason: row.void_reason || '',
    voidAt: row.void_at_ms ? Number(row.void_at_ms) : null,
    voidBy: row.void_by || ''
  };
}

export function heldToRow(h) {
  return {
    id: h.id,
    no: Number(h.no) || 0,
    at_ms: Number(h.at) || Date.now(),
    queue_date: dayKey(h.at || Date.now()),
    order_type: h.orderType === 'takeaway' ? 'takeaway' : 'dine_in',
    customer_name: h.customerName || '',
    discount: Math.round(Number(h.discount) || 0),
    cashier: h.cashier || '',
    lines: Array.isArray(h.lines) ? h.lines : [],
    items: Array.isArray(h.items) ? h.items : [],
    subtotal: Math.round(Number(h.subtotal) || 0),
    total: Math.round(Number(h.total) || 0)
  };
}

export function rowToHeld(row) {
  return {
    id: row.id,
    no: Number(row.no) || 0,
    at: Number(row.at_ms) || Date.now(),
    orderType: row.order_type === 'takeaway' ? 'takeaway' : 'dine_in',
    customerName: row.customer_name || '',
    discount: Math.round(Number(row.discount) || 0),
    cashier: row.cashier || '',
    lines: Array.isArray(row.lines) ? row.lines : [],
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Math.round(Number(row.subtotal) || 0),
    total: Math.round(Number(row.total) || 0)
  };
}

export function shiftToRow(sh) {
  return {
    id: sh.id,
    opened_at_ms: Number(sh.openedAt) || Date.now(),
    closed_at_ms: sh.closedAt ? Number(sh.closedAt) : null,
    queue_date: sh.queueDate || dayKey(sh.openedAt || Date.now()),
    opened_by: sh.openedBy || '',
    closed_by: sh.closedBy || '',
    opening_cash: Math.max(0, Math.round(Number(sh.openingCash) || 0)),
    expected_cash: sh.expectedCash === null || sh.expectedCash === undefined ? null : Math.round(Number(sh.expectedCash) || 0),
    actual_cash: sh.actualCash === null || sh.actualCash === undefined ? null : Math.round(Number(sh.actualCash) || 0),
    diff_cash: sh.diffCash === null || sh.diffCash === undefined ? null : Math.round(Number(sh.diffCash) || 0),
    sales_tunai: Math.round(Number(sh.salesTunai) || 0),
    sales_qris: Math.round(Number(sh.salesQris) || 0),
    sales_total: Math.round(Number(sh.salesTotal) || 0),
    txn_count: Math.round(Number(sh.txnCount) || 0),
    void_count: Math.round(Number(sh.voidCount) || 0),
    cash_out_total: Math.round(Number(sh.cashOutTotal) || 0),
    note: sh.note || '',
    status: sh.status === 'closed' ? 'closed' : 'open',
    updated_at: new Date().toISOString()
  };
}

export function rowToShift(row) {
  return {
    id: row.id,
    openedAt: Number(row.opened_at_ms) || Date.now(),
    closedAt: row.closed_at_ms ? Number(row.closed_at_ms) : null,
    queueDate: row.queue_date || dayKey(row.opened_at_ms || Date.now()),
    openedBy: row.opened_by || '',
    closedBy: row.closed_by || '',
    openingCash: Math.max(0, Math.round(Number(row.opening_cash) || 0)),
    expectedCash: row.expected_cash === null || row.expected_cash === undefined ? null : Math.round(Number(row.expected_cash) || 0),
    actualCash: row.actual_cash === null || row.actual_cash === undefined ? null : Math.round(Number(row.actual_cash) || 0),
    diffCash: row.diff_cash === null || row.diff_cash === undefined ? null : Math.round(Number(row.diff_cash) || 0),
    salesTunai: Math.round(Number(row.sales_tunai) || 0),
    salesQris: Math.round(Number(row.sales_qris) || 0),
    salesTotal: Math.round(Number(row.sales_total) || 0),
    txnCount: Math.round(Number(row.txn_count) || 0),
    voidCount: Math.round(Number(row.void_count) || 0),
    cashOutTotal: Math.round(Number(row.cash_out_total) || 0),
    note: row.note || '',
    status: row.status === 'closed' ? 'closed' : 'open'
  };
}

export function cashToRow(cm) {
  return {
    id: cm.id,
    shift_id: cm.shiftId || null,
    at_ms: Number(cm.at) || Date.now(),
    queue_date: cm.queueDate || dayKey(cm.at || Date.now()),
    type: cm.type === 'in' ? 'in' : 'out',
    category: cm.category || 'Lainnya',
    amount: Math.max(0, Math.round(Number(cm.amount) || 0)),
    note: cm.note || '',
    cashier: cm.cashier || ''
  };
}

export function rowToCash(row) {
  return {
    id: row.id,
    shiftId: row.shift_id || null,
    at: Number(row.at_ms) || Date.now(),
    queueDate: row.queue_date || dayKey(row.at_ms || Date.now()),
    type: row.type === 'in' ? 'in' : 'out',
    category: row.category || 'Lainnya',
    amount: Math.max(0, Math.round(Number(row.amount) || 0)),
    note: row.note || '',
    cashier: row.cashier || ''
  };
}

async function upsertStoreCompat(store, ownerPin, categories = undefined) {
  let res = await supabase.from('store_settings').upsert(storeToRow(store, ownerPin, true, categories));
  if (res.error && isMissingColumnError(res.error)) {
    // Retry without categories first (in case auto_print_mode/sound_feedback exist)
    const withoutCats = storeToRow(store, ownerPin, true, undefined);
    res = await supabase.from('store_settings').upsert(withoutCats);
    if (res.error && isMissingColumnError(res.error)) {
      res = await supabase.from('store_settings').upsert(storeToRow(store, ownerPin, false));
    }
  }
  return res;
}

async function executeQueuedItem(item) {
  const { op, payload } = item;
  switch (op) {
    case 'save_store':
      return upsertStoreCompat(payload.store, payload.ownerPin, payload.categories);
    case 'upsert_product':
      return supabase.from('products').upsert(productToRow(payload.product, payload.sortOrder || 0));
    case 'delete_product':
      return supabase.from('products').delete().eq('id', payload.id);
    case 'upsert_txn':
      return supabase.from('transactions').upsert(txnToRow(payload.txn));
    case 'upsert_held':
      return supabase.from('held_orders').upsert(heldToRow(payload.held));
    case 'delete_held':
      return supabase.from('held_orders').delete().eq('id', payload.id);
    case 'upsert_shift':
      return supabase.from('shifts').upsert(shiftToRow(payload.shift));
    case 'delete_shift':
      return supabase.from('shifts').delete().eq('id', payload.id);
    case 'upsert_cash':
      return supabase.from('cash_movements').upsert(cashToRow(payload.cash));
    case 'delete_cash':
      return supabase.from('cash_movements').delete().eq('id', payload.id);
    default:
      return { error: null };
  }
}

export async function flushSyncQueue() {
  if (!supabase || isFlushing) return { flushed: 0, remaining: getSyncQueueCount() };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { flushed: 0, remaining: getSyncQueueCount() };
  }
  const initial = readQueue();
  if (!initial.length) return { flushed: 0, remaining: 0 };

  isFlushing = true;
  let flushed = 0;
  const remaining = [];
  let skipShiftTables = false;

  try {
    for (const item of initial) {
      if (skipShiftTables && (item.op.includes('shift') || item.op.includes('cash'))) {
        remaining.push(item);
        continue;
      }
      try {
        const res = await executeQueuedItem(item);
        if (res?.error) {
          if (isMissingTableError(res.error) && (item.op.includes('shift') || item.op.includes('cash'))) {
            skipShiftTables = true;
          }
          remaining.push({ ...item, attempts: (item.attempts || 0) + 1 });
        } else {
          flushed += 1;
        }
      } catch {
        remaining.push({ ...item, attempts: (item.attempts || 0) + 1 });
      }
    }
    writeQueue(remaining);
    return { flushed, remaining: remaining.length, shiftSchemaMissing: skipShiftTables };
  } finally {
    isFlushing = false;
  }
}

async function runOrQueue(dedupeKey, op, payload) {
  if (!supabase) return { queued: false };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueueOp(dedupeKey, op, payload);
    return { queued: true };
  }
  try {
    const res = await executeQueuedItem({ op, payload });
    if (res?.error) {
      enqueueOp(dedupeKey, op, payload);
      return { queued: true, error: res.error };
    }
    return { queued: false };
  } catch (err) {
    enqueueOp(dedupeKey, op, payload);
    return { queued: true, error: err };
  }
}

export async function pullOrSeedCloud(localState) {
  if (!supabase) return { status: 'disabled' };

  // Flush pending local writes first so server never overwrites newer offline edits
  await flushSyncQueue();

  const [storeRes, prodRes, txnRes, heldRes] = await Promise.all([
    supabase.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('products').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
    supabase.from('transactions').select('*').order('at_ms', { ascending: true }).limit(1000),
    supabase.from('held_orders').select('*').order('at_ms', { ascending: false })
  ]);

  const anyError = storeRes.error || prodRes.error || txnRes.error || heldRes.error;
  if (anyError) {
    if (isMissingTableError(anyError)) {
      return { status: 'needs_schema', error: 'Tabel Supabase belum dibuat. Jalankan supabase/schema.sql di SQL Editor.' };
    }
    return { status: 'offline', error: anyError.message || 'Gagal terhubung ke Supabase' };
  }

  // Optional new tables (shifts & cash_movements) — degrade gracefully if user hasn't re-run schema.sql
  let shiftSchemaMissing = false;
  let shifts = Array.isArray(localState.shifts) ? localState.shifts : [];
  let cashMovements = Array.isArray(localState.cashMovements) ? localState.cashMovements : [];

  const [shiftRes, cashRes] = await Promise.all([
    supabase.from('shifts').select('*').order('opened_at_ms', { ascending: false }).limit(200),
    supabase.from('cash_movements').select('*').order('at_ms', { ascending: false }).limit(500)
  ]);

  if (shiftRes.error || cashRes.error) {
    if (isMissingTableError(shiftRes.error) || isMissingTableError(cashRes.error)) {
      shiftSchemaMissing = true;
    }
  } else {
    shifts = Array.isArray(shiftRes.data) ? shiftRes.data.map(rowToShift) : [];
    cashMovements = Array.isArray(cashRes.data) ? cashRes.data.map(rowToCash) : [];
  }

  // Seed store_settings if missing
  if (!storeRes.data) {
    await upsertStoreCompat(localState.store, localState.ownerPin, localState.categories);
  }

  // Seed products if empty (first-time setup!)
  let products = Array.isArray(prodRes.data) ? prodRes.data.map(rowToProduct) : [];
  if (!products.length && localState.products.length) {
    const rows = localState.products.map((p, idx) => productToRow(p, idx));
    const seedRes = await supabase.from('products').upsert(rows);
    if (!seedRes.error) products = localState.products;
  }

  // Seed existing local transactions if cloud is empty
  let txns = Array.isArray(txnRes.data) ? txnRes.data.map(rowToTxn) : [];
  if (!txns.length && localState.txns.length) {
    const rows = localState.txns.map(txnToRow);
    const seedTx = await supabase.from('transactions').upsert(rows);
    if (!seedTx.error) txns = localState.txns;
  }

  const heldOrders = Array.isArray(heldRes.data) ? heldRes.data.map(rowToHeld) : [];
  const storeData = storeRes.data ? rowToStore(storeRes.data) : null;

  // Keep local-only store fields if remote row hasn't migrated the new columns yet
  const remoteHasAutoPrint = storeRes.data && Object.prototype.hasOwnProperty.call(storeRes.data, 'auto_print_mode');
  const remoteHasSound = storeRes.data && Object.prototype.hasOwnProperty.call(storeRes.data, 'sound_feedback');
  const mergedStore = storeData?.store
    ? {
        ...storeData.store,
        autoPrintMode: remoteHasAutoPrint ? storeData.store.autoPrintMode : localState.store.autoPrintMode,
        soundFeedback: remoteHasSound ? storeData.store.soundFeedback : localState.store.soundFeedback,
        ttsTemplate: localState.store.ttsTemplate,
        ttsRate: localState.store.ttsRate,
        ttsBoostVolume: localState.store.ttsBoostVolume,
        timerWarnMin: localState.store.timerWarnMin,
        timerDangerMin: localState.store.timerDangerMin
      }
    : localState.store;

  return {
    status: 'connected',
    shiftSchemaMissing,
    store: mergedStore,
    categories: storeData?.categories || localState.categories,
    ownerPin: storeData?.ownerPin || localState.ownerPin,
    products,
    txns,
    heldOrders,
    shifts,
    cashMovements
  };
}

export async function pushAllToCloud(state) {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi');
  const results = await Promise.all([
    upsertStoreCompat(state.store, state.ownerPin, state.categories),
    state.products.length
      ? supabase.from('products').upsert(state.products.map((p, idx) => productToRow(p, idx)))
      : Promise.resolve({ error: null }),
    state.txns.length
      ? supabase.from('transactions').upsert(state.txns.map(txnToRow))
      : Promise.resolve({ error: null }),
    state.heldOrders.length
      ? supabase.from('held_orders').upsert(state.heldOrders.map(heldToRow))
      : Promise.resolve({ error: null })
  ]);
  const coreErr = results.find((r) => r.error)?.error;
  if (coreErr) throw coreErr;

  // Push shifts & cash movements if tables exist
  if (Array.isArray(state.shifts) && state.shifts.length) {
    const shRes = await supabase.from('shifts').upsert(state.shifts.map(shiftToRow));
    if (shRes.error && !isMissingTableError(shRes.error)) throw shRes.error;
  }
  if (Array.isArray(state.cashMovements) && state.cashMovements.length) {
    const cmRes = await supabase.from('cash_movements').upsert(state.cashMovements.map(cashToRow));
    if (cmRes.error && !isMissingTableError(cmRes.error)) throw cmRes.error;
  }
}

export const cloudOps = {
  saveStore(store, ownerPin, categories = undefined) {
    return runOrQueue('save_store', 'save_store', { store, ownerPin, categories });
  },
  upsertProduct(product, sortOrder = 0) {
    return runOrQueue(`prod:${product.id}`, 'upsert_product', { product, sortOrder });
  },
  deleteProduct(id) {
    return runOrQueue(`prod:${id}`, 'delete_product', { id });
  },
  upsertTxn(txn) {
    return runOrQueue(`txn:${txn.id}`, 'upsert_txn', { txn });
  },
  upsertHeld(held) {
    return runOrQueue(`held:${held.id}`, 'upsert_held', { held });
  },
  deleteHeld(id) {
    return runOrQueue(`held:${id}`, 'delete_held', { id });
  },
  upsertShift(shift) {
    return runOrQueue(`shift:${shift.id}`, 'upsert_shift', { shift });
  },
  deleteShift(id) {
    return runOrQueue(`shift:${id}`, 'delete_shift', { id });
  },
  upsertCash(cash) {
    return runOrQueue(`cash:${cash.id}`, 'upsert_cash', { cash });
  },
  deleteCash(id) {
    return runOrQueue(`cash:${id}`, 'delete_cash', { id });
  }
};

export async function uploadMenuPhotoToCloud(blob, fileName = 'menu.webp') {
  if (!supabase) return null;
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${fileName.replace(/[^a-zA-Z0-9._-]/g, '')}`;
  const { error } = await supabase.storage
    .from('menu-photos')
    .upload(safeName, blob, { contentType: blob.type || 'image/webp', upsert: true });
  if (error) return null;
  const { data } = supabase.storage.from('menu-photos').getPublicUrl(safeName);
  return data?.publicUrl || null;
}

export function subscribeRealtime({ onStore, onProduct, onTxn, onHeld, onShift, onCash, includeShifts = true }) {
  if (!supabase) return () => {};
  const channel = supabase
    .channel('dapur-cilok-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, (payload) => {
      if (payload.new && payload.new.id === 'default') onStore?.(rowToStore(payload.new));
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (payload) => {
      onProduct?.(payload.eventType, payload.new ? rowToProduct(payload.new) : null, payload.old?.id || null);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, (payload) => {
      onTxn?.(payload.eventType, payload.new ? rowToTxn(payload.new) : null, payload.old?.id || null);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'held_orders' }, (payload) => {
      onHeld?.(payload.eventType, payload.new ? rowToHeld(payload.new) : null, payload.old?.id || null);
    });

  if (includeShifts) {
    channel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, (payload) => {
        onShift?.(payload.eventType, payload.new ? rowToShift(payload.new) : null, payload.old?.id || null);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cash_movements' }, (payload) => {
        onCash?.(payload.eventType, payload.new ? rowToCash(payload.new) : null, payload.old?.id || null);
      });
  }

  channel.subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
