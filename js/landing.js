import {
  ASPECT_RATIOS,
  LANDING_CATEGORY_IDS,
  MOTION_PRESETS,
  formatVariationCount,
} from './editions.js';
import { folioLogoMarkHtml } from './brandMark.js';
import { iconSvg } from './icons.js';
import { createIceScrollController } from './smoothScroll.js';
import { mountScrollStoryStage3D } from './storyStage3d.js';

const RESOLUTIONS = ['720p', '1080p', '2K', '4K'];

const EDITOR_BG_SWATCHES = [
  { id: 'obsidian', hex: '#141418', label: 'Тёмный', darkText: false },
  { id: 'alabaster', hex: '#F6F4EF', label: 'Бумага', darkText: true },
  { id: 'violet', hex: '#1F5E3B', label: 'Лесной', darkText: false },
  { id: 'crimson', hex: '#8F2D22', label: 'Терракот', darkText: false },
];

const DISTORTION_MODES = [
  { id: 'off', label: 'Ровная', bend: 0, twist: 0, warp: 0 },
  { id: 'bend', label: 'Изгиб', bend: 0.85, twist: 0, warp: 0 },
  { id: 'twist', label: 'Скручивание', bend: 0.25, twist: 0.8, warp: 0 },
  { id: 'warp', label: 'Волна', bend: 0.3, twist: 0.35, warp: 0.85 },
];

const EDITOR_STEPS = [
  {
    num: '01',
    title: 'Учебники колледжа',
    body: 'Выберите издание ГАОУСПО «ОАК» — агрономия, агротехника, ботаника, ветеринария или теплицы.',
  },
  {
    num: '02',
    title: 'Живая типографика',
    body: 'Редактируйте название дисциплины, курс, корешок, вёрстку обложки и фактуру переплёта.',
  },
  {
    num: '03',
    title: 'Свет и окружение',
    body: 'Подбирайте студийное или контрастное освещение и любой цвет фона для сцены.',
  },
  {
    num: '04',
    title: 'Чтение и схемы в 3D',
    body: 'Плавно раскрывайте книгу в 3D, перелистывайте страницы и изучайте агрономические схемы.',
  },
];

const FRAME_MAP = {
  '3:4': { w: 290, h: 386 },
  '4:5': { w: 304, h: 380 },
  '9:16': { w: 238, h: 422 },
  '1:1': { w: 342, h: 342 },
  '4:3': { w: 392, h: 294 },
  '16:9': { w: 424, h: 238 },
};

const ASPECT_SCALE_MAP = {
  '16:9': 0.36,
  '4:3': 0.44,
  '1:1': 0.49,
  '4:5': 0.52,
  '3:4': 0.54,
  '9:16': 0.56,
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function chapterVisibility(p, start, fadeInEnd, fadeOutStart, end) {
  if (p < start || p > end) return 0;
  if (p < fadeInEnd) return smoothstep(start, fadeInEnd, p);
  if (p > fadeOutStart) return 1 - smoothstep(fadeOutStart, end, p);
  return 1;
}

function buildDissolveSpansHtml(text, reverse = false) {
  const chars = Array.from(text);
  const len = Math.max(1, chars.length);
  return chars
    .map((ch, idx) => {
      const order = reverse ? (len - 1 - idx) / len : idx / len;
      const start = order * 0.55;
      const disp = ch === ' ' ? 'inline' : 'inline-block';
      return `<span class="js-dissolve-char" data-start="${start}" style="display:${disp}">${ch === ' ' ? '&nbsp;' : ch}</span>`;
    })
    .join('');
}

export function mountLandingPage(rootContainer, { onOpenStudio }) {
  const landingCategories = LANDING_CATEGORY_IDS.map(
    (id) => MOTION_PRESETS.find((p) => p.id === id) ?? MOTION_PRESETS[0]
  );

  let storyP = 0;
  let selectedBgIdx = null;
  let selectedDistortIdx = null;
  let previewAspect = '3:4';
  let previewRes = '4K';

  const storyState = {
    progress: 0,
    preset: 'reveal',
    stageOffsetX: 0,
    stageOffsetY: -0.25,
    stageScale: 1.0,
    groupRotX: 0.08,
    groupRotY: 0,
    groupRotZ: 0,
    openAngleDeg: 18,
    bend: 0,
    twist: 0,
    warp: 0,
    bgHex: '#F6F4EF',
    isometricWall: false,
    wallScrollShift: 0,
    soloFocus: false,
  };

  rootContainer.innerHTML = `
    <div class="min-h-screen" style="background-color: #F6F4EF; color: #181C17;">
      <!-- Floating 3-Zone Top Navigation Bar -->
      <div class="fixed top-4 inset-x-0 z-50 px-4 sm:px-8 pointer-events-none">
        <header class="pointer-events-auto max-w-[1320px] mx-auto h-14 px-4 sm:px-5 rounded-full shadow-[0_2px_18px_rgba(24,28,23,0.06)] flex items-center justify-between gap-6 border" style="background-color: rgba(252, 250, 245, 0.92); backdrop-filter: blur(12px); border-color: rgba(24, 28, 23, 0.09);">
          <button type="button" data-scroll="0" class="flex items-center gap-2.5 text-[16px] font-bold tracking-[-0.03em] whitespace-nowrap shrink-0 cursor-pointer" style="color: #181C17;">
            ${folioLogoMarkHtml('w-6 h-6')}
            <span>фолио</span>
            <span class="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full" style="color: #1F5E3B; background-color: rgba(31, 94, 59, 0.09);">ОАК</span>
          </button>

          <nav aria-label="Разделы сайта" class="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#1D1D1F]/75">
            <button type="button" data-scroll="0.35" class="hover:text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer">Библиотека</button>
            <button type="button" data-scroll="0.62" class="hover:text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer">Редактор</button>
            <button type="button" data-scroll="0.82" class="hover:text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer">Пластика</button>
            <button type="button" data-scroll="0.95" class="hover:text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer">Форматы</button>
            <button type="button" data-open-studio="grid" class="hover:text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer">Студия</button>
          </nav>

          <button type="button" data-open-studio="flip" class="oak-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            <span>Открыть и читать</span>
            ${iconSvg('arrowRight', 'w-3.5 h-3.5')}
          </button>
        </header>
      </div>

      <main id="top">
        <div class="relative h-[780vh] js-story-runway" data-testid="landing-scroll-story">
          <div class="sticky top-0 h-screen w-full overflow-hidden">
            <div class="absolute inset-0 z-0 pointer-events-none">
              <div data-testid="landing-story-3d-stage" class="w-full h-full pointer-events-none select-none js-story-3d-mount"></div>
            </div>

            <!-- Scroll chapter progress rail -->
            <div aria-hidden="true" class="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 z-30 flex-col gap-1.5 pointer-events-none js-progress-rail">
              ${[0.0, 0.22, 0.44, 0.68, 0.83, 0.95]
                .map(
                  (cp, i) =>
                    `<span data-cp="${cp}" data-idx="${i}" class="js-rail-dot block w-1 rounded-full transition-all duration-300 h-1.5 bg-black/18"></span>`
                )
                .join('')}
            </div>

            <!-- CHAPTER 1: HERO -->
            <section class="js-chap-hero absolute inset-0 z-10 pt-24 pb-10 px-5 sm:px-10 lg:px-14 flex flex-col justify-between">
              <div class="max-w-[1380px] w-full mx-auto">
                <div class="mb-3">
                  <span class="oak-eyebrow-pill">ГАОУСПО «ОАК» · 3D-БИБЛИОТЕКА УЧЕБНЫХ ИЗДАНИЙ</span>
                </div>
                <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pt-1">
                  <h1 class="text-[clamp(2.9rem,6.4vw,6rem)] font-semibold tracking-[-0.045em] leading-[0.93]" style="color: #181C17;">
                    <span class="block js-dissolve-group" data-mult="1">${buildDissolveSpansHtml('Учебники')}</span>
                    <span class="block js-dissolve-group" data-mult="1.12">${buildDissolveSpansHtml('колледжа')}</span>
                  </h1>

                  <div class="text-[clamp(2.9rem,6.4vw,6rem)] font-semibold tracking-[-0.045em] leading-[0.95] lg:text-right" style="color: #181C17;">
                    <div class="js-dissolve-group" data-mult="1">${buildDissolveSpansHtml('в живом', true)}</div>
                    <div class="js-hero-ticker-wrap inline-flex items-center gap-1 sm:gap-2 leading-[1.28]" style="color: #1F5E3B;">
                      <span aria-hidden="true" style="color: #181C17;">(</span>
                      <span class="inline-block overflow-hidden h-[1.28em] [clip-path:inset(0)] align-middle font-editorial italic">
                        <span class="flex flex-col animate-word-ticker will-change-transform">
                          <span class="h-[1.28em] leading-[1.28em] flex items-center justify-center shrink-0">объёме</span>
                          <span class="h-[1.28em] leading-[1.28em] flex items-center justify-center shrink-0">схемах</span>
                          <span class="h-[1.28em] leading-[1.28em] flex items-center justify-center shrink-0">ритме</span>
                          <span aria-hidden="true" class="h-[1.28em] leading-[1.28em] flex items-center justify-center shrink-0 select-none">объёме</span>
                        </span>
                      </span>
                      <span aria-hidden="true" style="color: #181C17;">)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="js-hero-bottom max-w-[1380px] w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
                <div class="md:col-span-3 hidden md:flex items-center gap-2 text-[12px] text-[#6E6E73]">
                  <span>Листайте вниз ↓</span>
                </div>
                <div class="md:col-span-4">
                  <p class="text-[15px] sm:text-[16px] font-medium leading-[1.4] max-w-[34ch]" style="color: #181C17;">
                    Интерактивная 3D-библиотека аграрного колледжа: открывайте книги, читайте лекции и изучайте схемы прямо в браузере.
                  </p>
                </div>
                <div class="md:col-span-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                  <div class="space-y-1">
                    <p class="text-[14px] leading-[1.4] text-[#6E6E73] max-w-[28ch]">
                      Агрономия, агротехника, ветеринария и теплицы 4.0.
                    </p>
                    <p class="text-[12px] font-semibold" style="color: #1F5E3B;">ГАОУСПО «ОАК» · ФГОС СПО</p>
                  </div>
                  <button type="button" data-open-flip="1" class="oak-btn-primary inline-flex items-center justify-center gap-2.5 px-6 py-3 text-[14px] font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-end shadow-sm">
                    <span>Открыть книги в 3D</span>
                    ${iconSvg('arrowRight', 'w-4 h-4')}
                  </button>
                </div>
              </div>
            </section>

            <!-- CHAPTER 2: PRESET SHOWCASE -->
            <section class="js-chap-good absolute inset-0 z-10 px-5 sm:px-10 lg:px-14 pb-10 lg:pb-0 flex items-end lg:items-center hidden">
              <div aria-hidden="true" class="lg:hidden absolute inset-x-0 bottom-0 h-[56%] pointer-events-none" style="background: linear-gradient(to top, #F6F4EF 62%, transparent 100%);"></div>
              <div aria-hidden="true" class="hidden lg:block absolute inset-y-0 right-0 w-[56%] pointer-events-none" style="background: linear-gradient(to right, transparent 0%, #F6F4EF 24%, #F6F4EF 100%);"></div>
              <div class="relative z-10 max-w-[1380px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12">
                <div class="hidden lg:block lg:col-span-6"></div>
                <div class="lg:col-span-6 lg:pl-14">
                  <span class="oak-eyebrow-pill mb-4">Предметная коллекция ОАК</span>
                  <h2 class="text-[clamp(2.8rem,5.6vw,5.1rem)] font-semibold tracking-[-0.045em] leading-[0.94] max-w-[11ch]" style="color: #181C17;">
                    Аграрные 3D-издания
                  </h2>
                  <div class="mt-9 grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-[520px]">
                    <p class="text-[15px] font-medium leading-[1.45]" style="color: #181C17;">
                      Пособия по севообороту, сельхозмашинам, ботанике, ветеринарии и гидропонике в объёмной подаче.
                    </p>
                    <p class="text-[15px] leading-[1.45] text-[#6E6E73] sm:mt-8">
                      Откройте любую книгу, перелистывайте развороты с плавной анимацией и разбирайте наглядные схемы.
                    </p>
                  </div>
                  <div class="mt-9">
                    <button type="button" data-open-studio="mosaic" class="oak-btn-primary inline-flex items-center gap-2.5 px-6 py-3 text-[14px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer">
                      <span>Открыть библиотеку</span>
                      ${iconSvg('arrowRight', 'w-4 h-4')}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <!-- CHAPTER 3: PRESET CATEGORIES + RULER -->
            <section id="library" class="js-chap-cats absolute inset-0 z-10 pt-20 pb-8 lg:pt-24 lg:pb-10 px-5 sm:px-10 lg:px-14 flex items-end lg:items-center hidden">
              <div aria-hidden="true" class="lg:hidden absolute inset-x-0 bottom-0 h-[62%] pointer-events-none" style="background: linear-gradient(to top, #F6F4EF 72%, transparent 100%);"></div>
              <div class="relative z-10 max-w-[1380px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-8">
                <div class="lg:col-span-6 flex items-stretch gap-5 sm:gap-8">
                  <div aria-hidden="true" class="hidden sm:flex flex-col justify-between py-2 w-4 shrink-0 js-cat-ruler">
                    ${Array.from({ length: 48 })
                      .map(() => `<span class="js-cat-tick block h-[1px] transition-all duration-150"></span>`)
                      .join('')}
                  </div>
                  <div class="flex flex-col items-start gap-0.5">
                    <span class="text-[12px] font-medium text-[#6E6E73] mb-1 lg:mb-2">Сценарии движения</span>
                    ${landingCategories
                      .map(
                        (preset, idx) => `
                      <button type="button" data-cat-idx="${idx}" class="js-cat-btn inline-flex items-center gap-2 lg:gap-3 text-left text-[clamp(1.55rem,4.7vw,4.35rem)] font-semibold tracking-[-0.04em] leading-[1.03] transition-all duration-200 cursor-pointer text-[#1D1D1F]/22">
                        <span aria-hidden="true" class="js-cat-arrow text-[0.82em] font-normal hidden">→</span>
                        <span>${preset.name}</span>
                      </button>`
                      )
                      .join('')}
                  </div>
                </div>
                <div class="lg:col-span-6 self-end flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-2 lg:pt-[56vh]">
                  <div>
                    <div class="text-[13px] font-semibold text-[#1D1D1F]">
                      <span class="js-cat-title">${landingCategories[0].name}</span>
                      <span class="font-normal text-[#6E6E73] js-cat-count"> · ${formatVariationCount(landingCategories[0].variationCount)}</span>
                    </div>
                    <p class="mt-1 text-[13.5px] text-[#6E6E73] max-w-[38ch] js-cat-desc">${landingCategories[0].description}</p>
                  </div>
                  <button type="button" class="js-cat-cta inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-semibold text-white bg-[#1D1D1F] hover:bg-[#323236] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-end">
                    <span>Настроить сцену</span>
                    ${iconSvg('arrowRight', 'w-3.5 h-3.5')}
                  </button>
                </div>
              </div>
            </section>

            <!-- CHAPTER 4: MAKE IT YOUR OWN IN THE EDITOR -->
            <section id="how-it-works" class="js-chap-editor absolute inset-0 z-10 pt-20 pb-8 lg:pt-24 lg:pb-10 px-5 sm:px-10 lg:px-14 flex items-end lg:items-center transition-colors duration-300 text-[#1D1D1F] hidden">
              <div aria-hidden="true" class="js-editor-mobile-grad lg:hidden absolute inset-x-0 bottom-0 h-[62%] pointer-events-none transition-colors duration-300"></div>
              <div class="relative z-10 max-w-[1380px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
                <div class="hidden lg:block lg:col-span-6"></div>
                <div class="lg:col-span-6 flex items-stretch gap-6 sm:gap-8">
                  <div aria-hidden="true" class="hidden sm:flex flex-col justify-between py-2 w-4 shrink-0 js-ed-ruler">
                    ${Array.from({ length: 42 })
                      .map(() => `<span class="js-ed-tick block h-[1px] transition-all duration-150"></span>`)
                      .join('')}
                  </div>
                  <div class="space-y-3.5 lg:space-y-6 max-w-[440px]">
                    <div class="js-ed-kicker text-[12px] font-medium uppercase tracking-[0.06em] text-[#6E6E73]">
                      Детальная настройка в студии
                    </div>
                    ${EDITOR_STEPS.map(
                      (step, idx) => `
                      <div data-ed-step="${idx}" class="js-ed-step transition-all duration-300 cursor-pointer opacity-50">
                        <span class="js-ed-badge inline-block font-mono-tabular text-[11px] px-2.5 py-0.5 rounded-full border mb-1.5 border-black/20 text-[#1D1D1F]">
                          ${step.num}
                        </span>
                        <h3 class="text-[clamp(1.6rem,3vw,2.5rem)] font-semibold tracking-[-0.035em] leading-[1.02]">
                          ${step.title}
                        </h3>
                        <p class="js-ed-body mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
                          ${step.body}
                        </p>
                        ${
                          idx === 2
                            ? `<div class="mt-3.5 flex items-center gap-2.5">
                                ${EDITOR_BG_SWATCHES.map(
                                  (sw, sIdx) => `
                                  <button type="button" data-bg-swatch="${sIdx}" aria-label="Фон: ${sw.label}"
                                    class="js-bg-swatch w-8 h-8 rounded-full border-2 transition-transform cursor-pointer border-black/15 hover:scale-105"
                                    style="background-color: ${sw.hex}"></button>`
                                ).join('')}
                              </div>`
                            : ''
                        }
                      </div>`
                    ).join('')}
                  </div>
                </div>
              </div>
            </section>

            <!-- CHAPTER 5: DEFORMATION / PLASTICS -->
            <section class="js-chap-distort absolute inset-0 z-10 pt-24 pb-12 px-5 sm:px-10 lg:px-14 flex flex-col justify-between items-center text-center hidden">
              <div class="max-w-[780px] pt-2">
                <h2 class="text-[clamp(2.8rem,5.8vw,5.2rem)] font-semibold tracking-[-0.045em] leading-[0.94] text-[#1D1D1F]">
                  Пластика формы
                </h2>
                <p class="mt-3 text-[15px] text-[#6E6E73]">
                  Плавный изгиб, скручивание и волна — настройка геометрии в реальном времени
                </p>
              </div>
              <div class="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-white/95 border border-black/[0.08] shadow-[0_6px_28px_rgba(0,0,0,0.06)]">
                ${DISTORTION_MODES.map(
                  (m, idx) => `
                  <button type="button" data-distort-idx="${idx}" class="js-distort-btn px-4 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer text-[#6E6E73] hover:text-[#1D1D1F]">
                    ${m.label}
                  </button>`
                ).join('')}
              </div>
            </section>

            <!-- CHAPTER 6: MAKE IT ONCE -> SEND IT OUT -->
            <section id="formats" class="js-chap-export absolute inset-0 z-10 pt-20 pb-8 lg:pt-24 lg:pb-10 px-5 sm:px-10 lg:px-14 flex items-end lg:items-center hidden">
              <div aria-hidden="true" class="lg:hidden absolute inset-x-0 bottom-0 h-[56%] pointer-events-none" style="background: linear-gradient(to top, #F6F4EF 68%, transparent 100%);"></div>
              <div class="relative z-10 max-w-[1380px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div class="lg:col-span-6">
                  <h2 class="text-[clamp(2.3rem,5.2vw,4.8rem)] font-semibold tracking-[-0.045em] leading-[0.95] text-[#1D1D1F]">
                    Настройте один раз.<br />
                    <span class="inline-flex items-baseline gap-3">
                      <span aria-hidden="true">→</span>
                      <span>Покажите</span>
                      <span class="text-[#1D1D1F]/40">везде</span>
                    </span>
                  </h2>
                  <div class="mt-6 lg:mt-9 flex flex-wrap items-center gap-3">
                    <div class="inline-flex items-center p-1 bg-white rounded-full border border-black/[0.08] shadow-xs" role="group" aria-label="Соотношение сторон">
                      ${ASPECT_RATIOS.map(
                        (ar) => `
                        <button type="button" data-aspect="${ar.id}" class="js-exp-aspect px-3 py-1.5 text-[12px] font-mono-tabular rounded-full transition-colors cursor-pointer ${
                          ar.id === '3:4' ? 'bg-[#1D1D1F] text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }">${ar.id}</button>`
                      ).join('')}
                    </div>
                  </div>
                  <div class="mt-3 flex flex-wrap items-center gap-3">
                    <div class="inline-flex items-center p-1 bg-white rounded-full border border-black/[0.08] shadow-xs" role="group" aria-label="Разрешение">
                      ${RESOLUTIONS.map(
                        (res) => `
                        <button type="button" data-res="${res}" class="js-exp-res px-3 py-1.5 text-[12px] font-mono-tabular rounded-full transition-colors cursor-pointer ${
                          res === '4K' ? 'bg-[#6E6E73] text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }">${res}</button>`
                      ).join('')}
                    </div>
                    <span class="text-[13px] font-mono-tabular text-[#6E6E73]">PNG · JSON</span>
                  </div>
                  <p class="mt-5 lg:mt-7 text-[14.5px] lg:text-[15px] leading-[1.5] text-[#6E6E73] max-w-[42ch]">
                    Точные пропорции для портфолио, карточек книжных серий, каталогов и презентаций — экспорт прямо из студии.
                  </p>
                  <div class="mt-5 lg:hidden">
                    <button type="button" class="js-exp-open inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-[13px] font-semibold hover:bg-black transition-colors cursor-pointer">
                      <span class="js-exp-open-label">Открыть 3:4 в студии</span>
                      ${iconSvg('arrowRight', 'w-3.5 h-3.5')}
                    </button>
                  </div>
                </div>

                <div class="lg:col-span-6 hidden lg:flex flex-col items-center justify-center gap-4">
                  <div class="js-exp-frame rounded-[24px] border-2 border-dashed border-[#1D1D1F]/35 p-4 flex flex-col justify-between transition-all duration-300" style="width: 290px; height: 386px;">
                    <div class="flex items-center justify-between text-[11px] font-mono-tabular text-[#1D1D1F]/75 bg-white/90 px-2.5 py-1 rounded-full self-start border border-black/[0.06]">
                      <span class="js-exp-badge">3:4 · 4K</span>
                    </div>
                  </div>
                  <button type="button" class="js-exp-open inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-[12px] font-semibold hover:bg-black transition-colors cursor-pointer">
                    <span class="js-exp-open-label">Открыть 3:4 в студии</span>
                    ${iconSvg('arrowRight', 'w-3.5 h-3.5')}
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>

        <!-- CLOSING CTA -->
        <section class="relative z-20 border-t border-black/[0.08] py-24 lg:py-32 px-5 sm:px-10 lg:px-14 bg-white">
          <div class="max-w-[1380px] mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-10">
            <div>
              <h2 class="text-[clamp(2.5rem,5.2vw,4.75rem)] font-semibold tracking-[-0.045em] leading-[0.96] text-[#1D1D1F] [text-wrap:balance] max-w-[14ch]">
                Откройте учебник в 3D и изучите схемы
              </h2>
              <p class="mt-5 text-[15px] text-[#6E6E73]">
                Учебные пособия и практикумы ГАОУСПО «ОАК» с живым перелистыванием прямо в браузере.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-3 shrink-0">
              <button type="button" data-open-flip="1" class="oak-btn-primary inline-flex items-center gap-2.5 px-7 py-3.5 text-[14px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer">
                <span>Открыть и читать</span>
                ${iconSvg('arrowRight', 'w-4 h-4')}
              </button>
              <button type="button" data-open-studio="grid" class="inline-flex items-center gap-2.5 px-7 py-3.5 text-[14px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer border border-black/[0.1]" style="color: #181C17; background-color: #F6F4EF;">
                <span>Вся коллекция</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <!-- QUIET EDITORIAL FOOTER -->
      <footer class="relative z-20 border-t border-black/[0.08] pt-14 pb-8 px-5 sm:px-10 lg:px-14" style="background-color: #F6F4EF;">
        <div class="max-w-[1380px] mx-auto">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-8 pb-12">
            <div>
              <p class="text-[18px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">Учебные 3D-издания аграрного колледжа</p>
              <p class="mt-1 text-[14px] text-[#6E6E73]">Интерактивные книги, лекции и схемы ГАОУСПО «ОАК»</p>
            </div>
            <div class="flex flex-wrap items-center gap-x-7 gap-y-2 text-[14px] text-[#6E6E73]">
              <button type="button" data-scroll="0.35" class="hover:text-[#1D1D1F] transition-colors cursor-pointer">Библиотека</button>
              <button type="button" data-scroll="0.62" class="hover:text-[#1D1D1F] transition-colors cursor-pointer">Редактор</button>
              <button type="button" data-scroll="0.95" class="hover:text-[#1D1D1F] transition-colors cursor-pointer">Форматы</button>
              <button type="button" data-open-studio="grid" class="font-semibold text-[#1D1D1F] hover:underline cursor-pointer">Студия →</button>
            </div>
          </div>
          <div aria-hidden="true" class="text-[clamp(4.2rem,14.5vw,13.5rem)] font-bold tracking-[-0.055em] leading-[1.04] text-[#1D1D1F] select-none pb-2 mb-3">
            фолио
          </div>
          <div class="pt-5 border-t border-black/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12px] text-[#6E6E73]">
            <span>© 2026 Фолио · ГАОУСПО «ОАК»</span>
            <span>3D-книги и схемы аграрного колледжа</span>
          </div>
        </div>
      </footer>
    </div>
  `;

  const storyRunwayEl = rootContainer.querySelector('.js-story-runway');
  const stageMountEl = rootContainer.querySelector('.js-story-3d-mount');
  const stage3d = mountScrollStoryStage3D(stageMountEl, storyState);

  const railDots = Array.from(rootContainer.querySelectorAll('.js-rail-dot'));
  const chapHero = rootContainer.querySelector('.js-chap-hero');
  const dissolveGroups = Array.from(rootContainer.querySelectorAll('.js-dissolve-group')).map((g) => ({
    mult: parseFloat(g.dataset.mult || '1'),
    chars: Array.from(g.querySelectorAll('.js-dissolve-char')).map((el) => ({
      el,
      start: parseFloat(el.dataset.start || '0'),
    })),
  }));
  const heroTickerWrap = rootContainer.querySelector('.js-hero-ticker-wrap');
  const heroBottom = rootContainer.querySelector('.js-hero-bottom');

  const chapGood = rootContainer.querySelector('.js-chap-good');
  const chapCats = rootContainer.querySelector('.js-chap-cats');
  const catTicks = Array.from(rootContainer.querySelectorAll('.js-cat-tick'));
  const catBtns = Array.from(rootContainer.querySelectorAll('.js-cat-btn'));
  const catTitleEl = rootContainer.querySelector('.js-cat-title');
  const catCountEl = rootContainer.querySelector('.js-cat-count');
  const catDescEl = rootContainer.querySelector('.js-cat-desc');
  const catCtaBtn = rootContainer.querySelector('.js-cat-cta');

  const chapEditor = rootContainer.querySelector('.js-chap-editor');
  const editorMobileGrad = rootContainer.querySelector('.js-editor-mobile-grad');
  const edTicks = Array.from(rootContainer.querySelectorAll('.js-ed-tick'));
  const edKicker = rootContainer.querySelector('.js-ed-kicker');
  const edSteps = Array.from(rootContainer.querySelectorAll('.js-ed-step'));
  const bgSwatches = Array.from(rootContainer.querySelectorAll('.js-bg-swatch'));

  const chapDistort = rootContainer.querySelector('.js-chap-distort');
  const distortBtns = Array.from(rootContainer.querySelectorAll('.js-distort-btn'));

  const chapExport = rootContainer.querySelector('.js-chap-export');
  const expAspectBtns = Array.from(rootContainer.querySelectorAll('.js-exp-aspect'));
  const expResBtns = Array.from(rootContainer.querySelectorAll('.js-exp-res'));
  const expFrame = rootContainer.querySelector('.js-exp-frame');
  const expBadge = rootContainer.querySelector('.js-exp-badge');
  const expOpenLabels = Array.from(rootContainer.querySelectorAll('.js-exp-open-label'));
  const expOpenBtns = Array.from(rootContainer.querySelectorAll('.js-exp-open'));

  let activeCatPresetId = landingCategories[0].id;

  function computeAndPushStoryState(p) {
    storyState.progress = p;

    if (p < 0.14) {
      const local = clamp01(p / 0.14);
      const fly = smoothstep(0.25, 1.0, local);
      storyState.preset = 'reveal';
      storyState.isometricWall = false;
      storyState.soloFocus = false;
      storyState.stageOffsetX = -3.55 * fly;
      storyState.stageOffsetY = -0.32 * (1 - fly);
      storyState.stageScale = 1.0 - fly * 0.2;
      storyState.groupRotX = 0.06 - fly * 0.22;
      storyState.groupRotY = fly * 0.32;
      storyState.groupRotZ = -fly * 0.28;
      storyState.openAngleDeg = 18 * (1 - fly);
      storyState.bend = 0;
      storyState.twist = 0;
      storyState.warp = 0;
      storyState.bgHex = '#F6F4EF';
      return;
    }

    if (p < 0.30) {
      const local = clamp01((p - 0.14) / 0.16);
      const exitRight = smoothstep(0.82, 1.0, local);
      storyState.preset = 'mosaic';
      storyState.isometricWall = exitRight < 0.5;
      storyState.soloFocus = false;
      storyState.wallScrollShift = local * 2.4;
      storyState.stageOffsetX = -3.55 + exitRight * 6.4;
      storyState.stageOffsetY = exitRight * 0.52;
      storyState.stageScale = 0.78 - exitRight * 0.14;
      storyState.groupRotX = 0;
      storyState.groupRotY = 0;
      storyState.groupRotZ = 0;
      storyState.openAngleDeg = 0;
      storyState.bend = 0;
      storyState.twist = 0;
      storyState.warp = 0;
      storyState.bgHex = '#F6F4EF';
      return;
    }

    if (p < 0.58) {
      const local = clamp01((p - 0.30) / 0.28);
      const catIdx = Math.min(landingCategories.length - 1, Math.floor(local * landingCategories.length));
      const presetId = landingCategories[catIdx].id;
      const exitLeft = smoothstep(0.92, 1.0, local);
      storyState.preset = presetId;
      storyState.isometricWall = false;
      storyState.soloFocus = presetId === 'flip';
      storyState.stageOffsetX = 2.85 - exitLeft * 5.75;
      storyState.stageOffsetY = 0.42 * (1 - exitLeft);
      storyState.stageScale =
        presetId === 'flip'
          ? 0.86
          : presetId === 'grid' || presetId === 'field' || presetId === 'roll'
            ? 0.62
            : 0.66;
      storyState.groupRotX = 0.06;
      storyState.groupRotY = -0.18;
      storyState.groupRotZ = 0;
      storyState.openAngleDeg = presetId === 'flip' ? 112 : 0;
      storyState.bend = 0;
      storyState.twist = 0;
      storyState.warp = 0;
      storyState.bgHex = '#F6F4EF';
      return;
    }

    if (p < 0.78) {
      const local = clamp01((p - 0.58) / 0.20);
      const stepIdx = Math.min(3, Math.floor(local * 4));
      const exitCenter = smoothstep(0.9, 1.0, local);
      storyState.preset = stepIdx === 3 ? 'flip' : stepIdx === 1 ? 'reveal' : 'deck';
      storyState.isometricWall = false;
      storyState.soloFocus = stepIdx === 3;
      storyState.stageOffsetX = -2.9 * (1 - exitCenter);
      storyState.stageOffsetY = 0.04;
      storyState.stageScale = stepIdx === 3 ? 0.84 : 0.72;
      storyState.groupRotX = 0.08;
      storyState.groupRotY = 0.2 * (1 - exitCenter);
      storyState.groupRotZ = 0;
      storyState.openAngleDeg = stepIdx === 3 ? 118 : stepIdx === 0 ? 18 : 0;
      storyState.bend = 0;
      storyState.twist = 0;
      storyState.warp = 0;

      if (selectedBgIdx !== null) {
        storyState.bgHex = EDITOR_BG_SWATCHES[selectedBgIdx].hex;
      } else if (stepIdx === 2) {
        const swatchCycle = Math.min(
          EDITOR_BG_SWATCHES.length - 1,
          Math.floor(((local - 0.5) / 0.25) * EDITOR_BG_SWATCHES.length)
        );
        storyState.bgHex = EDITOR_BG_SWATCHES[Math.max(0, swatchCycle)].hex;
      } else {
        storyState.bgHex = '#F6F4EF';
      }
      return;
    }

    if (p < 0.89) {
      const local = clamp01((p - 0.78) / 0.11);
      const modeIdx =
        selectedDistortIdx !== null
          ? selectedDistortIdx
          : Math.min(DISTORTION_MODES.length - 1, Math.floor(local * DISTORTION_MODES.length));
      const mode = DISTORTION_MODES[modeIdx];
      const exitRight = smoothstep(0.85, 1.0, local);
      storyState.preset = 'marquee';
      storyState.isometricWall = false;
      storyState.soloFocus = false;
      storyState.stageOffsetX = exitRight * 2.48;
      storyState.stageOffsetY = 0.04;
      storyState.stageScale = 0.84 - exitRight * 0.34;
      storyState.groupRotX = 0.1;
      storyState.groupRotY = 0;
      storyState.groupRotZ = 0;
      storyState.openAngleDeg = 0;
      storyState.bend = mode.bend;
      storyState.twist = mode.twist;
      storyState.warp = mode.warp;
      storyState.bgHex = '#F6F4EF';
      return;
    }

    storyState.preset = 'stack';
    storyState.isometricWall = false;
    storyState.soloFocus = false;
    storyState.stageOffsetX = 2.42;
    storyState.stageOffsetY = 0.14;
    storyState.stageScale = ASPECT_SCALE_MAP[previewAspect] ?? 0.5;
    storyState.groupRotX = 0.1;
    storyState.groupRotY = -0.22;
    storyState.groupRotZ = 0;
    storyState.openAngleDeg = 12;
    storyState.bend = 0;
    storyState.twist = 0;
    storyState.warp = 0;
    storyState.bgHex = '#F6F4EF';
  }

  function updateUI() {
    const p = storyP;
    const heroDissolve = smoothstep(0.015, 0.115, p);
    const heroVis = 1 - smoothstep(0.09, 0.145, p);
    const goodPartVis = chapterVisibility(p, 0.145, 0.185, 0.265, 0.305);
    const categoriesVis = chapterVisibility(p, 0.30, 0.33, 0.55, 0.585);
    const editorVis = chapterVisibility(p, 0.58, 0.61, 0.75, 0.785);
    const distortVis = chapterVisibility(p, 0.78, 0.805, 0.865, 0.895);
    const exportVis = chapterVisibility(p, 0.89, 0.915, 0.999, 1.05);

    const catLocal = clamp01((p - 0.30) / 0.28);
    const activeCatIdx = Math.min(landingCategories.length - 1, Math.floor(catLocal * landingCategories.length));
    const activeCatMeta = landingCategories[activeCatIdx] ?? landingCategories[0];
    activeCatPresetId = activeCatMeta.id;

    const editorLocal = clamp01((p - 0.58) / 0.20);
    const activeEditorStep = Math.min(3, Math.floor(editorLocal * 4));

    const distortLocal = clamp01((p - 0.78) / 0.11);
    const activeDistortIdx =
      selectedDistortIdx !== null
        ? selectedDistortIdx
        : Math.min(DISTORTION_MODES.length - 1, Math.floor(distortLocal * DISTORTION_MODES.length));

    let currentBgHex = '#F6F4EF';
    if (p >= 0.58 && p < 0.78) {
      if (selectedBgIdx !== null) {
        currentBgHex = EDITOR_BG_SWATCHES[selectedBgIdx].hex;
      } else if (activeEditorStep === 2) {
        const swatchCycle = Math.min(
          EDITOR_BG_SWATCHES.length - 1,
          Math.floor(((editorLocal - 0.5) / 0.25) * EDITOR_BG_SWATCHES.length)
        );
        currentBgHex = EDITOR_BG_SWATCHES[Math.max(0, swatchCycle)].hex;
      }
    }

    const isDarkStoryBg =
      editorVis > 0.25 &&
      (currentBgHex === '#141418' || currentBgHex === '#1F5E3B' || currentBgHex === '#8F2D22');

    // Progress rail
    railDots.forEach((dot) => {
      const cp = parseFloat(dot.dataset.cp || '0');
      const isNear = Math.abs(p - cp) < 0.11;
      dot.className = `js-rail-dot block w-1 rounded-full transition-all duration-300 ${
        isNear
          ? isDarkStoryBg
            ? 'h-5 bg-white'
            : 'h-5 bg-[#1D1D1F]'
          : isDarkStoryBg
            ? 'h-1.5 bg-white/30'
            : 'h-1.5 bg-black/18'
      }`;
    });

    // Hero
    if (heroVis > 0.01) {
      chapHero.classList.remove('hidden');
      chapHero.style.opacity = String(heroVis);
      chapHero.style.pointerEvents = heroVis > 0.4 ? 'auto' : 'none';
      for (const group of dissolveGroups) {
        const dp = clamp01(heroDissolve * group.mult);
        for (const ch of group.chars) {
          const fade = 1 - smoothstep(ch.start, ch.start + 0.45, dp);
          ch.el.style.opacity = String(fade);
          ch.el.style.transform = `translate3d(0, ${(1 - fade) * -10}px, 0)`;
        }
      }
      heroTickerWrap.style.opacity = String(1 - smoothstep(0.15, 0.85, heroDissolve));
      heroBottom.style.opacity = String(1 - smoothstep(0.0, 0.55, heroDissolve));
      heroBottom.style.transform = `translate3d(0, ${heroDissolve * 24}px, 0)`;
    } else {
      chapHero.classList.add('hidden');
    }

    // Chapter 2: Good Part
    if (goodPartVis > 0.01) {
      chapGood.classList.remove('hidden');
      chapGood.style.opacity = String(goodPartVis);
      chapGood.style.pointerEvents = goodPartVis > 0.4 ? 'auto' : 'none';
      chapGood.style.transform = `translate3d(0, ${(1 - goodPartVis) * 28}px, 0)`;
    } else {
      chapGood.classList.add('hidden');
    }

    // Chapter 3: Categories
    if (categoriesVis > 0.01) {
      chapCats.classList.remove('hidden');
      chapCats.style.opacity = String(categoriesVis);
      chapCats.style.pointerEvents = categoriesVis > 0.4 ? 'auto' : 'none';

      const targetTick = Math.round(catLocal * 47);
      catTicks.forEach((tick, i) => {
        const dist = Math.abs(i - targetTick);
        const isNear = dist <= 4;
        tick.style.width = dist === 0 ? '16px' : isNear ? `${13 - dist}px` : '6px';
        tick.style.backgroundColor =
          dist === 0 ? '#1D1D1F' : isNear ? 'rgba(29,29,31,0.52)' : 'rgba(29,29,31,0.16)';
      });

      catBtns.forEach((btn, idx) => {
        const isActive = idx === activeCatIdx;
        const dist = Math.abs(idx - activeCatIdx);
        const arrow = btn.querySelector('.js-cat-arrow');
        btn.classList.remove(
          'text-[#1D1D1F]',
          'translate-x-1',
          'text-[#1D1D1F]/42',
          'hover:text-[#1D1D1F]/70',
          'text-[#1D1D1F]/22',
          'hover:text-[#1D1D1F]/55'
        );
        if (isActive) {
          btn.classList.add('text-[#1D1D1F]', 'translate-x-1');
          arrow.classList.remove('hidden');
        } else if (dist === 1) {
          btn.classList.add('text-[#1D1D1F]/42', 'hover:text-[#1D1D1F]/70');
          arrow.classList.add('hidden');
        } else {
          btn.classList.add('text-[#1D1D1F]/22', 'hover:text-[#1D1D1F]/55');
          arrow.classList.add('hidden');
        }
      });

      catTitleEl.textContent = activeCatMeta.name;
      catCountEl.textContent = ` · ${formatVariationCount(activeCatMeta.variationCount)}`;
      catDescEl.textContent = activeCatMeta.description;
    } else {
      chapCats.classList.add('hidden');
    }

    // Chapter 4: Editor
    if (editorVis > 0.01) {
      chapEditor.classList.remove('hidden');
      chapEditor.style.opacity = String(editorVis);
      chapEditor.style.pointerEvents = editorVis > 0.4 ? 'auto' : 'none';
      chapEditor.classList.toggle('text-white', isDarkStoryBg);
      chapEditor.classList.toggle('text-[#1D1D1F]', !isDarkStoryBg);
      editorMobileGrad.style.background = `linear-gradient(to top, ${currentBgHex} 72%, transparent 100%)`;

      const targetTick = Math.round(editorLocal * 41);
      edTicks.forEach((tick, i) => {
        const dist = Math.abs(i - targetTick);
        const isNear = dist <= 4;
        tick.style.width = dist === 0 ? '16px' : isNear ? `${12 - dist}px` : '6px';
        tick.style.backgroundColor = isDarkStoryBg
          ? dist === 0
            ? '#FFFFFF'
            : isNear
              ? 'rgba(255,255,255,0.6)'
              : 'rgba(255,255,255,0.22)'
          : dist === 0
            ? '#1D1D1F'
            : isNear
              ? 'rgba(29,29,31,0.5)'
              : 'rgba(29,29,31,0.16)';
      });

      edKicker.className = `js-ed-kicker text-[12px] font-medium uppercase tracking-[0.06em] ${
        isDarkStoryBg ? 'text-white/70' : 'text-[#6E6E73]'
      }`;

      edSteps.forEach((stepEl, idx) => {
        const isActive = idx === activeEditorStep;
        stepEl.classList.toggle('opacity-100', isActive);
        stepEl.classList.toggle('scale-100', isActive);
        stepEl.classList.toggle('opacity-50', !isActive);
        stepEl.classList.toggle('hover:opacity-80', !isActive);

        const badge = stepEl.querySelector('.js-ed-badge');
        badge.className = `js-ed-badge inline-block font-mono-tabular text-[11px] px-2.5 py-0.5 rounded-full border mb-1.5 ${
          isDarkStoryBg ? 'border-white/30 text-white/90' : 'border-black/20 text-[#1D1D1F]'
        }`;

        const body = stepEl.querySelector('.js-ed-body');
        body.className = `js-ed-body mt-1.5 text-[14px] leading-[1.45] ${
          isDarkStoryBg ? 'text-white/80' : 'text-[#6E6E73]'
        }`;
      });

      bgSwatches.forEach((btn, sIdx) => {
        const isPicked = currentBgHex === EDITOR_BG_SWATCHES[sIdx].hex;
        btn.className = `js-bg-swatch w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
          isPicked
            ? isDarkStoryBg
              ? 'border-white scale-110'
              : 'border-[#1D1D1F] scale-110'
            : 'border-black/15 hover:scale-105'
        }`;
      });
    } else {
      chapEditor.classList.add('hidden');
    }

    // Chapter 5: Distort
    if (distortVis > 0.01) {
      chapDistort.classList.remove('hidden');
      chapDistort.style.opacity = String(distortVis);
      chapDistort.style.pointerEvents = distortVis > 0.4 ? 'auto' : 'none';
      distortBtns.forEach((btn, idx) => {
        const active = idx === activeDistortIdx;
        btn.className = `js-distort-btn px-4 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
          active ? 'oak-active-pill' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
        }`;
      });
    } else {
      chapDistort.classList.add('hidden');
    }

    // Chapter 6: Export
    if (exportVis > 0.01) {
      chapExport.classList.remove('hidden');
      chapExport.style.opacity = String(exportVis);
      chapExport.style.pointerEvents = exportVis > 0.4 ? 'auto' : 'none';
    } else {
      chapExport.classList.add('hidden');
    }
  }

  function updateExportControls() {
    const dims = FRAME_MAP[previewAspect] ?? FRAME_MAP['3:4'];
    expFrame.style.width = `${dims.w}px`;
    expFrame.style.height = `${dims.h}px`;
    expBadge.textContent = `${previewAspect} · ${previewRes}`;
    expOpenLabels.forEach((el) => {
      el.textContent = `Открыть ${previewAspect} в студии`;
    });
    expAspectBtns.forEach((btn) => {
      const active = btn.dataset.aspect === previewAspect;
      btn.className = `js-exp-aspect px-3 py-1.5 text-[12px] font-mono-tabular rounded-full transition-colors cursor-pointer ${
        active ? 'oak-active-pill' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
      }`;
    });
    expResBtns.forEach((btn) => {
      const active = btn.dataset.res === previewRes;
      btn.className = `js-exp-res px-3 py-1.5 text-[12px] font-mono-tabular rounded-full transition-colors cursor-pointer ${
        active ? 'bg-[#1D1D1F] text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
      }`;
    });
  }

  function syncScrollAtY(scrollY) {
    const vh = window.innerHeight || 900;
    const scrollable = Math.max(1, storyRunwayEl.offsetHeight - vh);
    const currentScrollY =
      typeof scrollY === 'number' ? scrollY : window.scrollY || 0;
    const p = clamp01((currentScrollY - storyRunwayEl.offsetTop) / scrollable);

    if (selectedBgIdx !== null && (p < 0.56 || p > 0.80)) {
      selectedBgIdx = null;
    }
    if (selectedDistortIdx !== null && (p < 0.76 || p > 0.91)) {
      selectedDistortIdx = null;
    }

    storyP = p;
    computeAndPushStoryState(p);
    updateUI();
  }

  const iceScroll = createIceScrollController({
    wheelDamping: 2.35,
    jumpDamping: 2.1,
    wheelMultiplier: 1.45,
    trackpadMultiplier: 1.2,
    onScrollUpdate: syncScrollAtY,
  });

  function scrollToStoryProgress(targetP) {
    const vh = window.innerHeight || 900;
    const scrollable = Math.max(1, storyRunwayEl.offsetHeight - vh);
    const targetY = storyRunwayEl.offsetTop + clamp01(targetP) * scrollable;
    iceScroll.scrollToY(targetY, 2.1);
  }

  // Event bindings
  rootContainer.querySelectorAll('[data-scroll]').forEach((btn) => {
    btn.addEventListener('click', () => {
      scrollToStoryProgress(parseFloat(btn.dataset.scroll || '0'));
    });
  });

  rootContainer.querySelectorAll('[data-open-studio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenStudio(btn.dataset.openStudio || 'grid');
    });
  });

  rootContainer.querySelectorAll('[data-open-flip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenStudio('flip', 'agronomy-manual');
    });
  });

  catBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const targetP = 0.30 + ((idx + 0.45) / landingCategories.length) * 0.28;
      scrollToStoryProgress(targetP);
    });
  });

  catCtaBtn.addEventListener('click', () => {
    onOpenStudio(activeCatPresetId);
  });

  edSteps.forEach((stepEl, idx) => {
    stepEl.addEventListener('click', () => {
      const targetP = 0.58 + ((idx + 0.45) / 4) * 0.20;
      scrollToStoryProgress(targetP);
    });
  });

  bgSwatches.forEach((btn, sIdx) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedBgIdx = sIdx;
      computeAndPushStoryState(storyP);
      updateUI();
    });
  });

  distortBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      selectedDistortIdx = idx;
      computeAndPushStoryState(storyP);
      updateUI();
    });
  });

  expAspectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      previewAspect = btn.dataset.aspect || '3:4';
      computeAndPushStoryState(storyP);
      updateExportControls();
    });
  });

  expResBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      previewRes = btn.dataset.res || '4K';
      updateExportControls();
    });
  });

  expOpenBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenStudio('stack', undefined, previewAspect);
    });
  });

  iceScroll.syncImmediate();
  updateExportControls();

  return {
    destroy() {
      iceScroll.destroy();
      stage3d.destroy();
    },
  };
}
