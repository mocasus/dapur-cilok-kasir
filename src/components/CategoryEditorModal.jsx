import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { CATEGORY_COLOR_PRESETS, CATEGORY_ICON_OPTIONS } from '../data/defaults';
import { CategoryIconById } from './Icons';
import { Modal } from './Modal';

export function CategoryEditorModal({
  open,
  category,
  existingCategories = [],
  onClose,
  onSave
}) {
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [icon, setIcon] = useState('flame');
  const [preset, setPreset] = useState(CATEGORY_COLOR_PRESETS[0]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (category) {
      setName(category.name || '');
      setShort(category.short || '');
      setIcon(category.icon || 'tag');
      const matched =
        CATEGORY_COLOR_PRESETS.find((p) => p.color.toLowerCase() === (category.color || '').toLowerCase()) ||
        {
          id: 'custom',
          label: 'Custom',
          bg: category.bg || '#f5f2ee',
          border: category.border || '#dfd7cf',
          color: category.color || '#574c43'
        };
      setPreset(matched);
    } else {
      const nextColor = CATEGORY_COLOR_PRESETS[existingCategories.length % CATEGORY_COLOR_PRESETS.length];
      setName('');
      setShort('');
      setIcon('star');
      setPreset(nextColor);
    }
    setError('');
  }, [open, category, existingCategories.length]);

  const isLockedName = category?.name?.toLowerCase() === 'lainnya';

  const handleSubmit = (e) => {
    e?.preventDefault();
    const cleanName = isLockedName ? 'Lainnya' : name.trim().slice(0, 36);
    if (!cleanName) {
      setError('Nama kategori wajib diisi.');
      return;
    }
    const dup = existingCategories.some(
      (c) =>
        c.name.toLowerCase() === cleanName.toLowerCase() &&
        (!category || c.name !== category.name)
    );
    if (dup) {
      setError(`Kategori "${cleanName}" sudah ada.`);
      return;
    }
    const cleanShort = short.trim().slice(0, 16) || cleanName.split(/\s+/)[0].slice(0, 16);
    onSave(
      {
        name: cleanName,
        short: cleanShort,
        icon,
        bg: preset.bg,
        border: preset.border,
        color: preset.color
      },
      category?.name || null
    );
    onClose();
  };

  const previewLabel = name.trim() || 'Kategori Baru';
  const previewShort = short.trim() || previewLabel.split(/\s+/)[0].slice(0, 16);

  return (
    <Modal
      open={open}
      title={category ? 'Atur kategori' : 'Tambah kategori'}
      subtitle="Pilih nama, warna, dan ikon kategori agar mudah dibedakan saat transaksi."
      onClose={onClose}
      zIndex={92}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Batal
          </button>
          <button type="button" className="btn-primary" onClick={handleSubmit}>
            {category ? 'Simpan perubahan' : 'Simpan kategori'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="cat-editor-form">
        {/* Live Preview */}
        <div className="cat-preview-card">
          <div className="cat-preview-meta">
            <span className="cat-preview-eyebrow">Pratinjau</span>
            <div className="cat-preview-items">
              <div
                className="cat-preview-thumb"
                style={{ background: preset.bg, borderColor: preset.border, color: preset.color }}
              >
                <CategoryIconById icon={icon} size={24} strokeWidth={1.9} />
              </div>
              <div className="cat-preview-chips">
                <span className="chip cat-preview-chip">
                  <CategoryIconById icon={icon} size={14} strokeWidth={2.2} />
                  {previewShort}
                  <span className="chip-count">4</span>
                </span>
                <span
                  className="cat-preview-pill"
                  style={{ background: preset.bg, borderColor: preset.border, color: preset.color }}
                >
                  <CategoryIconById icon={icon} size={13} strokeWidth={2.2} />
                  {previewLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="catName">Nama kategori <span className="req">*</span></label>
            <input
              id="catName"
              className="input"
              type="text"
              maxLength={36}
              disabled={isLockedName}
              placeholder="Contoh: Kopi & Es"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="catShort">Label pendek chip</label>
            <input
              id="catShort"
              className="input"
              type="text"
              maxLength={16}
              placeholder={name.trim() ? name.trim().split(/\s+/)[0].slice(0, 16) : 'Otomatis'}
              value={short}
              onChange={(e) => setShort(e.target.value)}
            />
          </div>
        </div>

        {isLockedName && (
          <p className="hint">Nama kategori bawaan <strong>Lainnya</strong> tidak bisa diganti, tapi ikon dan warnanya bebas diatur.</p>
        )}

        <div className="field">
          <label>Warna aksen</label>
          <div className="cat-color-grid" role="group" aria-label="Pilih warna kategori">
            {CATEGORY_COLOR_PRESETS.map((p) => {
              const selected = p.color.toLowerCase() === preset.color.toLowerCase();
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`cat-color-dot ${selected ? 'selected' : ''}`}
                  style={{ background: p.bg, borderColor: selected ? p.color : p.border, color: p.color }}
                  aria-pressed={selected}
                  aria-label={p.label}
                  title={p.label}
                  onClick={() => setPreset(p)}
                >
                  {selected ? <Check size={14} strokeWidth={2.8} /> : <span style={{ background: p.color }} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field">
          <div className="cat-icon-head">
            <label>Pilih ikon ({CATEGORY_ICON_OPTIONS.length} pilihan)</label>
            <span className="hint">
              Aktif: <strong>{CATEGORY_ICON_OPTIONS.find((o) => o.id === icon)?.label || icon}</strong>
            </span>
          </div>
          <div className="cat-icon-grid" role="group" aria-label="Pilih ikon kategori">
            {CATEGORY_ICON_OPTIONS.map((opt) => {
              const selected = opt.id === icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`cat-icon-tile ${selected ? 'selected' : ''}`}
                  style={
                    selected
                      ? { background: preset.bg, borderColor: preset.color, color: preset.color }
                      : undefined
                  }
                  aria-pressed={selected}
                  aria-label={opt.label}
                  title={opt.label}
                  onClick={() => setIcon(opt.id)}
                >
                  <CategoryIconById icon={opt.id} size={20} strokeWidth={selected ? 2.2 : 1.85} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
      </form>
    </Modal>
  );
}
