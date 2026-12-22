const TAU = Math.PI * 2;
const DEG2RAD = Math.PI / 180;

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function normalizeLoopTime(timeSeconds, durationSeconds) {
  const safeDuration = Math.max(0.5, durationSeconds);
  const raw = (timeSeconds % safeDuration) / safeDuration;
  return raw < 0 ? raw + 1 : raw;
}

export function applyLoopDirection(t, direction = 'forward') {
  const wrapped = ((t % 1) + 1) % 1;
  if (direction === 'reverse') return (1 - wrapped) % 1;
  if (direction === 'pingpong') {
    return wrapped < 0.5 ? wrapped * 2 : (1 - wrapped) * 2;
  }
  return wrapped;
}

export function applyLoopEasing(t, easing = 'linear') {
  const u = ((t % 1) + 1) % 1;
  switch (easing) {
    case 'easeInOut':
      return u - Math.sin(u * TAU) / (TAU * 1.45);
    case 'expo':
      return u - Math.sin(u * TAU) / (TAU * 1.12);
    case 'spring':
      return ((u + Math.sin(u * TAU * 2) * 0.045) % 1 + 1) % 1;
    case 'pulse':
      return ((u - Math.sin(u * TAU * 2) * 0.07) % 1 + 1) % 1;
    case 'linear':
    default:
      return u;
  }
}

export function computeBookDimensions(format, thickness, aspectScale) {
  const safeAspect = clamp(aspectScale, 0.55, 1.15);
  const safeThickness = clamp(thickness, 0.04, 0.48);

  const heightMap = {
    hardcover: 2.35,
    magazine: 2.55,
    monograph: 2.65,
    pocket: 1.95,
    spread: 2.45,
  };

  const height = heightMap[format] ?? 2.4;
  const width = Number((height * safeAspect).toFixed(4));
  const isHard = format === 'hardcover' || format === 'monograph';
  const coverThickness = isHard ? 0.032 : 0.014;
  const overhang = isHard ? 0.045 : 0.004;

  return { width, height, depth: safeThickness, coverThickness, overhang };
}

export function edgeTaper(phase, margin = 0.09) {
  const p = ((phase % 1) + 1) % 1;
  if (p < margin) {
    const u = p / margin;
    return u * u * (3 - 2 * u);
  }
  if (p > 1 - margin) {
    const u = (1 - p) / margin;
    return u * u * (3 - 2 * u);
  }
  return 1;
}

export function shortestAngleDelta(fromRad, toRad) {
  let diff = ((toRad - fromRad + Math.PI) % TAU + TAU) % TAU - Math.PI;
  if (diff < -Math.PI) diff += TAU;
  return diff;
}

export function computeItemTransform(preset, index, count, tNormalized, params) {
  const n = Math.max(1, Math.round(count));
  const staggerFactor = clamp((params.stagger ?? 0) / 100, 0, 1);
  const directed = applyLoopDirection(tNormalized, params.direction ?? 'forward');
  const t = applyLoopEasing(directed, params.easing ?? 'linear');
  const u = n === 1 ? 0 : index / n;
  const centeredIdx = index - (n - 1) / 2;

  const tiltRad = clamp(params.tiltDeg, -50, 50) * DEG2RAD;
  const breathAmp = clamp((params.breathingGaps ?? 0) / 100, 0, 1);
  const breathMult = 1 + Math.sin(t * TAU) * 0.24 * breathAmp;
  const spacing = clamp(params.spacing, 0.4, 2.2) * breathMult;
  const baseScale = clamp(params.scale, 0.45, 1.8);
  const wave = clamp(params.waveDepth, 0, 2.0);
  const baseOpen = clamp(params.baseOpenAngleDeg / 145, 0, 1);
  const bend = clamp(params.bend ?? 0, -1, 1);
  const twist = clamp(params.twist ?? 0, -1, 1);
  const warp = clamp(params.warp ?? 0, 0, 1);

  const driftSpeed =
    params.steadyDrift === 'fast'
      ? 0.42
      : params.steadyDrift === 'medium'
        ? 0.22
        : params.steadyDrift === 'slow'
          ? 0.1
          : 0;
  const driftOffset = Math.sin(t * TAU) * driftSpeed;

  const phaseOffset = staggerFactor * u * 0.38;
  const tLocal = ((t + phaseOffset) % 1 + 1) % 1;

  let res;

  switch (preset) {
    case 'marquee': {
      const span = Math.max(5.8, n * 1.95 * spacing);
      const phase = ((u + tLocal) % 1 + 1) % 1;
      const raw = phase - 0.5;
      const fade = edgeTaper(phase, 0.085);
      const x = raw * span;
      const y = Math.sin(phase * TAU) * 0.22 * wave + driftOffset;
      const z = -Math.abs(raw) * 0.9 * warp;
      res = {
        x,
        y,
        z,
        rotX: tiltRad * 0.4,
        rotY: -raw * 0.35 + bend * 0.35,
        rotZ: Math.sin(phase * TAU) * 0.06,
        scale: Math.max(0.001, baseScale * 0.88 * fade),
        openAmount: baseOpen,
        pageFlipPhase: tLocal,
      };
      break;
    }

    case 'tunnel': {
      const phase = ((u + tLocal) % 1 + 1) % 1;
      const fade = edgeTaper(phase, 0.1);
      const ringAngle = index * 1.5707963 + t * TAU;
      const radius = (1.65 + (1 - phase) * 0.55) * spacing;
      const x = Math.cos(ringAngle) * radius;
      const y = Math.sin(ringAngle) * radius * 0.82;
      const z = (phase - 0.5) * 9.5 * spacing;
      const edgeScale = Math.sin(phase * Math.PI);
      res = {
        x,
        y,
        z,
        rotX: Math.sin(ringAngle) * 0.32 + tiltRad * 0.3,
        rotY: -Math.cos(ringAngle) * 0.42,
        rotZ: Math.sin(ringAngle) * 0.16,
        scale: Math.max(0.001, baseScale * (0.35 + edgeScale * 0.72) * fade),
        openAmount: baseOpen,
        pageFlipPhase: phase,
      };
      break;
    }

    case 'carousel': {
      const radiusX = (2.1 + n * 0.22) * spacing;
      const radiusZ = (1.45 + n * 0.14) * spacing;
      const theta = (u + t) * TAU;
      const x = Math.sin(theta) * radiusX;
      const z = Math.cos(theta) * radiusZ - radiusZ * 0.42;
      const depthFocus = (Math.cos(theta) + 1) * 0.5;
      const y = Math.sin(theta * 2 + phaseOffset * TAU) * 0.22 * wave;
      res = {
        x,
        y,
        z,
        rotX: tiltRad * 0.45 + Math.cos(theta) * 0.08 * wave,
        rotY: Math.sin(theta) * 0.55,
        rotZ: -Math.sin(theta) * 0.08,
        scale: baseScale * (0.74 + depthFocus * 0.34),
        openAmount: clamp(baseOpen + (depthFocus > 0.82 ? (depthFocus - 0.82) * 0.65 * wave : 0), 0, 1),
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'flyby': {
      const phase = ((u + tLocal) % 1 + 1) % 1;
      const fade = edgeTaper(phase, 0.1);
      const side = index % 2 === 0 ? -1 : 1;
      const x = side * (1.1 + (1 - phase) * 1.4) * spacing;
      const y = Math.sin(phase * TAU + index) * 0.65 * wave;
      const z = (phase - 0.5) * 8.2 * spacing;
      const vis = Math.sin(phase * Math.PI);
      res = {
        x,
        y,
        z,
        rotX: tiltRad * 0.35,
        rotY: -side * 0.55,
        rotZ: side * 0.1,
        scale: Math.max(0.001, baseScale * (0.38 + vis * 0.72) * fade),
        openAmount: clamp(baseOpen + vis * 0.2 * wave, 0, 1),
        pageFlipPhase: phase,
      };
      break;
    }

    case 'coverflow': {
      const shifted = (((u + tLocal) % 1) + 1) % 1;
      const fade = edgeTaper(shifted, 0.09);
      const s = shifted * 2 - 1;
      const absS = Math.abs(s);
      const x = s * 3.8 * spacing;
      const z = (1 - absS) * 1.5 - 0.8;
      const y = Math.sin(shifted * TAU) * 0.1 * wave;
      const rotY = -Math.sign(s) * Math.min(1.05, absS * 1.45);
      res = {
        x,
        y,
        z,
        rotX: tiltRad * 0.35,
        rotY,
        rotZ: 0,
        scale: Math.max(0.001, baseScale * (0.72 + (1 - absS) * 0.42) * fade),
        openAmount: clamp(baseOpen + (1 - absS) * 0.24 * wave, 0, 1),
        pageFlipPhase: shifted,
      };
      break;
    }

    case 'ring': {
      const radius = (1.75 + n * 0.14) * spacing;
      const theta = (u + t) * TAU;
      res = {
        x: Math.cos(theta) * radius,
        y: Math.sin(theta * 2 + tLocal * TAU) * 0.28 * wave,
        z: Math.sin(theta) * radius,
        rotX: tiltRad * 0.6 + Math.sin(theta) * 0.14,
        rotY: -theta + Math.PI * 0.5,
        rotZ: Math.cos(theta) * 0.14 * wave,
        scale: baseScale * 0.82,
        openAmount: baseOpen,
        pageFlipPhase: (tLocal * 2 + u) % 1,
      };
      break;
    }

    case 'globe': {
      const phi = Math.acos(1 - (2 * (index + 0.5)) / n);
      const theta = Math.PI * (1 + Math.sqrt(5)) * index + t * TAU;
      const r = (2.15 + n * 0.08) * spacing;
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.cos(phi) * 0.92;
      const z = r * Math.sin(phi) * Math.sin(theta);
      res = {
        x,
        y,
        z,
        rotX: (phi - Math.PI / 2) * 0.65 + tiltRad * 0.3,
        rotY: -theta + Math.PI * 0.5,
        rotZ: 0,
        scale: baseScale * 0.68,
        openAmount: baseOpen,
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'orbit': {
      if (index === 0) {
        res = {
          x: 0,
          y: Math.sin(t * TAU) * 0.14 * wave,
          z: 0.2,
          rotX: tiltRad * 0.4,
          rotY: Math.sin(t * TAU) * 0.45,
          rotZ: 0,
          scale: baseScale * 1.12,
          openAmount: clamp(baseOpen + 0.25 * wave, 0, 1),
          pageFlipPhase: t,
        };
      } else {
        const satCount = Math.max(1, n - 1);
        const theta = ((index - 1) / satCount + t) * TAU;
        const r = 2.65 * spacing;
        res = {
          x: Math.cos(theta) * r,
          y: Math.sin(theta + phaseOffset * TAU) * 0.85 * wave,
          z: Math.sin(theta) * r * 0.72,
          rotX: tiltRad * 0.5,
          rotY: -theta + Math.PI / 2,
          rotZ: Math.cos(theta) * 0.15,
          scale: baseScale * 0.68,
          openAmount: baseOpen,
          pageFlipPhase: (tLocal + u) % 1,
        };
      }
      break;
    }

    case 'spiral': {
      const phase = ((u + tLocal) % 1 + 1) % 1;
      const fade = edgeTaper(phase, 0.1);
      const theta = phase * TAU * 2;
      const r = (1.45 + phase * 1.05) * spacing;
      const y = (phase - 0.5) * 4.4 * spacing;
      const vis = Math.sin(phase * Math.PI);
      res = {
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        rotX: tiltRad * 0.4,
        rotY: -theta + Math.PI / 2,
        rotZ: 0.12 * wave,
        scale: Math.max(0.001, baseScale * (0.48 + vis * 0.52) * fade),
        openAmount: baseOpen,
        pageFlipPhase: phase,
      };
      break;
    }

    case 'grid': {
      const cols = Math.max(2, Math.ceil(Math.sqrt(n)));
      const rows = Math.max(1, Math.ceil(n / cols));
      const col = index % cols;
      const row = Math.floor(index / cols);
      const colCenter = col - (cols - 1) / 2;
      const rowCenter = row - (rows - 1) / 2;
      const stepX = 2.05 * spacing;
      const stepY = 2.62 * spacing;
      const dir = col % 2 === 0 ? 1 : -1;
      const drift = Math.sin(tLocal * TAU) * 0.56 * dir * wave;
      const waveZ = Math.sin((col * 0.8 + row * 0.6 + tLocal * 2) * Math.PI) * 0.28 * wave;
      res = {
        x: colCenter * stepX,
        y: -rowCenter * stepY + drift,
        z: waveZ - 0.4,
        rotX: tiltRad * 0.35,
        rotY: Math.sin(tLocal * TAU + col * 0.4) * 0.08,
        rotZ: 0,
        scale: baseScale * 0.82,
        openAmount: baseOpen,
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'bento': {
      const slots = [
        [-1.35, 0.85, 1.0],
        [1.15, 1.1, 0.78],
        [1.15, -0.95, 0.78],
        [-1.35, -1.3, 0.72],
        [0.0, 0.0, 0.66],
        [2.55, 0.05, 0.74],
        [-2.75, 0.05, 0.72],
        [0.0, 2.25, 0.68],
        [0.0, -2.2, 0.68],
        [2.55, 1.95, 0.64],
        [-2.75, 1.95, 0.64],
        [2.55, -1.9, 0.64],
      ];
      const slot = slots[index % slots.length];
      const pulse = Math.sin(tLocal * TAU + index * 0.9) * 0.16 * wave;
      res = {
        x: slot[0] * spacing,
        y: slot[1] * spacing + pulse,
        z: Math.cos(tLocal * TAU + index) * 0.25 * wave,
        rotX: tiltRad * 0.4,
        rotY: Math.sin(tLocal * TAU + index * 0.5) * 0.14,
        rotZ: 0,
        scale: baseScale * slot[2],
        openAmount: baseOpen,
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'mosaic': {
      const cols = Math.max(2, Math.ceil(Math.sqrt(n)));
      const rows = Math.max(1, Math.ceil(n / cols));
      const col = index % cols;
      const row = Math.floor(index / cols);
      const colCenter = col - (cols - 1) / 2;
      const rowCenter = row - (rows - 1) / 2;
      const dir = col % 2 === 0 ? 1 : -1;
      const drift = Math.sin(tLocal * TAU) * 0.68 * dir * wave;
      res = {
        x: colCenter * 2.02 * spacing,
        y: -rowCenter * 2.6 * spacing + drift,
        z: Math.sin((col + row + tLocal * 2) * Math.PI) * 0.34 * wave - 0.5,
        rotX: -0.34 + tiltRad * 0.45,
        rotY: 0.44 + Math.sin(tLocal * TAU + index * 0.3) * 0.07,
        rotZ: -0.24,
        scale: baseScale * 0.74,
        openAmount: baseOpen,
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'roll': {
      const cylinderRadius = (1.5 + n * 0.14) * spacing;
      const theta = (u + t) * TAU;
      const frontBoost = (Math.cos(theta) + 1) * 0.5;
      res = {
        x: centeredIdx * 0.42 * spacing,
        y: Math.sin(theta) * cylinderRadius,
        z: Math.cos(theta) * cylinderRadius - cylinderRadius * 0.35,
        rotX: -theta + tiltRad * 0.35,
        rotY: Math.sin(theta + phaseOffset * TAU) * 0.25 * wave,
        rotZ: 0,
        scale: baseScale * (0.76 + frontBoost * 0.24),
        openAmount: clamp(baseOpen + frontBoost * 0.12 * wave, 0, 1),
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'field': {
      const goldenAngle = 2.399963229728653;
      const r = (0.65 + Math.sqrt(index + 0.5) * 1.02) * spacing;
      const angle = index * goldenAngle + t * TAU;
      res = {
        x: Math.cos(angle) * r * 1.15,
        y: Math.sin(index * 1.7 + tLocal * TAU) * 1.25 * (0.65 + wave * 0.45),
        z: Math.sin(angle) * r * 0.82 - 0.8 + Math.cos(tLocal * TAU + index) * 0.38 * wave,
        rotX: Math.sin(tLocal * TAU + index * 1.1) * 0.32 + tiltRad * 0.4,
        rotY: Math.cos(tLocal * TAU + index * 0.9) * 0.54,
        rotZ: Math.sin(tLocal * TAU + index * 0.7) * 0.2,
        scale: baseScale * (0.76 + (index % 3) * 0.08),
        openAmount: clamp(baseOpen + (Math.sin(tLocal * TAU + index) * 0.5 + 0.5) * 0.22 * wave, 0, 1),
        pageFlipPhase: (tLocal + u) % 1,
      };
      break;
    }

    case 'deck':
    case 'reveal': {
      const breath = 0.5 - 0.5 * Math.cos(tLocal * TAU);
      const spreadFactor = preset === 'deck' ? 0.42 + breath * 0.65 : 0.62 + breath * 0.52;
      const fanAngle = centeredIdx * 0.28 * spacing * spreadFactor;
      res = {
        x: centeredIdx * 1.3 * spacing * spreadFactor,
        y: Math.abs(centeredIdx) * -0.14 * spreadFactor + Math.sin(tLocal * TAU) * 0.14 * wave,
        z: -Math.abs(centeredIdx) * 0.48 * spacing + (1 - Math.abs(centeredIdx) / Math.max(1, n)) * 0.48,
        rotX: tiltRad * 0.42,
        rotY: -fanAngle * 0.88 + Math.sin(tLocal * TAU) * 0.16,
        rotZ: -fanAngle * 0.24,
        scale: baseScale * (1.02 - Math.abs(centeredIdx) * 0.04),
        openAmount: clamp(baseOpen + breath * 0.4 * wave * (index === Math.floor(n / 2) ? 1 : 0.28), 0, 1),
        pageFlipPhase: tLocal,
      };
      break;
    }

    case 'stack': {
      const peek = Math.pow(Math.max(0, Math.sin((tLocal + u) * TAU)), 2) * wave;
      const isTop = index === n - 1;
      res = {
        x: Math.sin(index * 1.3) * 0.14 * spacing + peek * 0.62,
        y: centeredIdx * 0.48 * spacing + (isTop ? peek * 0.22 : 0),
        z: Math.cos(index * 1.3) * 0.12 * spacing + peek * 0.28,
        rotX: Math.PI * 0.42 + tiltRad * 0.25,
        rotY: 0.12 * Math.sin(t * TAU) + peek * 0.18,
        rotZ: centeredIdx * 0.12 + Math.sin(tLocal * TAU + index) * 0.06,
        scale: baseScale * 0.92,
        openAmount: isTop ? clamp(baseOpen + peek * 0.55, 0, 1) : baseOpen,
        pageFlipPhase: tLocal,
      };
      break;
    }

    case 'trail': {
      const phase = ((u + tLocal) % 1 + 1) % 1;
      const fade = edgeTaper(phase, 0.1);
      const s = phase * 2 - 1;
      const edgeFade = Math.sin(phase * Math.PI);
      res = {
        x: s * 3.5 * spacing,
        y: Math.sin(phase * TAU) * 1.05 * wave,
        z: -Math.abs(s) * 2.2 * spacing + 0.7,
        rotX: tiltRad * 0.5 + Math.sin(phase * TAU) * 0.22,
        rotY: -s * 0.85 + Math.cos(phase * TAU) * 0.25,
        rotZ: Math.cos(phase * TAU) * 0.18,
        scale: Math.max(0.001, baseScale * (0.35 + edgeFade * 0.72) * fade),
        openAmount: clamp(baseOpen + edgeFade * 0.3 * wave, 0, 1),
        pageFlipPhase: phase,
      };
      break;
    }

    case 'spin': {
      res = {
        x: centeredIdx * 2.4 * spacing,
        y: Math.sin(tLocal * TAU) * 0.16 * wave,
        z: 0,
        rotX: tiltRad * 0.45 + Math.cos(tLocal * TAU) * 0.1,
        rotY: tLocal * TAU,
        rotZ: Math.sin(tLocal * TAU) * 0.06,
        scale: baseScale * 1.14,
        openAmount: baseOpen,
        pageFlipPhase: tLocal,
      };
      break;
    }

    case 'gravity': {
      const bouncePhase = ((tLocal + u) % 1 + 1) % 1;
      const parabola = 1 - Math.pow(2 * bouncePhase - 1, 2);
      const x = centeredIdx * 1.25 * spacing;
      const y = (parabola - 0.42) * 2.1 * (0.6 + wave * 0.55);
      const z = Math.sin(bouncePhase * TAU + index) * 0.65;
      res = {
        x,
        y,
        z,
        rotX: Math.sin(bouncePhase * TAU) * 0.26 + tiltRad * 0.35,
        rotY: Math.sin(bouncePhase * TAU + index) * 0.62,
        rotZ: Math.cos(bouncePhase * TAU + index) * 0.2,
        scale: baseScale * 0.88,
        openAmount: clamp(baseOpen + parabola * 0.35 * wave, 0, 1),
        pageFlipPhase: bouncePhase,
      };
      break;
    }

    case 'flip':
    default: {
      const heroOpen = clamp(baseOpen, 0, 1);
      const readingMode = heroOpen > 0.45 ? 0.14 : 1;
      const offsetX = centeredIdx * 2.5 * spacing;
      res = {
        x: offsetX,
        y: Math.sin(tLocal * TAU) * 0.04 * wave * readingMode,
        z: 0,
        rotX: tiltRad * 0.25 + (heroOpen > 0.45 ? 0.02 : 0.1) + Math.cos(tLocal * TAU) * 0.02 * readingMode,
        rotY: (heroOpen > 0.45 ? 0 : -0.22) + Math.sin(tLocal * TAU) * 0.14 * readingMode,
        rotZ: Math.sin(tLocal * TAU) * 0.015 * readingMode,
        scale: baseScale * (heroOpen > 0.45 ? 1.14 : 1.16),
        openAmount: heroOpen,
        pageFlipPhase: tLocal,
      };
      break;
    }
  }

  if (bend !== 0) {
    res.z -= Math.pow(res.x * 0.28, 2) * bend * 1.6;
    res.rotY += res.x * bend * 0.14;
  }
  if (twist !== 0) {
    const spatialTwist = clamp(res.x * 0.3, -2.2, 2.2);
    res.rotZ += spatialTwist * twist * 0.34;
    res.rotY += spatialTwist * twist * 0.24;
  }
  if (warp > 0) {
    const radial = Math.hypot(res.x, res.y);
    res.z += Math.sin(radial * 1.3 - t * TAU) * 0.45 * warp;
  }
  if (driftOffset !== 0 && preset !== 'marquee') {
    res.x += driftOffset * 0.8;
  }

  return res;
}

export function getCameraPose(preset, zoom = 1.0) {
  const safeZoom = clamp(zoom, 0.55, 2.2);
  const inv = 1 / safeZoom;

  switch (preset) {
    case 'front':
      return { position: [0, 0.12 * inv, 7.6 * inv], target: [0, 0, 0] };
    case 'top':
      return { position: [0, 8.2 * inv, 2.0 * inv], target: [0, 0, 0] };
    case 'isometric':
      return { position: [5.2 * inv, 3.9 * inv, 6.9 * inv], target: [0, 0, 0] };
    case 'spine':
      return { position: [-5.1 * inv, 0.7 * inv, 4.7 * inv], target: [0, 0, 0] };
    case 'three-quarter':
    default:
      return { position: [2.5 * inv, 1.45 * inv, 8.1 * inv], target: [0, 0, 0] };
  }
}

export function evaluateCameraRoute(stops, tNormalized, zoom = 1.0) {
  if (!stops || stops.length < 2) return null;
  const safeZoom = clamp(zoom, 0.55, 2.2);
  const inv = 1 / safeZoom;
  const u = ((tNormalized % 1) + 1) % 1;
  const count = stops.length;
  const scaled = u * count;
  const idxA = Math.floor(scaled) % count;
  const idxB = (idxA + 1) % count;
  const local = scaled - Math.floor(scaled);
  const smooth = local * local * (3 - 2 * local);

  const a = stops[idxA];
  const b = stops[idxB];
  const col = a.col + (b.col - a.col) * smooth;
  const row = a.row + (b.row - a.row) * smooth;

  const nx = (col - 2) * 1.55;
  const ny = (2 - row) * 1.25;
  return {
    position: [nx * inv, ny * inv, 7.4 * inv],
    target: [nx * 0.42, ny * 0.42, 0],
  };
}

export function computeAspectFrame(aspect, containerWidth, containerHeight, padding = 20) {
  const ratioMap = {
    '3:4': 3 / 4,
    '4:5': 4 / 5,
    '9:16': 9 / 16,
    '1:1': 1,
    '4:3': 4 / 3,
    '16:9': 16 / 9,
  };
  const ratio = ratioMap[aspect] ?? 3 / 4;
  const maxW = Math.max(120, containerWidth - padding * 2);
  const maxH = Math.max(120, containerHeight - padding * 2);

  let width = maxW;
  let height = width / ratio;

  if (height > maxH) {
    height = maxH;
    width = height * ratio;
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
  };
}
