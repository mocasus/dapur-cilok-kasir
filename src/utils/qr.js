import qrcode from 'qrcode-generator';

export function buildQrPayload(store) {
  if (!store) return null;
  if (store.qrMode === 'link') {
    let url = (store.qrUrl || '').trim();
    if (!url) return null;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    return { text: url, caption: 'Scan untuk buka tautan' };
  }
  const ssid = (store.qrSsid || '').trim();
  if (!ssid) return null;
  const pass = store.qrPass || '';
  const escWifi = (v) => String(v).replace(/([\\;,:"])/g, '\\$1');
  const payload =
    'WIFI:T:' +
    (pass ? 'WPA' : 'nopass') +
    ';S:' +
    escWifi(ssid) +
    (pass ? ';P:' + escWifi(pass) : '') +
    ';;';
  return { text: payload, caption: 'Scan untuk connect ke WiFi' };
}

export function generateQrDataUrl(text, cellSize = 8, margin = 4) {
  if (!text) return '';
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createDataURL(cellSize, margin);
  } catch {
    return '';
  }
}
