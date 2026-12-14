import { iconSvg } from './icons.js';

export function createPillSlider({ label, value, min, max, step, formatDisplay, onChange }) {
  const wrapper = document.createElement('div');
  wrapper.className =
    'relative h-9 rounded-full border border-[#E2E2E6] bg-white hover:border-[#C8C8D0] transition-colors overflow-hidden select-none';

  wrapper.innerHTML = `
    <div class="js-fill pointer-events-none absolute inset-y-0 left-0 bg-[#F2F2F6] transition-[width] duration-75" style="width: 0%"></div>
    <div class="js-thumb pointer-events-none absolute top-1.5 bottom-1.5 w-[2px] rounded-full bg-[#1D1D1F]/28" style="left: 0%"></div>
    <div class="pointer-events-none relative z-10 h-full px-1.5 pr-3 flex items-center justify-between gap-2">
      <span class="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F4F4F7] border border-black/[0.04] text-[11.5px] font-medium text-[#1D1D1F] truncate">${label}</span>
      <span class="js-val font-mono-tabular text-[11.5px] font-medium text-[#1D1D1F] shrink-0"></span>
    </div>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}"
      class="js-input absolute inset-0 z-20 w-full h-full opacity-0 cursor-ew-resize" />
  `;

  const fillEl = wrapper.querySelector('.js-fill');
  const thumbEl = wrapper.querySelector('.js-thumb');
  const valEl = wrapper.querySelector('.js-val');
  const inputEl = wrapper.querySelector('.js-input');

  function update(nextVal) {
    const ratio = max > min ? Math.max(0, Math.min(1, (nextVal - min) / (max - min))) : 0;
    fillEl.style.width = `${ratio * 100}%`;
    thumbEl.style.left = `calc(${ratio * 100}% - 1px)`;
    valEl.textContent = formatDisplay(nextVal);
    if (document.activeElement !== inputEl) {
      inputEl.value = String(nextVal);
    }
  }

  inputEl.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    update(v);
    onChange(v);
  });

  update(value);
  return { el: wrapper, update };
}

export function createPillSegmentGroup({ label, options, value, onChange }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-1.5';
  wrapper.innerHTML = `
    ${label ? `<div class="text-[11.5px] font-medium text-[#6E6E73] px-0.5">${label}</div>` : ''}
    <div class="js-group grid auto-cols-fr grid-flow-col gap-1 p-1 rounded-full bg-[#F3F3F6] border border-[#E6E6EB]">
      ${options
        .map(
          (opt) => `
        <button type="button" data-val="${opt.id}" class="js-seg-btn h-7 px-2 rounded-full text-[11.5px] font-medium transition-all truncate cursor-pointer">
          ${opt.label}
        </button>`
        )
        .join('')}
    </div>
  `;

  const btns = Array.from(wrapper.querySelectorAll('.js-seg-btn'));
  function update(nextVal) {
    btns.forEach((btn) => {
      const active = btn.dataset.val === nextVal;
      btn.className = `js-seg-btn h-7 px-2 rounded-full text-[11.5px] font-medium transition-all truncate cursor-pointer ${
        active
          ? 'bg-white text-[#1D1D1F] shadow-xs border border-black/[0.06]'
          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
      }`;
    });
  }

  btns.forEach((btn) => {
    btn.addEventListener('click', () => onChange(btn.dataset.val));
  });

  update(value);
  return { el: wrapper, update };
}

export function createFolioSelect({ label, value, options, onChange }) {
  const wrapper = document.createElement('label');
  wrapper.className =
    'flex items-center justify-between gap-2 h-9 pl-1.5 pr-3 rounded-full border border-[#E2E2E6] bg-white hover:border-[#C8C8D0] transition-colors';
  wrapper.innerHTML = `
    <span class="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F4F4F7] border border-black/[0.04] text-[11.5px] font-medium text-[#1D1D1F] shrink-0">${label}</span>
    <select class="js-select flex-1 min-w-0 bg-transparent text-right text-[12px] font-medium text-[#1D1D1F] focus:outline-none cursor-pointer">
      ${options.map((opt) => `<option value="${opt.id}">${opt.label}</option>`).join('')}
    </select>
  `;

  const selectEl = wrapper.querySelector('.js-select');
  selectEl.value = value;
  selectEl.addEventListener('change', (e) => onChange(e.target.value));

  return {
    el: wrapper,
    update(nextVal) {
      if (selectEl.value !== nextVal) selectEl.value = nextVal;
    },
  };
}

export function createStudioColorRow({ label, value, onChange }) {
  const wrapper = document.createElement('label');
  wrapper.className =
    'flex items-center justify-between gap-2 h-9 pl-1.5 pr-2.5 rounded-full border border-[#E2E2E6] bg-white hover:border-[#C8C8D0] transition-colors cursor-pointer';
  wrapper.innerHTML = `
    <span class="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F4F4F7] border border-black/[0.04] text-[11.5px] font-medium text-[#1D1D1F]">${label}</span>
    <div class="flex items-center gap-2">
      <span class="js-hex font-mono-tabular text-[11px] text-[#6E6E73] uppercase">${value}</span>
      <span class="js-swatch relative w-5 h-5 rounded-full border border-black/15 overflow-hidden shrink-0" style="background-color: ${value}">
        <input type="color" value="${value}" aria-label="${label}" class="js-color absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
      </span>
    </div>
  `;

  const hexEl = wrapper.querySelector('.js-hex');
  const swatchEl = wrapper.querySelector('.js-swatch');
  const colorEl = wrapper.querySelector('.js-color');

  function update(nextHex) {
    hexEl.textContent = nextHex;
    swatchEl.style.backgroundColor = nextHex;
    if (document.activeElement !== colorEl) {
      colorEl.value = nextHex;
    }
  }

  colorEl.addEventListener('input', (e) => {
    const hex = e.target.value;
    update(hex);
    onChange(hex);
  });

  return { el: wrapper, update };
}

export function createInspectorSection({ title, open = false, badge = '', onToggle }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'border-b border-[#EBEBEF]';

  wrapper.innerHTML = `
    <button type="button" aria-expanded="${open}" class="js-sec-btn w-full flex items-center justify-between py-3 px-4 text-left hover:bg-[#FAFAFC] transition-colors cursor-pointer">
      <div class="flex items-center gap-2">
        <span class="text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[#6E6E73]">${title}</span>
        <span class="js-sec-badge px-1.5 py-0.5 rounded text-[9.5px] font-mono-tabular font-medium bg-[#F1F1F5] text-[#525258] ${badge ? '' : 'hidden'}">${badge}</span>
      </div>
      <span class="js-sec-icon text-[#86868B]">${iconSvg(open ? 'chevronDown' : 'chevronRight', 'w-3.5 h-3.5')}</span>
    </button>
    <div class="js-sec-body px-4 pb-4 space-y-2 ${open ? '' : 'hidden'}"></div>
  `;

  const btnEl = wrapper.querySelector('.js-sec-btn');
  const badgeEl = wrapper.querySelector('.js-sec-badge');
  const iconEl = wrapper.querySelector('.js-sec-icon');
  const bodyEl = wrapper.querySelector('.js-sec-body');

  btnEl.addEventListener('click', onToggle);

  return {
    el: wrapper,
    body: bodyEl,
    setOpen(isOpen) {
      btnEl.setAttribute('aria-expanded', String(isOpen));
      iconEl.innerHTML = iconSvg(isOpen ? 'chevronDown' : 'chevronRight', 'w-3.5 h-3.5');
      bodyEl.classList.toggle('hidden', !isOpen);
    },
    setBadge(nextBadge) {
      if (nextBadge) {
        badgeEl.textContent = nextBadge;
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
      }
    },
  };
}
