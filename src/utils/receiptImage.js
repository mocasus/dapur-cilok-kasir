import { dateReceipt, fmtNum, fmtRp, getOrderTypeLabel, padNo, timeOf, wrapText } from './format';
import { generateQrDataUrl } from './qr';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/* Render crisp monochrome thermal receipt or kitchen ticket PNG (works in EVERY printer app on Huawei Tab, Android & iPhone!) */
export async function renderReceiptPngBlob(txn, mode = 'customer', paper = '58') {
  const width = paper === '80' || paper === '76' ? 576 : 384;
  const pad = 22;
  const innerW = width - pad * 2;
  const mono = '"Geist Mono", "SFMono-Regular", Menlo, Consolas, monospace';

  // First pass: measure drawing commands
  const ops = [];
  let y = 20;

  const addSpace = (px) => { y += px; };
  const addRule = (dashed = true) => {
    ops.push({ type: 'rule', y, dashed });
    y += 14;
  };
  const addText = (text, size = 18, opts = {}) => {
    const weight = opts.bold ? 'bold' : 'normal';
    const align = opts.align || 'left';
    const lineH = Math.round(size * 1.32);
    const maxChars = Math.max(10, Math.floor(innerW / (size * 0.62)));
    const lines = wrapText(String(text || ''), maxChars);
    lines.forEach((ln) => {
      ops.push({ type: 'text', text: ln, y, size, weight, align, x: opts.x });
      y += lineH;
    });
  };
  const addRow = (left, right, size = 18, bold = false) => {
    const lineH = Math.round(size * 1.35);
    const rightStr = String(right || '');
    const leftStr = String(left || '');
    const rReserve = Math.ceil(rightStr.length * size * 0.66) + 12;
    const maxLeftChars = Math.max(8, Math.floor((innerW - rReserve) / (size * 0.62)));
    const lines = wrapText(leftStr, maxLeftChars);
    lines.forEach((ln, idx) => {
      ops.push({
        type: 'row',
        left: ln,
        right: idx === lines.length - 1 ? rightStr : '',
        y,
        size,
        weight: bold ? 'bold' : 'normal'
      });
      y += lineH;
    });
  };

  if (mode === 'kitchen') {
    addText('*** STRUK DAPUR ***', 22, { bold: true, align: 'center' });
    addSpace(6);
    addText('#' + padNo(txn.no || 0), 46, { bold: true, align: 'center' });
    addText(getOrderTypeLabel(txn.orderType).toUpperCase(), 22, { bold: true, align: 'center' });
    if (txn.customerName) addText(txn.customerName, 20, { bold: true, align: 'center' });
    addSpace(4);
    addRule(false);
    addRow(dateReceipt(txn.at || Date.now()), timeOf(txn.at || Date.now()), 17);
    if (txn.cashier) addRow('Kasir', txn.cashier, 17);
    addRule(true);
    txn.items.forEach((it) => {
      addText(`${it.qty}x ${it.name}`, 23, { bold: true });
      if (it.note) addText(`  > ${it.note}`, 18, { bold: false });
      addSpace(10);
    });
    addRule(false);
    addRow('Total Porsi', `${txn.items.reduce((s, i) => s + i.qty, 0)} item`, 20, true);
  } else {
    const showLogo = txn.store?.showLogoInReceipt !== false;
    const logoImg = showLogo ? await loadImage('/assets/logo-dapur-cilok.webp') : null;
    if (logoImg) {
      const lw = Math.round(innerW * 0.56);
      const lh = Math.round((logoImg.height * lw) / logoImg.width);
      ops.push({ type: 'img', img: logoImg, x: Math.round((width - lw) / 2), y, w: lw, h: lh, gray: true });
      y += lh + 10;
    } else {
      addText((txn.store?.name || 'DAPUR CILOK').toUpperCase(), 28, { bold: true, align: 'center' });
      addSpace(4);
    }
    if (txn.store?.addr) addText(txn.store.addr, 15, { align: 'center' });
    if (txn.store?.phone) addText('Telp. ' + txn.store.phone, 15, { align: 'center' });
    addSpace(6);
    addRule(true);
    addRow('Antrian #' + padNo(txn.no), timeOf(txn.at), 16);
    addRow(dateReceipt(txn.at), txn.method || 'Tunai', 16);
    addRow('Tipe', getOrderTypeLabel(txn.orderType), 16);
    if (txn.customerName) addRow('Pemesan', txn.customerName, 16);
    if (txn.cashier) addRow('Kasir', txn.cashier, 16);
    addRule(true);
    txn.items.forEach((it) => {
      const unit = Number(it.unitPrice ?? it.price) || 0;
      addRow(`${it.qty}x ${it.name}`, fmtNum(unit * it.qty), 17, true);
      if (it.qty > 1) addText(`   ${fmtNum(unit)} x ${it.qty}`, 14);
      if (it.note) addText(`   ${it.note}`, 14);
      addSpace(4);
    });
    addRule(true);
    const cnt = txn.items.reduce((s, i) => s + i.qty, 0);
    addRow(`Subtotal (${cnt} item)`, fmtNum(txn.subtotal), 16);
    if (txn.discount > 0) addRow('Diskon', `- ${fmtNum(txn.discount)}`, 16);
    addRule(false);
    addRow('TOTAL', fmtRp(txn.total), 24, true);
    addRule(false);
    addRow(txn.method === 'QRIS' ? 'QRIS' : 'Tunai', fmtNum(txn.cash), 16);
    addRow('Kembali', txn.method === 'QRIS' ? '-' : fmtNum(txn.change), 16);
    addRule(true);
    if (txn.store?.footer) addText(txn.store.footer, 15, { align: 'center' });
    if (txn.wifiText) {
      addSpace(6);
      addText(txn.wifiText, 15, { bold: true, align: 'center' });
    }
    if (txn.qrText) {
      const qrDataUrl = generateQrDataUrl(txn.qrText, 8, 2);
      const qrImg = qrDataUrl ? await loadImage(qrDataUrl) : null;
      if (qrImg) {
        addSpace(10);
        const qs = Math.min(180, Math.round(innerW * 0.52));
        ops.push({ type: 'img', img: qrImg, x: Math.round((width - qs) / 2), y, w: qs, h: qs, gray: false });
        y += qs + 6;
        if (txn.qrCaption) addText(txn.qrCaption, 14, { align: 'center' });
      }
    }
  }

  addSpace(26);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.max(200, y);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'top';

  for (const op of ops) {
    if (op.type === 'rule') {
      ctx.save();
      ctx.strokeStyle = op.dashed ? '#555555' : '#000000';
      ctx.lineWidth = op.dashed ? 1.5 : 2.5;
      if (op.dashed) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pad, op.y + 4);
      ctx.lineTo(width - pad, op.y + 4);
      ctx.stroke();
      ctx.restore();
    } else if (op.type === 'text') {
      ctx.font = `${op.weight} ${op.size}px ${mono}`;
      ctx.textAlign = op.align;
      const tx = op.align === 'center' ? width / 2 : op.align === 'right' ? width - pad : op.x ?? pad;
      ctx.fillText(op.text, tx, op.y);
    } else if (op.type === 'row') {
      ctx.font = `${op.weight} ${op.size}px ${mono}`;
      ctx.textAlign = 'left';
      ctx.fillText(op.left, pad, op.y);
      if (op.right) {
        ctx.textAlign = 'right';
        ctx.fillText(op.right, width - pad, op.y);
      }
    } else if (op.type === 'img') {
      ctx.save();
      if (op.gray) {
        ctx.filter = 'grayscale(100%) contrast(1.18)';
      } else {
        ctx.imageSmoothingEnabled = false;
      }
      ctx.drawImage(op.img, op.x, op.y, op.w, op.h);
      ctx.restore();
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal membuat gambar struk'));
      },
      'image/png',
      1
    );
  });
}
