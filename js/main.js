import { ASPECT_RATIOS, MOTION_PRESETS } from './editions.js';
import { mountLandingPage } from './landing.js';
import { mountStudioPage } from './studio.js';

const VALID_PRESET_IDS = new Set(MOTION_PRESETS.map((p) => p.id));
const VALID_ASPECT_IDS = new Set(ASPECT_RATIOS.map((a) => a.id));

function readInitialRoute() {
  const params = new URLSearchParams(window.location.search);
  const pageParam = params.get('page');
  const autostart = params.get('autostart');
  const hash = window.location.hash.replace('#', '');
  const isStudio = pageParam === 'studio' || autostart === '1' || hash === 'studio';

  const rawPreset = params.get('preset');
  const preset = rawPreset && VALID_PRESET_IDS.has(rawPreset) ? rawPreset : 'grid';
  const editionId = params.get('edition') || undefined;
  const rawAspect = params.get('aspect');
  const aspectRatio = rawAspect && VALID_ASPECT_IDS.has(rawAspect) ? rawAspect : undefined;

  return {
    page: isStudio ? 'studio' : 'landing',
    preset,
    editionId,
    aspectRatio,
  };
}

const rootEl = document.getElementById('root');
let currentView = null;

function renderRoute(route) {
  if (currentView && typeof currentView.destroy === 'function') {
    currentView.destroy();
    currentView = null;
  }

  if (route.page === 'studio') {
    currentView = mountStudioPage(rootEl, {
      initialPreset: route.preset,
      initialEditionId: route.editionId,
      initialAspectRatio: route.aspectRatio,
      onBackHome: backToLanding,
    });
  } else {
    currentView = mountLandingPage(rootEl, {
      onOpenStudio: openStudio,
    });
  }
}

function openStudio(preset = 'grid', editionId, aspectRatio) {
  const url = new URL(window.location.href);
  url.searchParams.set('page', 'studio');
  url.searchParams.set('preset', preset);
  if (editionId) url.searchParams.set('edition', editionId);
  else url.searchParams.delete('edition');
  if (aspectRatio) url.searchParams.set('aspect', aspectRatio);
  else url.searchParams.delete('aspect');
  url.hash = '';
  window.history.pushState({}, '', url.toString());
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderRoute({ page: 'studio', preset, editionId, aspectRatio });
}

function backToLanding() {
  const url = new URL(window.location.href);
  url.searchParams.delete('page');
  url.searchParams.delete('preset');
  url.searchParams.delete('edition');
  url.searchParams.delete('aspect');
  url.searchParams.delete('autostart');
  url.hash = '';
  window.history.pushState({}, '', url.toString());
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderRoute({ page: 'landing', preset: 'grid' });
}

window.addEventListener('popstate', () => {
  renderRoute(readInitialRoute());
});

renderRoute(readInitialRoute());
