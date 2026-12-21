import { useEffect, useMemo, useState } from 'react';
import { PackageX, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { DEFAULT_CATEGORIES, getCategoryMeta } from '../data/defaults';
import { fmtRp, isProductCustomizable } from '../utils/format';
import { CategoryIcon } from './Icons';

export function Catalog({
  products,
  categories = DEFAULT_CATEGORIES,
  productQtyMap,
  searchRef,
  onSelectProduct,
  onToggleSoldOut
}) {
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState('Semua');
  const [stockMode, setStockMode] = useState(false);

  const categoryCounts = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      map.set(p.cat, (map.get(p.cat) || 0) + 1);
    });
    const orderNames = categories.map((c) => c.name);
    const ordered = [...map.keys()].sort((a, b) => {
      const ia = orderNames.indexOf(a);
      const ib = orderNames.indexOf(b);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b, 'id');
    });
    return ordered.map((cat) => ({ cat, count: map.get(cat) }));
  }, [products, categories]);

  useEffect(() => {
    if (activeCat !== 'Semua' && !categoryCounts.some((c) => c.cat === activeCat)) {
      setActiveCat('Semua');
    }
  }, [activeCat, categoryCounts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const okCat = activeCat === 'Semua' || p.cat === activeCat;
      const okQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.cat.toLowerCase().includes(q) ||
        (p.desc && p.desc.toLowerCase().includes(q));
      return okCat && okQ;
    });
  }, [products, activeCat, query]);

  const hasFilter = activeCat !== 'Semua' || query.trim().length > 0;

  const resetFilters = () => {
    setQuery('');
    setActiveCat('Semua');
    searchRef?.current?.focus();
  };

  return (
    <section className="catalog" aria-label="Katalog menu">
      <div className="catalog-head">
        <div className="search-row">
          <div className="search-box">
            <Search size={17} className="search-ic" aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              className="search-input"
              placeholder="Cari menu..."
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) {
                  e.preventDefault();
                  setQuery('');
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setQuery('');
                  searchRef?.current?.focus();
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`stock-mode-btn ${stockMode ? 'active' : ''}`}
            aria-pressed={stockMode}
            onClick={() => setStockMode((v) => !v)}
            title="Aktifkan untuk menandai menu habis / tersedia dengan 1 ketukan"
          >
            <PackageX size={16} />
            <span className="btn-top-label">{stockMode ? 'Selesai' : 'Stok'}</span>
          </button>
        </div>

        <div className="chips" role="group" aria-label="Filter kategori">
          <button
            type="button"
            className="chip"
            aria-pressed={activeCat === 'Semua'}
            onClick={() => setActiveCat('Semua')}
          >
            Semua <span className="chip-count">{products.length}</span>
          </button>
          {categoryCounts.map(({ cat, count }) => {
            const meta = getCategoryMeta(cat, categories);
            return (
              <button
                key={cat}
                type="button"
                className="chip"
                aria-pressed={activeCat === cat}
                onClick={() => setActiveCat(cat)}
              >
                <CategoryIcon cat={cat} categories={categories} size={14} strokeWidth={2.2} />
                {meta.short || cat}
                <span className="chip-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="meta-bar">
          <span className="num">
            {hasFilter ? `${filtered.length} dari ${products.length} menu` : `${products.length} menu`}
          </span>
          {hasFilter && (
            <button type="button" className="btn-text" onClick={resetFilters}>
              Reset filter
            </button>
          )}
        </div>
      </div>

      {stockMode && (
        <div className="stock-banner">
          <span>Mode atur stok aktif: ketuk menu mana saja untuk menandai <strong>Habis</strong> / <strong>Tersedia</strong>.</span>
          <button type="button" className="btn-text" onClick={() => setStockMode(false)}>
            Tutup
          </button>
        </div>
      )}

      {activeCat === 'Mie' && (
        <div className="cat-note">
          <strong>Varian rasa Mie:</strong> Njedir (pedas asin) · Juara (asin manis gurih) · Jawara (manis pedas) · Anak (manis). Ketuk menu untuk pilih level & topping!
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <strong>Menu tidak ketemu</strong>
          <span>Coba kata kunci lain atau pilih kategori Semua.</span>
          <button type="button" className="btn-secondary" onClick={resetFilters}>
            Hapus filter
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {filtered.map((p) => {
            const meta = getCategoryMeta(p.cat, categories);
            const qty = productQtyMap.get(p.id) || 0;
            const custom = isProductCustomizable(p);

            return (
              <button
                key={p.id}
                type="button"
                className={`product-card ${qty > 0 ? 'in-cart' : ''} ${p.soldOut ? 'sold-out' : ''}`}
                style={{
                  '--cat-bg': meta.bg,
                  '--cat-border': meta.border,
                  '--cat-color': meta.color
                }}
                disabled={!stockMode && p.soldOut}
                onClick={() => {
                  if (stockMode) onToggleSoldOut(p.id);
                  else onSelectProduct(p);
                }}
              >
                <div className="pc-media">
                  {p.image ? (
                    <img src={p.image} alt={p.name} loading="lazy" />
                  ) : (
                    <CategoryIcon cat={p.cat} categories={categories} size={26} strokeWidth={1.8} />
                  )}
                  <div className="pc-badges">
                    {p.soldOut ? (
                      <span className="badge-sold">Habis</span>
                    ) : p.bestSeller ? (
                      <span className="badge-best">Best</span>
                    ) : null}
                    {qty > 0 && !stockMode && <span className="badge-qty">{qty}</span>}
                  </div>
                </div>

                <div className="pc-cat-label">{meta.short || p.cat}</div>
                <h3 className="pc-name">{p.name}</h3>
                {p.desc && <p className="pc-desc">{p.desc}</p>}

                <div className="pc-foot">
                  <span className="pc-price">{fmtRp(p.price)}</span>
                  <span className={`pc-add ${custom && !stockMode ? 'custom' : ''}`}>
                    {stockMode ? (
                      p.soldOut ? 'Aktifkan' : 'Habiskan'
                    ) : custom ? (
                      <>
                        <SlidersHorizontal size={11} /> Pilih
                      </>
                    ) : (
                      <>
                        <Plus size={12} /> Tambah
                      </>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
