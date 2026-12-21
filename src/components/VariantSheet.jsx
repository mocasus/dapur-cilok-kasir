import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Minus, Plus } from 'lucide-react';
import { LEVELS, MIE_FLAVORS, QUICK_NOTES_BY_CAT } from '../data/defaults';
import { fmtNum, fmtRp, isMieProduct } from '../utils/format';
import { Modal } from './Modal';

const LEVEL_SUB = ['Tidak pedas', 'Ringan', 'Sedang', 'Pedas', 'Extra', 'Nampol'];

export function VariantSheet({
  open,
  product,
  initialLine,
  toppingProducts,
  onClose,
  onConfirm
}) {
  const showMieFlavors = isMieProduct(product);
  const [level, setLevel] = useState(initialLine?.level ?? (product?.customizable ? 1 : null));
  const [flavor, setFlavor] = useState(
    initialLine?.flavor || (showMieFlavors ? (product?.id === 'm1' ? 'Anak' : 'Njedir') : '')
  );
  const [selectedToppings, setSelectedToppings] = useState(() => initialLine?.toppings || []);
  const [note, setNote] = useState(initialLine?.note || '');
  const [qty, setQty] = useState(initialLine?.qty || 1);
  const [showToppings, setShowToppings] = useState(() => (initialLine?.toppings?.length || 0) > 0);

  const quickNotes = useMemo(() => {
    if (!product) return QUICK_NOTES_BY_CAT.default;
    return QUICK_NOTES_BY_CAT[product.cat] || QUICK_NOTES_BY_CAT.default;
  }, [product]);

  if (!product) return null;

  const toppingSum = selectedToppings.reduce((s, t) => s + (Number(t.price) || 0), 0);
  const unitPrice = product.price + toppingSum;
  const total = unitPrice * qty;

  const toggleTopping = (tp) => {
    setSelectedToppings((prev) => {
      const exists = prev.some((t) => t.id === tp.id);
      if (exists) return prev.filter((t) => t.id !== tp.id);
      return [...prev, { id: tp.id, name: tp.name, price: tp.price }];
    });
  };

  const toggleQuickNote = (chip) => {
    setNote((prev) => {
      const parts = prev
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const exists = parts.some((p) => p.toLowerCase() === chip.toLowerCase());
      const next = exists
        ? parts.filter((p) => p.toLowerCase() !== chip.toLowerCase())
        : [...parts, chip];
      return next.join(', ');
    });
  };

  const isQuickActive = (chip) =>
    note
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .includes(chip.toLowerCase());

  const handleSave = () => {
    onConfirm({
      productId: product.id,
      qty,
      level,
      flavor: showMieFlavors ? flavor : '',
      toppings: selectedToppings,
      note: note.trim()
    });
  };

  return (
    <Modal
      open={open}
      title={product.name}
      subtitle={`${product.cat} · Dasar ${fmtRp(product.price)}`}
      onClose={onClose}
      size="wide"
      footer={
        <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="stepper" aria-label="Jumlah porsi">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Kurangi">
              <Minus size={14} />
            </button>
            <span>{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Tambah">
              <Plus size={14} />
            </button>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={handleSave}
          >
            {initialLine ? 'Simpan perubahan' : 'Masuk keranjang'} · <span className="num">{fmtRp(total)}</span>
          </button>
        </div>
      }
    >
      <div>
        <div className="sheet-section-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Flame size={13} color="var(--brand)" /> Level pedas
          </span>
          {level !== null && (
            <button type="button" className="btn-text" onClick={() => setLevel(null)}>
              Tanpa level
            </button>
          )}
        </div>
        <div className="level-grid">
          {LEVELS.map((lv) => (
            <button
              key={lv}
              type="button"
              className="level-btn"
              aria-pressed={level === lv}
              onClick={() => setLevel(lv)}
            >
              Lvl {lv}
              <span>{LEVEL_SUB[lv]}</span>
            </button>
          ))}
        </div>
      </div>

      {showMieFlavors && (
        <div>
          <div className="sheet-section-title"><span>Varian rasa Mie</span></div>
          <div className="flavor-grid">
            {MIE_FLAVORS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="choice-card"
                aria-pressed={flavor === f.id}
                onClick={() => setFlavor(f.id)}
              >
                <strong>{f.label}</strong>
                <span>{f.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="sheet-section-title"><span>Catatan cepat</span></div>
        <div className="quick-note-wrap">
          {quickNotes.map((chip) => (
            <button
              key={chip}
              type="button"
              className="pill-choice"
              aria-pressed={isQuickActive(chip)}
              onClick={() => toggleQuickNote(chip)}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {toppingProducts?.length > 0 && (
        <div className="topping-section">
          <button
            type="button"
            className="topping-toggle"
            aria-expanded={showToppings}
            onClick={() => setShowToppings((v) => !v)}
          >
            <span>
              <strong>Topping tambahan</strong>
              <span className="topping-toggle-meta num">
                {selectedToppings.length > 0
                  ? `${selectedToppings.length} dipilih · +${fmtRp(toppingSum)}`
                  : `${toppingProducts.length} pilihan · opsional`}
              </span>
            </span>
            {showToppings ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showToppings && (
            <div className="topping-grid">
              {toppingProducts.map((tp) => {
                const active = selectedToppings.some((t) => t.id === tp.id);
                return (
                  <button
                    key={tp.id}
                    type="button"
                    className="topping-btn"
                    aria-pressed={active}
                    disabled={tp.soldOut && !active}
                    onClick={() => toggleTopping(tp)}
                  >
                    <strong>{tp.name}</strong>
                    <span>+{fmtNum(tp.price)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="field">
        <label htmlFor="variantNote">Catatan tambahan (opsional)</label>
        <input
          id="variantNote"
          className="input"
          type="text"
          maxLength={100}
          placeholder="Contoh: tanpa bawang goreng, kuah dipisah"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
    </Modal>
  );
}
