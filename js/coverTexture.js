import * as THREE from 'three';
import { drawBookPageCanvas } from './agroPages.js';

function hexLuminance(hex) {
  const clean = (hex || '#1D1D1F').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0.5;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function pickLegibleText(bgHex, preferredHex) {
  const bgLum = hexLuminance(bgHex);
  const prefLum = hexLuminance(preferredHex);
  if (Math.abs(bgLum - prefLum) >= 0.34) return preferredHex;
  return bgLum < 0.48 ? '#F7F7F5' : '#161618';
}

const imageCache = new Map();
const imageListeners = new Map();

export function loadImageCached(url, onLoaded) {
  if (!url) return null;
  const cached = imageCache.get(url);
  if (cached instanceof HTMLImageElement) {
    return cached;
  }
  if (cached === 'error') {
    return null;
  }
  if (onLoaded) {
    let set = imageListeners.get(url);
    if (!set) {
      set = new Set();
      imageListeners.set(url, set);
    }
    set.add(onLoaded);
  }
  if (cached === 'loading') {
    return null;
  }

  imageCache.set(url, 'loading');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    imageCache.set(url, img);
    const listeners = imageListeners.get(url);
    if (listeners) {
      listeners.forEach((fn) => fn());
      listeners.clear();
    }
  };
  img.onerror = () => {
    imageCache.set(url, 'error');
  };
  img.src = url;
  return null;
}

function drawCoverImageCropped(ctx, img, x, y, w, h, fitMode = 'fill') {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetRatio = w / Math.max(1, h);

  if (fitMode === 'fit') {
    let dw = w;
    let dh = h;
    let dx = x;
    let dy = y;
    if (imgRatio > targetRatio) {
      dh = w / imgRatio;
      dy = y + (h - dh) * 0.5;
    } else {
      dw = h * imgRatio;
      dx = x + (w - dw) * 0.5;
    }
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, dw, dh);
    return;
  }

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export function drawFrontCoverCanvas(canvas, spec, img) {
  const W = 768;
  const H = 1024;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fitMode = spec.mediaFit ?? 'fill';

  ctx.fillStyle = spec.coverColor;
  ctx.fillRect(0, 0, W, H);

  if (img) {
    if (spec.layoutStyle === 'editorial') {
      const padX = 56;
      const topY = 230;
      const plateW = W - padX * 2;
      const plateH = H - topY - 110;
      drawCoverImageCropped(ctx, img, padX, topY, plateW, plateH, fitMode);
    } else if (fitMode === 'fit') {
      const pad = 44;
      drawCoverImageCropped(ctx, img, pad, pad, W - pad * 2, H - pad * 2, 'fit');
    } else {
      drawCoverImageCropped(ctx, img, 0, 0, W, H, 'fill');
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, spec.coverColor);
    grad.addColorStop(1, spec.spineColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  const textIsLight = hexLuminance(spec.textColor) >= 0.5;
  if (spec.layoutStyle !== 'clean' && spec.layoutStyle !== 'editorial') {
    const scrimRGB = textIsLight ? '0,0,0' : '250,250,252';
    const topAlpha = textIsLight ? 0.5 : 0.62;
    const botAlpha = textIsLight ? 0.54 : 0.64;

    const topScrim = ctx.createLinearGradient(0, 0, 0, 310);
    topScrim.addColorStop(0, `rgba(${scrimRGB},${topAlpha})`);
    topScrim.addColorStop(1, `rgba(${scrimRGB},0)`);
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, W, 310);

    const botScrim = ctx.createLinearGradient(0, H - 240, 0, H);
    botScrim.addColorStop(0, `rgba(${scrimRGB},0)`);
    botScrim.addColorStop(1, `rgba(${scrimRGB},${botAlpha})`);
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, H - 240, W, 240);
  }

  const frontTextColor =
    spec.layoutStyle === 'editorial'
      ? pickLegibleText(spec.coverColor, spec.textColor)
      : spec.textColor;

  const titleText = (spec.title || 'ФОЛИО').trim();
  const subtitleText = (spec.subtitle || '').trim();
  const issueText = (spec.issue || '').trim();
  const TEXTBOOK_CODES = {
    agronomy: 'ФГОС СПО 35.02.05 · УДК 631.5',
    agrotech: 'ФГОС СПО 35.02.16 · УДК 631.3',
    botany: 'ФГОС СПО 35.02.05 · УДК 581.1',
    veterinary: 'ФГОС СПО 36.02.01 · УДК 619',
    greenhouse: 'ФГОС СПО 35.02.05 · УДК 631.54',
    oakCampus: 'ГАОУСПО «ОАК» · УДК 63(075)',
  };
  const academicCode = TEXTBOOK_CODES[spec.schemeTopic || 'agronomy'] || 'ФГОС СПО · ГАОУСПО «ОАК»';

  // Top institutional publisher header band on subject textbooks
  if (spec.layoutStyle !== 'clean') {
    ctx.save();
    ctx.fillStyle = frontTextColor;
    ctx.globalAlpha = 0.72;
    ctx.font = `600 15px "Inter", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('ГАОУСПО «ОАК» · СЕРИЯ «АГРОЗНАНИЕ»', 56, 24, W - 260);
    ctx.textAlign = 'right';
    ctx.fillText(academicCode, W - 48, 24, 240);
    ctx.globalAlpha = 0.22;
    ctx.fillRect(56, 48, W - 104, 1.5);
    ctx.restore();
  }

  if (spec.layoutStyle === 'swiss') {
    ctx.fillStyle = frontTextColor;
    ctx.textBaseline = 'top';
    const fontSize = titleText.length > 9 ? 72 : titleText.length > 6 ? 98 : 122;
    ctx.font = `800 ${fontSize}px "Onest", "Inter", sans-serif`;
    ctx.fillText(titleText, 56, 62, W - 112);

    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(56, 62 + fontSize + 14, 112, 6);

    ctx.fillStyle = frontTextColor;
    ctx.globalAlpha = 0.86;
    ctx.font = `600 18px "Inter", sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(issueText, W - 48, 70, 290);
    ctx.textAlign = 'left';

    // Crisp hardcover lower publisher plaque
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = frontTextColor;
    ctx.font = `600 26px "Onest", "Inter", sans-serif`;
    ctx.fillText(subtitleText, 56, H - 108, W - 200);

    ctx.font = `600 16px "Inter", sans-serif`;
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.78;
    ctx.fillText(spec.isMagazine ? 'ISSN 2026-09' : 'УЧЕБНИК · ОАК', W - 48, H - 98);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  } else if (spec.layoutStyle === 'editorial') {
    ctx.fillStyle = frontTextColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `600 18px "Inter", sans-serif`;
    ctx.globalAlpha = 0.76;
    ctx.fillText(issueText, W / 2, 64, W - 120);

    ctx.globalAlpha = 1;
    const serifSize = titleText.length > 9 ? 68 : 90;
    ctx.font = `700 ${serifSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(titleText, W / 2, 98, W - 120);

    // Fine framed window border around central textbook illustration plate
    ctx.strokeStyle = spec.accentColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 230, W - 112, H - 340);

    ctx.fillStyle = frontTextColor;
    ctx.font = `500 22px "Onest", "Inter", sans-serif`;
    ctx.globalAlpha = 0.88;
    ctx.fillText(subtitleText, W / 2, H - 72, W - 120);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  } else if (spec.layoutStyle === 'poster') {
    ctx.fillStyle = frontTextColor;
    ctx.textBaseline = 'top';
    ctx.font = `600 18px "Inter", sans-serif`;
    ctx.globalAlpha = 0.88;
    ctx.fillText(issueText, 56, 64, W - 112);

    ctx.globalAlpha = 1;
    ctx.textBaseline = 'bottom';
    const bigSize = titleText.length > 9 ? 78 : 108;
    ctx.font = `800 ${bigSize}px "Onest", "Inter", sans-serif`;
    ctx.fillText(titleText, 56, H - 102, W - 112);

    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(56, H - 90, 88, 4);

    ctx.fillStyle = frontTextColor;
    ctx.font = `500 24px "Onest", "Inter", sans-serif`;
    ctx.globalAlpha = 0.92;
    ctx.fillText(subtitleText, 56, H - 48, W - 112);
    ctx.globalAlpha = 1;
  }

  // Tactile hardcover quarter-cloth spine hinge band & deep pressed crease groove
  if (spec.layoutStyle !== 'clean') {
    ctx.fillStyle = spec.spineColor || '#1A1C1A';
    ctx.globalAlpha = 0.86;
    ctx.fillRect(0, 0, 26, H);
    ctx.globalAlpha = 1;
    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(25, 0, 2.5, H);
  }

  const crease = ctx.createLinearGradient(0, 0, 44, 0);
  crease.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  crease.addColorStop(0.55, 'rgba(0, 0, 0, 0.16)');
  crease.addColorStop(0.68, 'rgba(255, 255, 255, 0.22)');
  crease.addColorStop(0.84, 'rgba(0, 0, 0, 0.12)');
  crease.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 0, 44, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
}

export function drawSpineCanvas(canvas, spec) {
  const W = 256;
  const H = 1024;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = spec.spineColor;
  ctx.fillRect(0, 0, W, H);

  const shade = ctx.createLinearGradient(0, 0, W, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.28)');
  shade.addColorStop(0.28, 'rgba(255,255,255,0.10)');
  shade.addColorStop(0.72, 'rgba(0,0,0,0.04)');
  shade.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Classic textbook double headbands (каптал / золотое тиснение)
  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(W * 0.18, 48, W * 0.64, 7);
  ctx.fillRect(W * 0.18, 62, W * 0.64, 2);
  ctx.fillRect(W * 0.18, H - 64, W * 0.64, 2);
  ctx.fillRect(W * 0.18, H - 55, W * 0.64, 7);

  const spineInk = pickLegibleText(spec.spineColor, spec.textColor);
  ctx.fillStyle = spineInk;
  ctx.globalAlpha = 0.85;
  ctx.font = `700 20px "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ОАК', W / 2, H - 96);
  ctx.fillText('ФГОС', W / 2, 108);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = spineInk;
  ctx.font = `700 36px "Onest", "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((spec.spineText || spec.title).toUpperCase(), 0, 0, H - 270);
  ctx.restore();
}

export function drawBackCoverCanvas(canvas, spec) {
  const W = 768;
  const H = 1024;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = spec.coverColor;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(20, 20, 24, 0.06)';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(72, 72, 84, 6);

  const backInk = pickLegibleText(spec.coverColor, spec.textColor);
  ctx.fillStyle = backInk;
  ctx.globalAlpha = 0.94;
  ctx.font = `700 30px "Onest", "Inter", sans-serif`;
  ctx.fillText(spec.title.toUpperCase(), 72, 128);

  ctx.globalAlpha = 0.78;
  ctx.font = `500 22px "Onest", "Inter", sans-serif`;
  ctx.fillText(spec.subtitle || 'Учебное пособие для специальности АПК', 72, 174, W - 144);
  ctx.font = `500 18px "Inter", sans-serif`;
  ctx.fillText('Рекомендовано ЦМК агропромышленных дисциплин ГАОУСПО «ОАК»', 72, 224, W - 144);
  ctx.fillText('Для лабораторных работ, учебно-опытных хозяйств и подготовки по ФГОС СПО.', 72, 256, W - 144);

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(72, H - 178, 224, 102);
  ctx.strokeStyle = 'rgba(24, 28, 23, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, H - 178, 224, 102);
  ctx.fillStyle = '#181C17';
  for (let i = 0; i < 31; i++) {
    const barW = i % 3 === 0 ? 4 : i % 2 === 0 ? 2 : 3;
    ctx.fillRect(90 + i * 6, H - 162, barW, 56);
  }
  ctx.font = `600 14px "Inter", sans-serif`;
  ctx.fillText('ISBN 978-5-907412-26-4', 90, H - 88);

  const crease = ctx.createLinearGradient(W - 40, 0, W, 0);
  crease.addColorStop(0, 'rgba(0,0,0,0)');
  crease.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = crease;
  ctx.fillRect(W - 40, 0, 40, H);

  ctx.strokeStyle = 'rgba(29, 29, 31, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);
}

export function drawSpreadPageCanvas(canvas, spec, spreadImg, pageNumber) {
  drawBookPageCanvas(canvas, spec, spreadImg, pageNumber);
}

export function createPageEdgeTexture(pageColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = pageColor;
  ctx.fillRect(0, 0, 256, 512);

  for (let x = 0; x < 256; x += 3) {
    const shade = x % 9 === 0 ? 0.13 : x % 6 === 0 ? 0.06 : 0.03;
    ctx.fillStyle = `rgba(30, 26, 22, ${shade})`;
    ctx.fillRect(x, 0, 1, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPaperBumpTexture(finish) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (finish === 'linen') {
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#9c9c9c' : '#6c6c6c';
      ctx.fillRect(0, y, 256, 1.5);
    }
    for (let x = 0; x < 256; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(180,180,180,0.45)' : 'rgba(90,90,90,0.45)';
      ctx.fillRect(x, 0, 1.5, 256);
    }
  } else {
    for (let i = 0; i < 3600; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const lum = 116 + ((i * 29) % 28);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

export function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, 'rgba(18, 18, 22, 0.34)');
  grad.addColorStop(0.55, 'rgba(18, 18, 22, 0.14)');
  grad.addColorStop(1, 'rgba(18, 18, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  return new THREE.CanvasTexture(canvas);
}
