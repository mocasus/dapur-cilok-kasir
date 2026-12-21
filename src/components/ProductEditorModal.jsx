import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { DEFAULT_CATEGORIES, getCategoryMeta } from '../data/defaults';
import { uploadMenuPhotoToCloud } from '../utils/cloudSync';
import { fmtNum, isProductCustomizable } from '../utils/format';
import { CustomSelect } from './CustomSelect';
import { CategoryIcon } from './Icons';
import { Modal } from './Modal';

function compressImageToBlob(file, maxDim = 480, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error('Gagal mengompres gambar'));
            resolve({ blob, dataUrl: canvas.toDataURL('image/webp', quality) });
          },
          'image/webp',
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function ProductEditorModal({
  open,
  product,
  categories = DEFAULT_CATEGORIES,
  selectedCategoryOverride = null,
  onClearCategoryOverride,
  onRequestAddCategory,
  onClose,
  onSave
}) {
  const catNames = useMemo(() => categories.map((c) => c.name), [categories]);
  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [cat, setCat] = useState(categories[0]?.name || 'Lainnya');
  const [desc, setDesc] = useState('');
  const [image, setImage] = useState('');
  const [bestSeller, setBestSeller] = useState(false);
  const [customizable, setCustomizable] = useState(false);
  const [soldOut, setSoldOut] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (product) {
      setName(product.name || '');
      setPriceStr(product.price ? fmtNum(product.price) : '');
      setCat(catNames.includes(product.cat) ? product.cat : 'Lainnya');
      setDesc(product.desc || '');
      setImage(product.image || '');
      setBestSeller(!!product.bestSeller);
      setCustomizable(isProductCustomizable(product));
      setSoldOut(!!product.soldOut);
    } else {
      setName('');
      setPriceStr('');
      setCat(catNames[0] || 'Lainnya');
      setDesc('');
      setImage('');
      setBestSeller(false);
      setCustomizable(true);
      setSoldOut(false);
    }
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product]);

  useEffect(() => {
    if (open && selectedCategoryOverride && catNames.includes(selectedCategoryOverride)) {
      setCat(selectedCategoryOverride);
      onClearCategoryOverride?.();
    }
  }, [open, selectedCategoryOverride, catNames, onClearCategoryOverride]);

  const catOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c.name,
        label: c.name,
        sublabel: c.short && c.short !== c.name ? `Chip: ${c.short}` : undefined,
        icon: c.icon,
        bg: c.bg,
        border: c.border,
        color: c.color
      })),
    [categories]
  );

  const activeMeta = getCategoryMeta(cat, categories);

  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { blob, dataUrl } = await compressImageToBlob(file);
      const cloudUrl = await uploadMenuPhotoToCloud(blob, file.name || 'menu.webp');
      setImage(cloudUrl || dataUrl);
      setError('');
    } catch (err) {
      setError(err.message || 'Gagal memproses foto.');
    } finally {
      setUploading(false);
    }
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    const price = parseInt(priceStr.replace(/\D/g, '') || '0', 10);
    if (!cleanName) {
      setError('Nama menu wajib diisi.');
      return;
    }
    if (!(price > 0) || price > 999999999) {
      setError('Masukkan harga yang valid.');
      return;
    }
    onSave(
      {
        name: cleanName,
        price,
        cat,
        desc: desc.trim().slice(0, 220),
        image: image.trim(),
        bestSeller,
        customizable,
        soldOut
      },
      product?.id || null
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      title={product ? 'Ubah menu' : 'Tambah menu'}
      subtitle="Foto bersifat opsional; kalau kosong otomatis memakai ikon kategori."
      onClose={onClose}
      zIndex={85}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Batal
          </button>
          <button type="button" className="btn-primary" onClick={handleSubmit}>
            {product ? 'Simpan perubahan' : 'Simpan menu'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div
            className="photo-preview"
            style={{
              background: activeMeta.bg,
              borderColor: activeMeta.border,
              color: activeMeta.color
            }}
          >
            {image ? (
              <img src={image} alt="Pratinjau menu" />
            ) : (
              <CategoryIcon cat={cat} categories={categories} size={26} />
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <label className="btn-secondary" style={{ height: 34, padding: '0 10px', fontSize: 12.5, cursor: 'pointer', opacity: uploading ? 0.6 : 1 }}>
                <ImagePlus size={14} /> {uploading ? 'Mengunggah...' : 'Upload foto'}
                <input type="file" accept="image/*" hidden disabled={uploading} onChange={handleFile} />
              </label>
              {image && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: 34, padding: '0 10px', fontSize: 12.5 }}
                  onClick={() => setImage('')}
                >
                  <Trash2 size={14} /> Hapus foto
                </button>
              )}
            </div>
            <input
              type="url"
              className="input"
              style={{ height: 34, fontSize: 12.5 }}
              placeholder="Atau tempel URL foto https://..."
              value={image.startsWith('data:') ? '' : image}
              onChange={(e) => setImage(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="pmName">Nama menu <span className="req">*</span></label>
          <input
            id="pmName"
            className="input"
            type="text"
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
          />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="pmPrice">Harga (Rp) <span className="req">*</span></label>
            <input
              id="pmPrice"
              className="input num"
              type="text"
              inputMode="numeric"
              value={priceStr}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                setPriceStr(digits ? fmtNum(parseInt(digits, 10)) : '');
                setError('');
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="pmCat">Kategori</label>
            <CustomSelect
              id="pmCat"
              value={cat}
              options={catOptions}
              onChange={setCat}
              ariaLabel="Pilih kategori menu"
              footerAction={
                onRequestAddCategory
                  ? { label: 'Tambah kategori baru', onClick: onRequestAddCategory }
                  : null
              }
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="pmDesc">Deskripsi singkat</label>
          <textarea
            id="pmDesc"
            className="textarea"
            maxLength={220}
            placeholder="Isi paket atau catatan menu..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </div>

        <label className="check-row">
          <input
            type="checkbox"
            checked={customizable}
            onChange={(e) => setCustomizable(e.target.checked)}
          />
          Buka popup Level pedas / rasa / topping saat diketuk
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            checked={bestSeller}
            onChange={(e) => setBestSeller(e.target.checked)}
          />
          Tampilkan badge Best Seller
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            checked={soldOut}
            onChange={(e) => setSoldOut(e.target.checked)}
          />
          Tandai sementara Stok Habis
        </label>

        {error && <p className="form-error">{error}</p>}
      </form>
    </Modal>
  );
}
