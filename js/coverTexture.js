import * as THREE from 'three';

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

  if (spec.layoutStyle === 'swiss') {
    ctx.fillStyle = frontTextColor;
    ctx.textBaseline = 'top';
    const fontSize = titleText.length > 9 ? 76 : titleText.length > 6 ? 104 : 132;
    ctx.font = `800 ${fontSize}px "Manrope", "Helvetica Neue", sans-serif`;
    ctx.fillText(titleText, 48, 44, W - 96);

    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(48, 44 + fontSize + 14, 108, 6);

    ctx.fillStyle = frontTextColor;
    ctx.globalAlpha = 0.85;
    ctx.font = `500 20px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(issueText, W - 48, 56, 300);
    ctx.textAlign = 'left';

    ctx.globalAlpha = 0.94;
    ctx.font = `600 28px "Manrope", sans-serif`;
    ctx.fillText(subtitleText, 48, H - 96, W - 180);

    ctx.font = `500 18px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.75;
    ctx.fillText(spec.isMagazine ? 'ISSN 2026-09' : 'EDITION I', W - 48, H - 86);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  } else if (spec.layoutStyle === 'editorial') {
    ctx.fillStyle = frontTextColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `500 20px "JetBrains Mono", monospace`;
    ctx.globalAlpha = 0.78;
    ctx.fillText(issueText, W / 2, 46, W - 112);

    ctx.globalAlpha = 1;
    const serifSize = titleText.length > 9 ? 72 : 96;
    ctx.font = `600 ${serifSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(titleText, W / 2, 86, W - 112);

    ctx.font = `500 24px "Manrope", sans-serif`;
    ctx.globalAlpha = 0.86;
    ctx.fillText(subtitleText, W / 2, H - 72, W - 112);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  } else if (spec.layoutStyle === 'poster') {
    ctx.fillStyle = frontTextColor;
    ctx.textBaseline = 'top';
    ctx.font = `500 20px "JetBrains Mono", monospace`;
    ctx.globalAlpha = 0.88;
    ctx.fillText(issueText, 48, 48, W - 96);

    ctx.globalAlpha = 1;
    ctx.textBaseline = 'bottom';
    const bigSize = titleText.length > 9 ? 84 : 118;
    ctx.font = `800 ${bigSize}px "Manrope", sans-serif`;
    ctx.fillText(titleText, 48, H - 94, W - 96);

    ctx.font = `500 26px "Manrope", sans-serif`;
    ctx.globalAlpha = 0.9;
    ctx.fillText(subtitleText, 48, H - 48, W - 96);
    ctx.globalAlpha = 1;
  }

  const crease = ctx.createLinearGradient(0, 0, 34, 0);
  crease.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
  crease.addColorStop(0.32, 'rgba(255, 255, 255, 0.14)');
  crease.addColorStop(0.55, 'rgba(0, 0, 0, 0.14)');
  crease.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 0, 34, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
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
  shade.addColorStop(0, 'rgba(0,0,0,0.22)');
  shade.addColorStop(0.25, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.75, 'rgba(0,0,0,0.03)');
  shade.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(W * 0.2, 54, W * 0.6, 8);
  ctx.fillRect(W * 0.2, H - 62, W * 0.6, 8);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = pickLegibleText(spec.spineColor, spec.textColor);
  ctx.font = `700 38px "Manrope", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((spec.spineText || spec.title).toUpperCase(), 0, 0, H - 220);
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
  ctx.fillRect(72, 72, 76, 6);

  const backInk = pickLegibleText(spec.coverColor, spec.textColor);
  ctx.fillStyle = backInk;
  ctx.globalAlpha = 0.92;
  ctx.font = `700 30px "Manrope", sans-serif`;
  ctx.fillText(spec.title.toUpperCase(), 72, 130);

  ctx.globalAlpha = 0.72;
  ctx.font = `400 22px "Manrope", sans-serif`;
  ctx.fillText(spec.subtitle || 'Редакционное издание и монография', 72, 174, W - 144);
  ctx.fillText('Издано в студии Фолио · 2026', 72, 210, W - 144);

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(72, H - 178, 200, 102);
  ctx.strokeStyle = 'rgba(29, 29, 31, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, H - 178, 200, 102);
  ctx.fillStyle = '#1D1D1F';
  for (let i = 0; i < 28; i++) {
    const barW = i % 3 === 0 ? 4 : i % 2 === 0 ? 2 : 3;
    ctx.fillRect(88 + i * 6, H - 162, barW, 60);
  }
  ctx.font = `500 14px "JetBrains Mono", monospace`;
  ctx.fillText('978-5-907412-26-4', 88, H - 88);

  const crease = ctx.createLinearGradient(W - 32, 0, W, 0);
  crease.addColorStop(0, 'rgba(0,0,0,0)');
  crease.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = crease;
  ctx.fillRect(W - 32, 0, 32, H);

  ctx.strokeStyle = 'rgba(29, 29, 31, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);
}

export function drawSpreadPageCanvas(canvas, spec, spreadImg, pageNumber) {
  const W = 768;
  const H = 1024;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = spec.pageColor || '#F4F2EC';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#1D1D1F';
  ctx.globalAlpha = 0.5;
  ctx.font = `500 16px "JetBrains Mono", monospace`;
  ctx.fillText(spec.title.toUpperCase(), 64, 58);
  ctx.textAlign = 'right';
  ctx.fillText(`0${pageNumber}`, W - 64, 58);
  ctx.textAlign = 'left';

  ctx.globalAlpha = 0.14;
  ctx.fillRect(64, 76, W - 128, 1.5);
  ctx.globalAlpha = 1;

  if (pageNumber % 2 === 0 && spreadImg) {
    drawCoverImageCropped(ctx, spreadImg, 64, 120, W - 128, 660);
    ctx.fillStyle = '#1D1D1F';
    ctx.font = `600 22px "Manrope", sans-serif`;
    ctx.fillText(`Илл. 0${pageNumber} — ${spec.subtitle || spec.title}`, 64, 830, W - 128);
    ctx.globalAlpha = 0.58;
    ctx.font = `400 17px "Manrope", sans-serif`;
    ctx.fillText('Архивная печать, матовая бумага Munken Polar 170 г/м²', 64, 864, W - 128);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = '#1D1D1F';
    ctx.font = `600 54px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(spec.title, 64, 168, W - 128);

    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(64, 194, 80, 4);

    ctx.fillStyle = '#1D1D1F';
    ctx.font = `500 26px "Manrope", sans-serif`;
    ctx.fillText(spec.subtitle || 'Типографика, ритм и пространство формы', 64, 248, W - 128);

    ctx.fillStyle = 'rgba(29, 29, 31, 0.72)';
    const colW = (W - 168) / 2;
    for (let col = 0; col < 2; col++) {
      const startX = 64 + col * (colW + 40);
      for (let line = 0; line < 20; line++) {
        const y = 328 + line * 28;
        const wFactor = line % 6 === 5 ? 0.62 : line % 4 === 0 ? 0.94 : 0.86;
        ctx.fillRect(startX, y, colW * wFactor, 6);
      }
    }
  }

  const gutter = ctx.createLinearGradient(0, 0, 48, 0);
  gutter.addColorStop(0, 'rgba(0,0,0,0.18)');
  gutter.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  gutter.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, 48, H);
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
