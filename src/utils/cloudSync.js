import { dayKey } from './format';
import { supabase } from './supabase';

/* Mapping helpers between app camelCase and Postgres snake_case */
export function storeToRow(store, ownerPin = '') {
  return {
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
}

export function rowToStore(row) {
  if (!row) return null;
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
      showLogoInReceipt: row.show_logo_in_receipt !== false
    },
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

function isMissingTableError(error) {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return error.code === '42P01' || error.code === 'PGRST205' || msg.includes('could not find the table');
}

export async function pullOrSeedCloud(localState) {
  if (!supabase) return { status: 'disabled' };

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

  // Seed store_settings if missing
  if (!storeRes.data) {
    await supabase.from('store_settings').upsert(storeToRow(localState.store, localState.ownerPin));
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

  return {
    status: 'connected',
    store: storeData?.store || localState.store,
    ownerPin: storeData?.ownerPin || localState.ownerPin,
    products,
    txns,
    heldOrders
  };
}

export async function pushAllToCloud(state) {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi');
  const results = await Promise.all([
    supabase.from('store_settings').upsert(storeToRow(state.store, state.ownerPin)),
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
  const err = results.find((r) => r.error)?.error;
  if (err) throw err;
}

export const cloudOps = {
  async saveStore(store, ownerPin) {
    if (!supabase) return;
    try {
      await supabase.from('store_settings').upsert(storeToRow(store, ownerPin));
    } catch {
      // keep local copy offline-first
    }
  },
  async upsertProduct(product, sortOrder = 0) {
    if (!supabase) return;
    try {
      await supabase.from('products').upsert(productToRow(product, sortOrder));
    } catch {
      // keep local copy offline-first
    }
  },
  async deleteProduct(id) {
    if (!supabase) return;
    try {
      await supabase.from('products').delete().eq('id', id);
    } catch {
      // keep local copy offline-first
    }
  },
  async upsertTxn(txn) {
    if (!supabase) return;
    try {
      await supabase.from('transactions').upsert(txnToRow(txn));
    } catch {
      // keep local copy offline-first
    }
  },
  async upsertHeld(held) {
    if (!supabase) return;
    try {
      await supabase.from('held_orders').upsert(heldToRow(held));
    } catch {
      // keep local copy offline-first
    }
  },
  async deleteHeld(id) {
    if (!supabase) return;
    try {
      await supabase.from('held_orders').delete().eq('id', id);
    } catch {
      // keep local copy offline-first
    }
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

export function subscribeRealtime({ onStore, onProduct, onTxn, onHeld }) {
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
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
