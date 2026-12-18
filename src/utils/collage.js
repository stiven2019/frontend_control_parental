// Collage de las fotos de una semana, armado en el propio teléfono (no sube nada al servidor).
import { getFileUrl, getDirectMinioUrl } from '../api/client';

export const COLLAGE_MAX = 9;
const W = 1080;
const H = 1350;
const PAD = 40;
const GAP = 14;
const HEADER = 170;
const FOOTER = 70;

// Fotos por fila según cuántas hay (la de 3 usa una grande a la izquierda)
const ROWS = { 1: [1], 2: [2], 4: [2, 2], 5: [2, 3], 6: [2, 2, 2], 7: [2, 2, 3], 8: [2, 3, 3], 9: [3, 3, 3] };

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function loadPhoto(imageUrl) {
  return (await loadImage(getFileUrl(imageUrl))) || loadImage(getDirectMinioUrl(imageUrl));
}

function cells(count, x, y, w, h) {
  if (count === 3) {
    const left = (w - GAP) * 0.58;
    const right = w - GAP - left;
    const half = (h - GAP) / 2;
    return [
      { x, y, w: left, h },
      { x: x + left + GAP, y, w: right, h: half },
      { x: x + left + GAP, y: y + half + GAP, w: right, h: half },
    ];
  }
  const rows = ROWS[count];
  const rowH = (h - GAP * (rows.length - 1)) / rows.length;
  const out = [];
  rows.forEach((n, r) => {
    const cellW = (w - GAP * (n - 1)) / n;
    for (let c = 0; c < n; c += 1) out.push({ x: x + c * (cellW + GAP), y: y + r * (rowH + GAP), w: cellW, h: rowH });
  });
  return out;
}

function drawCover(ctx, img, cell) {
  const scale = Math.max(cell.w / img.naturalWidth, cell.h / img.naturalHeight);
  const sw = cell.w / scale;
  const sh = cell.h / scale;
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cell.x, cell.y, cell.w, cell.h, 26);
  else ctx.rect(cell.x, cell.y, cell.w, cell.h);
  ctx.clip();
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, cell.x, cell.y, cell.w, cell.h);
  ctx.restore();
}

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/**
 * photos: [{ imageUrl }]. Devuelve { blob, used, failed } o lanza un error si ninguna foto se pudo cargar.
 */
export async function buildCollage(photos, { title, subtitle }) {
  const loaded = (await Promise.all(photos.slice(0, COLLAGE_MAX).map((p) => loadPhoto(p.imageUrl)))).filter(Boolean);
  if (!loaded.length) throw new Error('No se pudieron cargar las fotos del collage.');
  if (document.fonts?.ready) await document.fonts.ready;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = cssVar('--color-primary-container', '#ffd8ee');
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fillRect(0, 0, W, H);

  const ink = cssVar('--color-on-surface', '#1f1a2e');
  ctx.fillStyle = ink;
  ctx.font = '600 64px Fraunces, Georgia, serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, PAD, PAD + 70);
  if (subtitle) {
    ctx.font = '500 32px "Nunito Sans", Arial, sans-serif';
    ctx.fillStyle = cssVar('--color-on-surface-variant', '#5a5266');
    ctx.fillText(subtitle, PAD, PAD + 120);
  }

  const grid = cells(loaded.length, PAD, HEADER, W - PAD * 2, H - HEADER - FOOTER);
  loaded.forEach((img, i) => drawCover(ctx, img, grid[i]));

  ctx.font = '600 28px "Nunito Sans", Arial, sans-serif';
  ctx.fillStyle = cssVar('--color-primary', '#b82a8c');
  ctx.textAlign = 'right';
  ctx.fillText('Mi Bebé', W - PAD, H - 26);

  const blob = await new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen.'))), 'image/jpeg', 0.9);
    } catch {
      // Una imagen de otro origen sin permiso bloquea la exportación del lienzo
      reject(new Error('No se pudo crear la imagen del collage.'));
    }
  });
  return { blob, used: loaded.length, failed: Math.min(photos.length, COLLAGE_MAX) - loaded.length };
}
