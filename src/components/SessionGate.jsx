import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { APP_VERSION } from '../data/defaults';

export function SessionGate({ storeName, lastCashier, ownerPin, onStart }) {
  const [name, setName] = useState(lastCashier || '');
  const [role, setRole] = useState('karyawan');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [showPinConfirm, setShowPinConfirm] = useState(false);
  const [error, setError] = useState('');
  const nameRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const creatingPin = role === 'owner' && !ownerPin;

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    setPin('');
    setPinConfirm('');
    setShowPin(false);
    setShowPinConfirm(false);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Nama kasir wajib diisi.');
      nameRef.current?.focus();
      return;
    }
    if (role === 'owner') {
      if (!ownerPin) {
        if (!/^\d{4,6}$/.test(pin)) {
          setError('Buat PIN owner 4 sampai 6 angka.');
          return;
        }
        if (pin !== pinConfirm) {
          setError('Ulangi PIN tidak sama. Ketik ulang PIN yang sama.');
          return;
        }
        onStart(cleanName, 'owner', pin);
        return;
      }
      if (pin !== ownerPin) {
        setError('PIN owner salah.');
        setPin('');
        return;
      }
    }
    onStart(cleanName, role, null);
  };

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gateTitle">
      <div className="gate-card">
        <div className="gate-brand">
          <img src="/assets/logo-dapur-cilok.webp" alt="Dapur Cilok" />
          <div>
            <strong>{storeName || 'Dapur Cilok'}</strong>
            <span>Aplikasi Kasir</span>
          </div>
        </div>

        <h2 id="gateTitle">Mulai sesi kasir</h2>
        <p className="gate-lead">Isi nama kasir dan pilih mode kerja sebelum menerima pesanan.</p>

        <form className="gate-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="gateName">Nama kasir</label>
            <input
              ref={nameRef}
              id="gateName"
              className="input"
              type="text"
              maxLength={30}
              autoComplete="off"
              placeholder={role === 'owner' ? 'Contoh: Bu Dina' : 'Contoh: Sari'}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
            />
          </div>

          <div className="field">
            <label>Mode kasir</label>
            <div className="seg seg-brand" role="tablist" aria-label="Mode kasir">
              <button
                type="button"
                role="tab"
                aria-selected={role === 'karyawan'}
                onClick={() => handleRoleChange('karyawan')}
              >
                <User size={15} /> Karyawan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'owner'}
                onClick={() => handleRoleChange('owner')}
              >
                <Lock size={15} /> Owner
              </button>
            </div>
          </div>

          {role === 'owner' && (
            <>
              <div className="field">
                <label htmlFor="gatePin">{creatingPin ? 'Buat PIN owner (4–6 angka)' : 'PIN owner'}</label>
                <div className="pin-wrap">
                  <input
                    id="gatePin"
                    className="input num"
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="off"
                    placeholder="••••"
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setError('');
                    }}
                  />
                  <button
                    type="button"
                    className="pin-toggle"
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    onClick={() => setShowPin((v) => !v)}
                  >
                    {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {creatingPin && (
                <div className="field">
                  <label htmlFor="gatePinConfirm">Ulangi PIN owner</label>
                  <div className="pin-wrap">
                    <input
                      id="gatePinConfirm"
                      className="input num"
                      type={showPinConfirm ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="off"
                      placeholder="Ketik ulang PIN"
                      value={pinConfirm}
                      onChange={(e) => {
                        setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6));
                        setError('');
                      }}
                    />
                    <button
                      type="button"
                      className="pin-toggle"
                      aria-label={showPinConfirm ? 'Sembunyikan ulangan PIN' : 'Tampilkan ulangan PIN'}
                      onClick={() => setShowPinConfirm((v) => !v)}
                    >
                      {showPinConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="btn-primary">
            {role === 'owner' ? 'Masuk mode owner' : 'Mulai jualan'}
          </button>
        </form>

        <p className="gate-note">
          {creatingPin
            ? 'Buat PIN owner 4 sampai 6 angka, lalu ulangi PIN. Nanti bisa diubah di Pengaturan Toko tanpa reset data.'
            : role === 'owner'
              ? 'Mode owner: akses penuh katalog, keranjang, antrian, laporan omzet, void transaksi, kelola menu & pengaturan toko.'
              : 'Mode karyawan: jualan, antrian (Hold), cetak struk & dapur, serta tandai stok habis cepat.'}
        </p>
        <div className="gate-version">Kasir Dapur Cilok · v{APP_VERSION}</div>
      </div>
    </div>
  );
}
