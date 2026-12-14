import { CURATED_EDITIONS } from './editions.js';

export function folioLogoMarkHtml(className = 'w-6 h-6') {
  return `
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" class="${className}">
      <rect width="28" height="28" rx="7" fill="#1D1D1F" />
      <path d="M7.5 8.5C9.8 8.5 11.8 9.2 13.3 10.4V20.2C11.8 19.1 9.8 18.5 7.5 18.5V8.5Z" fill="#FFFFFF" />
      <path d="M20.5 8.5C18.2 8.5 16.2 9.2 14.7 10.4V20.2C16.2 19.1 18.2 18.5 20.5 18.5V8.5Z" fill="#FFFFFF" fill-opacity="0.72" />
    </svg>
  `;
}

const DEFAULT_COVERS = CURATED_EDITIONS.map((e) => e.imageUrl);

export function presetVisualThumbHtml(preset, coverUrls = DEFAULT_COVERS) {
  const c = (idx) => coverUrls[idx % coverUrls.length] ?? DEFAULT_COVERS[idx % DEFAULT_COVERS.length];

  switch (preset.thumbStyle) {
    case 'row':
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden flex items-center justify-center gap-1.5 px-1.5">
          ${[0, 1, 2, 3]
            .map(
              (i) => `
            <img src="${c(i)}" alt="" loading="lazy"
              class="w-[26%] aspect-[3/4] object-cover rounded-[3px] shadow-md border border-white/10"
              style="transform: perspective(180px) rotateY(${(i - 1.5) * -9}deg) translateY(${i % 2 === 0 ? -2 : 2}px)" />`
            )
            .join('')}
        </div>
      `;

    case 'grid': {
      const tr =
        preset.id === 'mosaic'
          ? 'rotate(-16deg) scale(1.06)'
          : preset.id === 'bento'
            ? 'scale(0.95)'
            : 'perspective(220px) rotateX(12deg)';
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden flex items-center justify-center">
          <div class="grid grid-cols-3 gap-1 w-[84%]" style="transform: ${tr}">
            ${[0, 1, 2, 3, 4, 5]
              .map(
                (i) =>
                  `<img src="${c(i)}" alt="" loading="lazy" class="w-full aspect-[3/4] object-cover rounded-[2px] border border-white/10" />`
              )
              .join('')}
          </div>
        </div>
      `;
    }

    case 'ring': {
      const items = [
        { i: 0, left: '12%', top: '34%', scale: 0.78, z: 1, rot: -26 },
        { i: 1, left: '66%', top: '34%', scale: 0.78, z: 1, rot: 26 },
        { i: 2, left: '39%', top: '14%', scale: 0.62, z: 0, rot: 0 },
        { i: 3, left: '36%', top: '26%', scale: 1.05, z: 3, rot: 0 },
      ];
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden flex items-center justify-center">
          <div class="absolute w-[78%] h-[40%] rounded-full border border-white/15"></div>
          ${items
            .map(
              (item) => `
            <img src="${c(item.i)}" alt="" loading="lazy"
              class="absolute w-[27%] aspect-[3/4] object-cover rounded-[3px] shadow-lg border border-white/15"
              style="left: ${item.left}; top: ${item.top}; z-index: ${item.z}; transform: scale(${item.scale}) perspective(160px) rotateY(${item.rot}deg)" />`
            )
            .join('')}
        </div>
      `;
    }

    case 'tunnel':
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden flex items-center justify-center">
          ${[0, 1, 2, 3]
            .map((depth) => {
              const scale = 0.42 + depth * 0.2;
              const x = (depth - 1.5) * 14;
              return `
              <img src="${c(depth)}" alt="" loading="lazy"
                class="absolute w-[34%] aspect-[3/4] object-cover rounded-[3px] shadow-lg border border-white/15"
                style="transform: translateX(${x}px) scale(${scale}) perspective(160px) rotateY(-18deg); opacity: ${0.45 + depth * 0.18}; z-index: ${depth}" />`;
            })
            .join('')}
        </div>
      `;

    case 'fan':
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden flex items-center justify-center">
          ${[-2, -1, 0, 1, 2]
            .map(
              (offset, idx) => `
            <img src="${c(idx)}" alt="" loading="lazy"
              class="absolute w-[30%] aspect-[3/4] object-cover rounded-[3px] shadow-lg border border-white/15"
              style="transform: translateX(${offset * 14}px) translateY(${Math.abs(offset) * 3}px) rotate(${offset * 10}deg) scale(${1 - Math.abs(offset) * 0.08}); z-index: ${5 - Math.abs(offset)}" />`
            )
            .join('')}
        </div>
      `;

    case 'flip':
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden flex items-center justify-center">
          <div class="relative flex items-center justify-center">
            <img src="${c(0)}" alt="" loading="lazy"
              class="w-[34px] h-[46px] object-cover rounded-l-[3px] border border-white/20 shadow-md"
              style="transform: perspective(160px) rotateY(22deg) translateX(2px)" />
            <div class="w-[3px] h-[46px] bg-white/75"></div>
            <img src="${c(2)}" alt="" loading="lazy"
              class="w-[34px] h-[46px] object-cover rounded-r-[3px] border border-white/20 shadow-md"
              style="transform: perspective(160px) rotateY(-22deg) translateX(-2px)" />
          </div>
        </div>
      `;

    case 'gravity': {
      const items = [
        { i: 0, left: '10%', top: '12%', rot: -16 },
        { i: 1, left: '38%', top: '34%', rot: 11 },
        { i: 2, left: '64%', top: '14%', rot: 18 },
        { i: 3, left: '24%', top: '52%', rot: -8 },
      ];
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden">
          ${items
            .map(
              (item) => `
            <img src="${c(item.i)}" alt="" loading="lazy"
              class="absolute w-[25%] aspect-[3/4] object-cover rounded-[3px] shadow-md border border-white/15"
              style="left: ${item.left}; top: ${item.top}; transform: rotate(${item.rot}deg)" />`
            )
            .join('')}
        </div>
      `;
    }

    case 'cascade':
    default: {
      const items = [
        { i: 0, left: '8%', top: '42%', scale: 0.72, rot: -12 },
        { i: 1, left: '28%', top: '18%', scale: 0.86, rot: -4 },
        { i: 2, left: '50%', top: '30%', scale: 0.96, rot: 6 },
        { i: 3, left: '70%', top: '14%', scale: 0.78, rot: 14 },
      ];
      return `
        <div class="relative w-full h-full bg-[#0E0E11] overflow-hidden">
          ${items
            .map(
              (item) => `
            <img src="${c(item.i)}" alt="" loading="lazy"
              class="absolute w-[26%] aspect-[3/4] object-cover rounded-[3px] shadow-lg border border-white/15"
              style="left: ${item.left}; top: ${item.top}; transform: scale(${item.scale}) rotate(${item.rot}deg)" />`
            )
            .join('')}
        </div>
      `;
    }
  }
}
