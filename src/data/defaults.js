export const STORAGE_KEY = 'kasir.dapurcilok.v3';
export const LEGACY_STORAGE_KEY = 'kasir.dapurcilok.v2';
export const APP_VERSION = '2.5.3';
export const APP_VERSION_CODE = 15;
export const GITHUB_REPO = 'mocasus/dapur-cilok-kasir';

export const CATS = [
  'Seblak & Cilok',
  'Mie',
  'Wonton & Snack',
  'Nasi Lalapan',
  'Paket Nasi',
  'Topping Tambahan',
  'Topping Kering',
  'Minuman',
  'Orderan Besar',
  'Lainnya'
];

export const CATEGORY_META = {
  'Seblak & Cilok': {
    short: 'Seblak',
    bg: '#fff1eb',
    border: '#f7d1c1',
    color: '#b83214',
    icon: 'flame'
  },
  'Mie': {
    short: 'Mie',
    bg: '#fff7e8',
    border: '#f5dcb0',
    color: '#b45309',
    icon: 'soup'
  },
  'Wonton & Snack': {
    short: 'Wonton',
    bg: '#fef3f2',
    border: '#f6cdd1',
    color: '#be123c',
    icon: 'sparkles'
  },
  'Nasi Lalapan': {
    short: 'Lalapan',
    bg: '#f2f8ef',
    border: '#cfe3c6',
    color: '#2f6f2b',
    icon: 'utensils'
  },
  'Paket Nasi': {
    short: 'Paket',
    bg: '#f4f7ee',
    border: '#d6e3be',
    color: '#4d6b18',
    icon: 'package'
  },
  'Topping Tambahan': {
    short: 'Topping',
    bg: '#fdf4f0',
    border: '#ecd2c7',
    color: '#9a3412',
    icon: 'plus-circle'
  },
  'Topping Kering': {
    short: 'Kering',
    bg: '#f9f5ef',
    border: '#e5d8c6',
    color: '#7c5329',
    icon: 'layers'
  },
  'Minuman': {
    short: 'Minuman',
    bg: '#eff7fb',
    border: '#c6e2f0',
    color: '#0369a1',
    icon: 'cup'
  },
  'Orderan Besar': {
    short: 'Besar',
    bg: '#faf2f8',
    border: '#e8cbe0',
    color: '#86198f',
    icon: 'crown'
  },
  'Lainnya': {
    short: 'Lainnya',
    bg: '#f5f2ee',
    border: '#dfd7cf',
    color: '#574c43',
    icon: 'tag'
  }
};

export const CATEGORY_ICON_OPTIONS = [
  // 10 ikon bawaan
  { id: 'flame', label: 'Pedas' },
  { id: 'soup', label: 'Kuah / Mie' },
  { id: 'sparkles', label: 'Snack' },
  { id: 'utensils', label: 'Makan' },
  { id: 'package', label: 'Paket' },
  { id: 'plus-circle', label: 'Topping' },
  { id: 'layers', label: 'Kering' },
  { id: 'cup', label: 'Minuman' },
  { id: 'crown', label: 'Spesial' },
  { id: 'tag', label: 'Lainnya' },
  // 20 ikon baru
  { id: 'coffee', label: 'Kopi / Teh' },
  { id: 'ice-cream', label: 'Es / Dessert' },
  { id: 'pizza', label: 'Pizza' },
  { id: 'beef', label: 'Daging' },
  { id: 'fish', label: 'Ikan / Seafood' },
  { id: 'egg', label: 'Telur' },
  { id: 'salad', label: 'Sayur / Salad' },
  { id: 'sandwich', label: 'Roti / Burger' },
  { id: 'cookie', label: 'Kue / Biskuit' },
  { id: 'cake', label: 'Kue Potong' },
  { id: 'popcorn', label: 'Cemilan' },
  { id: 'drumstick', label: 'Ayam' },
  { id: 'carrot', label: 'Sayuran' },
  { id: 'cherry', label: 'Buah' },
  { id: 'citrus', label: 'Jeruk / Segar' },
  { id: 'milk', label: 'Susu / Shake' },
  { id: 'croissant', label: 'Pastry' },
  { id: 'candy', label: 'Manisan' },
  { id: 'chef-hat', label: 'Menu Chef' },
  { id: 'star', label: 'Favorit' }
];

export const CATEGORY_COLOR_PRESETS = [
  { id: 'chili', label: 'Cabai', bg: '#fff1eb', border: '#f7d1c1', color: '#b83214' },
  { id: 'amber', label: 'Kunyit', bg: '#fff7e8', border: '#f5dcb0', color: '#b45309' },
  { id: 'rose', label: 'Merah Muda', bg: '#fef3f2', border: '#f6cdd1', color: '#be123c' },
  { id: 'leaf', label: 'Daun', bg: '#f2f8ef', border: '#cfe3c6', color: '#2f6f2b' },
  { id: 'olive', label: 'Zaitun', bg: '#f4f7ee', border: '#d6e3be', color: '#4d6b18' },
  { id: 'terracotta', label: 'Terakota', bg: '#fdf4f0', border: '#ecd2c7', color: '#9a3412' },
  { id: 'caramel', label: 'Karamel', bg: '#f9f5ef', border: '#e5d8c6', color: '#7c5329' },
  { id: 'sky', label: 'Segar', bg: '#eff7fb', border: '#c6e2f0', color: '#0369a1' },
  { id: 'plum', label: 'Ubi', bg: '#faf2f8', border: '#e8cbe0', color: '#86198f' },
  { id: 'stone', label: 'Krem', bg: '#f5f2ee', border: '#dfd7cf', color: '#574c43' }
];

export const DEFAULT_CATEGORIES = CATS.map((name) => ({
  name,
  short: CATEGORY_META[name]?.short || name,
  bg: CATEGORY_META[name]?.bg || '#f5f2ee',
  border: CATEGORY_META[name]?.border || '#dfd7cf',
  color: CATEGORY_META[name]?.color || '#574c43',
  icon: CATEGORY_META[name]?.icon || 'tag'
}));

export function getCategoryMeta(cat, categories = DEFAULT_CATEGORIES) {
  const list = Array.isArray(categories) && categories.length ? categories : DEFAULT_CATEGORIES;
  const match = list.find((c) => c.name === cat);
  if (match) return match;
  if (CATEGORY_META[cat]) return { name: cat, ...CATEGORY_META[cat] };
  return {
    name: cat || 'Lainnya',
    short: cat || 'Lainnya',
    ...CATEGORY_META.Lainnya
  };
}

export const SPICY_DEFAULT_CATS = ['Seblak & Cilok', 'Mie'];
export const SPICY_DEFAULT_IDS = new Set(['w1', 'w2', 'w3', 'w5']);

export const LEVELS = [0, 1, 2, 3, 4, 5];
export const MIE_FLAVORS = [
  { id: 'Njedir', label: 'Njedir', desc: 'Pedas asin' },
  { id: 'Juara', label: 'Juara', desc: 'Asin manis gurih' },
  { id: 'Jawara', label: 'Jawara', desc: 'Manis pedas' },
  { id: 'Anak', label: 'Anak', desc: 'Manis ramah anak' }
];

export const QUICK_NOTES_BY_CAT = {
  'Seblak & Cilok': ['Kuah nyemek', 'Kuah banyak', 'Tanpa daun bawang', 'Tanpa sayur', 'Pisah kuah'],
  'Mie': ['Tanpa daun bawang', 'Tanpa sayur', 'Pedas pisah', 'Kuah pisah'],
  'Wonton & Snack': ['Saos pisah', 'Tidak pedas', 'Kuah pisah', 'Garing'],
  'Nasi Lalapan': ['Sambal pisah', 'Sambal sedikit', 'Tanpa lalapan', 'Nasi pisah'],
  'Paket Nasi': ['Sambal pisah', 'Es sedikit', 'Tanpa es'],
  'Minuman': ['Es sedikit', 'Tanpa es', 'Kurang manis', 'Hangat'],
  default: ['Pisah', 'Sedikit pedas', 'Tanpa pedas']
};

const MIE_DESC = 'Level 0–5, pilih rasa & topping';

export const DEFAULT_PRODUCTS = [
  { id: 's1', cat: 'Seblak & Cilok', name: 'Seblak Paket A', price: 10000, desc: 'Mie kuning, sawi, kerupuk, telur, bakso ayam, sosis ayam, sosis salju', bestSeller: true, customizable: true },
  { id: 's2', cat: 'Seblak & Cilok', name: 'Seblak Paket B — Bandung', price: 10000, desc: 'Telur, sawi, kerupuk, siomay mini, cuanki lidah, pilus cikur', customizable: true },
  { id: 's3', cat: 'Seblak & Cilok', name: 'Seblak Paket C', price: 15000, desc: 'Mie kuning, sawi, kerupuk, telur, ceker, bakso udang, sosis salju, dumpling ayam, dumpling keju, enoki', bestSeller: true, customizable: true },
  { id: 's4', cat: 'Seblak & Cilok', name: 'Seblak Paket D', price: 20000, desc: 'Mie kuning, sawi, kerupuk, telur, ceker, enoki, bakso udang, sosis salju, dumpling ayam, dumpling keju, cuanki lidah, bakso ayam, otak-otak', customizable: true },
  { id: 's5', cat: 'Seblak & Cilok', name: 'Cobek Seblak Uk. 15', price: 32000, desc: 'Porsi cobek ukuran 15', customizable: true },
  { id: 't1', cat: 'Topping Tambahan', name: 'Cilok (isi 5)', price: 1000, desc: 'Isi 5 butir' },
  { id: 't2', cat: 'Topping Tambahan', name: 'Sosis merah', price: 1000 },
  { id: 't3', cat: 'Topping Tambahan', name: 'Sosis salju', price: 1000 },
  { id: 't4', cat: 'Topping Tambahan', name: 'Bakso udang', price: 1000 },
  { id: 't5', cat: 'Topping Tambahan', name: 'Otak-otak', price: 1000 },
  { id: 't6', cat: 'Topping Tambahan', name: 'Kembang cumi', price: 1500 },
  { id: 't7', cat: 'Topping Tambahan', name: 'Dumpling ayam', price: 2000 },
  { id: 't8', cat: 'Topping Tambahan', name: 'Dumpling keju', price: 2000 },
  { id: 't9', cat: 'Topping Tambahan', name: 'Chikuwa', price: 2000 },
  { id: 't10', cat: 'Topping Tambahan', name: 'Sosis jumbo', price: 5000 },
  { id: 'k1', cat: 'Topping Kering', name: 'Mie kering', price: 2000 },
  { id: 'k2', cat: 'Topping Kering', name: 'Sayuran', price: 1000 },
  { id: 'k3', cat: 'Topping Kering', name: 'All kerupuk', price: 1000 },
  { id: 'k4', cat: 'Topping Kering', name: 'Pilus cikur', price: 1000 },
  { id: 'k5', cat: 'Topping Kering', name: 'Cuanki lidah', price: 2000 },
  { id: 'k6', cat: 'Topping Kering', name: 'Siomay mini', price: 2000 },
  { id: 'k7', cat: 'Topping Kering', name: 'Ceker', price: 2000 },
  { id: 'k8', cat: 'Topping Kering', name: 'Telur', price: 3000 },
  { id: 'k9', cat: 'Topping Kering', name: 'Jamur enoki', price: 3000 },
  { id: 'k10', cat: 'Topping Kering', name: 'Jamur enoki (besar)', price: 7000, desc: 'Ukuran besar' },
  { id: 'm1', cat: 'Mie', name: 'Mie Anak', price: 8000, desc: 'Manis · level 0–5', customizable: true },
  { id: 'm2', cat: 'Mie', name: 'Mie Original', price: 9000, desc: MIE_DESC, bestSeller: true, customizable: true },
  { id: 'm3', cat: 'Mie', name: 'Mie + pangsit isi', price: 10000, desc: MIE_DESC, customizable: true },
  { id: 'm4', cat: 'Mie', name: 'Mie + bakso udang', price: 10000, desc: MIE_DESC, customizable: true },
  { id: 'm5', cat: 'Mie', name: 'Mie + bakso ayam', price: 11000, desc: MIE_DESC, customizable: true },
  { id: 'm6', cat: 'Mie', name: 'Mie + beef', price: 11000, desc: MIE_DESC, customizable: true },
  { id: 'm7', cat: 'Mie', name: 'Mie + wonton', price: 13000, desc: MIE_DESC, customizable: true },
  { id: 'm8', cat: 'Mie', name: 'Mie + sosis jumbo', price: 13000, desc: MIE_DESC, customizable: true },
  { id: 'm9', cat: 'Mie', name: 'Mie + katsu', price: 15000, desc: MIE_DESC, customizable: true },
  { id: 'w1', cat: 'Wonton & Snack', name: 'Wonton basah', price: 10000, desc: 'Best seller', bestSeller: true, customizable: true },
  { id: 'w2', cat: 'Wonton & Snack', name: 'Wonton goreng', price: 10000, customizable: true },
  { id: 'w3', cat: 'Wonton & Snack', name: 'Wonton kuah', price: 11000, customizable: true },
  { id: 'w4', cat: 'Wonton & Snack', name: 'Pangsit isi', price: 5000 },
  { id: 'w5', cat: 'Wonton & Snack', name: 'Cilok njedir', price: 5000, bestSeller: true, customizable: true },
  { id: 'w6', cat: 'Wonton & Snack', name: 'Banana roll', price: 5000 },
  { id: 'n1', cat: 'Nasi Lalapan', name: 'Nasi putih', price: 3000, desc: 'Best seller', bestSeller: true },
  { id: 'n2', cat: 'Nasi Lalapan', name: 'Nasi daun jeruk', price: 4000 },
  { id: 'n3', cat: 'Nasi Lalapan', name: 'Chicken katsu', price: 8000 },
  { id: 'n4', cat: 'Nasi Lalapan', name: 'Ayam goreng lengkuas', price: 10000 },
  { id: 'n5', cat: 'Nasi Lalapan', name: 'Ayam bakar', price: 10000 },
  { id: 'n6', cat: 'Nasi Lalapan', name: 'Tempe / tahu', price: 4000 },
  { id: 'n7', cat: 'Nasi Lalapan', name: 'Telur', price: 4000 },
  { id: 'n8', cat: 'Nasi Lalapan', name: 'Sambal', price: 3000 },
  { id: 'n9', cat: 'Nasi Lalapan', name: 'Lontong', price: 4000 },
  { id: 'n10', cat: 'Nasi Lalapan', name: 'Opor galak jawa 1/2', price: 80000 },
  { id: 'n11', cat: 'Nasi Lalapan', name: 'Opor galak ayam jawa utuh', price: 160000 },
  { id: 'n12', cat: 'Nasi Lalapan', name: 'Ayam jawa besar goreng lengkuas', price: 180000 },
  { id: 'n13', cat: 'Nasi Lalapan', name: 'Rica mentok 1 ekor', price: 220000 },
  { id: 'p1', cat: 'Paket Nasi', name: 'Paket chicken katsu', price: 10000 },
  { id: 'p2', cat: 'Paket Nasi', name: 'Paket nasi ayam lengkuas', price: 12000 },
  { id: 'p3', cat: 'Paket Nasi', name: 'Paket nasi ayam bakar + es teh', price: 15000, bestSeller: true },
  { id: 'p4', cat: 'Paket Nasi', name: 'Paket nasi telur', price: 7000 },
  { id: 'p5', cat: 'Paket Nasi', name: 'Paket nasi tahu tempe', price: 6000 },
  { id: 'o1', cat: 'Orderan Besar', name: 'Tumpeng', price: 247000 },
  { id: 'd1', cat: 'Minuman', name: 'Air Es', price: 2000 },
  { id: 'd2', cat: 'Minuman', name: 'Es Teh', price: 3000, bestSeller: true }
];

export const DEFAULT_STORE = {
  name: 'Dapur Cilok',
  addr: 'Desa Peting, Randublatung, Jawa Tengah',
  phone: '0821-3716-0256',
  footer: 'Terima kasih sudah mampir! Sampai jumpa lagi.',
  wifiText: 'Wifi DAPUR CILOK : followdapurcilok',
  qrMode: 'wifi',
  qrSsid: 'DAPUR CILOK',
  qrPass: 'followdapurcilok',
  qrUrl: 'https://dapurcilok.lovable.app',
  paper: '58',
  showLogoInReceipt: true,
  autoPrintMode: 'both',
  soundFeedback: true,
  ttsTemplate: 'Nomor antrian {no}, atas nama {nama}, pesanan sudah siap, silakan diambil.',
  ttsRate: 0.92,
  ttsBoostVolume: true,
  timerWarnMin: 10,
  timerDangerMin: 15
};

export const AUTO_PRINT_MODES = [
  { id: 'off', label: 'Mati' },
  { id: 'customer', label: 'Pembeli' },
  { id: 'kitchen', label: 'Dapur' },
  { id: 'both', label: 'Keduanya' }
];
export const CASH_OUT_CATEGORIES = ['Bahan', 'Gas', 'Es/Plastik', 'Operasional', 'Lainnya'];

export const PAPERS = ['58', '76', '80', 'a4'];
export const PAPER_COLS = { '58': 32, '76': 42, '80': 48, a4: 48 };
export const PAPER_DESC = {
  '58': '58mm, thermal kecil. Paling umum untuk printer thermal warung.',
  '76': '76mm, thermal sedang.',
  '80': '80mm, thermal besar.',
  a4: 'A4 atau Letter, printer biasa. Struk dicetak sempit di tengah halaman.'
};
export const ROLES = ['karyawan', 'owner'];
