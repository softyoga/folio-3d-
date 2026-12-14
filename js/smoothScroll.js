/**
 * Smooth ice-glide scroll controller with frame-rate independent inertia
 * and subpixel progress callbacks for synchronized WebGL choreography.
 */
export function createIceScrollController({
  wheelDamping = 2.35,
  jumpDamping = 2.1,
  wheelMultiplier = 1.45,
  trackpadMultiplier = 1.2,
  onScrollUpdate,
}) {
  let currentY = window.scrollY || 0;
  let targetY = currentY;
  let lastWrittenY = Math.round(currentY);
  let activeDamping = wheelDamping;
  let rafId = 0;
  let lastMs = 0;
  let isGliding = false;
  let destroyed = false;

  function getMaxScrollY() {
    const doc = document.documentElement;
    return Math.max(0, (doc ? doc.scrollHeight : document.body.scrollHeight) - (window.innerHeight || 900));
  }

  function clampScroll(y) {
    return Math.max(0, Math.min(getMaxScrollY(), y));
  }

  function step(now) {
    rafId = 0;
    if (destroyed) return;

    const dt = lastMs ? Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000)) : 1 / 60;
    lastMs = now;

    targetY = clampScroll(targetY);
    const diff = targetY - currentY;

    if (Math.abs(diff) <= 0.18) {
      currentY = targetY;
      lastWrittenY = Math.round(currentY);
      window.scrollTo({ top: currentY, behavior: 'instant' });
      onScrollUpdate(currentY);
      isGliding = false;
      lastMs = 0;
      return;
    }

    const alpha = 1 - Math.exp(-activeDamping * dt);
    currentY += diff * alpha;
    lastWrittenY = Math.round(currentY);
    window.scrollTo({ top: currentY, behavior: 'instant' });
    onScrollUpdate(currentY);

    rafId = requestAnimationFrame(step);
  }

  function ensureRunning() {
    if (!rafId && !destroyed) {
      lastMs = performance.now();
      rafId = requestAnimationFrame(step);
    }
  }

  const onWheel = (e) => {
    if (destroyed) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaY) < 1) return;

    const vh = window.innerHeight || 900;
    const rawDelta =
      e.deltaMode === 1
        ? e.deltaY * 38
        : e.deltaMode === 2
          ? e.deltaY * vh
          : e.deltaY;

    if (!Number.isFinite(rawDelta) || Math.abs(rawDelta) < 0.01) return;

    e.preventDefault();

    if (!isGliding) {
      const actualY = window.scrollY || 0;
      if (Math.abs(actualY - currentY) > 2) {
        currentY = actualY;
        targetY = actualY;
      }
    }

    const mult = Math.abs(rawDelta) < 42 && e.deltaMode === 0 ? trackpadMultiplier : wheelMultiplier;
    activeDamping = wheelDamping;
    targetY = clampScroll(targetY + rawDelta * mult);
    isGliding = true;
    ensureRunning();
  };

  const onNativeScroll = () => {
    if (destroyed) return;
    const actualY = window.scrollY || 0;
    if (isGliding && Math.abs(actualY - lastWrittenY) <= 3) {
      return;
    }
    isGliding = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastMs = 0;
    currentY = actualY;
    targetY = actualY;
    lastWrittenY = Math.round(actualY);
    onScrollUpdate(actualY);
  };

  const onResize = () => {
    if (destroyed) return;
    targetY = clampScroll(targetY);
    currentY = clampScroll(currentY);
    onScrollUpdate(isGliding ? currentY : window.scrollY || 0);
  };

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('scroll', onNativeScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  return {
    scrollToY(destY, customDamping = jumpDamping) {
      if (destroyed) return;
      const clamped = clampScroll(destY);
      if (!isGliding) {
        currentY = window.scrollY || 0;
      }
      activeDamping = customDamping;
      targetY = clamped;
      isGliding = true;
      ensureRunning();
    },
    syncImmediate() {
      const actualY = window.scrollY || 0;
      currentY = actualY;
      targetY = actualY;
      lastWrittenY = Math.round(actualY);
      onScrollUpdate(actualY);
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('resize', onResize);
    },
  };
}
