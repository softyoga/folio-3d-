import {
  ASPECT_RATIOS,
  CURATED_EDITIONS,
  DEFAULT_MEDIA_ASSETS,
  FORMAT_META,
  MOTION_PRESETS,
  PRESET_CATEGORIES,
  createDefaultStudioConfig,
  createInitialShots,
} from './editions.js';
import { computeAspectFrame } from './choreography.js';
import { folioLogoMarkHtml, presetVisualThumbHtml } from './brandMark.js';
import { iconSvg } from './icons.js';
import { mountCameraRouteWidget } from './cameraRoute.js';
import { mountBookStage3D } from './stage3d.js';
import {
  createInspectorSection,
  createPillSegmentGroup,
  createPillSlider,
  createFolioSelect,
  createStudioColorRow,
} from './studioControls.js';

const STORAGE_KEY = 'folio_saved_projects_v2';
const LEGACY_STORAGE_KEY = 'premotio_saved_projects_v2';

function loadSavedProjects() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSavedProjects(projects) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountStudioPage(
  rootContainer,
  { initialPreset = 'grid', initialEditionId, initialAspectRatio, onBackHome }
) {
  const initialEditionIdx = (() => {
    if (!initialEditionId) return 0;
    const found = CURATED_EDITIONS.findIndex((e) => e.id === initialEditionId);
    return found >= 0 ? found : 0;
  })();

  let shots = (() => {
    const base = createInitialShots(initialPreset, initialEditionIdx);
    if (initialAspectRatio && base[0]) {
      base[0] = {
        ...base[0],
        config: { ...base[0].config, aspectRatio: initialAspectRatio },
      };
    }
    return base;
  })();

  let activeShotIndex = 0;
  let historyPast = [];
  let historyFuture = [];
  let mediaLibrary = [...DEFAULT_MEDIA_ASSETS];
  let savedProjects = loadSavedProjects();

  let leftTab = 'library';
  let presetCategory = 'all';
  let presetSearch = '';
  let mediaSearch = '';
  let mobilePane = 'stage';
  let exportMenuOpen = false;
  let shortcutsOpen = false;
  let isPlaying = true;
  let toastTimer = 0;

  const openSections = {
    book: true,
    layout: true,
    motion: true,
    camera: true,
    timing: false,
    easing: false,
    distortion: false,
    scene: false,
    overlay: false,
    media: false,
  };

  function getSafeIdx() {
    return Math.min(activeShotIndex, Math.max(0, shots.length - 1));
  }

  function getConfig() {
    return (shots[getSafeIdx()] ?? shots[0]).config;
  }

  function getPresetMeta(cfg = getConfig()) {
    return MOTION_PRESETS.find((p) => p.id === cfg.preset) ?? MOTION_PRESETS[0];
  }

  function getActiveMediaUrls(cfg = getConfig()) {
    const selected = cfg.selectedMediaIds
      .map((id) => mediaLibrary.find((m) => m.id === id)?.url)
      .filter(Boolean);
    return selected.length > 0 ? selected : CURATED_EDITIONS.map((e) => e.imageUrl);
  }

  rootContainer.innerHTML = `
    <div class="h-screen w-screen overflow-hidden flex flex-col select-none" style="background-color: #F6F4EF; color: #181C17;" data-testid="studio-page">
      <!-- TOP STUDIO BAR -->
      <header class="h-[52px] shrink-0 bg-white border-b border-[#E6E6EA] px-3 flex items-center justify-between gap-2 z-30">
        <div class="flex items-center gap-2 min-w-0">
          <button type="button" class="js-back-btn w-8 h-8 rounded-full flex items-center justify-center text-[#525258] hover:bg-black/[0.05] hover:text-[#1D1D1F] transition-colors cursor-pointer shrink-0" title="На главную" aria-label="Вернуться на главную">
            ${iconSvg('arrowLeft', 'w-4 h-4')}
          </button>
          <button type="button" class="js-brand-btn flex items-center gap-2 shrink-0 cursor-pointer">
            ${folioLogoMarkHtml('w-6 h-6')}
            <span class="font-display font-bold text-[15px] tracking-[-0.03em] hidden sm:inline">фолио</span>
          </button>
          <span class="h-4 w-px bg-[#E4E4E8] hidden md:block"></span>
          <input type="text" aria-label="Название проекта" class="js-project-name hidden md:block w-[160px] xl:w-[190px] h-7 px-2 rounded-md text-[12.5px] font-medium text-[#1D1D1F] bg-transparent hover:bg-black/[0.03] focus:bg-[#F5F5F7] focus:outline-none truncate" />
        </div>

        <div class="hidden lg:flex items-center gap-2">
          <div class="js-top-aspects flex items-center gap-0.5 p-1 rounded-full bg-[#F4F4F7] border border-[#E8E8EC]">
            ${ASPECT_RATIOS.map(
              (ar) => `<button type="button" data-ar="${ar.id}" class="js-ar-btn h-6 px-2.5 rounded-full font-mono-tabular text-[11px] font-medium transition-all cursor-pointer">${ar.id}</button>`
            ).join('')}
          </div>
        </div>

        <div class="flex items-center gap-1.5 relative">
          <div class="hidden sm:flex items-center gap-0.5">
            <button type="button" class="js-undo-btn w-8 h-8 rounded-full flex items-center justify-center text-[#525258] hover:bg-black/[0.05] disabled:opacity-30 cursor-pointer" title="Отменить (Ctrl+Z)" aria-label="Отменить">
              ${iconSvg('undo2', 'w-3.5 h-3.5')}
            </button>
            <button type="button" class="js-redo-btn w-8 h-8 rounded-full flex items-center justify-center text-[#525258] hover:bg-black/[0.05] disabled:opacity-30 cursor-pointer" title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить">
              ${iconSvg('redo2', 'w-3.5 h-3.5')}
            </button>
            <button type="button" class="js-shortcuts-btn w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer text-[#525258] hover:bg-black/[0.05]" title="Горячие клавиши" aria-label="Горячие клавиши">
              ${iconSvg('command', 'w-3.5 h-3.5')}
            </button>
            <button type="button" class="js-theme-toggle-btn w-8 h-8 rounded-full flex items-center justify-center text-[#525258] hover:bg-black/[0.05] cursor-pointer" aria-label="Переключить фон сцены">
              ${iconSvg('contrast', 'w-3.5 h-3.5')}
            </button>
          </div>

          <button type="button" data-testid="save-project-btn" class="js-save-btn h-8 px-3 rounded-full border border-[#E2E2E6] bg-white hover:bg-[#F5F5F7] text-[12px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 transition-colors cursor-pointer">
            ${iconSvg('save', 'w-3.5 h-3.5')}
            <span class="hidden sm:inline">Сохранить</span>
          </button>

          <button type="button" data-testid="export-btn" class="js-export-btn oak-btn-primary h-8 px-3.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer">
            ${iconSvg('download', 'w-3.5 h-3.5')}
            <span>Экспорт</span>
          </button>

          <!-- Export Popover -->
          <div class="js-export-menu hidden absolute right-0 top-11 w-[250px] rounded-2xl bg-white border border-[#E2E2E6] shadow-xl p-2 z-50">
            <div class="js-export-title px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#86868B]"></div>
            <button type="button" class="js-export-png w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F4F4F7] text-left transition-colors cursor-pointer">
              <span class="w-8 h-8 rounded-lg bg-[#1D1D1F] text-white flex items-center justify-center shrink-0">${iconSvg('camera', 'w-4 h-4')}</span>
              <div>
                <div class="text-[12.5px] font-semibold text-[#1D1D1F]">Снимок PNG</div>
                <div class="text-[11px] text-[#6E6E73]">Мгновенный кадр в высоком качестве</div>
              </div>
            </button>
            <button type="button" class="js-export-json w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F4F4F7] text-left transition-colors cursor-pointer">
              <span class="w-8 h-8 rounded-lg bg-[#F2F2F6] text-[#1D1D1F] flex items-center justify-center shrink-0">${iconSvg('fileJson', 'w-4 h-4')}</span>
              <div>
                <div class="text-[12.5px] font-semibold text-[#1D1D1F]">Пресет JSON</div>
                <div class="text-[11px] text-[#6E6E73]">Все настройки сцены и книг</div>
              </div>
            </button>
          </div>

          <!-- Keyboard Shortcuts Popover -->
          <div class="js-shortcuts-menu hidden absolute right-12 top-11 w-[240px] rounded-2xl bg-white border border-[#E2E2E6] shadow-xl p-3 z-50 space-y-2 text-[12px]">
            <div class="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#86868B]">Горячие клавиши</div>
            ${[
              ['Пробел', 'Пауза / Воспроизведение'],
              ['Ctrl / ⌘ + Z', 'Отменить действие'],
              ['Ctrl / ⌘ + Shift + Z', 'Повторить действие'],
              ['R', 'Сбросить ракурс камеры'],
              ['← / →', 'Листать страницы книги'],
              ['Мышь', 'Клик по книге / Вращение 3D'],
            ]
              .map(
                ([key, desc]) => `
              <div class="flex items-center justify-between gap-2">
                <span class="text-[#525258]">${desc}</span>
                <kbd class="font-mono-tabular text-[10.5px] px-1.5 py-0.5 rounded bg-[#F2F2F6] border border-[#E2E2E6] text-[#1D1D1F] shrink-0">${key}</kbd>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </header>

      <!-- Mobile Pane Switcher -->
      <div class="lg:hidden shrink-0 bg-white border-b border-[#E6E6EA] px-3 py-2 flex items-center gap-1.5">
        <button type="button" data-mpane="library" class="js-mpane-btn flex-1 h-8 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer">${iconSvg('layers', 'w-3.5 h-3.5')}Библиотека</button>
        <button type="button" data-mpane="stage" class="js-mpane-btn flex-1 h-8 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer">${iconSvg('bookOpen', 'w-3.5 h-3.5')}3D-сцена</button>
        <button type="button" data-mpane="inspector" class="js-mpane-btn flex-1 h-8 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer">${iconSvg('slidersHorizontal', 'w-3.5 h-3.5')}Настройки</button>
      </div>

      <!-- MAIN 3-COLUMN WORKSPACE -->
      <div class="flex-1 min-h-0 flex overflow-hidden">
        <!-- LEFT SIDEBAR -->
        <aside class="js-left-aside hidden lg:flex lg:w-[276px] shrink-0 bg-white border-r border-[#E6E6EA] flex-col min-h-0">
          <div class="p-2.5 border-b border-[#EBEBEF]">
            <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F4F4F7] border border-[#E8E8EC]">
              <button type="button" data-ltab="library" data-testid="left-tab-library" class="js-ltab-btn h-7 rounded-full text-[11.5px] font-medium transition-all cursor-pointer">Библиотека</button>
              <button type="button" data-ltab="media" data-testid="left-tab-media" class="js-ltab-btn h-7 rounded-full text-[11.5px] font-medium transition-all cursor-pointer">Медиа</button>
              <button type="button" data-ltab="projects" data-testid="left-tab-projects" class="js-ltab-btn h-7 rounded-full text-[11.5px] font-medium transition-all cursor-pointer">Проекты</button>
            </div>
          </div>

          <!-- TAB 1: LIBRARY -->
          <div class="js-pane-library flex-1 min-h-0 flex flex-col">
            <div class="px-3.5 pt-3 pb-2 space-y-2.5 border-b border-[#F0F0F3]">
              <div class="flex items-baseline justify-between">
                <h2 class="font-editorial text-[24px] leading-none text-[#1D1D1F]">Библиотека</h2>
                <span class="js-lib-count font-mono-tabular text-[11px] text-[#86868B]"></span>
              </div>
              <div class="relative">
                <span class="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">${iconSvg('search', 'w-3.5 h-3.5')}</span>
                <input type="text" placeholder="Поиск пресетов…" class="js-preset-search w-full h-8 pl-8 pr-3 rounded-full bg-[#F4F4F7] border border-transparent focus:border-[#D4D4DA] focus:bg-white text-[12px] text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none" />
              </div>
              <div class="js-cat-pills flex flex-wrap items-center gap-1 pb-0.5">
                ${PRESET_CATEGORIES.map(
                  (cat) => `<button type="button" data-cat="${cat.id}" class="js-lib-cat h-6 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer">${cat.label}</button>`
                ).join('')}
              </div>
            </div>
            <div class="flex-1 overflow-y-auto p-3">
              <div class="js-presets-grid grid grid-cols-2 gap-2.5"></div>
            </div>
          </div>

          <!-- TAB 2: MEDIA -->
          <div class="js-pane-media flex-1 min-h-0 flex flex-col hidden">
            <div class="px-3.5 pt-3 pb-3 space-y-2.5 border-b border-[#F0F0F3]">
              <div class="flex items-center justify-between">
                <h2 class="font-editorial text-[24px] leading-none text-[#1D1D1F]">Медиа</h2>
                <label class="h-7 px-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer">
                  ${iconSvg('upload', 'w-3 h-3')}
                  <span>Загрузить</span>
                  <input type="file" accept="image/*" multiple class="js-media-file-top hidden" />
                </label>
              </div>
              <label class="js-dropzone flex flex-col items-center justify-center rounded-xl border border-dashed py-3.5 px-2 text-center cursor-pointer transition-colors border-[#D4D4DA] bg-[#FAFAFC] hover:border-[#9E9EA8]">
                <span class="mb-1 text-[#6E6E73]">${iconSvg('imagePlus', 'w-4 h-4')}</span>
                <span class="text-[11.5px] font-medium text-[#1D1D1F]">Перетащите свои обложки</span>
                <span class="text-[10.5px] text-[#86868B]">PNG, JPG или WebP</span>
                <input type="file" accept="image/*" multiple class="js-media-file-drop hidden" />
              </label>
              <div class="relative">
                <span class="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">${iconSvg('search', 'w-3.5 h-3.5')}</span>
                <input type="text" placeholder="Поиск обложек…" class="js-media-search w-full h-8 pl-8 pr-3 rounded-full bg-[#F4F4F7] text-[12px] text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:bg-white focus:border focus:border-[#D4D4DA]" />
              </div>
            </div>
            <div class="flex-1 overflow-y-auto p-3 space-y-3">
              <div class="js-media-grid grid grid-cols-2 gap-2"></div>
              <label class="flex items-center justify-between px-3 py-2 rounded-xl border border-[#E6E6EA] bg-[#FAFAFC] hover:border-[#B8B8C2] cursor-pointer">
                <span class="text-[11.5px] font-medium text-[#1D1D1F]">Загрузить внутренний разворот</span>
                <span class="text-[#6E6E73]">${iconSvg('upload', 'w-3.5 h-3.5')}</span>
                <input type="file" accept="image/*" class="js-spread-file hidden" />
              </label>
            </div>
          </div>

          <!-- TAB 3: PROJECTS -->
          <div class="js-pane-projects flex-1 min-h-0 flex flex-col hidden">
            <div class="px-3.5 pt-3 pb-3 flex items-center justify-between border-b border-[#F0F0F3]">
              <h2 class="font-editorial text-[24px] leading-none text-[#1D1D1F]">Проекты</h2>
              <button type="button" class="js-proj-save h-7 px-2.5 rounded-full bg-[#1D1D1F] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer">
                ${iconSvg('plus', 'w-3 h-3')}
                Сохранить
              </button>
            </div>
            <div class="js-projects-list flex-1 overflow-y-auto p-3 space-y-2"></div>
          </div>
        </aside>

        <!-- CENTER: 3D STAGE -->
        <main class="js-stage-main flex flex-1 min-w-0 flex-col bg-[#E9EAF0] relative">
          <div class="shrink-0 px-3 py-2 flex items-center justify-between gap-2 flex-wrap border-b border-black/[0.06] bg-[#E9EAF0]">
            <div class="js-quick-editions flex items-center gap-1 overflow-x-auto no-scrollbar">
              ${CURATED_EDITIONS.map(
                (ed) => `
                <button type="button" data-ed="${ed.id}" class="js-ed-pill shrink-0 h-7 pl-1 pr-2.5 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer">
                  <img src="${ed.imageUrl}" alt="" class="w-5 h-5 rounded-full object-cover shrink-0" />
                  <span>${ed.title}</span>
                </button>`
              ).join('')}
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <div class="hidden md:flex items-center gap-1">
                ${[
                  { id: 'three-quarter', label: '3/4' },
                  { id: 'front', label: 'Фронт' },
                  { id: 'isometric', label: 'Изо' },
                  { id: 'top', label: 'Сверху' },
                  { id: 'spine', label: 'Корешок' },
                ]
                  .map(
                    (cam) =>
                      `<button type="button" data-cam="${cam.id}" class="js-cam-btn h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer">${cam.label}</button>`
                  )
                  .join('')}
              </div>

              <button type="button" class="js-open-book-btn ml-0.5 h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer">
                ${iconSvg('bookOpen', 'w-3 h-3')}
                <span class="js-open-book-label">Раскрыть</span>
              </button>

              <button type="button" data-testid="play-pause-btn" class="js-play-btn h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border border-black/[0.08] bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] transition-colors cursor-pointer">
                <span class="js-play-icon">${iconSvg('pause', 'w-3 h-3')}</span>
                <span class="js-play-label">Пауза</span>
              </button>
            </div>
          </div>

          <div class="js-stage-host flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden relative">
            <div class="js-stage-frame relative rounded-2xl overflow-hidden shadow-[0_18px_50px_rgba(15,15,20,0.16)] border border-black/[0.1] bg-[#0B0B0D]" style="width: 520px; height: 680px;"></div>

            <!-- Interactive 3D Book Reader Controls HUD -->
            <div class="js-reader-bar hidden absolute left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 p-1.5 rounded-full bg-white/95 backdrop-blur border border-black/[0.1] shadow-xl overflow-x-auto no-scrollbar" style="bottom: 20px; max-width: 96%;">
              <button type="button" class="js-page-prev h-7 px-2.5 rounded-full text-[11px] font-medium text-[#1D1D1F] hover:bg-[#F4F4F7] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap shrink-0" title="Предыдущая страница (←)">‹ Пред.</button>
              <button type="button" data-spread="0" class="js-spread-btn h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0">Титул · Схема 1</button>
              <button type="button" data-spread="1" class="js-spread-btn h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0">Стр. 2–3 · Схема 2</button>
              <button type="button" data-spread="2" class="js-spread-btn h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0">Стр. 4–5 · Практикум</button>
              <button type="button" class="js-page-next h-7 px-2.5 rounded-full text-[11px] font-medium text-[#1D1D1F] hover:bg-[#F4F4F7] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap shrink-0" title="Следующая страница (→)">След. ›</button>
              <span class="h-4 w-px bg-black/[0.1] shrink-0" style="margin: 0 2px;"></span>
              <button type="button" class="js-read-zoom h-7 px-2.5 rounded-full text-[11px] font-medium border border-black/[0.08] transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1" title="Приблизить к тексту и схемам">Ближе</button>
            </div>
          </div>
        </main>

        <!-- RIGHT SIDEBAR: INSPECTOR -->
        <aside class="js-inspector-aside hidden lg:flex lg:w-[320px] shrink-0 bg-white border-l border-[#E6E6EA] flex-col min-h-0">
          <div class="px-4 py-3 border-b border-[#EBEBEF] flex items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-2 min-w-0">
              <h2 class="js-insp-title font-editorial text-[24px] leading-none text-[#1D1D1F] truncate"></h2>
              <span class="js-insp-dim px-1.5 py-0.5 rounded-md bg-[#F2F2F6] border border-[#E4E4E8] font-mono-tabular text-[10px] font-semibold text-[#525258]">3D</span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" class="js-reset-shot w-7 h-7 rounded-full flex items-center justify-center text-[#6E6E73] hover:bg-[#F2F2F6] hover:text-[#1D1D1F] cursor-pointer" title="Сбросить настройки сцены" aria-label="Сбросить настройки">
                ${iconSvg('rotateCcw', 'w-3.5 h-3.5')}
              </button>
              <button type="button" class="js-insp-save w-7 h-7 rounded-full flex items-center justify-center text-[#6E6E73] hover:bg-[#F2F2F6] hover:text-[#1D1D1F] cursor-pointer" title="Сохранить проект" aria-label="Сохранить">
                ${iconSvg('sparkles', 'w-3.5 h-3.5')}
              </button>
            </div>
          </div>
          <div class="js-inspector-scroll flex-1 overflow-y-auto"></div>
        </aside>
      </div>

      <!-- Toast Notification -->
      <div role="status" class="js-toast hidden fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-[12px] font-medium shadow-lg pointer-events-none"></div>
    </div>
  `;

  // DOM refs
  const projectNameInput = rootContainer.querySelector('.js-project-name');
  const arBtns = Array.from(rootContainer.querySelectorAll('.js-ar-btn'));
  const undoBtn = rootContainer.querySelector('.js-undo-btn');
  const redoBtn = rootContainer.querySelector('.js-redo-btn');
  const shortcutsBtn = rootContainer.querySelector('.js-shortcuts-btn');
  const shortcutsMenu = rootContainer.querySelector('.js-shortcuts-menu');
  const themeToggleBtn = rootContainer.querySelector('.js-theme-toggle-btn');
  const exportBtn = rootContainer.querySelector('.js-export-btn');
  const exportMenu = rootContainer.querySelector('.js-export-menu');
  const exportTitle = rootContainer.querySelector('.js-export-title');
  const mpaneBtns = Array.from(rootContainer.querySelectorAll('.js-mpane-btn'));
  const leftAside = rootContainer.querySelector('.js-left-aside');
  const stageMain = rootContainer.querySelector('.js-stage-main');
  const inspectorAside = rootContainer.querySelector('.js-inspector-aside');

  const ltabBtns = Array.from(rootContainer.querySelectorAll('.js-ltab-btn'));
  const paneLibrary = rootContainer.querySelector('.js-pane-library');
  const paneMedia = rootContainer.querySelector('.js-pane-media');
  const paneProjects = rootContainer.querySelector('.js-pane-projects');
  const libCountEl = rootContainer.querySelector('.js-lib-count');
  const presetSearchInput = rootContainer.querySelector('.js-preset-search');
  const libCatBtns = Array.from(rootContainer.querySelectorAll('.js-lib-cat'));
  const presetsGridEl = rootContainer.querySelector('.js-presets-grid');

  const dropzoneEl = rootContainer.querySelector('.js-dropzone');
  const mediaSearchInput = rootContainer.querySelector('.js-media-search');
  const mediaGridEl = rootContainer.querySelector('.js-media-grid');
  const projectsListEl = rootContainer.querySelector('.js-projects-list');

  const edPills = Array.from(rootContainer.querySelectorAll('.js-ed-pill'));
  const camBtns = Array.from(rootContainer.querySelectorAll('.js-cam-btn'));
  const openBookBtn = rootContainer.querySelector('.js-open-book-btn');
  const openBookLabel = rootContainer.querySelector('.js-open-book-label');
  const playBtn = rootContainer.querySelector('.js-play-btn');
  const playIconEl = rootContainer.querySelector('.js-play-icon');
  const playLabelEl = rootContainer.querySelector('.js-play-label');

  const stageHostEl = rootContainer.querySelector('.js-stage-host');
  const stageFrameEl = rootContainer.querySelector('.js-stage-frame');
  const inspTitleEl = rootContainer.querySelector('.js-insp-title');
  const inspDimEl = rootContainer.querySelector('.js-insp-dim');
  const inspectorScrollEl = rootContainer.querySelector('.js-inspector-scroll');
  const toastEl = rootContainer.querySelector('.js-toast');

  const readerBarEl = rootContainer.querySelector('.js-reader-bar');
  const pagePrevBtn = rootContainer.querySelector('.js-page-prev');
  const pageNextBtn = rootContainer.querySelector('.js-page-next');
  const spreadBtns = Array.from(rootContainer.querySelectorAll('.js-spread-btn'));
  const readZoomBtn = rootContainer.querySelector('.js-read-zoom');

  function setSpread(nextIdx) {
    const clamped = Math.max(0, Math.min(2, nextIdx));
    const cfg = getConfig();
    updateActiveConfig(
      {
        spreadIndex: clamped,
        openAngle: cfg.openAngle > 20 ? cfg.openAngle : 142,
      },
      true
    );
  }

  function openBookInReader(editionId) {
    const cfg = getConfig();
    const targetId = editionId || cfg.activeEditionId;
    const ed = CURATED_EDITIONS.find((e) => e.id === targetId);
    const meta = MOTION_PRESETS.find((p) => p.id === 'flip');
    if (ed) {
      const fmt = FORMAT_META[ed.format];
      updateActiveConfig(
        {
          preset: 'flip',
          ensembleMode: 'solo',
          activeEditionId: ed.id,
          projectName: `${ed.title} — ${meta ? meta.name : 'Листание'}`,
          format: ed.format,
          title: ed.title,
          subtitle: ed.subtitle,
          issue: ed.issue,
          spineText: ed.spineText,
          layoutStyle: ed.layoutStyle,
          coverColor: ed.coverColor,
          spineColor: ed.spineColor,
          pageColor: ed.pageColor,
          textColor: ed.textColor,
          accentColor: ed.accentColor,
          customCoverDataUrl: null,
          customSpreadDataUrl: null,
          thickness: fmt.defaultThickness,
          aspectScale: fmt.defaultAspect,
          ribbonBookmark: ed.format === 'hardcover' || ed.format === 'monograph',
          paperFinish: ed.format === 'magazine' ? 'glossy' : 'matte',
          openAngle: 142,
          spreadIndex: 0,
          aspectRatio: '4:3',
          cameraPreset: 'front',
          cameraZoom: 1.42,
          cameraRoute: [],
          backgroundTheme: 'warm-stone',
        },
        true
      );
      showToast(`Книга открыта: ${ed.title}`);
    } else {
      updateActiveConfig(
        {
          preset: 'flip',
          ensembleMode: 'solo',
          aspectRatio: '4:3',
          openAngle: 142,
          spreadIndex: 0,
          cameraPreset: 'front',
          cameraZoom: 1.42,
          cameraRoute: [],
        },
        true
      );
    }
  }

  // Mount 3D Stage
  const stage3d = mountBookStage3D(stageFrameEl, {
    config: getConfig(),
    mediaLibrary,
    isPlaying,
    interactive: true,
    testId: 'studio-3d-stage',
    onBookInteract: ({ editionId, pageSide }) => {
      const cfg = getConfig();
      if (cfg.preset !== 'flip' && cfg.ensembleMode !== 'solo') {
        openBookInReader(editionId);
        return;
      }
      if (cfg.openAngle <= 20) {
        updateActiveConfig({ openAngle: 142, cameraPreset: 'front', cameraZoom: 1.42 }, true);
        return;
      }
      const curSpread = Math.max(0, Math.min(2, Math.round(cfg.spreadIndex ?? 0)));
      if (pageSide === 'left') {
        if (curSpread > 0) setSpread(curSpread - 1);
      } else {
        setSpread(curSpread < 2 ? curSpread + 1 : 0);
      }
    },
  });

  // ResizeObserver for stageFrame
  let hostSize = { width: 520, height: 680 };
  function updateStageFrameSize() {
    hostSize = {
      width: Math.max(240, stageHostEl.clientWidth),
      height: Math.max(240, stageHostEl.clientHeight),
    };
    const frame = computeAspectFrame(getConfig().aspectRatio, hostSize.width, hostSize.height, 14);
    stageFrameEl.style.width = `${frame.width}px`;
    stageFrameEl.style.height = `${frame.height}px`;
  }
  const ro = new ResizeObserver(updateStageFrameSize);
  ro.observe(stageHostEl);
  updateStageFrameSize();

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2400);
  }

  function commitShots(updater) {
    const prev = shots;
    const next = updater(prev);
    historyPast = [...historyPast.slice(-24), prev];
    historyFuture = [];
    shots = next;
    syncAll();
  }

  function updateActiveConfig(patch, recordHistory = false) {
    const safeIdx = getSafeIdx();
    const apply = (prev) =>
      prev.map((shot, idx) =>
        idx === safeIdx
          ? {
              ...shot,
              duration: patch.loopDuration ?? shot.duration,
              config: { ...shot.config, ...patch },
            }
          : shot
      );
    if (recordHistory) {
      commitShots(apply);
    } else {
      shots = apply(shots);
      syncAll();
    }
  }

  function updateAllShotsAspectOrFps(patch) {
    commitShots((prev) =>
      prev.map((shot) => ({
        ...shot,
        config: { ...shot.config, ...patch },
      }))
    );
  }

  function handleUndo() {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    historyPast = historyPast.slice(0, -1);
    historyFuture = [shots, ...historyFuture.slice(0, 24)];
    shots = previous;
    activeShotIndex = Math.min(activeShotIndex, previous.length - 1);
    syncAll();
  }

  function handleRedo() {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    historyFuture = historyFuture.slice(1);
    historyPast = [...historyPast.slice(-24), shots];
    shots = next;
    activeShotIndex = Math.min(activeShotIndex, next.length - 1);
    syncAll();
  }

  function handleSelectPreset(presetId) {
    const meta = MOTION_PRESETS.find((p) => p.id === presetId);
    if (!meta) return;
    const isSolo = presetId === 'flip' || presetId === 'spin';
    const safeIdx = getSafeIdx();
    commitShots((prev) =>
      prev.map((shot, idx) => {
        if (idx !== safeIdx) return shot;
        const oldPresetMeta = MOTION_PRESETS.find((p) => p.id === shot.config.preset);
        const isAutoName =
          !shot.config.projectName ||
          (oldPresetMeta && shot.config.projectName === `${shot.config.title} — ${oldPresetMeta.name}`);
        return {
          ...shot,
          name: meta.name,
          config: {
            ...shot.config,
            projectName: isAutoName ? `${shot.config.title} — ${meta.name}` : shot.config.projectName,
            preset: presetId,
            ensembleMode: isSolo ? 'solo' : 'collection',
            itemCount: meta.recommendedCount,
            cameraPreset: presetId === 'flip' ? 'front' : meta.recommendedCamera,
            aspectRatio: presetId === 'flip' ? '4:3' : shot.config.aspectRatio,
            cameraZoom: presetId === 'flip' ? 1.42 : shot.config.cameraZoom,
            cameraRoute: [],
            spreadIndex: 0,
            openAngle:
              presetId === 'flip'
                ? 142
                : shot.config.format === 'spread'
                  ? 120
                  : 0,
          },
        };
      })
    );
  }

  function handleSelectEdition(editionId) {
    const ed = CURATED_EDITIONS.find((e) => e.id === editionId);
    if (!ed) return;
    const cfg = getConfig();
    const fmt = FORMAT_META[ed.format];
    const presetMeta = MOTION_PRESETS.find((p) => p.id === cfg.preset);
    const isAutoName =
      !cfg.projectName ||
      (presetMeta && cfg.projectName === `${cfg.title} — ${presetMeta.name}`);
    updateActiveConfig(
      {
        projectName: isAutoName && presetMeta ? `${ed.title} — ${presetMeta.name}` : cfg.projectName,
        activeEditionId: ed.id,
        format: ed.format,
        title: ed.title,
        subtitle: ed.subtitle,
        issue: ed.issue,
        spineText: ed.spineText,
        layoutStyle: ed.layoutStyle,
        coverColor: ed.coverColor,
        spineColor: ed.spineColor,
        pageColor: ed.pageColor,
        textColor: ed.textColor,
        accentColor: ed.accentColor,
        customCoverDataUrl: null,
        customSpreadDataUrl: null,
        thickness: fmt.defaultThickness,
        aspectScale: fmt.defaultAspect,
        openAngle: ed.format === 'spread' ? 142 : cfg.preset === 'flip' ? 142 : cfg.openAngle > 20 ? 142 : 0,
        spreadIndex: 0,
        paperFinish: ed.format === 'magazine' ? 'glossy' : 'matte',
        ribbonBookmark: ed.format === 'hardcover' || ed.format === 'monograph',
        overlayText: ed.title,
        overlaySubtext: ed.subtitle,
      },
      true
    );
  }

  function handleSelectFormat(format) {
    const cfg = getConfig();
    const fmt = FORMAT_META[format];
    updateActiveConfig(
      {
        format,
        thickness: fmt.defaultThickness,
        aspectScale: fmt.defaultAspect,
        openAngle: format === 'spread' ? 120 : cfg.openAngle,
        paperFinish: format === 'magazine' ? 'glossy' : cfg.paperFinish,
        ribbonBookmark: format === 'hardcover' || format === 'monograph',
      },
      true
    );
  }

  function handleUploadFiles(files, target = 'library') {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const dataUrl = reader.result;
        if (target === 'spread') {
          updateActiveConfig({ customSpreadDataUrl: dataUrl }, true);
          showToast('Разворот загружен');
          return;
        }
        const newAsset = {
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Обложка',
          url: dataUrl,
          isCustom: true,
        };
        mediaLibrary = [newAsset, ...mediaLibrary];
        const cfg = getConfig();
        updateActiveConfig(
          {
            customCoverDataUrl: dataUrl,
            selectedMediaIds: [newAsset.id, ...cfg.selectedMediaIds],
          },
          true
        );
        showToast(`Добавлено: ${newAsset.name}`);
      };
      reader.readAsDataURL(file);
    });
  }

  function toggleMediaInCollection(assetId) {
    const cfg = getConfig();
    const exists = cfg.selectedMediaIds.includes(assetId);
    const next = exists
      ? cfg.selectedMediaIds.filter((id) => id !== assetId)
      : [...cfg.selectedMediaIds, assetId];
    if (next.length === 0) return;
    updateActiveConfig({ selectedMediaIds: next }, true);
  }

  function handleSaveProject() {
    const cfg = getConfig();
    const activePresetMeta = getPresetMeta(cfg);
    const name = cfg.projectName.trim() || `Проект ${activePresetMeta.name}`;
    const entry = {
      id: `proj_${Date.now()}`,
      name,
      updatedAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      shots,
    };
    savedProjects = [entry, ...savedProjects.filter((p) => p.name !== name)].slice(0, 14);
    persistSavedProjects(savedProjects);
    renderProjectsList();
    showToast(`Сохранено: ${name}`);
  }

  function handleLoadProject(proj) {
    if (!proj.shots || proj.shots.length === 0) return;
    commitShots(() => proj.shots);
    activeShotIndex = 0;
    stage3d.resetTime();
    showToast(`Открыт проект: ${proj.name}`);
  }

  function handleDeleteProject(id) {
    savedProjects = savedProjects.filter((p) => p.id !== id);
    persistSavedProjects(savedProjects);
    renderProjectsList();
  }

  function handleExportPNG() {
    exportMenuOpen = false;
    syncPopovers();
    const dataUrl = stage3d.captureSnapshotPNG();
    if (!dataUrl) return;
    const cfg = getConfig();
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `folio-${cfg.preset}-${cfg.aspectRatio.replace(':', 'x')}.png`;
    link.click();
    showToast('Снимок PNG сохранён');
  }

  function handleExportJSON() {
    exportMenuOpen = false;
    syncPopovers();
    const cfg = getConfig();
    const payload = JSON.stringify({ name: cfg.projectName, shots }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `folio-${cfg.preset}-project.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Конфигурация JSON экспортирована');
  }

  function handleResetShot() {
    const cfg = getConfig();
    const fresh = createDefaultStudioConfig(cfg.preset, initialEditionIdx);
    updateActiveConfig(fresh, true);
    stage3d.resetCamera();
    showToast('Параметры сцены сброшены');
  }

  // ==================== BUILD INSPECTOR SECTIONS ====================
  const cfgInit = getConfig();
  const sections = {};

  function makeSection(key, title, badge = '') {
    const sec = createInspectorSection({
      title,
      open: openSections[key],
      badge,
      onToggle: () => {
        openSections[key] = !openSections[key];
        sec.setOpen(openSections[key]);
      },
    });
    sections[key] = sec;
    inspectorScrollEl.appendChild(sec.el);
    return sec;
  }

  // 1. BOOK & MAGAZINE
  const secBook = makeSection('book', 'Книга и журнал', FORMAT_META[cfgInit.format].shortLabel);
  const formatGrid = document.createElement('div');
  formatGrid.className = 'grid grid-cols-3 gap-1';
  formatGrid.innerHTML = Object.keys(FORMAT_META)
    .map(
      (fmtKey) =>
        `<button type="button" data-fmt="${fmtKey}" class="js-fmt-btn h-7 px-2 rounded-full text-[11px] font-medium border transition-colors cursor-pointer truncate">${FORMAT_META[fmtKey].shortLabel}</button>`
    )
    .join('');
  secBook.body.appendChild(formatGrid);
  const fmtBtns = Array.from(formatGrid.querySelectorAll('.js-fmt-btn'));
  fmtBtns.forEach((b) => b.addEventListener('click', () => handleSelectFormat(b.dataset.fmt)));

  const ensembleSeg = createPillSegmentGroup({
    options: [
      { id: 'collection', label: 'Коллекция' },
      { id: 'solo', label: 'Одна книга' },
    ],
    value: cfgInit.ensembleMode,
    onChange: (mode) => updateActiveConfig({ ensembleMode: mode }, true),
  });
  secBook.body.appendChild(ensembleSeg.el);

  const typoWrap = document.createElement('div');
  typoWrap.className = 'space-y-1.5 pt-1';
  typoWrap.innerHTML = `
    <input type="text" placeholder="Заголовок обложки" aria-label="Заголовок обложки" data-testid="book-title-input"
      class="js-book-title w-full h-8 px-3 rounded-full border border-[#E2E2E6] bg-white text-[12px] font-medium text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]" />
    <input type="text" placeholder="Подзаголовок" aria-label="Подзаголовок"
      class="js-book-subtitle w-full h-8 px-3 rounded-full border border-[#E2E2E6] bg-white text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]" />
    <div class="grid grid-cols-2 gap-1.5">
      <input type="text" placeholder="Номер выпуска" aria-label="Номер выпуска"
        class="js-book-issue h-8 px-3 rounded-full border border-[#E2E2E6] bg-white text-[11.5px] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]" />
      <input type="text" placeholder="Текст на корешке" aria-label="Текст на корешке"
        class="js-book-spine h-8 px-3 rounded-full border border-[#E2E2E6] bg-white text-[11.5px] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]" />
    </div>
  `;
  secBook.body.appendChild(typoWrap);
  const titleInput = typoWrap.querySelector('.js-book-title');
  const subtitleInput = typoWrap.querySelector('.js-book-subtitle');
  const issueInput = typoWrap.querySelector('.js-book-issue');
  const spineInput = typoWrap.querySelector('.js-book-spine');

  titleInput.addEventListener('input', (e) => updateActiveConfig({ title: e.target.value }));
  subtitleInput.addEventListener('input', (e) => updateActiveConfig({ subtitle: e.target.value }));
  issueInput.addEventListener('input', (e) => updateActiveConfig({ issue: e.target.value }));
  spineInput.addEventListener('input', (e) => updateActiveConfig({ spineText: e.target.value }));

  const layoutSelect = createFolioSelect({
    label: 'Вёрстка',
    value: cfgInit.layoutStyle,
    options: [
      { id: 'swiss', label: 'Швейцарская' },
      { id: 'editorial', label: 'Редакционная' },
      { id: 'poster', label: 'Постер' },
      { id: 'clean', label: 'Чистая обложка' },
    ],
    onChange: (v) => updateActiveConfig({ layoutStyle: v }, true),
  });
  secBook.body.appendChild(layoutSelect.el);

  const thicknessSlider = createPillSlider({
    label: 'Толщина блока',
    value: cfgInit.thickness,
    min: 0.04,
    max: 0.42,
    step: 0.01,
    formatDisplay: (v) => `${Math.round(v * 100)} мм`,
    onChange: (v) => updateActiveConfig({ thickness: v }),
  });
  secBook.body.appendChild(thicknessSlider.el);

  const openAngleSlider = createPillSlider({
    label: 'Раскрытие обложки',
    value: cfgInit.openAngle,
    min: 0,
    max: 145,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)}°`,
    onChange: (v) => updateActiveConfig({ openAngle: v }),
  });
  secBook.body.appendChild(openAngleSlider.el);

  const paperSelect = createFolioSelect({
    label: 'Бумага',
    value: cfgInit.paperFinish,
    options: [
      { id: 'matte', label: 'Матовая' },
      { id: 'glossy', label: 'Глянцевая' },
      { id: 'linen', label: 'Тканевый лён' },
      { id: 'foil', label: 'Фольгирование' },
    ],
    onChange: (v) => updateActiveConfig({ paperFinish: v }, true),
  });
  secBook.body.appendChild(paperSelect.el);

  const colorsWrap = document.createElement('div');
  colorsWrap.className = 'grid grid-cols-1 gap-1.5 pt-0.5';
  const coverColorRow = createStudioColorRow({
    label: 'Обложка',
    value: cfgInit.coverColor,
    onChange: (hex) => updateActiveConfig({ coverColor: hex }),
  });
  const spineColorRow = createStudioColorRow({
    label: 'Корешок',
    value: cfgInit.spineColor,
    onChange: (hex) => updateActiveConfig({ spineColor: hex }),
  });
  const accentColorRow = createStudioColorRow({
    label: 'Акцент',
    value: cfgInit.accentColor,
    onChange: (hex) => updateActiveConfig({ accentColor: hex }),
  });
  colorsWrap.append(coverColorRow.el, spineColorRow.el, accentColorRow.el);
  secBook.body.appendChild(colorsWrap);

  const ribbonLabel = document.createElement('label');
  ribbonLabel.className =
    'flex items-center justify-between px-3 py-2 rounded-full border border-[#E2E2E6] cursor-pointer';
  ribbonLabel.innerHTML = `
    <span class="text-[12px] font-medium text-[#1D1D1F]">Шёлковое ляссе</span>
    <input type="checkbox" class="js-ribbon-chk accent-[#1D1D1F] w-4 h-4 cursor-pointer" />
  `;
  secBook.body.appendChild(ribbonLabel);
  const ribbonChk = ribbonLabel.querySelector('.js-ribbon-chk');
  ribbonChk.addEventListener('change', (e) =>
    updateActiveConfig({ ribbonBookmark: e.target.checked }, true)
  );

  // 2. LAYOUT
  const secLayout = makeSection('layout', 'Раскладка');
  const mediaFitSeg = createPillSegmentGroup({
    label: 'Заполнение кадра',
    options: [
      { id: 'fit', label: 'Вписать' },
      { id: 'fill', label: 'Заполнить' },
    ],
    value: cfgInit.mediaFit,
    onChange: (v) => updateActiveConfig({ mediaFit: v }, true),
  });
  const scaleSlider = createPillSlider({
    label: 'Размер книг',
    value: cfgInit.scale,
    min: 0.55,
    max: 1.55,
    step: 0.01,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ scale: v }),
  });
  const spacingSlider = createPillSlider({
    label: 'Интервал',
    value: cfgInit.spacing,
    min: 0.5,
    max: 2.0,
    step: 0.02,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ spacing: v }),
  });
  const countSlider = createPillSlider({
    label: 'Количество',
    value: cfgInit.ensembleMode === 'solo' ? 1 : cfgInit.itemCount,
    min: 1,
    max: 12,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)}`,
    onChange: (v) => {
      const nextCount = Math.round(v);
      updateActiveConfig({
        itemCount: nextCount,
        ensembleMode: nextCount === 1 ? 'solo' : 'collection',
      });
    },
  });
  const aspectScaleSlider = createPillSlider({
    label: 'Пропорция ширины',
    value: cfgInit.aspectScale,
    min: 0.65,
    max: 1.05,
    step: 0.01,
    formatDisplay: (v) => v.toFixed(2),
    onChange: (v) => updateActiveConfig({ aspectScale: v, cardAspect: 'natural' }),
  });
  const cornerRadiusSlider = createPillSlider({
    label: 'Скругление кадра',
    value: cfgInit.cornerRadius,
    min: 0,
    max: 24,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)} px`,
    onChange: (v) => updateActiveConfig({ cornerRadius: Math.round(v) }),
  });
  secLayout.body.append(
    mediaFitSeg.el,
    scaleSlider.el,
    spacingSlider.el,
    countSlider.el,
    aspectScaleSlider.el,
    cornerRadiusSlider.el
  );

  // 3. MOTION
  const secMotion = makeSection('motion', 'Движение');
  const breathSlider = createPillSlider({
    label: 'Дыхание пауз',
    value: cfgInit.breathingGaps,
    min: 0,
    max: 100,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)}%`,
    onChange: (v) => updateActiveConfig({ breathingGaps: v }),
  });
  const driftSelect = createFolioSelect({
    label: 'Плавный дрейф',
    value: cfgInit.steadyDrift,
    options: [
      { id: 'off', label: 'Выключен' },
      { id: 'slow', label: 'Медленный' },
      { id: 'medium', label: 'Средний' },
      { id: 'fast', label: 'Быстрый' },
    ],
    onChange: (v) => updateActiveConfig({ steadyDrift: v }, true),
  });
  const tiltSlider = createPillSlider({
    label: 'Наклон',
    value: cfgInit.tilt,
    min: -45,
    max: 45,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)}°`,
    onChange: (v) => updateActiveConfig({ tilt: v }),
  });
  const waveSlider = createPillSlider({
    label: 'Глубина волны',
    value: cfgInit.waveDepth,
    min: 0,
    max: 1.5,
    step: 0.05,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ waveDepth: v }),
  });
  const autoOrbitLabel = document.createElement('label');
  autoOrbitLabel.className =
    'flex items-center justify-between px-3 py-2 rounded-full border border-[#E2E2E6] cursor-pointer';
  autoOrbitLabel.innerHTML = `
    <span class="text-[12px] font-medium text-[#1D1D1F]">Авто-орбита сцены</span>
    <input type="checkbox" class="js-orbit-chk accent-[#1D1D1F] w-4 h-4 cursor-pointer" />
  `;
  const orbitChk = autoOrbitLabel.querySelector('.js-orbit-chk');
  orbitChk.addEventListener('change', (e) =>
    updateActiveConfig({ autoOrbit: e.target.checked }, true)
  );
  secMotion.body.append(
    breathSlider.el,
    driftSelect.el,
    tiltSlider.el,
    waveSlider.el,
    autoOrbitLabel
  );

  // 4. CAMERA
  const secCamera = makeSection('camera', 'Камера');
  const camRouteMount = document.createElement('div');
  secCamera.body.appendChild(camRouteMount);
  const camRouteWidget = mountCameraRouteWidget(camRouteMount, cfgInit.cameraRoute, (nextStops) =>
    updateActiveConfig({ cameraRoute: nextStops }, true)
  );
  const camZoomSlider = createPillSlider({
    label: 'Приближение',
    value: cfgInit.cameraZoom,
    min: 0.6,
    max: 1.8,
    step: 0.02,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ cameraZoom: v }),
  });
  const fovSlider = createPillSlider({
    label: 'Фокус (FOV)',
    value: cfgInit.fov,
    min: 24,
    max: 62,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)}°`,
    onChange: (v) => updateActiveConfig({ fov: v }),
  });
  secCamera.body.append(camZoomSlider.el, fovSlider.el);

  // 5. TIMING
  const secTiming = makeSection('timing', 'Тайминг');
  const durSlider = createPillSlider({
    label: 'Длительность',
    value: cfgInit.loopDuration,
    min: 2,
    max: 20,
    step: 0.5,
    formatDisplay: (v) => `${v.toFixed(1)} сек`,
    onChange: (v) => updateActiveConfig({ loopDuration: v }),
  });
  const speedSlider = createPillSlider({
    label: 'Скорость',
    value: cfgInit.speed,
    min: 0.15,
    max: 2.5,
    step: 0.05,
    formatDisplay: (v) => `${v.toFixed(2)}×`,
    onChange: (v) => updateActiveConfig({ speed: v }),
  });
  const staggerSlider = createPillSlider({
    label: 'Смещение фазы',
    value: cfgInit.stagger,
    min: 0,
    max: 100,
    step: 1,
    formatDisplay: (v) => `${Math.round(v)}%`,
    onChange: (v) => updateActiveConfig({ stagger: v }),
  });
  const dirSeg = createPillSegmentGroup({
    label: 'Направление цикла',
    options: [
      { id: 'forward', label: 'Вперёд' },
      { id: 'reverse', label: 'Назад' },
      { id: 'pingpong', label: 'Маятник' },
    ],
    value: cfgInit.direction,
    onChange: (v) => updateActiveConfig({ direction: v }, true),
  });
  secTiming.body.append(durSlider.el, speedSlider.el, staggerSlider.el, dirSeg.el);

  // 6. EASING
  const secEasing = makeSection('easing', 'Плавность');
  const easingGrid = document.createElement('div');
  easingGrid.className = 'grid grid-cols-2 gap-1.5';
  easingGrid.innerHTML = [
    { id: 'linear', label: 'Линейная' },
    { id: 'easeInOut', label: 'Плавная' },
    { id: 'expo', label: 'Экспо' },
    { id: 'spring', label: 'Пружина' },
    { id: 'pulse', label: 'Пульс' },
  ]
    .map(
      (ease) =>
        `<button type="button" data-ease="${ease.id}" class="js-ease-btn h-8 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer">${ease.label}</button>`
    )
    .join('');
  secEasing.body.appendChild(easingGrid);
  const easeBtns = Array.from(easingGrid.querySelectorAll('.js-ease-btn'));
  easeBtns.forEach((b) =>
    b.addEventListener('click', () => updateActiveConfig({ easing: b.dataset.ease }, true))
  );

  // 7. DISTORTION
  const secDistort = makeSection('distortion', 'Пластика формы');
  const bendSlider = createPillSlider({
    label: 'Изгиб',
    value: cfgInit.bend,
    min: -1,
    max: 1,
    step: 0.05,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ bend: v }),
  });
  const twistSlider = createPillSlider({
    label: 'Скручивание',
    value: cfgInit.twist,
    min: -1,
    max: 1,
    step: 0.05,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ twist: v }),
  });
  const warpSlider = createPillSlider({
    label: 'Волна',
    value: cfgInit.warp,
    min: 0,
    max: 1,
    step: 0.05,
    formatDisplay: (v) => `${Math.round(v * 100)}%`,
    onChange: (v) => updateActiveConfig({ warp: v }),
  });
  secDistort.body.append(bendSlider.el, twistSlider.el, warpSlider.el);

  // 8. BACKGROUND & LIGHTING
  const secScene = makeSection('scene', 'Фон и свет');
  const bgGrid = document.createElement('div');
  bgGrid.className = 'grid grid-cols-3 gap-1.5';
  const BG_OPTIONS = [
    { id: 'obsidian', label: 'Обсидиан', hex: '#0B0B0D' },
    { id: 'graphite', label: 'Графит', hex: '#1A1A1E' },
    { id: 'alabaster', label: 'Алебастр', hex: '#F5F5F7' },
    { id: 'white', label: 'Белый', hex: '#FFFFFF' },
    { id: 'warm-stone', label: 'Камень', hex: '#EAE6DF' },
    { id: 'custom', label: 'Свой', hex: cfgInit.customBgColor },
  ];
  bgGrid.innerHTML = BG_OPTIONS.map(
    (bg) => `
    <button type="button" data-bg="${bg.id}" class="js-bg-btn h-8 px-2 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer">
      <span class="js-bg-dot w-3.5 h-3.5 rounded-full border border-black/15 shrink-0" style="background-color: ${bg.hex}"></span>
      <span class="truncate">${bg.label}</span>
    </button>`
  ).join('');
  secScene.body.appendChild(bgGrid);
  const bgBtns = Array.from(bgGrid.querySelectorAll('.js-bg-btn'));
  bgBtns.forEach((b) =>
    b.addEventListener('click', () => updateActiveConfig({ backgroundTheme: b.dataset.bg }, true))
  );

  const customBgRow = createStudioColorRow({
    label: 'Цвет фона',
    value: cfgInit.customBgColor,
    onChange: (hex) => updateActiveConfig({ customBgColor: hex }),
  });
  secScene.body.appendChild(customBgRow.el);

  const lightingSelect = createFolioSelect({
    label: 'Свет',
    value: cfgInit.lightingMood,
    options: [
      { id: 'studio', label: 'Студийный' },
      { id: 'dramatic', label: 'Драматичный' },
      { id: 'daylight', label: 'Дневной' },
      { id: 'rim', label: 'Контровой' },
    ],
    onChange: (v) => updateActiveConfig({ lightingMood: v }, true),
  });
  secScene.body.appendChild(lightingSelect.el);

  // 9. OVERLAY
  const secOverlay = makeSection('overlay', 'Текст на сцене');
  const overlayToggleLabel = document.createElement('label');
  overlayToggleLabel.className =
    'flex items-center justify-between px-3 py-2 rounded-full border border-[#E2E2E6] cursor-pointer';
  overlayToggleLabel.innerHTML = `
    <span class="text-[12px] font-medium text-[#1D1D1F]">Показать титры</span>
    <input type="checkbox" class="js-ov-chk accent-[#1D1D1F] w-4 h-4 cursor-pointer" />
  `;
  const ovChk = overlayToggleLabel.querySelector('.js-ov-chk');
  ovChk.addEventListener('change', (e) =>
    updateActiveConfig({ overlayEnabled: e.target.checked }, true)
  );
  secOverlay.body.appendChild(overlayToggleLabel);

  const ovControlsWrap = document.createElement('div');
  ovControlsWrap.className = 'space-y-2 pt-1 hidden';
  ovControlsWrap.innerHTML = `
    <input type="text" placeholder="Заголовок титра" class="js-ov-text w-full h-8 px-3 rounded-full border border-[#E2E2E6] text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]" />
    <input type="text" placeholder="Подпись" class="js-ov-sub w-full h-8 px-3 rounded-full border border-[#E2E2E6] text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]" />
  `;
  const ovTextInput = ovControlsWrap.querySelector('.js-ov-text');
  const ovSubInput = ovControlsWrap.querySelector('.js-ov-sub');
  ovTextInput.addEventListener('input', (e) => updateActiveConfig({ overlayText: e.target.value }));
  ovSubInput.addEventListener('input', (e) => updateActiveConfig({ overlaySubtext: e.target.value }));

  const ovFontSeg = createPillSegmentGroup({
    options: [
      { id: 'display', label: 'Гротеск' },
      { id: 'editorial', label: 'Антиква' },
      { id: 'mono', label: 'Моно' },
    ],
    value: cfgInit.overlayFont,
    onChange: (v) => updateActiveConfig({ overlayFont: v }, true),
  });
  const ovPosSeg = createPillSegmentGroup({
    options: [
      { id: 'top', label: 'Сверху' },
      { id: 'center', label: 'Центр' },
      { id: 'bottom', label: 'Снизу' },
    ],
    value: cfgInit.overlayPosition,
    onChange: (v) => updateActiveConfig({ overlayPosition: v }, true),
  });
  const ovSizeSlider = createPillSlider({
    label: 'Кегль',
    value: cfgInit.overlaySize,
    min: 24,
    max: 96,
    step: 2,
    formatDisplay: (v) => `${v} px`,
    onChange: (v) => updateActiveConfig({ overlaySize: v }),
  });
  const ovColorRow = createStudioColorRow({
    label: 'Цвет титров',
    value: cfgInit.overlayColor,
    onChange: (hex) => updateActiveConfig({ overlayColor: hex }),
  });
  ovControlsWrap.append(ovFontSeg.el, ovPosSeg.el, ovSizeSlider.el, ovColorRow.el);
  secOverlay.body.appendChild(ovControlsWrap);

  // 10. MEDIA IN INSPECTOR
  const secMedia = makeSection('media', 'Медиа в кадре', `${cfgInit.selectedMediaIds.length}`);
  const cardAspectSelect = createFolioSelect({
    label: 'Формат обложки',
    value: cfgInit.cardAspect,
    options: [
      { id: 'natural', label: 'Естественный' },
      { id: '3:4', label: '3:4 Журнал' },
      { id: '4:5', label: '4:5 Книга' },
      { id: '1:1', label: '1:1 Квадрат' },
    ],
    onChange: (v) => updateActiveConfig({ cardAspect: v }, true),
  });
  const inspMediaGrid = document.createElement('div');
  inspMediaGrid.className = 'grid grid-cols-3 gap-1.5 pt-1';
  secMedia.body.append(cardAspectSelect.el, inspMediaGrid);

  // ==================== RENDERING DYNAMIC LISTS ====================
  function renderPresetsGrid() {
    const cfg = getConfig();
    const q = presetSearch.trim().toLowerCase();
    const filtered = MOTION_PRESETS.filter((p) => {
      const catMatch = presetCategory === 'all' || p.category === presetCategory;
      const textMatch =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });

    libCountEl.textContent = `${filtered.length} / ${MOTION_PRESETS.length}`;
    const coverUrls = getActiveMediaUrls(cfg);

    presetsGridEl.innerHTML = filtered
      .map((preset) => {
        const active = cfg.preset === preset.id;
        return `
        <button type="button" data-preset="${preset.id}" data-testid="preset-card-${preset.id}"
          class="js-preset-card group rounded-xl overflow-hidden border text-left transition-all cursor-pointer bg-white ${
            active ? 'border-[#1D1D1F] ring-1 ring-[#1D1D1F]' : 'border-[#E6E6EA] hover:border-[#B8B8C2]'
          }">
          <div class="aspect-[4/3] w-full overflow-hidden relative">
            ${presetVisualThumbHtml(preset, coverUrls)}
            <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white font-mono-tabular text-[9px] font-semibold">
              ${preset.dimensionLabel}
            </span>
          </div>
          <div class="px-2 py-1.5 flex items-center justify-between gap-1">
            <span class="text-[11.5px] font-semibold text-[#1D1D1F] truncate">${preset.name}</span>
            <span class="font-mono-tabular text-[10px] text-[#86868B] shrink-0">${preset.variationCount}</span>
          </div>
        </button>
      `;
      })
      .join('');

    presetsGridEl.querySelectorAll('.js-preset-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleSelectPreset(btn.dataset.preset);
        mobilePane = 'stage';
        syncPanes();
      });
    });
  }

  function renderMediaGrid() {
    const cfg = getConfig();
    const q = mediaSearch.trim().toLowerCase();
    const filtered = !q
      ? mediaLibrary
      : mediaLibrary.filter((m) => m.name.toLowerCase().includes(q));

    mediaGridEl.innerHTML = filtered
      .map((asset, idx) => {
        const selected = cfg.selectedMediaIds.includes(asset.id);
        return `
        <div class="rounded-xl overflow-hidden border transition-all bg-white ${
          selected ? 'border-[#1D1D1F]' : 'border-[#E6E6EA] opacity-70'
        }">
          <button type="button" data-toggle-media="${asset.id}" class="relative aspect-[3/4] w-full block overflow-hidden bg-[#141418] cursor-pointer">
            <img src="${escapeHtml(asset.url)}" alt="${escapeHtml(asset.name)}" class="w-full h-full object-cover" />
            <span class="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/75 text-white font-mono-tabular text-[10px] font-semibold flex items-center justify-center">${idx + 1}</span>
            ${
              selected
                ? `<span class="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center shadow-xs">${iconSvg('check', 'w-3 h-3')}</span>`
                : ''
            }
          </button>
          <div class="px-2 py-1.5 flex items-center justify-between gap-1">
            <span class="text-[11px] font-medium text-[#1D1D1F] truncate">${escapeHtml(asset.name)}</span>
            <button type="button" data-solo-media="${asset.id}" class="text-[10px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] shrink-0 cursor-pointer">Соло</button>
          </div>
        </div>
      `;
      })
      .join('');

    mediaGridEl.querySelectorAll('[data-toggle-media]').forEach((btn) => {
      btn.addEventListener('click', () => toggleMediaInCollection(btn.dataset.toggleMedia));
    });
    mediaGridEl.querySelectorAll('[data-solo-media]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const asset = mediaLibrary.find((m) => m.id === btn.dataset.soloMedia);
        if (!asset) return;
        if (asset.editionId) handleSelectEdition(asset.editionId);
        else updateActiveConfig({ customCoverDataUrl: asset.url }, true);
        showToast(`Главная обложка: ${asset.name}`);
      });
    });

    // Inspector 3-col media thumbnails
    inspMediaGrid.innerHTML = mediaLibrary
      .slice(0, 9)
      .map((item, idx) => {
        const selected = cfg.selectedMediaIds.includes(item.id);
        return `
        <button type="button" data-insp-media="${item.id}" class="relative aspect-[3/4] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
          selected ? 'border-[#1D1D1F]' : 'border-transparent opacity-45'
        }">
          <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.name)}" class="w-full h-full object-cover" />
          <span class="absolute bottom-1 left-1 w-4 h-4 rounded-full bg-black/75 text-white font-mono-tabular text-[9px] font-semibold flex items-center justify-center">${idx + 1}</span>
        </button>
      `;
      })
      .join('');
    inspMediaGrid.querySelectorAll('[data-insp-media]').forEach((btn) => {
      btn.addEventListener('click', () => toggleMediaInCollection(btn.dataset.inspMedia));
    });
  }

  function renderProjectsList() {
    if (savedProjects.length === 0) {
      projectsListEl.innerHTML = `
        <div class="rounded-2xl border border-dashed border-[#D8D8DF] p-5 text-center space-y-2">
          <div class="text-[#86868B] flex justify-center">${iconSvg('folderOpen', 'w-6 h-6')}</div>
          <div class="text-[12.5px] font-medium text-[#1D1D1F]">Нет сохранённых проектов</div>
          <p class="text-[11px] text-[#86868B] leading-relaxed">
            Нажмите «Сохранить», чтобы запомнить текущие настройки, обложки и маршрут камеры.
          </p>
        </div>
      `;
      return;
    }

    projectsListEl.innerHTML = savedProjects
      .map(
        (proj) => `
      <div class="rounded-xl border border-[#E6E6EA] bg-white p-2.5 hover:border-[#B8B8C2] transition-colors">
        <div class="flex items-start justify-between gap-2">
          <button type="button" data-load-proj="${escapeHtml(proj.id)}" class="text-left min-w-0 flex-1 cursor-pointer">
            <div class="text-[12.5px] font-semibold text-[#1D1D1F] truncate">${escapeHtml(proj.name)}</div>
            <div class="text-[11px] text-[#86868B] mt-0.5 font-mono-tabular">${escapeHtml(proj.shots[0]?.name ?? 'Сцена')} · ${escapeHtml(proj.updatedAt)}</div>
          </button>
          <button type="button" data-del-proj="${escapeHtml(proj.id)}" aria-label="Удалить проект" class="w-7 h-7 rounded-full flex items-center justify-center text-[#86868B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0">
            ${iconSvg('trash2', 'w-3.5 h-3.5')}
          </button>
        </div>
      </div>
    `
      )
      .join('');

    projectsListEl.querySelectorAll('[data-load-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const proj = savedProjects.find((p) => p.id === btn.dataset.loadProj);
        if (proj) handleLoadProject(proj);
      });
    });
    projectsListEl.querySelectorAll('[data-del-proj]').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteProject(btn.dataset.delProj));
    });
  }

  function syncPopovers() {
    exportMenu.classList.toggle('hidden', !exportMenuOpen);
    shortcutsMenu.classList.toggle('hidden', !shortcutsOpen);
    shortcutsBtn.className = `js-shortcuts-btn w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
      shortcutsOpen ? 'bg-[#1D1D1F] text-white' : 'text-[#525258] hover:bg-black/[0.05]'
    }`;
  }

  function syncPanes() {
    mpaneBtns.forEach((btn) => {
      const active = btn.dataset.mpane === mobilePane;
      btn.className = `js-mpane-btn flex-1 h-8 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
        active ? 'bg-[#1D1D1F] text-white' : 'bg-[#F4F4F7] text-[#525258]'
      }`;
    });

    leftAside.className = `js-left-aside ${
      mobilePane === 'library' ? 'flex w-full' : 'hidden'
    } lg:flex lg:w-[276px] shrink-0 bg-white border-r border-[#E6E6EA] flex-col min-h-0`;

    stageMain.className = `js-stage-main ${
      mobilePane === 'stage' ? 'flex' : 'hidden'
    } lg:flex flex-1 min-w-0 flex-col bg-[#E9EAF0] relative`;

    inspectorAside.className = `js-inspector-aside ${
      mobilePane === 'inspector' ? 'flex w-full' : 'hidden'
    } lg:flex lg:w-[320px] shrink-0 bg-white border-l border-[#E6E6EA] flex-col min-h-0`;

    updateStageFrameSize();
  }

  function syncLeftTabs() {
    ltabBtns.forEach((btn) => {
      const active = btn.dataset.ltab === leftTab;
      btn.className = `js-ltab-btn h-7 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
        active
          ? 'bg-white text-[#1D1D1F] shadow-xs border border-black/[0.06]'
          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
      }`;
    });
    paneLibrary.classList.toggle('hidden', leftTab !== 'library');
    paneMedia.classList.toggle('hidden', leftTab !== 'media');
    paneProjects.classList.toggle('hidden', leftTab !== 'projects');
  }

  function syncAll() {
    const cfg = getConfig();
    const presetMeta = getPresetMeta(cfg);

    // Top bar
    if (document.activeElement !== projectNameInput && projectNameInput.value !== cfg.projectName) {
      projectNameInput.value = cfg.projectName;
    }
    arBtns.forEach((btn) => {
      const active = btn.dataset.ar === cfg.aspectRatio;
      btn.className = `js-ar-btn h-6 px-2.5 rounded-full font-mono-tabular text-[11px] font-medium transition-all cursor-pointer ${
        active ? 'bg-[#1D1D1F] text-white shadow-xs' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
      }`;
    });
    undoBtn.disabled = historyPast.length === 0;
    redoBtn.disabled = historyFuture.length === 0;
    const isDarkStage = cfg.backgroundTheme === 'obsidian' || cfg.backgroundTheme === 'graphite';
    themeToggleBtn.title = isDarkStage ? 'Светлая сцена' : 'Тёмная сцена';
    exportTitle.textContent = `Экспорт сцены (${cfg.aspectRatio})`;

    // Stage top bar
    edPills.forEach((btn) => {
      const active = cfg.activeEditionId === btn.dataset.ed && !cfg.customCoverDataUrl;
      btn.className = `js-ed-pill shrink-0 h-7 pl-1 pr-2.5 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
        active
          ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
          : 'bg-white/90 text-[#1D1D1F] border-black/[0.08] hover:bg-white'
      }`;
    });
    camBtns.forEach((btn) => {
      const active = cfg.cameraPreset === btn.dataset.cam && cfg.cameraRoute.length < 2;
      btn.className = `js-cam-btn h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
        active ? 'bg-white text-[#1D1D1F] shadow-xs border border-black/[0.08]' : 'text-[#525258] hover:bg-white/60'
      }`;
    });
    const isOpen = cfg.openAngle > 20;
    const curSpread = Math.max(0, Math.min(2, Math.round(cfg.spreadIndex ?? 0)));
    const isReadZoom = cfg.cameraZoom >= 1.64 && cfg.cameraPreset === 'front';

    openBookBtn.className = `js-open-book-btn ml-0.5 h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
      isOpen
        ? 'oak-active-pill'
        : 'bg-white text-[#1D1D1F] border-black/[0.08] hover:bg-[#F5F5F7]'
    }`;
    openBookLabel.textContent = isOpen ? 'Закрыть книгу' : 'Открыть в 3D';

    readerBarEl.classList.toggle('hidden', !isOpen && cfg.preset !== 'flip');
    pagePrevBtn.disabled = curSpread <= 0;
    pageNextBtn.disabled = curSpread >= 2;
    spreadBtns.forEach((btn) => {
      const active = Number(btn.dataset.spread) === curSpread;
      btn.className = `js-spread-btn h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        active ? 'oak-active-pill' : 'text-[#525258] hover:bg-[#F4F4F7]'
      }`;
    });
    readZoomBtn.className = `js-read-zoom h-7 px-2.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
      isReadZoom
        ? 'oak-active-pill'
        : 'bg-white text-[#1D1D1F] border-black/[0.08] hover:bg-[#F4F4F7]'
    }`;
    readZoomBtn.textContent = isReadZoom ? 'Полный разворот' : 'Крупнее';

    playBtn.title = isPlaying ? 'Пауза анимации (Пробел)' : 'Запустить анимацию (Пробел)';
    playIconEl.innerHTML = iconSvg(isPlaying ? 'pause' : 'play', 'w-3 h-3');
    playLabelEl.textContent = isPlaying ? 'Пауза' : 'Старт';

    // Category pills
    libCatBtns.forEach((btn) => {
      const active = btn.dataset.cat === presetCategory;
      btn.className = `js-lib-cat h-6 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
        active ? 'bg-[#1D1D1F] text-white' : 'bg-[#F4F4F7] text-[#525258] hover:bg-[#EAEAEF]'
      }`;
    });

    // Inspector header & badges
    inspTitleEl.textContent = presetMeta.name;
    inspDimEl.textContent = presetMeta.dimensionLabel;
    secBook.setBadge(FORMAT_META[cfg.format].shortLabel);
    secCamera.setBadge(cfg.cameraRoute.length >= 2 ? `${cfg.cameraRoute.length} т.` : '');
    secMedia.setBadge(`${cfg.selectedMediaIds.length}`);

    // Inspector inputs
    fmtBtns.forEach((btn) => {
      const active = btn.dataset.fmt === cfg.format;
      btn.className = `js-fmt-btn h-7 px-2 rounded-full text-[11px] font-medium border transition-colors cursor-pointer truncate ${
        active
          ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
          : 'bg-white text-[#525258] border-[#E4E4E8] hover:border-[#B8B8C2]'
      }`;
    });
    ensembleSeg.update(cfg.ensembleMode);
    if (document.activeElement !== titleInput && titleInput.value !== cfg.title) titleInput.value = cfg.title;
    if (document.activeElement !== subtitleInput && subtitleInput.value !== cfg.subtitle) subtitleInput.value = cfg.subtitle;
    if (document.activeElement !== issueInput && issueInput.value !== cfg.issue) issueInput.value = cfg.issue;
    if (document.activeElement !== spineInput && spineInput.value !== cfg.spineText) spineInput.value = cfg.spineText;
    layoutSelect.update(cfg.layoutStyle);
    thicknessSlider.update(cfg.thickness);
    openAngleSlider.update(cfg.openAngle);
    paperSelect.update(cfg.paperFinish);
    coverColorRow.update(cfg.coverColor);
    spineColorRow.update(cfg.spineColor);
    accentColorRow.update(cfg.accentColor);
    ribbonChk.checked = cfg.ribbonBookmark;

    mediaFitSeg.update(cfg.mediaFit);
    scaleSlider.update(cfg.scale);
    spacingSlider.update(cfg.spacing);
    countSlider.update(cfg.ensembleMode === 'solo' ? 1 : cfg.itemCount);
    aspectScaleSlider.update(cfg.aspectScale);
    cornerRadiusSlider.update(cfg.cornerRadius);

    breathSlider.update(cfg.breathingGaps);
    driftSelect.update(cfg.steadyDrift);
    tiltSlider.update(cfg.tilt);
    waveSlider.update(cfg.waveDepth);
    orbitChk.checked = cfg.autoOrbit;

    camRouteWidget.update(cfg.cameraRoute);
    camZoomSlider.update(cfg.cameraZoom);
    fovSlider.update(cfg.fov);

    durSlider.update(cfg.loopDuration);
    speedSlider.update(cfg.speed);
    staggerSlider.update(cfg.stagger);
    dirSeg.update(cfg.direction);

    easeBtns.forEach((btn) => {
      const active = btn.dataset.ease === cfg.easing;
      btn.className = `js-ease-btn h-8 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer ${
        active
          ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
          : 'bg-white text-[#525258] border-[#E4E4E8] hover:border-[#B8B8C2]'
      }`;
    });

    bendSlider.update(cfg.bend);
    twistSlider.update(cfg.twist);
    warpSlider.update(cfg.warp);

    bgBtns.forEach((btn) => {
      const active = btn.dataset.bg === cfg.backgroundTheme;
      btn.className = `js-bg-btn h-8 px-2 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
        active ? 'border-[#1D1D1F] bg-[#F4F4F7] text-[#1D1D1F]' : 'border-[#E4E4E8] text-[#525258]'
      }`;
      if (btn.dataset.bg === 'custom') {
        btn.querySelector('.js-bg-dot').style.backgroundColor = cfg.customBgColor;
      }
    });
    customBgRow.el.classList.toggle('hidden', cfg.backgroundTheme !== 'custom');
    customBgRow.update(cfg.customBgColor);
    lightingSelect.update(cfg.lightingMood);

    ovChk.checked = cfg.overlayEnabled;
    ovControlsWrap.classList.toggle('hidden', !cfg.overlayEnabled);
    if (document.activeElement !== ovTextInput && ovTextInput.value !== cfg.overlayText) ovTextInput.value = cfg.overlayText;
    if (document.activeElement !== ovSubInput && ovSubInput.value !== cfg.overlaySubtext) ovSubInput.value = cfg.overlaySubtext;
    ovFontSeg.update(cfg.overlayFont);
    ovPosSeg.update(cfg.overlayPosition);
    ovSizeSlider.update(cfg.overlaySize);
    ovColorRow.update(cfg.overlayColor);

    cardAspectSelect.update(cfg.cardAspect);

    renderPresetsGrid();
    renderMediaGrid();
    renderProjectsList();
    updateStageFrameSize();
    stage3d.update(cfg, mediaLibrary, isPlaying);
  }

  // ==================== EVENT LISTENERS ====================
  rootContainer.querySelector('.js-back-btn').addEventListener('click', onBackHome);
  rootContainer.querySelector('.js-brand-btn').addEventListener('click', onBackHome);
  projectNameInput.addEventListener('input', (e) =>
    updateAllShotsAspectOrFps({ projectName: e.target.value })
  );
  arBtns.forEach((btn) =>
    btn.addEventListener('click', () => updateAllShotsAspectOrFps({ aspectRatio: btn.dataset.ar }))
  );
  undoBtn.addEventListener('click', handleUndo);
  redoBtn.addEventListener('click', handleRedo);
  shortcutsBtn.addEventListener('click', () => {
    shortcutsOpen = !shortcutsOpen;
    exportMenuOpen = false;
    syncPopovers();
  });
  themeToggleBtn.addEventListener('click', () => {
    const cfg = getConfig();
    const isDark = cfg.backgroundTheme === 'obsidian' || cfg.backgroundTheme === 'graphite';
    updateActiveConfig({ backgroundTheme: isDark ? 'alabaster' : 'obsidian' }, true);
  });
  rootContainer.querySelector('.js-save-btn').addEventListener('click', handleSaveProject);
  rootContainer.querySelector('.js-proj-save').addEventListener('click', handleSaveProject);
  rootContainer.querySelector('.js-insp-save').addEventListener('click', handleSaveProject);
  rootContainer.querySelector('.js-reset-shot').addEventListener('click', handleResetShot);

  exportBtn.addEventListener('click', () => {
    exportMenuOpen = !exportMenuOpen;
    shortcutsOpen = false;
    syncPopovers();
  });
  rootContainer.querySelector('.js-export-png').addEventListener('click', handleExportPNG);
  rootContainer.querySelector('.js-export-json').addEventListener('click', handleExportJSON);

  mpaneBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      mobilePane = btn.dataset.mpane;
      syncPanes();
    })
  );
  ltabBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      leftTab = btn.dataset.ltab;
      syncLeftTabs();
    })
  );

  presetSearchInput.addEventListener('input', (e) => {
    presetSearch = e.target.value;
    renderPresetsGrid();
  });
  libCatBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      presetCategory = btn.dataset.cat;
      syncAll();
    })
  );

  mediaSearchInput.addEventListener('input', (e) => {
    mediaSearch = e.target.value;
    renderMediaGrid();
  });
  rootContainer.querySelector('.js-media-file-top').addEventListener('change', (e) => {
    handleUploadFiles(e.target.files, 'library');
  });
  rootContainer.querySelector('.js-media-file-drop').addEventListener('change', (e) => {
    handleUploadFiles(e.target.files, 'library');
  });
  rootContainer.querySelector('.js-spread-file').addEventListener('change', (e) => {
    handleUploadFiles(e.target.files, 'spread');
  });

  dropzoneEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzoneEl.classList.add('border-[#1D1D1F]', 'bg-[#F2F2F6]');
    dropzoneEl.classList.remove('border-[#D4D4DA]', 'bg-[#FAFAFC]');
  });
  dropzoneEl.addEventListener('dragleave', () => {
    dropzoneEl.classList.remove('border-[#1D1D1F]', 'bg-[#F2F2F6]');
    dropzoneEl.classList.add('border-[#D4D4DA]', 'bg-[#FAFAFC]');
  });
  dropzoneEl.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzoneEl.classList.remove('border-[#1D1D1F]', 'bg-[#F2F2F6]');
    dropzoneEl.classList.add('border-[#D4D4DA]', 'bg-[#FAFAFC]');
    handleUploadFiles(e.dataTransfer.files, 'library');
  });

  edPills.forEach((btn) =>
    btn.addEventListener('click', () => handleSelectEdition(btn.dataset.ed))
  );
  camBtns.forEach((btn) =>
    btn.addEventListener('click', () =>
      updateActiveConfig({ cameraPreset: btn.dataset.cam, cameraRoute: [] }, true)
    )
  );
  openBookBtn.addEventListener('click', () => {
    const cfg = getConfig();
    if (cfg.preset !== 'flip' && cfg.ensembleMode !== 'solo') {
      openBookInReader(cfg.activeEditionId);
    } else {
      const opening = cfg.openAngle <= 20;
      updateActiveConfig(
        {
          openAngle: opening ? 142 : 0,
          cameraPreset: opening ? 'front' : cfg.cameraPreset,
          cameraZoom: opening ? 1.42 : 1.0,
        },
        true
      );
    }
  });
  pagePrevBtn.addEventListener('click', () => {
    const curSpread = Math.max(0, Math.min(2, Math.round(getConfig().spreadIndex ?? 0)));
    if (curSpread > 0) setSpread(curSpread - 1);
  });
  pageNextBtn.addEventListener('click', () => {
    const curSpread = Math.max(0, Math.min(2, Math.round(getConfig().spreadIndex ?? 0)));
    if (curSpread < 2) setSpread(curSpread + 1);
  });
  spreadBtns.forEach((btn) =>
    btn.addEventListener('click', () => setSpread(Number(btn.dataset.spread || '0')))
  );
  readZoomBtn.addEventListener('click', () => {
    const cfg = getConfig();
    const isClose = cfg.cameraZoom >= 1.64 && cfg.cameraPreset === 'front';
    updateActiveConfig(
      {
        cameraPreset: 'front',
        cameraZoom: isClose ? 1.42 : 1.76,
        openAngle: cfg.openAngle > 20 ? cfg.openAngle : 142,
      },
      true
    );
  });
  playBtn.addEventListener('click', () => {
    isPlaying = !isPlaying;
    syncAll();
  });

  const onKeyDown = (e) => {
    const target = e.target;
    const isInput =
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
    if (isInput) return;

    if (e.code === 'Space') {
      e.preventDefault();
      isPlaying = !isPlaying;
      syncAll();
    } else if (e.code === 'ArrowRight') {
      const cfg = getConfig();
      const curSpread = Math.max(0, Math.min(2, Math.round(cfg.spreadIndex ?? 0)));
      if (cfg.openAngle > 20 && curSpread < 2) {
        e.preventDefault();
        setSpread(curSpread + 1);
      }
    } else if (e.code === 'ArrowLeft') {
      const cfg = getConfig();
      const curSpread = Math.max(0, Math.min(2, Math.round(cfg.spreadIndex ?? 0)));
      if (cfg.openAngle > 20 && curSpread > 0) {
        e.preventDefault();
        setSpread(curSpread - 1);
      }
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
    } else if (e.key.toLowerCase() === 'r') {
      stage3d.resetCamera();
    } else if (e.key === 'Escape') {
      exportMenuOpen = false;
      shortcutsOpen = false;
      syncPopovers();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  syncPanes();
  syncLeftTabs();
  syncPopovers();
  syncAll();

  return {
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(toastTimer);
      ro.disconnect();
      stage3d.destroy();
    },
  };
}
