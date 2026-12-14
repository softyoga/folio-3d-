import { iconSvg } from './icons.js';

const GRID_SIZE = 5;

const QUICK_ROUTES = [
  {
    label: 'Диагональ',
    stops: [
      { col: 0, row: 4 },
      { col: 2, row: 2 },
      { col: 4, row: 0 },
    ],
  },
  {
    label: 'Орбита',
    stops: [
      { col: 1, row: 1 },
      { col: 3, row: 1 },
      { col: 3, row: 3 },
      { col: 1, row: 3 },
    ],
  },
  {
    label: 'Зигзаг',
    stops: [
      { col: 0, row: 2 },
      { col: 2, row: 0 },
      { col: 4, row: 2 },
      { col: 2, row: 4 },
    ],
  },
];

const toSvgCoord = (idx) => 10 + idx * 20;

export function mountCameraRouteWidget(container, initialStops, onChange) {
  let currentStops = initialStops || [];

  container.innerHTML = `
    <div class="space-y-2.5" data-testid="camera-route-widget">
      <div class="flex items-center justify-between">
        <span class="text-[12px] font-medium text-[#1D1D1F]">Маршрут камеры</span>
        <span class="js-cam-count font-mono-tabular text-[11px] text-[#6E6E73]">Статично</span>
      </div>
      <div class="relative rounded-2xl border border-[#E4E4E8] bg-[#FAFAFC] p-2.5">
        <div class="relative aspect-square w-full">
          <svg viewBox="0 0 100 100" class="js-cam-svg pointer-events-none absolute inset-0 w-full h-full z-10 hidden" aria-hidden="true">
            <polyline class="js-cam-poly" fill="none" stroke="#1D1D1F" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" points="" />
            <line class="js-cam-return" x1="0" y1="0" x2="0" y2="0" stroke="#1D1D1F" stroke-opacity="0.32" stroke-width="1.25" stroke-dasharray="2.5 2.5" />
          </svg>
          <div class="grid grid-cols-5 grid-rows-5 gap-1.5 w-full h-full relative z-20">
            ${Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => {
              const row = Math.floor(i / GRID_SIZE);
              const col = i % GRID_SIZE;
              return `
                <button type="button" data-col="${col}" data-row="${row}" data-testid="camera-node-${col}-${row}"
                  aria-label="Точка камеры ${col + 1},${row + 1}"
                  class="js-cam-node relative rounded-lg border transition-all flex items-center justify-center cursor-pointer bg-white/90 border-[#E6E6EB] hover:border-[#1D1D1F]/40 text-[#86868B]"></button>
              `;
            }).join('')}
          </div>
        </div>
        <div class="mt-2.5 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1 flex-wrap">
            ${QUICK_ROUTES.map(
              (route, idx) => `
              <button type="button" data-quick="${idx}" class="js-cam-quick px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-white border border-[#E4E4E8] text-[#525258] hover:border-[#1D1D1F]/40 hover:text-[#1D1D1F] transition-colors cursor-pointer">
                ${route.label}
              </button>`
            ).join('')}
          </div>
          <button type="button" class="js-cam-reset inline-flex items-center gap-1 text-[11px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] disabled:opacity-35 transition-colors cursor-pointer shrink-0">
            ${iconSvg('rotateCcw', 'w-3 h-3')}
            Сбросить
          </button>
        </div>
      </div>
      <p class="text-[11px] text-[#86868B] leading-snug">
        Кликайте по ячейкам 5×5, чтобы задать плавный цикл движения камеры.
      </p>
    </div>
  `;

  const countEl = container.querySelector('.js-cam-count');
  const svgEl = container.querySelector('.js-cam-svg');
  const polyEl = container.querySelector('.js-cam-poly');
  const returnEl = container.querySelector('.js-cam-return');
  const nodeBtns = Array.from(container.querySelectorAll('.js-cam-node'));
  const quickBtns = Array.from(container.querySelectorAll('.js-cam-quick'));
  const resetBtn = container.querySelector('.js-cam-reset');

  function render(stops) {
    currentStops = stops || [];
    const len = currentStops.length;
    countEl.textContent =
      len === 0
        ? 'Статично'
        : `${len} ${len === 1 ? 'точка' : len < 5 ? 'точки' : 'точек'}`;

    resetBtn.disabled = len === 0;

    if (len >= 2) {
      svgEl.classList.remove('hidden');
      polyEl.setAttribute(
        'points',
        currentStops.map((s) => `${toSvgCoord(s.col)},${toSvgCoord(s.row)}`).join(' ')
      );
      returnEl.setAttribute('x1', String(toSvgCoord(currentStops[len - 1].col)));
      returnEl.setAttribute('y1', String(toSvgCoord(currentStops[len - 1].row)));
      returnEl.setAttribute('x2', String(toSvgCoord(currentStops[0].col)));
      returnEl.setAttribute('y2', String(toSvgCoord(currentStops[0].row)));
    } else {
      svgEl.classList.add('hidden');
    }

    nodeBtns.forEach((btn) => {
      const col = Number(btn.dataset.col);
      const row = Number(btn.dataset.row);
      const stopIndices = currentStops
        .map((s, idx) => (s.col === col && s.row === row ? idx + 1 : -1))
        .filter((n) => n > 0);
      const isSelected = stopIndices.length > 0;
      const isCenter = col === 2 && row === 2;

      btn.className = `js-cam-node relative rounded-lg border transition-all flex items-center justify-center cursor-pointer ${
        isSelected
          ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white shadow-xs'
          : isCenter
            ? 'bg-white border-[#D4D4DA] hover:border-[#1D1D1F]/50 text-[#1D1D1F]'
            : 'bg-white/90 border-[#E6E6EB] hover:border-[#1D1D1F]/40 text-[#86868B]'
      }`;

      if (isSelected) {
        btn.innerHTML = `<span class="font-mono-tabular text-[11px] font-semibold">${stopIndices[stopIndices.length - 1]}</span>`;
      } else {
        btn.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${isCenter ? 'bg-[#1D1D1F]/35' : 'bg-[#1D1D1F]/14'}"></span>`;
      }
    });
  }

  nodeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = Number(btn.dataset.col);
      const row = Number(btn.dataset.row);
      const prev = currentStops;
      const last = prev[prev.length - 1];
      let next;
      if (last && last.col === col && last.row === row) {
        next = prev.slice(0, -1);
      } else if (prev.length >= 8) {
        next = [...prev.slice(1), { col, row }];
      } else {
        next = [...prev, { col, row }];
      }
      onChange(next);
    });
  });

  quickBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      onChange(QUICK_ROUTES[idx].stops.map((s) => ({ ...s })));
    });
  });

  resetBtn.addEventListener('click', () => {
    onChange([]);
  });

  render(initialStops);

  return { update: render };
}
