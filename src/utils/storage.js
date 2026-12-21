import {
  AUTO_PRINT_MODES,
  CATEGORY_COLOR_PRESETS,
  CATEGORY_ICON_OPTIONS,
  CATEGORY_META,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_STORE,
  LEGACY_STORAGE_KEY,
  PAPERS,
  SPICY_DEFAULT_CATS,
  SPICY_DEFAULT_IDS,
  STORAGE_KEY
} from '../data/defaults';
import { dayKey, uid } from './format';

const clone = (o) => JSON.parse(JSON.stringify(o));
const VALID_ICON_IDS = new Set(CATEGORY_ICON_OPTIONS.map((i) => i.id));
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeCategories(rawCats, products = []) {
  const source = Array.isArray(rawCats) && rawCats.length ? rawCats : DEFAULT_CATEGORIES;
  const seen = new Set();
  const list = [];

  for (const item of source) {
    const rawName = typeof item === 'string' ? item : item?.name;
    const name = typeof rawName === 'string' ? rawName.trim().slice(0, 36) : '';
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const fallback = CATEGORY_META[name] || CATEGORY_COLOR_PRESETS[list.length % CATEGORY_COLOR_PRESETS.length];
    const shortRaw = typeof item === 'object' && typeof item?.short === 'string' ? item.short.trim() : '';
    const short = (shortRaw || fallback.short || name.split(/\s+/)[0]).slice(0, 16);
    const icon =
      typeof item === 'object' && VALID_ICON_IDS.has(item?.icon)
        ? item.icon
        : fallback.icon || 'tag';
    const bg = typeof item === 'object' && HEX_COLOR_RE.test(item?.bg || '') ? item.bg : fallback.bg || '#f5f2ee';
    const border = typeof item === 'object' && HEX_COLOR_RE.test(item?.border || '') ? item.border : fallback.border || '#dfd7cf';
    const color = typeof item === 'object' && HEX_COLOR_RE.test(item?.color || '') ? item.color : fallback.color || '#574c43';

    list.push({ name, short, icon, bg, border, color });
  }

  // Ensure any product category not yet in list is preserved
  if (Array.isArray(products)) {
    for (const p of products) {
      const name = typeof p?.cat === 'string' ? p.cat.trim() : '';
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const fallback = CATEGORY_META[name] || CATEGORY_META.Lainnya;
      list.push({
        name,
        short: (fallback.short || name.split(/\s+/)[0]).slice(0, 16),
        icon: fallback.icon || 'tag',
        bg: fallback.bg || '#f5f2ee',
        border: fallback.border || '#dfd7cf',
        color: fallback.color || '#574c43'
      });
    }
  }

  // Ensure 'Lainnya' fallback always exists
  if (!seen.has('lainnya')) {
    list.push({ name: 'Lainnya', ...CATEGORY_META.Lainnya });
  }

  return list;
}

export function createDefaultState() {
  return {
    version: 3,
    store: clone(DEFAULT_STORE),
    categories: clone(DEFAULT_CATEGORIES),
    products: clone(DEFAULT_PRODUCTS),
    cartLines: [],
    orderType: 'dine_in',
    customerName: '',
    discount: 0,
    heldOrders: [],
    queueDate: dayKey(),
    queueSeq: 0,
    txns: [],
    shifts: [],
    cashMovements: [],
    ownerPin: '',
    lastCashier: '',
    lastRole: 'karyawan'
  };
}

function normalizeProduct(p) {
  const id = typeof p.id === 'string' && p.id ? p.id : uid('p');
  const cat = typeof p.cat === 'string' && p.cat.trim() ? p.cat.trim() : 'Lainnya';
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  const price = Math.max(0, Math.round(Number(p.price) || 0));
  if (!name || price <= 0) return null;
  const defMatch = DEFAULT_PRODUCTS.find((dp) => dp.id === id);
  const customizable =
    typeof p.customizable === 'boolean'
      ? p.customizable
      : defMatch?.customizable ??
        (SPICY_DEFAULT_CATS.includes(cat) || SPICY_DEFAULT_IDS.has(id));
  return {
    id,
    cat,
    name,
    price,
    desc: typeof p.desc === 'string' ? p.desc : '',
    image: typeof p.image === 'string' ? p.image : '',
    bestSeller: typeof p.bestSeller === 'boolean' ? p.bestSeller : !!defMatch?.bestSeller,
    customizable,
    soldOut: !!p.soldOut
  };
}

export function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;

  if (raw.store && typeof raw.store === 'object') {
    const s = raw.store;
    base.store.name = typeof s.name === 'string' && s.name.trim() ? s.name.trim() : base.store.name;
    base.store.addr = typeof s.addr === 'string' ? s.addr : base.store.addr;
    base.store.phone = typeof s.phone === 'string' ? s.phone : base.store.phone;
    base.store.footer = typeof s.footer === 'string' ? s.footer : base.store.footer;
    base.store.wifiText = typeof s.wifiText === 'string' ? s.wifiText : base.store.wifiText;
    base.store.qrMode = s.qrMode === 'link' ? 'link' : 'wifi';
    base.store.qrSsid = typeof s.qrSsid === 'string' ? s.qrSsid : base.store.qrSsid;
    base.store.qrPass = typeof s.qrPass === 'string' ? s.qrPass : base.store.qrPass;
    base.store.qrUrl = typeof s.qrUrl === 'string' ? s.qrUrl : base.store.qrUrl;
    base.store.paper = PAPERS.includes(s.paper) ? s.paper : base.store.paper;
    base.store.showLogoInReceipt = typeof s.showLogoInReceipt === 'boolean' ? s.showLogoInReceipt : true;
    base.store.autoPrintMode = AUTO_PRINT_MODES.some((m) => m.id === s.autoPrintMode)
      ? s.autoPrintMode
      : base.store.autoPrintMode;
    base.store.soundFeedback = typeof s.soundFeedback === 'boolean' ? s.soundFeedback : true;
    base.store.ttsTemplate = typeof s.ttsTemplate === 'string' && s.ttsTemplate.trim()
      ? s.ttsTemplate.slice(0, 180)
      : base.store.ttsTemplate;
    base.store.ttsRate = Number.isFinite(Number(s.ttsRate))
      ? Math.max(0.6, Math.min(1.4, Number(s.ttsRate)))
      : base.store.ttsRate;
    base.store.ttsBoostVolume = typeof s.ttsBoostVolume === 'boolean' ? s.ttsBoostVolume : true;
    base.store.timerWarnMin = Math.max(1, Math.min(120, Math.round(Number(s.timerWarnMin) || 10)));
    base.store.timerDangerMin = Math.max(
      base.store.timerWarnMin + 1,
      Math.min(180, Math.round(Number(s.timerDangerMin) || 15))
    );
  }

  if (Array.isArray(raw.products) && raw.products.length) {
    const normalized = raw.products.map(normalizeProduct).filter(Boolean);
    if (normalized.length) base.products = normalized;
  }

  base.categories = normalizeCategories(raw.categories, base.products);

  // v3 cartLines OR migrate legacy v2 cart + notes object
  if (Array.isArray(raw.cartLines)) {
    base.cartLines = raw.cartLines
      .filter((l) => l && typeof l.productId === 'string' && Number(l.qty) > 0)
      .map((l) => ({
        lineId: typeof l.lineId === 'string' ? l.lineId : uid('l'),
        productId: l.productId,
        qty: Math.min(99, Math.max(1, Math.round(Number(l.qty) || 1))),
        level: l.level === null || l.level === undefined ? null : Number(l.level),
        flavor: typeof l.flavor === 'string' ? l.flavor : '',
        toppings: Array.isArray(l.toppings)
          ? l.toppings
              .filter((t) => t && typeof t.name === 'string')
              .map((t) => ({ id: t.id || t.name, name: t.name, price: Math.max(0, Math.round(Number(t.price) || 0)) }))
          : [],
        note: typeof l.note === 'string' ? l.note : ''
      }));
  } else if (raw.cart && typeof raw.cart === 'object') {
    const notes = raw.notes && typeof raw.notes === 'object' ? raw.notes : {};
    base.cartLines = Object.entries(raw.cart)
      .filter(([, q]) => Number(q) > 0)
      .map(([productId, q]) => ({
        lineId: uid('l'),
        productId,
        qty: Math.min(99, Math.max(1, Math.round(Number(q) || 1))),
        level: null,
        flavor: '',
        toppings: [],
        note: typeof notes[productId] === 'string' ? notes[productId] : ''
      }));
  }

  base.orderType = raw.orderType === 'takeaway' ? 'takeaway' : 'dine_in';
  base.customerName = typeof raw.customerName === 'string' ? raw.customerName.slice(0, 40) : '';
  base.discount = Math.max(0, Math.round(Number(raw.discount) || 0));

  if (Array.isArray(raw.heldOrders)) {
    base.heldOrders = raw.heldOrders.filter((h) => h && Array.isArray(h.lines) && h.lines.length);
  }

  const today = dayKey();
  if (raw.queueDate === today) {
    base.queueDate = today;
    base.queueSeq = Math.max(0, Math.round(Number(raw.queueSeq) || 0));
  } else {
    base.queueDate = today;
    base.queueSeq = 0;
  }

  if (Array.isArray(raw.txns)) {
    base.txns = raw.txns
      .filter((t) => t && typeof t === 'object' && Array.isArray(t.items))
      .map((t) => ({
        ...t,
        id: typeof t.id === 'string' ? t.id : uid('t'),
        no: Number(t.no) || 0,
        at: Number(t.at) || Date.now(),
        orderType: t.orderType === 'takeaway' ? 'takeaway' : 'dine_in',
        customerName: typeof t.customerName === 'string' ? t.customerName : '',
        voided: !!t.voided,
        voidReason: typeof t.voidReason === 'string' ? t.voidReason : '',
        voidAt: t.voidAt ? Number(t.voidAt) : null,
        voidBy: typeof t.voidBy === 'string' ? t.voidBy : ''
      }));
  }

  if (Array.isArray(raw.shifts)) {
    base.shifts = raw.shifts
      .filter((sh) => sh && typeof sh === 'object' && sh.id)
      .map((sh) => ({
        id: String(sh.id),
        openedAt: Number(sh.openedAt) || Date.now(),
        closedAt: sh.closedAt ? Number(sh.closedAt) : null,
        queueDate: typeof sh.queueDate === 'string' ? sh.queueDate : dayKey(sh.openedAt || Date.now()),
        openedBy: typeof sh.openedBy === 'string' ? sh.openedBy : '',
        closedBy: typeof sh.closedBy === 'string' ? sh.closedBy : '',
        openingCash: Math.max(0, Math.round(Number(sh.openingCash) || 0)),
        expectedCash: sh.expectedCash === null || sh.expectedCash === undefined ? null : Math.round(Number(sh.expectedCash) || 0),
        actualCash: sh.actualCash === null || sh.actualCash === undefined ? null : Math.round(Number(sh.actualCash) || 0),
        diffCash: sh.diffCash === null || sh.diffCash === undefined ? null : Math.round(Number(sh.diffCash) || 0),
        salesTunai: Math.round(Number(sh.salesTunai) || 0),
        salesQris: Math.round(Number(sh.salesQris) || 0),
        salesTotal: Math.round(Number(sh.salesTotal) || 0),
        txnCount: Math.round(Number(sh.txnCount) || 0),
        voidCount: Math.round(Number(sh.voidCount) || 0),
        cashOutTotal: Math.round(Number(sh.cashOutTotal) || 0),
        note: typeof sh.note === 'string' ? sh.note : '',
        status: sh.status === 'closed' ? 'closed' : 'open'
      }))
      .sort((a, b) => b.openedAt - a.openedAt);
  }

  if (Array.isArray(raw.cashMovements)) {
    base.cashMovements = raw.cashMovements
      .filter((cm) => cm && typeof cm === 'object' && cm.id)
      .map((cm) => ({
        id: String(cm.id),
        shiftId: cm.shiftId ? String(cm.shiftId) : null,
        at: Number(cm.at) || Date.now(),
        queueDate: typeof cm.queueDate === 'string' ? cm.queueDate : dayKey(cm.at || Date.now()),
        type: cm.type === 'in' ? 'in' : 'out',
        category: typeof cm.category === 'string' && cm.category ? cm.category : 'Lainnya',
        amount: Math.max(0, Math.round(Number(cm.amount) || 0)),
        note: typeof cm.note === 'string' ? cm.note : '',
        cashier: typeof cm.cashier === 'string' ? cm.cashier : ''
      }))
      .sort((a, b) => b.at - a.at);
  }

  base.ownerPin = typeof raw.ownerPin === 'string' && /^\d{4,6}$/.test(raw.ownerPin) ? raw.ownerPin : '';
  base.lastCashier = typeof raw.lastCashier === 'string' ? raw.lastCashier.slice(0, 30) : '';
  base.lastRole = raw.lastRole === 'owner' ? 'owner' : 'karyawan';

  return base;
}

/* Storage adapter — localStorage today, ready to swap with Supabase sync adapter later. */
export const storageAdapter = {
  load() {
    try {
      const current = localStorage.getItem(STORAGE_KEY);
      if (current) {
        return { state: normalizeState(JSON.parse(current)), migrated: false };
      }
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        const migrated = normalizeState(JSON.parse(legacy));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return { state: migrated, migrated: true };
      }
    } catch {
      // ignore corrupted JSON
    }
    return { state: createDefaultState(), migrated: false };
  },

  save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },

  exportBackupJson(state) {
    return JSON.stringify(
      {
        app: 'dapur-cilok-kasir',
        version: 3,
        exportedAt: new Date().toISOString(),
        data: state
      },
      null,
      2
    );
  },

  parseBackupJson(text) {
    const parsed = JSON.parse(text);
    const payload = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!payload || typeof payload !== 'object' || (!Array.isArray(payload.products) && !Array.isArray(payload.txns))) {
      throw new Error('File backup tidak valid.');
    }
    return normalizeState(payload);
  }
};

export function downloadTextFile(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 500);
}

export function buildTransactionsCsv(txns) {
  const header = [
    'No Antrian',
    'Tanggal',
    'Jam',
    'Status',
    'Tipe Pesanan',
    'Nama/Meja',
    'Kasir',
    'Metode',
    'Subtotal',
    'Diskon',
    'Total',
    'Tunai/Diterima',
    'Kembalian',
    'Item',
    'Alasan Void'
  ];
  const escCsv = (val) => {
    const s = String(val == null ? '' : val).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  const rows = [...txns]
    .sort((a, b) => b.at - a.at)
    .map((t) => {
      const d = new Date(t.at);
      const tgl = d.toLocaleDateString('id-ID');
      const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      const items = t.items
        .map((i) => `${i.qty}x ${i.name}${i.note ? ` (${i.note})` : ''}`)
        .join('; ');
      return [
        String(t.no).padStart(3, '0'),
        tgl,
        jam,
        t.voided ? 'VOID' : 'SELESAI',
        t.orderType === 'takeaway' ? 'Bungkus' : 'Makan di tempat',
        t.customerName || '',
        t.cashier || '',
        t.method || '',
        t.subtotal || 0,
        t.discount || 0,
        t.total || 0,
        t.cash || 0,
        t.change || 0,
        items,
        t.voidReason || ''
      ]
        .map(escCsv)
        .join(',');
    });
  return '\uFEFF' + [header.map(escCsv).join(','), ...rows].join('\n');
}
