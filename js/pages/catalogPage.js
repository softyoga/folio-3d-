import { apiRequest, escapeHtml, FORMAT_LABELS, renderStars, showToast } from '../api.js';
import { mountPageShell, renderDbNoticeHtml } from '../layout.js';

const rootEl = document.getElementById('catalog-root');
let session = null;
let categories = [];
const state = {
  q: new URLSearchParams(window.location.search).get('q') || '',
  category: new URLSearchParams(window.location.search).get('category') || 'all',
  format: new URLSearchParams(window.location.search).get('format') || 'all',
  sort: new URLSearchParams(window.location.search).get('sort') || 'popular',
  page: 1,
};

function renderShell() {
  rootEl.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:28px;">
      <div>
        <span class="folio-eyebrow">PostgreSQL · Каталог из БД</span>
        <h1 class="folio-title" style="margin-top:12px;">
          Библиотека <span class="folio-title-serif">изданий</span>
        </h1>
        <p class="folio-subtitle" style="margin-top:10px;">
          Поиск, фильтрация по категориям и форматам, просмотр карточек, отзывы и запуск любого учебника в интерактивной 3D-студии.
        </p>
      </div>
      ${session?.user?.role === 'admin'
        ? `<a href="/admin.html#editions" class="folio-btn folio-btn-ochre">+ Добавить издание</a>`
        : `<a href="/studio.html?preset=flip" class="folio-btn folio-btn-primary">Открыть 3D-Студию →</a>`}
    </div>

    <div id="catalog-db-notice"></div>

    <section class="folio-card-flat" style="padding:18px;margin-bottom:22px;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;align-items:end;">
        <div style="grid-column: span 2; min-width: 220px;">
          <label class="folio-label" for="cat-search">Поиск по названию, описанию или курсу</label>
          <input id="cat-search" class="folio-input" type="search" placeholder="Например: агрономия, МТЗ, гидропоника..." value="${escapeHtml(state.q)}" />
        </div>
        <div>
          <label class="folio-label" for="cat-format">Формат</label>
          <select id="cat-format" class="folio-select">
            <option value="all">Все форматы</option>
            ${Object.entries(FORMAT_LABELS)
              .map(([k, v]) => `<option value="${k}" ${state.format === k ? 'selected' : ''}>${v}</option>`)
              .join('')}
          </select>
        </div>
        <div>
          <label class="folio-label" for="cat-sort">Сортировка</label>
          <select id="cat-sort" class="folio-select">
            <option value="popular" ${state.sort === 'popular' ? 'selected' : ''}>По популярности</option>
            <option value="rating_desc" ${state.sort === 'rating_desc' ? 'selected' : ''}>По рейтингу</option>
            <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Сначала новые</option>
            <option value="year_desc" ${state.sort === 'year_desc' ? 'selected' : ''}>По году выпуска</option>
            <option value="title_asc" ${state.sort === 'title_asc' ? 'selected' : ''}>По алфавиту</option>
          </select>
        </div>
      </div>

      <div id="cat-chips" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;"></div>
    </section>

    <div id="catalog-meta" style="font-size:13px;color:var(--folio-muted);margin-bottom:14px;"></div>
    <section id="catalog-grid" class="folio-grid"></section>
    <div id="catalog-pagination" style="display:flex;justify-content:center;gap:8px;margin-top:32px;"></div>
  `;

  let searchTimer = 0;
  document.getElementById('cat-search').addEventListener('input', (e) => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.q = e.target.value.trim();
      state.page = 1;
      loadEditions();
    }, 240);
  });
  document.getElementById('cat-format').addEventListener('change', (e) => {
    state.format = e.target.value;
    state.page = 1;
    loadEditions();
  });
  document.getElementById('cat-sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    state.page = 1;
    loadEditions();
  });
}

function renderCategoryChips() {
  const chipsEl = document.getElementById('cat-chips');
  if (!chipsEl) return;
  const allChip = `<button type="button" data-cat="all" class="folio-pill-chip ${state.category === 'all' ? 'is-active' : ''}">Все категории</button>`;
  const items = categories
    .map(
      (c) => `<button type="button" data-cat="${escapeHtml(c.slug)}" class="folio-pill-chip ${state.category === c.slug ? 'is-active' : ''}">${escapeHtml(c.name)} <span style="opacity:0.7">(${c.editions_count})</span></button>`
    )
    .join('');
  chipsEl.innerHTML = allChip + items;
  chipsEl.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.category = btn.dataset.cat;
      state.page = 1;
      renderCategoryChips();
      loadEditions();
    });
  });
}

function renderEditionCard(ed) {
  const ratingText = ed.avg_rating !== null ? `<span class="folio-stars">${renderStars(ed.avg_rating)}</span> ${ed.avg_rating.toFixed(1)}` : 'Нет оценок';
  const favLabel = ed.is_favorite ? '★ В избранном' : '☆ В избранное';
  const favClass = ed.is_favorite ? 'folio-btn-ochre' : 'folio-btn-outline';

  return `
    <article class="folio-book-card">
      <a href="/edition.html?slug=${encodeURIComponent(ed.slug)}" class="folio-book-cover-wrap">
        <img src="${escapeHtml(ed.image_url)}" alt="${escapeHtml(ed.title)}" loading="lazy" />
        <span style="position:absolute;top:12px;left:12px;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:600;background:rgba(252,250,245,0.92);color:var(--folio-green);backdrop-filter:blur(6px);">
          ${escapeHtml(ed.category_name)}
        </span>
        <span style="position:absolute;bottom:12px;right:12px;width:18px;height:18px;border-radius:9999px;border:2px solid #fff;background:${escapeHtml(ed.cover_color)};box-shadow:0 2px 6px rgba(0,0,0,0.25);" title="Цвет обложки"></span>
      </a>
      <div style="padding:18px;display:flex;flex-direction:column;gap:10px;flex:1;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:var(--folio-muted);">
          <span>${escapeHtml(ed.issue || FORMAT_LABELS[ed.format] || ed.format)}</span>
          <span class="folio-mono">${ed.publication_year} · ${ed.views_count} просм.</span>
        </div>
        <a href="/edition.html?slug=${encodeURIComponent(ed.slug)}" style="font-size:19px;font-weight:700;letter-spacing:-0.02em;color:var(--folio-ink);">
          ${escapeHtml(ed.title)}
        </a>
        <p style="font-size:13.5px;line-height:1.45;color:var(--folio-muted);flex:1;">
          ${escapeHtml(ed.subtitle || ed.description.slice(0, 110))}
        </p>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--folio-muted);padding-top:6px;border-top:1px solid rgba(24,28,23,0.07);">
          <span>${ratingText} (${ed.reviews_count})</span>
          <span>${ed.page_count} стр.</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
          <a href="/edition.html?slug=${encodeURIComponent(ed.slug)}" class="folio-btn folio-btn-primary folio-btn-sm" style="flex:1">Подробнее</a>
          <a href="/studio.html?preset=flip&edition=${encodeURIComponent(ed.slug)}" class="folio-btn folio-btn-dark folio-btn-sm">3D</a>
          <button type="button" data-fav-id="${ed.id}" data-fav-active="${ed.is_favorite ? '1' : '0'}" class="folio-btn ${favClass} folio-btn-sm" title="Добавить в избранное">${favLabel}</button>
        </div>
      </div>
    </article>
  `;
}

async function loadEditions() {
  const gridEl = document.getElementById('catalog-grid');
  const metaEl = document.getElementById('catalog-meta');
  const pagEl = document.getElementById('catalog-pagination');
  gridEl.innerHTML = '<div style="grid-column:1/-1;padding:40px;text-align:center;color:var(--folio-muted);">Загрузка каталога из PostgreSQL…</div>';

  try {
    const qs = new URLSearchParams({
      q: state.q,
      category: state.category,
      format: state.format,
      sort: state.sort,
      page: String(state.page),
      limit: '9',
    });
    const data = await apiRequest(`/api/editions?${qs.toString()}`);
    const items = data.editions || [];
    const pg = data.pagination || { page: 1, totalPages: 1, total: items.length };

    metaEl.textContent = `Найдено изданий: ${pg.total}`;
    if (items.length === 0) {
      gridEl.innerHTML = `
        <div class="folio-card-flat" style="grid-column:1/-1;padding:48px;text-align:center;">
          <div style="font-size:18px;font-weight:700;margin-bottom:8px;">По заданным фильтрам ничего не найдено</div>
          <p style="font-size:14px;color:var(--folio-muted);">Попробуйте изменить поисковый запрос или выбрать другую категорию.</p>
        </div>`;
      pagEl.innerHTML = '';
      return;
    }

    gridEl.innerHTML = items.map(renderEditionCard).join('');
    gridEl.querySelectorAll('[data-fav-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!session?.user) {
          showToast('Войдите в систему, чтобы сохранять издания в избранное', 'error');
          window.setTimeout(() => { window.location.href = '/auth.html'; }, 700);
          return;
        }
        const id = btn.dataset.favId;
        const isActive = btn.dataset.favActive === '1';
        try {
          await apiRequest(`/api/favorites/${id}`, { method: isActive ? 'DELETE' : 'POST' });
          showToast(isActive ? 'Удалено из избранного' : 'Добавлено в избранное', 'success');
          loadEditions();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    if (pg.totalPages > 1) {
      pagEl.innerHTML = Array.from({ length: pg.totalPages }, (_, i) => i + 1)
        .map(
          (p) => `<button type="button" data-page="${p}" class="folio-pill-chip ${p === pg.page ? 'is-active' : ''}">${p}</button>`
        )
        .join('');
      pagEl.querySelectorAll('[data-page]').forEach((b) => {
        b.addEventListener('click', () => {
          state.page = Number(b.dataset.page);
          loadEditions();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
    } else {
      pagEl.innerHTML = '';
    }
  } catch (err) {
    document.getElementById('catalog-db-notice').innerHTML = renderDbNoticeHtml(err.message);
    gridEl.innerHTML = '';
    metaEl.textContent = '';
  }
}

async function init() {
  session = await mountPageShell({ active: 'catalog' });
  renderShell();
  if (!session.dbConnected) {
    document.getElementById('catalog-db-notice').innerHTML = renderDbNoticeHtml(session.dbError);
  }
  try {
    const catData = await apiRequest('/api/categories');
    categories = catData.categories || [];
    renderCategoryChips();
  } catch {
    categories = [];
  }
  await loadEditions();
}

init();
