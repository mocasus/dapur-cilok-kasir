import { Modal } from './Modal';

export function InstallModal({ open, onClose }) {
  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iphone|ipad|ipod/i.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  return (
    <Modal
      open={open}
      title="Pasang aplikasi Dapur Cilok"
      subtitle="Buka cepat dari layar utama dan tetap jalan walau sinyal putus."
      onClose={onClose}
      size="sm"
    >
      {isIOS ? (
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
          <li>Buka situs ini di <strong>Safari</strong>.</li>
          <li>Ketuk ikon <strong>Bagikan</strong> (kotak dengan panah ke atas).</li>
          <li>Pilih <strong>Tambah ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.</li>
        </ol>
      ) : (
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
          <li>Buka menu browser di <strong>Chrome / Edge</strong>.</li>
          <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
          <li>Konfirmasi pemasangan. Ikon <strong>Dapur Cilok</strong> akan muncul di HP/laptop.</li>
        </ol>
      )}
    </Modal>
  );
}
